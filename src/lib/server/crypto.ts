import { createCipheriv, createDecipheriv, createHash, randomBytes } from "crypto";

/**
 * AES-256-GCM encryption for biometric facial embeddings stored in DB.
 * Uses BIOMETRIC_ENCRYPTION_KEY (with fallback to SUPABASE_SERVICE_ROLE_KEY).
 * Stored format: "bio1:<iv b64>:<tag b64>:<ciphertext b64>"
 */
function resolveBiometricKey(): Buffer {
  const raw = (
    process.env.BIOMETRIC_ENCRYPTION_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    ""
  ).trim();
  if (!raw) {
    throw new Error("BIOMETRIC_ENCRYPTION_KEY is not configured");
  }
  return createHash("sha256").update(`zexovo-bio:${raw}`).digest();
}

export function encryptEmbedding(embedding: number[]): string {
  if (!Array.isArray(embedding) || embedding.length === 0) {
    throw new Error("Cannot encrypt an empty embedding");
  }
  const key = resolveBiometricKey();
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const plain = JSON.stringify(embedding);
  const enc = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `bio1:${iv.toString("base64")}:${tag.toString("base64")}:${enc.toString("base64")}`;
}

export function decryptEmbedding(stored: string | number[] | null | undefined): number[] | null {
  if (!stored) return null;
  if (Array.isArray(stored)) {
    return stored.every((v) => typeof v === "number" && Number.isFinite(v)) ? stored : null;
  }
  const parts = stored.split(":");
  if (parts.length !== 4 || parts[0] !== "bio1") return null;
  try {
    const key = resolveBiometricKey();
    const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(parts[1], "base64"));
    decipher.setAuthTag(Buffer.from(parts[2], "base64"));
    const plain = Buffer.concat([
      decipher.update(Buffer.from(parts[3], "base64")),
      decipher.final(),
    ]).toString("utf8");
    const parsed = JSON.parse(plain);
    if (!Array.isArray(parsed) || parsed.some((v) => typeof v !== "number" || !Number.isFinite(v))) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}
