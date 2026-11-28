'use strict';
(function () {
  const root = typeof window !== 'undefined' ? window : globalThis;
  const G = (root.G = root.G || {});
  G.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  G.lerp = (a, b, t) => a + (b - a) * t;
  G.dist = (x1, y1, x2, y2) => Math.hypot(x2 - x1, y2 - y1);
  G.rng = function (seed) {
    let s = seed >>> 0;
    return function () {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  G.rand = (a, b) => a + Math.random() * (b - a);
  G.randi = (a, b) => Math.floor(a + Math.random() * (b - a + 1));
  G.pick = (arr, r) => arr[Math.floor((r ? r() : Math.random()) * arr.length)];
  G.chance = (p) => Math.random() < p;
  G.angNorm = (a) => {
    while (a > Math.PI) a -= 2 * Math.PI;
    while (a < -Math.PI) a += 2 * Math.PI;
    return a;
  };
  G.fmt = (n) => {
    n = Math.floor(n || 0);
    const s = n < 0 ? '-' : '';
    n = Math.abs(n);
    if (n >= 1e9) return s + (n / 1e9).toFixed(1) + 'B';
    if (n >= 1e6) return s + (n / 1e6).toFixed(1) + 'M';
    if (n >= 1e4) return s + (n / 1e3).toFixed(1) + 'K';
    return s + n.toLocaleString();
  };
  G.money = (n) => '$' + G.fmt(n);
  G.pct = (n) => Math.round(n * 100) + '%';
  G.esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const SYL = ['알', '렉', '시', '스', '마', '르', '카', '엘', '론', '도', '베', '린', '하', '젠', '오', '토', '빅', '터', '레', '온', '나', '디', '아', '세', '벨', '안', '드', '리', '크', '루', '미', '라', '테', '이', '반', '로', '네', '에', '울', '프'];
  G.genName = function () {
    const n = (k) => { let s = ''; for (let i = 0; i < k; i++) s += G.pick(SYL); return s; };
    return n(G.randi(2, 3)) + ' ' + n(G.randi(2, 3));
  };
  G.hash = function (a, b, c) {
    let h = (a * 374761393 + b * 668265263 + (c || 0) * 2147483647) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return (h ^ (h >>> 16)) >>> 0;
  };
  G.shade = function (hex, f) {
    const n = parseInt(hex.slice(1), 16);
    let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    if (f < 0) { r *= 1 + f; g *= 1 + f; b *= 1 + f; } else { r += (255 - r) * f; g += (255 - g) * f; b += (255 - b) * f; }
    return 'rgb(' + (r | 0) + ',' + (g | 0) + ',' + (b | 0) + ')';
  };
  G.hexRgb = function (hex) {
    const n = parseInt(hex.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  };
  G.dateStr = function (day) {
    const d = new Date(Date.UTC(2030, 0, 1) + day * 86400000);
    return d.getUTCFullYear() + '년 ' + (d.getUTCMonth() + 1) + '월 ' + d.getUTCDate() + '일';
  };
})();
