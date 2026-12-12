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
    { to: "/app", label: "Dispatch Home", icon: FolderKanban, end: true },
    {
      to: "/app/shipments/SHP-1001",
      label: "SHP-1001 Room",
      icon: Anchor,
      end: false,
    },
    { to: "/app/discover", label: "LSP Discovery", icon: Compass, end: false },
    {
      to: "/app/settings",
      label: "FX Settings",
      icon: SlidersHorizontal,
      end: false,
    },
  ];

  return (
    <div className="min-h-dvh bg-paper text-ink">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-holding focus:px-3 focus:py-2 focus:text-sm focus:font-semibold focus:text-paper"
      >
        Skip to main content
      </a>

      <header className="sticky top-0 z-30 border-b border-border bg-paper/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-[1400px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-6">
            <Link
              to="/"
              className="group flex items-center gap-2.5 rounded-lg py-1 pr-2 text-ink transition-colors hover:text-holding"
            >
              <span
                aria-hidden="true"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-border-strong bg-surface font-serif text-base font-semibold text-holding"
              >
                S
              </span>
              <span className="flex flex-col">
                <span className="font-serif text-base font-semibold leading-tight tracking-tight">
                  Sutra × Logithon
                </span>
                <span className="font-mono text-[11px] text-ink-muted" translate="no">
                  XportPRO Cargo Passport
                </span>
              </span>
            </Link>

            <nav aria-label="Workspace navigation" className="hidden items-center gap-1 lg:flex">
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    className={({ isActive }) =>
                      `inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                        isActive
                          ? "bg-surface-elevated text-ink border border-border-strong"
                          : "text-ink-muted hover:bg-surface hover:text-ink border border-transparent"
                      }`
                    }
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </nav>
          </div>

          <div className="flex flex-wrap items-center gap-2">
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
                className="cursor-pointer rounded bg-surface font-mono text-xs font-semibold text-ink focus:outline-none"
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
              <span>{nightMode ? "Night Card On" : "Night Card"}</span>
            </button>

            <button
              type="button"
              onClick={() => actions.setConnectivityOpen(true)}
              className="pressable inline-flex items-center gap-2 rounded-lg border border-sighted-border bg-sighted-surface px-3 py-1.5 text-xs font-medium text-sighted hover:brightness-110"
            >
              <Activity className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Connectivity &amp; Bus</span>
              <span className="font-mono tabular-nums">
                ${telemetry.total_cost_usd.toFixed(3)} · {telemetry.deterministic_pct.toFixed(0)}%
              </span>
            </button>
          </div>
        </div>

        {/* Mobile/Tablet sub-nav */}
        <nav
          aria-label="Mobile workspace navigation"
          className="flex items-center gap-1 overflow-x-auto border-t border-border px-4 py-2 lg:hidden"
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                    isActive
                      ? "bg-surface-elevated text-ink border border-border-strong"
                      : "text-ink-muted hover:text-ink border border-transparent"
                  }`
                }
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>
      </header>

      <main
        id="main-content"
        className="mx-auto max-w-[1400px] px-4 py-6 sm:px-6 lg:py-8"
      >
        {children}
      </main>

      <ConnectivityDrawer />
    </div>
  );
}
