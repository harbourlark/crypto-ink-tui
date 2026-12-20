import { WebsocketClient, type WebsocketMessageEvent } from '@siebly/hyperliquid-api';

type WsLogger = NonNullable<ConstructorParameters<typeof WebsocketClient>[1]>;
const noop = (): void => undefined;
const quietLogger: WsLogger = { trace: noop, info: noop, error: noop };

export type MidsListener = (mids: Record<string, number>) => void;

/** Live Hyperliquid allMids stream via the Siebly WebsocketClient. */
export class MidsStream {
  private client: WebsocketClient | null = null;
  private listeners = new Set<MidsListener>();
  ticks = 0;

  constructor(private readonly coins: readonly string[]) {}

  onTick(listener: MidsListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  async start(): Promise<void> {
    const client = new WebsocketClient({}, quietLogger);
    this.client = client;
    client.on('message', (event: WebsocketMessageEvent) => {
      if (event.channel !== 'allMids') return;
      const mids: Record<string, number> = {};
      for (const coin of this.coins) {
        const mid = Number(event.data.mids[coin]);
        if (Number.isFinite(mid) && mid > 0) mids[coin] = mid;
      }
      this.ticks += 1;
      for (const l of this.listeners) l(mids);
    });
    client.on('exception', () => undefined);
    await client.subscribe({ type: 'allMids' });
  }

  nextTick(timeoutMs = 15_000): Promise<Record<string, number>> {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => { off(); reject(new Error('No allMids tick within ' + timeoutMs + 'ms')); }, timeoutMs);
      const off = this.onTick((mids) => { clearTimeout(timer); off(); resolve(mids); });
    });
  }

  stop(): void {
    this.client?.closeAll();
    this.client = null;
    this.listeners.clear();
  }
}
