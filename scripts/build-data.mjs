import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const RAW_PATH = path.join(ROOT, 'data', 'raw', 'hsk5-old-exclusive.json');
const OUT_PATH = path.join(ROOT, 'data', 'hsk5-vi.js');
const GROUP_SIZE = 25;

// Pass path to CVDICT.u8 as first CLI arg, or place it at data/raw/CVDICT.u8
const cvdictPath = process.argv[2] || path.join(ROOT, 'data', 'raw', 'CVDICT.u8');
if (!fs.existsSync(cvdictPath)) {
  console.error(`Missing CVDICT.u8 at: ${cvdictPath}`);
  process.exit(1);
}

const MANUAL_VI = {
  '系领带': 'thắt cà vạt; đeo cà vạt',
  '纪录': 'kỷ lục; biên bản; ghi chép (Đài Loan: không dùng như động từ)',
  '侵略': 'xâm lược; cuộc xâm lược',
  '省略': 'bỏ qua; lược bỏ; giản lược',
};

// Prefer the everyday HSK 5 reading when CC-CEDICT lists a rarer reading first.
const PREFERRED_PINYIN = {
  '正': 'zhèng',
  '重': 'zhòng',
  '便': 'biàn',
  '浅': 'qiǎn',
  '抢': 'qiǎng',
  '圈': 'quān',
  '提': 'tí',
  '干': 'gàn',
  '倒': 'dào',
  '臭': 'chòu',
};

const normPin = (p) => String(p || '').toLowerCase().replace(/\s+/g, '').replace(/u:/g, 'v').replace(/ü/g, 'v');
const normPinCase = (p) => String(p || '').replace(/\s+/g, '').replace(/u:/g, 'v').replace(/ü/g, 'v');
const fixPinyinDisplay = (p) => String(p || '').replace(/u:/g, 'ü');
const isLowerPin = (p) => /^[a-zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜü:\s]+$/.test(String(p || ''));
const isEnRedirect = (meanings) =>
  !meanings.length ||
  meanings.some((m) => /^(old )?variant of /i.test(m.trim())) ||
  meanings.every((m) => /^see |^abbr\. for |^surname /i.test(m.trim()));
const isViRedirect = (defs) =>
  /^biến thể của |^biến thể cũ của |^xem [^\s]+\|/i.test(defs.trim()) ||
  /^xem [A-Za-z\u4e00-\u9fff]+\[/.test(defs.trim());
const isProperNounPin = (pin) => /[A-Z]/.test(String(pin || ''));
const isSurnameOrPlaceVi = (defs) =>
  /^họ \[|^họ [A-Z]|^tạp chí /i.test(defs.trim());

const cleanVi = (defs) =>
  defs
    .split('/')
    .map((part) => part.trim())
    .filter((part) => part && !/^(LT|Lượng từ):/i.test(part))
    .map((part) => part.replace(/\s*\((LT|Lượng từ):[^)]*\)/gi, '').trim())
    .filter(Boolean)
    .join('; ');

const cleanEn = (meanings) =>
  meanings
    .map((m) => m.trim())
    .filter(Boolean)
    .join('; ');

// Parse CVDICT.u8 (CC BY-SA 4.0) into exact-case, case-insensitive, and simplified-only maps.
const byFullCase = new Map();
const byFull = new Map();
const bySimpPin = new Map();
const bySimp = new Map();
const cvRaw = fs.readFileSync(cvdictPath, 'utf8');
for (const line of cvRaw.split(/\r?\n/)) {
  if (!line || line.startsWith('#')) continue;
  const match = line.match(/^(\S+)\s+(\S+)\s+\[([^\]]+)\]\s+\/(.+)\/\s*$/);
  if (!match) continue;
  const [, trad, simp, pin, defs] = match;
  const np = normPin(pin);
  const npc = normPinCase(pin);
  const rec = { trad, simp, pin, defs };
  const push = (map, key) => {
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(rec);
  };
  push(byFullCase, `${simp}|${trad}|${npc}`);
  push(byFull, `${simp}|${trad}|${np}`);
  push(bySimpPin, `${simp}|${np}`);
  push(bySimp, simp);
}

