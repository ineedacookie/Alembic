// tslint:disable
/* eslint-disable */
import React, {useEffect, useId, useLayoutEffect, useRef, useState} from 'react';
import {Sparkles, X} from 'lucide-react';
import {
  getConfig,
  INGREDIENT_META,
  IngredientFamily,
  MARKET_CATALOG,
  RecipeSetId,
} from './constants';
import {ClusteredIngredientToken, useAccessibility} from './TabletopProps';
import {gameAudio, useOverlayFocusNavigation} from './utils/helper';

export const HANDBOOK_CHIP_THEMES: Record<
  IngredientFamily,
  {
    baseColor: string;
    rimDark: string;
    rimLight: string;
    ringColor: string;
    badgeBg: string;
    badgeText: string;
  }
> = {
  volatile_soot: {
    baseColor: '#F8EDD4',
    rimDark: '#B9935A',
    rimLight: '#FFFDF5',
    ringColor: '#5C3B1E',
    badgeBg: '#EBD5AA',
    badgeText: '#2F1B0C',
  },
  scarlet_emberroot: {
    baseColor: '#F97316',
    rimDark: '#C2410C',
    rimLight: '#FDBA74',
    ringColor: '#FFF7ED',
    badgeBg: '#FFEDD5',
    badgeText: '#7C2D12',
  },
  solar_citron: {
    baseColor: '#EAB308',
    rimDark: '#A16207',
    rimLight: '#FEF08A',
    ringColor: '#422006',
    badgeBg: '#FEF9C3',
    badgeText: '#713F12',
  },
  azure_dewbell: {
    baseColor: '#3B82F6',
    rimDark: '#1D4ED8',
    rimLight: '#93C5FD',
    ringColor: '#EFF6FF',
    badgeBg: '#DBEAFE',
    badgeText: '#1E3A8A',
  },
  silver_moonfern: {
    baseColor: '#22C55E',
    rimDark: '#15803D',
    rimLight: '#86EFAC',
    ringColor: '#ECFDF5',
    badgeBg: '#DCFCE7',
    badgeText: '#14532D',
  },
  violet_starcap: {
    baseColor: '#A855F7',
    rimDark: '#7E22CE',
    rimLight: '#D8B4FE',
    ringColor: '#FAF5FF',
    badgeBg: '#F3E8FF',
    badgeText: '#581C87',
  },
  iron_scarab: {
    baseColor: '#3C2312',
    rimDark: '#261408',
    rimLight: '#5A361C',
    ringColor: '#D4A24C',
    badgeBg: '#EBD5AA',
    badgeText: '#2F1B0C',
  },
  gilded_suncomb: {
    baseColor: '#F59E0B',
    rimDark: '#B45309',
    rimLight: '#FDE68A',
    ringColor: '#451A03',
    badgeBg: '#FEF3C7',
    badgeText: '#78350F',
  },
};

export function HandbookTokenChip({
  family,
  value,
  size = 44,
  showBadge = true,
  preloadedImg,
  className = '',
}: {
  family: IngredientFamily;
  value?: number;
  size?: number;
  showBadge?: boolean;
  badgePosition?: 'corner' | 'center';
  preloadedImg?: HTMLImageElement | null;
  className?: string;
}) {
  return (
    <ClusteredIngredientToken
      family={family}
      value={value ?? 1}
      size={size}
      showBadge={showBadge && value !== undefined}
      preloadedImg={preloadedImg}
      className={className}
    />
  );
}

type GrimoirePageNum = 1 | 2 | 3 | 4;

interface IngredientBookEntry {
  family: IngredientFamily;
  chips: Array<{value: number; tag?: string}>;
  apprenticeFull: string;
  grandmasterFull: string;
  tip: string;
}

