import type {
  BingoCell,
  BingoLetter,
  CalledItem,
  CardVerificationResult,
  DauberColor,
  GameMode,
  PatternEvaluation,
  PlayerCard,
  ThemePack,
  WinPatternId,
} from '../types/bingo';

export const BINGO_LETTERS: BingoLetter[] = ['B', 'I', 'N', 'G', 'O'];

export const LETTER_COLORS: Record<BingoLetter, { bg: string; light: string; text: string }> = {
  B: { bg: '#E63946', light: '#FEE2E4', text: '#B81D2A' },
  I: { bg: '#E9961A', light: '#FEF3D6', text: '#A15E06' },
  N: { bg: '#2A9D8F', light: '#D8F5F0', text: '#166B61' },
  G: { bg: '#2563EB', light: '#DBEAFE', text: '#1D4ED8' },
  O: { bg: '#9333EA', light: '#F3E8FF', text: '#7E22CE' },
};

export const DAUBER_COLORS: DauberColor[] = [
  {
    id: 'teal',
    label: 'Midnight Teal',
    hex: '#0B4A56',
    inkBg: 'rgba(11, 74, 86, 0.9)',
    inkBorder: '#062F38',
    inkText: '#FFFFFF',
  },
  {
    id: 'coral',
    label: 'Ruby',
    hex: '#E63946',
    inkBg: 'rgba(230, 57, 70, 0.88)',
    inkBorder: '#B91C1C',
    inkText: '#FFFFFF',
  },
  {
    id: 'cobalt',
    label: 'Cobalt',
    hex: '#2563EB',
    inkBg: 'rgba(37, 99, 235, 0.88)',
    inkBorder: '#1D4ED8',
    inkText: '#FFFFFF',
  },
  {
    id: 'emerald',
    label: 'Mint',
    hex: '#1F9D8B',
    inkBg: 'rgba(31, 157, 139, 0.88)',
    inkBorder: '#0F766E',
    inkText: '#FFFFFF',
  },
  {
    id: 'plum',
    label: 'Plum',
    hex: '#8B35E2',
    inkBg: 'rgba(139, 53, 226, 0.88)',
    inkBorder: '#6D28D9',
    inkText: '#FFFFFF',
  },
  {
    id: 'amber',
    label: 'Gold',
    hex: '#E58E17',
    inkBg: 'rgba(229, 142, 23, 0.9)',
    inkBorder: '#B45309',
    inkText: '#FFFFFF',
  },
];

export interface WinPatternMeta {
  id: WinPatternId;
  name: string;
  shortName: string;
  description: string;
  previewMask: number[]; // indices 0..24 shown on mini preview
}

export const DEFAULT_CUSTOM_PATTERN: number[] = [2, 7, 10, 11, 12, 13, 14, 17, 22]; // Plus sign

export const WIN_PATTERNS: WinPatternMeta[] = [
  {
    id: 'line',
    name: 'Any Line',
    shortName: '1 Line',
    description: 'Any 5 in a row: across, down, or diagonal',
    previewMask: [0, 6, 12, 18, 24],
  },
  {
    id: 'twoLines',
    name: 'Two Lines',
    shortName: '2 Lines',
    description: 'Complete any 2 different lines on one card',
    previewMask: [0, 1, 2, 3, 4, 2, 7, 12, 17, 22],
  },
  {
    id: 'fourCorners',
    name: 'Four Corners',
    shortName: '4 Corners',
    description: 'Mark all 4 corner squares',
    previewMask: [0, 4, 20, 24],
  },
  {
    id: 'xPattern',
    name: 'Letter X',
    shortName: 'Letter X',
    description: 'Mark both full diagonals to make an X',
    previewMask: [0, 4, 6, 8, 12, 16, 18, 20, 24],
  },
  {
    id: 'frame',
    name: 'Picture Frame',
    shortName: 'Frame',
    description: 'Mark all 16 outer border squares',
    previewMask: [0, 1, 2, 3, 4, 5, 9, 10, 14, 15, 19, 20, 21, 22, 23, 24],
  },
  {
    id: 'blackout',
    name: 'Full House',
    shortName: 'Blackout',
    description: 'Cover every single square on the card',
    previewMask: Array.from({ length: 25 }, (_, i) => i),
  },
  {
    id: 'custom',
    name: 'Custom Pattern',
    shortName: 'Custom',
    description: 'Draw your own custom winning shape on the 5×5 grid',
    previewMask: DEFAULT_CUSTOM_PATTERN,
  },
];

