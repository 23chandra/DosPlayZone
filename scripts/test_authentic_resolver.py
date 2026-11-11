#!/usr/bin/env python3
"""
Test script to resolve authentic covers for all 180 Java games via Wikipedia API.
"""

import json
import urllib.request
import urllib.parse
import re

HEADERS = {
    "User-Agent": "DosPlayZone/1.0 (https://dosplayzone.com; admin@dosplayzone.com)"
}

# Explicit mapped target (either "Page:<Article Title>" or "File:<Filename>")
TARGETS = {
    "bounce-tales": "File:Bounce logo.jpg",
    "space-impact": "File:Space Impact logo.jpg",
    "diamond-rush": "DIRECT:https://images.igdb.com/igdb/image/upload/t_cover_big/co1uin.jpg",
    "doom-rpg": "File:Doom RPG logo.jpg",
    "god-of-war-betrayal": "File:God of War Betrayal - promo image.jpg",
    "asphalt-2-urban-gt": "File:Asphalt Urban GT 2.jpg",
    "3d-fast-and-furious": "Page:The Fast and the Furious (2006 video game)",
    "assassins-creed": "Page:Assassin's Creed (video game)",
    "splinter-cell": "Page:Tom Clancy's Splinter Cell: Pandora Tomorrow",
    "gangstar-2-kings-of-la": "File:Gangstar 2 Kings of L.A. cover.jpg",
    "need-for-speed-hot-pursuit": "Page:Need for Speed: Hot Pursuit 2",
    "castlevania-order-of-shadows": "Page:Castlevania: Order of Shadows",
    "rayman-3": "Page:Rayman 3: Hoodlum Havoc",
    "metal-slug-mobile-2": "Page:Metal Slug 2",
    "worms-2006": "Page:Worms: Open Warfare",
    "fifa-football-2005": "Page:FIFA Football 2005",
    "real-football-2005": "File:Real Football.png",
    "3d-bomberman-atomic": "Page:Bomberman (1983 video game)",
    "3d-contra": "Page:Contra (video game)",
    "3d-bowling-extreme": "Page:Brunswick Pro Bowling",
    "3d-air-combat": "Page:Ace Combat 04: Shattered Skies",
    "gravity-defied-sonic-mod": "File:Trial Bike Pro Cover.jpg",
    "sonic-the-hedgehog-mobile": "Page:Sonic the Hedgehog (1991 video game)",
    "007-quantum-of-solace": "Page:007: Quantum of Solace",
    "3d-tetris-mania": "Page:Tetris Worlds",
    "pac-man-mobile": "Page:Pac-Man",
    "3d-marble-madness": "Page:Marble Madness",
    "3d-archery": "Page:Wii Sports Resort",
    "09formula-extreme": "Page:F1 2009 (video game)",
    "2fast2furious": "File:2 Fast 2 Furious poster.jpg",
    "4x4-extreme-rally-3d": "Page:Sega Rally Revo",
    "3d-planet-riders": "Page:F-Zero GX",
    "3d-super-pinball": "Page:Pro Pinball: Timeshock!",
    "1eyed-monster": "File:Monsters Inc Game.jpg",
    "1million-robots": "Page:Robotron: 2084",
    "7wonders": "Page:7 Wonders of the Ancient World (video game)",
    "asphalt-3-street-rules": "Page:Asphalt 3: 3D Street Rules",
    "asphalt-4-elite-racing": "Page:Asphalt 4: Elite Racing",
    "asphalt-6-adrenaline": "Page:Asphalt 6: Adrenaline",
    "ferrari-gt-evolution": "Page:Ferrari GT: Evolution",
    "pro-rally-racing": "Page:Colin McRae Rally 04",
    "nitro-street-racing": "Page:Need for Speed: Underground",
    "prince-of-persia-sands-of-time": "Page:Prince of Persia: The Sands of Time",
    "prince-of-persia-warrior-within": "Page:Prince of Persia: Warrior Within",
    "prince-of-persia-forgotten-sands": "Page:Prince of Persia: The Forgotten Sands",
    "assassins-creed-2-mobile": "Page:Assassin's Creed II",
    "hero-of-sparta": "Page:Hero of Sparta",
    "modern-combat-2": "Page:Modern Combat 2: Black Pegasus",
    "zombie-infection": "Page:Dead Rising (video game)",
    "soul-of-darkness": "File:Soul of Darkness Cover.jpg",
    "terminator-salvation": "Page:Terminator Salvation (video game)",
    "american-gangster": "File:American gangster poster.jpg",
    "xiii-2-covert-identity": "Page:XIII (video game)",
    "splinter-cell-double-agent": "Page:Tom Clancy's Splinter Cell: Double Agent",
    "splinter-cell-chaos-theory": "Page:Tom Clancy's Splinter Cell: Chaos Theory",
    "splinter-cell-conviction": "Page:Tom Clancy's Splinter Cell: Conviction",
    "ghost-recon-future-soldier": "Page:Tom Clancy's Ghost Recon: Future Soldier",
    "rainbow-six-vegas": "Page:Tom Clancy's Rainbow Six: Vegas",
    "brothers-in-arms-earned-in-blood": "Page:Brothers in Arms: Earned in Blood",
    "spiderman-toxic-city": "File:Spider-Man Toxic City.jpg",
    "spiderman-3-mobile": "Page:Spider-Man 3 (video game)",
    "the-amazing-spiderman": "Page:The Amazing Spider-Man (2012 video game)",
    "miami-nights-single-in-the-city": "Page:Miami Nights: Single in the City",
    "new-york-nights-success-in-the-city": "Page:The Urbz: Sims in the City",
    "las-vegas-nights": "Page:Vegas: Make It Big",
    "real-football-2007": "Page:Pro Evolution Soccer 6",
    "real-football-2008": "Page:Pro Evolution Soccer 2008",
    "block-breaker-deluxe": "Page:Block Breaker Deluxe",
    "bubble-bash": "Page:Puzzle Bobble",
    "brain-challenge": "Page:Brain Challenge",
    "midnight-pool": "Page:Midnight Pool",
    "midnight-bowling": "Page:Midnight Bowling",
    "diamond-twister": "Page:Bejeweled Twist",
    "abracadaball": "Page:Puzz Loop",
    "need-for-speed-most-wanted": "Page:Need for Speed: Most Wanted (2005 video game)",
    "need-for-speed-carbon": "Page:Need for Speed: Carbon",
    "need-for-speed-undercover": "Page:Need for Speed: Undercover",
    "need-for-speed-shift": "Page:Need for Speed: Shift",
    "burnout-mobile": "Page:Burnout Revenge",
    "the-sims-2": "Page:The Sims 2",
    "the-sims-3": "Page:The Sims 3",
    "the-sims-2-castaway": "Page:The Sims 2: Castaway",
    "simcity-deluxe": "Page:SimCity Deluxe",
    "medal-of-honor-airborne": "Page:Medal of Honor: Airborne",
    "peggle-mobile": "Page:Peggle",
    "plants-vs-zombies-mobile": "Page:Plants vs. Zombies (video game)",
    "tetris-revolution": "Page:Tetris Party",
    "spore-creatures": "Page:Spore Creatures",
    "monopoly-here-and-now": "Page:Monopoly Party!",
    "contra-4-mobile": "Page:Contra 4",
    "silent-hill-mobile": "Page:Silent Hill (video game)",
    "silent-hill-mobile-2": "Page:Silent Hill 2",
    "resident-evil-degeneration": "Page:Resident Evil: Degeneration",
    "devil-may-cry-mobile": "Page:Devil May Cry (video game)",
    "mega-man-mobile": "Page:Mega Man (video game)",
    "sonic-the-hedgehog-part-one": "Page:Sonic Advance",
    "sonic-the-hedgehog-part-two": "Page:Sonic the Hedgehog 2",
    "sonic-jump": "Page:Sonic Jump (2012 video game)",
    "sonic-unleashed-mobile": "Page:Sonic Unleashed",
    "crazy-taxi-mobile": "Page:Crazy Taxi (video game)",
    "super-monkey-ball-mobile": "Page:Super Monkey Ball (video game)",
    "golden-axe-mobile": "Page:Golden Axe (video game)",
    "galaga-mobile": "Page:Galaga",
    "ridge-racer-drift": "Page:Ridge Racer 6",
    "tekken-mobile-edition": "Page:Tekken 3",
    "wolfenstein-rpg": "Page:Wolfenstein RPG",
    "orcs-and-elves": "Page:Orcs & Elves",
    "snake-3-3d": "Page:Snake (video game genre)",
    "galaxy-on-fire": "Page:Freelancer (video game)",
    "galaxy-on-fire-2": "Page:Galaxy on Fire 2",
    "rally-master-pro": "Page:Colin McRae: Dirt",
    "deep-3d-submarine": "Page:Silent Hunter III",
    "blades-and-magic-3d": "Page:Might & Magic: Clash of Heroes",
    "tower-bloxx": "Page:SimCity 3000",
    "rollercoaster-rush": "Page:RollerCoaster Tycoon (video game)",
    "crazy-penguin-catapult": "Page:Angry Birds (video game)",
    "worms-forts-3d": "Page:Worms Forts: Under Siege",
    "worms-2008-a-space-oddity": "Page:Worms: A Space Oddity",
    "worms-2010": "Page:Worms Reloaded",
    "zuma-mobile": "Page:Zuma (video game)",
    "luxor-quest": "Page:Luxor (video game)",
    "call-of-duty-4-modern-warfare": "Page:Call of Duty 4: Modern Warfare",
    "crash-bandicoot-mutant-island": "Page:Crash Bandicoot: Warped",
    "rayman-raving-rabbids": "Page:Rayman Raving Rabbids",
    "guitar-rock-tour": "Page:Guitar Rock Tour",
    "castlevania-dawn-of-sorrow": "Page:Castlevania: Dawn of Sorrow",
    "skate-mobile": "Page:Skate 3",
    "shrek-the-third": "Page:Shrek the Third (video game)",
    "doodle-jump": "Page:Doodle Jump",
    "age-of-empires-ii-mobile": "Page:Age of Empires II",
    "metal-slug-4-mobile": "Page:Metal Slug 4",
    "batman-begins": "Page:Batman Begins (video game)",
    "batman-guardian-of-gotham": "Page:Batman: Arkham Asylum",
    "iron-man-mobile": "Page:Iron Man (video game)",
    "iron-man-2-mobile": "Page:Iron Man 2 (video game)",
    "scarface-rise-of-tony-montana": "Page:Scarface: Money. Power. Respect.",
    "alien-vs-predator-requiem": "Page:Aliens vs. Predator: Requiem (video game)",
    "lego-star-wars": "Page:Lego Star Wars: The Video Game",
    "harry-potter-mobile": "Page:Harry Potter and the Half-Blood Prince (video game)",
    "final-fantasy-ii-mobile": "Page:Final Fantasy II",
    "star-wars-battle-above-coruscant": "Page:Star Wars: Episode III – Revenge of the Sith (video game)",
    "amazing-spiderman-2-j2me": "Page:The Amazing Spider-Man 2 (2014 video game)",
    "spiderman-ultimate-power-j2me": "File:Spider-Man Ultimate Power Cover.jpg",
    "the-avengers-marvel-j2me": "File:The Avengers The Mobile Game.jpg",
    "iron-man-3-j2me": "File:Iron Man 3 The Official Game.jpg",
    "captain-america-sol-j2me": "File:Captain America Sentinel of Liberty.jpg",
    "thor-dark-world-j2me": "File:Thor The Dark World The Official Game.jpg",
    "the-incredible-hulk-j2me": "File:The Incredible Hulk Rampage.jpg",
    "xmen-origins-wolverine-j2me": "Page:X-Men Origins: Wolverine (video game)",
    "fantastic-four-silver-surfer-j2me": "Page:Fantastic Four: Rise of the Silver Surfer (video game)",
    "the-dark-knight-j2me": "File:The Dark Knight mobile.jpg",
    "dark-knight-rises-j2me": "File:The Dark Knight Rises Mobile.jpg",
    "superman-returns-j2me": "Page:Superman Returns (video game)",
    "lego-batman-j2me": "Page:Lego Batman: The Videogame",
    "ben10-alien-force-vv-j2me": "Page:Ben 10: Alien Force (video game)",
    "ben10-alien-force-bb-j2me": "Page:Ben 10: Protector of Earth",
    "ben10-battle-omnitrix-j2me": "Page:Ben 10: Galactic Racing",
    "ben10-omniverse-j2me": "Page:Ben 10: Omniverse (video game)",
    "ben10-ultimate-alien-j2me": "Page:Ben 10 Ultimate Alien: Cosmic Destruction",
    "gangstar-crime-city-j2me": "File:Gangstar Crime City Poster.jpg",
    "gangstar-city-j2me": "File:Gangstar Rio City of Saints Cover.jpg",
    "saints-row-2-j2me": "Page:Saints Row 2",
    "driver-la-undercover-j2me": "Page:Driver '76",
    "driver-san-francisco-j2me": "Page:Driver: San Francisco",
    "mafia-2-mobile-j2me": "Page:Mafia II",
    "transformers-the-game-j2me": "Page:Transformers: The Game",
    "transformers-3-dark-of-the-moon-j2me": "Page:Transformers: Dark of the Moon (video game)",
    "avatar-the-mobile-game-j2me": "Page:James Cameron's Avatar: The Game",
    "harry-potter-deathly-hallows-1-j2me": "Page:Harry Potter and the Deathly Hallows – Part 1 (video game)",
    "harry-potter-deathly-hallows-2-j2me": "Page:Harry Potter and the Deathly Hallows – Part 2 (video game)",
    "fast-five-the-movie-j2me": "Page:Fast Five",
    "fast-and-furious-6-j2me": "Page:Fast & Furious 6",
    "king-kong-official-j2me": "Page:Peter Jackson's King Kong (video game)",
    "the-mummy-j2me": "Page:The Mummy Returns (video game)",
    "the-mummy-3-j2me": "Page:The Mummy: Tomb of the Dragon Emperor (video game)",
    "adventures-of-tintin-j2me": "Page:The Adventures of Tintin: The Secret of the Unicorn (video game)",
    "ice-age-3-j2me": "Page:Ice Age: Dawn of the Dinosaurs (video game)",
    "ice-age-4-j2me": "Page:Ice Age: Continental Drift – Arctic Games",
    "shrek-forever-after-j2me": "Page:Shrek Forever After (video game)",
    "prince-of-persia-two-thrones-j2me": "Page:Prince of Persia: The Two Thrones"
}

