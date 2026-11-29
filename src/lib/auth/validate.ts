/** Server-side validation for the auth forms. Messages are draft Hebrew copy until Kobi approves it. */

export type FieldErrors = Partial<Record<"fullName" | "email" | "password" | "confirm" | "consent", string>>;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const PASSWORD_MIN = 8;
const PASSWORD_MAX = 72; // bcrypt ignores anything past 72 bytes

export function readField(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}

export function emailError(email: string): string | undefined {
  if (!EMAIL.test(email) || email.length > 254) return "צריך כתובת אימייל תקינה, למשל name@example.com";
}

export function passwordError(password: string): string | undefined {
  if (password.length < PASSWORD_MIN) return `הסיסמה צריכה להיות לפחות ${PASSWORD_MIN} תווים`;
  if (new TextEncoder().encode(password).length > PASSWORD_MAX) return "הסיסמה ארוכה מדי";
}

export function validateSignIn(email: string, password: string): FieldErrors {
  const errors: FieldErrors = {};
  const e = emailError(email);
  if (e) errors.email = e;
  if (!password) errors.password = "צריך סיסמה";
  return errors;
}

export function validateSignUp(input: { fullName: string; email: string; password: string; consent: boolean }): FieldErrors {
  const errors: FieldErrors = {};
  if (input.fullName.length < 2 || input.fullName.length > 80) errors.fullName = "צריך שם מלא";
  const e = emailError(input.email);
  if (e) errors.email = e;
  const p = passwordError(input.password);
  if (p) errors.password = p;
  if (!input.consent) errors.consent = "צריך לאשר את תנאי השימוש ואת מדיניות הפרטיות";
  return errors;
}

export function validateNewPassword(password: string, confirm: string): FieldErrors {
  const errors: FieldErrors = {};
  const p = passwordError(password);
  if (p) errors.password = p;
  else if (password !== confirm) errors.confirm = "הסיסמאות לא זהות";
  return errors;
}

export const hasErrors = (errors: FieldErrors) => Object.keys(errors).length > 0;
