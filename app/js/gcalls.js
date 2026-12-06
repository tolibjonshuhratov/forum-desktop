/* =====================================================================
   Forum — GURUH OVOZLI / VIDEO CHATI (Telegram'dagi "Voice chat" kabi)
   groups/{g}/call/live = { active, by, video, startedAt, endedAt,
                            parts:{u:{j,hb,mic,cam,scr,sess}}, hands:{u:ts},
                            muted:{u:true}, kicked:{u:ts}, muteAll }
   groups/{g}/call/live/sig/{id} = { from, to, sess, kind:'offer'|'answer'|'ice', sdp|c, ts }
   Ulanish: "mesh" — har bir ishtirokchi bilan to'g'ridan-to'g'ri (10 kishigacha).
   Yangi qo'shilgan odam hammaga taklif (offer) yuboradi — to'qnashuv bo'lmaydi.
   Boshqaruv: chatni boshlagan odam va "ovozli chat" huquqli adminlar.
   ===================================================================== */
const GC = { gid: null, g: null, live: null, sess: null, local: null, mic: true, cam: false, scr: false, camTrack: null, scrTrack: null,
  peers: {}, unsubLive: null, unsubSig: null, hbTimer: null, startedAt: 0, timer: null, mini: false, speakT: null, analysers: {}, ac: null, barUnsub: null, barGid: null, barLive: null };
const GC_MAX = 10;
const gcRef = (gid) => db.collection('groups').doc(gid).collection('call').doc('live');
function gcAlive(p) { return p && now() - (p.hb || p.j || 0) < 65000; }
function gcParts(live) { return Object.entries((live && live.parts) || {}).filter(([, p]) => gcAlive(p)); }
function gcIsMgr(g, live, u) { u = u || S.me.username; return !!g && ((live && live.by === u) || gRight(g, 'calls', u)); }

/* ---------------- chat sarlavhasidagi banner ---------------- */
function renderGroupCallBar() {
  const g = activeGroup();
  if (!g) { if (GC.barUnsub) { GC.barUnsub(); GC.barUnsub = null; GC.barGid = null; } return; }
  if (GC.barGid !== g.id) {
    if (GC.barUnsub) GC.barUnsub();
    GC.barGid = g.id; GC.barLive = null;
    GC.barUnsub = gcRef(g.id).onSnapshot(s => { GC.barLive = s.exists ? s.data() : null; drawCallBar(); }, () => {});
  }
  drawCallBar();
}
function drawCallBar() {
  const bar = $('#gcallBar'); if (!bar) return;
  const live = GC.barLive;
  const parts = gcParts(live);
  if (!live || !live.active || (!parts.length && GC.gid !== GC.barGid)) { bar.innerHTML = ''; return; }
  const inIt = GC.gid === GC.barGid;
  getUsers(parts.map(([u]) => u));
  bar.innerHTML = `<div class="gcall-bar ${live.video ? 'vid' : ''}"><span class="gb-wave"><i></i><i></i><i></i></span>
    <div class="grow"><b>${live.video ? 'Video chat' : 'Ovozli chat'}</b><span>${parts.length} ishtirokchi${parts.length ? ' · ' + parts.slice(0, 3).map(([u]) => esc(uFirst(u))).join(', ') : ''}</span></div>
    <span class="stack">${parts.slice(0, 4).map(([u]) => avatar(S.users[u] || { username: u, name: u }, 'xs', { noLink: true })).join('')}</span>
    <button class="btn ${inIt ? 'btn-soft' : 'btn-primary'} btn-sm" data-act="${inIt ? 'gcall-show' : 'gcall-join'}">${inIt ? 'Ochish' : "Qo'shilish"}</button></div>`;
}
act('gcall-start', (el) => gcallJoin(CHAT.active.id, el.dataset.video === '1'));
act('gcall-join', () => gcallJoin(CHAT.active.id, false));
act('gcall-show', () => { GC.mini = false; renderGc(); });

