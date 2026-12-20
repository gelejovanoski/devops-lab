<?php

namespace Tests\Fakes;

use App\Services\FileStorage;
use GuzzleHttp\Psr7\Utils;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Str;
use Psr\Http\Message\StreamInterface;

/**
 * In-memory bucket for feature tests. Behaves like the real service,
 * so tests assert on results rather than on which SDK calls were made.
 */
class FakeFileStorage extends FileStorage
{
    /** @var array<string, array{content: string, info: array<string, mixed>}> */
    private array $objects = [];

    // Deliberately skips the parent constructor, so no StorageClient is created.
    public function __construct()
    {
    }

    /**
     * Seed the bucket in a test.
     */
    public function put(string $name, string $content, string $contentType = 'text/plain', ?string $originalName = null): void
    {
        $this->objects[$name] = [
            'content' => $content,
            'info' => [
                'name' => $name,
                'size' => strlen($content),
                'content_type' => $contentType,
                'original_name' => $originalName,
                'created_at' => now()->toIso8601String(),
            ],
        ];
    }

    public function upload(UploadedFile $file): array
    {
        $name = 'uploads/'.Str::uuid().'.'.$file->getClientOriginalExtension();

        $this->put($name, file_get_contents($file->getRealPath()), $file->getMimeType(), $file->getClientOriginalName());

        return $this->objects[$name]['info'];
    }

    public function files(string $prefix = ''): array
    {
        return array_values(array_map(
            fn (array $object) => $object['info'],
            array_filter($this->objects, fn (string $name) => str_starts_with($name, $prefix), ARRAY_FILTER_USE_KEY)
        ));
    }

    public function exists(string $name): bool
    {
        return isset($this->objects[$name]);
    }

    public function info(string $name): array
    {
        return $this->objects[$name]['info'];
    }

    public function stream(string $name): StreamInterface
    {
        return Utils::streamFor($this->objects[$name]['content']);
    }

    public function delete(string $name): void
    {
        unset($this->objects[$name]);
    }
}
