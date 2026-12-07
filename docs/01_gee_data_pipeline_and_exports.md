# Push Log 01: Google Earth Engine Data Pipeline & Multi-Sensor Exports

- **Date:** 2026-12-07
- **Branch:** `main`
- **Status:** Complete (Raw GeoTIFFs verified locally and ready for Google Drive team distribution)

## Summary of Work Completed
1. **Site Benchmarking (`gee_scripts/check_candidate_sites.py`, `gee_scripts/download_hansen.py`):**
   - Evaluated Kenyan montane forest candidates and selected the **Mau Forest Complex** (`[35.40, -0.75, 36.05, -0.25]`) using `EPSG:32736` (UTM 36S) at `10 m` spatial resolution.
2. **Optical & Alert Exports (`gee_scripts/export_composites.js`):**
   - Exported cloud-masked dry-season Sentinel-2 Level-2A median composites for **Jan–Mar 2023** (`kenya_mau_S2_before.tif`, 566 MB) and **Jan–Mar 2026** (`kenya_mau_S2_after.tif`, 570 MB).
   - Exported aligned Hansen Global Forest Change v1.13 loss labels (`kenya_mau_label_hansen.tif`, 729 KB) and Global Forest Watch Integrated Alerts (`kenya_mau_gfw_integrated.tif`, 2.0 MB).
3. **Sentinel-1 SAR RADD Replacement (`gee_scripts/export_s1_radar_mask.js`):**
   - Replaced RADD alerts (unsupported in Kenyan Afromontane forests) with a custom dual-polarization (`VV` + `VH`) Sentinel-1 GRD change-detection mask (`kenya_mau_label_s1_radar.tif`, 726 KB) computed separately across Ascending and Descending orbits to suppress terrain artifacts.
4. **Team Documentation (`docs/MODEL_TRAINING_HANDOVER.md`):**
   - Added complete preprocessing, consensus-labeling, spatial-split, and U-Net output specifications for backend model training.

## Next Steps
- **Backend Team:** Build `src/data/build_consensus.py` and `src/data/create_tiles.py` from `data/raw/gee/` and begin U-Net training.
- **Frontend Team:** Scaffold interactive Mau Forest map viewer and metrics dashboard against the `EPSG:4326` GeoJSON schema.