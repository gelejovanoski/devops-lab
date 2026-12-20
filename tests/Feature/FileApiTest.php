<?php

namespace Tests\Feature;

use App\Services\FileStorage;
use Illuminate\Http\UploadedFile;
use Tests\Fakes\FakeFileStorage;
use Tests\TestCase;

class FileApiTest extends TestCase
{
    private FakeFileStorage $storage;

    protected function setUp(): void
    {
        parent::setUp();

        // Every test starts with an empty in-memory bucket.
        $this->storage = new FakeFileStorage();
        $this->app->instance(FileStorage::class, $this->storage);
    }

    public function test_index_lists_files(): void
    {
        $this->storage->put('uploads/a.txt', 'Hello');
        $this->storage->put('uploads/b.txt', 'World');

        $this->getJson('/api/files')
            ->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonStructure(['data' => [['name', 'size', 'content_type', 'original_name', 'created_at']]]);
    }

    public function test_upload_stores_file(): void
    {
        $file = UploadedFile::fake()->create('report.pdf', 100, 'application/pdf');

        $response = $this->withHeader('Accept', 'application/json')->post('/api/files', ['file' => $file]);

        $response->assertCreated()
            ->assertJsonPath('data.original_name', 'report.pdf')
            ->assertJsonPath('data.content_type', 'application/pdf');

        $this->assertMatchesRegularExpression('#^uploads/[0-9a-f-]{36}\.pdf$#', $response->json('data.name'));
        $this->assertTrue($this->storage->exists($response->json('data.name')));
    }

    public function test_upload_requires_file(): void
    {
        $this->withHeader('Accept', 'application/json')
            ->post('/api/files', [])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('file');
    }

    public function test_upload_rejects_files_over_20_mb(): void
    {
        $file = UploadedFile::fake()->create('big.zip', 20481);

        $this->withHeader('Accept', 'application/json')
            ->post('/api/files', ['file' => $file])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('file');
    }

    public function test_download_streams_file_as_attachment(): void
    {
        $this->storage->put('uploads/a.txt', 'Hello', 'text/plain', 'hello.txt');

        $response = $this->get('/api/files/uploads/a.txt');

        $response->assertOk()
            ->assertHeader('Content-Disposition', 'attachment; filename=hello.txt')
            ->assertHeader('X-Content-Type-Options', 'nosniff');

        $this->assertSame('Hello', $response->streamedContent());
    }

    public function test_inline_is_allowed_for_safe_types(): void
    {
        $this->storage->put('uploads/a.txt', 'Hello', 'text/plain', 'hello.txt');

        $this->get('/api/files/uploads/a.txt?inline=1')
            ->assertOk()
            ->assertHeader('Content-Disposition', 'inline; filename=hello.txt');
    }

    public function test_inline_is_ignored_for_html(): void
    {
        // Guards against stored XSS: HTML must never render on our domain.
        $this->storage->put('uploads/evil.html', '<script>alert(1)</script>', 'text/html', 'evil.html');

        $this->get('/api/files/uploads/evil.html?inline=1')
            ->assertOk()
            ->assertHeader('Content-Disposition', 'attachment; filename=evil.html');
    }

    public function test_download_missing_file_returns_404(): void
    {
        $this->getJson('/api/files/uploads/missing.txt')->assertNotFound();
    }

    public function test_delete_removes_file(): void
    {
        $this->storage->put('uploads/a.txt', 'Hello');

        $this->deleteJson('/api/files/uploads/a.txt')->assertNoContent();

        $this->assertFalse($this->storage->exists('uploads/a.txt'));
    }

    public function test_delete_missing_file_returns_404(): void
    {
        $this->deleteJson('/api/files/uploads/missing.txt')->assertNotFound();
    }
}
