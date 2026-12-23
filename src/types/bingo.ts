export type GameMode = 'classic75' | 'familyTheme';

export type WinPatternId =
  | 'line'
  | 'twoLines'
  | 'fourCorners'
  | 'xPattern'
  | 'frame'
  | 'blackout'
  | 'custom';

export type BingoLetter = 'B' | 'I' | 'N' | 'G' | 'O';

export type DauberColorId = 'teal' | 'coral' | 'cobalt' | 'emerald' | 'plum' | 'amber';

export interface DauberColor {
  id: DauberColorId;
  label: string;
  hex: string;
  inkBg: string;
  inkBorder: string;
  inkText: string;
}

export interface BingoCell {
  index: number; // 0..24 (row-major: row * 5 + col)
  row: number;
  col: number;
  value: string; // e.g. "12" or theme prompt
  ballKey: string; // e.g. "B-12" or prompt string
  isFree: boolean;
}

export interface PlayerCard {
  id: string; // unique local id
  code: string; // 4-char deterministic code e.g. "K7M4" or custom label
  mode: GameMode;
  themeId: string;
  maxNumber?: number; // classic mode max ball (25..100, default 75)
  cells: BingoCell[];
  marked: boolean[]; // length 25
  freeSpace: boolean;
  isCustom?: boolean;
}

export interface CalledItem {
  key: string; // e.g. "B-12" or theme text
  letter?: BingoLetter;
  number?: number;
  label: string;
  nickname?: string;
  calledAt: number;
}

export interface HostGameState {
  roomCode: string;
  mode: GameMode;
  themeId: string;
  maxNumber?: number;
  customThemeName?: string;
  customThemeItems?: string[];
  pattern: WinPatternId;
  customPatternCells?: number[];
  freeSpace: boolean;
  called: CalledItem[];
  poolRemaining: number;
  updatedAt: number;
}

export interface BingoClaim {
  claimId: string;
  playerName: string;
  cardCode: string;
  mode: GameMode;
  themeId: string;
  maxNumber?: number;
  pattern: WinPatternId;
  customPatternCells?: number[];
  freeSpace: boolean;
  timestamp: number;
}

export interface ClaimResult {
  claimId: string;
  cardCode: string;
  playerName: string;
  valid: boolean;
  message: string;
}

export interface RosterMember {
  id: string;
  name: string;
}

export interface PatternEvaluation {
  isWin: boolean;
  winningCells: number[];
  cellsRemaining: number;
}

export interface CardVerificationResult {
  cardCode: string;
  cells: BingoCell[];
  calledMask: boolean[]; // true if cell was called (or free)
  evaluation: PatternEvaluation;
  missingToWin: string[];
}

export interface ThemePack {
  id: string;
  name: string;
  emoji: string;
  tagline: string;
  items: string[];
  isCustom?: boolean;
}
