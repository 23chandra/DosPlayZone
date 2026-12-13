import type { GameItem } from '../data/index';

export interface CatalogFilterOptions {
  system?: string;
  genre?: string;
  era?: string;
  tag?: string;
  search?: string;
  favoritesOnly?: boolean;
  instantOnly?: boolean;
  favoriteIds?: ReadonlySet<string>;
  sort?: 'popular' | 'rating' | 'newest' | 'oldest' | 'az';
}

export function parsePlaysCount(plays?: string): number {
  if (!plays) return 0;
  const cleaned = plays.toLowerCase().replace(/,/g, '').trim();
  const match = cleaned.match(/([\d.]+)\s*([km])?/);
  if (!match) return 0;
  const num = parseFloat(match[1]);
  if (Number.isNaN(num)) return 0;
  if (match[2] === 'm') return Math.round(num * 1_000_000);
  if (match[2] === 'k') return Math.round(num * 1_000);
  return Math.round(num);
}

export function matchesSearchQuery(game: GameItem, rawQuery: string): boolean {
  const query = rawQuery.trim().toLowerCase();
  if (!query) return true;
  const haystack = [
    game.title,
    game.systemName,
    game.system,
    game.genre,
    game.description,
    String(game.year),
    ...(game.tags || []),
  ]
    .join(' ')
    .toLowerCase();

  return query.split(/\s+/).every((token) => haystack.includes(token));
}

export function filterAndSortGames(
  games: readonly GameItem[],
  opts: CatalogFilterOptions = {}
): GameItem[] {
  const {
    system = 'all',
    genre = 'all',
    era = 'all',
    tag = '',
    search = '',
    favoritesOnly = false,
    instantOnly = false,
    favoriteIds = new Set<string>(),
    sort = 'popular',
  } = opts;

  const normalizedTag = tag.trim().toLowerCase();

  const filtered = games.filter((g) => {
    if (system && system !== 'all' && g.system !== system) return false;
    if (genre && genre !== 'all' && g.genreCategory !== genre) return false;
    if (era && era !== 'all' && g.era !== era) return false;
    if (favoritesOnly && !favoriteIds.has(g.id)) return false;
    if (instantOnly && g.requiresRom) return false;
    if (normalizedTag) {
      const hasTag = (g.tags || []).some((t) =>
        t.toLowerCase().includes(normalizedTag)
      );
      if (!hasTag && !g.genre.toLowerCase().includes(normalizedTag)) {
        return false;
      }
    }
    if (search && !matchesSearchQuery(g, search)) return false;
    return true;
  });

  const sorted = [...filtered];
  sorted.sort((a, b) => {
    if (sort === 'az') return a.title.localeCompare(b.title);
    if (sort === 'rating') return parseFloat(b.rating) - parseFloat(a.rating);
    if (sort === 'newest') return b.year - a.year;
    if (sort === 'oldest') return a.year - b.year;
    // default 'popular': local/featured playable titles slightly prioritized alongside play counts
    const playsDiff = parsePlaysCount(b.plays) - parsePlaysCount(a.plays);
    if (playsDiff !== 0) return playsDiff;
    return parseFloat(b.rating) - parseFloat(a.rating);
  });

  return sorted;
}

export function searchCommandPalette(
  games: readonly GameItem[],
  query: string,
  limit = 12
): GameItem[] {
  const trimmed = query.trim().toLowerCase();
  if (!trimmed) {
    // Return balanced NDS & Java featured highlights when query is empty
    const ndsInstant = games.filter((g) => g.system === 'nds' && !g.requiresRom);
    const ndsFeatured = games.filter((g) => g.system === 'nds' && g.featured);
    const javaLocal = games.filter(
      (g) => g.system === 'java' && !g.requiresRom && g.romUrl && g.romUrl.startsWith('/games/')
    );
    const restFeatured = games.filter((g) => g.featured && !g.requiresRom);
    const seen = new Set<string>();
    const pick: GameItem[] = [];
    const addFrom = (pool: readonly GameItem[], cap: number) => {
      let added = 0;
      for (const g of pool) {
        if (!seen.has(g.id) && pick.length < limit && added < cap) {
          seen.add(g.id);
          pick.push(g);
          added++;
        }
      }
    };
    addFrom(ndsInstant, 4);
    addFrom(ndsFeatured, 4);
    addFrom(javaLocal, 4);
    addFrom(restFeatured, limit);
    addFrom(games, limit);
    return pick.slice(0, limit);
  }

  const scored = games
    .filter((g) => matchesSearchQuery(g, trimmed))
    .map((g) => {
      const titleLower = g.title.toLowerCase();
      let score = 0;
      if (titleLower === trimmed) score += 100;
      else if (titleLower.startsWith(`${trimmed} `) || titleLower.startsWith(`${trimmed}(`)) score += 75;
      else if (titleLower.startsWith(trimmed)) score += 60;
      else if (titleLower.includes(trimmed)) score += 35;
      if (g.romUrl && g.romUrl.startsWith('/games/')) score += 15;
      if (g.system === trimmed || g.systemName.toLowerCase().includes(trimmed)) {
        score += 20;
      }
      if (!g.requiresRom) score += 5;
      score += Math.min(10, parsePlaysCount(g.plays) / 100_000);
      return { game: g, score };
    })
    .sort((a, b) => b.score - a.score);

  return scored.slice(0, limit).map((item) => item.game);
}

