import { usePrivchatClient } from '@privchat/react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useWorkspaceApi } from '@/features/workspace/account-api';
import { navigateWorkspace } from '@/features/workspace/routes';
import { getActiveAccountKey } from '@/lib/active-account';
import { loadSession } from '@/lib/session-storage';

export function WorkspaceNoticeLink({ itemId, spaceId, children, card }: {
  itemId: string; spaceId: string; card?: boolean; children: ReactNode;
}) {
  const client = usePrivchatClient();
  const api = useWorkspaceApi(client);
  const [failed, setFailed] = useState(false);
  const pending = useRef(0);
  const key = getActiveAccountKey();
  const uid = client.sessionSnapshot().user_id;
  useEffect(() => () => { pending.current++; }, [key, uid, itemId, spaceId]);

  async function open(button: HTMLButtonElement) {
    const attempt = ++pending.current;
    const current = () => attempt === pending.current && key && uid &&
      key === getActiveAccountKey() && client.sessionSnapshot().user_id === uid && loadSession()?.user_id === uid;
    if (!current()) return;
    try {
      const item = await api.item(itemId);
      if (!current()) return;
      if (item.id !== itemId || item.workspaceId !== spaceId) {
        setFailed(true);
        return;
      }
      const row = button.closest<HTMLElement>('[data-message-id]');
      const scroller = row?.closest<HTMLElement>('.overflow-y-auto');
      const offset = row && scroller ? row.getBoundingClientRect().top - scroller.getBoundingClientRect().top : 0;
      const from = location.hash;
      navigateWorkspace({view: 'item', spaceId, itemId});
      history.replaceState({...history.state, chatOrigin: {uid, key, itemId, spaceId}}, '');
      const restore = () => {
        if (location.hash !== from || !row || !scroller) return;
        requestAnimationFrame(() => requestAnimationFrame(() => {
          if (!current() || !row.isConnected || location.hash !== from) return;
          scroller.scrollTop += row.getBoundingClientRect().top - scroller.getBoundingClientRect().top - offset;
          button.focus({preventScroll:true});
        }));
      };
      window.addEventListener('hashchange', () => {
        if (location.hash === from) restore();
        else window.addEventListener('hashchange', restore, {once:true});
      }, {once:true});
    } catch {
      if (current()) setFailed(true);
    }
  }
  return <button type="button" className={card ? "block w-72 max-w-full space-y-2 rounded-xl border bg-background p-3 text-left text-foreground hover:border-primary" : "text-primary underline underline-offset-2"}
    onClick={event => { event.stopPropagation(); void open(event.currentTarget); }}>
    {children}{failed && <span role="status"> 任务不可访问</span>}
  </button>;
}
