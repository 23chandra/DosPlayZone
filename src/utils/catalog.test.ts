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

test('catalog contains only Java (J2ME) games with unique IDs and authentic covers', () => {
  const ids = allGames.map((g) => g.id);
  const uniqueIds = new Set(ids);
  assert.equal(ids.length, uniqueIds.size, 'All game IDs must be unique');
  assert.ok(allGames.length > 0, 'Catalog should not be empty');
  assert.ok(
    allGames.every((g) => g.system === 'java'),
    'Every game in the catalog must be a Java (J2ME) title'
  );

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

test('filterAndSortGames filters by era, genre, and favorites', () => {
  const goldenMobile = filterAndSortGames(allGames, { era: '2001-2008' });
  assert.ok(goldenMobile.length > 0, '2001-2008 era should return classic J2ME games');
  assert.ok(goldenMobile.every((g) => g.era === '2001-2008'));

  const favSet = new Set(['bounce-tales', 'hero-of-sparta']);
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
  const results = searchCommandPalette(allGames, 'bounce', 5);
  assert.ok(results.length >= 1);
  assert.equal(results[0].id, 'bounce-tales');
});

test('getSimilarGames never includes the target game itself', () => {
  const bounce = allGames.find((g) => g.id === 'bounce-tales')!;
  const similar = getSimilarGames(allGames, bounce, 4);
  assert.equal(similar.length, 4);
  assert.ok(similar.every((g) => g.id !== bounce.id));
});
