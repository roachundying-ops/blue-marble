/* ============================================================
   브루마블 온라인 — 보드판 / 랜드마크 / 황금열쇠 / 판돈 프리셋
   32칸 정통 클래식 레이아웃 (9x9 외곽)
   ============================================================ */

const BM_CONSTANTS = {
  START_MONEY: 300,
  SALARY: 20,
  ISLAND_FINE: 20,
  ISLAND_TURNS: 3,
  WELFARE_DONATION: 15,
  MAX_PLAYERS: 4,
  MIN_PLAYERS: 2,
  BOARD_SIZE: 32,
  SELL_RATIO: 0.7,
  TAKEOVER_MULTIPLIER: 1.5,
};

// 판돈(초기 자금) 프리셋
const BM_STAKES = {
  s100: {
    key: 's100',
    label: '100만원 판',
    desc: '스피드 · 소액 고긴장',
    startMoney: 100,
    salary: 10,
    islandFine: 10,
    welfareDonation: 8,
    scale: 0.5,
  },
  s300: {
    key: 's300',
    label: '300만원 판',
    desc: '클래식 표준 밸런스',
    startMoney: 300,
    salary: 20,
    islandFine: 20,
    welfareDonation: 15,
    scale: 1,
  },
  s1000: {
    key: 's1000',
    label: '1,000만원 판',
    desc: '빅머니 · 랜드마크 대결',
    startMoney: 1000,
    salary: 80,
    islandFine: 80,
    welfareDonation: 50,
    scale: 3.5,
  },
};

function getStakeConfig(key) {
  return BM_STAKES[key] || BM_STAKES.s300;
}

const BM_TEAMS = {
  A: { id: 'A', name: '레드 팀', color: '#c0392b', short: 'RED', emoji: '🔴' },
  B: { id: 'B', name: '블루 팀', color: '#2471a3', short: 'BLUE', emoji: '🔵' },
};

const BM_TOKENS = [
  { id: 'hat',     emoji: '🎩', label: '탑햇',     color: '#c0392b' },
  { id: 'car',     emoji: '🚗', label: '스포츠카', color: '#2471a3' },
  { id: 'ship',    emoji: '⛵', label: '요트',     color: '#1e8449' },
  { id: 'dog',     emoji: '🐶', label: '강아지',   color: '#d68910' },
  { id: 'cat',     emoji: '🐱', label: '고양이',   color: '#e84393' },
  { id: 'fox',     emoji: '🦊', label: '여우',     color: '#e67e22' },
  { id: 'penguin', emoji: '🐧', label: '펭귄',     color: '#2c3e50' },
  { id: 'dino',    emoji: '🦖', label: '공룡',     color: '#16a085' },
  { id: 'rocket',  emoji: '🚀', label: '로켓',     color: '#6c5ce7' },
  { id: 'crown',   emoji: '👑', label: '왕관',     color: '#b7950b' },
  { id: 'robot',   emoji: '🤖', label: '로봇',     color: '#5d6d7e' },
  { id: 'dragon',  emoji: '🐉', label: '드래곤',   color: '#8e44ad' },
];

const BM_GROUP_COLORS = {
  brown:  '#8d5b4c',
  pink:   '#c0527d',
  sky:    '#3b82b6',
  orange: '#d97724',
  red:    '#c0392b',
  green:  '#2e7d52',
  navy:   '#2c3e75',
  gold:   '#c9961a',
  tourist:'#1e7f74',
};

