"""Live FX rate fetching with deterministic offline fallback."""

import os
from typing import Dict, Tuple
import httpx

from backend.data.trade_reference import FX_RATES_TO_INR
from backend.schemas.common import Currency

FX_API_URL = os.getenv("FX_API_URL", "https://open.er-api.com/v6/latest/USD")


def get_fallback_fx_rates_to_inr() -> Dict[str, float]:
    """Return curated deterministic FX rates relative to 1 unit -> INR."""
    return {currency.value: float(rate) for currency, rate in FX_RATES_TO_INR.items()}


def fetch_live_fx_rates_to_inr(timeout_seconds: float = 3.0) -> Tuple[Dict[str, float], str]:
    """Fetch live FX rates relative to INR; fall back deterministically if offline/unreachable."""
    fallback = get_fallback_fx_rates_to_inr()
    try:
        with httpx.Client(timeout=timeout_seconds) as client:
            resp = client.get(FX_API_URL)
            resp.raise_for_status()
            data = resp.json()
        rates_vs_usd = data.get("rates") or {}
        usd_to_inr = float(rates_vs_usd["INR"])
        if usd_to_inr <= 0:
            raise ValueError("Invalid USD->INR rate returned by FX API")

        computed: Dict[str, float] = {"INR": 1.0, "USD": round(usd_to_inr, 4)}
        for cur in (Currency.EUR, Currency.AED, Currency.GBP, Currency.SGD):
            cur_per_usd = float(rates_vs_usd.get(cur.value, 0))
            if cur_per_usd > 0:
                computed[cur.value] = round(usd_to_inr / cur_per_usd, 4)
            else:
                computed[cur.value] = fallback[cur.value]
        return computed, "live_api"
    except Exception:
        return fallback, "deterministic_fallback"


def convert_with_rates(
    amount: float,
    from_currency: Currency,
    to_currency: Currency,
    fx_rates_to_inr: Dict[str, float],
) -> float:
    """Convert monetary amount using supplied INR-base FX table."""
    if from_currency == to_currency:
        return round(amount, 2)
    from_rate = fx_rates_to_inr.get(from_currency.value, FX_RATES_TO_INR[from_currency])
    to_rate = fx_rates_to_inr.get(to_currency.value, FX_RATES_TO_INR[to_currency])
    amount_inr = amount * from_rate
    return round(amount_inr / to_rate, 2)
