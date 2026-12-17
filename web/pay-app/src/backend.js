// 真实接口适配层：把 /api/pay/** 契约出参转换为组件视图模型，并把表单字段翻译为契约入参。
// 契约文件 ecosystem/contracts/openapi/pay.yaml 由后端团队维护；本层对常见字段命名做兼容映射
// （employeeNo/staffNo、departmentName/deptName、baseSalary/basePay 等），路径保持 /api/pay/** 的 REST 布局。

import {
  BANK_BATCH_STATUS_MAP,
  EMPLOYEE_STATUS_MAP,
  PAYROLL_STATUS_MAP,
  PAYSLIP_STATUS_MAP,
  SALARY_ITEM_TYPE_LABELS
} from './constants'

function num(value) {
  const number = Number(value)
  return Number.isFinite(number) ? number : 0
}

function text(value) {
  return value === undefined || value === null ? '' : String(value)
}

function pickFirst(...values) {
  return values.find(value => value !== undefined && value !== null && value !== '')
}

function listItems(payload) {
  if (Array.isArray(payload)) {
    return payload
  }
  return payload?.items || payload?.records || payload?.list || []
}

function pageOf(payload) {
  if (Array.isArray(payload)) {
    return { items: payload, total: payload.length, page: 1, size: payload.length }
  }
  return payload || {}
}

export function toEmployee(raw = {}) {
  const status = raw.status || raw.employeeStatus || 'ACTIVE'
  return {
    id: text(pickFirst(raw.id, raw.employeeId, raw.staffId)),
    employeeNo: text(pickFirst(raw.employeeNo, raw.staffNo, raw.code, raw.no)),
    name: text(pickFirst(raw.name, raw.employeeName, raw.realName)),
    departmentId: text(pickFirst(raw.departmentId, raw.deptId)),
    department: text(pickFirst(raw.department, raw.departmentName, raw.deptName)),
    position: text(pickFirst(raw.position, raw.jobTitle, raw.postName)),
    level: text(pickFirst(raw.level, raw.grade, raw.jobLevel)),
    status,
    statusLabel: raw.statusLabel || EMPLOYEE_STATUS_MAP[status]?.label || status,
    effectiveDate: text(pickFirst(raw.effectiveDate, raw.effectiveFrom, raw.startDate)),
    baseSalary: num(pickFirst(raw.baseSalary, raw.basePay, raw.basicSalary)),
    postAllowance: num(pickFirst(raw.postAllowance, raw.positionAllowance, raw.postPay)),
    performancePay: num(pickFirst(raw.performancePay, raw.performanceBonus, raw.bonus)),
    overtimePay: num(pickFirst(raw.overtimePay, raw.overtime)),
    allowance: num(pickFirst(raw.allowance, raw.welfareAllowance, raw.subsidy)),
    socialBase: num(pickFirst(raw.socialBase, raw.socialInsuranceBase)),
    housingFundBase: num(pickFirst(raw.housingFundBase, raw.fundBase)),
    specialAdditional: num(pickFirst(raw.specialAdditional, raw.specialDeduction, raw.taxSpecialDeduction)),
    otherDeduction: num(pickFirst(raw.otherDeduction, raw.otherDeductions)),
    bankName: text(pickFirst(raw.bankName, raw.bank)),
    bankAccount: text(pickFirst(raw.bankAccount, raw.bankCardNo, raw.accountNo)),
    accountStatus: raw.accountStatus || (pickFirst(raw.bankAccount, raw.bankCardNo) ? 'VALID' : 'MISSING'),
    phone: text(pickFirst(raw.phone, raw.mobile)),
    email: text(raw.email),
    joinedAt: text(pickFirst(raw.joinedAt, raw.hireDate, raw.onboardDate)),
    userName: text(pickFirst(raw.userName, raw.name, raw.realName))
  }
}

export function toEmployeePage(payload) {
  const page = pageOf(payload)
  const items = listItems(page).map(toEmployee)
  return {
    items,
    total: num(pickFirst(page.total, page.totalCount, items.length)),
    page: num(pickFirst(page.page, page.pageNo)) || 1,
    size: num(pickFirst(page.size, page.pageSize)) || 10,
    summary: page.summary
      ? {
          headcount: num(pickFirst(page.summary.headcount, page.summary.count)),
          gross: num(pickFirst(page.summary.gross, page.summary.totalGross))
        }
      : null
  }
}

