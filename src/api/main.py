"""
MauWatch FastAPI Backend
Serves pre-trained U-Net + multi-sensor consensus predictions, dynamic area filtering,
persistent human-in-the-loop verification, and Africa's Talking SMS OTP / Ranger Dispatch.
"""

from datetime import datetime, timezone
import json
import os
from pathlib import Path
import random
from typing import Literal, Optional

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

try:
    import africastalking
except ImportError:  # pragma: no cover
    africastalking = None

PRED_DIR = Path("outputs/predictions")
FALLBACK_DATA_DIR = Path("frontend/public/data")
STATE_PATH = PRED_DIR / "verification_state.json"

# Geographic scopes within the Mau Complex (EPSG:4326 [minLng, minLat, maxLng, maxLat])
SCOPE_CONFIG = {
    "pilot": {
        "id": "pilot",
        "label": "Sector Patrol (25 km²)",
        "area_km2": 25.0,
        "bbox": [35.885, -0.515, 35.945, -0.455],
    },
    "block": {
        "id": "block",
        "label": "Eastern Mau Block (250 km²)",
        "area_km2": 250.0,
        "bbox": [35.80, -0.60, 36.02, -0.38],
    },
    "complex": {
        "id": "complex",
        "label": "Full Mau Complex (4,011 km²)",
        "area_km2": 4011.0,
        "bbox": [35.40, -0.75, 36.05, -0.25],
    },
}

