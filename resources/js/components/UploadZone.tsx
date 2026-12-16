import { useRef, useState, type DragEvent } from 'react';
import { MAX_UPLOAD_BYTES, formatBytes, uploadFile, type StoredFile } from '../lib/files';

type Upload = { id: number; name: string; progress: number };

type Props = {
    onUploaded: (file: StoredFile) => void;
    onError: (message: string) => void;
};

let nextId = 0;

export default function UploadZone({ onUploaded, onError }: Props) {
    const inputRef = useRef<HTMLInputElement>(null);
    const [dragging, setDragging] = useState(false);
    const [uploads, setUploads] = useState<Upload[]>([]);

    function start(files: FileList | null) {
        if (!files) return;
        for (const file of Array.from(files)) {
            // Reject early instead of uploading 20+ MB only to get a 422.
            if (file.size > MAX_UPLOAD_BYTES) {
                onError(`${file.name} is ${formatBytes(file.size)}. The limit is ${formatBytes(MAX_UPLOAD_BYTES)}.`);
                continue;
            }
            const id = ++nextId;
            setUploads((list) => [...list, { id, name: file.name, progress: 0 }]);
            uploadFile(file, (progress) =>
                setUploads((list) => list.map((upload) => (upload.id === id ? { ...upload, progress } : upload))),
            )
                .then(onUploaded)
                .catch((error: Error) => onError(`${file.name}: ${error.message}`))
                .finally(() => setUploads((list) => list.filter((upload) => upload.id !== id)));
        }
    }

    function handleDrop(event: DragEvent) {
        event.preventDefault();
        setDragging(false);
        start(event.dataTransfer.files);
    }

    return (
        <div>
            <div
                onDragOver={(event) => {
                    // Required, otherwise the browser does not allow a drop.
                    event.preventDefault();
                    setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={handleDrop}
                className={`rounded-xl border-2 border-dashed px-6 py-8 text-center transition-colors ${
                    dragging ? 'border-accent bg-accent/10' : 'border-rule bg-surface'
                }`}
            >
                <p className="text-ink">Drop files here to upload</p>
                <p className="mt-1 text-sm text-muted">Up to 20 MB per file</p>
                <button
                    type="button"
                    onClick={() => inputRef.current?.click()}
                    className="mt-4 rounded-lg bg-accent px-4 py-2 text-sm font-medium text-paper hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                >
                    Choose files
                </button>
                <input
                    ref={inputRef}
                    type="file"
                    multiple
                    className="hidden"
                    onChange={(event) => {
                        start(event.target.files);
                        // Reset so the same file can be chosen again.
                        event.target.value = '';
                    }}
                />
            </div>

            {uploads.length > 0 && (
                <ul className="mt-4 space-y-3" aria-label="Uploads in progress">
                    {uploads.map((upload) => (
                        <li key={upload.id}>
                            <div className="flex justify-between gap-4 text-sm">
                                <span className="truncate text-ink">{upload.name}</span>
                                <span className="tabular-nums text-muted">{upload.progress}%</span>
                            </div>
                            <div
                                className="mt-1 h-1.5 overflow-hidden rounded-full bg-rule"
                                role="progressbar"
                                aria-valuenow={upload.progress}
                                aria-valuemin={0}
                                aria-valuemax={100}
                                aria-label={`Uploading ${upload.name}`}
                            >
                                <div className="h-full bg-accent transition-[width]" style={{ width: `${upload.progress}%` }} />
                            </div>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}