// 32칸 보드판 (level: 0=땅, 1=별장, 2=빌딩, 3=호텔, 4=랜드마크)
const BM_BOARD = [
  // 하단 (오른쪽 -> 왼쪽, 0..8)
  { id: 0,  type: 'start',   name: '출발',         icon: '🏁', sub: '월급 지급' },
  { id: 1,  type: 'city',    name: '타이베이',     group: 'brown',  price: 5,  build: { villa: 5,  building: 10, hotel: 15, landmark: 22 }, toll: [2, 6, 15, 25, 55],    landmark: { name: '타이베이 101', icon: '🗼' } },
  { id: 2,  type: 'key',     name: '황금열쇠',     icon: '🔑' },
  { id: 3,  type: 'city',    name: '베이징',       group: 'brown',  price: 8,  build: { villa: 5,  building: 12, hotel: 18, landmark: 26 }, toll: [3, 9, 19, 32, 68],    landmark: { name: '자금성', icon: '🏯' } },
  { id: 4,  type: 'city',    name: '마닐라',       group: 'brown',  price: 8,  build: { villa: 5,  building: 12, hotel: 18, landmark: 26 }, toll: [3, 9, 19, 32, 68],    landmark: { name: '인트라무로스', icon: '🏰' } },
  { id: 5,  type: 'tourist', name: '제주도',       group: 'tourist', icon: '🏝️', price: 20, toll: [18] },
  { id: 6,  type: 'city',    name: '싱가포르',     group: 'pink',   price: 10, build: { villa: 6,  building: 14, hotel: 22, landmark: 32 }, toll: [4, 12, 24, 40, 86],   landmark: { name: '마리나베이', icon: '🏙️' } },
  { id: 7,  type: 'key',     name: '황금열쇠',     icon: '🔑' },
  { id: 8,  type: 'island',  name: '무인도',       icon: '🌴', sub: '3턴 휴식' },

  // 좌측 (아래 -> 위, 9..15)
  { id: 9,  type: 'city',    name: '아테네',       group: 'pink',   price: 14, build: { villa: 8,  building: 16, hotel: 24, landmark: 36 }, toll: [6, 16, 30, 48, 102],  landmark: { name: '파르테논 신전', icon: '🏛️' } },
  { id: 10, type: 'city',    name: '코펜하겐',     group: 'sky',    price: 16, build: { villa: 10, building: 18, hotel: 28, landmark: 42 }, toll: [7, 19, 36, 56, 118],  landmark: { name: '인어공주 동상', icon: '🧜' } },
  { id: 11, type: 'city',    name: '스톡홀름',     group: 'sky',    price: 16, build: { villa: 10, building: 18, hotel: 28, landmark: 42 }, toll: [7, 19, 36, 56, 118],  landmark: { name: '바사 박물관', icon: '⚓' } },
  { id: 12, type: 'tourist', name: '콩코드여객기', group: 'tourist', icon: '✈️', price: 24, toll: [22] },
  { id: 13, type: 'city',    name: '베른',         group: 'orange', price: 18, build: { villa: 12, building: 22, hotel: 32, landmark: 48 }, toll: [8, 22, 42, 66, 140],  landmark: { name: '융프라우', icon: '🏔️' } },
  { id: 14, type: 'key',     name: '황금열쇠',     icon: '🔑' },
  { id: 15, type: 'city',    name: '베를린',       group: 'orange', price: 18, build: { villa: 12, building: 22, hotel: 32, landmark: 48 }, toll: [8, 22, 42, 66, 140],  landmark: { name: '브란덴부르크 문', icon: '🏛️' } },

  // 좌상단 코너 & 상단 (왼쪽 -> 오른쪽, 16..23)
  { id: 16, type: 'welfare', name: '사회복지기금', icon: '💰', sub: '기금 수령' },
  { id: 17, type: 'city',    name: '몬트리올',     group: 'red',    price: 22, build: { villa: 14, building: 26, hotel: 38, landmark: 56 }, toll: [10, 26, 48, 76, 160], landmark: { name: '노트르담 대성당', icon: '⛪' } },
  { id: 18, type: 'city',    name: '부에노스',     group: 'red',    price: 22, build: { villa: 14, building: 26, hotel: 38, landmark: 56 }, toll: [10, 26, 48, 76, 160], landmark: { name: '오벨리스크', icon: '🗽' } },
  { id: 19, type: 'key',     name: '황금열쇠',     icon: '🔑' },
  { id: 20, type: 'city',    name: '상파울루',     group: 'green',  price: 24, build: { villa: 15, building: 28, hotel: 40, landmark: 60 }, toll: [12, 30, 56, 86, 180], landmark: { name: '구세주 그리스도상', icon: '🗿' } },
  { id: 21, type: 'city',    name: '시드니',       group: 'green',  price: 24, build: { villa: 15, building: 28, hotel: 40, landmark: 60 }, toll: [12, 30, 56, 86, 180], landmark: { name: '오페라 하우스', icon: '🎭' } },
  { id: 22, type: 'tourist', name: '부산',         group: 'tourist', icon: '🌉', price: 28, toll: [26] },
  { id: 23, type: 'city',    name: '하와이',       group: 'navy',   price: 26, build: { villa: 16, building: 30, hotel: 44, landmark: 66 }, toll: [13, 32, 60, 92, 195], landmark: { name: '와이키키 리조트', icon: '🌺' } },

  // 우상단 코너 & 우측 (위 -> 아래, 24..31)
  { id: 24, type: 'space',   name: '우주여행',     icon: '🚀', sub: '원하는 칸 이동' },
  { id: 25, type: 'city',    name: '리스본',       group: 'navy',   price: 26, build: { villa: 16, building: 30, hotel: 44, landmark: 66 }, toll: [13, 32, 60, 92, 195], landmark: { name: '벨렘 탑', icon: '🏰' } },
  { id: 26, type: 'tourist', name: '퀸엘리자베스', group: 'tourist', icon: '🚢', price: 30, toll: [28] },
  { id: 27, type: 'city',    name: '마드리드',     group: 'navy',   price: 28, build: { villa: 18, building: 32, hotel: 48, landmark: 72 }, toll: [14, 36, 66, 100, 215], landmark: { name: '사그라다 파밀리아', icon: '⛪' } },
  { id: 28, type: 'city',    name: '도쿄',         group: 'gold',   price: 32, build: { villa: 20, building: 36, hotel: 52, landmark: 78 }, toll: [16, 40, 74, 112, 240], landmark: { name: '도쿄 타워', icon: '🗼' } },
  { id: 29, type: 'city',    name: '파리',         group: 'gold',   price: 32, build: { villa: 20, building: 36, hotel: 52, landmark: 78 }, toll: [16, 40, 74, 112, 240], landmark: { name: '에펠탑', icon: '🗼' } },
  { id: 30, type: 'fund',    name: '기금 기부',    icon: '🏦', sub: '기금 납부' },
  { id: 31, type: 'city',    name: '서울',         group: 'gold',   price: 45, build: { villa: 25, building: 45, hotel: 65, landmark: 95 }, toll: [22, 55, 100, 150, 320], landmark: { name: '남산타워', icon: '🗼' } },
];