/** 薪资档案变更入参：契约 SalaryProfileUpdateRequest */
export function toEmployeeRequest(body = {}) {
  return {
    baseSalary: Number(body.baseSalary) || 0,
    postAllowance: Number(body.postAllowance) || 0,
    performancePay: Number(body.performancePay) || 0,
    allowance: Number(body.allowance) || 0,
    socialBase: Number(body.socialBase) || 0,
    housingFundBase: Number(body.housingFundBase) || 0,
    specialAdditional: Number(body.specialAdditional) || 0,
    bankName: body.bankName || null,
    bankAccount: body.bankAccount || null,
    effectiveDate: body.effectiveDate || null,
    status: body.status || null,
    position: body.position || null,
    level: body.level || null
  }
}

export function toSalaryItem(raw = {}) {
  const type = raw.type || raw.itemType || 'EARNING'
  return {
    id: text(raw.id || raw.itemId),
    code: text(pickFirst(raw.code, raw.itemCode, raw.id)),
    name: text(pickFirst(raw.name, raw.itemName, '薪资项目')),
    type,
    typeLabel: raw.typeLabel || SALARY_ITEM_TYPE_LABELS[type] || type,
    taxable: raw.taxable !== false && Boolean(raw.taxable),
    formula: text(pickFirst(raw.formula, raw.calcRule, raw.rule)),
    enabled: raw.enabled !== false,
    sort: num(pickFirst(raw.sort, raw.sortNo)),
    remark: text(raw.remark || raw.description)
  }
}

export function toSalaryItems(payload) {
  return listItems(payload).map(toSalaryItem)
}

export function toSalaryItemRequest(body = {}) {
  return {
    code: body.code || null,
    name: text(body.name).trim(),
    type: body.type || 'EARNING',
    taxable: Boolean(body.taxable),
    formula: body.formula || null,
    enabled: body.enabled !== false,
    remark: body.remark || null
  }
}

export function toSocialConfig(raw = {}) {
  const rates = raw.rates || raw.items || []
  return {
    region: text(pickFirst(raw.region, raw.city, '杭州市')),
    effectiveFrom: text(pickFirst(raw.effectiveFrom, raw.effectiveDate)),
    socialBaseMin: num(pickFirst(raw.socialBaseMin, raw.minBase)),
    socialBaseMax: num(pickFirst(raw.socialBaseMax, raw.maxBase)),
    fundBaseMin: num(pickFirst(raw.fundBaseMin, raw.fundMinBase)),
    fundBaseMax: num(pickFirst(raw.fundBaseMax, raw.fundMaxBase)),
    fundRatio: num(pickFirst(raw.fundRatio, raw.housingFundRatio)),
    medicalFixed: num(raw.medicalFixed),
    account: text(raw.account || raw.agency),
    rates: rates.map(item => ({
      key: text(pickFirst(item.key, item.code, item.type)),
      name: text(pickFirst(item.name, item.label)),
      personal: num(pickFirst(item.personal, item.personalRate, item.employeeRate)),
      company: num(pickFirst(item.company, item.companyRate, item.employerRate))
    }))
  }
}

export function toSocialConfigRequest(body = {}) {
  return {
    region: body.region || null,
    effectiveFrom: body.effectiveFrom || null,
    socialBaseMin: Number(body.socialBaseMin) || 0,
    socialBaseMax: Number(body.socialBaseMax) || 0,
    fundBaseMin: Number(body.fundBaseMin) || 0,
    fundBaseMax: Number(body.fundBaseMax) || 0,
    fundRatio: Number(body.fundRatio) || 0,
    medicalFixed: Number(body.medicalFixed) || 0,
    account: body.account || null,
    rates: (body.rates || []).map(rate => ({
      key: rate.key,
      name: rate.name,
      personal: Number(rate.personal) || 0,
      company: Number(rate.company) || 0
    }))
  }
}

export function toPayrollPeriod(raw = {}) {
  return {
    period: text(pickFirst(raw.period, raw.month, raw.periodCode)),
    label: text(pickFirst(raw.label, raw.periodName, raw.period)),
    status: raw.status || 'OPEN',
    payDate: text(pickFirst(raw.payDate, raw.paymentDate)),
    attendanceClosed: raw.attendanceClosed !== false
  }
}

export function toPayrollPeriods(payload) {
  const list = payload?.periods || payload?.payrollPeriods || listItems(payload)
  return list.map(toPayrollPeriod)
}

