import { describe, expect, test } from "bun:test";
import { constantTimeEqual, verifyMetaSignature } from "./webhook-security.ts";

const appSecret = "test-app-secret";
const exactBody = '{"entry":[{"id":"page","changes":[]}]}\n';
const exactSignature = "sha256=1832c54b0ee3bdea9c84cce008c5787ecdda489097f08a06ea82aa34a32203bc";

describe("webhook authentication", () => {
  test("accepts Meta HMAC for the exact raw request bytes", async () => {
    expect(await verifyMetaSignature(appSecret, new TextEncoder().encode(exactBody), exactSignature)).toBe(true);
  });

  test("rejects a signature calculated for a different body", async () => {
    expect(await verifyMetaSignature(appSecret, new TextEncoder().encode(exactBody.trimEnd()), exactSignature)).toBe(false);
  });

  test("rejects missing and malformed Meta signatures", async () => {
    const body = new TextEncoder().encode(exactBody);
    expect(await verifyMetaSignature(appSecret, body, null)).toBe(false);
    expect(await verifyMetaSignature(appSecret, body, "sha256=not-a-signature")).toBe(false);
  });

  test("compares webhook keys exactly without accepting a wrong key", () => {
    expect(constantTimeEqual("a".repeat(64), "a".repeat(64))).toBe(true);
    expect(constantTimeEqual("a".repeat(64), "b".repeat(64))).toBe(false);
    expect(constantTimeEqual("a".repeat(64), "a".repeat(63))).toBe(false);
  });
});