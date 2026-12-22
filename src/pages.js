// Statické stránky pro vyhledávače a čtenáře bez JavaScriptu.
//
// Po každém stažení vytvoří z dat v docs/data:
//   docs/archiv/YYYY-MM-DD.html  titulky, které se ten den dostaly na první místa
//   docs/archiv/index.html       přehled všech dní
//   docs/sitemap.xml             mapa webu se všemi stránkami
// a do docs/index.html (mezi značky <!-- static:start/end -->) vloží aktuální
// hlavní titulky, které JavaScript po načtení nahradí časovou osou.
//
// Spuštění: node src/pages.js

import { readFile, writeFile, mkdir, readdir } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("../docs/", import.meta.url));
const DATA = join(ROOT, "data");
const SITE_URL = "https://novinarna.cz";
const TOP = 3; // kolik prvních míst titulní strany archiv sleduje
const CSS_V = "style.css?v=17";

/** Barva textu na podkladu v barvě média: na světlých barvách (např. žlutá) tmavá, jinak bílá. */
function inkFor(hex) {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [n >> 16, (n >> 8) & 255, n & 255].map((v) => {
    v /= 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.4 ? "#1b1b1b" : "#fff";
}
const siteStyle = (s) => `--site:${s.color};--site-ink:${inkFor(s.color)}`;

const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const fmtTime = new Intl.DateTimeFormat("cs-CZ", { timeZone: "Europe/Prague", hour: "2-digit", minute: "2-digit" });
const fmtLong = (date) =>
  new Intl.DateTimeFormat("cs-CZ", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long", year: "numeric" })
    .format(new Date(`${date}T12:00:00Z`));
const fmtShort = (date) => {
  const [y, m, d] = date.split("-").map(Number);
  return `${d}. ${m}. ${y}`;
};

async function readJson(path, fallback = null) {
  try {
    return JSON.parse(await readFile(path, "utf8"));
  } catch {
    return fallback;
  }
}

/** Zapíše soubor jen tehdy, když se obsah změnil (méně zbytečných commitů). */
async function writeIfChanged(path, content) {
  const old = await readFile(path, "utf8").catch(() => null);
  if (old === content) return false;
  await writeFile(path, content);
  return true;
}

/**
 * Články, které se během dne dostaly mezi prvních `top` míst, v pořadí,
 * v jakém se tam poprvé objevily. Pro každý: od kdy do kdy tam byl a nejlepší pořadí.
 */
export function topArticles(day, top = TOP) {
  if (!day?.snapshots?.length) return [];
  const seen = new Map();
  day.snapshots.forEach((snap, si) => {
    const next = day.snapshots[si + 1]?.time ?? snap.time + 3600000;
    snap.top.slice(0, top).forEach((idx, rank) => {
      const rec = seen.get(idx) ?? { idx, from: snap.time, to: next, best: rank };
      rec.to = next;
      rec.best = Math.min(rec.best, rank);
      seen.set(idx, rec);
    });
  });
  return [...seen.values()]
    .sort((a, b) => a.from - b.from)
    .map((r) => ({ ...r, article: day.articles[r.idx] }))
    .filter((r) => r.article);
}

function layout({ title, description, canonical, body, jsonLd, extraHead = "" }) {
  return `<!doctype html>
<html lang="cs">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}">
  <link rel="canonical" href="${canonical}">
  <meta name="author" content="Jan Kubita">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="Novinárna">
  <meta property="og:locale" content="cs_CZ">
  <meta property="og:url" content="${canonical}">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(description)}">
  <meta property="og:image" content="${SITE_URL}/og-image.png">
  <meta name="twitter:card" content="summary_large_image">
  <link rel="icon" href="/favicon.ico?v=2" sizes="any">
  <link rel="icon" type="image/png" sizes="32x32" href="/favicon-32.png?v=2">
  <link rel="apple-touch-icon" href="/apple-touch-icon.png?v=2">
  <link rel="stylesheet" href="/${CSS_V}">${extraHead}
  <script type="application/ld+json">${JSON.stringify(jsonLd)}</script>
</head>
<body class="page">
  <header class="top">
    <div class="brand">
      <p class="logo"><a href="/">Novinárna</a></p>
      <p class="tagline">Digitální trafika. Hlavní zprávy českých zpravodajských médií za celý den.</p>
    </div>
  </header>
${body}
  <footer class="foot page-foot">
    <a href="/o-webu.html">Novinárna</a> – titulní strany předních českých zpravodajských webů. Titulky © jednotliví vydavatelé.
  </footer>
</body>
</html>
`;
}

const breadcrumb = (items) => ({
  "@type": "BreadcrumbList",
  itemListElement: items.map(([name, url], i) => ({ "@type": "ListItem", position: i + 1, name, item: url })),
});

function dayPage(date, sites, days, prev, next) {
  const url = `${SITE_URL}/archiv/${date}.html`;
  const sections = [];
  const firstHeadlines = [];
  for (const site of sites) {
    // Nejnovější nahoře, stejně jako na časové ose hlavní stránky.
    const items = topArticles(days[site.id]).reverse();
    if (!items.length) continue;
    const rss = days[site.id].snapshots.some((s) => s.source === "rss");
    if (items[0]) firstHeadlines.push(items[0].article.headline);
    sections.push(`    <section class="arch-site" style="${siteStyle(site)}">
      <h2>${esc(site.name)}</h2>${rss ? `\n      <p class="arch-note">Nejnovější zprávy z RSS kanálu, řazené podle času vydání.</p>` : ""}
      <ol class="arch-list">
${items
  .map(
    (r) => `        <li><time>${fmtTime.format(r.from)}–${fmtTime.format(r.to)}</time> <a href="${esc(r.article.link)}">${esc(r.article.headline)}</a>${!rss && r.best === 0 ? ' <span class="arch-top">hlavní zpráva</span>' : ""}</li>`,
  )
  .join("\n")}
      </ol>
    </section>`);
  }
  const title = `Titulní strany ${fmtShort(date)} – co bylo hlavní zprávou | Novinárna`;
  const description = `Hlavní zprávy českých zpravodajských webů ${fmtLong(date)}: ${firstHeadlines.slice(0, 2).join(" · ")}`.slice(0, 300);
  const nav = `    <nav class="arch-nav">${prev ? `<a href="${prev}.html" rel="prev">← ${fmtShort(prev)}</a>` : "<span></span>"}<a href="/archiv/">Všechny dny</a>${next ? `<a href="${next}.html" rel="next">${fmtShort(next)} →</a>` : "<span></span>"}</nav>`;
  const body = `  <main class="article archive">
    <p class="crumbs"><a href="/">Novinárna</a> › <a href="/archiv/">Archiv</a> › ${fmtShort(date)}</p>
    <h1>Titulní strany ${fmtLong(date)}</h1>
    <p class="lead">Titulky, které se ${fmtShort(date)} dostaly na první ${TOP} místa titulních stran českých zpravodajských webů, s časem, kdy tam byly, od nejnovějších. <a href="/#${date}">Zobrazit na časové ose</a>.</p>
${nav}
${sections.join("\n")}
${nav}
  </main>`;
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "CollectionPage", name: title, url, inLanguage: "cs", datePublished: date, isPartOf: { "@type": "WebSite", name: "Novinárna", url: `${SITE_URL}/` } },
      breadcrumb([["Novinárna", `${SITE_URL}/`], ["Archiv", `${SITE_URL}/archiv/`], [fmtShort(date), url]]),
    ],
  };
  return layout({ title, description, canonical: url, body, jsonLd });
}

