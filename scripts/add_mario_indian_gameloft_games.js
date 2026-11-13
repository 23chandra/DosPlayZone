// scripts/add_mario_indian_gameloft_games.js
import fs from 'fs';
import path from 'path';
import sharp from 'sharp';

const JAVA_JSON_PATH = './src/data/java.json';
const PUBLIC_JAVA_JSON_PATH = './public/data/java.json';
const GAMES_JSON_PATH = './src/data/games.json';
const PUBLIC_GAMES_JSON_PATH = './public/data/games.json';
const COVERS_DIR = './public/images/covers/java';
const USER_AGENT = 'DosPlayZone/2.0 (retro@dosplayzone.org)';

fs.mkdirSync(COVERS_DIR, { recursive: true });

const NEW_GAMES_METADATA = [
  // --- SUPER MARIO J2ME COLLECTION ---
  {
    id: "super-mario-bros-deluxe-j2me",
    title: "Super Mario Bros Deluxe",
    system: "java",
    systemName: "Java (J2ME)",
    year: 1999,
    era: "1995-1998",
    genre: "Classic Platformer",
    genreCategory: "platformer",
    tags: ["Super Mario", "Nintendo", "J2ME Port", "Mushroom Kingdom", "Retro"],
    coverImage: "/images/covers/java/super-mario-bros-deluxe-j2me.jpg",
    description: "The classic Nintendo Mushroom Kingdom adventure faithfully adapted for J2ME mobile phones with Bowser battles and hidden warp pipes.",
    players: "1 Player",
    rating: "4.9",
    plays: "49.5k plays",
    badge: "MARIO HIT",
    featured: true,
    romUrl: "/games/java/SuperMarioBrosDeluxe.jar",
    executable: "",
    wikiTarget: "Page:Super_Mario_Bros._Deluxe"
  },
  {
    id: "super-mario-the-lost-levels-j2me",
    title: "Super Mario: The Lost Levels",
    system: "java",
    systemName: "Java (J2ME)",
    year: 1986,
    era: "1995-1998",
    genre: "Hardcore Platformer",
    genreCategory: "platformer",
    tags: ["Super Mario", "The Lost Levels", "Hardcore", "Nintendo", "J2ME"],
    coverImage: "/images/covers/java/super-mario-the-lost-levels-j2me.jpg",
    description: "The notoriously unforgiving Japanese Super Mario Bros. 2 sequel on Java, packed with poison mushrooms, wind storms, and precision jumps.",
    players: "1 Player",
    rating: "4.8",
    plays: "36.2k plays",
    badge: "HARDCORE",
    featured: false,
    romUrl: "/games/java/SuperMarioTheLostLevels.jar",
    executable: "",
    wikiTarget: "Page:Super_Mario_Bros.:_The_Lost_Levels"
  },
  {
    id: "super-mario-bros-3in1-j2me",
    title: "Super Mario Bros 3-in-1",
    system: "java",
    systemName: "Java (J2ME)",
    year: 2004,
    era: "2001-2008",
    genre: "Platformer Compilation",
    genreCategory: "platformer",
    tags: ["Super Mario", "3-in-1", "Nintendo", "Compilation", "J2ME"],
    coverImage: "/images/covers/java/super-mario-bros-3in1-j2me.jpg",
    description: "A triple-pack of Super Mario platforming action packed into a single J2ME title featuring custom stages and retro sound effects.",
    players: "1 Player",
    rating: "4.7",
    plays: "28.4k plays",
    badge: "3-IN-1",
    featured: false,
    romUrl: "/games/java/SuperMarioBros3in1.jar",
    executable: "",
    wikiTarget: "Page:Super_Mario_Bros."
  },
  {
    id: "mario-kart-mobile-j2me",
    title: "Mario Kart Mobile",
    system: "java",
    systemName: "Java (J2ME)",
    year: 2005,
    era: "2001-2008",
    genre: "Kart Racing",
    genreCategory: "arcade-racing",
    tags: ["Mario Kart", "Racing", "Go-Kart", "Nintendo", "Power-ups"],
    coverImage: "/images/covers/java/mario-kart-mobile-j2me.jpg",
    description: "Race as Mario, Luigi, Peach, and Toad throwing red shells and banana peels across Grand Prix circuits built for mobile keypads.",
    players: "1 Player",
    rating: "4.9",
    plays: "44.1k plays",
    badge: "RACER",
    featured: true,
    romUrl: "/games/java/MarioKartMobile.jar",
    executable: "",
    wikiTarget: "Page:Super_Mario_Kart"
  },
  {
    id: "super-mario-forever-2-j2me",
    title: "Super Mario Forever 2",
    system: "java",
    systemName: "Java (J2ME)",
    year: 2006,
    era: "2001-2008",
    genre: "Fan Platformer",
    genreCategory: "platformer",
    tags: ["Super Mario", "Mario Forever", "Buziol", "Platformer", "Fan Game"],
    coverImage: "/images/covers/java/super-mario-forever-2-j2me.jpg",
    description: "The fan-favorite PC remake reimagined for J2ME mobile devices with lavish graphics, new power-ups, and giant castles.",
    players: "1 Player",
    rating: "4.7",
    plays: "31.9k plays",
    badge: "FAN HIT",
    featured: false,
    romUrl: "/games/java/SuperMarioForever2.jar",
    executable: "",
    wikiTarget: "Page:Super_Mario_World"
  },
  {
    id: "super-mario-55-j2me",
    title: "Super Mario 55",
    system: "java",
    systemName: "Java (J2ME)",
    year: 2005,
    era: "2001-2008",
    genre: "Classic Platformer",
    genreCategory: "platformer",
    tags: ["Mario", "Classic", "J2ME", "Nokia", "8-Bit"],
    coverImage: "/images/covers/java/super-mario-55-j2me.jpg",
    description: "A beloved retro keypad edition of Mario featuring classic coin collection, Goomba stomping, and flagpole slides.",
    players: "1 Player",
    rating: "4.6",
    plays: "19.3k plays",
    badge: "CLASSIC",
    featured: false,
    romUrl: "/games/java/SuperMario55.jar",
    executable: "",
    wikiTarget: "Page:Mario_Bros."
  },
  {
    id: "super-mario-maze-j2me",
    title: "Super Mario Maze",
    system: "java",
    systemName: "Java (J2ME)",
    year: 2007,
    era: "2001-2008",
    genre: "Maze Puzzle",
    genreCategory: "puzzle-strategy",
    tags: ["Mario", "Maze", "Puzzle", "Nintendo", "Brain Teaser"],
    coverImage: "/images/covers/java/super-mario-maze-j2me.jpg",
    description: "Navigate Mario through tricky labyrinth dungeons filled with locked doors, moving Koopa shells, and time limits.",
    players: "1 Player",
    rating: "4.5",
    plays: "16.8k plays",
    badge: "PUZZLE",
    featured: false,
    romUrl: "/games/java/SuperMarioMaze.jar",
    executable: "",
    wikiTarget: "Page:Mario_is_Missing!"
  },
  {
    id: "super-mario-planet-j2me",
    title: "Super Mario Planet",
    system: "java",
    systemName: "Java (J2ME)",
    year: 2008,
    era: "2001-2008",
    genre: "Adventure Platformer",
    genreCategory: "platformer",
    tags: ["Mario", "Planet", "Cosmic", "Space", "Adventure"],
    coverImage: "/images/covers/java/super-mario-planet-j2me.jpg",
    description: "Travel across planetary stages with spherical gravity mechanics inspired by Super Mario Galaxy in this unique J2ME title.",
    players: "1 Player",
    rating: "4.6",
    plays: "22.7k plays",
    badge: "SPACE HIT",
    featured: false,
    romUrl: "/games/java/SuperMarioPlanet.jar",
    executable: "",
    wikiTarget: "Page:Super_Mario_Galaxy"
  },
  {
    id: "super-angry-mario-j2me",
    title: "Super Angry Mario",
    system: "java",
    systemName: "Java (J2ME)",
    year: 2011,
    era: "2009-2012",
    genre: "Arcade Action",
    genreCategory: "platformer",
    tags: ["Mario", "Angry", "Arcade", "Action", "J2ME"],
    coverImage: "/images/covers/java/super-angry-mario-j2me.jpg",
    description: "An action-packed mashup where an enraged Mario tears through Bowser's castles with super-speed punches and fire explosions.",
    players: "1 Player",
    rating: "4.5",
    plays: "18.2k plays",
    badge: "ACTION",
    featured: false,
    romUrl: "/games/java/SuperAngryMario.jar",
    executable: "",
    wikiTarget: "Page:Super_Mario"
  },

  // --- INDIAN, BOLLYWOOD & CRICKET COLLECTION ---
  {
    id: "sachins-gully-cricket",
    title: "Sachin's Gully Cricket",
    system: "java",
    systemName: "Java (J2ME)",
    year: 2008,
    era: "2001-2008",
    genre: "Street Sports",
    genreCategory: "action-adventure",
    tags: ["Cricket", "Sachin Tendulkar", "Gully Cricket", "India", "Desi", "Street Cricket"],
    coverImage: "/images/covers/java/sachins-gully-cricket.jpg",
    description: "Play authentic Indian street cricket with the Master Blaster! Smash sixes over terraces, dodge street obstacles, and play gully rules.",
    players: "1 Player",
    rating: "4.9",
    plays: "46.3k plays",
    badge: "DESI HIT",
    featured: true,
    romUrl: "/games/java/SachinsGullyCricket.jar",
    executable: "",
    wikiTarget: "Page:Sachin_Tendulkar"
  },
  {
    id: "master-blaster-sachin",
    title: "Master Blaster Sachin",
    system: "java",
    systemName: "Java (J2ME)",
    year: 2006,
    era: "2001-2008",
    genre: "Cricket Simulation",
    genreCategory: "action-adventure",
    tags: ["Sachin Tendulkar", "Cricket", "Master Blaster", "India", "Century", "Sports"],
    coverImage: "/images/covers/java/master-blaster-sachin.jpg",
    description: "Step onto international pitches as Sachin Tendulkar and master cover drives, straight drives, and lofted boundaries to reach 100 centuries.",
    players: "1 Player",
    rating: "4.8",
    plays: "39.1k plays",
    badge: "LEGEND",
    featured: false,
    romUrl: "/games/java/MasterBlasterSachin.jar",
    executable: "",
    wikiTarget: "Page:Sachin_Tendulkar"
  },
  {
    id: "keeping-4-sachin",
    title: "Keeping 4 Sachin",
    system: "java",
    systemName: "Java (J2ME)",
    year: 2007,
    era: "2001-2008",
    genre: "Cricket Reflex",
    genreCategory: "action-adventure",
    tags: ["Cricket", "Wicketkeeping", "Sachin Tendulkar", "Reflex", "India"],
    coverImage: "/images/covers/java/keeping-4-sachin.jpg",
    description: "Don the wicketkeeping gloves behind the stumps to pull off lightning stumping, diving catches, and run-outs supporting Team India.",
    players: "1 Player",
    rating: "4.6",
    plays: "21.4k plays",
    badge: "REFLEX",
    featured: false,
    romUrl: "/games/java/Keeping4Sachin.jar",
    executable: "",
    wikiTarget: "Page:Sachin_Tendulkar"
  },
  {
    id: "sachins-test-challenge",
    title: "Sachin's Test",
    system: "java",
    systemName: "Java (J2ME)",
    year: 2007,
    era: "2001-2008",
    genre: "Test Cricket",
    genreCategory: "action-adventure",
    tags: ["Cricket", "Test Match", "Sachin Tendulkar", "BCCI", "India"],
    coverImage: "/images/covers/java/sachins-test-challenge.jpg",
    description: "Experience the grit and strategic fielding placements of classic 5-day Test Cricket with Sachin Tendulkar at the crease.",
    players: "1 Player",
    rating: "4.7",
    plays: "25.8k plays",
    badge: "TEST CRICKET",
    featured: false,
    romUrl: "/games/java/SachinsTest.jar",
    executable: "",
    wikiTarget: "Page:Sachin_Tendulkar"
  },
  {
    id: "indias-world-cup-2007",
    title: "India's World Cup 2007",
    system: "java",
    systemName: "Java (J2ME)",
    year: 2007,
    era: "2001-2008",
    genre: "Tournament Cricket",
    genreCategory: "action-adventure",
    tags: ["Cricket", "World Cup", "Team India", "ICC", "T20", "Champions"],
    coverImage: "/images/covers/java/indias-world-cup-2007.jpg",
    description: "Lead the Men in Blue through the historic 2007 tournament with MS Dhoni, Yuvraj Singh's sixes, and nail-biting final overs.",
    players: "1 Player",
    rating: "4.9",
    plays: "41.7k plays",
    badge: "CHAMPIONS",
    featured: true,
    romUrl: "/games/java/IndiasWorldCup2007.jar",
    executable: "",
    wikiTarget: "Page:2007_ICC_World_Twenty20"
  },
  {
    id: "pepsi-t20-cricket-2012",
    title: "Pepsi T20 Cricket 2012",
    system: "java",
    systemName: "Java (J2ME)",
    year: 2012,
    era: "2009-2012",
    genre: "T20 Cricket",
    genreCategory: "action-adventure",
    tags: ["T20 Cricket", "Pepsi", "Sixes", "Powerplay", "India", "IPL Style"],
    coverImage: "/images/covers/java/pepsi-t20-cricket-2012.jpg",
    description: "Fast-paced T20 cricket with maximum six-hitting mechanics, super overs, high-energy cheerleaders, and electric night-match lighting.",
    players: "1 Player",
    rating: "4.8",
    plays: "38.2k plays",
    badge: "T20 FEVER",
    featured: true,
    romUrl: "/games/java/PepsiT20Cricket2012.jar",
    executable: "",
    wikiTarget: "Page:2012_ICC_World_Twenty20"
  },
  {
    id: "cricket-fever-j2me",
    title: "Cricket Fever",
    system: "java",
    systemName: "Java (J2ME)",
    year: 2008,
    era: "2001-2008",
    genre: "Arcade Cricket",
    genreCategory: "action-adventure",
    tags: ["Cricket", "Mobile Cricket", "Batting", "Bowling", "India"],
    coverImage: "/images/covers/java/cricket-fever-j2me.jpg",
    description: "Hit towering boundaries and bowl deadly yorkers in this quintessential mobile cricket classic loved by millions of Nokia users.",
    players: "1 Player",
    rating: "4.7",
    plays: "29.6k plays",
    badge: "POPULAR",
    featured: false,
    romUrl: "/games/java/CricketFever.jar",
    executable: "",
    wikiTarget: "Page:Cricket"
  },
  {
    id: "cricket-one-day",
    title: "Cricket 1-Day International",
    system: "java",
    systemName: "Java (J2ME)",
    year: 2006,
    era: "2001-2008",
    genre: "ODI Cricket",
    genreCategory: "action-adventure",
    tags: ["Cricket", "ODI", "50 Overs", "India", "International"],
    coverImage: "/images/covers/java/cricket-one-day.jpg",
    description: "Engage in full 50-over ODI tactical matches featuring pitch degradation, weather conditions, and batting partnerships.",
    players: "1 Player",
    rating: "4.6",
    plays: "20.1k plays",
    badge: "ODI",
    featured: false,
    romUrl: "/games/java/Cricket1Day.jar",
    executable: "",
    wikiTarget: "Page:One_Day_International"
  },
  {
    id: "bookie-cricket",
    title: "Bookie Cricket",
    system: "java",
    systemName: "Java (J2ME)",
    year: 2007,
    era: "2001-2008",
    genre: "Cricket Strategy",
    genreCategory: "puzzle-strategy",
    tags: ["Cricket", "Odds", "Management", "Strategy", "India"],
    coverImage: "/images/covers/java/bookie-cricket.jpg",
    description: "Manage cricket team odds, match outcomes, and stadium sponsorships in this distinctive strategic mobile title.",
    players: "1 Player",
    rating: "4.5",
    plays: "15.4k plays",
    badge: "STRATEGY",
    featured: false,
    romUrl: "/games/java/BookieCricket.jar",
    executable: "",
    wikiTarget: "Page:Cricket"
  },
  {
    id: "caveman-cricket",
    title: "Caveman Cricket",
    system: "java",
    systemName: "Java (J2ME)",
    year: 2005,
    era: "2001-2008",
    genre: "Arcade Comedy",
    genreCategory: "action-adventure",
    tags: ["Cricket", "Caveman", "Prehistoric", "Comedy", "Arcade"],
    coverImage: "/images/covers/java/caveman-cricket.jpg",
    description: "A hilarious Stone Age twist on cricket where wooden clubs hit boulder balls while dodging dinosaurs and pterodactyls.",
    players: "1 Player",
    rating: "4.5",
    plays: "17.0k plays",
    badge: "COMEDY",
    featured: false,
    romUrl: "/games/java/CavemanCricket.jar",
    executable: "",
    wikiTarget: "Page:Cricket"
  },
  {
    id: "krrish-cricket-challenge",
    title: "Krrish Cricket Challenge",
    system: "java",
    systemName: "Java (J2ME)",
    year: 2006,
    era: "2001-2008",
    genre: "Bollywood Superhero Sports",
    genreCategory: "action-adventure",
    tags: ["Krrish", "Hrithik Roshan", "Cricket", "Superhero", "Bollywood", "Superpowers"],
    coverImage: "/images/covers/java/krrish-cricket-challenge.jpg",
    description: "Combine Bollywood superhero powers with cricket! Play as Krrish leaping ten feet into the air to pull off superhuman catches and hits.",
    players: "1 Player",
    rating: "4.8",
    plays: "34.5k plays",
    badge: "SUPERHERO",
    featured: true,
    romUrl: "/games/java/KrrishCricketChallenge.jar",
    executable: "",
    wikiTarget: "Page:Krrish_(franchise)"
  },
  {
    id: "dhoom-3-the-game",
    title: "Dhoom:3 Mobile Game",
    system: "java",
    systemName: "Java (J2ME)",
    year: 2013,
    era: "2009-2012",
    genre: "Bollywood High-Speed Chase",
    genreCategory: "arcade-racing",
    tags: ["Dhoom 3", "Aamir Khan", "Superbike", "Chicago", "Bollywood", "Police Chase"],
    coverImage: "/images/covers/java/dhoom-3-the-game.jpg",
    description: "The official Yash Raj Films action game! Ride the super-powered BMW bike through the streets of Chicago, escaping police helicopters.",
    players: "1 Player",
    rating: "4.9",
    plays: "47.2k plays",
    badge: "BLOCKBUSTER",
    featured: true,
    romUrl: "/games/java/Dhoom3.jar",
    executable: "",
    wikiTarget: "Page:Dhoom_3"
  },
  {
    id: "dhoom-3-jet-speed",
    title: "Dhoom:3 Jet Speed",
    system: "java",
    systemName: "Java (J2ME)",
    year: 2013,
    era: "2009-2012",
    genre: "Watercraft Racing",
    genreCategory: "arcade-racing",
    tags: ["Dhoom 3", "Jetski", "River Chase", "Bollywood", "Nitro"],
    coverImage: "/images/covers/java/dhoom-3-jet-speed.jpg",
    description: "High-octane watercraft racing on the Chicago River inspired by Dhoom 3! Dodge barricades, hit ramps, and trigger nitro boosts.",
    players: "1 Player",
    rating: "4.7",
    plays: "32.1k plays",
    badge: "JET ACTION",
    featured: false,
    romUrl: "/games/java/Dhoom3JetSpeed.jar",
    executable: "",
    wikiTarget: "Page:Dhoom_3"
  },
  {
    id: "ghajini-the-game",
    title: "Ghajini - The Game",
    system: "java",
    systemName: "Java (J2ME)",
    year: 2008,
    era: "2001-2008",
    genre: "Action Beat-'Em-Up",
    genreCategory: "action-adventure",
    tags: ["Ghajini", "Aamir Khan", "Bollywood", "Action", "Revenge", "Thriller"],
    coverImage: "/images/covers/java/ghajini-the-game.jpg",
    description: "Play as Sanjay Singhania on his quest for vengeance. Unleash brutal martial arts combos and solve polaroid photo memory clues.",
    players: "1 Player",
    rating: "4.8",
    plays: "43.9k plays",
    badge: "ACTION HIT",
    featured: true,
    romUrl: "/games/java/Ghajini.jar",
    executable: "",
    wikiTarget: "Page:Ghajini_(2008_film)"
  },
  {
    id: "ghajini-ultimate-workout",
    title: "Ghajini Ultimate Workout",
    system: "java",
    systemName: "Java (J2ME)",
    year: 2008,
    era: "2001-2008",
    genre: "Fitness Mini-Games",
    genreCategory: "action-adventure",
    tags: ["Ghajini", "Workout", "Gym", "Aamir Khan", "Fitness"],
    coverImage: "/images/covers/java/ghajini-ultimate-workout.jpg",
    description: "Train Sanjay Singhania to build his 8-pack abs through rhythm-based gym mini-games, dumbbell curls, and stamina challenges.",
    players: "1 Player",
    rating: "4.5",
    plays: "21.0k plays",
    badge: "FITNESS",
    featured: false,
    romUrl: "/games/java/GhajiniUltimateWorkout.jar",
    executable: "",
    wikiTarget: "Page:Ghajini_(2008_film)"
  },
  {
    id: "sholay-ramgarh-express",
    title: "Sholay: Ramgarh Express",
    system: "java",
    systemName: "Java (J2ME)",
    year: 2007,
    era: "2001-2008",
    genre: "Bollywood Western Action",
    genreCategory: "action-adventure",
    tags: ["Sholay", "Amitabh Bachchan", "Gabbar Singh", "Bollywood", "Classic", "Jai Veeru"],
    coverImage: "/images/covers/java/sholay-ramgarh-express.jpg",
    description: "The timeless Hindi cinema masterpiece in your pocket! Defend the Ramgarh Express train alongside Jai and Veeru against Gabbar Singh's dacoits.",
    players: "1 Player",
    rating: "4.9",
    plays: "37.8k plays",
    badge: "CLASSIC BOLLYWOOD",
    featured: true,
    romUrl: "/games/java/SholayRamgarhExpress.jar",
    executable: "",
    wikiTarget: "Page:Sholay"
  },
  {
    id: "king-of-bollywood",
    title: "King of Bollywood",
    system: "java",
    systemName: "Java (J2ME)",
    year: 2008,
    era: "2001-2008",
    genre: "Trivia & Tycoon",
    genreCategory: "puzzle-strategy",
    tags: ["Bollywood", "Cinema", "Trivia", "Stars", "Tycoon", "Hindi Movies"],
    coverImage: "/images/covers/java/king-of-bollywood.jpg",
    description: "Produce Bollywood blockbusters, cast superstar actors, answer iconic cinema trivia, and become the supreme King of Bollywood.",
    players: "1 Player",
    rating: "4.6",
    plays: "23.5k plays",
    badge: "TYCOON",
    featured: false,
    romUrl: "/games/java/KingOfBollywood.jar",
    executable: "",
    wikiTarget: "Page:Hindi_cinema"
  },

  // --- GAMELOFT TITANS COLLECTION ---
  {
    id: "castle-of-magic-j2me",
    title: "Castle of Magic",
    system: "java",
    systemName: "Java (J2ME)",
    year: 2008,
    era: "2001-2008",
    genre: "Fantasy Platformer",
    genreCategory: "platformer",
    tags: ["Gameloft", "Castle of Magic", "Platformer", "Magic", "Spells", "Masterpiece"],
    coverImage: "/images/covers/java/castle-of-magic-j2me.jpg",
    description: "Gameloft's crown jewel 2D platformer! Transform into a swordfish, snowman, and eagle across 5 enchanting elemental worlds to rescue Jenny.",
    players: "1 Player",
    rating: "5.0",
    plays: "52.3k plays",
    badge: "GAMELOFT MASTERPIECE",
    featured: true,
    romUrl: "/games/java/CastleOfMagic.jar",
    executable: "",
    wikiTarget: "Page:Castle_of_Magic"
  },
  {
    id: "assassins-creed-brotherhood-j2me",
    title: "Assassin's Creed: Brotherhood",
    system: "java",
    systemName: "Java (J2ME)",
    year: 2010,
    era: "2009-2012",
    genre: "Stealth Action",
    genreCategory: "action-adventure",
    tags: ["Gameloft", "Assassin's Creed", "Ezio Auditore", "Rome", "Stealth"],
    coverImage: "/images/covers/java/assassins-creed-brotherhood-j2me.jpg",
    description: "Join Master Assassin Ezio Auditore in Rome to command the Brotherhood, perform rooftop leaps of faith, and bring down Cesare Borgia.",
    players: "1 Player",
    rating: "4.9",
    plays: "45.0k plays",
    badge: "BROTHERHOOD",
    featured: true,
    romUrl: "/games/java/AssassinsCreedBrotherhood.jar",
    executable: "",
    wikiTarget: "Page:Assassin%27s_Creed:_Brotherhood"
  },
  {
    id: "assassins-creed-revelations-j2me",
    title: "Assassin's Creed: Revelations",
    system: "java",
    systemName: "Java (J2ME)",
    year: 2011,
    era: "2009-2012",
    genre: "Stealth Action",
    genreCategory: "action-adventure",
    tags: ["Gameloft", "Assassin's Creed", "Constantinople", "Hookblade", "Ezio"],
    coverImage: "/images/covers/java/assassins-creed-revelations-j2me.jpg",
    description: "Walk in the footsteps of Altaïr and Ezio across Constantinople with the all-new hookblade, zipline assassinations, and tactical bomb crafting.",
    players: "1 Player",
    rating: "4.8",
    plays: "39.8k plays",
    badge: "REVELATIONS",
    featured: false,
    romUrl: "/games/java/AssassinsCreedRevelations.jar",
    executable: "",
    wikiTarget: "Page:Assassin%27s_Creed:_Revelations"
  },
  {
    id: "assassins-creed-3-j2me",
    title: "Assassin's Creed III",
    system: "java",
    systemName: "Java (J2ME)",
    year: 2012,
    era: "2009-2012",
    genre: "Stealth Action",
    genreCategory: "action-adventure",
    tags: ["Gameloft", "Assassin's Creed", "Connor Kenway", "Revolution", "Tomahawk"],
    coverImage: "/images/covers/java/assassins-creed-3-j2me.jpg",
    description: "Fight for American independence as the lethal Native American assassin Connor, wielding tomahawks and bows through snowstorms and battlefields.",
    players: "1 Player",
    rating: "4.8",
    plays: "41.2k plays",
    badge: "AC3",
    featured: false,
    romUrl: "/games/java/AssassinsCreed3.jar",
    executable: "",
    wikiTarget: "Page:Assassin%27s_Creed_III"
  },
  {
    id: "modern-combat-4-zero-hour-j2me",
    title: "Modern Combat 4: Zero Hour",
    system: "java",
    systemName: "Java (J2ME)",
    year: 2012,
    era: "2009-2012",
    genre: "Military Action FPS",
    genreCategory: "action-fps",
    tags: ["Gameloft", "Modern Combat", "Military FPS", "Special Ops", "Shooter"],
    coverImage: "/images/covers/java/modern-combat-4-zero-hour-j2me.jpg",
    description: "The peak of mobile military shooters. Experience an intense global conflict across Antarctica and Barcelona from both sides of the frontline.",
    players: "1 Player",
    rating: "4.9",
    plays: "48.1k plays",
    badge: "FPS KING",
    featured: true,
    romUrl: "/games/java/ModernCombat4.jar",
    executable: "",
    wikiTarget: "Page:Modern_Combat_4:_Zero_Hour"
  },
  {
    id: "dungeon-hunter-curse-of-heaven",
    title: "Dungeon Hunter: Curse of Heaven",
    system: "java",
    systemName: "Java (J2ME)",
    year: 2009,
    era: "2009-2012",
    genre: "Action RPG",
    genreCategory: "rpg-adventure",
    tags: ["Gameloft", "Dungeon Hunter", "Action RPG", "Hack and Slash", "Loot"],
    coverImage: "/images/covers/java/dungeon-hunter-curse-of-heaven.jpg",
    description: "Gameloft's acclaimed dark fantasy hack-and-slash ARPG. Slay demonic legions, collect legendary armor sets, and master fairy spells.",
    players: "1 Player",
    rating: "4.9",
    plays: "43.4k plays",
    badge: "ARPG HIT",
    featured: true,
    romUrl: "/games/java/DungeonHunterCurse.jar",
    executable: "",
    wikiTarget: "Page:Dungeon_Hunter"
  },
  {
    id: "dungeon-hunter-3-j2me",
    title: "Dungeon Hunter 3",
    system: "java",
    systemName: "Java (J2ME)",
    year: 2011,
    era: "2009-2012",
    genre: "Action RPG Arena",
    genreCategory: "rpg-adventure",
    tags: ["Gameloft", "Dungeon Hunter", "Arena", "Combat", "RPG"],
    coverImage: "/images/covers/java/dungeon-hunter-3-j2me.jpg",
    description: "Enter the gladiatorial arenas of Gothicus across 16 battle tiers with Warlords, Astromancers, and Tricksters.",
    players: "1 Player",
    rating: "4.7",
    plays: "35.2k plays",
    badge: "ARENA ARPG",
    featured: false,
    romUrl: "/games/java/DungeonHunter3.jar",
    executable: "",
    wikiTarget: "Page:Dungeon_Hunter_3"
  },
  {
    id: "wild-west-guns-j2me",
    title: "Wild West Guns",
    system: "java",
    systemName: "Java (J2ME)",
    year: 2008,
    era: "2001-2008",
    genre: "Western Quick-Draw Shooter",
    genreCategory: "action-fps",
    tags: ["Gameloft", "Wild West", "Gunslinger", "Outlaws", "Saloon", "Shooter"],
    coverImage: "/images/covers/java/wild-west-guns-j2me.jpg",
    description: "Fast-paced Wild West sharpshooter action! Take on notorious bandit gangs, protect train coaches, and duel in high-noon shootouts.",
    players: "1 Player",
    rating: "4.8",
    plays: "36.4k plays",
    badge: "WILD WEST",
    featured: false,
    romUrl: "/games/java/WildWestGuns.jar",
    executable: "",
    wikiTarget: "Page:Wild_West_Guns"
  },
  {
    id: "chuck-norris-bring-on-the-pain",
    title: "Chuck Norris: Bring on the Pain",
    system: "java",
    systemName: "Java (J2ME)",
    year: 2008,
    era: "2001-2008",
    genre: "Beat-'Em-Up Brawler",
    genreCategory: "action-adventure",
    tags: ["Gameloft", "Chuck Norris", "Beat 'Em Up", "Roundhouse Kick", "Action"],
    coverImage: "/images/covers/java/chuck-norris-bring-on-the-pain.jpg",
    description: "The legendary Chuck Norris in pure beat-em-up glory! Roundhouse kick entire army platoons, smash tanks with bare fists, and survive anything.",
    players: "1 Player",
    rating: "4.9",
    plays: "42.0k plays",
    badge: "CHUCK NORRIS",
    featured: true,
    romUrl: "/games/java/ChuckNorris.jar",
    executable: "",
    wikiTarget: "Page:Chuck_Norris"
  },
  {
    id: "zombiewood-j2me",
    title: "Zombiewood",
    system: "java",
    systemName: "Java (J2ME)",
    year: 2011,
    era: "2009-2012",
    genre: "Dual-Stick Shooter",
    genreCategory: "action-adventure",
    tags: ["Gameloft", "Zombiewood", "Zombies", "Hollywood", "Shooter"],
    coverImage: "/images/covers/java/zombiewood-j2me.jpg",
    description: "Hollywood is overrun by undead! Blast through movie film sets with flamethrowers, rocket launchers, and laser rifles to direct the ultimate horror movie.",
    players: "1 Player",
    rating: "4.8",
    plays: "39.3k plays",
    badge: "ZOMBIE ACTION",
    featured: false,
    romUrl: "/games/java/Zombiewood.jar",
    executable: "",
    wikiTarget: "Page:Zombiewood"
  },
  {
    id: "sonic-advance-j2me",
    title: "Sonic Advance (Gameloft)",
    system: "java",
    systemName: "Java (J2ME)",
    year: 2007,
    era: "2001-2008",
    genre: "High-Speed Platformer",
    genreCategory: "platformer",
    tags: ["Sonic", "Sega", "Gameloft", "Sonic Advance", "Speed", "Loop-de-loops"],
    coverImage: "/images/covers/java/sonic-advance-j2me.jpg",
    description: "Gameloft's premier mobile version of Sonic Advance featuring blistering speed, loop-de-loops, grind rails, and Dr. Eggman boss fights.",
    players: "1 Player",
    rating: "4.9",
    plays: "46.8k plays",
    badge: "SONIC SPEED",
    featured: true,
    romUrl: "/games/java/SonicAdvance.jar",
    executable: "",
    wikiTarget: "Page:Sonic_Advance"
  },
  {
    id: "real-football-2014-j2me",
    title: "Real Football 2014",
    system: "java",
    systemName: "Java (J2ME)",
    year: 2013,
    era: "2009-2012",
    genre: "Soccer Simulation",
    genreCategory: "action-adventure",
    tags: ["Gameloft", "Real Football", "Soccer", "World Cup", "Sports"],
    coverImage: "/images/covers/java/real-football-2014-j2me.jpg",
    description: "Experience the road to Brazil 2014 with updated national teams, tactical formations, smooth passing physics, and dynamic corner kicks.",
    players: "1 Player",
    rating: "4.8",
    plays: "37.5k plays",
    badge: "WORLD SOCCER",
    featured: false,
    romUrl: "/games/java/RealFootball2014.jar",
    executable: "",
    wikiTarget: "Page:Real_Football"
  },
  {
    id: "real-football-2016-j2me",
    title: "Real Football 2016",
    system: "java",
    systemName: "Java (J2ME)",
    year: 2015,
    era: "2009-2012",
    genre: "Soccer Simulation",
    genreCategory: "action-adventure",
    tags: ["Gameloft", "Real Football", "Soccer", "Championship", "Sports"],
    coverImage: "/images/covers/java/real-football-2016-j2me.jpg",
    description: "The pinnacle of Gameloft's football legacy with silky dribbling, realistic ball trajectory, and club tournament modes.",
    players: "1 Player",
    rating: "4.8",
    plays: "40.9k plays",
    badge: "SOCCER HIT",
    featured: true,
    romUrl: "/games/java/RealFootball2016.jar",
    executable: "",
    wikiTarget: "Page:Real_Football"
  },
  {
    id: "castlevania-aria-of-sorrow-j2me",
    title: "Castlevania: Aria of Sorrow",
    system: "java",
    systemName: "Java (J2ME)",
    year: 2008,
    era: "2001-2008",
    genre: "Metroidvania Action",
    genreCategory: "action-adventure",
    tags: ["Castlevania", "Konami", "Soma Cruz", "Metroidvania", "Dracula"],
    coverImage: "/images/covers/java/castlevania-aria-of-sorrow-j2me.jpg",
    description: "Play as Soma Cruz inside Dracula's solar eclipse castle. Absorb monster souls to gain their powers in this legendary gothic adventure.",
    players: "1 Player",
    rating: "4.9",
    plays: "43.1k plays",
    badge: "GOTHIC MASTERPIECE",
    featured: true,
    romUrl: "/games/java/CastlevaniaAriaOfSorrow.jar",
    executable: "",
    wikiTarget: "Page:Castlevania:_Aria_of_Sorrow"
  },
  {
    id: "nova-near-orbit-vanguard-alliance",
    title: "N.O.V.A.: Near Orbit Vanguard Alliance",
    system: "java",
    systemName: "Java (J2ME)",
    year: 2009,
    era: "2009-2012",
    genre: "Sci-Fi FPS",
    genreCategory: "action-fps",
    tags: ["Gameloft", "NOVA", "Sci-Fi", "FPS", "Space Marine", "Alien War"],
    coverImage: "/images/covers/java/nova-near-orbit-vanguard-alliance.jpg",
    description: "Gameloft's sci-fi masterpiece! Suit up as retired space marine Kal Wardin to defend human space colonies against the relentless Judger alien alliance.",
    players: "1 Player",
    rating: "4.9",
    plays: "51.2k plays",
    badge: "SCI-FI FPS",
    featured: true,
    romUrl: "/games/java/NOVA1.jar",
    executable: "",
    wikiTarget: "Page:N.O.V.A._Near_Orbit_Vanguard_Alliance"
  },
  {
    id: "nova-3-j2me",
    title: "N.O.V.A. 3",
    system: "java",
    systemName: "Java (J2ME)",
    year: 2012,
    era: "2009-2012",
    genre: "Sci-Fi FPS",
    genreCategory: "action-fps",
    tags: ["Gameloft", "NOVA 3", "Sci-Fi", "FPS", "Volterite", "Kal Wardin"],
    coverImage: "/images/covers/java/nova-3-j2me.jpg",
    description: "Kal Wardin returns to an apocalyptic Earth to recover ancient Volterite artifacts with heavy mechs, jetpacks, and freeze rays.",
    players: "1 Player",
    rating: "4.8",
    plays: "44.6k plays",
    badge: "SCI-FI EPIC",
    featured: false,
    romUrl: "/games/java/NOVA3.jar",
    executable: "",
    wikiTarget: "Page:N.O.V.A._3:_Near_Orbit_Vanguard_Alliance"
  },
  {
    id: "earthworm-jim-gameloft",
    title: "Earthworm Jim (Gameloft)",
    system: "java",
    systemName: "Java (J2ME)",
    year: 2009,
    era: "2009-2012",
    genre: "Comedic Run & Gun",
    genreCategory: "platformer",
    tags: ["Gameloft", "Earthworm Jim", "Interplay", "Groovy", "Comedy", "Platformer"],
    coverImage: "/images/covers/java/earthworm-jim-gameloft.jpg",
    description: "The grooviest worm in the galaxy! Whip your body, launch plasma blasters, and save Princess What's-Her-Name in Gameloft's brilliant remaster.",
    players: "1 Player",
    rating: "4.9",
    plays: "38.7k plays",
    badge: "GROOVY HIT",
    featured: true,
    romUrl: "/games/java/EarthwormJim.jar",
    executable: "",
    wikiTarget: "Page:Earthworm_Jim_(video_game)"
  },
  {
    id: "block-breaker-3-unlimited",
    title: "Block Breaker 3 Unlimited",
    system: "java",
    systemName: "Java (J2ME)",
    year: 2011,
    era: "2009-2012",
    genre: "Arcade Breakout",
    genreCategory: "puzzle-strategy",
    tags: ["Gameloft", "Block Breaker", "Breakout", "Arcade", "Unlimited"],
    coverImage: "/images/covers/java/block-breaker-3-unlimited.jpg",
    description: "The ultimate evolution of the classic brick-breaker formula with multi-ball insanity, boss encounters, and scrolling casino stages.",
    players: "1 Player",
    rating: "4.8",
    plays: "35.8k plays",
    badge: "BRICK BREAKER",
    featured: false,
    romUrl: "/games/java/BlockBreaker3Unlimited.jar",
    executable: "",
    wikiTarget: "Page:Block_Breaker_Deluxe"
  },
  {
    id: "far-cry-2-gameloft",
    title: "Far Cry 2 Mobile",
    system: "java",
    systemName: "Java (J2ME)",
    year: 2008,
    era: "2001-2008",
    genre: "Tactical Action",
    genreCategory: "action-adventure",
    tags: ["Gameloft", "Far Cry 2", "Savanna", "Mercenary", "Ubisoft"],
    coverImage: "/images/covers/java/far-cry-2-gameloft.jpg",
    description: "Hunt down 'The Jackal' across the war-torn African savanna in Gameloft's mobile adaptation featuring fire physics, vehicles, and stealth raids.",
    players: "1 Player",
    rating: "4.8",
    plays: "41.5k plays",
    badge: "TACTICAL ACTION",
    featured: true,
    romUrl: "/games/java/FarCry2.jar",
    executable: "",
    wikiTarget: "Page:Far_Cry_2"
  },
  {
    id: "miami-nights-2-the-city-is-yours",
    title: "Miami Nights 2: The City is Yours",
    system: "java",
    systemName: "Java (J2ME)",
    year: 2009,
    era: "2009-2012",
    genre: "Social Life Simulation",
    genreCategory: "rpg-adventure",
    tags: ["Gameloft", "Miami Nights", "Life Sim", "Romance", "Fashion"],
    coverImage: "/images/covers/java/miami-nights-2-the-city-is-yours.jpg",
    description: "Live the high-flying Miami lifestyle! Build your reputation from a nobody into a wealthy celebrity with clubs, mansions, and romances.",
    players: "1 Player",
    rating: "4.7",
    plays: "33.2k plays",
    badge: "LIFE SIM",
    featured: false,
    romUrl: "/games/java/MiamiNights2.jar",
    executable: "",
    wikiTarget: "Page:Miami_Nights:_Single_in_the_City"
  },
  {
    id: "new-york-nights-2-friends-for-life",
    title: "New York Nights 2: Friends for Life",
    system: "java",
    systemName: "Java (J2ME)",
    year: 2008,
    era: "2001-2008",
    genre: "Social Life Simulation",
    genreCategory: "rpg-adventure",
    tags: ["Gameloft", "New York Nights", "Manhattan", "Life Sim", "Drama"],
    coverImage: "/images/covers/java/new-york-nights-2-friends-for-life.jpg",
    description: "Explore Manhattan's Greenwich Village, Central Park, and upscale restaurants as you balance love, friendship, and careers in the big city.",
    players: "1 Player",
    rating: "4.7",
    plays: "31.4k plays",
    badge: "NYC NIGHTS",
    featured: false,
    romUrl: "/games/java/NewYorkNights2.jar",
    executable: "",
    wikiTarget: "Page:New_York_Nights:_Success_in_the_City"
  },
  {
    id: "diamond-twister-2",
    title: "Diamond Twister 2",
    system: "java",
    systemName: "Java (J2ME)",
    year: 2011,
    era: "2009-2012",
    genre: "Match-3 Jewel Puzzle",
    genreCategory: "puzzle-strategy",
    tags: ["Gameloft", "Diamond Twister", "Match 3", "Jewels", "Puzzle"],
    coverImage: "/images/covers/java/diamond-twister-2.jpg",
    description: "Match gleaming diamonds and rubies across luxurious world capitals in this glittering heist-themed match-3 puzzle game.",
    players: "1 Player",
    rating: "4.6",
    plays: "27.8k plays",
    badge: "MATCH 3",
    featured: false,
    romUrl: "/games/java/DiamondTwister2.jar",
    executable: "",
    wikiTarget: "Page:Bejeweled"
  },
  {
    id: "bubble-bash-2",
    title: "Bubble Bash 2",
    system: "java",
    systemName: "Java (J2ME)",
    year: 2009,
    era: "2009-2012",
    genre: "Bubble Shooter",
    genreCategory: "puzzle-strategy",
    tags: ["Gameloft", "Bubble Bash", "Bubble Shooter", "Tropical", "Arcade"],
    coverImage: "/images/covers/java/bubble-bash-2.jpg",
    description: "Set sail to an African safari and Saint-Tropez beaches popping colorful bubbles, triggering mega cascades, and rescuing caged animals.",
    players: "1 Player",
    rating: "4.7",
    plays: "29.9k plays",
    badge: "BUBBLE SHOOTER",
    featured: false,
    romUrl: "/games/java/BubbleBash2.jar",
    executable: "",
    wikiTarget: "Page:Puzzle_Bobble"
  },
  {
    id: "brothers-in-arms-art-of-war",
    title: "Brothers in Arms: Art of War",
    system: "java",
    systemName: "Java (J2ME)",
    year: 2008,
    era: "2001-2008",
    genre: "WWII Tactical Action",
    genreCategory: "action-adventure",
    tags: ["Gameloft", "Brothers in Arms", "WWII", "Tactical", "Normandy"],
    coverImage: "/images/covers/java/brothers-in-arms-art-of-war.jpg",
    description: "Lead the 101st Airborne through fierce WWII battles across Operation Market Garden and the Ardennes with heavy tanks and air support.",
    players: "1 Player",
    rating: "4.8",
    plays: "36.9k plays",
    badge: "WWII TACTICAL",
    featured: false,
    romUrl: "/games/java/BrothersInArmsAoW.jar",
    executable: "",
    wikiTarget: "Page:Brothers_in_Arms:_Earned_in_Blood"
  },
  {
    id: "march-of-heroes",
    title: "March of Heroes",
    system: "java",
    systemName: "Java (J2ME)",
    year: 2011,
    era: "2009-2012",
    genre: "Cold War Covert FPS",
    genreCategory: "action-fps",
    tags: ["Gameloft", "March of Heroes", "Cold War", "Military", "FPS"],
    coverImage: "/images/covers/java/march-of-heroes.jpg",
    description: "A gritty Cold War military action thriller spanning Vietnam jungles to Soviet underground bunkers with sniper rifles and assault choppers.",
    players: "1 Player",
    rating: "4.8",
    plays: "34.1k plays",
    badge: "COLD WAR OPS",
    featured: false,
    romUrl: "/games/java/MarchOfHeroes.jar",
    executable: "",
    wikiTarget: "Page:Call_of_Duty:_Black_Ops"
  }
];

