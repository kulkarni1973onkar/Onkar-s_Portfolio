export interface ContactInput {
  name: string;
  email: string;
  subject: string;
  message: string;
  /** Honeypot: real visitors leave this empty. */
  website?: string;
}

export type ContactErrors = Partial<Record<"name" | "email" | "subject" | "message", string>>;

export function validateContact(input: Partial<ContactInput>): ContactErrors {
  const errors: ContactErrors = {};
  const name = String(input.name ?? "").trim();
  const email = String(input.email ?? "").trim();
  const subject = String(input.subject ?? "").trim();
  const message = String(input.message ?? "").trim();

  if (name.length < 2 || name.length > 100) errors.name = "Enter your name (2–100 characters).";
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = "Enter a valid email address.";
  if (subject.length < 2 || subject.length > 150) errors.subject = "Enter a subject (2–150 characters).";
  if (message.length < 10 || message.length > 4000) errors.message = "Write a message of 10–4000 characters.";
  return errors;
}
