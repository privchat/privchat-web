// No token or financial payload is persisted. IndexedDB serializes reservations across tabs.
export async function withPendingWrite<T>(
  actor: string, route: string, payload: object, proposed: string,
  send: (id: string) => Promise<T>,
): Promise<T> {
  if (!actor || !proposed) throw new Error('Missing financial request identity');
  const fields = Object.entries(payload)
    .filter(([name, value]) => name !== 'requestId' && name !== 'request_id' && value !== undefined)
    .sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0);
  const bytes = new TextEncoder().encode(JSON.stringify([actor, route, fields]));
  const hash = await crypto.subtle.digest('SHA-256', bytes);
  const slot = Array.from(new Uint8Array(hash), n => n.toString(16).padStart(2, '0')).join('');
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const open = indexedDB.open('privchat-money-v1', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('intents');
    open.onsuccess = () => resolve(open.result);
    open.onerror = () => reject(open.error);
  });
  function change(completed?: string): Promise<string> {
    return new Promise((resolve, reject) => {
      const tx = db.transaction('intents', 'readwrite', { durability: 'strict' });
      const store = tx.objectStore('intents');
      const read = store.get(slot);
      let id = proposed;
      read.onsuccess = () => {
        const saved: unknown = read.result;
        if (saved !== undefined && (typeof saved !== 'string' || !saved)) {
          tx.abort();
          return;
        }
        if (typeof saved === 'string') id = saved;
        if (!completed && saved === undefined) store.add(id, slot);
        if (completed && saved === completed) store.delete(slot);
      };
      tx.oncomplete = () => resolve(id);
      tx.onabort = () => reject(tx.error ?? new Error('Financial intent unavailable'));
    });
  }
  try {
    const id = await change();
    const result = await send(id);
    // A partially created batch must keep its original slot IDs for compensation.
    if (!result || typeof result !== 'object' || !('failed_count' in result) || !result.failed_count) {
      await change(id);
    }
    return result;
  } finally {
    db.close();
  }
}
