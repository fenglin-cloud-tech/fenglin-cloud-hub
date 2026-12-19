package com.fenglin.cloud.iam.mfa;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * MFA 种子字段加密：密文不含明文、可解密还原、历史明文兼容、缺失盐启动失败。
 */
class TotpSecretCipherTest {

    private static final String SALT = "fl-test-crypto-salt-9a3f7c1e5b2d8a46";

    @Test
    void encryptsAndDecrypts() {
        TotpSecretCipher cipher = new TotpSecretCipher(SALT);
        String plain = "JBSWY3DPEHPK3PXP";
        String encrypted = cipher.encrypt(plain);

        assertTrue(encrypted.startsWith("enc:v1:"), encrypted);
        assertFalse(encrypted.contains(plain));
        assertNotEquals(plain, encrypted);
        assertEquals(plain, cipher.decrypt(encrypted));
    }

    @Test
    void keepsLegacyPlaintextReadable() {
        TotpSecretCipher cipher = new TotpSecretCipher(SALT);
        assertEquals("LEGACYPLAINTEXT", cipher.decrypt("LEGACYPLAINTEXT"));
    }

    @Test
    void rejectsMissingOrWeakSalt() {
        assertThrows(IllegalArgumentException.class, () -> new TotpSecretCipher(""));
        assertThrows(IllegalArgumentException.class, () -> new TotpSecretCipher("short"));
    }
}
