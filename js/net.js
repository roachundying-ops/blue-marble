/* ============================================================
   브루마블 온라인 — PeerJS WebRTC P2P 네트워크 계층
   별도 서버 없이 GitHub Pages에서 방 코드 기반 2~4인 실시간 통신
   ============================================================ */

const PEER_PREFIX = 'bluemarble-kr-v1-';

function generateRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

class NetworkManager {
  constructor(callbacks) {
    this.cb = callbacks || {};
    this.peer = null;
    this.isHost = false;
    this.roomCode = '';
    this.myId = '';
    this.hostConn = null;
    this.clients = new Map(); // peerId -> DataConnection
  }

  ensurePeerLib() {
    if (typeof Peer === 'undefined') {
      throw new Error('PeerJS 라이브러리를 불러오지 못했습니다. 인터넷 연결을 확인하세요.');
    }
  }

  createRoom(profile) {
    return new Promise((resolve, reject) => {
      try {
        this.ensurePeerLib();
      } catch (e) {
        return reject(e);
      }

      this.disconnect();
      this.isHost = true;
      const attemptCreate = (triesLeft) => {
        const code = generateRoomCode();
        const peerId = PEER_PREFIX + code;
        const peer = new Peer(peerId, {
          debug: 0,
        });

        let settled = false;

        peer.on('open', (id) => {
          settled = true;
          this.peer = peer;
          this.myId = id;
          this.roomCode = code;
          this.cb.onStatus && this.cb.onStatus('online');
          resolve({ roomCode: code, myId: id });
        });

        peer.on('connection', (conn) => {
          this.handleIncomingClient(conn);
        });

        peer.on('error', (err) => {
          if (!settled) {
            peer.destroy();
            if (err && err.type === 'unavailable-id' && triesLeft > 0) {
              return attemptCreate(triesLeft - 1);
            }
            settled = true;
            reject(new Error(this.translateError(err)));
            return;
          }
          this.cb.onError && this.cb.onError(this.translateError(err));
        });

        peer.on('disconnected', () => {
          this.cb.onStatus && this.cb.onStatus('offline');
        });
      };

      attemptCreate(4);
    });
  }

  handleIncomingClient(conn) {
    conn.on('open', () => {
      this.clients.set(conn.peer, conn);
    });

    conn.on('data', (msg) => {
      if (!msg || typeof msg !== 'object') return;
      if (this.cb.onClientMessage) {
        this.cb.onClientMessage(conn.peer, msg, conn);
      }
    });

    conn.on('close', () => {
      this.clients.delete(conn.peer);
      if (this.cb.onClientDisconnect) {
        this.cb.onClientDisconnect(conn.peer);
      }
    });

    conn.on('error', () => {
      this.clients.delete(conn.peer);
      if (this.cb.onClientDisconnect) {
        this.cb.onClientDisconnect(conn.peer);
      }
    });
  }

  joinRoom(rawCode, profile) {
    return new Promise((resolve, reject) => {
      try {
        this.ensurePeerLib();
      } catch (e) {
        return reject(e);
      }

      const code = (rawCode || '').trim().toUpperCase();
      if (!/^[A-Z0-9]{4,8}$/.test(code)) {
        return reject(new Error('올바른 방 코드 6자리를 입력하세요.'));
      }

      this.disconnect();
      this.isHost = false;
      this.roomCode = code;

      const peer = new Peer(undefined, { debug: 0 });
      let settled = false;
      let timeoutId = null;

      peer.on('open', (id) => {
        this.peer = peer;
        this.myId = id;
        const hostId = PEER_PREFIX + code;
        const conn = peer.connect(hostId, { reliable: true });
        this.hostConn = conn;

        timeoutId = setTimeout(() => {
          if (!settled) {
            settled = true;
            this.disconnect();
            reject(new Error('방에 연결할 수 없습니다. 코드가 정확한지 또는 방화벽 환경을 확인하세요.'));
          }
        }, 12000);

        conn.on('open', () => {
          clearTimeout(timeoutId);
          settled = true;
          this.cb.onStatus && this.cb.onStatus('online');
          conn.send({
            type: 'JOIN',
            profile: {
              name: profile.name,
              tokenId: profile.tokenId,
            },
          });
          resolve({ roomCode: code, myId: id });
        });

        conn.on('data', (msg) => {
          if (!msg || typeof msg !== 'object') return;
          if (this.cb.onHostMessage) {
            this.cb.onHostMessage(msg);
          }
        });

        conn.on('close', () => {
          this.cb.onStatus && this.cb.onStatus('offline');
          if (this.cb.onHostDisconnect) {
            this.cb.onHostDisconnect();
          }
        });

        conn.on('error', (err) => {
          if (!settled) {
            clearTimeout(timeoutId);
            settled = true;
            reject(new Error(this.translateError(err)));
          }
        });
      });

      peer.on('error', (err) => {
        clearTimeout(timeoutId);
        if (!settled) {
          settled = true;
          reject(new Error(this.translateError(err)));
          return;
        }
        this.cb.onError && this.cb.onError(this.translateError(err));
      });
    });
  }

  broadcast(payload) {
    if (!this.isHost) return;
    for (const conn of this.clients.values()) {
      if (conn.open) {
        try {
          conn.send(payload);
        } catch (_) {}
      }
    }
  }

