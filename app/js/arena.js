/* medallar — o'zimizning SVG (oltin, kumush, bronza) */
const MEDALS = [['#ffe27a', '#f5b400', '#b07800'], ['#f4f6fb', '#b9c2d3', '#7d889c'], ['#ffc08a', '#d9803e', '#94501e']];
let _medalN = 0;
function medalImg(i) {
  const c = MEDALS[i]; if (!c) return '';
  const id = 'md' + (++_medalN);
  return `<svg class="medal" viewBox="0 0 32 32" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c[0]}"/><stop offset=".55" stop-color="${c[1]}"/><stop offset="1" stop-color="${c[2]}"/></linearGradient></defs>`
    + `<path d="M9 2h5l3 8h-5z" fill="#3d8bff"/><path d="M23 2h-5l-3 8h5z" fill="#ff4d7d"/>`
    + `<circle cx="16" cy="20" r="9.5" fill="url(#${id})" stroke="${c[2]}" stroke-width="1"/><circle cx="16" cy="20" r="6.8" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="1"/>`
    + `<text x="16" y="24" text-anchor="middle" font-size="10" font-weight="800" font-family="Inter,system-ui,sans-serif" fill="#fff" stroke="${c[2]}" stroke-width=".6" paint-order="stroke">${i + 1}</text></svg>`;
}
/* =====================================================================
   Forum — ARENA: kod mashq qilish va musobaqalar
   arenaProblems/{pid} = { title, kind:'quiz'|'output'|'code', lang, level, points, reward, body,
                           options?, fn?, tests?, finalArgs?, active, createdAt }
   arenaKeys/{pid}     = { answer }                 — faqat admin o'qiydi (javob kaliti)
   arenaSolves/{uid_pid} — to'g'ri javob (Firestore qoidalari javobni kalit bilan solishtiradi)
   arenaTries/{uid_pid}  = { n }                    — urinishlar soni
   arenaStats/{uid}      = { pts, solved, vcEarned, lastSolve }
   contests/{cid}        = { title, desc, startAt, endAt, problems[], prizes[], awarded }
   contests/{cid}/entries/{uid} = { score, solved[], lastSolve, lastAt }
   contestSolves/{cid_uid_pid}
   ===================================================================== */
const LEVELS_A = {
  easy: { n: 'Oson', pts: 10, vc: 0, c: 'lv-easy' }, medium: { n: "O'rta", pts: 20, vc: 0, c: 'lv-med' },
  hard: { n: 'Qiyin', pts: 40, vc: 5, c: 'lv-hard' }, expert: { n: 'Ekspert', pts: 80, vc: 5, c: 'lv-exp' }
};
const LANGS_A = { js: 'JavaScript', py: 'Python', jspy: 'JS / Python', ts: 'TypeScript', html: 'HTML', css: 'CSS', sql: 'SQL', git: 'Git', algo: 'Algoritmlar', cpp: 'C++', java: 'Java', go: 'Go', rust: 'Rust', web: 'Web / HTTP', any: 'Umumiy' };
const KINDS_A = { quiz: { n: 'Test', i: 'help' }, output: { n: 'Nima chiqadi?', i: 'terminal' }, code: { n: 'Kod yozish', i: 'code' } };
const MAX_TRIES = { quiz: 2, output: 3, code: 15 };
const ARENA = { tab: 'problems', problems: [], solved: new Set(), stats: {}, tries: {}, filter: { level: '', lang: '', status: '' }, loaded: false, contest: null, contests: [] };
/* Firestore massiv ichida massivni saqlay olmaydi — testlar JSON matn sifatida saqlanadi */
function packProblem(d) {
  const o = { ...d };
  if (o.tests != null && typeof o.tests !== 'string') o.tests = JSON.stringify(o.tests);
  if (o.finalArgs != null && typeof o.finalArgs !== 'string') o.finalArgs = JSON.stringify(o.finalArgs);
  return o;
}
function unpackProblem(id, d) {
  const o = { id, ...d };
  try { if (typeof o.tests === 'string') o.tests = JSON.parse(o.tests); } catch (e) { o.tests = []; }
  try { if (typeof o.finalArgs === 'string') o.finalArgs = JSON.parse(o.finalArgs); } catch (e) { o.finalArgs = []; }
  return o;
}
const normAns = (s) => String(s == null ? '' : s).trim().replace(/\s+/g, ' ');

