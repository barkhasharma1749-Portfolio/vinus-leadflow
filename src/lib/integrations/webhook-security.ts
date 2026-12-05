export function constantTimeEqual(left: string, right: string): boolean {
  const encoder = new TextEncoder();
  const leftBytes = encoder.encode(left);
  const rightBytes = encoder.encode(right);
  let difference = leftBytes.length ^ rightBytes.length;
  const length = Math.max(leftBytes.length, rightBytes.length);

  for (let index = 0; index < length; index += 1) {
    difference |= (leftBytes[index] ?? 0) ^ (rightBytes[index] ?? 0);
  }

  return difference === 0;
}

export async function hmacSha256Hex(secret: string, rawBody: Uint8Array): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const bytes = rawBody.buffer.slice(rawBody.byteOffset, rawBody.byteOffset + rawBody.byteLength);
  const signature = await crypto.subtle.sign("HMAC", key, bytes);
  return [...new Uint8Array(signature)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function verifyMetaSignature(
  appSecret: string,
  rawBody: Uint8Array,
  signatureHeader: string | null,
): Promise<boolean> {
  const match = /^sha256=([a-f0-9]{64})$/i.exec(signatureHeader ?? "");
  const supplied = match?.[1]?.toLowerCase();
  if (!supplied) return false;

  return constantTimeEqual(supplied, await hmacSha256Hex(appSecret, rawBody));
}