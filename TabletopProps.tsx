// tslint:disable
/* eslint-disable */
import React, {createContext, useContext, useEffect, useRef, useState} from 'react';
import {
  AccessibilitySettings,
  DEFAULT_ACCESSIBILITY_SETTINGS,
  getConfig,
  INGREDIENT_META,
  IngredientFamily,
} from './constants';

export const AccessibilityContext = createContext<AccessibilitySettings>(
  DEFAULT_ACCESSIBILITY_SETTINGS,
);

export function useAccessibility(): AccessibilitySettings {
  return useContext(AccessibilityContext);
}

const HANDFUL_LAYOUTS: Record<
  number,
  Array<{dx: number; dy: number; rot: number; delay: string}>
> = {
  1: [{dx: 0, dy: -2, rot: -6, delay: '0s'}],
  2: [
    {dx: -15, dy: -4, rot: -14, delay: '0s'},
    {dx: 15, dy: 4, rot: 13, delay: '0.18s'},
  ],
  3: [
    {dx: -16, dy: 6, rot: -15, delay: '0s'},
    {dx: 0, dy: -13, rot: 4, delay: '0.12s'},
    {dx: 16, dy: 7, rot: 14, delay: '0.24s'},
  ],
  4: [
    {dx: -15, dy: -11, rot: -13, delay: '0s'},
    {dx: 14, dy: -10, rot: 11, delay: '0.1s'},
    {dx: -13, dy: 11, rot: -9, delay: '0.2s'},
    {dx: 15, dy: 12, rot: 15, delay: '0.3s'},
  ],
};

const TOKEN_CLUSTER_OFFSETS: Record<
  1 | 2 | 4,
  Array<{dx: number; dy: number; rot: number; scale: number}>
> = {
  1: [{dx: 0, dy: 0, rot: 0, scale: 0.78}],
  2: [
    {dx: -0.17, dy: -0.07, rot: -10, scale: 0.54},
    {dx: 0.17, dy: 0.07, rot: 10, scale: 0.54},
  ],
  4: [
    {dx: -0.17, dy: -0.16, rot: -10, scale: 0.44},
    {dx: 0.17, dy: -0.15, rot: 10, scale: 0.44},
    {dx: -0.16, dy: 0.16, rot: -8, scale: 0.44},
    {dx: 0.17, dy: 0.17, rot: 12, scale: 0.44},
  ],
};

export function PhotographicTokenSpecimen({
  family,
  size,
  preloadedImg,
}: {
  family: IngredientFamily;
  size: number;
  preloadedImg?: HTMLImageElement | null;
}) {
  const meta = INGREDIENT_META[family];
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [family]);

  return (
    <div
      style={{width: size, height: size}}
      className="relative aspect-square rounded-full flex items-center justify-center pointer-events-none select-none overflow-hidden">
      {imgError ? (
        family === 'volatile_soot' ? (
          <svg
            viewBox="0 0 40 40"
            aria-hidden="true"
            className="w-[82%] h-[82%] drop-shadow-[0_1.5px_2px_rgba(24,12,4,0.45)]">
            <polygon
              points="7,16 15,6 30,9 35,22 26,34 10,30"
              fill="#EAE2CF"
              stroke="#5C3B1E"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            <path
              d="M12 16 L20 21 L29 14 M20 21 L17 30"
              fill="none"
              stroke="#F97316"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        ) : (
          <span
            aria-hidden="true"
            className="w-[78%] h-[78%] rounded-full border border-[#2F1B0C]/60 flex items-center justify-center font-black text-[#F8EDD4] shadow-inner"
            style={{
              backgroundColor: meta.badgeBg,
              fontSize: Math.max(9, Math.round(size * 0.42)),
            }}>
            {meta.name.charAt(0)}
          </span>
        )
      ) : (
        <img
          ref={imgRef}
          src={preloadedImg?.src || `assets/images/${meta.assetKey}.png`}
          alt=""
          draggable={false}
          onError={() => setImgError(true)}
          style={{
            filter:
              'contrast(1.04) saturate(1.05) drop-shadow(0 2px 3px rgba(24,12,4,0.55))',
            WebkitMaskImage:
              'radial-gradient(circle at center, rgba(0,0,0,1) 66%, rgba(0,0,0,0.88) 84%, rgba(0,0,0,0) 100%)',
            maskImage:
              'radial-gradient(circle at center, rgba(0,0,0,1) 66%, rgba(0,0,0,0.88) 84%, rgba(0,0,0,0) 100%)',
          }}
          className="w-full h-full aspect-square object-contain pointer-events-none"
        />
      )}
    </div>
  );
}

