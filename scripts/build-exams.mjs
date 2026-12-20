// Quét raw-exams/, báo cáo đề đủ bộ / thiếu, copy file sang audio/ và data/exams/, sinh data/exams/index.json
// Chạy: node scripts/build-exams.mjs
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const ROOT = path.resolve(import.meta.dirname, '..');
const RAW = path.join(ROOT, 'raw-exams');
const AUDIO = path.join(ROOT, 'audio');
const OUT = path.join(ROOT, 'data', 'exams');

// Tên file kiểu H51004_21548__21147__26448__26009.pdf = mã Unicode thập phân của tên tiếng Trung
const decodeName = (name) =>
  name.replace(/_(\d+(?:__\d+)*)(?=\.)/g, (_, codes) =>
    codes.split('__').map((c) => String.fromCodePoint(Number(c))).join(''));

const hasFfmpeg = spawnSync('ffmpeg', ['-version']).status === 0;
const kb = (n) => Math.round(n / 1024);

const classify = (name) => {
  const d = decodeName(name).toLowerCase();
  if (/答案|answer/.test(d) && !/试题及答案|试卷/.test(d)) return 'answer';
  if (/听力材料|听力文本/.test(d)) return 'transcript';
  if (/试题及答案/.test(d)) return 'combined';
  return 'exam';
};

const results = { complete: [], missing: [] };
const entries = [];

const dirs = fs.readdirSync(RAW, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name)
  .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));

for (const id of dirs) {
  const dir = path.join(RAW, id);
  const files = fs.readdirSync(dir).map((n) => ({ name: n, full: path.join(dir, n), size: fs.statSync(path.join(dir, n)).size }));
  const mp3s = files.filter((f) => /\.mp3$/i.test(f.name));
  const pdfs = files.filter((f) => /\.pdf$/i.test(f.name));
  const otherAudio = files.filter((f) => /\.(wma|wav|m4a)$/i.test(f.name));

  const miss = [];
  if (!mp3s.length) miss.push(otherAudio.length ? `MP3 (chỉ có ${otherAudio.map((f) => path.extname(f.name)).join(',')})` : 'MP3');
  if (!pdfs.length) miss.push('PDF');
  if (miss.length) {
    results.missing.push({ id, missing: miss, files: files.map((f) => f.name) });
    continue;
  }

  const groups = { exam: [], answer: [], transcript: [], combined: [] };
  for (const f of pdfs) groups[classify(f.name)].push(f);

  let answer = groups.answer.sort((a, b) => a.size - b.size)[0];
  let transcript = groups.transcript.sort((a, b) => a.size - b.size)[0];
  let exam;
  const examNamed = groups.exam.filter((f) => /试卷|exam-paper/i.test(decodeName(f.name)));
  if (examNamed.length) exam = examNamed.sort((a, b) => b.size - a.size)[0];
  else exam = groups.exam.find((f) => f.name.toLowerCase() === `h${id}.pdf`.toLowerCase()) || groups.exam.sort((a, b) => b.size - a.size)[0];
  if (!exam && groups.combined.length) {
    exam = groups.combined[0];
    answer = answer || exam; // PDF gộp đề + đáp án
  }
  if (!exam) {
    results.missing.push({ id, missing: ['PDF đề thi (chỉ có đáp án/transcript)'], files: files.map((f) => f.name) });
    continue;
  }
  // dự phòng: >=3 PDF mà chưa nhận ra đáp án -> file nhỏ nhất
  if (!answer && pdfs.length >= 3) answer = pdfs.filter((f) => f !== exam && f !== transcript).sort((a, b) => a.size - b.size)[0];

  const mp3 = mp3s.sort((a, b) => b.size - a.size)[0];
  fs.mkdirSync(AUDIO, { recursive: true });
  const audioOut = path.join(AUDIO, `${id}.mp3`);
  if (!fs.existsSync(audioOut) || fs.statSync(audioOut).size === 0) {
    if (hasFfmpeg) {
      const r = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', mp3.full, '-ac', '1', '-b:a', '64k', audioOut]);
      if (r.status !== 0) fs.copyFileSync(mp3.full, audioOut);
    } else fs.copyFileSync(mp3.full, audioOut);
  }

  const edir = path.join(OUT, id);
  fs.mkdirSync(edir, { recursive: true });
  const put = (f, as) => {
    if (!f) return null;
    fs.copyFileSync(f.full, path.join(edir, as));
    return `data/exams/${id}/${as}`;
  };
  const combined = answer === exam;
  const entry = {
    id,
    title: `Đề HSK 5 - H${id}`,
    audio: `audio/${id}.mp3`,
    audioSizeMB: +(fs.statSync(audioOut).size / 1048576).toFixed(1),
    exam: put(exam, 'exam.pdf'),
    answer: combined ? `data/exams/${id}/exam.pdf` : put(answer, 'answer.pdf'),
    answerIsCombined: combined,
    transcript: put(transcript, 'transcript.pdf'),
  };
  entries.push(entry);
  results.complete.push({ id, exam: exam.name, answer: answer?.name || null, transcript: transcript?.name || null, mp3: mp3.name });
}

fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, 'index.json'), JSON.stringify({ generated: new Date().toISOString(), exams: entries }, null, 2));

console.log(`ffmpeg: ${hasFfmpeg ? 'có (nén 64kbps mono)' : 'KHÔNG có - copy nguyên bản MP3'}`);
console.log(`\n=== ĐỀ ĐỦ BỘ (${results.complete.length}) ===`);
for (const r of results.complete)
  console.log(`${r.id}  mp3=${r.mp3} | đề=${r.exam} | đáp án=${r.answer || '(không có)'} | transcript=${r.transcript || '(không có)'}`);
console.log(`\n=== ĐỀ THIẾU (${results.missing.length}) ===`);
for (const r of results.missing) console.log(`${r.id}  thiếu: ${r.missing.join(', ')}  [có: ${r.files.join(', ')}]`);
