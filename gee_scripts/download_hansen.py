import os
import urllib.request

VERSION = "GFC-2024-v1.12"
BASE_URL = f"https://storage.googleapis.com/earthenginepartners-hansen/{VERSION}"

TILES = ["00N_030E"]
LAYERS = ["treecover2000", "lossyear", "datamask"]

OUT_DIR = os.path.join("data", "raw", "hansen")
os.makedirs(OUT_DIR, exist_ok=True)

for tile in TILES:
    for layer in LAYERS:
        filename = f"Hansen_{VERSION}_{layer}_{tile}.tif"
        url = f"{BASE_URL}/{filename}"
        out_path = os.path.join(OUT_DIR, filename)
        if os.path.exists(out_path):
            print(f"Already exists: {out_path}")
            continue
        print(f"Downloading {filename}...")
        urllib.request.urlretrieve(url, out_path)
        print(f"Saved to {out_path}")