export function toPayrollRun(raw = {}) {
  const status = raw.status || 'DRAFT'
  return {
    id: text(pickFirst(raw.id, raw.runId)),
    period: text(pickFirst(raw.period, raw.month)),
    status,
    statusLabel: raw.statusLabel || PAYROLL_STATUS_MAP[status]?.label || status,
    headcount: num(pickFirst(raw.headcount, raw.employeeCount)),
    gross: num(pickFirst(raw.gross, raw.grossTotal)),
    net: num(pickFirst(raw.net, raw.netTotal)),
    tax: num(pickFirst(raw.tax, raw.taxTotal)),
    socialPersonal: num(pickFirst(raw.socialPersonal, raw.socialTotal)),
    fundPersonal: num(pickFirst(raw.fundPersonal, raw.fundTotal)),
    operator: text(pickFirst(raw.operator, raw.createdBy)),
    approver: text(pickFirst(raw.approver, raw.approvedBy)),
    comment: text(raw.comment || raw.remark),
    createdAt: text(pickFirst(raw.createdAt, raw.createdTime)),
    calculatedAt: text(pickFirst(raw.calculatedAt, raw.calcTime)),
    approvedAt: text(pickFirst(raw.approvedAt, raw.approvalTime)),
    lockedAt: text(pickFirst(raw.lockedAt, raw.lockTime))
  }
}

export function toPayrollRuns(payload) {
  return listItems(payload).map(toPayrollRun)
}

export function toPayrollRow(raw = {}) {
  const gross = num(pickFirst(raw.gross, raw.grossTotal, raw.earningsTotal))
  const deductions = num(pickFirst(raw.deductions, raw.deductionTotal))
  return {
    id: text(pickFirst(raw.id, raw.rowId)),
    employeeId: text(pickFirst(raw.employeeId, raw.staffId)),
    employeeNo: text(pickFirst(raw.employeeNo, raw.staffNo)),
    name: text(pickFirst(raw.name, raw.employeeName)),
    departmentId: text(pickFirst(raw.departmentId, raw.deptId)),
    department: text(pickFirst(raw.department, raw.departmentName, raw.deptName)),
    position: text(pickFirst(raw.position, raw.jobTitle)),
    level: text(raw.level || raw.grade),
    baseSalary: num(pickFirst(raw.baseSalary, raw.basePay)),
    postAllowance: num(pickFirst(raw.postAllowance, raw.positionAllowance)),
    performancePay: num(pickFirst(raw.performancePay, raw.performanceBonus)),
    overtimePay: num(pickFirst(raw.overtimePay, raw.overtime)),
    allowance: num(pickFirst(raw.allowance, raw.subsidy)),
    gross,
    socialPersonal: num(pickFirst(raw.socialPersonal, raw.socialInsurancePersonal)),
    fundPersonal: num(pickFirst(raw.fundPersonal, raw.housingFundPersonal)),
    tax: num(pickFirst(raw.tax, raw.individualTax)),
    otherDeduction: num(pickFirst(raw.otherDeduction, raw.otherDeductions)),
    deductions: deductions || num(pickFirst(raw.socialPersonal, raw.socialInsurancePersonal)) +
      num(pickFirst(raw.fundPersonal, raw.housingFundPersonal)) +
      num(pickFirst(raw.tax, raw.individualTax)) +
      num(pickFirst(raw.otherDeduction, raw.otherDeductions)),
    net: num(pickFirst(raw.net, raw.netTotal, raw.actualAmount)),
    bankName: text(pickFirst(raw.bankName, raw.bank)),
    bankAccount: text(pickFirst(raw.bankAccount, raw.bankCardNo, raw.accountNo)),
    accountStatus: raw.accountStatus || 'VALID'
  }
}

export function toPayrollRows(payload) {
  const page = pageOf(payload)
  return {
    items: listItems(page).map(toPayrollRow),
    totals: payload?.totals
      ? {
          headcount: num(payload.totals.headcount),
          gross: num(payload.totals.gross),
          net: num(payload.totals.net),
          tax: num(payload.totals.tax),
          socialPersonal: num(payload.totals.socialPersonal),
          fundPersonal: num(payload.totals.fundPersonal),
          otherDeduction: num(payload.totals.otherDeduction)
        }
      : null,
    run: payload?.run ? toPayrollRun(payload.run) : null
  }
}

