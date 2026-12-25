export interface LevelTierConfig {
  level: number;
  id: 'bronze' | 'silver' | 'gold' | 'platinum';
  name: string;
  badgeLabel: string;
  icon: string;
  minXp: number;
  discountPercent: number;
  perkLabel: string;
}

export interface LevelSystemSettings {
  enabled: boolean;
  xpPerRupee: number;
  silverMinXp: number;
  silverDiscountPercent: number;
  goldMinXp: number;
  goldDiscountPercent: number;
  platinumMinXp: number;
  platinumDiscountPercent: number;
}

export interface ComputedTierStatus extends LevelTierConfig {
  unlocked: boolean;
  isCurrent: boolean;
}

export interface UserLevelSummary {
  enabled: boolean;
  xpPerRupee: number;
  totalDeposited: number;
  xp: number;
  currentTier: LevelTierConfig;
  nextTier: LevelTierConfig | null;
  progressPercent: number;
  xpForCurrentBar: number;
  xpTargetForBar: number;
  xpRemainingToNext: number;
  rupeesRemainingToNext: number;
  discountPercent: number;
  tiers: ComputedTierStatus[];
}

function clampNum(raw: any, fallback: number, min: number, max: number): number {
  const n = Number(raw);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

export function parseLevelSystemSettings(settingsMap?: Record<string, any> | null): LevelSystemSettings {
  const m = settingsMap || {};
  const enabled = m.levelSystemEnabled !== 'disabled';
  const xpPerRupee = clampNum(m.levelXpPerRupee, 1, 0.01, 100);
  const silverMinXp = Math.max(1, Math.round(clampNum(m.levelSilverMinXp, 300, 1, 10000000)));
  const goldMinXp = Math.max(silverMinXp + 1, Math.round(clampNum(m.levelGoldMinXp, 1000, 2, 10000000)));
  const platinumMinXp = Math.max(goldMinXp + 1, Math.round(clampNum(m.levelPlatinumMinXp, 2500, 3, 10000000)));
  const silverDiscountPercent = clampNum(m.levelSilverDiscountPercent, 2, 0, 50);
  const goldDiscountPercent = clampNum(m.levelGoldDiscountPercent, 5, 0, 50);
  const platinumDiscountPercent = clampNum(m.levelPlatinumDiscountPercent, 7, 0, 50);

  return {
    enabled,
    xpPerRupee,
    silverMinXp,
    silverDiscountPercent,
    goldMinXp,
    goldDiscountPercent,
    platinumMinXp,
    platinumDiscountPercent,
  };
}

export function computeUserLevel(
  totalDepositedInr: number,
  settingsMap?: Record<string, any> | null
): UserLevelSummary {
  const cfg = parseLevelSystemSettings(settingsMap);
  const safeDeposited = Math.max(0, Math.round((Number(totalDepositedInr) || 0) * 100) / 100);
  const xp = Math.max(0, Math.floor(safeDeposited * cfg.xpPerRupee));

  const tierConfigs: LevelTierConfig[] = [
    {
      level: 1,
      id: 'bronze',
      name: 'Bronze',
      badgeLabel: 'BRONZE',
      icon: '🥉',
      minXp: 0,
      discountPercent: 0,
      perkLabel: 'Standard Rates',
    },
    {
      level: 2,
      id: 'silver',
      name: 'Silver',
      badgeLabel: 'SILVER',
      icon: '🥈',
      minXp: cfg.silverMinXp,
      discountPercent: cfg.silverDiscountPercent,
      perkLabel: cfg.silverDiscountPercent > 0 ? `${cfg.silverDiscountPercent}% Lifetime Discount` : 'Priority Support',
    },
    {
      level: 3,
      id: 'gold',
      name: 'Gold',
      badgeLabel: 'GOLD',
      icon: '🥇',
      minXp: cfg.goldMinXp,
      discountPercent: cfg.goldDiscountPercent,
      perkLabel: cfg.goldDiscountPercent > 0 ? `${cfg.goldDiscountPercent}% Lifetime Discount` : 'VIP Priority Support',
    },
    {
      level: 4,
      id: 'platinum',
      name: 'Platinum',
      badgeLabel: 'PLATINUM',
      icon: '💎',
      minXp: cfg.platinumMinXp,
      discountPercent: cfg.platinumDiscountPercent,
      perkLabel: cfg.platinumDiscountPercent > 0 ? `${cfg.platinumDiscountPercent}% Lifetime Discount` : 'VIP Elite Access',
    },
  ];

  let currentIdx = 0;
  for (let i = tierConfigs.length - 1; i >= 0; i--) {
    if (xp >= tierConfigs[i].minXp) {
      currentIdx = i;
      break;
    }
  }

  const currentTier = tierConfigs[currentIdx];
  const nextTier = currentIdx < tierConfigs.length - 1 ? tierConfigs[currentIdx + 1] : null;

  let progressPercent = 100;
  let xpForCurrentBar = xp;
  let xpTargetForBar = currentTier.minXp;
  let xpRemainingToNext = 0;
  let rupeesRemainingToNext = 0;

  if (nextTier) {
    const span = Math.max(1, nextTier.minXp - currentTier.minXp);
    const gained = Math.max(0, xp - currentTier.minXp);
    progressPercent = Math.min(100, Math.max(0, Math.round((gained / span) * 100)));
    xpForCurrentBar = xp;
    xpTargetForBar = nextTier.minXp;
    xpRemainingToNext = Math.max(0, nextTier.minXp - xp);
    rupeesRemainingToNext = Math.max(0, Math.ceil(xpRemainingToNext / cfg.xpPerRupee));
  }

  const tiers: ComputedTierStatus[] = tierConfigs.map((t, idx) => ({
    ...t,
    unlocked: xp >= t.minXp,
    isCurrent: idx === currentIdx,
  }));

  return {
    enabled: cfg.enabled,
    xpPerRupee: cfg.xpPerRupee,
    totalDeposited: safeDeposited,
    xp,
    currentTier,
    nextTier,
    progressPercent,
    xpForCurrentBar,
    xpTargetForBar,
    xpRemainingToNext,
    rupeesRemainingToNext,
    discountPercent: cfg.enabled ? currentTier.discountPercent : 0,
    tiers,
  };
}
