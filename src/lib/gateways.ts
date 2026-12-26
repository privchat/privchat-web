// The persisted URL remains the session/DB identity. Only extend a session
// whose primary belongs to this deployment, never a manually entered URL.
export function gatewayOptions(primary: string, candidates: readonly string[]) {
  const seed = new URL(primary);
  if (!['ws:', 'wss:'].includes(seed.protocol) || seed.username || seed.password || seed.hash)
    throw new Error('Invalid WebSocket Gate');
  const peers = new Set<string>();
  for (const raw of candidates) {
    try {
      const url = new URL(raw);
      if (url.protocol === seed.protocol && !url.username && !url.password && !url.hash)
        peers.add(url.href);
    } catch { /* Ignore malformed bootstrap entries. */ }
  }
  if (!peers.has(seed.href) || peers.size < 2) return { url: primary };
  peers.delete(seed.href);
  return { gatewayUrls: [primary, ...peers], gatewayTimeoutMs: 10_000 };
}
