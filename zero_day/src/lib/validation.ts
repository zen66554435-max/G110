export function isValidUsername(value: string): boolean {
  return /^[a-zA-Z0-9_]{3,24}$/.test(value);
}
export function isValidPassword(value: string): boolean {
  return value.length >= 10;
}
export function isValidPostBody(value: string): boolean {
  return value.trim().length >= 1 && value.trim().length <= 20_000;
}
export function normalizeLocale(value: string): "ar" | "en" {
  return value === "en" ? "en" : "ar";
}