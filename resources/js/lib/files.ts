export type StoredFile = {
    name: string;
    size: number;
    content_type: string | null;
    original_name: string | null;
    created_at: string | null;
};

// Same limit as Nginx, PHP and the Laravel validation rule.
export const MAX_UPLOAD_BYTES = 20 * 1024 * 1024;

// Must match the inline types the server allows. No SVG: it can contain scripts.
const PREVIEW_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/gif', 'image/webp'];

// Object names contain slashes (uploads/abc.png): encode each segment, keep the slashes.
export function encodePath(name: string): string {
    return name.split('/').map(encodeURIComponent).join('/');
}

export function fileUrl(name: string, inline = false): string {
    return `/api/files/${encodePath(name)}${inline ? '?inline=1' : ''}`;
}

async function errorMessage(response: Response, fallback: string): Promise<string> {
    try {
        const json = await response.json();
        return json.message ?? fallback;
    } catch {
        return fallback;
    }
}

export async function listFiles(): Promise<StoredFile[]> {
    const response = await fetch('/api/files', { headers: { Accept: 'application/json' } });
    if (!response.ok) throw new Error(await errorMessage(response, `HTTP ${response.status}`));
    const json: { data: StoredFile[] } = await response.json();
    return json.data;
}

export async function deleteFile(name: string): Promise<void> {
    const response = await fetch(fileUrl(name), { method: 'DELETE', headers: { Accept: 'application/json' } });
    if (!response.ok) throw new Error(await errorMessage(response, `Delete failed (HTTP ${response.status}).`));
}

// XMLHttpRequest instead of fetch(): fetch() has no upload progress events.
export function uploadFile(file: File, onProgress: (percent: number) => void): Promise<StoredFile> {
    return new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open('POST', '/api/files');
        xhr.setRequestHeader('Accept', 'application/json');
        xhr.upload.onprogress = (event) => {
            if (event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100));
        };
        xhr.onload = () => {
            if (xhr.status === 201) {
                resolve(JSON.parse(xhr.responseText).data);
                return;
            }
            let message = `Upload failed (HTTP ${xhr.status}).`;
            try {
                message = JSON.parse(xhr.responseText).message ?? message;
            } catch {
                // Not JSON (e.g. a 413 from Nginx); keep the generic message.
            }
            reject(new Error(message));
        };
        xhr.onerror = () => reject(new Error('Upload failed: the server could not be reached.'));
        const form = new FormData();
        form.append('file', file);
        xhr.send(form);
    });
}

export function displayName(file: StoredFile): string {
    return file.original_name ?? file.name.split('/').pop() ?? file.name;
}

export function extensionOf(name: string): string {
    return name.includes('.') ? name.split('.').pop()!.toLowerCase() : '';
}

export function fileGroup(extension: string): string {
    if (['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg'].includes(extension)) return 'image';
    if (['pdf', 'doc', 'docx', 'txt', 'md', 'csv'].includes(extension)) return 'document';
    if (['zip', 'tar', 'gz', 'rar', '7z'].includes(extension)) return 'archive';
    return 'other';
}

export function isPreviewableImage(file: StoredFile): boolean {
    const baseType = (file.content_type ?? '').split(';')[0].trim().toLowerCase();
    return PREVIEW_IMAGE_TYPES.includes(baseType);
}

export function formatBytes(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    const units = ['KB', 'MB', 'GB'];
    let value = bytes / 1024;
    let unit = 0;
    while (value >= 1024 && unit < units.length - 1) {
        value /= 1024;
        unit++;
    }
    return `${value.toFixed(value < 10 ? 1 : 0)} ${units[unit]}`;
}

const dateFormat = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
export function formatDate(value: string | null): string {
    return value ? dateFormat.format(new Date(value)) : '';
}