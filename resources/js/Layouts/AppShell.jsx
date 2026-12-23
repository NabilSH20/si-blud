import { Popover, PopoverButton, PopoverPanel } from "@headlessui/react";
import { Link, usePage } from "@inertiajs/react";
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  ChevronDown,
  LogOut,
  Menu as MenuIcon,
  Search,
  User as UserIcon,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import ImpersonateBanner from "@/Components/ImpersonateBanner";
import ProfileSettingsModal from "@/Components/ProfileSettingsModal";
import SessionMonitor from "@/Components/SessionMonitor";
import ToastListener from "@/Components/ToastListener";
import { Badge } from "@/Components/ui/Badge";
import { QuickJumpDialog } from "@/Components/ui/QuickJumpDialog";

const flattenQuickJumpItems = (menuGroups, extraItems = []) => {
  const out = [];
  for (const group of menuGroups) {
    for (const item of group.items || []) {
      if (item.href) {
        out.push({
          name: item.name,
          group: group.title,
          href: item.href,
          icon: item.icon,
        });
      }
      if (item.children) {
        for (const child of item.children) {
          if (child.href) {
            out.push({
              name: `${item.name}: ${child.name}`,
              group: group.title,
              href: child.href,
              icon: item.icon,
            });
          }
          if (child.children) {
            for (const sub of child.children) {
              if (sub.href) {
                out.push({
                  name: `${child.name}: ${sub.name}`,
                  group: group.title,
                  href: sub.href,
                  icon: item.icon,
                });
              }
            }
          }
        }
      }
    }
  }
  return [...out, ...extraItems];
};

const NOTIF_TONE_ICON = {
  rose: "text-rose-600 bg-rose-50",
  amber: "text-amber-600 bg-amber-50",
  emerald: "text-emerald-600 bg-emerald-50",
  slate: "text-slate-600 bg-slate-100",
};

