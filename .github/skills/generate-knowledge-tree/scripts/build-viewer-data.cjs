// Builds viewer data from Mermaid chart sources, in the format of the existing charts:
// viewer/data/consolidated_<locale>_<English name>.js (fixed ELK layout), entries in
// viewer/data/_index.js or _index_zh_CN.js, KT_PEOPLE records, and credits.html rows.
//
// node build-viewer-data.cjs sources/consolidated/<locale>/<name>.md ...
// Locales: en-US, ko-KR, ja-JP, zh-CN. Non-English charts are matched to the English
// chart with the same "%% source:" line and must reuse its node IDs.
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const ELK = require("../../../../viewer/lib/elk.bundled.js");
const { parseChart } = require("./mermaid.cjs");

const ROOT = path.resolve(__dirname, "..", "..", "..", "..");
const DATA = path.join(ROOT, "viewer", "data");
const LANGS = { "en-US": "en", "ko-KR": "ko", "ja-JP": "ja", "zh-CN": "zh-CN" };
const PERSON_FIELDS = ["label", "label_ko", "desc", "enwiki", "kowiki", "years", "thumb", "file_page",
  "license", "license_url", "artist", "file", "img", "label_ja", "jawiki"];
const GROUP_GAP = 120;

const firstLine = (label) => label.split("\n")[0];
const plain = (s) => s.replace(/\s*[(（][^()（）]*[)）]\s*$/, "").trim();
const groupQuery = (label) => plain(label.split(/[:：]/)[0]);

