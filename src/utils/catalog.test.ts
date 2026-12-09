import test from 'node:test';
import assert from 'node:assert/strict';
import allGames from '../data/index';
import {
  filterAndSortGames,
  getHomepageCuration,
  getSimilarGames,
  parsePlaysCount,
  searchCommandPalette,
} from './catalog';

test('catalog contains zero duplicate game IDs and authentic fixed covers', () => {
  const ids = allGames.map((g) => g.id);
  const uniqueIds = new Set(ids);
  assert.equal(ids.length, uniqueIds.size, 'All game IDs must be unique');

  const doom = allGames.find((g) => g.id === 'doom-1993');
  assert.ok(doom, 'doom-1993 should exist');
  assert.equal(doom.coverImage, '/images/covers/doom-1993.jpg');

  const pacman = allGames.find((g) => g.id === 'pacman-dos');
  assert.ok(pacman, 'pacman-dos should exist');
  assert.equal(pacman.coverImage, '/images/covers/pacman-classic.jpg');

  const duplicateDoom = allGames.find((g) => g.id === 'doom_dos');
  assert.equal(duplicateDoom, undefined, 'duplicate archive.org doom_dos should be removed');
});

test('parsePlaysCount parses k, m, and numeric formats accurately', () => {
  assert.equal(parsePlaysCount('46.2k plays'), 46200);
  assert.equal(parsePlaysCount('1.5m plays'), 1500000);
  assert.equal(parsePlaysCount('850 plays'), 850);
  assert.equal(parsePlaysCount(undefined), 0);
});

test('filterAndSortGames filters by era 1980-1988, system, and favorites', () => {
  const goldenEra = filterAndSortGames(allGames, { era: '1980-1988' });
  assert.ok(goldenEra.length > 0, '1980-1988 era should return classic games');
  assert.ok(goldenEra.every((g) => g.era === '1980-1988'));

  const favSet = new Set(['doom-1993', 'pinball-xp']);
  const favs = filterAndSortGames(allGames, {
    favoritesOnly: true,
    favoriteIds: favSet,
  });
  assert.equal(favs.length, 2);
});

test('getHomepageCuration produces distinct non-overlapping Top Popular and New on Site sections', () => {
  const curation = getHomepageCuration(allGames);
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

test('searchCommandPalette prioritizes exact/prefix title matches', () => {
  const results = searchCommandPalette(allGames, 'doom', 5);
  assert.ok(results.length >= 1);
  assert.equal(results[0].id, 'doom-1993');
});

test('getSimilarGames never includes the target game itself', () => {
  const doom = allGames.find((g) => g.id === 'doom-1993')!;
  const similar = getSimilarGames(allGames, doom, 4);
  assert.equal(similar.length, 4);
  assert.ok(similar.every((g) => g.id !== doom.id));
});
