import type {GuildForecast, MarketStockMap, RecipeSetId, GuildBonusDieFace} from '../constants';
import type {BustOddsSummary, CauldronPlayerState, DrawnToken, TokenInstance} from '../gameEngine';

export const CAPACITY = 30;
export const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const CODE_INPUT_PATTERN = '(?:[A-HJ-NP-Z2-9]{4}|[0-9]{4})';
export const CODE_PATTERN = new RegExp('^' + CODE_INPUT_PATTERN + '$');
export const TOTAL_ROUNDS = 9;

export type Phase = 'lobby' | 'brewing' | 'reward' | 'market' | 'upgrades' | 'finished';

export const PHASE_LABELS: Record<Phase, string> = {
  lobby: 'Guild Lobby', brewing: 'Brewing', reward: 'Round Resolution',
  market: 'Bazaar Market', upgrades: 'Shard Upgrades', finished: 'Guild Results',
};

export interface Member {
  id: string;
  name: string;
  color: string;
  connected: boolean;
  vp: number;
  rank?: number;
}

export interface RoundResult {
  id: string;
  space: number;
  boiledOver: boolean;
  die: GuildBonusDieFace | null;
  dieSpace: number;
  board: Pick<CauldronPlayerState, 'cursorPos' | 'ladleOffset' | 'tailwindOffset' | 'drawnTokens' | 'sootSum'>;
}

export interface MarketResult {
  id: string;
  fulfilled: boolean;
  cost: number;
}

export interface Workbench extends Omit<CauldronPlayerState,
  'remainingPouch' | 'pouchInventory' | 'drawnTokens' | 'marketCartThisRound' | 'marketBuysThisRound'> {
  drawn: DrawnToken[];
  odds: BustOddsSummary;
  options: TokenInstance[];
  cart: string[];
  marketResults: MarketResult[];
  done: boolean;
}

export interface PublicRoom {
  code: string;
  host: string;
  phase: Phase;
  round: number;
  deadline: number | null;
  members: Member[];
  completed: number;
}

export interface DisplayState extends PublicRoom {
  serverNow: number;
  joinUrl: string;
  nextLobbyAt: number | null;
  qrUrl: string;
}

export interface Snapshot extends PublicRoom {
  type: 'state';
  me: string;
  sequence: number;
  recipeSet: RecipeSetId;
  forecast: GuildForecast | null;
  self: Workbench | null;
  stock: MarketStockMap | null;
  results: RoundResult[];
}

export type ServerMessage =
  | Snapshot
  | {type: 'heartbeat'}
  | {type: 'error' | 'exit'; message: string};

export type Action =
  | {action: 'start' | 'leave' | 'draw' | 'stop' | 'flask' | 'lockCart' | 'done'}
  | {action: 'recipe'; recipeSet: RecipeSetId}
  | {action: 'kick'; playerId: string}
  | {action: 'dewbell'; tokenId: string | null}
  | {action: 'reward'; reward: 'vp' | 'coins'}
  | {action: 'cart'; offers: string[]}
  | {action: 'upgrade'; upgrade: 'ladle' | 'flask'};

export type Command = Action & {sequence: number; round: number; phase: Phase};

export function parseCommand(input: unknown): Command | null {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return null;
  const {phase, sequence, round, action, ...args} = input as Record<string, unknown>;
  if (!Number.isSafeInteger(sequence) || Number(sequence) < 1 ||
      !Number.isSafeInteger(round) || Number(round) < 0 || Number(round) > TOTAL_ROUNDS ||
      !['lobby', 'brewing', 'reward', 'market', 'upgrades', 'finished'].includes(phase as string)) return null;

  const header = {phase: phase as Phase, round: round as number, sequence: sequence as number};
  switch (action) {
    case 'start':
    case 'leave':
    case 'draw':
    case 'stop':
    case 'flask':
    case 'lockCart':
    case 'done':
      return Object.keys(args).length === 0 ? {...header, action} : null;
  }
  if (Object.keys(args).length !== 1) return null;
  switch (action) {
    case 'recipe':
      return args.recipeSet === 'apprentice' || args.recipeSet === 'grandmaster'
        ? {...header, action, recipeSet: args.recipeSet} : null;
    case 'kick':
      return typeof args.playerId === 'string' && /^[a-f0-9-]{36}$/.test(args.playerId)
        ? {...header, action, playerId: args.playerId} : null;
    case 'dewbell':
      return args.tokenId === null || (typeof args.tokenId === 'string' && args.tokenId.length <= 72)
        ? {...header, action, tokenId: args.tokenId} : null;
    case 'reward':
      return args.reward === 'vp' || args.reward === 'coins' ? {...header, action, reward: args.reward} : null;
    case 'cart':
      return Array.isArray(args.offers) && args.offers.length <= 2 &&
        args.offers.every((id) => typeof id === 'string' && /^[a-z0-9_]{1,24}$/.test(id))
        ? {...header, action, offers: args.offers} : null;
    case 'upgrade':
      return args.upgrade === 'ladle' || args.upgrade === 'flask' ? {...header, action, upgrade: args.upgrade} : null;
    default:
      return null;
  }
}
