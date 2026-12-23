import { usePage } from "@inertiajs/react";
import {
  CheckCircle2,
  FileSpreadsheet,
  LayoutDashboard,
  Package,
} from "lucide-react";
import { useMemo } from "react";
import AppShell from "@/Layouts/AppShell";

const getRbaTabFromUrl = (url, activeTab) => {
  if (activeTab) {
    return activeTab;
  }
  try {
    const fullUrl = url.startsWith("http") ? url : `http://dummy.test${url}`;
    return new URL(fullUrl).searchParams.get("tab") || "RINGKASAN";
  } catch {
    return "RINGKASAN";
  }
};

export default function PerencanaanLayout({ children }) {
  const {
    active_year: activeYear,
    active_tab: activeTab,
    selected_year: selectedYear,
  } = usePage().props;
  const currentYear = selectedYear || activeYear;

  const menuGroups = useMemo(
    () => [
      {
        title: "Menu Utama",
        items: [
          {
            name: "Dashboard",
            href: route("perencanaan.dashboard"),
            routeName: "perencanaan.dashboard",
            icon: LayoutDashboard,
          },
        ],
      },
      {
        title: "Perencanaan Bisnis",
        items: [
          {
            name: "RBA & Pergeseran",
            routeName: "perencanaan.rba.*",
            icon: FileSpreadsheet,
            children: [
              {
                name: "Ringkasan & SiLPA",
                href: route("perencanaan.rba.index", {
                  tab: "RINGKASAN",
                  year: currentYear,
                }),
                isActive: (url, isParentActive) =>
                  isParentActive &&
                  getRbaTabFromUrl(url, activeTab) === "RINGKASAN",
              },
              {
                name: "Rincian Usulan Belanja",
                href: route("perencanaan.rba.index", {
                  tab: "RINCIAN_BARANG",
                  year: currentYear,
                }),
                isActive: (url, isParentActive) =>
                  isParentActive &&
                  getRbaTabFromUrl(url, activeTab) === "RINCIAN_BARANG",
              },
              {
                name: "Anggaran Belanja BLUD",
                href: route("perencanaan.rba.index", {
                  tab: "BELANJA",
                  year: currentYear,
                }),
                isActive: (url, isParentActive) =>
                  isParentActive &&
                  getRbaTabFromUrl(url, activeTab) === "BELANJA",
              },
              {
                name: "Target Pendapatan BLUD",
                href: route("perencanaan.rba.index", {
                  tab: "PENDAPATAN",
                  year: currentYear,
                }),
                isActive: (url, isParentActive) =>
                  isParentActive &&
                  getRbaTabFromUrl(url, activeTab) === "PENDAPATAN",
              },
              {
                name: "Kelola Versi & Pergeseran",
                href: route("perencanaan.rba.index", {
                  tab: "SHIFTS",
                  year: currentYear,
                }),
                isActive: (url, isParentActive) =>
                  isParentActive &&
                  getRbaTabFromUrl(url, activeTab) === "SHIFTS",
              },
            ],
          },
        ],
      },
      {
        title: "Katalog & Verifikasi",
        items: [
          {
            name: "Katalog SSH",
            routeName: "items.*",
            icon: Package,
            children: [
              {
                name: "Standar Baku RS",
                href: route("items.index", { source: "STANDAR" }),
                isActive: (url, isParentActive) =>
                  isParentActive &&
                  (url.includes("source=STANDAR") || !url.includes("source=")),
              },
              {
                name: "Usulan Unit Baru",
                href: route("items.index", { source: "USULAN_UNIT" }),
                isActive: (url, isParentActive) =>
                  isParentActive && url.includes("source=USULAN_UNIT"),
              },
            ],
          },
          {
            name: "Verifikasi Usulan",
            routeName: "perencanaan.requisitions.*",
            icon: CheckCircle2,
            children: [
              {
                name: "Semua Usulan",
                href: route("perencanaan.requisitions.index"),
                isActive: (url, isParentActive) =>
                  isParentActive && !url.includes("status="),
              },
              {
                name: "Menunggu Telaah",
                href: route("perencanaan.requisitions.index", {
                  status: "Pending_Perencanaan",
                }),
                isActive: (url, isParentActive) =>
                  isParentActive && url.includes("status=Pending_Perencanaan"),
              },
              {
                name: "Disetujui (ACC Final)",
                href: route("perencanaan.requisitions.index", {
                  status: "Disetujui",
                }),
                isActive: (url, isParentActive) =>
                  isParentActive && url.includes("status=Disetujui"),
              },
              {
                name: "Perlu Revisi",
                href: route("perencanaan.requisitions.index", {
                  status: "Ditolak",
                }),
                isActive: (url, isParentActive) =>
                  isParentActive && url.includes("status=Ditolak"),
              },
            ],
          },
        ],
      },
    ],
    [activeTab, currentYear]
  );

  return (
    <AppShell
      menuGroups={menuGroups}
      roleLabel="Perencanaan"
      roleSubtitle="Perencanaan & Pengadaan"
    >
      {children}
    </AppShell>
  );
}
