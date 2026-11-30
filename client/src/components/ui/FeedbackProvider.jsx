import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import FeedbackContext from './feedback';

export default function FeedbackProvider({ children }) {
  const [notice, setNotice] = useState(null);
  const showFeedback = useCallback((message, type = 'error') => {
    setNotice({
      message: String(message || 'Terjadi kesalahan. Silakan coba lagi.'),
      type,
    });
  }, []);

  useEffect(() => {
    if (!notice) return undefined;
    const duration = notice.type === 'success' ? 3500 : 6000;
    const timeoutId = window.setTimeout(() => setNotice(null), duration);
    return () => window.clearTimeout(timeoutId);
  }, [notice]);

  const Icon = notice?.type === 'success'
    ? CheckCircle2
    : notice?.type === 'info'
      ? Info
      : AlertCircle;

  return (
    <FeedbackContext.Provider value={showFeedback}>
      {children}
      {notice && (
        <div className="pointer-events-none fixed inset-x-4 bottom-4 z-[100] flex justify-end sm:inset-x-auto sm:right-6">
          <div
            role={notice.type === 'success' ? 'status' : 'alert'}
            className={`pointer-events-auto flex w-full max-w-xl items-start gap-3 rounded-2xl border px-4 py-3.5 text-sm shadow-lg ${
              notice.type === 'success'
                ? 'border-emerald-200 bg-white text-emerald-800'
                : notice.type === 'info'
                  ? 'border-sky-200 bg-white text-sky-800'
                  : 'border-red-200 bg-white text-red-700'
            }`}
          >
            <Icon aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0" />
            <p className="min-w-0 flex-1 break-words">{notice.message}</p>
            <button
              type="button"
              onClick={() => setNotice(null)}
              aria-label="Tutup notifikasi"
              className="shrink-0 rounded-md p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
            >
              <X aria-hidden="true" className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </FeedbackContext.Provider>
  );
}
