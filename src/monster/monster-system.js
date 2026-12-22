const MonsterSystem = (() => {
  const mobs = [];
  let ctx = null;

  function init(c) {
    ctx = c;
  }

  function register(out, key, tag) {
    if (tag !== 'mob' && tag !== 'dummy') return false;
    const aiTable = typeof MOB_AI !== 'undefined' ? MOB_AI : {};
    const ai = aiTable[tag === 'dummy' ? 'dummy' : key];
    if (!ai) return false;
    out.ai = ai;
    out.hp = ai.hp;
    out.hpMax = ai.hp;
    mobs.push(out);
    if (ctx && ctx.onRegister) ctx.onRegister(out);
    return true;
  }

  function resetHeading(m) {
    m.wrap.rotation.y = m.homeRot + m.fo;
    return m.homeRot;
  }

  function stun(m, dur) {
    if (!m || m.dead || m.phase !== 'alive' || !(dur > 0)) return false;
    m.stunT = Math.max(m.stunT || 0, dur);
    return true;
  }

  function unstun(m) {
    if (m && m.stunT > 0) m.stunT = 0;
  }

  function knock(m, dx, dz, dist, dur) {
    if (!m || m.dead || m.phase !== 'alive' || !(dist > 0) || !(dur > 0)) return false;
    const l = Math.hypot(dx, dz) || 1;
    m.kb = { vx: dx / l, vz: dz / l, dist, dur, t: 0 };
    return true;
  }

  function update(dt) {
    if (!ctx) return;
    const player = ctx.getPlayer();
    if (!player || !player.wrap) return;
    const p = player.wrap.position;
    const heightAt = ctx.heightAt;
    const tryMove = ctx.tryMove;
    const farFreeze = (typeof CFG !== 'undefined' && CFG.farFreeze) || 80;
    const aiDefault = typeof MOB_AI !== 'undefined' ? MOB_AI : { speed: 3.5, turn: 10 };

    for (const m of mobs) {
      if (m.dead) {
        m.kb = null;
        if (m.stunT) {
          m.stunT = 0;
          m.stunned = false;
        }
        continue;
      }
      if (m.stunT > 0) {
        m.stunT -= dt;
        if (!m.stunned) {
          m.stunned = true;
          m.pause();
        }
        if (m.stunT > 0) continue;
      }
      if (m.stunned) {
        m.stunned = false;
        m.stunT = 0;
        if (m.far) m.pause();
        else m.resume();
      }
      const w = m.wrap.position, ai = m.ai;
      if (m.kb) {
        const k = m.kb;
        const ez = u => 1 - (1 - u) * (1 - u);
        const t1 = Math.min(k.dur, k.t + dt);
        const d = k.dist * (ez(t1 / k.dur) - ez(k.t / k.dur));
        tryMove(w, w.x + k.vx * d, w.z + k.vz * d);
        k.t = t1;
        if (t1 >= k.dur) m.kb = null;
      }
      const dp = Math.hypot(p.x - w.x, p.z - w.z);
      const dh = Math.hypot(m.home.x - w.x, m.home.z - w.z);
      const far = dp > farFreeze;
      if (far !== !!m.far) {
        m.far = far;
        far ? m.pause() : m.resume();
      }
      if (far && m.state === 'idle') continue;
      if (m.state !== 'return' && dp <= ai.aggro && dh < ai.leash && !player.dead) m.state = 'chase';
      else if (m.state === 'chase' && (dp > ai.aggro * 1.2 || dh >= ai.leash || player.dead)) m.state = 'return';
      let vx = 0, vz = 0;
      if (m.state === 'chase') {
        if (dp > (ai.reach || 1.4)) {
          vx = (p.x - w.x) / dp;
          vz = (p.z - w.z) / dp;
        }
      } else if (m.state === 'return') {
        if (dh < 0.5) {
          m.state = 'idle';
          w.y = heightAt(w.x, w.z);
          m.heading = resetHeading(m);
          continue;
        }
        vx = (m.home.x - w.x) / dh;
        vz = (m.home.z - w.z) / dh;
      }
      if (vx || vz) {
        const sp = ai.speed || aiDefault.speed;
        tryMove(w, w.x + vx * sp * dt, w.z + vz * sp * dt);
        const target = Math.atan2(vx, vz);
        const diff = Math.atan2(Math.sin(target - m.heading), Math.cos(target - m.heading));
        m.heading += diff * Math.min(1, dt * aiDefault.turn);
        m.wrap.rotation.y = m.heading + m.fo;
        m.play('move');
      } else {
        m.play(m.state === 'chase' ? 'move' : 'idle');
      }
      w.y = heightAt(w.x, w.z);
    }
  }

  return { init, mobs, register, update, stun, unstun, knock };
})();
