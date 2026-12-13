import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import allGames, { getGamesBySystem, ndsGames, javaGames } from '../data/index';
import {
  filterAndSortGames,
  getHomepageCuration,
  getSimilarGames,
  parsePlaysCount,
  searchCommandPalette,
} from './catalog';

test('catalog contains valid Nintendo DS and Java (J2ME) games with unique IDs and covers', () => {
  const ids = allGames.map((g) => g.id);
  const uniqueIds = new Set(ids);
  assert.equal(ids.length, uniqueIds.size, 'All game IDs must be unique');
  assert.ok(ndsGames.length >= 10, 'NDS catalog should include curated titles');
  assert.ok(javaGames.length > 0, 'Java catalog should not be empty');
  assert.ok(
    allGames.every((g) => g.system === 'java' || g.system === 'nds'),
    'Every game in the catalog must belong to java or nds'
  );
  assert.equal(getGamesBySystem('nds').length, ndsGames.length);
  assert.equal(getGamesBySystem('java').length, javaGames.length);

  const dscraft = allGames.find((g) => g.id === 'ds-craft-nds');
  assert.ok(dscraft, 'ds-craft-nds should exist');
  assert.equal(dscraft.requiresRom, false);
  assert.equal(dscraft.romUrl, '/games/nds/ds-craft.nds');

  const gta = allGames.find((g) => g.id === 'gta-chinatown-wars-nds');
  assert.ok(gta, 'gta-chinatown-wars-nds should exist');
  assert.equal(gta.system, 'nds');
  assert.equal(gta.requiresRom, false);
  assert.ok(
    gta.romUrl && gta.romUrl.includes('grand-theft-auto-chinatown-wars-europe') && gta.romUrl.endsWith('.zip'),
    'gta-chinatown-wars-nds should point to Archive.org ZIP ROM URL'
  );

  const imyours = ndsGames.filter((g) => g.romUrl?.startsWith('https://cors.archive.org/cors/imyours_202105/'));
  assert.equal(imyours.length, 60, 'All 60 imyours_202105 NDS ROMs should be configured for instant browser download');
  for (const g of imyours) {
    assert.equal(g.requiresRom, false, `${g.id} must have requiresRom: false`);
    assert.ok(g.romUrl?.endsWith('.nds'), `${g.id} romUrl should point to a .nds file`);
    const coverPath = path.join(process.cwd(), 'public', g.coverImage.replace(/^\//, ''));
    assert.ok(fs.existsSync(coverPath), `Missing cover image for ${g.id}: ${coverPath}`);
  }

  const bounce = allGames.find((g) => g.id === 'bounce-tales');
  assert.ok(bounce, 'bounce-tales should exist');
  assert.equal(bounce.coverImage, '/images/covers/java/bounce-tales.jpg');
});

test('parsePlaysCount parses k, m, and numeric formats accurately', () => {
  assert.equal(parsePlaysCount('46.2k plays'), 46200);
  assert.equal(parsePlaysCount('1.5m plays'), 1500000);
  assert.equal(parsePlaysCount('850 plays'), 850);
  assert.equal(parsePlaysCount(undefined), 0);
});

test('filterAndSortGames filters by system, era, genre, and favorites', () => {
  const ndsFiltered = filterAndSortGames(allGames, { system: 'nds' });
  assert.equal(ndsFiltered.length, ndsGames.length);
  assert.ok(ndsFiltered.every((g) => g.system === 'nds'));

  const goldenMobile = filterAndSortGames(allGames, { era: '2001-2008' });
  assert.ok(goldenMobile.length > 0, '2001-2008 era should return classic J2ME games');
  assert.ok(goldenMobile.every((g) => g.era === '2001-2008'));

  const favSet = new Set(['ds-craft-nds', 'bounce-tales']);
  const favs = filterAndSortGames(allGames, {
    favoritesOnly: true,
    favoriteIds: favSet,
  });
  assert.equal(favs.length, 2);

  const instantNds = filterAndSortGames(allGames, { system: 'nds', instantOnly: true });
  assert.ok(instantNds.length >= 10, 'At least 10 instant-play NDS titles should be available');
  assert.ok(instantNds.every((g) => !g.requiresRom && Boolean(g.romUrl)));
});

test('getHomepageCuration produces distinct non-overlapping NDS Spotlight, Top Popular, and New on Site sections', () => {
  const curation = getHomepageCuration(allGames);
  assert.equal(curation.ndsSpotlight.length, 8);
  assert.ok(
    curation.ndsSpotlight.every((g) => g.system === 'nds' && !g.requiresRom),
    'All homepage NDS spotlight items must be instant-play without requiring user ROM upload'
  );
  assert.equal(curation.topPopular.length, 4);
  assert.equal(curation.newOnSite.length, 4);

  const popularIds = new Set(curation.topPopular.map((g) => g.id));
  for (const item of curation.newOnSite) {
    assert.equal(
      popularIds.has(item.id),
      false,
      `New on Site item ${item.id} must not overlap with Top Popular Classics`
    );
  }
});

test('searchCommandPalette finds both NDS and Java games by prefix', () => {
  const ndsResults = searchCommandPalette(allGames, 'mario kart', 5);
  assert.ok(ndsResults.length >= 1);
  assert.ok(ndsResults.some((g) => g.system === 'nds'));

  const javaResults = searchCommandPalette(allGames, 'bounce', 5);
  assert.ok(javaResults.length >= 1);
  assert.equal(javaResults[0].id, 'bounce-tales');
});

test('getSimilarGames never includes the target game itself', () => {
  const bounce = allGames.find((g) => g.id === 'bounce-tales')!;
  const similar = getSimilarGames(allGames, bounce, 4);
  assert.equal(similar.length, 4);
  assert.ok(similar.every((g) => g.id !== bounce.id));
});
