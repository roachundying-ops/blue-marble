/* ============================================================
   브루마블 온라인 — 호스트 권한 게임 규칙 엔진 (Pure State Machine)
   - 단계별 1턴 1건물 건설 (땅 -> 별장 -> 빌딩 -> 호텔 -> 랜드마크)
   - 랜드마크: 각 도시 고유 랜드마크, 인수 불가
   - 개인전 / 팀전 (레드 팀 vs 블루 팀, 팀원 땅 통행료 면제)
   - 판돈 프리셋: 100만원 / 300만원 / 1,000만원 판
   ============================================================ */

class GameEngine {
  constructor() {
    this.state = this.createLobbyState();
  }

  createLobbyState() {
    return {
      phase: 'lobby', // 'lobby' | 'playing' | 'ended'
      settings: {
        mode: 'ffa',    // 'ffa' | 'team'
        stakeKey: 's300', // 's100' | 's300' | 's1000'
      },
      players: [],    // { id, name, tokenId, color, emoji, money, pos, islandTurns, escapeCards, spaceReady, bankrupt, isHost, ready, team }
      properties: {}, // tileId -> { ownerId, level (0=땅, 1=별장, 2=빌딩, 3=호텔, 4=랜드마크), invested }
      welfareFund: 0,
      turnIndex: 0,
      doublesCount: 0,
      dice: [1, 1],
      pendingAction: null,
      turnNumber: 1,
      turnDeadline: null,
      logs: [],
      winnerId: null,
      winnerTeam: null,
      rankings: [],
    };
  }

  getStake() {
    return getStakeConfig(this.state.settings && this.state.settings.stakeKey);
  }

  isTeamMode() {
    return Boolean(this.state.settings && this.state.settings.mode === 'team');
  }

  isSameTeam(p1, p2) {
    return this.isTeamMode() && p1 && p2 && p1.team && p1.team === p2.team;
  }

  addLog(text, kind = 'normal') {
    this.state.logs.unshift({
      id: Date.now() + Math.random(),
      text,
      kind,
      turn: this.state.turnNumber,
    });
    if (this.state.logs.length > 80) this.state.logs.length = 80;
  }

  getPlayer(id) {
    return this.state.players.find((p) => p.id === id) || null;
  }

  getCurrentPlayer() {
    if (!this.state.players.length) return null;
    return this.state.players[this.state.turnIndex] || null;
  }

  getActivePlayers() {
    return this.state.players.filter((p) => !p.bankrupt);
  }

  pickAutoTeam() {
    const countA = this.state.players.filter((p) => !p.bankrupt && p.team === 'A').length;
    const countB = this.state.players.filter((p) => !p.bankrupt && p.team === 'B').length;
    return countA <= countB ? 'A' : 'B';
  }

  setSettings(playerId, { mode, stakeKey }) {
    if (this.state.phase !== 'lobby') return { ok: false, error: '대기실에서만 설정을 바꿀 수 있습니다.' };
    const player = this.getPlayer(playerId);
    if (!player || !player.isHost) return { ok: false, error: '방장만 설정을 변경할 수 있습니다.' };

    if (mode === 'ffa' || mode === 'team') {
      this.state.settings.mode = mode;
    }
    if (stakeKey && BM_STAKES[stakeKey]) {
      this.state.settings.stakeKey = stakeKey;
    }
    return { ok: true, events: [] };
  }

  changeTeam(playerId, teamId) {
    if (this.state.phase !== 'lobby') return { ok: false };
    if (teamId !== 'A' && teamId !== 'B') return { ok: false };
    const player = this.getPlayer(playerId);
    if (!player) return { ok: false };
    if (player.team === teamId) return { ok: true };
    player.team = teamId;
    const team = BM_TEAMS[teamId];
    return { ok: true, events: [{ type: 'toast', text: `${player.name}님이 ${team.emoji} ${team.name}으로 이동했습니다.` }] };
  }

  addPlayer({ id, name, tokenId, isHost = false }) {
    if (this.state.phase === 'ended') return { ok: false, error: '이미 종료된 방입니다.' };
    if (this.getPlayer(id)) return { ok: true, midGame: false };

    const activeCount = this.state.phase === 'playing'
      ? this.state.players.filter((p) => !p.bankrupt).length
      : this.state.players.length;
    if (activeCount >= BM_CONSTANTS.MAX_PLAYERS) {
      return { ok: false, error: '방이 가득 찼습니다 (최대 4명).' };
    }

    const usedTokens = new Set(
      this.state.players.filter((p) => !p.bankrupt).map((p) => p.tokenId)
    );
    let chosen = BM_TOKENS.find((t) => t.id === tokenId && !usedTokens.has(t.id));
    let reassigned = false;
    if (!chosen) {
      chosen = BM_TOKENS.find((t) => !usedTokens.has(t.id)) || BM_TOKENS[0];
      reassigned = true;
    }

    const stake = this.getStake();
    const isMidGame = this.state.phase === 'playing';
    const newPlayer = {
      id,
      name: (name || '플레이어').trim().slice(0, 10) || '플레이어',
      tokenId: chosen.id,
      color: chosen.color,
      emoji: chosen.emoji,
      money: stake.startMoney,
      pos: 0,
      laps: 0,
      islandTurns: 0,
      escapeCards: 0,
      spaceReady: false,
      bankrupt: false,
      isHost,
      ready: isHost,
      team: this.pickAutoTeam(),
    };

    this.state.players.push(newPlayer);

    if (isMidGame) {
      this.addLog(`${newPlayer.name}님이 게임 중간에 참여했습니다! (출발 자금 ${formatMoney(stake.startMoney)})`, 'key');
    }

    return { ok: true, midGame: isMidGame, reassigned, assignedToken: chosen };
  }

