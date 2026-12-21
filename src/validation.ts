import { ALL_EXCHANGES, type ExchangeId } from './types.js';
import type { ViewId } from './app.js';

/** Thrown for any invalid user input. The CLI maps it to exit code 2. */
export class ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ValidationError';
  }
}

const SYMBOL_RE = /^[A-Z0-9]{1,15}$/;
const EVM_RE = /^0x[a-fA-F0-9]{40}$/;
export const VIEWS: readonly ViewId[] = ['prices', 'hyperliquid', 'health'];
export const MIN_INTERVAL_MS = 3_000;
export const MAX_INTERVAL_MS = 3_600_000;
export const MIN_TIMEOUT_MS = 500;
export const MAX_TIMEOUT_MS = 120_000;

/** Validates a base asset symbol such as BTC, returning it upper cased. */
export function validateSymbol(raw: string): string {
  const s = String(raw ?? '').trim().toUpperCase();
  if (!SYMBOL_RE.test(s)) throw new ValidationError('Invalid symbol "' + raw + '": use 1 to 15 letters or digits, for example BTC');
  return s;
}

/** Validates and deduplicates a list of symbols, keeping first-seen order. */
export function validateSymbols(raw: readonly string[] | string): string[] {
  const list = typeof raw === 'string' ? raw.split(',') : [...raw];
  const out = [...new Set(list.map((s) => s.trim()).filter(Boolean).map(validateSymbol))];
  if (out.length === 0) throw new ValidationError('At least one symbol is required');
  if (out.length > 20) throw new ValidationError('At most 20 symbols are supported');
  return out;
}

/** Validates a Hyperliquid perp coin name such as BTC or kPEPE. */
export function validateCoin(raw: string): string {
  const s = String(raw ?? '').trim();
  if (!/^[A-Za-z0-9]{1,20}$/.test(s)) throw new ValidationError('Invalid Hyperliquid coin "' + raw + '"');
  return /^k[A-Z]/.test(s) ? s : s.toUpperCase();
}

/** Validates and deduplicates exchange ids. */
export function validateExchangeIds(raw: readonly string[] | string): ExchangeId[] {
  const list = typeof raw === 'string' ? raw.split(',') : [...raw];
  const out: ExchangeId[] = [];
  for (const item of list) {
    const id = item.trim().toLowerCase();
    if (!id) continue;
    if (!(ALL_EXCHANGES as readonly string[]).includes(id)) {
      throw new ValidationError('Unknown exchange "' + item + '". Supported: ' + ALL_EXCHANGES.join(', '));
    }
    if (!out.includes(id as ExchangeId)) out.push(id as ExchangeId);
  }
  if (out.length === 0) throw new ValidationError('At least one exchange is required');
  return out;
}

function validateRange(name: string, value: number, min: number, max: number): number {
  if (!Number.isFinite(value) || !Number.isInteger(value) || value < min || value > max) {
    throw new ValidationError(name + ' must be a whole number of milliseconds between ' + min + ' and ' + max + ', got ' + value);
  }
  return value;
}

export function validateIntervalMs(value: number): number {
  return validateRange('Refresh interval', value, MIN_INTERVAL_MS, MAX_INTERVAL_MS);
}

export function validateTimeoutMs(value: number): number {
  return validateRange('Timeout', value, MIN_TIMEOUT_MS, MAX_TIMEOUT_MS);
}

/** Validates a 0x prefixed 20 byte EVM address. */
export function validateEvmAddress(raw: string): string {
  const s = String(raw ?? '').trim();
  if (!EVM_RE.test(s)) throw new ValidationError('Invalid EVM address "' + raw + '": expected 0x followed by 40 hex characters');
  return s;
}

export function validateView(raw: string): ViewId {
  const s = String(raw ?? '').trim().toLowerCase();
  if (!(VIEWS as readonly string[]).includes(s)) throw new ValidationError('Unknown view "' + raw + '". Use one of: ' + VIEWS.join(', '));
  return s as ViewId;
}
