import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { assertAdminPin } from "../lib/admin-auth";

const originalPin = process.env.SCORE_ADMIN_PIN;

afterEach(() => {
  if (originalPin === undefined) {
    delete process.env.SCORE_ADMIN_PIN;
  } else {
    process.env.SCORE_ADMIN_PIN = originalPin;
  }
});

describe("admin PIN validation", () => {
  it("accepts the configured PIN", () => {
    process.env.SCORE_ADMIN_PIN = "123456";

    assert.doesNotThrow(() => assertAdminPin("123456"));
  });

  it("rejects missing or wrong PIN values", () => {
    process.env.SCORE_ADMIN_PIN = "123456";

    assert.throws(() => assertAdminPin(undefined), /Invalid admin PIN/);
    assert.throws(() => assertAdminPin("000000"), /Invalid admin PIN/);
  });

  it("accepts a PIN with surrounding whitespace", () => {
    process.env.SCORE_ADMIN_PIN = "123456";
    assert.doesNotThrow(() => assertAdminPin("  123456\n"));
  });

  it("fails closed when the server PIN is not configured", () => {
    delete process.env.SCORE_ADMIN_PIN;

    assert.throws(() => assertAdminPin("123456"), /not configured/);
  });

  it("accepts a clean PIN even when the configured env value has trailing whitespace", () => {
    process.env.SCORE_ADMIN_PIN = "123456\n";
    assert.doesNotThrow(() => assertAdminPin("123456"));
  });
});
