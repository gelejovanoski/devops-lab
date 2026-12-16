<?php

namespace App\Http\Controllers;

use App\Services\FileStorage;
use Dedoc\Scramble\Attributes\QueryParameter;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Symfony\Component\HttpFoundation\HeaderUtils;

/**
 * @tags Files
 */
class FileController extends Controller
{
    // Only types the browser cannot execute are shown inline. HTML or SVG served
    // inline from our own domain could run scripts there (stored XSS).
    private const INLINE_TYPES = ['image/png', 'image/jpeg', 'image/gif', 'image/webp', 'application/pdf', 'text/plain'];

    public function __construct(private FileStorage $storage)
    {
    }

    /**
     * List files
     *
     * Returns every file in the bucket with its size, type and upload time.
     */
    public function index()
    {
        return response()->json(['data' => $this->storage->files()]);
    }

    /**
     * Upload a file
     *
     * Uploads a single file of up to 20 MB. It is stored as uploads/<uuid>.<ext>.
     */
    public function store(Request $request)
    {
        $validated = $request->validate([
            // In kilobytes: 20 MB, the same limit as Nginx and PHP.
            'file' => ['required', 'file', 'max:20480'],
        ]);

        $info = $this->storage->upload($validated['file']);

        return response()->json(['data' => $info], 201);
    }

    /**
     * Download a file
     *
     * Streams the file. With ?inline=1, images, PDFs and plain text open in the browser.
     */
    #[QueryParameter('inline', description: 'Show the file in the browser instead of downloading it (images, PDF and plain text only).', type: 'bool', default: false)]
    public function download(Request $request, string $path)
    {
        abort_unless($this->storage->exists($path), 404, 'File not found.');

        $info = $this->storage->info($path);
        $stream = $this->storage->stream($path);

        $filename = $info['original_name'] ?? basename($path);
        $type = $info['content_type'] ?? 'application/octet-stream';
        // Compare without parameters such as "; charset=utf-8".
        $baseType = strtolower(trim(explode(';', $type)[0]));
        $inline = $request->boolean('inline') && in_array($baseType, self::INLINE_TYPES, true);

        // ASCII fallback for old browsers; HeaderUtils rejects % and slashes in it.
        $fallback = str_replace(['%', '/', '\\'], '_', Str::ascii($filename)) ?: 'download';

        return response()->stream(
            // Send 8 KB chunks so large files never sit in memory.
            function () use ($stream) {
                while (! $stream->eof()) {
                    echo $stream->read(8192);
                }
            },
            200,
            [
                'Content-Type' => $type,
                'Content-Disposition' => HeaderUtils::makeDisposition($inline ? 'inline' : 'attachment', $filename, $fallback),
                // Stop the browser from guessing a different, executable type.
                'X-Content-Type-Options' => 'nosniff',
            ]
        );
    }

    /**
     * Delete a file
     *
     * Deletes the file from the bucket. Returns 204 with no content.
     */
    public function destroy(string $path)
    {
        abort_unless($this->storage->exists($path), 404, 'File not found.');

        $this->storage->delete($path);

        return response()->noContent();
    }
}