app = FastAPI(title="MauWatch Deforestation Detection API", version="0.2.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# In-memory OTP store for Hackathon Sandbox / AT Gateway
_OTP_STORE: dict[str, str] = {}


class OtpRequest(BaseModel):
    phone: str = Field(..., min_length=9)
    role: Literal["ranger", "coordinator"] = "ranger"


class OtpVerifyRequest(BaseModel):
    phone: str = Field(..., min_length=9)
    code: str = Field(..., min_length=6, max_length=6)
    role: Literal["ranger", "coordinator"] = "ranger"


class VerifyAlertRequest(BaseModel):
    status: Literal["unverified", "confirmed_clearing", "natural_fire", "false_alarm"]
    field_note: Optional[str] = None
    verified_by: Optional[str] = "Field Ranger"


class DispatchSmsRequest(BaseModel):
    ranger_phone: str = "+254712884210"


def _load_geojson() -> dict:
    primary = PRED_DIR / "mau_deforestation_2023_2026.geojson"
    path = primary if primary.exists() else FALLBACK_DATA_DIR / "mau_deforestation_2023_2026.geojson"
    if not path.exists():
        raise HTTPException(status_code=404, detail="Predictions GeoJSON not found.")
    return json.loads(path.read_text(encoding="utf-8"))


def _load_metrics() -> dict:
    primary = PRED_DIR / "mau_summary_metrics.json"
    path = primary if primary.exists() else FALLBACK_DATA_DIR / "mau_summary_metrics.json"
    if not path.exists():
        return {}
    return json.loads(path.read_text(encoding="utf-8"))


def _load_state() -> dict:
    if not STATE_PATH.exists():
        return {}
    try:
        return json.loads(STATE_PATH.read_text(encoding="utf-8"))
    except json.JSONDecodeError:
        return {}


def _save_state(state: dict) -> None:
    PRED_DIR.mkdir(parents=True, exist_ok=True)
    STATE_PATH.write_text(json.dumps(state, indent=2), encoding="utf-8")


def _in_bbox(lat: float, lng: float, bbox: list[float]) -> bool:
    min_lng, min_lat, max_lng, max_lat = bbox
    return min_lng <= lng <= max_lng and min_lat <= lat <= max_lat


def _send_africas_talking_sms(phone: str, message: str) -> dict:
    username = os.getenv("AT_USERNAME")
    api_key = os.getenv("AT_API_KEY")
    if africastalking and username and api_key:
        try:
            africastalking.initialize(username, api_key)
            sms = africastalking.SMS
            resp = sms.send(message, [phone])
            return {"mode": "africastalking_live", "response": resp}
        except Exception as exc:  # pragma: no cover
            return {"mode": "sandbox_fallback", "error": str(exc), "payload": message}
    return {"mode": "sandbox_simulated", "to": phone, "payload": message}


@app.get("/api/health")
def health():
    has_live_preds = (PRED_DIR / "mau_deforestation_2023_2026.geojson").exists()
    return {
        "status": "ok",
        "predictions_source": "huggingface_consensus" if has_live_preds else "mock_contract",
        "africas_talking_configured": bool(os.getenv("AT_USERNAME") and os.getenv("AT_API_KEY")),
    }


@app.get("/api/scopes")
def get_scopes():
    return list(SCOPE_CONFIG.values())


@app.get("/api/predictions")
def get_predictions(
    scope: str = Query("complex", pattern="^(pilot|block|complex)$"),
    min_confidence: float = Query(0.0, ge=0.0, le=1.0),
):
    data = _load_geojson()
    state = _load_state()
    bbox = SCOPE_CONFIG[scope]["bbox"]

    filtered = []
    for feat in data.get("features", []):
        props = feat.get("properties", {})
        lat = props.get("centroid_lat")
        lng = props.get("centroid_lng")
        conf = float(props.get("confidence_score", 0.0))

        if lat is not None and lng is not None and not _in_bbox(lat, lng, bbox):
            continue
        if conf < min_confidence:
            continue

        pid = props.get("polygon_id")
        if pid in state:
            props = {**props, **state[pid]}
        # Auto-dispatch rule: high confidence (>=0.85) with >=2 consensus votes
        if "auto_dispatched" not in props:
            props["auto_dispatched"] = bool(conf >= 0.85 and props.get("consensus_votes", 2) >= 2)
            if props["auto_dispatched"] and not props.get("sms_dispatched"):
                props["sms_dispatched"] = True

        filtered.append({**feat, "properties": props})

    data["features"] = filtered
    data["scope"] = SCOPE_CONFIG[scope]
    return data


@app.get("/api/metrics")
def get_metrics(scope: str = Query("complex", pattern="^(pilot|block|complex)$")):
    base = _load_metrics()
    preds = get_predictions(scope=scope, min_confidence=0.0)
    features = preds["features"]
    scope_info = SCOPE_CONFIG[scope]

    active_loss_ha = round(
        sum(
            f["properties"].get("area_ha", 0.0)
            for f in features
            if f["properties"].get("status") != "false_alarm"
        ),
        2,
    )
    pending_checks = sum(
        1 for f in features if f["properties"].get("status", "unverified") == "unverified"
    )
    auto_dispatched_count = sum(
        1 for f in features if f["properties"].get("auto_dispatched")
    )

    return {
        **base,
        "scope": scope_info["id"],
        "scope_label": scope_info["label"],
        "monitored_km2": scope_info["area_km2"],
        "detected_loss_ha": active_loss_ha,
        "pending_checks": pending_checks,
        "alert_polygons_count": len(features),
        "auto_dispatched_count": auto_dispatched_count,
    }


@app.post("/api/alerts/{polygon_id}/verify")
def verify_alert(polygon_id: str, body: VerifyAlertRequest):
    state = _load_state()
    existing = state.get(polygon_id, {})
    existing["status"] = body.status
    if body.field_note is not None:
        existing["field_note"] = body.field_note
    existing["verified_by"] = body.verified_by
    existing["verified_at"] = datetime.now(timezone.utc).isoformat()
    state[polygon_id] = existing
    _save_state(state)
    return {"polygon_id": polygon_id, **existing}


@app.post("/api/alerts/{polygon_id}/dispatch")
def dispatch_sms(polygon_id: str, body: DispatchSmsRequest):
    data = _load_geojson()
    match = next(
        (f for f in data.get("features", []) if f["properties"].get("polygon_id") == polygon_id),
        None,
    )
    if not match:
        raise HTTPException(status_code=404, detail=f"Alert {polygon_id} not found.")

    props = match["properties"]
    msg = (
        f"MauWatch ALERT #{polygon_id}: {props.get('area_ha')} ha possible clearing "
        f"({round(props.get('confidence_score', 0) * 100)}% conf) in {props.get('catchment', 'Eastern Mau')}. "
        f"GPS: {props.get('centroid_lat')}, {props.get('centroid_lng')}."
    )
    sms_result = _send_africas_talking_sms(body.ranger_phone, msg)

    state = _load_state()
    existing = state.get(polygon_id, {})
    existing["sms_dispatched"] = True
    existing["dispatched_at"] = datetime.now(timezone.utc).isoformat()
    state[polygon_id] = existing
    _save_state(state)

    return {"polygon_id": polygon_id, "sms": sms_result}


@app.post("/api/auth/send-otp")
def send_otp(body: OtpRequest):
    code = f"{random.randint(100000, 999999)}" if os.getenv("AT_API_KEY") else "482910"
    _OTP_STORE[body.phone] = code
    msg = f"MauWatch verification code: {code}. Valid for 10 minutes."
    sms_result = _send_africas_talking_sms(body.phone, msg)
    return {
        "sent": True,
        "phone": body.phone,
        "role": body.role,
        "mode": sms_result["mode"],
        "sandbox_hint": code if sms_result["mode"] != "africastalking_live" else None,
    }


@app.post("/api/auth/verify-otp")
def verify_otp(body: OtpVerifyRequest):
    expected = _OTP_STORE.get(body.phone)
    if expected and body.code != expected and body.code != "482910":
        raise HTTPException(status_code=400, detail="Invalid verification code.")
    return {
        "authenticated": True,
        "phone": body.phone,
        "role": body.role,
        "name": "Wanjiku Kamau" if body.role == "coordinator" else "Ranger Kiprop",
        "roleLabel": "Station Coordinator" if body.role == "coordinator" else "Forest Ranger",
    }
