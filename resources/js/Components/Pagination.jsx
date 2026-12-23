import { ChevronLeft, ChevronRight } from "lucide-react";

export default function Pagination({
  currentPage = 1,
  totalPages = 1,
  totalItems = 0,
  itemsPerPage = 10,
  onPageChange,
  className = "",
}) {
  if (totalItems === 0) {
    return null;
  }

  const from = Math.min((currentPage - 1) * itemsPerPage + 1, totalItems);
  const to = Math.min(currentPage * itemsPerPage, totalItems);

  const getPageNumbers = () => {
    if (totalPages <= 7) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }

    if (currentPage <= 4) {
      return [1, 2, 3, 4, 5, "...", totalPages];
    }

    if (currentPage >= totalPages - 3) {
      return [
        1,
        "...",
        totalPages - 4,
        totalPages - 3,
        totalPages - 2,
        totalPages - 1,
        totalPages,
      ];
    }

    return [
      1,
      "...",
      currentPage - 1,
      currentPage,
      currentPage + 1,
      "...",
      totalPages,
    ];
  };

  const pages = getPageNumbers();

  return (
    <div
      className={`flex flex-col gap-3 border-t border-slate-100 bg-white px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5 ${className}`}
    >
      <div className="text-xs text-slate-500 tabular-nums">
        Menampilkan <span className="font-semibold text-slate-900">{from}</span>{" "}
        sampai <span className="font-semibold text-slate-900">{to}</span> dari{" "}
        <span className="font-semibold text-slate-900">{totalItems}</span> data
      </div>

      {totalPages > 1 && (
        <div className="flex flex-wrap items-center gap-1">
          <button
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
            disabled={currentPage <= 1}
            onClick={() => onPageChange(currentPage - 1)}
            type="button"
          >
            <ChevronLeft
              aria-hidden="true"
              className="h-3.5 w-3.5"
              strokeWidth={1.75}
            />
            <span>Sebelumnya</span>
          </button>

          <div className="flex items-center gap-1">
            {pages.map((page, idx) => {
              if (page === "...") {
                return (
                  <span
                    className="px-1.5 text-xs text-slate-400"
                    key={`dots-${idx}`}
                  >
                    ...
                  </span>
                );
              }

              const isActive = page === currentPage;
              return (
                <button
                  className={`h-8 min-w-[32px] rounded-lg px-2 text-xs font-medium tabular-nums transition-colors ${
                    isActive
                      ? "bg-emerald-600 text-white"
                      : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                  }`}
                  key={`page-${page}`}
                  onClick={() => onPageChange(page)}
                  type="button"
                >
                  {page}
                </button>
              );
            })}
          </div>

          <button
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
            disabled={currentPage >= totalPages}
            onClick={() => onPageChange(currentPage + 1)}
            type="button"
          >
            <span>Selanjutnya</span>
            <ChevronRight
              aria-hidden="true"
              className="h-3.5 w-3.5"
              strokeWidth={1.75}
            />
          </button>
        </div>
      )}
    </div>
  );
}
