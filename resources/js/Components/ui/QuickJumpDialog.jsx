import { Dialog, DialogBackdrop, DialogPanel } from "@headlessui/react";
import { router } from "@inertiajs/react";
import { CornerDownLeft, Search, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

export function QuickJumpDialog({ open, onClose, items = [] }) {
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef(null);

  useEffect(() => {
    if (open) {
      setQuery("");
      setActiveIndex(0);
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      return items;
    }
    return items.filter(
      (item) =>
        item.name?.toLowerCase().includes(q) ||
        item.group?.toLowerCase().includes(q)
    );
  }, [items, query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  const handleSelect = (item) => {
    if (!item?.href) {
      return;
    }
    onClose();
    router.visit(item.href);
  };

  const handleKeyDown = (e) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) =>
        filtered.length ? (prev + 1) % filtered.length : 0
      );
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((prev) =>
        filtered.length ? (prev - 1 + filtered.length) % filtered.length : 0
      );
    } else if (e.key === "Enter" && filtered[activeIndex]) {
      e.preventDefault();
      handleSelect(filtered[activeIndex]);
    }
  };

  return (
    <Dialog
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto px-3 py-3 sm:px-4 sm:pt-[10vh] [@media(max-height:500px)]:pt-2.5"
      onClose={onClose}
      open={open}
    >
      <DialogBackdrop
        className="fixed inset-0 bg-slate-900/40 transition duration-150 ease-out data-[closed]:opacity-0"
        transition
      />

      <DialogPanel
        className="relative w-full max-w-lg overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl transition duration-150 ease-out data-[closed]:scale-95 data-[closed]:opacity-0"
        transition
      >
        <div className="flex items-center gap-2.5 border-b border-slate-200 px-4 py-3">
          <Search
            aria-hidden="true"
            className="h-4 w-4 shrink-0 text-slate-400"
            strokeWidth={1.75}
          />
          <input
            aria-label="Cari halaman atau menu"
            className="w-full border-0 bg-transparent p-0 text-sm text-slate-900 placeholder:text-slate-400 focus:ring-0 focus:outline-none"
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Cari menu atau halaman..."
            ref={inputRef}
            type="text"
            value={query}
          />
          <button
            aria-label="Tutup pencarian cepat"
            className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            onClick={onClose}
            type="button"
          >
            <X aria-hidden="true" className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </div>

        <div className="max-h-[min(20rem,calc(100dvh-8.5rem))] overflow-y-auto p-2">
          {filtered.length === 0 ? (
            <p className="px-3 py-8 text-center text-xs text-slate-500">
              Tidak ada menu yang cocok dengan &ldquo;{query}&rdquo;.
            </p>
          ) : (
            <ul className="space-y-0.5">
              {filtered.map((item, idx) => {
                const Icon = item.icon;
                const isSelected = idx === activeIndex;
                return (
                  <li key={`${item.group}-${item.name}-${item.href}`}>
                    <button
                      className={`flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-sm transition-colors ${
                        isSelected
                          ? "bg-emerald-50 text-emerald-800"
                          : "text-slate-700 hover:bg-slate-50"
                      }`}
                      onClick={() => handleSelect(item)}
                      onMouseEnter={() => setActiveIndex(idx)}
                      type="button"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        {Icon && (
                          <Icon
                            aria-hidden="true"
                            className={`h-4 w-4 shrink-0 ${
                              isSelected ? "text-emerald-600" : "text-slate-400"
                            }`}
                            strokeWidth={1.75}
                          />
                        )}
                        <div className="min-w-0">
                          <p className="truncate font-medium">{item.name}</p>
                          {item.group && (
                            <p className="truncate text-[11px] text-slate-500">
                              {item.group}
                            </p>
                          )}
                        </div>
                      </div>
                      {isSelected && (
                        <CornerDownLeft
                          aria-hidden="true"
                          className="h-3.5 w-3.5 shrink-0 text-emerald-600"
                          strokeWidth={1.75}
                        />
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50 px-4 py-2 text-[11px] text-slate-500">
          <span>Navigasi cepat antar modul</span>
          <span className="font-mono">Enter pilih · Esc tutup</span>
        </div>
      </DialogPanel>
    </Dialog>
  );
}
