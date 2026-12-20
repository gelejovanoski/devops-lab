<?php

namespace Tests;

use Illuminate\Foundation\Testing\TestCase as BaseTestCase;

abstract class TestCase extends BaseTestCase
{
    protected function setUp(): void
    {
        parent::setUp();

        // CI has neither a Vite dev server (public/hot) nor a build (manifest.json);
        // the tests check PHP behaviour, not the frontend bundle.
        $this->withoutVite();
    }
}
