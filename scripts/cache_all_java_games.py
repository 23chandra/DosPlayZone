import urllib.request
import urllib.parse
import json
import os
import zipfile
from concurrent.futures import ThreadPoolExecutor, as_completed

def is_valid_jar(file_path):
    try:
        with zipfile.ZipFile(file_path, 'r') as zf:
            return 'META-INF/MANIFEST.MF' in zf.namelist() or len(zf.namelist()) > 0
    except Exception:
        return False

with open("src/data/java.json", "r") as f:
    games = json.load(f)

# Update rayman 3
for g in games:
    if g["id"] == "rayman-3":
        g["romUrl"] = "/games/java/rayman3-176.jar"
        g["size"] = "116 KB"
    if g["id"] == "5-5football-mpn":
        g["id"] = "real-football-2005"
        g["title"] = "Real Football 2005"
        g["description"] = "Gameloft iconic 3D soccer simulation featuring international teams, responsive Nokia mobile controls, and cup tournaments."
        g["romUrl"] = "https://ia903200.us.archive.org/view_archive.php?archive=/30/items/j2me-vault/Games.zip&file=Games%2F2005RealFootball-240.jar"
        g["size"] = "206 KB"

os.makedirs("public/games/java", exist_ok=True)

def download_game(g):
    rom_url = g["romUrl"]
    if rom_url.startswith("/games/java/"):
        local_rel = rom_url.lstrip("/")
        if os.path.exists(local_rel) and is_valid_jar(local_rel):
            return g["id"], rom_url, True
        return g["id"], rom_url, False

    match = urllib.parse.parse_qs(urllib.parse.urlparse(rom_url).query)
    if "file" not in match:
        return g["id"], rom_url, False
    
    file_param = match["file"][0] # e.g. "Games/1EyedMonster.jar"
    fname = os.path.basename(file_param).lower()
    local_target = os.path.join("public/games/java", fname)

    # Check if already downloaded and valid
    if os.path.exists(local_target) and is_valid_jar(local_target):
        return g["id"], f"/games/java/{fname}", True

    try:
        req = urllib.request.Request(rom_url, headers={"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)"})
        with urllib.request.urlopen(req, timeout=20) as resp:
            data = resp.read()
            if len(data) > 1000 and data.startswith(b"PK"):
                with open(local_target, "wb") as out:
                    out.write(data)
                if is_valid_jar(local_target):
                    return g["id"], f"/games/java/{fname}", True
                else:
                    os.remove(local_target)
    except Exception as e:
        print(f"Error downloading {g['id']} ({fname}): {e}")

    return g["id"], rom_url, False

print(f"Starting downloads for {len(games)} games...")
results = {}

with ThreadPoolExecutor(max_workers=8) as executor:
    future_to_game = {executor.submit(download_game, g): g for g in games}
    for future in as_completed(future_to_game):
        gid, path, success = future.result()
        results[gid] = (path, success)

# Update catalog
updated_count = 0
for g in games:
    if g["id"] in results:
        path, success = results[g["id"]]
        if success:
            g["romUrl"] = path
            updated_count += 1

print(f"Total games locally cached: {updated_count} / {len(games)}")

# Save java.json
with open("src/data/java.json", "w") as f:
    json.dump(games, f, indent=2)

with open("public/data/java.json", "w") as f:
    json.dump(games, f, indent=2)

# Sync games.json
with open("src/data/dos.json") as f: dos = json.load(f)
with open("src/data/ps1.json") as f: ps1 = json.load(f)
with open("src/data/win95.json") as f: win95 = json.load(f)
with open("src/data/winxp.json") as f: winxp = json.load(f)

all_games = dos + ps1 + games + win95 + winxp
with open("public/data/games.json", "w") as f:
    json.dump(all_games, f, indent=2)

print("Saved catalog and public data files successfully.")