/* ---------------- qo'shilish / boshlash ---------------- */
async function gcallJoin(gid, video) {
  if (typeof featureOn === 'function' && !featureOn('groupCalls')) return toast("Guruh qo'ng'iroqlari vaqtincha o'chirilgan", '', 'err');
  if (GC.gid) { if (GC.gid === gid) { GC.mini = false; return renderGc(); } return toast('Siz boshqa ovozli chatdasiz', 'Avval undan chiqing', 'err'); }
  if (typeof CALL !== 'undefined' && CALL.id) return toast("Avval joriy qo'ng'iroqni tugating", '', 'err');
  const gs = await db.collection('groups').doc(gid).get().catch(() => null);
  if (!gs || !gs.exists) return;
  const g = { id: gid, ...gs.data() };
  const ref = gcRef(gid);
  let live = null;
  try { const s = await ref.get(); live = s.exists ? s.data() : null; } catch (e) {}
  const running = live && live.active && gcParts(live).length;
  if (running && gcParts(live).length >= GC_MAX && !gcParts(live).some(([u]) => u === S.me.username)) return toast("Chat to'la", `Ko'pi bilan ${GC_MAX} kishi`, 'err');
  if (live && (live.kicked || {})[S.me.username] && running && now() - live.kicked[S.me.username] < 3600000 && !gcIsMgr(g, live)) return toast('Siz bu chatdan chiqarilgansiz', '', 'err');
  if (!running) {
    const ok = await confirmDialog({ title: video ? 'Video chat boshlansinmi?' : 'Ovozli chat boshlansinmi?', text: "Guruh a'zolari qo'shila oladi. Siz chatni boshqarasiz: mikrofonni o'chirish, chiqarish va yakunlash.", ok: 'Boshlash' });
    if (!ok) return;
  }
  // media
  try { if (DESKTOP && DESKTOP.askMedia) await DESKTOP.askMedia('microphone'); } catch (e) {}
  try {
    GC.local = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }, video: false });
  } catch (e) { return toast("Mikrofonga ruxsat yo'q", 'Tizim sozlamalaridan ruxsat bering', 'err'); }
  GC.gid = gid; GC.g = g; GC.sess = Math.random().toString(36).slice(2, 10); GC.mic = true; GC.cam = false; GC.scr = false; GC.peers = {}; GC.mini = false;
  const me = S.me.username;
  const part = { j: now(), hb: now(), mic: true, cam: false, scr: false, sess: GC.sess };
  try {
    if (!running) {
      await ref.set({ active: true, by: me, video: !!video, startedAt: now(), endedAt: 0, parts: { [me]: part }, hands: {}, muted: {}, kicked: {}, muteAll: false });
      systemMsg(gid, `${S.me.name} ${video ? 'video' : 'ovozli'} chat boshladi`);
      groupLog(gid, 'call', '', video ? 'video' : 'ovozli');
      pushGroupPreview(gid, video ? 'Video chat boshlandi' : 'Ovozli chat boshlandi');
    } else {
      await ref.update({ ['parts.' + me]: part });
    }
  } catch (e) { console.warn(e); gcCleanup(); return toast("Qo'shilib bo'lmadi", e.code === 'permission-denied' ? "Ruxsat yo'q" : '', 'err'); }
  GC.startedAt = now();
  GC.hbTimer = setInterval(() => { if (GC.gid) ref.update({ ['parts.' + me + '.hb']: now() }).catch(() => {}); }, 20000);
  GC.unsubLive = ref.onSnapshot(s => onLive(s.exists ? s.data() : null), () => {});
  GC.unsubSig = ref.collection('sig').where('to', '==', me).onSnapshot(qs => {
    qs.docChanges().forEach(ch => { if (ch.type === 'added') { onSignal(ch.doc.data()); ch.doc.ref.delete().catch(() => {}); } });
  }, (e) => console.warn('sig', e));
  if (video) setTimeout(() => gcToggleCam(), 300);
  startSpeakMeter();
  addEventListener('beforeunload', gcBeforeUnload);
  renderGc();
}
function pushGroupPreview(gid, text) {
  const g = activeGroup() && activeGroup().id === gid ? CHAT.doc : GC.g;
  const upd = { lastMessage: text, lastTs: now(), lastFrom: S.me.username };
  ((g && g.members) || []).filter(u => u !== S.me.username).forEach(u => { upd['unread.' + u] = FV.increment(1); });
  db.collection('groups').doc(gid).update(upd).catch(() => {});
}
function gcBeforeUnload() { if (GC.gid) gcRef(GC.gid).update({ ['parts.' + S.me.username]: FV.delete() }); }

