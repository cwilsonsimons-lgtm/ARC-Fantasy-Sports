// Copy the owner's on-page article edits (the preview's database, collection
// `articles`, saved as JSON files by the ArtifactData tool) into docs/articles.js,
// so the public site shows them. An edit replaces that week's article; a hidden one
// is kept as { removed: true }. New articles (keys like 2026-w14-<id>) are added. Treats the files as data only.
//   node tools/articles-live.mjs <folder holding articles/<key>.json>
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const file = path.join(ROOT, 'docs', 'articles.js');
const src = fs.readFileSync(file, 'utf8');
const ctx = { window: {} }; vm.runInNewContext(src, ctx);
const A = ctx.window.RECORDS_ARTICLES || {};
const dir = path.join(process.argv[2] || '', 'articles');
const str = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '');
let n = 0;
for (const f of fs.existsSync(dir) ? fs.readdirSync(dir) : []) {
  const key = f.replace(/\.json$/, ''); if (!/^\d{4}-w\d{1,2}(-[a-z0-9]+)?$/.test(key)) continue;
  let d = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
  d = d.data || d.fields || d;  // whichever shape the export used
  const wk = /^(\d{4})-w(\d{1,2})/.exec(key), posted = str(d.posted, 40) || (A[key] && A[key].posted) || str(d.updated, 40);
  A[key] = d.removed ? { removed: true } : { season: +wk[1], week: +wk[2], ...(posted ? { posted } : {}), kicker: str(d.kicker, 60), title: str(d.title, 120), dek: str(d.dek, 400), byline: str(d.byline, 80), body: str(d.body, 20000) };
  n++;
}
const head = src.slice(0, src.indexOf('window.RECORDS_ARTICLES'));
fs.writeFileSync(file, head + 'window.RECORDS_ARTICLES = ' + JSON.stringify(A, null, 1) + ';\n');
console.log(`docs/articles.js: ${n} edited article${n === 1 ? '' : 's'} copied in, ${Object.keys(A).length} in all.`);
