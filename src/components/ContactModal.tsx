"use client";

import { useEffect, useRef, useState } from "react";
import ContactForm from "./ContactForm";

export default function ContactModal() {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const [success, setSuccess] = useState(false);
  const successRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (!open) return;
    const dialog = dialogRef.current;
    if (!dialog) return;
    const previousOverflow = document.body.style.overflow;
    dialog.showModal();
    document.body.style.overflow = "hidden";
    dialog.querySelector<HTMLInputElement>("#contact-name")?.focus();
    return () => {
      dialog.close();
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);

  useEffect(() => {
    if (!success) return;
    const dialog = successRef.current;
    if (!dialog) return;
    dialog.showModal();
    return () => dialog.close();
  }, [success]);

  return (
    <>
      <button className="contact-form-trigger" type="button" onClick={() => setOpen(true)} aria-haspopup="dialog">
        Send a message <span aria-hidden="true">↗</span>
      </button>
      <dialog
        ref={dialogRef}
        className="contact-modal"
        aria-labelledby="contact-form-title"
        onCancel={() => setOpen(false)}
        onClick={(event) => {
          if (event.target !== event.currentTarget) return;
          const rect = event.currentTarget.getBoundingClientRect();
          if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) setOpen(false);
        }}
      >
        <button className="contact-modal-close" type="button" aria-label="Close contact form" onClick={() => setOpen(false)}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true"><path d="m6 6 12 12M6 18 18 6" /></svg>
        </button>
        <ContactForm onSuccess={() => { setOpen(false); setSuccess(true); }} />
      </dialog>
      <dialog ref={successRef} className="contact-modal contact-success" aria-labelledby="contact-success-title" aria-describedby="contact-success-description" onCancel={() => setSuccess(false)}>
        <div className="contact-success-icon" aria-hidden="true">&#10003;</div>
        <h2 id="contact-success-title">Message received</h2>
        <p id="contact-success-description">Thanks for reaching out! I&apos;ll get back to you soon.</p>
        <button type="button" className="contact-form-trigger" onClick={() => setSuccess(false)} autoFocus>Close</button>
      </dialog>
    </>
  );
}
