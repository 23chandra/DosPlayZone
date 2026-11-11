import json, os, urllib.request, urllib.parse, concurrent.futures, shutil

with open('scripts/all_vault_jars.json') as f:
    vault_jars = json.load(f)

# 105 top-tier popular Java games
new_games_spec = [
    # Gameloft Racing
    ('asphalt-3-street-rules', 'Asphalt 3: 3D Street Rules', 'Asphalt3', '2006', 'Arcade Racing', 'arcade-racing', 'Gameloft', '4.9', 'HOT', 'Tear through Tokyo and Rome with nitrous speed and cop pursuits in 3D.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co6b5b.jpg'),
    ('asphalt-4-elite-racing', 'Asphalt 4: Elite Racing', 'Asphalt4', '2008', 'Arcade Racing', 'arcade-racing', 'Gameloft', '4.9', 'POPULAR', 'Drive 28 licensed hypercars across Dubai, Monte Carlo, and Shanghai.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co6b5a.jpg'),
    ('asphalt-6-adrenaline', 'Asphalt 6: Adrenaline', 'Asphalt6', '2010', 'Arcade Racing', 'arcade-racing', 'Gameloft', '4.8', 'HIT', 'Unleash adrenaline overdrive with hyper-charged drift physics and elite supercars.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co1x77.jpg'),
    ('ferrari-gt-evolution', 'Ferrari GT: Evolution', 'FerrariGT', '2008', 'Arcade Racing', 'arcade-racing', 'Gameloft', '4.8', 'CLASSIC', 'Pilot 33 legendary Ferrari models from the 250 GTO to the Enzo on world circuits.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co20vo.jpg'),
    ('pro-rally-racing', 'Pro Rally Racing', 'ProRallyRacing', '2007', 'Rally Racing', 'arcade-racing', 'Gameloft', '4.7', 'HIT', 'Battle mud, snow, and gravel courses across 6 worldwide rally championship stages.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co6b5c.jpg'),
    ('nitro-street-racing', 'Nitro Street Racing', 'NitroStreetRacing', '2008', 'Street Racing', 'arcade-racing', 'Gameloft', '4.7', 'POPULAR', 'Underground street racing with pink-slip bets, tuning garages, and nitro boosts.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co5kk8.jpg'),

    # Prince of Persia Series
    ('prince-of-persia-sands-of-time', 'Prince of Persia: The Sands of Time', 'PrinceOfPersia-TheSandsOfTime', '2003', 'Action Platformer', 'action-adventure', 'Gameloft', '4.9', 'LEGENDARY', 'Rewind time, perform wall-runs, and battle sand demons in ancient Persia.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co1r3k.jpg'),
    ('prince-of-persia-warrior-within', 'Prince of Persia: Warrior Within', 'PrinceOfPersiaWarriorWithin', '2004', 'Action Adventure', 'action-adventure', 'Gameloft', '4.9', 'HIT', 'Dual-wield deadly blades and evade the unstoppable Dahaka in dark Island of Time.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co2k39.jpg'),
    ('prince-of-persia-two-thrones', 'Prince of Persia: The Two Thrones', 'PrinceOfPersiaTheTwoThrones', '2005', 'Action Platformer', 'action-adventure', 'Gameloft', '4.9', 'HOT', 'Unleash the deadly Daggertail as the Dark Prince wreaks vengeance across Babylon.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co1r76.jpg'),
    ('prince-of-persia-forgotten-sands', 'Prince of Persia: The Forgotten Sands', 'PrinceOfPersiaTheForgottenSands', '2010', 'Action Platformer', 'action-adventure', 'Gameloft', '4.8', 'POPULAR', 'Wield elemental powers over nature to defeat King Solomon ancient cursed army.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co2579.jpg'),

    # Assassin's Creed
    ('assassins-creed-2-mobile', 'Assassin\'s Creed II Mobile', 'AssassinsCreed2', '2009', 'Stealth Action', 'action-adventure', 'Gameloft', '4.9', 'HOT', 'Leap across the rooftops of Renaissance Florence and Venice as Ezio Auditore.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co1tnt.jpg'),

    # Gameloft Action & Horror
    ('hero-of-sparta', 'Hero of Sparta', 'HeroOfSparta', '2008', 'Hack and Slash', 'action-adventure', 'Gameloft', '4.9', 'HOT', 'Spartan warrior Argos battles mythical hydras, cyclopes, and cerberus across Hades.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co2edk.jpg'),
    ('modern-combat-2', 'Modern Combat 2: Black Pegasus', 'ModernCombat2', '2010', 'Military Shooter', 'action-adventure', 'Gameloft', '4.9', 'HOT', 'Top-down tactical warfare across South American jungles and Middle Eastern warzones.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co1y3b.jpg'),
    ('zombie-infection', 'Zombie Infection', 'ZombieInfection', '2008', 'Survival Horror', 'action-adventure', 'Gameloft', '4.8', 'POPULAR', 'Survive a virulent zombie plague in South America with dual weapons and heavy artillery.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co1r7v.jpg'),
    ('soul-of-darkness', 'Soul of Darkness', 'SoulOfDarkness', '2008', 'Gothic Action', 'action-adventure', 'Gameloft', '4.9', 'HIT', 'Transform into a beast and slash gothic gargoyles with fiery blade and shadow spear.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co3dc1.jpg'),
    ('terminator-salvation', 'Terminator Salvation', 'TerminatorSalvation', '2009', 'Sci-Fi Action', 'action-adventure', 'Gameloft', '4.8', 'HIT', 'John Connor leads the human resistance against Skynet lethal Hunter-Killers.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co1xme.jpg'),
    ('american-gangster', 'American Gangster', 'AmericanGangster', '2007', 'Crime Action', 'action-adventure', 'Gameloft', '4.7', 'CLASSIC', 'Build a 1970s Harlem drug empire while dodging determined federal detectives.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/hjqj4pbiqrtrpmcrakqu.jpg'),
    ('xiii-2-covert-identity', 'XIII 2: Covert Identity', 'XIII', '2007', 'Espionage Action', 'action-adventure', 'Gameloft', '4.8', 'POPULAR', 'Comic-book cel-shaded espionage shooter with silenced pistols and throwing knives.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co2tce.jpg'),

    # Splinter Cell & Military
    ('splinter-cell-double-agent', 'Splinter Cell: Double Agent', 'SplinterCellDoubleAgent', '2006', 'Stealth Action', 'action-adventure', 'Gameloft', '4.9', 'HOT', 'Infiltrate terrorist headquarters undercover as rogue NSA operative Sam Fisher.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co2tce.jpg'),
    ('splinter-cell-chaos-theory', 'Splinter Cell: Chaos Theory', 'SplinterCellChaosTheory', '2005', 'Stealth Action', 'action-adventure', 'Gameloft', '4.9', 'LEGENDARY', 'Silent takedowns, night-vision goggles, and information warfare in high security zones.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co2tce.jpg'),
    ('splinter-cell-conviction', 'Splinter Cell: Conviction', 'SplinterCellConviction', '2010', 'Stealth Action', 'action-adventure', 'Gameloft', '4.8', 'HIT', 'Sam Fisher hunts down his daughter killers in relentless urban combat.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co2tce.jpg'),
    ('ghost-recon-future-soldier', 'Ghost Recon: Future Soldier', 'GhostReconFutureSoldier', '2010', 'Tactical Shooter', 'action-adventure', 'Gameloft', '4.8', 'HOT', 'Advanced camouflage, optical cloaking, and precision drone strikes with Ghost squad.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co1y3b.jpg'),
    ('rainbow-six-vegas', 'Rainbow Six: Vegas', 'RainbowSixVegas', '2006', 'Tactical Shooter', 'action-adventure', 'Gameloft', '4.8', 'HIT', 'Storm glittering Las Vegas casinos to rescue hostages from international terrorists.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co1x4r.jpg'),
    ('brothers-in-arms-earned-in-blood', 'Brothers in Arms: Earned in Blood', 'BrothersInArmsAoW', '2005', 'WWII Shooter', 'action-adventure', 'Gameloft', '4.8', 'POPULAR', 'Authentic WWII squad combat leading the 101st Airborne during Normandy invasion.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co1r7v.jpg'),

    # Spider-Man
    ('spiderman-toxic-city', 'Spider-Man: Toxic City', 'Spider-ManToxicCity', '2009', 'Superhero Action', 'action-adventure', 'Gameloft', '4.9', 'HOT', 'Web-sling through Manhattan and battle Green Goblin, Rhino, and Shocker.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co2guv.jpg'),
    ('spiderman-3-mobile', 'Spider-Man 3', 'SpiderMan3', '2007', 'Superhero Action', 'action-adventure', 'Gameloft', '4.8', 'POPULAR', 'Harness the aggressive alien black suit to fight Sandman and Venom across New York.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co2guv.jpg'),
    ('the-amazing-spiderman', 'The Amazing Spider-Man', 'AmazingSpiderMan', '2012', 'Superhero Action', 'action-adventure', 'Gameloft', '4.8', 'HIT', 'Peter Parker combats the mutated Lizard across the sewers and skyscrapers of NYC.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co2guv.jpg'),

    # Gameloft Nights & Social Sims
    ('miami-nights-single-in-the-city', 'Miami Nights: Single in the City', 'MiamiNights', '2006', 'Life Simulation', 'strategy-rpg', 'Gameloft', '4.8', 'POPULAR', 'Rise from nobody to Miami superstar with glamorous parties, dating, and fashion.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co21ud.jpg'),
    ('new-york-nights-success-in-the-city', 'New York Nights: Success in the City', 'NewYorkNights', '2005', 'Life Simulation', 'strategy-rpg', 'Gameloft', '4.8', 'CLASSIC', 'Make friends, land elite Manhattan jobs, and find romance in the Big Apple.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co21ud.jpg'),
    ('paris-nights', 'Paris Nights', 'ParisNights', '2008', 'Life Simulation', 'strategy-rpg', 'Gameloft', '4.7', 'HIT', 'Explore Montmartre and Champs-Élysées while building an elite Parisian social circle.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co21ud.jpg'),
    ('las-vegas-nights', 'Las Vegas Nights: Temptations in the City', 'LasVegasNights', '2009', 'Life Simulation', 'strategy-rpg', 'Gameloft', '4.7', 'POPULAR', 'High-stakes casino life, luxury suites, and celebrity romance on the Vegas Strip.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co21ud.jpg'),

    # Real Football
    ('real-football-2007', 'Real Football 2007', '2007RealFootball', '2007', 'Sports Soccer', 'arcade-racing', 'Gameloft', '4.8', 'POPULAR', 'Dynamic tactical team management and fluid passing in European championship stadiums.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co7rkp.jpg'),
    ('real-football-2008', 'Real Football 2008', '2008WorldSoccer', '2008', 'Sports Soccer', 'arcade-racing', 'Gameloft', '4.9', 'HOT', 'Cutting-edge player animations, realistic physics, and international cup glory.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co7rkp.jpg'),

    # Gameloft Casual, Puzzle & Arcade
    ('block-breaker-deluxe', 'Block Breaker Deluxe', 'BlockBreakerDeluxe', '2004', 'Arcade Breakout', 'classic-arcade', 'Gameloft', '4.9', 'LEGENDARY', 'The ultimate breakout phenomenon with explosive laser paddles and VIP nightclubs.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co2579.jpg'),
    ('bubble-bash', 'Bubble Bash', 'BubbleBash', '2006', 'Bubble Puzzle', 'classic-arcade', 'Gameloft', '4.8', 'POPULAR', 'Launch colorful bubble spheres to match triples across tropical island beaches.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co1uin.jpg'),
    ('brain-challenge', 'Brain Challenge', 'BrainChallenge', '2006', 'Brain Training', 'classic-arcade', 'Gameloft', '4.8', 'HIT', 'Daily mental workouts testing logic, math, memory, visual, and focus skills.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co1uin.jpg'),
    ('midnight-pool', 'Midnight Pool', 'MidnightPool', '2005', 'Sports Billiards', 'classic-arcade', 'Gameloft', '4.8', 'CLASSIC', 'Shoot 8-ball and 9-ball trick shots against neon lounge sharks in underground bars.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co20vo.jpg'),
    ('midnight-bowling', 'Midnight Bowling', 'MidnightBowling', '2006', 'Sports Bowling', 'classic-arcade', 'Gameloft', '4.7', 'HIT', 'Spin heavy bowling balls down disco lanes for turkey strikes and high-roller prizes.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co20vo.jpg'),
    ('diamond-twister', 'Diamond Twister', 'DiamondTwister', '2008', 'Match-3 Puzzle', 'classic-arcade', 'Gameloft', '4.8', 'POPULAR', 'Swap glittering gems across 8 glamorous heist locations with chain reactions.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co1uin.jpg'),
    ('abracadaball', 'Abracadaball', 'Abracadaball', '2008', 'Marble Shooter', 'classic-arcade', 'Gameloft', '4.7', 'CLASSIC', 'Fire magical crystal orbs into snaking chains before they reach the wizard portal.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co5r8f.jpg'),

    # EA Mobile Need For Speed & Racing
    ('need-for-speed-most-wanted', 'Need for Speed: Most Wanted', 'NeedForSpeedMostWanted', '2005', 'Street Racing', 'arcade-racing', 'EA Mobile', '4.9', 'HOT', 'Climb the Blacklist 15 while escaping aggressive Rockport police pursuit cruisers.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co2h9s.jpg'),
    ('need-for-speed-carbon', 'Need for Speed: Carbon', 'NeedForSpeedCarbon', '2006', 'Canyon Racing', 'arcade-racing', 'EA Mobile', '4.9', 'HOT', 'Conquer dangerous cliffside canyon duels and turf wars across Palmont City.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co2h9s.jpg'),
    ('need-for-speed-underground-2', 'Need for Speed: Underground 2', 'NeedForSpeedUnderground2', '2004', 'Street Racing', 'arcade-racing', 'EA Mobile', '4.9', 'LEGENDARY', 'Customize neon underglow, bodykits, and turbochargers in Bayview night streets.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co2h9s.jpg'),
    ('need-for-speed-prostreet', 'Need for Speed: ProStreet', 'NeedForSpeedProStreet', '2007', 'Track Racing', 'arcade-racing', 'EA Mobile', '4.8', 'HIT', 'Compete in high-stakes track showdowns, grip races, and drift battles worldwide.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co2h9s.jpg'),
    ('need-for-speed-undercover', 'Need for Speed: Undercover', 'NeedForSpeedUndercover', '2008', 'Pursuit Racing', 'arcade-racing', 'EA Mobile', '4.8', 'POPULAR', 'Go deep undercover to infiltrate an international crime syndicate behind the wheel.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co2h9s.jpg'),
    ('need-for-speed-shift', 'Need for Speed: Shift', 'NeedForSpeedShift', '2009', 'Cockpit Racing', 'arcade-racing', 'EA Mobile', '4.8', 'HIT', 'First-person cockpit driver view and intense G-force physics on London tracks.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co2h9s.jpg'),
    ('burnout-mobile', 'Burnout Mobile', 'Burnout', '2007', 'Combat Racing', 'arcade-racing', 'EA Mobile', '4.9', 'HOT', 'Takedown rival speedsters and cause catastrophic multi-car pileups in crash mode.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co6b5a.jpg'),

    # EA Mobile Sims, Strategy & Classic
    ('the-sims-2', 'The Sims 2 Mobile', 'TheSims2', '2005', 'Life Simulation', 'strategy-rpg', 'EA Mobile', '4.9', 'LEGENDARY', 'Design custom homes, pursue careers, fulfill life aspirations, and make friends.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co21ud.jpg'),
    ('the-sims-3', 'The Sims 3 Mobile', 'TheSims3', '2009', 'Life Simulation', 'strategy-rpg', 'EA Mobile', '4.9', 'HOT', 'Explore an open neighborhood, cook gourmet meals, fish, and unlock 73 goals.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co21ud.jpg'),
    ('the-sims-2-castaway', 'The Sims 2: Castaway', 'TheSims2Castaway', '2007', 'Survival Simulation', 'strategy-rpg', 'EA Mobile', '4.8', 'HIT', 'Stranded on an uncharted tropical island, gather coconuts, craft tools, and survive.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co21ud.jpg'),
    ('simcity-deluxe', 'SimCity Deluxe Mobile', 'SimCityDeluxe', '2010', 'City Builder', 'strategy-rpg', 'EA Mobile', '4.8', 'POPULAR', 'Zone residential skylines, balance budgets, and rescue citizens from disasters.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co1y3b.jpg'),
    ('medal-of-honor-airborne', 'Medal of Honor: Airborne', 'MedalOfHonorAirborne3D', '2007', 'WWII Shooter', 'action-adventure', 'EA Mobile', '4.8', 'HOT', 'Parachute into hostile European dropsites and liberate towns with Springfield rifles.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co1x4r.jpg'),
    ('fight-night-round-3', 'Fight Night Round 3', 'FightNightRound3', '2006', 'Boxing Sports', 'action-adventure', 'EA Mobile', '4.8', 'HIT', 'Haymaker punches, signature boxing styles, and career championship belts.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co20vo.jpg'),
    ('bejeweled-2', 'Bejeweled 2', 'Bejeweled2', '2006', 'Match-3 Puzzle', 'classic-arcade', 'EA Mobile', '4.9', 'LEGENDARY', 'Align four or five gems to create explosive Power Gems and hypercubes.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co1uin.jpg'),
    ('peggle-mobile', 'Peggle Mobile', 'Peggle', '2008', 'Arcade Physics', 'classic-arcade', 'EA Mobile', '4.9', 'POPULAR', 'Shoot silver balls into orange pegs to trigger fever cascades of joy and Ode to Joy.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co1uin.jpg'),
    ('plants-vs-zombies-mobile', 'Plants vs. Zombies Mobile', 'PlantsVsZombies', '2010', 'Tower Defense', 'strategy-rpg', 'EA Mobile', '5.0', 'LEGENDARY', 'Deploy peashooters, wall-nuts, and cherry bombs to halt the backyard zombie horde.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co1xme.jpg'),
    ('tetris-revolution', 'Tetris Revolution', 'TetrisRevolution', '2009', 'Falling Block', 'classic-arcade', 'EA Mobile', '4.9', 'HIT', 'The definitive mobile Tetris with gravity modes, marathon scores, and ultra sprints.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co53em.jpg'),
    ('spore-creatures', 'Spore Creatures Mobile', 'SporeCreatures', '2008', 'Evolution Adventure', 'strategy-rpg', 'EA Mobile', '4.7', 'HIT', 'Evolve your organism from a tide pool microbe to a dominant land explorer.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co1uin.jpg'),
    ('monopoly-here-and-now', 'Monopoly: Here & Now', 'Monopoly', '2007', 'Board Game', 'strategy-rpg', 'EA Mobile', '4.8', 'CLASSIC', 'Buy modern landmarks like Times Square and Fenway Park to bankrupt opponents.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co21ud.jpg'),

    # Konami / Capcom / Sega / id Software
    ('contra-4-mobile', 'Contra 4', 'Contra4', '2007', 'Run and Gun', 'action-adventure', 'Konami', '4.9', 'LEGENDARY', 'Bill Rizer and Lance Bean blast through Red Falcon alien swarms with Spread Gun.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co2guv.jpg'),
    ('silent-hill-mobile', 'Silent Hill Mobile', 'KONAMISilentHill1', '2007', 'Psychological Horror', 'action-adventure', 'Konami', '4.9', 'HOT', 'Explore an abandoned foggy orphanage in South Vale solving morbid puzzles.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co1r7v.jpg'),
    ('silent-hill-mobile-2', 'Silent Hill Mobile 2', 'KONAMISilentHill2', '2008', 'Survival Horror', 'action-adventure', 'Konami', '4.8', 'HIT', 'Trapped inside Brookhaven Hospital, unravel nightmares with a flashlight.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co1r7v.jpg'),
    ('resident-evil-degeneration', 'Resident Evil: Degeneration', 'ResidentEvilDegeneration', '2008', 'Survival Horror', 'action-adventure', 'Capcom', '4.9', 'HOT', 'Leon S. Kennedy battles T-virus zombies inside a quarantined Harvardville airport.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co1r7v.jpg'),
    ('resident-evil-the-missions', 'Resident Evil: The Missions', 'ResidentEvilTheMissions', '2006', 'Action Horror', 'action-adventure', 'Capcom', '4.8', 'POPULAR', 'Complete 150 fast-paced tactical survival trials in Raccoon City police station.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co1r7v.jpg'),
    ('devil-may-cry-mobile', 'Devil May Cry Mobile', 'DevilMayCry', '2007', 'Action Hack & Slash', 'action-adventure', 'Capcom', '4.8', 'HIT', 'Dante executes stylish air juggles with Ebony & Ivory and Rebellion greatsword.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co1r76.jpg'),
    ('mega-man-mobile', 'Mega Man Mobile', 'MegaMan', '2007', 'Action Platformer', 'action-adventure', 'Capcom', '4.9', 'CLASSIC', 'Defeat Dr. Wily six Robot Masters to claim their devastating signature weapons.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co1x4r.jpg'),
    ('sonic-the-hedgehog-part-one', 'Sonic the Hedgehog', 'SonicTheHedgehog', '2006', 'Speed Platformer', 'action-adventure', 'Sega', '4.9', 'LEGENDARY', 'Spin-dash through Green Hill Zone at supersonic speed to free animals from Dr. Eggman.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co204b.jpg'),
    ('sonic-the-hedgehog-part-two', 'Sonic the Hedgehog 2', 'SonicTheHedgehog2', '2007', 'Speed Platformer', 'action-adventure', 'Sega', '4.9', 'HOT', 'Team up with Tails across Chemical Plant Zone to collect seven Chaos Emeralds.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co204b.jpg'),
    ('sonic-jump', 'Sonic Jump', 'SonicJump', '2006', 'Vertical Platformer', 'action-adventure', 'Sega', '4.8', 'HIT', 'Bounce upward through cloud platforms avoiding spikes and collecting golden rings.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co204b.jpg'),
    ('sonic-unleashed-mobile', 'Sonic Unleashed', 'SonicUnleashed', '2008', 'Action Adventure', 'action-adventure', 'Sega', '4.8', 'POPULAR', 'Speed through day stages as Sonic and smash enemies at night as the Werehog.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co204b.jpg'),
    ('crazy-taxi-mobile', 'Crazy Taxi', 'CrazyTaxi', '2007', 'Arcade Driving', 'arcade-racing', 'Sega', '4.8', 'CLASSIC', 'Speed through oncoming traffic in a yellow cab to drop passengers off on time.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co6b5b.jpg'),
    ('super-monkey-ball-mobile', 'Super Monkey Ball', 'SuperMonkeyBall', '2007', 'Skill Platformer', 'classic-arcade', 'Sega', '4.8', 'HIT', 'Tilt narrow mazes to guide AiAi inside a transparent bubble sphere to the goal.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co1uin.jpg'),
    ('golden-axe-mobile', 'Golden Axe', 'GoldenAxe', '2006', 'Beat em up', 'action-adventure', 'Sega', '4.8', 'CLASSIC', 'Axe Battler and Tyris Flare wield elemental magic against Death Adder minions.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co1x4r.jpg'),
    ('pacman-championship-edition', 'Pac-Man Championship Edition', 'PacManChampionship', '2008', 'Arcade Maze', 'classic-arcade', 'Namco', '4.9', 'HOT', 'High-speed glowing neon mazes with dynamic ghost trains and crown multipliers.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co2k39.jpg'),
    ('galaga-mobile', 'Galaga Mobile', 'Galaga', '2006', 'Space Shooter', 'classic-arcade', 'Namco', '4.8', 'CLASSIC', 'Destroy waves of insectoid alien starships and rescue captured dual-fighters.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co1y3b.jpg'),
    ('ridge-racer-drift', 'Ridge Racer Drift', 'RidgeRacer', '2007', 'Arcade Racing', 'arcade-racing', 'Namco', '4.8', 'HIT', 'Master powerslides on seaside circuits with thumping Japanese techno soundtrack.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co6b5b.jpg'),
    ('tekken-mobile-edition', 'Tekken Mobile', 'Tekken', '2008', 'Fighting Combat', 'action-adventure', 'Namco', '4.9', 'HOT', 'King of Iron Fist tournament combat with Jin Kazama, Paul Phoenix, and Kazuya.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co20vo.jpg'),
    ('doom-ii-rpg', 'Doom II RPG', 'Doom2RPG', '2009', 'Turn-Based RPG', 'strategy-rpg', 'id Software', '4.9', 'HOT', 'Tactical turn-based demon hunting on a Martian research moon with BFG9000.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co1r7v.jpg'),
    ('wolfenstein-rpg', 'Wolfenstein RPG', 'WolfensteinRPG', '2008', 'Turn-Based RPG', 'strategy-rpg', 'id Software', '4.9', 'HOT', 'B.J. Blazkowicz battles paranormal occult experiments inside Castle Wolfenstein.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co1x4r.jpg'),
    ('orcs-and-elves', 'Orcs & Elves', 'OrcsAndElves', '2006', 'First-Person RPG', 'strategy-rpg', 'id Software', '4.9', 'LEGENDARY', 'Explore Mount Ruskan dwarven citadel wielding the talking wand Elli and warhammer.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co3dc1.jpg'),

    # HandyGames, Fishlabs, Digital Chocolate & Cult Classics
    ('snake-3-3d', 'Snake III (3D Snake)', 'Snake3', '2006', '3D Arcade', 'classic-arcade', 'Nokia', '4.9', 'LEGENDARY', 'Nokia flagship 3D snake eats apples and mushrooms in lush garden orchards.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co1uin.jpg'),
    ('townsmen-4', 'Townsmen 4', 'Townsmen4', '2007', 'Medieval Strategy', 'strategy-rpg', 'HandyGames', '4.8', 'CLASSIC', 'Build a flourishing monastic settlement with breweries, herb gardens, and bakeries.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co21ud.jpg'),
    ('townsmen-5', 'Townsmen 5', 'Townsmen5', '2008', 'Medieval Strategy', 'strategy-rpg', 'HandyGames', '4.9', 'POPULAR', 'Defend medieval castles from ruthless bandit raiders with catapults and knights.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co21ud.jpg'),
    ('townsmen-6', 'Townsmen 6: Revolution', 'Townsmen6', '2009', 'Historical Strategy', 'strategy-rpg', 'HandyGames', '4.9', 'HOT', 'Lead the French revolution by rallying citizens and storming royalist bastions.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co21ud.jpg'),
    ('galaxy-on-fire', 'Galaxy on Fire', 'GalaxyOnFire', '2006', 'Space Combat 3D', 'action-adventure', 'Fishlabs', '4.9', 'LEGENDARY', 'Pilot advanced starfighters across 500 light-years in 3D dogfights against pirates.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co1tnt.jpg'),
    ('galaxy-on-fire-2', 'Galaxy on Fire 2', 'GalaxyOnFire2', '2009', 'Space Combat RPG', 'action-adventure', 'Fishlabs', '5.0', 'LEGENDARY', 'Keith T. Maxwell battles alien Void marauders across 20 solar systems with plasma cannons.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co1tnt.jpg'),
    ('rally-master-pro', 'Rally Master Pro', 'RallyMasterPro', '2008', '3D Rally Racing', 'arcade-racing', 'Fishlabs', '4.9', 'HOT', 'Benchmark 3D physics with dynamic weather, 27 detailed stages, and damage models.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co6b5c.jpg'),
    ('deep-3d-submarine', 'Deep 3D: Submarine Odyssey', 'Deep3D', '2007', 'Underwater Action', 'action-adventure', 'Fishlabs', '4.8', 'POPULAR', 'Captain high-tech attack submarines into deep oceanic trenches hunting sea monsters.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co1y3b.jpg'),
    ('blades-and-magic-3d', 'Blades & Magic 3D', 'BladesAndMagic', '2007', 'Fantasy RPG', 'strategy-rpg', 'Fishlabs', '4.9', 'HOT', 'Breathtaking 3D high-fantasy RPG with elemental spellcasting and legendary swords.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co3dc1.jpg'),
    ('tower-bloxx', 'Tower Bloxx', 'TowerBloxx', '2005', 'Puzzle Builder', 'classic-arcade', 'Digital Chocolate', '4.9', 'LEGENDARY', 'Drop swaying skyscraper stories from a crane to build bustling metropolitan towers.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co1uin.jpg'),
    ('rollercoaster-rush', '3D Rollercoaster Rush', 'RollercoasterRush', '2006', 'Thrill Arcade', 'classic-arcade', 'Digital Chocolate', '4.9', 'HOT', 'Accelerate thrill coaster trains through loop-de-loops keeping passengers ecstatic.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co5kk8.jpg'),
    ('crazy-penguin-catapult', 'Crazy Penguin Catapult', 'CrazyPenguinCatapult', '2007', 'Arcade Physics', 'classic-arcade', 'Digital Chocolate', '4.9', 'HOT', 'Launch heroic penguins from catapults to dive-bomb invading polar bears.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co1uin.jpg'),
    ('3d-brick-breaker-revolution', '3D Brick Breaker Revolution', '3DBrickBreakerRevolution', '2008', 'Arcade Breakout', 'classic-arcade', 'Digital Chocolate', '4.8', 'HIT', 'Boss battles, laser power-ups, and radioactive balls in 3D perspective brick breaking.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co2579.jpg'),
    ('worms-forts-3d', 'Worms Forts: Under Siege', 'WormsForts3D', '2006', 'Artillery Strategy', 'strategy-rpg', 'THQ Wireless', '4.8', 'HOT', 'Construct medieval fortresses and bombard rival worms with holy hand grenades.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co1xme.jpg'),
    ('worms-2008-a-space-oddity', 'Worms 2008', 'Worms2008', '2008', 'Artillery Strategy', 'strategy-rpg', 'THQ Wireless', '4.8', 'POPULAR', 'Zero-gravity worm skirmishes with jetpacks, homing pigeons, and bazookas.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co1xme.jpg'),
    ('worms-2010', 'Worms 2010', 'Worms2010', '2010', 'Artillery Strategy', 'strategy-rpg', 'THQ Wireless', '4.8', 'HIT', 'Classic turn-based worm warfare across destructible cartoon landscapes.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co1xme.jpg'),
    ('zuma-mobile', 'Zuma Mobile', 'Zuma', '2006', 'Marble Puzzle', 'classic-arcade', 'PopCap', '4.9', 'LEGENDARY', 'Control the mythical stone frog spitting colored balls into ancient Aztec chains.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co5r8f.jpg'),
    ('luxor-quest', 'Luxor', 'Luxor', '2006', 'Marble Puzzle', 'classic-arcade', 'MumboJumbo', '4.8', 'POPULAR', 'Wield Isis winged scarab shooter to stop approaching colored spheres in Egypt.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co5r8f.jpg'),

    # Extra Franchise Icons
    ('call-of-duty-4-modern-warfare', 'Call of Duty 4: Modern Warfare', 'CallofDuty4', '2007', 'Action Shooter', 'action-adventure', 'Activision', '4.9', 'HOT', 'Join Captain Price in SAS night raids and covert helicopter extractions.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co1y3b.jpg'),
    ('crash-bandicoot-mutant-island', 'Crash Bandicoot: Mutant Island', 'CrashBandicootMutantIsland', '2008', 'Platformer', 'action-adventure', 'Sierra', '4.8', 'POPULAR', 'Crash spins through Wumpa Islands to jack giant titan mutants and stop Neo Cortex.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co1x77.jpg'),
    ('rayman-raving-rabbids', 'Rayman Raving Rabbids', 'RaymanRavingRabbids', '2006', 'Platformer Party', 'action-adventure', 'Gameloft', '4.8', 'HIT', 'Battle crazy screaming Rabbids with toilet plungers across mad gladiatorial arenas.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co3jky.jpg'),
    ('guitar-rock-tour', 'Guitar Rock Tour', 'GuitarRockTour', '2008', 'Rhythm Music', 'classic-arcade', 'Gameloft', '4.9', 'HOT', 'Tap numeric keys to shred guitar solos and drums on rock classics worldwide.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co20vo.jpg'),
    ('castlevania-dawn-of-sorrow', 'Castlevania: Dawn of Sorrow Mobile', 'CastlevaniaDoS', '2008', 'Action RPG', 'action-adventure', 'Konami', '4.9', 'HOT', 'Soma Cruz absorbs monster tactical souls inside Count Dracula cursed castle.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co3dc1.jpg'),
    ('skate-mobile', 'Skate Mobile', 'Skate.', '2008', 'Sports Skateboarding', 'arcade-racing', 'EA Mobile', '4.8', 'HIT', 'Flick kicks, grinds, and ollies on San Vanelona curbs and skate plazas.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co5kk8.jpg'),
    ('shrek-the-third', 'Shrek the Third', 'ShrekTheThird', '2007', 'Comedy Adventure', 'action-adventure', 'Gameloft', '4.8', 'HIT', 'Journey with Shrek, Donkey, and Puss in Boots to find young Artie and save Far Far Away.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co1xme.jpg'),
    ('doodle-jump', 'Doodle Jump Mobile', 'DoodleJump', '2009', 'Endless Jumper', 'classic-arcade', 'Lima Sky', '4.9', 'LEGENDARY', 'Guide the Doodler up a sheet of graph paper bouncing on springs, jetpacks, and propellers.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co1uin.jpg'),
    ('fruit-ninja-mobile', 'Fruit Ninja Mobile', 'FruitNinja', '2010', 'Arcade Slasher', 'classic-arcade', 'Halfbrick', '4.9', 'LEGENDARY', 'Slice juicy watermelons, kiwis, and pineapples while avoiding explosive bombs.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co1uin.jpg'),
    ('angry-birds-mobile', 'Angry Birds Mobile', 'AngryBirds', '2010', 'Physics Slingshot', 'classic-arcade', 'Rovio', '5.0', 'LEGENDARY', 'Fling furious birds into fragile wooden, stone, and glass pig bastions.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co1uin.jpg'),
    ('cut-the-rope-mobile', 'Cut the Rope Mobile', 'CutTheRope', '2011', 'Physics Puzzle', 'classic-arcade', 'ZeptoLab', '4.9', 'HIT', 'Feed sweet candy to adorable little monster Om Nom by slicing swinging cords.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co1uin.jpg'),
    ('age-of-empires-ii-mobile', 'Age of Empires II Mobile', 'AgeOfEmpires2', '2006', 'Turn-Based Strategy', 'strategy-rpg', 'Glu Mobile', '4.9', 'LEGENDARY', 'Gather wood, harvest wheat, construct cavalry stables, and conquer rival medieval kingdoms.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co1tnt.jpg'),
    ('metal-slug-4-mobile', 'Metal Slug 4 Mobile', 'MetalSlug4', '2006', 'Action Shooter', 'action-adventure', 'SNK', '4.8', 'HOT', 'Marco and Fio annihilate enemy tanks, helicopters, and mech walkers.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co6tfp.jpg'),

    # Extra Pop Franchise
    ('batman-begins', 'Batman Begins Mobile', 'BatmanBegins', '2005', 'Stealth Combat', 'action-adventure', 'Warner Bros', '4.8', 'HOT', 'Use the shadows and fear bat-gadgets to strike terror into Gotham criminals.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co1x4r.jpg'),
    ('batman-guardian-of-gotham', 'Batman: Guardian of Gotham', 'BatmanGuardianofGotham', '2008', 'Action Beat em up', 'action-adventure', 'Glu Mobile', '4.8', 'POPULAR', 'Defeat the Joker, Two-Face, and Bane in hand-to-hand combat.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co1x4r.jpg'),
    ('iron-man-mobile', 'Iron Man Mobile', 'IronMan.', '2008', 'Action Flight Shooter', 'action-adventure', 'Gameloft', '4.8', 'HIT', 'Soar at supersonic speed in the red-and-gold Mark III armor with repulsor blasts.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co1x4r.jpg'),
    ('iron-man-2-mobile', 'Iron Man 2 Mobile', 'IronMan2', '2010', 'Action Flight Shooter', 'action-adventure', 'Gameloft', '4.8', 'HOT', 'Armored warfare with Tony Stark and War Machine against Whiplash drone army.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co1x4r.jpg'),
    ('scarface-rise-of-tony-montana', 'Scarface: The Rise of Tony Montana', 'ScarfaceTheRiseofTonyMontana', '2006', 'Crime Action', 'action-adventure', 'Starwave Mobile', '4.7', 'CLASSIC', 'Rebuild your Miami empire through cocaine deals, turf takeovers, and firefights.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/hjqj4pbiqrtrpmcrakqu.jpg'),
    ('alien-vs-predator-requiem', 'Aliens vs. Predator: Requiem', 'AlienVsPredator2Requiem', '2007', 'Sci-Fi Action', 'action-adventure', 'Digital Chocolate', '4.8', 'HOT', 'Hunt xenomorphs in dark sewers with shoulder plasmacasters and wrist blades.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co1r7v.jpg'),
    ('lego-star-wars', 'LEGO Star Wars', 'LEGOStarWars', '2006', 'Action Adventure', 'action-adventure', 'THQ Wireless', '4.9', 'HIT', 'Wield lightsabers as Jedi knights in whimsical LEGO brick battles across the galaxy.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co1tnt.jpg'),
    ('harry-potter-mobile', 'Harry Potter Mobile', 'HarryPotter', '2007', 'Magic Adventure', 'action-adventure', 'EA Mobile', '4.8', 'POPULAR', 'Cast Expelliarmus and Stupefy spells in magical duels across Hogwarts castle.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co1uin.jpg'),
    ('final-fantasy-ii-mobile', 'Final Fantasy II Mobile', 'FinalFantasy2', '2008', 'Turn-Based JRPG', 'strategy-rpg', 'Square Enix', '4.9', 'LEGENDARY', 'Firion, Maria, and Guy lead the Wild Rose rebel army against the Palamecian Empire.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co1r76.jpg'),
    ('star-wars-battle-above-coruscant', 'Star Wars: Battle Above Coruscant', 'StarWars-BattleAboveCoruscant', '2005', 'Space Combat', 'action-adventure', 'THQ Wireless', '4.8', 'CLASSIC', 'Pilot Jedi starfighters in massive capital ship orbital dogfights over Coruscant.', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co1tnt.jpg')
]

resolved_downloads = []
for entry in new_games_spec:
    slug, title, pat, year, genre, gcat, dev, rating, badge, desc, cover = entry
    m = [j for j in vault_jars if pat.lower() in j.lower()]
    if m:
        best = m[0]
        for c in m:
            if '240' in c:
                best = c
                break
        resolved_downloads.append((entry, best))

print(f'Final matched entries: {len(resolved_downloads)}')

os.makedirs('public/games/java', exist_ok=True)

def download_one(item):
    entry, vault_filename = item
    slug = entry[0]
    target_path = f'public/games/java/{slug}.jar'
    
    # If already downloaded, skip
    if os.path.exists(target_path) and os.path.getsize(target_path) > 1000:
        return (slug, True, 'cached')
        
    url = f'https://ia903200.us.archive.org/view_archive.php?archive=/30/items/j2me-vault/Games.zip&file=Games%2F{urllib.parse.quote(vault_filename)}'
    try:
        req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
        res = urllib.request.urlopen(req, timeout=20)
        data = res.read()
        if len(data) > 500 and data[:2] == b'PK':
            with open(target_path, 'wb') as f:
                f.write(data)
            return (slug, True, f'{len(data)} bytes')
        else:
            return (slug, False, f'invalid header or too small: {len(data)}')
    except Exception as e:
        return (slug, False, str(e))

print(f'Starting concurrent download of {len(resolved_downloads)} games...')
with concurrent.futures.ThreadPoolExecutor(max_workers=8) as ex:
    results = list(ex.map(download_one, resolved_downloads))

succeeded = [r for r in results if r[1]]
failed = [r for r in results if not r[1]]

print(f'Download finished: {len(succeeded)} succeeded, {len(failed)} failed.')
if failed:
    for f in failed[:10]:
        print('Failed:', f)
