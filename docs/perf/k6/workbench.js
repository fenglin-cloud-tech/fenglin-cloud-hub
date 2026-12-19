// 场景 S1：工作台聚合首页 + 待办分页 + 消息分页（BFF 聚合链路）
import { login, stages, thresholds } from './common.js';
import * as flows from './flows.js';

export const options = {
  setupTimeout: '120s',
  stages: stages('10:90,50:120,100:120'),
  thresholds: thresholds(),
  summaryTrendStats: ['avg', 'min', 'med', 'p(90)', 'p(95)', 'p(99)', 'max'],
};

export function setup() {
  return { admin: login('tenantadmin', 'Tenant@12345') };
}

export default function (data) {
  flows.workbenchSummary(data.admin);
  flows.workbenchTodos(data.admin);
  if (Math.random() < 0.5) {
    flows.workbenchMessages(data.admin);
  }
}
