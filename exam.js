/* Tab "Thi thử HSK 5": chọn đề, nghe MP3, xem PDF, phiếu trả lời, nộp bài mới mở đáp án/transcript. */
(function () {
  'use strict';
  const panel = document.getElementById('panel-exam');
  const tabBtn = document.getElementById('tab-exam');
  if (!panel || !tabBtn) return;

  const HISTORY_KEY = 'hsk5_exam_history_v1';
  const EXAM_SECONDS = 125 * 60;
  const $ = (id) => document.getElementById(id);
  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  };
  const fmt = (s) => {
    s = Math.max(0, Math.floor(s));
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
    return (h ? h + ':' : '') + String(m).padStart(h ? 2 : 1, '0') + ':' + String(r).padStart(2, '0');
  };
  const loadHistory = () => {
    try { return JSON.parse(localStorage.getItem(HISTORY_KEY)) || []; } catch (_) { return []; }
  };
  const saveHistory = (h) => {
    try { localStorage.setItem(HISTORY_KEY, JSON.stringify(h.slice(0, 200))); } catch (_) {}
  };

  let exams = null;
  let group = 'auto'; // tab con đang chọn: 'auto' | 'free'
  let run = null; // phiên làm bài hiện tại

  const root = el('div', 'ex-root');
  panel.appendChild(root);

  async function ensureIndex() {
    if (exams) return;
    root.replaceChildren(el('p', 'ex-note', 'Đang tải danh sách đề...'));
    try {
      const res = await fetch('data/exams/index.json', { cache: 'no-cache' });
      if (!res.ok) throw new Error(res.status);
      exams = (await res.json()).exams || [];
    } catch (_) {
      exams = [];
      root.replaceChildren(el('p', 'ex-note', 'Không tải được data/exams/index.json (cần mở app qua http/https, không phải file://).'));
      exams = null;
    }
  }

  // ---------- Màn hình chọn đề ----------
  function renderPicker() {
    cleanupRun();
    root.replaceChildren();
    const head = el('div', 'ex-head');
    head.appendChild(el('h2', 'ex-title', 'Thi thử HSK 5'));
    head.appendChild(el('p', 'ex-note', `${exams.length} đề đủ bộ. Đáp án & transcript chỉ mở sau khi nộp bài.`));
    root.appendChild(head);

    const modeBox = el('div', 'ex-modes');
    const modes = [['real', 'Thi thật (nghe 1 lần, khóa tua)'], ['practice', 'Luyện tập (tua tự do)']];
    let mode = 'real';
    for (const [val, label] of modes) {
      const lb = el('label', 'ex-radio');
      const r = document.createElement('input');
      r.type = 'radio'; r.name = 'ex-mode'; r.value = val; r.checked = val === mode;
      r.addEventListener('change', () => { mode = val; });
      lb.append(r, document.createTextNode(' ' + label));
      modeBox.appendChild(lb);
    }
    root.appendChild(modeBox);

    const grp = el('div', 'ex-groups');
    const autoList = exams.filter((e) => e.answerKey);
    const freeList = exams.filter((e) => !e.answerKey);
    for (const [g, label, n] of [['auto', 'Đề chuẩn (Chấm tự động)', autoList.length], ['free', 'Đề thi tự do (Tự đối chiếu)', freeList.length]]) {
      const b = el('button', 'btn ex-gtab' + (group === g ? ' is-active' : ''), `${label} · ${n}`);
      b.type = 'button';
      b.addEventListener('click', () => { group = g; renderPicker(); });
      grp.appendChild(b);
    }
    root.appendChild(grp);

    const hist = loadHistory();
    const list = el('div', 'ex-list');
    const shown = group === 'auto' ? autoList : freeList;
    if (!shown.length) list.appendChild(el('p', 'ex-note', 'Chưa có đề nào trong nhóm này.'));
    for (const ex of shown) {
      const done = hist.filter((h) => h.id === ex.id);
      const b = el('button', 'ex-item');
      b.type = 'button';
      b.appendChild(el('strong', null, ex.id));
      b.appendChild(el('span', 'ex-sub', done.length ? `Đã làm ${done.length} lần` : 'Chưa làm'));
      b.appendChild(el('span', ex.answerKey ? 'ex-tag ex-tag-auto' : 'ex-tag ex-tag-free', ex.answerKey ? 'Chấm tự động' : (ex.answer ? 'Tự đối chiếu PDF' : 'Không có đáp án')));
      if (ex.answerIsCombined) b.appendChild(el('span', 'ex-badge', 'PDF đề gồm cả đáp án'));
      b.addEventListener('click', () => startScreen(ex, mode));
      list.appendChild(b);
    }
    root.appendChild(list);

    root.appendChild(el('h3', 'ex-sec', 'Lịch sử làm bài'));
    if (!hist.length) root.appendChild(el('p', 'ex-note', 'Chưa có bài nào.'));
    else {
      const ul = el('ul', 'ex-history');
      for (const h of hist.slice(0, 30)) {
        const d = new Date(h.at);
        ul.appendChild(el('li', null,
          `${d.toLocaleString('vi-VN')} · Đề ${h.id} · ${h.mode === 'real' ? 'Thi thật' : 'Luyện tập'} · ` +
          `đã chọn ${h.answered}/90 câu · ${h.score ? `Nghe ${h.score.listeningScore} · Đọc ${h.score.readingScore} · Tổng ${h.score.total}/200 · ` : ''}thời gian ${fmt(h.spent)}${h.auto ? ' (hết giờ)' : ''}`));
      }
      root.appendChild(ul);
    }
  }

  // ---------- Màn hình trước khi bắt đầu ----------
  function startScreen(ex, mode) {
    root.replaceChildren();
    const back = el('button', 'btn ex-back', '← Danh sách đề');
    back.type = 'button';
    back.addEventListener('click', renderPicker);
    root.appendChild(back);
    root.appendChild(el('h2', 'ex-title', `Đề ${ex.id} — ${mode === 'real' ? 'Thi thật' : 'Luyện tập'}`));
    const info = el('p', 'ex-note',
      'Thời gian 125 phút bắt đầu đếm khi bấm "Bắt đầu". ' +
      (mode === 'real' ? 'Chế độ thi thật: audio chỉ nghe 1 lần, không tua.' : 'Chế độ luyện tập: được tua audio tự do.') +
      (ex.answerIsCombined ? ' Lưu ý: file PDF của đề này gồm cả đáp án nên sẽ bị khóa cho tới khi nộp bài — bạn làm bài theo audio và phiếu trả lời.' : ''));
    root.appendChild(info);
    const go = el('button', 'btn btn-primary', 'Bắt đầu');
    go.type = 'button';
    go.addEventListener('click', () => startExam(ex, mode));
    root.appendChild(go);
  }

  // ---------- Làm bài ----------
  function cleanupRun() {
    if (!run) return;
    clearInterval(run.timer);
    if (run.audio) { run.audio.pause(); run.audio.removeAttribute('src'); run.audio.load(); }
    run = null;
  }

  function startExam(ex, mode) {
    cleanupRun();
    run = { ex, mode, answers: {}, writing: {}, left: EXAM_SECONDS, start: Date.now(), submitted: false, listened: false };
    root.replaceChildren();

    const bar = el('div', 'ex-bar');
    const title = el('strong', null, `Đề ${ex.id} · ${mode === 'real' ? 'Thi thật' : 'Luyện tập'}`);
    const clock = el('span', 'ex-clock', fmt(run.left));
    const progress = el('span', 'ex-note', '0/90');
    const submit = el('button', 'btn btn-primary', 'Nộp bài');
    submit.type = 'button';
    bar.append(title, clock, progress, submit);
    root.appendChild(bar);

    // Audio
    const audio = new Audio();
    audio.preload = 'metadata';
    audio.src = ex.audio;
    run.audio = audio;
    const ap = el('div', 'ex-audio');
    const play = el('button', 'btn', '▶ Phát');
    play.type = 'button';
    const seek = document.createElement('input');
    seek.type = 'range'; seek.min = 0; seek.max = 1000; seek.value = 0; seek.className = 'ex-seek';
    seek.setAttribute('aria-label', 'Thanh tua');
    const tm = el('span', 'ex-note', '0:00 / --:--');
    const speed = document.createElement('select');
    speed.setAttribute('aria-label', 'Tốc độ');
    for (const s of [0.85, 1, 1.25]) {
      const o = document.createElement('option');
      o.value = s; o.textContent = s + 'x'; o.selected = s === 1;
      speed.appendChild(o);
    }
    ap.append(play, seek, tm, speed);
    const aerr = el('p', 'ex-note ex-err');
    aerr.hidden = true;
    root.append(ap, aerr);

    if (mode === 'real') seek.disabled = true;
    play.addEventListener('click', () => {
      if (audio.paused) {
        if (mode === 'real' && run.finishedAudio) return;
        audio.play().catch(() => { aerr.hidden = false; aerr.textContent = 'Không phát được file nghe (kiểm tra thư mục audio/ đã được đưa lên host chưa).'; });
      } else audio.pause();
    });
    audio.addEventListener('play', () => { play.textContent = '⏸ Tạm dừng'; run.listened = true; });
    audio.addEventListener('pause', () => { play.textContent = '▶ Phát'; });
    audio.addEventListener('ended', () => {
      play.textContent = '▶ Phát';
      if (mode === 'real') { run.finishedAudio = true; play.disabled = true; play.textContent = 'Đã nghe xong'; }
    });
    audio.addEventListener('error', () => { aerr.hidden = false; aerr.textContent = 'Không tải được file nghe: ' + ex.audio; });
    audio.addEventListener('timeupdate', () => {
      if (audio.duration) seek.value = Math.round((audio.currentTime / audio.duration) * 1000);
      tm.textContent = `${fmt(audio.currentTime)} / ${audio.duration ? fmt(audio.duration) : '--:--'}`;
      if (mode === 'real') run.lastTime = audio.currentTime;
    });
    audio.addEventListener('seeking', () => { // chế độ thi thật: chặn tua
      if (mode === 'real' && run.lastTime != null && Math.abs(audio.currentTime - run.lastTime) > 1) audio.currentTime = run.lastTime;
    });
    seek.addEventListener('input', () => {
      if (mode === 'real' || !audio.duration) return;
      audio.currentTime = (seek.value / 1000) * audio.duration;
    });
    speed.addEventListener('change', () => { audio.playbackRate = Number(speed.value); });
    audio.addEventListener('loadedmetadata', () => { audio.playbackRate = Number(speed.value); });

    // Bố cục: PDF + phiếu
    const layout = el('div', 'ex-layout');
    const left = el('div', 'ex-pdfbox');
    const frame = el('div', 'ex-pdf');
    frame.id = 'pdf-viewer-container';
    frame.setAttribute('aria-label', 'Đề thi');
    const fallback = el('div', 'ex-pdf-lock');
    if (ex.answerIsCombined) {
      fallback.textContent = 'PDF của đề này gồm cả đáp án nên đang bị khóa. Sẽ mở sau khi nộp bài.';
      left.appendChild(fallback);
    } else {
      renderPdf(frame, ex.exam);
      left.appendChild(frame);
      const nt = el('a', 'ex-note', 'Mở đề ở tab mới ↗');
      nt.href = ex.exam; nt.target = '_blank'; nt.rel = 'noopener';
      left.appendChild(nt);
    }
    const right = el('div', 'ex-sheet');
    right.appendChild(buildSheet(progress));
    layout.append(left, right);
    root.appendChild(layout);

    const post = el('div', 'ex-post');
    post.hidden = true;
    root.appendChild(post);

    run.timer = setInterval(() => {
      run.left = EXAM_SECONDS - Math.floor((Date.now() - run.start) / 1000);
      clock.textContent = fmt(run.left);
      clock.classList.toggle('ex-clock-warn', run.left < 600);
      if (run.left <= 0) finish(true);
    }, 500);

    submit.addEventListener('click', () => {
      const left90 = 90 - Object.keys(run.answers).length;
      const msg = left90 ? `Bạn còn ${left90} câu (1–90) chưa chọn. Nộp bài?` : 'Nộp bài?';
      if (confirm(msg)) finish(false);
    });

    async function finish(auto) {
      if (!run || run.submitted) return;
      run.submitted = true;
      clearInterval(run.timer);
      audio.pause();
      submit.disabled = true;
      seek.disabled = true;
      play.disabled = true;
      for (const i of root.querySelectorAll('.ex-sheet input, .ex-sheet textarea')) i.disabled = true;
      const spent = Math.min(EXAM_SECONDS, Math.floor((Date.now() - run.start) / 1000));
      // Chỉ sau khi nộp mới tải đáp án chuẩn và chấm điểm
      const score = await gradeExam(ex, run.answers, post);
      const h = loadHistory();
      h.unshift({ id: ex.id, mode, at: Date.now(), spent, auto: !!auto, answered: Object.keys(run.answers).length, answers: run.answers, writing: run.writing, score });
      saveHistory(h);
      title.textContent += ' · Đã nộp';

      // Chỉ lúc này mới tạo nút xem đáp án / transcript
      post.hidden = false;
      post.appendChild(el('p', 'ex-note', auto ? 'Hết giờ — đã tự động nộp bài. Đã lưu lịch sử.' : 'Đã nộp bài và lưu lịch sử. Bạn có thể đối chiếu:'));
      const row = el('div', 'ex-row');
      const show = (url) => {
        if (ex.answerIsCombined && frame.parentNode !== left) { fallback.replaceWith(frame); }
        renderPdf(frame, url);
        frame.scrollTop = 0;
        if (!root.ownerDocument.defaultView.matchMedia('(max-width: 768px)').matches) frame.scrollIntoView({ behavior: 'smooth', block: 'center' });
      };
      const mk = (label, url) => {
        const b = el('button', 'btn', label);
        b.type = 'button';
        b.addEventListener('click', () => show(url));
        row.appendChild(b);
      };
      b.appendChild(el('span', ex.answerKey ? 'ex-tag ex-tag-auto' : 'ex-tag ex-tag-free', ex.answerKey ? 'Chấm tự động' : (ex.answer ? 'Tự đối chiếu PDF' : 'Không có đáp án')));
      if (ex.answerIsCombined) mk('Xem đề + đáp án (PDF)', ex.exam);
      else {
        mk('Xem đề', ex.exam);
        if (ex.answer) mk('Xem đáp án', ex.answer);
        else row.appendChild(el('span', 'ex-note', 'Đề này chưa có file đáp án dạng PDF.'));
      }
      if (ex.transcript) mk('Xem transcript nghe', ex.transcript);
      else row.appendChild(el('span', 'ex-note', 'Chưa có transcript.'));
      const again = el('button', 'btn', 'Về danh sách đề');
      again.type = 'button';
      again.addEventListener('click', renderPicker);
      row.appendChild(again);
      post.appendChild(row);
      post.appendChild(buildWritingAI(run.writing));
      b.appendChild(el('span', ex.answerKey ? 'ex-tag ex-tag-auto' : 'ex-tag ex-tag-free', ex.answerKey ? 'Chấm tự động' : (ex.answer ? 'Tự đối chiếu PDF' : 'Không có đáp án')));
      if (ex.answerIsCombined) show(ex.exam);
    }
  }

  // Chấm điểm: trả về {listening, reading, total} hoặc null nếu đề chưa có đáp án máy đọc được
  async function gradeExam(ex, answers, post) {
    if (!ex.answerKey) {
      post.appendChild(el('p', 'ex-note', 'Đề này chưa có đáp án dạng dữ liệu nên không chấm tự động. Hãy tự đối chiếu bằng file đáp án.'));
      return null;
    }
    let key;
    try {
      const res = await fetch(ex.answerKey);
      if (!res.ok) throw new Error(res.status);
      key = (await res.json()).answers;
    } catch (_) {
      post.appendChild(el('p', 'ex-note ex-err', 'Không tải được đáp án chuẩn để chấm điểm.'));
      return null;
    }
    let lc = 0, rc = 0;
    for (const row of root.querySelectorAll('.ex-q')) {
      const q = Number(row.dataset.q);
      const right = key[q - 1];
      const mine = answers[q];
      row.classList.remove('ex-ok', 'ex-bad', 'ex-skip');
      if (!mine) {
        row.classList.add('ex-skip');
        row.appendChild(el('span', 'ex-fb', `Bỏ trống · đáp án: ${right}`));
      } else if (mine === right) {
        row.classList.add('ex-ok');
        row.appendChild(el('span', 'ex-fb', '✓ Đúng'));
        if (q <= 45) lc++; else rc++;
      } else {
        row.classList.add('ex-bad');
        row.appendChild(el('span', 'ex-fb', `✗ Sai · đáp án đúng: ${right}`));
      }
    }
    const sc = { listening: lc, reading: rc, listeningScore: Math.round((lc / 45) * 100), readingScore: Math.round((rc / 45) * 100) };
    sc.total = sc.listeningScore + sc.readingScore;
    const t = el('table', 'ex-score');
    const rows = [
      ['Phần', 'Đúng', 'Điểm (thang 100)'],
      ['Nghe (1–45)', `${lc}/45`, String(sc.listeningScore)],
      ['Đọc (46–90)', `${rc}/45`, String(sc.readingScore)],
      ['Tổng trắc nghiệm', `${lc + rc}/90`, `${sc.total}/200`],
    ];
    rows.forEach((r, i) => {
      const tr = el('tr', i === 3 ? 'ex-score-total' : null);
      for (const c of r) tr.appendChild(el(i === 0 ? 'th' : 'td', null, c));
      t.appendChild(tr);
    });
    post.appendChild(t);
    post.appendChild(el('p', 'ex-note', 'Phần Viết (91–100) không chấm tự động bằng đáp án — hãy đối chiếu file đáp án hoặc dùng AI chấm bên dưới.'));
    return sc;
  }

  // Vẽ toàn bộ trang PDF thành các canvas xếp dọc bằng PDF.js (iframe trên mobile chỉ hiện trang 1)
  let pdfToken = 0;
  async function renderPdf(container, url) {
    const token = ++pdfToken;
    container.replaceChildren(el('p', 'ex-note ex-pdf-loading', 'Đang tải đề thi...'));
    const lib = window.pdfjsLib;
    if (!lib) {
      container.replaceChildren(el('p', 'ex-note ex-err', 'Không tải được PDF.js (cần mạng để tải thư viện).'));
      const a = el('a', 'ex-note', 'Mở PDF ở tab mới ↗');
      a.href = url; a.target = '_blank'; a.rel = 'noopener';
      container.appendChild(a);
      return;
    }
    lib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
    try {
      const doc = await lib.getDocument(url).promise;
      if (token !== pdfToken) return;
      container.replaceChildren();
      const width = Math.max(container.clientWidth - 4, 280);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const canvases = [];
      for (let p = 1; p <= doc.numPages; p++) {
        const c = document.createElement('canvas');
        c.className = 'ex-pdf-page';
        container.appendChild(c);
        canvases.push(c);
      }
      for (let p = 1; p <= doc.numPages; p++) {
        if (token !== pdfToken) return;
        const page = await doc.getPage(p);
        const base = page.getViewport({ scale: 1 });
        const vp = page.getViewport({ scale: (width / base.width) * dpr });
        const c = canvases[p - 1];
        c.width = Math.floor(vp.width);
        c.height = Math.floor(vp.height);
        await page.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
      }
    } catch (_) {
      if (token !== pdfToken) return;
      container.replaceChildren(el('p', 'ex-note ex-err', 'Không hiển thị được PDF.'));
      const a = el('a', 'ex-note', 'Mở PDF ở tab mới ↗');
      a.href = url; a.target = '_blank'; a.rel = 'noopener';
      container.appendChild(a);
    }
  }

  function buildSheet(progressEl) {
    const wrap = el('div');
    const update = () => { progressEl.textContent = `${Object.keys(run.answers).length}/90`; };
    const sections = [['Nghe', 1, 45], ['Đọc', 46, 90]];
    for (const [name, a, b] of sections) {
      wrap.appendChild(el('h3', 'ex-sec', `${name} (${a}–${b})`));
      const grid = el('div', 'ex-grid');
      for (let q = a; q <= b; q++) {
        const row = el('div', 'ex-q');
        row.dataset.q = String(q);
        row.appendChild(el('span', 'ex-qn', String(q)));
        const opts = q >= 61 && q <= 70 ? 'ABCDE' : 'ABCD';
        for (const o of opts) {
          const lb = el('label', 'ex-opt');
          const r = document.createElement('input');
          r.type = 'radio'; r.name = 'ex-q' + q; r.value = o;
          r.addEventListener('change', () => { run.answers[q] = o; update(); });
          lb.append(r, el('span', null, o));
          row.appendChild(lb);
        }
        grid.appendChild(row);
      }
      wrap.appendChild(grid);
    }
    wrap.appendChild(el('h3', 'ex-sec', 'Viết (91–100)'));
    for (let q = 91; q <= 100; q++) {
      const lb = el('label', 'ex-wl', q <= 98 ? `${q}. Sắp xếp thành câu hoàn chỉnh` : q === 99 ? '99. Viết đoạn văn ~80 chữ (theo từ cho sẵn)' : '100. Viết đoạn văn ~80 chữ (theo tranh)');
      const f = document.createElement(q <= 98 ? 'input' : 'textarea');
      if (q <= 98) f.type = 'text'; else f.rows = 5;
      f.className = 'ex-writing';
      f.lang = 'zh-CN';
      f.addEventListener('input', () => { run.writing[q] = f.value; });
      lb.appendChild(f);
      wrap.appendChild(lb);
    }
    return wrap;
  }

  // ---------- Chấm bài Viết bằng Gemini (BYOK) ----------
  const KEY_STORE = 'hsk5_gemini_key';
  const getKey = () => { try { return localStorage.getItem(KEY_STORE) || ''; } catch (_) { return ''; } };

  function openKeyModal(onSaved) {
    const ov = el('div', 'ex-modal');
    const box = el('div', 'ex-modal-box');
    box.setAttribute('role', 'dialog');
    box.appendChild(el('h3', null, 'Cài đặt AI chấm bài (Gemini API Key)'));
    box.appendChild(el('p', 'ex-note', 'Key được lưu cục bộ trên trình duyệt của bạn (localStorage), không gửi đi đâu ngoài Google AI.'));
    const input = document.createElement('input');
    input.type = 'password'; input.autocomplete = 'off'; input.placeholder = 'Dán Gemini API Key'; input.className = 'ex-writing';
    input.value = getKey();
    box.appendChild(input);
    const a = el('a', 'ex-note', 'Lấy key miễn phí tại Google AI Studio ↗');
    a.href = 'https://aistudio.google.com/app/apikey'; a.target = '_blank'; a.rel = 'noopener';
    box.appendChild(a);
    const row = el('div', 'ex-row');
    const save = el('button', 'btn btn-primary', 'Lưu Key'); save.type = 'button';
    const del = el('button', 'btn', 'Xóa Key'); del.type = 'button';
    const close = el('button', 'btn', 'Đóng'); close.type = 'button';
    row.append(save, del, close);
    box.appendChild(row);
    ov.appendChild(box);
    document.body.appendChild(ov);
    input.focus();
    const done = () => ov.remove();
    save.addEventListener('click', () => {
      const v = input.value.trim();
      if (!v) return;
      try { localStorage.setItem(KEY_STORE, v); } catch (_) {}
      done();
      if (onSaved) onSaved();
    });
    del.addEventListener('click', () => { try { localStorage.removeItem(KEY_STORE); } catch (_) {} input.value = ''; });
    close.addEventListener('click', done);
    ov.addEventListener('click', (e) => { if (e.target === ov) done(); });
  }

  // Hiển thị văn bản: xuống dòng + **in đậm**, dựng bằng DOM (không innerHTML)
  function renderRich(target, text) {
    target.replaceChildren();
    for (const line of String(text).split('\n')) {
      const p = el('p', 'ex-ai-line');
      line.replace(/^#+\s*/, '').split(/(\*\*[^*]+\*\*)/g).forEach((part) => {
        if (/^\*\*[^*]+\*\*$/.test(part)) p.appendChild(el('strong', null, part.slice(2, -2)));
        else if (part) p.appendChild(document.createTextNode(part));
      });
      target.appendChild(p);
    }
  }

  function buildWritingAI(writing) {
    const box = el('div', 'ex-ai');
    const head = el('div', 'ex-row');
    const go = el('button', 'btn btn-primary', 'Chấm bài viết bằng AI (Gemini)'); go.type = 'button';
    const cfg = el('button', 'btn', '⚙ Cài đặt AI chấm bài (Gemini API Key)'); cfg.type = 'button';
    head.append(go, cfg);
    const out = el('div', 'ex-ai-out');
    box.append(head, out);
    cfg.addEventListener('click', () => openKeyModal());

    const run1 = async () => {
      const key = getKey();
      if (!key) { openKeyModal(run1); return; }
      const w = (n) => (writing[n] || '').trim() || '(bỏ trống)';
      let body = '';
      for (let q = 91; q <= 98; q++) body += `Câu ${q}: ${w(q)}\n`;
      body += `Câu 99 (đoạn văn): ${w(99)}\nCâu 100 (đoạn văn): ${w(100)}\n`;
      if (![...Array(10)].some((_, i) => (writing[91 + i] || '').trim())) {
        out.textContent = 'Bạn chưa nhập bài viết nào ở câu 91–100 nên không có gì để chấm.';
        return;
      }
      const prompt = 'Bạn là giáo viên HSK 5 giàu kinh nghiệm. Dưới đây là bài làm phần Viết (câu 91–100) của học viên người Việt. ' +
        'Câu 91–98 là sắp xếp từ thành câu hoàn chỉnh (đề gốc không có, hãy đánh giá câu có đúng ngữ pháp và tự nhiên không). Câu 99–100 là viết đoạn văn khoảng 80 chữ.\n' +
        'Trả lời bằng TIẾNG VIỆT, dùng **in đậm** cho tiêu đề, theo cấu trúc:\n' +
        '1) **Điểm ước lượng phần Viết (thang 100)** kèm 1 dòng lý do.\n' +
        '2) **Câu 91–98**: mỗi câu 1 dòng: đúng/sai, sửa lỗi ngữ pháp nếu có (kèm câu đã sửa).\n' +
        '3) **Câu 99** và **Câu 100**: nhận xét chi tiết về nội dung, từ vựng, ngữ pháp, độ dài (~80 chữ, đếm số chữ), chỉ ra lỗi sai cụ thể, rồi viết lại một phiên bản chuẩn, tự nhiên hơn.\n' +
        'Nếu câu nào bỏ trống thì ghi rõ là chưa làm và không cho điểm câu đó.\n\nBÀI LÀM:\n' + body;
      go.disabled = true;
      out.textContent = 'AI đang chấm bài viết...';
      try {
        const res = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
          body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
        });
        if (!res.ok) {
          if ([400, 401, 403].includes(res.status)) throw new Error('KEY');
          if (res.status === 429) throw new Error('QUOTA');
          throw new Error('HTTP ' + res.status);
        }
        const data = await res.json();
        const text = data.candidates && data.candidates[0] && data.candidates[0].content &&
          data.candidates[0].content.parts.map((p) => p.text || '').join('');
        if (!text) throw new Error('EMPTY');
        renderRich(out, text);
      } catch (e) {
        const m = String(e.message);
        out.textContent = m === 'KEY' ? 'API Key không hợp lệ hoặc bị giới hạn, vui lòng kiểm tra lại.'
          : m === 'QUOTA' ? 'Đã hết hạn mức sử dụng của API Key (quá nhiều yêu cầu), hãy thử lại sau.'
          : m === 'EMPTY' ? 'AI không trả về nội dung (có thể bị bộ lọc an toàn chặn), hãy thử lại.'
          : e instanceof TypeError ? 'Lỗi mạng, không kết nối được tới Google AI. Hãy kiểm tra Internet rồi thử lại.'
          : 'Không chấm được bài (' + m + '). Vui lòng thử lại sau.';
      } finally {
        go.disabled = false;
      }
    };
    go.addEventListener('click', run1);
    return box;
  }

  // Tải lazy khi mở tab
  tabBtn.addEventListener('click', async () => {
    if (run && !run.submitted) return; // đang thi: giữ nguyên màn hình
    await ensureIndex();
    if (exams) renderPicker();
  });
})();
