import type { ReactNode } from "react";
import { Link, NavLink } from "react-router-dom";
import {
  Activity,
  Anchor,
  Compass,
  FolderKanban,
  Moon,
  SlidersHorizontal,
  Sun,
} from "lucide-react";
import { useWorkspace } from "../context/WorkspaceContext";
import { SUPPORTED_CURRENCIES } from "../lib/fx";
import type { Currency } from "@contracts/frontend_types";
import { ConnectivityDrawer } from "./ConnectivityDrawer";

export function AppShell({ children }: { children: ReactNode }) {
  const { state, actions } = useWorkspace();
  const { currencySettings, telemetry, nightMode } = state;

  const navItems = [
    { to: "/app", label: "Overview", mobileLabel: "Overview", icon: FolderKanban, end: true },
    {
      to: "/app/shipments/SHP-1001",
      label: "SHP-1001 Room",
      mobileLabel: "Room",
      icon: Anchor,
      end: false,
    },
    { to: "/app/discover", label: "LSP Discovery", mobileLabel: "Discovery", icon: Compass, end: false },
    {
      to: "/app/settings",
      label: "FX Settings",
      mobileLabel: "Settings",
      icon: SlidersHorizontal,
      end: false,
    },
  ];

  return (
    <div className="min-h-dvh bg-paper text-ink lg:flex">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-locked focus:px-3 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
      >
        Skip to main content
      </a>

      {/* Desktop SaaS Left Sidebar */}
      <aside className="hidden lg:flex lg:w-60 lg:shrink-0 lg:flex-col lg:border-r lg:border-border lg:bg-surface">
        <div className="flex h-14 items-center border-b border-border px-4">
          <Link
            to="/"
            className="flex items-center gap-2.5 rounded-lg py-1 text-ink transition-colors hover:text-locked"
          >
            <span
              aria-hidden="true"
              className="flex h-7 w-7 items-center justify-center rounded-lg bg-locked text-xs font-bold text-white shadow-xs"
            >
              S
            </span>
            <span className="flex flex-col">
              <span className="text-sm font-semibold leading-tight tracking-tight">
                Sutra × Logithon
              </span>
              <span className="font-mono text-[10px] text-ink-muted" translate="no">
                XportPRO Workspace
              </span>
            </span>
          </Link>
        </div>

        <nav aria-label="Sidebar navigation" className="flex-1 space-y-1 px-3 py-4">
          <div className="px-2 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
            Operations
          </div>
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors ${
                    isActive
                      ? "bg-locked-surface text-locked"
                      : "text-ink-secondary hover:bg-surface-elevated hover:text-ink"
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="border-t border-border p-3">
          <button
            type="button"
            onClick={() => actions.setConnectivityOpen(true)}
            className="pressable w-full rounded-xl border border-border bg-paper p-3 text-left transition-colors hover:border-border-strong"
          >
            <div className="flex items-center justify-between text-xs font-semibold text-ink">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-sighted" />
                Agent Bus Live
              </span>
              <Activity className="h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />
            </div>
            <div className="mt-1.5 font-mono text-[11px] text-ink-muted tabular-nums">
              {telemetry.deterministic_pct.toFixed(0)}% deterministic · ${telemetry.total_cost_usd.toFixed(3)}
            </div>
          </button>
        </div>
      </aside>

      {/* Main Content Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-border bg-surface/95 backdrop-blur-sm">
          <div className="flex h-14 items-center justify-between gap-3 px-4 sm:px-6">
            <div className="flex items-center gap-3 lg:hidden">
              <Link
                to="/"
                className="flex items-center gap-2 text-ink"
              >
                <span
                  aria-hidden="true"
                  className="flex h-7 w-7 items-center justify-center rounded-lg bg-locked text-xs font-bold text-white"
                >
                  S
                </span>
                <span className="text-sm font-semibold tracking-tight">Sutra</span>
              </Link>
            </div>

            <div className="hidden items-center gap-2 text-xs text-ink-muted lg:flex">
              <span className="rounded-md bg-surface-elevated px-2 py-0.5 font-mono text-[11px] font-medium text-ink-secondary">
                ENV: LOCAL OLLAMA + FASTAPI
              </span>
              <span>·</span>
              <span>MSME Export Connectivity Hub</span>
            </div>

            <div className="flex items-center gap-2">
              <label className="sr-only" htmlFor="header-currency-select">
                Display currency
              </label>
              <div className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-2.5 py-1 text-xs">
                <span className="text-ink-muted">FX</span>
                <select
                  id="header-currency-select"
                  value={currencySettings.default_currency}
                  onChange={(e) =>
                    void actions.setCurrency(e.target.value as Currency, false)
                  }
                  disabled={state.isLoadingSettings}
                  className="rounded bg-surface font-mono text-xs font-semibold text-ink focus:outline-none"
                  aria-label="Default display currency"
                >
                  {SUPPORTED_CURRENCIES.map((cur) => (
                    <option key={cur} value={cur}>
                      {cur}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                onClick={actions.toggleNightMode}
                aria-pressed={nightMode}
                className={`pressable inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium ${
                  nightMode
                    ? "border-holding-border bg-holding-surface text-holding"
                    : "border-border bg-surface text-ink-secondary hover:border-border-strong hover:text-ink"
                }`}
              >
                {nightMode ? (
                  <Moon className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Sun className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span className="hidden sm:inline">{nightMode ? "Night Card On" : "Night Card"}</span>
              </button>

              <button
                type="button"
                onClick={() => actions.setConnectivityOpen(true)}
                className="pressable inline-flex items-center gap-2 rounded-lg border border-border bg-surface px-3 py-1.5 text-xs font-medium text-ink hover:border-border-strong hover:bg-surface-elevated"
              >
                <Activity className="h-3.5 w-3.5 text-sighted" aria-hidden="true" />
                <span className="hidden sm:inline">Connectivity</span>
                <span className="font-mono text-ink-muted tabular-nums">
                  ${telemetry.total_cost_usd.toFixed(3)}
                </span>
              </button>
            </div>
          </div>

          {/* Mobile 4-tab nav */}
          <nav
            aria-label="Mobile workspace navigation"
            className="grid grid-cols-4 gap-1 border-t border-border px-2 py-1.5 lg:hidden"
          >
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `inline-flex items-center justify-center gap-1 rounded-lg px-1.5 py-1.5 text-[11px] font-medium transition-colors ${
                      isActive
                        ? "bg-locked-surface text-locked"
                        : "text-ink-muted hover:text-ink"
                    }`
                  }
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">{item.mobileLabel}</span>
                </NavLink>
              );
            })}
          </nav>
        </header>

        <main
          id="main-content"
          className="mx-auto w-full max-w-[1320px] flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8"
        >
          {children}
        </main>
      </div>

      <ConnectivityDrawer />
    </div>
  );
}
