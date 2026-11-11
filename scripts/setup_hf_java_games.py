import urllib.request
import urllib.parse
import json
import os
import zipfile
from concurrent.futures import ThreadPoolExecutor, as_completed

# Flagship iconic games (Curated with verified filenames on M5-Dev/j2me-vault)
flagship_games = [
    {
        "id": "bounce-tales",
        "title": "Bounce Tales (Nokia)",
        "file": "Bounce-v1.9.jar",
        "year": 2008,
        "era": "2001-2008",
        "genre": "Physics Platformer",
        "genreCategory": "platformer",
        "tags": ["J2ME", "Nokia Original", "Physics", "Red Ball", "Nostalgia"],
        "coverImage": "/images/covers/bounce-tales.jpg",
        "description": "Guide the red ball through colorful obstacles, speed pads, and spikes in the beloved Nokia mobile classic.",
        "players": "1 Player",
        "rating": "4.9",
        "plays": "42.8k plays",
        "badge": "MOBILE HIT",
        "featured": True,
        "isLocal": True
    },
    {
        "id": "space-impact",
        "title": "Space Impact (Nokia 3310)",
        "file": "SpaceImpact303-128.jar",
        "year": 2000,
        "era": "1995-1998",
        "genre": "Side-Scrolling Shmup",
        "genreCategory": "action-fps",
        "tags": ["Nokia 3310", "Monochrome", "Shmup", "Retro Mobile", "Aliens"],
        "coverImage": "/images/covers/space-impact.jpg",
        "description": "The legendary side-scrolling space shooter pre-installed on the unbreakable Nokia 3310 phone.",
        "players": "1 Player",
        "rating": "4.9",
        "plays": "38.4k plays",
        "badge": "ICONIC",
        "featured": True,
        "isLocal": True
    },
    {
        "id": "diamond-rush",
        "title": "Diamond Rush",
        "file": "3DDiamondFever.jar",
        "year": 2006,
        "era": "2001-2008",
        "genre": "Puzzle Adventure",
        "genreCategory": "puzzle-strategy",
        "tags": ["Gameloft", "Java J2ME", "Boulder", "Treasure", "Nokia"],
        "coverImage": "/images/covers/diamond-rush.png",
        "description": "Gameloft classic boulder-dodging treasure hunt across Angkor Wat, Bavaria, and Siberia caves.",
        "players": "1 Player",
        "rating": "4.8",
        "plays": "29.9k plays",
        "badge": "RETRO HIT",
        "featured": True,
        "isLocal": True
    },
    {
        "id": "doom-rpg",
        "title": "Doom RPG",
        "file": "DoomIIRPG.jar",
        "year": 2005,
        "era": "2001-2008",
        "genre": "Turn-Based RPG",
        "genreCategory": "rpg-adventure",
        "tags": ["Id Software", "John Carmack", "Mars", "Dungeon Crawler", "Turn-Based"],
        "coverImage": "/images/covers/doom-rpg.jpg",
        "description": "John Carmack turn-based grid dungeon crawler on Martian military outpost with classic DOOM weapons.",
        "players": "1 Player",
        "rating": "4.8",
        "plays": "25.2k plays",
        "badge": "RPG HIT",
        "featured": True,
        "isLocal": True
    },
    {
        "id": "god-of-war-betrayal",
        "title": "God of War: Betrayal",
        "file": "GodOfWarBetrayal-240.jar",
        "year": 2007,
        "era": "2001-2008",
        "genre": "Hack and Slash Action",
        "genreCategory": "action-fps",
        "tags": ["Sony Mobile", "Kratos", "God of War", "Action", "Nokia"],
        "coverImage": "/images/covers/god-of-war.jpg",
        "description": "Official 2D side-scrolling God of War adventure designed specifically for mobile phones by Sony Online Entertainment.",
        "players": "1 Player",
        "rating": "4.9",
        "plays": "36.5k plays",
        "badge": "EPIC ACTION",
        "featured": True,
        "isLocal": True
    },
    {
        "id": "asphalt-2-urban-gt",
        "title": "Asphalt: Urban GT 2",
        "file": "Asphalt2.jar",
        "year": 2005,
        "era": "2001-2008",
        "genre": "Arcade Street Racing",
        "genreCategory": "arcade-racing",
        "tags": ["Gameloft", "Nitro", "Supercars", "Police Chase", "Mobile Racing"],
        "coverImage": "/images/covers/asphalt-2.jpg",
        "description": "High-octane Gameloft arcade racer with licensed supercars, nitro boosts, and intense police pursuits.",
        "players": "1 Player",
        "rating": "4.8",
        "plays": "33.1k plays",
        "badge": "TOP RACER",
        "featured": True,
        "isLocal": True
    },
    {
        "id": "3d-fast-and-furious",
        "title": "3D Fast and Furious",
        "file": "3DFastAndFurious.jar",
        "year": 2006,
        "era": "2001-2008",
        "genre": "3D Street Racing",
        "genreCategory": "arcade-racing",
        "tags": ["I-play", "Drift", "Nitro", "Tuning", "Movie"],
        "coverImage": "/images/covers/fast-and-furious.jpg",
        "description": "Full 3D street drag and drift racing with vehicle customization, neon lights, and nitro acceleration.",
        "players": "1 Player",
        "rating": "4.7",
        "plays": "22.4k plays",
        "badge": "SPEED",
        "featured": True,
        "isLocal": True
    },
    {
        "id": "assassins-creed",
        "title": "Assassin's Creed",
        "file": "AssassinsCreed-240.jar",
        "year": 2007,
        "era": "2001-2008",
        "genre": "Stealth Action Platformer",
        "genreCategory": "platformer",
        "tags": ["Gameloft", "Altair", "Parkour", "Stealth", "Crusades"],
        "coverImage": "/images/covers/assassins-creed.jpg",
        "description": "Play as Altaïr in the Holy Land executing acrobatic jumps, stealth assassinations, and sword duels.",
        "players": "1 Player",
        "rating": "4.8",
        "plays": "27.6k plays",
        "badge": "STEALTH HIT",
        "featured": True,
        "isLocal": True
    },
    {
        "id": "splinter-cell",
        "title": "Splinter Cell: Pandora Tomorrow",
        "file": "SplinterCell-176.jar",
        "year": 2004,
        "era": "2001-2008",
        "genre": "Tactical Stealth",
        "genreCategory": "action-fps",
        "tags": ["Gameloft", "Sam Fisher", "Third Echelon", "Night Vision", "Stealth"],
        "coverImage": "/images/covers/splinter-cell.jpg",
        "description": "Command operative Sam Fisher through darkness using thermal goggles, silenced pistol, and pipe climbs.",
        "players": "1 Player",
        "rating": "4.7",
        "plays": "19.5k plays",
        "badge": "CLASSIC",
        "featured": False,
        "isLocal": True
    },
    {
        "id": "gangstar-2-kings-of-la",
        "title": "Gangstar 2: Kings of L.A.",
        "file": "Gangstar2-240.jar",
        "year": 2008,
        "era": "2001-2008",
        "genre": "Open World Crime",
        "genreCategory": "action-fps",
        "tags": ["Gameloft", "Open World", "GTA Style", "Crime", "Mobile"],
        "coverImage": "/images/covers/gangstar-2.jpg",
        "description": "The quintessential mobile open-world crime epic with car-jacking, gang wars, and full city driving.",
        "players": "1 Player",
        "rating": "4.8",
        "plays": "31.2k plays",
        "badge": "OPEN WORLD",
        "featured": True,
        "isLocal": True
    },
    {
        "id": "need-for-speed-hot-pursuit",
        "title": "Need for Speed: Hot Pursuit",
        "file": "NFSHPBonusEdition-240.jar",
        "year": 2008,
        "era": "2001-2008",
        "genre": "Arcade Police Racing",
        "genreCategory": "arcade-racing",
        "tags": ["EA Mobile", "Need for Speed", "Exotic Cars", "Police", "Speed"],
        "coverImage": "/images/covers/need-for-speed.jpg",
        "description": "High-velocity supercar chases down winding highways dodging police spike strips and roadblocks.",
        "players": "1 Player",
        "rating": "4.8",
        "plays": "34.0k plays",
        "badge": "RACING HIT",
        "featured": True,
        "isLocal": True
    },
    {
        "id": "castlevania-order-of-shadows",
        "title": "Castlevania: Order of Shadows",
        "file": "Castlevania3.jar",
        "year": 2007,
        "era": "2001-2008",
        "genre": "Gothic Action Platformer",
        "genreCategory": "platformer",
        "tags": ["Konami", "Belmont", "Vampire", "Whip", "Dracula"],
        "coverImage": "/images/covers/castlevania-sotn.jpg",
        "description": "Official mobile Castlevania adventure armed with the legendary whip fighting skeletons and gothic horrors.",
        "players": "1 Player",
        "rating": "4.7",
        "plays": "21.0k plays",
        "badge": "GOTHIC",
        "featured": False,
        "isLocal": True
    },
    {
        "id": "rayman-3",
        "title": "Rayman 3: Hoodlum Havoc",
        "file": "Rayman3-176.jar",
        "year": 2003,
        "era": "2001-2008",
        "genre": "Mascot Platformer",
        "genreCategory": "platformer",
        "tags": ["Gameloft", "Rayman", "Ubisoft", "Handheld", "Colorful"],
        "coverImage": "/images/covers/rayman-3.jpg",
        "description": "Vibrant side-scrolling platforming with helicopter hair, telescopic punch, and bouncy physics puzzles.",
        "players": "1 Player",
        "rating": "4.8",
        "plays": "23.4k plays",
        "badge": "PLATFORMER",
        "featured": False,
        "isLocal": True
    },
    {
        "id": "metal-slug-mobile-2",
        "title": "Metal Slug Mobile 2",
        "file": "MetalSlug2-176.jar",
        "year": 2004,
        "era": "2001-2008",
        "genre": "Run and Gun Arcade",
        "genreCategory": "action-fps",
        "tags": ["SNK", "Arcade", "Heavy Machine Gun", "Tanks", "Explosive"],
        "coverImage": "/images/covers/metal-slug.jpg",
        "description": "Authentic SNK run-and-gun mayhem with heavy machine guns, rocket launchers, and tank combat on mobile.",
        "players": "1 Player",
        "rating": "4.9",
        "plays": "35.8k plays",
        "badge": "ARCADE HIT",
        "featured": True,
        "isLocal": True
    },
    {
        "id": "worms-2006",
        "title": "Worms 2006",
        "file": "Worms2006-176.jar",
        "year": 2006,
        "era": "2001-2008",
        "genre": "Turn-Based Artillery",
        "genreCategory": "puzzle-strategy",
        "tags": ["THQ", "Team17", "Bazooka", "Holy Hand Grenade", "Comedy"],
        "coverImage": "/images/covers/worms-2006.jpg",
        "description": "Hilarious turn-based annelid warfare with bazookas, sheep bombs, and destructible terrain.",
        "players": "1-2 Players",
        "rating": "4.8",
        "plays": "28.3k plays",
        "badge": "STRATEGY",
        "featured": False,
        "isLocal": True
    },
    {
        "id": "fifa-football-2005",
        "title": "FIFA Football 2005",
        "file": "FIFA05.jar",
        "year": 2004,
        "era": "2001-2008",
        "genre": "Sports Simulation",
        "genreCategory": "arcade-racing",
        "tags": ["EA Sports", "Soccer", "World Cup", "Championship", "Football"],
        "coverImage": "https://images.unsplash.com/photo-1508098682722-e99c43a406b2?w=600&auto=format&fit=crop&q=80",
        "description": "EA Sports handheld soccer classic with official club rosters, tournament cups, and penalty shootouts.",
        "players": "1 Player",
        "rating": "4.7",
        "plays": "18.9k plays",
        "badge": "SPORTS",
        "featured": False,
        "isLocal": True
    },
    {
        "id": "real-football-2005",
        "title": "Real Football 2005",
        "file": "2005RealFootball-240.jar",
        "year": 2005,
        "era": "2001-2008",
        "genre": "Sports Simulation",
        "genreCategory": "arcade-racing",
        "tags": ["Gameloft", "Soccer", "Real Football", "Tournament", "Mobile"],
        "coverImage": "https://images.unsplash.com/photo-1579952363873-27f3bade9f55?w=600&auto=format&fit=crop&q=80",
        "description": "Gameloft iconic soccer simulation featuring responsive Nokia mobile controls and international cups.",
        "players": "1 Player",
        "rating": "4.8",
        "plays": "26.5k plays",
        "badge": "SPORTS HIT",
        "featured": False,
        "isLocal": True
    },
    {
        "id": "3d-bomberman-atomic",
        "title": "Bomberman 3D Atomic",
        "file": "3DBombermanAtomic.jar",
        "year": 2006,
        "era": "2001-2008",
        "genre": "Maze Action Puzzle",
        "genreCategory": "puzzle-strategy",
        "tags": ["Hudson", "Bombs", "Maze", "Multiplayer", "Powerups"],
        "coverImage": "/images/covers/bomberman.png",
        "description": "Drop timed bombs, blow up brick walls, and collect firepower powerups in full 3D mobile isometric view.",
        "players": "1 Player",
        "rating": "4.7",
        "plays": "20.1k plays",
        "badge": "PUZZLE",
        "featured": False,
        "isLocal": True
    },
    {
        "id": "3d-contra",
        "title": "Contra 3D Mobile",
        "file": "3DContra.jar",
        "year": 2006,
        "era": "2001-2008",
        "genre": "Side-Scrolling Action",
        "genreCategory": "action-fps",
        "tags": ["Konami", "Contra", "Spread Gun", "Aliens", "Arcade"],
        "coverImage": "/images/covers/contra-3d.jpg",
        "description": "Konami sci-fi soldier battle armed with the legendary spread gun blasting robotic alien legions.",
        "players": "1 Player",
        "rating": "4.8",
        "plays": "27.3k plays",
        "badge": "RETRO SHOOTER",
        "featured": True,
        "isLocal": True
    },
    {
        "id": "3d-bowling-extreme",
        "title": "3D Bowling Extreme",
        "file": "3DBowling.jar",
        "year": 2005,
        "era": "2001-2008",
        "genre": "Sports Arcade",
        "genreCategory": "arcade-racing",
        "tags": ["Bowling", "Strikes", "Physics", "Pins", "Arcade"],
        "coverImage": "/images/covers/3d-bowling.jpg",
        "description": "Smooth 3D lane bowling with spin meter controls, pin collision physics, and strike tournaments.",
        "players": "1-2 Players",
        "rating": "4.6",
        "plays": "15.4k plays",
        "badge": "SPORTS",
        "featured": False,
        "isLocal": True
    },
    {
        "id": "3d-air-combat",
        "title": "3D Air Combat",
        "file": "3DAirCombat.jar",
        "year": 2005,
        "era": "2001-2008",
        "genre": "Jet Dogfight Simulator",
        "genreCategory": "action-fps",
        "tags": ["Flight", "Fighter Jet", "Missiles", "Afterburner", "Dogfight"],
        "coverImage": "https://images.unsplash.com/photo-1517976487502-d7b686b2ceee?w=600&auto=format&fit=crop&q=80",
        "description": "Full 3D aerial dogfighting in modern supersonic fighter jets with missile lock-on and barrel rolls.",
        "players": "1 Player",
        "rating": "4.7",
        "plays": "18.2k plays",
        "badge": "AERIAL COMBAT",
        "featured": False,
        "isLocal": True
    },
    {
        "id": "gravity-defied-sonic-mod",
        "title": "Gravity Defied: Trial Racing",
        "file": "GravityDefied-SonicRacerMod.jar",
        "year": 2005,
        "era": "2001-2008",
        "genre": "Physics Motocross",
        "genreCategory": "arcade-racing",
        "tags": ["Codebrew", "Physics", "Vector", "Extreme Bike", "Legend"],
        "coverImage": "/images/covers/gravity-defied.jpg",
        "description": "The immortal vector physics motorbike trial game with ruthless hills, wheelies, and throttle balancing.",
        "players": "1 Player",
        "rating": "4.9",
        "plays": "41.0k plays",
        "badge": "CULT CLASSIC",
        "featured": True,
        "isLocal": True
    },
    {
        "id": "sonic-the-hedgehog-mobile",
        "title": "Sonic the Hedgehog Mobile",
        "file": "SonicAdvance-128.jar",
        "year": 2006,
        "era": "2001-2008",
        "genre": "High-Speed Platformer",
        "genreCategory": "platformer",
        "tags": ["Sega", "Sonic", "Green Hill", "Golden Rings", "Loop-de-loop"],
        "coverImage": "/images/covers/sonic-advance.jpg",
        "description": "Sega blue blur sprinting through Green Hill loops, collecting gold rings, and stomping Badniks on mobile.",
        "players": "1 Player",
        "rating": "4.8",
        "plays": "33.7k plays",
        "badge": "SPEED HERO",
        "featured": True,
        "isLocal": True
    },
    {
        "id": "007-quantum-of-solace",
        "title": "007: Quantum of Solace",
        "file": "007QuantumOfSolace.jar",
        "year": 2008,
        "era": "2001-2008",
        "genre": "Stealth Action Shooter",
        "genreCategory": "action-fps",
        "tags": ["EA Mobile", "James Bond", "MI6", "Cover Shooter", "Spy"],
        "coverImage": "/images/covers/007-solace.jpg",
        "description": "Official James Bond secret agent mission with cover shooting mechanics, tactical takedowns, and gadget hacking.",
        "players": "1 Player",
        "rating": "4.7",
        "plays": "22.8k plays",
        "badge": "SPY ACTION",
        "featured": False,
        "isLocal": True
    },
    {
        "id": "3d-tetris-mania",
        "title": "Tetris Mania Mobile",
        "file": "3DTetris.jar",
        "year": 2006,
        "era": "2001-2008",
        "genre": "Block Stacking Puzzle",
        "genreCategory": "puzzle-strategy",
        "tags": ["EA Mobile", "Tetramino", "Lines", "Marathon", "Brain"],
        "coverImage": "/images/covers/tetris-classic.png",
        "description": "Timeless Russian brick puzzle featuring quick rotations, hard drop scoring, and authentic theme music.",
        "players": "1 Player",
        "rating": "4.8",
        "plays": "30.5k plays",
        "badge": "LEGENDARY",
        "featured": False,
        "isLocal": True
    },
    {
        "id": "pac-man-mobile",
        "title": "Pac-Man Mobile Edition",
        "file": "Pacman-240.jar",
        "year": 2004,
        "era": "2001-2008",
        "genre": "Classic Arcade Maze",
        "genreCategory": "action-fps",
        "tags": ["Namco", "Dot Muncher", "Ghosts", "Power Pellet", "Retro"],
        "coverImage": "/images/covers/pacman-dos.png",
        "description": "Chomp through retro blue mazes, swallow power pellets, and turn the tables on Blinky, Pinky, Inky, and Clyde.",
        "players": "1 Player",
        "rating": "4.8",
        "plays": "28.9k plays",
        "badge": "ARCADE KING",
        "featured": False,
        "isLocal": True
    },
    {
        "id": "3d-marble-madness",
        "title": "3D Marble Madness",
        "file": "3DMarbleMadness-208.jar",
        "year": 2006,
        "era": "2001-2008",
        "genre": "Isometric Ball Physics",
        "genreCategory": "puzzle-strategy",
        "tags": ["Midway", "Marble", "Isometric", "Slopes", "Physics"],
        "coverImage": "https://images.unsplash.com/photo-1579373903781-fd5c0c30c4cd?w=600&auto=format&fit=crop&q=80",
        "description": "Navigate a smooth glass marble across perilous 3D geometric slopes and chutes against the countdown clock.",
        "players": "1 Player",
        "rating": "4.6",
        "plays": "14.2k plays",
        "badge": "PHYSICS",
        "featured": False,
        "isLocal": True
    },
    {
        "id": "3d-archery",
        "title": "3D Archery Contest",
        "file": "3DArchery.jar",
        "year": 2006,
        "era": "2001-2008",
        "genre": "Precision Target Sports",
        "genreCategory": "arcade-racing",
        "tags": ["Bow", "Arrow", "Bullseye", "Wind Physics", "Tournament"],
        "coverImage": "https://images.unsplash.com/photo-1511512578047-dfb367046420?w=600&auto=format&fit=crop&q=80",
        "description": "Aim with precision against shifting wind vectors to hit the yellow center bullseye in competitive archery.",
        "players": "1-2 Players",
        "rating": "4.6",
        "plays": "12.8k plays",
        "badge": "PRECISION",
        "featured": False,
        "isLocal": True
    }
]

