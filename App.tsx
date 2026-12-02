// tslint:disable
/* eslint-disable */
import {
  HelpCircle,
  Home,
  Menu,
  Package,
  Play,
  RotateCw,
  Shield,
  Sparkles,
  Star,
  Trophy,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import React, {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {AlchemistGrimoireModal} from './AlchemistGrimoire';
import {
  BazaarMarketStands,
  IngredientTokenChip,
  MedievalMarketplaceModal,
} from './BazaarMarket';
import {
  AccessibilitySettings,
  ConfigKey,
  CRUCIBLE_TRACK,
  DEFAULT_ACCESSIBILITY_SETTINGS,
  getConfig,
  GUILD_BONUS_DIE_FACES,
  GuildBonusDieFace,
  GuildForecast,
  INGREDIENT_META,
  IngredientFamily,
  MARKET_CATALOG,
  MarketStockMap,
  normalizeHexColor,
  POTION_ELIXIR_OPTIONS,
  PotionElixirPalette,
  PURCHASABLE_FAMILIES,
  RecipeSetId,
  resolvePotionPalette,
  TextSizeMode,
  TRACK_ASSET_URL,
} from './constants';
import {
  applyCoolantFlaskToPlayer,
  applyFinalRoundConversion,
  applyHumanBoilOverChoice,
  BonusDieRollResult,
  buildForecastDeck,
  canUseCoolantFlask,
  CauldronPlayerState,
  computeBustOdds,
  createInitialMarketStock,
  createParticipants,
  decideAiShouldDraw,
  deductMarketStock,
  drawNextTokenForPlayer,
  DrawOutcome,
  executeStep1BonusDie,
  executeStep2IngredientEffects,
  executeStep3ShardDrop,
  executeStep4TrackYield,
  getMarketStockCount,
  getOfferPrice,
  getScoringSpace,
  getSootLimit,
  nextTokenUid,
  performAiMarketPurchasesForRound,
  performAiShardUpgradesAndCleanup,
  prepareResolutionPhase,
  prepareRoundForParticipants,
  pullTokenFromPouch,
  resolveDrawnTokenForPlayer,
  returnTokensToPouch,
  returnTokenToPouch,
  TokenInstance,
} from './gameEngine';
import {
  AccessibilityContext,
  ClusteredIngredientToken,
  HandfulCluster,
  TableShardBowl,
} from './TabletopProps';
import BackgroundMusic from './utils/BackgroundMusic';
import {computeSpiralTrackGeometry, SlotCoord} from './workbenchGeometry';
import {
  createFixedStepper,
  drawAsset,
  gameAudio,
  GameState,
  prepareCanvas,
  shuffle,
  useAssets,
  useInput,
  useIsMobile,
  useOverlayFocusNavigation,
} from './utils/helper';
import {
  usePlayground,
  usePlaygroundGameLifecycle,
  usePlaygroundResume,
  useRpc,
} from './utils/usePlayground';

import {marketOffersById, projectCauldrons} from './lan/workbench';
import type {LanWorkbench} from './lan/workbench';
import type {Action, Snapshot} from './lan/protocol';

function LanClock({deadline}: {deadline: number | null}) {
  const [now, setNow] = useState(() => performance.now());
  useEffect(() => {
    setNow(performance.now());
    if (deadline === null) return;
    const timer = window.setInterval(() => setNow(performance.now()), 200);
    return () => window.clearInterval(timer);
  }, [deadline]);
  if (deadline === null) return null;
  const seconds = Math.max(0, Math.ceil((deadline - now) / 1000));
  return <span role="timer" className="rounded bg-[#F8EDD4] px-1.5 py-0.5 text-xs font-black text-[#2F1B0C]">
    {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}
  </span>;
}

const BACKGROUND_MUSIC_URL = TRACK_ASSET_URL;
const BEST_SCORE_STORAGE_KEY = 'alembic_brew_best_vp_v1';
const ACCESSIBILITY_STORAGE_KEY = 'alembic_brew_a11y_v1';

function getStartDropPinPos(coord: {x: number; y: number}, potScale: number) {
  const s = Math.max(0.62, potScale);
  return {
    x: coord.x - 19 * s,
    y: coord.y - 23 * s,
    r: 15 * s,
    scale: s,
  };
}

function getTailWindStonePos(coord: {x: number; y: number}, potScale: number) {
  const s = Math.max(0.62, potScale);
  return {
    x: coord.x + 21 * s,
    y: coord.y - 20 * s,
    r: 15 * s,
    scale: s,
  };
}

interface CustomWindow extends Window {
  canHandleBackKey?: boolean;
}

type RoundPhase =
  | 'FORECAST'
  | 'TAILWIND'
  | 'BREWING'
  | 'RESOLVING_AI'
  | 'RESOLUTION';

type ResolutionStep = 1 | 2 | 3 | 4 | 5 | 6;
type SpotSizeMode = 'S' | 'M' | 'L';

interface FlyingTokenAnim {
  uid: string;
  family: IngredientFamily;
  value: number;
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
  elapsed: number;
  duration: number;
  skipPlopOnLand?: boolean;
}

interface LandedBounceAnim {
  uid: string;
  elapsed: number;
  duration: number;
}

interface CrucibleParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
  life: number;
  maxLife: number;
  isSmoke?: boolean;
}

interface ShockwaveRing {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: string;
  life: number;
  maxLife: number;
}

interface MessSplat {
  id: number;
  x: number;
  y: number;
  radius: number;
  angle: number;
  kind: 'scorch' | 'puddle' | 'smudge';
  color: string;
  lobes: number[];
  fizzTimer: number;
}

interface AmbientBubble {
  x: number;
  y: number;
  r: number;
  speed: number;
  alpha: number;
  phase: number;
  hueIdx: 0 | 1 | 2;
}

interface FloatingCallout {
  id: number;
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

interface MarketFlightItem {
  id: number;
  family: IngredientFamily;
  assetKey: string;
  name: string;
  value: number;
  color: string;
}

interface DraggedHandfulState {
  token: TokenInstance | null;
  originX: number;
  originY: number;
  isOverCauldron: boolean;
  isOverPouch: boolean;
  pointerId: number;
}

interface ReturningHandfulState {
  id: number;
  token: TokenInstance;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  active: boolean;
}

export interface TouchState {
  stickX: number;
  stickY: number;
  stickActive: boolean;
  held: Record<string, boolean>;
  taps: Record<string, number>;
  usingTouch: boolean;
}

const isCoarsePointer = () =>
  typeof window !== 'undefined' &&
  (window.matchMedia?.('(pointer: coarse)').matches ?? false);

const createTouchState = (usingTouch = isCoarsePointer()): TouchState => ({
  stickX: 0,
  stickY: 0,
  stickActive: false,
  held: {},
  taps: {},
  usingTouch,
});

function useTouchMode(touch: React.MutableRefObject<TouchState>): boolean {
  const [showTouchControls, setShowTouchControls] = useState(isCoarsePointer);
  useEffect(() => {
    touch.current.usingTouch = isCoarsePointer();
    let deferredTouch: boolean | null = null;
    let flushTimer = 0;
    const clearDeferred = () => {
      deferredTouch = null;
      if (flushTimer) {
        window.clearTimeout(flushTimer);
        flushTimer = 0;
      }
    };
    const clearActiveTouches = () => {
      Object.assign(touch.current, {
        stickX: 0,
        stickY: 0,
        stickActive: false,
        held: {},
        taps: {},
      });
    };
    const onPointerDown = (e: PointerEvent) => {
      const isTouch = e.pointerType === 'touch' || e.pointerType === 'pen';
      touch.current.usingTouch = isTouch;
      if (!isTouch) clearActiveTouches();
      const inModal = (e.target as Element | null)?.closest?.(
        '[data-playground-modal="true"], [data-overlay-container], dialog, [role="dialog"]',
      );
      if (inModal) {
        if (flushTimer) {
          window.clearTimeout(flushTimer);
          flushTimer = 0;
        }
        deferredTouch = isTouch;
        return;
      }
      clearDeferred();
      setShowTouchControls(isTouch);
    };
    const flushNow = () => {
      if (deferredTouch === null) return;
      const next = deferredTouch;
      clearDeferred();
      if (!next) clearActiveTouches();
      setShowTouchControls(next);
    };
    const scheduleFallbackFlush = () => {
      if (deferredTouch === null) return;
      if (flushTimer) window.clearTimeout(flushTimer);
      flushTimer = window.setTimeout(flushNow, 120);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (
        e.isComposing ||
        e.keyCode === 229 ||
        el?.isContentEditable ||
        el?.closest?.('input, textarea, select')
      ) {
        return;
      }
      if (
        e.key === 'Unidentified' ||
        e.key.startsWith('AudioVolume') ||
        e.key.startsWith('Media')
      ) {
        return;
      }
      clearDeferred();
      touch.current.usingTouch = false;
      clearActiveTouches();
      setShowTouchControls(false);
    };
    window.addEventListener('pointerdown', onPointerDown, true);
    window.addEventListener('click', flushNow, false);
    window.addEventListener('pointerup', scheduleFallbackFlush, true);
    window.addEventListener('pointercancel', scheduleFallbackFlush, true);
    window.addEventListener('blur', flushNow);
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      clearDeferred();
      window.removeEventListener('pointerdown', onPointerDown, true);
      window.removeEventListener('click', flushNow, false);
      window.removeEventListener('pointerup', scheduleFallbackFlush, true);
      window.removeEventListener('pointercancel', scheduleFallbackFlush, true);
      window.removeEventListener('blur', flushNow);
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }, [touch]);
  return showTouchControls;
}

function useTouchReset(
  touch: React.MutableRefObject<TouchState>,
  resetKey?: unknown,
  showTouchControls?: boolean,
  isGameMenuOpen?: boolean,
) {
  useEffect(() => {
    touch.current = createTouchState(touch.current.usingTouch);
  }, [touch, resetKey, isGameMenuOpen]);
  useEffect(() => {
    if (showTouchControls === false) {
      touch.current = createTouchState(touch.current.usingTouch);
    }
  }, [touch, showTouchControls]);
  useEffect(() => {
    const reset = () => {
      touch.current = createTouchState(touch.current.usingTouch);
    };
    const onVisibility = () => {
      if (document.hidden) reset();
    };
    window.addEventListener('blur', reset);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('blur', reset);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [touch]);
}

const ASSETS_MANIFEST: Record<string, string> = {
  emerald_crucible: 'assets/images/emerald_crucible.png',
  aether_shard: 'assets/images/aether_shard.png',
  token_volatile_soot: 'assets/images/token_volatile_soot.png',
  token_solar_citron: 'assets/images/token_solar_citron.png',
  token_azure_dewbell: 'assets/images/token_azure_dewbell.png',
  token_scarlet_emberroot: 'assets/images/token_scarlet_emberroot.png',
  token_violet_starcap: 'assets/images/token_violet_starcap.png',
  token_gilded_suncomb: 'assets/images/token_gilded_suncomb.png',
  token_silver_moonfern: 'assets/images/token_silver_moonfern.png',
  token_iron_scarab: 'assets/images/token_iron_scarab.png',
  stall_potato: 'assets/images/stall_potato.png',
  stall_citron: 'assets/images/stall_citron.png',
  stall_dewbell: 'assets/images/stall_dewbell.png',
  stall_moonfern: 'assets/images/stall_moonfern.png',
  stall_starcap: 'assets/images/stall_starcap.png',
  stall_scarab: 'assets/images/stall_scarab.png',
  stall_suncomb: 'assets/images/stall_suncomb.png',
};

interface CauldronLayout {
  canvasW: number;
  canvasH: number;
  cx: number;
  cy: number;
  crucibleW: number;
  crucibleH: number;
  potRadius: number;
  outerCopperRadius: number;
  potScale: number;
}

const TOKEN_ASPECT_KEY: Record<IngredientFamily, ConfigKey> = {
  volatile_soot: 'assetTokenVolatileSootAspectRatio',
  solar_citron: 'assetTokenSolarCitronAspectRatio',
  azure_dewbell: 'assetTokenAzureDewbellAspectRatio',
  scarlet_emberroot: 'assetTokenScarletEmberrootAspectRatio',
  violet_starcap: 'assetTokenVioletStarcapAspectRatio',
  gilded_suncomb: 'assetTokenGildedSuncombAspectRatio',
  silver_moonfern: 'assetTokenSilverMoonfernAspectRatio',
  iron_scarab: 'assetTokenIronScarabAspectRatio',
};

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

// ============================================================================
// APOTHECARY TABLETOP COMPONENTS (Parchment Boards, Ledger, Gems, Gauge)
// ============================================================================

function TabletopDialog({
  children,
  zIndex = 40,
  maxWidthClass = 'max-w-md',
}: {
  children: React.ReactNode;
  zIndex?: number;
  maxWidthClass?: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const fallbackTitleId = useId();
  const [titleId, setTitleId] = useState<string | undefined>(undefined);
  useOverlayFocusNavigation(containerRef, true);

  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const heading = container.querySelector<HTMLElement>(
      'h1, h2, h3, [role="heading"]',
    );
    if (heading && heading.textContent?.trim()) {
      if (!heading.id) heading.id = fallbackTitleId;
      setTitleId(heading.id);
    } else {
      setTitleId(undefined);
    }
  }, [children, fallbackTitleId]);

  useLayoutEffect(() => {
    const prev =
      document.activeElement instanceof HTMLElement &&
      document.activeElement !== document.body
        ? document.activeElement
        : null;
    return () => {
      if (prev && prev.isConnected) prev.focus();
    };
  }, []);

  return (
    <div
      ref={containerRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-label={titleId ? undefined : 'Tabletop Spellbook'}
      data-overlay-container=""
      data-playground-modal="true"
      className="absolute inset-0 bg-[#2C180B]/30 backdrop-blur-[1.5px] overflow-y-auto touch-auto"
      style={{zIndex}}>
      <div className="min-h-full flex flex-col items-center p-4">
        <div
          className={`m-auto w-full ${maxWidthClass} flex flex-col items-center`}>
          {children}
        </div>
      </div>
    </div>
  );
}

function MiniCauldronBadge({
  potionColor,
  boiledOver = false,
  size = 16,
}: {
  potionColor: string;
  boiledOver?: boolean;
  size?: number;
}) {
  const palette = resolvePotionPalette(potionColor);
  const fillCore = boiledOver ? '#e879f9' : palette.coreColor;
  const fillDeep = boiledOver ? '#6b21a8' : palette.deepColor;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="shrink-0">
      <circle cx="3" cy="12" r="2.2" fill="#44403C" stroke="#2A1810" strokeWidth="1.2" />
      <circle cx="21" cy="12" r="2.2" fill="#44403C" stroke="#2A1810" strokeWidth="1.2" />
      <circle cx="12" cy="12" r="9.5" fill="#C26A2D" stroke="#3A2414" strokeWidth="1.8" />
      <circle cx="12" cy="12" r="7.2" fill={fillDeep} stroke="#292524" strokeWidth="1.4" />
      <circle cx="12" cy="12" r="5.6" fill={fillCore} opacity="0.88" />
      <circle cx="10" cy="10" r="1.4" fill="#FFFDF5" opacity="0.75" />
    </svg>
  );
}

function TinctureBottleSwatch({
  palette,
  selected,
}: {
  palette: PotionElixirPalette;
  selected: boolean;
}) {
  return (
    <svg
      width="26"
      height="32"
      viewBox="0 0 32 42"
      aria-hidden="true"
      className="overflow-visible transition-transform"
      style={
        selected
          ? {filter: `drop-shadow(0 0 8px ${palette.coreColor})`}
          : undefined
      }>
      {/* Cork stopper */}
      <path
        d="M11 3 L21 3 L20 9 L12 9 Z"
        fill="#B47B44"
        stroke="#3A2414"
        strokeWidth="1.9"
      />
      {/* Glass neck & rounded flask */}
      <path
        d="M10 9 L22 9 L21 14 C25 17 28 22 28 28 C28 35 23 39 16 39 C9 39 4 35 4 28 C4 22 7 17 11 14 Z"
        fill="rgba(255,253,245,0.52)"
        stroke="#3A2414"
        strokeWidth="2.1"
      />
      {/* Glowing elixir fill */}
      <path
        d="M6.2 25 C8.5 23 12.5 26.5 16 24.5 C19.5 22.5 23.5 25.5 25.8 24.5 C26.4 33 22 37 16 37 C10 37 5.6 33 6.2 25 Z"
        fill={palette.midColor}
      />
      <ellipse
        cx="16"
        cy="25"
        rx="9.5"
        ry="2.3"
        fill={palette.coreColor}
        opacity="0.94"
      />
      {/* Cute bubbles & specular glass gleam */}
      <circle cx="13" cy="30.5" r="1.5" fill={palette.swirlHighlight} />
      <circle cx="19" cy="33" r="1.2" fill={palette.swirlHighlight} />
      <path
        d="M9 22 C8 25 8 30 10.5 33.5"
        fill="none"
        stroke="#FFFDF5"
        strokeWidth="1.6"
        strokeLinecap="round"
        opacity="0.82"
      />
    </svg>
  );
}

function CustomRainbowBottleSwatch({
  activeHex,
  selected,
}: {
  activeHex: string;
  selected: boolean;
}) {
  const gradId = useId();
  const palette = resolvePotionPalette(activeHex);
  return (
    <svg
      width="26"
      height="32"
      viewBox="0 0 32 42"
      aria-hidden="true"
      className="overflow-visible transition-transform"
      style={
        selected
          ? {filter: `drop-shadow(0 0 8px ${palette.coreColor})`}
          : undefined
      }>
      <defs>
        <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#EF4444" />
          <stop offset="22%" stopColor="#F59E0B" />
          <stop offset="45%" stopColor="#84CC16" />
          <stop offset="68%" stopColor="#0EA5E9" />
          <stop offset="100%" stopColor="#EC4899" />
        </linearGradient>
      </defs>
      {/* Cork stopper */}
      <path
        d="M11 3 L21 3 L20 9 L12 9 Z"
        fill="#D4A348"
        stroke="#3A2414"
        strokeWidth="1.9"
      />
      {/* Glass neck & rounded flask */}
      <path
        d="M10 9 L22 9 L21 14 C25 17 28 22 28 28 C28 35 23 39 16 39 C9 39 4 35 4 28 C4 22 7 17 11 14 Z"
        fill="rgba(255,253,245,0.65)"
        stroke="#3A2414"
        strokeWidth="2.1"
      />
      {/* Rainbow prism fill (or custom chosen color when active) */}
      <path
        d="M6.2 24 C8.5 22 12.5 25.5 16 23.5 C19.5 21.5 23.5 24.5 25.8 23.5 C26.4 33 22 37 16 37 C10 37 5.6 33 6.2 24 Z"
        fill={selected ? palette.midColor : `url(#${gradId})`}
      />
      <ellipse
        cx="16"
        cy="24"
        rx="9.5"
        ry="2.3"
        fill={selected ? palette.coreColor : '#FFFDF5'}
        opacity="0.88"
      />
      {/* Crisp Eyedropper / Pipette Emblem */}
      <g transform="translate(10, 21) scale(0.58)">
        <path
          d="M14 2 L18 6 L15 9 L11 5 Z"
          fill="#FFFDF5"
          stroke="#2A1810"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <path
          d="M11 5 L15 9 L6 18 L2 18 L2 14 Z"
          fill="#FEF3C7"
          stroke="#2A1810"
          strokeWidth="2"
          strokeLinejoin="round"
        />
      </g>
    </svg>
  );
}

function BrassRivet({className = ''}: {className?: string}) {
  return (
    <span
      aria-hidden="true"
      className={`pointer-events-none w-2.5 h-2.5 rounded-full border border-[#2F1B0C] shadow-sm ${className}`}
      style={{
        background:
          'radial-gradient(circle at 35% 30%, #F8EDD4 0%, #D4A24C 55%, #784B14 100%)',
      }}
    />
  );
}

function WaxSealStamp({
  label,
  tone = 'crimson',
  className = '',
}: {
  label: string;
  tone?: 'crimson' | 'emerald' | 'plum';
  className?: string;
}) {
  const bg =
    tone === 'emerald'
      ? 'radial-gradient(circle at 30% 25%, #34D399, #065F46 72%, #022C22)'
      : tone === 'plum'
      ? 'radial-gradient(circle at 30% 25%, #C084FC, #6B21A8 72%, #3B0764)'
      : 'radial-gradient(circle at 30% 25%, #C93030, #A32020 55%, #7F1D1D 100%)';
  return (
    <div
      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border-2 border-[#2F1B0C] text-[#F8EDD4] text-[11px] font-bold uppercase tracking-wider tabular-nums shadow-[0_2px_0_#2F1B0C] ${className}`}
      style={{background: bg}}>
      <span className="w-2 h-2 rounded-full bg-[#D4A24C] border border-[#2F1B0C]/60 shrink-0" />
      <span>{label}</span>
    </div>
  );
}

const PARCHMENT_GRAIN_URI =
  "url(\"data:image/svg+xml,%3Csvg viewBox='0 0 180 180' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='g'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.82' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23g)' opacity='0.45'/%3E%3C/svg%3E\")";

function TabletopScrollCard({
  children,
  className = '',
  accent = 'gold',
}: {
  children: React.ReactNode;
  className?: string;
  accent?: 'gold' | 'crimson' | 'emerald' | 'plum';
}) {
  const innerRingColor =
    accent === 'crimson'
      ? 'border-[#A32020]/40'
      : accent === 'emerald'
      ? 'border-[#15803D]/40'
      : accent === 'plum'
      ? 'border-[#6B21A8]/40'
      : 'border-[#B9935A]/60';

  return (
    <div
      className={`relative w-full max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col text-[#2F1B0C] border-[3px] border-[#B9935A] rounded-2xl ${className}`}
      style={{
        background:
          'linear-gradient(168deg, #F8EDD4 0%, #F1DFBC 52%, #EBD5AA 100%)',
        boxShadow:
          '0 18px 40px rgba(24,12,4,0.52), 0 4px 0 #3C2312, inset 0 0 28px rgba(92,59,30,0.18)',
      }}>
      {/* Fine paper-grain texture */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.09] mix-blend-multiply rounded-2xl"
        style={{backgroundImage: PARCHMENT_GRAIN_URI}}
      />
      {/* Subtle deckled-edge corner sepia aging (zero fold lines or creases) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-2xl"
        style={{
          background:
            'radial-gradient(ellipse at 0% 0%, rgba(92,59,30,0.15) 0%, transparent 32%), radial-gradient(ellipse at 100% 0%, rgba(92,59,30,0.14) 0%, transparent 30%), radial-gradient(ellipse at 0% 100%, rgba(92,59,30,0.16) 0%, transparent 34%), radial-gradient(ellipse at 100% 100%, rgba(92,59,30,0.15) 0%, transparent 32%)',
        }}
      />
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-1.5 rounded-xl border ${innerRingColor}`}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-[9px] rounded-lg border border-dashed border-[#B9935A]/35"
      />
      <BrassRivet className="absolute top-2.5 left-2.5 z-10" />
      <BrassRivet className="absolute top-2.5 right-2.5 z-10" />
      <BrassRivet className="absolute bottom-2.5 left-2.5 z-10" />
      <BrassRivet className="absolute bottom-2.5 right-2.5 z-10" />
      <div className="relative z-10 flex flex-col w-full">{children}</div>
    </div>
  );
}

function SootThermometerGauge({
  sootSum,
  sootLimit,
  boiledOver,
  compact = false,
}: {
  sootSum: number;
  sootLimit: number;
  boiledOver: boolean;
  compact?: boolean;
}) {
  const ratio = Math.max(0, Math.min(1, sootSum / Math.max(1, sootLimit)));
  const isDanger = sootSum >= sootLimit - 2 || boiledOver;
  const isCritical = sootSum >= sootLimit - 1 || boiledOver;

  const liquidGradient = boiledOver
    ? 'linear-gradient(180deg, #E879F9 0%, #A21CAF 45%, #701A75 100%)'
    : isDanger
    ? 'linear-gradient(180deg, #FB7185 0%, #E11D48 55%, #9F1239 100%)'
    : sootSum >= 3
    ? 'linear-gradient(180deg, #FBBF24 0%, #EA580C 65%, #C2410C 100%)'
    : 'linear-gradient(180deg, #FDE68A 0%, #F59E0B 75%, #B45309 100%)';

  const tickHeightClass = compact
    ? 'h-[74px]'
    : 'h-[118px] sm:h-[156px] [@media(max-height:450px)]:h-[96px]';
  const tubeHeightClass = compact
    ? 'h-[78px] w-3.5'
    : 'h-[124px] sm:h-[162px] [@media(max-height:450px)]:h-[102px] w-4 sm:w-5';

  return (
    <div
      title={`Soot ${sootSum}/${sootLimit}`}
      className={`relative shrink-0 flex flex-col items-center justify-between py-1 px-1 rounded-2xl border-[3px] border-[#2F1B0C] shadow-[0_4px_0_#2F1B0C] select-none tabular-nums ${
        isCritical ? 'animate-thermo-shake' : ''
      }`}
      style={{
        background:
          'linear-gradient(180deg, #5A361C 0%, #482A16 55%, #3C2312 100%)',
      }}>
      {isDanger && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-5 inset-x-0 flex justify-center gap-1">
          <span
            className="w-2.5 h-2.5 rounded-full bg-[#FFF7E6]/85 border border-[#3A2414]/20 animate-steam-wisp"
            style={{animationDelay: '0s'}}
          />
          <span
            className="w-2 h-2 rounded-full bg-[#FDA4AF]/85 animate-steam-wisp"
            style={{animationDelay: '0.35s'}}
          />
        </div>
      )}

      <div className="w-6 h-2.5 rounded-t-lg border-2 border-[#2F1B0C] bg-[linear-gradient(90deg,#9A6D29,#D4A24C_45%,#9A6D29)] flex items-center justify-center">
        <span className="w-1.5 h-1.5 rounded-full bg-[#2F1B0C]" />
      </div>

      <div className="relative my-0.5 flex items-center gap-0.5">
        <div
          className={`flex flex-col-reverse justify-between ${tickHeightClass} text-[8px] sm:text-[9px] font-black leading-none text-[#F8EDD4]`}>
          {Array.from({length: sootLimit}, (_, i) => {
            const val = i + 1;
            const hot = val >= sootLimit - 1;
            return (
              <span
                key={val}
                className={
                  hot ? 'text-[#FECDD3] drop-shadow-[0_1px_0_#3A2414]' : ''
                }>
                {val}
              </span>
            );
          })}
        </div>

        <div
          className={`relative ${tubeHeightClass} rounded-t-full border-2 border-[#3A2414] overflow-hidden shadow-inner`}
          style={{
            background:
              'linear-gradient(90deg, rgba(255,253,245,0.72) 0%, rgba(243,227,195,0.45) 60%, rgba(190,155,105,0.5) 100%)',
          }}>
          <div
            className="absolute bottom-0 inset-x-0 transition-all duration-300 ease-out"
            style={{
              height: `${Math.round(ratio * 100)}%`,
              background: liquidGradient,
              boxShadow: isDanger
                ? '0 0 12px rgba(225,29,72,0.9)'
                : '0 0 6px rgba(245,158,11,0.6)',
            }}>
            {sootSum > 0 && (
              <>
                <span
                  className="absolute bottom-1 left-0.5 w-1.5 h-1.5 rounded-full bg-white/75 animate-thermo-bubble"
                  style={{animationDelay: '0s'}}
                />
                <span
                  className="absolute bottom-3 right-0.5 w-1 h-1 rounded-full bg-yellow-100/85 animate-thermo-bubble"
                  style={{animationDelay: '0.45s'}}
                />
              </>
            )}
          </div>
          <div className="absolute inset-0 flex flex-col justify-evenly pointer-events-none">
            {Array.from({length: sootLimit - 1}, (_, i) => (
              <div
                key={i}
                className="w-2 h-[1.5px] bg-[#3A2414]/65 self-start"
              />
            ))}
          </div>
          <div className="absolute top-1 bottom-1 left-0.5 w-1 rounded-full bg-white/60 pointer-events-none" />
        </div>
      </div>

      <div
        className={`relative w-8 h-8 rounded-full border-[3px] border-[#3A2414] flex flex-col items-center justify-center shadow-md ${
          isDanger ? 'ring-2 ring-[#FB7185]' : ''
        }`}
        style={{background: liquidGradient}}>
        <span className="absolute top-1 left-1.5 w-2 h-1 rounded-full bg-white/70 rotate-[-25deg]" />
        <span className="text-[10px] font-black text-white leading-none drop-shadow-[0_1px_1px_rgba(0,0,0,0.85)]">
          {sootSum}/{sootLimit}
        </span>
        <span className="text-[7px] font-bold uppercase tracking-tighter text-[#FEF3C7] leading-none">
          Soot
        </span>
      </div>
    </div>
  );
}

function TitleAlmanacScene({
  selectedPotionColor,
  onSelectPotionColor,
  rivalCount,
  onSelectRivalCount,
  recipeSet,
  onSelectRecipeSet,
  bestScore,
  onStart,
  lanHref,
  onOpenHowToPlay,
}: {
  selectedPotionColor: string;
  onSelectPotionColor: (hex: string) => void;
  rivalCount: 0 | 1 | 2;
  onSelectRivalCount: (cnt: 0 | 1 | 2) => void;
  recipeSet: RecipeSetId;
  onSelectRecipeSet: (r: RecipeSetId) => void;
  bestScore: number;
  onStart: () => void;
  lanHref?: string;
  onOpenHowToPlay: () => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const [cauldronStirKey, setCauldronStirKey] = useState(0);
  const [crestImgError, setCrestImgError] = useState(false);
  const [crucibleImgError, setCrucibleImgError] = useState(false);
  useOverlayFocusNavigation(containerRef, true);

  const palette = resolvePotionPalette(selectedPotionColor);
  const normalizedSelectedHex = normalizeHexColor(selectedPotionColor);
  const guildRankLabel =
    bestScore >= 65
      ? 'Grand Alchemist'
      : bestScore >= 45
      ? 'Master Brewer'
      : bestScore >= 25
      ? 'Guild Journeyman'
      : bestScore > 0
      ? 'Apprentice Brewer'
      : 'Guild Newcomer';

  return (
    <div
      ref={containerRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      data-overlay-container=""
      data-playground-modal="true"
      className="absolute inset-0 z-40 overflow-y-auto touch-auto bg-[#2C180B]/18">
      <div className="min-h-full flex flex-col items-center px-4 py-2.5 sm:py-4 [@media(max-height:450px)]:py-1.5">
        <div className="m-auto w-full max-w-md flex flex-col items-center justify-between gap-2.5 sm:gap-3 [@media(max-height:450px)]:gap-1.5">
          {/* 1. TOP: Compact Alembic Brew Crest + Title + Guild Rank Pill */}
          <header className="shrink-0 flex flex-col items-center text-center gap-1">
            <div className="flex items-center justify-center gap-2.5">
              {!crestImgError && (
                <div className="relative shrink-0 flex items-center justify-center [@media(max-height:450px)]:hidden">
                  <Sparkles
                    aria-hidden="true"
                    size={12}
                    className="pointer-events-none absolute -top-1 -left-1.5 text-[#FDE047] animate-crest-sparkle"
                  />
                  <img
                    src="assets/images/title_apothecary_crest.png"
                    alt=""
                    draggable={false}
                    onError={() => setCrestImgError(true)}
                    style={{
                      aspectRatio: String(
                        getConfig('assetTitleApothecaryCrestAspectRatio'),
                      ),
                    }}
                    className="w-[42px] sm:w-[54px] h-auto object-contain drop-shadow-[0_5px_8px_rgba(24,12,4,0.62)]"
                  />
                </div>
              )}

              <h1
                id={titleId}
                className="text-2xl sm:text-3xl [@media(max-height:450px)]:text-xl font-black text-[#F8EDD4] leading-tight tracking-wide"
                style={{
                  fontFamily: getConfig('fontFamily'),
                  textShadow:
                    '0 2px 0 #2F1B0C, 0 4px 12px rgba(24, 12, 4, 0.75)',
                }}>
                ALEMBIC BREW
              </h1>
            </div>

            <p
              className="text-xs sm:text-sm font-bold italic text-[#F8EDD4] tracking-wide [@media(max-height:450px)]:hidden"
              style={{textShadow: '0 1.5px 4px rgba(24,12,4,0.85)'}}>
              Brew bold. Mind the soot.
            </p>

            <WaxSealStamp
              label={
                bestScore > 0
                  ? `${guildRankLabel} · Best ${bestScore} VP`
                  : guildRankLabel
              }
              tone="emerald"
              className="text-[10px] px-2.5 py-0.5 [@media(max-height:450px)]:hidden"
            />
          </header>

          {/* 2. CENTER: Interactive Live Cauldron Preview + 2-Row 10-Swatch + Custom Color Palette */}
          <div className="w-full flex flex-col items-center gap-2 [@media(max-height:450px)]:gap-1">
            <button
              type="button"
              key={cauldronStirKey}
              onClick={() => {
                setCauldronStirKey((k) => k + 1);
                gameAudio.playPotionGulp();
              }}
              aria-label={`Live ${palette.name} Cauldron — Tap to stir`}
              title={`Stir your ${palette.name} cauldron!`}
              className={`group relative bg-transparent border-0 shadow-none p-0 flex items-center justify-center cursor-pointer hover:scale-[1.03] active:scale-95 transition-transform focus:outline-none ${
                cauldronStirKey > 0 ? 'animate-pouch-squish' : ''
              }`}>
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-1 rounded-full blur-2xl opacity-75 transition-all duration-300"
                style={{
                  backgroundColor: palette.coreColor,
                  boxShadow: `0 0 36px 8px ${palette.glowRgba}`,
                }}
              />

              <div
                className="relative w-[180px] md:w-[220px] [@media(max-height:450px)]:w-[96px] h-auto"
                style={{
                  aspectRatio: String(
                    getConfig('assetEmeraldCrucibleAspectRatio'),
                  ),
                }}>
                {crucibleImgError ? (
                  <svg
                    viewBox="0 0 200 165"
                    aria-hidden="true"
                    className="w-full h-full drop-shadow-[0_12px_16px_rgba(24,12,4,0.65)] pointer-events-none">
                    <circle
                      cx="22"
                      cy="82.5"
                      r="14"
                      fill="#44403C"
                      stroke="#2A1810"
                      strokeWidth="4"
                    />
                    <circle
                      cx="178"
                      cy="82.5"
                      r="14"
                      fill="#44403C"
                      stroke="#2A1810"
                      strokeWidth="4"
                    />
                    <circle
                      cx="100"
                      cy="82.5"
                      r="76"
                      fill="#C26A2D"
                      stroke="#2A1810"
                      strokeWidth="5"
                    />
                    <circle
                      cx="100"
                      cy="82.5"
                      r="64"
                      fill="#292524"
                      stroke="#78350F"
                      strokeWidth="4"
                    />
                  </svg>
                ) : (
                  <img
                    src="assets/images/emerald_crucible.png"
                    alt=""
                    draggable={false}
                    onError={() => setCrucibleImgError(true)}
                    className="w-full h-full object-contain drop-shadow-[0_12px_16px_rgba(24,12,4,0.65)] pointer-events-none"
                  />
                )}

                <div
                  className="absolute rounded-full overflow-hidden pointer-events-none border-2 border-[#2A1810]/75 transition-shadow duration-300"
                  style={{
                    left: '17%',
                    right: '17%',
                    top: '11%',
                    bottom: '11%',
                    boxShadow: `inset 0 0 14px ${palette.coreColor}, 0 0 12px ${palette.glowRgba}`,
                  }}>
                  <svg
                    viewBox="0 0 120 120"
                    className="w-full h-full"
                    aria-hidden="true">
                    <defs>
                      <radialGradient
                        id="titlePotionGrad"
                        cx="42%"
                        cy="38%"
                        r="65%">
                        <stop offset="0%" stopColor={palette.coreColor} />
                        <stop offset="56%" stopColor={palette.midColor} />
                        <stop offset="100%" stopColor={palette.deepColor} />
                      </radialGradient>
                    </defs>
                    <circle
                      cx="60"
                      cy="60"
                      r="60"
                      fill="url(#titlePotionGrad)"
                    />
                    <g>
                      <animateTransform
                        attributeName="transform"
                        type="rotate"
                        from="0 60 60"
                        to="360 60 60"
                        dur="11s"
                        repeatCount="indefinite"
                      />
                      <path
                        d="M28 52 A34 34 0 0 1 82 32"
                        fill="none"
                        stroke={palette.swirlHighlight}
                        strokeWidth="7"
                        strokeLinecap="round"
                        opacity="0.34"
                      />
                      <path
                        d="M90 72 A30 30 0 0 1 38 88"
                        fill="none"
                        stroke={palette.swirlHighlight}
                        strokeWidth="5"
                        strokeLinecap="round"
                        opacity="0.28"
                      />
                    </g>
                    <ellipse
                      cx="42"
                      cy="36"
                      rx="16"
                      ry="8"
                      transform="rotate(-24 42 36)"
                      fill="#FFFFFF"
                      opacity="0.25"
                    />
                  </svg>

                  <span
                    className="absolute bottom-3 left-[24%] w-2.5 h-2.5 rounded-full animate-crest-bubble"
                    style={{
                      backgroundColor: palette.bubbleColors[0],
                      animationDelay: '0s',
                    }}
                  />
                  <span
                    className="absolute bottom-2 left-[56%] w-3 h-3 rounded-full animate-crest-bubble"
                    style={{
                      backgroundColor: palette.bubbleColors[1],
                      animationDelay: '0.65s',
                    }}
                  />
                  <span
                    className="absolute bottom-4 left-[42%] w-2 h-2 rounded-full animate-crest-bubble"
                    style={{
                      backgroundColor: palette.bubbleColors[2],
                      animationDelay: '1.3s',
                    }}
                  />
                  <span
                    className="absolute bottom-3 left-[72%] w-2 h-2 rounded-full animate-crest-bubble"
                    style={{
                      backgroundColor: palette.bubbleColors[0],
                      animationDelay: '1.85s',
                    }}
                  />

                  <div
                    className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 flex items-center gap-1 px-2 py-0.5 rounded-full border-2 shadow-[0_2px_6px_rgba(16,8,4,0.65)] transition-colors duration-300"
                    style={{
                      backgroundColor: palette.deepColor,
                      borderColor: palette.swirlHighlight,
                      boxShadow: `0 0 10px ${palette.coreColor}`,
                    }}>
                    <span
                      className="w-2.5 h-2.5 rounded-full border border-white/80 shrink-0"
                      style={{backgroundColor: palette.coreColor}}
                    />
                    <span className="text-[10px] font-black uppercase tracking-wider text-[#FFFDF5] whitespace-nowrap">
                      You
                    </span>
                  </div>
                </div>
              </div>

              <span className="absolute -bottom-1.5 px-2.5 py-0.5 rounded-full bg-[#F8EDD4] border-2 border-[#2F1B0C] shadow-[0_2px_0_#2F1B0C] text-[10px] font-black text-[#2F1B0C] whitespace-nowrap flex items-center gap-1.5 [@media(max-height:450px)]:hidden">
                <span
                  className="w-2.5 h-2.5 rounded-full border border-[#2F1B0C] shrink-0"
                  style={{background: palette.swatchGradient}}
                />
                <span>{palette.isCustom ? 'Custom Brew' : palette.name}</span>
              </span>
            </button>

            {/* Clean 2-Row 10-Swatch + Custom Color Palette */}
            <div
              className="w-full max-w-[300px] sm:max-w-[330px] grid grid-cols-6 justify-items-center gap-1 px-2 py-1.5 rounded-2xl border-[2.5px] border-[#B9935A] shadow-[0_3px_0_#3C2312] [@media(max-height:450px)]:flex [@media(max-height:450px)]:flex-wrap [@media(max-height:450px)]:justify-center [@media(max-height:450px)]:max-w-full"
              style={{
                background:
                  'linear-gradient(180deg, #F8EDD4 0%, #EBD5AA 100%)',
              }}>
              {POTION_ELIXIR_OPTIONS.map((opt) => {
                const selected =
                  normalizedSelectedHex === opt.hex.toUpperCase();
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onSelectPotionColor(opt.hex)}
                    title={opt.name}
                    aria-label={opt.name}
                    aria-pressed={selected}
                    className={`relative p-1 rounded-xl transition-all flex items-center justify-center shrink-0 min-w-[38px] min-h-[38px] ${
                      selected
                        ? 'bg-[#FFFDF5] ring-2 ring-[#D4A24C] border border-[#2F1B0C] scale-110 shadow-[0_2px_0_#2F1B0C]'
                        : 'opacity-85 hover:opacity-100 hover:scale-105'
                    }`}>
                    <TinctureBottleSwatch palette={opt} selected={selected} />
                  </button>
                );
              })}

              <label
                title="Custom Color"
                className={`relative p-1 rounded-xl transition-all flex items-center justify-center shrink-0 cursor-pointer min-w-[38px] min-h-[38px] ${
                  palette.isCustom
                    ? 'bg-[#FFFDF5] ring-2 ring-[#D4A24C] border border-[#2F1B0C] scale-110 shadow-[0_2px_0_#2F1B0C]'
                    : 'opacity-90 hover:opacity-100 hover:scale-105'
                }`}>
                <input
                  type="color"
                  value={normalizedSelectedHex}
                  onChange={(e) =>
                    onSelectPotionColor(normalizeHexColor(e.target.value))
                  }
                  aria-label="Custom Color"
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                />
                <CustomRainbowBottleSwatch
                  activeHex={normalizedSelectedHex}
                  selected={palette.isCustom}
                />
              </label>
            </div>
          </div>

          {/* 3. COMPACT SEGMENTED PILL TOGGLES: Recipe Set & Mode */}
          <div className="w-full max-w-sm flex flex-col gap-2 [@media(max-height:450px)]:gap-1">
            {/* Recipe Set Segmented Pill */}
            <div
              role="group"
              aria-label="Recipe Set"
              className="w-full grid grid-cols-2 gap-1 p-1 rounded-full bg-[#F8EDD4] border-[2.5px] border-[#B9935A] shadow-[0_3px_0_#3C2312]">
              {(
                [
                  {id: 'apprentice' as const, label: 'Apprentice'},
                  {id: 'grandmaster' as const, label: 'Grandmaster'},
                ]
              ).map((item) => {
                const active = recipeSet === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectRecipeSet(item.id)}
                    aria-pressed={active}
                    className={`min-h-[38px] px-3 py-1 rounded-full font-extrabold text-xs sm:text-sm transition-all ${
                      active
                        ? 'bg-[#5A361C] text-[#F8EDD4] shadow-[0_2px_0_#2F1B0C]'
                        : 'text-[#2F1B0C] hover:bg-[#EBD5AA]'
                    }`}>
                    {item.label}
                  </button>
                );
              })}
            </div>

            {/* Mode Segmented Pill */}
            <div
              role="group"
              aria-label="Game Mode"
              className="w-full grid grid-cols-3 gap-1 p-1 rounded-full bg-[#F8EDD4] border-[2.5px] border-[#B9935A] shadow-[0_3px_0_#3C2312]">
              {(
                [
                  {cnt: 2 as const, label: '3P'},
                  {cnt: 1 as const, label: '1v1'},
                  {cnt: 0 as const, label: 'Solo'},
                ]
              ).map((opt) => {
                const active = rivalCount === opt.cnt;
                return (
                  <button
                    key={opt.cnt}
                    type="button"
                    onClick={() => onSelectRivalCount(opt.cnt)}
                    aria-pressed={active}
                    className={`min-h-[38px] px-2 py-1 rounded-full font-extrabold text-xs sm:text-sm transition-all ${
                      active
                        ? 'bg-[#166534] text-[#F8EDD4] shadow-[0_2px_0_#2F1B0C]'
                        : 'text-[#2F1B0C] hover:bg-[#EBD5AA]'
                    }`}>
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 4. BOTTOM ACTION: Full-Width Wax-Seal START BREWING + Small Grimoire Link */}
          <footer className="shrink-0 w-full max-w-sm flex flex-col [@media(max-height:450px)]:flex-row items-center justify-center gap-1.5">
            <button
              onClick={onStart}
              autoFocus
              data-testid="start-button"
              className="w-full min-h-[48px] px-6 py-2.5 [@media(max-height:450px)]:py-2 bg-[#A32020] hover:bg-[#7F1D1D] text-[#F8EDD4] border-[3px] border-[#2F1B0C] rounded-2xl font-black text-base [@media(max-height:450px)]:text-sm tracking-wide whitespace-nowrap shadow-[0_5px_0_#2F1B0C,0_8px_18px_rgba(24,12,4,0.45)] active:translate-y-[2px] transition-all flex items-center justify-center gap-2">
              <span
                aria-hidden="true"
                className="w-5 h-5 rounded-full bg-[#D4A24C] border-2 border-[#2F1B0C] text-[#2F1B0C] flex items-center justify-center shrink-0">
                <Play size={11} className="fill-current ml-0.5" />
              </span>
              <span style={{fontFamily: getConfig('fontFamily')}}>
                START BREWING
              </span>
            </button>

            {lanHref && (
              <a href={lanHref} className="min-h-[44px] px-4 flex items-center justify-center whitespace-nowrap rounded-xl border border-[#B9935A] bg-[#F8EDD4] text-[#2F1B0C] font-extrabold text-sm focus-visible:outline focus-visible:outline-2">
                Play on LAN
              </a>
            )}
            <button
              type="button"
              onClick={onOpenHowToPlay}
              className="min-h-[38px] [@media(max-height:450px)]:min-h-[48px] px-3.5 py-1 rounded-full [@media(max-height:450px)]:rounded-2xl bg-[#F8EDD4]/95 hover:bg-[#FFFDF5] text-[#2F1B0C] border border-[#B9935A] text-xs font-extrabold inline-flex items-center justify-center gap-1 shadow-sm whitespace-nowrap shrink-0">
              <HelpCircle size={14} className="text-[#A32020]" />
              <span>Grimoire</span>
            </button>
          </footer>
        </div>
      </div>
    </div>
  );
}

export default function App({lanHref, lan}: {lanHref?: string; lan?: LanWorkbench} = {}) {
  const networked = Boolean(lan);
  const lanRef = useRef(lan);
  lanRef.current = lan;
  const previousLanSnapshot = useRef<Snapshot | undefined>();
  const lanDrop = useRef<{x: number; y: number; direct: boolean} | undefined>();
  const sendLan = useCallback((action: Action) => {
    const room = lanRef.current;
    return !!room && !room.disabled && room.send(action);
  }, []);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const canvasWrapperRef = useRef<HTMLDivElement>(null);
  const forecastBannerRef = useRef<HTMLDivElement>(null);
  const mobileLeftHudRef = useRef<HTMLDivElement>(null);
  const mobileRightThermoRef = useRef<HTMLDivElement>(null);
  const bottomControlsRef = useRef<HTMLDivElement>(null);
  const markerReadoutRef = useRef<HTMLDivElement>(null);
  const stopBtnRef = useRef<HTMLButtonElement>(null);
  const stepperRef = useRef<ReturnType<typeof createFixedStepper>>();
  const lastCancelRef = useRef(false);

  const {sdk, isReady} = usePlayground({enabled: !lanHref && !networked});
  const [exitChat] = useRpc<Record<string, unknown>, void>('ExitChat');
  const {assets, isReady: assetsReady} = useAssets(ASSETS_MANIFEST);
  const isMobile = useIsMobile();

  const baseCanvasWidth = getConfig('baseCanvasWidth') as number;
  const baseCanvasHeight = getConfig('baseCanvasHeight') as number;
  const totalRounds = getConfig('totalRounds') as number;
  const maxSlot = getConfig('maxCrucibleSlot') as number;

  if (!stepperRef.current) {
    stepperRef.current = createFixedStepper(
      getConfig('stepMs') as number,
      getConfig('maxSubSteps') as number,
    );
  }

  useEffect(() => {
    const linkId = 'alembic-brew-fonts';
    if (!lanHref && !networked && !document.getElementById(linkId)) {
      const link = document.createElement('link');
      link.id = linkId;
      link.rel = 'stylesheet';
      link.href =
        'https://fonts.googleapis.com/css2?family=Cinzel+Decorative:wght@700;900&family=Crimson+Pro:ital,wght@0,400;0,600;0,700;1,400&family=Fraunces:opsz,wght@9..144,700;9..144,900&display=swap';
      document.head.appendChild(link);
    }
    const styleId = 'alembic-brew-animations';
    if (!document.getElementById(styleId)) {
      const styleEl = document.createElement('style');
      styleEl.id = styleId;
      styleEl.textContent = `
        @keyframes pouchSquish {
          0% { transform: scale(1, 1); }
          30% { transform: scale(1.14, 0.86) rotate(-5deg); }
          65% { transform: scale(0.93, 1.09) rotate(4deg); }
          100% { transform: scale(1, 1); }
        }
        @keyframes pouchHoverBounce {
          0%, 100% { transform: translateY(0px) rotate(0deg); }
          50% { transform: translateY(-3px) rotate(-2deg); }
        }
        @keyframes flaskSlosh {
          0%, 100% { transform: translateX(-8%) translateY(0px) rotate(-2deg); }
          50% { transform: translateX(8%) translateY(-2px) rotate(2deg); }
        }
        @keyframes thermoBubble {
          0% { transform: translateY(0px) scale(0.7); opacity: 0.9; }
          100% { transform: translateY(-28px) scale(1.15); opacity: 0; }
        }
        @keyframes thermoShake {
          0%, 100% { transform: translate(0, 0) rotate(0deg); }
          20% { transform: translate(-1.5px, 1px) rotate(-1.5deg); }
          40% { transform: translate(1.5px, -1px) rotate(1.5deg); }
          60% { transform: translate(-1.5px, -1px) rotate(-1deg); }
          80% { transform: translate(1.5px, 1px) rotate(1deg); }
        }
        @keyframes steamWisp {
          0% { transform: translateY(4px) scale(0.6); opacity: 0.85; }
          100% { transform: translateY(-16px) scale(1.5); opacity: 0; }
        }
        @keyframes boilBannerPop {
          0% { transform: translate(-50%, -18px) scale(0.72) rotate(-4deg); opacity: 0; }
          60% { transform: translate(-50%, 3px) scale(1.06) rotate(1.5deg); opacity: 1; }
          100% { transform: translate(-50%, 0px) scale(1) rotate(-1deg); opacity: 1; }
        }
        @keyframes dieTumble {
          0% { transform: rotate(0deg) scale(0.9); }
          25% { transform: rotate(95deg) scale(1.14); }
          50% { transform: rotate(190deg) scale(0.95); }
          75% { transform: rotate(280deg) scale(1.1); }
          100% { transform: rotate(360deg) scale(1); }
        }
        @keyframes chipToPouch {
          0% { opacity: 1; transform: translateY(28px) scale(1.2); }
          60% { opacity: 1; transform: translateY(-10px) scale(0.92); }
          100% { opacity: 0; transform: translateY(-28px) scale(0.35); }
        }
        @keyframes shardFloat {
          0%, 100% { transform: translateY(0px) scale(1); }
          50% { transform: translateY(-6px) scale(1.08); }
        }
        .animate-pouch-squish { animation: pouchSquish 0.34s cubic-bezier(0.34, 1.56, 0.64, 1); }
        .animate-pouch-hover:hover { animation: pouchHoverBounce 0.7s ease-in-out infinite; }
        .animate-flask-slosh { animation: flaskSlosh 1.8s ease-in-out infinite; }
        .animate-thermo-bubble { animation: thermoBubble 1.15s ease-in infinite; }
        .animate-thermo-shake { animation: thermoShake 0.28s linear infinite; }
        .animate-steam-wisp { animation: steamWisp 1.1s ease-out infinite; }
        .animate-boil-banner { animation: boilBannerPop 0.42s cubic-bezier(0.34, 1.56, 0.64, 1) forwards; }
        .animate-die-tumble { animation: dieTumble 0.45s linear infinite; }
        @keyframes crestBubbleRise {
          0% { transform: translateY(8px) scale(0.65); opacity: 0; }
          25% { opacity: 0.9; }
          100% { transform: translateY(-42px) scale(1.15); opacity: 0; }
        }
        @keyframes crestSparkleTwinkle {
          0%, 100% { transform: scale(0.75) rotate(0deg); opacity: 0.55; }
          50% { transform: scale(1.22) rotate(22deg); opacity: 1; }
        }
        @keyframes flaskBob {
          0%, 100% { transform: translateY(0px) rotate(-1deg); }
          50% { transform: translateY(-4px) rotate(1deg); }
        }
        @keyframes handfulSway {
          0%, 100% { margin-top: 0px; }
          50% { margin-top: -3px; }
        }
        .animate-chip-pouch { animation: chipToPouch 0.55s cubic-bezier(0.22, 1, 0.36, 1) forwards; }
        .animate-shard-float { animation: shardFloat 1.5s ease-in-out infinite; }
        .animate-crest-bubble { animation: crestBubbleRise 2.4s ease-out infinite; }
        .animate-crest-sparkle { animation: crestSparkleTwinkle 1.8s ease-in-out infinite; }
        .animate-flask-bob { animation: flaskBob 2.6s ease-in-out infinite; }
        .animate-handful-sway { animation: handfulSway 0.85s ease-in-out infinite; }
        .a11y-reduced-motion *,
        .a11y-reduced-motion *::before,
        .a11y-reduced-motion *::after {
          animation-duration: 0.001ms !important;
          animation-iteration-count: 1 !important;
          transition-duration: 0.001ms !important;
        }
        .a11y-high-contrast .text-\[\#5C3B1E\] {
          color: #1F1107 !important;
        }
        .a11y-high-contrast .border-\[\#B9935A\] {
          border-color: #2F1B0C !important;
        }
      `;
      document.head.appendChild(styleEl);
    }
  }, []);

  // Game Mode & Options
  const [rivalCount, setRivalCount] = useState<0 | 1 | 2>(2);
  const [soloRecipeSet, setRecipeSet] = useState<RecipeSetId>('apprentice');
  const recipeSet = lan?.snapshot.recipeSet ?? soloRecipeSet;
  const [selectedPotionColor, setSelectedPotionColor] =
    useState<string>('#10B981');
  const selectedPotionColorRef = useRef<string>(selectedPotionColor);
  selectedPotionColorRef.current = selectedPotionColor;

  // Live Adjustable Spot Size ('S' | 'M' | 'L')
  const [spotSizeMode, setSpotSizeMode] = useState<SpotSizeMode>('M');
  const spotSizeModeRef = useRef<SpotSizeMode>(spotSizeMode);
  spotSizeModeRef.current = spotSizeMode;

  const [bestScore, setBestScore] = useState<number>(() => {
    try {
      const saved = localStorage.getItem(BEST_SCORE_STORAGE_KEY);
      return saved ? Math.max(0, Number(saved) || 0) : 0;
    } catch {
      return 0;
    }
  });

  // Tabletop Boards & Audio States
  const [isGameMenuOpen, setIsGameMenuOpen] = useState(false);
  const [isHowToPlayOpen, setIsHowToPlayOpen] = useState(false);
  const [isPouchModalOpen, setIsPouchModalOpen] = useState(false);
  const [isForecastPeekOpen, setIsForecastPeekOpen] = useState(false);
  const [isMarketPeekOpen, setIsMarketPeekOpen] = useState(false);
  const [isStandingsExpanded, setIsStandingsExpanded] = useState(false);
  const [sfxMuted, setSfxMuted] = useState(false);
  const [isMusicMuted, setIsMusicMuted] = useState(false);
  const [assistOn, setAssistOn] = useState(false);

  // Persisted Accessibility Settings (Text Size defaults to 'small' = current baseline)
  const [accessibility, setAccessibility] = useState<AccessibilitySettings>(
    () => {
      try {
        const raw = localStorage.getItem(ACCESSIBILITY_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as Partial<AccessibilitySettings>;
          return {
            textSize:
              parsed.textSize === 'medium' || parsed.textSize === 'large'
                ? parsed.textSize
                : 'small',
            highContrast: Boolean(parsed.highContrast),
            reducedMotion: Boolean(parsed.reducedMotion),
            colorblindBadges: Boolean(parsed.colorblindBadges),
          };
        }
      } catch {
        // Ignore storage errors
      }
      return DEFAULT_ACCESSIBILITY_SETTINGS;
    },
  );
  const accessibilityRef = useRef<AccessibilitySettings>(accessibility);
  accessibilityRef.current = accessibility;

  useEffect(() => {
    try {
      localStorage.setItem(
        ACCESSIBILITY_STORAGE_KEY,
        JSON.stringify(accessibility),
      );
    } catch {
      // Ignore storage errors
    }
    const rootFontPx =
      accessibility.textSize === 'large'
        ? '20.5px'
        : accessibility.textSize === 'medium'
        ? '18.25px'
        : '16px';
    document.documentElement.style.fontSize = rootFontPx;
    document.documentElement.classList.toggle(
      'a11y-high-contrast',
      accessibility.highContrast,
    );
    document.documentElement.classList.toggle(
      'a11y-reduced-motion',
      accessibility.reducedMotion,
    );
    return () => {
      document.documentElement.style.fontSize = '';
      document.documentElement.classList.remove(
        'a11y-high-contrast',
        'a11y-reduced-motion',
      );
    };
  }, [accessibility]);

  const [peekingPlayerId, setPeekingPlayerId] = useState<string | null>(null);
  const peekingPlayerIdRef = useRef<string | null>(null);
  peekingPlayerIdRef.current = peekingPlayerId;

  // Interactive Step-by-Step Resolution state
  const [resolutionStep, setResolutionStep] = useState<ResolutionStep>(1);
  const [stepCompleted, setStepCompleted] = useState<Record<number, boolean>>({});
  const [dieRolling, setDieRolling] = useState(false);
  const [dieDisplayFace, setDieDisplayFace] =
    useState<GuildBonusDieFace>('+1 VP');
  const [bonusDieRolls, setBonusDieRolls] = useState<BonusDieRollResult[]>([]);
  const [resolutionTieInfo, setResolutionTieInfo] = useState<{
    highestSafePos: number;
    eligibleNames: string[];
    humanEligible: boolean;
    winnerIds: string[];
  }>({
    highestSafePos: -1,
    eligibleNames: [],
    humanEligible: false,
    winnerIds: [],
  });
  const [marketFlights, setMarketFlights] = useState<MarketFlightItem[]>([]);
  const [rivalPurchaseToast, setRivalPurchaseToast] = useState<string | null>(
    null,
  );
  const aiMarketShoppedRef = useRef<boolean>(false);
  const [pouchSquishKey, setPouchSquishKey] = useState(0);
  const [boilOverBannerVisible, setBoilOverBannerVisible] = useState(false);

  // Tactile Drag-and-Drop Handful from Velvet Pouch + Commit-on-Draw Return Hook
  const [draggedHandful, setDraggedHandful] =
    useState<DraggedHandfulState | null>(null);
  const draggedHandfulRef = useRef<DraggedHandfulState | null>(null);
  const dragOverlayElRef = useRef<HTMLDivElement | null>(null);
  const dragPointerPosRef = useRef<{x: number; y: number}>({x: 0, y: 0});
  const isDraggingOverCauldronRef = useRef<boolean>(false);
  const [returningHandfuls, setReturningHandfuls] = useState<
    ReturningHandfulState[]
  >([]);
  const [pendingReturnChoice, setPendingReturnChoice] = useState(false);
  const pendingReturnChoiceRef = useRef(false);
  pendingReturnChoiceRef.current = pendingReturnChoice;
  const canReturnDrawnChipRef = useRef(false);
  const desktopPouchBtnRef = useRef<HTMLButtonElement | null>(null);
  const mobilePouchBtnRef = useRef<HTMLButtonElement | null>(null);

  const assistOnRef = useRef(assistOn);
  assistOnRef.current = assistOn;

  const touchRef = useRef(createTouchState());
  const showTouchControls = useTouchMode(touchRef);

  // Do not remove: Playground save/resume
  const {initialLevel, initialScore, persistenceEnabled, autoStartPending} =
    usePlaygroundResume({
      isReady,
      assetsReady,
      onAutoStart: () => {
        if (gameStateRef.current.status === 'START') {
          initGame();
        }
      },
    });

  const startLevel = Math.min(initialLevel, totalRounds);
  const startScore = initialScore;
  const levelStartScoreRef = useRef(startScore);
  const prevLevelRef = useRef(startLevel);
  const runWonRef = useRef(false);

  const [gameState, setGameState] = useState<GameState>({
    status: networked ? 'PLAYING' : 'START',
    score: lan?.snapshot.self?.vp ?? startScore,
    level: lan?.snapshot.round ?? startLevel,
  });
  const gameStateRef = useRef(gameState);
  gameStateRef.current = gameState;

  const initialAspect = getConfig('assetEmeraldCrucibleAspectRatio') as number;
  const initialCrucibleH = baseCanvasHeight * 0.96;
  const initialPotR = initialCrucibleH * 0.376;
  const [cauldronLayout, setCauldronLayout] = useState<CauldronLayout>({
    canvasW: baseCanvasWidth,
    canvasH: baseCanvasHeight,
    cx: baseCanvasWidth / 2,
    cy: baseCanvasHeight / 2,
    crucibleW: initialCrucibleH * initialAspect,
    crucibleH: initialCrucibleH,
    potRadius: initialPotR,
    outerCopperRadius: initialCrucibleH * 0.492,
    potScale: initialPotR / 303,
  });
  const layoutRef = useRef<CauldronLayout>(cauldronLayout);
  layoutRef.current = cauldronLayout;

  useEffect(() => {
    const wrapper = canvasWrapperRef.current;
    if (!wrapper) return;
    const crucibleAspect = getConfig('assetEmeraldCrucibleAspectRatio') as number;

    const updateLayout = () => {
      const wrapRect = wrapper.getBoundingClientRect();
      if (wrapRect.width < 40 || wrapRect.height < 40) return;

      const canvasW = Math.max(200, Math.floor(wrapRect.width));
      const canvasH = Math.max(180, Math.floor(wrapRect.height));

      let safeLeft = 6;
      let safeTop = 6;
      let safeRight = canvasW - 6;
      let safeBottom = canvasH - 6;

      const fRect = forecastBannerRef.current?.getBoundingClientRect();
      if (fRect && fRect.height > 0) {
        safeTop = Math.max(safeTop, fRect.bottom - wrapRect.top + 6);
      }

      const stopRect = stopBtnRef.current?.getBoundingClientRect();
      const botRect = bottomControlsRef.current?.getBoundingClientRect();
      const readoutRect = markerReadoutRef.current?.getBoundingClientRect();
      const activeBottomRect =
        stopRect && stopRect.height > 0 ? stopRect : botRect;
      if (activeBottomRect && activeBottomRect.height > 0) {
        safeBottom = Math.min(safeBottom, activeBottomRect.top - wrapRect.top - 6);
      }
      if (readoutRect && readoutRect.height > 0) {
        safeBottom = Math.min(safeBottom, readoutRect.top - wrapRect.top - 6);
      }

      const mlRect = mobileLeftHudRef.current?.getBoundingClientRect();
      if (mlRect && mlRect.width > 0 && mlRect.height > 0) {
        const mlBottom = mlRect.bottom - wrapRect.top + 6;
        const mlRight = mlRect.right - wrapRect.left + 8;
        const belowH = Math.max(0, safeBottom - mlBottom);
        const belowW = Math.max(0, safeRight - safeLeft);
        const rightW = Math.max(0, safeRight - mlRight);
        const rightH = Math.max(0, safeBottom - safeTop);
        if (Math.min(belowW, belowH) >= Math.min(rightW, rightH)) {
          safeTop = Math.max(safeTop, mlBottom);
        } else {
          safeLeft = Math.max(safeLeft, mlRight);
        }
      }

      const mrRect = mobileRightThermoRef.current?.getBoundingClientRect();
      if (mrRect && mrRect.width > 0 && mrRect.height > 0) {
        safeRight = Math.min(safeRight, mrRect.left - wrapRect.left - 8);
      }

      const availW = Math.max(130, safeRight - safeLeft);
      const availH = Math.max(130, safeBottom - safeTop);
      const cx = safeLeft + availW / 2;
      const cy = safeTop + availH / 2;

      const crucibleH = Math.max(
        118,
        Math.min(availH * 0.96, (availW * 0.96) / crucibleAspect),
      );
      const crucibleW = crucibleH * crucibleAspect;
      const potRadius = crucibleH * 0.376;
      const outerCopperRadius = crucibleH * 0.492;
      const potScale = potRadius / 303;

      setCauldronLayout((prev) => {
        if (
          prev.canvasW === canvasW &&
          prev.canvasH === canvasH &&
          Math.abs(prev.cx - cx) < 0.5 &&
          Math.abs(prev.cy - cy) < 0.5 &&
          Math.abs(prev.potRadius - potRadius) < 0.5
        ) {
          return prev;
        }
        return {
          canvasW,
          canvasH,
          cx,
          cy,
          crucibleW,
          crucibleH,
          potRadius,
          outerCopperRadius,
          potScale,
        };
      });
    };

    updateLayout();
    const rafId = requestAnimationFrame(updateLayout);
    const ro = new ResizeObserver(updateLayout);
    ro.observe(wrapper);
    if (forecastBannerRef.current) ro.observe(forecastBannerRef.current);
    if (mobileLeftHudRef.current) ro.observe(mobileLeftHudRef.current);
    if (mobileRightThermoRef.current) ro.observe(mobileRightThermoRef.current);
    if (bottomControlsRef.current) ro.observe(bottomControlsRef.current);
    if (markerReadoutRef.current) ro.observe(markerReadoutRef.current);
    if (stopBtnRef.current) ro.observe(stopBtnRef.current);
    window.addEventListener('resize', updateLayout);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      window.removeEventListener('resize', updateLayout);
    };
  }, [assetsReady, gameState.status, isStandingsExpanded]);

  useTouchReset(touchRef, gameState.status, showTouchControls, isGameMenuOpen);

  useEffect(() => {
    if (gameState.level !== prevLevelRef.current) {
      prevLevelRef.current = gameState.level;
      levelStartScoreRef.current = gameStateRef.current.score;
    }
  }, [gameState.level]);

  useEffect(() => {
    if (gameState.status === 'VICTORY') {
      runWonRef.current = true;
    }
  }, [gameState.status]);

  useEffect(() => {
    if (gameState.status === 'GAME_OVER') {
      gameAudio.playDefeatMotif();
    } else if (gameState.status === 'VICTORY') {
      gameAudio.playVictoryFanfare();
    }
  }, [gameState.status]);

  useEffect(() => {
    const canHandleBackKey = gameState.status !== 'START';
    (window as CustomWindow).canHandleBackKey = canHandleBackKey;
    if (window.parent && window.parent !== window) {
      window.parent.postMessage(
        {
          type: 'PLAYGROUND_CAN_HANDLE_BACK_KEY',
          value: canHandleBackKey,
        },
        '*',
      );
    }
  }, [gameState.status]);

  const inputRef = useInput(canvasRef, assetsReady && gameState.status !== 'START');

  // Tabletop Simulation Refs
  const participantsRef = useRef<CauldronPlayerState[]>([]);
  const forecastDeckRef = useRef<GuildForecast[]>([]);
  const marketStockRef = useRef<MarketStockMap>(createInitialMarketStock(1));
  const roundPhaseRef = useRef<RoundPhase>('FORECAST');
  const dewbellPeekTokensRef = useRef<TokenInstance[] | null>(null);
  const aiTimerRef = useRef<number>(0);
  const tailwindTimerRef = useRef<number>(0);
  const shakeTimerRef = useRef<number>(0);
  const boilWobbleTimerRef = useRef<number>(0);
  const pokeWobbleTimerRef = useRef<number>(0);
  const pouchShakeTimerRef = useRef<number>(0);
  const ambientTimeRef = useRef<number>(0);
  const calloutIdRef = useRef<number>(1);
  const messIdRef = useRef<number>(1);
  const flyingTokensRef = useRef<FlyingTokenAnim[]>([]);
  const landedBouncesRef = useRef<LandedBounceAnim[]>([]);
  const particlesRef = useRef<CrucibleParticle[]>([]);
  const shockwavesRef = useRef<ShockwaveRing[]>([]);
  const messSplatsRef = useRef<MessSplat[]>([]);
  const calloutsRef = useRef<FloatingCallout[]>([]);
  const bubblesRef = useRef<AmbientBubble[]>(
    Array.from({length: 34}, (_, idx) => ({
      x: baseCanvasWidth / 2 + (Math.random() - 0.5) * 320,
      y: baseCanvasHeight / 2 + (Math.random() - 0.5) * 320,
      r: 4.5 + Math.random() * 9,
      speed: 18 + Math.random() * 24,
      alpha: 0.36 + Math.random() * 0.44,
      phase: Math.random() * Math.PI * 2,
      hueIdx: (idx % 3) as 0 | 1 | 2,
    })),
  );
  const steamEmitTimerRef = useRef<number>(0);
  const inspectedSlotRef = useRef<{slot: number; label: string} | null>(null);
  const hoveredSpotIndexRef = useRef<number | null>(null);
  const hoveredMarkerRef = useRef<'start_drop' | 'tailwind' | null>(null);
  const spotHoverScalesRef = useRef<number[]>(
    Array.from({length: maxSlot + 1}, () => 1),
  );
  const lastPointerDownRef = useRef(false);

  const spiralGeometry = useMemo(
    () =>
      computeSpiralTrackGeometry(
        cauldronLayout.cx,
        cauldronLayout.cy,
        cauldronLayout.potRadius,
        maxSlot + 1,
      ),
    [cauldronLayout.cx, cauldronLayout.cy, cauldronLayout.potRadius, maxSlot],
  );
  const spiralGeometryRef = useRef(spiralGeometry);
  spiralGeometryRef.current = spiralGeometry;
  const spiralCoords = spiralGeometry.coords;
  const spiralCoordsRef = useRef(spiralCoords);
  spiralCoordsRef.current = spiralCoords;

  const [uiVersion, setUiVersion] = useState(0);
  const syncUi = useCallback(() => {
    setUiVersion((v) => v + 1);
  }, []);

  const spawnCallout = useCallback(
    (x: number, y: number, text: string, color: string) => {
      calloutIdRef.current += 1;
      calloutsRef.current.push({
        id: calloutIdRef.current,
        x,
        y,
        text,
        color,
        life: 1.45,
        maxLife: 1.45,
      });
    },
    [],
  );

  const spawnParticles = useCallback(
    (
      x: number,
      y: number,
      color: string,
      count: number,
      speed = 100,
      isSmoke = false,
    ) => {
      for (let i = 0; i < count; i += 1) {
        const ang = Math.random() * Math.PI * 2;
        const spd = (0.35 + Math.random() * 0.85) * speed;
        particlesRef.current.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - (isSmoke ? 42 : 24),
          radius: isSmoke ? 12 + Math.random() * 19 : 4.5 + Math.random() * 6.5,
          color,
          life: isSmoke ? 0.9 + Math.random() * 0.65 : 0.45 + Math.random() * 0.5,
          maxLife: isSmoke ? 1.55 : 0.95,
          isSmoke,
        });
      }
    },
    [],
  );

  // Trigger dramatic boil-over explosion + add permanent accumulating splatters around pot/table!
  const triggerBoilOverExplosion = useCallback(
    (originX: number, originY: number, potionColor: string) => {
      const {canvasW, canvasH, cx, cy, outerCopperRadius, potScale} =
        layoutRef.current;
      const outerR = outerCopperRadius * 0.94;
      const fxScale = Math.max(0.5, potScale);
      const palette = resolvePotionPalette(potionColor);
      const reduced = accessibilityRef.current.reducedMotion;

      if (!reduced) {
        shakeTimerRef.current = 0.85;
        boilWobbleTimerRef.current = 1.25;

        // Expanding fiery + purple shockwave rings
        shockwavesRef.current.push(
          {
            x: cx,
            y: cy,
            radius: 40 * fxScale,
            maxRadius: outerR * 1.18,
            color: '#e879f9',
            life: 0.62,
            maxLife: 0.62,
          },
          {
            x: cx,
            y: cy,
            radius: 24 * fxScale,
            maxRadius: outerR * 0.98,
            color: '#fb923c',
            life: 0.5,
            maxLife: 0.5,
          },
        );

        // Billowing purple & toxic-green smoke clouds + flying globs + sparks
        spawnParticles(originX, originY, '#c084fc', 24, 195 * fxScale, true);
        spawnParticles(cx, cy, '#a855f7', 26, 175 * fxScale, true);
        spawnParticles(cx, cy, '#4ade80', 16, 165 * fxScale, true);
        spawnParticles(cx, cy, '#e879f9', 18, 145 * fxScale, true);
        spawnParticles(cx, cy, palette.coreColor, 20, 230 * fxScale, false);
        spawnParticles(cx, cy, '#fbbf24', 18, 250 * fxScale, false);
      } else {
        // Gentle non-shaking smoke indicator in Reduced Motion mode
        spawnParticles(originX, originY, '#c084fc', 5, 40 * fxScale, true);
      }

      // Add 5 permanent accumulating mess splats around the cauldron rim & oak workbench!
      const kinds: Array<'scorch' | 'puddle' | 'smudge'> = [
        'scorch',
        'puddle',
        'smudge',
        'puddle',
        'scorch',
      ];
      const margin = Math.max(20, 36 * fxScale);
      for (let i = 0; i < kinds.length; i += 1) {
        const ang = Math.random() * Math.PI * 2;
        const dist = outerR * (0.88 + Math.random() * 0.22);
        const kind = kinds[i];
        messIdRef.current += 1;
        messSplatsRef.current.push({
          id: messIdRef.current,
          x: Math.max(margin, Math.min(canvasW - margin, cx + Math.cos(ang) * dist)),
          y: Math.max(margin, Math.min(canvasH - margin, cy + Math.sin(ang) * dist)),
          radius:
            (kind === 'scorch'
              ? 36 + Math.random() * 24
              : kind === 'puddle'
              ? 24 + Math.random() * 22
              : 22 + Math.random() * 18) * fxScale,
          angle: Math.random() * Math.PI * 2,
          kind,
          color:
            kind === 'scorch'
              ? '#1c1917'
              : kind === 'smudge'
              ? '#4c1d95'
              : Math.random() > 0.45
              ? palette.midColor
              : '#9333ea',
          lobes: Array.from({length: 7}, () => 0.72 + Math.random() * 0.52),
          fizzTimer: 0,
        });
      }
    },
    [spawnParticles],
  );

  const currentRound = gameState.level;
  const currentForecast: GuildForecast | null = lan?.snapshot.forecast ??
    forecastDeckRef.current[Math.max(0, currentRound - 1)] ?? null;
  const canReturnDrawnChip = Boolean(
    !networked && (pendingReturnChoice ||
      (currentForecast as {allowsReturn?: boolean} | null)?.allowsReturn),
  );
  canReturnDrawnChipRef.current = canReturnDrawnChip;

  useEffect(() => {
    const human = participantsRef.current[0];
    if (!networked && human && human.vp > bestScore) {
      setBestScore(human.vp);
      try {
        localStorage.setItem(BEST_SCORE_STORAGE_KEY, String(human.vp));
      } catch {
        // Ignore storage errors
      }
    }
  }, [uiVersion, bestScore, networked]);

  // --- Centralized Run Initialization ---
  const startRun = useCallback(
    (level: number, score: number) => {
      const clampedLevel = Math.max(1, Math.min(level, totalRounds));
      levelStartScoreRef.current = score;
      prevLevelRef.current = clampedLevel;
      runWonRef.current = false;

      const deck = buildForecastDeck(totalRounds);
      forecastDeckRef.current = deck;

      const participants = createParticipants(
        rivalCount,
        clampedLevel,
        selectedPotionColor,
      );
      marketStockRef.current = createInitialMarketStock(participants.length);
      if (participants[0]) {
        participants[0].vp = Math.max(score, participants[0].vp);
      }
      const forecast = deck[clampedLevel - 1];
      prepareRoundForParticipants(participants, clampedLevel, forecast);

      participantsRef.current = participants;
      roundPhaseRef.current = 'FORECAST';
      dewbellPeekTokensRef.current = null;
      aiTimerRef.current = 0;
      tailwindTimerRef.current = 0;
      shakeTimerRef.current = 0;
      boilWobbleTimerRef.current = 0;
      pokeWobbleTimerRef.current = 0;
      pouchShakeTimerRef.current = 0;
      flyingTokensRef.current = [];
      landedBouncesRef.current = [];
      particlesRef.current = [];
      shockwavesRef.current = [];
      messSplatsRef.current = [];
      calloutsRef.current = [];
      inspectedSlotRef.current = null;
      hoveredSpotIndexRef.current = null;
      spotHoverScalesRef.current.fill(1);
      setPendingReturnChoice(false);

      setPeekingPlayerId(null);
      setResolutionStep(1);
      setStepCompleted({});
      setDieRolling(false);
      setBonusDieRolls([]);
      setMarketFlights([]);
      setRivalPurchaseToast(null);
      aiMarketShoppedRef.current = false;
      setBoilOverBannerVisible(false);
      setIsGameMenuOpen(false);
      setIsHowToPlayOpen(false);
      setIsPouchModalOpen(false);
      setIsForecastPeekOpen(false);
      setIsMarketPeekOpen(false);
      setIsStandingsExpanded(false);

      setGameState({
        status: 'PLAYING',
        level: clampedLevel,
        score: participants[0]?.vp ?? score,
      });

      if (sdk) {
        sdk.startGame();
      }
      syncUi();
    },
    [rivalCount, totalRounds, selectedPotionColor, sdk, syncUi],
  );

  const initGame = useCallback(() => {
    if (persistenceEnabled && !runWonRef.current) {
      startRun(gameStateRef.current.level, levelStartScoreRef.current);
    } else {
      startRun(1, 0);
    }
  }, [startRun, persistenceEnabled]);

  const resetGame = useCallback(() => {
    startRun(1, 0);
  }, [startRun]);

  usePlaygroundGameLifecycle(gameState, sdk);

  const hasAutoplayed = useRef(false);
  useEffect(() => {
    if (
      !networked && !hasAutoplayed.current &&
      new URLSearchParams(window.location.search).has('autoplay')
    ) {
      hasAutoplayed.current = true;
      initGame();
    }
  }, [initGame, networked]);

  // --- Phase 1 -> 2 -> 3: Forecast -> Tail-Wind -> Brewing ---
  const handleConfirmForecast = useCallback(() => {
    if (roundPhaseRef.current !== 'FORECAST') return;
    gameAudio.playConfirmSelect();
    setPeekingPlayerId(null);
    const human = participantsRef.current[0];
    const anyTailwind = participantsRef.current.some((p) => p.tailwindOffset > 0);
    if (anyTailwind && human) {
      roundPhaseRef.current = 'TAILWIND';
      tailwindTimerRef.current = 1.0;
      const twCoord = spiralCoords[human.cursorPos] ?? spiralCoords[0];
      if (human.tailwindOffset > 0) {
        spawnParticles(twCoord.x, twCoord.y, '#0ea5e9', 14, 90);
        spawnCallout(
          twCoord.x,
          twCoord.y - 24,
          `Tail-Wind +${human.tailwindOffset}!`,
          '#38BDF8',
        );
      }
    } else {
      roundPhaseRef.current = 'BREWING';
    }
    syncUi();
  }, [spiralCoords, spawnParticles, spawnCallout, syncUi]);

  // Enter Interactive Step-by-Step Resolution (NO auto-skipping!)
  const finishBrewingToResolution = useCallback(() => {
    const forecast =
      forecastDeckRef.current[Math.max(0, gameStateRef.current.level - 1)] ??
      null;
    const tieInfo = prepareResolutionPhase(participantsRef.current, forecast);
    let initialRolls: BonusDieRollResult[] = [];
    let step1Done = false;
    if (tieInfo.winnerIds.length === 0) {
      step1Done = true;
    } else if (!tieInfo.humanEligible) {
      initialRolls = executeStep1BonusDie(participantsRef.current);
      step1Done = true;
    }
    setPeekingPlayerId(null);
    setResolutionTieInfo(tieInfo);
    setBonusDieRolls(initialRolls);
    setDieRolling(false);
    setResolutionStep(1);
    setStepCompleted(step1Done ? {1: true} : {});
    setBoilOverBannerVisible(false);
    roundPhaseRef.current = 'RESOLUTION';
    gameAudio.playLevelUpStinger();
    syncUi();
  }, [syncUi]);

  const stepAiRivalsOnce = useCallback(
    (allowFinish: boolean) => {
      const forecast =
        forecastDeckRef.current[Math.max(0, gameStateRef.current.level - 1)] ??
        null;
      let anyStillBrewing = false;
      for (const p of participantsRef.current) {
        if (p.isHuman || p.stopped || p.boiledOver) continue;
        if (decideAiShouldDraw(p, forecast, assistOnRef.current)) {
          drawNextTokenForPlayer(p, recipeSet, forecast, false);
          if (!p.stopped && !p.boiledOver) {
            anyStillBrewing = true;
          }
        } else {
          p.stopped = true;
        }
      }
      if (!anyStillBrewing && allowFinish) {
        finishBrewingToResolution();
      } else {
        syncUi();
      }
    },
    [recipeSet, finishBrewingToResolution, syncUi],
  );

  // --- Phase 3: Player Brewing Actions ---
  const getPouchOriginInCanvas = useCallback((): {x: number; y: number} => {
    const {canvasW, canvasH} = layoutRef.current;
    const canvas = canvasRef.current;
    const candidates = [desktopPouchBtnRef.current, mobilePouchBtnRef.current];
    if (canvas) {
      const cRect = canvas.getBoundingClientRect();
      if (cRect.width > 0 && cRect.height > 0) {
        for (const el of candidates) {
          if (!el) continue;
          const pRect = el.getBoundingClientRect();
          if (pRect.width > 0 && pRect.height > 0) {
            return {
              x: ((pRect.left + pRect.width / 2 - cRect.left) / cRect.width) * canvasW,
              y: ((pRect.top + pRect.height / 2 - cRect.top) / cRect.height) * canvasH,
            };
          }
        }
      }
    }
    return {x: canvasW * 0.9, y: canvasH * 0.89};
  }, []);

  const commitDrawnTokenOutcome = useCallback(
    (
      human: CauldronPlayerState,
      outcome: DrawOutcome,
      forecast: GuildForecast | null,
      dropCoord?: {x: number; y: number},
      isDirectCauldronDrop = false,
    ) => {
      pouchShakeTimerRef.current = 0.28;
      setPouchSquishKey((k) => k + 1);
      const coords = spiralCoordsRef.current;
      const targetCoord = coords[outcome.toSlot] ?? coords[0];
      const meta = INGREDIENT_META[outcome.token.family];
      const palette = resolvePotionPalette(human.potionColor);
      const fxScale = Math.max(0.5, layoutRef.current.potScale);

      const pouchStart = dropCoord ?? getPouchOriginInCanvas();
      const startX = pouchStart.x;
      const startY = pouchStart.y;
      const duration =
        dropCoord && isDirectCauldronDrop
          ? 0.22
          : (getConfig('tokenArcDurationSec') as number);

      const vfxColor =
        outcome.token.family === 'iron_scarab' ? '#CBD5E1' : meta.color;
      if (dropCoord && isDirectCauldronDrop) {
        // Gravity-drop splash particles + rising colored liquid bubbles + gentle plop ripple
        spawnParticles(dropCoord.x, dropCoord.y, vfxColor, 16, 125 * fxScale, false);
        spawnParticles(
          dropCoord.x,
          dropCoord.y,
          palette.coreColor,
          12,
          95 * fxScale,
          false,
        );
        for (let i = 0; i < 8; i += 1) {
          particlesRef.current.push({
            x: dropCoord.x + (Math.random() - 0.5) * 32 * fxScale,
            y: dropCoord.y + (Math.random() - 0.5) * 18 * fxScale,
            vx: (Math.random() - 0.5) * 26 * fxScale,
            vy: (-48 - Math.random() * 55) * fxScale,
            radius: (4 + Math.random() * 5.5) * fxScale,
            color: i % 2 === 0 ? vfxColor : palette.swirlHighlight,
            life: 0.65 + Math.random() * 0.35,
            maxLife: 1.0,
            isSmoke: false,
          });
        }
        shockwavesRef.current.push({
          x: dropCoord.x,
          y: dropCoord.y,
          radius: 10 * fxScale,
          maxRadius: 68 * fxScale,
          color: vfxColor,
          life: 0.38,
          maxLife: 0.38,
        });
        gameAudio.playPotionGulp();
      }

      flyingTokensRef.current.push({
        uid: outcome.token.uid,
        family: outcome.token.family,
        value: outcome.token.value,
        startX,
        startY,
        targetX: targetCoord.x,
        targetY: targetCoord.y,
        elapsed: 0,
        duration,
        skipPlopOnLand: Boolean(
          (dropCoord && isDirectCauldronDrop) || outcome.boiledOver,
        ),
      });

      if (outcome.boiledOver) {
        setBoilOverBannerVisible(true);
        gameAudio.playChiptuneExplosion();
        triggerBoilOverExplosion(targetCoord.x, targetCoord.y, human.potionColor);
        spawnCallout(
          targetCoord.x,
          targetCoord.y - 26 * fxScale,
          'KABOOM! BOILED OVER!',
          '#F5D0FE',
        );
      } else {
        if (outcome.synergyLabel || outcome.bonusShardEarned > 0) {
          gameAudio.playPowerupChime();
          spawnCallout(
            targetCoord.x,
            targetCoord.y - 22 * fxScale,
            outcome.synergyLabel ?? `+${outcome.bonusShardEarned} Shard!`,
            vfxColor,
          );
        } else if (outcome.token.family === 'volatile_soot') {
          const sootLimit = getSootLimit(forecast);
          if (human.sootSum >= sootLimit - 1) {
            gameAudio.playErrorBuzz();
          } else {
            gameAudio.playShieldBlock();
          }
          spawnCallout(
            targetCoord.x,
            targetCoord.y - 20 * fxScale,
            `+${outcome.sootDelta} Soot (${human.sootSum}/${sootLimit})`,
            '#FECDD3',
          );
        } else {
          if (!dropCoord) gameAudio.playJumpLandingThud();
          spawnCallout(
            targetCoord.x,
            targetCoord.y - 20 * fxScale,
            `${meta.name} +${outcome.token.value}`,
            vfxColor,
          );
        }
      }

      if (outcome.returnedSootToken) {
        spawnParticles(targetCoord.x, targetCoord.y, '#fbbf24', 18, 125 * fxScale);
      }

      if (outcome.dewbellPeekTokens && outcome.dewbellPeekTokens.length > 0) {
        dewbellPeekTokensRef.current = outcome.dewbellPeekTokens;
      }

      if (networked) return;

      if (
        (human.boiledOver || human.stopped) &&
        !(dewbellPeekTokensRef.current && dewbellPeekTokensRef.current.length > 0)
      ) {
        const anyAiActive = participantsRef.current.some(
          (p) => !p.isHuman && !p.stopped && !p.boiledOver,
        );
        if (anyAiActive || outcome.boiledOver) {
          roundPhaseRef.current = 'RESOLVING_AI';
          aiTimerRef.current = outcome.boiledOver ? 0.9 : 0.35;
        } else {
          finishBrewingToResolution();
          return;
        }
      } else {
        stepAiRivalsOnce(false);
      }
      syncUi();
    },
    [
      getPouchOriginInCanvas,
      spawnParticles,
      triggerBoilOverExplosion,
      spawnCallout,
      networked,
      finishBrewingToResolution,
      stepAiRivalsOnce,
      syncUi,
    ],
  );

  const animateMarketToken = useCallback((family: IngredientFamily, value: number) => {
    const meta = INGREDIENT_META[family];
    const fid = Date.now() + Math.random();
    setMarketFlights((prev) => [
      ...prev,
      {
        id: fid,
        family,
        assetKey: meta.assetKey,
        name: meta.name,
        value,
        color: meta.color,
      },
    ]);
    window.setTimeout(() => {
      setMarketFlights((prev) => prev.filter((item) => item.id !== fid));
      setPouchSquishKey((k) => k + 1);
    }, 560);
  }, []);

  const lanSnapshot = lan?.snapshot;
  useLayoutEffect(() => {
    if (!lanSnapshot?.self || previousLanSnapshot.current === lanSnapshot) return;
    const game = lanSnapshot;
    const previous = previousLanSnapshot.current;
    previousLanSnapshot.current = game;
    const self = game.self!;
    const prior = previous?.self;
    const newRound = previous?.round !== game.round;
    const newPhase = previous?.phase !== game.phase;
    const [human, ...others] = projectCauldrons(game);
    participantsRef.current = [human, ...others];
    if (game.forecast) forecastDeckRef.current[game.round - 1] = game.forecast;
    if (game.stock) marketStockRef.current = game.stock;
    dewbellPeekTokensRef.current = self.options.length ? self.options : null;

    if (newRound) {
      flyingTokensRef.current = [];
      landedBouncesRef.current = [];
      particlesRef.current = [];
      shockwavesRef.current = [];
      messSplatsRef.current = [];
      calloutsRef.current = [];
      lanDrop.current = undefined;
      setBoilOverBannerVisible(false);
      if (previous) gameAudio.playLevelUpStinger();
    }
    if (newRound || newPhase) {
      setPeekingPlayerId(null);
      setIsMarketPeekOpen(false);
      setDieRolling(false);
      if (game.phase === 'brewing') {
        roundPhaseRef.current = self.drawn.length || self.stopped ? 'BREWING' : 'FORECAST';
        setStepCompleted({});
      } else {
        roundPhaseRef.current = 'RESOLUTION';
        setResolutionStep(game.phase === 'market' ? 5 : game.phase === 'upgrades' ? 6 : game.phase === 'reward' && self.done ? 4 : 1);
        const rolls = game.results.flatMap((result): BonusDieRollResult[] => result.die ? [{
          playerId: result.id,
          playerName: result.id === game.me ? 'You' : game.members.find(({id}) => id === result.id)!.name,
          isHuman: result.id === game.me,
          space: result.dieSpace,
          face: result.die,
        }] : []);
        setBonusDieRolls(rolls);
        setResolutionTieInfo({
          highestSafePos: rolls[0]?.space ?? -1, eligibleNames: rolls.map(({playerName}) => playerName),
          humanEligible: rolls.some(({isHuman}) => isHuman), winnerIds: rolls.map(({playerId}) => playerId),
        });
        setStepCompleted(self.done && game.phase === 'reward' ? {1: true, 2: true, 3: true, 4: true} : {});
      }
    }

    if (!newRound && prior) {
      const token = self.drawn[self.drawn.length - 1];
      if (token && !prior.drawn.some(({uid}) => uid === token.uid)) {
        const drop = lanDrop.current;
        lanDrop.current = undefined;
        commitDrawnTokenOutcome(human, {
          token, fromSlot: prior.cursorPos, toSlot: token.slot, boiledOver: self.boiledOver,
          bonusShardEarned: game.phase === 'brewing' ? Math.max(0, self.aetherShards - prior.aetherShards) : 0,
          sootDelta: self.sootSum - prior.sootSum, dewbellPeekTokens: dewbellPeekTokensRef.current,
          returnedSootToken: prior.drawn.find((entry) => entry.family === 'volatile_soot' && !self.drawn.some(({uid}) => entry.uid === uid)),
          synergyLabel: token.effectNote ?? null,
        }, game.forecast, drop, drop?.direct);
      } else if (previous?.phase === 'brewing' && prior.flaskFull && !self.flaskFull) {
        const spot = spiralCoordsRef.current[human.cursorPos];
        if (spot) {
          gameAudio.playPotionGulp();
          spawnParticles(spot.x, spot.y, '#38bdf8', 22, 100);
          spawnCallout(spot.x, spot.y - 24, `Cooled -${prior.sootSum - self.sootSum} Soot`, '#38BDF8');
        }
      }
    }
    if (prior && previous?.phase === 'market' && game.phase === 'market') {
      const offerId = self.cart.find((id) => !prior.cart.includes(id));
      const offer = offerId && marketOffersById.get(offerId);
      if (offer) animateMarketToken(offer.family, offer.value);
    }
    if (previous?.phase === 'market' && game.phase === 'upgrades' && self.marketResults.some(({fulfilled}) => fulfilled)) {
      gameAudio.playCoinPickup();
    }
    if (game.phase === 'reward' && self.boiledOver && self.boilOverChoiceMade) {
      setStepCompleted((steps) => steps[4] ? steps : {...steps, 4: true});
    }
    const won = game.members.find(({id}) => id === game.me)?.rank === 1;
    const status = game.phase === 'finished' ? (won ? 'VICTORY' : 'GAME_OVER') : 'PLAYING';
    setGameState((old) => old.status === status && old.level === game.round && old.score === self.vp
      ? old : {status, level: game.round, score: self.vp});
    syncUi();
  }, [lanSnapshot, commitDrawnTokenOutcome, animateMarketToken, spawnCallout, spawnParticles, syncUi]);

  const handleDrawToken = useCallback(
    (isPeekDraw = false) => {
      if (
        gameStateRef.current.status !== 'PLAYING' ||
        isGameMenuOpen ||
        isHowToPlayOpen ||
        roundPhaseRef.current !== 'BREWING' ||
        draggedHandfulRef.current !== null ||
        (dewbellPeekTokensRef.current && !isPeekDraw)
      ) {
        return;
      }
      if (peekingPlayerIdRef.current !== null) {
        setPeekingPlayerId(null);
      }
      const human = participantsRef.current[0];
      if (!human || human.stopped || human.boiledOver) return;

      if (networked) {
        lanDrop.current = undefined;
        if (human.remainingPouch.length > 0) sendLan({action: 'draw'});
        return;
      }
      const forecast =
        forecastDeckRef.current[Math.max(0, gameStateRef.current.level - 1)] ??
        null;
      const outcome = drawNextTokenForPlayer(
        human,
        recipeSet,
        forecast,
        isPeekDraw,
      );
      if (!outcome) return;
      commitDrawnTokenOutcome(human, outcome, forecast);
    },
    [
      isGameMenuOpen,
      isHowToPlayOpen,
      recipeSet,
      commitDrawnTokenOutcome, networked, sendLan,
    ],
  );

  const checkCauldronDropHit = useCallback(
    (clientX: number, clientY: number) => {
      const {canvasW, canvasH, cx, cy, potRadius} = layoutRef.current;
      const canvas = canvasRef.current;
      if (!canvas) {
        return {isOver: false, canvasX: cx, canvasY: cy};
      }
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) {
        return {isOver: false, canvasX: cx, canvasY: cy};
      }
      const cxScreen = rect.left + (cx / canvasW) * rect.width;
      const cyScreen = rect.top + (cy / canvasH) * rect.height;
      const cauldronRadiusScreen = (potRadius / canvasH) * rect.height;
      const dist = Math.hypot(clientX - cxScreen, clientY - cyScreen);
      const canvasX = ((clientX - rect.left) / rect.width) * canvasW;
      const canvasY = ((clientY - rect.top) / rect.height) * canvasH;
      return {
        isOver: dist <= cauldronRadiusScreen * 1.12,
        canvasX,
        canvasY,
      };
    },
    [],
  );

  const isOverVelvetPouch = useCallback((clientX: number, clientY: number) => {
    const candidates = [desktopPouchBtnRef.current, mobilePouchBtnRef.current];
    for (const el of candidates) {
      if (!el) continue;
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) continue;
      const pad = 16;
      if (
        clientX >= rect.left - pad &&
        clientX <= rect.right + pad &&
        clientY >= rect.top - pad &&
        clientY <= rect.bottom + pad
      ) {
        return true;
      }
    }
    return false;
  }, []);

  const updateHoveredSpotAtClientPos = useCallback(
    (clientX: number, clientY: number) => {
      const canvas = canvasRef.current;
      if (
        !canvas ||
        gameStateRef.current.status !== 'PLAYING' ||
        isGameMenuOpen ||
        isHowToPlayOpen ||
        isPouchModalOpen ||
        isForecastPeekOpen ||
        isMarketPeekOpen ||
        roundPhaseRef.current === 'FORECAST' ||
        roundPhaseRef.current === 'RESOLUTION'
      ) {
        hoveredSpotIndexRef.current = null;
        return;
      }
      const rect = canvas.getBoundingClientRect();
      if (
        rect.width <= 0 ||
        rect.height <= 0 ||
        clientX < rect.left ||
        clientX > rect.right ||
        clientY < rect.top ||
        clientY > rect.bottom
      ) {
        hoveredSpotIndexRef.current = null;
        return;
      }
      const {canvasW, canvasH, potScale} = layoutRef.current;
      const coords = spiralCoordsRef.current;
      const cx = ((clientX - rect.left) / rect.width) * canvasW;
      const cy = ((clientY - rect.top) / rect.height) * canvasH;

      // Check Start Drop & Tail-Wind marker hover hitboxes first
      const activePlayer =
        participantsRef.current.find(
          (p) => p.id === peekingPlayerIdRef.current,
        ) ?? participantsRef.current[0];
      let hitMarker: 'start_drop' | 'tailwind' | null = null;
      if (activePlayer) {
        const ladleSlot = Math.min(coords.length - 1, activePlayer.ladleOffset);
        const tailwindSlot = Math.min(
          coords.length - 1,
          activePlayer.ladleOffset + activePlayer.tailwindOffset,
        );
        if (activePlayer.tailwindOffset > 0 && coords[tailwindSlot]) {
          const twPos = getTailWindStonePos(coords[tailwindSlot], potScale);
          if (Math.hypot(twPos.x - cx, twPos.y - cy) <= Math.max(16, twPos.r * 1.4)) {
            hitMarker = 'tailwind';
          }
        }
        if (!hitMarker && coords[ladleSlot]) {
          const sdPos = getStartDropPinPos(coords[ladleSlot], potScale);
          if (Math.hypot(sdPos.x - cx, sdPos.y - cy) <= Math.max(16, sdPos.r * 1.4)) {
            hitMarker = 'start_drop';
          }
        }
      }
      hoveredMarkerRef.current = hitMarker;
      if (hitMarker) {
        hoveredSpotIndexRef.current = null;
        return;
      }

      const currentSpotScale =
        spotSizeModeRef.current === 'L'
          ? 1.15
          : spotSizeModeRef.current === 'S'
          ? 0.86
          : 1.02;
      const hitR = Math.max(15, 26 * potScale * currentSpotScale);
      let bestIdx: number | null = null;
      let bestDist = hitR;
      for (let i = 0; i < coords.length; i += 1) {
        const sc = coords[i];
        const d = Math.hypot(sc.x - cx, sc.y - cy);
        if (d <= bestDist) {
          bestDist = d;
          bestIdx = i;
        }
      }
      hoveredSpotIndexRef.current = bestIdx;
    },
    [
      isGameMenuOpen,
      isHowToPlayOpen,
      isPouchModalOpen,
      isForecastPeekOpen,
      isMarketPeekOpen,
    ],
  );

  useEffect(() => {
    const onWinPointerMove = (e: PointerEvent) => {
      if (draggedHandfulRef.current !== null) {
        updateHoveredSpotAtClientPos(e.clientX, e.clientY);
        return;
      }
      const inModal = (e.target as Element | null)?.closest?.(
        '[data-playground-modal="true"], [data-overlay-container], dialog, [role="dialog"]',
      );
      if (inModal) {
        hoveredSpotIndexRef.current = null;
        return;
      }
      updateHoveredSpotAtClientPos(e.clientX, e.clientY);
    };
    const onWinPointerUp = (e: PointerEvent) => {
      if (e.pointerType === 'touch' || e.pointerType === 'pen') {
        hoveredSpotIndexRef.current = null;
        hoveredMarkerRef.current = null;
      }
    };
    const onWinBlur = () => {
      hoveredSpotIndexRef.current = null;
      hoveredMarkerRef.current = null;
    };
    window.addEventListener('pointermove', onWinPointerMove, true);
    window.addEventListener('pointerup', onWinPointerUp, true);
    window.addEventListener('pointercancel', onWinPointerUp, true);
    window.addEventListener('blur', onWinBlur);
    return () => {
      window.removeEventListener('pointermove', onWinPointerMove, true);
      window.removeEventListener('pointerup', onWinPointerUp, true);
      window.removeEventListener('pointercancel', onWinPointerUp, true);
      window.removeEventListener('blur', onWinBlur);
    };
  }, [updateHoveredSpotAtClientPos]);

  const startPouchDrag = useCallback(
    (e: React.PointerEvent<HTMLButtonElement>) => {
      if (
        gameStateRef.current.status !== 'PLAYING' ||
        isGameMenuOpen ||
        isHowToPlayOpen ||
        roundPhaseRef.current !== 'BREWING' ||
        dewbellPeekTokensRef.current ||
        draggedHandfulRef.current !== null
      ) {
        return;
      }
      const human = participantsRef.current[0];
      if (!human || human.stopped || human.boiledOver) return;

      if (networked && (lanRef.current?.disabled || human.remainingPouch.length === 0)) return;

      e.preventDefault();
      e.stopPropagation();

      const rawToken = networked ? null : pullTokenFromPouch(human);
      if (!networked && !rawToken) return;

      if (peekingPlayerIdRef.current !== null) {
        setPeekingPlayerId(null);
      }

      if (e.currentTarget.isConnected) {
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // Ignore synthetic/stale pointer capture errors
        }
      }

      const rect = e.currentTarget.getBoundingClientRect();
      const originX = rect.left + rect.width / 2;
      const originY = rect.top + rect.height / 2;

      dragPointerPosRef.current = {x: e.clientX, y: e.clientY};
      updateHoveredSpotAtClientPos(e.clientX, e.clientY);
      const hit = checkCauldronDropHit(e.clientX, e.clientY);
      const overPouch =
        canReturnDrawnChipRef.current &&
        isOverVelvetPouch(e.clientX, e.clientY);
      const nextDrag: DraggedHandfulState = {
        token: rawToken,
        originX,
        originY,
        isOverCauldron: hit.isOver,
        isOverPouch: overPouch,
        pointerId: e.pointerId,
      };
      draggedHandfulRef.current = nextDrag;
      isDraggingOverCauldronRef.current = hit.isOver;
      setDraggedHandful(nextDrag);
      if (!networked) setPouchSquishKey((k) => k + 1);
      gameAudio.playCrispClick();
      syncUi();
    },
    [
      isGameMenuOpen,
      isHowToPlayOpen,
      checkCauldronDropHit,
      isOverVelvetPouch,
      updateHoveredSpotAtClientPos,
      syncUi, networked,
    ],
  );

  const finishPouchDrag = useCallback(
    (clientX: number, clientY: number, cancelled = false) => {
      const drag = draggedHandfulRef.current;
      if (!drag) return;

      draggedHandfulRef.current = null;
      isDraggingOverCauldronRef.current = false;
      setDraggedHandful(null);

      const human = participantsRef.current[0];
      if (!human) return;

      const isActiveBrewing =
        gameStateRef.current.status === 'PLAYING' &&
        roundPhaseRef.current === 'BREWING' &&
        !human.stopped &&
        !human.boiledOver;

      if (networked) {
        if (!cancelled && isActiveBrewing) {
          const hit = checkCauldronDropHit(clientX, clientY);
          const {canvasW, canvasH} = layoutRef.current;
          lanDrop.current = {
            x: Math.max(-120, Math.min(canvasW + 120, hit.canvasX)),
            y: Math.max(-120, Math.min(canvasH + 120, hit.canvasY)),
            direct: hit.isOver,
          };
          if (!sendLan({action: 'draw'})) lanDrop.current = undefined;
        }
        return;
      }
      const token = drag.token;
      if (!token) return;

      // Exception hook: ONLY when canReturnDrawnChip is true and dropped back on Velvet Pouch
      const shouldReturnToPouch =
        !isActiveBrewing ||
        (canReturnDrawnChipRef.current &&
          !cancelled &&
          isOverVelvetPouch(clientX, clientY));

      if (shouldReturnToPouch) {
        returnTokenToPouch(human, token);
        if (canReturnDrawnChipRef.current) {
          setPendingReturnChoice(false);
        }
        const rid = Date.now() + Math.random();
        setReturningHandfuls((prev) => [
          ...prev,
          {
            id: rid,
            token,
            fromX: clientX,
            fromY: clientY,
            toX: drag.originX,
            toY: drag.originY,
            active: false,
          },
        ]);
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            setReturningHandfuls((prev) =>
              prev.map((item) =>
                item.id === rid ? {...item, active: true} : item,
              ),
            );
          });
        });
        window.setTimeout(() => {
          setReturningHandfuls((prev) => prev.filter((item) => item.id !== rid));
          setPouchSquishKey((k) => k + 1);
        }, 250);
        gameAudio.playHoverMicroTone();
        syncUi();
        return;
      }

      // Commit-on-draw: releasing anywhere on screen automatically tosses/arcs into cauldron
      if (canReturnDrawnChipRef.current) {
        setPendingReturnChoice(false);
      }
      const hit = checkCauldronDropHit(clientX, clientY);
      const {canvasW, canvasH} = layoutRef.current;
      const releaseCanvasX = Math.max(
        -120,
        Math.min(canvasW + 120, hit.canvasX),
      );
      const releaseCanvasY = Math.max(
        -120,
        Math.min(canvasH + 120, hit.canvasY),
      );
      const forecast =
        forecastDeckRef.current[Math.max(0, gameStateRef.current.level - 1)] ??
        null;
      const outcome = resolveDrawnTokenForPlayer(
        human,
        token,
        recipeSet,
        forecast,
        false,
      );
      commitDrawnTokenOutcome(
        human,
        outcome,
        forecast,
        {x: releaseCanvasX, y: releaseCanvasY},
        hit.isOver,
      );
    },
    [
      checkCauldronDropHit,
      isOverVelvetPouch,
      recipeSet,
      commitDrawnTokenOutcome,
      syncUi, networked, sendLan,
    ],
  );

  useEffect(() => {
    if (!draggedHandful) return;

    const handleMove = (ev: PointerEvent) => {
      const drag = draggedHandfulRef.current;
      if (!drag || ev.pointerId !== drag.pointerId) return;
      dragPointerPosRef.current = {x: ev.clientX, y: ev.clientY};
      if (dragOverlayElRef.current) {
        dragOverlayElRef.current.style.transform = `translate3d(${ev.clientX}px, ${ev.clientY}px, 0) translate(-50%, -50%)`;
      }
      const hit = checkCauldronDropHit(ev.clientX, ev.clientY);
      const overPouch =
        canReturnDrawnChipRef.current &&
        isOverVelvetPouch(ev.clientX, ev.clientY);
      if (hit.isOver !== drag.isOverCauldron || overPouch !== drag.isOverPouch) {
        drag.isOverCauldron = hit.isOver;
        drag.isOverPouch = overPouch;
        isDraggingOverCauldronRef.current = hit.isOver;
        setDraggedHandful({...drag});
      }
    };

    const handleUp = (ev: PointerEvent) => {
      const drag = draggedHandfulRef.current;
      if (!drag || ev.pointerId !== drag.pointerId) return;
      finishPouchDrag(ev.clientX, ev.clientY, false);
    };

    const handleCancel = (ev: PointerEvent) => {
      const drag = draggedHandfulRef.current;
      if (!drag || ev.pointerId !== drag.pointerId) return;
      finishPouchDrag(ev.clientX, ev.clientY, true);
    };

    const handleBlur = () => {
      const pos = dragPointerPosRef.current;
      finishPouchDrag(pos.x, pos.y, true);
    };

    window.addEventListener('pointermove', handleMove, true);
    window.addEventListener('pointerup', handleUp, true);
    window.addEventListener('pointercancel', handleCancel, true);
    window.addEventListener('blur', handleBlur);
    return () => {
      window.removeEventListener('pointermove', handleMove, true);
      window.removeEventListener('pointerup', handleUp, true);
      window.removeEventListener('pointercancel', handleCancel, true);
      window.removeEventListener('blur', handleBlur);
    };
  }, [
    draggedHandful !== null,
    checkCauldronDropHit,
    isOverVelvetPouch,
    finishPouchDrag,
  ]);

  // Safety cleanup if menu opens or round phase leaves BREWING while dragging
  useEffect(() => {
    if (
      draggedHandfulRef.current &&
      (gameState.status !== 'PLAYING' ||
        isGameMenuOpen ||
        isHowToPlayOpen ||
        roundPhaseRef.current !== 'BREWING')
    ) {
      const pos = dragPointerPosRef.current;
      finishPouchDrag(pos.x, pos.y, true);
    }
  }, [gameState.status, isGameMenuOpen, isHowToPlayOpen, finishPouchDrag]);

  const handleDewbellPickToken = useCallback(
    (chosenToken: TokenInstance) => {
      const revealed = dewbellPeekTokensRef.current;
      if (!revealed || revealed.length === 0) return;
      if (networked) {
        sendLan({action: 'dewbell', tokenId: chosenToken.uid});
        return;
      }
      dewbellPeekTokensRef.current = null;

      const human = participantsRef.current[0];
      if (!human) return;
      const rest = revealed.filter((t) => t.uid !== chosenToken.uid);
      if (rest.length > 0) {
        returnTokensToPouch(human, rest);
      }

      const forecast =
        forecastDeckRef.current[Math.max(0, gameStateRef.current.level - 1)] ??
        null;
      const outcome = resolveDrawnTokenForPlayer(
        human,
        chosenToken,
        recipeSet,
        forecast,
        false,
      );
      if (recipeSet === 'grandmaster') {
        human.aetherShards += 1;
        outcome.bonusShardEarned += 1;
        outcome.synergyLabel = outcome.synergyLabel
          ? `${outcome.synergyLabel} · +1 Shard!`
          : 'Dewbell +1 Shard!';
      }
      commitDrawnTokenOutcome(human, outcome, forecast);
    },
    [recipeSet, commitDrawnTokenOutcome, networked, sendLan],
  );

  const handleDewbellReturnAll = useCallback(() => {
    const revealed = dewbellPeekTokensRef.current;
    if (!revealed) return;
    if (networked) {
      if (sendLan({action: 'dewbell', tokenId: null})) gameAudio.playConfirmSelect();
      return;
    }
    dewbellPeekTokensRef.current = null;
    const human = participantsRef.current[0];
    if (human) {
      returnTokensToPouch(human, revealed);
    }
    gameAudio.playConfirmSelect();
    syncUi();
  }, [syncUi, networked, sendLan]);

  const handleStopBrewing = useCallback(() => {
    if (
      gameStateRef.current.status !== 'PLAYING' ||
      isGameMenuOpen ||
      isHowToPlayOpen ||
      roundPhaseRef.current !== 'BREWING' ||
      dewbellPeekTokensRef.current
    ) {
      return;
    }
    const human = participantsRef.current[0];
    if (!human || human.stopped) return;

    setPeekingPlayerId(null);
    if (networked) {
      if (sendLan({action: 'stop'})) gameAudio.playConfirmSelect();
      return;
    }
    human.stopped = true;
    gameAudio.playConfirmSelect();

    const anyAiActive = participantsRef.current.some(
      (p) => !p.isHuman && !p.stopped && !p.boiledOver,
    );
    if (anyAiActive) {
      roundPhaseRef.current = 'RESOLVING_AI';
      aiTimerRef.current = 0.25;
      syncUi();
    } else {
      finishBrewingToResolution();
    }
  }, [isGameMenuOpen, isHowToPlayOpen, finishBrewingToResolution, syncUi, networked, sendLan]);

  const handleUseCoolantFlask = useCallback(() => {
    if (
      gameStateRef.current.status !== 'PLAYING' ||
      isGameMenuOpen ||
      isHowToPlayOpen ||
      roundPhaseRef.current !== 'BREWING'
    ) {
      return;
    }
    const human = participantsRef.current[0];
    if (!human) return;
    if (networked) {
      if (!dewbellPeekTokensRef.current && canUseCoolantFlask(human)) sendLan({action: 'flask'});
      return;
    }
    const forecast =
      forecastDeckRef.current[Math.max(0, gameStateRef.current.level - 1)] ??
      null;
    const reduced = applyCoolantFlaskToPlayer(human, forecast);
    if (reduced === null) {
      gameAudio.playErrorBuzz();
      return;
    }
    setPeekingPlayerId(null);
    gameAudio.playPotionGulp();
    const coord = spiralCoords[human.cursorPos] ?? spiralCoords[0];
    spawnParticles(coord.x, coord.y, '#38bdf8', 22, 115);
    spawnCallout(coord.x, coord.y - 24, `Cooled -${reduced} Soot`, '#38bdf8');
    syncUi();
  }, [
    isGameMenuOpen,
    isHowToPlayOpen,
    spiralCoords,
    spawnParticles,
    spawnCallout,
    syncUi, networked, sendLan,
  ]);

  // --- Phase 4: Interactive 6-Step Resolution Handlers ---
  const handleRollBonusDie = useCallback(() => {
    if (
      stepCompleted[1] ||
      dieRolling ||
      !resolutionTieInfo.humanEligible
    ) {
      return;
    }
    setDieRolling(true);
    gameAudio.playCrispClick();
    const round = gameStateRef.current.level;
    let tick = 0;
    const spinTimer = window.setInterval(() => {
      if (networked && (lanRef.current?.snapshot.round !== round || lanRef.current?.snapshot.phase !== 'reward')) {
        window.clearInterval(spinTimer);
        setDieRolling(false);
        return;
      }
      tick += 1;
      setDieDisplayFace(
        GUILD_BONUS_DIE_FACES[tick % GUILD_BONUS_DIE_FACES.length],
      );
      if (tick >= 7) {
        window.clearInterval(spinTimer);
        const rolls = networked ? bonusDieRolls : executeStep1BonusDie(participantsRef.current);
        setDieRolling(false);
        setBonusDieRolls(rolls);
        const humanRoll = rolls.find((r) => r.isHuman) ?? rolls[0];
        if (humanRoll) setDieDisplayFace(humanRoll.face);
        setStepCompleted((prev) => ({...prev, 1: true}));
        const human = participantsRef.current[0];
        if (human) {
          setGameState((prev) => ({...prev, score: human.vp}));
        }
        gameAudio.playJumpLandingThud();
        syncUi();
      }
    }, 65);
  }, [stepCompleted, dieRolling, resolutionTieInfo.humanEligible, syncUi, networked, bonusDieRolls]);

  const handleTriggerBrewEffects = useCallback(() => {
    if (stepCompleted[2]) return;
    const forecast =
      forecastDeckRef.current[Math.max(0, gameStateRef.current.level - 1)] ??
      null;
    if (!networked) executeStep2IngredientEffects(
      participantsRef.current,
      recipeSet,
      forecast,
    );
    setStepCompleted((prev) => ({...prev, 2: true}));
    const human = participantsRef.current[0];
    if (human) {
      setGameState((prev) => ({...prev, score: human.vp}));
      const coord = spiralCoords[human.cursorPos] ?? spiralCoords[0];
      const totalStep2Vp = human.roundStarcapVp + human.roundMoonfernVp;
      const totalStep2Shards =
        human.roundStarcapShards +
        human.roundMoonfernShards +
        human.roundScarabShards;
      const totalStep2Steps = human.roundStarcapSteps + human.roundScarabSteps;
      if (totalStep2Vp > 0 || totalStep2Shards > 0 || totalStep2Steps > 0) {
        if (!accessibilityRef.current.reducedMotion) {
          spawnParticles(coord.x, coord.y, '#c084fc', 18, 120);
        }
        const parts: string[] = [];
        if (totalStep2Vp > 0) parts.push(`+${totalStep2Vp} VP`);
        if (totalStep2Shards > 0) parts.push(`+${totalStep2Shards} Shard`);
        if (totalStep2Steps > 0) parts.push(`+${totalStep2Steps} Start Drop`);
        spawnCallout(coord.x, coord.y - 22, parts.join(' · '), '#E9D5FF');
        gameAudio.playPowerupChime();
      } else {
        gameAudio.playConfirmSelect();
      }
    }
    syncUi();
  }, [stepCompleted, recipeSet, networked, spiralCoords, spawnParticles, spawnCallout, syncUi]);

  const handleCollectShards = useCallback(() => {
    if (stepCompleted[3]) return;
    const forecast =
      forecastDeckRef.current[Math.max(0, gameStateRef.current.level - 1)] ??
      null;
    if (!networked) executeStep3ShardDrop(participantsRef.current, forecast);
    setStepCompleted((prev) => ({...prev, 3: true}));
    const human = participantsRef.current[0];
    if (human && human.roundSparkleShards > 0) {
      const coord = spiralCoords[human.cursorPos] ?? spiralCoords[0];
      spawnParticles(coord.x, coord.y, '#f43f5e', 18, 130);
      spawnCallout(
        coord.x,
        coord.y - 22,
        `+${human.roundSparkleShards} Aether Shard!`,
        '#FDA4AF',
      );
      gameAudio.playPowerupChime();
    } else {
      gameAudio.playCrispClick();
    }
    syncUi();
  }, [stepCompleted, networked, spiralCoords, spawnParticles, spawnCallout, syncUi]);

  const handleClaimTrackYield = useCallback(() => {
    if (stepCompleted[4]) return;
    const forecast =
      forecastDeckRef.current[Math.max(0, gameStateRef.current.level - 1)] ??
      null;
    if (!networked) executeStep4TrackYield(participantsRef.current, forecast);
    setStepCompleted((prev) => ({...prev, 4: true}));
    const human = participantsRef.current[0];
    if (human) {
      setGameState((prev) => ({...prev, score: human.vp}));
      const coord = spiralCoords[human.cursorPos] ?? spiralCoords[0];
      spawnParticles(coord.x, coord.y, '#fbbf24', 18, 125);
      spawnCallout(
        coord.x,
        coord.y - 22,
        `+${human.roundTrackVp} VP · +${human.roundTrackCoins}c`,
        '#FDE68A',
      );
    }
    gameAudio.playCoinPickup();
    syncUi();
  }, [stepCompleted, networked, spiralCoords, spawnParticles, spawnCallout, syncUi]);

  const handleBoilOverRewardChoice = useCallback(
    (choice: 'vp' | 'coins') => {
      const human = participantsRef.current[0];
      if (!human) return;
      if (networked) {
        if (sendLan({action: 'reward', reward: choice})) gameAudio.playConfirmSelect();
        return;
      }
      const forecast =
        forecastDeckRef.current[Math.max(0, gameStateRef.current.level - 1)] ??
        null;
      // Resolve AI yields alongside human choice
      executeStep4TrackYield(participantsRef.current, forecast);
      applyHumanBoilOverChoice(human, choice, forecast);
      setStepCompleted((prev) => ({...prev, 4: true}));
      gameAudio.playConfirmSelect();
      setGameState((prev) => ({...prev, score: human.vp}));
      syncUi();
    },
    [syncUi, networked, sendLan],
  );

  const handleBuyMarketOffer = useCallback(
    (
      _offerId: string,
      family: IngredientFamily,
      value: 1 | 2 | 4,
      effectiveCost: number,
    ) => {
      const human = participantsRef.current[0];
      const maxBuys = getConfig('maxMarketBuysPerRound') as number;
      if (
        !human ||
        roundPhaseRef.current !== 'RESOLUTION' ||
        resolutionStep !== 5
      ) {
        return;
      }
      if (networked) {
        const self = lanRef.current?.snapshot.self;
        const reserved = human.marketCartThisRound.reduce((total, item) => total + item.costPaid, 0);
        if (self && !self.done && human.coins - reserved >= effectiveCost &&
            !human.marketBuysThisRound.includes(family) && self.cart.length < maxBuys) {
          if (sendLan({action: 'cart', offers: [...self.cart, _offerId]})) gameAudio.playCrispClick();
        }
        return;
      }
      const stockLeft = getMarketStockCount(
        marketStockRef.current,
        family,
        value,
      );
      if (
        stockLeft <= 0 ||
        human.marketBuysThisRound.length >= maxBuys ||
        human.marketBuysThisRound.includes(family) ||
        human.coins < effectiveCost
      ) {
        gameAudio.playErrorBuzz();
        return;
      }
      if (!deductMarketStock(marketStockRef.current, family, value)) {
        gameAudio.playErrorBuzz();
        return;
      }
      const tokenUid = nextTokenUid(family);
      human.coins -= effectiveCost;
      human.marketBuysThisRound.push(family);
      human.marketCartThisRound.push({
        tokenUid,
        family,
        value,
        costPaid: effectiveCost,
      });
      human.pouchInventory.push({
        uid: tokenUid,
        family,
        value,
      });

      animateMarketToken(family, value);
      gameAudio.playCoinPickup();
      syncUi();
    },
    [networked, sendLan, resolutionStep, animateMarketToken, syncUi],
  );

  const handleSpendShards = useCallback(
    (action: 'ladle' | 'flask') => {
      const human = participantsRef.current[0];
      const cost = getConfig('shardUpgradeCost') as number;
      if (!human || human.aetherShards < cost) {
        gameAudio.playErrorBuzz();
        return;
      }
      if (action === 'flask' && human.flaskFull) return;
      if (action === 'ladle' && human.ladleOffset >= 14) return;

      if (networked) {
        if (!lanRef.current?.snapshot.self?.done && sendLan({action: 'upgrade', upgrade: action})) gameAudio.playPowerupChime();
        return;
      }
      human.aetherShards -= cost;
      if (action === 'ladle') {
        human.ladleOffset += 1;
      } else {
        human.flaskFull = true;
      }
      gameAudio.playPowerupChime();
      syncUi();
    },
    [syncUi, networked, sendLan],
  );

  const executeAiStep5MarketPurchases = useCallback(() => {
    if (networked || aiMarketShoppedRef.current) return;
    aiMarketShoppedRef.current = true;
    const round = gameStateRef.current.level;
    const forecast = forecastDeckRef.current[Math.max(0, round - 1)] ?? null;
    const logs = performAiMarketPurchasesForRound(
      participantsRef.current,
      round,
      forecast,
      assistOnRef.current,
      marketStockRef.current,
    );
    if (logs.length > 0) {
      const summary = logs
        .map((entry) => {
          const shortName = entry.rivalName.replace(/^Master\s+/i, '');
          const ingName = INGREDIENT_META[entry.family].name;
          return `${shortName} bought ${ingName} ${entry.value}`;
        })
        .join(' · ');
      setRivalPurchaseToast(summary);
    }
    syncUi();
  }, [syncUi, networked]);

  const handleUndoMarketCartItem = useCallback(
    (tokenUid: string) => {
      const human = participantsRef.current[0];
      if (
        !human ||
        roundPhaseRef.current !== 'RESOLUTION' ||
        resolutionStep !== 5
      ) {
        return;
      }
      if (networked) {
        const self = lanRef.current?.snapshot.self;
        if (self && !self.done) sendLan({action: 'cart', offers: self.cart.filter((id) => id !== tokenUid)});
        return;
      }
      const idx = human.marketCartThisRound.findIndex(
        (c) => c.tokenUid === tokenUid,
      );
      if (idx < 0) return;
      const [removed] = human.marketCartThisRound.splice(idx, 1);

      const buyIdx = human.marketBuysThisRound.indexOf(removed.family);
      if (buyIdx >= 0) {
        human.marketBuysThisRound.splice(buyIdx, 1);
      }
      const pouchIdx = human.pouchInventory.findIndex(
        (t) => t.uid === removed.tokenUid,
      );
      if (pouchIdx >= 0) {
        human.pouchInventory.splice(pouchIdx, 1);
      }

      human.coins += removed.costPaid;
      marketStockRef.current[removed.family][removed.value] =
        (marketStockRef.current[removed.family][removed.value] ?? 0) + 1;

      gameAudio.playCrispClick();
      syncUi();
    },
    [resolutionStep, syncUi, networked, sendLan],
  );

  useEffect(() => {
    if (
      networked || gameState.status !== 'PLAYING' ||
      roundPhaseRef.current !== 'RESOLUTION' ||
      resolutionStep !== 5 ||
      aiMarketShoppedRef.current ||
      rivalCount === 0 ||
      gameState.level >= totalRounds
    ) {
      return;
    }
    const timer = window.setTimeout(() => {
      executeAiStep5MarketPurchases();
    }, 450);
    return () => window.clearTimeout(timer);
  }, [
    networked, gameState.status,
    gameState.level,
    resolutionStep,
    rivalCount,
    totalRounds,
    executeAiStep5MarketPurchases,
    uiVersion,
  ]);

  useEffect(() => {
    if (!rivalPurchaseToast) return;
    const timer = window.setTimeout(() => {
      setRivalPurchaseToast(null);
    }, 5200);
    return () => window.clearTimeout(timer);
  }, [rivalPurchaseToast]);

  const handleAdvanceRound = useCallback(() => {
    if (networked) {
      if (sendLan({action: 'done'})) gameAudio.playConfirmSelect();
      return;
    }
    const round = gameStateRef.current.level;
    if (!aiMarketShoppedRef.current) {
      executeAiStep5MarketPurchases();
    }

    for (const p of participantsRef.current) {
      if (!p.isHuman) {
        performAiShardUpgradesAndCleanup(p, round);
      } else if (round < totalRounds) {
        p.coins = 0;
        p.tailwindOffset = 0;
      }
    }

    if (round >= totalRounds) {
      applyFinalRoundConversion(participantsRef.current);
      const human = participantsRef.current[0];
      const finalVp = human?.vp ?? 0;
      const humanReach = human ? getScoringSpace(human) : 0;
      const rivals = participantsRef.current.filter((p) => !p.isHuman);
      const topRival = [...rivals].sort((a, b) => {
        if (b.vp !== a.vp) return b.vp - a.vp;
        if (getScoringSpace(b) !== getScoringSpace(a)) {
          return getScoringSpace(b) - getScoringSpace(a);
        }
        return b.cursorPos - a.cursorPos;
      })[0];

      const soloTarget = getConfig('soloVictoryThreshold') as number;
      const isWin =
        rivalCount === 0
          ? finalVp >= soloTarget
          : !topRival ||
            finalVp > topRival.vp ||
            (finalVp === topRival.vp &&
              (humanReach > getScoringSpace(topRival) ||
                (humanReach === getScoringSpace(topRival) &&
                  (human?.cursorPos ?? 0) >= topRival.cursorPos)));

      setGameState((prev) => ({
        ...prev,
        score: finalVp,
        status: isWin ? 'VICTORY' : 'GAME_OVER',
      }));
      syncUi();
      return;
    }

    const nextRound = round + 1;
    const nextForecast = forecastDeckRef.current[nextRound - 1];
    prepareRoundForParticipants(
      participantsRef.current,
      nextRound,
      nextForecast,
    );
    roundPhaseRef.current = 'FORECAST';
    dewbellPeekTokensRef.current = null;
    flyingTokensRef.current = [];
    landedBouncesRef.current = [];
    calloutsRef.current = [];
    inspectedSlotRef.current = null;
    hoveredSpotIndexRef.current = null;
    spotHoverScalesRef.current.fill(1);
    setPendingReturnChoice(false);
    setPeekingPlayerId(null);
    setBoilOverBannerVisible(false);
    setResolutionStep(1);
    setStepCompleted({});
    setBonusDieRolls([]);
    setRivalPurchaseToast(null);
    aiMarketShoppedRef.current = false;

    setGameState((prev) => ({
      ...prev,
      level: nextRound,
      score: participantsRef.current[0]?.vp ?? prev.score,
    }));
    gameAudio.playLevelUpStinger();
    syncUi();
  }, [totalRounds, networked, sendLan, rivalCount, executeAiStep5MarketPurchases, syncUi]);

  // Keyboard shortcuts (Space/Enter = Draw, S = Stop, F = Flask)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (gameStateRef.current.status !== 'PLAYING') return;
      if (
        isGameMenuOpen ||
        isHowToPlayOpen ||
        isPouchModalOpen ||
        isForecastPeekOpen ||
        isMarketPeekOpen
      ) {
        return;
      }

      if (e.key === ' ' || e.key === 'Enter') {
        if (networked && e.target instanceof HTMLElement &&
          e.target.closest('button, a, input, select, textarea')) return;
        if (roundPhaseRef.current === 'FORECAST') {
          e.preventDefault();
          handleConfirmForecast();
        } else if (
          roundPhaseRef.current === 'BREWING' &&
          !dewbellPeekTokensRef.current
        ) {
          e.preventDefault();
          handleDrawToken(false);
        }
      } else if (e.key === 's' || e.key === 'S') {
        if (roundPhaseRef.current === 'BREWING') {
          e.preventDefault();
          handleStopBrewing();
        }
      } else if (e.key === 'f' || e.key === 'F') {
        if (roundPhaseRef.current === 'BREWING') {
          e.preventDefault();
          handleUseCoolantFlask();
        }
      } else if (
        /^[1-7]$/.test(e.key) &&
        roundPhaseRef.current === 'RESOLUTION' &&
        resolutionStep === 5
      ) {
        const idx = Number(e.key) - 1;
        const family = PURCHASABLE_FAMILIES[idx];
        if (!family) return;
        const round = gameStateRef.current.level;
        const forecast =
          forecastDeckRef.current[Math.max(0, round - 1)] ?? null;
        const human = participantsRef.current[0];
        if (!human) return;
        const candidate = MARKET_CATALOG.filter(
          (o) =>
            o.family === family &&
            o.unlockRound <= round &&
            getMarketStockCount(marketStockRef.current, o.family, o.value) > 0,
        ).find((o) => getOfferPrice(o, forecast) <= human.coins);
        if (candidate) {
          e.preventDefault();
          handleBuyMarketOffer(
            candidate.id,
            candidate.family,
            candidate.value,
            getOfferPrice(candidate, forecast),
          );
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    isGameMenuOpen,
    isHowToPlayOpen,
    isPouchModalOpen,
    isForecastPeekOpen,
    isMarketPeekOpen,
    resolutionStep, networked,
    handleConfirmForecast,
    handleDrawToken,
    handleStopBrewing,
    handleUseCoolantFlask,
    handleBuyMarketOffer,
  ]);

  // --- Simulation Update & Canvas Draw ---
  const update = (dt: number) => {
    const reduced = accessibilityRef.current.reducedMotion;
    if (!reduced) {
      ambientTimeRef.current += dt;
    }

    const {cx, cy, potRadius, outerCopperRadius, potScale} = layoutRef.current;
    const fxScale = Math.max(0.5, potScale);
    const basinRadius = Math.max(24, potRadius - 14 * potScale);
    if (!reduced) {
      for (const b of bubblesRef.current) {
        b.y -= b.speed * fxScale * dt;
        b.x +=
          Math.sin(ambientTimeRef.current * 2.4 + b.phase) * 11 * fxScale * dt;
        if (
          Math.hypot(b.x - cx, b.y - cy) > basinRadius ||
          b.y < cy - basinRadius * 0.92
        ) {
          const ang = Math.random() * Math.PI * 2;
          const rad = Math.random() * (basinRadius * 0.85);
          b.x = cx + Math.cos(ang) * rad;
          b.y = cy + Math.abs(Math.sin(ang) * rad) + 12 * fxScale;
        }
      }
    }

    if (
      gameStateRef.current.status !== 'PLAYING' ||
      isGameMenuOpen ||
      isHowToPlayOpen
    ) {
      return;
    }

    // Smoothly animate hovered spot & placed chip zoom (~1.5x)
    const hoverScales = spotHoverScalesRef.current;
    const hoveredIdx = hoveredSpotIndexRef.current;
    const hoverLerpK = 1 - Math.exp(-18 * dt);
    for (let i = 0; i < hoverScales.length; i += 1) {
      const target = hoveredIdx === i ? 1.5 : 1.0;
      hoverScales[i] += (target - hoverScales[i]) * hoverLerpK;
      if (Math.abs(hoverScales[i] - target) < 0.002) {
        hoverScales[i] = target;
      }
    }

    if (shakeTimerRef.current > 0) {
      shakeTimerRef.current = Math.max(0, shakeTimerRef.current - dt);
    }
    if (boilWobbleTimerRef.current > 0) {
      boilWobbleTimerRef.current = Math.max(0, boilWobbleTimerRef.current - dt);
    }
    if (pokeWobbleTimerRef.current > 0) {
      pokeWobbleTimerRef.current = Math.max(0, pokeWobbleTimerRef.current - dt);
    }
    if (pouchShakeTimerRef.current > 0) {
      pouchShakeTimerRef.current = Math.max(0, pouchShakeTimerRef.current - dt);
    }

    for (const splat of messSplatsRef.current) {
      if (splat.fizzTimer > 0) {
        splat.fizzTimer = Math.max(0, splat.fizzTimer - dt);
      }
    }

    if (roundPhaseRef.current === 'TAILWIND') {
      tailwindTimerRef.current -= dt;
      if (tailwindTimerRef.current <= 0) {
        roundPhaseRef.current = 'BREWING';
        syncUi();
      }
    }

    const viewed =
      participantsRef.current.find(
        (p) => p.id === peekingPlayerIdRef.current,
      ) ?? participantsRef.current[0];
    const forecast =
      forecastDeckRef.current[Math.max(0, gameStateRef.current.level - 1)] ??
      null;
    const sootLimit = getSootLimit(forecast);
    if (
      !reduced &&
      viewed &&
      viewed.sootSum >= sootLimit - 2 &&
      !viewed.boiledOver
    ) {
      steamEmitTimerRef.current -= dt;
      if (steamEmitTimerRef.current <= 0) {
        steamEmitTimerRef.current = viewed.sootSum >= sootLimit - 1 ? 0.08 : 0.16;
        const ang = Math.random() * Math.PI * 2;
        const r = Math.random() * (potRadius * 0.72);
        particlesRef.current.push({
          x: cx + Math.cos(ang) * r,
          y: cy + Math.sin(ang) * r,
          vx: (Math.random() - 0.5) * 32 * fxScale,
          vy: (-56 - Math.random() * 46) * fxScale,
          radius: (8 + Math.random() * 9) * fxScale,
          color: viewed.sootSum >= sootLimit ? '#FB7185' : '#FFF1D6',
          life: 0.78,
          maxLife: 0.78,
          isSmoke: true,
        });
      }
    }

    if (roundPhaseRef.current === 'RESOLVING_AI') {
      aiTimerRef.current -= dt;
      if (aiTimerRef.current <= 0) {
        aiTimerRef.current = 0.24;
        stepAiRivalsOnce(true);
      }
    }

    if (flyingTokensRef.current.length > 0) {
      const nextFlying: FlyingTokenAnim[] = [];
      const humanPalette = resolvePotionPalette(
        participantsRef.current[0]?.potionColor ??
          selectedPotionColorRef.current,
      );
      for (const ft of flyingTokensRef.current) {
        ft.elapsed += dt;
        if (ft.elapsed < ft.duration) {
          nextFlying.push(ft);
        } else {
          const meta = INGREDIENT_META[ft.family];
          if (!reduced) {
            landedBouncesRef.current.push({
              uid: ft.uid,
              elapsed: 0,
              duration: 0.42,
            });
            spawnParticles(
              ft.targetX,
              ft.targetY,
              meta.color,
              16,
              125 * fxScale,
              false,
            );
            spawnParticles(
              ft.targetX,
              ft.targetY,
              humanPalette.coreColor,
              10,
              95 * fxScale,
              false,
            );
            for (let i = 0; i < 8; i += 1) {
              particlesRef.current.push({
                x: ft.targetX + (Math.random() - 0.5) * 30 * fxScale,
                y: ft.targetY + (Math.random() - 0.5) * 16 * fxScale,
                vx: (Math.random() - 0.5) * 26 * fxScale,
                vy: (-48 - Math.random() * 55) * fxScale,
                radius: (4 + Math.random() * 5.2) * fxScale,
                color: i % 2 === 0 ? meta.color : humanPalette.swirlHighlight,
                life: 0.65 + Math.random() * 0.35,
                maxLife: 1.0,
                isSmoke: false,
              });
            }
            shockwavesRef.current.push({
              x: ft.targetX,
              y: ft.targetY,
              radius: 10 * fxScale,
              maxRadius: 64 * fxScale,
              color: meta.color,
              life: 0.36,
              maxLife: 0.36,
            });
          }
          if (!ft.skipPlopOnLand) {
            gameAudio.playPotionGulp();
          }
        }
      }
      flyingTokensRef.current = nextFlying;
    }

    if (landedBouncesRef.current.length > 0) {
      const nextBounces: LandedBounceAnim[] = [];
      for (const lb of landedBouncesRef.current) {
        lb.elapsed += dt;
        if (lb.elapsed < lb.duration) {
          nextBounces.push(lb);
        }
      }
      landedBouncesRef.current = nextBounces;
    }

    if (shockwavesRef.current.length > 0) {
      const nextRings: ShockwaveRing[] = [];
      for (const sw of shockwavesRef.current) {
        sw.life -= dt;
        if (sw.life > 0) {
          const p = 1 - sw.life / sw.maxLife;
          sw.radius =
            28 * fxScale +
            (sw.maxRadius - 28 * fxScale) * (1 - Math.pow(1 - p, 2));
          nextRings.push(sw);
        }
      }
      shockwavesRef.current = nextRings;
    }

    if (particlesRef.current.length > 0) {
      const nextParticles: CrucibleParticle[] = [];
      for (const p of particlesRef.current) {
        p.life -= dt;
        if (p.life > 0) {
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.vx *= 0.94;
          p.vy *= 0.94;
          nextParticles.push(p);
        }
      }
      particlesRef.current = nextParticles;
    }

    if (calloutsRef.current.length > 0) {
      const nextCallouts: FloatingCallout[] = [];
      for (const c of calloutsRef.current) {
        c.life -= dt;
        if (c.life > 0) {
          c.y -= 28 * fxScale * dt;
          nextCallouts.push(c);
        }
      }
      calloutsRef.current = nextCallouts;
    }

    // Interactive Canvas Clicks: Slot Inspect, Mess Puddle Squish, or Playful Cauldron Wobble!
    const input = inputRef.current;
    if (input.pointer.down && !lastPointerDownRef.current) {
      const px = input.pointer.x;
      const py = input.pointer.y;
      const coords = spiralCoordsRef.current;

      // 1) Check if clicked a boil-over mess splat on the table
      let hitMess: MessSplat | null = null;
      for (let i = messSplatsRef.current.length - 1; i >= 0; i -= 1) {
        const sp = messSplatsRef.current[i];
        if (Math.hypot(sp.x - px, sp.y - py) <= sp.radius * 1.05) {
          hitMess = sp;
          break;
        }
      }
      if (hitMess) {
        hitMess.fizzTimer = 0.7;
        spawnParticles(hitMess.x, hitMess.y, '#c084fc', 10, 85 * fxScale);
        spawnParticles(hitMess.x, hitMess.y, '#4ade80', 6, 70 * fxScale);
        gameAudio.playPotionGulp();
      } else {
        // 2) Check spiral track slot tap
        let nearestSlot: SlotCoord | null = null;
        let minDist = Math.max(16, 30 * potScale);
        for (const sc of coords) {
          const d = Math.hypot(sc.x - px, sc.y - py);
          if (d < minDist) {
            minDist = d;
            nearestSlot = sc;
          }
        }
        if (nearestSlot) {
          const reward = CRUCIBLE_TRACK[nearestSlot.slot];
          const tokenOnSlot = viewed?.drawnTokens.find(
            (tok) => tok.slot === nearestSlot!.slot,
          );
          const isScoringSpot =
            viewed && getScoringSpace(viewed) === nearestSlot.slot;
          const tokenText = tokenOnSlot
            ? ` · ${INGREDIENT_META[tokenOnSlot.family].name} (${tokenOnSlot.value})`
            : '';
          inspectedSlotRef.current = {
            slot: nearestSlot.slot,
            label: `Spot ${nearestSlot.slot}${isScoringSpot ? ' (Scoring)' : ''}: ${reward.coins}c · ${reward.vp}vp${
              reward.sparkle ? ' + Shard' : ''
            }${tokenText}`,
          };
          gameAudio.playHoverMicroTone();
        } else {
          inspectedSlotRef.current = null;
          // 3) Check cauldron wobble poke!
          if (Math.hypot(px - cx, py - cy) <= outerCopperRadius) {
            pokeWobbleTimerRef.current = 0.45;
            const activeColor =
              viewed?.potionColor ?? selectedPotionColorRef.current;
            const palette = resolvePotionPalette(activeColor);
            spawnParticles(px, py, palette.coreColor, 9, 95 * fxScale);
            gameAudio.playTone({
              type: 'sine',
              freq: 260 + Math.random() * 120,
              freqTo: 490,
              dur: 0.09,
              gain: 0.07,
            });
          }
        }
      }
    }
    lastPointerDownRef.current = input.pointer.down;
  };

  const draw = (ctx: CanvasRenderingContext2D) => {
    const {
      canvasW,
      canvasH,
      cx,
      cy,
      crucibleW,
      crucibleH,
      potRadius,
      outerCopperRadius,
      potScale,
    } = layoutRef.current;
    const fxScale = Math.max(0.5, potScale);
    const geom = spiralGeometryRef.current;
    const coords = geom.coords;

    prepareCanvas(ctx, canvasW, canvasH);
    ctx.clearRect(0, 0, canvasW, canvasH);

    const t = ambientTimeRef.current;
    const a11y = accessibilityRef.current;
    const isHighContrast = a11y.highContrast;
    const isReducedMotion = a11y.reducedMotion;
    const showCbBadges = a11y.colorblindBadges;
    const canvasTextScale =
      a11y.textSize === 'large'
        ? 1.2
        : a11y.textSize === 'medium'
        ? 1.1
        : 1.0;

    const activePlayer =
      participantsRef.current.find(
        (p) => p.id === peekingPlayerIdRef.current,
      ) ?? participantsRef.current[0];
    const isPeekingRival = Boolean(activePlayer) && !activePlayer!.isHuman;
    const forecast =
      forecastDeckRef.current[Math.max(0, gameStateRef.current.level - 1)] ??
      null;
    const sootLimit = getSootLimit(forecast);

    const spotScale =
      spotSizeModeRef.current === 'L'
        ? 1.15
        : spotSizeModeRef.current === 'S'
        ? 0.86
        : 1.02;

    ctx.save();

    if (!isReducedMotion) {
      if (shakeTimerRef.current > 0) {
        const mag = shakeTimerRef.current * 15 * fxScale;
        ctx.translate(
          (Math.random() - 0.5) * mag,
          (Math.random() - 0.5) * mag,
        );
      }
      if (boilWobbleTimerRef.current > 0) {
        const wb = Math.sin(t * 28) * 0.032 * boilWobbleTimerRef.current;
        ctx.translate(cx, cy);
        ctx.rotate(wb);
        ctx.translate(-cx, -cy);
      } else if (pokeWobbleTimerRef.current > 0) {
        const pwb = Math.sin(t * 32) * 0.028 * pokeWobbleTimerRef.current;
        ctx.translate(cx, cy);
        ctx.rotate(pwb);
        ctx.translate(-cx, -cy);
      } else if (
        activePlayer &&
        activePlayer.sootSum >= sootLimit - 2 &&
        !activePlayer.boiledOver
      ) {
        const intensity = activePlayer.sootSum >= sootLimit - 1 ? 0.014 : 0.008;
        const wb = Math.sin(t * 24) * intensity;
        ctx.translate(cx, cy);
        ctx.rotate(wb);
        ctx.translate(-cx, -cy);
      }
    }

    const crucibleX = cx - crucibleW / 2;
    const crucibleY = cy - crucibleH / 2;

    const activeColorId: string =
      activePlayer?.potionColor ?? selectedPotionColorRef.current;
    const palette = resolvePotionPalette(activeColorId);

    // 0. Persistent Accumulating Boil-Over Mess Splatters on Oak Table around Cauldron!
    for (const sp of messSplatsRef.current) {
      ctx.save();
      ctx.translate(sp.x, sp.y);
      ctx.rotate(sp.angle);
      const squish =
        sp.fizzTimer > 0
          ? 1 + 0.16 * Math.sin(sp.fizzTimer * 28)
          : 1;
      ctx.scale(squish, 2 - squish);

      ctx.globalAlpha = sp.kind === 'scorch' ? 0.52 : 0.68;
      ctx.fillStyle = sp.color;
      ctx.beginPath();
      const nLobes = sp.lobes.length;
      for (let k = 0; k <= nLobes; k += 1) {
        const ang = (k / nLobes) * Math.PI * 2;
        const r = sp.radius * sp.lobes[k % nLobes];
        const lx = Math.cos(ang) * r;
        const ly = Math.sin(ang) * r;
        if (k === 0) ctx.moveTo(lx, ly);
        else ctx.lineTo(lx, ly);
      }
      ctx.closePath();
      ctx.fill();

      if (sp.kind === 'puddle') {
        ctx.strokeStyle = 'rgba(255,255,255,0.28)';
        ctx.lineWidth = Math.max(1, 2 * potScale);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Warm tabletop cast shadow underneath the cauldron
    ctx.save();
    ctx.fillStyle = 'rgba(58, 36, 20, 0.32)';
    ctx.beginPath();
    ctx.arc(
      cx + 4 * potScale,
      cy + 8 * potScale,
      Math.max(0, outerCopperRadius),
      0,
      Math.PI * 2,
    );
    ctx.fill();
    ctx.restore();

    // 1. Hammered Copper & Cast-Iron Cauldron Pot + Dynamic Colored Potion Fill
    drawAsset(
      ctx,
      assets['emerald_crucible'],
      crucibleX,
      crucibleY,
      crucibleW,
      crucibleH,
      (fb) => {
        fb.fillStyle = '#292524';
        fb.beginPath();
        fb.arc(cx, cy, Math.max(0, outerCopperRadius), 0, Math.PI * 2);
        fb.fill();
        fb.strokeStyle = '#c26a2d';
        fb.lineWidth = Math.max(6, 24 * potScale);
        fb.stroke();
      },
    );

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, Math.max(0, potRadius), 0, Math.PI * 2);
    ctx.clip();

    const liqGrad = ctx.createRadialGradient(
      cx - potRadius * 0.14,
      cy - potRadius * 0.16,
      Math.max(4, 18 * potScale),
      cx,
      cy,
      Math.max(8, potRadius),
    );
    if (activePlayer?.boiledOver) {
      liqGrad.addColorStop(0, '#e879f9');
      liqGrad.addColorStop(0.55, '#9333ea');
      liqGrad.addColorStop(1, '#3b0764');
    } else {
      liqGrad.addColorStop(0, palette.coreColor);
      liqGrad.addColorStop(0.58, palette.midColor);
      liqGrad.addColorStop(1, palette.deepColor);
    }
    ctx.fillStyle = liqGrad;
    ctx.fillRect(cx - potRadius, cy - potRadius, potRadius * 2, potRadius * 2);

    ctx.save();
    ctx.translate(cx, cy);
    for (let w = 0; w < 3; w += 1) {
      ctx.save();
      ctx.rotate(t * (0.26 + w * 0.08) + (w * Math.PI * 2) / 3);
      ctx.strokeStyle = activePlayer?.boiledOver
        ? 'rgba(245, 208, 254, 0.25)'
        : palette.swirlHighlight;
      ctx.globalAlpha = 0.24 - w * 0.04;
      ctx.lineWidth = Math.max(2, (22 - w * 4) * potScale);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, potRadius * (0.34 + w * 0.22), 0.15, Math.PI * 0.85);
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();

    const glossGrad = ctx.createRadialGradient(
      cx - potRadius * 0.34,
      cy - potRadius * 0.36,
      Math.max(2, 6 * potScale),
      cx - potRadius * 0.34,
      cy - potRadius * 0.36,
      Math.max(6, potRadius * 0.55),
    );
    glossGrad.addColorStop(0, 'rgba(255, 255, 255, 0.24)');
    glossGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = glossGrad;
    ctx.fillRect(cx - potRadius, cy - potRadius, potRadius * 2, potRadius * 2);

    for (const b of bubblesRef.current) {
      const br = b.r * fxScale;
      ctx.save();
      ctx.globalAlpha = b.alpha;
      ctx.fillStyle = activePlayer?.boiledOver
        ? '#f0abfc'
        : palette.bubbleColors[b.hueIdx];
      ctx.beginPath();
      ctx.arc(b.x, b.y, Math.max(0, br), 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.82)';
      ctx.beginPath();
      ctx.arc(
        b.x - br * 0.3,
        b.y - br * 0.3,
        Math.max(0, br * 0.3),
        0,
        Math.PI * 2,
      );
      ctx.fill();
      ctx.restore();
    }

    const rimShade = ctx.createRadialGradient(
      cx,
      cy,
      potRadius * 0.78,
      cx,
      cy,
      Math.max(6, potRadius),
    );
    rimShade.addColorStop(0, 'rgba(0, 0, 0, 0)');
    rimShade.addColorStop(1, 'rgba(18, 10, 6, 0.52)');
    ctx.fillStyle = rimShade;
    ctx.fillRect(cx - potRadius, cy - potRadius, potRadius * 2, potRadius * 2);

    if (isDraggingOverCauldronRef.current) {
      const hoverPulse = 0.52 + 0.18 * Math.sin(t * 6.5);
      ctx.strokeStyle = `rgba(253, 224, 71, ${hoverPulse.toFixed(2)})`;
      ctx.lineWidth = Math.max(4, 16 * potScale);
      ctx.beginPath();
      ctx.arc(cx, cy, Math.max(0, potRadius - 5 * potScale), 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(52, 211, 153, 0.45)';
      ctx.lineWidth = Math.max(2, 8 * potScale);
      ctx.beginPath();
      ctx.arc(cx, cy, Math.max(0, potRadius - 14 * potScale), 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    // 2. Themed Apothecary Spiral Path: Glowing Swirling Potion-Stream & Antique Brass Filigree Ribbon (0 -> 33)
    const {curvePoints, slotCurveIndex} = geom;
    const ladleSlot = Math.min(
      coords.length - 1,
      activePlayer?.ladleOffset ?? 0,
    );
    const tailwindSlot = activePlayer
      ? Math.min(
          coords.length - 1,
          activePlayer.ladleOffset + activePlayer.tailwindOffset,
        )
      : 0;
    if (coords.length > 1 && curvePoints.length > 1) {
      ctx.save();
      const traceFullSpiral = () => {
        ctx.beginPath();
        ctx.moveTo(coords[0].x, coords[0].y);
        for (let i = 0; i < curvePoints.length; i += 4) {
          ctx.lineTo(curvePoints[i].x, curvePoints[i].y);
        }
        const lastPt = curvePoints[curvePoints.length - 1];
        ctx.lineTo(lastPt.x, lastPt.y);
      };

      // Soft swirling potion-stream aura under the brass filigree
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = activePlayer?.boiledOver
        ? 'rgba(217, 70, 239, 0.36)'
        : palette.glowRgba;
      ctx.lineWidth = Math.max(8, 25 * potScale);
      traceFullSpiral();
      ctx.stroke();

      // Deep sepia drop-shadow outline
      ctx.strokeStyle = isHighContrast
        ? 'rgba(20, 10, 4, 0.96)'
        : 'rgba(36, 18, 8, 0.88)';
      ctx.lineWidth = Math.max(5, 16.5 * potScale);
      traceFullSpiral();
      ctx.stroke();

      // Antique hammered-brass filigree ribbon
      ctx.strokeStyle = '#8C5E28';
      ctx.lineWidth = Math.max(3.5, 12.5 * potScale);
      traceFullSpiral();
      ctx.stroke();

      ctx.strokeStyle = '#D4A24C';
      ctx.lineWidth = Math.max(2.5, 8.5 * potScale);
      traceFullSpiral();
      ctx.stroke();

      // Subtle dashed aged-vellum filigree spine
      ctx.save();
      ctx.setLineDash([5 * potScale, 5 * potScale]);
      ctx.strokeStyle = 'rgba(250, 240, 215, 0.65)';
      ctx.lineWidth = Math.max(1.2, 2.2 * potScale);
      traceFullSpiral();
      ctx.stroke();
      ctx.restore();

      // Luminous current along brewed progress (0 -> cursorPos)
      const cursorSlot = activePlayer
        ? Math.min(coords.length - 1, activePlayer.cursorPos)
        : 0;
      if (cursorSlot > 0) {
        const endIdx = slotCurveIndex[cursorSlot] ?? 0;
        ctx.strokeStyle = activePlayer?.boiledOver
          ? '#E879F9'
          : '#FDE047';
        ctx.globalAlpha = 0.72;
        ctx.lineWidth = Math.max(2, 6 * potScale);
        ctx.beginPath();
        ctx.moveTo(coords[0].x, coords[0].y);
        for (let i = 0; i <= endIdx; i += 2) {
          ctx.lineTo(curvePoints[i].x, curvePoints[i].y);
        }
        const targetPt = curvePoints[endIdx];
        if (targetPt) ctx.lineTo(targetPt.x, targetPt.y);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }

      // Visible Glowing Dashed Golden-Teal Arc Trail linking Start Drop -> Tail-Wind
      if (
        activePlayer &&
        activePlayer.tailwindOffset > 0 &&
        tailwindSlot > ladleSlot
      ) {
        const startIdx = slotCurveIndex[ladleSlot] ?? 0;
        const endIdx = slotCurveIndex[tailwindSlot] ?? startIdx;
        const traceTailwindArc = () => {
          ctx.beginPath();
          if (ladleSlot === 0) {
            ctx.moveTo(coords[0].x, coords[0].y);
            ctx.lineTo(curvePoints[0].x, curvePoints[0].y);
          } else {
            const sp = curvePoints[startIdx];
            ctx.moveTo(sp.x, sp.y);
          }
          for (let i = startIdx; i <= endIdx; i += 2) {
            ctx.lineTo(curvePoints[i].x, curvePoints[i].y);
          }
          const ep = curvePoints[endIdx];
          if (ep) ctx.lineTo(ep.x, ep.y);
        };

        ctx.save();
        ctx.strokeStyle = 'rgba(14, 165, 233, 0.55)';
        ctx.lineWidth = Math.max(5, 14 * potScale);
        traceTailwindArc();
        ctx.stroke();

        ctx.setLineDash([7 * potScale, 5 * potScale]);
        if (!isReducedMotion) {
          ctx.lineDashOffset = -t * 24 * potScale;
        }
        ctx.strokeStyle = '#38BDF8';
        ctx.lineWidth = Math.max(2.5, 5.5 * potScale);
        traceTailwindArc();
        ctx.stroke();

        ctx.setLineDash([3 * potScale, 9 * potScale]);
        if (!isReducedMotion) {
          ctx.lineDashOffset = -t * 24 * potScale;
        }
        ctx.strokeStyle = '#FEF08A';
        ctx.lineWidth = Math.max(1.5, 2.8 * potScale);
        traceTailwindArc();
        ctx.stroke();
        ctx.restore();
      }

      ctx.restore();
    }

    // 3..5. Spiral Spot Medallions (0..33), Ladle/Tail-Wind, and Placed Tokens
    // Hovered spot (and its placed token) renders LAST at ~1.5x scale with a crisp soft lift shadow!
    const cursorSlot = activePlayer?.cursorPos ?? 0;
    const scoringSlot = activePlayer ? getScoringSpace(activePlayer) : 1;
    const shardAspect = getConfig('assetAetherShardAspectRatio') as number;
    const hoveredIdx = hoveredSpotIndexRef.current;
    const hoverScales = spotHoverScalesRef.current;

    const flyingUids = new Set(
      !isPeekingRival ? flyingTokensRef.current.map((f) => f.uid) : [],
    );
    const bounceMap = new Map<string, number>();
    for (const lb of landedBouncesRef.current) {
      const p = Math.min(1, lb.elapsed / Math.max(0.01, lb.duration));
      const scale = 1 + 0.42 * Math.sin(p * Math.PI * 2.2) * (1 - p);
      bounceMap.set(lb.uid, scale);
    }

    const drawSpotMedallion = (
      i: number,
      hScale: number,
      isTopHovered: boolean,
    ) => {
      const sc = coords[i];
      const reward = CRUCIBLE_TRACK[i];
      if (!sc || !reward) return;
      const effScale = potScale * spotScale * hScale;
      const strokeScale = Math.max(0.55, potScale);
      const isReached = i <= cursorSlot;
      const isScoringSpot = i === scoringSlot;
      const isCurrent = i === cursorSlot;
      const isHub = i === 0;
      const isGrandLadle = i === maxSlot;
      const baseR = isHub
        ? 24.5
        : isGrandLadle
        ? 24.5
        : isScoringSpot
        ? 23.5
        : reward.sparkle
        ? 21.5
        : 20;
      const r = baseR * effScale;
      const liftProgress = Math.max(0, Math.min(1, (hScale - 1) / 0.5));

      ctx.save();

      if (isScoringSpot || isCurrent) {
        const glowR =
          r + ((isScoringSpot ? 10 : 7) + Math.sin(t * 5.2) * 3) * potScale;
        const halo = ctx.createRadialGradient(
          sc.x,
          sc.y,
          r * 0.7,
          sc.x,
          sc.y,
          Math.max(1, glowR),
        );
        halo.addColorStop(
          0,
          activePlayer?.boiledOver
            ? 'rgba(217, 70, 239, 0.82)'
            : isScoringSpot
            ? 'rgba(250, 204, 21, 0.92)'
            : 'rgba(52, 211, 153, 0.55)',
        );
        halo.addColorStop(1, 'rgba(250, 204, 21, 0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(sc.x, sc.y, Math.max(0, glowR), 0, Math.PI * 2);
        ctx.fill();
      }

      if (liftProgress > 0.04) {
        ctx.save();
        ctx.shadowColor = `rgba(18, 10, 4, ${(0.52 * liftProgress).toFixed(2)})`;
        ctx.shadowBlur = 18 * potScale * liftProgress;
        ctx.shadowOffsetX = 0;
        ctx.shadowOffsetY = 7 * potScale * liftProgress;
        ctx.fillStyle = 'rgba(20, 12, 8, 0.36)';
        ctx.beginPath();
        ctx.arc(sc.x, sc.y, Math.max(0, r), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else {
        ctx.fillStyle = 'rgba(20, 12, 8, 0.36)';
        ctx.beginPath();
        ctx.arc(
          sc.x + 1.5 * potScale,
          sc.y + 2.5 * potScale,
          Math.max(0, r),
          0,
          Math.PI * 2,
        );
        ctx.fill();
      }

      // 1. Antique Hammered-Brass Outer Bezel
      const brassGrad = ctx.createLinearGradient(
        sc.x - r,
        sc.y - r,
        sc.x + r,
        sc.y + r,
      );
      if (isGrandLadle) {
        brassGrad.addColorStop(0, '#FEF08A');
        brassGrad.addColorStop(0.5, '#D4A24C');
        brassGrad.addColorStop(1, '#7C5320');
      } else {
        brassGrad.addColorStop(0, '#D4A24C');
        brassGrad.addColorStop(0.5, '#B4843E');
        brassGrad.addColorStop(1, '#7C5320');
      }
      ctx.fillStyle = brassGrad;
      ctx.strokeStyle = isTopHovered
        ? '#FEF08A'
        : isHighContrast
        ? '#140A04'
        : '#2F1B0C';
      ctx.lineWidth = (isTopHovered ? 3.8 : isHighContrast ? 3.1 : 2.3) * strokeScale;
      ctx.beginPath();
      ctx.arc(sc.x, sc.y, Math.max(0, r), 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // 2. Inner Aged-Parchment Vellum Disc
      const innerR = Math.max(2, r * 0.82);
      const vellumGrad = ctx.createRadialGradient(
        sc.x - innerR * 0.25,
        sc.y - innerR * 0.25,
        Math.max(1, innerR * 0.1),
        sc.x,
        sc.y,
        innerR,
      );
      if (isScoringSpot) {
        vellumGrad.addColorStop(0, activePlayer?.boiledOver ? '#FAE8FF' : '#FEF9C3');
        vellumGrad.addColorStop(1, activePlayer?.boiledOver ? '#F3E8FF' : '#FDE047');
      } else if (isGrandLadle) {
        vellumGrad.addColorStop(0, '#FFFBEB');
        vellumGrad.addColorStop(1, '#F5D77F');
      } else if (isReached) {
        vellumGrad.addColorStop(0, '#F0FDF4');
        vellumGrad.addColorStop(1, '#BBF7D0');
      } else if (reward.sparkle) {
        vellumGrad.addColorStop(0, '#FAF0D7');
        vellumGrad.addColorStop(1, '#F3E0C6');
      } else {
        vellumGrad.addColorStop(0, '#FAF0D7');
        vellumGrad.addColorStop(1, '#EED8AE');
      }
      ctx.fillStyle = vellumGrad;
      ctx.strokeStyle = isGrandLadle
        ? '#A32020'
        : isScoringSpot
        ? '#D97706'
        : isReached
        ? '#166534'
        : isHighContrast
        ? '#140A04'
        : '#5C3B1E';
      ctx.lineWidth = Math.max(0.9, (isGrandLadle ? 2 : 1.3) * strokeScale);
      ctx.beginPath();
      ctx.arc(sc.x, sc.y, innerR, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Subtle warm gold Coin strip across upper vellum
      const coinStripW = innerR * 1.44;
      const coinStripH = 9.5 * effScale;
      ctx.fillStyle = isScoringSpot ? '#FDE047' : 'rgba(212, 162, 76, 0.34)';
      drawRoundedRectPath(
        ctx,
        sc.x - coinStripW / 2,
        sc.y - 9.2 * effScale,
        coinStripW,
        coinStripH,
        3.5 * effScale,
      );
      ctx.fill();

      // Ornate Gold-Crested Finale Medallion on Spot 33 ("Grand Vial")
      if (isGrandLadle) {
        ctx.save();
        const cw = 20 * effScale;
        const ch = 10.5 * effScale;
        const cyTop = sc.y - r - 2 * effScale;
        ctx.fillStyle = '#F5D77F';
        ctx.strokeStyle = '#2F1B0C';
        ctx.lineWidth = Math.max(1, 1.8 * strokeScale);
        ctx.beginPath();
        ctx.moveTo(sc.x - cw / 2, cyTop + ch);
        ctx.lineTo(sc.x - cw * 0.56, cyTop + ch * 0.15);
        ctx.lineTo(sc.x - cw * 0.2, cyTop + ch * 0.55);
        ctx.lineTo(sc.x, cyTop);
        ctx.lineTo(sc.x + cw * 0.2, cyTop + ch * 0.55);
        ctx.lineTo(sc.x + cw * 0.56, cyTop + ch * 0.15);
        ctx.lineTo(sc.x + cw / 2, cyTop + ch);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Crimson crest jewel
        ctx.fillStyle = '#A32020';
        ctx.beginPath();
        ctx.arc(sc.x, cyTop + ch * 0.65, Math.max(1, 2.2 * effScale), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Primary Coin Number in dark sepia ink
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const coinFontPx = Math.max(
        6,
        Math.round((isHub || isCurrent || isGrandLadle ? 14.5 : 13.2) * effScale * Math.min(1.12, canvasTextScale)),
      );
      ctx.font = `900 ${coinFontPx}px "Fraunces", Georgia, serif`;
      if (isHighContrast) {
        ctx.strokeStyle = '#FFFDF5';
        ctx.lineWidth = Math.max(1.5, 2.8 * strokeScale);
        ctx.strokeText(String(reward.coins), sc.x, sc.y - 4.6 * effScale);
      }
      ctx.fillStyle = isHighContrast ? '#140A04' : '#2F1B0C';
      ctx.fillText(String(reward.coins), sc.x, sc.y - 4.6 * effScale);

      // Crisp Dark-Sepia & Gold VP Shield beneath Coin Number
      const tagW = 23 * effScale;
      const tagH = 12 * effScale;
      const tagX = sc.x - tagW / 2;
      const tagY = sc.y + 2.8 * effScale;
      ctx.fillStyle = isHighContrast ? '#140A04' : isCurrent ? '#5A361C' : '#2F1B0C';
      ctx.strokeStyle = '#D4A24C';
      ctx.lineWidth = Math.max(0.8, 1.4 * strokeScale * Math.min(1.35, hScale));
      drawRoundedRectPath(ctx, tagX, tagY, tagW, tagH, 4.5 * effScale);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#FEF08A';
      ctx.font = `800 ${Math.max(5, Math.round(9.5 * effScale * Math.min(1.12, canvasTextScale)))}px "Crimson Pro", Georgia, serif`;
      ctx.fillText(`${reward.vp}v`, sc.x, tagY + tagH / 2 + 0.5 * effScale);

      // Glowing Crimson-Magenta Aether Shard Crystal Gem Indicator on Sparkle Spots
      if (reward.sparkle) {
        const shH = 19 * effScale;
        const shW = shH * shardAspect;
        const gemCx = sc.x + r * 0.72;
        const gemCy = sc.y - r * 0.72;
        const shardGlow = ctx.createRadialGradient(
          gemCx,
          gemCy,
          1,
          gemCx,
          gemCy,
          Math.max(2, 13 * effScale),
        );
        shardGlow.addColorStop(0, 'rgba(225, 29, 72, 0.52)');
        shardGlow.addColorStop(1, 'rgba(225, 29, 72, 0)');
        ctx.fillStyle = shardGlow;
        ctx.beginPath();
        ctx.arc(gemCx, gemCy, Math.max(0, 13 * effScale), 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#FAF0D7';
        ctx.strokeStyle = isHighContrast ? '#140A04' : '#2F1B0C';
        ctx.lineWidth = Math.max(0.8, 1.5 * strokeScale * Math.min(1.35, hScale));
        ctx.beginPath();
        ctx.arc(gemCx, gemCy, Math.max(0, 8.8 * effScale), 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        drawAsset(
          ctx,
          assets['aether_shard'],
          gemCx - shW / 2,
          gemCy - shH / 2,
          shW,
          shH,
          (fb) => {
            fb.fillStyle = '#e11d48';
            fb.beginPath();
            fb.moveTo(gemCx, gemCy - 6 * effScale);
            fb.lineTo(gemCx + 5 * effScale, gemCy);
            fb.lineTo(gemCx, gemCy + 6 * effScale);
            fb.lineTo(gemCx - 5 * effScale, gemCy);
            fb.closePath();
            fb.fill();
          },
        );
      }

      // Spot number badge on hovered spot for effortless inspection
      if (hScale > 1.08) {
        const uiScale = Math.max(0.68, potScale) * Math.min(1.15, canvasTextScale);
        const spotLabel = isGrandLadle ? 'Spot 33 · Grand Vial' : `Spot ${i}`;
        ctx.font = `900 ${Math.round(10 * uiScale)}px "Crimson Pro", Georgia, serif`;
        const pillW = Math.max(28, ctx.measureText(spotLabel).width + 12 * uiScale);
        const pillH = 16 * uiScale;
        const pillX = sc.x - pillW / 2;
        const pillY = sc.y - r - pillH - (isGrandLadle ? 12 * effScale : 4 * uiScale);
        ctx.fillStyle = '#2F1B0C';
        ctx.strokeStyle = '#D4A24C';
        ctx.lineWidth = Math.max(1, 1.5 * uiScale);
        drawRoundedRectPath(ctx, pillX, pillY, pillW, pillH, 6 * uiScale);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#F8EDD4';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(spotLabel, pillX + pillW / 2, pillY + pillH / 2 + 0.5);
      }

      ctx.restore();
    };

    const drawPlacedToken = (
      dtToken: CauldronPlayerState['drawnTokens'][number],
      hScale: number,
      isTopHovered: boolean,
    ) => {
      if (!activePlayer) return;
      const sc = coords[Math.min(coords.length - 1, dtToken.slot)];
      if (!sc) return;
      const meta = INGREDIENT_META[dtToken.family];
      const aspect = getConfig(TOKEN_ASPECT_KEY[dtToken.family]) as number;
      const bounceScale = bounceMap.get(dtToken.uid) ?? 1;
      const effScale = potScale * spotScale * hScale;
      const strokeScale = Math.max(0.55, potScale);
      const discR = 20.5 * effScale * bounceScale;
      const maxSpan = discR * 1.74;
      const tw = aspect >= 1 ? maxSpan : maxSpan * aspect;
      const th = aspect >= 1 ? maxSpan / aspect : maxSpan;
      const isOnCursor = dtToken.slot === cursorSlot;
      const liftProgress = Math.max(0, Math.min(1, (hScale - 1) / 0.5));

      ctx.save();
      if (isOnCursor) {
        const ringR = discR + (5.5 + Math.sin(t * 5.2) * 2) * potScale;
        ctx.strokeStyle = activePlayer.boiledOver ? '#e879f9' : '#fef08a';
        ctx.lineWidth = Math.max(2, 4 * strokeScale);
        ctx.beginPath();
        ctx.arc(sc.x, sc.y, Math.max(0, ringR), 0, Math.PI * 2);
        ctx.stroke();
      }

      if (liftProgress > 0.04) {
        ctx.save();
        ctx.shadowColor = `rgba(18, 10, 4, ${(0.58 * liftProgress).toFixed(2)})`;
        ctx.shadowBlur = 20 * potScale * liftProgress;
        ctx.shadowOffsetX = 0;
        ctx.shadowOffsetY = 8 * potScale * liftProgress;
        ctx.fillStyle = 'rgba(42, 24, 16, 0.44)';
        ctx.beginPath();
        ctx.arc(sc.x, sc.y, Math.max(0, discR), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else {
        ctx.fillStyle = 'rgba(42, 24, 16, 0.44)';
        ctx.beginPath();
        ctx.arc(
          sc.x + 2 * potScale,
          sc.y + 3.5 * potScale,
          Math.max(0, discR),
          0,
          Math.PI * 2,
        );
        ctx.fill();
      }

      ctx.save();
      ctx.beginPath();
      ctx.arc(sc.x, sc.y, Math.max(0, discR), 0, Math.PI * 2);
      ctx.clip();
      const baseGrad = ctx.createRadialGradient(
        sc.x - discR * 0.3,
        sc.y - discR * 0.3,
        Math.max(1, discR * 0.12),
        sc.x,
        sc.y,
        Math.max(2, discR),
      );
      baseGrad.addColorStop(0, 'rgba(255, 248, 228, 0.92)');
      baseGrad.addColorStop(0.48, meta.color);
      baseGrad.addColorStop(1, meta.awningTrim);
      ctx.fillStyle = baseGrad;
      ctx.fillRect(sc.x - discR, sc.y - discR, discR * 2, discR * 2);

      ctx.strokeStyle = 'rgba(255, 253, 245, 0.55)';
      ctx.lineWidth = Math.max(0.8, 1.3 * strokeScale);
      ctx.beginPath();
      ctx.arc(sc.x, sc.y, Math.max(0, discR - 2.2 * strokeScale), 0, Math.PI * 2);
      ctx.stroke();

      drawAsset(
        ctx,
        assets[meta.assetKey],
        sc.x - tw / 2,
        sc.y - th / 2,
        tw,
        th,
        (fb) => {
          if (dtToken.family === 'volatile_soot') {
            const sr = Math.max(2, discR * 0.72);
            fb.fillStyle = '#EAE2CF';
            fb.strokeStyle = '#5C3B1E';
            fb.lineWidth = Math.max(1, 1.5 * strokeScale);
            fb.beginPath();
            fb.moveTo(sc.x - sr * 0.78, sc.y - sr * 0.25);
            fb.lineTo(sc.x - sr * 0.22, sc.y - sr * 0.88);
            fb.lineTo(sc.x + sr * 0.65, sc.y - sr * 0.62);
            fb.lineTo(sc.x + sr * 0.85, sc.y + sr * 0.18);
            fb.lineTo(sc.x + sr * 0.32, sc.y + sr * 0.84);
            fb.lineTo(sc.x - sr * 0.68, sc.y + sr * 0.62);
            fb.closePath();
            fb.fill();
            fb.stroke();
            fb.strokeStyle = '#F97316';
            fb.lineWidth = Math.max(1, 1.6 * strokeScale);
            fb.beginPath();
            fb.moveTo(sc.x - sr * 0.4, sc.y - sr * 0.2);
            fb.lineTo(sc.x + sr * 0.05, sc.y + sr * 0.08);
            fb.lineTo(sc.x + sr * 0.45, sc.y - sr * 0.28);
            fb.moveTo(sc.x + sr * 0.05, sc.y + sr * 0.08);
            fb.lineTo(sc.x - sr * 0.12, sc.y + sr * 0.52);
            fb.stroke();
          } else {
            fb.fillStyle = meta.color;
            fb.beginPath();
            fb.arc(sc.x, sc.y, Math.max(0, discR), 0, Math.PI * 2);
            fb.fill();
          }
        },
      );
      ctx.restore();

      ctx.strokeStyle = isTopHovered
        ? '#FDE047'
        : isHighContrast
        ? '#140A04'
        : '#2A1810';
      ctx.lineWidth = (isTopHovered ? 3.2 : isHighContrast ? 2.8 : 2.2) * strokeScale;
      ctx.beginPath();
      ctx.arc(sc.x, sc.y, Math.max(0, discR), 0, Math.PI * 2);
      ctx.stroke();

      if (showCbBadges) {
        const cbX = sc.x - discR * 0.68;
        const cbY = sc.y - discR * 0.68;
        ctx.fillStyle = '#2F1B0C';
        ctx.strokeStyle = '#FAF0D7';
        ctx.lineWidth = Math.max(1, 1.8 * strokeScale * Math.min(1.3, hScale));
        ctx.beginPath();
        ctx.arc(cbX, cbY, Math.max(0, 8.8 * effScale), 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#F8EDD4';
        ctx.font = `900 ${Math.max(5.5, Math.round(10 * effScale))}px "Fraunces", Georgia, serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(meta.colorblindBadge, cbX, cbY + 0.5);
      }

      const badgeX = sc.x + discR * 0.68;
      const badgeY = sc.y + discR * 0.68;
      ctx.fillStyle = dtToken.value >= 4 ? '#FEF08A' : '#FBF3E0';
      ctx.strokeStyle = isHighContrast ? '#140A04' : '#2A1810';
      ctx.lineWidth = Math.max(1, 2.2 * strokeScale * Math.min(1.3, hScale));
      ctx.beginPath();
      ctx.arc(badgeX, badgeY, Math.max(0, 9.5 * effScale), 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = isHighContrast ? '#140A04' : '#2A1810';
      ctx.font = `900 ${Math.max(6, Math.round(11.5 * effScale))}px "Fraunces", Georgia, serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(dtToken.value), badgeX, badgeY + 0.5);
      ctx.restore();
    };

    const elevatedIndices: number[] = [];
    for (let i = 0; i < coords.length; i += 1) {
      const hScale = hoverScales[i] ?? 1;
      if (hScale > 1.015 || i === hoveredIdx) {
        elevatedIndices.push(i);
      } else {
        drawSpotMedallion(i, hScale, false);
      }
    }

    // 5a. Non-elevated Drawn Tokens along Spiral Track
    const elevatedSet = new Set(elevatedIndices);
    if (activePlayer) {
      for (const dtToken of activePlayer.drawnTokens) {
        if (flyingUids.has(dtToken.uid)) continue;
        const clampedSlot = Math.min(coords.length - 1, dtToken.slot);
        if (elevatedSet.has(clampedSlot)) continue;
        drawPlacedToken(dtToken, 1, false);
      }
    }

    // 5a-bis. Crystal-Clear Start Drop Pin & Tail-Wind Winged Stone Markers (drawn above chips so never buried!)
    const hoveredMarker = hoveredMarkerRef.current;
    if (activePlayer && coords[ladleSlot]) {
      const lc = coords[ladleSlot];
      const sdPos = getStartDropPinPos(lc, potScale);
      const ms = sdPos.scale * (hoveredMarker === 'start_drop' ? 1.18 : 1);
      const px = sdPos.x;
      const py = sdPos.y;

      ctx.save();
      // Soft golden glow halo
      const sdHalo = ctx.createRadialGradient(
        px,
        py,
        2 * ms,
        px,
        py,
        Math.max(4, 22 * ms),
      );
      sdHalo.addColorStop(0, 'rgba(253, 224, 71, 0.78)');
      sdHalo.addColorStop(0.55, 'rgba(245, 158, 11, 0.35)');
      sdHalo.addColorStop(1, 'rgba(245, 158, 11, 0)');
      ctx.fillStyle = sdHalo;
      ctx.beginPath();
      ctx.arc(px, py, Math.max(0, 22 * ms), 0, Math.PI * 2);
      ctx.fill();

      // Pointer stem connecting pin to spot center
      ctx.strokeStyle = '#2F1B0C';
      ctx.lineWidth = Math.max(1.5, 2.5 * ms);
      ctx.beginPath();
      ctx.moveTo(px + 4 * ms, py + 7 * ms);
      ctx.lineTo(lc.x - 5 * ms, lc.y - 5 * ms);
      ctx.stroke();

      // Burnished-gold teardrop / droplet pin body
      const dropGrad = ctx.createRadialGradient(
        px - 3 * ms,
        py - 5 * ms,
        1 * ms,
        px,
        py,
        Math.max(3, 15 * ms),
      );
      dropGrad.addColorStop(0, '#FFFBEB');
      dropGrad.addColorStop(0.38, '#FACC15');
      dropGrad.addColorStop(0.78, '#D97706');
      dropGrad.addColorStop(1, '#78350F');

      ctx.fillStyle = dropGrad;
      ctx.strokeStyle = isHighContrast ? '#140A04' : '#2F1B0C';
      ctx.lineWidth = Math.max(1.6, 2.6 * ms);
      ctx.beginPath();
      ctx.moveTo(px, py - 15 * ms);
      ctx.bezierCurveTo(
        px + 13 * ms,
        py - 2 * ms,
        px + 12 * ms,
        py + 12 * ms,
        px,
        py + 12 * ms,
      );
      ctx.bezierCurveTo(
        px - 12 * ms,
        py + 12 * ms,
        px - 13 * ms,
        py - 2 * ms,
        px,
        py - 15 * ms,
      );
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Specular shine crescent
      ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
      ctx.beginPath();
      ctx.ellipse(
        px - 3.6 * ms,
        py - 2 * ms,
        Math.max(0.5, 2.2 * ms),
        Math.max(0.5, 4.6 * ms),
        -0.35,
        0,
        Math.PI * 2,
      );
      ctx.fill();

      // Crisp "START" micro-label pill underneath
      const lblW = Math.max(34, 38 * ms);
      const lblH = Math.max(11, 13 * ms);
      const lblX = px - lblW / 2;
      const lblY = py + 11 * ms;
      ctx.fillStyle = '#2F1B0C';
      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = Math.max(1, 1.5 * ms);
      drawRoundedRectPath(ctx, lblX, lblY, lblW, lblH, 5 * ms);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FEF08A';
      ctx.font = `900 ${Math.max(7, Math.round(8.5 * ms))}px "Crimson Pro", Georgia, serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('START', px, lblY + lblH / 2 + 0.5);
      ctx.restore();
    }

    if (
      activePlayer &&
      activePlayer.tailwindOffset > 0 &&
      coords[tailwindSlot]
    ) {
      const tc = coords[tailwindSlot];
      const twPos = getTailWindStonePos(tc, potScale);
      const ms = twPos.scale * (hoveredMarker === 'tailwind' ? 1.18 : 1);
      const px = twPos.x;
      const py = twPos.y;

      ctx.save();
      // Glowing azure-teal halo
      const twHalo = ctx.createRadialGradient(
        px,
        py,
        2 * ms,
        px,
        py,
        Math.max(4, 24 * ms),
      );
      twHalo.addColorStop(0, 'rgba(56, 189, 248, 0.85)');
      twHalo.addColorStop(0.55, 'rgba(14, 165, 233, 0.35)');
      twHalo.addColorStop(1, 'rgba(14, 165, 233, 0)');
      ctx.fillStyle = twHalo;
      ctx.beginPath();
      ctx.arc(px, py, Math.max(0, 24 * ms), 0, Math.PI * 2);
      ctx.fill();

      // Pointer line down to target spot
      ctx.strokeStyle = '#2F1B0C';
      ctx.lineWidth = Math.max(1.5, 2.3 * ms);
      ctx.beginPath();
      ctx.moveTo(px - 4 * ms, py + 7 * ms);
      ctx.lineTo(tc.x + 5 * ms, tc.y - 5 * ms);
      ctx.stroke();

      // Symmetric stylized feather-wings behind the azure-teal stone
      ctx.fillStyle = '#E0F2FE';
      ctx.strokeStyle = isHighContrast ? '#140A04' : '#2F1B0C';
      ctx.lineWidth = Math.max(1.2, 2 * ms);
      // Left wing
      ctx.beginPath();
      ctx.moveTo(px - 6 * ms, py + 2 * ms);
      ctx.quadraticCurveTo(px - 20 * ms, py - 12 * ms, px - 17 * ms, py - 1 * ms);
      ctx.quadraticCurveTo(px - 19 * ms, py + 5 * ms, px - 7 * ms, py + 7 * ms);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Right wing
      ctx.beginPath();
      ctx.moveTo(px + 6 * ms, py + 2 * ms);
      ctx.quadraticCurveTo(px + 20 * ms, py - 12 * ms, px + 17 * ms, py - 1 * ms);
      ctx.quadraticCurveTo(px + 19 * ms, py + 5 * ms, px + 7 * ms, py + 7 * ms);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Faceted azure-teal Tail-Wind stone
      const stoneGrad = ctx.createRadialGradient(
        px - 3 * ms,
        py - 4 * ms,
        1 * ms,
        px,
        py,
        Math.max(3, 12 * ms),
      );
      stoneGrad.addColorStop(0, '#E0F2FE');
      stoneGrad.addColorStop(0.45, '#0EA5E9');
      stoneGrad.addColorStop(1, '#0369A1');
      ctx.fillStyle = stoneGrad;
      ctx.strokeStyle = isHighContrast ? '#140A04' : '#2F1B0C';
      ctx.lineWidth = Math.max(1.5, 2.4 * ms);
      ctx.beginPath();
      ctx.moveTo(px, py - 12 * ms);
      ctx.lineTo(px + 10.5 * ms, py);
      ctx.lineTo(px, py + 12 * ms);
      ctx.lineTo(px - 10.5 * ms, py);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Crisp "+N" catch-up badge
      const twText = `+${activePlayer.tailwindOffset}`;
      const badgeW = Math.max(24, (twText.length * 7.5 + 10) * ms);
      const badgeH = Math.max(12, 14 * ms);
      const badgeX = px - badgeW / 2;
      const badgeY = py + 10 * ms;
      ctx.fillStyle = '#0369A1';
      ctx.strokeStyle = '#F8EDD4';
      ctx.lineWidth = Math.max(1.2, 1.8 * ms);
      drawRoundedRectPath(ctx, badgeX, badgeY, badgeW, badgeH, 6 * ms);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFFDF5';
      ctx.font = `900 ${Math.max(7.5, Math.round(9.5 * ms))}px "Fraunces", Georgia, serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(twText, px, badgeY + badgeH / 2 + 0.5);
      ctx.restore();
    }

    // 5b. Elevated / Hovered Spot(s) & Placed Token(s) drawn LAST (highest z-order on cauldron)
    elevatedIndices.sort((a, b) => {
      if (a === hoveredIdx) return 1;
      if (b === hoveredIdx) return -1;
      return (hoverScales[a] ?? 1) - (hoverScales[b] ?? 1);
    });

    for (const idx of elevatedIndices) {
      const hScale = hoverScales[idx] ?? 1;
      const isTopHovered = idx === hoveredIdx;
      drawSpotMedallion(idx, hScale, isTopHovered);

      const tokensHere = activePlayer
        ? activePlayer.drawnTokens.filter(
            (tok) =>
              !flyingUids.has(tok.uid) &&
              Math.min(coords.length - 1, tok.slot) === idx,
          )
        : [];
      for (const tok of tokensHere) {
        drawPlacedToken(tok, hScale, isTopHovered);
      }

      // When hovering an occupied spot, show a crisp compact inspection ribbon with Spot, Coins, VP & Shard
      if (isTopHovered && tokensHere.length > 0 && hScale > 1.1) {
        const sc = coords[idx];
        const reward = CRUCIBLE_TRACK[idx];
        const lastTok = tokensHere[tokensHere.length - 1];
        const tokMeta = INGREDIENT_META[lastTok.family];
        if (sc && reward) {
          const tipScale = Math.max(0.75, potScale) * Math.min(1.15, canvasTextScale);
          ctx.save();
          const infoText = `Spot ${idx} · ${reward.coins}c · ${reward.vp}v · ${tokMeta.name} (${lastTok.value})`;
          ctx.font = `800 ${Math.round(11.5 * tipScale)}px "Crimson Pro", Georgia, serif`;
          const textW = ctx.measureText(infoText).width;
          const extraShardW = reward.sparkle ? 18 * tipScale : 0;
          const boxW = textW + 20 * tipScale + extraShardW;
          const boxH = 22 * tipScale;
          const bx = Math.max(
            8,
            Math.min(canvasW - boxW - 8, sc.x - boxW / 2),
          );
          const offsetPx = 38 * potScale * spotScale * hScale;
          const by =
            sc.y - offsetPx > 14
              ? sc.y - offsetPx - boxH / 2
              : sc.y + offsetPx - boxH / 2;

          ctx.shadowColor = 'rgba(20, 10, 4, 0.45)';
          ctx.shadowBlur = 10;
          ctx.shadowOffsetY = 3;
          ctx.fillStyle = '#F8EDD4';
          ctx.strokeStyle = '#2F1B0C';
          ctx.lineWidth = 2;
          drawRoundedRectPath(ctx, bx, by, boxW, boxH, 8 * tipScale);
          ctx.fill();
          ctx.shadowColor = 'transparent';
          ctx.stroke();

          ctx.fillStyle = '#2F1B0C';
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText(infoText, bx + 10 * tipScale, by + boxH / 2 + 0.5);

          if (reward.sparkle) {
            const shH = 14 * tipScale;
            const shW = shH * shardAspect;
            const sx = bx + 10 * tipScale + textW + 4 * tipScale;
            const sy = by + (boxH - shH) / 2;
            drawAsset(
              ctx,
              assets['aether_shard'],
              sx,
              sy,
              shW,
              shH,
              (fb) => {
                fb.fillStyle = '#e11d48';
                fb.beginPath();
                fb.arc(sx + shW / 2, sy + shH / 2, 4.5, 0, Math.PI * 2);
                fb.fill();
              },
            );
          }
          ctx.restore();
        }
      }
    }

    // 6. Flying Chip Arcs from Bottom-Right Velvet Pouch
    if (!isPeekingRival) {
      for (const ft of flyingTokensRef.current) {
        const p = Math.min(1, ft.elapsed / Math.max(0.01, ft.duration));
        const ease = 1 - Math.pow(1 - p, 3);
        const arcLift = Math.sin(p * Math.PI) * 120 * fxScale;
        const x = ft.startX + (ft.targetX - ft.startX) * ease;
        const y = ft.startY + (ft.targetY - ft.startY) * ease - arcLift;
        const scale = (1.4 - 0.32 * ease) * Math.max(0.6, potScale);
        const meta = INGREDIENT_META[ft.family];
        const aspect = getConfig(TOKEN_ASPECT_KEY[ft.family]) as number;
        const discR = 23 * scale;
        const maxSpan = discR * 1.74;
        const tw = aspect >= 1 ? maxSpan : maxSpan * aspect;
        const th = aspect >= 1 ? maxSpan / aspect : maxSpan;

        ctx.save();
        ctx.fillStyle = 'rgba(42, 24, 16, 0.36)';
        ctx.beginPath();
        ctx.arc(x + 3 * fxScale, y + 6 * fxScale, Math.max(0, discR), 0, Math.PI * 2);
        ctx.fill();

        ctx.save();
        ctx.beginPath();
        ctx.arc(x, y, Math.max(0, discR), 0, Math.PI * 2);
        ctx.clip();
        const flyBaseGrad = ctx.createRadialGradient(
          x - discR * 0.3,
          y - discR * 0.3,
          Math.max(1, discR * 0.12),
          x,
          y,
          Math.max(2, discR),
        );
        flyBaseGrad.addColorStop(0, 'rgba(255, 248, 228, 0.92)');
        flyBaseGrad.addColorStop(0.48, meta.color);
        flyBaseGrad.addColorStop(1, meta.awningTrim);
        ctx.fillStyle = flyBaseGrad;
        ctx.fillRect(x - discR, y - discR, discR * 2, discR * 2);

        drawAsset(
          ctx,
          assets[meta.assetKey],
          x - tw / 2,
          y - th / 2,
          tw,
          th,
          (fb) => {
            if (ft.family === 'volatile_soot') {
              const sr = Math.max(2, discR * 0.72);
              fb.fillStyle = '#EAE2CF';
              fb.strokeStyle = '#5C3B1E';
              fb.lineWidth = Math.max(1, 1.5 * fxScale);
              fb.beginPath();
              fb.moveTo(x - sr * 0.78, y - sr * 0.25);
              fb.lineTo(x - sr * 0.22, y - sr * 0.88);
              fb.lineTo(x + sr * 0.65, y - sr * 0.62);
              fb.lineTo(x + sr * 0.85, y + sr * 0.18);
              fb.lineTo(x + sr * 0.32, y + sr * 0.84);
              fb.lineTo(x - sr * 0.68, y + sr * 0.62);
              fb.closePath();
              fb.fill();
              fb.stroke();
              fb.strokeStyle = '#F97316';
              fb.lineWidth = Math.max(1, 1.6 * fxScale);
              fb.beginPath();
              fb.moveTo(x - sr * 0.4, y - sr * 0.2);
              fb.lineTo(x + sr * 0.05, y + sr * 0.08);
              fb.lineTo(x + sr * 0.45, y - sr * 0.28);
              fb.moveTo(x + sr * 0.05, y + sr * 0.08);
              fb.lineTo(x - sr * 0.12, y + sr * 0.52);
              fb.stroke();
            } else {
              fb.fillStyle = meta.color;
              fb.beginPath();
              fb.arc(x, y, Math.max(0, discR), 0, Math.PI * 2);
              fb.fill();
            }
          },
        );
        ctx.restore();

        ctx.strokeStyle = isHighContrast ? '#140A04' : '#2A1810';
        ctx.lineWidth = Math.max(1.4, 2.4 * fxScale);
        ctx.beginPath();
        ctx.arc(x, y, Math.max(0, discR), 0, Math.PI * 2);
        ctx.stroke();

        if (showCbBadges) {
          const cbX = x - discR * 0.68;
          const cbY = y - discR * 0.68;
          ctx.fillStyle = '#2F1B0C';
          ctx.strokeStyle = '#FAF0D7';
          ctx.lineWidth = Math.max(1, 1.8 * fxScale);
          ctx.beginPath();
          ctx.arc(cbX, cbY, Math.max(0, 9.2 * scale), 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#F8EDD4';
          ctx.font = `900 ${Math.max(6, Math.round(10 * scale))}px "Fraunces", Georgia, serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(meta.colorblindBadge, cbX, cbY + 0.5);
        }

        const bx = x + discR * 0.68;
        const by = y + discR * 0.68;
        ctx.fillStyle = ft.value >= 4 ? '#FEF08A' : '#FBF3E0';
        ctx.strokeStyle = '#2A1810';
        ctx.lineWidth = Math.max(1.2, 2.2 * fxScale);
        ctx.beginPath();
        ctx.arc(bx, by, Math.max(0, 10 * scale), 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#2A1810';
        ctx.font = `900 ${Math.max(7, Math.round(11.5 * scale))}px "Fraunces", Georgia, serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(ft.value), bx, by + 0.5);
        ctx.restore();
      }
    }

    // 7. Shockwave Rings on Boil-Over Explosion
    for (const sw of shockwavesRef.current) {
      const alpha = Math.max(0, sw.life / sw.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha * 0.9;
      ctx.strokeStyle = sw.color;
      ctx.lineWidth = (10 * alpha + 3) * fxScale;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, Math.max(0, sw.radius), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 8. Splash Bubbles, Sparks & Smoke Clouds
    for (const pt of particlesRef.current) {
      const alpha = Math.max(0, Math.min(1, pt.life / pt.maxLife));
      ctx.save();
      ctx.globalAlpha = pt.isSmoke ? alpha * 0.86 : alpha;
      ctx.fillStyle = pt.color;
      const r = pt.isSmoke
        ? pt.radius * (1.4 - 0.45 * alpha)
        : pt.radius * alpha;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, Math.max(0, r), 0, Math.PI * 2);
      ctx.fill();
      if (pt.isSmoke) {
        ctx.strokeStyle = 'rgba(58, 36, 20, 0.25)';
        ctx.lineWidth = Math.max(1, 1.5 * fxScale);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 9. Floating Callouts
    for (const c of calloutsRef.current) {
      const alpha = Math.max(0, Math.min(1, c.life / c.maxLife));
      const calloutPx = Math.max(13, Math.round(21 * Math.max(0.65, potScale)));
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = `800 ${calloutPx}px "Crimson Pro", Georgia, serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.strokeStyle = '#2A1810';
      ctx.lineWidth = Math.max(3, 5 * Math.max(0.65, potScale));
      ctx.strokeText(c.text, c.x, c.y);
      ctx.fillStyle = c.color;
      ctx.fillText(c.text, c.x, c.y);
      ctx.restore();
    }

    // 10. Marker Hover Tooltip (Start Drop / Tail-Wind) & Inspected Spot Parchment Tag
    if (hoveredMarkerRef.current && activePlayer) {
      const tipScale = Math.max(0.75, potScale) * Math.min(1.15, canvasTextScale);
      let anchorX = cx;
      let anchorY = cy;
      let tipText = '';
      let borderCol = '#D4A24C';
      if (hoveredMarkerRef.current === 'start_drop' && coords[ladleSlot]) {
        const p = getStartDropPinPos(coords[ladleSlot], potScale);
        anchorX = p.x;
        anchorY = p.y - 26 * p.scale;
        tipText = `Start Drop · Spot ${ladleSlot} (Permanent starting spot)`;
        borderCol = '#D97706';
      } else if (
        hoveredMarkerRef.current === 'tailwind' &&
        activePlayer.tailwindOffset > 0 &&
        coords[tailwindSlot]
      ) {
        const p = getTailWindStonePos(coords[tailwindSlot], potScale);
        anchorX = p.x;
        anchorY = p.y - 24 * p.scale;
        tipText = `Tail-Wind · +${activePlayer.tailwindOffset} → Spot ${tailwindSlot} (Catch-up boost)`;
        borderCol = '#0284C7';
      }
      if (tipText) {
        ctx.save();
        ctx.font = `800 ${Math.round(12 * tipScale)}px "Crimson Pro", Georgia, serif`;
        const w = Math.min(canvasW - 16, ctx.measureText(tipText).width + 22 * tipScale);
        const h = 24 * tipScale;
        const bx = Math.max(8, Math.min(canvasW - w - 8, anchorX - w / 2));
        const by = Math.max(8, Math.min(canvasH - h - 8, anchorY - h / 2));
        ctx.shadowColor = 'rgba(20, 10, 4, 0.45)';
        ctx.shadowBlur = 10;
        ctx.shadowOffsetY = 3;
        ctx.fillStyle = '#F8EDD4';
        ctx.strokeStyle = isHighContrast ? '#140A04' : borderCol;
        ctx.lineWidth = 2.4;
        drawRoundedRectPath(ctx, bx, by, w, h, 8 * tipScale);
        ctx.fill();
        ctx.shadowColor = 'transparent';
        ctx.stroke();
        ctx.fillStyle = '#2F1B0C';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(tipText, bx + w / 2, by + h / 2 + 0.5);
        ctx.restore();
      }
    } else if (inspectedSlotRef.current) {
      ctx.save();
      const label = inspectedSlotRef.current.label;
      const fontPx = Math.round(13 * Math.min(1.2, canvasTextScale));
      ctx.font = `700 ${fontPx}px "Crimson Pro", Georgia, serif`;
      const w = Math.min(canvasW - 24, ctx.measureText(label).width + 26);
      const bx = (canvasW - w) / 2;
      const tagTop = Math.max(8, cy - outerCopperRadius - 36);
      ctx.fillStyle = '#F8EDD4';
      ctx.strokeStyle = isHighContrast ? '#140A04' : '#2F1B0C';
      ctx.lineWidth = 2.5;
      drawRoundedRectPath(ctx, bx, tagTop, w, 28, 10);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#2F1B0C';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, canvasW / 2, tagTop + 14);
      ctx.restore();
    }

    ctx.restore();
  };

  // --- Game Loop (ref-cached update/draw) ---
  const updateRef = useRef(update);
  const drawRef = useRef(draw);
  updateRef.current = update;
  drawRef.current = draw;

  useEffect(() => {
    let raf = 0;
    const loop = (time: number) => {
      if (inputRef.current) {
        const cancelPressed = inputRef.current.actions.cancel;
        if (cancelPressed && !lastCancelRef.current) {
          if (isHowToPlayOpen) {
            setIsHowToPlayOpen(false);
          } else if (isPouchModalOpen) {
            setIsPouchModalOpen(false);
          } else if (isForecastPeekOpen) {
            setIsForecastPeekOpen(false);
          } else if (isMarketPeekOpen) {
            setIsMarketPeekOpen(false);
          } else {
            const currentStatus = gameStateRef.current.status;
            if (currentStatus === 'PLAYING') {
              setIsGameMenuOpen((open) => !open);
            } else if (currentStatus === 'START') {
              exitChat({}).catch(() => {});
            } else if (['GAME_OVER', 'VICTORY'].includes(currentStatus)) {
              if (lanRef.current) lanRef.current.onExit();
              else setGameState((prev) => ({...prev, status: 'START'}));
            }
          }
        }
        lastCancelRef.current = cancelPressed;
      }

      stepperRef.current?.(time, (dt) => updateRef.current(dt));
      const ctx = canvasRef.current?.getContext('2d');
      if (ctx) drawRef.current(ctx);

      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [
    exitChat,
    isHowToPlayOpen,
    isPouchModalOpen,
    isForecastPeekOpen,
    isMarketPeekOpen,
    inputRef,
  ]);

  // Derived UI Snapshot
  const human = participantsRef.current[0];
  const viewedPlayer =
    participantsRef.current.find((p) => p.id === peekingPlayerId) ?? human;
  const bustOdds = lanSnapshot?.self?.odds ?? (human ? computeBustOdds(human, currentForecast) : null);
  const sootLimit = getSootLimit(currentForecast);
  const canFlask = human ? canUseCoolantFlask(human) : false;
  const roundPhase = roundPhaseRef.current;

  const isMusicPlaying =
    gameState.status === 'PLAYING' && !isGameMenuOpen && !isHowToPlayOpen;

  const sortedStandings = [...participantsRef.current].sort((a, b) => {
    if (b.vp !== a.vp) return b.vp - a.vp;
    if (getScoringSpace(b) !== getScoringSpace(a)) {
      return getScoringSpace(b) - getScoringSpace(a);
    }
    return b.cursorPos - a.cursorPos;
  });
  const rankMap = new Map<string, number>();
  if (lanSnapshot) {
    sortedStandings.sort((a, b) => lanSnapshot.members.findIndex(({id}) => id === a.id) - lanSnapshot.members.findIndex(({id}) => id === b.id));
  }
  sortedStandings.forEach((p, idx) => rankMap.set(p.id, lanSnapshot?.members[idx]?.rank ?? idx + 1));

  const lanActionDisabled = lan?.disabled ?? false;
  const lanDone = lanSnapshot?.self?.done ?? false;
  const canInspectOpponent = !lanSnapshot || lanSnapshot.results.length > 0;
  const cartBalance = human ? human.coins - (networked ? human.marketCartThisRound.reduce((total, item) => total + item.costPaid, 0) : 0) : 0;
  const humanWon = gameState.status === 'VICTORY';

  const shardCost = getConfig('shardUpgradeCost') as number;
  const maxBuys = getConfig('maxMarketBuysPerRound') as number;

  const stepLabels = [
    '1/6 Die',
    '2/6 Brew',
    '3/6 Shards',
    '4/6 Tally',
    '5/6 Market',
    '6/6 Upgrades',
  ];

  const canDrawNow =
    !lanActionDisabled &&
    roundPhase === 'BREWING' &&
    !human?.stopped &&
    !human?.boiledOver &&
    (!networked || Boolean(human?.remainingPouch.length)) &&
    !dewbellPeekTokensRef.current;

  const canStopNow =
    !lanActionDisabled &&
    roundPhase === 'BREWING' &&
    !human?.stopped &&
    !dewbellPeekTokensRef.current;

  const [bgImgError, setBgImgError] = useState(false);

  return (
    <AccessibilityContext.Provider value={accessibility}>
    <div
      className="fixed inset-0 overflow-hidden touch-none flex flex-col bg-[#d7a66c] text-[#3A2414] select-none"
      style={{
        fontFamily: getConfig('bodyFontFamily'),
        background:
          'repeating-linear-gradient(90deg, #D7A66C 0px, #D7A66C 88px, #C69054 88px, #C69054 92px, #CF9A5E 92px, #CF9A5E 178px)',
      }}>
      {/* Warm Honeyed Oak Bazaar Workbench Backdrop (Full-bleed object-cover, zero vignette obscuring border details) */}
      {!bgImgError && (
        <img
          src="assets/images/apothecary_workbench_bg.png"
          alt=""
          draggable={false}
          onError={() => setBgImgError(true)}
          className="absolute inset-0 w-full h-full object-cover object-center pointer-events-none"
        />
      )}

      {!assetsReady && (
        <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-[#F8EDD4] text-[#2F1B0C]">
          <Sparkles className="animate-spin mb-3 text-[#A32020]" size={34} />
          <div
            className="text-lg font-bold tracking-wider"
            style={{fontFamily: getConfig('fontFamily')}}>
            Setting the Bazaar Table...
          </div>
        </div>
      )}

      <BackgroundMusic
        url={gameState.status === 'START' ? '' : BACKGROUND_MUSIC_URL}
        isPlaying={isMusicPlaying}
        isMuted={isMusicMuted}
        volume={getConfig('defaultMusicVolume') as number}
      />

      {/* SINGLE-LINE 4-COUNTER TOP STRIP + SINGLE MENU BUTTON */}
      {gameState.status !== 'START' && (
        <header
          className="relative z-20 w-full max-w-full overflow-x-hidden flex flex-wrap items-center justify-between gap-x-1.5 gap-y-1 px-2 sm:px-3 py-1 min-h-[44px] border-b-[3px] border-[#2F1B0C] shrink-0 shadow-[0_3px_0_rgba(47,27,12,0.4)] tabular-nums"
          style={{
            background:
              'linear-gradient(180deg, #5A361C 0%, #482A16 65%, #3C2312 100%)',
          }}>
          <div className="flex flex-wrap items-center gap-1 sm:gap-1.5 min-w-0">
            <span className="px-1.5 sm:px-2 py-0.5 rounded-md bg-[#F8EDD4] border-[1.5px] border-[#2F1B0C] text-[10.5px] sm:text-xs font-extrabold text-[#2F1B0C] whitespace-nowrap shadow-[0_1.5px_0_#2F1B0C]">
              Rd {gameState.level}/{totalRounds}
            </span>

            <span className="px-1.5 sm:px-2 py-0.5 rounded-md bg-[#166534] border-[1.5px] border-[#2F1B0C] text-[10.5px] sm:text-xs font-extrabold text-[#F8EDD4] whitespace-nowrap shadow-[0_1.5px_0_#2F1B0C]">
              {human?.vp ?? gameState.score} VP
            </span>

            <span className="px-1.5 sm:px-2 py-0.5 rounded-md bg-[#EBD5AA] border-[1.5px] border-[#2F1B0C] text-[10.5px] sm:text-xs font-extrabold text-[#2F1B0C] whitespace-nowrap inline-flex items-center gap-1 shadow-[0_1.5px_0_#2F1B0C]">
              <span className="inline-block w-2 h-2 rounded-full bg-[#D4A24C] border border-[#2F1B0C] shrink-0" />
              {human?.coins ?? 0}c
            </span>

            <button
              type="button"
              onClick={() => {
                gameAudio.playCrispClick();
                setIsPouchModalOpen((o) => !o);
              }}
              title="Pouch Breakdown"
              className="px-1.5 sm:px-2 py-0.5 rounded-md bg-[#F8EDD4] hover:bg-[#FFFDF5] border-[1.5px] border-[#2F1B0C] text-[10.5px] sm:text-xs font-extrabold text-[#2F1B0C] whitespace-nowrap shadow-[0_1.5px_0_#2F1B0C] transition-colors cursor-pointer">
              Pouch: {bustOdds?.totalRemaining ?? human?.remainingPouch.length ?? 0}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1 shrink-0 min-w-0">
            {lan && <LanClock deadline={lan.deadline} />}
            <button
              type="button"
              onClick={() => {
                gameAudio.playCrispClick();
                setIsGameMenuOpen(true);
              }}
              aria-label="Menu"
              className="shrink-0 flex items-center gap-1 px-2 py-1 min-h-[32px] rounded-lg bg-[#F8EDD4] hover:bg-[#FFFDF5] border-[1.5px] border-[#2F1B0C] text-[#2F1B0C] text-[11px] sm:text-xs font-extrabold shadow-[0_1.5px_0_#2F1B0C] active:translate-y-[1px] transition-all">
              <Menu size={14} className="text-[#5C3B1E]" />
              <span>Menu</span>
            </button>
          </div>
        </header>
      )}

      {lan && gameState.status === 'PLAYING' && (lan.error || lan.reconnecting || lanDone ||
        (lanSnapshot?.phase === 'brewing' && human?.stopped)) && (
        <p role={lan.error ? 'alert' : 'status'} className="relative z-20 bg-[#F8EDD4] px-3 py-1 text-center text-xs font-bold text-[#5C3B1E]">
          {lan.error || (lan.reconnecting ? 'Reconnecting… The round clock is still running.' : 'Waiting for the other brewers')}
          {!lan.error && !lan.reconnecting && ` · ${lanSnapshot?.completed}/${lanSnapshot?.members.length} finished`}
        </p>
      )}

      {/* MAIN 3-ZONE APOTHECARY BAZAAR TABLETOP */}
      {assetsReady && gameState.status !== 'START' && (
        <main className="relative z-10 flex-1 w-full min-h-0 flex flex-col md:flex-row items-stretch justify-between gap-1 sm:gap-2 px-1.5 sm:px-2.5 pb-1.5 overflow-hidden">
          {/* LEFT ZONE (Desktop >= 768px): Top-Left Compact Vertical Guild Standings Card + Physical Table Shard Bowl + Bottom-Left Coolant Flask */}
          <aside className="hidden md:flex w-[178px] lg:w-[216px] xl:w-[236px] shrink-0 flex-col justify-between gap-2 min-h-0 py-1">
            <div className="flex flex-col items-start gap-2.5">
              {/* 1. COMPACT VERTICAL GUILD STANDINGS CARD */}
              <div
                className="w-full rounded-xl border-[2.5px] border-[#B9935A] px-2 py-1.5 shadow-[0_3px_0_#3C2312] flex flex-col gap-1 tabular-nums"
                style={{
                  background:
                    'linear-gradient(168deg, #F8EDD4 0%, #F1DFBC 55%, #EBD5AA 100%)',
                }}>
                <div className="flex items-center justify-between border-b border-[#B9935A] pb-0.5">
                  <span
                    className="text-[10.5px] font-black uppercase tracking-wider text-[#2F1B0C]"
                    style={{fontFamily: getConfig('fontFamily')}}>
                    Standings
                  </span>
                  {rivalCount === 0 && human && (
                    <span className="text-[9.5px] font-extrabold text-[#166534]">
                      Goal {getConfig('soloVictoryThreshold')} VP
                    </span>
                  )}
                </div>

                <div className="flex flex-col gap-0.5 max-h-[38vh] overflow-y-auto touch-auto">
                  {participantsRef.current.map((p) => {
                    const isActiveView =
                      (peekingPlayerId === null && p.isHuman) ||
                      peekingPlayerId === p.id;
                    const rank = rankMap.get(p.id) ?? 1;
                    const dotColor = p.boiledOver
                      ? '#e879f9'
                      : resolvePotionPalette(p.potionColor).coreColor;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        disabled={!p.isHuman && !canInspectOpponent}
                        onClick={() => {
                          gameAudio.playCrispClick();
                          if (p.isHuman) {
                            setPeekingPlayerId(null);
                          } else {
                            setPeekingPlayerId((cur) =>
                              cur === p.id ? null : p.id,
                            );
                          }
                        }}
                        title={!p.isHuman && !canInspectOpponent ? 'Cauldron reveals after brewing' : `View ${p.isHuman ? 'your' : p.name} cauldron`}
                        className={`w-full text-left px-1.5 py-1 rounded-lg border transition-all flex items-center gap-1 text-[11px] font-extrabold whitespace-nowrap ${
                          isActiveView
                            ? 'bg-[#FFFDF5] border-[#D4A24C] ring-1 ring-[#D4A24C] text-[#2F1B0C] shadow-sm'
                            : 'bg-[#EBD5AA]/75 border-transparent hover:border-[#B9935A] text-[#5C3B1E]'
                        }`}>
                        <span className="font-black text-[#2F1B0C] shrink-0">
                          #{rank}
                        </span>
                        <span className="opacity-50 shrink-0">·</span>
                        <span
                          className="w-2.5 h-2.5 rounded-full border border-[#2F1B0C] shrink-0"
                          style={{backgroundColor: dotColor}}
                        />
                        <span className="truncate min-w-0 flex-1">
                          {p.isHuman ? 'You' : p.name}
                        </span>
                        <span className="opacity-50 shrink-0">·</span>
                        {(p.isHuman || canInspectOpponent) && <span className="text-[#5C3B1E] shrink-0">Spot {getScoringSpace(p)}</span>}
                        <span className="opacity-50 shrink-0">·</span>
                        <span className="text-[#166534] font-black shrink-0">
                          {p.vp} VP
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 2. ILLUSTRATED WOODEN & BRASS TABLE SHARD BOWL (directly on oak workbench below Standings) */}
              {human && (
                <div className="pl-2 pt-0.5">
                  <TableShardBowl
                    count={human.aetherShards}
                    onClickBowl={() => {
                      gameAudio.playTone({
                        type: 'sine',
                        freq: 1440 + Math.random() * 240,
                        freqTo: 2180,
                        dur: 0.14,
                        gain: 0.08,
                      });
                    }}
                  />
                </div>
              )}
            </div>

            {/* 3. BOTTOM-LEFT STANDALONE COOLANT FLASK PROP (Desktop — pure artwork, no box/shortcut badge!) */}
            <div className="w-full flex justify-center shrink-0 pb-1">
              <button
                type="button"
                onClick={handleUseCoolantFlask}
                disabled={!canFlask || lanActionDisabled || (networked && !!dewbellPeekTokensRef.current)}
                aria-label={
                  human?.boiledOver
                    ? 'Coolant Flask Locked — Boiled Over'
                    : human?.flaskFull
                    ? canFlask
                      ? 'Coolant Flask Ready — Tap to cool Soot'
                      : 'Coolant Flask Ready'
                    : 'Coolant Flask Empty'
                }
                title={
                  human?.boiledOver
                    ? 'Locked: Cannot use Coolant Flask after boiling over (> 7 Soot)'
                    : 'Coolant Stabilizer Flask — returns the just-drawn Soot chip to your pouch (Soot <= 7)'
                }
                className={`group relative bg-transparent border-0 shadow-none p-0 min-w-[64px] min-h-[64px] flex flex-col items-center justify-end transition-transform focus:outline-none ${
                  canFlask
                    ? 'cursor-pointer hover:scale-105 active:scale-95 active:translate-y-1'
                    : 'cursor-not-allowed'
                }`}>
                {human?.flaskFull && !human?.boiledOver && (
                  <>
                    <div
                      aria-hidden="true"
                      className={`pointer-events-none absolute inset-x-0 bottom-3 top-2 rounded-full blur-xl transition-opacity ${
                        canFlask
                          ? 'bg-[#38BDF8]/80 animate-pulse'
                          : 'bg-[#38BDF8]/40'
                      }`}
                    />
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute bottom-10 left-1/3 w-2 h-2 rounded-full bg-[#BAE6FD]/90 border border-[#0284C7]/40 z-20 animate-crest-bubble"
                      style={{animationDelay: '0s'}}
                    />
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute bottom-14 right-1/3 w-2.5 h-2.5 rounded-full bg-[#E0F2FE]/90 border border-[#0284C7]/40 z-20 animate-crest-bubble"
                      style={{animationDelay: '0.75s'}}
                    />
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute bottom-12 left-1/2 w-1.5 h-1.5 rounded-full bg-white/90 z-20 animate-crest-bubble"
                      style={{animationDelay: '1.4s'}}
                    />
                  </>
                )}
                <img
                  src="assets/images/coolant_flask.png"
                  alt=""
                  draggable={false}
                  style={{
                    aspectRatio: String(
                      getConfig('assetCoolantFlaskAspectRatio'),
                    ),
                  }}
                  className={`relative z-10 h-[132px] lg:h-[146px] xl:h-[168px] [@media(max-height:450px)]:h-[74px] w-auto object-contain transition-all ${
                    human?.flaskFull && !human?.boiledOver
                      ? `animate-flask-bob drop-shadow-[0_12px_14px_rgba(24,12,4,0.62)] ${
                          canFlask
                            ? 'brightness-110 drop-shadow-[0_0_18px_rgba(56,189,248,0.95)]'
                            : ''
                        }`
                      : 'grayscale opacity-45 brightness-90 drop-shadow-[0_6px_6px_rgba(24,12,4,0.32)]'
                  }`}
                />
                <span
                  className={`relative z-20 -mt-3 px-2 py-[2px] rounded-sm border border-[#2F1B0C]/85 text-[10px] font-bold leading-tight whitespace-nowrap flex items-center gap-1 -rotate-2 shadow-[0_1.5px_0_rgba(47,27,12,0.45)] ${
                    human?.boiledOver
                      ? 'bg-[#F3E8FF] text-[#6B21A8]'
                      : canFlask
                      ? 'bg-[#FEF08A] text-[#2F1B0C]'
                      : human?.flaskFull
                      ? 'bg-[#F8EDD4]/95 text-[#0C4A6E]'
                      : 'bg-[#EBD5AA]/85 text-[#5C3B1E]'
                  }`}>
                  <span className="w-1 h-1 rounded-full bg-[#5A361C] shrink-0" />
                  <span>
                    {human?.boiledOver
                      ? 'Locked (Bust)'
                      : human?.flaskFull
                      ? canFlask
                        ? 'Cool Soot!'
                        : 'Flask Ready'
                      : 'Empty'}
                  </span>
                </span>
              </button>
            </div>
          </aside>

          {/* CENTER ZONE: Giant Cauldron + Slim Forecast Scroll Banner + Bottom-Middle Stop */}
          <section className="flex-1 w-full h-full min-w-0 min-h-0 flex flex-col items-center justify-between gap-0.5 relative">
            {/* Full-Workbench Dynamic Cauldron Canvas Layer (resizes via ResizeObserver around all surrounding props) */}
            <div
              ref={canvasWrapperRef}
              className="absolute inset-0 z-10 flex items-center justify-center overflow-hidden">
              <canvas
                ref={canvasRef}
                width={cauldronLayout.canvasW}
                height={cauldronLayout.canvasH}
                onPointerLeave={() => {
                  if (draggedHandfulRef.current === null) {
                    hoveredSpotIndexRef.current = null;
                  }
                }}
                style={{
                  width: `${cauldronLayout.canvasW}px`,
                  height: `${cauldronLayout.canvasH}px`,
                }}
                className="cursor-pointer block"
              />
            </div>

            {/* COLLAPSIBLE STANDINGS PILL ON MOBILE (< 768px) + SHARD BOWL */}
            {gameState.status === 'PLAYING' && human && (
              <div
                ref={mobileLeftHudRef}
                className="md:hidden absolute top-8 left-0.5 z-20 flex flex-col items-start gap-1 pointer-events-auto">
                {!isStandingsExpanded ? (
                  <button
                    type="button"
                    onClick={() => {
                      gameAudio.playCrispClick();
                      setIsStandingsExpanded(true);
                    }}
                    aria-expanded={false}
                    className="px-2.5 py-1 min-h-[34px] rounded-full border-2 border-[#B9935A] shadow-[0_2px_0_#3C2312] flex items-center gap-1.5 text-[10.5px] font-black tabular-nums text-[#2F1B0C] whitespace-nowrap"
                    style={{
                      background:
                        'linear-gradient(168deg, #F8EDD4 0%, #EBD5AA 100%)',
                    }}>
                    <span>#{rankMap.get(human.id) ?? 1}</span>
                    <span
                      className="w-2 h-2 rounded-full border border-[#2F1B0C] shrink-0"
                      style={{
                        backgroundColor: human.boiledOver
                          ? '#e879f9'
                          : resolvePotionPalette(human.potionColor).coreColor,
                      }}
                    />
                    <span>You</span>
                    <span className="opacity-50">·</span>
                    <span>Spot {getScoringSpace(human)}</span>
                    <span className="opacity-50">·</span>
                    <span className="text-[#166534]">{human.vp} VP</span>
                    <span className="text-[9px] ml-0.5">▾</span>
                  </button>
                ) : (
                  <div
                    className="w-[200px] rounded-xl border-2 border-[#B9935A] px-2 py-1.5 shadow-[0_3px_0_#3C2312] flex flex-col gap-1 tabular-nums"
                    style={{
                      background:
                        'linear-gradient(168deg, #F8EDD4 0%, #EBD5AA 100%)',
                    }}>
                    <button
                      type="button"
                      onClick={() => {
                        gameAudio.playCrispClick();
                        setIsStandingsExpanded(false);
                      }}
                      aria-expanded={true}
                      className="w-full flex items-center justify-between text-[9.5px] font-black uppercase tracking-wider text-[#5C3B1E] pb-0.5 border-b border-[#B9935A]">
                      <span>Standings</span>
                      <span>▴</span>
                    </button>
                    <div className="max-h-[32vh] overflow-y-auto touch-auto">
                    {participantsRef.current.map((p) => {
                      const isActiveView =
                        (peekingPlayerId === null && p.isHuman) ||
                        peekingPlayerId === p.id;
                      const rank = rankMap.get(p.id) ?? 1;
                      const dotColor = p.boiledOver
                        ? '#e879f9'
                        : resolvePotionPalette(p.potionColor).coreColor;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          disabled={!p.isHuman && !canInspectOpponent}
                          onClick={() => {
                            gameAudio.playCrispClick();
                            if (p.isHuman) {
                              setPeekingPlayerId(null);
                            } else {
                              setPeekingPlayerId((cur) =>
                                cur === p.id ? null : p.id,
                              );
                            }
                          }}
                          className={`w-full text-left px-1.5 py-1 rounded border text-[10px] font-extrabold flex items-center gap-1 whitespace-nowrap ${
                            isActiveView
                              ? 'bg-[#FFFDF5] border-[#D4A24C] text-[#2F1B0C]'
                              : 'bg-transparent border-transparent text-[#5C3B1E]'
                          }`}>
                          <span className="font-black shrink-0">#{rank}</span>
                          <span
                            className="w-2 h-2 rounded-full border border-[#2F1B0C] shrink-0"
                            style={{backgroundColor: dotColor}}
                          />
                          <span className="truncate min-w-0 flex-1">
                            {p.isHuman ? 'You' : p.name}
                          </span>
                          {(p.isHuman || canInspectOpponent) && <span className="shrink-0">Spot {getScoringSpace(p)}</span>}
                          <span className="text-[#166534] font-black shrink-0">
                            {p.vp}v
                          </span>
                        </button>
                      );
                    })}
                    </div>
                  </div>
                )}
                <TableShardBowl
                  count={human.aetherShards}
                  compact
                  onClickBowl={() => {
                    gameAudio.playTone({
                      type: 'sine',
                      freq: 1440 + Math.random() * 240,
                      freqTo: 2180,
                      dur: 0.14,
                      gain: 0.08,
                    });
                  }}
                />
              </div>
            )}

            {/* SLIM COMPACT PARCHMENT FORECAST SCROLL BANNER CENTERED ABOVE CAULDRON RIM */}
            {gameState.status === 'PLAYING' && (
              <div
                ref={forecastBannerRef}
                className="relative z-20 w-full flex items-center justify-center px-1 pt-0.5 shrink-0 pointer-events-none">
                {currentForecast && (
                  <button
                    type="button"
                    onClick={() => {
                      gameAudio.playCrispClick();
                      setIsForecastPeekOpen((open) => !open);
                    }}
                    title={`${currentForecast.title}: ${currentForecast.description}`}
                    className="pointer-events-auto relative max-w-[260px] sm:max-w-md px-3.5 py-0.5 rounded-full border-2 border-[#B9935A] shadow-[0_2px_0_#3C2312] flex items-center gap-1.5 text-center transition-transform hover:scale-[1.02] active:translate-y-[1px] cursor-pointer tabular-nums"
                    style={{
                      background:
                        'linear-gradient(180deg, #F8EDD4 0%, #EBD5AA 100%)',
                    }}>
                    {/* Subtle rolled scroll endcaps */}
                    <span
                      aria-hidden="true"
                      className="w-2 h-3 rounded-full bg-[#D4A24C] border border-[#2F1B0C] -ml-1.5 shrink-0"
                    />
                    <Sparkles
                      size={11}
                      className="text-[#A32020] shrink-0"
                    />
                    <span className="text-[10.5px] sm:text-xs font-black text-[#2F1B0C] truncate">
                      Rd {currentRound} · {currentForecast.title}
                    </span>
                    {currentRound === 6 && (
                      <span className="px-1.5 py-[1px] rounded-full bg-[#A32020] text-[#F8EDD4] text-[9px] font-black whitespace-nowrap shrink-0">
                        +1 Soot (1)
                      </span>
                    )}
                    <span className="hidden md:inline text-[10px] font-bold text-[#5C3B1E] border-l border-[#B9935A] pl-1.5 truncate">
                      {currentForecast.badge}
                    </span>
                    <span
                      aria-hidden="true"
                      className="w-2 h-3 rounded-full bg-[#D4A24C] border border-[#2F1B0C] -mr-1.5 shrink-0"
                    />
                  </button>
                )}
              </div>
            )}

            {/* Center Overlay Layer for Mobile Thermometer & Inline Tabletop Ribbons */}
            <div className="flex-1 w-full min-w-0 min-h-0 flex items-center justify-center relative pointer-events-none">
              {gameState.status === 'PLAYING' && (
                <div
                  ref={mobileRightThermoRef}
                  className="md:hidden absolute bottom-1.5 right-1 z-20 pointer-events-auto">
                  <SootThermometerGauge
                    sootSum={viewedPlayer?.sootSum ?? 0}
                    sootLimit={sootLimit}
                    boiledOver={Boolean(viewedPlayer?.boiledOver)}
                    compact
                  />
                </div>
              )}

              {/* Rival Cauldron Peek Ribbon */}
              {peekingPlayerId && viewedPlayer && !viewedPlayer.isHuman && (
                <button
                  onClick={() => {
                    gameAudio.playCrispClick();
                    setPeekingPlayerId(null);
                  }}
                  className="absolute top-2 left-1/2 -translate-x-1/2 z-20 px-3 py-1 rounded-full bg-[#F8EDD4] border-2 border-[#2F1B0C] text-[#2F1B0C] text-xs font-extrabold shadow-[0_3px_0_#2F1B0C] flex items-center gap-1.5 whitespace-nowrap">
                  <Star size={13} className="text-[#A32020]" />
                  <span>Viewing {viewedPlayer.name} · Tap to return</span>
                </button>
              )}

              {/* Boil-Over Banner */}
              {boilOverBannerVisible && (
                <div className="absolute top-3 left-1/2 z-20 pointer-events-none animate-boil-banner">
                  <div className="px-4 py-2 rounded-xl bg-[#F8EDD4] border-[3px] border-[#2F1B0C] shadow-[0_5px_0_#2F1B0C] flex items-center gap-2 whitespace-nowrap">
                    <span className="w-5 h-5 rounded-full bg-[#9333EA] border-2 border-[#2F1B0C] flex items-center justify-center text-[#F8EDD4] text-xs font-black">
                      !
                    </span>
                    <span
                      className="text-sm sm:text-base font-black text-[#6B21A8]"
                      style={{fontFamily: getConfig('fontFamily')}}>
                      Cauldron Boiled Over!
                    </span>
                  </div>
                </div>
              )}

              {/* Tail-Wind Callout */}
              {roundPhase === 'TAILWIND' && (
                <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 pointer-events-none px-3.5 py-1.5 rounded-full bg-[#F8EDD4] border-2 border-[#2F1B0C] text-[#0369A1] text-xs font-extrabold shadow-[0_3px_0_#2F1B0C] flex items-center gap-1.5 whitespace-nowrap">
                  <Zap size={14} className="text-[#0284C7]" />
                  <span>Placing Tail-Wind Markers...</span>
                </div>
              )}

              {/* INLINE STEP-BY-STEP RESOLUTION & FORECAST TABLETOP RIBBONS (No dark fullscreen modal!) */}
              {gameState.status === 'PLAYING' &&
                roundPhase === 'FORECAST' &&
                !isGameMenuOpen &&
                !isHowToPlayOpen &&
                currentForecast && (
                  <div className="absolute inset-x-2 sm:inset-x-8 top-1/2 -translate-y-1/2 z-30 flex justify-center pointer-events-auto">
                    <TabletopScrollCard
                      accent="crimson"
                      className="max-w-md p-4 [@media(max-height:450px)]:p-2.5 text-center">
                      <div className="flex flex-col items-center gap-2.5 [@media(max-height:450px)]:gap-1.5 tabular-nums">
                        <WaxSealStamp
                          label={`Round ${currentRound}/${totalRounds} · Guild Forecast`}
                          tone="crimson"
                        />
                        <h2
                          className="text-xl sm:text-2xl font-black text-[#2F1B0C] leading-tight"
                          style={{fontFamily: getConfig('fontFamily')}}>
                          {currentForecast.title}
                        </h2>
                        <p className="text-xs sm:text-sm text-[#5C3B1E] font-semibold leading-snug">
                          {currentForecast.description}
                        </p>
                        {currentRound === 2 && (
                          <div className="w-full px-3 py-1.5 rounded-xl bg-[#FEF9C3] border-2 border-[#CA8A04] text-xs font-extrabold text-[#713F12]">
                            Round 2: Citron joins the Market · Tail-Wind active!
                          </div>
                        )}
                        {currentRound === 3 && (
                          <div className="w-full px-3 py-1.5 rounded-xl bg-[#F3E8FF] border-2 border-[#7E22CE] text-xs font-extrabold text-[#581C87]">
                            Round 3: Starcap joins the Market!
                          </div>
                        )}
                        {currentRound === 6 && (
                          <div className="w-full px-3 py-1.5 rounded-xl bg-[#FEE2E2] border-2 border-[#A32020] text-xs font-extrabold text-[#7F1D1D]">
                            Round 6: +1 Soot (1) added to every pouch!
                          </div>
                        )}
                        {human && human.tailwindOffset > 0 && (
                          <div className="w-full px-3 py-1.5 rounded-xl bg-[#E0F2FE] border-2 border-[#0369A1] text-xs font-extrabold text-[#0C4A6E] flex items-center justify-center gap-1.5">
                            <Zap size={14} className="shrink-0" />
                            Tail-Wind: +{human.tailwindOffset} ahead of Start Drop
                            ({human.vp} vs {sortedStandings[0]?.vp ?? human.vp} VP)
                          </div>
                        )}
                        <button
                          onClick={handleConfirmForecast}
                          autoFocus
                          className="w-full min-h-[48px] px-4 py-2 rounded-xl bg-[#A32020] hover:bg-[#7F1D1D] text-[#F8EDD4] border-2 border-[#2F1B0C] shadow-[0_4px_0_#2F1B0C] font-extrabold text-sm sm:text-base flex items-center justify-center gap-2 transition-all">
                          <Sparkles size={17} />
                          {human && human.tailwindOffset > 0
                            ? 'Place Tail-Wind & Brew'
                            : 'Begin Brewing'}
                        </button>
                      </div>
                    </TabletopScrollCard>
                  </div>
                )}

              {/* AZURE DEWBELL POUCH PEEK BANNER (Choose ONE chip to place or Return All to Pouch) */}
              {gameState.status === 'PLAYING' &&
                roundPhase === 'BREWING' &&
                dewbellPeekTokensRef.current &&
                dewbellPeekTokensRef.current.length > 0 &&
                !isGameMenuOpen && (
                  <div className="absolute inset-x-2 sm:inset-x-6 top-1/2 -translate-y-1/2 z-30 flex justify-center pointer-events-auto">
                    <TabletopScrollCard
                      accent="emerald"
                      className="max-w-md p-3.5 sm:p-4 text-center">
                      <div className="flex flex-col items-center gap-2.5 tabular-nums">
                        <WaxSealStamp label="Dewbell Peek" tone="emerald" />
                        <div>
                          <h3
                            className="text-base sm:text-lg font-black text-[#0C4A6E]"
                            style={{fontFamily: getConfig('fontFamily')}}>
                            Choose 1 Chip or Return All
                          </h3>
                          {recipeSet === 'grandmaster' && (
                            <p className="text-[11px] font-extrabold text-[#166534] mt-0.5">
                              Grandmaster: Placing a chip grants +1 Shard.
                            </p>
                          )}
                        </div>

                        <div className="w-full grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {dewbellPeekTokensRef.current.map((tok) => {
                            const meta = INGREDIENT_META[tok.family];
                            const effectiveSoot =
                              tok.family === 'volatile_soot'
                                ? currentForecast?.id === 'soot_storm' &&
                                  !human?.firstSootDiscountUsed
                                  ? Math.max(0, tok.value - 1)
                                  : tok.value
                                : 0;
                            const wouldBust =
                              tok.family === 'volatile_soot' &&
                              (human?.sootSum ?? 0) + effectiveSoot > sootLimit;

                            return (
                              <button
                                key={tok.uid}
                                type="button"
                                onClick={() => handleDewbellPickToken(tok)}
                                disabled={lanActionDisabled}
                                className={`min-h-[56px] px-2.5 py-2 rounded-xl border-2 border-[#2F1B0C] shadow-[0_3px_0_#2F1B0C] flex items-center gap-2.5 text-left transition-all hover:-translate-y-0.5 active:translate-y-[1px] ${
                                  wouldBust
                                    ? 'bg-[#FEE2E2] hover:bg-[#FECACA]'
                                    : 'bg-[#EBD5AA] hover:bg-[#FFFDF5]'
                                }`}>
                                <IngredientTokenChip
                                  family={tok.family}
                                  value={tok.value}
                                  size={40}
                                />
                                <div className="min-w-0 flex-1">
                                  <div className="text-xs sm:text-sm font-black text-[#2F1B0C] truncate">
                                    {meta.name} ({tok.value})
                                  </div>
                                  <div
                                    className={`text-[10.5px] font-bold leading-tight ${
                                      wouldBust
                                        ? 'text-[#A32020]'
                                        : 'text-[#5C3B1E]'
                                    }`}>
                                    {tok.family === 'volatile_soot'
                                      ? wouldBust
                                        ? `BOILS OVER! (${(human?.sootSum ?? 0) + effectiveSoot}/${sootLimit})`
                                        : `Soot -> ${(human?.sootSum ?? 0) + effectiveSoot}/${sootLimit}`
                                      : tok.family === 'gilded_suncomb'
                                      ? (() => {
                                          const pots =
                                            human?.drawnTokens.filter(
                                              (t) =>
                                                t.family ===
                                                'scarlet_emberroot',
                                            ).length ?? 0;
                                          const sunBonus =
                                            recipeSet === 'apprentice'
                                              ? pots >= 3
                                                ? 2
                                                : pots >= 1
                                                ? 1
                                                : 0
                                              : pots;
                                          return sunBonus > 0
                                            ? `Advance +${tok.value} (+${sunBonus} Potato)`
                                            : `Advance +${tok.value} Spot${tok.value > 1 ? 's' : ''}`;
                                        })()
                                      : `Advance +${tok.value} Spot${tok.value > 1 ? 's' : ''}`}
                                  </div>
                                </div>
                              </button>
                            );
                          })}
                        </div>

                        <button
                          type="button"
                          onClick={handleDewbellReturnAll}
                            disabled={lanActionDisabled}
                          autoFocus
                          className="w-full min-h-[48px] px-4 py-2 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-[#F8EDD4] border-2 border-[#2F1B0C] shadow-[0_3px_0_#2F1B0C] font-extrabold text-sm">
                          Return All to Pouch
                        </button>
                      </div>
                    </TabletopScrollCard>
                  </div>
                )}

              {/* INTERACTIVE 6-STEP RESOLUTION INLINE TABLETOP BOARD (Steps 1-4 & 6 inline over cauldron) */}
              {gameState.status === 'PLAYING' &&
                roundPhase === 'RESOLUTION' &&
                resolutionStep !== 5 &&
                !isGameMenuOpen &&
                !isHowToPlayOpen &&
                human && (
                  <div className="absolute inset-x-1 sm:inset-x-3 top-1/2 -translate-y-1/2 z-30 flex justify-center pointer-events-auto">
                    <TabletopScrollCard
                      accent={
                        resolutionStep === 4 && human.boiledOver
                          ? 'crimson'
                          : 'gold'
                      }
                      className="max-w-lg p-3 sm:p-4">
                      <div className="flex flex-col gap-2 tabular-nums">
                        {/* 6-Step Progress Ribbon */}
                        <div className="flex flex-wrap items-center justify-between gap-1 border-b-2 border-[#B9935A] pb-1.5">
                          <div className="flex flex-wrap items-center gap-1">
                            {stepLabels.map((lbl, idx) => {
                              const sNum = (idx + 1) as ResolutionStep;
                              const active = resolutionStep === sNum;
                              const done = resolutionStep > sNum;
                              return (
                                <span
                                  key={lbl}
                                  className={`px-1.5 py-0.5 rounded border text-[10px] font-extrabold ${
                                    active
                                      ? 'bg-[#A32020] border-[#2F1B0C] text-[#F8EDD4]'
                                      : done
                                      ? 'bg-[#DCFCE7] border-[#166534] text-[#14532D]'
                                      : 'bg-[#EBD5AA] border-[#B9935A] text-[#5C3B1E]'
                                  }`}>
                                  {lbl}
                                </span>
                              );
                            })}
                          </div>
                          <span className="text-[11px] font-black text-[#5C3B1E]">
                            Rd {currentRound}/{totalRounds}
                          </span>
                        </div>

                        {/* STEP 1/6: Interactive Roll Bonus Die (strictly furthest non-busted player(s) only) */}
                        {resolutionStep === 1 && (
                          <div className="flex flex-col items-center gap-2.5 py-1 text-center">
                            <h2
                              className="text-lg sm:text-xl font-black text-[#2F1B0C]"
                              style={{fontFamily: getConfig('fontFamily')}}>
                              Step 1/6 · Guild Bonus Die
                            </h2>
                            {resolutionTieInfo.winnerIds.length === 0 ? (
                              <>
                                <p className="text-sm font-bold text-[#A32020]">
                                  All brewers boiled over — no Bonus Die.
                                </p>
                                <button
                                  onClick={() => setResolutionStep(2)}
                                  autoFocus
                                  className="w-full min-h-[48px] px-4 py-2 rounded-xl bg-[#5A361C] hover:bg-[#482A16] text-[#F8EDD4] border-2 border-[#2F1B0C] shadow-[0_3px_0_#2F1B0C] font-extrabold text-sm">
                                  Continue to Brew Effects &rarr;
                                </button>
                              </>
                            ) : !resolutionTieInfo.humanEligible ? (
                              <>
                                {bonusDieRolls.length === 1 ? (
                                  <p className="text-xs sm:text-sm font-extrabold text-[#2F1B0C]">
                                    <span className="text-[#A32020]">
                                      {bonusDieRolls[0].playerName}
                                    </span>{' '}
                                    reached Spot {bonusDieRolls[0].space} (furthest)
                                    and rolled{' '}
                                    <span className="inline-block px-2 py-0.5 rounded-full bg-[#2F1B0C] text-[#D4A24C] font-black">
                                      {bonusDieRolls[0].face}
                                    </span>
                                  </p>
                                ) : (
                                  <div className="flex flex-col items-center gap-1.5 w-full">
                                    <p className="text-xs sm:text-sm font-extrabold text-[#2F1B0C]">
                                      Tied at Spot {resolutionTieInfo.highestSafePos}{' '}
                                      (furthest):
                                    </p>
                                    <div className="flex flex-wrap items-center justify-center gap-1.5">
                                      {bonusDieRolls.map((roll) => (
                                        <span
                                          key={roll.playerId}
                                          className="px-2.5 py-1 rounded-full bg-[#2F1B0C] text-[#D4A24C] font-extrabold text-xs">
                                          {roll.playerName}: {roll.face}
                                        </span>
                                      ))}
                                    </div>
                                  </div>
                                )}
                                <p className="text-[11px] font-bold text-[#5C3B1E]">
                                  {human.boiledOver
                                    ? 'You boiled over — only safe leaders roll.'
                                    : `You reached Spot ${getScoringSpace(
                                        human,
                                      )} — only furthest safe brewers roll.`}
                                </p>
                                <button
                                  onClick={() => setResolutionStep(2)}
                                  autoFocus
                                  className="w-full min-h-[48px] px-4 py-2 rounded-xl bg-[#166534] hover:bg-[#15803D] text-[#F8EDD4] border-2 border-[#2F1B0C] shadow-[0_4px_0_#2F1B0C] font-extrabold text-sm">
                                  Continue to Brew Effects &rarr;
                                </button>
                              </>
                            ) : (
                              <>
                                {(() => {
                                  const tiedRivals =
                                    resolutionTieInfo.eligibleNames.filter(
                                      (n) => n !== 'You',
                                    );
                                  return (
                                    <p className="text-xs sm:text-sm font-extrabold text-[#2F1B0C]">
                                      {tiedRivals.length === 0
                                        ? `You reached Spot ${resolutionTieInfo.highestSafePos} (furthest!)`
                                        : `Tied at Spot ${
                                            resolutionTieInfo.highestSafePos
                                          } with ${tiedRivals.join(' & ')}!`}
                                    </p>
                                  );
                                })()}
                                <div
                                  className={`w-14 h-14 rounded-2xl bg-[#F8EDD4] border-[3px] border-[#2F1B0C] text-[#A32020] flex items-center justify-center shadow-[0_4px_0_#2F1B0C] ${
                                    dieRolling ? 'animate-die-tumble' : ''
                                  }`}>
                                  <svg
                                    width="28"
                                    height="28"
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="2.2"
                                    strokeLinecap="round"
                                    strokeLinejoin="round">
                                    <rect x="3" y="3" width="18" height="18" rx="3" />
                                    <circle cx="8.5" cy="8.5" r="1.2" fill="currentColor" />
                                    <circle cx="15.5" cy="8.5" r="1.2" fill="currentColor" />
                                    <circle cx="12" cy="12" r="1.2" fill="currentColor" />
                                    <circle cx="8.5" cy="15.5" r="1.2" fill="currentColor" />
                                    <circle cx="15.5" cy="15.5" r="1.2" fill="currentColor" />
                                  </svg>
                                </div>
                                {stepCompleted[1] && bonusDieRolls.length > 0 ? (
                                  <div className="flex flex-wrap items-center justify-center gap-1.5">
                                    {bonusDieRolls.map((roll) => (
                                      <span
                                        key={roll.playerId}
                                        className={`px-3 py-1 rounded-full font-extrabold text-xs sm:text-sm ${
                                          roll.isHuman
                                            ? 'bg-[#2F1B0C] text-[#D4A24C]'
                                            : 'bg-[#EBD5AA] border border-[#2F1B0C] text-[#2F1B0C]'
                                        }`}>
                                        {roll.isHuman
                                          ? `You rolled: ${roll.face}!`
                                          : `${roll.playerName}: ${roll.face}`}
                                      </span>
                                    ))}
                                  </div>
                                ) : null}
                                {!stepCompleted[1] ? (
                                  <button
                                    onClick={handleRollBonusDie}
                                    disabled={dieRolling}
                                    autoFocus
                                    className="w-full min-h-[48px] px-4 py-2 rounded-xl bg-[#A32020] hover:bg-[#7F1D1D] text-[#F8EDD4] border-2 border-[#2F1B0C] shadow-[0_4px_0_#2F1B0C] font-extrabold text-sm">
                                    {dieRolling
                                      ? `Rolling... ${dieDisplayFace}`
                                      : 'Roll Bonus Die'}
                                  </button>
                                ) : (
                                  <button
                                    onClick={() => setResolutionStep(2)}
                                    autoFocus
                                    className="w-full min-h-[48px] px-4 py-2 rounded-xl bg-[#166534] hover:bg-[#15803D] text-[#F8EDD4] border-2 border-[#2F1B0C] shadow-[0_4px_0_#2F1B0C] font-extrabold text-sm">
                                    Continue to Brew Effects &rarr;
                                  </button>
                                )}
                              </>
                            )}
                          </div>
                        )}

                        {/* STEP 2/6: Interactive Trigger Brew Effects */}
                        {resolutionStep === 2 && (
                          <div className="flex flex-col items-center gap-2.5 py-1 text-center">
                            <h2
                              className="text-lg sm:text-xl font-black text-[#2F1B0C]"
                              style={{fontFamily: getConfig('fontFamily')}}>
                              Step 2/6 · End-of-Brew Abilities
                            </h2>
                            <div className="w-full grid grid-cols-3 gap-2">
                              <div className="p-2 rounded-xl bg-[#EBD5AA] border-2 border-[#2F1B0C] flex flex-col items-center gap-1">
                                <IngredientTokenChip
                                  family="silver_moonfern"
                                  size={34}
                                  showBadge={false}
                                />
                                <div className="text-[10.5px] font-extrabold text-[#2F1B0C] leading-tight">
                                  Moonfern
                                </div>
                                <div className="text-[11px] font-black text-[#166534]">
                                  {stepCompleted[2]
                                    ? human.roundMoonfernShards > 0 ||
                                      human.roundMoonfernVp > 0
                                      ? `+${human.roundMoonfernShards} Shard${
                                          human.roundMoonfernVp > 0
                                            ? ` +${human.roundMoonfernVp} VP`
                                            : ''
                                        }`
                                      : '0'
                                    : `${
                                        human.drawnTokens
                                          .slice(-2)
                                          .filter(
                                            (t) =>
                                              t.family === 'silver_moonfern',
                                          ).length
                                      } in last 2`}
                                </div>
                              </div>

                              <div className="p-2 rounded-xl bg-[#EBD5AA] border-2 border-[#2F1B0C] flex flex-col items-center gap-1">
                                <IngredientTokenChip
                                  family="violet_starcap"
                                  size={34}
                                  showBadge={false}
                                />
                                <div className="text-[10.5px] font-extrabold text-[#2F1B0C] leading-tight">
                                  Starcap
                                </div>
                                <div className="text-[11px] font-black text-[#6B21A8]">
                                  {stepCompleted[2]
                                    ? human.roundStarcapVp > 0 ||
                                      human.roundStarcapShards > 0 ||
                                      human.roundStarcapSteps > 0
                                      ? [
                                          human.roundStarcapVp > 0
                                            ? `+${human.roundStarcapVp} VP`
                                            : '',
                                          human.roundStarcapShards > 0
                                            ? `+${human.roundStarcapShards} Shard`
                                            : '',
                                          human.roundStarcapSteps > 0
                                            ? `+${human.roundStarcapSteps} Start Drop`
                                            : '',
                                        ]
                                          .filter(Boolean)
                                          .join(' ')
                                      : '0'
                                    : `${
                                        human.drawnTokens.filter(
                                          (t) => t.family === 'violet_starcap',
                                        ).length
                                      } brewed`}
                                </div>
                              </div>

                              <div className="p-2 rounded-xl bg-[#EBD5AA] border-2 border-[#2F1B0C] flex flex-col items-center gap-1">
                                <IngredientTokenChip
                                  family="iron_scarab"
                                  size={34}
                                  showBadge={false}
                                />
                                <div className="text-[10.5px] font-extrabold text-[#2F1B0C] leading-tight">
                                  Scarab
                                </div>
                                <div className="text-[11px] font-black text-[#0F766E]">
                                  {stepCompleted[2]
                                    ? human.roundScarabSteps > 0 ||
                                      human.roundScarabShards > 0
                                      ? [
                                          human.roundScarabSteps > 0
                                            ? `+${human.roundScarabSteps} Start Drop`
                                            : '',
                                          human.roundScarabShards > 0
                                            ? `+${human.roundScarabShards} Shard`
                                            : '',
                                        ]
                                          .filter(Boolean)
                                          .join(' ')
                                      : '0'
                                    : `${
                                        human.drawnTokens.filter(
                                          (t) => t.family === 'iron_scarab',
                                        ).length
                                      } brewed`}
                                </div>
                              </div>
                            </div>
                            {!stepCompleted[2] ? (
                              <button
                                onClick={handleTriggerBrewEffects}
                                autoFocus
                                className="w-full min-h-[48px] px-4 py-2 rounded-xl bg-[#6B21A8] hover:bg-[#581C87] text-[#F8EDD4] border-2 border-[#2F1B0C] shadow-[0_4px_0_#2F1B0C] font-extrabold text-sm">
                                Trigger Brew Effects
                              </button>
                            ) : (
                              <button
                                onClick={() => setResolutionStep(3)}
                                autoFocus
                                className="w-full min-h-[48px] px-4 py-2 rounded-xl bg-[#166534] hover:bg-[#15803D] text-[#F8EDD4] border-2 border-[#2F1B0C] shadow-[0_4px_0_#2F1B0C] font-extrabold text-sm">
                                Continue to Shard Drop &rarr;
                              </button>
                            )}
                          </div>
                        )}

                        {/* STEP 3/6: Interactive Collect Shards */}
                        {resolutionStep === 3 && (
                          <div className="flex flex-col items-center gap-2.5 py-1 text-center">
                            <h2
                              className="text-lg sm:text-xl font-black text-[#2F1B0C]"
                              style={{fontFamily: getConfig('fontFamily')}}>
                              Step 3/6 · Aether Shard Drop
                            </h2>
                            <div className="flex items-center gap-3">
                              <img
                                src="assets/images/aether_shard.png"
                                alt="Aether Shard"
                                className={`w-12 h-14 object-contain ${
                                  CRUCIBLE_TRACK[getScoringSpace(human)]
                                    ?.sparkle
                                    ? 'animate-shard-float'
                                    : 'opacity-45 grayscale'
                                }`}
                              />
                              <div className="text-left">
                                <div className="text-sm sm:text-base font-black text-[#6B21A8]">
                                  {stepCompleted[3]
                                    ? human.roundSparkleShards > 0
                                      ? `Collected +${human.roundSparkleShards} Shard${
                                          human.roundSparkleShards > 1 ? 's' : ''
                                        }!`
                                      : 'No Sparkle Spot Reached'
                                    : CRUCIBLE_TRACK[getScoringSpace(human)]
                                        ?.sparkle
                                    ? 'Sparkle Spot Reached!'
                                    : 'Not on a Sparkle Spot'}
                                </div>
                                <div className="text-xs font-bold text-[#5C3B1E]">
                                  Table Shards: {human.aetherShards}
                                </div>
                              </div>
                            </div>
                            {!stepCompleted[3] ? (
                              <button
                                onClick={handleCollectShards}
                                autoFocus
                                className="w-full min-h-[48px] px-4 py-2 rounded-xl bg-[#7E22CE] hover:bg-[#6B21A8] text-[#F8EDD4] border-2 border-[#2F1B0C] shadow-[0_4px_0_#2F1B0C] font-extrabold text-sm">
                                Collect Shards
                              </button>
                            ) : (
                              <button
                                onClick={() => setResolutionStep(4)}
                                autoFocus
                                className="w-full min-h-[48px] px-4 py-2 rounded-xl bg-[#166534] hover:bg-[#15803D] text-[#F8EDD4] border-2 border-[#2F1B0C] shadow-[0_4px_0_#2F1B0C] font-extrabold text-sm">
                                Continue to Tally VP &amp; Coins &rarr;
                              </button>
                            )}
                          </div>
                        )}

                        {/* STEP 4/6: Interactive Tally VP & Coins (or Boil-Over Choice) */}
                        {resolutionStep === 4 && (
                          <div className="flex flex-col items-center gap-2.5 text-center">
                            {human.boiledOver && (
                              <WaxSealStamp
                                label="Cauldron Boiled Over!"
                                tone="plum"
                              />
                            )}
                            <h2
                              className="text-lg sm:text-xl font-black text-[#2F1B0C]"
                              style={{fontFamily: getConfig('fontFamily')}}>
                              {human.boiledOver
                                ? 'Step 4/6 · Salvage One Yield'
                                : 'Step 4/6 · Tally VP & Coins'}
                            </h2>

                            {human.boiledOver && !stepCompleted[4] ? (
                              <div className="w-full p-2.5 rounded-xl bg-[#FAE8FF] border-2 border-[#6B21A8] flex flex-col gap-2">
                                <p className="text-xs sm:text-sm font-extrabold text-[#581C87]">
                                  Boiled over at Spot {getScoringSpace(human)}!
                                  Choose ONE reward:
                                </p>
                                <div className="grid grid-cols-2 gap-2">
                                  <button
                                    onClick={() =>
                                      handleBoilOverRewardChoice('vp')
                                    }
                                    disabled={lanActionDisabled}
                                    autoFocus
                                    className="min-h-[48px] px-3 py-2 rounded-xl bg-[#166534] hover:bg-[#15803D] text-[#F8EDD4] border-2 border-[#2F1B0C] shadow-[0_3px_0_#2F1B0C] font-extrabold text-sm">
                                    Keep +{human.roundTrackVp} VP
                                  </button>
                                  <button
                                    onClick={() =>
                                      handleBoilOverRewardChoice('coins')
                                    }
                                    disabled={lanActionDisabled}
                                    className="min-h-[48px] px-3 py-2 rounded-xl bg-[#B45309] hover:bg-[#92400E] text-[#F8EDD4] border-2 border-[#2F1B0C] shadow-[0_3px_0_#2F1B0C] font-extrabold text-sm">
                                    Keep +{human.roundTrackCoins}c
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <>
                                <div className="w-full grid grid-cols-3 gap-2">
                                  <div className="p-2 rounded-xl bg-[#EBD5AA] border-2 border-[#2F1B0C]">
                                    <div className="text-[10px] uppercase font-extrabold text-[#5C3B1E]">
                                      Spot VP
                                    </div>
                                    <div className="text-lg font-black text-[#166534]">
                                      +
                                      {human.boiledOver &&
                                      human.boilOverChosenReward === 'coins'
                                        ? 0
                                        : human.roundTrackVp}
                                    </div>
                                  </div>
                                  <div className="p-2 rounded-xl bg-[#EBD5AA] border-2 border-[#2F1B0C]">
                                    <div className="text-[10px] uppercase font-extrabold text-[#5C3B1E]">
                                      Spot Coins
                                    </div>
                                    <div className="text-lg font-black text-[#B45309]">
                                      +
                                      {human.boiledOver &&
                                      human.boilOverChosenReward === 'vp'
                                        ? 0
                                        : human.roundTrackCoins}
                                    </div>
                                  </div>
                                  <div className="p-2 rounded-xl bg-[#EBD5AA] border-2 border-[#2F1B0C]">
                                    <div className="text-[10px] uppercase font-extrabold text-[#5C3B1E]">
                                      Total VP
                                    </div>
                                    <div className="text-lg font-black text-[#2F1B0C]">
                                      {human.vp}
                                    </div>
                                  </div>
                                </div>

                                {!stepCompleted[4] ? (
                                  <button
                                    onClick={handleClaimTrackYield}
                                    autoFocus
                                    className="w-full min-h-[48px] px-4 py-2 rounded-xl bg-[#166534] hover:bg-[#15803D] text-[#F8EDD4] border-2 border-[#2F1B0C] shadow-[0_4px_0_#2F1B0C] font-extrabold text-sm">
                                    Claim +{human.roundTrackVp} VP &amp; +
                                    {human.roundTrackCoins}c
                                  </button>
                                ) : (
                                  <button
                                    onClick={() => {
                                      if (networked) {
                                        if (sendLan({action: 'done'})) gameAudio.playConfirmSelect();
                                      } else {
                                        gameAudio.playCrispClick();
                                        setResolutionStep(5);
                                      }
                                    }}
                                    disabled={lanActionDisabled || lanDone}
                                    autoFocus
                                    className="w-full min-h-[48px] px-4 py-2 rounded-xl bg-[#A32020] hover:bg-[#7F1D1D] text-[#F8EDD4] border-2 border-[#2F1B0C] shadow-[0_4px_0_#2F1B0C] font-extrabold text-sm flex items-center justify-center gap-2">
                                    <Package size={17} />
                                    {lanDone ? 'Waiting for brewers' : networked
                                      ? (currentRound >= totalRounds ? 'Final Guild Scoring' : 'Ready for Bazaar Market')
                                      : 'Visit Bazaar Market →'}
                                  </button>
                                )}
                              </>
                            )}
                          </div>
                        )}

                        {/* STEP 6/6: Shard Upgrades & Next Round */}
                        {resolutionStep === 6 && (
                          <div className="flex flex-col items-center gap-2.5 text-center">
                            <h2
                              className="text-lg sm:text-xl font-black text-[#2F1B0C]"
                              style={{fontFamily: getConfig('fontFamily')}}>
                              Step 6/6 · Shard Upgrades &amp; Cleanup
                            </h2>

                            <div className="w-full p-2.5 rounded-xl bg-[#EBD5AA] border-2 border-[#2F1B0C] flex flex-col gap-2">
                              <div className="flex items-center justify-center gap-2 text-xs font-extrabold text-[#6B21A8]">
                                <img
                                  src="assets/images/aether_shard.png"
                                  alt="Aether Shard"
                                  className="w-5 h-6 object-contain"
                                />
                                <span>
                                  Table Shards: {human.aetherShards} ({shardCost}{' '}
                                  each)
                                </span>
                              </div>

                              <div className="grid grid-cols-2 gap-2">
                                <button
                                  onClick={() => handleSpendShards('ladle')}
                                  disabled={
                                    lanActionDisabled || lanDone || human.aetherShards < shardCost ||
                                    human.ladleOffset >= maxSlot - 1
                                  }
                                  className="min-h-[48px] px-2.5 py-2 rounded-xl bg-[#B45309] hover:bg-[#92400E] disabled:opacity-45 text-[#F8EDD4] border-2 border-[#2F1B0C] shadow-[0_3px_0_#2F1B0C] font-extrabold text-xs">
                                  +1 Start Drop · Spot {human.ladleOffset}
                                </button>

                                <button
                                  onClick={() => handleSpendShards('flask')}
                                  disabled={
                                    lanActionDisabled || lanDone || human.aetherShards < shardCost ||
                                    human.flaskFull
                                  }
                                  className="min-h-[48px] px-2.5 py-2 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] disabled:opacity-45 text-[#F8EDD4] border-2 border-[#2F1B0C] shadow-[0_3px_0_#2F1B0C] font-extrabold text-xs flex items-center justify-center gap-1">
                                  <Sparkles size={14} />
                                  {human.flaskFull
                                    ? 'Flask Full'
                                    : 'Refill Flask'}
                                </button>
                              </div>
                            </div>

                            {!!lanSnapshot?.self?.marketResults.length && (
                              <div className="w-full rounded-xl border border-[#B9935A] bg-[#F8EDD4] px-3 py-2 text-xs font-bold">
                                <p>Bazaar order</p>
                                {lanSnapshot.self.marketResults.map(({id, fulfilled, cost}) => {
                                  const offer = marketOffersById.get(id)!;
                                  return <p key={id}>{INGREDIENT_META[offer.family].name} {offer.value} · {fulfilled ? cost + 'c' : 'Sold out'}</p>;
                                })}
                              </div>
                            )}
                            <p className="text-xs font-bold text-[#5C3B1E]">
                              {currentRound >= totalRounds
                                ? 'Final Round: Leftover Coins (5:1) & Shards (2:1) convert to VP.'
                                : 'Chips sweep back to pouches & Tail-Wind clears for next round.'}
                            </p>

                            <button
                              onClick={handleAdvanceRound}
                              disabled={lanActionDisabled || lanDone}
                              autoFocus
                              className="w-full min-h-[48px] px-4 py-2 rounded-xl bg-[#A32020] hover:bg-[#7F1D1D] text-[#F8EDD4] border-2 border-[#2F1B0C] shadow-[0_4px_0_#2F1B0C] font-extrabold text-sm sm:text-base">
                              {lanDone ? 'Waiting for brewers' : currentRound >= totalRounds
                                ? 'Final Guild Scoring'
                                : `Next Round (Round ${currentRound + 1})`}
                            </button>
                          </div>
                        )}
                      </div>
                    </TabletopScrollCard>
                  </div>
                )}
            </div>

            {/* BOTTOM TABLETOP CONTROLS BAR — Pure Physical Props on the Oak Table (Safe >=64px hitboxes, zero cauldron overlap!) */}
            <div
              ref={bottomControlsRef}
              className="relative z-20 w-full flex items-end justify-between gap-2 px-2 sm:px-3 pb-[max(4px,env(safe-area-inset-bottom))] shrink-0 pointer-events-none">
              {/* Mobile Bottom-Left (< 768px): Standalone Potion Flask Prop */}
              <button
                type="button"
                onClick={handleUseCoolantFlask}
                disabled={!canFlask || lanActionDisabled || (networked && !!dewbellPeekTokensRef.current)}
                aria-label={
                  human?.boiledOver
                    ? 'Coolant Flask Locked — Boiled Over'
                    : human?.flaskFull
                    ? canFlask
                      ? 'Coolant Flask Ready — Tap to cool Soot'
                      : 'Coolant Flask Ready'
                    : 'Coolant Flask Empty'
                }
                title="Coolant Stabilizer Flask"
                className={`md:hidden pointer-events-auto relative bg-transparent border-0 shadow-none p-0 flex flex-col items-center justify-end shrink-0 min-w-[64px] min-h-[64px] transition-transform focus:outline-none ${
                  canFlask
                    ? 'cursor-pointer hover:scale-105 active:scale-95 active:translate-y-1'
                    : 'cursor-not-allowed'
                }`}>
                {human?.flaskFull && !human?.boiledOver && (
                  <>
                    <div
                      aria-hidden="true"
                      className={`pointer-events-none absolute inset-x-0 bottom-3 top-1 rounded-full blur-lg ${
                        canFlask
                          ? 'bg-[#38BDF8]/80 animate-pulse'
                          : 'bg-[#38BDF8]/35'
                      }`}
                    />
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute bottom-7 left-1/3 w-1.5 h-1.5 rounded-full bg-[#E0F2FE]/90 z-20 animate-crest-bubble"
                    />
                  </>
                )}
                <img
                  src="assets/images/coolant_flask.png"
                  alt=""
                  draggable={false}
                  style={{
                    aspectRatio: String(
                      getConfig('assetCoolantFlaskAspectRatio'),
                    ),
                  }}
                  className={`relative z-10 h-[78px] sm:h-[112px] [@media(max-height:450px)]:h-[64px] w-auto object-contain ${
                    human?.flaskFull && !human?.boiledOver
                      ? `animate-flask-bob drop-shadow-[0_8px_10px_rgba(24,12,4,0.58)] ${
                          canFlask
                            ? 'brightness-110 drop-shadow-[0_0_14px_rgba(56,189,248,0.9)]'
                            : ''
                        }`
                      : 'grayscale opacity-45 drop-shadow-[0_4px_4px_rgba(24,12,4,0.3)]'
                  }`}
                />
                <span
                  className={`relative z-20 -mt-2 px-1.5 py-[1px] rounded-sm border border-[#2F1B0C]/85 text-[8.5px] sm:text-[10px] font-bold leading-tight whitespace-nowrap -rotate-2 shadow-[0_1px_0_rgba(47,27,12,0.45)] ${
                    human?.boiledOver
                      ? 'bg-[#F3E8FF] text-[#6B21A8]'
                      : canFlask
                      ? 'bg-[#FEF08A] text-[#2F1B0C]'
                      : human?.flaskFull
                      ? 'bg-[#F8EDD4]/95 text-[#0C4A6E]'
                      : 'bg-[#EBD5AA]/85 text-[#5C3B1E]'
                  }`}>
                  {human?.boiledOver
                    ? 'Locked'
                    : human?.flaskFull
                    ? canFlask
                      ? 'Cool Soot!'
                      : 'Flask Ready'
                    : 'Empty'}
                </span>
              </button>

              {/* BOTTOM-CENTER: Compact Start Drop / Tail-Wind Marker Readout + Crimson Wax-Seal "STOP" Stamp */}
              <div className="flex-1 flex flex-col items-center justify-end gap-1 pb-0.5">
                {gameState.status === 'PLAYING' && viewedPlayer && (
                  <div
                    ref={markerReadoutRef}
                    className="pointer-events-auto inline-flex flex-wrap items-center justify-center gap-1.5 px-2.5 py-0.5 rounded-full border-[1.5px] border-[#2F1B0C] shadow-[0_2px_0_#2F1B0C] text-[10px] sm:text-[11px] font-extrabold tabular-nums text-[#2F1B0C] whitespace-nowrap"
                    style={{
                      background:
                        'linear-gradient(180deg, #FAF0D7 0%, #E8D0A0 100%)',
                    }}>
                    <span className="inline-flex items-center gap-1">
                      <span
                        aria-hidden="true"
                        className="w-2.5 h-2.5 rounded-full border border-[#2F1B0C] bg-[radial-gradient(circle_at_35%_30%,#FEF08A,#D4A24C_60%,#854D0E)] shrink-0"
                      />
                      <span>Start Drop: Spot {viewedPlayer.ladleOffset}</span>
                    </span>
                    {viewedPlayer.tailwindOffset > 0 && (
                      <>
                        <span className="opacity-45">·</span>
                        <span className="inline-flex items-center gap-1 text-[#0369A1] font-black">
                          <span
                            aria-hidden="true"
                            className="w-2.5 h-2.5 rounded-full border border-[#2F1B0C] bg-[radial-gradient(circle_at_35%_30%,#BAE6FD,#0EA5E9_65%,#0369A1)] shrink-0"
                          />
                          <span>
                            Tail-Wind: +{viewedPlayer.tailwindOffset} &rarr; Spot{' '}
                            {Math.min(
                              maxSlot,
                              viewedPlayer.ladleOffset +
                                viewedPlayer.tailwindOffset,
                            )}
                          </span>
                        </span>
                      </>
                    )}
                  </div>
                )}
                <button
                  ref={stopBtnRef}
                  type="button"
                  onClick={handleStopBrewing}
                  disabled={!canStopNow}
                  aria-label="Stop Brewing and lock in current cauldron spot"
                  title="Stop Brewing"
                  className={`group pointer-events-auto relative bg-transparent border-0 shadow-none p-0 flex flex-col items-center justify-center min-w-[64px] min-h-[64px] transition-all focus:outline-none ${
                    canStopNow
                      ? 'cursor-pointer hover:scale-105 active:translate-y-1 active:scale-95'
                      : 'cursor-not-allowed opacity-60 saturate-50'
                  }`}>
                  <svg
                    viewBox="0 0 112 112"
                    aria-hidden="true"
                    className="w-[70px] h-[70px] sm:w-[88px] sm:h-[88px] [@media(max-height:450px)]:w-[64px] [@media(max-height:450px)]:h-[64px] overflow-visible"
                    style={{
                      filter: canStopNow
                        ? 'drop-shadow(0 5px 0 #4A080C) drop-shadow(0 9px 12px rgba(32,12,6,0.52))'
                        : 'drop-shadow(0 3px 0 #3A2414)',
                    }}>
                    <defs>
                      <radialGradient id="stopWaxGrad" cx="38%" cy="32%" r="68%">
                        <stop offset="0%" stopColor="#F87171" />
                        <stop offset="35%" stopColor="#DC2626" />
                        <stop offset="78%" stopColor="#991B1B" />
                        <stop offset="100%" stopColor="#5B0B10" />
                      </radialGradient>
                      <linearGradient id="stopGoldRim" x1="0" y1="0" x2="1" y2="1">
                        <stop offset="0%" stopColor="#FEF08A" />
                        <stop offset="50%" stopColor="#F59E0B" />
                        <stop offset="100%" stopColor="#B45309" />
                      </linearGradient>
                    </defs>
                    {/* Organic 16-lobe scalloped wax-seal silhouette */}
                    <path
                      d="M56 4 C62 4, 65 9, 71 7 C77 6, 82 11, 86 15 C91 18, 97 19, 98 25 C100 31, 106 34, 105 40 C105 46, 109 50, 108 56 C109 62, 105 66, 105 72 C106 78, 100 81, 98 87 C97 93, 91 94, 86 97 C82 101, 77 106, 71 105 C65 103, 62 108, 56 108 C50 108, 47 103, 41 105 C35 106, 30 101, 26 97 C21 94, 15 93, 14 87 C12 81, 6 78, 7 72 C7 66, 3 62, 4 56 C3 50, 7 46, 7 40 C6 34, 12 31, 14 25 C15 19, 21 18, 26 15 C30 11, 35 6, 41 7 C47 9, 50 4, 56 4 Z"
                      fill="url(#stopWaxGrad)"
                      stroke="#2F1B0C"
                      strokeWidth="3"
                    />
                    {/* Recessed inner wax stamp dish + gold filigree ring */}
                    <circle
                      cx="56"
                      cy="56"
                      r="39"
                      fill="#7F1D1D"
                      stroke="url(#stopGoldRim)"
                      strokeWidth="3"
                    />
                    <circle
                      cx="56"
                      cy="56"
                      r="33.5"
                      fill="none"
                      stroke="#FEF08A"
                      strokeWidth="1.2"
                      strokeDasharray="3 3"
                      opacity="0.75"
                    />
                    {/* Glossy wax highlight arc */}
                    <path
                      d="M27 36 C34 22, 52 17, 70 21"
                      fill="none"
                      stroke="#FFFDF5"
                      strokeWidth="3"
                      strokeLinecap="round"
                      opacity="0.35"
                    />
                    {/* Embossed STOP lettering */}
                    <text
                      x="56"
                      y="59"
                      textAnchor="middle"
                      dominantBaseline="middle"
                      fill="#FEF3C7"
                      stroke="#3A2414"
                      strokeWidth="2.4"
                      paintOrder="stroke"
                      style={{
                        fontFamily: "'Cinzel Decorative', Georgia, serif",
                        fontWeight: 900,
                        fontSize: '23px',
                        letterSpacing: '1.5px',
                      }}>
                      STOP
                    </text>
                  </svg>
                </button>
              </div>

              {/* Mobile Bottom-Right (< 768px): Standalone Velvet Pouch Prop (Commit-on-draw toss anywhere!) */}
              <button
                ref={mobilePouchBtnRef}
                type="button"
                key={`mob-pouch-${pouchSquishKey}`}
                onPointerDown={startPouchDrag}
                onClick={(event) => {if (networked && event.detail === 0) handleDrawToken();}}
                onContextMenu={(e) => e.preventDefault()}
                disabled={!canDrawNow}
                style={{WebkitTouchCallout: 'none'}}
                aria-label={`Drag ingredient handful from Velvet Pouch (${human?.remainingPouch.length ?? 0} remaining)`}
                title="Drag a handful of ingredients from your Velvet Pouch and release to toss into the Cauldron!"
                className={`md:hidden pointer-events-auto relative touch-none select-none bg-transparent border-0 shadow-none p-0 flex flex-col items-center justify-end shrink-0 min-w-[64px] min-h-[64px] transition-transform focus:outline-none ${
                  canDrawNow
                    ? 'cursor-grab active:cursor-grabbing hover:scale-105 animate-pouch-hover'
                    : 'cursor-not-allowed opacity-60 grayscale-[35%]'
                } ${pouchSquishKey > 0 ? 'animate-pouch-squish' : ''}`}>
                {draggedHandful && canReturnDrawnChip && (
                  <>
                    <div
                      aria-hidden="true"
                      className={`pointer-events-none absolute -inset-2 rounded-full blur-md transition-opacity ${
                        draggedHandful.isOverPouch
                          ? 'bg-[#C084FC]/90 opacity-100 animate-pulse'
                          : 'bg-[#A855F7]/65 opacity-85 animate-pulse'
                      }`}
                    />
                    <span className="pointer-events-none absolute -top-4 left-1/2 -translate-x-1/2 z-30 px-2 py-0.5 rounded-full bg-[#6B21A8] border-2 border-[#F8EDD4] text-[#F8EDD4] text-[9.5px] font-black whitespace-nowrap shadow-md">
                      Return
                    </span>
                  </>
                )}
                <img
                  src="assets/images/velvet_pouch.png"
                  alt=""
                  draggable={false}
                  style={{
                    aspectRatio: String(
                      getConfig('assetVelvetPouchAspectRatio'),
                    ),
                  }}
                  className="relative z-10 w-[90px] sm:w-[130px] [@media(max-height:450px)]:w-[72px] h-auto object-contain drop-shadow-[0_9px_11px_rgba(24,12,4,0.62)]"
                />
                {/* Small hanging brass drawstring tag */}
                <span
                  className="relative z-20 -mt-3 px-2 py-[2px] rounded-full border-[1.5px] border-[#2F1B0C] shadow-[0_1.5px_0_#2F1B0C] text-[9.5px] sm:text-[11px] font-black tabular-nums text-[#2F1B0C] whitespace-nowrap flex items-center gap-1 rotate-2"
                  style={{
                    background:
                      'linear-gradient(180deg, #F8EDD4 0%, #D4A24C 100%)',
                  }}>
                  <span className="w-1.5 h-1.5 rounded-full bg-[#2F1B0C]/70 shrink-0" />
                  <span>{human?.remainingPouch.length ?? 0}</span>
                  <span
                    className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                      (bustOdds?.bustProbability ?? 0) >= 35
                        ? 'bg-[#A32020]'
                        : 'bg-[#166534]'
                    }`}
                  />
                  <span
                    className={
                      (bustOdds?.bustProbability ?? 0) >= 35
                        ? 'text-[#7F1D1D]'
                        : 'text-[#14532D]'
                    }>
                    {bustOdds?.bustProbability ?? 0}%
                  </span>
                </span>
              </button>
            </div>
          </section>

          {/* RIGHT ZONE (Desktop >= 768px): Clear Open Top-Right Workbench + Lower-Right Soot Pressure Gauge & Velvet Draw Bag */}
          <aside className="hidden md:flex w-[152px] lg:w-[186px] xl:w-[206px] shrink-0 flex-col items-center justify-end gap-2 lg:gap-3 py-1">
            <SootThermometerGauge
              sootSum={viewedPlayer?.sootSum ?? 0}
              sootLimit={sootLimit}
              boiledOver={Boolean(viewedPlayer?.boiledOver)}
            />

            {/* BOTTOM-RIGHT CORNER STANDALONE BURLAP & VELVET BAGGIE PROP (160px+ wide, Commit-on-draw toss!) */}
            <div className="w-full flex justify-center shrink-0 pb-1">
              <button
                ref={desktopPouchBtnRef}
                type="button"
                key={`desk-pouch-${pouchSquishKey}`}
                onPointerDown={startPouchDrag}
                onClick={(event) => {if (networked && event.detail === 0) handleDrawToken();}}
                onContextMenu={(e) => e.preventDefault()}
                disabled={!canDrawNow}
                style={{WebkitTouchCallout: 'none'}}
                aria-label={`Drag ingredient handful from Velvet Pouch (${human?.remainingPouch.length ?? 0} remaining)`}
                title="Press & drag a handful of ingredients from your Velvet Pouch and release to toss into the Cauldron!"
                className={`group relative touch-none select-none bg-transparent border-0 shadow-none p-0 flex flex-col items-center justify-end transition-transform focus:outline-none ${
                  canDrawNow
                    ? 'cursor-grab active:cursor-grabbing hover:scale-105 animate-pouch-hover'
                    : 'cursor-not-allowed opacity-60 grayscale-[35%]'
                } ${pouchSquishKey > 0 ? 'animate-pouch-squish' : ''}`}>
                {draggedHandful && canReturnDrawnChip && (
                  <>
                    <div
                      aria-hidden="true"
                      className={`pointer-events-none absolute -inset-3 rounded-full blur-lg transition-opacity ${
                        draggedHandful.isOverPouch
                          ? 'bg-[#C084FC]/90 opacity-100 animate-pulse'
                          : 'bg-[#A855F7]/65 opacity-85 animate-pulse'
                      }`}
                    />
                    <span className="pointer-events-none absolute -top-3 left-1/2 -translate-x-1/2 z-30 px-2.5 py-0.5 rounded-full bg-[#6B21A8] border-2 border-[#F8EDD4] text-[#F8EDD4] text-[11px] font-black whitespace-nowrap shadow-[0_2px_0_#2F1B0C]">
                      Return
                    </span>
                  </>
                )}
                <img
                  src="assets/images/velvet_pouch.png"
                  alt=""
                  draggable={false}
                  style={{
                    aspectRatio: String(
                      getConfig('assetVelvetPouchAspectRatio'),
                    ),
                  }}
                  className="relative z-10 w-[144px] lg:w-[162px] xl:w-[184px] [@media(max-height:450px)]:w-[96px] h-auto object-contain drop-shadow-[0_14px_16px_rgba(24,12,4,0.65)]"
                />
                {/* Small hanging brass tag on the drawstring cord (no button box, no [Space] badge!) */}
                <span
                  className="relative z-20 -mt-5 px-2.5 py-0.5 rounded-full border-2 border-[#2F1B0C] shadow-[0_2px_0_#2F1B0C] flex items-center gap-1.5 text-[11px] font-black tabular-nums text-[#2F1B0C] whitespace-nowrap rotate-2"
                  style={{
                    background:
                      'linear-gradient(180deg, #F8EDD4 0%, #D4A24C 100%)',
                  }}>
                  <span className="w-1.5 h-1.5 rounded-full bg-[#2F1B0C]/75 shrink-0" />
                  <span>{human?.remainingPouch.length ?? 0} left</span>
                  <span
                    className={`w-2 h-2 rounded-full border border-[#2F1B0C]/60 shrink-0 ${
                      (bustOdds?.bustProbability ?? 0) >= 35
                        ? 'bg-[#A32020]'
                        : 'bg-[#166534]'
                    }`}
                  />
                  <span
                    className={
                      (bustOdds?.bustProbability ?? 0) >= 35
                        ? 'text-[#7F1D1D]'
                        : 'text-[#14532D]'
                    }>
                    {bustOdds?.bustProbability ?? 0}%
                  </span>
                </span>
              </button>
            </div>
          </aside>

          {/* STEP 5: ATMOSPHERIC MEDIEVAL MARKETPLACE — APOTHECARY MARKET STANDS */}
          {gameState.status === 'PLAYING' &&
            roundPhase === 'RESOLUTION' &&
            resolutionStep === 5 &&
            !isGameMenuOpen &&
            !isHowToPlayOpen &&
            human && (
              <div className="absolute inset-x-1 sm:inset-x-4 inset-y-1 sm:inset-y-2 z-30 flex items-center justify-center pointer-events-auto">
                <MedievalMarketplaceModal ariaLabel="Step 5 · Apothecary Market Stands">
                  {/* Weathered Oak Eaves Header */}
                  <div
                    className="shrink-0 px-3 sm:px-6 pt-3 pb-2 [@media(max-height:450px)]:py-1.5 border-b-2 border-[#2F1B0C] flex flex-wrap items-center justify-between gap-2 shadow-md tabular-nums"
                    style={{
                      background:
                        'linear-gradient(180deg, #5A361C 0%, #3C2312 100%)',
                    }}>
                    <div className="flex flex-col min-w-0">
                      <div className="flex flex-wrap items-baseline gap-x-2">
                        <h2
                          className="text-sm sm:text-base md:text-lg font-black text-[#F8EDD4] leading-tight"
                          style={{
                            fontFamily: getConfig('fontFamily'),
                            textShadow: '0 2px 0 #2F1B0C',
                          }}>
                          Step 5/6 · Apothecary Market
                        </h2>
                      </div>
                      <span className="text-[10.5px] sm:text-xs font-bold text-[#EBD5AA] leading-tight">
                        {currentRound >= totalRounds
                          ? 'Final Round: Unspent Coins convert 5:1 to VP.'
                          : networked ? `Rank up to ${maxBuys} requests. The Bazaar fills orders together.` : `Buy up to ${maxBuys} ingredient colors`}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 pr-1 relative">
                      {rivalPurchaseToast && (
                        <div
                          role="status"
                          className="px-2.5 py-0.5 rounded-full bg-[#3C2312] border border-[#D4A24C] text-[#F8EDD4] text-[10.5px] font-extrabold flex items-center gap-1 shadow animate-pulse max-w-full">
                          <Sparkles size={11} className="shrink-0 text-[#D4A24C]" />
                          <span className="truncate">{rivalPurchaseToast}</span>
                        </div>
                      )}

                      {marketFlights.map((mf) => (
                        <div
                          key={mf.id}
                          className="absolute right-4 -bottom-3 pointer-events-none animate-chip-pouch z-30">
                          <IngredientTokenChip
                            family={mf.family}
                            value={mf.value}
                            size={28}
                          />
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Scrollable Stands Viewport */}
                  <div className="flex-1 min-h-0 overflow-y-auto touch-auto p-2 sm:p-3">
                    <BazaarMarketStands
                      mode={lanDone ? "peek" : "buy"}
                      stageOrders={networked}
                      interactionDisabled={lanActionDisabled}
                      currentRound={currentRound}
                      currentForecast={currentForecast}
                      recipeSet={recipeSet}
                      coins={cartBalance}
                      marketStock={marketStockRef.current}
                      boughtFamilies={human.marketBuysThisRound}
                      maxBuys={maxBuys}
                      onBuyOffer={handleBuyMarketOffer}
                    />
                  </div>

                  {/* Sticky Bottom Oak Counter Strip: Shopping Cart Footer */}
                  <div
                    className="shrink-0 px-2.5 sm:px-4 py-2 [@media(max-height:450px)]:py-1.5 border-t-2 border-[#2F1B0C] flex flex-wrap items-center justify-between gap-2 shadow-[inset_0_2px_6px_rgba(0,0,0,0.35)] tabular-nums"
                    style={{
                      background:
                        'linear-gradient(180deg, #5A361C 0%, #3C2312 100%)',
                    }}>
                    {/* Left: Remaining Coins + Purchase Slots w/ Working Undo X */}
                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                      <span className="px-2.5 py-1 rounded-xl bg-[#F8EDD4] border-2 border-[#2F1B0C] text-[#2F1B0C] text-xs sm:text-sm font-black inline-flex items-center gap-1.5 shadow-[0_2px_0_#2F1B0C]">
                        <span className="w-3 h-3 rounded-full bg-[radial-gradient(circle_at_35%_30%,#F8EDD4,#D4A24C_70%,#9A6D29)] border border-[#2F1B0C] shrink-0" />
                        <span>{cartBalance}c</span>
                      </span>

                      <div
                        key={`cart-slots-${pouchSquishKey}`}
                        className={`flex items-center gap-1.5 px-2 py-1 rounded-xl bg-[#F8EDD4]/95 border-2 border-[#2F1B0C] shadow-[0_2px_0_#2F1B0C] ${
                          pouchSquishKey > 0 ? 'animate-pouch-squish' : ''
                        }`}>
                        <span className="text-[10.5px] sm:text-xs font-black text-[#2F1B0C] whitespace-nowrap">
                          {human.marketBuysThisRound.length}/{maxBuys} colors:
                        </span>
                        <div className="flex items-center gap-1.5">
                          {Array.from({length: maxBuys}, (_, slotIdx) => {
                            const item = human.marketCartThisRound[slotIdx];
                            if (!item) {
                              return (
                                <span
                                  key={`empty-slot-${slotIdx}`}
                                  aria-label="Empty purchase slot"
                                  className="w-8 h-8 rounded-full border-2 border-dashed border-[#B9935A] bg-[#EBD5AA]/80 inline-flex items-center justify-center text-[10px] font-bold text-[#5C3B1E]">
                                  +
                                </span>
                              );
                            }
                            const itemMeta = INGREDIENT_META[item.family];
                            return (
                              <div
                                key={item.tokenUid}
                                className="relative inline-flex items-center gap-1 pl-0.5 pr-1 py-0.5 rounded-full bg-[#DCFCE7] border-[1.5px] border-[#166534] shadow-sm">
                                <ClusteredIngredientToken
                                  family={item.family}
                                  value={item.value}
                                  size={28}
                                />
                                <button
                                  type="button"
                                  disabled={lanActionDisabled || lanDone}
                                  onClick={() =>
                                    handleUndoMarketCartItem(item.tokenUid)
                                  }
                                  aria-label={networked ? `Remove ${itemMeta.name} ${item.value}` : `Undo ${itemMeta.name} ${item.value} (+${item.costPaid}c refund)`}
                                  title={networked ? `Remove ${itemMeta.name} ${item.value}` : `Undo ${itemMeta.name} (${item.value}) · Refund ${item.costPaid}c`}
                                  className="w-6 h-6 rounded-full bg-[#A32020] hover:bg-[#7F1D1D] text-[#F8EDD4] border border-[#2F1B0C] flex items-center justify-center shadow-sm active:scale-90 transition-transform">
                                  <X size={13} strokeWidth={3} />
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>

                    {lanSnapshot?.self?.cart.length === 2 && (
                      <button type="button" disabled={lanActionDisabled || lanDone}
                        onClick={() => sendLan({action: 'cart', offers: [...lanSnapshot.self!.cart].reverse()})}
                        className="min-h-[40px] rounded-xl border-2 border-[#2F1B0C] bg-[#F8EDD4] px-3 text-xs font-black text-[#2F1B0C]">
                        Swap Priority
                      </button>
                    )}
                    {/* Right: Prominent Finish Shopping CTA (>= 48px height) */}
                    <button
                      type="button"
                      disabled={lanActionDisabled || lanDone}
                      onClick={() => {
                        if (networked) {
                          if (sendLan({action: 'lockCart'})) gameAudio.playConfirmSelect();
                          return;
                        }
                        executeAiStep5MarketPurchases();
                        gameAudio.playCrispClick();
                        setResolutionStep(6);
                      }}
                      autoFocus
                      className="flex-1 sm:flex-initial min-w-[168px] min-h-[48px] [@media(max-height:450px)]:min-h-[40px] px-5 py-2 [@media(max-height:450px)]:py-1.5 rounded-xl bg-[#166534] hover:bg-[#15803D] text-[#F8EDD4] border-2 border-[#2F1B0C] shadow-[0_3.5px_0_#2F1B0C] active:translate-y-[1px] font-extrabold text-sm flex items-center justify-center gap-2 transition-all">
                      <Sparkles size={17} />
                      <span>{lanDone ? 'Order Locked' : 'Finish Shopping →'}</span>
                    </button>
                  </div>
                </MedievalMarketplaceModal>
              </div>
            )}
        </main>
      )}

      {/* FLOATING DRAGGED HANDFUL OVERLAY (1..4 distinct illustrated ingredients in grip) */}
      {draggedHandful && (
        <div
          ref={dragOverlayElRef}
          style={{
            position: 'fixed',
            left: 0,
            top: 0,
            transform: `translate3d(${dragPointerPosRef.current.x}px, ${dragPointerPosRef.current.y}px, 0) translate(-50%, -50%)`,
            zIndex: 60,
          }}
          className="pointer-events-none">
          {draggedHandful.token ? (
            <HandfulCluster
              family={draggedHandful.token.family}
              value={draggedHandful.token.value}
              isOverCauldron={draggedHandful.isOverCauldron}
              canReturnToPouch={canReturnDrawnChip}
              isOverPouch={draggedHandful.isOverPouch}
            />
          ) : (
            <span className="grid h-12 w-12 place-items-center rounded-full border-2 border-[#D4A24C] bg-[#5A361C] text-xl font-black text-[#F8EDD4] shadow-lg" aria-label="Hidden ingredient">?</span>
          )}
        </div>
      )}

      {/* SMOOTH SWOOSH-BACK ANIMATION WHEN RELEASED OUTSIDE CAULDRON */}
      {returningHandfuls.map((rh) => (
        <div
          key={rh.id}
          style={{
            position: 'fixed',
            left: 0,
            top: 0,
            zIndex: 58,
            transform: rh.active
              ? `translate3d(${rh.toX}px, ${rh.toY}px, 0) translate(-50%, -50%) scale(0.35)`
              : `translate3d(${rh.fromX}px, ${rh.fromY}px, 0) translate(-50%, -50%) scale(1)`,
            opacity: rh.active ? 0.15 : 1,
            transition:
              'transform 240ms cubic-bezier(0.22, 1, 0.36, 1), opacity 240ms ease-out',
          }}
          className="pointer-events-none">
          <HandfulCluster
            family={rh.token.family}
            value={rh.token.value}
            isOverCauldron={false}
          />
        </div>
      ))}

      {/* FORECAST PEEK PARCHMENT */}
      {isForecastPeekOpen && currentForecast && (
        <TabletopDialog zIndex={48} maxWidthClass="max-w-sm">
          <TabletopScrollCard
            accent="crimson"
            className="max-w-sm p-5 [@media(max-height:450px)]:p-3 text-center">
            <div className="flex flex-col items-center gap-3 [@media(max-height:450px)]:gap-1.5 tabular-nums">
              <WaxSealStamp
                label={`Round ${currentRound} Forecast`}
                tone="crimson"
              />
              <h3
                className="text-xl font-black text-[#2F1B0C]"
                style={{fontFamily: getConfig('fontFamily')}}>
                {currentForecast.title}
              </h3>
              <p className="text-sm font-semibold text-[#5C3B1E]">
                {currentForecast.description}
              </p>
              <button
                onClick={() => setIsForecastPeekOpen(false)}
                autoFocus
                className="w-full min-h-[48px] rounded-xl bg-[#5A361C] hover:bg-[#482A16] text-[#F8EDD4] border-2 border-[#2F1B0C] shadow-[0_3px_0_#2F1B0C] font-extrabold text-sm">
                Close Scroll
              </button>
            </div>
          </TabletopScrollCard>
        </TabletopDialog>
      )}

      {/* PEEKABLE MEDIEVAL MARKETPLACE — APOTHECARY MARKET REFERENCE */}
      {isMarketPeekOpen && gameState.status === 'PLAYING' && human && (
        <TabletopDialog zIndex={44} maxWidthClass="max-w-[1220px]">
          <MedievalMarketplaceModal
            ariaLabel="Apothecary Market Stands"
            className="!max-h-[calc(100dvh-24px)]">
            <div
              className="shrink-0 px-3 sm:px-6 pt-3 pb-2 border-b-2 border-[#2F1B0C] flex flex-wrap items-center justify-between gap-2 shadow-md tabular-nums"
              style={{
                background:
                  'linear-gradient(180deg, #5A361C 0%, #3C2312 100%)',
              }}>
              <div className="min-w-0">
                <h2
                  className="text-base sm:text-lg font-black text-[#F8EDD4] leading-tight"
                  style={{
                    fontFamily: getConfig('fontFamily'),
                    textShadow: '0 2px 0 #2F1B0C',
                  }}>
                  Apothecary Market Stands
                </h2>
                <p className="text-[11px] font-bold text-[#EBD5AA]">
                  Preview stands &amp; live stock (opens in Step 5).
                </p>
              </div>
              <span className="px-2.5 py-1 rounded-xl bg-[#F8EDD4] border-2 border-[#2F1B0C] text-[#2F1B0C] text-xs font-black inline-flex items-center gap-1.5 shadow-[0_2px_0_#2F1B0C]">
                <span className="w-2.5 h-2.5 rounded-full bg-[#D4A24C] border border-[#2F1B0C]" />
                {human.coins} Coins
              </span>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto touch-auto p-2 sm:p-3 max-h-[68dvh]">
              <BazaarMarketStands
                mode="peek"
                currentRound={currentRound}
                currentForecast={currentForecast}
                recipeSet={recipeSet}
                coins={human.coins}
                marketStock={marketStockRef.current}
                boughtFamilies={human.marketBuysThisRound}
                maxBuys={maxBuys}
              />
            </div>

            <div
              className="shrink-0 px-3 py-2 border-t-2 border-[#2F1B0C]"
              style={{
                background:
                  'linear-gradient(180deg, #5A361C 0%, #3C2312 100%)',
              }}>
              <button
                onClick={() => {
                  gameAudio.playCrispClick();
                  setIsMarketPeekOpen(false);
                }}
                autoFocus
                className="w-full min-h-[48px] px-4 py-2 rounded-xl bg-[#A32020] hover:bg-[#7F1D1D] text-[#F8EDD4] border-2 border-[#2F1B0C] shadow-[0_3px_0_#2F1B0C] font-extrabold text-sm">
                Return to Crucible
              </button>
            </div>
          </MedievalMarketplaceModal>
        </TabletopDialog>
      )}

      {/* MOBILE POUCH BREAKDOWN DRAWER/SCROLL */}
      {isPouchModalOpen && bustOdds && (
        <TabletopDialog zIndex={45} maxWidthClass="max-w-md">
          <TabletopScrollCard
            accent="plum"
            className="max-w-md p-5 [@media(max-height:450px)]:p-3">
            <div className="flex flex-col gap-3 [@media(max-height:450px)]:gap-2 tabular-nums">
              <div className="flex items-center justify-between gap-2">
                <h2
                  className="text-xl font-black text-[#2F1B0C]"
                  style={{fontFamily: getConfig('fontFamily')}}>
                  Pouch ({bustOdds.totalRemaining})
                </h2>
                <WaxSealStamp
                  label={`${bustOdds.bustProbability}% Bust`}
                  tone={bustOdds.bustProbability >= 35 ? 'crimson' : 'emerald'}
                />
              </div>

              <div className="grid grid-cols-2 gap-2 text-center">
                <div className="p-2 rounded-xl bg-[#FEE2E2] border-2 border-[#2F1B0C] text-[#A32020]">
                  <div className="text-[10px] font-black uppercase">Bust Risk</div>
                  <div className="text-base font-black">
                    {bustOdds.bustProbability}% ({bustOdds.bustingCount})
                  </div>
                </div>
                <div className="p-2 rounded-xl bg-[#DCFCE7] border-2 border-[#2F1B0C] text-[#14532D]">
                  <div className="text-[10px] font-black uppercase">Safe Draw</div>
                  <div className="text-base font-black">
                    {bustOdds.safeProbability}% ({bustOdds.safeCount})
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                {bustOdds.countsByFamily.map((item) => (
                  <div
                    key={item.family}
                    className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-[#EBD5AA] border-2 border-[#2F1B0C]">
                    <div className="flex items-center gap-2 min-w-0">
                      <IngredientTokenChip
                        family={item.family}
                        size={28}
                        showBadge={false}
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold text-[#2F1B0C] truncate">
                          {item.name}
                        </div>
                        <div className="text-[10px] font-bold text-[#5C3B1E]">
                          ×{item.count} · {item.probability}%
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {Object.entries(item.values)
                        .sort(([a], [b]) => Number(a) - Number(b))
                        .map(([val, cnt]) => {
                          const willBust = item.bustValues[Number(val)] ?? false;
                          return (
                            <span
                              key={val}
                              className={`px-1.5 py-0.5 rounded border text-xs font-black ${
                                willBust
                                  ? 'bg-[#FECDD3] border-[#A32020] text-[#7F1D1D]'
                                  : 'bg-[#F8EDD4] border-[#2F1B0C] text-[#2F1B0C]'
                              }`}>
                              {val}×{cnt}
                            </span>
                          );
                        })}
                    </div>
                  </div>
                ))}
              </div>
              <button
                onClick={() => setIsPouchModalOpen(false)}
                autoFocus
                className="w-full min-h-[48px] rounded-xl bg-[#5A361C] hover:bg-[#482A16] text-[#F8EDD4] border-2 border-[#2F1B0C] shadow-[0_3px_0_#2F1B0C] font-extrabold text-sm">
                Close Pouch
              </button>
            </div>
          </TabletopScrollCard>
        </TabletopDialog>
      )}

      {/* ILLUSTRATED APOTHECARY ALMANAC — MAIN MENU */}
      {gameState.status === 'START' && !autoStartPending && assetsReady && (
        <TitleAlmanacScene
          selectedPotionColor={selectedPotionColor}
          onSelectPotionColor={(c) => {
            gameAudio.playCrispClick();
            setSelectedPotionColor(c);
          }}
          rivalCount={rivalCount}
          onSelectRivalCount={(cnt) => {
            gameAudio.playCrispClick();
            setRivalCount(cnt);
          }}
          recipeSet={recipeSet}
          onSelectRecipeSet={(r) => {
            gameAudio.playCrispClick();
            setRecipeSet(r);
          }}
          bestScore={bestScore}
          onStart={initGame}
          lanHref={lanHref}
          onOpenHowToPlay={() => {
            gameAudio.playCrispClick();
            setIsHowToPlayOpen(true);
          }}
        />
      )}

      {/* GAME MENU PARCHMENT BOARD */}
      {isGameMenuOpen && (
        <TabletopDialog zIndex={45} maxWidthClass="max-w-md">
          <TabletopScrollCard
            accent="gold"
            className="max-w-md p-5 [@media(max-height:450px)]:p-3">
            <div className="flex flex-col items-center gap-3 [@media(max-height:450px)]:gap-1.5 tabular-nums">
              <div className="w-full flex items-center justify-between gap-2">
                <h2
                  className="text-2xl sm:text-3xl [@media(max-height:450px)]:text-xl font-black text-[#2F1B0C]"
                  style={{fontFamily: getConfig('fontFamily')}}>
                  Game Menu
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    gameAudio.playCrispClick();
                    setIsGameMenuOpen(false);
                    setIsMarketPeekOpen(true);
                  }}
                  className="min-h-[36px] px-2.5 py-1 bg-[#F8EDD4] hover:bg-[#FFFDF5] border-2 border-[#2F1B0C] shadow-[0_2px_0_#2F1B0C] text-[#2F1B0C] rounded-xl font-extrabold text-xs flex items-center gap-1 shrink-0">
                  <Package size={14} className="text-[#A32020]" />
                  <span>Market</span>
                </button>
              </div>

              <button
                onClick={() => {
                  gameAudio.playCrispClick();
                  setIsGameMenuOpen(false);
                }}
                autoFocus
                className="w-full min-h-[48px] px-4 py-2.5 [@media(max-height:450px)]:py-2 bg-[#A32020] hover:bg-[#7F1D1D] text-[#F8EDD4] border-2 border-[#2F1B0C] shadow-[0_4px_0_#2F1B0C] rounded-xl font-extrabold text-base sm:text-lg [@media(max-height:450px)]:text-sm flex items-center justify-center gap-2">
                <Play size={18} />
                Resume
              </button>

              {/* Cauldron Track Spot Size Segmented Selector (hidden in cramped short-landscape) */}
              <div className="w-full flex flex-col gap-1 [@media(max-height:450px)]:hidden">
                <div className="flex items-center justify-between px-1">
                  <span className="text-[11px] font-black uppercase tracking-wider text-[#5C3B1E]">
                    Cauldron Spot Size
                  </span>
                  <span className="text-[11px] font-bold text-[#5C3B1E]">
                    {spotSizeMode === 'S'
                      ? 'Compact'
                      : spotSizeMode === 'L'
                      ? 'Large'
                      : 'Normal'}
                  </span>
                </div>
                <div className="w-full grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-[#EBD5AA] border-2 border-[#B9935A] shadow-inner">
                  {(
                    [
                      {id: 'S' as const, short: 'S', label: 'Compact'},
                      {id: 'M' as const, short: 'M', label: 'Normal'},
                      {id: 'L' as const, short: 'L', label: 'Large'},
                    ]
                  ).map((opt) => {
                    const active = spotSizeMode === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          gameAudio.playCrispClick();
                          setSpotSizeMode(opt.id);
                        }}
                        aria-pressed={active}
                        className={`min-h-[48px] px-2 py-1 rounded-lg border-2 font-extrabold text-xs sm:text-sm transition-all flex items-center justify-center gap-1 ${
                          active
                            ? 'bg-[#A32020] border-[#2F1B0C] text-[#F8EDD4] shadow-[0_2px_0_#2F1B0C]'
                            : 'bg-[#F8EDD4] border-transparent text-[#2F1B0C] hover:bg-[#FFFDF5]'
                        }`}>
                        <span className="font-black">{opt.short}</span>
                        <span className="text-[10.5px] opacity-90">
                          ({opt.label})
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="w-full grid grid-cols-2 gap-2 [@media(max-height:450px)]:gap-1.5">
                <button
                  onClick={() => {
                    gameAudio.playCrispClick();
                    setIsMusicMuted((m) => !m);
                  }}
                  className="min-h-[48px] px-3 py-2 bg-[#EBD5AA] hover:bg-[#F8EDD4] border-2 border-[#2F1B0C] shadow-[0_2px_0_#2F1B0C] text-[#2F1B0C] rounded-xl font-extrabold text-xs sm:text-sm flex items-center justify-center gap-1.5">
                  {isMusicMuted ? <VolumeX size={15} /> : <Volume2 size={15} />}
                  Music: {isMusicMuted ? 'Off' : 'On'}
                </button>

                <button
                  onClick={() => {
                    const newMuted = gameAudio.toggleMute();
                    setSfxMuted(newMuted);
                    if (!newMuted) gameAudio.playCrispClick();
                  }}
                  className="min-h-[48px] px-3 py-2 bg-[#EBD5AA] hover:bg-[#F8EDD4] border-2 border-[#2F1B0C] shadow-[0_2px_0_#2F1B0C] text-[#2F1B0C] rounded-xl font-extrabold text-xs sm:text-sm flex items-center justify-center gap-1.5">
                  {sfxMuted ? <VolumeX size={15} /> : <Volume2 size={15} />}
                  SFX: {sfxMuted ? 'Off' : 'On'}
                </button>

                <button
                  onClick={() => {
                    gameAudio.playCrispClick();
                    setIsHowToPlayOpen(true);
                  }}
                  className="min-h-[48px] px-3 py-2 bg-[#6B2148] hover:bg-[#822857] border-2 border-[#2F1B0C] shadow-[0_2px_0_#2F1B0C] text-[#F8EDD4] rounded-xl font-extrabold text-xs sm:text-sm flex items-center justify-center gap-1.5">
                  <HelpCircle size={15} />
                  Rules / ?
                </button>

                {!networked && (
                <button
                  onClick={() => {
                    gameAudio.playCrispClick();
                    setAssistOn((a) => !a);
                  }}
                  className="min-h-[48px] px-3 py-2 bg-[#EBD5AA] hover:bg-[#F8EDD4] border-2 border-[#2F1B0C] shadow-[0_2px_0_#2F1B0C] text-[#2F1B0C] rounded-xl font-extrabold text-xs sm:text-sm flex items-center justify-center gap-1.5">
                  <Shield size={15} />
                  Assist: {assistOn ? 'On' : 'Off'}
                </button>
                )}

                {!networked && (
                <button
                  onClick={() => {
                    gameAudio.playCrispClick();
                    setIsGameMenuOpen(false);
                    startRun(
                      gameStateRef.current.level,
                      levelStartScoreRef.current,
                    );
                  }}
                  className="min-h-[48px] px-3 py-2 bg-[#5A361C] hover:bg-[#482A16] border-2 border-[#2F1B0C] shadow-[0_2px_0_#2F1B0C] text-[#F8EDD4] rounded-xl font-extrabold text-xs sm:text-sm flex items-center justify-center gap-1.5">
                  <RotateCw size={15} />
                  Try Level Again
                </button>
                )}

                <button
                  onClick={() => {
                    gameAudio.playCrispClick();
                    setIsGameMenuOpen(false);
                    setIsHowToPlayOpen(false);
                    setIsPouchModalOpen(false);
                    setIsMarketPeekOpen(false);
                    if (lan) lan.onExit();
                    else setGameState((prev) => ({...prev, status: 'START'}));
                  }}
                  className="min-h-[48px] px-3 py-2 bg-[#5A361C] hover:bg-[#482A16] border-2 border-[#2F1B0C] shadow-[0_2px_0_#2F1B0C] text-[#F8EDD4] rounded-xl font-extrabold text-xs sm:text-sm flex items-center justify-center gap-1.5">
                  <Home size={15} />
                  {networked ? 'Leave Workbench' : 'Return to Almanac'}
                </button>
              </div>

              {/* Accessibility Section inside Menu Drawer */}
              <div className="w-full rounded-xl bg-[#EBD5AA]/90 border-2 border-[#B9935A] p-2.5 flex flex-col gap-2">
                <div className="flex items-center justify-between border-b border-[#B9935A] pb-1">
                  <span className="text-[11px] font-black uppercase tracking-wider text-[#2F1B0C]">
                    Accessibility
                  </span>
                  <span className="text-[10px] font-bold text-[#5C3B1E]">
                    Saved locally
                  </span>
                </div>

                {/* Text Size: Small | Medium | Large */}
                <div className="flex flex-col gap-1">
                  <div className="flex items-center justify-between px-0.5">
                    <span className="text-[11px] font-extrabold text-[#2F1B0C]">
                      Text Size
                    </span>
                    <span className="text-[10.5px] font-bold text-[#5C3B1E] capitalize">
                      {accessibility.textSize}
                    </span>
                  </div>
                  <div
                    role="group"
                    aria-label="Text Size"
                    className="w-full grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#DFC493] border border-[#B9935A]">
                    {(
                      [
                        {id: 'small' as TextSizeMode, label: 'Small'},
                        {id: 'medium' as TextSizeMode, label: 'Medium'},
                        {id: 'large' as TextSizeMode, label: 'Large'},
                      ]
                    ).map((opt) => {
                      const active = accessibility.textSize === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            gameAudio.playCrispClick();
                            setAccessibility((prev) => ({
                              ...prev,
                              textSize: opt.id,
                            }));
                          }}
                          aria-pressed={active}
                          className={`min-h-[40px] px-2 py-1 rounded-lg border-2 font-extrabold text-xs transition-all ${
                            active
                              ? 'bg-[#A32020] border-[#2F1B0C] text-[#F8EDD4] shadow-[0_2px_0_#2F1B0C]'
                              : 'bg-[#F8EDD4] border-transparent text-[#2F1B0C] hover:bg-[#FFFDF5]'
                          }`}>
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* High Contrast / Reduced Motion / Colorblind Badges Toggles */}
                <div className="w-full grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={accessibility.highContrast}
                    onClick={() => {
                      gameAudio.playCrispClick();
                      setAccessibility((prev) => ({
                        ...prev,
                        highContrast: !prev.highContrast,
                      }));
                    }}
                    className={`min-h-[42px] px-2 py-1.5 rounded-xl border-2 text-[11px] font-extrabold transition-all flex items-center justify-between sm:flex-col sm:justify-center gap-0.5 ${
                      accessibility.highContrast
                        ? 'bg-[#166534] border-[#2F1B0C] text-[#F8EDD4] shadow-[0_2px_0_#2F1B0C]'
                        : 'bg-[#F8EDD4] border-[#2F1B0C] text-[#2F1B0C] hover:bg-[#FFFDF5]'
                    }`}>
                    <span>High Contrast</span>
                    <span className="text-[10px] font-black opacity-90">
                      {accessibility.highContrast ? 'On' : 'Off'}
                    </span>
                  </button>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={accessibility.reducedMotion}
                    onClick={() => {
                      gameAudio.playCrispClick();
                      setAccessibility((prev) => ({
                        ...prev,
                        reducedMotion: !prev.reducedMotion,
                      }));
                    }}
                    className={`min-h-[42px] px-2 py-1.5 rounded-xl border-2 text-[11px] font-extrabold transition-all flex items-center justify-between sm:flex-col sm:justify-center gap-0.5 ${
                      accessibility.reducedMotion
                        ? 'bg-[#166534] border-[#2F1B0C] text-[#F8EDD4] shadow-[0_2px_0_#2F1B0C]'
                        : 'bg-[#F8EDD4] border-[#2F1B0C] text-[#2F1B0C] hover:bg-[#FFFDF5]'
                    }`}>
                    <span>Reduced Motion</span>
                    <span className="text-[10px] font-black opacity-90">
                      {accessibility.reducedMotion ? 'On' : 'Off'}
                    </span>
                  </button>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={accessibility.colorblindBadges}
                    onClick={() => {
                      gameAudio.playCrispClick();
                      setAccessibility((prev) => ({
                        ...prev,
                        colorblindBadges: !prev.colorblindBadges,
                      }));
                    }}
                    className={`min-h-[42px] px-2 py-1.5 rounded-xl border-2 text-[11px] font-extrabold transition-all flex items-center justify-between sm:flex-col sm:justify-center gap-0.5 ${
                      accessibility.colorblindBadges
                        ? 'bg-[#166534] border-[#2F1B0C] text-[#F8EDD4] shadow-[0_2px_0_#2F1B0C]'
                        : 'bg-[#F8EDD4] border-[#2F1B0C] text-[#2F1B0C] hover:bg-[#FFFDF5]'
                    }`}>
                    <span>Colorblind Badges</span>
                    <span className="text-[10px] font-black opacity-90">
                      {accessibility.colorblindBadges ? 'On' : 'Off'}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          </TabletopScrollCard>
        </TabletopDialog>
      )}

      {/* 4-PAGE INTERACTIVE ALCHEMIST'S GRIMOIRE / RECIPE BOOK */}
      {isHowToPlayOpen && (
        <AlchemistGrimoireModal
          isOpen={isHowToPlayOpen}
          onClose={() => setIsHowToPlayOpen(false)}
          recipeSet={recipeSet}
          sootLimit={sootLimit}
          assets={assets}
        />
      )}

      {/* FINAL VICTORY / DEFEAT PARCHMENT SCROLL */}
      {(gameState.status === 'GAME_OVER' || gameState.status === 'VICTORY') && (
        <TabletopDialog zIndex={50} maxWidthClass="max-w-md">
          <TabletopScrollCard
            accent={humanWon ? 'emerald' : 'crimson'}
            className="max-w-md p-5 [@media(max-height:450px)]:p-3 text-center">
            <div className="flex flex-col items-center gap-3 [@media(max-height:450px)]:gap-1.5 tabular-nums">
              <WaxSealStamp
                label={humanWon ? 'Grand Guild Champion' : 'Brewing Complete'}
                tone={humanWon ? 'emerald' : 'crimson'}
                className="[@media(max-height:450px)]:hidden"
              />
              <h1
                className="text-2xl sm:text-3xl [@media(max-height:450px)]:text-xl font-black text-[#2F1B0C] leading-tight"
                style={{fontFamily: getConfig('fontFamily')}}>
                {humanWon ? 'GRAND APOTHECARY!' : 'ELIXIR FELL SHORT'}
              </h1>
              <p className="text-sm sm:text-base font-extrabold text-[#5C3B1E]">
                Final VP: {gameState.score}
                {!networked && bestScore >= gameState.score ? ` · Best: ${bestScore}` : ''}
              </p>

              <div className="w-full max-h-[38vh] overflow-y-auto touch-auto bg-[#EBD5AA] border-2 border-[#2F1B0C] rounded-xl p-2.5 flex flex-col gap-1.5">
                <div className="text-[11px] font-black uppercase tracking-wider text-[#5C3B1E]">
                  Final Standings
                </div>
                {sortedStandings.map((p, idx) => (
                  <div
                    key={p.id}
                    className={`flex items-center justify-between px-3 py-1.5 rounded-lg border border-[#2F1B0C] text-xs sm:text-sm font-extrabold ${
                      p.isHuman
                        ? 'bg-[#166534] text-[#F8EDD4]'
                        : 'bg-[#F8EDD4] text-[#2F1B0C]'
                    }`}>
                    <span>
                      #{rankMap.get(p.id) ?? idx + 1} {p.name}
                    </span>
                    <span>{p.vp} VP</span>
                  </div>
                ))}
              </div>

              <div className="w-full grid grid-cols-1 [@media(max-height:450px)]:grid-cols-2 gap-2">
                {!networked && <button
                  onClick={humanWon ? resetGame : initGame}
                  autoFocus
                  data-testid="start-button"
                  className="w-full min-h-[48px] px-5 py-2.5 [@media(max-height:450px)]:py-2 rounded-xl bg-[#A32020] hover:bg-[#7F1D1D] text-[#F8EDD4] border-2 border-[#2F1B0C] shadow-[0_4px_0_#2F1B0C] font-extrabold text-base flex items-center justify-center gap-2">
                  {humanWon ? <Trophy size={18} /> : <RotateCw size={18} />}
                  {humanWon ? 'PLAY AGAIN' : 'TRY AGAIN'}
                </button>}
                <button
                  onClick={() => {
                    gameAudio.playCrispClick();
                    if (lan) lan.onExit();
                    else setGameState((prev) => ({...prev, status: 'START'}));
                  }}
                  className="w-full min-h-[48px] px-5 py-2.5 [@media(max-height:450px)]:py-2 rounded-xl bg-[#5A361C] hover:bg-[#482A16] text-[#F8EDD4] border-2 border-[#2F1B0C] shadow-[0_3px_0_#2F1B0C] font-extrabold text-sm flex items-center justify-center gap-2">
                  <Home size={16} />
                  {networked ? 'Back to LAN' : 'Back to Title'}
                </button>
              </div>
            </div>
          </TabletopScrollCard>
        </TabletopDialog>
      )}
    </div>
    </AccessibilityContext.Provider>
  );
}
