/* Motore grafico: colora il paesaggio, muove gli oggetti e calcola luci e ombre della stanza, pixel per pixel. */
(() => {
  'use strict';
  const W = 640, H = 360, CX = 320, CY = 105, D = 420, TAU = Math.PI * 2;
  const { sin, cos, abs, min, max, floor, round, hypot, sqrt } = Math;
  const lim = (v) => v < 0 ? 0 : v > 1 ? 1 : v, liscio = (a, b, v) => { v = lim((v - a) / (b - a)); return v * v * (3 - 2 * v); };
  const hex = (s) => [0, 2, 4].map((i) => parseInt(s.slice(i, i + 2), 16));
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const BAY = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + .5) / 16);

  // ---------- colori del cielo: 9 fasce + 4 strati di terra, dal pomeriggio alla notte
  const CIELI = [
    '4f77b0 6f93bf 93adc6 b9c4c0 dccfae f3d79a ffe19a ffeab0 fff3cc d2a27c b98a55 97703f 5f4630',
    '5c76a8 7f8fb4 a9a5b6 d3b5ad f0c195 fbce86 ffdc8c ffe7a3 fff0bf d0926f b0704f 8a4f3a 57302f',
    '6b4a78 92547d bd627a dc7568 f08d58 f9a757 fdc065 ffd67e ffe69c b8604f 95473f 6d3136 45212c',
    '3d2752 5a2f5e 813a65 a94863 cc5a58 e4724c f4924f fbb55f ffd27a 8f4058 683049 47233c 2d182c',
    '1d1838 2b2047 3f2a56 593563 79426a 9c536a bf6963 d98760 eaa86c 553052 3c2342 291a35 1b1226',
    '100f26 151530 1b1b3b 222247 2b2a53 36345e 433f68 524b71 625879 2c2647 201c39 17142c 100d20'
  ].map((r) => r.split(' ').map(hex));
  const tavola = (p) => { const t = lim(p) * (CIELI.length - 1), i = min(floor(t), CIELI.length - 2); return CIELI[i].map((c, k) => mix(c, CIELI[i + 1][k], t - i)); };
  const coloreSole = (p) => p < .35 ? mix(hex('fff8dc'), hex('ffe39a'), p / .35) : mix(hex('ffe39a'), hex('ff7a48'), lim((p - .35) / .45));

  // ---------- immagini
  const carica = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => { const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(i, 0, 0); ok({ w: i.width, h: i.height, d: x.getImageData(0, 0, i.width, i.height).data }); }; i.onerror = no; i.src = src; });

  // ---------- paesaggio
  class Paesaggio {
    constructor(mappa, o) {
      this.m = mappa; this.w = mappa.w; this.h = mappa.h; this.o = o; this.b = new Uint8ClampedArray(this.w * this.h * 3);
      let s = 7; const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
      this.stelle = Array.from({ length: o.stelle }, () => ({ x: floor(R() * this.w), y: floor(R() * R() * o.oriz), f: R() * TAU, l: R(), croce: R() > .9 }));
      this.nuvole = Array.from({ length: o.nuvole }, (_, i) => ({ x: R() * this.w * 1.4, y: 8 + (i + R() * .6) / o.nuvole * (o.oriz - 24), l: (30 + R() * 60) * o.s, v: .5 + R() * 1.1, k: floor(R() * 3), a: 1 + floor(R() * 2) }));
      this.gocce = Array.from({ length: o.gocce }, () => ({ x: floor(R() * this.w), y: R() * this.h, v: 5 + R() * 5 }));
      this.uccelli = { x: -30, y: 30 }; this.cadente = 0; this.pl = null;
    }
    sole(p) { const o = this.o; return [o.x0 + (o.x1 - o.x0) * p, o.y0 + (o.y1 - o.y0) * Math.pow(p, 1.25) * 1.12]; }
    disegna(p, t, pioggia) {
      const { w, h, b, o } = this, m = this.m.d, P = tavola(p), sole = coloreSole(p), notte = liscio(.55, .95, p);
      if (pioggia > .01) for (let i = 0; i < 13; i++) { const c = P[i], g = c[0] * .3 + c[1] * .45 + c[2] * .25; P[i] = mix(c, [g * .62 + 8, g * .7 + 12, g * .86 + 24], pioggia * .85); }
      const [sx, sy] = this.sole(p), R = o.r, r2 = R * R, al = [R * 1.35, R * 1.8, R * 2.5].map((v) => v * v), oriz = o.oriz + 10;
      const velo = 1 - pioggia * .92, alone = velo * (1 - liscio(.86, .97, p));
      // cielo a fasce, retino solo sui confini
      for (let y = 0; y < h; y++) {
        const f = min(8, y / oriz * 8.6), i = min(7, floor(f)), fr = (f - i - .5) * 2.4 + .5, a = P[i], c = P[min(8, i + 1)];
        for (let x = 0; x < w; x++) {
          const k = y * w + x; if (m[k * 4]) continue;
          const by = BAY[(y & 3) * 4 + (x & 3)]; let q = fr > by ? c : a;
          const dx = x - sx, dy = y - sy, d2 = dx * dx + dy * dy;
          if (d2 < al[2] && alone > .1) { if (d2 < r2) q = sole; else { const u = d2 < al[0] ? .5 : d2 < al[1] ? .3 : .15; q = mix(q, sole, (by < .55 ? u : u * .45) * alone); } }
          else if (d2 < r2) q = mix(q, sole, alone);
          b[k * 3] = q[0]; b[k * 3 + 1] = q[1]; b[k * 3 + 2] = q[2];
        }
      }
      const pt = (x, y, c, a = 1) => { x |= 0; y |= 0; if (x < 0 || y < 0 || x >= w || y >= h) return; const k = y * w + x; if (m[k * 4]) return; for (let i = 0; i < 3; i++) b[k * 3 + i] += (c[i] - b[k * 3 + i]) * a; };
      this.pt = pt;
      if (notte > .02 && velo > .2) {
        for (const s of this.stelle) { const v = notte * velo * (.35 + .65 * abs(sin(t * .9 + s.f))) * (.4 + s.l * .6); pt(s.x, s.y, [255, 241, 207], v); if (s.croce) for (const [a, c] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) pt(s.x + a, s.y + c, [255, 241, 207], v * .55); }
        const lx = o.lx, ly = o.ly + (1 - notte) * 40, lr = o.r * .72, lc = [255, 238, 192], la = liscio(.35, .95, notte) * velo;
        for (let y = -lr | 0; y <= lr; y++) for (let x = -lr | 0; x <= lr; x++) if (x * x + y * y <= lr * lr && (x + lr * .5) ** 2 + (y + lr * .32) ** 2 > lr * lr * .82) pt(lx + x, ly + y, lc, la);
        if (p > .9 && t % 23 < .7) { const u = (t % 23) / .7; for (let i = 0; i < 9; i++) pt(o.w3 + u * 60 - i * 2, 14 + u * 26 - i, [255, 246, 214], (1 - i / 9) * notte); }
      }
      // nuvole
      for (const n of this.nuvole) {
        const L = w + n.l * 2, x0 = ((n.x + t * n.v * o.s) % L) - n.l, base = P[min(8, floor(n.y / oriz * 8.6) + 2)];
        const c = mix(base, sole, .5 * (1 - notte) * velo), sc = mix(c, P[3], .5), lu = mix(c, sole, .45 * velo * (1 - notte));
        for (let j = -n.a - 2; j <= 2; j++) { const sm = j < 0 ? n.l * (.62 + j * .13) : j === 0 ? n.l : n.l * (.8 - j * .22), sh = n.l * (j < 0 ? .16 + .05 * n.k : .08 * j); for (let x = 0; x < sm; x++) pt(x0 + sh + x, n.y + j, j === 2 ? sc : j <= -n.a - 1 ? lu : c); }
      }
      // uccelli
      if (p < .7 && pioggia < .3) { const u = this.uccelli, x = (t * 9 * o.s) % (w * 2.4) - 40, c = mix(P[11], P[4], .2); for (const [a, d] of [[0, 0], [-9, 5], [-17, 9], [-12, -3]]) { const f = sin(t * 7 + a) > 0 ? 0 : 1, y = o.oriz * .42 + d + sin(t * .5) * 5; pt(x + a, y, c); pt(x + a - 1, y - 1 + f, c); pt(x + a + 1, y - 1 + f, c); pt(x + a - 2, y - 1 + f * 2, c); pt(x + a + 2, y - 1 + f * 2, c); } }
      // terra
      const lit = liscio(.42, .7, p + pioggia * .3), tardi = liscio(.62, .85, p + pioggia * .3), acc = [255, 210, 122], sc = mix(P[10], P[12], .55), giorno = (1 - liscio(.3, .8, p)) * velo;
      const T = []; T[1] = P[9]; T[2] = P[10]; T[3] = P[11]; T[4] = P[12]; T[5] = sc; T[7] = mix(P[11], P[12], .75); T[8] = mix(P[10], [255, 214, 160], .28 * giorno); T[9] = mix(T[8], P[12], .3); T[14] = mix(T[7], [190, 90, 60], .4 * giorno); T[11] = mix(P[11], P[12], .55); T[12] = mix(P[11], P[8], .3 * (1 - notte)); T[15] = mix(P[9], P[7], .42);
      const vetro = mix(sc, P[3], .25); T[6] = mix(vetro, acc, lit); T[13] = mix(vetro, acc, tardi); const bordo = .42 * (1 - liscio(.5, .95, p)) * velo;
      for (let k = 0, n = w * h; k < n; k++) { const i = m[k * 4]; if (!i) continue; let c; if (i === 10) { const g = m[(k + (k + w < n ? w : 0)) * 4]; c = mix(T[g && g !== 10 ? g : 3] || T[3], sole, bordo); } else c = T[i]; b[k * 3] = c[0]; b[k * 3 + 1] = c[1]; b[k * 3 + 2] = c[2]; }
      // fumo dal camino
      if (o.fumo) for (let i = 0; i < 11; i++) { const u = ((t * .22 + i / 11) % 1), x = o.fumo[0] + sin(u * 5 + t * .4) * 3 * u + u * 13, y = o.fumo[1] - u * 40; for (let a = 0; a < 2 + u * 3; a++) pt(x + a, y, mix(P[7], P[9], .4), .5 * (1 - u)); }
      if (pioggia > .05) { const c = mix(P[8], [170, 196, 220], .7); for (const g of this.gocce) { const y = (g.y + t * g.v * 34) % (h + 12) - 6; for (let j = 0; j < g.v; j++) { const Y = floor(y + j), X = floor(g.x - (y + j) * .12 + w) % w; if (Y >= 0 && Y < h) { const k = Y * w + X; for (let i = 0; i < 3; i++) b[k * 3 + i] += (c[i] - b[k * 3 + i]) * .5 * pioggia; } } } }
      return P;
    }
  }

  // ---------- cifre a pixel per il monitor
  const F5 = { 0: ['01110', '11011', '11011', '11011', '11011', '11011', '01110'], 1: ['00110', '01110', '00110', '00110', '00110', '00110', '01111'], 2: ['01110', '11011', '00011', '00110', '01100', '11000', '11111'], 3: ['11110', '00011', '00011', '01110', '00011', '00011', '11110'], 4: ['11011', '11011', '11011', '11111', '00011', '00011', '00011'], 5: ['11111', '11000', '11110', '00011', '00011', '11011', '01110'], 6: ['01110', '11000', '11000', '11110', '11011', '11011', '01110'], 7: ['11111', '00011', '00110', '00110', '01100', '01100', '01100'], 8: ['01110', '11011', '11011', '01110', '11011', '11011', '01110'], 9: ['01110', '11011', '11011', '01111', '00011', '00011', '01110'] };

  const INK = [36, 16, 31], DURATE = { mondo: 5, sedia: 3, joy: 1.5, ore: 1.7, clic: .36, lampo: .8, acqua: 3.2 };   // secondi

  // ---------- tende: velluto dal buio alla luce, oro della passamaneria, larghezza della tenda raccolta a ogni altezza
  const VELLUTO = ['34101e', '56182a', '7c2432', 'a03638', 'c25044', 'dc7454', 'f0a070'].map(hex), ORO = ['94602c', 'd89c48', 'ffdc8e'].map(hex), NODO = 138;
  const larghezzaTenda = (y) => (y < NODO ? 30 + 34 * (1 - (max(0, y - 22) / (NODO - 22)) ** 1.9) : 30 + 17 * (1 - (1 - min(1, (y - NODO) / 78)) ** 2));

  // ---------- lampada lava: cuore, corpo, bordo, liquido, luce sulla stanza (l'ultima e' spenta)
  const LAVE = [
    [[255, 176, 92], [240, 104, 66], [186, 60, 74], [92, 32, 72], [.55, .15, .18]],
    [[222, 246, 130], [122, 200, 92], [58, 140, 92], [24, 62, 66], [.20, .46, .16]],
    [[170, 236, 246], [84, 164, 226], [62, 96, 186], [34, 34, 92], [.12, .30, .56]],
    [[255, 190, 226], [222, 104, 190], [146, 66, 170], [58, 28, 88], [.46, .16, .48]],
    [[150, 84, 78], [122, 62, 68], [104, 50, 66], [84, 40, 62], [0, 0, 0]]
  ];

  // ---------- stanza
  class Stanza {
    static async crea(tela) {
      const nomi = ['stanza', 'tipi', 'luce', 'luce2', 'gatto', 'pianta', 'fuori', 'pomodoro-sveglio'], im = {};
      await Promise.all(nomi.map(async (n) => { im[n] = await carica(RISORSE.img[n]); }));
      return new Stanza(tela, im);
    }
    constructor(tela, im) {
      this.tela = tela; this.im = im; const n = W * H; this.n = n;
      const sep = (d, c) => { const o = new Uint8Array(n); for (let i = 0; i < n; i++) o[i] = d[i * 4 + c]; return o; };
      this.K0 = sep(im.tipi.d, 0); this.E0 = sep(im.tipi.d, 1); this.M = sep(im.tipi.d, 2);
      this.L0 = sep(im.luce.d, 0); this.S0 = sep(im.luce.d, 1); this.N0 = sep(im.luce.d, 2); this.TV = sep(im.luce2.d, 0); this.LV = sep(im.luce2.d, 1); this.FA = sep(im.luce2.d, 2);
      this.A0 = new Uint8ClampedArray(n * 3); for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) this.A0[i * 3 + c] = im.stanza.d[i * 4 + c];
      for (const k of ['A', 'K', 'E', 'L', 'S', 'N']) this[k] = this[k + '0'].slice();
      this.sole = new Uint8Array(n); this.raggi = new Uint8Array(n); this.firma = '';
      this.img = new ImageData(W, H); this.o = this.img.data; for (let i = 0; i < n; i++) this.o[i * 4 + 3] = 255;
      this.pic = document.createElement('canvas'); this.pic.width = W; this.pic.height = H; this.pc = this.pic.getContext('2d');
      this.fuori = new Paesaggio(im.fuori, { oriz: 100, s: .7, stelle: 60, nuvole: 7, gocce: 70, r: 13, x0: 66, y0: 26, x1: 190, y1: 104, lx: 60, ly: 30, w3: 100, fumo: null });
      this.schermo = new Paesaggio({ w: 100, h: 57, d: (() => { const d = new Uint8Array(100 * 57 * 4); for (let x = 0; x < 100; x++) { const a = 44 + sin(x / 13) * 3 + sin(x / 5) * 1, b = 50 + sin(x / 9 + 2) * 2; for (let y = 0; y < 57; y++) d[(y * 100 + x) * 4] = y > b ? 4 : y > a ? 2 : 0; } return d; })() }, { oriz: 42, s: .3, stelle: 20, nuvole: 3, gocce: 0, r: 7, x0: 66, y0: 12, x1: 82, y1: 48, lx: 14, ly: 12, w3: 30 });
      // chi fa ombra: oggetti sulla scrivania + gatto
      this.B = this.M.slice(); this.gx = 412; this.gy = 189; const g = im.gatto; for (let y = 0; y < 44; y++) for (let x = 0; x < 76; x++) if (g.d[(y * g.w + x) * 4 + 3]) this.B[(y + this.gy) * W + x + this.gx] = 255;
      this.polvere = Array.from({ length: 90 }, () => ({ x: Math.random() * W, y: Math.random() * H, f: Math.random() * TAU, v: .3 + Math.random() }));
      this.zeta = []; this.note = []; this.gatto = { sveglio: 0, da: 0, orecchio: 3, coda: 6 }; this.t = 0; this.lampada = 1; this.pioggia = 0; this.tv = 0; this.lum = 0; this.px = 0;
      this.cassetti = [0, 0, 0]; this.scossa = 0; this.acqua = []; this.mondo = 0; this.mondoDa = null; this.ore = 0; this.lampo = 0; this.te = 0; this.tvT = 0; this.tm = {}; this.sedia = 0; this.joy = 0; this.clic = 0; this.chiuse = 0; this.verso = 0; this.cambia = null; this.zaino = 0; this.libri = 0; this.attivo = false;
      this.pp = 0; this.pong = { x: 14, y: 12, a: 1, b: .7, g: 11, h: 11 }; this.K6 = 6;
    }
    // proietta la luce del sole attraverso i vetri su pavimento, pareti e scrivania
    calcolaSole(p) {
      const a = .2 + 5 * Math.pow(p, 1.2), m = 1.72 - 1.45 * Math.pow(p, .8), f = a.toFixed(2) + m.toFixed(2); if (f === this.firma) return; this.firma = f; this.a = a; this.m = m;
      const { K0, sole, raggi, B } = this, s35 = D / (D - 35);
      const vetro = (hx, hy) => { if (hy < 34 || hy > 172) return 0; const u = (hy - 22) / 150, b = larghezzaTenda(hy); if (hx < 176 + b || hx > 464 - b) { return (hx > 178 && hx < 462 && hx > 216 && hx < 424) ? .22 : 0; } if (hx > 314 && hx < 326) return 0; if (hy > 82 && hy < 88) return 0; return 1; };
      const blocca = (X, Y, z) => { if (z <= 35) return false; const bx = X + a * (z - 35), by = Y - m * (z - 35), sx = round(CX + (bx - CX) * s35), sy = round(CY + (by - CY) * s35); return sx >= 0 && sx < W && sy >= 0 && sy < H && B[sy * W + sx] > 0; };
      const luce = (X, Y, z) => { const v = vetro(X + a * z, Y - m * z); return v && !blocca(X, Y, z) ? v : 0; };
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const i = y * W + x, k = K0[i]; let v = 0; const sx = x + .5, sy = y + .5;
        if (k === 2 || (k === 6 && sy > 312)) { const s = (min(359, sy + (k === 6 ? 8 : 0)) - CY) / (272 - CY), z = D * (1 - 1 / s), X = CX + (sx - CX) / s, zc = z - 56 / m; if (z > 1) { v = luce(X, 272, z); if (v && zc > 0 && zc < 70) { const xc = X + a * (z - zc); if (xc > 176 && xc < 464) v = 0; } } }
        else if (k === 5 || k === 7) { const Y = k === 5 ? 216 : 195, s = (sy - CY) / (Y - CY), z = D * (1 - 1 / s); if (z > 0) v = luce(CX + (sx - CX) / s, Y, z); }
        else if (k === 3 || k === 4) { const X = k === 3 ? 72 : 568, s = (sx - CX) / (X - CX), z = D * (1 - 1 / s); if (z > 0) v = luce(X, CY + (sy - CY) / s, z); }
        sole[i] = v * 255;
      }
      // fasci di luce nell'aria (meta risoluzione)
      for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) {
        let q = 0; const zmin = K0[y * W + x] === 6 ? 40 : 0;
        for (let z = 14; z < 130; z += 13) { if (z < zmin) continue; const s = D / (D - z), X = CX + (x - CX) / s, Y = CY + (y - CY) / s; if (Y > 272 || X < 72 || X > 568) continue; q += luce(X, Y, z); }
        const v = min(255, q * 30); const i = y * W + x; raggi[i] = raggi[i + 1] = raggi[i + W] = raggi[i + W + 1] = v;
      }
    }
    punto(x, y, c, e) { x |= 0; y |= 0; if (x < 0 || y < 0 || x >= W || y >= H) return; const i = y * W + x; this.A[i * 3] = c[0]; this.A[i * 3 + 1] = c[1]; this.A[i * 3 + 2] = c[2]; if (e !== undefined) this.E[i] = e; }
    rett(x, y, w, h, c, e) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.punto(x + i, y + j, c, e); }
    strato(im, x0, y0, sposta, davanti) {
      const d = im.d; for (let y = 0; y < im.h; y++) { const dx = sposta ? sposta(y) : 0; for (let x = 0; x < im.w; x++) { const q = (y * im.w + x) * 4; if (!d[q + 3]) continue; const X = x0 + x + dx, Y = y0 + y; if (X < 0 || X >= W || Y >= H) continue; const i = Y * W + X; if (davanti(i, X, Y)) { this.A[i * 3] = d[q]; this.A[i * 3 + 1] = d[q + 1]; this.A[i * 3 + 2] = d[q + 2]; this.E[i] = 0; } } }
    }
    gattoInt(t) {
      const g = this.gatto; const v = this.te - g.da; if (g.sveglio > this.te) return v < .3 || g.sveglio - this.te < .4 ? 4 : v < 2.2 ? 9 : v % 1.6 < .8 ? 8 : 10;
      if (t > g.orecchio) { if (t > g.orecchio + .3) g.orecchio = t + 4 + Math.random() * 7; return 5; }
      if (t > g.coda) { const u = t - g.coda; if (u > 1.6) g.coda = t + 6 + Math.random() * 8; return u < .3 || u > 1.3 ? 6 : 7; }
      return [0, 1, 2, 3, 3, 2, 1, 0, 0][floor((t % 3.6) / .4)];
    }
    fotogramma(dt, st) {
      this.t += dt; const t = this.t, { A, K, E, L, S, N, n } = this;
      A.set(this.A0); K.set(this.K0); E.set(this.E0); L.set(this.L0); S.set(this.S0); N.set(this.N0);
      this.pp += (st.p - this.pp) * min(1, dt * (st.scatto ? 9 : 1.6)); if (abs(st.p - this.pp) < .0006) this.pp = st.p; const p = this.pp;
      this.pioggia += ((st.pioggia ? 1 : 0) - this.pioggia) * min(1, dt * 1.5); const pio = this.pioggia;
      this.lampada += ((st.lampada ? 1 : 0) - this.lampada) * min(1, dt * 7);
      const notte = liscio(.5, .95, p), P = this.fuori.disegna(p, t, pio), sc = coloreSole(p); this.calcolaSole(round(p * 160) / 160);
      this.muovi(st.dt, st); const chiuse = liscio(0, 1, this.chiuse);
      // tende
      const dietro = (i, X, Y) => !this.M[i] && !(X > 258 && X < 382 && Y > 111 && Y < 205) && this.K0[i] !== 5 && !(Y > 205 && this.K0[i] === 6);
      this.tende(t, pio, chiuse, dietro);
      this.cassettiera(); this.mappamondo(); this.zainoLibri(); this.joystick(); this.mouse();
      // pianta
      this.strato(this.im.pianta, 540, 200, (y) => round((sin(t * .9 + y * .03) * 1.7 + sin(this.te * 9) * 3 * this.scossa) * (max(0, 112 - y) / 112) ** 1.5), (i, X, Y) => { if (Y >= 314) return false; K[i] = 6; N[i] = 95; return true; });
      this.annaffiatoio();
      // gatto
      const g = this.im.gatto, f = this.gattoInt(t); for (let y = 0; y < 44; y++) for (let x = 0; x < 76; x++) { const q = (y * g.w + x + f * 76) * 4; if (!g.d[q + 3]) continue; const i = (y + this.gy) * W + x + this.gx; this.punto(x + this.gx, y + this.gy, [g.d[q], g.d[q + 1], g.d[q + 2]], 0); K[i] = 6; const bordo = y < 2 || !g.d[q - g.w * 4 + 3] || !g.d[q - g.w * 8 + 3]; N[i] = bordo ? 255 : 84; L[i] = 46; S[i] = max(0, 120 - x * 2); }
      this.sediaGirevole(); this.monitor(p, t, st, P); this.televisore(st); this.lava(t, st.lava);
      // orologio vero
      const ora = new Date(), giro = this.ore ** 2 * TAU, am = ora.getMinutes() / 60 * TAU - giro * 4, ah = (ora.getHours() % 12 + ora.getMinutes() / 60) / 12 * TAU - giro, as = ora.getSeconds() / 60 * TAU, nero = [48, 22, 34];
      for (let r = 0; r < 5; r++) this.punto(round(167 + sin(ah) * r), round(66 - cos(ah) * r), nero); for (let r = 0; r < 8; r++) this.punto(round(167 + sin(am) * r), round(66 - cos(am) * r), nero); for (let r = 0; r < 8; r += 1) this.punto(round(167 + sin(as) * r), round(66 - cos(as) * r), [196, 80, 60]);
      if (st.musica) { const v = floor(this.te * 12), on = (i, k) => abs(sin(v * 1.9 + i * 2.3 + k) * cos(v * .7 + i * 1.1)); // display della radio e dello stereo: barre a scatti veloci
        for (let i = 0; i < 4; i++) { const h = 1 + round(on(i, 0) * 5); this.rett(77 + i * 2, 174 - h, 1, h, [196, 80, 60], 190); }
        for (let i = 0; i < 8; i++) { const h = round(on(i, 2) * 3.4); this.rett(66 + i * 2, 140 - min(3, h), 1, min(3, h), i > 5 ? [255, 106, 69] : [122, 230, 150], 230); } }
      // ---------- luci
      const amb = mix(mix([.50, .42, .44], [.42, .28, .36], liscio(.1, .6, p)), [.17, .15, .27], notte).map((v, i) => v * (1 - pio * .25) + pio * [.0, .012, .03][i]);
      const cielo = mix(mix([.62, .54, .42], [.74, .40, .25], liscio(.1, .55, p)), [.10, .13, .26], notte).map((v, i) => v * (1 - pio * .55) + pio * [.06, .08, .12][i]).map((v) => v * (1 - chiuse * .35));
      const fS = (1 - liscio(.72, .95, p)) * (1 - pio) * (1 - chiuse * .85) * (.75 + .25 * sin(p * Math.PI)), sole = [sc[0] / 255 * 1.02 * fS, sc[1] / 255 * .86 * fS, sc[2] / 255 * .60 * fS];
      const tr = (.996 + .004 * sin(t * 13)) * this.lampada, lam = [1.22 * tr, .74 * tr, .32 * tr].map((v) => v * (.42 + .58 * liscio(.15, .75, p + pio * .4)));
      const sch = mix(P[4], P[6], .5).map((v) => v / 255 * (.34 + .3 * notte)), tvL = st.tv ? [.10, .34, .33].map((v) => v * (.85 + .15 * sin(t * 9)) * (.5 + notte)) : [0, 0, 0], lv = LAVE[st.lava][4].map((v) => v * (.35 + .75 * notte)), fl = st.lucine === 2 ? 0 : st.lucine === 1 ? max(.55, notte) : notte > .05 || pio > .3 ? max(notte, pio * .7) : 0, fa = (st.lucine === 1 ? mix([.95, .42, .36], [.45, .55, .85], .5 + .5 * sin(t * 1.4)) : [.95, .62, .28]).map((v) => v * fl * .8);
      const o = this.o, fb = this.fuori.b, fw = this.fuori.w, ox = 208 + round(this.px * 3), oy = 30, T9 = [sole[0] * .62 + cielo[0] * .35, sole[1] * .5 + cielo[1] * .3, sole[2] * .4 + cielo[2] * .3], ril = 1 / 255, rag = this.raggi, SO = this.sole, spenta = this.lampada;
      const V = [0, 0, 0], LL = [lam, sch, cielo, tvL, lv, fa, sole];
      for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) {
        const j = i * 3, q = i * 4; let R, G, B;
        if (K[i] === 0) { const u = ((y - oy) * fw + x - ox) * 3, rif = ((x + y) % 97 < 9 && y < 84) ? 9 : 0; R = fb[u] + rif; G = fb[u + 1] + rif; B = fb[u + 2] + rif; }
        else {
          let e = E[i]; if (e === 254) e = 255 * spenta; const l = L[i] * ril, s = S[i] * ril, c = N[i] * 1.4 * ril, a = this.TV[i] * ril, b = this.LV[i] * ril, z = this.FA[i] * ril; let w = SO[i] * ril; if (K[i] !== this.K0[i]) w = 0; const ten = K[i] === 9 ? 1 : 0;
          let r = amb[0] + l * lam[0] + s * sch[0] + c * cielo[0] + a * tvL[0] + b * lv[0] + z * fa[0] + w * sole[0] + ten * T9[0];
          let v = amb[1] + l * lam[1] + s * sch[1] + c * cielo[1] + a * tvL[1] + b * lv[1] + z * fa[1] + w * sole[1] + ten * T9[1];
          let u = amb[2] + l * lam[2] + s * sch[2] + c * cielo[2] + a * tvL[2] + b * lv[2] + z * fa[2] + w * sole[2] + ten * T9[2];
          if (e) { const h = e * ril; r += (1 - r) * h; v += (1 - v) * h; u += (1 - u) * h; }
          R = A[j] * r; G = A[j + 1] * v; B = A[j + 2] * u;
          if (e < 200) { const h = floor(rag[i] / 255 * 7 + BAY[(y & 3) * 4 + (x & 3)] * .8) / 7 * .46; R += sole[0] * 190 * h; G += sole[1] * 180 * h; B += sole[2] * 170 * h; }
          // spalla morbida: niente bruciature
          R = R > 235 ? 235 + (R - 235) * .4 : R; G = G > 225 ? 225 + (G - 225) * .4 : G; B = B > 215 ? 215 + (B - 215) * .4 : B;
        }
        o[q] = R; o[q + 1] = G; o[q + 2] = B;
      }
      this.sopra(t, st.dt, st, p, notte, pio, fS, sc);
      this.pc.putImageData(this.img, 0, 0);
      const x = this.tela.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(this.pic, 0, 0, this.tela.width, this.tela.height); this.schermoTv(0, st);
    }
    velo(x, y, c, a) { x |= 0; y |= 0; if (x < 0 || y < 0 || x >= W || y >= H) return; const q = (y * W + x) * 4, o = this.o; o[q] += (c[0] - o[q]) * a; o[q + 1] += (c[1] - o[q + 1]) * a; o[q + 2] += (c[2] - o[q + 2]) * a; }
    sopra(t, dt, st, p, notte, pio, fS, sc) {
      // lucine
      const li = RISORSE.lucine, festa = st.lucine === 1, acc = st.lucine === 2 ? 0 : festa ? 1 : max(notte, pio * .7), tinte = festa ? [[255, 96, 84], [112, 220, 140], [108, 170, 255], [255, 208, 96]] : [[255, 208, 112], [255, 150, 92], [255, 232, 176]]; for (let i = 0; i < li.length - 1; i++) { const [x0, y0] = li[i], [x1, y1] = li[i + 1]; for (let x = x0; x < x1; x++) this.velo(x, y0 + (y1 - y0) * (x - x0) / (x1 - x0), [40, 20, 32], .75); }
      li.forEach(([x, y], i) => { const v = acc * (festa ? .6 + .4 * sin(t * 3 + i * 1.6) : .72 + .28 * sin(t * 1.3 + i * 2.1)), c = mix([150, 112, 84], tinte[i % tinte.length], v); this.velo(x, y + 1, c, 1); this.velo(x, y + 2, c, 1); this.velo(x + 1, y + 1, c, 1); this.velo(x + 1, y + 2, mix(c, [120, 50, 40], .3), 1); if (v > .3) for (const [a, b] of [[-1, 1], [2, 2], [0, 3], [1, 0]]) this.velo(x + a, y + b, c, .35 * v); });
      // pulviscolo nei fasci
      for (const d of this.polvere) { d.x = (d.x + sin(t * .3 + d.f) * .25 * d.v - .12 + W) % W; d.y = (d.y + (.16 + sin(t * .5 + d.f) * .2) * d.v + H) % H; const i = (d.y | 0) * W + (d.x | 0), v = this.raggi[i] / 255 * fS; if (this.K[i] && v > .15) this.velo(d.x, d.y, [255, 240, 200], min(.85, v * 1.3) * (.5 + .5 * sin(t * 2 + d.f))); }
      // vapore della tazza
      for (let i = 0; i < 16; i++) { const u = (t * .28 + i / 16) % 1, x = 249 + sin(u * 7 + t * 1.1) * (1 + u * 3) + (i % 2) * 2, y = 209 - u * 30; this.velo(x, y, [255, 236, 214], .42 * (1 - u) * min(1, u * 6)); if (u > .3) this.velo(x + 1, y, [255, 236, 214], .22 * (1 - u)); }
      // falena attorno alla lampada
      if (notte > .4 && this.lampada > .5 && pio < .5) { const x = 188 + sin(t * 1.9) * 30 + sin(t * 5.3) * 5, y = 158 + cos(t * 2.3) * 16 + sin(t * 6.1) * 3, a = sin(t * 26) > 0; this.velo(x, y, [250, 226, 180], 1); this.velo(x - 1, y - (a ? 1 : 0), [214, 170, 120], .9); this.velo(x + 1, y - (a ? 1 : 0), [214, 170, 120], .9); }
      // zzz del gatto, cuori quando lo svegli, note dalla radio
      const g = this.gatto, sveglio = g.sveglio > this.te; if (!sveglio && (this.zt = (this.zt || 0) - dt) < 0) { this.zt = 1.8; this.zeta.push({ x: 428, y: 200, n: 0, s: 'z' }); }
      if (st.musica && (this.nt = (this.nt || 0) - dt) < 0) { this.nt = 1.1; this.zeta.push({ x: 84 + Math.random() * 14, y: 160, n: 0, s: 'n' }); }
      const FO = { z: ['11111', '00010', '00100', '01000', '11111'], c: ['01010', '11111', '11111', '01110', '00100'], n: ['00111', '00101', '00100', '01100', '11100'] }, CO = { z: [255, 240, 212], c: [240, 96, 84], n: [255, 214, 130] };
      this.zeta = this.zeta.filter((z) => (z.n += dt) < 3); for (const z of this.zeta) { const a = min(1, z.n * 4) * (1 - z.n / 3), x = z.x + z.n * 5 + sin(z.n * 3) * 2, y = z.y - z.n * 12, r = FO[z.s], gr = z.s !== 'z' || z.n > .9; r.forEach((l, j) => { if (!gr && (j === 1 || j === 3)) return; const Y = gr ? j : j / 2 | 0; [...l].forEach((b, i) => { if (b === '1' && (gr || i < 3)) { this.velo(x + i + 1, y + Y + 1, [40, 18, 34], a * .5); } }); [...l].forEach((b, i) => { if (b === '1' && (gr || i < 3)) this.velo(x + i, y + Y, CO[z.s], a); }); }); }
      // acqua sulla pianta
      this.acqua = this.acqua.filter((g) => (g.n += dt) < g.f); for (const g of this.acqua) if (g.n > 0) { const y = 217 + g.n * 40 + g.n * g.n * 110; for (let j = 0; j < 3; j++) this.velo(g.x + g.d * g.n, y - j, [150, 205, 235], .9 - j * .25); }
      // angoli luminosi attorno all'oggetto sotto il puntatore
      if (st.sopra) { const [x, y, w, h] = st.sopra, c = [255, 222, 140], a = .65 + .35 * sin(t * 5); for (const [X, Y, dx, dy] of [[x, y, 1, 1], [x + w - 1, y, -1, 1], [x, y + h - 1, 1, -1], [x + w - 1, y + h - 1, -1, -1]]) for (let i = 0; i < 5; i++) { this.velo(X + dx * i, Y, c, a); if (i) this.velo(X, Y + dy * i, c, a); } }
      // scintille del clic sul mouse
      if (this.clic > .3) for (const [a, b] of [[-3, -3], [0, -4], [3, -3], [-5, 0]]) for (let i = 0; i < 2; i++) this.velo(382 + a * (1 + i * .35), 229 + b * (1 + i * .35), [255, 241, 207], this.clic);
      // lampo della macchina fotografica
      if (this.lampo > .02) { const o = this.o, a = this.lampo * .92; for (let q = 0; q < o.length; q += 4) { o[q] += (255 - o[q]) * a; o[q + 1] += (246 - o[q + 1]) * a; o[q + 2] += (226 - o[q + 2]) * a; } }
      // cornice del monitor quando ci passi sopra
      if (st.sopraPc) { const c = [255, 222, 140], a = .65 + .35 * sin(t * 5); for (let x = 257; x < 383; x++) { this.velo(x, 110, c, a); this.velo(x, 205, c, a * .5); } for (let y = 110; y < 206; y++) { this.velo(257, y, c, a); this.velo(382, y, c, a); } }
    }
    svegliaGatto() { if (this.gatto.sveglio <= this.te) this.gatto.da = this.te; this.gatto.sveglio = this.te + 5; for (let i = 0; i < 3; i++) this.zeta.push({ x: 424 + i * 9, y: 198 - i * 3, n: -i * .25, s: 'c' }); }
    // ---------- animazioni avviate da un clic: usano il tempo reale (te), anche con le animazioni della stanza spente
    avvia(k) { if (k === 'acqua' && this.tm.acqua !== undefined && this.tm.acqua < 2.2) return; this.tm[k] = 0; }
    giraMondo() { this.mondoDa = this.mondo; this.avvia('mondo'); }
    muoviTende(cambia) { this.cambia = cambia; this.verso = 1; }
    tendeInMoto() { return !!this.cambia; }
    finisciTende() { if (this.cambia) this.cambia(); this.cambia = null; this.verso = 0; this.chiuse = 0; }
    muovi(dt, st) {
      this.te += dt; const { tm } = this, verso = (v, a, sec) => (v < a ? min(a, v + dt / sec) : max(a, v - dt / sec));
      for (const k in tm) { tm[k] += dt; if (tm[k] >= DURATE[k]) delete tm[k]; }
      const u = (k) => (k in tm ? tm[k] / DURATE[k] : null), lento = (v) => 1 - (1 - v) ** 3;
      for (let i = 0; i < 3; i++) this.cassetti[i] = verso(this.cassetti[i], st.cassetti[i] ? 1 : 0, .55);
      if (this.mondoDa !== null) { const v = u('mondo'); this.mondo = this.mondoDa + 3 * TAU * (v === null ? 1 : lento(v)); if (v === null) { this.mondo %= TAU; this.mondoDa = null; } }
      const s = u('sedia'); this.sedia = s === null ? 0 : 2 * TAU * lento(s);
      const j = u('joy'); this.joy = j === null ? 0 : sin(j * TAU * 3) * (1 - j * .5);
      this.ore = 'ore' in tm ? 1 - u('ore') : 0; this.clic = 'clic' in tm ? sin(u('clic') * Math.PI) : 0;
      this.lampo = 'lampo' in tm ? min(1, (1 - u('lampo')) * 1.35) ** 1.6 : 0;
      const a = tm.acqua; this.scossa = a === undefined ? 0 : liscio(.8, 1.2, a) * (1 - liscio(2.1, 3.2, a));
      if (a > .75 && a < 1.95) for (let i = 0; i < 2; i++) this.acqua.push({ x: 602 + Math.random() * 7, n: -Math.random() * .05, f: .5 + Math.random() * .2, d: Math.random() * 26 - 6 });
      // tende: chiudono, cambia il tempo, riaprono
      if (this.verso === 1) { this.chiuse = min(1, this.chiuse + dt / .9); if (this.chiuse === 1) { this.verso = 2; this.attesa = .3; const f = this.cambia; if (f) f(); } }
      else if (this.verso === 2) { if ((this.attesa -= dt) < 0) this.verso = 3; }
      else if (this.verso === 3) { this.chiuse = max(0, this.chiuse - dt / .9); if (!this.chiuse) { this.verso = 0; this.cambia = null; } }
      // zaino: resta aperto finche' i libri sono in volo
      const fine = 4 * .2 + .55, meta = st.libri ? fine : 0, volo = this.libri > 0 && this.libri < fine;
      this.zaino = verso(this.zaino, st.zaino || volo ? 1 : 0, .4); if (this.zaino === 1) this.libri = this.libri < meta ? min(meta, this.libri + dt) : max(meta, this.libri - dt);
      this.attivo = Object.keys(tm).length > 0 || this.verso > 0 || this.acqua.length > 0 || (this.zaino > 0 && this.zaino < 1) || volo || this.cassetti.some((c) => c > 0 && c < 1);
    }
    // pixel opaco sopra la stanza, illuminato come gli altri oggetti
    ogg(x, y, c, n = 84) { x = round(x); y = round(y); if (x < 0 || y < 0 || x >= W || y >= H) return; const i = y * W + x; this.A[i * 3] = c[0]; this.A[i * 3 + 1] = c[1]; this.A[i * 3 + 2] = c[2]; this.E[i] = 0; if (this.K[i] !== 6) { this.K[i] = 6; this.N[i] = n; this.S[i] = min(this.S[i], 60); } }
    // riempie una forma e le mette un contorno scuro di un pixel; f(x, y) da' il colore o null
    forma(x0, y0, x1, y1, f) {
      const w = x1 - x0 + 3, g = []; for (let y = y0 - 1; y <= y1 + 1; y++) for (let x = x0 - 1; x <= x1 + 1; x++) g.push(f(x, y));
      for (let i = 0; i < g.length; i++) { const x = i % w, X = x0 - 1 + x, Y = y0 - 1 + floor(i / w); if (g[i]) this.ogg(X, Y, g[i]); else if ((x && g[i - 1]) || (x < w - 1 && g[i + 1]) || g[i - w] || g[i + w]) this.ogg(X, Y, INK); }
    }
    ombra(cx, cy, rx, ry, q) { for (let y = floor(cy - ry); y <= cy + ry; y++) for (let x = floor(cx - rx); x <= cx + rx; x++) if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) { const j = (y * W + x) * 3; this.A[j] *= q; this.A[j + 1] *= q; this.A[j + 2] *= q; } }
    // sedia girevole: lo schienale ruota attorno al perno, davanti o dietro la seduta
    sediaGirevole() {
      const cx = 446, a = this.sedia, c = cos(a), s = sin(a), hw = 29 * abs(c) + 5 * abs(s), bx = cx + s * 23, by = 236 - (1 - c) * 1.5, hh = 47, fuori = c < 0;
      const ar = [222, 106, 56], lu = [236, 154, 96], sc = [196, 90, 50], ro = [152, 66, 52], fe = [108, 100, 120], fl = [152, 138, 160], fs = [72, 62, 84];
      this.ombra(cx, 339, 39, 7, .55);
      for (const [x, y] of [[-30, 338], [30, 338], [-16, 342], [16, 342]]) { const n = 30, y0 = 326; for (let i = 0; i <= n; i++) { const X = cx + x * i / n, Y = y0 + (y - 5 - y0) * i / n; for (let k = -1; k < 4; k++) this.ogg(X, Y + k, k === 0 ? fl : k === 1 ? fe : INK); } this.forma(cx + x - 3, y - 4, cx + x + 3, y + 3, (X, Y) => { const d = (X - cx - x) ** 2 + (Y - y + .5) ** 2; return d < 10 ? (X - cx - x + Y - y < -1 ? [146, 132, 116] : fs) : null; }); }
      this.forma(cx - 2, 304, cx + 2, 327, (X, Y) => (abs(X - cx) <= 2 && Y >= 304 && Y <= 327 ? (X < cx - 1 ? fl : X < cx + 1 ? fe : fs) : null));
      const schienale = () => {
        const px = round(cx + s * 14), su = round(by) + hh - 4; this.forma(px - 3, su, px + 3, 296, (X, Y) => (abs(X - px) <= 3 && Y >= su && Y <= 296 ? (X < px - 1 ? fl : fe) : null));
        const x0 = floor(bx - hw), x1 = Math.ceil(bx + hw), y0 = round(by) + 2, y1 = y0 + hh - 4;
        this.forma(x0, y0, x1, y1, (X, Y) => {
          if (Y < y0 || Y > y1) return null; const v = min(Y - y0, y1 - Y), h = hw - (v < 5 ? (5 - v) * min(1, hw / 18) * (v < 1 ? 1.25 : 1) : 0), d = X - bx; if (abs(d) > h) return null;
          if (Y < y0 + 2) return lu; if (d < -h + 2) return lu; if (Y > y1 - 3 && Y < y1) return ro; if (d > h - 3) return sc;
          if (abs(c) > .3 && v > 4) for (const k of [-13, 0, 13]) { const q = round(d - k * abs(c)); if (q === 0) return sc; if (q === 1) return lu; } return fuori ? mix(ar, lu, .25) : ar;
        });
      };
      const seduta = () => this.forma(cx - 34, 293, cx + 34, 306, (X, Y) => { const e = ((X - cx) / 34.5) ** 2 + ((Y - 299.5) / 6.6) ** 2; return e > 1 ? null : Y < 299 - abs(X - cx) * .05 ? [222, 142, 88] : Y < 302 ? [202, 84, 46] : [152, 58, 46]; });
      if (fuori) { schienale(); seduta(); } else { seduta(); schienale(); }
    }
    // zaino con lembo che si alza, e libri che volano dentro e fuori
    zainoLibri() {
      const a = this.zaino, A0 = this.A0, cx = 100.5, cy = 304, ry = 4.2 * a, q = a * a * (3 - 2 * a), LI = [[74, 128, 122], [240, 210, 158], [196, 76, 56], [226, 160, 76], [74, 96, 144]], RIP = [[129, 319], [131, 323.6], [129, 328], [131, 332], [129, 336]];
      const libro = (i, x, y, w, h) => { const c = LI[i], X0 = round(x), Y0 = round(y), WW = round(w), HH = round(h); for (let j = 0; j < HH; j++) for (let k = 0; k < WW; k++) { const b = !j || !k || j === HH - 1 || k === WW - 1; this.ogg(X0 + k, Y0 + j, b ? INK : j === 1 || (WW < HH && k === 1) ? mix(c, [255, 236, 200], .35) : (WW < HH ? j > 3 && j < 6 : false) ? [240, 217, 174] : j === HH - 2 ? mix(c, INK, .4) : c); } };
      const pos = LI.map((_, i) => { const u = lim((this.libri - i * .2) / .55); return u * u * (3 - 2 * u); });
      if (a > 0) {
        for (let y = 294; y < 299; y++) for (let x = 91; x < 110; x++) { const i = y * W + x, f = i + 19; if (this.K0[f] !== 2) continue; for (let c = 0; c < 3; c++) this.A[i * 3 + c] = A0[f * 3 + c]; this.K[i] = 2; this.N[i] = this.N0[f]; this.L[i] = this.L0[f]; this.S[i] = this.S0[f]; }
        const alt = 7 + 11 * q, cima = round(cy - alt);
        for (let x = 93; x <= 107; x++) for (let k = 0; k < 6; k++) if (k < 2 || x < 95 || x > 105) this.ogg(x, cima - 4 + k, INK);
        this.forma(80, cima, 121, 305, (X, Y) => { const e = ((X - cx) / 19.5) ** 2 + ((Y - cy) / alt) ** 2; return Y > cy || e > 1 ? null : e > .74 ? [142, 166, 138] : [58, 98, 100]; });
        this.forma(82, 299, 119, 309, (X, Y) => (((X - cx) / 18.5) ** 2 + ((Y - cy) / max(.6, ry)) ** 2 <= 1 ? [38, 22, 40] : null));
      }
      const disegna = (i) => { const p = pos[i], [x, y] = RIP[i], tx = 86 + i * 6, ty = 304 - 17 * q; libro(i, x + (tx - x) * p, y + (ty - y) * p - sin(p * Math.PI) * 34, 36 - 29 * p, 5.5 + 14.5 * p); };
      if (a > 0) {
        for (let i = 0; i < 5; i++) if (pos[i] > .8) disegna(i);
        // fronte dello zaino, davanti ai libri infilati
        for (let y = 303; y < 330; y++) for (let x = 80; x < 122; x++) { const k = y * W + x, e = ((x - cx) / 18.5) ** 2 + ((y - cy) / max(.6, ry)) ** 2; if (this.K0[k] !== 6 || y <= cy || e <= 1) continue; for (let c = 0; c < 3; c++) this.A[k * 3 + c] = e < 1.35 && y < 311 ? INK[c] : A0[k * 3 + c]; this.K[k] = 6; }
      }
      for (let i = 4; i >= 0; i--) if (pos[i] <= .8) disegna(i);
    }
    joystick() {
      if (!this.joy) return; const A0 = this.A0, dx = (y) => round(this.joy * 6 * (223 - y) / 17), px = [];
      for (let y = 206; y < 223; y++) for (let x = 396; x < 406; x++) { const i = y * W + x, f = i + 11; if (!this.M[i]) continue; px.push([x, y, A0[i * 3], A0[i * 3 + 1], A0[i * 3 + 2]]); for (let c = 0; c < 3; c++) this.A[i * 3 + c] = A0[f * 3 + c]; this.K[i] = this.K0[f]; this.N[i] = this.N0[f]; this.L[i] = this.L0[f]; this.S[i] = this.S0[f]; }
      for (const [x, y, ...c] of px) this.ogg(x + dx(y), y, c);
    }
    mouse() {
      if (this.clic < .05) return; const A0 = this.A0, giu = this.clic > .45 ? 1 : 0;
      if (giu) for (let y = 236; y >= 228; y--) for (let x = 377; x < 392; x++) { const i = y * W + x; if (!this.M[i]) continue; const s = i - W; for (let c = 0; c < 3; c++) this.A[i * 3 + c] = this.M[s] && y > 228 ? A0[s * 3 + c] : A0[(y * W + 393) * 3 + c]; }
      if (giu) for (let y = 230; y < 233; y++) for (let x = 380; x < 384; x++) this.ogg(x, y, [244, 146, 79]);
    }
    // tende di velluto: pieghe calcolate riga per riga, raccolte da un cordone, con mantovana a festoni
    tende(t, pio, chiuse, dietro) {
      const vento = .7 + pio * 1.3, sciolta = liscio(0, .3, chiuse);
      const metti = (X, Y, c, inv) => { const i = Y * W + X; if (X < 0 || X >= W || !dietro(i, X, Y)) return; const j = i * 3; this.A[j] = c[0]; this.A[j + 1] = c[1]; this.A[j + 2] = c[2]; this.E[i] = 0; this.K[i] = 9; this.N[i] = 150; this.L[i] = min(150, this.L0[i]) * (inv ? .35 : 1); };
      const tono = (v, X, Y) => VELLUTO[max(0, min(VELLUTO.length - 1, floor(v + (BAY[(Y & 3) * 4 + (X & 3)] - .5) * .55)))];
      for (const inv of [false, true]) {
        const ex = (e) => (inv ? 463 - e : 176 + e), fase = inv ? 2 : 0;
        for (let Y = 24; Y < 216; Y++) {
          const y = Y - 22, nodo = min(1, abs(Y - NODO) / 45), soffio = (sin(t * .8 + y * .025 + fase) + sin(t * 1.7 + y * .05 + fase * 2) * .4) * vento * 2.2 * (y / 194) ** 1.4 * (nodo + (1 - nodo) * sciolta) * (1 - chiuse * .7);
          const largo = larghezzaTenda(Y), w = round(largo + (145 - largo) * chiuse + soffio), sotto = Y > NODO ? 1 - sciolta : 0;
          for (let e = 0; e <= w; e++) {
            const X = ex(e), s = e / w; if (e === w || Y === 215) { metti(X, Y, INK, inv); continue; }
            if (e >= w - 3) { metti(X, Y, e === w - 3 ? VELLUTO[0] : (Y + (inv ? 1 : 0)) % 4 < 2 ? ORO[2] : ORO[1], inv); continue; }
            // pieghe irregolari: cresta chiara verso la luce, valle scura e stretta
            const q = s * 6 + sin(s * 9 + fase) * .28 + sin(y * .021 + s * 4 + fase) * .16, n = floor(q), f = inv ? 1 - (q - n) : q - n;
            let v = f < .3 ? 2.6 + f / .3 * 2.6 : f < .78 ? 5.2 - (f - .3) / .48 * 3 : f < .93 ? 1.2 - (f - .78) * 5 : .9; v += ((n * 7) % 3 - 1) * .35;
            v += chiuse * .7 * sin(s * TAU * 15 + sin(y * .03) * .6);
            v -= (1 - sciolta) * max(0, 1 - abs(Y - NODO - 4) / 12) * 1.5; if (sotto) v -= .25; if (Y < 44) v -= (44 - Y) / 9;
            // ricamo tono su tono, segue la stoffa
            const U = floor(s * 60) % 15 - 7, R = (Y + (floor(s * 4) % 2) * 9) % 18 - 9, m = abs(U) + abs(R); if (m === 2 || m === 0) v += 1.1;
            if (Y > 203) { const g = Y - 204; metti(X, Y, g === 0 || g === 6 ? VELLUTO[0] : g < 6 ? ORO[g === 1 ? 2 : (floor(s * 60) + g) % 4 < 2 ? 1 : v > 3 ? 1 : 0] : (floor(s * 60) % 2 ? ORO[v > 3 ? 1 : 0] : VELLUTO[0]), inv); continue; }
            metti(X, Y, tono(v, X, Y), inv);
          }
        }
        // cordone e nappa, solo con la tenda raccolta
        if (sciolta < .5) {
          const w = round(larghezzaTenda(NODO)); for (let e = -1; e <= w + 1; e++) { const y0 = NODO - 3 + round(sin(e / w * Math.PI) * 3 + e / w * 2); for (let k = -1; k < 5; k++) metti(ex(e), y0 + k, k < 0 || k > 3 || e < 0 || e > w ? INK : ORO[(e + k) % 4 < 2 ? 2 : (e + k) % 4 === 2 ? 1 : 0], inv); }
          const nx = w - 7, os = round(sin(t * 1.1 + fase) * .8); for (let k = 0; k < 19; k++) { const h = k < 4 ? 1 : k < 8 ? 2 : k < 10 ? 1 : 2 + (k > 14 ? 1 : 0); for (let x = -h - 1; x <= h + 1; x++) metti(ex(nx + x + (k > 9 ? os : 0)), NODO + 4 + k, abs(x) > h || k === 18 ? INK : k > 9 ? ORO[(x + 8) % 2 ? 2 : 0] : ORO[x < 0 ? 2 : 1], inv); }
        }
      }
      // mantovana
      const passo = 32; for (let X = 176; X < 464; X++) {
        const f = ((X - 176) % passo + .5) / passo, g = sin(f * Math.PI), fondo = round(35 + g * 7); for (let Y = 23; Y <= fondo + 3; Y++) {
          let c; if (Y === fondo + 3) c = INK; else if (Y > fondo) c = ORO[Y === fondo + 1 ? 2 : X % 2 ? 1 : 0]; else if (Y === fondo) c = VELLUTO[0];
          else { const h = (Y - 23) / (fondo - 23), r = h * 3.2 + (1 - g) * .4; c = Y < 25 ? ORO[Y === 23 ? 2 : 1] : tono(4.9 - (r - floor(r)) * 3.4 - (1 - g) * 1.7 - (f > .5 ? .5 : 0), X, Y); }
          metti(X, Y, c, X > 320);
        }
        for (let Y = fondo + 4; Y < fondo + 7; Y++) { const i = Y * W + X; if (this.K[i] === 9) for (let k = 0; k < 3; k++) this.A[i * 3 + k] *= .62; }
      }
      for (let n = 0; n <= 9; n++) { const x0 = min(462, max(177, 176 + n * passo)); for (let k = 0; k < 13; k++) { const h = k < 3 ? 1 : k < 5 ? 2 : k < 6 ? 1 : 2; for (let x = -h - 1; x <= h + 1; x++) metti(x0 + x, 33 + k, abs(x) > h || k === 12 ? INK : ORO[k > 5 ? ((x + 8) % 2 ? 1 : 0) : x < 0 ? 2 : 1], x0 > 320); } }
    }
    // annaffiatoio: entra da destra, si inclina, versa, esce
    annaffiatoio() {
      const t = this.tm.acqua; if (t === undefined) return; const dentro = liscio(0, .5, t) * (1 - liscio(2.3, 2.9, t)), r = -.62 * liscio(.45, .8, t) * (1 - liscio(1.95, 2.3, t)), ox = 626 + (1 - dentro) * 46, oy = 214 - sin(dentro * Math.PI) * 5, c = cos(r), s = sin(r);
      const ch = [126, 190, 190], me = [78, 146, 150], sc = [52, 98, 112];
      this.forma(floor(ox - 26), floor(oy - 22), min(W - 2, floor(ox + 24)), floor(oy + 22), (X, Y) => {
        const dx = X - ox, dy = Y - oy, x = dx * c + dy * s, y = -dx * s + dy * c;
        if (abs(x) <= 8 - (y < 0 ? 1 : 0) && y >= -6 && y <= 7) return y < -4 ? ch : x < -4 ? ch : x > 4 ? sc : y > 0 && y < 2 ? [240, 217, 174] : me;   // corpo
        const u = (-7 - x) / 11; if (u >= 0 && u <= 1 && abs(y - (4 - u * 11)) < 1.7 - u * .4) return u > .5 ? ch : me;   // becco
        if (x < -17 && x > -20.5 && abs(y + 7.5) < 3.4) return [224, 170, 88];   // rosetta
        const d = hypot(x - 8, y + 1); return x > 7 && d > 4.4 && d < 6.6 ? sc : null;   // manico
      });
    }
    // cassetti: il frontale scende verso chi guarda e scopre l'interno
    cassettiera() {
      const X = 515, LA = 77, AL = 22, A0 = this.A0, nero = [36, 16, 31];
      for (let n = 0; n < 3; n++) {
        const Y = 217 + n * 26, s = round((1 - (1 - this.cassetti[n]) ** 2) * 12); if (!s) continue;
        this.rett(X, Y, LA, s, nero); this.rett(X + 2, Y + 1, LA - 4, s - 1, [58, 28, 34]);
        const riga = (x, y, w, h, c) => { const v = min(h, s - y); if (v > 0) this.rett(X + x, Y + y, w, v, c); };
        if (n === 0) [[201, 74, 58], [240, 217, 174], [74, 128, 122], [224, 141, 69], [72, 94, 140]].forEach((c, i) => { const x = 5 + i * 14; riga(x, 4, 11, 8, nero); riga(x + 1, 3, 9, 8, c); riga(x + 1, 6, 9, 1, mix(c, [255, 255, 255], .45)); riga(x + 1, 8, 9, 1, mix(c, [255, 255, 255], .45)); });
        if (n === 1) [[224, 141, 69], [74, 128, 122], [168, 63, 56], [216, 185, 138]].forEach((c, i) => { const x = 5 + i * 17; riga(x, 3, 15, 9, nero); riga(x + 1, 4, 13, 8, c); riga(x + 3, 5, 9, 2, [246, 230, 192]); riga(x + 4, 8, 2, 2, nero); riga(x + 9, 8, 2, 2, nero); });
        if (n === 2) { const im = this.im['pomodoro-sveglio'], d = im.d; for (let y = 0; y < s - 1; y++) for (let x = 0; x < im.w; x++) { const q = (y * 2 * im.w + x) * 4, p = ((y + 3) * im.w + x) * 4; if (q >= 0 && d[p + 3]) this.punto(X + 26 + x, Y + 1 + y, [d[p], d[p + 1], d[p + 2]]); } }
        for (let y = -1; y < AL + 3; y++) for (let x = 0; x < LA; x++) { const D = ((Y + y + s) * W + X + x) * 3; if (y >= AL) { for (let c = 0; c < 3; c++) this.A[D + c] *= .55; continue; } if (y < 0) continue; const o = ((Y + y) * W + X + x) * 3; for (let c = 0; c < 3; c++) this.A[D + c] = A0[o + c]; const i = D / 3; this.K[i] = 6; this.N[i] = this.N0[(Y + y) * W + X + x]; this.S[i] = this.L[i] = 0; }
      }
    }
    mappamondo() {
      const R = 11.5, CXM = 111.5, CYM = 36.5; for (let y = 24; y < 49; y++) for (let x = 99; x < 124; x++) {
        const dx = (x + .5 - CXM - .5) / R, dy = (y + .5 - CYM - .5) / R, d = dx * dx + dy * dy; if (d > .86) continue;
        const la = Math.asin(dy), lo = Math.asin(max(-1, min(1, dx / cos(la)))) - this.mondo, v = sin(lo * 2 + .6) * cos(la * 2.2) + .7 * sin(lo * 3 + la * 4 + 1) + .35 * sin(lo * 5 - la * 3);
        const terra = abs(la) > 1.05 ? la > 0 : v > .45, l = dx * .6 + dy * .8, f = l < -.35 ? 0 : l < .4 ? 1 : 2;
        this.punto(x, y, terra ? [[230, 192, 122], [216, 174, 98], [168, 124, 72]][f] : [[142, 176, 158], [78, 146, 150], [58, 104, 120]][f]);
      }
    }
    monitor(p, t, st, P) {
      const X = 270, Y = 124, s = this.schermo; s.disegna(p, t, this.pioggia); for (let y = 0; y < 57; y++) for (let x = 0; x < 100; x++) { const q = (y * 100 + x) * 3; this.punto(X + x, Y + 7 + y, [s.b[q], s.b[q + 1], s.b[q + 2]]); }
      const be = hex('e8cfa4'), sc = hex('2a1430'); this.rett(X, Y, 100, 6, be); this.rett(X, Y + 6, 100, 1, sc); this.rett(X + 3, Y + 1, 4, 4, hex('e2523a')); this.rett(X + 4, Y, 2, 1, hex('6fa552')); this.rett(X + 11, Y + 2, 9, 2, hex('8a6a5a')); this.rett(X + 23, Y + 2, 12, 2, hex('8a6a5a')); this.rett(X + 84, Y + 2, 12, 2, hex('8a6a5a'));
      const wx = X + 7, wy = Y + 13; this.rett(wx + 2, wy + 2, 88, 44, mix(sc, P[11], .3)); this.rett(wx, wy, 87, 43, sc); this.rett(wx + 1, wy + 1, 85, 41, be); this.rett(wx + 2, wy + 2, 83, 5, st.fase === 'lavoro' ? hex('a83f38') : hex('3f6a68')); this.rett(wx + 79, wy + 3, 4, 3, be); this.rett(wx + 4, wy + 9, 79, 24, sc);
      const am = hex('ffcf73'), tx = st.testo; let x = wx + 5; const cifra = (c) => { F5[c].forEach((l, j) => [...l].forEach((b, i) => { if (b === '1') this.rett(x + i * 3, wy + 11 + j * 3 - 1, 3, 3, j % 7 === 6 ? hex('f0a850') : am); })); x += 17; };
      cifra(tx[0]); cifra(tx[1]); if (!st.va || t % 1 < .6) { this.rett(x + 1, wy + 16, 3, 3, am); this.rett(x + 1, wy + 24, 3, 3, am); } x += 7; cifra(tx[3]); cifra(tx[4]);
      const tac = 13, pieno = round((1 - st.quota) * tac); for (let i = 0; i < tac; i++) this.rett(wx + 4 + i * 6, wy + 35, 5, 4, i < pieno ? hex('e2523a') : hex('c9ad84'));
      if (t % 9 < .12) for (let q = 0; q < 100; q++) this.punto(X + q, Y + (floor(t * 60) % 60), [255, 230, 190]);
    }
    televisore(st) {
      const X = 515, Y = 164; this.rett(X, Y, 29, 28, [24, 22, 32]); if (!st.tv) for (let i = 0; i < 8; i++) this.punto(X + 3 + i, Y + 10 - i, [52, 48, 62]);
    }
    // schermo della tv: disegnato direttamente sulla tela a ogni fotogramma del monitor, separato dalle luci della stanza
    schermoTv(dt, st) {
      if (!st.tv) return; dt = min(dt, .1); const t = this.tvT += dt, k = this.tela.width / W, x = this.tela.getContext('2d'), LX = 29, LY = 28;
      const rett = (c, a, b, w, h) => { const X = round(a * k), Y = round(b * k); x.fillStyle = c; x.fillRect(X, Y, round((a + w) * k) - X, round((b + h) * k) - Y); };
      x.save(); x.translate(515 * k, 164 * k); x.beginPath(); x.rect(0, 0, LX * k, LY * k); x.clip(); x.imageSmoothingEnabled = false;
      if (st.tv === 1) this.pingPong(dt, rett); else if (st.tv === 2) this.pomodoroBallerino(t, rett, x, k); else if (st.tv === 3) this.tramontoTv(t, rett); else this.nessunSegnale(t, rett, x, k);
      if (this.lampo > .02) { x.fillStyle = `rgba(255,246,226,${this.lampo * .92})`; x.fillRect(0, 0, LX * k, LY * k); }
      x.restore();
    }
    pingPong(dt, rett) {
      const g = this.pong, V = 17; g.x += g.a * V * dt; g.y += g.b * V * dt; if (g.y < 1) { g.y = 1; g.b = abs(g.b); } if (g.y > 25) { g.y = 25; g.b = -abs(g.b); }
      const colpo = (r) => max(-.95, min(.95, (g.y + 1 - r) * .22 + (Math.random() - .5) * .9)); if (g.x < 4 && g.a < 0) { g.x = 4; g.a = 1; g.b = colpo(g.g); } if (g.x > 23 && g.a > 0) { g.x = 23; g.a = -1; g.b = colpo(g.h); }
      // ogni racchetta segue la pallina quando arriva, altrimenti torna verso il centro
      const segui = (r, viene) => { const m = viene ? g.y + 1 : 14 + (g.y - 13) * .3; return max(3, min(25, r + (m - r) * min(1, dt * (viene ? 9 : 2.5)))); }; g.g = segui(g.g, g.a < 0); g.h = segui(g.h, g.a > 0);
      rett('#1b4445', 0, 0, 29, 28); for (let y = 1; y < 28; y += 2) rett('#163a3c', 0, y, 29, 1); for (let y = 1; y < 28; y += 4) rett('#4f9a8a', 14, y, 1, 2);
      g.scia = [...(g.scia || []), [g.x, g.y]].slice(-7); g.scia.forEach(([a, b], i) => rett(`rgba(255,241,207,${i * .05})`, a, b, 2, 2));
      rett('#a8e6b8', 2, g.g - 3, 2, 6); rett('#a8e6b8', 25, g.h - 3, 2, 6); rett('#fff1cf', g.x, g.y, 2, 2);
    }
    pomodoroBallerino(t, rett, x, k) {
      if (!this.ballerino) { const im = this.im['pomodoro-sveglio'], c = this.ballerino = document.createElement('canvas'); c.width = im.w; c.height = im.h; c.getContext('2d').putImageData(new ImageData(im.d, im.w, im.h), 0, 0); }
      const LUCI = ['#ffd682', '#ff7a6a', '#7fd6c2', '#c79bf0'], battuta = floor(t / .62), u = t / .62 - battuta; rett('#5c3a6e', 0, 0, 29, 28);
      for (let i = 0; i < 4; i++) { const c = LUCI[(i + battuta) % 4]; x.globalAlpha = .28; for (let y = 0; y < 23; y++) rett(c, 3 + i * 7 + sin(t * 1.8 + i * 1.7) * y * .3 - y * .1, y, 1 + y * .2, 1); x.globalAlpha = 1; rett(c, 3 + i * 7, 0, 2, 1); }
      for (let i = 0; i < 6; i++) rett(LUCI[(i + battuta) % 4], i * 5, 23, 5, 5); rett('#3d2752', 0, 23, 29, 1);
      // si schiaccia a terra, salta, si allunga in volo; un salto a destra e uno a sinistra
      const terra = .24, v = u < terra ? 0 : (u - terra) / (1 - terra), alto = 4 * v * (1 - v) * 8, sch = u < terra ? sin(u / terra * Math.PI) * .26 : -.13 * abs(1 - 2 * v), lato = battuta % 2 ? 1 : -1, sx = lato * -3.5 + lato * 7 * v * v * (3 - 2 * v);
      const w = 16 * (1 + sch), h = 16 * (1 - sch), cx = 14.5 + sx, om = 10 - alto * .6; rett('rgba(28,15,30,.45)', cx - om / 2, 25, om, 1.4);
      x.save(); x.translate(cx * k, (26.5 - alto) * k); x.rotate(lato * sin(v * Math.PI) * .22); x.drawImage(this.ballerino, -w / 2 * k, -h * k, w * k, h * k); x.restore();
    }
    tramontoTv(t, rett) {
      ['#4a2c5c', '#8a3e68', '#ce5c58', '#f4924f', '#ffc86e'].forEach((c, i) => rett(c, 0, i * 3.4, 29, 3.6)); const sy = 11.5 + sin(t * .35) * .8;
      for (let y = -7; y < 7; y++) { const w = sqrt(49 - (y + .5) ** 2); if (y > 0 && y % 3 === 2) continue; rett('#ffe8aa', 14.5 - w, sy + y, w * 2, 1); }
      for (let i = 0; i < 3; i++) { const x = (i * 14 + t * (1.1 + i * .5)) % 42 - 9; rett('#ffd9a0', x, 3 + i * 3, 7 - i, 1); rett('#e88a6a', x + 1, 4 + i * 3, 7 - i, 1); }
      // mare: file di onde che scorrono in versi alterni e salgono e scendono, piu' grandi verso riva
      rett('#3a2858', 0, 17, 29, 11); const C = ['#7a3f6e', '#5a3470', '#8c4a72', '#4a2f68', '#6a3c74'];
      for (let r = 0; r < 5; r++) { const y0 = 17 + r * 2.2, v = (r % 2 ? -1 : 1) * (2.2 + r * 1.3), l = 5 + r * 1.3; for (let x = 0; x < 29; x += .5) { const f = (x + t * v) / l * TAU, q = sin(f) * (.35 + r * .16) + sin(t * 1.7 + r) * .35; rett(C[r], x, y0 + q, .5, 3.2); if (sin(f) < -.72) rett(r > 2 ? '#ffd9a0' : '#ee9a68', x, y0 + q, .5, .7); } }
      for (let i = 0; i < 7; i++) { const w = (2 + i * .7) * (.55 + .45 * sin(t * 3.1 + i * 1.9)); rett('rgba(255,214,140,.75)', 14.5 - w + sin(t * 2.2 + i) * .8, 17.6 + i * 1.5, w * 2, .6); }
      const bx = 33 - (t * 1.6) % 40, by = 16.4 + sin(t * 2) * .5; rett('#2a1430', bx, by, 5, 1.2); rett('#2a1430', bx + 2.2, by - 4, .5, 4); for (let i = 0; i < 4; i++) rett('#ffe9c4', bx + 2.9, by - 3.8 + i * .8, .4 + i * .5, .8);
    }
    nessunSegnale(t, rett, x, k) {
      const w = 58, h = 56; if (!this.neve) { this.neve = document.createElement('canvas'); this.neve.width = w; this.neve.height = h; this.neveD = new ImageData(w, h); this.neveT = 0; }
      // nuova neve 30 volte al secondo; una banda chiara scende e ogni tanto l'immagine si strappa di lato
      if (t >= this.neveT) { this.neveT = t + 1 / 30; const d = this.neveD.data, banda = (t * 26) % (h + 24) - 12; for (let y = 0; y < h; y++) { const l = 34 + max(0, 1 - abs(y - banda) / 9) * 70; for (let i = 0; i < w; i++) { const v = l + Math.random() ** 1.6 * 150, q = (y * w + i) * 4; d[q] = v; d[q + 1] = v; d[q + 2] = v * 1.07; d[q + 3] = 255; } } this.neve.getContext('2d').putImageData(this.neveD, 0, 0); }
      x.drawImage(this.neve, 0, 0, 29 * k, 28 * k);
      const s = t % 2.7; if (s < .3) { const y = 6 + floor(t / 2.7) * 7 % 16; x.drawImage(this.neve, 0, y * 2, w, 8, sin(s * 40) * 4 * k, y * k, 29 * k, 4 * k); rett('rgba(255,255,255,.35)', 0, y, 29, .6); }
    }
    lava(t, k) {
      const tinte = LAVE[k], b = [[575, 177 + sin(t * .31) * 13, 4.4], [574.5 + sin(t * .5), 176 + sin(t * .23 + 2) * 14, 3.6], [575.5 - sin(t * .4), 178 + sin(t * .41 + 4) * 13, 3], [575, 193, 5.2]];
      for (let y = 158; y < 194; y++) for (let x = 566; x < 585; x++) { const i = y * W + x; if (this.E0[i] !== 255) continue; let v = 0; for (const [a, c, r] of b) v += r * r / ((x - a) ** 2 + (y - c) ** 2 + .1); this.punto(x, y, tinte[v > 1.5 ? 0 : v > .95 ? 1 : v > .7 ? 2 : 3], k === 4 ? 0 : 255); }
    }
  }
  window.Luce = { Stanza, Paesaggio, carica, W, H };
})();