export function toOverview(raw = {}) {
  if (!raw) {
    return null
  }
  const totals = raw.totals || {}
  return {
    period: text(raw.period),
    runStatus: raw.runStatus || 'DRAFT',
    periodMeta: raw.periodMeta ? toPayrollPeriod(raw.periodMeta) : null,
    totals: {
      headcount: num(pickFirst(totals.headcount, totals.employeeCount, totals.count)),
      gross: num(pickFirst(totals.gross, totals.grossTotal)),
      net: num(pickFirst(totals.net, totals.netTotal)),
      tax: num(pickFirst(totals.tax, totals.taxTotal)),
      socialPersonal: num(pickFirst(totals.socialPersonal, totals.socialTotal)),
      fundPersonal: num(pickFirst(totals.fundPersonal, totals.fundTotal)),
      socialCompany: num(pickFirst(totals.socialCompany, totals.companySocialTotal)),
      socialTotal: num(pickFirst(totals.socialTotal, totals.socialInsuranceTotal)),
      avgGross: num(pickFirst(totals.avgGross, totals.averageGross)),
      otherDeduction: num(pickFirst(totals.otherDeduction, totals.otherDeductions)),
      warningCount: num(totals.warningCount)
    },
    byDepartment: (raw.byDepartment || raw.departments || []).map(item => ({
      departmentId: text(pickFirst(item.departmentId, item.deptId)),
      name: text(pickFirst(item.name, item.departmentName)),
      headcount: num(pickFirst(item.headcount, item.count)),
      gross: num(pickFirst(item.gross, item.grossTotal)),
      net: num(pickFirst(item.net, item.netTotal)),
      ratio: num(item.ratio)
    })),
    trend: (raw.trend || raw.trends || []).map(item => ({
      period: text(pickFirst(item.period, item.month)),
      gross: num(pickFirst(item.gross, item.grossTotal)),
      net: num(pickFirst(item.net, item.netTotal))
    })),
    checks: (raw.checks || []).map(item => ({
      key: text(pickFirst(item.key, item.code)),
      label: text(pickFirst(item.label, item.name)),
      detail: text(item.detail || item.description),
      status: item.status || 'ok'
    })),
    todos: (raw.todos || raw.tasks || []).map((item, index) => ({
      id: text(item.id || `todo_${index}`),
      title: text(pickFirst(item.title, item.name)),
      detail: text(item.detail || item.description),
      tone: item.tone || item.status || 'info',
      tab: item.tab || ''
    })),
    bank: {
      accountCount: num(pickFirst(raw.bank?.accountCount, raw.bankAccountCount)),
      invalidCount: num(pickFirst(raw.bank?.invalidCount, raw.bankInvalidCount)),
      bankName: text(pickFirst(raw.bank?.bankName, raw.bankName))
    }
  }
}

export function toPayslip(raw = {}) {
  const status = raw.status || 'SENT'
  return {
    id: text(pickFirst(raw.id, raw.payslipId)),
    period: text(pickFirst(raw.period, raw.month)),
    employeeId: text(pickFirst(raw.employeeId, raw.staffId)),
    employeeNo: text(pickFirst(raw.employeeNo, raw.staffNo)),
    employeeName: text(pickFirst(raw.employeeName, raw.name)),
    department: text(pickFirst(raw.department, raw.departmentName, raw.deptName)),
    position: text(pickFirst(raw.position, raw.jobTitle)),
    status,
    statusLabel: raw.statusLabel || PAYSLIP_STATUS_MAP[status]?.label || status,
    sentAt: text(raw.sentAt || raw.createdAt),
    viewedAt: text(raw.viewedAt),
    gross: num(pickFirst(raw.gross, raw.grossTotal)),
    net: num(pickFirst(raw.net, raw.netTotal)),
    tax: num(pickFirst(raw.tax, raw.individualTax)),
    socialPersonal: num(pickFirst(raw.socialPersonal, raw.socialInsurancePersonal)),
    fundPersonal: num(pickFirst(raw.fundPersonal, raw.housingFundPersonal)),
    otherDeduction: num(pickFirst(raw.otherDeduction, raw.otherDeductions)),
    bankName: text(pickFirst(raw.bankName, raw.bank)),
    bankAccount: text(pickFirst(raw.bankAccount, raw.bankCardNo)),
    earnings: (raw.earnings || raw.earningItems || []).map((item, index) => ({
      name: text(pickFirst(item.name, item.itemName, `收入项 ${index + 1}`)),
      amount: num(pickFirst(item.amount, item.value))
    })),
    deductions: (raw.deductions || raw.deductionItems || []).map((item, index) => ({
      name: text(pickFirst(item.name, item.itemName, `扣款项 ${index + 1}`)),
      amount: num(pickFirst(item.amount, item.value))
    })),
    specialAdditional: num(pickFirst(raw.specialAdditional, raw.specialDeduction)),
    cumulativeTaxable: num(pickFirst(raw.cumulativeTaxable, raw.taxableIncome)),
    rateLabel: text(pickFirst(raw.rateLabel, raw.taxRateLabel))
  }
}

