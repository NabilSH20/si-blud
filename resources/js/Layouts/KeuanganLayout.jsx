import {
  FileSpreadsheet,
  FileText,
  LayoutDashboard,
  PiggyBank,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { useMemo } from "react";
import AppShell from "@/Layouts/AppShell";

const getCategoryFromUrl = (rawUrl) => {
  try {
    const fullUrl = rawUrl.startsWith("http")
      ? rawUrl
      : `http://dummy.test${rawUrl}`;
    return new URL(fullUrl).searchParams.get("category");
  } catch {
    return null;
  }
};

export default function KeuanganLayout({ children }) {
  const menuGroups = useMemo(
    () => [
      {
        title: "Menu Utama",
        items: [
          {
            name: "Dashboard",
            href: route("keuangan.dashboard"),
            routeName: "keuangan.dashboard",
            icon: LayoutDashboard,
          },
        ],
      },
      {
        title: "Anggaran & Kas BLUD",
        items: [
          {
            name: "Pendapatan BLUD",
            routeName: "revenues.*",
            icon: Wallet,
            children: [
              {
                name: "Semua",
                href: route("revenues.index"),
                isActive: (url, isParentActive) =>
                  isParentActive && !getCategoryFromUrl(url),
              },
              {
                name: "Jasa Layanan",
                href: route("revenues.index", {
                  category: "Jasa Layanan",
                }),
                isActive: (url, isParentActive) =>
                  isParentActive && getCategoryFromUrl(url) === "Jasa Layanan",
              },
              {
                name: "Hasil Kerja Sama",
                href: route("revenues.index", {
                  category: "Hasil Kerja Sama",
                }),
                isActive: (url, isParentActive) =>
                  isParentActive &&
                  getCategoryFromUrl(url) === "Hasil Kerja Sama",
              },
              {
                name: "Lain-lain BLUD Sah",
                href: route("revenues.index", {
                  category: "Lain-lain BLUD Sah",
                }),
                isActive: (url, isParentActive) =>
                  isParentActive &&
                  getCategoryFromUrl(url) === "Lain-lain BLUD Sah",
              },
            ],
          },
          {
            name: "Pagu DPA-BLUD",
            href: route("budgets.index"),
            routeName: "budgets.*",
            icon: PiggyBank,
          },
        ],
      },
      {
        title: "Laporan & Akuntabilitas",
        items: [
          {
            name: "Matriks 12 Bulan",
            href: route("reports.revenue-monthly-matrix"),
            routeName: "reports.revenue-monthly-matrix*",
            icon: FileSpreadsheet,
          },
          {
            name: "Laporan Realisasi",
            href: route("reports.index"),
            routeName: "reports.index",
            icon: FileText,
          },
          {
            name: "Surplus / Defisit",
            href: route("reports.surplus-deficit"),
            routeName: "reports.surplus-deficit*",
            icon: TrendingUp,
          },
        ],
      },
    ],
    []
  );

  return (
    <AppShell
      menuGroups={menuGroups}
      roleLabel="Keuangan"
      roleSubtitle="Bagian Keuangan & Anggaran"
    >
      {children}
    </AppShell>
  );
}
