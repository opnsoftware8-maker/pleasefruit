const SkillFX = (() => {
  'use strict';
  let B = null, scene = null, ok = false, glow = null, shakeObs = null, disposeObs = null, dust = null, dustPos = null;
  let O = {};
  const mat = {}, tex = {}, tpl = {};
  const P = { ring: [], streak: [], slash: [], spark: [], shard: [], flare: [] };
  const modules = [];
  const shk = { amp: 0, t: 0, dur: 0.3 };
  const camR = { x: 1, y: 0, z: 0 }, camU = { x: 0, y: 1, z: 0 };
  let tmpV = null, tmpR = null, tmpU = null;

  const rnd = (a, b) => a + Math.random() * (b - a);
  const clamp01 = x => x < 0 ? 0 : x > 1 ? 1 : x;
  const easeOut = k => 1 - (1 - k) * (1 - k);
  const easeOut3 = k => 1 - Math.pow(1 - clamp01(k), 3);
  const easeIn = k => k * k;
  const lerp = (a, b, k) => a + (b - a) * k;
  const rndPick = a => a[(Math.random() * a.length) | 0];
  const take = pool => {
    for (let i = 0; i < pool.length; i++) if (!pool[i].on) return pool[i];
    return null;
  };
  const noop = { setCenter() {}, stop() {}, cancel() {}, collapse() {} };

  function makeTex(name, size, draw) {
    const t = new B.DynamicTexture(name, size, scene, true), c = t.getContext();
    c.fillStyle = '#000';
    c.fillRect(0, 0, size, size);
    draw(c, size);
    t.update();
    return t;
  }

  function makeTexA(name, size, draw) {
    const t = new B.DynamicTexture(name, size, scene, true), c = t.getContext();
    c.clearRect(0, 0, size, size);
    draw(c, size);
    t.hasAlpha = true;
    t.update();
    return t;
  }

  function buildTextures() {
    tex.puff = makeTexA('fxPuff', 128, (c, s) => {
      const g = c.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
      g.addColorStop(0, 'rgba(255,255,255,0.9)');
      g.addColorStop(0.5, 'rgba(255,255,255,0.35)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g;
      c.fillRect(0, 0, s, s);
    });
    tex.soft = makeTex('fxSoft', 128, (c, s) => {
      const g = c.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
      g.addColorStop(0, '#fff');
      g.addColorStop(0.35, 'rgba(255,255,255,.55)');
      g.addColorStop(1, '#000');
      c.fillStyle = g;
      c.fillRect(0, 0, s, s);
    });
    tex.star = makeTex('fxStar', 128, (c, s) => {
      const m = s / 2, g = c.createRadialGradient(m, m, 0, m, m, m * 0.42);
      g.addColorStop(0, '#fff');
      g.addColorStop(1, '#000');
      c.fillStyle = g;
      c.fillRect(0, 0, s, s);
      c.fillStyle = '#fff';
      [[0, 1], [1, 0]].forEach(([a, b]) => {
        c.beginPath();
        c.moveTo(m + a * (m - 2), m + b * (m - 2));
        c.lineTo(m + b * s * 0.035, m + a * s * 0.035);
        c.lineTo(m - a * (m - 2), m - b * (m - 2));
        c.lineTo(m - b * s * 0.035, m - a * s * 0.035);
        c.closePath();
        c.fill();
      });
    });
  }

  function addMat(name, r, g, b, texture) {
    const m = new B.StandardMaterial(name, scene);
    m.disableLighting = true;
    m.backFaceCulling = false;
    m.diffuseColor = B.Color3.Black();
    m.specularColor = B.Color3.Black();
    m.emissiveColor = texture ? B.Color3.Black() : new B.Color3(r, g, b);
    if (texture) m.emissiveTexture = texture;
    m.alphaMode = B.Engine.ALPHA_ADD;
    m.alpha = 0.999;
    m.disableDepthWrite = true;
    m.fogEnabled = false;
    return m;
  }

  function buildMaterials() {
    mat.white = addMat('fxWhite', 1, 1, 1);
    mat.silver = addMat('fxSilver', 0.72, 0.86, 1);
    mat.cyan = addMat('fxCyan', 0.3, 0.9, 1);
    mat.violet = addMat('fxViolet', 0.8, 0.45, 1);
    mat.blue = addMat('fxBlue', 0.35, 0.6, 1);
    mat.ice = addMat('fxIce', 0.82, 0.96, 1);
    mat.steel = addMat('fxSteel', 0.68, 0.71, 0.77);
    mat.dark = addMat('fxDark', 0.05, 0.05, 0.07);
    mat.dark.alphaMode = B.Engine.ALPHA_COMBINE;
    mat.dark.alpha = 0.99;
    mat.chunk = new B.StandardMaterial('fxChunk', scene);
    mat.chunk.disableLighting = true;
    mat.chunk.diffuseColor = B.Color3.Black();
    mat.chunk.specularColor = B.Color3.Black();
    mat.chunk.emissiveColor = new B.Color3(0.2, 0.19, 0.18);
    mat.chunk.fogEnabled = false;
    mat.star = addMat('fxStarM', 1, 1, 1, tex.star);
    mat.soft = addMat('fxSoftM', 1, 1, 1, tex.soft);
  }

  function buildGlow() {
    const existing = scene.effectLayers && scene.effectLayers.find(l => l.getClassName && l.getClassName() === 'GlowLayer');
    if (existing || O.glow === false) return;
    glow = new B.GlowLayer('skillGlow', scene, { mainTextureRatio: 0.4, blurKernelSize: 32 });
    glow.intensity = O.glowIntensity;
    glow.isEnabled = false;
  }

  function prep(m, material) {
    m.material = material;
    m.isPickable = false;
    m.isVisible = false;
    m.alwaysSelectAsActiveMesh = true;
    m.receiveShadows = false;
    if (glow) glow.addIncludedOnlyMesh(m);
    return m;
  }

  function clone(t, name) {
    const m = t.clone(name);
    m.isVisible = false;
    if (glow) glow.addIncludedOnlyMesh(m);
    return m;
  }

  function buildPools() {
    const M = B.MeshBuilder;
    tpl.ring = prep(M.CreateTorus('fxRingT', { diameter: 1, thickness: 0.03, tessellation: 56 }, scene), mat.white);
    tpl.box = prep(M.CreateBox('fxBoxT', { size: 1 }, scene), mat.white);
    tpl.quad = prep(M.CreatePlane('fxQuadT', { size: 1 }, scene), mat.star);
    tpl.shard = prep(M.CreateCylinder('fxShardT', { height: 1, diameterTop: 0, diameterBottom: 0.2, tessellation: 4 }, scene), mat.white);
    tpl.sphere = prep(M.CreateSphere('fxSphereT', { diameter: 1, segments: 18 }, scene), mat.white);
    for (let i = 0; i < (O.maxRings || 30); i++) P.ring.push({ on: false, mesh: clone(tpl.ring, 'fxRing' + i) });
    for (let i = 0; i < (O.maxStreaks || 44); i++) P.streak.push({ on: false, mesh: clone(tpl.box, 'fxStreak' + i) });
    for (let i = 0; i < (O.maxSlashes || 26); i++) {
      const core = clone(tpl.box, 'fxSlash' + i), halo = clone(tpl.box, 'fxSlashH' + i);
      halo.material = mat.silver;
      halo.parent = core;
      halo.scaling.set(3.4, 3.4, 1);
      halo.isVisible = false;
      P.slash.push({ on: false, mesh: core, halo });
    }
    for (let i = 0; i < (O.maxSparks || 110); i++) {
      const m = clone(tpl.quad, 'fxSpark' + i);
      m.billboardMode = B.Mesh.BILLBOARDMODE_ALL;
      P.spark.push({ on: false, mesh: m });
    }
    for (let i = 0; i < 6; i++) {
      const m = clone(tpl.quad, 'fxFlare' + i);
      m.billboardMode = B.Mesh.BILLBOARDMODE_ALL;
      m.material = mat.soft;
      P.flare.push({ on: false, mesh: m });
    }
    for (let i = 0; i < (O.maxShards || 20); i++) P.shard.push({ on: false, mesh: clone(tpl.shard, 'fxShard' + i) });
    [P.ring, P.streak, P.spark, P.flare, P.shard].forEach(a => a.forEach(e => { e.mesh.isVisible = false; }));
    P.slash.forEach(e => { e.mesh.isVisible = false; e.halo.isVisible = false; });
  }

  function buildDust() {
    try {
      dustPos = new B.Vector3();
      const ps = new B.ParticleSystem('skillDust', 200, scene);
      ps.particleTexture = tex.soft;
      ps.emitter = dustPos;
      ps.minEmitBox = new B.Vector3(-0.7, 0, -0.7);
      ps.maxEmitBox = new B.Vector3(0.7, 0.15, 0.7);
      ps.direction1 = new B.Vector3(-1, 0.4, -1);
      ps.direction2 = new B.Vector3(1, 1.6, 1);
      ps.minEmitPower = 2;
      ps.maxEmitPower = 7;
      ps.minLifeTime = 0.3;
      ps.maxLifeTime = 0.8;
      ps.minSize = 0.6;
      ps.maxSize = 1.9;
      ps.color1 = new B.Color4(1, 1, 1, 0.55);
      ps.color2 = new B.Color4(0.8, 0.9, 1, 0.4);
      ps.colorDead = new B.Color4(1, 1, 1, 0);
      ps.gravity = new B.Vector3(0, -2.5, 0);
      ps.emitRate = 0;
      ps.blendMode = B.ParticleSystem.BLENDMODE_ADD;
      ps.start();
      dust = ps;
    } catch (e) {
      dust = null;
      console.warn('[skill-fx] dust particles unavailable', e);
    }
  }

  function dustAt(x, y, z, n) {
    if (!dust) return;
    dustPos.set(x, y, z);
    dust.manualEmitCount = Math.max(0, dust.manualEmitCount) + n;
  }

  function ringSpawn(o) {
    const e = take(P.ring);
    if (!e) return null;
    const m = e.mesh;
    e.on = true;
    e.t = 0;
    e.life = o.life || 0.4;
    e.s0 = o.s0;
    e.s1 = o.s1;
    e.v = o.v == null ? 1 : o.v;
    e.vx = o.vx || 0;
    e.vy = o.vy || 0;
    e.vz = o.vz || 0;
    e.pulse = o.pulse || 0;
    e.hold = o.hold || 0;
    m.material = o.mat || mat.white;
    m.position.set(o.x, o.y, o.z);
    if (o.flat) m.rotation.set(o.tilt || 0, 0, (o.tilt || 0) * 0.6);
    else m.rotation.set(Math.PI / 2, o.yaw || 0, 0);
    m.scaling.setAll(o.s0);
    m.visibility = e.v;
    m.isVisible = true;
    return e;
  }

  function streakSpawn(x, y, z, yaw, len, speed, life, thick) {
    const e = take(P.streak);
    if (!e) return;
    const m = e.mesh;
    e.on = true;
    e.t = 0;
    e.life = life;
    e.len = len;
    e.vx = Math.sin(yaw) * speed;
    e.vz = Math.cos(yaw) * speed;
    m.position.set(x, y, z);
    m.rotation.set(0, yaw, 0);
    m.scaling.set(thick, thick, len);
    m.visibility = 1;
    m.isVisible = true;
  }

  function slashSpawn(cx, cy, cz, o) {
    const e = take(P.slash);
    if (!e) return;
    let dx, dy, dz;
    if (Math.random() < 0.72) {
      const a = Math.random() * Math.PI, ca = Math.cos(a), sa = Math.sin(a);
      dx = camR.x * ca + camU.x * sa;
      dy = camR.y * ca + camU.y * sa;
      dz = camR.z * ca + camU.z * sa;
    } else {
      dx = rnd(-1, 1);
      dy = rnd(-1, 1);
      dz = rnd(-1, 1);
    }
    const l = Math.hypot(dx, dy, dz) || 1;
    dx /= l; dy /= l; dz /= l;
    const px = cx + rnd(-1, 1) * o.radius;
    const py = cy + rnd(-1, 1) * o.radius * 0.7;
    const pz = cz + rnd(-1, 1) * o.radius;
    const m = e.mesh;
    m.position.set(px, py, pz);
    tmpV.set(px + dx, py + dy, pz + dz);
    m.lookAt(tmpV);
    e.on = true;
    e.t = 0;
    e.life = rnd(0.11, 0.2);
    e.len = rnd(o.lenMin, o.lenMax);
    e.thick = rnd(0.045, 0.085);
    m.scaling.set(e.thick, e.thick, 0.01);
    m.visibility = 1;
    m.isVisible = true;
    e.halo.visibility = 0.4;
    e.halo.isVisible = true;
  }

  function sparkSpawn(x, y, z, vx, vy, vz, size, life, grav) {
    const e = take(P.spark);
    if (!e) return;
    const m = e.mesh;
    e.on = true;
    e.t = 0;
    e.life = life;
    e.vx = vx;
    e.vy = vy;
    e.vz = vz;
    e.size = size;
    e.grav = grav || 0;
    m.position.set(x, y, z);
    m.scaling.setAll(size);
    m.visibility = 1;
    m.isVisible = true;
  }

  function burstSparks(x, y, z, n, speed, size, life, grav, up) {
    for (let i = 0; i < n; i++) {
      const a = rnd(0, 6.283), u = rnd(-0.3, 1) * (up || 0.6), s = rnd(0.4, 1) * speed;
      sparkSpawn(x, y, z, Math.cos(a) * s, u * s, Math.sin(a) * s, rnd(0.5, 1) * size, rnd(0.6, 1) * life, grav);
    }
  }

  function shardSpawn(x, y, z, vx, vy, vz, len, life) {
    const e = take(P.shard);
    if (!e) return;
    const m = e.mesh;
    e.on = true;
    e.t = 0;
    e.life = life;
    e.vx = vx;
    e.vy = vy;
    e.vz = vz;
    e.len = len;
    e.sx = rnd(-14, 14);
    e.sz = rnd(-14, 14);
    m.position.set(x, y, z);
    m.rotation.set(rnd(0, 6), rnd(0, 6), rnd(0, 6));
    m.scaling.set(1, len, 1);
    m.visibility = 1;
    m.isVisible = true;
  }

  function flareSpawn(x, y, z, s0, s1, life, v) {
    const e = take(P.flare);
    if (!e) return;
    const m = e.mesh;
    e.on = true;
    e.t = 0;
    e.life = life;
    e.s0 = s0;
    e.s1 = s1;
    e.v = v;
    m.position.set(x, y, z);
    m.scaling.setAll(s0);
    m.visibility = v;
    m.isVisible = true;
  }

  function shake(amp, dur, onlyIfIdle) {
    if (O.shake === false) return;
    if (onlyIfIdle && shk.t > 0) return;
    shk.amp = amp;
    shk.t = shk.dur = dur;
  }

  function hitSpark(x, y, z, n) {
    if (!ok) return;
    flareSpawn(x, y, z, 0.8, 2.2, 0.16, 0.9);
    burstSparks(x, y, z, Math.min(n || 4, 12), 7, 0.3, 0.35, -7, 0.8);
  }

  function camBasis() {
    const cam = scene.activeCamera;
    if (!cam) return;
    try {
      cam.getDirectionToRef(B.Axis.X, tmpR);
      cam.getDirectionToRef(B.Axis.Y, tmpU);
      camR.x = tmpR.x; camR.y = tmpR.y; camR.z = tmpR.z;
      camU.x = tmpU.x; camU.y = tmpU.y; camU.z = tmpU.z;
    } catch (e) {}
  }

  function updPools(dt) {
    let n = 0;
    for (const e of P.ring) if (e.on) {
      n++; e.t += dt;
      const k = e.t / e.life, m = e.mesh;
      if (k >= 1) { e.on = false; m.isVisible = false; continue; }
      let s = e.s0 + (e.s1 - e.s0) * easeOut(k);
      if (e.pulse) s *= 1 + e.pulse * Math.sin(e.t * 20);
      m.scaling.setAll(s);
      m.position.x += e.vx * dt; m.position.y += e.vy * dt; m.position.z += e.vz * dt;
      m.visibility = e.v * (e.hold && k < e.hold ? 1 : e.hold ? 1 - (k - e.hold) / (1 - e.hold) : Math.pow(1 - k, 1.4));
    }
    for (const e of P.streak) if (e.on) {
      n++; e.t += dt;
      const k = e.t / e.life, m = e.mesh;
      if (k >= 1) { e.on = false; m.isVisible = false; continue; }
      m.position.x += e.vx * dt; m.position.z += e.vz * dt;
      m.visibility = 1 - k * k;
    }
    for (const e of P.slash) if (e.on) {
      n++; e.t += dt;
      const k = e.t / e.life, m = e.mesh;
      if (k >= 1) { e.on = false; m.isVisible = false; e.halo.isVisible = false; continue; }
      const grow = easeOut3(k / 0.3), v = k < 0.3 ? 1 : 1 - (k - 0.3) / 0.7;
      m.scaling.z = e.len * grow;
      m.visibility = v;
      e.halo.visibility = 0.4 * v;
    }
    for (const e of P.spark) if (e.on) {
      n++; e.t += dt;
      const k = e.t / e.life, m = e.mesh;
      if (k >= 1) { e.on = false; m.isVisible = false; continue; }
      e.vy += e.grav * dt;
      m.position.x += e.vx * dt; m.position.y += e.vy * dt; m.position.z += e.vz * dt;
      m.scaling.setAll(e.size * (1 - k * 0.6));
      m.visibility = 1 - k;
    }
    for (const e of P.shard) if (e.on) {
      n++; e.t += dt;
      const k = e.t / e.life, m = e.mesh;
      if (k >= 1) { e.on = false; m.isVisible = false; continue; }
      e.vy -= 22 * dt;
      m.position.x += e.vx * dt; m.position.y += e.vy * dt; m.position.z += e.vz * dt;
      m.rotation.x += e.sx * dt; m.rotation.z += e.sz * dt;
      m.visibility = k < 0.6 ? 1 : 1 - (k - 0.6) / 0.4;
    }
    for (const e of P.flare) if (e.on) {
      n++; e.t += dt;
      const k = e.t / e.life, m = e.mesh;
      if (k >= 1) { e.on = false; m.isVisible = false; continue; }
      m.scaling.setAll(e.s0 + (e.s1 - e.s0) * easeOut(k));
      m.visibility = e.v * (1 - k);
    }
    return n;
  }

  function applyShake() {
    if (shk.t <= 0 || O.shake === false || !scene) return;
    const cam = scene.activeCamera;
    if (!cam) return;
    const q = shk.t / shk.dur, a = shk.amp * q;
    cam.position.x += rnd(-a, a);
    cam.position.y += rnd(-a, a) * 0.7;
    shk.t -= Math.max(0.001, scene.getEngine().getDeltaTime() / 1000);
  }

  const core = {
    get B() { return B; },
    get scene() { return scene; },
    get ok() { return ok; },
    get O() { return O; },
    get glow() { return glow; },
    mat,
    tex,
    tpl,
    P,
    rnd,
    clamp01,
    easeOut,
    easeOut3,
    easeIn,
    lerp,
    rndPick,
    take,
    noop,
    prep,
    clone,
    ringSpawn,
    streakSpawn,
    slashSpawn,
    sparkSpawn,
    burstSparks,
    shardSpawn,
    flareSpawn,
    dustAt,
    shake
  };

  const api = {
    init,
    update,
    hitSpark,
    cancelAll,
    dispose,
    registerModule,
    get ready() { return ok; }
  };

  function registerModule(modFactory) {
    const mod = modFactory(core);
    modules.push(mod);
    if (mod.api) Object.assign(api, mod.api);
    if (ok && mod.init) mod.init();
  }

  function init(sc, opts) {
    if (ok && scene === sc) return true;
    if (typeof BABYLON === 'undefined' || !sc) return false;
    dispose();
    B = BABYLON;
    scene = sc;
    O = Object.assign({ glow: true, glowIntensity: 1.0, shake: true }, opts || {});
    try {
      tmpV = new B.Vector3();
      tmpR = new B.Vector3();
      tmpU = new B.Vector3();
      buildTextures();
      buildMaterials();
      buildGlow();
      buildPools();
      buildDust();
      modules.forEach(m => { if (m.init) m.init(); });
      shakeObs = scene.onBeforeRenderObservable.add(applyShake);
      disposeObs = scene.onDisposeObservable.add(() => { ok = false; });
      ok = true;
    } catch (e) {
      console.warn('[skill-fx] init failed — สกิลยังใช้ได้แต่ไม่มีภาพ', e);
      try { dispose(); } catch (_) {}
      ok = false;
    }
    return ok;
  }

  function cancelAll() {
    for (const k in P) P[k].forEach(e => { e.on = false; e.mesh.isVisible = false; if (e.halo) e.halo.isVisible = false; });
    modules.forEach(m => { if (m.cancelAll) m.cancelAll(); });
    if (glow) glow.isEnabled = false;
    shk.t = 0;
  }

  function update(dt) {
    if (!ok || !scene || scene.isDisposed) return;
    dt = Math.min(dt, 0.05);
    camBasis();
    let active = updPools(dt);
    modules.forEach(m => { if (m.update) active += m.update(dt) || 0; });
    if (glow) glow.isEnabled = active > 0;
  }

  function dispose() {
    try {
      if (scene && !scene.isDisposed) {
        if (shakeObs) scene.onBeforeRenderObservable.remove(shakeObs);
        if (disposeObs) scene.onDisposeObservable.remove(disposeObs);
        modules.forEach(m => { if (m.dispose) m.dispose(); });
        for (const k in P) P[k].forEach(e => { if (e.halo) e.halo.dispose(); e.mesh.dispose(); });
        [tpl.ring, tpl.box, tpl.quad, tpl.shard, tpl.sphere].forEach(m => m && m.dispose());
        Object.values(mat).forEach(m => m.dispose());
        Object.values(tex).forEach(t => t.dispose());
        if (dust) dust.dispose();
        if (glow) glow.dispose();
      }
    } catch (e) {
      console.warn('[skill-fx] dispose', e);
    }
    for (const k in P) P[k].length = 0;
    modules.forEach(m => { if (m.reset) m.reset(); });
    glow = dust = dustPos = shakeObs = disposeObs = null;
    ok = false;
    scene = null;
    Object.keys(mat).forEach(k => delete mat[k]);
    Object.keys(tex).forEach(k => delete tex[k]);
    Object.keys(tpl).forEach(k => delete tpl[k]);
  }

  return api;
})();
