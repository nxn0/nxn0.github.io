/* messy mossy computer room — page runtime.
   the pictures live in room-desktop.js (320x180) and room-mobile.js (180x320) as hardcoded pixel rows.
   this picks the one that fits the screen, paints each pixel as a solid square block, repaints only the
   blocks that move (crt screens, fish, vines, grass, leds, dust) and lays soft css glow over the top. */
(function () {
'use strict';
const VER = '4', FPS = 10, MAXPX = 2600;
const stage = document.getElementById('stage'), cv = document.getElementById('px');
if (!stage || !cv) return;
const ctx = cv.getContext('2d', { alpha: false });
const still = matchMedia('(prefers-reduced-motion: reduce)').matches, T0 = performance.now(), now = () => (performance.now() - T0) / 1000 + 20;
const hash = (x, y, s) => { let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul((s | 0) + 1, 2246822519); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const frac = v => v - Math.floor(v);
const scenes = window.ROOM_SCENES = window.ROOM_SCENES || {};
let gen = 0, current = '', relayout = null;

function start(S, my) {
const { pal: PAL, art: ART, screens: SCREENS, leds: LEDS, vines: VINES, tufts: TUFTS, glows: GLOWS, tank: TANK, motes: MOTES, term: TERM } = S;
const W = ART[0].length, H = ART.length, alive = () => my === gen;
stage.querySelectorAll('.g,.term').forEach(e => e.remove());
stage.style.setProperty('--ar', W / H);
const KEYS = Object.keys(PAL), IDX = {}, CSS = KEYS.map(k => PAL[k]);
KEYS.forEach((k, i) => { IDX[k] = i; });
const base = new Uint8Array(W * H), frame = new Uint8Array(W * H), shown = new Uint8Array(W * H);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) base[y * W + x] = IDX[ART[y][x]];
const set = (x, y, ch) => { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < W && y < H) frame[y * W + x] = IDX[ch]; };

/* ---------------- painter: every pixel is a solid square block ---------------- */
let B = 1;
function layout() {
  const dpr = Math.min(window.devicePixelRatio || 1, 3), cssW = stage.getBoundingClientRect().width || innerWidth;
  // block size in device pixels, capped so phones never get a giant canvas
  B = Math.max(1, Math.min(Math.floor(MAXPX / Math.max(W, H)), Math.ceil(cssW * dpr / W)));
  cv.width = W * B; cv.height = H * B;
  stage.style.setProperty('--px', (cssW / W).toFixed(3) + 'px');
  for (let y = 0; y < H; y++) {   // full repaint, merging runs of equal colour into one block strip
    let x = 0;
    while (x < W) {
      const c = frame[y * W + x]; let e = x + 1;
      while (e < W && frame[y * W + e] === c) e++;
      ctx.fillStyle = CSS[c]; ctx.fillRect(x * B, y * B, (e - x) * B, B);
      x = e;
    }
  }
  shown.set(frame);
}
function blit() { // repaint only the blocks that changed since last frame
  for (let i = 0; i < frame.length; i++) {
    const c = frame[i];
    if (c !== shown[i]) { shown[i] = c; ctx.fillStyle = CSS[c]; ctx.fillRect((i % W) * B, ((i / W) | 0) * B, B, B); }
  }
}

/* ---------------- css glow overlays ---------------- */
for (const [kind, x, y, w, h] of GLOWS) {
  const pad = kind === 'crt' || kind === 'teal' ? Math.max(w, h) * 0.7 : kind === 'lamp' ? 0 : Math.max(w, h) * 0.35;
  const d = document.createElement('div');
  d.className = 'g g-' + kind;
  Object.assign(d.style, { left: (x - pad) / W * 100 + '%', top: (y - pad) / H * 100 + '%', width: (w + pad * 2) / W * 100 + '%', height: (h + pad * 2) / H * 100 + '%', animationDelay: (-Math.random() * 9).toFixed(2) + 's' });
  stage.appendChild(d);
}

/* ---------------- html terminal laid over the compiling crt ---------------- */
const TLINES = ['$ make -j4 bzImage', '  CC      kernel/sched/core.o', '  CC      mm/slab_common.o', '  CC      fs/ext4/inode.o', '  AS      arch/x86/boot/head_64.o',
  '  CC      drivers/tty/vt/vt.o', '  CC      net/ipv4/tcp_input.o', '  LD      vmlinux.o', '  OBJCOPY arch/x86/boot/bzImage', 'gcc -O2 -Wall -c main.c -o main.o',
  'ld -T link.ld -o kernel.elf boot.o main.o', 'main.c:42: warning: unused variable', 'Kernel: arch/x86/boot/bzImage is ready', '[  OK  ] Reached target multi-user',
  'checking for gcc... yes', 'checking whether C compiler works... yes', 'ar rcs libcore.a *.o', 'strip --strip-all kernel.elf', 'qemu-system-x86_64 -kernel bzImage', 'make[2]: Leaving directory'];
for (const [x, y, w, h] of TERM) {
  const box = document.createElement('div');
  box.className = 'term';
  Object.assign(box.style, { left: (x + 1) / W * 100 + '%', top: (y + 1) / H * 100 + '%', width: (w - 2) / W * 100 + '%', height: (h - 2) / H * 100 + '%' });
  stage.appendChild(box);
  let n = 0;
  const add = full => {
    if (!alive()) return;
    const line = document.createElement('div'), str = Math.random() < 0.1 ? '[' + '#'.repeat(n % 11) + '.'.repeat(10 - n % 11) + '] ' + (n % 11) * 10 + '%' : TLINES[Math.floor(Math.random() * TLINES.length)];
    n++; box.appendChild(line);
    while (box.children.length > 14) box.firstChild.remove();
    if (full) { line.textContent = str; return; }
    let i = 0;
    line.className = 'cur';
    const type = () => { if (!alive()) return; line.textContent = str.slice(0, ++i); if (i < str.length) setTimeout(type, 18 + Math.random() * 40); else { line.className = ''; setTimeout(add, 250 + Math.random() * 1100); } };
    type();
  };
  for (let k = 0; k < 12; k++) add(true);
  if (!still) add(false);
}

/* ---------------- crt programs ---------------- */
const FONT = { A: '25755', B: '65656', C: '34443', D: '65556', E: '74647', F: '74644', G: '34553', H: '55755', I: '72227', J: '11152', K: '55655', L: '44447', M: '57755', N: '65555', O: '25552', P: '65644', Q: '25563', R: '65655', S: '34216', T: '72222', U: '55557', V: '55552', W: '55775', X: '55255', Y: '55222', Z: '71247', 0: '75557', 1: '26227', 2: '61247', 3: '61216', 4: '55711', 5: '74616', 6: '34757', 7: '71222', 8: '75757', 9: '75716', '.': '00002', '-': '00700', '/': '11244', ':': '02020', '[': '64446', ']': '31113', _: '00007', '>': '42124', '=': '07070', '#': '57575', '%': '51245', $: '36236', ' ': '00000' };
const LINES = ['$ MAKE -J4', 'CC KERNEL/SCHED.O', 'CC MM/SLAB.O', 'CC FS/EXT4/INODE.O', 'LD VMLINUX', 'AS BOOT/HEAD.O', '[ OK ] MOUNTED /PROC', 'GCC -O2 -C MAIN.C', 'LD -T LINK.LD', 'CHECKING GCC... YES', 'LINKING LIBC.SO.6', 'WARN: UNUSED VAR', 'BUILD UNIKERNEL', 'QEMU: BOOTING', 'STRIP --ALL', 'AR RCS LIBCORE.A', 'KERNEL IS READY', '[ OK ] REACHED TARGET'];
const TONES = { amber: ['j', 'k', 'l', 'm'], teal: ['f', 'g', 'h', 'i'] };
function text(S, x0, y0, str, n, ch) {
  const [sx, sy, sw, sh] = S;
  for (let c = 0; c < n && c < str.length; c++) {
    const g = FONT[str[c]]; if (!g) continue;
    for (let r = 0; r < 5; r++) {
      const bits = g.charCodeAt(r) - 48;
      for (let k = 0; k < 3; k++) if (bits & (4 >> k)) { const X = x0 + c * 4 + k, Y = y0 + r; if (X >= 0 && Y >= 0 && X < sw && Y < sh) set(sx + X, sy + Y, ch); }
    }
  }
}
function screen(S, t, n) {
  const [sx, sy, sw, sh, kind, type] = S, T = TONES[kind], seed = n * 977 + 13;
  const dip = hash(Math.floor(t * 2.5), 7, seed) > 0.965;           // a brief brown-out now and then
  const bg = T[0], dim = T[1], hi = dip ? T[1] : T[2], hot = dip ? T[2] : T[3];
  for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) {
    const corner = (x === 0 || x === sw - 1) && (y === 0 || y === sh - 1);
    if (!corner) set(sx + x, sy + y, (y & 1) && kind === 'amber' ? '0' : bg);
  }
  const rate = 0.7 + hash(n, 1, 3) * 1.2, tt = t * rate + 0.4 * Math.sin(t * 0.21 + n) + n * 13, cur = Math.floor(tt), part = tt - cur;
  if (type === 'font') {
    const rows = Math.floor((sh - 1) / 6);
    for (let r = 0; r < rows; r++) {
      const li = cur - (rows - 1 - r), str = LINES[Math.floor(hash(li, 5, seed) * LINES.length)], last = r === rows - 1;
      const cnt = last ? Math.min(str.length, Math.floor(part * (str.length + 6))) : str.length, sp = str.indexOf(' ');
      text(S, 1, 1 + r * 6, str, cnt, hi);
      text(S, 1, 1 + r * 6, str, Math.min(cnt, sp < 0 ? cnt : sp), hot);
      if (last && Math.floor(t * 2.4) & 1) for (let a = 0; a < 5; a++) for (let b = 0; b < 3; b++) if (2 + cnt * 4 + b < sw) set(sx + 1 + cnt * 4 + b, sy + 1 + r * 6 + a, hot);
    }
  } else if (type === 'plog') {
    const rows = Math.floor((sh - 1) / 2);
    for (let r = 0; r < rows; r++) {
      const li = cur - (rows - 1 - r), last = r === rows - 1, len = last ? part * sw * 1.4 : sw;
      let x = 1 + Math.floor(hash(li, 1, seed) * 3), wi = 0;
      while (x < sw - 1 && x < len) {
        const wl = 1 + Math.floor(hash(li, 10 + wi, seed) * 4);
        for (let k = 0; k < wl && x < sw - 1; k++, x++) set(sx + x, sy + 1 + r * 2, wi === 0 ? hot : hi);
        x++; wi++;
        if (hash(li, 40 + wi, seed) < 0.15) break;
      }
    }
  } else if (type === 'static') {
    const fr = Math.floor(t * 8), tear = Math.floor(hash(fr, 1, seed) * sh * 3);
    for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) {
      const v = hash(x + y * sw, fr, seed);
      if (v > 0.55 && !((x === 0 || x === sw - 1) && (y === 0 || y === sh - 1))) set(sx + x, sy + y, v > 0.9 ? hi : dim);
    }
    if (tear < sh) for (let x = 1; x < sw - 1; x++) set(sx + x, sy + tear, hi);
  } else if (type === 'wave') {
    for (let y = 2; y < sh; y += 4) for (let x = 2; x < sw; x += 4) set(sx + x, sy + y, dim);
    let py = -1;
    for (let x = 0; x < sw; x++) {
      const y = Math.round((sh - 1) / 2 + sh * 0.3 * Math.sin(x * 0.3 + t * 1.6) * (0.6 + 0.4 * Math.sin(x * 0.06 - t * 0.4)));
      const a = py < 0 ? y : Math.min(py, y), b = py < 0 ? y : Math.max(py, y);
      for (let yy = a; yy <= b; yy++) if (yy >= 0 && yy < sh) set(sx + x, sy + yy, hot);
      if (y + 1 < sh) set(sx + x, sy + y + 1, hi);
      py = y;
    }
  } else if (type === 'cursor') {
    text(S, 1, 1, 'OK', 2, hi);
    text(S, 1, sh - 6, '>', 1, hot);
    if (Math.floor(t * 1.7) & 1) text(S, 5, sh - 6, '_', 1, hot);
  } else if (type === 'meter') {
    for (let x = 1; x < sw - 1; x += 2) {
      const h = Math.max(1, Math.round((sh - 2) * (0.35 + 0.35 * Math.sin(t * (1.3 + x * 0.21) + x) + 0.25 * hash(x, Math.floor(t * 5), seed))));
      for (let y = 0; y < h; y++) set(sx + x, sy + sh - 2 - y, y > h - 2 ? hot : hi);
    }
  }
}

