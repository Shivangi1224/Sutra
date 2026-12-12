import type { Currency } from "../types/sutra";
import { CURRENCY_META, FX_RATES_TO_INR } from "../data/seed";

export function convertFromInr(
  amountInr: number,
  target: Currency,
  ratesToInr: Record<string, number> = FX_RATES_TO_INR
): number {
  const rate = ratesToInr[target] ?? FX_RATES_TO_INR[target] ?? 1;
  if (target === "INR") return Math.round(amountInr);
  return Math.round((amountInr / rate) * 100) / 100;
}

export function formatMoneyFromInr(
  amountInr: number,
  currency: Currency,
  ratesToInr: Record<string, number> = FX_RATES_TO_INR
): string {
  const converted = convertFromInr(amountInr, currency, ratesToInr);
  const meta = CURRENCY_META[currency];
  if (currency === "INR") {
    return `₹${Math.round(converted).toLocaleString("en-IN")}`;
  }
  if (currency === "AED") {
    return `AED ${converted.toLocaleString("en-US", {
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    })}`;
  }
  return `${meta.symbol}${converted.toLocaleString("en-US", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  })}`;
}
