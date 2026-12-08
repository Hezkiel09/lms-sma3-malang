import React, { useEffect } from 'react';
import { Trash2, Loader2 } from 'lucide-react';

/**
 * Modal konfirmasi hapus reusable untuk modul B5.
 */
const ConfirmDeleteModal = ({
  isOpen,
  title = 'Hapus Item?',
  itemName = '',
  description = '',
  isLoading = false,
  onClose,
  onConfirm,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !isLoading && onClose) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isLoading, onClose]);

  if (!isOpen) return null;

  return (
    <div
      onClick={() => {
        if (!isLoading && onClose) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-2xl shadow-xl w-full max-w-md p-6 text-center"
      >
        <div className="w-12 h-12 rounded-full bg-red-50 text-red-600 flex items-center justify-center mx-auto mb-4">
          <Trash2 size={22} />
        </div>

        <h3 className="text-lg font-bold text-[#17242E]">{title}</h3>

        <p className="text-xs text-[#71808D] mt-2 leading-relaxed">
          {description ? (
            description
          ) : (
            <>
              Apakah Anda yakin ingin menghapus{' '}
              {itemName ? (
                <span className="font-bold text-[#17242E]">"{itemName}"</span>
              ) : (
                'item ini'
              )}
              ? Tindakan ini tidak dapat dibatalkan.
            </>
          )}
        </p>

        <div className="grid grid-cols-2 gap-3 mt-6">
          <button
            type="button"
            disabled={isLoading}
            onClick={onClose}
            className="w-full py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition cursor-pointer disabled:opacity-50"
          >
            Batal
          </button>

          <button
            type="button"
            disabled={isLoading}
            onClick={onConfirm}
            className="w-full py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold transition cursor-pointer disabled:opacity-60 flex items-center justify-center gap-1.5"
          >
            {isLoading ? (
              <>
                <Loader2 size={14} className="animate-spin" />
                <span>Menghapus...</span>
              </>
            ) : (
              <span>Ya, Hapus</span>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

export default ConfirmDeleteModal;