/* ---------------- holat o'zgarishi ---------------- */
function onLive(live) {
  if (!GC.gid) return;
  const me = S.me.username;
  GC.live = live;
  if (!live || !live.active) { toast('Chat yakunlandi', '', ''); return gcLeave(true); }
  const myPart = (live.parts || {})[me];
  if ((live.kicked || {})[me] && (!myPart || (live.kicked[me] > (myPart.j || 0)))) { toast('Sizni chatdan chiqarishdi', '', 'err'); return gcLeave(true); }
  if (!myPart) { return gcLeave(true); }
  // majburiy ovozsiz
  const forced = (live.muted || {})[me] || (live.muteAll && !gcIsMgr(GC.g, live));
  if (forced && GC.mic) { setMic(false); toast("Mikrofoningiz o'chirildi", 'Gapirish uchun qo\'l ko\'taring', ''); }
  // ulanishlar: men yangiroq bo'lsam — taklif yuboraman
  const parts = gcParts(live);
  const myJ = myPart.j || 0;
  parts.forEach(([u, p]) => {
    if (u === me) return;
    const peer = GC.peers[u];
    if (peer && peer.sess !== p.sess) { closePeer(u); }
    if (!GC.peers[u] && (p.j || 0) < myJ) createPeer(u, p.sess, true);
  });
  Object.keys(GC.peers).forEach(u => { if (!parts.some(([x]) => x === u)) closePeer(u); });
  // faqat haqiqiy o'zgarishda qayta chizamiz (yurak urishi — hb — hisobga olinmaydi)
  const sig = JSON.stringify([parts.map(([u, p]) => [u, p.mic, p.cam, p.scr, p.sess]), live.hands, live.muted, live.muteAll, live.by, live.video]);
  if (sig !== GC.sig) { GC.sig = sig; getUsers(parts.map(([u]) => u)).then(() => renderGc()); renderGc(); }
  drawCallBar();
}

