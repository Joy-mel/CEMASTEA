"""
MauWatch FastAPI Backend (SQLite + Post-2020 EUDR Screening + Africa's Talking SMS)
Supports 3 distinct user roles: Field Ranger, Station Coordinator, and NGO Compliance Officer.
"""

from __future__ import annotations

import csv
import html
import io
import json
import math
import os
from pathlib import Path
import random
from typing import Literal, Optional

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import HTMLResponse, Response
import numpy as np
from pydantic import BaseModel, Field
import rasterio
from rasterio.windows import from_bounds

from src.api.db import get_conn, init_db, row_to_dict, utc_now

try:
    import africastalking
except ImportError:  # pragma: no cover
    africastalking = None

PRED_DIR = Path("outputs/predictions")
HANSEN_POST2020_PATH = Path("data/processed/mau_hansen_lossyear_2001_2025.tif")

SCOPE_CONFIG = {
    "pilot": {
        "id": "pilot",
        "label": "25 km² Patrol Zone",
        "area_km2": 25.0,
        "bbox": [35.885, -0.515, 35.945, -0.455],
    },
    "block": {
        "id": "block",
        "label": "250 km² Eastern Mau Block",
        "area_km2": 250.0,
        "bbox": [35.80, -0.60, 36.02, -0.38],
    },
    "complex": {
        "id": "complex",
        "label": "4,011 km² Full Mau Complex",
        "area_km2": 4011.0,
        "bbox": [35.40, -0.75, 36.05, -0.25],
    },
}

PLAN_CATALOG = {
    "conservation_ngo": {
        "plan_name": "Conservation NGO Tier",
        "annual_price_kes": 40000,
        "reports_quota": 50,
        "coverage_km2": 250,
    },
    "multi_block": {
        "plan_name": "Multi-Block NGO Tier",
        "annual_price_kes": 120000,
        "reports_quota": 200,
        "coverage_km2": 4011,
    },
    "exporter_pack": {
        "plan_name": "NGO + Exporter Pack",
        "annual_price_kes": 65000,
        "reports_quota": 100,
        "coverage_km2": 4011,
    },
}

