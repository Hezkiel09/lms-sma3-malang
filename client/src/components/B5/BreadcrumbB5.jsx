import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';

/**
 * Ekstrak tingkat kelas ('10' | '11' | '12') dari nama kelas/course guru.
 */
export const getTeacherGradeLevel = (labelOrClass = '', fallback = null) => {
  const text = String(labelOrClass || '').toUpperCase();
  if (/\b(XII|12)\b/.test(text) || /XII[-_\s]/.test(text)) return '12';
  if (/\b(XI|11)\b/.test(text) || /XI[-_\s]/.test(text)) return '11';
  if (/\b(X|10)\b/.test(text) || /X[-_\s]/.test(text)) return '10';
  if (fallback) return String(fallback);
  try {
    return localStorage.getItem('teacher_active_tingkat') || '10';
  } catch {
    return '10';
  }
};

/**
 * Komponen Breadcrumb interaktif & tombol Back standar untuk modul B5.
 * @param {Array<{ label: string, to?: string, onClick?: () => void }>} items
 * @param {string} [backTo] - Rute tujuan tombol Back jika onBack tidak diberikan
 * @param {() => void} [onBack] - Handler klik tombol Back
 */
const BreadcrumbB5 = ({ items = [], backTo, onBack }) => {
  const navigate = useNavigate();

  const handleBackClick = () => {
    if (typeof onBack === 'function') {
      onBack();
    } else if (backTo) {
      navigate(backTo);
    } else {
      navigate(-1);
    }
  };

  return (
    <div className="mb-4 flex items-center gap-3 mt-2">
      {(onBack || backTo) && (
        <button
          type="button"
          onClick={handleBackClick}
          title="Kembali"
          aria-label="Kembali"
          className="p-2.5 rounded-xl bg-[#F8FAFC] border border-[#000080]/15 text-[#71808D] hover:bg-b8-light hover:text-[#000080] transition cursor-pointer shadow-2xs shrink-0"
        >
          <ArrowLeft size={18} />
        </button>
      )}

      <nav aria-label="Breadcrumb" className="text-[13px] text-[#71808D] flex flex-wrap items-center gap-1.5">
        {items.map((item, idx) => {
          const isLast = idx === items.length - 1;
          return (
            <React.Fragment key={`${item.label}-${idx}`}>
              {idx > 0 && <span className="text-gray-400">/</span>}
              {isLast ? (
                <span className="font-bold text-[#17242E] uppercase">{item.label}</span>
              ) : item.to ? (
                <Link
                  to={item.to}
                  className="hover:text-[#000080] hover:underline cursor-pointer font-semibold uppercase transition-colors"
                >
                  {item.label}
                </Link>
              ) : item.onClick ? (
                <button
                  type="button"
                  onClick={item.onClick}
                  style={{ fontSize: 'inherit' }}
                  className="hover:text-[#000080] hover:underline cursor-pointer font-semibold uppercase transition-colors"
                >
                  {item.label}
                </button>
              ) : (
                <span className="font-semibold uppercase">{item.label}</span>
              )}
            </React.Fragment>
          );
        })}
      </nav>
    </div>
  );
};

export default BreadcrumbB5;
