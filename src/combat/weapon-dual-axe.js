if (typeof Combat !== 'undefined') {
  Combat.registerModule(core => {
    const STORM_DEF = {
      name: 'Cyclone Storm',
      cooldown: 18,
      cost: 85,
      lunge: { distance: 3.5, duration: 0.3 },
      castTime: 0.6,
      releaseAt: 0.42,
      spinTime: 0.5,
      anim: ['atk2hSpin', 'atk2hSpinning', 'atkDualSlice', 'atkHorizontal'],
      spin: 'auto',
      aimRange: 14,
      centerDist: 7,
      minCenter: 3,
      maxCenter: 12,
      radius: 9,
      duration: 3,
      collapse: 1.0,
      shrinkStart: 0.7,
      shrinkTo: 0.45,
      height: 11,
      tickInterval: 0.25,
      tickMult: 0.6,
      initialMult: 3,
      stun: true,
      stunPad: 0.15
    };

    const BURST_DEF = {
      name: 'Slash Burst',
      cooldown: 15,
      cost: 80,
      crouchTime: 0.55,
      squash: 0.14,
      releaseTime: 0.55,
      burstAt: 0.2,
      anim: { release: ['atk2hChop', 'atkDualChop', 'atkJumpChop', 'atkChop'] },
      aimRange: 14,
      centerOffset: 3,
      radius: 13,
      rearLimit: 4,
      mult: 5.5,
      knock: { dist: 7, dur: 0.4 }
    };

    let storms = [];

    const stormRadius = st => {
      const d = st.d, ds = d.duration * d.shrinkStart;
      return d.radius * (st.t <= ds ? 1 : 1 - (1 - d.shrinkTo) * core.clamp01((st.t - ds) / Math.max(0.01, d.duration - ds)));
    };

    function stormPulse(st, mult) {
      const ctx = core.ctx, d = st.d, r = stormRadius(st) + 0.6, now = new Set();
      for (const m of ctx.mobs) {
        if (!core.alive(m) || core.planar(m.wrap.position, st) > r) continue;
        core.hurt(m, core.dmgOf(st.w, mult), 'special:z', st.wid);
        if (core.alive(m)) {
          now.add(m);
          if (d.stun && ctx.stun) ctx.stun(m, d.tickInterval + (d.stunPad == null ? 0.15 : d.stunPad));
        }
      }
      st.stunned.forEach(m => { if (!now.has(m) && ctx.unstun) ctx.unstun(m); });
      st.stunned = now;
    }

    function endStorm(st, aborted) {
      const ctx = core.ctx;
      st.stunned.forEach(m => { try { ctx.unstun && ctx.unstun(m); } catch (e) {} });
      st.stunned = new Set();
      if (st.fxh) {
        if (!aborted) return;
        if (core.getDisposed()) st.fxh.cancel();
        else st.fxh.collapse();
      }
    }

    function tickStorms(dt, p) {
      if (!storms.length) return;
      const gone = core.getDisposed() || !p || p.dead;
      for (let i = storms.length - 1; i >= 0; i--) {
        const st = storms[i];
        if (gone) { endStorm(st, true); storms.splice(i, 1); continue; }
        st.t += dt;
        const due = Math.min(Math.floor(st.t / st.d.tickInterval + 1e-6), st.maxTicks);
        while (st.ticks < due) { st.ticks++; stormPulse(st, st.d.tickMult); }
        if (st.t >= st.d.duration - 1e-6) { endStorm(st, false); storms.splice(i, 1); }
      }
    }

    function releaseStorm(s, p, h0, tgt) {
      const ctx = core.ctx, fx = core.getSkillFX();
      const d = s.d, pos = p.wrap.position, fx_ = Math.sin(h0), fz = Math.cos(h0);
      let dist = d.centerDist;
      if (tgt && core.alive(tgt)) dist = Math.min(d.maxCenter, Math.max(d.minCenter, core.planar(tgt.wrap.position, pos)));
      let cx = pos.x, cz = pos.z;
      for (let r = dist; r >= 0; r -= 1) {
        const x = pos.x + fx_ * r, z = pos.z + fz * r;
        if (!ctx.heightAt || ctx.heightAt(x, z) > -0.9) { cx = x; cz = z; break; }
      }
      const gy = ctx.heightAt ? ctx.heightAt(cx, cz) : pos.y;
      const st = {
        x: cx, y: gy, z: cz, d, w: s.w, wid: s.wid, t: 0, ticks: 0,
        maxTicks: Math.floor(d.duration / d.tickInterval + 1e-6),
        stunned: new Set(), fxh: null
      };
      if (fx) {
        st.fxh = fx.storm({ x: cx, y: gy, z: cz, radius: d.radius, duration: d.duration, collapse: d.collapse, shrinkStart: d.shrinkStart, shrinkTo: d.shrinkTo, height: d.height });
      }
      storms.push(st);
      stormPulse(st, d.initialMult);
    }

    function startStorm(p, w, d, slot) {
      const ctx = core.ctx, a = p.anim;
      const tgt = core.nearest(p, d.maxCenter, 140);
      if (core.cfg.autoAim !== false && tgt) core.faceTo(p, tgt.wrap.position.x, tgt.wrap.position.z);
      const h0 = ctx.getHeading();
      if (ctx.skillDash && d.lunge) ctx.skillDash({ distance: d.lunge.distance, duration: d.lunge.duration, iframe: d.lunge.duration });
      const exact = a && d.anim.find(n => a.exact && a.exact(n));
      const clip = exact || (a && d.anim.find(n => a.has(n))) || null;
      const procSpin = d.spin === true || (d.spin !== false && !exact);
      if (clip) a.act(clip, { duration: d.castTime });
      core.logOnce('storm' + (exact ? 'x' : clip ? 'f' : 'n'), '[skill] Cyclone Storm: animation = ' + (exact ? 'exact ' + exact : clip ? 'fallback ' + clip : 'none') + (procSpin ? ' + procedural spin' : ''));
      core.startTimeline(w, d, slot, [{ at: d.releaseAt, fn: (s, pl) => releaseStorm(s, pl, h0, tgt) }], d.castTime, {
        upd: s => { if (procSpin) ctx.setHeading(h0 + Math.PI * 2 * core.easeIO(core.clamp01(s.t / d.spinTime))); }
      });
      return true;
    }

    function burstNow(s, p, f) {
      const ctx = core.ctx, fx = core.getSkillFX();
      const d = s.d, pos = p.wrap.position, cx = pos.x + f.x * d.centerOffset, cz = pos.z + f.z * d.centerOffset;
      const gy = ctx.heightAt ? ctx.heightAt(cx, cz) : pos.y;
      if (fx) fx.radialBurst({ x: cx, y: gy, z: cz, yaw: f.h, radius: d.radius });
      const hit = new Set();
      for (const m of ctx.mobs) {
        if (!core.alive(m) || hit.has(m)) continue;
        const mp = m.wrap.position;
        if (Math.hypot(mp.x - cx, mp.z - cz) > d.radius + 0.6) continue;
        if ((mp.x - pos.x) * f.x + (mp.z - pos.z) * f.z < -d.rearLimit) continue;
        hit.add(m);
        core.hurt(m, core.dmgOf(s.w, d.mult), 'special:x', s.wid);
        if (core.alive(m)) {
          let kx = mp.x - cx, kz = mp.z - cz;
          if (Math.hypot(kx, kz) < 0.5) { kx = f.x; kz = f.z; }
          if (ctx.knock) ctx.knock(m, kx, kz, d.knock.dist, d.knock.dur);
          if (fx) {
            const q = core.mobAt(m);
            fx.hitSpark(q.x, q.y, q.z, 5);
          }
        }
      }
    }

    function startRadialBurst(p, w, d, slot) {
      const fx = core.getSkillFX(), a = p.anim, pos = p.wrap.position;
      if (core.cfg.autoAim !== false) {
        const t = core.nearest(p, d.aimRange, 160);
        if (t) core.faceTo(p, t.wrap.position.x, t.wrap.position.z);
      }
      const f = core.forward2(), crouchOk = !!(a && a.has('crouch'));
      if (crouchOk) a.act('crouch');
      core.pose.target = d.squash;
      if (fx) fx.chargeRing(pos.x, pos.y + 0.1, pos.z, d.crouchTime, 7);
      const rel = a && (d.anim.release.find(n => a.exact && a.exact(n)) || d.anim.release.find(n => a.has(n)));
      core.logOnce('burst' + crouchOk + (rel || ''), '[skill] Slash Burst: crouch clip = ' + (crouchOk ? 'Crouching' : 'missing → procedural squash only') + ', release = ' + (rel || 'none'));
      core.startTimeline(w, d, slot, [
        { at: d.crouchTime, fn: (s, pl) => { core.pose.target = 0; if (rel && pl.anim) pl.anim.act(rel, { duration: d.releaseTime }); } },
        { at: d.crouchTime + d.burstAt, fn: (s, pl) => burstNow(s, pl, f) }
      ], d.crouchTime + d.releaseTime + 0.05);
      return true;
    }

    Combat.registerWeapon('dualAxe', {
      name: 'Dual Axe',
      models: [core.grip('weapon/axe_1handed.gltf', 'handslot.r'), core.grip('weapon/axe_1handed.gltf', 'handslot.l')],
      stats: { damage: 42, range: 4, arc: 150, speed: 1 },
      fx: { color: [0.9, 0.95, 1], life: 0.32, reach: 1.6, base: 0.3 },
      combos: {
        light: {
          loop: true,
          window: 0.8,
          steps: [
            { name: 'ขวากวาดขวา', clip: 'atkHorizontal', clips: ['atkHorizontal', 'atkDiagonal', 'atkDualSlice'], time: 0.78, hitAt: 0.46, gap: 0.14, mult: 1.0, dir: 1, hand: 'r', range: 4, arc: 150, impact: 3, fx: { reach: 1.9, life: 0.32 } },
            { name: 'ซ้ายสวน', clip: 'atkDiagonal', clips: ['atkDiagonal', 'atkHorizontal', 'atkDualSlice'], mirror: true, time: 0.8, hitAt: 0.46, gap: 0.16, mult: 1.25, dir: -1, hand: 'l', range: 4, arc: 160, impact: 3, fx: { reach: 1.9, life: 0.32 } },
            { name: 'ฟาดสองมือ', clip: 'atkChop', clips: ['atk2hChop', 'atkDualChop', 'atkJumpChop', 'atkChop'], time: 1.2, hitAt: 0.58, gap: 0.7, mult: 2.3, dir: 1, hand: 'both', range: 4.6, arc: 200, impact: 6, slam: true, fx: { reach: 2.2, life: 0.4 } }
          ]
        }
      },
      skills: ['light', 'heavy'],
      special: { z: { type: 'stormCyclone' }, x: { type: 'radialBurst' } }
    });

    Combat.registerSpecial('stormCyclone', STORM_DEF, startStorm);
    Combat.registerSpecial('radialBurst', BURST_DEF, startRadialBurst);

    return {
      update: tickStorms,
      onDispose: () => {
        storms.forEach(st => endStorm(st, true));
        storms = [];
      }
    };
  });
}
