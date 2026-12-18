import { usePrivchatClient } from '@privchat/react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useWorkspaceApi } from '@/features/workspace/account-api';
import { navigateWorkspace } from '@/features/workspace/routes';
import { getActiveAccountKey } from '@/lib/active-account';
import { loadSession } from '@/lib/session-storage';

export function WorkspaceNoticeLink({ itemId, spaceId, children }: {
  itemId: string; spaceId: string; children: ReactNode;
}) {
  const client = usePrivchatClient();
  const api = useWorkspaceApi(client);
  const [failed, setFailed] = useState(false);
  const pending = useRef(0);
  const key = getActiveAccountKey();
  const uid = client.sessionSnapshot().user_id;
  useEffect(() => () => { pending.current++; }, [key, uid, itemId, spaceId]);

  async function open() {
    const attempt = ++pending.current;
    const current = () => attempt === pending.current && key && uid &&
      key === getActiveAccountKey() && client.sessionSnapshot().user_id === uid && loadSession()?.user_id === uid;
    if (!current()) return;
    try {
      const item = await api.item(itemId);
      if (!current()) return;
      if (item.id !== itemId || item.workspaceId !== spaceId || item.createdBy !== uid) {
        setFailed(true);
        return;
      }
      navigateWorkspace({view: 'item', spaceId, itemId});
    } catch {
      if (current()) setFailed(true);
    }
  }
  return <button type="button" className="text-primary underline underline-offset-2"
    onClick={event => { event.stopPropagation(); void open(); }}>
    {children}{failed && <span role="status"> ⚠</span>}
  </button>;
}
