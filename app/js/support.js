/* =====================================================================
   Forum — Yordam markazi (support)
   support/{id} = { username?, name, contact, category, message, status:'new'|'open'|'closed',
                    reply?, createdAt, updatedAt, via:'app'|'site' }
   ===================================================================== */
const SUPPORT_CATS = [
  ['blocked', "Akkauntim cheklangan / bloklangan"], ['login', "Kira olmayapman / parol"], ['premium', 'Premium va VC'],
  ['arena', 'Arena va musobaqalar'], ['bug', 'Xatolik (bag) topdim'], ['report', "Foydalanuvchi ustidan shikoyat"],
  ['idea', 'Taklif / g\'oya'], ['other', 'Boshqa']
];
const SUPPORT_CAT_MAP = Object.fromEntries(SUPPORT_CATS);
const SUPPORT_STATUS = { new: ['Yangi', 'on-blue'], open: ["Ko'rib chiqilmoqda", 'prem'], closed: ['Hal qilindi', 'on-green'] };

act('support', (el) => openSupport(el.dataset.cat));
async function openSupport(cat) {
  const m = openModal(`${modalHead('Yordam markazi')}<div class="modal-body">
    <div class="sup-hero">${ico('help')}<div><b>Sizga qanday yordam bera olamiz?</b><span>Murojaatingiz to'g'ridan-to'g'ri administratorga boradi. Javob shu yerda va "Faollik" da ko'rinadi.</span></div></div>
    <div class="tabs" id="supTabs"><button class="on" data-st="new">Yangi murojaat</button><button data-st="mine">Mening murojaatlarim</button></div>
    <div id="supBody"></div></div>`, 'lg');
  const body = m.querySelector('#supBody');
  const drawNew = () => {
    body.innerHTML = `<div class="sup-cats">${SUPPORT_CATS.map(([k, n]) => `<button class="${(cat || 'other') === k ? 'on' : ''}" data-c="${k}">${esc(n)}</button>`).join('')}</div>
      <label class="fld"><span>Xabaringiz</span><textarea id="supMsg" maxlength="2000" placeholder="Muammoni batafsil yozing: nima bo'ldi, qachon, qaysi qurilmada…"></textarea></label>
      <label class="fld"><span>Qo'shimcha aloqa (ixtiyoriy)</span><input id="supContact" maxlength="80" placeholder="Telegram @username yoki email" value="${esc(S.me.contact || '')}"></label>
      <button class="btn btn-primary btn-lg" id="supSend">${ico('send')}Yuborish</button>`;
    let c = cat || 'other';
    body.querySelector('.sup-cats').addEventListener('click', (e) => { const b = e.target.closest('[data-c]'); if (!b) return; c = b.dataset.c; $$('.sup-cats button', body).forEach(x => x.classList.toggle('on', x === b)); });
    body.querySelector('#supSend').addEventListener('click', async () => {
      const msg = body.querySelector('#supMsg').value.trim();
      if (msg.length < 10) return toast("Batafsilroq yozing", "Kamida 10 ta belgi", 'err');
      const btn = body.querySelector('#supSend'); btn.disabled = true;
      try {
        const ref = await db.collection('support').add({ username: S.me.username, name: S.me.name, contact: body.querySelector('#supContact').value.trim().slice(0, 80), category: c, message: msg.slice(0, 2000), status: 'new', reply: '', createdAt: now(), updatedAt: now(), via: 'app' });
        body.innerHTML = `<div class="ok-box big">${ico('check')}<div><b>Murojaat yuborildi ✅</b><span>Raqami: <code class="ic">${esc(ref.id.slice(0, 8))}</code>. Administrator tez orada javob beradi.</span></div></div>`;
      } catch (e) { btn.disabled = false; toast('Yuborilmadi', 'Internetni tekshiring', 'err'); }
    });
  };
  const drawMine = async () => {
    body.innerHTML = '<div class="skel-row"></div>';
    try {
      const qs = await db.collection('support').where('username', '==', S.me.username).limit(50).get();
      const list = qs.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => b.createdAt - a.createdAt);
      body.innerHTML = list.length ? list.map(t => ticketHtml(t, false)).join('') : emptyHtml('help', "Murojaatlar yo'q", '');
    } catch (e) { body.innerHTML = emptyHtml('wifiOff', 'Yuklanmadi', ''); }
  };
  m.querySelector('#supTabs').addEventListener('click', (e) => { const b = e.target.closest('[data-st]'); if (!b) return; $$('#supTabs button').forEach(x => x.classList.toggle('on', x === b)); b.dataset.st === 'new' ? drawNew() : drawMine(); });
  drawNew();
}
function ticketHtml(t, adminView) {
  const st = SUPPORT_STATUS[t.status] || SUPPORT_STATUS.new;
  return `<div class="ticket" data-tid="${esc(t.id)}">
    <div class="tk-head"><span class="chip ${st[1]}">${st[0]}</span><b>${esc(SUPPORT_CAT_MAP[t.category] || t.category)}</b><span class="dim">${fmtDate(t.createdAt)} ${fmtTime(t.createdAt)}</span>${adminView ? `<span class="dim">· ${t.username ? `<a href="#" data-act="user" data-u="${esc(t.username)}">@${esc(t.username)}</a>` : esc(t.name || 'Mehmon')} ${t.contact ? '· ' + esc(t.contact) : ''} · ${t.via === 'site' ? 'sayt' : 'ilova'}</span>` : ''}</div>
    <div class="tk-msg">${esc(t.message)}</div>
    ${t.reply ? `<div class="tk-reply">${ico('shield')}<div><b>Administrator javobi</b><span>${esc(t.reply)}</span></div></div>` : ''}
    ${adminView ? `<div class="tk-acts"><textarea class="inp" placeholder="Javob yozing…" data-reply="${esc(t.id)}">${esc(t.reply || '')}</textarea>
      <div class="row gap"><button class="btn btn-primary btn-sm" data-act="adm-reply" data-id="${esc(t.id)}">Javob yuborish</button>
      <button class="btn btn-soft btn-sm" data-act="adm-tstatus" data-id="${esc(t.id)}" data-s="open">Ko'rib chiqilmoqda</button>
      <button class="btn btn-soft btn-sm" data-act="adm-tstatus" data-id="${esc(t.id)}" data-s="closed">Hal qilindi</button>
      ${t.username ? `<button class="btn btn-ghost btn-sm" data-act="dm" data-u="${esc(t.username)}">${ico('chat')}Yozish</button>` : ''}</div></div>` : ''}
  </div>`;
}