// 판돈 스케일에 따른 타일 가격/통행료 계산
function getScaledValue(base, stakeKey) {
  const cfg = getStakeConfig(stakeKey);
  return Math.max(1, Math.round(base * cfg.scale));
}

function getTileEconomy(tile, stakeKey) {
  const s = (v) => getScaledValue(v, stakeKey);
  if (tile.type === 'tourist') {
    return { price: s(tile.price), toll: [s(tile.toll[0])] };
  }
  if (tile.type === 'city') {
    return {
      price: s(tile.price),
      build: {
        villa: s(tile.build.villa),
        building: s(tile.build.building),
        hotel: s(tile.build.hotel),
        landmark: s(tile.build.landmark),
      },
      toll: tile.toll.map(s),
    };
  }
  return null;
}

function getNextBuildCost(tile, currentLevel, stakeKey) {
  const eco = getTileEconomy(tile, stakeKey);
  if (!eco || !eco.build) return 0;
  if (currentLevel === 0) return eco.build.villa;
  if (currentLevel === 1) return eco.build.building;
  if (currentLevel === 2) return eco.build.hotel;
  if (currentLevel === 3) return eco.build.landmark;
  return 0;
}

function getTileGridPos(index) {
  if (index === 0) return { row: 9, col: 9 };
  if (index < 8)   return { row: 9, col: 9 - index };
  if (index === 8) return { row: 9, col: 1 };
  if (index < 16)  return { row: 9 - (index - 8), col: 1 };
  if (index === 16) return { row: 1, col: 1 };
  if (index < 24)  return { row: 1, col: 1 + (index - 16) };
  if (index === 24) return { row: 1, col: 9 };
  return { row: 1 + (index - 24), col: 9 };
}

