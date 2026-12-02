// tslint:disable
/* eslint-disable */
import React, {useRef, useState} from 'react';
import {
  getConfig,
  GuildForecast,
  INGREDIENT_META,
  IngredientFamily,
  MARKET_CATALOG,
  MarketStockMap,
  PURCHASABLE_FAMILIES,
  RecipeSetId,
} from './constants';
import {getMarketStockCount, getOfferPrice} from './gameEngine';
import {ClusteredIngredientToken, useAccessibility} from './TabletopProps';
import {gameAudio} from './utils/helper';

export function IngredientTokenChip({
  family,
  value,
  size = 44,
  dimmed = false,
  outOfStock = false,
  showBadge = true,
  className = '',
}: {
  family: IngredientFamily;
  value?: number;
  size?: number;
  dimmed?: boolean;
  outOfStock?: boolean;
  showBadge?: boolean;
  className?: string;
}) {
  return (
    <ClusteredIngredientToken
      family={family}
      value={value ?? 1}
      size={size}
      dimmed={dimmed}
      outOfStock={outOfStock}
      showBadge={showBadge && value !== undefined}
      className={className}
    />
  );
}

function HangingBazaarLantern({className = ''}: {className?: string}) {
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none relative flex flex-col items-center ${className}`}>
      {/* Warm amber radial lantern glow cone */}
      <div
        className="absolute top-2 w-16 h-16 rounded-full blur-lg opacity-75"
        style={{
          background:
            'radial-gradient(circle, rgba(253, 224, 71, 0.72) 0%, rgba(245, 158, 11, 0.28) 52%, transparent 78%)',
        }}
      />
      <svg
        width="20"
        height="28"
        viewBox="0 0 20 28"
        className="relative z-10 drop-shadow-[0_3px_5px_rgba(0,0,0,0.65)]">
        <path
          d="M10 0 V5"
          stroke="#2F1B0C"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <path
          d="M5 5 H15 L13.2 8.5 H6.8 Z"
          fill="#D4A24C"
          stroke="#2F1B0C"
          strokeWidth="1.5"
        />
        <rect
          x="5"
          y="8.5"
          width="10"
          height="13"
          rx="2"
          fill="#F8EDD4"
          stroke="#2F1B0C"
          strokeWidth="1.6"
        />
        <line x1="10" y1="8.5" x2="10" y2="21.5" stroke="#5C3B1E" strokeWidth="1" />
        <ellipse cx="10" cy="15" rx="2.6" ry="3.8" fill="#D4A24C" />
        <ellipse cx="10" cy="15" rx="1.3" ry="2.1" fill="#FFFDF5" />
        <path
          d="M4.5 21.5 H15.5 L13.5 24.5 H6.5 Z"
          fill="#925E24"
          stroke="#2F1B0C"
          strokeWidth="1.5"
        />
      </svg>
    </div>
  );
}

const STONE_MORTAR_PATTERN =
  "url(\"data:image/svg+xml,%3Csvg width='72' height='48' viewBox='0 0 72 48' xmlns='http://www.w3.org/2000/svg'%3E%3Crect width='72' height='48' fill='none'/%3E%3Cpath d='M0 24 H72 M0 48 H72 M24 0 V24 M60 0 V24 M42 24 V48 M6 24 V48' stroke='rgba(255,220,170,0.06)' stroke-width='1.5'/%3E%3C/svg%3E\")";

export function MedievalMarketplaceModal({
  children,
  ariaLabel,
  maxWidthClass = 'max-w-[1220px]',
  className = '',
}: {
  children: React.ReactNode;
  ariaLabel: string;
  maxWidthClass?: string;
  className?: string;
}) {
  return (
    <div
      role="dialog"
      aria-label={ariaLabel}
      className={`relative w-full ${maxWidthClass} max-h-full flex flex-col overflow-hidden text-[#F8EDD4] rounded-2xl border-[4px] border-[#2F1B0C] shadow-[0_28px_60px_rgba(18,10,4,0.84),0_8px_0_#2F1B0C] ${className}`}
      style={{
        background:
          'radial-gradient(ellipse at 50% 18%, rgba(212, 162, 76, 0.22) 0%, rgba(60, 35, 18, 0.97) 56%, #29160A 100%)',
      }}>
      {/* Subtle stone-and-timber bazaar courtyard masonry texture */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0 opacity-85"
        style={{backgroundImage: STONE_MORTAR_PATTERN}}
      />

      {/* Warm amber lantern ambient pools around the stands */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0"
        style={{
          background:
            'radial-gradient(circle at 18% 35%, rgba(212, 162, 76, 0.16) 0%, transparent 40%), radial-gradient(circle at 50% 40%, rgba(212, 162, 76, 0.18) 0%, transparent 45%), radial-gradient(circle at 82% 35%, rgba(212, 162, 76, 0.16) 0%, transparent 40%), inset 0 0 36px rgba(18, 10, 4, 0.72)',
        }}
      />

      {/* Left & Right Weathered Oak Side Pillars */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 w-2 sm:w-3 z-20 border-r border-[#2F1B0C]"
        style={{
          background:
            'linear-gradient(90deg, #3C2312 0%, #5A361C 55%, #3C2312 100%)',
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 right-0 w-2 sm:w-3 z-20 border-l border-[#2F1B0C]"
        style={{
          background:
            'linear-gradient(90deg, #3C2312 0%, #5A361C 45%, #3C2312 100%)',
        }}
      />

      {/* Top Weathered Oak Market Beam & Hanging Brass Lanterns Eaves */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-2.5 z-30 border-b-2 border-[#2F1B0C]"
        style={{
          background:
            'repeating-linear-gradient(90deg, #5A361C 0px, #4C2C16 60px, #3C2312 62px, #5A361C 120px)',
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-2 inset-x-8 z-30 flex items-start justify-between [@media(max-height:450px)]:hidden">
        <HangingBazaarLantern className="hidden sm:flex" />
        <HangingBazaarLantern className="hidden md:flex" />
        <HangingBazaarLantern className="hidden sm:flex" />
      </div>

      {/* Brass Rivets on Timber Corners */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-3.5 left-3.5 z-30 w-2.5 h-2.5 rounded-full border border-[#2F1B0C] bg-[radial-gradient(circle_at_35%_30%,#F8EDD4,#D4A24C_60%,#784B14)] shadow-sm"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-3.5 right-3.5 z-30 w-2.5 h-2.5 rounded-full border border-[#2F1B0C] bg-[radial-gradient(circle_at_35%_30%,#F8EDD4,#D4A24C_60%,#784B14)] shadow-sm"
      />

      {/* Marketplace Content */}
      <div className="relative z-10 flex flex-col flex-1 min-h-0 w-full px-2 sm:px-3">
        {children}
      </div>
    </div>
  );
}

function TimberStallArtwork({
  family,
  wiggleKey,
  onTapStall,
  isCarousel,
  locked,
  unlockRound,
}: {
  family: IngredientFamily;
  wiggleKey: number;
  onTapStall: () => void;
  isCarousel: boolean;
  locked: boolean;
  unlockRound: number;
}) {
  const meta = INGREDIENT_META[family];
  const stallImageUrl =
    meta.stallImageUrl || `assets/images/${meta.stallAssetKey}.png`;
  const stallAspectRatio = meta.stallAspectRatioKey
    ? (getConfig(meta.stallAspectRatioKey) as number)
    : 1;

  return (
    <button
      type="button"
      key={`stall-art-${family}-${wiggleKey}`}
      onClick={onTapStall}
      aria-label={`${meta.name} Market Stand`}
      className={`group relative w-full shrink-0 rounded-xl border-[2px] border-[#2F1B0C] overflow-hidden shadow-[0_3px_0_#2F1B0C] transition-transform hover:scale-[1.02] active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A24C] ${
        isCarousel
          ? 'aspect-[10/9] max-h-[196px] sm:max-h-[216px]'
          : 'aspect-[10/9]'
      } ${wiggleKey > 0 ? 'animate-pouch-squish' : ''}`}
      style={{
        background:
          'radial-gradient(circle at 50% 48%, rgba(212, 162, 76, 0.34) 0%, #5A361C 50%, #3C2312 86%, #241308 100%)',
      }}>
      {/* Warm Candlelit Inner Glow behind the wooden booth */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0"
        style={{
          background:
            'radial-gradient(circle at 50% 46%, rgba(253, 212, 128, 0.44) 0%, rgba(168, 96, 36, 0.24) 50%, rgba(24, 12, 4, 0.56) 100%)',
        }}
      />

      {/* Painterly-Photorealistic Market Stall Artwork (with built-in seller & carved wooden sign) */}
      <div
        className={`relative z-10 w-full h-full flex items-center justify-center p-1 transition-all ${
          locked ? 'grayscale-[60%] opacity-75' : ''
        }`}>
        <img
          src={stallImageUrl}
          alt=""
          draggable={false}
          style={{aspectRatio: String(stallAspectRatio)}}
          className="max-w-full max-h-full w-full h-full object-contain drop-shadow-[0_6px_10px_rgba(16,8,2,0.75)] group-hover:scale-[1.03] transition-transform"
        />
      </div>

      {/* Subtle warm inner-shadow vignette frame */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-20 rounded-[10px]"
        style={{
          boxShadow:
            'inset 0 0 16px 4px rgba(28, 14, 4, 0.62), inset 0 0 28px rgba(79, 44, 16, 0.3)',
        }}
      />

      {/* ONLY keep the small Rd 2+ / Rd 3+ lock badge when a stand is locked */}
      {locked && (
        <span className="absolute bottom-1.5 left-1/2 -translate-x-1/2 z-30 px-2.5 py-0.5 rounded-full bg-[#2F1B0C]/95 border border-[#D4A24C] text-[#F8EDD4] text-[10px] font-black tabular-nums whitespace-nowrap shadow">
          Rd {unlockRound}+
        </span>
      )}
    </button>
  );
}

export function BazaarMarketStands({
  mode,
  currentRound,
  currentForecast,
  recipeSet,
  coins,
  marketStock,
  boughtFamilies,
  maxBuys,
  stageOrders = false,
  interactionDisabled = false,
  onBuyOffer,
}: {
  mode: 'buy' | 'peek';
  currentRound: number;
  currentForecast: GuildForecast | null;
  recipeSet: RecipeSetId;
  coins: number;
  marketStock: MarketStockMap;
  boughtFamilies: IngredientFamily[];
  maxBuys: number;
  stageOrders?: boolean;
  interactionDisabled?: boolean;
  onBuyOffer?: (
    offerId: string,
    family: IngredientFamily,
    value: 1 | 2 | 4,
    effectiveCost: number,
  ) => void;
}) {
  const {colorblindBadges, reducedMotion} = useAccessibility();
  const limitReached = boughtFamilies.length >= maxBuys;
  const [wigglingSeller, setWigglingSeller] = useState<Record<string, number>>(
    {},
  );
  const [swingingSign, setSwingingSign] = useState<Record<string, number>>({});
  const [activeIndex, setActiveIndex] = useState<number>(0);

  // Horizontal touch/pointer swipe tracking for mobile single-stand carousel
  const swipeOriginRef = useRef<{x: number; y: number} | null>(null);
  const tabsScrollRef = useRef<HTMLDivElement | null>(null);

  const selectStandIndex = (nextIdx: number) => {
    const wrapped =
      (nextIdx + PURCHASABLE_FAMILIES.length) % PURCHASABLE_FAMILIES.length;
    setActiveIndex(wrapped);
    gameAudio.playCrispClick();
    const container = tabsScrollRef.current;
    const btn = container?.children?.[wrapped] as HTMLElement | undefined;
    btn?.scrollIntoView?.({
      behavior: 'smooth',
      inline: 'center',
      block: 'nearest',
    });
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    const t = e.touches[0];
    if (!t) return;
    swipeOriginRef.current = {x: t.clientX, y: t.clientY};
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    const origin = swipeOriginRef.current;
    swipeOriginRef.current = null;
    const t = e.changedTouches[0];
    if (!origin || !t) return;
    const dx = t.clientX - origin.x;
    const dy = t.clientY - origin.y;
    if (Math.abs(dx) >= 36 && Math.abs(dx) > Math.abs(dy) * 1.15) {
      if (dx < 0) {
        selectStandIndex(activeIndex + 1);
      } else {
        selectStandIndex(activeIndex - 1);
      }
    }
  };

  const handlePointerDownSwipe = (e: React.PointerEvent) => {
    if (e.pointerType === 'touch') return;
    swipeOriginRef.current = {x: e.clientX, y: e.clientY};
  };

  const handlePointerUpSwipe = (e: React.PointerEvent) => {
    if (e.pointerType === 'touch') return;
    const origin = swipeOriginRef.current;
    swipeOriginRef.current = null;
    if (!origin) return;
    const dx = e.clientX - origin.x;
    const dy = e.clientY - origin.y;
    if (Math.abs(dx) >= 42 && Math.abs(dx) > Math.abs(dy) * 1.15) {
      if (dx < 0) {
        selectStandIndex(activeIndex + 1);
      } else {
        selectStandIndex(activeIndex - 1);
      }
    }
  };

  const renderStandCard = (
    family: IngredientFamily,
    _idx: number,
    isCarousel: boolean,
  ) => {
    const meta = INGREDIENT_META[family];
    const offers = MARKET_CATALOG.filter((o) => o.family === family);
    const unlockRound = offers.reduce(
      (minR, o) => Math.min(minR, o.unlockRound),
      99,
    );
    const isStandLocked = currentRound < unlockRound;
    const alreadyBought = boughtFamilies.includes(family);
    const isStandSoldOut =
      offers.length > 0 &&
      offers.every(
        (o) => getMarketStockCount(marketStock, o.family, o.value) <= 0,
      );
    const shortRule =
      recipeSet === 'apprentice'
        ? meta.shortEffectApprentice
        : meta.shortEffectGrandmaster;
    const fullRule =
      recipeSet === 'apprentice' ? meta.apprenticeRule : meta.grandmasterRule;
    const sellerWiggleKey = wigglingSeller[family] ?? 0;
    const signSwingKey = swingingSign[family] ?? 0;

    const renderOfferButton = (offer: (typeof offers)[number]) => {
      const locked = currentRound < offer.unlockRound;
      const stock = getMarketStockCount(
        marketStock,
        offer.family,
        offer.value,
      );
      const isOutOfStock = stock <= 0;
      const price = getOfferPrice(offer, currentForecast);
      const canAfford = coins >= price;
      const isBuyMode = mode === 'buy';
      const isEligibleAndAffordable =
        !locked && !isOutOfStock && !alreadyBought && !limitReached && canAfford;
      const canBuy = isBuyMode && isEligibleAndAffordable && !interactionDisabled;

      const tileClasses = `relative group flex-1 flex flex-col items-center justify-between gap-1 rounded-xl border-[2px] px-1 sm:px-1.5 py-1.5 transition-all tabular-nums ${
        isCarousel
          ? 'min-w-[48px] max-w-[140px] min-h-[58px]'
          : 'min-w-[54px] max-w-[132px] min-h-[54px]'
      } ${
        isOutOfStock
          ? 'bg-[#DEC8A0]/75 border-[#B9935A]/60 cursor-not-allowed'
          : locked || alreadyBought || limitReached || !canAfford
          ? 'bg-[#EBD5AA]/80 border-[#B9935A]/75 opacity-75 cursor-not-allowed'
          : isBuyMode
          ? 'bg-[#F8EDD4] hover:bg-[#FEF08A] border-[#2F1B0C] ring-1 ring-[#D4A24C]/70 shadow-[0_3px_0_#2F1B0C] cursor-pointer hover:-translate-y-0.5 active:translate-y-[1px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#15803D]'
          : 'bg-[#F8EDD4]/95 border-[#B9935A] ring-1 ring-[#D4A24C]/50 cursor-default'
      }`;

      const inner = (
        <>
          {/* TOP ROW: Token Value (+1 / +2 / +4) & Remaining Stock (×N or OUT OF STOCK) */}
          <div className="w-full flex items-center justify-between gap-0.5 px-0.5 leading-none">
            <span
              style={{fontFamily: getConfig('fontFamily')}}
              className={`text-sm sm:text-base font-black leading-none shrink-0 ${
                isOutOfStock
                  ? 'text-[#5C3B1E]/75'
                  : isEligibleAndAffordable
                  ? 'text-[#2F1B0C]'
                  : 'text-[#5C3B1E]'
              }`}>
              +{offer.value}
            </span>

            {isOutOfStock ? (
              <span className="px-1 py-[1px] rounded bg-[#A32020] border border-[#2F1B0C] text-[#F8EDD4] text-[6.5px] sm:text-[7.5px] font-black uppercase tracking-tight leading-[1.05] text-center">
                OUT OF STOCK
              </span>
            ) : (
              <span
                aria-label={`${stock} left in stock`}
                className={`px-1 py-[1px] rounded border border-[#B9935A] text-[9.5px] sm:text-[10px] font-black leading-none whitespace-nowrap shrink-0 ${
                  stock <= 2
                    ? 'bg-[#FED7AA] text-[#9A3412]'
                    : isEligibleAndAffordable
                    ? 'bg-[#FEF3C7] text-[#2F1B0C]'
                    : 'bg-[#EBD5AA] text-[#5C3B1E]'
                }`}>
                ×{stock}
              </span>
            )}
          </div>

          {/* BOTTOM PILL: Clean Text/Number-Only Coin Cost */}
          <div
            className={`w-full px-1.5 py-1 rounded-lg border-[1.5px] flex items-center justify-center text-xs sm:text-sm font-black leading-none transition-colors ${
              isOutOfStock
                ? 'bg-[#CFB78E] border-[#B9935A] text-[#5C3B1E]'
                : isEligibleAndAffordable
                ? 'bg-[#15803D] border-[#052E16] text-[#F8EDD4] shadow-[0_1.5px_0_#052E16]'
                : 'bg-[#D6BE93] border-[#B9935A] text-[#5C3B1E]'
            }`}>
            <span>{`${price}c`}</span>
          </div>

          {/* Bold Crimson X Cross-Off when Out of Stock */}
          {isOutOfStock && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center p-1">
              <svg
                viewBox="0 0 64 48"
                className="w-full h-full overflow-visible drop-shadow-[0_1px_1px_rgba(248,237,212,0.85)]">
                <line
                  x1="6"
                  y1="6"
                  x2="58"
                  y2="42"
                  stroke="#2F1B0C"
                  strokeWidth="7"
                  strokeLinecap="round"
                />
                <line
                  x1="58"
                  y1="6"
                  x2="6"
                  y2="42"
                  stroke="#2F1B0C"
                  strokeWidth="7"
                  strokeLinecap="round"
                />
                <line
                  x1="6"
                  y1="6"
                  x2="58"
                  y2="42"
                  stroke="#A32020"
                  strokeWidth="4.2"
                  strokeLinecap="round"
                />
                <line
                  x1="58"
                  y1="6"
                  x2="6"
                  y2="42"
                  stroke="#A32020"
                  strokeWidth="4.2"
                  strokeLinecap="round"
                />
              </svg>
            </div>
          )}
        </>
      );

      if (isBuyMode) {
        return (
          <button
            key={offer.id}
            type="button"
            aria-label={
              isOutOfStock
                ? `${meta.name} (${offer.value}) — Out of stock`
                : `${stageOrders ? "Request" : "Buy"} ${meta.name} (${offer.value}) for ${price} Coins (${stock} left)`
            }
            onClick={() => {
              if (isOutOfStock) return;
              onBuyOffer?.(offer.id, offer.family, offer.value, price);
            }}
            disabled={!canBuy}
            title={
              isOutOfStock
                ? `${meta.name} (${offer.value}) is out of stock`
                : locked
                ? `${meta.name} (${offer.value}) unlocks in Round ${offer.unlockRound}`
                : alreadyBought
                ? `Already ${stageOrders ? "requested" : "bought"} ${meta.name} this round`
                : limitReached
                ? `Market limit (${maxBuys} colors) reached`
                : !canAfford
                ? `Need ${price} Coins (have ${coins})`
                : `${stageOrders ? "Request" : "Buy"} ${meta.name} (${offer.value}) for ${price} Coins · ${stock} left`
            }
            className={tileClasses}>
            {inner}
          </button>
        );
      }

      return (
        <div key={offer.id} className={tileClasses}>
          {inner}
        </div>
      );
    };

    return (
      <div
        key={`${family}-${isCarousel ? 'car' : 'grid'}`}
        className={`relative rounded-xl border-[2.5px] border-[#3C2312] shadow-[0_6px_16px_rgba(18,10,4,0.58),0_0_18px_rgba(212,162,76,0.14)] overflow-hidden flex flex-col justify-between transition-all ${
          alreadyBought ? 'ring-2 ring-[#22C55E]' : ''
        } ${isCarousel ? 'w-full max-w-[390px] mx-auto' : 'w-full'}`}
        style={{
          background: alreadyBought
            ? 'linear-gradient(180deg, #3D4E35 0%, #2C3925 100%)'
            : isStandSoldOut
            ? 'linear-gradient(180deg, #4C2F18 0%, #341F0E 100%)'
            : 'linear-gradient(180deg, #5A361C 0%, #3C2312 100%)',
        }}>
        {/* Clean Stand Card Interior: Stall Art -> Ability Rules Box -> Token Tiers */}
        <div
          className={`relative flex-1 flex flex-col justify-between gap-2 p-2 ${
            isStandSoldOut ? 'opacity-75 saturate-75' : ''
          }`}>
          {/* 1. Clean stall_* artwork itself (contains seller & carved wooden sign) */}
          <TimberStallArtwork
            family={family}
            wiggleKey={reducedMotion ? 0 : sellerWiggleKey}
            onTapStall={() => {
              gameAudio.playHoverMicroTone();
              if (!reducedMotion) {
                setWigglingSeller((prev) => ({
                  ...prev,
                  [family]: (prev[family] ?? 0) + 1,
                }));
              }
            }}
            isCarousel={isCarousel}
            locked={isStandLocked}
            unlockRound={unlockRound}
          />

          {/* 2. Ultra-tight Ability Rules Box cleanly below the artwork */}
          <button
            type="button"
            key={`sign-${signSwingKey}`}
            onClick={() => {
              gameAudio.playCrispClick();
              setSwingingSign((prev) => ({
                ...prev,
                [family]: (prev[family] ?? 0) + 1,
              }));
            }}
            title={fullRule}
            className={`w-full text-left origin-top transition-transform flex flex-col justify-center ${
              signSwingKey > 0 ? 'animate-pouch-squish' : ''
            }`}>
            <div
              className="w-full px-2.5 py-1.5 rounded-lg border-[1.5px] border-[#B9935A] shadow-[inset_0_0_8px_rgba(92,59,30,0.12)] flex flex-col gap-0.5"
              style={{
                background:
                  'linear-gradient(180deg, #F8EDD4 0%, #EBD5AA 100%)',
              }}>
              <div className="flex items-center justify-between gap-1 border-b border-[#B9935A]/60 pb-0.5">
                <span className="text-[9px] font-black uppercase tracking-wider text-[#A32020]">
                  {colorblindBadges ? `[${meta.colorblindBadge}] ` : ''}
                  {meta.synergyBadge}
                </span>
                <span className="text-[8.5px] font-bold text-[#5C3B1E]">
                  {recipeSet === 'apprentice' ? 'Apprentice' : 'Grandmaster'}
                </span>
              </div>
              <div
                className={`${
                  isCarousel ? 'text-xs text-center' : 'text-[10.5px]'
                } font-bold text-[#2F1B0C] leading-snug`}>
                {shortRule}
              </div>
            </div>
          </button>

          {/* 3. Oak Counter Shelf with Purchasable Token Tiers / Buy Buttons (1, 2, 4) */}
          <div
            className="relative rounded-xl border-[2px] border-[#2F1B0C] px-1.5 py-2 shadow-inner"
            style={{
              background:
                'linear-gradient(180deg, #A8763C 0%, #7C5023 65%, #5A361C 100%)',
            }}>
            <div className="flex items-stretch justify-center gap-1 sm:gap-1.5">
              {offers.map((offer) => renderOfferButton(offer))}
            </div>
          </div>
        </div>

        {/* Whole-Stand Weathered Wooden SOLD OUT Plaque (when all tiers hit 0 stock) */}
        {isStandSoldOut && (
          <div
            aria-label={`${meta.name} Stand — Sold Out`}
            className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center overflow-hidden bg-[#1C0E06]/35">
            <div
              className="relative -rotate-12 w-[114%] py-1.5 px-3 border-y-[3px] border-x-2 border-[#2F1B0C] shadow-[0_5px_10px_rgba(24,12,4,0.65),inset_0_1px_0_rgba(248,237,212,0.35)] flex items-center justify-center"
              style={{
                background:
                  'repeating-linear-gradient(180deg, #9C6A36 0px, #9C6A36 4px, #7C5023 4px, #7C5023 9px, #5A361C 9px, #5A361C 12px)',
              }}>
              <span className="absolute top-1 left-3 w-2 h-2 rounded-full border border-[#2F1B0C] bg-[radial-gradient(circle_at_35%_30%,#F8EDD4,#D4A24C_55%,#784B14)] shadow-sm" />
              <span className="absolute bottom-1 left-3 w-2 h-2 rounded-full border border-[#2F1B0C] bg-[radial-gradient(circle_at_35%_30%,#F8EDD4,#D4A24C_55%,#784B14)] shadow-sm" />
              <span className="absolute top-1 right-3 w-2 h-2 rounded-full border border-[#2F1B0C] bg-[radial-gradient(circle_at_35%_30%,#F8EDD4,#D4A24C_55%,#784B14)] shadow-sm" />
              <span className="absolute bottom-1 right-3 w-2 h-2 rounded-full border border-[#2F1B0C] bg-[radial-gradient(circle_at_35%_30%,#F8EDD4,#D4A24C_55%,#784B14)] shadow-sm" />

              <div className="px-3 py-0.5 rounded border-2 border-[#2F1B0C] bg-[#F8EDD4]/95 shadow-inner">
                <span
                  className="text-sm sm:text-base font-black uppercase tracking-widest text-[#A32020] leading-none"
                  style={{
                    fontFamily: getConfig('fontFamily'),
                    textShadow: '0 1px 0 rgba(47,27,12,0.22)',
                  }}>
                  SOLD OUT
                </span>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  };

  const activeFamily =
    PURCHASABLE_FAMILIES[activeIndex] ?? PURCHASABLE_FAMILIES[0];

  return (
    <div className="w-full flex flex-col gap-2">
      {/* MOBILE (< 768px): Ingredient Filter Tab Bar + Single-Stand Swipeable Carousel */}
      <div className="md:hidden w-full flex flex-col gap-2">
        <div
          ref={tabsScrollRef}
          role="tablist"
          aria-label="Filter Bazaar Stands by Ingredient"
          className="w-full overflow-x-auto touch-auto whitespace-nowrap flex items-center gap-1.5 pb-1 px-0.5 snap-x">
          {PURCHASABLE_FAMILIES.map((family, idx) => {
            const meta = INGREDIENT_META[family];
            const offers = MARKET_CATALOG.filter((o) => o.family === family);
            const unlockRound = offers.reduce(
              (minR, o) => Math.min(minR, o.unlockRound),
              99,
            );
            const locked = currentRound < unlockRound;
            const bought = boughtFamilies.includes(family);
            const soldOut =
              offers.length > 0 &&
              offers.every(
                (o) => getMarketStockCount(marketStock, o.family, o.value) <= 0,
              );
            const isSelected = idx === activeIndex;

            return (
              <button
                key={family}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => selectStandIndex(idx)}
                className={`snap-center shrink-0 min-h-[38px] px-2.5 py-1 rounded-full border-2 text-xs font-extrabold flex items-center gap-1.5 transition-all ${
                  isSelected
                    ? 'bg-[#D4A24C] border-[#F8EDD4] text-[#2F1B0C] shadow-[0_2px_0_#2F1B0C]'
                    : 'bg-[#3C2312] border-[#B9935A] text-[#F8EDD4] hover:bg-[#5A361C]'
                }`}>
                <span
                  className="w-2.5 h-2.5 rounded-full border border-[#2F1B0C] shrink-0"
                  style={{backgroundColor: meta.color}}
                />
                {colorblindBadges && (
                  <span className="px-1 rounded bg-[#2F1B0C] text-[#F8EDD4] text-[9px] font-black leading-tight">
                    {meta.colorblindBadge}
                  </span>
                )}
                <span>{meta.name}</span>
                {bought && (
                  <span
                    aria-label="Bought"
                    className="px-1 py-[1px] rounded-full bg-[#15803D] text-[#F8EDD4] text-[8.5px] font-black leading-none">
                    ✓
                  </span>
                )}
                {soldOut && !bought && (
                  <span
                    aria-label="Sold Out"
                    className="px-1 py-[1px] rounded-full bg-[#A32020] text-[#F8EDD4] text-[8.5px] font-black leading-none">
                    0
                  </span>
                )}
                {locked && !soldOut && !bought && (
                  <span
                    aria-label={`Unlocks Round ${unlockRound}`}
                    className="px-1 py-[1px] rounded-full bg-[#7C2D12] text-[#F8EDD4] text-[8.5px] font-black tabular-nums leading-none">
                    R{unlockRound}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Single Active Market Stand + Left/Right Arrow Navigation & Horizontal Swipe */}
        <div
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          onPointerDown={handlePointerDownSwipe}
          onPointerUp={handlePointerUpSwipe}
          className="relative w-full flex items-center justify-center gap-1.5 touch-pan-y">
          <button
            type="button"
            onClick={() => selectStandIndex(activeIndex - 1)}
            aria-label="Previous Market Stand"
            className="shrink-0 min-w-[48px] min-h-[48px] w-12 h-12 rounded-full bg-[#F8EDD4] hover:bg-[#FFFDF5] active:scale-95 border-2 border-[#2F1B0C] shadow-[0_3px_0_#2F1B0C] text-[#2F1B0C] flex items-center justify-center z-20">
            <svg
              width="22"
              height="22"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true">
              <polyline points="15 18 9 12 15 6" />
            </svg>
          </button>

          <div className="flex-1 min-w-0">
            {renderStandCard(activeFamily, activeIndex, true)}
          </div>

          <button
            type="button"
            onClick={() => selectStandIndex(activeIndex + 1)}
            aria-label="Next Market Stand"
            className="shrink-0 min-w-[48px] min-h-[48px] w-12 h-12 rounded-full bg-[#F8EDD4] hover:bg-[#FFFDF5] active:scale-95 border-2 border-[#2F1B0C] shadow-[0_3px_0_#2F1B0C] text-[#2F1B0C] flex items-center justify-center z-20">
            <svg
              width="22"
              height="22"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true">
              <polyline points="9 18 15 12 9 6" />
            </svg>
          </button>
        </div>

        {/* Stand Counter Indicator */}
        <div className="flex items-center justify-center gap-1.5 text-[10.5px] font-extrabold tabular-nums text-[#F8EDD4]/90">
          <span>
            {activeIndex + 1}/{PURCHASABLE_FAMILIES.length} · Swipe
          </span>
        </div>
      </div>

      {/* DESKTOP (>= 768px): Clean Multi-Stand Overview Grid */}
      <div className="hidden md:grid md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2.5 w-full">
        {PURCHASABLE_FAMILIES.map((family, idx) =>
          renderStandCard(family, idx, false),
        )}
      </div>
    </div>
  );
}
