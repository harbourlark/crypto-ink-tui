import { render } from 'ink';
import { Snapshot } from './app.js';
import { fetchDashboard, type DashboardData } from './data.js';
import type { CliOptions } from './args.js';
import { MidsStream } from './ws.js';

export interface OnceResult {
  data: DashboardData;
  mids: Record<string, number>;
  ticks: number;
}

/** Fetches every section once and waits for one live allMids tick. */
export async function collectOnce(opts: CliOptions): Promise<OnceResult> {
  const stream = new MidsStream([...new Set([...opts.symbols, opts.hlCoin])]);
  try {
    await stream.start();
    const [data, mids] = await Promise.all([
      fetchDashboard({ symbols: opts.symbols, exchanges: opts.exchanges, hlCoin: opts.hlCoin, wallet: opts.wallet, timeoutMs: opts.timeoutMs }),
      stream.nextTick(),
    ]);
    return { data, mids, ticks: stream.ticks };
  } finally {
    stream.stop();
  }
}

export async function renderOnce(result: OnceResult, hlCoin: string): Promise<void> {
  const instance = render(<Snapshot data={result.data} liveMids={result.mids} ticks={result.ticks} hlCoin={hlCoin} />, {
    patchConsole: false,
    exitOnCtrlC: false,
  });
  instance.unmount();
  await instance.waitUntilExit();
}
