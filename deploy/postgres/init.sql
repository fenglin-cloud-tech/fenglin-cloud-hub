-- 丰麟云枢 P0：本地 Docker Compose 数据库初始化
-- 四个服务各自独立数据库，体现租户/服务数据边界（L0 池化在服务内以 tenant_id 隔离）

CREATE DATABASE fl_iam;
CREATE DATABASE fl_tenant;
CREATE DATABASE fl_audit;
CREATE DATABASE fl_expense;

\connect fl_iam

CREATE TABLE app_user (
    id            VARCHAR(32)  PRIMARY KEY,
    username      VARCHAR(64)  NOT NULL UNIQUE,
    password_hash VARCHAR(100) NOT NULL,
    display_name  VARCHAR(64)  NOT NULL,
    status        VARCHAR(16)  NOT NULL
);

CREATE TABLE tenant_membership (
    user_id     VARCHAR(32)  NOT NULL,
    tenant_id   VARCHAR(32)  NOT NULL,
    tenant_name VARCHAR(128) NOT NULL,
    roles       VARCHAR(200) NOT NULL,
    PRIMARY KEY (user_id, tenant_id)
);

CREATE TABLE role_permission (
    role       VARCHAR(32) NOT NULL,
    permission VARCHAR(64) NOT NULL,
    PRIMARY KEY (role, permission)
);

INSERT INTO app_user (id, username, password_hash, display_name, status) VALUES
 ('u_platform', 'platformadmin', '$2b$10$UTx32vMVagsHKTL2iyN8du9MrnJN8i3H3vlRTVLKS.pQ68CH0gv5S', '平台管理员', 'ACTIVE'),
 ('u_tadmin',   'tenantadmin',   '$2b$10$jjbzU/7YjvsYt78WeoqoseAj/5507fW7hewbQcK2MBXAyh38Gy0aG', '租户管理员', 'ACTIVE'),
 ('u_zhangsan', 'zhangsan',      '$2b$10$4e.3QFbv5ycAdbRkDLpN3e41QfjNQ1K//XJtGge34Nt3X.X4K4Uqu', '张三', 'ACTIVE'),
 ('u_lisi',     'lisi',          '$2b$10$4e.3QFbv5ycAdbRkDLpN3e41QfjNQ1K//XJtGge34Nt3X.X4K4Uqu', '李四', 'ACTIVE');

INSERT INTO tenant_membership (user_id, tenant_id, tenant_name, roles) VALUES
 ('u_platform', 'tnt_platform', '丰麟云枢平台', 'PLATFORM_ADMIN'),
 ('u_platform', 'tnt_demo',     '丰麟云创示范集团', 'PLATFORM_ADMIN'),
 ('u_tadmin',   'tnt_demo',     '丰麟云创示范集团', 'TENANT_ADMIN'),
 ('u_zhangsan', 'tnt_demo',     '丰麟云创示范集团', 'EMPLOYEE'),
 ('u_lisi',     'tnt_second',   '丰麟云创制造示范', 'EMPLOYEE');

INSERT INTO role_permission (role, permission) VALUES
 ('PLATFORM_ADMIN', 'workbench.access'),
 ('PLATFORM_ADMIN', 'admin.tenant.read'),
 ('PLATFORM_ADMIN', 'admin.audit.read'),
 ('PLATFORM_ADMIN', 'audit.read'),
 ('PLATFORM_ADMIN', 'expense.report.read'),
 ('PLATFORM_ADMIN', 'expense.report.submit'),
 ('TENANT_ADMIN', 'workbench.access'),
 ('TENANT_ADMIN', 'tenant.user.read'),
 ('TENANT_ADMIN', 'audit.read'),
 ('TENANT_ADMIN', 'expense.report.read'),
 ('TENANT_ADMIN', 'expense.report.submit'),
 ('EMPLOYEE', 'workbench.access'),
 ('EMPLOYEE', 'expense.report.read'),
 ('EMPLOYEE', 'expense.report.submit');

\connect fl_tenant