# Additional curated games served via Hugging Face CloudFront CDN
cdn_games = [
    {
        "id": "09formula-extreme",
        "title": "09 Formula Extreme",
        "file": "09FormulaExtreme.jar",
        "year": 2009,
        "era": "2001-2008",
        "genre": "Open-Wheel Formula Racing",
        "genreCategory": "arcade-racing",
        "tags": ["F1", "Circuit", "Championship", "Grand Prix", "Speed"],
        "coverImage": "https://images.unsplash.com/photo-1568605117036-5fe5e7bab0b7?w=600&auto=format&fit=crop&q=80",
        "description": "High-speed open-wheel formula championship with authentic pit-stops, slipstream overtakes, and tyre wear.",
        "players": "1 Player",
        "rating": "4.7",
        "plays": "16.1k plays",
        "badge": "SPEED",
        "featured": False,
        "isLocal": False
    },
    {
        "id": "2fast2furious",
        "title": "2 Fast 2 Furious",
        "file": "2Fast2Furious-176.jar",
        "year": 2004,
        "era": "2001-2008",
        "genre": "Street Drag Racing",
        "genreCategory": "arcade-racing",
        "tags": ["I-play", "Nitro", "Miami", "Tuning", "Movie"],
        "coverImage": "https://images.unsplash.com/photo-1552519507-da3b142c6e3d?w=600&auto=format&fit=crop&q=80",
        "description": "Miami street racer with nitrous oxide injection, neon lighting, and high-stakes point-to-point races.",
        "players": "1 Player",
        "rating": "4.7",
        "plays": "19.8k plays",
        "badge": "DRAG RACE",
        "featured": False,
        "isLocal": False
    },
    {
        "id": "4x4-extreme-rally-3d",
        "title": "4x4 Extreme Rally 3D",
        "file": "4x4ExtremeRally3D.jar",
        "year": 2006,
        "era": "2001-2008",
        "genre": "Off-Road Rally Racing",
        "genreCategory": "arcade-racing",
        "tags": ["Offroad", "Mud", "4x4", "Championship", "Dirt"],
        "coverImage": "https://images.unsplash.com/photo-1533473359331-0135ef1b58bf?w=600&auto=format&fit=crop&q=80",
        "description": "Tear through muddy trails, snowy mountain ridges, and desert dunes in powerful four-wheel-drive trucks.",
        "players": "1 Player",
        "rating": "4.7",
        "plays": "17.4k plays",
        "badge": "OFF-ROAD",
        "featured": False,
        "isLocal": False
    },
    {
        "id": "3d-planet-riders",
        "title": "3D Planet Riders",
        "file": "3DPlanetRiders.jar",
        "year": 2006,
        "era": "2001-2008",
        "genre": "Sci-Fi Hover Racing",
        "genreCategory": "arcade-racing",
        "tags": ["F-Zero Style", "Hover", "Futuristic", "Sci-Fi", "Boost"],
        "coverImage": "https://images.unsplash.com/photo-1518709268805-4e9042af9f23?w=600&auto=format&fit=crop&q=80",
        "description": "Anti-gravity hovercraft racing through glowing neon planetary tracks at breakneck supersonic speeds.",
        "players": "1 Player",
        "rating": "4.6",
        "plays": "13.9k plays",
        "badge": "SCI-FI",
        "featured": False,
        "isLocal": False
    },
    {
        "id": "3d-super-pinball",
        "title": "3D Super Pinball Timeshock",
        "file": "3DSuperPinballTimeshock.jar",
        "year": 2005,
        "era": "2001-2008",
        "genre": "Arcade Pinball Simulation",
        "genreCategory": "arcade-racing",
        "tags": ["Pinball", "Flipper", "High Score", "Arcade", "Physics"],
        "coverImage": "https://images.unsplash.com/photo-1550745165-9bc0b252726f?w=600&auto=format&fit=crop&q=80",
        "description": "Authentic flipper mechanics, multi-ball frenzy, bumper ramps, and jackpot combos on mobile.",
        "players": "1-2 Players",
        "rating": "4.6",
        "plays": "11.5k plays",
        "badge": "PINBALL",
        "featured": False,
        "isLocal": False
    },
    {
        "id": "1eyed-monster",
        "title": "1-Eyed Monster",
        "file": "1EyedMonster.jar",
        "year": 2005,
        "era": "2001-2008",
        "genre": "Arcade Action",
        "genreCategory": "action-fps",
        "tags": ["Monster", "Alien", "Handheld", "Arcade", "Retro"],
        "coverImage": "https://images.unsplash.com/photo-1538481199705-c710c4e965fc?w=600&auto=format&fit=crop&q=80",
        "description": "Whimsical arcade monster brawler packed with wacky powerups, jumping challenges, and boss battles.",
        "players": "1 Player",
        "rating": "4.5",
        "plays": "9.2k plays",
        "badge": "ARCADE",
        "featured": False,
        "isLocal": False
    },
    {
        "id": "1million-robots",
        "title": "1 Million Robots",
        "file": "1MillionRobots.jar",
        "year": 2007,
        "era": "2001-2008",
        "genre": "Sci-Fi Top-Down Shooter",
        "genreCategory": "action-fps",
        "tags": ["Robots", "Lasers", "Survival", "Sci-Fi", "Shooter"],
        "coverImage": "https://images.unsplash.com/photo-1511512578047-dfb367046420?w=600&auto=format&fit=crop&q=80",
        "description": "Fend off relentless robotic swarms using plasma blasters, laser turrets, and EMP smart bombs.",
        "players": "1 Player",
        "rating": "4.6",
        "plays": "12.4k plays",
        "badge": "ROBOTS",
        "featured": False,
        "isLocal": False
    },
    {
        "id": "7wonders",
        "title": "7 Wonders of the Ancient World",
        "file": "7Wonders-128.jar",
        "year": 2006,
        "era": "2001-2008",
        "genre": "Match-3 Puzzle",
        "genreCategory": "puzzle-strategy",
        "tags": ["Match-3", "Pyramids", "Ancient", "Gems", "Puzzle"],
        "coverImage": "https://images.unsplash.com/photo-1579373903781-fd5c0c30c4cd?w=600&auto=format&fit=crop&q=80",
        "description": "Swap mystical runes to supply building keystones and construct the Great Pyramids and Colossus of Rhodes.",
        "players": "1 Player",
        "rating": "4.8",
        "plays": "24.1k plays",
        "badge": "PUZZLE HIT",
        "featured": False,
        "isLocal": False
    }
]

