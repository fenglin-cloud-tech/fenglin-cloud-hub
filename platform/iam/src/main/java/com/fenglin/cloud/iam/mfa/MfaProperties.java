package com.fenglin.cloud.iam.mfa;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * MFA 开关：本地开发默认关闭（不阻塞登录），postgres / 生产 profile 默认开启。
 * required-for-admin=true 时未绑定 MFA 的平台管理员只能拿到绑定令牌。
 */
@ConfigurationProperties(prefix = "fl.mfa")
public class MfaProperties {

    private boolean enabled = false;
    private boolean requiredForAdmin = false;
    private String issuer = "丰麟云枢";
    private long challengeTtlSeconds = 300;
    private int window = 1;

    public boolean isEnabled() {
        return enabled;
    }

    public void setEnabled(boolean enabled) {
        this.enabled = enabled;
    }

    public boolean isRequiredForAdmin() {
        return requiredForAdmin;
    }

    public void setRequiredForAdmin(boolean requiredForAdmin) {
        this.requiredForAdmin = requiredForAdmin;
    }

    public String getIssuer() {
        return issuer;
    }

    public void setIssuer(String issuer) {
        this.issuer = issuer;
    }

    public long getChallengeTtlSeconds() {
        return challengeTtlSeconds;
    }

    public void setChallengeTtlSeconds(long challengeTtlSeconds) {
        this.challengeTtlSeconds = challengeTtlSeconds;
    }

    public int getWindow() {
        return window;
    }

    public void setWindow(int window) {
        this.window = window;
    }
}
