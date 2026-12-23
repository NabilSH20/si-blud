import { router, usePage } from "@inertiajs/react";
import { AlertTriangle, LogOut } from "lucide-react";
import { useState } from "react";

export default function ImpersonateBanner() {
  const { auth } = usePage().props;
  const impersonator = auth?.impersonator;
  const currentUser = auth?.user;
  const [isLeaving, setIsLeaving] = useState(false);

  if (!impersonator) {
    return null;
  }

  const handleLeave = () => {
    if (isLeaving) {
      return;
    }
    router.post(
      route("superadmin.impersonate.leave"),
      {},
      {
        onStart: () => setIsLeaving(true),
        onFinish: () => setIsLeaving(false),
      }
    );
  };

  return (
    <div className="sticky top-0 z-50 border-b border-amber-300 bg-amber-600 px-4 py-2 text-white">
      <div className="mx-auto flex max-w-[1440px] flex-col items-center justify-between gap-2 text-xs font-medium sm:flex-row">
        <div className="flex items-center gap-2">
          <AlertTriangle
            aria-hidden="true"
            className="h-4 w-4 shrink-0 text-amber-100"
            strokeWidth={1.75}
          />
          <span>
            <strong className="font-semibold">Mode Troubleshooting:</strong>{" "}
            Masuk atas nama{" "}
            <strong className="font-semibold underline">
              {currentUser?.name}
            </strong>{" "}
            ({currentUser?.role}) oleh Super Admin ({impersonator?.name}).
          </span>
        </div>

        <button
          className="inline-flex h-7 shrink-0 items-center gap-1.5 rounded-lg bg-white px-3 text-xs font-semibold whitespace-nowrap text-slate-900 transition-colors hover:bg-amber-50 disabled:opacity-60"
          disabled={isLeaving}
          onClick={handleLeave}
          type="button"
        >
          <LogOut
            aria-hidden="true"
            className="h-3.5 w-3.5 text-amber-700"
            strokeWidth={1.75}
          />
          <span>{isLeaving ? "Kembali..." : "Kembali ke Super Admin"}</span>
        </button>
      </div>
    </div>
  );
}