HF_BASE_URL = "https://huggingface.co/datasets/M5-Dev/j2me-vault/resolve/main/Games/"
os.makedirs("public/games/java", exist_ok=True)

def is_valid_jar(file_path):
    try:
        with zipfile.ZipFile(file_path, 'r') as zf:
            return len(zf.namelist()) > 0
    except Exception:
        return False

def download_flagship(g):
    file_name = g["file"]
    local_path = os.path.join("public/games/java", file_name.lower())
    url = HF_BASE_URL + urllib.parse.quote(file_name)

    # Check if already present and valid
    if os.path.exists(local_path) and is_valid_jar(local_path):
        size_kb = f"{round(os.path.getsize(local_path) / 1024)} KB"
        return g["id"], f"/games/java/{file_name.lower()}", size_kb, True

    try:
        req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)"})
        with urllib.request.urlopen(req, timeout=15) as resp:
            data = resp.read()
            if len(data) > 1000 and data.startswith(b"PK"):
                with open(local_path, "wb") as out:
                    out.write(data)
                if is_valid_jar(local_path):
                    size_kb = f"{round(len(data) / 1024)} KB"
                    print(f"Downloaded {file_name} ({size_kb}) successfully.")
                    return g["id"], f"/games/java/{file_name.lower()}", size_kb, True
                else:
                    os.remove(local_path)
    except Exception as e:
        print(f"Error downloading {file_name} from Hugging Face: {e}")

    # Fallback to direct HF CDN URL if download fails
    return g["id"], url, "200 KB", False

