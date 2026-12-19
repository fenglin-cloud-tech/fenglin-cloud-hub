// 场景 S2：HCM 花名册检索（10,000 员工，关键字模糊匹配）+ 通讯录 + 组织树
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
  flows.hcmRoster(data.admin);
  if (Math.random() < 0.4) {
    flows.hcmDirectory(data.admin);
  }
}
