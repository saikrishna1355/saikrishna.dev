import { createHash } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { RateLimit } from "@/lib/RateLimit";
import { ContactSubmission } from "@/lib/ContactSubmission";
import { validateContact } from "@/lib/contact";

export const runtime = "nodejs";
const MAX_BODY_BYTES = 24_000;
const WINDOW_MS = 15 * 60_000;
const MAX_REQUESTS = 5;

function reply(body: object, status: number, headers?: Record<string, string>) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store", ...headers } });
}

async function readBody(req: NextRequest) {
  if (Number(req.headers.get("content-length")) > MAX_BODY_BYTES) throw new RangeError();
  const reader = req.body?.getReader();
  if (!reader) return null;
  const chunks: Uint8Array[] = [];
  let length = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > MAX_BODY_BYTES) {
        await reader.cancel();
        throw new RangeError();
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

export async function POST(req: NextRequest) {
  const origin = req.headers.get("origin");
  if (origin && origin !== req.nextUrl.origin) {
    return reply({ error: "Please submit the form from this website." }, 403);
  }
  if (req.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
    return reply({ error: "Please send a JSON request." }, 415);
  }
  let body: unknown;
  try {
    body = await readBody(req);
  } catch (error) {
    return reply({ error: error instanceof RangeError ? "Your message is too large." : "Invalid request. Please try again." }, error instanceof RangeError ? 413 : 400);
  }
  const { data, errors, spam } = validateContact(body);
  // Do not store or notify for honeypot submissions.
  if (spam) return reply({ ok: true }, 200);
  if (Object.keys(errors).length) return reply({ error: "Please check the highlighted fields.", errors }, 400);

  try {
    await connectDB();
    // Fixed windows have unique keys, so TTL cleanup cannot reset an active counter.
    // The deployment proxy must overwrite forwarded IP headers (as Vercel does).
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim()
      || req.headers.get("x-real-ip") || "unknown";
    const bucket = Math.floor(Date.now() / WINDOW_MS);
    const key = `contact:${createHash("sha256").update(ip).digest("hex")}:${bucket}`;
    const resetAt = new Date((bucket + 1) * WINDOW_MS);
    const increment = (upsert: boolean) => RateLimit.findOneAndUpdate(
      { ip: key }, { $inc: { count: 1 }, $setOnInsert: { resetAt } }, { upsert, new: true }
    );
    let counter;
    try {
      counter = await increment(true);
    } catch (error) {
      // Two first requests can race to insert the same unique bucket.
      if ((error as { code?: number }).code !== 11000) throw error;
      counter = await increment(false);
    }
    if (!counter) throw new Error("Contact rate limit unavailable");
    if (counter.count > MAX_REQUESTS) {
      return reply({ error: "Too many messages. Please try again in 15 minutes, or email me directly." }, 429,
        { "Retry-After": String(Math.max(1, Math.ceil((resetAt.getTime() - Date.now()) / 1000))) });
    }
    await ContactSubmission.create(data);
    return reply({ ok: true }, 201);
  } catch {
    console.error("Contact submission could not be saved.");
    return reply({ error: "Your message could not be saved. Please try again or email me directly." }, 503);
  }
}
