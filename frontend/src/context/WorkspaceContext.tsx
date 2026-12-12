import {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { Currency, UserCurrencySettings } from "@contracts/frontend_types";
import { api, type TelemetrySummary } from "../lib/api";
import { DEFAULT_RATES_TO_INR } from "../lib/fx";

interface WorkspaceState {
  currencySettings: UserCurrencySettings;
  telemetry: TelemetrySummary;
  nightMode: boolean;
  connectivityOpen: boolean;
  telemetryVersion: number;
  isLoadingSettings: boolean;
}

interface WorkspaceActions {
  setCurrency: (currency: Currency, refreshFx?: boolean) => Promise<void>;
  refreshFxRates: () => Promise<void>;
  toggleNightMode: () => void;
  setNightMode: (value: boolean) => void;
  setConnectivityOpen: (open: boolean) => void;
  refreshTelemetry: () => Promise<void>;
}

interface WorkspaceContextValue {
  state: WorkspaceState;
  actions: WorkspaceActions;
}

const FALLBACK_SETTINGS: UserCurrencySettings = {
  user_id: "default_exporter",
  default_currency: "INR",
  fx_rates_to_inr: DEFAULT_RATES_TO_INR,
  fx_source: "deterministic_fallback",
  updated_at: new Date().toISOString(),
};

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const [currencySettings, setCurrencySettings] =
    useState<UserCurrencySettings>(FALLBACK_SETTINGS);
  const [telemetry, setTelemetry] = useState<TelemetrySummary>({
    total_events: 4,
    deterministic_pct: 75,
    total_cost_usd: 0.0006,
  });
  const [nightMode, setNightMode] = useState<boolean>(false);
  const [connectivityOpen, setConnectivityOpen] = useState<boolean>(false);
  const [telemetryVersion, setTelemetryVersion] = useState<number>(0);
  const [isLoadingSettings, setIsLoadingSettings] = useState<boolean>(true);

  const refreshTelemetry = useCallback(async () => {
    try {
      const summary = await api.getTelemetrySummary();
      setTelemetry(summary);
      setTelemetryVersion((v) => v + 1);
    } catch {
      // keep last known summary if backend is starting
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [settings, summary] = await Promise.all([
          api.getCurrencySettings(false),
          api.getTelemetrySummary(),
        ]);
        if (!active) return;
        setCurrencySettings(settings);
        setTelemetry(summary);
      } catch {
        // fallback remains active until backend responds
      } finally {
        if (active) setIsLoadingSettings(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const setCurrency = useCallback(
    async (currency: Currency, refreshFx = false) => {
      setIsLoadingSettings(true);
      try {
        const updated = await api.updateCurrencySettings({
          default_currency: currency,
          refresh_fx: refreshFx,
        });
        setCurrencySettings(updated);
      } finally {
        setIsLoadingSettings(false);
      }
    },
    [],
  );

  const refreshFxRates = useCallback(async () => {
    setIsLoadingSettings(true);
    try {
      const updated = await api.getCurrencySettings(true);
      setCurrencySettings(updated);
    } finally {
      setIsLoadingSettings(false);
    }
  }, []);

  const toggleNightMode = useCallback(() => {
    setNightMode((prev) => !prev);
  }, []);

  const value = useMemo<WorkspaceContextValue>(
    () => ({
      state: {
        currencySettings,
        telemetry,
        nightMode,
        connectivityOpen,
        telemetryVersion,
        isLoadingSettings,
      },
      actions: {
        setCurrency,
        refreshFxRates,
        toggleNightMode,
        setNightMode,
        setConnectivityOpen,
        refreshTelemetry,
      },
    }),
    [
      currencySettings,
      telemetry,
      nightMode,
      connectivityOpen,
      telemetryVersion,
      isLoadingSettings,
      setCurrency,
      refreshFxRates,
      toggleNightMode,
      refreshTelemetry,
    ],
  );

  return <WorkspaceContext value={value}>{children}</WorkspaceContext>;
}

export function useWorkspace(): WorkspaceContextValue {
  const ctx = use(WorkspaceContext);
  if (!ctx) {
    throw new Error("useWorkspace must be used inside WorkspaceProvider");
  }
  return ctx;
}
