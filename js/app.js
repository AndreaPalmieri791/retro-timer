/* Timer, pop-up delle durate, passaggio stanza-computer e finestre del desktop. */
(async () => {
  'use strict';
  const $ = (id) => document.getElementById(id), crea = (t, p = {}, ...f) => { const e = Object.assign(document.createElement(t), p); e.append(...f); return e; };
  const ricorda = (k, v) => { try { if (v === undefined) return JSON.parse(localStorage.getItem('retroTimer.' + k)); localStorage.setItem('retroTimer.' + k, JSON.stringify(v)); } catch (e) { return null; } };
  // animazioni: di base segue l'impostazione del sistema, la casella nel pop-up la scavalca
  const sistema = matchMedia('(prefers-reduced-motion: reduce)'); let animate = ricorda('animazioni') ?? null;
  const fermo = { get matches() { return animate === null ? sistema.matches : !animate; } }, segnaFermo = () => document.documentElement.toggleAttribute('data-fermo', fermo.matches); segnaFermo(); sistema.addEventListener('change', segnaFermo);
  $('animazioni').onchange = (e) => { animate = e.target.checked; ricorda('animazioni', animate); segnaFermo(); };
  document.querySelectorAll('[data-img]').forEach((i) => { i.src = RISORSE.img[i.dataset.img]; });

  // ---------- timer
  const cfg = Object.assign({ lavoro: 25, pausa: 5, lunga: 15, giri: 4, auto: false, cosa: '' }, ricorda('durate'));
  const NOMI = { lavoro: 'Lavoro', pausa: 'Pausa', lunga: 'Pausa lunga' };
  const T = { fase: 'lavoro', giro: 0, tot: cfg.lavoro * 60000, resta: cfg.lavoro * 60000, va: false, toccato: false };
  const oggi = () => new Date().toLocaleDateString('sv'); let racc = ricorda('raccolto'); if (!racc || racc.g !== oggi()) racc = { g: oggi(), n: 0 };
  const testo = () => { const s = Math.ceil(T.resta / 1000), m = Math.floor(s / 60); return String(Math.min(99, m)).padStart(2, '0') + ':' + String(m > 99 ? 59 : s % 60).padStart(2, '0'); };
  const metti = (fase, va = false) => { T.fase = fase; T.tot = T.resta = cfg[fase] * 60000; T.va = false; T.toccato = va; if (va) corri(); mostra(); };
  const corri = () => { T.fine = Date.now() + T.resta; T.va = true; T.toccato = true; mostra(); };
  const alterna = () => { if (T.va) { T.resta = Math.max(0, T.fine - Date.now()); T.va = false; mostra(); } else corri(); };
  const prossima = (finita) => {
    if (T.fase === 'lavoro') {
      if (finita) { if (racc.g !== oggi()) racc = { g: oggi(), n: 0 }; racc.n++; ricorda('raccolto', racc); }
      T.giro++; const lunga = T.giro >= cfg.giri; if (finita) { Suoni.campana(true); avvisa(lunga ? 'Giro completo. Pausa lunga!' : 'Pomodoro finito. Pausa!'); } metti(lunga ? 'lunga' : 'pausa', cfg.auto && finita); T.toccato = true;
    } else { if (T.fase === 'lunga') T.giro = 0; if (finita) { Suoni.campana(false); avvisa('Pausa finita. Si riparte?'); } metti('lavoro'); T.toccato = true; }
  };
  let avv; const avvisa = (s) => { $('avviso').textContent = s; $('avviso').classList.add('si'); clearTimeout(avv); avv = setTimeout(() => $('avviso').classList.remove('si'), 6000); };
  const batti = () => { if (!T.va) return; T.resta = T.fine - Date.now(); if (T.resta <= 0) { T.resta = 0; T.va = false; prossima(true); } tempo(); };
  let ultimo = ''; const tempo = () => { const s = testo(); if (s === ultimo) return; ultimo = s; $('c-tempo').textContent = $('t-tempo').textContent = s; document.title = T.va ? s + ' ' + NOMI[T.fase] : 'Retro Timer'; };
  const mostra = () => {
    ultimo = ''; tempo(); const az = T.va ? 'Ferma' : T.resta < T.tot ? 'Riprendi' : 'Avvia'; $('c-avvia').textContent = $('t-avvia').textContent = az; $('c-fase').textContent = NOMI[T.fase];
    $('t-cosa').textContent = T.fase === 'lavoro' ? cfg.cosa || 'Lavoro' : 'Riposa gli occhi'; $('t-faccia').src = RISORSE.img[T.fase === 'lavoro' ? 'pomodoro-sveglio' : 'pomodoro-dorme'];
    [...$('t-fasi').children].forEach((b) => b.setAttribute('aria-pressed', b.dataset.f === T.fase));
    $('t-giri').replaceChildren(...Array.from({ length: cfg.giri }, (_, i) => crea('img', { src: RISORSE.img['pomodoro-sveglio'], alt: '', className: i < T.giro ? '' : 'vuoto' })), crea('span', { textContent: Math.min(T.giro, cfg.giri) + ' di ' + cfg.giri }));
    $('r-testo').textContent = racc.n === 0 ? 'Oggi la cassetta è vuota. Finisci un pomodoro per raccoglierlo.' : racc.n === 1 ? 'Oggi hai raccolto 1 pomodoro.' : 'Oggi hai raccolto ' + racc.n + ' pomodori.';
    $('cassetta').replaceChildren(...Array.from({ length: Math.min(racc.n, 28) }, () => crea('img', { src: RISORSE.img['pomodoro-sveglio'], alt: '' })));
  };
  // posizione del sole: scende mentre lavori, risorge durante la pausa; prima di iniziare gira piano da solo
  let prova = null, provaFino = 0; const t0 = performance.now();
  const sole = () => { if (prova !== null) { if (performance.now() < provaFino) return prova; prova = null; } if (!T.toccato) { if (fermo.matches) return .4; const u = ((performance.now() - t0) / 90000) % 1; return u < .5 ? u * 2 : 2 - u * 2; } const q = 1 - T.resta / T.tot; return T.fase === 'lavoro' ? q : 1 - q; };

  // ---------- pop-up durate
  const CAMPI = [['lavoro', 'Pomodoro', 'minuti', 1, 99], ['pausa', 'Pausa', 'minuti', 1, 60], ['lunga', 'Pausa lunga', 'minuti', 1, 90], ['giri', 'Pomodori prima della pausa lunga', '', 1, 8]];
  const campi = {}; for (const [k, nome, un, a, b] of CAMPI) {
    const i = campi[k] = crea('input', { type: 'number', id: 'd-' + k, min: a, max: b, value: cfg[k] }); const passo = (d) => { i.value = Math.min(b, Math.max(a, (+i.value || a) + d)); preset(); }; i.addEventListener('input', () => preset()); i.addEventListener('change', () => passo(0));
    const s = k === 'lavoro' || k === 'lunga' ? 5 : 1, giu = crea('button', { type: 'button', className: 'tasto', textContent: '-', onclick: () => passo(+i.value <= s ? -1 : -s) }), su = crea('button', { type: 'button', className: 'tasto', textContent: '+', onclick: () => passo(+i.value < s ? s - i.value : s) }); giu.setAttribute('aria-label', 'Meno ' + nome); su.setAttribute('aria-label', 'Più ' + nome);
    $('righe').append(crea('div', { className: 'riga' }, crea('span', {}, crea('label', { htmlFor: i.id, textContent: nome })), giu, i, su, crea('em', { textContent: un })));
  }
  const preset = () => document.querySelectorAll('[data-p]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.p === CAMPI.map(([k]) => +campi[k].value).join()));
  document.querySelectorAll('[data-p]').forEach((b) => { b.onclick = () => { b.dataset.p.split(',').forEach((v, i) => { campi[CAMPI[i][0]].value = v; }); preset(); }; });
  let prima = null; const apriDurate = () => { prima = document.activeElement; for (const k in campi) campi[k].value = cfg[k]; $('auto').checked = cfg.auto; $('animazioni').checked = !fermo.matches; $('cosa').value = cfg.cosa; preset(); $('comandi').hidden = true; $('popup').hidden = false; $('p-inizia').focus({ preventScroll: true }); };
  const chiudiDurate = () => { $('popup').hidden = true; $('comandi').hidden = false; if (prima && prima !== document.body && prima.isConnected) prima.focus(); };
  $('modulo').onsubmit = (e) => { e.preventDefault(); for (const [k, , , a, b] of CAMPI) cfg[k] = Math.min(b, Math.max(a, Math.round(+campi[k].value) || a)); cfg.auto = $('auto').checked; cfg.cosa = $('cosa').value.trim(); ricorda('durate', cfg); T.giro = 0; chiudiDurate(); metti('lavoro', true); };
  $('p-chiudi').onclick = chiudiDurate;
  $('popup').addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); chiudiDurate(); } if (e.key === 'Tab') { const f = [...$('modulo').querySelectorAll('button,input')], a = f[0], z = f[f.length - 1]; if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } } });
  $('c-durate').onclick = apriDurate; $('c-avvia').onclick = $('t-avvia').onclick = alterna; $('c-salta').onclick = () => prossima(false); $('t-capo').onclick = () => { metti(T.fase); T.toccato = true; };
  for (const k in NOMI) { const b = crea('button', { className: 'tasto', textContent: k === 'lunga' ? 'Lunga' : NOMI[k], onclick: () => { metti(k); T.toccato = true; } }); b.dataset.f = k; $('t-fasi').append(b); }

  // ---------- stanza
  const st = { lampada: false, pioggia: false, tv: 1, lava: 0, lucine: 0, cassetti: [false, false, false], zaino: false, libri: false, sopraPc: false, sopra: null }; let lampadaMia = null;
  const scena = $('scena'), tela = $('tela'); let scala = 1;
  const misura = () => { const w = innerWidth, h = innerHeight; scala = Math.max(w / 640, h / 360); const W = 640 * scala, H = 360 * scala; scena.style.width = W + 'px'; scena.style.height = H + 'px'; scena.style.left = (w - W) / 2 + 'px'; scena.style.top = (h - H) * .45 + 'px'; const k = Math.min(5, Math.max(1, Math.ceil(scala * devicePixelRatio - .01))); if (tela.width !== 640 * k) { tela.width = 640 * k; tela.height = 360 * k; } sfondoMisura(); };
  const posa = (z) => { const [x, y, w, h] = z.dataset.r.split(','); Object.assign(z.style, { left: x / 6.4 + '%', top: y / 3.6 + '%', width: w / 6.4 + '%', height: h / 3.6 + '%' }); };
  document.querySelectorAll('.zona').forEach((z) => {
    posa(z);
    const si = () => { const r = z.getBoundingClientRect(), c = $('cartello'); c.textContent = z.dataset.t; c.style.left = r.left + r.width / 2 + 'px'; c.style.top = Math.max(56, r.top - 14) + 'px'; c.classList.add('si'); if (z.id === 'z-pc') st.sopraPc = true; else st.sopra = z.dataset.r.split(',').map(Number); }, no = () => { $('cartello').classList.remove('si'); st.sopraPc = false; st.sopra = null; };
    z.onmouseenter = si; z.onfocus = si; z.onmouseleave = no; z.onblur = no;
  });
  const accesa = () => lampadaMia ?? (S.pp > .42 || st.pioggia);
  $('z-lampada').onclick = () => { lampadaMia = !accesa(); };
  $('z-gatto').onclick = () => { S.svegliaGatto(); Suoni.fusa(); };
  const piove = (si) => { st.pioggia = si; $('c-pioggia').checked = si; Suoni.cambia('pioggia', si); suoniMostra(); };
  // dalla stanza il tempo cambia a tende chiuse
  let voluta = false; const cambiaTempo = () => { voluta = S.tendeInMoto() ? !voluta : !st.pioggia; Suoni.soffio(.9, 1600, .16); S.muoviTende(() => { if (voluta !== st.pioggia) { piove(voluta); S.pioggia = voluta ? 1 : 0; } Suoni.soffio(.9, 1600, .16); }); };
  $('z-finestra').onclick = cambiaTempo;
  // oggetti: ogni clic cambia stato e il cartello dice cosa e' successo
  const dico = (s) => { $('cartello').textContent = s; };
  const CANALI = ['Tv spenta', 'Canale 1: ping pong', 'Canale 2: il ballo del pomodoro', 'Canale 3: tramonto in diretta', 'Canale 4: nessun segnale'];
  $('z-tv').onclick = () => { st.tv = (st.tv + 1) % CANALI.length; dico(CANALI[st.tv]); Suoni.fruscio(st.tv === 4); if (st.tv !== 4) Suoni.note([st.tv ? 84 : 60], .05, .08, 'square'); };
  const LAVE = ['Lava rossa', 'Lava verde', 'Lava blu', 'Lava viola', 'Lampada lava spenta'];
  $('z-lava').onclick = () => { st.lava = (st.lava + 1) % LAVE.length; dico(LAVE[st.lava]); Suoni.note(st.lava === 4 ? [55] : [57 + st.lava * 3, 64 + st.lava * 3], .12, .14); };
  const DENTRO = ['Calzini spaiati', 'Vecchie cassette', 'Qualcuno dormiva qui'];
  DENTRO.forEach((s, i) => { $('z-cassetto' + i).onclick = () => { const si = st.cassetti[i] = !st.cassetti[i]; dico(si ? s : 'Cassetto chiuso'); Suoni.soffio(.4, si ? 900 : 600, .3); }; });
  // zaino e libri: con lo zaino chiuso i libri dentro non si vedono
  const libriZona = () => { const z = $('z-libri'), t = st.libri ? 'Togli i libri dallo zaino' : 'Metti i libri nello zaino'; z.hidden = st.libri && !st.zaino; z.dataset.r = st.libri ? '84,284,34,18' : '129,318,39,24'; z.dataset.t = t; z.setAttribute('aria-label', t); posa(z); };
  $('z-zaino').onclick = () => { st.zaino = !st.zaino; libriZona(); dico(st.zaino ? 'Zaino aperto' : 'Zaino chiuso'); Suoni.soffio(.3, st.zaino ? 3200 : 2400, .2); };
  $('z-libri').onclick = () => { st.libri = !st.libri; st.zaino = true; libriZona(); st.sopra = null; dico(st.libri ? 'Libri nello zaino' : 'Libri fuori'); Suoni.note(st.libri ? [50, 48, 46, 45, 43] : [43, 45, 46, 48, 50], .16, .2, 'triangle'); };
  $('z-joystick').onclick = () => { S.avvia('joy'); Suoni.note([64, 60, 64, 60], .16, .06, 'square'); };
  $('z-sedia').onclick = () => { S.avvia('sedia'); Suoni.soffio(1.6, 700, .22); };
  $('z-pianta').onclick = () => { S.avvia('acqua'); dico('La pianta ringrazia'); setTimeout(() => Suoni.note([88, 93, 86, 91, 95, 89, 94, 87], .15, .07), 700); };
  $('z-mappamondo').onclick = () => { S.giraMondo(); Suoni.soffio(2.2, 1400, .12); };
  $('z-orologio').onclick = () => { S.avvia('ore'); dico('Sono le ' + new Date().toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })); Suoni.note([79, 76], .28, .16); };
  const LUCINE = ['Lucine automatiche', 'Lucine a festa', 'Lucine spente'];
  $('z-lucine').onclick = () => { st.lucine = (st.lucine + 1) % LUCINE.length; dico(LUCINE[st.lucine]); Suoni.note(st.lucine === 1 ? [84, 88, 91] : [79], .07, .08); };
  $('z-foto').onclick = () => { tela.toBlob((b) => { const u = URL.createObjectURL(b); crea('a', { href: u, download: 'retro-timer-' + oggi() + '.png' }).click(); setTimeout(() => URL.revokeObjectURL(u), 5000); }); S.avvia('lampo'); dico('Foto salvata'); Suoni.soffio(.06, 6000, .4); };
  $('z-radio').onclick = () => { Suoni.cambia('lofi'); suoniMostra(); };

  // ---------- entrare e uscire dal computer
  let dentro = false, muove = false; const attesa = (ms) => new Promise((r) => setTimeout(r, fermo.matches ? 0 : ms));
  const ingrandisci = () => { const r = scena.getBoundingClientRect(), k = Math.max(innerWidth / (100 * scala), innerHeight / (64 * scala)) * 1.04; return `translate(${innerWidth / 2 - (r.left + r.width / 2)}px,${innerHeight / 2 - (r.top + r.height * .4333)}px) scale(${k})`; };
  const entra = async () => { if (dentro || muove) return; muove = true; $('cartello').classList.remove('si'); st.sopraPc = false; S.avvia('clic'); Suoni.note([96, 90], .07, .1, 'square'); await new Promise((r) => setTimeout(r, 380)); $('comandi').hidden = true; scena.classList.add('zoom'); scena.style.transform = ingrandisci(); await attesa(760); S.finisciTende(); dentro = true; $('pc').hidden = false; $('pc').classList.add('acceso'); $('stanza').inert = true; sfondoMisura(); disponi(); $('esci').focus({ preventScroll: true }); await attesa(520); $('pc').classList.remove('acceso'); muove = false; };
  const esci = async () => { if (!dentro || muove) return; muove = true; dentro = false; $('pc').hidden = true; $('stanza').inert = false; await attesa(30); scena.style.transform = ''; await attesa(760); scena.classList.remove('zoom'); if ($('popup').hidden) $('comandi').hidden = false; $('z-pc').focus({ preventScroll: true }); $('cartello').classList.remove('si'); muove = false; };
  $('z-pc').onclick = entra; $('esci').onclick = esci; addEventListener('keydown', (e) => { if (e.key === 'Escape' && $('popup').hidden) esci(); });

  // ---------- finestre
  let alto = 10; const finestre = [...document.querySelectorAll('.fin')], davanti = (f) => { finestre.forEach((g) => g.classList.toggle('davanti', g === f)); f.style.zIndex = ++alto; };
  const dentroVetro = (f) => { const v = $('vetro'), x = Math.min(Math.max(0, f.offsetLeft), Math.max(0, v.clientWidth - f.offsetWidth - 8)), y = Math.min(Math.max(58, f.offsetTop), Math.max(58, v.clientHeight - f.offsetHeight - 10)); f.style.left = x + 'px'; f.style.top = y + 'px'; f.style.right = 'auto'; };
  let visto = false; const disponi = () => { if (!visto) { visto = true; if ($('vetro').clientHeight < 640) { $('f-suoni').hidden = true; vociMostra(); } } finestre.forEach((f) => { if (!f.hidden) dentroVetro(f); }); };
  const apri = (f, si) => { f.hidden = !si; if (si) { davanti(f); if (dentro) dentroVetro(f); } vociMostra(); };
  for (const f of finestre) {
    const corpo = crea('div', { className: 'corpo' }); corpo.append(...f.childNodes); const barra = crea('div', { className: 'barra' }, crea('span', { textContent: f.dataset.nome })); f.append(barra, corpo); f.setAttribute('aria-label', f.dataset.nome); f.hidden = 'chiusa' in f.dataset;
    const x = crea('button', { className: 'tasto', textContent: 'x', onclick: () => apri(f, false) }); x.setAttribute('aria-label', 'Chiudi ' + f.dataset.nome); barra.append(x);
    f.addEventListener('pointerdown', () => davanti(f));
    barra.addEventListener('pointerdown', (e) => { if (e.target.closest('button')) return; barra.setPointerCapture(e.pointerId); const dx = e.clientX - f.offsetLeft, dy = e.clientY - f.offsetTop; const m = (v) => { f.style.right = 'auto'; f.style.left = v.clientX - dx + 'px'; f.style.top = v.clientY - dy + 'px'; dentroVetro(f); }; barra.addEventListener('pointermove', m); const giu = () => { barra.removeEventListener('pointermove', m); }; barra.addEventListener('pointerup', giu, { once: true }); barra.addEventListener('pointercancel', giu, { once: true }); });
    const b = crea('button', { textContent: f.dataset.nome, onclick: () => apri(f, f.hidden) }); b.dataset.f = f.id; $('voci').append(b);
    if (f.dataset.icona) $('icone').append(crea('button', { onclick: () => apri(f, true) }, crea('img', { src: RISORSE.img[f.dataset.icona], alt: '' }), f.dataset.nome));
  }
  $('icone').append(crea('button', { onclick: apriDurate }, crea('img', { src: RISORSE.img['i-durate'], alt: '' }), 'Durate'));
  const vociMostra = () => $('voci').querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', !$(b.dataset.f).hidden)); vociMostra(); davanti($('f-timer'));

  // compiti
  let compiti = ricorda('compiti') || [{ t: 'Scegliere su cosa lavorare', f: false }, { t: 'Bere un bicchiere d\'acqua', f: false }];
  const compitiMostra = () => { ricorda('compiti', compiti); $('lista').replaceChildren(...compiti.map((c, i) => { const s = crea('input', { type: 'checkbox', checked: c.f, onchange: () => { c.f = s.checked; ricorda('compiti', compiti); } }), v = crea('button', { className: 'via', textContent: 'x', onclick: () => { compiti.splice(i, 1); compitiMostra(); } }); v.setAttribute('aria-label', 'Togli ' + c.t); return crea('li', {}, crea('label', { className: 'spunta' }, s, crea('span', { className: 'quadro' }), crea('span', { textContent: c.t })), v); })); };
  $('nuovo').onsubmit = (e) => { e.preventDefault(); const t = $('n-testo').value.trim(); if (!t) return; compiti.push({ t, f: false }); $('n-testo').value = ''; compitiMostra(); $('lista').scrollTop = 1e6; if (dentro) dentroVetro($('f-compiti')); }; compitiMostra();

  // suoni
  for (const k in Suoni.nomi) { const b = crea('button', { className: 'tasto', textContent: Suoni.nomi[k], onclick: () => { if (k === 'pioggia') piove(!Suoni.attivi.pioggia); else { Suoni.cambia(k); suoniMostra(); } } }); b.dataset.k = k; $('canali').append(b); }
  const suoniMostra = () => { const a = Object.keys(Suoni.attivi); $('canali').querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', a.includes(b.dataset.k))); $('etichetta').textContent = a.length ? a.map((k) => Suoni.nomi[k]).join(' + ') : 'Nessun nastro'; document.querySelector('.nastro').classList.toggle('gira', a.length > 0); }; suoniMostra();
  $('volume').value = ricorda('volume') ?? 50; Suoni.volume($('volume').value / 100); $('volume').oninput = (e) => { Suoni.volume(e.target.value / 100); ricorda('volume', +e.target.value); };
  $('c-sole').oninput = (e) => { prova = e.target.value / 100; provaFino = performance.now() + 5000; }; $('c-pioggia').onchange = (e) => piove(e.target.checked);

  // ---------- disegno
  const sf = $('sfondo'); let pae = null;
  function sfondoMisura() { const v = $('vetro'), w = v.clientWidth, h = v.clientHeight; if (!w) return; const k = Math.max(w / 640, h / 360); Object.assign(sf.style, { width: 640 * k + 'px', height: 360 * k + 'px', left: (w - 640 * k) / 2 + 'px', top: h - 360 * k + 'px' }); }
  const S = await Luce.Stanza.crea(tela); const mappa = await Luce.carica(RISORSE.img.sfondo);
  pae = new Luce.Paesaggio(mappa, { oriz: 228, s: 1.5, stelle: 170, nuvole: 11, gocce: 190, r: 27, x0: 300, y0: 60, x1: 380, y1: 222, lx: 330, ly: 66, w3: 360, fumo: [463, 226] });
  const sx = sf.getContext('2d'), sim = new ImageData(640, 360); for (let i = 3; i < sim.data.length; i += 4) sim.data[i] = 255;
  addEventListener('resize', () => { misura(); if (dentro) disponi(); }); addEventListener('mousemove', (e) => { S.px = (e.clientX / innerWidth - .5) * 2; }); misura(); mostra();
  setInterval(batti, 200);
  let prec = 0, ppc = 0, precTv = 0; const PASSO = 1000 / 12, oraMostra = () => { $('ora').textContent = new Date().toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' }); };
  const gira = (n) => {
    requestAnimationFrame(gira); if (!dentro && prec) S.schermoTv((n - precTv) / 1000, st); precTv = n; const dt = n - prec; if (dt < (S.attivo && !dentro ? PASSO / 2 : PASSO) - 4) return; prec = n; const d = Math.min(.25, dt / 1000), p = sole(); st.p = p; st.scatto = prova !== null; st.lampada = accesa(); st.testo = testo(); st.quota = T.resta / T.tot; st.va = T.va; st.fase = T.fase; st.musica = !!Suoni.attivi.lofi; st.dt = d;
    if (!dentro) { S.fotogramma(fermo.matches ? Math.min(d, .001) : d, st); if (fermo.matches) { S.pp = p; if (!S.tendeInMoto()) S.pioggia = st.pioggia ? 1 : 0; S.lampada = st.lampada ? 1 : 0; } ppc = S.pp; }
    else { ppc += (p - ppc) * Math.min(1, d * (st.scatto ? 9 : 1.6)); S.pp = ppc; if (!fermo.matches) S.t += d; S.pioggia += ((st.pioggia ? 1 : 0) - S.pioggia) * Math.min(1, d * 1.5); pae.disegna(ppc, S.t, S.pioggia); const b = pae.b, o = sim.data; for (let i = 0, j = 0; i < b.length; i += 3, j += 4) { o[j] = b[i]; o[j + 1] = b[i + 1]; o[j + 2] = b[i + 2]; } sx.putImageData(sim, 0, 0); if (prova === null) $('c-sole').value = ppc * 100; oraMostra(); }
  };
  requestAnimationFrame(gira); apriDurate(); document.documentElement.dataset.pronto = '1';
  window.retroTimer = { T, cfg, S };
})();