  sendToHost(payload) {
    if (this.isHost) return;
    if (this.hostConn && this.hostConn.open) {
      try {
        this.hostConn.send(payload);
      } catch (_) {}
    }
  }

  sendToClient(conn, payload) {
    if (conn && conn.open) {
      try {
        conn.send(payload);
      } catch (_) {}
    }
  }

  becomeHost(code) {
    return new Promise((resolve, reject) => {
      try { this.ensurePeerLib(); } catch (e) { return reject(e); }
      this.destroyPeerOnly();
      this.isHost = true;
      this.roomCode = code;
      const peerId = PEER_PREFIX + code;

      const tryOpen = (triesLeft) => {
        const peer = new Peer(peerId, { debug: 0 });
        let settled = false;

        peer.on('open', (id) => {
          settled = true;
          this.peer = peer;
          this.myId = id;
          this.cb.onStatus && this.cb.onStatus('online');
          resolve({ roomCode: code, myId: id });
        });

        peer.on('connection', (conn) => this.handleIncomingClient(conn));

        peer.on('error', (err) => {
          if (!settled) {
            try { peer.destroy(); } catch (_) {}
            if (triesLeft > 0) {
              setTimeout(() => tryOpen(triesLeft - 1), 900);
              return;
            }
            settled = true;
            reject(new Error(this.translateError(err)));
            return;
          }
          this.cb.onError && this.cb.onError(this.translateError(err));
        });

        peer.on('disconnected', () => {
          this.cb.onStatus && this.cb.onStatus('offline');
        });
      };

      tryOpen(8);
    });
  }

  reconnectToHost(code, prevId) {
    return new Promise((resolve, reject) => {
      try { this.ensurePeerLib(); } catch (e) { return reject(e); }
      this.destroyPeerOnly();
      this.isHost = false;
      this.roomCode = code;

      const tryConnect = (triesLeft) => {
        const peer = new Peer(undefined, { debug: 0 });
        let settled = false;
        let timer = null;

        peer.on('open', (id) => {
          this.peer = peer;
          this.myId = id;
          const conn = peer.connect(PEER_PREFIX + code, { reliable: true });
          this.hostConn = conn;

          timer = setTimeout(() => {
            if (!settled) {
              settled = true;
              try { conn.close(); } catch (_) {}
              try { peer.destroy(); } catch (_) {}
              if (triesLeft > 0) setTimeout(() => tryConnect(triesLeft - 1), 1100);
              else reject(new Error('새 방장에 연결하지 못했습니다.'));
            }
          }, 5000);

          conn.on('open', () => {
            clearTimeout(timer);
            settled = true;
            this.cb.onStatus && this.cb.onStatus('online');
            conn.send({ type: 'REJOIN', prevId });
            resolve({ roomCode: code, myId: id });
          });

          conn.on('data', (msg) => {
            if (msg && typeof msg === 'object' && this.cb.onHostMessage) {
              this.cb.onHostMessage(msg);
            }
          });

          conn.on('close', () => {
            this.cb.onStatus && this.cb.onStatus('offline');
            if (this.cb.onHostDisconnect) this.cb.onHostDisconnect();
          });

          conn.on('error', () => {
            if (!settled) {
              clearTimeout(timer);
              settled = true;
              try { peer.destroy(); } catch (_) {}
              if (triesLeft > 0) setTimeout(() => tryConnect(triesLeft - 1), 1100);
              else reject(new Error('새 방장에 연결하지 못했습니다.'));
            }
          });
        });

        peer.on('error', () => {
          clearTimeout(timer);
          if (!settled) {
            settled = true;
            try { peer.destroy(); } catch (_) {}
            if (triesLeft > 0) setTimeout(() => tryConnect(triesLeft - 1), 1100);
            else reject(new Error('새 방장에 연결하지 못했습니다.'));
          }
        });
      };

      tryConnect(8);
    });
  }

  destroyPeerOnly() {
    this.clients.forEach((c) => { try { c.close(); } catch (_) {} });
    this.clients.clear();
    if (this.hostConn) {
      try { this.hostConn.close(); } catch (_) {}
      this.hostConn = null;
    }
    if (this.peer) {
      try { this.peer.destroy(); } catch (_) {}
      this.peer = null;
    }
  }

  disconnect(leaveSignal = 'HOST_LEFT') {
    if (this.isHost && this.clients.size > 0 && leaveSignal) {
      this.broadcast({ type: leaveSignal });
    }
    this.destroyPeerOnly();
    this.isHost = false;
    this.roomCode = '';
    this.myId = '';
  }

  translateError(err) {
    if (!err) return '네트워크 오류가 발생했습니다.';
    switch (err.type) {
      case 'peer-unavailable':
        return '해당 방 코드를 찾을 수 없습니다. 방이 종료되었거나 코드가 잘못되었습니다.';
      case 'unavailable-id':
        return '방 코드 충돌이 발생했습니다. 다시 시도해 주세요.';
      case 'network':
      case 'server-error':
        return 'PeerJS 시그널링 서버에 연결하지 못했습니다. 잠시 후 다시 시도해 주세요.';
      case 'browser-incompatible':
        return '현재 브라우저가 WebRTC(P2P)를 지원하지 않습니다.';
      default:
        return err.message || '연결 오류가 발생했습니다.';
    }
  }
}

window.NetworkManager = NetworkManager;