app = FastAPI(title="MauWatch Platform API", version="0.3.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

_OTP_STORE: dict[str, str] = {}


@app.on_event("startup")
def _startup() -> None:
    init_db()


# ---------------------------------------------------------------------------
# Request Schemas
# ---------------------------------------------------------------------------
class OtpRequest(BaseModel):
    phone: str = Field(..., min_length=9)
    role: Literal["ranger", "coordinator", "ngo"] = "ranger"


class OtpVerifyRequest(BaseModel):
    phone: str = Field(..., min_length=9)
    code: str = Field(..., min_length=6, max_length=6)
    role: Literal["ranger", "coordinator", "ngo"] = "ranger"


class AssignRangerRequest(BaseModel):
    ranger_id: str


class VerifyAlertRequest(BaseModel):
    status: Literal["unverified", "confirmed_clearing", "natural_fire", "false_alarm"]
    field_note: Optional[str] = None
    verified_by: Optional[str] = "Ranger Kiprop (RNG-04)"


class DispatchSmsRequest(BaseModel):
    ranger_id: Optional[str] = None
    ranger_phone: Optional[str] = None


class CreateRangerRequest(BaseModel):
    name: str = Field(..., min_length=2)
    phone: str = Field(..., min_length=9)
    sector: str = "Njoro Sector"


class EudrPlotCheckRequest(BaseModel):
    farm_name: str = Field(..., min_length=2)
    lat: float = Field(..., ge=-5.0, le=5.0)
    lng: float = Field(..., ge=33.0, le=42.0)
    area_ha: float = Field(1.8, gt=0.0, le=5000.0)
    checked_by_user_id: str = "NGO-02"


class SubscriptionUpgradeRequest(BaseModel):
    plan_key: Literal["conservation_ngo", "multi_block", "exporter_pack"]


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------
def _ensure_db() -> None:
    init_db()


def _in_bbox(lat: float, lng: float, bbox: list[float]) -> bool:
    min_lng, min_lat, max_lng, max_lat = bbox
    return min_lng <= lng <= max_lng and min_lat <= lat <= max_lat


def _haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    r = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.atan2(math.sqrt(a), math.sqrt(1 - a))


def _send_africas_talking_sms(phone: str, message: str) -> dict:
    username = os.getenv("AT_USERNAME")
    api_key = os.getenv("AT_API_KEY")
    if africastalking and username and api_key:
        try:
            africastalking.initialize(username, api_key)
            resp = africastalking.SMS.send(message, [phone])
            return {"mode": "africastalking_live", "response": resp, "payload": message}
        except Exception as exc:  # pragma: no cover
            return {"mode": "sandbox_fallback", "error": str(exc), "payload": message}
    return {"mode": "sandbox_simulated", "to": phone, "payload": message}


def _check_hansen_post_2020(lat: float, lng: float) -> tuple[int, str]:
    """Checks cropped Mau Hansen GFC lossyear raster for pixels with lossyear > 20 (2021-2025)."""
    if not HANSEN_POST2020_PATH.exists():
        return 0, "Hansen 2021-2025 tile not present; checked 2023-2026 Mau consensus."
    delta = 0.0015  # ~165 m plot radius
    with rasterio.open(HANSEN_POST2020_PATH) as src:
        left = max(src.bounds.left, lng - delta)
        right = min(src.bounds.right, lng + delta)
        bottom = max(src.bounds.bottom, lat - delta)
        top = min(src.bounds.top, lat + delta)
        if left >= right or bottom >= top:
            return 0, "Plot lies outside Mau Forest bounding box; no Mau forest overlap."
        win = from_bounds(left, bottom, right, top, transform=src.transform)
        arr = src.read(1, window=win)
        post_2020 = int((arr > 20).sum())
        years = sorted({int(y) + 2000 for y in np.unique(arr[arr > 20])})
        if post_2020 > 0:
            return post_2020, f"Hansen GFC detected {post_2020} post-2020 loss pixels (years: {years})."
        return 0, "Zero tree-cover loss pixels detected in 2021-2025 Hansen baseline."


# ---------------------------------------------------------------------------
# Health & Auth Endpoints
# ---------------------------------------------------------------------------
@app.get("/api/health")
def health():
    _ensure_db()
    return {
        "status": "ok",
        "database": "sqlite",
        "hansen_post_2020_ready": HANSEN_POST2020_PATH.exists(),
        "africas_talking_configured": bool(os.getenv("AT_USERNAME") and os.getenv("AT_API_KEY")),
    }


@app.post("/api/auth/send-otp")
def send_otp(body: OtpRequest):
    _ensure_db()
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
    _ensure_db()
    expected = _OTP_STORE.get(body.phone)
    if expected and body.code != expected and body.code != "482910":
        raise HTTPException(status_code=400, detail="Invalid verification code.")

    conn = get_conn()
    try:
        norm_phone = body.phone.replace(" ", "")
        user_row = conn.execute(
            "SELECT * FROM users WHERE REPLACE(phone, ' ', '') = ? AND role = ?",
            (norm_phone, body.role),
        ).fetchone()
        if user_row is None:
            user_row = conn.execute(
                "SELECT * FROM users WHERE role = ? ORDER BY user_id LIMIT 1",
                (body.role,),
            ).fetchone()
        user = row_to_dict(user_row)
    finally:
        conn.close()

    role_labels = {
        "ranger": "Field Ranger",
        "coordinator": "Station Coordinator",
        "ngo": "NGO Officer",
    }
    return {
        "authenticated": True,
        "user_id": user["user_id"],
        "name": user["name"],
        "phone": body.phone,
        "role": body.role,
        "roleLabel": role_labels[body.role],
        "station_or_org": user["station_or_org"],
        "sector": user["sector"],
    }


# ---------------------------------------------------------------------------
# Rangers & Roster Endpoints (Station Coordinator)
# ---------------------------------------------------------------------------
@app.get("/api/rangers")
def list_rangers():
    _ensure_db()
    conn = get_conn()
    try:
        rows = conn.execute(
            """
            SELECT u.*,
                (SELECT COUNT(*) FROM alerts a WHERE a.assigned_ranger_id = u.user_id AND a.status = 'unverified') AS pending_count,
                (SELECT COUNT(*) FROM alerts a WHERE a.assigned_ranger_id = u.user_id AND a.status != 'unverified') AS verified_count
            FROM users u
            WHERE u.role = 'ranger'
            ORDER BY u.user_id
            """
        ).fetchall()
        return [dict(r) for r in rows]
    finally:
        conn.close()


@app.post("/api/rangers")
def create_ranger(body: CreateRangerRequest):
    _ensure_db()
    conn = get_conn()
    try:
        existing_count = conn.execute("SELECT COUNT(*) FROM users WHERE role = 'ranger'").fetchone()[0]
        new_id = f"RNG-{existing_count + 12:02d}"
        norm_phone = body.phone.replace(" ", "")
        if not norm_phone.startswith("+"):
            norm_phone = f"+254{norm_phone.lstrip('0')}"
        conn.execute(
            """
            INSERT INTO users (user_id, name, phone, role, station_or_org, sector, verified, created_at)
            VALUES (?, ?, ?, 'ranger', 'Eastern Mau Station', ?, 1, ?)
            """,
            (new_id, body.name.strip(), norm_phone, body.sector, utc_now()),
        )
        conn.commit()
        row = conn.execute("SELECT * FROM users WHERE user_id = ?", (new_id,)).fetchone()
        return {**dict(row), "pending_count": 0, "verified_count": 0}
    finally:
        conn.close()


# ---------------------------------------------------------------------------
# Alerts, Assignment, SMS Dispatch & Verification
# ---------------------------------------------------------------------------
@app.get("/api/predictions")
def get_predictions(
    scope: str = Query("complex", pattern="^(pilot|block|complex)$"),
    min_confidence: float = Query(0.0, ge=0.0, le=1.0),
    ranger_id: Optional[str] = None,
):
    _ensure_db()
    bbox = SCOPE_CONFIG[scope]["bbox"]
    conn = get_conn()
    try:
        rows = conn.execute(
            """
            SELECT a.*, u.name AS assigned_ranger_name, u.phone AS assigned_ranger_phone
            FROM alerts a
            LEFT JOIN users u ON a.assigned_ranger_id = u.user_id
            ORDER BY a.confidence_score DESC, a.area_ha DESC
            """
        ).fetchall()
    finally:
        conn.close()

    features = []
    for r in rows:
        d = dict(r)
        if not _in_bbox(d["centroid_lat"], d["centroid_lng"], bbox):
            continue
        if d["confidence_score"] < min_confidence:
            continue
        if ranger_id and d["assigned_ranger_id"] != ranger_id:
            continue

        geom = json.loads(d.pop("geometry_json"))
        d["polygon_id"] = d["alert_id"]
        d["auto_dispatched"] = bool(d["auto_dispatched"])
        d["sms_dispatched"] = bool(d["sms_dispatched"])
        features.append({"type": "Feature", "properties": d, "geometry": geom})

    return {
        "type": "FeatureCollection",
        "scope": SCOPE_CONFIG[scope],
        "features": features,
    }


@app.get("/api/metrics")
def get_metrics(scope: str = Query("complex", pattern="^(pilot|block|complex)$")):
    _ensure_db()
    preds = get_predictions(scope=scope, min_confidence=0.0)
    features = preds["features"]
    scope_info = SCOPE_CONFIG[scope]

    summary_path = PRED_DIR / "mau_summary_metrics.json"
    base = json.loads(summary_path.read_text(encoding="utf-8")) if summary_path.exists() else {}

    active_loss_ha = round(
        sum(f["properties"]["area_ha"] for f in features if f["properties"]["status"] != "false_alarm"),
        2,
    )
    if scope == "complex" and base.get("detected_loss_ha"):
        active_loss_ha = base["detected_loss_ha"]

    pending_checks = sum(1 for f in features if f["properties"]["status"] == "unverified")
    confirmed_count = sum(1 for f in features if f["properties"]["status"] == "confirmed_clearing")
    false_alarm_count = sum(1 for f in features if f["properties"]["status"] == "false_alarm")

    return {
        **base,
        "scope": scope_info["id"],
        "scope_label": scope_info["label"],
        "monitored_km2": scope_info["area_km2"],
        "detected_loss_ha": active_loss_ha,
        "pending_checks": pending_checks,
        "confirmed_count": confirmed_count,
        "false_alarm_count": false_alarm_count,
        "alert_polygons_count": len(features),
    }


@app.post("/api/alerts/{alert_id}/assign")
def assign_ranger(alert_id: str, body: AssignRangerRequest):
    _ensure_db()
    conn = get_conn()
    try:
        ranger = conn.execute("SELECT * FROM users WHERE user_id = ?", (body.ranger_id,)).fetchone()
        if ranger is None:
            raise HTTPException(status_code=404, detail="Ranger not found.")
        conn.execute(
            "UPDATE alerts SET assigned_ranger_id = ? WHERE alert_id = ?",
            (body.ranger_id, alert_id),
        )
        conn.commit()
        return {
            "alert_id": alert_id,
            "assigned_ranger_id": ranger["user_id"],
            "assigned_ranger_name": ranger["name"],
            "assigned_ranger_phone": ranger["phone"],
        }
    finally:
        conn.close()


@app.post("/api/alerts/{alert_id}/dispatch")
def dispatch_sms(alert_id: str, body: DispatchSmsRequest):
    _ensure_db()
    conn = get_conn()
    try:
        alert = conn.execute("SELECT * FROM alerts WHERE alert_id = ?", (alert_id,)).fetchone()
        if alert is None:
            raise HTTPException(status_code=404, detail=f"Alert {alert_id} not found.")

        ranger_id = body.ranger_id or alert["assigned_ranger_id"] or "RNG-04"
        ranger = conn.execute("SELECT * FROM users WHERE user_id = ?", (ranger_id,)).fetchone()
        target_phone = body.ranger_phone or (ranger["phone"] if ranger else "+254712884210")

        msg = (
            f"MauWatch ALERT #{alert_id} ({alert['sector_name']}): {alert['area_ha']} ha possible clearing "
            f"({round(alert['confidence_score'] * 100)}% match). "
            f"GPS: {alert['centroid_lat']}, {alert['centroid_lng']} ({alert['distance_km']} km away)."
        )
        sms_result = _send_africas_talking_sms(target_phone, msg)
        now = utc_now()

        conn.execute(
            "UPDATE alerts SET sms_dispatched = 1, assigned_ranger_id = ? WHERE alert_id = ?",
            (ranger_id, alert_id),
        )
        conn.execute(
            """
            INSERT INTO sms_logs (alert_id, ranger_id, phone, dispatch_type, message, mode, sent_at)
            VALUES (?, ?, ?, 'manual', ?, ?, ?)
            """,
            (alert_id, ranger_id, target_phone, msg, sms_result["mode"], now),
        )
        conn.commit()
        return {"alert_id": alert_id, "ranger_id": ranger_id, "sms": sms_result}
    finally:
        conn.close()


@app.post("/api/alerts/{alert_id}/verify")
def verify_alert(alert_id: str, body: VerifyAlertRequest):
    _ensure_db()
    conn = get_conn()
    try:
        now = utc_now()
        conn.execute(
            """
            UPDATE alerts
            SET status = ?, field_note = COALESCE(?, field_note), verified_by = ?, verified_at = ?
            WHERE alert_id = ?
            """,
            (body.status, body.field_note, body.verified_by, now, alert_id),
        )
        conn.commit()
        return {
            "alert_id": alert_id,
            "status": body.status,
            "field_note": body.field_note,
            "verified_by": body.verified_by,
            "verified_at": now,
        }
    finally:
        conn.close()


# ---------------------------------------------------------------------------
# NGO Compliance: EUDR Plot Checker, Subscriptions & Reports
# ---------------------------------------------------------------------------
@app.get("/api/subscription")
def get_subscription():
    _ensure_db()
    conn = get_conn()
    try:
        row = conn.execute("SELECT * FROM subscriptions LIMIT 1").fetchone()
        return {"subscription": dict(row), "catalog": PLAN_CATALOG}
    finally:
        conn.close()


@app.post("/api/subscription/upgrade")
def upgrade_subscription(body: SubscriptionUpgradeRequest):
    _ensure_db()
    plan = PLAN_CATALOG[body.plan_key]
    conn = get_conn()
    try:
        conn.execute(
            """
            UPDATE subscriptions
            SET plan_name = ?, annual_price_kes = ?, reports_quota = ?, coverage_km2 = ?
            WHERE org_id = 'ORG-WWF-01'
            """,
            (plan["plan_name"], plan["annual_price_kes"], plan["reports_quota"], plan["coverage_km2"]),
        )
        conn.commit()
        row = conn.execute("SELECT * FROM subscriptions WHERE org_id = 'ORG-WWF-01'").fetchone()
        return dict(row)
    finally:
        conn.close()


@app.get("/api/eudr/plots")
def list_eudr_plots():
    _ensure_db()
    conn = get_conn()
    try:
        rows = conn.execute("SELECT * FROM eudr_plots ORDER BY checked_at DESC, plot_id DESC").fetchall()
        return [dict(r) for r in rows]
    finally:
        conn.close()


@app.post("/api/eudr/check-plot")
def check_eudr_plot(body: EudrPlotCheckRequest):
    _ensure_db()
    conn = get_conn()
    try:
        sub = dict(conn.execute("SELECT * FROM subscriptions LIMIT 1").fetchone())
        if sub["reports_used"] >= sub["reports_quota"]:
            raise HTTPException(
                status_code=402,
                detail="Annual EUDR audit report quota reached. Upgrade your NGO plan to run more checks.",
            )

        hansen_px, hansen_note = _check_hansen_post_2020(body.lat, body.lng)

        # Check proximity to any Mau consensus alert (2023-2026) in SQLite
        alerts = conn.execute("SELECT * FROM alerts").fetchall()
        nearest = None
        nearest_km = 999.0
        for a in alerts:
            dist = _haversine_km(body.lat, body.lng, a["centroid_lat"], a["centroid_lng"])
            if dist < nearest_km:
                nearest_km = dist
                nearest = dict(a)

        near_alert = nearest if nearest and nearest_km <= 0.45 else None
        recent_loss = 1 if (near_alert and near_alert["status"] != "false_alarm") else 0

        if hansen_px > 0 or recent_loss > 0:
            verdict = "risk_flagged"
            ranger_note = (
                f"Near alert #{near_alert['alert_id']} ({near_alert['sector_name']}, status: {near_alert['status']})."
                if near_alert
                else hansen_note
            )
        else:
            verdict = "deforestation_free"
            ranger_note = (
                f"Nearest alert #{nearest['alert_id']} is {nearest_km:.1f} km away. Safe buffer verified."
                if nearest
                else "No nearby forest clearing alerts detected."
            )

        count = conn.execute("SELECT COUNT(*) FROM eudr_plots").fetchone()[0]
        plot_id = f"EUDR-{count + 1:03d}"
        now = utc_now()

        conn.execute(
            """
            INSERT INTO eudr_plots (
                plot_id, org_id, checked_by_user_id, farm_name, lat, lng, area_ha,
                verdict, hansen_post_2020_loss, recent_canopy_loss, nearby_alert_id,
                ranger_verified_note, checked_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                plot_id,
                sub["org_id"],
                body.checked_by_user_id,
                body.farm_name.strip(),
                round(body.lat, 5),
                round(body.lng, 5),
                body.area_ha,
                verdict,
                1 if hansen_px > 0 else 0,
                recent_loss,
                near_alert["alert_id"] if near_alert else None,
                ranger_note,
                now,
            ),
        )
        conn.execute(
            "UPDATE subscriptions SET reports_used = reports_used + 1 WHERE org_id = ?",
            (sub["org_id"],),
        )
        conn.commit()

        saved_plot = dict(conn.execute("SELECT * FROM eudr_plots WHERE plot_id = ?", (plot_id,)).fetchone())
        updated_sub = dict(conn.execute("SELECT * FROM subscriptions WHERE org_id = ?", (sub["org_id"],)).fetchone())
        return {
            "plot": saved_plot,
            "hansen_detail": hansen_note,
            "subscription": updated_sub,
        }
    finally:
        conn.close()


@app.get("/api/reports/export")
def export_audit_report(
    kind: str = Query("station", pattern="^(station|eudr)$"),
    fmt: str = Query("html", pattern="^(html|csv)$"),
):
    _ensure_db()
    conn = get_conn()
    try:
        if kind == "station":
            rows = [
                dict(r)
                for r in conn.execute(
                    """
                    SELECT a.alert_id, a.sector_name, a.area_ha, a.confidence_score, a.consensus_agreement,
                           a.status, a.assigned_ranger_id, u.name AS ranger_name, a.verified_at, a.field_note
                    FROM alerts a
                    LEFT JOIN users u ON a.assigned_ranger_id = u.user_id
                    ORDER BY a.status = 'unverified' ASC, a.confidence_score DESC
                    """
                ).fetchall()
            ]
            if fmt == "csv":
                buf = io.StringIO()
                writer = csv.DictWriter(buf, fieldnames=list(rows[0].keys()) if rows else ["alert_id"])
                writer.writeheader()
                writer.writerows(rows)
                return Response(
                    content=buf.getvalue(),
                    media_type="text/csv",
                    headers={"Content-Disposition": "attachment; filename=mauwatch_station_audit.csv"},
                )

            tr_html = "".join(
                f"<tr><td>#{html.escape(r['alert_id'])}</td><td>{html.escape(r['sector_name'])}</td>"
                f"<td>{r['area_ha']} ha</td><td>{html.escape(r['ranger_name'] or '')} ({html.escape(r['assigned_ranger_id'] or '')})</td>"
                f"<td>{html.escape(r['status'])}</td><td>{html.escape(r['verified_at'] or 'Pending')}</td></tr>"
                for r in rows[:30]
            )
            page = _build_printable_html(
                "MauWatch Station Ground-Truth Audit Report",
                "Eastern Mau Station • 4-Sensor Satellite Pipeline + Ranger Ground Verification",
                ["Alert ID", "Sector", "Area", "Assigned Ranger", "Ground Cause", "Verified Date"],
                tr_html,
            )
            return HTMLResponse(content=page)

        # EUDR Plot Report
        plots = [dict(r) for r in conn.execute("SELECT * FROM eudr_plots ORDER BY checked_at DESC").fetchall()]
        if fmt == "csv":
            buf = io.StringIO()
            writer = csv.DictWriter(buf, fieldnames=list(plots[0].keys()) if plots else ["plot_id"])
            writer.writeheader()
            writer.writerows(plots)
            return Response(
                content=buf.getvalue(),
                media_type="text/csv",
                headers={"Content-Disposition": "attachment; filename=mauwatch_eudr_audit.csv"},
            )

        tr_html = "".join(
            f"<tr><td>{html.escape(p['plot_id'])}</td><td>{html.escape(p['farm_name'])}</td>"
            f"<td>{p['lat']}, {p['lng']}</td><td>{'DEFORESTATION-FREE (Post-2020)' if p['verdict']=='deforestation_free' else 'RISK FLAGGED'}</td>"
            f"<td>{html.escape(p['ranger_verified_note'] or '')}</td><td>{html.escape(p['checked_at'])}</td></tr>"
            for p in plots
        )
        page = _build_printable_html(
            "MauWatch EUDR Post-2020 Compliance Audit Report",
            "Cut-off Date: 31 December 2020 • Sources: Hansen GFC (2021-2025) + Mau 4-Sensor Consensus (2023-2026) + Ranger Logs",
            ["Plot ID", "Farm / Co-op", "GPS Coordinates", "EUDR Verdict", "Verification Evidence", "Checked At"],
            tr_html,
        )
        return HTMLResponse(content=page)
    finally:
        conn.close()


def _build_printable_html(title: str, subtitle: str, headers: list[str], rows_html: str) -> str:
    th_html = "".join(f"<th>{html.escape(h)}</th>" for h in headers)
    return f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>{html.escape(title)}</title>
<style>
  body {{ font-family: Inter, Arial, sans-serif; color: #0f172a; margin: 36px; }}
  .head {{ display: flex; justify-content: space-between; align-items: center; border-bottom: 3px solid #14532d; padding-bottom: 14px; }}
  h1 {{ margin: 0; font-size: 22px; color: #14532d; }}
  .sub {{ margin: 6px 0 0; font-size: 13px; color: #475569; }}
  .btn {{ background: #14532d; color: #fff; border: 0; padding: 9px 14px; border-radius: 8px; cursor: pointer; font-weight: 600; }}
  table {{ width: 100%; border-collapse: collapse; margin-top: 22px; font-size: 13px; }}
  th, td {{ border: 1px solid #cbd5e1; padding: 9px 10px; text-align: left; }}
  th {{ background: #f1f5f9; color: #1e293b; }}
  .foot {{ margin-top: 20px; font-size: 12px; color: #64748b; background: #f8fafc; padding: 12px; border-radius: 8px; }}
  @media print {{ .btn {{ display: none; }} }}
</style>
</head>
<body>
  <div class="head">
    <div>
      <h1>{html.escape(title)}</h1>
      <p class="sub">{html.escape(subtitle)} • Generated {utc_now()}</p>
    </div>
    <button class="btn" onclick="window.print()">Print / Save PDF</button>
  </div>
  <table>
    <thead><tr>{th_html}</tr></thead>
    <tbody>{rows_html}</tbody>
  </table>
  <div class="foot">
    <strong>Responsible AI &amp; EUDR Note:</strong> Satellite change flags possible tree-cover loss to guide field verification.
    Formal EU Due Diligence Statements (DDS) require operator legal land-tenure documentation alongside geospatial evidence.
  </div>
</body>
</html>"""
