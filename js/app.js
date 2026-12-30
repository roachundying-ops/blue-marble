/* ============================================================
   브루마블 온라인 — 메인 UI & 실시간 동기화 컨트롤러
   ============================================================ */

(function () {
  'use strict';

  /* ---- DOM Helper ---- */
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /* ---- Local App State ---- */
  const engine = new GameEngine();
  let viewState = engine.createLobbyState();
  let myId = '';
  let isHost = false;
  let roomCode = '';
  let selectedTokenId = BM_TOKENS[0].id;
  let activeTab = 'chat';
  let unreadChat = 0;
  let diceAnimTimer = null;
  let pendingRenderTimer = null;
  let moveAnimTimer = null;
  let isDiceRolling = false;
  let isMoveAnimating = false;
  let displayPos = {}; // playerId -> visually rendered tile index
  const TURN_TIMEOUT_MS = 25000;
  let lastModalSignature = '';
  let selectedBuildLevel = 0;
  let pendingUpdateVersion = null;
  let notifiedUpdateVersion = null;
  let turnTimerInterval = null;
  let hostAutoTriggeredDeadline = null;
  let isMigratingHost = false;

  // Power gauge state
  let isCharging = false;
  let gaugeValue = 0;
  let gaugeDir = 1;
  let gaugeRaf = null;
  let gaugeLastTs = 0;

  // Dice pip positions on 3x3 grid (1..9)
  const DIE_PIPS = {
    1: [5],
    2: [1, 9],
    3: [1, 5, 9],
    4: [1, 3, 7, 9],
    5: [1, 3, 5, 7, 9],
    6: [1, 3, 4, 6, 7, 9],
  };

  /* ---- Network Setup ---- */
  const net = new NetworkManager({
    onStatus: (status) => {
      const pill = $('#connection-pill');
      if (pill) {
        pill.textContent = status === 'online' ? '연결됨' : '연결 끊김';
        pill.className = `conn-pill ${status}`;
      }
    },
    onError: (msg) => {
      showToast(msg);
      showLobbyStatus(msg, 'error');
    },
    onClientMessage: (peerId, msg, conn) => handleClientMessage(peerId, msg, conn),
    onClientDisconnect: (peerId) => handleClientDisconnect(peerId),
    onHostMessage: (msg) => handleHostMessage(msg),
    onHostDisconnect: () => {
      if (viewState.phase === 'playing' && roomCode) {
        triggerHostMigration();
        return;
      }
      showToast('방장과의 연결이 종료되었습니다.');
      leaveToLobby('방장이 방을 나갔거나 연결이 끊어졌습니다.');
    },
  });

  /* ---- Init ---- */
  function init() {
    renderTokenPicker();
    buildBoardDOM();
    renderDice(1, 1);
    bindEvents();
    startTurnTimerLoop();
    checkAppVersion();
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') checkAppVersion();
    });

    // 저장된 닉네임 복원
    const savedName = localStorage.getItem('bm_nickname');
    if (savedName) $('#player-name-input').value = savedName;

    // 초대 링크(?room=XXXXXX) 자동 입력
    const params = new URLSearchParams(window.location.search);
    const inviteRoom = params.get('room');
    if (inviteRoom) {
      $('#room-code-input').value = inviteRoom.toUpperCase().slice(0, 6);
      showLobbyStatus(`초대 코드 [${inviteRoom.toUpperCase().slice(0, 6)}]가 입력되었습니다. 닉네임 입력 후 [입장]을 누르세요.`, 'info');
    }
  }

  /* ---- Token Picker ---- */
  function renderTokenPicker() {
    const wrap = $('#token-picker');
    wrap.innerHTML = BM_TOKENS.map((t) => `
      <button type="button" class="token-option ${t.id === selectedTokenId ? 'selected' : ''}" data-token="${t.id}">
        <div class="token-emoji-dot" style="background:${t.color}">${t.emoji}</div>
        <span>${t.label}</span>
      </button>
    `).join('');

    wrap.querySelectorAll('.token-option').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedTokenId = btn.dataset.token;
        wrap.querySelectorAll('.token-option').forEach((b) => b.classList.remove('selected'));
        btn.classList.add('selected');
      });
    });
  }

  /* ---- Build 32-Tile Board DOM ---- */
  function buildBoardDOM() {
    const board = $('#board');
    // Remove any existing tiles but keep .board-center & #emoji-burst-layer
    board.querySelectorAll('.tile').forEach((el) => el.remove());

    BM_BOARD.forEach((tile) => {
      const pos = getTileGridPos(tile.id);
      const el = document.createElement('div');
      el.className = 'tile';
      el.dataset.tileId = tile.id;
      el.style.gridRow = pos.row;
      el.style.gridColumn = pos.col;

      if (['start', 'island', 'welfare', 'space'].includes(tile.type)) {
        el.classList.add('tile-corner', `tile-${tile.type}`);
        el.innerHTML = `
          <div class="tile-icon">${tile.icon}</div>
          <div class="tile-name">${tile.name}</div>
          <div class="tile-price">${tile.sub || ''}</div>
          <div class="tile-tokens" data-tokens-for="${tile.id}"></div>
        `;
      } else if (tile.type === 'key') {
        el.classList.add('tile-special-key');
        el.innerHTML = `
          <div class="tile-icon">🔑</div>
          <div class="tile-name">${tile.name}</div>
          <div class="tile-price">이벤트</div>
          <div class="tile-tokens" data-tokens-for="${tile.id}"></div>
        `;
      } else if (tile.type === 'fund') {
        el.classList.add('tile-special-fund');
        el.innerHTML = `
          <div class="tile-icon">🏦</div>
          <div class="tile-name">${tile.name}</div>
          <div class="tile-price">-15만</div>
          <div class="tile-tokens" data-tokens-for="${tile.id}"></div>
        `;
      } else if (tile.type === 'tourist') {
        el.classList.add('tile-tourist');
        el.innerHTML = `
          <div class="tile-color-bar" style="background:${BM_GROUP_COLORS.tourist}"></div>
          <div class="tile-icon">${tile.icon}</div>
          <div class="tile-name">${tile.name}</div>
          <div class="tile-price">${tile.price}만</div>
          <div class="tile-owner-badge" data-owner-for="${tile.id}"></div>
          <div class="tile-tokens" data-tokens-for="${tile.id}"></div>
        `;
      } else {
        el.innerHTML = `
          <div class="tile-color-bar" style="background:${BM_GROUP_COLORS[tile.group]}"></div>
          <div class="tile-name">${tile.name}</div>
          <div class="tile-buildings" data-buildings-for="${tile.id}"></div>
          <div class="tile-price">${tile.price}만</div>
          <div class="tile-owner-badge" data-owner-for="${tile.id}"></div>
          <div class="tile-tokens" data-tokens-for="${tile.id}"></div>
        `;
      }

      el.addEventListener('click', () => handleTileClick(tile.id));
      board.appendChild(el);
    });
  }

  /* ---- Events ---- */
  function bindEvents() {
    $('#btn-create-room').addEventListener('click', onCreateRoom);
    $('#btn-join-room').addEventListener('click', onJoinRoom);
    $('#room-code-input').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') onJoinRoom();
    });
    $('#player-name-input').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        if ($('#room-code-input').value.trim()) onJoinRoom();
        else onCreateRoom();
      }
    });

    $('#btn-copy-code').addEventListener('click', () => copyText(roomCode, '방 코드를 복사했습니다!'));
    $('#btn-copy-link').addEventListener('click', copyInviteLink);
    $('#btn-game-copy-link').addEventListener('click', copyInviteLink);
    $('#btn-leave-room').addEventListener('click', () => leaveToLobby());
    const leaveTopBtn = $('#btn-leave-room-top');
    if (leaveTopBtn) leaveTopBtn.addEventListener('click', () => leaveToLobby());
    $('#btn-exit-game').addEventListener('click', () => {
      if (confirm('현재 게임에서 나가시겠습니까?')) leaveToLobby();
    });
    $('#btn-start-game').addEventListener('click', () => sendAction({ type: 'START_GAME' }));
    $('#btn-ready-toggle').addEventListener('click', () => sendAction({ type: 'TOGGLE_READY' }));

    // Room settings: Mode / Stake / Team
    $$('#mode-selector .seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!isHost) return;
        sendAction({ type: 'SET_SETTINGS', mode: btn.dataset.mode });
      });
    });
    $$('#stake-selector .seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!isHost) return;
        sendAction({ type: 'SET_SETTINGS', stakeKey: btn.dataset.stake });
      });
    });
    $$('#team-selector .seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        sendAction({ type: 'CHANGE_TEAM', teamId: btn.dataset.team });
      });
    });

    // Dice Power Gauge Hold-to-Roll & Island Fine
    const rollBtn = $('#btn-roll-dice');
    rollBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      startGaugeCharge();
    });
    window.addEventListener('pointerup', () => {
      if (isCharging) releaseGaugeCharge();
    });
    window.addEventListener('pointercancel', () => {
      if (isCharging) cancelGaugeCharge();
    });
    window.addEventListener('keydown', (e) => {
      if (e.code === 'Space' && !e.repeat && canCurrentUserRoll()) {
        const tag = (document.activeElement && document.activeElement.tagName) || '';
        if (tag === 'INPUT' || tag === 'TEXTAREA') return;
        e.preventDefault();
        startGaugeCharge();
      }
    });
    window.addEventListener('keyup', (e) => {
      if (e.code === 'Space' && isCharging) {
        e.preventDefault();
        releaseGaugeCharge();
      }
    });
    $('#btn-pay-island').addEventListener('click', () => sendAction({ type: 'PAY_ISLAND_FINE' }));

    // Topbar toggles
    $('#btn-toggle-sound').addEventListener('click', () => {
      soundFX.enabled = !soundFX.enabled;
      $('#btn-toggle-sound').textContent = soundFX.enabled ? '🔊' : '🔇';
      showToast(soundFX.enabled ? '효과음 켜짐' : '효과음 꺼짐');
    });
    $('#btn-show-rules').addEventListener('click', showRulesModal);
    $('#btn-close-tile-info').addEventListener('click', () => $('#tile-info-backdrop').classList.add('hidden'));
    $('#tile-info-backdrop').addEventListener('click', (e) => {
      if (e.target.id === 'tile-info-backdrop') $('#tile-info-backdrop').classList.add('hidden');
    });

    // Chat / Log Toggle
    const toggleLogBtn = $('#btn-toggle-log');
    if (toggleLogBtn) {
      toggleLogBtn.addEventListener('click', () => {
        const nextTab = activeTab === 'chat' ? 'log' : 'chat';
        activeTab = nextTab;
        $('#panel-chat').classList.toggle('active', nextTab === 'chat');
        $('#panel-log').classList.toggle('active', nextTab === 'log');
        toggleLogBtn.textContent = nextTab === 'log' ? '💬 채팅 보기' : '게임 기록';
      });
    }

    // Chat (Lobby & Game)
    $('#btn-waiting-chat-send').addEventListener('click', () => sendChatFrom('#waiting-chat-input'));
    $('#waiting-chat-input').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') sendChatFrom('#waiting-chat-input');
    });
    $('#btn-chat-send').addEventListener('click', () => sendChatFrom('#chat-input'));
    $('#chat-input').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') sendChatFrom('#chat-input');
    });

    // Emoji Reactions
    $$('.emoji-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const emoji = btn.dataset.emoji;
        if (!emoji) return;
        sendAction({ type: 'EMOJI', emoji });
      });
    });
  }

  function switchTab(tabName) {
    activeTab = tabName;
    $$('.sidebar-tab').forEach((t) => t.classList.toggle('active', t.dataset.tab === tabName));
    $$('.sidebar-panel').forEach((p) => p.classList.toggle('active', p.id === `panel-${tabName}`));
    if (tabName === 'chat') {
      unreadChat = 0;
      $('#chat-unread-badge').classList.add('hidden');
    }
  }

  function getProfile() {
    const name = ($('#player-name-input').value || '').trim() || `플레이어${Math.floor(Math.random() * 90 + 10)}`;
    localStorage.setItem('bm_nickname', name);
    return { name: name.slice(0, 10), tokenId: selectedTokenId };
  }

  function showLobbyStatus(text, kind = 'info') {
    const el = $('#lobby-status');
    el.textContent = text;
    el.className = `status-banner ${kind}`;
    el.classList.remove('hidden');
  }

  /* ---- Room Create / Join ---- */
  async function onCreateRoom() {
    const profile = getProfile();
    showLobbyStatus('방을 생성하는 중...', 'info');
    setLobbyButtonsDisabled(true);
    try {
      const res = await net.createRoom(profile);
      isHost = true;
      myId = res.myId;
      roomCode = res.roomCode;
      engine.state = engine.createLobbyState();
      engine.addPlayer({ id: myId, name: profile.name, tokenId: profile.tokenId, isHost: true });
      viewState = clone(engine.state);
      enterWaitingRoom();
      addSystemChat(`방 [${roomCode}]이 생성되었습니다. 친구에게 코드나 초대 링크를 공유하세요!`);
    } catch (err) {
      showLobbyStatus(err.message, 'error');
    } finally {
      setLobbyButtonsDisabled(false);
    }
  }

  async function onJoinRoom() {
    const code = $('#room-code-input').value.trim().toUpperCase();
    if (!code) {
      showLobbyStatus('입장할 방 코드를 입력하세요.', 'error');
      return;
    }
    const profile = getProfile();
    showLobbyStatus(`방 [${code}]에 연결하는 중...`, 'info');
    setLobbyButtonsDisabled(true);
    try {
      const res = await net.joinRoom(code, profile);
      isHost = false;
      myId = res.myId;
      roomCode = res.roomCode;
      enterWaitingRoom();
    } catch (err) {
      showLobbyStatus(err.message, 'error');
    } finally {
      setLobbyButtonsDisabled(false);
    }
  }

  function setLobbyButtonsDisabled(disabled) {
    $('#btn-create-room').disabled = disabled;
    $('#btn-join-room').disabled = disabled;
  }

  function enterWaitingRoom() {
    $('#lobby-status').classList.add('hidden');
    $('#lobby-entry').classList.add('hidden');
    $('#lobby-waiting').classList.remove('hidden');
    $('#display-room-code').textContent = roomCode;
    $('#game-room-code').textContent = roomCode;
    $('#waiting-chat-messages').innerHTML = '';
    $('#chat-messages').innerHTML = '';
    renderWaitingRoom();
  }

  function leaveToLobby(message) {
    if (diceAnimTimer) { clearTimeout(diceAnimTimer); diceAnimTimer = null; }
    if (pendingRenderTimer) { clearTimeout(pendingRenderTimer); pendingRenderTimer = null; }
    if (moveAnimTimer) { clearTimeout(moveAnimTimer); moveAnimTimer = null; }
    cancelGaugeCharge();
    isDiceRolling = false;
    isMoveAnimating = false;
    displayPos = {};
    const leaveSignal = (isHost && viewState.phase === 'playing') ? 'HOST_MIGRATE' : 'HOST_LEFT';
    isMigratingHost = false;
    net.disconnect(leaveSignal);
    isHost = false;
    roomCode = '';
    myId = '';
    lastModalSignature = '';
    engine.state = engine.createLobbyState();
    viewState = clone(engine.state);
    $('#game-view').classList.add('hidden');
    $('#lobby-view').classList.remove('hidden');
    $('#lobby-waiting').classList.add('hidden');
    $('#lobby-entry').classList.remove('hidden');
    $('#modal-backdrop').classList.add('hidden');
    if (message) showLobbyStatus(message, 'error');
    else $('#lobby-status').classList.add('hidden');

    // 게임/대기실 중 미뤄둔 업데이트가 있으면 로비로 나온 시점에 안전하게 적용
    if (pendingUpdateVersion) {
      const targetVer = pendingUpdateVersion;
      pendingUpdateVersion = null;
      applyReloadToVersion(targetVer);
    }
  }

  /* ---- Host Message Router ---- */
  function handleClientMessage(peerId, msg, conn) {
    if (!isHost) return;

    if (msg.type === 'JOIN') {
      const res = engine.addPlayer({
        id: peerId,
        name: msg.profile && msg.profile.name,
        tokenId: msg.profile && msg.profile.tokenId,
        isHost: false,
      });
      if (!res.ok) {
        net.sendToClient(conn, { type: 'JOIN_REJECTED', error: res.error });
        setTimeout(() => { try { conn.close(); } catch (_) {} }, 200);
        return;
      }
      const joined = engine.getPlayer(peerId);
      const joinText = res.midGame
        ? `${joined.name}님이 게임 중간에 참여했습니다!`
        : `${joined.name}님이 입장했습니다!`;
      const events = [{ type: 'toast', text: joinText }];
      broadcastState(events);
      broadcastChat({ system: true, text: joinText });
      if (res.reassigned && res.assignedToken) {
        net.sendToClient(conn, {
          type: 'TOAST',
          text: `선택하신 말이 이미 사용 중이어서 ${res.assignedToken.emoji} ${res.assignedToken.label}(으)로 배정되었습니다.`,
        });
      }
      return;
    }

    if (msg.type === 'REJOIN' && msg.prevId) {
      const existing = engine.getPlayer(msg.prevId);
      if (existing) {
        remapPlayerId(engine.state, msg.prevId, peerId);
        broadcastState([{ type: 'toast', text: `${existing.name}님이 재연결되었습니다.` }]);
        return;
      }
      return;
    }

    if (msg.type === 'CHAT') {
      const sender = engine.getPlayer(peerId);
      if (!sender || !msg.text) return;
      broadcastChat({
        senderId: peerId,
        name: sender.name,
        color: sender.color,
        text: String(msg.text).slice(0, 100),
      });
      return;
    }

    if (msg.type === 'EMOJI') {
      const sender = engine.getPlayer(peerId);
      if (!sender || !msg.emoji) return;
      broadcastEmoji(sender, msg.emoji);
      return;
    }

    processGameAction(peerId, msg);
  }

  function handleClientDisconnect(peerId) {
    if (!isHost) return;
    const p = engine.getPlayer(peerId);
    const name = p ? p.name : '플레이어';
    engine.removePlayer(peerId);
    broadcastState([{ type: 'toast', text: `${name}님의 연결이 끊어졌습니다.` }]);
    broadcastChat({ system: true, text: `${name}님이 퇴장했습니다.` });
  }

  /* ---- Client Message Router ---- */
  function handleHostMessage(msg) {
    if (msg.type === 'JOIN_REJECTED') {
      leaveToLobby(msg.error || '입장이 거절되었습니다.');
      return;
    }
    if (msg.type === 'HOST_LEFT') {
      leaveToLobby('방장이 방을 종료했습니다.');
      return;
    }
    if (msg.type === 'HOST_MIGRATE') {
      if (viewState.phase === 'playing' && roomCode) {
        triggerHostMigration();
      } else {
        leaveToLobby('방장이 방을 종료했습니다.');
      }
      return;
    }
    if (msg.type === 'STATE') {
      viewState = msg.state;
      applyStateUpdate(msg.events || []);
      return;
    }
    if (msg.type === 'REJOIN' && msg.prevId) {
      const existing = engine.getPlayer(msg.prevId);
      if (existing) {
        remapPlayerId(engine.state, msg.prevId, peerId);
        broadcastState([{ type: 'toast', text: `${existing.name}님이 재연결되었습니다.` }]);
        return;
      }
      return;
    }

    if (msg.type === 'CHAT') {
      appendChatMessage(msg.data);
      return;
    }
    if (msg.type === 'EMOJI') {
      showFloatingEmoji(msg.data);
      soundFX.play('emoji');
      return;
    }
    if (msg.type === 'TOAST' && msg.text) {
      showToast(msg.text);
      return;
    }
  }

  /* ---- Action Dispatch ---- */
  function sendAction(action) {
    if (action.type === 'CHAT') {
      if (isHost) {
        const me = engine.getPlayer(myId);
        if (!me) return;
        broadcastChat({ senderId: myId, name: me.name, color: me.color, text: String(action.text).slice(0, 100) });
      } else {
        net.sendToHost(action);
      }
      return;
    }
    if (action.type === 'EMOJI') {
      if (isHost) {
        const me = engine.getPlayer(myId);
        if (!me) return;
        broadcastEmoji(me, action.emoji);
      } else {
        net.sendToHost(action);
      }
      return;
    }

    if (isHost) {
      processGameAction(myId, action);
    } else {
      net.sendToHost(action);
    }
  }

  function processGameAction(playerId, action) {
    let result = { ok: false };
    switch (action.type) {
      case 'START_GAME':
        if (playerId !== myId) return;
        result = engine.startGame();
        break;
      case 'TOGGLE_READY':
        result = engine.toggleReady(playerId);
        break;
      case 'SET_SETTINGS':
        result = engine.setSettings(playerId, { mode: action.mode, stakeKey: action.stakeKey });
        break;
      case 'CHANGE_TEAM':
        result = engine.changeTeam(playerId, action.teamId);
        break;
      case 'CHANGE_TOKEN':
        result = engine.changeToken(playerId, action.tokenId);
        if (!result.ok && result.error && playerId !== myId) {
          const clientConn = net.clients.get(playerId);
          net.sendToClient(clientConn, { type: 'TOAST', text: result.error });
        }
        break;
      case 'RESTART':
        if (playerId !== myId) return;
        result = engine.startGame();
        break;
      case 'ROLL':
        result = engine.rollDice(playerId, action.power);
        break;
      case 'BUY':
        result = engine.buyTile(playerId, action.level);
        break;
      case 'UPGRADE':
        result = engine.upgradeTile(playerId, action.level);
        break;
      case 'TAKEOVER':
        result = engine.takeoverTile(playerId);
        break;
      case 'SKIP':
        result = engine.skipAction(playerId);
        break;
      case 'PAY_ISLAND_FINE':
        result = engine.payIslandFine(playerId);
        break;
      case 'SPACE_TRAVEL':
        result = engine.chooseSpaceTravel(playerId, action.tileId);
        break;
      case 'GOLDEN_KEY_ACK':
        result = engine.ackGoldenKey(playerId);
        break;
      case 'SELL_PROPERTY':
        result = engine.sellProperty(playerId, action.tileId);
        break;
      case 'SETTLE_DEBT':
        result = engine.settleDebt(playerId);
        break;
      case 'DECLARE_BANKRUPTCY':
        result = engine.declareBankruptcy(playerId);
        break;
      default:
        return;
    }

    if (result.ok) {
      broadcastState(result.events || []);
    } else if (result.error && playerId === myId) {
      showToast(result.error);
    }
  }

  function broadcastState(events = []) {
    // 턴 진행 중이면 매 액션마다 제한시간(25초) 새로 설정
    if (engine.state.phase === 'playing') {
      const hasRollOrMove = events.some((e) => e.type === 'dice_roll' || e.type === 'move');
      engine.state.turnDeadline = Date.now() + TURN_TIMEOUT_MS + (hasRollOrMove ? 3200 : 0);
    } else {
      engine.state.turnDeadline = null;
    }
    hostAutoTriggeredDeadline = null;
    viewState = clone(engine.state);
    net.broadcast({ type: 'STATE', state: viewState, events });
    applyStateUpdate(events);
  }

  function broadcastChat(data) {
    net.broadcast({ type: 'CHAT', data });
    appendChatMessage(data);
  }

  function broadcastEmoji(sender, emoji) {
    const data = { senderName: sender.name, color: sender.color, emoji };
    net.broadcast({ type: 'EMOJI', data });
    showFloatingEmoji(data);
    soundFX.play('emoji');
  }

  /* ---- Apply State & Events ---- */
  function applyStateUpdate(events) {
    let diceInfo = null;
    let moveInfo = null;
    const builtEvents = [];
    const otherEvents = [];

    events.forEach((ev) => {
      if (ev.type === 'dice_roll') diceInfo = ev;
      else if (ev.type === 'move') moveInfo = ev;
      else if (ev.type === 'built') builtEvents.push(ev);
      else otherEvents.push(ev);
    });

    if (viewState.phase === 'lobby') {
      if (pendingRenderTimer) { clearTimeout(pendingRenderTimer); pendingRenderTimer = null; }
      if (moveAnimTimer) { clearTimeout(moveAnimTimer); moveAnimTimer = null; }
      cancelGaugeCharge();
      isDiceRolling = false;
      isMoveAnimating = false;
      displayPos = {};
      otherEvents.forEach((ev) => {
        if (ev.type === 'toast') showToast(ev.text);
        if (ev.type === 'sound') soundFX.play(ev.sound);
      });
      $('#game-view').classList.add('hidden');
      $('#lobby-view').classList.remove('hidden');
      renderWaitingRoom();
      return;
    }

    // Playing or Ended
    $('#lobby-view').classList.add('hidden');
    $('#game-view').classList.remove('hidden');

    // Sync displayPos for brand-new players (initial start / mid-game join)
    viewState.players.forEach((p) => {
      if (typeof displayPos[p.id] !== 'number') {
        displayPos[p.id] = moveInfo && moveInfo.playerId === p.id ? moveInfo.from : p.pos;
      }
    });

    // If a dice roll happened, animate gauge flash -> dice tumble -> step-by-step hop -> THEN renderGame/modals!
    if (diceInfo) {
      if (pendingRenderTimer) clearTimeout(pendingRenderTimer);
      if (moveAnimTimer) clearTimeout(moveAnimTimer);
      cancelGaugeCharge();
      $('#btn-roll-dice').classList.add('hidden');
      $('#btn-pay-island').classList.add('hidden');
      $('#modal-backdrop').classList.add('hidden');
      $('#dice-gauge-wrap').classList.remove('hidden');
      updateGaugeDOM(diceInfo.power || 50);
      $('#center-status-text').textContent = `파워 ${diceInfo.power || 50}%로 주사위 굴리는 중...`;

      animateDiceRoll(diceInfo.d1, diceInfo.d2, diceInfo.isDouble, diceInfo.power || 50, () => {
        if (moveInfo) {
          animateTokenMove(moveInfo, () => {
            finishDeferredEvents(otherEvents, builtEvents);
          });
        } else {
          finishDeferredEvents(otherEvents, builtEvents);
        }
      });
      return;
    }

    // Non-dice move (우주여행, 황금열쇠 이동, 무인도 강제이동 등)
    if (moveInfo) {
      if (pendingRenderTimer) clearTimeout(pendingRenderTimer);
      if (moveAnimTimer) clearTimeout(moveAnimTimer);
      $('#modal-backdrop').classList.add('hidden');
      animateTokenMove(moveInfo, () => {
        finishDeferredEvents(otherEvents, builtEvents);
      });
      return;
    }

    finishDeferredEvents(otherEvents, builtEvents);
  }

  function finishDeferredEvents(otherEvents, builtEvents) {
    // 모든 displayPos를 최종 실제 위치로 맞춤
    viewState.players.forEach((p) => { displayPos[p.id] = p.pos; });
      otherEvents.forEach((ev) => {
      if (ev.type === 'sound') {
        soundFX.play(ev.sound);
        if (ev.sound === 'pay') triggerBoardEffect('board-shake');
        if (ev.sound === 'island') showCenterBanner('🌴 무인도 행!', 'danger');
      } else if (ev.type === 'toast') {
        showToast(ev.text);
      }
    });
    renderGame();
    builtEvents.forEach((ev) => playBuiltAnimation(ev.tileId, ev.level, ev.label));
  }

  function animateTokenMove(moveInfo, onDone) {
    const { playerId, from, to, steps, teleport } = moveInfo;
    isMoveAnimating = true;

    if (teleport || !steps || steps <= 0) {
      displayPos[playerId] = to;
      soundFX.play('step');
      renderBoardState(false, playerId);
      isMoveAnimating = false;
      moveAnimTimer = setTimeout(() => {
        moveAnimTimer = null;
        if (typeof onDone === 'function') onDone();
      }, 380);
      return;
    }

    // 칸마다 한 칸씩 통통 이동!
    let cur = from;
    let remaining = steps;
    displayPos[playerId] = cur;
    $('#center-status-text').textContent = '이동 중...';

    const hop = () => {
      if (remaining <= 0) {
        isMoveAnimating = false;
        // 최종 도착한 칸에서 잠깐 멈춘 뒤 구매/이벤트 결정창 표시!
        moveAnimTimer = setTimeout(() => {
          moveAnimTimer = null;
          if (typeof onDone === 'function') onDone();
        }, 360);
        return;
      }
      cur = (cur + 1) % BM_CONSTANTS.BOARD_SIZE;
      remaining -= 1;
      displayPos[playerId] = cur;
      soundFX.play('step');
      renderBoardState(false, playerId);
      if (cur === 0 && remaining > 0) {
        showToast('출발지 통과! +월급 20만원');
      }
      moveAnimTimer = setTimeout(hop, 210);
    };

    moveAnimTimer = setTimeout(hop, 160);
  }

  function playBuiltAnimation(tileId, level, label) {
    const tileEl = $(`.tile[data-tile-id="${tileId}"]`);
    if (!tileEl) return;
    tileEl.classList.remove('just-built');
    void tileEl.offsetWidth;
    tileEl.classList.add('just-built');

    const bEl = tileEl.querySelector(`[data-buildings-for="${tileId}"]`);
    if (bEl) {
      bEl.classList.remove('building-pop');
      void bEl.offsetWidth;
      bEl.classList.add('building-pop');
    }

    const tile = BM_BOARD[tileId];
    const callout = document.createElement('div');
    callout.className = 'tile-build-callout';
    callout.textContent = `${getBuildingIcons(level, tile)} ${label || '건설 완료!'}`;
    tileEl.appendChild(callout);

    // 충격파 링 효과
    const wave = document.createElement('div');
    wave.className = 'tile-shockwave';
    tileEl.appendChild(wave);
    setTimeout(() => wave.remove(), 700);

    // 랜드마크 완공 시 컨페티 + 보드 황금 플래시 + 중앙 배너!
    if (level >= 4) {
      triggerBoardEffect('landmark-flash');
      spawnConfetti(34);
      showCenterBanner(`🏛️ ${tile.landmark ? tile.landmark.name : '랜드마크'} 완공!`);
    } else if (level >= 3) {
      triggerBoardEffect('board-shake');
      spawnConfetti(14);
      showCenterBanner(`🏨 ${tile.name} 호텔!`);
    } else if (level >= 1) {
      triggerBoardEffect('board-shake');
    }

    setTimeout(() => {
      tileEl.classList.remove('just-built');
      callout.remove();
    }, 1550);
  }

  function triggerBoardEffect(cls) {
    const board = $('#board');
    if (!board) return;
    board.classList.remove(cls);
    void board.offsetWidth;
    board.classList.add(cls);
    setTimeout(() => board.classList.remove(cls), 900);
  }

  function showCenterBanner(text, kind = '') {
    const layer = $('#emoji-burst-layer');
    if (!layer) return;
    const banner = document.createElement('div');
    banner.className = `center-fx-banner ${kind}`;
    banner.textContent = text;
    layer.appendChild(banner);
    setTimeout(() => banner.remove(), 1400);
  }

  function spawnConfetti(count = 26) {
    const layer = $('#emoji-burst-layer');
    if (!layer) return;
    const colors = ['#ffe169', '#ff6b6b', '#4ecdc4', '#ffffff', '#f59e0b', '#38bdf8'];
    for (let i = 0; i < count; i++) {
      const p = document.createElement('div');
      p.className = 'confetti-piece';
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const dist = 70 + Math.random() * 170;
      p.style.setProperty('--tx', `${Math.round(Math.cos(angle) * dist)}px`);
      p.style.setProperty('--ty', `${Math.round(Math.sin(angle) * dist - 40)}px`);
      p.style.setProperty('--rot', `${Math.round((Math.random() - 0.5) * 720)}deg`);
      p.style.background = colors[i % colors.length];
      layer.appendChild(p);
      setTimeout(() => p.remove(), 1200);
    }
  }

  /* ---- Render Waiting Room ---- */
  function renderWaitingRoom() {
    const players = viewState.players || [];
    const settings = viewState.settings || { mode: 'ffa', stakeKey: 's300' };
    const isTeam = settings.mode === 'team';
    $('#waiting-count').textContent = players.length;

    // Settings UI sync
    $$('#mode-selector .seg-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.mode === settings.mode);
      btn.disabled = !isHost;
    });
    $$('#stake-selector .seg-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.stake === settings.stakeKey);
      btn.disabled = !isHost;
    });
    const teamRow = $('#team-switch-row');
    teamRow.classList.toggle('hidden', !isTeam);
    const meObj = players.find((p) => p.id === myId);
    $$('#team-selector .seg-btn').forEach((btn) => {
      btn.classList.toggle('active', Boolean(meObj && meObj.team === btn.dataset.team));
    });

    const list = $('#waiting-player-list');
    let html = '';
    for (let i = 0; i < BM_CONSTANTS.MAX_PLAYERS; i++) {
      const p = players[i];
      if (p) {
        const isMe = p.id === myId;
        const isReady = p.isHost || p.ready;
        const statusLabel = p.isHost ? '방장' : (p.ready ? '준비 완료' : '대기 중');
        const statusClass = p.isHost ? 'host' : (p.ready ? 'ready' : 'waiting');
        const teamBadge = isTeam && BM_TEAMS[p.team]
          ? `<span class="team-chip team-${p.team}">${BM_TEAMS[p.team].short}</span>`
          : '';
        html += `
          <div class="waiting-player-card ${isMe ? 'is-me' : ''} ${p.ready && !p.isHost ? 'is-ready' : ''}">
            <div class="player-avatar" style="background:${p.color}">${p.emoji}</div>
            <div class="waiting-player-info">
              <div class="waiting-player-name">
                ${escapeHtml(p.name)}
                ${teamBadge}
                ${p.isHost ? '<span class="badge-host">방장</span>' : ''}
                ${isMe ? '<span class="badge-me">나</span>' : ''}
              </div>
              <div class="ready-status ${statusClass}">${isReady && !p.isHost ? '✅ ' : ''}${statusLabel}</div>
            </div>
            <span class="ready-badge ${statusClass}">${statusLabel}</span>
          </div>
        `;
      } else {
        html += `<div class="waiting-player-card empty">빈 자리 (대기 중)</div>`;
      }
    }
    list.innerHTML = html;
    renderWaitingTokenPicker(players);

    const startBtn = $('#btn-start-game');
    const readyBtn = $('#btn-ready-toggle');
    const hint = $('#waiting-host-hint');
    const guests = players.filter((p) => !p.isHost);
    const allGuestsReady = guests.length > 0 && guests.every((p) => p.ready);
    const teamBalanced = !isTeam || new Set(players.map((p) => p.team)).size >= 2;

    if (isHost) {
      readyBtn.classList.add('hidden');
      startBtn.classList.remove('hidden');
      const canStart = players.length >= BM_CONSTANTS.MIN_PLAYERS && allGuestsReady && teamBalanced;
      startBtn.disabled = !canStart;
      if (players.length < BM_CONSTANTS.MIN_PLAYERS) {
        hint.textContent = '최소 2명이 모이면 시작할 수 있습니다.';
      } else if (!teamBalanced) {
        hint.textContent = '레드 팀과 블루 팀에 각각 1명 이상 있어야 합니다.';
      } else if (!allGuestsReady) {
        hint.textContent = '모든 참가자가 [준비]를 누르면 시작할 수 있습니다.';
      } else {
        hint.textContent = `${getStakeConfig(settings.stakeKey).label} · ${isTeam ? '팀전' : '개인전'} 준비 완료!`;
      }
    } else {
      startBtn.classList.add('hidden');
      const me = players.find((p) => p.id === myId);
      if (me) {
        readyBtn.classList.remove('hidden');
        if (me.ready) {
          readyBtn.textContent = '준비 취소';
          readyBtn.className = 'btn btn-outline-dark btn-lg';
          hint.textContent = '준비 완료! 방장이 시작하길 기다리는 중...';
        } else {
          readyBtn.textContent = '준비';
          readyBtn.className = 'btn btn-emerald btn-lg';
          hint.textContent = `${getStakeConfig(settings.stakeKey).label} · ${isTeam ? '팀전' : '개인전'} 대기 중`;
        }
      } else {
        readyBtn.classList.add('hidden');
      }
    }
  }

  function renderWaitingTokenPicker(players) {
    const wrap = $('#waiting-token-picker');
    if (!wrap) return;
    const me = players.find((p) => p.id === myId);
    const myTokenId = me ? me.tokenId : selectedTokenId;

    wrap.innerHTML = BM_TOKENS.map((t) => {
      const owner = players.find((p) => p.tokenId === t.id);
      const isMine = myTokenId === t.id;
      const isTaken = Boolean(owner && owner.id !== myId);
      return `
        <button type="button" class="token-option ${isMine ? 'selected' : ''} ${isTaken ? 'taken' : ''}" data-wtok="${t.id}" ${isTaken ? 'disabled' : ''}>
          <div class="token-emoji-dot" style="background:${t.color}">${t.emoji}</div>
          <span>${t.label}</span>
          ${isTaken ? `<div class="token-taken-tag">${escapeHtml(owner.name)}</div>` : (isMine ? '<div class="token-taken-tag" style="color:#146c43">선택됨</div>' : '')}
        </button>
      `;
    }).join('');

    wrap.querySelectorAll('.token-option:not(.taken)').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextId = btn.dataset.wtok;
        if (nextId === myTokenId) return;
        selectedTokenId = nextId;
        sendAction({ type: 'CHANGE_TOKEN', tokenId: nextId });
      });
    });
  }

  /* ---- Render Game Screen ---- */
  function renderGame() {
    $('#welfare-fund-amount').textContent = formatMoney(viewState.welfareFund || 0);

    const current = viewState.players[viewState.turnIndex];
    const isMyTurn = current && current.id === myId && viewState.phase === 'playing';
    const act = viewState.pendingAction;

    // Topbar Turn Indicator
    const ind = $('#turn-indicator');
    if (viewState.phase === 'ended') {
      ind.textContent = '🏆 게임 종료';
      ind.classList.remove('my-turn');
    } else if (isMyTurn) {
      ind.textContent = `🎲 내 턴입니다! (${current.name})`;
      ind.classList.add('my-turn');
    } else if (current) {
      ind.textContent = `${current.emoji} ${current.name}님의 턴`;
      ind.classList.remove('my-turn');
    }

    // Center Buttons & Power Gauge
    const rollBtn = $('#btn-roll-dice');
    const gaugeWrap = $('#dice-gauge-wrap');
    const payIslandBtn = $('#btn-pay-island');
    const statusText = $('#center-status-text');

    const canRoll = isMyTurn && !act && !current.spaceReady && !isDiceRolling && !isMoveAnimating;
    const canPayIsland = canRoll && current.islandTurns > 0 && current.money >= BM_CONSTANTS.ISLAND_FINE;

    rollBtn.classList.toggle('hidden', !canRoll);
    gaugeWrap.classList.toggle('hidden', !canRoll);
    payIslandBtn.classList.toggle('hidden', !canPayIsland);
    if (canRoll && !isCharging) {
      updateGaugeDOM(0);
    }

    if (viewState.phase === 'ended') {
      statusText.textContent = '게임이 종료되었습니다!';
    } else if (act && act.type === 'space_travel') {
      statusText.textContent = act.playerId === myId
        ? '🚀 이동할 칸을 보드판에서 직접 클릭하세요!'
        : `🚀 ${current.name}님이 우주여행 목적지를 고르는 중...`;
    } else if (act && act.playerId !== myId) {
      statusText.textContent = `${current.name}님이 선택하는 중...`;
    } else if (isMyTurn && current.islandTurns > 0) {
      statusText.textContent = `🌴 무인도 ${current.islandTurns}턴 남음 (더블 시 탈출!)`;
    } else if (isMyTurn && !act) {
      statusText.textContent = '주사위를 굴려 세계여행을 떠나세요!';
    } else if (current) {
      statusText.textContent = `${current.name}님의 주사위를 기다리는 중...`;
    }

    renderBoardState(isMyTurn && act && act.type === 'space_travel');
    renderPlayerCards(current ? current.id : null);
    renderLogs();
    renderPendingModal();
  }

  function renderBoardState(highlightSpaceTargets, hoppedPlayerId = null) {
    const stakeKey = (viewState.settings && viewState.settings.stakeKey) || 's300';
    const stake = getStakeConfig(stakeKey);
    const isTeam = Boolean(viewState.settings && viewState.settings.mode === 'team');

    BM_BOARD.forEach((tile) => {
      const tileEl = $(`.tile[data-tile-id="${tile.id}"]`);
      if (!tileEl) return;

      tileEl.classList.toggle('highlight-target', Boolean(highlightSpaceTargets && tile.id !== 24));

      const prop = viewState.properties[tile.id];
      const isLandmark = Boolean(prop && prop.level >= 4);
      tileEl.classList.toggle('is-landmark', isLandmark);

      // Update dynamic price labels based on selected stake
      const priceEl = tileEl.querySelector('.tile-price');
      if (priceEl) {
        if (tile.type === 'city' || tile.type === 'tourist') {
          const eco = getTileEconomy(tile, stakeKey);
          priceEl.textContent = `${eco.price}만`;
        } else if (tile.type === 'start') {
          priceEl.textContent = `+${stake.salary}만`;
        } else if (tile.type === 'fund') {
          priceEl.textContent = `-${stake.welfareDonation}만`;
        }
      }

      const ownerBadge = tileEl.querySelector(`[data-owner-for="${tile.id}"]`);
      const buildingsEl = tileEl.querySelector(`[data-buildings-for="${tile.id}"]`);

      const ownerColor = prop
        ? (() => {
            const owner = viewState.players.find((p) => p.id === prop.ownerId);
            return owner ? (isTeam && BM_TEAMS[owner.team] ? BM_TEAMS[owner.team].color : owner.color) : '';
          })()
        : '';

      tileEl.classList.toggle('has-owner', Boolean(ownerColor));
      tileEl.style.setProperty('--owner-color', ownerColor || 'transparent');

      if (ownerBadge) {
        ownerBadge.style.background = ownerColor || 'transparent';
      }
      if (buildingsEl) {
        const iconText = prop ? getBuildingIcons(prop.level, tile) : '';
        buildingsEl.textContent = iconText;
        buildingsEl.classList.toggle('has-building', Boolean(iconText));
        buildingsEl.title = prop ? getBuildingLabel(prop.level, tile) : '';
      }

      const tokenWrap = tileEl.querySelector(`[data-tokens-for="${tile.id}"]`);
      if (tokenWrap) tokenWrap.innerHTML = '';
    });

    // Update island bail button text with stake-scaled amount
    const payIslandBtn = $('#btn-pay-island');
    if (payIslandBtn) {
      payIslandBtn.textContent = `보석금 ${formatMoney(stake.islandFine)} 내고 탈출`;
    }

    // Place player tokens using visual displayPos
    const current = viewState.players[viewState.turnIndex];
    viewState.players.forEach((p) => {
      if (p.bankrupt) return;
      const visualPos = typeof displayPos[p.id] === 'number' ? displayPos[p.id] : p.pos;
      const wrap = $(`[data-tokens-for="${visualPos}"]`);
      if (!wrap) return;
      const dot = document.createElement('div');
      const isHop = hoppedPlayerId === p.id;
      const isMe = p.id === myId;
      const isActive = current && current.id === p.id;
      dot.className = `board-token ${isMe ? 'is-me' : ''} ${isHop ? 'just-moved' : (isActive ? 'active-turn' : '')}`;
      dot.style.background = p.color;
      if (isTeam && BM_TEAMS[p.team]) {
        dot.style.borderColor = BM_TEAMS[p.team].color;
      }
      dot.textContent = p.emoji;
      dot.title = p.name;
      wrap.appendChild(dot);
    });
  }

  function renderPlayerCards(activePlayerId) {
    const isTeam = Boolean(viewState.settings && viewState.settings.mode === 'team');
    const list = $('#player-list');
    list.innerHTML = viewState.players.map((p) => {
      const ownedCount = Object.values(viewState.properties).filter((pr) => pr.ownerId === p.id).length;
      const isMe = p.id === myId;
      const isTurn = p.id === activePlayerId && viewState.phase === 'playing';
      const teamChip = isTeam && BM_TEAMS[p.team]
        ? `<span class="team-chip team-${p.team}">${BM_TEAMS[p.team].short}</span>`
        : '';
      return `
        <div class="player-card ${isTurn ? 'active-turn' : ''} ${p.bankrupt ? 'bankrupt' : ''}">
          <div class="player-card-top">
            <div class="player-avatar" style="background:${p.color}">${p.emoji}</div>
            <div class="player-card-info">
              <div class="player-card-name">
                ${escapeHtml(p.name)}
                ${teamChip}
                ${isMe ? '<span class="badge-me">나</span>' : ''}
                ${p.isHost ? '<span class="badge-host">방장</span>' : ''}
              </div>
              <div class="player-card-money">${p.bankrupt ? '파산' : formatMoney(p.money)}</div>
            </div>
          </div>
          <div class="player-card-meta">
            <span class="meta-chip">부동산 ${ownedCount}</span>
            <span class="meta-chip">완주 ${p.laps || 0}바퀴</span>
            <span class="meta-chip">위치: ${BM_BOARD[p.pos].name}</span>
            ${p.islandTurns > 0 ? `<span class="meta-chip island">무인도 ${p.islandTurns}턴</span>` : ''}
            ${p.escapeCards > 0 ? `<span class="meta-chip card">탈출권 ${p.escapeCards}</span>` : ''}
            ${p.bankrupt ? `<span class="meta-chip bankrupt">탈락</span>` : ''}
          </div>
        </div>
      `;
    }).join('');
  }

  function renderLogs() {
    const logEl = $('#game-log');
    logEl.innerHTML = (viewState.logs || []).map((l) => `
      <div class="log-entry ${l.kind || ''}">${escapeHtml(l.text)}</div>
    `).join('');
  }

  /* ---- Power Gauge Control ---- */
  function canCurrentUserRoll() {
    if (viewState.phase !== 'playing' || isDiceRolling || isMoveAnimating) return false;
    const current = viewState.players[viewState.turnIndex];
    return Boolean(current && current.id === myId && !viewState.pendingAction && !current.spaceReady);
  }

  function updateGaugeDOM(pct) {
    const rounded = Math.round(pct);
    const fill = $('#dice-gauge-fill');
    const txt = $('#dice-gauge-pct');
    if (fill) fill.style.width = `${rounded}%`;
    if (txt) {
      const zone = rounded <= 35 ? '약함' : rounded <= 70 ? '보통' : '강함';
      txt.textContent = rounded > 0 ? `${rounded}% · ${zone}` : '0%';
    }
  }

  function startGaugeCharge() {
    if (!canCurrentUserRoll() || isCharging) return;
    soundFX.ensureContext();
    isCharging = true;
    gaugeValue = 8;
    gaugeDir = 1;
    gaugeLastTs = performance.now();
    $('#btn-roll-dice').classList.add('charging');
    $('#dice-gauge-wrap').classList.remove('hidden');

    const step = (now) => {
      if (!isCharging) return;
      const dt = Math.min(0.05, (now - gaugeLastTs) / 1000);
      gaugeLastTs = now;
      // 1초에 약 135% 왕복하는 경쾌한 속도
      gaugeValue += gaugeDir * dt * 135;
      if (gaugeValue >= 100) {
        gaugeValue = 100;
        gaugeDir = -1;
      } else if (gaugeValue <= 5) {
        gaugeValue = 5;
        gaugeDir = 1;
      }
      updateGaugeDOM(gaugeValue);
      gaugeRaf = requestAnimationFrame(step);
    };
    gaugeRaf = requestAnimationFrame(step);
  }

  function releaseGaugeCharge() {
    if (!isCharging) return;
    const power = Math.max(5, Math.min(100, Math.round(gaugeValue)));
    cancelGaugeCharge();
    sendAction({ type: 'ROLL', power });
  }

  function cancelGaugeCharge() {
    isCharging = false;
    if (gaugeRaf) {
      cancelAnimationFrame(gaugeRaf);
      gaugeRaf = null;
    }
    const btn = $('#btn-roll-dice');
    if (btn) btn.classList.remove('charging');
  }

  /* ---- Dice Rendering & Animation ---- */
  function renderDice(d1, d2) {
    drawSingleDie($('#die-1'), d1);
    drawSingleDie($('#die-2'), d2);
  }

  function drawSingleDie(el, val) {
    if (!el) return;
    el.dataset.value = val;
    const pips = DIE_PIPS[val] || [5];
    let html = '';
    for (let i = 1; i <= 9; i++) {
      if (pips.includes(i)) {
        html += `<div class="pip ${val === 1 ? 'red' : ''}"></div>`;
      } else {
        html += '<div></div>';
      }
    }
    el.innerHTML = html;
  }

  function animateDiceRoll(final1, final2, isDouble, power = 50, onDone) {
    soundFX.play('dice');
    isDiceRolling = true;
    const d1El = $('#die-1');
    const d2El = $('#die-2');
    const resEl = $('#dice-result-text');
    d1El.classList.remove('settled');
    d2El.classList.remove('settled');
    d1El.classList.add('rolling');
    d2El.classList.add('rolling');
    resEl.textContent = `파워 ${power}% · 굴리는 중...`;

    if (diceAnimTimer) {
      clearTimeout(diceAnimTimer);
      diceAnimTimer = null;
    }

    // 힘에 따라 약간 더 길고 힘차게 구름 (점점 느려지는 연출)
    const extra = power >= 75 ? [55, 65] : power >= 40 ? [60] : [];
    const schedule = [...extra, 60, 65, 70, 75, 85, 95, 110, 130, 155, 185, 220];
    let step = 0;

    const tick = () => {
      if (step < schedule.length) {
        renderDice(Math.floor(Math.random() * 6) + 1, Math.floor(Math.random() * 6) + 1);
        diceAnimTimer = setTimeout(tick, schedule[step]);
        step += 1;
        return;
      }

      diceAnimTimer = null;
      isDiceRolling = false;
      d1El.classList.remove('rolling');
      d2El.classList.remove('rolling');
      renderDice(final1, final2);
      d1El.classList.add('settled');
      d2El.classList.add('settled');
      soundFX.play('dice_land');
      resEl.textContent = `${final1} + ${final2} = ${final1 + final2}${isDouble ? '  ✨ 더블!' : ''}`;
      if (isDouble) {
        showCenterBanner('✨ DOUBLE! 한 번 더!');
        spawnConfetti(16);
      }

      if (typeof onDone === 'function') {
        diceAnimTimer = setTimeout(() => {
          diceAnimTimer = null;
          onDone();
        }, 420);
      }
    };

    tick();
  }

  /* ---- Pending Action Modals ---- */
  function renderPendingModal() {
    const backdrop = $('#modal-backdrop');
    const content = $('#modal-content');

    // Game Over Modal
    if (viewState.phase === 'ended') {
      const sig = `ended-${viewState.winnerId}-${viewState.winnerTeam}`;
      if (sig === lastModalSignature) return;
      lastModalSignature = sig;
      soundFX.play('win');

      const isTeam = Boolean(viewState.settings && viewState.settings.mode === 'team');
      const winTeamObj = viewState.winnerTeam ? BM_TEAMS[viewState.winnerTeam] : null;
      const headerTitle = isTeam && winTeamObj ? `🏆 ${winTeamObj.emoji} ${winTeamObj.name} 승리!` : '🏆 게임 종료!';

      const rankingsHtml = (viewState.rankings || []).map((r, i) => `
        <div class="ranking-row ${(isTeam ? r.team === viewState.winnerTeam : i === 0) ? 'winner' : ''}">
          <span>
            ${i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `${i + 1}위`}
            ${r.emoji} ${escapeHtml(r.name)}
            ${isTeam && BM_TEAMS[r.team] ? `<span class="team-chip team-${r.team}">${BM_TEAMS[r.team].short}</span>` : ''}
          </span>
          <span>${r.bankrupt ? '파산' : formatMoney(r.assets)}</span>
        </div>
      `).join('');

      content.innerHTML = `
        <div class="modal-header-band" style="background:linear-gradient(135deg,${winTeamObj && isTeam ? winTeamObj.color : '#c9961a'},#2c1a05)">
          <div class="modal-title">${headerTitle}</div>
          <div class="modal-subtitle">최종 자산 순위</div>
        </div>
        <div class="rankings-list">${rankingsHtml}</div>
        <div class="modal-actions">
          ${isHost ? '<button id="btn-restart-game" class="btn btn-gold">다시 하기</button>' : '<button class="btn btn-outline-dark" id="btn-close-end">닫기</button>'}
          <button id="btn-end-leave" class="btn btn-outline-dark">로비로 나가기</button>
        </div>
      `;
      backdrop.classList.remove('hidden');

      const restartBtn = $('#btn-restart-game');
      if (restartBtn) restartBtn.addEventListener('click', () => { lastModalSignature = ''; sendAction({ type: 'RESTART' }); });
      const closeBtn = $('#btn-close-end');
      if (closeBtn) closeBtn.addEventListener('click', () => backdrop.classList.add('hidden'));
      $('#btn-end-leave').addEventListener('click', () => leaveToLobby());
      return;
    }

    const act = viewState.pendingAction;
    if (!act || act.type === 'space_travel' || act.playerId !== myId) {
      lastModalSignature = '';
      backdrop.classList.add('hidden');
      return;
    }

    const me = viewState.players.find((p) => p.id === myId);
    const sig = JSON.stringify({
      type: act.type,
      tileId: act.tileId,
      card: act.card && act.card.id,
      money: me ? me.money : 0,
      ownedCount: Object.values(viewState.properties).filter((pr) => pr.ownerId === myId).length,
    });
    if (sig === lastModalSignature) return;
    lastModalSignature = sig;

    if (act.type === 'buy_tile') {
      renderBuyModal(act, me, content);
      backdrop.classList.remove('hidden');
      return;
    }
    if (act.type === 'upgrade_tile') {
      renderUpgradeModal(act, me, content);
      backdrop.classList.remove('hidden');
      return;
    }
    if (act.type === 'takeover') {
      renderTakeoverModal(act, me, content);
      backdrop.classList.remove('hidden');
      return;
    }
    if (act.type === 'golden_key') {
      const card = act.card;
      content.innerHTML = `
        <div class="golden-key-card">
          <div class="gk-icon">${card.icon}</div>
          <div class="gk-title">황금열쇠 · ${escapeHtml(card.title)}</div>
          <div class="gk-text">${escapeHtml(card.text)}</div>
        </div>
        <div class="modal-actions">
          <button id="btn-gk-ok" class="btn btn-gold btn-lg">확인</button>
        </div>
      `;
      backdrop.classList.remove('hidden');
      $('#btn-gk-ok').addEventListener('click', () => sendAction({ type: 'GOLDEN_KEY_ACK' }));
      return;
    }
    if (act.type === 'debt') {
      renderDebtModal(act, me, content);
      backdrop.classList.remove('hidden');
      return;
    }
  }

  function renderBuyModal(act, me, content) {
    const stakeKey = (viewState.settings && viewState.settings.stakeKey) || 's300';
    const tile = BM_BOARD[act.tileId];
    const eco = getTileEconomy(tile, stakeKey);
    const headerColor = tile.type === 'tourist' ? BM_GROUP_COLORS.tourist : BM_GROUP_COLORS[tile.group];

    if (tile.type === 'tourist') {
      const canBuy = me.money >= eco.price;
      content.innerHTML = `
        <div class="modal-header-band" style="background:${headerColor}">
          <div class="modal-title">${tile.icon} ${tile.name}</div>
          <div class="modal-subtitle">관광지 구매</div>
        </div>
        <div class="price-table">
          <div class="price-row"><span>구매 가격</span><strong>${formatMoney(eco.price)}</strong></div>
          <div class="price-row"><span>고정 통행료</span><strong>${formatMoney(eco.toll[0])}</strong></div>
          <div class="price-row"><span>내 보유 자금</span><span>${formatMoney(me.money)}</span></div>
        </div>
        <div class="modal-actions">
          <button id="btn-modal-skip" class="btn btn-outline-dark">패스</button>
          <button id="btn-modal-buy" class="btn btn-emerald" ${canBuy ? '' : 'disabled'}>구매하기</button>
        </div>
      `;
      $('#btn-modal-skip').addEventListener('click', () => sendAction({ type: 'SKIP' }));
      $('#btn-modal-buy').addEventListener('click', () => sendAction({ type: 'BUY', level: 0 }));
      return;
    }

    const hasLap = (me.laps || 0) >= 1;
    const options = [
      { level: 0, label: '땅만 구매', cost: eco.price, toll: eco.toll[0], locked: false },
      { level: 1, label: '땅 + 🏡 별장', cost: eco.price + eco.build.villa, toll: eco.toll[1], locked: false },
      { level: 2, label: '땅 + 🏢 빌딩', cost: eco.price + eco.build.villa + eco.build.building, toll: eco.toll[2], locked: false },
      { level: 3, label: '땅 + 🏨 호텔', cost: eco.price + eco.build.villa + eco.build.building + eco.build.hotel, toll: eco.toll[3], locked: !hasLap },
    ];
    selectedBuildLevel = me.money >= options[1].cost ? 1 : 0;

    content.innerHTML = `
      <div class="modal-header-band" style="background:${headerColor}">
        <div class="modal-title">${tile.name}</div>
        <div class="modal-subtitle">보유 자금: ${formatMoney(me.money)} · ${hasLap ? '호텔 건설 가능!' : '1바퀴 완주 후 호텔 해금'}</div>
      </div>
      <div class="build-options">
        ${options.map((opt) => {
          const disabled = opt.locked || me.money < opt.cost;
          return `
            <label class="build-option ${opt.level === selectedBuildLevel ? 'selected' : ''}" data-level="${opt.level}" style="${opt.locked ? 'opacity:0.55;cursor:not-allowed' : ''}">
              <span>
                <input type="radio" name="buyLevel" value="${opt.level}" ${opt.level === selectedBuildLevel ? 'checked' : ''} ${disabled ? 'disabled' : ''} />
                <strong>${opt.label}</strong>
                <small style="color:#6e5a4b;display:block;margin-left:20px">${opt.locked ? '🔒 1바퀴 완주 필요' : `통행료 ${formatMoney(opt.toll)}`}</small>
              </span>
              <strong style="color:${disabled ? '#b8322a' : '#1f7a53'}">${formatMoney(opt.cost)}</strong>
            </label>
          `;
        }).join('')}
      </div>
      <div class="modal-actions">
        <button id="btn-modal-skip" class="btn btn-outline-dark">패스</button>
        <button id="btn-modal-buy" class="btn btn-emerald" ${me.money >= eco.price ? '' : 'disabled'}>구매하기</button>
      </div>
    `;

    content.querySelectorAll('.build-option').forEach((lbl) => {
      const radio = lbl.querySelector('input');
      lbl.addEventListener('click', () => {
        if (radio.disabled) return;
        selectedBuildLevel = Number(lbl.dataset.level);
        radio.checked = true;
        content.querySelectorAll('.build-option').forEach((l) => l.classList.remove('selected'));
        lbl.classList.add('selected');
      });
    });

    $('#btn-modal-skip').addEventListener('click', () => sendAction({ type: 'SKIP' }));
    $('#btn-modal-buy').addEventListener('click', () => sendAction({ type: 'BUY', level: selectedBuildLevel }));
  }

  function renderUpgradeModal(act, me, content) {
    const stakeKey = (viewState.settings && viewState.settings.stakeKey) || 's300';
    const tile = BM_BOARD[act.tileId];
    const prop = viewState.properties[tile.id];
    const eco = getTileEconomy(tile, stakeKey);
    const hasLap = (me.laps || 0) >= 1;

    // 호텔(3) -> 랜드마크(4) 단일 업그레이드
    if (prop.level === 3) {
      const cost = eco.build.landmark;
      const canBuild = me.money >= cost;
      content.innerHTML = `
        <div class="modal-header-band" style="background:#b58310">
          <div class="modal-title">${tile.landmark.icon} ${tile.name} 랜드마크!</div>
          <div class="modal-subtitle">호텔 → ${tile.landmark.name}</div>
        </div>
        <div style="text-align:center"><span class="landmark-tag">✨ 고유 랜드마크 · 인수 불가!</span></div>
        <div class="price-table">
          <div class="price-row"><span>완공 비용</span><strong>${formatMoney(cost)}</strong></div>
          <div class="price-row"><span>완공 후 통행료</span><strong>${formatMoney(eco.toll[4])}</strong></div>
          <div class="price-row"><span>내 보유 자금</span><span>${formatMoney(me.money)}</span></div>
        </div>
        <div class="modal-actions">
          <button id="btn-modal-skip" class="btn btn-outline-dark">건너뛰기</button>
          <button id="btn-modal-up" class="btn btn-gold" ${canBuild ? '' : 'disabled'}>${tile.landmark.name} 완공</button>
        </div>
      `;
      $('#btn-modal-skip').addEventListener('click', () => sendAction({ type: 'SKIP' }));
      $('#btn-modal-up').addEventListener('click', () => sendAction({ type: 'UPGRADE', level: 4 }));
      return;
    }

    const options = [];
    for (let lvl = prop.level + 1; lvl <= 3; lvl++) {
      let cost = 0;
      if (prop.level < 1 && lvl >= 1) cost += eco.build.villa;
      if (prop.level < 2 && lvl >= 2) cost += eco.build.building;
      if (prop.level < 3 && lvl >= 3) cost += eco.build.hotel;
      const locked = lvl >= 3 && !hasLap;
      options.push({
        level: lvl,
        label: `${getBuildingIcons(lvl, tile)} ${getBuildingLabel(lvl, tile)}`,
        cost,
        toll: eco.toll[lvl],
        locked,
      });
    }
    const firstValid = options.find((o) => !o.locked && me.money >= o.cost) || options[0];
    selectedBuildLevel = firstValid.level;
    const canAny = options.some((o) => !o.locked && me.money >= o.cost);

    content.innerHTML = `
      <div class="modal-header-band" style="background:${BM_GROUP_COLORS[tile.group]}">
        <div class="modal-title">${tile.name} 건물 건설</div>
        <div class="modal-subtitle">현재: ${getBuildingLabel(prop.level, tile)} · 보유 자금: ${formatMoney(me.money)}</div>
      </div>
      <div class="build-options">
        ${options.map((opt) => {
          const disabled = opt.locked || me.money < opt.cost;
          return `
            <label class="build-option ${opt.level === selectedBuildLevel && !disabled ? 'selected' : ''}" data-level="${opt.level}" style="${opt.locked ? 'opacity:0.55;cursor:not-allowed' : ''}">
              <span>
                <input type="radio" name="upLevel" value="${opt.level}" ${opt.level === selectedBuildLevel && !disabled ? 'checked' : ''} ${disabled ? 'disabled' : ''} />
                <strong>${opt.label}</strong>
                <small style="color:#6e5a4b;display:block;margin-left:20px">${opt.locked ? '🔒 1바퀴 완주 필요' : `통행료 ${formatMoney(opt.toll)}`}</small>
              </span>
              <strong style="color:${disabled ? '#b8322a' : '#1f7a53'}">${formatMoney(opt.cost)}</strong>
            </label>
          `;
        }).join('')}
      </div>
      <div class="modal-actions">
        <button id="btn-modal-skip" class="btn btn-outline-dark">건너뛰기</button>
        <button id="btn-modal-up" class="btn btn-emerald" ${canAny ? '' : 'disabled'}>건설하기</button>
      </div>
    `;

    content.querySelectorAll('.build-option').forEach((lbl) => {
      const radio = lbl.querySelector('input');
      lbl.addEventListener('click', () => {
        if (radio.disabled) return;
        selectedBuildLevel = Number(lbl.dataset.level);
        radio.checked = true;
        content.querySelectorAll('.build-option').forEach((l) => l.classList.remove('selected'));
        lbl.classList.add('selected');
      });
    });

    $('#btn-modal-skip').addEventListener('click', () => sendAction({ type: 'SKIP' }));
    $('#btn-modal-up').addEventListener('click', () => sendAction({ type: 'UPGRADE', level: selectedBuildLevel }));
  }

  function renderTakeoverModal(act, me, content) {
    const tile = BM_BOARD[act.tileId];
    const owner = viewState.players.find((p) => p.id === act.ownerId);
    content.innerHTML = `
      <div class="modal-header-band" style="background:${BM_GROUP_COLORS[tile.group]}">
        <div class="modal-title">${tile.name} 인수 기회!</div>
        <div class="modal-subtitle">현재 소유자: ${owner ? escapeHtml(owner.name) : ''}</div>
      </div>
      <p class="modal-desc">
        통행료를 지불했습니다. <strong>${formatMoney(act.cost)}</strong>을 지불하고 이 도시를 내 땅으로 인수하시겠습니까?
      </p>
      <div class="modal-actions">
        <button id="btn-modal-skip" class="btn btn-outline-dark">안 함</button>
        <button id="btn-modal-takeover" class="btn btn-gold" ${me.money >= act.cost ? '' : 'disabled'}>인수하기</button>
      </div>
    `;
    $('#btn-modal-skip').addEventListener('click', () => sendAction({ type: 'SKIP' }));
    $('#btn-modal-takeover').addEventListener('click', () => sendAction({ type: 'TAKEOVER' }));
  }

  function renderDebtModal(act, me, content) {
    const myProps = Object.entries(viewState.properties)
      .filter(([, prop]) => prop.ownerId === me.id)
      .map(([tileId, prop]) => ({
        tileId: Number(tileId),
        tile: BM_BOARD[tileId],
        prop,
        refund: Math.round(prop.invested * BM_CONSTANTS.SELL_RATIO),
      }));
    const canSettle = me.money >= act.amount;

    content.innerHTML = `
      <div class="modal-header-band" style="background:var(--crimson)">
        <div class="modal-title">💸 자금 부족</div>
        <div class="modal-subtitle">${escapeHtml(act.reason)} — ${formatMoney(act.amount)} 필요</div>
      </div>
      <div class="price-table">
        <div class="price-row"><span>현재 보유 현금</span><strong>${formatMoney(me.money)}</strong></div>
        <div class="price-row"><span>부족한 금액</span><strong style="color:var(--crimson)">${formatMoney(Math.max(0, act.amount - me.money))}</strong></div>
      </div>
      ${myProps.length > 0 ? `
        <div class="mini-label">보유 부동산 매각 (투자금의 70% 환급)</div>
        <div class="sell-list">
          ${myProps.map((item) => `
            <div class="sell-item">
              <span><strong>${item.tile.name}</strong> ${getBuildingIcons(item.prop.level)}</span>
              <button class="btn btn-outline-dark btn-xs" data-sell="${item.tileId}">매각 (+${formatMoney(item.refund)})</button>
            </div>
          `).join('')}
        </div>
      ` : '<p class="modal-desc">매각할 수 있는 부동산이 없습니다.</p>'}
      <div class="modal-actions">
        <button id="btn-bankrupt" class="btn btn-danger">파산 선언</button>
        <button id="btn-settle" class="btn btn-emerald" ${canSettle ? '' : 'disabled'}>정산 완료</button>
      </div>
    `;

    content.querySelectorAll('[data-sell]').forEach((btn) => {
      btn.addEventListener('click', () => sendAction({ type: 'SELL_PROPERTY', tileId: Number(btn.dataset.sell) }));
    });
    $('#btn-settle').addEventListener('click', () => sendAction({ type: 'SETTLE_DEBT' }));
    $('#btn-bankrupt').addEventListener('click', () => {
      if (confirm('정말 파산하시겠습니까?')) sendAction({ type: 'DECLARE_BANKRUPTCY' });
    });
  }

  /* ---- Tile Click (Space Travel or Info Popover) ---- */
  function handleTileClick(tileId) {
    const act = viewState.pendingAction;
    if (act && act.type === 'space_travel' && act.playerId === myId && tileId !== 24) {
      sendAction({ type: 'SPACE_TRAVEL', tileId });
      return;
    }

    const stakeKey = (viewState.settings && viewState.settings.stakeKey) || 's300';
    const tile = BM_BOARD[tileId];
    const eco = getTileEconomy(tile, stakeKey);
    const prop = viewState.properties[tileId];
    const owner = prop ? viewState.players.find((p) => p.id === prop.ownerId) : null;
    const box = $('#tile-info-content');

    if (tile.type === 'city') {
      box.innerHTML = `
        <div class="modal-header-band" style="background:${BM_GROUP_COLORS[tile.group]}">
          <div class="modal-title">${tile.name}</div>
          <div class="modal-subtitle">${owner ? `소유자: ${escapeHtml(owner.name)} (${getBuildingLabel(prop.level, tile)})` : '주인 없음'}</div>
        </div>
        <div class="price-table">
          <div class="price-row"><span>땅 가격</span><strong>${formatMoney(eco.price)}</strong></div>
          <div class="price-row"><span>기본 통행료</span><span>${formatMoney(eco.toll[0])}</span></div>
          <div class="price-row"><span>🏡 별장 (+${formatMoney(eco.build.villa)})</span><span>통행료 ${formatMoney(eco.toll[1])}</span></div>
          <div class="price-row"><span>🏢 빌딩 (+${formatMoney(eco.build.building)})</span><span>통행료 ${formatMoney(eco.toll[2])}</span></div>
          <div class="price-row"><span>🏨 호텔 (+${formatMoney(eco.build.hotel)})</span><span>통행료 ${formatMoney(eco.toll[3])}</span></div>
          <div class="price-row" style="background:#fff9e3"><span>${tile.landmark.icon} ${tile.landmark.name} (+${formatMoney(eco.build.landmark)})</span><strong>${formatMoney(eco.toll[4])} · 인수 불가</strong></div>
        </div>
      `;
    } else if (tile.type === 'tourist') {
      box.innerHTML = `
        <div class="modal-header-band" style="background:${BM_GROUP_COLORS.tourist}">
          <div class="modal-title">${tile.icon} ${tile.name}</div>
          <div class="modal-subtitle">${owner ? `소유자: ${escapeHtml(owner.name)}` : '관광지 / 특수'}</div>
        </div>
        <div class="price-table">
          <div class="price-row"><span>구매 가격</span><strong>${formatMoney(eco.price)}</strong></div>
          <div class="price-row"><span>고정 통행료</span><strong>${formatMoney(eco.toll[0])}</strong></div>
        </div>
      `;
    } else {
      box.innerHTML = `
        <div class="modal-header-band" style="background:var(--felt-mid)">
          <div class="modal-title">${tile.icon} ${tile.name}</div>
          <div class="modal-subtitle">${tile.sub || '특수 칸'}</div>
        </div>
        <p class="modal-desc">${getSpecialDesc(tile.type)}</p>
      `;
    }
    $('#tile-info-backdrop').classList.remove('hidden');
  }

  function getSpecialDesc(type) {
    switch (type) {
      case 'start': return '출발지를 지날 때마다 월급 20만원을 받습니다.';
      case 'island': return '도착하면 3턴 동안 쉽니다. 더블이 나오거나 보석금 20만원(또는 탈출권)으로 즉시 탈출할 수 있습니다.';
      case 'welfare': return '사회복지기금에 쌓인 모든 금액을 한 번에 수령합니다!';
      case 'fund': return '사회복지기금으로 15만원을 기부합니다.';
      case 'space': return '원하는 칸을 보드판에서 클릭해 즉시 이동할 수 있습니다.';
      case 'key': return '행운 또는 위기가 담긴 황금열쇠 카드를 뽑습니다.';
      default: return '';
    }
  }

  function showRulesModal() {
    const stake = getStakeConfig(viewState.settings && viewState.settings.stakeKey);
    $('#tile-info-content').innerHTML = `
      <div class="modal-header-band" style="background:var(--felt-mid)">
        <div class="modal-title">브루마블 온라인 규칙</div>
        <div class="modal-subtitle">${stake.label} · ${viewState.settings && viewState.settings.mode === 'team' ? '팀전 (레드 vs 블루)' : '개인전'}</div>
      </div>
      <ul class="rules-list">
        <li>출발 자금 <strong>${formatMoney(stake.startMoney)}</strong>, 출발지 통과 시 월급 <strong>${formatMoney(stake.salary)}</strong></li>
        <li><strong>건물 건설</strong>: 1바퀴 완주 전엔 <strong>별장·빌딩</strong>까지, 1바퀴 완주 후엔 <strong>호텔</strong>까지 바로 건설 가능!</li>
        <li><strong>랜드마크</strong>: 호텔 상태에서 다시 방문하면 고유 랜드마크 완공!</li>
        <li><strong>랜드마크</strong>가 완공된 도시는 <strong>상대가 인수할 수 없습니다!</strong> (호텔까지는 인수 가능)</li>
        <li><strong>팀전</strong>: 같은 팀원의 땅에 도착하면 <strong>통행료 무료!</strong> 상대 팀이 모두 파산하면 승리합니다.</li>
        <li>상대 도시(랜드마크 제외)에 통행료를 낸 뒤 <strong>총 투자금의 1.5배</strong>로 인수할 수 있습니다.</li>
        <li>주사위는 버튼(또는 Space)을 길게 눌렀다 떼는 힘 조절 게이지로 굴립니다.</li>
      </ul>
    `;
    $('#tile-info-backdrop').classList.remove('hidden');
  }

  /* ---- Chat & Emoji Reactions ---- */
  function sendChatFrom(inputSel) {
    const input = $(inputSel);
    const text = (input.value || '').trim();
    if (!text) return;
    input.value = '';
    sendAction({ type: 'CHAT', text });
  }

  function addSystemChat(text) {
    appendChatMessage({ system: true, text });
  }

  function appendChatMessage(data) {
    const makeNode = () => {
      const div = document.createElement('div');
      if (data.system) {
        div.className = 'chat-msg system';
        div.textContent = data.text;
      } else {
        div.className = 'chat-msg';
        div.innerHTML = `<span class="chat-author" style="color:${data.color || '#1f7a53'}">${escapeHtml(data.name)}</span><span>${escapeHtml(data.text)}</span>`;
      }
      return div;
    };

    const lobbyLog = $('#waiting-chat-messages');
    const gameLog = $('#chat-messages');
    if (lobbyLog) {
      lobbyLog.appendChild(makeNode());
      lobbyLog.scrollTop = lobbyLog.scrollHeight;
    }
    if (gameLog) {
      gameLog.appendChild(makeNode());
      gameLog.scrollTop = gameLog.scrollHeight;
    }

    if (!data.system) {
      soundFX.play('chat');
    }
  }

  function showFloatingEmoji(data) {
    const layer = $('#emoji-burst-layer');
    if (!layer) return;
    const node = document.createElement('div');
    node.className = 'floating-emoji';
    const randLeft = 22 + Math.random() * 56;
    node.style.left = `${randLeft}%`;
    node.innerHTML = `
      <span class="em">${escapeHtml(data.emoji)}</span>
      <span class="sender" style="border:1.5px solid ${data.color || '#fff'}">${escapeHtml(data.senderName || '')}</span>
    `;
    layer.appendChild(node);
    setTimeout(() => node.remove(), 2300);
  }

  /* ---- Utilities ---- */
  function copyInviteLink() {
    const url = `${window.location.origin}${window.location.pathname}?room=${roomCode}`;
    copyText(url, '초대 링크를 복사했습니다! 친구에게 공유하세요.');
  }

  function copyText(text, successMsg) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => showToast(successMsg)).catch(() => fallbackCopy(text, successMsg));
    } else {
      fallbackCopy(text, successMsg);
    }
  }

  function fallbackCopy(text, successMsg) {
    const ta = document.createElement('textarea');
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); showToast(successMsg); } catch (_) {}
    ta.remove();
  }

  function showToast(text) {
    const wrap = $('#toast-container');
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = text;
    wrap.appendChild(el);
    setTimeout(() => el.remove(), 2800);
  }

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function startTurnTimerLoop() {
    if (turnTimerInterval) clearInterval(turnTimerInterval);
    turnTimerInterval = setInterval(() => {
      const timerEl = $('#turn-timer-badge');
      if (viewState.phase !== 'playing' || !viewState.turnDeadline) {
        if (timerEl) timerEl.classList.add('hidden');
        return;
      }

      const remainMs = viewState.turnDeadline - Date.now();
      const remainSec = Math.max(0, Math.ceil(remainMs / 1000));

      if (timerEl) {
        timerEl.classList.remove('hidden');
        timerEl.textContent = `⏱ ${remainSec}초`;
        timerEl.classList.toggle('urgent', remainSec <= 7);
      }

      // 방장만 시간 초과 시 봇 대리 액션 실행 (중복 실행 방지)
      if (isHost && remainMs <= 0 && hostAutoTriggeredDeadline !== viewState.turnDeadline) {
        hostAutoTriggeredDeadline = viewState.turnDeadline;
        const res = engine.runAutoAction();
        if (res && res.ok) {
          broadcastState(res.events || []);
        }
      }
    }, 300);
  }

  /* ---- In-Game Host Migration (방장 자동 인계) ---- */
  function remapPlayerId(state, oldId, newId) {
    if (!state || !oldId || !newId || oldId === newId) return;
    state.players.forEach((p) => {
      if (p.id === oldId) p.id = newId;
    });
    Object.values(state.properties || {}).forEach((prop) => {
      if (prop.ownerId === oldId) prop.ownerId = newId;
    });
    if (state.pendingAction) {
      if (state.pendingAction.playerId === oldId) state.pendingAction.playerId = newId;
      if (state.pendingAction.ownerId === oldId) state.pendingAction.ownerId = newId;
      if (state.pendingAction.creditorId === oldId) state.pendingAction.creditorId = newId;
    }
    if (state.winnerId === oldId) state.winnerId = newId;
    if (typeof displayPos[oldId] === 'number') {
      displayPos[newId] = displayPos[oldId];
      delete displayPos[oldId];
    }
  }

  async function triggerHostMigration() {
    if (isMigratingHost || viewState.phase !== 'playing' || !roomCode) return;
    isMigratingHost = true;

    const oldHost = viewState.players.find((p) => p.isHost);
    const oldHostId = oldHost ? oldHost.id : null;
    const oldHostName = oldHost ? oldHost.name : '이전 방장';

    // 다음 생존 플레이어 중 첫 번째 사람이 새 방장 승계!
    const candidates = viewState.players.filter((p) => !p.bankrupt && p.id !== oldHostId);
    if (!candidates.length) {
      isMigratingHost = false;
      leaveToLobby('남아 있는 플레이어가 없어 방이 종료되었습니다.');
      return;
    }

    const nextHost = candidates[0];
    const targetRoomCode = roomCode;
    const prevMyId = myId;

    if (nextHost.id === prevMyId) {
      showToast('방장이 나가서 방장을 인계받는 중...');
      try {
        const res = await net.becomeHost(targetRoomCode);
        isHost = true;
        myId = res.myId;
        roomCode = targetRoomCode;

        engine.state = clone(viewState);
        if (oldHostId) engine.removePlayer(oldHostId);
        remapPlayerId(engine.state, prevMyId, myId);
        engine.state.players.forEach((p) => { p.isHost = p.id === myId; });

        isMigratingHost = false;
        const msg = `${oldHostName}님이 퇴장하여 ${nextHost.name}님이 새 방장이 되었습니다!`;
        broadcastState([{ type: 'toast', text: msg }]);
        broadcastChat({ system: true, text: msg });
      } catch (err) {
        isMigratingHost = false;
        leaveToLobby('방장 인계에 실패했습니다.');
      }
      return;
    }

    // 나머지 참가자는 새 방장에게 자동 재연결
    showToast(`${oldHostName}님 퇴장 — 새 방장(${nextHost.name})에 연결 중...`);
    setTimeout(async () => {
      try {
        const res = await net.reconnectToHost(targetRoomCode, prevMyId);
        isHost = false;
        myId = res.myId;
        roomCode = targetRoomCode;
        isMigratingHost = false;
        showToast(`새 방장(${nextHost.name})에 연결되었습니다!`);
      } catch (err) {
        isMigratingHost = false;
        leaveToLobby('새 방장에 재연결하지 못했습니다.');
      }
    }, 1500);
  }

  /* ---- Auto Latest-Version Check (GitHub Pages cache bypass) ---- */
  function applyReloadToVersion(remoteVersion) {
    const guardKey = `bm_reloaded_${remoteVersion}`;
    if (sessionStorage.getItem(guardKey)) return;
    sessionStorage.setItem(guardKey, '1');
    showToast('새 버전이 감지되었습니다! 최신 버전으로 새로고침합니다...');
    setTimeout(() => {
      const url = new URL(window.location.href);
      url.searchParams.set('v', remoteVersion);
      window.location.replace(url.toString());
    }, 800);
  }

  async function checkAppVersion() {
    // file:// 로컬 실행 시에는 건너뜀
    if (window.location.protocol === 'file:') return;
    const localVersion = window.BM_APP_VERSION;
    if (!localVersion) return;
    try {
      const res = await fetch(`version.json?t=${Date.now()}`, { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      const remoteVersion = data && data.version;
      if (!remoteVersion || remoteVersion === localVersion) return;

      // 이미 방에 입장했거나 게임 진행 중에는 절대 강제로 새로고침하지 않음!
      const inActiveSession = Boolean(roomCode) || viewState.phase === 'playing';
      if (inActiveSession) {
        pendingUpdateVersion = remoteVersion;
        if (notifiedUpdateVersion !== remoteVersion) {
          notifiedUpdateVersion = remoteVersion;
          showToast('새 버전이 배포되었습니다. 게임 종료 후 로비로 나가면 자동 적용됩니다.');
        }
        return;
      }

      applyReloadToVersion(remoteVersion);
    } catch (_) {
      // 오프라인/네트워크 일시 오류는 무시
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