export function encodePatternMask(cells: number[]): string {
  let mask = 0;
  for (const idx of cells) {
    if (idx >= 0 && idx < 25) {
      mask |= 1 << idx;
    }
  }
  return mask.toString(36);
}

export function decodePatternMask(encoded: string | null): number[] {
  if (!encoded) return [...DEFAULT_CUSTOM_PATTERN];
  const mask = parseInt(encoded, 36);
  if (!Number.isFinite(mask) || mask <= 0) return [...DEFAULT_CUSTOM_PATTERN];
  const out: number[] = [];
  for (let i = 0; i < 25; i++) {
    if ((mask & (1 << i)) !== 0) out.push(i);
  }
  return out.length > 0 ? out : [...DEFAULT_CUSTOM_PATTERN];
}

export const CLASSIC_CALLOUTS: Record<number, string> = {
  1: "Kelly's eye",
  2: 'One little duck',
  3: 'Cup of tea',
  4: 'Knock at the door',
  5: 'Man alive',
  6: 'Half a dozen',
  7: 'Lucky seven',
  8: 'Garden gate',
  9: 'Bright and fine',
  10: 'Perfect ten',
  11: 'Legs eleven',
  12: 'One dozen',
  13: "Baker's dozen",
  14: 'Sweet fourteen',
  15: 'Young and keen',
  16: 'Sweet sixteen',
  17: 'Dancing queen',
  18: 'Coming of age',
  19: 'Goodbye teens',
  20: 'One score',
  21: 'Key of the door',
  22: 'Two little ducks',
  23: 'Thee and me',
  24: 'Two dozen',
  25: 'Quarter century',
  26: 'Pick and mix',
  27: 'Gateway to heaven',
  28: 'Over weight',
  29: 'Rise and shine',
  30: 'Flirty thirty',
  31: 'Get up and run',
  32: 'Buckle my shoe',
  33: 'All the threes',
  34: 'Ask for more',
  35: 'Jump and jive',
  36: 'Three dozen',
  37: 'More than eleven',
  38: 'Christmas cake',
  39: 'Steps of fame',
  40: 'Life begins',
  41: 'Time for fun',
  42: 'Answer to everything',
  43: 'Down on your knees',
  44: 'Droopy drawers',
  45: 'Halfway there',
  46: 'Up to tricks',
  47: 'Four and seven',
  48: 'Four dozen',
  49: 'Rise and shine',
  50: 'Half a century',
  51: 'Tweak of the thumb',
  52: 'Deck of cards',
  53: 'Stuck in a tree',
  54: 'Clean the floor',
  55: 'Snakes alive',
  56: 'Was she worth it',
  57: 'Heinz varieties',
  58: 'Make them wait',
  59: 'Brighton line',
  60: 'Five dozen',
  61: 'Bakers bun',
  62: 'Turn the screw',
  63: 'Tickle me',
  64: 'Red raw',
  65: 'Golden years',
  66: 'Clickety click',
  67: 'Made in heaven',
  68: 'Saving grace',
  69: 'Either way up',
  70: 'Three score and ten',
  71: 'Bang on the drum',
  72: 'Six dozen',
  73: 'Queen bee',
  74: 'Candy store',
  75: 'Top of the house',
  76: 'Trombones',
  77: 'Sunset strip',
  78: "Heaven's gate",
  79: 'One more time',
  80: 'Eight and blank',
  81: 'Stop and run',
  82: 'Straight on through',
  83: 'Time for tea',
  84: 'Seven dozen',
  85: 'Staying alive',
  86: 'Between the sticks',
  87: 'Torquay in Devon',
  88: 'Two fat ladies',
  89: 'Nearly there',
  90: 'Top of the shop',
  91: 'Fun has begun',
  92: 'Almost through',
  93: 'Lucky ninety-three',
  94: 'Knock once more',
  95: 'High five!',
  96: 'Spinning tricks',
  97: 'Almost heaven',
  98: 'Running late',
  99: 'One shy of a hundred',
  100: 'Century!',
};

