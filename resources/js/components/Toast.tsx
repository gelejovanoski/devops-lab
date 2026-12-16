// The live region is always rendered so screen readers announce every new message.
type Props = { message: string | null; tone: 'success' | 'error' };

export default function Toast({ message, tone }: Props) {
    return (
        <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-6 flex justify-center px-6">
            {message && (
                <p
                    className={`pointer-events-auto rounded-lg border border-rule px-4 py-3 text-sm shadow-lg ${
                        tone === 'error' ? 'bg-rose-950 text-rose-200' : 'bg-surface text-ink'
                    }`}
                >
                    {message}
                </p>
            )}
        </div>
    );
}