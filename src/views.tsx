import { Box, Text } from 'ink';
import {
  computeBookImbalance,
  rankFundingExtremes,
  summariseCrossExchangeSpread,
  summariseHealth,
} from './analytics.js';
import { EXCHANGE_DESCRIPTORS } from './exchanges.js';
import type { DashboardData } from './data.js';
import { compact, pct, usd } from './format.js';

const name = (id: string) => EXCHANGE_DESCRIPTORS.find((d) => d.id === id)?.name ?? id;

function Cell({ w, children, color, bold }: { w: number; children: string; color?: string; bold?: boolean }) {
  return (
    <Box width={w}>
      <Text color={color} bold={bold} wrap="truncate">{children}</Text>
    </Box>
  );
}

export function PricesView({ data }: { data: DashboardData }) {
  return (
    <Box flexDirection="column">
      <Text bold color="cyan">Cross-Exchange Prices & Spreads</Text>
      {data.prices.map((p) => {
        const summary = summariseCrossExchangeSpread(p);
        const sorted = [...p.tickers].sort((a, b) => a.midPrice - b.midPrice);
        return (
          <Box key={p.symbol} flexDirection="column" marginTop={1}>
            <Text bold>
              {p.symbol}  {p.tickers.length}/{p.tickers.length + p.errors.length} exchanges  cross spread {summary.crossSpreadBps.toFixed(2)} bps
              {summary.cheapestVenue && summary.richestVenue ? `  low ${name(summary.cheapestVenue)} / high ${name(summary.richestVenue)}` : ''}
            </Text>
            <Box>
              <Cell w={14} bold>Exchange</Cell><Cell w={14} bold>Market</Cell><Cell w={14} bold>Bid</Cell><Cell w={14} bold>Ask</Cell><Cell w={14} bold>Mid</Cell><Cell w={10} bold>Bps</Cell>
            </Box>
            {sorted.map((t) => (
              <Box key={t.exchange}>
                <Cell w={14}>{name(t.exchange)}</Cell>
                <Cell w={14} color="gray">{t.market}</Cell>
                <Cell w={14} color="green">{usd(t.bestBid)}</Cell>
                <Cell w={14} color="red">{usd(t.bestAsk)}</Cell>
                <Cell w={14} color={t.midPrice === summary.minMid ? 'green' : t.midPrice === summary.maxMid ? 'red' : undefined}>{usd(t.midPrice)}</Cell>
                <Cell w={10}>{t.spreadBps.toFixed(2)}</Cell>
              </Box>
            ))}
            {p.errors.map((e) => <Text key={e.exchange} color="red">{name(e.exchange)}: {e.message}</Text>)}
          </Box>
        );
      })}
    </Box>
  );
}