function archiveIndex(dates) {
  const url = `${SITE_URL}/archiv/`;
  const byMonth = new Map();
  for (const d of [...dates].reverse()) {
    const key = d.slice(0, 7);
    if (!byMonth.has(key)) byMonth.set(key, []);
    byMonth.get(key).push(d);
  }
  const fmtMonth = (key) =>
    new Intl.DateTimeFormat("cs-CZ", { timeZone: "UTC", month: "long", year: "numeric" }).format(new Date(`${key}-15T12:00:00Z`));
  const body = `  <main class="article archive">
    <p class="crumbs"><a href="/">Novinárna</a> › Archiv</p>
    <h1>Archiv titulních stran</h1>
    <p class="lead">Co bylo hlavní zprávou na titulních stranách českých zpravodajských webů den po dni.</p>
${[...byMonth]
  .map(
    ([key, ds]) => `    <h2>${esc(fmtMonth(key))}</h2>
    <ul class="arch-days">
${ds.map((d) => `      <li><a href="${d}.html">${esc(fmtLong(d))}</a></li>`).join("\n")}
    </ul>`,
  )
  .join("\n")}
  </main>`;
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "CollectionPage", name: "Archiv titulních stran – Novinárna", url, inLanguage: "cs" },
      breadcrumb([["Novinárna", `${SITE_URL}/`], ["Archiv", url]]),
    ],
  };
  return layout({
    title: "Archiv titulních stran českých zpravodajských webů | Novinárna",
    description: "Co bylo den po dni hlavní zprávou na titulních stranách iDNES.cz, Novinek, Hospodářských novin, Seznam Zpráv, Deníku N, Aktuálně.cz, E15, Blesku, ČT24 a iROZHLAS.",
    canonical: url,
    body,
    jsonLd,
  });
}

