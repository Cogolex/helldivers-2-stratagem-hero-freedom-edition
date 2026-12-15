(function (globalScope) {
  'use strict';

  const BASE_URL = 'https://raw.githubusercontent.com/nvigneux/Helldivers-2-Stratagems-icons-svg/master/';
  const UP = 0;
  const DOWN = 1;
  const LEFT = 2;
  const RIGHT = 3;

  const GAME_CONFIG = {
    generalChance: 0.15,
    chaosChance: 0.05,
    classicTime: 15,
    classicScorePerRound: 20,
    classicPerfectBonus: 100,
    extraClassicPerfectBonusPerCombo: 20
  };

  const INFINICODE_CONFIG = {
    initialBatch: 40,
    batchAdd: 10,
    timeGain: 0.5,
    maxTime: 15.0,
    baseDrainRate: 1.0,
    drainScaleInterval: 10.0,
    drainScaleAmount: 0.1,
    startTimerVal: 7.5
  };

  const DEFAULT_AUDIO = {
    master: 45,
    music: 65,
    sfx: 80,
    ui: 75
  };

  const DEFAULT_KEYBINDS = {
    up: 'w',
    down: 's',
    left: 'a',
    right: 'd',
    suppress: ' ',
    pause: 'Escape',
    allowArrowKeys: true
  };

  const CAPTCHA_SYMBOLS = [
    { name: 'SQUARE CORE', path: 'M 4 4 H 20 V 20 H 4 Z M 8 8 H 16 V 16 H 8 Z' },
    { name: 'CROSS BREAKER', path: 'M 5 5 L 19 19 M 19 5 L 5 19' },
    { name: 'TARGET RING', path: 'M 12 21 a 9 9 0 1 0 0 -18 a 9 9 0 1 0 0 18 M 12 12 m -3 0 a 3 3 0 1 0 6 0 a 3 3 0 1 0 -6 0' },
    { name: 'TRI-BAR', path: 'M 6 4 V 20 M 12 4 V 20 M 18 4 V 20' },
    { name: 'HEX SHIELD', path: 'M 12 2 L 21 7 V 17 L 12 22 L 3 17 V 7 Z' },
    { name: 'HOURGLASS', path: 'M 5 3 H 19 L 12 12 L 19 21 H 5 L 12 12 Z' },
    { name: 'DIAMOND WAVE', path: 'M 3 12 L 8 4 L 12 12 L 16 4 L 21 12 L 16 20 L 12 12 L 8 20 Z' }
  ];

  const CLASSIC_THEMES = [
    { id: 'eagle', name: 'EAGLE OPS', filter: function (s) { return s.cat === 'Eagle'; } },
    { id: 'orbital', name: 'ORBITAL CANNONS', filter: function (s) { return s.cat === 'Orbital'; } },
    { id: 'support', name: 'SUPPORT WEAPONS', filter: function (s) { return s.cat === 'Support'; } },
    { id: 'robotics', name: 'ROBOTICS WORKSHOP', filter: function (s) { return s.cat === 'Robotics'; } },
    { id: 'engineering', name: 'ENGINEERING BAY', filter: function (s) { return s.cat === 'Engineering'; } },
    { id: 'bridge', name: 'BRIDGE CREW', filter: function (s) { return s.cat === 'Bridge'; } }
  ];

  const CLASSIC_DB = [
    // General
    { id: 'gen_rein', name: 'Reinforce', code: [UP, DOWN, RIGHT, LEFT, UP], img: 'General%20Stratagems/Reinforce.svg', cat: 'General' },
    { id: 'gen_sos', name: 'SOS Beacon', code: [UP, DOWN, RIGHT, UP], img: 'General%20Stratagems/SOS%20Beacon.svg', cat: 'General' },
    { id: 'gen_resup', name: 'Resupply', code: [DOWN, DOWN, UP, RIGHT], img: 'General%20Stratagems/Resupply.svg', cat: 'General' },
    { id: 'gen_hellbomb', name: 'Hellbomb', code: [DOWN, UP, LEFT, DOWN, UP, RIGHT, DOWN, UP], img: 'General%20Stratagems/Hellbomb.svg', cat: 'General' },
    { id: 'gen_upload', name: 'Upload Data', code: [LEFT, RIGHT, UP, UP, UP], img: 'General%20Stratagems/Upload%20Data.svg', cat: 'General' },
    { id: 'gen_artillery', name: 'SEAF Artillery', code: [RIGHT, UP, UP, DOWN], img: 'General%20Stratagems/SEAF%20Artillery.svg', cat: 'General' },
    { id: 'gen_callindestroyer', name: 'Call in Super Destroyer', code: [UP, UP, DOWN, DOWN, LEFT, RIGHT, LEFT, RIGHT], img: 'General%20Stratagems/Call%20In%20Super%20Destroyer.svg', cat: 'General' },
    { id: 'gen_cargocontainer', name: 'Cargo Container', code: [UP, UP, DOWN, DOWN, RIGHT, DOWN], img: 'General%20Stratagems/Cargo%20Container.svg', cat: 'General' },
    { id: 'gen_darkfluidvessel', name: 'Dark Fluid Vessel', code: [UP, LEFT, RIGHT, DOWN, UP, UP], img: 'General%20Stratagems/Dark%20Fluid%20Vessel.svg', cat: 'General' },
    { id: 'gen_hivebreaker', name: 'Hive Breaker Drill', code: [LEFT, UP, DOWN, RIGHT, DOWN, DOWN], img: 'General%20Stratagems/Hive%20Breaker%20Drill.svg', cat: 'General' },
    { id: 'gen_orbitalillumination', name: 'Orbital Illumination Flare', code: [RIGHT, RIGHT, LEFT, LEFT], img: 'General%20Stratagems/Orbital%20Illumination%20Flare.svg', cat: 'General' },
    { id: 'gen_prospectingdrill', name: 'Prospecting Drill', code: [DOWN, DOWN, LEFT, RIGHT, DOWN, DOWN], img: 'General%20Stratagems/Prospecting%20Drill.svg', cat: 'General' },
    { id: 'gen_seismicprobe', name: 'Seismic Probe', code: [UP, UP, LEFT, RIGHT, DOWN, DOWN], img: 'General%20Stratagems/Seismic%20Probe.svg', cat: 'General' },
    { id: 'gen_superearthflag', name: 'Super Earth Flag', code: [DOWN, UP, DOWN, UP], img: 'General%20Stratagems/Super%20Earth%20Flag.svg', cat: 'General' },
    { id: 'gen_tectonicdrill', name: 'Tectonic Drill', code: [UP, DOWN, UP, DOWN, UP, DOWN], img: 'General%20Stratagems/Tectonic%20Drill.svg', cat: 'General' },
    { id: 'gen_eaglerearm', name: 'Eagle Rearm', code: [UP, UP, LEFT, UP, RIGHT], img: 'Hangar/Eagle%20Rearm.svg', cat: 'General' },

    // Support Weapons
    { id: 'sup_mg', name: 'Machine Gun', code: [DOWN, LEFT, DOWN, UP, RIGHT], img: 'Patriotic%20Administration%20Center/Machine%20Gun.svg', cat: 'Support' },
    { id: 'sup_amr', name: 'Anti-Materiel Rifle', code: [DOWN, LEFT, RIGHT, UP, DOWN], img: 'Patriotic%20Administration%20Center/Anti-Materiel%20Rifle.svg', cat: 'Support' },
    { id: 'sup_stalwart', name: 'Stalwart', code: [DOWN, LEFT, DOWN, UP, UP, LEFT], img: 'Patriotic%20Administration%20Center/Stalwart.svg', cat: 'Support' },
    { id: 'sup_eat', name: 'EAT-17 Expendable Anti-Tank', code: [DOWN, DOWN, LEFT, UP, RIGHT], img: 'Patriotic%20Administration%20Center/Expendable%20Anti-Tank.svg', cat: 'Support' },
    { id: 'sup_recoil', name: 'Recoilless Rifle', code: [DOWN, LEFT, RIGHT, RIGHT, LEFT], img: 'Patriotic%20Administration%20Center/Recoilless%20Rifle.svg', cat: 'Support' },
    { id: 'sup_flame', name: 'Flamethrower', code: [DOWN, LEFT, UP, DOWN, UP], img: 'Patriotic%20Administration%20Center/Flamethrower.svg', cat: 'Support' },
    { id: 'sup_ac', name: 'Autocannon', code: [DOWN, LEFT, DOWN, UP, UP, RIGHT], img: 'Patriotic%20Administration%20Center/Autocannon.svg', cat: 'Support' },
    { id: 'sup_rail', name: 'Railgun', code: [DOWN, RIGHT, DOWN, UP, LEFT, RIGHT], img: 'Patriotic%20Administration%20Center/Railgun.svg', cat: 'Support' },
    { id: 'sup_spear', name: 'FAF-14 Spear', code: [DOWN, DOWN, UP, DOWN, DOWN], img: 'Patriotic%20Administration%20Center/Spear.svg', cat: 'Support' },
    { id: 'sup_commando', name: 'MLS-4X Commando', code: [DOWN, LEFT, UP, DOWN, RIGHT], img: 'Patriotic%20Administration%20Center/Commando.svg', cat: 'Support' },
    { id: 'sup_hmg', name: 'HMG', code: [DOWN, LEFT, UP, DOWN, DOWN], img: 'Patriotic%20Administration%20Center/Heavy%20Machine%20Gun.svg', cat: 'Support' },
    { id: 'sup_wasp', name: 'StA-X3 W.A.S.P. Launcher', code: [DOWN, DOWN, UP, DOWN, RIGHT], img: 'Patriotic%20Administration%20Center/StA-X3%20W.A.S.P.%20Launcher.svg', cat: 'Support' },
    { id: 'sup_airburstrocketlauncher', name: 'Airburst Rocket Launcher', code: [DOWN, UP, UP, LEFT, RIGHT], img: 'Patriotic%20Administration%20Center/Airburst%20Rocket%20Launcher.svg', cat: 'Support' },
    { id: 'sup_sterilizer', name: 'Sterilizer', code: [DOWN, LEFT, UP, DOWN, LEFT], img: 'Chemical%20Agents/Sterilizer.svg', cat: 'Support' },
    { id: 'sup_maxigun', name: 'M-1000 Maxigun', code: [DOWN, LEFT, RIGHT, DOWN, UP, UP], img: 'Python%20Commandos/Maxigun.svg', cat: 'Support' },
    { id: 'gen_chainswaw', name: 'CQC-9 Defoliation Tool', code: [DOWN, LEFT, RIGHT, RIGHT, DOWN], img: 'Python%20Commandos/Defoliation%20Tool.svg', cat: 'Support' },
    { id: 'sup_c4pack', name: 'B/MD C4 Pack', code: [DOWN, RIGHT, UP, UP, RIGHT, UP], img: 'Redacted%20Regiment/C4%20Pack.svg', cat: 'Support' },
    { id: 'sup_eatnapalm', name: 'EAT-700 Expendable Napalm', code: [DOWN, DOWN, LEFT, UP, LEFT], img: 'Dust%20Devils/Expendable%20Napalm.svg', cat: 'Support' },
    { id: 'sup_solosilo', name: 'MS-11 Solo Silo', code: [DOWN, UP, RIGHT, DOWN, DOWN], img: 'Dust%20Devils/Solo%20Silo.svg', cat: 'Support' },
    { id: 'sup_speargun', name: 'S-11 Speargun', code: [DOWN, RIGHT, DOWN, LEFT, UP, RIGHT], img: 'Dust%20Devils/Speargun.svg', cat: 'Support' },
    { id: 'sup_epoch', name: 'PLAS-45 Epoch', code: [DOWN, LEFT, UP, LEFT, RIGHT], img: 'Control%20Group/Epoch.svg', cat: 'Support' },
    { id: 'sup_deescalator', name: 'GL-52 De-Escalator', code: [DOWN, RIGHT, UP, LEFT, RIGHT], img: 'Force%20of%20Law/GL-52%20De-Escalator.svg', cat: 'Support' },
    { id: 'gen_flag', name: 'One True Flag', code: [DOWN, LEFT, RIGHT, RIGHT, UP], img: 'Masters%20of%20Ceremony/One%20True%20Flag.svg', cat: 'Support' },
    { id: 'sup_breachammer', name: 'CQC-20 Breaching Hammer', code: [DOWN, LEFT, RIGHT, LEFT, UP], img: 'Siege%20Breakers/CQC-20.svg', cat: 'Support' },
    { id: 'sup_leveler', name: 'EAT-411 Leveller', code: [DOWN, RIGHT, LEFT, LEFT, UP], img: 'Siege%20Breakers/EAT-411.svg', cat: 'Support' },
    { id: 'sup_beltfedgrenadel', name: 'GL-28 Belt-Fed Grenade Launcher', code: [DOWN, LEFT, UP, LEFT, UP, UP], img: 'Siege%20Breakers/GL-28.svg', cat: 'Support' },
    { id: 'sup_cremator', name: 'B/FLAM-80 Cremator', code: [DOWN, DOWN, RIGHT, DOWN, UP, UP], img: 'Entrenched%20Division/Cremator.svg', cat: 'Support' },
    { id: 'sup_bulletstorm', name: 'MGX-42 Bullet Storm', code: [DOWN, LEFT, DOWN, RIGHT, UP, LEFT], img: 'Exo%20Experts/Bullet%20Storm.svg', cat: 'Support' },

    // Orbital Cannons
    { id: 'orb_gatling', name: 'Orbital Gatling Barrage', code: [RIGHT, DOWN, LEFT, UP, UP], img: 'Orbital%20Cannons/Orbital%20Gatling%20Barrage.svg', cat: 'Orbital' },
    { id: 'orb_airburst', name: 'Orbital Airburst Strike', code: [RIGHT, RIGHT, RIGHT], img: 'Orbital%20Cannons/Orbital%20Airburst%20Strike.svg', cat: 'Orbital' },
    { id: 'orb_120', name: 'Orbital 120MM HE Barrage', code: [RIGHT, RIGHT, DOWN, LEFT, RIGHT, DOWN], img: 'Orbital%20Cannons/Orbital%20120MM%20HE%20Barrage.svg', cat: 'Orbital' },
    { id: 'orb_380', name: 'Orbital 380MM HE Barrage', code: [RIGHT, DOWN, UP, UP, LEFT, DOWN, DOWN], img: 'Orbital%20Cannons/Orbital%20380MM%20HE%20Barrage.svg', cat: 'Orbital' },
    { id: 'orb_walking', name: 'Orbital Walking Barrage', code: [RIGHT, DOWN, RIGHT, DOWN, RIGHT, DOWN], img: 'Orbital%20Cannons/Orbital%20Walking%20Barrage.svg', cat: 'Orbital' },
    { id: 'orb_laser', name: 'Orbital Laser', code: [RIGHT, DOWN, UP, RIGHT, DOWN], img: 'Orbital%20Cannons/Orbital%20Laser.svg', cat: 'Orbital' },
    { id: 'orb_rail', name: 'Orbital Railcannon Strike', code: [RIGHT, UP, DOWN, DOWN, RIGHT], img: 'Orbital%20Cannons/Orbital%20Railcannon%20Strike.svg', cat: 'Orbital' },
    { id: 'orb_napalm', name: 'Orbital Napalm Barrage', code: [RIGHT, RIGHT, DOWN, LEFT, RIGHT, UP], img: 'Orbital%20Cannons/Orbital%20Napalm%20Barrage.svg', cat: 'Orbital' },
    { id: 'orb_meltagun', name: '40-K Meltagun', code: [DOWN, LEFT, UP, LEFT, LEFT, DOWN], img: 'Castellan%E2%80%99s%20Creed/40-K%20Meltagun.svg', cat: 'Orbital' },

    // Hangar (Eagles)
    { id: 'eag_straf', name: 'Eagle Strafing Run', code: [UP, RIGHT, RIGHT], img: 'Hangar/Eagle%20Strafing%20Run.svg', cat: 'Eagle' },
    { id: 'eag_air', name: 'Eagle Airstrike', code: [UP, RIGHT, DOWN, RIGHT], img: 'Hangar/Eagle%20Airstrike.svg', cat: 'Eagle' },
    { id: 'eag_clus', name: 'Eagle Cluster Bomb', code: [UP, RIGHT, DOWN, DOWN, RIGHT], img: 'Hangar/Eagle%20Cluster%20Bomb.svg', cat: 'Eagle' },
    { id: 'eag_nap', name: 'Eagle Napalm Airstrike', code: [UP, RIGHT, DOWN, UP], img: 'Hangar/Eagle%20Napalm%20Airstrike.svg', cat: 'Eagle' },
    { id: 'eag_smoke', name: 'Eagle Smoke Strike', code: [UP, RIGHT, UP, DOWN], img: 'Hangar/Eagle%20Smoke%20Strike.svg', cat: 'Eagle' },
    { id: 'eag_110', name: 'Eagle 110MM Rocket Pods', code: [UP, RIGHT, UP, LEFT], img: 'Hangar/Eagle%20110MM%20Rocket%20Pods.svg', cat: 'Eagle' },
    { id: 'eag_500', name: 'Eagle 500KG Bomb', code: [UP, RIGHT, DOWN, DOWN, DOWN], img: 'Hangar/Eagle%20500KG%20Bomb.svg', cat: 'Eagle' },
    { id: 'veh_fastrecon', name: 'M-102 Fast Reconnaissance Vehicle', code: [LEFT, DOWN, RIGHT, DOWN, RIGHT, DOWN, UP], img: 'Hangar/Fast%20Recon%20Vehicle.svg', cat: 'Robotics' },
    { id: 'veh_bastionmk', name: 'TD-220 Bastion MK XVI', code: [LEFT, DOWN, RIGHT, DOWN, LEFT, DOWN, UP, DOWN, UP], img: 'Siege%20Breakers/Bastion%20MK%20XVI.svg', cat: 'Robotics' },
    { id: 'veh_supplyfrv', name: 'M-103 Supply FRV', code: [LEFT, DOWN, LEFT, LEFT, DOWN, UP, RIGHT], img: 'Hangar/Supply%20FRV.svg', cat: 'Robotics' },
    { id: 'veh_incineratorfrv', name: 'M-104 Incinerator FRV', code: [LEFT, DOWN, RIGHT, LEFT, DOWN, UP, UP], img: 'Hangar/Incinerator%20FRV.svg', cat: 'Robotics' },

    // Bridge
    { id: 'bri_prec', name: 'Orbital Precision Strike', code: [RIGHT, RIGHT, UP], img: 'Bridge/Orbital%20Precision%20Strike.svg', cat: 'Bridge' },
    { id: 'bri_gas', name: 'Orbital Gas Strike', code: [RIGHT, RIGHT, DOWN, RIGHT], img: 'Bridge/Orbital%20Gas%20Strike.svg', cat: 'Bridge' },
    { id: 'bri_ems', name: 'Orbital EMS Strike', code: [RIGHT, RIGHT, LEFT, DOWN], img: 'Bridge/Orbital%20EMS%20Strike.svg', cat: 'Bridge' },
    { id: 'bri_smoke', name: 'Orbital Smoke Strike', code: [RIGHT, RIGHT, DOWN, UP], img: 'Bridge/Orbital%20Smoke%20Strike.svg', cat: 'Bridge' },
    { id: 'bri_hmg', name: 'HMG Emplacement', code: [DOWN, UP, LEFT, RIGHT, RIGHT, LEFT], img: 'Bridge/HMG%20Emplacement.svg', cat: 'Bridge' },
    { id: 'bri_shield', name: 'Shield Generator Relay', code: [DOWN, DOWN, LEFT, RIGHT, LEFT, RIGHT], img: 'Bridge/Shield%20Generator%20Relay.svg', cat: 'Bridge' },
    { id: 'bri_tesla', name: 'Tesla Tower', code: [DOWN, UP, RIGHT, UP, LEFT, RIGHT], img: 'Bridge/Tesla%20Tower.svg', cat: 'Bridge' },
    { id: 'bri_antitank', name: 'E/AT-12 Anti-Tank Emplacement', code: [DOWN, UP, LEFT, RIGHT, RIGHT, RIGHT], img: 'Urban%20Legends/Anti-Tank%20Emplacement.svg', cat: 'Bridge' },
    { id: 'bri_grenadierbat', name: 'E/GL-21 Grenadier Battlement', code: [DOWN, RIGHT, DOWN, LEFT, RIGHT], img: 'Bridge/Grenadier%20Battlement.svg', cat: 'Bridge' },

    // Engineering Bay
    { id: 'eng_mines', name: 'Anti-Personnel Minefield', code: [DOWN, LEFT, UP, RIGHT], img: 'Engineering%20Bay/Anti-Personnel%20Minefield.svg', cat: 'Engineering' },
    { id: 'eng_supply', name: 'Supply Pack', code: [DOWN, LEFT, DOWN, UP, UP, DOWN], img: 'Engineering%20Bay/Supply%20Pack.svg', cat: 'Engineering' },
    { id: 'eng_jump', name: 'Jump Pack', code: [DOWN, UP, UP, DOWN, UP], img: 'Hangar/Jump%20Pack.svg', cat: 'Engineering' },
    { id: 'eng_gl', name: 'Grenade Launcher', code: [DOWN, LEFT, UP, LEFT, DOWN], img: 'Engineering%20Bay/Grenade%20Launcher.svg', cat: 'Engineering' },
    { id: 'eng_laser', name: 'Laser Cannon', code: [DOWN, LEFT, DOWN, UP, LEFT], img: 'Engineering%20Bay/Laser%20Cannon.svg', cat: 'Engineering' },
    { id: 'eng_shield', name: 'Shield Generator Pack', code: [DOWN, UP, LEFT, RIGHT, LEFT, RIGHT], img: 'Engineering%20Bay/Shield%20Generator%20Pack.svg', cat: 'Engineering' },
    { id: 'eng_arc', name: 'Arc Thrower', code: [DOWN, RIGHT, DOWN, UP, LEFT, LEFT], img: 'Engineering%20Bay/Arc%20Thrower.svg', cat: 'Engineering' },
    { id: 'eng_gasmines', name: 'MD-8 Gas Mines', code: [DOWN, LEFT, LEFT, RIGHT], img: 'Engineering%20Bay/Gas%20Mine.svg', cat: 'Engineering' },
    { id: 'eng_antitankmines', name: 'MD-17 Anti-Tank Mines', code: [DOWN, LEFT, UP, UP], img: 'Engineering%20Bay/Anti-Tank%20Mines.svg', cat: 'Engineering' },
    { id: 'eng_incendiarymines', name: 'MD-I4 Incendiary Mines', code: [DOWN, LEFT, LEFT, DOWN], img: 'Engineering%20Bay/Incendiary%20Mines.svg', cat: 'Engineering' },
    { id: 'eng_portablehellbomb', name: 'B-100 Portable Hellbomb', code: [DOWN, RIGHT, UP, UP, UP], img: 'Servants%20of%20Freedom/Hellbomb%20Portable.svg', cat: 'Engineering' },
    { id: 'eng_directionalshieldpack', name: 'SH-51 Directional Shield', code: [DOWN, UP, LEFT, RIGHT, UP, UP], img: 'Urban%20Legends/Directional%20Shield.svg', cat: 'Engineering' },
    { id: 'eng_warppack', name: 'LIFT-182 Warp Pack', code: [DOWN, LEFT, RIGHT, DOWN, LEFT, RIGHT], img: 'Control%20Group/Warp%20Pack.svg', cat: 'Engineering' },
    { id: 'eng_hoverpack', name: 'LIFT-860 Hover Pack', code: [DOWN, UP, UP, DOWN, LEFT, RIGHT], img: 'Borderline%20Justice/Hover%20Pack.svg', cat: 'Engineering' },

    // Robotics Workshop
    { id: 'rob_mg', name: 'Machine Gun Sentry', code: [DOWN, UP, RIGHT, RIGHT, UP], img: 'Robotics%20Workshop/Machine%20Gun%20Sentry.svg', cat: 'Robotics' },
    { id: 'rob_gat', name: 'Gatling Sentry', code: [DOWN, UP, RIGHT, LEFT], img: 'Robotics%20Workshop/Gatling%20Sentry.svg', cat: 'Robotics' },
    { id: 'rob_mort', name: 'Mortar Sentry', code: [DOWN, UP, RIGHT, RIGHT, DOWN], img: 'Robotics%20Workshop/Mortar%20Sentry.svg', cat: 'Robotics' },
    { id: 'rob_guarddog', name: 'Guard Dog', code: [DOWN, UP, LEFT, UP, RIGHT, DOWN], img: 'Robotics%20Workshop/Guard%20Dog.svg', cat: 'Robotics' },
    { id: 'rob_rover', name: 'Guard Dog Rover', code: [DOWN, UP, LEFT, UP, RIGHT, RIGHT], img: 'Engineering%20Bay/Guard%20Dog%20Rover.svg', cat: 'Robotics' },
    { id: 'rob_autoc', name: 'Autocannon Sentry', code: [DOWN, UP, RIGHT, UP, LEFT, UP], img: 'Robotics%20Workshop/Autocannon%20Sentry.svg', cat: 'Robotics' },
    { id: 'rob_rock', name: 'Rocket Sentry', code: [DOWN, UP, RIGHT, RIGHT, LEFT], img: 'Robotics%20Workshop/Rocket%20Sentry.svg', cat: 'Robotics' },
    { id: 'rob_ems', name: 'EMS Mortar Sentry', code: [DOWN, UP, RIGHT, DOWN, RIGHT], img: 'Robotics%20Workshop/EMS%20Mortar%20Sentry.svg', cat: 'Robotics' },
    { id: 'rob_gasmortar', name: 'A/GM-17 Gas Mortar Sentry', code: [DOWN, UP, RIGHT, DOWN, LEFT], img: 'Entrenched%20Division/Gas%20Mortar%20Sentry.svg', cat: 'Robotics' },
    { id: 'rob_emancipatorexosuit', name: 'EXO-49 Emancipator Exosuit', code: [LEFT, DOWN, RIGHT, UP, LEFT, DOWN, UP], img: 'Robotics%20Workshop/Emancipator%20Exosuit.svg', cat: 'Robotics' },
    { id: 'rob_patriotexosuit', name: 'EXO-45 Patriot Exosuit', code: [LEFT, DOWN, RIGHT, UP, LEFT, DOWN, DOWN], img: 'Robotics%20Workshop/Patriot%20Exosuit.svg', cat: 'Robotics' },
    { id: 'rob_hotdogrover', name: "AX/FLAM-75 'Guard Dog' Hot Dog", code: [DOWN, UP, LEFT, UP, LEFT, LEFT], img: 'Python%20Commandos/Guard%20Dog%20Hot%20Dog.svg', cat: 'Robotics' },
    { id: 'rob_flamesentry', name: 'A/FLAM-40 Flame Sentry', code: [DOWN, UP, RIGHT, DOWN, UP, UP], img: 'Urban%20Legends/Flame%20Sentry.svg', cat: 'Robotics' },
    { id: 'rob_lasersentry', name: 'A/LAS-98 Laser Sentry', code: [DOWN, UP, RIGHT, DOWN, UP, RIGHT], img: 'Control%20Group/Laser%20Sentry.svg', cat: 'Robotics' },
    { id: 'rob_dogbreath', name: "AX/TX-13 'Guard Dog' Dog Breath", code: [DOWN, UP, LEFT, UP, RIGHT, UP], img: 'Chemical%20Agents/Guard%20Dog%20Breath.svg', cat: 'Robotics' },
    { id: 'rob_arcdog', name: 'AX/ARC-3 Guard Dog K-9', code: [DOWN, UP, LEFT, UP, RIGHT, LEFT], img: 'Force%20of%20Law/Guard%20Dog%20K-9.svg', cat: 'Robotics' },
    { id: 'rob_breakthroughexo', name: 'EXO-55 Breakthrough Exosuit', code: [LEFT, DOWN, RIGHT, LEFT, RIGHT, DOWN, UP], img: 'Exo%20Experts/Breakthrough%20Exosuit.svg', cat: 'Robotics' },
    { id: 'rob_lumbererexo', name: 'EXO-51 Lumberer Exosuit', code: [LEFT, DOWN, RIGHT, UP, RIGHT, LEFT, UP], img: 'Exo%20Experts/Lumberer%20Exosuit.svg', cat: 'Robotics' }
  ];

  const GameConfig = {
    BASE_URL,
    UP,
    DOWN,
    LEFT,
    RIGHT,
    GAME_CONFIG,
    INFINICODE_CONFIG,
    DEFAULT_AUDIO,
    DEFAULT_KEYBINDS,
    CAPTCHA_SYMBOLS,
    CLASSIC_THEMES,
    CLASSIC_DB
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = GameConfig;
  }
  globalScope.GameConfig = GameConfig;
})(typeof window !== 'undefined' ? window : globalThis);
