import {SpriteConfig} from './utils/helper';

/**
 * Configuration for Alembic Brew.
 */
export const CONFIG = {
  // --- GAME ---
  title: {
    value: 'Alembic Brew',
    type: 'string',
    label: 'Game Title',
    group: 'GAME',
  },
  playerSprite: {
    value: undefined as SpriteConfig | undefined,
    type: 'sprite',
    label: 'Player Sprite',
    group: 'Visuals',
  },
  baseCanvasWidth: {
    value: 980,
    type: 'number',
    label: 'Base Canvas Width',
    group: 'GAME',
  },
  baseCanvasHeight: {
    value: 840,
    type: 'number',
    label: 'Base Canvas Height',
    group: 'GAME',
  },

  // --- SYSTEM ---
  targetFPS: {
    value: 60,
    type: 'number',
    label: 'Target FPS',
    group: 'SYSTEM',
  },
  stepMs: {
    value: 1000 / 60,
    type: 'number',
    label: 'Step MS',
    group: 'SYSTEM',
  },
  maxSubSteps: {
    value: 5,
    type: 'number',
    label: 'Max Sub Steps',
    group: 'SYSTEM',
  },

  // --- THEME ---
  backgroundColor: {
    value: '#d7a66c',
    type: 'color',
    label: 'Background Color',
    group: 'THEME',
  },
  primaryColor: {
    value: '#c99738',
    type: 'color',
    label: 'Primary Brass Color',
    group: 'THEME',
  },
  emeraldColor: {
    value: '#10b981',
    type: 'color',
    label: 'Crucible Emerald Color',
    group: 'THEME',
  },
  coralDangerColor: {
    value: '#e11d48',
    type: 'color',
    label: 'Volatility Danger Color',
    group: 'THEME',
  },
  cyanAetherColor: {
    value: '#0ea5e9',
    type: 'color',
    label: 'Aether Sky Color',
    group: 'THEME',
  },
  fontFamily: {
    value: "'Cinzel Decorative', 'Fraunces', Georgia, serif",
    type: 'string',
    label: 'Display Font Family',
    group: 'THEME',
  },
  bodyFontFamily: {
    value: "'Crimson Pro', Georgia, serif",
    type: 'string',
    label: 'Body Font Family',
    group: 'THEME',
  },

  // --- AUDIO ---
  defaultMusicVolume: {
    value: 0.25,
    type: 'number',
    label: 'Default Music Volume',
    group: 'AUDIO',
  },
  defaultSfxVolume: {
    value: 0.65,
    type: 'number',
    label: 'Default SFX Volume',
    group: 'AUDIO',
  },

  // --- RULES ---
  totalRounds: {
    value: 9,
    type: 'number',
    label: 'Total Brewing Rounds',
    group: 'Rules',
  },
  maxVolatileSoot: {
    value: 7,
    type: 'number',
    label: 'Boil-Over Soot Limit',
    group: 'Rules',
  },
  startingShards: {
    value: 1,
    type: 'number',
    label: 'Starting Aether Shards',
    group: 'Rules',
  },
  shardUpgradeCost: {
    value: 2,
    type: 'number',
    label: 'Shard Upgrade Cost',
    group: 'Rules',
  },
  maxMarketBuysPerRound: {
    value: 2,
    type: 'number',
    label: 'Max Market Buys / Round',
    group: 'Rules',
  },
  soloVictoryThreshold: {
    value: 52,
    type: 'number',
    label: 'Solo Guild Rank VP Target',
    group: 'Rules',
  },
  maxCrucibleSlot: {
    value: 33,
    type: 'number',
    label: 'Max Crucible Track Slot',
    group: 'Rules',
  },
  tokenArcDurationSec: {
    value: 0.36,
    type: 'number',
    label: 'Token Toss Duration (s)',
    group: 'Rules',
  },

  // --- ASSETS (Derived strictly from read_assets_metadata) ---
  assetWorkbenchBgAspectRatio: {
    value: 1376 / 768,
    type: 'number',
    label: 'Workbench BG Aspect Ratio',
    group: 'ASSETS',
  },
  assetWorkbenchBgWidth: {
    value: 1376,
    type: 'number',
    label: 'Workbench BG Width',
    group: 'ASSETS',
  },
  assetWorkbenchBgHeight: {
    value: 768,
    type: 'number',
    label: 'Workbench BG Height',
    group: 'ASSETS',
  },
  assetTitleApothecaryCrestAspectRatio: {
    value: 479 / 656,
    type: 'number',
    label: 'Title Apothecary Crest Aspect Ratio',
    group: 'ASSETS',
  },
  assetTitleApothecaryCrestWidth: {
    value: 479,
    type: 'number',
    label: 'Title Apothecary Crest Width',
    group: 'ASSETS',
  },
  assetTitleApothecaryCrestHeight: {
    value: 656,
    type: 'number',
    label: 'Title Apothecary Crest Height',
    group: 'ASSETS',
  },
  assetEmeraldCrucibleAspectRatio: {
    value: 800 / 660,
    type: 'number',
    label: 'Emerald Crucible Aspect Ratio',
    group: 'ASSETS',
  },
  assetEmeraldCrucibleWidth: {
    value: 800,
    type: 'number',
    label: 'Emerald Crucible Width',
    group: 'ASSETS',
  },
  assetEmeraldCrucibleHeight: {
    value: 660,
    type: 'number',
    label: 'Emerald Crucible Height',
    group: 'ASSETS',
  },
  assetVelvetPouchAspectRatio: {
    value: 804 / 744,
    type: 'number',
    label: 'Velvet Pouch Aspect Ratio',
    group: 'ASSETS',
  },
  assetVelvetPouchWidth: {
    value: 804,
    type: 'number',
    label: 'Velvet Pouch Width',
    group: 'ASSETS',
  },
  assetVelvetPouchHeight: {
    value: 744,
    type: 'number',
    label: 'Velvet Pouch Height',
    group: 'ASSETS',
  },
  assetCoolantFlaskAspectRatio: {
    value: 566 / 768,
    type: 'number',
    label: 'Coolant Flask Aspect Ratio',
    group: 'ASSETS',
  },
  assetCoolantFlaskWidth: {
    value: 566,
    type: 'number',
    label: 'Coolant Flask Width',
    group: 'ASSETS',
  },
  assetCoolantFlaskHeight: {
    value: 768,
    type: 'number',
    label: 'Coolant Flask Height',
    group: 'ASSETS',
  },
  assetAetherShardAspectRatio: {
    value: 634 / 752,
    type: 'number',
    label: 'Aether Shard Aspect Ratio',
    group: 'ASSETS',
  },
  assetAetherShardWidth: {
    value: 634,
    type: 'number',
    label: 'Aether Shard Width',
    group: 'ASSETS',
  },
  assetAetherShardHeight: {
    value: 752,
    type: 'number',
    label: 'Aether Shard Height',
    group: 'ASSETS',
  },
  assetTokenVolatileSootAspectRatio: {
    value: 720 / 720,
    type: 'number',
    label: 'Soot Aspect Ratio',
    group: 'ASSETS',
  },
  assetTokenVolatileSootWidth: {
    value: 720,
    type: 'number',
    label: 'Soot Width',
    group: 'ASSETS',
  },
  assetTokenVolatileSootHeight: {
    value: 720,
    type: 'number',
    label: 'Soot Height',
    group: 'ASSETS',
  },
  assetTokenSolarCitronAspectRatio: {
    value: 688 / 688,
    type: 'number',
    label: 'Citron Aspect Ratio',
    group: 'ASSETS',
  },
  assetTokenSolarCitronWidth: {
    value: 688,
    type: 'number',
    label: 'Citron Width',
    group: 'ASSETS',
  },
  assetTokenSolarCitronHeight: {
    value: 688,
    type: 'number',
    label: 'Citron Height',
    group: 'ASSETS',
  },
  assetTokenAzureDewbellAspectRatio: {
    value: 729 / 723,
    type: 'number',
    label: 'Dewbell Aspect Ratio',
    group: 'ASSETS',
  },
  assetTokenAzureDewbellWidth: {
    value: 729,
    type: 'number',
    label: 'Dewbell Width',
    group: 'ASSETS',
  },
  assetTokenAzureDewbellHeight: {
    value: 723,
    type: 'number',
    label: 'Dewbell Height',
    group: 'ASSETS',
  },
  assetTokenScarletEmberrootAspectRatio: {
    value: 736 / 545,
    type: 'number',
    label: 'Potato Aspect Ratio',
    group: 'ASSETS',
  },
  assetTokenScarletEmberrootWidth: {
    value: 736,
    type: 'number',
    label: 'Potato Width',
    group: 'ASSETS',
  },
  assetTokenScarletEmberrootHeight: {
    value: 545,
    type: 'number',
    label: 'Potato Height',
    group: 'ASSETS',
  },
  assetTokenVioletStarcapAspectRatio: {
    value: 530 / 624,
    type: 'number',
    label: 'Starcap Aspect Ratio',
    group: 'ASSETS',
  },
  assetTokenVioletStarcapWidth: {
    value: 530,
    type: 'number',
    label: 'Starcap Width',
    group: 'ASSETS',
  },
  assetTokenVioletStarcapHeight: {
    value: 624,
    type: 'number',
    label: 'Starcap Height',
    group: 'ASSETS',
  },
  assetTokenGildedSuncombAspectRatio: {
    value: 686 / 686,
    type: 'number',
    label: 'Suncomb Aspect Ratio',
    group: 'ASSETS',
  },
  assetTokenGildedSuncombWidth: {
    value: 686,
    type: 'number',
    label: 'Suncomb Width',
    group: 'ASSETS',
  },
  assetTokenGildedSuncombHeight: {
    value: 686,
    type: 'number',
    label: 'Suncomb Height',
    group: 'ASSETS',
  },
  assetTokenSilverMoonfernAspectRatio: {
    value: 595 / 586,
    type: 'number',
    label: 'Moonfern Aspect Ratio',
    group: 'ASSETS',
  },
  assetTokenSilverMoonfernWidth: {
    value: 595,
    type: 'number',
    label: 'Moonfern Width',
    group: 'ASSETS',
  },
  assetTokenSilverMoonfernHeight: {
    value: 586,
    type: 'number',
    label: 'Moonfern Height',
    group: 'ASSETS',
  },
  assetTokenIronScarabAspectRatio: {
    value: 660 / 659,
    type: 'number',
    label: 'Scarab Aspect Ratio',
    group: 'ASSETS',
  },
  assetTokenIronScarabWidth: {
    value: 660,
    type: 'number',
    label: 'Scarab Width',
    group: 'ASSETS',
  },
  assetTokenIronScarabHeight: {
    value: 659,
    type: 'number',
    label: 'Scarab Height',
    group: 'ASSETS',
  },
  assetStallPotatoAspectRatio: {
    value: 911 / 860,
    type: 'number',
    label: 'Potato Stall Aspect Ratio',
    group: 'ASSETS',
  },
  assetStallPotatoWidth: {
    value: 911,
    type: 'number',
    label: 'Potato Stall Width',
    group: 'ASSETS',
  },
  assetStallPotatoHeight: {
    value: 860,
    type: 'number',
    label: 'Potato Stall Height',
    group: 'ASSETS',
  },
  assetStallCitronAspectRatio: {
    value: 816 / 828,
    type: 'number',
    label: 'Citron Stall Aspect Ratio',
    group: 'ASSETS',
  },
  assetStallCitronWidth: {
    value: 816,
    type: 'number',
    label: 'Citron Stall Width',
    group: 'ASSETS',
  },
  assetStallCitronHeight: {
    value: 828,
    type: 'number',
    label: 'Citron Stall Height',
    group: 'ASSETS',
  },
  assetStallDewbellAspectRatio: {
    value: 715 / 793,
    type: 'number',
    label: 'Dewbell Stall Aspect Ratio',
    group: 'ASSETS',
  },
  assetStallDewbellWidth: {
    value: 715,
    type: 'number',
    label: 'Dewbell Stall Width',
    group: 'ASSETS',
  },
  assetStallDewbellHeight: {
    value: 793,
    type: 'number',
    label: 'Dewbell Stall Height',
    group: 'ASSETS',
  },
  assetStallMoonfernAspectRatio: {
    value: 784 / 720,
    type: 'number',
    label: 'Moonfern Stall Aspect Ratio',
    group: 'ASSETS',
  },
  assetStallMoonfernWidth: {
    value: 784,
    type: 'number',
    label: 'Moonfern Stall Width',
    group: 'ASSETS',
  },
  assetStallMoonfernHeight: {
    value: 720,
    type: 'number',
    label: 'Moonfern Stall Height',
    group: 'ASSETS',
  },
  assetStallStarcapAspectRatio: {
    value: 674 / 668,
    type: 'number',
    label: 'Starcap Stall Aspect Ratio',
    group: 'ASSETS',
  },
  assetStallStarcapWidth: {
    value: 674,
    type: 'number',
    label: 'Starcap Stall Width',
    group: 'ASSETS',
  },
  assetStallStarcapHeight: {
    value: 668,
    type: 'number',
    label: 'Starcap Stall Height',
    group: 'ASSETS',
  },
  assetStallScarabAspectRatio: {
    value: 674 / 756,
    type: 'number',
    label: 'Scarab Stall Aspect Ratio',
    group: 'ASSETS',
  },
  assetStallScarabWidth: {
    value: 674,
    type: 'number',
    label: 'Scarab Stall Width',
    group: 'ASSETS',
  },
  assetStallScarabHeight: {
    value: 756,
    type: 'number',
    label: 'Scarab Stall Height',
    group: 'ASSETS',
  },
  assetStallSuncombAspectRatio: {
    value: 794 / 801,
    type: 'number',
    label: 'Suncomb Stall Aspect Ratio',
    group: 'ASSETS',
  },
  assetStallSuncombWidth: {
    value: 794,
    type: 'number',
    label: 'Suncomb Stall Width',
    group: 'ASSETS',
  },
  assetStallSuncombHeight: {
    value: 801,
    type: 'number',
    label: 'Suncomb Stall Height',
    group: 'ASSETS',
  },
};

