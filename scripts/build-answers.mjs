// Trích đáp án chuẩn câu 1–90 từ PDF đáp án (và .doc dự phòng) -> data/exams/answers/<id>.json
// Chạy: npm i --no-save pdfjs-dist@3.11.174 ; node scripts/build-answers.mjs
import fs from 'node:fs';
import path from 'node:path';
import { pdfItems } from './pdf-text.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const INDEX = path.join(ROOT, 'data/exams/index.json');
const OUT = path.join(ROOT, 'data/exams/answers');
const RAW = path.join(ROOT, 'raw-exams');

const parse = (text) => {
  // bỏ phần Viết (91+) để tránh nhầm; gộp "5 3 ．" -> "53 ．"
  const cut = text.search(/书\s*写/);
  let t = cut > 0 ? text.slice(0, cut) : text;
  t = t.replace(/(\d)\s+(\d)(?=\s*[．.、])/g, '$1$2');
  const ans = {};
  for (const m of t.matchAll(/(\d{1,2})\s*[．.、]\s*([A-E])(?![A-Za-z])/g)) {
    const n = Number(m[1]);
    if (n >= 1 && n <= 90 && !ans[n]) ans[n] = m[2];
  }
  return ans;
};
const complete = (a) => Array.from({ length: 90 }, (_, i) => a[i + 1]).every(Boolean);

const docText = (file) => {
  const b = fs.readFileSync(file);
  const l1 = b.toString('latin1');
  const u0 = b.toString('utf16le');
  const u1 = b.subarray(1).toString('utf16le');
  return [u0, u1, l1].map((s) => s.replace(/[^\u0020-\u007e\u3000-\u9fff\uff0e\n\r]/g, ' ')).join('\n@@@\n');
};

const idx = JSON.parse(fs.readFileSync(INDEX, 'utf8'));
fs.mkdirSync(OUT, { recursive: true });
const ok = [], scan = [], noFile = [], bad = [];

for (const ex of idx.exams) {
  delete ex.answerKey;
  let ans = null, source = null, reason = null;
  if (ex.answer && !ex.answerIsCombined) {
    const pages = await pdfItems(path.join(ROOT, ex.answer));
    const text = pages.map((p) => p.map((i) => i.s).join(' ')).join('\n');
    if (text.replace(/\s/g, '').length < 50) reason = 'scan';
    else { ans = parse(text); source = ex.answer; }
  } else if (ex.answerIsCombined) reason = 'scan'; // PDF gộp đề+đáp án dạng ảnh
  if ((!ans || !complete(ans)) && fs.existsSync(path.join(OUT, `${ex.id}.json`))) {
    // đáp án nhập tay trước đó -> giữ nguyên
    ex.answerKey = `data/exams/answers/${ex.id}.json`;
    ok.push(ex.id + ' (nhập tay)');
    continue;
  }
  if (!ans || !complete(ans)) {
    // dự phòng: file đáp án .doc trong raw-exams
    const dir = path.join(RAW, ex.id);
    const doc = fs.existsSync(dir) && fs.readdirSync(dir).find((f) => /答案.*\.doc$/i.test(f));
    if (doc) {
      const parts = docText(path.join(dir, doc)).split('@@@');
      for (const p of parts) { const a = parse(p); if (complete(a)) { ans = a; source = `raw-exams/${ex.id}/${doc}`; reason = null; break; } }
    }
  }
  if (ans && complete(ans)) {
    const arr = Array.from({ length: 90 }, (_, i) => ans[i + 1]);
    fs.writeFileSync(path.join(OUT, `${ex.id}.json`), JSON.stringify({ id: ex.id, source, answers: arr }));
    ex.answerKey = `data/exams/answers/${ex.id}.json`;
    ok.push(ex.id);
  } else if (reason === 'scan') scan.push(ex.id);
  else if (!ex.answer) noFile.push(ex.id);
  else bad.push(`${ex.id} (đọc được ${ans ? Object.keys(ans).length : 0}/90)`);
}
fs.writeFileSync(INDEX, JSON.stringify(idx, null, 2));
console.log(`Trích được đáp án tự động: ${ok.length}/${idx.exams.length}\n  ${ok.join(', ')}`);
console.log(`PDF đáp án dạng ảnh scan: ${scan.join(', ') || '-'}`);
console.log(`Không có file đáp án: ${noFile.join(', ') || '-'}`);
console.log(`Đọc lỗi/thiếu câu: ${bad.join(', ') || '-'}`);
