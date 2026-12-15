import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'crypto';

const getEncryptionKey = (secret: string) =>
  createHash('sha256')
    .update('direktor-password-export:v1:')
    .update(secret)
    .digest();

export function getDirektorPasswordEncryptionSecret(): string {
  const dedicatedSecret = process.env.DIREKTOR_PASSWORD_ENCRYPTION_KEY;
  if (dedicatedSecret) {
    if (Buffer.byteLength(dedicatedSecret, 'utf8') < 32) {
      throw new Error('DIREKTOR_PASSWORD_ENCRYPTION_KEY kamida 32 bayt bo‘lishi kerak');
    }
    return dedicatedSecret;
  }

  const jwtSecret = process.env.JWT_SECRET || process.env.SECRET_JWT;
  if (!jwtSecret) {
    throw new Error(
      'DIREKTOR_PASSWORD_ENCRYPTION_KEY yoki JWT_SECRET/SECRET_JWT muhit o‘zgaruvchisi sozlanmagan',
    );
  }
  if (Buffer.byteLength(jwtSecret, 'utf8') < 16) {
    throw new Error('JWT_SECRET/SECRET_JWT kamida 16 bayt bo‘lishi kerak');
  }
  return jwtSecret;
}

export function encryptDirektorPassword(password: string, secret: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', getEncryptionKey(secret), iv);
  const encrypted = Buffer.concat([cipher.update(password, 'utf8'), cipher.final()]);

  return `v1:${iv.toString('hex')}:${cipher.getAuthTag().toString('hex')}:${encrypted.toString('hex')}`;
}

export function decryptDirektorPassword(encryptedPassword: string, secret: string): string {
  const [version, ivHex, authTagHex, encryptedHex] = encryptedPassword.split(':');
  if (version !== 'v1' || !ivHex || !authTagHex || !encryptedHex) {
    throw new Error('Direktor paroli shifrlangan ma’lumoti yaroqsiz');
  }

  const decipher = createDecipheriv(
    'aes-256-gcm',
    getEncryptionKey(secret),
    Buffer.from(ivHex, 'hex'),
  );
  decipher.setAuthTag(Buffer.from(authTagHex, 'hex'));
  return Buffer.concat([
    decipher.update(Buffer.from(encryptedHex, 'hex')),
    decipher.final(),
  ]).toString('utf8');
}