// Merge customized config values if present (injected by Playground)
const {playgroundConfig} = globalThis as {
  playgroundConfig?: Record<string, unknown>;
};
if (playgroundConfig) {
  for (const [key, value] of Object.entries(playgroundConfig)) {
    if (key in CONFIG) {
      Object.assign(CONFIG[key as keyof typeof CONFIG], {value});
    }
  }
}

export type ConfigKey = keyof typeof CONFIG;

export function getConfig<K extends ConfigKey>(
  key: K,
): (typeof CONFIG)[K]['value'] {
  return CONFIG[key].value;
}

export const PRESETS = {};

// ============================================================================
// ALEMBIC BREW GAME DATA TABLES
// ============================================================================

export type IngredientFamily =
  | 'volatile_soot'
  | 'solar_citron'
  | 'azure_dewbell'
  | 'scarlet_emberroot'
  | 'violet_starcap'
  | 'gilded_suncomb'
  | 'silver_moonfern'
  | 'iron_scarab';

export type RecipeSetId = 'apprentice' | 'grandmaster';

export type TextSizeMode = 'small' | 'medium' | 'large';

export interface AccessibilitySettings {
  textSize: TextSizeMode;
  highContrast: boolean;
  reducedMotion: boolean;
  colorblindBadges: boolean;
}