export const THEME_PACKS: ThemePack[] = [
  {
    id: 'cozy-night',
    name: 'Family Game Night',
    emoji: '🎲',
    tagline: 'Cozy laughs for living rooms & video calls',
    items: [
      'Snack refill',
      'Bad dad joke',
      'Pet photobomb',
      'Phone buzzes',
      'Someone says "Wait!"',
      'High five',
      'Spilled drink',
      'Loud gasp',
      'Happy dance',
      'Blanket fort',
      'Tea or cocoa',
      'Funny face',
      'Forgot turn',
      'Story time',
      'Group photo',
      'Stretch break',
      'Lucky guess',
      'TV in background',
      'Yawn attack',
      'Secret whisper',
      'Someone sings',
      'Socks only',
      'Pizza slice',
      'Close call!',
      'Big laugh',
      'Couch shuffle',
      'Friendly debate',
      'Victory pose',
    ],
  },
  {
    id: 'movie-night',
    name: 'Movie Night',
    emoji: '🍿',
    tagline: 'Spot classic cinema moments together',
    items: [
      'Popcorn spill',
      'Plot twist!',
      'Dramatic zoom',
      'Car chase',
      'Cheesy one-liner',
      'Rainy scene',
      'Slow-mo walk',
      'Phone has no signal',
      'Villain monologue',
      'Surprise cameo',
      'Jump scare',
      'Heartfelt speech',
      'Training montage',
      'Secret passage',
      'Exploding car',
      'Flashback scene',
      'Misunderstanding',
      'Last-second save',
      'Cute animal',
      'Big musical cue',
      'Cliffhanger look',
      'Hidden map',
      'Comic relief',
      'Credits scene',
      'Coffee cup prop',
      'Airport sprint',
      'Epic sunrise',
      'Hero smirk',
    ],
  },
  {
    id: 'road-trip',
    name: 'Road Trip',
    emoji: '🚗',
    tagline: 'Spot sights along the highway',
    items: [
      'Red pickup',
      'License out-of-state',
      'Cows grazing',
      'Toll booth',
      'Tall bridge',
      'Rest stop',
      'Yellow bus',
      'Wind turbine',
      'Giant billboard',
      'Motorcycle',
      'Train tracks',
      'Water tower',
      'RV camper',
      'Roadwork cone',
      'Tunnel ahead',
      'Gas station',
      'Dog in window',
      'Barn roof',
      'Coffee sign',
      'Lake view',
      'Speed limit 65',
      'Semi truck',
      'Radio sing-along',
      'Mountain peak',
      'Exit ramp',
      'Bridge river',
      'Classic car',
      'Sunset glow',
    ],
  },
  {
    id: 'holiday',
    name: 'Holiday Party',
    emoji: '🎉',
    tagline: 'Festive fun for birthdays & holidays',
    items: [
      'Toast glasses',
      'Sparkly outfit',
      'Party hat',
      'Dessert seconds',
      'Gift ribbon',
      'Confetti pop',
      'Group cheer',
      'Family trivia',
      'Classic song',
      'Warm hug',
      'Candle wish',
      'Festive mug',
      'Photo bomb',
      'Homemade treat',
      'Board game box',
      'Fairy lights',
      'Silly sweater',
      'Leftover box',
      'New memory',
      'Kids giggling',
      'Card signed',
      'Doorbell rings',
      'Playlist hit',
      'Surprise guest',
      'Table centerpiece',
      'Grand finale',
      'Best laugh',
      'Sweet tooth',
    ],
  },
];

