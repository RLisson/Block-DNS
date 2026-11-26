import React from 'react';
import { ChevronLeftIcon, ChevronRightIcon } from './Icons';

interface PaginationControlsProps {
  currentPage: number;
  totalPages: number;
  hasNext: boolean;
  hasPrev: boolean;
  onPageChange: (page: number) => void;
  onNext: () => void;
  onPrev: () => void;
  onLimitChange: (limit: number) => void;
  currentLimit: number;
  total: number;
}

/** Páginas a exibir: primeira, última e uma janela ao redor da atual; null = reticências. */
function pageItems(current: number, total: number): (number | null)[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);
  const items: (number | null)[] = [1];
  if (start > 2) items.push(null);
  for (let p = start; p <= end; p++) items.push(p);
  if (end < total - 1) items.push(null);
  items.push(total);
  return items;
}

const fmt = (n: number) => n.toLocaleString('pt-BR');

const PaginationControls: React.FC<PaginationControlsProps> = ({
  currentPage,
  totalPages,
  hasNext,
  hasPrev,
  onPageChange,
  onNext,
  onPrev,
  onLimitChange,
  currentLimit,
  total
}) => {
  const first = total === 0 ? 0 : (currentPage - 1) * currentLimit + 1;
  const last = Math.min(currentPage * currentLimit, total);

  return (
    <div className="pagination">
      <div className="pagination-info">
        <span>Mostrando <strong>{fmt(first)}–{fmt(last)}</strong> de <strong>{fmt(total)}</strong></span>
        <label className="inline-label">
          Por página
          <select
            className="select"
            value={currentLimit}
            onChange={(e) => onLimitChange(Number(e.target.value))}
          >
            {[10, 20, 50, 100].map(n => <option key={n} value={n}>{n}</option>)}
          </select>
        </label>
      </div>

      {totalPages > 1 && (
        <nav className="pages" aria-label="Paginação">
          <button type="button" className="page-btn nav-btn" onClick={onPrev} disabled={!hasPrev} aria-label="Página anterior">
            <ChevronLeftIcon size={16} />
          </button>
          {pageItems(currentPage, totalPages).map((p, i) =>
            p === null ? (
              <span key={`dots-${i}`} className="page-dots" aria-hidden="true">…</span>
            ) : (
              <button
                key={p}
                type="button"
                className="page-btn"
                aria-current={p === currentPage ? 'page' : undefined}
                onClick={() => onPageChange(p)}
              >
                {p}
              </button>
            )
          )}
          <button type="button" className="page-btn nav-btn" onClick={onNext} disabled={!hasNext} aria-label="Próxima página">
            <ChevronRightIcon size={16} />
          </button>
        </nav>
      )}
    </div>
  );
};

export default PaginationControls;
