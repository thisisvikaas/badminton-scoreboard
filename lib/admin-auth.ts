import { timingSafeEqual } from "node:crypto";
import { HttpError } from "./http";

export type AdminPinPayload = {
  adminPin?: unknown;
};

export function assertAdminPin(value: unknown) {
  const configuredPin = process.env.SCORE_ADMIN_PIN?.trim();

  if (!configuredPin) {
    throw new HttpError(500, "Score admin PIN is not configured.");
  }

  if (typeof value !== "string" || !isSafeEqual(value.trim(), configuredPin)) {
    throw new HttpError(401, "Invalid admin PIN.");
  }
}

function isSafeEqual(value: string, expected: string) {
  const valueBuffer = Buffer.from(value);
  const expectedBuffer = Buffer.from(expected);

  if (valueBuffer.length !== expectedBuffer.length) {
    return false;
  }

  return timingSafeEqual(valueBuffer, expectedBuffer);
}