const GRIMOIRE_ENTRIES: Record<IngredientFamily, IngredientBookEntry> = {
  volatile_soot: {
    family: 'volatile_soot',
    chips: [
      {value: 1, tag: '×4 start'},
      {value: 2, tag: '×2 start'},
      {value: 3, tag: '×1 start'},
    ],
    apprenticeFull:
      'Adds Soot (1–3). Over 7 boils over: no Die, pick VP or Coins.',
    grandmasterFull:
      'Adds Soot (1–3). Over 7 boils over: no Die, pick VP or Coins.',
    tip: 'Check Pouch Bust Risk before drawing at 5+ Soot.',
  },
  scarlet_emberroot: {
    family: 'scarlet_emberroot',
    chips: [{value: 1, tag: '3c · ×1 start'}],
    apprenticeFull:
      'Advances +1 Spot with zero Soot. Fuels Suncomb.',
    grandmasterFull:
      'Advances +1 Spot with zero Soot. Fuels Suncomb.',
    tip: 'Cheap 3c filler to dilute Soot and charge Suncomb.',
  },
  solar_citron: {
    family: 'solar_citron',
    chips: [
      {value: 1, tag: '8c · Rd 2+'},
      {value: 2, tag: '12c · Rd 2+'},
      {value: 4, tag: '18c · Rd 2+'},
    ],
    apprenticeFull:
      'Rd 2+. Advances +1/+2/+4 Spots. Returns preceding Soot chip to pouch.',
    grandmasterFull:
      'Rd 2+. Advances +1/+2/+4 Spots. Returns preceding Soot + 1 Spot.',
    tip: 'Turns mid-round Soot draws into safe leaps.',
  },
  azure_dewbell: {
    family: 'azure_dewbell',
    chips: [
      {value: 1, tag: '5c'},
      {value: 2, tag: '10c'},
      {value: 4, tag: '19c'},
    ],
    apprenticeFull:
      'Advances +1/+2/+4 Spots. Peek 1/2/4 pouch chips; place 1 or return all.',
    grandmasterFull:
      'Advances +1/+2/+4 Spots. Peek 1/2/4; place 1 (+1 Shard) or return all.',
    tip: 'Return all revealed chips if every option busts.',
  },
  silver_moonfern: {
    family: 'silver_moonfern',
    chips: [
      {value: 1, tag: '4c · ×1 start'},
      {value: 2, tag: '8c'},
      {value: 4, tag: '14c'},
    ],
    apprenticeFull:
      'Advances +1/+2/+4 Spots. Round End: +1 Shard per Moonfern in last 2 Spots.',
    grandmasterFull:
      'Advances +1/+2/+4 Spots. Round End: +1 Shard & +1 VP in last 2 Spots.',
    tip: 'Stop right after a late Moonfern to lock in Shards.',
  },
  violet_starcap: {
    family: 'violet_starcap',
    chips: [{value: 1, tag: '9c · Rd 3+'}],
    apprenticeFull:
      'Rd 3+. Round End: 1 = 1 VP · 2 = 1 VP+1 Shard · 3+ = 2 VP+1 Start Drop.',
    grandmasterFull:
      'Rd 3+. Round End: 1 = 2 VP · 2 = 2 VP+1 Shard · 3+ = 4 VP+2 Start Drop.',
    tip: '3+ Starcaps permanently advance your Start Drop.',
  },
  iron_scarab: {
    family: 'iron_scarab',
    chips: [{value: 1, tag: '10c'}],
    apprenticeFull:
      'Round End: Most = +1 Start Drop · Sole most = +1 Start Drop + 1 Shard.',
    grandmasterFull:
      'Round End: Most = +2 Start Drop · Sole most = +2 Start Drop + 1 Shard.',
    tip: 'Tap rival Standings rows to scout their Scarab count.',
  },
  gilded_suncomb: {
    family: 'gilded_suncomb',
    chips: [
      {value: 1, tag: '6c'},
      {value: 2, tag: '10c'},
      {value: 4, tag: '16c'},
    ],
    apprenticeFull:
      'Immediate: +1 Spot if 1–2 Potatoes in pot, +2 Spots if 3+.',
    grandmasterFull:
      'Immediate: +1 extra Spot per Potato already in pot.',
    tip: 'Pair with early Potatoes for explosive track jumps.',
  },
};

const QUICK_REF_ORDER: IngredientFamily[] = [
  'volatile_soot',
  'scarlet_emberroot',
  'solar_citron',
  'azure_dewbell',
  'silver_moonfern',
  'violet_starcap',
  'iron_scarab',
  'gilded_suncomb',
];

