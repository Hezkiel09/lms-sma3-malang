import { ChevronLeft, ChevronRight } from 'lucide-react';
import { visibleUserPages } from './pagination';

export default function UserPagination({
  currentPage = 1,
  totalPages = 1,
  totalItems = 0,
  startIndex = 0,
  endIndex = 0,
  itemsPerPage = 10,
  onPageChange,
  onItemsPerPageChange,
  itemsPerPageOptions = [10, 20, 50, 100],
}) {
  const pages = visibleUserPages(currentPage, totalPages);
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-100 text-xs text-slate-400">
      {/* Info + Items Per Page */}
      <div className="flex flex-wrap items-center gap-2">
        <span style={{ fontSize: 14 }}>
          Menampilkan{' '}
          {totalItems === 0 ? 0 : startIndex + 1}
          -
          {Math.min(endIndex, totalItems)}
          {' '}dari{' '}
          {totalItems}
          {' '}data
        </span>

        {onItemsPerPageChange && (
          <div className="inline-flex items-center gap-2">
            <select
              value={itemsPerPage}
              aria-label="Jumlah data per halaman"
              style={{ fontSize: 14 }}
              onChange={(e) => onItemsPerPageChange(Number(e.target.value))}
              className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-medium text-slate-600 focus:outline-none focus:border-b8-navy"
            >
              {itemsPerPageOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
            <span style={{ fontSize: 14 }}>per halaman</span>
          </div>
        )}
      </div>

      {/* Pagination controls */}
      <nav aria-label="Navigasi halaman data pengguna" className="flex max-w-full min-w-0 flex-wrap items-center gap-1.5">
        {/* Previous */}
        <button
          type="button"
          disabled={currentPage <= 1 || totalPages === 0}
          onClick={() => onPageChange(currentPage - 1)}
          aria-label="Halaman sebelumnya"
          title="Halaman sebelumnya"
          className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border transition-colors ${
            currentPage <= 1 || totalPages === 0
              ? 'border-slate-100 bg-slate-50 text-slate-300 cursor-not-allowed'
              : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
          }`}
        >
          <ChevronLeft size={18} aria-hidden="true" />
        </button>

        {/* Page numbers */}
        {pages.map((page) => (
          <button
            key={page}
            type="button"
            onClick={() => onPageChange(page)}
            aria-label={`Halaman ${page}`}
            aria-current={currentPage === page ? 'page' : undefined}
            style={{ fontSize: 14 }}
            className={`h-9 min-w-9 shrink-0 rounded-xl px-1 font-bold transition-all ${
              currentPage === page
                ? 'bg-b8-navy text-white shadow-xs'
                : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            }`}
          >
            {page}
          </button>
        ))}

        {/* Next */}
        <button
          type="button"
          disabled={currentPage >= totalPages || totalPages === 0}
          onClick={() => onPageChange(currentPage + 1)}
          aria-label="Halaman berikutnya"
          title="Halaman berikutnya"
          className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border transition-colors ${
            currentPage >= totalPages || totalPages === 0
              ? 'border-slate-100 bg-slate-50 text-slate-300 cursor-not-allowed'
              : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
          }`}
        >
          <ChevronRight size={18} aria-hidden="true" />
        </button>
        {totalPages > 0 && <span className="ml-1 whitespace-nowrap" style={{ fontSize: 14 }}>Halaman {currentPage} dari {totalPages}</span>}
      </nav>
    </div>
  );
}
