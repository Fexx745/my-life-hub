import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { getEnv } from "@/lib/env";

const PREFIX = "enc:v1:";

function getKey(): Buffer {
  const secret = getEnv().authSessionSecret || "dev-local-fallback-secret-key";
  return createHash("sha256").update(secret).digest();
}

export function encryptSecret(plain: string | null | undefined): string | null {
  if (plain === null || plain === undefined) return null;
  const trimmed = plain.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith(PREFIX)) return trimmed;

  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", getKey(), iv);
  const encrypted = Buffer.concat([
    cipher.update(trimmed, "utf8"),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();

  return `${PREFIX}${iv.toString("base64")}:${tag.toString("base64")}:${encrypted.toString("base64")}`;
}

export function decryptSecret(cipherText: string | null | undefined): string | null {
  if (!cipherText) return null;
  if (!cipherText.startsWith(PREFIX)) return cipherText;

  try {
    const rest = cipherText.slice(PREFIX.length);
    const [ivB64, tagB64, dataB64] = rest.split(":");
    if (!ivB64 || !tagB64 || !dataB64) return null;

    const decipher = createDecipheriv(
      "aes-256-gcm",
      getKey(),
      Buffer.from(ivB64, "base64")
    );
    decipher.setAuthTag(Buffer.from(tagB64, "base64"));
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(dataB64, "base64")),
      decipher.final(),
    ]);
    return decrypted.toString("utf8");
  } catch {
    return null;
  }
}
