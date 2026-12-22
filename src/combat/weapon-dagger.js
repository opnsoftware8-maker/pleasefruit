if (typeof Combat !== 'undefined') {
  Combat.registerModule(core => {
    const SONIC_DEF = {
      name: 'Sonic Dash',
      cooldown: 6,
      cost: 40,
      dash: { distance: 12, duration: 0.26, iframe: 0.26 },
      hitRadius: 1.5,
      aimRange: 14,
      aimArc: 80,
      boomSpacing: 1.5,
      barrage: {
        duration: 0.75,
        tickInterval: 0.125,
        tickMult: 0.8,
        stun: 0.75,
        animCycle: 0.19,
        anim: ['atkHorizontal', 'atkDiagonal', 'atkStab'],
        fxRate: 110
      }
    };

    const BARRAGE_DEF = {
      name: 'Slash Barrage',
      cooldown: 14,
      cost: 120,
      range: 8,
      maxTargets: 6,
      duration: 3,
      hitInterval: 0.25,
      tickMult: 0.5,
      stun: 3.6,
      finalMult: 6,
      finalRadius: 5,
      finisherDelay: 0.4,
      impactDelay: 0.12,
      finisherTail: 0.6,
      animCycle: 0.38,
      anim: ['atkChop', 'atkHorizontal', 'atkDiagonal', 'atkChop'],
      animFinish: ['atkJumpChop', 'atkChop'],
      animFinishTime: 0.75,
      fxRate: 80
    };

    function sonicStep(s, p, x0, z0, x1, z1) {
      if (core.getSpecial() !== s || s.hit) return;
      const ctx = core.ctx, fx = core.getSkillFX(), d = s.d, y = p.wrap.position.y;
      s.travel += Math.hypot(x1 - x0, z1 - z0);
      if (fx) {
        while (s.travel >= s.nextBoom) {
          fx.dashBoom(x1, y, z1, s.dx, s.dz, s.nextBoom === 0 ? 1.25 : 1);
          s.nextBoom += d.boomSpacing;
        }
      }
      let best = null, bt = 2;
      for (const m of ctx.mobs) {
        if (!core.alive(m)) continue;
        const t = core.segCircle(x0, z0, x1, z1, m.wrap.position.x, m.wrap.position.z, d.hitRadius);
        if (t !== null && t < bt) { bt = t; best = m; }
      }
      if (best) {
        s.hit = best;
        if (ctx.cancelDash) ctx.cancelDash();
      }
    }

    function sonicDashEnd(s, p) {
      if (core.getSpecial() !== s || s.phase !== 'dash') return;
      const m = s.hit;
      if (!m || !core.alive(m)) {
        core.finishSpecial(s);
        return;
      }
      const ctx = core.ctx, fx = core.getSkillFX(), b = s.d.barrage, q = core.mobAt(m);
      s.phase = 'lock';
      s.t = 0;
      s.ticks = 0;
      s.maxTicks = Math.floor(b.duration / b.tickInterval + 1e-6);
      s.animT = 0;
      s.animI = 0;
      s.targets = [m];
      core.faceTo(p, q.x, q.z);
      ctx.stun && ctx.stun(m, b.stun);
      if (fx) {
        s.fxh = fx.barrage({ x: q.x, y: q.y, z: q.z, duration: b.duration, rate: b.fxRate, radius: 0.9, lenMin: 3.5, lenMax: 8, flare: 1.0 });
        fx.lockRing(q.x, q.gy + 0.08, q.z, b.duration, 3.2);
        fx.hitSpark(q.x, q.y, q.z, 10);
      }
    }

    function endLock(s) {
      if (core.getSpecial() !== s) return;
      core.ctx.unstun && s.hit && core.ctx.unstun(s.hit);
      if (s.fxh) s.fxh.stop();
      core.finishSpecial(s);
    }

    function updateSonic(s, dt, p) {
      s.t += dt;
      if (s.phase === 'dash') {
        if (s.t > s.d.dash.duration + 0.6) core.abortSpecial();
        return;
      }
      const b = s.d.barrage, m = s.hit, fx = core.getSkillFX();
      if (!core.alive(m)) { endLock(s); return; }
      if ((s.animT -= dt) <= 0) {
        s.animT = b.animCycle;
        core.playClip(p, [b.anim[s.animI++ % b.anim.length]], b.animCycle);
      }
      const due = Math.min(Math.floor(s.t / b.tickInterval + 1e-6), s.maxTicks);
      while (s.ticks < due && core.alive(m)) {
        s.ticks++;
        core.hurt(m, core.dmgOf(s.w, b.tickMult), 'special:z');
        if (fx) {
          const q = core.mobAt(m);
          fx.hitSpark(q.x, q.y, q.z, 3);
        }
      }
      if (!core.alive(m) || s.t >= b.duration - 1e-6) endLock(s);
    }

    function startSonicDash(p, w, d) {
      const ctx = core.ctx;
      if (core.cfg.autoAim !== false) {
        const t = core.nearest(p, d.aimRange, d.aimArc);
        if (t) core.faceTo(p, t.wrap.position.x, t.wrap.position.z);
      }
      const h = ctx.getHeading();
      const s = {
        slot: 'z',
        type: 'z',
        d,
        w,
        wid: core.getWeaponId(),
        phase: 'dash',
        t: 0,
        hit: null,
        dx: Math.sin(h),
        dz: Math.cos(h),
        travel: 0,
        nextBoom: 0,
        ticks: 0,
        update: updateSonic
      };
      core.setSpecial(s);
      const ok = ctx.skillDash({
        distance: d.dash.distance,
        duration: d.dash.duration,
        iframe: d.dash.iframe,
        onStep: (x0, z0, x1, z1) => sonicStep(s, p, x0, z0, x1, z1),
        onEnd: () => sonicDashEnd(s, p)
      });
      if (!ok) {
        core.setSpecial(null);
        return false;
      }
      return true;
    }

    function updateBarrage(s, dt, p) {
      const d = s.d, fx = core.getSkillFX();
      s.t += dt;
      if (s.phase === 'barrage') {
        if ((s.animT -= dt) <= 0) {
          s.animT = d.animCycle;
          core.faceTo(p, s.c.x, s.c.z);
          core.playClip(p, [d.anim[s.animI++ % d.anim.length]], d.animCycle);
        }
        const due = Math.min(Math.floor(s.t / d.hitInterval + 1e-6), s.maxTicks);
        while (s.ticks < due) {
          s.ticks++;
          for (const m of s.targets) {
            if (!core.alive(m)) continue;
            core.hurt(m, core.dmgOf(s.w, d.tickMult), 'special:x');
            if (fx) {
              const q = core.mobAt(m);
              fx.hitSpark(q.x, q.y, q.z, 2);
            }
          }
        }
        if (s.t >= d.duration - 1e-6) {
          s.phase = 'finisher';
          s.ft = 0;
          if (s.fxh) s.fxh.stop();
          core.playClip(p, d.animFinish, d.animFinishTime);
        }
        return;
      }
      s.ft += dt;
      if (!s.fxSent && s.ft >= Math.max(0, d.finisherDelay - d.impactDelay)) {
        s.fxSent = true;
        if (fx) fx.finisher({ x: s.c.x, y: s.c.gy, z: s.c.z }, { impactDelay: d.impactDelay, radius: 1 });
      }
      if (!s.dealt && s.ft >= d.finisherDelay) {
        s.dealt = true;
        const hitSet = new Set(s.targets.filter(core.alive));
        for (const m of core.ctx.mobs) {
          if (core.alive(m) && core.planar(m.wrap.position, s.c) <= d.finalRadius) hitSet.add(m);
        }
        hitSet.forEach(m => core.hurt(m, core.dmgOf(s.w, d.finalMult), 'special:x:final'));
      }
      if (s.ft >= d.finisherDelay + d.finisherTail) core.finishSpecial(s);
    }

    function startBarrage(p, w, d) {
      const ctx = core.ctx, fx = core.getSkillFX(), pos = p.wrap.position;
      const targets = ctx.mobs
        .filter(m => core.alive(m) && m.wrap.isEnabled() && core.planar(m.wrap.position, pos) <= d.range + 0.8)
        .sort((a, b) => core.planar(a.wrap.position, pos) - core.planar(b.wrap.position, pos))
        .slice(0, d.maxTargets);
      const pr = targets[0];
      let c;
      if (pr) {
        const q = core.mobAt(pr);
        c = { x: q.x, y: q.y, z: q.z, gy: q.gy };
      } else {
        const [fx_, fz_] = core.fwd(), R = Math.min(4, d.range * 0.5);
        const x = pos.x + fx_ * R, z = pos.z + fz_ * R;
        const gy = ctx.heightAt ? ctx.heightAt(x, z) : pos.y;
        c = { x, y: gy + 1.1, z, gy };
      }
      core.faceTo(p, c.x, c.z);
      targets.forEach(m => ctx.stun && ctx.stun(m, d.stun));
      const s = {
        slot: 'x',
        type: 'x',
        d,
        w,
        wid: core.getWeaponId(),
        phase: 'barrage',
        t: 0,
        ticks: 0,
        maxTicks: Math.floor(d.duration / d.hitInterval + 1e-6),
        targets,
        c,
        animT: 0,
        animI: 0,
        ft: 0,
        fxSent: false,
        dealt: false,
        update: updateBarrage
      };
      core.setSpecial(s);
      if (fx) {
        s.fxh = fx.barrage({ x: c.x, y: c.y, z: c.z, duration: d.duration, rate: d.fxRate, radius: 1.3, lenMin: 5, lenMax: 11, flare: 1.5 });
        targets.forEach(m => {
          const q = core.mobAt(m);
          fx.lockRing(q.x, q.gy + 0.08, q.z, d.duration + d.finisherDelay, 3.4);
        });
      }
      return true;
    }

    Combat.registerWeapon('dagger', {
      name: 'Dagger',
      model: core.grip('weapon/dagger.gltf'),
      stats: { damage: 10, range: 2.3, arc: 75, speed: 1 },
      fx: { color: [0.55, 0.95, 1], life: 0.2, reach: 1.5, base: 0.3 },
      combos: {
        light: {
          loop: true,
          window: 0.5,
          steps: [
            { name: 'ฟันระดับ', clip: 'atkHorizontal', time: 0.38, hitAt: 0.40, gap: 0.04, mult: 1, dir: 1 },
            { name: 'จามลง', clip: 'atkChop', time: 0.55, hitAt: 0.60, gap: 0.12, mult: 1.4, arc: 95, fx: { reach: 1.8 } },
            { name: 'แทง', clip: 'atkStab', time: 0.36, hitAt: 0.35, gap: 0.05, mult: 1.2, range: 2.9, arc: 40 },
            { name: 'ฟันเฉียงย้อน', clip: 'atkDiagonal', time: 0.46, hitAt: 0.45, gap: 0.22, mult: 1.1, dir: -1 }
          ]
        }
      },
      skills: ['light', 'heavy'],
      special: { z: { type: 'sonicDash' }, x: { type: 'slashBarrage' } }
    });

    Combat.registerSpecial('sonicDash', SONIC_DEF, startSonicDash);
    Combat.registerSpecial('slashBarrage', BARRAGE_DEF, startBarrage);
    return null;
  });
}
