import { RestClient as HyperliquidClient } from '@siebly/hyperliquid-api';
import { MainClient as BinanceClient } from 'binance';
import { RestClientV5 as BybitClient } from 'bybit-api';
import { RestClient as OkxClient } from 'okx-api';
import { RestClientV2 as BitgetClient } from 'bitget-api';
import { SpotClient as KucoinSpotClient } from 'kucoin-api';
import { RestClient as GateClient } from 'gateio-api';
import { CBAdvancedTradeClient } from 'coinbase-api';
import { SpotClient as KrakenSpotClient } from '@siebly/kraken-api';
import { SpotClient as HtxSpotClient } from '@siebly/htx-api';
import type { ExchangeId } from './types.js';

/** Public (keyless) Siebly SDK REST client type for each exchange. */
export interface PublicClientMap {
  hyperliquid: HyperliquidClient;
  binance: BinanceClient;
  bybit: BybitClient;
  okx: OkxClient;
  bitget: BitgetClient;
  kucoin: KucoinSpotClient;
  gateio: GateClient;
  coinbase: CBAdvancedTradeClient;
  kraken: KrakenSpotClient;
  htx: HtxSpotClient;
}

const factories: { [K in ExchangeId]: () => PublicClientMap[K] } = {
  hyperliquid: () => new HyperliquidClient(),
  binance: () => new BinanceClient(),
  bybit: () => new BybitClient(),
  okx: () => new OkxClient(),
  bitget: () => new BitgetClient(),
  kucoin: () => new KucoinSpotClient(),
  gateio: () => new GateClient(),
  coinbase: () => new CBAdvancedTradeClient(),
  kraken: () => new KrakenSpotClient(),
  htx: () => new HtxSpotClient(),
};

const cache = new Map<ExchangeId, PublicClientMap[ExchangeId]>();

/**
 * Returns a lazily created, cached public REST client for an exchange.
 * Repeated polls reuse the same SDK client instead of creating a new one each cycle.
 */
export function getPublicClient<K extends ExchangeId>(exchange: K): PublicClientMap[K] {
  const existing = cache.get(exchange);
  if (existing) return existing as PublicClientMap[K];
  const client = factories[exchange]();
  cache.set(exchange, client);
  return client;
}

/** Cached public Hyperliquid REST client from @siebly/hyperliquid-api. */
export function getHyperliquidClient(): HyperliquidClient {
  return getPublicClient('hyperliquid');
}

/** Drops every cached client. Useful in tests or after a long sleep. */
export function clearClientCache(): void {
  cache.clear();
}

/** Number of clients currently held in the cache. */
export function publicClientCacheSize(): number {
  return cache.size;
}
