// Numbered pages (‹ 1 … 4 5 6 … 12 ›), used on large screens.
export default function Paginator({ page, totalPages, onPageChange, disabled = false }) {
  if (totalPages <= 1) return null;

  const getPages = () => {
    if (totalPages <= 7) return Array.from({ length: totalPages }, (_, i) => i + 1);
    const pages = [1];
    if (page > 3) pages.push('…');
    for (let i = Math.max(2, page - 1); i <= Math.min(totalPages - 1, page + 1); i++) pages.push(i);
    if (page < totalPages - 2) pages.push('…');
    pages.push(totalPages);
    return pages;
  };

  const arrow = 'px-3 py-2 rounded-md border border-border text-sm text-muted-foreground hover:bg-accent hover:text-foreground disabled:opacity-40 disabled:cursor-not-allowed transition-colors';

  return (
    <nav className="flex items-center justify-center gap-1 mt-8 flex-wrap" dir="ltr" aria-label="Pagination">
      <button onClick={() => onPageChange(page - 1)} disabled={disabled || page === 1} className={arrow} aria-label="Previous page">
        ‹
      </button>
      {getPages().map((p, i) =>
        p === '…' ? (
          <span key={`e${i}`} className="px-1 text-muted-foreground text-sm select-none">…</span>
        ) : (
          <button
            key={p}
            onClick={() => onPageChange(p)}
            disabled={disabled}
            aria-current={p === page ? 'page' : undefined}
            className={`min-w-[38px] py-2 rounded-md border text-sm font-medium transition-colors ${
              p === page
                ? 'border-primary bg-primary text-primary-foreground shadow-sm'
                : 'border-border hover:bg-accent text-foreground'
            }`}
          >
            {p}
          </button>
        )
      )}
      <button onClick={() => onPageChange(page + 1)} disabled={disabled || page === totalPages} className={arrow} aria-label="Next page">
        ›
      </button>
    </nav>
  );
}
