import os
import sys
import urllib.request

VERSION = "GFC-2025-v1.13"
BASE_URL = f"https://storage.googleapis.com/earthenginepartners-hansen/{VERSION}"

# 00N_030E = Kenya (already downloaded)
# 10S_070W = Rondônia, Brazil (benchmark region from Proposal Section 1.5)
TILES = ["00N_030E", "10S_070W"]
LAYERS = ["treecover2000", "lossyear", "datamask"]

OUT_DIR = os.path.join("data", "raw", "hansen")
os.makedirs(OUT_DIR, exist_ok=True)

def progress(block_num, block_size, total_size):
    downloaded = block_num * block_size
    if total_size > 0:
        pct = min(100.0, downloaded * 100.0 / total_size)
        mb_done = downloaded / (1024 * 1024)
        mb_tot = total_size / (1024 * 1024)
        sys.stdout.write(f"\r  {pct:5.1f}% ({mb_done:.1f} / {mb_tot:.1f} MB)")
        sys.stdout.flush()

for tile in TILES:
    for layer in LAYERS:
        filename = f"Hansen_{VERSION}_{layer}_{tile}.tif"
        url = f"{BASE_URL}/{filename}"
        out_path = os.path.join(OUT_DIR, filename)
        if os.path.exists(out_path):
            print(f"Already exists: {out_path}")
            continue
        print(f"Downloading {filename}...")
        urllib.request.urlretrieve(url, out_path, reporthook=progress)
        print(f"\nSaved to {out_path}")