// Fallback retro cover generator
function generateRetroCoverSvg(title, genre, year, badge) {
  const safeTitle = title.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const safeGenre = (genre || 'Retro Mobile').replace(/&/g, '&amp;');
  const safeBadge = (badge || 'JAVA 2.0').replace(/&/g, '&amp;');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 260" width="400" height="260">
    <defs>
      <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#141a29"/>
        <stop offset="50%" stop-color="#0a0d14"/>
        <stop offset="100%" stop-color="#05070a"/>
      </linearGradient>
      <radialGradient id="glow" cx="50%" cy="36%" r="50%">
        <stop offset="0%" stop-color="#3b82f6" stop-opacity="0.38"/>
        <stop offset="100%" stop-color="#000000" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <rect width="400" height="260" fill="url(#bg)"/>
    <rect width="400" height="260" fill="url(#glow)"/>
    
    <!-- Phone Chassis Art -->
    <g transform="translate(160, 24)" opacity="0.95">
      <rect x="0" y="0" width="80" height="118" rx="14" fill="#1e293b" stroke="#3b82f6" stroke-width="2.5"/>
      <rect x="10" y="10" width="60" height="54" rx="4" fill="#090d16" stroke="#60a5fa" stroke-width="1.2"/>
      <circle cx="40" cy="76" r="7.5" fill="#3b82f6"/>
      <circle cx="21" cy="76" r="3.5" fill="#475569"/>
      <circle cx="59" cy="76" r="3.5" fill="#475569"/>
      <circle cx="24" cy="94" r="2.5" fill="#64748b"/>
      <circle cx="40" cy="94" r="2.5" fill="#64748b"/>
      <circle cx="56" cy="94" r="2.5" fill="#64748b"/>
    </g>

    <!-- Top Badge -->
    <rect x="16" y="16" width="105" height="22" rx="4" fill="#2563eb" opacity="0.92"/>
    <text x="68" y="31" font-family="system-ui, -apple-system, sans-serif" font-size="10" font-weight="800" fill="#ffffff" text-anchor="middle" letter-spacing="1">${safeBadge}</text>

    <!-- Bottom info card -->
    <rect x="0" y="172" width="400" height="88" fill="rgba(6, 9, 15, 0.92)"/>
    <line x1="0" y1="172" x2="400" y2="172" stroke="#3b82f6" stroke-width="1.5" opacity="0.6"/>

    <text x="20" y="206" font-family="system-ui, -apple-system, sans-serif" font-size="19" font-weight="800" fill="#f8fafc">${safeTitle.length > 28 ? safeTitle.slice(0, 26) + '...' : safeTitle}</text>
    <text x="20" y="234" font-family="system-ui, -apple-system, sans-serif" font-size="12" font-weight="600" fill="#94a3b8">${safeGenre} • ${year}</text>
    <rect x="306" y="214" width="76" height="24" rx="4" fill="#1e293b" stroke="#334155" stroke-width="1"/>
    <text x="344" y="230" font-family="system-ui, -apple-system, sans-serif" font-size="10.5" font-weight="700" fill="#38bdf8" text-anchor="middle">J2ME JAR</text>
  </svg>`;
}

async function resolveImageUrl(target) {
  if (target.startsWith("Page:")) {
    const page = target.replace("Page:", "");
    try {
      const res = await fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${page}`, {
        headers: { "User-Agent": USER_AGENT }
      });
      if (res.ok) {
        const d = await res.json();
        return d.thumbnail?.source || d.originalimage?.source || null;
      }
    } catch (e) {
      // transient network error
    }
  }
  return null;
}

