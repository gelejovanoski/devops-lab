<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>DevOps Lab: Files</title>
    <link rel="preconnect" href="https://fonts.bunny.net">
    <link href="https://fonts.bunny.net/css?family=ibm-plex-sans:400,500,600" rel="stylesheet">
    @viteReactRefresh
    @vite(['resources/css/app.css', 'resources/js/main.tsx'])
</head>
<body class="bg-paper">
    {{-- Server-side config handed to React through data attributes. --}}
    <div id="app"
         data-bucket="{{ config('services.gcs.bucket') }}"
         data-emulator="{{ config('services.gcs.emulator_host') ? 'true' : 'false' }}"></div>
</body>
</html>