/* =====================================================================
   Forum — ovozli va video qo'ng'iroqlar (WebRTC, signal — Firestore)
   calls/{id} = { from, to, video, status:'ringing'|'accepted'|'ended'|'rejected'|'missed'|'cancelled',
                  offer, answer, createdAt, acceptedAt, endedAt, media:{user:{mic,cam,screen}} }
   calls/{id}/cand/{auto} = { by, c }   — ICE nomzodlari
   Mikrofon, kamera, ekran ulashish (renegotiation'siz — replaceTrack orqali).
   ===================================================================== */
const ICE = { iceServers: (FORUM_CONFIG.iceServers && FORUM_CONFIG.iceServers.length) ? FORUM_CONFIG.iceServers : [
  { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302', 'stun:stun2.l.google.com:19302'] },
  { urls: 'stun:stun.cloudflare.com:3478' }
] };
const CALL = { id: null, pc: null, role: null, other: null, video: false, local: null, camTrack: null, screenTrack: null, mic: true, cam: false, screen: false,
  unsubs: [], startedAt: 0, timer: null, ringTimer: null, timeout: null, remoteMedia: {}, mini: false, ended: false, incoming: null };

/* ---------------- kiruvchi qo'ng'iroqlarni tinglash ---------------- */
function startCallsListener() {
  db.collection('calls').where('to', '==', S.me.username).where('status', '==', 'ringing').onSnapshot((qs) => {
    qs.docChanges().forEach(ch => {
      if (ch.type !== 'added') return;
      const c = { id: ch.doc.id, ...ch.doc.data() };
      if (now() - (c.createdAt || 0) > 50000) return;   // eski
      if (CALL.id) { ch.doc.ref.update({ status: 'rejected', busy: true }).catch(() => {}); return; }
      showIncoming(c);
    });
  }, (e) => console.warn('calls', e));
}

/* ---------------- ovoz signallari ---------------- */
function ringIncoming(on) {
  clearInterval(CALL.ringTimer);
  if (!on) return;
  const ring = () => { [880, 1108, 1318, 1108].forEach((f, i) => tone(f, i * 0.16, 0.15, 0.09)); setTimeout(() => [880, 1108, 1318, 1108].forEach((f, i) => tone(f, i * 0.16, 0.15, 0.09)), 900); };
  ring(); CALL.ringTimer = setInterval(ring, 2800);
}
function ringOutgoing(on) {
  clearInterval(CALL.ringTimer);
  if (!on) return;
  const r = () => { tone(440, 0, 1.1, 0.05); tone(480, 0, 1.1, 0.04); };
  r(); CALL.ringTimer = setInterval(r, 3500);
}

/* ---------------- UI ---------------- */
function callOverlay() {
  let o = $('#callOverlay');
  if (!o) { o = document.createElement('div'); o.id = 'callOverlay'; document.body.appendChild(o); }
  return o;
}
function renderCallUi(state, text) {
  const o = callOverlay();
  const u = S.users[CALL.other] || { username: CALL.other, name: CALL.other };
  const rm = CALL.remoteMedia || {};
  const remoteHasVideo = rm.cam || rm.screen;
  o.className = (CALL.mini ? 'mini ' : '') + 'call-' + state;
  o.innerHTML = `
    <video id="remoteVideo" class="cv-remote ${remoteHasVideo ? '' : 'hidden'}" autoplay playsinline></video>
    <audio id="remoteAudio" autoplay></audio>
    <div class="cv-bg ${remoteHasVideo ? 'hidden' : ''}">${userBgAttr(u.username).style ? `<div class="cv-bgfx" style="${userBgAttr(u.username).style}"></div>` : ''}
      <div class="cv-who">${avatar(u, 'xl', { noLink: true })}<h2>${esc(u.name)}</h2><p id="callState">${esc(text || '')}</p>
      ${rm.mic === false ? `<span class="cv-flag">${ico('micOff')}Mikrofon o'chiq</span>` : ''}</div></div>
    ${rm.screen ? `<div class="cv-tag">${ico('screen')}${esc(u.name.split(' ')[0])} ekranni ulashmoqda</div>` : ''}
    <video id="localVideo" class="cv-local ${CALL.cam || CALL.screen ? '' : 'hidden'}" autoplay playsinline muted></video>
    <div class="cv-top"><span class="cv-sec">${ico('lock')}Shifrlangan</span><span id="callTimer" class="cv-timer"></span>
      <button class="icon-btn cv-min" data-act="call-mini" title="${CALL.mini ? 'Kattalashtirish' : 'Kichraytirish'}">${ico(CALL.mini ? 'maximize' : 'minimize')}</button></div>
    ${state === 'incoming' ? `
      <div class="cv-controls">
        <button class="cv-btn red big" data-act="call-reject" title="Rad etish">${ico('phoneOff')}</button>
        <button class="cv-btn green big pulse" data-act="call-accept" data-video="0" title="Javob berish">${ico('phone')}</button>
        ${CALL.incoming && CALL.incoming.video ? `<button class="cv-btn green big" data-act="call-accept" data-video="1" title="Video bilan javob">${ico('video')}</button>` : ''}
      </div>` : `
      <div class="cv-controls">
        <button class="cv-btn ${CALL.mic ? '' : 'off'}" data-act="call-mic" title="Mikrofon">${ico(CALL.mic ? 'mic' : 'micOff')}<span>${CALL.mic ? 'Mikrofon' : "O'chiq"}</span></button>
        <button class="cv-btn ${CALL.cam ? 'on' : ''}" data-act="call-cam" title="Kamera">${ico(CALL.cam ? 'video' : 'videoOff')}<span>Kamera</span></button>
        <button class="cv-btn ${CALL.screen ? 'on' : ''}" data-act="call-screen" title="Ekran ulashish">${ico('screen')}<span>${CALL.screen ? "To'xtatish" : 'Ekran'}</span></button>
        <button class="cv-btn red" data-act="call-hang" title="Tugatish">${ico('phoneOff')}<span>Tugatish</span></button>
      </div>`}`;
  attachStreams();
  if (CALL.timer) tickTimer();
}
function attachStreams() {
  const rv = $('#remoteVideo'), ra = $('#remoteAudio'), lv = $('#localVideo');
  if (CALL.remoteStream) { if (rv && rv.srcObject !== CALL.remoteStream) rv.srcObject = CALL.remoteStream; if (ra && ra.srcObject !== CALL.remoteStream) ra.srcObject = CALL.remoteStream; }
  const lt = CALL.screen ? CALL.screenTrack : CALL.camTrack;
  if (lv) { if (lt) { const ls = new MediaStream([lt]); lv.srcObject = ls; } else lv.srcObject = null; }
}
function setCallState(t) { const el = $('#callState'); if (el) el.textContent = t; }
function tickTimer() { const el = $('#callTimer'); if (el && CALL.startedAt) el.textContent = fmtDur((now() - CALL.startedAt) / 1000); }

/* ---------------- media ---------------- */
async function getMedia(video) {
  if (DESKTOP && DESKTOP.askMedia) { await DESKTOP.askMedia('microphone'); if (video) await DESKTOP.askMedia('camera'); }
  return navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
    video: video ? { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } } : false
  });
}
function makePc() {
  const pc = new RTCPeerConnection(ICE);
  CALL.remoteStream = new MediaStream();
  pc.ontrack = (e) => {
    e.streams[0] ? e.streams[0].getTracks().forEach(t => { if (!CALL.remoteStream.getTracks().includes(t)) CALL.remoteStream.addTrack(t); }) : CALL.remoteStream.addTrack(e.track);
    attachStreams();
  };
  pc.onicecandidate = (e) => { if (e.candidate && CALL.id) db.collection('calls').doc(CALL.id).collection('cand').add({ by: S.me.username, c: JSON.stringify(e.candidate.toJSON()), ts: now() }).catch(() => {}); };
  pc.onconnectionstatechange = () => {
    const s = pc.connectionState;
    if (s === 'connected') { if (!CALL.startedAt) { CALL.startedAt = now(); CALL.timer = setInterval(tickTimer, 1000); } setCallState(''); renderCallUi('active'); }
    else if (s === 'disconnected') setCallState('Aloqa uzildi, qayta ulanmoqda…');
    else if (s === 'failed') { toast("Qo'ng'iroq ulanmadi", "Tarmoq ulanishga ruxsat bermadi (NAT). Keyinroq urinib ko'ring.", 'err'); hangup('ended'); }
  };
  return pc;
}
function addLocalTracks(pc, stream, video) {
  const audio = stream.getAudioTracks()[0];
  if (audio) pc.addTrack(audio, stream);
  CALL.camTrack = stream.getVideoTracks()[0] || null;
  CALL.cam = !!CALL.camTrack;
  // video uchun doim bitta "slot" — keyin kamera/ekranni qayta muzokarasiz almashtirish uchun
  CALL.videoTx = pc.addTransceiver(CALL.camTrack || 'video', { direction: 'sendrecv', streams: [stream] });
}
function listenCandidates(other) {
  CALL.unsubs.push(db.collection('calls').doc(CALL.id).collection('cand').where('by', '==', other).onSnapshot(qs => {
    qs.docChanges().forEach(ch => { if (ch.type === 'added' && CALL.pc) { try { CALL.pc.addIceCandidate(new RTCIceCandidate(JSON.parse(ch.doc.data().c))).catch(() => {}); } catch (e) {} } });
  }, () => {}));
}
function publishMedia() {
  if (!CALL.id) return;
  db.collection('calls').doc(CALL.id).update({ ['media.' + S.me.username]: { mic: CALL.mic, cam: CALL.cam, screen: CALL.screen } }).catch(() => {});
}
function watchCallDoc() {
  CALL.unsubs.push(db.collection('calls').doc(CALL.id).onSnapshot(async (s) => {
    const c = s.data(); if (!c || CALL.ended) return;
    const rm = (c.media || {})[CALL.other] || {};
    const changed = JSON.stringify(rm) !== JSON.stringify(CALL.remoteMedia);
    CALL.remoteMedia = rm;
    if (CALL.role === 'caller' && c.answer && CALL.pc && !CALL.pc.currentRemoteDescription) {
      try { await CALL.pc.setRemoteDescription(new RTCSessionDescription(c.answer)); ringOutgoing(false); clearTimeout(CALL.timeout); setCallState('Ulanmoqda…'); } catch (e) { console.warn(e); }
    }
    if (['ended', 'rejected', 'missed', 'cancelled'].includes(c.status)) {
      if (c.status === 'rejected' && CALL.role === 'caller') toast(c.busy ? 'Foydalanuvchi band' : "Qo'ng'iroq rad etildi", '', 'err');
      finishCall(c.status, false); return;
    }
    if (changed && CALL.startedAt) renderCallUi('active');
  }, () => {}));
}

/* ---------------- chiquvchi ---------------- */
act('call', (el) => { const id = CHAT.active && CHAT.active.type === 'dm' ? CHAT.active.id : el.dataset.u; if (id) startCall(id, el.dataset.video === '1'); });
async function startCall(username, video) {
  if (typeof featureOn === 'function' && !featureOn('calls')) return toast("Qo'ng'iroqlar vaqtincha o'chirilgan", '', 'err');
  if (CALL.id) return toast("Siz allaqachon qo'ng'iroqdasiz", '', 'err');
  if (!navigator.mediaDevices) return toast('Qurilma qo\'llab-quvvatlamaydi', '', 'err');
  await getUser(username);
  Object.assign(CALL, { role: 'caller', other: username, video, mic: true, cam: false, screen: false, ended: false, startedAt: 0, remoteMedia: {}, mini: false });
  CALL.id = 'pending';
  renderCallUi('outgoing', video ? 'Video qo\'ng\'iroq…' : 'Chaqirilmoqda…');
  try {
    CALL.local = await getMedia(video);
  } catch (e) { CALL.id = null; callOverlay().remove(); return toast(video ? 'Kamera yoki mikrofonga ruxsat yo\'q' : 'Mikrofonga ruxsat yo\'q', 'Tizim sozlamalaridan ruxsat bering', 'err'); }
  const ref = db.collection('calls').doc();
  CALL.id = ref.id;
  CALL.pc = makePc();
  addLocalTracks(CALL.pc, CALL.local, video);
  renderCallUi('outgoing', 'Chaqirilmoqda…');
  try {
    const offer = await CALL.pc.createOffer();
    await CALL.pc.setLocalDescription(offer);
    await ref.set({ from: S.me.username, to: username, video: !!video, status: 'ringing', offer: { type: offer.type, sdp: offer.sdp }, createdAt: now(), media: { [S.me.username]: { mic: true, cam: CALL.cam, screen: false } } });
  } catch (e) { console.error(e); toast("Qo'ng'iroq boshlanmadi", '', 'err'); return finishCall('cancelled', false); }
  listenCandidates(username);
  watchCallDoc();
  ringOutgoing(true);
  CALL.timeout = setTimeout(() => { if (!CALL.startedAt && CALL.role === 'caller') hangup('missed'); }, 45000);
}

/* ---------------- kiruvchi ---------------- */
async function showIncoming(c) {
  await getUser(c.from); await ensurePerks([c.from]);
  Object.assign(CALL, { id: c.id, role: 'callee', other: c.from, video: !!c.video, incoming: c, mic: true, cam: false, screen: false, ended: false, startedAt: 0, remoteMedia: (c.media || {})[c.from] || {}, mini: false });
  renderCallUi('incoming', c.video ? "Kiruvchi video qo'ng'iroq" : "Kiruvchi qo'ng'iroq");
  ringIncoming(true);
  const u = S.users[c.from];
  if (DESKTOP) { DESKTOP.showWindow && DESKTOP.showWindow(); DESKTOP.notify({ title: u ? u.name : '@' + c.from, body: c.video ? "Video qo'ng'iroq qilyapti…" : "Qo'ng'iroq qilyapti…", force: true, bounce: true, route: { type: 'chat', id: c.from } }); }
  watchCallDoc();
  CALL.timeout = setTimeout(() => { if (CALL.id === c.id && !CALL.startedAt && CALL.role === 'callee' && !CALL.pc) finishCall('missed', false); }, 46000);
}
act('call-accept', async (el) => {
  const c = CALL.incoming; if (!c) return;
  ringIncoming(false);
  const withVideo = el.dataset.video === '1';
  setCallState('Ulanmoqda…');
  try { CALL.local = await getMedia(withVideo); }
  catch (e) { toast('Mikrofonga ruxsat yo\'q', '', 'err'); return hangup('rejected'); }
  CALL.pc = makePc();
  const audio = CALL.local.getAudioTracks()[0];
  try {
    await CALL.pc.setRemoteDescription(new RTCSessionDescription(c.offer));
    if (audio) CALL.pc.addTrack(audio, CALL.local);
    CALL.camTrack = CALL.local.getVideoTracks()[0] || null; CALL.cam = !!CALL.camTrack;
    CALL.videoTx = CALL.pc.getTransceivers().find(t => t.receiver.track && t.receiver.track.kind === 'video');
    if (CALL.videoTx) { CALL.videoTx.direction = 'sendrecv'; if (CALL.camTrack) await CALL.videoTx.sender.replaceTrack(CALL.camTrack); }
    const answer = await CALL.pc.createAnswer();
    await CALL.pc.setLocalDescription(answer);
    await db.collection('calls').doc(CALL.id).update({ answer: { type: answer.type, sdp: answer.sdp }, status: 'accepted', acceptedAt: now(), ['media.' + S.me.username]: { mic: true, cam: CALL.cam, screen: false } });
    listenCandidates(c.from);
    renderCallUi('active', 'Ulanmoqda…');
  } catch (e) { console.error(e); toast("Qo'ng'iroqqa ulanib bo'lmadi", '', 'err'); hangup('ended'); }
});
act('call-reject', () => hangup('rejected'));
act('call-hang', () => hangup(CALL.startedAt ? 'ended' : (CALL.role === 'caller' ? 'cancelled' : 'rejected')));

/* ---------------- boshqaruv ---------------- */
act('call-mic', () => {
  CALL.mic = !CALL.mic;
  CALL.local && CALL.local.getAudioTracks().forEach(t => { t.enabled = CALL.mic; });
  publishMedia(); renderCallUi('active');
});
act('call-cam', async () => {
  if (!CALL.pc || !CALL.videoTx) return;
  if (CALL.cam) {
    if (CALL.camTrack) { CALL.camTrack.stop(); }
    CALL.camTrack = null; CALL.cam = false;
    if (!CALL.screen) await CALL.videoTx.sender.replaceTrack(null);
  } else {
    try {
      if (DESKTOP && DESKTOP.askMedia) await DESKTOP.askMedia('camera');
      const s = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1280 }, height: { ideal: 720 } } });
      CALL.camTrack = s.getVideoTracks()[0]; CALL.cam = true;
      if (!CALL.screen) await CALL.videoTx.sender.replaceTrack(CALL.camTrack);
    } catch (e) { return toast('Kameraga ruxsat yo\'q', '', 'err'); }
  }
  publishMedia(); renderCallUi('active');
});
act('call-screen', async () => {
  if (!CALL.pc || !CALL.videoTx) return;
  if (CALL.screen) return stopScreen();
  try {
    let track;
    if (DESKTOP && DESKTOP.screenSources) {
      const src = await pickScreenSource(); if (!src) return;
      const s = await navigator.mediaDevices.getUserMedia({ audio: false, video: { mandatory: { chromeMediaSource: 'desktop', chromeMediaSourceId: src, maxWidth: 1920, maxHeight: 1080, maxFrameRate: 20 } } });
      track = s.getVideoTracks()[0];
    } else {
      const s = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 20 }, audio: false });
      track = s.getVideoTracks()[0];
    }
    track.onended = () => stopScreen();
    CALL.screenTrack = track; CALL.screen = true;
    await CALL.videoTx.sender.replaceTrack(track);
    publishMedia(); renderCallUi('active');
  } catch (e) { console.warn(e); toast('Ekran ulashilmadi', DESKTOP && DESKTOP.platform === 'darwin' ? 'System Settings → Privacy & Security → Screen Recording da Forum ga ruxsat bering' : '', 'err'); }
});
async function stopScreen() {
  if (CALL.screenTrack) CALL.screenTrack.stop();
  CALL.screenTrack = null; CALL.screen = false;
  if (CALL.videoTx) await CALL.videoTx.sender.replaceTrack(CALL.camTrack || null).catch(() => {});
  publishMedia(); renderCallUi('active');
}
function pickScreenSource() {
  return new Promise(async (resolve) => {
    let done = false;
    const m = openModal(`${modalHead('Nimani ulashasiz?')}<div class="modal-body"><div class="src-grid" id="srcGrid"><div class="skel-row" style="height:120px"></div></div></div>`, 'lg', () => { if (!done) resolve(null); });
    const list = await DESKTOP.screenSources();
    if (!list || !list.length) { m.querySelector('#srcGrid').innerHTML = `<p class="muted">Ekranlar topilmadi. ${DESKTOP.platform === 'darwin' ? 'System Settings → Privacy & Security → Screen Recording da Forum ga ruxsat bering va ilovani qayta oching.' : ''}</p>`; return; }
    m.querySelector('#srcGrid').innerHTML = list.map(s => `<button class="src-cell" data-id="${esc(s.id)}"><img src="${esc(s.thumb)}" alt=""><span>${ico(s.id.startsWith('screen') ? 'monitor' : 'image')}${esc(s.name)}</span></button>`).join('');
    m.querySelector('#srcGrid').addEventListener('click', (e) => { const b = e.target.closest('[data-id]'); if (!b) return; done = true; closeModal(); resolve(b.dataset.id); });
  });
}
act('call-mini', () => { CALL.mini = !CALL.mini; renderCallUi(CALL.startedAt ? 'active' : (CALL.role === 'callee' && !CALL.pc ? 'incoming' : 'outgoing')); });

/* ---------------- tugatish ---------------- */
async function hangup(status) {
  if (!CALL.id || CALL.id === 'pending') return finishCall(status, false);
  try { await db.collection('calls').doc(CALL.id).update({ status, endedAt: now(), endedBy: S.me.username }); } catch (e) {}
  finishCall(status, true);
}
function finishCall(status, byMe) {
  if (CALL.ended) return;
  CALL.ended = true;
  ringIncoming(false); ringOutgoing(false);
  clearTimeout(CALL.timeout); clearInterval(CALL.timer);
  const dur = CALL.startedAt ? (now() - CALL.startedAt) / 1000 : 0;
  CALL.unsubs.forEach(f => f()); CALL.unsubs = [];
  try { CALL.pc && CALL.pc.close(); } catch (e) {}
  [CALL.local, CALL.camTrack && new MediaStream([CALL.camTrack]), CALL.screenTrack && new MediaStream([CALL.screenTrack])].forEach(s => s && s.getTracks().forEach(t => t.stop()));
  // qo'ng'iroq tarixi — faqat chaqiruvchi yozadi
  if (CALL.role === 'caller' && CALL.other && CALL.id && CALL.id !== 'pending') {
    const st = dur > 0 ? 'ended' : (status === 'rejected' ? 'rejected' : status === 'cancelled' ? 'cancelled' : 'missed');
    pushMessage({ type: 'call', content: '', call: { video: CALL.video, status: st, dur: Math.round(dur) } }, st === 'ended' ? ` Qo'ng'iroq · ${fmtDur(dur)}` : " Javobsiz qo'ng'iroq", { type: 'dm', id: CALL.other });
  }
  if (dur > 0) toast("Qo'ng'iroq tugadi", fmtDur(dur), '');
  tone(620, 0, .12, .06); tone(440, .14, .2, .06);
  const o = $('#callOverlay'); if (o) { o.classList.add('out'); setTimeout(() => o.remove(), 250); }
  Object.assign(CALL, { id: null, pc: null, role: null, other: null, local: null, camTrack: null, screenTrack: null, mic: true, cam: false, screen: false, startedAt: 0, incoming: null, remoteStream: null, videoTx: null });
}
addEventListener('beforeunload', () => { if (CALL.id && CALL.id !== 'pending') db.collection('calls').doc(CALL.id).update({ status: CALL.startedAt ? 'ended' : 'cancelled', endedAt: now() }); });
