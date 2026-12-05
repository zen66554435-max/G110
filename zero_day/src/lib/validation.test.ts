import { describe, expect, it } from "vitest";
import { isValidUsername, isValidPassword, isValidPostBody, normalizeLocale } from "./validation";
describe("ZERO DAY input validation", () => {
  it("accepts valid usernames and rejects invalid ones", () => {
    expect(isValidUsername("zero_day")).toBe(true);
    expect(isValidUsername("ab")).toBe(false);
    expect(isValidUsername("name with spaces")).toBe(false);
  });
  it("enforces the minimum password length", () => {
    expect(isValidPassword("longpassword")).toBe(true);
    expect(isValidPassword("short")).toBe(false);
  });
  it("validates post body bounds after trimming", () => {
    expect(isValidPostBody("Hello")).toBe(true);
    expect(isValidPostBody("   ")).toBe(false);
    expect(isValidPostBody("x".repeat(20_001))).toBe(false);
  });
  it("normalizes the supported locales", () => {
    expect(normalizeLocale("en")).toBe("en");
    expect(normalizeLocale("anything")).toBe("ar");
  });
});