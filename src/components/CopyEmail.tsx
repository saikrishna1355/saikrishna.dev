"use client";

import { useEffect, useRef, useState } from "react";
import { LINKS } from "@/lib/site";

export default function CopyEmail() {
  const [status, setStatus] = useState<"idle" | "copied" | "error">("idle");
  const [pending, setPending] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  async function copy() {
    if (timer.current) clearTimeout(timer.current);
    setPending(true);
    try {
      await navigator.clipboard.writeText(LINKS.email);
      setStatus("copied");
    } catch {
      setStatus("error");
    } finally {
      setPending(false);
      timer.current = setTimeout(() => setStatus("idle"), 4000);
    }
  }

  return (
    <div className="copy-email-control">
      <button className="copy-email" type="button" onClick={copy} disabled={pending}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          {status === "copied" ? <path d="m5 12 4 4L19 6" /> : <><rect x="8" y="8" width="12" height="12" rx="2" /><path d="M16 8V4H4v12h4" /></>}
        </svg>
        {pending ? "Copying…" : status === "copied" ? "Copied!" : "Copy email"}
      </button>
      <span className="copy-email-status" role="status">
        {status === "error" ? "Couldn’t copy. Select the email to copy it manually." : ""}
      </span>
    </div>
  );
}