registerView('arena', {
  title: () => 'Arena',
  async render(param, view) {
    view.innerHTML = `<div class="col arena">
      <div class="arena-hero">
        <div class="ah-txt"><div class="ah-kick">${ico('code')}Forum Arena</div><h1>Kod yozing. Yeching. <span>VC</span> yutib oling.</h1>
          <p>Test, "nima chiqadi?" va real kod masalalari. Qiyin va ekspert darajadagi har bir to'g'ri javob — <b>5 VC</b>. Haftalik musobaqalarda g'oliblarga sovrinlar!</p></div>
        <div class="ah-stats" id="arStats">${arStatsHtml()}</div>
      </div>
      <div class="tabs" id="arTabs">
        <button data-act="ar-tab" data-t="problems" class="${ARENA.tab === 'problems' ? 'on' : ''}">${ico('code')}Masalalar</button>
        <button data-act="ar-tab" data-t="contest" class="${ARENA.tab === 'contest' ? 'on' : ''}">${ico('trophy2')}Musobaqa</button>
        <button data-act="ar-tab" data-t="rating" class="${ARENA.tab === 'rating' ? 'on' : ''}">${ico('trend')}Reyting</button>
      </div>
      <div id="arBody"><div class="skel-row" style="height:90px"></div><div class="skel-row" style="height:90px"></div></div>
    </div>`;
    await arenaLoad();
    if (S.tab !== 'arena') return;
    if (param && typeof param === 'string' && param.startsWith('c:')) { ARENA.tab = 'contest'; markArTab(); }
    renderArenaBody();
    if (param && typeof param === 'string' && !param.startsWith('c:')) openProblem(param);
  }
});
function markArTab() { $$('#arTabs button').forEach(b => b.classList.toggle('on', b.dataset.t === ARENA.tab)); }
act('ar-tab', (el) => { ARENA.tab = el.dataset.t; markArTab(); renderArenaBody(); });
function arStatsHtml() {
  const s = ARENA.stats || {};
  return `<div><b>${fmtNum(s.pts || 0)}</b><span>ball</span></div><div><b>${s.solved || 0}</b><span>yechilgan</span></div><div><b>${s.vcEarned || 0}</b><span>VC yutilgan</span></div>`;
}
async function arenaLoad(force) {
  if (ARENA.loaded && !force) return;
  try {
    const [ps, ss, st] = await Promise.all([
      db.collection('arenaProblems').limit(500).get(),
      db.collection('arenaSolves').where('uid', '==', S.me.username).limit(1000).get(),
      db.collection('arenaStats').doc(S.me.username).get()
    ]);
    ARENA.allProblems = ps.docs.map(d => unpackProblem(d.id, d.data()));
    ARENA.problems = ARENA.allProblems.filter(p => p.active !== false && !p.contest);
    ARENA.solved = new Set(ss.docs.map(d => d.data().pid));
    ARENA.stats = st.exists ? st.data() : {};
    ARENA.loaded = true;
    const el = $('#arStats'); if (el) el.innerHTML = arStatsHtml();
  } catch (e) { console.error(e); }
}
function renderArenaBody() {
  const box = $('#arBody'); if (!box) return;
  if (ARENA.tab === 'problems') return renderProblemList(box);
  if (ARENA.tab === 'contest') return renderContestTab(box);
  return renderRating(box);
}

/* ---------------- masalalar ro'yxati ---------------- */
function renderProblemList(box) {
  const f = ARENA.filter;
  const langs = [...new Set(ARENA.problems.map(p => p.lang))];
  let list = ARENA.problems.slice();
  if (f.level) list = list.filter(p => p.level === f.level);
  if (f.lang) list = list.filter(p => p.lang === f.lang);
  if (f.status === 'todo') list = list.filter(p => !ARENA.solved.has(p.id));
  if (f.status === 'done') list = list.filter(p => ARENA.solved.has(p.id));
  const order = { easy: 0, medium: 1, hard: 2, expert: 3 };
  list.sort((a, b) => (order[a.level] - order[b.level]) || ((a.createdAt || 0) - (b.createdAt || 0)));
  box.innerHTML = `
    <div class="ar-filters">
      <div class="field-filter">${[['', 'Hammasi'], ...Object.entries(LEVELS_A).map(([k, v]) => [k, v.n])].map(([k, n]) => `<button class="${f.level === k ? 'on' : ''}" data-act="ar-f" data-k="level" data-v="${k}">${esc(n)}</button>`).join('')}
        <span class="sp"></span>${[['', 'Barchasi'], ['todo', 'Yechilmagan'], ['done', 'Yechilgan']].map(([k, n]) => `<button class="ghost ${f.status === k ? 'on' : ''}" data-act="ar-f" data-k="status" data-v="${k}">${n}</button>`).join('')}</div>
      <div class="field-filter langs">${[['', 'Barcha tillar'], ...langs.map(l => [l, LANGS_A[l] || l])].map(([k, n]) => `<button class="${f.lang === k ? 'on' : ''}" data-act="ar-f" data-k="lang" data-v="${k}">${esc(n)}</button>`).join('')}</div>
    </div>
    ${list.length ? `<div class="pr-list">${list.map(p => problemCard(p)).join('')}</div>` : emptyHtml('code', ARENA.problems.length ? 'Bu filtrda masala yo\'q' : "Hali masalalar yo'q", ARENA.problems.length ? '' : (isAdmin() ? 'Admin panel → Arena → "Boshlang\'ich masalalarni yuklash"' : "Tez orada administrator masalalar qo'shadi."))}`;
}
function problemCard(p) {
  const lv = LEVELS_A[p.level] || LEVELS_A.easy, k = KINDS_A[p.kind] || KINDS_A.quiz;
  const done = ARENA.solved.has(p.id);
  return `<button class="pr-card ${done ? 'done' : ''}" data-act="ar-open" data-id="${esc(p.id)}">
    <span class="pr-ico">${ico(done ? 'check' : k.i)}</span>
    <div class="pr-meta"><b>${esc(p.title)}</b><div class="pr-tags"><span class="lv ${lv.c}">${lv.n}</span><span>${esc(LANGS_A[p.lang] || p.lang)}</span><span>${esc(k.n)}</span></div></div>
    <div class="pr-rew"><span>+${p.points || lv.pts} ball</span>${(p.reward || 0) > 0 ? `<span class="vc">${ico('coin')}${p.reward} VC</span>` : ''}</div>
  </button>`;
}
act('ar-f', (el) => { ARENA.filter[el.dataset.k] = el.dataset.v; renderArenaBody(); });
act('ar-open', (el) => openProblem(el.dataset.id));

