// 场景 S8：费用域——报销列表 + 报销提交（写：单据 + 审计 + 事件 + 工作台待办投影）
import { login, stages, thresholds } from './common.js';
import * as flows from './flows.js';

export const options = {
  setupTimeout: '120s',
  stages: stages('10:90,50:120,100:120'),
  thresholds: thresholds({
    'http_req_failed{flow:write}': ['rate<0.02'],
  }),
  summaryTrendStats: ['avg', 'min', 'med', 'p(90)', 'p(95)', 'p(99)', 'max'],
};

export function setup() {
  return {
    admin: login('tenantadmin', 'Tenant@12345'),
    employee: login('zhangsan', 'User@12345'),
  };
}

export default function (data) {
  flows.expenseReports(data.admin);
  if (Math.random() < 0.5) {
    flows.expenseSubmit(data.employee);
  }
}
