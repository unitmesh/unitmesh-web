"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowLeftRight,
  Coins,
  Code2,
  CreditCard,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  RefreshCw,
  Send,
  ShieldCheck,
  Sparkles,
  UserCircle,
  X,
} from "lucide-react";
import { useAuth } from "@/components/auth/AuthProvider";
import { VirtualUnitsBadge } from "./VirtualUnitsNotice";
import { Badge } from "@/components/ui/Badge";

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  section: "main" | "platform" | "admin";
}

const NAV_ITEMS: NavItem[] = [
  { href: "/", label: "Overview", icon: LayoutDashboard, section: "main" },
  { href: "/accounts", label: "My Accounts", icon: CreditCard, section: "main" },
  { href: "/mint", label: "Mint Money", icon: Sparkles, section: "main" },
  { href: "/transfer", label: "Transfer", icon: Send, section: "main" },
  { href: "/convert", label: "Convert & Burn", icon: ArrowLeftRight, section: "main" },
  { href: "/transactions", label: "Transactions", icon: History, section: "main" },
  { href: "/currencies", label: "Currencies", icon: Coins, section: "main" },
  { href: "/profile", label: "Profile & Security", icon: UserCircle, section: "main" },
  { href: "/developer", label: "Developer Portal", icon: Code2, section: "platform" },
  { href: "/admin", label: "Admin Console", icon: ShieldCheck, section: "admin" },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, hasRole, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const isAdmin = hasRole("ADMIN");
  const isDeveloper = hasRole("DEVELOPER") || isAdmin;

  const handleLogout = async () => {
    await logout();
    router.replace("/login");
  };

  const renderLinks = (items: NavItem[]) =>
    items.map((item) => {
      const Icon = item.icon;
      const active =
        item.href === "/"
          ? pathname === "/"
          : pathname === item.href || pathname.startsWith(`${item.href}/`);
      return (
        <Link
          key={item.href}
          href={item.href}
          onClick={() => setMobileOpen(false)}
          className={`group flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
            active
              ? "bg-indigo-500/15 text-white ring-1 ring-inset ring-indigo-400/30"
              : "text-slate-300 hover:bg-slate-800/80 hover:text-white"
          }`}
        >
          <Icon
            className={`h-4 w-4 shrink-0 ${
              active ? "text-indigo-400" : "text-slate-400 group-hover:text-slate-200"
            }`}
          />
          <span>{item.label}</span>
        </Link>
      );
    });

  const mainNav = NAV_ITEMS.filter((i) => i.section === "main");
  const platformNav = NAV_ITEMS.filter((i) => i.section === "platform");
  const adminNav = NAV_ITEMS.filter((i) => i.section === "admin");

  const sidebarContent = (
    <div className="flex h-full flex-col bg-slate-950 text-slate-100">
      <div className="flex h-16 items-center justify-between border-b border-slate-800/80 px-5">
        <Link href="/" className="flex items-center gap-2.5" onClick={() => setMobileOpen(false)}>
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-500 to-emerald-500 font-bold text-white shadow-sm">
            U
          </div>
          <div>
            <div className="text-sm font-semibold tracking-tight text-white">UnitMesh</div>
            <div className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
              Virtual Banking
            </div>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white lg:hidden"
          aria-label="Close navigation"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-5">
        <div className="space-y-1">
          <div className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            Banking & Ledger
          </div>
          {renderLinks(mainNav)}
        </div>

        <div className="space-y-1">
          <div className="flex items-center justify-between px-3 pb-1">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              Open Platform
            </span>
            {!isDeveloper && (
              <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[9px] text-slate-400">
                Opt-in
              </span>
            )}
          </div>
          {renderLinks(platformNav)}
        </div>

        {isAdmin && (
          <div className="space-y-1">
            <div className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-emerald-400/80">
              Administration
            </div>
            {renderLinks(adminNav)}
          </div>
        )}
      </nav>

      <div className="border-t border-slate-800/80 p-4">
        <div className="flex items-center gap-3 rounded-xl bg-slate-900/90 p-3 ring-1 ring-slate-800">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-indigo-500/20 text-xs font-semibold text-indigo-300 ring-1 ring-indigo-500/30">
            {(user?.displayName || user?.username || "U").slice(0, 2).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-white">
              {user?.displayName || user?.username}
            </p>
            <p className="truncate font-mono text-[11px] text-slate-400">@{user?.username}</p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            title="Sign out"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-rose-400"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 lg:flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block lg:w-64">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-[1px]"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 w-64 max-w-[80vw]">{sidebarContent}</div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-h-screen flex-1 flex-col lg:pl-64">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-slate-200/90 bg-white/95 px-4 backdrop-blur sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 lg:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="hidden sm:block">
              <VirtualUnitsBadge />
            </div>
            <div className="sm:hidden">
              <VirtualUnitsBadge compact />
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {user?.roles?.map((role) => (
              <Badge
                key={role}
                variant={role === "ADMIN" ? "emerald" : role === "DEVELOPER" ? "indigo" : "slate"}
                className="hidden md:inline-flex"
              >
                {role}
              </Badge>
            ))}
            <button
              type="button"
              onClick={() => window.location.reload()}
              title="Refresh data"
              className="rounded-lg border border-slate-200 bg-white p-2 text-slate-500 hover:bg-slate-50 hover:text-slate-900"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>

        <footer className="border-t border-slate-200/70 bg-white/60 px-6 py-3 text-center text-[11px] text-slate-500">
          UnitMesh Virtual Banking Infrastructure · Base unit: HTS (Hỗ Trợ Số) · All balances
          represent non-redeemable virtual units with zero real-world monetary value.
        </footer>
      </div>
    </div>
  );
}