/* ---------------- masala oynasi ---------------- */
async function getTries(pid) {
  if (ARENA.tries[pid] != null) return ARENA.tries[pid];
  try { const s = await db.collection('arenaTries').doc(S.me.username + '_' + pid).get(); ARENA.tries[pid] = s.exists ? s.data().n || 0 : 0; }
  catch (e) { ARENA.tries[pid] = 0; }
  return ARENA.tries[pid];
}
async function bumpTries(key, n) {
  const ref = db.collection('arenaTries').doc(S.me.username + '_' + key);
  if (n === 1) await ref.set({ uid: S.me.username, key, n: 1 });
  else await ref.update({ n });
  ARENA.tries[key] = n;
}
const triesKey = (pid, contest) => contest ? `c_${contest.id}_${pid}` : pid;
async function openProblem(pid, contest) {
  const p = (ARENA.allProblems || ARENA.problems).find(x => x.id === pid); if (!p) return toast('Masala topilmadi', '', 'err');
  const lv = LEVELS_A[p.level] || LEVELS_A.easy, k = KINDS_A[p.kind] || KINDS_A.quiz;
  const solved = contest ? (contest.entry && (contest.entry.solved || []).includes(pid)) : ARENA.solved.has(pid);
  const tries = await getTries(triesKey(pid, contest));
  const max = MAX_TRIES[p.kind] || 3;
  const st = { lang: p.lang === 'py' ? 'py' : 'js', choice: null };
  const draftKey = `forum_code_${pid}_`;
  const m = openModal(`${modalHead(p.title)}
    <div class="modal-body pr-modal">
      <div class="pr-tags big"><span class="lv ${lv.c}">${lv.n}</span><span>${esc(LANGS_A[p.lang] || p.lang)}</span><span>${ico(k.i)}${esc(k.n)}</span><span>+${p.points || lv.pts} ball</span>${!contest && (p.reward || 0) > 0 ? `<span class="vc">${ico('coin')}${p.reward} VC</span>` : ''}</div>
      <div class="pr-body rich">${richText(p.body || '')}</div>
      <div id="prWork"></div>
      <div class="pr-status" id="prStatus">${solved ? `<div class="ok-box">${ico('check')}Siz bu masalani yechgansiz!</div>` : `<span class="dim">Urinishlar: ${tries}/${max}</span>`}</div>
    </div>
    <div class="modal-foot" id="prFoot"></div>`, 'lg');
  const work = m.querySelector('#prWork'), foot = m.querySelector('#prFoot');
  const blocked = !solved && tries >= max;
  if (p.kind === 'quiz') {
    work.innerHTML = `<div class="quiz-opts">${(p.options || []).map((o, i) => `<button class="quiz-opt" data-i="${i}"><span class="qo-l">${'ABCD'[i]}</span><span>${esc(o)}</span></button>`).join('')}</div>`;
    work.querySelector('.quiz-opts').addEventListener('click', (e) => { const b = e.target.closest('.quiz-opt'); if (!b || solved || blocked) return; st.choice = b.dataset.i; $$('.quiz-opt', work).forEach(x => x.classList.toggle('sel', x === b)); });
    foot.innerHTML = `<button class="btn btn-soft" data-act="close-modal">Yopish</button><button class="btn btn-primary" id="prSubmit" ${solved || blocked ? 'disabled' : ''}>Javob berish</button>`;
    m.querySelector('#prSubmit').addEventListener('click', () => { if (st.choice == null) return toast('Variantni tanlang', '', 'err'); submitAnswer(p, String(st.choice), m, contest); });
  } else if (p.kind === 'output') {
    work.innerHTML = `<label class="fld"><span>Natija</span><input class="inp mono" id="prOut" placeholder="Natijani aynan yozing…" ${solved || blocked ? 'disabled' : ''}></label>`;
    foot.innerHTML = `<button class="btn btn-soft" data-act="close-modal">Yopish</button><button class="btn btn-primary" id="prSubmit" ${solved || blocked ? 'disabled' : ''}>Tekshirish</button>`;
    const inp = m.querySelector('#prOut');
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') m.querySelector('#prSubmit').click(); });
    m.querySelector('#prSubmit').addEventListener('click', () => { if (!inp.value.trim()) return; submitAnswer(p, normAns(inp.value), m, contest); });
  } else {
    const arity = ((p.tests || [])[0] || { args: [] }).args.length;
    const params = ['a', 'b', 'c', 'd'].slice(0, arity).join(', ');
    const starter = { js: `function ${p.fn || 'solve'}(${params}) {\n  // kodingizni shu yerga yozing\n  \n}\n`, py: `def ${p.fn || 'solve'}(${params}):\n    # kodingizni shu yerga yozing\n    pass\n` };
    const langs = p.lang === 'jspy' ? ['js', 'py'] : [p.lang === 'py' ? 'py' : 'js'];
    work.innerHTML = `<div class="ed-top"><div class="seg">${langs.map(l => `<button class="${l === st.lang ? 'on' : ''}" data-l="${l}">${l === 'js' ? 'JavaScript' : 'Python'}</button>`).join('')}</div><span class="dim">Funksiya: <code class="ic">${esc(p.fn || 'solve')}(${esc(params)})</code></span></div>
      <div class="ed-help">${ico('help')}<div><b>Qanday yechiladi?</b> <code class="ic">input()</code> va <code class="ic">print()</code> kerak emas. Tizim <code class="ic">${esc(p.fn || 'solve')}(${esc(params)})</code> funksiyangizni o'zi chaqiradi va ma'lumotni argument qilib beradi (pastdagi testlarga qarang). Siz faqat javobni <b>return</b> bilan qaytarasiz.
        <details><summary>Misol ("Massiv yig'indisi" masalasi)</summary><pre class="ed-ex">${esc(`# Python                      // JavaScript\ndef solve(a):   # a=[1,2,3]   function solve(a) {\n    return sum(a)  # 6          return a.reduce((s, x) => s + x, 0);\n                              }\n\n# Noto'g'ri (ishlamaydi):\n# a = input()  ...  print(sum(a))`)}</pre></details></div></div>
      <div class="editor"><div class="ed-lines" id="edLines"></div><textarea id="edCode" spellcheck="false" autocapitalize="off" autocomplete="off"></textarea></div>
      <div class="tests" id="prTests">${(p.tests || []).map((t, i) => `<div class="test" data-i="${i}"><span class="t-ico">${ico('clock')}</span><code>${esc(p.fn || 'solve')}(${esc(t.args.map(a => JSON.stringify(a)).join(', '))})</code><span class="t-exp">→ ${esc(JSON.stringify(t.expected))}</span><span class="t-got"></span></div>`).join('')}</div>
      <pre class="console hidden" id="prCon"></pre>`;
    const ta = work.querySelector('#edCode');
    const loadCode = () => { let c = null; try { c = localStorage.getItem(draftKey + st.lang); } catch (e) {} ta.value = c || starter[st.lang]; drawLines(); };
    const drawLines = () => { const n = ta.value.split('\n').length; work.querySelector('#edLines').innerHTML = Array.from({ length: n }, (_, i) => `<span>${i + 1}</span>`).join(''); };
    ta.addEventListener('input', () => { drawLines(); try { localStorage.setItem(draftKey + st.lang, ta.value); } catch (e) {} });
    ta.addEventListener('scroll', () => { work.querySelector('#edLines').scrollTop = ta.scrollTop; });
    ta.addEventListener('keydown', (e) => {
      if (e.key === 'Tab') { e.preventDefault(); insertAtCursor(ta, st.lang === 'py' ? '    ' : '  '); }
      else if (e.key === 'Enter') {
        const before = ta.value.slice(0, ta.selectionStart); const line = before.split('\n').pop();
        let ind = (line.match(/^\s*/) || [''])[0];
        if (/[{:(\[]\s*$/.test(line)) ind += st.lang === 'py' ? '    ' : '  ';
        e.preventDefault(); insertAtCursor(ta, '\n' + ind);
      } else if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); runTests(); }
    });
    work.querySelector('.seg').addEventListener('click', (e) => { const b = e.target.closest('[data-l]'); if (!b) return; st.lang = b.dataset.l; $$('.seg button', work).forEach(x => x.classList.toggle('on', x === b)); loadCode(); });
    loadCode();
    foot.innerHTML = `<span class="dim" style="margin-right:auto;align-self:center">Ctrl/⌘+Enter — testlarni ishga tushirish</span><button class="btn btn-soft" id="prRun">${ico('play')}Testlar</button><button class="btn btn-primary" id="prSubmit" ${solved || blocked ? 'disabled' : ''}>${ico('send')}Topshirish</button>`;
    const con = work.querySelector('#prCon');
    const runTests = async () => {
      const btn = m.querySelector('#prRun'); btn.disabled = true; btn.innerHTML = '<span class="spinner"></span>';
      $$('.test', work).forEach(t => { t.className = 'test run'; t.querySelector('.t-got').textContent = ''; });
      const res = await runCode(st.lang, ta.value, p.fn || 'solve', (p.tests || []).map(t => t.args));
      btn.disabled = false; btn.innerHTML = `${ico('play')}Testlar`;
      showRun(res);
      return res;
    };
    const showRun = (res) => {
      if (res.fatal) {
        con.classList.remove('hidden');
        con.textContent = explainErr(res.fatal, p.fn || 'solve', st.lang) + (res.logs && res.logs.length ? '\n\n' + res.logs.join('\n') : '');
        $$('.test', work).forEach(t => t.className = 'test fail'); return false;
      }
      let allOk = true;
      (p.tests || []).forEach((t, i) => {
        const r = res.results[i] || {}; const el = work.querySelector(`.test[data-i="${i}"]`);
        const ok = r.ok && r.value === JSON.stringify(t.expected);
        if (!ok) allOk = false;
        el.className = 'test ' + (ok ? 'pass' : 'fail');
        el.querySelector('.t-ico').innerHTML = ico(ok ? 'check' : 'close');
        el.querySelector('.t-got').textContent = r.ok ? (ok ? `OK ${r.ms != null ? r.ms.toFixed(1) + ' ms' : ''}` : `olindi: ${r.value}`) : `xato: ${r.error}`;
      });
      const rs = res.results || [];
      const noReturn = rs.length && rs.every(r => r.ok && r.value === 'null') && (p.tests || []).some(t => t.expected !== null);
      const firstErr = rs.find(r => !r.ok);
      const hint = allOk ? '' : noReturn ? "Funksiya hech narsa qaytarmadi. Javobni print() bilan chiqarmang — return bilan qaytaring."
        : firstErr ? explainErr(firstErr.error, p.fn || 'solve', st.lang) : '';
      const lines = [...(hint ? ['Maslahat: ' + hint] : []), ...(res.logs || [])];
      con.classList.toggle('hidden', !lines.length); con.textContent = lines.join('\n');
      return allOk;
    };
    m.querySelector('#prRun').addEventListener('click', runTests);
    m.querySelector('#prSubmit').addEventListener('click', async () => {
      const res = await runTests();
      if (!showRun(res)) return toast('Avval barcha testlardan o\'ting', '', 'err');
      const fin = await runCode(st.lang, ta.value, p.fn || 'solve', [p.finalArgs || []]);
      if (fin.fatal || !fin.results[0] || !fin.results[0].ok) return toast('Yakuniy tekshiruvda xato', fin.fatal || (fin.results[0] && fin.results[0].error) || '', 'err');
      submitAnswer(p, fin.results[0].value, m, contest);
    });
  }
}

/* xatoni yangi boshlovchiga tushunarli qilib tushuntirish */
function explainErr(msg, fn, lang) {
  const m = String(msg || '');
  const sig = lang === 'py' ? `def ${fn}(...):` : `function ${fn}(...) { }`;
  if (m === 'NOFN' || m.includes(`name '${fn}' is not defined`) || m.includes(`${fn} is not defined`))
    return `"${fn}" funksiyasi topilmadi. Kodni aynan ${sig} ko'rinishida yozing — tizim uni o'zi chaqiradi va ma'lumotni argument qilib beradi.`;
  if (/EOFError|reading a line|prompt is not defined|readline/i.test(m))
    return `input() / prompt() ishlatilmaydi. Ma'lumot ${fn}(...) funksiyasiga argument bo'lib keladi, javobni return bilan qaytaring.`;
  return m;
}

/* ---------------- kodni xavfsiz ishga tushirish (Web Worker) ---------------- */
let PY_WORKER = null, PY_READY = null;
function runCode(lang, code, fn, cases) {
  return lang === 'py' ? runPy(code, fn, cases) : runJs(code, fn, cases);
}
function runJs(code, fn, cases) {
  return new Promise((resolve) => {
    const harness = `
const __logs = [];
console.log = (...a) => __logs.push(a.map(x => typeof x === 'string' ? x : JSON.stringify(x)).join(' '));
console.error = console.warn = console.info = console.log;
self.onmessage = (e) => {
  const out = [];
  try {
    if (typeof ${/^[A-Za-z_$][\w$]*$/.test(fn) ? fn : 'solve'} !== 'function') throw new Error('NOFN');
    for (const args of e.data) {
      const t0 = performance.now();
      try { const r = ${/^[A-Za-z_$][\w$]*$/.test(fn) ? fn : 'solve'}(...args); out.push({ ok: true, value: JSON.stringify(r === undefined ? null : r), ms: performance.now() - t0 }); }
      catch (err) { out.push({ ok: false, error: String(err && err.message || err) }); }
    }
    self.postMessage({ results: out, logs: __logs.slice(0, 50) });
  } catch (err) { self.postMessage({ fatal: String(err && err.message || err), logs: __logs }); }
};`;
    let url, w;
    const done = (r) => { try { w && w.terminate(); } catch (e) {} if (url) URL.revokeObjectURL(url); resolve(r); };
    try {
      url = URL.createObjectURL(new Blob([code + '\n;\n' + harness], { type: 'text/javascript' }));
      w = new Worker(url);
    } catch (e) { return done({ fatal: 'Ishga tushirib bo\'lmadi: ' + e.message }); }
    const t = setTimeout(() => done({ fatal: "Vaqt tugadi (3 soniya) — cheksiz sikl bo'lishi mumkin" }), 3000);
    w.onmessage = (e) => { clearTimeout(t); done(e.data); };
    w.onerror = (e) => { clearTimeout(t); e.preventDefault(); done({ fatal: 'Sintaksis xatosi: ' + (e.message || '') + (e.lineno ? ` (qator ${e.lineno})` : '') }); };
    w.postMessage(JSON.parse(JSON.stringify(cases)));
  });
}
function runPy(code, fn, cases) {
  return new Promise((resolve) => {
    if (!PY_WORKER) {
      const src = `
importScripts('https://cdn.jsdelivr.net/pyodide/v0.26.4/full/pyodide.js');
let py = null;
self.onmessage = async (e) => {
  const { code, fn, cases } = e.data;
  try {
    if (!py) { py = await loadPyodide(); }
    const logs = [];
    py.setStdout({ batched: (s) => logs.push(s) });
    py.setStdin({ stdin: () => undefined });
    const ns = py.toPy({});
    ns.set('__cases', JSON.stringify(cases));
    await py.runPythonAsync(code, { globals: ns });
    if (!ns.has(fn)) { ns.destroy(); self.postMessage({ fatal: 'NOFN', logs: logs.slice(0, 50) }); return; }
    const res = await py.runPythonAsync(\`
import json as __j, time as __t
__out = []
for __a in __j.loads(__cases):
    __s = __t.perf_counter()
    try:
        __r = \${fn}(*__a)
        if isinstance(__r, float) and __r.is_integer(): __r = int(__r)
        if isinstance(__r, tuple): __r = list(__r)
        __out.append({'ok': True, 'value': __j.dumps(__r, separators=(',', ':'), ensure_ascii=False), 'ms': (__t.perf_counter() - __s) * 1000})
    except Exception as __e:
        __out.append({'ok': False, 'error': type(__e).__name__ + ': ' + str(__e)})
__j.dumps(__out)
\`, { globals: ns });
    ns.destroy();
    self.postMessage({ results: JSON.parse(res), logs: logs.slice(0, 50) });
  } catch (err) { self.postMessage({ fatal: String(err && err.message || err).split('\\n').slice(-3).join('\\n') }); }
};`;
      try { PY_WORKER = new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' }))); }
      catch (e) { return resolve({ fatal: 'Python ishga tushmadi' }); }
      toast('Python yuklanmoqda…', "Birinchi marta 10–20 soniya ketishi mumkin", '');
    }
    const w = PY_WORKER;
    const t = setTimeout(() => { try { w.terminate(); } catch (e) {} PY_WORKER = null; resolve({ fatal: "Vaqt tugadi — cheksiz sikl bo'lishi mumkin" }); }, PY_READY ? 8000 : 60000);
    w.onmessage = (e) => { clearTimeout(t); PY_READY = true; resolve(e.data); };
    w.onerror = (e) => { clearTimeout(t); e.preventDefault(); try { w.terminate(); } catch (er) {} PY_WORKER = null; resolve({ fatal: 'Python yuklanmadi (internetni tekshiring)' }); };
    w.postMessage({ code, fn: /^[A-Za-z_]\w*$/.test(fn) ? fn : 'solve', cases: JSON.parse(JSON.stringify(cases)) });
  });
}

/* ---------------- javobni topshirish (to'g'riligini Firestore qoidalari tekshiradi) ---------------- */
async function submitAnswer(p, answer, modal, contest) {
  const statusEl = modal.querySelector('#prStatus');
  const btn = modal.querySelector('#prSubmit');
  btn.disabled = true;
  const me = S.me.username;
  const lv = LEVELS_A[p.level] || LEVELS_A.easy;
  const points = p.points || lv.pts;
  try {
    if (contest) {
      const cid = contest.id;
      const key = `c_${cid}_${p.id}`;
      const tries = (await getTries(key)) + 1;
      if (tries > (MAX_TRIES[p.kind] || 3)) throw new Error('no-tries');
      await bumpTries(key, tries);
      const b = db.batch();
      b.set(db.collection('contestSolves').doc(`${cid}_${me}_${p.id}`), { cid, uid: me, pid: p.id, answer, ts: now() });
      b.set(db.collection('contests').doc(cid).collection('entries').doc(me), { score: FV.increment(points), solved: FV.arrayUnion(p.id), lastSolve: p.id, lastAt: now() }, { merge: true });
      await b.commit();
      contest.entry = { ...(contest.entry || {}), score: (contest.entry && contest.entry.score || 0) + points, solved: [...((contest.entry && contest.entry.solved) || []), p.id] };
    } else {
      const tries = (await getTries(p.id)) + 1;
      if (tries > (MAX_TRIES[p.kind] || 3)) throw new Error('no-tries');
      await bumpTries(p.id, tries);
      const b = db.batch();
      b.set(db.collection('arenaSolves').doc(`${me}_${p.id}`), { uid: me, pid: p.id, answer, ts: now() });
      b.set(db.collection('arenaStats').doc(me), { pts: FV.increment(points), solved: FV.increment(1), vcEarned: FV.increment(p.reward || 0), lastSolve: p.id, name: S.me.name }, { merge: true });
      if ((p.reward || 0) > 0) b.set(db.collection('perks').doc(me), { vc: FV.increment(p.reward), lastSolve: p.id }, { merge: true });
      await b.commit();
      ARENA.solved.add(p.id);
      ARENA.stats = { ...ARENA.stats, pts: (ARENA.stats.pts || 0) + points, solved: (ARENA.stats.solved || 0) + 1, vcEarned: (ARENA.stats.vcEarned || 0) + (p.reward || 0) };
    }
    statusEl.innerHTML = `<div class="ok-box big">${ico('check')}<div><b>To'g'ri!</b><span>+${points} ball${!contest && p.reward ? ` · +${p.reward} VC balansingizga qo'shildi` : ''}</span></div></div>`;
    statusEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    celebrate();
    const el = $('#arStats'); if (el) el.innerHTML = arStatsHtml();
    if (S.tab === 'arena') renderArenaBody();
  } catch (e) {
    if (e.message === 'no-tries') { statusEl.innerHTML = `<div class="bad-box">${ico('ban')}Urinishlar tugadi. Boshqa masalani sinab ko'ring.</div>`; return; }
    const denied = e && (e.code === 'permission-denied' || /permission/i.test(e.message || ''));
    if (denied) {
      const used = ARENA.tries[triesKey(p.id, contest)] || 0, max = MAX_TRIES[p.kind] || 3;
      const left = ` · Qolgan urinishlar: ${Math.max(0, max - used)}`;
      statusEl.innerHTML = `<div class="bad-box">${ico('close')}Noto'g'ri javob${contest && !contestLive(contest) ? ' (yoki musobaqa vaqti tugagan)' : ''}${left}</div>`;
      tone(300, 0, .2, .07);
      btn.disabled = !(used < max && (!contest || contestLive(contest)));
    } else { console.error(e); statusEl.innerHTML = `<div class="bad-box">${ico('wifiOff')}Yuborib bo'lmadi. Internetni tekshiring.</div>`; btn.disabled = false; }
  }
}

/* ---------------- reyting ---------------- */
async function renderRating(box) {
  box.innerHTML = '<div class="skel-row"></div><div class="skel-row"></div>';
  try {
    const qs = await db.collection('arenaStats').orderBy('pts', 'desc').limit(50).get();
    const rows = qs.docs.map(d => ({ id: d.id, ...d.data() }));
    await getUsers(rows.map(r => r.id));
    box.innerHTML = rows.length ? `<div class="rank-list">${rows.map((r, i) => {
      const u = S.users[r.id] || { username: r.id, name: r.name || r.id };
      return `<div class="rank ${r.id === S.me.username ? 'me' : ''}"><span class="rk rk-${i + 1}">${i < 3 ? medalImg(i) : i + 1}</span>${avatar(u, 'sm')}<div class="meta" data-act="user" data-u="${esc(r.id)}">${nameHtml(u)}<div class="dim">${r.solved || 0} ta masala</div></div><b>${fmtNum(r.pts || 0)}</b></div>`;
    }).join('')}</div>` : emptyHtml('trend', "Reyting hali bo'sh", "Birinchi masalani yeching va reytingda birinchi bo'ling!");
  } catch (e) { box.innerHTML = emptyHtml('wifiOff', 'Yuklanmadi', ''); }
}

/* ---------------- MUSOBAQA ---------------- */
function contestLive(c) { const t = now(); return c && t >= c.startAt && t <= c.endAt; }
function fmtLeft(ms) {
  if (ms <= 0) return '0:00';
  const s = Math.floor(ms / 1000), d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60), sec = s % 60;
  if (d) return `${d} kun ${h} soat`;
  return `${h ? h + ':' : ''}${String(m).padStart(h ? 2 : 1, '0')}:${String(sec).padStart(2, '0')}`;
}
let CONTEST_UNSUB = null, CONTEST_TICK = null;
function startContestWatcher() {
  if (CONTEST_UNSUB) return;
  CONTEST_UNSUB = db.collection('contests').where('endAt', '>', now() - 7 * 86400000).orderBy('endAt', 'asc').limit(10).onSnapshot(qs => {
    ARENA.contests = qs.docs.map(d => ({ id: d.id, ...d.data() }));
    pickContest();
    renderAsideContest();
    if (S.tab === 'arena' && ARENA.tab === 'contest') renderArenaBody();
  }, () => {});
  clearInterval(CONTEST_TICK);
  CONTEST_TICK = setInterval(() => { pickContest(); renderAsideContest(true); const t = $('#ctTimer'); if (t && ARENA.contest) t.textContent = contestTimerText(ARENA.contest); }, 1000);
}
function pickContest() {
  const t = now();
  const live = ARENA.contests.find(c => t >= c.startAt && t <= c.endAt);
  const next = ARENA.contests.filter(c => c.startAt > t).sort((a, b) => a.startAt - b.startAt)[0];
  const prevId = ARENA.contest && ARENA.contest.id;
  ARENA.contest = live || next || null;
  if (ARENA.contest && prevId === ARENA.contest.id) return;
}
function contestTimerText(c) {
  const t = now();
  if (t < c.startAt) return 'Boshlanishiga ' + fmtLeft(c.startAt - t);
  if (t <= c.endAt) return 'Tugashiga ' + fmtLeft(c.endAt - t);
  return 'Tugadi';
}
function renderAsideContest(tickOnly) {
  const el = $('#asideContest'); if (!el) return;
  const c = ARENA.contest;
  if (!c) { el.innerHTML = ''; el.classList.add('hidden'); return; }
  el.classList.remove('hidden');
  if (tickOnly && el.dataset.cid === c.id && el.dataset.live === String(contestLive(c))) { const tm = el.querySelector('.ac-time'); if (tm) tm.textContent = contestTimerText(c); return; }
  el.dataset.cid = c.id; el.dataset.live = String(contestLive(c));
  const live = contestLive(c);
  el.innerHTML = `<div class="aside-contest ${live ? 'live' : ''}" data-act="nav-contest">
    <div class="ac-top">${live ? '<span class="live-dot"></span>JONLI' : `${ico('calendar')}Tez orada`}<span class="ac-time">${contestTimerText(c)}</span></div>
    <h4>${ico('trophy2')}${esc(c.title)}</h4>
    <p>${(c.prizes || []).filter(Boolean).length ? `Sovrinlar: ${(c.prizes || []).filter(Boolean).map((p, i) => medalImg(i) + ' ' + p + ' VC').join(' · ')}` : esc(c.desc || 'Arena musobaqasi')}</p>
    <button class="btn btn-sm ${live ? 'btn-gold' : 'btn-ghost'}">${live ? 'Qatnashish' : 'Batafsil'}</button></div>`;
}
act('nav-contest', () => { ARENA.tab = 'contest'; go('arena', 'c:' + (ARENA.contest ? ARENA.contest.id : '')); });
async function renderContestTab(box) {
  const c = ARENA.contest;
  const past = ARENA.contests.filter(x => x.endAt < now()).sort((a, b) => b.endAt - a.endAt);
  if (!c && !past.length) { box.innerHTML = emptyHtml('trophy2', "Hozircha musobaqa yo'q", "Administrator yangi musobaqa e'lon qilganda shu yerda va o'ng panelda paydo bo'ladi."); return; }
  let html = '';
  if (c) {
    const live = contestLive(c);
    let entry = null;
    try { const s = await db.collection('contests').doc(c.id).collection('entries').doc(S.me.username).get(); entry = s.exists ? s.data() : null; } catch (e) {}
    c.entry = entry;
    const probs = (c.problems || []).map(id => (ARENA.allProblems || []).find(p => p.id === id)).filter(Boolean);
    html += `<div class="contest-card ${live ? 'live' : ''}">
      <div class="cc-head"><div><div class="cc-kick">${live ? '<span class="live-dot"></span>Jonli musobaqa' : 'Kelgusi musobaqa'}</div><h2>${esc(c.title)}</h2><p>${richText(c.desc || '')}</p></div>
        <div class="cc-timer"><span id="ctTimer">${contestTimerText(c)}</span><small>${fmtDate(c.startAt, true)} ${fmtTime(c.startAt)} – ${fmtTime(c.endAt)}</small></div></div>
      <div class="cc-prizes">${(c.prizes || []).map((p, i) => p ? `<div class="prize p${i + 1}"><span>${medalImg(i)}</span><b>${p} VC</b><small>${i + 1}-o'rin</small></div>` : '').join('')}</div>
      ${live ? (entry ? `<div class="cc-me">Sizning ballingiz: <b>${entry.score || 0}</b> · Yechilgan: ${(entry.solved || []).length}/${probs.length}</div>
        <div class="pr-list">${probs.map(p => { const done = (entry.solved || []).includes(p.id); return problemCard({ ...p, reward: 0 }).replace('data-act="ar-open"', 'data-act="ct-open"').replace(done ? 'pr-card ' : 'pr-card', done ? 'pr-card done ' : 'pr-card'); }).join('')}</div>`
        : `<button class="btn btn-gold btn-lg" data-act="ct-join" data-id="${esc(c.id)}">${ico('trophy2')}Musobaqaga qo'shilish</button>`)
        : `<div class="cc-wait">${ico('clock')}Musobaqa boshlanganda masalalar shu yerda ochiladi. ${probs.length ? probs.length + ' ta masala.' : ''}</div>`}
      <div class="sec-title">Jonli reyting</div><div id="ctBoard"><div class="skel-row"></div></div>
    </div>`;
    box.innerHTML = html + pastHtml(past);
    loadContestBoard(c.id, $('#ctBoard'));
  } else box.innerHTML = pastHtml(past);
}
function pastHtml(past) {
  if (!past.length) return '';
  return `<div class="sec-title">O'tgan musobaqalar</div>${past.map(c => `<div class="past-ct" data-act="ct-board" data-id="${esc(c.id)}"><b>${esc(c.title)}</b><span class="dim">${fmtDate(c.endAt, true)}</span>${c.awarded ? `<span class="chip on-green">${ico('check')}Sovrinlar berildi</span>` : ''}</div>`).join('')}`;
}
async function loadContestBoard(cid, box) {
  if (!box) return [];
  try {
    const qs = await db.collection('contests').doc(cid).collection('entries').orderBy('score', 'desc').limit(30).get();
    const rows = qs.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => (b.score || 0) - (a.score || 0) || (a.lastAt || 0) - (b.lastAt || 0));
    await getUsers(rows.map(r => r.id));
    box.innerHTML = rows.length ? `<div class="rank-list">${rows.map((r, i) => { const u = S.users[r.id] || { username: r.id, name: r.id }; return `<div class="rank ${r.id === S.me.username ? 'me' : ''}"><span class="rk">${i < 3 ? medalImg(i) : i + 1}</span>${avatar(u, 'sm')}<div class="meta">${nameHtml(u)}<div class="dim">${(r.solved || []).length} ta yechim</div></div><b>${r.score || 0}</b></div>`; }).join('')}</div>` : '<p class="muted">Hali qatnashchilar yo\'q</p>';
    return rows;
  } catch (e) { box.innerHTML = '<p class="muted">Yuklanmadi</p>'; return []; }
}
act('ct-join', async (el) => {
  try { await db.collection('contests').doc(el.dataset.id).collection('entries').doc(S.me.username).set({ score: 0, solved: [], joinedAt: now(), lastAt: now() }); toast("Musobaqaga qo'shildingiz! Omad", '', 'ok'); renderArenaBody(); }
  catch (e) { toast("Qo'shilib bo'lmadi", '', 'err'); }
});
act('ct-open', (el) => { if (!ARENA.contest || !contestLive(ARENA.contest)) return toast('Musobaqa vaqti emas', '', 'err'); openProblem(el.dataset.id, ARENA.contest); });
act('ct-board', async (el) => {
  const c = ARENA.contests.find(x => x.id === el.dataset.id); if (!c) return;
  const m = openModal(`${modalHead(c.title)}<div class="modal-body"><div id="pcb"><div class="skel-row"></div></div></div>`);
  loadContestBoard(c.id, m.querySelector('#pcb'));
});
