<?php

use Illuminate\Support\Facades\Route;

// The React app; everything else goes through /api.
Route::view('/', 'app');
