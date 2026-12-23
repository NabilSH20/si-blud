import { Link, usePage } from "@inertiajs/react";
import { FileText, LayoutDashboard, Plus } from "lucide-react";
import { useMemo } from "react";
import AppShell from "@/Layouts/AppShell";

const getUrlStatus = (url) => {
  try {
    const fullUrl = url.startsWith("http") ? url : `http://dummy.test${url}`;
    return new URL(fullUrl).searchParams.get("status") || "ALL";
  } catch {
    return "ALL";
  }
};

export default function DivisiLayout({ children }) {
  const { auth } = usePage().props;
  const user = auth?.user || {};

  const menuGroups = useMemo(
    () => [
      {
        title: "Menu Utama",
        items: [
          {
            name: "Dashboard Unit",
            href: route("divisi.dashboard"),
            routeName: "divisi.dashboard",
            icon: LayoutDashboard,
          },
        ],
      },
      {
        title: "Pengadaan BLUD",
        items: [
          {
            name: "Usulan Belanja",
            routeName: "requisitions.*",
            icon: FileText,
            children: [
              {
                name: "Semua Usulan",
                href: route("requisitions.index"),
                isActive: (url, isParentActive) =>
                  isParentActive && getUrlStatus(url) === "ALL",
              },
              {
                name: "Menunggu Telaah",
                href: route("requisitions.index", {
                  status: "Pending_Perencanaan",
                }),
                isActive: (url, isParentActive) =>
                  isParentActive && getUrlStatus(url) === "Pending_Perencanaan",
              },
              {
                name: "Disetujui (ACC Final)",
                href: route("requisitions.index", {
                  status: "Disetujui",
                }),
                isActive: (url, isParentActive) =>
                  isParentActive && getUrlStatus(url) === "Disetujui",
              },
              {
                name: "Perlu Revisi",
                href: route("requisitions.index", {
                  status: "Ditolak",
                }),
                isActive: (url, isParentActive) =>
                  isParentActive && getUrlStatus(url) === "Ditolak",
              },
            ],
          },
        ],
      },
    ],
    []
  );

  const subtitle =
    user?.unit?.name || user?.division?.name || "Unit Pengusul SI-BLUD";

  return (
    <AppShell
      menuGroups={menuGroups}
      roleLabel="Unit Pengusul"
      roleSubtitle={subtitle}
      sidebarFooterAction={
        <Link
          className="flex items-center justify-center gap-2 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-700"
          href={route("requisitions.index", { create: true })}
        >
          <Plus aria-hidden="true" className="h-4 w-4" strokeWidth={1.75} />
          <span>Buat Usulan Baru</span>
        </Link>
      }
      userSubtitle={
        user?.unit?.unit_code ||
        user?.division?.division_code ||
        "Unit Pengusul"
      }
    >
      {children}
    </AppShell>
  );
}