/* ---------------- WebRTC ---------------- */
function createPeer(u, sess, initiator) {
  const pc = new RTCPeerConnection(ICE);
  const peer = { pc, sess, stream: new MediaStream(), videoTx: null, pendingIce: [], u };
  GC.peers[u] = peer;
  GC.local.getAudioTracks().forEach(t => pc.addTrack(t, GC.local));
  if (initiator) {
    peer.videoTx = pc.addTransceiver('video', { direction: 'sendrecv' });
    const vt = GC.scr ? GC.scrTrack : GC.cam ? GC.camTrack : null;
    if (vt) peer.videoTx.sender.replaceTrack(vt).catch(() => {});
  }
  pc.ontrack = (e) => { if (!peer.stream.getTracks().includes(e.track)) peer.stream.addTrack(e.track); attachPeerMedia(u); if (e.track.kind === 'audio') meterFor(u, peer.stream); };
  pc.onicecandidate = (e) => { if (e.candidate) sendSig(u, sess, 'ice', { c: e.candidate.toJSON() }); };
  pc.onconnectionstatechange = () => {
    if (!GC.peers[u] || GC.peers[u].pc !== pc) return;
    if (pc.connectionState === 'failed') { closePeer(u); const p = ((GC.live || {}).parts || {})[u]; if (p && (p.j || 0) < (((GC.live || {}).parts || {})[S.me.username] || {}).j) createPeer(u, p.sess, true); }
    renderGcTile(u);
  };
  if (initiator) {
    pc.createOffer().then(o => pc.setLocalDescription(o)).then(() => sendSig(u, sess, 'offer', { sdp: pc.localDescription.sdp })).catch(e => console.warn('offer', e));
  }
  return peer;
}
function sendSig(to, sess, kind, extra) {
  if (!GC.gid) return;
  gcRef(GC.gid).collection('sig').add({ from: S.me.username, to, sess, fs: GC.sess, kind, ts: now(), ...extra }).catch(() => {});
}
async function onSignal(d) {
  if (!GC.gid || !d || now() - (d.ts || 0) > 60000) return;
  if (d.sess !== GC.sess) return; // menga eski sessiya uchun
  const u = d.from;
  try {
    if (d.kind === 'offer') {
      if (GC.peers[u]) closePeer(u);
      const peer = createPeer(u, d.fs, false);
      await peer.pc.setRemoteDescription({ type: 'offer', sdp: d.sdp });
      // taklifdagi video kanalini ikki tomonlama qilamiz
      const tx = peer.pc.getTransceivers().find(t => t.receiver.track && t.receiver.track.kind === 'video');
      if (tx) { peer.videoTx = tx; tx.direction = 'sendrecv'; const vt = GC.scr ? GC.scrTrack : GC.cam ? GC.camTrack : null; if (vt) tx.sender.replaceTrack(vt).catch(() => {}); }
      const ans = await peer.pc.createAnswer();
      await peer.pc.setLocalDescription(ans);
      sendSig(u, d.fs, 'answer', { sdp: peer.pc.localDescription.sdp });
      flushIce(peer);
    } else if (d.kind === 'answer') {
      const peer = GC.peers[u]; if (!peer || peer.pc.signalingState !== 'have-local-offer') return;
      await peer.pc.setRemoteDescription({ type: 'answer', sdp: d.sdp });
      flushIce(peer);
    } else if (d.kind === 'ice') {
      const peer = GC.peers[u]; if (!peer) return;
      if (peer.pc.remoteDescription) await peer.pc.addIceCandidate(d.c).catch(() => {});
      else peer.pendingIce.push(d.c);
    }
  } catch (e) { console.warn('signal', e); }
}
function flushIce(peer) { const L = peer.pendingIce.splice(0); L.forEach(c => peer.pc.addIceCandidate(c).catch(() => {})); }
function closePeer(u) {
  const p = GC.peers[u]; if (!p) return;
  try { p.pc.close(); } catch (e) {}
  delete GC.peers[u];
  delete GC.analysers[u];
}