export function getSimilarGames(
  games: readonly GameItem[],
  target: GameItem,
  limit = 4
): GameItem[] {
  const targetTags = new Set((target.tags || []).map((t) => t.toLowerCase()));
  return games
    .filter((g) => g.id !== target.id)
    .map((g) => {
      let score = 0;
      if (g.system === target.system) score += 4;
      if (g.genreCategory === target.genreCategory) score += 5;
      if (g.era === target.era) score += 2;
      for (const t of g.tags || []) {
        if (targetTags.has(t.toLowerCase())) score += 2;
      }
      if (!g.requiresRom) score += 1;
      if (g.coverImage && g.coverImage.startsWith('/images/')) score += 3;
      return { game: g, score };
    })
    .sort((a, b) => b.score - a.score || parsePlaysCount(b.game.plays) - parsePlaysCount(a.game.plays))
    .slice(0, limit)
    .map((item) => item.game);
}

export interface HomepageCuration {
  ndsSpotlight: GameItem[];
  topPopular: GameItem[];
  newOnSite: GameItem[];
  javaSpotlight: GameItem[];
}

export function getHomepageCuration(games: readonly GameItem[]): HomepageCuration {
  const byId = new Map(games.map((g) => [g.id, g]));

  const pickByIds = (ids: string[], fallbackPool: readonly GameItem[], exclude: Set<string>, count: number): GameItem[] => {
    const result: GameItem[] = [];
    for (const id of ids) {
      const found = byId.get(id);
      if (found && !exclude.has(found.id)) {
        result.push(found);
        exclude.add(found.id);
      }
    }
    if (result.length < count) {
      for (const g of fallbackPool) {
        if (!exclude.has(g.id)) {
          result.push(g);
          exclude.add(g.id);
          if (result.length >= count) break;
        }
      }
    }
    return result.slice(0, count);
  };

  const usedPrimary = new Set<string>();

  // Curated Nintendo DS Spotlight (8 1-click Instant-Play NDS titles — zero external ROM required)
  const ndsInstantPool = games.filter((g) => g.system === 'nds' && !g.requiresRom);
  const ndsSpotlight = pickByIds(
    [
      'gta-chinatown-wars-nds',
      'ds-craft-nds',
      'aperture-science-ds',
      'parking-rampage-ds',
      'powder-ds',
      'flappy-bird-ds',
      'blimp-chicken-ds',
      'white-space-ds',
    ],
    ndsInstantPool,
    usedPrimary,
    8
  );

  // Top popular Java (J2ME) classics
  const javaPool = games.filter((g) => g.system === 'java');
  const topPopular = pickByIds(
    ['bounce-tales', 'hero-of-sparta', 'super-mario-bros-deluxe-j2me', 'mario-kart-mobile-j2me'],
    javaPool.filter((g) => !g.requiresRom),
    usedPrimary,
    4
  );

  // Non-overlapping "New & Verified" Java titles
  const newOnSite = pickByIds(
    ['assassins-creed-brotherhood-j2me', 'modern-combat-4-zero-hour-j2me', 'spiderman-toxic-city', 'castle-of-magic-j2me'],
    javaPool.filter((g) => !g.requiresRom),
    usedPrimary,
    4
  );

  // Classic Nokia J2ME Spotlight
  const javaSpotlight = pickByIds(
    ['space-impact', 'diamond-rush', 'doom-rpg', 'sachins-gully-cricket'],
    javaPool,
    new Set(usedPrimary),
    4
  );

  return {
    ndsSpotlight,
    topPopular,
    newOnSite,
    javaSpotlight,
  };
}
