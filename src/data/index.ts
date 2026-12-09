// src/data/index.ts - Modular Architecture for Per-System Retro Games
import dosGames from './dos.json';
import ps1Games from './ps1.json';
import javaGames from './java.json';
import win95Games from './win95.json';
import winxpGames from './winxp.json';

export interface GameItem {
  id: string;
  title: string;
  system: 'dos' | 'ps1' | 'java' | 'win95' | 'winxp';
  systemName: string;
  year: number;
  era: '1980-1988' | '1989-1994' | '1995-1998' | '2001-2008';
  genre: string;
  genreCategory:
    | 'action-fps'
    | 'platformer'
    | 'fighting'
    | 'rpg-adventure'
    | 'arcade-racing'
    | 'puzzle-strategy'
    | 'virtual-os';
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

export { dosGames, ps1Games, javaGames, win95Games, winxpGames };

export const allGames: GameItem[] = [
  ...(dosGames as GameItem[]),
  ...(ps1Games as GameItem[]),
  ...(javaGames as GameItem[]),
  ...(win95Games as GameItem[]),
  ...(winxpGames as GameItem[]),
];

export function getGameById(id: string): GameItem | undefined {
  return allGames.find((g) => g.id === id);
}

export default allGames;