  changeToken(playerId, tokenId) {
    if (this.state.phase !== 'lobby') return { ok: false, error: '게임 시작 전 대기실에서만 변경할 수 있습니다.' };
    const player = this.getPlayer(playerId);
    if (!player) return { ok: false };
    if (player.tokenId === tokenId) return { ok: true };

    const takenBy = this.state.players.find((p) => p.id !== playerId && p.tokenId === tokenId);
    if (takenBy) {
      return { ok: false, error: `이미 ${takenBy.name}님이 사용 중인 말입니다.` };
    }
    const token = BM_TOKENS.find((t) => t.id === tokenId);
    if (!token) return { ok: false };

    player.tokenId = token.id;
    player.color = token.color;
    player.emoji = token.emoji;
    return { ok: true, events: [{ type: 'toast', text: `${player.name}님이 말을 ${token.emoji} ${token.label}(으)로 변경했습니다.` }] };
  }

  toggleReady(playerId) {
    if (this.state.phase !== 'lobby') return { ok: false };
    const player = this.getPlayer(playerId);
    if (!player || player.isHost) return { ok: false };
    player.ready = !player.ready;
    return {
      ok: true,
      events: [{ type: 'toast', text: `${player.name}님 ${player.ready ? '준비 완료!' : '준비 취소'}` }],
    };
  }

  areAllGuestsReady() {
    const guests = this.state.players.filter((p) => !p.isHost);
    return guests.length > 0 && guests.every((p) => p.ready);
  }

  removePlayer(id) {
    const idx = this.state.players.findIndex((p) => p.id === id);
    if (idx === -1) return;

    if (this.state.phase === 'lobby') {
      this.state.players.splice(idx, 1);
      return;
    }

    const player = this.state.players[idx];
    if (!player.bankrupt) {
      player.bankrupt = true;
      player.money = 0;
      this.releaseProperties(player.id);
      this.addLog(`${player.name}님이 퇴장하여 파산 처리되었습니다.`, 'danger');
      if (this.state.pendingAction && this.state.pendingAction.playerId === player.id) {
        this.state.pendingAction = null;
      }
      if (!this.checkWinner()) {
        if (this.state.turnIndex === idx) {
          this.advanceTurn(false);
        }
      }
    }
  }

  releaseProperties(playerId) {
    for (const key of Object.keys(this.state.properties)) {
      if (this.state.properties[key].ownerId === playerId) {
        delete this.state.properties[key];
      }
    }
  }

  startGame() {
    if (this.state.players.length < BM_CONSTANTS.MIN_PLAYERS) {
      return { ok: false, error: `최소 ${BM_CONSTANTS.MIN_PLAYERS}명이 모여야 시작할 수 있습니다.` };
    }
    if (this.state.phase === 'lobby' && !this.areAllGuestsReady()) {
      return { ok: false, error: '모든 참가자가 준비를 완료해야 시작할 수 있습니다.' };
    }
    if (this.isTeamMode()) {
      const teamsAlive = new Set(this.state.players.map((p) => p.team));
      if (teamsAlive.size < 2) {
        return { ok: false, error: '팀전을 시작하려면 레드 팀과 블루 팀에 각각 1명 이상 있어야 합니다.' };
      }
    }

    const stake = this.getStake();
    this.state.phase = 'playing';
    this.state.properties = {};
    this.state.welfareFund = 0;
    this.state.turnIndex = 0;
    this.state.doublesCount = 0;
    this.state.turnNumber = 1;
    this.state.pendingAction = null;
    this.state.winnerId = null;
    this.state.winnerTeam = null;
    this.state.rankings = [];
    this.state.logs = [];
    this.state.players.forEach((p) => {
      p.money = stake.startMoney;
      p.pos = 0;
      p.laps = 0;
      p.islandTurns = 0;
      p.escapeCards = 0;
      p.spaceReady = false;
      p.bankrupt = false;
      p.ready = p.isHost;
    });

    const modeLabel = this.isTeamMode() ? '팀전' : '개인전';
    this.addLog(`${modeLabel} · ${stake.label} 시작! 출발 자금 ${formatMoney(stake.startMoney)}이 지급되었습니다.`, 'money');
    return { ok: true, events: [{ type: 'toast', text: `${modeLabel} (${stake.label}) 시작!` }] };
  }

  /* ---- 턴 진행 ---- */
  advanceTurn(keepTurnForDouble = false) {
    if (this.checkWinner()) return;
    if (keepTurnForDouble && !this.getCurrentPlayer().bankrupt && this.getCurrentPlayer().islandTurns === 0) {
      this.state.pendingAction = null;
      this.addLog(`더블! ${this.getCurrentPlayer().name}님이 한 번 더 굴립니다!`, 'key');
      return;
    }
    this.state.doublesCount = 0;
    this.state.pendingAction = null;
    let next = this.state.turnIndex;
    for (let i = 0; i < this.state.players.length; i++) {
      next = (next + 1) % this.state.players.length;
      if (!this.state.players[next].bankrupt) {
        this.state.turnIndex = next;
        this.state.turnNumber += 1;
        break;
      }
    }
  }