export const DEFAULT_ACCESSIBILITY_SETTINGS: AccessibilitySettings = {
  textSize: 'small',
  highContrast: false,
  reducedMotion: false,
  colorblindBadges: false,
};

export interface IngredientMeta {
  family: IngredientFamily;
  name: string;
  colorblindBadge: string;
  sellerName: string;
  sellerTitle: string;
  assetKey: string;
  stallAssetKey: string;
  stallImageUrl: string;
  stallAspectRatioKey?: ConfigKey;
  color: string;
  badgeBg: string;
  awningColor: string;
  awningStripeLight: string;
  awningTrim: string;
  synergyBadge: string;
  shortEffectApprentice: string;
  shortEffectGrandmaster: string;
  apprenticeRule: string;
  grandmasterRule: string;
}

export const INGREDIENT_META: Record<IngredientFamily, IngredientMeta> = {
  volatile_soot: {
    family: 'volatile_soot',
    name: 'Soot',
    colorblindBadge: 'W',
    sellerName: 'Soot Sprite',
    sellerTitle: 'Chimney Hazard',
    assetKey: 'token_volatile_soot',
    stallAssetKey: '',
    stallImageUrl: '',
    color: '#F8EDD4',
    badgeBg: '#3C2312',
    awningColor: '#5A361C',
    awningStripeLight: '#F8EDD4',
    awningTrim: '#2F1B0C',
    synergyBadge: 'Hazard',
    shortEffectApprentice: 'Adds Soot; >7 boils over',
    shortEffectGrandmaster: 'Adds Soot; >7 boils over',
    apprenticeRule: 'Adds Soot value. Over 7 boils over.',
    grandmasterRule: 'Adds Soot value. Over 7 boils over.',
  },
  scarlet_emberroot: {
    family: 'scarlet_emberroot',
    name: 'Potato',
    colorblindBadge: 'P',
    sellerName: 'Farmer Sprout',
    sellerTitle: 'Root Grower',
    assetKey: 'token_scarlet_emberroot',
    stallAssetKey: 'stall_potato',
    stallImageUrl: 'assets/images/stall_potato.png',
    stallAspectRatioKey: 'assetStallPotatoAspectRatio',
    color: '#F97316',
    badgeBg: '#7C2D12',
    awningColor: '#EA580C',
    awningStripeLight: '#FFF7ED',
    awningTrim: '#9A3412',
    synergyBadge: 'Basic',
    shortEffectApprentice: 'Moves +1 Spot · Safe filler',
    shortEffectGrandmaster: 'Moves +1 Spot · Safe filler',
    apprenticeRule: 'Moves +1 Spot. Fuels Suncomb.',
    grandmasterRule: 'Moves +1 Spot. Fuels Suncomb.',
  },
  solar_citron: {
    family: 'solar_citron',
    name: 'Citron',
    colorblindBadge: 'C',
    sellerName: 'Granny Citra',
    sellerTitle: 'Citrus Herbalist',
    assetKey: 'token_solar_citron',
    stallAssetKey: 'stall_citron',
    stallImageUrl: 'assets/images/stall_citron.png',
    stallAspectRatioKey: 'assetStallCitronAspectRatio',
    color: '#FACC15',
    badgeBg: '#422e09',
    awningColor: '#EAB308',
    awningStripeLight: '#FEFCE8',
    awningTrim: '#A16207',
    synergyBadge: 'Rd 2+ · Immediate',
    shortEffectApprentice: 'Returns previous Soot to pouch',
    shortEffectGrandmaster: 'Returns prev Soot + 1 Spot',
    apprenticeRule: 'If previous chip is Soot, return it to pouch.',
    grandmasterRule: 'Return previous Soot to pouch + 1 Spot.',
  },
  azure_dewbell: {
    family: 'azure_dewbell',
    name: 'Dewbell',
    colorblindBadge: 'D',
    sellerName: 'Pip Dewdrop',
    sellerTitle: 'Rain Peddler',
    assetKey: 'token_azure_dewbell',
    stallAssetKey: 'stall_dewbell',
    stallImageUrl: 'assets/images/stall_dewbell.png',
    stallAspectRatioKey: 'assetStallDewbellAspectRatio',
    color: '#38BDF8',
    badgeBg: '#0c2d48',
    awningColor: '#1D4ED8',
    awningStripeLight: '#EFF6FF',
    awningTrim: '#1E3A8A',
    synergyBadge: 'Immediate',
    shortEffectApprentice: 'Peek 1/2/4; place 1 or return',
    shortEffectGrandmaster: 'Peek 1/2/4; place (+1 Shard) or return',
    apprenticeRule: 'Draw 1/2/4 chips; place 1 or return all.',
    grandmasterRule: 'Draw 1/2/4; place 1 (+1 Shard) or return all.',
  },
  silver_moonfern: {
    family: 'silver_moonfern',
    name: 'Moonfern',
    colorblindBadge: 'M',
    sellerName: 'Willow Fern',
    sellerTitle: 'Mist Botanist',
    assetKey: 'token_silver_moonfern',
    stallAssetKey: 'stall_moonfern',
    stallImageUrl: 'assets/images/stall_moonfern.png',
    stallAspectRatioKey: 'assetStallMoonfernAspectRatio',
    color: '#22C55E',
    badgeBg: '#11343d',
    awningColor: '#15803D',
    awningStripeLight: '#ECFDF5',
    awningTrim: '#064E3B',
    synergyBadge: 'Round End',
    shortEffectApprentice: '+1 Shard in last 2 Spots',
    shortEffectGrandmaster: '+1 Shard & +1 VP in last 2 Spots',
    apprenticeRule: '+1 Shard per Moonfern in last 2 Spots.',
    grandmasterRule: '+1 Shard & +1 VP per Moonfern in last 2 Spots.',
  },
  violet_starcap: {
    family: 'violet_starcap',
    name: 'Starcap',
    colorblindBadge: '★',
    sellerName: 'Madame Vesper',
    sellerTitle: 'Astral Seer',
    assetKey: 'token_violet_starcap',
    stallAssetKey: 'stall_starcap',
    stallImageUrl: 'assets/images/stall_starcap.png',
    stallAspectRatioKey: 'assetStallStarcapAspectRatio',
    color: '#A855F7',
    badgeBg: '#2e164d',
    awningColor: '#6B21A8',
    awningStripeLight: '#FAF5FF',
    awningTrim: '#4C1D95',
    synergyBadge: 'Rd 3+ · Round End',
    shortEffectApprentice: '1:1v · 2:1v+1s · 3+:2v+1 Start Drop',
    shortEffectGrandmaster: '1:2v · 2:2v+1s · 3+:4v+2 Start Drop',
    apprenticeRule: '1 = 1 VP · 2 = 1 VP+1 Shard · 3+ = 2 VP+1 Start Drop.',
    grandmasterRule: '1 = 2 VP · 2 = 2 VP+1 Shard · 3+ = 4 VP+2 Start Drop.',
  },
  iron_scarab: {
    family: 'iron_scarab',
    name: 'Scarab',
    colorblindBadge: 'B',
    sellerName: 'Tinker Scarab',
    sellerTitle: 'Curio Dealer',
    assetKey: 'token_iron_scarab',
    stallAssetKey: 'stall_scarab',
    stallImageUrl: 'assets/images/stall_scarab.png',
    stallAspectRatioKey: 'assetStallScarabAspectRatio',
    color: '#3A2A1E',
    badgeBg: '#2F1B0C',
    awningColor: '#3C2312',
    awningStripeLight: '#F8EDD4',
    awningTrim: '#261408',
    synergyBadge: 'Round End',
    shortEffectApprentice: 'Most: +1 Start Drop · Sole: +1 Shard',
    shortEffectGrandmaster: 'Most: +2 Start Drop · Sole: +1 Shard',
    apprenticeRule: 'Tied most: +1 Start Drop · Sole most: +1 Start Drop +1 Shard.',
    grandmasterRule: 'Tied most: +2 Start Drop · Sole most: +2 Start Drop +1 Shard.',
  },
  gilded_suncomb: {
    family: 'gilded_suncomb',
    name: 'Suncomb',
    colorblindBadge: '☀',
    sellerName: 'Barnaby Comb',
    sellerTitle: 'Amber Apiarist',
    assetKey: 'token_gilded_suncomb',
    stallAssetKey: 'stall_suncomb',
    stallImageUrl: 'assets/images/stall_suncomb.png',
    stallAspectRatioKey: 'assetStallSuncombAspectRatio',
    color: '#F59E0B',
    badgeBg: '#423307',
    awningColor: '#D97706',
    awningStripeLight: '#FFFBEB',
    awningTrim: '#92400E',
    synergyBadge: 'Immediate',
    shortEffectApprentice: '+1 Spot if 1–2 Potatoes · +2 if 3+',
    shortEffectGrandmaster: '+1 extra Spot per Potato in pot',
    apprenticeRule: '+1 Spot if 1–2 Potatoes in pot, +2 Spots if 3+.',
    grandmasterRule: '+1 extra Spot per Potato already in pot.',
  },
};

