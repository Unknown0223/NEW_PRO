import { describe, expect, it } from "vitest";
import { createRateLimitRedis } from "../src/lib/rate-limit-redis";

describe("createRateLimitRedis", () => {
  it("does not share the live Redis store during tests", () => {
    expect(process.env.VITEST).toBeTruthy();
    expect(createRateLimitRedis()).toBeUndefined();
  });
});
