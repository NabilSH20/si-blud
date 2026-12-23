import { Building2, Calendar, LayoutDashboard, Users } from "lucide-react";
import { useMemo } from "react";
import AppShell from "@/Layouts/AppShell";

const getUrlParams = (urlStr) => {
  try {
    if (!urlStr) {
      return new URLSearchParams();
    }
    const qIdx = urlStr.indexOf("?");
    if (qIdx === -1) {
      return new URLSearchParams();
    }
    return new URLSearchParams(urlStr.substring(qIdx));
  } catch {
    return new URLSearchParams();
  }
};

export default function AdminLayout({ children }) {
  const menuGroups = useMemo(
    () => [
      {
        title: "Menu Utama",
        items: [
          {
            name: "Dashboard",
            href: route("admin.dashboard"),
            routeName: "admin.dashboard",
            icon: LayoutDashboard,
          },
        ],
      },
      {
        title: "Master Data & Akses",
        items: [
          {
            name: "Bidang & Unit Kerja",
            routeName: "divisions.*",
            icon: Building2,
            children: [
              {
                name: "Bidang / Bagian",
                href: route("divisions.index", { tab: "divisions" }),
                isActive: (url, isParentActive) =>
                  isParentActive && !url.includes("tab=units"),
              },
              {
                name: "Unit Kerja",
                href: route("divisions.index", { tab: "units" }),
                isActive: (url, isParentActive) =>
                  isParentActive && url.includes("tab=units"),
              },
            ],
          },
          {
            name: "Kelola Pengguna",
            routeName: "users.*",
            icon: Users,
            children: [
              {
                name: "Semua Pengguna",
                href: route("users.index"),
                isActive: (url, isParentActive) => {
                  if (!isParentActive) {
                    return false;
                  }
                  const params = getUrlParams(url);
                  return !(
                    params.has("role") ||
                    params.has("division") ||
                    params.has("division_id")
                  );
                },
              },
              {
                name: "Unit Pengusul",
                isActive: (url, isParentActive) => {
                  if (!isParentActive) {
                    return false;
                  }
                  const params = getUrlParams(url);
                  return (
                    params.get("role") === "divisi" ||
                    params.has("division") ||
                    params.has("division_id")
                  );
                },
                children: [
                  {
                    name: "Pelayanan Medik",
                    href: route("users.index", {
                      role: "divisi",
                      division: "MEDIK",
                    }),
                    isActive: (url, isParentActive) => {
                      if (!isParentActive) {
                        return false;
                      }
                      const params = getUrlParams(url);
                      return (
                        params.get("division") === "MEDIK" ||
                        params.get("division") === "1" ||
                        params.get("division_id") === "1"
                      );
                    },
                  },
                  {
                    name: "Keperawatan",
                    href: route("users.index", {
                      role: "divisi",
                      division: "RAWAT",
                    }),
                    isActive: (url, isParentActive) => {
                      if (!isParentActive) {
                        return false;
                      }
                      const params = getUrlParams(url);
                      return (
                        params.get("division") === "RAWAT" ||
                        params.get("division") === "2" ||
                        params.get("division_id") === "2"
                      );
                    },
                  },
                  {
                    name: "Penunjang & Diklit",
                    href: route("users.index", {
                      role: "divisi",
                      division: "PENUNJANG_DIKLIT",
                    }),
                    isActive: (url, isParentActive) => {
                      if (!isParentActive) {
                        return false;
                      }
                      const params = getUrlParams(url);
                      return (
                        params.get("division") === "PENUNJANG_DIKLIT" ||
                        params.get("division") === "3" ||
                        params.get("division_id") === "3"
                      );
                    },
                  },
                ],
              },
              {
                name: "Perencanaan",
                href: route("users.index", { role: "perencanaan" }),
                isActive: (url, isParentActive) =>
                  isParentActive &&
                  getUrlParams(url).get("role") === "perencanaan",
              },
              {
                name: "Keuangan",
                href: route("users.index", { role: "keuangan" }),
                isActive: (url, isParentActive) =>
                  isParentActive &&
                  getUrlParams(url).get("role") === "keuangan",
              },
              {
                name: "Administrator",
                href: route("users.index", { role: "admin" }),
                isActive: (url, isParentActive) =>
                  isParentActive && getUrlParams(url).get("role") === "admin",
              },
            ],
          },
          {
            name: "Tahun Anggaran",
            href: route("fiscal-years.index"),
            routeName: "fiscal-years.*",
            icon: Calendar,
          },
        ],
      },
    ],
    []
  );

  return (
    <AppShell
      menuGroups={menuGroups}
      roleLabel="Admin"
      roleSubtitle="Master Data RSJ Tampan"
    >
      {children}
    </AppShell>
  );
}