const BOOKMARK_TABS: Array<{
  page: GrimoirePageNum;
  label: string;
  shortLabel: string;
  ribbonColor: string;
}> = [
  {
    page: 1,
    label: 'Quick Ref',
    shortLabel: 'Quick Ref',
    ribbonColor: '#9E1A22',
  },
  {
    page: 2,
    label: 'Soot · Potato · Citron',
    shortLabel: 'Soot · Potato · Citron',
    ribbonColor: '#C2410C',
  },
  {
    page: 3,
    label: 'Dewbell · Moonfern · Starcap',
    shortLabel: 'Dewbell · Fern · Cap',
    ribbonColor: '#1D4ED8',
  },
  {
    page: 4,
    label: 'Scarab · Suncomb',
    shortLabel: 'Scarab · Suncomb',
    ribbonColor: '#B45309',
  },
];

function TimingPill({badge}: {badge: string}) {
  const pillStyle =
    badge === 'Hazard'
      ? 'bg-[#EBD5AA] text-[#2F1B0C] border-[#B9935A]'
      : badge === 'Basic'
      ? 'bg-[#FFEDD5] text-[#9A3412] border-[#EA580C]'
      : badge === 'Immediate'
      ? 'bg-[#DBEAFE] text-[#1E3A8A] border-[#1D4ED8]'
      : badge === 'Round End'
      ? 'bg-[#DCFCE7] text-[#14532D] border-[#15803D]'
      : 'bg-[#FEF3C7] text-[#7C2D12] border-[#B9935A]';

  return (
    <span
      className={`px-1.5 py-[1px] rounded-full border text-[9.5px] font-extrabold leading-tight whitespace-nowrap ${pillStyle}`}>
      {badge}
    </span>
  );
}

