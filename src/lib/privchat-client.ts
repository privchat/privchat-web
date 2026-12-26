import { getConfiguredAccountMode } from './account-mode';
import { getBootstrapGateways } from './bootstrap';
import { gatewayOptions } from './gateways';
import { PrivchatClient } from '@privchat/sdk';
import { CacheDB } from '@privchat/sdk/cache-idb';
import { DirectClientAdapter } from '@privchat/react';

export interface CreatePrivchatOptions {
  url: string;
  /** Dexie DB name. Defaults to "privchat-web-dev". */
  dbName?: string;
}

export interface PrivchatHandle {
  /** Underlying SDK client. The host (this app) drives lifecycle (connect / authenticate / disconnect / dispose). */
  client: PrivchatClient;
  /** React-facing seam: pass to <PrivchatProvider adapter={...}>. */
  adapter: DirectClientAdapter;
}

/**
 * Construct a PrivchatClient + the DirectClientAdapter that wraps it for
 * @privchat/react. Per the architecture contract, lifecycle (connect /
 * authenticate / disconnect / dispose) is the host's responsibility — this
 * factory does NOT call any of those. The caller invokes them via the
 * returned `client` reference, while React reads state through `adapter`.
 */
export function createPrivchat(opts: CreatePrivchatOptions): PrivchatHandle {
  const configured = (import.meta.env.VITE_PRIVCHAT_GATEWAY_URL ?? '').split(',').map((s: string) => s.trim());
  const bootstrap = getConfiguredAccountMode() === 'platform' ? getBootstrapGateways() : [];
  const client = new PrivchatClient({
    ...gatewayOptions(opts.url, bootstrap.length ? bootstrap : configured),
    reconnect: { enabled: true },
    heartbeat: { enabled: true },
    cache: { enabled: true, db: new CacheDB(opts.dbName ?? 'privchat-web-dev') },
  });
  const adapter = new DirectClientAdapter(client);
  return { client, adapter };
}
