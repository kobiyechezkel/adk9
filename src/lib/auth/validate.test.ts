import { describe, expect, it } from "vitest";
import { hasErrors, validateNewPassword, validateSignIn, validateSignUp } from "./validate";

const ok = { fullName: "קובי יחזקאל", email: "kobi@example.com", password: "s3cret-pass", consent: true };

describe("validateSignUp", () => {
  it("accepts a complete form", () => {
    expect(hasErrors(validateSignUp(ok))).toBe(false);
  });

  it("flags each missing or bad field", () => {
    const errors = validateSignUp({ fullName: "", email: "kobi@", password: "short", consent: false });
    expect(Object.keys(errors).sort()).toEqual(["consent", "email", "fullName", "password"]);
  });

  it("measures the password limit in bytes, not characters", () => {
    expect(validateSignUp({ ...ok, password: "א".repeat(37) }).password).toBeDefined(); // 74 bytes
    expect(validateSignUp({ ...ok, password: "a".repeat(72) }).password).toBeUndefined();
  });
});

describe("validateSignIn", () => {
  it("needs a valid email and any password", () => {
    expect(validateSignIn("kobi@example.com", "x")).toEqual({});
    expect(Object.keys(validateSignIn("not-an-email", ""))).toEqual(["email", "password"]);
  });
});

describe("validateNewPassword", () => {
  it("checks length first, then that both entries match", () => {
    expect(Object.keys(validateNewPassword("short", "short"))).toEqual(["password"]);
    expect(Object.keys(validateNewPassword("long-enough", "long-enoug"))).toEqual(["confirm"]);
    expect(validateNewPassword("long-enough", "long-enough")).toEqual({});
  });
});
