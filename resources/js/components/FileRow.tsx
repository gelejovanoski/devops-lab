import { useState } from 'react';
import {
    deleteFile, displayName, extensionOf, fileGroup, fileUrl,
    formatBytes, formatDate, isPreviewableImage, type StoredFile,
} from '../lib/files';

const typeStyles: Record<string, string> = {
    image: 'bg-teal-400/15 text-teal-300',
    document: 'bg-sky-400/15 text-sky-300',
    archive: 'bg-amber-400/15 text-amber-300',
    other: 'bg-white/10 text-slate-300',
};

const actionClass =
    'rounded px-2 py-1 text-sm text-muted hover:text-ink group-hover:text-ink focus-visible:outline-2 focus-visible:outline-accent';

type Props = {
    file: StoredFile;
    bucket: string;
    onDeleted: (name: string) => void;
    onMessage: (message: string, tone?: 'success' | 'error') => void;
};

export default function FileRow({ file, bucket, onDeleted, onMessage }: Props) {
    const [confirming, setConfirming] = useState(false);
    const [deleting, setDeleting] = useState(false);
    const name = displayName(file);
    const extension = extensionOf(name);

    async function copyPath() {
        try {
            await navigator.clipboard.writeText(`gs://${bucket}/${file.name}`);
            onMessage('Path copied.');
        } catch {
            onMessage('Couldn’t copy the path. The clipboard works only on HTTPS or localhost.', 'error');
        }
    }

    async function remove() {
        setDeleting(true);
        try {
            await deleteFile(file.name);
            onDeleted(file.name);
            onMessage(`Deleted ${name}.`);
        } catch (error) {
            onMessage((error as Error).message, 'error');
            setDeleting(false);
            setConfirming(false);
        }
    }

    return (
        <li className="group grid grid-cols-[3rem_1fr_auto] items-center gap-x-4 gap-y-2 border-b border-rule px-3 py-4 hover:bg-surface/60 sm:grid-cols-[3rem_1fr_6rem_8rem_15rem]">
            {isPreviewableImage(file) ? (
                <img src={fileUrl(file.name, true)} alt="" loading="lazy" className="h-12 w-12 rounded-lg object-cover" />
            ) : (
                <span className={`flex h-12 w-12 items-center justify-center rounded-lg text-xs font-semibold ${typeStyles[fileGroup(extension)]}`}>
                    {extension ? `.${extension}` : 'file'}
                </span>
            )}

            {/* Opens a preview in a new tab; the server falls back to a download for unsafe types. */}
            <div className="min-w-0">
                <a
                    href={fileUrl(file.name, true)}
                    target="_blank"
                    rel="noopener"
                    className="block truncate rounded font-medium text-ink hover:underline focus-visible:outline-2 focus-visible:outline-accent"
                >
                    {name}
                </a>
                <p className="truncate text-sm text-muted">{file.name}</p>
            </div>

            <p className="text-right text-sm tabular-nums text-ink">{formatBytes(file.size)}</p>
            <p className="hidden text-right text-sm text-muted sm:block">{formatDate(file.created_at)}</p>

            <div className="col-span-full flex justify-end gap-1 sm:col-span-1">
                {confirming ? (
                    <>
                        <span className="px-2 py-1 text-sm text-ink">Delete this file?</span>
                        <button
                            type="button"
                            onClick={remove}
                            disabled={deleting}
                            className="rounded px-2 py-1 text-sm font-medium text-rose-300 hover:text-rose-200 focus-visible:outline-2 focus-visible:outline-accent disabled:opacity-50"
                        >
                            {deleting ? 'Deleting…' : 'Delete'}
                        </button>
                        <button type="button" onClick={() => setConfirming(false)} disabled={deleting} className={actionClass}>
                            Cancel
                        </button>
                    </>
                ) : (
                    <>
                        <button type="button" onClick={copyPath} className={actionClass}>Copy path</button>
                        <a href={fileUrl(file.name)} className={actionClass}>Download</a>
                        <button type="button" onClick={() => setConfirming(true)} className={actionClass}>Delete</button>
                    </>
                )}
            </div>
        </li>
    );
}