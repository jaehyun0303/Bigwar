'use strict';
const __defs = {};
__defs["shared/util.js"] = function (module, exports, require) {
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

};
__defs["shared/data.js"] = function (module, exports, require) {
(function () {
  const G = (typeof window !== 'undefined' ? window : globalThis).G;
  // ============================== 테크트리 ==============================
  G.BRANCHES = {
    ind: { name: '산업', color: '#c98b3a' },
    eco: { name: '경제', color: '#d4c341' },
    doc: { name: '행정·교리', color: '#9b6fd1' },
    inf: { name: '보병', color: '#6aa84f' },
    arm: { name: '기갑', color: '#a08a5e' },
    art: { name: '포병·방공', color: '#c0504d' },
    air: { name: '항공', color: '#4fa3d9' },
    nav: { name: '해군', color: '#3a6fb0' },
    rkt: { name: '미사일', color: '#e07b39' },
    ele: { name: '전자·정보', color: '#41c4b0' },
    nuc: { name: '핵', color: '#e5e04a' },
    trn: { name: '교통', color: '#7fd17f' },
    spc: { name: '우주 개발', color: '#8fb4ff' },
    shd: { name: '방패·방어막', color: '#5fd0ff' },
    mec: { name: '메카', color: '#ff7a3a' },
    bas: { name: '기지', color: '#c8b070' },
    fut: { name: '미래 과학', color: '#ff5fd2' },
    dd: { name: '다크 디멘션·시간', color: '#8a5cff' },
    wm: { name: '워 메카', color: '#c0305a' },
  };

  const T = [];
  const t = (id, br, name, req, eff, unl, desc) => T.push({ id, br, name, req: req || [], eff: eff || {}, unl: unl || [], desc: desc || '' });

  // --- 시작 기술 (tier 0)
  t('ind_basic', 'ind', '기초 공업', [], {}, [], '증기기관과 공작기계. 모든 산업의 출발점.');
  t('eco_market', 'eco', '시장 경제', [], {}, [], '화폐와 시장을 통한 기초적인 경제 체계.');
  t('doc_admin', 'doc', '근대 행정', [], {}, [], '관료제와 징세 체계.');
  t('inf_rifle', 'inf', '볼트액션 소총', [], {}, ['u_inf', 'w_rifle'], '표준 보병 소총. 보병 대대 편성 가능.');

  // --- 산업
  t('ind_steel', 'ind', '제강 공업', ['ind_basic'], { ind: 0.1 }, [], '고로와 평로를 이용한 대량 제강.');
  t('ind_chem', 'ind', '화학 공업', ['ind_basic'], { ind: 0.05 }, [], '화약, 비료, 합성 원료 생산.');
  t('ind_assembly', 'ind', '조립 라인 생산', ['ind_steel'], { ind: 0.15 }, [], '컨베이어 벨트 기반 대량 조립.');
  t('ind_oil', 'ind', '석유 정제', ['ind_chem'], { ind: 0.05, gdp: 0.05 }, [], '연료 공급 — 기계화와 항공의 필수 조건.');
  t('ind_alloy', 'ind', '경합금 야금', ['ind_steel', 'ind_chem'], { ind: 0.05 }, [], '알루미늄·두랄루민 합금. 항공기 동체 재료.');
  t('ind_mass', 'ind', '대량 생산 체제', ['ind_assembly', 'ind_oil'], { ind: 0.15 }, [], '전시 총력 생산 체제.');
  t('ind_composite', 'ind', '복합 소재', ['ind_alloy', 'ind_mass'], { ind: 0.05 }, [], '세라믹·탄소섬유 복합재. 현대 장갑과 동체의 기반.');
  t('ind_semicon', 'ind', '반도체 산업', ['ele_computer', 'ind_chem'], { ind: 0.05, gdp: 0.1 }, [], '집적회로 생산.');
  t('ind_auto', 'ind', '자동화 공정', ['ind_mass', 'ele_computer'], { ind: 0.2 }, [], 'CNC와 PLC를 이용한 자동화.');
  t('ind_nucpower', 'ind', '원자력 발전', ['nuc_fission', 'ind_mass'], { ind: 0.1, gdp: 0.05 }, [], '값싸고 막대한 전력.');
  t('ind_robot', 'ind', '산업 로봇', ['ind_auto', 'ele_ai'], { ind: 0.3 }, [], '무인 공장.');
  t('ind_3d', 'ind', '적층 제조', ['ind_robot', 'ind_composite'], { ind: 0.15 }, [], '3D 프린팅으로 부품을 현장 생산.');

  // --- 경제
  t('eco_bank', 'eco', '중앙은행', ['eco_market'], { tax: 0.1 }, [], '통화 정책과 국채 발행.');
  t('eco_rail', 'eco', '철도망', ['eco_market', 'ind_steel'], { gdp: 0.08, ind: 0.05 }, [], '전국 철도 수송망.');
  t('eco_trade', 'eco', '자유무역 협정', ['eco_bank'], { gdp: 0.1 }, [], '관세 인하와 교역 확대.');
  t('eco_highway', 'eco', '고속도로망', ['eco_rail', 'ind_oil'], { gdp: 0.08 }, [], '자동차 물류.');
  t('eco_welfare', 'eco', '사회 보장 제도', ['eco_bank', 'doc_education'], { stab: 5 }, [], '연금과 의료보험.');
  t('eco_finance', 'eco', '금융 시장', ['eco_trade'], { gdp: 0.12, tax: 0.05 }, [], '증권 거래소와 자본 시장.');
  t('eco_container', 'eco', '컨테이너 물류', ['eco_trade', 'eco_highway'], { gdp: 0.1 }, [], '표준 컨테이너 해운.');
  t('eco_digital', 'eco', '디지털 경제', ['eco_finance', 'ele_internet'], { gdp: 0.2 }, [], '전자상거래와 플랫폼 경제.');
  t('eco_fintech', 'eco', '핀테크', ['eco_digital', 'ele_ai'], { gdp: 0.1, tax: 0.1 }, [], '알고리즘 금융과 디지털 세정.');

  // --- 행정·교리
  t('doc_conscript', 'doc', '징병 행정', ['doc_admin'], { man: 0.2 }, [], '병적 관리와 체계적 징집.');
  t('doc_staff', 'doc', '참모 본부', ['doc_admin'], { pow: 0.05 }, [], '근대적 작전 참모 조직.');
  t('doc_education', 'doc', '공교육 체계', ['doc_admin'], { res: 0.1 }, [], '의무교육으로 인재 풀 확대.');
  t('doc_propaganda', 'doc', '국가 선전', ['doc_admin'], { stab: 4 }, [], '국영 방송과 선전 기구.');
  t('doc_combined', 'doc', '제병 협동 교리', ['doc_staff', 'ele_radio'], { pow: 0.08 }, [], '보병·기갑·포병의 협동 작전.');
  t('doc_university', 'doc', '연구 대학', ['doc_education'], { res: 0.15 }, [], '대학원과 연구소.');
  t('doc_intel', 'doc', '정보 기관', ['doc_propaganda', 'ele_radio'], { stab: 4, revRes: 0.3 }, [], '방첩과 해외 정보 수집. 혁명 조직 적발률 증가.');
  t('doc_logistics', 'doc', '군수 체계', ['doc_staff', 'eco_rail'], { pow: 0.05, man: 0.1 }, [], '보급선과 병참.');
  t('doc_blitz', 'doc', '기동전 교리', ['doc_combined', 'arm_medium'], { powArm: 0.15 }, [], '기갑 돌파와 포위 섬멸.');
  t('doc_rnd', 'doc', '국가 연구소', ['doc_university', 'ele_computer'], { res: 0.2 }, [], '국책 연구 기관.');
  t('doc_airland', 'doc', '공지전투 교리', ['doc_blitz', 'air_jet1'], { pow: 0.1, powAir: 0.1 }, [], '종심 타격과 공군 협동.');
  t('doc_counterins', 'doc', '대반란전 교리', ['doc_intel', 'inf_special'], { revRes: 0.3, stab: 3 }, [], '반군과 내란 진압.');
  t('doc_network', 'doc', '네트워크 중심전', ['doc_airland', 'ele_satellite'], { pow: 0.15 }, [], '센서-슈터 실시간 연결.');
  t('doc_multidomain', 'doc', '다영역 작전', ['doc_network', 'ele_cyber'], { pow: 0.15 }, [], '육·해·공·우주·사이버 통합 작전.');

  // --- 보병
  t('inf_smg', 'inf', '기관단총', ['inf_rifle'], { powInf: 0.05 }, ['w_smg'], '근접 전투용 자동 화기.');
  t('inf_lmg', 'inf', '경기관총', ['inf_rifle', 'ind_steel'], { powInf: 0.08 }, ['w_lmg'], '분대 지원 화기.');
  t('inf_assault', 'inf', '돌격소총', ['inf_smg', 'ind_assembly'], { powInf: 0.1 }, ['u_assault', 'w_ar'], '중간 탄약을 쓰는 자동 소총.');
  t('inf_rpg', 'inf', '대전차 로켓', ['inf_smg', 'rkt_basic'], {}, ['u_at', 'w_rpg'], '견착식 대전차 무기.');
  t('inf_sniper', 'inf', '저격 체계', ['inf_rifle', 'ele_optics'], { powInf: 0.03 }, ['w_sniper'], '고배율 조준경과 정밀 소총.');
  t('inf_mech', 'inf', '기계화 보병', ['inf_assault', 'arm_apc'], {}, ['u_mech'], '장갑차 탑승 보병.');
  t('inf_special', 'inf', '특수전 부대', ['inf_assault', 'doc_combined'], {}, ['u_special'], '침투와 파괴 공작.');
  t('inf_nvg', 'inf', '야간투시 장비', ['inf_assault', 'ele_optics', 'ind_semicon'], { powInf: 0.1 }, [], '야간 전투 우위.');
  t('inf_body', 'inf', '방탄복', ['ind_composite', 'inf_assault'], { powInf: 0.1, hp: 0.3 }, [], '세라믹 방탄판. 체력 +30%.');
  t('inf_atgm', 'inf', '대전차 유도미사일', ['inf_rpg', 'rkt_guided'], { powInf: 0.12 }, ['u_atgm'], '유선·적외선 유도 대전차 미사일.');
  t('inf_odm', 'inf', '입체기동장치', ['inf_special', 'ind_composite'], { powInf: 0.1 }, [], '허리의 와이어 앵커 2개와 가스 추진으로 건물·나무·거대 병기 사이를 입체적으로 누빈다. 쌍칼날(속도가 빠를수록 강한 베기, 예비 칼날 교체). 가스는 도시에서 보급. G: 장착/해제.');
  t('inf_odmap', 'inf', '대인 입체기동장치', ['inf_odm', 'inf_assault'], { powInf: 0.08 }, [], '대인 전투용 개량형. 손잡이에 산탄총 2정(각 1발)과 앵커 발사기가 달려 있고 가스 효율·와이어 사거리가 더 좋다.');
  t('inf_tspear', 'inf', '뇌창', ['inf_odm', 'inf_atgm'], { powInf: 0.1 }, [], '팔에 장착한 대전차 작살 폭탄(양팔 2개씩, 총 4발). 추진해 날아가 목표에 박힌 뒤 와이어 신호로 기폭 — 거대 병기 장갑을 관통한다. 데스스팅거의 등 코어에 치명적.');
  t('inf_future', 'inf', '미래 전투체계', ['inf_body', 'inf_nvg', 'ele_ai'], { powInf: 0.2, hp: 0.3 }, [], '네트워크화된 개인 전투 장비.');

  // --- 기갑
  t('arm_motor', 'arm', '차량화', ['ind_steel'], {}, ['u_motor'], '군용 트럭과 지프. 지프 사용 가능.');
  t('arm_light', 'arm', '경전차', ['arm_motor'], {}, ['u_ltank'], '정찰·보병 지원용 경전차.');
  t('arm_apc', 'arm', '장갑차', ['arm_motor', 'ind_assembly'], {}, ['u_apc'], '병력 수송 장갑차.');
  t('arm_medium', 'arm', '중형 전차', ['arm_light', 'ind_oil'], {}, ['u_tank'], '75mm 포를 단 주력 기갑.');
  t('arm_mbt', 'arm', '주력 전차', ['arm_medium', 'ind_mass'], {}, ['u_mbt'], '120mm 활강포 MBT.');
  t('arm_ifv', 'arm', '보병 전투차', ['arm_apc', 'inf_assault'], {}, ['u_ifv'], '기관포 무장 IFV.');
  t('arm_composite', 'arm', '복합 장갑', ['arm_mbt', 'ind_composite'], { powArm: 0.15 }, [], '초밤 장갑.');
  t('arm_fcs', 'arm', '사격통제장치', ['arm_mbt', 'ele_computer'], { powArm: 0.1 }, [], '탄도 컴퓨터와 열영상.');
  t('arm_mbt3', 'arm', '3세대 전차', ['arm_composite', 'arm_fcs'], {}, ['u_mbt3'], '현대식 3세대 주력 전차.');
  t('arm_aps', 'arm', '능동방호체계', ['arm_mbt3', 'ele_radar2'], { powArm: 0.2 }, [], '날아오는 대전차탄을 요격.');
  t('arm_unmanned', 'arm', '무인 전투차량', ['arm_aps', 'ele_ai'], { powArm: 0.2 }, [], 'AI 무인 전차.');

  // --- 포병·방공
  t('art_field', 'art', '야포', ['ind_steel'], {}, ['u_art'], '견인식 곡사포.');
  t('art_aa', 'art', '대공포', ['art_field', 'ind_assembly'], {}, ['u_aa'], '대공 기관포.');
  t('art_sp', 'art', '자주포', ['art_field', 'arm_medium'], {}, ['u_spg'], '궤도형 자주 곡사포.');
  t('art_radar', 'art', '대포병 레이더', ['art_sp', 'ele_radar'], { powArt: 0.15 }, [], '적 포병 위치 역추적.');
  t('art_mlrs', 'art', '다연장 로켓', ['art_sp', 'rkt_basic'], {}, ['u_mlrs'], '면제압 로켓 포병.');
  t('art_sam', 'art', '지대공 미사일', ['art_aa', 'rkt_guided'], {}, ['u_sam'], '레이더 유도 SAM.');
  t('art_precision', 'art', '정밀 유도 포탄', ['art_mlrs', 'ele_gps'], { powArt: 0.25 }, [], 'GPS 유도 포탄.');
  t('art_samlr', 'art', '장거리 방공망', ['art_sam', 'ele_radar2'], { aa: 0.3 }, [], '통합 방공 네트워크.');

  // --- 항공
  t('air_flight', 'air', '동력 비행', ['ind_alloy'], {}, [], '항공기 설계와 비행장.');
  t('air_prop', 'air', '프로펠러 전투기', ['air_flight', 'ind_oil'], {}, ['u_prop'], '왕복엔진 전투기.');
  t('air_bomber', 'air', '전략 폭격기', ['air_prop', 'ind_assembly'], {}, ['u_bomber'], '4발 중폭격기.');
  t('air_heli', 'air', '헬리콥터', ['air_prop', 'ind_mass'], {}, ['u_heli'], '회전익 수송기.');
  t('air_jet1', 'air', '제트 엔진', ['air_prop', 'ind_mass'], {}, ['u_jet1'], '1세대 제트 전투기.');
  t('air_radar', 'air', '항공 레이더', ['air_jet1', 'ele_radar'], { powAir: 0.1 }, [], '기상 레이더와 화력 통제.');
  t('air_attackheli', 'air', '공격 헬기', ['air_heli', 'rkt_guided'], {}, ['u_aheli'], '대전차 미사일 무장 헬기.');
  t('air_jet4', 'air', '4세대 전투기', ['air_radar', 'ind_composite', 'ele_computer'], {}, ['u_jet4'], '플라이-바이-와이어 다목적 전투기.');
  t('air_awacs', 'air', '조기경보통제기', ['air_radar', 'ele_radar2'], { powAir: 0.15 }, [], '공중 지휘소.');
  t('air_drone', 'air', '무인 공격기', ['air_heli', 'ele_gps'], {}, ['u_drone'], '원격 조종 공격 드론.');
  t('air_stealth', 'air', '스텔스 전투기', ['air_jet4', 'ele_ew'], {}, ['u_stealth'], '5세대 저피탐 전투기.');
  t('air_swarm', 'air', '드론 군집', ['air_drone', 'ele_ai'], { powAir: 0.25 }, [], 'AI 자율 군집 비행.');

  // --- 해군
  t('nav_patrol', 'nav', '연안 경비정', ['ind_steel'], {}, ['u_patrol'], '고속 경비정. 함선 조종 해금.');
  t('nav_destroyer', 'nav', '구축함', ['nav_patrol', 'ind_oil'], {}, ['u_destroyer'], '다목적 수상 전투함.');
  t('nav_sub', 'nav', '디젤 잠수함', ['nav_destroyer', 'ele_radio'], {}, ['u_sub'], '통상 파괴전.');
  t('nav_carrier', 'nav', '항공모함', ['nav_destroyer', 'air_prop', 'ind_mass'], {}, ['u_carrier'], '해상 비행장.');
  t('nav_aegis', 'nav', '이지스 구축함', ['nav_destroyer', 'ele_radar2', 'rkt_guided'], {}, ['u_aegis'], '함대 방공.');
  t('nav_nucsub', 'nav', '원자력 잠수함', ['nav_sub', 'nuc_fission'], {}, ['u_ssn'], '무제한 잠항.');
  t('nav_ssbn', 'nav', '전략 핵잠수함', ['nav_nucsub', 'nuc_warhead'], { nukeDef: 0.1 }, ['u_ssbn'], '2차 보복 능력. 수중에서 SLBM 핵미사일 발사.');
  t('nav_asw', 'nav', '대잠전 체계', ['nav_destroyer', 'ele_radar2'], { powNav: 0.08 }, [], '능동 소나·대잠 로켓(ASROC)·폭뢰. 구축함이 잠수함을 탐지·공격한다.');
  t('nav_seabase', 'nav', '해저 기지', ['nav_nucsub', 'ind_auto'], { powNav: 0.1, ind: 0.03 }, [], '대륙붕 아래 해저 기지. 잠수함 보급·어뢰 포대 방어. 수도 앞바다에 건설된다.');
  t('nav_deepsub', 'nav', '심해 잠수함', ['nav_nucsub', 'ele_ai'], { powNav: 0.08 }, ['u_deepsub'], '티타늄 선체로 수심 3,500m까지 잠항. 해구 속에 숨어 중어뢰로 기습한다.');

  // --- 미사일
  t('rkt_basic', 'rkt', '로켓 공학', ['ind_chem'], {}, [], '고체·액체 추진제.');
  t('rkt_guided', 'rkt', '유도 미사일', ['rkt_basic', 'ele_radar'], {}, [], '적외선·레이더 유도.');
  t('rkt_ballistic', 'rkt', '탄도 미사일', ['rkt_basic', 'ind_mass'], {}, ['u_bm'], '단거리 탄도 미사일.');
  t('rkt_cruise', 'rkt', '순항 미사일', ['rkt_guided', 'ele_gps'], {}, ['u_cm'], '지형 추적 정밀 타격.');
  t('rkt_space', 'rkt', '우주 발사체', ['rkt_ballistic', 'ele_computer'], {}, [], '궤도 진입 로켓.');
  t('rkt_icbm', 'rkt', '대륙간 탄도미사일', ['rkt_space', 'nuc_warhead'], {}, ['u_icbm'], 'MIRV 핵탄두 ICBM.');
  t('rkt_abm', 'rkt', '탄도탄 요격체계', ['rkt_guided', 'ele_radar2', 'rkt_space'], { nukeDef: 0.5 }, [], '핵미사일 요격 확률 증가.');
  t('rkt_hyper', 'rkt', '극초음속 미사일', ['rkt_cruise', 'rkt_space', 'ind_composite'], { pow: 0.08 }, [], '마하 5 이상 활공체.');

  // --- 전자·정보
  t('ele_radio', 'ele', '무선 통신', ['ind_basic'], { pow: 0.03 }, [], '야전 무전기.');
  t('ele_optics', 'ele', '정밀 광학', ['ind_basic'], {}, [], '조준경과 쌍안경.');
  t('ele_radar', 'ele', '레이더', ['ele_radio', 'ind_steel'], { pow: 0.03 }, [], '전파 탐지 거리 측정.');
  t('ele_computer', 'ele', '전자 계산기', ['ele_radar', 'doc_university'], { res: 0.1 }, [], '트랜지스터 컴퓨터.');
  t('ele_radar2', 'ele', '위상배열 레이더', ['ele_radar', 'ind_semicon'], { pow: 0.03 }, [], 'AESA 레이더.');
  t('ele_internet', 'ele', '인터넷', ['ele_computer', 'ind_semicon'], { gdp: 0.05 }, [], '전 지구 통신망.');
  t('ele_satellite', 'ele', '인공위성', ['ele_computer', 'rkt_space'], { pow: 0.05 }, [], '정찰·통신 위성.');
  t('ele_gps', 'ele', '위성 항법', ['ele_satellite'], { pow: 0.03 }, [], 'GPS 정밀 위치.');
  t('ele_ew', 'ele', '전자전', ['ele_radar2'], { pow: 0.05 }, [], '재밍과 기만.');
  t('ele_cyber', 'ele', '사이버전', ['ele_internet', 'doc_intel'], { pow: 0.05, revRes: 0.1 }, [], '해킹과 사이버 방어.');
  t('ele_ai', 'ele', '인공지능', ['ele_internet', 'ind_semicon'], { res: 0.2 }, [], '딥러닝 기반 AI.');
  t('ele_quantum', 'ele', '양자 컴퓨팅', ['ele_ai'], { res: 0.25 }, [], '양자 우위 달성.');

  // --- 핵
  t('nuc_physics', 'nuc', '핵물리학', ['doc_university'], { res: 0.05 }, [], '원자핵 구조 연구.');
  t('nuc_fission', 'nuc', '핵분열 제어', ['nuc_physics', 'ind_chem'], {}, [], '원자로 임계 제어.');
  t('nuc_shelter', 'nuc', '민방위 핵대피', ['nuc_physics', 'doc_propaganda'], { nukeDef: 0.2 }, [], '핵 공격 피해 감소.');
  t('nuc_enrich', 'nuc', '우라늄 농축', ['nuc_fission', 'ind_mass'], {}, [], '원심분리기 농축.');
  t('nuc_bomb', 'nuc', '원자폭탄', ['nuc_enrich', 'air_bomber'], {}, ['u_nuke'], '폭격기 투하형 핵폭탄.');
  t('nuc_warhead', 'nuc', '핵탄두 소형화', ['nuc_bomb', 'rkt_ballistic'], {}, ['u_nukem'], '미사일 탑재 핵탄두.');
  t('nuc_hbomb', 'nuc', '수소폭탄', ['nuc_warhead'], { nukePow: 1 }, [], '열핵무기. 핵 피해 대폭 증가.');

  // --- 우주 개발 (모두 완료 + 외계 제국 몰락 → 미래 과학 해금)
  t('trn_bus', 'trn', '시내버스', ['ind_mass'], { gdp: 0.03, stab: 1 }, [], '도시마다 버스 정류장과 시내버스. 정류장에서 F: 이웃 도시로 버스 이동.');
  t('trn_rail', 'trn', '철도망', ['ind_steel', 'ind_oil'], { gdp: 0.03, ind: 0.03 }, [], '기차역 건설. 역에서 F: 자국·동맹 도시로 열차 이동.');
  t('trn_subway', 'trn', '지하철', ['trn_bus', 'trn_rail', 'ind_auto'], { gdp: 0.05, stab: 2 }, [], '도시 지하철역. 역에서 F: 자국 근거리 도시로 빠르게 이동.');
  t('trn_hsr', 'trn', '고속철도', ['trn_rail', 'ele_computer'], { gdp: 0.06, man: 0.05 }, [], '시속 300km 고속열차. 열차 이동 시간 단축, 평화 중인 모든 국가 도시로 이동 가능.');
  t('trn_maglev', 'trn', '자기부상열차', ['trn_hsr', 'ind_semicon'], { gdp: 0.06 }, [], '바퀴 없이 떠서 달리는 열차. 이동 시간 대폭 단축.');
  t('trn_hyperloop', 'trn', '진공 튜브 열차', ['trn_maglev', 'ele_quantum'], { gdp: 0.08, ind: 0.05 }, [], '진공 튜브 속 초음속 캡슐. 대륙 횡단이 순식간.');
  t('spc_station', 'spc', '궤도 정거장', ['rkt_space', 'ele_satellite'], { res: 0.05 }, [], '지구 궤도의 상설 거점.');
  t('spc_drive', 'spc', '핵추진 우주 엔진', ['spc_station', 'nuc_fission'], {}, [], '행성 간 항행이 가능한 추진기관.');
  t('spc_shipyard', 'spc', '궤도 조선소', ['spc_station', 'ind_auto'], { ind: 0.05 }, [], '무중력 조선소에서 대형 우주선 건조.');
  t('spc_fighter', 'spc', '우주 전투기', ['spc_drive', 'air_jet4'], {}, ['u_spacefighter'], '대기권과 우주를 오가는 전투기.');
  t('spc_cruiser', 'spc', '우주 순양함', ['spc_drive', 'spc_shipyard', 'nav_aegis'], {}, ['u_spacecruiser'], '레이저 포탑을 갖춘 우주 전투함.');
  t('spc_carrier', 'spc', '우주 모함', ['spc_cruiser', 'spc_fighter'], {}, ['u_spacecarrier'], '우주 전투기 편대를 운용하는 모함.');
  t('spc_nav', 'spc', '항성간 항법', ['spc_drive', 'ele_ai'], { res: 0.05 }, [], '다른 항성계로 가는 항로 계산.');
  t('spc_xeno', 'spc', '외계 문명 접촉', ['spc_nav', 'spc_carrier'], {}, [], '외계 제국의 존재를 확인. 우주 원정이 가능해진다. (외교 탭 → 우주 원정)');

  // --- 미래 과학 (후반부 · 공상과학 영역) — 우주 개발 전부 + 외계 제국 몰락 후 연구 가능
  t('fut_fusion', 'fut', '핵융합 발전', ['ind_nucpower', 'ele_ai'], { ind: 0.35, gdp: 0.15 }, [], '토카막 핵융합로. 사실상 무한한 에너지.');
  t('fut_supercond', 'fut', '상온 초전도체', ['ind_semicon', 'ele_quantum'], { ind: 0.1, pow: 0.05 }, [], '저항 0의 송전·강력한 전자기장.');
  t('fut_megastruct', 'fut', '우주 엘리베이터', ['fut_supercond', 'rkt_space'], { gdp: 0.2, ind: 0.1 }, [], '궤도까지 이어진 탄소나노튜브 케이블.');
  t('fut_railgun', 'fut', '레일건', ['fut_supercond', 'arm_mbt3'], { powArm: 0.15 }, ['u_railtank', 'w_rail'], '전자기 가속포. 마하 15의 탄자. 레일건 전차·휴대용 레일건 해금.');
  t('fut_laser', 'fut', '지향성 에너지 무기', ['ele_ew', 'fut_fusion'], { aa: 0.5 }, ['u_laseraa', 'w_laser'], '고출력 레이저. 탄도 낙하 없음. 레이저 방공·레이저 소총 해금.');
  t('fut_plasma', 'fut', '플라즈마 무기', ['fut_laser', 'fut_supercond'], { pow: 0.1 }, ['w_plasma'], '자기장에 가둔 플라즈마 탄. 장갑을 녹인다.');
  t('fut_nano', 'fut', '나노 의료', ['ele_ai', 'doc_university'], { hp: 0.3, stab: 5, man: 0.2 }, [], '체내 나노봇이 상처를 즉시 봉합. 병사 체력 재생.');
  t('fut_exo', 'fut', '강화 외골격', ['inf_future', 'ind_robot'], { hp: 0.6, powInf: 0.25 }, ['u_exo'], '파워 아머. 병사 체력 +60%, 강화 외골격 보병 해금.');
  t('fut_camo', 'fut', '메타물질 광학위장', ['air_stealth', 'fut_nano'], { powInf: 0.1, camo: 1 }, [], '빛을 우회시키는 위장막. 적이 아군 보병을 발견하기 어렵다.');
  t('fut_antigrav', 'fut', '반중력 장치', ['fut_supercond', 'fut_fusion', 'rkt_space', 'inf_odm'], { gdp: 0.1 }, [], '중력장을 상쇄하는 장치. 인류의 이동 방식을 바꾼다.');
  t('fut_hover', 'fut', '반중력 호버탱크', ['fut_antigrav', 'fut_railgun'], { powArm: 0.2 }, ['u_hover'], '지면·수면 위를 떠서 고속 기동하는 전차. B: 도약 부스트(120m 순간 이동).');
  t('fut_gravfighter', 'fut', '반중력 전투기', ['fut_antigrav', 'air_stealth'], { powAir: 0.2 }, ['u_grav'], '실속이 없는 전투기. 공중 정지·수직 이착륙, B: 초공간 도약(300m).');
  t('fut_gravpack', 'fut', '반중력 강화갑옷', ['fut_antigrav', 'fut_exo'], { fly: 1, garmor: 0.35, hp: 0.4 }, [], '강화 외골격에 반중력 장치를 내장. 장갑의 무게를 없애 기동력이 폭증: 다단 점프(Space 4회), 대시 도약(X, 고속 돌진), 공간 도약(Z, 조준점으로 순간이동), 공중 자유 이동·활공, 지상 이동 +40%, 피해 35% 감소, 추락 피해 무시. 도약은 횟수 제한 없음.');
  t('fut_gravhull', 'fut', '반중력 장갑 (차량·함정)', ['fut_antigrav', 'arm_composite'], { powArm: 0.2, varmor: 0.25 }, [], '차체에 반중력장을 걸어 충격을 분산. 아군 차량·함정이 받는 피해 25% 감소.');
  t('fut_orbital', 'fut', '궤도 폭격 (신의 지팡이)', ['ele_satellite', 'fut_railgun', 'fut_megastruct'], {}, ['u_orbital'], '궤도에서 텅스텐 봉을 떨어뜨리는 비핵 전략 무기.');
  t('fut_shield', 'fut', '에너지 방어막', ['fut_plasma', 'fut_antigrav'], { powArm: 0.3, aa: 0.3, nukeDef: 0.4 }, [], '도시와 차량을 감싸는 역장.');
  t('fut_qnet', 'fut', '양자 지휘망', ['ele_quantum', 'doc_multidomain'], { pow: 0.2, res: 0.15 }, [], '도청 불가능한 실시간 전장 네트워크.');
  t('fut_agi', 'fut', '범용 인공지능', ['ele_quantum', 'fut_qnet'], { res: 0.5, ind: 0.2 }, [], '인간 수준을 넘어선 AI가 연구를 주도한다.');
  t('fut_antimatter', 'fut', '반물질 탄두', ['fut_agi', 'fut_fusion', 'nuc_hbomb'], { nukePow: 2 }, ['u_antimatter'], '수소폭탄의 수백 배 위력.');
  t('fut_energygun', 'fut', '에너지건', ['fut_laser', 'fut_fusion'], { powInf: 0.15 }, ['w_energy'], '휴대용 핵융합 셀로 고에너지 탄을 연사. 낙차·탄약 걱정 없음.');
  t('fut_gravgun', 'fut', '반중력 에너지건', ['fut_energygun', 'fut_antigrav'], { powInf: 0.1 }, ['w_gravgun'], '착탄점에 반중력장을 터뜨려 적을 공중으로 날려버린다. 차량도 들어 올린다.');
  t('fut_blade', 'fut', '에너지 블레이드', ['fut_plasma', 'fut_exo'], { powInf: 0.1 }, ['w_blade'], '플라즈마 칼날. 장갑도 베어낸다. 반중력 도약과 조합하면 최강의 근접전.');
  t('fut_juggernaut', 'fut', '저거넛 캐논', ['fut_shield', 'fut_agi', 'nuc_hbomb'], { nukePow: 1 }, ['u_juggernaut'], '에너지계의 수소폭탄. 응축된 핵융합 에너지를 한 점에 쏟아부어 수소폭탄보다 강력하며, 방사능 낙진이 없다.');
  t('fut_jcannon', 'fut', '저거넛 캐논포', ['fut_juggernaut'], {}, ['w_jcannon'], '저거넛 캐논의 휴대·함재 버전. 충전 3초, 탄속이 매우 느리지만 폭발은 모든 것을 날려버린다.');
  t('fut_gravfleet', 'fut', '반중력 함대', ['fut_antigrav', 'nav_aegis'], { powNav: 0.3 }, ['u_gravfrigate', 'u_gravcruiser'], '바다와 육지 위를 떠다니는 함대. 초공간 도약(B) 가능.');
  t('fut_dreadnought', 'fut', '반중력 드레드노트', ['fut_gravfleet', 'fut_jcannon'], { powNav: 0.2 }, ['u_dreadnought'], '저거넛 캐논포를 탑재한 거대 반중력 전함.');
  t('fut_gravsat', 'fut', '반중력 위성', ['fut_antigrav', 'ele_satellite'], { nukeDef: 0.15 }, [], '국가 원수의 태블릿으로 조종하는 저궤도 반중력 위성. 초고속 기동, 텔레포트·물자 이동·푸른 에너지 캐논 포격, 방어막으로 적의 공격을 흡수한다. (Y: 위성 태블릿)');
  t('fut_skycarrier', 'fut', '천공 모함', ['fut_dreadnought', 'nav_carrier'], { powNav: 0.2, powAir: 0.1 }, ['u_skycarrier'], '도시 하나만 한 비행 요새. 하늘에 떠서 함재 전투기를 연속 발진시키고 에너지 포대로 사방을 제압한다.');
  t('fut_titan', 'fut', '성간 타이탄 전함', ['fut_skycarrier', 'spc_carrier', 'fut_singularity'], { pow: 0.15 }, ['u_titan'], '길이 1.2km의 초거대 성간 전함. 타이탄 주포·저거넛 캐논포·에너지 포대. 하늘을 뒤덮는다.');
  t('fut_gravarmy', 'fut', '반중력 기갑군', ['fut_hover', 'fut_gravhull'], { powArm: 0.15 }, ['u_gravtank', 'u_gravlancer'], '반중력 강습전차·반중력 미사일 호버. 모든 반중력 병기는 유도 공격.');
  t('fut_gravair', 'fut', '반중력 항공단', ['fut_gravfighter', 'fut_laser'], { powAir: 0.15 }, ['u_gravint', 'u_gravbomber'], '반중력 요격기·반중력 폭격기. 유도 에너지 미사일과 유도 중력탄.');
  t('fut_gravnavy', 'fut', '반중력 구축함대', ['fut_gravfleet'], { powNav: 0.15 }, ['u_gravcorvette', 'u_gravdestroyer'], '반중력 초계함·구축함. 유도 플라즈마 포.');
  t('fut_hyperjump', 'fut', '초공간 도약 항법', ['fut_antigrav', 'fut_qnet'], {}, [], '반중력 함대와 반중력 갑옷이 지도의 원하는 지점으로 초공간 도약(순간이동). B: 초공간 대시.');
  t('fut_emergency', 'fut', '비상 프로토콜', ['fut_hyperjump', 'fut_gravfleet'], {}, [], '발동하면(P) 반중력 함대가 초공간 도약으로 즉시 날아와 지휘관을 보호하고 적을 공격한다.');
  t('fut_mothership', 'fut', '모선 (마더쉽)', ['fut_titan', 'fut_antimatter', 'fut_hyperjump'], { pow: 0.2 }, ['u_mothership'], '대륙만 한 크기의 비행 모선. 저거넛 캐논 발사기 2·핵 발사기 6·일반 탄두 발사기 10·모선 에너지 캐논 1. 여러 명이 내부 함교에서 스크린을 보며 조종.');
  t('fut_singularity', 'fut', '기술적 특이점', ['fut_agi', 'fut_shield', 'fut_antimatter', 'fut_gravfighter', 'fut_juggernaut'], { ind: 0.3, gdp: 0.3, res: 0.3, pow: 0.3, stab: 10 }, [], '문명이 다음 단계로 도약한다.');

  // 미래 과학은 우주 개발의 끝(외계 문명 접촉) 이후 — 선행 조건에 추가 (외계 제국 몰락 조건은 sim.js 에서)
  T.forEach((x) => { if (x.br === 'fut' && !x.req.includes('spc_xeno')) x.req.push('spc_xeno'); });
  // 방패 (개인 방패 · 기지 방어막)
  t('shd_iron', 'shd', '철 방패', ['ind_steel'], {}, [], '강철 방패. 나무 방패보다 훨씬 단단하다. (B: 방패 들기)');
  t('shd_mecha', 'shd', '메카 방패', ['shd_iron', 'ind_robot'], {}, [], '팔에 찬 작은 직육면체 장치가 방패로 전개된다.');
  t('shd_blue', 'shd', '블루 에너지 쉴드', ['shd_mecha', 'fut_shield'], {}, [], '푸른 에너지 방패. 자동 재충전. 수도에 기지 방어막(돔)이 생긴다.');
  t('shd_beam', 'shd', '빔 에너지 쉴드', ['shd_blue', 'fut_laser'], {}, [], '빔이 엮인 청록 에너지 방패. 모든 도시에 기지 방어막.');
  t('shd_plasma', 'shd', '플라즈마 에너지 쉴드', ['shd_beam', 'fut_plasma'], {}, [], '보라색 플라즈마 방패. 저거넛 캐논을 막으면 부서지며 스턴·약간의 피해.');
  t('shd_doom', 'shd', '둠 에너지 쉴드', ['shd_plasma', 'fut_juggernaut'], {}, [], '복잡한 주황 에너지 방패. 저거넛 캐논을 막아낸다.');
  t('shd_jugg', 'shd', '저거넛 에너지 쉴드', ['shd_doom', 'fut_singularity'], {}, [], '단정한 적주황 방패. 최강. 저거넛 캐논을 막아낸다.');
  T.forEach((x) => { if (x.br === 'shd' && x.id !== 'shd_iron' && x.id !== 'shd_mecha' && !x.req.includes('spc_xeno')) x.req.push('spc_xeno'); });
  // 기지 (원하는 위치에 건설 · 공격/방어/보호 장치 강화)
  t('bas_fort', 'bas', '요새 건설', ['arm_medium'], {}, [], '영토 안 원하는 곳에 요새를 건설. 성벽·포탑·병영(내부 진입 가능: 무기고·의무실).');
  t('bas_lab', 'bas', '국립 연구소', ['ele_computer'], {}, [], '연구소 건설 — 연구소 1곳당 연구 속도 +15%. 내부에서 테크트리 열람.');
  t('bas_bank', 'bas', '금융 센터', ['eco_bank'], {}, [], '금융 센터(자본) 건설 — 1곳당 GDP +8%. 내부 금고에서 국고 관리.');
  t('bas_factory', 'bas', '군수 공장', ['ind_mass'], {}, [], '공장 건설 — 1곳당 생산력 +10%.');
  t('bas_naval', 'bas', '해양 기지', ['nav_sub'], {}, [], '해안에 잠수함 기지 건설 — 잠수함 엔·함선 출항·함정 수리. 내부 진입 가능.');
  t('bas_fleet', 'bas', '함대 기지', ['fut_gravfleet'], {}, [], '모선·반중력 함대가 모이는 거대 기지. 모선 귀환·함대 출격·수리.');
  t('bas_secret', 'bas', '비밀 기지', ['ele_ai', 'bas_fort'], {}, [], '기지를 비밀로 지정 — 다른 나라 지도에 표시되지 않고, 가까이 오기 전까지 포탑이 숨어 있음.');
  t('bas_atk1', 'bas', '기지 공격장치 Ⅰ: 기관포 포탑', ['bas_fort'], {}, [], '기지 포탑 설치.');
  t('bas_atk2', 'bas', '기지 공격장치 Ⅱ: 미사일 포탑', ['bas_atk1', 'rkt_guided'], {}, [], '유도 미사일 포탑.');
  t('bas_atk3', 'bas', '기지 공격장치 Ⅲ: 레일건 포탑', ['bas_atk2', 'fut_railgun'], {}, [], '레일건 포탑.');
  t('bas_atk4', 'bas', '기지 공격장치 Ⅳ: 에너지 캐논 포탑', ['bas_atk3', 'fut_laser'], {}, [], '최강 에너지 캐논 포탑.');
  t('bas_def1', 'bas', '기지 방어장치 Ⅰ: 강화 방벽', ['bas_fort', 'ind_steel'], {}, [], '포탑·기지 내구도 +100%.');
  t('bas_def2', 'bas', '기지 방어장치 Ⅱ: 자동 수리', ['bas_def1', 'ind_robot'], {}, [], '포탑·기지 자동 수리.');
  t('bas_def3', 'bas', '기지 방어장치 Ⅲ: 복합 장갑', ['bas_def2', 'arm_composite'], {}, [], '포탑·기지 내구도 +200%·피해 감소.');
  t('bas_pro1', 'bas', '기지 보호장치 Ⅰ: 요격망', ['bas_fort', 'rkt_guided'], {}, [], '기지로 날아오는 미사일·포탄을 요격하는 소형 방어막.');
  t('bas_pro2', 'bas', '기지 보호장치 Ⅱ: 에너지 방어막', ['bas_pro1', 'fut_shield'], {}, [], '기지 전체를 덮는 에너지 돔.');
  t('bas_pro3', 'bas', '기지 보호장치 Ⅲ: 저거넛 방어막', ['bas_pro2', 'shd_jugg'], {}, [], '저거넛 캐논까지 막아내는 최강 돔.');
  // 메카 (플래닛 인베이전 격퇴 후 해금)
  t('mec_exo', 'mec', '외골격 메카슈트', ['ind_robot'], { powInf: 0.1 }, ['u_exosuit'], '사람이 입는 외골격 메카슈트. 기관포·점프·대시.');
  t('mec_frame', 'mec', '보행 메카', ['mec_exo', 'arm_mbt3'], { powArm: 0.1 }, ['u_longarm', 'u_strider'], '팔이 긴 메카(소드·기관포)·다리가 긴 메카(레이저·에너지 캐논).');
  t('mec_heavy', 'mec', '중장 전투 메카', ['mec_frame', 'fut_laser'], { powArm: 0.1 }, ['u_warmech'], '에너지 캐논·미사일 포드 중장 메카. 미사일 일제사격.');
  t('mec_grav', 'mec', '반중력 메카', ['mec_heavy', 'fut_antigrav'], { powArm: 0.15 }, ['u_gravmech'], '반중력 장치로 떠다니는 메카. 초공간 도약·대시.');
  t('mec_jugg', 'mec', '저거넛 메카', ['mec_grav', 'fut_juggernaut', 'shd_doom'], { powArm: 0.25 }, ['u_juggmech'], '최강 메카. 다리 없이 떠다니며 오른팔 저거넛 캐논·왼팔 기계 주먹과 저거넛 쉴드. 360도 회전 펀치·눈 레이저·돌진.');
  // --- 마더쉽 인베이드 클리어 후 해금 (Sim.techAvail 에서 minvWon 검사)
  t('fut_msup', 'fut', '모선 강화: 외계 코어 이식', ['fut_mothership', 'fut_singularity'], { pow: 0.15 }, [], '[마더쉽 인베이드 클리어 필요] 외계 마더쉽에서 회수한 코어를 이식한다. 모선 선체 2배·무장 위력 1.5배·재장전 단축.');
  t('dd_dark', 'dd', '다크 디멘션', ['fut_hyperjump', 'fut_singularity', 'shd_jugg', 'mec_jugg'], { res: 0.1 }, [], '[마더쉽 인베이드 클리어 필요] 암흑 차원을 지나 원하는 곳으로 이동한다(Shift+L). 오래 머무르면 과거와 미래가 보인다. L: 다크 게이트 — 적 공격만 부분 순간이동시켜 되돌려 보낸다(반사).');
  t('dd_time', 'dd', '타임머신', ['dd_dark', 'fut_agi', 'fut_qnet', 'fut_antimatter'], { res: 0.5 }, [], '시간 연구소. 내가 전쟁하던 과거로 일시적으로 돌아가기·하루 속도 가속·연구 속도 가속(연구 +50%, 가속 모드 ×3).');
  t('wm_frame', 'wm', '워 메카 골격', ['mec_jugg', 'fut_titan'], { powArm: 0.1 }, [], '[마더쉽 인베이드 클리어 필요] 모선을 능가하는 초거대 전쟁 메카의 골격·동력 이론. 외계 마더쉽의 기술로만 가능하다.');
  t('wm_saurer', 'wm', '고대병기 발굴: 데스사우러', ['wm_stinger', 'dd_dark', 'fut_antimatter'], { powArm: 0.4 }, ['u_dsaurer'], '미래 기술이 아닌, 세상의 멸망을 불러온 고대의 초거대 병기를 발굴·재가동한다(반중력 장치 장착 불가). 세계 최강의 하전입자포(모선 에너지포의 5배, 7초간 조준을 따라 회전), 등의 하전입자팬(주변의 공격·에너지·통신·방어막 흡수), 눈 레이저, 가슴 코어를 열어 쏘는 붉은 멸망의 빛, 다크 디멘션 꼬리치기·원거리 포격.');
  t('wm_mad', 'wm', '고대병기 발굴: 매드썬더', ['wm_stinger', 'dd_dark', 'fut_antimatter'], { powArm: 0.4 }, ['u_mthunder'], '데스사우러와 맞서 싸운 방어·근접 특화 고대병기(반중력 장치 장착 불가). 두 개의 회전 드릴 뿔은 회전 속도에 따라 방어막을 즉시 파괴하고 적을 마비시킨다. 등의 썬더 캐논은 한 발이 저거넛 캐논보다 강하다. 15초 돌진 중엔 피해 90% 감소, 뿔에서 번개 방출, 다크 디멘션으로 뿔만 순간이동. 안에는 움직이는 기지가 들어 있다.');
  t('wm_stinger', 'wm', '데스스팅거', ['wm_frame', 'shd_jugg', 'fut_antimatter'], { powArm: 0.3 }, ['u_dstinger'], '전갈형 워 메카. 3단계 충전 에너지 독침(1단계 통신 교란·마비·에너지 쉴드 해제 / 2단계 핵 위력 / 3단계 저거넛 이상)·함대를 씹어 부수는 턱·에너지 블레이드 집게(에너지 공격 반사).');
  // tier/cost 계산
  const TECH = {};
  T.forEach((x) => (TECH[x.id] = x));
  const tierOf = (id, depth) => {
    const x = TECH[id];
    if (!x) throw new Error('unknown tech ' + id);
    if (x.tier !== undefined) return x.tier;
    if (depth > 40) throw new Error('tech cycle ' + id);
    x.tier = x.req.length ? 1 + Math.max(...x.req.map((r) => tierOf(r, depth + 1))) : 0;
    return x.tier;
  };
  T.forEach((x) => tierOf(x.id, 0));
  T.forEach((x) => (x.cost = x.tier === 0 ? 0 : Math.round((220 * Math.pow(1.8, Math.min(x.tier, 9) - 1) * Math.pow(1.15, Math.max(0, x.tier - 9))) / 10) * 10));
  G.TECHS = T;
  G.TECH = TECH;
  G.MAX_TIER = Math.max(...T.map((x) => x.tier));
  G.START_TECHS = T.filter((x) => x.tier === 0).map((x) => x.id);

  G.EFF_NAMES = {
    ind: '공업력', gdp: 'GDP', tax: '세수 효율', res: '연구 속도', stab: '안정도', man: '병력 자원', pow: '전체 전투력',
    powInf: '보병 전투력', powArm: '기갑 전투력', powArt: '포병 전투력', powAir: '항공 전투력', powNav: '해군 전투력',
    aa: '방공력', revRes: '혁명 저항', nukeDef: '핵 방어', nukePow: '핵 위력', hp: '병사 체력', fly: '반중력 기동', camo: '광학 위장', garmor: '보병 피해 감소', varmor: '차량 피해 감소',
  };
  G.effText = function (eff) {
    return Object.keys(eff).map((k) => {
      const v = eff[k];
      if (k === 'stab') return G.EFF_NAMES[k] + ' +' + v;
      if (k === 'fly' || k === 'camo') return G.EFF_NAMES[k];
      return G.EFF_NAMES[k] + ' +' + Math.round(v * 100) + '%';
    }).join(', ');
  };

  // ============================== 전략 유닛 ==============================
  // cat: inf, mech, arm, art, aa, air, cas, nav, msl, nuke     pk: 전투력 보정 키
  const U = {};
  const u = (id, name, tech, cat, pk, cost, ic, man, s) => (U[id] = Object.assign({ id, name, tech, cat, pk, cost, ic, man, atk: 0, def: 0, air: 0, aa: 0, nav: 0, strike: 0, nuke: 0, space: 0 }, s));
  u('u_inf', '소총 보병대대', 'inf_rifle', 'inf', 'powInf', 100, 5, 500, { atk: 3, def: 4 });
  u('u_assault', '돌격 보병대대', 'inf_assault', 'inf', 'powInf', 220, 9, 500, { atk: 6, def: 6 });
  u('u_at', '대전차 보병대대', 'inf_rpg', 'inf', 'powInf', 260, 10, 500, { atk: 7, def: 6 });
  u('u_special', '특수전 대대', 'inf_special', 'inf', 'powInf', 800, 20, 200, { atk: 13, def: 8 });
  u('u_atgm', '대전차미사일 대대', 'inf_atgm', 'inf', 'powInf', 900, 25, 400, { atk: 15, def: 11 });
  u('u_motor', '차량화 보병대대', 'arm_motor', 'mech', 'powInf', 200, 10, 500, { atk: 4, def: 5 });
  u('u_apc', '장갑차 대대', 'arm_apc', 'mech', 'powArm', 420, 25, 400, { atk: 6, def: 9 });
  u('u_mech', '기계화 보병대대', 'inf_mech', 'mech', 'powInf', 650, 30, 500, { atk: 9, def: 11 });
  u('u_ifv', '보병전투차 대대', 'arm_ifv', 'mech', 'powArm', 1000, 55, 400, { atk: 13, def: 14 });
  u('u_ltank', '경전차 대대', 'arm_light', 'arm', 'powArm', 500, 30, 200, { atk: 8, def: 6 });
  u('u_tank', '중형전차 대대', 'arm_medium', 'arm', 'powArm', 900, 50, 250, { atk: 14, def: 10 });
  u('u_mbt', '주력전차 대대', 'arm_mbt', 'arm', 'powArm', 1600, 80, 250, { atk: 22, def: 18 });
  u('u_mbt3', '3세대전차 대대', 'arm_mbt3', 'arm', 'powArm', 2800, 120, 250, { atk: 34, def: 28 });
  u('u_art', '견인포 대대', 'art_field', 'art', 'powArt', 300, 20, 300, { atk: 10, def: 2 });
  u('u_spg', '자주포 대대', 'art_sp', 'art', 'powArt', 900, 50, 200, { atk: 18, def: 6 });
  u('u_mlrs', '다연장로켓 대대', 'art_mlrs', 'art', 'powArt', 1500, 70, 150, { atk: 28, def: 5 });
  u('u_aa', '대공포 대대', 'art_aa', 'aa', 'powArt', 300, 15, 200, { aa: 8, def: 3 });
  u('u_sam', '지대공미사일 대대', 'art_sam', 'aa', 'powArt', 1400, 60, 150, { aa: 25, def: 4 });
  u('u_prop', '프로펠러 전투비행대', 'air_prop', 'air', 'powAir', 700, 40, 50, { air: 10, atk: 5, def: 2 });
  u('u_jet1', '제트 전투비행대', 'air_jet1', 'air', 'powAir', 1800, 90, 40, { air: 22, atk: 9, def: 3 });
  u('u_jet4', '4세대 전투비행대', 'air_jet4', 'air', 'powAir', 3500, 150, 40, { air: 40, atk: 18, def: 4 });
  u('u_stealth', '스텔스 전투비행대', 'air_stealth', 'air', 'powAir', 7000, 260, 30, { air: 75, atk: 30, def: 5 });
  u('u_bomber', '폭격비행대', 'air_bomber', 'cas', 'powAir', 1500, 80, 80, { air: 3, atk: 22 });
  u('u_heli', '수송헬기대', 'air_heli', 'cas', 'powAir', 900, 45, 40, { air: 2, atk: 6, def: 4 });
  u('u_aheli', '공격헬기대', 'air_attackheli', 'cas', 'powAir', 2000, 90, 40, { air: 4, atk: 25, def: 3 });
  u('u_drone', '무인공격기대', 'air_drone', 'cas', 'powAir', 1200, 50, 10, { air: 3, atk: 16 });
  u('u_patrol', '고속정 전대', 'nav_patrol', 'nav', 'powNav', 600, 40, 60, { nav: 6, aa: 1, def: 1 });
  u('u_destroyer', '구축함', 'nav_destroyer', 'nav', 'powNav', 2000, 120, 300, { nav: 20, aa: 3, def: 3 });
  u('u_sub', '디젤 잠수함', 'nav_sub', 'nav', 'powNav', 1800, 100, 60, { nav: 22 });
  u('u_carrier', '항공모함', 'nav_carrier', 'nav', 'powNav', 9000, 400, 2000, { nav: 50, air: 12, atk: 10 });
  u('u_aegis', '이지스 구축함', 'nav_aegis', 'nav', 'powNav', 5000, 220, 300, { nav: 45, aa: 15, def: 4 });
  u('u_ssn', '원자력 잠수함', 'nav_nucsub', 'nav', 'powNav', 6000, 250, 120, { nav: 45 });
  u('u_deepsub', '심해 잠수함', 'nav_deepsub', 'nav', 'powNav', 9000, 320, 100, { nav: 70 });
  u('u_ssbn', '전략 핵잠수함', 'nav_ssbn', 'nuke', 'powNav', 12000, 400, 150, { nav: 30, nuke: 1 });
  u('u_bm', '단거리 탄도미사일', 'rkt_ballistic', 'msl', 'pow', 1500, 60, 0, { strike: 40 });
  u('u_cm', '순항미사일', 'rkt_cruise', 'msl', 'pow', 900, 30, 0, { strike: 30 });
  u('u_nuke', '원자폭탄', 'nuc_bomb', 'nuke', 'pow', 10000, 300, 0, { nuke: 1 });
  u('u_nukem', '핵탄두 미사일', 'nuc_warhead', 'nuke', 'pow', 15000, 400, 0, { nuke: 1 });
  u('u_icbm', 'ICBM', 'rkt_icbm', 'nuke', 'pow', 25000, 600, 0, { nuke: 1 });
  u('u_exo', '강화 외골격 보병대대', 'fut_exo', 'inf', 'powInf', 1800, 40, 300, { atk: 26, def: 22 });
  u('u_railtank', '레일건 전차 대대', 'fut_railgun', 'arm', 'powArm', 4500, 160, 250, { atk: 52, def: 40 });
  u('u_hover', '반중력 호버탱크 대대', 'fut_hover', 'arm', 'powArm', 6000, 200, 200, { atk: 64, def: 46 });
  u('u_laseraa', '레이저 방공 대대', 'fut_laser', 'aa', 'powArt', 3500, 120, 100, { aa: 80, def: 8 });
  u('u_grav', '반중력 전투비행대', 'fut_gravfighter', 'air', 'powAir', 12000, 380, 30, { air: 120, atk: 50, def: 8 });
  u('u_hyper', '극초음속 미사일', 'rkt_hyper', 'msl', 'pow', 2500, 80, 0, { strike: 70 });
  u('u_orbital', '궤도 폭격 위성', 'fut_orbital', 'msl', 'pow', 6000, 200, 0, { strike: 120 });
  u('u_spacefighter', '우주 전투비행대', 'spc_fighter', 'air', 'powAir', 8000, 260, 30, { air: 60, atk: 25, space: 30 });
  u('u_spacecruiser', '우주 순양함', 'spc_cruiser', 'nav', 'powNav', 20000, 600, 400, { nav: 40, space: 120 });
  u('u_spacecarrier', '우주 모함', 'spc_carrier', 'nav', 'powNav', 45000, 1200, 1500, { nav: 50, space: 260 });
  u('u_gravfrigate', '반중력 호위함', 'fut_gravfleet', 'nav', 'powNav', 9000, 300, 150, { nav: 70, aa: 20, atk: 30, def: 20 });
  u('u_gravcruiser', '반중력 순양함', 'fut_gravfleet', 'nav', 'powNav', 18000, 520, 300, { nav: 120, aa: 40, atk: 60, def: 40 });
  u('u_dreadnought', '반중력 드레드노트', 'fut_dreadnought', 'nav', 'powNav', 50000, 1200, 800, { nav: 260, aa: 60, atk: 160, def: 120 });
  u('u_skycarrier', '천공 모함', 'fut_skycarrier', 'nav', 'powNav', 120000, 2600, 2000, { nav: 400, air: 250, aa: 150, atk: 250, def: 250 });
  u('u_titan', '성간 타이탄 전함', 'fut_titan', 'nav', 'powNav', 300000, 6000, 5000, { nav: 900, air: 300, aa: 300, atk: 700, def: 600, space: 2000 });
  u('u_gravtank', '반중력 강습전차 대대', 'fut_gravarmy', 'arm', 'powArm', 8000, 260, 200, { atk: 80, def: 60 });
  u('u_gravlancer', '반중력 미사일 호버 대대', 'fut_gravarmy', 'arm', 'powArm', 7000, 220, 150, { atk: 70, aa: 40, def: 30 });
  u('u_gravint', '반중력 요격비행대', 'fut_gravair', 'air', 'powAir', 14000, 420, 30, { air: 160, atk: 40, def: 10 });
  u('u_gravbomber', '반중력 폭격비행대', 'fut_gravair', 'air', 'powAir', 16000, 480, 40, { air: 40, atk: 140, def: 10 });
  u('u_gravcorvette', '반중력 초계함', 'fut_gravnavy', 'nav', 'powNav', 7000, 240, 100, { nav: 55, aa: 25, atk: 25, def: 15 });
  u('u_gravdestroyer', '반중력 구축함', 'fut_gravnavy', 'nav', 'powNav', 14000, 420, 220, { nav: 100, aa: 45, atk: 55, def: 35 });
  u('u_mothership', '모선', 'fut_mothership', 'nav', 'pow', 1000000, 20000, 20000, { nav: 3000, air: 1500, aa: 1500, atk: 3000, def: 3000, space: 8000 });
  u('u_exosuit', '메카슈트 부대', 'mec_exo', 'arm', 'powArm', 3000, 90, 60, { atk: 30, def: 25 });
  u('u_longarm', '장완 메카 대대', 'mec_frame', 'arm', 'powArm', 9000, 280, 60, { atk: 80, def: 60 });
  u('u_strider', '장각 메카 대대', 'mec_frame', 'arm', 'powArm', 9000, 280, 60, { atk: 85, aa: 30, def: 50 });
  u('u_warmech', '중장 메카 대대', 'mec_heavy', 'arm', 'powArm', 14000, 400, 80, { atk: 120, aa: 40, def: 90 });
  u('u_gravmech', '반중력 메카 대대', 'mec_grav', 'arm', 'powArm', 20000, 520, 80, { atk: 150, aa: 60, def: 110 });
  u('u_juggmech', '저거넛 메카', 'mec_jugg', 'arm', 'powArm', 60000, 1200, 100, { atk: 400, aa: 120, def: 350 });
  u('u_mthunder', '매드썬더', 'wm_mad', 'arm', 'powArm', 14000000, 160000, 1100, { atk: 36000, aa: 12000, def: 60000, nav: 15000 });
  u('u_dsaurer', '데스사우러', 'wm_saurer', 'arm', 'powArm', 12000000, 150000, 1000, { atk: 40000, aa: 15000, def: 40000, nav: 15000 });
  u('u_dstinger', '데스스팅거', 'wm_stinger', 'arm', 'powArm', 2500000, 30000, 300, { atk: 9000, aa: 3000, def: 9000, nav: 4000 });
  u('u_juggernaut', '저거넛 캐논', 'fut_juggernaut', 'nuke', 'pow', 30000, 700, 0, { nuke: 1 });
  u('u_antimatter', '반물질 탄두', 'fut_antimatter', 'nuke', 'pow', 40000, 900, 0, { nuke: 1 });
  G.UNITS = U;
  G.UNIT_ORDER = Object.keys(U);
  G.CAT_NAMES = { inf: '보병', mech: '기계화', arm: '기갑', art: '포병', aa: '방공', air: '전투기', cas: '근접항공', nav: '해군', msl: '미사일', nuke: '핵무기' };

  // ============================== 개인 화기 (단위: m, m/s) ==============================
  // proj: bullet/rocket/shell/missile/bomb · splash: 폭발 반경(m) · anti: 대장갑 · airHit: 항공기 명중 가능 · reload 0 = 기지에서만 재보급
  G.WEAPONS = {
    pistol: { name: '권총', dmg: 18, rate: 4, spread: 0.025, speed: 350, range: 80, mag: 15, reload: 1.3, price: 0 },
    shotgun: { name: '산탄총', dmg: 11, pellets: 8, rate: 1.2, spread: 0.09, speed: 400, range: 45, mag: 6, reload: 2.4, price: 900 },
    rifle: { name: '볼트액션 소총', dmg: 55, rate: 1.1, spread: 0.004, speed: 820, range: 600, mag: 5, reload: 2.6, price: 700, tech: 'inf_rifle' },
    smg: { name: '기관단총', dmg: 13, rate: 12, spread: 0.04, speed: 400, range: 150, mag: 30, reload: 1.8, auto: true, price: 1800, tech: 'inf_smg' },
    ar: { name: '돌격소총', dmg: 24, rate: 10, spread: 0.018, speed: 900, range: 450, mag: 30, reload: 2.0, auto: true, price: 3500, tech: 'inf_assault' },
    lmg: { name: '경기관총', dmg: 22, rate: 12, spread: 0.035, speed: 850, range: 600, mag: 100, reload: 4.5, auto: true, airHit: true, price: 5000, tech: 'inf_lmg' },
    sniper: { name: '저격총', dmg: 140, rate: 0.7, spread: 0.0015, speed: 900, range: 1300, mag: 5, reload: 3, price: 7000, tech: 'inf_sniper' },
    rpg: { name: 'RPG 로켓', dmg: 420, splash: 6, rate: 0.4, spread: 0.01, speed: 140, range: 400, mag: 1, reload: 3, proj: 'rocket', anti: true, price: 9000, tech: 'inf_rpg' },
    energy: { name: '에너지건', dmg: 48, rate: 9, spread: 0.006, speed: 1600, range: 900, mag: 80, reload: 1.5, auto: true, airHit: true, proj: 'energy', anti: true, price: 32000, tech: 'fut_energygun' },
    gravgun: { name: '반중력 에너지건', dmg: 160, splash: 9, rate: 1.6, spread: 0.004, speed: 700, range: 700, mag: 12, reload: 2.2, proj: 'grav', anti: true, gravity: true, price: 45000, tech: 'fut_gravgun' },
    jcannon: { name: '저거넛 캐논포', dmg: 25000, splash: 110, rate: 0.15, spread: 0, speed: 70, range: 1200, mag: 1, reload: 9, proj: 'jugg', anti: true, charge: 3, price: 250000, tech: 'fut_jcannon' },
    v_jcannon: { name: '저거넛 캐논포', dmg: 40000, splash: 160, rate: 0.1, spread: 0, speed: 90, range: 3000, mag: 6, reload: 0, proj: 'jugg', anti: true, charge: 3, tech: 'fut_jcannon' },
    v_aturret: { name: '요새 방어 광선', dmg: 70, splash: 5, rate: 0.5, spread: 0.025, speed: 1100, range: 2500, mag: 9999, reload: 0, proj: 'energy', anti: true, airHit: true },
    m_gun: { name: '메카 기관포', dmg: 70, rate: 10, spread: 0.012, speed: 1100, range: 900, mag: 200, reload: 3, auto: true, airHit: true, anti: true },
    m_laser: { name: '메카 레이저', dmg: 110, rate: 9, spread: 0.002, speed: 20000, range: 1600, mag: 300, reload: 2, auto: true, airHit: true, proj: 'laser', anti: true },
    m_ecannon: { name: '메카 에너지 캐논', dmg: 1400, splash: 12, rate: 0.9, spread: 0.004, speed: 900, range: 2000, mag: 12, reload: 4, proj: 'plasma', anti: true, airHit: true },
    m_missile: { name: '미사일 포드', dmg: 700, splash: 10, rate: 3, spread: 0.05, speed: 420, range: 3000, mag: 16, reload: 6, proj: 'missile', homing: 'any', anti: true, airHit: true },
    m_sword: { name: '메카 소드', dmg: 2600, rate: 1.6, range: 22, melee: true, mag: 9999, reload: 0, anti: true },
    m_punch: { name: '기계팔 펀치', dmg: 4200, rate: 1.2, range: 26, melee: true, mag: 9999, reload: 0, anti: true, knock: 1 },
    m_jcannon: { name: '저거넛 캐논 (팔)', dmg: 40000, splash: 160, rate: 0.12, spread: 0, speed: 260, range: 4000, mag: 4, reload: 12, proj: 'jugg', anti: true, charge: 2 },
    bt_mg: { name: '기지 기관포', dmg: 45, rate: 8, spread: 0.01, speed: 1100, range: 1500, mag: 9999, reload: 0, auto: true, airHit: true, anti: true },
    bt_msl: { name: '기지 미사일', dmg: 700, splash: 10, rate: 1, spread: 0.02, speed: 450, range: 3500, mag: 9999, reload: 0, proj: 'missile', homing: 'any', anti: true, airHit: true },
    bt_rail: { name: '기지 레일건', dmg: 1800, splash: 4, rate: 0.6, spread: 0.002, speed: 5000, range: 4000, mag: 9999, reload: 0, proj: 'shell', anti: true, airHit: true },
    bt_energy: { name: '기지 에너지 캐논', dmg: 3200, splash: 16, rate: 0.7, spread: 0.003, speed: 1600, range: 4500, mag: 9999, reload: 0, proj: 'sbeam', anti: true, airHit: true },
    a_beam: { name: '침략군 반중력포', dmg: 260, splash: 8, rate: 1.2, spread: 0.01, speed: 1300, range: 2500, mag: 9999, reload: 0, proj: 'energy', anti: true, airHit: true },
    odm_blade: { name: '입체기동 쌍칼날', dmg: 40, rate: 3, range: 4, melee: true, mag: 9999, reload: 0, anti: true },
    odm_gun: { name: '대인 입체기동 산탄총', dmg: 26, pellets: 9, rate: 4, spread: 0.06, speed: 650, range: 90, mag: 2, reload: 1.3, anti: false },
    tspear: { name: '뇌창', dmg: 0, splash: 0, rate: 1.2, spread: 0.004, speed: 160, range: 260, mag: 4, reload: 0, proj: 'spear', anti: true, airHit: true },
    w_eye2: { name: '눈 레이저', dmg: 5000, rate: 12, spread: 0.002, speed: 30000, range: 9000, mag: 9999, reload: 0, proj: 'laser', anti: true, airHit: true },
    w_eye3: { name: '눈 레이저 (썬더)', dmg: 4500, rate: 12, spread: 0, speed: 30000, range: 9000, mag: 9999, reload: 0, proj: 'laser', anti: true, airHit: true },
    w_horn: { name: '회전 드릴 뿔', dmg: 150000, rate: 0.8, range: 420, melee: true, mag: 9999, reload: 0, anti: true },
    w_mcan: { name: '썬더 캐논', dmg: 260000, splash: 380, rate: 1.6, spread: 0.003, speed: 950, range: 16000, mag: 9999, reload: 0, proj: 'jugg', anti: true, airHit: true },
    w_claw2: { name: '거대 갈퀴 손톱', dmg: 120000, rate: 0.8, range: 300, melee: true, mag: 9999, reload: 0, anti: true, claw: true },
    w_tail2: { name: '꼬리 휩쓸기', dmg: 150000, rate: 0.3, range: 700, melee: true, mag: 9999, reload: 0, anti: true },
    w_sting: { name: '에너지 독침', dmg: 30000, splash: 220, rate: 0.5, spread: 0, speed: 700, range: 9000, mag: 9999, reload: 0, proj: 'sting', anti: true, airHit: true, hold: 3 },
    w_jaw: { name: '파쇄 턱', dmg: 90000, rate: 0.8, range: 120, melee: true, mag: 9999, reload: 0, anti: true, jaw: true },
    w_claw: { name: '에너지 블레이드 집게', dmg: 40000, rate: 1.4, range: 210, melee: true, mag: 9999, reload: 0, anti: true, claw: true },
    aw_beam: { name: '외계 보행기 광선포', dmg: 700, splash: 14, rate: 0.8, spread: 0.01, speed: 1300, range: 2500, mag: 9999, reload: 0, proj: 'energy', anti: true, airHit: true },
    v_alien: { name: '외계 광선', dmg: 90, splash: 6, rate: 3, spread: 0.01, speed: 1200, range: 1500, mag: 9999, reload: 0, proj: 'energy', anti: true, airHit: true },
    stinger: { name: '휴대용 대공미사일', dmg: 500, splash: 8, rate: 0.4, spread: 0, speed: 600, range: 4000, mag: 1, reload: 3, proj: 'missile', homing: 'air', airHit: true, price: 15000, tech: 'rkt_guided' },
    javelin: { name: '재블린 대전차미사일', dmg: 1100, splash: 6, rate: 0.35, spread: 0, speed: 220, range: 2500, mag: 1, reload: 4, proj: 'missile', homing: 'ground', anti: true, price: 18000, tech: 'inf_atgm' },
    v_tbm: { name: '전술 탄도미사일', dmg: 2600, splash: 32, rate: 0.25, spread: 0, speed: 700, range: 20000, mag: 4, reload: 0, proj: 'missile', arc: true, anti: true, tech: 'rkt_ballistic' },
    v_lcm: { name: '지상발사 순항미사일', dmg: 1800, splash: 25, rate: 0.3, spread: 0, speed: 280, range: 20000, mag: 4, reload: 0, proj: 'missile', arc: true, low: true, anti: true, tech: 'rkt_cruise' },
    v_mlrs: { name: '다연장 로켓', dmg: 420, splash: 18, rate: 6, spread: 0.02, speed: 450, range: 9000, mag: 12, reload: 15, proj: 'rocket', arc: true, anti: true, auto: true },
    blade: { name: '에너지 블레이드', dmg: 420, rate: 2.2, spread: 0, speed: 0, range: 5, mag: 999, reload: 0, melee: true, anti: true, price: 30000, tech: 'fut_blade' },
    laser: { name: '레이저 소총', dmg: 34, rate: 12, spread: 0.002, speed: 20000, range: 800, mag: 60, reload: 2.5, auto: true, airHit: true, proj: 'laser', price: 25000, tech: 'fut_laser' },
    rail: { name: '휴대용 레일건', dmg: 300, rate: 0.8, spread: 0.001, speed: 4000, range: 1500, mag: 6, reload: 3, anti: true, airHit: true, price: 30000, tech: 'fut_railgun' },
    plasma: { name: '플라즈마 발사기', dmg: 550, splash: 9, rate: 0.6, spread: 0.01, speed: 260, range: 600, mag: 4, reload: 3, proj: 'plasma', anti: true, price: 40000, tech: 'fut_plasma' },
    v_rail: { name: '전자기 레일건', dmg: 950, splash: 3, rate: 0.35, spread: 0.0005, speed: 5000, range: 5000, mag: 40, reload: 0, proj: 'shell', anti: true },
    v_satcannon: { name: '푸른 에너지 캐논', dmg: 650, splash: 22, rate: 1.4, spread: 0, speed: 1600, range: 5000, mag: 9999, reload: 0, proj: 'sbeam', anti: true, airHit: true },
    v_titanbeam: { name: '타이탄 주포', dmg: 9000, splash: 70, rate: 0.25, spread: 0.001, speed: 1000, range: 7000, mag: 9999, reload: 0, proj: 'sbeam', anti: true, airHit: true },
    v_ebattery: { name: '에너지 포대', dmg: 300, splash: 8, rate: 4, spread: 0.004, speed: 1500, range: 3500, mag: 9999, reload: 0, auto: true, proj: 'energy', anti: true, airHit: true },
    v_gplasma: { name: '유도 플라즈마 포', dmg: 700, splash: 12, rate: 1, spread: 0.01, speed: 380, range: 2500, mag: 30, reload: 0, proj: 'plasma', anti: true, airHit: true, homing: 'any' },
    v_gmsl: { name: '유도 에너지 미사일', dmg: 520, splash: 10, rate: 2.5, spread: 0.02, speed: 650, range: 4000, mag: 24, reload: 4, proj: 'energy', anti: true, airHit: true, homing: 'any' },
    v_gbomb: { name: '유도 중력탄', dmg: 2600, splash: 32, rate: 1.5, spread: 0, speed: 260, range: 3000, mag: 8, reload: 6, proj: 'grav', anti: true, gravity: true, homing: 'ground' },
    m_beam: { name: '모선 에너지 캐논', dmg: 250000, splash: 380, rate: 0.04, spread: 0, speed: 0, range: 6000, mag: 1, reload: 30, charge: 4, proj: 'mbeam', anti: true },
    m_jugg: { name: '저거넛 캐논 발사기 ×2', dmg: 60000, splash: 200, rate: 0.5, spread: 0, speed: 420, range: 14000, mag: 2, reload: 30, charge: 2, proj: 'jugg', anti: true },
    m_nuke: { name: '핵 발사기 ×6', dmg: 1, splash: 1, rate: 0.6, spread: 0, speed: 700, range: 25000, mag: 6, reload: 90, proj: 'missile', arc: true, nuke: true, anti: true },
    m_msl: { name: '일반 탄두 발사기 ×10', dmg: 1800, splash: 28, rate: 4, spread: 0, speed: 520, range: 15000, mag: 10, reload: 12, proj: 'missile', arc: true, anti: true },
    v_plasma: { name: '플라즈마 포', dmg: 700, splash: 12, rate: 1, spread: 0.01, speed: 300, range: 1500, mag: 20, reload: 0, proj: 'plasma', anti: true },
    v_laser_a: { name: '항공 레이저', dmg: 60, rate: 15, spread: 0.001, speed: 20000, range: 2000, mag: 1000, reload: 0, auto: true, airHit: true, proj: 'laser' },
    v_navgun: { name: '127mm 함포', dmg: 520, splash: 10, rate: 0.6, spread: 0.002, speed: 820, range: 6000, mag: 300, reload: 0, proj: 'shell', anti: true },
    v_ciws: { name: 'CIWS 근접방어', dmg: 26, rate: 45, spread: 0.004, speed: 1100, range: 2000, mag: 1500, reload: 0, auto: true, airHit: true },
    v_ssm: { name: '함대함 미사일', dmg: 1400, splash: 15, rate: 0.5, spread: 0, speed: 300, range: 9000, mag: 8, reload: 0, proj: 'missile', homing: 'ground', anti: true, tech: 'rkt_guided' },
    v_sam: { name: '함대공 미사일', dmg: 600, splash: 15, rate: 1, spread: 0, speed: 900, range: 9000, mag: 32, reload: 0, proj: 'missile', homing: 'air', airHit: true, tech: 'rkt_guided' },
    v_torp: { name: '어뢰', dmg: 4500, splash: 12, rate: 0.3, spread: 0, speed: 38, range: 6000, mag: 12, reload: 0, proj: 'torpedo', homing: 'naval', anti: true },
    v_htorp: { name: '중어뢰', dmg: 7500, splash: 16, rate: 0.25, spread: 0, speed: 50, range: 10000, mag: 16, reload: 0, proj: 'torpedo', homing: 'naval', anti: true },
    v_asroc: { name: '대잠 로켓 (ASROC)', dmg: 0, splash: 1, rate: 0.4, spread: 0, speed: 320, range: 9000, mag: 8, reload: 0, proj: 'missile', arc: true, asroc: true, anti: true, tech: 'nav_asw' },
    v_dc: { name: '폭뢰', dmg: 2600, splash: 45, rate: 1.2, spread: 0, speed: 0, range: 300, mag: 24, reload: 0, proj: 'bomb', dc: true, anti: true },
    v_slbm: { name: 'SLBM 핵미사일', dmg: 1, splash: 1, rate: 0.2, spread: 0, speed: 800, range: 30000, mag: 4, reload: 0, proj: 'missile', arc: true, nuke: true, anti: true },
    v_sbtorp: { name: '해저 어뢰 포대', dmg: 3800, splash: 12, rate: 0.35, spread: 0, speed: 40, range: 5000, mag: 9999, reload: 0, proj: 'torpedo', homing: 'naval', anti: true },
    v_mg: { name: '기관총', dmg: 18, rate: 10, spread: 0.02, speed: 850, range: 900, mag: 200, reload: 4, auto: true, airHit: true },
    v_can_s: { name: '37mm 포', dmg: 130, splash: 4, rate: 1.2, spread: 0.004, speed: 1000, range: 1500, mag: 60, reload: 0, proj: 'shell', anti: true },
    v_can: { name: '75mm 전차포', dmg: 280, splash: 6, rate: 0.4, spread: 0.003, speed: 800, range: 2000, mag: 40, reload: 0, proj: 'shell', anti: true },
    v_can_l: { name: '120mm 활강포', dmg: 460, splash: 7, rate: 0.25, spread: 0.0015, speed: 1650, range: 3000, mag: 40, reload: 0, proj: 'shell', anti: true },
    v_can_xl: { name: '130mm 활강포', dmg: 580, splash: 8, rate: 0.25, spread: 0.001, speed: 1750, range: 3500, mag: 40, reload: 0, proj: 'shell', anti: true },
    v_rocket: { name: '로켓 포드', dmg: 170, splash: 8, rate: 6, spread: 0.02, speed: 450, range: 1500, mag: 19, reload: 0, proj: 'rocket', anti: true, auto: true, tech: 'rkt_basic' },
    v_gun: { name: '20mm 기관포', dmg: 32, rate: 18, spread: 0.006, speed: 1050, range: 1200, mag: 500, reload: 0, auto: true, airHit: true },
    v_aam: { name: '공대공 미사일', dmg: 450, splash: 12, rate: 1, spread: 0, speed: 650, range: 5000, mag: 4, reload: 0, proj: 'missile', homing: 'air', airHit: true, tech: 'rkt_guided' },
    v_agm: { name: '공대지 미사일', dmg: 600, splash: 10, rate: 1, spread: 0, speed: 380, range: 4000, mag: 4, reload: 0, proj: 'missile', homing: 'ground', anti: true, tech: 'rkt_guided' },
    v_bomb: { name: '항공 폭탄', dmg: 1000, splash: 30, rate: 2, spread: 0, speed: 0, range: 0, mag: 6, reload: 0, proj: 'bomb', anti: true },
  };
  G.PERSONAL_WEAPONS = ['pistol', 'shotgun', 'rifle', 'smg', 'ar', 'lmg', 'sniper', 'rpg', 'stinger', 'javelin', 'laser', 'rail', 'plasma', 'energy', 'gravgun', 'blade', 'jcannon'];
  G.WEAPON_RANK = { pistol: 0, shotgun: 0, rifle: 0, smg: 1, ar: 2, lmg: 3, sniper: 4, rpg: 4, laser: 3, rail: 6, plasma: 7, energy: 5, gravgun: 7, blade: 4, jcannon: 10, stinger: 3, javelin: 4 };

  // ============================== 탑승 장비 (L=전장, W=전폭/익폭, H=높이, m) ==============================
  G.VEHICLES = {
    bus: { name: '시내버스', kind: 'ground', hp: 1600, speed: 22, accel: 4, turn: 0.6, L: 12, W: 2.6, H: 3.2, weapons: [], armor: 0.1 },
    car: { name: '민간 승용차', kind: 'ground', hp: 300, speed: 45, accel: 9, turn: 1.1, L: 4.6, W: 1.9, H: 1.5, weapons: [], armor: 0 },
    jeep: { name: '군용 지프', kind: 'ground', hp: 450, speed: 35, accel: 7, turn: 1.1, L: 4.5, W: 2.0, H: 1.9, weapons: ['v_mg'], armor: 0.1, turret: true, rank: 2, units: ['u_motor'] },
    apc: { name: '장갑차', kind: 'ground', hp: 1300, speed: 25, accel: 4, turn: 0.8, L: 7, W: 3, H: 2.6, weapons: ['v_mg', 'v_can_s'], armor: 0.5, turret: true, rank: 4, units: ['u_apc', 'u_mech', 'u_ifv'] },
    ltank: { name: '경전차', kind: 'ground', hp: 1600, speed: 18, accel: 3, turn: 0.6, L: 6, W: 3, H: 2.3, weapons: ['v_can_s', 'v_mg'], armor: 0.55, turret: true, tank: true, rank: 5, units: ['u_ltank'] },
    tank: { name: '중형 전차', kind: 'ground', hp: 2400, speed: 14, accel: 2.5, turn: 0.5, L: 6.8, W: 3.2, H: 2.7, weapons: ['v_can', 'v_mg'], armor: 0.65, turret: true, tank: true, rank: 6, units: ['u_tank'] },
    mbt: { name: '주력 전차', kind: 'ground', hp: 3600, speed: 18, accel: 3.5, turn: 0.6, L: 9.8, W: 3.7, H: 2.4, weapons: ['v_can_l', 'v_mg'], armor: 0.75, turret: true, tank: true, rank: 7, units: ['u_mbt'] },
    mbt3: { name: '3세대 전차', kind: 'ground', hp: 4800, speed: 20, accel: 4, turn: 0.65, L: 10, W: 3.7, H: 2.4, weapons: ['v_can_xl', 'v_mg'], armor: 0.8, turret: true, tank: true, rank: 9, units: ['u_mbt3'] },
    railtank: { name: '레일건 전차', kind: 'ground', hp: 6000, speed: 22, accel: 4.5, turn: 0.7, L: 10.5, W: 3.8, H: 2.5, weapons: ['v_rail', 'v_mg'], armor: 0.82, turret: true, tank: true, rank: 9, units: ['u_railtank'] },
    hover: { name: '반중력 호버탱크', kind: 'ground', hover: true, gf: true, hp: 5500, speed: 42, accel: 9, turn: 1.3, L: 9, W: 4.2, H: 2.2, weapons: ['v_gplasma', 'v_gmsl', 'v_rail'], armor: 0.8, turret: true, tank: true, rank: 10, units: ['u_hover'] },
    boat: { name: '민간 보트', kind: 'ship', hp: 400, speed: 18, accel: 3, turn: 0.6, L: 7, W: 2.5, H: 2, weapons: [], armor: 0 },
    patrol: { name: '고속 경비정', kind: 'ship', hp: 3000, speed: 24, accel: 3, turn: 0.35, L: 35, W: 7, H: 8, weapons: ['v_can_s', 'v_mg', 'v_ssm', 'v_dc'], armor: 0.4, turret: true, rank: 4, units: ['u_patrol'] },
    destroyer: { name: '구축함', kind: 'ship', hp: 15000, speed: 16, accel: 0.8, turn: 0.12, L: 150, W: 18, H: 28, weapons: ['v_navgun', 'v_ssm', 'v_asroc', 'v_dc', 'v_torp', 'v_ciws'], armor: 0.65, turret: true, rank: 8, units: ['u_destroyer'], asw: true },
    aegis: { name: '이지스 구축함', kind: 'ship', hp: 20000, speed: 16, accel: 0.8, turn: 0.12, L: 165, W: 21, H: 32, weapons: ['v_navgun', 'v_sam', 'v_asroc', 'v_ssm', 'v_dc', 'v_ciws'], armor: 0.7, turret: true, rank: 11, units: ['u_aegis'], asw: true },
    sub: { name: '디젤 잠수함', kind: 'ship', sub: true, maxDepth: 300, dive: 6, quiet: 0.7, hp: 8000, speed: 12, accel: 0.6, turn: 0.15, L: 70, W: 8, H: 10, weapons: ['v_torp', 'v_ssm'], armor: 0.5, rank: 9, units: ['u_sub'] },
    ssn: { name: '공격 원자력 잠수함', kind: 'ship', sub: true, maxDepth: 650, dive: 10, quiet: 0.8, hp: 12000, speed: 18, accel: 0.9, turn: 0.16, L: 105, W: 11, H: 12, weapons: ['v_htorp', 'v_torp', 'v_ssm'], armor: 0.55, rank: 10, units: ['u_ssn'] },
    ssbn: { name: '전략 핵잠수함', kind: 'ship', sub: true, maxDepth: 500, dive: 7, quiet: 0.85, hp: 16000, speed: 13, accel: 0.6, turn: 0.1, L: 170, W: 13, H: 15, weapons: ['v_slbm', 'v_torp'], armor: 0.55, rank: 13, units: ['u_ssbn'] },
    deepsub: { name: '심해 잠수함', kind: 'ship', sub: true, maxDepth: 3600, dive: 22, quiet: 0.95, hp: 15000, speed: 16, accel: 0.8, turn: 0.2, L: 80, W: 14, H: 14, weapons: ['v_htorp', 'v_torp'], armor: 0.7, rank: 11, units: ['u_deepsub'] },
    seabase: { name: '해저 기지', kind: 'static', underwater: true, hp: 80000, L: 160, W: 160, H: 40, armor: 0.6, weapons: ['v_sbtorp'] },
    carrier: { name: '항공모함', kind: 'ship', hp: 45000, speed: 15, accel: 0.5, turn: 0.08, L: 330, W: 76, H: 45, weapons: ['v_ciws', 'v_sam'], armor: 0.7, rank: 13, units: ['u_carrier'] },
    gravfrigate: { name: '반중력 호위함', kind: 'ship', grav: true, gf: true, hp: 18000, speed: 60, accel: 6, turn: 0.45, L: 90, W: 16, H: 18, weapons: ['v_gplasma', 'v_gmsl', 'v_laser_a'], armor: 0.75, turret: true, rank: 9, units: ['u_gravfrigate'] },
    gravcruiser: { name: '반중력 순양함', kind: 'ship', grav: true, gf: true, hp: 35000, speed: 45, accel: 4, turn: 0.3, L: 180, W: 30, H: 34, weapons: ['v_gplasma', 'v_gmsl', 'v_rail', 'v_ciws'], armor: 0.8, turret: true, rank: 11, units: ['u_gravcruiser'] },
    dreadnought: { name: '반중력 드레드노트', kind: 'ship', grav: true, gf: true, hp: 90000, speed: 32, accel: 2.5, turn: 0.18, L: 380, W: 70, H: 60, weapons: ['v_jcannon', 'v_gplasma', 'v_gmsl', 'v_ciws'], armor: 0.85, turret: true, rank: 13, units: ['u_dreadnought'] },
    spacefighter: { name: '우주 전투기', kind: 'jet', vtol: true, space: true, hp: 3200, speed: 650, stall: 0, thrust: 70, pitchRate: 2.2, rollRate: 4.5, yawRate: 1, L: 20, W: 14, H: 4, armor: 0.3, rank: 11, units: ['u_spacefighter'], loadouts: { aa: ['v_laser_a', 'v_aam'], ag: ['v_laser_a', 'v_agm', 'v_plasma'], bomb: ['v_laser_a', 'v_bomb', 'v_aam'] } },
    gravtank: { name: '반중력 강습전차', kind: 'ground', hover: true, gf: true, hp: 8000, speed: 38, accel: 8, turn: 1.1, L: 11, W: 5, H: 2.8, weapons: ['v_gplasma', 'v_gmsl', 'v_rail'], armor: 0.85, turret: true, tank: true, rank: 11, units: ['u_gravtank'] },
    gravlancer: { name: '반중력 미사일 호버', kind: 'ground', hover: true, gf: true, hp: 4500, speed: 46, accel: 10, turn: 1.4, L: 9, W: 4, H: 2.6, weapons: ['v_gmsl', 'v_gplasma'], armor: 0.7, turret: true, rank: 10, units: ['u_gravlancer'] },
    gravcorvette: { name: '반중력 초계함', kind: 'ship', grav: true, gf: true, hp: 12000, speed: 75, accel: 9, turn: 0.6, L: 60, W: 12, H: 13, weapons: ['v_gplasma', 'v_gmsl', 'v_ciws'], armor: 0.7, turret: true, rank: 9, units: ['u_gravcorvette'] },
    gravdestroyer: { name: '반중력 구축함', kind: 'ship', grav: true, gf: true, hp: 26000, speed: 55, accel: 5, turn: 0.38, L: 130, W: 22, H: 26, weapons: ['v_gplasma', 'v_gmsl', 'v_rail', 'v_ciws'], armor: 0.78, turret: true, rank: 10, units: ['u_gravdestroyer'] },
    mothership: { name: '모선', kind: 'ship', grav: true, giant: true, gf: true, mother: true, space: true, hp: 8000000, speed: 140, accel: 6, turn: 0.04, L: 9000, W: 6000, H: 600, weapons: ['m_beam', 'm_jugg', 'm_nuke', 'm_msl'], armor: 0.95, turret: true, rank: 13, units: ['u_mothership'] },
    skycarrier: { name: '천공 모함', kind: 'ship', grav: true, giant: true, gf: true, hp: 400000, speed: 45, accel: 3, turn: 0.12, L: 460, W: 140, H: 70, weapons: ['v_ebattery', 'v_rail', 'v_sam', 'v_ciws'], armor: 0.88, turret: true, rank: 14, units: ['u_skycarrier'], launches: 'jet4' },
    titan: { name: '성간 타이탄 전함', kind: 'ship', grav: true, giant: true, gf: true, space: true, hp: 1200000, speed: 40, accel: 2, turn: 0.07, L: 1200, W: 260, H: 180, weapons: ['v_titanbeam', 'v_jcannon', 'v_ebattery', 'v_sam'], armor: 0.92, turret: true, rank: 15, units: ['u_titan'], launches: 'grav' },
    gravsat: { name: '반중력 위성', kind: 'sat', hp: 1e9, L: 46, W: 46, H: 12, armor: 1, weapons: ['v_satcannon'] },
    aturret: { name: '외계 방어 포탑', kind: 'static', hp: 9000, L: 14, W: 14, H: 10, armor: 0.5, weapons: ['v_aturret'] },
    acore: { name: '요새 동력 코어', kind: 'static', hp: 150000, L: 60, W: 60, H: 60, armor: 0.3, weapons: [] },
    exosuit: { name: '외골격 메카슈트', kind: 'mech', hp: 3500, speed: 13, L: 2.4, W: 1.6, H: 3.4, weapons: ['m_gun', 'm_missile'], armor: 0.5, rank: 4, units: ['u_exosuit'], jump: 14, skills: { q: 'stomp' } },
    longarm: { name: '장완 메카', kind: 'mech', hp: 16000, speed: 16, L: 9, W: 7, H: 13, weapons: ['m_sword', 'm_gun'], armor: 0.65, rank: 7, units: ['u_longarm'], jump: 16, crush: true, skills: { q: 'spin', f: 'stomp' } },
    strider: { name: '장각 메카', kind: 'mech', hp: 13000, speed: 30, L: 8, W: 6, H: 20, weapons: ['m_laser', 'm_ecannon'], armor: 0.6, rank: 7, units: ['u_strider'], jump: 22, crush: true, skills: { q: 'stomp', f: 'eyelaser' } },
    warmech: { name: '중장 전투 메카', kind: 'mech', hp: 28000, speed: 14, L: 12, W: 10, H: 17, weapons: ['m_ecannon', 'm_missile', 'm_gun'], armor: 0.75, rank: 9, units: ['u_warmech'], jump: 12, crush: true, skills: { q: 'barrage', f: 'stomp' } },
    gravmech: { name: '반중력 메카', kind: 'mech', hover: true, gf: true, hp: 30000, speed: 40, L: 11, W: 9, H: 15, weapons: ['m_laser', 'm_ecannon', 'm_missile'], armor: 0.75, rank: 10, units: ['u_gravmech'], crush: true, skills: { q: 'spin', f: 'eyelaser' } },
    juggmech: { name: '저거넛 메카', kind: 'mech', hover: true, gf: true, jugg: true, hp: 160000, speed: 85, L: 16, W: 16, H: 22, weapons: ['m_jcannon', 'm_punch', 'm_laser'], armor: 0.9, rank: 12, units: ['u_juggmech'], crush: true, ram: true, shield: 'jugg', skills: { q: 'spin', f: 'eyelaser', c: 'charge' } },
    dsaurer: { name: '데스사우러', kind: 'mech', war: true, ancient: true, hp: 20000000, speed: 50, L: 1300, W: 480, H: 900, weapons: ['w_eye2', 'w_claw2', 'w_tail2'], armor: 0.98, rank: 15, units: ['u_dsaurer'], crush: true, ram: true, shield: 'jugg', jump: 0, skills: { q: 'cpc', f: 'darktail', c: 'doom' }, headF: [0.33, 0.9], coreF: [0.13, 0.52, 0.09] },
    mthunder: { name: '매드썬더', kind: 'mech', war: true, ancient: true, mad: true, hp: 26000000, speed: 60, L: 1100, W: 640, H: 560, weapons: ['w_eye3', 'w_horn', 'w_mcan'], armor: 0.99, rank: 15, units: ['u_mthunder'], crush: true, ram: true, shield: 'jugg', jump: 0, skills: { q: 'rpm', f: 'rush', c: 'bolt' }, headF: [0.36, 0.5], coreF: [-0.26, 0.8, 0.13] },
    dsgun: { name: '데스사우러 포좌', kind: 'static', fixed: true, hp: 200000, L: 30, W: 30, H: 20, weapons: ['m_ecannon', 'm_laser'], armor: 0.9 },
    dstinger: { name: '데스스팅거', kind: 'mech', war: true, hp: 3000000, speed: 70, L: 300, W: 230, H: 95, weapons: ['w_sting', 'w_jaw', 'w_claw'], armor: 0.97, rank: 14, units: ['u_dstinger'], crush: true, ram: true, shield: 'jugg', jump: 0, skills: { q: 'jaw', f: 'claw', c: 'tailsweep' } },
    dsreactor: { name: '데스스팅거 동력로', kind: 'static', hp: 250000, L: 70, W: 70, H: 120, armor: 0, weapons: [] },
    dspod_t: { name: '스팅거 마디 · 전투탱크', kind: 'ground', pod: 't', hp: 150000, speed: 30, accel: 6, turn: 0.8, L: 26, W: 20, H: 16, weapons: ['m_ecannon', 'm_gun'], armor: 0.9, turret: true, tank: true, rank: 6 },
    dspod_h: { name: '스팅거 마디 · 강습 비행정', kind: 'heli', pod: 'h', hp: 120000, speed: 95, accel: 16, L: 26, W: 20, H: 14, weapons: ['m_laser', 'm_missile'], armor: 0.85, rank: 6 },
    dspod_j: { name: '스팅거 마디 · 제트기', kind: 'jet', pod: 'j', vtol: true, hp: 100000, speed: 480, stall: 0, thrust: 65, pitchRate: 2.4, rollRate: 4.5, yawRate: 1.3, L: 26, W: 30, H: 10, weapons: ['m_laser', 'm_missile'], armor: 0.8, rank: 6 },
    dspod_s: { name: '스팅거 마디 · 함선', kind: 'ship', pod: 's', hp: 150000, speed: 32, accel: 3, turn: 0.3, L: 30, W: 18, H: 14, weapons: ['m_ecannon', 'm_missile'], armor: 0.85, turret: true, rank: 6 },
    awalker: { name: '외계 전쟁 보행기', kind: 'mech', alien: true, hp: 60000, speed: 24, L: 30, W: 24, H: 36, weapons: ['aw_beam', 'v_alien'], armor: 0.8, crush: true, jump: 0, skills: { q: 'stomp' } },
    mscore: { name: '마더쉽 코어', kind: 'static', hp: 1e9, L: 260, W: 260, H: 320, armor: 0, weapons: [] },
    amheart: { name: '마더쉽 심장부', kind: 'static', hp: 6000000, L: 600, W: 600, H: 240, armor: 0, weapons: ['a_beam', 'a_beam'] },
    amnode: { name: '마더쉽 방어막 노드', kind: 'static', hp: 400000, L: 120, W: 120, H: 160, armor: 0.2, weapons: ['v_aturret'] },
    apylon: { name: '외계 에너지 파일론', kind: 'static', hp: 25000, L: 16, W: 16, H: 44, armor: 0.5, weapons: [] },
    bturret: { name: '기지 포탑', kind: 'static', hp: 6000, L: 8, W: 8, H: 7, armor: 0.6, weapons: ['bt_mg'] },
    bcore: { name: '기지 본관', kind: 'static', hp: 40000, L: 40, W: 40, H: 20, armor: 0.6, weapons: [] },
    aship: { name: '침략군 반중력 전함', kind: 'ship', grav: true, alien: true, hp: 40000, speed: 50, accel: 5, turn: 0.35, L: 140, W: 50, H: 30, weapons: ['a_beam', 'v_alien', 'v_alien'], armor: 0.8, turret: true },
    ufo: { name: '외계 전투정', kind: 'jet', vtol: true, alien: true, hp: 3000, speed: 300, stall: 0, thrust: 60, pitchRate: 3, rollRate: 5, yawRate: 2, L: 22, W: 22, H: 6, armor: 0.4, weapons: ['v_alien'] },
    mlrs: { name: '다연장 로켓 발사차량', kind: 'ground', hp: 1400, speed: 22, accel: 4, turn: 0.7, L: 9, W: 3, H: 3.2, weapons: ['v_mlrs', 'v_mg'], armor: 0.35, turret: true, rank: 6, units: ['u_mlrs'] },
    tel: { name: '이동식 미사일 발사차량', kind: 'ground', hp: 1600, speed: 20, accel: 3.5, turn: 0.6, L: 14, W: 3.4, H: 3.6, weapons: ['v_tbm', 'v_lcm'], armor: 0.3, turret: true, rank: 7, units: ['u_bm', 'u_cm'] },
    heli: { name: '수송 헬기', kind: 'heli', hp: 1000, speed: 70, accel: 10, L: 15, W: 2.5, H: 4, weapons: ['v_mg'], armor: 0.1, rank: 8, units: ['u_heli'] },
    aheli: { name: '공격 헬기', kind: 'heli', hp: 1600, speed: 80, accel: 12, L: 17, W: 2, H: 3.8, weapons: ['v_gun', 'v_rocket', 'v_agm'], armor: 0.2, rank: 10, units: ['u_aheli'] },
    prop: { name: '프로펠러 전투기', kind: 'jet', hp: 700, speed: 170, stall: 50, thrust: 14, pitchRate: 1.6, rollRate: 2.8, yawRate: 0.5, L: 9.5, W: 11, H: 3, armor: 0, rank: 8, units: ['u_prop'], loadouts: { aa: ['v_gun'], ag: ['v_gun', 'v_rocket'], bomb: ['v_gun', 'v_bomb'] } },
    jet: { name: '제트 전투기', kind: 'jet', hp: 1000, speed: 260, stall: 70, thrust: 25, pitchRate: 1.4, rollRate: 3.5, yawRate: 0.5, L: 14, W: 9, H: 4, armor: 0, rank: 9, units: ['u_jet1'], loadouts: { aa: ['v_gun', 'v_aam'], ag: ['v_gun', 'v_rocket', 'v_agm'], bomb: ['v_gun', 'v_bomb'] } },
    jet4: { name: '4세대 전투기', kind: 'jet', hp: 1400, speed: 320, stall: 65, thrust: 35, pitchRate: 1.9, rollRate: 4.5, yawRate: 0.6, L: 15, W: 10, H: 4.5, armor: 0.1, rank: 10, units: ['u_jet4'], loadouts: { aa: ['v_gun', 'v_aam'], ag: ['v_gun', 'v_agm', 'v_rocket'], bomb: ['v_gun', 'v_bomb', 'v_aam'] } },
    stealth: { name: '스텔스 전투기', kind: 'jet', hp: 1600, speed: 340, stall: 70, thrust: 38, pitchRate: 1.9, rollRate: 4.5, yawRate: 0.6, L: 19, W: 13, H: 4.5, armor: 0.15, stealth: true, rank: 12, units: ['u_stealth'], loadouts: { aa: ['v_gun', 'v_aam'], ag: ['v_gun', 'v_agm'], bomb: ['v_gun', 'v_bomb', 'v_aam'] } },
    grav: { name: '반중력 전투기', kind: 'jet', vtol: true, gf: true, hp: 2600, speed: 420, stall: 0, thrust: 45, pitchRate: 2.4, rollRate: 5, yawRate: 1.2, L: 16, W: 11, H: 3.5, armor: 0.3, stealth: true, rank: 12, units: ['u_grav'], loadouts: { aa: ['v_laser_a', 'v_gmsl', 'v_aam'], ag: ['v_laser_a', 'v_gmsl', 'v_gplasma'], bomb: ['v_laser_a', 'v_gbomb', 'v_gmsl'] } },
    gravint: { name: '반중력 요격기', kind: 'jet', vtol: true, gf: true, hp: 2400, speed: 520, stall: 0, thrust: 60, pitchRate: 2.8, rollRate: 5.5, yawRate: 1.4, L: 15, W: 9, H: 3, armor: 0.3, stealth: true, rank: 12, units: ['u_gravint'], loadouts: { aa: ['v_laser_a', 'v_gmsl', 'v_aam'], ag: ['v_laser_a', 'v_gmsl', 'v_gplasma'] } },
    gravbomber: { name: '반중력 폭격기', kind: 'jet', vtol: true, gf: true, hp: 6000, speed: 340, stall: 0, thrust: 30, pitchRate: 1.4, rollRate: 2.5, yawRate: 0.8, L: 30, W: 40, H: 6, armor: 0.45, stealth: true, rank: 13, units: ['u_gravbomber'], loadouts: { bomb: ['v_laser_a', 'v_gbomb', 'v_gmsl'] } },
    bomber: { name: '전략 폭격기', kind: 'jet', hp: 3000, speed: 200, stall: 60, thrust: 12, pitchRate: 0.6, rollRate: 1.0, yawRate: 0.3, L: 30, W: 40, H: 8, armor: 0.1, rank: 11, units: ['u_bomber'], loadouts: { bomb: ['v_bomb', 'v_mg'] } },
  };
  G.BASE_TYPES = {
    fort: { name: '요새', icon: '🏰', tech: 'bas_fort', cost: 40000, turrets: 8, R: 120 },
    lab: { name: '연구소', icon: '🔬', tech: 'bas_lab', cost: 30000, turrets: 2, R: 60 },
    bank: { name: '금융 센터', icon: '🏦', tech: 'bas_bank', cost: 30000, turrets: 2, R: 50 },
    factory: { name: '군수 공장', icon: '🏭', tech: 'bas_factory', cost: 30000, turrets: 2, R: 70 },
    naval: { name: '해양 기지', icon: '⚓', tech: 'bas_naval', cost: 50000, turrets: 4, R: 110, water: true },
    fleet: { name: '함대 기지', icon: '🛸', tech: 'bas_fleet', cost: 80000, turrets: 6, R: 260 },
  };
  G.MIL_VEHICLES = Object.keys(G.VEHICLES).filter((k) => G.VEHICLES[k].units);
  G.FORTRESS = { z: 15000, r: 520, deck: 30 };
  // 외계 마더쉽 (마더쉽 인베이드): 우주(고도 24km)에 떠 있는, 세계 절반 크기의 거대 선체. 내부 바닥 z, 내부 높이 H, 기둥 격자 cell
  G.AMS = { z: 24000, H: 1600, cell: 2000 };
  // 워 메카: 조종석(머리) · 약점 코어(등) 위치
  // 데스스팅거 꼬리: 클라이언트 모델과 같은 관절 계산 → 마디 중심 6개 + 고정 마디 + 독침 끝 (월드 좌표)
  // 데스스팅거 내부 (등 코어로 진입하는 동력로 구역): 고도 60km 별도 공간, 스팅거마다 칸 하나
  G.DSI = { w: 2400, d: 1600, H: 420, z: 60000, cell: 200 };
  G.DSI2 = { w: 6000, d: 3000, H: 900, z: 70000, cell: 350 };
  G.dsiDim = (slot) => (slot >= 100 ? G.DSI2 : G.DSI);
  G.dsiRect0 = (slot) => { const cx = 2600 + (slot % 8) * 3200, cy = 2600 + Math.floor(slot / 8) * 2600, D = G.DSI; return { cx, cy, x0: cx - D.w / 2, x1: cx + D.w / 2, y0: cy - D.d / 2, y1: cy + D.d / 2, z: D.z, gate: { x: cx - D.w / 2 + 140, y: cy }, reactor: { x: cx + D.w / 2 - 260, y: cy } }; };
  // 데스사우러 내부 (슬롯 100~): 훨씬 큰 공간, 고도 70km
  G.dsiRect = (slot) => {
    if (slot < 100) return Object.assign(G.dsiRect0(slot), { z: G.DSI.z, H: G.DSI.H });
    const k = slot - 100, D = G.DSI2, cx = 4000 + (k % 6) * 7400, cy = 4000 + Math.floor(k / 6) * 4200;
    return { cx, cy, x0: cx - D.w / 2, x1: cx + D.w / 2, y0: cy - D.d / 2, y1: cy + D.d / 2, z: D.z, H: D.H, gate: { x: cx - D.w / 2 + 200, y: cy }, reactor: { x: cx + D.w / 2 - 450, y: cy } };
  };
  G.dsiSlotAt = (x, y, z) => {
    if (z !== undefined && z > 66000) { const i = Math.floor((x - 300) / 7400), j = Math.floor((y - 1900) / 4200); if (i < 0 || i > 5 || j < 0 || j > 7) return -1; const s = 100 + j * 6 + i, R = G.dsiRect(s); return x > R.x0 && x < R.x1 && y > R.y0 && y < R.y1 ? s : -1; }
    const i = Math.floor((x - 1000) / 3200), j = Math.floor((y - 1300) / 2600); if (i < 0 || i > 7 || j < 0 || j > 7) return -1; const s = j * 8 + i, R = G.dsiRect(s); return x > R.x0 && x < R.x1 && y > R.y0 && y < R.y1 ? s : -1;
  };
  G.dsiPillar = (slot, x, y) => { const big = slot >= 100, R = G.dsiRect(slot), c = G.dsiDim(slot).cell, i = Math.floor((x - R.x0) / c), j = Math.floor((y - R.y0) / c), px = R.x0 + (i + 0.5) * c, py = R.y0 + (j + 0.5) * c; if (px - R.x0 < (big ? 400 : 220) || R.x1 - px < (big ? 900 : 420) || Math.abs(py - R.cy) < (big ? 150 : 60)) return null; return { x: px, y: py, r: big ? 40 : 18 }; };
  // 매드썬더 내부: 고대 최강국의 지하 기지 — 미로 (슬롯마다 고정 시드) · 동력 코어는 입구에서 가장 깊은 방
  G.MADM = { cell: 375, T: 28 };
  G._madMz = {};
  G.madMaze = function (slot) {
    if (G._madMz[slot]) return G._madMz[slot];
    const R = G.dsiRect(slot), c = G.MADM.cell, nx = Math.round((R.x1 - R.x0) / c), ny = Math.round((R.y1 - R.y0) / c);
    let sd = 9301 + slot * 7919; const rnd = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
    const E = [], S0 = [], seen = [];
    for (let i = 0; i < nx; i++) { E.push(new Array(ny).fill(true)); S0.push(new Array(ny).fill(true)); seen.push(new Array(ny).fill(false)); }
    const g0 = [0, Math.floor(ny / 2)], st = [g0]; seen[g0[0]][g0[1]] = true;
    while (st.length) {
      const [i, j] = st[st.length - 1], nb = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([di, dj]) => [i + di, j + dj, di, dj]).filter(([a, b]) => a >= 0 && b >= 0 && a < nx && b < ny && !seen[a][b]);
      if (!nb.length) { st.pop(); continue; }
      const [a, b, di, dj] = nb[Math.floor(rnd() * nb.length)];
      if (di === 1) E[i][j] = false; else if (di === -1) E[a][b] = false; else if (dj === 1) S0[i][j] = false; else S0[a][b] = false;
      seen[a][b] = true; st.push([a, b]);
    }
    // 고리 통로를 조금 열어 길을 여러 갈래로 (그래도 막다른 길이 많음)
    for (let k = 0; k < nx * ny * 0.12; k++) { const i = Math.floor(rnd() * (nx - 1)), j = Math.floor(rnd() * ny); if (rnd() < 0.5) E[i][j] = false; else if (j < ny - 1) S0[i][j] = false; }
    // 입구 방(서쪽 3칸)은 넓게
    for (let i = 0; i < 2; i++) for (let j = g0[1] - 1; j <= g0[1] + 1; j++) { E[i][j] = false; if (j < g0[1] + 1) S0[i][j] = false; }
    // 가장 깊은 방 (BFS 최장 거리, 동쪽 절반)
    const dist = []; for (let i = 0; i < nx; i++) dist.push(new Array(ny).fill(-1));
    const q = [g0]; dist[g0[0]][g0[1]] = 0; let far = g0;
    while (q.length) { const [i, j] = q.shift(); const go = (a, b, open) => { if (open && a >= 0 && b >= 0 && a < nx && b < ny && dist[a][b] < 0) { dist[a][b] = dist[i][j] + 1; q.push([a, b]); } }; go(i + 1, j, i < nx - 1 && !E[i][j]); go(i - 1, j, i > 0 && !E[i - 1][j]); go(i, j + 1, j < ny - 1 && !S0[i][j]); go(i, j - 1, j > 0 && !S0[i][j - 1]); }
    for (let i = Math.floor(nx / 2); i < nx; i++) for (let j = 0; j < ny; j++) if (dist[i][j] > dist[far[0]][far[1]]) far = [i, j];
    const cc = (i, j) => ({ x: R.x0 + (i + 0.5) * c, y: R.y0 + (j + 0.5) * c });
    const M = { nx, ny, c, E, S: S0, dist, far, maxD: dist[far[0]][far[1]], reactor: cc(far[0], far[1]), cc, gate: g0 };
    G._madMz[slot] = M; return M;
  };
  // 미로 벽 충돌 (점 + 반지름)
  G.madSolid = function (slot, x, y, r) {
    const M = G.madMaze(slot), R = G.dsiRect(slot), c = M.c, i = Math.floor((x - R.x0) / c), j = Math.floor((y - R.y0) / c), h = G.MADM.T / 2 + (r || 0);
    if (i < 0 || j < 0 || i >= M.nx || j >= M.ny) return false;
    const lx = x - R.x0 - i * c, ly = y - R.y0 - j * c;
    if (lx > c - h && i < M.nx - 1 && M.E[i][j]) return true;
    if (lx < h && i > 0 && M.E[i - 1][j]) return true;
    if (ly > c - h && j < M.ny - 1 && M.S[i][j]) return true;
    if (ly < h && j > 0 && M.S[i][j - 1]) return true;
    // 모서리 기둥
    if ((lx < h || lx > c - h) && (ly < h || ly > c - h) && i > 0 && j > 0 && i < M.nx - 1 && j < M.ny - 1) return true;
    return false;
  };
  G.POD_MODES = ['t', 'h', 'j', 's'];
  G.POD_NAMES = { t: '전투탱크', h: '강습 비행정', j: '제트기', s: '함선' };
  G.stingerTail = function (v, d) {
    const L = d.L, H = d.H, rot = (x, y, a) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
    let o = [-L * 0.26, H * 0.6], a = 0;
    const pts = [];
    for (let i = 0; i < 7; i++) { a -= i === 0 ? 0.9 : 0.42; const c = rot(-L * 0.04, 0, a); pts.push([o[0] + c[0], o[1] + c[1]]); const n = rot(-L * 0.075, 0, a); o = [o[0] + n[0], o[1] + n[1]]; }
    const so = rot(-L * 0.005, 0, a); o = [o[0] + so[0], o[1] + so[1]]; a -= 0.5; const t = rot(-L * 0.19, 0, a); pts.push([o[0] + t[0], o[1] + t[1]]);
    const cy = Math.cos(v.yaw), sy = Math.sin(v.yaw);
    return pts.map(([fx, fz]) => ({ x: v.x + cy * fx, y: v.y + sy * fx, z: v.z + fz }));
  };
  G.warHead = (v, d) => (d.headF ? { x: v.x + Math.cos(v.yaw) * d.L * d.headF[0], y: v.y + Math.sin(v.yaw) * d.L * d.headF[0], z: v.z + d.H * d.headF[1] } : { x: v.x + Math.cos(v.yaw) * d.L * 0.45, y: v.y + Math.sin(v.yaw) * d.L * 0.45 });
  G.warCore = (v, d) => (d.coreF ? { x: v.x + Math.cos(v.yaw) * d.L * d.coreF[0], y: v.y + Math.sin(v.yaw) * d.L * d.coreF[0], z: v.z + d.H * d.coreF[1], r: d.H * d.coreF[2] } : { x: v.x - Math.cos(v.yaw) * d.L * 0.05, y: v.y - Math.sin(v.yaw) * d.L * 0.05, z: v.z + d.H * 1.05, r: d.H * 0.6 });
  // 데스사우러 부위 (월드 좌표): 입(하전입자포), 등 하전입자팬, 꼬리, 포좌 6곳 (꼬리 3 · 코어 주변 3)
  G.saurerPt = function (v, d, part) {
    const P0 = { mouth: [0.42, 0.86, 0], fan: [-0.06, 0.78, 0], tail: [-0.45, 0.32, 0], eyeL: [0.37, 0.93, -0.04], eyeR: [0.37, 0.93, 0.04] }[part];
    const c = Math.cos(v.yaw), s0 = Math.sin(v.yaw), fx = d.L * P0[0], fy = d.W * P0[2];
    return { x: v.x + c * fx - s0 * fy, y: v.y + s0 * fx + c * fy, z: v.z + d.H * P0[1] };
  };
  G.ANC_SKILLS = [['hand', '1', '다크 핸드', '🖐'], ['grab', '2', '다크 그랩', '✊'], ['rain', '3', '다크 레인', '🌧'], ['eater', '4', '다크 이터', '🕳'], ['bind', '5', '다크 바인드', '⛓'], ['step', '6', '다크 스텝', '👣'], ['dome', '7', '다크 돔', '🛡'], ['disarm', '8', '다크 디스암', '🚫'], ['quake', '9', '지진 발구르기', '💥'], ['roar', '0', '포효', '📢'], ['missiles', '-', '등 미사일', '🚀'], ['ring', '=', '멸망의 고리', '⭕']];
  // 매드썬더 부위: 눈 · 드릴 뿔 끝 · 등 캐논 포구
  G.madPt = function (v, d, part) {
    const P0 = { eyeL: [0.44, 0.52, -0.11], eyeR: [0.44, 0.52, 0.11], hornL: [0.9, 0.36, -0.15], hornR: [0.9, 0.36, 0.15], horn: [0.88, 0.36, 0], head: [0.42, 0.45, 0], canL: [0.12, 1.32, -0.1], canR: [0.12, 1.32, 0.1], hatch: [-0.4, 0.4, 0] }[part];
    const c = Math.cos(v.yaw), s0 = Math.sin(v.yaw), fx = d.L * P0[0], fy = d.W * P0[2];
    return { x: v.x + c * fx - s0 * fy, y: v.y + s0 * fx + c * fy, z: v.z + d.H * P0[1] };
  };
  G.MAD_SKILLS = [['dhorn', '1', '다크 혼', '🦏'], ['step', '2', '다크 스텝', '👣'], ['salvo', '3', '캐논 일제사격', '💣'], ['field', '4', '썬더 필드', '⚡'], ['revolve', '5', '리볼빙 실드', '🛡'], ['fort', '6', '이동 요새', '🏰'], ['deploy', '7', '부대 출격', '🪖'], ['quake', '8', '지진 돌격', '💥'], ['dome', '9', '다크 돔', '🌑'], ['roar', '0', '썬더 로어', '📢'], ['upper', '-', '드릴 어퍼', '🌀'], ['drush', '=', '다크 러쉬', '🌪']];
  G.madSeats = [[-0.08, 1.0, 0.3], [-0.08, 1.0, -0.3], [-0.3, 0.86, 0.3], [-0.3, 0.86, -0.3], [0.12, 0.92, 0.36], [0.12, 0.92, -0.36]];
  G.ancSeats = (d) => (d.mad ? G.madSeats : G.saurerSeats);
  G.saurerSeats = [[-0.25, 0.42, 0.12], [-0.33, 0.36, -0.12], [-0.42, 0.3, 0.1], [0.2, 0.58, 0.22], [0.2, 0.58, -0.22], [0.06, 0.66, 0]];
  G.amsRect = function () { const Wd = G.World; return { x0: Wd.PW * 0.15, x1: Wd.PW * 0.85, y0: Wd.PH * 0.15, y1: Wd.PH * 0.85 }; };
  G.amsKeys = function () { const R = G.amsRect(), my = (R.y0 + R.y1) / 2; return { gate: { x: R.x0 + 900, y: my }, core: { x: R.x1 - 3200, y: my }, R }; };
  G.amsHash = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); };
  G.amsPillarAt = function (i, j) {
    const R = G.amsRect(), c = G.AMS.cell, cx = R.x0 + (i + 0.5) * c, cy = R.y0 + (j + 0.5) * c, K = G.amsKeys();
    if (cx < R.x0 || cy < R.y0 || cx > R.x1 || cy > R.y1) return null;
    if (Math.abs(cy - K.core.y) < c * 0.9 || Math.hypot(cx - K.core.x, cy - K.core.y) < 2600 || Math.hypot(cx - K.gate.x, cy - K.gate.y) < 1500) return null; // 중앙 회랑 · 코어 실 · 격납고
    const h = G.amsHash(i, j);
    if (h < 0.3) return null;
    return { x: cx + (G.amsHash(j, i) - 0.5) * c * 0.35, y: cy + (G.amsHash(i + 7, j + 3) - 0.5) * c * 0.35, r: 70 + h * 70, h };
  };
  G.amsPillar = function (x, y) { const R = G.amsRect(), c = G.AMS.cell; return G.amsPillarAt(Math.floor((x - R.x0) / c), Math.floor((y - R.y0) / c)); };
  G.amsPortals = function () { const K = G.amsKeys(); return [0, 1, 2, 3].map((k) => ({ x: K.core.x + Math.cos(k * 1.5708 + 0.785) * 900, y: K.core.y + Math.sin(k * 1.5708 + 0.785) * 900 })); };
  G.ALIEN = { name: '케르바 성간 제국', hp: 600000, desc: '오리온 팔 너머에서 온 외계 제국. 궤도 함대로 지구를 노린다.' };
  G.AIRCRAFT = Object.keys(G.VEHICLES).filter((k) => G.VEHICLES[k].kind === 'jet' && G.VEHICLES[k].units);
  G.SHIPS = Object.keys(G.VEHICLES).filter((k) => G.VEHICLES[k].kind === 'ship');
  G.LOADOUT_NAMES = { aa: '공대공 (제공)', ag: '공대지 (지상 공격)', bomb: '폭장 (폭격)' };
  // 국가 기술에 따라 실제 장착 가능한 무장
  // 국가 기술 시대: 0 근대 · 1 현대 · 2 첨단 · 3 미래
  G.era = (n) => { if (!n || !n.techs) return 0; const k = Object.keys(n.techs).length, fut = Object.keys(n.techs).filter((t) => t.startsWith('fut_')).length; return fut >= 3 ? 3 : k >= 70 ? 2 : k >= 32 ? 1 : 0; };
  G.ERA_NAMES = ['근대', '현대', '첨단', '미래'];
  G.loadoutFor = function (vt, lo, n) {
    const d = G.VEHICLES[vt];
    const list = d.loadouts ? d.loadouts[lo] || d.loadouts[Object.keys(d.loadouts)[0]] : d.weapons;
    const r = list.filter((w) => !G.WEAPONS[w].tech || !n || n.techs[G.WEAPONS[w].tech]);
    return r.length || !list.length ? r : list.slice(0, 1);
  };

  // ============================== 편대 · 작전 · 지휘 ==============================
  // 오프셋: [전방(+)/후방(-) m, 우측(+)/좌측(-) m, 고도차 m]
  const mkOff = (fn) => { const a = []; for (let i = 0; i < 24; i++) a.push(fn(i)); return a; };
  G.FORMATIONS = {
    vic: { name: 'V자 대형', desc: '선두기 뒤로 양쪽 사선 배치. 전통적 기본 대형.', off: mkOff((i) => (i === 0 ? [0, 0, 0] : [-45 * Math.ceil(i / 2), (i % 2 ? -1 : 1) * 45 * Math.ceil(i / 2), 0])) },
    finger4: { name: '핑거 포 (4기 편대)', desc: '2기 분대 둘로 구성. 상호 엄호에 유리한 현대 전투 대형.', off: mkOff((i) => { const g = Math.floor(i / 4), k = i % 4; const base = [[0, 0], [-30, -45], [-25, 50], [-55, 95]][k]; return [base[0] - g * 160, base[1] + (g % 2 ? 1 : -1) * Math.ceil(g / 2) * 260, (g % 2) * 60]; }) },
    echelon: { name: '에셜론 (사선)', desc: '한쪽 사선으로 늘어선 대형. 지상 공격 진입에 적합.', off: mkOff((i) => [-40 * i, 45 * i, 0]) },
    trail: { name: '종대 (트레일)', desc: '일렬로 뒤따름. 좁은 회랑 비행·순차 공격.', off: mkOff((i) => [-80 * i, 0, 10 * i]) },
    abreast: { name: '횡대 (라인 어브레스트)', desc: '나란히 비행. 넓은 탐색 범위, 후방 경계에 유리.', off: mkOff((i) => [0, (i % 2 ? -1 : 1) * 70 * Math.ceil(i / 2), 0]) },
    diamond: { name: '다이아몬드', desc: '선두-좌우-후미. 밀집 방어 대형.', off: mkOff((i) => { const g = Math.floor(i / 4), k = i % 4; const b = [[0, 0], [-40, -40], [-40, 40], [-80, 0]][k]; return [b[0] - g * 150, b[1], g * 40]; }) },
    box: { name: '전투 상자 (폭격)', desc: '고도를 층층이 쌓은 폭격기 방어 대형.', off: mkOff((i) => [-(i % 3) * 70, ((i % 3) - 1) * 70, Math.floor(i / 3) * 50 - (i % 3) * 20]) },
  };
  G.MISSIONS = {
    cap: { name: '제공 초계 (CAP)', alt: 900, lo: 'aa', desc: '목표 상공을 선회하며 적 항공기를 요격. 해당 전선의 제공권 대폭 상승.' },
    cas: { name: '근접 항공 지원 (CAS)', alt: 350, lo: 'ag', desc: '전선 상공에서 적 지상군 공격. 해당 전선의 공격력 상승.' },
    strike: { name: '전략 폭격', alt: 1500, lo: 'bomb', desc: '적 도시에 폭탄 투하. 통제력·인프라·인구 피해. 대공 위험 큼.' },
    intercept: { name: '요격', alt: 1100, lo: 'aa', desc: '자국 영공의 적 편대를 추적해 격추.' },
  };
  G.POSTS = {
    defense: { name: '국방장관', air: true, army: true },
    army: { name: '육군참모총장', army: true },
    air: { name: '공군참모총장', air: true },
  };
  // 계급별 지휘 가능 항공기 수 (보직자/원수는 24)
  G.airCommandLimit = (rank) => (rank >= 15 ? 12 : rank >= 13 ? 8 : rank >= 12 ? 6 : rank >= 11 ? 4 : rank >= 10 ? 2 : 0);

  // ============================== 계급 ==============================
  const R = [
    ['이병', 0, 0], ['일병', 60, 0], ['상병', 180, 0], ['병장', 350, 0],
    ['하사', 600, 1], ['중사', 950, 2], ['상사', 1400, 2],
    ['소위', 2000, 3], ['중위', 2800, 3], ['대위', 3800, 4],
    ['소령', 5200, 5], ['중령', 7000, 5], ['대령', 9500, 6],
    ['준장', 13000, 6], ['소장', 17500, 7], ['중장', 23000, 7], ['대장', 31000, 8], ['원수', 45000, 8],
  ];
  G.RANKS = R.map((r, i) => ({ name: r[0], merit: r[1], squad: r[2], salary: Math.round(40 * Math.pow(1.33, i)) }));
  G.LEADER_TITLE = { democracy: '대통령', constmon: '총리', absmon: '국왕', junta: '군사평의회 의장', communist: '당 총서기', fascist: '총통', theocracy: '대주교' };

  // ============================== 정부 형태 ==============================
  G.GOVS = {
    democracy: { name: '민주공화제', stab: 58, gdp: 1.1, res: 1.15, ind: 1.0, pow: 0.95, man: 0.9, maxTax: 0.35, succession: 'election', coup: 0.4, desc: '선거로 지도자 선출. 경제·연구 우수, 전쟁 피로도에 민감. 180일마다 선거.' },
    constmon: { name: '입헌군주제', stab: 62, gdp: 1.05, res: 1.05, ind: 1.0, pow: 1.0, man: 1.0, maxTax: 0.33, succession: 'election', coup: 0.5, desc: '군주는 상징, 의회가 총리를 선출. 높은 안정도.' },
    absmon: { name: '절대군주제', stab: 50, gdp: 0.95, res: 0.9, ind: 1.0, pow: 1.05, man: 1.1, maxTax: 0.3, succession: 'hereditary', coup: 0.8, desc: '세습 군주. 낮은 조세 한계. 쿠데타·혁명으로만 정권 교체.' },
    junta: { name: '군사정권', stab: 42, gdp: 0.95, res: 0.9, ind: 1.1, pow: 1.15, man: 1.2, maxTax: 0.35, succession: 'coup', coup: 1.4, desc: '장성들이 통치. 전투력 우수. 쿠데타가 빈번.' },
    communist: { name: '공산당 일당제', stab: 52, gdp: 0.9, res: 1.0, ind: 1.25, pow: 1.05, man: 1.15, maxTax: 0.45, succession: 'party', coup: 0.7, desc: '계획경제. 공업력 최강. 당 지명으로 지도자 승계.' },
    fascist: { name: '전체주의', stab: 48, gdp: 0.95, res: 0.95, ind: 1.15, pow: 1.2, man: 1.3, maxTax: 0.4, succession: 'coup', coup: 1.0, desc: '총동원 체제. 최고의 전투력과 병력.' },
    theocracy: { name: '신정 국가', stab: 60, gdp: 0.9, res: 0.8, ind: 0.95, pow: 1.05, man: 1.1, maxTax: 0.3, succession: 'hereditary', coup: 0.6, desc: '종교 지도자가 통치. 안정적이지만 연구가 느림.' },
  };
  G.CONSCRIPT = {
    volunteer: { name: '모병제', rate: 0.012, stab: 0, gdp: 0 },
    limited: { name: '징병제', rate: 0.028, stab: 3, gdp: -0.02 },
    extensive: { name: '광범위 징병', rate: 0.055, stab: 8, gdp: -0.06 },
    total: { name: '국가 총동원령', rate: 0.1, stab: 18, gdp: -0.15 },
  };
  G.STANCES = {
    pacifist: { name: '평화주의', off: 0.15, def: 1.0, war: 0 },
    defensive: { name: '방어적', off: 0.35, def: 1.25, war: 0 },
    opportunist: { name: '기회주의', off: 0.8, def: 1.0, war: 0.004 },
    aggressive: { name: '호전적', off: 1.1, def: 0.9, war: 0.012 },
  };
  G.FOCUS = {
    balanced: { name: '균형', w: {} },
    military: { name: '군사 우선', w: { inf: 1.6, arm: 1.6, art: 1.4, air: 1.5, doc: 1.2 } },
    economy: { name: '경제 우선', w: { ind: 2, eco: 2, doc: 1.3 } },
    armor: { name: '기갑 집중', w: { arm: 2.6, inf: 1.3, ind: 1.3 } },
    air: { name: '항공 집중', w: { air: 2.6, ele: 1.4, rkt: 1.2, ind: 1.2 } },
    navy: { name: '해군 집중', w: { nav: 2.6, ele: 1.2, ind: 1.2 } },
    nuclear: { name: '핵 개발', w: { nuc: 3, rkt: 1.8, ele: 1.2, ind: 1.2 } },
    tech: { name: '첨단 기술', w: { ele: 2, doc: 1.5, ind: 1.3, fut: 1.5 } },
    future: { name: '미래 과학', w: { fut: 3.5, ele: 1.6, ind: 1.3, rkt: 1.2 } },
  };
  G.DOCTRINES = {
    balanced: { name: '균형 편성', w: { inf: 3, mech: 1.5, arm: 2.5, art: 1.5, aa: 1, air: 1.8, cas: 1, nav: 0.8, msl: 0.4, nuke: 0.25 } },
    infantry: { name: '보병 중심', w: { inf: 6, mech: 2, arm: 1, art: 2, aa: 1, air: 0.8, cas: 0.5, nav: 0.3, msl: 0.2, nuke: 0.2 } },
    armor: { name: '기갑 중심', w: { inf: 2, mech: 2.5, arm: 5, art: 1.5, aa: 1, air: 1, cas: 1, nav: 0.3, msl: 0.3, nuke: 0.2 } },
    air: { name: '항공 우세', w: { inf: 2, mech: 1, arm: 1.5, art: 0.5, aa: 1.5, air: 4.5, cas: 2.5, nav: 0.5, msl: 0.5, nuke: 0.3 } },
    navy: { name: '해양 국가', w: { inf: 2, mech: 1, arm: 1, art: 0.5, aa: 1, air: 1.5, cas: 0.5, nav: 5, msl: 0.6, nuke: 0.3 } },
    missile: { name: '미사일·전략', w: { inf: 2, mech: 1, arm: 1, art: 2, aa: 2, air: 1, cas: 1, nav: 0.5, msl: 3, nuke: 1.5 } },
  };
  G.NUKE_POLICY = { never: '사용 금지', retaliation: '보복 시에만', firstStrike: '선제 사용 허용' };
  G.DUTY = {
    active: { name: '적극 복무', merit: 9, salary: 1, risk: 0.03, desc: '오프라인 중 공훈 많이 획득, 부상 위험 있음' },
    normal: { name: '일반 복무', merit: 3, salary: 1, risk: 0.005, desc: '오프라인 중 적당한 공훈' },
    reserve: { name: '휴가·예비', merit: 0, salary: 0.5, risk: 0, desc: '공훈 없음, 급여 절반' },
  };

  G.NATION_COLORS = ['#d9534f', '#4a90d9', '#5cb85c', '#f0ad4e', '#9b59b6', '#1abc9c', '#e67e22', '#e84393', '#00cec9', '#fdcb6e', '#6c5ce7', '#b33939', '#218c74', '#cd6133', '#706fd3', '#ff5252', '#34ace0', '#ffb142', '#33d9b2', '#84817a'];
  G.NATION_NAMES = ['아르카디아 공화국', '볼타니아 연방', '세레스 왕국', '노르드 인민공화국', '카스카 제국', '엘리시온 연합', '드라카 공국'];
  G.CITY_NAMES = ['아르곤', '시에라', '케른', '마리스', '노바리아', '벨크로프트', '카스텔', '오리온', '세렌', '드라코', '루멘', '아스트라', '발하임', '테라노바', '이스카', '모르간', '헬리오스', '실바', '카르타', '에벤', '그라나', '폴라리스'];
})();

};
__defs["shared/world.js"] = function (module, exports, require) {
// 월드 생성 (서버·클라이언트 공용, 시드 기반 결정적). 단위: m
// 2048 x 2048 타일 x 25m = 51.2km 정사각형 — 대륙·해양·산맥·기후대가 있는 독창적 세계
(function () {
  const G = (typeof window !== 'undefined' ? window : globalThis).G;
  const W = 2048, H = 2048, T = 25;
  const TT = { WATER: 0, SAND: 1, GRASS: 2, FOREST: 3, ROAD: 4, BUILD: 5, BRIDGE: 6, BASE: 7, PLAZA: 8, PARK: 9, RUNWAY: 10, DESERT: 11, SNOW: 12, ROCK: 13, JUNGLE: 14, TUNDRA: 15, RUBBLE: 16 };
  const World = (G.World = { W, H, T, TT, PW: W * T, PH: H * T, CS: 8 });
  World.BIOME_NAMES = { 0: '바다', 1: '해안', 2: '초원', 3: '온대림', 11: '사막', 12: '설원', 13: '산악', 14: '열대우림', 15: '툰드라' };

  // 지명 생성기
  const SYL = ['아', '카', '발', '로', '네', '세', '타', '리', '모', '베', '드', '라', '엘', '오', '키', '사', '노', '바', '헬', '마', '루', '토', '시', '안', '테', '나', '도', '레', '우', '이', '페', '코', '가', '하', '벨', '르', '스', '크', '린', '반'];
  const SUF = ['리아', '하임', '폴리스', '그라드', '포르트', '니아', '베르크', '마르', '톤', '헤이븐', '시아', '란트', '부르크', '돈', '피아', '카르', '레스', '빌', '노르', '테라'];
  World.placeName = function (r, used) {
    for (let k = 0; k < 50; k++) {
      let s = '';
      const n = 1 + Math.floor(r() * 2);
      for (let i = 0; i < n; i++) s += SYL[Math.floor(r() * SYL.length)];
      s += r() < 0.75 ? SUF[Math.floor(r() * SUF.length)] : SYL[Math.floor(r() * SYL.length)];
      if (!used.has(s)) { used.add(s); return s; }
    }
    return '도시' + used.size;
  };

  World.gen = function (seed) {
    const r = G.rng(seed);
    const N = W * H;
    const tiles = new Uint8Array(N), bh = new Uint8Array(N), prov = new Int16Array(N), el = new Float32Array(N), bht = new Uint8Array(N);
    const mk = (step) => { const gw = Math.ceil(W / step) + 2; const g = new Float32Array(gw * gw); for (let i = 0; i < g.length; i++) g[i] = r(); return { g, gw, step }; };
    const smp = (o, x, y) => {
      const fx = x / o.step, fy = y / o.step, ix = fx | 0, iy = fy | 0, tx = fx - ix, ty = fy - iy;
      const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty), b = iy * o.gw + ix, g = o.g;
      const a0 = g[b] + (g[b + 1] - g[b]) * sx, a1 = g[b + o.gw] + (g[b + o.gw + 1] - g[b + o.gw]) * sx;
      return a0 + (a1 - a0) * sy;
    };
    const gc = mk(560), g1 = mk(190), g2 = mk(64), g3 = mk(20), g4 = mk(6), gm = mk(150), gm2 = mk(48), gmo = mk(260), gt = mk(300);
    // 1) 대륙 높이
    const hgt = new Float32Array(N);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      let h = 0.42 * smp(gc, x, y) + 0.27 * smp(g1, x, y) + 0.17 * smp(g2, x, y) + 0.09 * smp(g3, x, y) + 0.05 * smp(g4, x, y);
      const e = Math.min(x, y, W - 1 - x, H - 1 - y), f = G.clamp(e / 220, 0, 1);
      hgt[y * W + x] = h * (0.55 + 0.45 * f) - (1 - f) * 0.25;
    }
    // 해수면: 육지 42%가 되도록
    const hist = new Uint32Array(1000);
    for (let i = 0; i < N; i++) hist[G.clamp((hgt[i] * 1000) | 0, 0, 999)]++;
    let acc = 0, sea = 0.5;
    for (let k = 999; k >= 0; k--) { acc += hist[k]; if (acc >= N * 0.42) { sea = k / 1000; break; } }
    // 2) 고도·산맥·기후
    for (let y = 0; y < H; y++) {
      const lat = y / H;
      for (let x = 0; x < W; x++) {
        const i = y * W + x, h = hgt[i];
        bh[i] = (r() * 255) | 0;
        if (h < sea) { tiles[i] = TT.WATER; el[i] = -8 - (sea - h) * 300; continue; }
        const land = (h - sea) / (1 - sea);
        const rn = 1 - Math.abs(2 * smp(gm, x, y) - 1), rn2 = 1 - Math.abs(2 * smp(gm2, x, y) - 1);
        const mask = G.clamp((smp(gmo, x, y) - 0.45) * 4, 0, 1) * G.clamp(land * 6, 0, 1);
        const mount = Math.pow(rn, 3.2) * 0.75 + Math.pow(rn2, 3) * 0.25;
        const e = 2 + land * 380 + mount * mask * 2100;
        el[i] = e;
        const temp = 1 - Math.abs(lat - 0.58) * 2.1 - e / 2600 + (smp(gt, x, y) - 0.5) * 0.25;
        const moist = smp(gt, y + 37, x + 91) * 0.6 + smp(g2, y, x) * 0.4;
        let t;
        if (e > 1500 || temp < 0.06) t = TT.SNOW;
        else if (e > 900) t = TT.ROCK;
        else if (temp < 0.2) t = TT.TUNDRA;
        else if (land < 0.025 && temp > 0.25) t = TT.SAND;
        else if (temp > 0.68 && moist < 0.42) t = TT.DESERT;
        else if (temp > 0.62 && moist > 0.58) t = TT.JUNGLE;
        else if (moist > 0.56) t = TT.FOREST;
        else t = TT.GRASS;
        tiles[i] = t;
      }
    }
    // 3) 도시
    const cities = [], used = new Set();
    for (let tries = 0; cities.length < 76 && tries < 60000; tries++) {
      const x = 40 + Math.floor(r() * (W - 80)), y = 40 + Math.floor(r() * (H - 80)), i = y * W + x;
      const t = tiles[i];
      if (t === TT.WATER || t === TT.SNOW || t === TT.ROCK || el[i] > 500) continue;
      if (t === TT.DESERT && r() < 0.6) continue;
      let ok = true;
      for (let k = 0; k < 12 && ok; k++) { const a = (k / 12) * 6.283, xx = x + Math.round(Math.cos(a) * 16), yy = y + Math.round(Math.sin(a) * 16); if (tiles[yy * W + xx] === TT.WATER || Math.abs(el[yy * W + xx] - el[i]) > 120) ok = false; }
      if (!ok) continue;
      if (cities.some((c) => (c.x - x) ** 2 + (c.y - y) ** 2 < 115 * 115)) continue;
      cities.push({ x, y });
    }
    cities.forEach((c, i) => { c.id = i; c.name = World.placeName(r, used); c.rr = 13 + Math.floor(r() * 8); c.elev = Math.max(4, el[c.y * W + c.x]); c.biome = tiles[c.y * W + c.x]; });
    // 평탄화
    for (const c of cities) {
      const R0 = c.rr + 3, R1 = c.rr + 26 + 22;
      for (let dy = -R1; dy <= R1; dy++) for (let dx = -R1; dx <= R1; dx++) {
        const x = c.x + dx, y = c.y + dy;
        if (x < 0 || y < 0 || x >= W || y >= H) continue;
        const d = Math.hypot(dx, dy), i = y * W + x;
        let w = d <= R0 ? 1 : d >= R1 ? 0 : 1 - (d - R0) / (R1 - R0);
        if (dx > 0 && Math.abs(dy) < 6 && dx < c.rr + 26) w = 1; // 활주로 구역
        if (w <= 0) continue;
        w = w * w * (3 - 2 * w);
        el[i] = G.lerp(el[i], c.elev, w);
        if (w > 0.9 && (tiles[i] === TT.WATER || tiles[i] === TT.ROCK || tiles[i] === TT.SNOW)) tiles[i] = c.biome === TT.SNOW ? TT.TUNDRA : TT.GRASS;
      }
    }
    // 4) 도로: 거친 격자 A* (경사·수면 비용)
    const CS = 8, GW = W / CS, GH = H / CS;
    const cElev = new Float32Array(GW * GH), cWater = new Uint8Array(GW * GH);
    for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) { const i = (y * CS + 4) * W + x * CS + 4; cElev[y * GW + x] = el[i]; cWater[y * GW + x] = tiles[i] === TT.WATER ? 1 : 0; }
    const astar = (a, b) => {
      const sx = (a.x / CS) | 0, sy = (a.y / CS) | 0, ex = (b.x / CS) | 0, ey = (b.y / CS) | 0;
      const gS = new Float32Array(GW * GH).fill(1e9), from = new Int32Array(GW * GH).fill(-1), closed = new Uint8Array(GW * GH);
      const heap = [];
      const push = (n, f) => { heap.push([f, n]); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
      const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, rr = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (rr < heap.length && heap[rr][0] < heap[m][0]) m = rr; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
      const s = sy * GW + sx, goal = ey * GW + ex;
      gS[s] = 0; push(s, 0);
      let it = 0;
      while (heap.length && it++ < 60000) {
        const [, n] = pop();
        if (n === goal) break;
        if (closed[n]) continue;
        closed[n] = 1;
        const nx = n % GW, ny = (n / GW) | 0;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const mx = nx + dx, my = ny + dy;
          if (mx < 0 || my < 0 || mx >= GW || my >= GH) continue;
          const m = my * GW + mx;
          const slope = Math.abs(cElev[m] - cElev[n]) / (CS * T);
          const c = 1 + slope * 40 + (slope > 0.25 ? 60 : 0) + (cWater[m] ? 14 : 0);
          const ng = gS[n] + c;
          if (ng < gS[m]) { gS[m] = ng; from[m] = n; push(m, ng + (Math.abs(mx - ex) + Math.abs(my - ey))); }
        }
      }
      const path = [];
      for (let n = goal; n !== -1 && path.length < 5000; n = from[n]) path.push(n);
      return path.reverse();
    };
    const setRoad = (x, y) => {
      if (x < 1 || y < 1 || x >= W - 1 || y >= H - 1) return;
      const i = y * W + x;
      tiles[i] = tiles[i] === TT.WATER || tiles[i] === TT.BRIDGE ? TT.BRIDGE : TT.ROAD;
    };
    const line = (x0, y0, x1, y1) => { let x = x0, y = y0; while (x !== x1) { setRoad(x, y); x += Math.sign(x1 - x); } while (y !== y1) { setRoad(x, y); y += Math.sign(y1 - y); } setRoad(x, y); };
    const inTree = [0], edges = new Set();
    while (inTree.length < cities.length) {
      let best = null;
      for (const a of inTree) for (const c of cities) {
        if (inTree.includes(c.id)) continue;
        const d = Math.hypot(cities[a].x - c.x, cities[a].y - c.y);
        if (!best || d < best.d) best = { a, b: c.id, d };
      }
      inTree.push(best.b);
      if (best.d < 520) edges.add(best.a + '-' + best.b);
    }
    cities.forEach((c) => {
      const near = cities.filter((o) => o !== c).sort((p, q) => Math.hypot(p.x - c.x, p.y - c.y) - Math.hypot(q.x - c.x, q.y - c.y));
      for (const o of near.slice(0, 2)) if (Math.hypot(o.x - c.x, o.y - c.y) < 300) edges.add(Math.min(c.id, o.id) + '-' + Math.max(c.id, o.id));
    });
    edges.forEach((k) => {
      const [a, b] = k.split('-').map(Number), A = cities[a], B = cities[b];
      const path = astar(A, B);
      let px = A.x, py = A.y;
      for (let k2 = 1; k2 < path.length; k2++) {
        const n = path[k2], x = (n % GW) * CS + 4, y = ((n / GW) | 0) * CS + 4;
        line(px, py, x, y); px = x; py = y;
      }
      line(px, py, B.x, B.y);
    });
    // 5) 도시 구획
    const mod = (v, m) => ((v % m) + m) % m;
    for (const c of cities) {
      const rr = c.rr;
      for (let dy = -rr; dy <= rr; dy++) for (let dx = -rr; dx <= rr; dx++) {
        const d = Math.hypot(dx, dy);
        if (d > rr + 0.5) continue;
        const x = c.x + dx, y = c.y + dy, i = y * W + x;
        const road = mod(dx, 7) === 0 || mod(dy, 7) === 0;
        const bx = Math.floor((dx - 1) / 7), by = Math.floor((dy - 1) / 7);
        if (road) tiles[i] = TT.ROAD;
        else if (bx === -1 && by === -1) tiles[i] = TT.PLAZA;
        else if (bx === 0 && by === 0) tiles[i] = TT.BASE;
        else if (bx === -1 && by === 0) tiles[i] = TT.PARK;
        else if (tiles[i] === TT.ROAD || tiles[i] === TT.BRIDGE) tiles[i] = TT.ROAD;
        else {
          const hh = G.hash(c.id * 31 + bx, by, seed);
          if (hh % 7 === 0) tiles[i] = TT.PARK;
          else { tiles[i] = TT.BUILD; bht[i] = Math.min(250, Math.round(7 + (bh[i] % 6) * 2.5 + Math.max(0, 1 - d / rr) * 95 * Math.pow(((hh >> 8) & 255) / 255, 1.5) + Math.max(0, 1 - d / rr) * 25 * (bh[i] / 255))); }
        }
      }
      // 교외 주택
      for (let k = 0; k < 140; k++) {
        const a = r() * 6.283, d = rr + 2 + r() * 14, x = Math.round(c.x + Math.cos(a) * d), y = Math.round(c.y + Math.sin(a) * d), i = y * W + x;
        if (x > c.x && Math.abs(y - c.y) < 5) continue;
        if (tiles[i] === TT.GRASS || tiles[i] === TT.FOREST || tiles[i] === TT.DESERT || tiles[i] === TT.TUNDRA || tiles[i] === TT.JUNGLE) { tiles[i] = TT.BUILD; bht[i] = 5 + (bh[i] % 5); }
      }
      // 활주로 (2 x 20 타일 = 50m x 500m)
      const x0 = c.x + rr + 4;
      for (let k = 0; k < 20; k++) for (let w = 0; w < 2; w++) { const i = (c.y + w) * W + x0 + k; tiles[i] = TT.RUNWAY; el[i] = c.elev; }
      for (let x = c.x + rr; x < x0; x++) setRoad(x, c.y);
      c.runway = { x: (x0 + 0.5) * T, y: (c.y + 1) * T, dir: 1 };
      c.hq = { x: (c.x - 3) * T, y: (c.y - 3) * T };
      c.armory = { x: (c.x + 4) * T, y: (c.y + 4) * T };
      c.shop = { x: (c.x - 3) * T, y: (c.y + 4) * T };
      c.stations = { bus: { x: c.x * T + 4, y: (c.y - 1.5) * T }, metro: { x: (c.x - 1.5) * T, y: (c.y + 1.5) * T }, rail: { x: (c.x - 4.5) * T, y: (c.y + 1.5) * T } };
      c.px = (c.x + 0.5) * T; c.py = (c.y + 0.5) * T;
    }
    // 5.2) 소도시·마을: 도시 사이의 빈 땅을 채움 (별도 난수 — 기존 도시·지역 배치는 그대로)
    const towns = [];
    {
      const r2 = G.rng(seed * 7 + 13), landOk = (t) => t === TT.GRASS || t === TT.FOREST || t === TT.DESERT || t === TT.TUNDRA || t === TT.JUNGLE;
      for (const c of cities) {
        const n0 = 5 + Math.floor(r2() * 4);
        for (let k = 0; k < n0; k++) {
          for (let tries = 0; tries < 12; tries++) {
            const a = r2() * 6.283, d = c.rr + 22 + r2() * 48, tx = Math.round(c.x + Math.cos(a) * d), ty = Math.round(c.y + Math.sin(a) * d);
            if (tx < 20 || ty < 20 || tx >= W - 20 || ty >= H - 20) continue;
            const i0 = ty * W + tx;
            if (!landOk(tiles[i0]) || el[i0] > 700) continue;
            if (cities.some((o) => Math.hypot(o.x - tx, o.y - ty) < o.rr + 14) || towns.some((o) => Math.hypot(o.x - tx, o.y - ty) < 18)) continue;
            const tr = 4 + Math.floor(r2() * 4), big = r2() < 0.35;
            towns.push({ x: tx, y: ty, r: tr, city: c.id });
            for (let dy = -tr; dy <= tr; dy++) for (let dx = -tr; dx <= tr; dx++) {
              const dd = Math.hypot(dx, dy); if (dd > tr + 0.4) continue;
              const x = tx + dx, y = ty + dy, i = y * W + x;
              if (!landOk(tiles[i]) && tiles[i] !== TT.ROAD) continue;
              if (mod(dx, 4) === 0 || mod(dy, 4) === 0) { setRoad(x, y); continue; }
              if (r2() < 0.82) { tiles[i] = TT.BUILD; bht[i] = Math.round(5 + r2() * (big ? 22 : 9) * (1 - dd / (tr + 1))); }
              else tiles[i] = TT.PARK;
            }
            // 주변 농경지(숲을 개간) + 도시로 가는 도로
            for (let dy = -tr - 5; dy <= tr + 5; dy++) for (let dx = -tr - 5; dx <= tr + 5; dx++) { const i = (ty + dy) * W + tx + dx; if (tiles[i] === TT.FOREST || tiles[i] === TT.JUNGLE) tiles[i] = TT.GRASS; }
            if (d < 75) line(tx, ty, c.x, c.y);
            break;
          }
        }
      }
    }
    for (let i = 0; i < N; i++) { if (tiles[i] === TT.BRIDGE) el[i] = 6; else if (tiles[i] !== TT.WATER) el[i] = Math.max(0.6, el[i]); }
    // 5.5) 해저 지형: 해안 거리 → 대륙붕(얕음) · 대륙사면 · 심해 평원 · 해구
    {
      const dist = new Int16Array(N).fill(-1), q = new Int32Array(N);
      let qh = 0, qt = 0;
      for (let i = 0; i < N; i++) if (tiles[i] !== TT.WATER) { dist[i] = 0; q[qt++] = i; }
      while (qh < qt) { const i = q[qh++], x = i % W, y = (i / W) | 0, d0 = dist[i] + 1; if (d0 > 400) continue; if (x > 0 && dist[i - 1] < 0) { dist[i - 1] = d0; q[qt++] = i - 1; } if (x < W - 1 && dist[i + 1] < 0) { dist[i + 1] = d0; q[qt++] = i + 1; } if (y > 0 && dist[i - W] < 0) { dist[i - W] = d0; q[qt++] = i - W; } if (y < H - 1 && dist[i + W] < 0) { dist[i + W] = d0; q[qt++] = i + W; } }
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const i = y * W + x;
        if (tiles[i] !== TT.WATER) continue;
        const d0 = dist[i] < 0 ? 400 : dist[i];
        const shelf = -6 - Math.min(d0, 14) * 4.5;                                   // 대륙붕: ~350m 이내 수심 -70m
        const slope = G.clamp((d0 - 14) / 70, 0, 1);                                  // 대륙사면
        const abyss = -1700 - smp(g1, x, y) * 900 - smp(g3, x, y) * 120;            // 심해 평원 -1700 ~ -2700
        const rn = 1 - Math.abs(2 * smp(gm, W - 1 - x, H - 1 - y) - 1);
        const trench = Math.pow(rn, 9) * 2200 * G.clamp((d0 - 60) / 80, 0, 1);       // 해구 (최대 약 -4900m)
        el[i] = shelf + (abyss - shelf) * (slope * slope * (3 - 2 * slope)) - trench;
      }
    }
    // 6) 정점 높이
    const S1 = W + 1, vh = new Float32Array(S1 * (H + 1));
    for (let y = 0; y <= H; y++) for (let x = 0; x <= W; x++) {
      let s = 0, n = 0, water = 0;
      for (let k = 0; k < 4; k++) {
        const ax = x - 1 + (k & 1), ay = y - 1 + (k >> 1);
        if (ax < 0 || ay < 0 || ax >= W || ay >= H) { s -= 40; n++; water++; continue; }
        const t = tiles[ay * W + ax];
        s += t === TT.BRIDGE ? -6 : el[ay * W + ax]; n++;
        if (t === TT.WATER || t === TT.BRIDGE) water++;
      }
      vh[y * S1 + x] = water && water < n ? Math.min(0.4, s / n) : s / n;
    }
    // 7) 지역 (거친 격자 + 노이즈 섭동 보로노이)
    const pg = mk(40);
    const cprov = new Int16Array(GW * GH);
    for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
      const tx = x * CS + 4 + (smp(pg, x * CS, y * CS) - 0.5) * 70, ty = y * CS + 4 + (smp(pg, y * CS + 500, x * CS + 300) - 0.5) * 70;
      let bi = 0, bd = 1e12;
      for (const c of cities) { const d = (c.x - tx) ** 2 + (c.y - ty) ** 2; if (d < bd) { bd = d; bi = c.id; } }
      cprov[y * GW + x] = bi;
    }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) prov[y * W + x] = cprov[((y / CS) | 0) * GW + ((x / CS) | 0)];
    for (const c of cities) for (let dy = -c.rr - 4; dy <= c.rr + 4; dy++) for (let dx = -c.rr - 4; dx <= c.rr + 26; dx++) { const x = c.x + dx, y = c.y + dy; if (x >= 0 && y >= 0 && x < W && y < H) prov[y * W + x] = c.id; }
    const adj = cities.map(() => new Set()), borders = {}, water = cities.map(() => 0);
    const walk = (i) => tiles[i] !== TT.WATER && tiles[i] !== TT.BUILD;
    for (let y = 0; y < H - 1; y++) for (let x = 0; x < W - 1; x++) {
      const i = y * W + x, a = prov[i];
      if (tiles[i] === TT.WATER) water[a]++;
      for (let k = 0; k < 2; k++) {
        const j = k ? i + W : i + 1, b = prov[j];
        if (a === b) continue;
        adj[a].add(b); adj[b].add(a);
        if (walk(i)) (borders[a * 1000 + b] = borders[a * 1000 + b] || []).push(i);
        if (walk(j)) (borders[b * 1000 + a] = borders[b * 1000 + a] || []).push(j);
      }
    }
    // 8) 항구: 도시에서 가장 가까운 탁 트인 바다(9x9 전부 물)
    const openWater = (x, y) => { for (let dy = -7; dy <= 7; dy += 2) for (let dx = -7; dx <= 7; dx += 2) { const t = tiles[(y + dy) * W + x + dx]; if (t !== TT.WATER) return false; } return true; };
    for (const c of cities) {
      let best = null, bd = 1e9;
      for (let dy = -90; dy <= 90; dy += 2) for (let dx = -90; dx <= 90; dx += 2) {
        const x = c.x + dx, y = c.y + dy, d = dx * dx + dy * dy;
        if (d >= bd || x < 9 || y < 9 || x >= W - 9 || y >= H - 9) continue;
        if (openWater(x, y)) { bd = d; best = { x, y }; }
      }
      if (!best) continue;
      // 해안선(부두) 찾기: 항구에서 도시 쪽으로 진행하며 첫 육지
      let px = best.x, py = best.y, pier = null;
      for (let k = 0; k < 200; k++) {
        const d = Math.hypot(c.x - px, c.y - py) || 1;
        const nx = Math.round(best.x + ((c.x - best.x) / Math.hypot(c.x - best.x, c.y - best.y)) * k), ny = Math.round(best.y + ((c.y - best.y) / Math.hypot(c.x - best.x, c.y - best.y)) * k);
        if (tiles[ny * W + nx] !== TT.WATER && tiles[ny * W + nx] !== TT.BRIDGE) { pier = { x: nx, y: ny }; break; }
        px = nx; py = ny; void d;
      }
      c.port = { x: (best.x + 0.5) * T, y: (best.y + 0.5) * T, yaw: Math.atan2(best.y - c.y, best.x - c.x) };
      if (pier) c.pier = { x: (pier.x + 0.5) * T, y: (pier.y + 0.5) * T, wx: (px + 0.5) * T, wy: (py + 0.5) * T };
    }
    Object.assign(World, { seed, towns, tiles, bh, bht, el, vh, prov, cities, adj: adj.map((s) => [...s]), borders, coastal: water.map((w) => w > 3000), sea });
    World.ownerDirty = true;
    World.bht0 = bht.slice(); World.devApplied = {}; World._dev = null;
  };
  // 도시 발전 단계 (0~5): 건물 높이 배율 + 교외 확장
  World.DEV_MUL = [0.45, 0.7, 1, 1.35, 1.75, 2.2];
  World.devIndex = function () {
    if (World._dev) return World._dev;
    const { tiles, prov, cities } = World, D = { build: cities.map(() => []), exp: cities.map(() => []), orig: {} };
    for (const c of cities) {
      const rr = c.rr + 7, cand = [];
      for (let dy = -rr; dy <= rr; dy++) for (let dx = -rr; dx <= rr; dx++) {
        const x = c.x + dx, y = c.y + dy; if (x < 1 || y < 1 || x >= W - 1 || y >= H - 1) continue;
        const i = y * W + x, d = Math.hypot(dx, dy);
        if (prov[i] !== c.id || d > rr) continue;
        if (tiles[i] === TT.BUILD) { D.build[c.id].push(i); continue; }
        if (d < c.rr || (dx > 0 && Math.abs(dy) < 5)) continue;
        const t = tiles[i];
        if (t !== TT.GRASS && t !== TT.DESERT && t !== TT.TUNDRA && t !== TT.FOREST) continue;
        const nb = [i - 1, i + 1, i - W, i + W].some((j) => tiles[j] === TT.ROAD || tiles[j] === TT.BUILD);
        if (nb) cand.push(i);
      }
      cand.sort((a, b) => G.hash(a, c.id, 77) - G.hash(b, c.id, 77));
      D.exp[c.id] = cand.slice(0, 70);
    }
    return (World._dev = D);
  };
  World.applyDev = function (pid, lvl) {
    lvl = G.clamp(lvl | 0, 0, 5);
    if (World.devApplied[pid] === lvl) return false;
    World.devApplied[pid] = lvl;
    const D = World.devIndex(), m = World.DEV_MUL[lvl], { tiles, bht, bht0 } = World;
    for (const i of D.build[pid]) if (tiles[i] === TT.BUILD) bht[i] = Math.min(250, Math.max(4, Math.round(bht0[i] * m)));
    const nExp = lvl * 14;
    D.exp[pid].forEach((i, k) => {
      if (k < nExp) { if (tiles[i] !== TT.BUILD && tiles[i] !== TT.RUBBLE) { D.orig[i] = tiles[i]; tiles[i] = TT.BUILD; bht0[i] = 6 + (G.hash(i, 5, 9) % 10); bht[i] = Math.round(bht0[i] * Math.max(1, m * 0.8)); } else if (tiles[i] === TT.BUILD && D.orig[i] !== undefined) bht[i] = Math.round(bht0[i] * Math.max(1, m * 0.8)); }
      else if (D.orig[i] !== undefined && tiles[i] === TT.BUILD) { tiles[i] = D.orig[i]; bht[i] = 0; delete D.orig[i]; }
    });
    return true;
  };
  World.restoreTile = function (i) {
    if (World.tiles[i] !== TT.RUBBLE) return false;
    World.tiles[i] = TT.BUILD;
    const pid = World.prov[i], lvl = World.devApplied ? World.devApplied[pid] : undefined;
    World.bht[i] = Math.min(250, Math.max(4, Math.round((World.bht0 ? World.bht0[i] : 10) * (lvl !== undefined ? World.DEV_MUL[lvl] : 1))));
    return true;
  };
  World.devTiles = (pid) => { const D = World.devIndex(); return D.build[pid].concat(D.exp[pid]); };

  World.GEN_VER = 2;
  World.tile = (tx, ty) => (tx < 0 || ty < 0 || tx >= W || ty >= H ? TT.WATER : World.tiles[ty * W + tx]);
  World.tileAt = (x, y) => World.tile(Math.floor(x / T), Math.floor(y / T));
  World.idx = (x, y) => G.clamp(Math.floor(y / T), 0, H - 1) * W + G.clamp(Math.floor(x / T), 0, W - 1);
  World.provAt = (x, y) => World.prov[World.idx(x, y)];
  World.ground = function (x, y) {
    const fx = G.clamp(x / T, 0, W - 0.001), fy = G.clamp(y / T, 0, H - 0.001);
    const ix = Math.floor(fx), iy = Math.floor(fy);
    const t = World.tiles[iy * W + ix];
    if (t === TT.BRIDGE || t === TT.RUNWAY) return World.el[iy * W + ix];
    const tx = fx - ix, ty = fy - iy, vh = World.vh, s = W + 1;
    const a = vh[iy * s + ix], b = vh[iy * s + ix + 1], c = vh[(iy + 1) * s + ix], d = vh[(iy + 1) * s + ix + 1];
    return G.lerp(G.lerp(a, b, tx), G.lerp(c, d, tx), ty);
  };
  World.surface = (x, y) => Math.max(0, World.ground(x, y));
  World.buildingH = (x, y) => { const i = World.idx(x, y); return World.tiles[i] === TT.BUILD ? World.bht[i] + World.el[i] : -1e9; };
  World.solid = (x, y) => { const t = World.tileAt(x, y); return t === TT.BUILD || t === TT.WATER; };
  World.solidHover = (x, y) => World.tileAt(x, y) === TT.BUILD;
  World.isWater = (x, y) => { const t = World.tileAt(x, y); return t === TT.WATER || t === TT.BRIDGE; };
  World.randomWater = function (cx, cy, rmin, rmax) {
    for (let k = 0; k < 40; k++) {
      const a = Math.random() * Math.PI * 2, d = G.rand(rmin, rmax), x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d;
      if (x < 200 || y < 200 || x > World.PW - 200 || y > World.PH - 200) continue;
      if (World.isWater(x, y) && World.isWater(x + 60, y) && World.isWater(x - 60, y) && World.isWater(x, y + 60) && World.isWater(x, y - 60)) return { x, y };
    }
    return null;
  };
  World.nearWater = function (x, y, r) { for (let k = 0; k < 16; k++) { const a = (k / 16) * 6.283; if (World.isWater(x + Math.cos(a) * r, y + Math.sin(a) * r)) return true; } return false; };
  World.collides = (x, y, r) => World.solid(x - r, y - r) || World.solid(x + r, y - r) || World.solid(x - r, y + r) || World.solid(x + r, y + r);
  World.slow = (t) => (t === TT.FOREST || t === TT.JUNGLE ? 0.5 : t === TT.SNOW ? 0.65 : t === TT.ROCK ? 0.6 : t === TT.DESERT || t === TT.SAND ? 0.8 : 1);
  World.blocked3 = function (x, y, z) {
    if (x < 0 || y < 0 || x > World.PW || y > World.PH) return false;
    if (z < World.ground(x, y) - 0.3) return true;
    const i = World.idx(x, y);
    return World.tiles[i] === TT.BUILD && z < World.bht[i] + World.el[i];
  };
  World.los3 = function (x1, y1, z1, x2, y2, z2) {
    const d = Math.hypot(x2 - x1, y2 - y1, z2 - z1), n = Math.ceil(d / 6);
    for (let i = 1; i < n; i++) { const k = i / n; if (World.blocked3(x1 + (x2 - x1) * k, y1 + (y2 - y1) * k, z1 + (z2 - z1) * k)) return false; }
    return true;
  };
  World.inCity = function (x, y, extra) { const c = World.cities[World.provAt(x, y)]; return Math.hypot(x - c.px, y - c.py) < (c.rr + (extra || 0)) * T; };
  World.randomWalkable = function (cx, cy, rmin, rmax, pred) {
    for (let k = 0; k < 40; k++) {
      const a = Math.random() * Math.PI * 2, d = G.rand(rmin, rmax);
      const x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d;
      if (x < T || y < T || x > World.PW - T || y > World.PH - T) continue;
      if (World.collides(x, y, 1)) continue;
      if (pred && !pred(x, y)) continue;
      return { x, y };
    }
    return null;
  };
  World.randomRoad = function (cx, cy, rmin, rmax) {
    for (let k = 0; k < 60; k++) {
      const a = Math.random() * Math.PI * 2, d = G.rand(rmin, rmax);
      const tx = Math.floor((cx + Math.cos(a) * d) / T), ty = Math.floor((cy + Math.sin(a) * d) / T);
      if (World.tile(tx, ty) === TT.ROAD) return { x: tx * T + T / 2, y: ty * T + T / 2, tx, ty };
    }
    return null;
  };
  World.borderPoint = function (a, b, px, py, rmin, rmax) {
    const list = World.borders[a * 1000 + b];
    if (!list || !list.length) return null;
    for (let k = 0; k < 30; k++) {
      const i = list[Math.floor(Math.random() * list.length)];
      const x = (i % W) * T + T / 2, y = Math.floor(i / W) * T + T / 2;
      const d = Math.hypot(x - px, y - py);
      if (d >= rmin && d <= rmax && !World.collides(x, y, 1)) return { x, y };
    }
    return null;
  };
})();

};
__defs["shared/sim.js"] = function (module, exports, require) {
// 전략 시뮬레이션: 국가 경제, 연구, 생산, 전쟁, 정치, AI
(function () {
  const G = (typeof window !== 'undefined' ? window : globalThis).G;
  const Sim = (G.Sim = { offline: false, report: [] });
  const W = () => G.World;

  // ---------------------------------------------------------------- 유틸
  Sim.N = (id) => (id >= 0 ? G.S.nations[id] : null);
  Sim.alive = () => G.S.nations.filter((n) => !n.dead);
  Sim.provsOf = (id) => G.S.provinces.filter((p) => p.owner === id);
  Sim.warsOf = (id) => G.S.wars.filter((w) => w.a === id || w.b === id);
  Sim.atWar = (a, b) => a !== b && a >= 0 && b >= 0 && G.S.wars.some((w) => (w.a === a && w.b === b) || (w.a === b && w.b === a));
  Sim.enemyOf = (w, id) => (w.a === id ? w.b : w.a);
  Sim.isPlayerNation = (n) => n && !!n.leaderPid;
  Sim.auto = (n, what) => !n.leaderPid || n.policy[what];
  const H = () => G.Hooks || {};
  Sim.title = (n) => G.LEADER_TITLE[n.gov] || '지도자';
  Sim.nname = (id) => (id >= 0 ? G.S.nations[id].name : '무주지');

  // nats: 관련 국가 id 배열 (서버가 해당 국민에게 알림)
  Sim.log = function (msg, type, nats) {
    const e = { day: G.S.day, msg, type: type || 'info', nats: Array.isArray(nats) ? nats.filter((x) => x >= 0) : [] };
    G.S.log.push(e);
    if (G.S.log.length > 500) G.S.log.splice(0, G.S.log.length - 500);
    if (H().onLog) H().onLog(e);
  };

  Sim.eff = function (n) {
    if (n._eff) return n._eff;
    const e = { ind: 0, gdp: 0, tax: 0, res: 0, stab: 0, man: 0, pow: 0, powInf: 0, powArm: 0, powArt: 0, powAir: 0, powNav: 0, aa: 0, revRes: 0, nukeDef: 0, nukePow: 0, hp: 0, fly: 0, camo: 0, garmor: 0, varmor: 0 };
    for (const id in n.techs) { const t = G.TECH[id]; if (t) for (const k in t.eff) e[k] += t.eff[k]; }
    if (n.soe) { e.man += 0.35; e.stab += 4; e.gdp -= 0.12; e.pow += 0.1; e.revRes += 0.2; }
    n._eff = e;
    return e;
  };
  Sim.has = (n, id) => !!n.techs[id];
  Sim.alienFallen = () => !!(G.S.alien && G.S.alien.fallen);
  Sim.invasionWon = () => !!(G.S.invasion && G.S.invasion.won);
  Sim.techAvail = (n, id) => !n.techs[id] && G.TECH[id].req.every((r) => n.techs[r]) && ((G.TECH[id].br !== 'fut' && G.TECH[id].br !== 'shd') || Sim.alienFallen() || id === 'shd_iron' || id === 'shd_mecha') && (G.TECH[id].br !== 'mec' || Sim.invasionWon()) && (!Sim.MINV_TECH[id] || Sim.minvWon(n));
  // 마더쉽 인베이드를 클리어한 국가만 연구 가능
  Sim.MINV_TECH = { fut_msup: 1, dd_dark: 1, wm_frame: 1 };
  Sim.minvWon = (n) => !!(n && n.minvWon);
  // 플래닛 인베이전
  Sim.invasionStart = function (reason) {
    const S = G.S;
    if (S.invasion && (S.invasion.active || S.invasion.won)) return false;
    const tot = Sim.alive().reduce((a, n) => a + Sim.power(n).total, 0);
    S.invasion = { active: true, won: false, hp: Math.max(250000, tot * 30), maxHp: Math.max(250000, tot * 30), day: S.day };
    Sim.log('👽 플래닛 인베이전! 고도로 발전한 외계 반중력 함대가 행성을 침공했습니다! ' + (reason || '') + ' — 모든 국가가 힘을 합쳐 격퇴하세요. 격퇴하면 메카 기술이 해금됩니다.', 'major', Sim.alive().map((x) => x.id));
    return true;
  };
  Sim.invasionEnd = function (nid, by) {
    const I = G.S.invasion; if (!I || !I.active) return;
    I.active = false; I.won = true; I.hp = 0; I.wonDay = G.S.day;
    Sim.alive().forEach((n) => { n.rpBank = (n.rpBank || 0) + 8000; n.stabMod += 6; });
    const n = Sim.N(nid); if (n) { n.rpBank += 30000; n.stabMod += 10; }
    Sim.log('🌍 플래닛 인베이전 격퇴! ' + (by ? by + '의 활약으로 ' : '') + '외계 침략 함대가 물러갔습니다. 메카 기술(테크트리 "메카")이 해금되었습니다!', 'major', Sim.alive().map((x) => x.id));
  };
  Sim.invasionDay = function () {
    const S = G.S, A = S.alien;
    if (!S.invasion && A && A.fallen && S.day >= (A.fallenDay || 0) + 10) Sim.invasionStart('(외계 제국 붕괴 후 잔존 함대의 보복)');
    const I = S.invasion; if (!I || !I.active) return;
    // 각국 군사력이 침략군을 깎고, 침략군은 도시를 공격
    for (const n of Sim.alive()) { const pw = Sim.power(n).total; I.hp -= pw * 1.0; if (Math.random() < 0.25) { const ps = Sim.provsOf(n.id); if (ps.length) { const p = G.pick(ps); if (Sim.domeHit && Sim.domeHit(n, p.id, 3000)) continue; p.control -= 6; p.infra = Math.max(0.5, p.infra - 0.04); Sim.attrit(n, 0.01); } } }
    if (I.hp <= 0) Sim.invasionEnd(-1, null);
  };
  // 기지 방어막 (전략 공격 흡수)
  Sim.domeTier = (n) => { const L = ['shd_blue', 'shd_beam', 'shd_plasma', 'shd_doom', 'shd_jugg']; let k = 0; L.forEach((t, i) => { if (n.techs[t]) k = i + 3; }); return k; };
  Sim.domeHit = function (n, pid, cost, jugg) {
    const tier = Sim.domeTier(n);
    if (tier < 3 || !(pid === n.capital || tier >= 4) || !n.domes || !(n.domes[pid] > 0)) return false;
    if (jugg && tier < 6) { n.domes[pid] = 0; Sim.log('🛡 ' + G.S.provinces[pid].name + '의 기지 방어막이 저거넛 캐논에 붕괴했습니다!', 'war', [n.id]); return false; }
    n.domes[pid] -= cost;
    if (n.domes[pid] <= 0) { n.domes[pid] = 0; Sim.log('🛡 ' + G.S.provinces[pid].name + '의 기지 방어막이 무너졌습니다!', 'war', [n.id]); }
    return true;
  };
  Sim.unitAvail = (n, u) => !!n.techs[G.UNITS[u].tech];
  Sim.weaponAvail = (n, w) => { const W0 = G.WEAPONS[w]; return !W0.tech || !!n.techs[W0.tech]; };

  Sim.newPolicy = function (gov, stance) {
    return {
      tax: 0.25, budget: { mil: 38, res: 22, infra: 12, welfare: 12, security: 8 },
      conscription: 'limited', stance: stance || 'defensive', focus: 'balanced', doctrine: 'balanced', nukePolicy: 'retaliation',
      autoResearch: true, autoProduction: true, autoDiplomacy: true,
    };
  };

  Sim.createNation = function (o) {
    const S = G.S, id = S.nations.length;
    const used = new Set(Sim.alive().map((n) => n.color));
    const color = o.color || G.NATION_COLORS.find((c) => !used.has(c)) || '#' + ((Math.random() * 0xffffff) | 0).toString(16).padStart(6, '0');
    const n = {
      id, name: o.name, color, gov: o.gov || 'democracy', leader: o.leader || G.genName(), leaderPid: o.leaderPid || null, dead: false, posts: {}, frontPri: {}, frontPosture: {},
      treasury: o.treasury || 5000, techs: {}, rq: [], rprog: {}, rpBank: 0, stock: {}, prodW: {}, pprog: {},
      manpower: o.manpower || 4000, stability: o.stability || 60, stabMod: 0, weariness: 0, rel: {},
      policy: Sim.newPolicy(o.gov, o.stance), founded: S.day, lastElection: S.day, lastSucc: S.day, nukedBy: {}, capital: o.capital,
      stats: {}, peaceCd: 0,
    };
    (o.techs || G.START_TECHS).forEach((t) => (n.techs[t] = true));
    G.START_TECHS.forEach((t) => (n.techs[t] = true));
    Object.assign(n.stock, o.stock || { u_inf: 10 });
    if (o.policy) Object.assign(n.policy, o.policy);
    S.nations.push(n);
    (o.provinces || []).forEach((pid) => { const p = S.provinces[pid]; p.owner = id; p.control = 100; p.unrest = 0; });
    if (n.capital === undefined && o.provinces && o.provinces.length) n.capital = o.provinces[0];
    Sim.autoProd(n);
    W().ownerDirty = true;
    return n;
  };

  // ---------------------------------------------------------------- 세계 생성
  Sim.newWorld = function (seed) {
    const S = (G.S = { version: 1, seed, day: 0, nations: [], provinces: [], wars: [], log: [], peaceOffers: [], settings: { daySec: 180 }, players: {}, orders: [], chat: [], savedAt: Date.now() });
    G.World.gen(seed);
    const r = G.rng(seed + 77);
    S.provinces = G.World.cities.map((c) => ({ id: c.id, name: c.name, owner: -1, control: 100, pop: Math.round(300 + r() * 1100), infra: 1 + r() * 0.5, coastal: G.World.coastal[c.id] }));
    const govs = ['democracy', 'constmon', 'absmon', 'junta', 'communist', 'fascist', 'theocracy', 'democracy', 'constmon', 'communist', 'junta', 'democracy', 'absmon', 'fascist'];
    const stances = ['defensive', 'opportunist', 'aggressive', 'opportunist', 'aggressive', 'defensive', 'opportunist', 'defensive', 'opportunist', 'aggressive', 'defensive', 'opportunist', 'pacifist', 'aggressive'];
    const nNat = 14, caps = [];
    const cities = G.World.cities;
    // 서로 멀리 떨어진 수도
    caps.push(Math.floor(r() * cities.length));
    while (caps.length < nNat) {
      let best = -1, bd = -1;
      cities.forEach((c) => { if (caps.includes(c.id)) return; const d = Math.min(...caps.map((k) => Math.hypot(cities[k].x - c.x, cities[k].y - c.y))); if (d > bd) { bd = d; best = c.id; } });
      caps.push(best);
    }
    const used = new Set(), TYPES = { democracy: ['공화국', '연방', '합중국'], constmon: ['왕국', '연합왕국'], absmon: ['왕국', '대공국', '제국'], junta: ['국', '군정 공화국'], communist: ['인민공화국', '사회주의 연방'], fascist: ['제국', '국가'], theocracy: ['신성국', '교국'] };
    const owned = {};
    caps.forEach((c, i) => (owned[c] = i));
    // 인접 지역 하나씩 확장
    for (let round = 0; round < 2; round++) caps.forEach((c, i) => {
      const mine = Object.keys(owned).filter((k) => owned[k] === i).map(Number);
      const cand = [...new Set(mine.flatMap((m) => G.World.adj[m]))].filter((a) => owned[a] === undefined);
      if (cand.length && r() < 0.8) owned[G.pick(cand, r)] = i;
    });
    for (let i = 0; i < nNat; i++) {
      const gov = govs.splice(Math.floor(r() * govs.length), 1)[0];
      const provs = Object.keys(owned).filter((k) => owned[k] === i).map(Number);
      const n = Sim.createNation({ name: G.World.placeName(r, used) + ' ' + G.pick(TYPES[gov], r), gov, provinces: provs, capital: caps[i], stance: stances[i], treasury: 6000 + r() * 4000, stock: { u_inf: 22 + Math.floor(r() * 10) } });
      n.policy.nukePolicy = gov === 'fascist' || gov === 'junta' ? 'firstStrike' : 'retaliation';
      n.policy.focus = G.pick(Object.keys(G.FOCUS), r);
      n.policy.doctrine = G.pick(Object.keys(G.DOCTRINES), r);
      // 초기 기술 랜덤 연구
      for (let k = 0; k < 6 + Math.floor(r() * 6); k++) { const c = G.TECHS.filter((t) => t.tier <= 3 && Sim.techAvail(n, t.id)); if (c.length) n.techs[G.pick(c, r).id] = true; }
      n._eff = null;
      Sim.autoProd(n);
      n.stability = G.GOVS[gov].stab + 5;
    }
    Sim.alive().forEach((a) => Sim.alive().forEach((b) => { if (a !== b) a.rel[b.id] = Math.round(r() * 40 - 20); }));
    Sim.log('세계가 생성되었습니다. ' + nNat + '개 국가와 ' + S.provinces.filter((p) => p.owner < 0).length + '개의 무주지.', 'major');
    G.World.ownerDirty = true;
  };

  // ---------------------------------------------------------------- 하루 진행
  // 도시 발전 단계: 국가 기술 시대 + 인프라 + 인구 + 수도
  Sim.devOf = (p) => { const n = Sim.N(p.owner); if (!n) return p.infra > 1.3 ? 1 : 0; return G.clamp(Math.round(G.era(n) * 1.1 + (p.infra - 1) * 1.6 + (p.pop > 1500 ? 0.5 : 0) + (n.capital === p.id ? 0.8 : 0) + 0.6), 0, Math.min(5, G.era(n) + 2)); };
  Sim.updateDev = function () { for (const p of G.S.provinces) { const d = Sim.devOf(p); if (p.dev !== d) { if (p.dev !== undefined && d > p.dev && Sim.N(p.owner)) Sim.log('🏙 ' + p.name + '이(가) 발전했습니다 (' + d + '단계)', 'info', [p.owner]); p.dev = d; } if (G.World.applyDev) G.World.applyDev(p.id, p.dev); } };
  // ---------------------------------------------------------------- 기지 (원하는 위치에 건설)
  Sim.bases = (n) => (n.bases = n.bases || []);
  Sim.baseCount = (n, type) => Sim.bases(n).filter((b) => b.type === type && !b.down).length;
  Sim.baseCheck = function (n, type, x, y) {
    const T0 = G.BASE_TYPES[type], Wd = G.World;
    if (!T0) return '기지 종류 오류';
    if (!n.techs[T0.tech]) return G.TECH[T0.tech].name + ' 기술이 필요합니다.';
    if (!(x > 300 && y > 300 && x < Wd.PW - 300 && y < Wd.PH - 300)) return '맵 가장자리에는 지을 수 없습니다.';
    if (Sim.bases(n).length >= 14) return '기지는 최대 14곳까지 지을 수 있습니다.';
    const pid = Wd.provAt(x, y), pr = G.S.provinces[pid];
    if (T0.water) {
      if (!Wd.isWater(x, y)) return '해양 기지는 바다(해안 근처)에 지어야 합니다.';
      if (!Wd.nearWater(x, y, 10) || Wd.ground(x, y) < -400) return '너무 깊습니다 — 해안 가까운 바다를 고르세요.';
      let land = null; for (let r = 50; r < 1200 && !land; r += 50) for (let k = 0; k < 16; k++) { const a = (k / 16) * 6.283, px = x + Math.cos(a) * r, py = y + Math.sin(a) * r; if (!Wd.isWater(px, py)) { land = Wd.provAt(px, py); break; } }
      if (land === null || G.S.provinces[land].owner !== n.id) return '자국 해안 1.2km 이내 바다여야 합니다.';
    } else {
      if (!pr || pr.owner !== n.id) return '자국 영토 안에만 지을 수 있습니다.';
      if (Wd.isWater(x, y)) return '육지에 지어야 합니다.';
      const c = Wd.cities[pid]; if (Math.hypot(c.px - x, c.py - y) < c.rr * Wd.T + 60) return '도심과 너무 가깝습니다 — 도시 밖에 지으세요.';
    }
    for (const m of Sim.alive()) for (const b of Sim.bases(m)) if (Math.hypot(b.x - x, b.y - y) < 500) return '다른 기지와 너무 가깝습니다 (500m 이상).';
    return null;
  };
  Sim.buildBase = function (n, type, x, y, opts) {
    const e = Sim.baseCheck(n, type, x, y); if (e) return e;
    const T0 = G.BASE_TYPES[type];
    if (n.treasury < T0.cost) return '국고 부족 ($' + G.fmt(T0.cost) + ' 필요)';
    n.treasury -= T0.cost;
    G.S.baseSeq = (G.S.baseSeq || 0) + 1;
    const pr = G.S.provinces[G.World.provAt(x, y)];
    const b = { id: G.S.baseSeq, type, x: Math.round(x), y: Math.round(y), name: (opts && opts.name) || (pr ? pr.name : '') + ' ' + T0.name, secret: !!(opts && opts.secret && n.techs.bas_secret), down: false, built: G.S.day };
    Sim.bases(n).push(b);
    Sim.log((b.secret ? '🕵 ' : T0.icon + ' ') + n.name + '이(가) ' + (b.secret ? '비밀 ' : '') + T0.name + '을(를) 건설했습니다' + (b.secret ? '' : ' — ' + b.name), b.secret ? 'info' : 'info', [n.id]);
    return null;
  };
  Sim.baseAI = function (n) {
    if ((G.S.day + n.id * 3) % 25 !== 0 || n.treasury < 60000 || Sim.bases(n).length >= 6) return;
    const types = Object.keys(G.BASE_TYPES).filter((t) => n.techs[G.BASE_TYPES[t].tech] && t !== 'fleet' && Sim.baseCount(n, t) < (t === 'fort' ? 3 : 1));
    if (!types.length) return;
    const type = G.pick(types), ps = Sim.provsOf(n.id); if (!ps.length) return;
    for (let k = 0; k < 20; k++) {
      const c = G.World.cities[G.pick(ps).id], a = Math.random() * 6.283, d = c.rr * G.World.T + 250 + Math.random() * 900;
      let x = c.px + Math.cos(a) * d, y = c.py + Math.sin(a) * d;
      if (G.BASE_TYPES[type].water) { const w = G.World.randomWater ? G.World.randomWater(c.px, c.py, 300, 1200) : null; if (!w) continue; x = w.x; y = w.y; }
      if (!Sim.buildBase(n, type, x, y, { secret: n.techs.bas_secret && Math.random() < 0.3 })) return;
    }
  };
  Sim.day = function (offline) {
    const S = G.S;
    S.day++;
    for (const n of Sim.alive()) Sim.economy(n);
    Sim.wars();
    for (const n of Sim.alive()) { Sim.ai(n); if (Sim.auto(n, 'autoProduction')) Sim.baseAI(n); }
    for (const n of Sim.alive()) for (const b of Sim.bases(n)) { if (b.down && S.day - b.downDay >= 10) { b.down = false; Sim.log('🏗 ' + n.name + '의 ' + b.name + ' 재건 완료', 'info', [n.id]); } const pr = S.provinces[G.World.provAt(b.x, b.y)]; if (!G.BASE_TYPES[b.type].water && pr && pr.owner !== n.id && pr.owner >= 0) { const nn = Sim.N(pr.owner); n.bases = n.bases.filter((q) => q !== b); if (nn) { Sim.bases(nn).push(b); Sim.log('🏴 ' + nn.name + '이(가) ' + n.name + '의 ' + b.name + '을(를) 점령했습니다!', 'war', [n.id, nn.id]); } } }
    Sim.politics();
    Sim.space();
    Sim.allianceAI();
    Sim.updateDev();
    Sim.invasionDay();
    // 파괴된 건물 복구: 소유국이 국고로 재건 (무주지는 천천히 자연 복구)
    if (S.destroyed && S.destroyed.length) {
      const W0 = G.World, keep = [], rebuilt = {};
      for (const i of S.destroyed) {
        const pr = S.provinces[W0.prov[i]], n = pr ? Sim.N(pr.owner) : null;
        const atWar = n && Sim.warsOf(n.id).some(() => true) && pr.control < 60;
        const chance = n ? (atWar ? 0.05 : 0.22) * (n.techs.ind_auto ? 1.5 : 1) * (n.techs.fut_megastruct ? 2 : 1) : 0.04;
        if (Math.random() < chance && (!n || n.treasury > 50)) { if (n) n.treasury -= 25 + (W0.bht0 ? W0.bht0[i] : 10) * 2; rebuilt[pr ? pr.id : -1] = (rebuilt[pr ? pr.id : -1] || 0) + 1; if (H().rebuild) H().rebuild(i); }
        else keep.push(i);
      }
      S.destroyed = keep;
      const tot = Object.values(rebuilt).reduce((a, b) => a + b, 0);
      if (tot > 30) for (const pid in rebuilt) if (rebuilt[pid] > 15 && S.provinces[pid]) Sim.log('🏗 ' + S.provinces[pid].name + '에서 무너진 건물 ' + rebuilt[pid] + '채를 재건했습니다.', 'info', [S.provinces[pid].owner]);
    }
    for (const n of Sim.alive()) if (n.domes) { const mx = 15000 * Math.max(1, Sim.domeTier(n) - 2); for (const k in n.domes) n.domes[k] = Math.min(mx, n.domes[k] + mx * 0.3); }
    if (H().daily) H().daily(offline);
    for (const n of S.nations) if (!n.dead && !Sim.provsOf(n.id).length) Sim.kill(n);
  };

  Sim.economy = function (n) {
    const S = G.S, gov = G.GOVS[n.gov], eff = Sim.eff(n), pol = n.policy, cs = G.CONSCRIPT[pol.conscription];
    const provs = Sim.provsOf(n.id);
    if (!provs.length) return;
    const atWar = Sim.warsOf(n.id).length > 0;
    let gdp = 0, ic = 0, pop = 0;
    for (const p of provs) {
      const cf = 0.5 + 0.5 * p.control / 100;
      gdp += p.pop * 2 * (0.6 + 0.4 * p.infra) * cf * (p.id === n.capital ? 1.25 : 1);
      ic += p.pop * 0.025 * (0.5 + 0.5 * p.infra) * cf;
      pop += p.pop;
    }
    gdp *= (1 + eff.gdp) * gov.gdp * (1 + cs.gdp) * (atWar ? 0.95 : 1) * (1 + 0.08 * Math.min(4, Sim.baseCount(n, 'bank')));
    ic *= (1 + eff.ind) * gov.ind * (1 + 0.1 * Math.min(4, Sim.baseCount(n, 'factory')));
    const revenue = gdp * pol.tax * (1 + eff.tax);
    let upkeep = 0;
    for (const u in n.stock) upkeep += n.stock[u] * G.UNITS[u].cost * 0.003;
    const pool = Math.max(0, revenue - upkeep);
    n.treasury += revenue - upkeep;
    const b = pol.budget, bs = Math.max(100, b.mil + b.res + b.infra + b.welfare + b.security);
    const mil = (pool * b.mil) / bs, res = (pool * b.res) / bs, inf = (pool * b.infra) / bs, wel = (pool * b.welfare) / bs, sec = (pool * b.security) / bs;
    n.treasury -= res + inf + wel + sec;
    const rp = (3 + Math.sqrt(res) * 1.6) * (1 + eff.res) * gov.res * (1 + 0.15 * Math.min(4, Sim.baseCount(n, 'lab'))) * (n.techs.dd_time && n.tmRes > G.S.day ? 3 : 1);
    Sim.research(n, rp);
    const spent = Sim.produce(n, ic, mil);
    n.treasury -= spent;
    const welShare = b.welfare / bs, secShare = b.security / bs;
    // 잉여 국고 → 인프라 투자
    let invest = 0;
    if (n.treasury > 40000) { invest = (n.treasury - 40000) * 0.01; n.treasury -= invest; }
    for (const p of provs) {
      p.infra = G.clamp(p.infra + (inf + invest) / provs.length / (p.pop * 40 + 1) - 0.0004, 0.5, 3);
      p.pop *= 1 + 0.00015 + welShare * 0.0005 - (atWar ? 0.0001 : 0);
      p.control = Math.min(100, p.control + (atWar ? 0.6 : 3));
    }
    const manRate = cs.rate * (1 + eff.man) * gov.man;
    n.manpower = Math.min(pop * manRate * 2500, n.manpower + pop * manRate * 15);
    let occ = 0;
    for (const p of provs) { if (p.unrest > 0) { occ += p.unrest; p.unrest = Math.max(0, p.unrest - 0.25 - secShare); } }
    const over = Math.max(0, provs.length - 4) * 2.2;
    const target = gov.stab + eff.stab + welShare * 30 + secShare * 25 - Math.max(0, pol.tax - gov.maxTax) * 220 - n.weariness * 0.35 - cs.stab - (n.treasury < 0 ? 15 : 0) + n.stabMod - occ * 0.06 - over;
    n.stabMod *= 0.95;
    n.stability += (G.clamp(target, 0, 100) - n.stability) * 0.07;
    n.weariness = Math.max(0, n.weariness - (atWar ? 0 : 1.2));
    if (n.peaceCd > 0) n.peaceCd--;
    n.stats = { gdp, revenue, upkeep, rp, ic, mil, res, inf, wel, sec, pop, spent };
  };

  Sim.research = function (n, rp) {
    const q = n.rq;
    for (let i = q.length - 1; i >= 0; i--) if (n.techs[q[i]] || !G.TECH[q[i]]) q.splice(i, 1);
    if (!q.length && Sim.auto(n, 'autoResearch')) { const t = Sim.pickResearch(n); if (t) q.push(t); }
    let id = q.find((t) => Sim.techAvail(n, t));
    if (!id) { n.rpBank = Math.min(5000, n.rpBank + rp * 0.5); return; }
    n.rprog[id] = (n.rprog[id] || 0) + rp + n.rpBank;
    n.rpBank = 0;
    const T = G.TECH[id];
    if (n.rprog[id] >= T.cost) {
      n.rpBank = n.rprog[id] - T.cost;
      n.techs[id] = true;
      delete n.rprog[id];
      q.splice(q.indexOf(id), 1);
      n._eff = null;
      Sim.log(n.name + ' — 기술 연구 완료: ' + T.name + (T.unl.length ? ' (신규 장비 해금)' : ''), 'tech', [n.id]);
      if (T.unl.some((u) => G.UNITS[u]) && Sim.auto(n, 'autoProduction')) Sim.autoProd(n);
    }
  };

  Sim.pickResearch = function (n) {
    const fw = G.FOCUS[n.policy.focus].w;
    let best = null, bs = -1;
    for (const t of G.TECHS) {
      if (!Sim.techAvail(n, t.id)) continue;
      const s = ((fw[t.br] || 1) / (t.cost + 50)) * (0.75 + Math.random() * 0.5) * (t.br === 'nav' && !Sim.provsOf(n.id).some((p) => p.coastal) ? 0.2 : 1);
      if (s > bs) { bs = s; best = t.id; }
    }
    return best;
  };

  Sim.produce = function (n, ic, money) {
    const w = n.prodW;
    let tw = 0;
    for (const u in w) if (w[u] > 0 && Sim.unitAvail(n, u)) tw += w[u];
    if (!tw) return 0;
    let spent = 0;
    for (const u in w) {
      if (!(w[u] > 0) || !Sim.unitAvail(n, u)) continue;
      const U = G.UNITS[u], share = w[u] / tw;
      const prog = n.pprog[u] || 0;
      if (prog >= U.ic) { // 병력 부족으로 대기
        if (n.manpower >= U.man) { n.pprog[u] = prog - U.ic; n.manpower -= U.man; n.stock[u] = (n.stock[u] || 0) + 1; }
        continue;
      }
      const use = Math.min(ic * share, (money * share * U.ic) / U.cost);
      n.pprog[u] = prog + use;
      spent += (use * U.cost) / U.ic;
      while (n.pprog[u] >= U.ic && n.manpower >= U.man) { n.pprog[u] -= U.ic; n.manpower -= U.man; n.stock[u] = (n.stock[u] || 0) + 1; }
    }
    return spent;
  };

  Sim.autoProd = function (n) {
    const D = G.DOCTRINES[n.policy.doctrine].w, best = {}, second = {};
    for (const u of G.UNIT_ORDER) if (Sim.unitAvail(n, u)) { const c = G.UNITS[u].cat; if (best[c]) second[c] = best[c]; best[c] = u; }
    const coastal = Sim.provsOf(n.id).some((p) => p.coastal);
    const w = {};
    for (const c in best) {
      let wt = D[c] || 0;
      if (c === 'nav' && !coastal) wt = 0;
      if (c === 'nuke' && n.policy.nukePolicy === 'never') wt = 0;
      w[best[c]] = wt;
      if (second[c] && (c === 'inf' || c === 'arm')) w[second[c]] = wt * 0.3;
    }
    n.prodW = w;
  };

  Sim.power = function (n) {
    if (n._pw && n._pwDay === G.S.day) return n._pw;
    const eff = Sim.eff(n), gov = G.GOVS[n.gov], base = (1 + eff.pow) * gov.pow;
    const p = { atk: 0, def: 0, air: 0, airAtk: 0, aa: 0, nav: 0, nukes: 0, msl: 0, total: 0 };
    for (const u in n.stock) {
      const c = n.stock[u];
      if (c <= 0) continue;
      const U = G.UNITS[u], m = base * (1 + (eff[U.pk] || 0));
      if (U.cat === 'air' || U.cat === 'cas') { p.air += c * U.air * m; p.airAtk += c * U.atk * m; } else p.atk += c * U.atk * m;
      p.def += c * U.def * m;
      p.aa += c * U.aa * m * (1 + eff.aa);
      p.nav += c * U.nav * m;
      if (U.cat === 'nuke') p.nukes += Math.floor(c);
      if (U.cat === 'msl') p.msl += Math.floor(c);
    }
    p.total = p.atk + p.def + p.air * 1.5 + p.airAtk + p.aa + p.nav * 0.5;
    n._pw = p; n._pwDay = G.S.day;
    return p;
  };

  Sim.attrit = function (n, frac) {
    let lost = 0;
    for (const u in n.stock) {
      const U = G.UNITS[u];
      if (U.cat === 'msl' || U.cat === 'nuke') continue;
      const f = frac * (U.cat === 'air' ? 0.5 : U.cat === 'nav' ? 0.25 : 1);
      const d = n.stock[u] * f;
      n.stock[u] -= d;
      lost += d * U.man;
    }
    n._pw = null;
    n.weariness += lost / 2500;
    return lost;
  };

  // ---------------------------------------------------------------- 전쟁
  Sim.declareWar = function (a, b, reason, noChain) {
    if (Sim.atWar(a.id, b.id) || a === b) return;
    if (Sim.allied(a.id, b.id)) return;
    G.S.wars.push({ a: a.id, b: b.id, start: G.S.day });
    a.rel[b.id] = Math.min(a.rel[b.id] || 0, -60); b.rel[a.id] = Math.min(b.rel[a.id] || 0, -60);
    b.stabMod += 5; a.stabMod -= 3;
    G.S.peaceOffers = G.S.peaceOffers.filter((o) => !((o.from === a.id && o.to === b.id) || (o.from === b.id && o.to === a.id)));
    Sim.log('⚔ ' + a.name + '이(가) ' + b.name + '에 선전포고! ' + (reason || ''), 'war', [a.id, b.id]);
    // 연합: 공격받은 쪽 동맹국 자동 참전 (상호 방위)
    if (!noChain) {
      const al = Sim.allianceOf(b.id);
      if (al) for (const mid of al.members) {
        const m = Sim.N(mid);
        if (!m || m.dead || mid === b.id || mid === a.id || Sim.atWar(mid, a.id)) continue;
        if (m.leaderPid && !m.policy.autoDiplomacy) { Sim.log('📯 ' + al.name + ' 동맹국 ' + b.name + '이(가) 공격받았습니다! 외교 탭에서 참전할 수 있습니다.', 'war', [mid]); continue; }
        Sim.declareWar(m, a, '(' + al.name + ' 상호 방위 조약)', true);
      }
    }
  };
  Sim.makePeace = function (w, msg) {
    const i = G.S.wars.indexOf(w);
    if (i < 0) return;
    G.S.wars.splice(i, 1);
    const A = Sim.N(w.a), B = Sim.N(w.b);
    A.rel[B.id] = -20; B.rel[A.id] = -20;
    A.peaceCd = 60; B.peaceCd = 60;
    G.S.peaceOffers = G.S.peaceOffers.filter((o) => !((o.from === w.a && o.to === w.b) || (o.from === w.b && o.to === w.a)));
    Sim.log('🕊 ' + A.name + '와(과) ' + B.name + ' 강화 조약 체결. ' + (msg || ''), 'war', [w.a, w.b]);
  };

  Sim.fronts = function () {
    const S = G.S, out = [];
    for (const w of S.wars) {
      for (const pa of Sim.provsOf(w.a)) for (const q of W().adj[pa.id]) { const pb = S.provinces[q]; if (pb.owner === w.b) out.push({ w, pa, pb }); }
    }
    return out;
  };

  Sim.wars = function () {
    const S = G.S, fronts = Sim.fronts(), fc = {};
    const pri = (N, pid) => G.clamp(N.frontPri[pid] || 1, 0.2, 3);
    for (const f of fronts) { fc[f.w.a] = (fc[f.w.a] || 0) + pri(Sim.N(f.w.a), f.pa.id); fc[f.w.b] = (fc[f.w.b] || 0) + pri(Sim.N(f.w.b), f.pb.id); }
    const posture = (N, pid) => ({ attack: [1.35, 0.9], hold: [0.15, 1.25] }[N.frontPosture[pid]] || [1, 1]);
    const bonus = (nid, a, b) => { const fb = H().frontBonus; if (!fb) return { air: 0, atk: 0 }; const x = fb(nid, a), y = fb(nid, b); return { air: x.air + y.air, atk: x.atk + y.atk }; };
    for (const f of fronts) {
      const { w, pa, pb } = f;
      if (pa.owner !== w.a || pb.owner !== w.b) continue;
      const A = Sim.N(w.a), B = Sim.N(w.b);
      if (A.dead || B.dead) continue;
      const PA = Sim.power(A), PB = Sim.power(B), sA = pri(A, pa.id) / fc[A.id], sB = pri(B, pb.id) / fc[B.id];
      const bA = bonus(A.id, pa.id, pb.id), bB = bonus(B.id, pa.id, pb.id);
      const airA = PA.air * sA + bA.air, airB = PB.air * sB + bB.air;
      const supA = airA / (airA + airB + PB.aa * sB * 0.6 + 1), supB = airB / (airB + airA + PA.aa * sA * 0.6 + 1);
      const stA = G.STANCES[A.policy.stance], stB = G.STANCES[B.policy.stance], poA = posture(A, pa.id), poB = posture(B, pb.id);
      const offA = ((PA.atk + PA.airAtk * supA * 1.5 + (pb.coastal ? PA.nav * 0.3 : 0)) * sA * stA.off + bA.atk * supA) * poA[0];
      const offB = ((PB.atk + PB.airAtk * supB * 1.5 + (pa.coastal ? PB.nav * 0.3 : 0)) * sB * stB.off + bB.atk * supB) * poB[0];
      const fort = (p, N) => (1 + p.infra * 0.15 + (N.capital === p.id ? 0.5 : 0)) * (1 - (p.unrest || 0) / 250);
      const defA = ((PA.def + PA.airAtk * supA * 0.4) * sA * stA.def + pa.pop * 0.03 + 5) * fort(pa, A) * poA[1];
      const defB = ((PB.def + PB.airAtk * supB * 0.4) * sB * stB.def + pb.pop * 0.03 + 5) * fort(pb, B) * poB[1];
      const rA = offA / defB, rB = offB / defA;
      if (rA > 1) pb.control -= Math.min(4, (rA - 1) * 2);
      if (rB > 1) pa.control -= Math.min(4, (rB - 1) * 2);
      Sim.attrit(A, 0.006 * sA * G.clamp(offB / (offA + defA * 0.3 + 1), 0.3, 3));
      Sim.attrit(B, 0.006 * sB * G.clamp(offA / (offB + defB * 0.3 + 1), 0.3, 3));
      A.weariness += 0.25 * sA; B.weariness += 0.25 * sB;
      // 미사일 공격
      for (const [X, Y, tp] of [[A, B, pb], [B, A, pa]]) {
        if (X.policy.stance === 'pacifist' || X.policy.stance === 'defensive') continue;
        for (const m of ['u_cm', 'u_bm']) if ((X.stock[m] || 0) >= 1 && Math.random() < 0.3) {
          X.stock[m] -= 1; tp.control -= G.UNITS[m].strike * 0.15; Sim.attrit(Y, 0.002);
          if (H().onStrike && Math.random() < 0.5) H().onStrike(tp, m, X.id);
          break;
        }
      }
      if (pb.control <= 0) Sim.transfer(pb, A.id, 'war');
      else if (pa.control <= 0) Sim.transfer(pa, B.id, 'war');
    }
    // 강화
    for (const w of S.wars.slice()) {
      const A = Sim.N(w.a), B = Sim.N(w.b), dur = S.day - w.start;
      if (A.dead || B.dead) { Sim.makePeace(w); continue; }
      const aiA = Sim.auto(A, 'autoDiplomacy'), aiB = Sim.auto(B, 'autoDiplomacy');
      const wear = Math.max(A.weariness, B.weariness);
      if (aiA && aiB) {
        const p = (wear - 45) * 0.002 + (dur > 160 ? 0.01 : 0);
        if (dur > 20 && Math.random() < p) Sim.makePeace(w, '양국 모두 전쟁에 지쳤습니다.');
      } else {
        const ai = aiA ? A : aiB ? B : null, pl = ai === A ? B : A;
        if (ai && dur > 20 && ai.weariness > 45 && Math.random() < 0.03 && !S.peaceOffers.some((o) => o.from === ai.id && o.to === pl.id)) {
          S.peaceOffers.push({ from: ai.id, to: pl.id, day: S.day });
          Sim.log('📜 ' + ai.name + '이(가) ' + pl.name + '에 강화를 제안했습니다. (외교 탭에서 수락 가능)', 'war', [ai.id, pl.id]);
        }
      }
    }
    S.peaceOffers = S.peaceOffers.filter((o) => S.day - o.day < 30 && Sim.atWar(o.from, o.to));
  };

  Sim.transfer = function (p, newOwner, reason) {
    const S = G.S, old = p.owner;
    if (old === newOwner) return;
    p.owner = newOwner; p.control = 35; p.pop *= reason === 'war' ? 0.93 : 1;
    p.unrest = reason === 'war' ? 70 : reason === 'annex' ? 25 : 0;
    if (p.core === undefined) p.core = old;
    W().ownerDirty = true;
    const on = Sim.N(old), nn = Sim.N(newOwner);
    if (on) { on.stabMod -= 6; if (on.capital === p.id) { const rest = Sim.provsOf(old).sort((a, b) => b.pop - a.pop); on.capital = rest.length ? rest[0].id : -1; on.stabMod -= 15; Sim.log('🏛 ' + on.name + '의 수도 ' + p.name + '이(가) 함락되었습니다!' + (rest.length ? ' 정부가 ' + rest[0].name + '(으)로 피난했습니다.' : ''), 'major', Sim.alive().map((x) => x.id)); } }
    const mine = [old, newOwner];
    if (reason === 'war') Sim.log('🏴 ' + p.name + ' 함락! ' + (on ? on.name : '무주지') + ' → ' + (nn ? nn.name : '무주지'), 'war', mine);
    else if (reason === 'annex') Sim.log('📌 ' + (nn ? nn.name : '') + '이(가) 무주지 ' + p.name + '을(를) 병합했습니다.', 'info', mine);
    if (H().onTransfer) H().onTransfer(p, old, newOwner);
    if (on && !Sim.provsOf(old).length) Sim.kill(on, nn);
  };

  Sim.kill = function (n, by) {
    if (n.dead) return;
    n.dead = true;
    G.S.wars.filter((w) => w.a === n.id || w.b === n.id).forEach((w) => G.S.wars.splice(G.S.wars.indexOf(w), 1));
    Sim.log('☠ ' + n.name + '이(가) 멸망했습니다' + (by ? ' (' + by.name + '에 의해)' : '') + '.', 'major', [n.id]);
    n.leaderPid = null;
    if (H().onNationDied) H().onNationDied(n);
  };

  Sim.nuke = function (att, prov) {
    const S = G.S, tgt = Sim.N(prov.owner);
    const k = (prov._jugg ? ['u_juggernaut'] : ['u_icbm', 'u_nukem', 'u_ssbn', 'u_nuke']).find((u) => (att.stock[u] || 0) >= 1);
    delete prov._jugg;
    if (!k || !tgt) return false;
    if (k !== 'u_ssbn') att.stock[k] -= 1; else att.stock[k] -= 0.34;
    const teff = Sim.eff(tgt), aeff = Sim.eff(att);
    const mine = [att.id, tgt.id];
    if (Sim.domeHit(tgt, prov.id, k === 'u_juggernaut' ? 30000 : 12000, k === 'u_juggernaut')) { Sim.log('🛡 ' + tgt.name + '의 ' + prov.name + ' 기지 방어막이 ' + att.name + '의 ' + G.UNITS[k].name + '을(를) 막아냈습니다!', 'major', Sim.alive().map((x) => x.id)); return true; }
    if (tgt.techs.fut_gravsat && Math.random() < (k === 'u_juggernaut' ? 0.2 : 0.3)) { Sim.log('🛰 ' + tgt.name + '의 반중력 위성 방어막이 ' + att.name + '의 ' + G.UNITS[k].name + '을(를) 흡수했습니다!', 'major', Sim.alive().map((x) => x.id)); return true; }
    const jg = k === 'u_juggernaut';
    if (k !== 'u_nuke' && !jg && Math.random() < teff.nukeDef * 0.6) {
      Sim.log('🛡 ' + tgt.name + '이(가) ' + att.name + '의 핵미사일을 요격했습니다!', 'major', mine);
      return true;
    }
    const pow = (1 + aeff.nukePow) * (jg ? 2.5 : 1), def = 1 - Math.min(0.6, teff.nukeDef * 0.5) * (jg ? 0.5 : 1);
    prov.pop *= Math.max(0.05, 1 - 0.55 * pow * def);
    prov.pop = Math.max(20, prov.pop);
    prov.control -= 70 * def;
    prov.infra = Math.max(0.5, prov.infra - 1);
    Sim.attrit(tgt, 0.12 * pow * def);
    tgt.stabMod -= 15; att.stabMod -= 10;
    tgt.nukedBy[att.id] = true;
    Sim.alive().forEach((n) => { if (n !== att) n.rel[att.id] = Math.max(-100, (n.rel[att.id] || 0) - 50); });
    Sim.log((jg ? '⚡ ' + att.name + '이(가) ' + tgt.name + '의 ' + prov.name + '에 저거넛 캐논을 발사했습니다! 도시가 증발했습니다.' : '☢ ' + att.name + '이(가) ' + tgt.name + '의 ' + prov.name + '에 핵공격을 감행했습니다!'), 'major', Sim.alive().map((x) => x.id));
    if (H().onNuke) H().onNuke(prov, jg);
    if (prov.control <= 0) Sim.transfer(prov, att.id, 'war');
    return true;
  };

  Sim.STRIKE_UNITS = ['u_cm', 'u_bm', 'u_hyper', 'u_orbital'];
  Sim.missileStrike = function (att, prov, want) {
    const k = want && Sim.STRIKE_UNITS.includes(want) ? ((att.stock[want] || 0) >= 1 ? want : null) : Sim.STRIKE_UNITS.find((u) => (att.stock[u] || 0) >= 1);
    const tgt = Sim.N(prov.owner);
    if (!k || !tgt) return '사용 가능한 미사일이 없습니다. (순항/탄도 미사일·궤도 폭격 생산 필요)';
    att.stock[k] -= 1;
    const U = G.UNITS[k], teff = Sim.eff(tgt);
    if (Sim.domeHit(tgt, prov.id, U.strike * 60)) { Sim.log('🛡 ' + tgt.name + '의 ' + prov.name + ' 기지 방어막이 ' + att.name + '의 ' + U.name + '을(를) 막아냈습니다.', 'war', [att.id, tgt.id]); return null; }
    if (tgt.techs.fut_gravsat && Math.random() < 0.35) { Sim.log('🛰 ' + tgt.name + '의 반중력 위성이 ' + att.name + '의 ' + U.name + '을(를) 흡수했습니다.', 'war', [att.id, tgt.id]); return null; }
    if (k !== 'u_orbital' && Math.random() < (k === 'u_hyper' ? 0.15 : 1) * Math.min(0.6, Sim.power(tgt).aa / 30000 + teff.nukeDef * 0.3)) { Sim.log('🛡 ' + tgt.name + '이(가) ' + att.name + '의 ' + U.name + '을(를) 요격했습니다.', 'war', [att.id, tgt.id]); return null; }
    prov.control -= U.strike * 0.25; prov.infra = Math.max(0.5, prov.infra - U.strike / 400);
    Sim.attrit(tgt, U.strike / 6000); tgt.stabMod -= 2;
    Sim.log('🚀 ' + att.name + '의 ' + U.name + '이(가) ' + prov.name + '을(를) 타격했습니다!', 'war', [att.id, tgt.id]);
    if (H().onStrike) H().onStrike(prov, k);
    if (prov.control <= 0) Sim.transfer(prov, att.id, 'war');
    return null;
  };

  // ---------------------------------------------------------------- 연합 (동맹 블록)
  Sim.alliances = () => (G.S.alliances = G.S.alliances || []);
  Sim.allianceOf = (nid) => Sim.alliances().find((a) => a.members.includes(nid)) || null;
  Sim.allied = (a, b) => { const x = Sim.allianceOf(a); return !!(x && x.members.includes(b)); };
  Sim.createAlliance = function (founder, name) {
    if (Sim.allianceOf(founder.id)) return '이미 연합에 가입되어 있습니다.';
    const al = { id: (G.S.allianceSeq = (G.S.allianceSeq || 0) + 1), name: String(name || founder.name + ' 연합').slice(0, 24), members: [founder.id], leader: founder.id, founded: G.S.day };
    Sim.alliances().push(al);
    Sim.log('🤝 ' + al.name + ' 창설 (맹주: ' + founder.name + ')', 'major', [founder.id]);
    return null;
  };
  Sim.joinAlliance = function (n, al) {
    if (Sim.allianceOf(n.id)) return '이미 연합에 가입되어 있습니다.';
    if (al.members.some((m) => Sim.atWar(m, n.id))) return '연합 회원국과 전쟁 중입니다.';
    al.members.push(n.id);
    al.members.forEach((m) => { if (m !== n.id) { const x = Sim.N(m); x.rel[n.id] = Math.max(x.rel[n.id] || 0, 50); n.rel[m] = Math.max(n.rel[m] || 0, 50); } });
    Sim.log('🤝 ' + n.name + '이(가) ' + al.name + '에 가입했습니다. (' + al.members.length + '개국)', 'major', al.members);
    return null;
  };
  Sim.leaveAlliance = function (n) {
    const al = Sim.allianceOf(n.id);
    if (!al) return;
    al.members = al.members.filter((m) => m !== n.id);
    Sim.log('💔 ' + n.name + '이(가) ' + al.name + '에서 탈퇴했습니다.', 'major', al.members.concat([n.id]));
    if (al.leader === n.id) al.leader = al.members[0];
    if (al.members.length < 2) { G.S.alliances = Sim.alliances().filter((x) => x !== al); if (al.members.length) Sim.log('🤝 ' + al.name + ' 해체', 'major', al.members); }
  };
  // 초대 수락 판단 (AI)
  Sim.wouldJoin = function (n, al) {
    if (Sim.allianceOf(n.id) || al.members.length >= 5) return false;
    const rel = al.members.reduce((s, m) => s + (n.rel[m] || 0), 0) / al.members.length;
    const commonFoe = Sim.warsOf(n.id).some((w) => al.members.some((m) => Sim.atWar(m, Sim.enemyOf(w, n.id))));
    const threat = Sim.alive().some((x) => !al.members.includes(x.id) && x !== n && Sim.power(x).total > Sim.power(n).total * 1.5 && G.World.adj && Sim.provsOf(x.id).some((p) => G.World.adj[p.id].some((q) => G.S.provinces[q].owner === n.id)));
    return rel + (commonFoe ? 40 : 0) + (threat ? 20 : 0) > 40;
  };
  Sim.allianceAI = function () {
    if (G.S.day % 7) return;
    for (const n of Sim.alive()) {
      if (!Sim.auto(n, 'autoDiplomacy') || Math.random() > 0.3) continue;
      const mine = Sim.allianceOf(n.id);
      if (!mine) {
        const cands = Sim.alliances().filter((al) => Sim.wouldJoin(n, al));
        if (cands.length) { Sim.joinAlliance(n, G.pick(cands)); continue; }
        if (Math.random() < 0.25 && Sim.alliances().length < 6) {
          const partner = Sim.alive().filter((x) => x !== n && !Sim.allianceOf(x.id) && !x.leaderPid && (n.rel[x.id] || 0) > -5 && !Sim.atWar(n.id, x.id)).sort((a, b) => (n.rel[b.id] || 0) - (n.rel[a.id] || 0))[0];
          if (partner) { Sim.createAlliance(n, n.name.split(' ')[0] + '-' + partner.name.split(' ')[0] + ' 조약기구'); Sim.joinAlliance(partner, Sim.allianceOf(n.id)); }
        }
      } else if (Sim.alliances().length && mine.members.some((m) => Sim.atWar(m, n.id))) Sim.leaveAlliance(n);
    }
    G.S.alliances = Sim.alliances().filter((al) => { al.members = al.members.filter((m) => Sim.N(m) && !Sim.N(m).dead); return al.members.length >= 2; });
  };

  // ---------------------------------------------------------------- 우주: 외계 제국 원정
  Sim.alien = () => (G.S.alien = G.S.alien || { name: G.ALIEN.name, hp: G.ALIEN.hp, maxHp: G.ALIEN.hp, fallen: false, raids: {} });
  Sim.spacePower = (n) => { let s = 0; const e = Sim.eff(n); for (const u in n.stock) s += (n.stock[u] || 0) * (G.UNITS[u].space || 0); return s * (1 + e.pow); };
  Sim.space = function () {
    const A = Sim.alien();
    if (A.fallen) return;
    for (const n of Sim.alive()) {
      if (!n.techs.spc_xeno) continue;
      if (!n.expedition && Sim.auto(n, 'autoDiplomacy') && Sim.spacePower(n) > 4000 && Math.random() < 0.05) { n.expedition = true; Sim.log('🚀 ' + n.name + '이(가) ' + A.name + '에 대한 우주 원정을 개시했습니다!', 'major', Sim.alive().map((x) => x.id)); }
      if (!n.expedition) continue;
      const sp = Sim.spacePower(n);
      const dmg = sp * (0.8 + Math.random() * 0.4);
      A.hp -= dmg;
      n.spaceDmg = (n.spaceDmg || 0) + dmg;
      // 외계 제국 반격: 우주 함대 손실 + 지상 습격
      for (const u in n.stock) if (G.UNITS[u].space) n.stock[u] *= 0.985;
      A.raids[n.id] = (A.raids[n.id] || 0) + 1;
      if (Math.random() < 0.15) { const ps = Sim.provsOf(n.id); if (ps.length) { const p = G.pick(ps); p.control -= 8; p.infra = Math.max(0.5, p.infra - 0.05); Sim.log('👽 ' + A.name + ' 함대가 ' + n.name + '의 ' + p.name + '을(를) 궤도 폭격했습니다!', 'war', [n.id]); } }
      if (sp < 100) { n.expedition = false; Sim.log('🛰 ' + n.name + '의 우주 함대가 전멸해 원정이 중단되었습니다.', 'major', [n.id]); }
      if (A.hp <= 0) {
        A.fallen = true; A.hp = 0; A.fallenBy = n.id; A.fallenDay = G.S.day;
        n.rpBank = (n.rpBank || 0) + 60000; n.stabMod += 25;
        Sim.alive().forEach((x) => { x.expedition = false; });
        Sim.log('🌌 ' + n.name + '이(가) ' + A.name + '을(를) 몰락시켰습니다! 외계 기술이 지구에 전해져 미래 과학 연구가 가능해졌습니다.', 'major', Sim.alive().map((x) => x.id));
        return;
      }
    }
  };

  // ---------------------------------------------------------------- AI
  Sim.ai = function (n) {
    const S = G.S;
    if (Sim.auto(n, 'autoProduction') && (S.day + n.id) % 10 === 0) Sim.autoProd(n);
    // 세력 균형: 패권국 견제
    if ((S.day + n.id) % 5 === 0) {
      const all = Sim.alive(), hg = all.reduce((a, b) => (Sim.power(a).total > Sim.power(b).total ? a : b));
      const share = Sim.provsOf(hg.id).length / S.provinces.length;
      if (hg !== n && share > 0.22) {
        n.rel[hg.id] = Math.max(-100, (n.rel[hg.id] || 0) - 2);
        if (Sim.auto(n, 'autoDiplomacy') && !Sim.atWar(n.id, hg.id) && Sim.warsOf(hg.id).length && n.policy.stance !== 'pacifist' && n.peaceCd <= 0 && Math.random() < 0.15) Sim.declareWar(n, hg, '(패권국 견제 동맹 참전)');
      }
    }
    if (!n.leaderPid && (S.day + n.id * 3) % 15 === 0) Sim.aiPolicy(n);
    if (!Sim.auto(n, 'autoDiplomacy')) return;
    const st = G.STANCES[n.policy.stance], my = Sim.power(n), wars = Sim.warsOf(n.id);
    // 선전포고
    const sprawl = Sim.provsOf(n.id).length;
    if (st.war > 0 && wars.length < 2 && n.peaceCd <= 0 && Math.random() < st.war * (sprawl > 12 ? 0.25 : 1) && !(sprawl > 18 && n.stability < 60)) {
      const nb = new Set();
      Sim.provsOf(n.id).forEach((p) => W().adj[p.id].forEach((q) => { const o = S.provinces[q].owner; if (o >= 0 && o !== n.id) nb.add(o); }));
      const ratio = n.policy.stance === 'aggressive' ? 0.95 : 0.6;
      const blocP = (x) => { const al = Sim.allianceOf(x.id); return al ? al.members.reduce((s, m) => s + Sim.power(Sim.N(m)).total, 0) : Sim.power(x).total; };
      const c = [...nb].map(Sim.N).filter((t) => !t.dead && !Sim.atWar(n.id, t.id) && !Sim.allied(n.id, t.id) && (n.rel[t.id] || 0) < 25 && t.peaceCd <= 0 && blocP(t) < blocP(n) * ratio);
      if (c.length) Sim.declareWar(n, G.pick(c), '');
    }
    // 무주지 병합
    if (n.policy.stance !== 'pacifist' && n.treasury > 9000 && Math.random() < 0.015) {
      const c = [];
      Sim.provsOf(n.id).forEach((p) => W().adj[p.id].forEach((q) => { if (S.provinces[q].owner === -1) c.push(S.provinces[q]); }));
      if (c.length) { n.treasury -= 6000; Sim.transfer(G.pick(c), n.id, 'annex'); }
    }
    // 핵 사용
    if (my.nukes > 0 && n.policy.nukePolicy !== 'never') for (const w of wars) {
      const e = Sim.N(Sim.enemyOf(w, n.id));
      const retal = n.nukedBy[e.id];
      const first = n.policy.nukePolicy === 'firstStrike' && Sim.power(e).total > my.total * 1.4 && Math.random() < 0.02;
      if (retal && Math.random() < 0.15 || first) {
        const tps = Sim.provsOf(e.id);
        if (tps.length) { Sim.nuke(n, tps.sort((a, b) => b.pop - a.pop)[0]); if (retal) delete n.nukedBy[e.id]; }
        break;
      }
    }
    // 관계 변화
    for (const k in n.rel) { const v = n.rel[k]; n.rel[k] = Sim.atWar(n.id, +k) ? Math.max(-100, v - 0.5) : v + (v < 0 ? 0.3 : -0.1); }
  };

  Sim.aiPolicy = function (n) {
    const p = n.policy, gov = G.GOVS[n.gov], atWar = Sim.warsOf(n.id).length > 0;
    if (n.stability < 40 || n.treasury > 80000) p.tax = Math.max(0.12, p.tax - 0.02); else if (n.treasury < 3000 || atWar) p.tax = Math.min(gov.maxTax, p.tax + 0.02);
    const b = p.budget;
    if (atWar) Object.assign(b, { mil: 50, res: 18, infra: 8, welfare: 10, security: 10 });
    else Object.assign(b, { mil: 33, res: 25, infra: 13, welfare: 12, security: 9 });
    if (n.stability < 35) { b.welfare += 6; b.security += 6; b.mil -= 12; }
    p.conscription = atWar && n.weariness < 40 ? 'extensive' : n.manpower < 2000 ? 'limited' : 'limited';
    if (atWar && Sim.power(n).total < 0.5 * Math.max(...Sim.warsOf(n.id).map((w) => Sim.power(Sim.N(Sim.enemyOf(w, n.id))).total))) p.conscription = 'total';
  };

  // ---------------------------------------------------------------- 정치
  Sim.politics = function () {
    const S = G.S;
    for (const n of Sim.alive()) {
      const gov = G.GOVS[n.gov], eff = Sim.eff(n), provs = Sim.provsOf(n.id);
      // 반란
      if (n.stability < 20 && provs.length >= 2 && Math.random() < (20 - n.stability) * 0.0022 * (1 - Math.min(0.8, eff.revRes))) {
        const cand = provs.filter((p) => p.id !== n.capital);
        if (cand.length) Sim.rebellion(n, G.pick(cand));
      }
      // 거대 제국 분리주의: 수도에서 먼 지역일수록 독립 위험
      if (provs.length > 7 && Math.random() < (provs.length - 7) * 0.0016 * (1 - Math.min(0.7, eff.revRes)) * (n.stability < 50 ? 1 : 0.35)) {
        const cap = G.World.cities[n.capital] || G.World.cities[provs[0].id];
        const far = provs.filter((p) => p.id !== n.capital).sort((a, b) => { const A = G.World.cities[a.id], B = G.World.cities[b.id]; return Math.hypot(B.x - cap.x, B.y - cap.y) - Math.hypot(A.x - cap.x, A.y - cap.y); });
        const p0 = far[Math.floor(Math.random() * Math.min(4, far.length))];
        const group = [p0.id].concat(G.World.adj[p0.id].filter((q) => S.provinces[q].owner === n.id && q !== n.capital && Math.random() < 0.5));
        Sim.rebellion(n, p0, { provIds: group, name: p0.name + ' ' + G.pick(['독립국', '자유연방', '공화국', '해방전선']), frac: 0.16 });
        continue;
      }
      // 점령지 독립 운동
      for (const p of provs) {
        if ((p.unrest || 0) > 40 && provs.length >= 2 && p.id !== n.capital && Math.random() < (p.unrest - 40) * 0.0004 * (1 - Math.min(0.8, eff.revRes))) {
          const core = Sim.N(p.core);
          if (core && !core.dead && Sim.atWar(core.id, n.id) === false && Math.random() < 0.5) { Sim.transfer(p, core.id, 'revolt'); Sim.log('🔥 ' + p.name + ' 주민들이 봉기하여 ' + core.name + '(으)로 복귀했습니다!', 'major', [n.id, core.id]); }
          else Sim.rebellion(n, p, { name: p.name + ' 독립 공화국', frac: 0.06 });
          break;
        }
      }
      // 승계
      const since = S.day - n.lastSucc;
      if (gov.succession === 'election' && S.day - n.lastElection >= 180) Sim.election(n);
      else if (gov.succession === 'coup' && n.stability < 32 && Math.random() < 0.004 * gov.coup) Sim.aiCoup(n);
      else if (gov.succession === 'party' && since > 240 && Math.random() < 0.01) Sim.succeed(n, '당 대회에서 새 총서기가 선출되었습니다.');
      else if (gov.succession === 'hereditary' && since > 300 && Math.random() < 0.006) Sim.succeed(n, '선왕이 서거하고 후계자가 즉위했습니다.');
      if (gov.succession !== 'coup' && n.stability < 18 && Math.random() < 0.002 * gov.coup) Sim.aiCoup(n);
    }
  };

  Sim.succeed = function (n, msg) {
    n.lastSucc = G.S.day;
    if (n.leaderPid) return; // 플레이어 정권은 세습/당 체제에서 유지
    const pid = H().successor ? H().successor(n) : null;
    if (pid) { H().becomeLeader(n, pid, msg + ' 후계자로 지명되었습니다.'); return; }
    n.leader = G.genName();
    Sim.log(n.name + ': ' + msg + ' 새 ' + Sim.title(n) + ' ' + n.leader, 'politics', [n.id]);
  };

  Sim.election = function (n) {
    const S = G.S;
    n.lastElection = S.day; n.lastSucc = S.day;
    const cands = H().candidates ? H().candidates(n) : [];
    if (n.leaderPid) {
      const pop = n.stability * 0.8 + 18 - n.weariness * 0.2;
      if (Math.random() * 100 < pop) { Sim.log('🗳 ' + n.name + ' 선거: ' + n.leader + ' 재선 성공 (지지율 ' + Math.round(pop) + '%)', 'major', [n.id]); n.stabMod += 4; return; }
      H().loseLeadership(n, '선거에서 패배했습니다. (지지율 ' + Math.round(pop) + '%)');
    }
    for (const c of cands.sort((x, y) => y.chance - x.chance)) {
      if (Math.random() * 100 < c.chance) { H().becomeLeader(n, c.pid, '🗳 선거에서 승리했습니다! (당선 확률 ' + Math.round(c.chance) + '%)'); return; }
      Sim.log('🗳 ' + n.name + ' 선거: 후보 ' + c.name + ' 낙선 (당선 확률 ' + Math.round(c.chance) + '%)', 'politics', [n.id]);
    }
    if (!n.leaderPid && Math.random() < 0.5) { n.leader = G.genName(); Sim.log('🗳 ' + n.name + ' 선거: 정권 교체. 새 ' + Sim.title(n) + ' ' + n.leader, 'politics', [n.id]); }
    else if (!n.leaderPid) Sim.log('🗳 ' + n.name + ' 선거: ' + n.leader + ' 재선.', 'politics', [n.id]);
  };

  Sim.aiCoup = function (n) {
    n.lastSucc = G.S.day;
    if (n.leaderPid) {
      if (n.policy.budget.security >= 20 && Math.random() < 0.6) { Sim.log('🛡 ' + n.name + ': 군부 쿠데타 시도를 진압했습니다! (치안 예산 효과)', 'major', [n.id]); n.stabMod += 3; return; }
      H().loseLeadership(n, '군부 쿠데타로 실각했습니다!', true);
    }
    const old = n.gov;
    if (Math.random() < 0.5) n.gov = G.pick(['junta', 'fascist', 'junta']);
    n.leader = G.genName(); n.stabMod += 8; n._eff = null;
    Sim.log('💥 ' + n.name + '에서 쿠데타 발생! 새 ' + Sim.title(n) + ' ' + n.leader + (old !== n.gov ? ' (' + G.GOVS[n.gov].name + ' 수립)' : ''), 'major', [n.id]);
  };

  Sim.rebellion = function (n, p, opts) {
    opts = opts || {};
    const provs = Sim.provsOf(n.id);
    const frac = opts.frac || 0.18;
    const gov = opts.gov || G.pick(Object.keys(G.GOVS).filter((g) => g !== n.gov));
    const stock = {};
    for (const u in n.stock) { const take = n.stock[u] * frac * (opts.provIds ? opts.provIds.length : 1) / provs.length; stock[u] = take; n.stock[u] -= take; }
    const name = opts.name || p.name + ' ' + G.pick(['해방전선', '인민공화국', '자유국', '독립공화국', '혁명정부']);
    const r = Sim.createNation({ name, gov, provinces: opts.provIds || [p.id], capital: p.id, techs: Object.keys(n.techs), stock, treasury: 4000, stance: 'defensive', leaderPid: opts.leaderPid, leader: opts.leader, manpower: 2000 });
    r.stability = 55;
    n.stabMod -= 10;
    Sim.log('🔥 ' + n.name + '에서 반란 발생! ' + r.name + ' 수립.', 'major', [n.id, r.id]);
    Sim.declareWar(n, r, '반란 진압');
    return r;
  };
})();

};
__defs["server/math.js"] = function (module, exports, require) {
// 서버용 최소 벡터/쿼터니언 (three.js 호환 API 일부)
class Vector3 {
  constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; }
  set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; }
  clone() { return new Vector3(this.x, this.y, this.z); }
  applyQuaternion(q) {
    const { x, y, z } = this, qx = q.x, qy = q.y, qz = q.z, qw = q.w;
    const tx = 2 * (qy * z - qz * y), ty = 2 * (qz * x - qx * z), tz = 2 * (qx * y - qy * x);
    this.x = x + qw * tx + qy * tz - qz * ty;
    this.y = y + qw * ty + qz * tx - qx * tz;
    this.z = z + qw * tz + qx * ty - qy * tx;
    return this;
  }
}
class Quaternion {
  constructor(x = 0, y = 0, z = 0, w = 1) { this.x = x; this.y = y; this.z = z; this.w = w; }
  set(x, y, z, w) { this.x = x; this.y = y; this.z = z; this.w = w; return this; }
  copy(q) { this.x = q.x; this.y = q.y; this.z = q.z; this.w = q.w; return this; }
  setFromAxisAngle(a, angle) { const h = angle / 2, s = Math.sin(h); this.x = a.x * s; this.y = a.y * s; this.z = a.z * s; this.w = Math.cos(h); return this; }
  multiply(q) { return this.multiplyQuaternions(this, q); }
  premultiply(q) { return this.multiplyQuaternions(q, this); }
  multiplyQuaternions(a, b) {
    const ax = a.x, ay = a.y, az = a.z, aw = a.w, bx = b.x, by = b.y, bz = b.z, bw = b.w;
    this.x = ax * bw + aw * bx + ay * bz - az * by;
    this.y = ay * bw + aw * by + az * bx - ax * bz;
    this.z = az * bw + aw * bz + ax * by - ay * bx;
    this.w = aw * bw - ax * bx - ay * by - az * bz;
    return this;
  }
  normalize() { const l = Math.hypot(this.x, this.y, this.z, this.w) || 1; this.x /= l; this.y /= l; this.z /= l; this.w /= l; return this; }
}
module.exports = { Vector3, Quaternion };

};
__defs["server/players.js"] = function (module, exports, require) {
// 플레이어 경력 (멀티플레이): 입대, 승진, 임무, 건국, 혁명, 쿠데타, 선거, 보직
const P = (G.P = {});
const S = () => G.S;
const Sim = G.Sim;
const notify = (p, msg, type) => G.Net && G.Net.notify(p.id, msg, type || 'player');

P.create = function (id, name) {
  return {
    id, name, x: 0, y: 0, hp: 100, money: 3000, nation: -1, rank: 0, merit: 0, joined: 0,
    weapons: ['pistol'], cur: 0, wanted: {}, duty: 'normal', missions: [], rev: { target: -1, support: {}, arms: 0, last: {} },
    candidate: false, popularity: 0, kills: 0, deaths: 0, history: [], formerNations: [], betrayed: [], created: Date.now(),
  };
};
P.all = () => Object.values(S().players);
P.of = (nid) => P.all().filter((p) => p.nation === nid);
P.nation = (p) => (p.nation >= 0 ? S().nations[p.nation] : null);
P.isLeader = (p) => { const n = P.nation(p); return !!(n && n.leaderPid === p.id); };
P.post = (p) => { const n = P.nation(p); if (!n) return null; return Object.keys(n.posts || {}).find((k) => n.posts[k] === p.id) || null; };
P.rankName = (p) => {
  const n = P.nation(p);
  if (!n) return '무국적 용병';
  if (n.leaderPid === p.id) return Sim.title(n);
  const post = P.post(p);
  return G.RANKS[p.rank].name + (post ? ' · ' + G.POSTS[post].name : '');
};
P.note = (p, msg) => { p.history.push({ day: S().day, msg }); if (p.history.length > 100) p.history.shift(); };

// 지휘권
P.airLimit = (p) => {
  const n = P.nation(p);
  if (!n) return 0;
  if (n.leaderPid === p.id) return 24;
  const post = P.post(p);
  if (post && G.POSTS[post].air) return 24;
  return G.airCommandLimit(p.rank);
};
P.canArmy = (p) => { const n = P.nation(p); if (!n) return false; if (n.leaderPid === p.id) return true; const post = P.post(p); return (post && G.POSTS[post].army) || p.rank >= 13; };

P.join = function (p, nid) {
  const n = S().nations[nid];
  if (!n || n.dead) return '존재하지 않는 국가';
  if ((p.wanted[nid] || 0) > 0) return '수배 중인 국가에는 입대할 수 없습니다.';
  if (p.nation >= 0) return '이미 다른 국가 소속입니다. 먼저 전역하세요.';
  if (p.betrayed.includes(nid)) return '반역자로 낙인찍혀 입대가 거부되었습니다.';
  p.nation = nid; p.rank = 0; p.merit = 0; p.joined = S().day; p.candidate = false;
  P.note(p, n.name + '군에 이병으로 입대');
  notify(p, '🎖 ' + n.name + ' 군에 입대했습니다. 계급: 이병', 'major');
  return null;
};
P.leave = function (p, quiet) {
  const n = P.nation(p);
  if (!n || n.leaderPid === p.id) return;
  for (const k in n.posts) if (n.posts[k] === p.id) delete n.posts[k];
  p.formerNations.push(n.id);
  P.note(p, n.name + '에서 전역 (' + G.RANKS[p.rank].name + ')');
  if (!quiet) notify(p, n.name + '에서 전역했습니다.');
  p.nation = -1; p.rank = 0; p.merit = 0; p.candidate = false;
  p.missions = p.missions.filter((m) => m.merc);
  if (G.Cmd) G.Cmd.cancelByIssuer(p.id);
};
P.expel = function (p, reason) {
  const n = P.nation(p);
  if (!n || n.leaderPid === p.id) return;
  p.betrayed.push(n.id);
  notify(p, '⛔ ' + n.name + '에서 불명예 제대: ' + reason, 'bad');
  p.wanted[n.id] = Math.max(p.wanted[n.id] || 0, 40);
  P.leave(p, true);
};

P.addMerit = function (p, x, reason) {
  const n = P.nation(p);
  if (!n || n.leaderPid === p.id) return;
  p.merit = Math.max(0, p.merit + x);
  if (x >= 20 && reason && G.Net) G.Net.send(p.id, { t: 'float', msg: '+' + Math.round(x) + ' 공훈 ' + reason });
  P.checkPromotion(p);
};
P.checkPromotion = function (p) {
  const n = P.nation(p);
  if (!n || n.leaderPid === p.id) return;
  let changed = false;
  while (p.rank < G.RANKS.length - 1 && p.merit >= G.RANKS[p.rank + 1].merit) {
    if (p.rank + 1 === 17 && P.of(n.id).some((o) => o !== p && o.rank === 17)) break;
    p.rank++; changed = true;
  }
  if (changed) {
    const r = G.RANKS[p.rank];
    P.note(p, r.name + '(으)로 진급');
    notify(p, '⭐ 진급! ' + n.name + '군 ' + r.name + ' (일급 ' + G.money(r.salary) + (r.squad ? ', 분대원 ' + r.squad + '명' : '') + (G.airCommandLimit(p.rank) ? ', 항공기 ' + G.airCommandLimit(p.rank) + '기 지휘' : '') + ')', 'promo');
    Sim.log(p.name + '이(가) ' + n.name + '군 ' + r.name + '(으)로 진급', 'politics', [n.id]);
  }
};

P.daily = function () {
  for (const p of P.all()) {
    const n = P.nation(p);
    for (const k in p.wanted) { p.wanted[k] = Math.max(0, p.wanted[k] - 3); if (!p.wanted[k]) delete p.wanted[k]; }
    if (n && n.leaderPid !== p.id) {
      const d = G.DUTY[p.duty], r = G.RANKS[p.rank];
      const sal = r.salary * (p.online ? 1 : d.salary);
      n.treasury -= sal; p.money += sal;
      if (!p.online) {
        const war = Sim.warsOf(n.id).length > 0;
        P.addMerit(p, d.merit * (war ? 2 : 1) * (1 + p.rank * 0.05));
        if (Math.random() < d.risk * (war ? 2 : 0.5)) { const c = Math.round(p.money * 0.04); p.money -= c; P.note(p, '복무 중 부상 — 치료비 ' + G.money(c)); }
      }
    }
    const rv = p.rev;
    if (rv.target >= 0) {
      const t = S().nations[rv.target];
      if (!t || t.dead) { rv.target = -1; rv.support = {}; }
      else for (const k in rv.support) {
        if (S().provinces[k].owner !== rv.target) { delete rv.support[k]; continue; }
        rv.support[k] = G.clamp(rv.support[k] - 0.4 + (t.stability < 35 ? (35 - t.stability) * 0.03 : 0), 0, 100);
      }
    }
    p.missions = p.missions.filter((m) => { if (m.expires && S().day > m.expires) { notify(p, '임무 기한 만료: ' + m.title); return false; } return true; });
  }
};

P.becomeLeader = function (n, pid, msg) {
  const p = S().players[pid];
  if (!p) return;
  if (n.leaderPid && n.leaderPid !== pid) P.loseLeadership(n, '권력을 잃었습니다.');
  if (p.nation >= 0 && p.nation !== n.id) P.leave(p, true);
  for (const k in n.posts) if (n.posts[k] === pid) delete n.posts[k];
  n.leaderPid = pid; n.leader = p.name; p.nation = n.id; n.lastSucc = S().day; n.lastElection = S().day;
  p.candidate = false;
  P.note(p, n.name + '의 ' + Sim.title(n) + '(으)로 취임');
  Sim.log('👑 ' + msg + ' ' + p.name + '이(가) ' + n.name + '의 ' + Sim.title(n) + '(으)로 취임했습니다!', 'major', Sim.alive().map((x) => x.id));
};
P.loseLeadership = function (n, msg, coup) {
  const p = S().players[n.leaderPid];
  n.leaderPid = null; n.leader = G.genName();
  if (!p) return;
  P.note(p, n.name + ' 정권 상실: ' + msg);
  notify(p, '📉 ' + msg + ' ' + n.name + '의 지도자 자리를 잃었습니다.', 'bad');
  if (coup) { p.nation = -1; p.wanted[n.id] = 60; p.betrayed.push(n.id); }
  else { p.rank = Math.max(p.rank, 13); p.merit = Math.max(p.merit, G.RANKS[p.rank].merit); }
};
P.successor = function (n) {
  const c = P.of(n.id).filter((p) => p.rank >= 15).sort((a, b) => b.merit - a.merit);
  for (const p of c) if (Math.random() < 0.35 + (p.rank - 15) * 0.15) return p.id;
  return null;
};
P.candidates = function (n) {
  const out = P.of(n.id).filter((p) => p.candidate).map((p) => ({ pid: p.id, name: p.name, chance: G.clamp(15 + (p.rank - 9) * 6 + (p.popularity || 0), 5, 75) }));
  P.of(n.id).forEach((p) => (p.candidate = false));
  return out;
};
P.onTransfer = function (prov, from, to) {
  for (const p of P.all()) {
    if (p.rev && p.rev.support) delete p.rev.support[prov.id];
    p.missions.forEach((m) => { if (m.type === 'capture' && m.prov === prov.id && to === p.nation) m.done = true; });
    P.completeMissions(p);
  }
};
P.onNationDied = function (n) {
  for (const p of P.of(n.id)) { P.note(p, '조국 ' + n.name + ' 멸망'); p.nation = -1; p.rank = 0; p.merit = 0; notify(p, '☠ 조국 ' + n.name + '이(가) 멸망했습니다. 무국적이 되었습니다.', 'bad'); }
};

// ------------------------------------------------ 건국 / 쿠데타 / 선거 / 보직
P.FOUND_COST = 20000;
P.found = function (p, provId, name, gov) {
  const pr = S().provinces[provId];
  if (!pr || pr.owner !== -1) return '무주지에서만 건국할 수 있습니다.';
  if (p.money < P.FOUND_COST) return '자금이 부족합니다. (' + G.money(P.FOUND_COST) + ' 필요)';
  if (P.isLeader(p)) return '이미 국가 원수입니다.';
  if (!G.GOVS[gov]) return '잘못된 정체';
  name = String(name || '').slice(0, 24) || '신생 공화국';
  p.money -= P.FOUND_COST;
  if (p.nation >= 0) P.leave(p, true);
  const n = Sim.createNation({ name, gov, provinces: [provId], capital: provId, leaderPid: p.id, leader: p.name, treasury: 6000, stock: { u_inf: 8 }, manpower: 3000 });
  n.stability = 65;
  p.nation = n.id;
  P.note(p, name + ' 건국');
  Sim.log('🏛 ' + p.name + '이(가) ' + name + '을(를) 건국했습니다!', 'major', Sim.alive().map((x) => x.id));
  return null;
};
P.coupChance = function (p) {
  const n = P.nation(p);
  if (!n || n.leaderPid === p.id) return 0;
  return G.clamp(15 + (p.rank - 15) * 15 + (50 - n.stability) * 0.6 - n.policy.budget.security * 0.5 + (P.post(p) === 'defense' || P.post(p) === 'army' ? 15 : 0), 2, 85) * G.GOVS[n.gov].coup;
};
P.coup = function (p, newGov) {
  const n = P.nation(p);
  if (!n || n.leaderPid === p.id || p.rank < 14) return '쿠데타는 소장 이상만 가능합니다.';
  const ch = P.coupChance(p);
  if (Math.random() * 100 < ch) {
    n.gov = G.GOVS[newGov] ? newGov : 'junta'; n._eff = null; n.stabMod -= 15;
    P.becomeLeader(n, p.id, '💥 쿠데타 성공! (성공률 ' + Math.round(ch) + '%)');
  } else {
    notify(p, '💀 쿠데타 실패! (성공률 ' + Math.round(ch) + '%) 반역자로 수배되었습니다.', 'bad');
    Sim.log('💀 ' + n.name + '에서 ' + p.name + '의 쿠데타 기도가 진압되었습니다.', 'major', [n.id]);
    P.expel(p, '쿠데타 기도'); p.wanted[n.id] = 100;
  }
  return null;
};
P.runElection = function (p) {
  const n = P.nation(p);
  if (!n || G.GOVS[n.gov].succession !== 'election') return '선거가 없는 체제입니다.';
  if (n.leaderPid === p.id) return '현직 지도자입니다.';
  if (p.rank < 10) return '소령 이상만 출마할 수 있습니다.';
  if (p.money < 10000) return '선거 자금 $10,000이 필요합니다.';
  p.money -= 10000; p.candidate = true;
  notify(p, '🗳 다음 선거(' + (180 - (S().day - n.lastElection)) + '일 후)에 출마 등록했습니다.');
  return null;
};
P.appoint = function (p, post, targetPid) {
  const n = P.nation(p);
  if (!n || n.leaderPid !== p.id) return '국가 원수만 임명할 수 있습니다.';
  if (!G.POSTS[post]) return '잘못된 보직';
  if (!targetPid) { delete n.posts[post]; return null; }
  const t = S().players[targetPid];
  if (!t || t.nation !== n.id || t.id === p.id) return '자국 군인만 임명할 수 있습니다.';
  if (t.rank < 10) return '소령 이상만 임명할 수 있습니다.';
  for (const k in n.posts) if (n.posts[k] === t.id) delete n.posts[k];
  n.posts[post] = t.id;
  Sim.log('📜 ' + n.name + ': ' + t.name + '이(가) ' + G.POSTS[post].name + '(으)로 임명되었습니다.', 'politics', [n.id]);
  notify(t, '📜 ' + G.POSTS[post].name + '(으)로 임명되었습니다! 작전 지휘 탭을 확인하세요.', 'major');
  return null;
};

// ------------------------------------------------ 혁명
P.revAction = function (p, kind) {
  const here = S().provinces[G.World.provAt(p.x, p.y)], t = Sim.N(here.owner), rv = p.rev;
  if (!t) return '무주지에서는 혁명을 일으킬 수 없습니다.';
  if (t.leaderPid === p.id) return '자신의 국가에서는 혁명을 일으킬 수 없습니다.';
  const cost = { cell: 1500, prop: 300, arms: 3000, bribe: 5000 }[kind];
  if (!cost) return '잘못된 행동';
  if (rv.target >= 0 && rv.target !== t.id) { rv.support = {}; rv.arms = 0; }
  rv.target = t.id;
  if (p.money < cost) return '자금 부족 (' + G.money(cost) + ')';
  if (kind !== 'arms' && rv.last[here.id] === S().day) return '이 지역에서는 오늘 이미 활동했습니다. (하루 1회)';
  p.money -= cost;
  rv.last[here.id] = S().day;
  const eff = Sim.eff(t), unrest = (100 - t.stability) / 100;
  let gain = 0;
  if (kind === 'cell') gain = 5 + unrest * 12;
  else if (kind === 'prop') gain = 1.5 + unrest * 5;
  else if (kind === 'bribe') { gain = 3 + unrest * 4; t.stabMod -= 3; }
  else rv.arms = Math.min(1, rv.arms + 0.12);
  rv.support[here.id] = G.clamp((rv.support[here.id] || 0) + gain * (1 - Math.min(0.6, eff.revRes)), 0, 100);
  const detect = 0.04 + eff.revRes * 0.15 + t.policy.budget.security / 300 + (kind === 'arms' ? 0.06 : 0);
  if (Math.random() < detect) {
    rv.support[here.id] *= 0.5;
    p.wanted[t.id] = Math.max(p.wanted[t.id] || 0, 45);
    if (p.nation === t.id) P.expel(p, '반정부 활동 적발');
    notify(p, '🚨 비밀경찰에 혁명 활동이 적발되었습니다! ' + t.name + '에서 수배됨.', 'bad');
  }
  return null;
};
P.revProvinces = (p) => (p.rev.target < 0 ? [] : Object.keys(p.rev.support).map(Number).filter((k) => p.rev.support[k] >= 50 && S().provinces[k].owner === p.rev.target));
P.revolution = function (p, name, gov) {
  const rv = p.rev, t = Sim.N(rv.target), ids = P.revProvinces(p);
  if (!t || !ids.length) return '지지율 50% 이상인 지역이 없습니다.';
  if (!G.GOVS[gov]) gov = 'democracy';
  name = String(name || '').slice(0, 24) || '혁명 공화국';
  if (ids.length >= Sim.provsOf(t.id).length) {
    if (t.leaderPid) P.loseLeadership(t, '혁명으로 정권이 무너졌습니다!', true);
    t.gov = gov; t._eff = null; t.stabMod -= 10; t.name = name;
    if (p.nation >= 0 && p.nation !== t.id) P.leave(p, true);
    P.becomeLeader(t, p.id, '🔥 전국적 혁명 성공!');
    rv.target = -1; rv.support = {};
    return null;
  }
  if (p.nation >= 0) P.leave(p, true);
  const avg = ids.reduce((s, k) => s + rv.support[k], 0) / ids.length;
  const r = Sim.rebellion(t, S().provinces[ids[0]], { provIds: ids, name, gov, leaderPid: p.id, leader: p.name, frac: 0.15 + avg / 400 + rv.arms * 0.15 });
  p.nation = r.id;
  rv.target = -1; rv.support = {}; rv.arms = 0;
  P.note(p, name + ' 혁명 정부 수립');
  return null;
};

// ------------------------------------------------ 임무
P.genOffers = function (p, nid, merc) {
  const out = [];
  const mult = merc ? 1 : 1 + p.rank * 0.12;
  if (nid < 0) return [{ type: 'bandit', title: '주민 의뢰: 무장 강도단 6명 소탕', need: 6, have: 0, reward: 700, merit: 0, giver: -1, merc: true }];
  for (const w of Sim.warsOf(nid)) {
    const e = Sim.N(Sim.enemyOf(w, nid));
    const need = G.randi(8, 20);
    out.push({ type: 'kill', title: e.name + ' 병력 ' + need + '명 사살', target: e.id, need, have: 0, reward: Math.round(need * 90 * mult), merit: merc ? 0 : need * 6, giver: nid, merc });
    const tps = Sim.provsOf(e.id).filter((pr) => G.World.adj[pr.id].some((q) => S().provinces[q].owner === nid));
    if (tps.length && !merc) { const tp = G.pick(tps); out.push({ type: 'capture', title: tp.name + ' 점령 작전 참가 (지역 함락까지)', prov: tp.id, reward: Math.round(4000 * mult), merit: 300, giver: nid, expires: S().day + 60 }); }
  }
  const own = Sim.provsOf(nid).filter((q) => q.id !== G.World.provAt(p.x, p.y));
  if (own.length && !merc) { const pr = G.pick(own); out.push({ type: 'deliver', title: pr.name + '(으)로 차량 수송', prov: pr.id, reward: Math.round(600 * mult), merit: 25, giver: nid, expires: S().day + 20 }); }
  out.push({ type: 'bandit', title: '무장 강도단 6명 소탕', need: 6, have: 0, reward: Math.round(700 * mult), merit: merc ? 0 : 20, giver: nid, merc });
  return out.slice(0, 4);
};
P.accept = function (p, m) {
  if (p.missions.length >= 4) return '진행 중인 임무가 너무 많습니다. (최대 4)';
  p.missions.push(m);
  notify(p, '📋 임무 수락: ' + m.title);
  return null;
};
P.missionEvent = function (p, ev, data) {
  for (const m of p.missions) {
    if (m.done) continue;
    if (ev === 'kill' && m.type === 'kill' && data.faction === m.target) m.have++;
    if (ev === 'kill' && m.type === 'bandit' && data.role === 'bandit') m.have++;
    if (ev === 'arrive' && m.type === 'deliver' && data.prov === m.prov && data.inVeh) m.done = true;
    if ((m.type === 'kill' || m.type === 'bandit') && m.have >= m.need) m.done = true;
  }
  P.completeMissions(p);
};
P.completeMissions = function (p) {
  for (const m of p.missions.filter((x) => x.done)) {
    p.money += m.reward;
    const n = S().nations[m.giver];
    if (n && !n.dead) n.treasury -= m.reward * 0.5;
    if (m.merit && p.nation === m.giver) P.addMerit(p, m.merit, '임무');
    p.popularity = Math.min(30, (p.popularity || 0) + 1);
    notify(p, '✅ 임무 완료: ' + m.title + ' — 보상 ' + G.money(m.reward), 'major');
  }
  p.missions = p.missions.filter((x) => !x.done);
};

// ------------------------------------------------ 지도자 행동
P.leaderAct = {
  withdraw(p, n, amount) { amount = G.clamp(+amount || 0, 0, Math.max(0, n.treasury)); n.treasury -= amount; p.money += amount; n.stabMod -= amount / 1500; notify(p, '국고에서 ' + G.money(amount) + ' 인출 (부패 스캔들로 안정도 하락)'); },
  deposit(p, n, amount) { amount = G.clamp(+amount || 0, 0, p.money); p.money -= amount; n.treasury += amount; n.stabMod += amount / 6000; },
  gov(p, n, g) { if (!G.GOVS[g] || n.gov === g) return; n.gov = g; n._eff = null; n.stabMod -= 28; n.lastElection = S().day; Sim.log('🏛 ' + n.name + ' 정체 변경: ' + G.GOVS[g].name, 'major', [n.id]); },
  annex(p, n, pid) {
    const pr = S().provinces[pid];
    if (!pr || pr.owner !== -1) return '무주지가 아닙니다.';
    if (!Sim.provsOf(n.id).some((q) => G.World.adj[q.id].includes(pr.id))) return '인접한 무주지만 병합할 수 있습니다.';
    if (n.treasury < 6000) return '국고 $6,000 필요';
    n.treasury -= 6000; Sim.transfer(pr, n.id, 'annex');
    return null;
  },
  war(p, n, tid) { const t = Sim.N(+tid); if (!t || t.dead || t === n) return '대상 오류'; Sim.declareWar(n, t, '(' + p.name + '의 명령)'); return null; },
  peace(p, n, tid) {
    tid = +tid;
    const t = Sim.N(tid), w = S().wars.find((x) => (x.a === n.id && x.b === tid) || (x.b === n.id && x.a === tid));
    if (!w) return '전쟁 중이 아닙니다.';
    if (n.peaceAsk === S().day) return '오늘은 이미 강화를 제안했습니다.';
    n.peaceAsk = S().day;
    if (t.leaderPid) { S().peaceOffers.push({ from: n.id, to: tid, day: S().day }); G.Net && G.Net.notify(t.leaderPid, '📜 ' + n.name + '이(가) 강화를 제안했습니다.', 'war'); return '상대국 지도자(플레이어)에게 강화 제안을 보냈습니다.'; }
    const ratio = Sim.power(t).total / (Sim.power(n).total + 1);
    if (t.weariness > 30 || ratio < 0.8 || Math.random() < 0.15) { Sim.makePeace(w, '(강화 제안 수락)'); return null; }
    return t.name + '이(가) 강화 제안을 거부했습니다.';
  },
  acceptPeace(p, n, fromId) { const w = S().wars.find((x) => (x.a === n.id && x.b === +fromId) || (x.b === n.id && x.a === +fromId)); if (w && S().peaceOffers.some((o) => o.from === +fromId && o.to === n.id)) Sim.makePeace(w, '(강화 제안 수락)'); },
  gift(p, n, tid) { const t = Sim.N(+tid); if (!t) return '대상 오류'; if (n.treasury < 2000) return '국고 부족'; n.treasury -= 2000; t.rel[n.id] = Math.min(100, (t.rel[n.id] || 0) + 15); n.rel[t.id] = Math.min(100, (n.rel[t.id] || 0) + 10); return null; },
  nuke(p, n, pid) { const pr = S().provinces[pid]; if (!pr || !Sim.atWar(n.id, pr.owner)) return '전쟁 중인 국가만 공격할 수 있습니다.'; return Sim.nuke(n, pr) ? null : '사용 가능한 핵무기가 없습니다.'; },
};

module.exports = P;

};
__defs["server/rt.js"] = function (module, exports, require) {
// 서버 권위 실시간 3D 시뮬레이션. 좌표: x(동), y(남), z(고도) [m]
const THREE = require('./math.js');
const RT = (G.RT = { humans: [], vehicles: [], projs: [], fx: [], pickups: [], noise: [], t: 0, idc: 1 });
const W = () => G.World;
const Sim = G.Sim;
const P = G.P;
const V3 = THREE.Vector3, Q = THREE.Quaternion;
const AX = new V3(1, 0, 0), AY = new V3(0, 1, 0), AZ = new V3(0, 0, 1);
const GRAV = 9.81;
const turnTo = (cur, target, rate, dt) => cur + G.clamp(G.angNorm(target - cur), -rate * dt, rate * dt);

// ------------------------------------------------------------ 생성
RT.mkHuman = function (role, x, y, fac, weapon) {
  const W0 = G.WEAPONS[weapon || 'pistol'];
  const h = { id: RT.idc++, kind: 'h', role, x, y, z: W().ground(x, y), r: 0.4, yaw: Math.random() * 6.28, pitch: 0, hp: 100, maxHp: 100, fac, weapon: weapon || 'pistol', mag: W0.mag, rl: 0, cd: Math.random() * 0.5, veh: null, speed: role === 'civ' ? 1.5 : 3.6, goal: null, tgt: null, tgtT: Math.random(), side: Math.random() < 0.5 ? 1 : -1, stuck: 0, pside: false, runT: 0, moving: 0 };
  RT.humans.push(h);
  return h;
};
RT.mkVehicle = function (vt, x, y, yaw, fac, lo, nation) {
  const d = G.VEHICLES[vt];
  const weapons = G.loadoutFor(vt, lo || 'aa', nation);
  const v = { id: RT.idc++, kind: 'v', vt, d, x, y, z: W().surface(x, y), yaw: yaw || 0, pitch: 0, roll: 0, spd: 0, vx: 0, vy: 0, vz: 0, hp: d.hp, maxHp: d.hp, fac: fac === undefined ? null : fac, driver: null, ai: null, turret: yaw || 0, gunPitch: 0, weapons, cd: weapons.map(() => 0), mag: weapons.map((w) => G.WEAPONS[w].mag), rl: weapons.map(() => 0), pside: false, crash: 0, stuckT: 0, revT: 0, tgtT: 0, runHit: {}, thr: 0, color: Math.floor(Math.random() * 8), in: {} };
  if (d.kind === 'jet') { v.q = new Q(); RT.setEuler(v); }
  RT.vehicles.push(v);
  return v;
};
RT.fxAdd = (o) => { o.tm = RT.t; RT.fx.push(o); };
RT.setEuler = function (v) {
  // 게임 yaw(동→남) → three: Y축 -yaw, 이후 로컬 Z(피치), 로컬 X(롤)
  const qy = new Q().setFromAxisAngle(AY, -v.yaw), qp = new Q().setFromAxisAngle(AZ, v.pitch), qr = new Q().setFromAxisAngle(AX, v.roll);
  v.q.copy(qy).multiply(qp).multiply(qr);
};
RT.fromQuat = function (v) {
  const f = AX.clone().applyQuaternion(v.q), r = AZ.clone().applyQuaternion(v.q);
  v.yaw = Math.atan2(f.z, f.x); v.pitch = Math.asin(G.clamp(f.y, -1, 1)); v.roll = Math.asin(G.clamp(-r.y, -1, 1));
  return { f, r };
};

// ------------------------------------------------------------ 적대
RT.playerOf = (e) => (e.pid ? G.S.players[e.pid] : e.driver && e.driver.pid ? G.S.players[e.driver.pid] : e.owner ? RT.playerOf(e.owner) : null);
RT.playerHostile = function (p, f) {
  if (f === -9 || f === -7) return true;
  if (f === null || f === undefined || f < 0) return false;
  if (p.nation >= 0 && Sim.atWar(p.nation, f)) return true;
  if (p.nation === f) return (p.wanted[f] || 0) >= 30;
  return (p.wanted[f] || 0) >= 10;
};
RT.hostile = function (a, b) {
  if (a === b || a.role === 'civ' || b.role === 'civ') return false;
  if (a.fac === null || b.fac === null) return false;
  const pa = a.pid ? G.S.players[a.pid] : a.driver && a.driver.pid ? G.S.players[a.driver.pid] : null;
  const pb = b.pid ? G.S.players[b.pid] : b.driver && b.driver.pid ? G.S.players[b.driver.pid] : null;
  if (pa && pb) {
    if (pa.nation >= 0 && pa.nation === pb.nation) return false;
    return (pa.nation >= 0 && pb.nation >= 0 && Sim.atWar(pa.nation, pb.nation)) || (pa.pvp && pb.pvp);
  }
  if (a.fac === -9 || b.fac === -9 || a.fac === -7 || b.fac === -7) return a.fac !== b.fac;
  if (pa) return RT.playerHostile(pa, b.fac);
  if (pb) return RT.playerHostile(pb, a.fac);
  return Sim.atWar(a.fac, b.fac);
};
const isAir = (e) => e.kind === 'v' && e.d.kind !== 'ground' && e.z - (e.z > 20000 ? RT.floorAt(e.x, e.y, e.z) : W().surface(e.x, e.y)) > 15;
// 함선은 길쭉하므로 기준점(ref)에 가장 가까운 선체 축 위의 점을 중심으로 사용
const shipPt = (e, ref) => {
  const d = e.d, cx = Math.cos(e.yaw), cy = Math.sin(e.yaw), half = d.L * 0.45;
  const t = ref ? G.clamp((ref.x - e.x) * cx + (ref.y - e.y) * cy, -half, half) : 0;
  return { x: e.x + cx * t, y: e.y + cy * t, z: e.z + d.H * 0.25, r: Math.max(2, d.W * 0.6) };
};
const center = (e, ref) => (e.kind === 'v' && e.d.kind === 'ship' ? shipPt(e, ref) : e.kind === 'h' ? { x: e.x, y: e.y, z: e.z + 0.9, r: 0.55 } : { x: e.x, y: e.y, z: e.z + (e.d.kind === 'ground' || e.d.kind === 'mech' || e.d.kind === 'static' ? e.d.H / 2 : 0), r: e.d.kind === 'jet' ? e.d.L * 0.45 : e.d.kind === 'heli' ? e.d.L * 0.35 : Math.max(e.d.L, e.d.W) * 0.42 });

// ------------------------------------------------------------ 사격
RT.shoot = function (src, wkey, ox, oy, oz, dx, dy, dz, aimTarget) {
  const W0 = G.WEAPONS[wkey], n = W0.pellets || 1, kind = W0.proj || 'bullet';
  const l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l;
  const inherit = src.kind === 'v' && src.d.kind !== 'ground' ? src.vel || { x: 0, y: 0, z: 0 } : { x: 0, y: 0, z: 0 };
  for (let i = 0; i < n; i++) {
    const s = W0.spread * (src.ads ? 0.35 : 1);
    let ex = dx + (Math.random() - 0.5) * 2 * s, ey = dy + (Math.random() - 0.5) * 2 * s, ez = dz + (Math.random() - 0.5) * 2 * s;
    const el = Math.hypot(ex, ey, ez); ex /= el; ey /= el; ez /= el;
    const sp = kind === 'bomb' ? 0 : W0.speed;
    const p = { kind, x: ox, y: oy, z: oz, vx: ex * sp + inherit.x, vy: ey * sp + inherit.y, vz: ez * sp + inherit.z, dmg: W0.dmg, splash: W0.splash || 0, anti: !!W0.anti, life: kind === 'bomb' ? 30 : (W0.range / Math.max(1, W0.speed)) * 1.15, owner: src, fac: src.fac, pside: src.pside, aa: !!W0.airHit, homing: W0.homing, grav: kind === 'missile' || kind === 'laser' || kind === 'torpedo' || kind === 'energy' || kind === 'jugg' ? 0 : kind === 'rocket' ? 0.25 : kind === 'plasma' || kind === 'grav' ? 0.1 : 1, gravity: !!W0.gravity, id: RT.idc++ };
    if (W0.homing) p.target = aimTarget || RT.seek(p, W0.homing, 3000);
    if (W0.nuke) p.mnuke = true;
    if (W0.asroc) p.asroc = true;
    if (W0.dc) { p.dc = true; p.underwater = true; p.grav = 1; p.life = 60; p.vx = dx * 6; p.vy = dy * 6; p.vz = 2; const sub = RT.vehicles.filter((o) => !o.dead && o.d.sub && src.fac !== o.fac && Math.hypot(o.x - ox, o.y - oy) < 600).sort((a, b) => Math.hypot(a.x - ox, a.y - oy) - Math.hypot(b.x - ox, b.y - oy))[0]; p.dcDepth = sub ? sub.z : -60; }
    if (oz < -1) p.underwater = true;
    if (kind === 'torpedo') { p.underwater = true; p.grav = 0; }
    if (W0.arc && src._aimPt) {
      const ap = src._aimPt, sx = ap[0] + G.rand(-1, 1) * (W0.splash || 0) * 0.6, sy = ap[1] + G.rand(-1, 1) * (W0.splash || 0) * 0.6;
      p.tpoint = { x: sx, y: sy, z: ap[2] > 20000 ? ap[2] : W().surface(sx, sy) + 1 }; p.grav = 0; p.life = 120; p.turn = W0.low ? 1.2 : 0.9;
      const dist = Math.hypot(sx - ox, sy - oy);
      p.climbT = W0.low ? 0.8 : Math.min(6, 1 + dist / 4000);
      const up = W0.low ? 0.25 : 0.95, hz = Math.sqrt(1 - up * up), hl = Math.hypot(sx - ox, sy - oy) || 1;
      p.vx = ((sx - ox) / hl) * hz * W0.speed; p.vy = ((sy - oy) / hl) * hz * W0.speed; p.vz = up * W0.speed;
      if (W0.low) p.cruise = W().surface(ox, oy) + 60;
    }
    RT.projs.push(p);
  }
  RT.noise.push({ x: ox, y: oy, t: RT.t });
};
RT.seek = function (p, mode, range) {
  let best = null, bd = range;
  const hd = Math.hypot(p.vx, p.vy, p.vz) || 1;
  const pool = mode === 'naval' ? RT.vehicles.filter((v) => !v.dead && v.d.kind === 'ship' && !v.d.mother && (v.driver || v.ai)) : mode === 'any' ? RT.vehicles.filter((v) => !v.dead && (v.driver || v.ai) && v.sat === undefined).concat(RT.humans.filter((h) => !h.dead && !h.veh)) : mode === 'ship' ? RT.vehicles.filter((v) => !v.dead && v.d.kind === 'ship' && (v.driver || v.ai)) : mode === 'air' ? RT.vehicles.filter((v) => !v.dead && isAir(v)) : RT.vehicles.filter((v) => !v.dead && !isAir(v) && (v.driver || v.ai)).concat(RT.humans.filter((h) => !h.dead && !h.veh));
  for (const t of pool) {
    if (!RT.hostile(p.owner, t)) continue;
    if (t.d && t.d.stealth && Math.random() < 0.5) continue;
    const dx = t.x - p.x, dy = t.y - p.y, dz = t.z - p.z, d = Math.hypot(dx, dy, dz);
    if (d > bd) continue;
    if ((dx * p.vx + dy * p.vy + dz * p.vz) / (d * hd) < 0.55) continue; // 시커 시야각
    bd = d; best = t;
  }
  return best;
};
RT.muzzle = function (e) { // 사람 총구 위치
  return { x: e.x + Math.cos(e.yaw) * 0.6, y: e.y + Math.sin(e.yaw) * 0.6, z: e.z + 1.45 };
};
RT.humanFire = function (h, tx, ty, tz) {
  const W0 = G.WEAPONS[h.weapon];
  if (h.rl > 0 || h.cd > 0) return false;
  if (W0.melee) {
    h.cd = 1 / W0.rate; h.protect = 0;
    RT.fxAdd({ k: 'sw', x: h.x, y: h.y, z: h.z + 1.3, yaw: h.yaw });
    const fx = Math.cos(h.yaw), fy = Math.sin(h.yaw);
    const cut = (t) => { const c = center(t, h), dx = c.x - h.x, dy = c.y - h.y, d = Math.hypot(dx, dy); if (d < W0.range + (c.r || 0.5) && Math.abs(c.z - h.z - 1) < 4 && (dx * fx + dy * fy) / (d || 1) > 0.25 && RT.hostile(h, t)) RT.damage(t, W0.dmg, true, h); };
    for (const t of RT.humans) if (!t.dead && !t.veh && t !== h && Math.abs(t.x - h.x) < 8 && Math.abs(t.y - h.y) < 8) cut(t);
    for (const t of RT.vehicles) if (!t.dead && (t.driver || t.ai) && Math.abs(t.x - h.x) < 40 && Math.abs(t.y - h.y) < 40) cut(t);
    return true;
  }
  if (h.mag <= 0) { h.rl = W0.reload; return false; }
  if (W0.charge) {
    if (!h.chargeT) { h.chargeT = RT.t + W0.charge; RT.fxAdd({ k: 'ch', x: h.x, y: h.y, z: h.z + 1.4, r: W0.charge, yaw: h.id }); return false; }
    if (RT.t < h.chargeT) return false;
    h.chargeT = 0;
  }
  h.cd = 1 / W0.rate; h.mag--;
  h.protect = 0;
  const m = RT.muzzle(h);
  if (W0.charge) { const dd = Math.hypot(tx - m.x, ty - m.y, tz - m.z); if (dd < 150) { const k = 150 / Math.max(1, dd); tx = m.x + (tx - m.x) * k; ty = m.y + (ty - m.y) * k; tz = Math.max(m.z + 2, m.z + (tz - m.z) * k); } }
  RT.shoot(h, h.weapon, m.x, m.y, m.z, tx - m.x, ty - m.y, tz - m.z);
  if (h.mag <= 0) h.rl = W0.reload;
  return true;
};
RT.vehFire = function (v, i, dx, dy, dz, tgt) {
  const wk = v.weapons[i];
  if (!wk) return false;
  const W0 = G.WEAPONS[wk];
  if (v.cd[i] > 0 || v.rl[i] > 0) return false;
  if (v.d.war) return RT.warFire(v, i, dx, dy, dz);
  if (W0.charge && v.mag[i] > 0) {
    v.chargeT = v.chargeT || {};
    if (!v.chargeT[i]) { v.chargeT[i] = RT.t + W0.charge; RT.fxAdd({ k: 'ch', x: v.x, y: v.y, z: v.z + v.d.H * 0.5, r: W0.charge, yaw: v.id }); return false; }
    if (RT.t < v.chargeT[i]) return false;
    v.chargeT[i] = 0;
  }
  if (v.mag[i] <= 0) { if (W0.reload) v.rl[i] = W0.reload; return false; }
  v.cd[i] = 1 / W0.rate; v.mag[i]--;
  const d = v.d;
  let ox, oy, oz;
  if (d.kind === 'mech' && W0.melee) {
    const face = Math.atan2(dy, dx), att = v.driver || v;
    let hitAny = false;
    for (const e of RT.humans.concat(RT.vehicles)) {
      if (e === v || e === v.driver || e.dead || (e.kind === 'h' && e.veh) || e.sat !== undefined || (e.d && e.d.mother)) continue;
      const rr = W0.range + (e.kind === 'v' ? Math.max(e.d.L, e.d.W) * 0.4 : 0), dd = Math.hypot(e.x - v.x, e.y - v.y);
      if (dd > rr || Math.abs(e.z - v.z) > d.H + 4 || Math.abs(G.angNorm(Math.atan2(e.y - v.y, e.x - v.x) - face)) > 1.0) continue;
      if (!(RT.hostile(att, e) || e.role === 'civ' || (e.kind === 'v' && !e.driver && !e.ai))) continue;
      RT.damage(e, W0.dmg, true, att); hitAny = true;
      if (W0.knock && !e.dead) { const a = face; if (e.kind === 'h') { e.air = true; e.vz = 14; e.x += Math.cos(a) * 8; e.y += Math.sin(a) * 8; } else if (e.d.kind !== 'ship') { e.x += Math.cos(a) * 12; e.y += Math.sin(a) * 12; } }
    }
    RT.damageBuildings(v.x + Math.cos(face) * W0.range * 0.7, v.y + Math.sin(face) * W0.range * 0.7, v.z + d.H * 0.4, W0.dmg * 0.3, 6);
    RT.fxAdd({ k: W0.knock ? 'pn' : 'msw', x: v.x + Math.cos(face) * W0.range * 0.6, y: v.y + Math.sin(face) * W0.range * 0.6, z: v.z + d.H * 0.55, r: W0.knock ? 6 : d.L, yaw: face });
    v.meleeT = RT.t + 0.35; v.meleeSlot = i;
    void hitAny;
    return true;
  }
  if (d.kind === 'mech') {
    const s0 = i === 0 ? 1 : i === 1 ? -1 : 0, c = Math.cos(v.yaw), sn = Math.sin(v.yaw);
    ox = v.x + c * d.L * 0.45 - sn * s0 * d.W * 0.55; oy = v.y + sn * d.L * 0.45 + c * s0 * d.W * 0.55; oz = v.z + d.H * (s0 ? 0.6 : 0.95);
    if (v._aimPt) { dx = v._aimPt[0] - ox; dy = v._aimPt[1] - oy; dz = v._aimPt[2] - oz; }
  } else if (d.mother) {
    if (W0.proj === 'mbeam') { RT.motherBeam(v, v._aimPt); if (v.mag[i] <= 0 && W0.reload) v.rl[i] = W0.reload; return true; }
    const o = RT.msOrigin(v, wk, i); ox = o.x; oy = o.y; oz = o.z;
    if (v._aimPt) { dx = v._aimPt[0] - ox; dy = v._aimPt[1] - oy; dz = v._aimPt[2] - oz; }
  } else if (d.kind === 'static') { ox = v.x + dx * 8; oy = v.y + dy * 8; oz = v.z + 8 + dz * 8; }
  else if (d.kind === 'ship') {
    const W0s = G.WEAPONS[wk], fx = Math.cos(v.yaw), fy = Math.sin(v.yaw);
    if (W0s.proj === 'torpedo') { ox = v.x + fx * d.L * 0.48; oy = v.y + fy * d.L * 0.48; oz = d.sub ? v.z : -3; dz = 0; }
    else if (W0s.dc) { ox = v.x - fx * d.L * 0.48; oy = v.y - fy * d.L * 0.48; oz = 1; dx = -fx * 0.2; dy = -fy * 0.2; dz = 0; }
    else if (d.sub && W0s.proj === 'missile') { ox = v.x + fx * d.L * 0.2; oy = v.y + fy * d.L * 0.2; oz = v.z + d.H * 0.5; dz = Math.max(dz, 0.9); }
    else if (W0s.proj === 'missile') { ox = v.x - fx * d.L * 0.05; oy = v.y - fy * d.L * 0.05; oz = v.z + d.H * 0.6; dz = Math.max(dz, 0.5); }
    else { ox = v.x + fx * d.L * 0.3 + Math.cos(v.turret) * 4; oy = v.y + fy * d.L * 0.3 + Math.sin(v.turret) * 4; oz = v.z + d.H * 0.35; }
  } else if (d.kind === 'ground') { const len = d.L * 0.6; ox = v.x + Math.cos(v.turret) * len; oy = v.y + Math.sin(v.turret) * len; oz = v.z + d.H * 0.85; }
  else if (W0.proj === 'bomb') { ox = v.x; oy = v.y; oz = v.z - 2; }
  else { ox = v.x + dx * d.L * 0.55; oy = v.y + dy * d.L * 0.55; oz = v.z + dz * d.L * 0.55 - (d.kind === 'heli' ? 1 : 0); }
  RT.shoot(v, wk, ox, oy, oz, dx, dy, dz, tgt);
  if (d.sub) v.revealT = Math.max(v.revealT || 0, RT.t + (W0.proj === 'torpedo' ? 4 : 10));
  if (v.mag[i] <= 0 && W0.reload) v.rl[i] = W0.reload;
  return true;
};
const fwd = (v) => ({ x: Math.cos(v.yaw) * Math.cos(v.pitch), y: Math.sin(v.yaw) * Math.cos(v.pitch), z: Math.sin(v.pitch) });

// ------------------------------------------------------------ 피해
RT.damage = function (t, dmg, anti, att) {
  if (t.dead || t.podAtt) return;
  if (t.kind === 'v' && !anti) dmg *= 1 - t.d.armor;
  if (t.kind === 'h' && t.veh) return;
  if (t.protect > RT.t) return;
  if (t.pid && G.S.players[t.pid] && G.S.players[t.pid].god) return;
  if (RT.msSpare(t)) return;
  if (t.minvG) { dmg = RT.minvGate(t, dmg, att); if (dmg <= 0) return; }
  if (t.reflectT > RT.t && RT.warReflectDmg && RT.warReflectDmg(t, dmg, att)) return;
  if (t.shUp) { dmg = RT.shieldBlock(t, dmg, att); if (dmg <= 0) return; }
  if (t.d && t.d.war) dmg = RT.warCoreDmg(t, dmg, att);
  const tn = t.fac >= 0 ? G.S.nations[t.fac] : null;
  if (tn && !tn.dead && t.role !== 'civ') { const ef = Sim.eff(tn); if (t.kind === 'h' && ef.garmor) dmg *= 1 - ef.garmor * (anti ? 0.5 : 1); if (t.kind === 'v' && ef.varmor && t.d.units) dmg *= 1 - ef.varmor; }
  t.hp -= dmg;
  t.hitT = 0.2;
  if (att && dmg > 0 && t.role !== 'civ') { const dp = att.pid ? G.S.players[att.pid] : att.driver && att.driver.pid ? G.S.players[att.driver.pid] : null; if (dp && t.pid !== dp.id) dp._hits = (dp._hits || 0) + 1; }
  const ap = att ? RT.playerOf(att) : null;
  if (ap && !t.pside && (att.pid || (att.driver && att.driver.pid))) RT.onPlayerHit(ap, t);
  if (t.kind === 'h' && !t.pid) { if (att && (!t.tgt || Math.random() < 0.3) && RT.hostile(t, att.veh || att)) t.tgt = att.veh || att; t.runT = 4; }
  if (t.hp <= 0) RT.kill(t, att);
};
RT.bhp = {};
RT.collapse = function (i, quiet) {
  const Wd = W(), TT = Wd.TT;
  if (Wd.tiles[i] !== TT.BUILD) return false;
  const h = Wd.bht[i], x = (i % Wd.W + 0.5) * Wd.T, y = (Math.floor(i / Wd.W) + 0.5) * Wd.T, z = Wd.el[i];
  Wd.tiles[i] = TT.RUBBLE; Wd.bht[i] = 0; delete RT.bhp[i];
  (G.S.destroyed = G.S.destroyed || []).push(i);
  const pr0 = G.S.provinces[Wd.prov[i]];
  if (quiet) { if (pr0) pr0.infra = Math.max(0.5, pr0.infra - 0.002 - h * 0.00005); return true; }
  RT.fxAdd({ k: 'bd', x, y, z, r: h, yaw: i });
  for (const e of RT.humans) if (!e.dead && !e.veh && Math.abs(e.x - x) < 14 && Math.abs(e.y - y) < 14 && e.z > z + 1) { e.air = true; e.vz = 0; }
  const pr = G.S.provinces[Wd.prov[i]];
  if (pr) pr.infra = Math.max(0.5, pr.infra - 0.002 - h * 0.00005);
};
RT.damageBuildings = function (x, y, z, dmg, rad) {
  const Wd = W(), T = Wd.T, r = rad + T * 0.5;
  const tx0 = Math.floor((x - r) / T), tx1 = Math.floor((x + r) / T), ty0 = Math.floor((y - r) / T), ty1 = Math.floor((y + r) / T);
  for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) {
    if (tx < 0 || ty < 0 || tx >= Wd.W || ty >= Wd.H) continue;
    const i = ty * Wd.W + tx;
    if (Wd.tiles[i] !== Wd.TT.BUILD || z > Wd.el[i] + Wd.bht[i] + 6) continue;
    const d = Math.hypot((tx + 0.5) * T - x, (ty + 0.5) * T - y);
    if (d > r + T * 0.5) continue;
    RT.bhp[i] = (RT.bhp[i] || 0) + dmg * (1 - Math.min(0.8, d / (r + T)));
    if (RT.bhp[i] > 300 + Wd.bht[i] * 20) RT.collapse(i);
  }
};
RT.explode = function (x, y, z, dmg, rad, att, anti) {
  RT.fxAdd({ k: z < -1.5 ? 'uw' : 'x', x, y, z, r: rad });
  if (dmg >= 80 && rad >= 4) RT.damageBuildings(x, y, z, dmg, rad);
  RT.noise.push({ x, y, t: RT.t });
  const hit = (e) => {
    const c = center(e, { x, y }), d = Math.hypot(c.x - x, c.y - y, c.z - z);
    if (e.kind === 'v' && e.d.sub && e.z < -4 && z > -1) return;
    if (d < rad + c.r) RT.damage(e, dmg * (1 - Math.min(1, d / (rad + c.r)) * 0.7), anti, att);
  };
  for (const h of RT.humans) if (!h.dead && !h.veh && Math.abs(h.x - x) < rad + 2 && Math.abs(h.y - y) < rad + 2) hit(h);
  for (const v of RT.vehicles) { const m = rad + 30 + (v.d.kind === 'ship' ? v.d.L / 2 : 0); if (!v.dead && Math.abs(v.x - x) < m && Math.abs(v.y - y) < m) hit(v); }
};
RT.onPlayerHit = function (p, t) {
  if (RT._dmgCtx && RT._dmgCtx.msFac !== null && RT._dmgCtx.msFac !== undefined) return;
  let f = t.fac;
  if (t.role === 'civ') f = G.S.provinces[W().provAt(t.x, t.y)].owner;
  if (f === null || f === undefined || f < 0 || RT.playerHostile(p, f)) return;
  if (p.missions.some((m) => m.type === 'kill' && m.target === f)) return;
  const tp = t.pid ? G.S.players[t.pid] : null;
  if (tp) return;
  p.wanted[f] = (p.wanted[f] || 0) + (t.role === 'civ' ? 3 : 4);
  if (p.wanted[f] >= 10 && !p._warned) { p._warned = true; G.Net.notify(p.id, '🚨 ' + G.S.nations[f].name + ' 군경이 당신을 적으로 간주합니다!', 'war'); }
};
RT.kill = function (t, att) {
  if (t.dead) return;
  t.dead = true;
  const ap = att ? RT.playerOf(att) : null;
  const direct = att && (att.pid || (att.driver && att.driver.pid));
  if (t.kind === 'h') {
    RT.fxAdd({ k: 'd', x: t.x, y: t.y, z: t.z, id: t.id });
    if ((t.role === 'soldier' || t.role === 'bandit') && Math.random() < 0.55) RT.pickups.push({ id: RT.idc++, x: t.x, y: t.y, z: t.z, v: G.randi(15, 70) * (t.role === 'bandit' ? 2 : 1), life: 60 });
    if (t.pid) RT.playerDied(t, att);
    if (t.minv) RT.onMinvKill(t, ap);
  } else {
    RT.explode(t.x, t.y, t.z, 150, Math.max(6, t.d.L * 0.6), att, true);
    RT.fxAdd({ k: 'w', x: t.x, y: t.y, z: RT.floorAt(t.x, t.y, t.z), vt: t.vt, yaw: t.yaw });
    if (t.driver) { const dr = t.driver; RT.exitVehicle(t, true); RT.damage(dr, t.d.kind === 'jet' ? 30 : 60, true, att); }
    for (const s of RT.passengers(t)) { RT.disembark(s, t, true); RT.damage(s, 40, true, att); }
    if (t.npcCrew) t.npcCrew = null;
    if (t.fac >= 0 && t.unit && !t.flight) { const n = G.S.nations[t.fac]; if (n && n.stock[t.unit]) n.stock[t.unit] = Math.max(0, n.stock[t.unit] - (t.ai === 'mil' ? 0.08 : 0)); }
    if (t.flight && G.Cmd) G.Cmd.memberLost(t);
    if (t.fortress) RT.onFortressKill(t, ap);
    if (t.invader) RT.onInvaderKill(t, ap);
    if (t.baseId !== undefined) RT.onBaseKill(t, ap);
    if (t.seabase !== undefined) RT.onSeabaseKill(t, ap);
    if (t.minv) RT.onMinvKill(t, ap);
  }
  if (ap && t.pid !== ap.id) RT.onPlayerKill(ap, t, direct ? 1 : 0.3);
};
RT.onPlayerKill = function (p, t, mult) {
  const S = G.S;
  const msK = RT._dmgCtx && RT._dmgCtx.msFac !== null && RT._dmgCtx.msFac !== undefined;
  if (msK && (t.role === 'civ' || t.fac === null || t.fac === undefined || t.fac < 0 || !(p.nation >= 0 && Sim.atWar(p.nation, t.fac)))) { if (mult === 1) p.kills++; return; }
  if (mult === 1) p.kills++;
  const f = t.role === 'civ' ? S.provinces[W().provAt(t.x, t.y)].owner : t.fac;
  if (t.role === 'civ') {
    if (mult < 1) return;
    if (f >= 0) { p.wanted[f] = (p.wanted[f] || 0) + 15; if (p.nation === f) P.addMerit(p, -30); }
    p.popularity = Math.max(0, (p.popularity || 0) - 1);
    return;
  }
  if (t.fortress) return;
  if (f === -7 && t.kind === 'h') { P.addMerit(p, 20 * mult, '외계 병사 처치'); p.money += Math.round(300 * mult); return; }
  if (f === -7) { P.addMerit(p, 120 * mult, '외계 전투정 격추'); p.money += Math.round(2000 * mult); return; }
  if (f === -9) { P.addMerit(p, 2 * mult); P.missionEvent(p, 'kill', { role: 'bandit', faction: -9 }); return; }
  if (f === null || f < 0) return;
  const veh = t.kind === 'v';
  if (p.nation >= 0 && Sim.atWar(p.nation, f)) {
    const m = veh ? (t.d.kind === 'jet' ? 70 : t.d.kind === 'heli' ? 45 : t.d.tank ? 35 : 20) : 6;
    P.addMerit(p, m * mult, veh ? t.d.name + ' 격파' : '');
    if (mult === 1) P.missionEvent(p, 'kill', { faction: f, role: t.role });
    const en = S.nations[f];
    if (!veh) { const u = ['u_assault', 'u_inf', 'u_at', 'u_motor'].find((k) => (en.stock[k] || 0) > 1); if (u) en.stock[u] -= 0.012; }
    const pr = S.provinces[W().provAt(t.x, t.y)];
    if (pr.owner === f) {
      pr.control -= (veh ? 2.5 : 0.55) * mult;
      if (pr.control <= 0) {
        Sim.transfer(pr, p.nation, 'war');
        P.addMerit(p, 150, pr.name + ' 점령');
        G.Net.notify(p.id, '🏴 당신의 활약으로 ' + pr.name + '을(를) 점령했습니다!', 'major');
      }
    } else if (pr.owner === p.nation) pr.control = Math.min(100, pr.control + 0.4 * mult);
  } else if (mult === 1) {
    if (p.missions.some((m) => m.type === 'kill' && m.target === f)) { P.missionEvent(p, 'kill', { faction: f, role: t.role }); return; }
    if (t.pid) return;
    p.wanted[f] = (p.wanted[f] || 0) + 25;
    if (p.nation === f && !P.isLeader(p)) { P.addMerit(p, -60); if (p.wanted[f] >= 50) P.expel(p, '아군 살해'); }
  }
};
RT.playerDied = function (h, att) {
  const p = G.S.players[h.pid];
  p.deaths++;
  const loss = Math.round(p.money * 0.1);
  p.money -= loss;
  h.deadT = 5;
  G.Net.notify(p.id, '💀 사망했습니다. 병원비 ' + G.money(loss) + ' 지불. 잠시 후 부활합니다.', 'bad');
  const ap = att ? RT.playerOf(att) : null;
  if (ap && ap !== p) G.Net.broadcastChat('⚔ ' + ap.name + ' → ' + p.name);
};
// 초공간 도약: 짧은 거리 순간이동 (장애물 직전까지), 잠깐 무적
RT.warp = function (h, tx, ty, tz, maxD) {
  let dx = tx - h.x, dy = ty - h.y, d = Math.hypot(dx, dy);
  if (d < 3) return;
  if (d > maxD) { tx = h.x + (dx / d) * maxD; ty = h.y + (dy / d) * maxD; tz = null; }
  tx = G.clamp(tx, 10, W().PW - 10); ty = G.clamp(ty, 10, W().PH - 10);
  let z = W().ground(tx, ty), air = false;
  if (W().tileAt(tx, ty) === W().TT.BUILD) { z = W().buildingH(tx, ty); air = true; }
  else if (W().tileAt(tx, ty) === W().TT.WATER) { const p = W().randomWalkable(tx, ty, 5, 120); if (!p) return; tx = p.x; ty = p.y; z = W().ground(tx, ty); }
  RT.fxAdd({ k: 'wp', x: h.x, y: h.y, z: h.z + 1, r: 5 });
  h.x = tx; h.y = ty; h.z = z; h.air = air; h.vz = 0; h.dash = null;
  h.protect = Math.max(h.protect || 0, RT.t + 0.4);
  RT.fxAdd({ k: 'wp', x: tx, y: ty, z: z + 1, r: 5 });
};
RT.blink = function (e, dx, dy, dz, dist) {
  const l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l;
  const sx = e.x, sy = e.y, sz = e.z;
  let x = sx, y = sy, z = sz + 1;
  for (let s = 1; s <= dist; s++) {
    const nx = sx + dx * s, ny = sy + dy * s, nz = Math.max(sz + 1 + dz * s, W().ground(nx, ny) + 0.5);
    if (W().blocked3(nx, ny, nz) || (W().tileAt(nx, ny) === W().TT.WATER && nz < 1) || nx < 5 || ny < 5 || nx > W().PW - 5 || ny > W().PH - 5) break;
    x = nx; y = ny; z = nz;
  }
  RT.fxAdd({ k: 'bl', x: sx, y: sy, z: sz + 1, r: 3 });
  e.x = x; e.y = y;
  const g = W().ground(x, y);
  if (z - 1 > g + 0.5) { e.air = true; e.z = z - 1; e.vz = 0; } else e.z = g;
  e.protect = Math.max(e.protect || 0, RT.t + 0.3);
  RT.fxAdd({ k: 'bl', x, y, z, r: 3 });
};
RT.respawn = function (h) {
  const p = G.S.players[h.pid], S = G.S;
  // 안전한 부활 지점: 자국 > 중립, 전선·적 병력·사망 지점에서 먼 곳
  let best = null, bd = 1e12;
  for (const c of W().cities) {
    const o = S.provinces[c.id].owner;
    const ok = o === p.nation || (o >= 0 ? !RT.playerHostile(p, o) : false);
    if (!ok) continue;
    const front = o >= 0 && W().adj[c.id].some((q) => { const qo = S.provinces[q].owner; return qo === -1 || (qo >= 0 && (Sim.atWar(o, qo) || RT.playerHostile(p, qo))); });
    let foes = 0;
    for (const e of RT.humans) if (!e.dead && !e.pid && Math.abs(e.x - c.hq.x) < 700 && Math.abs(e.y - c.hq.y) < 700 && RT.hostile(h, e)) foes++;
    for (const e of RT.vehicles) if (!e.dead && e.ai === 'mil' && Math.abs(e.x - c.hq.x) < 1500 && Math.abs(e.y - c.hq.y) < 1500 && RT.hostile(h, e)) foes += 3;
    const died = Math.hypot(c.hq.x - h.x, c.hq.y - h.y);
    const score = died * 0.2 + (o === p.nation ? 0 : 8000) + (front ? 15000 : 0) + foes * 4000 + (died < 400 ? 20000 : 0);
    if (score < bd) { bd = score; best = c; }
  }
  if (!best) best = W().cities.reduce((a, c) => (S.provinces[c.id].owner === -1 || !a ? c : a), null) || W().cities[0];
  RT.humans = RT.humans.filter((x) => x !== h);
  const x = best.hq.x + 25, y = best.hq.y + 25;
  const nh = RT.spawnPlayer(p, x, y, true);
  // 부활 지점 주변의 적대 AI 정리
  RT.humans.forEach((e) => { if (!e.pid && !e.dead && Math.hypot(e.x - x, e.y - y) < 300 && RT.hostile(nh, e)) e.dead = true; });
  RT.vehicles.forEach((e) => { if (!e.driver && e.ai === 'mil' && e.d.kind !== 'jet' && Math.hypot(e.x - x, e.y - y) < 600 && RT.hostile(nh, e)) e.dead = true; });
  nh.protect = RT.t + 10;
  G.Net.notify(p.id, '🛡 ' + best.name + '에서 부활 — 10초간 보호됩니다 (사격하거나 탑승하면 해제)', 'info');
  return nh;
};
RT.spawnPlayer = function (p, x, y, full) {
  const h = RT.mkHuman('player', x, y, p.nation, p.weapons[p.cur] || 'pistol');
  h.pid = p.id; h.pside = true; h.speed = 4.2;
  const n = P.nation(p);
  h.maxHp = 100 * (1 + (n ? Sim.eff(n).hp : 0));
  h.hp = full || !(p.hp > 0) ? h.maxHp : Math.min(h.maxHp, p.hp);
  h.name = p.name;
  p._e = h;
  return h;
};
RT.removePlayer = function (p) {
  const h = p._e;
  if (!h) return;
  if (h.veh) RT.exitVehicle(h.veh, true);
  p.x = h.x; p.y = h.y; p.hp = h.hp;
  RT.humans = RT.humans.filter((x) => x !== h);
  RT.humans.forEach((s) => { if (s.leader === h) s.dead = true; });
  p._e = null;
};

// ------------------------------------------------------------ 탑승
RT.enterVehicle = function (h, v) {
  const p = G.S.players[h.pid];
  if (v.driver || v.dead) return;
  if (v.ai === 'traffic') {
    const civ = RT.mkHuman('civ', v.x + 3, v.y, G.S.provinces[W().provAt(v.x, v.y)].owner);
    civ.runT = 8;
    if (civ.fac >= 0 && !RT.playerHostile(p, civ.fac)) p.wanted[civ.fac] = (p.wanted[civ.fac] || 0) + 4;
    v.ai = null;
  } else if (v.ai) return;
  if (v.d.units && v.fac !== null && v.fac !== p.nation && !RT.playerHostile(p, v.fac) && v.fac >= 0) { p.wanted[v.fac] = (p.wanted[v.fac] || 0) + 20; G.Net.notify(p.id, '군용 장비 탈취! 수배도 상승', 'bad'); }
  h.protect = 0;
  v.driver = h; h.veh = v; v.pside = true; v.fac = p.nation; v.ai = null; v.thr = v.d.kind === 'jet' ? Math.max(v.thr, v.spd / v.d.speed) : 0;
  { const nb = RT.squadBoard(h, v); if (nb) G.Net.notify(p.id, '🪖 분대원 ' + nb + '명 동승', 'info'); }
  if (v.d.kind === 'mech') G.Net.notify(p.id, '🤖 ' + v.d.name + ' 탑승 — WASD 이동(시점 기준) · 마우스 조준 · 좌/우/휠클릭 무장 · X 대시 · Q/F' + (v.d.skills.c ? '/C' : '') + ' 스킬' + (v.d.shield ? ' · R 쉴드' : '') + (v.d.hover ? ' · Space/Z 고도' : ' · Space 점프') + (v.d.jugg ? ' · Shift/Ctrl 속도 조절' : ' · Shift 질주') + (v.d.gf ? ' · B 초공간 대시 · M 지도 도약' : ''), 'info');
  else G.Net.notify(p.id, v.d.name + ' 탑승 — ' + (v.d.kind === 'jet' ? 'Shift/Ctrl 추력 · W/S 피치 · A/D 롤 · Q/E 요 · 좌클릭 기관포 · 우클릭/스페이스 무장' : v.d.kind === 'heli' ? 'WASD 이동 · Space/Ctrl 상승/하강 · 마우스 방향 · 좌/우클릭 무장' : v.d.kind === 'ship' ? 'W/S 기관 · A/D 타 · 마우스 함포 조준 · 좌클릭/우클릭/X/R 무장' + (v.d.sub ? ' · Z 잠항 / Space 부상' : '') : 'W/S 가속 · A/D 조향 · 마우스 포탑 · 좌/우클릭 사격'), 'info');
};
RT.exitVehicle = function (v, forced) {
  const h = v.driver;
  if (!h) return;
  if (!v.d.mother) for (const s of RT.passengers(v)) if (s.role === 'squad' && s.leader === h) RT.disembark(s, v, forced);
  if (v.d.mother) { v.driver = null; h.veh = null; v.pside = false; v.in = {}; h.aboard = v; h.station = null; h.lx = RT.MS.stations.pilot[0] - 6; h.ly = 0; const w = RT.msToWorld(v, h.lx, h.ly); h.x = w.x; h.y = w.y; h.z = v.z; return; }
  if (v.d.kind === 'ship') {
    const pos = W().randomWalkable(v.x, v.y, v.d.W / 2 + 2, Math.max(90, v.d.L * 0.75)) || (forced ? W().randomWalkable(v.x, v.y, 50, 900) : null);
    if (!pos) { if (!forced) G.Net.notify(h.pid, '바다 한가운데서는 하선할 수 없습니다. 해안에 붙이세요.', 'bad'); else { v.driver = null; h.veh = null; RT.damage(h, 999, true, v.lastAtt); } return; }
    v.driver = null; h.veh = null; v.pside = false; v.in = {};
    h.x = pos.x; h.y = pos.y; h.z = W().ground(pos.x, pos.y);
    return;
  }
  const air = v.z - W().surface(v.x, v.y) > 4;
  if (!forced && v.d.kind === 'jet' && (v.spd > v.d.stall * 0.6 || air)) { v.crash = 6; G.Net.notify(h.pid, '비상 탈출! 낙하산 강하', 'bad'); }
  if (!forced && v.d.kind === 'heli' && air) { v.crash = 5; }
  v.driver = null; h.veh = null; v.pside = false;
  let pos = null;
  for (const a of [Math.PI / 2, -Math.PI / 2, Math.PI, 0]) {
    const x = v.x + Math.cos(v.yaw + a) * (v.d.W / 2 + 1.5), y = v.y + Math.sin(v.yaw + a) * (v.d.W / 2 + 1.5);
    if (!W().collides(x, y, 0.4)) { pos = { x, y }; break; }
  }
  if (!pos) pos = W().randomWalkable(v.x, v.y, 3, 40) || { x: v.x, y: v.y };
  h.x = pos.x; h.y = pos.y;
  h.z = air && !forced ? v.z : W().ground(h.x, h.y);
  if (h.z > W().ground(h.x, h.y) + 3) h.chute = true;
};

// ------------------------------------------------------------ 이동
// 외계 궤도 요새 갑판 (상공 15km)
RT.fortress = () => { const A = G.S.alien; return A && !A.fallen && A.fortress && !A.fortress.down ? A.fortress : null; };
RT.platformZ = function (x, y, z) {
  if (z === undefined || z > 20000) { const pz = RT.amsPlat ? RT.amsPlat(x, y, z) : -1e9; if (pz > -1e8 || z !== undefined) return pz; }
  const F = RT.fortress();
  if (!F || Math.hypot(x - F.x, y - F.y) > G.FORTRESS.r) return -1e9;
  return F.z + G.FORTRESS.deck;
};
RT.highBlocked = (e, x, y) => e.z > 3000 && RT.platformZ(x, y, e.z) < -1e8 && !e.air;
const tryMove = (e, a, d) => {
  const nx = e.x + Math.cos(a) * d, ny = e.y + Math.sin(a) * d;
  if (e.z > 3000 ? RT.platformZ(nx, ny, e.z) > -1e8 && !(RT.amsSolid && RT.amsSolid(nx, ny, e.z, e.r)) : !W().collides(nx, ny, e.r)) { e.x = nx; e.y = ny; return true; }
  return false;
};
RT.moveToward = function (e, tx, ty, sp, dt) {
  const a = Math.atan2(ty - e.y, tx - e.x), d = sp * dt;
  e.moving = 1;
  if (tryMove(e, a, d)) { e.stuck = Math.max(0, e.stuck - dt); return true; }
  for (const k of [0.7, 1.4, 2.1]) if (tryMove(e, a + e.side * k, d)) return true;
  for (const k of [0.7, 1.4]) if (tryMove(e, a - e.side * k, d)) { e.side = -e.side; return true; }
  e.stuck += dt;
  if (e.stuck > 1) { e.side = -e.side; e.stuck = 0; e.goal = null; }
  return false;
};

// ------------------------------------------------------------ 메인 틱
RT.update = function (dt) {
  RT.t += dt;
  RT.msAboardPre();
  for (const p of Object.values(G.S.players)) if (p.online && p._e) RT.controlPlayer(p, p._e, dt);
  RT.msAboardPost();
  for (const h of RT.humans) if (!h.dead && !h.veh && !h.pid && !h.roomNpc && !(h.stunT > RT.t)) RT.aiHuman(h, dt);
  for (const h of RT.humans) {
    if (h.cd > 0) h.cd -= dt;
    if (h.rl > 0) { h.rl -= dt; if (h.rl <= 0) h.mag = G.WEAPONS[h.weapon].mag; }
    if (h.hitT > 0) h.hitT -= dt;
    if (h.room && !h.veh) { h.z = h.room.z; h.air = false; h.vz = 0; if (!RT.roomBound(h.room, h.x, h.y)) { h.x = G.clamp(h.x, h.room.x - h.room.w / 2 + 1, h.room.x + h.room.w / 2 - 1); h.y = G.clamp(h.y, h.room.y - h.room.d / 2 + 1, h.room.y + h.room.d / 2 - 1); } continue; }
    if (!h.veh && !h.dead && !h.aboard) {
      const pz = RT.platformZ(h.x, h.y, h.z);
      if (h.z > 3000 && pz > -1e8 && !h.air && !h.chute) { h.z = pz; continue; }
      if (h.z > 3000 && pz < -1e8 && !h.air && !h.chute) { h.air = true; h.vz = 0; }
      const g = Math.max(W().ground(h.x, h.y), h.z >= pz - 3 ? pz : -1e9);
      if (h.chute) { h.z -= 6 * dt; if (h.z <= g) { h.z = g; h.chute = false; } }
      else if (h.air) {
        if (!h.odmFly) h.vz = (h.vz || 0) - GRAV * (h.agv ? (h.agDash > RT.t ? 0.15 : 0.55) : h.glide && h.vz < 0 ? 0.12 : 0.75) * dt;
        if (h.glide && h.vz < -3) h.vz = -3;
        h.z += h.vz * dt;
        const floor = Math.max(g, W().tileAt(h.x, h.y) === W().TT.BUILD ? W().buildingH(h.x, h.y) : g);
        if (h.z <= floor) {
          if (floor > 3000) { h.z = floor; h.vz = 0; h.jumps = 0; h.air = false; continue; }
          const n0 = h.fac >= 0 ? G.S.nations[h.fac] : null;
          if (h.vz < -14 && !h.odmOn && !(n0 && Sim.eff(n0).garmor)) RT.damage(h, (-h.vz - 14) * 8, true, null);
          h.z = floor; h.vz = 0; h.jumps = 0; if (floor <= g + 0.1) h.air = false;
        }
      } else h.z = Math.max(g, W().tileAt(h.x, h.y) === W().TT.WATER ? 0 : g);
    }
  }
  RT.satTick(dt);
  if (!(RT._domeT > RT.t)) { RT._domeT = RT.t + 1; RT.domeTick(); }
  RT.motherTick();
  RT.emergencyTick();
  for (const v of RT.vehicles) if (!v.dead) RT.updVehicle(v, dt);
  for (const v of RT.vehicles) if (v.mother !== undefined && !v.dead) RT.msDockedPos(v);
  for (const h of RT.humans) if (h.veh) { h.x = h.veh.x; h.y = h.veh.y; h.z = h.veh.z; }
  RT.msAboardPre();
  RT.updProjs(dt);
  for (const k of RT.pickups) {
    k.life -= dt;
    for (const p of Object.values(G.S.players)) {
      const h = p._e;
      if (h && !h.dead && Math.hypot(k.x - h.x, k.y - h.y) < (h.veh ? 4 : 1.5)) { k.life = 0; p.money += k.v; G.Net.send(p.id, { t: 'float', msg: '+' + G.money(k.v) }); break; }
    }
  }
  RT.pickups = RT.pickups.filter((k) => k.life > 0);
  RT.noise = RT.noise.filter((n) => RT.t - n.t < 3);
  RT.humans = RT.humans.filter((h) => !h.dead || h.pid);
  RT.vehicles = RT.vehicles.filter((v) => !v.dead);
  RT.fx = RT.fx.filter((f) => RT.t - f.tm < 1);
  if (G.Cmd) G.Cmd.update(dt);
};

RT.controlPlayer = function (p, h, dt) {
  if (h.dead) {
    h.deadT -= dt;
    if (h.deadT <= 0) RT.respawn(h);
    return;
  }
  const inp = p.input || {};
  const k = inp.k || {};
  p.x = h.x; p.y = h.y; p.hp = h.hp; h.fac = p.nation;
  RT.hyperTick(p);
  if (RT.transitTick(p)) { h.moving = 0; return; }
  if (h.veh && h.passenger) { h.yaw = inp.cy || 0; return; }
  if (h.veh && h.veh.podAtt) return RT.drivePodAtt(p, h.veh, inp);
  if (h.veh && h.veh.d.kind === 'mech') return RT.driveMech(p, h.veh, inp, dt);
  if (h.veh) return RT.drivePlayer(p, h.veh, inp, dt);
  if (h.stunT > RT.t) { h.moving = 0; return; }
  { const k0 = inp.k || {}; h.shUp = !!k0.b && !h.veh && !h.aboard && !!RT.shieldOf(h) && !(h.sh.brokeT > RT.t); if (h.sh) RT.shieldTick(h, dt); }
  if (h.station && h.aboard) { h.yaw = inp.cy || 0; if (inp.f1) RT.motherFire(h.aboard, h.station, inp.aim, p.id, !p._sfPrev); p._sfPrev = !!inp.f1; return; }
  if (h.chute) return;
  const cy = inp.cy || 0;
  let mf = (k.w ? 1 : 0) - (k.s ? 1 : 0), ms = (k.d ? 1 : 0) - (k.a ? 1 : 0);
  h.moving = mf || ms ? 1 : 0;
  const nat = P.nation(p), eff = nat ? Sim.eff(nat) : null;
  // 반중력 기동: 다단 점프(4회) · 초공간 도약(X) · 공중 자유 이동 · 활공(Space 유지)
  const ag = !!(eff && eff.fly);
  if (ag && !h.room && !h.aboard && !h.veh) { RT.agMove(p, h, inp, k, mf, ms, cy, dt); h.yaw = cy; h.pitch = inp.cp || 0; h.ads = !!inp.ads; h.weapon = p.weapons[p.cur] || 'pistol'; { const W1 = G.WEAPONS[h.weapon]; if (inp.f1 && (W1.auto || !p._fired) && inp.aim && !(h.shUp && !RT.SHIELDS[h.sh.tier].energy)) { if (RT.humanFire(h, inp.aim[0], inp.aim[1], inp.aim[2])) p._fired = true; } if (!inp.f1) { p._fired = false; h.chargeT = 0; } } if (h.hp < h.maxHp && RT.t - (h.lastHit || 0) > (nat && nat.techs.fut_nano ? 2 : 6)) h.hp = Math.min(h.maxHp, h.hp + dt * (nat && nat.techs.fut_nano ? 15 : 3)); return; }
  h.agv = false;
  if (k.space && !p._sp) {
    if (!h.air) { h.air = true; h.vz = ag ? 11 : 5; h.jumps = 1; }
    else if (ag && (h.jumps || 0) < 4) { h.vz = Math.max(h.vz, 0) + 10; h.jumps = (h.jumps || 0) + 1; RT.fxAdd({ k: 'bl', x: h.x, y: h.y, z: h.z, r: 1 }); }
  }
  p._sp = !!k.space;
  h.glide = ag && !!k.space;
  if (ag) {
    // X: 대시 도약 (초고속 돌진) — 제한 없음
    if (k.x && !p._bx) {
      let dx = Math.cos(cy) * mf - Math.sin(cy) * ms, dy = Math.sin(cy) * mf + Math.cos(cy) * ms, dz = 0;
      if (!mf && !ms) { const cp = inp.cp || 0; dx = Math.cos(cy) * Math.cos(cp); dy = Math.sin(cy) * Math.cos(cp); dz = Math.sin(cp); }
      const l = Math.hypot(dx, dy, dz) || 1;
      h.dash = { x: dx / l, y: dy / l, z: dz / l, t: 0.22 };
      h.protect = Math.max(h.protect || 0, RT.t + 0.3);
      RT.fxAdd({ k: 'bl', x: h.x, y: h.y, z: h.z + 1, r: 2 });
    }
    // Z: 공간 도약 (조준점으로 순간이동, 최대 500m) — 제한 없음
    if (k.z && !p._bz && inp.aim) RT.warp(h, inp.aim[0], inp.aim[1], inp.aim[2], 500);
  }
  p._bx = !!k.x; p._bz = !!k.z;
  if (h.dash) {
    const sp = 170 * dt, nx = h.x + h.dash.x * sp, ny = h.y + h.dash.y * sp, nz = Math.max(W().ground(nx, ny), h.z + h.dash.z * sp);
    if (W().blocked3(nx, ny, nz + 0.8) || (W().tileAt(nx, ny) === W().TT.WATER && nz < 0.5)) h.dash.t = 0;
    else { h.x = G.clamp(nx, 5, W().PW - 5); h.y = G.clamp(ny, 5, W().PH - 5); if (nz > W().ground(nx, ny) + 0.3) { h.air = true; h.z = nz; h.vz = Math.max(h.vz || 0, h.dash.z * 20); } }
    if (Math.random() < 0.6) RT.fxAdd({ k: 'tr', x: h.x, y: h.y, z: h.z + 1 });
    h.dash.t -= dt;
    if (h.dash.t <= 0) h.dash = null;
    mf = ms = 0;
  }
  if (mf || ms) {
    const l = Math.hypot(mf, ms);
    const tile = W().tileAt(h.x, h.y);
    const sp = (h.shUp ? RT.SHIELDS[h.sh.tier].slow : 1) * (h.air ? (ag ? 18 : 4) : h.speed * (ag ? 1.4 : 1)) * (k.shift ? 1.65 : 1) * (tile === W().TT.FOREST || tile === W().TT.JUNGLE || tile === W().TT.SNOW ? 0.8 : 1) * (eff && eff.hp >= 0.6 ? 1.25 : 1);
    const ax = (Math.cos(cy) * mf - Math.sin(cy) * ms) / l, ay = (Math.sin(cy) * mf + Math.cos(cy) * ms) / l;
    const nx = h.x + ax * sp * dt, ny = h.y + ay * sp * dt;
    const blocked = (x, y) => (h.room ? !RT.roomBound(h.room, x, y) : h.aboard || h.z > 3000 ? false : h.air ? W().blocked3(x, y, h.z + 0.5) || (W().tileAt(x, y) === W().TT.WATER && h.z < 0.5) : W().collides(x, y, h.r));
    if (!blocked(nx, h.y)) h.x = nx;
    if (!blocked(h.x, ny)) h.y = ny;
    h.x = G.clamp(h.x, 2, W().PW - 2); h.y = G.clamp(h.y, 2, W().PH - 2);
  }
  h.yaw = cy; h.pitch = inp.cp || 0; h.ads = !!inp.ads;
  h.weapon = p.weapons[p.cur] || 'pistol';
  const W0 = G.WEAPONS[h.weapon];
  if (inp.f1 && (W0.auto || !p._fired) && inp.aim && !(h.shUp && !RT.SHIELDS[h.sh.tier].energy)) { if (RT.humanFire(h, inp.aim[0], inp.aim[1], inp.aim[2])) p._fired = true; }
  if (!inp.f1) { p._fired = false; h.chargeT = 0; }
  if (h.hp < h.maxHp && RT.t - (h.lastHit || 0) > (nat && nat.techs.fut_nano ? 2 : 6)) h.hp = Math.min(h.maxHp, h.hp + dt * (nat && nat.techs.fut_nano ? 15 : 3));
};

RT.drivePlayer = function (p, v, inp, dt) {
  const k = inp.k || {}, d = v.d;
  if (d.gf && k.b && !p._bb) RT.hyperDash(v);
  else if (false) {
    // 반중력 함대: 초공간 도약 — 조준점으로 순간이동 (최대 4km)
    v.boostT = RT.t + 1.5;
    let tx = inp.aim[0], ty = inp.aim[1];
    const dd = Math.hypot(tx - v.x, ty - v.y);
    if (dd > 4000) { tx = v.x + ((tx - v.x) / dd) * 4000; ty = v.y + ((ty - v.y) / dd) * 4000; }
    RT.fxAdd({ k: 'wp', x: v.x, y: v.y, z: v.z, r: d.L * 0.3 });
    v.x = G.clamp(tx, 150, W().PW - 150); v.y = G.clamp(ty, 150, W().PH - 150);
    v.z = Math.max(W().surface(v.x, v.y), W().buildingH(v.x, v.y)) + 30 + (v.alt || 0);
    RT.fxAdd({ k: 'wp', x: v.x, y: v.y, z: v.z, r: d.L * 0.3 });
  } else if (!d.gf && (d.hover || d.vtol) && k.b && !p._bb && (v.boostT || 0) < RT.t) {
    v.boostT = RT.t + 3;
    const f = d.kind === 'jet' ? fwd(v) : { x: Math.cos(v.yaw), y: Math.sin(v.yaw), z: 0 };
    const dist = d.kind === 'jet' ? 300 : 120, sx = v.x, sy = v.y, sz = v.z;
    let x = sx, y = sy, z = sz;
    for (let s = 5; s <= dist; s += 5) { const nx = sx + f.x * s, ny = sy + f.y * s, nz = sz + f.z * s; if ((d.kind === 'jet' ? W().blocked3(nx, ny, nz) : W().solidHover(nx, ny)) || nx < 50 || ny < 50 || nx > W().PW - 50 || ny > W().PH - 50) break; x = nx; y = ny; z = nz; }
    RT.fxAdd({ k: 'bl', x: sx, y: sy, z: sz + 2, r: 8 }); v.x = x; v.y = y; if (d.kind === 'jet') v.z = z; RT.fxAdd({ k: 'bl', x, y, z: v.z + 2, r: 8 });
  }
  p._bb = !!k.b;
  const aim = inp.aim || [v.x + Math.cos(inp.cy || 0) * 500, v.y + Math.sin(inp.cy || 0) * 500, v.z];
  if (d.kind === 'ground') {
    v.in = { thr: (k.w ? 1 : 0) - (k.s ? 1 : 0), st: (k.d ? 1 : 0) - (k.a ? 1 : 0) };
    const ta = Math.atan2(aim[1] - v.y, aim[0] - v.x);
    v.turret = d.turret ? (d.tank ? turnTo(v.turret, ta, 0.9, dt) : ta) : v.yaw;
    const hd = Math.hypot(aim[0] - v.x, aim[1] - v.y);
    v.gunPitch = G.clamp(Math.atan2(aim[2] - (v.z + d.H * 0.85), hd), -0.15, d.tank ? 0.35 : 0.9);
    const dir = { x: Math.cos(v.turret) * Math.cos(v.gunPitch), y: Math.sin(v.turret) * Math.cos(v.gunPitch), z: Math.sin(v.gunPitch) };
    v._aimPt = aim;
    [inp.f1, inp.f2, inp.f3].forEach((on, i) => { if (on && v.weapons[i]) RT.vehFire(v, i, dir.x, dir.y, G.WEAPONS[v.weapons[i]].arc ? 0.8 : dir.z); });
  } else if (d.kind === 'ship') {
    v.in = { thr: (k.w ? 1 : 0) - (k.s ? 1 : 0), st: (k.d ? 1 : 0) - (k.a ? 1 : 0), up: (k.space ? 1 : 0) - (k.z ? 1 : 0) };
    const gx = v.x + Math.cos(v.yaw) * d.L * 0.3, gy = v.y + Math.sin(v.yaw) * d.L * 0.3;
    v.turret = turnTo(v.turret, Math.atan2(aim[1] - gy, aim[0] - gx), 0.8, dt);
    const hd = Math.hypot(aim[0] - gx, aim[1] - gy);
    v.gunPitch = G.clamp(Math.atan2(aim[2] - (v.z + d.H * 0.35), hd), -0.1, 0.8);
    v._aimPt = aim;
    if (d.mother) {
      const roles = ['beam', 'jugg', 'nuke', 'msl'];
      const prev = p._mfPrev || [];
      [inp.f1, inp.f2, inp.f3, inp.f4].forEach((on, i) => { const r = roles[i]; if (on && !(v.crew && v.crew[r])) RT.motherFire(v, r, inp.aim || aim, p.id, !prev[i]); });
      p._mfPrev = [!!inp.f1, !!inp.f2, !!inp.f3, !!inp.f4];
      return;
    }
    [inp.f1, inp.f2, inp.f3, inp.f4].forEach((on, i) => {
      const wk = v.weapons[i];
      if (!on || !wk) return;
      const W0 = G.WEAPONS[wk];
      if (W0.homing) {
        if (v['_f' + i] && !W0.auto) return;
        v['_f' + i] = true;
        const tgt = RT.nearestHostile(v, aim[0], aim[1], aim[2], W0.homing, W0.homing === 'air' ? 1500 : 800);
        if (!tgt && W0.homing === 'air') return G.Net.notify(p.id, '조준점 근처에 적 항공기가 없습니다', 'bad');
        const tx = (tgt || { x: aim[0] }).x - v.x, ty = (tgt || { y: aim[1] }).y - v.y, l = Math.hypot(tx, ty) || 1;
        RT.vehFire(v, i, tx / l, ty / l, 0.3, tgt);
      } else {
        const dir = { x: Math.cos(v.turret) * Math.cos(v.gunPitch), y: Math.sin(v.turret) * Math.cos(v.gunPitch), z: Math.sin(v.gunPitch) };
        RT.vehFire(v, i, dir.x, dir.y, dir.z);
      }
    });
    [inp.f1, inp.f2, inp.f3, inp.f4].forEach((on, i) => { if (!on) v['_f' + i] = false; });
  } else if (d.kind === 'heli') {
    v.in = { mf: (k.w ? 1 : 0) - (k.s ? 1 : 0), ms: (k.d ? 1 : 0) - (k.a ? 1 : 0), up: (k.space ? 1 : 0) - (k.ctrl ? 1 : 0) };
    v.yaw = turnTo(v.yaw, inp.cy || 0, 1.6, dt);
    const dx = aim[0] - v.x, dy = aim[1] - v.y, dz = aim[2] - v.z;
    if (v.z - W().surface(v.x, v.y) > 3) [inp.f1, inp.f2, inp.f3].forEach((on, i) => { if (on && v.weapons[i]) RT.vehFire(v, i, dx, dy, dz); });
  } else {
    const st = inp.st || [0, 0, 0];
    v.in = { sp: G.clamp(+st[0] || 0, -1, 1), sr: G.clamp(+st[1] || 0, -1, 1), sy: G.clamp(+st[2] || 0, -1, 1), up: d.vtol ? (k.space ? 1 : 0) - (k.z ? 1 : 0) : 0 };
    if (k.shift) v.thr = Math.min(1, v.thr + dt * 0.6);
    if (k.ctrl) v.thr = Math.max(0, v.thr - dt * 0.6);
    const f = fwd(v);
    [inp.f1, inp.f2, inp.f3].forEach((on, i) => {
      if (!on || !v.weapons[i]) return;
      const W0 = G.WEAPONS[v.weapons[i]];
      if (!W0.auto && v['_f' + i]) return;
      v['_f' + i] = true;
      let tgt = null;
      if (W0.homing) { tgt = RT.seek({ x: v.x, y: v.y, z: v.z, vx: f.x, vy: f.y, vz: f.z, owner: v }, W0.homing, W0.range); if (!tgt && W0.homing === 'air') return G.Net.notify(p.id, '록온 대상 없음', 'bad'); }
      RT.vehFire(v, i, f.x, f.y, f.z, tgt);
    });
    [inp.f1, inp.f2, inp.f3].forEach((on, i) => { if (!on) v['_f' + i] = false; });
  }
};

// ------------------------------------------------------------ 차량 물리
RT.updVehicle = function (v, dt) {
  const d = v.d;
  for (let i = 0; i < v.cd.length; i++) { if (v.cd[i] > 0) v.cd[i] -= dt; if (v.rl[i] > 0) { v.rl[i] -= dt; if (v.rl[i] <= 0) v.mag[i] = G.WEAPONS[v.weapons[i]].mag; } }
  if (v.hitT > 0) v.hitT -= dt;
  if (v.ai === 'traffic') return RT.aiTraffic(v, dt);
  if (d.kind === 'sat' || v.aboardMs || v.podAtt) return;
  if (d.kind === 'static') {
    if (!v.weapons.length || v.stunT > RT.t) return;
    v.tgtT -= dt;
    if (v.tgtT <= 0) { v.tgtT = 0.7; v.tgt = RT.findTarget(v, v.baseId !== undefined ? G.WEAPONS[v.weapons[0]].range : 2500, true); if (v.tgt && v.tgt.kind === 'h' && Math.hypot(v.tgt.x - v.x, v.tgt.y - v.y) > (v.baseId !== undefined ? 700 : 350)) v.tgt = null; if (v.tgt && v.secret && Math.hypot(v.tgt.x - v.x, v.tgt.y - v.y) > 600 && !(v.hitT > 0)) v.tgt = null; }
    const t = v.tgt;
    if (t && !t.dead && !(t.kind === 'h' && t.veh) && !(t.protect > RT.t)) { const c = center(t, v), dist = Math.hypot(c.x - v.x, c.y - v.y, c.z - v.z), tt = dist / 1200, vx = t.vel ? t.vel.x : 0, vy = t.vel ? t.vel.y : 0, vz = t.vel ? t.vel.z : 0; const dx = c.x + vx * tt - v.x, dy = c.y + vy * tt - v.y, dz = c.z + vz * tt - v.z - 6; const l = Math.hypot(dx, dy, dz); v.turret = Math.atan2(dy, dx); RT.vehFire(v, 0, dx / l, dy / l, dz / l); }
    return;
  }
  if (v.stunT > RT.t && !v.driver) v.in = {};
  else if (v.ai === 'mil') RT.aiVehicle(v, dt);
  if (v.ai === 'boat') { if (!v.goal || Math.hypot(v.goal.x - v.x, v.goal.y - v.y) < 60) v.goal = W().randomWater(v.x, v.y, 300, 1500) || { x: v.x + 100, y: v.y }; const a = Math.atan2(v.goal.y - v.y, v.goal.x - v.x); v.in = { thr: 0.6, st: G.clamp(G.angNorm(a - v.yaw) * 2, -1, 1) }; }
  if (v.ai === 'flight' && G.Cmd) G.Cmd.aiMember(v, dt);
  if (v.crash > 0) {
    v.crash -= dt;
    v.pitch = Math.max(-0.8, v.pitch - dt * 0.25);
    if (v.q) RT.setEuler(v);
    const f = fwd(v);
    v.x += f.x * v.spd * dt; v.y += f.y * v.spd * dt; v.z += f.z * v.spd * dt - 8 * dt;
    if (Math.random() < 0.4) RT.fxAdd({ k: 's', x: v.x, y: v.y, z: v.z });
    if (v.crash <= 0 || v.z <= RT.floorAt(v.x, v.y, v.z) + 1 || W().blocked3(v.x, v.y, v.z)) RT.kill(v, v.lastAtt || null);
    return;
  }
  const inp = v.driver || v.ai ? v.in || {} : {};
  if (d.kind === 'ground') RT.physGround(v, inp, dt);
  else if (d.kind === 'ship') RT.physShip(v, inp, dt);
  else if (d.kind === 'mech') RT.physMech(v, inp, dt);
  else if (d.kind === 'heli') RT.physHeli(v, inp, dt);
  else if (v.ai === 'flight' || v.ai === 'mil') RT.physJetAI(v, dt);
  else RT.physJet(v, inp, dt);
  v.x = G.clamp(v.x, 5, W().PW - 5); v.y = G.clamp(v.y, 5, W().PH - 5);
  if (v.hp < v.maxHp * 0.3 && Math.random() < 0.1) RT.fxAdd({ k: 's', x: v.x, y: v.y, z: v.z + 1 });
};

RT.physGround = function (v, inp, dt) {
  const d = v.d, tile = W().tileAt(v.x, v.y), TT = W().TT;
  const onRoad = tile === TT.ROAD || tile === TT.BRIDGE || tile === TT.RUNWAY || tile === TT.PLAZA || tile === TT.BASE;
  const maxS = d.speed * (d.hover ? 1 : onRoad ? 1 : W().slow(tile) * (d.tank ? 1.1 : 0.8));
  const thr = inp.thr || 0;
  if (thr) v.spd += thr * d.accel * dt * (thr * v.spd < 0 ? 2.2 : 1);
  else v.spd *= 1 - dt * 0.8;
  v.spd = G.clamp(v.spd, -maxS * 0.35, maxS);
  const st = inp.st || 0;
  v.yaw += st * d.turn * dt * (d.tank ? 1 : G.clamp(v.spd / 6, -1, 1));
  const nx = v.x + Math.cos(v.yaw) * v.spd * dt, ny = v.y + Math.sin(v.yaw) * v.spd * dt;
  const rr = d.W * 0.45;
  if (d.hover) {
    if (!W().solidHover(nx, ny) && !W().solidHover(nx + rr, ny + rr) && !W().solidHover(nx - rr, ny - rr)) { v.x = nx; v.y = ny; } else v.spd *= -0.3;
    v.z = G.lerp(v.z, W().surface(v.x, v.y) + 1.6, Math.min(1, dt * 6));
    return;
  }
  // 외계 마더쉽 내부/외피 위: 평평한 바닥, 기둥·벽 충돌
  if (v.z > 20000 && RT.platformZ(v.x, v.y, v.z) > -1e8) {
    if (!RT.amsSolid(nx, ny, v.z, rr) && RT.platformZ(nx, ny, v.z) > -1e8) { v.x = nx; v.y = ny; } else v.spd *= -0.3;
    v.z = RT.floorAt(v.x, v.y, v.z);
    return;
  }
  // 경사
  const g0 = W().ground(v.x, v.y), g1 = W().ground(nx, ny), slope = (g1 - g0) / Math.max(0.01, Math.hypot(nx - v.x, ny - v.y));
  if (slope > 0.6) v.spd *= 0.9;
  if (!W().collides(nx, ny, rr)) { v.x = nx; v.y = ny; }
  else {
    if (Math.abs(v.spd) > 12 && !d.tank) RT.damage(v, Math.abs(v.spd) * 4, true, null);
    if (!W().collides(nx, v.y, rr)) v.x = nx; else if (!W().collides(v.x, ny, rr)) v.y = ny; else v.spd *= -0.3;
    v.spd *= 0.6;
  }
  v.z = W().ground(v.x, v.y);
  if (Math.abs(v.spd) > 4) for (const h of RT.humans) {
    if (h.dead || h.veh || Math.abs(h.x - v.x) > 8 || Math.abs(h.y - v.y) > 8) continue;
    // 차량 OBB 근사
    const dx = h.x - v.x, dy = h.y - v.y, lx = dx * Math.cos(-v.yaw) - dy * Math.sin(-v.yaw), ly = dx * Math.sin(-v.yaw) + dy * Math.cos(-v.yaw);
    if (Math.abs(lx) < d.L / 2 + 0.4 && Math.abs(ly) < d.W / 2 + 0.4 && !(v.runHit[h.id] > RT.t)) {
      v.runHit[h.id] = RT.t + 0.6;
      RT.damage(h, Math.abs(v.spd) * 6, true, v);
      h.x += Math.cos(v.yaw) * 2; h.y += Math.sin(v.yaw) * 2;
    }
  }
  for (const o of RT.vehicles) {
    if (o === v || o.dead || o.d.kind !== 'ground' || Math.abs(o.x - v.x) > 15 || Math.abs(o.y - v.y) > 15) continue;
    const dx = o.x - v.x, dy = o.y - v.y, dd = Math.hypot(dx, dy), mn = (d.L + o.d.L) * 0.3;
    if (dd < mn && dd > 0.01) {
      const push = (mn - dd) / 2;
      if (!W().collides(v.x - (dx / dd) * push, v.y - (dy / dd) * push, rr)) { v.x -= (dx / dd) * push; v.y -= (dy / dd) * push; }
      if (!W().collides(o.x + (dx / dd) * push, o.y + (dy / dd) * push, o.d.W * 0.45)) { o.x += (dx / dd) * push; o.y += (dy / dd) * push; }
      if (Math.abs(v.spd) > 8) { RT.damage(o, Math.abs(v.spd) * 3, true, v); v.spd *= 0.5; }
    }
  }
};

RT.nearestHostile = function (src, x, y, z, mode, r) {
  let best = null, bd = r;
  for (const t of RT.vehicles) {
    if (t.dead || !(t.driver || t.ai) || t === src) continue;
    if (mode !== 'any' && (mode === 'air' ? !isAir(t) : isAir(t))) continue;
    if ((mode === 'ship' || mode === 'naval') && t.d.kind !== 'ship') continue;
    if (mode === 'naval' && RT.subHidden(t) && Math.hypot(t.x - x, t.y - y) > 800) continue;
    if (!RT.hostile(src, t)) continue;
    const c = center(t, { x, y }), d = Math.hypot(c.x - x, c.y - y, mode === 'air' ? c.z - z : 0);
    if (d < bd) { bd = d; best = t; }
  }
  return best;
};
// 함선: 수면 위 이동, 관성, 속도 비례 타효, 좌초
RT.physShip = function (v, inp, dt) {
  const d = v.d, thr = inp.thr || 0;
  if (thr) v.spd += thr * d.accel * dt * (thr * v.spd < 0 ? 1.5 : 1);
  else v.spd *= 1 - dt * 0.08;
  v.spd = G.clamp(v.spd, -d.speed * 0.3, d.speed * (d.sub && v.z < -4 ? 0.8 : 1));
  const rud = G.clamp(Math.abs(v.spd) / (d.speed * 0.25), 0.15, 1) * Math.sign(v.spd || 1);
  v.yaw += (inp.st || 0) * d.turn * dt * rud;
  v.roll = G.lerp(v.roll, -(inp.st || 0) * 0.06 * Math.min(1, Math.abs(v.spd) / d.speed), dt);
  const fx = Math.cos(v.yaw), fy = Math.sin(v.yaw), nx = v.x + fx * v.spd * dt, ny = v.y + fy * v.spd * dt;
  const bow = Math.sign(v.spd || 1) * d.L * 0.48;
  if (d.grav) {
    // 반중력 함선: 바다·육지 위를 떠서 항행 (고층 건물은 넘어감)
    const bx = nx + fx * bow, by = ny + fy * bow;
    const hiF = v.z > 20000 && RT.amsIn(nx, ny) ? RT.floorAt(nx, ny, v.z) : null;
    const want = v.spaceZ ? v.spaceZ - (v.alt || 0) : hiF !== null ? hiF + (v.z < G.AMS.z + G.AMS.H - 50 ? 40 : d.mother ? 1500 : 60) : Math.max(W().surface(bx, by), W().surface(nx, ny), W().buildingH(bx, by), W().buildingH(nx, ny)) + (d.mother ? 1500 : d.giant ? 120 : 30);
    v.alt = G.clamp((v.alt || 0) + (inp.up || 0) * (d.mother ? 250 : d.giant ? 120 : 25) * dt, 0, d.mother ? 12000 : d.space ? 15500 : d.giant ? 2500 : 600);
    if (nx > 100 && ny > 100 && nx < W().PW - 100 && ny < W().PH - 100) { v.x = nx; v.y = ny; } else v.spd *= -0.2;
    v.z = G.lerp(v.z, want + (hiF !== null && v.z < G.AMS.z + G.AMS.H - 50 ? Math.min(v.alt || 0, G.AMS.H - 400) : v.alt), Math.min(1, dt * 1.5));
    v.vel = { x: fx * v.spd, y: fy * v.spd, z: 0 };
    return;
  }
  if (W().isWater(nx + fx * bow, ny + fy * bow) && W().isWater(nx, ny)) { v.x = nx; v.y = ny; }
  else { if (Math.abs(v.spd) > 5 && !(v.groundT > RT.t)) { v.groundT = RT.t + 1.5; RT.damage(v, Math.abs(v.spd) * 25, true, null); if (v.driver) G.Net.notify(v.driver.pid, '⚠ 좌초! 후진(S)으로 빠져나오세요', 'bad'); } v.spd *= -0.2; }
  if (d.sub) {
    const floor = W().ground(v.x, v.y) + d.W * 0.6 + 2;
    v.depth = G.clamp((v.depth || 0) + (inp.up || 0) * (d.dive || 4) * dt, Math.max(floor, -(d.maxDepth || 300) * 1.15), 0);
    if ((v.depth || 0) <= floor + 0.5 && (inp.up || 0) < 0 && Math.abs(v.spd) > 4 && !(v.groundT > RT.t)) { v.groundT = RT.t + 1.5; RT.damage(v, Math.abs(v.spd) * 30, true, null); if (v.driver) G.Net.notify(v.driver.pid, '⚠ 해저에 충돌! 부상(Space)하세요', 'bad'); }
    v.z = v.depth;
    if (v.z < -(d.maxDepth || 300) && !(v.crushT > RT.t)) { v.crushT = RT.t + 1; RT.damage(v, v.maxHp * 0.04, true, null); if (v.driver) G.Net.notify(v.driver.pid, '⚠ 압궤 심도 초과! 선체 손상 — 부상하세요 (최대 ' + d.maxDepth + 'm)', 'bad'); }
  }
  else v.z = Math.sin(RT.t * 0.7 + v.id) * 0.3;
  v.vel = { x: fx * v.spd, y: fy * v.spd, z: 0 };
};
RT.physHeli = function (v, inp, dt) {
  const d = v.d, hi = v.z > 20000, g = hi ? RT.floorAt(v.x, v.y, v.z) : W().surface(v.x, v.y);
  const piloted = !!(v.driver || v.ai);
  const agl = v.z - g;
  if (piloted) {
    const mf = inp.mf || 0, ms = inp.ms || 0;
    const ax = Math.cos(v.yaw) * mf - Math.sin(v.yaw) * ms, ay = Math.sin(v.yaw) * mf + Math.cos(v.yaw) * ms;
    if (agl > 2) { v.vx += ax * d.accel * dt; v.vy += ay * d.accel * dt; }
    v.vz = G.lerp(v.vz, (inp.up || 0) * 9, dt * 2);
    v.pitch = G.lerp(v.pitch, -mf * 0.25, dt * 3); v.roll = G.lerp(v.roll, ms * 0.25, dt * 3);
  } else { v.vz = G.lerp(v.vz, -6, dt); v.pitch *= 0.95; v.roll *= 0.95; }
  v.vx *= 1 - dt * 0.4; v.vy *= 1 - dt * 0.4;
  const s = Math.hypot(v.vx, v.vy);
  if (s > d.speed) { v.vx *= d.speed / s; v.vy *= d.speed / s; }
  const nx = v.x + v.vx * dt, ny = v.y + v.vy * dt, nz = v.z + v.vz * dt;
  if ((hi ? RT.amsSolid(nx, ny, nz, d.L * 0.4) : W().blocked3(nx, ny, nz)) && nz > (hi ? g : W().ground(nx, ny)) + 0.5) {
    if (s > 15) RT.damage(v, s * 15, true, v.lastAtt);
    v.vx *= -0.3; v.vy *= -0.3;
  } else { v.x = nx; v.y = ny; v.z = nz; }
  if (v.z <= g) { if (v.vz < -8) RT.damage(v, -v.vz * 40, true, null); v.z = g; v.vz = Math.max(0, v.vz); v.vx *= 0.8; v.vy *= 0.8; }
  v.z = Math.min(v.z, hi ? G.AMS.z + G.AMS.H + 6000 : 2500);
  v.spd = s; v.vel = { x: v.vx, y: v.vy, z: v.vz };
};

// 플레이어 전투기: 쿼터니언 비행 모델 (양력·실속·뱅크 선회·중력)
const _q = new Q();
RT.physJet = function (v, inp, dt) {
  const d = v.d, piloted = !!v.driver;
  const g = Math.max(W().surface(v.x, v.y), v.z >= RT.platformZ(v.x, v.y, v.z) - 5 ? RT.platformZ(v.x, v.y, v.z) : -1e9);
  const gear = 1.6;
  const onGround = v.z <= g + gear + 0.05;
  let { f, r } = RT.fromQuat(v);
  const eff = G.clamp(v.spd / (d.stall * 1.3), 0.12, 1);
  if (piloted) {
    const canRotate = !onGround || v.spd > d.stall * 0.85 || d.vtol;
    if (canRotate) {
      _q.setFromAxisAngle(AZ, inp.sp * d.pitchRate * eff * dt); v.q.multiply(_q);
      if (!onGround || d.vtol) { _q.setFromAxisAngle(AX, inp.sr * d.rollRate * dt); v.q.multiply(_q); }
    }
    _q.setFromAxisAngle(AY, -inp.sy * d.yawRate * dt * (onGround ? 1.5 : 1)); v.q.multiply(_q);
  } else v.thr = Math.max(0, v.thr - dt * 0.2);
  ({ f, r } = RT.fromQuat(v));
  // 뱅크 선회
  if (!onGround) { _q.setFromAxisAngle(AY, r.y * 1.0 * eff * dt * (9.81 / Math.max(40, v.spd)) * 12); v.q.premultiply(_q); }
  // 실속 (반중력기는 실속 없음, 수직 이동)
  let sink = 0;
  if (d.vtol) { const k = (inp.up || 0); v.vtolZ = G.lerp(v.vtolZ || 0, k * 25, dt * 3); sink = -v.vtolZ; }
  else if (!onGround && v.spd < d.stall) {
    const k = 1 - v.spd / d.stall;
    _q.setFromAxisAngle(AZ, -k * 1.3 * dt); v.q.multiply(_q);
    sink = k * 25;
  }
  v.q.normalize();
  ({ f, r } = RT.fromQuat(v));
  const drag = d.thrust / (d.speed * d.speed);
  const thin = !d.space && !d.vtol && v.z > 9000 && v.z < 20000 ? Math.max(0.05, 1 - (v.z - 9000) / 2500) : 1;
  v.spd += (v.thr * d.thrust * thin - drag * v.spd * v.spd * (onGround ? 1 : 1 + Math.abs(inp.sp || 0) * 0.6) - GRAV * f.y - (onGround && v.thr < 0.25 ? 12 : 0)) * dt;
  v.spd = Math.max(0, v.spd);
  v.vel = { x: f.x * v.spd, y: f.z * v.spd, z: f.y * v.spd - sink };
  let nx = v.x + v.vel.x * dt, ny = v.y + v.vel.y * dt, nz = v.z + v.vel.z * dt;
  const plat = RT.platformZ(nx, ny, v.z), onPlat = plat > -1e8 && v.z >= plat - 5;
  const gN = onPlat ? plat : W().surface(nx, ny);
  if (nz <= gN + gear) {
    const tile = W().tileAt(nx, ny), TT = W().TT;
    const flatOk = onPlat || (tile !== TT.BUILD && tile !== TT.FOREST && tile !== TT.WATER);
    const gentle = d.vtol ? v.vel.z > -15 : v.vel.z > -6 && Math.abs(v.roll) < 0.35 && v.pitch > -0.12;
    if (!flatOk || !gentle) { RT.kill(v, v.lastAtt || null); return; }
    nz = gN + gear;
    if (v.pitch < 0 || v.roll !== 0) { v.pitch = Math.max(0, v.pitch); v.roll = 0; RT.setEuler(v); }
    if (tile !== TT.RUNWAY && tile !== TT.ROAD && v.spd > 30) v.spd *= 1 - dt * 0.8;
  }
  if ((W().blocked3(nx, ny, nz) || (nz > 20000 && RT.amsSolid(nx, ny, nz, d.L * 0.4))) && nz > gN + gear + 0.5) { RT.kill(v, v.lastAtt || null); return; }
  v.x = nx; v.y = ny; v.z = Math.min(nz, v.z > 20000 ? 40000 : d.space || d.vtol ? 30000 : 12000);
  // 맵 경계 → 자동 선회
  const m = 200;
  if (v.x < m || v.y < m || v.x > W().PW - m || v.y > W().PH - m) { _q.setFromAxisAngle(AY, 0.8 * dt); v.q.premultiply(_q); }
};

// AI 항공기: 운동학 모델
RT.physJetAI = function (v, dt) {
  const d = v.d, o = v.nav || { x: v.x + Math.cos(v.yaw) * 500, y: v.y + Math.sin(v.yaw) * 500, z: v.z, spd: d.speed * 0.7 };
  const dx = o.x - v.x, dy = o.y - v.y, hd = Math.hypot(dx, dy);
  const desYaw = Math.atan2(dy, dx), maxTurn = (GRAV * 6) / Math.max(60, v.spd);
  const dyaw = G.angNorm(desYaw - v.yaw), tr = G.clamp(dyaw * 1.8, -maxTurn, maxTurn);
  v.yaw += tr * dt;
  v.roll = G.lerp(v.roll, G.clamp(Math.atan((tr * v.spd) / GRAV), -1.35, 1.35), dt * 3);
  const g = RT.floorAt(v.x, v.y, v.z), ahead = RT.floorAt(v.x + Math.cos(v.yaw) * v.spd * 3, v.y + Math.sin(v.yaw) * v.spd * 3, v.z);
  let desPitch = G.clamp(Math.atan2(o.z - v.z, Math.max(150, hd)), -0.5, 0.45);
  if (v.z < Math.max(g, ahead) + 90) desPitch = Math.max(desPitch, 0.35);
  v.pitch = G.lerp(v.pitch, desPitch, dt * 2);
  v.spd = G.lerp(v.spd, G.clamp(o.spd, d.stall * 1.2, d.speed), dt * 0.8);
  const f = fwd(v);
  v.vel = { x: f.x * v.spd, y: f.y * v.spd, z: f.z * v.spd };
  v.x += v.vel.x * dt; v.y += v.vel.y * dt; v.z += v.vel.z * dt;
  if (v.z > 20000 && RT.amsIn(v.x, v.y)) { const A = G.AMS, top = v.z >= A.z + A.H - 50; if (!top) { if (v.z < A.z + 25) { v.z = A.z + 25; v.pitch = Math.max(v.pitch, 0.2); } if (v.z > A.z + A.H - 130) { v.z = A.z + A.H - 130; v.pitch = Math.min(v.pitch, -0.1); } } else if (v.z < A.z + A.H + 25) { v.z = A.z + A.H + 25; v.pitch = Math.max(v.pitch, 0.2); } RT.setEuler(v); return; }
  if (v.z < W().surface(v.x, v.y) + 3 || W().blocked3(v.x, v.y, v.z)) { RT.kill(v, v.lastAtt || null); return; }
  RT.setEuler(v);
};

RT.aiTraffic = function (v, dt) {
  const T0 = W().T, tx = Math.floor(v.x / T0), ty = Math.floor(v.y / T0);
  const dirs = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  if (v.dir === undefined) v.dir = 0;
  const [dx, dy] = dirs[v.dir];
  const cx = tx * T0 + T0 / 2, cy = ty * T0 + T0 / 2;
  let blocked = false;
  const ax = v.x + dx * 7, ay = v.y + dy * 7;
  for (const h of RT.humans) if (!h.dead && !h.veh && Math.abs(h.x - ax) < 3.5 && Math.abs(h.y - ay) < 3.5) { blocked = true; break; }
  if (!blocked) for (const o of RT.vehicles) if (o !== v && !o.dead && o.d.kind === 'ground' && Math.abs(o.x - ax) < 4 && Math.abs(o.y - ay) < 4) { blocked = true; break; }
  v.spd = G.lerp(v.spd, blocked ? 0 : 13, dt * 2);
  v.yaw = turnTo(v.yaw, Math.atan2(dy, dx), 4, dt);
  // 우측 차선 (진행 방향 오른쪽 4m)
  const lane = 4, lx = cx - dy * lane, ly = cy + dx * lane;
  const near = Math.abs(v.x - lx) < 1.2 && Math.abs(v.y - ly) < 1.2;
  if (near && v.lastTile !== tx + ty * 1000) {
    v.lastTile = tx + ty * 1000;
    const isRoad = (x, y) => { const t = W().tile(x, y); return t === W().TT.ROAD || t === W().TT.BRIDGE; };
    const opts = [0, 1, 2, 3].filter((i) => i !== (v.dir + 2) % 4 && isRoad(tx + dirs[i][0], ty + dirs[i][1]));
    if (!isRoad(tx + dx, ty + dy) || (opts.length > 1 && Math.random() < 0.25)) v.dir = opts.length ? G.pick(opts) : (v.dir + 2) % 4;
  }
  const [ndx, ndy] = dirs[v.dir];
  const tlx = cx - ndy * lane, tly = cy + ndx * lane;
  if (ndx) v.y = G.lerp(v.y, tly, dt * 3); else v.x = G.lerp(v.x, tlx, dt * 3);
  v.x += ndx * v.spd * dt; v.y += ndy * v.spd * dt;
  v.z = W().ground(v.x, v.y);
};

// ------------------------------------------------------------ AI
RT.findTarget = function (e, range, canAir) {
  let best = null, bd = range;
  for (const h of RT.humans) {
    if (h.dead || h.veh || Math.abs(h.x - e.x) > bd || Math.abs(h.y - e.y) > bd) continue;
    if (h.protect > RT.t || Math.abs(h.z - e.z) > 2500) continue;
    const dd = Math.hypot(h.x - e.x, h.y - e.y);
    if (h.fac >= 0 && dd > 60 && G.S.nations[h.fac] && G.S.nations[h.fac].techs.fut_camo) continue;
    if (dd < bd && RT.hostile(e, h)) { bd = dd; best = h; }
  }
  for (const v of RT.vehicles) {
    if (v.dead || !(v.driver || v.ai) || v.ai === 'traffic' || v.sat !== undefined) continue;
    if (Math.abs(v.x - e.x) > bd + 500 || Math.abs(v.y - e.y) > bd + 500 || Math.abs(v.z - e.z) > 4000) continue;
    const air = isAir(v);
    if (air && !canAir) continue;
    if (v.d.sub && v.z < -4 && RT.subHidden(v) && !(e.kind === 'v' && e.weapons && (e.weapons.includes('v_torp') || e.weapons.includes('v_htorp') || e.weapons.includes('v_sbtorp')) && Math.hypot(v.x - e.x, v.y - e.y) < 1200 * (1 - (v.d.quiet || 0) * 0.5))) continue;
    if (v.d.stealth && Math.random() < 0.6) continue;
    const dd = Math.hypot(v.x - e.x, v.y - e.y, air ? (v.z - e.z) * 0.5 : 0);
    if (dd < bd && RT.hostile(e, v)) { bd = dd; best = v; }
  }
  return best;
};

RT.aiHuman = function (h, dt) {
  h.moving = 0;
  if (h.role === 'civ') {
    if (h.runT <= 0) for (const n of RT.noise) if (Math.abs(n.x - h.x) < 80 && Math.abs(n.y - h.y) < 80) { h.runT = 5; h.fleeX = n.x; h.fleeY = n.y; break; }
    if (h.runT > 0) {
      h.runT -= dt;
      const a = Math.atan2(h.y - (h.fleeY || h.y), h.x - (h.fleeX || h.x + 1));
      RT.moveToward(h, h.x + Math.cos(a) * 20, h.y + Math.sin(a) * 20, 5, dt);
      h.yaw = a;
      return;
    }
    if (!h.goal || Math.hypot(h.goal.x - h.x, h.goal.y - h.y) < 2) h.goal = W().randomWalkable(h.x, h.y, 10, 60) || { x: h.x, y: h.y };
    const g = h.goal;
    RT.moveToward(h, g.x, g.y, h.speed, dt);
    h.yaw = Math.atan2(g.y - h.y, g.x - h.x);
    return;
  }
  const W0 = G.WEAPONS[h.weapon];
  h.tgtT -= dt;
  if (h.tgtT <= 0) {
    h.tgtT = 0.4 + Math.random() * 0.3;
    const t = RT.findTarget(h, Math.min(W0.range, 350), W0.airHit);
    h.tgt = t;
    h.los = t ? W().los3(h.x, h.y, h.z + 1.5, t.x, t.y, center(t).z) : false;
  }
  let t = h.tgt;
  if (t && (t.dead || (t.kind === 'h' && t.veh) || Math.hypot(t.x - h.x, t.y - h.y) > 500)) t = h.tgt = null;
  if (t) {
    const c = center(t), d = Math.hypot(c.x - h.x, c.y - h.y), a = Math.atan2(c.y - h.y, c.x - h.x);
    h.yaw = turnTo(h.yaw, a, 5, dt);
    h.pitch = Math.atan2(c.z - h.z - 1.45, d);
    if (!h.los || d > Math.min(W0.range, 350) * 0.7) RT.moveToward(h, c.x, c.y, h.speed, dt);
    else if (Math.random() < 0.5) tryMove(h, a + h.side * Math.PI / 2, h.speed * 0.4 * dt);
    // 반중력 보병 AI: 도약으로 회피·접근, 가끔 점프
    const hn = h.fac >= 0 ? G.S.nations[h.fac] : null;
    if (hn && hn.techs.fut_gravpack && (h.blinkT || 0) < RT.t) {
      h.blinkT = RT.t + G.rand(2.5, 5);
      const side = a + (Math.random() < 0.5 ? 1 : -1) * Math.PI / 2 + (d > 120 ? -Math.sign(G.angNorm(a)) * 0 : 0);
      const toward = d > 150 && Math.random() < 0.5;
      RT.blink(h, Math.cos(toward ? a : side), Math.sin(toward ? a : side), 0, toward ? 35 : 18);
      if (Math.random() < 0.4) { h.air = true; h.vz = 10; }
    }
    if (h.los && d < W0.range && Math.abs(G.angNorm(h.yaw - a)) < 0.2) {
      const tt = d / W0.speed, vx = t.vel ? t.vel.x : t.kind === 'v' ? Math.cos(t.yaw) * t.spd : 0, vy = t.vel ? t.vel.y : t.kind === 'v' ? Math.sin(t.yaw) * t.spd : 0;
      const err = 1 + d * 0.012; // AI 조준 오차
      RT.humanFire(h, c.x + vx * tt + (Math.random() - 0.5) * err, c.y + vy * tt + (Math.random() - 0.5) * err, c.z + (Math.random() - 0.5) * err * 0.5 + 0.5 * GRAV * tt * tt);
    }
    return;
  }
  if (h.role === 'squad') {
    const L = h.leader;
    if (!L || L.dead) { h.dead = true; return; }
    const fo = L.veh || L, d = Math.hypot(fo.x - h.x, fo.y - h.y);
    if (d > 250) { const p = W().randomWalkable(fo.x, fo.y, 8, 25); if (p) { h.x = p.x; h.y = p.y; } }
    if (d > 6) RT.moveToward(h, fo.x + Math.cos(h.id) * 4, fo.y + Math.sin(h.id) * 4, d > 30 ? 6 : 4, dt);
    h.yaw = Math.atan2(fo.y - h.y, fo.x - h.x);
    return;
  }
  if (!h.goal || Math.hypot(h.goal.x - h.x, h.goal.y - h.y) < 4) {
    if (h.front && h.objective) h.goal = W().randomWalkable(h.objective.x, h.objective.y, 0, 60) || h.objective;
    else h.goal = W().randomWalkable(h.home ? h.home.x : h.x, h.home ? h.home.y : h.y, 10, 120) || { x: h.x, y: h.y };
  }
  const g = h.goal;
  RT.moveToward(h, g.x, g.y, h.speed * (h.front ? 1 : 0.5), dt);
  h.yaw = turnTo(h.yaw, Math.atan2(g.y - h.y, g.x - h.x), 4, dt);
  h.pitch = 0;
};

RT.aiShip = function (v, dt) {
  const d = v.d;
  v.tgtT -= dt;
  if (v.tgtT <= 0) {
    v.tgtT = 0.8;
    v.tgt = RT.findTarget(v, 7000, true);
    v.los = v.tgt ? W().los3(v.x, v.y, v.z + d.H * 0.6, v.tgt.x, v.tgt.y, center(v.tgt, v).z) : false;
  }
  let t = v.tgt;
  if (t && (t.dead || (t.kind === 'h' && t.veh))) t = v.tgt = null;
  const goal = t ? center(t, v) : v.objective || v.goal;
  v.in = {};
  if (goal) {
    const dist = Math.hypot(goal.x - v.x, goal.y - v.y);
    let a = Math.atan2(goal.y - v.y, goal.x - v.x);
    if (t && dist < 2500) a += Math.PI / 2 * (v.side || 1); // 측면 기동 (함포 사격)
    const look = Math.max(200, d.L * 2);
    let pick = null;
    for (const off of [0, 0.4, -0.4, 0.8, -0.8, 1.3, -1.3, 2, -2]) { const b = a + off; if (d.grav) { pick = a; break; } if (W().isWater(v.x + Math.cos(b) * look, v.y + Math.sin(b) * look) && W().isWater(v.x + Math.cos(b) * look * 0.5, v.y + Math.sin(b) * look * 0.5)) { pick = b; break; } }
    if (pick === null) { v.in.thr = -0.5; v.in.st = 1; }
    else { v.in.st = G.clamp(G.angNorm(pick - v.yaw) * 2, -1, 1); v.in.thr = t || dist > 300 ? 1 : 0; }
    if (d.sub) { const want = t ? -Math.min((d.maxDepth || 300) * 0.4, 260) : -30, fl = W().ground(v.x, v.y) + 20; const w2 = Math.max(want, fl); v.in.up = v.z > w2 + 3 ? -1 : v.z < w2 - 3 ? 1 : 0; }
  }
  if (d.asw && !(v.pingT > RT.t) && RT.vehicles.some((o) => o.d.sub && !o.dead && o.fac !== v.fac && Math.hypot(o.x - v.x, o.y - v.y) < 7000)) { v.pingT = RT.t + 7; RT.sonarPing(v, 8000); }
  if (!t) return;
  const c = center(t, v), dist = Math.hypot(c.x - v.x, c.y - v.y), air = isAir(t);
  if (d.grav && dist > 2500 && (v.boostT || 0) < RT.t) { v.boostT = RT.t + 8; RT.fxAdd({ k: 'wp', x: v.x, y: v.y, z: v.z, r: d.L * 0.3 }); const a = Math.atan2(v.y - c.y, v.x - c.x); v.x = c.x + Math.cos(a) * 1200; v.y = c.y + Math.sin(a) * 1200; RT.fxAdd({ k: 'wp', x: v.x, y: v.y, z: v.z, r: d.L * 0.3 }); }
  // 함포
  const gx = v.x + Math.cos(v.yaw) * d.L * 0.3, gy = v.y + Math.sin(v.yaw) * d.L * 0.3, ta = Math.atan2(c.y - gy, c.x - gx);
  v.turret = turnTo(v.turret, ta, 0.8, dt);
  v.weapons.forEach((wk, i) => {
    const W0 = G.WEAPONS[wk];
    if (v.mag[i] <= 0 || dist > W0.range) return;
    if (W0.homing === 'air' && !air) return;
    if (W0.homing && W0.homing !== 'air' && air) return;
    if ((W0.homing === 'ship' || W0.homing === 'naval') && t.d && t.d.kind !== 'ship') return;
    if (W0.asroc && !(t.d && t.d.sub)) return;
    if (W0.arc) v._aimPt = [c.x, c.y, c.z];
    if (W0.dc) { if (!(t.d && t.d.sub) || dist > 350) return; RT.vehFire(v, i, 0, 0, 0); return; }
    if (W0.nuke) return;
    if (wk === 'v_ciws' && (!air || dist > 1800)) return;
    if (W0.homing) { if ((v['_m' + i] || 0) > RT.t) return; v['_m' + i] = RT.t + (W0.homing === 'air' ? 3 : 8); const l = Math.hypot(c.x - v.x, c.y - v.y) || 1; RT.vehFire(v, i, (c.x - v.x) / l, (c.y - v.y) / l, 0.4, t); return; }
    if (Math.abs(G.angNorm(v.turret - ta)) > 0.05 || !v.los) return;
    const tt = dist / W0.speed;
    v.gunPitch = G.clamp(Math.atan2(c.z - v.z - d.H * 0.35 + 0.5 * GRAV * tt * tt, dist), -0.1, 0.8);
    const err = air ? 0.01 : 0.004;
    RT.vehFire(v, i, Math.cos(v.turret + G.rand(-err, err)) * Math.cos(v.gunPitch), Math.sin(v.turret + G.rand(-err, err)) * Math.cos(v.gunPitch), Math.sin(v.gunPitch));
  });
};
RT.aiVehicle = function (v, dt) {
  const d = v.d;
  if (d.kind === 'ship') return RT.aiShip(v, dt);
  if (d.kind === 'mech') return RT.aiMech(v, dt);
  v.tgtT -= dt;
  if (v.tgtT <= 0) {
    v.tgtT = 0.5;
    v.tgt = RT.findTarget(v, d.kind === 'ground' ? (v.weapons[0] && G.WEAPONS[v.weapons[0]].arc ? 6000 : 1200) : 1500, d.kind !== 'ground' || v.weapons.includes('v_mg'));
    v.los = v.tgt ? W().los3(v.x, v.y, v.z + (d.kind === 'ground' ? d.H : 0), v.tgt.x, v.tgt.y, center(v.tgt).z) : false;
  }
  let t = v.tgt;
  if (t && (t.dead || (t.kind === 'h' && t.veh))) t = v.tgt = null;
  const goal = t || v.goal || v.objective;
  v.in = {};
  if (!goal || !v.weapons.length) return;
  const c = t ? center(t) : { x: goal.x, y: goal.y, z: W().ground(goal.x, goal.y) };
  const dx = c.x - v.x, dy = c.y - v.y, dist = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
  if (d.kind === 'ground') {
    const arcV = v.weapons[0] && G.WEAPONS[v.weapons[0]].arc;
    const want = t ? (arcV ? (dist > 5000 ? 1 : 0) : dist > 700 || !v.los ? 1 : 0) : dist > 25 ? 1 : 0;
    const diff = G.angNorm(a - v.yaw);
    v.in.st = G.clamp(diff * 2, -1, 1);
    v.in.thr = want ? (Math.abs(diff) < 1.2 ? 1 : 0.3) : 0;
    if (v.revT > 0) { v.revT -= dt; v.in.thr = -1; v.in.st = -v.in.st; }
    else if (want && Math.abs(v.spd) < 1) { v.stuckT += dt; if (v.stuckT > 2) { v.revT = 1.5; v.stuckT = 0; } } else v.stuckT = 0;
    if (t) {
      v.turret = d.turret ? turnTo(v.turret, a, 0.8, dt) : v.yaw;
      const W0 = G.WEAPONS[v.weapons[0]], tt = dist / W0.speed;
      v.gunPitch = G.clamp(Math.atan2(c.z - v.z - d.H * 0.85 + 0.5 * GRAV * tt * tt, dist), -0.15, 0.6);
      v._aimPt = [c.x, c.y, c.z];
      if (G.WEAPONS[v.weapons[0]].arc && dist > 600 && dist < G.WEAPONS[v.weapons[0]].range && Math.abs(G.angNorm(v.turret - a)) < 0.2) RT.vehFire(v, 0, Math.cos(a), Math.sin(a), 0.8);
      else if (v.los && Math.abs(G.angNorm(v.turret - a)) < 0.06) {
        const dir = { x: Math.cos(v.turret) * Math.cos(v.gunPitch), y: Math.sin(v.turret) * Math.cos(v.gunPitch), z: Math.sin(v.gunPitch) };
        const anti = G.WEAPONS[v.weapons[0]].anti;
        if (t.kind === 'v' || !anti || dist > 150) RT.vehFire(v, 0, dir.x, dir.y, dir.z);
        if (v.weapons[1] && (t.kind === 'h' || isAir(t))) RT.vehFire(v, 1, dir.x, dir.y, dir.z);
      }
    } else v.turret = turnTo(v.turret, v.yaw, 0.6, dt);
  } else if (d.kind === 'heli') {
    const desired = t ? 450 : 30, cruise = W().surface(v.x, v.y) + (t ? 80 : 120);
    if (dist > desired) { v.in.mf = 1; }
    else if (t) v.in.ms = 0.6;
    v.in.up = G.clamp((Math.max(cruise, W().buildingH(v.x, v.y) + 30) - v.z) / 20, -1, 1);
    v.yaw = turnTo(v.yaw, a, 1.2, dt);
    if (t && dist < 1500 && Math.abs(G.angNorm(v.yaw - a)) < 0.15) {
      const dz = c.z - v.z, l = Math.hypot(dx, dy, dz);
      v.weapons.forEach((w, i) => { if (i === 0 || t.kind === 'v' || Math.random() < 0.03) RT.vehFire(v, i, dx / l, dy / l, dz / l, t); });
    }
  } else if (d.kind === 'jet') {
    // 단독 공중 전력 (편대 외)
    G.Cmd && G.Cmd.dogfight(v, t, dt, goal);
  }
};

// ------------------------------------------------------------ 투사체 (구간-구 교차 판정)
RT.updProjs = function (dt) {
  for (const p of RT.projs) {
    if (p.dead) continue;
    p.life -= dt;
    if (RT.satAbsorb(p) || RT.domeAbsorb(p)) continue;
    if (p.climbT > 0) { p.climbT -= dt; if (p.cruise) p.vz = G.clamp((p.cruise - p.z) * 0.5, -40, 40); }
    else if (p.tpoint) {
      const s = Math.hypot(p.vx, p.vy, p.vz), tx = p.tpoint.x - p.x, ty = p.tpoint.y - p.y, tz = p.tpoint.z - p.z, tl = Math.hypot(tx, ty, tz) || 1;
      const k = Math.min(1, (p.turn || 1.5) * dt);
      let nx = p.vx / s + (tx / tl - p.vx / s) * k, ny = p.vy / s + (ty / tl - p.vy / s) * k, nz = p.vz / s + (tz / tl - p.vz / s) * k;
      const nl = Math.hypot(nx, ny, nz); p.vx = (nx / nl) * s; p.vy = (ny / nl) * s; p.vz = (nz / nl) * s;
      if (tl < s * dt * 1.5) { p.x = p.tpoint.x; p.y = p.tpoint.y; p.z = p.tpoint.z; RT.impact(p, null); continue; }
      if ((p.cruise || p.cruiseAlt) && Math.hypot(tx, ty) > 900) { const ca = Math.max(W().surface(p.x, p.y), W().surface(p.x + p.vx, p.y + p.vy)) + 60; p.vz = G.clamp((ca - p.z) * 1.2, -80, 80); }
    }
    if (p.homing && p.target && !p.target.dead) {
      const c = center(p.target), s = Math.hypot(p.vx, p.vy, p.vz);
      let tx = c.x - p.x, ty = c.y - p.y, tz = c.z - p.z;
      const tl = Math.hypot(tx, ty, tz);
      if (tl > 1) {
        tx /= tl; ty /= tl; tz /= tl;
        const k = Math.min(1, 3.2 * dt);
        let nx = p.vx / s + (tx - p.vx / s) * k, ny = p.vy / s + (ty - p.vy / s) * k, nz = p.vz / s + (tz - p.vz / s) * k;
        const nl = Math.hypot(nx, ny, nz);
        p.vx = (nx / nl) * s; p.vy = (ny / nl) * s; p.vz = (nz / nl) * s;
      }
      if (p.target.d && p.target.d.stealth && Math.random() < 0.01) p.target = null;
    }
    if (p.kind === 'missile') { const s = Math.hypot(p.vx, p.vy, p.vz); if (s < 900) { const k = 1 + dt * 0.6; p.vx *= k; p.vy *= k; p.vz *= k; } }
    p.vz -= GRAV * p.grav * dt;
    if (p.kind === 'torpedo') {
      const fl = W().ground(p.x, p.y) + 2;
      if (!p.target || p.target.dead) { p.vz = G.clamp((-6 - p.z) * 0.6, -15, 15); }
      if (p.z > -1.5) { p.z = -1.5; if (p.vz > 0) p.vz = 0; }
      if (p.z < fl) { RT.impact(p, null); continue; }
      if (Math.random() < 0.15) RT.fxAdd({ k: 'bb', x: p.x, y: p.y, z: p.z });
    }
    if (p.dc && p.z < 0) {
      p.vx *= 0.92; p.vy *= 0.92; p.vz = -9; p.grav = 0;
      const near = RT.vehicles.some((o) => !o.dead && o.d.sub && o.fac !== p.fac && Math.hypot(o.x - p.x, o.y - p.y, o.z - p.z) < 22);
      if (near || p.z <= p.dcDepth || p.z < W().ground(p.x, p.y) + 3) { RT.impact(p, null); continue; }
    }
    if (p.underwater && p.kind !== 'torpedo' && !p.dc && p.z > 0.5) p.underwater = false;
    // 함정 CIWS / 함대공 요격
    if (p.kind === 'missile' && p.t0 === undefined) p.t0 = RT.t;
    if (p.kind === 'missile' && !p.hyper && RT.t - p.t0 > 0.8) {
      let shot = false;
      for (const v of RT.vehicles) {
        if (v.dead || v.d.kind !== 'ship' || !(v.driver || v.ai) || v === p.owner || Math.abs(v.x - p.x) > 2500 || Math.abs(v.y - p.y) > 2500) continue;
        if (p.owner && !RT.hostile(v, p.owner)) continue;
        const dd = Math.hypot(v.x - p.x, v.y - p.y), ci = v.weapons.indexOf('v_ciws'), sa = v.weapons.indexOf('v_sam');
        let ch = 0;
        if (ci >= 0 && v.mag[ci] > 0 && dd < 1500) { ch += 0.8 * dt; v.mag[ci] = Math.max(0, v.mag[ci] - 1); }
        if (sa >= 0 && v.mag[sa] > 0 && dd < 2500 && dd > 600) ch += 0.5 * dt;
        if (Math.random() < ch * (v.vt === 'aegis' ? 1.6 : 1)) { shot = true; RT.fxAdd({ k: 'x', x: p.x, y: p.y, z: p.z, r: 5 }); break; }
      }
      if (shot) { p.dead = true; continue; }
    }
    const x0 = p.x, y0 = p.y, z0 = p.z, x1 = p.x + p.vx * dt, y1 = p.y + p.vy * dt, z1 = p.z + p.vz * dt;
    // 지형/건물
    const seg = Math.hypot(x1 - x0, y1 - y0, z1 - z0), n = Math.max(1, Math.ceil(seg / 4));
    let wallT = 2;
    if (p.kind === 'torpedo') { for (let i = 1; i <= n; i++) { const k = i / n; if (!W().isWater(x0 + (x1 - x0) * k, y0 + (y1 - y0) * k)) { wallT = k; break; } } }
    else for (let i = 1; i <= n; i++) { const k = i / n; if ((z0 > 20000 && RT.amsWall(x0 + (x1 - x0) * k, y0 + (y1 - y0) * k, z0 + (z1 - z0) * k)) || W().blocked3(x0 + (x1 - x0) * k, y0 + (y1 - y0) * k, z0 + (z1 - z0) * k) || z0 + (z1 - z0) * k < (p.underwater ? W().ground(x0 + (x1 - x0) * k, y0 + (y1 - y0) * k) : 0)) { wallT = k; break; } }
    // 엔티티
    let hit = null, hitT = wallT;
    const own = p.owner, ownDriver = own && own.driver;
    const test = (e) => {
      const c = center(e, { x: (x0 + x1) / 2, y: (y0 + y1) / 2 });
      const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0, fx = x0 - c.x, fy = y0 - c.y, fz = z0 - c.z;
      const aa = dx * dx + dy * dy + dz * dz, bb = 2 * (fx * dx + fy * dy + fz * dz), cc = fx * fx + fy * fy + fz * fz - c.r * c.r;
      if (cc < 0) return 0;
      const disc = bb * bb - 4 * aa * cc;
      if (disc < 0 || aa === 0) return null;
      const t = (-bb - Math.sqrt(disc)) / (2 * aa);
      return t >= 0 && t <= 1 ? t : null;
    };
    const minx = Math.min(x0, x1) - 30, maxx = Math.max(x0, x1) + 30, miny = Math.min(y0, y1) - 30, maxy = Math.max(y0, y1) + 30;
    const byPlayer = own && (own.pid || (ownDriver && ownDriver.pid));
    if (p.kind !== 'torpedo') for (const h of RT.humans) {
      if (h.dead || h.veh || h === own || h === ownDriver || h.x < minx || h.x > maxx || h.y < miny || h.y > maxy) continue;
      if (!p.pside && h.fac === p.fac && h.role !== 'civ' && !h.pid) continue;
      if (p.pside && h.pside && !byPlayer) continue;
      if (h.pid && own && (own.pid || ownDriver) && !RT.hostile(own, h)) continue;
      const t = test(h);
      if (t !== null && t < hitT) { hitT = t; hit = h; }
    }
    for (const v of RT.vehicles) {
      const sm = v.d.kind === 'ship' ? v.d.L / 2 : 0;
      if (v.dead || v === own || v.podAtt || v.x < minx - sm || v.x > maxx + sm || v.y < miny - sm || v.y > maxy + sm) continue;
      if ((p.kind === 'torpedo') !== (v.d.kind === 'ship') && p.kind === 'torpedo') continue;
      if (v.d.sub && v.z < -4 && p.kind !== 'torpedo') continue;
      if (p.dc) continue;
      if (isAir(v) && p.kind === 'shell') continue;
      if (v.d.kind === 'jet' && isAir(v) && !p.aa && p.kind !== 'rocket') continue;
      if (!p.pside && v.fac === p.fac && (v.driver || v.ai)) continue;
      if (p.pside && v.pside && !byPlayer) continue;
      const t = test(v);
      if (t !== null && t < hitT) { hitT = t; hit = v; }
    }
    if (hit || wallT <= 1) {
      p.x = x0 + (x1 - x0) * Math.min(1, hitT); p.y = y0 + (y1 - y0) * Math.min(1, hitT); p.z = z0 + (z1 - z0) * Math.min(1, hitT);
      RT.impact(p, hit);
      continue;
    }
    p.x = x1; p.y = y1; p.z = z1;
    if (p.kind === 'missile' && p.target && Math.hypot(p.target.x - p.x, p.target.y - p.y, p.target.z - p.z) < 8) { RT.impact(p, p.target); continue; } // 근접신관
    if (p.life <= 0) { if (p.splash) RT.impact(p, null); else p.dead = true; }
  }
  RT.projs = RT.projs.filter((p) => !p.dead);
};
RT.juggBlast = function (x, y, z, rad, dmg, att, fxk) {
  const ctx0 = RT._dmgCtx; RT._dmgCtx = { x, y, jugg: true, msFac: ctx0 && ctx0.msFac !== undefined ? ctx0.msFac : RT.msFacOf(att) };
  try { RT.juggBlast0(x, y, z, rad, dmg, att, fxk); } finally { RT._dmgCtx = ctx0; }
};
RT.juggBlast0 = function (x, y, z, rad, dmg, att, fxk) {
  if (fxk !== false) RT.fxAdd({ k: fxk || 'jx', x, y, z, r: rad });
  const Wd = W(), rt = Math.ceil(rad / Wd.T);
  const cx = Math.floor(x / Wd.T), cy = Math.floor(y / Wd.T);
  let nC = 0;
  if (z < 12000) for (let dy = -rt; dy <= rt; dy++) for (let dx = -rt; dx <= rt; dx++) { if (dx * dx + dy * dy > rt * rt) continue; const tx = cx + dx, ty = cy + dy; if (tx >= 0 && ty >= 0 && tx < Wd.W && ty < Wd.H && !RT.msSpareTile(ty * Wd.W + tx) && RT.collapse(ty * Wd.W + tx, true)) nC++; }
  if (nC) RT.fxAdd({ k: 'bda', x, y, z, r: rad });
  for (const e of RT.humans) { if (e.dead || e.veh || e.aboard || Math.abs(e.z - z) > rad * 2 || RT.msSpare(e)) continue; const d = Math.hypot(e.x - x, e.y - y); if (d > rad * 1.6) continue; if (d < rad) RT.damage(e, dmg * (1 - d / (rad * 1.2)), true, att); e.air = true; e.vz = 30 * (1 - d / (rad * 1.6)) + 8; const a = Math.atan2(e.y - y, e.x - x); e.x += Math.cos(a) * 10; e.y += Math.sin(a) * 10; }
  for (const v of RT.vehicles) { if (v.dead || v.sat !== undefined || Math.abs(v.z + v.d.H * 0.5 - z) > rad * 1.5 + v.d.H * 0.5 || (att && (v === att || v.driver === att || att.veh === v))) continue; const d = Math.hypot(v.x - x, v.y - y); if (d < rad * 1.3) { v.lastAtt = att; RT.damage(v, dmg * 2 * (1 - d / (rad * 1.5)), true, att); if (v.d.kind === 'ground') { v.spd = -20; v.yaw += G.rand(-2, 2); } } }
  RT.noise.push({ x, y, t: RT.t });
};
// 모선 아군 보호: 같은 나라·동맹의 병력·민간인·건물은 모선 무장에 피해를 입지 않고 수배도 붙지 않음
RT.friendFac = (a, b) => a >= 0 && b >= 0 && (a === b || Sim.allied(a, b));
RT.msFacOf = (src) => { if (!src) return null; if (src.d && src.d.mother) return src.fac; if (src.aboard && src.aboard.d && src.aboard.d.mother) return src.aboard.fac; if (src.veh && src.veh.d && src.veh.d.mother) return src.veh.fac; return null; };
RT.msSpare = function (t) {
  const C0 = RT._dmgCtx; if (!C0 || C0.msFac === undefined || C0.msFac === null) return false;
  const f = C0.msFac;
  if (t.kind === 'h') { if (t.role === 'civ') { const o = G.S.provinces[W().provAt(t.x, t.y)].owner; return o < 0 || RT.friendFac(f, o); } if (t.pid) { const q = G.S.players[t.pid]; return !!q && RT.friendFac(f, q.nation); } return RT.friendFac(f, t.fac); }
  if (t.d && t.d.mother) return true;
  if (t.fac === null || t.fac === undefined) { const o = G.S.provinces[W().provAt(t.x, t.y)].owner; return o < 0 || RT.friendFac(f, o); }
  return RT.friendFac(f, t.fac);
};
RT.msSpareTile = (i) => { const C0 = RT._dmgCtx; if (!C0 || C0.msFac === undefined || C0.msFac === null) return false; const o = G.S.provinces[W().prov[i]].owner; return o < 0 ? false : RT.friendFac(C0.msFac, o); };
RT.impact = function (p, hit) {
  RT._dmgCtx = { x: p.x - (p.vx || 0) * 0.05, y: p.y - (p.vy || 0) * 0.05, z: p.z, jugg: p.kind === 'jugg', msFac: RT.msFacOf(p.owner) };
  try { RT.impact0(p, hit); } finally { RT._dmgCtx = null; }
};
RT.impact0 = function (p, hit) {
  p.dead = true;
  if (p.nukeOf) { RT.onNuke(p.nukeOf, false, true); return; }
  if (p.mnuke) { RT.motherNuke(p.x, p.y, p.z, p.owner); return; }
  if (p.asroc) {
    const x = p.x, y = p.y;
    if (!W().isWater(x, y)) { RT.explode(x, y, p.z, 300, 6, p.owner, true); return; }
    const tg = RT.vehicles.filter((o) => !o.dead && o.d.kind === 'ship' && (o.driver || o.ai) && p.owner && RT.hostile(p.owner, o) && Math.hypot(o.x - x, o.y - y) < 2000).sort((a, b) => (b.d.sub ? 1 : 0) - (a.d.sub ? 1 : 0) || Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0];
    RT.fxAdd({ k: 'uw', x, y, z: -2, r: 4 });
    RT.projs.push({ kind: 'torpedo', x, y, z: -6, vx: 0, vy: 0, vz: -4, dmg: 4200, splash: 12, anti: true, life: 80, owner: p.owner, fac: p.fac, pside: p.pside, homing: 'naval', target: tg || null, underwater: true, grav: 0, id: RT.idc++ });
    const pr = RT.projs[RT.projs.length - 1]; const a0 = tg ? Math.atan2(tg.y - y, tg.x - x) : Math.random() * 6.28; pr.vx = Math.cos(a0) * 34; pr.vy = Math.sin(a0) * 34;
    return;
  }
  if (p.kind === 'jugg') { if (hit && hit.kind === 'v') hit.lastAtt = p.owner; RT.juggBlast(p.x, p.y, p.z, p.splash, p.dmg, p.owner); if (p.strat) RT.onNuke(p.strat, true, true); return; }
  if (p.gravity) {
    RT.fxAdd({ k: 'gv', x: p.x, y: p.y, z: p.z, r: 14 });
    for (const e of RT.humans) { if (e.dead || e.veh || e === p.owner || Math.abs(e.x - p.x) > 14 || Math.abs(e.y - p.y) > 14) continue; const d = Math.hypot(e.x - p.x, e.y - p.y); if (d > 14) continue; e.air = true; e.vz = 16 + (14 - d); const a = Math.atan2(e.y - p.y, e.x - p.x); e.x += Math.cos(a) * 3; e.y += Math.sin(a) * 3; }
    for (const v of RT.vehicles) { if (v.dead || v.d.kind !== 'ground' || Math.hypot(v.x - p.x, v.y - p.y) > 16) continue; v.spd *= -0.5; v.yaw += G.rand(-1, 1); v.hitT = 0.5; }
  }
  if (hit) { if (hit.kind === 'v') hit.lastAtt = p.owner; RT.damage(hit, p.dmg, p.anti, p.owner); }
  if (p.splash) RT.explode(p.x, p.y, p.z, p.dmg * 0.6, p.splash, p.owner, p.anti);
  else RT.fxAdd({ k: hit ? (hit.kind === 'h' ? 'b' : 'm') : 'i', x: p.x, y: p.y, z: p.z });
};

// ------------------------------------------------------------ 스폰 (플레이어별 관심 영역)
RT.pickWeapon = function (n) {
  let pool = ['rifle', 'rifle'];
  if (n.techs.inf_smg) pool.push('smg');
  if (n.techs.inf_assault) pool = ['ar', 'ar', 'ar'];
  if (n.techs.inf_lmg) pool.push('lmg');
  if (n.techs.inf_sniper && Math.random() < 0.4) pool.push('sniper');
  if (n.techs.inf_rpg) pool.push('rpg');
  if (n.techs.fut_laser) pool.push('laser', 'laser');
  if (n.techs.fut_railgun) pool.push('rail');
  if (n.techs.fut_plasma) pool.push('plasma');
  return G.pick(pool);
};
RT.infStock = (n) => ['u_inf', 'u_assault', 'u_at', 'u_special', 'u_atgm', 'u_motor', 'u_mech', 'u_exo'].reduce((s, k) => s + (n.stock[k] || 0), 0);
RT.spawnSoldier = function (n, x, y, o) {
  const h = RT.mkHuman('soldier', x, y, n.id, RT.pickWeapon(n));
  h.maxHp = h.hp = 100 * (1 + Sim.eff(n).hp);
  Object.assign(h, o || {});
  return h;
};
RT.pickShip = function (n) {
  const c = ['patrol', 'destroyer', 'aegis', 'sub', 'ssn', 'deepsub', 'sub', 'carrier', 'gravcorvette', 'gravfrigate', 'gravdestroyer', 'gravcruiser'].filter((k) => G.VEHICLES[k].units.some((u) => (n.stock[u] || 0) >= 1) && (k !== 'carrier' || Math.random() < 0.2));
  return c.length ? G.pick(c) : null;
};
RT.pickMilVehicle = function (n, air) {
  const c = G.MIL_VEHICLES.filter((k) => { const d = G.VEHICLES[k]; return (air ? d.kind === 'heli' : d.kind === 'ground' || (d.kind === 'mech' && Math.random() < 0.35)) && d.units.some((u) => (n.stock[u] || 0) >= 1) && ((k !== 'tel' && k !== 'mlrs') || Math.random() < 0.12); });
  return c.length ? G.pick(c.slice(-2)) : null;
};
RT.spawnMilVehicle = function (n, vt, x, y, o) {
  const d = G.VEHICLES[vt];
  const v = RT.mkVehicle(vt, x, y, Math.random() * 6.28, n.id, 'ag', n);
  v.ai = 'mil';
  v.unit = d.units.find((u) => (n.stock[u] || 0) >= 1);
  if (d.kind === 'heli') v.z = W().surface(x, y) + 100;
  Object.assign(v, o || {});
  return v;
};

// 외계 궤도 요새: 상태/정적 포탑/코어/갑판 병력
RT.fortressState = function () {
  const A = G.S.alien;
  if (!A || A.fallen) return null;
  if (!A.fortress) A.fortress = { x: W().PW / 2, y: W().PH / 2, z: G.FORTRESS.z, down: false, downDay: 0, turrets: 10, core: true };
  const F = A.fortress;
  if (F.down && G.S.day - F.downDay >= 30) { F.down = false; F.turrets = 10; F.core = true; Sim.log('👽 ' + A.name + '의 궤도 요새가 재건되었습니다.', 'major', Sim.alive().map((x) => x.id)); }
  return F;
};
RT.fortressTick = function (online) {
  const F = RT.fortressState();
  const ents = RT.vehicles.filter((v) => v.fortress);
  if (!F || F.down) { ents.forEach((v) => (v.dead = true)); RT.vehicles = RT.vehicles.filter((v) => !v.fortress); return; }
  const deckZ = F.z + G.FORTRESS.deck;
  if (!ents.length) {
    for (let i = 0; i < F.turrets; i++) {
      const a = (i / 10) * Math.PI * 2, r = G.FORTRESS.r * 0.82;
      const t = RT.mkVehicle('aturret', F.x + Math.cos(a) * r, F.y + Math.sin(a) * r, a, -7, 'aa', null);
      t.z = deckZ; t.fortress = 'turret'; t.idx = i; t.ai = 'static';
    }
    if (F.core) { const c = RT.mkVehicle('acore', F.x, F.y, 0, -7, 'aa', null); c.z = deckZ; c.fortress = 'core'; c.ai = 'static'; }
  }
  const up = online.filter((p) => p._e && Math.hypot(p._e.x - F.x, p._e.y - F.y) < 6000 && p._e.z > 3000);
  if (!up.length) return;
  const onDeck = up.some((p) => RT.platformZ(p._e.x, p._e.y, p._e.z) > -1e8 && Math.abs(p._e.z - deckZ) < 40);
  const soldiers = RT.humans.filter((h) => h.fac === -7 && !h.dead).length;
  if (onDeck && soldiers < 8 && Math.random() < 0.12) {
    const a = Math.random() * 6.28, r = Math.random() * G.FORTRESS.r * 0.7;
    if (up.some((p) => Math.hypot(p._e.x - (F.x + Math.cos(a) * r), p._e.y - (F.y + Math.sin(a) * r)) < 150)) return;
    const h = RT.mkHuman('soldier', F.x + Math.cos(a) * r, F.y + Math.sin(a) * r, -7, 'energy');
    h.z = deckZ; h.hp = h.maxHp = 150; h.speed = 4; h.alien = true; h.objective = { x: F.x, y: F.y };
  }
  if (RT.vehicles.filter((v) => v.vt === 'ufo' && !v.dead).length < 4 && Math.random() < 0.05) {
    const a = Math.random() * 6.28, u = RT.mkVehicle('ufo', F.x + Math.cos(a) * 2500, F.y + Math.sin(a) * 2500, a + Math.PI, -7, 'aa', null);
    u.ai = 'mil'; u.z = F.z + 200 + Math.random() * 600; u.spd = 200; u.objective = { x: F.x, y: F.y }; u.keep = true; RT.setEuler(u);
  }
};
RT.onFortressKill = function (t, p) {
  const A = G.S.alien, F = A && A.fortress;
  if (!F) return;
  if (t.fortress === 'turret') { F.turrets = Math.max(0, F.turrets - 1); A.hp = Math.max(1, A.hp - 3000); if (p) { P.addMerit(p, 60, '외계 포탑 파괴'); p.money += 1500; } }
  if (t.fortress === 'core') {
    F.core = false; F.down = true; F.downDay = G.S.day;
    A.hp -= A.maxHp * 0.35;
    RT.fxAdd({ k: 'jx', x: t.x, y: t.y, z: t.z, r: 400 });
    RT.vehicles.forEach((v) => { if (v.fortress) v.dead = true; });
    RT.humans.forEach((h) => { if (h.alien) h.dead = true; });
    if (p) { P.addMerit(p, 2500, '외계 궤도 요새 격파'); p.money += 60000; const n = P.nation(p); if (n) { n.rpBank = (n.rpBank || 0) + 8000; n.stabMod += 10; } }
    Sim.log('🌌 ' + (p ? p.name : '누군가') + '이(가) ' + A.name + '의 궤도 요새 코어를 파괴했습니다! 제국 전력 -35%', 'major', Sim.alive().map((x) => x.id));
    if (A.hp <= 0) {
      const n = p && P.nation(p);
      A.fallen = true; A.hp = 0; A.fallenBy = n ? n.id : -1; A.fallenDay = G.S.day;
      if (n) n.rpBank = (n.rpBank || 0) + 60000;
      Sim.alive().forEach((x) => { x.expedition = false; });
      Sim.log('🌌 ' + A.name + '이(가) 몰락했습니다! 외계 기술이 지구에 전해져 미래 과학 연구가 가능해졌습니다.', 'major', Sim.alive().map((x) => x.id));
    }
    // 갑판 위 사람은 추락
    RT.humans.forEach((h) => { if (h.z > 3000 && !h.veh) { h.air = true; h.vz = 0; } });
  }
};
RT.spawnFor = function (p) {
  const pe = p._e, S = G.S;
  if (!pe || pe.dead || pe.z > 3000) return;
  const px = pe.x, py = pe.y;
  const cnt = (list, f, r) => { let c = 0; for (const e of list) if (!e.dead && f(e) && Math.abs(e.x - px) < r && Math.abs(e.y - py) < r) c++; return c; };
  const pid = W().provAt(px, py), prov = S.provinces[pid], city = W().cities[pid], owner = prov.owner, on = Sim.N(owner);
  const T = W().T;
  const awayFromPlayers = (o, m) => o && Object.values(S.players).every((q) => !q._e || Math.hypot(o.x - q._e.x, o.y - q._e.y) > m);
  const inCity = Math.hypot(px - city.px, py - city.py) < (city.rr + 6) * T;
  const dev = prov.dev || 0;
  if (inCity && cnt(RT.humans, (h) => h.role === 'civ', 300) < 22 + dev * 6) {
    const pos = W().randomWalkable(px, py, 90, 280, (x, y) => W().inCity(x, y, 1));
    if (pos && awayFromPlayers(pos, 60)) { const c = RT.mkHuman('civ', pos.x, pos.y, owner); c.color = G.randi(0, 7); }
  }
  if (cnt(RT.vehicles, (v) => v.vt === 'car' && !v.ai && !v.driver, 400) < 10) {
    const r = W().randomRoad(px, py, 120, 380);
    if (r && !RT.vehicles.some((o) => Math.hypot(o.x - r.x, o.y - r.y) < 12)) RT.mkVehicle('car', r.x + (Math.random() < 0.5 ? -6 : 6), r.y + (Math.random() < 0.5 ? -6 : 6), Math.random() < 0.5 ? 0 : Math.PI / 2, null);
  }
  if (cnt(RT.vehicles, (v) => v.ai === 'traffic', 450) < (inCity ? 10 + dev * 2 : 5)) {
    const r = W().randomRoad(px, py, 150, 420);
    if (r && !RT.vehicles.some((o) => Math.hypot(o.x - r.x, o.y - r.y) < 20)) { const v = RT.mkVehicle(on && on.techs.trn_bus && inCity && Math.random() < 0.3 ? 'bus' : 'car', r.x, r.y, 0, null); v.ai = 'traffic'; v.dir = G.randi(0, 3); v.lastTile = -1; }
  }
  if (on) {
    const want = Math.min(10, Math.ceil(RT.infStock(on) / 3));
    if (cnt(RT.humans, (h) => h.role === 'soldier' && h.fac === owner && !h.front, 500) < want) {
      const pos = W().randomWalkable(city.px, city.py, 20, city.rr * T + 100);
      if (pos && awayFromPlayers(pos, 150)) RT.spawnSoldier(on, pos.x, pos.y, { home: { x: city.px, y: city.py } });
    }
  } else if (cnt(RT.humans, (h) => h.role === 'bandit', 500) < 6) {
    const pos = W().randomWalkable(city.px, city.py, 20, city.rr * T + 80);
    if (pos && awayFromPlayers(pos, 150)) { const b = RT.mkHuman('bandit', pos.x, pos.y, -9, G.pick(['pistol', 'smg', 'shotgun', 'rifle'])); b.home = { x: city.px, y: city.py }; }
  }
  // 평시 순찰: 도로 위 군용 차량 · 상공 헬기
  if (on && cnt(RT.vehicles, (v) => v.fac === owner && v.ai === 'mil', 1200) < 2 && Math.random() < 0.04) {
    const vt = RT.pickMilVehicle(on, false), r = W().randomRoad(px, py, 250, 700);
    if (vt && r && awayFromPlayers(r, 150)) { const g = W().randomRoad(px, py, 300, 900) || r; RT.spawnMilVehicle(on, vt, r.x, r.y, { objective: { x: g.x, y: g.y }, patrol: true }); }
  }
  if (on && cnt(RT.vehicles, (v) => v.fac === owner && v.ai === 'mil' && v.d.kind === 'heli', 2500) < 1 && Math.random() < 0.01) {
    const vt = RT.pickMilVehicle(on, true);
    if (vt) { const a = Math.random() * 6.28; RT.spawnMilVehicle(on, vt, px + Math.cos(a) * 1500, py + Math.sin(a) * 1500, { objective: { x: px - Math.cos(a) * 1500, y: py - Math.sin(a) * 1500 }, patrol: true }); }
  }
  // 전선
  for (const q of W().adj[pid]) {
    const qo = S.provinces[q].owner;
    if (!(owner >= 0 && qo >= 0 && Sim.atWar(owner, qo))) continue;
    const A = S.nations[qo], D = S.nations[owner];
    const objective = { x: city.px, y: city.py };
    const atk = A.frontPosture[q] === 'hold' ? 0.4 : 1, defk = D.frontPosture[pid] === 'attack' ? 1.3 : 1;
    if (RT.infStock(A) >= 1 && cnt(RT.humans, (h) => h.fac === A.id && h.front, 800) < 18 * atk) {
      const bp = W().borderPoint(q, pid, px, py, 160, 500);
      if (bp && awayFromPlayers(bp, 120)) RT.spawnSoldier(A, bp.x, bp.y, { front: true, objective, speed: 3.8 });
    }
    if (RT.infStock(D) >= 1 && cnt(RT.humans, (h) => h.fac === D.id && h.front, 800) < 16 * defk) {
      const bp = W().borderPoint(pid, q, px, py, 140, 500);
      if (bp && awayFromPlayers(bp, 100)) RT.spawnSoldier(D, bp.x, bp.y, { front: true, objective: bp, speed: 3.6 });
    }
    // 공중전: 전투기 출격
    for (const N of [A, D]) {
      if (cnt(RT.vehicles, (v) => v.fac === N.id && v.ai === 'mil' && v.d.kind === 'jet', 3500) < 2 && Math.random() < 0.025) {
        const types = G.AIRCRAFT.filter((k) => !G.VEHICLES[k].space && G.VEHICLES[k].units.some((u) => (N.stock[u] || 0) >= 1));
        if (types.length) { const vt = G.pick(types), a = Math.random() * 6.28, j = RT.mkVehicle(vt, px + Math.cos(a) * 3000, py + Math.sin(a) * 3000, a + Math.PI, N.id, 'aa', N); j.ai = 'mil'; j.z = W().surface(j.x, j.y) + 450 + Math.random() * 400; j.spd = G.VEHICLES[vt].speed * 0.6; j.objective = { x: px, y: py }; j.unit = G.VEHICLES[vt].units[0]; RT.setEuler(j); }
      }
    }
    // 포병 탄막: 접경선 근처에 포탄이 쏟아짐
    if (Math.random() < 0.22) {
      const N = Math.random() < 0.5 ? A : D, other = N === A ? D : A, from = N === A ? q : pid, into = N === A ? pid : q;
      const bp = W().borderPoint(into, from, px, py, 120, 600);
      if (bp && awayFromPlayers(bp, 70) && (N.stock.u_art || N.stock.u_spg || N.stock.u_mlrs || RT.infStock(N) > 5)) {
        const tz = W().surface(bp.x, bp.y), a = Math.random() * 6.28;
        RT.projs.push({ kind: 'shell', x: bp.x + Math.cos(a) * 250, y: bp.y + Math.sin(a) * 250, z: tz + 450, vx: -Math.cos(a) * 160, vy: -Math.sin(a) * 160, vz: -120, dmg: 380, splash: 13, anti: true, life: 12, owner: null, fac: N.id, pside: false, grav: 1, id: RT.idc++ });
        void other;
      }
    }
    for (const [N, from, into, obj] of [[A, q, pid, objective], [D, pid, q, null]]) {
      if (cnt(RT.vehicles, (v) => v.fac === N.id && v.ai === 'mil' && v.d.kind === 'ground', 1000) < 4 && Math.random() < 0.3) {
        const vt = RT.pickMilVehicle(N, false), bp = W().borderPoint(from, into, px, py, 300, 700);
        if (vt && bp && awayFromPlayers(bp, 200)) RT.spawnMilVehicle(N, vt, bp.x, bp.y, { objective: obj || bp });
      }
      if (cnt(RT.vehicles, (v) => v.fac === N.id && v.ai === 'mil' && v.d.kind === 'heli', 1800) < 2 && Math.random() < 0.06) {
        const vt = RT.pickMilVehicle(N, true);
        if (vt) { const a = Math.random() * 6.28; RT.spawnMilVehicle(N, vt, px + Math.cos(a) * 1200, py + Math.sin(a) * 1200, { objective: obj || { x: px, y: py } }); }
      }
    }
  }
  // 해군: 바다 근처 또는 함선 탑승 중
  const atSea = (pe.veh && pe.veh.d.kind === 'ship') || W().nearWater(px, py, 400);
  if (atSea) {
    const pn = P.nation(p);
    const foes = new Set();
    if (pn) Sim.warsOf(pn.id).forEach((w) => foes.add(Sim.enemyOf(w, pn.id)));
    if (owner >= 0) Sim.warsOf(owner).forEach((w) => foes.add(Sim.enemyOf(w, owner)));
    for (const f of foes) {
      const N = S.nations[f];
      if (!N || N.dead || cnt(RT.vehicles, (v) => v.fac === f && v.d.kind === 'ship' && v.ai === 'mil', 7000) >= 4 || Math.random() > 0.12) continue;
      const vt = RT.pickShip(N), pos = W().randomWater(px, py, 2500, 4500);
      if (vt && pos) { const v = RT.spawnMilVehicle(N, vt, pos.x, pos.y, { objective: { x: px, y: py } }); v.side = Math.random() < 0.5 ? 1 : -1; v.depth = 0; }
    }
    RT.vehicles.forEach((v) => { if (v.ai === 'mil' && v.d.kind === 'ship' && RT.hostile(v, pe)) v.objective = { x: px, y: py }; });
    // 아군 함대도 출동 → 함대 대 함대 해전
    const myN = pn || (owner >= 0 ? S.nations[owner] : null);
    if (myN && foes.size && cnt(RT.vehicles, (v) => v.fac === myN.id && v.d.kind === 'ship' && v.ai === 'mil', 7000) < 3 && Math.random() < 0.08) {
      const vt = RT.pickShip(myN), pos = W().randomWater(px, py, 800, 2500);
      if (vt && pos) { const v = RT.spawnMilVehicle(myN, vt, pos.x, pos.y, { objective: { x: px, y: py } }); v.side = Math.random() < 0.5 ? 1 : -1; v.depth = 0; v.pside = true; }
    }
    if (cnt(RT.vehicles, (v) => v.ai === 'boat', 3000) < 3 && Math.random() < 0.2) { const pos = W().randomWater(px, py, 600, 2500); if (pos) { const b = RT.mkVehicle('boat', pos.x, pos.y, Math.random() * 6.28, null); b.ai = 'boat'; } }
  }
  // 외계 제국 습격 (우주 원정 중인 국가 영토)
  const AL = S.alien, pnat = P.nation(p);
  if (AL && !AL.fallen && ((pnat && pnat.expedition) || (owner >= 0 && S.nations[owner].expedition)) && cnt(RT.vehicles, (v) => v.fac === -7, 5000) < 3 && Math.random() < 0.04) {
    const a = Math.random() * 6.28, u = RT.mkVehicle('ufo', px + Math.cos(a) * 2500, py + Math.sin(a) * 2500, a + Math.PI, -7, 'aa', null);
    u.ai = 'mil'; u.z = W().surface(u.x, u.y) + 500; u.spd = 200; u.objective = { x: px, y: py }; RT.setEuler(u);
    G.Net.notify(p.id, '👽 외계 전투정이 접근합니다!', 'war');
  }
  // 분대원
  const n = P.nation(p);
  const squadMax = n ? (n.leaderPid === p.id ? 6 : G.RANKS[p.rank].squad) : 0;
  const squad = RT.humans.filter((h) => h.role === 'squad' && h.leader === pe && !h.dead);
  if (squad.length > squadMax) squad.slice(squadMax).forEach((h) => (h.dead = true));
  p._squadT = (p._squadT || 0) - 0.7;
  if (n && squad.length < squadMax && p._squadT <= 0 && (owner === p.nation || W().adj[pid].some((q) => Sim.atWar(p.nation, S.provinces[q].owner))) && !RT.playerHostile(p, owner)) {
    p._squadT = 12;
    const pos = W().randomWalkable(px, py, 20, 50);
    if (pos) { const s = RT.spawnSoldier(n, pos.x, pos.y); s.role = 'squad'; s.pside = true; s.leader = pe; s.speed = 4; G.Net.notify(p.id, '분대원 합류', 'info'); }
  }
  // 수배 추격대
  if (on && (p.wanted[owner] || 0) >= 10 && cnt(RT.humans, (h) => h.fac === owner && h.hunter === pe, 500) < Math.min(8, Math.ceil(p.wanted[owner] / 12))) {
    const pos = W().randomWalkable(px, py, 150, 300);
    if (pos && RT.infStock(on) >= 1) RT.spawnSoldier(on, pos.x, pos.y, { hunter: pe, front: true, objective: { x: px, y: py } });
  }
  RT.humans.forEach((h) => { if (h.hunter === pe) h.objective = { x: px, y: py }; });
};
RT.spawner = function () {
  const online = Object.values(G.S.players).filter((p) => p.online && p._e);
  const near = (e, r) => online.some((p) => Math.abs(e.x - p._e.x) < r && Math.abs(e.y - p._e.y) < r);
  RT.humans = RT.humans.filter((h) => h.pid || (h.roomNpc && RT.humans.some((q) => q.pid && q.room && q.room.key === h.room.key)) || (h.role === 'squad' && h.leader && !h.leader.dead && h.leader.pid && G.S.players[h.leader.pid]._e === h.leader) || (h.dsiOf && !h.dsiOf.dead && RT.dsiLive && RT.dsiLive[h.dsiOf.dsiSlot] === h.dsiOf && near(h, 9000)) || (h.madOf && !h.madOf.dead && near(h, 4000)) || near(h, 700));
  RT.vehicles = RT.vehicles.filter((v) => v.driver || v.flight || v.fortress || v.parade || v.baseId !== undefined || (v.invader && near(v, 9000)) || (v.minv && near(v, 14000)) || (v.d.war && v.dsiSlot !== undefined && RT.dsiLive && RT.dsiLive[v.dsiSlot] === v) || (v.podOf && !v.podOf.dead && (v.podOf.driver || near(v.podOf, 3000))) || v.spaceZ || v.seabase !== undefined || v.sat !== undefined || v.mother !== undefined || v.emerg || (v.keep && near(v, 3000)) || (v.dsiOf && !v.dsiOf.dead && RT.dsiLive && RT.dsiLive[v.dsiOf.dsiSlot] === v.dsiOf && near(v, 9000)) || (v.madOf && !v.madOf.dead && near(v, 6000)) || near(v, v.d.kind === 'ship' ? 7000 : v.ai === 'mil' && v.d.kind !== 'ground' ? 2500 : 900));
  for (const p of online) RT.spawnFor(p);
  RT.fortressTick(online);
  RT.baseTick(online);
  RT.baseRepair();
  RT.invasionTick(online);
  RT.seabaseTick(online);
  RT.minvTick(online);
  RT.capitalTick(online);
  RT.giantTick();
  if (RT.humans.length > 140 * Math.max(1, online.length)) RT.humans = RT.humans.filter((h) => h.pid || h.role === 'squad' || near(h, 350));
};

// ------------------------------------------------------------ 반중력 위성 (국가 전략 자산)
RT.SAT = { alt: 650, speed: 2600, dome: 240, maxE: 1000 };
RT.SAT_MAX = 3;
RT.satOf = (nid, k) => RT.vehicles.find((v) => v.sat === nid && (v.satIdx || 0) === (k || 0) && !v.dead);
RT.satList = (n) => (n.sat ? [n.sat].concat(n.satX || []) : []);
RT.satState = function (n) {
  if (!n.sat) { const c = G.World.cities[n.capital] || G.World.cities[0]; n.sat = { x: c.px, y: c.py, tx: c.px, ty: c.py, energy: RT.SAT.maxE, shield: true, auto: true, ops: [] }; }
  return n.sat;
};
RT.satCan = (p, n) => !!(n && n.techs.fut_gravsat && (n.leaderPid === p.id || (n.sat && n.sat.ops.includes(p.id))));
RT.satTick = function (dt) {
  for (const n of G.S.nations) {
    if (n.dead || !n.techs.fut_gravsat) { const v0 = n && RT.satOf(n.id); if (v0) v0.dead = true; continue; }
    RT.satState(n);
    RT.satList(n).forEach((S0, k) => RT.satTickOne(n, S0, k, dt));
  }
  RT.vehicles.forEach((v) => { if (v.sat !== undefined && !v.dead) { const n = G.S.nations[v.sat]; if (!n || !RT.satList(n)[v.satIdx || 0]) v.dead = true; } });
};
RT.satTickOne = function (n, S0, k, dt) {
  {
    let v = RT.satOf(n.id, k);
    if (!v) { v = RT.mkVehicle('gravsat', S0.x, S0.y, 0, n.id, 'aa', n); v.sat = n.id; v.satIdx = k; v.ai = 'sat'; v.keep = true; v.z = RT.satGround(S0.x, S0.y) + RT.SAT.alt; }
    // 자동 모드: 수도 또는 위협받는 접경 도시 상공
    if (S0.auto && !(v.cmdT > RT.t)) {
      const ws = Sim.warsOf(n.id);
      let goal = G.World.cities[n.capital];
      if (ws.length) { const frs = Sim.provsOf(n.id).filter((p) => G.World.adj[p.id].some((q) => Sim.atWar(n.id, G.S.provinces[q].owner))); const fr = frs[k % Math.max(1, frs.length)]; if (fr) goal = G.World.cities[fr.id]; }
      else if (k > 0) { const own = Sim.provsOf(n.id).filter((p) => p.id !== n.capital); if (own[k - 1]) goal = G.World.cities[own[k - 1].id]; }
      if (goal && !(v.autoGoalT > RT.t)) { S0.tx = goal.px; S0.ty = goal.py; v.autoGoalT = RT.t + 20; }
    }
    // 고기동: 목표로 초고속 이동
    const dx = S0.tx - v.x, dy = S0.ty - v.y, dist = Math.hypot(dx, dy);
    if (dist > 2) { const sp = Math.min(dist, Math.min(RT.SAT.speed, 60 + dist * 1.5) * dt); v.x += (dx / dist) * sp; v.y += (dy / dist) * sp; v.yaw = Math.atan2(dy, dx); v.spd = sp / dt; } else v.spd = 0;
    v.z = G.lerp(v.z, RT.satGround(v.x, v.y) + RT.SAT.alt, Math.min(1, dt * 2));
    v.turret += dt * 0.6;
    v.vel = { x: 0, y: 0, z: 0 };
    S0.x = v.x; S0.y = v.y;
    S0.energy = Math.min(RT.SAT.maxE, S0.energy + dt * 12);
    v.shieldOn = S0.shield && S0.energy > 50;
    v.hp = v.maxHp;
    // 포격 명령
    if (v.fireCmd && dist < 2600 && Math.hypot(v.fireCmd.x - v.x, v.fireCmd.y - v.y) < 2600) {
      if (!(v.satCd > RT.t) && S0.energy >= 40) { RT.satShoot(v, v.fireCmd.x, v.fireCmd.y, v.fireCmd.z, v.fireCmd.by); S0.energy -= 40; v.fireCmd.n--; v.satCd = RT.t + 0.45; }
      if (v.fireCmd.n <= 0) v.fireCmd = null;
    } else if (v.fireCmd && !(v.cmdT > RT.t)) v.fireCmd = null;
    // 자동 방어 사격 (플레이어 근처에서만)
    if (S0.auto && !v.fireCmd && RT.anyPlayerNear(v.x, v.y, 4000)) {
      v.tgtT = (v.tgtT || 0) - dt;
      if (v.tgtT <= 0) { v.tgtT = 2.2; const g = { x: v.x, y: v.y, z: RT.satGround(v.x, v.y), fac: n.id, kind: 'v', d: v.d }; const t = RT.findTarget(Object.assign(g, { z: g.z + 5 }), 1400, true); if (t && S0.energy >= 80) { const c = center(t); RT.satShoot(v, c.x, c.y, c.z, null); S0.energy -= 40; } }
    }
  }
};
RT.satGround = (x, y) => Math.max(W().surface(x, y), W().buildingH(x, y));
RT.satShoot = function (v, x, y, z, by) {
  const ox = v.x, oy = v.y, oz = v.z - 12, dx = x - ox, dy = y - oy, dz = z - oz, l = Math.hypot(dx, dy, dz) || 1;
  const W0 = G.WEAPONS.v_satcannon;
  RT.projs.push({ kind: 'sbeam', x: ox, y: oy, z: oz, vx: (dx / l) * W0.speed, vy: (dy / l) * W0.speed, vz: (dz / l) * W0.speed, dmg: W0.dmg, splash: W0.splash, anti: true, airHit: true, life: l / W0.speed + 1, owner: by || v, fac: v.fac, pside: !!by, grav: 0, id: RT.idc++ });
  RT.fxAdd({ k: 'm', x: ox, y: oy, z: oz });
};
// 방어막: 위성 아래 돔 안으로 들어온 적 투사체를 흡수 (흡수한 에너지 일부는 위성 에너지로)
RT.satAbsorb = function (p) {
  if (p.kind === 'sbeam' || p.sting) return false;
  for (const v of RT.vehicles) {
    if (v.sat === undefined || v.dead || !v.shieldOn) continue;
    if (Math.abs(p.x - v.x) > RT.SAT.dome || Math.abs(p.y - v.y) > RT.SAT.dome || p.z > v.z) continue;
    const gz = RT.satGround(v.x, v.y), dd = Math.hypot(p.x - v.x, p.y - v.y, (p.z - gz) * 1.2);
    if (dd > RT.SAT.dome) continue;
    let hostile;
    if (p.strategic) { const pr = G.S.provinces[W().provAt(p.tpoint ? p.tpoint.x : p.x, p.tpoint ? p.tpoint.y : p.y)]; hostile = pr && pr.owner === v.sat; }
    else if (p.owner) hostile = p.owner.fac !== v.fac && RT.hostile(p.owner, v);
    else hostile = p.fac !== undefined && p.fac !== v.fac && p.fac !== -1;
    if (!hostile) continue;
    const S0 = RT.satList(G.S.nations[v.sat])[v.satIdx || 0], cost = Math.min(400, 5 + (p.dmg || 50) / 20);
    if (!S0) continue;
    if (S0.energy < cost) continue;
    S0.energy -= cost * 0.5;
    p.dead = true;
    RT.fxAdd({ k: 'ab', x: p.x, y: p.y, z: p.z, r: Math.min(30, 3 + (p.splash || 2)) });
    return true;
  }
  return false;
};
RT.satAct = function (p, a) {
  const n = P.nation(p), h = p._e;
  if (!n || !n.techs.fut_gravsat) return '반중력 위성 기술이 없습니다. (미래 과학 → 반중력 위성)';
  RT.satState(n);
  const lead = n.leaderPid === p.id, list = RT.satList(n);
  let k = G.clamp(+a.idx || 0, 0, list.length - 1);
  if (a.op === 'fire' && a.idx === undefined) { let bd = 1e12; list.forEach((q, j) => { const d = Math.hypot(q.x - +a.x, q.y - +a.y); if (d < bd) { bd = d; k = j; } }); }
  const S0 = list[k], v = RT.satOf(n.id, k);
  if (a.op === 'launch') {
    if (!lead) return '국가 원수만 위성을 추가 발사할 수 있습니다.';
    if (list.length >= RT.SAT_MAX) return '반중력 위성은 최대 ' + RT.SAT_MAX + '기까지 운용할 수 있습니다.';
    const cost = 30000;
    if (n.treasury < cost) return '국고 부족 ($30,000 필요)';
    n.treasury -= cost;
    const c = G.World.cities[n.capital] || G.World.cities[0];
    n.satX = n.satX || []; n.satX.push({ x: c.px, y: c.py, tx: c.px, ty: c.py, energy: RT.SAT.maxE, shield: true, auto: true });
    Sim.log('🛰 ' + n.name + '이(가) ' + (list.length + 1) + '번째 반중력 위성을 궤도에 올렸습니다.', 'info', [n.id]);
    return null;
  }
  if (a.op === 'grant' || a.op === 'revoke') {
    if (!lead) return '국가 원수만 권한을 부여할 수 있습니다.';
    const q = G.S.players[a.pid];
    if (!q || q.nation !== n.id) return '자국 국민이 아닙니다.';
    S0.ops = S0.ops.filter((x) => x !== q.id);
    if (a.op === 'grant') S0.ops.push(q.id);
    Sim.log('🛰 ' + q.name + '에게 반중력 위성 조종 권한이 ' + (a.op === 'grant' ? '부여' : '회수') + '되었습니다.', 'info', [n.id]);
    G.Net.notify(q.id, a.op === 'grant' ? '🛰 반중력 위성 태블릿 권한을 받았습니다! (Y)' : '🛰 위성 권한이 회수되었습니다.', a.op === 'grant' ? 'good' : 'bad');
    return null;
  }
  if (!RT.satCan(p, n)) return '위성 조종 권한이 없습니다. 국가 원수에게 권한을 요청하세요.';
  if (!v) return '위성이 아직 궤도에 없습니다.';
  const under = () => ({ x: v.x, y: v.y });
  v.cmdT = RT.t + 40;
  switch (a.op) {
    case 'move': { const x = +a.x, y = +a.y; if (!(x >= 0 && y >= 0 && x <= W().PW && y <= W().PH)) return '좌표 오류'; S0.tx = x; S0.ty = y; return null; }
    case 'call': if (!h) return; S0.tx = h.x; S0.ty = h.y; return null;
    case 'msTele': {
      const ms = RT.msOf(n.id);
      if (!ms) return '출격한 모선이 없습니다.';
      if (S0.energy < 300) return '위성 에너지가 부족합니다 (300 필요).';
      if (Math.hypot(S0.tx - v.x, S0.ty - v.y) > 30) return '위성이 이동 중입니다. 도착 후 사용하세요.';
      if (ms._satTp) return '모선 전송이 이미 진행 중입니다.';
      S0.energy -= 300;
      ms._satTp = { t: RT.t + 3, x: v.x, y: v.y, by: p.id };
      RT.fxAdd({ k: 'hj', x: ms.x, y: ms.y, z: ms.z, r: 400, yaw: 1 });
      RT.fxAdd({ k: 'tb', x: v.x, y: v.y, z: RT.satGround(v.x, v.y), r: RT.SAT.alt });
      G.Net.notify(p.id, '🛰 위성 ' + (k + 1) + '호가 모선 전송 좌표를 고정했습니다 — 3초 후 모선이 위성 아래로 순간이동', 'major');
      return null;
    }
    case 'shield': S0.shield = !S0.shield; G.Net.notify(p.id, '🛡 위성 방어막 ' + (S0.shield ? '전개' : '해제'), 'info'); return null;
    case 'auto': S0.auto = !S0.auto; G.Net.notify(p.id, '🛰 자동 방어 ' + (S0.auto ? '켜짐' : '꺼짐'), 'info'); return null;
    case 'fire': {
      const x = +a.x, y = +a.y, z = +a.z;
      if (!isFinite(x) || !isFinite(y)) return;
      if (S0.energy < 40) return '위성 에너지가 부족합니다.';
      v.fireCmd = { x, y, z: isFinite(z) ? z : W().surface(x, y), n: 1, by: h };
      if (Math.hypot(x - v.x, y - v.y) > 2400) { const l = Math.hypot(x - v.x, y - v.y); S0.tx = x - ((x - v.x) / l) * 1500; S0.ty = y - ((y - v.y) / l) * 1500; }
      return null;
    }
    case 'tele': {
      if (!h || h.dead) return;
      if (S0.energy < 60) return '위성 에너지가 부족합니다.';
      if (Math.hypot(S0.tx - v.x, S0.ty - v.y) > 30) return '위성이 이동 중입니다. 도착 후 사용하세요.';
      const pos = W().randomWalkable(v.x, v.y, 0, 60) || W().randomWalkable(v.x, v.y, 0, 300);
      if (!pos) return '위성 아래에 착지할 곳이 없습니다 (바다).';
      S0.energy -= 60;
      RT.fxAdd({ k: 'tb', x: h.x, y: h.y, z: h.z, r: 0 });
      const veh = h.veh;
      if (veh && (veh.d.kind === 'ground' || veh.d.kind === 'heli')) { veh.x = pos.x; veh.y = pos.y; veh.z = W().surface(pos.x, pos.y) + (veh.d.kind === 'heli' ? 3 : 0); veh.spd = 0; }
      else { if (veh) RT.exitVehicle(veh, true); h.x = pos.x; h.y = pos.y; h.z = W().ground(pos.x, pos.y); h.air = false; h.vz = 0; }
      h.protect = Math.max(h.protect || 0, RT.t + 3);
      RT.humans.forEach((s) => { if (s.role === 'squad' && s.leader === h && !s.dead) { const q = W().randomWalkable(pos.x, pos.y, 3, 15); if (q) { s.x = q.x; s.y = q.y; s.z = W().ground(q.x, q.y); } } });
      RT.fxAdd({ k: 'tb', x: pos.x, y: pos.y, z: W().ground(pos.x, pos.y), r: v.z - W().ground(pos.x, pos.y) });
      return null;
    }
    case 'supply': {
      if (S0.energy < 150) return '위성 에너지가 부족합니다 (150 필요).';
      S0.energy -= 150;
      const u = under(); let c = 0;
      for (const e of RT.humans) if (!e.dead && !e.veh && Math.hypot(e.x - u.x, e.y - u.y) < 180 && (e.fac === n.id || e.pid)) { e.hp = e.maxHp; e.mag = G.WEAPONS[e.weapon].mag; c++; }
      for (const e of RT.vehicles) if (!e.dead && e.sat === undefined && e.fac === n.id && Math.hypot(e.x - u.x, e.y - u.y) < 220) { e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.5); e.mag = e.weapons.map((w) => G.WEAPONS[w].mag); c++; }
      const pr = G.S.provinces[W().provAt(u.x, u.y)];
      if (pr && pr.owner === n.id) pr.control = Math.min(100, pr.control + 4);
      RT.fxAdd({ k: 'tb', x: u.x, y: u.y, z: W().ground(u.x, u.y), r: v.z - W().ground(u.x, u.y) });
      G.Net.notify(p.id, '📦 보급 빔: ' + c + '개 아군 유닛 치료·재보급', 'good');
      return null;
    }
    case 'drop': {
      const d = G.VEHICLES[a.v];
      if (!d || !d.units || !(d.kind === 'ground' || d.kind === 'heli')) return '투하할 수 없는 장비입니다.';
      if (!lead && p.rank < d.rank) return G.RANKS[d.rank].name + ' 이상만 사용할 수 있습니다.';
      const uk = d.units.find((k) => (n.stock[k] || 0) >= 1);
      if (!uk) return '국가 재고가 없습니다.';
      if (S0.energy < 200) return '위성 에너지가 부족합니다 (200 필요).';
      const pos = W().randomWalkable(v.x, v.y, 5, 60);
      if (!pos) return '위성 아래에 투하할 공간이 없습니다.';
      S0.energy -= 200; n.stock[uk] -= 1;
      const nv = RT.mkVehicle(a.v, pos.x, pos.y, Math.random() * 6.28, n.id, a.lo || 'ag', n);
      nv.unit = uk; nv.keep = true;
      if (a.crew) { const cr = RT.spawnSoldier(n, pos.x, pos.y, {}); cr.veh = nv; cr.passenger = true; nv.npcCrew = cr; nv.ai = 'mil'; nv.guard = h; nv.pside = true; nv.objective = { x: h.x, y: h.y }; if (d.kind === 'heli') nv.z = W().surface(pos.x, pos.y) + 40; }
      RT.fxAdd({ k: 'tb', x: pos.x, y: pos.y, z: W().ground(pos.x, pos.y), r: v.z - W().ground(pos.x, pos.y) });
      G.Net.notify(p.id, '📦 ' + d.name + ' 투하 완료 — 위성 아래에서 탑승하세요', 'good');
      return null;
    }
  }
  return null;
};
// 거대 함선: 함재기 발진
RT.giantTick = function () {
  for (const v of RT.vehicles) {
    if (v.dead || !v.d.launches || !(v.driver || v.ai)) continue;
    const wing = RT.vehicles.filter((j) => j.escort === v && !j.dead);
    if (wing.length < 4 && !(v.launchT > RT.t)) {
      v.launchT = RT.t + 12;
      const j = RT.mkVehicle(v.d.launches, v.x, v.y, v.yaw, v.fac, 'aa', v.fac >= 0 ? G.S.nations[v.fac] : null);
      j.ai = 'mil'; j.escort = v; j.keep = true; j.pside = !!v.driver;
      j.z = v.z + v.d.H * 0.6; j.spd = G.VEHICLES[v.d.launches].speed * 0.5; j.objective = { x: v.x, y: v.y }; RT.setEuler(j);
    }
    for (const j of wing) j.objective = { x: v.x + Math.cos(v.yaw) * 600, y: v.y + Math.sin(v.yaw) * 600 };
  }
  RT.vehicles.forEach((j) => { if (j.escort && j.escort.dead) j.escort = null, (j.keep = false); });
};

// ------------------------------------------------------------ 초공간 도약 (지도 지정) · 비상 프로토콜
RT.isGF = (v) => !!(v && v.d && v.d.gf);
// 모선 탑승자(조종석·무장석·격납고)가 모선을 도약시킬 수 있는지: 조종사이거나, 조종석이 비었고 조종 자격이 있을 때
RT.msJumper = function (p) {
  const h = p._e, n = P.nation(p), v = h && (h.veh && h.veh.d.mother ? h.veh : h.aboard);
  if (!v || !n || v.fac !== n.id) return null;
  if (v.driver === h) return v;
  if (v.driver && v.driver !== h) return null;
  return n.leaderPid === p.id || p.rank >= 12 ? v : null;
};
RT.canHyper = function (p) {
  const h = p._e, n = P.nation(p);
  if (!h || h.dead || !n || !n.techs.fut_hyperjump) return false;
  if (RT.msJumper(p)) return true;
  if (h.veh) return RT.isGF(h.veh);
  return !!(n.techs.fut_gravpack && !h.aboard && !h.station);
};
RT.hyperJump = function (p, x, y) {
  const h = p._e, n = P.nation(p);
  if (!n || !n.techs.fut_hyperjump) return '초공간 도약 항법 기술이 필요합니다. (미래 과학)';
  const msV = RT.msJumper(p);
  if (!msV && h && (h.aboard || (h.veh && h.veh.d.mother))) return (h.aboard || h.veh).driver ? '다른 승무원이 조종 중입니다. 조종사만 도약할 수 있습니다.' : G.RANKS[12].name + ' 이상 또는 국가 원수만 모선을 도약시킬 수 있습니다.';
  if (!RT.canHyper(p)) return '반중력 함대(전투기·함선·호버전차)에 탑승하거나 반중력 갑옷이 있어야 합니다.';
  if (!msV && h.veh && h.veh.driver !== h) return '조종석에서만 가능합니다.';
  if (p._hj) return '이미 도약 충전 중입니다.';
  if ((p._hjCd || 0) > RT.t) return '도약 엔진 냉각 중 (' + Math.ceil(p._hjCd - RT.t) + '초)';
  if (!(x >= 100 && y >= 100 && x <= W().PW - 100 && y <= W().PH - 100)) return '좌표 오류';
  const v = msV || h.veh, charge = v && v.d.mother ? 4 : v && v.d.giant ? 2.5 : 1.2;
  p._hj = { x, y, t: RT.t + charge };
  const e = v || h;
  RT.fxAdd({ k: 'hj', x: e.x, y: e.y, z: e.z + (v ? v.d.H * 0.3 : 1), r: v ? Math.min(400, v.d.L * 0.6) : 6, yaw: 1 });
  G.Net.notify(p.id, '🌀 초공간 도약 충전… ' + charge + '초', 'info');
  return null;
};
RT.hyperTick = function (p) {
  const J = p._hj, h = p._e;
  if (!J || RT.t < J.t) return;
  p._hj = null;
  if (!h || h.dead || !RT.canHyper(p)) return;
  const v = RT.msJumper(p) || h.veh, e = v || h;
  RT.fxAdd({ k: 'hj', x: e.x, y: e.y, z: e.z, r: v ? Math.min(400, v.d.L * 0.6) : 6, yaw: 2 });
  let x = J.x, y = J.y;
  if (v) {
    const d = v.d, agl = v.z - W().surface(v.x, v.y);
    if (d.kind === 'mech') { v.x = x; v.y = y; v.z = Math.max(W().surface(x, y), d.hover ? W().buildingH(x, y) + 3 : -1e9); v.vx = v.vy = 0; }
    else if (d.kind === 'ground' && !d.hover) { const q = W().randomWalkable(x, y, 0, 200); if (!q) return G.Net.notify(p.id, '도약 실패: 착지할 땅이 없습니다 (육지를 지정하세요)', 'bad'); x = q.x; y = q.y; v.x = x; v.y = y; v.z = W().surface(x, y); v.spd = 0; }
    else if (d.kind === 'ground') { v.x = x; v.y = y; v.z = W().surface(x, y); v.spd = 0; }
    else if (d.kind === 'ship') { v.x = x; v.y = y; v.z = Math.max(W().surface(x, y), W().buildingH(x, y)) + (d.mother ? 1500 : d.giant ? 120 : 30) + (v.alt || 0); }
    else { v.x = x; v.y = y; v.z = W().surface(x, y) + Math.max(60, Math.min(agl, 3000)); }
  } else {
    const q = W().randomWalkable(x, y, 0, 120); if (!q) return G.Net.notify(p.id, '도약 실패: 착지할 땅이 없습니다', 'bad');
    h.x = q.x; h.y = q.y; h.z = W().ground(q.x, q.y); h.air = false; h.vz = 0; h.protect = Math.max(h.protect || 0, RT.t + 2);
  }
  p._hjCd = RT.t + (v && v.d.mother ? 12 : 6);
  G.Net.notify(p.id, '🌀 초공간 도약 완료', 'good');
  RT.fxAdd({ k: 'hj', x: e.x, y: e.y, z: e.z + (v ? v.d.H * 0.3 : 1), r: v ? Math.min(400, v.d.L * 0.6) : 6, yaw: 3 });
};
// B: 초공간 대시 — 진행 방향으로 순식간에 돌진
RT.hyperDash = function (v) {
  const d = v.d;
  if (v.jamT > RT.t || (v.driver && v.driver.jamT > RT.t)) { if (v.driver && v.driver.pid && !(v._jw > RT.t)) { v._jw = RT.t + 2; G.Net.notify(v.driver.pid, '📡 통신 교란 — 초공간 대시 불가', 'bad'); } return; }
  if ((v.boostT || 0) > RT.t) return;
  v.boostT = RT.t + (d.mother ? 6 : d.giant ? 3 : 1.2);
  const f = d.kind === 'jet' ? fwd(v) : { x: Math.cos(v.yaw), y: Math.sin(v.yaw), z: 0 };
  const dist = d.mother ? 3000 : d.kind === 'ground' ? 260 : d.kind === 'jet' ? 700 : 600 + d.L;
  const sx = v.x, sy = v.y, sz = v.z;
  let x = sx, y = sy, z = sz;
  for (let s = 10; s <= dist; s += 10) {
    const nx = sx + f.x * s, ny = sy + f.y * s, nz = sz + f.z * s;
    if (nx < 100 || ny < 100 || nx > W().PW - 100 || ny > W().PH - 100) break;
    if (d.kind === 'ground' ? W().solidHover(nx, ny) : d.kind === 'jet' ? W().blocked3(nx, ny, nz) : false) break;
    x = nx; y = ny; z = nz;
  }
  v.x = x; v.y = y; if (d.kind === 'jet') v.z = z;
  RT.fxAdd({ k: 'hd', x: sx, y: sy, z: sz + d.H * 0.4, r: Math.round(Math.hypot(x - sx, y - sy)), yaw: Math.atan2(y - sy, x - sx) });
};
RT.emergency = function (p) {
  const h = p._e, n = P.nation(p);
  if (!h || h.dead) return;
  if (!n || !n.techs.fut_emergency) return '비상 프로토콜 기술이 필요합니다. (미래 과학)';
  if (n.leaderPid !== p.id && p.rank < 9) return G.RANKS[9].name + ' 이상만 비상 프로토콜을 발동할 수 있습니다.';
  if ((p._emCd || 0) > RT.t) return '비상 프로토콜 재사용 대기 (' + Math.ceil(p._emCd - RT.t) + '초)';
  const avail = (k) => G.VEHICLES[k].units.some((u) => (n.stock[u] || 0) >= 1);
  const gfs = G.MIL_VEHICLES.filter((k) => { const d = G.VEHICLES[k]; return d.gf && !d.giant && (avail(k) || d.units.some((u) => Sim.unitAvail(n, u))); });
  if (!gfs.length) return '출동 가능한 반중력 함대가 없습니다. (반중력 전투기·호버탱크·반중력 함선 기술 필요)';
  p._emCd = RT.t + 120;
  const pick = (kinds, m) => { const c = gfs.filter((k) => kinds.includes(G.VEHICLES[k].kind)); return c.length ? Array.from({ length: m }, () => G.pick(c)) : []; };
  const list = pick(['jet'], 3).concat(pick(['ground'], 3), pick(['ship'], 2));
  const x = h.x, y = h.y;
  list.forEach((vt, i) => {
    const d = G.VEHICLES[vt], a = (i / list.length) * 6.283 + Math.random() * 0.4;
    const r = d.kind === 'ground' ? 40 + Math.random() * 60 : d.kind === 'ship' ? 160 + d.L : 300;
    let px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
    if (d.kind === 'ground') { const q = W().randomWalkable(px, py, 0, 80); if (!q) return; px = q.x; py = q.y; }
    const v = RT.mkVehicle(vt, px, py, a + Math.PI, n.id, d.kind === 'jet' ? 'ag' : 'aa', n);
    v.ai = 'mil'; v.keep = true; v.pside = true; v.guard = h; v.emerg = RT.t + 90; v.objective = { x, y };
    v.unit = d.units[0];
    if (d.kind === 'jet') { v.z = W().surface(px, py) + 350; v.spd = d.speed * 0.5; v.thr = 0.6; RT.setEuler(v); }
    else if (d.kind === 'ship') { v.z = Math.max(W().surface(px, py), W().buildingH(px, py)) + 60; v.depth = 0; v.side = 1; }
    RT.fxAdd({ k: 'hj', x: v.x, y: v.y, z: v.z + d.H * 0.3, r: Math.min(60, d.L * 0.6), yaw: 3 });
  });
  if (n.techs.fut_gravsat && n.sat) { n.sat.tx = x; n.sat.ty = y; const sv = RT.satOf(n.id); if (sv) sv.cmdT = RT.t + 60; }
  Sim.log('🚨 ' + p.name + '이(가) 비상 프로토콜을 발동했습니다! 반중력 함대 초공간 도약 출동', 'war', [n.id]);
  G.Net.notify(p.id, '🚨 비상 프로토콜 발동 — 반중력 함대 ' + list.length + '기가 초공간 도약으로 도착! (90초간 호위)', 'major');
  return null;
};
RT.emergencyTick = function () {
  for (const v of RT.vehicles) {
    if (v.dead || (!v.emerg && !v.guard)) continue;
    const g = v.guard;
    if (g && !g.dead) {
      const gx = g.veh ? g.veh.x : g.x, gy = g.veh ? g.veh.y : g.y;
      const far = Math.hypot(v.x - gx, v.y - gy);
      v.objective = { x: gx + Math.cos(v.id) * 60, y: gy + Math.sin(v.id) * 60 };
      if (v.emerg && far > 2500 && v.d.kind !== 'jet') { RT.fxAdd({ k: 'hj', x: v.x, y: v.y, z: v.z, r: 20, yaw: 2 }); const q = v.d.kind === 'ground' ? W().randomWalkable(gx, gy, 30, 120) : { x: gx + 200, y: gy }; if (q) { v.x = q.x; v.y = q.y; if (v.d.kind === 'ground') v.z = W().surface(q.x, q.y); } RT.fxAdd({ k: 'hj', x: v.x, y: v.y, z: v.z, r: 20, yaw: 3 }); }
    }
    if (v.emerg && (RT.t > v.emerg || !g || g.dead)) { RT.fxAdd({ k: 'hj', x: v.x, y: v.y, z: v.z, r: Math.min(60, v.d.L * 0.6), yaw: 2 }); v.dead = true; }
    else if (!v.emerg && v.guard && (!g || g.dead || !g.pid)) { v.guard = null; }
  }
};

// ------------------------------------------------------------ 모선 (마더쉽)
RT.MS = {
  hall: { x: 460, y: 220 },
  stations: { pilot: [448, 0], beam: [436, -36], jugg: [436, 36], nuke: [420, -72], msl: [420, 72] },
  pads: { fighter: [-240, -110], ship: [-240, 110], exit: [-440, 0], lift: [-410, 40], liftb: [390, 0] },
  roleW: { beam: 'm_beam', jugg: 'm_jugg', nuke: 'm_nuke', msl: 'm_msl' },
  names: { pilot: '조종석', beam: '모선 에너지 캐논', jugg: '저거넛 캐논 발사기', nuke: '핵 발사기', msl: '일반 탄두 발사기', fighter: '전투기 발진 패드', ship: '함선 발진 패드', exit: '지상 강하 패드', lift: '함교 직행 리프트', liftb: '격납고 리프트' },
};
RT.msOf = (nid) => RT.vehicles.find((v) => v.mother === nid && !v.dead);
RT.msToWorld = (v, lx, ly) => { const c = Math.cos(v.yaw), s = Math.sin(v.yaw); return { x: v.x + c * lx - s * ly, y: v.y + s * lx + c * ly }; };
RT.msToLocal = (v, x, y) => { const c = Math.cos(v.yaw), s = Math.sin(v.yaw), dx = x - v.x, dy = y - v.y; return { lx: c * dx + s * dy, ly: -s * dx + c * dy }; };
RT.motherTick = function () {
  // 1) 국가 기록 → 모선 개체 보장
  for (const n of G.S.nations) {
    if (!n.mother) continue;
    if (n.dead) { n.mother = null; continue; }
    if (RT.msOf(n.id)) continue;
    if (n.mother.lost) { n.mother = null; continue; }
    const v = RT.mkVehicle('mothership', n.mother.x, n.mother.y, n.mother.yaw || 0, n.id, 'aa', n);
    v.mother = n.id; v.keep = true; v.alt = n.mother.alt || 1000; v.crew = {}; v.unit = 'u_mothership';
    v.z = Math.max(W().surface(v.x, v.y), W().buildingH(v.x, v.y)) + 1500 + v.alt;
    if (n.mother.hp) v.hp = n.mother.hp;
  }
  // 2) 모든 모선 개체를 직접 처리 (소유 국가 기록이 어긋나도 무장·승무원·착함이 멈추지 않게)
  for (const v of RT.vehicles) {
    if (v.dead || !v.d.mother) continue;
    let n = G.S.nations[v.mother];
    if (!n || n.dead || !n.mother || (RT.msOf(n.id) && RT.msOf(n.id) !== v)) {
      const dn = v.driver && v.driver.pid && G.S.players[v.driver.pid] ? G.S.nations[G.S.players[v.driver.pid].nation] : null;
      const cand = [dn, G.S.nations[v.fac], n].find((x) => x && !x.dead && (!x.mother || !RT.msOf(x.id) || RT.msOf(x.id) === v));
      if (cand) { n = cand; v.mother = n.id; v.fac = n.id; n.mother = n.mother || { x: Math.round(v.x), y: Math.round(v.y), yaw: v.yaw, alt: v.alt || 0 }; }
    }
    v.crew = v.crew || {};
    if (n && n.mother && RT.msOf(n.id) === v) { n.mother.x = Math.round(v.x); n.mother.y = Math.round(v.y); n.mother.yaw = v.yaw; n.mother.alt = v.alt; n.mother.hp = Math.round(v.hp); }
    const live = (c) => c && !c.dead && c.pid && G.S.players[c.pid] && G.S.players[c.pid]._e === c && G.S.players[c.pid].online !== false;
    for (const r in v.crew) { const c = v.crew[r]; if (!live(c) || c.station !== r || c.aboard !== v) delete v.crew[r]; }
    if (v.driver && (!live(v.driver) || v.driver.veh !== v)) { if (v.driver.veh === v) v.driver.veh = null; v.driver = null; v.in = {}; }
    if (v._satTp && RT.t >= v._satTp.t) {
      const T0 = v._satTp; v._satTp = null;
      RT.fxAdd({ k: 'hj', x: v.x, y: v.y, z: v.z, r: 400, yaw: 2 });
      v.x = G.clamp(T0.x, 200, W().PW - 200); v.y = G.clamp(T0.y, 200, W().PH - 200);
      v.z = Math.max(W().surface(v.x, v.y), W().buildingH(v.x, v.y)) + 1500 + (v.alt || 0); v.spd = 0;
      RT.fxAdd({ k: 'hj', x: v.x, y: v.y, z: v.z, r: 400, yaw: 3 });
      G.Net.notify(T0.by, '🛸 모선이 위성 좌표로 순간이동했습니다!', 'good');
    }
    RT.msDockTick(v);
    // 충전 무장: 한 번 누르면 충전 완료 시 자동 발사
    if (v.pend) for (const i in v.pend) { const P0 = v.pend[i]; if (RT.t >= P0.t) { delete v.pend[i]; v._aimPt = P0.aim; v.chargeT = v.chargeT || {}; if (!(v.chargeT[i] > 0)) v.chargeT[i] = RT.t - 0.01; const ok = RT.vehFire(v, +i, P0.aim[0] - v.x, P0.aim[1] - v.y, P0.aim[2] - v.z); if (P0.by) G.Net.notify(P0.by, ok ? '💥 ' + G.WEAPONS[v.weapons[i]].name + ' 발사!' : '⚠ ' + G.WEAPONS[v.weapons[i]].name + ' 발사 실패 (재장전 ' + Math.ceil(Math.max(v.rl[i], v.cd[i])) + '초 남음) — 준비되면 다시 누르세요', ok ? 'major' : 'bad'); } }
  }
};
// 탑승자 위치를 모선 좌표계로 유지
RT.msAboardPre = function () {
  for (const h of RT.humans) {
    if (!h.aboard || h.veh) continue;
    const v = h.aboard;
    if (v.dead) { h.aboard = null; h.station = null; h.air = true; h.vz = 0; continue; }
    const w = RT.msToWorld(v, h.lx, h.ly); h.x = w.x; h.y = w.y; h.z = v.z;
  }
};
RT.msAboardPost = function () {
  for (const h of RT.humans) {
    if (!h.aboard || h.veh) continue;
    const v = h.aboard;
    if (h.station) { const st = RT.MS.stations[h.station]; h.lx = st[0] - 3; h.ly = st[1]; }
    else { const l = RT.msToLocal(v, h.x, h.y); h.lx = G.clamp(l.lx, -RT.MS.hall.x + 2, RT.MS.hall.x - 2); h.ly = G.clamp(l.ly, -RT.MS.hall.y + 2, RT.MS.hall.y - 2); }
    const w = RT.msToWorld(v, h.lx, h.ly); h.x = w.x; h.y = w.y; h.z = v.z; h.air = false; h.vz = 0; h.chute = false;
  }
};
RT.msBoard = function (p, v, h) {
  if (h.veh) RT.exitVehicle(h.veh, true);
  RT.fxAdd({ k: 'tb', x: h.x, y: h.y, z: h.z, r: Math.max(50, v.z - h.z) });
  h.aboard = v; h.station = null; h.lx = RT.MS.pads.exit[0] + 12; h.ly = 0;
  const w = RT.msToWorld(v, h.lx, h.ly); h.x = w.x; h.y = w.y; h.z = v.z; h.air = false; h.protect = Math.max(h.protect || 0, RT.t + 2);
  G.Net.notify(p.id, '🛸 모선 격납고에 탑승 — 앞쪽 함교의 콘솔에서 F: 조종석/무장석 · 뒤쪽 패드에서 F: 전투기·함선 발진 / 지상 강하', 'major');
};
RT.msUse = function (p) {
  const h = p._e, n = P.nation(p);
  if (!h || h.dead) return;
  const v = h.veh && h.veh.d.mother ? h.veh : h.aboard;
  if (!v) return null;
  // 조종석/무장석에서 일어나기
  if (h.veh === v) { RT.exitVehicle(v); return null; }
  if (h.station) { delete v.crew[h.station]; G.Net.notify(p.id, RT.MS.names[h.station] + '에서 일어났습니다', 'info'); h.station = null; return null; }
  const l = RT.msToLocal(v, h.x, h.y);
  const dockedNear = RT.vehicles.filter((c) => c.aboardMs === v && Math.hypot(c.lx - l.lx, c.ly - l.ly) < Math.max(24, c.d.L * 0.8)).sort((a, b) => Math.hypot(a.lx - l.lx, a.ly - l.ly) - Math.hypot(b.lx - l.lx, b.ly - l.ly))[0];
  if (dockedNear) { if (dockedNear.fac !== (n && n.id)) return '자국 기체가 아닙니다.'; RT.msLaunchDocked(p, v, dockedNear); return null; }
  let best = null, bd = 16;
  for (const [k, pos] of Object.entries(RT.MS.stations).concat(Object.entries(RT.MS.pads))) { const d = Math.hypot(pos[0] - l.lx, pos[1] - l.ly); if (d < bd) { bd = d; best = k; } }
  if (!best) return '콘솔이나 패드 가까이에서 F를 누르세요.';
  const lead = n && n.leaderPid === p.id, own = n && v.fac === n.id;
  if (best === 'lift' || best === 'liftb') {
    const to = best === 'lift' ? [RT.MS.stations.pilot[0] - 30, 0] : [RT.MS.pads.exit[0] + 40, 20];
    h.lx = to[0]; h.ly = to[1]; const w = RT.msToWorld(v, h.lx, h.ly); h.x = w.x; h.y = w.y;
    RT.fxAdd({ k: 'tr', x: w.x, y: w.y, z: v.z + 1 });
    return null;
  }
  if (best === 'exit') {
    const q = W().randomWalkable(v.x, v.y, 0, 600) || W().randomWalkable(v.x, v.y, 0, 3000);
    if (!q) return '모선 아래에 착지할 땅이 없습니다 (바다 위).';
    h.aboard = null; h.station = null; h.x = q.x; h.y = q.y; h.z = W().ground(q.x, q.y); h.protect = Math.max(h.protect || 0, RT.t + 2);
    RT.fxAdd({ k: 'tb', x: q.x, y: q.y, z: h.z, r: v.z - h.z });
    G.Net.notify(p.id, '⬇ 지상 강하 완료 — 다시 타려면 O (모바일: 🛸승선 버튼) · 어디서든 전송 빔으로 승선', 'info');
    return null;
  }
  if (!own) return '자국 모선이 아닙니다.';
  if (best === 'fighter' || best === 'ship') {
    const types = best === 'fighter' ? ['gravint', 'grav'] : ['gravdestroyer', 'gravcorvette', 'gravfrigate'];
    const vt = types.find((k) => G.VEHICLES[k].units.some((u) => n.techs[G.UNITS[u].tech])) || types[types.length - 1];
    const d = G.VEHICLES[vt];
    if (!lead && p.rank < d.rank) return G.RANKS[d.rank].name + ' 이상만 출격할 수 있습니다.';
    const nv = RT.mkVehicle(vt, v.x + Math.cos(v.yaw) * 200, v.y + Math.sin(v.yaw) * 200, v.yaw, n.id, best === 'fighter' ? 'aa' : 'aa', n);
    nv.keep = true; nv.unit = d.units[0];
    if (d.kind === 'jet') { nv.z = v.z - v.d.H / 2 - 60; nv.spd = d.speed * 0.6; nv.thr = 0.7; RT.setEuler(nv); }
    else { nv.alt = Math.max(0, v.z - v.d.H / 2 - 80 - Math.max(W().surface(nv.x, nv.y), W().buildingH(nv.x, nv.y)) - 30); nv.z = v.z - v.d.H / 2 - 80; nv.depth = 0; }
    h.aboard = null; h.station = null; h.x = nv.x; h.y = nv.y; h.z = nv.z;
    RT.enterVehicle(h, nv);
    RT.fxAdd({ k: 'hj', x: nv.x, y: nv.y, z: nv.z, r: d.L * 0.6, yaw: 3 });
    G.Net.notify(p.id, '🛫 모선 격납고에서 ' + d.name + ' 발진!', 'good');
    return null;
  }
  if (best === 'pilot') {
    if (!lead && p.rank < 12) return G.RANKS[12].name + ' 이상 또는 국가 원수만 모선을 조종할 수 있습니다.';
    if (v.driver) return '이미 ' + (v.driver.name || '누군가') + '이(가) 조종 중입니다.';
    h.lx = RT.MS.stations.pilot[0] - 3; h.ly = 0;
    RT.enterVehicle(h, v);
    G.Net.notify(p.id, '🛸 모선 조종석 — 외부 스크린으로 조종. W/S 추진 · A/D 선회 · Space/Z 고도 · B 초공간 대시 · M 지도에서 초공간 도약 · 좌클릭 에너지 캐논 · 우클릭 저거넛 · X 핵 · R 일반 탄두 (다른 승무원이 맡은 무장은 제외) · F 일어나기', 'major');
    return null;
  }
  if (!lead && p.rank < 7) return G.RANKS[7].name + ' 이상만 무장석에 앉을 수 있습니다.';
  if (v.crew[best] && v.crew[best] !== h) return RT.MS.names[best] + '은(는) 이미 다른 승무원이 맡고 있습니다.';
  v.crew[best] = h; h.station = best;
  G.Net.notify(p.id, '🎯 ' + RT.MS.names[best] + ' 담당 — 외부 스크린에서 조준 · 좌클릭 발사 · F 일어나기', 'major');
  return null;
};
// 모선 무장 발사 (조준점 기준)
RT.motherFire = function (v, role, aim, by, edge) {
  const wk = RT.MS.roleW[role], i = v.weapons.indexOf(wk);
  if (i < 0) return;
  const W0 = G.WEAPONS[wk];
  if (!aim) aim = [v.x + Math.cos(v.yaw) * 3000, v.y + Math.sin(v.yaw) * 3000, 0];
  aim = aim.slice();
  // 사거리 밖 조준점: 에너지 캐논은 함체 바로 아래, 나머지는 최대 사거리 지점으로 보정
  const dist = Math.hypot(aim[0] - v.x, aim[1] - v.y), maxR = wk === 'm_beam' ? v.d.L * 0.5 : W0.range;
  if (dist > maxR) {
    if (wk === 'm_beam') { aim[0] = v.x; aim[1] = v.y; }
    else { const k = (maxR * 0.98) / dist; aim[0] = v.x + (aim[0] - v.x) * k; aim[1] = v.y + (aim[1] - v.y) * k; }
    aim[2] = W().surface(aim[0], aim[1]);
  }
  aim[0] = G.clamp(aim[0], 10, W().PW - 10); aim[1] = G.clamp(aim[1], 10, W().PH - 10);
  v._aimPt = aim;
  if (W0.charge) {
    v.pend = v.pend || {};
    if (v.pend[i]) { v.pend[i].aim = aim; return; }
    if (edge === false) return; // 누르고 있는 동안 자동 재예약 방지 — 다시 눌러야 다음 발사 예약
    if (v.mag[i] <= 0 && !(v.rl[i] > 0)) v.rl[i] = W0.reload;
    const wait = Math.max(0, v.cd[i], v.rl[i] > 0 ? v.rl[i] : 0, v.mag[i] <= 0 && !(v.rl[i] > 0) ? W0.reload : 0);
    v.chargeT = v.chargeT || {}; v.chargeT[i] = RT.t + wait + W0.charge;
    v.pend[i] = { t: RT.t + wait + W0.charge + 0.05, aim, by };
    RT.fxAdd({ k: 'ch', x: v.x, y: v.y, z: v.z - v.d.H * 0.5, r: W0.charge, yaw: v.id });
    if (by) G.Net.notify(by, '⚡ ' + W0.name + (wait > 0.2 ? ' 재장전 ' + Math.ceil(wait) + '초 후 ' : ' ') + '충전 ' + W0.charge + '초 → 자동 발사', 'info');
    return;
  }
  RT.vehFire(v, i, aim[0] - v.x, aim[1] - v.y, aim[2] - v.z);
};
RT.msOrigin = function (v, wk, i) {
  const d = v.d, W0 = G.WEAPONS[wk], k = W0.mag - v.mag[i];
  const slot = wk === 'm_jugg' ? [[d.L * 0.25, -d.W * 0.18], [d.L * 0.25, d.W * 0.18]][k % 2]
    : wk === 'm_nuke' ? [[-d.L * 0.05, -d.W * 0.12], [-d.L * 0.05, 0], [-d.L * 0.05, d.W * 0.12], [-d.L * 0.15, -d.W * 0.12], [-d.L * 0.15, 0], [-d.L * 0.15, d.W * 0.12]][k % 6]
    : [-d.L * 0.3 + (k % 5) * d.L * 0.06, (k < 5 ? -1 : 1) * d.W * 0.25];
  const w = RT.msToWorld(v, slot[0], slot[1]);
  return { x: w.x, y: w.y, z: wk === 'm_jugg' ? v.z - d.H * 0.5 - 20 : v.z + d.H * 0.5 + 20 };
};
// 모선 에너지 캐논: 함체 아래로 거대한 에너지 빔들을 쏟아부음
RT.motherBeam = function (v, aim) {
  const att = v.driver || Object.values(v.crew || {})[0] || v;
  let cx = v.x, cy = v.y;
  if (aim && Math.hypot(aim[0] - v.x, aim[1] - v.y) < v.d.L * 0.5) { cx = aim[0]; cy = aim[1]; }
  const pts = [[0, 0]];
  for (let k = 0; k < 8; k++) { const a = (k / 8) * 6.283; pts.push([Math.cos(a) * 650, Math.sin(a) * 650]); }
  for (let k = 0; k < 6; k++) { const a = (k / 6) * 6.283 + 0.5; pts.push([Math.cos(a) * 1300, Math.sin(a) * 1300]); }
  RT.fxAdd({ k: 'ch', x: v.x, y: v.y, z: v.z - v.d.H * 0.5, r: 4, yaw: v.id });
  pts.forEach(([ox, oy], i) => {
    setTimeout(() => {
      if (v.dead) return;
      const x = G.clamp(cx + ox, 5, W().PW - 5), y = G.clamp(cy + oy, 5, W().PH - 5), gz = RT.floorAt(x, y, v.z);
      RT.fxAdd({ k: 'mb', x, y, z: gz, r: Math.max(100, v.z - v.d.H * 0.5 - gz), yaw: i === 0 ? 1 : 0 });
      const c0 = RT._dmgCtx; RT._dmgCtx = { x, y, jugg: true, msFac: v.fac }; try { RT.juggBlast(x, y, gz + 2, i === 0 ? 520 : 380, i === 0 ? 400000 : 220000, att, 'mbx'); } finally { RT._dmgCtx = c0; }
    }, 300 + i * 160);
  });
  setTimeout(() => {
    const gz = W().surface(cx, cy);
    RT.fxAdd({ k: 'n', x: cx, y: cy, z: gz, r: 2400, yaw: 2 });
    const pr = G.S.provinces[W().provAt(cx, cy)];
    if (pr && !(pr.owner >= 0 && RT.friendFac(v.fac, pr.owner))) { pr.pop = Math.max(10, pr.pop * 0.35); pr.infra = Math.max(0.5, pr.infra - 1.2); if (pr.owner >= 0 && pr.owner !== v.fac) { pr.control -= 70; if (pr.control <= 0 && v.fac >= 0 && Sim.atWar(v.fac, pr.owner)) Sim.transfer(pr, v.fac, 'war'); } }
    const nn = G.S.nations[v.fac];
    Sim.log('🛸 ' + (nn ? nn.name : '?') + '의 모선이 ' + (pr ? pr.name : '?') + ' 일대에 모선 에너지 캐논을 발사했습니다! 대지가 증발했습니다.', 'major', Sim.alive().map((x) => x.id));
  }, 300 + pts.length * 160 + 300);
};
RT.motherNuke = function (x, y, z, att) {
  RT.fxAdd({ k: 'n', x, y, z, r: 1000, yaw: 0 });
  RT.juggBlast(x, y, z, 560, 150000, att, false);
  const pr = z > 12000 ? null : G.S.provinces[W().provAt(x, y)], an = att && att.fac >= 0 ? G.S.nations[att.fac] : null;
  if (pr && !(an && pr.owner >= 0 && RT.friendFac(an.id, pr.owner))) { pr.pop = Math.max(10, pr.pop * 0.6); pr.infra = Math.max(0.5, pr.infra - 0.6); if (pr.owner >= 0 && (!an || pr.owner !== an.id)) pr.control -= 40; }
  Sim.log('☢ ' + (an ? an.name + '의 ' + (att && att.d ? att.d.name : '모선') + '이(가) ' : '') + (pr ? pr.name : z > 12000 ? '외계 마더쉽' : '') + '에 핵탄두를 ' + (att && att.d && att.d.sub ? '발사' : '투하') + '했습니다!', 'major', Sim.alive().map((q) => q.id));
};

// ------------------------------------------------------------ 대중교통 (버스 · 지하철 · 철도)
RT.TRANSIT = {
  bus: { tech: 'trn_bus', name: '버스', icon: '🚌', base: 20, perKm: 4 },
  metro: { tech: 'trn_subway', name: '지하철', icon: '🚇', base: 40, perKm: 5, range: 15000 },
  rail: { tech: 'trn_rail', name: '열차', icon: '🚆', base: 80, perKm: 6 },
};
RT.railTier = (n) => (n.techs.trn_hyperloop ? 3 : n.techs.trn_maglev ? 2 : n.techs.trn_hsr ? 1 : 0);
RT.transitDests = function (p, mode, from) {
  const S = G.S, own = S.provinces[from.id].owner, on = Sim.N(own), M = RT.TRANSIT[mode];
  if (!on || !on.techs[M.tech]) return [];
  const ok = (c) => { const o = S.provinces[c.id].owner; return c.id !== from.id && !RT.playerHostile(p, o) && !(o >= 0 && own >= 0 && o !== own && Sim.atWar(o, own)); };
  let list = [];
  if (mode === 'bus') list = W().adj[from.id].map((i) => W().cities[i]).filter(ok);
  else if (mode === 'metro') list = W().cities.filter((c) => S.provinces[c.id].owner === own && ok(c) && Math.hypot(c.px - from.px, c.py - from.py) < M.range);
  else {
    const tier = RT.railTier(on);
    list = W().cities.filter((c) => { const o = S.provinces[c.id].owner, n2 = Sim.N(o); if (!ok(c) || !n2 || !n2.techs.trn_rail) return false; return o === own || Sim.allied(o, own) || tier >= 1; });
  }
  return list.map((c) => {
    const km = Math.hypot(c.px - from.px, c.py - from.py) / 1000;
    const tier = mode === 'rail' ? RT.railTier(on) : 0;
    const dur = mode === 'bus' ? 3 + km * 0.4 : mode === 'metro' ? 2 + km * 0.15 : [5 + km * 0.25, 3 + km * 0.08, 2 + km * 0.04, 1.2 + km * 0.015][tier];
    return { id: c.id, name: c.name, km: Math.round(km * 10) / 10, fare: Math.round(M.base + km * M.perKm * (mode === 'rail' ? 1 + tier * 0.3 : 1)), dur: Math.round(dur * 10) / 10, owner: S.provinces[c.id].owner };
  });
};
RT.transit = function (p, a) {
  const h = p._e, M = RT.TRANSIT[a.mode];
  if (!h || h.dead || !M) return;
  if (h.veh) return '도보 상태에서만 이용할 수 있습니다.';
  if (p._transit) return '이미 이동 중입니다.';
  const from = W().cities.find((c) => Math.hypot(h.x - c.stations[a.mode].x, h.y - c.stations[a.mode].y) < 30);
  if (!from) return M.name + ' 정류장/역 근처가 아닙니다.';
  const d = RT.transitDests(p, a.mode, from).find((x) => x.id === +a.to);
  if (!d) return '갈 수 없는 목적지입니다.';
  if (p.money < d.fare) return '요금이 부족합니다 ($' + d.fare + ')';
  p.money -= d.fare;
  const on = Sim.N(G.S.provinces[from.id].owner); if (on) on.treasury += d.fare;
  const to = W().cities[d.id].stations[a.mode];
  p._transit = { t: RT.t + d.dur, x: to.x, y: to.y };
  h.protect = Math.max(h.protect || 0, RT.t + d.dur + 2);
  G.Net.send(p.id, { t: 'ride', mode: a.mode, from: from.name, to: d.name, dur: d.dur, tier: on ? RT.railTier(on) : 0 });
  return null;
};
RT.transitTick = function (p) {
  const J = p._transit, h = p._e;
  if (!J) return false;
  if (RT.t < J.t) return true;
  p._transit = null;
  if (h && !h.dead) { h.x = J.x + G.rand(-3, 3); h.y = J.y + G.rand(-3, 3); h.z = W().ground(h.x, h.y); h.air = false; h.vz = 0; }
  return false;
};
// ------------------------------------------------------------ 수도 · 정부 본부
RT.parade = function (n, c) {
  const T = W().T, sx = (c.x - 6) * T, sy = c.hq.y + 30, ex = (c.x + 8) * T;
  const wpn = RT.pickWeapon(n);
  for (let r = 0; r < 4; r++) for (let k = 0; k < 5; k++) {
    const h = RT.mkHuman('soldier', sx - r * 4, sy - 8 + k * 4, n.id, wpn);
    h.parade = RT.t + 70; h.objective = { x: ex - r * 4, y: sy - 8 + k * 4 }; h.speed = 1.4; h.maxHp = h.hp = 200;
  }
  const vt = RT.pickMilVehicle(n, false) || G.MIL_VEHICLES.find((k) => G.VEHICLES[k].kind === 'ground' && G.VEHICLES[k].units.some((u) => Sim.unitAvail(n, u)));
  if (vt) for (let k = 0; k < 3; k++) { const v = RT.mkVehicle(vt, sx - 30 - k * 18, sy, 0, n.id, 'ag', n); v.ai = 'mil'; v.parade = RT.t + 70; v.objective = { x: ex - k * 18, y: sy }; v.keep = true; }
  RT.fxAdd({ k: 'pr', x: c.hq.x, y: c.hq.y, z: c.elev, r: 0 });
};
RT.capitalTick = function (online) {
  RT.humans.forEach((h) => { if (h.parade && RT.t > h.parade) h.dead = true; });
  RT.vehicles.forEach((v) => { if (v.parade && RT.t > v.parade) v.dead = true; });
  for (const p of online) {
    const pe = p._e; if (!pe || pe.z > 3000) continue;
    const c = W().cities[W().provAt(pe.x, pe.y)], pr = G.S.provinces[c.id], n = Sim.N(pr.owner);
    if (!n || n.capital !== c.id || Math.hypot(pe.x - c.hq.x, pe.y - c.hq.y) > 600) continue;
    // 근위대: 정부 본부 정문 경비
    const posts = [[-30, 34], [-18, 34], [18, 34], [30, 34], [-40, -10], [40, -10]];
    const guards = RT.humans.filter((h) => h.guardOf === c.id && !h.dead);
    if (guards.length < posts.length && !RT.playerHostile(p, n.id)) {
      const k = posts.findIndex((_, i) => !guards.some((g) => g.post === i));
      if (k >= 0) { const [ox, oy] = posts[k]; const g = RT.spawnSoldier(n, c.hq.x + ox, c.hq.y + oy - 8, { guardOf: c.id, post: k, home: { x: c.hq.x + ox, y: c.hq.y + oy - 8 } }); g.maxHp = g.hp = g.hp * 2.5; g.speed = 0; g.yaw = Math.PI / 2; }
    }
  }
};
RT.govAct = function (p, a) {
  const n = P.nation(p), S = G.S;
  if (!n || n.leaderPid !== p.id) return '국가 원수만 가능합니다.';
  const cap = W().cities[n.capital], h = p._e;
  const atHQ = cap && h && Math.hypot(h.x - cap.hq.x, h.y - cap.hq.y) < 60;
  if (!atHQ) return '수도의 정부 본부에서만 가능합니다.';
  n.govCd = n.govCd || {};
  const cd = (k, days) => { if ((n.govCd[k] || -1e9) + days > S.day) return '재사용 대기 (' + ((n.govCd[k] + days) - S.day) + '일)'; n.govCd[k] = S.day; return null; };
  switch (a.op) {
    case 'capMove': {
      const pr = S.provinces[+a.v];
      if (!pr || pr.owner !== n.id || pr.id === n.capital) return '자국의 다른 도시만 수도로 정할 수 있습니다.';
      const cost = 20000 + Sim.provsOf(n.id).length * 2000;
      if (n.treasury < cost) return '국고 부족 ($' + G.fmt(cost) + ' 필요)';
      const e = cd('capMove', 30); if (e) return e;
      n.treasury -= cost; const old = W().cities[n.capital];
      n.capital = pr.id; n.stabMod -= 6;
      Sim.log('🏛 ' + n.name + '이(가) 수도를 ' + (old ? old.name : '?') + '에서 ' + pr.name + '(으)로 이전했습니다.', 'major', Sim.alive().map((x) => x.id));
      return null;
    }
    case 'soe': {
      n.soe = !n.soe; n._eff = null;
      Sim.log(n.soe ? '🚨 ' + n.name + ' 정부가 국가 비상사태를 선포했습니다! (동원 강화·경제 위축)' : '✅ ' + n.name + ' 정부가 국가 비상사태를 해제했습니다.', 'major', Sim.alive().map((x) => x.id));
      return null;
    }
    case 'speech': {
      const e = cd('speech', 10); if (e) return e;
      n.stabMod += 6; p.popularity = (p.popularity || 0) + 5;
      Sim.log('🎤 ' + p.name + '이(가) 정부 본부에서 대국민 연설을 했습니다. (안정도 상승)', 'info', [n.id]);
      RT.fxAdd({ k: 'pr', x: cap.hq.x, y: cap.hq.y, z: cap.elev, r: 1 });
      return null;
    }
    case 'parade': {
      const cost = 8000; if (n.treasury < cost) return '국고 부족 ($8,000 필요)';
      const e = cd('parade', 30); if (e) return e;
      n.treasury -= cost; n.stabMod += 5;
      Sim.alive().forEach((x) => { if (x !== n && Sim.atWar(x.id, n.id)) x.stabMod -= 1; });
      RT.parade(n, cap);
      Sim.log('🎖 ' + n.name + '이(가) 수도 ' + cap.name + '에서 대규모 열병식을 거행했습니다!', 'major', Sim.alive().map((x) => x.id));
      return null;
    }
  }
  return null;
};

// ------------------------------------------------------------ 승객 · 아군 승무원
RT.seats = (v) => { const d = v.d; if (d.mother || d.kind === 'jet' || d.kind === 'static' || d.kind === 'sat') return 0; if (v.vt === 'bus') return 20; if (d.kind === 'heli') return 6; if (d.kind === 'ship') return Math.min(30, Math.max(2, Math.round(d.L / 6))); if (v.vt === 'apc') return 8; return v.vt === 'car' || v.vt === 'jeep' ? 3 : 4; };
RT.passengers = (v) => RT.humans.filter((h) => h.veh === v && h.passenger && !h.dead);
RT.boardPassenger = function (h, v) {
  h.veh = v; h.passenger = true; h.x = v.x; h.y = v.y; h.z = v.z; h.air = false;
};
RT.disembark = function (h, v, forced) {
  h.passenger = false; h.veh = null;
  const air = v.d.kind !== 'ground' && v.d.kind !== 'ship' && v.z - W().surface(v.x, v.y) > 6;
  const shipAir = v.d.kind === 'ship' && v.d.grav && v.z - W().surface(v.x, v.y) > 8;
  const pos = W().randomWalkable(v.x, v.y, (v.d.W || 3) / 2 + 2, Math.max(25, (v.d.L || 6) * 0.8)) || { x: v.x + 4, y: v.y };
  h.x = pos.x; h.y = pos.y;
  if (air || shipAir) { h.x = v.x; h.y = v.y; h.z = v.z - 2; h.chute = true; h.air = false; }
  else h.z = W().ground(h.x, h.y);
  if (forced) h.protect = Math.max(h.protect || 0, RT.t + 1);
};
// 운전자가 타면 근처 분대원이 함께 탑승, 내리면 함께 하차
RT.squadBoard = function (h, v) {
  let seats = RT.seats(v) - RT.passengers(v).length;
  if (seats <= 0) return 0;
  let n0 = 0;
  for (const s of RT.humans) {
    if (seats <= 0) break;
    if (s.dead || s.veh || s.role !== 'squad' || s.leader !== h || Math.hypot(s.x - h.x, s.y - h.y) > 45) continue;
    RT.boardPassenger(s, v); seats--; n0++;
  }
  return n0;
};
// 분대원이 근처의 빈 아군 장비(위성 투하·비상 프로토콜 등)에 올라 AI로 운용하며 호위
RT.crewUp = function (p) {
  const h = p._e, n = P.nation(p);
  if (!h || h.dead || !n) return;
  const squad = RT.humans.filter((s) => s.role === 'squad' && s.leader === h && !s.dead && !s.veh && Math.hypot(s.x - h.x, s.y - h.y) < 150);
  if (!squad.length) return '근처에 분대원이 없습니다. (계급이 오르면 분대원이 합류합니다)';
  const empty = RT.vehicles.filter((v) => !v.dead && !v.driver && !v.aboardMs && !v.d.mother && v.sat === undefined && (v.ai === null || v.ai === undefined) && v.fac === n.id && v.d.units && ['ground', 'heli', 'ship'].includes(v.d.kind) && Math.hypot(v.x - h.x, v.y - h.y) < 250);
  let k = 0;
  for (const v of empty) {
    const s = squad.shift(); if (!s) break;
    s.veh = v; s.passenger = true; v.npcCrew = s;
    v.ai = 'mil'; v.guard = h; v.keep = true; v.pside = true; v.objective = { x: h.x, y: h.y };
    if (v.d.kind === 'ship') { v.depth = 0; v.side = 1; }
    if (v.d.kind === 'heli') v.z = Math.max(v.z, W().surface(v.x, v.y) + 60);
    RT.fxAdd({ k: 'tr', x: v.x, y: v.y, z: v.z + 2 });
    k++;
  }
  if (!k) return '분대원이 탈 빈 아군 장비가 근처(250m)에 없습니다. 위성 물자 투하나 병기창 출고 후 사용하세요.';
  G.Net.notify(p.id, '🪖 분대원 ' + k + '명이 아군 장비에 탑승해 당신을 호위합니다', 'good');
  return null;
};
// ------------------------------------------------------------ 모선 착함 (전투기·함선으로 격납고 진입)
RT.msBay = (v) => { const w = RT.msToWorld(v, -300, 0); return { x: w.x, y: w.y, z: v.z - v.d.H * 0.5 - 60 }; };
RT.msDockTick = function (v) {
  const bay = RT.msBay(v);
  for (const c of RT.vehicles) {
    if (c.dead || c === v || c.aboardMs || !c.driver || !c.driver.pid || c.fac !== v.fac) continue;
    const d = c.d; if (!(d.kind === 'jet' || d.kind === 'heli' || (d.kind === 'ship' && d.grav && !d.giant))) continue;
    if (Math.hypot(c.x - bay.x, c.y - bay.y) > 260 || c.z < bay.z - 450 || c.z > v.z) continue;
    // 착함
    const docked = RT.vehicles.filter((o) => o.aboardMs === v).length;
    const slot = d.kind === 'ship' ? [-150 + (docked % 4) * 120, 150] : [-380 + (docked % 12) * 40, -150 + Math.floor(docked / 12) * 40];
    const h = c.driver, p = G.S.players[h.pid];
    c.driver = null; h.veh = null; c.pside = false; c.in = {}; c.spd = 0; c.thr = 0; c.vel = { x: 0, y: 0, z: 0 };
    c.aboardMs = v; c.lx = slot[0]; c.ly = slot[1]; c.keep = true;
    RT.passengers(c).forEach((s) => { s.passenger = false; s.veh = null; s.aboard = v; s.lx = slot[0] + 10; s.ly = slot[1] + 8; });
    h.aboard = v; h.station = null; h.lx = slot[0] + 6; h.ly = slot[1] + (slot[1] > 0 ? -10 : 10);
    RT.msDockedPos(v);
    const w = RT.msToWorld(v, h.lx, h.ly); h.x = w.x; h.y = w.y; h.z = v.z;
    RT.fxAdd({ k: 'hj', x: bay.x, y: bay.y, z: bay.z, r: 40, yaw: 3 });
    if (p) G.Net.notify(p.id, '🛬 모선 격납고에 착함했습니다! 기체 옆에서 E: 다시 발진 · 함교로는 [F] 함교 직행 리프트', 'major');
  }
};
RT.msDockedPos = function (v) {
  for (const c of RT.vehicles) {
    if (c.aboardMs !== v) continue;
    if (v.dead) { c.aboardMs = null; c.keep = false; continue; }
    const w = RT.msToWorld(v, c.lx, c.ly); c.x = w.x; c.y = w.y; c.z = v.z + (c.d.kind === 'ship' ? c.d.H * 0.3 + 2 : c.d.kind === 'jet' ? 1.6 : 0.2);
    c.yaw = v.yaw; c.pitch = 0; c.roll = 0; if (c.q) RT.setEuler(c); c.spd = 0; c.vel = { x: 0, y: 0, z: 0 };
  }
};
RT.msLaunchDocked = function (p, v, c) {
  const h = p._e, d = c.d, bay = RT.msBay(v);
  c.aboardMs = null;
  c.x = bay.x; c.y = bay.y; c.z = bay.z - 80; c.yaw = v.yaw;
  if (d.kind === 'jet') { c.spd = d.speed * 0.6; c.thr = 0.7; c.pitch = 0; RT.setEuler(c); }
  else if (d.kind === 'ship') { c.alt = Math.max(0, c.z - Math.max(W().surface(c.x, c.y), W().buildingH(c.x, c.y)) - 30); c.depth = 0; }
  h.aboard = null; h.station = null; h.x = c.x; h.y = c.y; h.z = c.z;
  c.ai = null; RT.enterVehicle(h, c);
  RT.squadBoard(h, c);
  RT.fxAdd({ k: 'hj', x: c.x, y: c.y, z: c.z, r: Math.min(60, d.L * 0.6), yaw: 3 });
  G.Net.notify(p.id, '🛫 ' + d.name + ' 모선에서 발진!', 'good');
};

// ------------------------------------------------------------ 해양전: 소나 · 해저 기지
RT.subHidden = (v) => v.d.sub && v.z < -15 && !(v.revealT > RT.t);
RT.sonarPing = function (src, range, by) {
  let n0 = 0;
  for (const v of RT.vehicles) {
    if (v.dead || !v.d.sub || v === src || !(v.driver || v.ai)) continue;
    if (src.fac !== null && v.fac === src.fac) continue;
    const d = Math.hypot(v.x - src.x, v.y - src.y);
    if (d > range * (1 - (v.d.quiet || 0) * 0.35)) continue;
    v.revealT = RT.t + 25; n0++;
  }
  RT.fxAdd({ k: 'sp', x: src.x, y: src.y, z: Math.min(src.z, -2), r: range });
  return n0;
};
RT.sonarAct = function (p) {
  const h = p._e, v = h && h.veh;
  if (!v || v.d.kind !== 'ship' || v.d.mother) return '함선·잠수함에 탑승해야 소나를 쓸 수 있습니다.';
  if ((v.pingT || 0) > RT.t) return '소나 재충전 중 (' + Math.ceil(v.pingT - RT.t) + '초)';
  v.pingT = RT.t + 6;
  const n = P.nation(p), range = (v.d.asw ? 10000 : v.d.sub ? 7000 : 5000) * (n && n.techs.nav_asw ? 1.2 : 1);
  const k = RT.sonarPing(v, range, p.id);
  if (v.d.sub) v.revealT = RT.t + 8; // 능동 소나는 자기 위치도 노출
  G.Net.notify(p.id, '📡 능동 소나 핑 — 반경 ' + (range / 1000).toFixed(0) + 'km, 잠수함 ' + k + '척 탐지' + (v.d.sub ? ' (내 위치도 8초간 노출)' : ''), k ? 'war' : 'info');
  return null;
};
RT.sonarContacts = function (v, p) {
  if (!v || v.d.kind !== 'ship') return null;
  const out = [];
  for (const o of RT.vehicles) {
    if (o === v || o.dead || o.d.kind !== 'ship' || o.d.mother || !(o.driver || o.ai)) continue;
    const dx = o.x - v.x, dy = o.y - v.y, d = Math.hypot(dx, dy);
    if (d > 9000) continue;
    if (o.d.sub && o.z < -15 && !(o.revealT > RT.t) && d > 700) continue;
    out.push([Math.round(dx), Math.round(dy), Math.round(Math.min(0, o.z)), o.d.sub ? 1 : 0, RT.hostile(v.driver || v, o) ? 1 : o.fac === v.fac ? 0 : 2]);
    if (out.length >= 40) break;
  }
  return out;
};
RT.seabaseSite = function (n) {
  const c = W().cities[n.capital];
  if (!c) return null;
  const T = W().T;
  for (let r = 6; r < 180; r += 3) for (let k = 0; k < 24; k++) {
    const a = (k / 24) * 6.283, x = c.px + Math.cos(a) * r * T, y = c.py + Math.sin(a) * r * T;
    if (x < 300 || y < 300 || x > W().PW - 300 || y > W().PH - 300 || !W().isWater(x, y)) continue;
    const g = W().ground(x, y);
    if (g < -140 && g > -700) return { x: Math.round(x), y: Math.round(y) };
  }
  return null;
};
RT.seabaseTick = function (online) {
  for (const n of G.S.nations) {
    const live = RT.vehicles.find((v) => v.seabase === n.id && !v.dead);
    if (n.dead || !n.techs.nav_seabase) { if (live) live.dead = true; continue; }
    if (!n.seabase) { const s0 = RT.seabaseSite(n); n.seabase = s0 ? { x: s0.x, y: s0.y, down: false, downDay: 0 } : { none: true }; }
    const B = n.seabase;
    if (B.none) continue;
    if (B.down && G.S.day - B.downDay >= 20) { B.down = false; Sim.log('🌊 ' + n.name + '의 해저 기지가 재건되었습니다.', 'info', [n.id]); }
    if (B.down) { if (live) live.dead = true; continue; }
    const near = online.some((p) => p._e && Math.hypot(p._e.x - B.x, p._e.y - B.y) < 9000);
    if (!near) { if (live) live.dead = true; continue; }
    let v = live;
    if (!v) { v = RT.mkVehicle('seabase', B.x, B.y, 0, n.id, 'aa', n); v.seabase = n.id; v.ai = 'static'; v.keep = true; v.z = W().ground(B.x, B.y) + 2; }
    // 기지 소나: 주변 적 잠수함 자동 탐지 · 아군 함정 보급
    if (!(v.pingT > RT.t)) { v.pingT = RT.t + 5; RT.sonarPing(v, 4000); }
    for (const o of RT.vehicles) if (!o.dead && o.fac === n.id && o.d.kind === 'ship' && !o.d.mother && Math.hypot(o.x - v.x, o.y - v.y) < 350) { o.hp = Math.min(o.maxHp, o.hp + o.maxHp * 0.02); o.mag = o.weapons.map((w) => G.WEAPONS[w].mag); }
  }
};
RT.onSeabaseKill = function (t, ap) {
  const n = G.S.nations[t.seabase];
  if (!n || !n.seabase) return;
  n.seabase.down = true; n.seabase.downDay = G.S.day;
  for (const u of ['u_sub', 'u_ssn', 'u_deepsub']) if (n.stock[u]) n.stock[u] *= 0.8;
  if (ap) { P.addMerit(ap, 400, n.name + ' 해저 기지 파괴'); ap.money += 15000; }
  Sim.log('🌊 ' + n.name + '의 해저 기지가 ' + (ap ? ap.name + '에 의해 ' : '') + '파괴되었습니다! 잠수함 전력 손실', 'major', Sim.alive().map((x) => x.id));
};

// ------------------------------------------------------------ 방패 (개인) · 기지 방어막
RT.SHIELDS = [
  { id: 'wood', name: '나무 방패', hp: 400, regen: 0.02, slow: 0.55, tech: null },
  { id: 'iron', name: '철 방패', hp: 1100, regen: 0.025, slow: 0.6, tech: 'shd_iron' },
  { id: 'mecha', name: '메카 방패', hp: 2000, regen: 0.04, slow: 0.75, tech: 'shd_mecha' },
  { id: 'blue', name: '블루 에너지 쉴드', hp: 3200, regen: 0.09, slow: 0.9, tech: 'shd_blue', energy: true },
  { id: 'beam', name: '빔 에너지 쉴드', hp: 5000, regen: 0.1, slow: 0.92, tech: 'shd_beam', energy: true },
  { id: 'plasma', name: '플라즈마 에너지 쉴드', hp: 8000, regen: 0.11, slow: 0.94, tech: 'shd_plasma', energy: true, juggBreak: true },
  { id: 'doom', name: '둠 에너지 쉴드', hp: 14000, regen: 0.12, slow: 0.96, tech: 'shd_doom', energy: true, juggBlock: true },
  { id: 'jugg', name: '저거넛 에너지 쉴드', hp: 22000, regen: 0.14, slow: 1, tech: 'shd_jugg', energy: true, juggBlock: true },
];
RT.SHIELD_IDX = Object.fromEntries(RT.SHIELDS.map((s, i) => [s.id, i]));
RT.natShieldTier = (n) => { let k = 0; if (n) RT.SHIELDS.forEach((s, i) => { if (s.tech && n.techs[s.tech]) k = i; }); return k; };
// 개체의 방패 상태 (사람: 플레이어만, 차량: 저거넛 쉴드 장착 메카)
RT.shieldOf = function (e) {
  if (e.kind === 'h') {
    const p = e.pid && G.S.players[e.pid];
    if (!p) return null;
    const tier = RT.natShieldTier(P.nation(p));
    if (!e.sh || e.sh.tier !== tier) e.sh = { tier, hp: RT.SHIELDS[tier].hp, brokeT: 0, hitT: 0 };
    return e.sh;
  }
  if (e.kind === 'v' && e.d.shield) { const tier = RT.SHIELD_IDX[e.d.shield]; if (!e.sh) e.sh = { tier, hp: RT.SHIELDS[tier].hp * 2, brokeT: 0, hitT: 0 }; return e.sh; }
  return null;
};
RT.shieldTick = function (e, dt) {
  const S0 = e.sh; if (!S0) return;
  const T = RT.SHIELDS[S0.tier], max = T.hp * (e.kind === 'v' ? 2 : 1);
  if (RT.t - S0.hitT > 2 && S0.hp < max) S0.hp = Math.min(max, S0.hp + max * T.regen * dt);
  if (S0.hp <= 0 && !(S0.brokeT > RT.t)) S0.hp = max * 0.2;
};
// 피해 차단: 방패를 든 방향(정면 ±75°)에서 온 공격을 막는다
RT.shieldBlock = function (t, dmg, att) {
  if (!t.shUp) return dmg;
  const S0 = RT.shieldOf(t); if (!S0 || S0.brokeT > RT.t || S0.hp <= 0) return dmg;
  const C0 = RT._dmgCtx, src = C0 && C0.x !== undefined ? C0 : att && att.x !== undefined ? att : null;
  if (!src) return dmg;
  const a = Math.atan2(src.y - t.y, src.x - t.x), face = t.kind === 'v' ? (t.turret !== undefined ? t.turret : t.yaw) : t.yaw;
  if (Math.abs(G.angNorm(a - face)) > 1.3 && Math.hypot(src.x - t.x, src.y - t.y) > 3) return dmg;
  const T = RT.SHIELDS[S0.tier];
  S0.hitT = RT.t;
  if (C0 && C0.jugg) {
    if (T.juggBlock) { S0.hp -= T.hp * 0.25; RT.fxAdd({ k: 'shb', x: t.x, y: t.y, z: t.z + 1.5, r: 12, yaw: S0.tier }); if (t.pid) G.Net.notify(t.pid, '🛡 ' + T.name + '이(가) 저거넛 캐논을 막아냈습니다!', 'good'); return 0; }
    if (T.juggBreak) { S0.hp = 0; S0.brokeT = RT.t + 10; t.stunT = RT.t + 2.5; RT.fxAdd({ k: 'shx', x: t.x, y: t.y, z: t.z + 1.5, r: 10, yaw: S0.tier }); if (t.pid) G.Net.notify(t.pid, '💥 저거넛 캐논에 ' + T.name + '이(가) 부서졌습니다! 스턴', 'bad'); return Math.min(dmg, t.maxHp * 0.15); }
    return dmg;
  }
  const absorbed = Math.min(S0.hp, dmg);
  S0.hp -= absorbed;
  RT.fxAdd({ k: 'shb', x: t.x, y: t.y, z: t.z + (t.kind === 'v' ? t.d.H * 0.5 : 1.3), r: Math.min(8, 1 + dmg / 300), yaw: S0.tier });
  if (S0.hp <= 0) { S0.brokeT = RT.t + (T.energy ? 6 : 12); RT.fxAdd({ k: 'shx', x: t.x, y: t.y, z: t.z + 1.3, r: 4, yaw: S0.tier }); if (t.pid) G.Net.notify(t.pid, '🛡 ' + T.name + ' 파괴 — ' + (T.energy ? 6 : 12) + '초 후 복구', 'bad'); }
  return dmg - absorbed;
};
// 기지 방어막 (돔): 블루 쉴드 → 수도, 빔 쉴드부터 → 모든 도시
RT.domeList = [];
RT.domeTick = function () {
  RT.domeList = [];
  RT.baseDomes();
  for (const n of G.S.nations) {
    if (n.dead) continue;
    const tier = RT.natShieldTier(n);
    if (tier < 3) continue;
    n.domes = n.domes || {};
    for (const p of Sim.provsOf(n.id)) {
      if (!(p.id === n.capital || tier >= 4)) continue;
      const c = W().cities[p.id], max = 15000 * (tier - 2);
      if (n.domes[p.id] === undefined) n.domes[p.id] = max;
      if (n.domes[p.id] > 0 && !RT.domeIsOff(n.id, p.id)) RT.domeList.push({ n, c, pid: p.id, tier, R: c.rr * W().T + 140, max });
    }
  }
};
RT.domeAbsorb = function (p) {
  if (!RT.domeList.length || p.kind === 'sbeam' || p.sting) return false;
  for (const D of RT.domeList) {
    const dx = p.x - D.c.px, dy = p.y - D.c.py;
    if (Math.abs(dx) > D.R || Math.abs(dy) > D.R) continue;
    const gz = D.c.elev, dd = Math.hypot(dx, dy, p.z - gz);
    if (dd > D.R) continue;
    const o = p.owner;
    if (o && Math.hypot(o.x - D.c.px, o.y - D.c.py, (o.z || 0) - gz) < D.R) continue; // 안쪽에서 쏜 것은 통과
    const hostile = p.strategic ? true : o ? o.fac !== D.n.id && (o.fac === -7 || o.fac === -9 || (o.fac >= 0 && Sim.atWar(o.fac, D.n.id)) || (o.pid && RT.playerHostile(G.S.players[o.pid], D.n.id)) || (o.driver && o.driver.pid && RT.playerHostile(G.S.players[o.driver.pid], D.n.id))) : p.fac !== D.n.id;
    if (!hostile) continue;
    if (D.missileOnly && !(p.kind === 'missile' || p.kind === 'shell' || p.kind === 'rocket' || p.kind === 'bomb' || p.strategic)) continue;
    if (p.kind === 'jugg') {
      if (D.tier >= 6) { D.n.domes[D.pid] -= D.max * 0.35; p.dead = true; RT.fxAdd({ k: 'dome', x: p.x, y: p.y, z: p.z, r: 60, yaw: D.tier }); return true; }
      D.n.domes[D.pid] = 0; RT.fxAdd({ k: 'domex', x: D.c.px, y: D.c.py, z: gz, r: D.R, yaw: D.tier }); Sim.log('🛡 ' + D.c.name + '의 기지 방어막이 저거넛 캐논에 붕괴했습니다!', 'war', [D.n.id]);
      return false;
    }
    D.n.domes[D.pid] -= Math.min(4000, (p.dmg || 50) * (p.splash ? 1.5 : 0.5));
    p.dead = true;
    RT.fxAdd({ k: 'dome', x: p.x, y: p.y, z: p.z, r: Math.min(30, 3 + (p.splash || 2)), yaw: D.tier });
    if (D.n.domes[D.pid] <= 0) { D.n.domes[D.pid] = 0; RT.fxAdd({ k: 'domex', x: D.c.px, y: D.c.py, z: gz, r: D.R, yaw: D.tier }); Sim.log('🛡 ' + D.c.name + '의 기지 방어막이 무너졌습니다!', 'war', [D.n.id]); }
    return true;
  }
  return false;
};
// ------------------------------------------------------------ 플래닛 인베이전 (외계 반중력 함대 침공)
RT.invasionTick = function (online) {
  const I = G.S.invasion;
  if (!I || !I.active) return;
  for (const p of online) {
    const pe = p._e; if (!pe || pe.dead || pe.z > 3000) continue;
    const near = (f) => RT.vehicles.filter((v) => !v.dead && v.fac === -7 && f(v) && Math.hypot(v.x - pe.x, v.y - pe.y) < 7000).length;
    if (near((v) => v.vt === 'aship') < 2 && Math.random() < 0.03) {
      const a = Math.random() * 6.28, x = G.clamp(pe.x + Math.cos(a) * 4500, 300, W().PW - 300), y = G.clamp(pe.y + Math.sin(a) * 4500, 300, W().PH - 300);
      const v = RT.mkVehicle('aship', x, y, a + Math.PI, -7, 'aa', null); v.ai = 'mil'; v.invader = true; v.objective = { x: pe.x, y: pe.y }; v.side = 1; v.alt = 120;
      v.z = Math.max(W().surface(x, y), W().buildingH(x, y)) + 150; RT.fxAdd({ k: 'hj', x, y, z: v.z, r: 80, yaw: 3 });
      G.Net.notify(p.id, '👽 침략군 반중력 전함이 초공간 도약으로 나타났습니다!', 'war');
    }
    if (near((v) => v.vt === 'ufo') < 4 && Math.random() < 0.06) {
      const a = Math.random() * 6.28, u = RT.mkVehicle('ufo', pe.x + Math.cos(a) * 2500, pe.y + Math.sin(a) * 2500, a + Math.PI, -7, 'aa', null);
      u.ai = 'mil'; u.invader = true; u.z = W().surface(u.x, u.y) + 400; u.spd = 200; u.objective = { x: pe.x, y: pe.y }; RT.setEuler(u);
    }
    RT.vehicles.forEach((v) => { if (v.invader && !v.dead && Math.hypot(v.x - pe.x, v.y - pe.y) < 9000) v.objective = { x: pe.x, y: pe.y }; });
  }
};
RT.onInvaderKill = function (t, ap) {
  const I = G.S.invasion; if (!I || !I.active) return;
  const dmg = t.vt === 'aship' ? 60000 : 12000;
  I.hp -= dmg;
  if (ap) { P.addMerit(ap, t.vt === 'aship' ? 400 : 100, '침략군 ' + t.d.name + ' 격파'); ap.money += t.vt === 'aship' ? 12000 : 2500; }
  if (I.hp <= 0) Sim.invasionEnd(ap ? ap.nation : -1, ap ? ap.name : null);
};
// ------------------------------------------------------------ 메카
RT.MECH_CD = { spin: 4, eyelaser: 6, stomp: 5, barrage: 8, charge: 5 };
RT.mechSkill = function (v, key, aim, by) {
  const d = v.d, sk = d.skills && d.skills[key];
  if (!sk) return;
  v.skCd = v.skCd || {};
  if ((v.skCd[sk] || 0) > RT.t) { if (by && !(v._skWarn > RT.t)) { v._skWarn = RT.t + 1; G.Net.notify(by, '스킬 재사용 대기 ' + Math.ceil(v.skCd[sk] - RT.t) + '초', 'bad'); } return; }
  v.skCd[sk] = RT.t + RT.MECH_CD[sk];
  if (sk === 'spin') { v.spinT = RT.t + 0.9; v.spinHits = 0; RT.fxAdd({ k: 'spin', x: v.x, y: v.y, z: v.z + d.H * 0.5, r: d.L * 1.7 }); }
  else if (sk === 'eyelaser') { v.eyeT = RT.t + 1.8; v.eyeAim = aim; }
  else if (sk === 'stomp') { v.stompT = RT.t + (d.hover ? 0.05 : 0.25); }
  else if (sk === 'barrage') { v.barrage = 10; v.barT = 0; v.eyeAim = aim; }
  else if (sk === 'charge') { v.chargeRun = RT.t + 1.3; }
};
RT.mechAoE = function (v, R, dmg, lift, by) {
  for (const e of RT.humans) { if (e.dead || e.veh || e === v.driver) continue; const dd = Math.hypot(e.x - v.x, e.y - v.y); if (dd > R || Math.abs(e.z - v.z) > R) continue; if (!(RT.hostile(v.driver || v, e) || e.role === 'civ')) continue; RT.damage(e, dmg * (1 - dd / (R * 1.3)), true, v.driver || v); const a = Math.atan2(e.y - v.y, e.x - v.x); e.air = true; e.vz = lift; e.x += Math.cos(a) * 6; e.y += Math.sin(a) * 6; }
  for (const o of RT.vehicles) { if (o === v || o.dead || o.sat !== undefined || o.d.mother) continue; const dd = Math.hypot(o.x - v.x, o.y - v.y) - Math.max(o.d.L, o.d.W) * 0.4; if (dd > R || Math.abs(o.z - v.z) > R + o.d.H) continue; if (!RT.hostile(v.driver || v, o) && o.driver) continue; RT.damage(o, dmg * 1.5 * (1 - Math.max(0, dd) / (R * 1.3)), true, v.driver || v); if (o.d.kind === 'ground' || o.d.kind === 'mech') { const a = Math.atan2(o.y - v.y, o.x - v.x); o.x += Math.cos(a) * 8; o.y += Math.sin(a) * 8; o.spd = 0; } }
  RT.damageBuildings(v.x, v.y, v.z, dmg * 0.5, R * 0.6);
};
RT.mechTick = function (v, dt) {
  const d = v.d, att = v.driver || v;
  if (v.spinT > RT.t) { v.yaw += dt * 14; const ph = 1 - (v.spinT - RT.t) / 0.9; if ((ph > 0.3 && v.spinHits === 0) || (ph > 0.7 && v.spinHits === 1)) { v.spinHits++; RT.mechAoE(v, d.L * 1.7, d.jugg ? 6000 : 2200, 14); } }
  if (v.stompT && RT.t >= v.stompT) { v.stompT = 0; RT.fxAdd({ k: 'stomp', x: v.x, y: v.y, z: W().surface(v.x, v.y) + 0.5, r: d.L * 3 }); RT.mechAoE(v, d.L * 3, d.jugg ? 5000 : 1800, 18); }
  if (v.eyeT > RT.t && !(v.eyeCd > RT.t)) {
    v.eyeCd = RT.t + 0.08;
    const aim = v.aimPt || v.eyeAim || [v.x + Math.cos(v.yaw) * 500, v.y + Math.sin(v.yaw) * 500, v.z];
    for (const s of [-1, 1]) { const ox = v.x + Math.cos(v.yaw) * d.L * 0.35 + Math.cos(v.yaw + Math.PI / 2) * s * d.W * 0.08, oy = v.y + Math.sin(v.yaw) * d.L * 0.35 + Math.sin(v.yaw + Math.PI / 2) * s * d.W * 0.08, oz = v.z + d.H * 0.86; RT.shoot(v, 'm_laser', ox, oy, oz, aim[0] - ox, aim[1] - oy, aim[2] - oz); const pr = RT.projs[RT.projs.length - 1]; pr.dmg = d.jugg ? 420 : 200; pr.eye = true; }
  }
  if (v.barrage > 0) { v.barT -= dt; if (v.barT <= 0) { v.barT = 0.14; v.barrage--; const aim = v.aimPt || v.eyeAim || [v.x + Math.cos(v.yaw) * 800, v.y + Math.sin(v.yaw) * 800, v.z]; const ox = v.x + G.rand(-3, 3), oy = v.y + G.rand(-3, 3), oz = v.z + d.H * 0.95; RT.shoot(v, 'm_missile', ox, oy, oz, aim[0] - ox + G.rand(-40, 40), aim[1] - oy + G.rand(-40, 40), aim[2] - oz + 60); } }
  // 충전 무장 예약 발사
  if (v.pend) for (const i in v.pend) { const P0 = v.pend[i]; if (RT.t >= P0.t) { delete v.pend[i]; v._aimPt = P0.aim; v.chargeT = v.chargeT || {}; v.chargeT[i] = RT.t - 0.01; const ok = RT.vehFire(v, +i, P0.aim[0] - v.x, P0.aim[1] - v.y, P0.aim[2] - v.z); if (P0.by && ok) G.Net.notify(P0.by, '💥 ' + G.WEAPONS[v.weapons[i]].name + ' 발사!', 'major'); } }
  // 돌진 충돌 (저거넛 메카: 부딪힌 쪽만 피해)
  const spd = Math.hypot(v.vx || 0, v.vy || 0);
  if (spd > 8 && (d.ram || d.crush) && (v.driver || v.ai)) {
    v.ramHit = v.ramHit || {};
    const R = Math.max(d.L, d.W) * 0.6;
    for (const o of RT.vehicles) {
      if (o === v || o.dead || o.sat !== undefined || o.d.mother || o.aboardMs || Math.abs(o.x - v.x) > R + 20 || Math.abs(o.y - v.y) > R + 20) continue;
      if (Math.hypot(o.x - v.x, o.y - v.y) - Math.max(o.d.L, o.d.W) * 0.4 > R || Math.abs(o.z - v.z) > d.H) continue;
      if (!(RT.hostile(att, o) || (!o.driver && !o.ai && o.fac !== v.fac))) continue;
      if ((v.ramHit[o.id] || 0) > RT.t) continue; v.ramHit[o.id] = RT.t + 0.6;
      RT.damage(o, spd * (d.ram ? 160 : 40) * (v.chargeRun > RT.t ? 3 : 1), true, att);
      const a = Math.atan2(o.y - v.y, o.x - v.x); o.x += Math.cos(a) * (d.ram ? 10 : 3); o.y += Math.sin(a) * (d.ram ? 10 : 3);
      if (!d.ram) RT.damage(v, spd * 20, true, null);
      RT.fxAdd({ k: 'pn', x: o.x, y: o.y, z: o.z + 2, r: d.ram ? 8 : 4 });
    }
    for (const e of RT.humans) { if (e.dead || e.veh || e === v.driver || e.aboard || Math.abs(e.x - v.x) > R || Math.abs(e.y - v.y) > R || Math.abs(e.z - v.z) > d.H) continue; if (!(RT.hostile(att, e) || e.role === 'civ')) continue; if ((v.ramHit['h' + e.id] || 0) > RT.t) continue; v.ramHit['h' + e.id] = RT.t + 0.8; RT.damage(e, spd * 20, true, att); const a = Math.atan2(e.y - v.y, e.x - v.x); e.air = true; e.vz = 10; e.x += Math.cos(a) * 5; e.y += Math.sin(a) * 5; }
  }
};
RT.physMech = function (v, inp, dt) {
  const d = v.d;
  v.vx = v.vx || 0; v.vy = v.vy || 0; v.vz = v.vz || 0;
  RT.mechTick(v, dt);
  let mx = 0, my = 0, run = 1;
  if (inp.mv) { mx = inp.mv[0]; my = inp.mv[1]; }
  else if (inp.thr) { mx = Math.cos(v.yaw) * inp.thr; my = Math.sin(v.yaw) * inp.thr; if (inp.st) v.yaw += inp.st * 1.6 * dt; }
  const ml = Math.hypot(mx, my); if (ml > 1) { mx /= ml; my /= ml; }
  if (d.jugg) { v.spdMul = G.clamp((v.spdMul || 1) + ((inp.faster ? 1 : 0) - (inp.slower ? 1 : 0)) * dt * Math.max(1.2, (v.spdMul || 1) * 0.9), 0.25, 10); run = v.spdMul; }
  else run = inp.faster ? 1.6 : 1;
  if (v.chargeRun > RT.t) { mx = Math.cos(v.yaw); my = Math.sin(v.yaw); run = (d.jugg ? 2.5 : 2) * 1.8; }
  const sp = d.speed * run * (v.shUp ? 0.7 : 1) * (v.stunT > RT.t ? 0 : 1);
  const k = Math.min(1, dt * (d.hover ? (d.jugg ? 2.5 : 3) : 6));
  v.vx += (mx * sp - v.vx) * k; v.vy += (my * sp - v.vy) * k;
  if (v.dashT > RT.t) { v.vx = v.dashV[0]; v.vy = v.dashV[1]; }
  if (!inp.mv && ml > 0.1 && !(v.spinT > RT.t)) v.yaw = turnTo(v.yaw, Math.atan2(my, mx), 2.5, dt);
  const nx = G.clamp(v.x + v.vx * dt, 20, W().PW - 20), ny = G.clamp(v.y + v.vy * dt, 20, W().PH - 20);
  if (d.hover) {
    const vRate = d.jugg ? 80 * Math.max(1, (v.spdMul || 1) * 0.8) : 30;
    v.alt = G.clamp((v.alt || 0) + ((inp.up || 0) * vRate + (inp.climb || 0) * sp) * dt, 0, d.jugg ? 14000 : 400);
    const hi = v.z > 20000, floor = hi ? RT.floorAt(nx, ny, v.z) : Math.max(W().surface(nx, ny), W().buildingH(nx, ny) + 2);
    if (hi && RT.amsSolid(nx, ny, v.z, d.L * 0.4)) { v.vx *= -0.3; v.vy *= -0.3; } else { v.x = nx; v.y = ny; }
    v.z = G.lerp(v.z, floor + 3 + v.alt + Math.sin(RT.t * 1.5 + v.id) * 0.6, Math.min(1, dt * (d.jugg ? 8 : 3)));
  } else {
    // 보행: 건물은 부수고 지나가거나 막힘, 깊은 물은 못 감
    const R = Math.max(d.W * 0.4, 1);
    let ok = true;
    if (v.z > 20000) { if (RT.amsSolid(nx, ny, v.z, R) || RT.platformZ(nx, ny, v.z) < -1e8) ok = false; }
    else for (const [ox, oy] of [[R, 0], [-R, 0], [0, R], [0, -R], [0, 0]]) {
      const x = nx + ox, y = ny + oy, i = W().idx(x, y), t = W().tiles[i];
      if (t === W().TT.BUILD && d.war && RT.friendTileOf(v, i)) continue;
      if (t === W().TT.BUILD) { if (d.crush && W().bht[i] < d.H * 1.4 && Math.hypot(v.vx, v.vy) > 3) RT.collapse(i); else if (W().bht[i] + W().el[i] > v.z + 1.5) ok = false; }
      if (W().isWater(x, y) && W().ground(x, y) < -d.H * 0.55) ok = false;
    }
    if (ok) { v.x = nx; v.y = ny; } else { v.vx *= -0.2; v.vy *= -0.2; }
    const g = v.z > 20000 ? RT.floorAt(v.x, v.y, v.z) : Math.max(W().ground(v.x, v.y), W().isWater(v.x, v.y) ? W().ground(v.x, v.y) : -1e9);
    if (inp.jump && v.z <= g + 0.3 && !(v.stunT > RT.t)) v.vz = d.jump || 12;
    v.vz -= 22 * dt; v.z += v.vz * dt;
    if (v.z <= g) { if (v.vz < -18 && d.crush) { RT.fxAdd({ k: 'stomp', x: v.x, y: v.y, z: g + 0.5, r: d.L * 1.5 }); RT.mechAoE(v, d.L * 1.5, 600, 8); } v.z = g; v.vz = 0; }
  }
  v.spd = Math.hypot(v.vx, v.vy);
  v.vel = { x: v.vx, y: v.vy, z: 0 };
  if (v.sh) RT.shieldTick(v, dt);
};
RT.mechDash = function (v, dx, dy) {
  if ((v.dashCd || 0) > RT.t) return;
  const l = Math.hypot(dx, dy) || 1, sp = v.d.speed * (v.d.hover ? 5 : 3.5);
  v.dashV = [(dx / l) * sp, (dy / l) * sp]; v.dashT = RT.t + 0.35; v.dashCd = RT.t + (v.d.jugg ? 0.8 : 1.4);
  RT.fxAdd({ k: 'hd', x: v.x, y: v.y, z: v.z + v.d.H * 0.4, r: Math.round(sp * 0.35), yaw: Math.atan2(dy, dx) });
};
// 충전 무장: 한 번 누르면 충전 후 자동 발사
RT.mechPress = function (v, i, aim, by, edge) {
  const wk = v.weapons[i]; if (!wk) return;
  const W0 = G.WEAPONS[wk];
  if (W0.proj === 'jugg') {
    aim = aim.slice(); const dx = aim[0] - v.x, dy = aim[1] - v.y, dz = aim[2] - v.z, dd = Math.hypot(dx, dy, dz) || 1, MIN = 400;
    if (dd < MIN) { const fx = dd > 5 ? dx / dd : Math.cos(v.yaw), fy = dd > 5 ? dy / dd : Math.sin(v.yaw), fz = dd > 5 ? dz / dd : 0; aim[0] = v.x + fx * MIN; aim[1] = v.y + fy * MIN; aim[2] = v.z + fz * MIN; }
  }
  v._aimPt = aim;
  if (!W0.charge) return RT.vehFire(v, i, aim[0] - v.x, aim[1] - v.y, aim[2] - (v.z + v.d.H * 0.6));
  v.pend = v.pend || {};
  if (v.pend[i]) { v.pend[i].aim = aim; return; }
  if (!edge) return;
  if (v.mag[i] <= 0 && !(v.rl[i] > 0)) v.rl[i] = W0.reload;
  const wait = Math.max(0, v.cd[i], v.rl[i] > 0 ? v.rl[i] : 0);
  v.pend[i] = { t: RT.t + wait + W0.charge + 0.05, aim, by };
  RT.fxAdd({ k: 'ch', x: v.x, y: v.y, z: v.z + v.d.H * 0.6, r: W0.charge, yaw: v.id });
  if (by) G.Net.notify(by, '⚡ ' + W0.name + (wait > 0.2 ? ' 재장전 ' + Math.ceil(wait) + '초 후 ' : ' ') + '충전 ' + W0.charge + '초 → 자동 발사', 'info');
};
RT.driveMech = function (p, v, inp, dt) {
  const k = inp.k || {}, mk = inp.mk || {}, d = v.d, cy = inp.cy || 0;
  const f = (k.w ? 1 : 0) - (k.s ? 1 : 0), r = (k.d ? 1 : 0) - (k.a ? 1 : 0);
  const mv = [Math.cos(cy) * f - Math.sin(cy) * r, Math.sin(cy) * f + Math.cos(cy) * r];
  const cp = inp.cp || 0, fly = d.jugg && ((v.alt || 0) > 15 || f > 0 && cp > 0.15);
  if (fly) { const ch = Math.cos(cp); mv[0] *= f ? ch : 1; mv[1] *= f ? ch : 1; }
  v.in = { mv, up: d.hover ? (k.space ? 1 : 0) - (k.z ? 1 : 0) : 0, climb: fly ? Math.sin(cp) * f : 0, jump: !d.hover && k.space, faster: k.shift, slower: k.ctrl };
  if (!(v.spinT > RT.t)) v.yaw = turnTo(v.yaw, cy, d.jugg ? 3 : 2.4, dt);
  const aim = inp.aim || [v.x + Math.cos(cy) * 500, v.y + Math.sin(cy) * 500, v.z];
  v.aimPt = aim; v.turret = Math.atan2(aim[1] - v.y, aim[0] - v.x);
  v.gunPitch = G.clamp(Math.atan2(aim[2] - (v.z + d.H * 0.6), Math.hypot(aim[0] - v.x, aim[1] - v.y)), -0.8, 0.9);
  const prev = p._mkPrev || {};
  if (mk.x && !prev.x) RT.mechDash(v, Math.hypot(mv[0], mv[1]) > 0.1 ? mv[0] : Math.cos(cy), Math.hypot(mv[0], mv[1]) > 0.1 ? mv[1] : Math.sin(cy));
  if (d.gf && k.b && !p._bb) RT.hyperDash(v);
  p._bb = !!k.b;
  for (const key of ['q', 'f', 'c']) if (mk[key] && !prev[key]) RT.mechSkill(v, key, aim, p.id);
  p._mkPrev = Object.assign({}, mk);
  if (d.shield) RT.shieldOf(v);
  v.shUp = !!(inp.f4 && d.shield) && !(v.sh && v.sh.brokeT > RT.t);
  if (v.stunT > RT.t) return;
  if (d.war) return RT.driveWar(p, v, inp, aim);
  const fp = p._mfPrev || [];
  [inp.f1, inp.f2, inp.f3].forEach((on, i) => { if (on && v.weapons[i]) RT.mechPress(v, i, aim, p.id, !fp[i]); });
  p._mfPrev = [!!inp.f1, !!inp.f2, !!inp.f3];
};
RT.aiMech = function (v, dt) {
  const d = v.d;
  v.tgtT -= dt;
  if (v.tgtT <= 0) { v.tgtT = 0.6; v.tgt = RT.findTarget(v, 1600, true); }
  let t = v.tgt; if (t && (t.dead || (t.kind === 'h' && t.veh))) t = v.tgt = null;
  const goal = t || v.objective || v.goal;
  v.in = {};
  if (!goal) return;
  const c = t ? center(t, v) : { x: goal.x, y: goal.y, z: W().ground(goal.x, goal.y) };
  const dx = c.x - v.x, dy = c.y - v.y, dist = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
  const keep = t ? (v.weapons.some((w) => G.WEAPONS[w].melee) ? 12 : 300) : 20;
  const mvk = dist > keep ? 1 : dist < keep * 0.5 ? -0.6 : 0;
  v.in = { mv: [Math.cos(a) * mvk + Math.cos(a + Math.PI / 2) * (v.side || 1) * (t && dist < 600 ? 0.4 : 0), Math.sin(a) * mvk + Math.sin(a + Math.PI / 2) * (v.side || 1) * (t && dist < 600 ? 0.4 : 0)] };
  v.yaw = turnTo(v.yaw, a, 2, dt); v.turret = a;
  if (!t) return;
  v.aimPt = [c.x, c.y, c.z];
  if (d.war) return RT.aiWar(v, t, c, dist);
  v.weapons.forEach((wk, i) => { const W0 = G.WEAPONS[wk]; if (dist > (W0.melee ? W0.range + 6 : W0.range) || v.mag[i] <= 0) return; RT.mechPress(v, i, [c.x, c.y, c.z], null, true); });
  if (d.skills && Math.random() < dt * 0.25) RT.mechSkill(v, Math.random() < 0.5 ? 'q' : 'f', [c.x, c.y, c.z], null);
};

// ------------------------------------------------------------ 기지: 포탑 · 본관 · 방어막
RT.baseWeapon = (n) => (n.techs.bas_atk4 ? 'bt_energy' : n.techs.bas_atk3 ? 'bt_rail' : n.techs.bas_atk2 ? 'bt_msl' : 'bt_mg');
RT.baseHpMul = (n) => 1 + (n.techs.bas_def1 ? 1 : 0) + (n.techs.bas_def3 ? 2 : 0);
RT.baseZ = (b) => (G.BASE_TYPES[b.type].water ? 2 : W().surface(b.x, b.y));
RT.allBases = function () { const out = []; for (const n of G.S.nations) if (!n.dead && n.bases) for (const b of n.bases) out.push([n, b]); return out; };
RT.baseTick = function (online) {
  const live = new Map();
  for (const v of RT.vehicles) if (v.baseId !== undefined && !v.dead) { if (!live.has(v.baseId)) live.set(v.baseId, []); live.get(v.baseId).push(v); }
  const keep = new Set();
  for (const [n, b] of RT.allBases()) {
    if (b.down || !n.techs.bas_atk1 && b.type !== 'fleet' && b.type !== 'naval' && b.type !== 'fort') { /* 포탑 없음 (본관만) */ }
    const near = online.some((p) => p._e && Math.hypot(p._e.x - b.x, p._e.y - b.y) < 6000);
    if (!near || b.down) continue;
    keep.add(b.id);
    if (live.has(b.id)) { for (const v of live.get(b.id)) { v.fac = n.id; if (n.techs.bas_def2 && v.hp < v.maxHp) v.hp = Math.min(v.maxHp, v.hp + v.maxHp * 0.01 / 30); } continue; }
    const T0 = G.BASE_TYPES[b.type], gz = RT.baseZ(b), mul = RT.baseHpMul(n);
    const core = RT.mkVehicle('bcore', b.x, b.y, 0, n.id, 'aa', n); core.baseId = b.id; core.ai = 'static'; core.keep = true; core.z = gz; core.hp = core.maxHp = 40000 * mul;
    if (n.techs.bas_atk1 || b.type === 'fort') {
      const wk = RT.baseWeapon(n);
      for (let k = 0; k < T0.turrets; k++) {
        const a = (k / T0.turrets) * 6.283 + 0.4, x = b.x + Math.cos(a) * T0.R, y = b.y + Math.sin(a) * T0.R;
        const t = RT.mkVehicle('bturret', x, y, a, n.id, 'aa', n); t.weapons = [wk]; t.cd = [0]; t.mag = [9999]; t.rl = [0];
        t.baseId = b.id; t.ai = 'static'; t.keep = true; t.z = T0.water ? 4 : W().surface(x, y); t.hp = t.maxHp = 6000 * mul; t.secret = b.secret;
      }
    }
  }
  RT.vehicles.forEach((v) => { if (v.baseId !== undefined && !keep.has(v.baseId)) v.dead = true; });
};
RT.onBaseKill = function (t, ap) {
  if (t.vt !== 'bcore') return;
  for (const [n, b] of RT.allBases()) if (b.id === t.baseId) {
    b.down = true; b.downDay = G.S.day;
    RT.vehicles.forEach((v) => { if (v.baseId === b.id) v.dead = true; });
    if (ap) { P.addMerit(ap, 300, b.name + ' 파괴'); ap.money += 10000; }
    Sim.log('💥 ' + n.name + '의 ' + b.name + '이(가) 파괴되었습니다! (10일 후 재건)', 'war', [n.id].concat(ap && ap.nation >= 0 ? [ap.nation] : []));
  }
};
RT.baseDomes = function () {
  for (const [n, b] of RT.allBases()) {
    if (b.down) continue;
    const tier = n.techs.bas_pro3 ? 7 : n.techs.bas_pro2 ? 5 : n.techs.bas_pro1 ? 3 : 0;
    if (!tier) continue;
    n.domes = n.domes || {};
    const key = 'b' + b.id, max = tier === 3 ? 8000 : tier === 5 ? 30000 : 60000;
    if (n.domes[key] === undefined) n.domes[key] = max;
    if (RT.domeIsOff(n.id, key)) continue;
    n.domes[key] = Math.min(max, n.domes[key] + max * 0.002);
    if (n.domes[key] > 0) RT.domeList.push({ n, c: { px: b.x, py: b.y, elev: RT.baseZ(b), name: b.name }, pid: key, tier: tier === 7 ? 6 : tier, R: G.BASE_TYPES[b.type].R + 60, max, missileOnly: tier === 3 });
  }
};
// ------------------------------------------------------------ 실내 (기지·정부 청사·일반 건물·해저 기지)
RT.ROOM = {
  fort: { w: 70, d: 50, h: 9, name: '요새 병영' }, lab: { w: 60, d: 40, h: 10, name: '국립 연구소' }, bank: { w: 50, d: 36, h: 12, name: '금융 센터 금고' },
  factory: { w: 80, d: 50, h: 14, name: '군수 공장' }, naval: { w: 110, d: 60, h: 18, name: '해양 기지 잠수함 독' }, fleet: { w: 260, d: 160, h: 60, name: '함대 기지 격납고' },
  hq: { w: 56, d: 40, h: 12, name: '정부 청사' }, seabase: { w: 70, d: 50, h: 10, name: '해저 기지' }, bld: { w: 30, d: 22, h: 4, name: '건물 내부' },
};
RT.roomOf = (h) => h.room || null;
RT.enterRoom = function (p, a) {
  const h = p._e, n = P.nation(p);
  if (!h || h.dead || h.room) return;
  let R = null;
  const near = (x, y, r) => Math.hypot(h.x - x, h.y - y) < r;
  if (h.veh && h.veh.d.sub) { // 잠수함으로 해저 기지 / 해양 기지 독 진입
    for (const m of G.S.nations) { const B = m.seabase; if (B && !B.none && !B.down && Math.hypot(h.veh.x - B.x, h.veh.y - B.y) < 350) { if (RT.playerHostile(p, m.id) && m.id !== p.nation) return '적국 해저 기지입니다.'; R = { kind: 'seabase', key: 'sb' + m.id, x: B.x, y: B.y, z: W().ground(B.x, B.y) + 6, fac: m.id }; } }
    if (!R) return '해저 기지 근처(350m)에서 진입할 수 있습니다.';
    RT.exitVehicle(h.veh, true);
  } else if (h.veh) return '하차 후 들어가세요.';
  if (!R) for (const [m, b] of RT.allBases()) if (!b.down && near(b.x, b.y, G.BASE_TYPES[b.type].water ? 160 : 70)) {
    if (m.id !== p.nation && !(p.nation >= 0 && Sim.allied(m.id, p.nation))) return '다른 나라 기지입니다. (점령하거나 본관을 파괴하세요)';
    R = { kind: b.type, key: 'base' + b.id, baseId: b.id, x: b.x, y: b.y, z: (G.BASE_TYPES[b.type].water ? W().ground(b.x, b.y) + 3 : W().surface(b.x, b.y) - 40), fac: m.id };
  }
  if (!R) for (const c of W().cities) if (near(c.hq.x, c.hq.y, 45)) { R = { kind: 'hq', key: 'hq' + c.id, cid: c.id, x: c.hq.x, y: c.hq.y - 8, z: c.elev - 40, fac: G.S.provinces[c.id].owner }; break; }
  if (!R) { // 일반 건물
    const ang = h.yaw || 0;
    for (let d = 2; d < 14 && !R; d += 2) { const x = h.x + Math.cos(ang) * d, y = h.y + Math.sin(ang) * d, i = W().idx(x, y); if (W().tiles[i] === W().TT.BUILD) { const tx = (i % W().W + 0.5) * W().T, ty = (Math.floor(i / W().W) + 0.5) * W().T; R = { kind: 'bld', key: 'bld' + i, x: tx, y: ty, z: W().el[i] - 20, fac: G.S.provinces[W().prov[i]].owner, var: G.hash(i, 3, 7) % 5, tile: i }; } }
  }
  if (!R) return '들어갈 수 있는 건물·기지 입구가 근처에 없습니다.';
  const D = RT.ROOM[R.kind]; Object.assign(R, { w: D.w, d: D.d, h: D.h, name: D.name });
  if (R.kind !== 'seabase' && !(G.BASE_TYPES[R.kind] && G.BASE_TYPES[R.kind].water)) { let top = -1e9; for (const [dx, dy] of [[0, 0], [-1, -1], [1, -1], [-1, 1], [1, 1]]) top = Math.max(top, W().surface(R.x + dx * D.w / 2, R.y + dy * D.d / 2), W().buildingH(R.x + dx * D.w / 2, R.y + dy * D.d / 2) > -1e8 ? W().ground(R.x + dx * D.w / 2, R.y + dy * D.d / 2) : -1e9); R.z = Math.min(R.z, top - D.h - 25); }
  h.room = R; h.roomDoor = { x: h.x, y: h.y, z: h.z, veh: null }; h.air = false; h.vz = 0;
  h.x = R.x - D.w / 2 + 3; h.y = R.y; h.z = R.z;
  RT.roomNpcs(R);
  G.Net.notify(p.id, '🚪 ' + D.name + ' 입장 — 콘솔·시설 앞에서 F · 출구(문)에서 F로 나가기', 'info');
  return null;
};
RT.exitRoom = function (p) {
  const h = p._e; if (!h || !h.room) return;
  const R = h.room, door = h.roomDoor;
  h.room = null;
  if (R.kind === 'seabase') {
    const v = RT.mkVehicle('ssn', R.x + 200, R.y, 0, p.nation, 'aa', P.nation(p)); v.keep = true; v.depth = Math.max(W().ground(R.x + 200, R.y) + 20, -200); v.z = v.depth; RT.enterVehicle(h, v); return;
  }
  const pos = W().randomWalkable(door.x, door.y, 0, 30) || door;
  h.x = pos.x; h.y = pos.y; h.z = W().ground(pos.x, pos.y);
  if (G.BASE_TYPES[R.kind] && G.BASE_TYPES[R.kind].water) { const q = W().randomWalkable(R.x, R.y, 50, 1500); if (q) { h.x = q.x; h.y = q.y; h.z = W().ground(q.x, q.y); } }
};
RT.roomNpcs = function (R) {
  if (RT.humans.some((e) => e.room && e.room.key === R.key && !e.pid && !e.dead)) return;
  const n = R.fac >= 0 ? G.S.nations[R.fac] : null;
  const k = R.kind === 'bld' ? 3 : R.kind === 'fleet' ? 10 : 6;
  for (let i = 0; i < k; i++) {
    const x = R.x + G.rand(-R.w * 0.35, R.w * 0.35), y = R.y + G.rand(-R.d * 0.35, R.d * 0.35);
    const e = R.kind === 'bld' || R.kind === 'bank' || R.kind === 'lab' ? RT.mkHuman('civ', x, y, R.fac) : n ? RT.spawnSoldier(n, x, y, {}) : RT.mkHuman('civ', x, y, R.fac);
    e.room = R; e.z = R.z; e.speed = 0; e.roomNpc = true; e.color = G.randi(0, 7); e.yaw = Math.random() * 6.28;
  }
};
RT.roomBound = (R, x, y) => Math.abs(x - R.x) < R.w / 2 - 0.8 && Math.abs(y - R.y) < R.d / 2 - 0.8;
// 실내 시설 사용 (요새 무기고·의무실 · 해양기지 잠수함 출항 · 함대기지 모선 귀환/함선 출격 등)
RT.roomUse = function (p, a) {
  const h = p._e, R = h && h.room, n = P.nation(p);
  if (!R) return;
  const what = a.v;
  if (what === 'exit') return RT.exitRoom(p);
  if (what === 'heal') { h.hp = h.maxHp; h.mag = G.WEAPONS[h.weapon].mag; G.Net.notify(p.id, '🩺 치료·재보급 완료', 'good'); return; }
  if (what === 'weapons' && n) { G.PERSONAL_WEAPONS.forEach((w) => { if (!p.weapons.includes(w) && Sim.weaponAvail(n, w) && (n.leaderPid === p.id || p.rank >= G.WEAPON_RANK[w])) p.weapons.push(w); }); G.Net.notify(p.id, '🔫 무기고: 계급에 맞는 화기를 모두 수령했습니다', 'good'); return; }
  if (what === 'launch' || what === 'fleetship') {
    if (!n || R.fac !== n.id) return '자국 기지가 아닙니다.';
    const want = what === 'launch' ? ['deepsub', 'ssn', 'sub', 'aegis', 'destroyer', 'patrol'] : ['gravcruiser', 'gravdestroyer', 'gravfrigate', 'gravcorvette', 'skycarrier', 'titan'];
    const vt = (a.vt && want.includes(a.vt) ? [a.vt] : want).find((k) => G.VEHICLES[k].units.some((u) => (n.stock[u] || 0) >= 1));
    if (!vt) return '출격 가능한 재고가 없습니다.';
    const d = G.VEHICLES[vt]; if (n.leaderPid !== p.id && p.rank < d.rank) return G.RANKS[d.rank].name + ' 이상만 사용할 수 있습니다.';
    const u = d.units.find((k) => (n.stock[k] || 0) >= 1); n.stock[u] -= 1;
    let x = R.x, y = R.y;
    if (!d.grav) { const w = W().isWater(R.x, R.y) ? { x: R.x + 120, y: R.y } : W().randomWater(R.x, R.y, 100, 2000); if (!w) { n.stock[u] += 1; return '근처에 바다가 없습니다.'; } x = w.x; y = w.y; }
    h.room = null;
    const v = RT.mkVehicle(vt, x, y, 0, n.id, 'aa', n); v.unit = u; v.keep = true; v.depth = 0;
    if (d.grav) v.z = Math.max(W().surface(x, y), W().buildingH(x, y)) + (d.giant ? 250 : 40);
    h.x = v.x; h.y = v.y; RT.enterVehicle(h, v);
    return null;
  }
  if (what === 'warmech') {
    if (!n || R.fac !== n.id) return '자국 기지가 아닙니다.';
    const vt = a.vt === 'dsaurer' || a.vt === 'mthunder' ? a.vt : 'dstinger', d = G.VEHICLES[vt], u0 = d.units[0], tk = vt === 'dsaurer' ? 'wm_saurer' : vt === 'mthunder' ? 'wm_mad' : 'wm_stinger';
    if (!n.techs[tk]) return d.name + ' 연구가 필요합니다.';
    if ((n.stock[u0] || 0) < 1) return d.name + ' 재고가 없습니다 (군수·생산에서 생산).';
    if (n.leaderPid !== p.id && p.rank < d.rank) return G.RANKS[Math.min(d.rank, G.RANKS.length - 1)].name + ' 이상만 사용할 수 있습니다.';
    n.stock[u0] -= 1;
    const pos = W().randomWalkable(R.x, R.y, d.ancient ? 900 : 350, d.ancient ? 2500 : 900) || { x: R.x + 400, y: R.y };
    h.room = null;
    const v = RT.mkVehicle(vt, pos.x, pos.y, 0, n.id, 'aa', n); v.unit = u0; v.keep = true;
    RT.fxAdd({ k: 'stomp', x: v.x, y: v.y, z: v.z + 0.5, r: 400 });
    h.x = v.x; h.y = v.y; RT.enterVehicle(h, v);
    return null;
  }
  if (what === 'recall') {
    const ms = n && RT.msOf(n.id); if (!ms) return '출격한 모선이 없습니다.';
    RT.fxAdd({ k: 'hj', x: ms.x, y: ms.y, z: ms.z, r: 400, yaw: 2 });
    ms.x = R.x; ms.y = R.y; ms.z = Math.max(W().surface(R.x, R.y), W().buildingH(R.x, R.y)) + 1500 + (ms.alt || 0); ms.spd = 0; ms.hp = Math.min(ms.maxHp, ms.hp + ms.maxHp * 0.3);
    RT.fxAdd({ k: 'hj', x: ms.x, y: ms.y, z: ms.z, r: 400, yaw: 3 });
    G.Net.notify(p.id, '🛸 모선이 함대 기지 상공으로 귀환했습니다 (선체 30% 수리)', 'good');
    return null;
  }
  if (what === 'secret') {
    if (!n || n.leaderPid !== p.id) return '국가 원수만 설정할 수 있습니다.';
    if (!n.techs.bas_secret) return '비밀 기지 기술이 필요합니다.';
    const b = Sim.bases(n).find((q) => q.id === R.baseId); if (!b) return;
    b.secret = !b.secret; RT.vehicles.forEach((v) => { if (v.baseId === b.id) v.secret = b.secret; });
    G.Net.notify(p.id, b.secret ? '🕵 ' + b.name + ' — 비밀 기지로 지정 (타국 지도에서 숨김)' : '📢 ' + b.name + ' — 공개 기지로 전환', 'info');
    return null;
  }
  return null;
};
// 함정·모선 수리 (해양/함대 기지 주변)
RT.baseRepair = function () {
  for (const [n, b] of RT.allBases()) {
    if (b.down || (b.type !== 'naval' && b.type !== 'fleet')) continue;
    const R = b.type === 'fleet' ? 2500 : 500;
    for (const v of RT.vehicles) if (!v.dead && v.fac === n.id && v.d.kind === 'ship' && Math.hypot(v.x - b.x, v.y - b.y) < R && v.hp < v.maxHp) { v.hp = Math.min(v.maxHp, v.hp + v.maxHp * 0.01); v.mag = v.weapons.map((w) => G.WEAPONS[w].mag); }
  }
};

// ------------------------------------------------------------ 반중력 갑옷 기동 (관성 기반 · 곡선 대시 · 호버 추진)
RT.agMove = function (p, h, inp, k, mf, ms, cy, dt) {
  h.agv = true;
  const v = h.agVel || (h.agVel = { x: 0, y: 0 });
  const cp = inp.cp || 0;
  const g = W().ground(h.x, h.y), onGround = !h.air && h.z <= g + 0.3;
  // 입력 방향 (시점 기준)
  let ix = 0, iy = 0; if (mf || ms) { const l = Math.hypot(mf, ms); ix = (Math.cos(cy) * mf - Math.sin(cy) * ms) / l; iy = (Math.sin(cy) * mf + Math.cos(cy) * ms) / l; }
  const shUp = h.shUp ? RT.SHIELDS[h.sh.tier].slow : 1;
  // 대시: 시점 방향(상하 포함)으로 폭발적 가속 — 대시 중에는 시점을 따라 휘어짐 → 곡선 궤적
  if (k.x && !p._bx && !((h.agDashCd || 0) > RT.t)) {
    let dx = ix, dy = iy, dz = 0;
    if (!ix && !iy) { dx = Math.cos(cy) * Math.cos(cp); dy = Math.sin(cy) * Math.cos(cp); dz = Math.sin(cp); }
    else { dz = Math.sin(cp) * 0.6; const hl = Math.hypot(dx, dy); dx *= Math.cos(cp * 0.6) / hl; dy *= Math.cos(cp * 0.6) / hl; }
    const sp = 95;
    v.x = dx * sp; v.y = dy * sp; h.vz = dz * sp * 0.7 + (onGround ? 6 : 2);
    h.air = true; h.agDash = RT.t + 0.3; h.agDashCd = RT.t + 0.12;
    h.protect = Math.max(h.protect || 0, RT.t + 0.25);
    RT.fxAdd({ k: 'bl', x: h.x, y: h.y, z: h.z + 1, r: 2.5 });
  }
  if (k.z && !p._bz && inp.aim) { RT.warp(h, inp.aim[0], inp.aim[1], inp.aim[2], 500); v.x *= 0.5; v.y *= 0.5; }
  p._bx = !!k.x; p._bz = !!k.z;
  // 점프 / 공중 점프 (무제한에 가깝게 빠른 재점프)
  if (k.space && !p._sp) {
    if (onGround) { h.air = true; h.vz = 13; h.jumps = 1; }
    else if ((h.jumps || 0) < 6) { h.vz = Math.max(h.vz, 0) * 0.5 + 12; h.jumps = (h.jumps || 0) + 1; RT.fxAdd({ k: 'bl', x: h.x, y: h.y, z: h.z, r: 1.4 }); }
  }
  p._sp = !!k.space;
  h.glide = false;
  if (h.agDash > RT.t) {
    // 대시 중 조향: 속도 벡터를 현재 시점 방향으로 회전 (곡선 비행)
    const spH = Math.hypot(v.x, v.y), want = ix || iy ? Math.atan2(iy, ix) : cy, cur = Math.atan2(v.y, v.x), na = cur + G.clamp(G.angNorm(want - cur), -6 * dt, 6 * dt);
    v.x = Math.cos(na) * spH; v.y = Math.sin(na) * spH;
    h.vz += (Math.sin(cp) * 60 - h.vz) * Math.min(1, dt * 3);
  } else if (h.air) {
    // 공중: 관성 유지 + 강한 공중 제어 (최대 32m/s, Shift 55m/s)
    const top = (k.shift ? 55 : 32) * shUp, acc = 70;
    if (ix || iy) { const tx = ix * top, ty = iy * top; v.x += G.clamp(tx - v.x, -acc * dt, acc * dt); v.y += G.clamp(ty - v.y, -acc * dt, acc * dt); }
    else { const dmp = Math.pow(0.55, dt); v.x *= dmp; v.y *= dmp; }
    // Space 유지: 반중력 추진 — 떠오르거나 공중 정지
    if (k.space) h.vz += (6 - h.vz) * Math.min(1, dt * 4);
    else if (k.ctrl) h.vz -= 30 * dt;
  } else {
    // 지상: 빠른 가속·급정지
    const top = 10.5 * (k.shift ? 1.7 : 1) * shUp, acc = 90;
    const tx = ix * top, ty = iy * top;
    v.x += G.clamp(tx - v.x, -acc * dt, acc * dt); v.y += G.clamp(ty - v.y, -acc * dt, acc * dt);
    if (Math.hypot(v.x, v.y) > top * 1.05 && !(ix || iy)) { v.x *= Math.pow(0.02, dt); v.y *= Math.pow(0.02, dt); }
  }
  // 수평 이동 + 충돌 (벽에 닿으면 그 축 속도 소멸)
  const nx = G.clamp(h.x + v.x * dt, 2, W().PW - 2), ny = G.clamp(h.y + v.y * dt, 2, W().PH - 2);
  const blocked = (x, y) => (h.z > 3000 ? (RT.platformZ(x, y, h.z) < -1e8 && !h.air) || RT.amsSolid(x, y, h.z, 0.5) : h.air ? W().blocked3(x, y, h.z + 0.5) || (W().tileAt(x, y) === W().TT.WATER && h.z < 0.5) : W().collides(x, y, h.r));
  if (!blocked(nx, h.y)) h.x = nx; else v.x *= -0.15;
  if (!blocked(h.x, ny)) h.y = ny; else v.y *= -0.15;
  h.moving = Math.hypot(v.x, v.y) > 1 ? 1 : 0;
  h.agFast = Math.hypot(v.x, v.y, h.air ? h.vz : 0) > 16;
};
RT.anyPlayerNear = (x, y, r) => Object.values(G.S.players).some((p) => p._e && Math.hypot(p._e.x - x, p._e.y - y) < r);
// 전략 무기: 멀리서 실제로 날아와 떨어지는 탄체 생성
RT.strikeProj = function (kind, tx, ty, opts) {
  const tz = W().surface(tx, ty) + 1, a = Math.random() * 6.28;
  let x, y, z, sp;
  if (kind === 'ballistic') { x = tx + Math.cos(a) * 3500; y = ty + Math.sin(a) * 3500; z = tz + 4500; sp = 1100; }
  else if (kind === 'hyper') { x = tx + Math.cos(a) * 9000; y = ty + Math.sin(a) * 9000; z = tz + 3500; sp = 2000; }
  else if (kind === 'orbital') { x = tx + Math.cos(a) * 300; y = ty + Math.sin(a) * 300; z = tz + 7000; sp = 2200; }
  else if (kind === 'jugg') { x = tx + Math.cos(a) * 7000; y = ty + Math.sin(a) * 7000; z = tz + 1800; sp = 330; }
  else { x = tx + Math.cos(a) * 6000; y = ty + Math.sin(a) * 6000; z = tz + 70; sp = 260; }
  const dx = tx - x, dy = ty - y, dz = tz - z, l = Math.hypot(dx, dy, dz);
  const p = Object.assign({ kind: kind === 'jugg' ? 'jugg' : kind === 'orbital' ? 'shell' : 'missile', x, y, z, vx: (dx / l) * sp, vy: (dy / l) * sp, vz: (dz / l) * sp, dmg: 2500, splash: 40, anti: true, life: l / sp + 15, owner: null, fac: -1, pside: false, grav: 0, id: RT.idc++, tpoint: { x: tx, y: ty, z: tz }, turn: kind === 'cruise' ? 1.2 : 3, strategic: true, hyper: kind === 'hyper' }, opts || {});
  if (kind === 'cruise') { p.cruiseAlt = tz + 60; }
  RT.projs.push(p);
  RT.fxAdd({ k: 'wa', x: tx, y: ty, z: tz, r: Math.round(l / sp), yaw: kind === 'jugg' ? 1 : 0 });
  return p;
};
RT.onStrike = function (prov, k) {
  const c = W().cities[prov.id];
  if (RT.anyPlayerNear(c.px, c.py, 6000)) {
    const n = k === 'u_orbital' ? 4 : k === 'u_bm' ? 2 : 3;
    for (let i = 0; i < n; i++) RT.strikeProj(k === 'u_bm' ? 'ballistic' : k === 'u_hyper' ? 'hyper' : k === 'u_orbital' ? 'orbital' : 'cruise', c.px + G.rand(-220, 220), c.py + G.rand(-220, 220), { dmg: k === 'u_orbital' ? 4000 : 2500, splash: k === 'u_orbital' ? 45 : 35 });
    return;
  }
  if (true) { for (let i = 0; i < 3; i++) { const x = c.px + G.rand(-200, 200), y = c.py + G.rand(-200, 200); RT.damageBuildings(x, y, W().ground(x, y), 1500, 30); } return; }
  if (!Object.values(G.S.players).some((p) => p._e && Math.hypot(p._e.x - c.px, p._e.y - c.py) < 4000)) { for (let i = 0; i < 3; i++) { const x = c.px + G.rand(-200, 200), y = c.py + G.rand(-200, 200); RT.damageBuildings(x, y, W().ground(x, y), 1500, 30); } return; }
  for (let i = 0; i < (k === 'u_orbital' ? 5 : 2); i++) setTimeout(() => { const x = c.px + G.rand(-220, 220), y = c.py + G.rand(-220, 220); RT.explode(x, y, W().ground(x, y) + 1, 1500, k === 'u_orbital' ? 40 : 28, null, true); }, 1200 + i * 350);
};
RT.onNuke = function (prov, jg, arrived) {
  const c = W().cities[prov.id];
  if (jg && !arrived && RT.anyPlayerNear(c.px, c.py, 12000)) { RT.strikeProj('jugg', c.px, c.py, { dmg: 60000, splash: 260, strat: prov }); return; }
  if (!jg && !arrived && RT.anyPlayerNear(c.px, c.py, 12000)) { const pj = RT.strikeProj('ballistic', c.px, c.py, { dmg: 0, splash: 1, nukeOf: prov }); pj.kind = 'missile'; return; }
  const R0 = jg ? 1900 : 1100, gz0 = W().ground(c.px, c.py);
  RT.fxAdd({ k: 'n', x: c.px, y: c.py, z: gz0, r: jg ? 1600 : 1000, yaw: jg ? 1 : 0 });
  const Wd = W(), rt = Math.ceil((jg ? 1200 : 700) / Wd.T);
  for (let dy = -rt; dy <= rt; dy++) for (let dx = -rt; dx <= rt; dx++) { if (dx * dx + dy * dy > rt * rt) continue; const tx = c.x + dx, ty = c.y + dy; if (tx >= 0 && ty >= 0 && tx < Wd.W && ty < Wd.H && Math.random() < (jg ? 1 : 0.8)) RT.collapse(ty * Wd.W + tx, true); }
  RT.fxAdd({ k: 'bda', x: c.px, y: c.py, z: gz0, r: jg ? 1200 : 700 });
  for (const h of RT.humans) { if (h.aboard) continue; const dd = Math.hypot(h.x - c.px, h.y - c.py); if (dd < R0 && h.z - gz0 < R0) { RT.damage(h, 1500 * (1 - dd / (R0 * 1.15)), true, null); if (dd < R0 * 0.8) { h.air = true; h.vz = 25 * (1 - dd / R0); } } }
  for (const v of RT.vehicles) { if (v.d.mother || v.sat !== undefined) continue; const dd = Math.hypot(v.x - c.px, v.y - c.py); if (dd < R0 && v.z - gz0 < R0) RT.damage(v, 40000 * (1 - dd / (R0 * 1.15)), true, null); }
};

module.exports = RT;

};
__defs["server/rt2.js"] = function (module, exports, require) {
// 최종 시스템: 마더쉽 인베이드 · 워 메카(데스스팅거) · 다크 디멘션 · 타임머신
const RT = G.RT;
const W = () => G.World;
const Sim = G.Sim;
const P = G.P;
const THREE = require('./math.js');

// ============================================================ 외계 마더쉽 공간 (고도 24km, 세계 절반 크기)
RT.minvState = function () {
  const S = G.S;
  if (!S.minv) { if (!Sim.invasionWon()) return null; S.minv = { down: false, downDay: 0, wins: {}, runs: 0 }; }
  const M = S.minv;
  if (M.down && S.day - M.downDay >= 15) { M.down = false; Sim.log('👾 우주 저편에서 새로운 외계 마더쉽이 궤도에 진입했습니다. (마더쉽 인베이드 재개방)', 'major', Sim.alive().map((x) => x.id)); }
  return M;
};
RT.ams = () => { const M = G.S.minv; return M && !M.down ? M : null; };
RT.amsIn = function (x, y) { if (!RT.ams()) return null; const R = G.amsRect(); return x > R.x0 && x < R.x1 && y > R.y0 && y < R.y1 ? R : null; };
RT.amsInterior = (e) => e.z > 20000 && e.z < G.AMS.z + G.AMS.H - 50 && !!RT.amsIn(e.x, e.y);
RT.amsTop = (e) => e.z >= G.AMS.z + G.AMS.H - 50 && !!RT.amsIn(e.x, e.y);
// 바닥 높이: 내부(바닥) / 외피 위(상판)
RT.amsPlat = function (x, y, z) {
  if (!RT.amsIn(x, y)) return -1e9;
  const A = G.AMS;
  if (z === undefined || z < A.z + A.H - 50) return z !== undefined && z < A.z - 400 ? -1e9 : A.z;
  return A.z + A.H;
};
RT.floorAt = function (x, y, z) {
  if (z > 12000) { const p = RT.platformZ(x, y, z); if (p > -1e8 && z >= p - 60) return p; }
  return W().surface(x, y);
};
RT.amsSolid = function (x, y, z, r) {
  if (z < 20000 || z > G.AMS.z + G.AMS.H - 50 || !RT.amsIn(x, y)) return false;
  const pl = G.amsPillar(x, y);
  return !!pl && Math.hypot(x - pl.x, y - pl.y) < pl.r + (r || 0);
};
RT.amsWall = function (x, y, z) {
  if (!RT.amsIn(x, y)) return false;
  const A = G.AMS;
  if (z < A.z && z > A.z - 300) return true;
  if (z > A.z + A.H - 100 && z < A.z + A.H) return true;
  return RT.amsSolid(x, y, z, 0);
};
// 내부 천장 · 외벽 (매 틱)
RT.amsClamp = function () {
  if (!RT.ams()) return;
  const A = G.AMS, R = G.amsRect(), CE = A.z + A.H - 100;
  const clamp = (e, m) => {
    if (e.z < 20000 || e.z > A.z + A.H + 20000) return;
    const inside = e.x > R.x0 - 2000 && e.x < R.x1 + 2000 && e.y > R.y0 - 2000 && e.y < R.y1 + 2000;
    if (!inside) return;
    if (e.z < A.z + A.H - 50) {
      if (e.z > CE - m) { e.z = CE - m; if (e.vz > 0) e.vz = 0; }
      if (e.z > A.z - 400) { e.x = G.clamp(e.x, R.x0 + m + 5, R.x1 - m - 5); e.y = G.clamp(e.y, R.y0 + m + 5, R.y1 - m - 5); }
    }
  };
  for (const h of RT.humans) if (!h.dead && !h.veh && !h.aboard && h.z > 20000) clamp(h, 2);
  for (const v of RT.vehicles) if (!v.dead && v.z > 20000 && !v.aboardMs && !v.d.mother) clamp(v, v.d.kind === 'jet' ? 30 : Math.min(300, v.d.H));
};

// ============================================================ 마더쉽 인베이드: 진입 · 적 · 코어 · 포탈 · 심장부
RT.minvOff = 0;
RT.minvCanEnter = (p) => !!(p.admin || Sim.invasionWon());
RT.minvEnter = function (p) {
  const h = p._e; if (!h || h.dead) return;
  const M = RT.minvState();
  if (!M) return '플래닛 인베이전을 먼저 격퇴해야 외계 마더쉽의 위치를 알 수 있습니다.';
  if (M.down) return '외계 마더쉽이 파괴되었습니다. 새 마더쉽이 궤도에 오기까지 ' + Math.max(1, 15 - (G.S.day - M.downDay)) + '일';
  if (RT.amsInterior(h) || RT.amsTop(h)) return '이미 외계 마더쉽에 있습니다.';
  const v = h.veh;
  if (v && !(v.d.kind === 'jet' || v.d.kind === 'mech' || (v.d.kind === 'ship' && v.d.grav && !v.d.mother && !v.d.giant))) return '외계 마더쉽에는 맨몸·전투기·메카·소형 반중력 함선만 진입할 수 있습니다.';
  if (v && v.d.mother) return '모선은 진입할 수 없습니다 (코어 정지 후 [모선 호출]로 외피 위로 부를 수 있음).';
  const K = G.amsKeys(), A = G.AMS;
  p._minvRet = { x: (v || h).x, y: (v || h).y, z: (v || h).z };
  RT.fxAdd({ k: 'hj', x: (v || h).x, y: (v || h).y, z: (v || h).z, r: v ? Math.max(40, v.d.L) : 20, yaw: 3 });
  if (v) {
    v.x = K.gate.x; v.y = K.gate.y; v.yaw = 0;
    if (v.d.kind === 'jet') { v.z = A.z + 300; v.spd = Math.max(v.spd, v.d.speed * 0.5); v.pitch = 0; v.roll = 0; RT.setEuler(v); }
    else if (v.d.kind === 'ship') { v.z = A.z + 60; v.alt = 120; v.spd = 0; }
    else { v.z = A.z + (v.d.hover ? 10 : 0); v.alt = v.d.hover ? 20 : 0; v.vx = v.vy = v.vz = 0; }
    h.x = v.x; h.y = v.y; h.z = v.z;
  } else { h.x = K.gate.x; h.y = K.gate.y; h.z = A.z; h.air = false; h.vz = 0; h.chute = false; }
  h.protect = Math.max(h.protect || 0, RT.t + 5);
  RT.fxAdd({ k: 'hj', x: K.gate.x, y: K.gate.y, z: A.z + 30, r: 120, yaw: 3 });
  M.runs = (M.runs || 0) + 1;
  G.Net.notify(p.id, '👾 외계 마더쉽 격납고에 침투했습니다! 동쪽 끝(약 ' + Math.round((K.core.x - K.gate.x) / 1000) + 'km) 깊숙한 곳의 모선 코어에 저거넛 캐논을 쏘세요.', 'major');
  return null;
};
RT.minvExit = function (p, silent) {
  const h = p._e; if (!h) return;
  const r = p._minvRet || (() => { const n = P.nation(p), c = W().cities[n ? n.capital : 0] || W().cities[0]; return { x: c.px, y: c.py, z: W().ground(c.px, c.py) }; })();
  const v = h.veh;
  const tgt = v || h;
  tgt.x = r.x; tgt.y = r.y;
  if (v) {
    if (v.d.kind === 'jet') { v.z = Math.max(W().surface(r.x, r.y) + 400, Math.min(r.z, 9000)); RT.setEuler(v); }
    else if (v.d.kind === 'ship') v.z = Math.max(W().surface(r.x, r.y), W().buildingH(r.x, r.y)) + 40;
    else { v.z = Math.max(W().surface(r.x, r.y), v.d.hover ? W().buildingH(r.x, r.y) + 3 : -1e9); v.vx = v.vy = v.vz = 0; v.alt = 0; }
    h.x = v.x; h.y = v.y; h.z = v.z;
  } else { const q = W().collides(r.x, r.y, 0.5) ? W().randomWalkable(r.x, r.y, 1, 300) || r : r; h.x = q.x; h.y = q.y; h.z = W().ground(h.x, h.y); h.air = false; h.vz = 0; }
  h.protect = Math.max(h.protect || 0, RT.t + 4);
  RT.fxAdd({ k: 'hj', x: tgt.x, y: tgt.y, z: tgt.z, r: 40, yaw: 3 });
  p._minvRet = null;
  if (!silent) G.Net.notify(p.id, '🌍 지구로 귀환했습니다.', 'info');
};
// 내부 진행도 (0: 격납고 → 1: 코어)
RT.minvProg = function (x) { const K = G.amsKeys(); return G.clamp((x - K.gate.x) / (K.core.x - K.gate.x), 0, 1); };
RT.minvFree = function (x, y, z, r) { return RT.amsIn(x, y) && !RT.amsSolid(x, y, z, r || 5); };
RT.minvTick = function (online) {
  const M = RT.minvState();
  const ents = RT.vehicles.filter((v) => v.minv);
  if (!M || M.down) { if (ents.length) { ents.forEach((v) => (v.dead = true)); RT.humans.forEach((h) => { if (h.minv) h.dead = true; }); } return; }
  const A = G.AMS, K = G.amsKeys();
  const inside = online.filter((p) => p._e && !p._e.dead && p._e.z > 20000 && RT.amsIn(p._e.x, p._e.y));
  // 오프라인 타이머 종료 → 재가동
  if (RT.minvOff && RT.t > RT.minvOff) {
    RT.minvOff = 0;
    for (const v of RT.vehicles) if (v.minv && !v.dead) { v.stunT = 0; if (v._ai) { v.ai = v._ai; v._ai = null; } }
    for (const h of RT.humans) if (h.minv) h.stunT = 0;
    inside.forEach((p) => G.Net.notify(p.id, '⚠ 외계 마더쉽이 재가동했습니다! 코어에 다시 저거넛 캐논을 쏘면 다시 정지합니다.', 'war'));
  }
  if (!inside.length) return;
  const off = RT.minvOff > RT.t;
  // 코어 · 심장부 · 방어막 노드 (상시)
  if (!ents.some((v) => v.minv === 'core')) { const c = RT.mkVehicle('mscore', K.core.x, K.core.y, 0, -7, 'aa', null); c.z = A.z; c.minv = 'core'; c.minvG = true; c.ai = 'static'; c.keep = true; }
  if (!ents.some((v) => v.minv === 'heart')) {
    const hz = A.z + A.H, ht = RT.mkVehicle('amheart', K.core.x, K.core.y, 0, -7, 'aa', null); ht.z = hz; ht.minv = 'heart'; ht.minvG = true; ht.ai = 'static'; ht.keep = true;
    if (M.heartHp) ht.hp = M.heartHp;
    for (let k = 0; k < 4; k++) { const a = k * 1.5708 + 0.4, nd = RT.mkVehicle('amnode', K.core.x + Math.cos(a) * 1800, K.core.y + Math.sin(a) * 1800, 0, -7, 'aa', null); nd.z = hz; nd.minv = 'node'; nd.minvG = true; nd.ai = 'static'; nd.keep = true; }
    for (let k = 0; k < 8; k++) { const a = (k / 8) * 6.283, tu = RT.mkVehicle('aturret', K.core.x + Math.cos(a) * 1100, K.core.y + Math.sin(a) * 1100, a, -7, 'aa', null); tu.z = hz; tu.minv = 'tturret'; tu.ai = 'static'; tu.keep = true; tu.hp = tu.maxHp = 30000; }
  }
  const heart = ents.find((v) => v.minv === 'heart'); if (heart) M.heartHp = Math.round(heart.hp);
  if (off) return; // 정지 중엔 증원 없음
  const cnt = (f, x, y, r) => { let c = 0; for (const e of RT.humans) if (e.minv && !e.dead && f(e) && Math.abs(e.x - x) < r && Math.abs(e.y - y) < r) c++; for (const e of RT.vehicles) if (e.minv && !e.dead && f(e) && Math.abs(e.x - x) < r && Math.abs(e.y - y) < r) c++; return c; };
  for (const p of inside) {
    const pe = p._e, top = pe.z >= A.z + A.H - 50, k = RT.minvProg(pe.x), fz = top ? A.z + A.H : A.z;
    const spot = (r0, r1, m) => { for (let i = 0; i < 12; i++) { const a = Math.random() * 6.283, d = r0 + Math.random() * (r1 - r0), x = pe.x + Math.cos(a) * d, y = pe.y + Math.sin(a) * d; if (RT.minvFree(x, y, fz + 10, m) && Math.hypot(x - K.gate.x, y - K.gate.y) > 250 && Math.hypot(x - K.core.x, y - K.core.y) > 450) return { x, y }; } return null; };
    const obj = { x: pe.x, y: pe.y, z: pe.z };
    // 외계 병사
    if (cnt((e) => e.kind === 'h', pe.x, pe.y, 700) < 8 + k * 10 && Math.random() < 0.5) {
      const q = spot(260, 520, 3);
      if (q) { const s = RT.mkHuman('soldier', q.x, q.y, -7, Math.random() < 0.3 + k * 0.3 ? 'plasma' : 'energy'); s.z = fz; s.hp = s.maxHp = 220 + k * 200; s.speed = 4.5; s.alien = true; s.minv = 'soldier'; s.front = true; s.objective = { x: pe.x, y: pe.y }; s.hunter = pe; }
    }
    // 장치: 방어 포탑 · 에너지 파일론
    if (cnt((e) => e.vt === 'aturret' && e.minv === 'turret', pe.x, pe.y, 1600) < 2 + k * 4 && Math.random() < 0.25) { const q = spot(500, 1400, 20); if (q) { const t = RT.mkVehicle('aturret', q.x, q.y, 0, -7, 'aa', null); t.z = fz; t.minv = 'turret'; t.ai = 'static'; t.keep = true; } }
    if (cnt((e) => e.vt === 'apylon', pe.x, pe.y, 1600) < 1 + k * 3 && Math.random() < 0.2) { const q = spot(400, 1200, 20); if (q) { const t = RT.mkVehicle('apylon', q.x, q.y, 0, -7, 'aa', null); t.z = fz; t.minv = 'pylon'; t.ai = 'static'; t.keep = true; } }
    // 함대: 전투정 · 반중력 전함 · 전쟁 보행기
    if (cnt((e) => e.vt === 'ufo', pe.x, pe.y, 3500) < 3 + k * 5 && Math.random() < 0.18) { const q = spot(1800, 3000, 40); if (q) { const u = RT.mkVehicle('ufo', q.x, q.y, Math.atan2(pe.y - q.y, pe.x - q.x), -7, 'aa', null); u.ai = 'mil'; u.minv = 'ufo'; u.z = fz + (top ? 400 : 300 + Math.random() * 700); u.spd = 220; u.objective = obj; u.keep = true; RT.setEuler(u); } }
    if (cnt((e) => e.vt === 'aship', pe.x, pe.y, 5000) < 1 + k * 3 && Math.random() < 0.06) { const q = spot(2500, 4200, 120); if (q) { const s = RT.mkVehicle('aship', q.x, q.y, Math.atan2(pe.y - q.y, pe.x - q.x), -7, 'aa', null); s.ai = 'mil'; s.minv = 'aship'; s.alt = 150 + Math.random() * 400; s.z = fz + 40 + s.alt; s.objective = obj; s.side = Math.random() < 0.5 ? 1 : -1; s.keep = true; RT.fxAdd({ k: 'hj', x: q.x, y: q.y, z: s.z, r: 80, yaw: 3 }); } }
    if (!top && cnt((e) => e.vt === 'awalker', pe.x, pe.y, 2500) < 1 + k * 3 && Math.random() < 0.1) { const q = spot(900, 2000, 40); if (q) { const w = RT.mkVehicle('awalker', q.x, q.y, Math.atan2(pe.y - q.y, pe.x - q.x), -7, 'aa', null); w.ai = 'mil'; w.minv = 'walker'; w.z = fz; w.objective = obj; w.side = 1; w.keep = true; } }
    RT.vehicles.forEach((v) => { if (v.minv && v.ai === 'mil' && Math.hypot(v.x - pe.x, v.y - pe.y) < 6000) v.objective = obj; });
  }
};
// 장치: 에너지 파일론 — 주기적 방전 (근처 적에게 아크 피해)
RT.minvDevices = function () {
  if (!RT.ams() || RT.minvOff > RT.t) return;
  for (const v of RT.vehicles) {
    if (v.vt !== 'apylon' || v.dead) continue;
    if ((v.arcT || 0) > RT.t) continue; v.arcT = RT.t + 2.5;
    for (const e of RT.humans.concat(RT.vehicles)) {
      if (e.dead || e === v || (e.kind === 'h' && e.veh) || e.fac === -7 || Math.abs(e.x - v.x) > 160 || Math.abs(e.y - v.y) > 160 || Math.abs(e.z - v.z) > 120) continue;
      if (Math.hypot(e.x - v.x, e.y - v.y) > 160) continue;
      RT.damage(e, e.kind === 'h' ? 45 : 1800, true, v);
      RT.fxAdd({ k: 'arc', x: v.x, y: v.y, z: v.z + 40, r: Math.round(e.x), yaw: Math.round(e.y), vt: Math.round(e.z + (e.kind === 'h' ? 1 : e.d.H * 0.5)) });
    }
  }
};
// 피해 관문: 코어는 저거넛 에너지에만 반응, 심장부·노드는 정지 중에만 큰 피해
RT.minvGate = function (t, dmg, att) {
  const C0 = RT._dmgCtx, off = RT.minvOff > RT.t;
  if (t.minv === 'core') {
    if (C0 && C0.jugg) { if (!(t._casT > RT.t)) { t._casT = RT.t + 3; RT.minvCascade(t, att); } return 0; }
    if (!(t._shT > RT.t)) { t._shT = RT.t + 0.4; RT.fxAdd({ k: 'shb', x: t.x, y: t.y, z: t.z + 160, r: 60, yaw: 9 }); const ap = att && RT.playerOf(att); if (ap && !(ap._coreWarn > RT.t)) { ap._coreWarn = RT.t + 6; G.Net.notify(ap.id, '🔮 모선 코어는 일반 공격에 반응하지 않습니다 — 저거넛 캐논을 쏘세요!', 'bad'); } }
    return 0;
  }
  if (!off) { if (!(t._shT > RT.t)) { t._shT = RT.t + 0.4; RT.fxAdd({ k: 'shb', x: t.x, y: t.y, z: t.z + t.d.H * 0.5, r: t.d.L * 0.3, yaw: 9 }); } return dmg * 0.01; }
  const fromMs = C0 && C0.msFac !== null && C0.msFac !== undefined;
  return dmg * (fromMs ? 3 : 1);
};
// 저거넛 에너지가 코어를 타고 퍼짐 → 마더쉽 일시 먹통 + 포탈 개방
RT.minvCascade = function (core, att) {
  const ap = att && RT.playerOf(att);
  RT.minvOff = RT.t + 240;
  const A = G.AMS, K = G.amsKeys();
  RT.fxAdd({ k: 'mcas', x: core.x, y: core.y, z: A.z + 160, r: 16000 });
  RT.fxAdd({ k: 'jx', x: core.x, y: core.y, z: A.z + 160, r: 600 });
  for (const v of RT.vehicles) if (v.minv && !v.dead && v.minv !== 'core') { v.stunT = RT.t + 240; if (v.ai && v.ai !== 'static') { v._ai = v.ai; v.ai = null; v.in = {}; } else if (v.ai === 'static') { v._ai = 'static'; v.ai = null; } }
  for (const h of RT.humans) if (h.minv && !h.dead) { h.stunT = RT.t + 240; h.tgt = null; }
  for (const p of Object.values(G.S.players)) if (p.online && p._e && p._e.z > 20000) G.Net.notify(p.id, '⚡ 저거넛 에너지가 코어를 타고 퍼집니다! 외계 마더쉽 먹통 (4분) — 코어 주위 포탈로 탈출해 [모선 호출]로 우리 모선을 불러 심장부를 파괴하세요!', 'major');
  Sim.log('⚡ ' + (ap ? ap.name : '누군가') + '이(가) 외계 마더쉽 코어에 저거넛 캐논을 명중시켰습니다! 마더쉽이 먹통이 되었습니다.', 'major', Sim.alive().map((x) => x.id));
  void K;
};
// 포탈: 코어 주위 4개 → 외피 상판으로
RT.minvPortalTick = function () {
  if (!(RT.minvOff > RT.t)) return;
  const A = G.AMS, K = G.amsKeys(), P4 = G.amsPortals();
  for (const p of Object.values(G.S.players)) {
    const h = p._e; if (!h || h.dead || h.aboard || !(h.z > 20000 && h.z < A.z + A.H - 50)) continue;
    const e = h.veh || h;
    for (const q of P4) {
      if (Math.hypot(e.x - q.x, e.y - q.y) > (h.veh ? 60 + h.veh.d.L * 0.3 : 30) || e.z > A.z + 260) continue;
      RT.fxAdd({ k: 'hj', x: e.x, y: e.y, z: e.z, r: 40, yaw: 5 });
      const a = Math.atan2(q.y - K.core.y, q.x - K.core.x), ox = K.core.x + Math.cos(a) * 2600, oy = K.core.y + Math.sin(a) * 2600, tz = A.z + A.H;
      e.x = ox; e.y = oy;
      if (h.veh) { const v = h.veh; v.z = tz + (v.d.kind === 'jet' ? 300 : v.d.kind === 'ship' ? 60 : 2); if (v.d.kind === 'jet') RT.setEuler(v); h.x = v.x; h.y = v.y; h.z = v.z; }
      else { h.z = tz; h.air = false; h.vz = 0; }
      h.protect = Math.max(h.protect || 0, RT.t + 3);
      RT.fxAdd({ k: 'hj', x: e.x, y: e.y, z: e.z + 20, r: 60, yaw: 5 });
      G.Net.notify(p.id, '🌀 포탈을 지나 외계 마더쉽 외피 위로 나왔습니다! [모선 호출]로 우리 모선을 불러 심장부를 공격하세요.', 'major');
      break;
    }
  }
};
// 우리 모선 호출 (외피 상공으로 초공간 도약)
RT.minvCall = function (p) {
  const h = p._e, n = P.nation(p);
  if (!h || h.dead) return;
  if (!RT.ams() || !(h.z > 20000 && RT.amsIn(h.x, h.y))) return '외계 마더쉽 안이나 외피 위에서만 호출할 수 있습니다.';
  if (!(RT.minvOff > RT.t)) return '먼저 모선 코어에 저거넛 캐논을 쏴서 마더쉽을 먹통으로 만드세요.';
  const ms = n && RT.msOf(n.id);
  if (!ms) return '출격한 모선이 없습니다 (미래 과학: 모선).';
  const K = G.amsKeys(), A = G.AMS;
  if (!ms.spaceZ) ms._minvRet = { x: ms.x, y: ms.y, alt: ms.alt || 0 };
  RT.fxAdd({ k: 'hj', x: ms.x, y: ms.y, z: ms.z, r: 600, yaw: 2 });
  ms.x = K.core.x - 5200; ms.y = K.core.y; ms.yaw = 0; ms.spd = 0; ms.alt = 0; ms.spaceZ = A.z + A.H + 2200; ms.z = ms.spaceZ;
  RT.fxAdd({ k: 'hj', x: ms.x, y: ms.y, z: ms.z, r: 900, yaw: 2 });
  if (h.aboard !== ms && h.veh !== ms) RT.msBoard(p, ms, h);
  Sim.log('🛸 ' + n.name + '의 모선이 초공간 도약으로 외계 마더쉽 상공에 나타났습니다!', 'major', Sim.alive().map((x) => x.id));
  G.Net.notify(p.id, '🛸 모선 도착! 함교 조종석/무장석에서 마더쉽 심장부(외피 동쪽 중앙)에 저거넛 캐논·핵·모선 에너지포를 퍼부으세요 (정지 중 모선 무장 피해 ×3)', 'major');
  return null;
};
RT.onMinvKill = function (t, ap) {
  const M = G.S.minv; if (!M) return;
  if (t.minv === 'node') { RT.minvOff = Math.max(RT.minvOff, RT.t) + 30; if (ap) { P.addMerit(ap, 300, '마더쉽 방어막 노드 파괴'); ap.money += 15000; } RT.fxAdd({ k: 'jx', x: t.x, y: t.y, z: t.z + 40, r: 260 }); for (const p of Object.values(G.S.players)) if (p.online && p._e && p._e.z > 20000) G.Net.notify(p.id, '💥 방어막 노드 파괴 — 마더쉽 정지 시간 +30초', 'good'); return; }
  if (t.minv === 'heart') return RT.minvVictory(ap);
  if (ap && t.kind === 'v') { P.addMerit(ap, t.vt === 'aship' ? 250 : t.vt === 'awalker' ? 200 : 60, '외계 마더쉽 ' + t.d.name + ' 격파'); ap.money += t.vt === 'aship' ? 9000 : 2500; }
};
RT.minvVictory = function (ap) {
  const M = G.S.minv, A = G.AMS, K = G.amsKeys();
  const n = ap && P.nation(ap);
  RT.fxAdd({ k: 'n', x: K.core.x, y: K.core.y, z: A.z + A.H, r: 6000, yaw: 1 });
  RT.fxAdd({ k: 'amx', x: K.core.x, y: K.core.y, z: A.z + A.H * 0.5, r: 18000 });
  // 참가한 모든 국가에 클리어 인정 (외피/내부에 있던 플레이어 + 모선 소유국)
  const winners = new Set();
  if (n) winners.add(n.id);
  for (const p of Object.values(G.S.players)) if (p._e && p._e.z > 20000 && RT.amsIn(p._e.x, p._e.y) && p.nation >= 0) winners.add(p.nation);
  for (const v of RT.vehicles) if (v.spaceZ && v.fac >= 0) winners.add(v.fac);
  M.down = true; M.downDay = G.S.day; M.heartHp = 0; RT.minvOff = 0;
  for (const nid of winners) { const N = G.S.nations[nid]; if (!N || N.dead) continue; const first = !N.minvWon; N.minvWon = true; M.wins[nid] = G.S.day; N._eff = null; if (first) { N.rpBank = (N.rpBank || 0) + 80000; N.treasury += 300000; N.stabMod += 15; } }
  if (ap) { P.addMerit(ap, 6000, '외계 마더쉽 격침'); ap.money += 250000; }
  Sim.log('🌌 ' + (ap ? ap.name : '연합군') + '이(가) 외계 마더쉽을 격침했습니다! ' + [...winners].map((i) => G.S.nations[i] && G.S.nations[i].name).filter(Boolean).join(', ') + ' — 모선 강화·다크 디멘션·워 메카 연구가 해금됩니다.', 'major', Sim.alive().map((x) => x.id));
  // 정리: 외계 개체 제거, 플레이어·모선 귀환
  setTimeout(() => {
    RT.vehicles.forEach((v) => { if (v.minv) v.dead = true; });
    RT.humans.forEach((h) => { if (h.minv) h.dead = true; });
    for (const p of Object.values(G.S.players)) { const h = p._e; if (h && !h.dead && h.z > 20000 && !h.aboard && h.veh && h.veh.d.mother) continue; if (h && !h.dead && h.z > 20000 && !h.aboard) RT.minvExit(p, true); }
    for (const v of RT.vehicles) if (v.spaceZ) { const r = v._minvRet; v.spaceZ = 0; if (r) { v.x = r.x; v.y = r.y; v.alt = r.alt; } v.z = Math.max(W().surface(v.x, v.y), W().buildingH(v.x, v.y)) + 1500 + (v.alt || 0); RT.fxAdd({ k: 'hj', x: v.x, y: v.y, z: v.z, r: 600, yaw: 2 }); }
    for (const p of Object.values(G.S.players)) if (p.online) G.Net.notify(p.id, '🌍 외계 마더쉽 격침! 모든 인원이 지구로 귀환합니다.', 'major');
  }, 3500);
};

// ============================================================ 모선 강화 (마더쉽 인베이드 보상)
RT.msUpgrade = function (v) {
  const n = v.fac >= 0 ? G.S.nations[v.fac] : null;
  if (!n || !n.techs.fut_msup || v._msup) return;
  v._msup = true; const r = Math.min(1, v.hp / v.maxHp); v.maxHp = v.d.hp * 2; v.hp = Math.max(v.hp, v.maxHp * r);
};

// ============================================================ 워 메카: 데스스팅거
RT.WAR_CD = { jaw: 3, claw: 2.2, tailsweep: 6 };
RT.stingLevel = (sec) => (sec >= 6 ? 3 : sec >= 2.5 ? 2 : 1);
RT.ENERGY = { energy: 1, plasma: 1, laser: 1, sbeam: 1, grav: 1, jugg: 1, sting: 1 };
// 플레이어 조작: 좌클릭 꾹 = 독침 충전(놓으면 발사) · 우클릭 = 턱 · 휠클릭 = 집게 / Q 턱 · F 집게 · C 꼬리 휩쓸기
RT.driveWar = function (p, v, inp, aim) {
  v.aimPt = aim; v._aimPt = aim;
  if (inp.f1) { if (!v.stCh) { v.stCh = RT.t; v.stLv = 1; RT.fxAdd({ k: 'ch', x: v.x, y: v.y, z: v.z + v.d.H, r: 6, yaw: v.id }); } const lv = RT.stingLevel(RT.t - v.stCh); if (lv !== v.stLv) { v.stLv = lv; G.Net.notify(p.id, lv === 2 ? '☢ 독침 2단계 — 핵 위력' : '🔴 독침 3단계 — 저거넛 이상의 위력!', 'major'); } }
  else if (v.stCh) { const lv = RT.stingLevel(RT.t - v.stCh); v.stCh = 0; v.stLv = 0; RT.stingFire(v, lv, aim); }
  const fp = p._mfPrev || [];
  if (inp.f2 && !fp[1]) RT.warMelee(v, 'jaw', aim, p.id);
  if (inp.f3 && !fp[2]) RT.warMelee(v, 'claw', aim, p.id);
  p._mfPrev = [!!inp.f1, !!inp.f2, !!inp.f3];
};
RT.warFire = function (v, i, dx, dy, dz) {
  const wk = v.weapons[i], aim = v._aimPt || [v.x + dx * 500, v.y + dy * 500, v.z + dz * 500];
  if (wk === 'w_sting') { if ((v.stCd || 0) > RT.t) return false; RT.stingFire(v, v.aiLv || 1, aim); return true; }
  return RT.warMelee(v, wk === 'w_jaw' ? 'jaw' : 'claw', aim, null);
};
RT.aiWar = function (v, t, c, dist) {
  if (dist < 260) { if (Math.random() < 0.5) RT.warMelee(v, 'claw', [c.x, c.y, c.z], null); else RT.warMelee(v, 'jaw', [c.x, c.y, c.z], null); }
  else if (dist < 9000 && !(v.stCd > RT.t)) { const lv = !v.noBig && dist > 1500 && Math.random() < 0.25 ? 2 : 1; RT.stingFire(v, lv, [c.x, c.y, c.z]); }
};
RT.stingFire = function (v, lv, aim) {
  if ((v.stCd || 0) > RT.t) { const by = v.driver && v.driver.pid; if (by) G.Net.notify(by, '독침 재충전 ' + Math.ceil(v.stCd - RT.t) + '초', 'bad'); return; }
  v.stCd = RT.t + (lv === 3 ? 10 : lv === 2 ? 5 : 1.2);
  // 독침(꼬리 끝 칼날) 자체를 사출: 꼬리 끝 위치에서 조준점으로
  const tip = G.stingerTail(v, v.d)[7], ox = tip.x, oy = tip.y, oz = tip.z;
  let tx = aim[0], ty = aim[1], tz = aim[2];
  const dd = Math.hypot(tx - ox, ty - oy, tz - oz), fx0 = Math.cos(v.yaw), fy0 = Math.sin(v.yaw);
  if (dd < 300 || ((tx - v.x) * fx0 + (ty - v.y) * fy0) < 0 && dd < 600) { tx = ox + fx0 * 400; ty = oy + fy0 * 400; tz = RT.floorAt(tx, ty, v.z + 5); }
  RT.shoot(v.driver || v, 'w_sting', ox, oy, oz, tx - ox, ty - oy, tz - oz);
  const pr = RT.projs[RT.projs.length - 1];
  pr.owner = v; pr.fac = v.fac; pr.pside = v.pside; pr.sting = lv; pr.grav = 0; pr.dmg = lv === 3 ? 900000 : lv === 2 ? 150000 : 30000; pr.splash = lv === 3 ? 900 : lv === 2 ? 560 : 260;
  if (lv >= 2) { const sp = lv === 3 ? 1100 : 900, l = Math.hypot(pr.vx, pr.vy, pr.vz) || 1; pr.vx *= sp / l; pr.vy *= sp / l; pr.vz *= sp / l; pr.life = 14; }
  v.stingT = RT.t + 0.6; v.stingLv = lv; v.stingOutT = RT.t + 16; pr.stingOf = v;
  RT.fxAdd({ k: 'stf', x: ox, y: oy, z: oz, r: lv, yaw: v.id });
};
// 독침 명중
RT.stingImpact = function (p) {
  if (p.stingOf) p.stingOf.stingOutT = RT.t + 1.2; // 독침 재생
  const lv = p.sting, x = p.x, y = p.y, z = p.z, att = p.owner;
  const R = lv === 3 ? 2600 : lv === 2 ? 1500 : 650;
  RT.stingEmp(x, y, z, R, att, lv);
  if (lv === 1) { RT.fxAdd({ k: 'emp', x, y, z, r: R }); RT.explode(x, y, z, p.dmg * 0.6, p.splash * 0.25, att, true); return; }
  if (lv === 2) { RT.fxAdd({ k: 'n', x, y, z, r: 1100, yaw: 0 }); RT.fxAdd({ k: 'emp', x, y, z, r: R }); RT.juggBlast(x, y, z, 560, 150000, att, false); if (z < 12000) RT.stingProv(x, y, att, 0.6, 0.6, 40); return; }
  RT.fxAdd({ k: 'n', x, y, z, r: 2200, yaw: 1 }); RT.fxAdd({ k: 'emp', x, y, z, r: R });
  RT.juggBlast(x, y, z, 900, 450000, att, 'jx');
  if (z < 12000) RT.stingProv(x, y, att, 0.35, 1.2, 70);
};
RT.stingProv = function (x, y, att, popK, infK, ctl) {
  const pr = G.S.provinces[W().provAt(x, y)], an = att && att.fac >= 0 ? G.S.nations[att.fac] : null;
  if (!pr || (an && pr.owner >= 0 && RT.friendFac(an.id, pr.owner))) return;
  pr.pop = Math.max(10, pr.pop * popK); pr.infra = Math.max(0.5, pr.infra - infK);
  if (pr.owner >= 0 && (!an || pr.owner !== an.id)) { pr.control -= ctl; if (pr.control <= 0 && an && Sim.atWar(an.id, pr.owner)) Sim.transfer(pr, an.id, 'war'); }
  Sim.log('🦂 ' + (an ? an.name + '의 ' : '') + '데스스팅거 독침이 ' + pr.name + '에 떨어졌습니다!', 'major', Sim.alive().map((q) => q.id));
};
// 통신 교란 · 마비 · 에너지 쉴드 해제
RT.stingEmp = function (x, y, z, R, att, lv) {
  const dur = lv === 3 ? 20 : lv === 2 ? 14 : 9, jam = lv === 3 ? 60 : lv === 2 ? 45 : 30;
  const hit = (e) => e !== att && !(att && att.driver === e) && (!att || RT.hostile(att.driver || att, e) || (e.kind === 'v' && !e.driver && !e.ai && e.fac !== att.fac));
  for (const e of RT.humans) {
    if (e.dead || e.veh || Math.abs(e.x - x) > R || Math.abs(e.y - y) > R || Math.abs(e.z - z) > R || !hit(e)) continue;
    if (Math.hypot(e.x - x, e.y - y, e.z - z) > R) continue;
    e.stunT = Math.max(e.stunT || 0, RT.t + dur * 0.5); e.jamT = RT.t + jam; e.tgt = null;
    if (e.sh) { e.sh.hp = 0; e.sh.brokeT = RT.t + dur; } e.shUp = false;
    if (e.pid) G.Net.notify(e.pid, '📡 데스스팅거 독침! 통신 교란 ' + jam + '초 — 호출·순간이동·초공간 도약 불가 · 마비 · 에너지 쉴드 해제', 'bad');
  }
  for (const v of RT.vehicles) {
    if (v.dead || v === att || v.sat !== undefined || Math.abs(v.x - x) > R + 200 || Math.abs(v.y - y) > R + 200 || !hit(v)) continue;
    if (Math.hypot(v.x - x, v.y - y) - Math.max(v.d.L, v.d.W) * 0.3 > R || Math.abs(v.z - z) > R + v.d.H) continue;
    if (v.d.mother) { v.jamT = RT.t + jam; continue; }
    v.stunT = Math.max(v.stunT || 0, RT.t + dur); v.jamT = RT.t + jam; v.tgt = null;
    if (v.sh) { v.sh.hp = 0; v.sh.brokeT = RT.t + dur; } v.shUp = false;
    if (v.d.kind === 'jet' && !v.driver && v.ai) v.crash = Math.max(v.crash || 0, lv >= 2 ? 6 : 0);
    if (v.driver && v.driver.pid) G.Net.notify(v.driver.pid, '📡 데스스팅거 독침! 통신 교란 ' + jam + '초 (호출·순간이동 불가) — 장비 마비 ' + dur + '초 · 쉴드 해제', 'bad');
  }
  // 기지 방어막(돔) 해제
  // 기지·도시 방어막(돔) 해제: 단계가 높을수록 넓고 오래 (재생 불가)
  const dR = R + (lv - 1) * 1500, off = 90 * lv;
  for (const D of RT.domeList.slice()) { if (Math.hypot(D.c.px - x, D.c.py - y) < dR + D.R && att && !RT.friendFac(att.fac, D.n.id)) { if (D.n.domes) D.n.domes[D.pid] = 0; RT.domeOff[D.n.id + ':' + D.pid] = RT.t + off; RT.fxAdd({ k: 'domex', x: D.c.px, y: D.c.py, z: D.c.elev, r: D.R, yaw: D.tier }); Sim.log('🦂 데스스팅거 독침에 ' + D.c.name + '의 방어막이 해제되었습니다 (' + off + '초간 재가동 불가)', 'war', [D.n.id]); } }
  const nOff = RT.domeList.filter((D) => RT.domeIsOff(D.n.id, D.pid)).length;
  RT.domeList = RT.domeList.filter((D) => !RT.domeIsOff(D.n.id, D.pid));
  if (nOff && G.Net.pushAll) G.Net.pushAll(); // 화면의 돔도 즉시 사라지게
  for (const n of G.S.nations) if (n.sat && att && n.id !== att.fac && !n.dead) { const S0 = n.sat; if (S0.shield && Math.hypot(S0.x - x, S0.y - y) < R) { S0.energy = 0; } }
};
// 턱 (함대 파쇄) / 집게 (에너지 블레이드 · 반사)
RT.warMelee = function (v, kind, aim, by) {
  v.skCd = v.skCd || {};
  if ((v.skCd[kind] || 0) > RT.t) return false;
  v.skCd[kind] = RT.t + RT.WAR_CD[kind];
  const d = v.d, att = v.driver || v, face = aim ? Math.atan2(aim[1] - v.y, aim[0] - v.x) : v.yaw;
  const reach = kind === 'jaw' ? d.L * 0.55 + 140 : d.L * 0.5 + 230, arc = kind === 'jaw' ? 0.7 : 1.4;
  const dmg = kind === 'jaw' ? 90000 : 40000;
  const fx = v.x + Math.cos(face) * d.L * 0.5, fy = v.y + Math.sin(face) * d.L * 0.5;
  let nHit = 0;
  for (const e of RT.humans.concat(RT.vehicles)) {
    if (e === v || e === v.driver || e.dead || (e.kind === 'h' && (e.veh || e.aboard)) || e.sat !== undefined) continue;
    const big = e.kind === 'v' ? Math.max(e.d.L, e.d.W) * 0.45 : 0, dd = Math.hypot(e.x - v.x, e.y - v.y) - big;
    if (dd > reach || Math.abs(e.z - v.z) > d.H * 3 + (e.kind === 'v' ? e.d.H : 0) + (kind === 'jaw' ? 250 : 120)) continue;
    if (Math.abs(G.angNorm(Math.atan2(e.y - v.y, e.x - v.x) - face)) > arc && dd > 20) continue;
    if (!(RT.hostile(att, e) || e.role === 'civ' || (e.kind === 'v' && !e.driver && !e.ai && e.fac !== v.fac))) continue;
    let k = 1;
    if (e.kind === 'v' && kind === 'jaw') k = e.d.kind === 'ship' ? 4 : e.d.kind === 'static' ? 2.5 : 2;
    if (e.d && e.d.mother) k = kind === 'jaw' ? 6 : 1.5;
    RT.damage(e, dmg * k, true, att); nHit++;
    if (!e.dead && e.kind === 'h') { e.air = true; e.vz = 25; e.x += Math.cos(face) * 20; e.y += Math.sin(face) * 20; }
    else if (!e.dead && e.kind === 'v' && e.d.kind !== 'static' && !e.d.mother && !e.d.giant) { e.x += Math.cos(face) * (kind === 'claw' ? 60 : 15); e.y += Math.sin(face) * (kind === 'claw' ? 60 : 15); if (e.d.kind === 'ship') e.spd *= 0.2; }
  }
  if (v.z < 12000) RT.damageBuildings(fx, fy, v.z + d.H * 0.4, dmg * 0.05, kind === 'jaw' ? 90 : 160);
  let nRef = 0;
  if (kind === 'claw') nRef = RT.reflectProjs(v, face, reach + 250, 1.5, true);
  RT.fxAdd({ k: kind === 'jaw' ? 'jaw' : 'claw', x: fx, y: fy, z: v.z + d.H * 0.6, r: reach, yaw: face });
  v.meleeT = RT.t + 0.5; v.meleeSlot = kind === 'jaw' ? 1 : 2;
  if (by && nRef) G.Net.notify(by, '⚔ 에너지 블레이드로 적 에너지 공격 ' + nRef + '발 반사!', 'good');
  return true;
};
// 투사체 반사: 앞쪽 원뿔 안 적 에너지 탄을 쏜 쪽으로 되돌려 보냄
RT.reflectProjs = function (e, face, R, arc, energyOnly) {
  let n = 0;
  const ez = e.z + (e.kind === 'v' ? e.d.H * 0.6 : 1.2), own = e.driver || e;
  for (const p of RT.projs) {
    if (p.dead || p.reflected || (energyOnly && !RT.ENERGY[p.kind])) continue;
    if (Math.abs(p.x - e.x) > R || Math.abs(p.y - e.y) > R) continue;
    const dd = Math.hypot(p.x - e.x, p.y - e.y, p.z - ez); if (dd > R) continue;
    if (arc < 3 && Math.abs(G.angNorm(Math.atan2(p.y - e.y, p.x - e.x) - face)) > arc) continue;
    const o = p.owner; if (!o || o === e || o === own || (o.driver && o.driver === own) || !RT.hostile(own, o)) continue;
    const s = Math.hypot(p.vx, p.vy, p.vz) || 100, tz = o.z + (o.kind === 'v' ? o.d.H * 0.5 : 1);
    const tx = o.x - p.x, ty = o.y - p.y, t2 = tz - p.z, tl = Math.hypot(tx, ty, t2) || 1;
    p.vx = (tx / tl) * s * 1.3; p.vy = (ty / tl) * s * 1.3; p.vz = (t2 / tl) * s * 1.3;
    p.owner = e; p.fac = e.fac; p.pside = e.pside; p.reflected = true; p.tpoint = null; p.climbT = 0; p.target = o; p.homing = p.homing || 'any'; p.life = Math.max(p.life, tl / (s * 1.3) + 2);
    RT.fxAdd({ k: 'rfl', x: p.x, y: p.y, z: p.z, r: 8 });
    n++;
  }
  return n;
};
RT.warSkill = function (v, key, aim, by) {
  const sk = v.d.skills && v.d.skills[key];
  if (sk === 'jaw' || sk === 'claw') return RT.warMelee(v, sk, aim, by);
  if (sk === 'tailsweep') {
    v.skCd = v.skCd || {};
    if ((v.skCd.tailsweep || 0) > RT.t) return;
    v.skCd.tailsweep = RT.t + RT.WAR_CD.tailsweep;
    v.spinT = RT.t + 0.9; v.spinHits = 0;
    RT.fxAdd({ k: 'spin', x: v.x, y: v.y, z: v.z + v.d.H, r: v.d.L * 1.2 });
    RT.reflectProjs(v, 0, v.d.L * 1.3, 9, true);
    RT.mechAoE(v, v.d.L * 1.2, 30000, 30);
  }
};
// 약점: 등의 코어 — 코어에 맞으면 ×3, 다른 곳(두꺼운 장갑)은 ×0.3
RT.warCoreDmg = function (v, dmg, att) {
  if (v.d.ancient && !(v.coreOpenT > RT.t)) return dmg * 0.25; // 고대병기: 코어를 열었을 때만 약점 노출
  const C0 = RT._dmgCtx, c = G.warCore(v, v.d);
  let src = C0 && C0.x !== undefined ? C0 : null;
  if (!src && att && att.x !== undefined && att !== v) src = att;
  let core = false;
  if (src) { const dxy = Math.hypot(src.x - c.x, src.y - c.y); core = dxy < c.r + (C0 && C0.jugg ? 40 : 0) && (src.z === undefined || (v.d.ancient ? Math.abs(src.z - c.z) < c.r * 1.6 : src.z > v.z + v.d.H * 0.6)); }
  if (!core) return dmg * (v.d.ancient ? 0.25 : 0.3);
  v.coreHitT = RT.t + 0.5;
  if (!(v._coreFx > RT.t)) { v._coreFx = RT.t + 0.3; RT.fxAdd({ k: 'rfl', x: c.x, y: c.y, z: c.z, r: 40 }); }
  if (v.driver && v.driver.pid && !(v._coreWarn > RT.t)) { v._coreWarn = RT.t + 3; G.Net.notify(v.driver.pid, v.d.ancient ? '⚠ 노출된 가슴 코어 피격! 피해 ×4' : '⚠ 등 코어(약점) 피격! 피해 ×3', 'bad'); }
  return dmg * (v.d.ancient ? 4 : 3);
};
// 탑승은 머리 쪽 조종석, 하차도 머리 앞으로
const _exitV = RT.exitVehicle;
RT.exitVehicle = function (v, forced) {
  const h = v.driver; const r = _exitV(v, forced);
  if (h && !h.veh && !v.d.war && !v.d.mother && v.z > 20000 && RT.amsIn(v.x, v.y)) { const R = G.amsRect(); h.x = G.clamp(h.x, R.x0 + 5, R.x1 - 5); h.y = G.clamp(h.y, R.y0 + 5, R.y1 - 5); const fz = RT.floorAt(h.x, h.y, v.z); if (h.z < fz || h.z < 20000) { h.z = v.z - fz > 8 ? v.z : fz; } h.air = h.z > fz + 1; h.chute = h.air; }
  if (h && v.d.war && !h.veh) { const hd = G.warHead(v, v.d), x = hd.x + Math.cos(v.yaw) * 20, y = hd.y + Math.sin(v.yaw) * 20; h.x = x; h.y = y; h.z = RT.floorAt(x, y, v.z + 5); h.air = false; h.vz = 0; }
  return r;
};
// 데스스팅거 다리 쿵 · 거대 보행 연출
RT.warTick = function (v, dt) {
  if (!v.d.war) return;
  const sp = Math.hypot(v.vx || 0, v.vy || 0);
  if (sp > 10) { v.stepT = (v.stepT || 0) - dt * sp / 60; if (v.stepT <= 0) { v.stepT = 1; RT.fxAdd({ k: 'stomp', x: v.x + G.rand(-1, 1) * v.d.L * 0.35, y: v.y + G.rand(-1, 1) * v.d.W * 0.35, z: RT.floorAt(v.x, v.y, v.z) + 0.5, r: 40 }); } }
};

// ============================================================ 다크 디멘션
RT.darkEnter = function (p, x, y) {
  const h = p._e, n = P.nation(p);
  if (!h || h.dead) return;
  if (h.veh && h.veh.d.war && !h.dark) return RT.warDark(p, { x, y, keep: true });
  if (!(n && n.techs.dd_dark) && !p.admin) return '다크 디멘션 기술이 필요합니다.';
  if (h.dark) return RT.darkExit(p);
  if ((p._darkCd || 0) > RT.t) return '다크 디멘션 재진입 대기 ' + Math.ceil(p._darkCd - RT.t) + '초';
  if (h.aboard || (h.veh && (h.veh.d.mother || h.veh.d.kind === 'ship' && !h.veh.d.grav))) return '모선·일반 함선에서는 사용할 수 없습니다.';
  x = G.clamp(+x || h.x, 50, W().PW - 50); y = G.clamp(+y || h.y, 50, W().PH - 50);
  const e = h.veh || h;
  h.dark = { tx: x, ty: y, t0: RT.t, ox: e.x, oy: e.y, oz: e.z, vis: 0 };
  RT.fxAdd({ k: 'dk', x: e.x, y: e.y, z: e.z + (h.veh ? h.veh.d.H * 0.5 : 1), r: h.veh ? Math.max(10, h.veh.d.L) : 4 });
  G.Net.notify(p.id, '🌑 다크 디멘션 진입 — 암흑 차원을 지나는 중... (Shift+L 다시: 목적지로 나가기 · 오래 머무르면 과거와 미래가 보입니다)', 'major');
  return null;
};
RT.darkExit = function (p) {
  const h = p._e; if (!h || !h.dark) return;
  const D = h.dark, e = h.veh || h;
  if (RT.t - D.t0 < 1.2) return '암흑 차원 통과 중...';
  h.dark = null; p._darkCd = RT.t + 4;
  let x = D.tx, y = D.ty;
  if (!h.veh && W().collides(x, y, 0.5)) { const q = W().randomWalkable(x, y, 1, 200); if (q) { x = q.x; y = q.y; } }
  e.x = x; e.y = y;
  if (h.veh) { const v = h.veh; if (v.d.kind === 'jet') { v.z = Math.max(W().surface(x, y) + 300, Math.min(D.oz, 9000)); RT.setEuler(v); } else if (v.d.kind === 'heli') v.z = W().surface(x, y) + 60; else if (v.d.kind === 'ship' && v.d.grav) v.z = Math.max(W().surface(x, y), W().buildingH(x, y)) + 40; else if (v.d.kind === 'ship') { if (!W().isWater(x, y)) { const w = W().randomWater(x, y, 1, 3000); if (w) { v.x = w.x; v.y = w.y; } } v.z = 0; } else { v.z = Math.max(W().surface(v.x, v.y), v.d.hover ? W().buildingH(v.x, v.y) + 3 : -1e9); v.vx = v.vy = v.vz = 0; } h.x = v.x; h.y = v.y; h.z = v.z; }
  else { h.z = W().ground(x, y); h.air = false; h.vz = 0; }
  h.protect = Math.max(h.protect || 0, RT.t + 2);
  RT.fxAdd({ k: 'dk', x: e.x, y: e.y, z: e.z + 1, r: h.veh ? Math.max(10, h.veh.d.L) : 4, yaw: 1 });
  G.Net.notify(p.id, '🌑 다크 디멘션에서 빠져나왔습니다.', 'good');
  return null;
};
// 다크 디멘션 안: 시간에 따라 과거/미래 환영
RT.darkTick = function () {
  for (const p of Object.values(G.S.players)) {
    const h = p._e; if (!h || !h.dark) continue;
    if (h.dead) { h.dark = null; continue; }
    const D = h.dark, e = h.veh || h, T = RT.t - D.t0;
    e.x = D.ox; e.y = D.oy; e.z = D.oz; if (h.veh) { h.veh.spd = 0; h.veh.vx = h.veh.vy = 0; }
    h.protect = RT.t + 1;
    if (T > 8 && D.vis < 1) { D.vis = 1; p._darkVis = { past: RT.visionPast(p), future: null }; G.Net.notify(p.id, '👁 과거가 보이기 시작합니다...', 'major'); }
    if (T > 16 && D.vis < 2) { D.vis = 2; p._darkVis.future = RT.visionFuture(p); G.Net.notify(p.id, '👁 미래가 보입니다...', 'major'); }
  }
};
RT.visionPast = function (p) {
  const S = G.S, out = [];
  const snaps = S.tmSnaps || [];
  for (const s of snaps.slice(-4)) { const top = s.nations.filter((n) => !n.dead).map((n) => [n.name, s.provinces.filter((q) => q.owner === n.id).length]).sort((a, b) => b[1] - a[1]).slice(0, 3); out.push('D+' + s.day + ': ' + top.map((t) => t[0] + '(' + t[1] + '주)').join(', ') + (s.wars.length ? ' · 전쟁 ' + s.wars.length + '건' : ' · 평화')); }
  const mine = (l) => p.nation >= 0 && l.nats.includes(p.nation);
  const big = S.log.filter((l) => (l.type === 'war' && mine(l)) || l.type === 'major').slice(-8);
  for (const l of big) out.push('D+' + l.day + ': ' + l.msg);
  return out.slice(-12);
};
// 미래: 현재 세계를 복제해 몰래 30일을 시뮬레이션한 결과
RT.visionFuture = function (p, days) {
  days = days || 30;
  const real = G.S, hooks = G.Hooks, applyDev = W().applyDev, restore = W().restoreTile;
  const keep = {}; for (const k in real) if (k !== 'players' && k !== 'tmSnaps' && k !== 'tmTrip') keep[k] = real[k];
  let clone;
  try { clone = JSON.parse(JSON.stringify(keep)); } catch (e) { return ['(미래가 흐릿합니다)']; }
  clone.players = {}; clone.log = []; clone.chat = [];
  for (const n of clone.nations) { n._eff = null; n.leaderPid = null; }
  const out = [];
  G.S = clone; G.Hooks = {}; W().applyDev = () => {}; W().restoreTile = () => {};
  const od = W().ownerDirty;
  try { for (let i = 0; i < days; i++) Sim.day(true); }
  catch (e) { out.push('(미래가 일그러졌습니다)'); }
  finally { G.S = real; G.Hooks = hooks; W().applyDev = applyDev; W().restoreTile = restore; W().ownerDirty = od; }
  const mine = (l) => p.nation >= 0 && l.nats.includes(p.nation);
  const big = clone.log.filter((l) => l.type === 'major' || (l.type === 'war' && (mine(l) || /선전포고|멸망|점령/.test(l.msg))) || (l.type === 'tech' && mine(l)));
  for (const l of big.slice(-10)) out.push('D+' + l.day + ': ' + l.msg);
  const top = clone.nations.filter((n) => !n.dead).map((n) => [n.name, clone.provinces.filter((q) => q.owner === n.id).length]).sort((a, b) => b[1] - a[1]).slice(0, 3);
  out.push('D+' + clone.day + ' 최강국: ' + top.map((t) => t[0] + '(' + t[1] + '주)').join(', '));
  const me = p.nation >= 0 ? clone.nations[p.nation] : null;
  if (me) out.push(me.dead ? '⚠ 당신의 나라는 ' + days + '일 안에 멸망합니다...' : '당신의 나라: ' + clone.provinces.filter((q) => q.owner === me.id).length + '개 주 (현재 ' + real.provinces.filter((q) => q.owner === me.id).length + ')');
  return out;
};
// 다크 게이트 (L): 적 공격만 부분 순간이동 → 쏜 쪽으로 반사
RT.darkGate = function (p) {
  const h = p._e, n = P.nation(p);
  if (!h || h.dead || h.dark) return;
  if (!(n && n.techs.dd_dark) && !p.admin && !(h.veh && h.veh.d.war)) return '다크 디멘션 기술이 필요합니다.';
  if ((p._gateCd || 0) > RT.t) return '다크 게이트 대기 ' + Math.ceil(p._gateCd - RT.t) + '초';
  p._gateCd = RT.t + 7;
  const e = h.veh || h;
  e.reflectT = RT.t + 2.5;
  const R = h.veh ? Math.max(60, h.veh.d.L * 1.2) : 40;
  e.gateR = R;
  RT.fxAdd({ k: 'dg', x: e.x, y: e.y, z: e.z + (h.veh ? h.veh.d.H * 0.5 : 1.2), r: R });
  G.Net.notify(p.id, '🌑 다크 게이트 개방 (2.5초) — 적 공격을 암흑 차원으로 빨아들여 되돌려 보냅니다', 'good');
  return null;
};
RT.darkGateTick = function () {
  for (const e of RT.humans.concat(RT.vehicles)) {
    if (!(e.reflectT > RT.t) || e.dead) continue;
    const ex = e.x, ey = e.y, R = e.gateR || 40;
    for (const p of RT.projs) {
      if (p.dead || p.reflected || Math.abs(p.x - ex) > R + 60 || Math.abs(p.y - ey) > R + 60) continue;
      if (Math.hypot(p.x - ex, p.y - ey, p.z - e.z) > R + Math.hypot(p.vx, p.vy, p.vz) / 30 + 5) continue;
      const o = p.owner; const own = e.kind === 'h' ? e : e.driver || e;
      if (!o || o === e || o === own || !RT.hostile(own, o)) continue;
      if (e.gateMode === 'flow') { RT.fxAdd({ k: 'dk', x: p.x, y: p.y, z: p.z, r: 4 }); p.dead = true; continue; } // 다크 디멘션으로 흘려보냄
      // 공격만 쏜 쪽 앞으로 순간이동
      RT.fxAdd({ k: 'dk', x: p.x, y: p.y, z: p.z, r: 3 });
      const tz = o.z + (o.kind === 'v' ? o.d.H * 0.5 : 1), back = 40 + (o.kind === 'v' ? Math.max(o.d.L, o.d.W) * 0.6 : 2);
      const a = Math.atan2(ey - o.y, ex - o.x);
      p.x = o.x + Math.cos(a) * back; p.y = o.y + Math.sin(a) * back; p.z = tz;
      const s = Math.hypot(p.vx, p.vy, p.vz) || 200;
      p.vx = -Math.cos(a) * s; p.vy = -Math.sin(a) * s; p.vz = 0;
      p.owner = e; p.fac = e.fac; p.pside = e.pside; p.reflected = true; p.tpoint = null; p.climbT = 0; p.target = o; p.life = Math.max(p.life, 3);
      RT.fxAdd({ k: 'dk', x: p.x, y: p.y, z: p.z, r: 3, yaw: 1 });
    }
  }
};
RT.warReflectDmg = function (t, dmg, att) {
  // 다크 게이트 중 근접·폭발 피해는 70% 감쇄
  if (!(t.reflectT > RT.t)) return false;
  void att; void dmg;
  return false;
};

// ============================================================ 타임머신
RT.TM_EVERY = 5; RT.TM_KEEP = 8;
RT.tmSnapshot = function () {
  const S = G.S;
  const s = { day: S.day, nations: JSON.parse(JSON.stringify(S.nations.map((n) => Object.assign({}, n, { _eff: null, _pw: null })))), provinces: JSON.parse(JSON.stringify(S.provinces)), wars: JSON.parse(JSON.stringify(S.wars)) };
  return s;
};
RT.tmDaily = function () {
  const S = G.S;
  if (S.tmTrip) { if (S.day >= S.tmTrip.until) RT.tmReturn(null, '⏳ 시간 여행 기한이 끝났습니다.'); return; }
  S.tmSnaps = S.tmSnaps || [];
  // 플레이어 국가가 새 전쟁에 들어간 날은 '전쟁' 기록으로 남김
  const pn = new Set(Object.values(S.players).map((q) => q.nation).filter((x) => x >= 0));
  const wk = S.wars.filter((w) => pn.has(w.a) || pn.has(w.b)).map((w) => w.a + '-' + w.b);
  const seen = S.tmWarSeen || [];
  const fresh = wk.filter((k) => !seen.includes(k));
  S.tmWarSeen = wk;
  let snap = null;
  if (fresh.length) { snap = RT.tmSnapshot(); const [a, b] = fresh[0].split('-').map(Number); snap.label = '⚔ ' + Sim.nname(a) + ' vs ' + Sim.nname(b); snap.war = 1; }
  else if (S.day % RT.TM_EVERY === 0) snap = RT.tmSnapshot();
  if (!snap) return;
  S.tmSnaps.push(snap);
  const wars = S.tmSnaps.filter((x) => x.war), regs = S.tmSnaps.filter((x) => !x.war);
  while (wars.length > 4) S.tmSnaps.splice(S.tmSnaps.indexOf(wars.shift()), 1);
  while (regs.length > RT.TM_KEEP) S.tmSnaps.splice(S.tmSnaps.indexOf(regs.shift()), 1);
};
RT.TM_KEEPF = ['mother', 'sat', 'satX', 'bases', 'domes', 'minvWon', 'leaderPid', 'tmRes', 'members'];
RT.tmApply = function (snap, travelerNid) {
  const S = G.S, now = S.nations;
  snap.nations.forEach((old, i) => {
    const cur = now[i]; if (!cur) return;
    const keep = {}; for (const k of RT.TM_KEEPF) keep[k] = cur[k];
    const techs = i === travelerNid ? cur.techs : null;
    for (const k of Object.keys(cur)) delete cur[k];
    Object.assign(cur, JSON.parse(JSON.stringify(old)), keep);
    if (techs) cur.techs = techs;
    cur._eff = null;
  });
  snap.provinces.forEach((old, i) => { if (S.provinces[i]) Object.assign(S.provinces[i], JSON.parse(JSON.stringify(old))); });
  S.wars = JSON.parse(JSON.stringify(snap.wars));
  S.day = snap.day;
  W().ownerDirty = true;
  // 과거로: AI 병력은 그 시점 기준으로 다시 나타남
  RT.humans.forEach((h) => { if (!h.pid && h.role !== 'squad' && !h.roomNpc) h.dead = true; });
  RT.vehicles.forEach((v) => { if (!v.driver && v.ai && v.mother === undefined && v.sat === undefined && v.baseId === undefined && !v.minv && !v.flight) v.dead = true; });
  Sim.updateDev();
};
RT.tmTravel = function (p, idx) {
  const S = G.S, n = P.nation(p);
  if (!(n && n.techs.dd_time) && !p.admin) return '타임머신 기술이 필요합니다.';
  if (S.tmTrip) return '이미 시간 여행 중입니다 (' + S.tmTrip.name + '). 먼저 현재로 돌아오세요.';
  const snap = (S.tmSnaps || [])[+idx];
  if (!snap) return '그 시점의 기록이 없습니다.';
  if (n && n.leaderPid !== p.id && !p.admin) return '국가 지도자만 타임머신을 가동할 수 있습니다.';
  const present = RT.tmSnapshot();
  S.tmTrip = { by: p.id, name: p.name, nid: n ? n.id : -1, from: S.day, to: snap.day, present, until: snap.day + 3 };
  RT.tmApply(snap, n ? n.id : -1);
  S.tmTrip.until = S.day + 3;
  Sim.log('⏳ ' + p.name + '이(가) 타임머신으로 D+' + snap.day + '(으)로 시간 여행을 떠났습니다! 세계가 일시적으로 과거로 돌아갑니다 (최대 3일).', 'major', Sim.alive().map((x) => x.id));
  for (const q of Object.values(S.players)) if (q.online) { G.Net.notify(q.id, '⏳ 시간이 되감깁니다... D+' + snap.day, 'major'); RT.fxAdd({ k: 'tmw', x: q._e ? q._e.x : 0, y: q._e ? q._e.y : 0, z: q._e ? q._e.z : 0, r: 1 }); }
  return null;
};
RT.tmReturn = function (p, why) {
  const S = G.S, T = S.tmTrip;
  if (!T) return '시간 여행 중이 아닙니다.';
  if (p && T.by !== p.id && !p.admin) return '시간 여행을 시작한 사람만 돌아올 수 있습니다.';
  S.tmTrip = null;
  RT.tmApply(T.present, T.nid);
  Sim.log((why || '⏳ ' + T.name + '이(가) 현재로 돌아왔습니다.') + ' (D+' + S.day + ')', 'major', Sim.alive().map((x) => x.id));
  for (const q of Object.values(S.players)) if (q.online) G.Net.notify(q.id, '⏳ 현재로 돌아왔습니다 — D+' + S.day, 'major');
  return null;
};
RT.tmSpeed = function (p, k) {
  const S = G.S, n = P.nation(p);
  if (!(n && n.techs.dd_time) && !p.admin) return '타임머신 기술이 필요합니다.';
  k = [1, 2, 4, 8].includes(+k) ? +k : 1;
  S.timeSpeed = k;
  Sim.log('⏩ ' + p.name + '이(가) 타임머신으로 하루의 흐름을 ×' + k + '로 바꿨습니다.', 'info', Sim.alive().map((x) => x.id));
  return null;
};
RT.tmResearch = function (p) {
  const S = G.S, n = P.nation(p);
  if (!n || !n.techs.dd_time) return '타임머신 기술이 필요합니다.';
  if (n.leaderPid !== p.id && !p.admin) return '국가 지도자만 사용할 수 있습니다.';
  if ((n.tmResCd || 0) > S.day) return '연구 가속 재사용 대기: D+' + n.tmResCd;
  n.tmRes = S.day + 10; n.tmResCd = S.day + 30;
  Sim.log('🔬 ' + n.name + ' — 타임머신 연구 가속: 10일간 연구 속도 ×3', 'tech', [n.id]);
  return null;
};

// ============================================================ 통신 교란 · 돔 해제 상태
RT.domeOff = {};
RT.domeIsOff = (nid, key) => (RT.domeOff[nid + ':' + key] || 0) > RT.t;
RT.jamLeft = function (p) { const h = p._e; if (!h) return 0; const t = Math.max(h.jamT || 0, h.veh ? h.veh.jamT || 0 : 0, h.aboard ? h.aboard.jamT || 0 : 0); return t > RT.t ? Math.ceil(t - RT.t) : 0; };
RT.friendTileOf = (v, i) => { const pr = G.S.provinces[W().prov[i]]; return !!pr && pr.owner >= 0 && RT.friendFac(v.fac, pr.owner); };
// 데스스팅거·꼬리 마디의 공격은 모선처럼 아군·동맹을 보호하고 수배를 남기지 않음
const _mf = RT.msFacOf;
RT.msFacOf = function (src) {
  if (!src) return null;
  if (src.d && (src.d.war || src.d.pod || src.d.fixed)) return src.fac;
  if (src.veh && src.veh.d && (src.veh.d.war || src.veh.d.pod || src.veh.d.fixed)) return src.veh.fac;
  return _mf(src);
};
const warCtx = (v, f) => { const c0 = RT._dmgCtx; if (c0 && c0.msFac !== undefined && c0.msFac !== null) return f(); RT._dmgCtx = { msFac: v.fac, x: c0 && c0.x, y: c0 && c0.y, z: c0 && c0.z, jugg: c0 && c0.jugg }; try { return f(); } finally { RT._dmgCtx = c0; } };
const _pm = RT.physMech; RT.physMech = function (v, inp, dt) { return v.d.war ? warCtx(v, () => _pm(v, inp, dt)) : _pm(v, inp, dt); };
const _wm = RT.warMelee; RT.warMelee = function (v, kind, aim, by) { return warCtx(v, () => _wm(v, kind, aim, by)); };
const _ws = RT.warSkill; RT.warSkill = function (v, key, aim, by) { return warCtx(v, () => _ws(v, key, aim, by)); };
const _ft = RT.findTarget; RT.findTarget = function (e, range, canAir) { const t = _ft(e, range, canAir); return t && t.podAtt ? t.podOf : t; };

// ============================================================ 데스스팅거 꼬리 마디 (분리 → 탱크·비행정·제트기·함선 / 재결합)
RT.POD_N = 6; // 0~5 분리 가능 (6번째 마디 + 독침은 고정)
RT.podsOf = (v) => (v.pods || []).filter((q) => q && !q.dead);
RT.podEnsure = function (v) {
  if (v.pods) { for (let i = 0; i < RT.POD_N; i++) { const q = v.pods[i]; if (q && q.dead && q.podAtt) v.pods[i] = null; } return; }
  v.pods = [];
  if (v.d.ancient) { for (let i = 0; i < G.ancSeats(v.d).length; i++) { const q = RT.mkVehicle('dsgun', v.x, v.y, v.yaw, v.fac, 'aa', null); q.podOf = v; q.podIdx = i; q.podAtt = true; q.podMode = 'g'; q.keep = true; v.pods.push(q); } return; }
  for (let i = 0; i < RT.POD_N; i++) { const q = RT.mkVehicle('dspod_h', v.x, v.y, v.yaw, v.fac, 'aa', v.fac >= 0 ? G.S.nations[v.fac] : null); q.podOf = v; q.podIdx = i; q.podAtt = true; q.podMode = 'h'; q.keep = true; v.pods.push(q); }
};
RT.podPlace = function (v) {
  if (v.d.ancient) { const c = Math.cos(v.yaw), sn = Math.sin(v.yaw), d = v.d; v.pods.forEach((q, i) => { if (!q || q.dead || !q.podAtt) return; const S0 = G.ancSeats(d)[i], fx = d.L * S0[0], fy = d.W * S0[2]; q.x = v.x + c * fx - sn * fy; q.y = v.y + sn * fx + c * fy; q.z = v.z + d.H * S0[1]; q.yaw = v.yaw; q.fac = v.fac; q.vel = v.vel; }); return; }
  const T = G.stingerTail(v, v.d);
  for (let i = 0; i < RT.POD_N; i++) { const q = v.pods[i]; if (!q || q.dead || !q.podAtt) continue; const pt = T[i]; q.x = pt.x; q.y = pt.y; q.z = pt.z - q.d.H * 0.5; q.yaw = v.yaw; q.spd = 0; q.vx = q.vy = q.vz = 0; q.vel = v.vel; q.fac = v.fac; if (q.q) RT.setEuler(q); }
};
RT.podSetMode = function (q, m) {
  const vt = 'dspod_' + m, d = G.VEHICLES[vt], r = q.hp / q.maxHp;
  q.vt = vt; q.d = d; q.podMode = m;
  q.weapons = G.loadoutFor(vt, 'aa', null); q.cd = q.weapons.map(() => 0); q.mag = q.weapons.map((w) => G.WEAPONS[w].mag); q.rl = q.weapons.map(() => 0);
  q.maxHp = d.hp; q.hp = Math.max(1, d.hp * r);
  q.vx = q.vy = q.vz = 0; q.spd = 0; q.pitch = 0; q.roll = 0; q.depth = 0; q.alt = 0;
  if (d.kind === 'jet') { q.q = q.q || new THREE.Quaternion(); q.spd = 160; q.thr = 0.8; RT.setEuler(q); } else q.q = null;
};
RT.podDetach = function (q, m, by) {
  const v = q.podOf; if (!q.podAtt) return;
  m = m || q.podMode || 'h';
  const hi = q.z > 20000, g = hi ? RT.floorAt(q.x, q.y, q.z) : W().surface(q.x, q.y), water = !hi && W().isWater(q.x, q.y);
  if (m === 's' && !water) m = 'h';
  q.podAtt = false;
  RT.podSetMode(q, m);
  if (m === 't') { q.x += Math.cos(v.yaw + (q.podIdx % 2 ? 1.6 : -1.6)) * 120; q.y += Math.sin(v.yaw + (q.podIdx % 2 ? 1.6 : -1.6)) * 120; q.z = hi ? RT.floorAt(q.x, q.y, q.z) : W().ground(q.x, q.y); }
  else if (m === 's') { q.z = 0; }
  else if (m === 'h') { q.z = Math.max(q.z, g + 40); }
  q.turret = v.yaw;
  RT.fxAdd({ k: 'pod', x: q.x, y: q.y, z: q.z, r: 30 });
  if (by) G.Net.notify(by, '🦂 꼬리 마디 분리 — ' + G.POD_NAMES[m] + ' 모드 · [N] 모드 변경 · [Shift+N] 데스스팅거에 다시 결합', 'good');
};
RT.podAttach = function (q, by) {
  const v = q.podOf;
  if (!v || v.dead) return '데스스팅거가 없습니다.';
  const T = G.stingerTail(v, v.d)[q.podIdx];
  if (Math.hypot(q.x - T.x, q.y - T.y) > 700) return '데스스팅거 꼬리에서 너무 멉니다 (' + Math.round(Math.hypot(q.x - T.x, q.y - T.y)) + 'm, 700m 이내)';
  RT.fxAdd({ k: 'tb', x: q.x, y: q.y, z: q.z, r: Math.max(50, T.z - q.z) });
  q.podAtt = true; q.podAI = null; q.mode0 = q.podMode;
  RT.podSetMode(q, q.podMode); q.q = null; q.ai = q.npcCrew ? 'podgun' : null;
  RT.podPlace(v);
  RT.fxAdd({ k: 'pod', x: q.x, y: q.y, z: q.z, r: 30 });
  if (by) G.Net.notify(by, '🦂 꼬리 마디 재결합 완료', 'good');
  return null;
};
// 플레이어 조작: N 모드 변경 / Shift+N 분리·재결합 / (스팅거 조종석) Shift+N 마디 전원 귀환
RT.podAct = function (p, a) {
  const h = p._e; if (!h || h.dead) return;
  const v = h.veh;
  if (v && v.d.war) {
    if (a.op === 'recall') { let k = 0; for (const q of RT.podsOf(v)) if (!q.podAtt && !q.driver) { q.podAI = 'home'; q.homeT = RT.t; k++; } return k ? (G.Net.notify(p.id, '🦂 AI 꼬리 마디 ' + k + '개 귀환 명령', 'info'), null) : '분리된 AI 마디가 없습니다.'; }
    if (a.op === 'launch') { let k = 0; for (const q of RT.podsOf(v)) if (q.podAtt && q.npcCrew && !q.driver && k < 3) { const m = a.m && G.POD_MODES.includes(a.m) ? a.m : 'h'; RT.podDetach(q, m); q.podAI = 'out'; q.ai = 'mil'; q.objective = v.aimPt ? { x: v.aimPt[0], y: v.aimPt[1] } : { x: v.x + Math.cos(v.yaw) * 1500, y: v.y + Math.sin(v.yaw) * 1500 }; q.outT = RT.t; k++; } return k ? (G.Net.notify(p.id, '🦂 AI 꼬리 마디 ' + k + '개 출격', 'good'), null) : '출격시킬 승무원 탑승 마디가 없습니다 (분대원이 꼬리에 타야 함).'; }
    return null;
  }
  if (v && v.d.fixed) return '데스사우러 포좌는 분리할 수 없습니다 (조준·사격 전용).';
  if (!v || !v.d.pod) return '데스스팅거 꼬리 마디에 타고 있지 않습니다.';
  if (a.op === 'mode') {
    const i = (G.POD_MODES.indexOf(v.podMode) + 1) % 4; let m = G.POD_MODES[i];
    if (v.podAtt) { v.podMode = m; G.Net.notify(p.id, '분리 시 모드: ' + G.POD_NAMES[m], 'info'); return null; }
    const hi = v.z > 20000, water = !hi && W().isWater(v.x, v.y), air = v.z - (hi ? RT.floorAt(v.x, v.y, v.z) : W().surface(v.x, v.y)) > 6;
    if (m === 's' && !water) m = 't';
    if (m === 't' && water) m = 'j';
    RT.podSetMode(v, m);
    if (m === 't') v.z = hi ? RT.floorAt(v.x, v.y, v.z) : W().ground(v.x, v.y); else if (m === 's') v.z = 0; else if (m === 'h' && !air) v.z += 5;
    RT.fxAdd({ k: 'pod', x: v.x, y: v.y, z: v.z, r: 30 });
    G.Net.notify(p.id, '🔄 ' + G.POD_NAMES[m] + ' 모드', 'good');
    return null;
  }
  if (a.op === 'dock') { if (v.podAtt) { RT.podDetach(v, v.podMode, p.id); return null; } return RT.podAttach(v, p.id); }
};
// 결합된 마디에 탄 플레이어: 포탑처럼 조준·사격
RT.drivePodAtt = function (p, q, inp) {
  const aim = inp.aim || [q.x + Math.cos(q.yaw) * 500, q.y + Math.sin(q.yaw) * 500, q.z];
  q.turret = Math.atan2(aim[1] - q.y, aim[0] - q.x); q._aimPt = aim;
  [inp.f1, inp.f2].forEach((on, i) => { if (on && q.weapons[i]) { const dx = aim[0] - q.x, dy = aim[1] - q.y, dz = aim[2] - q.z, l = Math.hypot(dx, dy, dz) || 1; RT.vehFire(q, i, dx / l, dy / l, dz / l); } });
};
RT.podTick = function (dt) {
  for (const v of RT.vehicles) {
    if (!v.d.war || v.dead) continue;
    RT.podEnsure(v);
    RT.podPlace(v);
  }
  for (const q of RT.vehicles) {
    if (!(q.d.pod || q.d.fixed) || q.dead) continue;
    const v = q.podOf;
    if ((!v || v.dead) && q.d.fixed) { q.dead = true; continue; }
    if (!v || v.dead) { if (q.podAtt) { q.podAtt = false; RT.podSetMode(q, 'h'); if (q.npcCrew) q.podAI = null; } if (q.npcCrew && !q.driver) q.ai = 'mil'; continue; }
    if (!q.npcCrew || q.npcCrew.dead || q.driver) { if (q.npcCrew && q.npcCrew.dead) q.npcCrew = null; if (!q.driver && q.podAtt) q.ai = null; continue; }
    // AI 승무원
    if (q.podAtt) {
      q.ai = 'podgun';
      if ((q._gT || 0) > RT.t) continue; q._gT = RT.t + 0.4;
      const t = RT.findTarget(q, 2500, true);
      if (!t || t === v) continue;
      const c = { x: t.x, y: t.y, z: t.z + (t.kind === 'v' ? t.d.H * 0.4 : 1) };
      q._aimPt = [c.x, c.y, c.z]; q.turret = Math.atan2(c.y - q.y, c.x - q.x);
      q.weapons.forEach((w, i) => { const dx = c.x - q.x, dy = c.y - q.y, dz = c.z - q.z, l = Math.hypot(dx, dy, dz) || 1; if (l < G.WEAPONS[w].range) RT.vehFire(q, i, dx / l, dy / l, dz / l, t); });
      // 필요하면 스스로 분리 출격: 공중 적 → 제트기, 바다 위 적 함선 → 함선, 먼 지상 적 → 탱크/비행정
      if (!q.d.fixed && (q._decT || 0) < RT.t) {
        q._decT = RT.t + 6;
        const out = RT.podsOf(v).filter((o) => !o.podAtt && o.podAI).length;
        const dist = Math.hypot(t.x - q.x, t.y - q.y);
        if (out < 3 && !(v.stCh) && (dist > 900 || (t.kind === 'v' && t.d.kind === 'jet'))) {
          const air = t.kind === 'v' && (t.d.kind === 'jet' || t.d.kind === 'heli'), ship = t.kind === 'v' && t.d.kind === 'ship' && q.z < 20000 && W().isWater(q.x, q.y);
          const m = air ? 'j' : ship ? 's' : Math.random() < 0.5 ? 't' : 'h';
          RT.podDetach(q, m); q.podAI = 'out'; q.ai = 'mil'; q.objective = { x: t.x, y: t.y }; q.outT = RT.t; q.idleT = RT.t;
          if (v.driver && v.driver.pid) G.Net.notify(v.driver.pid, '🦂 꼬리 마디가 ' + G.POD_NAMES[q.podMode] + '(으)로 분리 출격', 'info');
        }
      }
      continue;
    }
    if (q.podAI === 'out') {
      q.ai = 'mil';
      if ((q._gT || 0) < RT.t) { q._gT = RT.t + 1; const t = RT.findTarget(q, 3000, true); if (t && t !== v) { q.idleT = RT.t; q.objective = { x: t.x, y: t.y }; } }
      if (RT.t - (q.idleT || 0) > 15 || Math.hypot(q.x - v.x, q.y - v.y) > 5000 || v.stCh) { q.podAI = 'home'; q.homeT = RT.t; }
    } else if (q.podAI === 'home' || !q.podAI) {
      q.ai = 'mil'; q.podAI = 'home'; q.homeT = q.homeT || RT.t; q.tgt = null;
      q.objective = { x: v.x, y: v.y };
      const T = G.stingerTail(v, v.d)[q.podIdx];
      if (Math.hypot(q.x - T.x, q.y - T.y) < (q.d.kind === 'jet' ? 800 : 500) || RT.t - q.homeT > 20) { q.x = G.lerp(q.x, T.x, 0.5); q.y = G.lerp(q.y, T.y, 0.5); RT.podAttach(q); q.homeT = 0; }
    }
  }
};

// ============================================================ AI 아군 자동 탑승 (모선 · 데스스팅거)
RT.npcMsFire = function (ms) {
  const crew = RT.humans.filter((h) => h.aboard === ms && !h.pid && !h.dead && h.station === 'msl');
  if (!crew.length || (ms._npcT || 0) > RT.t) return;
  ms._npcT = RT.t + 4;
  const t = RT.findTarget(ms, 6000, true); if (!t) return;
  const i = ms.weapons.indexOf('m_msl'); if (i < 0) return;
  ms._aimPt = [t.x, t.y, t.z]; const dx = t.x - ms.x, dy = t.y - ms.y, dz = t.z - ms.z, l = Math.hypot(dx, dy, dz) || 1;
  const c0 = RT._dmgCtx; RT._dmgCtx = { msFac: ms.fac }; try { RT.vehFire(ms, i, dx / l, dy / l, dz / l, t); } finally { RT._dmgCtx = c0; }
};
RT.squadTick = function (online) {
  for (const p of online) {
    const h = p._e; if (!h || h.dead) continue;
    const ms = h.aboard && h.aboard.d.mother ? h.aboard : h.veh && h.veh.d.mother ? h.veh : null;
    const st = h.veh && h.veh.d.war ? h.veh : h.veh && h.veh.podOf && !h.veh.podOf.dead ? h.veh.podOf : null;
    const squad = RT.humans.filter((s) => s.role === 'squad' && s.leader === h && !s.dead);
    let nMs = 0, nPod = 0, nOut = 0;
    for (const s of squad) {
      const inPod = s.veh && s.veh.d.pod, onMs = s.aboard && s.aboard.d.mother;
      if (ms) {
        if (onMs || (s.veh && !inPod)) continue;
        if (inPod) { RT.podLeave(s); }
        if (Math.hypot(s.x - ms.x, s.y - ms.y) > 9000) continue;
        RT.fxAdd({ k: 'tb', x: s.x, y: s.y, z: s.z, r: Math.max(50, ms.z - s.z) });
        s.aboard = ms; s.lx = RT.MS.stations.msl[0] - 40 - Math.random() * 300; s.ly = (Math.random() - 0.5) * 200; s.air = false; s.tgt = null;
        if (!RT.humans.some((o) => o.aboard === ms && o.station === 'msl' && !o.dead && o !== s && !o.pid) && !(ms.crew && ms.crew.msl)) s.station = 'msl';
        nMs++;
      } else if (st) {
        if (inPod) continue;
        if (onMs) { s.aboard = null; s.station = null; }
        if (s.veh || Math.hypot(s.x - st.x, s.y - st.y) > 3000) continue;
        const q = RT.podsOf(st).find((o) => o.podAtt && !o.driver && !o.npcCrew);
        if (!q) continue;
        RT.fxAdd({ k: 'tb', x: s.x, y: s.y, z: s.z, r: Math.max(50, q.z - s.z) });
        s.veh = q; s.passenger = true; q.npcCrew = s; q.ai = 'podgun'; q.pside = true; s.x = q.x; s.y = q.y; s.z = q.z;
        nPod++;
      } else if (onMs || inPod) {
        // 지휘관이 내렸으면 따라 내림 (분리 출격 중인 마디는 귀환 후)
        if (inPod && !s.veh.podAtt) { s.veh.podAI = 'home'; continue; }
        if (inPod) RT.podLeave(s); else { s.aboard = null; s.station = null; }
        const pos = W().randomWalkable(h.x, h.y, 5, 40) || { x: h.x + 5, y: h.y };
        s.x = pos.x; s.y = pos.y; s.z = h.z > 20000 ? h.z : W().ground(pos.x, pos.y); s.air = false; s.vz = 0;
        RT.fxAdd({ k: 'tb', x: s.x, y: s.y, z: s.z, r: 200 });
        nOut++;
      }
    }
    if (nMs) G.Net.notify(p.id, '🪖 분대원 ' + nMs + '명이 모선에 탑승했습니다 (미사일 포대 자동 운용)', 'good');
    if (nPod) G.Net.notify(p.id, '🪖 분대원 ' + nPod + '명이 ' + (p._e && p._e.veh && p._e.veh.d.ancient ? p._e.veh.d.name + ' 포좌' : '데스스팅거 꼬리 마디') + '에 탑승 — 자동 사격' + (p._e && p._e.veh && p._e.veh.d.ancient ? '' : '·필요하면 분리 출격'), 'good');
    if (nOut) G.Net.notify(p.id, '🪖 분대원 ' + nOut + '명이 지휘관을 따라 내렸습니다', 'info');
    // 아군 일반 병사: 교전 중인 아군 데스스팅거의 빈 마디에 탑승
    if (st && st.tgt && !st.tgt.dead) {
      const q = RT.podsOf(st).find((o) => o.podAtt && !o.driver && !o.npcCrew);
      const s = q && RT.humans.find((o) => o.role === 'soldier' && !o.dead && !o.veh && !o.aboard && o.fac === st.fac && Math.hypot(o.x - st.x, o.y - st.y) < 600);
      if (s) { RT.fxAdd({ k: 'tb', x: s.x, y: s.y, z: s.z, r: Math.max(50, q.z - s.z) }); s.veh = q; s.passenger = true; q.npcCrew = s; q.ai = 'podgun'; s.keepPod = true; }
    }
  }
  for (const v of RT.vehicles) if (v.d.mother && !v.dead) RT.npcMsFire(v);
};
RT.podLeave = function (s) { const q = s.veh; if (q) { q.npcCrew = null; if (q.podAtt) q.ai = null; } s.veh = null; s.passenger = false; };

// ============================================================ 틱 연결
const _upd = RT.update;
RT.update = function (dt) {
  _upd(dt);
  RT.amsClamp();
  RT.minvPortalTick();
  RT.minvDevices();
  RT.darkTick();
  RT.darkGateTick();
  RT.podTick(dt);
  for (const v of RT.vehicles) { if (v.d.war && !v.dead) RT.warTick(v, dt); if (v.d.mother && !v._msup) RT.msUpgrade(v); }
};
const _vf = RT.vehFire;
RT.vehFire = function (v, i, dx, dy, dz, tgt) {
  const n0 = RT.projs.length, ok = _vf(v, i, dx, dy, dz, tgt);
  if (ok && v._msup) { for (let k = n0; k < RT.projs.length; k++) RT.projs[k].dmg *= 1.5; if (v.rl[i] > 0) v.rl[i] *= 0.6; }
  return ok;
};
const _spawner = RT.spawner;
RT.spawner = function () { _spawner(); RT.squadTick(Object.values(G.S.players).filter((p) => p.online && p._e)); };
const _mSkill = RT.mechSkill;
RT.mechSkill = function (v, key, aim, by) { if (v.d.war) return RT.warSkill(v, key, aim, by); return _mSkill(v, key, aim, by); };
const _imp = RT.impact0;
RT.impact0 = function (p, hit) {
  if (p.sting) { p.dead = true; if (hit && hit.kind === 'v') hit.lastAtt = p.owner; return RT.stingImpact(p); }
  return _imp(p, hit);
};
module.exports = RT;

};
__defs["server/rt3.js"] = function (module, exports, require) {
// 입체기동장치(ODM) · 대인 입체기동장치 · 뇌창 · 데스스팅거 내부(동력로 구역)
const RT = G.RT;
const W = () => G.World;
const Sim = G.Sim;
const P = G.P;
const GRAV = 9.81;

// ============================================================ 공용: 고고도 바닥/벽 (외계 마더쉽 + 데스스팅거 내부)
const _plat = RT.amsPlat, _solid = RT.amsSolid, _wall = RT.amsWall;
RT.dsiAt = function (x, y, z) {
  const s = G.dsiSlotAt(x, y, z);
  if (s < 0 || !RT.dsiLive[s]) return -1;
  const D = G.dsiDim(s);
  if (z !== undefined && (z < D.z - 400 || z > D.z + D.H + 400)) return -1;
  return s;
};
RT.amsPlat = function (x, y, z) {
  if (z !== undefined && z > 50000) { const s = RT.dsiAt(x, y, z); return s >= 0 && z >= G.dsiDim(s).z - 300 ? G.dsiDim(s).z : -1e9; }
  return _plat(x, y, z);
};
RT.amsSolid = function (x, y, z, r) {
  if (z > 50000) { const s = RT.dsiAt(x, y, z); if (s < 0) return false; if (RT.dsiLive[s].d.mad) return G.madSolid(s, x, y, r || 0); const pl = G.dsiPillar(s, x, y); return !!pl && Math.hypot(x - pl.x, y - pl.y) < pl.r + (r || 0); }
  return _solid(x, y, z, r);
};
RT.amsWall = function (x, y, z) {
  if (z > 50000) {
    const s = RT.dsiAt(x, y, z); if (s < 0) return false;
    const D = G.dsiDim(s), R = G.dsiRect(s);
    if (z < D.z && z > D.z - 300) return true;
    if (z > D.z + D.H) return true;
    if (x < R.x0 + 2 || x > R.x1 - 2 || y < R.y0 + 2 || y > R.y1 - 2) return true;
    return RT.amsSolid(x, y, z, 0);
  }
  return _wall(x, y, z);
};
RT.dsiClamp = function () {
  const cl = (e, m) => {
    if (e.z < 50000) return;
    const s = G.dsiSlotAt(e.x, e.y, e.z); if (s < 0 || !RT.dsiLive[s]) return;
    const R = G.dsiRect(s), D = G.dsiDim(s);
    e.x = G.clamp(e.x, R.x0 + m, R.x1 - m); e.y = G.clamp(e.y, R.y0 + m, R.y1 - m);
    if (e.z > D.z + D.H - m - 2) { e.z = D.z + D.H - m - 2; if (e.vz > 0) e.vz = 0; if (e.odV) e.odV.z = 0; }
    if (e.z < D.z) e.z = D.z;
  };
  for (const h of RT.humans) if (!h.dead && !h.veh && h.z > 50000) cl(h, 1);
  for (const v of RT.vehicles) if (!v.dead && v.z > 50000) cl(v, Math.min(60, v.d.L * 0.5));
};

// ============================================================ 입체기동장치
RT.ODM = {
  std: { name: '입체기동장치', reel: 4.5, burst: 6, steer: 1.8, range: 150, pull: 30, wpn: 'odm_blade' },
  ap: { name: '대인 입체기동장치', reel: 3.5, burst: 5, steer: 1.3, range: 175, pull: 28, wpn: 'odm_gun' },
};
RT.odmFull = (p, n) => ({ gas: 100, blade: 100, spare: 6, ammo: 24, mag: 2, spears: n && n.techs.inf_tspear ? 4 : 0 });
RT.odmAct = function (p, a) {
  const h = p._e, n = P.nation(p);
  if (!h || h.dead) return;
  if (a.op === 'equip') {
    const want = a.v === 'ap' ? 'ap' : a.v === 'std' ? 'std' : '';
    if (want && !(n && n.techs.inf_odm)) return '입체기동장치 기술이 필요합니다 (테크트리 → 보병 → 입체기동장치).';
    if (want === 'ap' && !n.techs.inf_odmap) return '대인 입체기동장치 기술이 필요합니다.';
    if (h.veh || h.aboard) return '차량·모선에서는 장착할 수 없습니다.';
    if (!p.odm) p.odm = Object.assign(RT.odmFull(p, n), { spearsMax: n && n.techs.inf_tspear ? 4 : 0 });
    h.odmOn = want || null; h.hook = null; h.odmFly = false; h.odV = { x: 0, y: 0 }; p.odmW = want === 'ap' ? 'gun' : 'blade';
    G.Net.notify(p.id, want ? '🪝 ' + RT.ODM[want].name + ' 장착 — 우클릭 꾹: 앵커 · Space: 가스 분사 · 좌클릭: ' + (want === 'ap' ? '산탄총' : '칼날') + (p.odm.spears ? ' · Q: 뇌창' : '') + ' · G: 전환/해제' : '입체기동장치 해제', 'good');
    return null;
  }
  if (a.op === 'toggle') {
    if (!(n && n.techs.inf_odm)) return '입체기동장치 기술이 필요합니다 (보병: 입체기동장치).';
    if (h.veh || h.aboard || h.room) return '차량·모선·실내에서는 장착할 수 없습니다.';
    const order = ['', 'std'].concat(n.techs.inf_odmap ? ['ap'] : []);
    const cur = h.odmOn || '', nx = order[(order.indexOf(cur) + 1) % order.length];
    if (!p.odm) p.odm = RT.odmFull(p, n);
    if (p.odm.spears === undefined || (n.techs.inf_tspear && p.odm.spearsMax !== 4)) { p.odm.spears = n.techs.inf_tspear ? 4 : 0; p.odm.spearsMax = n.techs.inf_tspear ? 4 : 0; }
    h.odmOn = nx || null; h.hook = null; h.odmFly = false; h.odV = { x: 0, y: 0 }; p.odmW = nx === 'ap' ? 'gun' : 'blade';
    G.Net.notify(p.id, nx ? '🪝 ' + RT.ODM[nx].name + ' 장착 — 우클릭(누르고 있기): 앵커 발사·감기 · Space: 가스 분사 · Shift: 고속 감기 · WASD: 공중 조향 · 좌클릭: ' + (nx === 'ap' ? '산탄총' : '칼날 베기(빠를수록 강함)') + ' · Q: ' + (p.odm.spears ? '뇌창 전환' : '—') + ' · R: ' + (nx === 'ap' ? '재장전' : '칼날 교체') + ' · 도시에서 F: 가스 보급' : '입체기동장치 해제', 'info');
    return null;
  }
  if (!h.odmOn) return '입체기동장치를 장착하지 않았습니다 (G).';
  const O = p.odm;
  if (a.op === 'weap') {
    const list = [h.odmOn === 'ap' ? 'gun' : 'blade'].concat(O.spears > 0 ? ['spear'] : []);
    p.odmW = list[(list.indexOf(p.odmW) + 1) % list.length];
    G.Net.notify(p.id, p.odmW === 'spear' ? '⚡ 뇌창 (' + O.spears + '발) — 좌클릭 발사, 박히면 1.2초 뒤 기폭' : p.odmW === 'gun' ? '🔫 산탄총' : '🗡 쌍칼날', 'info');
    return null;
  }
  if (a.op === 'reload') {
    if (h.odmOn === 'ap') { if (O.mag >= 2) return null; if (O.ammo <= 0) return '산탄이 없습니다 — 도시에서 보급하세요.'; const k = Math.min(2 - O.mag, O.ammo); O.ammo -= k; O.mag += k; p._odmRl = RT.t + 1.3; G.Net.notify(p.id, '🔫 재장전 (' + O.ammo + '발 남음)', 'info'); return null; }
    if (O.spare <= 0) return '예비 칼날이 없습니다 — 도시에서 보급하세요.';
    if (O.blade >= 100) return null;
    O.spare--; O.blade = 100; RT.fxAdd({ k: 'odmb', x: h.x, y: h.y, z: h.z + 1, r: 1, yaw: h.yaw });
    G.Net.notify(p.id, '🗡 칼날 교체 (예비 ' + O.spare + '쌍)', 'info');
    return null;
  }
  if (a.op === 'supply') {
    const pr = G.S.provinces[W().provAt(h.x, h.y)];
    if (!W().inCity(h.x, h.y, 2) || h.z > 3000) return '도시 안에서만 가스·칼날·뇌창을 보급할 수 있습니다.';
    if (pr && pr.owner >= 0 && RT.playerHostile(p, pr.owner)) return '적대 국가의 도시에서는 보급할 수 없습니다.';
    const cost = 200;
    if (p.money < cost) return '보급 비용 $' + cost + '이 부족합니다.';
    p.money -= cost; p.odm = Object.assign(RT.odmFull(p, n), { spearsMax: n && n.techs.inf_tspear ? 4 : 0 });
    RT.fxAdd({ k: 'odmg', x: h.x, y: h.y, z: h.z + 1, r: 3 });
    G.Net.notify(p.id, '⛽ 가스 교체 · 칼날 ' + 6 + '쌍 · ' + (p.odm.spears ? '뇌창 4발 · ' : '') + '산탄 보급 완료 (-$' + cost + ')', 'good');
    return null;
  }
};
// 앵커 탐색: 시선 방향으로 와이어 사거리까지 — 지형·건물·나무·거대 병기·외계 마더쉽/데스스팅거 내부 벽
RT.odmFindAnchor = function (h, aim, range) {
  const ex = h.x, ey = h.y, ez = h.z + 1.4;
  let dx, dy, dz;
  if (aim) { dx = aim[0] - ex; dy = aim[1] - ey; dz = aim[2] - ez; } else { dx = Math.cos(h.yaw); dy = Math.sin(h.yaw); dz = Math.sin(h.pitch || 0); }
  const l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l;
  const cands = RT.vehicles.filter((v) => !v.dead && !v.podAtt && v.sat === undefined && Math.max(v.d.L, v.d.W) >= 6 && Math.abs(v.x - ex) < range + v.d.L && Math.abs(v.y - ey) < range + v.d.L);
  const Wd = W();
  for (let t = 2; t <= range; t += 1.5) {
    const x = ex + dx * t, y = ey + dy * t, z = ez + dz * t;
    for (const v of cands) {
      const big = v.d.mother || v.d.giant || v.d.war, cz = v.z + (v.d.kind === 'ship' || v.d.kind === 'jet' || v.d.kind === 'heli' ? 0 : v.d.H * 0.5);
      const rr = big ? Math.max(v.d.W, v.d.H) * 0.5 : Math.max(v.d.L, v.d.W, v.d.H) * 0.5;
      const lx0 = x - v.x, ly0 = y - v.y, c = Math.cos(-v.yaw), sn = Math.sin(-v.yaw), lx = lx0 * c - ly0 * sn, ly = lx0 * sn + ly0 * c;
      const inside = big ? Math.abs(lx) < v.d.L * 0.5 && Math.abs(ly) < v.d.W * 0.5 && Math.abs(z - cz) < v.d.H * (v.d.war ? 1.1 : 0.5) : Math.hypot(lx, ly, z - cz) < rr;
      if (inside) return { v, lx, ly, lz: z - v.z, d: t };
    }
    if (z > 12000) { if (RT.amsWall(x, y, z) || z <= RT.floorAt(x, y, z) + 0.05) return RT.platformZ(x, y, z) > -1e8 || RT.amsWall(x, y, z) ? { x, y, z, d: t } : null; continue; }
    if (x < 0 || y < 0 || x > Wd.PW || y > Wd.PH) return null;
    const g = Wd.ground(x, y), tile = Wd.tileAt(x, y);
    if (z <= g + 0.2) { if (tile === Wd.TT.WATER && z < 0.6) return null; return { x, y, z: Math.max(z, g), d: t }; }
    if (Wd.blocked3(x, y, z)) return { x, y, z, d: t };
    if ((tile === Wd.TT.FOREST || tile === Wd.TT.JUNGLE) && z < g + 16) return { x, y, z, d: t };
  }
  return null;
};
RT.odmAnchorPos = function (a) {
  if (!a.v) return a;
  const v = a.v; if (v.dead) return null;
  const c = Math.cos(v.yaw), s = Math.sin(v.yaw);
  return { x: v.x + a.lx * c - a.ly * s, y: v.y + a.lx * s + a.ly * c, z: v.z + a.lz };
};
// 앵커 조준 보조: 정확히 맞지 않으면 시선 주변 원뿔(최대 ~28°)에서 가장 가까운 걸 곳을 찾는다 (폰 조작 배려)
RT.odmAssist = function (h, aim, range) {
  const ex = h.x, ey = h.y, ez = h.z + 1.4;
  let dx, dy, dz;
  if (aim) { dx = aim[0] - ex; dy = aim[1] - ey; dz = aim[2] - ez; } else { dx = Math.cos(h.yaw); dy = Math.sin(h.yaw); dz = Math.sin(h.pitch || 0); }
  const l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l;
  const tryDir = (x, y, z) => RT.odmFindAnchor(h, [ex + x * 500, ey + y * 500, ez + z * 500], range);
  let a = tryDir(dx, dy, dz);
  if (a) return a;
  // 수직 보조 벡터
  let ux = -dy, uy = dx, uz = 0; const ul = Math.hypot(ux, uy) || 1; ux /= ul; uy /= ul;
  const vx = dy * uz - dz * uy, vy = dz * ux - dx * uz, vz = dx * uy - dy * ux;
  for (const ang of [0.12, 0.24, 0.36, 0.48]) for (let k = 0; k < 8; k++) {
    const t = (k / 8) * 6.283 + ang * 3, c = Math.cos(t) * Math.tan(ang), s0 = Math.sin(t) * Math.tan(ang);
    let x = dx + ux * c + vx * s0, y = dy + uy * c + vy * s0, z = dz + uz * c + vz * s0 + (k === 2 ? 0.05 : 0);
    const n = Math.hypot(x, y, z); a = tryDir(x / n, y / n, z / n);
    if (a) return a;
  }
  return null;
};
// 입체기동 비행: 위치 기반 와이어(진자) · 자체 중력 · 가스 감기/분사 · 관성
RT.odmMove = function (p, h, inp, k, mf, ms, cy, dt) {
  const n = P.nation(p), O = p.odm || (p.odm = RT.odmFull(p, n)), C0 = RT.ODM[h.odmOn];
  h.yaw = cy; h.pitch = inp.cp || 0; h.ads = false; h.agv = false; h.glide = false;
  h.weapon = C0.wpn;
  const v = h.odV || (h.odV = { x: 0, y: 0 });
  let vz = h.vz || 0;
  const hk = !!(inp.hk || inp.ads);
  // 앵커 발사 (누르는 순간) / 해제 (뗄 때)
  if (hk && !h.hook && !p._hkHeld) {
    p._hkHeld = true;
    if (O.gas > 0.5) {
      const a = RT.odmAssist(h, inp.aim, C0.range);
      if (a) { h.hook = a; const A = RT.odmAnchorPos(a); h.hookL = Math.hypot(A.x - h.x, A.y - h.y, A.z - h.z - 1); h.air = true; RT.fxAdd({ k: 'hk', x: A.x, y: A.y, z: A.z, r: 1 }); }
      else G.Net.notify(p.id, '🪝 와이어가 닿는 곳이 없습니다 (' + C0.range + 'm 안의 건물·나무·지형을 향해 쏘세요)', 'bad');
    } else G.Net.notify(p.id, '⛽ 가스 없음 — 도시에서 보급 (F)', 'bad');
  }
  if (!hk) { p._hkHeld = false; if (h.hook) { h.hook = null; } }
  let A = h.hook ? RT.odmAnchorPos(h.hook) : null;
  if (h.hook && !A) h.hook = null;
  h.reeling = false;
  const flying = h.air || !!A;
  // 지붕·바닥 위에 서 있음 (와이어 없음): 걷기 속도로 마찰
  const surf = h.z > 3000 ? RT.floorAt(h.x, h.y, h.z) : Math.max(W().ground(h.x, h.y), W().tileAt(h.x, h.y) === W().TT.BUILD ? W().buildingH(h.x, h.y) : -1e9);
  const onSurf = !A && h.z <= surf + 0.15 && vz <= 0.5;
  if (flying && onSurf) {
    const l = Math.hypot(mf, ms), sp = h.speed * (k.shift ? 1.65 : 1);
    const wx = l ? ((Math.cos(cy) * mf - Math.sin(cy) * ms) / l) * sp : 0, wy = l ? ((Math.sin(cy) * mf + Math.cos(cy) * ms) / l) * sp : 0;
    const f = Math.min(1, dt * 8); v.x += (wx - v.x) * f; v.y += (wy - v.y) * f;
    mf = 0; ms = 0;
  }
  if (flying) {
    // 1) 힘: 중력 · 감기 견인 · 조향 · 분사
    vz -= GRAV * dt;
    if (A && h.z <= surf + 0.3) { h.z = surf + 0.35; vz = Math.max(vz, 4); } // 와이어가 걸리면 바닥에서 떠오름
    if (A && O.gas > 0) {
      const fast = k.shift ? 1.6 : 1, dx = A.x - h.x, dy = A.y - h.y, dz = A.z - (h.z + 1), d = Math.hypot(dx, dy, dz) || 1;
      h.hookL = Math.max(3, Math.min(h.hookL, d) - 16 * fast * dt);
      const acc = (d > 6 ? 26 : 8) * fast;
      v.x += (dx / d) * acc * dt; v.y += (dy / d) * acc * dt; vz += (dz / d) * acc * dt;
      O.gas = Math.max(0, O.gas - C0.reel * fast * dt);
      h.reeling = true;
    }
    if ((mf || ms) && O.gas > 0) {
      const l = Math.hypot(mf, ms), ax = (Math.cos(cy) * mf - Math.sin(cy) * ms) / l, ay = (Math.sin(cy) * mf + Math.cos(cy) * ms) / l;
      v.x += ax * 12 * dt; v.y += ay * 12 * dt; O.gas = Math.max(0, O.gas - C0.steer * dt);
    }
    // 공기 저항 · 최고 속도
    const drag = 1 - 0.06 * dt; v.x *= drag; v.y *= drag; vz *= drag;
    const sp0 = Math.hypot(v.x, v.y, vz), cap = 75; if (sp0 > cap) { v.x *= cap / sp0; v.y *= cap / sp0; vz *= cap / sp0; }
    // 2) 예상 위치 → 와이어 길이 제약 (팽팽하면 구면 위로 투영 = 진자 스윙)
    let nx = h.x + v.x * dt, ny = h.y + v.y * dt, nz = h.z + vz * dt;
    if (A) {
      const ddx = nx - A.x, ddy = ny - A.y, ddz = nz + 1 - A.z, dd = Math.hypot(ddx, ddy, ddz) || 1;
      if (dd > h.hookL) { const s0 = h.hookL / dd; nx = A.x + ddx * s0; ny = A.y + ddy * s0; nz = A.z + ddz * s0 - 1; v.x = (nx - h.x) / dt; v.y = (ny - h.y) / dt; vz = (nz - h.z) / dt; }
    }
    // 3) 충돌 (벽에 닿으면 그 축 속도를 줄여 미끄러짐)
    const bl = (x, y, z) => (z > 3000 ? RT.platformZ(x, y, z) < -1e8 || RT.amsSolid(x, y, z, 0.5) : W().blocked3(x, y, z + 0.6) || (W().tileAt(x, y) === W().TT.WATER && z < 0.5));
    if (!bl(nx, h.y, h.z)) h.x = nx; else v.x *= -0.15;
    if (!bl(h.x, ny, h.z)) h.y = ny; else v.y *= -0.15;
    h.x = G.clamp(h.x, 2, W().PW - 2); h.y = G.clamp(h.y, 2, W().PH - 2);
    h.air = true; h.odmFly = true; h.moving = 1;
  } else {
    h.odmFly = false; v.x = 0; v.y = 0;
    if (mf || ms) {
      const l = Math.hypot(mf, ms), sp = h.speed * (k.shift ? 1.65 : 1), ax = (Math.cos(cy) * mf - Math.sin(cy) * ms) / l, ay = (Math.sin(cy) * mf + Math.cos(cy) * ms) / l;
      const nx = h.x + ax * sp * dt, ny = h.y + ay * sp * dt;
      const bl = (x, y) => (h.z > 3000 ? RT.platformZ(x, y, h.z) < -1e8 || RT.amsSolid(x, y, h.z, 0.5) : W().collides(x, y, h.r));
      if (!bl(nx, h.y)) h.x = nx; if (!bl(h.x, ny)) h.y = ny;
    }
    h.moving = mf || ms ? 1 : 0;
  }
  // Space: 지상 = 점프 / 공중 = 가스 분사 (시선 방향, 이동키를 누르면 그 방향)
  if (k.space && !p._sp) {
    if (!flying) { h.air = true; h.odmFly = true; vz = 8; }
    else if (O.gas >= C0.burst * 0.5) {
      const cp = inp.cp || 0; let bx = Math.cos(cy) * Math.cos(cp), by = Math.sin(cy) * Math.cos(cp), bz = Math.sin(cp) + 0.25;
      if (mf || ms) { const l = Math.hypot(mf, ms); bx = (Math.cos(cy) * mf - Math.sin(cy) * ms) / l; by = (Math.sin(cy) * mf + Math.cos(cy) * ms) / l; bz = 0.25; }
      const bl2 = Math.hypot(bx, by, bz) || 1, imp = 18 * (k.shift ? 1.35 : 1);
      v.x += (bx / bl2) * imp; v.y += (by / bl2) * imp; vz += (bz / bl2) * imp;
      O.gas = Math.max(0, O.gas - C0.burst * (k.shift ? 1.35 : 1)); h.burstT = RT.t + 0.35;
      RT.fxAdd({ k: 'odmg', x: h.x, y: h.y, z: h.z + 1, r: 2 });
    }
  }
  p._sp = !!k.space;
  h.vz = vz; // z는 메인 루프가 vz로 적분하고 착지 처리 (odmFly 동안 중력은 여기서만)
  h.odSpd = Math.hypot(v.x, v.y, vz);
  // 공격
  if (h.rl > 0 || (p._odmRl || 0) > RT.t) { if (!inp.f1) p._fired = false; return; }
  if (inp.f1 && !p._fired) {
    p._fired = true;
    if (p.odmW === 'spear') RT.odmSpear(p, h, inp.aim);
    else if (h.odmOn === 'ap') RT.odmGun(p, h, inp.aim);
    else RT.odmSlash(p, h);
  }
  if (!inp.f1) p._fired = false;
};
// 쌍칼날: 속도가 빠를수록 강한 베기 (거대 병기의 '목덜미' = 데스스팅거 등 코어에 큰 피해)
RT.odmSlash = function (p, h) {
  if ((h.slashT || 0) > RT.t) return;
  h.slashT = RT.t + 0.32;
  const O = p.odm, spd = h.odSpd || 0;
  const v = h.odV || { x: 0, y: 0 }, face = spd > 6 ? Math.atan2(v.y, v.x) : h.yaw;
  RT.fxAdd({ k: 'odms', x: h.x, y: h.y, z: h.z + 1.2, r: Math.round(spd), yaw: face });
  if (O.blade <= 0) { G.Net.notify(p.id, '🗡 칼날이 부러졌습니다 — R: 교체 (예비 ' + O.spare + '쌍)', 'bad'); return; }
  const reach = 4 + spd * 0.09, base = 45 + spd * 9;
  let hitV = false, hitAny = false;
  const C0 = RT._dmgCtx; RT._dmgCtx = { x: h.x, y: h.y, z: h.z + 1 };
  try {
    for (const e of RT.humans) {
      if (e === h || e.dead || e.veh || Math.abs(e.x - h.x) > reach + 1 || Math.abs(e.y - h.y) > reach + 1 || Math.abs(e.z - h.z) > reach) continue;
      if (Math.hypot(e.x - h.x, e.y - h.y) > reach || Math.abs(G.angNorm(Math.atan2(e.y - h.y, e.x - h.x) - face)) > 1.2 || !RT.hostile(h, e)) continue;
      RT.damage(e, base, true, h); hitAny = true;
    }
    for (const t of RT.vehicles) {
      if (t.dead || t.podAtt || t.sat !== undefined) continue;
      const big = t.d.war ? G.warCore(t, t.d) : null;
      const cx = big ? big.x : t.x, cy2 = big ? big.y : t.y, cz = big ? big.z : t.z + (t.d.kind === 'ground' || t.d.kind === 'mech' || t.d.kind === 'static' ? t.d.H * 0.5 : 0);
      const rr = big ? big.r + reach : Math.max(t.d.L, t.d.W) * 0.5 + reach;
      if (Math.hypot(cx - h.x, cy2 - h.y) > rr || Math.abs(cz - h.z - 1) > (big ? big.r + reach : t.d.H * 0.6 + reach)) continue;
      if (!(RT.hostile(h, t) || (!t.driver && !t.ai && t.fac !== h.fac))) continue;
      RT.damage(t, base * (t.d.war ? 6 : 2.5), true, h); hitAny = true; hitV = true;
    }
  } finally { RT._dmgCtx = C0; }
  if (hitAny) { O.blade = Math.max(0, O.blade - (hitV ? 22 : 9)); if (O.blade <= 0) G.Net.notify(p.id, '🗡 칼날이 부러졌습니다 — R: 교체 (예비 ' + O.spare + '쌍)', 'bad'); }
};
// 대인 입체기동장치: 손잡이 산탄총 2정 (각 1발)
RT.odmGun = function (p, h, aim) {
  const O = p.odm;
  if (O.mag <= 0) { G.Net.notify(p.id, '🔫 산탄 없음 — R: 재장전 (예비 ' + O.ammo + '발)', 'bad'); return; }
  O.mag--;
  const ox = h.x + Math.cos(h.yaw) * 0.7, oy = h.y + Math.sin(h.yaw) * 0.7, oz = h.z + 1.2;
  const tx = aim ? aim[0] : ox + Math.cos(h.yaw) * 50, ty = aim ? aim[1] : oy + Math.sin(h.yaw) * 50, tz = aim ? aim[2] : oz;
  RT.shoot(h, 'odm_gun', ox, oy, oz, tx - ox, ty - oy, tz - oz);
  RT.fxAdd({ k: 'm', x: ox, y: oy, z: oz });
  if (O.mag <= 0 && O.ammo > 0) { const k = Math.min(2, O.ammo); O.ammo -= k; O.mag = k; p._odmRl = RT.t + 1.3; }
};
// 뇌창: 날아가 박힌 뒤 1.2초 후 기폭
RT.spearsStuck = [];
RT.odmSpear = function (p, h, aim) {
  const O = p.odm;
  if (O.spears <= 0) { G.Net.notify(p.id, '⚡ 뇌창 없음 — 도시에서 보급', 'bad'); p.odmW = h.odmOn === 'ap' ? 'gun' : 'blade'; return; }
  O.spears--;
  const side = O.spears % 2 ? 1 : -1, ox = h.x + Math.cos(h.yaw + side * 1.2) * 0.5, oy = h.y + Math.sin(h.yaw + side * 1.2) * 0.5, oz = h.z + 1.3;
  const tx = aim ? aim[0] : ox + Math.cos(h.yaw) * 100, ty = aim ? aim[1] : oy + Math.sin(h.yaw) * 100, tz = aim ? aim[2] : oz;
  RT.shoot(h, 'tspear', ox, oy, oz, tx - ox, ty - oy, tz - oz);
  const pr = RT.projs[RT.projs.length - 1]; pr.spear = true; pr.grav = 0.12;
  RT.fxAdd({ k: 'odmg', x: ox, y: oy, z: oz, r: 1 });
  if (!O.spears) p.odmW = h.odmOn === 'ap' ? 'gun' : 'blade';
  G.Net.notify(p.id, '⚡ 뇌창 발사! (남은 ' + O.spears + '발)', 'info');
};
const _imp3 = RT.impact0;
RT.impact0 = function (p, hit) {
  if (!p.spear) return _imp3(p, hit);
  p.dead = true;
  const s = { owner: p.owner, t: RT.t + 1.2, x: p.x, y: p.y, z: p.z };
  if (hit && !hit.dead) { s.e = hit; const c = Math.cos(-(hit.yaw || 0)), sn = Math.sin(-(hit.yaw || 0)), dx = p.x - hit.x, dy = p.y - hit.y; s.lx = dx * c - dy * sn; s.ly = dx * sn + dy * c; s.lz = p.z - hit.z; }
  RT.spearsStuck.push(s);
  RT.fxAdd({ k: 'spk', x: p.x, y: p.y, z: p.z, r: hit ? hit.id : 0, yaw: Math.atan2(p.vy, p.vx) });
};
RT.spearTick = function () {
  if (!RT.spearsStuck.length) return;
  for (const s of RT.spearsStuck) {
    if (s.e) { if (s.e.dead) s.e = null; else { const c = Math.cos(s.e.yaw || 0), sn = Math.sin(s.e.yaw || 0); s.x = s.e.x + s.lx * c - s.ly * sn; s.y = s.e.y + s.lx * sn + s.ly * c; s.z = s.e.z + s.lz; } }
    if (RT.t < s.t) continue;
    s.done = true;
    const C0 = RT._dmgCtx; RT._dmgCtx = { x: s.x, y: s.y, z: s.z + 2 };
    try {
      if (s.e && !s.e.dead) RT.damage(s.e, s.e.kind === 'v' ? 18000 : 500, true, s.owner);
      RT.explode(s.x, s.y, s.z, 2500, 9, s.owner, true);
    } finally { RT._dmgCtx = C0; }
    RT.fxAdd({ k: 'tsx', x: s.x, y: s.y, z: s.z, r: 12 });
  }
  RT.spearsStuck = RT.spearsStuck.filter((s) => !s.done);
};

// ============================================================ 데스스팅거 내부 (등 코어 → 동력로 구역)
RT.dsiLive = {};
RT.dsiSlot = function (v) {
  if (v.dsiSlot !== undefined && RT.dsiLive[v.dsiSlot] === v) return v.dsiSlot;
  const s0 = v.d.ancient ? 100 : 0;
  for (let s = s0; s < s0 + (v.d.ancient ? 48 : 64); s++) if (!RT.dsiLive[s] || RT.dsiLive[s].dead || !RT.vehicles.includes(RT.dsiLive[s])) { RT.dsiLive[s] = v; v.dsiSlot = s; return s; }
  return -1;
};
RT.dsiOf = (h) => { if (h.z < 50000) return null; const s = G.dsiSlotAt(h.x, h.y, h.z); const v = s >= 0 ? RT.dsiLive[s] : null; return v && !v.dead ? v : null; };
RT.dsiEnter = function (p, v) {
  const h = p._e, s = RT.dsiSlot(v); if (s < 0) return '내부 공간 부족';
  const R = G.dsiRect(s), enemy = !(v.fac === p.nation || (p.nation >= 0 && v.fac >= 0 && Sim.allied(v.fac, p.nation)));
  RT.fxAdd({ k: 'dk', x: h.x, y: h.y, z: h.z + 1, r: 4 });
  h.x = R.gate.x + 30; h.y = R.gate.y + G.rand(-20, 20); h.z = R.z; h.air = false; h.vz = 0; h.hook = null; if (h.odV) { h.odV.x = h.odV.y = 0; }
  h.protect = Math.max(h.protect || 0, RT.t + 3);
  G.Net.notify(p.id, enemy && v.d.mad ? '⚠ 매드썬더 내부 — 고대 최강국의 지하 기지에 침투! 미로 깊숙이 숨겨진 동력 코어를 찾아 파괴하라. 곳곳에 잠든 고대 병기가 다가가면 깨어난다 (입구에서 E: 탈출)' : enemy ? '⚠ ' + v.d.name + ' 코어 안으로 침투! 동쪽 끝의 동력로를 파괴하면 치명상 (입체기동장치 사용 가능 · 입구에서 E: 탈출)' + (v.d.mad ? ' — 매드썬더 내부 기지: 대규모 수비대·저거넛 메카·포탑이 지킵니다!' : v.d.ancient ? ' — 안에는 데스스팅거들이 돌아다닙니다!' : '') : v.d.name + ' 동력로 구역 진입 — 침입자를 막으세요 (입구에서 E: 나가기)', 'major');
  if (enemy) {
    const by = v.driver && v.driver.pid;
    for (const q of Object.values(G.S.players)) if (q.online && q.nation === v.fac) G.Net.notify(q.id, '⚠ ' + p.name + '이(가) ' + v.d.name + ' 코어 내부로 침투했습니다! 코어에서 E로 들어가 막으세요', 'war');
    if (by) RT.fxAdd({ k: 'wa', x: v.x, y: v.y, z: v.z, r: 1, yaw: 0 });
    v.dsiAlarm = RT.t + 60;
  }
  return null;
};
RT.dsiExit = function (p) {
  const h = p._e, v = RT.dsiOf(h);
  const back = v ? G.warCore(v, v.d) : { x: h.x, y: h.y, z: W().ground(h.x, h.y) };
  h.x = back.x + G.rand(-6, 6); h.y = back.y + G.rand(-6, 6); h.z = back.z + 4; h.air = true; h.vz = 2; h.hook = null;
  if (!v) h.z = W().ground(h.x, h.y);
  h.protect = Math.max(h.protect || 0, RT.t + 2);
  RT.fxAdd({ k: 'dk', x: h.x, y: h.y, z: h.z, r: 4 });
  G.Net.notify(p.id, '🦂 데스스팅거 등 위로 나왔습니다', 'info');
  return null;
};
RT.dsiTick = function (online) {
  for (const s in RT.dsiLive) {
    const v = RT.dsiLive[s];
    const R = G.dsiRect(+s);
    const inside = (e) => e.z > 50000 && e.x > R.x0 && e.x < R.x1 && e.y > R.y0 && e.y < R.y1;
    if (!v || v.dead || !RT.vehicles.includes(v)) {
      // 스팅거가 사라짐 → 안에 있던 사람은 밖으로, 방어 병력 정리
      for (const h of RT.humans) if (inside(h) && !h.veh) { if (h.pid) { const q = G.S.players[h.pid]; h.x = v ? v.x : h.x; h.y = v ? v.y : h.y; h.z = W().ground(h.x, h.y); h.air = false; if (q) G.Net.notify(q.id, '🦂 데스스팅거가 사라져 밖으로 튕겨 나왔습니다', 'bad'); } else h.dead = true; }
      for (const o of RT.vehicles) if (o.dsiOf === v) o.dead = true;
      delete RT.dsiLive[s]; continue;
    }
    const intr = online.filter((p) => p._e && !p._e.dead && inside(p._e) && RT.hostile(v.driver || v, p._e));
    const anyone = online.some((p) => p._e && inside(p._e));
    let reactor = RT.vehicles.find((o) => o.dsiReactor === v && !o.dead);
    if (v.d.mad) R.reactor = G.madMaze(+s).reactor;
    if (v.d.mad && anyone && !v.madArsenal) RT.madArsenal(v, +s);
    if (v.d.mad) RT.madWake(v, online.filter((p) => p._e && !p._e.dead && inside(p._e)));
    if (!reactor && anyone && !((v.dsiDownT || 0) > RT.t)) { reactor = RT.mkVehicle('dsreactor', R.reactor.x, R.reactor.y, 0, v.fac, 'aa', null); reactor.z = R.z; if (v.d.ancient) { reactor.hp = reactor.maxHp = v.d.mad ? 1500000 : 800000; } reactor.dsiReactor = v; reactor.dsiOf = v; reactor.ai = 'static'; reactor.keep = true; }
    if (!intr.length) continue;
    // 방어: 아군 병사 · 반중력 함대 함선 · 포탑
    const n = v.fac >= 0 ? G.S.nations[v.fac] : null;
    const cnt = (f) => RT.vehicles.filter((o) => o.dsiOf === v && !o.dead && f(o)).length;
    if (cnt((o) => o.d.kind === 'ship' && !o.sleep) < (v.d.mad ? 4 : 6) && Math.random() < 0.15) {
      const vt = G.pick(['gravcorvette', 'gravcorvette', 'gravfrigate']), x = G.rand(R.x0 + 500, R.x1 - 300), y = G.rand(R.y0 + 200, R.y1 - 200);
      if (!(v.d.mad && RT.amsSolid(x, y, R.z + 100, 30))) { const sh = RT.mkVehicle(vt, x, y, Math.PI, v.fac, 'aa', n); sh.dsiOf = v; sh.ai = 'mil'; sh.keep = true; sh.alt = 60 + Math.random() * 300; sh.z = R.z + 40 + sh.alt; sh.objective = { x: intr[0]._e.x, y: intr[0]._e.y }; sh.side = Math.random() < 0.5 ? 1 : -1;
      RT.fxAdd({ k: 'hj', x, y, z: sh.z, r: 40, yaw: 3 }); }
    }
    if (cnt((o) => o.vt === 'bturret' && !o.sleep) < 6 && Math.random() < 0.2) { const a = Math.random() * 6.283, rr = v.d.mad ? 110 : 160, t = RT.mkVehicle('bturret', R.reactor.x + Math.cos(a) * rr, R.reactor.y + Math.sin(a) * rr, 0, v.fac, 'aa', n); t.z = R.z; t.dsiOf = v; t.ai = 'static'; t.keep = true; t.weapons = ['bt_rail']; t.cd = [0]; t.mag = [G.WEAPONS.bt_rail.mag]; t.rl = [0]; t.hp = t.maxHp = 20000; }
    if (v.d.mad && cnt((o) => o.vt === 'juggmech' && !o.sleep) < 2 && Math.random() < 0.05) { const x = G.rand(R.x0 + 1200, R.x1 - 900), y = G.rand(R.y0 + 400, R.y1 - 400); if (!RT.amsSolid(x, y, R.z + 1, 20)) { const jm = RT.mkVehicle('juggmech', x, y, Math.PI, v.fac, 'aa', n); jm.dsiOf = v; jm.ai = 'mil'; jm.keep = true; jm.z = R.z; jm.objective = { x: intr[0]._e.x, y: intr[0]._e.y }; RT.fxAdd({ k: 'hj', x, y, z: R.z + 20, r: 60, yaw: 3 }); } }
    if (v.d.ancient && !v.d.mad && cnt((o) => o.vt === 'dstinger') < 3 && Math.random() < 0.06) {
      const x = G.rand(R.x0 + 1200, R.x1 - 900), y = G.rand(R.y0 + 400, R.y1 - 400);
      const ds = RT.mkVehicle('dstinger', x, y, Math.PI, v.fac, 'aa', n); ds.dsiOf = v; ds.ai = 'mil'; ds.keep = true; ds.z = R.z; ds.noBig = true; ds.objective = { x: intr[0]._e.x, y: intr[0]._e.y };
      RT.fxAdd({ k: 'dsm', x, y, z: R.z + 50, r: 200, yaw: 1 });
    }
    const guards = RT.humans.filter((h) => h.dsiOf === v && !h.dead && !h.sleep).length;
    if (guards < (v.d.mad ? 12 : 14) && Math.random() < 0.5) {
      const x = G.rand(R.x0 + 400, R.x1 - 200), y = G.rand(R.y0 + 100, R.y1 - 100);
      if (!RT.amsSolid(x, y, R.z + 1, 2) && !intr.some((p) => Math.hypot(p._e.x - x, p._e.y - y) < 60)) {
        const g = n ? RT.spawnSoldier(n, x, y, {}) : RT.mkHuman('soldier', x, y, v.fac, 'rifle');
        g.weapon = n && n.techs.fut_plasma ? 'plasma' : n && n.techs.fut_laser ? 'laser' : 'ar'; g.z = R.z; g.dsiOf = v; g.front = true; g.speed = 4.5; g.hp = g.maxHp = 250; g.objective = { x: intr[0]._e.x, y: intr[0]._e.y }; g.hunter = intr[0]._e;
      }
    }
    RT.vehicles.forEach((o) => { if (o.dsiOf === v && o.ai === 'mil' && !o.sleep) o.objective = { x: intr[0]._e.x, y: intr[0]._e.y }; });
  }
};
// 동력로 피해 → 데스스팅거에 치명상
const _dmg3 = RT.damage;
RT.damage = function (t, dmg, anti, att) {
  if (t.dsiReactor && !t.dead) {
    const v = t.dsiReactor, ap = att && RT.playerOf(att);
    if (ap && !RT.hostile(v.driver || v, ap._e || att)) return;
    const before = t.hp;
    _dmg3(t, dmg, true, att);
    const d0 = Math.max(0, before - Math.max(0, t.hp));
    if (!v.dead && d0 > 0) { v.hp -= d0 * 4; v.hitT = 0.2; if (v.hp <= 0) RT.kill(v, att); }
    if (t.dead && !v.dead) {
      v.hp -= v.maxHp * 0.35; v.stunT = RT.t + 25; v.dsiDownT = RT.t + 120;
      RT.fxAdd({ k: 'jx', x: t.x, y: t.y, z: t.z + 60, r: 200 });
      RT.fxAdd({ k: 'jx', x: v.x, y: v.y, z: v.z + v.d.H, r: 160 });
      if (v.driver && v.driver.pid) G.Net.notify(v.driver.pid, '💥 동력로 파괴! ' + v.d.name + ' 치명상 (최대 체력 -35%) · 25초간 마비', 'bad');
      if (ap) { G.Net.notify(ap.id, '💥 ' + v.d.name + ' 동력로 파괴! 치명상 · 마비 25초', 'major'); P.addMerit(ap, 1500, '데스스팅거 동력로 파괴'); ap.money += 50000; }
      Sim.log('💥 ' + (ap ? ap.name : '누군가') + '이(가) 데스스팅거 내부 동력로를 파괴했습니다!', 'war', [v.fac].filter((x) => x >= 0));
      if (v.hp <= 0) RT.kill(v, att);
    }
    return;
  }
  return _dmg3(t, dmg, anti, att);
};

// ============================================================ 워 메카 탑재: 다크 디멘션 순간이동 (반중력 장치 대신)
// 접촉한 아군 병사·차량·전차·함선을 검은 연기에 감싸 함께 이동. 포탈을 열어두면 아군이 계속 오갈 수 있다.
RT.darkPortals = [];
RT.darkPid = 1;
const isFriend = (fac, e) => { const f = e.kind === 'h' ? (e.pid ? (G.S.players[e.pid] || {}).nation : e.fac) : e.fac; return f !== null && f !== undefined && f >= 0 && RT.friendFac(fac, f); };
RT.warContacts = function (v) {
  const R = Math.max(v.d.L, v.d.W) * 0.65, out = [];
  for (const h of RT.humans) { if (h.dead || h.veh || h.aboard || h.room || h === v.driver) continue; if (Math.hypot(h.x - v.x, h.y - v.y) < R + 8 && Math.abs(h.z - v.z) < v.d.H * 2.5 && (isFriend(v.fac, h) || h.role === 'squad')) out.push(h); }
  for (const o of RT.vehicles) {
    if (o === v || o.dead || o.podAtt || o.d.mother || o.d.war || o.sat !== undefined || o.d.kind === 'static' || o.aboardMs) continue;
    if (Math.hypot(o.x - v.x, o.y - v.y) - Math.max(o.d.L, o.d.W) * 0.5 > R + 15 || Math.abs(o.z - v.z) > v.d.H * 3 + o.d.H) continue;
    if (isFriend(v.fac, o) || (o.driver && isFriend(v.fac, o.driver)) || (!o.driver && !o.ai && o.fac === v.fac)) out.push(o);
  }
  return out;
};
// 한 개체를 목적지로 옮김 (종류별 높이·바다 처리)
RT.darkMove = function (e, x, y, src) {
  x = G.clamp(x, 60, W().PW - 60); y = G.clamp(y, 60, W().PH - 60);
  if (e.kind === 'h') {
    let q = { x, y }; if (W().collides(x, y, 0.5)) q = W().randomWalkable(x, y, 1, 120) || q;
    e.x = q.x; e.y = q.y; e.z = W().ground(q.x, q.y); e.air = false; e.vz = 0; e.hook = null; e.chute = false; e.goal = null;
    e.protect = Math.max(e.protect || 0, RT.t + 2); e._dpT = RT.t + 6;
    return true;
  }
  const d = e.d, k = d.kind;
  if (k === 'ship' && !d.grav) { const w = W().isWater(x, y) ? { x, y } : W().randomWater(x, y, 1, 4000); if (!w) return false; e.x = w.x; e.y = w.y; e.z = d.sub ? e.z : 0; }
  else if (k === 'ship') { e.x = x; e.y = y; e.z = Math.max(W().surface(x, y), W().buildingH(x, y)) + 40 + (e.alt || 0); }
  else if (k === 'jet') { e.x = x; e.y = y; e.z = Math.max(W().surface(x, y) + 200, Math.min(e.z, 6000)); if (e.q) RT.setEuler(e); }
  else if (k === 'heli') { e.x = x; e.y = y; e.z = W().surface(x, y) + Math.max(20, Math.min(400, e.z - W().surface(src ? src.x : x, src ? src.y : y))); }
  else if (k === 'mech') { let q = { x, y }; if (!d.hover && W().isWater(x, y) && W().ground(x, y) < -d.H * 0.5) q = W().randomWalkable(x, y, 1, 4000) || q; e.x = q.x; e.y = q.y; e.z = d.hover ? Math.max(W().surface(q.x, q.y), W().buildingH(q.x, q.y) + 3) : W().ground(q.x, q.y); e.vx = e.vy = e.vz = 0; }
  else { let q = { x, y }; if (W().collides(x, y, Math.max(d.W, 2))) q = W().randomWalkable(x, y, 1, 400) || q; e.x = q.x; e.y = q.y; e.z = d.hover ? W().surface(q.x, q.y) + 1.6 : W().ground(q.x, q.y); e.spd = 0; }
  e._dpT = RT.t + 6;
  for (const h of RT.humans) if (h.veh === e) { h.x = e.x; h.y = e.y; h.z = e.z; }
  return true;
};
RT.warDark = function (p, a) {
  const h = p._e, v = h && h.veh;
  if (!v || !v.d.war) return '워 메카 조종석에서만 사용할 수 있습니다.';
  if (a.op === 'close') { const n0 = RT.darkPortals.length; RT.darkPortals = RT.darkPortals.filter((P0) => { if (P0.v !== v) return true; RT.fxAdd({ k: 'dsm', x: P0.ax, y: P0.ay, z: P0.az, r: P0.r, yaw: 2 }); RT.fxAdd({ k: 'dsm', x: P0.bx, y: P0.by, z: P0.bz, r: P0.r, yaw: 2 }); return false; }); return n0 !== RT.darkPortals.length ? (G.Net.notify(p.id, '🌑 다크 디멘션 포탈을 닫았습니다', 'info'), null) : '열린 포탈이 없습니다.'; }
  if (RT.jamLeft(p)) return '📡 통신 교란 중 — 다크 디멘션 불가';
  if (v.darkGo) return '이미 다크 디멘션으로 이동 중입니다.';
  if ((v.darkCd || 0) > RT.t) return '다크 디멘션 재충전 ' + Math.ceil(v.darkCd - RT.t) + '초';
  if (v.z > 20000) return '외계 마더쉽·고고도 공간에서는 사용할 수 없습니다.';
  const x = G.clamp(+a.x || v.x, 300, W().PW - 300), y = G.clamp(+a.y || v.y, 300, W().PH - 300);
  const group = RT.warContacts(v);
  v.darkGo = { x, y, t: RT.t + 1.6, group, keep: a.keep !== false && a.keep !== 'false', ox: v.x, oy: v.y, oz: v.z };
  v.stunT = Math.max(v.stunT || 0, RT.t + 1.6);
  RT.fxAdd({ k: 'dsm', x: v.x, y: v.y, z: v.z + v.d.H * 0.5, r: Math.round(Math.max(v.d.L, v.d.W) * 0.8), yaw: 0 });
  G.Net.notify(p.id, '🌑 다크 디멘션 개방 — 검은 연기가 ' + v.d.name + '와(과) 접촉한 아군 ' + group.length + '개를 감쌉니다...', 'major');
  return null;
};
RT.warDarkTick = function () {
  for (const v of RT.vehicles) {
    const D = v.darkGo; if (!D || v.dead) { if (v.darkGo && v.dead) v.darkGo = null; continue; }
    if (RT.t < D.t) continue;
    v.darkGo = null; v.darkCd = RT.t + 20;
    const ox = v.x, oy = v.y;
    let q = { x: D.x, y: D.y }; if (W().isWater(D.x, D.y) && W().ground(D.x, D.y) < -v.d.H * 0.5) q = W().randomWalkable(D.x, D.y, 1, 6000) || q;
    v.x = q.x; v.y = q.y; v.z = W().ground(q.x, q.y); v.vx = v.vy = v.vz = 0;
    for (const h of RT.humans) if (h.veh === v) { h.x = v.x; h.y = v.y; h.z = v.z; }
    if (v.pods) RT.podPlace(v);
    let moved = 0;
    for (const e of D.group) { if (e.dead) continue; if (RT.darkMove(e, v.x + (e.x - ox), v.y + (e.y - oy), { x: ox, y: oy })) moved++; }
    const R = Math.round(Math.max(v.d.L, v.d.W) * 0.8);
    RT.fxAdd({ k: 'dsm', x: v.x, y: v.y, z: v.z + v.d.H * 0.5, r: R, yaw: 1 });
    const by = v.driver && v.driver.pid;
    if (D.keep) {
      // 출발지(뒤쪽)와 도착지 뒤쪽에 검은 연기 포탈 쌍 — 양방향
      const back = Math.max(v.d.L, v.d.W) * 0.9 + 80, a = Math.atan2(v.y - oy, v.x - ox);
      RT.darkPortals = RT.darkPortals.filter((P0) => P0.v !== v);
      RT.darkPortals.push({ id: RT.darkPid++, v, fac: v.fac, r: 70, t0: RT.t, ax: ox, ay: oy, az: W().surface(ox, oy), bx: G.clamp(v.x - Math.cos(a) * back, 60, W().PW - 60), by: G.clamp(v.y - Math.sin(a) * back, 60, W().PH - 60), bz: 0, until: RT.t + 900, n: 0 });
      const P0 = RT.darkPortals[RT.darkPortals.length - 1]; P0.bz = W().surface(P0.bx, P0.by);
      if (by) G.Net.notify(by, '🌑 도착! 아군 ' + moved + '개 동반 이동 · 다크 디멘션 포탈 유지 중 — 누구든(아군·적·데스스팅거 자신) 출발지와 여기를 오갈 수 있습니다 (Shift+L 또는 [포탈 닫기])', 'good');
    } else if (by) G.Net.notify(by, '🌑 도착! 아군 ' + moved + '개 동반 이동 · 포탈 즉시 소멸', 'good');
  }
  // 열린 포탈: 아군만 통과 (양방향), 근처 AI 아군은 포탈로 모여 넘어옴
  if (!RT.darkPortals.length) return;
  RT.darkPortals = RT.darkPortals.filter((P0) => !P0.v.dead && RT.t < P0.until && RT.vehicles.includes(P0.v));
  for (const P0 of RT.darkPortals) {
    const ends = [[P0.ax, P0.ay, P0.az, P0.bx, P0.by], [P0.bx, P0.by, P0.bz, P0.ax, P0.ay]];
    for (const [x, y, z, tx, ty] of ends) {
      for (const h of RT.humans) {
        if (h.dead || h.veh || h.aboard || h.room || (h._dpT || 0) > RT.t || Math.abs(h.x - x) > P0.r || Math.abs(h.y - y) > P0.r || Math.abs(h.z - z) > 40) continue;
        if (Math.hypot(h.x - x, h.y - y) > P0.r) continue; // 아군·적 모두 통과 가능
        RT.fxAdd({ k: 'dk', x: h.x, y: h.y, z: h.z + 1, r: 4 });
        RT.darkMove(h, tx + G.rand(-25, 25), ty + G.rand(-25, 25)); P0.n++;
        RT.fxAdd({ k: 'dk', x: h.x, y: h.y, z: h.z + 1, r: 4, yaw: 1 });
        if (h.pid) G.Net.notify(h.pid, '🌑 다크 디멘션 포탈 통과', 'info');
      }
      for (const o of RT.vehicles) {
        if (o.dead || o.podAtt || o.d.mother || o.sat !== undefined || o.d.kind === 'static' || (o._dpT || 0) > RT.t || o.darkGo) continue;
        const rr = P0.r + Math.max(o.d.L, o.d.W) * 0.4;
        if (Math.abs(o.x - x) > rr || Math.abs(o.y - y) > rr || Math.hypot(o.x - x, o.y - y) > rr || Math.abs(o.z - z) > 80 + o.d.H) continue;
        if (o.d.war && o === P0.v && RT.t - (P0.t0 || 0) < 4) continue; // 막 도착한 자기 자신은 바로 되돌아가지 않게
        RT.fxAdd({ k: 'dk', x: o.x, y: o.y, z: o.z + o.d.H * 0.5, r: Math.max(6, o.d.L * 0.6) });
        if (RT.darkMove(o, tx + G.rand(-40, 40), ty + G.rand(-40, 40), { x, y })) { P0.n++; if (o.pods) RT.podPlace(o); RT.fxAdd({ k: 'dk', x: o.x, y: o.y, z: o.z + o.d.H * 0.5, r: Math.max(6, o.d.L * 0.6), yaw: 1 }); if (o.driver && o.driver.pid) G.Net.notify(o.driver.pid, '🌑 다크 디멘션 포탈 통과', 'info'); }
      }
    }
    // AI 아군 집결: 출발지 근처의 한가한 아군 병력이 포탈로 들어와 합류
    if ((P0._aiT || 0) < RT.t) {
      P0._aiT = RT.t + 2;
      for (const h of RT.humans) if (!h.dead && !h.pid && !h.veh && !h.aboard && h.role !== 'civ' && h.fac === P0.fac && !h.tgt && Math.hypot(h.x - P0.ax, h.y - P0.ay) < 700) { h.objective = { x: P0.ax, y: P0.ay }; h.goal = null; }
      for (const o of RT.vehicles) if (!o.dead && !o.driver && o.ai === 'mil' && o.fac === P0.fac && !o.tgt && o.d.kind !== 'jet' && !o.d.mother && !o.d.war && !o.podOf && Math.hypot(o.x - P0.ax, o.y - P0.ay) < 1500) o.objective = { x: P0.ax, y: P0.ay };
    }
  }
};
RT.darkPortalSnap = (cx, cy) => RT.darkPortals.filter((P0) => Math.min(Math.hypot(P0.ax - cx, P0.ay - cy), Math.hypot(P0.bx - cx, P0.by - cy)) < 20000).map((P0) => [P0.id, Math.round(P0.ax), Math.round(P0.ay), Math.round(P0.az), Math.round(P0.bx), Math.round(P0.by), Math.round(P0.bz), P0.r]);

// ============================================================ 연결
const _cp = RT.controlPlayer;
RT.controlPlayer = function (p, h, dt) {
  if (h.odmOn && !h.dead && !h.veh && !h.aboard && !h.room && !h.chute && !(h.stunT > RT.t) && !h.dark) {
    const inp = p.input || {}, k = inp.k || {};
    p.x = h.x; p.y = h.y; p.hp = h.hp; h.fac = p.nation;
    RT.hyperTick(p);
    if (RT.transitTick(p)) { h.moving = 0; return; }
    const cy = inp.cy || 0, mf = (k.w ? 1 : 0) - (k.s ? 1 : 0), ms = (k.d ? 1 : 0) - (k.a ? 1 : 0);
    const nat = P.nation(p);
    RT.odmMove(p, h, inp, k, mf, ms, cy, dt);
    if (h.hp < h.maxHp && RT.t - (h.lastHit || 0) > (nat && nat.techs.fut_nano ? 2 : 6)) h.hp = Math.min(h.maxHp, h.hp + dt * (nat && nat.techs.fut_nano ? 15 : 3));
    return;
  }
  if (h.odmOn && (h.veh || h.aboard || h.room)) { h.hook = null; }
  h.odmFly = false;
  return _cp(p, h, dt);
};
const _upd3 = RT.update;
RT.update = function (dt) {
  _upd3(dt);
  RT.dsiClamp();
  RT.spearTick();
  RT.warDarkTick();
};
const _sp3 = RT.spawner;
RT.spawner = function () { _sp3(); RT.dsiTick(Object.values(G.S.players).filter((p) => p.online && p._e)); };
module.exports = RT;

};
__defs["server/rt4.js"] = function (module, exports, require) {
// 고대병기: 데스사우러 — 하전입자포(하전입자팬 흡수 → 7초 조준 추적 빔) · 눈 레이저 · 멸망의 빛 · 다크 디멘션 꼬리치기/원거리 포격
const RT = G.RT;
const W = () => G.World;
const Sim = G.Sim;

const hostileTo = (v, e) => { const att = v.driver || v; return RT.hostile(att, e) || (e.kind === 'v' && !e.driver && !e.ai && e.fac !== v.fac && e.fac !== null); };
// 광선 끝점: 지형·건물에 닿는 곳 (최대 26km)
RT.beamEnd = function (sx, sy, sz, dx, dy, dz, max) {
  const l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l;
  const Wd = W();
  for (let t = 30; t < (max || 26000); t += 25) {
    const x = sx + dx * t, y = sy + dy * t, z = sz + dz * t;
    if (x < 0 || y < 0 || x > Wd.PW || y > Wd.PH) return { x: G.clamp(x, 0, Wd.PW), y: G.clamp(y, 0, Wd.PH), z };
    if (z < 12000 && (z <= Wd.ground(x, y) || Wd.blocked3(x, y, z))) return { x, y, z: Math.max(z, Wd.ground(x, y)) };
    if (z > 12000 && RT.amsWall && RT.amsWall(x, y, z)) return { x, y, z };
  }
  return { x: sx + dx * (max || 26000), y: sy + dy * (max || 26000), z: sz + dz * (max || 26000) };
};
// 광선 선분 주변 피해
RT.beamSweep = function (v, s, e, rad, dmg) {
  const dx = e.x - s.x, dy = e.y - s.y, dz = e.z - s.z, L2 = dx * dx + dy * dy + dz * dz || 1;
  const near = (o) => { const t = G.clamp(((o.x - s.x) * dx + (o.y - s.y) * dy + (o.z - s.z) * dz) / L2, 0, 1); return Math.hypot(o.x - (s.x + dx * t), o.y - (s.y + dy * t), o.z - (s.z + dz * t)); };
  const att = v.driver || v;
  for (const o of RT.vehicles) { if (o === v || o.dead || o.podOf === v || o.sat !== undefined) continue; if (near(o) < rad + Math.max(o.d.L, o.d.W) * 0.4 && hostileTo(v, o)) RT.damage(o, dmg, true, att); }
  for (const h of RT.humans) { if (h.dead || h.veh || h === v.driver) continue; if (near(h) < rad && (hostileTo(v, h) || h.role === 'civ')) RT.damage(h, dmg, true, att); }
};
const ctxRun = (v, f) => { const c0 = RT._dmgCtx; RT._dmgCtx = { msFac: v.fac }; try { return f(); } finally { RT._dmgCtx = c0; } };

// ---------------------------------------------------------------- 하전입자포
RT.cpcStart = function (v, by, dark) {
  if (v.cpc || v.doom) return by && G.Net.notify(by, '이미 포격 중입니다', 'bad');
  if ((v.cpcCd || 0) > RT.t) return by && G.Net.notify(by, '하전입자포 재충전 ' + Math.ceil(v.cpcCd - RT.t) + '초', 'bad');
  v.cpc = { ph: 1, t: RT.t + 3.2, by, dark: dark || null, n: 0, tick: 0 };
  RT.fxAdd({ k: 'cpcc', x: v.x, y: v.y, z: v.z + v.d.H * 0.6, r: 2500, yaw: v.id });
  if (by) G.Net.notify(by, '⚡ 하전입자팬 가동 — 주변의 공격·에너지·통신·방어막을 흡수하는 중... (3초 후 하전입자포 7초 발사, 조준을 움직이면 빔이 따라감)' + (dark ? ' · 🌑 다크 디멘션 원거리 포격' : ''), 'major');
};
RT.cpcTick = function (v, dt) {
  const C = v.cpc;
  const fan = G.saurerPt(v, v.d, 'fan');
  v.stunT = Math.max(v.stunT || 0, RT.t + 0.12); // 포격 중엔 제자리
  if (C.ph === 1) {
    // 하전입자팬: 투사체 흡수
    for (const p of RT.projs) { if (p.dead || !p.owner || p.owner === v || p.owner.podOf === v || Math.abs(p.x - fan.x) > 2500 || Math.abs(p.y - fan.y) > 2500) continue; if (Math.hypot(p.x - fan.x, p.y - fan.y, p.z - fan.z) > 2500 || !hostileTo(v, p.owner.kind ? p.owner : v)) continue; p.dead = true; C.n++; if (Math.random() < 0.3) RT.fxAdd({ k: 'abs', x: p.x, y: p.y, z: p.z, r: Math.round(fan.x), yaw: Math.round(fan.y) }); }
    if ((C.tick || 0) < RT.t) {
      C.tick = RT.t + 0.5;
      // 방어막 파괴 · 통신 흡수 · 기지 돔 흡수
      for (const e of RT.humans.concat(RT.vehicles)) {
        if (e.dead || e === v || e.podOf === v || (e.kind === 'h' && e.veh) || Math.abs(e.x - v.x) > 3000 || Math.abs(e.y - v.y) > 3000 || !hostileTo(v, e)) continue;
        if (Math.hypot(e.x - v.x, e.y - v.y) > 3000) continue;
        if (e.sh && e.sh.hp > 0) { e.sh.hp = 0; e.sh.brokeT = RT.t + 30; RT.fxAdd({ k: 'shx', x: e.x, y: e.y, z: e.z + 2, r: 4, yaw: e.sh.tier }); }
        e.shUp = false; e.jamT = Math.max(e.jamT || 0, RT.t + 40);
      }
      let off = 0;
      for (const D of RT.domeList.slice()) if (Math.hypot(D.c.px - v.x, D.c.py - v.y) < 3000 + D.R && !RT.friendFac(v.fac, D.n.id)) { if (D.n.domes) D.n.domes[D.pid] = 0; RT.domeOff[D.n.id + ':' + D.pid] = RT.t + 180; RT.fxAdd({ k: 'domex', x: D.c.px, y: D.c.py, z: D.c.elev, r: D.R, yaw: D.tier }); off++; }
      if (off) { RT.domeList = RT.domeList.filter((D) => !RT.domeIsOff(D.n.id, D.pid)); if (G.Net.pushAll) G.Net.pushAll(); }
      RT.fxAdd({ k: 'cpcc', x: v.x, y: v.y, z: v.z + v.d.H * 0.6, r: 2500, yaw: v.id });
    }
    if (RT.t >= C.t) {
      C.ph = 2; C.t = RT.t + 7; C.tick = 0; C.ptick = 0;
      C.aim0 = (v.aimPt || [v.x + Math.cos(v.yaw) * 5000, v.y + Math.sin(v.yaw) * 5000, v.z]).slice();
      const pw = 1 + Math.min(1, C.n / 40) * 0.3; C.pw = pw;
      if (C.by) G.Net.notify(C.by, '💥 하전입자포 발사! (흡수 ' + C.n + '발 → 위력 ×' + pw.toFixed(2) + ')', 'major');
      Sim.log('🦖 데스사우러가 하전입자포를 발사했습니다!', 'major', Sim.alive().map((x) => x.id));
    }
    v.cpcSnap = [1, Math.round(fan.x), Math.round(fan.y), Math.round(fan.z), 0, 0, 0];
    return;
  }
  // 발사: 조준점을 따라 방향이 바뀜
  const aim = v.aimPt || C.aim0;
  let s, dir;
  if (C.dark) {
    const tx = C.dark.x + (aim[0] - C.aim0[0]), ty = C.dark.y + (aim[1] - C.aim0[1]);
    s = { x: C.dark.x - 1500, y: C.dark.y, z: W().surface(C.dark.x, C.dark.y) + 1600 };
    dir = [tx - s.x, ty - s.y, W().surface(tx, ty) - s.z];
  } else {
    s = G.saurerPt(v, v.d, 'mouth');
    // 몸이 조준 방향으로 천천히 회전, 빔은 정면 ±75° 안에서만
    let ay = Math.atan2(aim[1] - v.y, aim[0] - v.x); const dy0 = G.angNorm(ay - v.yaw);
    v.yaw += G.clamp(dy0, -0.35 * dt, 0.35 * dt);
    ay = v.yaw + G.clamp(G.angNorm(ay - v.yaw), -1.3, 1.3);
    const hd = Math.max(300, Math.hypot(aim[0] - s.x, aim[1] - s.y));
    dir = [Math.cos(ay) * hd, Math.sin(ay) * hd, aim[2] - s.z];
  }
  const e = RT.beamEnd(s.x, s.y, s.z, dir[0], dir[1], dir[2]);
  v.cpcSnap = [C.dark ? 4 : 2, Math.round(s.x), Math.round(s.y), Math.round(s.z), Math.round(e.x), Math.round(e.y), Math.round(e.z)];
  if (RT.t >= (C.tick || 0)) {
    C.tick = RT.t + 0.2;
    ctxRun(v, () => {
      RT.juggBlast(e.x, e.y, e.z, 420, 380000 * C.pw, v.driver || v, false);
      RT.beamSweep(v, s, e, 70, 90000 * C.pw);
    });
    RT.fxAdd({ k: 'cpch', x: e.x, y: e.y, z: e.z, r: 420 });
  }
  if (RT.t >= (C.ptick || 0) && e.z < 12000) {
    C.ptick = RT.t + 1;
    const pr = G.S.provinces[W().provAt(e.x, e.y)];
    if (pr && !(pr.owner >= 0 && RT.friendFac(v.fac, pr.owner))) { pr.pop = Math.max(10, pr.pop * 0.88); pr.infra = Math.max(0.5, pr.infra - 0.25); if (pr.owner >= 0) { pr.control -= 12; if (pr.control <= 0 && v.fac >= 0 && Sim.atWar(v.fac, pr.owner)) Sim.transfer(pr, v.fac, 'war'); } }
  }
  if (RT.t >= C.t) { v.cpc = null; v.cpcSnap = null; v.cpcCd = RT.t + 40; }
};
// ---------------------------------------------------------------- 멸망의 빛 (가슴 코어 노출 → 붉은 빛)
RT.doomStart = function (v, by) {
  if (v.cpc || v.doom) return by && G.Net.notify(by, '이미 포격 중입니다', 'bad');
  if ((v.doomCd || 0) > RT.t) return by && G.Net.notify(by, '멸망의 빛 재충전 ' + Math.ceil(v.doomCd - RT.t) + '초', 'bad');
  v.doom = { ph: 1, t: RT.t + 1.5, by }; v.coreOpenT = RT.t + 10;
  const c = G.warCore(v, v.d); RT.fxAdd({ k: 'doomc', x: c.x, y: c.y, z: c.z, r: c.r });
  if (by) G.Net.notify(by, '🔴 가슴 코어 개방 — 멸망의 빛 충전 (코어 노출 10초: 이 동안 코어가 약점 ×4)', 'major');
};
RT.doomTick = function (v) {
  const D = v.doom, c = G.warCore(v, v.d);
  v.stunT = Math.max(v.stunT || 0, RT.t + 0.12);
  if (D.ph === 1) { v.cpcSnap = [5, Math.round(c.x), Math.round(c.y), Math.round(c.z), 0, 0, 0]; if (RT.t >= D.t) { D.ph = 2; D.t = RT.t + 3; D.tick = 0; } return; }
  const aim = v.aimPt || [v.x + Math.cos(v.yaw) * 4000, v.y + Math.sin(v.yaw) * 4000, v.z];
  let ay = Math.atan2(aim[1] - v.y, aim[0] - v.x); v.yaw += G.clamp(G.angNorm(ay - v.yaw), -0.35 / 30, 0.35 / 30); ay = v.yaw + G.clamp(G.angNorm(ay - v.yaw), -1.3, 1.3);
  const hd = Math.max(300, Math.hypot(aim[0] - c.x, aim[1] - c.y));
  const e = RT.beamEnd(c.x, c.y, c.z, Math.cos(ay) * hd, Math.sin(ay) * hd, aim[2] - c.z, 18000);
  v.cpcSnap = [3, Math.round(c.x), Math.round(c.y), Math.round(c.z), Math.round(e.x), Math.round(e.y), Math.round(e.z)];
  if (RT.t >= (D.tick || 0)) {
    D.tick = RT.t + 0.25;
    ctxRun(v, () => { RT.juggBlast(e.x, e.y, e.z, 650, 600000, v.driver || v, false); RT.beamSweep(v, c, e, 120, 150000); });
    RT.fxAdd({ k: 'doomx', x: e.x, y: e.y, z: e.z, r: 650 });
  }
  if (RT.t >= D.t) { v.doom = null; v.cpcSnap = null; v.doomCd = RT.t + 50; }
};
// ---------------------------------------------------------------- 다크 디멘션 꼬리치기 (꼬리만 적 앞으로)
RT.darkTail = function (v, aim, by) {
  if ((v.dtCd || 0) > RT.t) return by && G.Net.notify(by, '다크 꼬리치기 재충전 ' + Math.ceil(v.dtCd - RT.t) + '초', 'bad');
  const x = aim ? aim[0] : v.x + Math.cos(v.yaw) * 3000, y = aim ? aim[1] : v.y + Math.sin(v.yaw) * 3000;
  if (Math.hypot(x - v.x, y - v.y) > 20000) return by && G.Net.notify(by, '너무 멉니다 (20km 이내)', 'bad');
  v.dtCd = RT.t + 8;
  const gz = W().surface(x, y), yaw = Math.atan2(y - v.y, x - v.x);
  RT.fxAdd({ k: 'dsm', x, y, z: gz + 200, r: 350, yaw: 12.6 });
  const tp = G.saurerPt(v, v.d, 'tail'); RT.fxAdd({ k: 'dsm', x: tp.x, y: tp.y, z: tp.z, r: 250, yaw: 12.6 });
  v.dtPend = { x, y, z: gz, t: RT.t + 0.6, yaw };
  if (by) G.Net.notify(by, '🌑 꼬리를 다크 디멘션으로 보냅니다!', 'info');
};
RT.darkTailTick = function (v) {
  const P0 = v.dtPend; if (!P0 || RT.t < P0.t) return;
  v.dtPend = null;
  RT.fxAdd({ k: 'dtail', x: P0.x, y: P0.y, z: P0.z, r: 500, yaw: P0.yaw });
  const att = v.driver || v;
  ctxRun(v, () => {
    for (const e of RT.humans.concat(RT.vehicles)) {
      if (e.dead || e === v || e.podOf === v || (e.kind === 'h' && e.veh) || e.sat !== undefined) continue;
      const d = Math.hypot(e.x - P0.x, e.y - P0.y) - (e.kind === 'v' ? Math.max(e.d.L, e.d.W) * 0.4 : 0);
      if (d > 500 || Math.abs(e.z - P0.z) > 400 || !(hostileTo(v, e) || e.role === 'civ')) continue;
      RT.damage(e, 260000 * (1 - Math.max(0, d) / 650), true, att);
      if (!e.dead && e.kind === 'h') { e.air = true; e.vz = 30; }
      if (!e.dead && e.kind === 'v' && e.d.kind !== 'static' && !e.d.mother && !e.d.war) { const a = Math.atan2(e.y - P0.y, e.x - P0.x); e.x += Math.cos(a) * 120; e.y += Math.sin(a) * 120; }
    }
    if (P0.z < 12000) RT.damageBuildings(P0.x, P0.y, P0.z, 60000, 350);
  });
};
// ---------------------------------------------------------------- 조작 연결
const _dw = RT.driveWar;
RT.driveWar = function (p, v, inp, aim) {
  if (!v.d.ancient) return _dw(p, v, inp, aim);
  v.aimPt = aim; v._aimPt = aim;
  // 좌클릭: 눈 레이저 (누르고 있기)
  if (inp.f1 && !v.cpc && !v.doom && (v.eyeCd || 0) < RT.t) {
    v.eyeCd = RT.t + 0.08; v.eyeT = RT.t + 0.2;
    for (const side of ['eyeL', 'eyeR']) RT.eyeBeam(v, G.saurerPt(v, v.d, side), aim, 5000, 0);
  }
  const fp = p._mfPrev || [];
  if (inp.f2 && !fp[1]) RT.warMelee(v, 'claw', aim, p.id);
  if (inp.f3 && !fp[2]) RT.warSkill(v, 'c0', aim, p.id);
  p._mfPrev = [!!inp.f1, !!inp.f2, !!inp.f3];
};
const _wsk = RT.warSkill;
RT.warSkill = function (v, key, aim, by) {
  if (!v.d.ancient) return _wsk(v, key, aim, by);
  const sk = key === 'c0' ? 'tailsweep' : v.d.skills[key];
  if (sk === 'cpc') return RT.cpcStart(v, by, null);
  if (sk === 'doom') return RT.doomStart(v, by);
  if (sk === 'darktail') return RT.darkTail(v, aim || v.aimPt, by);
  return _wsk(v, key === 'c0' ? 'tailsweep' : key, aim, by);
};
const _aiw = RT.aiWar;
RT.aiWar = function (v, t, c, dist) {
  if (!v.d.ancient) return _aiw(v, t, c, dist);
  if (v.cpc || v.doom) return;
  if (dist < 900) { RT.warMelee(v, 'claw', [c.x, c.y, c.z], null); return; }
  if (dist > 2500 && !(v.cpcCd > RT.t) && Math.random() < 0.02) return RT.cpcStart(v, null, null);
  if (dist < 6000 && Math.random() < 0.01) return RT.darkTail(v, [c.x, c.y, c.z], null);
  if ((v.eyeCd || 0) < RT.t) { v.eyeCd = RT.t + 0.15; for (const side of ['eyeL', 'eyeR']) RT.eyeBeam(v, G.saurerPt(v, v.d, side), [c.x, c.y, c.z + (c.kind === 'v' ? c.d.H * 0.5 : 1)], 5000, 0); }
};
// 원거리 하전입자포 (다크 디멘션 앞에 쏴서 먼 곳으로)
RT.cpcRemote = function (p, a) {
  const h = p._e, v = h && h.veh;
  if (!v || !v.d.ancient) return '데스사우러 조종석에서만 사용할 수 있습니다.';
  if (RT.jamLeft(p)) return '📡 통신 교란 중';
  RT.cpcStart(v, p.id, { x: G.clamp(+a.x, 200, W().PW - 200), y: G.clamp(+a.y, 200, W().PH - 200) });
  if (v.cpc) { RT.fxAdd({ k: 'dsm', x: v.cpc.dark.x - 1500, y: v.cpc.dark.y, z: W().surface(v.cpc.dark.x, v.cpc.dark.y) + 1600, r: 300, yaw: 20.6 }); const m = G.saurerPt(v, v.d, 'mouth'); RT.fxAdd({ k: 'dsm', x: m.x + Math.cos(v.yaw) * 120, y: m.y + Math.sin(v.yaw) * 120, z: m.z, r: 200, yaw: 20.6 }); }
  return null;
};
RT.warGateMode = function (p) {
  const h = p._e, v = h && h.veh; if (!v || !v.d.war) return '워 메카에서만';
  v.gateMode = v.gateMode === 'flow' ? 'reflect' : 'flow';
  G.Net.notify(p.id, '🌑 다크 게이트: ' + (v.gateMode === 'flow' ? '흘려보내기 (적 공격을 다크 디멘션으로 삼킴)' : '반사 (쏜 쪽으로 되돌림)') + ' — L로 개방', 'info');
  return null;
};

// ================================================================ 데스사우러 추가 스킬 (숫자키 1~0, -, =)
const hostiles = (v, x, y, R, f) => { for (const e of RT.humans.concat(RT.vehicles)) { if (e.dead || e === v || e.podOf === v || (e.kind === 'h' && (e.veh || e.aboard)) || e.sat !== undefined || (e.d && e.d.mother)) continue; if (Math.abs(e.x - x) > R || Math.abs(e.y - y) > R) continue; const d = Math.hypot(e.x - x, e.y - y); if (d > R || !hostileTo(v, e)) continue; f(e, d); } };
const later = (v, dt, fn) => (v.ancQ = v.ancQ || []).push({ t: RT.t + dt, fn });
const aimOf = (v) => v.aimPt || [v.x + Math.cos(v.yaw) * 3000, v.y + Math.sin(v.yaw) * 3000, v.z];
const gnd = (x, y) => W().surface(x, y);
RT.ANC = {
  hand: { key: '1', name: '다크 핸드', desc: '손만 다크 디멘션으로 보내 조준 지점을 할퀴기', cd: 6, fn(v) { const [x, y] = aimOf(v), z = gnd(x, y); const yaw = Math.atan2(y - v.y, x - v.x); RT.fxAdd({ k: 'dsm', x, y, z: z + 250, r: 260, yaw: 11.4 }); later(v, 0.45, () => { RT.fxAdd({ k: 'dhand', x, y, z, r: 380, yaw }); ctxRun(v, () => hostiles(v, x, y, 380, (e, d) => { RT.damage(e, 230000 * (1 - d / 500), true, v.driver || v); if (!e.dead && e.kind === 'h') { e.air = true; e.vz = 25; } else if (!e.dead && e.d.kind !== 'static' && !e.d.war) { e.x += Math.cos(yaw) * 150; e.y += Math.sin(yaw) * 150; } })); }); } },
  grab: { key: '2', name: '다크 그랩', desc: '손을 순간이동시켜 적을 붙잡아 눈앞으로 끌고 와 짓누름', cd: 10, fn(v, by) { const [x, y] = aimOf(v); let best = null, bd = 600; hostiles(v, x, y, 600, (e, d) => { const w = e.kind === 'v' ? 0 : 50; if (d + w < bd && !(e.d && e.d.war)) { bd = d + w; best = e; } }); if (!best) return by && G.Net.notify(by, '붙잡을 적이 없습니다 (조준 지점 600m 이내)', 'bad'); RT.fxAdd({ k: 'dsm', x: best.x, y: best.y, z: best.z + 30, r: 120, yaw: 11 }); RT.fxAdd({ k: 'dhand', x: best.x, y: best.y, z: best.z, r: 150, yaw: 0 }); later(v, 0.7, () => { if (best.dead) return; const m = G.saurerPt(v, v.d, 'mouth'), fx0 = v.x + Math.cos(v.yaw) * v.d.L * 0.55, fy0 = v.y + Math.sin(v.yaw) * v.d.L * 0.55; RT.darkMove(best, fx0, fy0); best.stunT = RT.t + 5; RT.fxAdd({ k: 'dsm', x: fx0, y: fy0, z: best.z + 30, r: 150, yaw: 1 }); ctxRun(v, () => RT.damage(best, 160000, true, v.driver || v)); void m; if (by) G.Net.notify(by, '✊ ' + (best.d ? best.d.name : '적 병사') + '을(를) 끌어왔습니다', 'good'); }); } },
  rain: { key: '3', name: '다크 레인', desc: '하전입자포를 다크 디멘션에 쏴 조준 지역 상공에서 12갈래로 쏟아냄', cd: 25, fn(v) { const [x, y] = aimOf(v), oz = gnd(x, y) + 2200; RT.fxAdd({ k: 'dsm', x, y, z: oz, r: 500, yaw: 13.2 }); const tg = []; hostiles(v, x, y, 900, (e) => tg.push(e)); for (let i = 0; i < 12; i++) later(v, 0.6 + i * 0.16, () => { const a = Math.random() * 6.283, r = Math.random() * 700, e0 = tg[i % Math.max(1, tg.length)], tx = i % 2 === 0 && e0 && !e0.dead ? e0.x + G.rand(-60, 60) : x + Math.cos(a) * r, ty = i % 2 === 0 && e0 && !e0.dead ? e0.y + G.rand(-60, 60) : y + Math.sin(a) * r, tz = gnd(tx, ty); RT.fxAdd({ k: 'rainb', x: tx, y: ty, z: tz, r: Math.round(oz - tz), yaw: 0 }); ctxRun(v, () => RT.juggBlast(tx, ty, tz + 2, 260, 150000, v.driver || v, false)); RT.fxAdd({ k: 'cpch', x: tx, y: ty, z: tz, r: 260 }); }); } },
  eater: { key: '4', name: '다크 이터', desc: '조준 지점에 암흑 차원의 구멍을 열어 4초간 적과 공격을 빨아들인 뒤 붕괴', cd: 30, fn(v) { const [x, y] = aimOf(v), z = gnd(x, y) + 120; v.eater = { x, y, z, t: RT.t + 4 }; RT.fxAdd({ k: 'dbh', x, y, z, r: 900, yaw: 4 }); } },
  bind: { key: '5', name: '다크 바인드', desc: '적의 발밑에 암흑 차원을 열어 8초간 발을 묶고 통신 두절', cd: 18, fn(v) { const [x, y] = aimOf(v); RT.fxAdd({ k: 'dbind', x, y, z: gnd(x, y), r: 800 }); hostiles(v, x, y, 800, (e) => { e.stunT = Math.max(e.stunT || 0, RT.t + 8); e.jamT = Math.max(e.jamT || 0, RT.t + 30); if (e.kind === 'v') { e.spd = 0; e.vx = e.vy = 0; } e.tgt = null; RT.fxAdd({ k: 'dk', x: e.x, y: e.y, z: e.z, r: e.kind === 'v' ? Math.max(6, e.d.L * 0.5) : 3 }); }); } },
  step: { key: '6', name: '다크 스텝', desc: '조준 방향으로 1.5km 암흑 도약 (회피·돌진)', cd: 8, fn(v) { const [x, y] = aimOf(v), a = Math.atan2(y - v.y, x - v.x), tx = G.clamp(v.x + Math.cos(a) * 1500, 500, W().PW - 500), ty = G.clamp(v.y + Math.sin(a) * 1500, 500, W().PH - 500); RT.fxAdd({ k: 'dsm', x: v.x, y: v.y, z: v.z + v.d.H * 0.5, r: 700, yaw: 2 }); v.x = tx; v.y = ty; v.z = W().ground(tx, ty); v.vx = v.vy = 0; for (const h of RT.humans) if (h.veh === v) { h.x = tx; h.y = ty; h.z = v.z; } if (v.pods) RT.podPlace(v); RT.fxAdd({ k: 'dsm', x: tx, y: ty, z: v.z + v.d.H * 0.5, r: 700, yaw: 1 }); } },
  dome: { key: '7', name: '다크 돔', desc: '6초간 몸 주위를 암흑 차원으로 감싸 날아오는 모든 공격을 삼킴', cd: 28, fn(v) { v.domeT = RT.t + 6; RT.fxAdd({ k: 'ddome', x: v.x, y: v.y, z: v.z + v.d.H * 0.5, r: Math.round(v.d.L * 0.7), yaw: 6 }); } },
  disarm: { key: '8', name: '다크 디스암', desc: '조준 지역 적의 무기만 다크 디멘션으로 날려 20초간 무력화', cd: 22, fn(v) { const [x, y] = aimOf(v); RT.fxAdd({ k: 'dsm', x, y, z: gnd(x, y) + 80, r: 500, yaw: 0 }); hostiles(v, x, y, 1200, (e) => { if (e.kind === 'v') { e.mag = e.mag.map(() => 0); e.rl = e.rl.map(() => 20); } else { e.mag = 0; e.rl = 12; } RT.fxAdd({ k: 'dk', x: e.x, y: e.y, z: e.z + 3, r: 4 }); if (e.pid) G.Net.notify(e.pid, '🌑 무기가 다크 디멘션으로 사라졌습니다!', 'bad'); if (e.driver && e.driver.pid) G.Net.notify(e.driver.pid, '🌑 무장이 다크 디멘션으로 사라졌습니다! (20초)', 'bad'); }); } },
  quake: { key: '9', name: '지진 발구르기', desc: '거대한 발로 대지를 내리쳐 반경 1.8km 충격파', cd: 15, fn(v) { const z = W().ground(v.x, v.y); RT.fxAdd({ k: 'stomp', x: v.x, y: v.y, z: z + 1, r: 1800 }); RT.fxAdd({ k: 'quake', x: v.x, y: v.y, z, r: 1800 }); ctxRun(v, () => { hostiles(v, v.x, v.y, 1800, (e, d) => { if (e.kind === 'v' && e.d.kind === 'jet') return; RT.damage(e, 90000 * (1 - d / 2000), true, v.driver || v); e.stunT = Math.max(e.stunT || 0, RT.t + 3); if (!e.dead && e.kind === 'h') { e.air = true; e.vz = 18; } }); for (let i = 0; i < 10; i++) { const a = Math.random() * 6.283, r = 200 + Math.random() * 600, x = v.x + Math.cos(a) * r, y = v.y + Math.sin(a) * r, pr = G.S.provinces[W().provAt(x, y)]; if (!(pr && pr.owner >= 0 && RT.friendFac(v.fac, pr.owner))) RT.damageBuildings(x, y, W().ground(x, y), 40000, 120); } }); } },
  roar: { key: '0', name: '포효', desc: '고대병기의 포효 — 반경 3km 적은 공포·마비·통신 두절, 아군은 회복', cd: 35, fn(v) { RT.fxAdd({ k: 'roar', x: v.x, y: v.y, z: v.z + v.d.H * 0.9, r: 3000 }); hostiles(v, v.x, v.y, 3000, (e) => { e.stunT = Math.max(e.stunT || 0, RT.t + (e.kind === 'h' ? 6 : 3)); e.jamT = Math.max(e.jamT || 0, RT.t + 20); e.tgt = null; if (e.kind === 'h' && !e.pid) e.runT = 10; if (e.pid) G.Net.notify(e.pid, '😱 데스사우러의 포효! 몸이 굳었습니다', 'bad'); }); for (const e of RT.humans.concat(RT.vehicles)) { if (e.dead || Math.hypot(e.x - v.x, e.y - v.y) > 3000) continue; const f = e.kind === 'h' ? (e.pid ? (G.S.players[e.pid] || {}).nation : e.fac) : e.fac; if (f >= 0 && RT.friendFac(v.fac, f) && e !== v) e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.5); } } },
  missiles: { key: '-', name: '등 미사일 일제사격', desc: '등의 발사관에서 유도 미사일 40발', cd: 20, fn(v) { const [x, y, z] = aimOf(v); for (let i = 0; i < 40; i++) later(v, i * 0.05, () => { const o = G.saurerPt(v, v.d, 'fan'); RT.shoot(v, 'm_missile', o.x + G.rand(-60, 60), o.y + G.rand(-60, 60), o.z + 80, x - o.x + G.rand(-300, 300), y - o.y + G.rand(-300, 300), z - o.z + 600); const pr = RT.projs[RT.projs.length - 1]; pr.dmg = 9000; pr.splash = 25; pr.target = pr.target || RT.seek(pr, 'any', 4000); }); } },
  ring: { key: '=', name: '멸망의 고리', desc: '(가슴 코어가 열려 있을 때) 코어에서 붉은 멸망의 고리를 사방 2.5km로 방출', cd: 40, need: 'core', fn(v) { const c = G.warCore(v, v.d); RT.fxAdd({ k: 'ring', x: c.x, y: c.y, z: W().ground(v.x, v.y) + 30, r: 2500 }); for (let k = 0; k < 5; k++) later(v, 0.2 + k * 0.25, () => { const R0 = 500 * (k + 1); ctxRun(v, () => hostiles(v, v.x, v.y, R0, (e, d) => { if (d < R0 - 500) return; RT.damage(e, 280000, true, v.driver || v); })); }); } },
};
RT.ancSkill = function (p, a) {
  const h = p._e, v = h && h.veh;
  if (!v || !v.d.ancient) return '데스사우러 조종석에서만 사용할 수 있습니다.';
  const S = RT.ANC[a.sk]; if (!S) return null;
  if (v.cpc || v.doom) return '포격 중에는 사용할 수 없습니다.';
  if (v.stunT > RT.t && !v.cpc && !v.doom) return '마비 중';
  v.ancCd = v.ancCd || {};
  if ((v.ancCd[a.sk] || 0) > RT.t) return S.name + ' 재사용 대기 ' + Math.ceil(v.ancCd[a.sk] - RT.t) + '초';
  if (S.need === 'core' && !(v.coreOpenT > RT.t)) return '가슴 코어가 열려 있을 때만 (먼저 C: 멸망의 빛)';
  if (a.sk !== 'step' && a.sk !== 'quake' && a.sk !== 'roar' && a.sk !== 'dome' && a.sk !== 'ring' && RT.jamLeft(p) && 'hand grab rain eater bind disarm'.includes(a.sk)) return '📡 통신 교란 중 — 다크 디멘션 불가';
  v.ancCd[a.sk] = RT.t + S.cd;
  S.fn(v, p.id);
  G.Net.notify(p.id, '🦖 ' + S.name, 'info');
  return null;
};
RT.ancTick = function (v) {
  if (v.ancQ && v.ancQ.length) { const due = v.ancQ.filter((q) => RT.t >= q.t); v.ancQ = v.ancQ.filter((q) => RT.t < q.t); due.forEach((q) => { try { q.fn(); } catch (e) { /* 대상 소멸 */ } }); }
  if (v.eater) {
    const E = v.eater;
    for (const p of RT.projs) if (!p.dead && Math.hypot(p.x - E.x, p.y - E.y, p.z - E.z) < 900 && p.owner !== v) p.dead = true;
    hostiles(v, E.x, E.y, 900, (e, d) => { if (e.d && (e.d.war || e.d.kind === 'static')) return; const a = Math.atan2(E.y - e.y, E.x - e.x), m = Math.min(d, 40 / 30); e.x += Math.cos(a) * m; e.y += Math.sin(a) * m; if (e.kind === 'h') { e.stunT = RT.t + 0.2; } });
    if ((E.tk || 0) < RT.t) { E.tk = RT.t + 0.5; ctxRun(v, () => hostiles(v, E.x, E.y, 900, (e) => RT.damage(e, 15000, true, v.driver || v))); }
    if (RT.t >= E.t) { v.eater = null; RT.fxAdd({ k: 'cpch', x: E.x, y: E.y, z: E.z, r: 400 }); ctxRun(v, () => hostiles(v, E.x, E.y, 300, (e) => RT.damage(e, 320000, true, v.driver || v))); }
  }
  if (v.domeT > RT.t) { const R = v.d.L * 0.7, cz = v.z + v.d.H * 0.5; for (const p of RT.projs) { if (p.dead || p.owner === v || (p.owner && p.owner.podOf === v)) continue; if (Math.abs(p.x - v.x) > R || Math.abs(p.y - v.y) > R) continue; if (Math.hypot(p.x - v.x, p.y - v.y, p.z - cz) < R) { p.dead = true; if (Math.random() < 0.3) RT.fxAdd({ k: 'dk', x: p.x, y: p.y, z: p.z, r: 8 }); } } }
};
const _u4 = RT.update;
RT.update = function (dt) {
  _u4(dt);
  for (const v of RT.vehicles) {
    if (!v.d.ancient || v.dead) continue;
    if (v.cpc) RT.cpcTick(v, dt); else if (v.doom) RT.doomTick(v);
    if (v.dtPend) RT.darkTailTick(v);
    RT.ancTick(v);
  }
};
module.exports = RT;

};
__defs["server/rt5.js"] = function (module, exports, require) {
// 고대병기: 매드썬더 — 방어·근접 특화. 회전 드릴 뿔(방어막 즉시 파괴·마비) · 썬더 캐논 · 15초 돌진(피해 90% 감소) · 뿔 번개 · 다크 디멘션(뿔 순간이동)
// + 데스사우러·매드썬더 공용: 히트스캔 눈 레이저 (보이는 대로 맞음)
const RT = G.RT;
const W = () => G.World;
const Sim = G.Sim;

const hostileTo = (v, e) => { const att = v.driver || v; return RT.hostile(att, e) || (e.kind === 'v' && !e.driver && !e.ai && e.fac !== v.fac && e.fac !== null); };
const ctxRun = (v, f) => { const c0 = RT._dmgCtx; RT._dmgCtx = { msFac: v.fac }; try { return f(); } finally { RT._dmgCtx = c0; } };
const hostiles = (v, x, y, R, f) => { for (const e of RT.humans.concat(RT.vehicles)) { if (e.dead || e === v || e.podOf === v || (e.kind === 'h' && (e.veh || e.aboard)) || e.sat !== undefined || (e.d && e.d.mother)) continue; if (Math.abs(e.x - x) > R + 200 || Math.abs(e.y - y) > R + 200) continue; const d = Math.hypot(e.x - x, e.y - y) - (e.kind === 'v' ? Math.max(e.d.L, e.d.W) * 0.35 : 0); if (d > R || !hostileTo(v, e)) continue; f(e, Math.max(0, d)); } };
const later = (v, dt, fn) => (v.ancQ = v.ancQ || []).push({ t: RT.t + dt, fn });
const aimOf = (v) => v.aimPt || [v.x + Math.cos(v.yaw) * 3000, v.y + Math.sin(v.yaw) * 3000, v.z];
const gnd = (x, y) => W().surface(x, y);
const P = (v, part) => G.madPt(v, v.d, part);
const say = (by, msg, k) => by && G.Net.notify(by, msg, k || 'info');

// ---------------------------------------------------------------- 히트스캔 눈 레이저 (데스사우러·매드썬더)
// 조준점까지 곧은 광선 — 지형·건물에서 멈추고, 선 위의 적은 모두 맞음. 굵은 광선 효과가 매 발사마다 보임
RT.eyeBeam = function (v, o, aim, dmg, col) {
  const dx = aim[0] - o.x, dy = aim[1] - o.y, dz = aim[2] - o.z, dist = Math.hypot(dx, dy, dz) || 1;
  // 조준점이 사거리 안이면 정확히 조준점까지 (눈과 조준선 사이 작은 언덕에 막혀 빗나가지 않게), 허공이면 9km까지
  const e = dist < 9000 ? { x: aim[0] + (dx / dist) * 25, y: aim[1] + (dy / dist) * 25, z: aim[2] + (dz / dist) * 25 } : RT.beamEnd(o.x, o.y, o.z, dx, dy, dz, 9000);
  ctxRun(v, () => RT.beamSweep(v, o, e, 16, dmg));
  if (e.z < 12000 && Math.hypot(e.x - o.x, e.y - o.y, e.z - o.z) < 8990) RT.damageBuildings(e.x, e.y, e.z, dmg * 0.05, 12);
  RT.fxAdd({ k: 'eyeb', x: Math.round(o.x), y: Math.round(o.y), z: Math.round(o.z), r: Math.round(e.x) + ',' + Math.round(e.y) + ',' + Math.round(e.z), yaw: col || 0 });
};

// ---------------------------------------------------------------- 드릴 뿔 타격: 방어막 즉시 파괴 · 마비 · 큰 피해
RT.madHornHit = function (v, x, y, z, R, dmg, stun, face, brk, by) {
  let n = 0, nSh = 0;
  const att = v.driver || v;
  ctxRun(v, () => {
    hostiles(v, x, y, R, (e, d) => {
      if (Math.abs(e.z - z) > R + (e.kind === 'v' ? e.d.H : 0) + 60) return;
      if (brk) {
        if ((e.sh && e.sh.hp > 0) || e.shUp || e.reflectT > RT.t || e.domeT > RT.t || e.revT > RT.t) nSh++;
        if (e.sh) { e.sh.hp = 0; e.sh.brokeT = RT.t + 25; RT.fxAdd({ k: 'shx', x: e.x, y: e.y, z: e.z + 2, r: 4, yaw: e.sh.tier || 0 }); }
        e.shUp = false; e.reflectT = 0; e.domeT = 0; e.revT = 0; // 에너지 쉴드 · 다크 게이트 · 다크 돔 · 리볼빙 실드까지 파괴
      }
      RT.damage(e, dmg * (1 - (d / (R + 1)) * 0.4), true, att); n++;
      if (e.dead) return;
      e.stunT = Math.max(e.stunT || 0, RT.t + stun); e.tgt = null;
      if (e.kind === 'h') { e.air = true; e.vz = 22; e.x += Math.cos(face) * 25; e.y += Math.sin(face) * 25; }
      else if (e.d.kind !== 'static' && !e.d.mother && !e.d.war) { e.x += Math.cos(face) * 90; e.y += Math.sin(face) * 90; if (e.d.kind === 'ship') e.spd *= 0.2; }
    });
    if (brk) { // 기지·도시 방어막도 뿔에 닿으면 즉시 해제
      let off = 0;
      for (const D of RT.domeList.slice()) if (Math.hypot(D.c.px - x, D.c.py - y) < R + D.R && !RT.friendFac(v.fac, D.n.id)) { if (D.n.domes) D.n.domes[D.pid] = 0; RT.domeOff[D.n.id + ':' + D.pid] = RT.t + 120; RT.fxAdd({ k: 'domex', x: D.c.px, y: D.c.py, z: D.c.elev, r: D.R, yaw: D.tier }); off++; }
      if (off) { RT.domeList = RT.domeList.filter((D) => !RT.domeIsOff(D.n.id, D.pid)); if (G.Net.pushAll) G.Net.pushAll(); say(by, '🦏 드릴 뿔이 방어막 ' + off + '개를 뚫었습니다!', 'good'); }
    }
    if (z < 12000) RT.damageBuildings(x, y, z, dmg * 0.08, R * 0.6);
  });
  RT.fxAdd({ k: 'mhorn', x: Math.round(x), y: Math.round(y), z: Math.round(z), r: Math.round(R), yaw: face });
  if (nSh) say(by, '🦏 방어막 ' + nSh + '개 즉시 파괴 · 마비 ' + stun.toFixed(1) + '초', 'good');
  return n;
};
const hornPt = (v) => P(v, 'horn');
RT.madHorn = function (v, aim, by) {
  if ((v.hornCd || 0) > RT.t) return;
  v.hornCd = RT.t + 0.9; v.hornT = RT.t + 0.5;
  const rpm = v.rpm || 0, h = hornPt(v), face = v.yaw;
  RT.madHornHit(v, h.x, h.y, h.z, 280 + rpm * 50, 120000 * (1 + rpm * 0.8), 1.2 + rpm * 1.3, face, rpm >= 1, by);
};
RT.madCannon = function (v, aim, side) {
  const o = P(v, side), pr0 = RT.projs.length;
  RT.shoot(v, 'w_mcan', o.x, o.y, o.z, aim[0] - o.x, aim[1] - o.y, aim[2] - o.z);
  for (let i = pr0; i < RT.projs.length; i++) { const pr = RT.projs[i]; pr.owner = v; pr.fac = v.fac; pr.grav = 0; pr.dmg = 260000; pr.splash = 380; pr.madC = true; }
  v.canT = RT.t + 0.25;
  RT.fxAdd({ k: 'jx', x: o.x, y: o.y, z: o.z, r: 40 });
};
// 뿔 번개: 뿔 끝 → 조준 지점 주변 적에게 연쇄 (최대 8)
RT.madBolt = function (v, aim, by) {
  if ((v.boltCd || 0) > RT.t) return say(by, '뿔 번개 재충전 ' + Math.ceil(v.boltCd - RT.t) + '초', 'bad');
  v.boltCd = RT.t + 9; v.boltT = RT.t + 1;
  const list = []; hostiles(v, aim[0], aim[1], 900, (e, d) => list.push([e, d])); list.sort((a, b) => a[1] - b[1]);
  let from = P(v, Math.random() < 0.5 ? 'hornL' : 'hornR');
  const tg = list.slice(0, 8).map((q) => q[0]);
  if (!tg.length) { const e = RT.beamEnd(from.x, from.y, from.z, aim[0] - from.x, aim[1] - from.y, aim[2] - from.z, 9000); RT.fxAdd({ k: 'mbolt', x: Math.round(from.x), y: Math.round(from.y), z: Math.round(from.z), r: Math.round(e.x) + ',' + Math.round(e.y) + ',' + Math.round(e.z) }); ctxRun(v, () => RT.juggBlast(e.x, e.y, e.z, 200, 60000, v.driver || v, false)); return; }
  ctxRun(v, () => tg.forEach((e, i) => {
    const ez = e.z + (e.kind === 'v' ? e.d.H * 0.5 : 1);
    RT.fxAdd({ k: 'mbolt', x: Math.round(from.x), y: Math.round(from.y), z: Math.round(from.z), r: Math.round(e.x) + ',' + Math.round(e.y) + ',' + Math.round(ez), yaw: i });
    if (e.sh) { e.sh.hp = 0; e.sh.brokeT = RT.t + 20; } e.shUp = false;
    RT.damage(e, 120000, true, v.driver || v);
    if (!e.dead) { e.stunT = Math.max(e.stunT || 0, RT.t + 4); e.jamT = Math.max(e.jamT || 0, RT.t + 30); e.tgt = null; if (e.d && e.d.kind === 'jet' && e.ai && !e.driver) e.crash = Math.max(e.crash || 0, 5); }
    from = { x: e.x, y: e.y, z: ez };
  }));
  say(by, '⚡ 뿔 번개 — ' + tg.length + '대상 감전 · 마비 4초 · 통신 두절', 'good');
};
RT.madRush = function (v, by, dur, free) {
  if (!free && (v.rushCd || 0) > RT.t) return say(by, '드릴 돌진 재충전 ' + Math.ceil(v.rushCd - RT.t) + '초', 'bad');
  if (!free) v.rushCd = RT.t + 45;
  v.rushT = RT.t + (dur || 15); v.rush0 = RT.t; v.rpm = 3;
  RT.fxAdd({ k: 'roar', x: v.x, y: v.y, z: v.z + v.d.H * 0.6, r: 1500 });
  say(by, '🦏 드릴 돌진! ' + (dur || 15) + '초 — 받는 피해 90% 감소 · 앞을 가로막는 모든 것을 뚫는다 (조준 방향으로 조향)', 'major');
  if (!free) Sim.log('🦏 매드썬더가 돌진을 시작했습니다!', 'major', Sim.alive().map((x) => x.id));
};

// ---------------------------------------------------------------- 숫자키 스킬 12종
RT.MAD = {
  dhorn: { key: '1', name: '다크 혼', desc: '드릴 뿔만 다크 디멘션으로 보내 조준 지점을 꿰뚫음 (방어막 파괴·마비 5초)', cd: 7, fn(v, by) { const [x, y] = aimOf(v), z = gnd(x, y); if (Math.hypot(x - v.x, y - v.y) > 20000) return say(by, '너무 멉니다 (20km 이내)', 'bad'), true; const face = Math.atan2(y - v.y, x - v.x), h = hornPt(v); RT.fxAdd({ k: 'dsm', x: h.x, y: h.y, z: h.z, r: 220, yaw: 11.8 }); RT.fxAdd({ k: 'dsm', x: x - Math.cos(face) * 250, y: y - Math.sin(face) * 250, z: z + 140, r: 260, yaw: 11.8 }); later(v, 0.5, () => { RT.fxAdd({ k: 'mhornx', x, y, z: z + 140, r: 420, yaw: face }); RT.madHornHit(v, x, y, z + 60, 450, 320000 * (1 + (v.rpm || 0) * 0.25), 5, face, true, by); }); } },
  step: { key: '2', name: '다크 스텝', desc: '조준 방향으로 1.5km 암흑 도약', cd: 8, fn(v) { RT.ANC.step.fn(v); } },
  salvo: { key: '3', name: '썬더 캐논 일제사격', desc: '등의 썬더 캐논 16발을 조준 지역에 퍼부음 (한 발이 저거넛 캐논 이상)', cd: 18, fn(v) { const [x, y, z] = aimOf(v); for (let i = 0; i < 16; i++) later(v, i * 0.14, () => RT.madCannon(v, [x + G.rand(-450, 450), y + G.rand(-450, 450), z], i % 2 ? 'canL' : 'canR')); } },
  field: { key: '4', name: '썬더 필드', desc: '8초간 몸 주위 1km에 전기장 — 적 감전·마비, 날아오는 공격 소멸', cd: 25, fn(v) { v.fieldT = RT.t + 8; } },
  revolve: { key: '5', name: '리볼빙 실드', desc: '10초간 정면 실드 — 앞에서 오는 모든 공격(하전입자포 포함)을 막고 실탄은 되돌려 보냄', cd: 30, fn(v) { v.revT = RT.t + 10; } },
  fort: { key: '6', name: '이동 요새', desc: '20초간 다리를 고정 — 받는 피해 70% 감소, 캐논 자동 포격, 주변 아군 회복·보급', cd: 45, fn(v) { v.fortT = RT.t + 20; v.fortP = [v.x, v.y]; RT.fxAdd({ k: 'stomp', x: v.x, y: v.y, z: v.z + 1, r: 900 }); } },
  deploy: { key: '7', name: '부대 출격', desc: '내부 기지에서 병사 16명 · 저거넛 메카 2 · 반중력 함선 2 출격', cd: 60, fn(v, by) { const n = v.fac >= 0 ? G.S.nations[v.fac] : null, h = P(v, 'hatch'), aim = aimOf(v); RT.fxAdd({ k: 'hj', x: h.x, y: h.y, z: h.z, r: 120, yaw: 3 }); for (let i = 0; i < 16; i++) { const x = h.x + G.rand(-120, 120), y = h.y + G.rand(-120, 120); const g = n ? RT.spawnSoldier(n, x, y, {}) : RT.mkHuman('soldier', x, y, v.fac, 'rifle'); g.z = W().ground(x, y); g.front = true; g.objective = { x: aim[0], y: aim[1] }; g.madOf = v; } for (let i = 0; i < 2; i++) { const m = RT.mkVehicle('juggmech', h.x + (i ? 150 : -150), h.y, v.yaw, v.fac, 'aa', n); m.ai = 'mil'; m.objective = { x: aim[0], y: aim[1] }; m.madOf = v; } for (let i = 0; i < 2; i++) { const sh = RT.mkVehicle('gravcorvette', h.x, h.y + (i ? 200 : -200), v.yaw, v.fac, 'aa', n); sh.ai = 'mil'; sh.alt = 300; sh.z = W().surface(h.x, h.y) + 300; sh.objective = { x: aim[0], y: aim[1] }; sh.side = i ? 1 : -1; sh.madOf = v; } say(by, '🪖 내부 기지에서 부대가 출격했습니다 (조준 지점으로 진격)', 'good'); } },
  quake: { key: '8', name: '지진 돌격', desc: '앞으로 내달리며 대지를 내리찍어 1.8km 충격파', cd: 15, fn(v) { const a = v.yaw; v.x = G.clamp(v.x + Math.cos(a) * 300, 500, W().PW - 500); v.y = G.clamp(v.y + Math.sin(a) * 300, 500, W().PH - 500); v.z = W().ground(v.x, v.y); for (const h of RT.humans) if (h.veh === v) { h.x = v.x; h.y = v.y; h.z = v.z; } if (v.pods) RT.podPlace(v); RT.ANC.quake.fn(v); } },
  dome: { key: '9', name: '다크 돔', desc: '6초간 몸 주위를 암흑 차원으로 감싸 날아오는 모든 공격을 삼킴', cd: 28, fn(v) { RT.ANC.dome.fn(v); } },
  roar: { key: '0', name: '썬더 로어', desc: '반경 3km 적 마비·통신 두절, 아군 회복', cd: 35, fn(v) { RT.fxAdd({ k: 'roar', x: v.x, y: v.y, z: v.z + v.d.H * 0.6, r: 3000 }); RT.fxAdd({ k: 'mfield', x: v.x, y: v.y, z: v.z + v.d.H * 0.5, r: 1500 }); hostiles(v, v.x, v.y, 3000, (e) => { e.stunT = Math.max(e.stunT || 0, RT.t + (e.kind === 'h' ? 6 : 3)); e.jamT = Math.max(e.jamT || 0, RT.t + 20); e.tgt = null; if (e.pid) G.Net.notify(e.pid, '⚡ 매드썬더의 포효! 몸이 굳었습니다', 'bad'); }); for (const e of RT.humans.concat(RT.vehicles)) { if (e.dead || e === v || Math.hypot(e.x - v.x, e.y - v.y) > 3000 || !(e.fac === v.fac || (e.fac >= 0 && v.fac >= 0 && Sim.allied(e.fac, v.fac)))) continue; e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.3); } } },
  upper: { key: '-', name: '드릴 어퍼', desc: '회전 뿔을 치켜올려 앞쪽 900m의 적을 하늘로 띄움 (마비 4초)', cd: 14, fn(v, by) { const face = v.yaw; RT.fxAdd({ k: 'mupper', x: v.x + Math.cos(face) * v.d.L * 0.7, y: v.y + Math.sin(face) * v.d.L * 0.7, z: v.z, r: 900, yaw: face }); v.hornT = RT.t + 0.8; let n = 0; ctxRun(v, () => hostiles(v, v.x, v.y, 900 + v.d.L * 0.5, (e) => { if (Math.abs(G.angNorm(Math.atan2(e.y - v.y, e.x - v.x) - face)) > 0.8) return; RT.damage(e, 150000, true, v.driver || v); n++; if (e.dead) return; e.stunT = Math.max(e.stunT || 0, RT.t + 4); if (e.sh) e.sh.hp = 0; e.shUp = false; if (e.kind === 'h') { e.air = true; e.vz = 45; } else if (e.d.kind !== 'static' && !e.d.war && !e.d.mother) { e.z += 180; e.vz = 40; if (e.d.kind === 'ground' || e.d.kind === 'mech') e.air = true; } })); say(by, '🌀 드릴 어퍼 — ' + n + '대상을 띄웠습니다', 'good'); } },
  drush: { key: '=', name: '다크 러쉬', desc: '다크 디멘션으로 조준 지점(8km 이내)에 뛰어들어 그대로 6초 돌진', cd: 35, fn(v, by) { const [x, y] = aimOf(v); const dd = Math.hypot(x - v.x, y - v.y); if (dd > 8000) return say(by, '너무 멉니다 (8km 이내)', 'bad'), true; const face = Math.atan2(y - v.y, x - v.x), R = Math.round(Math.max(v.d.L, v.d.W) * 0.6); const f0 = { x: v.x + Math.cos(face) * v.d.L * 0.6, y: v.y + Math.sin(face) * v.d.L * 0.6 }; RT.fxAdd({ k: 'dsm', x: f0.x, y: f0.y, z: v.z + v.d.H * 0.5, r: R, yaw: 11.2 }); const tx = G.clamp(x - Math.cos(face) * 600, 500, W().PW - 500), ty = G.clamp(y - Math.sin(face) * 600, 500, W().PH - 500); RT.fxAdd({ k: 'dsm', x: tx, y: ty, z: W().ground(tx, ty) + v.d.H * 0.5, r: R, yaw: 11.2 }); v.yaw = face; later(v, 0.7, () => { v.x = tx; v.y = ty; v.z = W().ground(tx, ty); v.vx = v.vy = 0; for (const h of RT.humans) if (h.veh === v) { h.x = tx; h.y = ty; h.z = v.z; } if (v.pods) RT.podPlace(v); RT.madRush(v, by, 6, true); }); } },
};

// ---------------------------------------------------------------- 조작 연결 (데스사우러 처리보다 먼저)
const _dw5 = RT.driveWar;
RT.driveWar = function (p, v, inp, aim) {
  if (!v.d.mad) return _dw5(p, v, inp, aim);
  v.aimPt = aim; v._aimPt = aim;
  if (inp.f1 && (v.eyeCd || 0) < RT.t) { v.eyeCd = RT.t + 0.08; v.eyeT = RT.t + 0.2; for (const s of ['eyeL', 'eyeR']) RT.eyeBeam(v, P(v, s), aim, 4500, 1); }
  const fp = p._mfPrev || [];
  if (inp.f2) RT.madHorn(v, aim, p.id);
  if (inp.f3 && (v.canCd || 0) < RT.t) { v.canCd = RT.t + 0.65; v.canSide = !v.canSide; RT.madCannon(v, aim, v.canSide ? 'canL' : 'canR'); }
  p._mfPrev = [!!inp.f1, !!inp.f2, !!inp.f3]; void fp;
};
const _wsk5 = RT.warSkill;
RT.warSkill = function (v, key, aim, by) {
  if (!v.d.mad) return _wsk5(v, key, aim, by);
  const sk = v.d.skills[key];
  if (sk === 'rpm') { v.rpm = ((v.rpm || 0) + 1) % 4; RT.fxAdd({ k: 'mhorn', x: hornPt(v).x, y: hornPt(v).y, z: hornPt(v).z, r: 60 + v.rpm * 30, yaw: v.yaw }); return say(by, '🦏 드릴 뿔 회전 ' + ['정지', '저속 (방어막 파괴)', '중속', '최고속 — 닿기만 해도 갈아버림'][v.rpm] + ' (' + v.rpm + '/3)', 'info'); }
  if (sk === 'rush') return RT.madRush(v, by);
  if (sk === 'bolt') return RT.madBolt(v, aim || aimOf(v), by);
};
const _aiw5 = RT.aiWar;
RT.aiWar = function (v, t, c, dist) {
  if (!v.d.mad) return _aiw5(v, t, c, dist);
  v.rpm = Math.max(v.rpm || 0, 2);
  const aim = [c.x, c.y, c.z + (c.kind === 'v' ? c.d.H * 0.5 : 1)];
  v.aimPt = aim;
  if (dist < 900) RT.madHorn(v, aim, null);
  if (!(v.rushT > RT.t) && !(v.rushCd > RT.t) && dist > 1200 && dist < 6000 && Math.random() < 0.01) RT.madRush(v, null);
  if (dist < 7000 && !(v.boltCd > RT.t) && Math.random() < 0.02) RT.madBolt(v, aim, null);
  if ((v.canCd || 0) < RT.t && dist < 15000) { v.canCd = RT.t + 1.6; v.canSide = !v.canSide; RT.madCannon(v, aim, v.canSide ? 'canL' : 'canR'); }
  if ((v.eyeCd || 0) < RT.t && dist < 8500) { v.eyeCd = RT.t + 0.15; for (const s of ['eyeL', 'eyeR']) RT.eyeBeam(v, P(v, s), aim, 4500, 1); }
  if (v.hp < v.maxHp * 0.6 && !(v.revT > RT.t) && Math.random() < 0.01) { v.ancCd = v.ancCd || {}; if (!(v.ancCd.revolve > RT.t)) { v.ancCd.revolve = RT.t + 30; v.revT = RT.t + 10; } }
};
const _anc5 = RT.ancSkill;
RT.ancSkill = function (p, a) {
  const h = p._e, v = h && h.veh;
  if (!v || !v.d.mad) return _anc5(p, a);
  const S = RT.MAD[a.sk]; if (!S) return null;
  v.ancCd = v.ancCd || {};
  if ((v.ancCd[a.sk] || 0) > RT.t) return S.name + ' 재사용 대기 ' + Math.ceil(v.ancCd[a.sk] - RT.t) + '초';
  if ((a.sk === 'dhorn' || a.sk === 'drush' || a.sk === 'step') && RT.jamLeft(p)) return '📡 통신 교란 중 — 다크 디멘션 불가';
  if (S.fn(v, p.id) === true) return null;
  v.ancCd[a.sk] = RT.t + S.cd;
  G.Net.notify(p.id, '🦏 ' + S.name, 'info');
  return null;
};
const _cpcR5 = RT.cpcRemote;
RT.cpcRemote = function (p, a) { const h = p._e, v = h && h.veh; if (v && v.d.mad) return '매드썬더에는 하전입자포가 없습니다 (1: 다크 혼으로 원거리 공격)'; return _cpcR5(p, a); };

// ---------------------------------------------------------------- 피해: 약점 코어 ×3 · 그 외 두꺼운 장갑 · 돌진 90% 감소 · 이동 요새 70% 감소 · 리볼빙 실드 정면 차단
const _wcd5 = RT.warCoreDmg;
RT.warCoreDmg = function (v, dmg, att) {
  if (!v.d.mad) return _wcd5(v, dmg, att);
  const C0 = RT._dmgCtx;
  let src = C0 && C0.x !== undefined ? C0 : null;
  if (!src && att && att.x !== undefined && att !== v) src = att.veh || att;
  if (v.revT > RT.t && src && Math.abs(G.angNorm(Math.atan2(src.y - v.y, src.x - v.x) - v.yaw)) < 1.3 && Math.hypot(src.x - v.x, src.y - v.y) > v.d.L * 0.3) {
    if (!(v._revFx > RT.t)) { v._revFx = RT.t + 0.15; const f = { x: v.x + Math.cos(v.yaw) * v.d.L * 0.75, y: v.y + Math.sin(v.yaw) * v.d.L * 0.75 }; RT.fxAdd({ k: 'rfl', x: f.x, y: f.y, z: v.z + v.d.H * 0.5, r: 60 }); }
    return 0;
  }
  const c = G.warCore(v, v.d);
  let core = false;
  if (src) core = Math.hypot(src.x - c.x, src.y - c.y) < c.r + (C0 && C0.jugg ? 40 : 0) && (src.z === undefined || Math.abs(src.z - c.z) < c.r * 1.6);
  let k = core ? 3 : 0.2;
  if (core) { v.coreHitT = RT.t + 0.5; if (!(v._coreFx > RT.t)) { v._coreFx = RT.t + 0.3; RT.fxAdd({ k: 'rfl', x: c.x, y: c.y, z: c.z, r: 40 }); } if (v.driver && v.driver.pid && !(v._coreWarn > RT.t)) { v._coreWarn = RT.t + 3; G.Net.notify(v.driver.pid, '⚠ 등 코어(약점) 피격! 피해 ×3', 'bad'); } }
  if (v.rushT > RT.t) k *= 0.1;
  if (v.fortT > RT.t) k *= 0.3;
  return dmg * k;
};

// ---------------------------------------------------------------- 매 틱
RT.madTick = function (v, dt) {
  const t = RT.t;
  // 돌진: 조준 방향으로 조향하며 질주, 앞의 모든 것을 뚫음
  if (v.rushT > t) {
    const aim = v.aimPt; if (aim) v.yaw += G.clamp(G.angNorm(Math.atan2(aim[1] - v.y, aim[0] - v.x) - v.yaw), -0.6 * dt, 0.6 * dt);
    // 점점 빨라짐: 2초 만에 정격의 3배 → 10배 (시속 2,000km 이상), 멈추지 않고 계속 돌진
    const el = t - (v.rush0 || t), sp = v.d.speed * (3 + 7 * G.clamp(el / 2.5, 0, 1)), nx = G.clamp(v.x + Math.cos(v.yaw) * sp * dt, 600, W().PW - 600), ny = G.clamp(v.y + Math.sin(v.yaw) * sp * dt, 600, W().PH - 600);
    // 지도 끝에 닿으면 멈추지 않고 안쪽으로 크게 선회하며 계속 돌진
    const ex = v.x + Math.cos(v.yaw) * sp * 1.5, ey = v.y + Math.sin(v.yaw) * sp * 1.5;
    if (ex < 1500 || ey < 1500 || ex > W().PW - 1500 || ey > W().PH - 1500) v.yaw += G.clamp(G.angNorm(Math.atan2(W().PH / 2 - v.y, W().PW / 2 - v.x) - v.yaw), -2.5 * dt, 2.5 * dt);
    if (v.z < 12000) { v.x = nx; v.y = ny; v.z = W().ground(nx, ny); } else { v.x = nx; v.y = ny; }
    v.spd = sp; v.rpm = 3;
    for (const h of RT.humans) if (h.veh === v) { h.x = v.x; h.y = v.y; h.z = v.z; }
    if (v.pods) RT.podPlace(v);
    if ((v.rushTk || 0) < t) {
      v.rushTk = t + 0.12;
      const h = hornPt(v);
      RT.madHornHit(v, h.x, h.y, h.z, 420, 200000, 3, v.yaw, true, v.driver && v.driver.pid);
      ctxRun(v, () => hostiles(v, v.x, v.y, v.d.L * 0.55, (e) => { RT.damage(e, 60000, true, v.driver || v); if (!e.dead && e.kind === 'v' && e.d.kind !== 'static' && !e.d.war && !e.d.mother) { const a = Math.atan2(e.y - v.y, e.x - v.x); e.x += Math.cos(a) * 150; e.y += Math.sin(a) * 150; } }));
      if (v.z < 12000) RT.damageBuildings(h.x, h.y, v.z + 50, 80000, 380);
      RT.fxAdd({ k: 'stomp', x: v.x, y: v.y, z: v.z + 1, r: 500 });
    }
  } else if (v.rushT && v.rushT <= t) { v.rushT = 0; v.spd = 0; if (v.driver && v.driver.pid) G.Net.notify(v.driver.pid, '🦏 돌진 종료', 'info'); }
  // 최고속 회전 뿔: 닿기만 해도 갈아버림
  if ((v.rpm || 0) >= 3 && !(v.rushT > t) && (v.grindTk || 0) < t) { v.grindTk = t + 0.4; const h = hornPt(v); ctxRun(v, () => hostiles(v, h.x, h.y, 200, (e) => { if (Math.abs(e.z - h.z) > 300) return; RT.damage(e, 40000, true, v.driver || v); if (e.sh) e.sh.hp = 0; e.shUp = false; })); }
  // 이동 요새: 제자리 고정 · 자동 포격 · 아군 회복·보급
  if (v.fortT > t) {
    if (v.fortP) { v.x = v.fortP[0]; v.y = v.fortP[1]; v.spd = 0; v.vx = v.vy = 0; }
    if ((v.fortTk || 0) < t) {
      v.fortTk = t + 1.1;
      let best = null, bd = 12000; hostiles(v, v.x, v.y, 12000, (e, d) => { if (d < bd && (e.kind === 'v' || d < 3000)) { bd = d; best = e; } });
      if (best) { v.canSide = !v.canSide; RT.madCannon(v, [best.x, best.y, best.z + (best.kind === 'v' ? best.d.H * 0.5 : 1)], v.canSide ? 'canL' : 'canR'); }
      for (const e of RT.humans.concat(RT.vehicles)) {
        if (e.dead || e === v || e.podOf === v || (e.d && e.d.war) || Math.abs(e.x - v.x) > 1500 || Math.abs(e.y - v.y) > 1500 || !(e.fac === v.fac || (e.fac >= 0 && v.fac >= 0 && Sim.allied(e.fac, v.fac)))) continue;
        e.hp = Math.min(e.maxHp, e.hp + e.maxHp * (e.kind === 'h' ? 0.05 : 0.025));
        if (e.kind === 'v' && e.rl) e.rl = e.rl.map(() => 0);
      }
      RT.fxAdd({ k: 'mfort', x: v.x, y: v.y, z: v.z + 2, r: 1500 });
    }
  } else if (v.fortP) v.fortP = null;
  // 썬더 필드
  if (v.fieldT > t && (v.fieldTk || 0) < t) {
    v.fieldTk = t + 0.4;
    const R = 1000, cz = v.z + v.d.H * 0.5;
    ctxRun(v, () => hostiles(v, v.x, v.y, R, (e) => { RT.damage(e, 35000, true, v.driver || v); if (!e.dead) { e.stunT = Math.max(e.stunT || 0, t + 1); e.jamT = Math.max(e.jamT || 0, t + 10); } }));
    for (const p of RT.projs) { if (p.dead || p.owner === v || (p.owner && p.owner.podOf === v) || Math.abs(p.x - v.x) > R || Math.abs(p.y - v.y) > R) continue; if (Math.hypot(p.x - v.x, p.y - v.y, p.z - cz) < R && p.owner && hostileTo(v, p.owner.kind ? p.owner : v)) { p.dead = true; if (Math.random() < 0.3) RT.fxAdd({ k: 'mbolt', x: Math.round(v.x), y: Math.round(v.y), z: Math.round(cz), r: Math.round(p.x) + ',' + Math.round(p.y) + ',' + Math.round(p.z), yaw: 9 }); } }
    RT.fxAdd({ k: 'mfield', x: v.x, y: v.y, z: cz, r: R });
  }
  // 리볼빙 실드: 정면 실탄 반사
  if (v.revT > t) RT.reflectProjs(v, v.yaw, v.d.L * 0.95, 1.3, false);
  // 스냅샷 (vehicle[18]): [회전 단계, 돌진, 실드, 요새, 필드, 뿔 공격, 캐논 발사, 번개]
  v.cpcSnap = [v.rpm || 0, v.rushT > t ? 1 : 0, v.revT > t ? 1 : 0, v.fortT > t ? 1 : 0, v.fieldT > t ? 1 : 0, v.hornT > t ? 1 : 0, v.canT > t ? 1 : 0, v.boltT > t ? 1 : 0];
};
const _u5 = RT.update;
RT.update = function (dt) {
  _u5(dt);
  for (const v of RT.vehicles) if (v.d.mad && !v.dead) RT.madTick(v, dt);
};
module.exports = RT;

// ============================================================ 매드썬더 내부: 고대 최강국의 지하 기지 — 잠든 고대 병기
// 처음 들어가면 미로 곳곳에 고대 병기를 '잠든 상태'(행동 정지)로 배치. 적이 다가오거나 공격하면 깨어나 덮친다.
RT.madArsenal = function (v, slot) {
  v.madArsenal = true;
  const R = G.dsiRect(slot), M = G.madMaze(slot), n = v.fac >= 0 ? G.S.nations[v.fac] : null;
  const cells = []; for (let i = 0; i < M.nx; i++) for (let j = 0; j < M.ny; j++) if (M.dist[i][j] >= 4 && !(i === M.far[0] && j === M.far[1])) cells.push([i, j]);
  // 깊은 곳일수록 강한 병기
  cells.sort((a, b) => M.dist[a[0]][a[1]] - M.dist[b[0]][b[1]]);
  const pick = (lo, hi) => { const a = cells[Math.floor(G.rand(lo, hi) * (cells.length - 1))]; const c = M.cc(a[0], a[1]); return { x: c.x + G.rand(-60, 60), y: c.y + G.rand(-60, 60) }; };
  const sleepV = (vt, lo, hi, f) => { const p = pick(lo, hi); const o = RT.mkVehicle(vt, p.x, p.y, G.rand(0, 6.28), v.fac, 'aa', n); o.z = R.z; o.dsiOf = v; o.keep = true; o.ai = 'mil'; o.sleep = true; o.stunT = 1e12; o.madOrig = true; if (f) f(o); return o; };
  for (let k = 0; k < 8; k++) sleepV('gravtank', 0, 0.5);
  for (let k = 0; k < 6; k++) sleepV('warmech', 0.2, 0.8);
  for (let k = 0; k < 4; k++) sleepV('gravmech', 0.4, 0.95);
  for (let k = 0; k < 5; k++) sleepV('juggmech', 0.55, 1);
  for (let k = 0; k < 3; k++) sleepV('gravcorvette', 0.3, 1, (o) => { o.alt = 180; o.z = R.z + 220; });
  for (let k = 0; k < 10; k++) sleepV('bturret', 0.1, 1, (o) => { o.ai = 'static'; o.weapons = ['bt_rail']; o.cd = [0]; o.mag = [G.WEAPONS.bt_rail.mag]; o.rl = [0]; o.hp = o.maxHp = 25000; });
  for (let k = 0; k < 26; k++) {
    const p = pick(0, 1); if (RT.amsSolid(p.x, p.y, R.z + 1, 2)) continue;
    const g = n ? RT.spawnSoldier(n, p.x, p.y, {}) : RT.mkHuman('soldier', p.x, p.y, v.fac, 'rifle');
    g.weapon = 'plasma'; g.z = R.z; g.dsiOf = v; g.front = true; g.speed = 4.5; g.hp = g.maxHp = 400; g.sleep = true; g.stunT = 1e12;
  }
};
RT.madWake = function (v, ins) {
  if (!ins.length) return;
  const hostile = ins.filter((p) => RT.hostile(v.driver || v, p._e));
  if (!hostile.length) return;
  const woke = [];
  const wake = (o) => { o.sleep = false; o.stunT = 0; const t = hostile[0]._e; o.objective = { x: t.x, y: t.y }; if (o.kind === 'h') o.hunter = t; woke.push(o); RT.fxAdd({ k: 'hj', x: o.x, y: o.y, z: o.z + 10, r: o.kind === 'h' ? 6 : 40, yaw: 3 }); };
  const sl = RT.vehicles.filter((o) => o.dsiOf === v && o.sleep && !o.dead).concat(RT.humans.filter((h) => h.dsiOf === v && h.sleep && !h.dead));
  for (const o of sl) {
    const near = hostile.some((p) => Math.hypot(p._e.x - o.x, p._e.y - o.y) < (o.kind === 'h' ? 160 : 320));
    if (near || o.hp < o.maxHp) wake(o);
  }
  // 연쇄 각성: 깨어난 병기 주변의 잠든 병기도 눈을 뜸
  for (const w of woke.slice()) for (const o of sl) if (o.sleep && Math.hypot(o.x - w.x, o.y - w.y) < 240) wake(o);
  if (woke.length && !(v.madWakeMsg > RT.t)) {
    v.madWakeMsg = RT.t + 6;
    const vs = woke.filter((o) => o.kind !== 'h').map((o) => o.d.name), hs = woke.length - vs.length;
    for (const p of hostile) G.Net.notify(p.id, '⚠ 잠들어 있던 고대 병기가 깨어났다! ' + (vs.length ? [...new Set(vs)].join('·') + ' ' + vs.length + '기' : '') + (hs ? ' · 고대 수비병 ' + hs + '명' : ''), 'war');
  }
};

};
__defs["server/command.js"] = function (module, exports, require) {
// 군사 지휘: 항공 작전 명령(편대·대형·임무·무장), 편대 비행 AI, 전선 지휘
const Cmd = (G.Cmd = { aiT: 0, flakT: 0 });
const RT = G.RT, P = G.P, Sim = G.Sim;
const W = () => G.World;
const S = () => G.S;
const orders = () => S().orders;
const members = (o) => RT.vehicles.filter((v) => v.flight === o.id && !v.dead);
const city = (pid) => W().cities[pid];

Cmd.leader = function (o) {
  const m = members(o).sort((a, b) => a.slot - b.slot);
  return m[0] || null;
};
Cmd.homeFor = function (nid, target) {
  const own = Sim.provsOf(nid);
  if (!own.length) return null;
  const tc = city(target);
  const best = own.map((p) => city(p.id)).sort((a, b) => Math.hypot(a.px - tc.px, a.py - tc.py) - Math.hypot(b.px - tc.px, b.py - tc.py))[0];
  return best;
};

// ------------------------------------------------------------ 명령 생성
Cmd.create = function (issuer, n, opts, isAI) {
  const vt = opts.vt, d = G.VEHICLES[vt];
  if (!d || d.kind !== 'jet') return '항공기 종류 오류';
  const unit = d.units[0];
  if (!Sim.unitAvail(n, unit)) return d.name + ' — 기술 미개발';
  const count = G.clamp(Math.floor(+opts.count || 0), 1, 24);
  const mission = G.MISSIONS[opts.mission] ? opts.mission : 'cap';
  const formation = G.FORMATIONS[opts.formation] ? opts.formation : 'finger4';
  const lo = d.loadouts[opts.lo] ? opts.lo : d.loadouts[G.MISSIONS[mission].lo] ? G.MISSIONS[mission].lo : Object.keys(d.loadouts)[0];
  const target = +opts.target;
  const tp = S().provinces[target];
  if (!tp) return '목표 지역 오류';
  if (mission === 'strike' && !Sim.atWar(n.id, tp.owner)) return '전략 폭격은 교전국 지역만 가능합니다.';
  if (mission === 'intercept' && tp.owner !== n.id) return '요격은 자국 영공에서만 가능합니다.';
  let p = null;
  if (!isAI) {
    p = issuer;
    const lim = P.airLimit(p);
    if (!lim) return '항공 지휘권이 없습니다. (소령 이상 또는 공군참모총장·국방장관)';
    const used = orders().filter((o) => o.issuer === p.id && o.status !== 'done').reduce((s, o) => s + o.count, 0);
    if (used + count > lim) return '지휘 가능 항공기 초과 (한도 ' + lim + '기, 운용 중 ' + used + '기)';
    if (opts.lead) {
      if (n.leaderPid !== p.id && p.rank < d.rank) return '직접 출격하려면 ' + G.RANKS[d.rank].name + ' 이상이어야 합니다.';
      const h = p._e;
      if (!h || h.veh || h.dead) return '도보 상태에서만 출격할 수 있습니다.';
      const near = Sim.provsOf(n.id).some((q) => { const c = city(q.id); return Math.hypot(h.x - c.armory.x, h.y - c.armory.y) < 150 || Math.hypot(h.x - c.runway.x, h.y - c.runway.y) < 250; });
      if (!near) return '직접 출격은 자국 병기창·활주로에서만 가능합니다.';
    }
  }
  const need = count + (opts.lead ? 1 : 0);
  if ((n.stock[unit] || 0) < need) return '재고 부족 (' + d.name + ' ' + Math.floor(n.stock[unit] || 0) + '기 보유, ' + need + '기 필요)';
  const home = Cmd.homeFor(n.id, target);
  if (!home) return '출격 기지 없음';
  n.stock[unit] -= need;
  const o = { id: RT.idc++, nid: n.id, issuer: p ? p.id : null, issuerName: p ? p.name : n.name + ' 공군', vt, unit, count, formation, mission, lo, target, status: 'active', t0: RT.t, endurance: opts.endurance || 600, home: home.id, alive: count, kills: 0, ai: !!isAI, roe: 'free', lead: !!opts.lead, created: S().day };
  orders().push(o);
  // 편대 생성: 활주로 상공에서 대형을 갖추고 출격
  const tc = city(target), yaw = Math.atan2(tc.py - home.runway.y, tc.px - home.runway.x);
  const base = { x: home.runway.x, y: home.runway.y, z: W().surface(home.runway.x, home.runway.y) + 350 };
  const off = G.FORMATIONS[formation].off;
  const place = (slot) => {
    const f = off[Math.min(slot, off.length - 1)];
    return { x: base.x + Math.cos(yaw) * f[0] - Math.sin(yaw) * f[1], y: base.y + Math.sin(yaw) * f[0] + Math.cos(yaw) * f[1], z: base.z + f[2] };
  };
  for (let i = 0; i < count; i++) {
    const slot = opts.lead ? i + 1 : i, pos = place(slot);
    const v = RT.mkVehicle(vt, pos.x, pos.y, yaw, n.id, lo, n);
    Object.assign(v, { ai: 'flight', flight: o.id, slot, unit, z: pos.z, spd: d.speed * 0.6 });
    RT.setEuler(v);
  }
  if (opts.lead) {
    const pos = place(0), h = p._e;
    const v = RT.mkVehicle(vt, pos.x, pos.y, yaw, n.id, lo, n);
    Object.assign(v, { flight: o.id, slot: 0, unit, z: pos.z, spd: d.speed * 0.6, thr: 0.7, keep: true });
    RT.setEuler(v);
    RT.enterVehicle(h, v);
  }
  const msg = '✈ 작전 명령: ' + o.issuerName + ' — ' + d.name + ' ' + count + '기 ' + G.FORMATIONS[formation].name + ', ' + G.MISSIONS[mission].name + ' → ' + tp.name + ' [' + G.LOADOUT_NAMES[lo] + ']' + (o.lead ? ' (편대장 직접 출격)' : '');
  Sim.log(msg, 'war', [n.id]);
  return null;
};
Cmd.join = function (p, oid) {
  const o = orders().find((x) => x.id === +oid && x.status === 'active');
  const n = P.nation(p);
  if (!o || !n || o.nid !== n.id) return '합류할 수 없는 편대입니다.';
  const d = G.VEHICLES[o.vt];
  if (n.leaderPid !== p.id && p.rank < d.rank) return G.RANKS[d.rank].name + ' 이상만 조종할 수 있습니다.';
  const h = p._e;
  if (!h || h.veh || h.dead) return '도보 상태에서만 출격할 수 있습니다.';
  const near = Sim.provsOf(n.id).some((q) => { const c = city(q.id); return Math.hypot(h.x - c.armory.x, h.y - c.armory.y) < 150 || Math.hypot(h.x - c.runway.x, h.y - c.runway.y) < 250; });
  if (!near) return '자국 병기창·활주로에서만 합류할 수 있습니다.';
  if ((n.stock[o.unit] || 0) < 1) return '여분의 기체가 없습니다.';
  const L = Cmd.leader(o);
  if (!L) return '편대가 없습니다.';
  n.stock[o.unit] -= 1;
  const slot = Math.max(...members(o).map((m) => m.slot)) + 1;
  const f = G.FORMATIONS[o.formation].off[Math.min(slot, 23)];
  const v = RT.mkVehicle(o.vt, L.x + Math.cos(L.yaw) * f[0] - Math.sin(L.yaw) * f[1], L.y + Math.sin(L.yaw) * f[0] + Math.cos(L.yaw) * f[1], L.yaw, n.id, o.lo, n);
  Object.assign(v, { flight: o.id, slot, unit: o.unit, z: L.z + f[2], spd: L.spd, thr: 0.75, keep: true });
  RT.setEuler(v);
  o.count++; o.alive++;
  RT.enterVehicle(h, v);
  Sim.log('✈ ' + p.name + '이(가) 편대 #' + o.id + '에 합류했습니다. (' + slot + '번기)', 'war', [n.id]);
  return null;
};
Cmd.canControl = (p, o) => { const n = P.nation(p); return n && o.nid === n.id && (o.issuer === p.id || n.leaderPid === p.id || P.airLimit(p) >= 24); };
Cmd.command = function (p, oid, what) {
  const o = orders().find((x) => x.id === +oid);
  if (!o || o.status === 'done') return '편대 없음';
  if (!Cmd.canControl(p, o)) return '이 편대에 대한 지휘권이 없습니다.';
  if (what === 'rtb') { o.status = 'rtb'; return null; }
  if (what === 'free' || what === 'hold') { o.roe = what; return null; }
  if (G.FORMATIONS[what]) { o.formation = what; return null; }
  if (/^t\d+$/.test(what)) { const t = +what.slice(1); if (S().provinces[t]) { o.target = t; o.onStation = false; o.bombed = false; } return null; }
  return '알 수 없는 명령';
};
Cmd.cancelByIssuer = (pid) => orders().forEach((o) => { if (o.issuer === pid && o.status === 'active') o.status = 'rtb'; });
Cmd.memberLost = function (v) {
  const o = orders().find((x) => x.id === v.flight);
  if (!o) return;
  o.alive = Math.max(0, o.alive - 1);
  if (v.lastAtt) { const att = v.lastAtt.flight ? orders().find((x) => x.id === v.lastAtt.flight) : null; if (att) att.kills++; }
};

// ------------------------------------------------------------ 갱신
Cmd.objective = function (o, L) {
  const tc = city(o.target), mis = G.MISSIONS[o.mission];
  const gz = W().ground(tc.px, tc.py);
  if (o.status === 'rtb') { const h = city(o.home); return { x: h.runway.x, y: h.runway.y, z: W().surface(h.runway.x, h.runway.y) + 450, spd: 0.75 }; }
  if (o.mission === 'strike') return { x: tc.px, y: tc.py, z: gz + mis.alt, spd: 0.8 };
  if (o.mission === 'intercept') {
    let best = null, bd = 12000;
    for (const v of RT.vehicles) {
      if (v.dead || v.d.kind !== 'jet' || !(v.flight || v.driver) || !Sim.atWar(o.nid, v.fac)) continue;
      const d = Math.hypot(v.x - tc.px, v.y - tc.py);
      if (d < bd) { bd = d; best = v; }
    }
    if (best) return { x: best.x, y: best.y, z: best.z, spd: 1 };
  }
  const rad = o.mission === 'cas' ? 800 : 1300, a = RT.t * (o.mission === 'cas' ? 0.18 : 0.12) + o.id;
  const ox = tc.px + Math.cos(a) * rad, oy = tc.py + Math.sin(a) * rad;
  return { x: ox, y: oy, z: Math.max(W().ground(ox, oy), gz) + mis.alt, spd: 0.7 };
};

Cmd.update = function (dt) {
  Cmd.flakT += dt;
  const flak = Cmd.flakT >= 1;
  if (flak) Cmd.flakT = 0;
  for (const o of orders()) {
    if (o.status === 'done') continue;
    const m = members(o);
    if (!m.length) {
      o.status = 'done';
      Sim.log('✈ 편대 #' + o.id + ' (' + G.VEHICLES[o.vt].name + ') ' + (o.returned ? '귀환 완료' : '전멸') + ' — 격추 ' + o.kills, 'war', [o.nid]);
      continue;
    }
    const L = Cmd.leader(o);
    const n = S().nations[o.nid];
    if (!n || n.dead) { m.forEach((v) => { if (!v.driver) v.dead = true; }); o.status = 'done'; continue; }
    if (o.status === 'active' && RT.t - o.t0 > o.endurance) { o.status = 'rtb'; }
    if (o.status === 'active' && m.every((v) => v.driver || v.weapons.every((w, i) => v.mag[i] <= (w === 'v_gun' ? 120 : 0)))) o.status = 'rtb';
    const tc = city(o.target);
    o.onStation = o.status === 'active' && Math.hypot(L.x - tc.px, L.y - tc.py) < 2500;
    if (o.mission === 'strike' && o.status === 'active' && !o.bombed && Math.hypot(L.x - tc.px, L.y - tc.py) < 300) {
      o.bombed = true;
      const bombers = m.filter((v) => v.weapons.includes('v_bomb')).length;
      Cmd.strikeEffect(o, bombers);
      setTimeout(() => { if (o.status === 'active') o.status = 'rtb'; }, 4000);
    }
    if (o.status === 'rtb') {
      const h = city(o.home);
      for (const v of m) {
        if (v.driver) continue;
        if (Math.hypot(v.x - h.runway.x, v.y - h.runway.y) < 700) { v.dead = true; n.stock[o.unit] = (n.stock[o.unit] || 0) + 1; o.returned = true; }
      }
    }
    // 대공 사격 (적 영공)
    if (flak) for (const v of m) {
      const pr = S().provinces[W().provAt(v.x, v.y)];
      if (pr.owner < 0 || !Sim.atWar(o.nid, pr.owner)) continue;
      const en = S().nations[pr.owner], aa = Sim.power(en).aa;
      const agl = v.z - W().surface(v.x, v.y);
      const ch = Math.min(0.06, aa / 25000) * (v.d.stealth ? 0.35 : 1) * (agl > 3000 ? 0.4 : 1);
      if (Math.random() < 0.25) RT.fxAdd({ k: 'f', x: v.x + G.rand(-80, 80), y: v.y + G.rand(-80, 80), z: v.z + G.rand(-40, 60) });
      if (Math.random() < ch) { RT.fxAdd({ k: 'x', x: v.x, y: v.y, z: v.z, r: 8 }); v.lastAtt = null; RT.damage(v, v.maxHp * G.rand(0.3, 0.8), true, null); }
    }
  }
  S().orders = orders().filter((o) => o.status !== 'done' || S().day - o.created < 3);
  Cmd.aiT += dt;
  if (Cmd.aiT > 25) { Cmd.aiT = 0; Cmd.aiOrders(); }
};

Cmd.strikeEffect = function (o, bombers) {
  const tp = S().provinces[o.target];
  if (!tp || !Sim.atWar(o.nid, tp.owner) || !bombers) return;
  const pow = bombers * (o.vt === 'bomber' ? 3 : 1);
  tp.control -= 2.5 * pow;
  tp.infra = Math.max(0.5, tp.infra - 0.04 * pow);
  tp.pop *= Math.pow(0.996, pow);
  const en = S().nations[tp.owner];
  if (en) { en.stabMod -= pow * 0.5; Sim.attrit(en, 0.002 * pow); }
  Sim.log('💣 ' + S().nations[o.nid].name + ' 편대 #' + o.id + '이(가) ' + tp.name + '을(를) 폭격! (통제력·인프라 피해)', 'war', [o.nid, tp.owner]);
  if (tp.control <= 0) Sim.transfer(tp, o.nid, 'war');
};

// 전략 전투 보너스 (sim.js에서 호출)
Cmd.frontBonus = function (nid, provId) {
  const out = { air: 0, atk: 0 };
  for (const o of orders()) {
    if (o.nid !== nid || o.target !== provId || !o.onStation) continue;
    const U = G.UNITS[o.unit], k = o.alive * 2.5;
    if (o.mission === 'cas') out.atk += U.atk * k * (o.lo === 'ag' ? 1.3 : 0.7);
    else out.air += U.air * k;
  }
  return out;
};

// ------------------------------------------------------------ 편대원 AI
Cmd.aiMember = function (v, dt) {
  const o = orders().find((x) => x.id === v.flight);
  if (!o || o.status === 'done') { v.ai = 'mil'; v.flight = null; return; }
  const L = Cmd.leader(o);
  v.tgtT -= dt;
  if (v.tgtT <= 0) {
    v.tgtT = 0.6;
    v.tgt = null;
    if (o.roe === 'free' && o.status === 'active') {
      const air = RT.findTarget(v, o.mission === 'cap' || o.mission === 'intercept' || v.weapons.includes('v_aam') ? 3500 : 1500, true);
      if (air && air.kind === 'v' && air.d.kind !== 'ground' && air.z - W().surface(air.x, air.y) > 15) v.tgt = air;
      else if (o.mission === 'cas' || o.lo === 'ag') { const g = RT.findTarget(v, 1800, false); if (g) v.tgt = g; }
    }
  }
  if (v.tgt && !v.tgt.dead) return Cmd.dogfight(v, v.tgt, dt);
  // 폭격
  if (o.mission === 'strike' && o.status === 'active') {
    const tc = city(o.target), bi = v.weapons.indexOf('v_bomb');
    if (bi >= 0 && Math.hypot(v.x - tc.px, v.y - tc.py) < 260) { const f = { x: Math.cos(v.yaw), y: Math.sin(v.yaw), z: 0 }; RT.vehFire(v, bi, f.x, f.y, f.z); }
  }
  if (L === v || !L) { v.nav = Object.assign({}, Cmd.objective(o, v)); v.nav.spd *= v.d.speed; return; }
  // 대형 유지
  const off = G.FORMATIONS[o.formation].off[Math.min(v.slot, 23)];
  const ly = L.yaw, fx = Math.cos(ly), fy = Math.sin(ly);
  const sx = L.x + fx * off[0] - fy * off[1], sy = L.y + fy * off[0] + fx * off[1], sz = L.z + off[2];
  const ahead = (sx - v.x) * fx + (sy - v.y) * fy;
  const look = Math.max(180, v.spd * 1.5);
  v.nav = { x: sx + fx * look, y: sy + fy * look, z: sz, spd: G.clamp((L.spd || v.d.speed * 0.6) + G.clamp(ahead * 0.4, -60, 90), v.d.stall * 1.15, v.d.speed) };
};

// 공중전·지상공격 기동 (AI)
Cmd.dogfight = function (v, t, dt, goal) {
  if (!t || t.dead) { v.nav = goal ? { x: goal.x, y: goal.y, z: (goal.z || W().surface(goal.x, goal.y)) + 400, spd: v.d.speed * 0.7 } : v.nav; return; }
  const d = v.d, air = t.kind === 'v' && t.d.kind !== 'ground' && t.z - W().surface(t.x, t.y) > 15;
  const tv = t.vel || { x: t.kind === 'v' ? Math.cos(t.yaw) * t.spd : 0, y: t.kind === 'v' ? Math.sin(t.yaw) * t.spd : 0, z: 0 };
  const tz = t.z + (t.kind === 'h' ? 1 : 0);
  const dist = Math.hypot(t.x - v.x, t.y - v.y, tz - v.z);
  const lead = dist / 1050;
  const ax = t.x + tv.x * lead, ay = t.y + tv.y * lead, az = tz + tv.z * lead;
  if (v.passT > 0) {
    v.passT -= dt;
    v.nav = { x: v.x + Math.cos(v.yaw) * 1000, y: v.y + Math.sin(v.yaw) * 1000, z: W().surface(v.x, v.y) + 600, spd: d.speed };
    return;
  }
  v.nav = { x: ax, y: ay, z: air ? az : az, spd: air ? d.speed * 0.95 : d.speed * 0.75 };
  const fx = Math.cos(v.yaw) * Math.cos(v.pitch), fy = Math.sin(v.yaw) * Math.cos(v.pitch), fz = Math.sin(v.pitch);
  const dx = ax - v.x, dy = ay - v.y, dz = az - v.z, l = Math.hypot(dx, dy, dz) || 1;
  const cos = (fx * dx + fy * dy + fz * dz) / l;
  v.weapons.forEach((w, i) => {
    const W0 = G.WEAPONS[w];
    if (w === 'v_bomb') return;
    if (W0.homing === 'air' && !air) return;
    if (W0.homing === 'ground' && air) return;
    if (w === 'v_rocket' && air) return;
    const okAng = W0.homing ? cos > 0.85 : cos > 0.996;
    const okRange = W0.homing ? dist > 300 && dist < W0.range * 0.8 : dist < Math.min(1000, W0.range);
    if (okAng && okRange) {
      if (W0.homing && v._mslT > RT.t) return;
      if (W0.homing) v._mslT = RT.t + 4;
      RT.vehFire(v, i, dx / l, dy / l, dz / l, W0.homing ? t : null);
    }
  });
  if (!air && dist < 350) v.passT = 3.5;
  if (air && dist < 120) v.passT = 1.5;
};

// ------------------------------------------------------------ AI 국가 공군 운용
Cmd.aiOrders = function () {
  for (const n of Sim.alive()) {
    if (n.leaderPid && n.policy.autoAir === false) continue;
    const wars = Sim.warsOf(n.id);
    if (!wars.length) continue;
    const active = orders().filter((o) => o.nid === n.id && o.ai && o.status !== 'done').length;
    if (active >= 2 || Math.random() < 0.5) continue;
    const types = G.AIRCRAFT.filter((vt) => Sim.unitAvail(n, G.VEHICLES[vt].units[0]) && (n.stock[G.VEHICLES[vt].units[0]] || 0) >= 3);
    if (!types.length) continue;
    const vt = types[types.length - 1];
    const fronts = Sim.fronts().filter((f) => f.w.a === n.id || f.w.b === n.id);
    if (!fronts.length) continue;
    const f = G.pick(fronts);
    const mine = f.w.a === n.id ? f.pa : f.pb, theirs = f.w.a === n.id ? f.pb : f.pa;
    const r = Math.random();
    const mission = vt === 'bomber' || (r < 0.15 && G.VEHICLES[vt].loadouts.bomb) ? 'strike' : r < 0.55 ? 'cas' : 'cap';
    const cnt = Math.min(vt === 'bomber' ? 3 : 4, Math.floor(n.stock[G.VEHICLES[vt].units[0]] * 0.5));
    Cmd.create(null, n, { vt, count: cnt, mission, formation: vt === 'bomber' ? 'box' : G.pick(['finger4', 'vic', 'echelon', 'diamond']), target: mission === 'cap' ? mine.id : theirs.id, endurance: 400 }, true);
  }
};

// 서버 재시작 시 진행 중이던 편대는 귀환 처리
Cmd.restore = function () {
  for (const o of orders()) {
    if (o.status === 'done') continue;
    const n = S().nations[o.nid];
    if (n && !n.dead) n.stock[o.unit] = (n.stock[o.unit] || 0) + o.alive;
    o.status = 'done'; o.returned = true;
  }
};

module.exports = Cmd;

};
__defs["server/core.js"] = function (module, exports, require) {
// BIGWAR 게임 코어: 전송 계층과 무관한 서버 권위 로직 (Node 서버 / 브라우저 워커 공용)
// host 옵션: { store: { load() -> {world, accounts}|null, save(worldStr, accStr) }, hash(pw, salt), randHex(n), now(), log(), debug, prof, daySec, seed, missedCap }
require('../shared/util.js');
require('../shared/data.js');
require('../shared/world.js');
require('../shared/sim.js');
const Sim = G.Sim;
const P = require('./players.js');
const RT = require('./rt.js');
require('./rt2.js');
require('./rt3.js');
require('./rt4.js');
require('./rt5.js');
const Cmd = require('./command.js');
let host = null;
let accounts = {};
const strip = (k, v) => (k[0] === '_' || k === 'input' || k === 'online' ? undefined : v);
function save() {
  try {
    G.S.savedAt = Date.now();
    for (const p of Object.values(G.S.players)) if (p._e) { p.x = p._e.x; p.y = p._e.y; p.hp = p._e.hp; }
    host.store.save(JSON.stringify(G.S, strip), JSON.stringify(accounts));
  } catch (e) { console.error('save failed', e); }
}
function boot() {
  const saved = host.store.load();
  if (saved && saved.accounts) accounts = saved.accounts;
  if (saved && saved.world) {
    G.S = saved.world;
    G.World.gen(G.S.seed);
    G.S.settings.daySec = host.daySec || G.S.settings.daySec;
    Cmd.restore();
    const missed = Math.min(host.missedCap || 60, Math.floor((Date.now() - (G.S.savedAt || Date.now())) / (G.S.settings.daySec * 1000)));
    G.S.lastMissed = missed;
    for (let i = 0; i < missed; i++) Sim.day(true);
    host.log('world loaded: day ' + G.S.day + ', missed days simulated: ' + missed);
  } else {
    const seed = host.seed || Math.floor(Math.random() * 1e9);
    Sim.newWorld(seed);
    G.S.settings.daySec = host.daySec || 180;
    for (let i = 0; i < 20; i++) Sim.day(true);
    host.log('new world seed ' + seed);
  }
  G.S.players = G.S.players || {};
  if (G.S.genVer !== G.World.GEN_VER) { G.S.destroyed = []; G.S.genVer = G.World.GEN_VER; for (const n of G.S.nations) { if (n.seabase) delete n.seabase; } }
  G.S.destroyed = G.S.destroyed || [];
  for (const i of G.S.destroyed) { G.World.tiles[i] = G.World.TT.RUBBLE; G.World.bht[i] = 0; }
  Sim.updateDev();
  G.S.orders = G.S.orders || [];
  G.S.chat = G.S.chat || [];
  for (const n of G.S.nations) { n.posts = n.posts || {}; n.frontPri = n.frontPri || {}; n.frontPosture = n.frontPosture || {}; if (n.policy.autoAir === undefined) n.policy.autoAir = true; }
  for (const p of Object.values(G.S.players)) p.online = false;
}

const clients = new Map(); // pid -> ws
G.Hooks = {
  daily: () => { P.daily(); RT.tmDaily(); },
  onTransfer: (p, a, b) => P.onTransfer(p, a, b),
  onNationDied: (n) => { P.onNationDied(n); },
  successor: (n) => P.successor(n),
  candidates: (n) => P.candidates(n),
  becomeLeader: (n, pid, msg) => P.becomeLeader(n, pid, msg),
  loseLeadership: (n, msg, coup) => P.loseLeadership(n, msg, coup),
  frontBonus: (nid, pid) => Cmd.frontBonus(nid, pid),
  onNuke: (prov, jg) => RT.onNuke(prov, jg),
  rebuild: (i) => { if (G.World.restoreTile(i)) { const W0 = G.World; RT.fxAdd({ k: 'rb', x: (i % W0.W + 0.5) * W0.T, y: (Math.floor(i / W0.W) + 0.5) * W0.T, z: W0.el[i], r: W0.bht[i], yaw: i }); } },
  onStrike: (prov, k) => RT.onStrike(prov, k),
  onLog: (e) => {
    for (const [pid, ws] of clients) {
      const p = G.S.players[pid];
      if (e.type === 'major' || e.nats.includes(p.nation)) send(ws, { t: 'toast', msg: e.msg, type: e.type });
    }
  },
};
const send = (ws, o) => { if (ws.readyState === 1) ws.send(JSON.stringify(o, strip)); };
G.Net = {
  send: (pid, o) => { const ws = clients.get(pid); if (ws) send(ws, o); },
  notify: (pid, msg, type) => { const ws = clients.get(pid); if (ws) send(ws, { t: 'toast', msg, type: type || 'player' }); else if (G.S.players[pid]) P.note(G.S.players[pid], msg); },
  broadcastChat: (msg) => chat({ from: '📢', msg, ch: 'all' }),
  pushAll: () => { for (const [pid] of clients) if (G.S.players[pid]) pushState(G.S.players[pid]); },
};
function chat(c) {
  c.day = G.S.day;
  G.S.chat.push(c);
  if (G.S.chat.length > 200) G.S.chat.shift();
  for (const [pid, ws] of clients) {
    if (c.ch === 'nation' && G.S.players[pid].nation !== c.nation) continue;
    send(ws, { t: 'chat', c });
  }
}

// ------------------------------------------------------------ 상태 전송
function stateFor(p) {
  const S = G.S;
  const n = P.nation(p);
  return {
    t: 'state', day: S.day, daySec: S.settings.daySec, dayLeft: S.settings.daySec - dayT,
    nations: S.nations, provinces: S.provinces, invasion: S.invasion || null, minv: S.minv || null, tmTrip: S.tmTrip ? { name: S.tmTrip.name, from: S.tmTrip.from, to: S.tmTrip.to, until: S.tmTrip.until, by: S.tmTrip.by } : null, tmSnaps: (S.tmSnaps || []).map((x) => ({ d: x.day, l: x.label || '' })), timeSpeed: S.timeSpeed || 1, wars: S.wars, peaceOffers: S.peaceOffers, destroyed: S.destroyed, alliances: S.alliances || [], allyInvites: S.allyInvites || [], alien: Sim.alien(),
    orders: S.orders.filter((o) => o.status !== 'done' || (n && o.nid === n.id)).map((o) => (n && o.nid === n.id ? o : { id: o.id, nid: o.nid, vt: o.vt, count: o.alive, mission: '?', status: o.status })),
    players: Object.values(S.players).map((q) => ({ id: q.id, name: q.name, nation: q.nation, rank: q.rank, on: !!q.online, post: P.post(q) })),
    log: S.log.filter((e) => e.type === 'major' || e.nats.includes(p.nation)).slice(-150),
    me: Object.assign({}, p, { admin: canAdmin(p), airLimit: P.airLimit(p), canArmy: P.canArmy(p), coupChance: P.coupChance(p), revProvinces: P.revProvinces(p), rankName: P.rankName(p) }),
  };
}
const pushState = (p) => G.Net.send(p.id, stateFor(p));

function snapFor(p, lastTm) {
  const me = p._e;
  if (!me) return null;
  const cx = me.veh ? me.veh.x : me.x, cy = me.veh ? me.veh.y : me.y;
  const r1 = (v) => Math.round(v * 10) / 10, r2 = (v) => Math.round(v * 100) / 100;
  const e = [];
  for (const h of RT.humans) {
    if (h.veh || (h.dead && !h.pid) || (h.dark && h !== me)) continue;
    if (Math.abs(h.x - cx) > 900 || Math.abs(h.y - cy) > 900) continue;
    const role = { player: 0, civ: 1, soldier: 2, bandit: 3, squad: 4 }[h.role];
    e.push(['h', h.id, r1(h.x), r1(h.y), r1(h.z), r2(h.yaw), r2(h.pitch), r2(h.hp / h.maxHp), h.fac === null ? -1 : h.fac, role, G.PERSONAL_WEAPONS.indexOf(h.weapon), (h.moving ? 1 : 0) | (h.chute ? 2 : 0) | (h.dead ? 4 : 0) | (h.hitT > 0 ? 8 : 0) | (h.shUp ? 16 : 0) | (h.stunT > RT.t ? 32 : 0) | (h.agFast ? 64 : 0) | (h.agDash > RT.t ? 128 : 0) | (h.reflectT > RT.t ? 256 : 0) | (h.odmOn ? 512 : 0) | (h.reeling ? 1024 : 0) | (h.burstT > RT.t ? 2048 : 0), h.name || (h.color !== undefined ? h.color : 0), h.sh ? h.sh.tier : -1, h.hook ? (() => { const A = RT.odmAnchorPos(h.hook); return A ? [r1(A.x), r1(A.y), r1(A.z)] : 0; })() : 0, h.odmOn === 'ap' ? 2 : h.odmOn ? 1 : 0]);
  }
  for (const v of RT.vehicles) {
    const air = v.d.kind !== 'ground' && v.d.kind !== 'ship';
    if (v.d.sub && v.z < -15 && v !== me.veh && v.fac !== p.nation && !(v.revealT > RT.t) && Math.hypot(v.x - cx, v.y - cy) > 700) continue;
    if (v.secret && v.fac !== p.nation && !(p.nation >= 0 && v.fac >= 0 && Sim.allied(v.fac, p.nation)) && Math.hypot(v.x - cx, v.y - cy) > 600) continue;
    if (v.driver && v.driver.dark && v !== me.veh) continue;
    const R = v.d.mother ? 45000 : v.minv === 'heart' || v.minv === 'core' ? 30000 : v.d.ancient ? 30000 : v.fortress || v.minv || v.d.war || v.sat !== undefined || v.d.giant ? 9000 : air ? 7000 : v.d.kind === 'ship' ? 7000 : 1300;
    if (Math.abs(v.x - cx) > R || Math.abs(v.y - cy) > R) continue;
    const q = v.q ? [r2(v.q.x * 100) / 100, r2(v.q.y * 100) / 100, r2(v.q.z * 100) / 100, r2(v.q.w * 100) / 100] : null;
    e.push(['v', v.id, v.vt, r1(v.x), r1(v.y), r1(v.z), r2(v.yaw), r2(v.pitch), r2(v.roll), r2(v.turret), r2(v.gunPitch), r2(v.hp / v.maxHp), v.fac === null ? -1 : v.fac, (v.driver ? 1 : 0) | (v.ai ? 2 : 0) | (v.flight ? 4 : 0) | (v.hitT > 0 ? 8 : 0) | (v.shieldOn || v.shUp ? 16 : 0) | (v.spinT > RT.t ? 32 : 0) | (v.eyeT > RT.t ? 64 : 0) | (v.meleeT > RT.t ? 128 : 0) | (v.meleeSlot === 1 ? 256 : 0) | (v.pend && Object.keys(v.pend).length ? 512 : 0) | (v.stCh ? 1024 | (RT.t - v.stCh >= 2.5 ? 2048 : 0) | (RT.t - v.stCh >= 6 ? 4096 : 0) : 0) | (v.meleeSlot === 2 ? 8192 : 0) | (v.stingT > RT.t ? 16384 : 0) | (v.stunT > RT.t ? 32768 : 0) | (v.reflectT > RT.t ? 65536 : 0) | (v.stingOutT > RT.t ? 131072 : 0) | (v.coreOpenT > RT.t ? 262144 : 0) | (v.eyeT > RT.t ? 64 : 0), r1(v.spd), v.color, q, v.driver && v.driver.name ? v.driver.name : v.flight ? '#' + v.flight + '-' + v.slot : '', v.d.ancient ? v.cpcSnap || 0 : v.d.war && v.pods ? v.pods.reduce((m, q, i) => m | (!q || q.dead || !q.podAtt ? 1 << i : 0), 0) : v.podAtt ? 1 : 0]);
  }
  const pr = [];
  for (const q of RT.projs) {
    const PR = q.kind === 'jugg' || q.sting || q.strategic || q.mnuke || (q.owner && q.owner.d && (q.owner.d.giant || q.owner.d.mother)) ? 16000 : q.kind === 'missile' || q.kind === 'sbeam' ? 5000 : 1600;
    if (Math.abs(q.x - cx) > PR || Math.abs(q.y - cy) > PR) continue;
    pr.push([q.id, ['bullet', 'rocket', 'shell', 'missile', 'bomb', 'laser', 'plasma', 'torpedo', 'energy', 'grav', 'jugg', 'sbeam', 'sting', 'spear'].indexOf(q.sting ? 'sting' : q.kind), r1(q.x), r1(q.y), r1(q.z), r1(q.vx), r1(q.vy), r1(q.vz), q.owner ? q.owner.id : 0]);
  }
  const BIGFX = { rb: 4000, mb: 15000, mbx: 15000, n: 30000, jx: 12000, hj: 6000, tb: 6000, bda: 6000, mcas: 40000, amx: 40000, emp: 8000, stf: 8000, jaw: 6000, claw: 6000, arc: 4000, dg: 4000, dk: 4000, dsm: 8000, eyeb: 12000, mbolt: 12000, mhorn: 8000, mhornx: 8000, mfield: 8000, mupper: 8000, mfort: 6000 };
  const fx = RT.fx.filter((f) => { const R = BIGFX[f.k] || 3000; return f.tm > lastTm && Math.abs(f.x - cx) < R && Math.abs(f.y - cy) < R; }).map((f) => [f.k, r1(f.x), r1(f.y), r1(f.z), f.r || f.vt || 0, f.yaw || f.id || 0]);
  const pk = RT.pickups.filter((k) => Math.abs(k.x - cx) < 300 && Math.abs(k.y - cy) < 300).map((k) => [k.id, r1(k.x), r1(k.y), r1(k.z)]);
  const v = me.veh;
  const meInfo = { e: me.id, dead: !!me.dead, hp: Math.round(me.hp), maxHp: Math.round(me.maxHp), w: me.weapon, mag: me.mag, rl: me.rl > 0, money: Math.floor(p.money), wanted: p.wanted, prot: me.protect > RT.t + 0.5 ? Math.ceil(me.protect - RT.t) : 0, air: !!me.air, hits: p._hits || 0, kills: p.kills, x: r1(me.x), y: r1(me.y), z: r1(me.z) };
  { const ms = v && v.d.mother ? v : me.aboard; if (ms && !ms.dead) { meInfo.ms = ms.id; meInfo.st = v === ms ? 'pilot' : me.station || ''; meInfo.crew = Object.assign({ pilot: ms.driver ? ms.driver.name || '?' : '' }, Object.fromEntries(Object.entries(ms.crew || {}).map(([r, c]) => [r, c.name || '?']))); meInfo.mw = ms.mag; meInfo.mrl = ms.weapons.map((w, i) => Math.ceil(Math.max(ms.rl[i], ms.cd[i] > 1 ? ms.cd[i] : 0))); meInfo.mch = ms.weapons.map((w, i) => (ms.pend && ms.pend[i] ? Math.max(0.1, Math.round((ms.pend[i].t - RT.t) * 10) / 10) : 0)); if (me.aboard) meInfo.ab = 1; } }
  if (me.passenger) meInfo.pas = 1;
  if (v && v.d.kind === 'ship' && !v.d.mother) { meInfo.son = RT.sonarContacts(v, p); if (v.d.sub) meInfo.mdep = v.d.maxDepth; meInfo.gnd = Math.round(G.World.ground(v.x, v.y)); }
  if (me.room) { const R = me.room; meInfo.room = { k: R.kind, key: R.key, x: r1(R.x), y: r1(R.y), z: r1(R.z), w: R.w, d: R.d, h: R.h, name: R.name, v: R.var || 0, own: R.fac === p.nation, base: R.baseId || 0, cid: R.cid }; }
  if (me.sh) meInfo.sh = [Math.round(me.sh.hp), RT.SHIELDS[me.sh.tier].hp, me.sh.tier, me.sh.brokeT > RT.t ? Math.ceil(me.sh.brokeT - RT.t) : 0];
  if (me.stunT > RT.t) meInfo.stun = 1;
  if (v && v.d.kind === 'mech') { meInfo.mech = 1; meInfo.skc = Object.fromEntries(Object.entries(v.d.skills || {}).map(([k0, sk]) => [k0, [sk, Math.max(0, Math.ceil(((v.skCd || {})[sk] || 0) - RT.t))]])); if (v.d.jugg) meInfo.smul = r2(v.spdMul || 1); if (v.sh) meInfo.sh = [Math.round(v.sh.hp), RT.SHIELDS[v.sh.tier].hp * 2, v.sh.tier, v.sh.brokeT > RT.t ? 1 : 0]; }
  if (G.S.invasion && G.S.invasion.active) meInfo.inv = Math.round((G.S.invasion.hp / G.S.invasion.maxHp) * 1000) / 10;
  { const M = G.S.minv; if (M && !M.down && me.z > 20000 && RT.amsIn(me.x, me.y)) meInfo.minv = { top: me.z >= G.AMS.z + G.AMS.H - 50 ? 1 : 0, off: RT.minvOff > RT.t ? Math.ceil(RT.minvOff - RT.t) : 0, k: Math.round(RT.minvProg(me.x) * 100), heart: M.heartHp ? Math.round(M.heartHp / G.VEHICLES.amheart.hp * 1000) / 10 : 100 }; }
  if (me.dark) meInfo.dark = { t: Math.round((RT.t - me.dark.t0) * 10) / 10, tx: me.dark.tx, ty: me.dark.ty, vis: p._darkVis && me.dark.vis ? p._darkVis : null };
  if (me.jamT > RT.t || (v && v.jamT > RT.t)) meInfo.jam = 1;
  if (v && v.d.war) meInfo.war = { ch: v.stCh ? Math.round((RT.t - v.stCh) * 10) / 10 : 0, cd: Math.max(0, Math.ceil(((v.stCd || 0) - RT.t) * 10) / 10) };
  if (p._gateCd > RT.t) meInfo.gcd = Math.ceil(p._gateCd - RT.t);
  if (me.odmOn && p.odm) { const O = p.odm, pr0 = G.S.provinces[G.World.provAt(me.x, me.y)]; meInfo.odm = { t: me.odmOn, gas: Math.round(O.gas), blade: Math.round(O.blade), spare: O.spare, ammo: O.ammo, mag: O.mag, spears: O.spears, w: p.odmW, hook: me.hook ? 1 : 0, spd: Math.round(me.odSpd || 0), city: me.z < 3000 && G.World.inCity(me.x, me.y, 2) && !(pr0 && pr0.owner >= 0 && RT.playerHostile(p, pr0.owner)) ? 1 : 0 }; }
  { const dv = RT.dsiOf(me); if (dv) { const R = G.dsiRect(dv.dsiSlot), re = RT.vehicles.find((o) => o.dsiReactor === dv && !o.dead); meInfo.dsi = { s: dv.dsiSlot, rhp: re ? Math.round((re.hp / re.maxHp) * 100) : 0, down: dv.dsiDownT > RT.t ? Math.ceil(dv.dsiDownT - RT.t) : 0, shp: Math.round((dv.hp / dv.maxHp) * 100), own: dv.fac === p.nation ? 1 : 0, gate: Math.round(Math.hypot(me.x - R.gate.x, me.y - R.gate.y)) }; if (dv.d.mad) { const M = G.madMaze(dv.dsiSlot), rr = Math.hypot(me.x - M.reactor.x, me.y - M.reactor.y), ci = Math.floor((me.x - R.x0) / M.c), cj = Math.floor((me.y - R.y0) / M.c); meInfo.dsi.mad = 1; meInfo.dsi.rd = rr < 700 ? Math.round(rr) : 0; meInfo.dsi.depth = M.dist[ci] && M.dist[ci][cj] >= 0 ? Math.round((M.dist[ci][cj] / M.maxD) * 100) : 0; meInfo.dsi.sleep = RT.vehicles.filter((o) => o.dsiOf === dv && o.sleep && !o.dead).length + RT.humans.filter((h0) => h0.dsiOf === dv && h0.sleep && !h0.dead).length; } } }
  { const jl = RT.jamLeft(p); if (jl) { meInfo.jam = 1; meInfo.jamT = jl; } }
  if (v && v.d.pod) meInfo.pod = { att: v.podAtt ? 1 : 0, m: v.podMode, i: v.podIdx, near: v.podOf && !v.podOf.dead ? Math.round(Math.hypot(v.x - v.podOf.x, v.y - v.podOf.y)) : -1 };
  if (v && v.d.war && v.pods) meInfo.pods = v.pods.map((q) => (!q || q.dead ? 'x' : q.podAtt ? (q.npcCrew || q.driver ? 'C' : 'A') : q.podMode));
  if (p._hj) meInfo.hj = Math.max(0, Math.ceil((p._hj.t - RT.t) * 10) / 10);
  if (v) Object.assign(meInfo, { v: v.id, vt: v.vt, vhp: Math.round(v.hp), vmax: v.maxHp, ws: v.weapons, vmag: v.mag, vrl: v.rl.map((x) => x > 0), thr: r2(v.thr), spd: r1(v.spd), agl: r1(v.z - G.World.surface(v.x, v.y)), fl: v.flight || 0 });
  const dp = RT.darkPortalSnap(cx, cy);
  if (v && v.d.mad) meInfo.anc = { mad: 1, rpm: v.rpm || 0, rush: v.rushT > RT.t ? Math.ceil(v.rushT - RT.t) : 0, rushCd: v.rushCd > RT.t ? Math.ceil(v.rushCd - RT.t) : 0, boltCd: v.boltCd > RT.t ? Math.ceil(v.boltCd - RT.t) : 0, rev: v.revT > RT.t ? Math.ceil(v.revT - RT.t) : 0, fort: v.fortT > RT.t ? Math.ceil(v.fortT - RT.t) : 0, field: v.fieldT > RT.t ? Math.ceil(v.fieldT - RT.t) : 0, gate: v.gateMode || 'reflect', sk: Object.keys(RT.MAD).map((k) => [k, Math.max(0, Math.ceil(((v.ancCd || {})[k] || 0) - RT.t))]), dome: v.domeT > RT.t ? 1 : 0 };
  else if (v && v.d.ancient) meInfo.anc = { cpc: v.cpc ? v.cpc.ph : 0, cpcCd: v.cpcCd > RT.t ? Math.ceil(v.cpcCd - RT.t) : 0, doom: v.doom ? 1 : 0, doomCd: v.doomCd > RT.t ? Math.ceil(v.doomCd - RT.t) : 0, dtCd: v.dtCd > RT.t ? Math.ceil(v.dtCd - RT.t) : 0, core: v.coreOpenT > RT.t ? Math.ceil(v.coreOpenT - RT.t) : 0, gate: v.gateMode || 'reflect', sk: Object.keys(RT.ANC).map((k) => [k, Math.max(0, Math.ceil(((v.ancCd || {})[k] || 0) - RT.t))]), dome: v.domeT > RT.t ? 1 : 0 };
  if (v && v.d.war) meInfo.wdark = { cd: v.darkCd > RT.t ? Math.ceil(v.darkCd - RT.t) : 0, open: RT.darkPortals.some((P0) => P0.v === v) ? 1 : 0, go: v.darkGo ? 1 : 0 };
  return { t: 's', tm: RT.t, e, p: pr, fx, k: pk, me: meInfo, dp };
}

// ------------------------------------------------------------ 행동 처리
const nearCity = (p, key, dist, ownOnly) => {
  const h = p._e;
  if (!h) return null;
  for (const c of G.World.cities) {
    if (ownOnly && G.S.provinces[c.id].owner !== p.nation) continue;
    if (Math.hypot(h.x - c[key].x, h.y - c[key].y) < dist) return c;
  }
  return null;
};
const leaderN = (p) => (P.isLeader(p) ? P.nation(p) : null);
const ACTS = {
  enter(p) {
    const h = p._e;
    if (!h || h.dead) return;
    if (h.aboard || (h.veh && h.veh.d.mother)) return RT.msUse(p);
    if (h.room) return RT.exitRoom(p);
    if (!h.veh) { // 데스스팅거 내부 출입 (등 코어 ↔ 동력로 구역)
      const inV = RT.dsiOf(h);
      if (inV) { const R = G.dsiRect(inV.dsiSlot); if (Math.hypot(h.x - R.gate.x, h.y - R.gate.y) < 90 && h.z < R.z + 60) return RT.dsiExit(p); return '서쪽 끝 입구(🌀)에서 E로 나갈 수 있습니다.'; }
      const st = RT.vehicles.find((v) => !v.dead && v.d.war && (() => { const c = G.warCore(v, v.d); return Math.hypot(c.x - h.x, c.y - h.y, c.z - h.z) < c.r + 30; })());
      if (st) return RT.dsiEnter(p, st);
    }
    if (h.veh && h.passenger) { const v0 = h.veh; RT.disembark(h, v0); G.Net.notify(p.id, v0.d.name + '에서 하차', 'info'); return; }
    if (!h.veh) { // 아군이 운전 중인 차량·함선에 승객으로 탑승
      const ally = RT.vehicles.find((v) => !v.dead && v.driver && v.driver !== h && !v.aboardMs && RT.seats(v) > RT.passengers(v).length && Math.hypot(v.x - h.x, v.y - h.y) - Math.max(v.d.L, v.d.W) / 2 < 5 && Math.abs(v.z - h.z) < 6 && (v.fac === p.nation && p.nation >= 0) && !RT.vehicles.some((o) => !o.dead && !o.driver && !o.ai && Math.hypot(o.x - h.x, o.y - h.y) - Math.max(o.d.L, o.d.W) / 2 < 4));
      if (ally) { RT.boardPassenger(h, ally); G.Net.notify(p.id, '🧍 ' + ally.d.name + '에 승객으로 탑승 (' + (ally.driver.name || '아군') + ' 운전) — E: 하차', 'good'); return; }
    }
    if (h.veh) return RT.exitVehicle(h.veh);
    let best = null, bd = 4;
    for (const v of RT.vehicles) { if (v.dead || v.driver || (v.ai && v.ai !== 'traffic')) continue; const hd = v.d.war ? G.warHead(v, v.d) : null; const d = hd ? Math.hypot(hd.x - h.x, hd.y - h.y) - 35 : Math.hypot(v.x - h.x, v.y - h.y) - Math.max(v.d.L, v.d.W) / 2; if (d < bd && Math.abs(v.z - h.z) < 4) { bd = d; best = v; } }
    if (!best) { // 데스스팅거 꼬리 쪽: 빈 꼬리 마디에 탑승
      const st = RT.vehicles.find((v) => !v.dead && v.d.war && (Math.hypot(v.x - Math.cos(v.yaw) * v.d.L * 0.3 - h.x, v.y - Math.sin(v.yaw) * v.d.L * 0.3 - h.y) < (v.d.ancient ? 260 : 110) || (v.d.ancient && Math.hypot(v.x + Math.cos(v.yaw) * v.d.L * 0.13 - h.x, v.y + Math.sin(v.yaw) * v.d.L * 0.13 - h.y) < 220)) && (v.fac === p.nation || (p.nation >= 0 && v.fac >= 0 && Sim.allied(v.fac, p.nation))));
      const q = st && RT.podsOf(st).filter((o) => o.podAtt && !o.driver).sort((a, b) => (a.npcCrew ? 1 : 0) - (b.npcCrew ? 1 : 0))[0];
      if (q) { if (q.npcCrew) RT.podLeave(q.npcCrew); RT.fxAdd({ k: 'tb', x: h.x, y: h.y, z: h.z, r: Math.max(50, q.z - h.z) }); RT.enterVehicle(h, q); G.Net.notify(p.id, q.d.fixed && st.d.mad ? '🦏 매드썬더 등 포좌 탑승 — 조준·사격' : q.d.fixed ? '🦖 데스사우러 ' + (q.podIdx < 3 ? '꼬리' : '코어 주변') + ' 포좌 탑승 — 조준·사격' : '🦂 꼬리 ' + (q.podIdx + 1) + '번 마디 탑승 — 조준·사격 가능 · [N] 분리 시 모드 · [Shift+N] 분리 출격', 'good'); return; }
    }
    if (best) RT.enterVehicle(h, best);
    else return RT.enterRoom(p);
  },
  reload(p) { const h = p._e; if (h && !h.veh && h.odmOn) return RT.odmAct(p, { op: 'reload' }); if (h && !h.veh) { const W0 = G.WEAPONS[h.weapon]; if (h.mag < W0.mag && h.rl <= 0) h.rl = W0.reload; } },
  weapon(p, a) { const i = +a.v; if (p.weapons[i] && p._e) { p.cur = i; p._e.weapon = p.weapons[i]; p._e.mag = Math.min(p._e.mag, G.WEAPONS[p.weapons[i]].mag); p._e.rl = G.WEAPONS[p.weapons[i]].reload * 0.5; } },
  hq(p) {
    const c = nearCity(p, 'hq', 45);
    if (!c) return '정부 청사 근처가 아닙니다.';
    const o = G.S.provinces[c.id].owner;
    const merc = o < 0 || p.nation !== o;
    p._offers = o >= 0 && RT.playerHostile(p, o) ? [] : P.genOffers(p, o, merc);
    G.Net.send(p.id, { t: 'hq', cid: c.id, offers: p._offers });
  },
  acceptM(p, a) { const m = (p._offers || [])[+a.v]; if (!m) return; const r = P.accept(p, m); if (!r) p._offers.splice(+a.v, 1); return r; },
  dropM(p, a) { p.missions.splice(+a.v, 1); },
  join(p, a) { if (!nearCity(p, 'hq', 45)) return '정부 청사에서 입대하세요.'; return P.join(p, +a.v); },
  leave(p) { P.leave(p); },
  found(p, a) { const c = nearCity(p, 'hq', 45); if (!c) return '시청 근처가 아닙니다.'; return P.found(p, c.id, a.name, a.gov); },
  duty(p, a) { if (G.DUTY[a.v]) p.duty = a.v; },
  runElection(p) { return P.runElection(p); },
  coup(p, a) { return P.coup(p, a.v); },
  rev(p, a) { return P.revAction(p, a.v); },
  revolution(p, a) { return P.revolution(p, a.name, a.gov); },
  heal(p) { if (!nearCity(p, 'hq', 50) && !nearCity(p, 'armory', 60, true)) return '청사/병기창 근처가 아닙니다.'; const h = p._e; h.hp = h.maxHp; h.mag = G.WEAPONS[h.weapon].mag; if (h.veh) h.veh.mag = h.veh.weapons.map((w) => G.WEAPONS[w].mag); },
  getW(p, a) {
    const n = P.nation(p);
    if (!n || !nearCity(p, 'armory', 60, true)) return '자국 병기창이 아닙니다.';
    const wr = G.WEAPON_RANK;
    if (!(a.v in wr) || !Sim.weaponAvail(n, a.v)) return '미개발 화기';
    if (n.leaderPid !== p.id && p.rank < wr[a.v]) return '계급 부족';
    if (!p.weapons.includes(a.v)) p.weapons.push(a.v);
    p.cur = p.weapons.indexOf(a.v);
  },
  reqV(p, a) {
    const n = P.nation(p), c = nearCity(p, 'armory', 60, true);
    const h = p._e;
    if (!n || !c) return '자국 병기창이 아닙니다.';
    if (h.veh) return '도보 상태에서만 출고할 수 있습니다.';
    const d = G.VEHICLES[a.v];
    if (!d || !d.units) return '장비 오류';
    if (d.mother) return '모선은 병기창의 모선 카드에서 출격하세요.';
    const u = d.units.find((k) => (n.stock[k] || 0) >= 1);
    if (!u) return '재고가 없습니다.';
    if (n.leaderPid !== p.id && p.rank < d.rank) return G.RANKS[d.rank].name + ' 이상만 사용할 수 있습니다.';
    n.stock[u] -= 1;
    let v;
    if (d.kind === 'ship' && d.grav) {
      v = RT.mkVehicle(a.v, c.armory.x, c.armory.y, 0, p.nation, a.lo, n);
      v.z = G.World.surface(v.x, v.y) + (d.giant ? 250 : 40);
    } else if (d.kind === 'ship') {
      if (!c.port) { n.stock[u] += 1; return '이 도시에는 항구가 없습니다.'; }
      v = RT.mkVehicle(a.v, c.port.x, c.port.y, c.port.yaw, p.nation, a.lo, n);
      v.depth = 0;
    } else if (d.kind === 'jet') {
      const rw = c.runway;
      v = RT.mkVehicle(a.v, rw.x, rw.y, rw.dir > 0 ? 0 : Math.PI, p.nation, a.lo, n);
      v.z = G.World.surface(rw.x, rw.y) + 1.6; RT.setEuler(v);
    } else {
      const pos = G.World.randomWalkable(c.armory.x, c.armory.y, 5, 40) || { x: c.armory.x + 10, y: c.armory.y };
      v = RT.mkVehicle(a.v, pos.x, pos.y, 0, p.nation, a.lo, n);
    }
    v.unit = u; v.keep = true;
    h.x = v.x; h.y = v.y;
    RT.enterVehicle(h, v);
  },
  buyW(p, a) {
    if (!nearCity(p, 'shop', 40)) return '암시장 근처가 아닙니다.';
    const W0 = G.WEAPONS[a.v];
    if (!W0 || !G.PERSONAL_WEAPONS.includes(a.v) || p.weapons.includes(a.v)) return;
    if (W0.tech && !Sim.alive().some((n) => n.techs[W0.tech])) return '아직 세상에 없는 무기';
    const pr = Math.round(W0.price * 1.5);
    if (p.money < pr) return '자금 부족';
    p.money -= pr; p.weapons.push(a.v); p.cur = p.weapons.length - 1;
  },
  buyBoat(p) {
    const c = nearCity(p, 'shop', 40);
    if (!c) return '암시장 근처가 아닙니다.';
    if (!c.port) return '이 도시에는 항구가 없습니다.';
    if (p.money < 1500) return '자금 부족';
    p.money -= 1500;
    const v = RT.mkVehicle('boat', c.port.x, c.port.y, c.port.yaw, null);
    v.keep = true;
    const h = p._e; h.x = v.x; h.y = v.y; RT.enterVehicle(h, v);
  },
  buyHeal(p) { if (!nearCity(p, 'shop', 40)) return '암시장 근처가 아닙니다.'; if (p.money < 200) return '자금 부족'; p.money -= 200; p._e.hp = p._e.maxHp; },
  buyCar(p) {
    if (!nearCity(p, 'shop', 40)) return '암시장 근처가 아닙니다.';
    if (p.money < 800) return '자금 부족';
    p.money -= 800;
    const r = G.World.randomRoad(p._e.x, p._e.y, 5, 60) || { x: p._e.x + 5, y: p._e.y };
    RT.mkVehicle('car', r.x, r.y, 0, null).keep = true;
  },
  // 지도자
  tax(p, a) { const n = leaderN(p); if (n) n.policy.tax = G.clamp(+a.v || 0, 0, 0.6); },
  budget(p, a) { const n = leaderN(p); if (n && a.k in n.policy.budget) n.policy.budget[a.k] = G.clamp(Math.round(+a.v || 0), 0, 80); },
  pol(p, a) {
    const n = leaderN(p);
    const allowed = { conscription: G.CONSCRIPT, stance: G.STANCES, focus: G.FOCUS, doctrine: G.DOCTRINES, nukePolicy: G.NUKE_POLICY };
    if (!n || !allowed[a.k] || !allowed[a.k][a.v]) return;
    n.policy[a.k] = a.v;
    if (a.k === 'doctrine' || a.k === 'nukePolicy') Sim.autoProd(n);
  },
  auto(p, a) { const n = leaderN(p); if (n && ['autoResearch', 'autoProduction', 'autoDiplomacy', 'autoAir'].includes(a.k)) n.policy[a.k] = !!a.v; },
  tech(p, a) {
    const n = leaderN(p);
    if (!n || !G.TECH[a.v] || n.techs[a.v]) return;
    const i = n.rq.indexOf(a.v);
    if (i >= 0) { n.rq.splice(i, 1); return; }
    const add = (t) => { if (n.techs[t] || n.rq.includes(t)) return; G.TECH[t].req.forEach(add); n.rq.push(t); };
    add(a.v);
  },
  unq(p, a) { const n = leaderN(p); if (n) n.rq = n.rq.filter((t) => t !== a.v); },
  pw(p, a) { const n = leaderN(p); if (n && G.UNITS[a.u]) n.prodW[a.u] = G.clamp(Math.round(((n.prodW[a.u] || 0) + (+a.d || 0)) * 10) / 10, 0, 20); },
  changeGov(p, a) { const n = leaderN(p); if (n) P.leaderAct.gov(p, n, a.v); },
  withdraw(p, a) { const n = leaderN(p); if (n) P.leaderAct.withdraw(p, n, a.v); },
  deposit(p, a) { const n = leaderN(p); if (n) P.leaderAct.deposit(p, n, a.v); },
  war(p, a) { const n = leaderN(p); return n ? P.leaderAct.war(p, n, a.v) : '권한 없음'; },
  peace(p, a) { const n = leaderN(p); return n ? P.leaderAct.peace(p, n, a.v) : '권한 없음'; },
  acceptPeace(p, a) { const n = leaderN(p); if (n) P.leaderAct.acceptPeace(p, n, a.v); },
  gift(p, a) { const n = leaderN(p); return n ? P.leaderAct.gift(p, n, a.v) : '권한 없음'; },
  annex(p, a) { const n = leaderN(p); return n ? P.leaderAct.annex(p, n, +a.v) : '권한 없음'; },
  nuke(p, a) { const n = leaderN(p); return n ? P.leaderAct.nuke(p, n, +a.v) : '권한 없음'; },
  allyCreate(p, a) { const n = leaderN(p); if (!n) return '국가 원수만 가능합니다.'; return Sim.createAlliance(n, a.name); },
  allyInvite(p, a) {
    const n = leaderN(p), t = G.S.nations[+a.v], al = n && Sim.allianceOf(n.id);
    if (!al) return '먼저 연합을 창설하세요.';
    if (!t || t.dead) return '대상 오류';
    if (al.members.length >= 6) return '연합은 최대 6개국입니다.';
    if (t.leaderPid) { (G.S.allyInvites = G.S.allyInvites || []).push({ al: al.id, to: t.id, day: G.S.day }); G.Net.notify(t.leaderPid, '🤝 ' + al.name + '에서 가입 초대가 왔습니다. (외교 탭)', 'major'); return '상대국 지도자에게 초대를 보냈습니다.'; }
    if (!Sim.wouldJoin(t, al) && Math.random() > 0.25) return t.name + '이(가) 가입을 거절했습니다. (관계를 개선하거나 공동의 적이 필요)';
    return Sim.joinAlliance(t, al);
  },
  allyAccept(p, a) { const n = leaderN(p), inv = (G.S.allyInvites || []).find((x) => x.al === +a.v && n && x.to === n.id), al = Sim.alliances().find((x) => x.id === +a.v); if (!n || !inv || !al) return '초대가 없습니다.'; G.S.allyInvites = G.S.allyInvites.filter((x) => x !== inv); return Sim.joinAlliance(n, al); },
  allyLeave(p) { const n = leaderN(p); if (!n) return '국가 원수만 가능합니다.'; Sim.leaveAlliance(n); },
  allyCall(p, a) { const n = leaderN(p), al = n && Sim.allianceOf(n.id), e = G.S.nations[+a.v]; if (!al || !e) return '오류'; let k = 0; for (const m of al.members) { const x = Sim.N(m); if (m !== n.id && !Sim.atWar(m, e.id) && !x.leaderPid) { Sim.declareWar(x, e, '(' + al.name + ' 참전 요청)', true); k++; } } return k ? null : '참전할 수 있는 동맹국이 없습니다.'; },
  expedition(p) { const n = leaderN(p); if (!n) return '국가 원수만 가능합니다.'; if (!n.techs.spc_xeno) return '우주 개발 → 외계 문명 접촉 기술이 필요합니다.'; if (Sim.alien().fallen) return '외계 제국은 이미 몰락했습니다.'; n.expedition = !n.expedition; Sim.log(n.expedition ? '🚀 ' + n.name + '이(가) ' + Sim.alien().name + '에 대한 우주 원정을 개시했습니다!' : '🛰 ' + n.name + '이(가) 우주 원정을 중단했습니다.', 'major', Sim.alive().map((x) => x.id)); },
  strike(p, a) { const n = leaderN(p), pr = G.S.provinces[+a.v]; if (!n) return '권한 없음'; if (!pr || !Sim.atWar(n.id, pr.owner)) return '전쟁 중인 국가의 지역만 타격할 수 있습니다.'; return Sim.missileStrike(n, pr, a.u); },
  sat(p, a) { return RT.satAct(p, a); },
  crewUp(p) { return RT.crewUp(p); },
  enterRoom(p) { return RT.enterRoom(p); },
  roomUse(p, a) { return RT.roomUse(p, a); },
  baseBuild(p, a) {
    const n = P.nation(p);
    if (!n || n.leaderPid !== p.id) return '국가 원수만 기지를 건설할 수 있습니다.';
    const e = Sim.buildBase(n, a.type, +a.x, +a.y, { secret: !!a.secret, name: a.name ? String(a.name).slice(0, 24) : null });
    if (!e) G.Net.notify(p.id, G.BASE_TYPES[a.type].icon + ' ' + G.BASE_TYPES[a.type].name + ' 건설 완료!', 'good');
    return e;
  },
  baseDemolish(p, a) {
    const n = P.nation(p);
    if (!n || n.leaderPid !== p.id) return '국가 원수만 가능합니다.';
    const b = Sim.bases(n).find((q) => q.id === +a.v); if (!b) return;
    n.bases = n.bases.filter((q) => q !== b); RT.vehicles.forEach((v) => { if (v.baseId === b.id) v.dead = true; });
    G.Net.notify(p.id, b.name + ' 철거', 'info');
  },
  baseSecret(p, a) {
    const n = P.nation(p);
    if (!n || n.leaderPid !== p.id) return '국가 원수만 가능합니다.';
    if (!n.techs.bas_secret) return '비밀 기지 기술이 필요합니다.';
    const b = Sim.bases(n).find((q) => q.id === +a.v); if (!b) return;
    b.secret = !b.secret; RT.vehicles.forEach((v) => { if (v.baseId === b.id) v.secret = b.secret; });
  },
  sonar(p) { return RT.sonarAct(p); },
  transit(p, a) { return RT.transit(p, a); },
  transitList(p, a) { const h = p._e; if (!h) return; const from = G.World.cities.find((c) => Math.hypot(h.x - c.stations[a.mode].x, h.y - c.stations[a.mode].y) < 30); if (!from) return '정류장/역 근처가 아닙니다.'; G.Net.send(p.id, { t: 'transit', mode: a.mode, cid: from.id, list: RT.transitDests(p, a.mode, from) }); },
  gov(p, a) { return RT.govAct(p, a); },
  // 인베이전 상태 전달
  hjump(p, a) { return RT.hyperJump(p, +a.x, +a.y); },
  pod(p, a) { return RT.podAct(p, a); },
  odm(p, a) { return RT.odmAct(p, a); },
  warDark(p, a) { return RT.warDark(p, a); },
  cpcRemote(p, a) { return RT.cpcRemote(p, a); },
  anc(p, a) { return RT.ancSkill(p, a); },
  warGate(p) { return RT.warGateMode(p); },
  minvEnter(p) { return RT.minvEnter(p); },
  minvExit(p) { const h = p._e; if (!h || !(h.z > 20000)) return '외계 마더쉽에 있지 않습니다.'; if (h.aboard || (h.veh && h.veh.d.mother)) return '모선에 탑승 중입니다 — 모선은 격침 후 자동 귀환합니다.'; RT.minvExit(p); },
  minvCall(p) { return RT.minvCall(p); },
  dark(p, a) { return RT.darkEnter(p, a.x, a.y); },
  darkGate(p) { return RT.darkGate(p); },
  tmTravel(p, a) { const r = RT.tmTravel(p, a.i); if (!r) Object.values(G.S.players).forEach((q) => q.online && pushState(q)); return r; },
  tmReturn(p) { const r = RT.tmReturn(p); if (!r) Object.values(G.S.players).forEach((q) => q.online && pushState(q)); return r; },
  tmSpeed(p, a) { const r = RT.tmSpeed(p, a.k); if (!r) pushState(p); return r; },
  tmResearch(p) { const r = RT.tmResearch(p); if (!r) pushState(p); return r; },
  emergency(p) { return RT.emergency(p); },
  msUse(p) { return RT.msUse(p); },
  msDeploy(p) {
    const n = P.nation(p), h = p._e;
    if (!n || !h) return '소속 국가가 없습니다.';
    if (n.leaderPid !== p.id && p.rank < 15) return '국가 원수 또는 ' + G.RANKS[15].name + ' 이상만 모선을 출격시킬 수 있습니다.';
    if (n.mother) return '모선은 이미 출격해 있습니다. (탑승 버튼으로 승선)';
    if ((n.stock.u_mothership || 0) < 1) return '모선이 없습니다. (미래 과학 → 모선 연구 후 생산)';
    n.stock.u_mothership -= 1;
    n.mother = { x: Math.round(h.x), y: Math.round(h.y), yaw: 0, alt: 1000 };
    RT.motherTick();
    Sim.log('🛸 ' + n.name + '의 모선이 출격했습니다! 하늘이 가려집니다.', 'major', Sim.alive().map((x) => x.id));
    return null;
  },
  msBoard(p, a) {
    const n = P.nation(p), h = p._e;
    if (!n || !h || h.dead) return;
    const v = RT.msOf(n.id);
    if (!v) return '출격한 모선이 없습니다.';
    RT.msBoard(p, v, h);
    if (a && a.seat === 'pilot') { h.lx = RT.MS.stations.pilot[0] - 3; h.ly = 0; const w = RT.msToWorld(v, h.lx, h.ly); h.x = w.x; h.y = w.y; return RT.msUse(p); }
    return null;
  },
  orbit(p, a) {
    const n = P.nation(p), c = nearCity(p, 'armory', 60, true), h = p._e;
    if (!n || !c) return '자국 병기창에서만 궤도 발사할 수 있습니다.';
    if (h.veh) return '도보 상태에서만 가능합니다.';
    const F = RT.fortressState();
    if (!F) return '외계 제국은 이미 몰락했습니다.';
    if (F.down) return '궤도 요새가 파괴되어 재건 중입니다. (' + (30 - (G.S.day - F.downDay)) + '일 후)';
    if (!n.techs.spc_xeno) return '우주 개발 → 외계 문명 접촉 기술이 필요합니다.';
    const d = G.VEHICLES.spacefighter;
    if (n.leaderPid !== p.id && p.rank < d.rank) return G.RANKS[d.rank].name + ' 이상만 사용할 수 있습니다.';
    if ((n.stock.u_spacefighter || 0) < 1) return '우주 전투기 재고가 없습니다. (생산 필요)';
    n.stock.u_spacefighter -= 1;
    const ang = Math.random() * 6.28;
    const v = RT.mkVehicle('spacefighter', F.x + Math.cos(ang) * 3500, F.y + Math.sin(ang) * 3500, ang + Math.PI, p.nation, a.lo, n);
    v.z = F.z - 300; v.spd = 320; v.thr = 0.7; RT.setEuler(v);
    v.unit = 'u_spacefighter'; v.keep = true;
    h.x = v.x; h.y = v.y; h.z = v.z;
    RT.enterVehicle(h, v);
    G.Net.notify(p.id, '🚀 궤도 발사! 외계 궤도 요새가 전방에 있습니다. 갑판에 착륙(속도 줄이고 F)하거나 포탑·코어를 공격하세요.', 'major');
  },
  jugg(p, a) { const n = leaderN(p), pr = G.S.provinces[+a.v]; if (!n) return '권한 없음'; if (!pr || !Sim.atWar(n.id, pr.owner)) return '전쟁 중인 국가의 지역만 타격할 수 있습니다.'; if ((n.stock.u_juggernaut || 0) < 1) return '저거넛 캐논이 없습니다. (테크: 저거넛 캐논 → 생산)'; pr._jugg = true; Sim.nuke(n, pr); return null; },
  appoint(p, a) { return P.appoint(p, a.post, a.v); },
  // 작전 지휘
  airOrder(p, a) { const n = P.nation(p); if (!n) return '소속 국가가 없습니다.'; return Cmd.create(p, n, a, false); },
  flightCmd(p, a) { return Cmd.command(p, a.oid, a.v); },
  joinFlight(p, a) { return Cmd.join(p, a.oid); },
  frontPri(p, a) { const n = P.nation(p); if (!n || !P.canArmy(p)) return '지상군 지휘권이 없습니다. (준장 이상 또는 육군참모총장·국방장관)'; n.frontPri[+a.prov] = G.clamp(+a.v || 1, 0.2, 3); Sim.log('🎖 ' + p.name + ': ' + G.S.provinces[+a.prov].name + ' 전선 우선순위 ' + n.frontPri[+a.prov], 'politics', [n.id]); },
  posture(p, a) { const n = P.nation(p); if (!n || !P.canArmy(p)) return '지상군 지휘권이 없습니다.'; if (!['attack', 'hold', 'normal'].includes(a.v)) return; if (a.v === 'normal') delete n.frontPosture[+a.prov]; else n.frontPosture[+a.prov] = a.v; Sim.log('🎖 ' + p.name + ': ' + G.S.provinces[+a.prov].name + ' 전선 태세 → ' + ({ attack: '총공세', hold: '방어 고수', normal: '일반' }[a.v]), 'politics', [n.id]); },
};
const canAdmin = (p) => !!(host.debug || host.adminAll || p.admin);
// 테스트용 관리자 명령
ACTS.admin = function (p, a) {
  if (!canAdmin(p)) return '관리자 권한이 없습니다.';
  const h = p._e, n = P.nation(p), v = a.v;
  const say = (m) => G.Net.notify(p.id, '🛠 ' + m, 'info');
  switch (a.op) {
    case 'money': p.money += +v || 0; if (n && n.leaderPid === p.id) n.treasury += +v || 0; return say('자금 ' + G.money(+v) + (n && n.leaderPid === p.id ? ' (국고에도 지급)' : ''));
    case 'rank': p.rank = G.clamp(+v, 0, 17); p.merit = G.RANKS[p.rank].merit; return say('계급 → ' + G.RANKS[p.rank].name);
    case 'god': p.god = !p.god; return say('무적 ' + (p.god ? '켜짐' : '꺼짐'));
    case 'heal': if (h) { h.hp = h.maxHp; if (h.veh) { h.veh.hp = h.veh.maxHp; h.veh.mag = h.veh.weapons.map((w) => G.WEAPONS[w].mag); } } return say('치료·보급');
    case 'weapons': if (n) G.PERSONAL_WEAPONS.forEach((w) => { if (!p.weapons.includes(w)) p.weapons.push(w); }); else p.weapons = G.PERSONAL_WEAPONS.slice(); return say('모든 화기 지급');
    case 'tech': {
      if (!n) return '소속 국가가 없습니다.';
      const list = v === 'all' ? G.TECHS : v === 'nofut' ? G.TECHS.filter((t) => t.br !== 'fut') : G.TECH[v] ? [G.TECH[v]] : [];
      const addReq = (t) => { if (n.techs[t.id]) return; t.req.forEach((r) => addReq(G.TECH[r])); n.techs[t.id] = true; };
      list.forEach(addReq); n._eff = null; Sim.autoProd(n); Sim.updateDev();
      return say('기술 해금: ' + (v === 'all' ? '전체' : v === 'nofut' ? '현대까지' : G.TECH[v] ? G.TECH[v].name : '?'));
    }
    case 'stock': if (!n || !G.UNITS[a.u]) return '국가/부대 오류'; n.stock[a.u] = (n.stock[a.u] || 0) + (+v || 1); return say(G.UNITS[a.u].name + ' +' + (+v || 1));
    case 'spawn': {
      const d = G.VEHICLES[v];
      if (!d || !h) return '장비 오류';
      if (h.veh) RT.exitVehicle(h.veh, true);
      let x = h.x + Math.cos(h.yaw) * 12, y = h.y + Math.sin(h.yaw) * 12;
      if (d.kind === 'ship' && d.grav) { x = h.x; y = h.y; }
      else if (d.kind === 'ship') { const w = G.World.isWater(h.x, h.y) ? { x: h.x, y: h.y } : G.World.randomWater(h.x, h.y, 50, 4000); if (!w) return '근처에 바다가 없습니다.'; x = w.x; y = w.y; }
      const veh = RT.mkVehicle(v, x, y, h.yaw, p.nation, a.lo || 'aa', n);
      veh.keep = true;
      if (h.z > 20000) { const fz = RT.floorAt(x, y, h.z); veh.z = fz + (d.kind === 'jet' ? 300 : d.grav ? 60 : d.hover ? 10 : 0); if (d.kind === 'jet') { veh.spd = d.speed * 0.6; veh.thr = 0.7; RT.setEuler(veh); } h.x = veh.x; h.y = veh.y; RT.enterVehicle(h, veh); return say(d.name + ' 소환'); }
      if (d.kind === 'jet') { veh.z = G.World.surface(x, y) + 500; veh.spd = d.speed * 0.6; veh.thr = 0.7; RT.setEuler(veh); }
      if (d.kind === 'heli') veh.z = G.World.surface(x, y) + 2;
      if (d.grav) veh.z = G.World.surface(x, y) + (d.giant ? 250 : 40);
      h.x = veh.x; h.y = veh.y;
      RT.enterVehicle(h, veh);
      return say(d.name + ' 소환');
    }
    case 'tp': {
      if (!h) return;
      let x = +a.x, y = +a.y;
      if (a.city !== undefined) { const c = G.World.cities[+a.city]; x = c.hq.x + 25; y = c.hq.y + 25; }
      if (h.veh && h.veh.d.kind !== 'jet' && h.veh.d.kind !== 'heli') RT.exitVehicle(h.veh, true);
      const pos = G.World.collides(x, y, 0.5) ? G.World.randomWalkable(x, y, 1, 300) || { x, y } : { x, y };
      const tgt = h.veh || h;
      tgt.x = pos.x; tgt.y = pos.y;
      if (!h.veh) h.z = G.World.ground(pos.x, pos.y);
      else if (h.veh.d.kind === 'jet' || h.veh.d.kind === 'heli') h.veh.z = Math.max(h.veh.z, G.World.surface(pos.x, pos.y) + 300);
      return say('순간이동');
    }
    case 'join': { const t = G.S.nations[+v]; if (!t || t.dead) return '국가 오류'; if (p.nation >= 0 && p.nation !== t.id) { if (P.isLeader(p)) P.loseLeadership(P.nation(p), '관리자 이동'); P.leave(p, true); } p.wanted = {}; p.betrayed = []; if (p.nation !== t.id) P.join(p, t.id); return say(t.name + ' 소속'); }
    case 'leader': if (!n) return '소속 국가가 없습니다.'; P.becomeLeader(n, p.id, '(관리자)'); return;
    case 'war': { const t = G.S.nations[+v]; if (!n || !t || t === n) return '대상 오류'; Sim.declareWar(n, t, '(관리자)'); return; }
    case 'peace': { const w = G.S.wars.find((x) => n && ((x.a === n.id && x.b === +v) || (x.b === n.id && x.a === +v))); if (w) Sim.makePeace(w, '(관리자)'); return; }
    case 'unwanted': p.wanted = {}; return say('수배 해제');
    case 'mother': { if (!n) return '국가 없음'; n.techs.fut_mothership = true; n.techs.fut_hyperjump = true; if (!n.mother) n.mother = { x: Math.round(h.x), y: Math.round(h.y), yaw: 0, alt: 800 }; RT.motherTick(); RT.msBoard(p, RT.msOf(n.id), h); return say('모선 출격 + 탑승'); }
    case 'invasion': { if (v === 'win') { Sim.invasionStart(); Sim.invasionEnd(n ? n.id : -1, p.name); return say('플래닛 인베이전 격퇴 처리 (메카 해금)'); } return Sim.invasionStart('(관리자)') ? say('플래닛 인베이전 시작') : '이미 진행 중이거나 격퇴됨'; }
    case 'minv': {
      if (!Sim.invasionWon()) { Sim.invasionStart(); Sim.invasionEnd(n ? n.id : -1, p.name); }
      const M = RT.minvState(); if (M.down) { M.down = false; M.heartHp = 0; RT.minvOff = 0; }
      if (v === 'core' || v === 'top') { const K = G.amsKeys(), A = G.AMS, e = h.veh || h; p._minvRet = p._minvRet || { x: e.x, y: e.y, z: e.z }; e.x = K.core.x - (v === 'top' ? 3000 : 1400); e.y = K.core.y; e.z = v === 'top' ? A.z + A.H + (h.veh && h.veh.d.kind === 'jet' ? 300 : 2) : A.z + (h.veh && h.veh.d.kind === 'jet' ? 300 : h.veh && h.veh.d.hover ? 10 : 0); if (h.veh && h.veh.q) RT.setEuler(h.veh); h.x = e.x; h.y = e.y; h.z = e.z; h.air = false; h.protect = RT.t + 6; return say(v === 'top' ? '외계 마더쉽 외피 위로 이동' : '외계 마더쉽 코어 앞으로 이동'); }
      if (v === 'off') { const c = RT.vehicles.find((x) => x.minv === 'core'); if (c) { RT._dmgCtx = { jugg: true }; RT.minvGate(c, 1, h); RT._dmgCtx = null; return say('코어 정지 처리'); } return '코어 없음 (마더쉽 안에서 사용)'; }
      if (v === 'win') { RT.minvVictory(p); return say('외계 마더쉽 격침 처리'); }
      return RT.minvEnter(p) || say('외계 마더쉽 진입');
    }
    case 'dd': { if (!n) return '국가 없음'; n.minvWon = true; ['fut_msup', 'dd_dark', 'dd_time', 'wm_frame', 'wm_stinger', 'wm_saurer', 'wm_mad'].forEach((t) => { const addReq = (x) => { if (n.techs[x]) return; G.TECH[x].req.forEach(addReq); n.techs[x] = true; }; addReq(t); }); n._eff = null; n.stock.u_dstinger = (n.stock.u_dstinger || 0) + 2; Sim.autoProd(n); return say('마더쉽 인베이드 클리어 + 다크 디멘션·타임머신·데스스팅거 해금'); }
    case 'odm': { if (!n) return '국가 없음'; ['inf_odm', 'inf_odmap', 'inf_tspear'].forEach((t) => { const add = (x) => { if (n.techs[x]) return; G.TECH[x].req.forEach(add); n.techs[x] = true; }; add(t); }); n._eff = null; p.odm = null; return say('입체기동장치·대인 입체기동장치·뇌창 해금 (G: 장착)'); }
    case 'dsi': { if (h.veh) RT.exitVehicle(h.veh, true); const st = RT.vehicles.filter((x) => !x.dead && x.d.war).sort((a, b) => Math.hypot(a.x - h.x, a.y - h.y) - Math.hypot(b.x - h.x, b.y - h.y))[0]; if (!st) return '근처에 데스스팅거가 없습니다.'; return RT.dsiEnter(p, st) || say('데스스팅거 내부 진입'); }
    case 'snap': { G.S.tmSnaps = G.S.tmSnaps || []; G.S.tmSnaps.push(RT.tmSnapshot()); return say('타임머신 기록 저장 (D+' + G.S.day + ')'); }
    case 'fort': { const F = RT.fortressState(); if (!F) return say('외계 제국 없음'); if (F.down) { F.down = false; F.turrets = 10; F.core = true; } if (h.veh) RT.exitVehicle(h.veh); h.x = F.x + 200; h.y = F.y; h.z = F.z + G.FORTRESS.deck; h.air = false; h.protect = RT.t + 8; return say('궤도 요새 갑판으로 이동'); }
    case 'alien': { const A = Sim.alien(); A.hp = 1; if (n) { n.techs.spc_xeno = true; n.expedition = true; n.stock.u_spacecruiser = (n.stock.u_spacecruiser || 0) + 5; } Sim.space(); return say('외계 제국 몰락 처리'); }
    case 'ufo': { if (!h) return; const a = Math.random() * 6.28, u = RT.mkVehicle('ufo', h.x + Math.cos(a) * 900, h.y + Math.sin(a) * 900, a + Math.PI, -7, 'aa', null); u.ai = 'mil'; u.z = G.World.surface(u.x, u.y) + 300; u.spd = 200; u.objective = { x: h.x, y: h.y }; RT.setEuler(u); return say('외계 전투정 소환'); }
    case 'days': { const k = G.clamp(+v || 1, 1, 500); for (let i = 0; i < k; i++) Sim.day(false); return say(k + '일 진행 (D+' + G.S.day + ')'); }
    case 'daySec': G.S.settings.daySec = G.clamp(+v || 60, 5, 3600); return say('하루 길이 ' + G.S.settings.daySec + '초');
    case 'enemy': {
      if (!h) return;
      const foe = G.S.nations.find((x) => !x.dead && n && Sim.atWar(n.id, x.id)) || G.S.nations.find((x) => !x.dead && x.id !== p.nation);
      if (!foe) return '적국 없음';
      if (n && !Sim.atWar(n.id, foe.id)) Sim.declareWar(n, foe, '(관리자 테스트)');
      if (v === 'tank') { const vt = RT.pickMilVehicle(foe, false) || 'tank'; const pos = G.World.randomWalkable(h.x, h.y, 150, 300); if (pos) RT.spawnMilVehicle(foe, vt, pos.x, pos.y, { objective: { x: h.x, y: h.y } }); }
      else if (v === 'ship') { const pos = G.World.randomWater(h.x, h.y, 1500, 3500); if (!pos) return '근처에 바다가 없습니다.'; RT.spawnMilVehicle(foe, G.pick(['patrol', 'destroyer']), pos.x, pos.y, { objective: { x: h.x, y: h.y } }); }
      else for (let i = 0; i < 6; i++) { const pos = G.World.randomWalkable(h.x, h.y, 60, 160); if (pos) RT.spawnSoldier(foe, pos.x, pos.y, { front: true, objective: { x: h.x, y: h.y }, hunter: h }); }
      return say(foe.name + ' 병력 소환 (' + (v || '보병') + ')');
    }
  }
  return '알 수 없는 명령';
};
ACTS.dbg = function (p, a) {
  if (!host.debug) return '디버그 비활성';
  const h = p._e;
  if (a.x !== undefined && h) { if (h.veh) RT.exitVehicle(h.veh, true); h.x = +a.x; h.y = +a.y; h.z = G.World.ground(h.x, h.y); }
  if (a.setNation !== undefined) { p.nation = +a.setNation; }
  if (a.rank !== undefined) { p.rank = +a.rank; p.merit = G.RANKS[p.rank].merit; }
  if (a.money) p.money += +a.money;
  const n = P.nation(p);
  if (n && a.stock) { for (const k in a.stock) n.stock[k] = (n.stock[k] || 0) + +a.stock[k]; }
  if (n && a.techs) { a.techs.forEach((t) => (n.techs[t] = true)); n._eff = null; }
  if (a.war !== undefined && n) Sim.declareWar(n, G.S.nations[+a.war], 'debug');
  if (a.estock) { const t = G.S.nations[+a.estock.n]; for (const k in a.estock.s) t.stock[k] = (t.stock[k] || 0) + a.estock.s[k]; for (const k of a.estock.techs || []) t.techs[k] = true; t._eff = null; }
  if (a.leader && n) P.becomeLeader(n, p.id, 'debug');
};

function onMessage(ws, msg) {
  let m;
  try { m = JSON.parse(msg); } catch (e) { return; }
  if (m.t === 'login') return login(ws, m);
  const p = ws.pid && G.S.players[ws.pid];
  if (!p) return;
  if (m.t === 'in') { p.input = m; return; }
  if (m.t === 'chat') { const text = String(m.msg || '').slice(0, 200).trim(); if (text) chat({ from: p.name, msg: text, ch: m.ch === 'nation' && p.nation >= 0 ? 'nation' : 'all', nation: p.nation }); return; }
  if (m.t === 'state') return pushState(p);
  if (m.t === 'act') {
    const f = ACTS[m.a];
    if (!f) return;
    let r;
    try { r = f(p, m); } catch (e) { console.error('act error', m.a, e); r = '오류'; }
    if (r) send(ws, { t: 'toast', msg: r, type: 'bad' });
    pushState(p);
  }
}

// 통신 교란: 호출·순간이동 계열 행동 차단
for (const k of ['emergency', 'sat', 'hjump', 'msBoard', 'msDeploy', 'minvCall', 'dark', 'transit', 'crewUp']) {
  const f0 = ACTS[k]; if (!f0) continue;
  ACTS[k] = (p, a) => { const j = RT.jamLeft(p); if (j) return '📡 통신 교란 중 — 호출·순간이동 불가 (' + j + '초)'; return f0(p, a); };
}
{ const f0 = ACTS.roomUse; if (f0) ACTS.roomUse = (p, a) => { const j = RT.jamLeft(p); if (j && a && a.v === 'recall') return '📡 통신 교란 중 — 모선 호출 불가 (' + j + '초)'; return f0(p, a); }; }
function hashPw(pw, salt) { return host.hash(String(pw), salt); }
function login(ws, m) {
  const name = String(m.name || '').trim().slice(0, 16), pw = String(m.pass || '');
  if (name.length < 2 || pw.length < 4) return send(ws, { t: 'loginErr', msg: '이름 2자 이상, 비밀번호 4자 이상' });
  let acc = accounts[name];
  if (m.mode === 'register') {
    if (acc) return send(ws, { t: 'loginErr', msg: '이미 존재하는 이름입니다.' });
    const salt = host.randHex(16);
    const pid = 'p' + host.randHex(6);
    acc = accounts[name] = { salt, hash: hashPw(pw, salt), pid };
    const p = (G.S.players[pid] = P.create(pid, name));
    let c;
    if (m.start === 'join') {
      const n = G.pick(Sim.alive());
      c = G.World.cities[n.capital];
      P.join(p, n.id);
      p.weapons = ['pistol', 'rifle']; p.cur = 1;
    } else {
      const neutral = G.S.provinces.filter((q) => q.owner === -1);
      c = G.World.cities[(neutral.length ? G.pick(neutral) : G.pick(G.S.provinces)).id];
    }
    p.x = c.hq.x + 25; p.y = c.hq.y + 25;
    save();
  } else {
    if (!acc || hashPw(pw, acc.salt) !== acc.hash) return send(ws, { t: 'loginErr', msg: '이름 또는 비밀번호가 틀립니다.' });
  }
  const p = G.S.players[acc.pid];
  p.admin = (host.admins || []).includes(name);
  const old = clients.get(p.id);
  if (old && old !== ws) { send(old, { t: 'kicked' }); old.close(); }
  ws.pid = p.id;
  clients.set(p.id, ws);
  p.online = true;
  if (!p._e) RT.spawnPlayer(p, p.x, p.y, false);
  send(ws, { t: 'welcome', pid: p.id, seed: G.S.seed, missed: G.S.lastMissed || 0 });
  G.S.lastMissed = 0;
  pushState(p);
  send(ws, { t: 'chatlog', list: G.S.chat.filter((c) => c.ch === 'all' || c.nation === p.nation).slice(-40) });
  chat({ from: '📢', msg: p.name + ' 접속', ch: 'all' });
}


let dayT = 0, spawnT = 0, snapT = 0, saveT = 0, last = Date.now();
const TICK = 1 / 30;
function tick() {
  const now = Date.now();
  let dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  const t0 = Date.now();
  try {
    RT.update(dt);
    dayT += dt * (G.S.timeSpeed || 1);
    if (dayT >= G.S.settings.daySec) {
      dayT = 0;
      Sim.day(false);
      for (const p of Object.values(G.S.players)) if (p.online) pushState(p);
    }
    spawnT -= dt;
    if (spawnT <= 0) { spawnT = 0.7; RT.spawner(); }
    snapT -= dt;
    if (snapT <= 0) {
      snapT = 1 / 15;
      for (const [pid, ws] of clients) {
        const s = snapFor(G.S.players[pid], ws.lastTm);
        if (s) { send(ws, s); ws.lastTm = RT.t; }
      }
    }
    saveT += dt;
    if (saveT > 60) { saveT = 0; save(); }
  } catch (e) { console.error('tick error', e); }
  if (host.prof) {
    const ms = Date.now() - t0;
    prof.n++; prof.sum += ms; prof.max = Math.max(prof.max, ms);
    if (prof.n >= 300) { host.log('tick avg', (prof.sum / prof.n).toFixed(2), 'ms max', prof.max.toFixed(1), 'humans', RT.humans.length, 'veh', RT.vehicles.length, 'projs', RT.projs.length); prof.n = prof.sum = prof.max = 0; }
  }
}
const prof = { n: 0, sum: 0, max: 0 };

module.exports = {
  init(opts) { host = opts; boot(); },
  tick, save,
  // conn: { send(str), close(), readyState } — 반환: { message(str), close() }
  connect(conn) {
    conn.lastTm = 0;
    return {
      message: (d) => onMessage(conn, d),
      close: () => {
        if (!conn.pid || clients.get(conn.pid) !== conn) return;
        const p = G.S.players[conn.pid];
        clients.delete(conn.pid);
        p.online = false;
        RT.removePlayer(p);
        save();
      },
    };
  },
  ACTS, stateFor, snapFor,
};

};
const __cache = {};
function __resolve(from, name) {
  const parts = from.split('/'); parts.pop();
  for (const p of name.split('/')) { if (p === '..') parts.pop(); else if (p !== '.') parts.push(p); }
  return parts.join('/');
}
function __require(from, name) {
  const key = __resolve(from, name);
  if (__cache[key]) return __cache[key].exports;
  if (!__defs[key]) throw new Error('module not found: ' + key);
  const module = { exports: {} };
  __cache[key] = module;
  __defs[key](module, module.exports, (n) => __require(key, n));
  return module.exports;
}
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