// Deterministic PRNG: FNV-1a 32-bit hash -> Mulberry32
function hashString(input: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffleWithRng<T>(items: T[], rng: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

// Clear unambiguous alphabet (omits O/0, I/1, L)
const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

export function generateCode(length = 4): string {
  let out = '';
  for (let i = 0; i < length; i++) {
    out += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
  }
  return out;
}

export function normalizeCode(raw: string): string {
  return raw
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 6);
}

export const DEFAULT_MAX_NUMBER = 75;
export const MIN_MAX_NUMBER = 25;
export const MAX_MAX_NUMBER = 100;

export function clampMaxNumber(n?: number): number {
  if (typeof n !== 'number' || !Number.isFinite(n)) return DEFAULT_MAX_NUMBER;
  return Math.max(MIN_MAX_NUMBER, Math.min(MAX_MAX_NUMBER, Math.round(n)));
}

export interface ColumnRange {
  letter: BingoLetter;
  min: number;
  max: number;
}

/**
 * Splits 1..maxNumber (25..100) cleanly across the 5 B-I-N-G-O columns.
 * For 75 -> 1-15, 16-30, 31-45, 46-60, 61-75.
 * For 90 -> 1-18, 19-36, 37-54, 55-72, 73-90.
 * For 100 -> 1-20, 21-40, 41-60, 61-80, 81-100.
 */
export function getColumnRanges(maxNumber = DEFAULT_MAX_NUMBER): ColumnRange[] {
  const safeMax = clampMaxNumber(maxNumber);
  const base = Math.floor(safeMax / 5);
  const rem = safeMax % 5;
  const ranges: ColumnRange[] = [];
  let cursor = 1;
  for (let c = 0; c < 5; c++) {
    const size = base + (c < rem ? 1 : 0);
    ranges.push({
      letter: BINGO_LETTERS[c],
      min: cursor,
      max: cursor + size - 1,
    });
    cursor += size;
  }
  return ranges;
}

export function getLetterForNumber(num: number, maxNumber = DEFAULT_MAX_NUMBER): BingoLetter {
  const ranges = getColumnRanges(maxNumber);
  for (const r of ranges) {
    if (num >= r.min && num <= r.max) return r.letter;
  }
  return 'O';
}

export function makeClassicBall(num: number, maxNumber = DEFAULT_MAX_NUMBER): CalledItem {
  const letter = getLetterForNumber(num, maxNumber);
  return {
    key: `${letter}-${num}`,
    letter,
    number: num,
    label: `${letter}-${num}`,
    nickname: CLASSIC_CALLOUTS[num],
    calledAt: Date.now(),
  };
}

const CUSTOM_THEMES_STORAGE_KEY = 'family-bingo:custom-themes:v1';

export function loadCustomThemes(): ThemePack[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(CUSTOM_THEMES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as ThemePack[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCustomThemes(packs: ThemePack[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(CUSTOM_THEMES_STORAGE_KEY, JSON.stringify(packs));
  } catch {
    // Ignore storage quota errors
  }
}

export function getAllThemePacks(extraPacks?: ThemePack[]): ThemePack[] {
  const custom = extraPacks ?? loadCustomThemes();
  return [...THEME_PACKS, ...custom];
}

export function getThemePackById(
  themeId: string,
  extraPacks?: ThemePack[],
  inlineOverride?: { name?: string; items?: string[] }
): ThemePack {
  if (inlineOverride?.items && inlineOverride.items.length >= 24) {
    return {
      id: themeId,
      name: inlineOverride.name || 'Custom Theme',
      emoji: '✨',
      tagline: 'Custom family prompts',
      items: inlineOverride.items,
      isCustom: true,
    };
  }
  const all = getAllThemePacks(extraPacks);
  return all.find((p) => p.id === themeId) ?? THEME_PACKS[0];
}

export function getFullPool(
  mode: GameMode,
  themeId: string,
  inlineOverride?: { name?: string; items?: string[] },
  maxNumber = DEFAULT_MAX_NUMBER
): CalledItem[] {
  if (mode === 'classic75') {
    const safeMax = clampMaxNumber(maxNumber);
    return Array.from({ length: safeMax }, (_, i) => makeClassicBall(i + 1, safeMax));
  }
  const pack = getThemePackById(themeId, undefined, inlineOverride);
  return pack.items.map((text) => ({
    key: text,
    label: text,
    calledAt: 0,
  }));
}

/**
 * Deterministically builds a 5x5 Bingo card from a short Card Code.
 * Because this is deterministic, a Host can verify any Player's win completely offline
 * just by entering the 4-character Card Code!
 */
export function buildCardCells(
  cardCode: string,
  mode: GameMode,
  themeId: string,
  freeSpace = true,
  maxNumber = DEFAULT_MAX_NUMBER
): BingoCell[] {
  const cleanCode = normalizeCode(cardCode) || 'BING';
  const safeMax = clampMaxNumber(maxNumber);
  const seedKey =
    mode === 'classic75' && safeMax !== DEFAULT_MAX_NUMBER
      ? `${mode}:${themeId}:${cleanCode}:${safeMax}`
      : `${mode}:${themeId}:${cleanCode}`;
  const rng = mulberry32(hashString(seedKey));
  const cells: BingoCell[] = new Array(25);

  if (mode === 'classic75') {
    const ranges = getColumnRanges(safeMax);
    const columns: number[][] = ranges.map((r) => {
      const colPool = Array.from({ length: r.max - r.min + 1 }, (_, i) => r.min + i);
      return shuffleWithRng(colPool, rng).slice(0, 5);
    });

    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 5; c++) {
        const index = r * 5 + c;
        const isCenter = index === 12;
        if (isCenter && freeSpace) {
          cells[index] = {
            index,
            row: r,
            col: c,
            value: 'FREE',
            ballKey: 'FREE',
            isFree: true,
          };
        } else {
          const num = columns[c][r];
          const letter = BINGO_LETTERS[c];
          cells[index] = {
            index,
            row: r,
            col: c,
            value: String(num),
            ballKey: `${letter}-${num}`,
            isFree: false,
          };
        }
      }
    }
    return cells;
  }

  const pack = getThemePackById(themeId);
  const picked = shuffleWithRng(pack.items, rng).slice(0, 25);

  for (let i = 0; i < 25; i++) {
    const r = Math.floor(i / 5);
    const c = i % 5;
    const isCenter = i === 12;
    if (isCenter && freeSpace) {
      cells[i] = {
        index: i,
        row: r,
        col: c,
        value: 'FREE',
        ballKey: 'FREE',
        isFree: true,
      };
    } else {
      const text = picked[i];
      cells[i] = {
        index: i,
        row: r,
        col: c,
        value: text,
        ballKey: text,
        isFree: false,
      };
    }
  }
  return cells;
}

export function createPlayerCard(
  mode: GameMode,
  themeId: string,
  freeSpace = true,
  existingCode?: string,
  maxNumber = DEFAULT_MAX_NUMBER
): PlayerCard {
  const safeMax = clampMaxNumber(maxNumber);
  const code = existingCode ? normalizeCode(existingCode) : generateCode(4);
  const cells = buildCardCells(code, mode, themeId, freeSpace, safeMax);
  const marked = cells.map((cell) => cell.isFree);
  return {
    id: `${code}-${Math.random().toString(36).slice(2, 6)}`,
    code,
    mode,
    themeId,
    maxNumber: safeMax,
    cells,
    marked,
    freeSpace,
  };
}

export function createCustomPlayerCard(
  mode: GameMode,
  themeId: string,
  freeSpace: boolean,
  values: string[],
  maxNumber = DEFAULT_MAX_NUMBER
): PlayerCard {
  const safeMax = clampMaxNumber(maxNumber);
  const ranges = getColumnRanges(safeMax);
  const code = `C${generateCode(3)}`;
  const cells: BingoCell[] = Array.from({ length: 25 }, (_, i) => {
    const r = Math.floor(i / 5);
    const c = i % 5;
    if (i === 12 && freeSpace) {
      return {
        index: i,
        row: r,
        col: c,
        value: 'FREE',
        ballKey: 'FREE',
        isFree: true,
      };
    }
    const raw = (values[i] || '').trim();
    if (mode === 'classic75') {
      const num = parseInt(raw, 10);
      const range = ranges[c];
      const fallback = range.min + r;
      const validNum = Number.isFinite(num) && num >= range.min && num <= range.max ? num : fallback;
      return {
        index: i,
        row: r,
        col: c,
        value: String(validNum),
        ballKey: `${range.letter}-${validNum}`,
        isFree: false,
      };
    }
    const text = raw || `Item ${i + 1}`;
    return {
      index: i,
      row: r,
      col: c,
      value: text,
      ballKey: text,
      isFree: false,
    };
  });

  return {
    id: `custom-${code}-${Math.random().toString(36).slice(2, 6)}`,
    code,
    mode,
    themeId,
    maxNumber: safeMax,
    cells,
    marked: cells.map((cell) => cell.isFree),
    freeSpace,
    isCustom: true,
  };
}

// All 12 standard Bingo lines (5 rows, 5 cols, 2 diagonals)
const ALL_LINES: number[][] = [
  // Rows
  [0, 1, 2, 3, 4],
  [5, 6, 7, 8, 9],
  [10, 11, 12, 13, 14],
  [15, 16, 17, 18, 19],
  [20, 21, 22, 23, 24],
  // Columns
  [0, 5, 10, 15, 20],
  [1, 6, 11, 16, 21],
  [2, 7, 12, 17, 22],
  [3, 8, 13, 18, 23],
  [4, 9, 14, 19, 24],
  // Diagonals
  [0, 6, 12, 18, 24],
  [4, 8, 12, 16, 20],
];

const FIXED_PATTERNS: Record<
  Exclude<WinPatternId, 'line' | 'twoLines' | 'custom'>,
  number[]
> = {
  fourCorners: [0, 4, 20, 24],
  xPattern: [0, 4, 6, 8, 12, 16, 18, 20, 24],
  frame: [0, 1, 2, 3, 4, 5, 9, 10, 14, 15, 19, 20, 21, 22, 23, 24],
  blackout: Array.from({ length: 25 }, (_, i) => i),
};

export function evaluatePattern(
  marked: boolean[],
  pattern: WinPatternId,
  customPatternCells?: number[]
): PatternEvaluation {
  if (pattern === 'custom') {
    const required =
      customPatternCells && customPatternCells.length > 0
        ? customPatternCells
        : DEFAULT_CUSTOM_PATTERN;
    const missingCount = required.filter((idx) => !marked[idx]).length;
    return {
      isWin: missingCount === 0,
      winningCells: missingCount === 0 ? [...required] : [],
      cellsRemaining: missingCount,
    };
  }

  if (pattern === 'line') {
    const winningSet = new Set<number>();
    let bestRemaining = 5;
    for (const line of ALL_LINES) {
      const missing = line.filter((idx) => !marked[idx]).length;
      if (missing < bestRemaining) bestRemaining = missing;
      if (missing === 0) {
        line.forEach((idx) => winningSet.add(idx));
      }
    }
    return {
      isWin: winningSet.size > 0,
      winningCells: Array.from(winningSet),
      cellsRemaining: bestRemaining,
    };
  }

  if (pattern === 'twoLines') {
    const completedLines: number[][] = [];
    for (const line of ALL_LINES) {
      if (line.every((idx) => marked[idx])) {
        completedLines.push(line);
      }
    }
    if (completedLines.length >= 2) {
      const winSet = new Set<number>();
      completedLines.forEach((line) => line.forEach((idx) => winSet.add(idx)));
      return {
        isWin: true,
        winningCells: Array.from(winSet),
        cellsRemaining: 0,
      };
    }
    // Minimum union of missing cells across any pair of distinct lines
    let bestRemaining = 10;
    for (let i = 0; i < ALL_LINES.length; i++) {
      for (let j = i + 1; j < ALL_LINES.length; j++) {
        const union = new Set<number>([...ALL_LINES[i], ...ALL_LINES[j]]);
        let missing = 0;
        union.forEach((idx) => {
          if (!marked[idx]) missing++;
        });
        if (missing < bestRemaining) bestRemaining = missing;
      }
    }
    return {
      isWin: false,
      winningCells: [],
      cellsRemaining: bestRemaining,
    };
  }

  const required = FIXED_PATTERNS[pattern];
  const missingCount = required.filter((idx) => !marked[idx]).length;
  return {
    isWin: missingCount === 0,
    winningCells: missingCount === 0 ? [...required] : [],
    cellsRemaining: missingCount,
  };
}

export function verifyCardAgainstCalled(
  cardCode: string,
  mode: GameMode,
  themeId: string,
  pattern: WinPatternId,
  freeSpace: boolean,
  calledItems: CalledItem[],
  customPatternCells?: number[],
  maxNumber = DEFAULT_MAX_NUMBER
): CardVerificationResult {
  const cleanCode = normalizeCode(cardCode);
  const cells = buildCardCells(cleanCode, mode, themeId, freeSpace, maxNumber);
  const calledSet = new Set(calledItems.map((c) => c.key));
  const calledMask = cells.map((cell) => cell.isFree || calledSet.has(cell.ballKey));
  const evaluation = evaluatePattern(calledMask, pattern, customPatternCells);

  let missingToWin: string[] = [];
  if (!evaluation.isWin) {
    if (pattern === 'line') {
      let bestLine: number[] = ALL_LINES[0];
      let bestMiss = 6;
      for (const line of ALL_LINES) {
        const miss = line.filter((idx) => !calledMask[idx]).length;
        if (miss < bestMiss) {
          bestMiss = miss;
          bestLine = line;
        }
      }
      missingToWin = bestLine.filter((idx) => !calledMask[idx]).map((idx) => cells[idx].ballKey);
    } else if (pattern === 'custom') {
      const req =
        customPatternCells && customPatternCells.length > 0
          ? customPatternCells
          : DEFAULT_CUSTOM_PATTERN;
      missingToWin = req
        .filter((idx) => !calledMask[idx])
        .map((idx) => cells[idx].ballKey)
        .slice(0, 5);
    } else if (pattern !== 'twoLines') {
      missingToWin = FIXED_PATTERNS[pattern]
        .filter((idx) => !calledMask[idx])
        .map((idx) => cells[idx].ballKey)
        .slice(0, 5);
    }
  }

  return {
    cardCode: cleanCode,
    cells,
    calledMask,
    evaluation,
    missingToWin,
  };
}
