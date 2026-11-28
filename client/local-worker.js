// 싱글 플레이: 브라우저 Web Worker 안에서 게임 서버 코어 실행
// (tools/build.js 가 shared/*, server/* 번들 뒤에 이 코드를 붙인다)
let __client = null, __saved = null;
function __hash(pw, salt) { let h = 2166136261; const s = salt + ':' + pw; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(16); }
function __randHex(n) { let s = ''; for (let i = 0; i < n * 2; i++) s += Math.floor(Math.random() * 16).toString(16); return s; }
self.onmessage = (e) => {
  const m = e.data;
  if (m.t === '__init') {
    __saved = m.saved;
    const Core = __require('', 'server/core.js');
    Core.init({
      store: { load: () => __saved || {}, save: (w, a) => self.postMessage({ t: '__save', w, a }) },
      hash: __hash, randHex: __randHex,
      log: (...x) => self.postMessage({ t: '__log', m: x.join(' ') }),
      daySec: 60, missedCap: 365, debug: false, adminAll: true,
    });
    const conn = { readyState: 1, send: (s) => self.postMessage(s), close() {} };
    __client = Core.connect(conn);
    setInterval(Core.tick, 1000 / 30);
    self.postMessage({ t: '__ready' });
  } else if (m.t === '__msg' && __client) __client.message(m.d);
  else if (m.t === '__savenow') __require('', 'server/core.js').save();
};