export default function AppShell({
  children,
  menuGroups = [],
  roleLabel = "Pengguna",
  sidebarFooterAction = null,
  extraQuickJumpItems = [],
  userSubtitle = null,
}) {
  const { auth, notifications = [] } = usePage().props;
  const { url } = usePage();
  const user = auth?.user || {};

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [quickJumpOpen, setQuickJumpOpen] = useState(false);
  const [openDropdowns, setOpenDropdowns] = useState({});

  // Open profile modal when URL has ?profile=...
  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      if (params.get("profile")) {
        setProfileModalOpen(true);
      }
    }
  }, [url]);

  // Auto-expand active parent menus on route change
  useEffect(() => {
    const nextOpen = {};
    for (const group of menuGroups) {
      for (const item of group.items || []) {
        if (item.children) {
          const parentActive =
            typeof item.isActive === "function"
              ? item.isActive(url)
              : item.routeName
                ? route().current(item.routeName)
                : false;
          if (parentActive) {
            nextOpen[item.name] = true;
            for (const child of item.children) {
              if (
                child.children &&
                typeof child.isActive === "function" &&
                child.isActive(url, parentActive)
              ) {
                nextOpen[child.name] = true;
              }
            }
          }
        }
      }
    }
    if (Object.keys(nextOpen).length > 0) {
      setOpenDropdowns((prev) => ({ ...prev, ...nextOpen }));
    }
  }, [url, menuGroups]);

  // Keyboard shortcuts: Ctrl+K / Cmd+K for Quick Jump, Escape for mobile drawer
  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setQuickJumpOpen((prev) => !prev);
      } else if (e.key === "Escape" && sidebarOpen) {
        setSidebarOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [sidebarOpen]);

  const quickJumpItems = useMemo(
    () => flattenQuickJumpItems(menuGroups, extraQuickJumpItems),
    [menuGroups, extraQuickJumpItems]
  );

  const hasNotifications =
    Array.isArray(notifications) && notifications.length > 0;

  return (
    <div className="min-h-[100dvh] overflow-x-clip bg-[#F2F2F2] font-sans text-slate-900 antialiased">
      <ImpersonateBanner />
      <ToastListener />
      <SessionMonitor />

      {/* Mobile Drawer Backdrop */}
      {sidebarOpen && (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-40 bg-slate-900/40 transition-opacity lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        aria-label="Navigasi utama"
        className={`fixed inset-y-0 left-0 z-50 flex h-[100dvh] w-72 flex-col overflow-y-auto border-r border-emerald-200/80 bg-gradient-to-b from-[#F4FCF9] via-[#E6F8F0] to-[#D1F2E4] transition-transform duration-200 ease-out lg:w-64 lg:translate-x-0 lg:overflow-y-visible ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {/* Brand Header */}
        <div className="flex h-16 shrink-0 items-center justify-between gap-2 px-4 [@media(max-height:500px)]:h-12">
          <Link
            className="flex min-w-0 items-center"
            href={menuGroups?.[0]?.items?.[0]?.href || "/"}
          >
            <img
              alt="Logo RS Jiwa Tampan"
              className="h-9 w-auto max-w-full shrink-0 object-contain lg:h-10 [@media(max-height:500px)]:h-8"
              height="40"
              src="/images/logo-vertikal-rsj.png"
              width="140"
            />
          </Link>

          <button
            aria-label="Tutup menu navigasi"
            className="rounded-lg p-1.5 text-slate-600 hover:bg-white/70 hover:text-slate-900 lg:hidden"
            onClick={() => setSidebarOpen(false)}
            type="button"
          >
            <X aria-hidden="true" className="h-5 w-5" strokeWidth={1.75} />
          </button>
        </div>

        {/* Navigation Groups */}
        <div className="flex-1 space-y-5 overflow-y-auto px-3 py-4 [@media(max-height:500px)]:space-y-3 [@media(max-height:500px)]:overflow-visible [@media(max-height:500px)]:py-2.5">
          {menuGroups.map((group) => (
            <div key={group.title}>
              <p className="mb-1.5 px-3 text-[11px] font-semibold tracking-wide text-emerald-800/70 uppercase">
                {group.title}
              </p>
              <nav className="space-y-0.5">
                {(group.items || []).map((item) => {
                  const Icon = item.icon;
                  const hasChildren =
                    Array.isArray(item.children) && item.children.length > 0;
                  const isParentActive =
                    typeof item.isActive === "function"
                      ? item.isActive(url)
                      : item.routeName
                        ? route().current(item.routeName)
                        : false;

                  if (hasChildren) {
                    const isOpen = openDropdowns[item.name] ?? isParentActive;

                    return (
                      <div className="space-y-0.5" key={item.name}>
                        <button
                          aria-expanded={isOpen}
                          className={`group flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm transition-colors ${
                            isParentActive
                              ? "bg-white font-semibold text-emerald-800 shadow-sm ring-1 ring-emerald-200/80"
                              : "font-medium text-slate-700 hover:bg-white/60 hover:text-emerald-950"
                          }`}
                          onClick={() =>
                            setOpenDropdowns((prev) => ({
                              ...prev,
                              [item.name]: !isOpen,
                            }))
                          }
                          type="button"
                        >
                          <span className="flex min-w-0 items-center gap-2.5">
                            {Icon && (
                              <Icon
                                aria-hidden="true"
                                className={`h-4 w-4 shrink-0 ${
                                  isParentActive
                                    ? "text-emerald-600"
                                    : "text-emerald-700/65 group-hover:text-emerald-800"
                                }`}
                                strokeWidth={1.75}
                              />
                            )}
                            <span className="truncate">{item.name}</span>
                          </span>
                          <ChevronDown
                            aria-hidden="true"
                            className={`h-3.5 w-3.5 shrink-0 text-emerald-700/60 transition-transform duration-150 ${
                              isOpen ? "rotate-180" : ""
                            }`}
                            strokeWidth={1.75}
                          />
                        </button>

                        {isOpen && (
                          <div className="ml-5 space-y-0.5 border-l border-emerald-200/80 py-0.5 pl-3">
                            {item.children.map((child) => {
                              if (
                                Array.isArray(child.children) &&
                                child.children.length > 0
                              ) {
                                const isSubActive =
                                  typeof child.isActive === "function"
                                    ? child.isActive(url, isParentActive)
                                    : false;
                                const isSubOpen =
                                  openDropdowns[child.name] ?? isSubActive;

                                return (
                                  <div className="space-y-0.5" key={child.name}>
                                    <button
                                      aria-expanded={isSubOpen}
                                      className={`flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-left text-xs transition-colors ${
                                        isSubActive
                                          ? "bg-white/70 font-semibold text-emerald-800"
                                          : "font-medium text-slate-700 hover:bg-white/60 hover:text-emerald-950"
                                      }`}
                                      onClick={() =>
                                        setOpenDropdowns((prev) => ({
                                          ...prev,
                                          [child.name]: !isSubOpen,
                                        }))
                                      }
                                      type="button"
                                    >
                                      <span className="truncate">
                                        {child.name}
                                      </span>
                                      <ChevronDown
                                        aria-hidden="true"
                                        className={`h-3 w-3 shrink-0 text-emerald-700/60 transition-transform ${
                                          isSubOpen ? "rotate-180" : ""
                                        }`}
                                        strokeWidth={1.75}
                                      />
                                    </button>

                                    {isSubOpen && (
                                      <div className="ml-2.5 space-y-0.5 border-l border-emerald-200/80 py-0.5 pl-2.5">
                                        {child.children.map((sub) => {
                                          const isSubItemActive =
                                            typeof sub.isActive === "function"
                                              ? sub.isActive(
                                                  url,
                                                  isParentActive
                                                )
                                              : false;
                                          return (
                                            <Link
                                              className={`block truncate rounded-md px-2 py-1.5 text-xs transition-colors ${
                                                isSubItemActive
                                                  ? "bg-white/90 font-semibold text-emerald-800 shadow-sm ring-1 ring-emerald-200/70"
                                                  : "font-medium text-slate-700 hover:bg-white/60 hover:text-emerald-950"
                                              }`}
                                              href={sub.href}
                                              key={sub.name}
                                              onClick={() =>
                                                setSidebarOpen(false)
                                              }
                                            >
                                              {sub.name}
                                            </Link>
                                          );
                                        })}
                                      </div>
                                    )}
                                  </div>
                                );
                              }

                              const isChildActive =
                                typeof child.isActive === "function"
                                  ? child.isActive(url, isParentActive)
                                  : false;

                              return (
                                <Link
                                  className={`block truncate rounded-md px-2.5 py-1.5 text-xs transition-colors ${
                                    isChildActive
                                      ? "bg-white/90 font-semibold text-emerald-800 shadow-sm ring-1 ring-emerald-200/70"
                                      : "font-medium text-slate-700 hover:bg-white/60 hover:text-emerald-950"
                                  }`}
                                  href={child.href}
                                  key={child.name}
                                  onClick={() => setSidebarOpen(false)}
                                >
                                  {child.name}
                                </Link>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  }

                  return (
                    <Link
                      className={`group flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition-colors ${
                        isParentActive
                          ? "bg-white font-semibold text-emerald-800 shadow-sm ring-1 ring-emerald-200/80"
                          : "font-medium text-slate-700 hover:bg-white/60 hover:text-emerald-950"
                      }`}
                      href={item.href}
                      key={item.name}
                      onClick={() => setSidebarOpen(false)}
                    >
                      {Icon && (
                        <Icon
                          aria-hidden="true"
                          className={`h-4 w-4 shrink-0 ${
                            isParentActive
                              ? "text-emerald-600"
                              : "text-emerald-700/65 group-hover:text-emerald-800"
                          }`}
                          strokeWidth={1.75}
                        />
                      )}
                      <span className="truncate">{item.name}</span>
                    </Link>
                  );
                })}
              </nav>
            </div>
          ))}

          {sidebarFooterAction && (
            <div className="pt-1">{sidebarFooterAction}</div>
          )}
        </div>
      </aside>

      {/* Main Area */}
      <div className="flex min-h-screen flex-col lg:pl-64">
        {/* Topbar */}
        <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-slate-200/80 bg-white px-4 sm:px-6 lg:px-8 [@media(max-height:500px)]:h-12">
          {/* Left: Mobile Drawer Button & Quick Jump */}
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            <button
              aria-label="Buka menu navigasi"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 lg:hidden"
              onClick={() => setSidebarOpen(true)}
              type="button"
            >
              <MenuIcon
                aria-hidden="true"
                className="h-4 w-4"
                strokeWidth={1.75}
              />
            </button>

            <button
              aria-label="Buka pencarian menu cepat"
              className="flex h-9 w-full max-w-xs items-center gap-2 rounded-lg border border-slate-200 bg-slate-50/70 px-3 text-xs text-slate-500 transition-colors hover:border-slate-300 hover:bg-white sm:text-sm"
              onClick={() => setQuickJumpOpen(true)}
              type="button"
            >
              <Search
                aria-hidden="true"
                className="h-4 w-4 shrink-0 text-slate-400"
                strokeWidth={1.75}
              />
              <span className="truncate">Cari menu...</span>
            </button>
          </div>

          {/* Right: Real Notifications, Profile Dropdown */}
          <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
            {/* Real Notifications Popover */}
            <Popover className="relative">
              <PopoverButton
                aria-label="Notifikasi sistem"
                className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900"
                title="Notifikasi"
              >
                <Bell
                  aria-hidden="true"
                  className="h-4 w-4"
                  strokeWidth={1.75}
                />
                {hasNotifications && (
                  <span
                    aria-hidden="true"
                    className="absolute top-2 right-2 h-2 w-2 rounded-full bg-rose-600 ring-2 ring-white"
                  />
                )}
              </PopoverButton>

              <PopoverPanel
                anchor="bottom end"
                className="z-50 mt-2 max-h-[calc(100dvh-4rem)] w-80 overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-lg focus:outline-none"
              >
                {({ close }) => (
                  <div>
                    <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                      <span className="text-xs font-semibold text-slate-900">
                        Notifikasi
                      </span>
                      <span className="text-[11px] font-medium text-slate-500 tabular-nums">
                        {notifications.length} aktif
                      </span>
                    </div>

                    {hasNotifications ? (
                      <div className="max-h-[min(20rem,calc(100dvh-8rem))] divide-y divide-slate-100 overflow-y-auto">
                        {notifications.map((notif) => {
                          const toneClass =
                            NOTIF_TONE_ICON[notif.tone] ||
                            NOTIF_TONE_ICON.slate;
                          const itemBody = (
                            <>
                              <div
                                className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${toneClass}`}
                              >
                                <AlertTriangle
                                  aria-hidden="true"
                                  className="h-3.5 w-3.5"
                                  strokeWidth={1.75}
                                />
                              </div>
                              <div className="min-w-0">
                                <p className="text-xs font-semibold text-slate-900">
                                  {notif.title}
                                </p>
                                <p className="mt-0.5 text-[11px] leading-relaxed text-slate-500">
                                  {notif.description}
                                </p>
                              </div>
                            </>
                          );

                          return notif.href ? (
                            <Link
                              className="flex items-start gap-2.5 px-4 py-3 text-left transition-colors hover:bg-slate-50"
                              href={notif.href}
                              key={notif.id}
                              onClick={() => close()}
                            >
                              {itemBody}
                            </Link>
                          ) : (
                            <div
                              className="flex items-start gap-2.5 px-4 py-3 text-left transition-colors hover:bg-slate-50"
                              key={notif.id}
                            >
                              {itemBody}
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="px-4 py-8 text-center">
                        <CheckCircle2
                          aria-hidden="true"
                          className="mx-auto h-6 w-6 text-emerald-600"
                          strokeWidth={1.75}
                        />
                        <p className="mt-2 text-xs font-medium text-slate-700">
                          Tidak ada notifikasi tertunda
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-500">
                          Semua antrean dalam kondisi terkendali.
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </PopoverPanel>
            </Popover>

            {/* User Profile Dropdown (Popover keeps native role="button" on Keluar link for E2E) */}
            <Popover className="relative">
              <PopoverButton className="flex h-10 items-center gap-2.5 rounded-lg border border-transparent px-1.5 pr-2 transition-colors hover:border-slate-200 hover:bg-slate-50">
                {user?.avatar ? (
                  <img
                    alt={user.name || "Foto profil"}
                    className="h-8 w-8 shrink-0 rounded-full object-cover ring-1 ring-slate-200"
                    height="32"
                    src={user.avatar_url || `/storage/${user.avatar}`}
                    width="32"
                  />
                ) : (
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-xs font-semibold text-white">
                    {user?.name?.charAt(0)?.toUpperCase() || "U"}
                  </div>
                )}
                <div className="hidden min-w-0 text-left md:block">
                  <span className="block max-w-[130px] truncate text-xs leading-tight font-semibold text-slate-900">
                    {user?.name || "Pengguna"}
                  </span>
                  <span className="block max-w-[130px] truncate text-[11px] leading-tight text-slate-500">
                    {userSubtitle || roleLabel}
                  </span>
                </div>
                <ChevronDown
                  aria-hidden="true"
                  className="hidden h-3.5 w-3.5 text-slate-400 md:block"
                  strokeWidth={1.75}
                />
              </PopoverButton>

              <PopoverPanel
                anchor="bottom end"
                className="z-50 mt-2 max-h-[calc(100dvh-4rem)] w-60 overflow-y-auto rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg focus:outline-none"
              >
                {({ close }) => (
                  <>
                    <div className="border-b border-slate-100 px-3 py-2.5">
                      <p className="truncate text-xs font-semibold text-slate-900">
                        {user?.name}
                      </p>
                      <p className="truncate text-[11px] text-slate-500">
                        {user?.email}
                      </p>
                      <div className="mt-2">
                        <Badge tone="emerald">{roleLabel}</Badge>
                      </div>
                    </div>

                    <div className="py-1">
                      <button
                        className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900"
                        onClick={() => {
                          close();
                          setProfileModalOpen(true);
                        }}
                        type="button"
                      >
                        <UserIcon
                          aria-hidden="true"
                          className="h-4 w-4 text-slate-400"
                          strokeWidth={1.75}
                        />
                        Pengaturan Profil
                      </button>
                    </div>

                    <div className="border-t border-slate-100 pt-1">
                      <Link
                        as="button"
                        className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-rose-600 transition-colors hover:bg-rose-50 hover:text-rose-700"
                        href={route("logout")}
                        method="post"
                        onClick={() => close()}
                      >
                        <LogOut
                          aria-hidden="true"
                          className="h-4 w-4"
                          strokeWidth={1.75}
                        />
                        Keluar (Log Out)
                      </Link>
                    </div>
                  </>
                )}
              </PopoverPanel>
            </Popover>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1">
          <div className="mx-auto w-full max-w-[1920px] px-4 py-6 sm:px-6 lg:px-8">
            {children}
          </div>
        </main>
      </div>

      <ProfileSettingsModal
        onClose={() => setProfileModalOpen(false)}
        show={profileModalOpen}
      />
      <QuickJumpDialog
        items={quickJumpItems}
        onClose={() => setQuickJumpOpen(false)}
        open={quickJumpOpen}
      />
    </div>
  );
}
