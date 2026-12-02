import {
  CRUCIBLE_TRACK,
  getConfig,
  GUILD_BONUS_DIE_FACES,
  GUILD_FORECASTS,
  GuildBonusDieFace,
  GuildForecast,
  INGREDIENT_META,
  IngredientFamily,
  MARKET_CATALOG,
  MarketOffer,
  MarketStockMap,
  TAILWIND_THRESHOLDS,
  colorDistanceRgb,
  normalizeHexColor,
  resolvePotionPalette,
  RecipeSetId,
} from './constants';
import {randomIndex, shuffle} from './ruleRandom';

export interface TokenInstance {
  uid: string;
  family: IngredientFamily;
  value: number;
}

export interface DrawnToken extends TokenInstance {
  slot: number;
  bonusSteps: number;
  sootAdded?: number;
  effectNote?: string;
}

export interface MarketCartItem {
  tokenUid: string;
  family: IngredientFamily;
  value: 1 | 2 | 4;
  costPaid: number;
}

export interface AiMarketPurchaseLog {
  rivalId: string;
  rivalName: string;
  family: IngredientFamily;
  value: 1 | 2 | 4;
  costPaid: number;
}

export type PlayerPersona = 'human' | 'cautious' | 'aggressive';

export interface CauldronPlayerState {
  id: string;
  name: string;
  isHuman: boolean;
  persona: PlayerPersona;
  potionColor: string;
  accentColor: string;
  pouchInventory: TokenInstance[];
  remainingPouch: TokenInstance[];
  drawnTokens: DrawnToken[];
  cursorPos: number;
  ladleOffset: number;
  tailwindOffset: number;
  sootSum: number;
  boiledOver: boolean;
  stopped: boolean;
  flaskFull: boolean;
  coins: number;
  aetherShards: number;
  vp: number;
  roundVpGained: number;
  roundCoinsGained: number;
  roundBonusDieNote: GuildBonusDieFace | null;
  roundStarcapVp: number;
  roundStarcapShards: number;
  roundStarcapSteps: number;
  roundMoonfernShards: number;
  roundMoonfernVp: number;
  roundScarabVp: number;
  roundScarabShards: number;
  roundScarabSteps: number;
  roundSuncombCount: number;
  roundSparkleShards: number;
  roundTrackVp: number;
  roundTrackCoins: number;
  boilOverChoiceMade: boolean;
  boilOverChosenReward: 'vp' | 'coins' | null;
  marketBuysThisRound: IngredientFamily[];
  marketCartThisRound: MarketCartItem[];
  firstSootDiscountUsed: boolean;
  firstBotanicalBonusUsed: boolean;
}

export interface DrawOutcome {
  token: DrawnToken;
  fromSlot: number;
  toSlot: number;
  boiledOver: boolean;
  bonusShardEarned: number;
  sootDelta: number;
  dewbellPeekTokens: TokenInstance[] | null;
  returnedSootToken?: DrawnToken | null;
  synergyLabel: string | null;
}

export interface BustOddsSummary {
  totalRemaining: number;
  bustingCount: number;
  safeCount: number;
  bustProbability: number;
  safeProbability: number;
  countsByFamily: Array<{
    family: IngredientFamily;
    name: string;
    color: string;
    count: number;
    probability: number;
    values: Record<number, number>;
    bustValues: Record<number, boolean>;
  }>;
}