/* ---------------- fish tank ---------------- */
const FISH = [
  { spr: ['n..lll.', 'nnllm0l', 'n..lll.'], y: 99, sp: 7, ph: 0 },
  { spr: ['7.88', '7889'], y: 108, sp: 11, ph: 3 },
  { spr: ['k.ll.', 'kllm0', 'k.ll.'], y: 114, sp: 9, ph: 6 },
];
function tank(t) {
  const [tx, ty, tw, th] = TANK;
  for (let x = tx; x < tx + tw; x++) set(x, ty, (Math.floor(x / 3 + t * 2) % 4) ? 'i' : 'h');
  for (const f of FISH) {
    const w = f.spr[0].length, span = tw - w - 4, p = frac(t / f.sp + f.ph / 10) * 2, right = p < 1;
    const x0 = tx + 2 + Math.round((right ? p : 2 - p) * span), y0 = f.y + Math.round(Math.sin(t * 0.9 + f.ph) * 1.5);
    f.spr.forEach((row, r) => { for (let k = 0; k < w; k++) { const ch = row[right ? k : w - 1 - k]; if (ch !== '.') set(x0 + k, y0 + r, ch); } });
  }
  for (let k = 0; k < 5; k++) {
    const p = frac(t * 0.22 + k / 5), y = ty + th - 7 - Math.round(p * (th - 9)), x = tx + tw - 4 + Math.round(Math.sin(t * 2 + k * 2) * 0.8);
    set(x, y, 'i'); if (k % 2) set(x - 1, y + 1, 'h');
  }
}

