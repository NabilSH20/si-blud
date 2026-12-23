import {
  Activity,
  Calendar,
  FileSpreadsheet,
  FileText,
  LayoutDashboard,
  Settings,
  Users,
  Wallet,
} from "lucide-react";
import { useMemo } from "react";
import AppShell from "@/Layouts/AppShell";

export default function SuperAdminLayout({ children }) {
  const menuGroups = useMemo(
    () => [
      {
        title: "Menu Utama",
        items: [
          {
            name: "Dashboard Global",
            href: route("superadmin.dashboard"),
            routeName: "superadmin.dashboard",
            icon: LayoutDashboard,
          },
          {
            name: "Manajemen Akun",
            href: route("superadmin.users.index"),
            routeName: "superadmin.users.*",
            icon: Users,
          },
        ],
      },
      {
        title: "Pemantauan Lintas Modul",
        items: [
          {
            name: "Monitoring RBA",
            href: route("superadmin.monitoring.rba"),
            routeName: "superadmin.monitoring.rba",
            icon: FileSpreadsheet,
          },
          {
            name: "Monitoring Usulan Belanja",
            href: route("superadmin.monitoring.requisitions"),
            routeName: "superadmin.monitoring.requisitions",
            icon: FileText,
          },
          {
            name: "Monitoring Kas & Realisasi",
            href: route("superadmin.monitoring.finance"),
            routeName: "superadmin.monitoring.finance",
            icon: Wallet,
          },
        ],
      },
      {
        title: "Sistem & Keamanan",
        items: [
          {
            name: "Audit Log Sistem",
            href: route("superadmin.audit-logs.index"),
            routeName: "superadmin.audit-logs.*",
            icon: Activity,
          },
          {
            name: "Pengaturan Dokumen",
            href: route("superadmin.settings.index"),
            routeName: "superadmin.settings.*",
            icon: Settings,
          },
          {
            name: "Tahun Anggaran & Tutup Buku",
            href: route("superadmin.fiscal-years.index"),
            routeName: "superadmin.fiscal-years.*",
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
      roleLabel="Super Admin"
      roleSubtitle="Root Management SIM-RS"
    >
      {children}
    </AppShell>
  );
}