  calcTotalAssets(player) {
    let assets = player.money;
    for (const [, prop] of Object.entries(this.state.properties)) {
      if (prop.ownerId === player.id) {
        assets += Math.round(prop.invested * BM_CONSTANTS.SELL_RATIO);
      }
    }
    return assets;
  }

  checkWinner() {
    if (this.state.phase !== 'playing') return false;
    const alive = this.getActivePlayers();

    // 팀전 승리 판정: 한 팀만 남았을 때
    if (this.isTeamMode()) {
      const aliveTeams = new Set(alive.map((p) => p.team));
      if (aliveTeams.size <= 1) {
        const winTeam = [...aliveTeams][0] || 'A';
        this.state.phase = 'ended';
        this.state.pendingAction = null;
        this.state.winnerTeam = winTeam;
        const ranked = [...this.state.players].sort((a, b) => {
          const aWin = a.team === winTeam ? 0 : 1;
          const bWin = b.team === winTeam ? 0 : 1;
          if (aWin !== bWin) return aWin - bWin;
          if (a.bankrupt !== b.bankrupt) return a.bankrupt ? 1 : -1;
          return this.calcTotalAssets(b) - this.calcTotalAssets(a);
        });
        this.state.rankings = ranked.map((p) => ({
          id: p.id,
          name: p.name,
          emoji: p.emoji,
          color: p.color,
          team: p.team,
          bankrupt: p.bankrupt,
          assets: this.calcTotalAssets(p),
        }));
        this.state.winnerId = ranked[0] ? ranked[0].id : null;
        this.addLog(`🏆 ${BM_TEAMS[winTeam].emoji} ${BM_TEAMS[winTeam].name}이 최종 승리했습니다!`, 'key');
        return true;
      }
      return false;
    }

    // 개인전 승리 판정
    if (alive.length <= 1) {
      this.state.phase = 'ended';
      this.state.pendingAction = null;
      const ranked = [...this.state.players].sort((a, b) => {
        if (a.bankrupt !== b.bankrupt) return a.bankrupt ? 1 : -1;
        return this.calcTotalAssets(b) - this.calcTotalAssets(a);
      });
      this.state.rankings = ranked.map((p) => ({
        id: p.id,
        name: p.name,
        emoji: p.emoji,
        color: p.color,
        team: p.team,
        bankrupt: p.bankrupt,
        assets: this.calcTotalAssets(p),
      }));
      this.state.winnerId = ranked[0] ? ranked[0].id : null;
      if (ranked[0]) {
        this.addLog(`🏆 ${ranked[0].name}님이 최종 우승했습니다!`, 'key');
      }
      return true;
    }
    return false;
  }

  /* ---- AFK 자동 진행 (봇 대리 플레이) ---- */
  runAutoAction() {
    if (this.state.phase !== 'playing') return { ok: false };
    const act = this.state.pendingAction;
    if (act) {
      const targetPlayer = this.getPlayer(act.playerId);
      const name = targetPlayer ? targetPlayer.name : '플레이어';
      if (act.type === 'golden_key') {
        const res = this.ackGoldenKey(act.playerId);
        if (res.ok) res.events = [{ type: 'toast', text: `⏰ ${name}님 자동 확인` }, ...(res.events || [])];
        return res;
      }
      if (act.type === 'space_travel') {
        const safeChoices = BM_BOARD.filter((t) => t.id !== 24 && t.id !== 8 && t.id !== 30).map((t) => t.id);
        const pick = safeChoices[Math.floor(Math.random() * safeChoices.length)] || 0;
        const res = this.chooseSpaceTravel(act.playerId, pick);
        if (res.ok) res.events = [{ type: 'toast', text: `⏰ ${name}님 자동 우주여행` }, ...(res.events || [])];
        return res;
      }
      if (act.type === 'debt') {
        const p = this.getPlayer(act.playerId);
        if (!p) return { ok: false };
        const events = [];
        // 돈이 모자라면 보유 부동산을 환급액 작은 순으로 자동 매각
        while (p.money < act.amount) {
          const owned = Object.entries(this.state.properties)
            .filter(([, prop]) => prop.ownerId === p.id)
            .sort((a, b) => a[1].invested - b[1].invested);
          if (!owned.length) {
            const br = this.declareBankruptcy(p.id);
            if (br.ok) br.events = [{ type: 'toast', text: `⏰ ${name}님 시간 초과 파산` }, ...(br.events || [])];
            return br;
          }
          const sellRes = this.sellProperty(p.id, Number(owned[0][0]));
          if (sellRes.ok && sellRes.events) events.push(...sellRes.events);
        }
        const settleRes = this.settleDebt(p.id);
        if (settleRes.ok) {
          return {
            ok: true,
            events: [{ type: 'toast', text: `⏰ ${name}님 자동 정산` }, ...events, ...(settleRes.events || [])],
          };
        }
        return { ok: false };
      }
      // buy_tile / upgrade_tile / takeover -> 안전하게 자동 패스
      const res = this.skipAction(act.playerId);
      if (res.ok) {
        this.addLog(`⏰ ${name}님 시간 초과 — 자동 패스`, 'normal');
        res.events = [{ type: 'toast', text: `⏰ ${name}님 자동 패스` }, ...(res.events || [])];
      }
      return res;
    }

    const current = this.getCurrentPlayer();
    if (!current || current.bankrupt) return { ok: false };
    const randPower = Math.floor(Math.random() * 55) + 30;
    this.addLog(`⏰ ${current.name}님 자리비움 — 자동 주사위!`, 'normal');
    const res = this.rollDice(current.id, randPower);
    if (res.ok) {
      res.events = [{ type: 'toast', text: `⏰ ${current.name}님 자동 주사위!` }, ...(res.events || [])];
    }
    return res;
  }

