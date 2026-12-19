// 场景 S4：SCM 库存查询 + 物料主数据 + 库存流水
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
  flows.scmStocks(data.admin);
  if (Math.random() < 0.4) {
    flows.scmMaterials(data.admin);
  }
  if (Math.random() < 0.3) {
    flows.scmMovements(data.admin);
  }
}
