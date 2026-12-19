package com.fenglin.cloud.iam.mfa;

import com.fenglin.cloud.common.security.SecretPolicy;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import javax.crypto.Cipher;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.Base64;

/**
 * MFA 动态口令种子字段级加密（AES-256-GCM）。
 *
 * <p>加密盐来自 {@code FL_CRYPTO_SALT}（缺失或弱值启动失败），
 * 密钥材料为盐的 SHA-256 摘要。存储格式 {@code enc:v1:<base64(iv||ciphertext)>}，
 * 无前缀的历史明文数据按原样读取，便于平滑迁移。</p>
 *
 * <p>轮换：更换 {@code FL_CRYPTO_SALT} 后需对存量密文重新加密（一次性任务），
 * 不能直接覆盖，否则旧密文无法解密。</p>
 */
@Component
public class TotpSecretCipher {

    private static final String PREFIX = "enc:v1:";
    private static final int IV_BYTES = 12;
    private static final int TAG_BITS = 128;
    public static final String SALT_ENV = "FL_CRYPTO_SALT";

    private final SecretKeySpec key;
    private final SecureRandom random = new SecureRandom();

    public TotpSecretCipher(@Value("${fl.security.crypto-salt:}") String salt) {
        String validated = SecretPolicy.require(SALT_ENV, salt, 16);
        try {
            byte[] keyBytes = MessageDigest.getInstance("SHA-256")
                    .digest(validated.getBytes(StandardCharsets.UTF_8));
            this.key = new SecretKeySpec(keyBytes, "AES");
        } catch (Exception ex) {
            throw new IllegalStateException("初始化 MFA 字段加密失败", ex);
        }
    }

    public String encrypt(String plain) {
        if (plain == null || plain.isBlank() || isEncrypted(plain)) {
            return plain;
        }
        try {
            byte[] iv = new byte[IV_BYTES];
            random.nextBytes(iv);
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.ENCRYPT_MODE, key, new GCMParameterSpec(TAG_BITS, iv));
            byte[] encrypted = cipher.doFinal(plain.getBytes(StandardCharsets.UTF_8));
            byte[] payload = new byte[iv.length + encrypted.length];
            System.arraycopy(iv, 0, payload, 0, iv.length);
            System.arraycopy(encrypted, 0, payload, iv.length, encrypted.length);
            return PREFIX + Base64.getEncoder().encodeToString(payload);
        } catch (Exception ex) {
            throw new IllegalStateException("MFA 种子加密失败", ex);
        }
    }

    public String decrypt(String stored) {
        if (stored == null || stored.isBlank() || !isEncrypted(stored)) {
            return stored;
        }
        try {
            byte[] payload = Base64.getDecoder().decode(stored.substring(PREFIX.length()));
            byte[] iv = new byte[IV_BYTES];
            System.arraycopy(payload, 0, iv, 0, IV_BYTES);
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.DECRYPT_MODE, key, new GCMParameterSpec(TAG_BITS, iv));
            byte[] plain = cipher.doFinal(payload, IV_BYTES, payload.length - IV_BYTES);
            return new String(plain, StandardCharsets.UTF_8);
        } catch (Exception ex) {
            throw new IllegalStateException("MFA 种子解密失败：加密盐可能已轮换", ex);
        }
    }

    public static boolean isEncrypted(String value) {
        return value != null && value.startsWith(PREFIX);
    }
}