// 황금열쇠 카드 덱 (금액은 300만원 표준 기준 -> 판돈 배율로 자동 환산)
const BM_GOLDEN_KEYS = [
  { id: 'lottery',    icon: '🎟️', title: '복권 당첨!',       text: '행운의 복권에 당첨되었습니다! 은행에서 축하금을 받습니다.', effect: 'gain', amount: 30 },
  { id: 'scholarship',icon: '🎓', title: '장학금 수령',      text: '우수한 성적으로 장학금을 받습니다.', effect: 'gain', amount: 20 },
  { id: 'bonus',      icon: '💼', title: '특별 보너스',      text: '사업 대박! 은행에서 보너스를 받습니다.', effect: 'gain', amount: 15 },
  { id: 'hospital',   icon: '🏥', title: '병원비 지출',      text: '건강검진 및 치료비를 사회복지기금에 납부합니다.', effect: 'pay_fund', amount: 15 },
  { id: 'tax',        icon: '📋', title: '종합소득세',       text: '보유 부동산 세금을 사회복지기금에 납부합니다.', effect: 'pay_fund', amount: 20 },
  { id: 'birthday',   icon: '🎂', title: '생일 축하합니다!', text: '모든 상대 플레이어로부터 축하금을 받습니다.', effect: 'birthday', amount: 10 },
  { id: 'go_start',   icon: '🏁', title: '출발지로 이동',    text: '즉시 출발지로 이동하며 월급을 받습니다.', effect: 'move', target: 0, giveSalary: true },
  { id: 'go_seoul',   icon: '🏙️', title: '서울 관광 초대권', text: '대한민국 수도 서울로 즉시 이동합니다!', effect: 'move', target: 31, giveSalary: false },
  { id: 'go_jeju',    icon: '🏝️', title: '제주도 휴가',      text: '제주도로 여행을 떠납니다! (출발지 경유 시 월급 지급)', effect: 'move', target: 5, giveSalary: true },
  { id: 'go_island',  icon: '🌴', title: '무인도 표류',      text: '폭풍우를 만나 무인도로 이동합니다. (3턴 휴식)', effect: 'island' },
  { id: 'go_space',   icon: '🚀', title: '우주여행 초대권',  text: '우주여행 칸으로 이동합니다! 원하는 곳으로!', effect: 'move', target: 24, giveSalary: true },
  { id: 'escape',     icon: '🛡️', title: '무인도 탈출권',    text: '무인도에 갇혔을 때 무료로 즉시 탈출할 수 있는 카드입니다.', effect: 'escape_card' },
  { id: 'back3',      icon: '⏪', title: '뒤로 3칸',         text: '잠깐 되돌아가세요! 뒤로 3칸 이동합니다.', effect: 'back', steps: 3 },
  { id: 'welfare',    icon: '💰', title: '기금 수령처 직행', text: '사회복지기금 수령처로 즉시 이동합니다!', effect: 'move', target: 16, giveSalary: false },
];

function formatMoney(amount) {
  return `${Math.round(amount).toLocaleString('ko-KR')}만원`;
}

function getBuildingIcons(level, tile) {
  if (!level) return '';
  if (level === 1) return '🏡';
  if (level === 2) return '🏢';
  if (level === 3) return '🏨';
  if (level === 4) return (tile && tile.landmark && tile.landmark.icon) || '🏛️';
  return '';
}

function getBuildingLabel(level, tile) {
  if (level === 0) return '빈 땅';
  if (level === 1) return '별장';
  if (level === 2) return '빌딩';
  if (level === 3) return '호텔';
  if (level === 4) return (tile && tile.landmark && tile.landmark.name) || '랜드마크';
  return '';
}