export function AlchemistGrimoireModal({
  isOpen,
  onClose,
  recipeSet,
  sootLimit,
  assets,
}: {
  isOpen: boolean;
  onClose: () => void;
  recipeSet: RecipeSetId;
  sootLimit: number;
  assets: Record<string, HTMLImageElement | null>;
}) {
  const {colorblindBadges} = useAccessibility();
  const [page, setPage] = useState<GrimoirePageNum>(1);
  const containerRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const swipeStartRef = useRef<{x: number; y: number; id: number} | null>(null);

  useOverlayFocusNavigation(containerRef, isOpen);

  // Always default to Page 1 (Quick Reference Sheet) whenever opened
  useEffect(() => {
    if (isOpen) {
      setPage(1);
    }
  }, [isOpen]);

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

  // Keyboard ArrowLeft / ArrowRight page flipping while Grimoire is open
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        e.stopPropagation();
        setPage((p) => {
          if (p < 4) {
            gameAudio.playCrispClick();
            return (p + 1) as GrimoirePageNum;
          }
          return p;
        });
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        e.stopPropagation();
        setPage((p) => {
          if (p > 1) {
            gameAudio.playCrispClick();
            return (p - 1) as GrimoirePageNum;
          }
          return p;
        });
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [isOpen]);

  if (!isOpen) return null;

  const goToPage = (nextPage: GrimoirePageNum) => {
    if (nextPage === page) return;
    gameAudio.playCrispClick();
    setPage(nextPage);
  };

  const handlePointerDownSwipe = (e: React.PointerEvent<HTMLDivElement>) => {
    swipeStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      id: e.pointerId,
    };
  };

  const handlePointerUpSwipe = (e: React.PointerEvent<HTMLDivElement>) => {
    const start = swipeStartRef.current;
    swipeStartRef.current = null;
    if (!start || start.id !== e.pointerId) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    if (Math.abs(dx) >= 40 && Math.abs(dx) > Math.abs(dy) * 1.25) {
      if (dx < 0 && page < 4) {
        goToPage((page + 1) as GrimoirePageNum);
      } else if (dx > 0 && page > 1) {
        goToPage((page - 1) as GrimoirePageNum);
      }
    }
  };

  const renderEntryCard = (family: IngredientFamily) => {
    const meta = INGREDIENT_META[family];
    const entry = GRIMOIRE_ENTRIES[family];
    const theme = HANDBOOK_CHIP_THEMES[family];
    const fullRule =
      recipeSet === 'apprentice' ? entry.apprenticeFull : entry.grandmasterFull;
    const marketOffers = MARKET_CATALOG.filter((o) => o.family === family);

    return (
      <article
        key={family}
        className="relative rounded-xl border-2 border-[#B9935A] bg-[#F8EDD4]/95 p-3 shadow-[0_2px_0_rgba(47,27,12,0.2)] flex flex-col gap-2">
        {/* Colored top accent bar */}
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-1.5 rounded-t-[10px] border-b border-[#B9935A]/60"
          style={{backgroundColor: theme.baseColor}}
        />

        {/* Header Row: Name + Timing Pill + Seller */}
        <div className="flex items-start justify-between gap-2 pt-1 flex-wrap">
          <div className="flex items-center gap-2 flex-wrap min-w-0">
            <h3
              className="text-base sm:text-lg font-black text-[#2F1B0C] leading-tight"
              style={{fontFamily: getConfig('fontFamily')}}>
              {colorblindBadges ? `[${meta.colorblindBadge}] ${meta.name}` : meta.name}
            </h3>
            <TimingPill badge={meta.synergyBadge} />
          </div>
          <span className="text-[10.5px] font-bold text-[#5C3B1E] italic whitespace-nowrap">
            {meta.sellerName}
          </span>
        </div>

        {/* Multi-Chip Value Spread */}
        <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 px-2.5 py-2 rounded-lg bg-[#EBD5AA]/80 border border-[#B9935A] tabular-nums">
          {entry.chips.map((chip) => {
            const offer = marketOffers.find((o) => o.value === chip.value);
            return (
              <div
                key={`${family}-${chip.value}`}
                className="flex items-center gap-1.5">
                <HandbookTokenChip
                  family={family}
                  value={chip.value}
                  size={44}
                  preloadedImg={assets[meta.assetKey]}
                />
                <div className="flex flex-col leading-tight">
                  <span className="text-[11px] font-black text-[#2F1B0C]">
                    +{chip.value}
                  </span>
                  <span className="text-[10px] font-extrabold text-[#5C3B1E]">
                    {offer
                      ? `${offer.cost}c${
                          offer.unlockRound > 1
                            ? ` · Rd ${offer.unlockRound}+`
                            : ''
                        }`
                      : chip.tag ?? 'Start'}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Concise Ability Rule */}
        <p className="text-xs sm:text-[13px] font-semibold text-[#2F1B0C] leading-snug">
          {fullRule}
        </p>

        {/* Concise Alchemist's Tip */}
        <div className="rounded-lg bg-[#EBD5AA] border-l-[3px] border-[#A32020] px-2.5 py-1.5 text-[11px] sm:text-xs text-[#2F1B0C] leading-snug">
          <strong className="text-[#A32020] uppercase tracking-wider text-[10px] mr-1">
            Tip:
          </strong>
          {entry.tip}
        </div>
      </article>
    );
  };

  return (
    <div
      ref={containerRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      data-overlay-container=""
      data-playground-modal="true"
      className="fixed inset-0 z-[55] bg-[#1C0E06]/55 backdrop-blur-[2px] flex items-center justify-center p-2 sm:p-4 touch-auto">
      {/* LEATHER-BOUND ALCHEMIST'S GRIMOIRE SHELL */}
      <div
        className="relative w-full max-w-4xl max-h-[calc(100dvh-16px)] flex flex-col rounded-2xl border-[3px] border-[#2F1B0C] shadow-[0_18px_42px_rgba(16,8,2,0.72),0_5px_0_#2F1B0C] p-1.5 sm:p-2.5 overflow-hidden"
        style={{
          background:
            'linear-gradient(155deg, #5A361C 0%, #482A16 48%, #3C2312 100%)',
        }}>
        {/* Leather stitched inset frame */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-1 rounded-[14px] border border-dashed border-[#D4A24C]/45"
        />

        {/* Brass Corner Clasps */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-1 left-1 w-4 h-4 rounded-tl-xl border-t-[3px] border-l-[3px] border-[#D4A24C] z-20"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-1 right-1 w-4 h-4 rounded-tr-xl border-t-[3px] border-r-[3px] border-[#D4A24C] z-20"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute bottom-1 left-1 w-4 h-4 rounded-bl-xl border-b-[3px] border-l-[3px] border-[#D4A24C] z-20"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute bottom-1 right-1 w-4 h-4 rounded-br-xl border-b-[3px] border-r-[3px] border-[#D4A24C] z-20"
        />

        {/* TOP BOOKMARK RIBBON TABS + BOOK HEADER */}
        <div className="relative z-10 shrink-0 flex flex-col gap-1.5 px-1.5 pt-0.5 pb-1.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 flex-wrap min-w-0">
              <Sparkles
                size={16}
                className="text-[#D4A24C] shrink-0 hidden sm:inline"
              />
              <h2
                id={titleId}
                className="text-base sm:text-xl font-black text-[#F8EDD4] leading-tight truncate"
                style={{
                  fontFamily: getConfig('fontFamily'),
                  textShadow: '0 2px 0 #2F1B0C',
                }}>
                Alchemist&apos;s Grimoire
              </h2>
              <span className="px-2 py-0.5 rounded-full bg-[#F8EDD4] border border-[#2F1B0C] text-[#2F1B0C] text-[10px] font-black uppercase tracking-wide whitespace-nowrap">
                {recipeSet === 'apprentice'
                  ? 'Apprentice'
                  : 'Grandmaster'}
              </span>
            </div>

            <button
              type="button"
              onClick={() => {
                gameAudio.playCrispClick();
                onClose();
              }}
              aria-label="Close Grimoire"
              className="min-w-[40px] min-h-[40px] px-2 flex items-center justify-center rounded-lg bg-[#A32020] hover:bg-[#7F1D1D] border-2 border-[#2F1B0C] text-[#F8EDD4] shadow-[0_2px_0_#2F1B0C] shrink-0">
              <X size={18} />
            </button>
          </div>

          {/* Bookmark Ribbon Tabs */}
          <nav
            aria-label="Grimoire Pages"
            className="grid grid-cols-2 sm:grid-cols-4 gap-1 sm:gap-1.5">
            {BOOKMARK_TABS.map((tab) => {
              const active = page === tab.page;
              return (
                <button
                  key={tab.page}
                  type="button"
                  onClick={() => goToPage(tab.page)}
                  aria-current={active ? 'page' : undefined}
                  style={
                    active
                      ? {backgroundColor: '#F8EDD4'}
                      : {backgroundColor: tab.ribbonColor}
                  }
                  className={`min-h-[36px] px-2 py-1 rounded-t-lg rounded-b-sm border-2 border-[#2F1B0C] text-[10.5px] sm:text-xs font-black transition-all flex items-center justify-center gap-1 leading-tight text-center ${
                    active
                      ? 'text-[#2F1B0C] translate-y-[1px] shadow-[inset_0_2px_0_#D4A24C]'
                      : 'text-[#F8EDD4] opacity-90 hover:opacity-100 shadow-[0_2px_0_#2F1B0C]'
                  }`}>
                  <span
                    className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                      active ? 'bg-[#A32020]' : 'bg-[#F8EDD4]'
                    }`}
                  />
                  <span className="truncate sm:hidden">{tab.shortLabel}</span>
                  <span className="truncate hidden sm:inline">
                    {tab.label}
                  </span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* OPEN PARCHMENT BOOK PAGES BODY (Touch swipe left/right + vertical scroll) */}
        <div
          onPointerDown={handlePointerDownSwipe}
          onPointerUp={handlePointerUpSwipe}
          className="relative z-10 flex-1 min-h-0 overflow-y-auto touch-pan-y rounded-xl border-[2.5px] border-[#B9935A] text-[#2F1B0C] shadow-inner"
          style={{
            background:
              'linear-gradient(168deg, #F8EDD4 0%, #F2E2BF 50%, #EBD5AA 100%)',
          }}>
          <div className="relative z-10 p-3 sm:p-4 md:p-5 flex flex-col gap-3">
            {/* PAGE 1: QUICK REFERENCE SHEET */}
            {page === 1 && (
              <div className="flex flex-col gap-3">
                {/* Top Section: Core Rules 3-Step Visual Summary */}
                <section aria-label="Core Rules">
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <h3
                      className="text-sm sm:text-base font-black text-[#2F1B0C] uppercase tracking-wider"
                      style={{fontFamily: getConfig('fontFamily')}}>
                      Core Brewing Rules
                    </h3>
                    {sootLimit !== 7 && (
                      <span className="px-2 py-0.5 rounded-full bg-[#FEE2E2] border border-[#A32020] text-[10px] font-black tabular-nums text-[#7F1D1D]">
                        Calm Crucibles: Limit {sootLimit}
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <div className="rounded-xl bg-[#EBD5AA]/75 border-2 border-[#B9935A] p-2.5 flex items-start gap-2.5 shadow-[0_2px_0_rgba(47,27,12,0.16)]">
                      <span className="w-6 h-6 rounded-full bg-[#A32020] border-2 border-[#2F1B0C] text-[#F8EDD4] text-xs font-black flex items-center justify-center shrink-0">
                        1
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs sm:text-sm font-black text-[#2F1B0C]">
                          Draw &amp; Score (Spot 0–33)
                        </div>
                        <p className="text-[11px] sm:text-xs font-semibold text-[#5C3B1E] leading-snug">
                          Begin at Start Drop (+ Tail-Wind). Score the next empty Spot.
                        </p>
                      </div>
                    </div>

                    <div className="rounded-xl bg-[#FEE2E2]/80 border-2 border-[#A32020]/70 p-2.5 flex items-start gap-2.5 shadow-[0_2px_0_rgba(47,27,12,0.16)]">
                      <span className="w-6 h-6 rounded-full bg-[#3C2312] border-2 border-[#2F1B0C] text-[#F8EDD4] text-xs font-black flex items-center justify-center shrink-0">
                        2
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs sm:text-sm font-black text-[#7F1D1D]">
                          Mind the Soot
                        </div>
                        <p className="text-[11px] sm:text-xs font-semibold text-[#5C3B1E] leading-snug">
                          &gt;7 Soot busts: no Die; pick VP or Coins.
                        </p>
                      </div>
                    </div>

                    <div className="rounded-xl bg-[#DCFCE7]/80 border-2 border-[#15803D]/70 p-2.5 flex items-start gap-2.5 shadow-[0_2px_0_rgba(47,27,12,0.16)]">
                      <span className="w-6 h-6 rounded-full bg-[#15803D] border-2 border-[#2F1B0C] text-[#F8EDD4] text-xs font-black flex items-center justify-center shrink-0">
                        3
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs sm:text-sm font-black text-[#14532D]">
                          Stop or Flask
                        </div>
                        <p className="text-[11px] sm:text-xs font-semibold text-[#5C3B1E] leading-snug">
                          Stamp STOP anytime, or Flask safe Soot (&le;7).
                        </p>
                      </div>
                    </div>
                  </div>
                </section>

                {/* Bottom Section: All 8 Ingredients at a Glance */}
                <section aria-label="All 8 Ingredients at a Glance">
                  <div className="flex items-center justify-between gap-2 mb-2 border-t border-[#B9935A] pt-2">
                    <h3
                      className="text-sm sm:text-base font-black text-[#2F1B0C] uppercase tracking-wider"
                      style={{fontFamily: getConfig('fontFamily')}}>
                      All 8 Ingredients
                    </h3>
                    <span className="text-[10.5px] font-bold text-[#5C3B1E] hidden sm:inline">
                      Flip pages for tiers &amp; tips
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {QUICK_REF_ORDER.map((fam) => {
                      const m = INGREDIENT_META[fam];
                      const effectSummary =
                        recipeSet === 'apprentice'
                          ? m.shortEffectApprentice
                          : m.shortEffectGrandmaster;
                      return (
                        <div
                          key={fam}
                          className="flex items-center gap-2.5 px-2.5 py-2 rounded-xl bg-[#EBD5AA]/75 border-[1.5px] border-[#B9935A] shadow-[0_1.5px_0_rgba(47,27,12,0.15)]">
                          <HandbookTokenChip
                            family={fam}
                            size={38}
                            showBadge={false}
                            preloadedImg={assets[m.assetKey]}
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center flex-wrap gap-1.5">
                              <span className="text-sm font-black text-[#2F1B0C] leading-tight">
                                {colorblindBadges ? `[${m.colorblindBadge}] ${m.name}` : m.name}
                              </span>
                              <TimingPill badge={m.synergyBadge} />
                            </div>
                            <p className="text-[11.5px] font-semibold text-[#5C3B1E] leading-snug mt-0.5">
                              {effectSummary}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              </div>
            )}

            {/* PAGE 2: SOOT, POTATO, CITRON */}
            {page === 2 && (
              <div className="flex flex-col gap-2.5">
                <div className="flex items-center justify-between gap-2 border-b border-[#B9935A] pb-1.5">
                  <h3
                    className="text-sm sm:text-base font-black text-[#2F1B0C] uppercase tracking-wider"
                    style={{fontFamily: getConfig('fontFamily')}}>
                    Chapter I · Hearth &amp; Harvest
                  </h3>
                  <span className="text-[10.5px] font-bold text-[#5C3B1E]">
                    Soot · Potato · Citron
                  </span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {renderEntryCard('volatile_soot')}
                  {renderEntryCard('scarlet_emberroot')}
                  <div className="md:col-span-2">
                    {renderEntryCard('solar_citron')}
                  </div>
                </div>
              </div>
            )}

            {/* PAGE 3: DEWBELL, MOONFERN, STARCAP */}
            {page === 3 && (
              <div className="flex flex-col gap-2.5">
                <div className="flex items-center justify-between gap-2 border-b border-[#B9935A] pb-1.5">
                  <h3
                    className="text-sm sm:text-base font-black text-[#2F1B0C] uppercase tracking-wider"
                    style={{fontFamily: getConfig('fontFamily')}}>
                    Chapter II · Twilight Herbs
                  </h3>
                  <span className="text-[10.5px] font-bold text-[#5C3B1E]">
                    Dewbell · Moonfern · Starcap
                  </span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {renderEntryCard('azure_dewbell')}
                  {renderEntryCard('silver_moonfern')}
                  <div className="md:col-span-2">
                    {renderEntryCard('violet_starcap')}
                  </div>
                </div>
              </div>
            )}

            {/* PAGE 4: SCARAB, SUNCOMB */}
            {page === 4 && (
              <div className="flex flex-col gap-2.5">
                <div className="flex items-center justify-between gap-2 border-b border-[#B9935A] pb-1.5">
                  <h3
                    className="text-sm sm:text-base font-black text-[#2F1B0C] uppercase tracking-wider"
                    style={{fontFamily: getConfig('fontFamily')}}>
                    Chapter III · Guild Curios
                  </h3>
                  <span className="text-[10.5px] font-bold text-[#5C3B1E]">
                    Scarab · Suncomb
                  </span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {renderEntryCard('iron_scarab')}
                  {renderEntryCard('gilded_suncomb')}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* FOOTER PAGINATION BAR: Prev · Page X/4 · Next */}
        <div className="relative z-10 shrink-0 flex items-center justify-between gap-2 pt-1.5 [@media(max-height:450px)]:pt-1 px-1">
          <button
            type="button"
            onClick={() =>
              page > 1 && goToPage((page - 1) as GrimoirePageNum)
            }
            disabled={page === 1}
            className="min-h-[42px] [@media(max-height:450px)]:min-h-[36px] px-3 sm:px-4 py-1.5 rounded-xl bg-[#F8EDD4] hover:bg-[#FFFDF5] disabled:opacity-45 disabled:cursor-not-allowed border-2 border-[#2F1B0C] text-[#2F1B0C] font-black text-xs sm:text-sm shadow-[0_2px_0_#2F1B0C] active:translate-y-[1px] transition-all whitespace-nowrap">
            ◀ Prev
          </button>

          <div className="flex items-center gap-2">
            <span className="px-3 py-1 rounded-full bg-[#2F1B0C]/70 border border-[#D4A24C]/60 text-[#F8EDD4] text-xs font-extrabold tabular-nums whitespace-nowrap">
              {page} / 4
            </span>
          </div>

          {page < 4 ? (
            <button
              type="button"
              onClick={() => goToPage((page + 1) as GrimoirePageNum)}
              className="min-h-[42px] [@media(max-height:450px)]:min-h-[36px] px-3 sm:px-4 py-1.5 rounded-xl bg-[#F8EDD4] hover:bg-[#FFFDF5] border-2 border-[#2F1B0C] text-[#2F1B0C] font-black text-xs sm:text-sm shadow-[0_2px_0_#2F1B0C] active:translate-y-[1px] transition-all whitespace-nowrap">
              Next ▶
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                gameAudio.playCrispClick();
                onClose();
              }}
              className="min-h-[42px] [@media(max-height:450px)]:min-h-[36px] px-3 sm:px-4 py-1.5 rounded-xl bg-[#A32020] hover:bg-[#7F1D1D] border-2 border-[#2F1B0C] text-[#F8EDD4] font-black text-xs sm:text-sm shadow-[0_2px_0_#2F1B0C] active:translate-y-[1px] transition-all whitespace-nowrap">
              Close
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
