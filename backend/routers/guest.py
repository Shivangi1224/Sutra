"""Magic-Link Guest Token endpoints (`/g/:token` driver & `/c/:token` buyer) with idempotent 3-tap tally."""

from datetime import datetime, timedelta, timezone
from typing import Any, Dict
from uuid import uuid4
from fastapi import APIRouter, Depends, HTTPException
from sqlmodel import Session, select

from backend.core.events import make_id, record_event, record_ticket
from backend.core.lenses import project_passport
from backend.db.database import get_session
from backend.db.models import (
    DocumentSightReceiptTable,
    GuestTallyTable,
    GuestTokenTable,
    QuantityConflictTable,
    ShipmentTable,
)
from backend.schemas.common import ConflictStatus, TicketSeverity
from backend.schemas.sutra import (
    GuestTallyUpdate,
    GuestTokenCreate,
    GuestTokenInfo,
    QuantityConflict,
)

router = APIRouter(tags=["Magic-Link Guests"])


def _get_valid_token(session: Session, token: str) -> GuestTokenTable:
    row = session.get(GuestTokenTable, token)
    if row is None:
        raise HTTPException(status_code=404, detail="Guest token not found")
    if row.revoked:
        raise HTTPException(status_code=403, detail="Guest token has been revoked")
    expires_at = row.expires_at
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    if expires_at < datetime.now(timezone.utc):
        raise HTTPException(status_code=403, detail="Guest token has expired")
    return row


@router.post("/api/guest-tokens", response_model=GuestTokenInfo, status_code=201)
def create_guest_token(
    payload: GuestTokenCreate,
    session: Session = Depends(get_session),
) -> GuestTokenInfo:
    if session.get(ShipmentTable, payload.shipment_id) is None:
        raise HTTPException(status_code=404, detail=f"Shipment '{payload.shipment_id}' not found")

    token = f"gt_{uuid4().hex[:16]}"
    info = GuestTokenInfo(
        token=token,
        shipment_id=payload.shipment_id,
        lens=payload.lens,
        label=payload.label,
        revoked=False,
        expires_at=datetime.now(timezone.utc) + timedelta(hours=payload.expires_hours),
    )
    session.add(GuestTokenTable.from_schema(info))
    record_event(
        session,
        event_type="GUEST_TOKEN_CREATED",
        source_agent="exporter-workspace",
        target_agent="guest-access-guard",
        shipment_id=payload.shipment_id,
        payload={"lens": payload.lens.value, "label": payload.label, "token": token},
    )
    session.commit()
    return info


@router.delete("/api/guest-tokens/{token}")
def revoke_guest_token(
    token: str,
    session: Session = Depends(get_session),
) -> Dict[str, Any]:
    row = session.get(GuestTokenTable, token)
    if row is None:
        raise HTTPException(status_code=404, detail="Guest token not found")

    row.revoked = True
    session.add(row)
    record_event(
        session,
        event_type="GUEST_TOKEN_REVOKED",
        source_agent="exporter-workspace",
        target_agent="guest-access-guard",
        shipment_id=row.shipment_id,
        payload={"token": token, "label": row.label},
    )
    session.commit()
    return {"token": token, "revoked": True}


@router.get("/api/guest/{token}")
def get_guest_view(
    token: str,
    session: Session = Depends(get_session),
) -> Dict[str, Any]:
    token_row = _get_valid_token(session, token)
    shipment_row = session.get(ShipmentTable, token_row.shipment_id)
    if shipment_row is None:
        raise HTTPException(status_code=404, detail=f"Shipment '{token_row.shipment_id}' not found")

    token_info = token_row.to_schema()
    docs = [
        d.to_schema()
        for d in session.exec(
            select(DocumentSightReceiptTable).where(
                DocumentSightReceiptTable.shipment_id == token_row.shipment_id
            )
        ).all()
    ]
    conflicts = [
        c.to_schema()
        for c in session.exec(
            select(QuantityConflictTable).where(
                QuantityConflictTable.shipment_id == token_row.shipment_id
            )
        ).all()
    ]
    projected = project_passport(
        shipment_row.to_schema(),
        token_info.lens,
        docs=docs,
        conflicts=conflicts,
    )
    return {
        "guest": token_info.model_dump(mode="json"),
        "passport": projected,
    }


@router.post("/api/guest/{token}/tally")
def submit_guest_tally(
    token: str,
    payload: GuestTallyUpdate,
    session: Session = Depends(get_session),
) -> Dict[str, Any]:
    token_row = _get_valid_token(session, token)
    shipment_row = session.get(ShipmentTable, token_row.shipment_id)
    if shipment_row is None:
        raise HTTPException(status_code=404, detail=f"Shipment '{token_row.shipment_id}' not found")

    # Idempotency check using client_seq_id
    if payload.client_seq_id:
        existing = session.exec(
            select(GuestTallyTable).where(
                GuestTallyTable.token == token,
                GuestTallyTable.client_seq_id == payload.client_seq_id,
            )
        ).first()
        if existing is not None:
            return {
                "status": "duplicate_ignored",
                "idempotent": True,
                "tally_id": existing.tally_id,
                "shipment_id": existing.shipment_id,
                "package_count": existing.package_count,
                "conflict": None,
            }

    tally_id = make_id("TLY")
    tally_row = GuestTallyTable(
        tally_id=tally_id,
        token=token,
        shipment_id=token_row.shipment_id,
        lens=token_row.lens,
        vehicle_no=payload.vehicle_no,
        package_count=payload.package_count,
        condition=payload.condition,
        notes=payload.notes,
        client_seq_id=payload.client_seq_id,
        captured_at=payload.captured_at,
    )
    session.add(tally_row)

    shipment = shipment_row.to_schema()
    expected_cartons = sum(item.cartons for item in shipment.items)
    conflict_dict = None

    if payload.package_count != expected_cartons or payload.condition != "good":
        conflict = QuantityConflict(
            conflict_id=make_id("CNF"),
            shipment_id=shipment.shipment_id,
            field_name="carton_count",
            value_a=expected_cartons,
            author_a="Cargo Passport (Canonical)",
            value_b=payload.package_count,
            author_b=f"{token_row.label} ({token_row.lens})",
            status=ConflictStatus.OPEN,
        )
        session.add(QuantityConflictTable.from_schema(conflict))
        conflict_dict = conflict.model_dump(mode="json")

        record_ticket(
            session,
            shipment_id=shipment.shipment_id,
            title=f"Guest tally discrepancy: expected {expected_cartons}, received {payload.package_count}",
            description=(
                f"{token_row.label} submitted tally ({payload.package_count} cartons, "
                f"condition={payload.condition}) via Magic Link."
            ),
            created_by_agent="conflict-radar",
            assigned_to_agent="exporter-workspace",
            severity=TicketSeverity.BLOCKING,
            rule_hit="guest_tally_conflict_radar",
        )

    record_event(
        session,
        event_type="GUEST_TALLY_SUBMITTED",
        source_agent=f"magic-link-{token_row.lens}",
        target_agent="conflict-radar",
        shipment_id=shipment.shipment_id,
        payload={
            "tally_id": tally_id,
            "vehicle_no": payload.vehicle_no,
            "package_count": payload.package_count,
            "expected_cartons": expected_cartons,
            "condition": payload.condition,
            "conflict_created": conflict_dict is not None,
        },
    )
    session.commit()

    return {
        "status": "recorded",
        "idempotent": False,
        "tally_id": tally_id,
        "shipment_id": shipment.shipment_id,
        "package_count": payload.package_count,
        "expected_cartons": expected_cartons,
        "conflict": conflict_dict,
    }
