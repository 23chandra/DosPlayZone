#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';

const rootDir = process.cwd();
const ndsCatalogPath = path.join(rootDir, 'src', 'data', 'nds.json');
const outDir = path.join(rootDir, 'public', 'images', 'covers', 'nds');

fs.mkdirSync(outDir, { recursive: true });

const PALETTES = {
  'ds-craft-nds': ['#0f291e', '#166534', '#22c55e', 'VOXEL SANDBOX'],
  'aperture-science-ds': ['#0b192c', '#0369a1', '#38bdf8', 'TEST CHAMBER'],
  'flappy-bird-ds': ['#0c2b33', '#0e7490', '#facc15', 'ARCADE TAP'],
  'breaking-bad-ds': ['#0f2419', '#15803d', '#86efac', 'STORY EDITION'],
  'better-call-saul-ds': ['#2a1414', '#b91c1c', '#fbbf24', 'VISUAL NOVEL'],
  'parking-rampage-ds': ['#1f1a09', '#b45309', '#facc15', 'PUZZLE TRAFFIC'],
  'powder-ds': ['#161124', '#5b21b6', '#a78bfa', 'DUNGEON RPG'],
  'blimp-chicken-ds': ['#0b222e', '#0369a1', '#38bdf8', '3D AIRSHIP'],
  'white-space-ds': ['#141418', '#3f3f46', '#f4f4f5', 'INDIE SKETCH RPG'],
  'tic-tac-ds': ['#0c2521', '#0d9488', '#5eead4', 'BOARD STRATEGY'],
  'mario-kart-ds': ['#1e1b4b', '#dc2626', '#facc15', 'NITRO GRAND PRIX'],
  'new-super-mario-bros-nds': ['#172554', '#e11d48', '#f59e0b', '2.5D PLATFORMER'],
  'pokemon-platinum-nds': ['#18181b', '#475569', '#38bdf8', 'DISTORTION WORLD'],
  'pokemon-heartgold-nds': ['#2a1805', '#b45309', '#fbbf24', 'JOHTO EDITION'],
  'pokemon-black-2-nds': ['#09090b', '#1d4ed8', '#60a5fa', 'UNOVA SEQUEL'],
  'gta-chinatown-wars-nds': ['#271608', '#c2410c', '#fb923c', 'LIBERTY CITY'],
  'castlevania-dawn-of-sorrow-nds': ['#1f0b24', '#7e22ce', '#f43f5e', 'GOTHIC CASTLE'],
  'chrono-trigger-nds': ['#172554', '#0284c7', '#fbbf24', 'TIME TRAVEL RPG'],
  'zelda-phantom-hourglass-nds': ['#08241d', '#0f766e', '#fde047', 'GREAT SEA'],
  'phoenix-wright-ace-attorney-nds': ['#111827', '#1d4ed8', '#ef4444', 'COURTROOM'],
  'mario-luigi-bowsers-inside-story-nds': ['#241118', '#b91c1c', '#fb923c', 'ACTION RPG'],
  'advance-wars-dual-strike-nds': ['#0f291e', '#15803d', '#f97316', 'TACTICAL OPS'],
  'kirby-super-star-ultra-nds': ['#2e1028', '#db2777', '#fbcfe8', 'STAR ALLIES'],
  'metroid-prime-hunters-nds': ['#18122b', '#b45309', '#22d3ee', '3D SCI-FI FPS'],
  'professor-layton-curious-village-nds': ['#251c12', '#78350f', '#fbbf24', 'MYSTERY PUZZLES'],
  'dragon-quest-ix-nds': ['#0f172a', '#2563eb', '#facc15', 'STARRY SKIES'],
  'animal-crossing-wild-world-nds': ['#0d2b1d', '#16a34a', '#a3e635', 'VILLAGE LIFE'],
  'super-mario-64-ds': ['#1e1b4b', '#2563eb', '#ef4444', '150 POWER STARS'],
  'ben-10-protector-of-earth-nds': ['#071f10', '#15803d', '#4ade80', 'OMNITRIX HERO'],
  'ben-10-alien-force-nds': ['#051f14', '#166534', '#22c55e', 'ALIEN FORCE'],
  'ben-10-vilgax-attacks-nds': ['#091e12', '#0f766e', '#4ade80', 'VILGAX ATTACKS'],
  'ben-10-cosmic-destruction-nds': ['#061914', '#047857', '#84cc16', 'ULTIMATRIX'],
  'ben-10-galactic-racing-nds': ['#0b1e10', '#16a34a', '#a3e635', 'GALACTIC GP'],
  'ben-10-omniverse-nds': ['#071a0e', '#15803d', '#22c55e', 'OMNIVERSE'],
  'ben-10-omniverse-2-nds': ['#081d13', '#0d9488', '#4ade80', 'INCURSEAN WAR'],
};

