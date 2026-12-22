if (typeof BABYLON === 'undefined') {
  const l = document.getElementById('log');
  if (l) { l.style.display = 'block'; l.textContent += 'โหลด Babylon.js ไม่สำเร็จ — กรุณารีเฟรชหน้าเว็บ\n'; }
  const ld = document.getElementById('load');
  if (ld) ld.style.display = 'none';
  throw new Error('BABYLON is not loaded');
}
const B = BABYLON;
const $ = id => document.getElementById(id);
const log = m => { const l = $('log'); if (l) { l.style.display = 'block'; l.textContent += m + '\n'; } };
const _HP = (typeof Health !== 'undefined' ? Health : null) || (log('ไม่พบระบบ Health — ตรวจ <script> ใน index.html (ต้องมาก่อน game.js)'), null);
const Cb = (typeof Combat !== 'undefined' ? Combat : null) || (log('ไม่พบระบบ Combat — ตรวจ <script> ใน index.html (ต้องมาก่อน game.js)'), null);
const Hx = _HP || { init() {}, register() {}, update() {}, damage() {} };

const canvasEl = $('c');
let engine;
try {
  try {
    engine = new B.Engine(canvasEl, false, { stencil: false, alpha: false, failIfMajorPerformanceCaveat: false });
  } catch (_) {
    engine = new B.Engine(canvasEl, false, { stencil: false, alpha: false, failIfMajorPerformanceCaveat: false, disableWebGL2Support: true });
  }
} catch (err) {
  log('ไม่สามารถเปิด WebGL ได้: ' + (err && err.message ? err.message : err));
  const ld = $('load');
  if (ld) ld.style.display = 'none';
  throw err;
}
if (canvasEl) {
  canvasEl.addEventListener('webglcontextlost', e => { e.preventDefault(); log('WebGL context lost — กำลังกู้คืน...'); });
}
engine.setHardwareScalingLevel((typeof CFG !== 'undefined' && CFG.scale) || 1);
const scene = new B.Scene(engine);

scene.clearColor = new B.Color4(0.38, 0.27, 0.39, 1);
scene.skipPointerMovePicking = true;
scene.autoClearDepthAndStencil = true;

try {
  if (typeof SunsetSky !== 'undefined') {
    SunsetSky.create(scene, B, typeof LIGHTING_CONFIG !== 'undefined' ? LIGHTING_CONFIG : {});
  }
} catch (err) {
  console.warn('[sunset-sky] Could not create sky.', err);
}

Display.init(engine, canvasEl, CFG.display || {});

let Lt = typeof Lighting !== 'undefined' ? Lighting : null, ltPending = false;
const ltQueue = [];

function attachLighting() {
  if (!Lt) return;
  if (typeof LIGHTING_CONFIG === 'undefined' || (LIGHTING_CONFIG.receivers || {}).terrain !== false) {
    Lt.addReceiver(IslandTerrain.terrain);
  }
  ltQueue.splice(0).forEach(a => Lt.register(...a));
}

function initFallbackLights() {
  if (!scene.lights.some(l => l instanceof B.HemisphericLight)) {
    new B.HemisphericLight('h', new B.Vector3(0.3, 1, -0.2), scene).intensity = 0.95;
  }
  if (!scene.lights.some(l => l instanceof B.DirectionalLight)) {
    const sun = new B.DirectionalLight('s', new B.Vector3(-0.4, -1, 0.5), scene);
    sun.intensity = 0.55;
  }
}

if (Lt) {
  try { Lt.init(scene, { B, engine, log }); }
  catch (err) { console.warn('[lighting] init failed, using fallback lights', err); Lt = null; initFallbackLights(); }
} else {
  initFallbackLights();
  ltPending = true;
  const s = document.createElement('script');
  s.src = 'src/island/lighting.js';
  s.onload = () => {
    try {
      Lt = Lighting;
      ltPending = false;
      Lt.init(scene, { B, engine, log });
      attachLighting();
    } catch (err) {
      console.warn('[lighting] init failed, using fallback lights', err);
      Lt = null;
      ltQueue.length = 0;
    }
  };
  s.onerror = () => {
    ltPending = false;
    ltQueue.length = 0;
    log('โหลด src/island/lighting.js ไม่ได้ — ใช้แสงเดิม');
  };
  document.head.appendChild(s);
}