/** Statický přehled aktuálních hlavních zpráv na úvodní stránce (než se načte JavaScript). */
function homeStatic(date, sites, days) {
  const rows = [];
  for (const site of sites) {
    const day = days[site.id];
    const snap = day?.snapshots?.at(-1);
    if (!snap) continue;
    const items = snap.top.slice(0, TOP).map((i) => day.articles[i]).filter(Boolean);
    rows.push(`      <section class="arch-site" style="${siteStyle(site)}">
        <h2>${esc(site.name)}</h2>
        <ol class="arch-list">
${items.map((a) => `          <li><a href="${esc(a.link)}">${esc(a.headline)}</a></li>`).join("\n")}
        </ol>
      </section>`);
  }
  return `<!-- static:start -->
    <div class="static-home archive">
      <h2 class="static-title">Právě na titulních stranách</h2>
${rows.join("\n")}
      <p><a href="/archiv/${date}.html">Všechny dnešní hlavní zprávy</a> · <a href="/archiv/">Archiv po dnech</a></p>
    </div>
    <!-- static:end -->`;
}

function sitemap(dates, today) {
  const urls = [
    [`${SITE_URL}/`, "hourly", "1.0", today],
    [`${SITE_URL}/archiv/`, "daily", "0.6", today],
    ...dates.map((d) => [`${SITE_URL}/archiv/${d}.html`, d === today ? "hourly" : "monthly", d === today ? "0.8" : "0.5", d]),
    [`${SITE_URL}/o-webu.html`, "yearly", "0.2", null],
  ];
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls
  .map(
    ([loc, freq, prio, mod]) =>
      `  <url>\n    <loc>${loc}</loc>${mod ? `\n    <lastmod>${mod}</lastmod>` : ""}\n    <changefreq>${freq}</changefreq>\n    <priority>${prio}</priority>\n  </url>`,
  )
  .join("\n")}
</urlset>
`;
}

/** Vloží statický přehled mezi značky v úvodní stránce. */
export function replaceStatic(home, block) {
  // Náhrada je funkce, ne řetězec: v řetězci mají znaky $&, $` a $' zvláštní význam
  // a titulek, který je obsahuje, by stránku rozbil.
  return home.replace(/<!-- static:start -->[\s\S]*?<!-- static:end -->/, () => block);
}

export async function buildPages() {
  const index = await readJson(join(DATA, "index.json"));
  if (!index) throw new Error("chybí docs/data/index.json");
  const sites = index.sites;
  const dates = (await readdir(DATA, { withFileTypes: true }))
    .filter((e) => e.isDirectory() && /^\d{4}-\d{2}-\d{2}$/.test(e.name))
    .map((e) => e.name)
    .sort();
  const today = dates.at(-1);
  await mkdir(join(ROOT, "archiv"), { recursive: true });

  let changed = 0;
  let todayDays = {};
  for (const [i, date] of dates.entries()) {
    const days = {};
    for (const s of sites) days[s.id] = await readJson(join(DATA, date, `${s.id}.json`));
    if (date === today) todayDays = days;
    if (await writeIfChanged(join(ROOT, "archiv", `${date}.html`), dayPage(date, sites, days, dates[i - 1], dates[i + 1]))) changed++;
  }
  if (await writeIfChanged(join(ROOT, "archiv", "index.html"), archiveIndex(dates))) changed++;
  if (await writeIfChanged(join(ROOT, "sitemap.xml"), sitemap(dates, today))) changed++;

  const homePath = join(ROOT, "index.html");
  const home = await readFile(homePath, "utf8");
  const updated = replaceStatic(home, homeStatic(today, sites, todayDays));
  if (updated === home && !home.includes("<!-- static:start -->")) throw new Error("index.html: chybí značky <!-- static:start/end -->");
  if (await writeIfChanged(homePath, updated)) changed++;

  console.log(`Statické stránky: ${dates.length} dní, změněno souborů: ${changed}`);
}

if (import.meta.url === `file://${process.argv[1]}`) await buildPages();
