import { defineConfig } from 'vite';
import laravel from 'laravel-vite-plugin';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
    plugins: [
        laravel({
            input: ['resources/css/app.css', 'resources/js/main.tsx'],
            refresh: true,
        }),
        react(),
        tailwindcss(),
    ],
    // The dev server runs inside the node container (compose.yaml).
    server: {
        // Listen on all interfaces so the browser on the host can reach it.
        host: '0.0.0.0',
        port: 5173,
        strictPort: true,
        // The browser connects to localhost, not to 0.0.0.0.
        hmr: { host: 'localhost' },
        // Compiled Blade views change constantly and would trigger endless reloads.
        watch: { ignored: ['**/storage/framework/views/**'] },
    },
});
