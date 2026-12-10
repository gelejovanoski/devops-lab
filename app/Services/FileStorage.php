<?php

namespace App\Services;

use Google\Cloud\Storage\Bucket;
use Google\Cloud\Storage\StorageClient;
use Google\Cloud\Storage\StorageObject;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Str;
use Psr\Http\Message\StreamInterface;

/**
 * Thin wrapper around one Cloud Storage bucket, so the rest of the app
 * (and the tests) never deal with the Google SDK directly.
 */
class FileStorage
{
    private Bucket $bucket;

    public function __construct(StorageClient $client)
    {
        // Creates a reference only; no request is sent here.
        $this->bucket = $client->bucket(config('services.gcs.bucket'));
    }

    /**
     * @return array{name: string, size: int, content_type: string|null, original_name: string|null, created_at: string|null}
     */
    public function upload(UploadedFile $file): array
    {
        // A UUID name avoids collisions; the original name is kept in metadata.
        $name = 'uploads/'.Str::uuid().'.'.$file->getClientOriginalExtension();

        $object = $this->bucket->upload(
            // Stream the temp file instead of loading it into memory.
            fopen($file->getRealPath(), 'r'),
            [
                'name' => $name,
                'metadata' => [
                    'contentType' => $file->getMimeType(),
                    'metadata' => ['originalName' => $file->getClientOriginalName()],
                ],
            ]
        );

        return $this->toArray($object);
    }

    /**
     * @return list<array{name: string, size: int, content_type: string|null, original_name: string|null, created_at: string|null}>
     */
    public function files(string $prefix = ''): array
    {
        $result = [];

        // The SDK pages through the API lazily.
        foreach ($this->bucket->objects(['prefix' => $prefix]) as $object) {
            $result[] = $this->toArray($object);
        }

        return $result;
    }

    public function exists(string $name): bool
    {
        return $this->bucket->object($name)->exists();
    }

    /**
     * @return array{name: string, size: int, content_type: string|null, original_name: string|null, created_at: string|null}
     */
    public function info(string $name): array
    {
        return $this->toArray($this->bucket->object($name));
    }

    public function stream(string $name): StreamInterface
    {
        return $this->bucket->object($name)->downloadAsStream();
    }

    public function delete(string $name): void
    {
        $this->bucket->object($name)->delete();
    }

    /**
     * @return array{name: string, size: int, content_type: string|null, original_name: string|null, created_at: string|null}
     */
    private function toArray(StorageObject $object): array
    {
        $info = $object->info();

        return [
            // Full object name, including the uploads/ prefix.
            'name' => $object->name(),
            // Size in bytes (the API returns it as a string).
            'size' => (int) ($info['size'] ?? 0),
            // MIME type.
            'content_type' => $info['contentType'] ?? null,
            // Original file name, if the object was uploaded through this API.
            'original_name' => $info['metadata']['originalName'] ?? null,
            // RFC 3339 creation time.
            'created_at' => $info['timeCreated'] ?? null,
        ];
    }
}