/* ---------------- moss life: hanging vines, grass, dust ---------------- */
function vine(v, t) {
  const [x, y, len, amp, ph, gap, pearl] = v, sway = Math.sin(t * 0.55 + ph) * amp + Math.sin(t * 1.3 + ph * 2) * amp * 0.3;
  let px = x;
  for (let j = 0; j <= len; j++) {
    const s = j / len, X = Math.round(x + sway * Math.pow(s, 1.5)), Y = y + j;
    if (Math.abs(X - px) > 1) set((X + px) >> 1, Y, 'b');
    set(X, Y, j === len ? 'd' : 'b'); px = X;
    if (pearl) { if (j % 2 === 0 && j) set(X + ((j >> 1) & 1 ? 1 : -1), Y, j % 4 ? 'd' : 'e'); continue; }
    if (j >= 1 && j % gap === 0) {
      const side = ((j / gap) & 1) ? 1 : -1, big = hash(j, x, y) > 0.45;
      set(X + side, Y, 'c'); set(X + side * 2, Y + (big ? 0 : 1), 'd');
      if (big) { set(X + side * 2, Y - 1, 'e'); set(X + side, Y + 1, 'b'); set(X + side * 3, Y, 'c'); }
    }
  }
}
function tuft(g, t) {
  const [x, y, h, lean, ph] = g;
  for (let b = 0; b < 2; b++) {
    const hh = b ? h - 2 : h, sw = (b ? -lean : lean) + Math.sin(t * 0.9 + ph + b) * 0.9;
    for (let j = 0; j < hh; j++) { const s = j / Math.max(1, hh - 1); set(x + b + Math.round(sw * s * s * hh * 0.3), y - j, s > 0.8 ? 'e' : s > 0.4 ? 'd' : 'c'); }
  }
}
function dust(t) {
  MOTES.forEach(([rx, ry, rw, rh], m) => {
    for (let k = 0; k < 7; k++) {
      const s = m * 50 + k, glow = Math.sin(t * 0.7 + s * 1.7);
      if (glow < 0.2) continue;
      set(rx + frac(hash(s, 1, 9) + t * 0.006 * (1 + k % 3)) * rw, ry + frac(hash(s, 2, 9) - t * 0.012) * rh, glow > 0.75 ? '9' : '8');
    }
  });
}
function leds(t) {
  LEDS.forEach(([x, y, ch, blink], i) => { set(x, y, !blink || hash(Math.floor(t * (2 + i % 5)), i, 4) > 0.4 ? ch : '1'); });
}

