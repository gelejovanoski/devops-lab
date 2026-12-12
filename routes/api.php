<?php

use App\Http\Controllers\FileController;
use Illuminate\Support\Facades\Route;

Route::get('/files', [FileController::class, 'index']);
Route::post('/files', [FileController::class, 'store']);
// Object names contain slashes (uploads/<uuid>.png), so the parameter must match them too.
Route::get('/files/{path}', [FileController::class, 'download'])->where('path', '.*');
Route::delete('/files/{path}', [FileController::class, 'destroy'])->where('path', '.*');
