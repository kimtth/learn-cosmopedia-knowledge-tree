// Adds people/works for Mermaid charts: merges first-line -> QID mappings into
// sources/people.json, then fetches Wikidata metadata and a free Commons thumbnail
// (120 px, JPEG) for each referenced QID that has no people entry yet.
//
// node fetch-people.cjs [--map map.json] [--refresh] chart.md ...
//   map.json: { "lines": { "<first label line>": "Q123" }, "works": ["Q456"] }
const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const { parseChart } = require("./mermaid.cjs");

const ROOT = path.resolve(__dirname, "..", "..", "..", "..");
const PEOPLE = path.join(ROOT, "sources", "people.json");
const IMG = path.join(ROOT, "viewer", "img");
const ZIP = path.join(ROOT, "sources", "img.zip");
const UA = { headers: { "User-Agent": "learn-knowledge-tree/1.0 (https://github.com/kimtth/learn-knowledge-tree)" } };
// Same policy as credits.html: public domain, CC0, CC BY and CC BY-SA only.
const FREE = /^(public domain|cc0( 1\.0)?|cc by(-sa)? \d(\.\d)?)$/i;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function getJson(url) {
  for (let i = 0; ; i++) {
    const r = await fetch(url, UA);
    if (r.ok) return r.json();
    if (i === 3 || r.status < 429) throw new Error(`${r.status} ${url}`);
    await sleep(2000 * (i + 1));
  }
}
const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'", "#x27": "'", nbsp: " " };
// Commons metadata is HTML; records hold plain text because the viewer escapes it again.
const strip = (html) => (html || "").replace(/<[^>]*>/g, "").replace(/&(amp|lt|gt|quot|#39|#x27|nbsp);/g, (_, e) => ENTITIES[e])
  .replace(/\s+/g, " ").trim();

function formatYears(claims, prop) {
  const years = (claims[prop] || []).map((c) => c.mainsnak.datavalue?.value?.time).filter(Boolean)
    .map((t) => { const y = parseInt(t.slice(0, t.indexOf("-", 1)), 10); return y < 0 ? `BC ${-y}` : String(y); });
  return [...new Set(years)].join("/");
}

async function commonsImage(file) {
  const u = "https://commons.wikimedia.org/w/api.php?action=query&format=json&prop=imageinfo" +
    "&iiprop=url|extmetadata&iiurlwidth=120&titles=" + encodeURIComponent("File:" + file);
  const page = Object.values((await getJson(u)).query.pages)[0];
  const info = page.imageinfo?.[0];
  if (!info) return { rejected: "not on Commons" };
  const meta = info.extmetadata || {};
  const license = strip(meta.LicenseShortName?.value);
  if (!FREE.test(license)) return { rejected: license || "unknown license" };
  return {
    thumb: info.thumburl, file: page.title.replace(/^File:/, ""), file_page: decodeURI(info.descriptionurl),
    license, license_url: meta.LicenseUrl?.value || null, artist: strip(meta.Artist?.value) || null,
  };
}

async function leadImage(enwiki) {
  const u = "https://en.wikipedia.org/w/api.php?action=query&format=json&prop=pageimages&piprop=name&pilicense=free&titles=" +
    encodeURIComponent(enwiki);
  return Object.values((await getJson(u)).query.pages)[0]?.pageimage || null;
}

async function saveJpeg(url, qid) {
  const r = await fetch(url, UA);
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  const buf = Buffer.from(await r.arrayBuffer());
  const out = path.join(IMG, `${qid}.jpg`);
  fs.mkdirSync(IMG, { recursive: true });
  if (buf[0] === 0xff && buf[1] === 0xd8) return fs.writeFileSync(out, buf);
  if (process.platform !== "win32") throw new Error(`${qid}: thumbnail is not JPEG; convert ${url} to ${out}`);
  const src = out + ".src";
  fs.writeFileSync(src, buf);
  // Flatten transparency onto white, the viewer's card color.
  execFileSync("powershell", ["-NoProfile", "-Command",
    `Add-Type -A System.Drawing; $s=[Drawing.Image]::FromFile('${src}'); $b=New-Object Drawing.Bitmap $s.Width,$s.Height; ` +
    `$g=[Drawing.Graphics]::FromImage($b); $g.Clear([Drawing.Color]::White); $g.DrawImage($s,0,0,$s.Width,$s.Height); ` +
    `$b.Save('${out}',[Drawing.Imaging.ImageFormat]::Jpeg); $g.Dispose(); $b.Dispose(); $s.Dispose()`]);
  fs.unlinkSync(src);
}

function addToZip(qids) {
  if (!qids.length) return;
  if (process.platform === "win32") {
    execFileSync("powershell", ["-NoProfile", "-Command",
      `Add-Type -A System.IO.Compression.FileSystem; $z=[IO.Compression.ZipFile]::Open('${ZIP}','Update'); ` +
      `foreach($q in @(${qids.map((q) => `'${q}'`).join(",")})){ $n="img/$q.jpg"; $e=$z.GetEntry($n); if($e){$e.Delete()}; ` +
      `[void][IO.Compression.ZipFileExtensions]::CreateEntryFromFile($z,(Join-Path '${IMG}' "$q.jpg"),$n) }; $z.Dispose()`]);
  } else {
    execFileSync("zip", ["-q", ZIP, ...qids.map((q) => `img/${q}.jpg`)], { cwd: path.join(ROOT, "viewer") });
  }
}

async function fetchPerson(qid) {
  const u = `https://www.wikidata.org/w/api.php?action=wbgetentities&format=json&ids=${qid}` +
    "&props=labels|descriptions|claims|sitelinks&languages=en|ko|ja|zh-cn|zh-hans|zh&sitefilter=enwiki|kowiki|jawiki|zhwiki";
  const e = (await getJson(u)).entities[qid];
  if (!e || e.missing !== undefined) throw new Error(`unknown Wikidata item ${qid}`);
  const label = (...l) => l.map((x) => e.labels[x]?.value).find(Boolean) || null;
  const desc = (...l) => l.map((x) => e.descriptions[x]?.value).find(Boolean) || null;
  const site = (s) => e.sitelinks[s]?.title || null;
  const born = formatYears(e.claims, "P569"), died = formatYears(e.claims, "P570");
  const rec = { label: label("en") || site("enwiki") || qid, label_ko: label("ko"), desc: desc("en"),
    enwiki: site("enwiki"), kowiki: site("kowiki"), years: born || died ? `${born}–${died}` : "–" };
  let image = null, why = "no image on Wikidata or the Wikipedia article";
  const p18 = [...(e.claims.P18 || [])].sort((a, b) => (b.rank === "preferred") - (a.rank === "preferred"))[0];
  if (p18) {
    image = await commonsImage(p18.mainsnak.datavalue.value);
    if (image.rejected) { why = image.rejected; image = null; }
  }
  if (!image && rec.enwiki) {
    const lead = await leadImage(rec.enwiki);
    const alt = lead && await commonsImage(lead);
    if (alt && !alt.rejected) image = alt;
  }
  if (image) {
    await saveJpeg(image.thumb, qid);
    Object.assign(rec, { thumb: image.thumb, file_page: image.file_page, license: image.license,
      license_url: image.license_url, artist: image.artist, file: image.file, img: `img/${qid}.jpg` });
  }
  // label_zh/desc_zh/zhwiki feed the Simplified Chinese chart (nameZh, descZh, qZh); they are not copied to KT_PEOPLE.
  Object.assign(rec, { label_ja: label("ja"), jawiki: site("jawiki"),
    label_zh: label("zh-cn", "zh-hans", "zh"), desc_zh: desc("zh-cn", "zh-hans", "zh"), zhwiki: site("zhwiki") });
  return { rec, why: image ? null : why };
}

async function main() {
  const args = process.argv.slice(2);
  const mapAt = args.indexOf("--map");
  const map = mapAt >= 0 ? JSON.parse(fs.readFileSync(args[mapAt + 1], "utf8").replace(/^\uFEFF/, "")) : {};
  const charts = args.filter((a, i) => a.endsWith(".md") && (mapAt < 0 || i !== mapAt + 1));
  if (!charts.length) throw new Error("usage: fetch-people.cjs [--map map.json] [--refresh] chart.md ...");

  const text = fs.readFileSync(PEOPLE, "utf8");
  const data = JSON.parse(text);
  for (const [line, qid] of Object.entries(map.lines || {})) {
    if (!/^Q\d+$/.test(qid)) throw new Error(`bad QID for "${line}": ${qid}`);
    if (data.lines[line] && data.lines[line] !== qid) throw new Error(`"${line}" is already mapped to ${data.lines[line]}`);
    data.lines[line] = qid;
  }
  for (const qid of map.works || []) if (!data.works.includes(qid)) data.works.push(qid);
  for (const p of Object.values(data.people)) if (p.artist) p.artist = strip(p.artist);

  const wanted = new Set();
  for (const file of charts) {
    for (const node of parseChart(fs.readFileSync(file, "utf8")).nodes) {
      const qid = data.lines[node.label.split("\n")[0]];
      if (qid) wanted.add(qid);
    }
  }
  const added = [];
  for (const qid of wanted) {
    if (data.people[qid] && !args.includes("--refresh")) continue;
    const { rec, why } = await fetchPerson(qid);
    data.people[qid] = rec;
    if (rec.img) added.push(qid);
    console.log(`${qid} ${rec.label}: ${rec.img ? rec.license : `no free image (${why})`}`);
    await sleep(300);
  }
  const json = JSON.stringify(data, null, 1);
  fs.writeFileSync(PEOPLE, text.includes("\r\n") ? json.replace(/\n/g, "\r\n") : json);
  addToZip(added);
  console.log(`${wanted.size} referenced items; ${added.length} new thumbnails.`);
}

main().catch((e) => { console.error(`fetch-people failed: ${e.message}`); process.exitCode = 1; });
