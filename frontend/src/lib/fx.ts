import type {
  Currency,
  UserCurrencySettings,
} from "@contracts/frontend_types";

export const DEFAULT_RATES_TO_INR: Record<Currency, number> = {
  INR: 1.0,
  USD: 84.5,
  EUR: 91.2,
  AED: 23.01,
  GBP: 107.1,
  SGD: 63.1,
};

export const SUPPORTED_CURRENCIES: Currency[] = [
  "INR",
  "USD",
  "EUR",
  "AED",
  "GBP",
  "SGD",
];

export function convertCurrency(
  amount: number,
  fromCurrency: Currency,
  toCurrency: Currency,
  ratesToInr?: Record<string, number>,
): number {
  if (fromCurrency === toCurrency) return Number(amount.toFixed(2));
  const table = ratesToInr ?? DEFAULT_RATES_TO_INR;
  const fromRate = table[fromCurrency] ?? DEFAULT_RATES_TO_INR[fromCurrency] ?? 1;
  const toRate = table[toCurrency] ?? DEFAULT_RATES_TO_INR[toCurrency] ?? 1;
  const inr = amount * fromRate;
  return Number((inr / toRate).toFixed(2));
}

export function convertFromInr(
  amountInr: number,
  toCurrency: Currency,
  settings?: UserCurrencySettings | null,
): number {
  return convertCurrency(
    amountInr,
    "INR",
    toCurrency,
    settings?.fx_rates_to_inr,
  );
}

export function formatMoney(amount: number, currency: Currency): string {
  const locale = currency === "INR" ? "en-IN" : "en-US";
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    maximumFractionDigits: currency === "INR" ? 0 : 2,
  }).format(amount);
}

export function formatIstDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
}
