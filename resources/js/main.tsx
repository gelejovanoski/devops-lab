import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';

const root = document.getElementById('app')!;

createRoot(root).render(
    <StrictMode>
        <App bucket={root.dataset.bucket ?? ''} emulator={root.dataset.emulator === 'true'} />
    </StrictMode>,
);