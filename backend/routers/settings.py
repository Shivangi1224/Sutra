"""User Currency Settings & Live FX rates endpoints."""

from datetime import datetime, timezone
from typing import Optional
from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel
from sqlmodel import Session

from backend.core.fx_rates import fetch_live_fx_rates_to_inr, get_fallback_fx_rates_to_inr
from backend.db.database import get_session
from backend.db.models import UserCurrencySettingsTable
from backend.schemas.common import Currency
from backend.schemas.sutra import UserCurrencySettings

router = APIRouter(prefix="/api/settings", tags=["Settings & Live FX"])


class CurrencySettingsUpdate(BaseModel):
    user_id: str = "default_exporter"
    default_currency: Currency
    refresh_fx: bool = False


@router.get("/currency", response_model=UserCurrencySettings)
def get_currency_settings(
    user_id: str = Query(default="default_exporter"),
    refresh: bool = Query(default=False, description="Fetch live FX rates from FX_API_URL"),
    session: Session = Depends(get_session),
) -> UserCurrencySettings:
    row = session.get(UserCurrencySettingsTable, user_id)
    if row is None:
        rates, source = (
            fetch_live_fx_rates_to_inr()
            if refresh
            else (get_fallback_fx_rates_to_inr(), "deterministic_fallback")
        )
        row = UserCurrencySettingsTable(
            user_id=user_id,
            default_currency=Currency.INR.value,
            fx_rates_to_inr_json=rates,
            fx_source=source,
            updated_at=datetime.now(timezone.utc),
        )
        session.add(row)
        session.commit()
        session.refresh(row)
    elif refresh or not row.fx_rates_to_inr_json:
        rates, source = fetch_live_fx_rates_to_inr()
        row.fx_rates_to_inr_json = rates
        row.fx_source = source
        row.updated_at = datetime.now(timezone.utc)
        session.add(row)
        session.commit()
        session.refresh(row)
    return row.to_schema()


@router.put("/currency", response_model=UserCurrencySettings)
def update_currency_settings(
    payload: CurrencySettingsUpdate,
    session: Session = Depends(get_session),
) -> UserCurrencySettings:
    row = session.get(UserCurrencySettingsTable, payload.user_id)
    if payload.refresh_fx or row is None or not row.fx_rates_to_inr_json:
        rates, source = fetch_live_fx_rates_to_inr()
    else:
        rates, source = dict(row.fx_rates_to_inr_json), row.fx_source

    if row is None:
        row = UserCurrencySettingsTable(
            user_id=payload.user_id,
            default_currency=payload.default_currency.value,
            fx_rates_to_inr_json=rates,
            fx_source=source,
            updated_at=datetime.now(timezone.utc),
        )
    else:
        row.default_currency = payload.default_currency.value
        row.fx_rates_to_inr_json = rates
        row.fx_source = source
        row.updated_at = datetime.now(timezone.utc)

    session.add(row)
    session.commit()
    session.refresh(row)
    return row.to_schema()