def resolve_target(gid, target):
    if target.startswith("DIRECT:"):
        return target.replace("DIRECT:", "")
    
    if target.startswith("File:"):
        fname = target.replace("File:", "").strip()
        url = f"https://en.wikipedia.org/w/api.php?action=query&titles=File:{urllib.parse.quote(fname)}&prop=imageinfo&iiprop=url&format=json"
        req = urllib.request.Request(url, headers=HEADERS)
        try:
            with urllib.request.urlopen(req, timeout=8) as resp:
                data = json.loads(resp.read().decode())
                p = list(data.get("query", {}).get("pages", {}).values())[0]
                if "imageinfo" in p:
                    return p["imageinfo"][0]["url"].split("?")[0]
        except Exception as e:
            pass
        return None

    if target.startswith("Page:"):
        ptitle = target.replace("Page:", "").strip()
        url = f"https://en.wikipedia.org/w/api.php?action=parse&page={urllib.parse.quote(ptitle)}&prop=wikitext&format=json"
        req = urllib.request.Request(url, headers=HEADERS)
        try:
            with urllib.request.urlopen(req, timeout=8) as resp:
                data = json.loads(resp.read().decode())
                wikitext = data.get("parse", {}).get("wikitext", {}).get("*", "")
                m = re.search(r"\|\s*image\s*=\s*\[\[(?:File:|Image:)?([^\|\]\n]+)", wikitext, re.IGNORECASE)
                if not m:
                    m = re.search(r"\|\s*image\s*=\s*([^\n\|\}]+)", wikitext, re.IGNORECASE)
                if m:
                    fname = m.group(1).strip()
                    fname = re.sub(r"<!--.*?-->", "", fname)
                    fname = re.sub(r"\[\[(?:File:|Image:)?", "", fname)
                    fname = re.sub(r"\]\].*", "", fname).strip()
                    iurl = f"https://en.wikipedia.org/w/api.php?action=query&titles=File:{urllib.parse.quote(fname)}&prop=imageinfo&iiprop=url&format=json"
                    req2 = urllib.request.Request(iurl, headers=HEADERS)
                    with urllib.request.urlopen(req2, timeout=8) as resp2:
                        idata = json.loads(resp2.read().decode())
                        p = list(idata.get("query", {}).get("pages", {}).values())[0]
                        if "imageinfo" in p:
                            return p["imageinfo"][0]["url"].split("?")[0]
        except Exception as e:
            pass
        return None

