export function usd(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '-';
  const dp = Math.abs(value) >= 1000 ? 2 : Math.abs(value) >= 1 ? 3 : 6;
  return value.toLocaleString('en-GB', { minimumFractionDigits: dp, maximumFractionDigits: dp });
}

export function compact(value: number): string {
  return Intl.NumberFormat('en-GB', { notation: 'compact', maximumFractionDigits: 2 }).format(value);
}

export function pct(value: number, dp = 4): string {
  return (value >= 0 ? '+' : '') + value.toFixed(dp) + '%';
}
