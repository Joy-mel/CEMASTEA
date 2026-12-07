# Model Training Handover: Mau Forest Deforestation U-Net

## 1. Environment & Data Setup
1. Pull the latest repository:
   ```bash
   git pull origin main
   ```
2. Download the 5 GeoTIFF files from the team Google Drive folder (`deforestation_cnn_data`) and place them in `data/raw/gee/`:
   - `kenya_mau_S2_before.tif` (566 MB — Sentinel-2 L2A composite, Jan–Mar 2023)
   - `kenya_mau_S2_after.tif` (570 MB — Sentinel-2 L2A composite, Jan–Mar 2026)
   - `kenya_mau_label_hansen.tif` (729 KB — Hansen GFC v1.13 loss mask)
   - `kenya_mau_gfw_integrated.tif` (2.0 MB — GFW Integrated Deforestation Alerts)
   - `kenya_mau_label_s1_radar.tif` (726 KB — Custom Sentinel-1 SAR backscatter loss mask)

## 2. Raster Specifications
- **AOI:** Mau Forest Complex, Kenya (`[35.40, -0.75, 36.05, -0.25]`)
- **Coordinate Reference System:** `EPSG:32736` (WGS 84 / UTM Zone 36S)
- **Spatial Resolution:** `10 m x 10 m` per pixel (1 pixel = `0.01 ha`; 100 pixels = `1 ha`)
- **Scaling:** Sentinel-2 surface reflectance bands are stored scaled by `10,000`. Divide optical bands by `10000.0` (and clip to `[0, 1]`) or apply per-band z-score standardization computed strictly on the **training split**.

## 3. Consensus Label Construction
Combine the 3 binary/coded label rasters (`H`, `G`, `S1`) into a single ground-truth mask `Y`:
- Convert each label source to binary `{0, 1}` (ensure `gfw_integrated` is thresholded to high/highest confidence alerts if coded `1..4`).
- Compute `votes = H + G + S1`:
  - `votes >= 2` -> **`1` (High-Confidence Deforestation)**
  - `votes == 0` -> **`0` (Intact Forest / Non-Loss)**
  - `votes == 1` -> **`255` (Uncertain — mask out with `ignore_index=255` in loss function)**

## 4. Tiling & Data Leakage Prevention
- **Input Tensor `X`:** Concatenate `S2_before` and `S2_after` along the channel axis (`shape: [2 * C, 256, 256]`), optionally appending normalized difference indices (`dNDVI`, `dNBR`).
- **Tile Size:** `256 x 256` pixels (`2.56 km x 2.56 km`), stride `128` (50% overlap) for training, stride `256` for validation/test.
- **Filtering Empty Tiles:** Keep 100% of tiles containing at least 1 positive deforestation pixel, plus a random 15–20% sample of all-zero forest background tiles so the model learns false-positive suppression without extreme class imbalance.
- **Spatial Split (Mandatory):** Split tiles by geographic coordinates (e.g., reserve the eastern 20% of longitude or southern 20% of latitude for validation/test). Do **not** randomly shuffle overlapping tiles across train and val sets.

## 5. Model Architecture & Training Targets
- **Architecture:** 2D U-Net (e.g., `segmentation_models_pytorch` `Unet` with `resnet34` or `efficientnet-b2` encoder, `in_channels = 2 * C`, `classes = 1`).
- **Loss Function:** `0.5 * BCEWithLogitsLoss + 0.5 * DiceLoss` (ignoring `255` pixels).
- **Primary Metrics:** Precision, Recall, F1-Score, and IoU (Intersection over Union) on the positive deforestation class (do not rely on pixel accuracy, which is >98% even for an all-zero predictor).

## 6. Frontend Integration Contract
Export final predictions to `outputs/predictions/` in two formats for the UI team:
1. **`mau_deforestation_2023_2026.geojson`** (reprojected to **`EPSG:4326`** Lat/Lon) with properties: `polygon_id`, `area_ha`, `confidence_score`, `consensus_agreement`.
2. **`mau_summary_metrics.json`** containing: `total_forest_ha`, `detected_loss_ha`, `loss_percentage`, `model_f1_score`, and `date_window`.