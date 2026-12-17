CREATE TABLE IF NOT EXISTS app_user (
    id            VARCHAR(32)  PRIMARY KEY,
    username      VARCHAR(64)  NOT NULL UNIQUE,
    password_hash VARCHAR(100) NOT NULL,
    display_name  VARCHAR(64)  NOT NULL,
    status        VARCHAR(16)  NOT NULL
);

CREATE TABLE IF NOT EXISTS tenant_membership (
    user_id     VARCHAR(32)  NOT NULL,
    tenant_id   VARCHAR(32)  NOT NULL,
    tenant_name VARCHAR(128) NOT NULL,
    roles       VARCHAR(200) NOT NULL,
    PRIMARY KEY (user_id, tenant_id)
);

CREATE TABLE IF NOT EXISTS role_permission (
    role       VARCHAR(32) NOT NULL,
    permission VARCHAR(64) NOT NULL,
    PRIMARY KEY (role, permission)
);