/* ---------------- media boshqaruvi ---------------- */
function setMic(on) {
  GC.mic = on;
  if (GC.local) GC.local.getAudioTracks().forEach(t => { t.enabled = on; });
  if (GC.gid) gcRef(GC.gid).update({ ['parts.' + S.me.username + '.mic']: on }).catch(() => {});
  renderGc();
}
act('gc-mic', () => {
  const live = GC.live || {};
  const forced = (live.muted || {})[S.me.username] || (live.muteAll && !gcIsMgr(GC.g, live));
  if (!GC.mic && forced) return toast("Admin mikrofoningizni o'chirgan", "Qo'l ko'taring — ruxsat berishsa gapira olasiz", 'err');
  setMic(!GC.mic);
});
async function setVideoTrack(track) {
  await Promise.all(Object.values(GC.peers).map(p => p.videoTx && p.videoTx.sender.replaceTrack(track).catch(() => {})));
}
async function gcToggleCam() {
  if (GC.cam) {
    if (GC.camTrack) GC.camTrack.stop(); GC.camTrack = null; GC.cam = false;
    if (!GC.scr) await setVideoTrack(null);
  } else {
    try {
      if (DESKTOP && DESKTOP.askMedia) await DESKTOP.askMedia('camera');
      const s = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 640 }, height: { ideal: 360 }, frameRate: { ideal: 20 } } });
      GC.camTrack = s.getVideoTracks()[0]; GC.cam = true;
      if (GC.scr) stopGcScreen(true);
      await setVideoTrack(GC.camTrack);
    } catch (e) { return toast("Kameraga ruxsat yo'q", '', 'err'); }
  }
  if (GC.gid) gcRef(GC.gid).update({ ['parts.' + S.me.username + '.cam']: GC.cam, ['parts.' + S.me.username + '.scr']: GC.scr }).catch(() => {});
  renderGc();
}
act('gc-cam', () => gcToggleCam());
async function stopGcScreen(silent) {
  if (GC.scrTrack) GC.scrTrack.stop(); GC.scrTrack = null; GC.scr = false;
  await setVideoTrack(GC.cam ? GC.camTrack : null);
  if (!silent && GC.gid) gcRef(GC.gid).update({ ['parts.' + S.me.username + '.scr']: false }).catch(() => {});
  renderGc();
}
act('gc-screen', async () => {
  if (GC.scr) return stopGcScreen();
  try {
    let track;
    if (DESKTOP && DESKTOP.screenSources) {
      const src = await pickScreenSource(); if (!src) return;
      const s = await navigator.mediaDevices.getUserMedia({ audio: false, video: { mandatory: { chromeMediaSource: 'desktop', chromeMediaSourceId: src, maxWidth: 1920, maxHeight: 1080, maxFrameRate: 15 } } });
      track = s.getVideoTracks()[0];
    } else { const s = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 15 }, audio: false }); track = s.getVideoTracks()[0]; }
    track.onended = () => stopGcScreen();
    GC.scrTrack = track; GC.scr = true;
    await setVideoTrack(track);
    gcRef(GC.gid).update({ ['parts.' + S.me.username + '.scr']: true }).catch(() => {});
    renderGc();
  } catch (e) { toast('Ekran ulashilmadi', '', 'err'); }
});
act('gc-hand', () => {
  const up = !!((GC.live || {}).hands || {})[S.me.username];
  gcRef(GC.gid).update({ ['hands.' + S.me.username]: up ? FV.delete() : now() }).catch(() => {});
  if (!up) toast("Qo'l ko'tarildi", 'Boshqaruvchilar ko\'radi', 'ok');
});
act('gc-leave', async () => {
  const live = GC.live || {};
  if (gcIsMgr(GC.g, live) && gcParts(live).length > 1) {
    const r = await new Promise((res) => {
      const m = openModal(`<div class="confirm-body"><h3>Chatdan chiqasizmi?</h3><p>Siz chatni boshqaryapsiz. Faqat o'zingiz chiqishingiz yoki chatni hamma uchun yakunlashingiz mumkin.</p></div>
        <div class="confirm-foot col2"><button class="btn btn-soft btn-lg" data-r="leave">Faqat chiqish</button><button class="btn btn-danger btn-lg" data-r="end">Hamma uchun yakunlash</button></div>`, 'sm', () => res(null));
      m.querySelectorAll('[data-r]').forEach(b => b.onclick = () => { res(b.dataset.r); closeModal(); });
    });
    if (r === 'end') return gcEnd();
    if (r !== 'leave') return;
  }
  gcLeave();
});
act('gc-end', () => gcEnd());
async function gcEnd() {
  const gid = GC.gid; if (!gid) return;
  const dur = Math.round((now() - ((GC.live && GC.live.startedAt) || GC.startedAt)) / 1000);
  try { await gcRef(gid).update({ active: false, endedAt: now(), parts: {}, hands: {} }); } catch (e) { return toast('Yakunlanmadi', "Ruxsat yo'q", 'err'); }
  systemMsg(gid, `Ovozli chat yakunlandi · ${fmtDur(dur)}`);
  groupLog(gid, 'call-end', '', fmtDur(dur));
  gcLeave(true);
}
async function gcLeave(skipWrite) {
  const gid = GC.gid; if (!gid) return;
  const ref = gcRef(gid);
  if (!skipWrite) {
    const others = gcParts(GC.live).filter(([u]) => u !== S.me.username);
    try {
      if (!others.length && gcIsMgr(GC.g, GC.live)) await ref.update({ active: false, endedAt: now(), parts: {}, hands: {} });
      else await ref.update({ ['parts.' + S.me.username]: FV.delete(), ['hands.' + S.me.username]: FV.delete() });
    } catch (e) {}
  }
  gcCleanup();
}
function gcCleanup() {
  Object.keys(GC.peers).forEach(closePeer);
  [GC.unsubLive, GC.unsubSig].forEach(f => f && f());
  clearInterval(GC.hbTimer); clearInterval(GC.timer); clearInterval(GC.speakT);
  if (GC.local) GC.local.getTracks().forEach(t => t.stop());
  if (GC.camTrack) GC.camTrack.stop(); if (GC.scrTrack) GC.scrTrack.stop();
  try { GC.ac && GC.ac.close(); } catch (e) {}
  removeEventListener('beforeunload', gcBeforeUnload);
  Object.assign(GC, { sig: null, gid: null, g: null, live: null, local: null, camTrack: null, scrTrack: null, peers: {}, unsubLive: null, unsubSig: null, analysers: {}, ac: null, cam: false, scr: false });
  const o = $('#gcOverlay'); if (o) o.remove();
  drawCallBar();
}

