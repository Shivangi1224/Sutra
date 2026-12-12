"""Reference trade data endpoints (UN/LOCODE ports, HS codes, FX rates)."""

from typing import Any, Dict, List
from fastapi import APIRouter

from backend.data.trade_reference import FX_RATES_TO_INR, HS_CODES, UN_LOCODES

router = APIRouter(prefix="/api/reference", tags=["Trade Reference"])


@router.get("/ports")
def list_ports() -> List[Dict[str, Any]]:
    return list(UN_LOCODES.values())


@router.get("/hs-codes")
def list_hs_codes() -> List[Dict[str, Any]]:
    return list(HS_CODES.values())


@router.get("/fx-rates")
def list_fx_rates() -> Dict[str, float]:
    return {currency.value: rate for currency, rate in FX_RATES_TO_INR.items()}
