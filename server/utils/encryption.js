import crypto from 'crypto';

const ALGORITHM = 'aes-256-gcm';

const getEncryptionKey = () => {
  const configured = process.env.ENCRYPTION_KEY;
  if (configured && configured.trim()) {
    const trimmed = configured.trim();
    if (/^[0-9a-fA-F]{64}$/.test(trimmed)) {
      return Buffer.from(trimmed, 'hex');
    }
    return crypto.createHash('sha256').update(trimmed).digest();
  }

  // Fallback key derivation for local/test environments when ENCRYPTION_KEY is not explicitly set
  const fallbackSeed = process.env.JWT_SECRET || 'reviewpilot-dev-encryption-fallback';
  return crypto.createHash('sha256').update(fallbackSeed).digest();
};

/**
 * Encrypts a plaintext string using AES-256-GCM.
 */
export const encrypt = (plaintext) => {
  if (plaintext === undefined || plaintext === null) {
    throw new Error('Cannot encrypt empty value');
  }
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);

  let encrypted = cipher.update(String(plaintext), 'utf8', 'hex');
  encrypted += cipher.final('hex');
  const authTag = cipher.getAuthTag().toString('hex');

  return {
    encrypted,
    iv: iv.toString('hex'),
    authTag,
  };
};

/**
 * Decrypts an AES-256-GCM payload back to plaintext.
 */
export const decrypt = ({ encrypted, iv, authTag }) => {
  if (!encrypted || !iv || !authTag) {
    return null;
  }
  const key = getEncryptionKey();
  const decipher = crypto.createDecipheriv(ALGORITHM, key, Buffer.from(iv, 'hex'));
  decipher.setAuthTag(Buffer.from(authTag, 'hex'));

  let decrypted = decipher.update(encrypted, 'hex', 'utf8');
  decrypted += decipher.final('utf8');
  return decrypted;
};

export default { encrypt, decrypt };
