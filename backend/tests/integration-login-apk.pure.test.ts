import { describe, expect, it } from "vitest";
import { integrationLoginPayload } from "./test-auth.helpers";

describe("integrationLoginPayload", () => {
  it("adds apk_version for mobile-only roles", () => {
    expect(
      integrationLoginPayload({ slug: "test1", login: "agent", password: "x" }, "agent")
    ).toMatchObject({ apk_version: "3.1.0", device_id: "vitest-integration" });
  });

  it("keeps web login body for admin", () => {
    expect(
      integrationLoginPayload({ slug: "test1", login: "admin", password: "x" }, "admin")
    ).toEqual({
      slug: "test1",
      login: "admin",
      password: "x",
      device_id: "vitest-integration"
    });
  });
});