export type MarketStockMap = Record<
  IngredientFamily,
  Partial<Record<1 | 2 | 4, number>>
>;

export interface MarketOffer {
  id: string;
  family: IngredientFamily;
  value: 1 | 2 | 4;
  cost: number;
  unlockRound: number;
  stockPerPlayer: number;
}

export const PURCHASABLE_FAMILIES: IngredientFamily[] = [
  'scarlet_emberroot',
  'solar_citron',
  'azure_dewbell',
  'silver_moonfern',
  'violet_starcap',
  'iron_scarab',
  'gilded_suncomb',
];

export const MARKET_CATALOG: MarketOffer[] = [
  {id: 'ember_1', family: 'scarlet_emberroot', value: 1, cost: 3, unlockRound: 1, stockPerPlayer: 5},
  {id: 'azure_1', family: 'azure_dewbell', value: 1, cost: 5, unlockRound: 1, stockPerPlayer: 4},
  {id: 'azure_2', family: 'azure_dewbell', value: 2, cost: 10, unlockRound: 1, stockPerPlayer: 3},
  {id: 'azure_4', family: 'azure_dewbell', value: 4, cost: 19, unlockRound: 1, stockPerPlayer: 3},
  {id: 'suncomb_1', family: 'gilded_suncomb', value: 1, cost: 6, unlockRound: 1, stockPerPlayer: 4},
  {id: 'suncomb_2', family: 'gilded_suncomb', value: 2, cost: 10, unlockRound: 1, stockPerPlayer: 3},
  {id: 'suncomb_4', family: 'gilded_suncomb', value: 4, cost: 16, unlockRound: 1, stockPerPlayer: 3},
  {id: 'citron_1', family: 'solar_citron', value: 1, cost: 8, unlockRound: 2, stockPerPlayer: 4},
  {id: 'citron_2', family: 'solar_citron', value: 2, cost: 12, unlockRound: 2, stockPerPlayer: 3},
  {id: 'citron_4', family: 'solar_citron', value: 4, cost: 18, unlockRound: 2, stockPerPlayer: 3},
  {id: 'moonfern_1', family: 'silver_moonfern', value: 1, cost: 4, unlockRound: 1, stockPerPlayer: 4},
  {id: 'moonfern_2', family: 'silver_moonfern', value: 2, cost: 8, unlockRound: 1, stockPerPlayer: 3},
  {id: 'moonfern_4', family: 'silver_moonfern', value: 4, cost: 14, unlockRound: 1, stockPerPlayer: 3},
  {id: 'starcap_1', family: 'violet_starcap', value: 1, cost: 9, unlockRound: 3, stockPerPlayer: 4},
  {id: 'scarab_1', family: 'iron_scarab', value: 1, cost: 10, unlockRound: 1, stockPerPlayer: 3},
];