ModelLoader.init({ B, scene, base: CFG.base });
IslandTerrain.build({ B, scene, cfg: CFG });
attachLighting();

PlayerAnim.init(CFG.animSystem, Cb ? Cb.animStates : {});
PlayerSystem.init({
  B,
  scene,
  cfg: CFG,
  heightAt: IslandTerrain.heightAt,
  tryMove: IslandTerrain.tryMove,
  matFn: IslandTerrain.mat
});

let player = null, frameCount = 0;
const mobs = MonsterSystem.mobs;

MonsterSystem.init({
  getPlayer: () => player,
  heightAt: IslandTerrain.heightAt,
  tryMove: IslandTerrain.tryMove,
  onRegister: m => Hx.register(m)
});

Hx.init({ B, scene, engine, cam: PlayerSystem.cam, canvas: $('c'), heightAt: IslandTerrain.heightAt, mobs });

function createInstance(key, x, z, heading, tag, dy, c) {
  const p = PREFABS[key];
  const wrap = new B.TransformNode('w', scene);
  wrap.position.set(x, Math.max(IslandTerrain.heightAt(x, z), -1.1) + dy + (p.dy || 0), z);
  const fo = CFG.faceOffset + (p.fo || 0);
  wrap.rotation.y = heading + fo;
  const noopAnim = { state: () => null, has: () => false, exact: () => false, list: () => [], busy: () => false, loco() {}, act: () => false, reset() {}, tick() {}, dash: () => false };
  const out = { wrap, tag, key, fo, play() {}, pause() {}, resume() {}, anim: noopAnim, dash: () => false, getSlot: () => null, findSlot: () => null };
  out.home = { x, z };
  out.homeRot = heading;
  out.heading = heading;
  out.state = 'idle';
  MonsterSystem.register(out, key, tag);
  if (p.r) IslandTerrain.addCollider(x, z, p.r);
  if (!c) {
    const m = B.MeshBuilder.CreateBox('ph', { size: 1.5 }, scene);
    m.position.y = 0.75;
    m.parent = wrap;
    m.material = IslandTerrain.mat('#ff40c0');
    m.isPickable = false;
    return out;
  }
  const inst = c.instantiateModelsToScene(n => n, false, p.inst ? {} : { doNotInstantiate: true });
  const root = inst.rootNodes[0];
  root.parent = wrap;
  root.scaling.scaleInPlace(p.s || 1);
  const meshes = root.getChildMeshes();
  if (p.char) {
    meshes.forEach(m => { m.isPickable = false; });
    PlayerAnim.setup(root, out, () => player, log);
  } else if (p.mon) {
    meshes.forEach(m => { m.isPickable = false; });
    root.position.y += p.hover || 0;
    MonsterModels.setupAnims(inst, out, key, log);
  } else if (p.inst) {
    wrap.computeWorldMatrix(true);
    meshes.forEach(m => { m.isPickable = false; m.computeWorldMatrix(true); m.freezeWorldMatrix(); });
  } else {
    IslandTerrain.registerProp(meshes);
    wrap.computeWorldMatrix(true);
    meshes.forEach(m => { m.computeWorldMatrix(true); m.freezeWorldMatrix(); });
  }
  if (Lt) Lt.register(root, key, p);
  else if (ltPending) ltQueue.push([root, key, p]);
  return out;
}

async function spawn(key, x, z, heading = 0, tag, dy = 0) {
  const p = PREFABS[key];
  if (!p) return null;
  if (p.flat && !IslandTerrain.isFlatAllowed(x, z)) return null;
  const cached = ModelLoader.get(p.f);
  const c = cached !== undefined ? cached : await ModelLoader.load(p.f);
  return createInstance(key, x, z, heading, tag, dy, c);
}

function uniquePathsOf(list) {
  const seen = new Set();
  const out = [];
  for (let i = 0; i < list.length; i++) {
    const p = PREFABS[list[i][0]];
    if (!p || !p.f || seen.has(p.f)) continue;
    seen.add(p.f);
    out.push(p.f);
  }
  return out;
}

