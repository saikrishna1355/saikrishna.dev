// Builds the resume from website content. No dependencies.
//   node scripts/build-resume.mjs
// Output:
//   public/Sai-Krishna-Muppuri-Resume.docx  (OOXML written directly)
//   public/Sai-Krishna-Muppuri-Resume.pdf   (HTML printed by headless Edge/Chrome, if found)

import { writeFileSync, mkdirSync, existsSync, rmSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { tmpdir } from "node:os";
import { execFileSync } from "node:child_process";
import { deflateRawSync } from "node:zlib";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = join(root, "public");
const DOCX = join(outDir, "Sai-Krishna-Muppuri-Resume.docx");
const PDF = join(outDir, "Sai-Krishna-Muppuri-Resume.pdf");

// ---------------------------------------------------------------------------
// Content (from the website). Edit here, then re-run the script.
// ---------------------------------------------------------------------------
const R = {
  name: "Sai Krishna Muppuri",
  headline: "Senior Software Engineer | AI-Focused Full-Stack Developer",
  contacts: [
    { text: "saikrishna.dev2001@gmail.com", url: "mailto:saikrishna.dev2001@gmail.com" },
    { text: "github.com/saikrishna1355", url: "https://github.com/saikrishna1355" },
    { text: "linkedin.com/in/muppuri-sai-krishna-94a812190", url: "https://linkedin.com/in/muppuri-sai-krishna-94a812190" },
  ],
  summary:
    "Full-Stack Software Engineer with 3+ years of experience building scalable web applications, AI-powered solutions, and enterprise platforms. " +
    "Built a voice-controlled AI browser agent, a vectorless RAG system, an LLM SDK, and open-source packages with 25,175+ npm downloads. " +
    "Experience spans enterprise insurance platforms supporting 50K+ users, browser automation, and AI integration across React, Next.js, Node.js, PHP/Laravel, and AWS.",
  skills: [
    ["Frontend", "React.js · Next.js · Angular · TypeScript"],
    ["Backend", "Node.js · PHP · Laravel / Lumen · REST APIs"],
    ["Database & Cloud", "MySQL · MongoDB · Redis · AWS (EC2, S3, RDS, CloudWatch) · Docker"],
    ["AI & Automation", "LLMs · Claude / OpenAI APIs · AI Agents · MCP · Playwright · Browser Automation"],
    ["Engineering & Security", "JWT / OAuth · GitHub Actions · CI/CD · Nginx · PM2 · OWASP · VAPT"],
  ],
  experience: [
    {
      role: "Senior Software Engineer",
      dates: "2025 – Present",
      org: "Novac Technology Solutions  |  React, Next.js, Node.js, AWS",
      bullets: [
        "Architected micro-frontend modules with React and Next.js for insurance platforms serving 50K+ users.",
        "Built and deployed Node.js microservices with PM2 and an Nginx reverse proxy.",
        "Integrated third-party payment gateways and insurance provider APIs with JWT-secured REST endpoints.",
        "Led performance optimization, reducing page load time by 40% through code splitting, caching, and CDN tuning.",
      ],
    },
    {
      role: "Software Engineer",
      dates: "2023 – 2025",
      org: "Novac Technology Solutions  |  Insurance & Fintech",
      bullets: [
        "Built a Travel Insurance Sales Platform with a dynamic quote engine, policy issuance, and payment flow.",
        "Developed a Customer Portal and CRM using PHP Laravel Lumen with MySQL and Redis caching.",
        "Implemented OAuth 2.0 and JWT authentication across multiple client applications.",
        "Conducted VAPT audits and applied OWASP hardening across production APIs.",
        "Recognized with 3+ performance awards at Novac.",
      ],
    },
    {
      role: "Programmer Analyst Trainee",
      dates: "2022",
      org: "Cognizant  |  Enterprise application development",
      bullets: [
        "Developed enterprise web modules using Angular and REST APIs.",
        "Worked on database design and query optimization with MySQL.",
      ],
    },
  ],
  projects: [
    {
      title: "Voice Controlled AI Browser Agent",
      tag: "AI Agents",
      bullets: [
        "Turns natural voice commands into executable browser workflows using LLM-based intent recognition, planning, and DOM-aware navigation.",
        "Automates enterprise journeys such as insurance quotation, customer onboarding, form filling, and end-to-end purchase, with workflow verification.",
      ],
      tech: "Python · LLMs · Playwright · Voice AI",
    },
    {
      title: "Vectorless RAG",
      tag: "Document Intelligence",
      bullets: [
        "Answers questions over PDF documents by parsing them into hierarchical trees for structure-aware retrieval, with no vector database or embedding infrastructure.",
      ],
      tech: "Python · PDF Processing · Tree-Based Retrieval · LLM Integration",
    },
    {
      title: "LLM Optimizer SDK",
      tag: "LLM Infrastructure",
      link: { text: "github.com/saikrishna1355/llm-optimizer", url: "https://github.com/saikrishna1355/llm-optimizer" },
      bullets: [
        "Open-source SDK that optimizes LLM API usage with prompt deduplication, response caching (Redis and in-memory), token redaction, and multi-provider routing with failover.",
        "Plugin-based architecture with CLI and SDK integration, published as @llm-optimize packages on npm.",
      ],
      tech: "Node.js · TypeScript · Redis · OpenAI · Anthropic · Gemini · Ollama",
    },
    {
      title: "AI Live Website Observer",
      tag: "AI Monitoring",
      bullets: [
        "Crawls websites from sitemap URLs, detects JavaScript runtime failures, console errors, and broken deployments, and sends AI-generated issue summaries and fix alerts.",
      ],
      tech: "Browser Automation · JavaScript · AI/LLM Integration",
    },
    {
      title: "Dependency Check",
      tag: "Application Security",
      link: { text: "dependency-check.vercel.app", url: "https://dependency-check.vercel.app/" },
      bullets: [
        "Web tool that scans package-lock.json and composer.lock files to identify vulnerable packages, affected versions, and CVE details, and recommends fixed versions.",
      ],
      tech: "npm · Composer · CVE Data",
    },
  ],
  openSourceIntro: ["25,175+ total npm downloads", " across published packages."],
  openSource: [
    ["create-nodejs-app", "scaffold CLI for new Node.js projects."],
    ["LLM Optimizer packages (@llm-optimize)", "core, CLI, provider clients, and Redis/memory cache packages."],
    ["bot-detection", "zero-config client-side bot detector that sets an isbot cookie."],
    ["duplicate-tab-detector", "React hook that detects duplicated browser tabs and resets per-tab session IDs."],
  ],
};

const ACCENT = "1F5A2E"; // dark green, prints well and matches the site
const MUTED = "555555";

// ---------------------------------------------------------------------------
// DOCX (WordprocessingML)
// ---------------------------------------------------------------------------
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const links = []; // relationship targets for hyperlinks
function linkId(url) {
  let i = links.indexOf(url);
  if (i < 0) { links.push(url); i = links.length - 1; }
  return `rIdL${i + 1}`;
}

function run(text, o = {}) {
  const pr = [
    o.b && "<w:b/>",
    o.i && "<w:i/>",
    o.color && `<w:color w:val="${o.color}"/>`,
    o.sz && `<w:sz w:val="${o.sz * 2}"/><w:szCs w:val="${o.sz * 2}"/>`,
    o.caps && "<w:caps/>",
  ].filter(Boolean).join("");
  const parts = text.split("\t").map((t) => `<w:t xml:space="preserve">${esc(t)}</w:t>`);
  return `<w:r>${pr ? `<w:rPr>${pr}</w:rPr>` : ""}${parts.join("<w:tab/>")}</w:r>`;
}
const hlink = (text, url, sz) => `<w:hyperlink r:id="${linkId(url)}" w:history="1">${run(text, { color: ACCENT, sz })}</w:hyperlink>`;

function para(content, o = {}) {
  const pr = [
    o.style && `<w:pStyle w:val="${o.style}"/>`,
    o.keepNext && "<w:keepNext/>",
    o.tabRight && `<w:tabs><w:tab w:val="right" w:pos="${TAB_RIGHT}"/></w:tabs>`,
    (o.before !== undefined || o.after !== undefined) && `<w:spacing w:before="${o.before ?? 0}" w:after="${o.after ?? 40}"/>`,
  ].filter(Boolean).join("");
  return `<w:p>${pr ? `<w:pPr>${pr}</w:pPr>` : ""}${content}</w:p>`;
}

// A4, ~0.64in margins
const PAGE_W = 11906, PAGE_H = 16838, MARGIN_X = 920, MARGIN_Y = 800;
const TAB_RIGHT = PAGE_W - 2 * MARGIN_X;

function buildDocumentXml() {
  const b = [];
  const section = (t) => b.push(para(run(t), { style: "SectionHeading" }));
  const bullet = (content) => b.push(para(content, { style: "ListBullet" }));

  b.push(para(run(R.name.toUpperCase(), { b: true, sz: 22 }), { after: 0 }));
  b.push(para(run(R.headline, { b: true, sz: 12, color: ACCENT }), { after: 60 }));
  b.push(para(R.contacts.map((c) => hlink(c.text, c.url, 10)).join(run("  |  ", { color: MUTED, sz: 10 })), { after: 40 }));

  section("Professional Summary");
  b.push(para(run(R.summary), { after: 60 }));

  section("Technical Skills");
  for (const [k, v] of R.skills) b.push(para(run(`${k}: `, { b: true }) + run(v), { after: 20 }));

  section("Professional Experience");
  for (const e of R.experience) {
    b.push(para(run(e.role, { b: true, sz: 11 }) + run(`\t${e.dates}`, { color: MUTED, sz: 10 }), { tabRight: true, keepNext: true, before: 100, after: 0 }));
    b.push(para(run(e.org, { i: true, color: MUTED, sz: 10 }), { keepNext: true, after: 40 }));
    e.bullets.forEach((t) => bullet(run(t)));
  }

  section("Featured Projects");
  for (const p of R.projects) {
    const right = p.link ? run("\t") + hlink(p.link.text, p.link.url, 10) : "";
    b.push(para(run(p.title, { b: true, sz: 11 }) + run(`  |  ${p.tag}`, { color: MUTED, sz: 10 }) + right, { tabRight: true, keepNext: true, before: 100, after: 20 }));
    p.bullets.forEach((t) => bullet(run(t)));
    b.push(para(run("Tech: ", { b: true, color: MUTED, sz: 10 }) + run(p.tech, { color: MUTED, sz: 10 }), { after: 40 }));
  }

  section("Open Source");
  b.push(para(run(R.openSourceIntro[0], { b: true }) + run(R.openSourceIntro[1]), { after: 40 }));
  for (const [k, v] of R.openSource) bullet(run(`${k}: `, { b: true }) + run(v));

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<w:body>${b.join("")}<w:sectPr><w:pgSz w:w="${PAGE_W}" w:h="${PAGE_H}"/><w:pgMar w:top="${MARGIN_Y}" w:right="${MARGIN_X}" w:bottom="${MARGIN_Y}" w:left="${MARGIN_X}" w:header="400" w:footer="400" w:gutter="0"/></w:sectPr></w:body>
</w:document>`;
}

const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
<w:docDefaults>
  <w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:eastAsia="Calibri" w:cs="Calibri"/><w:sz w:val="21"/><w:szCs w:val="21"/><w:lang w:val="en-US"/></w:rPr></w:rPrDefault>
  <w:pPrDefault><w:pPr><w:spacing w:after="40" w:line="252" w:lineRule="auto"/></w:pPr></w:pPrDefault>
</w:docDefaults>
<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style>
<w:style w:type="paragraph" w:styleId="SectionHeading"><w:name w:val="Section Heading"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/>
  <w:pPr><w:keepNext/><w:pBdr><w:bottom w:val="single" w:sz="6" w:space="2" w:color="${ACCENT}"/></w:pBdr><w:spacing w:before="200" w:after="80"/><w:outlineLvl w:val="0"/></w:pPr>
  <w:rPr><w:b/><w:caps/><w:color w:val="${ACCENT}"/><w:spacing w:val="10"/><w:sz w:val="23"/><w:szCs w:val="23"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="ListBullet"><w:name w:val="List Bullet"/><w:basedOn w:val="Normal"/><w:qFormat/>
  <w:pPr><w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr><w:spacing w:after="20"/><w:ind w:left="300" w:hanging="200"/></w:pPr></w:style>
<w:style w:type="character" w:styleId="Hyperlink"><w:name w:val="Hyperlink"/><w:rPr><w:color w:val="${ACCENT}"/></w:rPr></w:style>
</w:styles>`;

const numberingXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:numbering xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
<w:abstractNum w:abstractNumId="0"><w:multiLevelType w:val="singleLevel"/>
  <w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="bullet"/><w:lvlText w:val="•"/><w:lvlJc w:val="left"/>
    <w:pPr><w:ind w:left="300" w:hanging="200"/></w:pPr><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri"/><w:color w:val="${ACCENT}"/></w:rPr></w:lvl>
</w:abstractNum>
<w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num>
</w:numbering>`;

function buildDocx() {
  const documentXml = buildDocumentXml(); // fills `links`
  const docRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rIdStyles" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
<Relationship Id="rIdNumbering" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/numbering" Target="numbering.xml"/>
${links.map((u, i) => `<Relationship Id="rIdL${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink" Target="${esc(u)}" TargetMode="External"/>`).join("\n")}
</Relationships>`;
  const now = new Date().toISOString().replace(/\.\d+Z$/, "Z");
  const files = {
    "[Content_Types].xml": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
<Override PartName="/word/numbering.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml"/>
<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>
<Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>
</Types>`,
    "_rels/.rels": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>
<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/>
</Relationships>`,
    "docProps/core.xml": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
<dc:title>${esc(R.name)} - Resume</dc:title><dc:creator>${esc(R.name)}</dc:creator>
<dcterms:created xsi:type="dcterms:W3CDTF">${now}</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">${now}</dcterms:modified>
</cp:coreProperties>`,
    "docProps/app.xml": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>build-resume.mjs</Application></Properties>`,
    "word/document.xml": documentXml,
    "word/styles.xml": stylesXml,
    "word/numbering.xml": numberingXml,
    "word/_rels/document.xml.rels": docRels,
  };
  return zip(files);
}

// Minimal ZIP writer (deflate), enough for OOXML packages.
function crc32(buf) {
  let c, crc = 0xffffffff;
  for (let n = 0; n < buf.length; n++) {
    c = (crc ^ buf[n]) & 0xff;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xffffffff) >>> 0;
}
function zip(files) {
  const local = [], central = [];
  let offset = 0;
  for (const [name, content] of Object.entries(files)) {
    const nameBuf = Buffer.from(name, "utf8");
    const data = Buffer.from(content, "utf8");
    const comp = deflateRawSync(data);
    const crc = crc32(data);
    const lh = Buffer.alloc(30);
    lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(20, 4); lh.writeUInt16LE(0x0800, 6); lh.writeUInt16LE(8, 8);
    lh.writeUInt32LE(0, 10); lh.writeUInt32LE(crc, 14); lh.writeUInt32LE(comp.length, 18); lh.writeUInt32LE(data.length, 22);
    lh.writeUInt16LE(nameBuf.length, 26); lh.writeUInt16LE(0, 28);
    local.push(lh, nameBuf, comp);
    const ch = Buffer.alloc(46);
    ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(20, 4); ch.writeUInt16LE(20, 6); ch.writeUInt16LE(0x0800, 8); ch.writeUInt16LE(8, 10);
    ch.writeUInt32LE(0, 12); ch.writeUInt32LE(crc, 16); ch.writeUInt32LE(comp.length, 20); ch.writeUInt32LE(data.length, 24);
    ch.writeUInt16LE(nameBuf.length, 28); ch.writeUInt32LE(offset, 42);
    central.push(ch, nameBuf);
    offset += 30 + nameBuf.length + comp.length;
  }
  const cd = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(Object.keys(files).length, 8); end.writeUInt16LE(Object.keys(files).length, 10);
  end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...local, cd, end]);
}

