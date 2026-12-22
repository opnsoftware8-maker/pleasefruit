const PlayerHealth = (() => {
  const P = {
    p: null,
    hp: 100,
    hpMax: 100,
    phase: 'alive',
    lastHit: -999,
    t: 0,
    iT: 0,
    alt: false,
    stats: { power: 1, defense: 0 },
    cfg: {},
    hud: null
  };
  const PDEF = {
    hp: 100,
    regen: 0,
    regenPct: 0.05,
    regenDelay: 5,
    respawn: 3,
    iframe: 0.5,
    spawn: { x: 0, z: 0 },
    stats: {},
    debugKeys: false,
    hud: { left: 16, top: 28, width: 190, height: 16 }
  };
  let now = 0;

  function bindPlayer(p, cfg) {
    const c = P.cfg = Object.assign({}, PDEF, cfg || {});
    c.hud = Object.assign({}, PDEF.hud, (cfg && cfg.hud) || {});
    Object.assign(P.stats, { power: 1, defense: 0 }, c.stats || {});
    P.p = p;
    P.hpMax = P.hp = Math.max(1, c.hp);
    P.phase = 'alive';
    p.dead = false;
    const h = P.hud = {
      bar: document.createElement('div'),
      fill: document.createElement('div'),
      txt: document.createElement('div')
    };
    h.bar.style.cssText = `position:fixed;left:${c.hud.left}px;top:${c.hud.top}px;width:${c.hud.width}px;height:${c.hud.height}px;background:rgba(0,0,0,.5);border:2px solid rgba(255,255,255,.85);border-radius:9px;overflow:hidden;z-index:20;pointer-events:none`;
    h.fill.style.cssText = 'height:100%;width:100%;background:linear-gradient(#6df08a,#2fb85a);transition:width .12s';
    h.txt.style.cssText = `position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font:700 11px sans-serif;color:#fff;text-shadow:0 1px 2px #000;line-height:${c.hud.height}px`;
    h.bar.append(h.fill, h.txt);
    document.body.appendChild(h.bar);
    if (c.debugKeys) {
      addEventListener('keydown', e => {
        if (e.code === 'KeyH') damagePlayer(15, 'debug');
      });
    }
    drawHud();
  }

  function drawHud() {
    const h = P.hud;
    if (!h) return;
    const q = Math.max(0, P.hp / P.hpMax);
    h.fill.style.width = (q * 100) + '%';
    h.fill.style.background = q > 0.5
      ? 'linear-gradient(#6df08a,#2fb85a)'
      : q > 0.25
        ? 'linear-gradient(#ffe36b,#e0a812)'
        : 'linear-gradient(#ff7a70,#d9362c)';
    h.txt.textContent = Math.ceil(P.hp) + ' / ' + P.hpMax;
  }

  function damagePlayer(amount, source) {
    if (!P.p || P.phase !== 'alive' || !(amount > 0)) return 0;
    if (P.p.invuln || P.iT > 0) return 0;
    const dmg = Math.max(1, Math.round(amount * (1 - Math.min(0.9, Math.max(0, P.stats.defense)))));
    P.hp = Math.max(0, P.hp - dmg);
    P.lastHit = now;
    P.iT = P.cfg.iframe;
    if (typeof Events !== 'undefined') Events.emit('player:damaged', { amount: dmg, hp: P.hp, source });
    if (P.hp <= 0) {
      dieP(source);
      drawHud();
      return dmg;
    }
    const a = P.p.anim;
    if (a && !a.busy()) {
      a.act(P.alt ? 'hitAlt' : 'hit');
      P.alt = !P.alt;
    }
    drawHud();
    return dmg;
  }

  function healPlayer(amount) {
    if (!P.p || P.phase !== 'alive' || !(amount > 0)) return;
    P.hp = Math.min(P.hpMax, P.hp + amount);
    drawHud();
  }

  function dieP(source) {
    P.phase = 'dead';
    P.t = 0;
    P.hp = 0;
    P.p.dead = true;
    if (P.p.anim) P.p.anim.act('death');
    if (typeof Events !== 'undefined') Events.emit('player:dying', { source });
  }

  function revivePlayer() {
    const p = P.p, c = P.cfg, w = p.wrap;
    P.hp = P.hpMax;
    P.phase = 'alive';
    P.iT = 1.2;
    w.position.set(c.spawn.x, c.heightAt ? c.heightAt(c.spawn.x, c.spawn.z) : w.position.y, c.spawn.z);
    p.dead = false;
    if (p.anim) {
      p.anim.reset();
      p.anim.act('spawnGround');
    }
    if (typeof Stamina !== 'undefined') Stamina.refill();
    if (typeof Events !== 'undefined') Events.emit('player:revived', {});
    drawHud();
  }

  function update(dt) {
    now += dt;
    if (!P.p) return;
    if (P.iT > 0) P.iT -= dt;
    if (P.phase === 'dead') {
      if ((P.t += dt) >= P.cfg.respawn) revivePlayer();
      return;
    }
    const rate = P.cfg.regenPct != null ? P.hpMax * P.cfg.regenPct : P.cfg.regen;
    if (rate > 0 && P.hp < P.hpMax && now - P.lastHit > P.cfg.regenDelay) {
      P.hp = Math.min(P.hpMax, P.hp + rate * dt);
      drawHud();
    }
  }

  function setPlayerMaxHp(amount) {
    if (!amount || amount <= 0) return;
    const diff = amount - P.hpMax;
    P.hpMax = Math.round(amount);
    if (diff > 0) P.hp = Math.min(P.hpMax, P.hp + diff);
    else P.hp = Math.min(P.hpMax, P.hp);
    drawHud();
  }

  return { bindPlayer, damagePlayer, healPlayer, setPlayerMaxHp, update, player: P };
})();

const Health = {
  init: c => { if (typeof MonsterHealth !== 'undefined') MonsterHealth.init(c); },
  register: m => { if (typeof MonsterHealth !== 'undefined') MonsterHealth.register(m); },
  damage: (m, a, s) => (typeof MonsterHealth !== 'undefined' ? MonsterHealth.damage(m, a, s) : 0),
  heal: (m, a) => { if (typeof MonsterHealth !== 'undefined') MonsterHealth.heal(m, a); },
  kill: (m, s) => { if (typeof MonsterHealth !== 'undefined') MonsterHealth.kill(m, s); },
  update: dt => {
    PlayerHealth.update(dt);
    if (typeof MonsterHealth !== 'undefined') MonsterHealth.update(dt);
  },
  bindPlayer: (p, c) => PlayerHealth.bindPlayer(p, c),
  damagePlayer: (a, s) => PlayerHealth.damagePlayer(a, s),
  healPlayer: a => PlayerHealth.healPlayer(a),
  setPlayerMaxHp: a => PlayerHealth.setPlayerMaxHp(a),
  player: PlayerHealth.player
};