  /* ---- 주사위 굴리기 ---- */
  // 게이지 파워에 따른 아주 미세한 확률 보정 (75% 완전 랜덤 / 25% 구간 살짝 선호)
  rollDiceWithSubtleControl(power) {
    const rollPair = () => ({
      d1: Math.floor(Math.random() * 6) + 1,
      d2: Math.floor(Math.random() * 6) + 1,
    });
    const inTargetZone = (sum) => {
      if (power <= 35) return sum <= 6;
      if (power <= 70) return sum >= 6 && sum <= 8;
      return sum >= 8;
    };

    const first = rollPair();
    if (Math.random() < 0.25 && !inTargetZone(first.d1 + first.d2)) {
      return rollPair(); // 딱 한 번만 다시 굴려 미세하게 보정
    }
    return first;
  }

  rollDice(playerId, power = 50) {
    if (this.state.phase !== 'playing') return { ok: false };
    const current = this.getCurrentPlayer();
    if (!current || current.id !== playerId) return { ok: false, error: '내 턴이 아닙니다.' };
    if (this.state.pendingAction) return { ok: false, error: '먼저 현재 선택을 완료하세요.' };
    if (current.spaceReady) return { ok: false, error: '우주여행으로 이동할 칸을 선택하세요.' };

    const safePower = Math.max(5, Math.min(100, Math.round(Number(power) || 50)));
    const { d1, d2 } = this.rollDiceWithSubtleControl(safePower);
    const isDouble = d1 === d2;
    const total = d1 + d2;
    this.state.dice = [d1, d2];

    const events = [{ type: 'dice_roll', playerId, d1, d2, isDouble, power: safePower }];
    const stake = this.getStake();

    // 무인도 처리
    if (current.islandTurns > 0) {
      if (current.escapeCards > 0) {
        current.escapeCards -= 1;
        current.islandTurns = 0;
        this.addLog(`${current.name}님이 무인도 탈출권을 사용해 탈출합니다!`, 'key');
        events.push({ type: 'toast', text: `${current.name}님 탈출권 사용!` });
      } else if (isDouble) {
        current.islandTurns = 0;
        this.addLog(`${current.name}님이 더블(${d1}, ${d2})로 무인도를 탈출했습니다!`, 'key');
        events.push({ type: 'sound', sound: 'double' });
        events.push({ type: 'toast', text: `${current.name}님 더블 탈출!` });
      } else {
        current.islandTurns -= 1;
        if (current.islandTurns === 0) {
          this.addLog(`${current.name}님: [${d1}, ${d2}] — 다음 턴에 무인도를 탈출합니다.`);
        } else {
          this.addLog(`${current.name}님: [${d1}, ${d2}] — 무인도 휴식 (${current.islandTurns}턴 남음)`);
        }
        events.push({ type: 'sound', sound: 'island' });
        this.advanceTurn(false);
        return { ok: true, events };
      }
    }

    // 3연속 더블 -> 무인도
    if (isDouble) {
      this.state.doublesCount += 1;
      if (this.state.doublesCount >= 3) {
        this.state.doublesCount = 0;
        const from = current.pos;
        current.pos = 8;
        current.islandTurns = BM_CONSTANTS.ISLAND_TURNS;
        this.addLog(`${current.name}님이 3연속 더블로 무인도로 이동했습니다!`, 'danger');
        events.push({ type: 'move', playerId, from, to: 8, steps: 0, teleport: true });
        events.push({ type: 'sound', sound: 'island' });
        events.push({ type: 'toast', text: `3연속 더블! ${current.name}님 무인도행` });
        this.advanceTurn(false);
        return { ok: true, events };
      }
      events.push({ type: 'sound', sound: 'double' });
    } else {
      this.state.doublesCount = 0;
    }

    const from = current.pos;
    const to = (from + total) % BM_CONSTANTS.BOARD_SIZE;
    const passedStart = from + total >= BM_CONSTANTS.BOARD_SIZE;

    current.pos = to;
    this.addLog(`${current.name}님: 주사위 [${d1}, ${d2}] = ${total}칸 이동 → ${BM_BOARD[to].name}${isDouble ? ' (더블!)' : ''}`);
    events.push({ type: 'move', playerId, from, to, steps: total, isDouble });

    if (passedStart) {
      current.laps = (current.laps || 0) + 1;
      current.money += stake.salary;
      this.addLog(`${current.name}님이 출발지를 지나 월급 ${formatMoney(stake.salary)}을 받았습니다. (${current.laps}바퀴째)`, 'money');
      events.push({ type: 'sound', sound: 'money' });
      events.push({ type: 'toast', text: `${current.name}님 ${current.laps}바퀴 완주! +${formatMoney(stake.salary)}` });
    }

    this.resolveLanding(current, isDouble, events);
    return { ok: true, events };
  }