// ---------------------------------------------------------------------------
// HTML (same content) -> PDF via headless Edge/Chrome
// ---------------------------------------------------------------------------
const h = (s) => esc(s);
const a = (l) => `<a href="${h(l.url)}">${h(l.text)}</a>`;
function buildHtml() {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${h(R.name)} - Resume</title>
<style>
@page { size: A4; margin: 14mm 16mm; }
* { box-sizing: border-box; }
body { font-family: Calibri, "Segoe UI", Arial, sans-serif; font-size: 10.5pt; line-height: 1.32; color: #111; margin: 0; }
a { color: #${ACCENT}; text-decoration: none; }
h1 { font-size: 22pt; margin: 0; letter-spacing: .5px; }
.headline { color: #${ACCENT}; font-weight: 700; font-size: 12pt; margin: 2px 0 4px; }
.contacts { font-size: 10pt; color: #${MUTED}; }
h2 { font-size: 11.5pt; text-transform: uppercase; letter-spacing: .6px; color: #${ACCENT}; border-bottom: 1px solid #${ACCENT}; padding-bottom: 2px; margin: 12px 0 5px; break-after: avoid; }
p { margin: 0 0 3px; }
ul { margin: 1px 0 3px; padding-left: 15px; }
li { margin: 0 0 1px; }
li::marker { color: #${ACCENT}; }
.row { display: flex; justify-content: space-between; align-items: baseline; margin-top: 6px; break-after: avoid; }
.row b { font-size: 11pt; }
.muted { color: #${MUTED}; font-size: 10pt; }
.org { font-style: italic; color: #${MUTED}; font-size: 10pt; margin: 0 0 2px; break-after: avoid; }
.block { break-inside: avoid; }
</style></head><body>
<h1>${h(R.name.toUpperCase())}</h1>
<div class="headline">${h(R.headline)}</div>
<div class="contacts">${R.contacts.map(a).join("  |  ")}</div>

<h2>Professional Summary</h2>
<p>${h(R.summary)}</p>

<h2>Technical Skills</h2>
${R.skills.map(([k, v]) => `<p><b>${h(k)}:</b> ${h(v)}</p>`).join("")}

<h2>Professional Experience</h2>
${R.experience.map((e) => `<div class="block"><div class="row"><b>${h(e.role)}</b><span class="muted">${h(e.dates)}</span></div>
<div class="org">${h(e.org)}</div><ul>${e.bullets.map((t) => `<li>${h(t)}</li>`).join("")}</ul></div>`).join("")}

<h2>Featured Projects</h2>
${R.projects.map((p) => `<div class="block"><div class="row"><span><b>${h(p.title)}</b> <span class="muted">|  ${h(p.tag)}</span></span>${p.link ? `<span class="muted">${a(p.link)}</span>` : ""}</div>
<ul>${p.bullets.map((t) => `<li>${h(t)}</li>`).join("")}</ul><p class="muted"><b>Tech:</b> ${h(p.tech)}</p></div>`).join("")}

<h2>Open Source</h2>
<p><b>${h(R.openSourceIntro[0])}</b>${h(R.openSourceIntro[1])}</p>
<ul>${R.openSource.map(([k, v]) => `<li><b>${h(k)}:</b> ${h(v)}</li>`).join("")}</ul>
</body></html>`;
}

function findBrowser() {
  const pf = process.env["ProgramFiles"] || "C:\\Program Files";
  const pf86 = process.env["ProgramFiles(x86)"] || "C:\\Program Files (x86)";
  return [
    join(pf86, "Microsoft", "Edge", "Application", "msedge.exe"),
    join(pf, "Microsoft", "Edge", "Application", "msedge.exe"),
    join(pf, "Google", "Chrome", "Application", "chrome.exe"),
    join(pf86, "Google", "Chrome", "Application", "chrome.exe"),
  ].find(existsSync);
}

// ---------------------------------------------------------------------------
mkdirSync(outDir, { recursive: true });
writeFileSync(DOCX, buildDocx());
console.log("docx:", DOCX);

const htmlPath = join(tmpdir(), "resume-build.html");
writeFileSync(htmlPath, buildHtml(), "utf8");
if (process.argv.includes("--html")) writeFileSync(join(root, "resume-preview.html"), buildHtml(), "utf8");

const browser = findBrowser();
if (!browser) {
  console.warn("No Edge/Chrome found; skipped PDF. Open the DOCX and export to PDF manually.");
} else {
  const profile = join(tmpdir(), "resume-build-profile");
  execFileSync(browser, [
    "--headless=new", "--disable-gpu", "--no-pdf-header-footer", `--user-data-dir=${profile}`,
    `--print-to-pdf=${PDF}`, pathToFileURL(htmlPath).href,
  ], { stdio: "ignore", timeout: 60000 });
  rmSync(profile, { recursive: true, force: true });
  console.log("pdf: ", PDF);
}