export type GuildBonusDieFace =
  | '+1 VP'
  | '+2 VP'
  | '+1 Shard'
  | '+1 Start Drop'
  | '+1 Potato';

export const GUILD_BONUS_DIE_FACES: GuildBonusDieFace[] = [
  '+1 VP',
  '+1 VP',
  '+2 VP',
  '+1 Shard',
  '+1 Start Drop',
  '+1 Potato',
];

export interface SlotReward {
  slot: number;
  coins: number;
  vp: number;
  sparkle: boolean;
  name?: string;
}

export const SPARKLE_SLOTS = new Set([5, 9, 13, 16, 20, 24, 28, 30, 32]);

export const CRUCIBLE_TRACK: SlotReward[] = [
  {slot: 0, coins: 0, vp: 0, sparkle: false, name: 'Start Drop Base'},
  {slot: 1, coins: 1, vp: 0, sparkle: false},
  {slot: 2, coins: 2, vp: 0, sparkle: false},
  {slot: 3, coins: 3, vp: 0, sparkle: false},
  {slot: 4, coins: 4, vp: 0, sparkle: false},
  {slot: 5, coins: 5, vp: 0, sparkle: true},
  {slot: 6, coins: 6, vp: 1, sparkle: false},
  {slot: 7, coins: 7, vp: 1, sparkle: false},
  {slot: 8, coins: 8, vp: 1, sparkle: false},
  {slot: 9, coins: 9, vp: 1, sparkle: true},
  {slot: 10, coins: 10, vp: 2, sparkle: false},
  {slot: 11, coins: 11, vp: 2, sparkle: false},
  {slot: 12, coins: 12, vp: 2, sparkle: false},
  {slot: 13, coins: 13, vp: 2, sparkle: true},
  {slot: 14, coins: 14, vp: 3, sparkle: false},
  {slot: 15, coins: 15, vp: 3, sparkle: false},
  {slot: 16, coins: 15, vp: 4, sparkle: true},
  {slot: 17, coins: 16, vp: 4, sparkle: false},
  {slot: 18, coins: 17, vp: 5, sparkle: false},
  {slot: 19, coins: 18, vp: 5, sparkle: false},
  {slot: 20, coins: 19, vp: 6, sparkle: true},
  {slot: 21, coins: 20, vp: 6, sparkle: false},
  {slot: 22, coins: 21, vp: 7, sparkle: false},
  {slot: 23, coins: 22, vp: 7, sparkle: false},
  {slot: 24, coins: 23, vp: 8, sparkle: true},
  {slot: 25, coins: 24, vp: 8, sparkle: false},
  {slot: 26, coins: 25, vp: 9, sparkle: false},
  {slot: 27, coins: 26, vp: 10, sparkle: false},
  {slot: 28, coins: 27, vp: 10, sparkle: true},
  {slot: 29, coins: 28, vp: 11, sparkle: false},
  {slot: 30, coins: 29, vp: 12, sparkle: true},
  {slot: 31, coins: 31, vp: 13, sparkle: false},
  {slot: 32, coins: 33, vp: 14, sparkle: true},
  {slot: 33, coins: 35, vp: 15, sparkle: false, name: 'Grand Vial'},
];

