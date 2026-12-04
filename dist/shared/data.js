'use strict';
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
