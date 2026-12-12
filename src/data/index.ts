// src/data/index.ts - Java (J2ME) Retro Games Catalog
import javaGames from './java.json';

export interface GameItem {
  id: string;
  title: string;
  system: 'java';
  systemName: string;
  year: number;
  era: '1995-1998' | '2001-2008' | '2009-2012';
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
}

export { javaGames };

export const allGames: GameItem[] = [...(javaGames as GameItem[])];

export function getGameById(id: string): GameItem | undefined {
  return allGames.find((g) => g.id === id);
}

export default allGames;