/* ---------------- boshqaruvchi amallari ---------------- */
function gcManage(u, anchor) {
  const live = GC.live || {}; const ref = gcRef(GC.gid);
  const muted = !!(live.muted || {})[u];
  const items = [
    { icon: muted ? 'mic' : 'micOff', label: muted ? 'Gapirishga ruxsat berish' : "Mikrofonini o'chirish", fn: () => { ref.update({ ['muted.' + u]: muted ? FV.delete() : true, ['hands.' + u]: FV.delete() }).catch(() => toast("Ruxsat yo'q", '', 'err')); if (!muted) groupLog(GC.gid, 'call-mute', u, ''); } },
    { icon: 'user', label: "Profilni ko'rish", fn: () => go('profile', u) },
    { icon: 'logout', label: 'Chatdan chiqarish', danger: true, fn: () => { ref.update({ ['kicked.' + u]: now(), ['parts.' + u]: FV.delete(), ['hands.' + u]: FV.delete() }).catch(() => toast("Ruxsat yo'q", '', 'err')); groupLog(GC.gid, 'call-kick', u, ''); } }
  ];
  showMenu(anchor, items);
}
act('gc-muteall', () => {
  const on = !(GC.live || {}).muteAll;
  gcRef(GC.gid).update({ muteAll: on }).then(() => toast(on ? "Hamma uchun mikrofon o'chirildi" : 'Hammaga gapirish ruxsati berildi', '', 'ok')).catch(() => toast("Ruxsat yo'q", '', 'err'));
});
act('gc-allow-hand', (el) => { const u = el.dataset.u; gcRef(GC.gid).update({ ['muted.' + u]: FV.delete(), ['hands.' + u]: FV.delete() }).catch(() => {}); });
act('gc-invite', async () => {
  const g = GC.g; if (!g) return;
  const inCall = new Set(gcParts(GC.live).map(([u]) => u));
  const u = await openPeoplePicker({ title: 'Chatga taklif qilish', multi: false, pool: (g.members || []).filter(x => !inCall.has(x)) });
  if (u) { await pushMessage({ type: 'text', content: `@${handleOf(u)}, “${g.name}” guruhidagi ovozli chatga qo'shiling!` }, 'Ovozli chatga taklif', { type: 'group', id: g.id }); toast('Taklif yuborildi', '', 'ok'); }
});

