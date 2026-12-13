import React, { useEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import * as Tooltip from "@radix-ui/react-tooltip";
import {
  Bell,
  ChevronDown,
  FileText,
  Home,
  Package,
  Plug,
  Scale,
  Search,
  Settings,
  Users,
  X,
} from "lucide-react";
import { BrandLogo } from "./BrandLogo";
import { NewShipmentDialog } from "./NewShipmentDialog";
import { RequestQuotesDialog } from "./RequestQuotesDialog";
import { useWorkspace } from "../context/WorkspaceContext";
import { CURRENCY_META } from "../data/seed";
import { sutraApi } from "../lib/api";
import type { Currency, LSPProfile, ShipmentRecord } from "../types/sutra";

export function AppShell() {
  const navigate = useNavigate();
  const location = useLocation();
  const {
    currency,
    setCurrency,
    shipments,
    tickets,
    toast,
    clearToast,
    backendLive,
  } = useWorkspace();
  const [searchQuery, setSearchQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [searching, setSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<{
    shipments: ShipmentRecord[];
    lsps: LSPProfile[];
    quotes: Array<{ quote_id: string; shipment_id: string; lsp_name: string; total_inr: number }>;
    documents: Array<{ doc_id: string; shipment_id: string; doc_type: string; sight_status: string }>;
  } | null>(null);
  const searchBoxRef = useRef<HTMLDivElement>(null);

  const openTickets = tickets.filter((t) => t.status === "open");
  const activeShipmentsCount = shipments.filter((s) => s.status !== "DELIVERED").length;

  const navItems = [
    { to: "/app", label: "Home", icon: Home, end: true },
    { to: "/app/shipments", label: "Shipments", icon: Package, badge: activeShipmentsCount },
    { to: "/app/directory", label: "Partner directory", icon: Users },
    { to: "/app/quotes", label: "Quotes", icon: Scale, badge: 2 },
    { to: "/app/documents", label: "Documents", icon: FileText },
    { to: "/app/connections", label: "Connections", icon: Plug },
  ];

  useEffect(() => {
    const q = searchQuery.trim();
    if (!q) {
      setSearchResults(null);
      setSearching(false);
      return;
    }
    let active = true;
    setSearching(true);
    const timer = setTimeout(async () => {
      try {
        const res = await sutraApi.searchAll(q);
        if (!active) return;
        setSearchResults({
          shipments: res.data.shipments,
          lsps: res.data.lsps,
          quotes: res.data.quotes,
          documents: res.data.documents,
        });
      } finally {
        if (active) setSearching(false);
      }
    }, 160);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [searchQuery]);

  useEffect(() => {
    const onPointerDown = (e: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setSearchOpen(false);
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, []);

  const handleSearchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    if (!q) return;
    setSearchOpen(false);

    const res = searchResults ?? (await sutraApi.searchAll(q)).data;
    if (res.shipments.length === 1 && res.lsps.length === 0) {
      navigate(`/app/shipments/${res.shipments[0].shipment_id}`);
      return;
    }
    if (res.shipments.length > 0 && res.lsps.length === 0) {
      navigate(`/app/shipments?q=${encodeURIComponent(q)}`);
      return;
    }
    navigate(`/app/directory?q=${encodeURIComponent(q)}`);
  };

  return (
    <Tooltip.Provider delayDuration={250}>
      <div className="min-h-screen flex bg-[#ECE7DA] text-ink md:gap-4 md:p-4">
        {/* Floating Separated Midnight Left Sidebar */}
        <aside className="hidden md:sticky md:top-4 md:flex md:h-[calc(100dvh-2rem)] md:w-[244px] md:shrink-0 flex-col justify-between bg-midnight-grid text-ivory md:rounded-2xl md:border md:border-ivory/10 md:shadow-xl">
          <div>
            <div className="px-4 pt-4 pb-3 border-b border-ivory/10 flex items-center justify-between">
              <Link to="/" className="sutra-focus rounded-lg">
                <BrandLogo variant="lockup" height={25} />
              </Link>
            </div>

            <nav className="px-3 py-4 space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    className={({ isActive }) =>
                      `sutra-focus flex items-center justify-between rounded-xl px-3 py-2.5 text-[13px] font-medium transition-colors ${
                        isActive
                          ? "bg-ink-elevated text-ivory border border-ivory/12"
                          : "text-ivory/70 hover:bg-ink/70 hover:text-ivory"
                      }`
                    }
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="h-4 w-4 text-ivory/75" />
                      {item.label}
                    </span>
                    {item.badge !== undefined && (
                      <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-zari px-1.5 font-mono text-[11px] font-bold text-ink">
                        {item.badge}
                      </span>
                    )}
                  </NavLink>
                );
              })}
            </nav>
          </div>

          <div className="px-3 pb-4 space-y-2 border-t border-ivory/10 pt-3">
            <NavLink
              to="/app/settings"
              className={({ isActive }) =>
                `sutra-focus flex items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] font-medium transition-colors ${
                  isActive
                    ? "bg-ink-elevated text-ivory"
                    : "text-ivory/70 hover:bg-ink/70 hover:text-ivory"
                }`
              }
            >
              <Settings className="h-4 w-4" />
              Settings
            </NavLink>

            <div className="rounded-xl border border-ivory/10 bg-ink/80 px-3 py-2.5 flex items-center gap-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-zari text-xs font-bold text-ink">
                AT
              </span>
              <div className="min-w-0">
                <p className="text-xs font-bold text-ivory truncate">ABC Textiles</p>
                <p className="text-[10.5px] text-muted-dark truncate">
                  Exporter · Pune · {CURRENCY_META[currency].chip}
                </p>
              </div>
            </div>
          </div>
        </aside>

        {/* Floating Main Column */}
        <div className="flex-1 min-w-0 flex flex-col bg-ivory md:rounded-2xl md:border md:border-border-light md:shadow-sm md:overflow-hidden">
          {/* Top Bar */}
          <header className="sticky top-0 z-30 border-b border-border-light bg-ivory/92 backdrop-blur-md px-4 sm:px-7 py-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 flex-1 max-w-[460px]">
              <Link to="/" className="md:hidden shrink-0">
                <BrandLogo variant="mark" height={24} />
              </Link>
              <form
                onSubmit={(e) => void handleSearchSubmit(e)}
                className="relative flex-1"
              >
                <div ref={searchBoxRef} className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-light" />
                  <input
                    type="search"
                    value={searchQuery}
                    onFocus={() => setSearchOpen(true)}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setSearchOpen(true);
                    }}
                    placeholder="Search shipments, partners, HS codes"
                    className="sutra-focus w-full rounded-xl border border-border-light bg-white pl-9 pr-3 py-2 text-xs text-ink placeholder:text-muted-light"
                  />

                  {searchOpen && searchQuery.trim().length > 0 && (
                    <div className="absolute left-0 right-0 top-full mt-1.5 z-50 max-h-[420px] overflow-y-auto rounded-2xl border border-border-light bg-white p-3 shadow-2xl space-y-3 text-xs">
                      {searching && !searchResults ? (
                        <p className="py-2 text-center text-muted-light">
                          Searching database…
                        </p>
                      ) : !searchResults ||
                        (searchResults.shipments.length === 0 &&
                          searchResults.lsps.length === 0 &&
                          searchResults.quotes.length === 0 &&
                          searchResults.documents.length === 0) ? (
                        <div className="py-2 text-center space-y-1">
                          <p className="font-semibold text-ink">
                            No direct matches for "{searchQuery.trim()}"
                          </p>
                          <button
                            type="button"
                            onClick={() => {
                              setSearchOpen(false);
                              navigate(`/app/directory?q=${encodeURIComponent(searchQuery.trim())}`);
                            }}
                            className="font-semibold text-zari hover:underline"
                          >
                            Run NLP partner match instead →
                          </button>
                        </div>
                      ) : (
                        <>
                          {searchResults.shipments.length > 0 && (
                            <div>
                              <p className="px-2 pb-1 text-[10.5px] font-bold uppercase tracking-wider text-muted-light">
                                Shipments ({searchResults.shipments.length})
                              </p>
                              <div className="space-y-1">
                                {searchResults.shipments.map((s) => (
                                  <button
                                    key={s.shipment_id}
                                    type="button"
                                    onClick={() => {
                                      setSearchOpen(false);
                                      navigate(`/app/shipments/${s.shipment_id}`);
                                    }}
                                    className="w-full flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left hover:bg-ivory-surface"
                                  >
                                    <div className="min-w-0">
                                      <p className="font-mono font-bold text-ink">
                                        {s.shipment_id} · {s.origin_locode} → {s.destination_locode}
                                      </p>
                                      <p className="truncate text-[11px] text-muted-light">
                                        {s.exporter_name} · {s.items[0]?.description}
                                      </p>
                                    </div>
                                    <span className="shrink-0 rounded-full bg-zari/20 px-2 py-0.5 text-[10px] font-semibold text-[#9B6B08]">
                                      {s.status}
                                    </span>
                                  </button>
                                ))}
                              </div>
                            </div>
                          )}

                          {searchResults.lsps.length > 0 && (
                            <div>
                              <div className="flex items-center justify-between px-2 pb-1">
                                <p className="text-[10.5px] font-bold uppercase tracking-wider text-muted-light">
                                  Partners ({searchResults.lsps.length})
                                </p>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSearchOpen(false);
                                    navigate(`/app/directory?q=${encodeURIComponent(searchQuery.trim())}`);
                                  }}
                                  className="text-[11px] font-semibold text-lens hover:underline"
                                >
                                  View all in directory →
                                </button>
                              </div>
                              <div className="space-y-1">
                                {searchResults.lsps.slice(0, 6).map((l) => (
                                  <button
                                    key={l.lsp_id}
                                    type="button"
                                    onClick={() => {
                                      setSearchOpen(false);
                                      navigate(`/app/directory?q=${encodeURIComponent(l.company_name)}`);
                                    }}
                                    className="w-full flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left hover:bg-ivory-surface"
                                  >
                                    <div className="min-w-0">
                                      <p className="font-semibold text-ink truncate">
                                        {l.company_name}
                                      </p>
                                      <p className="truncate text-[11px] text-muted-light">
                                        {l.service_category.replaceAll("_", " ")} ·{" "}
                                        {l.supported_locodes.slice(0, 4).join(", ")}
                                      </p>
                                    </div>
                                    <span className="shrink-0 font-mono text-[10.5px] text-[#0B8A75]">
                                      +{l.quote_variance_pct}%
                                    </span>
                                  </button>
                                ))}
                              </div>
                            </div>
                          )}

                          {searchResults.quotes.length > 0 && (
                            <div>
                              <p className="px-2 pb-1 text-[10.5px] font-bold uppercase tracking-wider text-muted-light">
                                Quotes ({searchResults.quotes.length})
                              </p>
                              <div className="space-y-1">
                                {searchResults.quotes.slice(0, 4).map((qt) => (
                                  <button
                                    key={qt.quote_id}
                                    type="button"
                                    onClick={() => {
                                      setSearchOpen(false);
                                      navigate("/app/quotes");
                                    }}
                                    className="w-full flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left hover:bg-ivory-surface"
                                  >
                                    <span className="font-medium text-ink truncate">
                                      {qt.quote_id} · {qt.lsp_name}
                                    </span>
                                    <span className="font-mono text-[11px] text-muted-light">
                                      {qt.shipment_id}
                                    </span>
                                  </button>
                                ))}
                              </div>
                            </div>
                          )}

                          {searchResults.documents.length > 0 && (
                            <div>
                              <p className="px-2 pb-1 text-[10.5px] font-bold uppercase tracking-wider text-muted-light">
                                Documents ({searchResults.documents.length})
                              </p>
                              <div className="space-y-1">
                                {searchResults.documents.slice(0, 4).map((d) => (
                                  <button
                                    key={d.doc_id}
                                    type="button"
                                    onClick={() => {
                                      setSearchOpen(false);
                                      navigate("/app/documents");
                                    }}
                                    className="w-full flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left hover:bg-ivory-surface"
                                  >
                                    <span className="font-medium text-ink truncate">
                                      {d.doc_id} · {d.doc_type.replaceAll("_", " ")}
                                    </span>
                                    <span className="font-mono text-[11px] text-muted-light">
                                      {d.sight_status}
                                    </span>
                                  </button>
                                ))}
                              </div>
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  )}
                </div>
              </form>
            </div>

            <div className="flex items-center gap-2.5">
              {/* Currency dropdown */}
              <DropdownMenu.Root>
                <DropdownMenu.Trigger asChild>
                  <button
                    type="button"
                    className="sutra-press sutra-focus inline-flex items-center gap-1.5 rounded-xl border border-border-light bg-white px-3 py-1.5 font-mono text-xs font-semibold text-ink hover:bg-ivory-surface"
                  >
                    {CURRENCY_META[currency].chip}
                    <ChevronDown className="h-3 w-3 text-muted-light" />
                  </button>
                </DropdownMenu.Trigger>
                <DropdownMenu.Portal>
                  <DropdownMenu.Content
                    align="end"
                    sideOffset={6}
                    className="z-50 min-w-[140px] rounded-xl border border-border-light bg-white p-1 shadow-xl"
                  >
                    {(["INR", "USD", "EUR", "AED"] as Currency[]).map((c) => (
                      <DropdownMenu.Item
                        key={c}
                        onSelect={() => void setCurrency(c)}
                        className="flex cursor-pointer items-center justify-between rounded-lg px-3 py-2 font-mono text-xs font-medium text-ink outline-none hover:bg-ivory"
                      >
                        <span>{CURRENCY_META[c].chip}</span>
                        {currency === c && (
                          <span className="h-1.5 w-1.5 rounded-full bg-verified" />
                        )}
                      </DropdownMenu.Item>
                    ))}
                  </DropdownMenu.Content>
                </DropdownMenu.Portal>
              </DropdownMenu.Root>

              {/* Bell */}
              <DropdownMenu.Root>
                <DropdownMenu.Trigger asChild>
                  <button
                    type="button"
                    aria-label="Notifications"
                    className="sutra-press sutra-focus relative flex h-9 w-9 items-center justify-center rounded-xl border border-border-light bg-white text-ink hover:bg-ivory-surface"
                  >
                    <Bell className="h-4 w-4" />
                    {openTickets.length > 0 && (
                      <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-conflict" />
                    )}
                  </button>
                </DropdownMenu.Trigger>
                <DropdownMenu.Portal>
                  <DropdownMenu.Content
                    align="end"
                    sideOffset={6}
                    className="z-50 w-[300px] rounded-2xl border border-border-light bg-white p-3 shadow-xl"
                  >
                    <div className="flex items-center justify-between pb-2 border-b border-border-light">
                      <span className="text-xs font-bold text-ink">
                        Coordination tickets
                      </span>
                      <span className="font-mono text-[11px] text-muted-light">
                        {openTickets.length} open
                      </span>
                    </div>
                    <div className="mt-2 space-y-2">
                      {tickets.slice(0, 3).map((t) => (
                        <DropdownMenu.Item
                          key={t.ticket_id}
                          onSelect={() => navigate("/app/shipments/SHP-1001")}
                          className="block cursor-pointer rounded-xl border border-border-light bg-ivory-surface p-2.5 outline-none hover:border-ink/30"
                        >
                          <p className="text-xs font-bold text-ink">{t.title}</p>
                          <p className="mt-0.5 text-[11px] text-muted-light">
                            {t.description}
                          </p>
                        </DropdownMenu.Item>
                      ))}
                    </div>
                  </DropdownMenu.Content>
                </DropdownMenu.Portal>
              </DropdownMenu.Root>

              {/* Anita's avatar */}
              <Tooltip.Root>
                <Tooltip.Trigger asChild>
                  <Link
                    to="/app/settings"
                    className="sutra-focus flex h-9 w-9 items-center justify-center rounded-full bg-ink font-mono text-xs font-bold text-ivory"
                  >
                    AM
                  </Link>
                </Tooltip.Trigger>
                <Tooltip.Portal>
                  <Tooltip.Content
                    sideOffset={6}
                    className="z-50 rounded-lg bg-ink px-2.5 py-1.5 text-[11px] text-ivory shadow-md"
                  >
                    Anita · ABC Textiles ({backendLive ? "API connected" : "Seed mode"})
                  </Tooltip.Content>
                </Tooltip.Portal>
              </Tooltip.Root>
            </div>
          </header>

          {/* Mobile quick nav */}
          <nav className="md:hidden flex items-center gap-1.5 overflow-x-auto border-b border-border-light bg-white px-4 py-2">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `shrink-0 rounded-lg px-2.5 py-1.5 text-xs font-semibold ${
                    isActive ? "bg-ink text-ivory" : "text-muted-light"
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          {/* Main Workspace Content */}
          <main key={location.pathname} className="page-enter flex-1 px-4 sm:px-7 py-6">
            <Outlet />
          </main>
        </div>

        {/* Shared Dialogs */}
        <RequestQuotesDialog />
        <NewShipmentDialog />

        {/* Live Toast */}
        {toast && (
          <div className="fixed bottom-5 right-5 z-50 max-w-[360px] rounded-2xl border border-ivory/15 bg-midnight p-4 text-ivory shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <span
                  className={`mt-1 h-2.5 w-2.5 shrink-0 rounded-full ${
                    toast.tone === "verified"
                      ? "bg-verified"
                      : toast.tone === "conflict"
                      ? "bg-conflict"
                      : toast.tone === "lens"
                      ? "bg-lens"
                      : "bg-zari"
                  }`}
                />
                <div>
                  <p className="text-xs font-bold text-ivory">{toast.title}</p>
                  {toast.detail && (
                    <p className="mt-0.5 text-[11px] text-muted-dark">{toast.detail}</p>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={clearToast}
                aria-label="Dismiss notification"
                className="text-muted-dark hover:text-ivory"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </Tooltip.Provider>
  );
}