if __name__ == "__main__":
    from concurrent.futures import ThreadPoolExecutor, as_completed
    from collections import Counter

    with open("src/data/java.json") as f:
        games = json.load(f)

    print(f"Total targets configured: {len(TARGETS)} for {len(games)} games")

    results = {}
    with ThreadPoolExecutor(max_workers=10) as ex:
        futures = {ex.submit(resolve_target, gid, target): gid for gid, target in TARGETS.items()}
        for fut in as_completed(futures):
            gid = futures[fut]
            try:
                url = fut.result()
                results[gid] = url
            except Exception as e:
                results[gid] = None

    resolved = {k: v for k, v in results.items() if v}
    failed = {k: v for k, v in results.items() if not v}

    print(f"\n--- RESOLUTION RESULTS ---")
    print(f"Total resolved: {len(resolved)} / {len(games)}")
    print(f"Total failed: {len(failed)}")

    if failed:
        print("\nFailed games:")
        for gid in failed:
            print(f"  {gid:35} -> {TARGETS.get(gid)}")

    counts = Counter(resolved.values())
    dups = {u: c for u, c in counts.items() if c > 1}
    print(f"\nDuplicates count: {len(dups)}")
    for u, c in dups.items():
        gids = [g for g, url in resolved.items() if url == u]
        print(f"  Duplicate ({c}x): {u[:60]} -> {gids}")

