import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(import.meta.dirname, '..');
const CORE = require(path.join(ROOT, 'app.js'));

const loadDataset = () => {
  const ctx = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'data', 'hsk5-vi.js'), 'utf8'), ctx);
  return ctx.window.HSK5_DATA;
};

const makeStorage = (initial) => {
  const map = new Map(initial ? Object.entries(initial) : []);
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    dump: () => Object.fromEntries(map.entries()),
  };
};

test('dataset has all 1,298 HSK 2.0 Level 5 words grouped by 25 cleanly', () => {
  const { meta, words } = loadDataset();
  assert.equal(meta.total, 1298);
  assert.equal(words.length, 1298);
  assert.equal(meta.groupSize, 25);
  assert.equal(meta.groupCount, 52);

  const ids = new Set();
  for (const w of words) {
    assert.ok(!ids.has(w.id), `duplicate id ${w.id}`);
    ids.add(w.id);
    assert.ok(w.simplified && w.pinyin && w.vi, `missing field on id ${w.id}`);
    assert.ok(!/LT:/i.test(w.vi), `residual LT: tag on ${w.simplified}`);
    assert.ok(!/Lượng từ:/i.test(w.vi), `residual Lượng từ: tag on ${w.simplified}`);
    assert.ok(!/^biến thể của |^họ \[|^tạp chí /i.test(w.vi), `bad redirect/noun on ${w.simplified}: ${w.vi}`);
    assert.ok(!/u:/.test(w.pinyin), `unnormalized u: in pinyin on ${w.simplified}: ${w.pinyin}`);
    assert.ok(w.group >= 1 && w.group <= 52);
  }

  const g1 = words.filter((w) => w.group === 1);
  const g52 = words.filter((w) => w.group === 52);
  assert.equal(g1.length, 25);
  assert.equal(g52.length, 23);

  const bySimp = new Map(words.map((w) => [w.simplified, w]));
  assert.match(bySimp.get('时代').vi, /thời đại/);
  assert.match(bySimp.get('资源').vi, /tài nguyên/);
  assert.match(bySimp.get('延长').vi, /kéo dài/);
  assert.match(bySimp.get('系领带').vi, /cà vạt/);
  assert.match(bySimp.get('纪录').vi, /kỷ lục/);
  assert.equal(bySimp.get('侵略').pinyin, 'qīn lüè');
});

test('filterWords handles group, review, Hanzi, toneless pinyin, and Vietnamese diacritics', () => {
  const { words } = loadDataset();
  const progress = { [words[0].id]: 'review', [words[1].id]: 'mastered' };

  assert.equal(CORE.filterWords(words, 'group:1', progress, '').length, 25);
  assert.equal(CORE.filterWords(words, 'review', progress, '').length, 1);
  assert.equal(CORE.filterWords(words, 'all', progress, '').length, 1298);

  // Search searches the full dataset regardless of selected lesson.
  assert.ok(CORE.filterWords(words, 'group:1', progress, '安慰').some((w) => w.simplified === '安慰'));
  assert.equal(CORE.filterWords(words, 'group:1', progress, 'anwei')[0].simplified, '安慰');
  assert.ok(CORE.filterWords(words, 'group:1', progress, 'an ui').some((w) => w.simplified === '安慰'));
  assert.ok(CORE.filterWords(words, 'group:1', progress, 'tài nguyên').some((w) => w.simplified === '资源'));
  assert.ok(CORE.filterWords(words, 'group:1', progress, 'tai nguyen').some((w) => w.simplified === '资源'));
  assert.equal(CORE.filterWords(words, 'group:1', progress, 'khong-ton-tai-xyz').length, 0);
});

test('buildQuizQuestions returns unique options with exactly one correct answer', () => {
  const { words } = loadDataset();
  let seed = 42;
  const rng = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const qs = CORE.buildQuizQuestions(words, words, 30, rng);
  assert.equal(qs.length, 30);
  for (const q of qs) {
    assert.equal(q.options.length, 4);
    assert.equal(q.options.filter((o) => o.isCorrect).length, 1);
    const labels = new Set(q.options.map((o) => o.label));
    assert.equal(labels.size, 4, `duplicate option text for ${q.word.simplified}`);
    const ids = new Set(q.options.map((o) => o.id));
    assert.equal(ids.size, 4, `duplicate option id for ${q.word.simplified}`);
  }
  assert.equal(CORE.buildQuizQuestions(words, [], 10, rng).length, 0);
});

test('loadProgress ignores corrupted JSON and invalid statuses; computeStats tallies groups', () => {
  const { meta, words } = loadDataset();
  const broken = makeStorage({ [CORE.STORAGE_KEY]: '{not-json' });
  assert.deepEqual(CORE.loadProgress(broken), {});

  const mixed = makeStorage({
    [CORE.STORAGE_KEY]: JSON.stringify({ 1: 'mastered', 2: 'review', 3: 'bogus', 4: 123 }),
  });
  assert.deepEqual(CORE.loadProgress(mixed), { 1: 'mastered', 2: 'review' });

  const stats = CORE.computeStats(words, { 1: 'mastered', 2: 'review' }, meta.groupCount);
  assert.equal(stats.total, 1298);
  assert.equal(stats.mastered, 1);
  assert.equal(stats.review, 1);
  assert.equal(stats.unseen, 1296);
  assert.equal(stats.groups[0].mastered, 1);
  assert.equal(stats.groups[0].review, 1);
  assert.equal(stats.groups[0].total, 25);
});

test('theme persistence, emoji lookup, image search URL, and falling-word matching work', () => {
  const storage = makeStorage();
  assert.equal(CORE.loadTheme(storage), 'light');
  CORE.saveTheme(storage, 'dark');
  assert.equal(CORE.loadTheme(storage), 'dark');

  assert.equal(CORE.getWordEmoji('玩具'), '🧸');
  assert.equal(CORE.getWordEmoji('不知名词'), '');

  const url = CORE.buildImageSearchUrl({ simplified: '玩具', en: 'toy; plaything' });
  assert.match(url, /^https:\/\/www\.google\.com\/search\?tbm=isch&q=/);
  assert.match(decodeURIComponent(url), /玩具 toy/);

  const active = [
    { id: 1, y: 80, word: { simplified: '安慰', pinyin: 'ān wèi' } },
    { id: 2, y: 200, word: { simplified: '玩具', pinyin: 'wán jù' } },
  ];
  assert.equal(CORE.matchFallingWord(active, 'anwei', 'type')?.id, 1);
  assert.equal(CORE.matchFallingWord(active, '玩具', 'type')?.id, 2);
  assert.equal(CORE.matchFallingWord(active, '我喜欢玩具。', 'mic')?.id, 2);
  assert.equal(CORE.matchFallingWord(active, 'khongkhop', 'type'), null);
});

test('all 1,298 words have a valid topic and topic filtering/stats work', () => {
  const { meta, words } = loadDataset();
  assert.ok(Array.isArray(meta.topics) && meta.topics.length >= 12 && meta.topics.length <= 16);
  const topicSet = new Set(meta.topics);
  for (const w of words) {
    assert.ok(topicSet.has(w.topic), `invalid or missing topic on ${w.simplified}: ${w.topic}`);
  }

  const firstTopic = meta.topics[0];
  const filtered = CORE.filterWords(words, `topic:${firstTopic}`, {}, '');
  assert.ok(filtered.length > 0);
  assert.ok(filtered.every((w) => w.topic === firstTopic));

  const stats = CORE.computeStats(words, { [filtered[0].id]: 'mastered' }, meta.groupCount, meta.topics);
  assert.equal(stats.topics.length, meta.topics.length);
  assert.equal(stats.topics.reduce((sum, t) => sum + t.total, 0), 1298);
  assert.equal(stats.topics[0].mastered, 1);
});

test('PWA manifest.json and sw.js reference valid existing files', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.json'), 'utf8'));
  assert.equal(manifest.display, 'standalone');
  assert.ok(Array.isArray(manifest.icons) && manifest.icons.length >= 2);
  for (const icon of manifest.icons) {
    assert.ok(fs.existsSync(path.join(ROOT, icon.src)), `missing manifest icon: ${icon.src}`);
  }

  const swText = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  const assetMatches = [...swText.matchAll(/'(\.\/[^']*)'/g)].map((m) => m[1]);
  assert.ok(assetMatches.length >= 8);
  for (const rel of assetMatches) {
    const target = rel === './' ? 'index.html' : rel.slice(2);
    assert.ok(fs.existsSync(path.join(ROOT, target)), `missing SW asset: ${rel}`);
  }
});
