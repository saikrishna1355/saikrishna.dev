export const CONTACT_LIMITS = { name: 100, email: 254, message: 5000 } as const;
export type ContactFields = { name: string; email: string; message: string };
export type ContactErrors = Partial<Record<keyof ContactFields, string>>;

export function validateContact(body: unknown): { data: ContactFields; errors: ContactErrors; spam: boolean } {
  const input = body && typeof body === "object" && !Array.isArray(body)
    ? body as Record<string, unknown> : {};
  const value = (key: string) => typeof input[key] === "string" ? input[key].trim() : "";
  const data = { name: value("name"), email: value("email").toLowerCase(), message: value("message") };
  const errors: ContactErrors = {};
  if (data.name.length < 2 || data.name.length > CONTACT_LIMITS.name || /[\r\n\x00]/.test(data.name)) {
    errors.name = "Enter your name (2–100 characters).";
  }
  if (data.email.length > CONTACT_LIMITS.email || !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(data.email)) {
    errors.email = "Enter a valid email address.";
  }
  if (data.message.length < 10 || data.message.length > CONTACT_LIMITS.message || data.message.includes("\0")) {
    errors.message = "Write a message between 10 and 5,000 characters.";
  }
  return { data, errors, spam: Boolean(value("website")) };
}
