-- PostgreSQL 行级安全：费用报销单。租户上下文只能读写本租户数据，
-- 与 ExpenseController 中的 WHERE tenant_id = ? 形成双保险。

ALTER TABLE expense_report ENABLE ROW LEVEL SECURITY;
ALTER TABLE expense_report FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS p_expense_report_tenant ON expense_report;
CREATE POLICY p_expense_report_tenant ON expense_report
    USING (tenant_id = current_setting('app.tenant_id', true))
    WITH CHECK (tenant_id = current_setting('app.tenant_id', true));
