// 场景 S5：BI 驾驶舱刷新（多组件聚合）+ 数据集聚合查询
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
  flows.biDashboardRefresh(data.admin);
  if (Math.random() < 0.5) {
    flows.biQuery(data.admin);
  }
}