function escapeXml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function wrapTitle(title) {
  const words = title.split(' ');
  const lines = [];
  let current = '';
  for (const w of words) {
    if ((current + ' ' + w).trim().length <= 18) {
      current = (current + ' ' + w).trim();
    } else {
      if (current) lines.push(current);
      current = w;
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, 3);
}

const games = JSON.parse(fs.readFileSync(ndsCatalogPath, 'utf8'));

for (const game of games) {
  const [bgA, bgB, accent, tagText] = PALETTES[game.id] || ['#111827', '#0075ff', '#60a5fa', 'NINTENDO DS'];
  const lines = wrapTitle(game.title);
  const startY = lines.length === 1 ? 185 : lines.length === 2 ? 168 : 152;
  const titleSvg = lines
    .map(
      (line, idx) =>
        `<text x="36" y="${startY + idx * 34}" font-family="Inter, system-ui, -apple-system, sans-serif" font-size="28" font-weight="800" letter-spacing="-0.8" fill="#ffffff">${escapeXml(line)}</text>`
    )
    .join('\n  ');

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 320" width="480" height="320">
  <defs>
    <linearGradient id="bg_${game.id}" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#09090b"/>
      <stop offset="55%" stop-color="${bgA}"/>
      <stop offset="100%" stop-color="${bgB}"/>
    </linearGradient>
    <radialGradient id="glow_${game.id}" cx="82%" cy="24%" r="55%">
      <stop offset="0%" stop-color="${accent}" stop-opacity="0.34"/>
      <stop offset="100%" stop-color="${accent}" stop-opacity="0"/>
    </radialGradient>
    <pattern id="dots_${game.id}" x="0" y="0" width="24" height="24" patternUnits="userSpaceOnUse">
      <circle cx="2" cy="2" r="1" fill="#ffffff" fill-opacity="0.06"/>
    </pattern>
  </defs>

  <rect width="480" height="320" fill="url(#bg_${game.id})"/>
  <rect width="480" height="320" fill="url(#dots_${game.id})"/>
  <rect width="480" height="320" fill="url(#glow_${game.id})"/>

  <!-- Subtle Dual-Screen NDS Silhouette -->
  <g transform="translate(332, 34)" opacity="0.24">
    <rect x="0" y="0" width="112" height="72" rx="8" fill="#000000" stroke="#ffffff" stroke-width="2"/>
    <rect x="8" y="8" width="96" height="56" rx="4" fill="${accent}" fill-opacity="0.22"/>
    <rect x="16" y="78" width="80" height="4" rx="2" fill="#ffffff"/>
    <rect x="0" y="88" width="112" height="72" rx="8" fill="#000000" stroke="#ffffff" stroke-width="2"/>
    <rect x="8" y="96" width="96" height="56" rx="4" fill="${accent}" fill-opacity="0.14"/>
  </g>

  <!-- Top System Pill -->
  <rect x="36" y="34" width="142" height="26" rx="13" fill="#000000" fill-opacity="0.55" stroke="#ffffff" stroke-opacity="0.18"/>
  <circle cx="52" cy="47" r="4" fill="${accent}"/>
  <text x="64" y="51" font-family="Inter, system-ui, -apple-system, sans-serif" font-size="11" font-weight="700" letter-spacing="0.8" fill="#ffffff">NINTENDO DS</text>

  <!-- Sub-label -->
  <text x="36" y="132" font-family="Inter, system-ui, -apple-system, sans-serif" font-size="11" font-weight="700" letter-spacing="1.8" fill="${accent}">${escapeXml(tagText)}</text>

  <!-- Main Title -->
  ${titleSvg}

  <!-- Bottom Metadata Bar -->
  <line x1="36" y1="264" x2="444" y2="264" stroke="#ffffff" stroke-opacity="0.14"/>
  <text x="36" y="290" font-family="Inter, system-ui, -apple-system, sans-serif" font-size="12" font-weight="600" fill="#d4d4d8">${escapeXml(game.genre)} • ${escapeXml(String(game.year))}</text>
  <rect x="362" y="274" width="82" height="24" rx="6" fill="${accent}" fill-opacity="0.22" stroke="${accent}" stroke-opacity="0.55"/>
  <text x="403" y="290" text-anchor="middle" font-family="Inter, system-ui, -apple-system, sans-serif" font-size="10.5" font-weight="700" fill="#ffffff">${game.requiresRom ? 'NDS ROM' : 'INSTANT'}</text>
</svg>
`;
  fs.writeFileSync(path.join(outDir, `${game.id}.svg`), svg, 'utf8');
}

console.log(`Generated ${games.length} NDS SVG covers in public/images/covers/nds/`);
