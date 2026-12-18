import {test, expect} from '@playwright/test';
import {taskReport} from '../../src/features/chat/task-report';

const report = {subtype:'workspace.report.v1', stage:'review', space:'QA', recipient_id:'24',
  observed_at:'1797618000000', workspace_id:'9', work_item_id:'9007199254740993', summary:'Review passed'};

test('report snapshots preserve the distinction between review and acceptance', () => {
  expect(taskReport(report,'24')?.label).toBe('评审通过 · 待验收');
  expect(taskReport({...report,stage:'blocked'},'24')?.label).toBe('需要处理');
  expect(taskReport({...report,stage:'result'},'24')?.label).toBe('已结束');
  expect(taskReport({...report,stage:'done'},'24')?.label).toBe('已完成');
});

test('unknown, malformed and foreign reports have no card action', () => {
  for (const change of [{subtype:'workspace.report.v2'}, {stage:'approve'}, {recipient_id:'25'},
    {work_item_id:'https://invalid.example'}, {workspace_id:'-1'}, {summary:''}, {observed_at:'0'}]) {
    expect(taskReport({...report,...change},'24')).toBeNull();
  }
});
