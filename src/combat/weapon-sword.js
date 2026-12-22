if (typeof Combat !== 'undefined') {
  Combat.registerModule(core => {
    const BEAM_DEF = core.deepMerge(core.CAST_DEF, {
      name: 'Piercing Beam',
      cooldown: 8,
      cost: 60,
      length: 26,
      width: 1.5,
      beamSpeed: 120,
      beamMult: 3,
      explosion: { radius: 5.5, mult: 4, delay: 0.06 },
      melee: { anim: ['atkStab', 'atkChop'], time: 0.55, release: 0.3 }
    });

    const CRESCENT_DEF = core.deepMerge(core.CAST_DEF, {
      name: 'Crescent Wave',
      cooldown: 12,
      cost: 100,
      range: 40,
      speed: 30,
      startRadius: 1.2,
      arcDeg: 180,
      mult: 5,
      height: 6.5,
      knock: { dist: 2.2, dur: 0.28 },
      melee: { anim: ['atkHorizontal', 'atkDiagonal'], time: 0.62, release: 0.34 }
    });

    function fireBeam(s, p) {
      const ctx = core.ctx, fx = core.getSkillFX();
      const d = s.d, w = s.w, wid = s.wid, pos = p.wrap.position, f = core.forward2(), L = d.length;
      const ox = pos.x + f.x * 0.8, oz = pos.z + f.z * 0.8, oy = pos.y + 1.3;
      const ex = pos.x + f.x * L, ez = pos.z + f.z * L;
      const gy = ctx.heightAt ? ctx.heightAt(ex, ez) : pos.y;
      if (fx) fx.beam({ x: ox, y: oy, z: oz, yaw: f.h, length: L, speed: d.beamSpeed, width: d.width });
      for (const m of ctx.mobs) {
        if (!core.alive(m)) continue;
        const rx = m.wrap.position.x - pos.x, rz = m.wrap.position.z - pos.z;
        const along = rx * f.x + rz * f.z, perp = Math.abs(rx * f.z - rz * f.x);
        if (along < -0.3 || along > L + 0.8 || perp > d.width + 0.7) continue;
        core.later(Math.max(0, along) / d.beamSpeed, () => {
          core.hurt(m, core.dmgOf(w, d.beamMult), 'special:z', wid);
          if (fx && core.alive(m)) {
            const q = core.mobAt(m);
            fx.hitSpark(q.x, q.y, q.z, 6);
          }
        });
      }
      core.later(L / d.beamSpeed + d.explosion.delay, () => {
        if (fx) fx.explosion(ex, gy, ez, d.explosion.radius);
        for (const m of ctx.mobs) {
          if (core.alive(m) && core.planar(m.wrap.position, { x: ex, z: ez }) <= d.explosion.radius + 0.6) {
            core.hurt(m, core.dmgOf(w, d.explosion.mult), 'special:z:explosion', wid);
          }
        }
      });
    }

    function fireCrescent(s, p) {
      const ctx = core.ctx, fx = core.getSkillFX();
      const d = s.d, w = s.w, wid = s.wid, pos = p.wrap.position, f = core.forward2();
      if (fx) fx.crescent({ x: pos.x, y: pos.y, z: pos.z, yaw: f.h, range: d.range, speed: d.speed, startRadius: d.startRadius, height: d.height });
      const cosHalf = Math.cos(d.arcDeg * Math.PI / 360);
      for (const m of ctx.mobs) {
        if (!core.alive(m)) continue;
        const rx = m.wrap.position.x - pos.x, rz = m.wrap.position.z - pos.z, dist = Math.hypot(rx, rz);
        if (dist > d.range + 0.8) continue;
        if (dist > 0.01 && (rx * f.x + rz * f.z) / dist < cosHalf - 1e-6) continue;
        core.later(Math.max(0, dist - 0.8 - d.startRadius) / d.speed, () => {
          if (!core.alive(m)) return;
          const dx = m.wrap.position.x - pos.x, dz = m.wrap.position.z - pos.z;
          if (core.hurt(m, core.dmgOf(w, d.mult), 'special:x', wid) > 0 && core.alive(m)) {
            ctx.knock && ctx.knock(m, dx, dz, d.knock.dist, d.knock.dur);
            if (fx) {
              const q = core.mobAt(m);
              fx.hitSpark(q.x, q.y, q.z, 8);
            }
          }
        });
      }
    }

    function startBeam(p, w, d, slot) { return core.startCast(p, w, d, slot, fireBeam); }
    function startCrescent(p, w, d, slot) { return core.startCast(p, w, d, slot, fireCrescent); }

    Combat.registerWeapon('sword', {
      name: 'Sword',
      model: core.grip('weapon/sword_1handed.gltf'),
      stats: { damage: 30, range: 3.6, arc: 150, speed: 1 },
      fx: { color: [1, 0.95, 0.75], life: 0.26, reach: 1.45, base: 0.3 },
      combos: {
        light: {
          loop: true,
          window: 0.7,
          steps: [
            { name: 'ฟันระดับ', clip: 'atkHorizontal', time: 0.62, hitAt: 0.45, gap: 0.10, mult: 1, dir: 1 },
            { name: 'จามลง', clip: 'atkChop', time: 0.90, hitAt: 0.62, gap: 0.20, mult: 1.6, range: 3.8, arc: 100, fx: { reach: 1.9, life: 0.3 } },
            { name: 'แทง', clip: 'atkStab', time: 0.58, hitAt: 0.38, gap: 0.08, mult: 1.3, range: 4.6, arc: 45 },
            { name: 'ฟันระดับย้อน', clip: 'atkHorizontal', time: 0.66, hitAt: 0.45, gap: 0.14, mult: 1.1, dir: -1 },
            { name: 'จามหนัก', clip: 'atkChop', time: 1.05, hitAt: 0.60, gap: 0.50, mult: 2.0, range: 3.9, arc: 170, fx: { reach: 2.1, life: 0.34 } }
          ]
        }
      },
      skills: ['light', 'heavy'],
      special: { z: { type: 'piercingBeam' }, x: { type: 'crescentWave' } }
    });

    Combat.registerSpecial('piercingBeam', BEAM_DEF, startBeam);
    Combat.registerSpecial('crescentWave', CRESCENT_DEF, startCrescent);
    return null;
  });
}