export function toPayslips(payload) {
  return listItems(payload).map(toPayslip)
}

export function toPayslipDetail(payload) {
  if (!payload) {
    return null
  }
  return toPayslip(payload)
}

export function toTaxData(raw = {}) {
  const items = (raw.items || raw.records || []).map(item => ({
    employeeId: text(pickFirst(item.employeeId, item.staffId)),
    employeeNo: text(pickFirst(item.employeeNo, item.staffNo)),
    name: text(pickFirst(item.name, item.employeeName)),
    department: text(pickFirst(item.department, item.departmentName)),
    cumulativeIncome: num(pickFirst(item.cumulativeIncome, item.totalIncome)),
    cumulativeDeduction: num(pickFirst(item.cumulativeDeduction, item.totalDeduction)),
    cumulativeSpecial: num(pickFirst(item.cumulativeSpecial, item.specialDeduction)),
    cumulativeSocial: num(pickFirst(item.cumulativeSocial, item.socialDeduction)),
    taxable: num(pickFirst(item.taxable, item.taxableIncome)),
    rate: num(item.rate || item.taxRate),
    rateLabel: text(pickFirst(item.rateLabel, item.taxRateLabel)),
    quickDeduction: num(pickFirst(item.quickDeduction, item.quickDeductionAmount)),
    cumulativeTax: num(pickFirst(item.cumulativeTax, item.totalTax)),
    paidTax: num(pickFirst(item.paidTax, item.prepaidTax)),
    currentTax: num(pickFirst(item.currentTax, item.currentPeriodTax))
  }))
  const summary = raw.summary
    ? {
        headcount: num(raw.summary.headcount),
        cumulativeIncome: num(raw.summary.cumulativeIncome),
        taxable: num(raw.summary.taxable),
        cumulativeTax: num(raw.summary.cumulativeTax),
        currentTax: num(raw.summary.currentTax)
      }
    : items.reduce((acc, item) => ({
        headcount: acc.headcount + 1,
        cumulativeIncome: acc.cumulativeIncome + item.cumulativeIncome,
        taxable: acc.taxable + item.taxable,
        cumulativeTax: acc.cumulativeTax + item.cumulativeTax,
        currentTax: acc.currentTax + item.currentTax
      }), { headcount: 0, cumulativeIncome: 0, taxable: 0, cumulativeTax: 0, currentTax: 0 })
  const employee = raw.employee ? toEmployee(raw.employee) : null
  const months = (raw.months || []).map(item => ({
    month: num(item.month),
    label: text(pickFirst(item.label, `${item.month}月`)),
    income: num(item.income),
    taxable: num(item.taxable),
    rateLabel: text(item.rateLabel),
    cumulativeTax: num(item.cumulativeTax),
    currentTax: num(item.currentTax)
  }))
  return {
    period: text(raw.period),
    items,
    summary,
    employee,
    months
  }
}

export function toBankBatch(raw = {}) {
  const status = raw.status || 'GENERATED'
  return {
    id: text(pickFirst(raw.id, raw.batchId)),
    period: text(pickFirst(raw.period, raw.month)),
    bank: text(pickFirst(raw.bank, raw.bankName)),
    accountCount: num(pickFirst(raw.accountCount, raw.count)),
    totalAmount: num(pickFirst(raw.totalAmount, raw.amount)),
    status,
    statusLabel: raw.statusLabel || BANK_BATCH_STATUS_MAP[status]?.label || status,
    fileName: text(pickFirst(raw.fileName, raw.name)),
    createdAt: text(pickFirst(raw.createdAt, raw.generatedAt)),
    operator: text(raw.operator || raw.createdBy)
  }
}

export function toBankBatches(payload) {
  return listItems(payload).map(toBankBatch)
}

export function toActionResult(payload) {
  if (!payload) {
    return { run: null, checks: [], rows: [] }
  }
  return {
    run: payload.run ? toPayrollRun(payload.run) : toPayrollRun(payload),
    checks: payload.checks || [],
    rows: (payload.rows || []).map(toPayrollRow),
    totals: payload.totals || null
  }
}
