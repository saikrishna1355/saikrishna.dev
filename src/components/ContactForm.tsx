"use client";

import { useRef, useState, type FormEvent } from "react";
import { CONTACT_LIMITS, validateContact, type ContactErrors, type ContactFields } from "@/lib/contact";

const emptyFields: ContactFields = { name: "", email: "", message: "" };

export default function ContactForm({ onSuccess }: { onSuccess: () => void }) {
  const [fields, setFields] = useState(emptyFields);
  const [errors, setErrors] = useState<ContactErrors>({});
  const [state, setState] = useState<"idle" | "sending" | "success" | "error">("idle");
  const [feedback, setFeedback] = useState("");
  const submitting = useRef(false);
  const formRef = useRef<HTMLFormElement>(null);


  function focusError(nextErrors: ContactErrors) {
    const key = (Object.keys(nextErrors) as (keyof ContactFields)[])[0];
    if (key) (formRef.current?.elements.namedItem(key) as HTMLElement | null)?.focus();
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    const website = new FormData(event.currentTarget).get("website");
    const payload = { ...fields, website };
    const validation = validateContact(payload);
    setErrors(validation.errors);
    if (Object.keys(validation.errors).length) {
      setState("error");
      setFeedback("Please check the highlighted fields.");
      focusError(validation.errors);
      return;
    }
    submitting.current = true;
    setState("sending");
    setFeedback("");
    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const result = await response.json();
      if (!response.ok || result.ok !== true) {
        if (result.errors) {
          setErrors(result.errors);
          focusError(result.errors);
        }
        throw new Error(result.error || "Couldn’t send your message. Please try again.");
      }
      setFields(emptyFields);
      setState("idle");
      setFeedback("");
      onSuccess();
    } catch (error) {
      setState("error");
      setFeedback(error instanceof Error && !(error instanceof TypeError)
        ? error.message : "Couldn’t connect. Please try again or email me directly.");
    } finally {
      submitting.current = false;
    }
  }

  function change(key: keyof ContactFields, value: string) {
    setFields((previous) => ({ ...previous, [key]: value }));
    setErrors((previous) => ({ ...previous, [key]: undefined }));
    if (state !== "idle") { setState("idle"); setFeedback(""); }
  }

  return (
    <div className="contact-form-layout">
      <div className="contact-form-intro">
        <h3 id="contact-form-title">Let’s build something useful.</h3>
        <p>Have a project in mind, an opportunity to share, or a question? Leave me a message.</p>
      </div>
      <form className="contact-form" ref={formRef} onSubmit={submit} noValidate aria-label="Contact Sai Krishna" aria-busy={state === "sending"}>
        <fieldset disabled={state === "sending"}>
          <legend className="sr-only">Your contact details and message</legend>
          <div className="contact-form-row">
            <div className="contact-field">
              <label htmlFor="contact-name">Name <span aria-hidden="true">*</span></label>
              <input id="contact-name" name="name" autoComplete="name" required minLength={2} maxLength={CONTACT_LIMITS.name} value={fields.name} onChange={(e) => change("name", e.target.value)} aria-invalid={Boolean(errors.name)} aria-describedby={errors.name ? "contact-name-error" : undefined} placeholder="Your name" />
              {errors.name && <p className="contact-field-error" id="contact-name-error">{errors.name}</p>}
            </div>
            <div className="contact-field">
              <label htmlFor="contact-email">Email <span aria-hidden="true">*</span></label>
              <input id="contact-email" name="email" type="email" autoComplete="email" required maxLength={CONTACT_LIMITS.email} value={fields.email} onChange={(e) => change("email", e.target.value)} aria-invalid={Boolean(errors.email)} aria-describedby={errors.email ? "contact-email-error" : undefined} placeholder="you@example.com" />
              {errors.email && <p className="contact-field-error" id="contact-email-error">{errors.email}</p>}
            </div>
          </div>
          <div className="contact-field">
            <label htmlFor="contact-message">Message <span aria-hidden="true">*</span></label>
            <textarea id="contact-message" name="message" rows={5} required minLength={10} maxLength={CONTACT_LIMITS.message} value={fields.message} onChange={(e) => change("message", e.target.value)} aria-invalid={Boolean(errors.message)} aria-describedby={errors.message ? "contact-message-error contact-message-hint" : "contact-message-hint"} placeholder="Tell me a little about what you have in mind…" />
            <div className="contact-message-meta"><span id="contact-message-hint">10–5,000 characters</span><span>{fields.message.length.toLocaleString()} / 5,000</span></div>
            {errors.message && <p className="contact-field-error" id="contact-message-error">{errors.message}</p>}
          </div>
          <div className="contact-honeypot" aria-hidden="true" inert>
            <label htmlFor="contact-website">Leave this field empty</label>
            <input id="contact-website" name="website" tabIndex={-1} autoComplete="off" />
          </div>
          <div className="contact-form-submit"><button type="submit">{state === "sending" ? "Sending…" : "Send message"}<span aria-hidden="true"> ↗</span></button><p>I’ll use your details to respond to your inquiry.</p></div>
        </fieldset>
        <p className={`contact-form-feedback ${state}`} role="status" aria-live="polite" aria-atomic="true">{feedback}</p>
      </form>
    </div>
  );
}
