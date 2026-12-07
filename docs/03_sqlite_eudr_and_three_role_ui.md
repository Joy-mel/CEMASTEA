# Push Log 03: SQLite Database, Post-2020 EUDR Screening & 3-Role UI

- **Date:** 2026-12-08
- **Branch:** `dev-Violet`
- **Status:** Complete (Verified SQLite API, Post-2020 EUDR Check & Frontend Build)

## Summary of Work Completed
1. **Post-2020 EUDR Hansen Layer & Sector Alert IDs:**
   - Cropped `Hansen_GFC-2025-v1.13_lossyear_00N_030E.tif` to the Mau Complex (`data/processed/mau_hansen_lossyear_2001_2025.tif`) for 31 Dec 2020 cut-off checks (`lossyear > 20`).
   - Replaced generic `MAU-xxx` IDs with catchment/sector IDs (`NJR-xx`, `MOL-xx`, `MAR-xx`, `SND-xx`).
2. **SQLite Database & FastAPI Backend (`src/api/db.py`, `src/api/main.py`):**
   - Added persistent SQLite storage (`data/mauwatch.db`) with `users`, `alerts`, `sms_logs`, `eudr_plots`, and `subscriptions` tables.
   - Added endpoints for 3-role OTP login, verified ranger roster management (`/api/rangers`), ranger assignment (`/api/alerts/{id}/assign`), SMS dispatch (`/api/alerts/{id}/dispatch`), ground verification (`/api/alerts/{id}/verify`), EUDR plot checks (`/api/eudr/check-plot`), subscription plans (`/api/subscription`), and printable HTML/CSV audit exports (`/api/reports/export`).
3. **3-Role Simplified React Frontend (`frontend/`):**
   - **Field Ranger (`RangerFieldView.jsx`):** 2 spacious screens (Assigned Alerts Inbox with distance in km + Unbiased Ground Verification with 3 equal cause choices and a dedicated Submit Confirmation button; subtle non-button offline indicator).
   - **Station Coordinator (`CommandCenter.jsx`):** Clean top tabs (`Dispatch Map`, `Verification Audit`, `Reports`, `Rangers`), changeable `25 / 250 / 4,011 km²` zone selector, verified ranger assignment dropdown, SMS dispatch, and station audit exports.
   - **NGO Compliance Officer (`NgoWorkspace.jsx`):** Interactive GPS EUDR Plot Checker (`Check a Farm`), EUDR Audit Reports table + export, and NGO Subscription & Report Quota manager.
