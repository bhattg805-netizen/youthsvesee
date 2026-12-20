export function clampDiscountPercent(value: unknown): number {
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) return 0;
  return Math.min(99, Math.round(num * 100) / 100);
}

export function getDiscountedRate(pricePerThousand: number, discountPercent?: number | null): number {
  const base = Math.max(0, Number(pricePerThousand) || 0);
  const pct = clampDiscountPercent(discountPercent);
  if (pct <= 0) return base;
  return Math.max(0, Math.round(base * (1 - pct / 100) * 10000) / 10000);
}

export function formatDiscountLabel(discountPercent?: number | null): string {
  const pct = clampDiscountPercent(discountPercent);
  if (pct <= 0) return '';
  return Number.isInteger(pct) ? `${pct}% OFF` : `${pct.toFixed(1).replace(/\.0$/, '')}% OFF`;
}
