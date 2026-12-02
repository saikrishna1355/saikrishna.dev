import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import ts from "typescript";
import { createRequire } from "node:module";
const nativeRequire = createRequire(import.meta.url);

// Exercise the actual TypeScript modules without a server or production database.
function load(path, imports = {}) {
  const source = ts.transpileModule(fs.readFileSync(path, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const sandboxModule = { exports: {} };
  vm.runInNewContext(source, {
    module: sandboxModule, exports: sandboxModule.exports, require: (name) => imports[name] ?? nativeRequire(name),
    Buffer, Date, Error, RangeError, Uint8Array, console: { error() {} },
  }, { filename: path });
  return sandboxModule.exports;
}
const validation = load("src/lib/contact.ts");
const valid = { name: " Test User ", email: "TEST@example.com", message: "I'd like to discuss a project." };

function setup(options = {}) {
  const saved = [];
  const counters = new Map();
  const handler = load("src/app/api/contact/route.ts", {
    "next/server": { NextResponse: { json: (data, init) => Response.json(data, init) } },
    "@/lib/contact": validation,
    "@/lib/mongodb": { connectDB: async () => { if (options.offline) throw Error("offline"); } },
    "@/lib/ContactSubmission": { ContactSubmission: { create: async (data) => {
      if (options.saveFails) throw Error("save failed");
      saved.push(data);
    } } },
    "@/lib/RateLimit": { RateLimit: { findOneAndUpdate: async ({ ip }, update) => {
      if (options.race && !options.raced) {
        options.raced = true;
        throw Object.assign(Error("duplicate"), { code: 11000 });
      }
      const count = (counters.get(ip) ?? 0) + 1;
      counters.set(ip, count);
      assert.ok(update.$setOnInsert.resetAt instanceof Date);
      return { count };
    } } },
  });
  const send = async (body = valid, headers = {}) => {
    const request = new Request("https://portfolio.test/api/contact", {
      method: "POST", headers: { "content-type": "application/json", origin: "https://portfolio.test", ...headers },
      body: typeof body === "string" ? body : JSON.stringify(body),
    });
    request.nextUrl = new URL(request.url);
    return handler.POST(request);
  };
  return { send, saved };
}

test("normalizes contact details and rejects invalid types and lengths", () => {
  const result = validation.validateContact(valid);
  assert.equal(result.data.name, "Test User");
  assert.equal(result.data.email, "test@example.com");
  assert.equal(Object.keys(result.errors).length, 0);
  for (const value of [null, [], { name: {}, email: 12, message: true }]) {
    assert.equal(Object.keys(validation.validateContact(value).errors).length, 3);
  }
  assert.ok(validation.validateContact({ ...valid, message: "x".repeat(5001) }).errors.message);
  assert.ok(validation.validateContact({ ...valid, email: "a@b" }).errors.email);
  assert.ok(validation.validateContact({ ...valid, name: "bad\nname" }).errors.name);
});

test("saves normalized submissions before returning success", async () => {
  const { send, saved } = setup();
  const response = await send();
  assert.equal(response.status, 201);
  assert.equal((await response.json()).ok, true);
  assert.equal(saved.length, 1);
  assert.equal(saved[0].email, "test@example.com");
  assert.equal(response.headers.get("cache-control"), "no-store");
});

test("rejects invalid fields, malformed JSON, oversized and cross-origin requests", async () => {
  const { send, saved } = setup();
  assert.equal((await send({ ...valid, message: "short" })).status, 400);
  assert.equal((await send("{broken")).status, 400);
  assert.equal((await send({ ...valid, message: "x".repeat(25000) })).status, 413);
  assert.equal((await send(valid, { "content-length": "25000" })).status, 413);
  assert.equal((await send(valid, { origin: "https://spam.test" })).status, 403);
  assert.equal((await send(valid, { "content-type": "text/plain" })).status, 415);
  assert.equal(saved.length, 0);
});

test("honeypot submissions are discarded without database access", async () => {
  const { send, saved } = setup({ offline: true });
  assert.equal((await send({ ...valid, website: "spam.test" })).status, 200);
  assert.equal(saved.length, 0);
});

test("limits each IP independently and sends retry guidance", async () => {
  const { send, saved } = setup();
  for (let i = 0; i < 5; i++) assert.equal((await send(valid, { "x-forwarded-for": "1.2.3.4" })).status, 201);
  const response = await send(valid, { "x-forwarded-for": "1.2.3.4" });
  assert.equal(response.status, 429);
  assert.ok(Number(response.headers.get("retry-after")) > 0);
  assert.equal((await send(valid, { "x-forwarded-for": "5.6.7.8" })).status, 201);
  assert.equal(saved.length, 6);
});

test("database and save failures never produce a success response", async () => {
  for (const option of [{ offline: true }, { saveFails: true }]) {
    const { send, saved } = setup(option);
    assert.equal((await send()).status, 503);
    assert.equal(saved.length, 0);
  }
});

test("recovers from a concurrent first-insert rate-limit collision", async () => {
  assert.equal((await setup({ race: true }).send()).status, 201);
});

test("database connection can retry after an initial connection failure", async () => {
  let attempts = 0;
  const mongoose = { connect: async () => {
    attempts++;
    if (attempts === 1) throw Error("connection failed");
    return mongoose;
  } };
  const source = ts.transpileModule(fs.readFileSync("src/lib/mongodb.ts", "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
  }).outputText;
  const sandboxModule = { exports: {} };
  vm.runInNewContext(source, { module: sandboxModule, exports: sandboxModule.exports, global: {}, process: { env: { MONGODB_URI: "test-uri" } }, require: () => mongoose });
  await assert.rejects(sandboxModule.exports.connectDB());
  await sandboxModule.exports.connectDB();
  await sandboxModule.exports.connectDB();
  assert.equal(attempts, 2);
});
