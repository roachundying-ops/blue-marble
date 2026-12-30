(() => {
  'use strict';

  /**
   * [선택] 친구들과 실시간 채팅·랭킹·대박 중계를 공유하려면
   * 아래에 Firebase Realtime Database URL을 넣고 GitHub Pages에 올리세요.
   * 예: 'https://my-royal-club-default-rtdb.firebaseio.com'
   */
  const DEFAULT_FIREBASE_URL = 'https://game-d440c-default-rtdb.firebaseio.com';
  const {
    CHAR_SKINS, CHAR_EYES, CHAR_MOUTHS, CHAR_HAIRS, CHAR_HAIR_COLORS,
    CHAR_OUTFITS, CHAR_HATS, CHAR_ACCS, CHAR_BGS, CHAR_PETS,
    DEFAULT_CHAR_LOOK, GACHA_SSR_PETS, GACHA_SR_POOL,
    pickCatalog, normalizeCharLook, buildPixelCharOps, renderCharacterSvg,
    buildPixelPetOps, renderPetSvg, drawLobbyPet, drawLobbyCharacter,
  } = window.RoyalAvatar;

  const SAVE_KEY = 'royal_club_casino_v1';
  const ACCOUNTS_LOCAL_KEY = 'royal_club_accounts_v1';
  const AVATARS = ['🎩', '👑', '🦊', '🐯', '🦁', '🐱', '🐶', '🐼', '🐸', '🐧', '🦄', '💎'];
  const SUITS = ['♠', '♥', '♦', '♣'];
  const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

  // 2D 카지노 로비 테이블 좌표 (정규화 0..1 · 5+5 배치)
  const LOBBY_ZONES = [
    { id: 'baccarat',  name: '바카라',   sub: 'BACCARAT',    x: 0.12, y: 0.24, w: 0.155, h: 0.15, standX: 0.12, standY: 0.36, accent: '#3b82f6' },
    { id: 'blackjack', name: '블랙잭',   sub: 'BLACKJACK',   x: 0.31, y: 0.22, w: 0.155, h: 0.15, standX: 0.31, standY: 0.34, accent: '#10b981' },
    { id: 'roulette',  name: '룰렛',     sub: 'ROULETTE',    x: 0.50, y: 0.21, w: 0.155, h: 0.15, standX: 0.50, standY: 0.33, accent: '#f43f5e' },
    { id: 'plinko',    name: '플링코',   sub: 'PLINKO',      x: 0.69, y: 0.22, w: 0.155, h: 0.15, standX: 0.69, standY: 0.34, accent: '#38bdf8' },
    { id: 'hilo',      name: '하이로우', sub: 'HI-LO',       x: 0.88, y: 0.24, w: 0.155, h: 0.15, standX: 0.88, standY: 0.36, accent: '#fbbf24' },
    { id: 'horse',     name: '경마',     sub: 'DERBY',       x: 0.12, y: 0.78, w: 0.155, h: 0.15, standX: 0.12, standY: 0.65, accent: '#d97706' },
    { id: 'sicbo',     name: '식보',     sub: 'SIC BO',      x: 0.31, y: 0.80, w: 0.155, h: 0.15, standX: 0.31, standY: 0.67, accent: '#a855f7' },
    { id: 'slots',     name: '슬롯',     sub: '777 SLOTS',   x: 0.50, y: 0.80, w: 0.155, h: 0.15, standX: 0.50, standY: 0.67, accent: '#e5c07b' },
    { id: 'poker',     name: '포커',     sub: 'VIDEO POKER', x: 0.69, y: 0.80, w: 0.155, h: 0.15, standX: 0.69, standY: 0.67, accent: '#ec4899' },
    { id: 'holdem',    name: '홀덤',     sub: 'HOLDEM',      x: 0.88, y: 0.78, w: 0.155, h: 0.15, standX: 0.88, standY: 0.65, accent: '#14b8a6' },
  ];
  // 🚉 서울역 광장 (좌측 중앙 — 서 있으면 '동냥 중', 캐릭터 클릭/E키로 직접 후원!)
  const SEOUL_STATION = { x: 0.21, y: 0.505, r: 0.095 };
  // 👑 VVIP 하이롤러 룸 (우측 중앙 — 총자산 100억+ 전용!)
  const VIP_ROOM = { x: 0.79, y: 0.505, r: 0.095 };
  const VIP_WHEEL_MIN_WEALTH = 10000000000; // 100억
  const VIP_WHEEL_MIN_BET = 100000000;      // 1억
  function isInVipRoom(px, py) {
    return Math.abs(px - VIP_ROOM.x) <= VIP_ROOM.r * 1.15 && Math.abs(py - VIP_ROOM.y) <= VIP_ROOM.r * 0.78;
  }
  const SEOUL_GIVE_LINES = [
    '자, 밥 사먹어라!',
    '오늘 땄으니까 쏜다~',
    '여기 동냥이요!',
    '추운데 국밥 한 그릇!',
    '행운의 시드머니!',
    '역전해서 돌아와라!',
  ];
  const SEOUL_RECV_LINES = [
    '감사합니다 형님!!',
    '어르신 복 받으실 겁니다!',
    '오예 오늘 국밥 각!',
    '평생 모시겠습니다!!',
    '이걸로 역전 가즈아!!',
    '충성충성!! 감사합니다!',
  ];
  function pickRandLine(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }
  function isInSeoulStation(x, y) {
    return Math.hypot((x ?? 0.5) - SEOUL_STATION.x, (y ?? 0.5) - SEOUL_STATION.y) <= SEOUL_STATION.r;
  }

  // 유럽식 룰렛 37칸 실제 순서
  const WHEEL_ORDER = [
    0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10,
    5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26,
  ];
  const RED_NUMS = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);

  // 777 슬롯 심볼 (가중치 & 배당)
  const SLOT_SYMBOLS = [
    { sym: '🍒', weight: 32, mult3: 5 },
    { sym: '🍋', weight: 25, mult3: 8 },
    { sym: '🔔', weight: 18, mult3: 14 },
    { sym: '💎', weight: 13, mult3: 25 },
    { sym: '👑', weight: 8,  mult3: 50 },
    { sym: '7️⃣', weight: 4,  mult3: 0, jackpot: true },
  ];
  const SLOT_TOTAL_W = SLOT_SYMBOLS.reduce((s, x) => s + x.weight, 0);

  // 경마 (Royal Derby) 6두 출주마 (매 경기 랜덤 컨디션 & 배당 + 고유 각질)
  const HORSE_STYLES = [
    { key: 'front',    label: '선행형' },
    { key: 'steady',   label: '안정형' },
    { key: 'closer',   label: '추입형' },
    { key: 'wildcard', label: '기복형' },
  ];
  const HORSE_CONDS = [
    { label: '🔥최상', wMin: 28, wMax: 36 },
    { label: '⚡좋음', wMin: 20, wMax: 26 },
    { label: '➖보통', wMin: 14, wMax: 18 },
    { label: '💤저조', wMin: 10, wMax: 14 },
  ];
  const HORSES = [
    { id: 0, num: 1, name: '썬더볼트',   odds: 3.4,  winProb: 1 / 6, style: 'front',    cond: HORSE_CONDS[2], color: '#2563eb' },
    { id: 1, num: 2, name: '로열크라운', odds: 3.8,  winProb: 1 / 6, style: 'steady',   cond: HORSE_CONDS[2], color: '#dc2626' },
    { id: 2, num: 3, name: '골든애로우', odds: 4.5,  winProb: 1 / 6, style: 'closer',   cond: HORSE_CONDS[2], color: '#d97706' },
    { id: 3, num: 4, name: '에메랄드',   odds: 5.2,  winProb: 1 / 6, style: 'steady',   cond: HORSE_CONDS[2], color: '#16a34a' },
    { id: 4, num: 5, name: '미드나잇',   odds: 6.0,  winProb: 1 / 6, style: 'closer',   cond: HORSE_CONDS[2], color: '#9333ea' },
    { id: 5, num: 6, name: '다크호스',   odds: 6.8,  winProb: 1 / 6, style: 'wildcard', cond: HORSE_CONDS[2], color: '#374151' },
  ];

  function rollHorseRoundStats() {
    const rawWeights = HORSES.map((h) => {
      const c = HORSE_CONDS[Math.floor(Math.random() * HORSE_CONDS.length)];
      h.cond = c;
      let w = c.wMin + Math.random() * (c.wMax - c.wMin);
      if (h.style === 'steady') w *= 1.15;
      else if (h.style === 'wildcard') w *= (0.55 + Math.random() * 1.1);
      return w;
    });
    const totalW = rawWeights.reduce((s, w) => s + w, 0);
    // 목표 환급률 94% 기준으로 공정 배당 산출 (어느 말·어느 컨디션이든 기대값 동일 ~94%)
    HORSES.forEach((h, i) => {
      const p = rawWeights[i] / totalW;
      h.odds = Math.max(1.3, Math.min(20.0, Math.round((0.94 / p) * 10) / 10));
    });
    // 6마리 전부 베팅 시 무위험 확정 수익(아비트라지) 원천 차단 (sum(1/odds) >= 1.05 보장)
    let invSum = HORSES.reduce((s, h) => s + 1 / h.odds, 0);
    if (invSum < 1.05) {
      const scale = invSum / 1.05;
      HORSES.forEach((h) => {
        h.odds = Math.max(1.2, Math.round(h.odds * scale * 10) / 10);
      });
      invSum = HORSES.reduce((s, h) => s + 1 / h.odds, 0);
    }
    // 실제 추첨 승률을 배당의 역수 비율로 정확히 동기화 (winProb * odds === 1/invSum <= 95.2%)
    HORSES.forEach((h) => {
      h.winProb = (1 / h.odds) / invSum;
    });
  }
  function getHorseStyleLabel(key) {
    return HORSE_STYLES.find((s) => s.key === key)?.label || '안정형';
  }

  const DICE_FACES = ['⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];

  function getWealthTitle(chips, debt = 0) {
    if ((Number(debt) || 0) > 0) return '[채무자]';
    const c = Number(chips) || 0;
    if (c >= 5000000000) return '[라운지 사장]';
    if (c >= 1000000000) return '[월가 지배자]';
    if (c >= 500000000)  return '[만수르]';
    if (c >= 100000000)  return '[석유왕]';
    if (c >= 20000000)  return '[재벌]';
    if (c >= 5000000)   return '[대부호]';
    if (c >= 1000000)   return '[부자]';
    if (c >= 300000)    return '[중산층]';
    if (c >= 50000)     return '[서민]';
    if (c >= 5000)      return '[알바생]';
    return '[거지]';
  }

  function getPlayerTitle(p) {
    if (!p) return '';
    if (p.hasJackpot) return '👑 잭팟 보유자';
    if ((p.winStreak || 0) >= 3) return `🔥 ${p.winStreak}연승`;
    if (p.hasUnderdog) return '🏇 역배의 신';
    if ((p.giftedTotal || 0) >= 2000) return '💸 큰손 후원자';
    return '';
  }

  function getVipTier(wagered) {
    if (wagered >= 1000000) return '다이아 VIP';
    if (wagered >= 250000) return '플래티넘';
    if (wagered >= 80000) return '골드';
    if (wagered >= 20000) return '실버';
    return '브론즈';
  }

  function defaultState() {
    return {
      playerId: 'p_' + Math.random().toString(36).slice(2, 10),
      name: 'VIP' + Math.floor(100 + Math.random() * 899),
      avatar: AVATARS[Math.floor(Math.random() * AVATARS.length)],
      room: 'royal',
      firebaseUrl: DEFAULT_FIREBASE_URL,
      profileSet: false,
      accountKey: '',
      passHash: '',
      loggedIn: false,
      lastSyncedAt: 0,
      season: 2,
      chips: 100000,
      bankBalance: 0,
      bankLogs: [],
      totalWagered: 0,
      winStreak: 0,
      jackpotPool: 0,
      muted: false,
      hideAlerts: true,
      bossScreen: 'vscode',
      baccaratRoadmap: ['B', 'B', 'P', 'T', 'B', 'P', 'P', 'B'],
      rouletteHistory: [17, 0, 32, 4, 21, 15],
      horseHistory: [1, 3, 2, 5, 1],
      horseRound: 1,
      sicboHistory: [{ sum: 12, type: 'big' }, { sum: 7, type: 'small' }, { sum: 15, type: 'big' }],
      bankruptCount: 0,
      hasJackpot: false,
      hasUnderdog: false,
      giftedTotal: 0,
      claimedDrops: [],
      ownedAuras: [],
      equippedAura: '',
      ownedColors: [],
      equippedColor: '',
      ownedFlex: [],
      ownedAvatars: [],
      ownedThemes: [],
      equippedTheme: 'classic',
      charLook: null,
      charUseLook: true,
      charOwned: [],
      dailyRemoteGift: { date: '', used: 0 },
      newYearClaimedYear: 0,
      workLv: 0,
      workCritLv: 0,
      workAutoLv: 0,
      workCount: 0,
      debt: 0,
      debtLastInterestAt: 0,
      lottoTickets: [],
      chipLogs: [],
      gamePnl: {},
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return defaultState();
      return { ...defaultState(), ...JSON.parse(raw), firebaseUrl: DEFAULT_FIREBASE_URL };
    } catch {
      return defaultState();
    }
  }

  let cloudSaveTimer = null;

  function saveState() {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(state)); } catch {}
    if (state.loggedIn && state.accountKey && state.passHash) {
      saveAccountToLocalStore(extractAccountPayload());
      scheduleCloudAccountSave();
    }
  }

  function normalizeAccountKey(name) {
    const cleaned = String(name || '').trim().toLowerCase().replace(/[.$#[\]/\s]+/g, '_').replace(/^_+|_+$/g, '');
    return cleaned || ('user_' + Math.random().toString(36).slice(2, 8));
  }

  const PBKDF2_ITERATIONS = 100000;

  function bytesToHex(bytes) {
    return Array.from(bytes).map((b) => b.toString(16).padStart(2, '0')).join('');
  }

  function hexToBytes(hex) {
    const out = new Uint8Array(hex.length / 2);
    for (let i = 0; i < out.length; i++) {
      out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
    }
    return out;
  }

  function timingSafeEqual(a, b) {
    if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
    let diff = 0;
    for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
    return diff === 0;
  }

  async function legacyHashPassword(accKey, password) {
    const input = `rc_v1:${accKey}:${password}`;
    if (window.crypto && window.crypto.subtle) {
      try {
        const enc = new TextEncoder().encode(input);
        const buf = await window.crypto.subtle.digest('SHA-256', enc);
        return bytesToHex(new Uint8Array(buf));
      } catch {}
    }
    // file:// 환경 등 subtle 미지원 시 결정적 폴백 해시 (dual FNV-1a)
    let h1 = 0x811c9dc5;
    let h2 = 0x01000193;
    for (let i = 0; i < input.length; i++) {
      const c = input.charCodeAt(i);
      h1 ^= c;
      h1 = Math.imul(h1, 0x01000193);
      h2 ^= (c + i);
      h2 = Math.imul(h2, 0x85ebca6b);
    }
    return ((h1 >>> 0).toString(16).padStart(8, '0') + (h2 >>> 0).toString(16).padStart(8, '0'));
  }

  async function derivePbkdf2(password, saltBytes, iterations = PBKDF2_ITERATIONS) {
    const enc = new TextEncoder();
    const keyMat = await window.crypto.subtle.importKey(
      'raw',
      enc.encode(password),
      'PBKDF2',
      false,
      ['deriveBits']
    );
    const bits = await window.crypto.subtle.deriveBits(
      { name: 'PBKDF2', salt: saltBytes, iterations, hash: 'SHA-256' },
      keyMat,
      256
    );
    return bytesToHex(new Uint8Array(bits));
  }

  async function createPasswordHash(accKey, password) {
    if (window.crypto && window.crypto.subtle && window.crypto.getRandomValues) {
      try {
        const salt = window.crypto.getRandomValues(new Uint8Array(16));
        const hashHex = await derivePbkdf2(password, salt, PBKDF2_ITERATIONS);
        return `pbkdf2$${PBKDF2_ITERATIONS}$${bytesToHex(salt)}$${hashHex}`;
      } catch {}
    }
    return legacyHashPassword(accKey, password);
  }

  async function verifyPassword(accKey, password, storedHash) {
    if (typeof storedHash !== 'string' || !storedHash) return { ok: false, reason: 'mismatch' };
    if (storedHash.startsWith('pbkdf2$')) {
      if (!(window.crypto && window.crypto.subtle)) {
        return { ok: false, reason: 'no_crypto' };
      }
      const parts = storedHash.split('$');
      if (parts.length !== 4) return { ok: false, reason: 'mismatch' };
      const iters = Number(parts[1]);
      const saltHex = parts[2];
      const expectedHex = parts[3];
      if (!Number.isFinite(iters) || iters < 1000 || !saltHex || !expectedHex) {
        return { ok: false, reason: 'mismatch' };
      }
      const derivedHex = await derivePbkdf2(password, hexToBytes(saltHex), iters);
      return { ok: timingSafeEqual(derivedHex, expectedHex), reason: 'mismatch' };
    }
    const legacy = await legacyHashPassword(accKey, password);
    return { ok: timingSafeEqual(legacy, storedHash), reason: 'mismatch' };
  }

  function extractAccountPayload() {
    return {
      accountKey: state.accountKey,
      name: state.name,
      passHash: state.passHash,
      avatar: state.avatar,
      season: state.season || 1,
      chips: state.chips,
      bankBalance: Math.max(0, Math.floor(Number(state.bankBalance) || 0)),
      bankLogs: (state.bankLogs || []).slice(-30),
      totalWagered: state.totalWagered,
      winStreak: state.winStreak || 0,
      bankruptCount: state.bankruptCount || 0,
      hasJackpot: !!state.hasJackpot,
      hasUnderdog: !!state.hasUnderdog,
      giftedTotal: state.giftedTotal || 0,
      claimedDrops: state.claimedDrops || [],
      ownedAuras: state.ownedAuras || [],
      equippedAura: state.equippedAura || '',
      ownedColors: state.ownedColors || [],
      equippedColor: state.equippedColor || '',
      ownedFlex: state.ownedFlex || [],
      ownedAvatars: state.ownedAvatars || [],
      ownedThemes: state.ownedThemes || [],
      equippedTheme: state.equippedTheme || 'classic',
      charLook: state.charLook ? { ...state.charLook } : null,
      charUseLook: state.charUseLook !== false,
      charOwned: Array.isArray(state.charOwned) ? state.charOwned : [],
      dailyRemoteGift: (state.dailyRemoteGift && typeof state.dailyRemoteGift === 'object') ? { ...state.dailyRemoteGift } : { date: '', used: 0 },
      newYearClaimedYear: Math.max(0, Math.floor(Number(state.newYearClaimedYear) || 0)),
      workLv: state.workLv || 0,
      workCritLv: state.workCritLv || 0,
      workAutoLv: state.workAutoLv || 0,
      workCount: state.workCount || 0,
      debt: state.debt || 0,
      debtLastInterestAt: state.debtLastInterestAt || 0,
      lottoTickets: (state.lottoTickets || []).slice(-100),
      chipLogs: (state.chipLogs || []).slice(-80),
      gamePnl: (state.gamePnl && typeof state.gamePnl === 'object') ? state.gamePnl : {},
      baccaratRoadmap: state.baccaratRoadmap || ['B', 'B', 'P', 'T', 'B', 'P', 'P', 'B'],
      rouletteHistory: state.rouletteHistory || [17, 0, 32, 4, 21, 15],
      horseHistory: state.horseHistory || [1, 3, 2, 5, 1],
      horseRound: state.horseRound || 1,
      sicboHistory: state.sicboHistory || [{ sum: 12, type: 'big' }, { sum: 7, type: 'small' }, { sum: 15, type: 'big' }],
      updatedAt: Date.now(),
    };
  }

  function applyAccountData(acc) {
    state.accountKey = acc.accountKey;
    state.playerId = 'acc_' + acc.accountKey;
    state.name = acc.name;
    state.passHash = acc.passHash;
    state.avatar = acc.avatar || state.avatar;
    state.chips = (Number.isFinite(Number(acc.chips)) && Number(acc.chips) >= 0) ? Math.floor(Number(acc.chips)) : 10000;
    state.bankBalance = Math.max(0, Math.floor(Number(acc.bankBalance) || 0));
    state.bankLogs = Array.isArray(acc.bankLogs) ? acc.bankLogs.slice(-30) : [];
    state.totalWagered = Math.max(0, Math.floor(Number(acc.totalWagered) || 0));
    state.winStreak = Math.max(0, Math.floor(Number(acc.winStreak) || 0));
    state.bankruptCount = Math.max(0, Math.floor(Number(acc.bankruptCount) || 0));
    state.hasJackpot = !!acc.hasJackpot;
    state.hasUnderdog = !!acc.hasUnderdog;
    state.giftedTotal = Math.max(0, Math.floor(Number(acc.giftedTotal) || 0));
    state.claimedDrops = Array.isArray(acc.claimedDrops) ? acc.claimedDrops.slice(-100) : [];
    state.ownedAuras = Array.isArray(acc.ownedAuras) ? acc.ownedAuras : [];
    state.equippedAura = typeof acc.equippedAura === 'string' ? acc.equippedAura : '';
    state.ownedColors = Array.isArray(acc.ownedColors) ? acc.ownedColors : [];
    state.equippedColor = typeof acc.equippedColor === 'string' ? acc.equippedColor : '';
    state.ownedFlex = Array.isArray(acc.ownedFlex) ? acc.ownedFlex : [];
    state.ownedAvatars = Array.isArray(acc.ownedAvatars) ? acc.ownedAvatars : [];
    state.ownedThemes = Array.isArray(acc.ownedThemes) ? acc.ownedThemes : [];
    state.equippedTheme = typeof acc.equippedTheme === 'string' && acc.equippedTheme ? acc.equippedTheme : 'classic';
    state.charLook = (acc.charLook && typeof acc.charLook === 'object') ? normalizeCharLook(acc.charLook) : null;
    state.charUseLook = acc.charUseLook !== false;
    state.charOwned = Array.isArray(acc.charOwned) ? acc.charOwned : [];
    state.dailyRemoteGift = (acc.dailyRemoteGift && typeof acc.dailyRemoteGift === 'object') ? { ...acc.dailyRemoteGift } : { date: '', used: 0 };
    state.newYearClaimedYear = Math.max(0, Math.floor(Number(acc.newYearClaimedYear) || 0));
    state.workLv = Math.max(0, Math.floor(Number(acc.workLv) || 0));
    state.workCritLv = Math.max(0, Math.floor(Number(acc.workCritLv) || 0));
    state.workAutoLv = Math.max(0, Math.floor(Number(acc.workAutoLv) || 0));
    state.workCount = Math.max(0, Math.floor(Number(acc.workCount) || 0));
    state.debt = Math.max(0, Math.floor(Number(acc.debt) || 0));
    state.debtLastInterestAt = Math.max(0, Math.floor(Number(acc.debtLastInterestAt) || 0));
    state.lottoTickets = Array.isArray(acc.lottoTickets) ? acc.lottoTickets.slice(-100) : [];
    state.chipLogs = Array.isArray(acc.chipLogs) ? acc.chipLogs.slice(-80) : [];
    state.gamePnl = (acc.gamePnl && typeof acc.gamePnl === 'object') ? { ...acc.gamePnl } : {};
    if (Array.isArray(acc.baccaratRoadmap)) state.baccaratRoadmap = acc.baccaratRoadmap.slice(-42);
    if (Array.isArray(acc.rouletteHistory)) state.rouletteHistory = acc.rouletteHistory.slice(0, 16);
    if (Array.isArray(acc.horseHistory)) state.horseHistory = acc.horseHistory.slice(0, 12);
    if (Number.isFinite(Number(acc.horseRound)) && Number(acc.horseRound) >= 1) state.horseRound = Math.floor(Number(acc.horseRound));
    if (Array.isArray(acc.sicboHistory)) state.sicboHistory = acc.sicboHistory.slice(0, 14);
    state.loggedIn = true;
    state.profileSet = true;
    state.season = Math.max(1, Math.floor(Number(acc.season) || 1));
    state.lastSyncedAt = acc.updatedAt || Date.now();
    lastTrackedChips = state.chips;
    checkSeasonReset(true);
  }

  let lastTrackedChips = null;
  function getCurrentLogTag() {
    if ($('stab-shop')?.classList.contains('active')) return '상점';
    if ($('stab-work')?.classList.contains('active')) return '알바/대출';
    if ($('stab-lotto')?.classList.contains('active')) return '로또';
    if ($('stab-rank')?.classList.contains('active')) return '후원/랭킹';
    if (!inLobby && activeGameTab && GAME_LABELS[activeGameTab]) return GAME_LABELS[activeGameTab];
    return '라운지';
  }
  let lastGarnishToastAt = 0;
  function trackChipDelta() {
    if (!state.loggedIn) { lastTrackedChips = state.chips; return; }
    if (lastTrackedChips === null) { lastTrackedChips = state.chips; return; }
    const delta = state.chips - lastTrackedChips;
    lastTrackedChips = state.chips;
    if (!delta) return;
    const tag = getCurrentLogTag();
    state.gamePnl = (state.gamePnl && typeof state.gamePnl === 'object') ? state.gamePnl : {};
    state.gamePnl[tag] = Math.floor((Number(state.gamePnl[tag]) || 0) + delta);
    if (Math.abs(delta) >= 50) {
      state.chipLogs = Array.isArray(state.chipLogs) ? state.chipLogs : [];
      state.chipLogs.push({ t: Date.now(), tag, d: delta, b: state.chips });
      if (state.chipLogs.length > 80) state.chipLogs.splice(0, state.chipLogs.length - 80);
    }
    // 채무자 수익 30% 강제 자동 상환 (대출금 수령·통장 출금은 lastTrackedChips 선갱신으로 제외)
    if (delta > 0 && (state.debt || 0) > 0 && state.chips > 0) {
      const garnish = Math.min(state.debt, state.chips, Math.floor(delta * 0.3));
      if (garnish >= 1) {
        state.chips -= garnish;
        state.debt -= garnish;
        lastTrackedChips = state.chips;
        if ($('chipsDisplay')) $('chipsDisplay').textContent = fmt(state.chips);
        if (garnish >= 10) {
          state.chipLogs = Array.isArray(state.chipLogs) ? state.chipLogs : [];
          state.chipLogs.push({ t: Date.now(), tag: '대출 강제상환', d: -garnish, b: state.chips });
          if (state.chipLogs.length > 80) state.chipLogs.splice(0, state.chipLogs.length - 80);
        }
        if (state.debt <= 0) {
          state.debt = 0;
          state.debtLastInterestAt = 0;
          sfxBigWin();
          toast('🎉 강제 상환으로 대출 전액 청산! [채무자] 탈출!', 'win');
          publishChat(`🎉 ${state.name}님이 강제 상환으로 빚을 모두 갚고 [채무자]를 탈출했습니다!`, 'win');
        } else {
          const now = Date.now();
          if (now - lastGarnishToastAt > 2500) {
            lastGarnishToastAt = now;
            toast(`⚖️ 수익 30% 강제 상환! -${fmt(garnish)} 칩 (남은 빚: ${fmt(state.debt)})`, 'lose');
          }
        }
        saveState();
      }
    }
  }
  function renderPnlLog() {
    const totEl = $('pnlTotalDisplay');
    const gamesEl = $('pnlGamesList');
    const logsEl = $('pnlLogList');
    if (!totEl || !gamesEl || !logsEl) return;
    const pnl = (state.gamePnl && typeof state.gamePnl === 'object') ? state.gamePnl : {};
    const entries = Object.entries(pnl).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]));
    const totalNet = entries.reduce((s, [, v]) => s + (Number(v) || 0), 0);
    totEl.textContent = `${totalNet >= 0 ? '+' : ''}${fmt(totalNet)}`;
    totEl.className = totalNet >= 0 ? 'pnl-pos' : 'pnl-neg';
    gamesEl.innerHTML = entries.length
      ? entries.map(([tag, val]) => {
          const n = Number(val) || 0;
          return `<div class="pnl-game-chip"><span>${escapeHtml(tag)}</span><strong class="${n >= 0 ? 'pnl-pos' : 'pnl-neg'}">${n >= 0 ? '+' : ''}${fmt(n)}</strong></div>`;
        }).join('')
      : '<div style="grid-column:1/-1;font-size:11px;color:var(--text-dim);text-align:center;padding:8px;">아직 집계된 게임 손익이 없습니다.</div>';

    const logs = Array.isArray(state.chipLogs) ? [...state.chipLogs].reverse() : [];
    logsEl.innerHTML = logs.length
      ? logs.map((it) => {
          const d = Number(it.d) || 0;
          const tm = new Date(it.t || Date.now()).toTimeString().slice(0, 5);
          return `<div class="pnl-row"><span class="pnl-time">${tm}</span><span class="pnl-tag">${escapeHtml(it.tag || '라운지')}</span><span class="pnl-amt ${d >= 0 ? 'pnl-pos' : 'pnl-neg'}">${d >= 0 ? '+' : ''}${fmt(d)}<span class="pnl-bal">잔고 ${fmt(it.b || 0)}</span></span></div>`;
        }).join('')
      : '<div style="font-size:11px;color:var(--text-dim);text-align:center;padding:12px;">아직 기록된 잔고 변동이 없습니다.</div>';
  }

  const CURRENT_SEASON = 2;
  const SEASON_START_CHIPS = 100000;

  function checkSeasonReset(pushNow = false) {
    if (!state.loggedIn) return false;
    const cur = Math.max(1, Math.floor(Number(state.season) || 1));
    if (cur >= CURRENT_SEASON) return false;
    state.season = CURRENT_SEASON;
    state.chips = SEASON_START_CHIPS;
    state.bankBalance = 0;
    state.bankLogs = [];
    state.debt = 0;
    state.debtLastInterestAt = 0;
    lastTrackedChips = state.chips;
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(state)); } catch {}
    if (state.accountKey && state.passHash) {
      saveAccountToLocalStore(extractAccountPayload());
      if (pushNow) pushAccountToCloud(true);
      else scheduleCloudAccountSave();
    }
    toast(`🎉 시즌 ${CURRENT_SEASON} 시작! 보유 칩이 ${fmt(SEASON_START_CHIPS)}으로 초기화되었습니다. (아이템·알바 유지)`, 'win');
    return true;
  }

  function loadLocalAccounts() {
    try {
      const raw = localStorage.getItem(ACCOUNTS_LOCAL_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  }

  function saveAccountToLocalStore(payload) {
    if (!payload?.accountKey) return;
    try {
      const all = loadLocalAccounts();
      all[payload.accountKey] = payload;
      localStorage.setItem(ACCOUNTS_LOCAL_KEY, JSON.stringify(all));
    } catch {}
  }

  function scheduleCloudAccountSave() {
    if (!getFbBase()) return;
    if (cloudSaveTimer) clearTimeout(cloudSaveTimer);
    cloudSaveTimer = setTimeout(() => pushAccountToCloud(false), 800);
  }

  let passMismatchWarned = false;
  async function pushAccountToCloud(immediate = false, force = false) {
    if (!state.loggedIn || !state.accountKey || !state.passHash) return;
    if (immediate && cloudSaveTimer) {
      clearTimeout(cloudSaveTimer);
      cloudSaveTimer = null;
    }
    const fb = getFbBase();
    const accUrl = fb ? `${fb}/accounts/${encodeURIComponent(state.accountKey)}.json` : '';
    if (fb && !force) {
      try {
        // 롤백 방지: 저장 전 DB updatedAt(약 13바이트)만 확인해 더 최신이면 덮어쓰기 중단 후 pull
        const tsRes = await fetchWithTimeout(`${fb}/accounts/${encodeURIComponent(state.accountKey)}/updatedAt.json`);
        if (tsRes.ok) {
          const remoteTs = Number(await tsRes.json()) || 0;
          if (remoteTs > (state.lastSyncedAt || 0)) {
            const fullRes = await fetchWithTimeout(accUrl);
            if (fullRes.ok) {
              const remote = await fullRes.json();
              if (remote && remote.passHash === state.passHash) {
                passMismatchWarned = false;
                applyAccountData(remote);
                try { localStorage.setItem(SAVE_KEY, JSON.stringify(state)); } catch {}
                saveAccountToLocalStore(extractAccountPayload());
                refreshAllGameViews();
                toast('🔄 서버의 최신 잔액을 불러와 롤백을 방지했습니다!', 'win');
                return;
              }
              if (remote && remote.passHash !== state.passHash) {
                if (!passMismatchWarned) {
                  passMismatchWarned = true;
                  toast('⚠️ 계정 세션이 변경되어 저장이 중단되었습니다. 다시 로그인해주세요!', 'lose');
                }
                return;
              }
            }
          }
        }
      } catch {}
    }
    const payload = extractAccountPayload();
    saveAccountToLocalStore(payload);
    if (!fb) {
      state.lastSyncedAt = payload.updatedAt;
      return;
    }
    try {
      const putRes = await fetchWithTimeout(accUrl, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (putRes.ok) state.lastSyncedAt = payload.updatedAt;
    } catch {}
  }

  async function migrateAccountKey(oldKey, newKey, newName, newPassHash, oldAliasKey = '') {
    if (!oldKey || !newKey || oldKey === newKey) return { ok: true };
    if (cloudSaveTimer) {
      clearTimeout(cloudSaveTimer);
      cloudSaveTimer = null;
    }
    const now = Date.now();
    const payload = {
      ...extractAccountPayload(),
      accountKey: newKey,
      name: newName || state.name,
      passHash: newPassHash || state.passHash,
      updatedAt: now,
    };
    const fb = getFbBase();
    if (fb) {
      try {
        // 1) 새 키로 전체 계정 데이터 먼저 저장
        const putRes = await fetchWithTimeout(`${fb}/accounts/${encodeURIComponent(newKey)}.json`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        if (!putRes.ok) return { ok: false, reason: 'write_failed' };

        // 2) 저장 결과 재조회 검증 (실패 시 기존 계정 보존)
        const verifyRes = await fetchWithTimeout(`${fb}/accounts/${encodeURIComponent(newKey)}.json`);
        if (!verifyRes.ok) return { ok: false, reason: 'verify_failed' };
        const saved = await verifyRes.json();
        if (!saved || saved.accountKey !== newKey || saved.passHash !== payload.passHash) {
          return { ok: false, reason: 'verify_failed' };
        }

        // 3) 미수령 후원(선물) 이전
        const room = encodeURIComponent(getRoom());
        const oldPid = encodeURIComponent('acc_' + oldKey);
        const newPid = encodeURIComponent('acc_' + newKey);
        try {
          const gRes = await fetchWithTimeout(`${fb}/rooms/${room}/gifts/${oldPid}.json`);
          if (gRes.ok) {
            const gifts = await gRes.json();
            if (gifts && typeof gifts === 'object' && Object.keys(gifts).length > 0) {
              const pRes = await fetchWithTimeout(`${fb}/rooms/${room}/gifts/${newPid}.json`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(gifts),
              });
              if (pRes.ok) {
                await fetchWithTimeout(`${fb}/rooms/${room}/gifts/${oldPid}.json`, { method: 'DELETE' }).catch(() => {});
              }
            }
          }
        } catch {}

        // 4) 기존 계정 키, 기존 플레이어 항목, 닉네임 별칭 정리
        const aliasDeletes = Array.from(new Set([oldKey, newKey, oldAliasKey].filter(Boolean)));
        await Promise.all([
          fetchWithTimeout(`${fb}/accounts/${encodeURIComponent(oldKey)}.json`, { method: 'DELETE' }).catch(() => {}),
          fetchWithTimeout(`${fb}/rooms/${room}/players/${oldPid}.json`, { method: 'DELETE' }).catch(() => {}),
          ...aliasDeletes.map((k) =>
            fetchWithTimeout(`${fb}/rooms/${room}/tables/nickAliases/${encodeURIComponent(k)}.json`, { method: 'DELETE' }).catch(() => {})
          ),
        ]);
      } catch {
        return { ok: false, reason: 'network_error' };
      }
    }

    state.accountKey = newKey;
    state.playerId = 'acc_' + newKey;
    state.name = payload.name;
    state.passHash = payload.passHash;
    state.lastSyncedAt = payload.updatedAt;
    try {
      const all = loadLocalAccounts();
      delete all[oldKey];
      all[newKey] = payload;
      localStorage.setItem(ACCOUNTS_LOCAL_KEY, JSON.stringify(all));
    } catch {}
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(state)); } catch {}
    return { ok: true };
  }

  function refreshAllGameViews() {
    renderBacRoadmap();
    renderBacBets();
    updateBjControls();
    renderRouletteHistory();
    renderRouletteBets();
    renderHorseHistory();
    renderHorseBets();
    renderSicboHistory();
    renderSicboBets();
    updateHeader();
  }

  async function pullAccountFromCloudIfNewer() {
    if (!state.loggedIn || !state.accountKey || !state.passHash) return;
    const fb = getFbBase();
    if (!fb) return;
    try {
      const res = await fetchWithTimeout(`${fb}/accounts/${encodeURIComponent(state.accountKey)}.json`);
      if (!res.ok) return;
      const remote = await res.json();
      if (remote && remote.passHash === state.passHash && (remote.updatedAt || 0) > (state.lastSyncedAt || 0)) {
        applyAccountData(remote);
        try { localStorage.setItem(SAVE_KEY, JSON.stringify(state)); } catch {}
        saveAccountToLocalStore(extractAccountPayload());
        refreshAllGameViews();
        toast('클라우드에서 최신 계정 데이터를 동기화했습니다!', 'win');
      }
    } catch {}
  }

  const state = loadState();
  const $ = (id) => document.getElementById(id);

  // 구형 브라우저 Canvas roundRect 폴리필
  if (typeof CanvasRenderingContext2D !== 'undefined' && !CanvasRenderingContext2D.prototype.roundRect) {
    CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) {
      const rad = Math.min(typeof r === 'number' ? r : 0, Math.abs(w) / 2, Math.abs(h) / 2);
      this.moveTo(x + rad, y);
      this.arcTo(x + w, y, x + w, y + h, rad);
      this.arcTo(x + w, y + h, x, y + h, rad);
      this.arcTo(x, y + h, x, y, rad);
      this.arcTo(x, y, x + w, y, rad);
      this.closePath();
      return this;
    };
  }

  // 선택된 칩 액면가 (100 / 500 / 1000 / 5000 / 10000 / 'all')
  let selectedChipVal = 'pct:0.05';
  let activeGameTab = 'lobby';
  let inLobby = true;

  // 2D 로비 플레이어 상태
  let myPos = { x: 0.50, y: 0.53 };
  let myTarget = null; // { x, y, autoEnterZone? }
  let myBubble = null; // { text, until }
  let nearZone = null;
  let nearPlayer = null;
  const keysPressed = {};
  let clickMarkers = [];
  let inLoungeCenter = false;

  // --- 라운드 진행 플래그 ---
  let bacDealing = false;
  let bacBets = { player: 0, banker: 0, tie: 0 };
  let bacLastBets = null;

  let bjPhase = 'betting'; // 'betting' | 'playing' | 'dealer'
  let bjBet = 0;
  let bjDeck = [];
  let bjPlayer = [];
  let bjDealer = [];

  let rSpinning = false;
  let rBets = {};
  let rLastBets = null;
  let wheelAngle = 0;

  let slotSpinning = false;
  let slotAuto = false;
  let slotAutoTimer = null;

  let hRacing = false;
  let hBets = {};
  let hLastBets = null;
  let hPos = [0, 0, 0, 0, 0, 0];

  let sbRolling = false;
  let sbBets = {};
  let sbLastBets = null;

  let pkRisk = 'med';
  let pkBalls = [];
  let pkPegFlashes = {};
  let pkBucketFlashes = {};
  let pkHistory = [];
  let pkAuto = false;
  let pkAutoTimer = null;

  let hlActive = false;
  let hlBet = 0;
  let hlMult = 1.0;
  let hlStreak = 0;
  let hlCurrentCard = null;
  let hlDeck = [];
  let hlHistory = [];

  let vpPhase = 'betting'; // 'betting' | 'hold'
  let vpBet = 0;
  let vpDeck = [];
  let vpHand = [];
  let vpHeld = [false, false, false, false, false];

  function hasActiveRoundOrBet() {
    const bacTotal = bacBets.player + bacBets.banker + bacBets.tie;
    const rTotal = Object.values(rBets).reduce((a, b) => a + b, 0);
    const hTotal = Object.values(hBets).reduce((a, b) => a + b, 0);
    const sbTotal = Object.values(sbBets).reduce((a, b) => a + b, 0);
    const hdmSeatedActive = hdmInHand(hdmState) && hdmSeatsOf(hdmState).some((s) => s.id === state.playerId && !s.folded);
    return bacDealing || bacTotal > 0 || bjPhase !== 'betting' || bjBet > 0 || rSpinning || rTotal > 0 || hRacing || hTotal > 0 || sbRolling || sbTotal > 0 || slotSpinning || pkBalls.length > 0 || hlActive || vpPhase !== 'betting' || vpBet > 0 || hdPhase !== 'betting' || hdAnte > 0 || hdmSeatedActive;
  }

  // --- 유틸 ---
  const fmt = (n) => Math.floor(Number.isFinite(Number(n)) ? Number(n) : 0).toLocaleString('ko-KR');
  const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }
  async function fetchWithTimeout(url, options = {}, timeoutMs = 6000) {
    if (typeof AbortController === 'undefined') return fetch(url, options);
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      return await fetch(url, { ...options, signal: ctrl.signal });
    } finally {
      clearTimeout(timer);
    }
  }

  function fmtShortKo(n) {
    const v = Math.floor(Number(n) || 0);
    if (v >= 1000000000000) return `${(v / 1000000000000).toFixed(v % 1000000000000 === 0 ? 0 : 1).replace(/\.0$/, '')}조`;
    if (v >= 100000000) return `${(v / 100000000).toFixed(v % 100000000 === 0 ? 0 : 1).replace(/\.0$/, '')}억`;
    if (v >= 10000) return `${(v / 10000).toFixed(v % 10000 === 0 ? 0 : 1).replace(/\.0$/, '')}만`;
    return fmt(v);
  }

  function fmtFullKo(n) {
    let v = Math.floor(Number(n) || 0);
    if (!Number.isFinite(v) || v <= 0) return '0';
    const jo = Math.floor(v / 1000000000000); v %= 1000000000000;
    const uk = Math.floor(v / 100000000); v %= 100000000;
    const man = Math.floor(v / 10000); v %= 10000;
    const parts = [];
    if (jo > 0) parts.push(`${fmt(jo)}조`);
    if (uk > 0) parts.push(`${fmt(uk)}억`);
    if (man > 0) parts.push(`${fmt(man)}만`);
    if (v > 0) parts.push(`${fmt(v)}`);
    return parts.join(' ');
  }

  function updateAmtKoPreview(inputId, previewId) {
    const out = $(previewId);
    if (!out) return;
    const raw = String($(inputId)?.value ?? '').trim().replace(/,/g, '');
    if (!raw) { out.textContent = ''; return; }
    const n = Math.floor(Number(raw));
    if (!Number.isFinite(n) || n <= 0) { out.textContent = ''; return; }
    out.textContent = `= ${fmtFullKo(n)} 칩 (${fmt(n)})`;
  }

  function calcPctChip(pct) {
    const c = Math.max(0, Math.floor(Number(state.chips) || 0));
    if (c <= 0) return 0;
    const raw = c * pct;
    let step = 100;
    if (raw >= 100000000000) step = 10000000000;
    else if (raw >= 10000000000) step = 1000000000;
    else if (raw >= 1000000000) step = 100000000;
    else if (raw >= 100000000) step = 10000000;
    else if (raw >= 10000000) step = 1000000;
    else if (raw >= 1000000) step = 100000;
    else if (raw >= 100000) step = 10000;
    else if (raw >= 10000) step = 1000;
    const rounded = Math.floor(raw / step) * step;
    if (rounded >= 1) return Math.min(rounded, c);
    return Math.min(Math.max(1, Math.floor(raw)), c);
  }

  function renderChipRack() {
    document.querySelectorAll('#chipRack .chip-denom').forEach((btn) => {
      if (btn.dataset.pct) {
        const pct = Number(btn.dataset.pct);
        const amt = calcPctChip(pct);
        const pctLabel = `${Math.round(pct * 100)}%`;
        btn.textContent = amt > 0 ? `${pctLabel} (${fmtShortKo(amt)})` : pctLabel;
        btn.title = `보유 칩의 ${pctLabel} (${fmt(amt)} 칩)`;
      } else if (btn.dataset.val === 'half') {
        const amt = state.chips > 0 ? Math.max(1, Math.floor(state.chips / 2)) : 0;
        btn.textContent = amt > 0 ? `½ (${fmtShortKo(amt)})` : '½';
        btn.title = `보유 칩의 절반 (${fmt(amt)} 칩)`;
      }
    });
  }

  function getChipAmountToPlace() {
    if (selectedChipVal === 'all') return state.chips;
    if (selectedChipVal === 'half') return Math.max(state.chips > 0 ? 1 : 0, Math.floor(state.chips / 2));
    if (selectedChipVal === 'custom') {
      const n = Math.floor(Number(String($('customChipInput')?.value ?? '').trim().replace(/,/g, '')));
      if (!Number.isFinite(n) || n <= 0) return 0;
      return Math.min(n, state.chips);
    }
    if (typeof selectedChipVal === 'string' && selectedChipVal.startsWith('pct:')) {
      return calcPctChip(Number(selectedChipVal.slice(4)));
    }
    return Math.min(Number(selectedChipVal) || 0, state.chips);
  }

  function toast(text, type = '') {
    const el = document.createElement('div');
    el.className = 'toast' + (type ? ' ' + type : '');
    el.textContent = text;
    $('toastContainer').appendChild(el);
    setTimeout(() => el.remove(), 2500);
  }

  function screenShake() {
    const card = document.querySelector('.felt-card');
    card.classList.remove('shake');
    void card.offsetWidth;
    card.classList.add('shake');
  }

  // --- Web Audio 사운드 ---
  let audioCtx = null;
  function ensureAudio() {
    if (state.muted) return null;
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
    return audioCtx;
  }
  function tone(freq, dur = 0.09, type = 'sine', vol = 0.055, slide = null) {
    const ac = ensureAudio();
    if (!ac) return;
    const now = ac.currentTime;
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, now);
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, now + dur);
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    o.connect(g); g.connect(ac.destination);
    o.start(now); o.stop(now + dur);
  }
  const sfxClick = () => tone(560, 0.045, 'sine', 0.04);
  const sfxChip = () => tone(920, 0.045, 'triangle', 0.05, 1300);
  const sfxCard = () => tone(340, 0.05, 'sine', 0.045, 220);
  const sfxTick = () => tone(680, 0.025, 'square', 0.02);
  const sfxReelStop = (i) => tone(260 + i * 70, 0.09, 'triangle', 0.06, 160);
  const sfxWin = () => [523, 659, 784].forEach((f, i) => setTimeout(() => tone(f, 0.16, 'triangle', 0.07), i * 70));
  const sfxBigWin = () => [523, 659, 784, 1046, 1318].forEach((f, i) => setTimeout(() => tone(f, 0.25, 'triangle', 0.085), i * 75));
  const sfxJackpotFanfare = () => {
    // 사이렌 2회 + 화려한 팡파르 화음
    tone(660, 0.16, 'sawtooth', 0.06, 990);
    setTimeout(() => tone(990, 0.16, 'sawtooth', 0.06, 660), 170);
    setTimeout(() => tone(660, 0.18, 'sawtooth', 0.06, 1180), 340);
    [523, 659, 784, 1046, 1318, 1568, 2093].forEach((f, i) => {
      setTimeout(() => tone(f, 0.36, 'triangle', 0.09), 520 + i * 85);
    });
    setTimeout(() => {
      [523, 659, 784, 1046].forEach((f) => tone(f, 0.65, 'triangle', 0.075));
    }, 1150);
  };
  const sfxLose = () => { tone(240, 0.18, 'sawtooth', 0.05, 130); setTimeout(() => tone(150, 0.22, 'sawtooth', 0.045, 85), 110); };
  const sfxBell = () => { tone(880, 0.18, 'triangle', 0.08); setTimeout(() => tone(1174, 0.28, 'triangle', 0.085), 140); };
  const sfxDice = () => {
    [0, 90, 180, 290, 410].forEach((d, i) => setTimeout(() => tone(380 + (i % 3) * 140, 0.055, 'square', 0.035), d));
  };
  const sfxSeoulCoinDrop = () => {
    // 깡통/종이박스에 동전 짤랑 떨어지는 효과음!
    [
      [0, 1680, 0.06, 'triangle', 0.075, 2240],
      [90, 1920, 0.055, 'triangle', 0.07, 1480],
      [165, 2420, 0.07, 'sine', 0.065, 2860],
      [250, 2080, 0.09, 'sine', 0.055, 1620],
    ].forEach(([delay, f, dur, tp, v, sl]) => setTimeout(() => tone(f, dur, tp, v, sl), delay));
  };

  // --- 금화 샤워(Confetti) & 빅윈 배너 ---
  const confCanvas = $('confettiCanvas');
  const confCtx = confCanvas.getContext('2d');
  let coins = [];
  let fireworks = [];
  let confRaf = null;
  let bigWinTimer = null;
  let jackpotOverlayTimer = null;

  function resizeConfetti() {
    confCanvas.width = window.innerWidth;
    confCanvas.height = window.innerHeight;
  }

  function launchCoinShower(count = 65) {
    resizeConfetti();
    for (let i = 0; i < count; i++) {
      coins.push({
        x: Math.random() * confCanvas.width,
        y: -20 - Math.random() * 140,
        vx: (Math.random() - 0.5) * 3.5,
        vy: 3.5 + Math.random() * 4.5,
        r: 6 + Math.random() * 7,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.22,
        color: Math.random() < 0.7 ? '#f7d96c' : '#d4af37',
      });
    }
    if (!confRaf) tickConfetti();
  }

  function spawnFireworkBurst(cx, cy, count = 42) {
    resizeConfetti();
    const palette = ['#fde047', '#f472b6', '#67e8f9', '#34d399', '#fb923c', '#ffffff'];
    const baseColor = palette[Math.floor(Math.random() * palette.length)];
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.18;
      const spd = 2.6 + Math.random() * 5.8;
      fireworks.push({
        x: cx,
        y: cy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        r: 2.5 + Math.random() * 3.5,
        life: 1,
        decay: 0.012 + Math.random() * 0.012,
        color: Math.random() < 0.72 ? baseColor : palette[Math.floor(Math.random() * palette.length)],
      });
    }
    if (!confRaf) tickConfetti();
  }

  function launchFireworkShow() {
    resizeConfetti();
    const w = confCanvas.width || window.innerWidth;
    const h = confCanvas.height || window.innerHeight;
    const shots = [
      [0.2, 0.28, 0],
      [0.8, 0.25, 220],
      [0.5, 0.2, 460],
      [0.3, 0.45, 760],
      [0.72, 0.42, 1020],
      [0.5, 0.32, 1380],
      [0.22, 0.32, 1800],
      [0.78, 0.3, 2100],
    ];
    shots.forEach(([px, py, delay]) => {
      setTimeout(() => spawnFireworkBurst(w * px, h * py, 44), delay);
    });
  }

  function tickConfetti() {
    confCtx.clearRect(0, 0, confCanvas.width, confCanvas.height);
    coins = coins.filter((c) => c.y < confCanvas.height + 30);
    coins.forEach((c) => {
      c.x += c.vx;
      c.y += c.vy;
      c.vy += 0.08;
      c.rot += c.vrot;
      confCtx.save();
      confCtx.translate(c.x, c.y);
      confCtx.rotate(c.rot);
      confCtx.fillStyle = c.color;
      confCtx.beginPath();
      confCtx.ellipse(0, 0, c.r, c.r * 0.6, 0, 0, Math.PI * 2);
      confCtx.fill();
      confCtx.strokeStyle = '#92400e';
      confCtx.lineWidth = 1;
      confCtx.stroke();
      confCtx.restore();
    });
    fireworks = fireworks.filter((f) => f.life > 0.02);
    fireworks.forEach((f) => {
      f.x += f.vx;
      f.y += f.vy;
      f.vx *= 0.982;
      f.vy = f.vy * 0.982 + 0.09;
      f.life -= f.decay;
      confCtx.save();
      confCtx.globalAlpha = Math.max(0, f.life);
      confCtx.fillStyle = f.color;
      confCtx.beginPath();
      confCtx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      confCtx.fill();
      confCtx.restore();
    });
    if (coins.length > 0 || fireworks.length > 0) confRaf = requestAnimationFrame(tickConfetti);
    else { confRaf = null; confCtx.clearRect(0, 0, confCanvas.width, confCanvas.height); }
  }

  function showBigWin(title, sub) {
    $('bigWinTitle').textContent = title;
    $('bigWinSub').textContent = sub;
    const banner = $('bigWinBanner');
    banner.classList.remove('hidden');
    launchCoinShower(75);
    sfxBigWin();
    if (bigWinTimer) clearTimeout(bigWinTimer);
    bigWinTimer = setTimeout(() => banner.classList.add('hidden'), 2400);
  }

  function showGlobalJackpot(winnerName, amount, isMe = false) {
    const ov = $('jackpotOverlay');
    if (!ov) { showBigWin('JACKPOT 777!', `+${fmt(amount)} 칩`); return; }
    const amt = Math.max(0, Math.floor(Number(amount) || 0));
    $('jpOverlayWinner').textContent = isMe
      ? `👑 축하합니다! ${winnerName}님이 전체 잭팟을 독식했습니다!`
      : `👑 ${winnerName}님이 전체 공유 잭팟을 터뜨렸습니다!`;
    $('jpOverlayAmount').textContent = `+${fmt(amt)} 칩`;
    $('jpOverlayKo').textContent = amt > 0 ? `(${fmtFullKo(amt)} 칩)` : '';
    ov.classList.remove('hidden');
    screenShake();
    sfxJackpotFanfare();
    launchFireworkShow();
    launchCoinShower(90);
    setTimeout(() => launchCoinShower(55), 900);
    if (jackpotOverlayTimer) clearTimeout(jackpotOverlayTimer);
    jackpotOverlayTimer = setTimeout(() => ov.classList.add('hidden'), 5600);
  }

  // --- 카드 덱 생성 & 렌더링 ---
  function createDeck(numDecks = 1) {
    const d = [];
    for (let k = 0; k < numDecks; k++) {
      for (const suit of SUITS) {
        for (const rank of RANKS) {
          d.push({ suit, rank });
        }
      }
    }
    for (let i = d.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [d[i], d[j]] = [d[j], d[i]];
    }
    return d;
  }

  function makeCardEl(card, hidden = false) {
    const el = document.createElement('div');
    if (hidden) {
      el.className = 'p-card back';
      return el;
    }
    const isRed = card.suit === '♥' || card.suit === '♦';
    el.className = 'p-card' + (isRed ? ' red' : '');
    el.innerHTML = `
      <div class="c-corner">${card.rank}<br>${card.suit}</div>
      <div class="c-center">${card.suit}</div>
      <div class="c-corner bot">${card.rank}<br>${card.suit}</div>
    `;
    return el;
  }

  // --- UI 업데이트 ---
  function updateHeader() {
    if (!Number.isFinite(Number(state.chips)) || state.chips < 0) state.chips = 0;
    else state.chips = Math.floor(state.chips);
    if (!Number.isFinite(Number(state.bankBalance)) || state.bankBalance < 0) state.bankBalance = 0;
    else state.bankBalance = Math.floor(state.bankBalance);
    $('chipsDisplay').textContent = fmt(state.chips);
    trackChipDelta();
    $('jackpotDisplay').textContent = fmt(state.jackpotPool);
    const vip = getVipTier(state.totalWagered);
    $('vipBadge').textContent = vip;
    $('chatVip').textContent = vip;
    const myActiveLook = (state.charLook && state.charUseLook !== false) ? state.charLook : null;
    $('chatAvatar').innerHTML = myActiveLook
      ? `<span class="char-av-svg">${renderCharacterSvg(myActiveLook)}</span>`
      : escapeHtml(state.avatar);
    $('chatName').textContent = `${getWealthTitle((state.chips || 0) + (state.bankBalance || 0), state.debt)} ${state.name}`;
    renderRank();
    renderShop();
    renderWork();
    renderBank();
    renderLoan();
    renderNewYearBanner();
    renderPnlLog();
    renderChipRack();
  }

  // --- VIP 대출 (자유 금액 100 ~ 1,000,000 · +10% 이자 · 1시간마다 +2% 연체) ---
  const LOAN_MIN = 100;
  const LOAN_MAX = 1000000;
  const LOAN_DEFAULT = 10000;
  const LOAN_OVERDUE_MS = 60 * 60 * 1000;
  const LOAN_DEBT_CAP = 10000000;
  let lastLoanWarnPeriod = 0;

  function getLoanCountdownInfo() {
    const debt = Math.max(0, Math.floor(Number(state.debt) || 0));
    const remainCap = Math.max(0, LOAN_DEBT_CAP - debt);
    const lastAt = state.debtLastInterestAt || Date.now();
    const msLeft = Math.max(0, LOAN_OVERDUE_MS - (Date.now() - lastAt));
    const minLeft = Math.max(1, Math.ceil(msLeft / 60000));
    return { debt, remainCap, msLeft, minLeft, pct: Math.min(100, Math.round((debt / LOAN_DEBT_CAP) * 100)) };
  }

  function parsePositiveAmt(raw, minVal, maxVal, fallbackVal = null) {
    const cleaned = String(raw ?? '').trim().replace(/,/g, '');
    if (!cleaned) return fallbackVal;
    const n = Math.floor(Number(cleaned));
    if (!Number.isFinite(n) || n < minVal || n > maxVal) return null;
    return n;
  }

  function checkLoanInterest() {
    if (!state.debt || state.debt <= 0) return;
    const now = Date.now();
    if (!state.debtLastInterestAt) {
      state.debtLastInterestAt = now;
      return;
    }
    const elapsed = now - state.debtLastInterestAt;
    if (elapsed >= LOAN_OVERDUE_MS) {
      const periods = Math.min(24, Math.floor(elapsed / LOAN_OVERDUE_MS));
      let d = state.debt;
      for (let i = 0; i < periods; i++) d = Math.floor(d * 1.02);
      state.debt = Math.min(LOAN_DEBT_CAP, d);
      state.debtLastInterestAt += periods * LOAN_OVERDUE_MS;
      saveState();
      const info = getLoanCountdownInfo();
      toast(`연체이자 +2% 반영! (빚: ${fmt(state.debt)} · 상한까지 ${fmt(info.remainCap)} 칩 남음)`, 'lose');
      renderLoan();
      return;
    }
    // 다음 연체 10분 이내 예고 알림 (시간당 1회)
    const info = getLoanCountdownInfo();
    if (info.minLeft <= 10 && lastLoanWarnPeriod !== state.debtLastInterestAt) {
      lastLoanWarnPeriod = state.debtLastInterestAt;
      toast(`⏰ 연체이자(+2%)까지 약 ${info.minLeft}분! 상한(${fmtShortKo(LOAN_DEBT_CAP)})까지 ${fmt(info.remainCap)} 칩 남음`, 'lose');
    }
    renderLoan();
  }

  function renderLoan() {
    const card = $('loanCard');
    if (!card) return;
    const debt = state.debt || 0;
    const inDebt = debt > 0;
    card.classList.toggle('in-debt', inDebt);
    $('loanDebtDisplay').textContent = `빚 ${fmt(debt)} 칩`;
    $('loanDesc').textContent = inDebt
      ? '빚 상환 전까지 [채무자] 칭호 고정 · 수익 30% 강제 상환 · 상점/뿌리기/후원/입금 제한'
      : '100 ~ 1,000,000 칩 · 이자 +10% (1시간마다 +2% 연체 · 수익 30% 강제 상환)';
    const alertBar = $('loanAlertBar');
    if (alertBar) {
      if (inDebt) {
        const info = getLoanCountdownInfo();
        alertBar.classList.remove('hidden');
        alertBar.classList.toggle('urgent', info.pct >= 70);
        alertBar.textContent = info.remainCap <= 0
          ? `🚨 대출 상한(${fmtShortKo(LOAN_DEBT_CAP)}) 도달! 수익의 30%가 강제 상환됩니다.`
          : `⏰ 다음 연체(+2%)까지 약 ${info.minLeft}분 · 상한(${fmtShortKo(LOAN_DEBT_CAP)})까지 ${fmt(info.remainCap)} 칩 남음 (${info.pct}%)`;
      } else {
        alertBar.classList.add('hidden');
      }
    }
    const inp = $('loanAmtInput');
    if (inp) {
      inp.placeholder = inDebt
        ? `상환액 직접 입력 (기본 ${fmt(Math.min(1000, debt))})`
        : '대출액 직접 입력 (기본 10,000)';
    }
    $('loanBorrowBtn').classList.toggle('hidden', inDebt);
    $('loanRepayPartBtn').classList.toggle('hidden', !inDebt);
    $('loanRepayAllBtn').classList.toggle('hidden', !inDebt);
    if (inDebt) {
      $('loanRepayPartBtn').disabled = state.chips <= 0;
      $('loanRepayPartBtn').textContent = '입력액 상환';
      $('loanRepayAllBtn').disabled = state.chips < debt;
    }
  }

  function borrowLoan() {
    if ((state.debt || 0) > 0) { toast('기존 대출을 먼저 갚아야 합니다.', 'lose'); return; }
    const amt = parsePositiveAmt($('loanAmtInput')?.value, LOAN_MIN, LOAN_MAX, LOAN_DEFAULT);
    if (!amt) {
      toast(`대출 금액은 ${fmt(LOAN_MIN)} ~ ${fmt(LOAN_MAX)} 칩 사이로 입력하세요.`, 'lose');
      return;
    }
    const initDebt = Math.ceil(amt * 1.1);
    state.chips += amt;
    state.debt = initDebt;
    state.debtLastInterestAt = Date.now();
    lastTrackedChips = state.chips; // 대출금 수령 직후 강제 상환 발동 방지
    if ($('loanAmtInput')) $('loanAmtInput').value = '';
    saveState();
    updateHeader();
    sfxWin();
    toast(`💳 ${fmt(amt)} 칩 대출 완료! (상환액: ${fmt(initDebt)})`, 'win');
    publishChat(`💳 ${state.name}님이 ${fmt(amt)} 칩 대출을 받았습니다. ([채무자])`, 'sys');
  }

  function repayLoan(amount) {
    const debt = state.debt || 0;
    if (debt <= 0) return;
    if (!amount || amount <= 0) {
      toast('상환할 금액을 1 이상 입력하세요.', 'lose');
      return;
    }
    const pay = Math.min(debt, amount, state.chips);
    if (pay <= 0) { toast('상환할 칩이 부족합니다!', 'lose'); return; }
    state.chips -= pay;
    state.debt = debt - pay;
    if ($('loanAmtInput')) $('loanAmtInput').value = '';
    if (state.debt <= 0) {
      state.debt = 0;
      state.debtLastInterestAt = 0;
      sfxBigWin();
      toast('🎉 대출 전액 상환 완료! [채무자] 탈출!', 'win');
      publishChat(`🎉 ${state.name}님이 대출을 전액 상환하고 [채무자]를 탈출했습니다!`, 'win');
    } else {
      sfxWin();
      toast(`${fmt(pay)} 칩 상환! 남은 빚: ${fmt(state.debt)}`, 'win');
    }
    saveState();
    updateHeader();
  }

  // --- VIP 금고 통장 (수수료 0% · 올인/실수 베팅 방지 금고 · 총자산 랭킹 반영) ---
  function renderBank() {
    const balEl = $('bankBalanceDisplay');
    const sumEl = $('bankSummary');
    const depBtn = $('bankDepositBtn');
    const wdBtn = $('bankWithdrawBtn');
    const logEl = $('bankLogList');
    if (!balEl || !sumEl || !depBtn || !wdBtn || !logEl) return;

    const wallet = Math.max(0, Math.floor(Number(state.chips) || 0));
    const bal = Math.max(0, Math.floor(Number(state.bankBalance) || 0));
    const inDebt = (state.debt || 0) > 0;
    balEl.textContent = `${fmt(bal)} 칩`;
    balEl.title = `${fmtFullKo(bal)} 칩`;
    sumEl.textContent = inDebt
      ? `채무 상환 전까지 입금 제한 (출금은 가능) · 총자산 ${fmt(wallet + bal)}`
      : `총자산 ${fmt(wallet + bal)} (지갑 ${fmtShortKo(wallet)} + 통장 ${fmtShortKo(bal)}) · 수수료 0%`;
    depBtn.disabled = inDebt || wallet <= 0;
    wdBtn.disabled = bal <= 0;

    const logs = Array.isArray(state.bankLogs) ? state.bankLogs.slice(-6).reverse() : [];
    if (!logs.length) {
      logEl.innerHTML = '<div class="bank-log-empty">입출금 내역이 없습니다.</div>';
      return;
    }
    logEl.innerHTML = logs.map((it) => {
      const tm = new Date(it.t || Date.now()).toTimeString().slice(0, 5);
      const isIn = it.type === 'in';
      const amt = Math.max(0, Math.floor(Number(it.amt) || 0));
      const b = Math.max(0, Math.floor(Number(it.bal) || 0));
      return `<div class="bank-log-row">`
        + `<span class="bank-log-time">${tm}</span>`
        + `<span>${isIn ? '입금' : '출금'}</span>`
        + `<span class="bank-log-amt ${isIn ? 'in' : 'out'}">${isIn ? '+' : '-'}${fmtShortKo(amt)}</span>`
        + `<span class="bank-log-bal">(${fmtShortKo(b)})</span>`
        + `</div>`;
    }).join('');
  }

  function bankDeposit(amount) {
    if ((state.debt || 0) > 0) {
      toast('빚을 모두 상환해야 통장에 입금할 수 있습니다.', 'lose');
      return;
    }
    const amt = Math.floor(Number(amount));
    if (!Number.isFinite(amt) || amt < 1) {
      toast('입금할 금액을 1 이상 입력하세요.', 'lose');
      return;
    }
    if (amt > (state.chips || 0)) {
      toast(`지갑 칩이 부족합니다. (보유: ${fmt(state.chips || 0)})`, 'lose');
      return;
    }
    state.chips -= amt;
    state.bankBalance = Math.max(0, Math.floor(Number(state.bankBalance) || 0)) + amt;
    lastTrackedChips = state.chips;
    const now = Date.now();
    state.chipLogs = Array.isArray(state.chipLogs) ? state.chipLogs : [];
    state.chipLogs.push({ t: now, tag: '통장 입금', d: -amt, b: state.chips });
    if (state.chipLogs.length > 80) state.chipLogs.splice(0, state.chipLogs.length - 80);
    state.bankLogs = Array.isArray(state.bankLogs) ? state.bankLogs : [];
    state.bankLogs.push({ t: now, type: 'in', amt, bal: state.bankBalance });
    if (state.bankLogs.length > 30) state.bankLogs.splice(0, state.bankLogs.length - 30);
    if ($('bankAmtInput')) $('bankAmtInput').value = '';
    if ($('bankAmtPreview')) $('bankAmtPreview').textContent = '';
    saveState();
    pushAccountToCloud(true);
    updateHeader();
    sfxChip();
    toast(`🏦 ${fmt(amt)} 칩 통장 입금 완료!`, 'win');
  }

  function bankWithdraw(amount) {
    const curBal = Math.max(0, Math.floor(Number(state.bankBalance) || 0));
    const amt = Math.floor(Number(amount));
    if (!Number.isFinite(amt) || amt < 1) {
      toast('출금할 금액을 1 이상 입력하세요.', 'lose');
      return;
    }
    if (amt > curBal) {
      toast(`통장 잔액이 부족합니다. (잔액: ${fmt(curBal)})`, 'lose');
      return;
    }
    state.bankBalance = curBal - amt;
    state.chips = (state.chips || 0) + amt;
    lastTrackedChips = state.chips;
    const now = Date.now();
    state.chipLogs = Array.isArray(state.chipLogs) ? state.chipLogs : [];
    state.chipLogs.push({ t: now, tag: '통장 출금', d: amt, b: state.chips });
    if (state.chipLogs.length > 80) state.chipLogs.splice(0, state.chipLogs.length - 80);
    state.bankLogs = Array.isArray(state.bankLogs) ? state.bankLogs : [];
    state.bankLogs.push({ t: now, type: 'out', amt, bal: state.bankBalance });
    if (state.bankLogs.length > 30) state.bankLogs.splice(0, state.bankLogs.length - 30);
    if ($('bankAmtInput')) $('bankAmtInput').value = '';
    if ($('bankAmtPreview')) $('bankAmtPreview').textContent = '';
    saveState();
    pushAccountToCloud(true);
    updateHeader();
    sfxChip();
    toast(`💵 ${fmt(amt)} 칩 통장 출금 완료!`, 'win');
  }

  // --- 카지노 알바 (노가다) ---
  const WORK_UPGRADES = [
    { key: 'workLv',     name: '칩 닦기 장갑',   icon: '🧤', base: 100000, scale: 1.9, max: 15, desc: '클릭당 기본 칩 +3,000' },
    { key: 'workCritLv', name: '숙련 딜러 교육', icon: '🎯', base: 200000, scale: 2.0, max: 10, desc: '크리티컬(3배) 확률 +2%' },
    { key: 'workAutoLv', name: '에너지 드링크',   icon: '⚡', base: 300000, scale: 2.1, max: 10, desc: '피버 게이지 충전 속도 증가' },
  ];
  let workCombo = 0;
  let workComboTimer = null;
  let workFeverPct = 0;
  let workFeverActive = false;
  let workFeverTimer = null;

  function workUpCost(u) {
    return Math.floor(u.base * Math.pow(u.scale, state[u.key] || 0));
  }
  function getWorkBaseClick() {
    return 2000 + (state.workLv || 0) * 3000;
  }
  function getWorkComboMult() {
    if (workCombo >= 30) return 2.0;
    if (workCombo >= 15) return 1.5;
    if (workCombo >= 7) return 1.2;
    return 1.0;
  }
  function getWorkCritChance() {
    return Math.min(0.25, 0.03 + (state.workCritLv || 0) * 0.02);
  }
  function getWorkFeverGain() {
    return 2 + (state.workAutoLv || 0) * 0.5;
  }

  function renderWork() {
    const pc = $('workPerClick');
    if (!pc) return;
    const base = getWorkBaseClick();
    const mult = getWorkComboMult() * (workFeverActive ? 2 : 1);
    pc.textContent = `+${fmt(Math.floor(base * mult))}`;
    $('workCountDisplay').textContent = `${fmt(state.workCount || 0)}회`;
    $('workComboDisplay').textContent = `x${getWorkComboMult().toFixed(1)}`;
    $('workFeverPct').textContent = workFeverActive ? 'FEVER!' : `${Math.round(workFeverPct)}%`;
    const fill = $('workFeverFill');
    fill.style.width = `${workFeverActive ? 100 : Math.min(100, workFeverPct)}%`;
    fill.classList.toggle('active', workFeverActive);
    $('workFeverLabel').textContent = workFeverActive
      ? '🔥 피버 타임! 보상 2배 적용 중!'
      : '피버 게이지 (100% 시 7초 2배!)';
    const wBtn = $('workClickBtn');
    wBtn.classList.toggle('fever', workFeverActive);
    $('workBtnIcon').textContent = workFeverActive ? '🔥' : '🧽';
    $('workBtnText').textContent = workFeverActive ? '피버! 초고속 칩 닦기!' : '칩 닦기 알바';

    const list = $('workUpgradeList');
    if (!list) return;
    list.innerHTML = '';
    WORK_UPGRADES.forEach((u) => {
      const lv = state[u.key] || 0;
      const maxed = lv >= u.max;
      const cost = workUpCost(u);
      const row = document.createElement('div');
      row.className = 'shop-item';
      row.innerHTML = `
        <div class="shop-left">
          <div class="shop-icon">${u.icon}</div>
          <div>
            <div class="shop-name">${u.name} <span style="color:var(--gold);font-size:11px;">Lv.${lv}</span></div>
            <div class="shop-desc">${u.desc}</div>
          </div>
        </div>
      `;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'shop-btn' + (maxed ? ' owned' : '');
      btn.textContent = maxed ? 'MAX' : fmt(cost);
      btn.disabled = maxed || state.chips < cost;
      btn.addEventListener('click', () => {
        if (maxed || state.chips < cost) return;
        state.chips -= cost;
        state[u.key] = lv + 1;
        sfxWin();
        toast(`${u.icon} ${u.name} Lv.${lv + 1}!`, 'win');
        saveState();
        updateHeader();
      });
      row.appendChild(btn);
      list.appendChild(row);
    });
  }

  function spawnWorkFloat(text, isCrit, ev) {
    const wrap = $('workBtnWrap');
    if (!wrap) return;
    const rect = wrap.getBoundingClientRect();
    const x = ev && ev.clientX ? (ev.clientX - rect.left) : rect.width / 2;
    const y = ev && ev.clientY ? (ev.clientY - rect.top) : rect.height * 0.4;
    const el = document.createElement('span');
    el.className = 'work-float' + (isCrit ? ' crit' : '');
    el.textContent = text;
    el.style.left = `${Math.max(24, Math.min(rect.width - 24, x + (Math.random() - 0.5) * 24))}px`;
    el.style.top = `${Math.max(10, y - 10)}px`;
    wrap.appendChild(el);
    setTimeout(() => el.remove(), 750);
  }

  function doWorkClick(ev) {
    workCombo += 1;
    if (workComboTimer) clearTimeout(workComboTimer);
    workComboTimer = setTimeout(() => { workCombo = 0; renderWork(); }, 1600);

    const isCrit = Math.random() < getWorkCritChance();
    const gain = Math.max(1, Math.floor(
      getWorkBaseClick() * getWorkComboMult() * (workFeverActive ? 2 : 1) * (isCrit ? 3 : 1)
    ));
    state.chips += gain;
    state.workCount = (state.workCount || 0) + 1;

    if (!workFeverActive) {
      workFeverPct = Math.min(100, workFeverPct + getWorkFeverGain());
      if (workFeverPct >= 100) {
        workFeverActive = true;
        sfxBigWin();
        toast('🔥 피버 타임! 7초 동안 알바 보상 2배!', 'win');
        if (workFeverTimer) clearTimeout(workFeverTimer);
        workFeverTimer = setTimeout(() => {
          workFeverActive = false;
          workFeverPct = 0;
          renderWork();
        }, 7000);
      }
    }

    if (isCrit) tone(880, 0.09, 'triangle', 0.06, 1320);
    else tone(460 + Math.min(240, workCombo * 12), 0.04, 'sine', 0.035);

    spawnWorkFloat(isCrit ? `🔥 +${fmt(gain)}!` : `+${fmt(gain)}`, isCrit, ev);
    saveState();
    updateHeader();
  }

  function renderShop() {
    const box = $('shopList');
    if (!box) return;
    box.innerHTML = '';

    const addSection = (title, items, renderRow) => {
      const sec = document.createElement('div');
      const h = document.createElement('div');
      h.className = 'shop-sec-title';
      h.textContent = title;
      const grid = document.createElement('div');
      grid.className = 'shop-grid';
      items.forEach((it) => grid.appendChild(renderRow(it)));
      sec.appendChild(h);
      sec.appendChild(grid);
      box.appendChild(sec);
    };

    const inDebt = (state.debt || 0) > 0;

    function makeSellBtn(icon, name, price, onRemove) {
      const sellPrice = Math.floor(price * 0.6);
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'sell-btn';
      b.textContent = inDebt ? '담보' : '되팔기';
      b.title = inDebt
        ? `담보 처분: ${fmt(sellPrice)} 칩(60%)으로 빚 우선 상환`
        : `전당포 되팔기: +${fmt(sellPrice)} 칩(60%)`;
      b.addEventListener('click', () => {
        const msg = inDebt
          ? `${icon} ${name}을(를) 담보 처분(${fmt(sellPrice)} 칩, 60%)해 빚을 먼저 상환할까요?`
          : `${icon} ${name}을(를) 전당포에 ${fmt(sellPrice)} 칩(60%)에 되팔까요?`;
        if (!confirm(msg)) return;
        onRemove();
        if (state.debt > 0) {
          const paidDebt = Math.min(state.debt, sellPrice);
          const leftover = sellPrice - paidDebt;
          state.debt -= paidDebt;
          state.chips += leftover;
          if (state.debt <= 0) {
            state.debt = 0;
            state.debtLastInterestAt = 0;
            sfxBigWin();
            toast(`🎉 담보 처분으로 빚 전액 상환! (+${fmt(leftover)} 칩)`, 'win');
            publishChat(`🎉 ${state.name}님이 ${icon} ${name} 담보 처분으로 빚을 청산하고 [채무자]를 탈출했습니다!`, 'win');
          } else {
            sfxChip();
            toast(`💸 담보 처분 ${fmt(paidDebt)} 칩 상환 (남은 빚: ${fmt(state.debt)})`, 'win');
            publishChat(`💸 ${state.name}님이 ${icon} ${name}을(를) 담보 처분해 빚 ${fmt(paidDebt)} 칩을 갚았습니다.`, 'sys');
          }
        } else {
          state.chips += sellPrice;
          sfxChip();
          toast(`💰 ${name} 판매 완료! +${fmt(sellPrice)} 칩`, 'win');
          publishChat(`💰 ${state.name}님이 ${icon} ${name}을(를) 전당포에 ${fmt(sellPrice)} 칩에 되팔았습니다.`, 'sys');
        }
        saveState();
        updateHeader();
      });
      return b;
    }

    // 1. 프리미엄 아바타 해금
    addSection('프리미엄 아바타 (해금 · 되팔기 60%)', SHOP_AVATARS, (it) => {
      const owned = (state.ownedAvatars || []).includes(it.av);
      const eq = state.avatar === it.av;
      const row = document.createElement('div');
      row.className = 'shop-item';
      row.innerHTML = `
        <div class="shop-left">
          <div class="shop-icon">${it.av}</div>
          <div>
            <div class="shop-name">${it.name}</div>
            <div class="shop-desc">${owned ? `${inDebt ? '담보' : '되팔기'}: ${fmt(Math.floor(it.price * 0.6))} 칩` : '구매 후 프로필에서 자유 장착'}</div>
          </div>
        </div>
      `;
      const actWrap = document.createElement('div');
      actWrap.className = 'shop-actions';
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'shop-btn' + (eq ? ' equipped' : owned ? ' owned' : '');
      btn.textContent = eq ? '착용 중' : owned ? '착용' : fmt(it.price);
      btn.disabled = eq || (!owned && (inDebt || state.chips < it.price));
      btn.addEventListener('click', () => {
        if (owned) {
          state.avatar = it.av;
          sfxClick();
          toast(`${it.av} ${it.name} 착용!`, 'win');
        } else {
          if (inDebt) { toast('빚을 먼저 갚아야 구매할 수 있습니다!', 'lose'); return; }
          if (state.chips < it.price) return;
          state.chips -= it.price;
          state.ownedAvatars = [...(state.ownedAvatars || []), it.av];
          state.avatar = it.av;
          sfxWin();
          toast(`${it.av} ${it.name} 해금 & 착용!`, 'win');
          publishChat(`✨ ${state.name}님이 ${it.av} ${it.name} 아바타를 해금했습니다!`, 'win');
        }
        saveState();
        updateHeader();
      });
      actWrap.appendChild(btn);
      if (owned) {
        actWrap.appendChild(makeSellBtn(it.av, it.name, it.price, () => {
          state.ownedAvatars = (state.ownedAvatars || []).filter((x) => x !== it.av);
          if (state.avatar === it.av) state.avatar = AVATARS[0];
        }));
      }
      row.appendChild(actWrap);
      return row;
    });

    // 2. 로비 배경 테마
    addSection('로비 배경 테마 (되팔기 60%)', SHOP_THEMES, (it) => {
      const owned = it.price === 0 || (state.ownedThemes || []).includes(it.id);
      const eq = (state.equippedTheme || 'classic') === it.id;
      const row = document.createElement('div');
      row.className = 'shop-item';
      row.innerHTML = `
        <div class="shop-left">
          <div class="shop-icon">${it.icon}</div>
          <div>
            <div class="shop-name">${it.name}</div>
            <div class="shop-desc">${owned && it.price > 0 ? `${inDebt ? '담보' : '되팔기'}: ${fmt(Math.floor(it.price * 0.6))} 칩` : it.desc}</div>
          </div>
        </div>
      `;
      const actWrap = document.createElement('div');
      actWrap.className = 'shop-actions';
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'shop-btn' + (eq ? ' equipped' : owned ? ' owned' : '');
      btn.textContent = eq ? '적용 중' : owned ? '적용' : fmt(it.price);
      btn.disabled = eq || (!owned && (inDebt || state.chips < it.price));
      btn.addEventListener('click', () => {
        if (owned) {
          state.equippedTheme = it.id;
          sfxClick();
          toast(`${it.icon} ${it.name} 배경 적용!`, 'win');
        } else {
          if (inDebt) { toast('빚을 먼저 갚아야 구매할 수 있습니다!', 'lose'); return; }
          if (state.chips < it.price) return;
          state.chips -= it.price;
          state.ownedThemes = [...(state.ownedThemes || []), it.id];
          state.equippedTheme = it.id;
          sfxWin();
          toast(`${it.icon} ${it.name} 배경 구매 & 적용!`, 'win');
          publishChat(`🏛️ ${state.name}님이 ${it.icon} ${it.name} 배경을 구매했습니다!`, 'win');
        }
        saveState();
        updateHeader();
      });
      actWrap.appendChild(btn);
      if (owned && it.price > 0) {
        actWrap.appendChild(makeSellBtn(it.icon, it.name, it.price, () => {
          state.ownedThemes = (state.ownedThemes || []).filter((x) => x !== it.id);
          if (state.equippedTheme === it.id) state.equippedTheme = 'classic';
        }));
      }
      row.appendChild(actWrap);
      return row;
    });

    // 3. 로비 오라
    addSection('로비 오라 / 테두리 (되팔기 60%)', SHOP_AURAS, (it) => {
      const owned = (state.ownedAuras || []).includes(it.id);
      const eq = state.equippedAura === it.id;
      const row = document.createElement('div');
      row.className = 'shop-item';
      row.innerHTML = `
        <div class="shop-left">
          <div class="shop-icon">${it.icon}</div>
          <div>
            <div class="shop-name" style="color:${it.color}">${it.name}</div>
            <div class="shop-desc">${owned ? `${inDebt ? '담보' : '되팔기'}: ${fmt(Math.floor(it.price * 0.6))} 칩` : it.desc}</div>
          </div>
        </div>
      `;
      const actWrap = document.createElement('div');
      actWrap.className = 'shop-actions';
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'shop-btn' + (eq ? ' equipped' : owned ? ' owned' : '');
      btn.textContent = eq ? '해제' : owned ? '장착' : fmt(it.price);
      if (!owned && (inDebt || state.chips < it.price)) btn.disabled = true;
      btn.addEventListener('click', () => {
        if (owned) {
          state.equippedAura = eq ? '' : it.id;
          sfxClick();
        } else {
          if (inDebt) { toast('빚을 먼저 갚아야 구매할 수 있습니다!', 'lose'); return; }
          if (state.chips < it.price) return;
          state.chips -= it.price;
          state.ownedAuras = [...(state.ownedAuras || []), it.id];
          state.equippedAura = it.id;
          sfxWin();
          toast(`${it.icon} ${it.name} 구매 & 장착!`, 'win');
          publishChat(`✨ ${state.name}님이 ${it.icon} ${it.name}을(를) 구매했습니다!`, 'win');
        }
        saveState();
        updateHeader();
      });
      actWrap.appendChild(btn);
      if (owned) {
        actWrap.appendChild(makeSellBtn(it.icon, it.name, it.price, () => {
          state.ownedAuras = (state.ownedAuras || []).filter((x) => x !== it.id);
          if (state.equippedAura === it.id) state.equippedAura = '';
        }));
      }
      row.appendChild(actWrap);
      return row;
    });

    // 4. 닉네임 컬러
    addSection('닉네임 컬러 (되팔기 60%)', SHOP_COLORS, (it) => {
      const owned = (state.ownedColors || []).includes(it.id);
      const eq = state.equippedColor === it.id;
      const row = document.createElement('div');
      row.className = 'shop-item';
      row.innerHTML = `
        <div class="shop-left">
          <div class="shop-icon">${it.icon}</div>
          <div>
            <div class="shop-name" style="color:${it.hex}">${it.name}</div>
            <div class="shop-desc">${owned ? `${inDebt ? '담보' : '되팔기'}: ${fmt(Math.floor(it.price * 0.6))} 칩` : '채팅 · 랭킹 · 로비 닉네임 색상'}</div>
          </div>
        </div>
      `;
      const actWrap = document.createElement('div');
      actWrap.className = 'shop-actions';
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'shop-btn' + (eq ? ' equipped' : owned ? ' owned' : '');
      btn.textContent = eq ? '해제' : owned ? '적용' : fmt(it.price);
      if (!owned && (inDebt || state.chips < it.price)) btn.disabled = true;
      btn.addEventListener('click', () => {
        if (owned) {
          state.equippedColor = eq ? '' : it.id;
          sfxClick();
        } else {
          if (inDebt) { toast('빚을 먼저 갚아야 구매할 수 있습니다!', 'lose'); return; }
          if (state.chips < it.price) return;
          state.chips -= it.price;
          state.ownedColors = [...(state.ownedColors || []), it.id];
          state.equippedColor = it.id;
          sfxWin();
          toast(`${it.name} 닉네임 컬러 적용!`, 'win');
        }
        saveState();
        updateHeader();
      });
      actWrap.appendChild(btn);
      if (owned) {
        actWrap.appendChild(makeSellBtn(it.icon, it.name, it.price, () => {
          state.ownedColors = (state.ownedColors || []).filter((x) => x !== it.id);
          if (state.equippedColor === it.id) state.equippedColor = '';
        }));
      }
      row.appendChild(actWrap);
      return row;
    });

    // 5. 플렉스 컬렉션 (전당포 되팔기 · 담보 처분 60%)
    addSection('플렉스 컬렉션 (전시 · 되팔기 60%)', SHOP_FLEX, (it) => {
      const owned = (state.ownedFlex || []).includes(it.id);
      const sellPrice = Math.floor(it.price * 0.6);
      const row = document.createElement('div');
      row.className = 'shop-item';
      row.innerHTML = `
        <div class="shop-left">
          <div class="shop-icon">${it.icon}</div>
          <div>
            <div class="shop-name">${it.name}</div>
            <div class="shop-desc">${owned ? `${inDebt ? '담보' : '되팔기'}: ${fmt(sellPrice)} 칩` : '랭킹 닉네임 옆에 영구 전시'}</div>
          </div>
        </div>
      `;
      const actWrap = document.createElement('div');
      actWrap.className = 'shop-actions';
      if (owned) {
        actWrap.appendChild(makeSellBtn(it.icon, it.name, it.price, () => {
          state.ownedFlex = (state.ownedFlex || []).filter((x) => x !== it.id);
        }));
      } else {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'shop-btn';
        btn.textContent = fmt(it.price);
        btn.disabled = inDebt || state.chips < it.price;
        btn.addEventListener('click', () => {
          if (inDebt) { toast('빚을 먼저 갚아야 구매할 수 있습니다!', 'lose'); return; }
          if (state.chips < it.price) return;
          state.chips -= it.price;
          state.ownedFlex = [...(state.ownedFlex || []), it.id];
          showBigWin('FLEX!', `${it.icon} ${it.name} 획득`);
          publishChat(`💎 ${state.name}님이 ${it.icon} ${it.name} (${fmt(it.price)} 칩)을(를) 플렉스했습니다!`, 'win');
          saveState();
          updateHeader();
        });
        actWrap.appendChild(btn);
      }
      row.appendChild(actWrap);
      return row;
    });

    // 6. 파티 이펙트
    addSection('파티 이펙트 (즉시 발동)', SHOP_EFFECTS, (it) => {
      const row = document.createElement('div');
      row.className = 'shop-item';
      row.innerHTML = `
        <div class="shop-left">
          <div class="shop-icon">${it.icon}</div>
          <div>
            <div class="shop-name">${it.name}</div>
            <div class="shop-desc">${it.desc}</div>
          </div>
        </div>
      `;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'shop-btn';
      btn.textContent = fmt(it.price);
      btn.disabled = inDebt || state.chips < it.price;
      btn.addEventListener('click', () => {
        if (inDebt) { toast('빚을 먼저 갚아야 사용할 수 있습니다!', 'lose'); return; }
        if (state.chips < it.price) return;
        state.chips -= it.price;
        if (it.id === 'fireworks') {
          showBigWin('FIREWORKS!', `${state.name}님 불꽃놀이`);
          publishChat(`🎆 ${state.name}님이 라운지 전체에 불꽃놀이를 쏘아 올렸습니다!`, 'win');
        } else {
          launchCoinShower(65);
          sfxWin();
          publishChat(`🥂 ${state.name}님이 모두에게 샴페인 건배를 보냅니다! 건배!`, 'win');
        }
        saveState();
        updateHeader();
      });
      row.appendChild(btn);
      return row;
    });

    // 6-B. 전 서버 확성기 / 대형 배너 광고 (고액 칩 소각)
    const MEGA_ITEMS = [
      { id: 'normal', icon: '📢', name: '일반 확성기', price: 10000000,  desc: '전 서버 토스트 알림 + 채팅 공지 (최대 50자)' },
      { id: 'emperor', icon: '👑', name: '황제 확성기', price: 500000000, desc: '전 서버 메인 대형 배너 + 코인 샤워 + 채팅 공지' },
    ];
    addSection('전 서버 확성기 (실시간 전체 공지)', MEGA_ITEMS, (it) => {
      const row = document.createElement('div');
      row.className = 'shop-item';
      row.innerHTML = `
        <div class="shop-left">
          <div class="shop-icon">${it.icon}</div>
          <div>
            <div class="shop-name">${it.name}</div>
            <div class="shop-desc">${it.desc}</div>
          </div>
        </div>
      `;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'shop-btn';
      btn.textContent = fmt(it.price);
      btn.disabled = inDebt || state.chips < it.price;
      btn.addEventListener('click', async () => {
        if (inDebt) { toast('빚을 먼저 갚아야 사용할 수 있습니다!', 'lose'); return; }
        if (state.chips < it.price) return;
        const input = prompt(`${it.icon} ${it.name} (${fmt(it.price)} 칩)\n전 서버에 띄울 메시지를 입력하세요 (최대 50자)`);
        if (input === null) return;
        const msgText = input.trim().slice(0, 50);
        if (!msgText) { toast('메시지를 입력해주세요.', 'lose'); return; }

        const aid = `mega_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`;
        const payload = { id: aid, tier: it.id, from: state.name, text: msgText, ts: Date.now() };
        const fb = getFbBase();
        if (fb) {
          try {
            const res = await fetchWithTimeout(`${fb}/rooms/${encodeURIComponent(getRoom())}/tables/megaphoneAlert.json`, {
              method: 'PUT',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(payload),
            });
            if (!res.ok) {
              toast('확성기 전송에 실패했습니다. (DB 오류)', 'lose');
              return;
            }
          } catch {
            toast('네트워크 오류로 확성기가 취소되었습니다.', 'lose');
            return;
          }
        }
        state.chips -= it.price;
        lastSeenMegaAlertId = aid;
        saveState();
        updateHeader();
        triggerMegaphoneEffect(payload);
        publishChat(
          it.id === 'emperor'
            ? `👑 [황제 확성기] ${state.name}: ${msgText}`
            : `📢 [확성기] ${state.name}: ${msgText}`,
          'win'
        );
      });
      row.appendChild(btn);
      return row;
    });

    // 7. 경주마 작명권 (전체 서버 동기화)
    const HORSE_RENAME_COST = 100000000;
    addSection('경주마 작명권 (전체 서버 적용)', HORSES, (h) => {
      const row = document.createElement('div');
      row.className = 'shop-item';
      row.innerHTML = `
        <div class="shop-left">
          <div class="shop-icon" style="color:${h.color};font-weight:900;">${h.num}</div>
          <div>
            <div class="shop-name">${escapeHtml(h.name)}</div>
            <div class="shop-desc">전체 서버 ${h.num}번 말 이름 영구 변경</div>
          </div>
        </div>
      `;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'shop-btn';
      btn.textContent = fmt(HORSE_RENAME_COST);
      btn.disabled = inDebt || state.chips < HORSE_RENAME_COST;
      btn.addEventListener('click', async () => {
        if (inDebt) { toast('빚을 먼저 갚아야 사용할 수 있습니다!', 'lose'); return; }
        if (state.chips < HORSE_RENAME_COST) return;
        const input = prompt(`${h.num}번 말(${h.name})의 새 이름을 입력하세요 (최대 10자)\n비용: ${fmt(HORSE_RENAME_COST)} 칩`);
        if (input === null) return;
        const nextName = input.trim().slice(0, 10);
        if (!nextName) { toast('이름을 입력해주세요.', 'lose'); return; }
        const oldName = h.name;
        if (nextName === oldName) return;

        const fb = getFbBase();
        if (fb) {
          try {
            const res = await fetchWithTimeout(`${fb}/rooms/${encodeURIComponent(getRoom())}/horseNames/${h.id}.json`, {
              method: 'PUT',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(nextName),
            });
            if (!res.ok) { toast('말 이름 변경 저장에 실패했습니다.', 'lose'); return; }
          } catch {
            toast('네트워크 오류로 변경이 취소되었습니다.', 'lose');
            return;
          }
        }
        state.chips -= HORSE_RENAME_COST;
        applyHorseNames({ [h.id]: nextName });
        saveState();
        updateHeader();
        showBigWin('NEW NAME!', `${h.num}번 ${nextName}`);
        publishChat(`🏇 ${state.name}님이 ${fmt(HORSE_RENAME_COST)} 칩을 써서 ${h.num}번 말 이름을 "${oldName}" → "${nextName}"(으)로 바꿨습니다!`, 'win');
      });
      row.appendChild(btn);
      return row;
    });
  }

  function applyHorseNames(map) {
    if (!map || typeof map !== 'object') return;
    let changed = false;
    HORSES.forEach((h) => {
      const custom = map[h.id] ?? map[String(h.id)];
      if (typeof custom === 'string' && custom.trim() && custom.trim().slice(0, 10) !== h.name) {
        h.name = custom.trim().slice(0, 10);
        changed = true;
      }
    });
    if (changed) {
      if (!hRacing) {
        buildHorseUI();
        renderHorseBets();
      } else {
        HORSES.forEach((h) => {
          const cardName = $('hCard' + h.id)?.querySelector('.h-name');
          if (cardName) cardName.textContent = h.name;
        });
      }
    }
  }

  let pendingJackpotAdd = 0;
  let jackpotFlushTimer = null;
  let lastSeenJackpotAlertId = '';
  let jackpotInitDone = false;

  function scheduleJackpotFlush() {
    if (jackpotFlushTimer) return;
    jackpotFlushTimer = setTimeout(() => {
      jackpotFlushTimer = null;
      flushJackpotContribution();
    }, 2500);
  }

  async function flushJackpotContribution() {
    if (pendingJackpotAdd <= 0) return;
    const fb = getFbBase();
    if (!fb) return;
    const delta = Math.floor(pendingJackpotAdd);
    pendingJackpotAdd = 0;
    try {
      const res = await fetchWithTimeout(`${fb}/rooms/${encodeURIComponent(getRoom())}/tables/jackpot.json`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pool: { '.sv': { increment: delta } },
          updatedAt: Date.now(),
        }),
      });
      if (!res.ok) pendingJackpotAdd += delta;
    } catch {
      pendingJackpotAdd += delta;
    }
  }

  function addWager(amount) {
    state.totalWagered += amount;
    // 베팅금의 2%가 전체 공유 잭팟 풀로 적립
    const contrib = Math.max(2, Math.floor(amount * 0.02));
    state.jackpotPool = Math.max(0, Math.floor(Number(state.jackpotPool) || 0)) + contrib;
    pendingJackpotAdd += contrib;
    scheduleJackpotFlush();
  }

  const GAME_LABELS = {
    lobby: '로비',
    baccarat: '바카라',
    blackjack: '블랙잭',
    roulette: '룰렛',
    horse: '경마',
    sicbo: '식보',
    slots: '슬롯',
    plinko: '플링코',
    hilo: '하이로우',
    poker: '포커',
    holdem: '홀덤',
    vipwheel: '👑 VVIP 룸',
    seoul: '서울역',
  };

  // VIP 상점 아이템 (실제 자산 분포 기준 평균화)
  const SHOP_AURAS = [
    { id: 'emerald', name: '에메랄드 링',     icon: '💚', price: 5000000,    color: '#10b981', desc: '로비 아바타 초록 오라' },
    { id: 'gold',    name: '골드 크라운 오라', icon: '👑', price: 15000000,   color: '#f7d96c', desc: '황금빛 로비 오라 링' },
    { id: 'flame',   name: '불꽃 오라',       icon: '🔥', price: 50000000,   color: '#f97316', desc: '이글거리는 주황 오라' },
    { id: 'neon',    name: '네온 펄스',       icon: '💜', price: 150000000,  color: '#c084fc', desc: '빛나는 퍼플 펄스 링' },
    { id: 'diamond', name: '다이아 프리즘',   icon: '💎', price: 1000000000, color: '#67e8f9', desc: '찬란한 아이스 시안 다이아 오라' },
    { id: 'emperor', name: '임페리얼 골드',   icon: '♛',  price: 5000000000, color: '#fde047', desc: '최고급 황제 24K 헤일로 오라' },
  ];
  const SHOP_COLORS = [
    { id: 'sky',      name: '스카이 블루',     icon: '🔵', price: 3000000,    hex: '#38bdf8' },
    { id: 'gold',     name: '로열 골드',       icon: '🟡', price: 10000000,   hex: '#f7d96c' },
    { id: 'crimson',  name: '크림슨 레드',     icon: '🔴', price: 30000000,   hex: '#fb7185' },
    { id: 'emerald',  name: '에메랄드 네온',   icon: '🟢', price: 80000000,   hex: '#34d399' },
    { id: 'platinum', name: '플래티넘 화이트', icon: '🤍', price: 500000000,  hex: '#f8fafc' },
    { id: 'aurora_c', name: '로열 오로라',     icon: '✨', price: 3000000000, hex: '#67e8f9' },
  ];
  const SHOP_FLEX = [
    { id: 'watch',       name: '골드 워치',          icon: '⌚',  price: 10000000 },
    { id: 'car',         name: '슈퍼카',             icon: '🏎️', price: 50000000 },
    { id: 'yacht',       name: '프라이빗 요트',      icon: '🛥️', price: 200000000 },
    { id: 'pent',        name: '펜트하우스',         icon: '🏙️', price: 500000000 },
    { id: 'jet',         name: '전용기',             icon: '✈️', price: 2000000000 },
    { id: 'island',      name: '프라이빗 아일랜드',  icon: '🏝️', price: 10000000000 },
    { id: 'castle',      name: '로열 캐슬',          icon: '🏰', price: 30000000000 },
    { id: 'crown_logo',  name: '임페리얼 다이아 엠블럼', icon: '♛', price: 100000000000 },
    { id: 'casino_deed', name: 'ROYAL CLUB 인수 증서', icon: '👑', price: 500000000000 },
  ];
  const SHOP_EFFECTS = [
    { id: 'champagne', name: '샴페인 건배', icon: '🥂', price: 1000000, desc: '금화 샤워 + 채팅 축배 공지' },
    { id: 'fireworks', name: '불꽃놀이',    icon: '🎆', price: 5000000, desc: '빅윈 배너 + 대형 금화 샤워' },
  ];
  const SHOP_AVATARS = [
    { av: '🦋', name: '신비 나비',      price: 1000000 },
    { av: '🌸', name: '벚꽃 요정',      price: 2000000 },
    { av: '🐰', name: '흰 토끼',        price: 3000000 },
    { av: '🐻', name: '꿀곰',           price: 5000000 },
    { av: '🐬', name: '돌고래',         price: 10000000 },
    { av: '🦢', name: '순백 백조',      price: 15000000 },
    { av: '🦩', name: '플라밍고',       price: 25000000 },
    { av: '🧚', name: '숲의 요정',      price: 50000000 },
    { av: '🧜', name: '바다 인어',      price: 80000000 },
    { av: '🐉', name: '황금 용',        price: 150000000 },
    { av: '🦚', name: '화려한 공작',    price: 300000000 },
    { av: '🌟', name: '슈퍼스타',       price: 500000000 },
    { av: '♛',  name: '황제 엠블럼',    price: 1500000000 },
    { av: '💠', name: '다이아 크레스트', price: 5000000000 },
    { av: '🌌', name: '갤럭시 엠페러',  price: 10000000000 },
  ];
  const SHOP_THEMES = [
    {
      id: 'classic', name: '로열 클래식', icon: '🏛️', price: 0, desc: '기본 딥 슬레이트 & 레드벨벳',
      f0: '#1f2836', f1: '#131922', f2: '#090c12', pattern: 'rgba(229,192,123,0.045)',
      wall: 'rgba(60,42,22,0.9)', trim: 'rgba(229,192,123,0.34)', runner: 'rgba(110,28,48,0.55)',
      runnerTrim: 'rgba(229,192,123,0.22)', dust: '247,217,108', sofa: '#581c2e',
    },
    {
      id: 'emerald', name: '마카오 에메랄드', icon: '💚', price: 10000000, desc: '고급 에메랄드 벨벳 플로어',
      f0: '#14382f', f1: '#0c231e', f2: '#06110e', pattern: 'rgba(52,211,153,0.05)',
      wall: 'rgba(20,52,44,0.95)', trim: 'rgba(229,192,123,0.42)', runner: 'rgba(16,120,88,0.52)',
      runnerTrim: 'rgba(229,192,123,0.28)', dust: '110,231,183', sofa: '#0f4c3a',
    },
    {
      id: 'velvet', name: '크림슨 벨벳', icon: '🌹', price: 30000000, desc: '와인빛 VIP 룸 & 골드 트림',
      f0: '#3a1422', f1: '#230b15', f2: '#11050a', pattern: 'rgba(244,63,94,0.05)',
      wall: 'rgba(68,18,32,0.95)', trim: 'rgba(247,217,108,0.46)', runner: 'rgba(159,18,57,0.5)',
      runnerTrim: 'rgba(247,217,108,0.28)', dust: '251,113,133', sofa: '#6d1230',
    },
    {
      id: 'cyber', name: '네온 시티', icon: '🌆', price: 80000000, desc: '사이버 퍼플 & 시안 네온',
      f0: '#1d1b42', f1: '#11102a', f2: '#070614', pattern: 'rgba(56,189,248,0.06)',
      wall: 'rgba(28,22,68,0.95)', trim: 'rgba(56,189,248,0.5)', runner: 'rgba(126,34,206,0.45)',
      runnerTrim: 'rgba(56,189,248,0.32)', dust: '56,189,248', sofa: '#3b1d70',
    },
    {
      id: 'sakura', name: '벚꽃 라운지', icon: '🌸', price: 200000000, desc: '로즈골드 & 핑크 꽃잎 라운지',
      f0: '#362135', f1: '#201321', f2: '#100912', pattern: 'rgba(244,114,182,0.055)',
      wall: 'rgba(62,32,56,0.95)', trim: 'rgba(249,168,212,0.48)', runner: 'rgba(190,24,93,0.42)',
      runnerTrim: 'rgba(253,224,71,0.24)', dust: '249,168,212', sofa: '#702459',
    },
    {
      id: 'aurora', name: '오로라 글래스', icon: '🧊', price: 1000000000, desc: '북극광 에메랄드 & 딥 네이비',
      f0: '#0f3042', f1: '#091f2e', f2: '#040f18', pattern: 'rgba(103,232,249,0.065)',
      wall: 'rgba(12,48,68,0.95)', trim: 'rgba(103,232,249,0.52)', runner: 'rgba(20,184,166,0.42)',
      runnerTrim: 'rgba(167,243,208,0.34)', dust: '103,232,249', sofa: '#0f4c5c',
    },
    {
      id: 'royal_gold', name: '골든 팰리스', icon: '🏛️', price: 3000000000, desc: '24K 순금 대리석 궁전 라운지',
      f0: '#3d2e14', f1: '#241a0b', f2: '#120d05', pattern: 'rgba(253,224,71,0.075)',
      wall: 'rgba(72,52,18,0.96)', trim: 'rgba(253,224,71,0.6)', runner: 'rgba(161,98,7,0.52)',
      runnerTrim: 'rgba(254,240,138,0.42)', dust: '253,224,71', sofa: '#6b4708',
    },
    {
      id: 'galaxy', name: '코스믹 갤럭시', icon: '🌌', price: 7000000000, desc: '은하수 인디고 & 스타더스트 라운지',
      f0: '#23164d', f1: '#120b2e', f2: '#060414', pattern: 'rgba(192,132,252,0.08)',
      wall: 'rgba(38,20,78,0.96)', trim: 'rgba(216,180,254,0.58)', runner: 'rgba(91,33,182,0.48)',
      runnerTrim: 'rgba(125,211,252,0.38)', dust: '216,180,254', sofa: '#3b1566',
    },
    {
      id: 'obsidian', name: '블랙 다이아몬드', icon: '💠', price: 10000000000, desc: '최고급 옵시디언 & 플래티넘 하이롤러',
      f0: '#22262e', f1: '#0f1217', f2: '#050608', pattern: 'rgba(248,250,252,0.07)',
      wall: 'rgba(24,28,36,0.98)', trim: 'rgba(226,232,240,0.68)', runner: 'rgba(51,65,85,0.58)',
      runnerTrim: 'rgba(103,232,249,0.45)', dust: '226,232,240', sofa: '#1e293b',
    },
  ];
  function getActiveTheme() {
    return SHOP_THEMES.find((x) => x.id === state.equippedTheme) || SHOP_THEMES[0];
  }

  function getAuraColor(auraId) {
    return SHOP_AURAS.find((x) => x.id === auraId)?.color || '';
  }
  function getNameColorHex(colorId) {
    return SHOP_COLORS.find((x) => x.id === colorId)?.hex || '';
  }
  function getFlexIconsHtml(ownedArr) {
    if (!Array.isArray(ownedArr) || ownedArr.length === 0) return '';
    return SHOP_FLEX.filter((f) => ownedArr.includes(f.id)).map((f) => f.icon).join('');
  }

  // --- 채팅 & Firebase 실시간 동기화 ---
  let seenMsgs = new Set();
  let allChatMsgs = [];
  let chatChannel = 'all'; // 'all' | 'room'
  let remotePlayers = new Map();
  let syncTimer = null;
  let isSyncing = false;

  function getCurrentRoomChannel() {
    return inLobby ? 'lobby' : activeGameTab;
  }

  function updateChannelButtons() {
    const chBtn = $('chRoomBtn');
    if (chBtn) {
      chBtn.textContent = `${GAME_LABELS[getCurrentRoomChannel()] || '로비'} 채팅`;
    }
    const allBtn = $('chAllBtn');
    if (allBtn && chBtn) {
      allBtn.classList.toggle('active', chatChannel === 'all');
      chBtn.classList.toggle('active', chatChannel === 'room');
    }
    const alertBtn = $('alertToggleBtn');
    if (alertBtn) {
      alertBtn.textContent = state.hideAlerts ? '알림 OFF' : '알림 ON';
      alertBtn.classList.toggle('active', !state.hideAlerts);
    }
  }

  function getTablePlayerCount(gameId) {
    const now = Date.now();
    let count = (!inLobby && activeGameTab === gameId) ? 1 : 0;
    for (const p of remotePlayers.values()) {
      if (getFbBase() && now - (p.updatedAt || 0) > 25000) continue;
      if (p.currentGame === gameId) count += 1;
    }
    return count;
  }

  function updateTableOccupancyUI() {
    const el = $('tableOccupancy');
    if (!el || inLobby) return;
    const cnt = getTablePlayerCount(activeGameTab);
    el.textContent = `이 테이블 ${cnt}명`;
  }

  function shouldShowChatMsg(m) {
    if (state.hideAlerts && m.type !== 'chat' && m.type !== 'drop') return false;
    if (chatChannel === 'all') return true;
    return (m.channel || 'all') === getCurrentRoomChannel() || m.type === 'drop';
  }

  function renderChatLog() {
    const log = $('chatLog');
    if (!log) return;
    log.innerHTML = '';
    const visible = allChatMsgs.filter(shouldShowChatMsg).slice(-90);
    visible.forEach((m) => appendChatElement(m));
    log.scrollTop = log.scrollHeight;
  }

  function getFbBase() {
    const u = (state.firebaseUrl || '').trim().replace(/\/+$/, '');
    if (!u || !/^https:\/\/.+\.(firebaseio\.com|firebasedatabase\.app)$/i.test(u)) return '';
    return u;
  }
  function getRoom() {
    return (state.room || 'royal').trim().toLowerCase().replace(/[^a-z0-9가-힣_-]/g, '').slice(0, 20) || 'royal';
  }

  function appendChatElement({ id, senderId, name, nameColor = '', wealth = '', title = '', text, type = 'chat', isMe = false, time, dropId, amount, channel }) {
    const t = time || new Date().toTimeString().slice(0, 5);
    const log = $('chatLog');
    const div = document.createElement('div');
    div.className = 'msg' + (type !== 'chat' && type !== 'drop' ? ' ' + type : '');
    if (type === 'drop') {
      const card = document.createElement('div');
      card.className = 'drop-card';
      const titleEl = document.createElement('div');
      titleEl.className = 'drop-title';
      titleEl.textContent = `🧧 ${name}님이 ${fmt(amount)} 칩을 뿌렸습니다!`;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'drop-claim-btn';
      const globalClaim = remoteClaimedDrops[dropId];
      const already = (state.claimedDrops || []).includes(dropId);
      const isMine = senderId === state.playerId || isMe;
      if (isMine) {
        btn.disabled = true;
        btn.textContent = globalClaim ? `마감 (${globalClaim.name}님 수령)` : '내가 뿌린 칩 (친구 선착순!)';
      } else if (already) {
        btn.disabled = true;
        btn.textContent = '수령 완료';
      } else if (globalClaim && globalClaim.id) {
        btn.disabled = true;
        btn.textContent = `마감 (${globalClaim.name || '다른 분'}님 수령)`;
      } else {
        btn.textContent = `선착순 받기 (+${fmt(amount)} 칩)`;
        btn.addEventListener('click', async () => {
          if (btn.disabled || (state.claimedDrops || []).includes(dropId)) return;
          btn.disabled = true;
          btn.textContent = '확인 중...';
          const fb = getFbBase();
          if (fb && dropId) {
            const claimUrl = `${fb}/rooms/${encodeURIComponent(getRoom())}/tables/claimedDrops/${encodeURIComponent(dropId)}.json`;
            try {
              const checkRes = await fetchWithTimeout(claimUrl);
              if (!checkRes.ok) throw new Error('check_failed');
              const existing = await checkRes.json();
              if (existing && existing.id) {
                remoteClaimedDrops[dropId] = existing;
                btn.textContent = `마감 (${existing.name || '다른 분'}님 수령)`;
                toast(`아쉽습니다! ${existing.name || '다른 친구'}님이 먼저 받았습니다.`, 'lose');
                return;
              }
              const claimPayload = { id: state.playerId, name: state.name, ts: Date.now() };
              const putRes = await fetchWithTimeout(claimUrl, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(claimPayload),
              });
              if (!putRes.ok) throw new Error('put_failed');
              // 동시 클릭 충돌 방지용 재확인
              const verifyRes = await fetchWithTimeout(claimUrl);
              const winner = verifyRes.ok ? await verifyRes.json() : null;
              if (!winner || winner.id !== state.playerId) {
                if (winner) remoteClaimedDrops[dropId] = winner;
                btn.textContent = `마감 (${winner?.name || '다른 분'}님 수령)`;
                toast(`아쉽습니다! ${winner?.name || '다른 친구'}님이 먼저 받았습니다.`, 'lose');
                return;
              }
              remoteClaimedDrops[dropId] = claimPayload;
            } catch {
              btn.disabled = false;
              btn.textContent = `선착순 받기 (+${fmt(amount)} 칩)`;
              toast('네트워크 오류로 수령을 확인하지 못했습니다. 다시 시도해주세요.', 'lose');
              return;
            }
          }
          state.claimedDrops = state.claimedDrops || [];
          state.claimedDrops.push(dropId);
          if (state.claimedDrops.length > 100) state.claimedDrops.shift();
          state.chips += amount;
          saveState();
          updateHeader();
          btn.textContent = '수령 완료';
          sfxWin();
          toast(`🧧 럭키드롭 +${fmt(amount)} 칩 획득!`, 'win');
          publishChat(`🎉 ${state.name}님이 럭키드롭 +${fmt(amount)} 칩을 획득했습니다!`, 'win');
        });
      }
      card.appendChild(titleEl);
      card.appendChild(btn);
      div.style.padding = '0';
      div.style.background = 'transparent';
      div.appendChild(card);
    } else if (type !== 'chat') {
      div.textContent = (chatChannel === 'all' && channel && channel !== 'all' && GAME_LABELS[channel]
        ? `[${GAME_LABELS[channel]}] `
        : '') + text;
    } else {
      const head = document.createElement('div');
      head.className = 'msg-head';
      if (chatChannel === 'all' && channel && channel !== 'all' && GAME_LABELS[channel]) {
        const chTag = document.createElement('span');
        chTag.className = 'ch-tag';
        chTag.textContent = GAME_LABELS[channel];
        head.appendChild(chTag);
      }
      const nm = document.createElement('span');
      nm.className = 'msg-name' + (isMe ? ' me' : '');
      const colorHex = getNameColorHex(nameColor);
      if (colorHex) nm.style.color = colorHex;
      nm.textContent = (wealth ? `${wealth} ` : '') + name;
      head.appendChild(nm);
      if (title) {
        const tg = document.createElement('span');
        tg.className = 'title-tag';
        tg.textContent = title;
        head.appendChild(tg);
      }
      const tm = document.createElement('span');
      tm.className = 'msg-time';
      tm.textContent = t;
      head.appendChild(tm);
      const body = document.createElement('div');
      body.textContent = text;
      div.appendChild(head); div.appendChild(body);
    }
    log.appendChild(div);
    while (log.children.length > 90) log.removeChild(log.firstChild);
    log.scrollTop = log.scrollHeight;
  }

  function addChat(msg) {
    const mid = msg.id || `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    if (seenMsgs.has(mid)) return;
    seenMsgs.add(mid);
    const full = { ...msg, id: mid, channel: msg.channel || 'all', time: msg.time || new Date().toTimeString().slice(0, 5) };
    allChatMsgs.push(full);
    if (allChatMsgs.length > 160) allChatMsgs.shift();
    if (shouldShowChatMsg(full)) {
      appendChatElement(full);
    }
  }

  async function publishChat(text, type = 'chat', forceChannel = null) {
    const id = `m_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const title = type === 'chat' ? getPlayerTitle(state) : '';
    const channel = forceChannel || (chatChannel === 'room' ? getCurrentRoomChannel() : 'all');
    const wealth = type === 'chat' ? getWealthTitle(state.chips, state.debt) : '';
    const payload = { id, senderId: state.playerId, name: state.name, nameColor: state.equippedColor || '', wealth, title, text, type, channel, ts: Date.now() };
    if (type === 'chat') {
      myBubble = { text: text.length > 18 ? text.slice(0, 17) + '…' : text, until: Date.now() + 4200 };
    }
    addChat({ ...payload, isMe: type === 'chat' });
    const fb = getFbBase();
    if (fb) {
      try {
        await fetchWithTimeout(`${fb}/rooms/${encodeURIComponent(getRoom())}/messages/${id}.json`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
      } catch {}
    }
  }

  async function pushTableHistory(gameId, data) {
    const fb = getFbBase();
    if (!fb) return;
    try {
      await fetchWithTimeout(`${fb}/rooms/${encodeURIComponent(getRoom())}/tables/${gameId}.json`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...data, updatedAt: Date.now(), by: state.name }),
      });
    } catch {}
  }

  async function publishDrop(amount) {
    if ((state.debt || 0) > 0) { toast('빚을 먼저 갚아야 칩을 뿌릴 수 있습니다!', 'lose'); return; }
    amount = Math.floor(Number(amount) || 0);
    if (!Number.isFinite(amount) || amount < 100 || amount > 10000000000) {
      toast('뿌릴 금액은 100 ~ 10,000,000,000 칩 사이로 입력하세요.', 'lose');
      return;
    }
    if (state.chips < amount) { toast('뿌릴 칩이 부족합니다!', 'lose'); return; }
    state.chips -= amount;
    state.giftedTotal = (state.giftedTotal || 0) + amount;
    saveState();
    updateHeader();
    const dropId = `m_${Date.now()}_d_${Math.random().toString(36).slice(2, 5)}`;
    const payload = {
      id: dropId, dropId, senderId: state.playerId, name: state.name,
      type: 'drop', amount, text: `🧧 ${state.name}님이 ${fmt(amount)} 칩을 뿌렸습니다!`, ts: Date.now(),
    };
    addChat({ ...payload, isMe: true });
    sfxChip();
    const fb = getFbBase();
    if (fb) {
      try {
        await fetchWithTimeout(`${fb}/rooms/${encodeURIComponent(getRoom())}/messages/${dropId}.json`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
      } catch {}
    }
  }

  const REMOTE_GIFT_DAILY_LIMIT = 10000000; // 원격 후원 하루 1,000만 칩 한도 (서울역은 무제한!)
  function getRemoteGiftTodayKey() {
    const k = getKstNow();
    return `${k.getFullYear()}-${String(k.getMonth() + 1).padStart(2, '0')}-${String(k.getDate()).padStart(2, '0')}`;
  }
  function getTodayRemoteGiftUsed() {
    const today = getRemoteGiftTodayKey();
    const rec = state.dailyRemoteGift;
    if (!rec || rec.date !== today) return 0;
    return Math.max(0, Math.floor(Number(rec.used) || 0));
  }
  function addTodayRemoteGiftUsed(amt) {
    const today = getRemoteGiftTodayKey();
    const cur = getTodayRemoteGiftUsed();
    state.dailyRemoteGift = { date: today, used: cur + Math.floor(Number(amt) || 0) };
  }

  let pendingGiftTarget = null;
  function openGiftModal(target, viaStation = false) {
    if ((state.debt || 0) > 0) { toast('빚을 먼저 갚아야 후원할 수 있습니다!', 'lose'); return; }
    pendingGiftTarget = { ...target, _seoulStation: !!viaStation };
    if (viaStation) {
      $('giftTargetName').textContent = `🚉 [서울역] ${target.name} (한도 무제한)`;
    } else {
      const rem = Math.max(0, REMOTE_GIFT_DAILY_LIMIT - getTodayRemoteGiftUsed());
      $('giftTargetName').textContent = `${target.name} (오늘 원격 잔여 ${fmtShortKo(rem)})`;
    }
    const inp = $('giftAmtInput');
    if (inp) inp.value = '1000';
    updateAmtKoPreview('giftAmtInput', 'giftAmtPreview');
    $('giftModal').classList.remove('hidden');
  }

  function triggerSponsorEffect(fromName, toName, amount) {
    const amt = Math.floor(Number(amount) || 0);
    if (amt >= 100000) {
      showBigWin('👑 MEGA SPONSOR!', `${fromName}님이 ${toName}님에게 ${fmt(amt)} 칩 대량 후원!!`);
      launchCoinShower(95);
      setTimeout(() => launchCoinShower(55), 650);
    } else if (amt >= 50000) {
      sfxChip();
      toast(`💸 ${fromName}님이 ${toName}님에게 ${fmt(amt)} 칩 후원!`, 'win');
    }
  }

  async function giftChipsTo(target, amount = 1000) {
    const GIFT_AMT = Math.floor(Number(amount));
    if ((state.debt || 0) > 0) { toast('빚을 먼저 갚아야 후원할 수 있습니다!', 'lose'); return; }
    if (!Number.isFinite(GIFT_AMT) || GIFT_AMT < 100 || GIFT_AMT > 10000000000) {
      toast('후원 금액은 100 ~ 10,000,000,000 칩 사이로 입력하세요.', 'lose');
      return;
    }
    if (state.chips < GIFT_AMT) { toast(`후원하려면 최소 ${fmt(GIFT_AMT)} 칩이 필요해요!`, 'lose'); return; }
    if (!target._seoulStation) {
      const used = getTodayRemoteGiftUsed();
      const rem = Math.max(0, REMOTE_GIFT_DAILY_LIMIT - used);
      if (GIFT_AMT > rem) {
        toast(`원격 후원은 하루 ${fmt(REMOTE_GIFT_DAILY_LIMIT)} 칩까지! (남은 한도: ${fmt(rem)}) 더 주려면 🚉 서울역에서 직접 만나 주세요!`, 'lose');
        return;
      }
    }

    const fb = getFbBase();
    if (fb) {
      const gid = `g_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`;
      try {
        const res = await fetchWithTimeout(`${fb}/rooms/${encodeURIComponent(getRoom())}/gifts/${encodeURIComponent(target.id)}/${gid}.json`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: gid, from: state.name, amount: GIFT_AMT, seoulStation: !!target._seoulStation, ts: Date.now() }),
        });
        if (!res.ok) {
          toast('후원 전송에 실패했습니다. (DB 오류)', 'lose');
          return;
        }
      } catch {
        toast('네트워크 오류로 후원이 취소되었습니다.', 'lose');
        return;
      }
      state.chips -= GIFT_AMT;
      state.giftedTotal = (state.giftedTotal || 0) + GIFT_AMT;
      if (target._seoulStation) {
        myBubble = { text: pickRandLine(SEOUL_GIVE_LINES), until: Date.now() + 5500 };
        sfxSeoulCoinDrop();
      } else {
        addTodayRemoteGiftUsed(GIFT_AMT);
      }
      saveState();
      updateHeader();
      if (GIFT_AMT >= 50000) {
        lastSeenGiftAlertId = gid;
        triggerSponsorEffect(state.name, target.name, GIFT_AMT);
        fetchWithTimeout(`${fb}/rooms/${encodeURIComponent(getRoom())}/tables/bigGiftAlert.json`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: gid, from: state.name, to: target.name, amount: GIFT_AMT, ts: Date.now() }),
        }).catch(() => {});
        publishChat(
          target._seoulStation
            ? `🚉 [서울역 대형 후원] ${state.name}님이 ${target.name}님 종이박스에 ${fmt(GIFT_AMT)} 칩을 쾌척했습니다!!`
            : GIFT_AMT >= 100000
              ? `🚨 [대형 후원] ${state.name}님이 ${target.name}님에게 ${fmt(GIFT_AMT)} 칩을 후원하였습니다!!`
              : `✨ [고액 후원] ${state.name}님이 ${target.name}님에게 ${fmt(GIFT_AMT)} 칩을 후원하였습니다!`,
          'win'
        );
      } else {
        sfxChip();
        publishChat(
          target._seoulStation
            ? `🚉 [서울역] ${state.name}님이 ${target.name}님 종이박스에 ${fmt(GIFT_AMT)} 칩을 넣어주었습니다!`
            : `💸 ${state.name}님이 ${target.name}님에게 ${fmt(GIFT_AMT)} 칩을 후원했습니다!`,
          'win'
        );
      }
      toast(`💸 ${target.name}님에게 ${fmt(GIFT_AMT)} 칩 후원 완료!`, 'win');
    } else {
      state.chips -= GIFT_AMT;
      state.giftedTotal = (state.giftedTotal || 0) + GIFT_AMT;
      if (target._seoulStation) {
        myBubble = { text: pickRandLine(SEOUL_GIVE_LINES), until: Date.now() + 5500 };
        sfxSeoulCoinDrop();
      } else {
        addTodayRemoteGiftUsed(GIFT_AMT);
      }
      saveState();
      updateHeader();
      if (GIFT_AMT >= 50000) {
        triggerSponsorEffect(state.name, target.name, GIFT_AMT);
      } else {
        sfxChip();
      }
      toast(`💸 ${target.name}님에게 ${fmt(GIFT_AMT)} 칩 후원!`, 'win');
      publishChat(
        GIFT_AMT >= 100000
          ? `🚨 [대형 후원] ${state.name}님이 ${target.name}님에게 ${fmt(GIFT_AMT)} 칩을 후원하였습니다!!`
          : GIFT_AMT >= 50000
            ? `✨ [고액 후원] ${state.name}님이 ${target.name}님에게 ${fmt(GIFT_AMT)} 칩을 후원하였습니다!`
            : `💸 ${state.name}님이 ${target.name}님에게 ${fmt(GIFT_AMT)} 칩을 후원했습니다!`,
        'win'
      );
      const bot = remotePlayers.get(target.id);
      if (bot) {
        bot.chips = (bot.chips || 0) + GIFT_AMT;
        renderRank();
        setTimeout(() => {
          addChat({ name: bot.name, title: getPlayerTitle(bot), text: `오 ${state.name}님 ${fmt(GIFT_AMT)} 칩 감사합니다!! 복받으세요🙏`, type: 'chat' });
        }, 700);
      }
    }
  }

  function triggerMegaphoneEffect(alert) {
    if (!alert) return;
    const fromName = String(alert.from || 'VIP').slice(0, 16);
    const msgText = String(alert.text || '').slice(0, 50);
    if (!msgText) return;
    if (alert.tier === 'emperor') {
      showBigWin(`👑 ${fromName}님 전체 공지`, msgText);
      launchCoinShower(120);
      setTimeout(() => launchCoinShower(60), 700);
    } else {
      sfxWin();
      toast(`📢 [확성기] ${fromName}: ${msgText}`, 'win');
    }
  }

  let remoteClaimedDrops = {};
  let lastSeenGiftAlertId = '';
  let lastSeenMegaAlertId = '';
  let lastSeenAutoDropId = '';
  let autoDropInitDone = false;
  let autoDropBusy = false;

  const AUTO_DROP_TABLE = [
    { amt: 1000000,        w: 120 }, // 100만 (12%)
    { amt: 5000000,        w: 100 }, // 500만 (10%)
    { amt: 10000000,       w: 120 }, // 1,000만 (12%)
    { amt: 50000000,       w: 120 }, // 5,000만 (12%)
    { amt: 100000000,      w: 120 }, // 1억 (12%)
    { amt: 500000000,      w: 100 }, // 5억 (10%)
    { amt: 1000000000,     w: 90 },  // 10억 (9%)
    { amt: 5000000000,     w: 70 },  // 50억 (7%)
    { amt: 10000000000,    w: 60 },  // 100억 (6%)
    { amt: 50000000000,    w: 45 },  // 500억 (4.5%)
    { amt: 100000000000,   w: 30 },  // 1,000억 (3%)
    { amt: 500000000000,   w: 15 },  // 5,000억 (1.5%)
    { amt: 1000000000000,  w: 7 },   // 1조 (0.7%)
    { amt: 3000000000000,  w: 3 },   // 3조 (0.3% 전설!)
  ];

  function pickAutoDropAmount() {
    const total = AUTO_DROP_TABLE.reduce((s, x) => s + x.w, 0);
    let r = Math.random() * total;
    for (const item of AUTO_DROP_TABLE) {
      r -= item.w;
      if (r <= 0) return item.amt;
    }
    return 10000000;
  }

  function getKstDateParts(ts = Date.now()) {
    const d = new Date(ts + 9 * 60 * 60 * 1000);
    return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate() };
  }

  const NY_NOTICE_KEY = 'royal_ny_notice_dismissed_2027';
  function maybeShowNewYearNotice() {
    const modal = $('nyNoticeModal');
    if (!modal) return;
    try { if (localStorage.getItem(NY_NOTICE_KEY) === '1') return; } catch {}
    const kst = getKstDateParts(Date.now());
    const active = (kst.m === 12) || (kst.m === 1 && kst.d === 1);
    if (!active) return;
    modal.classList.remove('hidden');
  }

  function renderNewYearBanner() {
    const bar = $('newYearBanner');
    if (!bar) return;
    const kst = getKstDateParts(Date.now());
    const eligible = state.loggedIn && kst.m === 1 && kst.d === 1 && (Number(state.newYearClaimedYear) || 0) < kst.y;
    bar.classList.toggle('hidden', !eligible);
  }

  function claimNewYearGift() {
    const kst = getKstDateParts(Date.now());
    if (!state.loggedIn) { toast('로그인 후 세뱃돈을 받을 수 있습니다!', 'lose'); return; }
    if (kst.m !== 1 || kst.d !== 1) { toast('새해 세뱃돈은 1월 1일(KST)에만 받을 수 있습니다!', 'lose'); return; }
    if ((Number(state.newYearClaimedYear) || 0) >= kst.y) { toast('올해 세뱃돈을 이미 받으셨습니다!', 'lose'); return; }
    const amount = pickAutoDropAmount();
    state.newYearClaimedYear = kst.y;
    state.chips = (state.chips || 0) + amount;
    saveState();
    pushAccountToCloud(true);
    updateHeader();
    showGlobalJackpot(`${state.name}님 새해 세뱃돈`, amount, true);
    publishChat(`🎊 [1월 1일 세뱃돈] ${state.name}님이 랜덤 세뱃돈 +${fmtShortKo(amount)} 칩을 받았습니다!`, 'win');
  }
  let syncTickCount = 0;
  async function syncFirebase() {
    if (document.hidden) return;
    const fb = getFbBase();
    if (!fb || isSyncing) return;
    isSyncing = true;
    syncTickCount += 1;
    const fetchSlow = syncTickCount === 1 || syncTickCount % 3 === 0;
    const room = encodeURIComponent(getRoom());
    const now = Date.now();
    try {
      if (state.loggedIn) {
        await fetchWithTimeout(`${fb}/rooms/${room}/players/${state.playerId}.json`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: state.playerId, name: state.name, avatar: state.avatar,
            chips: state.chips,
            bankBalance: state.bankBalance || 0,
            totalWagered: state.totalWagered,
            winStreak: state.winStreak || 0, hasJackpot: !!state.hasJackpot,
            hasUnderdog: !!state.hasUnderdog, giftedTotal: state.giftedTotal || 0,
            bankruptCount: state.bankruptCount || 0,
            debt: state.debt || 0,
            equippedAura: state.equippedAura || '',
            equippedColor: state.equippedColor || '',
            ownedFlex: state.ownedFlex || [],
            charLook: (state.charLook && state.charUseLook !== false) ? state.charLook : null,
            currentGame: inLobby ? 'lobby' : activeGameTab,
            x: myPos.x, y: myPos.y,
            bubble: myBubble && myBubble.until > now ? myBubble.text : null,
            bubbleUntil: myBubble ? myBubble.until : 0,
            updatedAt: now,
          }),
        });
      }
      const [pRes, mRes, gRes, tRes, hNameRes, myTsRes] = await Promise.all([
        fetchWithTimeout(`${fb}/rooms/${room}/players.json`),
        chatStreamActive
          ? Promise.resolve({ ok: false })
          : fetchWithTimeout(`${fb}/rooms/${room}/messages.json?orderBy=%22%24key%22&limitToLast=50`),
        fetchWithTimeout(`${fb}/rooms/${room}/gifts/${state.playerId}.json`),
        fetchSlow ? fetchWithTimeout(`${fb}/rooms/${room}/tables.json`) : Promise.resolve({ ok: false }),
        fetchSlow ? fetchWithTimeout(`${fb}/rooms/${room}/horseNames.json`) : Promise.resolve({ ok: false }),
        (fetchSlow && state.loggedIn && state.accountKey && !hasActiveRoundOrBet())
          ? fetchWithTimeout(`${fb}/accounts/${encodeURIComponent(state.accountKey)}/updatedAt.json`)
          : Promise.resolve({ ok: false }),
      ]);
      if (myTsRes.ok) {
        try {
          const remoteTs = Number(await myTsRes.json()) || 0;
          if (remoteTs > (state.lastSyncedAt || 0)) {
            await pullAccountFromCloudIfNewer();
          }
        } catch {}
      }
      if (pRes.ok) {
        const data = (await pRes.json()) || {};
        const seenIds = new Set();
        Object.values(data).forEach((p) => {
          if (!p || p.id === state.playerId) return;
          seenIds.add(p.id);
          const prev = remotePlayers.get(p.id);
          remotePlayers.set(p.id, {
            ...p,
            renderX: prev?.renderX ?? (typeof p.x === 'number' ? p.x : 0.5),
            renderY: prev?.renderY ?? (typeof p.y === 'number' ? p.y : 0.5),
          });
        });
        for (const k of remotePlayers.keys()) {
          if (!seenIds.has(k)) remotePlayers.delete(k);
        }
      }
      if (mRes.ok) {
        const msgs = (await mRes.json()) || {};
        const sortedMsgs = Object.values(msgs)
          .filter(Boolean)
          .sort((a, b) => (a.ts || 0) - (b.ts || 0));
        const realChats = sortedMsgs.filter((m) => m.type === 'chat' || m.type === 'drop').slice(-80);
        const recentAlerts = sortedMsgs.filter((m) => m.type !== 'chat' && m.type !== 'drop').slice(-40);
        [...realChats, ...recentAlerts]
          .sort((a, b) => (a.ts || 0) - (b.ts || 0))
          .forEach((m) => addChat({
            id: m.id, senderId: m.senderId, name: m.name, nameColor: m.nameColor || '', wealth: m.wealth || '', title: m.title || '',
            text: m.text, type: m.type || 'chat', dropId: m.dropId, amount: m.amount,
            channel: m.channel || 'all',
            isMe: m.senderId === state.playerId,
            time: new Date(m.ts || now).toTimeString().slice(0, 5),
          }));
      }
      if (tRes.ok) {
        const tables = await tRes.json();
        if (tables) {
          if (tables.baccarat?.roadmap && Array.isArray(tables.baccarat.roadmap)) {
            state.baccaratRoadmap = tables.baccarat.roadmap;
            renderBacRoadmap();
          }
          if (tables.roulette?.history && Array.isArray(tables.roulette.history)) {
            state.rouletteHistory = tables.roulette.history;
            renderRouletteHistory();
          }
          if (tables.horse?.history && Array.isArray(tables.horse.history)) {
            state.horseHistory = tables.horse.history;
            renderHorseHistory();
          }
          if (tables.sicbo?.history && Array.isArray(tables.sicbo.history)) {
            state.sicboHistory = tables.sicbo.history;
            renderSicboHistory();
          }
          if (tables.claimedDrops && typeof tables.claimedDrops === 'object') {
            const prevKeys = Object.keys(remoteClaimedDrops).length;
            remoteClaimedDrops = tables.claimedDrops;
            if (Object.keys(remoteClaimedDrops).length !== prevKeys) renderChatLog();
          }
          if (tables.seasonHistory && typeof tables.seasonHistory === 'object') {
            seasonHistoryCache = tables.seasonHistory;
          }
          const ga = tables.bigGiftAlert;
          if (ga && ga.id && ga.id !== lastSeenGiftAlertId && Date.now() - (ga.ts || 0) < 60000 && Number(ga.amount) >= 50000) {
            lastSeenGiftAlertId = ga.id;
            triggerSponsorEffect(ga.from || 'VIP', ga.to || '친구', Number(ga.amount));
          }
          const ma = tables.megaphoneAlert;
          if (ma && ma.id && ma.id !== lastSeenMegaAlertId && Date.now() - (ma.ts || 0) < 60000 && ma.text) {
            lastSeenMegaAlertId = ma.id;
            triggerMegaphoneEffect(ma);
          }
          const jp = tables.jackpot;
          if (jp && typeof jp === 'object') {
            const remotePool = Math.max(0, Math.floor(Number(jp.pool) || 0));
            state.jackpotPool = remotePool + Math.max(0, Math.floor(pendingJackpotAdd));
            const jpEl = $('jackpotDisplay');
            if (jpEl) jpEl.textContent = fmt(state.jackpotPool);
            if (jp.lastAlertId && jp.lastAlertId !== lastSeenJackpotAlertId && Number(jp.lastAmount) > 0) {
              const age = Date.now() - (Number(jp.lastWinAt) || 0);
              if (!jackpotInitDone && age > 20000) {
                lastSeenJackpotAlertId = jp.lastAlertId;
              } else if (age < 90000) {
                lastSeenJackpotAlertId = jp.lastAlertId;
                showGlobalJackpot(jp.lastWinner || 'VIP', Math.floor(Number(jp.lastAmount)), false);
              } else {
                lastSeenJackpotAlertId = jp.lastAlertId;
              }
            }
            jackpotInitDone = true;
          }
          renderNewYearBanner();
        }
      }
      if (hNameRes.ok) {
        const hNames = await hNameRes.json();
        if (hNames) applyHorseNames(hNames);
      }
      updateTableOccupancyUI();
      if (gRes.ok) {
        const gifts = await gRes.json();
        if (gifts && typeof gifts === 'object') {
          const entries = Object.entries(gifts).filter(([, g]) => g && Number.isFinite(Number(g.amount)) && Number(g.amount) > 0 && Number(g.amount) <= 10000000000);
          if (entries.length > 0) {
            let received = 0;
            let gotSeoul = false;
            entries.forEach(([, g]) => {
              received += Math.floor(Number(g.amount));
              if (g.seoulStation) gotSeoul = true;
            });
            if (received > 0) {
              state.chips += received;
              if (gotSeoul) {
                myBubble = { text: pickRandLine(SEOUL_RECV_LINES), until: Date.now() + 6000 };
              }
              saveState();
              updateHeader();
              if (gotSeoul) sfxSeoulCoinDrop();
              else sfxWin();
              toast(gotSeoul ? `🚉 [서울역] 동냥 +${fmt(received)} 칩 받았습니다!!` : `💸 친구가 보낸 칩 +${fmt(received)} 도착!`, 'win');
            }
            // 개별 선물 ID 단위로 삭제하여 수신 중 도착한 신규 선물 유실 방지
            await Promise.all(
              entries.map(([gid]) =>
                fetchWithTimeout(`${fb}/rooms/${room}/gifts/${state.playerId}/${encodeURIComponent(gid)}.json`, { method: 'DELETE' }).catch(() => {})
              )
            );
          }
        }
      }
      renderRank();
    } catch {
      // transient network error ignored
    } finally {
      isSyncing = false;
    }
  }

  let chatEventSource = null;
  let chatStreamActive = false;

  function ingestStreamMessages(data) {
    if (!data || typeof data !== 'object') return;
    const now = Date.now();
    // 단일 메시지 객체 vs { msgId: msgObj } 맵 구분
    const items = (data.id && data.text !== undefined) ? [data] : Object.values(data);
    items
      .filter((m) => m && typeof m === 'object' && m.id && m.text !== undefined)
      .sort((a, b) => (a.ts || 0) - (b.ts || 0))
      .forEach((m) => addChat({
        id: m.id, senderId: m.senderId, name: m.name, nameColor: m.nameColor || '', wealth: m.wealth || '', title: m.title || '',
        text: m.text, type: m.type || 'chat', dropId: m.dropId, amount: m.amount,
        channel: m.channel || 'all',
        isMe: m.senderId === state.playerId,
        time: new Date(m.ts || now).toTimeString().slice(0, 5),
      }));
  }

  function stopChatStream() {
    chatStreamActive = false;
    if (chatEventSource) {
      try { chatEventSource.close(); } catch {}
      chatEventSource = null;
    }
  }

  function startChatStream() {
    stopChatStream();
    if (document.hidden || typeof EventSource === 'undefined') return;
    const fb = getFbBase();
    if (!fb) return;
    try {
      const url = `${fb}/rooms/${encodeURIComponent(getRoom())}/messages.json?orderBy=%22%24key%22&limitToLast=30`;
      const es = new EventSource(url);
      chatEventSource = es;
      const onEvt = (e) => {
        if (!e || !e.data || e.data === 'null') return;
        try {
          const payload = JSON.parse(e.data);
          chatStreamActive = true;
          if (payload && payload.data) ingestStreamMessages(payload.data);
        } catch {}
      };
      es.addEventListener('put', onEvt);
      es.addEventListener('patch', onEvt);
      es.onerror = () => {
        chatStreamActive = false;
      };
    } catch {
      chatStreamActive = false;
    }
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopChatStream();
    else if (getFbBase()) { startChatStream(); syncFirebase(); }
  });

  function startSync() {
    if (syncTimer) clearInterval(syncTimer);
    stopChatStream();
    const fb = getFbBase();
    const badge = $('modeBadge');
    const cLabel = $('chatModeLabel');
    if (fb) {
      badge.textContent = `실시간 #${getRoom()}`;
      badge.classList.add('live');
      cLabel.textContent = '● 실시간 VIP';
      cLabel.classList.add('live');
      startChatStream();
      syncFirebase();
      syncTimer = setInterval(syncFirebase, 10000);
    } else {
      badge.textContent = '오프라인 모드';
      badge.classList.remove('live');
      cLabel.textContent = '로컬 채팅';
      cLabel.classList.remove('live');
      remotePlayers.clear();
    }
    renderRank();
  }

  let rankSeasonView = 'cur'; // 'cur' | 's1'
  let rankWealthView = 'total'; // 'total' | 'wallet'
  let seasonHistoryCache = null;

  async function loadSeasonHistoryIfNeeded() {
    if (seasonHistoryCache?.s1) return seasonHistoryCache;
    const fb = getFbBase();
    if (!fb) return null;
    try {
      const res = await fetchWithTimeout(`${fb}/rooms/${encodeURIComponent(getRoom())}/tables/seasonHistory.json`);
      if (res.ok) {
        const data = await res.json();
        if (data) seasonHistoryCache = data;
      }
    } catch {}
    return seasonHistoryCache;
  }

  function renderRank() {
    const el = $('rankList');
    const now = Date.now();
    const list = [{
      id: state.playerId, name: state.name, avatar: state.avatar,
      chips: state.chips,
      bankBalance: state.bankBalance || 0,
      totalWagered: state.totalWagered,
      winStreak: state.winStreak || 0, hasJackpot: !!state.hasJackpot,
      hasUnderdog: !!state.hasUnderdog, giftedTotal: state.giftedTotal || 0,
      bankruptCount: state.bankruptCount || 0,
      debt: state.debt || 0,
      equippedAura: state.equippedAura || '',
      equippedColor: state.equippedColor || '',
      ownedFlex: state.ownedFlex || [],
      charLook: (state.charLook && state.charUseLook !== false) ? state.charLook : null,
      currentGame: inLobby ? 'lobby' : activeGameTab, isMe: true,
    }];
    for (const p of remotePlayers.values()) {
      if (getFbBase() && now - (p.updatedAt || 0) > 25000) continue;
      list.push({ ...p, isMe: false });
    }
    list.sort((a, b) => ((b.chips || 0) + (b.bankBalance || 0)) - ((a.chips || 0) + (a.bankBalance || 0)));
    $('playerCount').textContent = list.length;

    // 상단 ROYAL CLUB 옆 실시간 1위 OWNER 배지 갱신 (총자산 기준)
    const top1Badge = $('top1OwnerBadge');
    if (top1Badge) {
      const top = list[0];
      if (top && top.name) {
        const topTot = (top.chips || 0) + (top.bankBalance || 0);
        top1Badge.textContent = `👑 OWNER ${top.name}`;
        top1Badge.title = `현재 실시간 1위: ${top.name} (총자산 ${fmt(topTot)} 칩)`;
        top1Badge.classList.toggle('is-me', !!top.isMe);
        top1Badge.classList.remove('hidden');
      } else {
        top1Badge.classList.add('hidden');
      }
    }

    const wealthBar = $('rankWealthBar');
    if (wealthBar) wealthBar.classList.toggle('hidden', rankSeasonView === 's1');

    if (rankSeasonView === 's1') {
      const s1 = seasonHistoryCache?.s1;
      const entries = Array.isArray(s1?.entries) ? s1.entries : [];
      el.innerHTML = '';
      if (!entries.length) {
        el.innerHTML = '<div style="padding:18px;text-align:center;font-size:12px;color:var(--text-dim);">시즌 1 기록을 불러오는 중...</div>';
        return;
      }
      entries.forEach((p, idx) => {
        const medal = idx === 0 ? '👑' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : String(idx + 1);
        const row = document.createElement('div');
        row.className = 'rank-row' + (p.name === state.name ? ' me' : '');
        row.innerHTML = `
          <div class="rank-num">${medal}</div>
          <div class="rank-av">${escapeHtml(p.avatar || '🎩')}</div>
          <div class="rank-info">
            <div class="rank-name">${escapeHtml(p.name || 'VIP')}</div>
            <div class="rank-tier">총 베팅 ${fmt(p.totalWagered || 0)}</div>
          </div>
          <div class="rank-pts">${fmt(p.chips || 0)}</div>
        `;
        el.appendChild(row);
      });
      return;
    }
    const isWalletOnly = rankWealthView === 'wallet';
    const sortedList = [...list].sort((a, b) => {
      const av = isWalletOnly ? (a.chips || 0) : ((a.chips || 0) + (a.bankBalance || 0));
      const bv = isWalletOnly ? (b.chips || 0) : ((b.chips || 0) + (b.bankBalance || 0));
      return bv - av;
    });
    el.innerHTML = '';
    sortedList.forEach((p, idx) => {
      const tBadge = getPlayerTitle(p);
      const pWallet = p.chips || 0;
      const pBank = p.bankBalance || 0;
      const pTotal = pWallet + pBank;
      const pShown = isWalletOnly ? pWallet : pTotal;
      const wTitle = getWealthTitle(pTotal, p.debt);
      const flexIcons = getFlexIconsHtml(p.ownedFlex);
      const nameColor = getNameColorHex(p.equippedColor);
      const loc = p.currentGame && p.currentGame !== 'lobby' ? `${GAME_LABELS[p.currentGame] || p.currentGame} 중` : '로비';
      const ptsTitle = pBank > 0 ? ` title="지갑 ${fmt(pWallet)} + 통장 ${fmt(pBank)}"` : '';
      const row = document.createElement('div');
      row.className = 'rank-row' + (p.isMe ? ' me' : '');
      row.innerHTML = `
        <div class="rank-num">${idx + 1}</div>
        <div class="rank-av">${p.charLook ? `<span class="char-av-svg">${renderCharacterSvg(p.charLook)}</span>` : escapeHtml(p.avatar || '🎩')}</div>
        <div class="rank-info">
          <div class="rank-name" ${nameColor ? `style="color:${nameColor}"` : ''}><span style="color:var(--gold);font-size:11px;margin-right:3px;">${escapeHtml(wTitle)}</span>${escapeHtml(p.name)}${p.isMe ? ' (나)' : ''}${flexIcons ? `<span class="flex-icons">${flexIcons}</span>` : ''}${tBadge ? `<span class="title-tag">${escapeHtml(tBadge)}</span>` : ''}</div>
          <div class="rank-tier">${escapeHtml(getVipTier(p.totalWagered || 0))}<span class="rank-loc">${escapeHtml(loc)}</span></div>
        </div>
        <div class="rank-pts"${ptsTitle}>${fmt(pShown)}</div>
      `;
      if (!p.isMe) {
        const gBtn = document.createElement('button');
        gBtn.type = 'button';
        gBtn.className = 'gift-btn';
        gBtn.textContent = '💸 후원';
        gBtn.title = `${p.name}님에게 칩 후원`;
        gBtn.addEventListener('click', () => openGiftModal(p));
        row.appendChild(gBtn);
      }
      el.appendChild(row);
    });
  }

  // =========================================================
  // 1. 바카라 (Baccarat) — 정통 3번째 카드 룰 + 출목표
  // =========================================================
  function bacCardVal(card) {
    if (card.rank === 'A') return 1;
    if (['10', 'J', 'Q', 'K'].includes(card.rank)) return 0;
    return Number(card.rank);
  }
  function bacScore(cards) {
    return cards.reduce((s, c) => s + bacCardVal(c), 0) % 10;
  }

  function renderBacBets() {
    $('bacBetPlayer').textContent = fmt(bacBets.player);
    $('bacBetTie').textContent = fmt(bacBets.tie);
    $('bacBetBanker').textContent = fmt(bacBets.banker);
    const total = bacBets.player + bacBets.banker + bacBets.tie;
    $('bacDealBtn').disabled = bacDealing || total === 0;
    $('bacClearBtn').disabled = bacDealing || total === 0;
    $('bacRebetBtn').disabled = bacDealing || !bacLastBets;
    updateHeader();
  }

  function renderBacRoadmap() {
    const rm = $('bacRoadmap');
    rm.innerHTML = '';
    state.baccaratRoadmap.slice(-28).forEach((r) => {
      const b = document.createElement('span');
      b.className = `bead ${r}`;
      b.textContent = r;
      rm.appendChild(b);
    });
  }

  function placeBacBet(side) {
    if (bacDealing) return;
    const amt = getChipAmountToPlace();
    if (amt <= 0) { toast('칩이 부족합니다!', 'lose'); return; }
    state.chips -= amt;
    bacBets[side] += amt;
    sfxChip();
    saveState();
    renderBacBets();
  }

  function clearBacBets() {
    if (bacDealing) return;
    const refund = bacBets.player + bacBets.banker + bacBets.tie;
    state.chips += refund;
    bacBets = { player: 0, banker: 0, tie: 0 };
    saveState();
    renderBacBets();
  }

  function rebetBac() {
    if (bacDealing || !bacLastBets) return;
    clearBacBets();
    const need = bacLastBets.player + bacLastBets.banker + bacLastBets.tie;
    if (state.chips < need) { toast('재베팅할 칩이 부족합니다!', 'lose'); return; }
    state.chips -= need;
    bacBets = { ...bacLastBets };
    sfxChip();
    saveState();
    renderBacBets();
  }

  async function dealBaccarat() {
    const totalBet = bacBets.player + bacBets.banker + bacBets.tie;
    if (bacDealing || totalBet === 0) return;

    bacDealing = true;
    bacLastBets = { ...bacBets };
    addWager(totalBet);
    renderBacBets();

    document.querySelectorAll('.bac-zone').forEach((z) => z.classList.remove('winner-flash'));
    $('bacPlayerCards').innerHTML = '';
    $('bacBankerCards').innerHTML = '';
    $('bacPlayerScore').textContent = '-';
    $('bacBankerScore').textContent = '-';
    const resEl = $('bacResult');
    resEl.className = 'result-strip';
    resEl.textContent = '카드 딜링 중...';

    const deck = createDeck(6);
    const pHand = [];
    const bHand = [];

    const drawTo = async (hand, containerId, scoreId) => {
      const c = deck.pop();
      hand.push(c);
      $(containerId).appendChild(makeCardEl(c));
      $(scoreId).textContent = bacScore(hand);
      sfxCard();
      await sleep(320);
      return c;
    };

    await drawTo(pHand, 'bacPlayerCards', 'bacPlayerScore');
    await drawTo(bHand, 'bacBankerCards', 'bacBankerScore');
    await drawTo(pHand, 'bacPlayerCards', 'bacPlayerScore');
    await drawTo(bHand, 'bacBankerCards', 'bacBankerScore');

    let pScore = bacScore(pHand);
    let bScore = bacScore(bHand);

    // 내추럴(8 또는 9) 아니면 정통 3번째 카드 룰 적용
    if (pScore < 8 && bScore < 8) {
      let pThirdVal = null;
      if (pScore <= 5) {
        const c3 = await drawTo(pHand, 'bacPlayerCards', 'bacPlayerScore');
        pThirdVal = bacCardVal(c3);
        pScore = bacScore(pHand);
      }
      let bankerDraw = false;
      if (pThirdVal === null) {
        bankerDraw = bScore <= 5;
      } else {
        if (bScore <= 2) bankerDraw = true;
        else if (bScore === 3 && pThirdVal !== 8) bankerDraw = true;
        else if (bScore === 4 && pThirdVal >= 2 && pThirdVal <= 7) bankerDraw = true;
        else if (bScore === 5 && pThirdVal >= 4 && pThirdVal <= 7) bankerDraw = true;
        else if (bScore === 6 && (pThirdVal === 6 || pThirdVal === 7)) bankerDraw = true;
      }
      if (bankerDraw) {
        await drawTo(bHand, 'bacBankerCards', 'bacBankerScore');
        bScore = bacScore(bHand);
      }
    }

    let winner = 'tie';
    let winLabel = 'T';
    if (pScore > bScore) { winner = 'player'; winLabel = 'P'; }
    else if (bScore > pScore) { winner = 'banker'; winLabel = 'B'; }

    state.baccaratRoadmap.push(winLabel);
    if (state.baccaratRoadmap.length > 42) state.baccaratRoadmap.shift();
    renderBacRoadmap();
    pushTableHistory('baccarat', { roadmap: state.baccaratRoadmap });

    const zoneEl = document.querySelector(`.bac-zone[data-bet="${winner}"]`);
    if (zoneEl) zoneEl.classList.add('winner-flash');

    let payout = 0;
    if (winner === 'player') {
      payout += Math.floor(bacBets.player * 2);
    } else if (winner === 'banker') {
      payout += Math.floor(bacBets.banker * 1.95);
    } else {
      payout += Math.floor(bacBets.tie * 9);
      payout += bacBets.player + bacBets.banker; // 타이는 플/뱅 원금 반환
    }

    const net = payout - totalBet;
    state.chips += payout;

    const wText = winner === 'player' ? 'PLAYER 승!' : winner === 'banker' ? 'BANKER 승!' : 'TIE (무승부)!';
    if (net > 0) {
      state.winStreak += 1;
      resEl.className = 'result-strip win';
      resEl.textContent = `${wText} (P ${pScore} : B ${bScore}) · +${fmt(net)} 순수익!`;
      if (winner === 'tie' || net >= 5000) {
        if (winner === 'tie') state.hasUnderdog = true;
        showBigWin(winner === 'tie' ? 'TIE 9X!' : 'BIG WIN', `+${fmt(payout)} 칩`);
        publishChat(`🂡 ${state.name}님이 바카라 ${wText} 적중! (+${fmt(net)} 칩)`, 'win');
      } else {
        sfxWin();
        toast(`+${fmt(net)} 칩 승리!`, 'win');
      }
    } else if (net === 0) {
      resEl.className = 'result-strip';
      resEl.textContent = `${wText} (P ${pScore} : B ${bScore}) · 본전 반환`;
    } else {
      state.winStreak = 0;
      resEl.className = 'result-strip lose';
      resEl.textContent = `${wText} (P ${pScore} : B ${bScore}) · ${fmt(net)} 칩`;
      sfxLose();
      if (totalBet >= 5000) {
        publishChat(`💀 ${state.name}님이 바카라 ${fmt(totalBet)} 칩 꺾임ㅋㅋ`, 'lose');
      }
    }

    bacBets = { player: 0, banker: 0, tie: 0 };
    bacDealing = false;
    saveState();
    renderBacBets();
  }

  // =========================================================
  // 2. 블랙잭 (Blackjack)
  // =========================================================
  function bjScore(hand) {
    let sum = 0;
    let aces = 0;
    hand.forEach((c) => {
      if (c.rank === 'A') { sum += 11; aces += 1; }
      else if (['J', 'Q', 'K'].includes(c.rank)) sum += 10;
      else sum += Number(c.rank);
    });
    while (sum > 21 && aces > 0) { sum -= 10; aces -= 1; }
    return sum;
  }

  function renderBjHands(hideDealerHole = false) {
    const pEl = $('bjPlayerCards');
    const dEl = $('bjDealerCards');
    pEl.innerHTML = '';
    dEl.innerHTML = '';
    bjPlayer.forEach((c) => pEl.appendChild(makeCardEl(c)));
    bjDealer.forEach((c, idx) => dEl.appendChild(makeCardEl(c, hideDealerHole && idx === 1)));
    $('bjPlayerScore').textContent = bjPlayer.length ? bjScore(bjPlayer) : '-';
    $('bjDealerScore').textContent = bjDealer.length ? (hideDealerHole ? bjScore([bjDealer[0]]) : bjScore(bjDealer)) : '-';
  }

  function updateBjControls() {
    $('bjBetDisplay').textContent = fmt(bjBet);
    const betting = bjPhase === 'betting';
    const playing = bjPhase === 'playing';
    $('bjClearBtn').classList.toggle('hidden', !betting);
    $('bjDealBtn').classList.toggle('hidden', !betting);
    $('bjClearBtn').disabled = bjBet === 0;
    $('bjDealBtn').disabled = bjBet === 0;

    $('bjHitBtn').classList.toggle('hidden', !playing);
    $('bjStandBtn').classList.toggle('hidden', !playing);
    $('bjDoubleBtn').classList.toggle('hidden', !playing);
    $('bjDoubleBtn').disabled = bjPlayer.length !== 2 || state.chips < bjBet;
    updateHeader();
  }

  function placeBjBet() {
    if (bjPhase !== 'betting') return;
    const amt = getChipAmountToPlace();
    if (amt <= 0) { toast('칩이 부족합니다!', 'lose'); return; }
    state.chips -= amt;
    bjBet += amt;
    sfxChip();
    saveState();
    updateBjControls();
  }

  function clearBjBet() {
    if (bjPhase !== 'betting') return;
    state.chips += bjBet;
    bjBet = 0;
    saveState();
    updateBjControls();
  }

  async function dealBlackjack() {
    if (bjPhase !== 'betting' || bjBet === 0) return;
    addWager(bjBet);
    bjDeck = createDeck(2);
    bjPlayer = [bjDeck.pop(), bjDeck.pop()];
    bjDealer = [bjDeck.pop(), bjDeck.pop()];
    bjPhase = 'playing';

    const st = $('bjStatus');
    st.className = 'result-strip';
    st.textContent = 'HIT / STAND / DOUBLE을 선택하세요';
    sfxCard();
    renderBjHands(true);
    updateBjControls();

    const pSum = bjScore(bjPlayer);
    const dSum = bjScore(bjDealer);
    if (pSum === 21) {
      await sleep(350);
      renderBjHands(false);
      if (dSum === 21) {
        finishBj('push', '양쪽 블랙잭! 무승부 (원금 반환)', bjBet);
      } else {
        const pay = Math.floor(bjBet * 2.5);
        showBigWin('BLACKJACK!', `+${fmt(pay)} 칩`);
        publishChat(`🂱 ${state.name}님 내추럴 블랙잭 달성! (+${fmt(pay - bjBet)} 칩)`, 'win');
        finishBj('win', `BLACKJACK! +${fmt(pay - bjBet)} 칩 승리!`, pay);
      }
    }
  }

  async function bjHit() {
    if (bjPhase !== 'playing') return;
    bjPlayer.push(bjDeck.pop());
    sfxCard();
    renderBjHands(true);
    updateBjControls();
    if (bjScore(bjPlayer) > 21) {
      await sleep(250);
      renderBjHands(false);
      finishBj('lose', `BUST! (${bjScore(bjPlayer)}) · -${fmt(bjBet)} 칩`, 0);
    }
  }

  async function bjDouble() {
    if (bjPhase !== 'playing' || bjPlayer.length !== 2 || state.chips < bjBet) return;
    state.chips -= bjBet;
    addWager(bjBet);
    bjBet *= 2;
    sfxChip();
    bjPlayer.push(bjDeck.pop());
    sfxCard();
    renderBjHands(true);
    updateBjControls();
    if (bjScore(bjPlayer) > 21) {
      await sleep(250);
      renderBjHands(false);
      finishBj('lose', `DOUBLE BUST! (${bjScore(bjPlayer)}) · -${fmt(bjBet)} 칩`, 0);
    } else {
      await bjStand();
    }
  }

  async function bjStand() {
    if (bjPhase !== 'playing') return;
    bjPhase = 'dealer';
    updateBjControls();
    renderBjHands(false);
    sfxCard();
    await sleep(420);
    while (bjScore(bjDealer) < 17) {
      bjDealer.push(bjDeck.pop());
      sfxCard();
      renderBjHands(false);
      await sleep(420);
    }

    const pSum = bjScore(bjPlayer);
    const dSum = bjScore(bjDealer);
    if (dSum > 21 || pSum > dSum) {
      const pay = bjBet * 2;
      if (bjBet >= 5000) {
        showBigWin('BIG WIN', `+${fmt(pay)} 칩`);
        publishChat(`🂱 ${state.name}님 블랙잭 승리! (+${fmt(bjBet)} 칩)`, 'win');
      } else {
        sfxWin();
      }
      finishBj('win', `${dSum > 21 ? '딜러 BUST!' : `${pSum} vs ${dSum} 승리!`} +${fmt(bjBet)} 칩`, pay);
    } else if (pSum === dSum) {
      finishBj('push', `PUSH (${pSum} vs ${dSum}) · 원금 반환`, bjBet);
    } else {
      sfxLose();
      finishBj('lose', `${pSum} vs ${dSum} 패배 · -${fmt(bjBet)} 칩`, 0);
    }
  }

  function finishBj(outcome, msg, payout) {
    state.chips += payout;
    if (outcome === 'win') state.winStreak = (state.winStreak || 0) + 1;
    else if (outcome === 'lose') state.winStreak = 0;
    const st = $('bjStatus');
    st.className = 'result-strip' + (outcome === 'win' ? ' win' : outcome === 'lose' ? ' lose' : '');
    st.textContent = msg;
    if (outcome === 'win') toast(msg, 'win');
    else if (outcome === 'lose') toast(msg, 'lose');
    bjBet = 0;
    bjPhase = 'betting';
    saveState();
    updateBjControls();
  }

  // =========================================================
  // 3. 유러피안 룰렛 (Roulette) — 캔버스 회전 + 정확한 각도 매칭
  // =========================================================
  const rCanvas = $('rouletteCanvas');
  const rCtx = rCanvas.getContext('2d');

  function resizeRoulette() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    rCanvas.width = 220 * dpr;
    rCanvas.height = 220 * dpr;
    rCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawRouletteWheel(wheelAngle);
  }

  function drawRouletteWheel(angle) {
    const cx = 110;
    const cy = 110;
    const R = 102;
    const slice = (Math.PI * 2) / WHEEL_ORDER.length;

    rCtx.clearRect(0, 0, 220, 220);

    // 외곽 금테
    rCtx.save();
    rCtx.fillStyle = '#3b2c0c';
    rCtx.beginPath(); rCtx.arc(cx, cy, R + 5, 0, Math.PI * 2); rCtx.fill();
    rCtx.strokeStyle = '#f7d96c';
    rCtx.lineWidth = 2.5;
    rCtx.stroke();

    rCtx.translate(cx, cy);
    rCtx.rotate(angle);

    WHEEL_ORDER.forEach((num, i) => {
      const start = i * slice;
      const end = start + slice;
      rCtx.fillStyle = num === 0 ? '#16a34a' : RED_NUMS.has(num) ? '#dc2626' : '#111827';
      rCtx.beginPath();
      rCtx.moveTo(0, 0);
      rCtx.arc(0, 0, R, start, end);
      rCtx.closePath();
      rCtx.fill();
      rCtx.strokeStyle = 'rgba(247,217,108,0.45)';
      rCtx.lineWidth = 0.8;
      rCtx.stroke();

      // 숫자
      rCtx.save();
      rCtx.rotate(start + slice / 2);
      rCtx.fillStyle = '#fff';
      rCtx.font = 'bold 9.5px sans-serif';
      rCtx.textAlign = 'center';
      rCtx.textBaseline = 'middle';
      rCtx.fillText(String(num), R - 13, 0);
      rCtx.restore();
    });

    // 중앙 허브
    rCtx.fillStyle = '#1f2937';
    rCtx.beginPath(); rCtx.arc(0, 0, 26, 0, Math.PI * 2); rCtx.fill();
    rCtx.strokeStyle = '#f7d96c';
    rCtx.lineWidth = 2;
    rCtx.stroke();
    rCtx.fillStyle = '#f7d96c';
    rCtx.font = 'bold 14px Cinzel, serif';
    rCtx.textAlign = 'center';
    rCtx.textBaseline = 'middle';
    rCtx.fillText('RC', 0, 1);

    rCtx.restore();
  }

  function renderRouletteBets() {
    const zones = ['zero', 'red', 'black', 'even', 'odd', 'low', 'high', 'd1', 'd2', 'd3'];
    let total = 0;
    zones.forEach((z) => {
      const v = rBets[z] || 0;
      total += v;
      const badge = $('rz-' + z);
      if (badge) {
        badge.textContent = v >= 1000 ? (v / 1000).toFixed(v % 1000 === 0 ? 0 : 1) + 'K' : String(v);
        badge.classList.toggle('hidden', v === 0);
      }
    });
    $('rSpinBtn').disabled = rSpinning || total === 0;
    $('rClearBtn').disabled = rSpinning || total === 0;
    $('rRebetBtn').disabled = rSpinning || !rLastBets;
    updateHeader();
  }

  function renderRouletteHistory() {
    const box = $('rouletteHistory');
    box.innerHTML = '';
    state.rouletteHistory.slice(0, 12).forEach((n) => {
      const p = document.createElement('span');
      p.className = 'rh-pill ' + (n === 0 ? 'green' : RED_NUMS.has(n) ? 'red' : 'black');
      p.textContent = n;
      box.appendChild(p);
    });
  }

  function placeRouletteBet(zone) {
    if (rSpinning) return;
    const amt = getChipAmountToPlace();
    if (amt <= 0) { toast('칩이 부족합니다!', 'lose'); return; }
    state.chips -= amt;
    rBets[zone] = (rBets[zone] || 0) + amt;
    sfxChip();
    saveState();
    renderRouletteBets();
  }

  function clearRouletteBets() {
    if (rSpinning) return;
    const total = Object.values(rBets).reduce((a, b) => a + b, 0);
    state.chips += total;
    rBets = {};
    saveState();
    renderRouletteBets();
  }

  function rebetRoulette() {
    if (rSpinning || !rLastBets) return;
    clearRouletteBets();
    const need = Object.values(rLastBets).reduce((a, b) => a + b, 0);
    if (state.chips < need) { toast('재베팅할 칩이 부족합니다!', 'lose'); return; }
    state.chips -= need;
    rBets = { ...rLastBets };
    sfxChip();
    saveState();
    renderRouletteBets();
  }

  function spinRoulette() {
    const totalBet = Object.values(rBets).reduce((a, b) => a + b, 0);
    if (rSpinning || totalBet === 0) return;

    rSpinning = true;
    rLastBets = { ...rBets };
    addWager(totalBet);
    renderRouletteBets();

    const resEl = $('rouletteResult');
    resEl.className = 'result-strip compact';
    resEl.textContent = '휠 회전 중...';

    // 당첨 포켓 인덱스 선택 & 상단 포인터(-PI/2)와 정확히 일치하는 목표 각도 계산
    const winIdx = Math.floor(Math.random() * WHEEL_ORDER.length);
    const winNum = WHEEL_ORDER[winIdx];
    const slice = (Math.PI * 2) / WHEEL_ORDER.length;
    const targetPocketCenter = winIdx * slice + slice / 2;
    const desiredMod = ((-Math.PI / 2 - targetPocketCenter) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
    const currentMod = ((wheelAngle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    let delta = desiredMod - currentMod;
    if (delta < 0) delta += Math.PI * 2;

    const startAngle = wheelAngle;
    const totalRot = Math.PI * 2 * 6 + delta;
    const dur = 3800;
    const startTs = performance.now();
    let lastTick = 0;

    function anim(now) {
      const p = Math.min(1, (now - startTs) / dur);
      const ease = 1 - Math.pow(1 - p, 3);
      wheelAngle = startAngle + totalRot * ease;
      drawRouletteWheel(wheelAngle);

      if (Math.floor(wheelAngle / slice) !== lastTick) {
        lastTick = Math.floor(wheelAngle / slice);
        sfxTick();
      }

      if (p < 1) {
        requestAnimationFrame(anim);
      } else {
        settleRoulette(winNum, totalBet);
      }
    }
    requestAnimationFrame(anim);
  }

  function settleRoulette(num, totalBet) {
    state.rouletteHistory.unshift(num);
    if (state.rouletteHistory.length > 16) state.rouletteHistory.pop();
    renderRouletteHistory();
    pushTableHistory('roulette', { history: state.rouletteHistory });

    let payout = 0;
    if (num === 0) {
      payout += (rBets.zero || 0) * 36;
    } else {
      if (RED_NUMS.has(num)) payout += (rBets.red || 0) * 2;
      else payout += (rBets.black || 0) * 2;
      if (num % 2 === 0) payout += (rBets.even || 0) * 2;
      else payout += (rBets.odd || 0) * 2;
      if (num <= 18) payout += (rBets.low || 0) * 2;
      else payout += (rBets.high || 0) * 2;
      if (num <= 12) payout += (rBets.d1 || 0) * 3;
      else if (num <= 24) payout += (rBets.d2 || 0) * 3;
      else payout += (rBets.d3 || 0) * 3;
    }

    const net = payout - totalBet;
    state.chips += payout;
    const colorKo = num === 0 ? '🟢 그린' : RED_NUMS.has(num) ? '🔴 레드' : '⚫ 블랙';
    const resEl = $('rouletteResult');

    if (net > 0) {
      state.winStreak = (state.winStreak || 0) + 1;
      resEl.className = 'result-strip compact win';
      resEl.textContent = `${colorKo} ${num} 당첨! +${fmt(net)} 순수익!`;
      if (num === 0 || net >= 5000) {
        if (num === 0) state.hasUnderdog = true;
        showBigWin(num === 0 ? 'ZERO 36X!' : 'BIG WIN', `+${fmt(payout)} 칩`);
        publishChat(`🎡 ${state.name}님이 룰렛 ${colorKo} ${num} 적중! (+${fmt(net)} 칩)`, 'win');
      } else {
        sfxWin();
        toast(`${num} 적중! +${fmt(net)} 칩`, 'win');
      }
    } else {
      state.winStreak = 0;
      resEl.className = 'result-strip compact lose';
      resEl.textContent = `${colorKo} ${num} · ${fmt(net)} 칩`;
      sfxLose();
    }

    rBets = {};
    rSpinning = false;
    saveState();
    renderRouletteBets();
  }

  // =========================================================
  // 4. 777 VIP 슬롯 (Auto Spin 잠수 지원)
  // =========================================================
  function pickSlotSymbol() {
    let r = Math.random() * SLOT_TOTAL_W;
    for (const s of SLOT_SYMBOLS) {
      r -= s.weight;
      if (r <= 0) return s;
    }
    return SLOT_SYMBOLS[0];
  }

  async function spinSlots() {
    if (slotSpinning) return;
    const bet = Number($('slotBetSelect').value) || 500;
    if (state.chips < bet) {
      toast('칩이 부족합니다!', 'lose');
      if (slotAuto) toggleSlotAuto(false);
      return;
    }

    slotSpinning = true;
    state.chips -= bet;
    addWager(bet);
    $('slotSpinBtn').disabled = true;
    updateHeader();

    const resEl = $('slotResult');
    resEl.className = 'result-strip';
    resEl.textContent = '릴 회전 중...';

    const results = [pickSlotSymbol(), pickSlotSymbol(), pickSlotSymbol()];
    const reelEls = [$('reel0'), $('reel1'), $('reel2')];
    reelEls.forEach((r) => r.classList.add('spinning'));

    const intervals = reelEls.map((r) => setInterval(() => {
      r.firstElementChild.textContent = SLOT_SYMBOLS[Math.floor(Math.random() * SLOT_SYMBOLS.length)].sym;
    }, 65));

    // 1번 릴 정지
    await sleep(650);
    clearInterval(intervals[0]);
    reelEls[0].classList.remove('spinning');
    reelEls[0].firstElementChild.textContent = results[0].sym;
    sfxReelStop(0);

    // 2번 릴 정지
    await sleep(480);
    clearInterval(intervals[1]);
    reelEls[1].classList.remove('spinning');
    reelEls[1].firstElementChild.textContent = results[1].sym;
    sfxReelStop(1);

    // 1·2번이 같으면 3번 릴 긴장감 연출!
    const tease = results[0].sym === results[1].sym;
    if (tease) resEl.textContent = `🔥 ${results[0].sym} ${results[1].sym} 리치!! 마지막 릴...!`;
    await sleep(tease ? 1150 : 480);
    clearInterval(intervals[2]);
    reelEls[2].classList.remove('spinning');
    reelEls[2].firstElementChild.textContent = results[2].sym;
    sfxReelStop(2);

    // 정산
    let payout = 0;
    let isJackpot = false;
    if (results[0].sym === results[1].sym && results[1].sym === results[2].sym) {
      if (results[0].jackpot) {
        isJackpot = true;
        if (jackpotFlushTimer) { clearTimeout(jackpotFlushTimer); jackpotFlushTimer = null; }
        const localAdd = Math.max(0, Math.floor(pendingJackpotAdd));
        pendingJackpotAdd = 0;
        const fb = getFbBase();
        const alertId = 'jp_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7);
        let livePool = Math.max(0, Math.floor(Number(state.jackpotPool) || 0));
        if (fb) {
          try {
            const pRes = await fetchWithTimeout(`${fb}/rooms/${encodeURIComponent(getRoom())}/tables/jackpot/pool.json`);
            if (pRes.ok) {
              const remoteVal = Math.max(0, Math.floor(Number(await pRes.json()) || 0));
              livePool = remoteVal + localAdd;
            }
          } catch {}
        }
        payout = livePool;
        state.jackpotPool = 0;
        lastSeenJackpotAlertId = alertId;
        jackpotInitDone = true;
        if (fb) {
          try {
            await fetchWithTimeout(`${fb}/rooms/${encodeURIComponent(getRoom())}/tables/jackpot.json`, {
              method: 'PUT',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                pool: 0,
                lastWinner: state.name,
                lastAmount: payout,
                lastAlertId: alertId,
                lastWinAt: Date.now(),
                updatedAt: Date.now(),
              }),
            });
          } catch {}
        }
      } else {
        payout = Math.floor(bet * results[0].mult3);
      }
    } else if (results.filter((x) => x.sym === '🍒').length === 2) {
      payout = Math.floor(bet * 2.0);
    }

    state.chips += payout;
    if (isJackpot) {
      state.winStreak = (state.winStreak || 0) + 1;
      state.hasJackpot = true;
      resEl.className = 'result-strip win';
      resEl.textContent = `🎊 JACKPOT!! 7️⃣7️⃣7️⃣ +${fmt(payout)} 칩!! (공유 풀 0 칩 초기화)`;
      showGlobalJackpot(state.name, payout, true);
      publishChat(`🚨🚨 [전체 공유 잭팟] ${state.name}님이 777 잭팟 +${fmt(payout)} 칩을 독식했습니다! (풀 0 칩 초기화)`, 'win');
    } else if (payout > 0) {
      state.winStreak = (state.winStreak || 0) + 1;
      resEl.className = 'result-strip win';
      resEl.textContent = `${results.map((x) => x.sym).join(' ')} 당첨! +${fmt(payout)} 칩`;
      if (payout >= bet * 8) {
        showBigWin('MEGA WIN', `+${fmt(payout)} 칩`);
        publishChat(`🎰 ${state.name}님이 슬롯 ${results[0].sym}${results[0].sym}${results[0].sym} +${fmt(payout)} 칩!`, 'win');
      } else {
        sfxWin();
      }
    } else {
      state.winStreak = 0;
      resEl.className = 'result-strip lose';
      resEl.textContent = `${results.map((x) => x.sym).join(' ')} · 꽝!`;
      sfxLose();
    }

    slotSpinning = false;
    $('slotSpinBtn').disabled = false;
    saveState();
    updateHeader();

    if (slotAuto) {
      slotAutoTimer = setTimeout(() => { if (slotAuto) spinSlots(); }, 850);
    }
  }

  function toggleSlotAuto(forceState) {
    slotAuto = typeof forceState === 'boolean' ? forceState : !slotAuto;
    const btn = $('slotAutoBtn');
    btn.classList.toggle('active', slotAuto);
    btn.textContent = `AUTO SPIN (잠수): ${slotAuto ? 'ON' : 'OFF'}`;
    if (slotAutoTimer) { clearTimeout(slotAutoTimer); slotAutoTimer = null; }
    if (slotAuto && !slotSpinning) spinSlots();
  }

  // =========================================================
  // 5. 경마 (Royal Derby)
  // =========================================================
  function buildHorseUI() {
    const track = $('horseTrack');
    const grid = $('horseBetGrid');
    track.innerHTML = '';
    grid.innerHTML = '';

    HORSES.forEach((h) => {
      const lane = document.createElement('div');
      lane.className = 'h-lane';
      lane.innerHTML = `
        <span class="h-lane-num" style="background:${h.color}">${h.num}</span>
        <span class="h-runner" id="hRunner${h.id}">🏇</span>
        <span class="h-tag" id="hTag${h.id}">${escapeHtml(h.name)} (${h.odds}x)</span>
      `;
      track.appendChild(lane);

      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'h-card';
      card.id = `hCard${h.id}`;
      card.innerHTML = `
        <span class="h-silk" style="background:${h.color}">${h.num}</span>
        <span class="h-meta">
          <span class="h-name">${escapeHtml(h.name)}</span>
          <span class="h-odds">${h.odds}x · ${h.cond?.label || '➖보통'} · ${getHorseStyleLabel(h.style)}</span>
        </span>
        <span class="zone-bet hidden" id="hBetBadge${h.id}">0</span>
      `;
      card.addEventListener('click', () => placeHorseBet(h.id));
      grid.appendChild(card);
    });
  }

  function renderHorseHistory() {
    const box = $('horseHistory');
    box.innerHTML = '';
    (state.horseHistory || []).slice(0, 10).forEach((num) => {
      const h = HORSES.find((x) => x.num === num) || HORSES[0];
      const p = document.createElement('span');
      p.className = 'hh-pill';
      p.style.background = h.color;
      p.textContent = String(num);
      box.appendChild(p);
    });
    $('horseRound').textContent = `DERBY #${state.horseRound || 1}`;
  }

  function renderHorseBets() {
    let total = 0;
    HORSES.forEach((h) => {
      const v = hBets[h.id] || 0;
      total += v;
      const badge = $('hBetBadge' + h.id);
      if (badge) {
        badge.textContent = v >= 1000 ? (v / 1000).toFixed(v % 1000 === 0 ? 0 : 1) + 'K' : String(v);
        badge.classList.toggle('hidden', v === 0);
      }
      const card = $('hCard' + h.id);
      if (card) card.disabled = hRacing;
    });
    $('hStartBtn').disabled = hRacing || total === 0;
    $('hClearBtn').disabled = hRacing || total === 0;
    $('hRebetBtn').disabled = hRacing || !hLastBets;
    updateHeader();
  }

  function placeHorseBet(id) {
    if (hRacing) return;
    const amt = getChipAmountToPlace();
    if (amt <= 0) { toast('칩이 부족합니다!', 'lose'); return; }
    state.chips -= amt;
    hBets[id] = (hBets[id] || 0) + amt;
    sfxChip();
    saveState();
    renderHorseBets();
  }

  function clearHorseBets() {
    if (hRacing) return;
    const total = Object.values(hBets).reduce((a, b) => a + b, 0);
    state.chips += total;
    hBets = {};
    saveState();
    renderHorseBets();
  }

  function rebetHorse() {
    if (hRacing || !hLastBets) return;
    clearHorseBets();
    const need = Object.values(hLastBets).reduce((a, b) => a + b, 0);
    if (state.chips < need) { toast('재베팅할 칩이 부족합니다!', 'lose'); return; }
    state.chips -= need;
    hBets = { ...hLastBets };
    sfxChip();
    saveState();
    renderHorseBets();
  }

  function startHorseRace() {
    const totalBet = Object.values(hBets).reduce((a, b) => a + b, 0);
    if (hRacing || totalBet === 0) return;

    hRacing = true;
    hLastBets = { ...hBets };
    addWager(totalBet);
    hPos = [0, 0, 0, 0, 0, 0];

    document.querySelectorAll('.h-card').forEach((c) => c.classList.remove('winner-flash'));
    HORSES.forEach((h) => {
      const r = $('hRunner' + h.id);
      r.style.left = '34px';
      r.classList.add('running');
      $('hTag' + h.id).textContent = `${h.name} (${h.odds}x)`;
    });

    const statusEl = $('horseStatus');
    statusEl.className = 'result-strip';
    statusEl.textContent = '🔔 게이트 오픈! 전속력으로 출발!!';
    sfxBell();
    renderHorseBets();

    let finalBellPlayed = false;
    let tickCount = 0;

    // 공정 배당(winProb)에 정확히 일치하는 우승마 추첨 (연출은 각질·접전 그대로 유지)
    let rPick = Math.random();
    let targetWinnerIdx = HORSES.length - 1;
    for (let i = 0; i < HORSES.length; i++) {
      rPick -= HORSES[i].winProb;
      if (rPick <= 0) { targetWinnerIdx = i; break; }
    }

    const timer = setInterval(() => {
      tickCount += 1;
      const trackWidth = Math.max(160, $('horseTrack').clientWidth - 96);
      const maxPos = Math.max(...hPos);
      let leaderIdx = 0;
      let secondIdx = 1;
      let winnerIdx = null;

      HORSES.forEach((h, i) => {
        let styleBonus = 0;
        if (h.style === 'front') styleBonus = hPos[i] < 45 ? 0.14 : -0.05;
        else if (h.style === 'closer') styleBonus = hPos[i] >= 55 ? 0.18 : -0.07;
        const baseSpeed = 0.30 + styleBonus;
        // 뒤처진 말에 약한 추격 보정(러버밴딩)으로 막판까지 접전 유지
        const gap = Math.max(0, maxPos - hPos[i]);
        const packBoost = Math.min(0.24, gap * 0.012);
        let step = baseSpeed + packBoost + Math.random() * 0.54;
        const tag = $('hTag' + h.id);

        // 결승 구간(68%+)에서는 추첨된 우승마가 자연스럽게 치고 나가도록 부드럽게 유도
        if (maxPos >= 68) {
          if (i === targetWinnerIdx) {
            const behind = Math.max(0, maxPos - hPos[i]);
            step += 0.28 + Math.min(0.65, behind * 0.08);
          } else if (hPos[i] >= 92) {
            step *= 0.25;
          } else if (hPos[i] >= 86) {
            step *= 0.55;
          } else {
            step -= 0.06;
          }
        }

        const inFinalStretch = hPos[i] >= 72;
        const spurtChance = (inFinalStretch ? 0.095 : 0.045) * (h.style === 'wildcard' ? 1.8 : 1);
        const stumbleChance = (maxPos >= 68 && i === targetWinnerIdx)
          ? 0
          : (h.style === 'steady' ? 0.025 : h.style === 'wildcard' ? 0.085 : 0.045);
        const eventRoll = Math.random();
        if (eventRoll < spurtChance) {
          step += (inFinalStretch ? 0.65 : 0.48) + Math.random() * 0.4;
          tag.textContent = inFinalStretch ? '⚡ 막판 대스퍼트!' : '🔥 스퍼트!';
        } else if (eventRoll < spurtChance + stumbleChance) {
          step = Math.max(0.06, step - 0.34);
          tag.textContent = '💨 주춤';
        } else {
          tag.textContent = `${h.name} (${h.odds}x)`;
        }

        const cap = i === targetWinnerIdx ? 100 : 99.4;
        hPos[i] = Math.min(cap, Math.max(hPos[i], hPos[i] + Math.max(0.05, step)));
        $('hRunner' + h.id).style.left = (34 + (hPos[i] / 100) * trackWidth) + 'px';

        if (i === targetWinnerIdx && hPos[i] >= 100) {
          winnerIdx = targetWinnerIdx;
        }
      });

      const ranked = HORSES.map((_, idx) => idx).sort((a, b) => hPos[b] - hPos[a]);
      leaderIdx = ranked[0];
      secondIdx = ranked[1];
      const leadGap = hPos[leaderIdx] - hPos[secondIdx];
      const leader = HORSES[leaderIdx];
      const second = HORSES[secondIdx];

      if (winnerIdx === null) {
        if (hPos[leaderIdx] >= 75 && !finalBellPlayed) {
          finalBellPlayed = true;
          sfxBell();
        }
        if (hPos[leaderIdx] >= 75) {
          statusEl.textContent = leadGap < 3.8
            ? `🔥 초접전 코 차이!! ${leader.num}번 ${leader.name} vs ${second.num}번 ${second.name}!!`
            : `🏁 마지막 직선! ${leader.num}번 ${leader.name} 선두 질주!`;
        } else if (hPos[leaderIdx] >= 35) {
          statusEl.textContent = leadGap < 3.5
            ? `⚔️ 중반 혼전! ${leader.num}번 · ${second.num}번 나란히 질주!`
            : `🏃 현재 1위: ${leader.num}번 ${leader.name} (${leader.odds}x)`;
        } else if (tickCount > 5) {
          statusEl.textContent = `🚦 초반 자리싸움! ${leader.num}번 ${leader.name} 선두`;
        }
      } else {
        clearInterval(timer);
        settleHorseRace(HORSES[winnerIdx], totalBet, HORSES[secondIdx]);
      }
    }, 95);
  }

  function settleHorseRace(winner, totalBet, second = null) {
    HORSES.forEach((h) => $('hRunner' + h.id).classList.remove('running'));

    state.horseHistory = state.horseHistory || [];
    state.horseHistory.unshift(winner.num);
    if (state.horseHistory.length > 12) state.horseHistory.pop();
    const roundNo = state.horseRound || 1;
    state.horseRound = roundNo + 1;
    renderHorseHistory();
    pushTableHistory('horse', { history: state.horseHistory });

    const winCard = $('hCard' + winner.id);
    if (winCard) winCard.classList.add('winner-flash');

    const winBet = hBets[winner.id] || 0;
    const secondBet = (second && second.id !== winner.id) ? (hBets[second.id] || 0) : 0;
    const winPayout = Math.floor(winBet * winner.odds);
    const secondPayout = Math.floor(secondBet * 0.5);
    const payout = winPayout + secondPayout;
    const net = payout - totalBet;
    state.chips += payout;

    const secondNote = second ? ` / 2등: ${second.num}번 ${second.name} (0.5x)` : '';
    const statusEl = $('horseStatus');
    if (net > 0) {
      state.winStreak = (state.winStreak || 0) + 1;
      statusEl.className = 'result-strip win';
      statusEl.textContent = `🏆 우승: ${winner.num}번 ${winner.name} (${winner.odds}x)${secondNote} · +${fmt(net)} 순수익!`;
      if (winner.odds >= 6 || net >= 5000) {
        if (winner.odds >= 9) state.hasUnderdog = true;
        showBigWin(`${winner.num}번 ${winner.odds}X!`, `+${fmt(payout)} 칩`);
        publishChat(`🏇 [DERBY #${roundNo}] ${state.name}님이 ${winner.num}번 ${winner.name}(${winner.odds}x) 적중! (+${fmt(net)} 칩)`, 'win');
      } else {
        sfxWin();
        toast(`🏆 ${winner.name} 우승! +${fmt(net)} 칩`, 'win');
      }
    } else if (payout > 0) {
      statusEl.className = 'result-strip';
      statusEl.textContent = secondPayout > 0 && winPayout === 0
        ? `🥈 2등 환급(0.5x): ${second.num}번 ${second.name} · 회수 ${fmt(secondPayout)} (${fmt(net)})`
        : `🏆 우승: ${winner.num}번 ${winner.name} (${winner.odds}x)${secondNote} · 회수 ${fmt(payout)} (${fmt(net)})`;
    } else {
      state.winStreak = 0;
      statusEl.className = 'result-strip lose';
      statusEl.textContent = `🏆 우승: ${winner.num}번 ${winner.name} (${winner.odds}x)${secondNote} · ${fmt(net)} 칩`;
      sfxLose();
      if (totalBet >= 5000) {
        publishChat(`💀 ${state.name}님이 경마 ${fmt(totalBet)} 칩 꺾임ㅋㅋ (우승: ${winner.name})`, 'lose');
      }
    }

    hBets = {};
    hRacing = false;
    rollHorseRoundStats();
    buildHorseUI();
    const nextWinCard = $('hCard' + winner.id);
    if (nextWinCard) nextWinCard.classList.add('winner-flash');
    saveState();
    renderHorseBets();
  }

  // =========================================================
  // 6. 식보 (Sic Bo · 주사위 3개)
  // =========================================================
  const SICBO_ZONES = ['small', 'big', 'odd', 'even', 'mid', 'triple', 'sum417', 'triple6'];

  function renderSicboHistory() {
    const box = $('sicboHistory');
    box.innerHTML = '';
    (state.sicboHistory || []).slice(0, 12).forEach((item) => {
      const p = document.createElement('span');
      p.className = `sbh-pill ${item.type}`;
      p.textContent = item.type === 'triple' ? `T${item.sum}` : String(item.sum);
      box.appendChild(p);
    });
  }

  function renderSicboBets() {
    let total = 0;
    SICBO_ZONES.forEach((z) => {
      const v = sbBets[z] || 0;
      total += v;
      const badge = $('sbz-' + z);
      if (badge) {
        badge.textContent = v >= 1000 ? (v / 1000).toFixed(v % 1000 === 0 ? 0 : 1) + 'K' : String(v);
        badge.classList.toggle('hidden', v === 0);
      }
    });
    $('sbRollBtn').disabled = sbRolling || total === 0;
    $('sbClearBtn').disabled = sbRolling || total === 0;
    $('sbRebetBtn').disabled = sbRolling || !sbLastBets;
    updateHeader();
  }

  function placeSicboBet(zone) {
    if (sbRolling) return;
    const amt = getChipAmountToPlace();
    if (amt <= 0) { toast('칩이 부족합니다!', 'lose'); return; }
    state.chips -= amt;
    sbBets[zone] = (sbBets[zone] || 0) + amt;
    sfxChip();
    saveState();
    renderSicboBets();
  }

  function clearSicboBets() {
    if (sbRolling) return;
    const total = Object.values(sbBets).reduce((a, b) => a + b, 0);
    state.chips += total;
    sbBets = {};
    saveState();
    renderSicboBets();
  }

  function rebetSicbo() {
    if (sbRolling || !sbLastBets) return;
    clearSicboBets();
    const need = Object.values(sbLastBets).reduce((a, b) => a + b, 0);
    if (state.chips < need) { toast('재베팅할 칩이 부족합니다!', 'lose'); return; }
    state.chips -= need;
    sbBets = { ...sbLastBets };
    sfxChip();
    saveState();
    renderSicboBets();
  }

  async function rollSicbo() {
    const totalBet = Object.values(sbBets).reduce((a, b) => a + b, 0);
    if (sbRolling || totalBet === 0) return;

    sbRolling = true;
    sbLastBets = { ...sbBets };
    addWager(totalBet);
    renderSicboBets();

    document.querySelectorAll('.sb-zone').forEach((z) => z.classList.remove('winner-flash'));
    const resEl = $('sbResult');
    resEl.className = 'result-strip';
    resEl.textContent = '🎲 주사위 쉐이킹 중...';

    const diceEls = [$('sbDie0'), $('sbDie1'), $('sbDie2')];
    diceEls.forEach((d) => d.classList.add('shaking'));
    sfxDice();

    const spinIv = setInterval(() => {
      diceEls.forEach((d) => { d.textContent = DICE_FACES[Math.floor(Math.random() * 6)]; });
    }, 80);

    await sleep(1100);
    clearInterval(spinIv);

    const vals = [1, 2, 3].map(() => 1 + Math.floor(Math.random() * 6));
    diceEls.forEach((d, i) => {
      d.classList.remove('shaking');
      d.textContent = DICE_FACES[vals[i] - 1];
    });

    const sum = vals[0] + vals[1] + vals[2];
    const isTriple = vals[0] === vals[1] && vals[1] === vals[2];
    const histType = isTriple ? 'triple' : (sum >= 11 ? 'big' : 'small');

    state.sicboHistory = state.sicboHistory || [];
    state.sicboHistory.unshift({ sum, type: histType });
    if (state.sicboHistory.length > 14) state.sicboHistory.pop();
    renderSicboHistory();
    pushTableHistory('sicbo', { history: state.sicboHistory });

    const label = isTriple ? `TRIPLE (${vals.join('-')}) 합 ${sum}` : `${sum >= 11 ? 'BIG' : 'SMALL'} · ${sum} (${sum % 2 === 0 ? '짝' : '홀'})`;
    $('sbSumBadge').textContent = `합계 ${sum}`;

    const winZones = [];
    let payout = 0;
    if (!isTriple && sum >= 4 && sum <= 10) { payout += (sbBets.small || 0) * 2; winZones.push('small'); }
    if (!isTriple && sum >= 11 && sum <= 17) { payout += (sbBets.big || 0) * 2; winZones.push('big'); }
    if (!isTriple && sum % 2 === 1) { payout += (sbBets.odd || 0) * 2; winZones.push('odd'); }
    if (!isTriple && sum % 2 === 0) { payout += (sbBets.even || 0) * 2; winZones.push('even'); }
    if (sum >= 9 && sum <= 12) { payout += Math.floor((sbBets.mid || 0) * 2.0); winZones.push('mid'); }
    if (isTriple) { payout += (sbBets.triple || 0) * 30; winZones.push('triple'); }
    if (sum === 4 || sum === 17) { payout += (sbBets.sum417 || 0) * 35; winZones.push('sum417'); }
    if (isTriple && vals[0] === 6) { payout += (sbBets.triple6 || 0) * 200; winZones.push('triple6'); }

    winZones.forEach((z) => {
      const el = document.querySelector(`.sb-zone[data-zone="${z}"]`);
      if (el) el.classList.add('winner-flash');
    });

    const net = payout - totalBet;
    state.chips += payout;
    const hitSpecial = (isTriple && ((sbBets.triple || 0) > 0 || (sbBets.triple6 || 0) > 0)) || ((sum === 4 || sum === 17) && (sbBets.sum417 || 0) > 0);

    if (net > 0) {
      state.winStreak = (state.winStreak || 0) + 1;
      resEl.className = 'result-strip win';
      resEl.textContent = `🎲 ${label} · +${fmt(net)} 순수익!`;
      if (hitSpecial || net >= 5000) {
        if (hitSpecial) state.hasUnderdog = true;
        showBigWin(isTriple ? 'TRIPLE!' : 'BIG WIN', `+${fmt(payout)} 칩`);
        publishChat(`🎲 ${state.name}님이 식보 ${label} 적중! (+${fmt(net)} 칩)`, 'win');
      } else {
        sfxWin();
        toast(`🎲 ${label} 적중! +${fmt(net)} 칩`, 'win');
      }
    } else {
      state.winStreak = 0;
      resEl.className = 'result-strip lose';
      resEl.textContent = `🎲 ${label} · ${fmt(net)} 칩`;
      sfxLose();
    }

    sbBets = {};
    sbRolling = false;
    saveState();
    renderSicboBets();
  }

  // =========================================================
  // 7. 플링코 (Plinko) — 8줄 핀보드 · 멀티볼 투하
  // =========================================================
  const PK_ROWS = 8;
  const PK_MULTS = {
    low:  [5.6, 2.1, 1.1, 1.0, 0.5, 1.0, 1.1, 2.1, 5.6],
    med:  [13,  3.0, 1.3, 0.7, 0.4, 0.7, 1.3, 3.0, 13],
    high: [29,  4.0, 1.5, 0.3, 0.2, 0.3, 1.5, 4.0, 29],
  };
  const pkCanvas = $('plinkoCanvas');
  const pkCtx = pkCanvas.getContext('2d');
  let pkRafRunning = false;

  function resizePlinko() {
    const r = pkCanvas.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    pkCanvas.width = Math.floor(r.width * dpr);
    pkCanvas.height = Math.floor(r.height * dpr);
    pkCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawPlinko();
  }

  function pkBucketColor(m) {
    if (m >= 10) return '#e5c07b';
    if (m >= 2) return '#10b981';
    if (m >= 1) return '#3b82f6';
    return '#334155';
  }

  function renderPlinkoHistory() {
    const box = $('plinkoHistory');
    if (!box) return;
    box.innerHTML = '';
    pkHistory.slice(0, 10).forEach((m) => {
      const s = document.createElement('span');
      s.className = 'pk-pill' + (m >= 10 ? ' big' : m >= 1.5 ? ' good' : '');
      s.textContent = m + 'x';
      box.appendChild(s);
    });
  }

  function pkDropBall() {
    const bet = getChipAmountToPlace();
    if (bet <= 0) {
      toast('칩이 부족합니다!', 'lose');
      if (pkAuto) togglePlinkoAuto(false);
      return;
    }
    state.chips -= bet;
    addWager(bet);
    saveState();
    updateHeader();

    // 실제 이항 분포 경로(8회 좌/우 결정)
    const path = [];
    let bucket = 0;
    for (let i = 0; i < PK_ROWS; i++) {
      const dir = Math.random() < 0.5 ? 0 : 1; // 0=L, 1=R
      path.push(dir);
      bucket += dir;
    }

    pkBalls.push({
      bet,
      risk: pkRisk,
      path,
      bucket,
      step: 0,      // 0..PK_ROWS
      progress: 0,  // 0..1 within current step
      col: 0,       // integer col index at start of step
      trail: [],
    });
    tone(620, 0.04, 'sine', 0.03);
    if (!pkRafRunning) {
      pkRafRunning = true;
      requestAnimationFrame(tickPlinko);
    }
  }

  function togglePlinkoAuto(forceState) {
    pkAuto = typeof forceState === 'boolean' ? forceState : !pkAuto;
    const btn = $('plinkoAutoBtn');
    if (btn) {
      btn.classList.toggle('active', pkAuto);
      btn.textContent = `연속 투하: ${pkAuto ? 'ON' : 'OFF'}`;
    }
    if (pkAutoTimer) { clearInterval(pkAutoTimer); pkAutoTimer = null; }
    if (pkAuto) {
      pkDropBall();
      pkAutoTimer = setInterval(() => {
        if (!pkAuto || activeGameTab !== 'plinko' || inLobby) { togglePlinkoAuto(false); return; }
        pkDropBall();
      }, 420);
    }
  }

  function getPlinkoLayout(w, h) {
    const topY = h * 0.12;
    const botY = h * 0.80;
    const rowGap = (botY - topY) / PK_ROWS;
    const colGap = Math.min(w * 0.095, rowGap * 1.18);
    return { topY, botY, rowGap, colGap, cx: w / 2 };
  }

  function drawPlinko() {
    const w = pkCanvas.clientWidth;
    const h = pkCanvas.clientHeight;
    if (!w || !h) return;
    const { topY, botY, rowGap, colGap, cx } = getPlinkoLayout(w, h);
    const mults = PK_MULTS[pkRisk];
    const now = performance.now();

    pkCtx.clearRect(0, 0, w, h);

    // 핀(페그)
    for (let r = 0; r < PK_ROWS; r++) {
      const count = r + 3;
      const y = topY + r * rowGap;
      const startX = cx - ((count - 1) * colGap) / 2;
      for (let c = 0; c < count; c++) {
        const x = startX + c * colGap;
        const flashKey = `${r}_${c}`;
        const flashAt = pkPegFlashes[flashKey] || 0;
        const glow = Math.max(0, 1 - (now - flashAt) / 260);
        pkCtx.save();
        if (glow > 0) {
          pkCtx.fillStyle = `rgba(229, 192, 123, ${0.4 + glow * 0.6})`;
          pkCtx.shadowColor = '#e5c07b';
          pkCtx.shadowBlur = 12 * glow;
        } else {
          pkCtx.fillStyle = 'rgba(226, 232, 240, 0.72)';
        }
        pkCtx.beginPath();
        pkCtx.arc(x, y, glow > 0 ? 4.8 : 3.6, 0, Math.PI * 2);
        pkCtx.fill();
        pkCtx.restore();
      }
    }

    // 하단 배율 버킷
    const bCount = mults.length;
    const bw = colGap * 0.9;
    const bh = Math.max(26, h * 0.088);
    const bStartX = cx - ((bCount - 1) * colGap) / 2;
    for (let i = 0; i < bCount; i++) {
      const bx = bStartX + i * colGap - bw / 2;
      const flashAt = pkBucketFlashes[i] || 0;
      const bump = Math.max(0, 1 - (now - flashAt) / 240);
      const by = botY + 12 + bump * 5;
      const m = mults[i];
      pkCtx.fillStyle = pkBucketColor(m);
      pkCtx.beginPath();
      pkCtx.roundRect(bx, by, bw, bh, 7);
      pkCtx.fill();
      pkCtx.fillStyle = m >= 10 ? '#141006' : '#f8fafc';
      pkCtx.font = `800 ${Math.max(9.5, Math.min(12, bw * 0.28))}px Inter, Pretendard, sans-serif`;
      pkCtx.textAlign = 'center';
      pkCtx.textBaseline = 'middle';
      pkCtx.fillText(`${m}x`, bx + bw / 2, by + bh / 2);
    }

    // 공 & 잔상
    pkBalls.forEach((b) => {
      b.trail.forEach((pt, idx) => {
        pkCtx.fillStyle = `rgba(56, 189, 248, ${(idx + 1) / b.trail.length * 0.28})`;
        pkCtx.beginPath();
        pkCtx.arc(pt.x, pt.y, 4.5, 0, Math.PI * 2);
        pkCtx.fill();
      });
      if (b.curX != null) {
        pkCtx.save();
        pkCtx.fillStyle = b.risk === 'high' ? '#fb7185' : b.risk === 'med' ? '#38bdf8' : '#34d399';
        pkCtx.shadowColor = pkCtx.fillStyle;
        pkCtx.shadowBlur = 10;
        pkCtx.beginPath();
        pkCtx.arc(b.curX, b.curY, 7, 0, Math.PI * 2);
        pkCtx.fill();
        pkCtx.restore();
      }
    });
  }

  function tickPlinko() {
    const w = pkCanvas.clientWidth;
    const h = pkCanvas.clientHeight;
    if (!w || !h) { pkRafRunning = false; return; }
    const { topY, rowGap, colGap, cx } = getPlinkoLayout(w, h);
    const now = performance.now();

    const alive = [];
    pkBalls.forEach((b) => {
      b.progress += 0.115;
      if (b.progress >= 1) {
        b.progress -= 1;
        const dir = b.path[b.step];
        const pegCol = b.col + 1;
        pkPegFlashes[`${b.step}_${pegCol}`] = now;
        tone(340 + b.bucket * 30 + b.step * 24, 0.035, 'triangle', 0.025);
        b.col += dir;
        b.step += 1;
        if (b.step >= PK_ROWS) {
          // 도착 정산
          const mult = PK_MULTS[b.risk][b.bucket];
          const payout = Math.floor(b.bet * mult);
          state.chips += payout;
          pkBucketFlashes[b.bucket] = now;
          pkHistory.unshift(mult);
          if (pkHistory.length > 12) pkHistory.pop();
          renderPlinkoHistory();

          const resEl = $('plinkoResult');
          if (mult >= 10) {
            state.winStreak = (state.winStreak || 0) + 1;
            if (mult >= 100) state.hasUnderdog = true;
            resEl.className = 'result-strip win';
            resEl.textContent = `🪩 ${mult}x 대박 적중!! +${fmt(payout)} 칩!`;
            showBigWin(`PLINKO ${mult}X!`, `+${fmt(payout)} 칩`);
            publishChat(`🪩 ${state.name}님이 플링코 ${mult}x (+${fmt(payout)} 칩) 적중!!`, 'win');
          } else if (mult >= 1) {
            resEl.className = 'result-strip win';
            resEl.textContent = `${mult}x 착지 · +${fmt(payout)} 칩`;
            sfxWin();
          } else {
            state.winStreak = 0;
            resEl.className = 'result-strip lose';
            resEl.textContent = `${mult}x 착지 · 회수 ${fmt(payout)} 칩`;
          }
          saveState();
          updateHeader();
          return;
        }
      }

      const r = b.step;
      const count = r + 3;
      const rowY = topY + r * rowGap;
      const nextY = topY + (r + 1) * rowGap;
      const startX = cx - ((count - 1) * colGap) / 2;
      const fromX = startX + (b.col + 1) * colGap;
      const dir = b.path[r] || 0;
      const toX = fromX + (dir === 0 ? -0.5 : 0.5) * colGap;
      const p = b.progress;
      b.curX = fromX + (toX - fromX) * p;
      // 작은 포물선 바운스
      const bounce = Math.sin(p * Math.PI) * -rowGap * 0.24;
      b.curY = rowY + (nextY - rowY) * (p * p) + bounce;
      b.trail.push({ x: b.curX, y: b.curY });
      if (b.trail.length > 7) b.trail.shift();
      alive.push(b);
    });
    pkBalls = alive;

    drawPlinko();
    if (pkBalls.length > 0 || Object.values(pkBucketFlashes).some((ts) => now - ts < 300) || Object.values(pkPegFlashes).some((ts) => now - ts < 300)) {
      requestAnimationFrame(tickPlinko);
    } else {
      pkRafRunning = false;
    }
  }

  // =========================================================
  // 8. 하이로우 (Hi-Lo)
  // =========================================================
  function rankValue(r) {
    if (r === 'A') return 1;
    if (r === 'J') return 11;
    if (r === 'Q') return 12;
    if (r === 'K') return 13;
    return Number(r);
  }

  function calcHiloOdds(val) {
    const higher = 13 - val;
    const lower = val - 1;
    const highOdds = higher > 0 ? Math.max(1.05, Math.round(((12 / higher) * 0.96) * 100) / 100) : 0;
    const lowOdds = lower > 0 ? Math.max(1.05, Math.round(((12 / lower) * 0.96) * 100) / 100) : 0;
    return { highOdds, lowOdds };
  }

  function renderHilo() {
    $('hlMult').textContent = hlMult.toFixed(2) + 'x';
    $('hlStreak').textContent = `${hlStreak}연승`;
    $('hlPayout').textContent = fmt(hlActive ? hlBet * hlMult : 0);

    const cardBox = $('hlCardBox');
    cardBox.innerHTML = '';
    if (hlCurrentCard) cardBox.appendChild(makeCardEl(hlCurrentCard));
    else cardBox.appendChild(makeCardEl(null, true));

    const histBox = $('hlHistory');
    histBox.innerHTML = '';
    hlHistory.slice(-10).forEach((c) => {
      const s = document.createElement('span');
      const isRed = c.suit === '♥' || c.suit === '♦';
      s.className = 'hl-mini' + (isRed ? ' red' : '');
      s.textContent = `${c.rank}${c.suit}`;
      histBox.appendChild(s);
    });

    $('hlStartBtn').classList.toggle('hidden', hlActive);
    $('hlHighBtn').classList.toggle('hidden', !hlActive);
    $('hlLowBtn').classList.toggle('hidden', !hlActive);
    $('hlCashBtn').classList.toggle('hidden', !hlActive || hlStreak === 0);

    if (hlActive && hlCurrentCard) {
      const { highOdds, lowOdds } = calcHiloOdds(rankValue(hlCurrentCard.rank));
      $('hlHighOdds').textContent = highOdds > 0 ? `${highOdds}x` : '-';
      $('hlLowOdds').textContent = lowOdds > 0 ? `${lowOdds}x` : '-';
      $('hlHighBtn').disabled = highOdds <= 0;
      $('hlLowBtn').disabled = lowOdds <= 0;
      $('hlCashBtn').textContent = `정산하기 (+${fmt(hlBet * hlMult)})`;
    }
    updateHeader();
  }

  function startHilo() {
    if (hlActive) return;
    const bet = getChipAmountToPlace();
    if (bet <= 0) { toast('칩이 부족합니다!', 'lose'); return; }
    state.chips -= bet;
    addWager(bet);
    hlBet = bet;
    hlMult = 1.0;
    hlStreak = 0;
    hlDeck = createDeck(2);
    hlCurrentCard = hlDeck.pop();
    hlHistory = [hlCurrentCard];
    hlActive = true;
    sfxCard();
    const st = $('hlStatus');
    st.className = 'result-strip';
    st.textContent = `현재 카드 ${hlCurrentCard.rank}${hlCurrentCard.suit} — 다음 카드는 HIGH? LOW?`;
    saveState();
    renderHilo();
  }

  function guessHilo(dir) {
    if (!hlActive || !hlCurrentCard) return;
    if (hlDeck.length < 5) hlDeck = createDeck(2);
    const prevVal = rankValue(hlCurrentCard.rank);
    const { highOdds, lowOdds } = calcHiloOdds(prevVal);
    const odds = dir === 'high' ? highOdds : lowOdds;
    if (odds <= 0) return;

    const nextCard = hlDeck.pop();
    const nextVal = rankValue(nextCard.rank);
    hlCurrentCard = nextCard;
    hlHistory.push(nextCard);
    sfxCard();

    const st = $('hlStatus');
    if (nextVal === prevVal) {
      st.className = 'result-strip';
      st.textContent = `${nextCard.rank}${nextCard.suit} 동점! 무승부로 연승 유지!`;
      renderHilo();
      return;
    }

    const won = (dir === 'high' && nextVal > prevVal) || (dir === 'low' && nextVal < prevVal);
    if (won) {
      hlMult = Math.round(hlMult * odds * 100) / 100;
      hlStreak += 1;
      sfxWin();
      st.className = 'result-strip win';
      st.textContent = `적중! ${nextCard.rank}${nextCard.suit} · 현재 ${hlMult.toFixed(2)}x (${hlStreak}연승)`;
      renderHilo();
    } else {
      hlActive = false;
      state.winStreak = 0;
      sfxLose();
      st.className = 'result-strip lose';
      st.textContent = `실패! ${nextCard.rank}${nextCard.suit} · -${fmt(hlBet)} 칩`;
      toast(`하이로우 실패! -${fmt(hlBet)} 칩`, 'lose');
      hlBet = 0;
      saveState();
      renderHilo();
    }
  }

  function cashoutHilo() {
    if (!hlActive || hlStreak === 0) return;
    const payout = Math.floor(hlBet * hlMult);
    const net = payout - hlBet;
    state.chips += payout;
    state.winStreak = (state.winStreak || 0) + 1;
    const st = $('hlStatus');
    st.className = 'result-strip win';
    st.textContent = `🎉 ${hlMult.toFixed(2)}x (${hlStreak}연승) 정산 성공! +${fmt(payout)} 칩`;
    if (hlMult >= 3 || net >= 5000) {
      showBigWin(`HI-LO ${hlMult.toFixed(2)}X!`, `+${fmt(payout)} 칩`);
      publishChat(`🃏 ${state.name}님이 하이로우 ${hlStreak}연승 ${hlMult.toFixed(2)}x (+${fmt(payout)} 칩) 정산!`, 'win');
    } else {
      sfxWin();
      toast(`+${fmt(payout)} 칩 정산!`, 'win');
    }
    hlActive = false;
    hlBet = 0;
    hlStreak = 0;
    hlMult = 1.0;
    saveState();
    renderHilo();
  }

  // =========================================================
  // 9. 비디오 포커 (Jacks or Better)
  // =========================================================
  function evaluatePokerHand(hand) {
    const vals = hand.map((c) => rankValue(c.rank)).sort((a, b) => a - b);
    const suits = hand.map((c) => c.suit);
    const isFlush = suits.every((s) => s === suits[0]);
    const isWheel = vals.join(',') === '1,2,3,4,5';
    const isBroad = vals.join(',') === '1,10,11,12,13';
    const isSeq = vals.every((v, i) => i === 0 || v === vals[i - 1] + 1);
    const isStraight = isSeq || isWheel || isBroad;

    const counts = {};
    vals.forEach((v) => { counts[v] = (counts[v] || 0) + 1; });
    const entries = Object.entries(counts).sort((a, b) => b[1] - a[1]);
    const shape = entries.map((e) => e[1]).join(',');

    if (isFlush && isBroad) return { name: '로열 플러시!!', mult: 250 };
    if (isFlush && isStraight) return { name: '스트레이트 플러시!', mult: 50 };
    if (shape === '4,1') return { name: '포카드!', mult: 25 };
    if (shape === '3,2') return { name: '풀하우스!', mult: 9 };
    if (isFlush) return { name: '플러시!', mult: 6 };
    if (isStraight) return { name: '스트레이트!', mult: 4 };
    if (shape === '3,1,1') return { name: '트리플!', mult: 3 };
    if (shape === '2,2,1') return { name: '투페어!', mult: 2 };
    if (shape === '2,1,1,1') {
      const pairVal = Number(entries[0][0]);
      if (pairVal === 1 || pairVal >= 11) return { name: '잭스 오어 베터 (J+ 페어)', mult: 1 };
    }
    return { name: '노페어 (꽝)', mult: 0 };
  }

  function renderPoker() {
    $('vpBetDisplay').textContent = fmt(vpBet);
    $('vpBetClearBtn').disabled = vpPhase !== 'betting' || vpBet === 0;
    $('vpBetAddBtn').disabled = vpPhase !== 'betting';
    $('vpActionBtn').textContent = vpPhase === 'betting' ? '딜 시작' : 'DRAW (교체)';
    $('vpActionBtn').disabled = vpPhase === 'betting' && vpBet === 0;

    const box = $('vpHand');
    box.innerHTML = '';
    for (let i = 0; i < 5; i++) {
      const slot = document.createElement('div');
      slot.className = 'vp-slot' + (vpHeld[i] ? ' held' : '');
      const cardEl = vpHand[i] ? makeCardEl(vpHand[i]) : makeCardEl(null, true);
      const tag = document.createElement('span');
      tag.className = 'vp-hold-tag';
      tag.textContent = 'HOLD';
      slot.appendChild(cardEl);
      slot.appendChild(tag);
      if (vpPhase === 'hold') {
        slot.addEventListener('click', () => {
          vpHeld[i] = !vpHeld[i];
          sfxClick();
          renderPoker();
        });
      }
      box.appendChild(slot);
    }
    updateHeader();
  }

  function vpAddBet() {
    if (vpPhase !== 'betting') return;
    const amt = getChipAmountToPlace();
    if (amt <= 0) { toast('칩이 부족합니다!', 'lose'); return; }
    state.chips -= amt;
    vpBet += amt;
    sfxChip();
    saveState();
    renderPoker();
  }

  function vpClearBet() {
    if (vpPhase !== 'betting') return;
    state.chips += vpBet;
    vpBet = 0;
    saveState();
    renderPoker();
  }

  function vpAction() {
    if (vpPhase === 'betting') {
      if (vpBet <= 0) return;
      addWager(vpBet);
      vpDeck = createDeck(1);
      vpHand = [vpDeck.pop(), vpDeck.pop(), vpDeck.pop(), vpDeck.pop(), vpDeck.pop()];
      vpHeld = [false, false, false, false, false];
      vpPhase = 'hold';
      sfxCard();
      const st = $('vpStatus');
      st.className = 'result-strip';
      st.textContent = '남길 카드를 눌러 HOLD하고 DRAW를 누르세요!';
      renderPoker();
    } else {
      for (let i = 0; i < 5; i++) {
        if (!vpHeld[i]) vpHand[i] = vpDeck.pop();
      }
      sfxCard();
      const res = evaluatePokerHand(vpHand);
      const payout = Math.floor(vpBet * res.mult);
      state.chips += payout;
      const st = $('vpStatus');
      if (res.mult >= 6) {
        state.winStreak = (state.winStreak || 0) + 1;
        if (res.mult >= 25) state.hasUnderdog = true;
        st.className = 'result-strip win';
        st.textContent = `🂮 ${res.name} (${res.mult}x) · +${fmt(payout)} 칩!`;
        showBigWin(`${res.name} ${res.mult}X!`, `+${fmt(payout)} 칩`);
        publishChat(`🂮 ${state.name}님이 비디오 포커 ${res.name} (+${fmt(payout)} 칩)!!`, 'win');
      } else if (res.mult > 1) {
        state.winStreak = (state.winStreak || 0) + 1;
        st.className = 'result-strip win';
        st.textContent = `${res.name} (${res.mult}x) · +${fmt(payout)} 칩!`;
        sfxWin();
      } else if (res.mult === 1) {
        st.className = 'result-strip';
        st.textContent = `${res.name} · 원금 반환 (${fmt(payout)} 칩)`;
      } else {
        state.winStreak = 0;
        st.className = 'result-strip lose';
        st.textContent = `${res.name} · -${fmt(vpBet)} 칩`;
        sfxLose();
      }
      vpBet = 0;
      vpPhase = 'betting';
      vpHeld = [false, false, false, false, false];
      saveState();
      renderPoker();
    }
  }

  // =========================================================
  // 10. 텍사스 홀덤 (1v1 딜러 대전)
  // =========================================================
  let hdDeck = [];
  let hdPlayer = [];
  let hdDealer = [];
  let hdBoard = [];
  let hdShown = 0;       // 공개된 커뮤니티 카드 수 (0, 3, 4, 5)
  let hdPhase = 'betting'; // 'betting' | 'preflop' | 'flop' | 'turn' | 'river'
  let hdAnte = 0;
  let hdTotalBet = 0;
  let hdDealerReveal = false;

  function hdRankNum(r) {
    if (r === 'A') return 14;
    if (r === 'K') return 13;
    if (r === 'Q') return 12;
    if (r === 'J') return 11;
    return Number(r);
  }

  function hdEval5(cards) {
    const vals = cards.map((c) => hdRankNum(c.rank)).sort((a, b) => b - a);
    const suits = cards.map((c) => c.suit);
    const isFlush = suits.every((s) => s === suits[0]);
    const uniq = [...new Set(vals)];
    let isStraight = false;
    let straightHigh = 0;
    if (uniq.length === 5) {
      if (uniq[0] - uniq[4] === 4) {
        isStraight = true;
        straightHigh = uniq[0];
      } else if (uniq[0] === 14 && uniq[1] === 5 && uniq[2] === 4 && uniq[3] === 3 && uniq[4] === 2) {
        isStraight = true;
        straightHigh = 5;
      }
    }
    const cnt = {};
    vals.forEach((v) => { cnt[v] = (cnt[v] || 0) + 1; });
    const groups = Object.entries(cnt)
      .map(([v, c]) => ({ v: Number(v), c }))
      .sort((a, b) => b.c - a.c || b.v - a.v);

    if (isFlush && isStraight) {
      if (straightHigh === 14) return { tier: 10, name: '로열 플러시', score: [10, 14] };
      return { tier: 9, name: '스트레이트 플러시', score: [9, straightHigh] };
    }
    if (groups[0].c === 4) {
      return { tier: 8, name: '포카드', score: [8, groups[0].v, groups[1].v] };
    }
    if (groups[0].c === 3 && groups[1].c === 2) {
      return { tier: 7, name: '풀하우스', score: [7, groups[0].v, groups[1].v] };
    }
    if (isFlush) {
      return { tier: 6, name: '플러시', score: [6, ...vals] };
    }
    if (isStraight) {
      return { tier: 5, name: '스트레이트', score: [5, straightHigh] };
    }
    if (groups[0].c === 3) {
      return { tier: 4, name: '트리플', score: [4, groups[0].v, groups[1].v, groups[2].v] };
    }
    if (groups[0].c === 2 && groups[1].c === 2) {
      const hi = Math.max(groups[0].v, groups[1].v);
      const lo = Math.min(groups[0].v, groups[1].v);
      return { tier: 3, name: '투페어', score: [3, hi, lo, groups[2].v] };
    }
    if (groups[0].c === 2) {
      return { tier: 2, name: '원페어', score: [2, groups[0].v, groups[1].v, groups[2].v, groups[3].v] };
    }
    return { tier: 1, name: '하이카드', score: [1, ...vals] };
  }

  function hdCompareScore(a, b) {
    const len = Math.max(a.length, b.length);
    for (let i = 0; i < len; i++) {
      const d = (a[i] || 0) - (b[i] || 0);
      if (d !== 0) return d;
    }
    return 0;
  }

  function hdBestHand(cards) {
    if (cards.length < 5) return null;
    let best = null;
    const n = cards.length;
    for (let i = 0; i < n - 4; i++) {
      for (let j = i + 1; j < n - 3; j++) {
        for (let k = j + 1; k < n - 2; k++) {
          for (let l = k + 1; l < n - 1; l++) {
            for (let m = l + 1; m < n; m++) {
              const ev = hdEval5([cards[i], cards[j], cards[k], cards[l], cards[m]]);
              if (!best || hdCompareScore(ev.score, best.score) > 0) best = ev;
            }
          }
        }
      }
    }
    return best;
  }

  function hdRenderCards(el, cards, count, hidden = false) {
    if (!el) return;
    const nextKeys = [];
    for (let i = 0; i < count; i++) {
      const c = cards[i];
      nextKeys.push(c ? (hidden ? 'BACK' : `${c.rank}${c.suit}`) : 'EMPTY');
    }
    const sig = nextKeys.join('|');
    if (el.dataset.cardSig === sig && el.children.length === count) return;
    el.dataset.cardSig = sig;
    // 이미 깔린 카드는 건드리지 않고 바뀐 슬롯만 교체 (멀티 폴링 깜빡임 방지)
    for (let i = 0; i < count; i++) {
      const key = nextKeys[i];
      const cur = el.children[i];
      if (cur && cur.dataset.cardKey === key) continue;
      let node;
      if (cards[i]) {
        node = makeCardEl(cards[i], hidden);
      } else {
        node = document.createElement('div');
        node.className = 'hd-empty';
      }
      node.dataset.cardKey = key;
      if (cur) el.replaceChild(node, cur);
      else el.appendChild(node);
    }
    while (el.children.length > count) el.removeChild(el.lastChild);
  }

  function renderHoldem() {
    if (!$('hdBoardHand')) return;
    const inPlay = hdPhase !== 'betting';
    $('hdBetRow').classList.toggle('hidden', inPlay);
    $('hdPlayRow').classList.toggle('hidden', !inPlay);
    $('hdBetDisplay').textContent = fmt(hdAnte);
    $('hdBetClearBtn').disabled = inPlay || hdAnte === 0;
    $('hdBetAddBtn').disabled = inPlay;
    $('hdDealBtn').disabled = inPlay || hdAnte === 0;
    $('hdPotDisplay').textContent = fmt(hdTotalBet || hdAnte);
    const HD_MAX_AMT = 100000000000000; // 100조
    const soloRaiseAmt = parsePositiveAmt($('hdRaiseInput')?.value, 1, Math.max(HD_MAX_AMT, Math.floor(state.chips || 0)), hdAnte) || hdAnte;
    $('hdRaiseAmt').textContent = fmt(soloRaiseAmt);
    $('hdRaiseBtn').disabled = !inPlay || state.chips < soloRaiseAmt;
    if ($('hdHalfBtn')) {
      const halfAmt = Math.max(0, Math.floor((state.chips || 0) / 2));
      $('hdHalfBtn').disabled = !inPlay || halfAmt < 1;
      $('hdHalfBtn').textContent = halfAmt > 0 ? `절반 (+${fmtShortKo(halfAmt)})` : '절반';
    }
    if ($('hdAllInBtn')) {
      const allAmt = Math.max(0, Math.floor(state.chips || 0));
      $('hdAllInBtn').disabled = !inPlay || allAmt < 1;
      $('hdAllInBtn').textContent = allAmt > 0 ? `ALL-IN (${fmtShortKo(allAmt)})` : 'ALL-IN';
    }
    if ($('hdRaiseInput')) {
      $('hdRaiseInput').disabled = !inPlay;
      $('hdRaiseInput').placeholder = `기본 ${fmt(hdAnte)}`;
    }
    const callCost = hdPhase === 'river' ? 0 : Math.min(state.chips, Math.max(1, Math.floor(hdAnte * 0.5)));
    $('hdCheckBtn').textContent = hdPhase === 'river'
      ? '쇼다운 (오픈)'
      : callCost > 0 ? `콜 (+${fmt(callCost)})` : '체크 (올인)';

    const stageNames = {
      betting: hdDealerReveal ? 'SHOWDOWN' : 'READY',
      preflop: 'PREFLOP',
      flop: 'FLOP',
      turn: 'TURN',
      river: 'RIVER',
    };
    $('hdStageBadge').textContent = stageNames[hdPhase] || 'READY';

    hdRenderCards($('hdDealerHand'), hdDealer, 2, !hdDealerReveal && hdDealer.length > 0);
    hdRenderCards($('hdBoardHand'), hdBoard.slice(0, hdShown), 5, false);
    hdRenderCards($('hdPlayerHand'), hdPlayer, 2, false);

    if (hdPlayer.length === 2 && hdShown >= 3) {
      const pBest = hdBestHand([...hdPlayer, ...hdBoard.slice(0, hdShown)]);
      $('hdPlayerTag').textContent = pBest ? pBest.name : '';
    } else if (!hdDealerReveal) {
      $('hdPlayerTag').textContent = '';
    }
    if (hdDealerReveal && hdDealer.length === 2 && hdShown >= 5) {
      const dBest = hdBestHand([...hdDealer, ...hdBoard.slice(0, 5)]);
      $('hdDealerTag').textContent = dBest ? dBest.name : '';
    } else {
      $('hdDealerTag').textContent = '';
    }
    updateHeader();
  }

  function hdAddBet() {
    if (hdPhase !== 'betting') return;
    const amt = getChipAmountToPlace();
    if (amt <= 0) { toast('칩이 부족합니다!', 'lose'); return; }
    state.chips -= amt;
    hdAnte += amt;
    hdTotalBet = hdAnte;
    hdDealerReveal = false;
    hdPlayer = [];
    hdDealer = [];
    hdBoard = [];
    hdShown = 0;
    sfxChip();
    saveState();
    renderHoldem();
  }

  function hdClearBet() {
    if (hdPhase !== 'betting' || hdAnte <= 0) return;
    state.chips += hdAnte;
    hdAnte = 0;
    hdTotalBet = 0;
    saveState();
    renderHoldem();
  }

  function hdDeal() {
    if (hdPhase !== 'betting' || hdAnte <= 0) return;
    addWager(hdAnte);
    hdDeck = createDeck(1);
    hdPlayer = [hdDeck.pop(), hdDeck.pop()];
    hdDealer = [hdDeck.pop(), hdDeck.pop()];
    hdBoard = [hdDeck.pop(), hdDeck.pop(), hdDeck.pop(), hdDeck.pop(), hdDeck.pop()];
    hdShown = 0;
    hdTotalBet = hdAnte;
    hdDealerReveal = false;
    hdPhase = 'preflop';
    sfxCard();
    const st = $('hdStatus');
    st.className = 'result-strip';
    st.textContent = '프리플랍! 폴드 / 콜(+0.5x) / 레이즈를 선택하세요.';
    renderHoldem();
  }

  function hdShowdown() {
    hdShown = 5;
    hdDealerReveal = true;
    const pBest = hdBestHand([...hdPlayer, ...hdBoard]);
    const dBest = hdBestHand([...hdDealer, ...hdBoard]);
    const cmp = hdCompareScore(pBest.score, dBest.score);
    const total = hdTotalBet;
    const st = $('hdStatus');
    if (cmp > 0) {
      const payout = total * 2;
      state.chips += payout;
      state.winStreak = (state.winStreak || 0) + 1;
      if (pBest.tier >= 5) {
        if (pBest.tier >= 7) state.hasUnderdog = true;
        st.className = 'result-strip win';
        st.textContent = `🂡 승리! 내 ${pBest.name} vs 딜러 ${dBest.name} · +${fmt(payout)} 칩`;
        showBigWin(`${pBest.name} WIN!`, `+${fmt(payout)} 칩`);
        publishChat(`🂡 ${state.name}님이 텍사스 홀덤 ${pBest.name} 승리 (+${fmt(payout)} 칩)!!`, 'win');
      } else {
        st.className = 'result-strip win';
        st.textContent = `승리! 내 ${pBest.name} vs 딜러 ${dBest.name} · +${fmt(payout)} 칩`;
        sfxWin();
      }
    } else if (cmp === 0) {
      state.chips += total;
      st.className = 'result-strip';
      st.textContent = `무승부(찹)! 양쪽 ${pBest.name} · 원금 반환 (${fmt(total)} 칩)`;
      sfxClick();
    } else {
      state.winStreak = 0;
      st.className = 'result-strip lose';
      st.textContent = `패배! 내 ${pBest.name} vs 딜러 ${dBest.name} · -${fmt(total)} 칩`;
      sfxLose();
    }
    hdPhase = 'betting';
    hdAnte = 0;
    hdTotalBet = 0;
    saveState();
    renderHoldem();
  }

  function hdAdvance(raise, forcedAmt = null) {
    if (hdPhase === 'betting') return;
    if (raise) {
      const maxWallet = Math.max(1, Math.floor(state.chips || 0));
      const rAmt = forcedAmt !== null
        ? Math.min(maxWallet, Math.max(0, Math.floor(Number(forcedAmt) || 0)))
        : parsePositiveAmt($('hdRaiseInput')?.value, 1, Math.max(100000000000000, maxWallet), hdAnte);
      if (!rAmt || rAmt < 1) { toast('올바른 레이즈 금액을 입력하세요!', 'lose'); return; }
      if (state.chips < rAmt) { toast(`레이즈하려면 ${fmt(rAmt)} 칩이 필요합니다!`, 'lose'); return; }
      state.chips -= rAmt;
      hdTotalBet += rAmt;
      addWager(rAmt);
      if ($('hdRaiseInput')) $('hdRaiseInput').value = '';
      sfxChip();
    } else {
      if (hdPhase !== 'river') {
        const callCost = Math.min(state.chips, Math.max(1, Math.floor(hdAnte * 0.5)));
        if (callCost > 0) {
          state.chips -= callCost;
          hdTotalBet += callCost;
          addWager(callCost);
          sfxChip();
        } else {
          sfxClick();
        }
      } else {
        sfxClick();
      }
    }
    const st = $('hdStatus');
    st.className = 'result-strip';
    if (hdPhase === 'preflop') {
      hdShown = 3;
      hdPhase = 'flop';
      sfxCard();
      st.textContent = '플랍(3장) 공개! 폴드 / 콜(+0.5x) / 레이즈를 선택하세요.';
      renderHoldem();
    } else if (hdPhase === 'flop') {
      hdShown = 4;
      hdPhase = 'turn';
      sfxCard();
      st.textContent = '턴(4장) 공개! 폴드 / 콜(+0.5x) / 레이즈를 선택하세요.';
      renderHoldem();
    } else if (hdPhase === 'turn') {
      hdShown = 5;
      hdPhase = 'river';
      sfxCard();
      st.textContent = '리버(5장) 공개! 쇼다운하거나 마지막 레이즈하세요.';
      renderHoldem();
    } else if (hdPhase === 'river') {
      hdShowdown();
    }
  }

  function hdFold() {
    if (hdPhase === 'betting') return;
    const lost = hdTotalBet;
    state.winStreak = 0;
    hdDealerReveal = true;
    hdShown = 5;
    hdPhase = 'betting';
    hdAnte = 0;
    hdTotalBet = 0;
    sfxLose();
    const st = $('hdStatus');
    st.className = 'result-strip lose';
    st.textContent = `폴드(기권) · 현재 팟 포기 (-${fmt(lost)} 칩)`;
    saveState();
    renderHoldem();
  }

  // =========================================================
  // 10-B. 텍사스 홀덤 멀티플레이 (2~6명 실시간 · Firebase tables/holdemMulti)
  // =========================================================
  const HDM_MAX_SEATS = 6;
  const HDM_TURN_MS = 20000;
  let hdMode = 'solo'; // 'solo' | 'multi'
  let hdmState = null;
  let hdmRoomId = 'main';
  let hdmRoomsMap = {};
  let hdmUnlockedRooms = new Set(['main']);
  let hdmTimer = null;
  let hdmBusy = false;
  let hdmPaidRound = 0;
  let hdmClaimedRound = 0;

  function hdmRoundStorageKey(kind) {
    return `royal_hdm_${kind}_${hdmRoomId}_${state.playerId}`;
  }
  function hdmGetPaidRound() {
    if (hdmPaidRound > 0) return hdmPaidRound;
    try { return Math.max(0, Math.floor(Number(localStorage.getItem(hdmRoundStorageKey('paid'))) || 0)); } catch { return 0; }
  }
  function hdmSetPaidRound(r) {
    hdmPaidRound = Math.max(0, Math.floor(Number(r) || 0));
    try { localStorage.setItem(hdmRoundStorageKey('paid'), String(hdmPaidRound)); } catch {}
  }
  function hdmGetClaimedRound() {
    if (hdmClaimedRound > 0) return hdmClaimedRound;
    try { return Math.max(0, Math.floor(Number(localStorage.getItem(hdmRoundStorageKey('claimed'))) || 0)); } catch { return 0; }
  }
  function hdmSetClaimedRound(r) {
    hdmClaimedRound = Math.max(0, Math.floor(Number(r) || 0));
    try { localStorage.setItem(hdmRoundStorageKey('claimed'), String(hdmClaimedRound)); } catch {}
  }

  function hdmRoomsUrl() {
    const fb = getFbBase();
    if (!fb) return '';
    return `${fb}/rooms/${encodeURIComponent(getRoom())}/tables/holdemRooms.json`;
  }

  function hdmUrl(rid = hdmRoomId) {
    const fb = getFbBase();
    if (!fb) return '';
    return `${fb}/rooms/${encodeURIComponent(getRoom())}/tables/holdemRooms/${encodeURIComponent(rid)}.json`;
  }

  async function hdmRefreshRooms() {
    const url = hdmRoomsUrl();
    if (!url) return;
    try {
      const res = await fetchWithTimeout(url);
      if (res.ok) {
        const data = (await res.json()) || {};
        hdmRoomsMap = (data && typeof data === 'object') ? data : {};
      }
    } catch {}
    renderHdmRooms();
  }

  function renderHdmRooms() {
    const box = $('hdmRoomList');
    if (!box) return;
    box.innerHTML = '';
    const now = Date.now();
    const entries = Object.entries(hdmRoomsMap || {}).filter(([id, rm]) => {
      if (!rm || typeof rm !== 'object') return false;
      const seats = hdmSeatsOf(rm);
      if (id === 'main' || id === hdmRoomId) return true;
      if (seats.length > 0) return true;
      return now - (rm.updatedAt || 0) < 60 * 60 * 1000;
    });
    if (!entries.some(([id]) => id === 'main')) {
      entries.unshift(['main', { roomName: '기본방', baseBet: 500, seats: [], hasPassword: false }]);
    }
    entries.forEach(([id, rm]) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'hdm-room-chip' + (id === hdmRoomId ? ' active' : '');
      const cnt = hdmSeatsOf(rm).length;
      const lock = rm.passHash ? '🔒 ' : '';
      const nm = rm.roomName || (id === 'main' ? '기본방' : id);
      const bb = fmtShortKo(rm.baseBet || 500);
      b.textContent = `${lock}${nm} · ${bb} (${cnt}/${HDM_MAX_SEATS})`;
      b.title = `${nm} · 기본 판돈 ${fmt(rm.baseBet || 500)} 칩${rm.passHash ? ' · 비밀번호 방' : ''}`;
      b.addEventListener('click', () => hdmSwitchRoom(id));
      box.appendChild(b);
    });
  }

  async function hdmSwitchRoom(targetId) {
    if (!targetId || targetId === hdmRoomId) return;
    if (hdmSeatsOf(hdmState).some((s) => s.id === state.playerId)) {
      toast('현재 방 좌석에서 먼저 나간 뒤 이동해주세요!', 'lose');
      return;
    }
    const rm = hdmRoomsMap[targetId];
    if (rm && rm.passHash && !hdmUnlockedRooms.has(targetId)) {
      const pw = prompt(`"${rm.roomName || targetId}" 방 비밀번호를 입력하세요.`);
      if (pw === null) return;
      const chk = await verifyPassword(targetId, pw, rm.passHash);
      if (!chk.ok) {
        toast('방 비밀번호가 일치하지 않습니다!', 'lose');
        return;
      }
      hdmUnlockedRooms.add(targetId);
    }
    hdmRoomId = targetId;
    hdmState = null;
    hdmPaidRound = 0;
    hdmClaimedRound = 0;
    renderHdmRooms();
    await hdmPoll();
  }

  async function hdmCreateRoom() {
    const rawName = ($('hdmNewRoomName')?.value || '').trim().slice(0, 14);
    const blind = parsePositiveAmt($('hdmNewRoomBlind')?.value, 100, 100000000000000, null);
    const rawPass = ($('hdmNewRoomPass')?.value || '').trim();
    if (!rawName) { toast('방 이름을 입력해주세요!', 'lose'); $('hdmNewRoomName')?.focus(); return; }
    if (!blind) { toast('기본 판돈은 100 ~ 1,000억 사이로 입력해주세요!', 'lose'); return; }
    if (hdmSeatsOf(hdmState).some((s) => s.id === state.playerId)) {
      toast('현재 방 좌석에서 먼저 나간 뒤 새 방을 만들어주세요!', 'lose');
      return;
    }
    const rid = 'rm_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 5);
    const passHash = rawPass ? await createPasswordHash(rid, rawPass) : '';
    const newSt = {
      roomName: rawName,
      passHash,
      phase: 'waiting',
      hostId: state.playerId,
      baseBet: blind,
      seats: [],
      board: [],
      shown: 0,
      pot: 0,
      currentBet: 0,
      turnIdx: -1,
      turnDeadline: 0,
      roundId: 0,
      lastResultText: '',
      updatedAt: Date.now(),
    };
    const url = hdmUrl(rid);
    if (!url) { toast('실시간 DB 연결이 필요합니다.', 'lose'); return; }
    try {
      const res = await fetchWithTimeout(url, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newSt),
      });
      if (!res.ok) throw new Error('create_fail');
      hdmRoomsMap[rid] = newSt;
      hdmUnlockedRooms.add(rid);
      hdmRoomId = rid;
      hdmState = newSt;
      if ($('hdmNewRoomName')) $('hdmNewRoomName').value = '';
      if ($('hdmNewRoomPass')) $('hdmNewRoomPass').value = '';
      $('hdmCreateBox')?.classList.add('hidden');
      renderHdmRooms();
      renderHoldemMulti();
      toast(`"${rawName}" 방이 생성되었습니다!${passHash ? ' 🔒' : ''}`, 'win');
      publishChat(`🂡 ${state.name}님이 홀덤 멀티 방 "${rawName}"(기본 ${fmtShortKo(blind)}${passHash ? ' · 🔒비번방' : ''})을 만들었습니다!`, 'sys');
    } catch {
      toast('방 생성 중 오류가 발생했습니다.', 'lose');
    }
  }

  function hdmSeatsOf(st) {
    return Array.isArray(st?.seats) ? st.seats.filter(Boolean) : [];
  }

  function hdmInHand(st) {
    return !!st && ['preflop', 'flop', 'turn', 'river'].includes(st.phase);
  }

  function hdmNextActiveIdx(seats, fromIdx) {
    if (!seats.length) return -1;
    for (let step = 1; step <= seats.length; step++) {
      const idx = (fromIdx + step) % seats.length;
      if (!seats[idx].folded && !seats[idx].allIn) return idx;
    }
    return -1;
  }

  function hdmSettle(st) {
    const seats = hdmSeatsOf(st);
    const alive = seats.filter((s) => !s.folded);
    const board = Array.isArray(st.board) ? st.board : [];
    const pot = Math.max(0, Math.floor(Number(st.pot) || 0));
    if (alive.length === 1) {
      const w = alive[0];
      seats.forEach((s) => {
        s.isWinner = s.id === w.id;
        s.payout = s.id === w.id ? pot : 0;
        s.handName = s.folded ? '폴드' : '기권승';
      });
      st.lastResultText = `🏆 ${w.name}님 승리! (상대 전원 폴드 · +${fmt(pot)} 칩)`;
    } else if (alive.length >= 2 && board.length >= 5) {
      const evalMap = new Map();
      let bestScore = null;
      alive.forEach((s) => {
        const ev = hdBestHand([...(s.hand || []), ...board.slice(0, 5)]) || { tier: 0, name: '하이카드', score: [0] };
        evalMap.set(s.id, ev);
        if (!bestScore || hdCompareScore(ev.score, bestScore) > 0) bestScore = ev.score;
      });
      // 사이드 팟(totalPut 기준 레이어 분배) 계산 — 소액 올인 시 초과분 자동 반환
      const totalPutSum = seats.reduce((acc, s) => acc + Math.max(0, Math.floor(Number(s.totalPut) || 0)), 0);
      const payouts = {};
      seats.forEach((s) => { payouts[s.id] = 0; });
      if (totalPutSum > 0 && Math.abs(totalPutSum - pot) <= Math.max(10, seats.length)) {
        const levels = [...new Set(seats.map((s) => Math.max(0, Math.floor(Number(s.totalPut) || 0))).filter((v) => v > 0))].sort((a, b) => a - b);
        let prevLvl = 0;
        levels.forEach((lvl) => {
          const slice = lvl - prevLvl;
          prevLvl = lvl;
          const contributors = seats.filter((s) => Math.max(0, Math.floor(Number(s.totalPut) || 0)) >= lvl);
          const layerPot = slice * contributors.length;
          const eligible = contributors.filter((s) => !s.folded);
          if (!eligible.length || layerPot <= 0) return;
          let layerBest = null;
          eligible.forEach((s) => {
            const ev = evalMap.get(s.id);
            if (!layerBest || hdCompareScore(ev.score, layerBest) > 0) layerBest = ev.score;
          });
          const layerWinners = eligible.filter((s) => hdCompareScore(evalMap.get(s.id).score, layerBest) === 0);
          const share = Math.floor(layerPot / layerWinners.length);
          const rem = layerPot - share * layerWinners.length;
          layerWinners.forEach((w, idx) => {
            payouts[w.id] = (payouts[w.id] || 0) + share + (idx === 0 ? rem : 0);
          });
        });
      } else {
        const winIds = alive.filter((s) => hdCompareScore(evalMap.get(s.id).score, bestScore) === 0).map((s) => s.id);
        const share = Math.floor(pot / Math.max(1, winIds.length));
        const rem = pot - share * winIds.length;
        winIds.forEach((id, idx) => {
          payouts[id] = share + (idx === 0 ? rem : 0);
        });
      }
      seats.forEach((s) => {
        const ev = evalMap.get(s.id);
        s.handName = ev ? ev.name : '폴드';
        s.payout = Math.max(0, Math.floor(payouts[s.id] || 0));
        s.isWinner = s.payout > 0;
      });
      const winners = seats.filter((s) => s.isWinner);
      if (winners.length === 1) {
        st.lastResultText = `🏆 ${winners[0].name}님 승리! (${winners[0].handName} · +${fmt(winners[0].payout)} 칩)`;
      } else {
        st.lastResultText = `🏆 ${winners.map((w) => `${w.name} +${fmt(w.payout)}`).join(' / ')}`;
      }
    } else {
      seats.forEach((s) => { s.isWinner = false; s.payout = 0; });
      st.lastResultText = '라운드 종료';
    }
    st.phase = 'showdown';
    st.shown = 5;
    st.turnIdx = -1;
    st.turnDeadline = 0;
    st.updatedAt = Date.now();
    return st;
  }

  function hdmAdvanceTurnOrStreet(st) {
    const seats = hdmSeatsOf(st);
    const alive = seats.filter((s) => !s.folded);
    if (alive.length <= 1) return hdmSettle(st);
    const canAct = alive.filter((s) => !s.allIn);
    const needAct = canAct.some((s) => !s.acted || (s.bet || 0) < (st.currentBet || 0));
    if (!needAct) {
      // 남은 액션 가능 인원이 1명 이하이고 이미 콜/체크 완료됐으면 쇼다운까지 바로 진행
      if (canAct.length <= 1) return hdmSettle(st);
      seats.forEach((s) => { s.acted = false; s.bet = 0; });
      st.currentBet = 0;
      const firstActive = hdmNextActiveIdx(seats, -1);
      if (firstActive < 0) return hdmSettle(st);
      if (st.phase === 'preflop') { st.phase = 'flop'; st.shown = 3; }
      else if (st.phase === 'flop') { st.phase = 'turn'; st.shown = 4; }
      else if (st.phase === 'turn') { st.phase = 'river'; st.shown = 5; }
      else if (st.phase === 'river') return hdmSettle(st);
      st.turnIdx = firstActive;
      st.turnDeadline = Date.now() + HDM_TURN_MS;
    } else {
      const nextIdx = hdmNextActiveIdx(seats, st.turnIdx);
      if (nextIdx < 0) return hdmSettle(st);
      st.turnIdx = nextIdx;
      st.turnDeadline = Date.now() + HDM_TURN_MS;
    }
    st.updatedAt = Date.now();
    return st;
  }

  function hdmSyncCurrentRoomChip(st) {
    if (!st || !hdmRoomId) return;
    const prev = hdmRoomsMap[hdmRoomId];
    const sigOf = (rm) => rm
      ? `${rm.roomName || ''}|${rm.baseBet || 0}|${rm.passHash ? 1 : 0}|${hdmSeatsOf(rm).length}`
      : '';
    hdmRoomsMap[hdmRoomId] = st;
    if (sigOf(prev) !== sigOf(st)) renderHdmRooms();
  }

  async function hdmPush(st) {
    const url = hdmUrl();
    if (!url) return false;
    try {
      const res = await fetchWithTimeout(url, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(st),
      });
      if (res.ok) {
        hdmState = st;
        hdmSyncCurrentRoomChip(st);
        renderHoldemMulti();
        return true;
      }
    } catch {}
    return false;
  }

  async function hdmPoll() {
    if (hdMode !== 'multi' || activeGameTab !== 'holdem' || inLobby || hdmBusy) return;
    const url = hdmUrl();
    if (!url) { renderHoldemMulti(); return; }
    try {
      const res = await fetchWithTimeout(url);
      if (!res.ok) return;
      const data = await res.json();
      if (hdmBusy) return;
      hdmState = data || null;
      if (hdmState) hdmSyncCurrentRoomChip(hdmState);
      let chipsChanged = false;
      if (hdmState) {
        const seats = hdmSeatsOf(hdmState);
        const me = seats.find((s) => s.id === state.playerId);
        const roundId = Number(hdmState.roundId) || 0;
        const base = Number(hdmState.baseBet) || 500;
        // 라운드 시작 시 자동 참가비(앤티) 1회만 차감 (새로고침 중복 방지)
        if (me && hdmInHand(hdmState) && roundId > 0 && hdmGetPaidRound() !== roundId && Array.isArray(me.hand) && me.hand.length === 2) {
          const ante = Math.min(base, Math.max(0, Math.floor(state.chips || 0)));
          if (ante > 0) {
            state.chips -= ante;
            addWager(ante);
            saveState();
            chipsChanged = true;
          }
          hdmSetPaidRound(roundId);
        }
        // 쇼다운 시 우승금 1회만 수령 (새로고침 중복 방지)
        if (me && hdmState.phase === 'showdown' && roundId > 0 && hdmGetClaimedRound() !== roundId) {
          const pay = Math.max(0, Math.floor(Number(me.payout) || 0));
          hdmSetClaimedRound(roundId);
          if (pay > 0) {
            state.chips += pay;
            state.winStreak = (state.winStreak || 0) + 1;
            sfxBigWin();
            toast(`🏆 홀덤 멀티 승리! +${fmt(pay)} 칩`, 'win');
            saveState();
            chipsChanged = true;
          } else if (me.handName !== '폴드') {
            state.winStreak = 0;
          }
        }
        // 턴 타임아웃 자동 체크/폴드 (호스트 또는 본인)
        if (hdmInHand(hdmState) && !hdmBusy && hdmState.turnDeadline && Date.now() > hdmState.turnDeadline) {
          const curSeat = seats[hdmState.turnIdx];
          if (curSeat && (curSeat.id === state.playerId || hdmState.hostId === state.playerId)) {
            const needCall = (hdmState.currentBet || 0) > (curSeat.bet || 0);
            await hdmAct(needCall ? 'fold' : 'call', true);
            return;
          }
        }
      }
      if (chipsChanged) updateHeader();
      renderHoldemMulti();
    } catch {}
  }

  function hdmSetMode(mode) {
    hdMode = mode;
    $('hdModeSoloBtn').classList.toggle('active', mode === 'solo');
    $('hdModeMultiBtn').classList.toggle('active', mode === 'multi');
    $('hdSoloWrap').classList.toggle('hidden', mode !== 'solo');
    $('hdMultiWrap').classList.toggle('hidden', mode !== 'multi');
    $('chipRack').classList.toggle('hidden', mode === 'multi' || activeGameTab === 'slots');
    if (mode === 'multi') {
      hdmRefreshRooms();
      hdmPoll();
      if (!hdmTimer) hdmTimer = setInterval(hdmPoll, 1500);
    } else if (hdmTimer) {
      clearInterval(hdmTimer);
      hdmTimer = null;
    }
    renderHoldemMulti();
  }

  function renderHoldemMulti() {
    if (!$('hdmSeats')) return;
    const url = hdmUrl();
    const st = hdmState;
    const seats = hdmSeatsOf(st);
    const meIdx = seats.findIndex((s) => s.id === state.playerId);
    const me = meIdx >= 0 ? seats[meIdx] : null;
    const inHand = hdmInHand(st);
    const isShowdown = st?.phase === 'showdown';
    const isHost = !st || !seats.length || st.hostId === state.playerId || !seats.some((s) => s.id === st.hostId);
    const base = (st && seats.length > 0 && Number(st.baseBet)) ? Number(st.baseBet) : (parsePositiveAmt($('hdmBlindInput')?.value, 100, 100000000000000, 500) || 500);

    if ($('hdmRoomTitleBadge')) {
      const rnm = st?.roomName || (hdmRoomId === 'main' ? '기본방' : hdmRoomId);
      $('hdmRoomTitleBadge').textContent = `${st?.passHash ? '🔒 ' : ''}${rnm}`;
    }
    $('hdmSeatCount').textContent = `${seats.length}/${HDM_MAX_SEATS}명`;
    const blindInp = $('hdmBlindInput');
    if (blindInp) {
      if (seats.length > 0 && st?.baseBet && document.activeElement !== blindInp) blindInp.value = String(st.baseBet);
      blindInp.disabled = inHand || !isHost;
    }
    if ($('hdmBlindApplyBtn')) $('hdmBlindApplyBtn').disabled = inHand || !isHost;

    $('hdmJoinBtn').classList.toggle('hidden', !!me || !url);
    $('hdmJoinBtn').disabled = inHand || seats.length >= HDM_MAX_SEATS || state.chips < base || hdmBusy;
    $('hdmLeaveBtn').classList.toggle('hidden', !me);
    $('hdmStartBtn').classList.toggle('hidden', !(me && isHost && !inHand));
    $('hdmStartBtn').disabled = seats.length < 2 || hdmBusy;
    $('hdmStartBtn').textContent = isShowdown ? '다음 판 시작' : '게임 시작';

    const stageLabels = { waiting: 'WAITING', preflop: 'PREFLOP', flop: 'FLOP', turn: 'TURN', river: 'RIVER', showdown: 'SHOWDOWN' };
    $('hdmStageBadge').textContent = stageLabels[st?.phase || 'waiting'] || 'WAITING';
    $('hdmPotDisplay').textContent = fmt(st?.pot || 0);
    if (inHand && st?.turnDeadline) {
      const rem = Math.max(0, Math.ceil((st.turnDeadline - Date.now()) / 1000));
      $('hdmTimerBadge').textContent = `${rem}s`;
    } else {
      $('hdmTimerBadge').textContent = '';
    }

    const seatBox = $('hdmSeats');
    const seatSig = seats.map((s, idx) => {
      const isTurn = inHand && st.turnIdx === idx;
      const cardText = (isShowdown && !s.folded && Array.isArray(s.hand) && s.hand.length === 2)
        ? `${s.hand.map((c) => c.rank + c.suit).join(' ')} (${s.handName || ''})`
        : s.folded ? '폴드' : (isTurn ? '턴 진행 중' : '');
      return `${s.id}:${s.name}:${s.bet || 0}:${s.totalPut || 0}:${s.allIn ? 1 : 0}:${s.folded ? 1 : 0}:${isTurn ? 1 : 0}:${isShowdown && s.isWinner ? 1 : 0}:${s.id === st?.hostId ? 1 : 0}:${cardText}`;
    }).join('|');
    if (seatBox.dataset.seatSig !== seatSig) {
      seatBox.dataset.seatSig = seatSig;
      seatBox.innerHTML = '';
      seats.forEach((s, idx) => {
        const card = document.createElement('div');
        const isTurn = inHand && st.turnIdx === idx;
        card.className = 'hdm-seat' + (isTurn ? ' turn' : '') + (s.folded ? ' folded' : '') + (isShowdown && s.isWinner ? ' winner' : '');
        const cardText = (isShowdown && !s.folded && Array.isArray(s.hand) && s.hand.length === 2)
          ? `${s.hand.map((c) => c.rank + c.suit).join(' ')} (${s.handName || ''})`
          : s.folded ? '폴드' : (s.allIn ? 'ALL-IN' : (isTurn ? '턴 진행 중' : ''));
        const seatLook = s.id === state.playerId
          ? ((state.charLook && state.charUseLook !== false) ? state.charLook : null)
          : (remotePlayers.get(s.id)?.charLook || null);
        const curBet = Math.max(0, Math.floor(Number(s.bet) || 0));
        const totPut = Math.max(curBet, Math.floor(Number(s.totalPut) || 0));
        const betLabel = curBet > 0 && totPut > curBet
          ? `이번 ${fmt(curBet)} · 누적 ${fmt(totPut)}`
          : (totPut > 0 ? `누적 ${fmt(totPut)}` : `베팅 ${fmt(curBet)}`);
        card.innerHTML = `
          <div class="hdm-seat-top">${seatLook ? `<span class="char-av-svg" style="width:20px;height:20px;">${renderCharacterSvg(seatLook)}</span>` : `<span>${escapeHtml(s.avatar || '🎩')}</span>`}<span>${escapeHtml(s.name)}${s.id === state.playerId ? ' (나)' : ''}</span></div>
          <div class="hdm-seat-sub">${s.id === st.hostId ? '👑 방장 · ' : ''}${betLabel}</div>
          ${cardText ? `<div class="hdm-seat-cards">${escapeHtml(cardText)}</div>` : ''}
        `;
        seatBox.appendChild(card);
      });
    }

    const board = Array.isArray(st?.board) ? st.board.slice(0, st?.shown || 0) : [];
    hdRenderCards($('hdmBoardHand'), board, 5, false);
    hdRenderCards($('hdmMyHand'), me?.hand || [], 2, false);
    if (me?.hand?.length === 2 && board.length >= 3) {
      const ev = hdBestHand([...me.hand, ...board]);
      $('hdmMyTag').textContent = ev ? ev.name : '';
    } else {
      $('hdmMyTag').textContent = me?.handName || '';
    }

    const statusEl = $('hdmStatus');
    if (!url) {
      statusEl.className = 'result-strip lose';
      statusEl.textContent = '실시간 DB 연결이 없어 멀티 모드를 사용할 수 없습니다.';
    } else if (isShowdown && st?.lastResultText) {
      statusEl.className = 'result-strip win';
      statusEl.textContent = st.lastResultText;
    } else if (inHand) {
      const cur = seats[st.turnIdx];
      statusEl.className = 'result-strip';
      const actionNote = st.lastActionText ? `[${st.lastActionText}] ` : '';
      statusEl.textContent = cur
        ? (cur.id === state.playerId
            ? `${actionNote}내 차례입니다! 폴드 / 체크·콜 / 레이즈를 선택하세요.`
            : `${actionNote}${cur.name}님의 차례입니다...`)
        : '게임 진행 중...';
    } else {
      statusEl.className = 'result-strip';
      statusEl.textContent = seats.length < 2
        ? '자리에 앉아 친구를 기다리세요! (2명 이상 시작 가능)'
        : '방장이 [게임 시작]을 누르면 시작됩니다!';
    }

    const myTurn = !!(inHand && me && !me.folded && st.turnIdx === meIdx && !hdmBusy);
    const toCall = myTurn ? Math.max(0, (st.currentBet || 0) - (me.bet || 0)) : 0;
    $('hdmFoldBtn').disabled = !myTurn || toCall === 0;
    $('hdmFoldBtn').title = toCall === 0 ? '체크가 무료일 때는 폴드할 수 없습니다.' : '베팅 포기';
    $('hdmCallBtn').disabled = !myTurn || state.chips < toCall;
    $('hdmCallBtn').textContent = toCall > 0 ? `콜 (${fmt(toCall)})` : '체크';
    const customRaise = parsePositiveAmt($('hdmRaiseInput')?.value, 1, 100000000000000, base) || base;
    if ($('hdmRaiseInput')) {
      $('hdmRaiseInput').disabled = !myTurn;
      $('hdmRaiseInput').placeholder = `기본 ${fmt(base)}`;
    }
    $('hdmRaiseBtn').disabled = !myTurn || state.chips < (toCall + customRaise);
    $('hdmRaiseBtn').textContent = toCall > 0 ? `레이즈 (${fmt(toCall + customRaise)})` : `레이즈 (+${fmt(customRaise)})`;
    const halfRem = Math.max(0, Math.floor((state.chips - toCall) / 2));
    if ($('hdmHalfBtn')) {
      $('hdmHalfBtn').disabled = !myTurn || state.chips <= toCall || halfRem < 1;
      $('hdmHalfBtn').textContent = (myTurn && halfRem > 0) ? `절반 (+${fmtShortKo(halfRem)})` : '절반';
    }
    if ($('hdmAllInBtn')) {
      $('hdmAllInBtn').disabled = !myTurn || state.chips <= 0;
      $('hdmAllInBtn').textContent = (myTurn && state.chips > 0) ? `ALL-IN (${fmtShortKo(state.chips)})` : 'ALL-IN';
    }
  }

  async function hdmJoin() {
    if (hdmBusy || !hdmUrl()) return;
    hdmBusy = true;
    try {
      // 동시 입장 시 기존 좌석 덮어쓰기 방지를 위해 최신 상태 재조회
      try {
        const freshRes = await fetchWithTimeout(hdmUrl());
        if (freshRes.ok) {
          const fresh = await freshRes.json();
          if (fresh) hdmState = fresh;
        }
      } catch {}
      const base = parsePositiveAmt($('hdmBlindInput')?.value, 100, 100000000000000, 500) || 500;
      const st = hdmState && !hdmInHand(hdmState)
        ? { ...hdmState, seats: [...hdmSeatsOf(hdmState)] }
        : { roomName: hdmState?.roomName || (hdmRoomId === 'main' ? '기본방' : hdmRoomId), passHash: hdmState?.passHash || '', phase: 'waiting', hostId: state.playerId, baseBet: base, seats: [], board: [], shown: 0, pot: 0, currentBet: 0, turnIdx: -1, turnDeadline: 0, roundId: hdmState?.roundId || 0, lastResultText: '' };
      if (st.seats.length === 0) st.baseBet = base;
      if (st.seats.length >= HDM_MAX_SEATS) { toast('자리가 가득 찼습니다!', 'lose'); return; }
      if (state.chips < (st.baseBet || base)) { toast(`최소 ${fmt(st.baseBet || base)} 칩이 필요합니다!`, 'lose'); return; }
      if (!st.seats.some((s) => s.id === state.playerId)) {
        st.seats.push({ id: state.playerId, name: state.name, avatar: state.avatar, hand: [], bet: 0, folded: false, acted: false, payout: 0, handName: '', isWinner: false, lastSeen: Date.now() });
      }
      if (!st.hostId || !st.seats.some((s) => s.id === st.hostId)) st.hostId = state.playerId;
      st.updatedAt = Date.now();
      await hdmPush(st);
      sfxClick();
    } finally {
      hdmBusy = false;
      renderHoldemMulti();
    }
  }

  async function hdmLeave() {
    if (hdmBusy || !hdmState) return;
    hdmBusy = true;
    try {
      // 동시 퇴장/액션 충돌 방지
      try {
        const freshRes = await fetchWithTimeout(hdmUrl());
        if (freshRes.ok) {
          const fresh = await freshRes.json();
          if (fresh) hdmState = fresh;
        }
      } catch {}
      if (!hdmState) return;
      const st = { ...hdmState, seats: hdmSeatsOf(hdmState).map((s) => ({ ...s })) };
      const idx = st.seats.findIndex((s) => s.id === state.playerId);
      if (idx < 0) return;
      if (hdmInHand(st)) {
        st.seats[idx].folded = true;
        st.seats[idx].acted = true;
        if (st.turnIdx === idx) hdmAdvanceTurnOrStreet(st);
      } else {
        st.seats.splice(idx, 1);
      }
      if (st.hostId === state.playerId) st.hostId = st.seats[0]?.id || '';
      if (!st.seats.length) {
        st.phase = 'waiting';
        st.board = [];
        st.shown = 0;
        st.pot = 0;
        st.currentBet = 0;
        st.turnIdx = -1;
      }
      st.updatedAt = Date.now();
      await hdmPush(st);
      sfxClick();
    } finally {
      hdmBusy = false;
      renderHoldemMulti();
    }
  }

  async function hdmStart() {
    if (hdmBusy || !hdmState) return;
    const seats = hdmSeatsOf(hdmState);
    if (seats.length < 2) { toast('최소 2명이 앉아야 시작할 수 있습니다!', 'lose'); return; }
    hdmBusy = true;
    try {
      const base = parsePositiveAmt($('hdmBlindInput')?.value, 100, 100000000000000, null) || Number(hdmState.baseBet) || 500;
      const deck = createDeck(1);
      const nextSeats = seats.map((s) => ({
        ...s,
        hand: [deck.pop(), deck.pop()],
        bet: 0,
        totalPut: base,
        allIn: false,
        folded: false,
        acted: false,
        payout: 0,
        handName: '',
        isWinner: false,
        lastSeen: Date.now(),
      }));
      const nextRound = (Number(hdmState.roundId) || 0) + 1;
      const prevPaidRound = hdmGetPaidRound();
      hdmSetPaidRound(nextRound);
      const st = {
        roomName: hdmState.roomName || (hdmRoomId === 'main' ? '기본방' : hdmRoomId),
        passHash: hdmState.passHash || '',
        phase: 'preflop',
        hostId: hdmState.hostId || state.playerId,
        baseBet: base,
        roundId: nextRound,
        seats: nextSeats,
        board: [deck.pop(), deck.pop(), deck.pop(), deck.pop(), deck.pop()],
        shown: 0,
        pot: base * nextSeats.length,
        currentBet: 0,
        turnIdx: 0,
        turnDeadline: Date.now() + HDM_TURN_MS,
        lastResultText: '',
        lastActionText: `${state.name}님 딜 시작`,
        updatedAt: Date.now(),
      };
      const pushed = await hdmPush(st);
      if (!pushed) {
        hdmSetPaidRound(prevPaidRound);
        toast('네트워크 오류로 게임 시작에 실패했습니다.', 'lose');
        return;
      }
      const myAnte = Math.min(base, Math.max(0, Math.floor(state.chips || 0)));
      if (myAnte > 0) {
        state.chips -= myAnte;
        addWager(myAnte);
        saveState();
        updateHeader();
      }
      sfxCard();
      publishChat(`🂡 홀덤 멀티 #${nextRound}판 시작! (기본 판돈 ${fmt(base)} 칩)`, 'sys');
    } finally {
      hdmBusy = false;
      renderHoldemMulti();
    }
  }

  async function hdmAct(action, isTimeout = false) {
    if (hdmBusy || !hdmState || !hdmInHand(hdmState)) return;
    hdmBusy = true;
    try {
      // 액션 직전 최신 상태 재조회로 충돌 방지
      const url = hdmUrl();
      if (url) {
        try {
          const freshRes = await fetchWithTimeout(url);
          if (freshRes.ok) {
            const fresh = await freshRes.json();
            if (fresh) hdmState = fresh;
          }
        } catch {}
      }
      if (!hdmState || !hdmInHand(hdmState)) return;
      const st = { ...hdmState, seats: hdmSeatsOf(hdmState).map((s) => ({ ...s })) };
      const idx = st.turnIdx;
      const actor = st.seats[idx];
      if (!actor || (!isTimeout && actor.id !== state.playerId)) return;
      const base = Number(st.baseBet) || 500;
      const toCall = Math.max(0, (st.currentBet || 0) - (actor.bet || 0));
      let chargeAmt = 0;

      if (action === 'fold') {
        actor.folded = true;
        actor.acted = true;
        st.lastActionText = `${actor.name}님 폴드`;
      } else if (action === 'call') {
        if (!isTimeout && toCall > 0) {
          if (state.chips < toCall) { toast('칩이 부족합니다!', 'lose'); return; }
          chargeAmt = toCall;
        }
        actor.bet = (actor.bet || 0) + toCall;
        actor.totalPut = (actor.totalPut || 0) + toCall;
        st.pot = (st.pot || 0) + toCall;
        actor.acted = true;
        st.lastActionText = toCall > 0 ? `${actor.name}님 콜 (${fmt(toCall)})` : `${actor.name}님 체크`;
      } else if (action === 'raise' || action === 'half' || action === 'allin') {
        if (action === 'allin') {
          if (state.chips <= 0) { toast('올인할 칩이 없습니다!', 'lose'); return; }
          const pay = Math.floor(state.chips);
          chargeAmt = pay;
          actor.bet = (actor.bet || 0) + pay;
          actor.totalPut = (actor.totalPut || 0) + pay;
          actor.allIn = true;
          st.pot = (st.pot || 0) + pay;
          if (actor.bet > (st.currentBet || 0)) {
            st.currentBet = actor.bet;
            st.seats.forEach((s) => { if (s.id !== actor.id && !s.folded && !s.allIn) s.acted = false; });
          }
          actor.acted = true;
          st.lastActionText = `${actor.name}님 🔥 ALL-IN! (${fmt(pay)})`;
        } else {
          const raiseBy = action === 'half'
            ? Math.floor((state.chips - toCall) / 2)
            : parsePositiveAmt($('hdmRaiseInput')?.value, 1, 100000000000000, base);
          if (!raiseBy || raiseBy < 1) { toast('올바른 레이즈 금액을 입력하세요!', 'lose'); return; }
          const pay = toCall + raiseBy;
          if (state.chips < pay) { toast(`레이즈하려면 ${fmt(pay)} 칩이 필요합니다!`, 'lose'); return; }
          chargeAmt = pay;
          actor.bet = (actor.bet || 0) + pay;
          actor.totalPut = (actor.totalPut || 0) + pay;
          st.currentBet = actor.bet;
          st.pot = (st.pot || 0) + pay;
          st.seats.forEach((s) => { if (s.id !== actor.id && !s.folded && !s.allIn) s.acted = false; });
          actor.acted = true;
          st.lastActionText = action === 'half'
            ? `${actor.name}님 절반 레이즈 (+${fmt(raiseBy)})`
            : `${actor.name}님 레이즈 (+${fmt(raiseBy)})`;
          if ($('hdmRaiseInput')) $('hdmRaiseInput').value = '';
        }
      }
      hdmAdvanceTurnOrStreet(st);
      const ok = await hdmPush(st);
      if (!ok) {
        toast('네트워크 오류로 액션이 취소되었습니다. 다시 시도해주세요.', 'lose');
        return;
      }
      if (chargeAmt > 0) {
        state.chips -= chargeAmt;
        addWager(chargeAmt);
        saveState();
        updateHeader();
      }
      if (action === 'fold' && !isTimeout) sfxLose();
      else if (action === 'call' && !isTimeout) sfxClick();
      else if (action === 'raise' || action === 'half' || action === 'allin') sfxChip();
    } finally {
      hdmBusy = false;
      renderHoldemMulti();
    }
  }

  // =========================================================
  // 🚀 VVIP 골든 로켓 (크래시) & 💎 다이아 마인 (5×5 지뢰찾기)
  // =========================================================
  let crRunning = false;
  let crBet = 0;
  let crMult = 1;
  let crCrashAt = 1;
  let crStartAt = 0;
  let crRaf = null;
  let crHistory = [];
  let crLastTick = 0;

  function drawCrashGraph(mult, status = 'idle') {
    const cv = $('crCanvas');
    if (!cv) return;
    const ctx = cv.getContext('2d');
    const w = cv.width, h = cv.height;
    ctx.clearRect(0, 0, w, h);

    // 은은한 그리드
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 5; i++) {
      const y = (h * i) / 5;
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }

    const padX = 28, padY = 28;
    const prog = Math.min(1, Math.log(Math.max(1, mult)) / Math.log(25));
    const endX = padX + (w - padX * 2) * Math.max(0.03, prog);
    const endY = h - padY - (h - padY * 2) * Math.pow(prog, 0.85);
    const lineCol = status === 'crashed' ? '#fb7185' : (status === 'cashed' ? '#34d399' : '#fde047');

    // 곡선 채우기
    const grad = ctx.createLinearGradient(0, endY, 0, h - padY);
    grad.addColorStop(0, status === 'crashed' ? 'rgba(244,63,94,0.34)' : (status === 'cashed' ? 'rgba(16,185,129,0.34)' : 'rgba(253,224,71,0.3)'));
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(padX, h - padY);
    ctx.quadraticCurveTo(padX + (endX - padX) * 0.55, h - padY, endX, endY);
    ctx.lineTo(endX, h - padY);
    ctx.closePath();
    ctx.fill();

    // 곡선 선
    ctx.strokeStyle = lineCol;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(padX, h - padY);
    ctx.quadraticCurveTo(padX + (endX - padX) * 0.55, h - padY, endX, endY);
    ctx.stroke();

    // 로켓 / 폭발 아이콘
    ctx.font = '28px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(status === 'crashed' ? '💥' : (status === 'cashed' ? '💰' : '🚀'), endX, endY - 12);

    const ov = $('crMultDisplay');
    if (ov) {
      ov.textContent = `${mult.toFixed(2)}x`;
      ov.classList.toggle('crashed', status === 'crashed');
      ov.classList.toggle('cashed', status === 'cashed');
    }
  }

  function renderCrHistory() {
    const el = $('crHistory');
    if (!el) return;
    el.innerHTML = crHistory.slice(-12).reverse().map((it) =>
      `<span class="vw-hist-pill ${it.win ? 'win' : 'lose'}">${it.mult.toFixed(2)}x</span>`
    ).join('');
  }

  function finishCrash(crashed, payoutMult) {
    crRunning = false;
    if (crRaf) { cancelAnimationFrame(crRaf); crRaf = null; }
    $('crLaunchBtn')?.classList.remove('hidden');
    $('crCashoutBtn')?.classList.add('hidden');
    const resEl = $('crResult');
    if (crashed) {
      state.winStreak = 0;
      crHistory.push({ win: false, mult: crCrashAt });
      drawCrashGraph(crCrashAt, 'crashed');
      if (resEl) { resEl.className = 'result-strip lose'; resEl.textContent = `💥 ${crCrashAt.toFixed(2)}x 폭발! -${fmt(crBet)} 칩`; }
      screenShake();
      sfxLose();
    } else {
      const payout = Math.floor(crBet * payoutMult);
      state.chips += payout;
      state.winStreak = (state.winStreak || 0) + 1;
      crHistory.push({ win: true, mult: payoutMult });
      drawCrashGraph(payoutMult, 'cashed');
      if (resEl) { resEl.className = 'result-strip win'; resEl.textContent = `💰 ${payoutMult.toFixed(2)}x 캐시아웃! +${fmt(payout)} 칩 (폭발점: ${crCrashAt.toFixed(2)}x)`; }
      if (payoutMult >= 5 || payout >= 1000000000) {
        showBigWin(`ROCKET ${payoutMult.toFixed(2)}x!`, `+${fmt(payout)} 칩`);
        publishChat(`🚀 [골든 로켓] ${state.name}님이 ${payoutMult.toFixed(2)}x 탈출! +${fmt(payout)} 칩!!`, 'win');
      } else {
        sfxWin();
      }
    }
    renderCrHistory();
    saveState();
    updateHeader();
  }

  function launchRocket() {
    if (crRunning) return;
    if ((state.chips + (state.bankBalance || 0)) < VIP_WHEEL_MIN_WEALTH) {
      toast('👑 VVIP 룸은 총자산 100억 이상만 이용 가능합니다!', 'lose'); return;
    }
    const maxBet = Math.max(VIP_WHEEL_MIN_BET, Math.floor(state.chips || 0));
    const bet = parsePositiveAmt($('crBetInput')?.value, VIP_WHEEL_MIN_BET, maxBet, null);
    if (!bet) { toast(`베팅 금액은 1억 ~ ${fmt(state.chips || 0)} 칩 사이로 입력하세요.`, 'lose'); return; }
    if (state.chips < bet) { toast('지갑 칩이 부족합니다!', 'lose'); return; }
    const autoRaw = Number($('crAutoInput')?.value || 0);
    const autoTarget = (Number.isFinite(autoRaw) && autoRaw >= 1.1) ? Math.min(100, autoRaw) : 0;

    state.chips -= bet;
    addWager(bet);
    saveState();
    updateHeader();

    crBet = bet;
    crMult = 1.00;
    const r = Math.random();
    crCrashAt = r < 0.04 ? 1.00 : Math.min(100, Math.floor((0.96 / (1 - r)) * 100) / 100);
    crStartAt = performance.now();
    crLastTick = 0;
    crRunning = true;
    $('crLaunchBtn')?.classList.add('hidden');
    $('crCashoutBtn')?.classList.remove('hidden');
    const resEl = $('crResult');
    if (resEl) { resEl.className = 'result-strip'; resEl.textContent = `🚀 비행 중! 언제 터질지 모릅니다...`; }

    function step(now) {
      if (!crRunning) return;
      const elapsedSec = (now - crStartAt) / 1000;
      crMult = Math.max(1.00, Math.floor(Math.exp(elapsedSec * 0.28) * 100) / 100);
      if (now - crLastTick > 180) { crLastTick = now; sfxTick(); }
      const cBtn = $('crCashoutBtn');
      if (cBtn) cBtn.textContent = `💰 캐시아웃 (+${fmtShortKo(Math.floor(crBet * crMult))})`;
      if (crMult >= crCrashAt) {
        finishCrash(true, crCrashAt);
        return;
      }
      if (autoTarget > 0 && crMult >= autoTarget) {
        finishCrash(false, autoTarget);
        return;
      }
      drawCrashGraph(crMult, 'flying');
      crRaf = requestAnimationFrame(step);
    }
    crRaf = requestAnimationFrame(step);
  }

  // 💎 VVIP 다이아 마인 (5×5)
  let mnMineCount = 5;
  let mnActive = false;
  let mnBet = 0;
  let mnMines = new Set();
  let mnOpened = new Set();
  let mnRevealedAll = false;

  function mnCalcMult(openedCount, mines) {
    if (openedCount <= 0) return 1.00;
    let prob = 1;
    for (let i = 0; i < openedCount; i++) {
      prob *= (25 - mines - i) / (25 - i);
    }
    return Math.max(1.01, Math.floor((0.96 / prob) * 100) / 100);
  }

  function renderMines() {
    const grid = $('mnGrid');
    if (!grid) return;
    grid.innerHTML = '';
    for (let i = 0; i < 25; i++) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'mn-tile';
      const isMine = mnMines.has(i);
      const isOpen = mnOpened.has(i);
      if (isOpen) {
        if (isMine) { b.classList.add('boom'); b.textContent = '💥'; }
        else { b.classList.add('gem'); b.textContent = '💎'; }
        b.disabled = true;
      } else if (mnRevealedAll) {
        b.disabled = true;
        if (isMine) { b.classList.add('boom', 'dim'); b.textContent = '💣'; }
        else { b.classList.add('dim'); b.textContent = '💎'; }
      } else {
        b.textContent = mnActive ? '?' : '';
        b.disabled = !mnActive;
        if (mnActive) b.addEventListener('click', () => pickMineTile(i));
      }
      grid.appendChild(b);
    }
    const curMult = mnCalcMult(mnOpened.size, mnMineCount);
    const nextMult = mnOpened.size < (25 - mnMineCount) ? mnCalcMult(mnOpened.size + 1, mnMineCount) : curMult;
    if ($('mnMultDisplay')) $('mnMultDisplay').textContent = `x${curMult.toFixed(2)}`;
    if ($('mnNextDisplay')) $('mnNextDisplay').textContent = mnActive ? `x${nextMult.toFixed(2)}` : '-';
    if ($('mnCashoutBtn')) {
      $('mnCashoutBtn').classList.toggle('hidden', !mnActive);
      $('mnCashoutBtn').disabled = mnOpened.size <= 0;
      $('mnCashoutBtn').textContent = mnOpened.size > 0
        ? `💰 익절 (+${fmtShortKo(Math.floor(mnBet * curMult))})`
        : '💰 익절하기 (1칸 이상 오픈)';
    }
    $('mnStartBtn')?.classList.toggle('hidden', mnActive);
  }

  function startMines() {
    if (mnActive) return;
    if ((state.chips + (state.bankBalance || 0)) < VIP_WHEEL_MIN_WEALTH) {
      toast('👑 VVIP 룸은 총자산 100억 이상만 이용 가능합니다!', 'lose'); return;
    }
    const maxBet = Math.max(VIP_WHEEL_MIN_BET, Math.floor(state.chips || 0));
    const bet = parsePositiveAmt($('mnBetInput')?.value, VIP_WHEEL_MIN_BET, maxBet, null);
    if (!bet) { toast(`베팅 금액은 1억 ~ ${fmt(state.chips || 0)} 칩 사이로 입력하세요.`, 'lose'); return; }
    if (state.chips < bet) { toast('지갑 칩이 부족합니다!', 'lose'); return; }
    state.chips -= bet;
    addWager(bet);
    saveState();
    updateHeader();

    mnBet = bet;
    mnActive = true;
    mnRevealedAll = false;
    mnOpened = new Set();
    mnMines = new Set();
    while (mnMines.size < mnMineCount) mnMines.add(Math.floor(Math.random() * 25));
    const resEl = $('mnResult');
    if (resEl) { resEl.className = 'result-strip'; resEl.textContent = `💎 지뢰 ${mnMineCount}개 배치! 칸을 클릭하세요.`; }
    renderMines();
  }

  function cashoutMines() {
    if (!mnActive || mnOpened.size <= 0) return;
    const mult = mnCalcMult(mnOpened.size, mnMineCount);
    const payout = Math.floor(mnBet * mult);
    mnActive = false;
    mnRevealedAll = true;
    state.chips += payout;
    state.winStreak = (state.winStreak || 0) + 1;
    const resEl = $('mnResult');
    if (resEl) { resEl.className = 'result-strip win'; resEl.textContent = `💰 x${mult.toFixed(2)} 익절! +${fmt(payout)} 칩!`; }
    if (mult >= 5 || payout >= 1000000000) {
      showBigWin(`MINES x${mult.toFixed(2)}!`, `+${fmt(payout)} 칩`);
      publishChat(`💎 [다이아 마인] ${state.name}님이 x${mult.toFixed(2)} 익절! +${fmt(payout)} 칩!!`, 'win');
    } else {
      sfxWin();
    }
    renderMines();
    saveState();
    updateHeader();
  }

  function pickMineTile(idx) {
    if (!mnActive || mnOpened.has(idx)) return;
    mnOpened.add(idx);
    if (mnMines.has(idx)) {
      mnActive = false;
      mnRevealedAll = true;
      state.winStreak = 0;
      const resEl = $('mnResult');
      if (resEl) { resEl.className = 'result-strip lose'; resEl.textContent = `💥 지뢰 폭발! -${fmt(mnBet)} 칩`; }
      screenShake();
      sfxLose();
      renderMines();
      saveState();
      updateHeader();
      return;
    }
    sfxChip();
    if (mnOpened.size >= 25 - mnMineCount) {
      cashoutMines();
      return;
    }
    renderMines();
  }

  // =========================================================
  // 👑 VVIP 다이아 럭키휠 (총자산 100억+ 전용 하이롤러)
  // =========================================================
  const VW_TIERS = {
    x2:  { label: 'x2',  mult: 2,  chance: 0.48,  color: '#10b981' },
    x5:  { label: 'x5',  mult: 5,  chance: 0.19,  color: '#38bdf8' },
    x10: { label: 'x10', mult: 10, chance: 0.095, color: '#f59e0b' },
    x50: { label: 'x50', mult: 50, chance: 0.018, color: '#ec4899' },
  };
  let vwTier = 'x2';
  let vwAngle = 0;
  let vwSpinning = false;
  let vwHistory = [];

  function drawVipWheel() {
    const cv = $('vwCanvas');
    if (!cv) return;
    const ctx = cv.getContext('2d');
    const w = cv.width, h = cv.height, cx = w / 2, cy = h / 2, r = w * 0.46;
    const t = VW_TIERS[vwTier] || VW_TIERS.x2;
    ctx.clearRect(0, 0, w, h);

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(vwAngle);

    // 꽝 영역 (전체 원)
    ctx.fillStyle = '#181326';
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    // 얇은 분할선 24개
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 24; i++) {
      const a = (Math.PI * 2 * i) / 24;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      ctx.stroke();
    }

    // 당첨 부채꼴 (상단 -PI/2 기준 중앙 정렬)
    const span = Math.PI * 2 * t.chance;
    const startA = -Math.PI / 2 - span / 2;
    const endA = startA + span;
    const grad = ctx.createRadialGradient(0, 0, 18, 0, 0, r);
    grad.addColorStop(0, '#fef08a');
    grad.addColorStop(1, t.color);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, r, startA, endA);
    ctx.closePath();
    ctx.fill();

    // 외곽 골드 림
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();

    ctx.restore();

    // 중앙 크라운 허브
    ctx.save();
    ctx.fillStyle = '#0f0c18';
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, 42, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fde047';
    ctx.font = '900 22px Inter, Pretendard, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(t.label, cx, cy - 6);
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.font = '700 10px Pretendard, sans-serif';
    ctx.fillText(`${Math.round(t.chance * 1000) / 10}%`, cx, cy + 15);
    ctx.restore();
  }

  function renderVwHistory() {
    const el = $('vwHistory');
    if (!el) return;
    el.innerHTML = vwHistory.slice(-12).reverse().map((h) =>
      `<span class="vw-hist-pill ${h.win ? 'win' : 'lose'}">${h.win ? 'WIN' : 'LOSE'} ${h.label} (${fmtShortKo(h.amt)})</span>`
    ).join('');
  }

  function spinVipWheel() {
    if (vwSpinning) return;
    const totalWealth = (state.chips || 0) + (state.bankBalance || 0);
    if (totalWealth < VIP_WHEEL_MIN_WEALTH) {
      toast('👑 VVIP 다이아휠은 총자산 100억 이상만 이용 가능합니다!', 'lose');
      return;
    }
    const maxBet = Math.max(VIP_WHEEL_MIN_BET, Math.floor(state.chips || 0));
    const bet = parsePositiveAmt($('vwBetInput')?.value, VIP_WHEEL_MIN_BET, maxBet, null);
    if (!bet) {
      toast(`베팅 금액은 1억 ~ ${fmt(state.chips || 0)} 칩 사이로 입력하세요.`, 'lose');
      return;
    }
    if (state.chips < bet) {
      toast('지갑 칩이 부족합니다! (통장에서 출금 후 이용 가능)', 'lose');
      return;
    }
    const t = VW_TIERS[vwTier] || VW_TIERS.x2;
    state.chips -= bet;
    addWager(bet);
    saveState();
    updateHeader();

    const won = Math.random() < t.chance;
    const span = Math.PI * 2 * t.chance;
    let targetOffset;
    if (won) {
      targetOffset = (Math.random() - 0.5) * span * 0.84;
    } else {
      const safe = Math.PI * 2 - span;
      targetOffset = span / 2 + 0.06 + Math.random() * Math.max(0.05, safe - 0.12);
    }
    const startAngle = vwAngle % (Math.PI * 2);
    const desiredMod = (-targetOffset + Math.PI * 2 * 4) % (Math.PI * 2);
    const delta = (Math.PI * 2) * (6 + Math.floor(Math.random() * 2)) + ((desiredMod - startAngle + Math.PI * 2) % (Math.PI * 2));
    const duration = 3100;
    const t0 = performance.now();
    vwSpinning = true;
    $('vwSpinBtn').disabled = true;
    const resEl = $('vwResult');
    if (resEl) { resEl.className = 'result-strip'; resEl.textContent = `👑 ${fmt(bet)} 칩 베팅! (${t.label} 도전 중...)`; }

    let lastTick = -1;
    function frame(now) {
      const p = Math.min(1, (now - t0) / duration);
      const ease = 1 - Math.pow(1 - p, 3.6);
      vwAngle = startAngle + delta * ease;
      const tickStep = Math.floor((vwAngle / (Math.PI * 2)) * 24);
      if (tickStep !== lastTick) { lastTick = tickStep; if (p < 0.96) sfxTick(); }
      drawVipWheel();
      if (p < 1) {
        requestAnimationFrame(frame);
        return;
      }
      vwSpinning = false;
      $('vwSpinBtn').disabled = false;
      if (won) {
        const payout = Math.floor(bet * t.mult);
        state.chips += payout;
        state.winStreak = (state.winStreak || 0) + 1;
        vwHistory.push({ win: true, label: t.label, amt: payout });
        if (resEl) { resEl.className = 'result-strip win'; resEl.textContent = `👑 적중!! ${t.label} +${fmt(payout)} 칩!`; }
        if (t.mult >= 10 || payout >= 1000000000) {
          showBigWin(`VVIP ${t.label}!`, `+${fmt(payout)} 칩`);
          publishChat(`👑 [VVIP 다이아휠] ${state.name}님이 ${t.label} 적중! +${fmt(payout)} 칩!!`, 'win');
        } else {
          sfxWin();
        }
      } else {
        state.winStreak = 0;
        vwHistory.push({ win: false, label: t.label, amt: bet });
        if (resEl) { resEl.className = 'result-strip lose'; resEl.textContent = `아쉽습니다! -${fmt(bet)} 칩`; }
        sfxLose();
      }
      renderVwHistory();
      saveState();
      updateHeader();
    }
    requestAnimationFrame(frame);
  }

  // =========================================================
  // 2D 카지노 로비 (캐릭터 이동 · 테이블 입장 · 말풍선)
  // =========================================================
  const lobbyCanvas = $('lobbyCanvas');
  const lCtx = lobbyCanvas.getContext('2d');
  let lastLobbyTs = performance.now();

  function drawThemeArtwork(ctx, themeId, w, h, t) {
    ctx.save();
    if (themeId === 'sakura') {
      // 좌우 벚꽃 가지 & 분홍 꽃잎 흩날림
      ctx.strokeStyle = 'rgba(72, 32, 48, 0.85)';
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, h * 0.14); ctx.quadraticCurveTo(w * 0.16, h * 0.08, w * 0.30, h * 0.19);
      ctx.moveTo(w, h * 0.16); ctx.quadraticCurveTo(w * 0.84, h * 0.06, w * 0.72, h * 0.18);
      ctx.stroke();
      const blossoms = [[0.06,0.12],[0.12,0.09],[0.18,0.12],[0.24,0.15],[0.28,0.18],[0.75,0.17],[0.81,0.11],[0.88,0.09],[0.94,0.14],[0.09,0.18],[0.90,0.20]];
      blossoms.forEach(([bx, by], i) => {
        ctx.fillStyle = i % 2 ? 'rgba(249, 168, 212, 0.55)' : 'rgba(251, 207, 232, 0.65)';
        for (let k = 0; k < 5; k++) {
          const ang = k * (Math.PI * 2 / 5) + i * 0.4;
          ctx.beginPath();
          ctx.ellipse(w * bx + Math.cos(ang) * 7, h * by + Math.sin(ang) * 7, 6, 4, ang, 0, Math.PI * 2);
          ctx.fill();
        }
      });
      for (let i = 0; i < 18; i++) {
        const px = ((i * 97 + t * (16 + (i % 4) * 5)) % (w + 40)) - 20;
        const py = ((i * 61 + t * (22 + (i % 3) * 7)) % (h + 40)) - 20;
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(t * 1.4 + i);
        ctx.fillStyle = 'rgba(251, 207, 232, 0.65)';
        ctx.beginPath();
        ctx.ellipse(0, 0, 5.5, 2.8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    } else if (themeId === 'cyber') {
      // 네온 시티 스카이라인 & 수평선 썬
      const sunGrad = ctx.createRadialGradient(w * 0.5, h * 0.46, 10, w * 0.5, h * 0.46, Math.min(w, h) * 0.28);
      sunGrad.addColorStop(0, 'rgba(236, 72, 153, 0.35)');
      sunGrad.addColorStop(0.6, 'rgba(139, 92, 246, 0.16)');
      sunGrad.addColorStop(1, 'transparent');
      ctx.fillStyle = sunGrad;
      ctx.beginPath(); ctx.arc(w * 0.5, h * 0.46, Math.min(w, h) * 0.28, 0, Math.PI * 2); ctx.fill();
      const blds = [[0.03,0.22],[0.09,0.34],[0.16,0.26],[0.24,0.40],[0.32,0.24],[0.64,0.28],[0.72,0.42],[0.80,0.29],[0.87,0.36],[0.94,0.22]];
      blds.forEach(([bx, bh], i) => {
        const bw = w * 0.055;
        const y0 = h * (0.58 - bh * 0.65);
        ctx.fillStyle = 'rgba(15, 10, 42, 0.72)';
        ctx.strokeStyle = i % 2 ? 'rgba(56, 189, 248, 0.38)' : 'rgba(232, 121, 249, 0.34)';
        ctx.lineWidth = 1.2;
        ctx.fillRect(w * bx, y0, bw, h * 0.65 - y0);
        ctx.strokeRect(w * bx, y0, bw, h * 0.65 - y0);
        ctx.fillStyle = i % 2 ? 'rgba(56, 189, 248, 0.35)' : 'rgba(244, 114, 182, 0.32)';
        for (let wy = y0 + 10; wy < h * 0.54; wy += 12) {
          for (let wx = w * bx + 6; wx < w * bx + bw - 6; wx += 9) {
            if (((Math.floor(wx) + Math.floor(wy)) % 3) !== 0) ctx.fillRect(wx, wy, 4, 5);
          }
        }
      });
    } else if (themeId === 'aurora') {
      // 흐르는 오로라 커튼 + 별 + 설산 실루엣
      for (let b = 0; b < 3; b++) {
        ctx.beginPath();
        const baseY = h * (0.18 + b * 0.09);
        ctx.moveTo(0, baseY);
        for (let x = 0; x <= w; x += 28) {
          const y = baseY + Math.sin(x * 0.008 + t * (0.7 + b * 0.25) + b * 1.9) * 26;
          ctx.lineTo(x, y);
        }
        ctx.lineTo(w, baseY + 90);
        ctx.lineTo(0, baseY + 90);
        ctx.closePath();
        const ag = ctx.createLinearGradient(0, baseY - 20, 0, baseY + 90);
        ag.addColorStop(0, 'transparent');
        ag.addColorStop(0.45, b === 1 ? 'rgba(103, 232, 249, 0.16)' : 'rgba(52, 211, 153, 0.18)');
        ag.addColorStop(1, 'transparent');
        ctx.fillStyle = ag;
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      for (let i = 0; i < 28; i++) {
        const sx = (i * 131) % w;
        const sy = (i * 73) % (h * 0.52);
        const tw = 0.6 + 0.5 * Math.sin(t * 2 + i);
        ctx.beginPath(); ctx.arc(sx, sy, 1.3 * tw, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = 'rgba(6, 24, 34, 0.72)';
      ctx.beginPath();
      ctx.moveTo(0, h * 0.66);
      ctx.lineTo(w * 0.18, h * 0.42); ctx.lineTo(w * 0.34, h * 0.58);
      ctx.lineTo(w * 0.52, h * 0.38); ctx.lineTo(w * 0.70, h * 0.56);
      ctx.lineTo(w * 0.86, h * 0.41); ctx.lineTo(w, h * 0.62);
      ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.closePath(); ctx.fill();
    } else if (themeId === 'royal_gold') {
      // 황금 팰리스 샹들리에 빛 & 대리석 아치 기둥 & 왕관 워터마크
      const ch = ctx.createRadialGradient(w * 0.5, h * 0.5, 16, w * 0.5, h * 0.5, Math.min(w, h) * 0.44);
      ch.addColorStop(0, 'rgba(253, 224, 71, 0.22)');
      ch.addColorStop(0.5, 'rgba(217, 119, 6, 0.10)');
      ch.addColorStop(1, 'transparent');
      ctx.fillStyle = ch;
      ctx.beginPath(); ctx.arc(w * 0.5, h * 0.5, Math.min(w, h) * 0.44, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.24)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(w * 0.5, h * 0.5, Math.min(w, h) * 0.30, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(w * 0.5, h * 0.5, Math.min(w, h) * 0.33, 0, Math.PI * 2); ctx.stroke();
      // 황금 광선 12줄
      ctx.save();
      ctx.translate(w * 0.5, h * 0.5);
      ctx.rotate(t * 0.06);
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.09)';
      ctx.lineWidth = 8;
      for (let i = 0; i < 12; i++) {
        ctx.rotate(Math.PI / 6);
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, Math.max(w, h) * 0.6); ctx.stroke();
      }
      ctx.restore();
      ctx.fillStyle = 'rgba(253, 224, 71, 0.16)';
      ctx.font = `900 ${Math.floor(Math.min(w, h) * 0.16)}px serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('♛', w * 0.5, h * 0.49);
    } else if (themeId === 'galaxy') {
      // 성운 + 토성 행성 + 유성 + 별무리
      const nb1 = ctx.createRadialGradient(w * 0.28, h * 0.38, 12, w * 0.28, h * 0.38, w * 0.28);
      nb1.addColorStop(0, 'rgba(192, 132, 252, 0.28)'); nb1.addColorStop(1, 'transparent');
      ctx.fillStyle = nb1; ctx.fillRect(0, 0, w, h);
      const nb2 = ctx.createRadialGradient(w * 0.72, h * 0.58, 12, w * 0.72, h * 0.58, w * 0.26);
      nb2.addColorStop(0, 'rgba(56, 189, 248, 0.24)'); nb2.addColorStop(1, 'transparent');
      ctx.fillStyle = nb2; ctx.fillRect(0, 0, w, h);
      // 별
      for (let i = 0; i < 42; i++) {
        const sx = (i * 173 + 23) % w;
        const sy = (i * 97 + 17) % h;
        const tw = 0.5 + 0.5 * Math.sin(t * 2.4 + i * 1.3);
        ctx.fillStyle = i % 5 === 0 ? `rgba(192,132,252,${0.4 + 0.5 * tw})` : `rgba(255,255,255,${0.35 + 0.55 * tw})`;
        ctx.beginPath(); ctx.arc(sx, sy, (i % 7 === 0 ? 2.1 : 1.2), 0, Math.PI * 2); ctx.fill();
      }
      // 고리 달린 토성
      ctx.save();
      ctx.translate(w * 0.5, h * 0.49);
      const pr = Math.min(w, h) * 0.11;
      const pg = ctx.createRadialGradient(-pr * 0.3, -pr * 0.3, 4, 0, 0, pr);
      pg.addColorStop(0, 'rgba(216, 180, 254, 0.6)');
      pg.addColorStop(1, 'rgba(76, 29, 149, 0.55)');
      ctx.fillStyle = pg;
      ctx.beginPath(); ctx.arc(0, 0, pr, 0, Math.PI * 2); ctx.fill();
      ctx.rotate(-0.26);
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.45)';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.ellipse(0, 0, pr * 2.1, pr * 0.45, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
      // 유성
      const mt = (t * 0.35) % 1;
      const mx = w * (0.15 + mt * 0.7), my = h * (0.08 + mt * 0.36);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(mx - 42, my - 22); ctx.stroke();
    } else if (themeId === 'obsidian') {
      // 블랙 다이아몬드 대형 파셋 로고 & 플래티넘 광선
      ctx.save();
      ctx.translate(w * 0.5, h * 0.5);
      const rad = Math.min(w, h) * 0.34;
      ctx.rotate(t * 0.04);
      ctx.strokeStyle = 'rgba(248, 250, 252, 0.07)';
      ctx.lineWidth = 6;
      for (let i = 0; i < 8; i++) {
        ctx.rotate(Math.PI / 4);
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, rad * 1.8); ctx.stroke();
      }
      ctx.restore();
      // 중앙 다이아몬드 엠블럼
      const cx = w * 0.5, cy = h * 0.5, ds = Math.min(w, h) * 0.22;
      ctx.strokeStyle = 'rgba(103, 232, 249, 0.38)';
      ctx.fillStyle = 'rgba(226, 232, 240, 0.08)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy - ds * 0.75);
      ctx.lineTo(cx + ds * 0.9, cy - ds * 0.1);
      ctx.lineTo(cx, cy + ds * 0.85);
      ctx.lineTo(cx - ds * 0.9, cy - ds * 0.1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - ds * 0.9, cy - ds * 0.1); ctx.lineTo(cx + ds * 0.9, cy - ds * 0.1);
      ctx.moveTo(cx, cy - ds * 0.75); ctx.lineTo(cx - ds * 0.35, cy - ds * 0.1); ctx.lineTo(cx, cy + ds * 0.85);
      ctx.moveTo(cx, cy - ds * 0.75); ctx.lineTo(cx + ds * 0.35, cy - ds * 0.1); ctx.lineTo(cx, cy + ds * 0.85);
      ctx.stroke();
    } else if (themeId === 'emerald') {
      // 마카오 에메랄드 다이아 아치 패턴
      ctx.strokeStyle = 'rgba(52, 211, 153, 0.14)';
      ctx.lineWidth = 1.4;
      for (let i = 1; i <= 3; i++) {
        ctx.beginPath(); ctx.arc(w * 0.5, h * 0.5, Math.min(w, h) * (0.14 + i * 0.09), 0, Math.PI * 2); ctx.stroke();
      }
    } else if (themeId === 'velvet') {
      // 크림슨 벨벳 장미빛 링 & 하트/로즈 실루엣
      const vg = ctx.createRadialGradient(w * 0.5, h * 0.5, 10, w * 0.5, h * 0.5, Math.min(w, h) * 0.38);
      vg.addColorStop(0, 'rgba(244, 63, 94, 0.18)');
      vg.addColorStop(1, 'transparent');
      ctx.fillStyle = vg; ctx.fillRect(0, 0, w, h);
    }
    ctx.restore();
  }

  function resizeLobby() {
    const r = lobbyCanvas.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    lobbyCanvas.width = Math.floor(r.width * dpr);
    lobbyCanvas.height = Math.floor(r.height * dpr);
    lCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function openTable(gameId) {
    const isSeoul = gameId === 'seoul';
    const isVipWheel = gameId === 'vipwheel';
    if (isVipWheel) {
      const totalWealth = (state.chips || 0) + (state.bankBalance || 0);
      if (totalWealth < VIP_WHEEL_MIN_WEALTH) {
        toast(`👑 VVIP 다이아휠은 총자산 100억 이상만 입장 가능합니다! (현재: ${fmtShortKo(totalWealth)})`, 'lose');
        return;
      }
    }
    const z = isSeoul
      ? { id: 'seoul', name: '🚉 서울역', sub: 'SEOUL STATION', standX: 0.50, standY: 0.62 }
      : isVipWheel
      ? { id: 'vipwheel', name: '👑 VVIP 다이아휠', sub: 'HIGH-ROLLER 100억+', standX: VIP_ROOM.x, standY: VIP_ROOM.y }
      : LOBBY_ZONES.find((t) => t.id === gameId);
    if (!z) return;
    if (bacDealing || bjPhase !== 'betting' || rSpinning || hRacing || sbRolling || slotSpinning || pkBalls.length > 0 || hlActive || vpPhase !== 'betting' || vpBet > 0 || hdPhase !== 'betting' || hdAnte > 0 || vwSpinning || crRunning || mnActive) {
      toast('진행 중인 게임을 먼저 마쳐주세요!');
      return;
    }
    if (pkAuto) togglePlinkoAuto(false);
    inLobby = false;
    activeGameTab = gameId;
    myPos.x = z.standX;
    myPos.y = z.standY;
    myTarget = null;
    $('lobbyView').classList.add('hidden');
    $('gameOverlay').classList.remove('hidden');
    $('activeTableTitle').textContent = `${z.name} · ${z.sub}`;
    $('interactBtn').classList.add('hidden');

    document.querySelectorAll('.gtab-btn').forEach((b) => b.classList.toggle('active', b.dataset.game === gameId));
    document.querySelectorAll('.game-panel').forEach((p) => p.classList.toggle('active', p.id === 'game-' + gameId));
    $('chipRack').classList.toggle('hidden', isSeoul || isVipWheel || gameId === 'slots' || (gameId === 'holdem' && hdMode === 'multi'));
    updateChannelButtons();
    updateTableOccupancyUI();
    renderChatLog();
    if (getFbBase()) syncFirebase();
    if (gameId === 'holdem' && hdMode === 'multi') hdmPoll();
    if (gameId === 'roulette') resizeRoulette();
    if (gameId === 'plinko') resizePlinko();
    if (isVipWheel) {
      drawCrashGraph(crMult, 'idle');
      renderCrHistory();
      renderMines();
      drawVipWheel();
      renderVwHistory();
      updateAmtKoPreview('crBetInput', 'crBetPreview');
      updateAmtKoPreview('mnBetInput', 'mnBetPreview');
      updateAmtKoPreview('vwBetInput', 'vwBetPreview');
    }
    if (isSeoul) {
      window.RoyalSeoul.enter();
    }
    sfxClick();
  }

  // 로비 앰비언트 반짝이 파티클
  const lobbyDust = Array.from({ length: 24 }, () => ({
    x: Math.random(),
    y: Math.random(),
    r: 0.9 + Math.random() * 1.6,
    speed: 0.008 + Math.random() * 0.012,
    phase: Math.random() * Math.PI * 2,
  }));

  function returnToLobby() {
    if (bacDealing || bjPhase !== 'betting' || rSpinning || hRacing || sbRolling || slotSpinning || pkBalls.length > 0 || hlActive || vpPhase !== 'betting' || vpBet > 0 || hdPhase !== 'betting' || hdAnte > 0) {
      toast('진행 중인 게임을 먼저 마쳐주세요!');
      return;
    }
    if (pkAuto) togglePlinkoAuto(false);
    inLobby = true;
    activeGameTab = 'lobby';
    $('gameOverlay').classList.add('hidden');
    $('lobbyView').classList.remove('hidden');
    document.querySelectorAll('.gtab-btn').forEach((b) => b.classList.toggle('active', b.dataset.game === 'lobby'));
    updateChannelButtons();
    renderChatLog();
    if (getFbBase()) syncFirebase();
    resizeLobby();
    requestAnimationFrame(() => resizeLobby());
    window.scrollTo(0, 0);
  }

  function drawPlant(ctx, x, y, scale = 1, t = 0) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.beginPath(); ctx.ellipse(2, 6, 15, 11, 0, 0, Math.PI * 2); ctx.fill();
    // 화분
    ctx.fillStyle = '#3b2c1a';
    ctx.strokeStyle = 'rgba(229, 192, 123, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(0, 0, 11, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    // 잎사귀
    const sway = Math.sin(t * 1.4 + x * 0.02) * 0.04;
    for (let i = 0; i < 6; i++) {
      ctx.save();
      ctx.rotate((i * Math.PI * 2) / 6 + sway);
      ctx.fillStyle = i % 2 === 0 ? '#15803d' : '#166534';
      ctx.beginPath();
      ctx.ellipse(9, 0, 9, 4.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = '#4ade80';
    ctx.beginPath(); ctx.arc(0, 0, 3.2, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function drawSofa(ctx, x, y, angle, sofaColor = '#581c2e') {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath(); ctx.roundRect(-22, -7, 44, 16, 7); ctx.fill();
    ctx.fillStyle = sofaColor;
    ctx.strokeStyle = 'rgba(229, 192, 123, 0.4)';
    ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.roundRect(-22, -9, 44, 15, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.beginPath(); ctx.roundRect(-18, -5, 36, 9, 4); ctx.fill();
    ctx.restore();
  }

  function drawTableGraphic(ctx, z, cx, cy, rw, rh, t, isNear) {
    ctx.save();
    // 그림자
    ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
    ctx.beginPath();
    ctx.roundRect(cx - rw / 2 + 3, cy - rh / 2 + 6, rw, rh, 16);
    ctx.fill();

    // 테이블 프레임
    ctx.fillStyle = '#151c28';
    ctx.strokeStyle = isNear ? z.accent : 'rgba(229, 192, 123, 0.35)';
    ctx.lineWidth = isNear ? 2.5 : 1.5;
    if (isNear) {
      ctx.shadowColor = z.accent;
      ctx.shadowBlur = 18;
    }
    ctx.beginPath();
    ctx.roundRect(cx - rw / 2, cy - rh / 2, rw, rh, 16);
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;

    // 내부 펠트
    const pad = 7;
    const iw = rw - pad * 2;
    const ih = rh - pad * 2;
    ctx.fillStyle = z.id === 'slots' ? '#101420' : z.id === 'horse' ? '#132a1f' : '#112924';
    ctx.beginPath();
    ctx.roundRect(cx - iw / 2, cy - ih / 2, iw, ih, 11);
    ctx.fill();

    // 게임별 미니 일러스트
    if (z.id === 'baccarat' || z.id === 'blackjack') {
      ctx.fillStyle = '#fafaf9';
      for (let i = -1; i <= 1; i++) {
        ctx.save();
        ctx.translate(cx + i * 14, cy - 8);
        ctx.rotate(i * 0.14);
        ctx.beginPath();
        ctx.roundRect(-9, -13, 18, 26, 3);
        ctx.fill();
        ctx.fillStyle = i === 0 ? '#e11d48' : '#0f172a';
        ctx.font = 'bold 10px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(i === 0 ? '♥' : '♠', 0, 0);
        ctx.restore();
        ctx.fillStyle = '#fafaf9';
      }
    } else if (z.id === 'roulette') {
      const rr = Math.min(iw, ih) * 0.34;
      ctx.save();
      ctx.translate(cx, cy - 6);
      ctx.rotate(t * 0.8);
      for (let i = 0; i < 12; i++) {
        ctx.fillStyle = i === 0 ? '#10b981' : i % 2 === 0 ? '#e11d48' : '#1e293b';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, rr, (i * Math.PI * 2) / 12, ((i + 1) * Math.PI * 2) / 12);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = '#e5c07b';
      ctx.beginPath();
      ctx.arc(0, 0, rr * 0.28, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (z.id === 'horse') {
      // 미니 트랙 라인 & 달리는 점
      for (let i = 0; i < 3; i++) {
        const ly = cy - 16 + i * 10;
        ctx.strokeStyle = 'rgba(255,255,255,0.18)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(cx - iw * 0.36, ly);
        ctx.lineTo(cx + iw * 0.36, ly);
        ctx.stroke();
        const prog = ((t * (0.35 + i * 0.08) + i * 0.31) % 1);
        const hx = cx - iw * 0.36 + prog * iw * 0.72;
        ctx.fillStyle = ['#3b82f6', '#e5c07b', '#f43f5e'][i];
        ctx.beginPath();
        ctx.arc(hx, ly, 3.8, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (z.id === 'sicbo') {
      ctx.font = '22px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const faces = ['⚀', '⚂', '⚄'];
      faces.forEach((f, i) => {
        ctx.fillStyle = '#f8fafc';
        ctx.beginPath();
        ctx.roundRect(cx - 28 + i * 22, cy - 18, 18, 18, 4);
        ctx.fill();
        ctx.fillStyle = '#0f172a';
        ctx.font = '16px sans-serif';
        ctx.fillText(f, cx - 19 + i * 22, cy - 8.5);
      });
    } else if (z.id === 'plinko') {
      // 미니 핀 삼각형 & 떨어지는 공
      for (let r = 0; r < 4; r++) {
        for (let c = 0; c <= r; c++) {
          const px = cx - (r * 9) + c * 18;
          const py = cy - 22 + r * 10;
          ctx.fillStyle = 'rgba(226, 232, 240, 0.72)';
          ctx.beginPath(); ctx.arc(px, py, 2.2, 0, Math.PI * 2); ctx.fill();
        }
      }
      const prog = (t * 0.9) % 1;
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(cx + Math.sin(t * 7) * 14 * prog, cy - 24 + prog * 34, 3.6, 0, Math.PI * 2);
      ctx.fill();
    } else if (z.id === 'hilo') {
      ctx.font = 'bold 15px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#34d399';
      ctx.fillText('▲', cx - 12, cy - 10);
      ctx.fillStyle = '#fb7185';
      ctx.fillText('▼', cx + 12, cy - 10);
    } else if (z.id === 'poker') {
      for (let i = -2; i <= 2; i++) {
        ctx.fillStyle = '#fafaf9';
        ctx.beginPath();
        ctx.roundRect(cx + i * 9 - 5, cy - 17, 10, 15, 2);
        ctx.fill();
      }
    } else if (z.id === 'holdem') {
      ctx.strokeStyle = 'rgba(20, 184, 166, 0.55)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(cx, cy - 10, 28, 12, 0, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = -1; i <= 1; i++) {
        ctx.fillStyle = '#fafaf9';
        ctx.beginPath();
        ctx.roundRect(cx + i * 11 - 4.5, cy - 17, 9, 13, 2);
        ctx.fill();
      }
    } else if (z.id === 'slots') {
      const syms = ['7', '7', '7'];
      for (let i = 0; i < 3; i++) {
        const sx = cx - 26 + i * 19;
        ctx.fillStyle = '#1e293b';
        ctx.strokeStyle = 'rgba(229, 192, 123, 0.5)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(sx, cy - 19, 16, 22, 4);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#e5c07b';
        ctx.font = 'bold 12px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(syms[i], sx + 8, cy - 8);
      }
    }

    // 테이블 앞 미니 의자(스툴) 3개
    const stoolY = z.standY > z.y ? cy + rh / 2 + 10 : cy - rh / 2 - 10;
    for (let s = -1; s <= 1; s++) {
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.beginPath(); ctx.arc(cx + s * 22, stoolY + 2, 6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#3b1d28';
      ctx.strokeStyle = 'rgba(229, 192, 123, 0.45)';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(cx + s * 22, stoolY, 5.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }

    // 테이블 이름 라벨
    ctx.fillStyle = isNear ? '#ffffff' : '#e2e8f0';
    ctx.font = '700 12px Pretendard, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(z.name, cx, cy + ih * 0.28);

    // 테이블 현재 인원수 배지
    const occ = getTablePlayerCount(z.id);
    if (occ > 0) {
      const oText = `${occ}명`;
      ctx.font = '700 10px Pretendard, sans-serif';
      const ow = ctx.measureText(oText).width + 10;
      const ox = cx + rw / 2 - ow - 6;
      const oy = cy - rh / 2 + 6;
      ctx.fillStyle = 'rgba(16, 185, 129, 0.9)';
      ctx.beginPath();
      ctx.roundRect(ox, oy, ow, 16, 8);
      ctx.fill();
      ctx.fillStyle = '#03150e';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(oText, ox + ow / 2, oy + 8.5);
    }
    ctx.restore();
  }

  function tickLobby(ts) {
    const dt = Math.min(0.05, (ts - lastLobbyTs) / 1000);
    lastLobbyTs = ts;
    const t = ts * 0.001;

    // 1. 내 캐릭터 이동 (키보드 우선 -> 클릭 이동)
    let dx = 0;
    let dy = 0;
    const typing = ['INPUT', 'SELECT', 'TEXTAREA'].includes(document.activeElement?.tagName);
    if (inLobby && !typing) {
      if (keysPressed.KeyW || keysPressed.ArrowUp) dy -= 1;
      if (keysPressed.KeyS || keysPressed.ArrowDown) dy += 1;
      if (keysPressed.KeyA || keysPressed.ArrowLeft) dx -= 1;
      if (keysPressed.KeyD || keysPressed.ArrowRight) dx += 1;
    }

    let isMoving = false;
    const speed = 0.28;
    if (dx !== 0 || dy !== 0) {
      const len = Math.hypot(dx, dy);
      myPos.x += (dx / len) * speed * dt;
      myPos.y += (dy / len) * speed * dt;
      myTarget = null;
      isMoving = true;
    } else if (inLobby && myTarget) {
      const tx = myTarget.x - myPos.x;
      const ty = myTarget.y - myPos.y;
      const dist = Math.hypot(tx, ty);
      if (dist < 0.018) {
        myPos.x = myTarget.x;
        myPos.y = myTarget.y;
        const enterId = myTarget.autoEnterZone;
        myTarget = null;
        if (enterId) openTable(enterId);
      } else {
        myPos.x += (tx / dist) * speed * dt;
        myPos.y += (ty / dist) * speed * dt;
        isMoving = true;
      }
    }

    myPos.x = Math.min(0.94, Math.max(0.06, myPos.x));
    myPos.y = Math.min(0.90, Math.max(0.10, myPos.y));

    // 중앙 VIP 라운지 휴식 판정
    inLoungeCenter = Math.hypot(myPos.x - 0.5, myPos.y - 0.5) < 0.13;
    $('loungeBonusPill').classList.toggle('hidden', !inLobby || !inLoungeCenter);

    // 가까운 테이블 감지
    let closest = null;
    let bestD = 0.16;
    if (inLobby) {
      LOBBY_ZONES.forEach((z) => {
        const d = Math.hypot(myPos.x - z.standX, myPos.y - z.standY);
        if (d < bestD) { bestD = d; closest = z; }
      });
      const sd = Math.hypot(myPos.x - SEOUL_STATION.x, myPos.y - SEOUL_STATION.y);
      if (sd < SEOUL_STATION.r + 0.03 && sd < bestD) {
        bestD = sd;
        closest = { id: 'seoul', name: '🚉 서울역', standX: SEOUL_STATION.x, standY: SEOUL_STATION.y };
      }
      const vd = Math.hypot(myPos.x - VIP_ROOM.x, myPos.y - VIP_ROOM.y);
      if (vd < VIP_ROOM.r + 0.03 && vd < bestD) {
        bestD = vd;
        closest = { id: 'vipwheel', name: '👑 VVIP 다이아휠', standX: VIP_ROOM.x, standY: VIP_ROOM.y };
      }
    }
    nearZone = closest;
    nearPlayer = null;
    const iBtn = $('interactBtn');
    if (inLobby && nearZone) {
      iBtn.textContent = `[E] ${nearZone.name} 입장`;
      iBtn.classList.remove('hidden');
    } else {
      iBtn.classList.add('hidden');
    }

    // 2. 봇 이동 & 리모트 플레이어 보간
    const now = Date.now();
    if (!getFbBase()) {
      for (const p of remotePlayers.values()) {
        if (typeof p.x !== 'number') { p.x = 0.5; p.y = 0.5; p.tx = 0.5; p.ty = 0.5; p.waitUntil = 0; }
        const bdx = p.tx - p.x;
        const bdy = p.ty - p.y;
        const bd = Math.hypot(bdx, bdy);
        if (bd < 0.015) {
          p.moving = false;
          if (now > (p.waitUntil || 0)) {
            if (Math.random() < 0.72) {
              const tz = LOBBY_ZONES[Math.floor(Math.random() * LOBBY_ZONES.length)];
              p.tx = tz.standX + (Math.random() - 0.5) * 0.06;
              p.ty = tz.standY + (Math.random() - 0.5) * 0.04;
              p.targetGame = tz.id;
            } else {
              p.tx = 0.5 + (Math.random() - 0.5) * 0.12;
              p.ty = 0.5 + (Math.random() - 0.5) * 0.08;
              p.targetGame = 'lobby';
            }
            p.waitUntil = now + 4500 + Math.random() * 5500;
          } else {
            p.currentGame = p.targetGame || 'lobby';
          }
        } else {
          p.currentGame = 'lobby';
          p.x += (bdx / bd) * 0.11 * dt;
          p.y += (bdy / bd) * 0.11 * dt;
          p.moving = true;
        }
      }
    } else {
      for (const p of remotePlayers.values()) {
        const tx = typeof p.x === 'number' ? p.x : 0.5;
        const ty = typeof p.y === 'number' ? p.y : 0.5;
        p.renderX = (p.renderX ?? tx) + (tx - (p.renderX ?? tx)) * 0.08;
        p.renderY = (p.renderY ?? ty) + (ty - (p.renderY ?? ty)) * 0.08;
      }
    }

    // 3. 로비 캔버스 렌더링 (또는 서울역 전용 광장 렌더링)
    if (!inLobby && activeGameTab === 'seoul') {
      try { window.RoyalSeoul.draw(t); } catch {}
    }
    if (inLobby) {
      try {
        const w = lobbyCanvas.clientWidth;
        const h = lobbyCanvas.clientHeight;
        if (w > 0 && h > 0) {
          const dpr = Math.min(window.devicePixelRatio || 1, 2);
          const wantW = Math.floor(w * dpr);
          const wantH = Math.floor(h * dpr);
          if (lobbyCanvas.width !== wantW || lobbyCanvas.height !== wantH) {
            lobbyCanvas.width = wantW;
            lobbyCanvas.height = wantH;
            lCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
          }
          // 바닥 베이스 (선택한 로비 배경 테마 적용)
        const th = getActiveTheme();
        const floorGrad = lCtx.createRadialGradient(w * 0.5, h * 0.48, 24, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
        floorGrad.addColorStop(0, th.f0);
        floorGrad.addColorStop(0.55, th.f1);
        floorGrad.addColorStop(1, th.f2);
        lCtx.fillStyle = floorGrad;
        lCtx.fillRect(0, 0, w, h);

        // 고급 바닥 (은은한 도트 텍스처만)
        lCtx.fillStyle = th.pattern;
        const step = 34;
        for (let gx = step; gx < w - 16; gx += step) {
          for (let gy = step; gy < h - 16; gy += step) {
            lCtx.fillRect(gx, gy, 2, 2);
          }
        }

        // 테마별 실제 일러스트 배경 아트워크 (애니메이션 포함)
        drawThemeArtwork(lCtx, th.id, w, h, t);

        // 외곽 벽면 & 골드 몰딩
        lCtx.strokeStyle = th.wall;
        lCtx.lineWidth = 14;
        lCtx.strokeRect(4, 4, w - 8, h - 8);
        lCtx.strokeStyle = th.trim;
        lCtx.lineWidth = 1.8;
        lCtx.strokeRect(11, 11, w - 22, h - 22);

        // 네 모서리 골드 기둥
        [[14, 14], [w - 14, 14], [14, h - 14], [w - 14, h - 14]].forEach(([px, py]) => {
          lCtx.fillStyle = '#2a2216';
          lCtx.strokeStyle = th.trim;
          lCtx.lineWidth = 1.5;
          lCtx.beginPath(); lCtx.arc(px, py, 9, 0, Math.PI * 2); lCtx.fill(); lCtx.stroke();
        });

        // 상단 간판 (네온 샴페인 마키)
        lCtx.save();
        lCtx.fillStyle = 'rgba(11, 14, 20, 0.8)';
        lCtx.strokeStyle = 'rgba(229, 192, 123, 0.5)';
        lCtx.lineWidth = 1.2;
        lCtx.beginPath(); lCtx.roundRect(w * 0.5 - 86, 16, 172, 24, 12); lCtx.fill(); lCtx.stroke();
        lCtx.fillStyle = '#f7d96c';
        lCtx.font = '800 11px Inter, Pretendard, sans-serif';
        lCtx.textAlign = 'center';
        lCtx.textBaseline = 'middle';
        lCtx.fillText('★  ROYAL CLUB  ★', w * 0.5, 28.5);
        // 로비 구역 안내 라벨 (위: 카드·테이블 / 아래: 레이싱·미니)
        lCtx.fillStyle = 'rgba(255, 255, 255, 0.36)';
        lCtx.font = '700 10px Pretendard, sans-serif';
        lCtx.fillText('카드 · 테이블 존', w * 0.5, h * 0.088);
        lCtx.fillText('레이싱 · 미니게임 존', w * 0.5, h * 0.945);
        lCtx.restore();

        // 코너 대형 화분 (열대 야자)
        drawPlant(lCtx, 38, 44, 1.05, t);
        drawPlant(lCtx, w - 38, 44, 1.05, t);
        drawPlant(lCtx, 38, h - 42, 1.05, t);
        drawPlant(lCtx, w - 38, h - 42, 1.05, t);

        // 중앙 VIP 라운지 원형 + 벨벳 소파 + 회전 골드 링
        const lr = Math.min(w, h) * 0.13;
        lCtx.save();
        const spot = lCtx.createRadialGradient(w * 0.5, h * 0.5, 6, w * 0.5, h * 0.5, lr * 1.65);
        spot.addColorStop(0, inLoungeCenter ? 'rgba(16, 185, 129, 0.18)' : 'rgba(229, 192, 123, 0.14)');
        spot.addColorStop(1, 'rgba(0, 0, 0, 0)');
        lCtx.fillStyle = spot;
        lCtx.beginPath(); lCtx.arc(w * 0.5, h * 0.5, lr * 1.65, 0, Math.PI * 2); lCtx.fill();

        lCtx.fillStyle = inLoungeCenter ? 'rgba(16, 185, 129, 0.12)' : 'rgba(229, 192, 123, 0.07)';
        lCtx.strokeStyle = inLoungeCenter ? 'rgba(16, 185, 129, 0.65)' : 'rgba(229, 192, 123, 0.42)';
        lCtx.lineWidth = 2;
        lCtx.beginPath(); lCtx.arc(w * 0.5, h * 0.5, lr, 0, Math.PI * 2); lCtx.fill(); lCtx.stroke();

        // 회전 점선 링
        lCtx.save();
        lCtx.translate(w * 0.5, h * 0.5);
        lCtx.rotate(t * 0.18);
        lCtx.setLineDash([6, 8]);
        lCtx.strokeStyle = 'rgba(229, 192, 123, 0.25)';
        lCtx.lineWidth = 1.2;
        lCtx.beginPath(); lCtx.arc(0, 0, lr - 7, 0, Math.PI * 2); lCtx.stroke();
        lCtx.restore();

        lCtx.fillStyle = inLoungeCenter ? '#6ee7b7' : 'rgba(247, 217, 108, 0.85)';
        lCtx.font = '800 11px Inter, Pretendard, sans-serif';
        lCtx.textAlign = 'center';
        lCtx.textBaseline = 'middle';
        lCtx.fillText('VIP LOUNGE', w * 0.5, h * 0.5 - 6);
        lCtx.fillStyle = 'rgba(255, 255, 255, 0.5)';
        lCtx.font = '600 10px Pretendard, sans-serif';
        lCtx.fillText('휴식 공간', w * 0.5, h * 0.5 + 9);
        lCtx.restore();

        // 라운지 좌우 벨벳 소파
        drawSofa(lCtx, w * 0.5 - lr - 22, h * 0.5, -Math.PI / 2, th.sofa);
        drawSofa(lCtx, w * 0.5 + lr + 22, h * 0.5, Math.PI / 2, th.sofa);

        // 👑 VVIP 하이롤러 룸 포탈 (우측 중앙 — 총자산 100억+ 전용!)
        const vx = VIP_ROOM.x * w;
        const vy = VIP_ROOM.y * h;
        const vr = Math.min(w, h) * VIP_ROOM.r;
        const meVipOk = (state.chips + (state.bankBalance || 0)) >= VIP_WHEEL_MIN_WEALTH;
        const meInVip = isInVipRoom(myPos.x, myPos.y);
        lCtx.save();
        lCtx.fillStyle = meInVip ? 'rgba(245, 158, 11, 0.22)' : 'rgba(245, 158, 11, 0.10)';
        lCtx.strokeStyle = meVipOk ? 'rgba(253, 224, 71, 0.85)' : 'rgba(245, 158, 11, 0.38)';
        lCtx.lineWidth = meVipOk ? 2.2 : 1.5;
        lCtx.beginPath();
        lCtx.roundRect(vx - vr * 1.15, vy - vr * 0.72, vr * 2.3, vr * 1.44, 14);
        lCtx.fill();
        lCtx.stroke();
        lCtx.fillStyle = meVipOk ? '#fde047' : 'rgba(253, 224, 71, 0.6)';
        lCtx.font = '800 11.5px Pretendard, sans-serif';
        lCtx.textAlign = 'center';
        lCtx.textBaseline = 'middle';
        lCtx.fillText('👑 VVIP 룸', vx, vy - 7);
        lCtx.fillStyle = meVipOk ? '#6ee7b7' : 'rgba(255, 255, 255, 0.55)';
        lCtx.font = '700 9.5px Pretendard, sans-serif';
        lCtx.fillText(meVipOk ? '다이아휠 입장 가능' : '총자산 100억+ 전용', vx, vy + 9);
        lCtx.restore();

        // 🚉 서울역 광장 (좌측 중앙 — 서 있으면 '동냥 중', 캐릭터 클릭/E키 직접 후원!)
        const sx = SEOUL_STATION.x * w;
        const sy = SEOUL_STATION.y * h;
        const sr = Math.min(w, h) * SEOUL_STATION.r;
        const meInSt = isInSeoulStation(myPos.x, myPos.y);
        lCtx.save();
        lCtx.fillStyle = meInSt ? 'rgba(245, 158, 11, 0.14)' : 'rgba(148, 163, 184, 0.10)';
        lCtx.strokeStyle = meInSt ? 'rgba(251, 191, 36, 0.72)' : 'rgba(148, 163, 184, 0.42)';
        lCtx.lineWidth = 2;
        lCtx.setLineDash([5, 5]);
        lCtx.beginPath();
        lCtx.roundRect(sx - sr * 1.15, sy - sr * 0.72, sr * 2.3, sr * 1.44, 14);
        lCtx.fill();
        lCtx.stroke();
        lCtx.setLineDash([]);
        // 귀여운 종이박스 소품
        lCtx.fillStyle = '#b47b44';
        lCtx.strokeStyle = '#5c3a1e';
        lCtx.lineWidth = 1.2;
        lCtx.fillRect(sx - sr * 0.85, sy - sr * 0.45, 22, 16);
        lCtx.strokeRect(sx - sr * 0.85, sy - sr * 0.45, 22, 16);
        lCtx.fillStyle = '#d49a5d';
        lCtx.fillRect(sx - sr * 0.85, sy - sr * 0.45, 22, 5);
        // 간판 텍스트
        lCtx.fillStyle = meInSt ? '#fde68a' : 'rgba(226, 232, 240, 0.9)';
        lCtx.font = '800 11px Pretendard, sans-serif';
        lCtx.textAlign = 'center';
        lCtx.textBaseline = 'middle';
        lCtx.fillText('🚉 서울역', sx + 4, sy - sr * 0.42);
        lCtx.fillStyle = 'rgba(226, 232, 240, 0.68)';
        lCtx.font = '600 9.5px Pretendard, sans-serif';
        lCtx.fillText('클릭 / [E] 입장', sx, sy + sr * 0.48);
        lCtx.restore();

        // 은은하게 떠다니는 테마 스파클 파티클
        lobbyDust.forEach((d) => {
          d.y -= d.speed * dt;
          if (d.y < -0.02) { d.y = 1.02; d.x = Math.random(); }
          const a = 0.18 + 0.22 * Math.sin(t * 2 + d.phase);
          lCtx.fillStyle = `rgba(${th.dust}, ${a})`;
          lCtx.beginPath(); lCtx.arc(d.x * w, d.y * h, d.r, 0, Math.PI * 2); lCtx.fill();
        });

        // 바닥 클릭 마커
        clickMarkers = clickMarkers.filter((m) => m.alpha > 0.04);
        clickMarkers.forEach((m) => {
          m.r += 0.9;
          m.alpha *= 0.91;
          lCtx.strokeStyle = `rgba(16, 185, 129, ${m.alpha})`;
          lCtx.lineWidth = 2;
          lCtx.beginPath();
          lCtx.ellipse(m.x * w, m.y * h, m.r, m.r * 0.55, 0, 0, Math.PI * 2);
          lCtx.stroke();
        });

        // 6개 게임 테이블
        LOBBY_ZONES.forEach((z) => {
          drawTableGraphic(lCtx, z, z.x * w, z.y * h, z.w * w, z.h * h, t, nearZone?.id === z.id);
        });

        // 아바타 모음 (y좌표 정렬)
        const actors = [
          {
            id: state.playerId, name: state.name, avatar: state.avatar,
            charLook: (state.charLook && state.charUseLook !== false) ? state.charLook : null,
            chips: state.chips,
            debt: state.debt || 0,
            x: myPos.x, y: myPos.y, isMe: true, moving: isMoving,
            title: getPlayerTitle(state),
            aura: state.equippedAura || '',
            nameColor: state.equippedColor || '',
            bubble: myBubble && myBubble.until > now ? myBubble.text : null,
          },
        ];
        for (const p of remotePlayers.values()) {
          if (getFbBase() && now - (p.updatedAt || 0) > 25000) continue;
          // 게임 중이거나 서울역 등 다른 장소에 있는 유저는 로비에서 숨김
          if (p.currentGame && p.currentGame !== 'lobby') continue;
          actors.push({
            id: p.id, name: p.name, avatar: p.avatar || '🎩',
            charLook: p.charLook || null,
            chips: p.chips || 0,
            debt: p.debt || 0,
            x: getFbBase() ? (p.renderX ?? p.x ?? 0.5) : (p.x ?? 0.5),
            y: getFbBase() ? (p.renderY ?? p.y ?? 0.5) : (p.y ?? 0.5),
            isMe: false, moving: !!p.moving,
            title: getPlayerTitle(p),
            aura: p.equippedAura || '',
            nameColor: p.equippedColor || '',
            currentGame: p.currentGame || 'lobby',
            bubble: p.bubble && (p.bubbleUntil || 0) > now ? p.bubble : null,
          });
        }
        actors.sort((a, b) => a.y - b.y);

        actors.forEach((a, idx) => {
          const ax = a.x * w;
          const ay = a.y * h;
          const bob = a.moving ? Math.abs(Math.sin(t * 14 + idx)) * -5 : Math.sin(t * 2.5 + idx) * -1.2;

          // 그림자
          lCtx.fillStyle = 'rgba(0, 0, 0, 0.4)';
          lCtx.beginPath();
          lCtx.ellipse(ax, ay + 15, 16, 6, 0, 0, Math.PI * 2);
          lCtx.fill();

          // 장착 오라 링
          const auraColor = getAuraColor(a.aura);
          if (auraColor) {
            lCtx.save();
            const pulseR = 23 + Math.sin(t * 4.5 + idx) * 3;
            lCtx.strokeStyle = auraColor;
            lCtx.lineWidth = 2.5;
            lCtx.shadowColor = auraColor;
            lCtx.shadowBlur = 14;
            lCtx.beginPath();
            lCtx.arc(ax, ay - 2 + bob, pulseR, 0, Math.PI * 2);
            lCtx.stroke();
            lCtx.restore();
          }

          if (a.charLook) {
            // 꾸민 전신 SD 캐릭터 렌더링 (옷·머리·모자·악세·걷기 모션)
            drawLobbyCharacter(lCtx, a.charLook, ax, ay, t, idx, a.moving);
          } else {
            // 기본 이모지 아바타 토큰 원
            lCtx.save();
            lCtx.fillStyle = a.isMe ? '#1e293b' : '#131926';
            lCtx.strokeStyle = auraColor || (a.isMe ? '#10b981' : 'rgba(255, 255, 255, 0.28)');
            lCtx.lineWidth = a.isMe || auraColor ? 2.5 : 1.5;
            lCtx.beginPath();
            lCtx.arc(ax, ay - 2 + bob, 17, 0, Math.PI * 2);
            lCtx.fill();
            lCtx.stroke();

            lCtx.font = '20px sans-serif';
            lCtx.textAlign = 'center';
            lCtx.textBaseline = 'middle';
            lCtx.fillText(a.avatar, ax, ay - 1 + bob);
            lCtx.restore();
          }

          // 이름표 (자산 칭호 + 닉네임)
          const label = `${getWealthTitle(a.chips, a.debt)} ${a.name}`;
          const customColor = getNameColorHex(a.nameColor);
          lCtx.font = '700 11px Pretendard, sans-serif';
          const tw = lCtx.measureText(label).width + 12;
          lCtx.fillStyle = customColor ? 'rgba(11, 14, 20, 0.9)' : (a.isMe ? 'rgba(16, 185, 129, 0.92)' : 'rgba(15, 23, 42, 0.85)');
          lCtx.beginPath();
          lCtx.roundRect(ax - tw / 2, ay + 16, tw, 17, 8);
          lCtx.fill();
          lCtx.fillStyle = customColor || (a.isMe ? '#03150e' : '#f1f5f9');
          lCtx.textAlign = 'center';
          lCtx.textBaseline = 'middle';
          lCtx.fillText(label, ax, ay + 24.8);

          // 다른 테이블 플레이 중 상태 배지
          if (!a.isMe && a.currentGame && a.currentGame !== 'lobby') {
            const stText = `${GAME_LABELS[a.currentGame] || a.currentGame} 중`;
            lCtx.font = '700 9.5px Pretendard, sans-serif';
            const sw = lCtx.measureText(stText).width + 10;
            lCtx.fillStyle = 'rgba(229, 192, 123, 0.92)';
            lCtx.beginPath();
            lCtx.roundRect(ax - sw / 2, ay + 35, sw, 14, 7);
            lCtx.fill();
            lCtx.fillStyle = '#141006';
            lCtx.fillText(stText, ax, ay + 42.3);
          }

          // 말풍선
          if (a.bubble) {
            lCtx.font = '600 11.5px Pretendard, sans-serif';
            const bw = lCtx.measureText(a.bubble).width + 16;
            const by = ay - 36 + bob;
            lCtx.fillStyle = 'rgba(248, 250, 252, 0.96)';
            lCtx.beginPath();
            lCtx.roundRect(ax - bw / 2, by - 12, bw, 23, 10);
            lCtx.fill();
            lCtx.fillStyle = '#0f172a';
            lCtx.textAlign = 'center';
            lCtx.textBaseline = 'middle';
            lCtx.fillText(a.bubble, ax, by - 0.5);
          }
        });
      }
      } catch (err) {
        console.error('Lobby render error:', err);
      }
    }

    requestAnimationFrame(tickLobby);
  }

  // =========================================================
  // 데일리 로또 (매일 오후 3시 15:00 KST 추첨 · 전 유저 동일 번호)
  // =========================================================
  const LOTTO_PRICE = 1000;
  const LOTTO_MAX = 35;
  const LOTTO_DRAW_HOUR = 15; // 오후 3시 KST
  const LOTTO_PRIZES = { 6: 100000000000, 5: 1000000000, 4: 100000000, 3: 10000000, 2: 100000 };
  let lottoPicked = [];

  function getKstNow() {
    const now = new Date();
    const utcMs = now.getTime() + now.getTimezoneOffset() * 60000;
    return new Date(utcMs + 9 * 3600000);
  }
  function formatDateKey(d) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }
  function getCurrentTargetDrawKey() {
    const k = getKstNow();
    if (k.getHours() >= LOTTO_DRAW_HOUR) k.setDate(k.getDate() + 1);
    return formatDateKey(k);
  }
  function getLastDrawnKey() {
    const k = getKstNow();
    if (k.getHours() < LOTTO_DRAW_HOUR) k.setDate(k.getDate() - 1);
    return formatDateKey(k);
  }
  function isDrawReady(dateKey) {
    return dateKey <= getLastDrawnKey();
  }
  function getLottoWinningNumbers(dateKey) {
    // 모든 유저가 동일한 당첨 번호를 보도록 결정적 PRNG 시드 사용
    const seedStr = `royal_club_lotto_v1:${dateKey}`;
    let h = 2166136261;
    for (let i = 0; i < seedStr.length; i++) {
      h ^= seedStr.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    const nextRand = () => {
      h ^= h << 13; h ^= h >>> 17; h ^= h << 5;
      return ((h >>> 0) % 100000) / 100000;
    };
    const pool = Array.from({ length: LOTTO_MAX }, (_, i) => i + 1);
    const pick = [];
    while (pick.length < 6) {
      const idx = Math.floor(nextRand() * pool.length);
      pick.push(pool.splice(idx, 1)[0]);
    }
    return pick.sort((a, b) => a - b);
  }
  function lottoBallClass(n) {
    if (n <= 10) return 'y';
    if (n <= 20) return 'b';
    if (n <= 30) return 'r';
    if (n <= 40) return 'g';
    return 'gr';
  }
  function makeLottoBall(n, extra = '') {
    const s = document.createElement('span');
    s.className = `l-ball ${lottoBallClass(n)}${extra ? ' ' + extra : ''}`;
    s.textContent = String(n);
    return s;
  }

  function updateLottoCountdown() {
    const el = $('lottoCountdown');
    if (!el) return;
    const k = getKstNow();
    const target = new Date(k.getTime());
    target.setHours(LOTTO_DRAW_HOUR, 0, 0, 0);
    if (k.getTime() >= target.getTime()) target.setDate(target.getDate() + 1);
    const diff = Math.max(0, Math.floor((target.getTime() - k.getTime()) / 1000));
    const hh = String(Math.floor(diff / 3600)).padStart(2, '0');
    const mm = String(Math.floor((diff % 3600) / 60)).padStart(2, '0');
    const ss = String(diff % 60).padStart(2, '0');
    el.textContent = `${hh}:${mm}:${ss}`;

    // 매일 추첨 10분 전(14:50~14:59 KST) 하루 1회 공지 (중복 방지 + 로컬 알림으로 채팅 도배 방지)
    if (state.loggedIn && diff > 0 && diff <= 600) {
      const todayKey = formatDateKey(k);
      const warnKey = 'vip_casino_lotto_warned_date';
      let lastWarned = '';
      try { lastWarned = localStorage.getItem(warnKey) || ''; } catch {}
      if (lastWarned !== todayKey) {
        try { localStorage.setItem(warnKey, todayKey); } catch {}
        const minsLeft = Math.max(1, Math.ceil(diff / 60));
        const noticeText = `🎱 [로또 공지] 잠시 후 오후 3시 추첨! (${minsLeft}분 전 · 로또 탭에서 구매하세요)`;
        toast(noticeText, 'win');
        addChat({
          id: `lotto_warn_${todayKey}`,
          name: '시스템',
          text: noticeText,
          type: 'sys',
          channel: 'all',
          time: new Date().toTimeString().slice(0, 5),
        });
        sfxChip();
      }
    }
  }

  function checkLottoDraws() {
    if (!state.loggedIn) return;
    let changed = false;
    (state.lottoTickets || []).forEach((t) => {
      if (t.checked || !isDrawReady(t.drawDate)) return;
      const winNums = getLottoWinningNumbers(t.drawDate);
      const winSet = new Set(winNums);
      const matched = t.nums.filter((n) => winSet.has(n)).length;
      const prize = LOTTO_PRIZES[matched] || 0;
      t.checked = true;
      t.matched = matched;
      t.prize = prize;
      t.winNums = winNums;
      changed = true;
      if (prize > 0) {
        state.chips += prize;
        if (matched >= 5) state.hasUnderdog = true;
        showBigWin(`로또 ${matched}개 적중!`, `+${fmt(prize)} 칩`);
        publishChat(`🎱 ${state.name}님이 ${t.drawDate} 데일리 로또 ${matched}개 적중! (+${fmt(prize)} 칩)`, 'win');
      } else {
        toast(`🎱 ${t.drawDate} 로또 결과: ${matched}개 일치`);
      }
    });
    if (changed) {
      saveState();
      updateHeader();
      renderLotto();
    }
  }

  function buildLottoGrid() {
    const grid = $('lottoNumGrid');
    if (!grid) return;
    grid.innerHTML = '';
    for (let n = 1; n <= LOTTO_MAX; n++) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'ln-btn' + (lottoPicked.includes(n) ? ' picked' : '');
      b.textContent = String(n);
      b.addEventListener('click', () => {
        if (lottoPicked.includes(n)) {
          lottoPicked = lottoPicked.filter((x) => x !== n);
        } else if (lottoPicked.length < 6) {
          lottoPicked.push(n);
          lottoPicked.sort((a, b) => a - b);
        } else {
          toast('최대 6개까지 선택할 수 있습니다.');
          return;
        }
        sfxClick();
        renderLotto();
      });
      grid.appendChild(b);
    }
  }

  function renderLotto() {
    const lastKey = getLastDrawnKey();
    const lastDateEl = $('lottoLastDate');
    if (lastDateEl) lastDateEl.textContent = `${lastKey} 추첨 번호`;
    const lastBalls = $('lottoLastBalls');
    if (lastBalls) {
      lastBalls.innerHTML = '';
      getLottoWinningNumbers(lastKey).forEach((n) => lastBalls.appendChild(makeLottoBall(n)));
    }

    const pc = $('lottoPickCount');
    if (pc) pc.textContent = String(lottoPicked.length);
    const pn = $('lottoPickedNums');
    if (pn) {
      pn.innerHTML = '';
      lottoPicked.forEach((n) => pn.appendChild(makeLottoBall(n, 'sm')));
    }

    const grid = $('lottoNumGrid');
    if (grid && grid.children.length === LOTTO_MAX) {
      for (let i = 0; i < LOTTO_MAX; i++) {
        grid.children[i].classList.toggle('picked', lottoPicked.includes(i + 1));
      }
    }

    const buyBtn = $('lottoBuyBtn');
    if (buyBtn) {
      buyBtn.disabled = lottoPicked.length !== 6 || state.chips < LOTTO_PRICE;
    }

    const tList = $('lottoTicketList');
    if (tList) {
      tList.innerHTML = '';
      const allTickets = [...(state.lottoTickets || [])].reverse();
      if (allTickets.length === 0) {
        const empty = document.createElement('div');
        empty.className = 'shop-desc';
        empty.style.textAlign = 'center';
        empty.style.padding = '8px 0';
        empty.textContent = '구매한 로또 티켓이 없습니다.';
        tList.appendChild(empty);
      } else {
        // 날짜별 그룹화 (최신 회차 우선, 아코디언 펼쳐 보기)
        const groups = new Map();
        allTickets.forEach((t) => {
          const dk = t.drawDate || '기타';
          if (!groups.has(dk)) groups.set(dk, []);
          groups.get(dk).push(t);
        });
        const sortedDates = Array.from(groups.keys()).sort((a, b) => (a < b ? 1 : a > b ? -1 : 0));
        if (!window._lottoOpenDates) window._lottoOpenDates = new Set([sortedDates[0]]);
        sortedDates.forEach((dk) => {
          const list = groups.get(dk);
          const isOpen = window._lottoOpenDates.has(dk);
          const wrap = document.createElement('div');
          wrap.className = 'lt-group';

          const waitCnt = list.filter((x) => !x.checked).length;
          const totalPrize = list.reduce((s, x) => s + (x.checked ? (Number(x.prize) || 0) : 0), 0);

          const head = document.createElement('button');
          head.type = 'button';
          head.className = 'lt-group-head';
          const left = document.createElement('span');
          left.textContent = `${isOpen ? '▾' : '▸'} ${dk} 추첨 (${list.length}장)`;
          const right = document.createElement('span');
          right.className = 'lt-group-sum ' + (totalPrize > 0 ? 'win' : (waitCnt > 0 ? 'wait' : 'lose'));
          right.textContent = totalPrize > 0
            ? `당첨 +${fmt(totalPrize)}`
            : (waitCnt > 0 ? `대기 ${waitCnt}장` : '낙첨');
          head.appendChild(left);
          head.appendChild(right);

          const body = document.createElement('div');
          body.className = 'lt-group-body' + (isOpen ? '' : ' hidden');
          list.forEach((t) => {
            const row = document.createElement('div');
            row.className = 'lt-row';
            const rhead = document.createElement('div');
            rhead.className = 'lt-head';
            const dt = document.createElement('span');
            dt.textContent = t.auto ? '자동' : '수동';
            const st = document.createElement('strong');
            if (!t.checked) {
              st.className = 'wait';
              st.textContent = '추첨 대기';
            } else if (t.prize > 0) {
              st.className = 'win';
              st.textContent = `${t.matched}개 적중 (+${fmt(t.prize)})`;
            } else {
              st.className = 'lose';
              st.textContent = `${t.matched}개 일치`;
            }
            rhead.appendChild(dt); rhead.appendChild(st);
            const balls = document.createElement('div');
            balls.className = 'lotto-balls';
            balls.style.justifyContent = 'flex-start';
            const winSet = new Set(t.winNums || []);
            t.nums.forEach((n) => balls.appendChild(makeLottoBall(n, t.checked && winSet.has(n) ? 'sm hit' : 'sm')));
            row.appendChild(rhead); row.appendChild(balls);
            body.appendChild(row);
          });

          head.addEventListener('click', () => {
            if (window._lottoOpenDates.has(dk)) window._lottoOpenDates.delete(dk);
            else window._lottoOpenDates.add(dk);
            const openNow = window._lottoOpenDates.has(dk);
            left.textContent = `${openNow ? '▾' : '▸'} ${dk} 추첨 (${list.length}장)`;
            body.classList.toggle('hidden', !openNow);
          });

          wrap.appendChild(head);
          wrap.appendChild(body);
          tList.appendChild(wrap);
        });
      }
    }
    updateLottoCountdown();
  }

  function genRandomLottoNums() {
    const pool = Array.from({ length: LOTTO_MAX }, (_, i) => i + 1);
    const out = [];
    while (out.length < 6) {
      out.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
    }
    out.sort((a, b) => a - b);
    return out;
  }

  function lottoAutoPick() {
    lottoPicked = genRandomLottoNums();
    sfxClick();
    renderLotto();
  }

  function buyLottoAutoBulk(qty) {
    const count = Math.floor(Number(qty));
    if (!Number.isFinite(count) || count < 1 || count > 50) {
      toast('1 ~ 50장 사이로 입력해주세요!', 'lose');
      return;
    }
    const cost = count * LOTTO_PRICE;
    if (state.chips < cost) {
      toast(`칩이 부족합니다! (${fmt(cost)} 칩 필요)`, 'lose');
      return;
    }
    state.chips -= cost;
    const drawDate = getCurrentTargetDrawKey();
    state.lottoTickets = state.lottoTickets || [];
    for (let i = 0; i < count; i++) {
      state.lottoTickets.push({
        id: `lt_${Date.now()}_${i}_${Math.random().toString(36).slice(2, 5)}`,
        drawDate,
        nums: genRandomLottoNums(),
        auto: true,
        checked: false,
        matched: 0,
        prize: 0,
      });
    }
    if (state.lottoTickets.length > 100) {
      state.lottoTickets = state.lottoTickets.slice(-100);
    }
    if (window._lottoOpenDates) window._lottoOpenDates.add(drawDate);
    sfxWin();
    toast(`🎱 ${drawDate} 자동 ${count}장 구매 완료! (-${fmt(cost)})`, 'win');
    saveState();
    updateHeader();
    renderLotto();
  }

  function buyLottoTicket() {
    if (lottoPicked.length !== 6) return;
    if (state.chips < LOTTO_PRICE) { toast('칩이 부족합니다!', 'lose'); return; }
    state.chips -= LOTTO_PRICE;
    const drawDate = getCurrentTargetDrawKey();
    state.lottoTickets = state.lottoTickets || [];
    state.lottoTickets.push({
      id: `lt_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      drawDate,
      nums: [...lottoPicked],
      auto: false,
      checked: false,
      matched: 0,
      prize: 0,
    });
    if (state.lottoTickets.length > 100) {
      state.lottoTickets = state.lottoTickets.slice(-100);
    }
    if (window._lottoOpenDates) window._lottoOpenDates.add(drawDate);
    lottoPicked = [];
    sfxWin();
    toast(`🎱 ${drawDate} 오후 3시 로또 구매 완료!`, 'win');
    saveState();
    updateHeader();
    renderLotto();
  }

  // --- 보스 키 (위장 화면) ---
  let bossActive = false;
  let bossScreen = state.bossScreen || 'vscode'; // 'excel' | 'vscode' | 'gpt'
  let savedTitle = document.title;
  let savedMuteBeforeBoss = false;
  const BOSS_TITLES = {
    excel: '2026_4분기_실적정리.xlsx - Excel',
    vscode: 'app.service.ts — royal-workspace — Visual Studio Code',
    gpt: 'ChatGPT',
  };

  function buildExcelGrid() {
    const grid = $('xlGrid');
    if (!grid || grid.children.length > 0) return;
    const cols = ['A', 'B', 'C', 'D', 'E', 'F', 'G'];
    const data = {
      '1,0': '부서', '1,1': '항목', '1,2': '예산(만원)', '1,3': '집행(만원)', '1,4': '잔액(만원)', '1,5': '달성률', '1,6': '비고',
      '2,0': '영업1팀', '2,1': '채널 광고비', '2,2': '4,200', '2,3': '3,890', '2,4': '310', '2,5': '92.6%', '2,6': '정상',
      '3,0': '마케팅팀', '3,1': '프로모션', '3,2': '2,800', '3,3': '2,740', '3,4': '60', '3,5': '97.9%', '3,6': '마감 예정',
      '4,0': '합계', '4,1': '-', '4,2': '7,000', '4,3': '6,630', '4,4': '370', '4,5': '94.7%', '4,6': '검토 완료',
      '6,0': '개발팀', '6,1': '클라우드 비용', '6,2': '1,500', '6,3': '1,420', '6,4': '80', '6,5': '94.7%', '6,6': '절감 적용',
      '7,0': '운영팀', '7,1': 'CS 외주', '7,2': '1,900', '7,3': '1,810', '7,4': '90', '7,5': '95.3%', '7,6': '정상',
    };
    const corner = document.createElement('div');
    corner.className = 'xl-cell hdr';
    grid.appendChild(corner);
    cols.forEach((c) => {
      const h = document.createElement('div');
      h.className = 'xl-cell hdr';
      h.textContent = c;
      grid.appendChild(h);
    });
    for (let r = 1; r <= 24; r++) {
      const rh = document.createElement('div');
      rh.className = 'xl-cell hdr';
      rh.textContent = String(r);
      grid.appendChild(rh);
      for (let c = 0; c < cols.length; c++) {
        const cell = document.createElement('div');
        const val = data[`${r},${c}`] || '';
        cell.className = 'xl-cell' + (/^[\d.,%-]+$/.test(val) && val !== '-' ? ' num' : '') + (r === 4 && c === 2 ? ' sel' : '');
        cell.textContent = val;
        grid.appendChild(cell);
      }
    }
  }

  function setBossScreen(mode) {
    bossScreen = mode;
    state.bossScreen = mode;
    saveState();
    $('bossExcel').classList.toggle('hidden', mode !== 'excel');
    $('bossVscode').classList.toggle('hidden', mode !== 'vscode');
    $('bossGpt').classList.toggle('hidden', mode !== 'gpt');
    document.querySelectorAll('.bs-btn, .boss-pick-btn').forEach((b) => b.classList.toggle('active', b.dataset.boss === mode));
    if (bossActive) document.title = BOSS_TITLES[mode] || 'Visual Studio Code';
  }

  function toggleBossMode() {
    bossActive = !bossActive;
    $('bossOverlay').classList.toggle('hidden', !bossActive);
    if (bossActive) {
      savedTitle = document.title;
      savedMuteBeforeBoss = state.muted;
      state.muted = true;
      buildExcelGrid();
      setBossScreen(bossScreen);
    } else {
      document.title = savedTitle;
      state.muted = savedMuteBeforeBoss;
    }
  }

  // --- 이벤트 연결 ---
  function bindEvents() {
    $('newYearClaimBtn')?.addEventListener('click', claimNewYearGift);
    $('nyNoticeCloseBtn')?.addEventListener('click', () => $('nyNoticeModal')?.classList.add('hidden'));
    $('nyNoticeDismissBtn')?.addEventListener('click', () => {
      try { localStorage.setItem(NY_NOTICE_KEY, '1'); } catch {}
      $('nyNoticeModal')?.classList.add('hidden');
    });

    // 게임 카테고리 필터
    document.querySelectorAll('.gcat-btn').forEach((cbtn) => {
      cbtn.addEventListener('click', () => {
        const cat = cbtn.dataset.cat;
        document.querySelectorAll('.gcat-btn').forEach((b) => b.classList.toggle('active', b === cbtn));
        document.querySelectorAll('.gtab-btn').forEach((tbtn) => {
          const tc = tbtn.dataset.cat || 'all';
          const show = cat === 'all' || tc === 'always' || tc === cat;
          tbtn.classList.toggle('hidden', !show);
        });
      });
    });

    // VVIP 룸 서브탭 (골든 로켓 / 다이아 마인 / 다이아휠)
    document.querySelectorAll('.vvip-stab').forEach((sb) => {
      sb.addEventListener('click', () => {
        if (crRunning || mnActive || vwSpinning) { toast('진행 중인 게임을 먼저 마쳐주세요!', 'lose'); return; }
        const t = sb.dataset.vvip;
        document.querySelectorAll('.vvip-stab').forEach((b) => b.classList.toggle('active', b === sb));
        document.querySelectorAll('.vvip-pane').forEach((p) => p.classList.toggle('active', p.id === 'vvip-' + t));
        if (t === 'rocket') drawCrashGraph(1, 'idle');
        if (t === 'mines') renderMines();
        if (t === 'wheel') drawVipWheel();
      });
    });
    // 골든 로켓 (크래시)
    document.querySelectorAll('.cr-preset').forEach((btn) => {
      btn.addEventListener('click', () => {
        const raw = btn.dataset.val;
        const wallet = Math.max(0, Math.floor(Number(state.chips) || 0));
        const val = raw === 'half' ? Math.floor(wallet / 2) : (raw === 'all' ? wallet : Math.floor(Number(raw) || VIP_WHEEL_MIN_BET));
        if ($('crBetInput')) $('crBetInput').value = String(Math.max(VIP_WHEEL_MIN_BET, val));
        updateAmtKoPreview('crBetInput', 'crBetPreview');
      });
    });
    ['input', 'change'].forEach((ev) => $('crBetInput')?.addEventListener(ev, () => updateAmtKoPreview('crBetInput', 'crBetPreview')));
    $('crLaunchBtn')?.addEventListener('click', launchRocket);
    $('crCashoutBtn')?.addEventListener('click', () => { if (crRunning) finishCrash(false, crMult); });
    // 다이아 마인 (5×5)
    document.querySelectorAll('.mn-cnt-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (mnActive) return;
        mnMineCount = Math.max(1, Math.min(24, Number(btn.dataset.m) || 5));
        document.querySelectorAll('.mn-cnt-btn').forEach((b) => b.classList.toggle('active', b === btn));
        renderMines();
      });
    });
    document.querySelectorAll('.mn-preset').forEach((btn) => {
      btn.addEventListener('click', () => {
        const raw = btn.dataset.val;
        const wallet = Math.max(0, Math.floor(Number(state.chips) || 0));
        const val = raw === 'half' ? Math.floor(wallet / 2) : (raw === 'all' ? wallet : Math.floor(Number(raw) || VIP_WHEEL_MIN_BET));
        if ($('mnBetInput')) $('mnBetInput').value = String(Math.max(VIP_WHEEL_MIN_BET, val));
        updateAmtKoPreview('mnBetInput', 'mnBetPreview');
      });
    });
    ['input', 'change'].forEach((ev) => $('mnBetInput')?.addEventListener(ev, () => updateAmtKoPreview('mnBetInput', 'mnBetPreview')));
    $('mnStartBtn')?.addEventListener('click', startMines);
    $('mnCashoutBtn')?.addEventListener('click', cashoutMines);

    // VVIP 다이아 럭키휠
    document.querySelectorAll('.vw-tier-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (vwSpinning) return;
        vwTier = btn.dataset.tier || 'x2';
        document.querySelectorAll('.vw-tier-btn').forEach((b) => b.classList.toggle('active', b === btn));
        drawVipWheel();
      });
    });
    document.querySelectorAll('.vw-preset-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const raw = btn.dataset.val;
        const wallet = Math.max(0, Math.floor(Number(state.chips) || 0));
        let val = VIP_WHEEL_MIN_BET;
        if (raw === 'half') val = Math.floor(wallet / 2);
        else if (raw === 'all') val = wallet;
        else val = Math.floor(Number(raw) || VIP_WHEEL_MIN_BET);
        if ($('vwBetInput')) $('vwBetInput').value = String(Math.max(VIP_WHEEL_MIN_BET, val));
        updateAmtKoPreview('vwBetInput', 'vwBetPreview');
      });
    });
    ['input', 'change'].forEach((ev) => {
      $('vwBetInput')?.addEventListener(ev, () => updateAmtKoPreview('vwBetInput', 'vwBetPreview'));
    });
    $('vwSpinBtn')?.addEventListener('click', spinVipWheel);

    // 게임 탭 (로비 <-> 테이블)
    document.querySelectorAll('.gtab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const g = btn.dataset.game;
        if (g === 'lobby') returnToLobby();
        else openTable(g);
      });
    });

    // 로비 인터랙션
    $('leaveTableBtn').addEventListener('click', returnToLobby);
    $('interactBtn').addEventListener('click', () => {
      if (nearZone) openTable(nearZone.id);
    });
    lobbyCanvas.addEventListener('click', (e) => {
      const rect = lobbyCanvas.getBoundingClientRect();
      const nx = (e.clientX - rect.left) / rect.width;
      const ny = (e.clientY - rect.top) / rect.height;

      // 👑 VVIP 룸 포탈 클릭 시 걸어가서 다이아휠 입장!
      if (isInVipRoom(nx, ny)) {
        if (Math.hypot(myPos.x - VIP_ROOM.x, myPos.y - VIP_ROOM.y) < 0.09) {
          openTable('vipwheel');
        } else {
          myTarget = { x: VIP_ROOM.x, y: VIP_ROOM.y, autoEnterZone: 'vipwheel' };
          clickMarkers.push({ x: VIP_ROOM.x, y: VIP_ROOM.y, r: 4, alpha: 0.9 });
        }
        return;
      }

      // 🚉 서울역 포탈 클릭 시 걸어가서 서울역 전용 페이지로 입장!
      if (isInSeoulStation(nx, ny)) {
        if (Math.hypot(myPos.x - SEOUL_STATION.x, myPos.y - SEOUL_STATION.y) < 0.09) {
          openTable('seoul');
        } else {
          myTarget = { x: SEOUL_STATION.x, y: SEOUL_STATION.y, autoEnterZone: 'seoul' };
          clickMarkers.push({ x: SEOUL_STATION.x, y: SEOUL_STATION.y, r: 4, alpha: 0.9 });
        }
        return;
      }

      // 테이블 클릭 시 해당 테이블 앞으로 걸어가서 자동 입장
      const hitZone = LOBBY_ZONES.find((z) =>
        Math.abs(nx - z.x) <= z.w * 0.54 && Math.abs(ny - z.y) <= z.h * 0.56
      );
      if (hitZone) {
        if (Math.hypot(myPos.x - hitZone.standX, myPos.y - hitZone.standY) < 0.08) {
          openTable(hitZone.id);
        } else {
          myTarget = { x: hitZone.standX, y: hitZone.standY, autoEnterZone: hitZone.id };
          clickMarkers.push({ x: hitZone.standX, y: hitZone.standY, r: 4, alpha: 0.9 });
        }
        return;
      }

      myTarget = { x: Math.min(0.94, Math.max(0.06, nx)), y: Math.min(0.90, Math.max(0.10, ny)) };
      clickMarkers.push({ x: myTarget.x, y: myTarget.y, r: 4, alpha: 0.85 });
    });

    // 우클릭 & 개발자 도구 주요 단축키 차단 (기본 방지용)
    document.addEventListener('contextmenu', (e) => {
      if (['INPUT', 'TEXTAREA'].includes(e.target?.tagName)) return;
      e.preventDefault();
    });

    window.addEventListener('keydown', (e) => {
      const upper = (e.key || '').toUpperCase();
      if (
        e.code === 'F12' ||
        ((e.ctrlKey || e.metaKey) && e.shiftKey && ['I', 'J', 'C'].includes(upper)) ||
        ((e.ctrlKey || e.metaKey) && upper === 'U')
      ) {
        e.preventDefault();
        return;
      }
      keysPressed[e.code] = true;
      const typing = ['INPUT', 'SELECT', 'TEXTAREA'].includes(document.activeElement?.tagName);
      if (e.code === 'Backquote' && (bossActive || !typing)) {
        e.preventDefault();
        toggleBossMode();
        return;
      }
      if (bossActive || typing) return;
      const modalOpen = ['welcomeModal', 'settingsModal', 'rulesModal', 'dropModal', 'giftModal']
        .some((id) => !$(id)?.classList.contains('hidden'));
      const workActive = $('stab-work')?.classList.contains('active');
      if (workActive && !modalOpen && !e.repeat && (
        e.code === 'KeyZ' || e.code === 'KeyX' ||
        (e.code === 'Space' && (inLobby || activeGameTab !== 'plinko'))
      )) {
        e.preventDefault();
        doWorkClick();
        const wb = $('workClickBtn');
        if (wb) {
          wb.classList.add('kb-press');
          setTimeout(() => wb.classList.remove('kb-press'), 70);
        }
        return;
      }
      const snp = (!inLobby && activeGameTab === 'seoul') ? window.RoyalSeoul.getNearPlayer() : null;
      if (e.code === 'KeyE' && snp) {
        e.preventDefault();
        openGiftModal(snp, true);
      } else if (e.code === 'KeyE' && inLobby && nearZone) {
        e.preventDefault();
        openTable(nearZone.id);
      } else if (e.code === 'Space' && !inLobby && activeGameTab === 'plinko') {
        e.preventDefault();
        pkDropBall();
      } else if (e.code === 'Escape' && !inLobby) {
        e.preventDefault();
        returnToLobby();
      }
    });
    window.addEventListener('keyup', (e) => {
      keysPressed[e.code] = false;
    });

    // 보스 키 위장 화면 모드 전환 (위장 화면 내부 + 프로필 설정창 양쪽 모두 지원)
    document.querySelectorAll('.bs-btn, .boss-pick-btn').forEach((btn) => {
      btn.addEventListener('click', () => setBossScreen(btn.dataset.boss));
    });

    // 사이드 탭
    document.querySelectorAll('.stab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.stab-btn').forEach((b) => b.classList.remove('active'));
        document.querySelectorAll('.stab-content').forEach((c) => c.classList.remove('active'));
        btn.classList.add('active');
        $('stab-' + btn.dataset.stab).classList.add('active');
      });
    });
    $('rankSeasonCurBtn').addEventListener('click', () => {
      rankSeasonView = 'cur';
      $('rankSeasonCurBtn').classList.add('active');
      $('rankSeason1Btn').classList.remove('active');
      renderRank();
    });
    $('rankSeason1Btn').addEventListener('click', async () => {
      rankSeasonView = 's1';
      $('rankSeason1Btn').classList.add('active');
      $('rankSeasonCurBtn').classList.remove('active');
      renderRank();
      await loadSeasonHistoryIfNeeded();
      if (rankSeasonView === 's1') renderRank();
    });
    if ($('rankWealthTotalBtn')) {
      $('rankWealthTotalBtn').addEventListener('click', () => {
        rankWealthView = 'total';
        $('rankWealthTotalBtn').classList.add('active');
        $('rankWealthWalletBtn')?.classList.remove('active');
        renderRank();
      });
    }
    if ($('rankWealthWalletBtn')) {
      $('rankWealthWalletBtn').addEventListener('click', () => {
        rankWealthView = 'wallet';
        $('rankWealthWalletBtn').classList.add('active');
        $('rankWealthTotalBtn')?.classList.remove('active');
        renderRank();
      });
    }

    // 칩 랙
    document.querySelectorAll('.chip-denom').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.chip-denom').forEach((b) => b.classList.remove('selected'));
        btn.classList.add('selected');
        const rawVal = btn.dataset.val;
        selectedChipVal = (rawVal === 'all' || rawVal === 'half' || String(rawVal).startsWith('pct:')) ? rawVal : Number(rawVal);
        sfxChip();
        if (!inLobby && activeGameTab === 'holdem' && hdMode === 'solo' && hdPhase !== 'betting') {
          const pick = getChipAmountToPlace();
          if (pick > 0 && $('hdRaiseInput')) {
            $('hdRaiseInput').value = String(pick);
            renderHoldem();
          }
        }
      });
    });
    const customChipEl = $('customChipInput');
    if (customChipEl) {
      ['input', 'change', 'focus'].forEach((ev) => {
        customChipEl.addEventListener(ev, () => {
          if (ev === 'focus' && !customChipEl.value) return;
          document.querySelectorAll('.chip-denom').forEach((b) => b.classList.remove('selected'));
          selectedChipVal = 'custom';
          if (!inLobby && activeGameTab === 'holdem' && hdMode === 'solo' && hdPhase !== 'betting') {
            const pick = getChipAmountToPlace();
            if (pick > 0 && $('hdRaiseInput')) {
              $('hdRaiseInput').value = String(pick);
              renderHoldem();
            }
          }
        });
      });
    }

    // 바카라
    document.querySelectorAll('.bac-zone').forEach((z) => z.addEventListener('click', () => placeBacBet(z.dataset.bet)));
    $('bacClearBtn').addEventListener('click', clearBacBets);
    $('bacRebetBtn').addEventListener('click', rebetBac);
    $('bacDealBtn').addEventListener('click', dealBaccarat);

    // 블랙잭
    $('bjBetZone').addEventListener('click', placeBjBet);
    $('bjClearBtn').addEventListener('click', clearBjBet);
    $('bjDealBtn').addEventListener('click', dealBlackjack);
    $('bjHitBtn').addEventListener('click', bjHit);
    $('bjStandBtn').addEventListener('click', bjStand);
    $('bjDoubleBtn').addEventListener('click', bjDouble);

    // 룰렛
    document.querySelectorAll('.r-zone').forEach((z) => z.addEventListener('click', () => placeRouletteBet(z.dataset.zone)));
    $('rClearBtn').addEventListener('click', clearRouletteBets);
    $('rRebetBtn').addEventListener('click', rebetRoulette);
    $('rSpinBtn').addEventListener('click', spinRoulette);

    // 경마
    $('hClearBtn').addEventListener('click', clearHorseBets);
    $('hRebetBtn').addEventListener('click', rebetHorse);
    $('hStartBtn').addEventListener('click', startHorseRace);

    // 식보
    document.querySelectorAll('.sb-zone').forEach((z) => z.addEventListener('click', () => placeSicboBet(z.dataset.zone)));
    $('sbClearBtn').addEventListener('click', clearSicboBets);
    $('sbRebetBtn').addEventListener('click', rebetSicbo);
    $('sbRollBtn').addEventListener('click', rollSicbo);

    // 칩 뿌리기 모달
    $('dropChipsBtn').addEventListener('click', () => {
      updateAmtKoPreview('dropAmtInput', 'dropAmtPreview');
      $('dropModal').classList.remove('hidden');
    });
    $('closeDropBtn').addEventListener('click', () => $('dropModal').classList.add('hidden'));
    $('dropModal').addEventListener('click', (e) => {
      if (e.target.id === 'dropModal') $('dropModal').classList.add('hidden');
    });
    document.querySelectorAll('.drop-amt-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const amt = Number(btn.dataset.amt) || 1000;
        if ($('dropAmtInput')) $('dropAmtInput').value = String(amt);
        updateAmtKoPreview('dropAmtInput', 'dropAmtPreview');
      });
    });
    ['input', 'change'].forEach((ev) => {
      $('dropAmtInput')?.addEventListener(ev, () => updateAmtKoPreview('dropAmtInput', 'dropAmtPreview'));
    });
    $('dropSendBtn').addEventListener('click', () => {
      const amt = parsePositiveAmt($('dropAmtInput')?.value, 100, 10000000000, null);
      if (!amt) { toast('뿌릴 금액은 100 ~ 10,000,000,000 칩 사이로 입력하세요.', 'lose'); return; }
      $('dropModal').classList.add('hidden');
      publishDrop(amt);
    });

    // 슬롯
    $('slotSpinBtn').addEventListener('click', spinSlots);
    $('slotAutoBtn').addEventListener('click', () => toggleSlotAuto());

    // 플링코
    $('plinkoDropBtn').addEventListener('click', pkDropBall);
    $('plinkoAutoBtn').addEventListener('click', () => togglePlinkoAuto());
    document.querySelectorAll('.pk-risk-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        pkRisk = btn.dataset.risk;
        document.querySelectorAll('.pk-risk-btn').forEach((b) => b.classList.toggle('active', b === btn));
        drawPlinko();
      });
    });

    // 하이로우
    $('hlStartBtn').addEventListener('click', startHilo);
    $('hlHighBtn').addEventListener('click', () => guessHilo('high'));
    $('hlLowBtn').addEventListener('click', () => guessHilo('low'));
    $('hlCashBtn').addEventListener('click', cashoutHilo);

    // 비디오 포커
    $('vpBetAddBtn').addEventListener('click', vpAddBet);
    $('vpBetClearBtn').addEventListener('click', vpClearBet);
    $('vpActionBtn').addEventListener('click', vpAction);

    // 텍사스 홀덤 (1:1 & 멀티)
    $('hdModeSoloBtn').addEventListener('click', () => hdmSetMode('solo'));
    $('hdModeMultiBtn').addEventListener('click', () => hdmSetMode('multi'));
    $('hdBetAddBtn').addEventListener('click', hdAddBet);
    $('hdBetClearBtn').addEventListener('click', hdClearBet);
    $('hdDealBtn').addEventListener('click', hdDeal);
    $('hdFoldBtn').addEventListener('click', hdFold);
    $('hdCheckBtn').addEventListener('click', () => hdAdvance(false));
    $('hdRaiseBtn').addEventListener('click', () => hdAdvance(true));
    $('hdHalfBtn')?.addEventListener('click', () => {
      const halfAmt = Math.floor((state.chips || 0) / 2);
      if (halfAmt < 1) { toast('베팅할 칩이 없습니다!', 'lose'); return; }
      hdAdvance(true, halfAmt);
    });
    $('hdAllInBtn')?.addEventListener('click', () => {
      const allAmt = Math.floor(state.chips || 0);
      if (allAmt < 1) { toast('올인할 칩이 없습니다!', 'lose'); return; }
      hdAdvance(true, allAmt);
    });
    ['input', 'change'].forEach((ev) => {
      $('hdRaiseInput').addEventListener(ev, () => renderHoldem());
      $('hdmRaiseInput').addEventListener(ev, () => renderHoldemMulti());
    });
    $('hdmJoinBtn').addEventListener('click', hdmJoin);
    $('hdmLeaveBtn').addEventListener('click', hdmLeave);
    $('hdmStartBtn').addEventListener('click', hdmStart);
    $('hdmFoldBtn').addEventListener('click', () => hdmAct('fold'));
    $('hdmCallBtn').addEventListener('click', () => hdmAct('call'));
    $('hdmRaiseBtn').addEventListener('click', () => hdmAct('raise'));
    $('hdmHalfBtn')?.addEventListener('click', () => hdmAct('half'));
    $('hdmAllInBtn')?.addEventListener('click', () => hdmAct('allin'));
    $('hdmRefreshRoomsBtn')?.addEventListener('click', hdmRefreshRooms);
    $('hdmOpenCreateBtn')?.addEventListener('click', () => $('hdmCreateBox')?.classList.toggle('hidden'));
    $('hdmCancelCreateBtn')?.addEventListener('click', () => $('hdmCreateBox')?.classList.add('hidden'));
    $('hdmCreateRoomBtn')?.addEventListener('click', hdmCreateRoom);
    document.querySelectorAll('.hdm-blind-preset').forEach((b) => {
      b.addEventListener('click', () => {
        if ($('hdmNewRoomBlind')) $('hdmNewRoomBlind').value = b.dataset.val;
      });
    });
    $('hdmBlindApplyBtn')?.addEventListener('click', async () => {
      const seats = hdmSeatsOf(hdmState);
      const isHost = !hdmState || !seats.length || hdmState.hostId === state.playerId || !seats.some((s) => s.id === hdmState.hostId);
      if (hdmInHand(hdmState) || !isHost) return;
      const nextBase = parsePositiveAmt($('hdmBlindInput')?.value, 100, 100000000000000, null);
      if (!nextBase) { toast('기본 판돈은 100 ~ 1,000억 사이로 입력해주세요!', 'lose'); return; }
      if (hdmState) {
        const next = { ...hdmState, hostId: hdmState.hostId || state.playerId, baseBet: nextBase, updatedAt: Date.now() };
        await hdmPush(next);
        toast(`기본 판돈이 ${fmt(nextBase)} 칩으로 변경되었습니다!`, 'win');
      } else {
        renderHoldemMulti();
      }
    });

    // 데일리 로또
    $('lottoAutoBtn').addEventListener('click', lottoAutoPick);
    $('lottoClearBtn').addEventListener('click', () => { lottoPicked = []; renderLotto(); });
    $('lottoBuyBtn').addEventListener('click', buyLottoTicket);
    document.querySelectorAll('.lotto-bulk-btn').forEach((btn) => {
      btn.addEventListener('click', () => buyLottoAutoBulk(Number(btn.dataset.qty)));
    });
    $('lottoBulkBuyBtn')?.addEventListener('click', () => buyLottoAutoBulk($('lottoBulkQty')?.value));

    // 친구 칩 후원 모달
    $('closeGiftBtn').addEventListener('click', () => $('giftModal').classList.add('hidden'));
    $('giftModal').addEventListener('click', (e) => {
      if (e.target.id === 'giftModal') $('giftModal').classList.add('hidden');
    });
    document.querySelectorAll('.gift-amt-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const amt = Number(btn.dataset.amt) || 1000;
        if ($('giftAmtInput')) $('giftAmtInput').value = String(amt);
        updateAmtKoPreview('giftAmtInput', 'giftAmtPreview');
      });
    });
    ['input', 'change'].forEach((ev) => {
      $('giftAmtInput')?.addEventListener(ev, () => updateAmtKoPreview('giftAmtInput', 'giftAmtPreview'));
    });
    $('giftSendBtn').addEventListener('click', () => {
      if (!pendingGiftTarget) return;
      const amt = parsePositiveAmt($('giftAmtInput')?.value, 100, 10000000000, null);
      if (!amt) { toast('후원 금액은 100 ~ 10,000,000,000 칩 사이로 입력하세요.', 'lose'); return; }
      const target = pendingGiftTarget;
      $('giftModal').classList.add('hidden');
      giftChipsTo(target, amt);
    });

    // 카지노 알바 (노가다), 금고 통장 & 대출
    $('workClickBtn').addEventListener('click', doWorkClick);
    document.querySelectorAll('.bank-preset-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.bankPreset;
        const wallet = Math.max(0, Math.floor(Number(state.chips) || 0));
        const bal = Math.max(0, Math.floor(Number(state.bankBalance) || 0));
        let val = 0;
        if (key === 'w10') val = Math.floor(wallet * 0.1);
        else if (key === 'w50') val = Math.floor(wallet * 0.5);
        else if (key === 'wall') val = wallet;
        else if (key === 'ball') val = bal;
        if ($('bankAmtInput')) $('bankAmtInput').value = val > 0 ? String(val) : '';
        updateAmtKoPreview('bankAmtInput', 'bankAmtPreview');
      });
    });
    if ($('bankAmtInput')) {
      $('bankAmtInput').addEventListener('input', () => updateAmtKoPreview('bankAmtInput', 'bankAmtPreview'));
      $('bankAmtInput').addEventListener('change', () => updateAmtKoPreview('bankAmtInput', 'bankAmtPreview'));
    }
    if ($('bankDepositBtn')) {
      $('bankDepositBtn').addEventListener('click', () => {
        const maxW = Math.max(1, Math.floor(Number(state.chips) || 0));
        const amt = parsePositiveAmt($('bankAmtInput')?.value, 1, maxW, null);
        if (!amt) { toast(`입금 금액은 1 ~ ${fmt(state.chips || 0)} 칩 사이로 입력하세요.`, 'lose'); return; }
        bankDeposit(amt);
      });
    }
    if ($('bankWithdrawBtn')) {
      $('bankWithdrawBtn').addEventListener('click', () => {
        const bal = Math.max(0, Math.floor(Number(state.bankBalance) || 0));
        const amt = parsePositiveAmt($('bankAmtInput')?.value, 1, Math.max(1, bal), null);
        if (!amt) { toast(`출금 금액은 1 ~ ${fmt(bal)} 칩 사이로 입력하세요.`, 'lose'); return; }
        bankWithdraw(amt);
      });
    }
    document.querySelectorAll('.loan-preset-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        if ($('loanAmtInput')) $('loanAmtInput').value = btn.dataset.amt || '10000';
      });
    });
    $('loanBorrowBtn').addEventListener('click', borrowLoan);
    $('loanRepayPartBtn').addEventListener('click', () => {
      const debt = state.debt || 0;
      const amt = parsePositiveAmt($('loanAmtInput')?.value, 1, debt, Math.min(1000, debt));
      if (!amt) { toast(`상환 금액은 1 ~ ${fmt(debt)} 칩 사이로 입력하세요.`, 'lose'); return; }
      repayLoan(amt);
    });
    $('loanRepayAllBtn').addEventListener('click', () => repayLoan(state.debt || 0));

    const jpOv = $('jackpotOverlay');
    if (jpOv) {
      jpOv.addEventListener('click', () => {
        jpOv.classList.add('hidden');
        if (jackpotOverlayTimer) { clearTimeout(jackpotOverlayTimer); jackpotOverlayTimer = null; }
      });
    }

    // 상단 유틸
    function openRules(tabId) {
      const target = tabId || 'lobby';
      document.querySelectorAll('.rtab-btn').forEach((b) => b.classList.toggle('active', b.dataset.rule === target));
      document.querySelectorAll('.rules-panel').forEach((p) => p.classList.toggle('active', p.id === 'rule-' + target));
      $('rulesModal').classList.remove('hidden');
    }
    $('rulesBtn').addEventListener('click', () => openRules(inLobby ? 'lobby' : activeGameTab));
    $('tableRulesBtn').addEventListener('click', () => openRules(activeGameTab));
    $('closeRulesBtn').addEventListener('click', () => $('rulesModal').classList.add('hidden'));
    $('rulesModal').addEventListener('click', (e) => {
      if (e.target.id === 'rulesModal') $('rulesModal').classList.add('hidden');
    });
    document.querySelectorAll('.rtab-btn').forEach((btn) => {
      btn.addEventListener('click', () => openRules(btn.dataset.rule));
    });

    $('soundBtn').addEventListener('click', () => {
      state.muted = !state.muted;
      $('soundBtn').textContent = state.muted ? '🔇' : '🔊';
      saveState();
    });

    // 채팅 채널 전환 (전체 / 현재 방) & 알림 끄기/켜기
    document.querySelectorAll('.ch-btn[data-ch]').forEach((btn) => {
      btn.addEventListener('click', () => {
        chatChannel = btn.dataset.ch;
        updateChannelButtons();
        renderChatLog();
      });
    });
    $('alertToggleBtn').addEventListener('click', () => {
      state.hideAlerts = !state.hideAlerts;
      saveState();
      updateChannelButtons();
      renderChatLog();
    });

    // 채팅
    $('chatForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const text = $('chatInput').value.trim();
      if (!text) return;
      $('chatInput').value = '';
      publishChat(text, 'chat');
    });
    document.querySelectorAll('.emote-btn').forEach((btn) => {
      if (!btn.dataset.msg) return;
      btn.addEventListener('click', () => publishChat(btn.dataset.msg, 'chat'));
    });

    // 아바타 그리드 생성기 (includePremium=true면 상점 해금 아바타 포함)
    function makeAvGrid(elId, current, onPick, includePremium = false) {
      const box = $(elId);
      box.innerHTML = '';
      const addAvBtn = (av, locked = false, title = '') => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'av-opt' + (av === current ? ' selected' : '');
        b.textContent = av;
        if (title) b.title = title;
        if (locked) {
          b.disabled = true;
          b.style.opacity = '0.32';
          b.style.cursor = 'not-allowed';
        } else {
          b.addEventListener('click', () => {
            onPick(av);
            box.querySelectorAll('.av-opt').forEach((x) => x.classList.remove('selected'));
            b.classList.add('selected');
          });
        }
        box.appendChild(b);
      };
      AVATARS.forEach((av) => addAvBtn(av, false, '기본 아바타'));
      if (includePremium) {
        const ownedSet = new Set(state.ownedAvatars || []);
        SHOP_AVATARS.forEach((it) => {
          const unlocked = ownedSet.has(it.av);
          addAvBtn(it.av, !unlocked, unlocked ? `${it.name} (보유)` : `${it.name} · 상점에서 ${fmt(it.price)} 칩으로 해금`);
        });
      }
    }

    let welcomeAv = state.avatar;
    makeAvGrid('welcomeAvatarGrid', welcomeAv, (av) => { welcomeAv = av; });
    $('welcomeForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const errEl = $('welcomeError');
      const submitBtn = $('welcomeSubmitBtn');
      errEl.classList.add('hidden');

      const rawName = $('welcomeNameInput').value.trim();
      const rawPass = $('welcomePassInput').value;
      if (!rawName) {
        errEl.textContent = '닉네임을 입력해주세요.';
        errEl.classList.remove('hidden');
        return;
      }
      if (rawPass.length < 4) {
        errEl.textContent = '비밀번호는 4자 이상 입력해주세요.';
        errEl.classList.remove('hidden');
        return;
      }

      const name = rawName.slice(0, 12);
      const accKey = normalizeAccountKey(name);

      submitBtn.disabled = true;
      submitBtn.textContent = '확인 중...';

      try {
        let existing = null;
        const fb = getFbBase();
        if (fb) {
          const res = await fetchWithTimeout(`${fb}/accounts/${encodeURIComponent(accKey)}.json`);
          if (res.ok) existing = await res.json();
          // 1) 변경된 닉네임 별칭(nickAliases) 조회
          if (!existing) {
            try {
              const alRes = await fetchWithTimeout(`${fb}/rooms/${encodeURIComponent(getRoom())}/tables/nickAliases/${encodeURIComponent(accKey)}.json`);
              if (alRes.ok) {
                const realId = await alRes.json();
                if (realId && typeof realId === 'string') {
                  const r2 = await fetchWithTimeout(`${fb}/accounts/${encodeURIComponent(realId)}.json`);
                  if (r2.ok) existing = await r2.json();
                }
              }
            } catch {}
          }
          // 2) 별칭이 없는 기존 닉변 계정도 display name으로 자동 검색
          if (!existing) {
            try {
              const allRes = await fetchWithTimeout(`${fb}/accounts.json`);
              if (allRes.ok) {
                const all = (await allRes.json()) || {};
                const hit = Object.values(all).find((a) => a && normalizeAccountKey(a.name) === accKey);
                if (hit) existing = hit;
              }
            } catch {}
          }
        }
        if (!existing) {
          const localAll = loadLocalAccounts();
          if (localAll[accKey]) existing = localAll[accKey];
          else existing = Object.values(localAll).find((a) => a && normalizeAccountKey(a.name) === accKey) || null;
        }

        if (existing) {
          const realKey = existing.accountKey || accKey;
          const verified = await verifyPassword(realKey, rawPass, existing.passHash);
          if (!verified.ok) {
            errEl.textContent = verified.reason === 'no_crypto'
              ? '이 계정은 보안 해시(PBKDF2)로 보호됩니다. HTTPS 환경에서 로그인해주세요.'
              : '이미 사용 중인 닉네임입니다. 비밀번호가 일치하지 않습니다.';
            errEl.classList.remove('hidden');
            return;
          }
          let upgraded = false;
          if (!String(existing.passHash).startsWith('pbkdf2$') && window.crypto && window.crypto.subtle) {
            existing.passHash = await createPasswordHash(realKey, rawPass);
            existing.updatedAt = Date.now();
            upgraded = true;
          }
          applyAccountData(existing);
          try { localStorage.setItem(SAVE_KEY, JSON.stringify(state)); } catch {}
          // 기존 닉변 계정(accountKey !== 현재 표시 닉네임) 로그인 시 자동으로 새 닉으로 이전
          const desiredKey = normalizeAccountKey(existing.name);
          let migrated = false;
          if (desiredKey && desiredKey !== realKey) {
            let canMigrate = false;
            if (fb) {
              try {
                const chkRes = await fetchWithTimeout(`${fb}/accounts/${encodeURIComponent(desiredKey)}.json`);
                const chkHit = chkRes.ok ? await chkRes.json() : undefined;
                if (chkHit === null) canMigrate = true;
              } catch {}
            } else {
              const localAll = loadLocalAccounts();
              if (!localAll[desiredKey]) canMigrate = true;
            }
            if (canMigrate) {
              const nextHash = !String(state.passHash).startsWith('pbkdf2$')
                ? await createPasswordHash(desiredKey, rawPass)
                : state.passHash;
              const mig = await migrateAccountKey(realKey, desiredKey, existing.name, nextHash, realKey);
              migrated = !!mig.ok;
            }
          }
          if (!migrated) {
            if (upgraded) await pushAccountToCloud(true);
            else saveAccountToLocalStore(extractAccountPayload());
          }
          refreshAllGameViews();
          $('welcomeModal').classList.add('hidden');
          toast(
            migrated
              ? `로그인 완료! 계정 ID가 "${state.name}"(으)로 깔끔하게 이전되었습니다.`
              : `로그인 완료! ${state.name}님 환영합니다.`,
            'win'
          );
          publishChat(`👋 ${state.avatar} ${state.name}님이 입장했습니다!`, 'sys');
        } else {
          // 신규 계정 생성 (PBKDF2-SHA256 해시 + 시즌 2 기본 100,000 칩 지급)
          const passHash = await createPasswordHash(accKey, rawPass);
          const fresh = {
            accountKey: accKey,
            name,
            passHash,
            avatar: welcomeAv,
            season: CURRENT_SEASON,
            chips: SEASON_START_CHIPS,
            totalWagered: 0,
            winStreak: 0,
            bankruptCount: 0,
            hasJackpot: false,
            hasUnderdog: false,
            giftedTotal: 0,
            claimedDrops: [],
            baccaratRoadmap: ['B', 'B', 'P', 'T', 'B', 'P', 'P', 'B'],
            rouletteHistory: [17, 0, 32, 4, 21, 15],
            horseHistory: [1, 3, 2, 5, 1],
            horseRound: 1,
            sicboHistory: [{ sum: 12, type: 'big' }, { sum: 7, type: 'small' }, { sum: 15, type: 'big' }],
            updatedAt: Date.now(),
          };
          applyAccountData(fresh);
          try { localStorage.setItem(SAVE_KEY, JSON.stringify(state)); } catch {}
          await pushAccountToCloud(true, true);
          refreshAllGameViews();
          $('welcomeModal').classList.add('hidden');
          toast(`신규 계정 생성 완료! ${fmt(SEASON_START_CHIPS)} 칩 지급`, 'win');
          publishChat(`👋 ${state.avatar} ${state.name}님이 VIP 테이블에 처음 입장했습니다!`, 'sys');
        }
        if (fb) syncFirebase();
      } catch {
        errEl.textContent = '로그인 처리 중 오류가 발생했습니다. 다시 시도해주세요.';
        errEl.classList.remove('hidden');
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = '로그인 / 신규 입장';
      }
    });

    let setAv = state.avatar;
    $('settingsBtn').addEventListener('click', () => {
      $('setNameInput').value = state.name;
      $('setNameInput').disabled = false;
      $('setPassConfirmInput').value = '';
      $('setPassError').classList.add('hidden');
      $('setPassField').classList.toggle('hidden', !state.loggedIn);
      const badge = $('accountSyncBadge');
      if (getFbBase() && state.loggedIn) {
        badge.textContent = `● 클라우드 동기화 활성 (로그인 ID: ${state.accountKey})`;
        badge.classList.add('live');
      } else if (state.loggedIn) {
        badge.textContent = `로컬 계정 저장 중 (로그인 ID: ${state.accountKey})`;
        badge.classList.remove('live');
      } else {
        badge.textContent = `게스트 모드 (${state.name})`;
        badge.classList.remove('live');
      }
      setAv = state.avatar;
      makeAvGrid('setAvatarGrid', setAv, (av) => { setAv = av; }, true);
      document.querySelectorAll('.boss-pick-btn').forEach((b) => b.classList.toggle('active', b.dataset.boss === bossScreen));
      $('settingsModal').classList.remove('hidden');
    });
    $('chatProfileBtn').addEventListener('click', () => {
      $('settingsBtn').click();
      setTimeout(() => $('setNameInput').focus(), 60);
    });
    $('closeSettingsBtn').addEventListener('click', () => $('settingsModal').classList.add('hidden'));
    $('settingsModal').addEventListener('click', (e) => {
      if (e.target.id === 'settingsModal') $('settingsModal').classList.add('hidden');
    });

    $('saveSetBtn').addEventListener('click', async () => {
      const prev = state.name;
      const nextName = ($('setNameInput').value.trim() || state.name).slice(0, 12);
      const errEl = $('setPassError');
      errEl.classList.add('hidden');

      let migratedOnSave = false;
      if (state.loggedIn && nextName !== prev) {
        if (hasActiveRoundOrBet()) {
          errEl.textContent = '진행 중인 게임이나 베팅을 먼저 마친 뒤 닉네임을 변경해주세요.';
          errEl.classList.remove('hidden');
          return;
        }
        if (hdmSeatsOf(hdmState).some((s) => s.id === state.playerId)) {
          errEl.textContent = '홀덤 멀티 좌석에서 먼저 나간 뒤 닉네임을 변경해주세요.';
          errEl.classList.remove('hidden');
          return;
        }
        const pw = $('setPassConfirmInput').value;
        if (!pw) {
          errEl.textContent = '닉네임을 변경하려면 현재 비밀번호를 입력해주세요.';
          errEl.classList.remove('hidden');
          $('setPassConfirmInput').focus();
          return;
        }
        const saveBtn = $('saveSetBtn');
        saveBtn.disabled = true;
        saveBtn.textContent = '확인 중...';
        try {
          const check = await verifyPassword(state.accountKey, pw, state.passHash);
          if (!check.ok) {
            errEl.textContent = check.reason === 'no_crypto'
              ? 'HTTPS 환경에서만 비밀번호 확인이 가능합니다.'
              : '비밀번호가 일치하지 않습니다.';
            errEl.classList.remove('hidden');
            return;
          }
          // 닉네임 중복(유니크) 검사: 다른 계정의 ID / 현재 닉네임 / 별칭과 겹치면 차단
          const oldKey = state.accountKey;
          const oldAlias = normalizeAccountKey(prev);
          const newKey = normalizeAccountKey(nextName);
          const fbCheck = getFbBase();
          if (fbCheck && newKey && newKey !== oldKey) {
            const [accRes, alRes] = await Promise.all([
              fetchWithTimeout(`${fbCheck}/accounts/${encodeURIComponent(newKey)}.json`),
              fetchWithTimeout(`${fbCheck}/rooms/${encodeURIComponent(getRoom())}/tables/nickAliases/${encodeURIComponent(newKey)}.json`),
            ]);
            const accHit = accRes.ok ? await accRes.json() : null;
            const alHit = alRes.ok ? await alRes.json() : null;
            if ((accHit && accHit.accountKey !== oldKey) || (alHit && alHit !== oldKey)) {
              errEl.textContent = '이미 다른 사람이 사용 중인 닉네임입니다!';
              errEl.classList.remove('hidden');
              $('setNameInput').focus();
              return;
            }
            try {
              const allRes = await fetchWithTimeout(`${fbCheck}/accounts.json`);
              if (allRes.ok) {
                const all = (await allRes.json()) || {};
                const dup = Object.values(all).find((a) =>
                  a && a.accountKey !== oldKey && normalizeAccountKey(a.name) === newKey
                );
                if (dup) {
                  errEl.textContent = '이미 다른 사람이 사용 중인 닉네임입니다!';
                  errEl.classList.remove('hidden');
                  $('setNameInput').focus();
                  return;
                }
              }
            } catch {}
          } else if (!fbCheck && newKey && newKey !== oldKey) {
            const localAll = loadLocalAccounts();
            const dup = (localAll[newKey] && localAll[newKey].accountKey !== oldKey)
              || Object.values(localAll).find((a) => a && a.accountKey !== oldKey && normalizeAccountKey(a.name) === newKey);
            if (dup) {
              errEl.textContent = '이미 다른 사람이 사용 중인 닉네임입니다!';
              errEl.classList.remove('hidden');
              $('setNameInput').focus();
              return;
            }
          }
          // A안: accountKey 자체를 새 닉네임으로 완전 이전 (선 복사·검증 → 후 옛 키 삭제)
          if (newKey && newKey !== oldKey) {
            const nextPassHash = !String(state.passHash).startsWith('pbkdf2$')
              ? await createPasswordHash(newKey, pw)
              : state.passHash;
            const prevAv = state.avatar;
            state.avatar = setAv;
            const mig = await migrateAccountKey(oldKey, newKey, nextName, nextPassHash, oldAlias);
            if (!mig.ok) {
              state.avatar = prevAv;
              errEl.textContent = '닉네임 이전 중 네트워크 오류가 발생했습니다. 다시 시도해주세요.';
              errEl.classList.remove('hidden');
              return;
            }
            migratedOnSave = true;
          }
        } finally {
          saveBtn.disabled = false;
          saveBtn.textContent = '저장';
        }
      }

      const prevFb = getFbBase();
      const prevAvatar = state.avatar;
      state.name = nextName;
      state.avatar = setAv;
      // 설정에서 다른 이모지 아바타를 선택해 저장하면 이모지 프로필로 자동 전환 (도트 코디는 보관!)
      if (setAv !== prevAvatar) state.charUseLook = false;
      state.room = state.room || 'royal';
      state.firebaseUrl = DEFAULT_FIREBASE_URL;
      state.profileSet = true;
      saveState();
      if (state.loggedIn && !migratedOnSave && (prev !== state.name || setAv !== prevAvatar || (getFbBase() && !prevFb))) {
        pushAccountToCloud(true);
      }
      $('settingsModal').classList.add('hidden');
      if (prev !== state.name) publishChat(`✏️ ${prev} → ${state.name} 닉네임 변경`, 'sys');
      updateHeader();
      startSync();
    });

    $('logoutBtn').addEventListener('click', async () => {
      if (hasActiveRoundOrBet()) {
        toast('진행 중인 게임이나 베팅을 먼저 마쳐주세요!', 'lose');
        return;
      }
      if (state.loggedIn) await pushAccountToCloud(true);
      state.loggedIn = false;
      state.profileSet = false;
      state.accountKey = '';
      state.passHash = '';
      try { localStorage.setItem(SAVE_KEY, JSON.stringify(state)); } catch {}
      $('settingsModal').classList.add('hidden');
      $('welcomeNameInput').value = '';
      $('welcomePassInput').value = '';
      $('welcomeError').classList.add('hidden');
      $('welcomeModal').classList.remove('hidden');
      setTimeout(() => $('welcomeNameInput').focus(), 80);
    });

    window.addEventListener('beforeunload', () => {
      if (state.loggedIn && state.accountKey && state.passHash) {
        saveAccountToLocalStore(extractAccountPayload());
      }
    });

    $('resetBtn').addEventListener('click', () => {
      if (!confirm('저장된 칩, VIP 등급, 닉네임을 모두 초기화할까요?')) return;
      localStorage.removeItem(SAVE_KEY);
      location.reload();
    });

    window.addEventListener('resize', () => {
      resizeConfetti();
      if (inLobby) resizeLobby();
      if (activeGameTab === 'roulette') resizeRoulette();
      if (activeGameTab === 'plinko') resizePlinko();
      if (activeGameTab === 'seoul') window.RoyalSeoul.resize();
    });
  }

  // =========================================================
  // 캐릭터 옷장 / 뽑기 UI (도트 렌더러·카탈로그는 avatar-art.js로 분리)
  // =========================================================
  const GACHA_COST_1 = 100000000;   // 1회 1억
  const GACHA_COST_10 = 900000000;  // 10연 9억 (10% 할인)
  let gachaSpinning = false;
  let gachaLastResults = [];
  let gachaLastMsg = '1회 1억 · 10연 9억! 한정판 펫 8종에 도전하세요!';
  let gachaLastIcon = '🎰';

  function isCharPartOwned(cat, id) {
    const map = {
      skin: CHAR_SKINS, eyes: CHAR_EYES, mouth: CHAR_MOUTHS,
      hair: CHAR_HAIRS, hairColor: CHAR_HAIR_COLORS,
      outfit: CHAR_OUTFITS, hat: CHAR_HATS, acc: CHAR_ACCS, bg: CHAR_BGS,
      pet: CHAR_PETS,
    };
    const item = (map[cat] || []).find((x) => x.id === id);
    if (!item) return true;
    if (item.gachaOnly) {
      return Array.isArray(state.charOwned) && state.charOwned.includes(`${cat}:${id}`);
    }
    if (item.price <= 0) return true;
    return Array.isArray(state.charOwned) && state.charOwned.includes(`${cat}:${id}`);
  }

  let wardrobeCat = 'face';

  function getActiveCharLook() {
    return normalizeCharLook(state.charLook || DEFAULT_CHAR_LOOK);
  }

  function ensureCharLookSaved(nextLook) {
    state.charLook = normalizeCharLook(nextLook);
    state.charUseLook = true;
    saveState();
    pushAccountToCloud(true);
    updateHeader();
    renderWardrobe();
  }

  function handleSelectCharPart(cat, item) {
    const lk = getActiveCharLook();
    const owned = isCharPartOwned(cat, item.id);
    if (owned) {
      lk[cat] = item.id;
      ensureCharLookSaved(lk);
      return;
    }
    if (item.gachaOnly) {
      toast('🎰 뽑기 탭에서만 획득할 수 있는 한정판 펫입니다!', 'lose');
      return;
    }
    if ((state.debt || 0) > 0) {
      toast('빚을 모두 갚은 뒤에 유료 꾸미기 파츠를 구매할 수 있습니다!', 'lose');
      return;
    }
    if (state.chips < item.price) {
      toast(`칩이 부족합니다! (${fmt(item.price)} 칩 필요)`, 'lose');
      return;
    }
    if (!confirm(`"${item.name}" 파츠를 ${fmt(item.price)} 칩에 구매하고 착용할까요?`)) return;
    state.chips -= item.price;
    if (!Array.isArray(state.charOwned)) state.charOwned = [];
    const key = `${cat}:${item.id}`;
    if (!state.charOwned.includes(key)) state.charOwned.push(key);
    lk[cat] = item.id;
    toast(`✨ "${item.name}" 구매 & 착용 완료!`, 'win');
    ensureCharLookSaved(lk);
  }

  function buildWdSection(grid, title, cat, items, lk) {
    const h = document.createElement('div');
    h.className = 'wd-sec-label';
    h.textContent = title;
    grid.appendChild(h);
    items.forEach((item) => {
      const owned = isCharPartOwned(cat, item.id);
      const isEq = lk[cat] === item.id;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'wd-item' + (isEq ? ' active' : '');
      const previewLook = { ...lk, [cat]: item.id };
      let badgeCls = 'cost';
      let badgeTxt = fmt(item.price);
      if (isEq) { badgeCls = 'eq'; badgeTxt = '착용중'; }
      else if (item.price <= 0) { badgeCls = 'free'; badgeTxt = '무료'; }
      else if (owned) { badgeCls = 'owned'; badgeTxt = '보유중'; }
      btn.innerHTML = `
        <div class="wd-item-thumb">${renderCharacterSvg(previewLook)}</div>
        <div class="wd-item-name">${escapeHtml(item.name)}</div>
        <span class="wd-item-price ${badgeCls}">${escapeHtml(badgeTxt)}</span>
      `;
      btn.addEventListener('click', () => handleSelectCharPart(cat, item));
      grid.appendChild(btn);
    });
  }

  function renderWardrobe() {
    const modal = $('wardrobeModal');
    if (!modal || modal.classList.contains('hidden')) return;
    const lk = getActiveCharLook();
    $('wardrobePreview').innerHTML = renderCharacterSvg(lk) + (
      lk.pet && lk.pet !== 'none'
        ? `<div class="wd-preview-pet">${renderPetSvg(lk.pet)}</div>`
        : ''
    );
    $('wardrobeCharName').textContent = `${getWealthTitle(state.chips, state.debt)} ${state.name}`;
    $('wardrobeChipsDisplay').textContent = fmt(state.chips);
    const modeBtn = $('wardrobeModeBtn');
    if (modeBtn) {
      const usingPixel = !!state.charLook && state.charUseLook !== false;
      modeBtn.textContent = usingPixel
        ? `기존 이모지(${state.avatar})로 전환`
        : '✨ 도트 캐릭터 다시 착용';
    }

    document.querySelectorAll('#wardrobeTabs .wd-tab').forEach((b) => {
      b.classList.toggle('active', b.dataset.cat === wardrobeCat);
    });

    const colorRow = $('wardrobeColorRow');
    colorRow.innerHTML = '';
    if (wardrobeCat === 'hair') {
      colorRow.classList.remove('hidden');
      CHAR_HAIR_COLORS.forEach((c) => {
        const owned = isCharPartOwned('hairColor', c.id);
        const sw = document.createElement('button');
        sw.type = 'button';
        sw.className = 'wd-swatch' + (lk.hairColor === c.id ? ' active' : '') + (!owned ? ' locked' : '');
        sw.style.background = c.hex;
        sw.title = owned ? c.name : `${c.name} (${fmt(c.price)} 칩)`;
        sw.addEventListener('click', () => handleSelectCharPart('hairColor', c));
        colorRow.appendChild(sw);
      });
    } else {
      colorRow.classList.add('hidden');
    }

    const grid = $('wardrobeGrid');
    grid.innerHTML = '';
    if (wardrobeCat === 'face') {
      buildWdSection(grid, '피부톤', 'skin', CHAR_SKINS, lk);
      buildWdSection(grid, '눈 모양', 'eyes', CHAR_EYES, lk);
      buildWdSection(grid, '표정', 'mouth', CHAR_MOUTHS, lk);
    } else if (wardrobeCat === 'hair') {
      buildWdSection(grid, '헤어스타일', 'hair', CHAR_HAIRS, lk);
    } else if (wardrobeCat === 'outfit') {
      buildWdSection(grid, '의상', 'outfit', CHAR_OUTFITS, lk);
    } else if (wardrobeCat === 'acc') {
      buildWdSection(grid, '모자 / 머리 장식', 'hat', CHAR_HATS, lk);
      buildWdSection(grid, '안경 / 목걸이', 'acc', CHAR_ACCS, lk);
    } else if (wardrobeCat === 'bg') {
      buildWdSection(grid, '배경 & 오라', 'bg', CHAR_BGS, lk);
    } else if (wardrobeCat === 'pet') {
      const h = document.createElement('div');
      h.className = 'wd-sec-label';
      h.textContent = '🐾 따라다니는 펫 & 탈것 (로비 · 서울역 표시)';
      grid.appendChild(h);
      CHAR_PETS.forEach((item) => {
        const owned = isCharPartOwned('pet', item.id);
        const isEq = lk.pet === item.id;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'wd-item' + (isEq ? ' active' : '');
        let badgeCls = 'cost';
        let badgeTxt = fmtShortKo(item.price);
        if (isEq) { badgeCls = 'eq'; badgeTxt = '동행중'; }
        else if (item.gachaOnly && !owned) { badgeCls = 'ssr'; badgeTxt = '🎰 한정'; }
        else if (item.price <= 0 && !item.gachaOnly) { badgeCls = 'free'; badgeTxt = '무료'; }
        else if (owned) { badgeCls = 'owned'; badgeTxt = '보유중'; }
        btn.innerHTML = `
          <div class="wd-item-thumb" style="display:flex;align-items:center;justify-content:center;padding:8px;">${renderPetSvg(item.id)}</div>
          <div class="wd-item-name">${escapeHtml(item.name)}</div>
          <span class="wd-item-price ${badgeCls}">${escapeHtml(badgeTxt)}</span>
        `;
        btn.addEventListener('click', () => handleSelectCharPart('pet', item));
        grid.appendChild(btn);
      });
    } else if (wardrobeCat === 'gacha') {
      const panel = document.createElement('div');
      panel.className = 'wd-gacha-panel';
      panel.innerHTML = `
        <div class="wd-gacha-stage">
          <div class="wd-gacha-icon" id="wdGachaIcon">${gachaLastIcon}</div>
          <div class="wd-gacha-msg" id="wdGachaMsg">${escapeHtml(gachaLastMsg)}</div>
        </div>
        <div class="wd-gacha-btns">
          <button type="button" class="gold-btn small" id="wdGachaRoll1Btn" ${gachaSpinning ? 'disabled' : ''}>1회 뽑기 (1억)</button>
          <button type="button" class="gold-btn small" id="wdGachaRoll10Btn" ${gachaSpinning ? 'disabled' : ''}>10연 뽑기 (9억)</button>
        </div>
        <div class="wd-gacha-odds">
          <span><b>SSR (5%)</b> 한정 펫 8종 (중복 +5억)</span>
          <span><b>SR (15%)</b> 전설 스킨·펫 (중복 +2억)</span>
          <span><b>R (30%)</b> +1.5억 ~ +2.5억 칩</span>
          <span><b>N (50%)</b> +2,000만 ~ +5,000만 칩</span>
        </div>
        <div class="wd-gacha-log" id="wdGachaLog"></div>
      `;
      grid.appendChild(panel);
      const logBox = panel.querySelector('#wdGachaLog');
      gachaLastResults.forEach((r) => {
        const row = document.createElement('div');
        row.className = `wd-gacha-row ${r.tier}`;
        row.innerHTML = `<span>${escapeHtml(r.label)}</span><strong>${escapeHtml(r.note)}</strong>`;
        logBox.appendChild(row);
      });
      panel.querySelector('#wdGachaRoll1Btn').addEventListener('click', () => runWardrobeGacha(1));
      panel.querySelector('#wdGachaRoll10Btn').addEventListener('click', () => runWardrobeGacha(10));
    } else if (wardrobeCat === 'emoji') {
      const usingEmoji = !state.charLook || state.charUseLook === false;
      const ownedSet = new Set(state.ownedAvatars || []);
      const addEmojiSection = (title, list) => {
        const h = document.createElement('div');
        h.className = 'wd-sec-label';
        h.textContent = title;
        grid.appendChild(h);
        list.forEach((it) => {
          const av = typeof it === 'string' ? it : it.av;
          const nm = typeof it === 'string' ? '기본 이모지' : it.name;
          const price = typeof it === 'string' ? 0 : it.price;
          const unlocked = price <= 0 || ownedSet.has(av);
          const isEq = usingEmoji && state.avatar === av;
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'wd-item' + (isEq ? ' active' : '');
          let badgeCls = 'cost';
          let badgeTxt = fmt(price);
          if (isEq) { badgeCls = 'eq'; badgeTxt = '착용중'; }
          else if (price <= 0) { badgeCls = 'free'; badgeTxt = '무료'; }
          else if (unlocked) { badgeCls = 'owned'; badgeTxt = '보유중'; }
          btn.innerHTML = `
            <div class="wd-item-thumb" style="display:flex;align-items:center;justify-content:center;font-size:34px;">${escapeHtml(av)}</div>
            <div class="wd-item-name">${escapeHtml(nm)}</div>
            <span class="wd-item-price ${badgeCls}">${escapeHtml(badgeTxt)}</span>
          `;
          btn.addEventListener('click', () => {
            if (!unlocked) {
              toast(`"${nm}" 아바타는 상점 탭에서 ${fmt(price)} 칩으로 구매할 수 있습니다!`, 'lose');
              return;
            }
            state.avatar = av;
            state.charUseLook = false;
            saveState();
            pushAccountToCloud(true);
            updateHeader();
            renderWardrobe();
            toast(`${av} 이모지 아바타로 변경했습니다!`, 'win');
          });
          grid.appendChild(btn);
        });
      };
      addEmojiSection('기본 아바타', AVATARS);
      addEmojiSection('프리미엄 아바타 (상점 해금)', SHOP_AVATARS);
    }
  }

  function openWardrobe() {
    if (!state.charLook) {
      state.charLook = { ...DEFAULT_CHAR_LOOK };
    }
    $('wardrobeModal').classList.remove('hidden');
    renderWardrobe();
  }

  function bindWardrobeUI() {
    $('wardrobeBtn').addEventListener('click', openWardrobe);
    $('closeWardrobeBtn').addEventListener('click', () => $('wardrobeModal').classList.add('hidden'));
    $('wardrobeModeBtn').addEventListener('click', () => {
      const usingPixel = !!state.charLook && state.charUseLook !== false;
      state.charUseLook = !usingPixel;
      saveState();
      pushAccountToCloud(true);
      updateHeader();
      renderWardrobe();
      toast(
        state.charUseLook
          ? '✨ 도트 캐릭터를 착용했습니다!'
          : `${state.avatar} 기존 이모지 아바타로 전환했습니다! (도트 코디는 그대로 보관됨)`,
        'win'
      );
    });
    $('wardrobeDoneBtn').addEventListener('click', () => {
      if (state.charLook) {
        state.charUseLook = true;
        saveState();
        pushAccountToCloud(true);
      }
      $('wardrobeModal').classList.add('hidden');
      updateHeader();
      toast('도트 캐릭터 적용 완료!', 'win');
    });
    $('wardrobeModal').addEventListener('click', (e) => {
      if (e.target.id === 'wardrobeModal') $('wardrobeModal').classList.add('hidden');
    });
    document.querySelectorAll('#wardrobeTabs .wd-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        wardrobeCat = btn.dataset.cat;
        renderWardrobe();
      });
    });
    $('wardrobeRandBtn').addEventListener('click', () => {
      const pick = (cat, list) => {
        const pool = list.filter((x) => isCharPartOwned(cat, x.id));
        return (pool.length ? pool : list)[Math.floor(Math.random() * (pool.length ? pool.length : list.length))].id;
      };
      ensureCharLookSaved({
        skin: pick('skin', CHAR_SKINS),
        eyes: pick('eyes', CHAR_EYES),
        mouth: pick('mouth', CHAR_MOUTHS),
        hair: pick('hair', CHAR_HAIRS),
        hairColor: pick('hairColor', CHAR_HAIR_COLORS),
        outfit: pick('outfit', CHAR_OUTFITS),
        hat: pick('hat', CHAR_HATS),
        acc: pick('acc', CHAR_ACCS),
        bg: pick('bg', CHAR_BGS),
        pet: getActiveCharLook().pet,
      });
    });
  }

  function runWardrobeGacha(times) {
    if (gachaSpinning) return;
    if ((state.debt || 0) > 0) {
      toast('빚을 모두 갚은 뒤에 한정판 뽑기를 이용할 수 있습니다!', 'lose');
      return;
    }
    const cost = times === 10 ? GACHA_COST_10 : GACHA_COST_1;
    if (state.chips < cost) {
      toast(`칩이 부족합니다! (${fmt(cost)} 칩 필요)`, 'lose');
      return;
    }
    state.chips -= cost;
    gachaSpinning = true;
    const b1 = $('wdGachaRoll1Btn');
    const b10 = $('wdGachaRoll10Btn');
    if (b1) b1.disabled = true;
    if (b10) b10.disabled = true;
    updateHeader();

    const spinIcons = ['🛸', '🔥', '🐉', '🏎️', '✈️', '👑', '💎', '✨'];
    let tick = 0;
    const iconEl = $('wdGachaIcon');
    const msgEl = $('wdGachaMsg');
    if (msgEl) msgEl.textContent = times === 10 ? '🎰 10연 뽑기 추첨 중...' : '🎰 한정판 추첨 중...';
    const iv = setInterval(() => {
      tick++;
      if (iconEl) iconEl.textContent = spinIcons[tick % spinIcons.length];
      sfxTick();
      if (tick >= 12) {
        clearInterval(iv);
        finishWardrobeGacha(times);
      }
    }, 75);
  }

  function finishWardrobeGacha(times) {
    if (!Array.isArray(state.charOwned)) state.charOwned = [];
    const results = [];
    let ssrHit = null;
    let totalChipReturn = 0;

    for (let i = 0; i < times; i++) {
      const r = Math.random();
      if (r < 0.05) {
        const ssr = GACHA_SSR_PETS[Math.floor(Math.random() * GACHA_SSR_PETS.length)];
        const pickId = ssr.id;
        const key = `pet:${pickId}`;
        const label = ssr.name;
        if (state.charOwned.includes(key)) {
          totalChipReturn += 500000000;
          results.push({ tier: 'ssr', label: `[SSR] ${label}`, note: '중복 +5억', petId: pickId });
        } else {
          state.charOwned.push(key);
          results.push({ tier: 'ssr', label: `[SSR] ${label}`, note: '✨ 신규 해금!', petId: pickId });
          ssrHit = { petId: pickId, label };
        }
      } else if (r < 0.20) {
        const sr = GACHA_SR_POOL[Math.floor(Math.random() * GACHA_SR_POOL.length)];
        const key = `${sr.cat}:${sr.id}`;
        if (state.charOwned.includes(key)) {
          totalChipReturn += 200000000;
          results.push({ tier: 'sr', label: `[SR] ${sr.label}`, note: '중복 +2억' });
        } else {
          state.charOwned.push(key);
          results.push({ tier: 'sr', label: `[SR] ${sr.label}`, note: '신규 획득!' });
        }
      } else if (r < 0.50) {
        const amt = (150 + Math.floor(Math.random() * 101)) * 1000000; // 1.5억 ~ 2.5억
        totalChipReturn += amt;
        results.push({ tier: 'r', label: `[R] 칩 보너스`, note: `+${fmtShortKo(amt)}` });
      } else {
        const amt = (20 + Math.floor(Math.random() * 31)) * 1000000; // 2,000만 ~ 5,000만
        totalChipReturn += amt;
        results.push({ tier: 'n', label: `[N] 위로 칩`, note: `+${fmtShortKo(amt)}` });
      }
    }

    if (totalChipReturn > 0) state.chips += totalChipReturn;
    gachaLastResults = results;
    gachaSpinning = false;

    const top = results.find((x) => x.tier === 'ssr') || results.find((x) => x.tier === 'sr') || results[0];
    if (top?.petId) {
      gachaLastIcon = renderPetSvg(top.petId);
    } else if (top?.tier === 'sr') {
      gachaLastIcon = '👑';
    } else if (top?.tier === 'r') {
      gachaLastIcon = '💰';
    } else {
      gachaLastIcon = '🎲';
    }
    gachaLastMsg = top
      ? `${top.label} — ${top.note}${totalChipReturn > 0 ? ` (총 환급 +${fmtShortKo(totalChipReturn)})` : ''}`
      : '뽑기 완료!';

    if (ssrHit) {
      const lk = getActiveCharLook();
      lk.pet = ssrHit.petId;
      state.charLook = lk;
      state.charUseLook = true;
      showBigWin('🎰 SSR 전설 당첨!', `${ssrHit.label} 획득 & 장착!!`);
      launchCoinShower(80);
      publishChat(`🎰 [SSR 대박!] ${state.name}님이 한정판 뽑기에서 ${ssrHit.label}을(를) 뽑았습니다!!`, 'win');
    } else if (results.some((x) => x.tier === 'sr')) {
      sfxWin();
      toast(`✨ SR 획득! ${gachaLastMsg}`, 'win');
    } else {
      sfxChip();
      toast(gachaLastMsg, 'win');
    }
    saveState();
    pushAccountToCloud(true);
    updateHeader();
    renderWardrobe();
  }

  // --- 초기화 ---
  function init() {
    bindWardrobeUI();
    window.RoyalSeoul.init({
      $, state, remotePlayers, myPos,
      getMyBubble: () => myBubble,
      keysPressed, getFbBase, getWealthTitle, fmtShortKo, escapeHtml, openGiftModal,
    });
    window.RoyalSeoul.bind();
    const params = new URLSearchParams(location.search);
    if (params.get('room')) state.room = params.get('room').slice(0, 20);

    // 화면 밝기 (라이트/다크 모드)
    const THEME_MODE_KEY = 'vip_casino_ui_theme';
    function applyUiTheme(mode) {
      const isLight = mode === 'light';
      document.body.classList.toggle('light-theme', isLight);
      const tb = $('themeBtn');
      if (tb) {
        tb.textContent = isLight ? '🌙' : '☀️';
        tb.title = isLight ? '다크 모드로 전환' : '라이트(밝은) 모드로 전환';
      }
      try { localStorage.setItem(THEME_MODE_KEY, isLight ? 'light' : 'dark'); } catch {}
    }
    let curUiTheme = 'dark';
    try { curUiTheme = localStorage.getItem(THEME_MODE_KEY) || 'dark'; } catch {}
    applyUiTheme(curUiTheme);
    $('themeBtn').addEventListener('click', () => {
      curUiTheme = document.body.classList.contains('light-theme') ? 'dark' : 'light';
      applyUiTheme(curUiTheme);
      sfxClick();
    });

    $('soundBtn').textContent = state.muted ? '🔇' : '🔊';
    bindEvents();
    buildExcelGrid();
    renderBacRoadmap();
    renderBacBets();
    updateBjControls();
    renderRouletteHistory();
    renderRouletteBets();
    rollHorseRoundStats();
    buildHorseUI();
    renderHorseHistory();
    renderHorseBets();
    renderSicboHistory();
    renderSicboBets();
    renderHilo();
    renderPoker();
    renderHoldem();
    buildLottoGrid();
    renderLotto();
    resizeRoulette();
    resizeLobby();
    resizeConfetti();
    updateChannelButtons();
    updateHeader();

    addChat({ text: 'ROYAL CLUB 라운지에 오신 걸 환영합니다! (100% 무료 가상 칩 · 환전 불가)', type: 'sys' });
    startSync();
    maybeShowNewYearNotice();

    // 접속 유지 보상 (총자산 지갑+통장 기준 · 1억 이하 분당 +10만 칩)
    setInterval(() => {
      if (!state.loggedIn) return;
      const totalWealth = (Number(state.chips) || 0) + (Number(state.bankBalance) || 0);
      const bonus = totalWealth <= 100000000 ? 100000 : 5;
      state.chips += bonus;
      saveState();
      updateHeader();
      if (bonus >= 100000) {
        toast(`🎁 지원금 +${fmt(bonus)} 칩 지급! (1억 이하 분당 자동)`, 'win');
      }
    }, 60000);

    // 데일리 로또 카운트다운 (1초) & 추첨 체크 (30초) & 대출 연체이자 체크 (60초)
    setInterval(updateLottoCountdown, 1000);
    setInterval(checkLottoDraws, 30000);
    setInterval(checkLoanInterest, 60000);
    checkLottoDraws();
    checkLoanInterest();
    checkSeasonReset(true);

    // 새 패치 배포 감지 시 안전한 타이밍(진행 중인 판·베팅 없음)에만 자동 새로고침
    const APP_VERSION = '20270101a';
    const RELOAD_GUARD_KEY = 'vip_reloaded_for_ver';
    let pendingReloadVer = '';
    let pendingReloadTimer = null;
    let pendingReloadNotified = false;
    let reloadScheduled = false;

    function startPendingReloadWatcher(ver) {
      pendingReloadVer = ver;
      if (slotAuto) toggleSlotAuto(false);
      if (pkAuto) togglePlinkoAuto(false);
      if (!pendingReloadNotified) {
        pendingReloadNotified = true;
        toast('🔄 새 패치가 감지되었습니다! 현재 판이 끝나면 자동으로 새로고침됩니다.', 'win');
      }
      if (!pendingReloadTimer) {
        pendingReloadTimer = setInterval(() => {
          if (pendingReloadVer) trySafeReload(pendingReloadVer);
        }, 1500);
      }
    }

    function trySafeReload(ver) {
      if (reloadScheduled) return;
      let already = '';
      try { already = sessionStorage.getItem(RELOAD_GUARD_KEY) || ''; } catch {}
      if (already === ver) return;
      if (hasActiveRoundOrBet()) {
        startPendingReloadWatcher(ver);
        return;
      }
      if (pendingReloadTimer) {
        clearInterval(pendingReloadTimer);
        pendingReloadTimer = null;
      }
      reloadScheduled = true;
      try { sessionStorage.setItem(RELOAD_GUARD_KEY, ver); } catch {}
      saveState();
      toast('🔄 새 패치를 적용합니다! (새로고침)', 'win');
      setTimeout(() => {
        if (hasActiveRoundOrBet()) {
          // 대기 1.2초 사이에 새로 베팅한 경우 새로고침 취소 후 다시 대기
          reloadScheduled = false;
          try { sessionStorage.removeItem(RELOAD_GUARD_KEY); } catch {}
          startPendingReloadWatcher(ver);
          return;
        }
        location.reload();
      }, 1200);
    }

    async function checkForNewVersion() {
      try {
        const res = await fetchWithTimeout(`./index.html?_vcheck=${Date.now()}`, { cache: 'no-store' });
        if (!res.ok) return;
        const html = await res.text();
        const m = html.match(/game\.js\?v=([0-9a-zA-Z]+)/);
        const remoteVer = m ? m[1] : '';
        if (!remoteVer || remoteVer === APP_VERSION) return;
        let already = '';
        try { already = sessionStorage.getItem(RELOAD_GUARD_KEY) || ''; } catch {}
        if (already === remoteVer) return;
        trySafeReload(remoteVer);
      } catch {}
    }
    setInterval(checkForNewVersion, 60000);
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) checkForNewVersion();
    });

    if (!state.profileSet || !state.loggedIn) {
      $('welcomeModal').classList.remove('hidden');
      setTimeout(() => $('welcomeNameInput').focus(), 80);
    } else if (getFbBase()) {
      pullAccountFromCloudIfNewer();
    }

    requestAnimationFrame(tickLobby);
  }

  init();
})();
