import { taskReport } from './task-report';
import type { MessageContent } from '@privchat/sdk';
import { WorkspaceNoticeLink } from './workspace-notice';
import { getConfiguredAccountMode } from '@/lib/account-mode';
import { useUserProfile } from '@privchat/react';
import { Fragment } from 'react';
import { cn } from '@/lib/utils';

export function MessageText({ body, isSelf, official, sender, viewer }: { viewer?: string; sender?: string; official?: boolean; body: MessageContent; isSelf: boolean }) {
  if (!isSelf && !official && sender && body.links?.some(link => link.route === 'workspace.task')) {
    return <AssistantText viewer={viewer} sender={sender} body={body} isSelf={isSelf} />;
  }
  if (!isSelf && official && getConfiguredAccountMode() === 'platform' && body.links?.length === 1) {
    const link = body.links[0]!;
    const { workspace_id: spaceId, work_item_id: itemId } = link.params;
    if ('subtype' in link.params) {
      const report = taskReport(link.params, viewer);
      if (!report || !spaceId || !itemId || link.route !== 'workspace.task' || !link.text.trim() || link.text.length > 200)
        return <span className="whitespace-pre-wrap break-words">{body.text}</span>;
      return <WorkspaceNoticeLink spaceId={spaceId} itemId={itemId} card>
        <span className="text-xs font-medium text-primary">{report.label}</span>
        <strong className="block break-words text-base">{link.text}</strong>
        <span className="block whitespace-pre-wrap break-words text-sm">{report.summary}</span>
        <span className="block break-words text-xs text-muted-foreground">{report.space} · {report.time.toLocaleString()} 汇报</span>
        <span className="flex justify-between border-t pt-2 font-medium text-primary">查看任务<span aria-hidden>›</span></span>
      </WorkspaceNoticeLink>;
    }
    const offset = body.text.indexOf('【' + link.text + '】');
    if (spaceId && itemId && link.route === 'workspace.task' && offset >= 0 && /^[1-9]\d{0,18}$/.test(spaceId ?? '') &&
        /^[1-9]\d{0,18}$/.test(itemId ?? '')) {
      return <span className="break-words whitespace-pre-wrap">{body.text.slice(0, offset + 1)}
        <WorkspaceNoticeLink spaceId={spaceId} itemId={itemId}>{link.text}</WorkspaceNoticeLink>
        {body.text.slice(offset + 1 + link.text.length)}</span>;
    }
  }
  if (body.entities.length === 0) {
    return <span className="break-words whitespace-pre-wrap">{body.text}</span>;
  }

  let cursor = 0;
  return (
    <span className="break-words whitespace-pre-wrap">
      {body.entities.map((entity, index) => {
        const prefix = body.text.slice(cursor, entity.start);
        cursor = entity.end;
        const className = cn(
          'underline decoration-current/40 underline-offset-2 hover:decoration-current',
          isSelf ? 'text-primary-foreground' : 'text-primary',
        );
        return (
          <Fragment key={`${entity.start}:${entity.end}:${entity.type}:${index}`}>
            {prefix}
            {entity.type === 'url' ? (
              <a className={className} href={entity.value} target="_blank" rel="noreferrer">
                {entity.text}
              </a>
            ) : entity.type === 'phone' ? (
              <a className={className} href={`tel:${entity.value}`}>{entity.text}</a>
            ) : (
              <span className={cn(className, 'font-medium')} data-user-id={entity.user_id}>
                {entity.text}
              </span>
            )}
          </Fragment>
        );
      })}
      {body.text.slice(cursor)}
    </span>
  );
}

function AssistantText({sender, body, isSelf, viewer}: {viewer?: string; sender: string; body: MessageContent; isSelf: boolean}) {
  const user = useUserProfile(sender);
  return <MessageText viewer={viewer} body={body} isSelf={isSelf} official={user?.user_type === 3} />;
}
