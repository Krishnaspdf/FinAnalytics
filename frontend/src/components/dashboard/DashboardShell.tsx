"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, FileSpreadsheet, LayoutGrid, LogOut, Receipt, Settings, ShieldCheck } from "lucide-react";
import { currentUser, logout, type User } from "@/lib/auth";
import { GlassDefs } from "@/components/landing/LiquidGlass";
import "./shell.css";

/** Three-layer liquid-glass surface for chrome only (sidebar, topbar, pills, modals).
 * Matte surfaces (stat cards, tables, charts) stay flat to keep numbers readable. */
function Glass({ className = "", pill = false, children }: { className?: string; pill?: boolean; children: ReactNode }) {
  return (
    <div className={`dg ${pill ? "dg--pill" : ""} ${className}`}>
      <span className="dg__refract" aria-hidden />
      <span className="dg__tint" aria-hidden />
      <span className="dg__shine" aria-hidden />
      <div className="dg__content">{children}</div>
    </div>
  );
}

type NavItem = {
  href: string;
  label: string;
  icon: typeof LayoutGrid;
  disabled?: boolean;
  chip?: string;
};

const NAV: NavItem[] = [
  { href: "/app",             label: "Overview",      icon: LayoutGrid },
  { href: "/app/transactions", label: "Transactions", icon: Receipt,           disabled: true, chip: "Soon" },
  { href: "/app/imports",      label: "Imports",      icon: FileSpreadsheet,   disabled: true, chip: "Soon" },
  { href: "/app/review",       label: "Review",       icon: ShieldCheck,       disabled: true, chip: "Soon" },
  { href: "/app/settings",     label: "Settings",     icon: Settings,          disabled: true, chip: "Soon" },
];

type Props = {
  title: string;
  description?: string;
  /** Optional month selector shown in the topbar; leave the handlers out to hide it. */
  month?: { label: string; onPrev: () => void; onNext: () => void; canPrev?: boolean; canNext?: boolean };
  /** Right side of the topbar — buttons, filters, whatever the page needs. */
  actions?: ReactNode;
  children: ReactNode;
};

export function DashboardShell({ title, description, month, actions, children }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    currentUser()
      .then((me) => {
        if (cancelled) return;
        if (!me) { router.replace("/login"); return; }
        setUser(me);
        setReady(true);
      })
      .catch(() => { if (!cancelled) router.replace("/login"); });
    return () => { cancelled = true; };
  }, [router]);

  if (!ready || !user) {
    // Session check in flight; keep the frame solid so there's no landing flash.
    return <div className="dash" style={{ gridTemplateColumns: "1fr" }}><div /></div>;
  }

  const initials = user.name.split(/\s+/).map((s) => s[0]).filter(Boolean).slice(0, 2).join("").toUpperCase() || "U";

  return (
    <div className="dash">
      <GlassDefs />

      <aside className="dash-side" aria-label="Primary navigation">
        <Link href="/app" className="dash-side__brand">
          <Image src="/logo.png" alt="FinAnalytics" width={200} height={62} priority />
        </Link>
        <div className="dash-side__section">Workspace</div>
        <nav className="dash-nav">
          {NAV.map(({ href, label, icon: Icon, disabled, chip }) => {
            const active = pathname === href || (href !== "/app" && pathname.startsWith(href));
            if (disabled) {
              return (
                <span key={href} className="dash-nav__link" data-disabled="true" title="Coming soon">
                  <Icon aria-hidden /><span>{label}</span>{chip && <em className="dash-nav__chip">{chip}</em>}
                </span>
              );
            }
            return (
              <Link key={href} href={href} className="dash-nav__link" aria-current={active ? "page" : undefined}>
                <Icon aria-hidden /><span>{label}</span>{chip && <em className="dash-nav__chip">{chip}</em>}
              </Link>
            );
          })}
        </nav>

        <div className="dash-side__spacer" />

        <div className="dash-side__user">
          <div className="dash-side__avatar" aria-hidden>{initials}</div>
          <div className="dash-side__who">
            <span className="dash-side__name">{user.name}</span>
            <span className="dash-side__email">{user.email}</span>
          </div>
        </div>
        <button
          type="button"
          className="dash-side__signout"
          onClick={async () => { await logout().catch(() => undefined); router.replace("/"); }}
        >
          <LogOut aria-hidden size={14} /> Sign out
        </button>
      </aside>

      <main className="dash-main">
        <div className="dash-top">
          <div className="dash-top__title">
            <h1>{title}</h1>
            {description && <p>{description}</p>}
          </div>
          <div className="dash-top__actions">
            {month && (
              <div className="dash-month" role="group" aria-label="Select month">
                <button type="button" className="dash-month__btn" onClick={month.onPrev} disabled={month.canPrev === false} aria-label="Previous month">
                  <ChevronLeft size={16} />
                </button>
                <span className="dash-month__label">{month.label}</span>
                <button type="button" className="dash-month__btn" onClick={month.onNext} disabled={month.canNext === false} aria-label="Next month">
                  <ChevronRight size={16} />
                </button>
              </div>
            )}
            {actions}
          </div>
        </div>
        <div className="dash-content">{children}</div>
      </main>
    </div>
  );
}
