// src/data/index.ts - Unified Multi-Console Catalog (Nintendo DS + Java J2ME)
import javaGames from './java.json';
import ndsGames from './nds.json';

export type GameSystem = 'java' | 'nds';

export interface GameItem {
  id: string;
  title: string;
  system: GameSystem;
  systemName: string;
  year: number;
  era: '1995-1998' | '2001-2008' | '2009-2012' | '2004-2007' | '2008-2013';
  genre: string;
  genreCategory:
    | 'action-adventure'
    | 'action-fps'
    | 'arcade-racing'
    | 'platformer'
    | 'classic-arcade'
    | 'strategy-rpg'
    | 'puzzle-strategy'
    | 'rpg-adventure'
    | 'fighting';
  tags: string[];
  coverImage: string;
  description: string;
  players: string;
  rating: string;
  plays?: string;
  badge?: string;
  featured?: boolean;
  romUrl?: string;
  executable?: string;
  size?: string;
  requiresRom?: boolean;
  core?: 'desmume2015' | 'melonds';
  screenLayout?: 'top/bottom' | 'bottom/top' | 'left/right' | 'top only' | 'bottom only';
  touchHeavy?: boolean;
  micRequired?: boolean;
}

export { javaGames, ndsGames };

export const allGames: GameItem[] = [
  ...(ndsGames as GameItem[]),
  ...(javaGames as GameItem[]),
];

export function getGameById(id: string): GameItem | undefined {
  return allGames.find((g) => g.id === id);
}

export function getGamesBySystem(system: GameSystem | 'all'): GameItem[] {
  if (system === 'all') return allGames;
  return allGames.filter((g) => g.system === system);
}

export default allGames;