// Approximate rendered width at the viewer's 13 px font, erring wide so labels do not overflow.
function textWidth(s) {
  let w = 0;
  for (const ch of s) {
    const c = ch.codePointAt(0);
    if (/[\u1100-\u11ff\u3000-\u9fff\uac00-\ud7af\uf900-\ufaff\uff00-\uffef]/.test(ch)) w += 13.5;
    else if (/[iIl.,:;'’|!()\[\] ·]/.test(ch)) w += 4.2;
    else if (/[A-Z0-9mwMW–—]/.test(ch)) w += 9;
    else w += c > 0x24f ? 9 : 7.3;
  }
  return w;
}
// Line count after wrapping; zh-CN wraps anywhere, other languages at spaces (as in the viewer).
function wrap(label, max, anywhere) {
  let lines = 0, widest = 0;
  for (const line of label.split("\n")) {
    const tokens = anywhere ? [...line] : line.split(" ");
    let cur = 0;
    lines++;
    for (const t of tokens) {
      const tw = textWidth(t), sp = anywhere || cur === 0 ? 0 : textWidth(" ");
      if (cur > 0 && cur + sp + tw > max) { lines++; cur = tw; } else cur += sp + tw;
      widest = Math.max(widest, cur);
    }
  }
  return { lines, widest };
}
function size(label, hasImage, anywhere) {
  if (hasImage) {
    const { lines, widest } = wrap(label, 184, anywhere);
    return { w: Math.max(270, Math.ceil(widest) + 86), h: Math.max(92, 18 + 17 * lines) };
  }
  const natural = wrap(label, 302, anywhere);
  const w = Math.min(320, Math.max(120, Math.ceil(natural.widest) + 18));
  const { lines, widest } = wrap(label, w - 18, anywhere);
  return { w: Math.max(w, Math.ceil(widest) + 18), h: 18 + 17 * lines };
}

function jpegSize(file) {
  const b = fs.readFileSync(file);
  for (let i = 2; i < b.length;) {
    if (b[i] !== 0xff) { i++; continue; }
    const m = b[i + 1], len = b.readUInt16BE(i + 2);
    if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return { w: b.readUInt16BE(i + 7), h: b.readUInt16BE(i + 5) };
    i += 2 + len;
  }
  throw new Error(`cannot read JPEG size: ${file}`);
}
function imageBox(rec) {
  const file = path.join(ROOT, "viewer", rec.img);
  if (!fs.existsSync(file)) throw new Error(`${file} is missing; extract sources/img.zip into viewer/ or run fetch-people.cjs`);
  const { w, h } = jpegSize(file);
  const s = Math.min(64 / w, 80 / h);
  return { iw: Math.round(w * s), ih: Math.round(h * s) };
}

function readChart(file) {
  const locale = path.basename(path.dirname(file));
  if (!LANGS[locale]) throw new Error(`${file}: unsupported locale folder ${locale}`);
  const chart = parseChart(fs.readFileSync(file, "utf8"));
  const source = chart.comments.find((c) => c.startsWith("source:"));
  if (!chart.title || !source) throw new Error(`${file}: needs a title and a "%% source:" comment`);
  if (!chart.groups.length) throw new Error(`${file}: needs at least one subgraph`);
  for (const n of chart.nodes) if (!n.group) throw new Error(`${file}: node ${n.id} is outside a subgraph`);
  return { ...chart, file, locale, lang: LANGS[locale], name: path.basename(file, ".md"), source };
}

function englishFor(chart) {
  if (chart.locale === "en-US") return chart;
  const dir = path.join(ROOT, "sources", "consolidated", "en-US");
  for (const f of fs.readdirSync(dir)) {
    const text = fs.readFileSync(path.join(dir, f), "utf8");
    if (text.includes(`%% ${chart.source}\n`) || text.includes(`%% ${chart.source}\r\n`)) {
      const en = readChart(path.join(dir, f));
      const ids = new Set(en.nodes.map((n) => n.id));
      const missing = chart.nodes.filter((n) => !ids.has(n.id)).map((n) => n.id);
      if (missing.length) throw new Error(`${chart.file}: node IDs not in the English chart: ${missing.join(", ")}`);
      return en;
    }
  }
  throw new Error(`${chart.file}: no English chart with the same "%% ${chart.source}" line`);
}

async function layout(chart, elements) {
  const elk = new ELK();
  const byId = new Map(elements.filter((e) => e.data.kind !== "group" && !e.data.source).map((e) => [e.data.id, e]));
  let top = 0;
  for (const g of chart.groups) {
    const members = chart.nodes.filter((n) => n.group === g.id).map((n) => byId.get("n_" + n.id));
    const inside = new Set(members.map((m) => m.data.id));
    const edges = elements.filter((e) => e.data.source && inside.has(e.data.source) && inside.has(e.data.target));
    const graph = await elk.layout({
      id: g.id,
      layoutOptions: {
        "elk.algorithm": "layered", "elk.direction": "DOWN", "elk.edgeRouting": "ORTHOGONAL",
        "elk.layered.spacing.nodeNodeBetweenLayers": "36", "elk.spacing.nodeNode": "16",
        "elk.layered.spacing.edgeNodeBetweenLayers": "14", "elk.padding": "[top=0,left=0,bottom=0,right=0]",
        "elk.layered.nodePlacement.strategy": "BRANDES_KOEPF",
      },
      children: members.map((m) => ({ id: m.data.id, width: m.data.w, height: m.data.h })),
      edges: edges.map((e) => ({ id: e.data.id, sources: [e.data.source], targets: [e.data.target] })),
    });
    for (const c of graph.children) byId.get(c.id).position = { x: c.x + c.width / 2, y: top + c.y + c.height / 2 };
    const sections = new Map(graph.edges.map((e) => [e.id, e.sections && e.sections[0]]));
    for (const e of edges) {
      const s = sections.get(e.data.id);
      if (!s) continue;
      e.data.route = [s.startPoint, ...(s.bendPoints || []), s.endPoint].map((p) => [Math.round(p.x), Math.round(p.y + top)]);
    }
    top += graph.height + GROUP_GAP;
  }
}

async function build(file, people) {
  const chart = readChart(file);
  const en = englishFor(chart);
  const enNodes = new Map(en.nodes.map((n) => [n.id, n]));
  const enGroups = new Map(en.groups.map((g) => [g.id, g]));
  const zh = chart.lang === "zh-CN";
  const elements = [];
  for (const g of chart.groups) {
    const q = groupQuery((enGroups.get(g.id) || g).label);
    elements.push({ data: { id: `g_${g.id}`, label: g.label, kind: "group", q, ...(zh ? { qZh: groupQuery(g.label) } : {}) } });
  }
  const used = new Set();
  let images = 0;
  for (const n of chart.nodes) {
    const enNode = enNodes.get(n.id) || n;
    const pid = people.lines[firstLine(n.label)] || people.lines[firstLine(enNode.label)] || null;
    const rec = pid && people.people[pid];
    const hasImage = Boolean(rec && rec.img);
    const kind = hasImage ? (people.works.includes(pid) ? "work" : "person") : "text";
    const data = { id: `n_${n.id}`, parent: `g_${n.group}`, label: n.label, kind, pid: rec ? pid : null, ...size(n.label, hasImage, zh) };
    if (hasImage) { Object.assign(data, { img: rec.img }, imageBox(rec)); used.add(pid); images++; }
    data.q = plain(firstLine(enNode.label));
    if (zh) {
      const qZh = plain(firstLine(n.label));
      if (rec) Object.assign(data, { nameZh: rec.label_zh || qZh, descZh: rec.desc_zh || undefined, qZh: rec.zhwiki || rec.label_zh || qZh });
      else data.qZh = qZh;
    }
    elements.push({ data });
  }
  chart.edges.forEach((e, i) => elements.push({ data: {
    id: `e${i}`, source: `n_${e.source}`, target: `n_${e.target}`, label: e.label,
    dotted: e.dotted, thick: e.thick, arrow: e.arrow, both: e.both,
  } }));
  for (const e of elements) if (e.data.source && !e.data.source.startsWith("n_")) throw new Error("edges must join nodes");
  await layout(chart, elements);

  const slug = `consolidated_${chart.locale.replace("-", "_")}_${(zh ? en.name : chart.name).replace(/ /g, "_")}`;
  const data = { title: chart.title, lang: chart.lang, kind: "consolidated",
    file: `archive/mermaid/sources/consolidated/${chart.locale}/${chart.name}.md`,
    comments: chart.comments, elements, layout: "preset" };
  fs.writeFileSync(path.join(DATA, `${slug}.js`),
    `window.KT_DATA=window.KT_DATA||{};window.KT_DATA[${JSON.stringify(slug)}]=${JSON.stringify(data)};\n`);
  const entry = { slug, title: chart.title, name: chart.name, lang: chart.lang, kind: "consolidated",
    images, key: `consolidated:${chart.source}`, hidden: false };
  return { entry, used, zh };
}

function upsert(list, entry) {
  const i = list.findIndex((d) => d.slug === entry.slug);
  if (i >= 0) list[i] = entry;
  else {
    // Existing indexes are ordered case-insensitively by slug.
    const key = entry.slug.toLowerCase();
    const at = list.findIndex((d) => d.slug.toLowerCase() > key);
    list.splice(at < 0 ? list.length : at, 0, entry);
  }
}

function updateIndexes(results, people) {
  const mainFile = path.join(DATA, "_index.js"), zhFile = path.join(DATA, "_index_zh_CN.js");
  const mainText = fs.readFileSync(mainFile, "utf8");
  const eol = mainText.includes("\r\n") ? "\r\n" : "\n";
  const ctx = { window: {} };
  vm.runInNewContext(mainText, ctx);
  const index = ctx.window.KT_INDEX, kt = ctx.window.KT_PEOPLE;
  const zhCtx = { window: { KT_INDEX: [] } };
  vm.runInNewContext(fs.readFileSync(zhFile, "utf8"), zhCtx);
  const zhIndex = zhCtx.window.KT_INDEX;
  const added = [];
  for (const r of results) {
    upsert(r.zh ? zhIndex : index, r.entry);
    for (const q of r.used) {
      if (kt[q]) continue;
      kt[q] = Object.fromEntries(PERSON_FIELDS.map((f) => [f, people.people[q][f] ?? null]));
      added.push(q);
    }
  }
  for (const [q, p] of Object.entries(kt)) if (p.artist) p.artist = people.people[q]?.artist || p.artist;
  fs.writeFileSync(mainFile, `window.KT_INDEX=${JSON.stringify(index)};${eol}window.KT_PEOPLE=${JSON.stringify(kt)};${eol}`);
  fs.writeFileSync(zhFile, `window.KT_INDEX.push(...${JSON.stringify(zhIndex)});\n`);
  return { kt, added };
}

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
function updateCredits(kt) {
  const file = path.join(ROOT, "viewer", "credits.html");
  const text = fs.readFileSync(file, "utf8");
  const eol = text.includes("\r\n") ? "\r\n" : "\n";
  const start = text.indexOf("<tr><td>"), end = text.lastIndexOf("</table>");
  // Older rows escaped author names that already held "&amp;".
  const rows = text.slice(start, end).split(/\r?\n/).filter(Boolean).map((r) => r.replace(/&amp;amp;/g, "&amp;"));
  const have = new Set(rows.map((r) => (r.match(/wikidata\.org\/wiki\/(Q\d+)/) || [])[1]));
  for (const [q, p] of Object.entries(kt)) {
    if (!p.img || have.has(q)) continue;
    const license = p.license_url ? `<a href="${esc(p.license_url)}">${esc(p.license)}</a>` : esc(p.license);
    rows.push(`<tr><td><img src="${esc(p.img)}" alt="" width="40"></td><td><a href="https://www.wikidata.org/wiki/${q}">${esc(p.label)}</a></td>` +
      `<td><a href="${esc(p.file_page)}">${esc(p.file)}</a></td><td>${esc(p.artist || "—")}</td><td>${license}</td></tr>`);
  }
  const label = (r) => r.replace(/^.*?wikidata\.org\/wiki\/Q\d+">([^<]*)<.*$/, "$1");
  rows.sort((a, b) => (label(a) < label(b) ? -1 : label(a) > label(b) ? 1 : 0));
  const head = text.slice(0, start).replace(/\d+ images\./, `${rows.length} images.`);
  fs.writeFileSync(file, head + rows.join(eol) + text.slice(end));
}

async function main() {
  const files = process.argv.slice(2);
  if (!files.length) throw new Error("usage: build-viewer-data.cjs sources/consolidated/<locale>/<name>.md ...");
  const people = JSON.parse(fs.readFileSync(path.join(ROOT, "sources", "people.json"), "utf8"));
  const results = [];
  for (const f of files) results.push(await build(path.resolve(f), people));
  const { kt, added } = updateIndexes(results, people);
  updateCredits(kt);
  for (const r of results) console.log(`${r.entry.slug}: ${r.entry.images} images`);
  console.log(`${added.length} people added to KT_PEOPLE and credits.`);
}

if (require.main === module) main().catch((e) => { console.error(`build-viewer-data failed: ${e.message}`); process.exitCode = 1; });
module.exports = { size, wrap };
