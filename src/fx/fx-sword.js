if (typeof SkillFX !== 'undefined') {
  SkillFX.registerModule(core => {
    const bm = {
      on: false, t: 0, x: 0, y: 0, z: 0, dx: 0, dz: 1, yaw: 0,
      L: 20, speed: 100, w: 1.5, ringT: 0, tipT: 0,
      core: null, mid: null, outer: null
    };
    const ex = { on: false, t: 0, x: 0, y: 0, z: 0, R: 5, core: null, shell: null };
    const cw = {
      on: false, t: 0, x: 0, y: 0, z: 0, yaw: 0,
      range: 40, speed: 30, r0: 1.2, h: 6.5, dustT: 0, waves: []
    };
    let crescentTpl = null;

    function buildCrescent() {
      const { B, scene } = core;
      const N = 48, pos = [], col = [], idx = [];
      for (let i = 0; i <= N; i++) {
        const u = i / N, th = (u - 0.5) * Math.PI, sx = Math.sin(th), cz = Math.cos(th), sn = Math.sin(Math.PI * u);
        const up = Math.pow(sn, 0.55), lo = up * (1 - 0.62 * sn);
        pos.push(sx, up, cz, sx, (up + lo) / 2, cz, sx, lo, cz);
        col.push(1, 1, 1, 1, 1, 1, 1, 0.16, 1, 1, 1, 0.9);
      }
      for (let i = 0; i < N; i++) {
        for (let r = 0; r < 2; r++) {
          const a = i * 3 + r, b = (i + 1) * 3 + r;
          idx.push(a, b, b + 1, a, b + 1, a + 1);
        }
      }
      const m = new B.Mesh('fxCrescentT', scene), vd = new B.VertexData();
      vd.positions = pos;
      vd.indices = idx;
      vd.colors = col;
      vd.applyToMesh(m);
      m.hasVertexAlpha = true;
      return m;
    }

    function init() {
      const { B, scene, mat, tpl, prep, clone } = core;
      const cylB = (n, m2) => prep(B.MeshBuilder.CreateCylinder(n, { height: 1, diameter: 1, tessellation: 14 }, scene), m2);
      bm.core = cylB('fxBeamCore', mat.white);
      bm.mid = cylB('fxBeamMid', mat.cyan);
      bm.outer = cylB('fxBeamOut', mat.violet);
      ex.core = clone(tpl.sphere, 'fxExCore');
      ex.shell = clone(tpl.sphere, 'fxExShell');
      ex.shell.material = mat.ice;
      crescentTpl = prep(buildCrescent(), mat.ice);
      [[mat.ice, 0, 1, 0.95], [mat.cyan, 0.09, 0.82, 0.85], [mat.blue, 0.18, 0.62, 0.75]].forEach(([mt, delay, hMul, v0], i) => {
        const m = clone(crescentTpl, 'fxWave' + i);
        m.material = mt;
        m.hasVertexAlpha = true;
        cw.waves.push({ mesh: m, delay, hMul, v0 });
      });
    }

    function beam(o) {
      if (!core.ok) return;
      const { mat, flareSpawn, ringSpawn, burstSparks, shake } = core;
      Object.assign(bm, {
        on: true, t: 0, x: o.x, y: o.y, z: o.z, yaw: o.yaw,
        dx: Math.sin(o.yaw), dz: Math.cos(o.yaw),
        L: o.length, speed: o.speed, w: o.width, ringT: 0, tipT: 0
      });
      [bm.core, bm.mid, bm.outer].forEach(m => {
        m.rotation.set(Math.PI / 2, o.yaw, 0);
        m.isVisible = true;
      });
      flareSpawn(o.x, o.y, o.z, 1.5, 5, 0.3, 1);
      ringSpawn({ x: o.x + bm.dx * 0.6, y: o.y, z: o.z + bm.dz * 0.6, yaw: o.yaw, s0: 0.8, s1: 4.2, life: 0.35, v: 1, vx: bm.dx * 8, vz: bm.dz * 8, mat: mat.cyan });
      burstSparks(o.x, o.y, o.z, 10, 8, 0.3, 0.3, 0, 0.8);
      shake(0.12, 0.25, true);
    }

    function explosion(x, y, z, R) {
      if (!core.ok) return;
      const { mat, rnd, ringSpawn, flareSpawn, shardSpawn, burstSparks, dustAt, shake } = core;
      Object.assign(ex, { on: true, t: 0, x, y, z, R });
      ex.core.isVisible = true;
      ex.shell.isVisible = true;
      ringSpawn({ x, y: y + 0.25, z, flat: true, s0: 2, s1: R * 3.4, life: 0.65, v: 1, mat: mat.cyan });
      ringSpawn({ x, y: y + 0.3, z, flat: true, s0: 1.5, s1: R * 2.3, life: 0.5, v: 1, mat: mat.white });
      [[0.9, 2.8, 0.8, mat.ice, 0.06], [2.3, 2.2, 0.7, mat.cyan, -0.05], [3.8, 1.6, 0.6, mat.white, 0.04]].forEach(([h, k, life, mt, tilt]) =>
        ringSpawn({ x, y: y + h * (R / 5.5), z, flat: true, tilt, s0: R * 0.7, s1: R * k, life, v: 0.9, mat: mt }));
      flareSpawn(x, y + R * 0.6, z, R * 1.4, R * 4.5, 0.45, 1);
      for (let i = 0; i < 12; i++) {
        const a = rnd(0, 6.283), sp = rnd(6, 14);
        shardSpawn(x, y + 0.4, z, Math.cos(a) * sp, rnd(6, 13), Math.sin(a) * sp, rnd(0.7, 1.7), rnd(0.55, 0.9));
      }
      burstSparks(x, y + 0.5, z, 30, 14, 0.4, 0.8, -8, 1);
      dustAt(x, y + 0.2, z, 45);
      shake(0.35, 0.5, false);
    }

    function crescent(o) {
      if (!core.ok) return;
      const { mat, flareSpawn, ringSpawn, shake } = core;
      Object.assign(cw, {
        on: true, t: 0, x: o.x, y: o.y + 0.05, z: o.z, yaw: o.yaw,
        range: o.range, speed: o.speed, r0: o.startRadius || 1.2, h: o.height || 6.5, dustT: 0
      });
      cw.waves.forEach(w => { w.mesh.isVisible = false; });
      flareSpawn(o.x + Math.sin(o.yaw) * 1.5, o.y + 1.2, o.z + Math.cos(o.yaw) * 1.5, 1.5, 6, 0.3, 1);
      ringSpawn({ x: o.x, y: o.y + 0.15, z: o.z, flat: true, s0: 2, s1: 9, life: 0.4, v: 0.9, mat: mat.ice });
      shake(0.2, 0.35, false);
    }

    function setCyl(m, dia, len, cx, cy, cz, vis) {
      m.position.set(cx, cy, cz);
      m.scaling.set(dia, Math.max(0.01, len), dia);
      m.visibility = vis;
    }

    function updBeam(dt) {
      if (!bm.on) return 0;
      const { mat, rnd, clamp01, sparkSpawn, ringSpawn, flareSpawn } = core;
      bm.t += dt;
      const full = bm.L / bm.speed, HOLD = 0.32, FADE = 0.35, age = bm.t - full;
      if (age > HOLD + FADE) {
        bm.on = false;
        [bm.core, bm.mid, bm.outer].forEach(m => { m.isVisible = false; });
        return 0;
      }
      const k = age > HOLD ? clamp01((age - HOLD) / FADE) : 0;
      const a = 1 - k * k, wv = 1 - 0.7 * k, pulse = 1 + 0.12 * Math.sin(bm.t * 60);
      const len = Math.min(bm.L, bm.speed * bm.t), cx = bm.x + bm.dx * len / 2, cz = bm.z + bm.dz * len / 2;
      setCyl(bm.core, 0.35 * bm.w * wv * pulse, len, cx, bm.y, cz, a);
      setCyl(bm.mid, 0.9 * bm.w * wv, len, cx, bm.y, cz, 0.55 * a);
      setCyl(bm.outer, 1.7 * bm.w * wv, len, cx, bm.y, cz, 0.22 * a);
      const rx = bm.dz, rz = -bm.dx;
      for (let i = 0; i < 4; i++) {
        const u = rnd(0, len), ang = u * 0.7 - bm.t * 38 + (i & 1) * Math.PI, r = bm.w * rnd(0.9, 1.5) * wv;
        sparkSpawn(bm.x + bm.dx * u + rx * Math.cos(ang) * r, bm.y + Math.sin(ang) * r, bm.z + bm.dz * u + rz * Math.cos(ang) * r, bm.dx * 6, 0, bm.dz * 6, 0.38, 0.14, 0);
      }
      if (age < HOLD && (bm.ringT -= dt) <= 0) {
        bm.ringT = 0.03;
        const u = rnd(0.05, 1) * len;
        const mt = [mat.cyan, mat.violet, mat.white, mat.blue][(Math.random() * 4) | 0];
        ringSpawn({ x: bm.x + bm.dx * u, y: bm.y, z: bm.z + bm.dz * u, yaw: bm.yaw, s0: 1.2, s1: rnd(3.5, 6.2), life: 0.38, v: 0.9, vx: bm.dx * 10, vz: bm.dz * 10, mat: mt });
      }
      if ((bm.tipT -= dt) <= 0 && len < bm.L + 0.1) {
        bm.tipT = 0.05;
        flareSpawn(bm.x + bm.dx * len, bm.y, bm.z + bm.dz * len, 1.4, 3.6, 0.15, 1);
      }
      return 1;
    }

    function updEx(dt) {
      if (!ex.on) return 0;
      const { easeOut3, clamp01 } = core;
      ex.t += dt;
      const t = ex.t;
      if (t > 0.85) {
        ex.on = false;
        ex.core.isVisible = ex.shell.isVisible = false;
        return 0;
      }
      const s = ex.R * easeOut3(t / 0.16), f = clamp01((t - 0.3) / 0.55), cy = ex.y + s * 0.7;
      ex.core.position.set(ex.x, cy, ex.z);
      ex.core.scaling.setAll(Math.max(0.01, 1.6 * s));
      ex.core.visibility = 0.92 * (1 - Math.pow(f, 1.5));
      ex.shell.position.set(ex.x, cy, ex.z);
      ex.shell.scaling.setAll(Math.max(0.01, 2.1 * s));
      ex.shell.visibility = 0.38 * (1 - f);
      return 1;
    }

    function updWaves(dt) {
      if (!cw.on) return 0;
      const { rnd, easeOut, sparkSpawn, dustAt, shardSpawn } = core;
      cw.t += dt;
      let live = 0;
      for (const w of cw.waves) {
        const tt = cw.t - w.delay, m = w.mesh;
        if (tt < 0) { live++; continue; }
        const r = cw.r0 + cw.speed * tt;
        if (r >= cw.range) { m.isVisible = false; continue; }
        live++;
        const hh = cw.h * w.hMul * (0.55 + 0.45 * easeOut(Math.min(1, tt / 0.25))) * (1 + 0.5 * r / cw.range);
        const fout = r > cw.range * 0.7 ? 1 - (r - cw.range * 0.7) / (cw.range * 0.3) : 1;
        m.position.set(cw.x, cw.y, cw.z);
        m.rotation.y = cw.yaw;
        m.scaling.set(r, hh, r);
        m.visibility = w.v0 * Math.min(1, tt / 0.06) * Math.max(0, fout);
        m.isVisible = true;
      }
      const tt = cw.t - cw.waves[0].delay;
      if (tt >= 0) {
        const r = cw.r0 + cw.speed * tt;
        if (r < cw.range) {
          for (let i = 0; i < 4; i++) {
            const a = cw.yaw + rnd(-1.45, 1.45), sx = Math.sin(a), cz = Math.cos(a);
            sparkSpawn(cw.x + sx * r, cw.y + rnd(0.1, 2.2), cw.z + cz * r, sx * 9, rnd(1, 4), cz * 9, rnd(0.3, 0.55), 0.3, -6);
          }
          if ((cw.dustT -= dt) <= 0) {
            cw.dustT = 0.06;
            const a = cw.yaw + rnd(-1.4, 1.4);
            dustAt(cw.x + Math.sin(a) * r, cw.y + 0.2, cw.z + Math.cos(a) * r, 3);
            const b = cw.yaw + rnd(-1.3, 1.3);
            shardSpawn(cw.x + Math.sin(b) * r, cw.y + 0.3, cw.z + Math.cos(b) * r, Math.sin(b) * 8, rnd(4, 9), Math.cos(b) * 8, rnd(0.6, 1.4), 0.5);
          }
        }
      }
      if (!live) cw.on = false;
      return live ? 1 : 0;
    }

    function update(dt) {
      return updBeam(dt) + updEx(dt) + updWaves(dt);
    }

    function cancelAll() {
      bm.on = ex.on = cw.on = false;
      [bm.core, bm.mid, bm.outer, ex.core, ex.shell].forEach(m => { if (m) m.isVisible = false; });
      cw.waves.forEach(w => { w.mesh.isVisible = false; });
    }

    function dispose() {
      cw.waves.forEach(w => w.mesh.dispose());
      [bm.core, bm.mid, bm.outer, ex.core, ex.shell, crescentTpl].forEach(m => m && m.dispose());
    }

    function reset() {
      bm.on = ex.on = cw.on = false;
      bm.core = bm.mid = bm.outer = ex.core = ex.shell = crescentTpl = null;
      cw.waves.length = 0;
    }

    return {
      init,
      update,
      cancelAll,
      dispose,
      reset,
      api: { beam, explosion, crescent }
    };
  });
}
