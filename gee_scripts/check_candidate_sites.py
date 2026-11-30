import os
import numpy as np
import rasterio
from rasterio.windows import from_bounds

VERSION = "GFC-2025-v1.13"
TILE = "00N_030E"
BASE = os.path.join("data", "raw", "hansen")

tc_path = os.path.join(BASE, f"Hansen_{VERSION}_treecover2000_{TILE}.tif")
ly_path = os.path.join(BASE, f"Hansen_{VERSION}_lossyear_{TILE}.tif")

SITES = {
    "Mau Forest Complex": [35.40, -0.75, 36.05, -0.25],
    "Mount Kenya Forest": [37.05, -0.45, 37.60,  0.15],
    "Aberdare Range":     [36.55, -0.80, 36.90, -0.15],
}

with rasterio.open(tc_path) as tc_src, rasterio.open(ly_path) as ly_src:
    for name, bbox in SITES.items():
        win = from_bounds(*bbox, transform=tc_src.transform)
        tc = tc_src.read(1, window=win)
        ly = ly_src.read(1, window=win)

        forest_2000 = tc >= 30
        print(f"\n=== {name} ===")
        print(f"Forested pixels in 2000 (>=30% cover): {forest_2000.sum():,}")
        for yr_code, yr_label in [(21, 2021), (22, 2022), (23, 2023), (24, 2024), (25, 2025)]:
            loss_px = np.sum(forest_2000 & (ly == yr_code))
            ha = loss_px * 0.09
            print(f"  Loss in {yr_label}: {loss_px:,} pixels (~{ha:,.1f} ha)")