CREATE TABLE tenant (
    tenant_id       VARCHAR(32)  PRIMARY KEY,
    tenant_code     VARCHAR(32)  NOT NULL UNIQUE,
    tenant_name     VARCHAR(128) NOT NULL,
    isolation_level INT          NOT NULL,
    plan_code       VARCHAR(32)  NOT NULL,
    status          VARCHAR(16)  NOT NULL,
    seat_quota      INT          NOT NULL,
    created_at      TIMESTAMP    NOT NULL
);

INSERT INTO tenant (tenant_id, tenant_code, tenant_name, isolation_level, plan_code, status, seat_quota, created_at) VALUES
 ('tnt_platform', 'platform', '丰麟云枢平台',   0, 'INTERNAL', 'ACTIVE', 100,  TIMESTAMP '2026-01-01 00:00:00'),
 ('tnt_demo',     'demo',     '丰麟云创示范集团', 0, 'PRO',      'ACTIVE', 5000, TIMESTAMP '2026-02-01 00:00:00'),
 ('tnt_second',   'second',   '丰麟云创制造示范', 1, 'STANDARD', 'ACTIVE', 1000, TIMESTAMP '2026-03-01 00:00:00');

\connect fl_audit

CREATE TABLE audit_event (
    id          VARCHAR(40)   PRIMARY KEY,
    tenant_id   VARCHAR(32),
    actor_id    VARCHAR(32),
    actor_name  VARCHAR(64),
    client_id   VARCHAR(32),
    action      VARCHAR(64)   NOT NULL,
    object_type VARCHAR(64),
    object_id   VARCHAR(64),
    result      VARCHAR(16)   NOT NULL,
    detail      VARCHAR(1000),
    request_id  VARCHAR(64),
    ip          VARCHAR(64),
    occurred_at TIMESTAMP     NOT NULL
);

CREATE INDEX idx_audit_tenant_time ON audit_event (tenant_id, occurred_at);

\connect fl_expense

CREATE TABLE expense_report (
    id           VARCHAR(40)    PRIMARY KEY,
    tenant_id    VARCHAR(32)    NOT NULL,
    report_no    VARCHAR(40)    NOT NULL,
    applicant    VARCHAR(64)    NOT NULL,
    amount       DECIMAL(20, 4) NOT NULL,
    currency     VARCHAR(3)     NOT NULL,
    category     VARCHAR(32)    NOT NULL,
    status       VARCHAR(16)    NOT NULL,
    submitted_at TIMESTAMP      NOT NULL
);

CREATE INDEX idx_expense_tenant_time ON expense_report (tenant_id, submitted_at);

INSERT INTO expense_report (id, tenant_id, report_no, applicant, amount, currency, category, status, submitted_at) VALUES
 ('exp_demo_001',  'tnt_demo',   'EXP202612010001', '张三', 1280.5000, 'CNY', 'TRAVEL',    'PENDING',  TIMESTAMP '2026-12-01 09:12:00'),
 ('exp_demo_002',  'tnt_demo',   'EXP202612020002', '张三', 320.0000,  'CNY', 'MEAL',      'APPROVED', TIMESTAMP '2026-12-02 12:30:00'),
 ('exp_demo_003',  'tnt_demo',   'EXP202612030003', '李四', 8600.0000, 'CNY', 'EQUIPMENT', 'APPROVED', TIMESTAMP '2026-12-03 15:05:00'),
 ('exp_demo_004',  'tnt_demo',   'EXP202612050004', '张三', 150.0000,  'CNY', 'MEAL',      'REJECTED', TIMESTAMP '2026-12-05 18:40:00'),
 ('exp_second_001','tnt_second', 'EXP202612040005', '李四', 2400.0000, 'CNY', 'TRAVEL',    'PENDING',  TIMESTAMP '2026-12-04 08:20:00'),
 ('exp_second_002','tnt_second', 'EXP202612060006', '李四', 680.0000,  'CNY', 'MEETING',   'APPROVED', TIMESTAMP '2026-12-06 10:10:00');