/* ---------------- gapirayotganni aniqlash ---------------- */
function startSpeakMeter() {
  try { GC.ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
  meterFor(S.me.username, GC.local);
  GC.speakT = setInterval(() => {
    const buf = new Uint8Array(256);
    Object.entries(GC.analysers).forEach(([u, an]) => {
      an.getByteTimeDomainData(buf);
      let sum = 0; for (let i = 0; i < buf.length; i++) { const v = (buf[i] - 128) / 128; sum += v * v; }
      const lvl = Math.sqrt(sum / buf.length);
      const el = document.querySelector(`#gcOverlay .gc-tile[data-u="${CSS.escape(u)}"]`);
      const muted = u === S.me.username ? !GC.mic : (((GC.live || {}).parts || {})[u] || {}).mic === false;
      if (el) el.classList.toggle('speaking', lvl > 0.035 && !muted);
    });
  }, 160);
}
function meterFor(u, stream) {
  if (!GC.ac || !stream || !stream.getAudioTracks().length) return;
  try { const an = GC.ac.createAnalyser(); an.fftSize = 256; GC.ac.createMediaStreamSource(stream).connect(an); GC.analysers[u] = an; } catch (e) {}
}

/* ---------------- UI ---------------- */
function renderGc() {
  if (!GC.gid) return;
  let o = $('#gcOverlay');
  if (!o) { o = document.createElement('div'); o.id = 'gcOverlay'; document.body.appendChild(o); }
  const live = GC.live || {};
  const me = S.me.username;
  const parts = gcParts(live).sort((a, b) => (a[1].j || 0) - (b[1].j || 0));
  const mgr = gcIsMgr(GC.g, live);
  const hands = Object.entries(live.hands || {}).filter(([u]) => parts.some(([x]) => x === u)).sort((a, b) => a[1] - b[1]);
  const forced = (live.muted || {})[me] || (live.muteAll && !mgr);
  const anyVideo = parts.some(([u, p]) => (u === me ? (GC.cam || GC.scr) : (p.cam || p.scr)));
  o.className = (GC.mini ? 'mini' : '') + (anyVideo ? ' has-video' : '');
  if (GC.mini) {
    o.innerHTML = `<div class="gc-mini" data-act="gcall-show"><span class="gb-wave"><i></i><i></i><i></i></span><div class="grow"><b>${esc((GC.g || {}).name || 'Guruh')}</b><span>${parts.length} ishtirokchi</span></div>
      <button class="icon-btn ${GC.mic ? '' : 'off'}" data-act="gc-mic">${ico(GC.mic ? 'mic' : 'micOff')}</button><button class="icon-btn red" data-act="gc-leave">${ico('phoneOff')}</button></div>`;
    return;
  }
  const keep = {};
  o.querySelectorAll('video[data-u]').forEach(v => { keep[v.dataset.u] = v; });
  o.innerHTML = `<div class="gc-panel">
    <div class="gc-top">${groupAvatar(GC.g || {}, 'sm')}<div class="grow"><b>${esc((GC.g || {}).name || 'Guruh')}</b><span>${live.video ? 'Video chat' : 'Ovozli chat'} · ${parts.length} ishtirokchi · <span id="gcTimer"></span></span></div>
      ${mgr ? `<button class="icon-btn" data-act="gc-muteall" title="${live.muteAll ? 'Hammaga ruxsat berish' : "Hammani ovozsiz qilish"}">${ico(live.muteAll ? 'mic' : 'micOff')}</button>` : ''}
      <button class="icon-btn" data-act="gc-invite" title="Taklif qilish">${ico('userPlus')}</button>
      <button class="icon-btn" data-act="gc-mini" title="Kichraytirish">${ico('minimize')}</button></div>
    ${mgr && hands.length ? `<div class="gc-hands">${ico('hand')}<span>${hands.map(([u]) => `<b>${esc(uFirst(u))}</b> <button class="btn btn-soft btn-sm" data-act="gc-allow-hand" data-u="${esc(u)}">Ruxsat</button>`).join(' ')}</span></div>` : ''}
    <div class="gc-grid n${Math.min(parts.length, 9)}">${parts.map(([u, p]) => gcTileHtml(u, p, mgr)).join('')}</div>
    <div class="gc-controls">
      <button class="cv-btn ${GC.mic ? '' : 'off'} ${forced ? 'locked' : ''}" data-act="gc-mic">${ico(GC.mic ? 'mic' : 'micOff')}<span>${forced ? 'Cheklangan' : GC.mic ? 'Mikrofon' : "O'chiq"}</span></button>
      <button class="cv-btn ${GC.cam ? 'on' : ''}" data-act="gc-cam">${ico(GC.cam ? 'video' : 'videoOff')}<span>Kamera</span></button>
      <button class="cv-btn ${GC.scr ? 'on' : ''}" data-act="gc-screen">${ico('screen')}<span>${GC.scr ? "To'xtatish" : 'Ekran'}</span></button>
      <button class="cv-btn ${(live.hands || {})[me] ? 'on' : ''}" data-act="gc-hand">${ico('hand')}<span>Qo'l</span></button>
      <button class="cv-btn red" data-act="gc-leave">${ico('phoneOff')}<span>Chiqish</span></button>
      ${mgr ? `<button class="cv-btn red" data-act="gc-end">${ico('close')}<span>Yakunlash</span></button>` : ''}
    </div></div>`;
  parts.forEach(([u]) => attachPeerMedia(u, keep[u]));
  clearInterval(GC.timer);
  const tick = () => { const t = $('#gcTimer'); if (t) t.textContent = fmtDur((now() - (live.startedAt || GC.startedAt)) / 1000); };
  tick(); GC.timer = setInterval(tick, 1000);
}
function gcTileHtml(u, p, mgr) {
  const me = u === S.me.username;
  const usr = S.users[u] || { username: u, name: u };
  const vid = me ? (GC.cam || GC.scr) : (p.cam || p.scr);
  const mic = me ? GC.mic : p.mic !== false;
  const peer = GC.peers[u];
  const st = me ? '' : !peer ? 'kutilmoqda…' : (peer.pc.connectionState === 'connected' ? '' : peer.pc.connectionState === 'failed' ? 'ulanmadi' : 'ulanmoqda…');
  const live = GC.live || {};
  return `<div class="gc-tile ${vid ? 'vid' : ''}" data-u="${esc(u)}">
    ${vid ? `<video data-u="${esc(u)}" autoplay playsinline ${me ? 'muted' : ''} class="${me && GC.cam && !GC.scr ? 'mirror' : ''}"></video>` : `<div class="gc-av">${avatar(usr, 'xl', { noLink: true })}</div>`}
    ${!me ? `<audio data-a="${esc(u)}" autoplay></audio>` : ''}
    <div class="gc-name">${ico(mic ? 'mic' : 'micOff', mic ? '' : 'off')}<b>${esc(me ? 'Siz' : usr.name)}</b>${u === live.by ? '<small>boshqaruvchi</small>' : ''}${(live.hands || {})[u] ? ico('hand', 'hand') : ''}${st ? `<small>${st}</small>` : ''}</div>
    ${mgr && !me ? `<button class="gc-more" data-gcu="${esc(u)}">${ico('dots')}</button>` : ''}</div>`;
}
function renderGcTile(u) {
  const el = document.querySelector(`#gcOverlay .gc-tile[data-u="${CSS.escape(u)}"]`); if (!el) return;
  const p = ((GC.live || {}).parts || {})[u]; if (!p) return;
  const tmp = document.createElement('div'); tmp.innerHTML = gcTileHtml(u, p, gcIsMgr(GC.g, GC.live));
  const old = el.querySelector('video');
  el.replaceWith(tmp.firstElementChild);
  attachPeerMedia(u, old);
}
function attachPeerMedia(u, oldVideo) {
  const me = u === S.me.username;
  const tile = document.querySelector(`#gcOverlay .gc-tile[data-u="${CSS.escape(u)}"]`); if (!tile) return;
  const v = tile.querySelector('video'), a = tile.querySelector('audio');
  if (me) { if (v) { const t = GC.scr ? GC.scrTrack : GC.camTrack; if (t) { const ms = new MediaStream([t]); if (!v.srcObject || v.srcObject.getVideoTracks()[0] !== t) v.srcObject = ms; } } return; }
  const peer = GC.peers[u]; if (!peer) return;
  if (a && a.srcObject !== peer.stream) { a.srcObject = peer.stream; a.play().catch(() => {}); }
  if (v && v.srcObject !== peer.stream) { v.srcObject = peer.stream; v.muted = true; v.play().catch(() => {}); }
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('#gcOverlay [data-gcu]'); if (!b) return;
  e.stopPropagation(); gcManage(b.dataset.gcu, b);
});
act('gc-mini', () => { GC.mini = true; renderGc(); });
