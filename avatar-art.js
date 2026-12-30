(() => {
  'use strict';

  // =========================================================
  // 캐릭터 옷장 / 20x24 도트 캐릭터 & 12x12 도트 펫 렌더링 모듈
  // =========================================================
  const CHAR_SKINS = [
    { id: 'fair', name: '복숭아', hex: '#ffe5d2', shade: '#ecc1a6', line: '#7a5244', price: 0 },
    { id: 'light', name: '아이보리', hex: '#fff0e4', shade: '#f0d0bc', line: '#7e5a4c', price: 0 },
    { id: 'warm', name: '웜베이지', hex: '#f4cba8', shade: '#d9a47e', line: '#6e4736', price: 0 },
    { id: 'tan', name: '허니태닝', hex: '#dba074', shade: '#bc7d52', line: '#5d3927', price: 0 },
    { id: 'cocoa', name: '코코아', hex: '#a46f4c', shade: '#7f5034', line: '#442818', price: 0 },
    { id: 'mint', name: '요정 민트', hex: '#d3f8eb', shade: '#96dcc5', line: '#3b6b5c', price: 5000000 },
    { id: 'moon', name: '문라이트', hex: '#dbeafe', shade: '#93c5fd', line: '#3b5b8a', price: 10000000 },
    { id: 'goldskin', name: '황금 동상', hex: '#fde047', shade: '#ca8a04', line: '#713f12', price: 500000000 },
  ];
  const CHAR_EYES = [
    { id: 'round', name: '초롱눈', price: 0 },
    { id: 'happy', name: '웃는눈', price: 0 },
    { id: 'wink', name: '윙크', price: 0 },
    { id: 'cool', name: '시크눈', price: 0 },
    { id: 'heart', name: '하트눈', price: 2000000 },
    { id: 'star', name: '골드 스타', price: 5000000 },
    { id: 'laser', name: '레이저 레드', price: 150000000 },
  ];
  const CHAR_MOUTHS = [
    { id: 'smile', name: '미소', price: 0 },
    { id: 'grin', name: '활짝', price: 0 },
    { id: 'cat', name: '고양이입', price: 0 },
    { id: 'smirk', name: '씨익', price: 0 },
    { id: 'ooh', name: '오~', price: 0 },
  ];
  const CHAR_HAIRS = [
    { id: 'short', name: '숏컷', price: 0 },
    { id: 'bob', name: '단발', price: 0 },
    { id: 'part', name: '가르마', price: 0 },
    { id: 'spiky', name: '스파이키', price: 0 },
    { id: 'pony', name: '포니테일', price: 2000000 },
    { id: 'wave', name: '웨이브', price: 5000000 },
    { id: 'wolf', name: '울프컷', price: 8000000 },
    { id: 'long', name: '롱 생머리', price: 12000000 },
    { id: 'braid', name: '브레이드', price: 20000000 },
    { id: 'twin', name: '사이버 트윈', price: 40000000 },
  ];
  const CHAR_HAIR_COLORS = [
    { id: 'black', name: '오프블랙', hex: '#232631', hi: '#4c5368', price: 0 },
    { id: 'brown', name: '밀크초코', hex: '#634133', hi: '#9b6e58', price: 0 },
    { id: 'amber', name: '허니브라운', hex: '#b07443', hi: '#dca16d', price: 0 },
    { id: 'blonde', name: '샴페인금발', hex: '#e6c57a', hi: '#faebc2', price: 0 },
    { id: 'navy', name: '미드나잇블루', hex: '#2c3e66', hi: '#5a78b0', price: 0 },
    { id: 'crimson', name: '체리와인', hex: '#7f2c3f', hi: '#b8536a', price: 0 },
    { id: 'mint', name: '애쉬민트', hex: '#4b9b96', hi: '#8ad4cf', price: 0 },
    { id: 'lavender', name: '애쉬라벤더', hex: '#836fb8', hi: '#bba9eb', price: 0 },
    { id: 'rosegold', name: '로즈골드', hex: '#e39aa6', hi: '#f9d2d8', price: 10000000 },
    { id: 'platinum', name: '플래티넘', hex: '#dde3ee', hi: '#ffffff', price: 30000000 },
  ];
  const CHAR_OUTFITS = [
    { id: 'tee', name: '기본 티셔츠', price: 0 },
    { id: 'hoodie', name: '후드티', price: 0 },
    { id: 'shirt', name: '화이트 셔츠', price: 0 },
    { id: 'jacket', name: '체크 재킷', price: 3000000 },
    { id: 'dealer', name: '딜러 베스트', price: 8000000 },
    { id: 'suit', name: '블랙 수트', price: 15000000 },
    { id: 'leather', name: '레더 자켓', price: 25000000 },
    { id: 'dress', name: '벨벳 드레스', price: 40000000 },
    { id: 'goldtux', name: '골든 턱시도', price: 300000000 },
    { id: 'astro', name: '우주복', price: 800000000 },
    { id: 'emperor', name: '황제 로브', price: 2500000000 },
    { id: 'dragon', name: '드래곤 아머', price: 5000000000 },
  ];
  const CHAR_HATS = [
    { id: 'none', name: '모자 없음', price: 0 },
    { id: 'cap', name: '볼캡', price: 0 },
    { id: 'beret', name: '베레모', price: 2000000 },
    { id: 'fedora', name: '페도라', price: 10000000 },
    { id: 'tophat', name: '실크햇', price: 15000000 },
    { id: 'cat', name: '고양이귀', price: 20000000 },
    { id: 'bunny', name: '토끼귀', price: 25000000 },
    { id: 'halo', name: '천사 링', price: 400000000 },
    { id: 'crown', name: '황금 왕관', price: 600000000 },
    { id: 'devil', name: '불꽃 뿔', price: 1000000000 },
    { id: 'tiara', name: '다이아 티아라', price: 5000000000 },
  ];
  const CHAR_ACCS = [
    { id: 'none', name: '악세 없음', price: 0 },
    { id: 'glasses', name: '동글 안경', price: 0 },
    { id: 'bandaid', name: '볼 반창고', price: 2000000 },
    { id: 'mask', name: '블랙 마스크', price: 5000000 },
    { id: 'shades', name: '선글라스', price: 8000000 },
    { id: 'bowtie', name: '나비넥타이', price: 10000000 },
    { id: 'monocle', name: '모노클', price: 50000000 },
    { id: 'chain', name: '골드 체인', price: 300000000 },
    { id: 'wings', name: '천사 날개', price: 3000000000 },
  ];
  const CHAR_BGS = [
    { id: 'dark', name: '미드나잇', bg1: '#1a2033', bg2: '#0f1320', ring: '', price: 0 },
    { id: 'cream', name: '크림 라운지', bg1: '#f6ebd4', bg2: '#e4cfad', ring: '', price: 0 },
    { id: 'emerald', name: '에메랄드', bg1: '#0f4c3a', bg2: '#082920', ring: '#34d399', price: 5000000 },
    { id: 'rose', name: '로즈 벨벳', bg1: '#5c1f35', bg2: '#2d0d19', ring: '#fb7185', price: 5000000 },
    { id: 'sakura', name: '벚꽃 나이트', bg1: '#4c1d3d', bg2: '#1f102e', ring: '#f9a8d4', price: 15000000 },
    { id: 'neon', name: '네온 퍼플', bg1: '#3b1d6e', bg2: '#140b29', ring: '#c084fc', price: 30000000 },
    { id: 'gold', name: '골든 아우라', bg1: '#6a4c11', bg2: '#211604', ring: '#fbbf24', price: 300000000 },
    { id: 'blood', name: '블러드 문', bg1: '#5f0f1a', bg2: '#160509', ring: '#fb7185', price: 600000000 },
    { id: 'aurora', name: '오로라 코스믹', bg1: '#0f294a', bg2: '#2a0f45', ring: '#67e8f9', price: 2000000000 },
  ];
  const CHAR_PETS = [
    { id: 'none', name: '펫 없음', price: 0, fly: false },
    { id: 'shiba', name: '🐕 시바견', price: 10000000, fly: false },
    { id: 'cat', name: '🐈 치즈냥이', price: 30000000, fly: false },
    { id: 'slime', name: '✨ 황금 슬라임', price: 100000000, fly: false },
    { id: 'dragon', name: '🐉 미니 드래곤', price: 1000000000, fly: true },
    { id: 'supercar', name: '🏎️ 레드 슈퍼카', price: 10000000000, fly: false },
    { id: 'jet', name: '✈️ 골드 전용기', price: 100000000000, fly: true },
    // 🎰 뽑기 한정판 SSR 펫 8종
    { id: 'ufo', name: '🛸 코스믹 UFO', price: 0, gachaOnly: true, fly: true },
    { id: 'phoenix', name: '🔥 불사조', price: 0, gachaOnly: true, fly: true },
    { id: 'unicorn', name: '🦄 무지개 유니콘', price: 0, gachaOnly: true, fly: false },
    { id: 'reaper', name: '👻 미니 사신', price: 0, gachaOnly: true, fly: true },
    { id: 'mech', name: '🤖 골드 메카', price: 0, gachaOnly: true, fly: false },
    { id: 'whale', name: '🐳 다이아 고래', price: 0, gachaOnly: true, fly: true },
    { id: 'tiger', name: '🐯 백호', price: 0, gachaOnly: true, fly: false },
    { id: 'angel', name: '👼 황금 케루빔', price: 0, gachaOnly: true, fly: true },
  ];

  const GACHA_SSR_PETS = CHAR_PETS.filter((p) => p.gachaOnly);
  const GACHA_SR_POOL = [
    { cat: 'outfit', id: 'emperor', label: '황제 로브' },
    { cat: 'outfit', id: 'dragon', label: '드래곤 아머' },
    { cat: 'hat', id: 'crown', label: '황금 왕관' },
    { cat: 'hat', id: 'tiara', label: '다이아 티아라' },
    { cat: 'hat', id: 'devil', label: '불꽃 뿔' },
    { cat: 'acc', id: 'wings', label: '천사 날개' },
    { cat: 'pet', id: 'dragon', label: '🐉 미니 드래곤' },
    { cat: 'pet', id: 'supercar', label: '🏎️ 레드 슈퍼카' },
    { cat: 'pet', id: 'jet', label: '✈️ 골드 전용기' },
    { cat: 'bg', id: 'aurora', label: '오로라 코스믹' },
  ];

  const DEFAULT_CHAR_LOOK = {
    skin: 'fair',
    eyes: 'round',
    mouth: 'smile',
    hair: 'short',
    hairColor: 'black',
    outfit: 'hoodie',
    hat: 'none',
    acc: 'none',
    bg: 'dark',
    pet: 'none',
  };

  let charSvgGradSeq = 0;

  function pickCatalog(list, id) {
    return list.find((x) => x.id === id) || list[0];
  }

  function normalizeCharLook(look) {
    const src = (look && typeof look === 'object') ? look : {};
    return {
      skin: pickCatalog(CHAR_SKINS, src.skin).id,
      eyes: pickCatalog(CHAR_EYES, src.eyes).id,
      mouth: pickCatalog(CHAR_MOUTHS, src.mouth).id,
      hair: pickCatalog(CHAR_HAIRS, src.hair).id,
      hairColor: pickCatalog(CHAR_HAIR_COLORS, src.hairColor).id,
      outfit: pickCatalog(CHAR_OUTFITS, src.outfit).id,
      hat: pickCatalog(CHAR_HATS, src.hat).id,
      acc: pickCatalog(CHAR_ACCS, src.acc).id,
      bg: pickCatalog(CHAR_BGS, src.bg).id,
      pet: pickCatalog(CHAR_PETS, src.pet).id,
    };
  }

  function buildPixelCharOps(rawLook, frame = 0) {
    const lk = normalizeCharLook(rawLook);
    const skin = pickCatalog(CHAR_SKINS, lk.skin);
    const hairCol = pickCatalog(CHAR_HAIR_COLORS, lk.hairColor);
    const bg = pickCatalog(CHAR_BGS, lk.bg);
    const O = '#1b1416';
    const sk = skin.hex;
    const ss = skin.shade;
    const hc = hairCol.hex;
    const hh = hairCol.hi || '#ffffff';
    const ops = [];
    const px = (x, y, w, h, c) => ops.push([x, y, w, h, c]);

    // 0. 등 뒤 악세사리 (천사 날개)
    if (lk.acc === 'wings') {
      px(0, 12, 4, 6, O); px(1, 13, 3, 4, '#f8fafc'); px(1, 13, 2, 1, '#fde68a'); px(2, 17, 2, 2, '#e2e8f0');
      px(16, 12, 4, 6, O); px(16, 13, 3, 4, '#f8fafc'); px(17, 13, 2, 1, '#fde68a'); px(16, 17, 2, 2, '#e2e8f0');
    }

    // 1. 뒷머리 (20x24 기준, 머리 중심 x=5..14, y=5..13)
    if (lk.hair === 'bob') {
      px(3, 5, 14, 9, O);
      px(4, 6, 12, 7, hc);
      px(3, 12, 3, 4, O); px(4, 12, 2, 3, hc);
      px(14, 12, 3, 4, O); px(14, 12, 2, 3, hc);
    } else if (lk.hair === 'wave') {
      px(2, 5, 16, 11, O); px(3, 6, 14, 9, hc);
      px(2, 13, 2, 4, O); px(3, 13, 1, 3, hc);
      px(16, 13, 2, 4, O); px(16, 13, 1, 3, hc);
    } else if (lk.hair === 'long') {
      px(3, 5, 14, 15, O); px(4, 6, 12, 13, hc);
      px(4, 16, 2, 3, hc); px(14, 16, 2, 3, hc);
    } else if (lk.hair === 'braid') {
      px(3, 5, 14, 10, O); px(4, 6, 12, 8, hc);
      px(2, 12, 3, 8, O); px(3, 13, 1, 2, hc); px(3, 16, 1, 2, hc); px(3, 18, 1, 1, '#fbbf24');
      px(15, 12, 3, 8, O); px(16, 13, 1, 2, hc); px(16, 16, 1, 2, hc); px(16, 18, 1, 1, '#fbbf24');
    } else if (lk.hair === 'pony') {
      px(14, 6, 4, 3, O); px(15, 7, 2, 2, hc);
      px(15, 8, 4, 6, O); px(16, 9, 2, 4, hc);
      px(14, 6, 2, 2, '#e11d48');
    } else if (lk.hair === 'wolf') {
      px(3, 5, 14, 10, O);
      px(4, 6, 12, 8, hc);
      px(2, 11, 3, 5, O); px(3, 11, 1, 4, hc);
      px(15, 11, 3, 5, O); px(16, 11, 1, 4, hc);
      px(4, 14, 2, 2, hc); px(14, 14, 2, 2, hc);
    } else if (lk.hair === 'twin') {
      px(1, 7, 4, 9, O); px(2, 8, 2, 7, hc);
      px(15, 7, 4, 9, O); px(16, 8, 2, 7, hc);
      px(3, 7, 2, 2, '#38bdf8');
      px(15, 7, 2, 2, '#f472b6');
    }

    // 2. 다리 & 신발
    const walk = frame === 1 ? 1 : (frame === 2 ? -1 : 0);
    const pantMap = {
      tee: '#2d4a77', hoodie: '#374151', shirt: '#334155', jacket: '#4e342e',
      dealer: '#181c28', suit: '#181c28', leather: '#111827', dress: '#881337',
      goldtux: '#17171c', astro: '#cbd5e1', emperor: '#450a0a', dragon: '#1f1014',
    };
    const bodyMap = {
      tee: '#4f73b0', hoodie: '#5b6578', shirt: '#f1f5f9', jacket: '#795548',
      dealer: '#f8fafc', suit: '#22283a', leather: '#27272a', dress: '#9f1239',
      goldtux: '#1c1c22', astro: '#e2e8f0', emperor: '#7f1d1d', dragon: '#2d1118',
    };
    const pant = pantMap[lk.outfit] || '#334155';
    const body = bodyMap[lk.outfit] || '#5b6578';
    const shoe = (lk.outfit === 'goldtux' || lk.outfit === 'emperor' || lk.outfit === 'dragon') ? '#d4af37' : '#261e20';

    const lY = walk > 0 ? 19 : 20;
    const rY = walk < 0 ? 19 : 20;
    px(6, lY, 3, 3, O); px(7, lY, 2, 2, pant);
    px(6, lY + 2, 3, 2, O); px(6, lY + 2, 2, 1, shoe);
    px(11, rY, 3, 3, O); px(11, rY, 2, 2, pant);
    px(11, rY + 2, 3, 2, O); px(12, rY + 2, 2, 1, shoe);

    // 3. 몸통 & 팔
    const armL = walk < 0 ? 14 : 15;
    const armR = walk > 0 ? 14 : 15;
    px(4, armL, 2, 4, O); px(4, armL, 1, 2, body); px(4, armL + 2, 1, 1, sk);
    px(14, armR, 2, 4, O); px(15, armR, 1, 2, body); px(15, armR + 2, 1, 1, sk);
    px(5, 14, 10, 6, O);
    px(6, 14, 8, 5, body);
    px(9, 13, 2, 1, ss);
    if (lk.outfit === 'tee') {
      px(8, 14, 4, 1, '#dbeafe');
    } else if (lk.outfit === 'hoodie') {
      px(7, 14, 6, 1, '#7c869b');
      px(8, 15, 1, 2, '#e2e8f0');
      px(11, 15, 1, 2, '#e2e8f0');
    } else if (lk.outfit === 'shirt') {
      px(9, 14, 2, 5, '#e2e8f0');
      px(9, 15, 1, 1, '#64748b');
      px(9, 17, 1, 1, '#64748b');
    } else if (lk.outfit === 'jacket') {
      px(8, 14, 4, 5, '#f8eed6');
      px(6, 14, 2, 5, '#8d6e63');
      px(12, 14, 2, 5, '#8d6e63');
    } else if (lk.outfit === 'dealer') {
      px(7, 14, 6, 5, '#1e293b');
      px(9, 14, 2, 2, '#f8fafc');
      px(9, 14, 2, 1, '#e11d48');
      px(9, 17, 2, 1, '#fbbf24');
    } else if (lk.outfit === 'leather') {
      px(9, 14, 2, 5, '#3f3f46');
      px(10, 14, 1, 5, '#d4d4d8');
      px(6, 14, 2, 2, '#18181b'); px(12, 14, 2, 2, '#18181b');
    } else if (lk.outfit === 'astro') {
      px(7, 15, 6, 3, '#f8fafc');
      px(8, 15, 4, 2, '#38bdf8');
      px(6, 14, 8, 1, '#94a3b8');
      px(6, 18, 8, 1, '#f97316');
    } else if (lk.outfit === 'dragon') {
      px(4, 14, 12, 6, O);
      px(5, 14, 10, 5, '#3b0d17');
      px(5, 14, 2, 2, '#fbbf24'); px(13, 14, 2, 2, '#fbbf24');
      px(8, 15, 4, 3, '#9f1239'); px(9, 16, 2, 1, '#fde047');
    } else if (lk.outfit === 'suit') {
      px(8, 14, 4, 4, '#f8fafc');
      px(9, 14, 2, 4, '#be123c');
      px(12, 17, 1, 1, '#f8fafc');
    } else if (lk.outfit === 'dress') {
      px(5, 18, 10, 2, O);
      px(6, 18, 8, 1, '#be123c');
      px(7, 14, 6, 1, '#fda4af');
      px(9, 15, 2, 1, '#fde68a');
    } else if (lk.outfit === 'goldtux') {
      px(8, 14, 4, 5, '#ffffff');
      px(7, 14, 1, 4, '#d4af37');
      px(12, 14, 1, 4, '#d4af37');
      px(9, 14, 2, 1, '#18181b');
    } else if (lk.outfit === 'emperor') {
      px(4, 14, 12, 6, O);
      px(5, 14, 10, 5, '#7f1d1d');
      px(5, 14, 10, 1, '#f8fafc');
      px(9, 14, 2, 5, '#fbbf24');
      px(9, 16, 2, 1, '#e11d48');
    }

    // 4. 얼굴
    px(4, 9, 12, 4, O);
    px(4, 10, 1, 2, sk);
    px(15, 10, 1, 2, sk);
    px(5, 5, 10, 8, O);
    px(6, 6, 8, 7, sk);
    px(5, 6, 10, 6, sk);
    px(6, 13, 8, 1, O);
    px(9, 13, 2, 1, ss);
    px(6, 12, 8, 1, ss);
    px(6, 11, 2, 1, '#f89ca4');
    px(12, 11, 2, 1, '#f89ca4');

    // 5. 눈 & 입
    if (lk.eyes === 'round') {
      px(7, 9, 2, 2, '#1e1718'); px(7, 9, 1, 1, '#ffffff');
      px(11, 9, 2, 2, '#1e1718'); px(11, 9, 1, 1, '#ffffff');
    } else if (lk.eyes === 'happy') {
      px(6, 10, 1, 1, '#1e1718'); px(7, 9, 1, 1, '#1e1718'); px(8, 10, 1, 1, '#1e1718');
      px(11, 10, 1, 1, '#1e1718'); px(12, 9, 1, 1, '#1e1718'); px(13, 10, 1, 1, '#1e1718');
    } else if (lk.eyes === 'wink') {
      px(7, 9, 2, 2, '#1e1718'); px(7, 9, 1, 1, '#ffffff');
      px(11, 10, 3, 1, '#1e1718');
    } else if (lk.eyes === 'cool') {
      px(6, 9, 3, 1, '#1e1718'); px(7, 10, 2, 1, '#334155');
      px(11, 9, 3, 1, '#1e1718'); px(11, 10, 2, 1, '#334155');
    } else if (lk.eyes === 'star') {
      px(7, 9, 2, 2, '#fbbf24'); px(7, 9, 1, 1, '#fef9c3');
      px(11, 9, 2, 2, '#fbbf24'); px(11, 9, 1, 1, '#fef9c3');
    } else if (lk.eyes === 'heart') {
      px(6, 9, 1, 1, '#f43f5e'); px(8, 9, 1, 1, '#f43f5e'); px(7, 10, 1, 1, '#f43f5e');
      px(11, 9, 1, 1, '#f43f5e'); px(13, 9, 1, 1, '#f43f5e'); px(12, 10, 1, 1, '#f43f5e');
    } else if (lk.eyes === 'laser') {
      px(6, 9, 3, 2, '#ef4444'); px(7, 9, 1, 1, '#fef08a');
      px(11, 9, 3, 2, '#ef4444'); px(12, 9, 1, 1, '#fef08a');
    }
    if (lk.mouth === 'smile') {
      px(9, 12, 2, 1, '#8c5346');
    } else if (lk.mouth === 'grin') {
      px(8, 12, 4, 1, '#d97777'); px(9, 12, 2, 1, '#ffffff');
    } else if (lk.mouth === 'cat') {
      px(8, 12, 1, 1, '#8c5346'); px(10, 12, 1, 1, '#8c5346');
    } else if (lk.mouth === 'smirk') {
      px(9, 12, 2, 1, '#8c5346'); px(11, 11, 1, 1, '#8c5346');
    } else if (lk.mouth === 'ooh') {
      px(9, 11, 2, 2, '#c96f6b');
    }

    // 6. 앞머리 + 엔젤링
    if (lk.hair === 'spiky') {
      px(4, 3, 12, 5, O);
      px(5, 2, 2, 2, O); px(9, 1, 2, 3, O); px(13, 2, 2, 2, O);
      px(5, 3, 10, 4, hc);
      px(6, 2, 1, 2, hc); px(10, 2, 1, 2, hc); px(13, 3, 1, 2, hc);
      px(4, 6, 2, 2, hc); px(14, 6, 2, 2, hc);
      px(7, 4, 5, 1, hh);
    } else if (lk.hair === 'part') {
      px(4, 4, 12, 4, O);
      px(5, 5, 10, 3, hc);
      px(4, 6, 2, 3, hc); px(14, 6, 2, 3, hc);
      px(10, 7, 1, 1, sk);
      px(6, 5, 3, 1, hh); px(11, 5, 2, 1, hh);
    } else {
      px(4, 4, 12, 4, O);
      px(5, 5, 10, 3, hc);
      px(4, 6, 2, 3, hc); px(14, 6, 2, 3, hc);
      px(6, 7, 1, 1, hc); px(10, 7, 1, 1, hc); px(13, 7, 1, 1, hc);
      px(6, 5, 6, 1, hh);
    }

    // 7. 악세사리
    if (lk.acc === 'glasses') {
      px(6, 8, 3, 1, '#94a3b8'); px(6, 11, 3, 1, '#94a3b8'); px(9, 9, 2, 1, '#94a3b8');
      px(11, 8, 3, 1, '#94a3b8'); px(11, 11, 3, 1, '#94a3b8');
    } else if (lk.acc === 'shades') {
      px(5, 8, 10, 1, '#d4af37');
      px(5, 9, 4, 2, '#0f172a'); px(6, 9, 1, 1, '#475569');
      px(11, 9, 4, 2, '#0f172a'); px(12, 9, 1, 1, '#475569');
    } else if (lk.acc === 'monocle') {
      px(11, 8, 3, 1, '#fbbf24'); px(11, 11, 3, 1, '#fbbf24');
      px(14, 9, 1, 3, '#fbbf24');
    } else if (lk.acc === 'bowtie') {
      px(8, 14, 4, 2, '#be123c'); px(9, 14, 2, 2, '#f43f5e');
    } else if (lk.acc === 'chain') {
      px(7, 15, 1, 2, '#fbbf24'); px(12, 15, 1, 2, '#fbbf24');
      px(8, 17, 4, 1, '#fbbf24'); px(9, 17, 2, 2, '#fde68a');
    } else if (lk.acc === 'bandaid') {
      px(11, 11, 3, 1, '#f6d3b3'); px(12, 11, 1, 1, '#e11d48');
    } else if (lk.acc === 'mask') {
      px(6, 11, 8, 2, '#1e293b'); px(5, 11, 1, 1, '#64748b'); px(14, 11, 1, 1, '#64748b');
    }

    // 8. 모자
    if (lk.hat === 'cap') {
      px(4, 2, 12, 4, O); px(5, 3, 10, 2, '#334155');
      px(3, 5, 15, 1, '#1e293b');
      px(8, 3, 4, 1, '#f59e0b');
    } else if (lk.hat === 'beret') {
      px(3, 2, 13, 3, O); px(4, 3, 11, 1, '#7a2c4b');
      px(5, 2, 9, 1, '#9d3c62');
      px(8, 1, 2, 1, O);
    } else if (lk.hat === 'fedora') {
      px(5, 1, 10, 4, O); px(6, 2, 8, 2, '#2a3145');
      px(5, 4, 10, 1, '#d4af37');
      px(2, 5, 16, 1, O);
    } else if (lk.hat === 'bunny') {
      px(5, 0, 3, 5, O); px(6, 1, 1, 3, '#fda4af');
      px(12, 0, 3, 5, O); px(13, 1, 1, 3, '#fda4af');
    } else if (lk.hat === 'tophat') {
      px(5, 0, 10, 5, O); px(6, 1, 8, 3, '#18181b');
      px(6, 3, 8, 1, '#e11d48');
      px(3, 4, 14, 1, O);
    } else if (lk.hat === 'cat') {
      px(4, 1, 3, 4, O); px(5, 2, 1, 2, '#f9a8d4');
      px(13, 1, 3, 4, O); px(14, 2, 1, 2, '#f9a8d4');
    } else if (lk.hat === 'halo') {
      px(6, 0, 8, 1, '#fde047'); px(5, 1, 1, 1, '#f59e0b'); px(14, 1, 1, 1, '#f59e0b');
    } else if (lk.hat === 'devil') {
      px(4, 0, 3, 4, O); px(5, 1, 1, 3, '#ef4444'); px(5, 0, 1, 1, '#fbbf24');
      px(13, 0, 3, 4, O); px(14, 1, 1, 3, '#ef4444'); px(14, 0, 1, 1, '#fbbf24');
    } else if (lk.hat === 'crown') {
      px(5, 1, 10, 4, O);
      px(5, 0, 2, 2, '#fbbf24'); px(9, 0, 2, 2, '#fbbf24'); px(13, 0, 2, 2, '#fbbf24');
      px(6, 2, 8, 2, '#fbbf24');
      px(7, 3, 1, 1, '#38bdf8'); px(9, 3, 2, 1, '#e11d48'); px(12, 3, 1, 1, '#34d399');
    } else if (lk.hat === 'tiara') {
      px(5, 2, 10, 3, '#e2e8f0');
      px(9, 0, 2, 3, '#67e8f9');
      px(6, 1, 1, 2, '#f0abfc'); px(13, 1, 1, 2, '#f0abfc');
    }

    return { bg, ops };
  }

  function renderCharacterSvg(rawLook) {
    const { bg, ops } = buildPixelCharOps(rawLook, 0);
    const seq = ++charSvgGradSeq;
    const uid = `pxbg_${bg.id}_${seq}`;
    let deco = '';
    if (bg.id === 'gold') {
      deco = `<rect x="2" y="3" width="1" height="1" fill="#fef08a"/><rect x="17" y="5" width="1" height="1" fill="#fde68a"/><rect x="1" y="16" width="1" height="1" fill="#fbbf24"/><rect x="18" y="18" width="1" height="1" fill="#fef08a"/>`;
    } else if (bg.id === 'sakura') {
      deco = `<rect x="2" y="4" width="1" height="1" fill="#f9a8d4"/><rect x="16" y="2" width="1" height="1" fill="#fbcfe8"/><rect x="1" y="15" width="1" height="1" fill="#f9a8d4"/><rect x="18" y="11" width="1" height="1" fill="#fbcfe8"/>`;
    } else if (bg.id === 'blood') {
      deco = `<rect x="14" y="2" width="4" height="4" fill="#fb7185"/><rect x="15" y="3" width="2" height="2" fill="#fecdd3"/><rect x="2" y="6" width="1" height="1" fill="#fda4af"/>`;
    } else if (bg.id === 'aurora') {
      deco = `<rect x="2" y="2" width="1" height="1" fill="#e0f2fe"/><rect x="17" y="3" width="1" height="1" fill="#67e8f9"/><rect x="1" y="13" width="1" height="1" fill="#f0abfc"/><rect x="18" y="15" width="1" height="1" fill="#fef08a"/>`;
    }
    const rects = ops.map(([x, y, w, h, c]) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"/>`).join('');
    return `<svg viewBox="0 0 20 24" xmlns="http://www.w3.org/2000/svg" shape-rendering="crispEdges" role="img" aria-label="pixel character">
      <defs>
        <linearGradient id="${uid}" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="${bg.bg1}"/>
          <stop offset="100%" stop-color="${bg.bg2}"/>
        </linearGradient>
      </defs>
      <rect width="20" height="24" fill="url(#${uid})"/>
      ${deco}
      ${rects}
    </svg>`;
  }

  // 🐾 12x12 도트 펫/탈것 스프라이트 엔진 (일반 6종 + SSR 한정판 8종)
  function buildPixelPetOps(petId, frame = 0) {
    const O = '#1b1416';
    const ops = [];
    const px = (x, y, w, h, c) => ops.push([x, y, w, h, c]);
    const f = frame % 2;

    if (petId === 'shiba') {
      px(2, 2, 2, 3, O); px(3, 3, 1, 2, '#eab308');
      px(7, 2, 2, 3, O); px(7, 3, 1, 2, '#eab308');
      px(2, 4, 7, 5, O); px(3, 5, 5, 3, '#f59e0b');
      px(3, 7, 5, 1, '#fef3c7'); px(4, 6, 3, 2, '#fef3c7');
      px(4, 6, 1, 1, O); px(6, 6, 1, 1, O); px(5, 7, 1, 1, '#1e1718');
      px(3, 8, 7, 3, O); px(4, 9, 5, 1, '#f59e0b');
      px(9, 6 + f, 2, 3, O); px(10, 7 + f, 1, 1, '#fef3c7');
      px(4, 10 - f, 1, 2, O); px(8, 10 + (f ? -1 : 0), 1, 2, O);
    } else if (petId === 'cat') {
      px(2, 2, 2, 3, O); px(3, 3, 1, 1, '#fda4af');
      px(7, 2, 2, 3, O); px(7, 3, 1, 1, '#fda4af');
      px(2, 4, 7, 5, O); px(3, 5, 5, 3, '#fb923c');
      px(5, 5, 1, 2, '#c2410c');
      px(4, 6, 1, 1, O); px(6, 6, 1, 1, O); px(5, 7, 1, 1, '#fda4af');
      px(3, 8, 6, 3, O); px(4, 9, 4, 1, '#fdba74');
      px(9, 7 - f, 2, 2, O); px(10, 6 - f, 1, 2, '#fb923c');
      px(4, 10, 1, 2, O); px(7, 10 - f, 1, 2, O);
    } else if (petId === 'slime') {
      const sy = f ? 1 : 0;
      px(3, 4 + sy, 6, 1, O);
      px(2, 5 + sy, 8, 5 - sy, O);
      px(3, 5 + sy, 6, 4 - sy, '#fbbf24');
      px(4, 5 + sy, 3, 1, '#fef08a');
      px(4, 7 + sy, 1, 1, '#78350f'); px(7, 7 + sy, 1, 1, '#78350f');
      px(2, 10, 8, 1, O);
      px(1, 2, 1, 1, '#fef08a'); px(10, 3, 1, 1, '#fde68a');
    } else if (petId === 'dragon') {
      px(0, 3 + f, 4, 4, O); px(1, 4 + f, 2, 2, '#34d399');
      px(4, 2, 6, 5, O); px(5, 3, 4, 3, '#10b981');
      px(5, 1, 1, 2, '#fde047'); px(8, 1, 1, 2, '#fde047');
      px(6, 4, 1, 1, '#fef08a'); px(8, 4, 1, 1, '#fef08a');
      px(3, 6, 7, 4, O); px(4, 7, 5, 2, '#059669');
      px(6, 7, 2, 2, '#fef08a');
      px(10, 6, 2, 2, '#f97316');
      px(1, 8, 3, 2, O); px(2, 9, 1, 1, '#10b981');
    } else if (petId === 'supercar') {
      px(3, 4, 6, 3, O); px(4, 5, 4, 1, '#7dd3fc');
      px(1, 6, 10, 4, O); px(2, 7, 8, 2, '#ef4444');
      px(2, 7, 2, 1, '#fef08a');
      px(8, 7, 2, 1, '#991b1b');
      px(2, 9, 3, 3, O); px(3, 10, 1, 1, '#cbd5e1');
      px(7, 9, 3, 3, O); px(8, 10, 1, 1, '#cbd5e1');
      px(0, 8 + f, 1, 1, '#94a3b8');
    } else if (petId === 'jet') {
      px(2, 4, 9, 4, O); px(3, 5, 7, 2, '#fbbf24');
      px(4, 5, 1, 1, '#e0f2fe'); px(6, 5, 1, 1, '#e0f2fe'); px(8, 5, 1, 1, '#e0f2fe');
      px(5, 2, 3, 3, O); px(6, 3, 1, 2, '#d4af37');
      px(4, 7, 4, 3, O); px(5, 8, 2, 1, '#fef08a');
      px(1, 2, 2, 3, O); px(2, 3, 1, 1, '#fde047');
      px(0, 5 + f, 2, 1, '#38bdf8');
    } else if (petId === 'ufo') {
      px(4, 2, 4, 4, O); px(5, 3, 2, 2, '#67e8f9');
      px(5, 3, 1, 1, '#e0f2fe');
      px(1, 5, 10, 3, O); px(2, 6, 8, 1, '#a855f7');
      px(2, 6, 1, 1, '#fde047'); px(5, 6, 2, 1, '#22d3ee'); px(9, 6, 1, 1, '#f472b6');
      px(4, 8, 4, 3 + f, 'rgba(103,232,249,0.55)');
      px(5, 9, 2, 2 + f, 'rgba(240,171,252,0.55)');
    } else if (petId === 'phoenix') {
      px(0, 2 + f, 4, 5, O); px(1, 3 + f, 3, 3, '#f97316'); px(1, 3 + f, 2, 1, '#fef08a');
      px(8, 2 + f, 4, 5, O); px(8, 3 + f, 3, 3, '#f97316'); px(9, 3 + f, 2, 1, '#fef08a');
      px(4, 2, 4, 6, O); px(5, 3, 2, 4, '#ef4444');
      px(5, 1, 2, 2, '#fde047');
      px(5, 4, 1, 1, '#fef08a'); px(6, 5, 1, 1, '#fbbf24');
      px(4, 8, 4, 3, '#f97316'); px(5, 9 + f, 2, 2, '#fde047');
    } else if (petId === 'unicorn') {
      // 🦄 무지개 유니콘
      px(4, 0, 2, 3, '#fde047'); px(4, 0, 1, 1, '#ffffff'); // 황금 뿔
      px(2, 2, 6, 5, O); px(3, 3, 4, 3, '#f8fafc');
      px(4, 4, 1, 1, '#1e1718');
      px(6, 2, 2, 4, '#f472b6'); px(7, 3, 1, 3, '#38bdf8'); // 무지개 갈기
      px(3, 6, 7, 4, O); px(4, 7, 5, 2, '#f8fafc');
      px(9, 6 + f, 2, 3, '#a855f7'); px(10, 7 + f, 1, 2, '#fbbf24'); // 무지개 꼬리
      px(4, 10 - f, 1, 2, O); px(8, 10 + (f ? -1 : 0), 1, 2, O);
    } else if (petId === 'reaper') {
      // 👻 미니 사신
      px(3, 1, 6, 5, O); px(4, 2, 4, 3, '#334155');
      px(4, 3, 4, 2, '#0f172a');
      px(4, 3, 1, 1, '#38bdf8'); px(7, 3, 1, 1, '#38bdf8'); // 파란 영혼눈
      px(2, 5, 8, 5, O); px(3, 6, 6, 3, '#1e293b');
      px(3, 9 + f, 2, 1, '#475569'); px(7, 9 - f, 2, 1, '#475569');
      px(10, 2, 1, 9, '#94a3b8'); // 낫 자루
      px(9, 1, 3, 2, '#e2e8f0'); // 낫 날
    } else if (petId === 'mech') {
      // 🤖 골드 메카
      px(5, 0, 2, 2, '#ef4444'); // 안테나
      px(3, 2, 6, 4, O); px(4, 3, 4, 2, '#fbbf24');
      px(4, 3, 4, 1, '#22d3ee'); // 바이저
      px(1, 5, 10, 5, O); px(2, 6, 8, 3, '#d97706');
      px(4, 6, 4, 2, '#fef08a'); // 코어
      px(5, 7, 2, 1, '#38bdf8');
      px(2, 10 - f, 2, 2, O); px(8, 10 + (f ? -1 : 0), 2, 2, O);
    } else if (petId === 'whale') {
      // 🐳 다이아 고래
      px(5, 1 - f, 2, 2, '#e0f2fe'); px(4, 0, 1, 1, '#67e8f9'); px(7, 0, 1, 1, '#67e8f9'); // 물줄기
      px(1, 4, 9, 5, O); px(2, 5, 7, 3, '#38bdf8');
      px(2, 7, 6, 1, '#e0f2fe'); // 배
      px(4, 5, 1, 1, '#fef08a'); px(6, 5, 1, 1, '#f0abfc'); // 다이아 반짝임
      px(3, 6, 1, 1, '#0f172a');
      px(10, 5 + f, 2, 3, O); px(10, 6 + f, 2, 1, '#0284c7'); // 꼬리
    } else if (petId === 'tiger') {
      // 🐯 백호
      px(2, 2, 2, 3, O); px(3, 3, 1, 1, '#f1f5f9');
      px(7, 2, 2, 3, O); px(7, 3, 1, 1, '#f1f5f9');
      px(2, 4, 7, 5, O); px(3, 5, 5, 3, '#f8fafc');
      px(5, 4, 1, 2, '#334155'); px(3, 6, 1, 1, '#334155'); px(7, 6, 1, 1, '#334155'); // 줄무늬
      px(4, 5, 1, 1, '#38bdf8'); px(6, 5, 1, 1, '#38bdf8'); // 푸른 눈
      px(3, 8, 7, 3, O); px(4, 9, 5, 1, '#e2e8f0'); px(6, 9, 1, 1, '#334155');
      px(9, 7 - f, 2, 2, O); px(10, 7 - f, 1, 1, '#f8fafc');
      px(4, 10 - f, 1, 2, O); px(8, 10 + (f ? -1 : 0), 1, 2, O);
    } else if (petId === 'angel') {
      // 👼 황금 케루빔
      px(4, 0, 4, 1, '#fde047'); // 헤일로
      px(0, 3 + f, 4, 4, O); px(1, 4 + f, 2, 2, '#f8fafc');
      px(8, 3 + f, 4, 4, O); px(9, 4 + f, 2, 2, '#f8fafc');
      px(3, 2, 6, 5, O); px(4, 3, 4, 3, '#ffe5d2');
      px(4, 4, 1, 1, '#1e1718'); px(7, 4, 1, 1, '#1e1718');
      px(3, 6, 6, 4, O); px(4, 7, 4, 2, '#f8fafc');
      px(5, 7, 2, 2, '#fde047');
    }
    return ops;
  }

  function renderPetSvg(petId) {
    if (!petId || petId === 'none') {
      return `<svg viewBox="0 0 12 12" xmlns="http://www.w3.org/2000/svg" shape-rendering="crispEdges"><rect width="12" height="12" fill="transparent"/><path d="M3 3 L9 9 M9 3 L3 9" stroke="#64748b" stroke-width="1.2"/></svg>`;
    }
    const ops = buildPixelPetOps(petId, 0);
    const rects = ops.map(([x, y, w, h, c]) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"/>`).join('');
    return `<svg viewBox="0 0 12 12" xmlns="http://www.w3.org/2000/svg" shape-rendering="crispEdges" role="img" aria-label="pixel pet">${rects}</svg>`;
  }

  function drawLobbyPet(ctx, petId, cx, baseY, t, idx, moving) {
    if (!petId || petId === 'none') return;
    const petMeta = pickCatalog(CHAR_PETS, petId);
    const frame = Math.floor(t * (moving ? 8 : 3.5) + idx) % 2;
    const ops = buildPixelPetOps(petId, frame);
    const scale = 2;
    const floatY = petMeta.fly ? (-10 + Math.sin(t * 4 + idx) * 3.5) : (moving ? -Math.abs(Math.sin(t * 14 + idx)) * 2.5 : 0);
    const px0 = Math.round(cx + 15);
    const py0 = Math.round(baseY - 12 + floatY);

    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.32)';
    ctx.beginPath();
    ctx.ellipse(px0 + 12, baseY + 13, 10, 3.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.imageSmoothingEnabled = false;
    for (let i = 0; i < ops.length; i++) {
      const [x, y, w, h, c] = ops[i];
      ctx.fillStyle = c;
      ctx.fillRect(px0 + x * scale, py0 + y * scale, w * scale, h * scale);
    }
    ctx.restore();
  }

  function drawLobbyCharacter(ctx, rawLook, cx, baseY, t, idx, moving) {
    const frame = moving ? ((Math.floor(t * 7 + idx) % 2) + 1) : 0;
    const { bg, ops } = buildPixelCharOps(rawLook, frame);
    const scale = 2;
    const bob = moving ? -Math.abs(Math.sin(t * 14 + idx)) * 2.5 : Math.sin(t * 2.5 + idx) * -1;
    const ox = Math.round(cx - (20 * scale) / 2);
    const oy = Math.round(baseY - 34 + bob);

    if (bg.id === 'gold' || bg.id === 'aurora' || bg.ring) {
      ctx.save();
      const ringCol = bg.id === 'gold' ? '#fbbf24' : (bg.id === 'aurora' ? '#67e8f9' : bg.ring);
      ctx.strokeStyle = ringCol;
      ctx.lineWidth = 2;
      ctx.globalAlpha = 0.58 + Math.sin(t * 4 + idx) * 0.2;
      ctx.shadowColor = ringCol;
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.ellipse(cx, baseY + 13, 18 + Math.sin(t * 3 + idx) * 1.5, 6.2, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    ctx.save();
    ctx.imageSmoothingEnabled = false;
    for (let i = 0; i < ops.length; i++) {
      const [x, y, w, h, c] = ops[i];
      ctx.fillStyle = c;
      ctx.fillRect(ox + x * scale, oy + y * scale, w * scale, h * scale);
    }
    ctx.restore();

    const lk = normalizeCharLook(rawLook);
    if (lk.pet && lk.pet !== 'none') {
      drawLobbyPet(ctx, lk.pet, cx, baseY, t, idx, moving);
    }
  }

  window.RoyalAvatar = {
    CHAR_SKINS,
    CHAR_EYES,
    CHAR_MOUTHS,
    CHAR_HAIRS,
    CHAR_HAIR_COLORS,
    CHAR_OUTFITS,
    CHAR_HATS,
    CHAR_ACCS,
    CHAR_BGS,
    CHAR_PETS,
    DEFAULT_CHAR_LOOK,
    GACHA_SSR_PETS,
    GACHA_SR_POOL,
    pickCatalog,
    normalizeCharLook,
    buildPixelCharOps,
    renderCharacterSvg,
    buildPixelPetOps,
    renderPetSvg,
    drawLobbyPet,
    drawLobbyCharacter,
  };
})();
