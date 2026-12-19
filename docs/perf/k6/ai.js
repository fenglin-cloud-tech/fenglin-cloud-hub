// 场景 S7：AI 预测重算（线性回归 + 回测）与风险分层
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
  return { admin: login('tenantadmin', 'Tenant@12345') };
}

export default function (data) {
  flows.aiForecastRun(data.admin);
  if (Math.random() < 0.3) {
    flows.aiRiskChurn(data.admin);
  }
}
