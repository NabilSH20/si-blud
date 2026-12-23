import { usePage } from "@inertiajs/react";
import { AlertTriangle } from "lucide-react";
import { useEffect } from "react";
import toast, { Toaster } from "react-hot-toast";

export default function ToastListener() {
  const { flash } = usePage().props;

  useEffect(() => {
    if (flash?.success) {
      toast.success(flash.success, {
        id: flash.success,
      });
    }
    if (flash?.error) {
      toast.error(flash.error, {
        id: flash.error,
      });
    }
    if (flash?.warning) {
      toast(flash.warning, {
        id: flash.warning,
        icon: (
          <AlertTriangle
            aria-hidden="true"
            className="h-4 w-4 text-amber-600"
            strokeWidth={1.75}
          />
        ),
        duration: 6500,
        style: {
          border: "1px solid #fde68a",
          background: "#fffbeb",
          color: "#78350f",
        },
      });
    }
  }, [flash?.success, flash?.error, flash?.warning]);

  return (
    <Toaster
      position="top-right"
      toastOptions={{
        duration: 4500,
        style: {
          background: "#ffffff",
          color: "#0f172a",
          borderRadius: "10px",
          boxShadow: "0 10px 15px -3px rgba(15, 23, 42, 0.08)",
          border: "1px solid #e2e8f0",
          padding: "12px 14px",
          fontFamily: "DM Sans, system-ui, sans-serif",
          fontWeight: 500,
          fontSize: "0.8125rem",
        },
        success: {
          iconTheme: {
            primary: "#059669",
            secondary: "#ffffff",
          },
        },
        error: {
          iconTheme: {
            primary: "#e11d48",
            secondary: "#ffffff",
          },
        },
      }}
    />
  );
}