print(f"Setting up {len(flagship_games)} flagship local games from Hugging Face...")
download_results = {}
with ThreadPoolExecutor(max_workers=6) as executor:
    futures = {executor.submit(download_flagship, g): g for g in flagship_games}
    for f in as_completed(futures):
        gid, rom_url, size_str, success = f.result()
        download_results[gid] = (rom_url, size_str, success)

final_catalog = []

for g in flagship_games:
    gid = g["id"]
    rom_url, size_str, success = download_results.get(gid, (HF_BASE_URL + g["file"], "200 KB", False))
    entry = {
        "id": g["id"],
        "title": g["title"],
        "system": "java",
        "systemName": "Java (J2ME)",
        "year": g["year"],
        "era": g["era"],
        "genre": g["genre"],
        "genreCategory": g["genreCategory"],
        "tags": g["tags"],
        "coverImage": g["coverImage"],
        "description": g["description"],
        "players": g["players"],
        "rating": g["rating"],
        "plays": g["plays"],
        "badge": g["badge"],
        "featured": g["featured"],
        "romUrl": rom_url,
        "executable": "",
        "size": size_str
    }
    final_catalog.append(entry)

for g in cdn_games:
    url = HF_BASE_URL + urllib.parse.quote(g["file"])
    entry = {
        "id": g["id"],
        "title": g["title"],
        "system": "java",
        "systemName": "Java (J2ME)",
        "year": g["year"],
        "era": g["era"],
        "genre": g["genre"],
        "genreCategory": g["genreCategory"],
        "tags": g["tags"],
        "coverImage": g["coverImage"],
        "description": g["description"],
        "players": g["players"],
        "rating": g["rating"],
        "plays": g["plays"],
        "badge": g["badge"],
        "featured": g["featured"],
        "romUrl": url,
        "executable": "",
        "size": "250 KB"
    }
    final_catalog.append(entry)

print(f"Total curated Java games: {len(final_catalog)}")

# Write to src/data/java.json and public/data/java.json
with open("src/data/java.json", "w") as f:
    json.dump(final_catalog, f, indent=2)

with open("public/data/java.json", "w") as f:
    json.dump(final_catalog, f, indent=2)

# Sync all systems
with open("src/data/dos.json") as f: dos = json.load(f)
with open("src/data/ps1.json") as f: ps1 = json.load(f)
with open("src/data/win95.json") as f: win95 = json.load(f)
with open("src/data/winxp.json") as f: winxp = json.load(f)

all_games = dos + ps1 + final_catalog + win95 + winxp
with open("public/data/games.json", "w") as f:
    json.dump(all_games, f, indent=2)

print(f"Successfully generated public/data/games.json with {len(all_games)} games across all systems.")