async function downloadCoverImage(url) {
  try {
    const res = await fetch(url, {
      headers: {
        "User-Agent": USER_AGENT,
        "Accept": "image/*,*/*;q=0.8"
      }
    });
    if (res.ok) {
      const ab = await res.arrayBuffer();
      if (ab.byteLength > 800) {
        return Buffer.from(ab);
      }
    }
  } catch (e) {
    // transient
  }
  return null;
}

async function processCovers() {
  console.log("=== PROCESSING COVERS FOR NEW JAVA GAMES ===");
  for (const game of NEW_GAMES_METADATA) {
    const outPath = path.join(COVERS_DIR, `${game.id}.jpg`);
    if (fs.existsSync(outPath) && fs.statSync(outPath).size > 1000) {
      console.log(`- Cover already exists: ${game.id}`);
      continue;
    }

    let processed = false;
    if (game.wikiTarget) {
      const imgUrl = await resolveImageUrl(game.wikiTarget);
      if (imgUrl) {
        const buf = await downloadCoverImage(imgUrl);
        if (buf) {
          try {
            await sharp(buf)
              .resize(400, 260, { fit: 'cover', position: 'center' })
              .jpeg({ quality: 86, progressive: true })
              .toFile(outPath);
            console.log(`✓ Downloaded Wikipedia cover for ${game.id}`);
            processed = true;
          } catch (e) {
            console.warn(`Sharp resize error for ${game.id}: ${e.message}`);
          }
        }
      }
    }

    if (!processed) {
      const svg = generateRetroCoverSvg(game.title, game.genre, game.year, game.badge);
      await sharp(Buffer.from(svg))
        .resize(400, 260)
        .jpeg({ quality: 88, progressive: true })
        .toFile(outPath);
      console.log(`✓ Generated stylish retro cover for ${game.id}`);
    }
  }
}