  /* ---- 칸 도착 효과 ---- */
  resolveLanding(player, wasDouble, events) {
    const tile = BM_BOARD[player.pos];
    const stake = this.getStake();

    switch (tile.type) {
      case 'start':
        this.advanceTurn(wasDouble);
        return;

      case 'island':
        player.islandTurns = BM_CONSTANTS.ISLAND_TURNS;
        this.state.doublesCount = 0;
        this.addLog(`${player.name}님이 무인도에 갇혔습니다! (${BM_CONSTANTS.ISLAND_TURNS}턴 대기)`, 'danger');
        events.push({ type: 'sound', sound: 'island' });
        events.push({ type: 'toast', text: `${player.name}님 무인도 도착!` });
        this.advanceTurn(false);
        return;

      case 'welfare':
        if (this.state.welfareFund > 0) {
          const got = this.state.welfareFund;
          player.money += got;
          this.state.welfareFund = 0;
          this.addLog(`${player.name}님이 사회복지기금 ${formatMoney(got)}을 전액 수령했습니다!`, 'money');
          events.push({ type: 'sound', sound: 'key' });
          events.push({ type: 'toast', text: `${player.name}님 기금 ${formatMoney(got)} 획득!` });
        } else {
          this.addLog(`${player.name}님이 사회복지기금에 도착했지만 쌓인 기금이 없습니다.`);
        }
        this.advanceTurn(wasDouble);
        return;

      case 'fund':
        this.chargeToFund(player, stake.welfareDonation, '사회복지기금 기부', wasDouble, events);
        return;

      case 'space':
        player.spaceReady = true;
        this.state.pendingAction = {
          type: 'space_travel',
          playerId: player.id,
          wasDouble: false,
        };
        this.addLog(`${player.name}님이 우주여행에 도착! 이동할 칸을 선택하세요.`, 'key');
        events.push({ type: 'sound', sound: 'key' });
        return;

      case 'key': {
        const raw = BM_GOLDEN_KEYS[Math.floor(Math.random() * BM_GOLDEN_KEYS.length)];
        const card = { ...raw };
        if (typeof raw.amount === 'number') {
          card.amount = getScaledValue(raw.amount, this.state.settings.stakeKey);
        }
        this.state.pendingAction = {
          type: 'golden_key',
          playerId: player.id,
          card,
          wasDouble,
        };
        this.addLog(`${player.name}님이 황금열쇠 [${card.title}] 뽑음!`, 'key');
        events.push({ type: 'sound', sound: 'key' });
        return;
      }

      case 'tourist':
      case 'city': {
        const prop = this.state.properties[tile.id];
        if (!prop) {
          this.state.pendingAction = {
            type: 'buy_tile',
            playerId: player.id,
            tileId: tile.id,
            wasDouble,
          };
          return;
        }
        if (prop.ownerId === player.id) {
          // 내 땅: 1턴에 1단계씩 건설 (별장 -> 빌딩 -> 호텔 -> 랜드마크)
          if (tile.type === 'city' && prop.level < 4) {
            this.state.pendingAction = {
              type: 'upgrade_tile',
              playerId: player.id,
              tileId: tile.id,
              nextLevel: prop.level + 1,
              wasDouble,
            };
            return;
          }
          this.addLog(`${player.name}님이 소유한 ${tile.name}${prop.level >= 4 ? ` (${tile.landmark.name})` : ''}에 도착했습니다.`);
          this.advanceTurn(wasDouble);
          return;
        }

        const owner = this.getPlayer(prop.ownerId);
        // 팀원 땅: 통행료 면제!
        if (this.isSameTeam(player, owner)) {
          this.addLog(`팀원 ${owner.name}님의 ${tile.name}에 도착! 통행료가 면제됩니다.`, 'money');
          events.push({ type: 'toast', text: `팀원 ${owner.name}님의 땅 — 통행료 면제!` });
          this.advanceTurn(wasDouble);
          return;
        }

        const eco = getTileEconomy(tile, this.state.settings.stakeKey);
        const toll = tile.type === 'tourist' ? eco.toll[0] : eco.toll[prop.level];
        this.chargePlayer(player, owner, toll, tile, wasDouble, events);
        return;
      }

      default:
        this.advanceTurn(wasDouble);
    }
  }

  chargeToFund(player, amount, reason, wasDouble, events) {
    if (player.money >= amount) {
      player.money -= amount;
      this.state.welfareFund += amount;
      this.addLog(`${player.name}님이 ${reason}로 ${formatMoney(amount)}을 납부했습니다.`, 'danger');
      events.push({ type: 'sound', sound: 'pay' });
      this.advanceTurn(wasDouble);
    } else {
      this.state.pendingAction = {
        type: 'debt',
        playerId: player.id,
        toFund: true,
        creditorId: null,
        amount,
        reason,
        wasDouble,
      };
      this.addLog(`${player.name}님 현금 부족! (${formatMoney(amount)} 필요)`, 'danger');
    }
  }