export function HyperliquidView({ data, liveMids, ticks, hlCoin }: { data: DashboardData; liveMids: Record<string, number>; ticks: number; hlCoin: string }) {
  const book = data.book;
  const funding = rankFundingExtremes(data.perps);
  const imbalance = book ? computeBookImbalance(book) : null;
  return (
    <Box flexDirection="column">
      <Text bold color="magenta">Hyperliquid Perpetuals</Text>
      <Box marginTop={1} flexDirection="column">
        <Box>
          <Cell w={8} bold>Coin</Cell><Cell w={14} bold>Live mid</Cell><Cell w={14} bold>Mark</Cell><Cell w={12} bold>Funding 1h</Cell><Cell w={12} bold>APR</Cell><Cell w={12} bold>OI USD</Cell><Cell w={12} bold>24h vol</Cell>
        </Box>
        {data.perps.map((p) => (
          <Box key={p.coin}>
            <Cell w={8}>{p.coin}</Cell>
            <Cell w={14} color="yellow">{usd(liveMids[p.coin])}</Cell>
            <Cell w={14}>{usd(p.markPrice)}</Cell>
            <Cell w={12}>{pct(p.fundingRateHourly * 100, 5)}</Cell>
            <Cell w={12} color={p.fundingAprPercent >= 0 ? 'green' : 'red'}>{pct(p.fundingAprPercent, 2)}</Cell>
            <Cell w={12}>{compact(p.openInterestUsd)}</Cell>
            <Cell w={12}>{compact(p.dayVolumeUsd)}</Cell>
          </Box>
        ))}
        <Text color="gray">
          allMids WebSocket ticks: {ticks}
          {funding.averageAprPercent !== null ? `  |  avg APR ${pct(funding.averageAprPercent, 2)}  |  tracked OI ${compact(funding.totalOpenInterestUsd)}  |  24h vol ${compact(funding.totalDayVolumeUsd)}` : ''}
        </Text>
      </Box>
      {book && imbalance && (
        <Box marginTop={1} flexDirection="column">
          <Text bold>
            L2 order book {book.coin} (spread {book.spreadBps ?? '-'} bps, imbalance {(imbalance.imbalanceRatio * 100).toFixed(1)}% {imbalance.bias})
          </Text>
          <Box>
            <Box flexDirection="column" width={30}>
              <Text bold color="green">Bids ({compact(imbalance.bidNotionalUsd)})</Text>
              {book.bids.map((l, i) => <Text key={i} color="green">{usd(l.price).padEnd(14)}{String(l.size)}</Text>)}
            </Box>
            <Box flexDirection="column" width={30}>
              <Text bold color="red">Asks ({compact(imbalance.askNotionalUsd)})</Text>
              {book.asks.map((l, i) => <Text key={i} color="red">{usd(l.price).padEnd(14)}{String(l.size)}</Text>)}
            </Box>
          </Box>
        </Box>
      )}
      {!book && <Text color="red">No L2 book for {hlCoin}</Text>}
      {data.wallet && (
        <Box marginTop={1} flexDirection="column">
          <Text bold>Wallet {data.wallet.address} (read-only)</Text>
          <Text>Account value {usd(data.wallet.accountValue)}  notional {usd(data.wallet.totalNotional)}  withdrawable {usd(data.wallet.withdrawable)}  positions {data.wallet.positions.length}</Text>
          {data.wallet.positions.slice(0, 8).map((p) => (
            <Text key={p.coin} color={p.size >= 0 ? 'green' : 'red'}>{p.coin.padEnd(8)}{(p.size >= 0 ? 'LONG ' : 'SHORT ') + Math.abs(p.size)}  value {usd(p.positionValue)}  uPnL {usd(p.unrealizedPnl)}</Text>
          ))}
        </Box>
      )}
    </Box>
  );
}

export function HealthView({ data }: { data: DashboardData }) {
  const summary = summariseHealth(data.health);
  return (
    <Box flexDirection="column">
      <Text bold color="green">Exchange Health & Latency ({summary.okCount}/{summary.totalCount} ok)</Text>
      <Box marginTop={1}>
        <Cell w={14} bold>Exchange</Cell><Cell w={28} bold>Siebly SDK</Cell><Cell w={8} bold>Status</Cell><Cell w={12} bold>Latency</Cell>
      </Box>
      {data.health.map((h) => (
        <Box key={h.exchange}>
          <Cell w={14}>{h.name}</Cell>
          <Cell w={28} color="gray">{h.sdk}</Cell>
          <Cell w={8} color={h.ok ? 'green' : 'red'}>{h.ok ? 'OK' : 'FAIL'}</Cell>
          <Cell w={12}>{h.latencyMs === null ? '-' : h.latencyMs + ' ms'}</Cell>
          {h.error && <Text color="red" wrap="truncate">{h.error}</Text>}
        </Box>
      ))}
      <Text color="gray">
        Full refresh took {data.durationMs} ms
        {summary.medianLatencyMs !== null ? `  |  median ${summary.medianLatencyMs} ms` : ''}
        {summary.fastest ? `  |  fastest ${summary.fastest.name} (${summary.fastest.latencyMs} ms)` : ''}
        {summary.slowest ? `  |  slowest ${summary.slowest.name} (${summary.slowest.latencyMs} ms)` : ''}
      </Text>
    </Box>
  );
}
