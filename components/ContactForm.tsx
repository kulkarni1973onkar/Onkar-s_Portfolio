"use client";

import { useRef, useState, type FormEvent } from "react";
import { validateContact, type ContactErrors, type ContactInput } from "@/lib/contact";

// The EmailJS service this site already used. These identifiers are public by design.
const EMAILJS = { service_id: "service_lrzo5kc", template_id: "template_sfcs55p", user_id: "RReSApe-TkLEt4zUB" };

type Status = { kind: "idle" | "sending" } | { kind: "sent" | "error"; message: string };

async function relay(input: ContactInput) {
  const res = await fetch("https://api.emailjs.com/api/v1.0/email/send", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      ...EMAILJS,
      template_params: { from_name: input.name, from_email: input.email, subject: input.subject, message: input.message },
    }),
  });
  if (!res.ok) throw new Error("relay failed");
}

export function ContactForm({ email }: { email: string }) {
  const [errors, setErrors] = useState<ContactErrors>({});
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const busy = useRef(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy.current) return;
    const form = event.currentTarget;
    const input = Object.fromEntries(new FormData(form)) as unknown as ContactInput;
    const found = validateContact(input);
    setErrors(found);
    const first = Object.keys(found)[0];
    if (first) {
      setStatus({ kind: "idle" });
      form.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
      return;
    }

    busy.current = true;
    setStatus({ kind: "sending" });
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      });
      const body = (await res.json()) as { status?: string; error?: string; errors?: ContactErrors };
      if (!res.ok) {
        setErrors(body.errors ?? {});
        setStatus({ kind: "error", message: body.error ?? "Your message could not be sent." });
        return;
      }
      if (body.status === "relay") await relay(input);
      form.reset();
      setStatus({ kind: "sent", message: "Thanks — your message has been sent." });
    } catch {
      setStatus({ kind: "error", message: `Your message could not be sent. Please email ${email} directly.` });
    } finally {
      busy.current = false;
    }
  }

  const field = (name: keyof ContactErrors, label: string, type = "text", autoComplete?: string) => (
    <div className="field">
      <label htmlFor={`contact-${name}`}>{label}</label>
      {name === "message" ? (
        <textarea id={`contact-${name}`} name={name} rows={6} maxLength={4000} required
          aria-invalid={!!errors[name]} aria-describedby={errors[name] ? `err-${name}` : undefined} />
      ) : (
        <input id={`contact-${name}`} name={name} type={type} autoComplete={autoComplete} required
          maxLength={name === "email" ? 254 : 150}
          aria-invalid={!!errors[name]} aria-describedby={errors[name] ? `err-${name}` : undefined} />
      )}
      {errors[name] && (
        <p className="field-error" id={`err-${name}`}>
          {errors[name]}
        </p>
      )}
    </div>
  );

  return (
    <form className="contact-form" onSubmit={onSubmit} noValidate>
      <div className="field-row">
        {field("name", "Name", "text", "name")}
        {field("email", "Email", "email", "email")}
      </div>
      {field("subject", "Subject")}
      {field("message", "Message")}
      <div className="honeypot" aria-hidden="true">
        <label htmlFor="contact-website">Website</label>
        <input id="contact-website" name="website" tabIndex={-1} autoComplete="off" />
      </div>
      <button type="submit" className="btn btn-primary" disabled={status.kind === "sending"}>
        {status.kind === "sending" ? "Sending…" : "Send message"}
      </button>
      <p role="status" className={`form-status ${status.kind}`}>
        {"message" in status ? status.message : ""}
      </p>
      <p className="form-note">Your details are used only to reply to you. Delivery is through EmailJS or this site&apos;s own server.</p>
    </form>
  );
}
