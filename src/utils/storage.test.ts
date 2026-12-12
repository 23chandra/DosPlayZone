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

  const first = toggleFavoriteId('bounce-tales', store);
  assert.equal(first.isFavorite, true);
  assert.deepEqual(first.favorites, ['bounce-tales']);

  const second = toggleFavoriteId('hero-of-sparta', store);
  assert.equal(second.isFavorite, true);
  assert.equal(second.favorites.length, 2);

  const removed = toggleFavoriteId('bounce-tales', store);
  assert.equal(removed.isFavorite, false);
  assert.deepEqual(removed.favorites, ['hero-of-sparta']);
});

test('recent games records play counts, deduplicates, and preserves MRU order', () => {
  const store = createMemoryStore();
  recordRecentGame(
    {
      id: 'bounce-tales',
      title: 'Bounce Tales (Nokia)',
      system: 'java',
      systemName: 'Java (J2ME)',
      coverImage: '/images/covers/java/bounce-tales.jpg',
    },
    store,
    1000
  );
  recordRecentGame(
    {
      id: 'hero-of-sparta',
      title: 'Hero of Sparta',
      system: 'java',
      systemName: 'Java (J2ME)',
      coverImage: '/images/covers/java/hero-of-sparta.jpg',
    },
    store,
    2000
  );
  const list = recordRecentGame(
    {
      id: 'bounce-tales',
      title: 'Bounce Tales (Nokia)',
      system: 'java',
      systemName: 'Java (J2ME)',
      coverImage: '/images/covers/java/bounce-tales.jpg',
    },
    store,
    3000
  );

  assert.equal(list.length, 2);
  assert.equal(list[0].id, 'bounce-tales');
  assert.equal(list[0].playCount, 2);
  assert.equal(list[1].id, 'hero-of-sparta');

  clearRecentGames(store);
  assert.deepEqual(getRecentGames(store), []);
});

test('keybindings save, merge, format, and reset defaults for both Java and NDS', () => {
  const store = createMemoryStore();
  assert.deepEqual(getKeybindings(store), DEFAULT_KEYBINDINGS);

  const updated = saveKeybindings(
    {
      ...DEFAULT_KEYBINDINGS,
      java: { ...DEFAULT_KEYBINDINGS.java, up: 'KeyW', fire: 'KeyJ' },
      nds: { ...DEFAULT_KEYBINDINGS.nds, a: 'KeyK', mic: 'KeyN' },
    },
    store
  );
  assert.equal(updated.java.up, 'KeyW');
  assert.equal(updated.nds.a, 'KeyK');
  assert.equal(updated.nds.mic, 'KeyN');
  assert.equal(formatKeyCodeLabel('KeyW'), 'W');
  assert.equal(formatKeyCodeLabel('ControlLeft'), 'L-Ctrl');

  const reset = resetKeybindings(store);
  assert.equal(reset.java.up, 'ArrowUp');
  assert.equal(reset.nds.a, 'KeyX');
});

test('backup bundle builds and validates save data cleanly (including legacy Java-only backups)', () => {
  const store = createMemoryStore();
  toggleFavoriteId('bounce-tales', store);
  const bundle = buildBackupBundle(
    [
      {
        slotId: 'slot-1',
        gameId: 'mario-kart-ds',
        gameTitle: 'Mario Kart DS',
        system: 'nds',
        savedAt: 123456,
        payloadBase64: 'AAAA',
      },
    ],
    store
  );
  const parsed = validateBackupBundle(JSON.parse(JSON.stringify(bundle)));
  assert.ok(parsed);
  assert.deepEqual(parsed.favorites, ['bounce-tales']);
  assert.equal(parsed.saveSlots.length, 1);
  assert.equal(parsed.keybindings.nds.a, DEFAULT_KEYBINDINGS.nds.a);

  const legacy = validateBackupBundle({
    version: 1,
    favorites: ['bounce-tales'],
    recents: [],
    keybindings: { java: { ...DEFAULT_KEYBINDINGS.java, fire: 'Space' } },
    saveSlots: [],
  });
  assert.ok(legacy);
  assert.equal(legacy.keybindings.java.fire, 'Space');
  assert.equal(legacy.keybindings.nds.a, DEFAULT_KEYBINDINGS.nds.a);
  assert.equal(validateBackupBundle({ version: 99 }), null);
});
