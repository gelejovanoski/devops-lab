import { useEffect, useState } from 'react';
import FileRow from './components/FileRow';
import Toast from './components/Toast';
import UploadZone from './components/UploadZone';
import { formatBytes, listFiles, type StoredFile } from './lib/files';

type AppProps = { bucket: string; emulator: boolean };
type LoadState = 'loading' | 'error' | 'ready';
type ToastState = { message: string; tone: 'success' | 'error' } | null;

export default function App({ bucket, emulator }: AppProps) {
    const [files, setFiles] = useState<StoredFile[]>([]);
    const [state, setState] = useState<LoadState>('loading');
    const [toast, setToast] = useState<ToastState>(null);

    useEffect(() => {
        listFiles()
            .then((list) => {
                setFiles(list);
                setState('ready');
            })
            .catch(() => setState('error'));
    }, []);

    useEffect(() => {
        if (!toast) return;
        const timer = setTimeout(() => setToast(null), 4000);
        return () => clearTimeout(timer);
    }, [toast]);

    const showMessage = (message: string, tone: 'success' | 'error' = 'success') => setToast({ message, tone });

    function handleUploaded(file: StoredFile) {
        setFiles((list) => [file, ...list]);
        showMessage(`Uploaded ${file.original_name ?? file.name}.`);
    }

    function handleDeleted(name: string) {
        setFiles((list) => list.filter((file) => file.name !== name));
    }

    const totalSize = files.reduce((sum, file) => sum + file.size, 0);
    const location = emulator ? 'Stored in the local Cloud Storage emulator.' : 'Stored in Google Cloud Storage.';

    return (
        <div className="min-h-screen bg-paper bg-[linear-gradient(135deg,transparent_55%,rgba(28,181,176,0.14)_100%)] font-sans text-ink">
            <header className="border-b border-rule bg-surface">
                <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
                    <span className="text-sm font-semibold">DevOps Lab</span>
                    <span className="flex items-center gap-2 text-sm text-muted">
                        <span className={`h-2 w-2 rounded-full ${emulator ? 'bg-amber-400' : 'bg-accent'}`} aria-hidden="true" />
                        {emulator ? 'Local emulator' : 'Google Cloud Storage'}
                    </span>
                </div>
            </header>

            <main className="mx-auto max-w-5xl px-6 py-12">
                <h1 className="break-all text-4xl font-semibold tracking-tight sm:text-5xl">gs://{bucket}</h1>
                <p className="mt-3 text-muted">
                    {state === 'loading' && 'Loading files…'}
                    {state === 'error' && 'Files couldn’t be loaded.'}
                    {state === 'ready' &&
                        `${files.length} ${files.length === 1 ? 'file' : 'files'}, ${formatBytes(totalSize)} in total. ${location}`}
                </p>

                <div className="mt-10">
                    <UploadZone onUploaded={handleUploaded} onError={(message) => showMessage(message, 'error')} />
                </div>

                <section className="mt-12" aria-label="Files">
                    <div className="grid grid-cols-[3rem_1fr_auto] gap-4 border-b border-rule px-3 pb-2 text-sm text-muted sm:grid-cols-[3rem_1fr_6rem_8rem_15rem]">
                        <span />
                        <span>Name</span>
                        <span className="text-right">Size</span>
                        <span className="hidden text-right sm:block">Added</span>
                        <span className="hidden sm:block" />
                    </div>

                    {state === 'loading' && (
                        <ul aria-hidden="true">
                            {[0, 1, 2].map((row) => (
                                <li key={row} className="flex items-center gap-4 border-b border-rule px-3 py-4">
                                    <span className="h-12 w-12 rounded-lg bg-rule motion-safe:animate-pulse" />
                                    <span className="h-4 w-1/2 rounded bg-rule motion-safe:animate-pulse" />
                                </li>
                            ))}
                        </ul>
                    )}

                    {state === 'error' && (
                        <p className="px-3 py-8 text-rose-300">
                            Couldn’t load files from /api/files. Check that the php and gcs containers are running, then reload the page.
                        </p>
                    )}

                    {state === 'ready' && files.length === 0 && (
                        <p className="px-3 py-8 text-muted">This bucket is empty. Upload a file and it will appear here.</p>
                    )}

                    {state === 'ready' && files.length > 0 && (
                        <ul>
                            {files.map((file) => (
                                <FileRow
                                    key={file.name}
                                    file={file}
                                    bucket={bucket}
                                    onDeleted={handleDeleted}
                                    onMessage={showMessage}
                                />
                            ))}
                        </ul>
                    )}
                </section>
            </main>

            <Toast message={toast?.message ?? null} tone={toast?.tone ?? 'success'} />
        </div>
    );
}