const pickVi = (simp, form) => {
  if (MANUAL_VI[simp]) return MANUAL_VI[simp];
  const np = normPin(form.transcriptions.numeric);
  const npc = normPinCase(form.transcriptions.numeric);
  const exactCase = byFullCase.get(`${simp}|${form.traditional}|${npc}`) || [];
  const ci = [
    ...(byFull.get(`${simp}|${form.traditional}|${np}`) || []),
    ...(bySimpPin.get(`${simp}|${np}`) || []),
  ];
  const score = (c) =>
    (isViRedirect(c.defs) ? 10 : 0) +
    (isProperNounPin(c.pin) ? 4 : 0) +
    (isSurnameOrPlaceVi(c.defs) ? 3 : 0) +
    (!cleanVi(c.defs) ? 20 : 0);
  const sortPool = (arr) => [...arr].sort((a, b) => score(a) - score(b));
  const pool = exactCase.length ? sortPool(exactCase) : (ci.length ? sortPool(ci) : sortPool(bySimp.get(simp) || []));
  const best = pool.find((c) => !isViRedirect(c.defs) && !isProperNounPin(c.pin) && !isSurnameOrPlaceVi(c.defs) && cleanVi(c.defs))
    || pool.find((c) => !isViRedirect(c.defs) && cleanVi(c.defs))
    || pool[0];
  return best ? cleanVi(best.defs) : '';
};

const pickForms = (word) => {
  const usable = word.forms.filter((f) => isLowerPin(f.transcriptions.pinyin) && !isEnRedirect(f.meanings));
  const list = usable.length ? usable : (word.forms.filter((f) => !isEnRedirect(f.meanings)).length ? word.forms.filter((f) => !isEnRedirect(f.meanings)) : word.forms);
  const pref = PREFERRED_PINYIN[word.simplified];
  if (pref) {
    const idx = list.findIndex((f) => fixPinyinDisplay(f.transcriptions.pinyin) === pref);
    if (idx > 0) return [list[idx], ...list.slice(0, idx), ...list.slice(idx + 1)];
  }
  return list;
};

const rawWords = JSON.parse(fs.readFileSync(RAW_PATH, 'utf8'));

// Sort by corpus frequency ascending (lower = more common), breaking ties deterministically.
const sorted = [...rawWords].sort((a, b) => {
  const fa = typeof a.frequency === 'number' ? a.frequency : 1e9;
  const fb = typeof b.frequency === 'number' ? b.frequency : 1e9;
  return fa !== fb ? fa - fb : a.simplified.localeCompare(b.simplified, 'zh');
});

const items = sorted.map((w, idx) => {
  const chosenForms = pickForms(w);
  const primary = chosenForms[0];
  const vi = pickVi(w.simplified, primary);
  const en = cleanEn(primary.meanings);

  const primaryPin = fixPinyinDisplay(primary.transcriptions.pinyin);
  const seenReadings = new Set([primaryPin]);
  const alt = [];
  for (let i = 1; i < chosenForms.length; i++) {
    const f = chosenForms[i];
    const p = fixPinyinDisplay(f.transcriptions.pinyin);
    if (seenReadings.has(p)) continue;
    seenReadings.add(p);
    const altVi = pickVi(w.simplified, f) || cleanEn(f.meanings);
    if (altVi && !isViRedirect(altVi)) alt.push({ pinyin: p, vi: altVi });
  }

  const entry = {
    id: idx + 1,
    group: Math.floor(idx / GROUP_SIZE) + 1,
    simplified: w.simplified,
    traditional: primary.traditional,
    pinyin: primaryPin,
    vi,
    en,
    pos: w.pos || [],
    classifiers: primary.classifiers || [],
  };
  if (alt.length) entry.alt = alt;
  return entry;
});

const missingVi = items.filter((x) => !x.vi);
const redirectVi = items.filter((x) => isViRedirect(x.vi));
if (missingVi.length || redirectVi.length) {
  console.error('Data check failed:', { missingVi: missingVi.map((x) => x.simplified), redirectVi: redirectVi.map((x) => [x.simplified, x.vi]) });
  process.exit(1);
}

const header = `// Generated by scripts/build-data.mjs — do not edit by hand.\n// Sources: drkameleon/complete-hsk-vocabulary (MIT) + ph0ngp/CVDICT (CC BY-SA 4.0).\n`;
const payload = {
  meta: {
    name: 'HSK 2.0 Level 5 (từ mới)',
    total: items.length,
    groupSize: GROUP_SIZE,
    groupCount: Math.ceil(items.length / GROUP_SIZE),
    sources: [
      { name: 'drkameleon/complete-hsk-vocabulary', license: 'MIT', url: 'https://github.com/drkameleon/complete-hsk-vocabulary' },
      { name: 'ph0ngp/CVDICT', license: 'CC BY-SA 4.0', url: 'https://github.com/ph0ngp/CVDICT' },
    ],
  },
  words: items,
};

fs.writeFileSync(OUT_PATH, `${header}window.HSK5_DATA = ${JSON.stringify(payload)};\n`, 'utf8');
console.log(`Wrote ${items.length} words (${payload.meta.groupCount} groups) to ${path.relative(ROOT, OUT_PATH)} (${(fs.statSync(OUT_PATH).size / 1024).toFixed(1)} KB)`);