function spawnGroupFast(list) {
  return new Promise(resolve => {
    let i = 0;
    function step() {
      const t0 = performance.now();
      while (i < list.length) {
        const a = list[i++];
        const p = PREFABS[a[0]];
        if (!p || (p.flat && !IslandTerrain.isFlatAllowed(a[1], a[2]))) continue;
        const c = ModelLoader.get(p.f);
        if (c !== undefined) createInstance(a[0], a[1], a[2], a[3] || 0, a[4], a[5] || 0, c);
        else spawn(a[0], a[1], a[2], a[3] || 0, a[4], a[5] || 0);
        if ((i & 7) === 0 && performance.now() - t0 >= 12) break;
      }
      if (Lt && Lt.refreshShadows) Lt.refreshShadows();
      if (i < list.length) setTimeout(step, 0);
      else resolve();
    }
    step();
  });
}

function update() {
  if (!player) return;
  const dt = Math.min(engine.getDeltaTime() / 1000, 0.05);
  const p = PlayerSystem.update(dt, !!(Cb && Cb.specialActive));
  if (Cb) Cb.update(dt);
  MonsterSystem.update(dt);
  Hx.update(dt);
  PlayerSystem.updateCam(p);
  if ((frameCount++ & 3) === 0) IslandTerrain.fadeProps(p, PlayerSystem.cam);
  if (Lt) Lt.update(dt, PlayerSystem.focus);
  const zoneEl = $('zone');
  if (zoneEl) zoneEl.textContent = IslandTerrain.zoneNameAt(p.x, p.z);
}

(async () => {
  const animConts = await Promise.all(CFG.anims.map(ModelLoader.load));
  PlayerAnim.setContainers(animConts);
  player = await spawn('knight', 0, 0, 0);
  PlayerSystem.setPlayer(player);
  if (Hx.bindPlayer) {
    Hx.bindPlayer(player, Object.assign({ spawn: { x: 0, z: 0 }, heightAt: IslandTerrain.heightAt }, CFG.player || {}));
  }
  if (Cb) {
    Cb.init({
      getPlayer: () => player,
      mobs,
      load: ModelLoader.load,
      Health: _HP,
      Stamina: window.Stamina,
      getHeading: () => PlayerSystem.getHeading(),
      setHeading: h => PlayerSystem.setHeading(h),
      cfg: CFG.combat || {},
      heightAt: IslandTerrain.heightAt,
      skillDash: o => PlayerSystem.skillDash(o),
      cancelDash: () => PlayerSystem.cancelDash(),
      stun: (m, dur) => MonsterSystem.stun(m, dur),
      unstun: m => MonsterSystem.unstun(m),
      knock: (m, dx, dz, dist, dur) => MonsterSystem.knock(m, dx, dz, dist, dur)
    });
  }
  if (typeof PlayerStats !== 'undefined') PlayerStats.init({ Health: _HP, Stamina: window.Stamina, cfg: CFG.playerStats || {} });
  if (typeof PlayerStatsUI !== 'undefined' && typeof PlayerStats !== 'undefined') PlayerStatsUI.init(PlayerStats, CFG.playerStats || {});
  PlayerAnim.bindDebugKeys(() => player);

  let renderErrLogged = false;
  engine.runRenderLoop(() => {
    if (engine.getRenderWidth() === 0 || engine.getRenderHeight() === 0) engine.resize();
    try {
      if (!Display.blocked) update();
    } catch (e) {
      if (!renderErrLogged) { renderErrLogged = true; console.error('[update]', e); log('Update error: ' + e.message); }
    }
    try {
      scene.render();
    } catch (e) {
      if (!renderErrLogged) { renderErrLogged = true; console.error('[render]', e); log('Render error: ' + e.message); }
    }
  });
  $('load').style.display = 'none';

  const priority = [...PLACE].sort((a, b) => Math.hypot(a[1], a[2]) - Math.hypot(b[1], b[2]));
  const filler = [...IslandTerrain.buildCellProps(), ...IslandTerrain.perimeterFence(), ...IslandTerrain.expandScatter()]
    .sort((a, b) => Math.hypot(a[1], a[2]) - Math.hypot(b[1], b[2]));

  const placePaths = uniquePathsOf(priority);
  const fillerPaths = uniquePathsOf(filler);

  await ModelLoader.preload(placePaths, 8);
  const fillerPreload = ModelLoader.preload(fillerPaths, 8);
  await spawnGroupFast(priority);
  await fillerPreload;
  await spawnGroupFast(filler);
})().catch(e => { log('ERROR: ' + e.message); $('load').style.display = 'none'; });
