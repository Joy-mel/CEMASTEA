# MauWatch — Mau Forest Deforestation Detection & EUDR Compliance

**MauWatch** combines 4 satellite datasets (**Sentinel-2**, **Sentinel-1 SAR**, **Global Forest Watch**, and **Hansen GFC v1.13**) with AI canopy-change detection, **Africa's Talking SMS** dispatch, and ground-truth ranger verification—protecting Kenya's **Mau Forest Complex** and generating **Dec 31, 2020 EUDR** deforestation-free audit reports.

---

## Repository Structure

```text
CEMASTEA/
├── configs/                # Study site coordinates & CRS definitions (sites.yaml)
├── data/
│   ├── raw/gee/            # 5 aligned Mau GeoTIFFs from Google Drive (gitignored)
│   └── processed/          # Cropped Mau Hansen 2001-2025 lossyear raster (gitignored)
├── docs/                   # Milestone push logs & model training handover specs
├── frontend/               # React + Vite + Tailwind + Leaflet web & mobile UI
├── gee_scripts/            # Google Earth Engine & Hansen download scripts
├── outputs/predictions/    # Exported EPSG:4326 GeoJSON, metrics JSON & RGB previews
└── src/
    ├── api/                # FastAPI server (main.py) & SQLite persistence (db.py)
    └── models/             # Pre-trained Hugging Face U-Net inference script
```

---

## Prerequisites

- **Python** `3.10+` (verified on Python `3.14.6`)
- **Node.js** `18+` and **npm** (verified on Node `v24.14.0`)

---

## 1. Setup & Installation

### A. Clone the Repository
```bash
git clone https://github.com/Joy-mel/CEMASTEA.git
cd CEMASTEA
```

### B. Python Backend & ML Environment
```powershell
python -m venv .venv
.venv\Scripts\Activate.ps1        # On macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
pip install huggingface_hub fastapi uvicorn shapely africastalking
```

### C. Frontend Environment
```powershell
cd frontend
npm install
cd ..
```

### D. Optional: Raw Satellite GeoTIFFs & Africa's Talking SMS
- **Raw GeoTIFFs (`data/raw/gee/`):** Already pre-scored into `outputs/predictions/` and `frontend/public/data/` so the app runs immediately. To re-run the Hugging Face model yourself, place the 5 `kenya_mau_*.tif` files from the team Google Drive folder (`deforestation_cnn_data`) inside `data/raw/gee/` and run:
  ```powershell
  python src/models/deploy_pretrained_hf.py
  ```
- **Africa's Talking SMS (Optional):** Copy `.env.example` to `.env` and add your `AT_USERNAME` and `AT_API_KEY`. Leaving them blank runs MauWatch cleanly in **Hackathon Sandbox Simulation** mode.

---

## 2. Running the Full Stack Locally

Open **two terminals** at the `CEMASTEA/` root:

**Terminal 1 — SQLite + FastAPI Backend:**
```powershell
uvicorn src.api.main:app --reload --port 8000
```

**Terminal 2 — React Frontend:**
```powershell
cd frontend
npm run dev
```

Open **`http://localhost:5173`** in your browser.

---

## 3. Demo Accounts & 3 User Journeys

Click **Ranger / Officer Login** (Sandbox OTP: **`482910`**) or use the top-bar role switcher:

| Role | Demo User | Phone | What They Do |
| :--- | :--- | :--- | :--- |
| **Station Coordinator** | Wanjiku Kamau (`CRD-01`) | `+254 711 220 330` | Switch monitoring scope (`25 / 250 / 4,011 km²`), inspect Before/After imagery, assign verified rangers, dispatch SMS alerts, view audit logs & reports. |
| **Field Ranger** | Ranger Kiprop (`RNG-04`) | `+254 712 884 210` | View assigned alerts with distance in `km`, open GPS directions, compare 2023 vs. 2026 imagery, select ground cause, and send confirmation back to station. |
| **NGO Officer** | Amina K. (`NGO-02`) | `+254 720 991 100` | Enter or click farm GPS coordinates to run Dec 31, 2020 EUDR checks, export printable/CSV EUDR audit reports, and manage NGO subscription tiers & report quotas. |