export const TAILWIND_THRESHOLDS: number[] = [
  1.5, 4.5, 7.5, 10.5, 13.5, 16.5, 19.5, 22.5, 25.5, 28.5, 31.5, 34.5, 37.5,
  40.5, 43.5, 46.5, 49.5,
  ...Array.from({length: 40}, (_, idx) => 51.5 + idx * 2),
];

export type ForecastId =
  | 'calm_crucibles'
  | 'aether_surge'
  | 'golden_harvest'
  | 'alchemist_draft'
  | 'emerald_tide'
  | 'tailwind_gust'
  | 'steady_ladle'
  | 'soot_storm'
  | 'guild_tribute'
  | 'double_starcap'
  | 'refill_station'
  | 'grand_finale';

export interface GuildForecast {
  id: ForecastId;
  title: string;
  description: string;
  badge: string;
}

export const GUILD_FORECASTS: GuildForecast[] = [
  {
    id: 'calm_crucibles',
    title: 'Calm Crucibles',
    description: 'Soot limit rises to 8 this round',
    badge: 'Limit 8 Soot',
  },
  {
    id: 'aether_surge',
    title: 'Aether Surge',
    description: '+1 Aether Shard to all brewers',
    badge: '+1 Shard',
  },
  {
    id: 'golden_harvest',
    title: 'Golden Harvest',
    description: 'Market prices -2c (min 2c)',
    badge: '-2c Market',
  },
  {
    id: 'alchemist_draft',
    title: "Apothecary's Draft",
    description: 'First safe draw moves +1 extra Spot',
    badge: '+1 First Draw',
  },
  {
    id: 'emerald_tide',
    title: 'Emerald Tide',
    description: 'Sparkle Spots drop +2 Shards',
    badge: '2× Shards',
  },
  {
    id: 'tailwind_gust',
    title: 'Tail-Wind Gust',
    description: 'Double Tail-Wind catch-up Spots',
    badge: '2× Tail-Wind',
  },
  {
    id: 'steady_ladle',
    title: 'Steady Start',
    description: '+1 permanent Start Drop Spot',
    badge: '+1 Start Drop',
  },
  {
    id: 'soot_storm',
    title: 'Tempered Hearth',
    description: 'First Soot drawn adds -1 Soot',
    badge: '-1 First Soot',
  },
  {
    id: 'guild_tribute',
    title: 'Guild Tribute',
    description: 'Leader +2 VP · Trailing +3c',
    badge: '+2 VP / +3c',
  },
  {
    id: 'double_starcap',
    title: 'Starcap Bloom',
    description: 'Starcap VP rewards doubled',
    badge: '2× Starcap',
  },
  {
    id: 'refill_station',
    title: 'Coolant Courier',
    description: 'Empty Coolant Flasks refilled free',
    badge: 'Free Refill',
  },
  {
    id: 'grand_finale',
    title: 'Final Brew',
    description: '5c = +1 VP · 2 Shards = +1 VP',
    badge: '5c / 2s → +1 VP',
  },
];