  chargePlayer(payer, owner, toll, tile, wasDouble, events) {
    if (!owner || owner.bankrupt) {
      this.advanceTurn(wasDouble);
      return;
    }
    if (payer.money >= toll) {
      payer.money -= toll;
      owner.money += toll;
      this.addLog(`${payer.name}님이 ${owner.name}님에게 ${tile.name} 통행료 ${formatMoney(toll)} 지불`, 'danger');
      events.push({ type: 'sound', sound: 'pay' });
      events.push({ type: 'toast', text: `통행료 ${formatMoney(toll)} 지불` });

      const prop = this.state.properties[tile.id];
      const takeoverCost = Math.round(prop.invested * BM_CONSTANTS.TAKEOVER_MULTIPLIER);
      // 호텔(level 3)·랜드마크(level 4) 및 관광지는 인수 불가!
      if (tile.type === 'city' && prop.level < 3 && payer.money >= takeoverCost) {
        this.state.pendingAction = {
          type: 'takeover',
          playerId: payer.id,
          tileId: tile.id,
          ownerId: owner.id,
          cost: takeoverCost,
          wasDouble,
        };
        return;
      }
      this.advanceTurn(wasDouble);
    } else {
      this.state.pendingAction = {
        type: 'debt',
        playerId: payer.id,
        toFund: false,
        creditorId: owner.id,
        amount: toll,
        reason: `${tile.name} 통행료`,
        wasDouble,
      };
      this.addLog(`${payer.name}님 현금 부족! ${owner.name}님께 ${formatMoney(toll)} 지불 필요`, 'danger');
      events.push({ type: 'sound', sound: 'pay' });
    }
  }

  /* ---- 플레이어 액션 (구매/건설: 1바퀴 전 빌딩까지, 1바퀴 후 호텔까지, 호텔->랜드마크) ---- */
  buyTile(playerId, targetLevel = 0) {
    const act = this.state.pendingAction;
    if (!act || act.type !== 'buy_tile' || act.playerId !== playerId) return { ok: false };
    const player = this.getPlayer(playerId);
    const tile = BM_BOARD[act.tileId];
    const eco = getTileEconomy(tile, this.state.settings.stakeKey);

    let lvl = 0;
    let cost = eco.price;
    if (tile.type === 'city') {
      const maxBuyLevel = (player.laps || 0) >= 1 ? 3 : 2;
      lvl = Math.max(0, Math.min(maxBuyLevel, Number(targetLevel) || 0));
      if (lvl >= 1) cost += eco.build.villa;
      if (lvl >= 2) cost += eco.build.building;
      if (lvl >= 3) cost += eco.build.hotel;
    }

    if (player.money < cost) return { ok: false, error: '보유 자금이 부족합니다.' };

    player.money -= cost;
    this.state.properties[tile.id] = { ownerId: player.id, level: lvl, invested: cost };
    const label = tile.type === 'city' && lvl > 0 ? ` (${getBuildingLabel(lvl, tile)} 포함)` : '';
    this.addLog(`${player.name}님이 ${tile.name}${label}을 ${formatMoney(cost)}에 구매했습니다.`, 'money');

    const events = [
      { type: 'sound', sound: lvl > 0 ? 'build' : 'buy' },
      { type: 'built', tileId: tile.id, level: lvl, label: lvl > 0 ? `${getBuildingLabel(lvl, tile)}` : '땅 구매' },
    ];
    this.advanceTurn(act.wasDouble);
    return { ok: true, events };
  }

  upgradeTile(playerId, targetLevel) {
    const act = this.state.pendingAction;
    if (!act || act.type !== 'upgrade_tile' || act.playerId !== playerId) return { ok: false };
    const player = this.getPlayer(playerId);
    const tile = BM_BOARD[act.tileId];
    const prop = this.state.properties[tile.id];
    if (!prop || prop.level >= 4) return { ok: false };

    // 랜드마크(4)는 호텔(3) 상태에서만 완공 가능, 호텔(3) 이상은 1바퀴 완주 필요
    const maxLevel = prop.level >= 3 ? 4 : ((player.laps || 0) >= 1 ? 3 : 2);
    const requested = Number(targetLevel);
    const nextLevel = isNaN(requested)
      ? Math.min(maxLevel, prop.level + 1)
      : Math.max(prop.level + 1, Math.min(maxLevel, requested));

    if (nextLevel >= 3 && (player.laps || 0) < 1) {
      return { ok: false, error: '출발지를 한 바퀴 완주해야 호텔을 지을 수 있습니다.' };
    }
    if (nextLevel <= prop.level) return { ok: false };

    const eco = getTileEconomy(tile, this.state.settings.stakeKey);
    let cost = 0;
    if (prop.level < 1 && nextLevel >= 1) cost += eco.build.villa;
    if (prop.level < 2 && nextLevel >= 2) cost += eco.build.building;
    if (prop.level < 3 && nextLevel >= 3) cost += eco.build.hotel;
    if (prop.level < 4 && nextLevel >= 4) cost += eco.build.landmark;

    if (player.money < cost) return { ok: false, error: '건설 비용이 부족합니다.' };

    player.money -= cost;
    prop.level = nextLevel;
    prop.invested += cost;

    const label = getBuildingLabel(nextLevel, tile);
    const isLandmark = nextLevel === 4;
    this.addLog(
      isLandmark
        ? `🏛️ ${player.name}님이 ${tile.name}에 랜드마크 [${label}]을(를) 완공했습니다! (${formatMoney(cost)})`
        : `${player.name}님이 ${tile.name}에 ${label} 건설! (${formatMoney(cost)})`,
      isLandmark ? 'key' : 'money'
    );

    const events = [
      { type: 'sound', sound: isLandmark ? 'win' : 'build' },
      { type: 'built', tileId: tile.id, level: nextLevel, label: isLandmark ? `${label} 완공!` : `${label} 건설` },
    ];
    if (isLandmark) {
      events.push({ type: 'toast', text: `🏛️ ${tile.name} 랜드마크 [${label}] 완공! (인수 불가)` });
    }
    this.advanceTurn(act.wasDouble);
    return { ok: true, events };
  }

