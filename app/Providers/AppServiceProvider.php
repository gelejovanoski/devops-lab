<?php

namespace App\Providers;

use Google\Auth\Credentials\InsecureCredentials;
use Google\Cloud\Storage\StorageClient;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        $this->app->singleton(StorageClient::class, function () {
            $config = ['projectId' => config('services.gcs.project_id')];

            // Local and Kubernetes dev setups talk to fake-gcs-server, which does not check identity.
            if ($emulator = config('services.gcs.emulator_host')) {
                $config['apiEndpoint'] = $emulator;
                $config['credentialsFetcher'] = new InsecureCredentials();
            }

            // Without an emulator the SDK finds credentials itself
            // (Application Default Credentials, e.g. Workload Identity on GKE).
            return new StorageClient($config);
        });
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        //
    }
}