function render(t) {
  frame.set(base);
  SCREENS.forEach((S, n) => screen(S, t, n));
  tank(t); leds(t);
  for (const v of VINES) vine(v, t);
  for (const g of TUFTS) tuft(g, t);
  dust(t);
}

render(now()); layout();
relayout = layout;
if (!still) {
  let last = 0;
  const loop = ms => { if (!alive()) return; requestAnimationFrame(loop); if (ms - last < 1000 / FPS) return; last = ms; render(now()); blit(); };
  requestAnimationFrame(loop);
}
}

function load(name) {
  current = name;
  const go = () => { if (current === name && scenes[name]) start(scenes[name], ++gen); };
  if (scenes[name]) return go();
  const el = document.createElement('script');
  el.src = 'assets/room-' + name + '.js?v=' + VER; el.onload = go;
  document.head.appendChild(el);
}
const want = () => innerWidth / innerHeight < 0.85 ? 'mobile' : 'desktop';
load(want());
// phones fire resize whenever the url bar slides; only react to real width / orientation changes
let lastW = innerWidth, rt;
addEventListener('resize', () => {
  clearTimeout(rt);
  rt = setTimeout(() => {
    if (want() !== current) return load(want());
    if (innerWidth !== lastW && relayout) { lastW = innerWidth; relayout(); }
  }, 150);
});
})();
