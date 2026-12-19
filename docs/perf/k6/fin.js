// 场景 S3：FIN 凭证列表 + 试算平衡（资产负债表）+ 明细账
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
  flows.finVouchers(data.admin);
  if (Math.random() < 0.4) {
    flows.finBalanceSheet(data.admin);
  }
  if (Math.random() < 0.2) {
    flows.finLedger(data.admin);
  }
}
