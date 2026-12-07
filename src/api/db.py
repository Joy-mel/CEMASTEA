"""
SQLite persistence layer for MauWatch.

Stores verified users (Rangers, Station Coordinators, NGO Officers),
forest alerts + assignments + ground-truth verifications, SMS logs,
EUDR farm plot checks, and NGO subscriptions.
"""

from __future__ import annotations

from datetime import datetime, timezone
import json
from pathlib import Path
import sqlite3
from typing import Any

DB_PATH = Path("data/mauwatch.db")
GEOJSON_PRIMARY = Path("outputs/predictions/mau_deforestation_2023_2026.geojson")
GEOJSON_FALLBACK = Path("frontend/public/data/mau_deforestation_2023_2026.geojson")

SECTOR_RANGER_DEFAULT = {
    "Njoro Sector": "RNG-04",
    "Molo Sector": "RNG-07",
    "Mara Sector": "RNG-09",
    "Sondu Sector": "RNG-11",
}


def get_conn() -> sqlite3.Connection:
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(DB_PATH, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    return conn


def utc_now() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")


def init_db() -> None:
    conn = get_conn()
    cur = conn.cursor()

    cur.executescript(
        """
        CREATE TABLE IF NOT EXISTS users (
            user_id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            phone TEXT NOT NULL UNIQUE,
            role TEXT NOT NULL CHECK(role IN ('ranger', 'coordinator', 'ngo')),
            station_or_org TEXT NOT NULL,
            sector TEXT NOT NULL,
            verified INTEGER NOT NULL DEFAULT 1,
            created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS alerts (
            alert_id TEXT PRIMARY KEY,
            sector_name TEXT NOT NULL,
            catchment TEXT NOT NULL,
            area_ha REAL NOT NULL,
            confidence_score REAL NOT NULL,
            consensus_votes INTEGER NOT NULL,
            consensus_agreement TEXT NOT NULL,
            centroid_lat REAL NOT NULL,
            centroid_lng REAL NOT NULL,
            distance_km REAL NOT NULL,
            detected_window TEXT NOT NULL,
            status TEXT NOT NULL DEFAULT 'unverified',
            assigned_ranger_id TEXT,
            auto_dispatched INTEGER NOT NULL DEFAULT 0,
            sms_dispatched INTEGER NOT NULL DEFAULT 0,
            field_note TEXT DEFAULT '',
            verified_by TEXT,
            verified_at TEXT,
            geometry_json TEXT NOT NULL,
            FOREIGN KEY (assigned_ranger_id) REFERENCES users(user_id)
        );

        CREATE TABLE IF NOT EXISTS sms_logs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            alert_id TEXT NOT NULL,
            ranger_id TEXT,
            phone TEXT NOT NULL,
            dispatch_type TEXT NOT NULL,
            message TEXT NOT NULL,
            mode TEXT NOT NULL,
            sent_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS subscriptions (
            org_id TEXT PRIMARY KEY,
            org_name TEXT NOT NULL,
            plan_name TEXT NOT NULL,
            annual_price_kes INTEGER NOT NULL,
            reports_quota INTEGER NOT NULL,
            reports_used INTEGER NOT NULL DEFAULT 0,
            coverage_km2 INTEGER NOT NULL,
            status TEXT NOT NULL DEFAULT 'Active'
        );

        CREATE TABLE IF NOT EXISTS eudr_plots (
            plot_id TEXT PRIMARY KEY,
            org_id TEXT NOT NULL,
            checked_by_user_id TEXT NOT NULL,
            farm_name TEXT NOT NULL,
            lat REAL NOT NULL,
            lng REAL NOT NULL,
            area_ha REAL NOT NULL DEFAULT 1.8,
            verdict TEXT NOT NULL,
            hansen_post_2020_loss INTEGER NOT NULL DEFAULT 0,
            recent_canopy_loss INTEGER NOT NULL DEFAULT 0,
            nearby_alert_id TEXT,
            ranger_verified_note TEXT,
            checked_at TEXT NOT NULL
        );
        """
    )

    _seed_defaults(conn)
    conn.commit()
    conn.close()


def _seed_defaults(conn: sqlite3.Connection) -> None:
    cur = conn.cursor()

    # Seed verified station rangers, coordinator, and NGO officer
    user_count = cur.execute("SELECT COUNT(*) FROM users").fetchone()[0]
    if user_count == 0:
        now = utc_now()
        seed_users = [
            ("RNG-04", "Ranger Kiprop", "+254712884210", "ranger", "Eastern Mau Station", "Njoro Sector", 1, now),
            ("RNG-07", "Ranger Chebet", "+254722410319", "ranger", "Eastern Mau Station", "Molo Sector", 1, now),
            ("RNG-09", "Ranger Mutai", "+254733908142", "ranger", "Eastern Mau Station", "Mara Sector", 1, now),
            ("RNG-11", "Ranger Korir", "+254701552884", "ranger", "Eastern Mau Station", "Sondu Sector", 1, now),
            ("CRD-01", "Wanjiku Kamau", "+254711220330", "coordinator", "Eastern Mau Station", "All Mau Sectors", 1, now),
            ("NGO-02", "Amina K.", "+254720991100", "ngo", "WWF-Kenya / Mau Agroforestry", "Eastern Mau Buffer", 1, now),
        ]
        cur.executemany(
            """
            INSERT INTO users (user_id, name, phone, role, station_or_org, sector, verified, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            seed_users,
        )

    # Seed NGO subscription plan
    sub_count = cur.execute("SELECT COUNT(*) FROM subscriptions").fetchone()[0]
    if sub_count == 0:
        cur.execute(
            """
            INSERT INTO subscriptions (org_id, org_name, plan_name, annual_price_kes, reports_quota, reports_used, coverage_km2, status)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                "ORG-WWF-01",
                "WWF-Kenya / Mau Agroforestry",
                "Conservation NGO Tier",
                40000,
                50,
                2,
                250,
                "Active",
            ),
        )

    # Seed alerts from GeoJSON if alerts table is empty
    alert_count = cur.execute("SELECT COUNT(*) FROM alerts").fetchone()[0]
    if alert_count == 0:
        src_path = GEOJSON_PRIMARY if GEOJSON_PRIMARY.exists() else GEOJSON_FALLBACK
        if src_path.exists():
            data = json.loads(src_path.read_text(encoding="utf-8"))
            for feat in data.get("features", []):
                p = feat.get("properties", {})
                sector = p.get("sector_name", "Njoro Sector")
                default_ranger = p.get("assigned_ranger_id") or SECTOR_RANGER_DEFAULT.get(sector, "RNG-04")
                cur.execute(
                    """
                    INSERT INTO alerts (
                        alert_id, sector_name, catchment, area_ha, confidence_score,
                        consensus_votes, consensus_agreement, centroid_lat, centroid_lng,
                        distance_km, detected_window, status, assigned_ranger_id,
                        auto_dispatched, sms_dispatched, field_note, verified_by, verified_at, geometry_json
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        p["polygon_id"],
                        sector,
                        p.get("catchment", "Njoro River Basin Catchment"),
                        float(p.get("area_ha", 1.0)),
                        float(p.get("confidence_score", 0.75)),
                        int(p.get("consensus_votes", 2)),
                        p.get("consensus_agreement", "2/3 (Hansen + GFW)"),
                        float(p.get("centroid_lat", -0.48)),
                        float(p.get("centroid_lng", 35.91)),
                        float(p.get("distance_km", 2.0)),
                        p.get("detected_window", "2023-01 to 2026-04"),
                        p.get("status", "unverified"),
                        default_ranger,
                        1 if p.get("auto_dispatched") else 0,
                        1 if p.get("sms_dispatched") else 0,
                        p.get("field_note", ""),
                        p.get("verified_by"),
                        p.get("verified_at"),
                        json.dumps(feat["geometry"]),
                    ),
                )

    # Seed initial sample EUDR plots so Reports & NGO view immediately showcase real examples
    plot_count = cur.execute("SELECT COUNT(*) FROM eudr_plots").fetchone()[0]
    if plot_count == 0:
        now = utc_now()
        sample_plots = [
            (
                "EUDR-001",
                "ORG-WWF-01",
                "NGO-02",
                "Njoro Coffee Co-op Plot 12",
                -0.4620,
                35.9210,
                1.8,
                "deforestation_free",
                0,
                0,
                None,
                "No post-2020 tree loss detected; outside protected boundary.",
                now,
            ),
            (
                "EUDR-002",
                "ORG-WWF-01",
                "NGO-02",
                "Molo Timber Woodlot B4",
                -0.4715,
                35.8991,
                2.4,
                "risk_flagged",
                1,
                1,
                "NJR-02",
                "Overlaps Mau loss cluster; pending field ranger verification.",
                now,
            ),
        ]
        cur.executemany(
            """
            INSERT INTO eudr_plots (
                plot_id, org_id, checked_by_user_id, farm_name, lat, lng, area_ha,
                verdict, hansen_post_2020_loss, recent_canopy_loss, nearby_alert_id,
                ranger_verified_note, checked_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            sample_plots,
        )


def row_to_dict(row: sqlite3.Row | None) -> dict[str, Any] | None:
    return dict(row) if row is not None else None