export function nextTokenUid(prefix = 'tok'): string {
  const bytes = globalThis.crypto.getRandomValues(new Uint8Array(16));
  return prefix + '_' + Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

export function createStarterPouch(): TokenInstance[] {
  const tokens: TokenInstance[] = [
    {uid: nextTokenUid('soot'), family: 'volatile_soot', value: 1},
    {uid: nextTokenUid('soot'), family: 'volatile_soot', value: 1},
    {uid: nextTokenUid('soot'), family: 'volatile_soot', value: 1},
    {uid: nextTokenUid('soot'), family: 'volatile_soot', value: 1},
    {uid: nextTokenUid('soot'), family: 'volatile_soot', value: 2},
    {uid: nextTokenUid('soot'), family: 'volatile_soot', value: 2},
    {uid: nextTokenUid('soot'), family: 'volatile_soot', value: 3},
    {uid: nextTokenUid('potato'), family: 'scarlet_emberroot', value: 1},
    {uid: nextTokenUid('moonfern'), family: 'silver_moonfern', value: 1},
  ];
  return tokens;
}

export function getScoringSpace(player: CauldronPlayerState): number {
  const maxSlot = getConfig('maxCrucibleSlot') as number;
  return Math.min(maxSlot, Math.max(0, player.cursorPos) + 1);
}

export function countTailwindMarkersBetween(
  playerVp: number,
  leaderVp: number,
): number {
  if (leaderVp <= playerVp) return 0;
  let count = 0;
  for (const t of TAILWIND_THRESHOLDS) {
    if (t > playerVp && t < leaderVp) {
      count += 1;
    }
  }
  return count;
}

export function createCauldronParticipant(
  id: string,
  name: string,
  isHuman: boolean,
  persona: PlayerPersona,
  potionColor: string,
  startRound = 1,
): CauldronPlayerState {
  const pouch = createStarterPouch();
  // When resuming at a later round, grant balanced pouch upgrades so rivals & player scale cleanly
  for (let r = 1; r < startRound; r += 1) {
    if (r === 6) {
      pouch.push({uid: nextTokenUid('soot_r6'), family: 'volatile_soot', value: 1});
    }
    if (r % 2 === 1) {
      pouch.push({uid: nextTokenUid('seed'), family: 'azure_dewbell', value: 1});
    } else {
      pouch.push({
        uid: nextTokenUid('seed'),
        family: persona === 'aggressive' ? 'scarlet_emberroot' : 'silver_moonfern',
        value: 1,
      });
    }
  }
  const startingShards = getConfig('startingShards') as number;
  const startingLadle = Math.max(0, Math.floor((startRound - 1) / 3));
  const startingVp = Math.max(0, (startRound - 1) * 5);

  const normalizedColor = normalizeHexColor(potionColor, '#10B981');
  const accentColor = resolvePotionPalette(normalizedColor).coreColor;
  return {
    id,
    name,
    isHuman,
    persona,
    potionColor: normalizedColor,
    accentColor,
    pouchInventory: pouch,
    remainingPouch: shuffle(pouch),
    drawnTokens: [],
    cursorPos: startingLadle,
    ladleOffset: startingLadle,
    tailwindOffset: 0,
    sootSum: 0,
    boiledOver: false,
    stopped: false,
    flaskFull: true,
    coins: 0,
    aetherShards: startingShards,
    vp: startingVp,
    roundVpGained: 0,
    roundCoinsGained: 0,
    roundBonusDieNote: null,
    roundStarcapVp: 0,
    roundStarcapShards: 0,
    roundStarcapSteps: 0,
    roundMoonfernShards: 0,
    roundMoonfernVp: 0,
    roundScarabVp: 0,
    roundScarabShards: 0,
    roundScarabSteps: 0,
    roundSuncombCount: 0,
    roundSparkleShards: 0,
    roundTrackVp: 0,
    roundTrackCoins: 0,
    boilOverChoiceMade: false,
    boilOverChosenReward: null,
    marketBuysThisRound: [],
    marketCartThisRound: [],
    firstSootDiscountUsed: false,
    firstBotanicalBonusUsed: false,
  };
}

export function createParticipants(
  rivalCount: 0 | 1 | 2,
  startRound = 1,
  playerPotionColor = '#10B981',
): CauldronPlayerState[] {
  const normalizedPlayerColor = normalizeHexColor(
    playerPotionColor,
    '#10B981',
  );
  const rivalCandidateHexes = [
    '#0EA5E9',
    '#F59E0B',
    '#8B5CF6',
    '#EF4444',
    '#10B981',
    '#EC4899',
  ];
  const rivalColorPool = rivalCandidateHexes.filter(
    (c) =>
      c.toUpperCase() !== normalizedPlayerColor &&
      colorDistanceRgb(c, normalizedPlayerColor) >= 65,
  );
  const fallbackPool = rivalCandidateHexes.filter(
    (c) => c.toUpperCase() !== normalizedPlayerColor,
  );
  const finalPool = rivalColorPool.length >= 2 ? rivalColorPool : fallbackPool;

  const list: CauldronPlayerState[] = [
    createCauldronParticipant(
      'player',
      'Apprentice (You)',
      true,
      'human',
      normalizedPlayerColor,
      startRound,
    ),
  ];
  if (rivalCount >= 1) {
    list.push(
      createCauldronParticipant(
        'lyra',
        'Master Lyra',
        false,
        'cautious',
        finalPool[0] ?? '#0EA5E9',
        startRound,
      ),
    );
  }
  if (rivalCount >= 2) {
    list.push(
      createCauldronParticipant(
        'orin',
        'Master Orin',
        false,
        'aggressive',
        finalPool[1] ?? '#F59E0B',
        startRound,
      ),
    );
  }
  return list;
}

export function buildForecastDeck(totalRounds: number): GuildForecast[] {
  const nonFinale = shuffle(
    GUILD_FORECASTS.filter((f) => f.id !== 'grand_finale'),
  );
  const finale = GUILD_FORECASTS.find((f) => f.id === 'grand_finale')!;
  const deck: GuildForecast[] = [];
  for (let i = 0; i < totalRounds - 1; i += 1) {
    deck.push(nonFinale[i % nonFinale.length]);
  }
  deck.push(finale);
  return deck;
}

export function getSootLimit(forecast: GuildForecast | null): number {
  const baseLimit = getConfig('maxVolatileSoot') as number;
  return forecast?.id === 'calm_crucibles' ? baseLimit + 1 : baseLimit;
}

export function computeBustOdds(
  player: CauldronPlayerState,
  forecast: GuildForecast | null,
): BustOddsSummary {
  const sootLimit = getSootLimit(forecast);
  const remaining = player.remainingPouch;
  let bustingCount = 0;

  const map = new Map<
    IngredientFamily,
    {
      count: number;
      values: Record<number, number>;
      bustValues: Record<number, boolean>;
    }
  >();

  for (const tok of remaining) {
    let willBust = false;
    if (tok.family === 'volatile_soot') {
      const effectiveVal =
        forecast?.id === 'soot_storm' && !player.firstSootDiscountUsed
          ? Math.max(0, tok.value - 1)
          : tok.value;
      if (player.sootSum + effectiveVal > sootLimit) {
        bustingCount += 1;
        willBust = true;
      }
    }
    const existing = map.get(tok.family) ?? {
      count: 0,
      values: {},
      bustValues: {},
    };
    existing.count += 1;
    existing.values[tok.value] = (existing.values[tok.value] ?? 0) + 1;
    if (willBust) {
      existing.bustValues[tok.value] = true;
    }
    map.set(tok.family, existing);
  }

  const order: IngredientFamily[] = [
    'volatile_soot',
    'solar_citron',
    'azure_dewbell',
    'scarlet_emberroot',
    'violet_starcap',
    'silver_moonfern',
    'iron_scarab',
    'gilded_suncomb',
  ];

  const total = remaining.length;
  const bustProbability =
    total > 0 ? Math.round((bustingCount / total) * 100) : 0;

  const countsByFamily = order
    .filter((f) => map.has(f))
    .map((f) => {
      const meta = INGREDIENT_META[f];
      const entry = map.get(f)!;
      return {
        family: f,
        name: meta.name,
        color: meta.color,
        count: entry.count,
        probability: total > 0 ? Math.round((entry.count / total) * 100) : 0,
        values: entry.values,
        bustValues: entry.bustValues,
      };
    });

  return {
    totalRemaining: total,
    bustingCount,
    safeCount: Math.max(0, total - bustingCount),
    bustProbability,
    safeProbability: total > 0 ? Math.max(0, 100 - bustProbability) : 0,
    countsByFamily,
  };
}

export function prepareRoundForParticipants(
  players: CauldronPlayerState[],
  round: number,
  forecast: GuildForecast,
): void {
  const maxSlot = getConfig('maxCrucibleSlot') as number;
  const maxVp = players.reduce((acc, p) => Math.max(acc, p.vp), 0);

  for (const p of players) {
    // Mid-game Round 6 escalation: +1 Volatile Soot-1 added to every apothecary's pouch
    if (round === 6) {
      p.pouchInventory.push({
        uid: nextTokenUid('soot_r6'),
        family: 'volatile_soot',
        value: 1,
      });
    }
    p.remainingPouch = shuffle(p.pouchInventory);
    p.drawnTokens = [];
    p.sootSum = 0;
    p.boiledOver = false;
    p.stopped = false;
    p.roundVpGained = 0;
    p.roundCoinsGained = 0;
    p.roundBonusDieNote = null;
    p.roundStarcapVp = 0;
    p.roundStarcapShards = 0;
    p.roundStarcapSteps = 0;
    p.roundMoonfernShards = 0;
    p.roundMoonfernVp = 0;
    p.roundScarabVp = 0;
    p.roundScarabShards = 0;
    p.roundScarabSteps = 0;
    p.roundSuncombCount = 0;
    p.roundSparkleShards = 0;
    p.roundTrackVp = 0;
    p.roundTrackCoins = 0;
    p.boilOverChoiceMade = false;
    p.boilOverChosenReward = null;
    p.marketBuysThisRound = [];
    p.marketCartThisRound = [];
    p.firstSootDiscountUsed = false;
    p.firstBotanicalBonusUsed = false;

    // Apply start-of-round forecast effects
    if (forecast.id === 'aether_surge') {
      p.aetherShards += 1;
    } else if (forecast.id === 'steady_ladle') {
      p.ladleOffset = Math.min(14, p.ladleOffset + 1);
    } else if (forecast.id === 'refill_station') {
      p.flaskFull = true;
    } else if (forecast.id === 'guild_tribute') {
      if (p.vp >= maxVp && round > 1) {
        p.vp += 2;
      } else if (round > 1) {
        p.coins += 3;
      }
    }

    // Tail-Wind catch-up markers (active in Rounds 2–9)
    let tailwind =
      round >= 2 ? countTailwindMarkersBetween(p.vp, maxVp) : 0;
    if (forecast.id === 'tailwind_gust') {
      tailwind *= 2;
    }
    p.tailwindOffset = tailwind;
    p.cursorPos = Math.min(maxSlot, p.ladleOffset + p.tailwindOffset);
  }
}

export function pullTokenFromPouch(
  player: CauldronPlayerState,
): TokenInstance | null {
  if (
    player.stopped ||
    player.boiledOver ||
    player.remainingPouch.length === 0
  ) {
    return null;
  }
  const idx = randomIndex(player.remainingPouch.length);
  const [rawToken] = player.remainingPouch.splice(idx, 1);
  return rawToken ?? null;
}

export function returnTokenToPouch(
  player: CauldronPlayerState,
  token: TokenInstance,
): void {
  if (!player.remainingPouch.some((t) => t.uid === token.uid)) {
    player.remainingPouch.push(token);
    player.remainingPouch = shuffle(player.remainingPouch);
  }
}

export function pullDewbellPeekTokens(
  player: CauldronPlayerState,
  count: number,
): TokenInstance[] {
  const revealed: TokenInstance[] = [];
  const target = Math.min(Math.max(1, count), player.remainingPouch.length);
  for (let i = 0; i < target; i += 1) {
    const tok = player.remainingPouch.pop();
    if (tok) revealed.push(tok);
  }
  return revealed;
}

export function returnTokensToPouch(
  player: CauldronPlayerState,
  tokens: TokenInstance[],
): void {
  for (const tok of tokens) {
    if (!player.remainingPouch.some((t) => t.uid === tok.uid)) {
      player.remainingPouch.push(tok);
    }
  }
  player.remainingPouch = shuffle(player.remainingPouch);
}

function pickBestAiDewbellToken(
  ai: CauldronPlayerState,
  revealed: TokenInstance[],
  forecast: GuildForecast | null,
): TokenInstance | null {
  const sootLimit = getSootLimit(forecast);
  let best: TokenInstance | null = null;
  let bestScore = -999;

  for (const tok of revealed) {
    if (tok.family === 'volatile_soot') {
      const effectiveSoot =
        forecast?.id === 'soot_storm' && !ai.firstSootDiscountUsed
          ? Math.max(0, tok.value - 1)
          : tok.value;
      if (ai.sootSum + effectiveSoot > sootLimit) {
        continue;
      }
      // Only take soot if plenty of margin & aggressive persona
      const marginAfter = sootLimit - (ai.sootSum + effectiveSoot);
      if (ai.persona !== 'aggressive' || marginAfter < 2) {
        continue;
      }
      const sc = tok.value * 0.5;
      if (sc > bestScore) {
        bestScore = sc;
        best = tok;
      }
      continue;
    }

    let score = tok.value * 3;
    const prev = ai.drawnTokens[ai.drawnTokens.length - 1];
    if (tok.family === 'solar_citron' && prev?.family === 'volatile_soot') {
      score += 8;
    }
    if (tok.family === 'silver_moonfern') {
      score += 5;
    }
    if (tok.family === 'gilded_suncomb') {
      score += 6;
    }
    if (tok.family === 'violet_starcap' || tok.family === 'iron_scarab') {
      score += 4;
    }
    if (score > bestScore) {
      bestScore = score;
      best = tok;
    }
  }
  return best;
}

export function resolveDrawnTokenForPlayer(
  player: CauldronPlayerState,
  rawToken: TokenInstance,
  recipeSet: RecipeSetId,
  forecast: GuildForecast | null,
  isPeekDraw = false,
  chainDepth = 0,
): DrawOutcome {
  const maxSlot = getConfig('maxCrucibleSlot') as number;
  const sootLimit = getSootLimit(forecast);

  let fromSlot = player.cursorPos;
  let prevDrawn = player.drawnTokens[player.drawnTokens.length - 1];
  let bonusSteps = 0;
  let sootDelta = 0;
  let sootAdded: number | undefined;
  let bonusShardEarned = 0;
  let synergyLabel: string | null = null;
  let dewbellPeekTokens: TokenInstance[] | null = null;
  let returnedSootToken: DrawnToken | null = null;

  // Forecast: Apothecary's Draft (+1 on first safe botanical)
  if (
    forecast?.id === 'alchemist_draft' &&
    rawToken.family !== 'volatile_soot' &&
    !player.firstBotanicalBonusUsed
  ) {
    player.firstBotanicalBonusUsed = true;
    bonusSteps += 1;
    synergyLabel = 'Draft +1';
  }

  switch (rawToken.family) {
    case 'volatile_soot': {
      let sootAdd = rawToken.value;
      if (forecast?.id === 'soot_storm' && !player.firstSootDiscountUsed) {
        player.firstSootDiscountUsed = true;
        sootAdd = Math.max(0, sootAdd - 1);
        synergyLabel = 'Tempered -1 Soot';
      }
      sootDelta = sootAdd;
      sootAdded = sootAdd;
      player.sootSum += sootAdd;
      break;
    }
    case 'scarlet_emberroot': {
      // Reliable, safe filler that dilutes your pouch
      break;
    }
    case 'solar_citron': {
      // Immediate: If immediately previous chip was Volatile Soot, return that Soot chip to pouch!
      if (prevDrawn?.family === 'volatile_soot') {
        const poppedSoot = player.drawnTokens.pop()!;
        returnedSootToken = poppedSoot;
        const sootSub = poppedSoot.sootAdded ?? poppedSoot.value;
        player.sootSum = Math.max(0, player.sootSum - sootSub);
        sootDelta = -sootSub;
        returnTokenToPouch(player, {
          uid: poppedSoot.uid,
          family: poppedSoot.family,
          value: poppedSoot.value,
        });
        fromSlot =
          player.drawnTokens.length > 0
            ? player.drawnTokens[player.drawnTokens.length - 1].slot
            : Math.min(maxSlot, player.ladleOffset + player.tailwindOffset);
        prevDrawn = player.drawnTokens[player.drawnTokens.length - 1];

        if (recipeSet === 'grandmaster') {
          bonusSteps += 1;
          synergyLabel = `Returned Soot -${sootSub} & +1 Spot!`;
        } else {
          synergyLabel = `Returned Soot -${sootSub} to Pouch!`;
        }
      }
      break;
    }
    case 'azure_dewbell': {
      if (player.remainingPouch.length > 0 && !isPeekDraw) {
        const revealed = pullDewbellPeekTokens(player, rawToken.value);
        if (revealed.length > 0) {
          if (player.isHuman) {
            dewbellPeekTokens = revealed;
            synergyLabel = `Draw ${revealed.length} Chip${revealed.length > 1 ? 's' : ''}!`;
          } else {
            // AI immediately evaluates its Dewbell draw
            const chosen = pickBestAiDewbellToken(player, revealed, forecast);
            if (chosen) {
              const rest = revealed.filter((t) => t.uid !== chosen.uid);
              returnTokensToPouch(player, rest);
              if (recipeSet === 'grandmaster') {
                bonusShardEarned += 1;
              }
              // Defer placing AI chosen chip until after this Dewbell lands on track
              dewbellPeekTokens = [chosen];
            } else {
              returnTokensToPouch(player, revealed);
            }
          }
        }
      }
      break;
    }
    case 'silver_moonfern': {
      // End-of-Round Ability (Step B)
      break;
    }
    case 'violet_starcap': {
      // End-of-Round Ability (Step B)
      break;
    }
    case 'iron_scarab': {
      // End-of-Round Ability (Step B)
      break;
    }
    case 'gilded_suncomb': {
      // Immediate: Potato synergy in cauldron
      const potatoCount = player.drawnTokens.filter(
        (t) => t.family === 'scarlet_emberroot',
      ).length;
      if (recipeSet === 'apprentice') {
        if (potatoCount >= 3) {
          bonusSteps += 2;
          synergyLabel = 'Suncomb +2 (3+ Potatoes)!';
        } else if (potatoCount >= 1) {
          bonusSteps += 1;
          synergyLabel = `Suncomb +1 (${potatoCount} Potato)!`;
        }
      } else {
        if (potatoCount >= 1) {
          bonusSteps += potatoCount;
          synergyLabel = `Suncomb +${potatoCount} (${potatoCount} Potato)!`;
        }
      }
      break;
    }
  }

  const totalStep = rawToken.value + bonusSteps;
  const toSlot = Math.min(maxSlot, fromSlot + totalStep);
  player.cursorPos = toSlot;
  player.aetherShards += bonusShardEarned;

  const boiledOver = player.sootSum > sootLimit;
  if (boiledOver) {
    player.boiledOver = true;
    player.stopped = true;
    if (player.isHuman && dewbellPeekTokens) {
      returnTokensToPouch(player, dewbellPeekTokens);
      dewbellPeekTokens = null;
    }
  }

  const drawnToken: DrawnToken = {
    ...rawToken,
    slot: toSlot,
    bonusSteps,
    sootAdded,
    effectNote: synergyLabel ?? undefined,
  };
  player.drawnTokens.push(drawnToken);

  // If AI picked a Dewbell chip, resolve it cleanly right after Dewbell is on track
  if (!player.isHuman && !boiledOver && dewbellPeekTokens && dewbellPeekTokens.length > 0) {
    const aiChosen = dewbellPeekTokens[0];
    dewbellPeekTokens = null;
    resolveDrawnTokenForPlayer(
      player,
      aiChosen,
      recipeSet,
      forecast,
      chainDepth >= 2,
      chainDepth + 1,
    );
  }

  if (
    player.remainingPouch.length === 0 &&
    (!player.isHuman || !dewbellPeekTokens || dewbellPeekTokens.length === 0)
  ) {
    player.stopped = true;
  }

  return {
    token: drawnToken,
    fromSlot,
    toSlot,
    boiledOver,
    bonusShardEarned,
    sootDelta,
    dewbellPeekTokens,
    returnedSootToken,
    synergyLabel,
  };
}

export function drawNextTokenForPlayer(
  player: CauldronPlayerState,
  recipeSet: RecipeSetId,
  forecast: GuildForecast | null,
  isPeekDraw = false,
): DrawOutcome | null {
  const rawToken = pullTokenFromPouch(player);
  if (!rawToken) return null;
  return resolveDrawnTokenForPlayer(
    player,
    rawToken,
    recipeSet,
    forecast,
    isPeekDraw,
  );
}

export function canUseCoolantFlask(player: CauldronPlayerState): boolean {
  if (!player.flaskFull || player.boiledOver || player.stopped) return false;
  const last = player.drawnTokens[player.drawnTokens.length - 1];
  return Boolean(last && last.family === 'volatile_soot');
}

export function applyCoolantFlaskToPlayer(
  player: CauldronPlayerState,
  forecast: GuildForecast | null,
): number | null {
  if (!canUseCoolantFlask(player)) return null;
  const last = player.drawnTokens.pop()!;
  player.flaskFull = false;

  const sootReduced =
    last.sootAdded !== undefined
      ? last.sootAdded
      : forecast?.id === 'soot_storm' &&
        player.drawnTokens.every((t) => t.family !== 'volatile_soot')
      ? Math.max(0, last.value - 1)
      : last.value;

  player.sootSum = Math.max(0, player.sootSum - sootReduced);
  const prevSlot =
    player.drawnTokens.length > 0
      ? player.drawnTokens[player.drawnTokens.length - 1].slot
      : player.ladleOffset + player.tailwindOffset;
  player.cursorPos = prevSlot;
  player.remainingPouch.push({
    uid: last.uid,
    family: last.family,
    value: last.value,
  });
  player.remainingPouch = shuffle(player.remainingPouch);
  return sootReduced;
}

export function decideAiShouldDraw(
  ai: CauldronPlayerState,
  forecast: GuildForecast | null,
  assistOn: boolean,
): boolean {
  if (ai.stopped || ai.boiledOver || ai.remainingPouch.length === 0) {
    return false;
  }

  // If AI can safely stabilize its last volatile soot before continuing, do so if pressured
  const sootLimit = getSootLimit(forecast);
  if (canUseCoolantFlask(ai) && ai.sootSum >= sootLimit - 1) {
    applyCoolantFlaskToPlayer(ai, forecast);
  }

  const odds = computeBustOdds(ai, forecast);
  const remainingMargin = sootLimit - ai.sootSum;

  if (remainingMargin >= 3) return true;
  if (remainingMargin === 2) {
    return odds.bustProbability <= (ai.persona === 'aggressive' ? 42 : 28);
  }
  if (remainingMargin === 1) {
    const threshold =
      ai.persona === 'aggressive' ? (assistOn ? 24 : 33) : assistOn ? 14 : 20;
    return odds.bustProbability <= threshold;
  }
  // At 0 margin (sootSum === sootLimit), only draw if bustProbability <= 15% for Orin
  return ai.persona === 'aggressive' && !assistOn && odds.bustProbability <= 14;
}

export interface BonusDieRollResult {
  playerId: string;
  playerName: string;
  isHuman: boolean;
  space: number;
  face: GuildBonusDieFace;
}

export interface BonusDieEligibility {
  maxSpace: number;
  winners: CauldronPlayerState[];
  humanEligible: boolean;
}

export function getBonusDieWinners(
  players: CauldronPlayerState[],
): BonusDieEligibility {
  const nonBusted = players.filter((p) => !p.boiledOver);
  if (nonBusted.length === 0) {
    return {maxSpace: -1, winners: [], humanEligible: false};
  }
  const maxSpace = Math.max(...nonBusted.map((p) => getScoringSpace(p)));
  const winners = nonBusted.filter((p) => getScoringSpace(p) === maxSpace);
  const humanEligible = winners.some((p) => p.isHuman);
  return {maxSpace, winners, humanEligible};
}

export function prepareResolutionPhase(
  players: CauldronPlayerState[],
  _forecast: GuildForecast | null,
): {
  highestSafePos: number;
  eligibleNames: string[];
  humanEligible: boolean;
  winnerIds: string[];
} {
  const {maxSpace, winners, humanEligible} = getBonusDieWinners(players);
  const eligibleNames = winners.map((p) => (p.isHuman ? 'You' : p.name));
  const winnerIds = winners.map((p) => p.id);

  for (const p of players) {
    const scoringSpace = getScoringSpace(p);
    const slotInfo = CRUCIBLE_TRACK[scoringSpace] ?? CRUCIBLE_TRACK[0];
    p.roundVpGained = 0;
    p.roundCoinsGained = 0;
    p.roundBonusDieNote = null;
    p.roundStarcapVp = 0;
    p.roundStarcapShards = 0;
    p.roundStarcapSteps = 0;
    p.roundMoonfernShards = 0;
    p.roundMoonfernVp = 0;
    p.roundScarabVp = 0;
    p.roundScarabShards = 0;
    p.roundScarabSteps = 0;
    p.roundSuncombCount = p.drawnTokens.filter(
      (t) => t.family === 'gilded_suncomb',
    ).length;
    p.roundSparkleShards = 0;
    p.roundTrackVp = slotInfo.vp;
    p.roundTrackCoins = slotInfo.coins;
    p.boilOverChoiceMade = false;
    p.boilOverChosenReward = null;
  }

  return {
    highestSafePos: maxSpace,
    eligibleNames,
    humanEligible,
    winnerIds,
  };
}

export function executeStep1BonusDie(
  players: CauldronPlayerState[],
): BonusDieRollResult[] {
  const maxSlot = getConfig('maxCrucibleSlot') as number;
  const {maxSpace, winners} = getBonusDieWinners(players);
  if (winners.length === 0) return [];

  const winnerIdSet = new Set(winners.map((w) => w.id));
  for (const p of players) {
    if (!winnerIdSet.has(p.id)) {
      p.roundBonusDieNote = null;
    }
  }

  const results: BonusDieRollResult[] = [];
  for (const p of winners) {
    const face =
      GUILD_BONUS_DIE_FACES[
        randomIndex(GUILD_BONUS_DIE_FACES.length)
      ];
    p.roundBonusDieNote = face;
    if (face === '+1 VP') {
      p.vp += 1;
      p.roundVpGained += 1;
    } else if (face === '+2 VP') {
      p.vp += 2;
      p.roundVpGained += 2;
    } else if (face === '+1 Shard') {
      p.aetherShards += 1;
    } else if (face === '+1 Start Drop') {
      p.ladleOffset = Math.min(maxSlot - 1, p.ladleOffset + 1);
    } else if (face === '+1 Potato') {
      p.pouchInventory.push({
        uid: nextTokenUid('die_potato'),
        family: 'scarlet_emberroot',
        value: 1,
      });
    }
    results.push({
      playerId: p.id,
      playerName: p.isHuman ? 'You' : p.name,
      isHuman: p.isHuman,
      space: maxSpace,
      face,
    });
  }
  return results;
}

export function executeStep2IngredientEffects(
  players: CauldronPlayerState[],
  recipeSet: RecipeSetId,
  forecast: GuildForecast | null,
): void {
  const maxSlot = getConfig('maxCrucibleSlot') as number;
  const scarabCounts = players.map(
    (p) => p.drawnTokens.filter((t) => t.family === 'iron_scarab').length,
  );
  const maxScarab = scarabCounts.reduce((m, c) => Math.max(m, c), 0);
  const scarabWinners =
    maxScarab > 0 ? scarabCounts.filter((c) => c === maxScarab).length : 0;

  players.forEach((p, idx) => {
    let bonusVp = 0;
    let bonusShards = 0;
    let bonusLadleSteps = 0;

    // 1. Silver Moonfern: last or 2nd-to-last chip in cauldron
    const lastTwo = p.drawnTokens.slice(-2);
    const moonfernLast2 = lastTwo.filter(
      (t) => t.family === 'silver_moonfern',
    ).length;
    if (moonfernLast2 > 0) {
      p.roundMoonfernShards = moonfernLast2;
      bonusShards += moonfernLast2;
      if (recipeSet === 'grandmaster') {
        p.roundMoonfernVp = moonfernLast2;
        bonusVp += moonfernLast2;
      } else {
        p.roundMoonfernVp = 0;
      }
    }

    // 2. Violet Starcap: 1 / 2 / 3+ in cauldron
    const starcapCount = p.drawnTokens.filter(
      (t) => t.family === 'violet_starcap',
    ).length;
    if (starcapCount > 0) {
      let starVp = 0;
      let starShards = 0;
      let starLadle = 0;
      if (recipeSet === 'apprentice') {
        if (starcapCount === 1) {
          starVp = 1;
        } else if (starcapCount === 2) {
          starVp = 1;
          starShards = 1;
        } else {
          starVp = 2;
          starLadle = 1;
        }
      } else {
        if (starcapCount === 1) {
          starVp = 2;
        } else if (starcapCount === 2) {
          starVp = 2;
          starShards = 1;
        } else {
          starVp = 4;
          starLadle = 2;
        }
      }
      if (forecast?.id === 'double_starcap') {
        starVp *= 2;
      }
      p.roundStarcapVp = starVp;
      p.roundStarcapShards = starShards;
      p.roundStarcapSteps = starLadle;
      bonusVp += starVp;
      bonusShards += starShards;
      bonusLadleSteps += starLadle;
    }

    // 3. Iron Scarab: majority / tie comparison across rivals (or Solo mode)
    const scarabCount = scarabCounts[idx] ?? 0;
    if (scarabCount > 0) {
      let scarabLadle = 0;
      let scarabShards = 0;
      const stepAmt = recipeSet === 'grandmaster' ? 2 : 1;

      if (players.length === 1) {
        // Solo mode: 1 Scarab = +stepAmt Start Drop; 2+ Scarabs = +stepAmt Start Drop & +1 Aether Shard
        scarabLadle = stepAmt;
        if (scarabCount >= 2) {
          scarabShards = 1;
        }
      } else if (scarabCount === maxScarab && maxScarab > 0) {
        scarabLadle = stepAmt;
        if (scarabWinners === 1) {
          scarabShards = 1;
        }
      }

      p.roundScarabVp = 0;
      p.roundScarabShards = scarabShards;
      p.roundScarabSteps = scarabLadle;
      bonusShards += scarabShards;
      bonusLadleSteps += scarabLadle;
    }

    p.roundSuncombCount = p.drawnTokens.filter(
      (t) => t.family === 'gilded_suncomb',
    ).length;

    if (bonusLadleSteps > 0) {
      p.ladleOffset = Math.min(maxSlot - 1, p.ladleOffset + bonusLadleSteps);
    }

    p.vp += bonusVp;
    p.roundVpGained += bonusVp;
    p.aetherShards += bonusShards;
  });
}

export function executeStep3ShardDrop(
  players: CauldronPlayerState[],
  forecast: GuildForecast | null,
): void {
  for (const p of players) {
    const scoringSpace = getScoringSpace(p);
    const slotInfo = CRUCIBLE_TRACK[scoringSpace] ?? CRUCIBLE_TRACK[0];
    if (slotInfo.sparkle) {
      const drop = forecast?.id === 'emerald_tide' ? 2 : 1;
      p.roundSparkleShards = drop;
      p.aetherShards += drop;
    } else {
      p.roundSparkleShards = 0;
    }
  }
}

export function executeStep4TrackYield(
  players: CauldronPlayerState[],
  forecast: GuildForecast | null,
): void {
  for (const p of players) {
    if (!p.boiledOver) {
      p.vp += p.roundTrackVp;
      p.roundVpGained += p.roundTrackVp;
      p.coins += p.roundTrackCoins;
      p.roundCoinsGained += p.roundTrackCoins;
      p.boilOverChoiceMade = true;
    } else if (!p.isHuman) {
      const pickVp =
        forecast?.id === 'grand_finale' ||
        p.roundTrackVp >= p.roundTrackCoins * 0.65;
      p.boilOverChoiceMade = true;
      p.boilOverChosenReward = pickVp ? 'vp' : 'coins';
      if (pickVp) {
        p.vp += p.roundTrackVp;
        p.roundVpGained += p.roundTrackVp;
      } else {
        p.coins += p.roundTrackCoins;
        p.roundCoinsGained += p.roundTrackCoins;
      }
    } else {
      // Human boiled over: wait for explicit Keep VP or Keep Coins click
      p.boilOverChoiceMade = false;
    }
  }
}

export function applyHumanBoilOverChoice(
  human: CauldronPlayerState,
  choice: 'vp' | 'coins',
  _forecast: GuildForecast | null,
): void {
  if (!human.boiledOver || human.boilOverChoiceMade) return;
  const scoringSpace = getScoringSpace(human);
  const slotInfo = CRUCIBLE_TRACK[scoringSpace] ?? CRUCIBLE_TRACK[0];
  if (choice === 'vp') {
    human.vp += slotInfo.vp;
    human.roundVpGained += slotInfo.vp;
  } else {
    human.coins += slotInfo.coins;
    human.roundCoinsGained += slotInfo.coins;
  }
  human.boilOverChoiceMade = true;
  human.boilOverChosenReward = choice;
}

export function getOfferPrice(
  offer: MarketOffer,
  forecast: GuildForecast | null,
): number {
  if (forecast?.id === 'golden_harvest') {
    return Math.max(2, offer.cost - 2);
  }
  return offer.cost;
}

export function getAvailableMarketOffers(
  round: number,
  forecast: GuildForecast | null,
): Array<MarketOffer & {effectiveCost: number}> {
  return MARKET_CATALOG.filter((o) => o.unlockRound <= round).map((o) => ({
    ...o,
    effectiveCost: getOfferPrice(o, forecast),
  }));
}

export function createInitialMarketStock(playerCount = 1): MarketStockMap {
  const n = Math.max(1, Math.floor(playerCount));
  const stock: MarketStockMap = {
    volatile_soot: {},
    scarlet_emberroot: {1: 5 * n},
    silver_moonfern: {1: 4 * n, 2: 3 * n, 4: 3 * n},
    azure_dewbell: {1: 4 * n, 2: 3 * n, 4: 3 * n},
    gilded_suncomb: {1: 4 * n, 2: 3 * n, 4: 3 * n},
    solar_citron: {1: 4 * n, 2: 3 * n, 4: 3 * n},
    violet_starcap: {1: 4 * n},
    iron_scarab: {1: 3 * n},
  };
  for (const offer of MARKET_CATALOG) {
    if (stock[offer.family][offer.value] === undefined) {
      stock[offer.family][offer.value] = offer.stockPerPlayer * n;
    }
  }
  return stock;
}

export function getMarketStockCount(
  marketStock: MarketStockMap,
  family: IngredientFamily,
  value: 1 | 2 | 4,
): number {
  return Math.max(0, marketStock[family]?.[value] ?? 0);
}

export function deductMarketStock(
  marketStock: MarketStockMap,
  family: IngredientFamily,
  value: 1 | 2 | 4,
): boolean {
  const current = getMarketStockCount(marketStock, family, value);
  if (current <= 0) return false;
  marketStock[family][value] = current - 1;
  return true;
}

export function performAiMarketPurchasesForPlayer(
  ai: CauldronPlayerState,
  round: number,
  forecast: GuildForecast | null,
  assistOn: boolean,
  marketStock?: MarketStockMap,
): AiMarketPurchaseLog[] {
  const maxBuys = getConfig('maxMarketBuysPerRound') as number;
  const totalRounds = getConfig('totalRounds') as number;
  const logs: AiMarketPurchaseLog[] = [];

  // Round 9: keep unspent Coins (5:1 VP) and Shards (2:1 VP) for final conversion!
  if (round >= totalRounds || ai.marketBuysThisRound.length >= maxBuys) {
    return logs;
  }

  const offers = getAvailableMarketOffers(round, forecast);
  const preferredOrder: IngredientFamily[] =
    ai.persona === 'cautious'
      ? [
          'solar_citron',
          'azure_dewbell',
          'silver_moonfern',
          'violet_starcap',
          'iron_scarab',
          'gilded_suncomb',
          'scarlet_emberroot',
        ]
      : [
          'gilded_suncomb',
          'azure_dewbell',
          'iron_scarab',
          'violet_starcap',
          'solar_citron',
          'silver_moonfern',
          'scarlet_emberroot',
        ];

  const boughtFamilies = new Set<IngredientFamily>(ai.marketBuysThisRound);
  for (let b = boughtFamilies.size; b < maxBuys; b += 1) {
    const affordable = offers.filter(
      (o) =>
        !boughtFamilies.has(o.family) &&
        o.effectiveCost <= ai.coins &&
        (marketStock
          ? getMarketStockCount(marketStock, o.family, o.value) > 0
          : true),
    );
    if (affordable.length === 0) break;

    affordable.sort((a, c) => {
      if (assistOn) {
        return a.value - c.value;
      }
      const rankA = preferredOrder.indexOf(a.family);
      const rankC = preferredOrder.indexOf(c.family);
      if (c.value !== a.value) return c.value - a.value;
      return rankA - rankC;
    });

    const pick = affordable[0];
    if (marketStock && !deductMarketStock(marketStock, pick.family, pick.value)) {
      continue;
    }
    ai.coins -= pick.effectiveCost;
    ai.marketBuysThisRound.push(pick.family);
    ai.pouchInventory.push({
      uid: nextTokenUid(pick.family),
      family: pick.family,
      value: pick.value,
    });
    boughtFamilies.add(pick.family);
    logs.push({
      rivalId: ai.id,
      rivalName: ai.name,
      family: pick.family,
      value: pick.value,
      costPaid: pick.effectiveCost,
    });
  }
  return logs;
}

export function performAiMarketPurchasesForRound(
  players: CauldronPlayerState[],
  round: number,
  forecast: GuildForecast | null,
  assistOn: boolean,
  marketStock: MarketStockMap,
): AiMarketPurchaseLog[] {
  const allLogs: AiMarketPurchaseLog[] = [];
  for (const p of players) {
    if (p.isHuman) continue;
    const logs = performAiMarketPurchasesForPlayer(
      p,
      round,
      forecast,
      assistOn,
      marketStock,
    );
    allLogs.push(...logs);
  }
  return allLogs;
}

export function performAiShardUpgradesAndCleanup(
  ai: CauldronPlayerState,
  round: number,
): void {
  const shardCost = getConfig('shardUpgradeCost') as number;
  const totalRounds = getConfig('totalRounds') as number;
  const maxSlot = getConfig('maxCrucibleSlot') as number;

  if (round >= totalRounds) {
    ai.tailwindOffset = 0;
    return;
  }

  while (ai.aetherShards >= shardCost) {
    if (!ai.flaskFull) {
      ai.aetherShards -= shardCost;
      ai.flaskFull = true;
    } else if (ai.ladleOffset < maxSlot - 1) {
      ai.aetherShards -= shardCost;
      ai.ladleOffset += 1;
    } else {
      break;
    }
  }

  // Unspent coins expire at end of shopping
  ai.coins = 0;
  // Clear temporary Tail-Wind stone at end of Step F
  ai.tailwindOffset = 0;
}

export function performAiMarketAndUpgrades(
  ai: CauldronPlayerState,
  round: number,
  forecast: GuildForecast | null,
  assistOn: boolean,
  marketStock?: MarketStockMap,
): void {
  performAiMarketPurchasesForPlayer(ai, round, forecast, assistOn, marketStock);
  performAiShardUpgradesAndCleanup(ai, round);
}

export function applyFinalRoundConversion(players: CauldronPlayerState[]): void {
  for (const p of players) {
    const coinVp = Math.floor(p.coins / 5);
    const shardVp = Math.floor(p.aetherShards / 2);
    p.vp += coinVp + shardVp;
    p.coins = 0;
    p.tailwindOffset = 0;
  }
}