export type PotionColorId =
  | 'emerald_teal'
  | 'azure_sky'
  | 'amethyst_violet'
  | 'crimson_berry'
  | 'solar_amber'
  | 'rose_quartz'
  | 'toxic_lime'
  | 'midnight_indigo'
  | 'copper_sunset'
  | 'moonlight_silver';

export interface PotionSwatchDef {
  id: PotionColorId;
  name: string;
  hex: string;
}

export const DEFAULT_POTION_SWATCHES: PotionSwatchDef[] = [
  {id: 'emerald_teal', name: 'Emerald Teal', hex: '#10B981'},
  {id: 'azure_sky', name: 'Azure Sky', hex: '#0EA5E9'},
  {id: 'amethyst_violet', name: 'Amethyst Violet', hex: '#8B5CF6'},
  {id: 'crimson_berry', name: 'Crimson Berry', hex: '#EF4444'},
  {id: 'solar_amber', name: 'Solar Amber', hex: '#F59E0B'},
  {id: 'rose_quartz', name: 'Rose Quartz', hex: '#EC4899'},
  {id: 'toxic_lime', name: 'Toxic Lime', hex: '#84CC16'},
  {id: 'midnight_indigo', name: 'Midnight Indigo', hex: '#3B82F6'},
  {id: 'copper_sunset', name: 'Copper Sunset', hex: '#F97316'},
  {id: 'moonlight_silver', name: 'Moonlight Silver', hex: '#94A3B8'},
];

