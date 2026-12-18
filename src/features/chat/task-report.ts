const labels = {
  progress: '任务进展', review: '评审通过 · 待验收', blocked: '需要处理',
  done: '已完成', result: '已结束', proposal: '补充要求 · 待确认',
};

export function taskReport(params: Record<string, string>, viewer?: string) {
  const {stage, space, summary, observed_at: at} = params;
  if (params.subtype !== 'workspace.report.v1' || !viewer || params.recipient_id !== viewer ||
      !stage || !Object.hasOwn(labels, stage) || !at || !/^\d{1,15}$/.test(at) ||
      Number(at) <= 0 || Number(at) > 253402300799999 ||
      !space?.trim() || space.length > 100 || !summary?.trim() || summary.length > 128) return null;
  for (const id of [params.workspace_id, params.work_item_id, viewer]) {
    if (!id || !/^[1-9]\d{0,18}$/.test(id) || BigInt(id) > 9223372036854775807n) return null;
  }
  return {label: labels[stage as keyof typeof labels], space, summary, time: new Date(Number(at))};
}
