import { useCallback, useEffect, useState } from 'react';
import { Box, Text, useApp, useInput } from 'ink';
import { fetchDashboard, type DashboardData, type FetchOptions } from './data.js';
import { HealthView, HyperliquidView, PricesView } from './views.js';
import { MidsStream } from './ws.js';

export type ViewId = 'prices' | 'hyperliquid' | 'health';

const TABS: Array<{ key: string; id: ViewId; label: string }> = [
  { key: '1', id: 'prices', label: 'Prices' },
  { key: '2', id: 'hyperliquid', label: 'Hyperliquid' },
  { key: '3', id: 'health', label: 'Health' },
];

export function Header({ data, view }: { data: DashboardData | null; view: ViewId | 'all' }) {
  return (
    <Box flexDirection="column" marginBottom={1}>
      <Text bold>crypto-ink-tui  <Text color="gray">10 exchanges via Siebly SDKs</Text></Text>
      <Box>
        {TABS.map((t) => (
          <Box key={t.id} marginRight={2}>
            <Text inverse={view === t.id}>[{t.key}] {t.label}</Text>
          </Box>
        ))}
        <Text color="gray">[r] refresh  [q] quit</Text>
      </Box>
      {data && <Text color="gray">Updated {data.fetchedAt.toISOString()}  errors {data.errors.length}</Text>}
    </Box>
  );
}

/** Static, non-interactive render of every view. Used by --once and the smoke test. */
export function Snapshot({ data, liveMids, ticks, hlCoin }: { data: DashboardData; liveMids: Record<string, number>; ticks: number; hlCoin: string }) {
  return (
    <Box flexDirection="column">
      <Header data={data} view="all" />
      <PricesView data={data} />
      <Box marginTop={1}><HyperliquidView data={data} liveMids={liveMids} ticks={ticks} hlCoin={hlCoin} /></Box>
      <Box marginTop={1}><HealthView data={data} /></Box>
    </Box>
  );
}

export function App({ options, refreshMs, initialView = 'prices' }: { options: FetchOptions; refreshMs: number; initialView?: ViewId }) {
  const { exit } = useApp();
  const [view, setView] = useState<ViewId>(initialView);
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [liveMids, setLiveMids] = useState<Record<string, number>>({});
  const [ticks, setTicks] = useState(0);

  const refresh = useCallback(() => {
    setLoading(true);
    fetchDashboard(options)
      .then((d) => { setData(d); setError(null); })
      .catch((err: unknown) => setError(err instanceof Error ? err.message : String(err)))
      .finally(() => setLoading(false));
  }, [options]);

  useEffect(() => {
    refresh();
    const timer = setInterval(refresh, refreshMs);
    return () => clearInterval(timer);
  }, [refresh, refreshMs]);

  useEffect(() => {
    const stream = new MidsStream([...new Set([...options.symbols, options.hlCoin])]);
    const off = stream.onTick((mids) => { setLiveMids(mids); setTicks(stream.ticks); });
    stream.start().catch((err: unknown) => setError('allMids: ' + (err instanceof Error ? err.message : String(err))));
    return () => { off(); stream.stop(); };
  }, [options]);

  useInput((input) => {
    const tab = TABS.find((t) => t.key === input);
    if (tab) setView(tab.id);
    if (input === 'r') refresh();
    if (input === 'q') exit();
  });

  return (
    <Box flexDirection="column">
      <Header data={data} view={view} />
      {loading && <Text color="yellow">Refreshing...</Text>}
      {error && <Text color="red">{error}</Text>}
      {!data && <Text>Loading live data from 10 exchanges...</Text>}
      {data && view === 'prices' && <PricesView data={data} />}
      {data && view === 'hyperliquid' && <HyperliquidView data={data} liveMids={liveMids} ticks={ticks} hlCoin={options.hlCoin} />}
      {data && view === 'health' && <HealthView data={data} />}
    </Box>
  );
}