function updateCatalogs() {
  console.log("\n=== UPDATING GAME CATALOGS ===");
  const javaList = JSON.parse(fs.readFileSync(JAVA_JSON_PATH, 'utf8'));
  const existingMap = new Map();
  javaList.forEach((g, idx) => existingMap.set(g.id, idx));

  // Local upgrades for existing 4 Gameloft titans
  const LOCAL_UPGRADES = {
    "hero-of-sparta": { romUrl: "/games/java/HeroOfSparta.jar", size: "994 KB" },
    "soul-of-darkness": { romUrl: "/games/java/SoulOfDarkness.jar", size: "632 KB" },
    "spiderman-toxic-city": { romUrl: "/games/java/SpiderManToxicCity.jar", size: "996 KB" },
    "splinter-cell": { romUrl: "/games/java/SplinterCellPandoraTomorrow.jar", size: "229 KB" }
  };

  for (const [id, patch] of Object.entries(LOCAL_UPGRADES)) {
    if (existingMap.has(id)) {
      const idx = existingMap.get(id);
      Object.assign(javaList[idx], patch);
      console.log(`✓ Upgraded ${id} to fast local ROM: ${patch.romUrl}`);
    }
  }

  // Calculate actual sizes for new games
  let addedCount = 0;
  for (const game of NEW_GAMES_METADATA) {
    const jarPath = path.join('./public', game.romUrl);
    let sizeStr = "500 KB";
    if (fs.existsSync(jarPath)) {
      const bytes = fs.statSync(jarPath).size;
      sizeStr = bytes >= 1024 * 1024 
        ? `${(bytes / (1024 * 1024)).toFixed(1)} MB`
        : `${Math.round(bytes / 1024)} KB`;
    }

    const { wikiTarget, ...cleanGame } = game;
    cleanGame.size = sizeStr;

    if (existingMap.has(cleanGame.id)) {
      const idx = existingMap.get(cleanGame.id);
      javaList[idx] = cleanGame;
      console.log(`~ Updated existing entry: ${cleanGame.id}`);
    } else {
      javaList.push(cleanGame);
      addedCount++;
      console.log(`+ Added new entry: ${cleanGame.id} (${cleanGame.title})`);
    }
  }

  // Save java.json
  fs.writeFileSync(JAVA_JSON_PATH, JSON.stringify(javaList, null, 2));
  fs.writeFileSync(PUBLIC_JAVA_JSON_PATH, JSON.stringify(javaList, null, 2));
  console.log(`✓ Saved ${JAVA_JSON_PATH} and ${PUBLIC_JAVA_JSON_PATH} (${javaList.length} total Java games, +${addedCount} new)`);

  // Merge full games.json
  const dosList = JSON.parse(fs.readFileSync('./src/data/dos.json', 'utf8'));
  const ps1List = JSON.parse(fs.readFileSync('./src/data/ps1.json', 'utf8'));
  const win95List = JSON.parse(fs.readFileSync('./src/data/win95.json', 'utf8'));
  const winxpList = JSON.parse(fs.readFileSync('./src/data/winxp.json', 'utf8'));

  const fullGames = [
    ...dosList,
    ...javaList,
    ...ps1List,
    ...win95List,
    ...winxpList
  ];

  fs.writeFileSync(GAMES_JSON_PATH, JSON.stringify(fullGames, null, 2));
  fs.writeFileSync(PUBLIC_GAMES_JSON_PATH, JSON.stringify(fullGames, null, 2));
  console.log(`✓ Saved ${GAMES_JSON_PATH} and ${PUBLIC_GAMES_JSON_PATH} (${fullGames.length} total games in library)`);
}

async function main() {
  await processCovers();
  updateCatalogs();
  console.log("\nALL OPERATIONS COMPLETE SUCCESSFULLY!");
}

main().catch(err => {
  console.error("Fatal Error:", err);
  process.exit(1);
});