  takeoverTile(playerId) {
    const act = this.state.pendingAction;
    if (!act || act.type !== 'takeover' || act.playerId !== playerId) return { ok: false };
    const player = this.getPlayer(playerId);
    const owner = this.getPlayer(act.ownerId);
    const tile = BM_BOARD[act.tileId];
    const prop = this.state.properties[tile.id];
    if (!prop || prop.level >= 3) return { ok: false, error: '호텔·랜드마크는 인수할 수 없습니다.' };
    if (player.money < act.cost) return { ok: false, error: '인수 자금이 부족합니다.' };

    player.money -= act.cost;
    if (owner && !owner.bankrupt) owner.money += act.cost;
    prop.ownerId = player.id;
    prop.invested = act.cost;
    this.addLog(`${player.name}님이 ${tile.name}을 ${formatMoney(act.cost)}에 인수했습니다!`, 'key');

    const events = [
      { type: 'sound', sound: 'buy' },
      { type: 'toast', text: `${player.name}님 ${tile.name} 인수!` },
    ];

    // 인수 직후 바로 다음 단계 건물 1채 건설 기회 제공!
    if (tile.type === 'city' && prop.level < 4) {
      this.state.pendingAction = {
        type: 'upgrade_tile',
        playerId: player.id,
        tileId: tile.id,
        nextLevel: prop.level + 1,
        wasDouble: act.wasDouble,
      };
      return { ok: true, events };
    }

    this.advanceTurn(act.wasDouble);
    return { ok: true, events };
  }

  skipAction(playerId) {
    const act = this.state.pendingAction;
    if (!act || act.playerId !== playerId) return { ok: false };
    if (!['buy_tile', 'upgrade_tile', 'takeover'].includes(act.type)) return { ok: false };
    this.advanceTurn(act.wasDouble);
    return { ok: true, events: [] };
  }

  payIslandFine(playerId) {
    const current = this.getCurrentPlayer();
    const stake = this.getStake();
    if (!current || current.id !== playerId || current.islandTurns <= 0) return { ok: false };
    if (this.state.pendingAction) return { ok: false };
    if (current.money < stake.islandFine) return { ok: false, error: '보석금이 부족합니다.' };

    current.money -= stake.islandFine;
    this.state.welfareFund += stake.islandFine;
    current.islandTurns = 0;
    this.addLog(`${current.name}님이 보석금 ${formatMoney(stake.islandFine)}을 내고 무인도를 탈출했습니다!`, 'key');
    return {
      ok: true,
      events: [
        { type: 'sound', sound: 'money' },
        { type: 'toast', text: `${current.name}님 보석금 탈출! 주사위를 굴리세요.` },
      ],
    };
  }

  chooseSpaceTravel(playerId, targetTileId) {
    const act = this.state.pendingAction;
    if (!act || act.type !== 'space_travel' || act.playerId !== playerId) return { ok: false };
    const player = this.getPlayer(playerId);
    const target = Number(targetTileId);
    if (isNaN(target) || target < 0 || target >= BM_CONSTANTS.BOARD_SIZE || target === 24) {
      return { ok: false, error: '다른 칸을 선택하세요.' };
    }

    const stake = this.getStake();
    const from = player.pos;
    player.spaceReady = false;
    player.pos = target;
    this.state.pendingAction = null;
    const passedStart = target < from;
    const events = [{ type: 'move', playerId, from, to: target, steps: 0, teleport: true }];

    this.addLog(`🚀 ${player.name}님이 우주여행으로 ${BM_BOARD[target].name}(으)로 이동했습니다!`, 'key');
    if (passedStart) {
      player.laps = (player.laps || 0) + 1;
      player.money += stake.salary;
      this.addLog(`${player.name}님이 출발지를 지나 월급 ${formatMoney(stake.salary)} 수령! (${player.laps}바퀴째)`, 'money');
    }
    this.resolveLanding(player, false, events);
    return { ok: true, events };
  }

