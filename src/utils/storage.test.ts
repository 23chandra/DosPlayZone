import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildBackupBundle,
  clearRecentGames,
  DEFAULT_KEYBINDINGS,
  formatKeyCodeLabel,
  getFavoriteIds,
  getKeybindings,
  getRecentGames,
  recordRecentGame,
  resetKeybindings,
  saveKeybindings,
  toggleFavoriteId,
  validateBackupBundle,
  type KeyValueStore,
} from './storage';

function createMemoryStore(): KeyValueStore {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      map.set(k, v);
    },
    removeItem: (k) => {
      map.delete(k);
    },
  };
}

test('favorites toggle adds and removes IDs cleanly', () => {
  const store = createMemoryStore();
  assert.deepEqual(getFavoriteIds(store), []);

  const first = toggleFavoriteId('doom-1993', store);
  assert.equal(first.isFavorite, true);
  assert.deepEqual(first.favorites, ['doom-1993']);

  const second = toggleFavoriteId('pinball-xp', store);
  assert.equal(second.isFavorite, true);
  assert.equal(second.favorites.length, 2);

  const removed = toggleFavoriteId('doom-1993', store);
  assert.equal(removed.isFavorite, false);
  assert.deepEqual(removed.favorites, ['pinball-xp']);
});

test('recent games records play counts, deduplicates, and preserves MRU order', () => {
  const store = createMemoryStore();
  recordRecentGame(
    {
      id: 'doom-1993',
      title: 'DOOM (1993)',
      system: 'dos',
      systemName: 'MS-DOS',
      coverImage: '/images/covers/doom-1993.jpg',
    },
    store,
    1000
  );
  recordRecentGame(
    {
      id: 'pinball-xp',
      title: '3D Pinball: Space Cadet',
      system: 'winxp',
      systemName: 'Windows XP',
      coverImage: '/images/covers/pinball-space-cadet.jpg',
    },
    store,
    2000
  );
  const list = recordRecentGame(
    {
      id: 'doom-1993',
      title: 'DOOM (1993)',
      system: 'dos',
      systemName: 'MS-DOS',
      coverImage: '/images/covers/doom-1993.jpg',
    },
    store,
    3000
  );

  assert.equal(list.length, 2);
  assert.equal(list[0].id, 'doom-1993');
  assert.equal(list[0].playCount, 2);
  assert.equal(list[1].id, 'pinball-xp');

  clearRecentGames(store);
  assert.deepEqual(getRecentGames(store), []);
});

test('keybindings save, merge, format, and reset defaults', () => {
  const store = createMemoryStore();
  assert.deepEqual(getKeybindings(store), DEFAULT_KEYBINDINGS);

  const updated = saveKeybindings(
    {
      ...DEFAULT_KEYBINDINGS,
      dos: { ...DEFAULT_KEYBINDINGS.dos, up: 'KeyW', fire: 'KeyJ' },
    },
    store
  );
  assert.equal(updated.dos.up, 'KeyW');
  assert.equal(formatKeyCodeLabel('KeyW'), 'W');
  assert.equal(formatKeyCodeLabel('ControlLeft'), 'L-Ctrl');

  const reset = resetKeybindings(store);
  assert.equal(reset.dos.up, 'ArrowUp');
});

test('backup bundle builds and validates save data cleanly', () => {
  const store = createMemoryStore();
  toggleFavoriteId('doom-1993', store);
  const bundle = buildBackupBundle(
    [
      {
        slotId: 'slot-1',
        gameId: 'doom-1993',
        gameTitle: 'DOOM (1993)',
        system: 'dos',
        savedAt: 123456,
      },
    ],
    store
  );
  const parsed = validateBackupBundle(JSON.parse(JSON.stringify(bundle)));
  assert.ok(parsed);
  assert.deepEqual(parsed.favorites, ['doom-1993']);
  assert.equal(parsed.saveSlots.length, 1);
  assert.equal(validateBackupBundle({ version: 99 }), null);
});
