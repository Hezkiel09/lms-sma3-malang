import React, { useEffect } from 'react';
import { CheckCircle, AlertCircle, X } from 'lucide-react';

/**
 * Toast notifikasi melayang di atas tengah layar (auto-dismiss 3 detik).
 * @param {{ message: string, type?: 'success' | 'error', onClose: () => void }} props
 */
const ToastB5 = ({ message, type = 'success', onClose }) => {
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => {
      if (onClose) onClose();
    }, 3000);
    return () => clearTimeout(timer);
  }, [message, onClose]);

  if (!message) return null;

  const isError = type === 'error';

  return (
    <div
      role="status"
      className={`fixed top-5 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2.5 px-5 py-3 rounded-2xl shadow-lg text-xs font-bold text-white ${
        isError ? 'bg-rose-600' : 'bg-emerald-600'
      }`}
    >
      {isError ? (
        <AlertCircle size={16} className="shrink-0" />
      ) : (
        <CheckCircle size={16} className="shrink-0" />
      )}
      <span>{message}</span>
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          className={`p-0.5 rounded-lg cursor-pointer ${
            isError ? 'hover:bg-rose-700' : 'hover:bg-emerald-700'
          }`}
          aria-label="Tutup notifikasi"
        >
          <X size={14} />
        </button>
      )}
    </div>
  );
};

export default ToastB5;