export function ClusteredIngredientToken({
  family,
  value = 1,
  size = 52,
  dimmed = false,
  outOfStock = false,
  showBadge = true,
  preloadedImg,
  className = '',
}: {
  family: IngredientFamily;
  value?: number;
  size?: number;
  dimmed?: boolean;
  outOfStock?: boolean;
  showBadge?: boolean;
  preloadedImg?: HTMLImageElement | null;
  className?: string;
}) {
  const {colorblindBadges, highContrast} = useAccessibility();
  const meta = INGREDIENT_META[family];
  const tier: 1 | 2 | 4 = value >= 4 ? 4 : value === 2 ? 2 : 1;
  const slots = TOKEN_CLUSTER_OFFSETS[tier];
  const badgeSize = Math.max(15, Math.round(size * 0.38));
  const badgeFontSize = size >= 50 ? 11 : size >= 38 ? 10 : 8.5;
  const cbBadgeSize = Math.max(14, Math.round(size * 0.36));
  const cbFontSize = size >= 50 ? 10 : size >= 38 ? 9 : 8;
  const isGoldBadge = tier === 4;
  const isDarkChip = family === 'iron_scarab';

  return (
    <div
      style={{width: size, height: size}}
      aria-label={value !== undefined ? `${meta.name} ${value}` : meta.name}
      className={`relative aspect-square inline-flex items-center justify-center shrink-0 select-none ${
        outOfStock
          ? 'grayscale opacity-50'
          : dimmed
          ? 'opacity-55 grayscale-[35%]'
          : ''
      } ${className}`}>
      {/* Beveled Colored Circular Token Base */}
      <div
        className={`relative w-full h-full rounded-full ${
          highContrast ? 'border-[3px] border-[#140A04]' : 'border-[2.5px] border-[#2F1B0C]'
        } flex items-center justify-center overflow-hidden`}
        style={{
          background: `radial-gradient(circle at 32% 28%, rgba(248,237,212,0.44) 0%, ${meta.color} 48%, ${meta.awningTrim} 100%)`,
          boxShadow:
            'inset 0 2px 3px rgba(255,255,255,0.55), inset 0 -3px 4px rgba(47,27,12,0.42), 0 3px 0 #2F1B0C, 0 5px 8px rgba(47,27,12,0.38)',
        }}>
        {/* Inner beveled cream/parchment rim */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-[3px] rounded-full border ${
            isDarkChip ? 'border-[#D4A24C]/55' : 'border-[#F8EDD4]/60'
          }`}
        />

        {/* Centered or Clustered 1 / 2 / 4 Painterly-Photorealistic Ingredient Specimens */}
        {slots.map((slot, idx) => (
          <div
            key={idx}
            style={{
              transform: `translate(${Math.round(slot.dx * size)}px, ${Math.round(slot.dy * size)}px) rotate(${slot.rot}deg)`,
            }}
            className="absolute flex items-center justify-center pointer-events-none">
            <PhotographicTokenSpecimen
              family={family}
              size={Math.max(14, Math.round(size * slot.scale))}
              preloadedImg={preloadedImg}
            />
          </div>
        ))}
      </div>

      {/* Crisp Colorblind Family Symbol Badge (W / P / C / D / M / ★ / B / ☀) */}
      {colorblindBadges && (
        <span
          aria-hidden="true"
          style={{
            width: cbBadgeSize,
            height: cbBadgeSize,
            fontSize: cbFontSize,
            lineHeight: 1,
          }}
          className="absolute -top-1 -left-1 rounded-full border-[2px] border-[#140A04] bg-[#2F1B0C] text-[#F8EDD4] flex items-center justify-center font-black shadow-[0_1.5px_0_#140A04]">
          {meta.colorblindBadge}
        </span>
      )}

      {/* Crisp Spot Value Badge (1, 2, or 4) */}
      {showBadge && (
        <span
          aria-hidden="true"
          style={{
            width: badgeSize,
            height: badgeSize,
            fontSize: badgeFontSize,
            lineHeight: 1,
          }}
          className={`absolute -bottom-1 -right-1 rounded-full border-[2px] border-[#2F1B0C] flex items-center justify-center font-black tabular-nums text-[#2F1B0C] shadow-[0_1.5px_0_#2F1B0C] ${
            isGoldBadge ? 'bg-[#F5D77F]' : 'bg-[#F8EDD4]'
          }`}>
          {value}
        </span>
      )}
    </div>
  );
}

export function HandfulCluster({
  family,
  value,
  isOverCauldron,
  canReturnToPouch = false,
  isOverPouch = false,
}: {
  family: IngredientFamily;
  value: number;
  isOverCauldron: boolean;
  canReturnToPouch?: boolean;
  isOverPouch?: boolean;
}) {
  const {colorblindBadges, reducedMotion} = useAccessibility();
  const count = Math.max(1, Math.min(4, value));
  const layout = HANDFUL_LAYOUTS[count] ?? HANDFUL_LAYOUTS[1];
  const meta = INGREDIENT_META[family];
  const showReturnTag = canReturnToPouch && isOverPouch;

  return (
    <div
      className={`relative flex flex-col items-center justify-center pointer-events-none select-none transition-transform duration-150 ${
        isOverCauldron || showReturnTag ? 'scale-110' : 'scale-100'
      }`}>
      {/* Soft warm aura when hovering over the cauldron or valid return pouch */}
      {(isOverCauldron || showReturnTag) && (
        <div
          aria-hidden="true"
          className="absolute -inset-6 rounded-full blur-md opacity-75"
          style={{
            background: showReturnTag
              ? 'radial-gradient(circle, rgba(192,132,252,0.82) 0%, rgba(107,33,168,0.35) 60%, rgba(0,0,0,0) 100%)'
              : 'radial-gradient(circle, rgba(253,224,71,0.75) 0%, rgba(16,185,129,0.35) 60%, rgba(0,0,0,0) 100%)',
          }}
        />
      )}

      {/* Ground/table shadow beneath the handful */}
      <div
        aria-hidden="true"
        className="absolute top-5 w-14 h-7 rounded-full bg-[#1C0F06]/40 blur-[5px]"
      />

      {/* Clustered 1..4 Painterly-Photorealistic Beveled Token Chips */}
      <div className="relative w-20 h-20 flex items-center justify-center">
        {layout.map((slot, idx) => (
          <div
            key={idx}
            style={{
              transform: `translate(${slot.dx}px, ${slot.dy}px) rotate(${slot.rot}deg)`,
              animationDelay: slot.delay,
            }}
            className={`absolute ${reducedMotion ? '' : 'animate-handful-sway'}`}>
            <ClusteredIngredientToken
              family={family}
              value={1}
              size={count >= 3 ? 34 : 40}
              showBadge={false}
            />
          </div>
        ))}
      </div>

      {/* Compact parchment grip tag */}
      <div
        className={`-mt-2 px-2 py-0.5 rounded-full border-2 border-[#2F1B0C] text-[10.5px] font-black tabular-nums whitespace-nowrap shadow-[0_2px_0_#2F1B0C] flex items-center gap-1 ${
          showReturnTag
            ? 'bg-[#6B21A8] text-[#F8EDD4]'
            : isOverCauldron
            ? 'bg-[#F5D77F] text-[#2F1B0C]'
            : 'bg-[#F8EDD4]/95 text-[#2F1B0C]'
        }`}>
        <span
          className="w-2 h-2 rounded-full border border-[#2F1B0C]/60 shrink-0"
          style={{backgroundColor: meta.color}}
        />
        <span>
          {showReturnTag
            ? 'Return'
            : `${value}× ${colorblindBadges ? `[${meta.colorblindBadge}] ` : ''}${meta.name}`}
        </span>
      </div>
    </div>
  );
}

// Deterministic gem placements inside the wooden & brass apothecary bowl hollow
const BOWL_GEM_SLOTS: Array<{
  leftPct: number;
  topPct: number;
  rot: number;
  scale: number;
}> = [
  {leftPct: 48, topPct: 48, rot: -10, scale: 1.0},
  {leftPct: 31, topPct: 45, rot: 18, scale: 0.96},
  {leftPct: 65, topPct: 47, rot: -22, scale: 0.96},
  {leftPct: 40, topPct: 60, rot: 12, scale: 0.98},
  {leftPct: 58, topPct: 61, rot: -14, scale: 0.95},
  {leftPct: 37, topPct: 34, rot: -24, scale: 0.92},
  {leftPct: 59, topPct: 34, rot: 21, scale: 0.92},
  {leftPct: 23, topPct: 54, rot: 30, scale: 0.9},
  {leftPct: 73, topPct: 55, rot: -28, scale: 0.9},
  {leftPct: 49, topPct: 31, rot: 8, scale: 0.94},
  {leftPct: 49, topPct: 65, rot: -6, scale: 0.94},
  {leftPct: 30, topPct: 62, rot: -18, scale: 0.88},
  {leftPct: 67, topPct: 62, rot: 15, scale: 0.88},
  {leftPct: 48, topPct: 42, rot: 26, scale: 1.02},
];

export function TableShardBowl({
  count,
  compact = false,
  onClickBowl,
}: {
  count: number;
  compact?: boolean;
  onClickBowl: () => void;
}) {
  const {reducedMotion} = useAccessibility();
  const [wiggleKey, setWiggleKey] = useState(0);
  const shown = Math.min(BOWL_GEM_SLOTS.length, Math.max(0, count));
  const shardAspect = getConfig('assetAetherShardAspectRatio') as number;

  return (
    <button
      type="button"
      onClick={() => {
        setWiggleKey((k) => k + 1);
        onClickBowl();
      }}
      aria-label={`Aether Shards bowl: ${count} Shards`}
      title={`Aether Shards on workbench: ${count} (Click to clink!)`}
      className={`group relative bg-transparent border-0 shadow-none p-0 flex flex-col items-center justify-center cursor-pointer select-none focus:outline-none transition-transform hover:scale-105 active:scale-95 ${
        wiggleKey > 0 && !reducedMotion ? 'animate-pouch-squish' : ''
      }`}>
      <div
        className={`relative ${
          compact
            ? 'w-[76px] h-[58px] sm:w-[94px] sm:h-[70px]'
            : 'w-[104px] h-[78px] xl:w-[114px] xl:h-[86px]'
        }`}>
        {/* Illustrated Wooden & Brass Apothecary Bowl */}
        <svg
          viewBox="0 0 120 90"
          className="w-full h-full overflow-visible drop-shadow-[0_6px_8px_rgba(32,16,4,0.55)]"
          aria-hidden="true">
          <defs>
            <linearGradient id="bowlWoodOuter" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#9C6434" />
              <stop offset="55%" stopColor="#6D401A" />
              <stop offset="100%" stopColor="#46260C" />
            </linearGradient>
            <radialGradient id="bowlHollow" cx="50%" cy="46%" r="55%">
              <stop offset="0%" stopColor="#3B200B" />
              <stop offset="70%" stopColor="#583214" />
              <stop offset="100%" stopColor="#7C4B22" />
            </radialGradient>
            <linearGradient id="bowlBrassRim" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FEF08A" />
              <stop offset="45%" stopColor="#D99B26" />
              <stop offset="100%" stopColor="#854D0E" />
            </linearGradient>
          </defs>

          {/* Table contact shadow */}
          <ellipse cx="60" cy="60" rx="54" ry="25" fill="rgba(28,14,4,0.38)" />

          {/* Lower carved wooden bowl belly */}
          <path
            d="M10 42 C10 71, 32 82, 60 82 C88 82, 110 71, 110 42 Z"
            fill="url(#bowlWoodOuter)"
            stroke="#2A1810"
            strokeWidth="2.8"
          />
          {/* Carved brass pedestal band */}
          <path
            d="M35 76 Q60 83 85 76"
            fill="none"
            stroke="url(#bowlBrassRim)"
            strokeWidth="3.5"
            strokeLinecap="round"
          />

          {/* Outer wooden lip + brass inlaid rim */}
          <ellipse
            cx="60"
            cy="40"
            rx="51"
            ry="27"
            fill="url(#bowlWoodOuter)"
            stroke="#2A1810"
            strokeWidth="2.8"
          />
          <ellipse
            cx="60"
            cy="40"
            rx="46"
            ry="23"
            fill="none"
            stroke="url(#bowlBrassRim)"
            strokeWidth="2.8"
          />

          {/* Recessed dish hollow */}
          <ellipse
            cx="60"
            cy="41"
            rx="42"
            ry="20"
            fill="url(#bowlHollow)"
            stroke="#2A1810"
            strokeWidth="1.8"
          />
          {/* Subtle wood grain lines inside empty dish */}
          <path
            d="M32 42 Q60 49 88 42 M40 35 Q60 39 80 35"
            fill="none"
            stroke="rgba(255,236,198,0.12)"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
        </svg>

        {/* Faceted Aether Shard Sprites Piled Inside the Bowl Hollow */}
        <div
          key={`gems-${wiggleKey}`}
          className="absolute inset-0 pointer-events-none">
          {BOWL_GEM_SLOTS.slice(0, shown).map((slot, idx) => {
            const gemW = compact ? 15 * slot.scale : 19 * slot.scale;
            const gemH = gemW / shardAspect;
            return (
              <img
                key={idx}
                src="assets/images/aether_shard.png"
                alt=""
                draggable={false}
                style={{
                  position: 'absolute',
                  left: `${slot.leftPct}%`,
                  top: `${slot.topPct}%`,
                  width: `${gemW}px`,
                  height: `${gemH}px`,
                  transform: `translate(-50%, -50%) rotate(${slot.rot}deg)`,
                }}
                className="object-contain drop-shadow-[0_2px_2px_rgba(0,0,0,0.65)]"
              />
            );
          })}
        </div>

        {/* Subtle Small Brass/Parchment Numeric Count Badge on Bowl Rim */}
        <span
          className="absolute -bottom-0.5 right-1 px-1.5 py-[1px] min-w-[20px] rounded-full border-[2px] border-[#2F1B0C] text-[10px] sm:text-[11px] font-black tabular-nums text-[#2F1B0C] leading-tight text-center shadow-[0_1.5px_0_#2F1B0C]"
          style={{
            background:
              'linear-gradient(180deg, #F8EDD4 0%, #D4A24C 100%)',
          }}>
          {count}
        </span>
      </div>
    </button>
  );
}