  ackGoldenKey(playerId) {
    const act = this.state.pendingAction;
    if (!act || act.type !== 'golden_key' || act.playerId !== playerId) return { ok: false };
    const player = this.getPlayer(playerId);
    const card = act.card;
    const wasDouble = act.wasDouble;
    const stake = this.getStake();
    this.state.pendingAction = null;
    const events = [];

    switch (card.effect) {
      case 'gain':
        player.money += card.amount;
        this.addLog(`${player.name}님이 ${card.title}로 ${formatMoney(card.amount)}을 받았습니다.`, 'money');
        events.push({ type: 'sound', sound: 'money' });
        events.push({ type: 'toast', text: `${player.name}님 +${formatMoney(card.amount)}` });
        this.advanceTurn(wasDouble);
        break;

      case 'pay_fund':
        this.chargeToFund(player, card.amount, card.title, wasDouble, events);
        break;

      case 'birthday': {
        let collected = 0;
        for (const other of this.state.players) {
          if (other.id !== player.id && !other.bankrupt && !this.isSameTeam(player, other)) {
            const pay = Math.min(other.money, card.amount);
            other.money -= pay;
            collected += pay;
          }
        }
        player.money += collected;
        this.addLog(`${player.name}님이 생일 축하금 총 ${formatMoney(collected)}을 받았습니다!`, 'money');
        events.push({ type: 'sound', sound: 'money' });
        events.push({ type: 'toast', text: `생일 축하금 +${formatMoney(collected)}!` });
        this.advanceTurn(wasDouble);
        break;
      }

      case 'escape_card':
        player.escapeCards += 1;
        events.push({ type: 'toast', text: `${player.name}님 무인도 탈출권 획득!` });
        this.advanceTurn(wasDouble);
        break;

      case 'island': {
        const from = player.pos;
        player.pos = 8;
        player.islandTurns = BM_CONSTANTS.ISLAND_TURNS;
        this.state.doublesCount = 0;
        events.push({ type: 'move', playerId, from, to: 8, steps: 0, teleport: true });
        events.push({ type: 'sound', sound: 'island' });
        this.advanceTurn(false);
        break;
      }

      case 'move': {
        const from = player.pos;
        const target = card.target;
        const passedStart = card.giveSalary && (target === 0 || target < from);
        player.pos = target;
        events.push({ type: 'move', playerId, from, to: target, steps: 0, teleport: true });
        if (passedStart) {
          player.laps = (player.laps || 0) + 1;
          player.money += stake.salary;
          this.addLog(`${player.name}님이 월급 ${formatMoney(stake.salary)}을 받았습니다. (${player.laps}바퀴째)`, 'money');
        }
        this.resolveLanding(player, wasDouble, events);
        break;
      }

      case 'back': {
        const from = player.pos;
        const target = (from - card.steps + BM_CONSTANTS.BOARD_SIZE) % BM_CONSTANTS.BOARD_SIZE;
        player.pos = target;
        events.push({ type: 'move', playerId, from, to: target, steps: 0, teleport: true });
        this.resolveLanding(player, wasDouble, events);
        break;
      }

      default:
        this.advanceTurn(wasDouble);
    }

    return { ok: true, events };
  }

  /* ---- 부채 상환 (자산 매각 / 파산) ---- */
  sellProperty(playerId, tileId) {
    const act = this.state.pendingAction;
    if (!act || act.type !== 'debt' || act.playerId !== playerId) return { ok: false };
    const player = this.getPlayer(playerId);
    const prop = this.state.properties[tileId];
    if (!prop || prop.ownerId !== playerId) return { ok: false };

    const refund = Math.round(prop.invested * BM_CONSTANTS.SELL_RATIO);
    delete this.state.properties[tileId];
    player.money += refund;
    this.addLog(`${player.name}님이 ${BM_BOARD[tileId].name}을 ${formatMoney(refund)}에 매각했습니다.`, 'money');
    return { ok: true, events: [{ type: 'sound', sound: 'money' }] };
  }

  settleDebt(playerId) {
    const act = this.state.pendingAction;
    if (!act || act.type !== 'debt' || act.playerId !== playerId) return { ok: false };
    const player = this.getPlayer(playerId);
    if (player.money < act.amount) return { ok: false, error: '아직 자금이 부족합니다. 더 매각하거나 파산을 선택하세요.' };

    player.money -= act.amount;
    if (act.toFund) {
      this.state.welfareFund += act.amount;
    } else {
      const creditor = this.getPlayer(act.creditorId);
      if (creditor && !creditor.bankrupt) creditor.money += act.amount;
    }
    this.addLog(`${player.name}님이 ${act.reason} ${formatMoney(act.amount)}을 정산했습니다.`, 'money');
    this.advanceTurn(act.wasDouble);
    return { ok: true, events: [{ type: 'sound', sound: 'pay' }] };
  }

  declareBankruptcy(playerId) {
    const act = this.state.pendingAction;
    if (!act || act.type !== 'debt' || act.playerId !== playerId) return { ok: false };
    const player = this.getPlayer(playerId);

    if (act.toFund) {
      this.state.welfareFund += player.money;
    } else {
      const creditor = this.getPlayer(act.creditorId);
      if (creditor && !creditor.bankrupt) creditor.money += player.money;
    }
    player.money = 0;
    player.bankrupt = true;
    this.releaseProperties(player.id);
    this.addLog(`💀 ${player.name}님이 파산했습니다!`, 'danger');
    this.state.pendingAction = null;

    const events = [{ type: 'sound', sound: 'island' }, { type: 'toast', text: `${player.name}님 파산!` }];
    if (!this.checkWinner()) {
      this.advanceTurn(false);
    } else {
      events.push({ type: 'sound', sound: 'win' });
    }
    return { ok: true, events };
  }
}

window.GameEngine = GameEngine;