export interface PotionElixirPalette {
  id: string;
  hex: string;
  name: string;
  isCustom: boolean;
  coreColor: string;
  midColor: string;
  deepColor: string;
  swirlHighlight: string;
  bubbleColors: [string, string, string];
  trackAccent: string;
  glowRgba: string;
  swatchGradient: string;
}

export function normalizeHexColor(
  input: string,
  fallback = '#10B981',
): string {
  const trimmed = (input || '').trim();
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) {
    return trimmed.toUpperCase();
  }
  if (/^#[0-9a-fA-F]{3}$/.test(trimmed)) {
    const r = trimmed[1];
    const g = trimmed[2];
    const b = trimmed[3];
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  return fallback.toUpperCase();
}

export function hexToRgb(hex: string): [number, number, number] {
  const norm = normalizeHexColor(hex);
  const n = parseInt(norm.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgbToHex(r: number, g: number, b: number): string {
  const clampByte = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  const toHex = (v: number) => clampByte(v).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}

export function mixHex(hexA: string, hexB: string, t: number): string {
  const k = Math.max(0, Math.min(1, t));
  const [r1, g1, b1] = hexToRgb(hexA);
  const [r2, g2, b2] = hexToRgb(hexB);
  return rgbToHex(r1 + (r2 - r1) * k, g1 + (g2 - g1) * k, b1 + (b2 - b1) * k);
}

export function colorDistanceRgb(hexA: string, hexB: string): number {
  const [r1, g1, b1] = hexToRgb(hexA);
  const [r2, g2, b2] = hexToRgb(hexB);
  return Math.hypot(r1 - r2, g1 - g2, b1 - b2);
}

const LEGACY_POTION_ID_MAP: Record<string, string> = {
  emerald_teal: '#10B981',
  cobalt_sapphire: '#0EA5E9',
  azure_sky: '#0EA5E9',
  royal_amethyst: '#8B5CF6',
  amethyst_violet: '#8B5CF6',
  crimson_berry: '#EF4444',
  golden_amber: '#F59E0B',
  solar_amber: '#F59E0B',
  rose_quartz: '#EC4899',
  toxic_lime: '#84CC16',
  midnight_indigo: '#3B82F6',
  copper_sunset: '#F97316',
  moonlight_silver: '#94A3B8',
};

export function resolvePotionPalette(colorInput: string): PotionElixirPalette {
  const mapped =
    LEGACY_POTION_ID_MAP[colorInput?.toLowerCase?.() ?? ''] ?? colorInput;
  const hex = normalizeHexColor(mapped, '#10B981');
  const preset = DEFAULT_POTION_SWATCHES.find(
    (item) => item.hex.toUpperCase() === hex,
  );
  const [r, g, b] = hexToRgb(hex);

  const coreColor = mixHex(hex, '#FFFFFF', 0.36);
  const midColor = hex;
  const deepColor = mixHex(hex, '#140B1A', 0.56);
  const swirlHighlight = mixHex(hex, '#FFFFFF', 0.65);
  const bubbleColors: [string, string, string] = [
    mixHex(hex, '#FFFFFF', 0.76),
    mixHex(hex, '#FFFFFF', 0.48),
    mixHex(hex, '#FEF9C3', 0.55),
  ];
  const trackAccent = mixHex(hex, '#FFFFFF', 0.12);
  const glowRgba = `rgba(${r}, ${g}, ${b}, 0.58)`;

  return {
    id: preset?.id ?? hex,
    hex,
    name: preset?.name ?? 'Custom Brew',
    isCustom: !preset,
    coreColor,
    midColor,
    deepColor,
    swirlHighlight,
    bubbleColors,
    trackAccent,
    glowRgba,
    swatchGradient: `radial-gradient(circle at 35% 30%, ${coreColor} 0%, ${midColor} 58%, ${deepColor} 100%)`,
  };
}

export const POTION_ELIXIR_OPTIONS: PotionElixirPalette[] =
  DEFAULT_POTION_SWATCHES.map((swatch) => resolvePotionPalette(swatch.hex));

export const POTION_ELIXIR_PALETTES: Record<string, PotionElixirPalette> =
  Object.fromEntries(POTION_ELIXIR_OPTIONS.map((p) => [p.id, p]));

export const TRACK_ASSET_URL =
  'assets/audio/bgm_apothecary_workshop.mp3';
