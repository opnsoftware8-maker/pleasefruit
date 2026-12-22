const Combat = (() => {
  const atk = (clip, fb) => ({ clip: [new RegExp('^' + clip + '$', 'i'), /Attack/i, fb], lockMove: true });
  const ANIM_STATES = {
    atkDiagonal: atk('Melee_1H_Attack_Slice_Diagonal', /^Throw$/i),
    atkHorizontal: atk('Melee_1H_Attack_Slice_Horizontal', /^Use_Item$/i),
    atkStab: atk('Melee_1H_Attack_Stab', /^Throw$/i),
    atkChop: atk('Melee_1H_Attack_Chop', /^Use_Item$/i),
    atkJumpChop: atk('Melee_1H_Attack_Jump_Chop', /^Use_Item$/i),
    atk2hChop: atk('Melee_2H_Attack_Chop', /^Use_Item$/i),
    atk2hSlice: atk('Melee_2H_Attack_Slice', /^Throw$/i),
    atk2hSpin: atk('Melee_2H_Attack_Spin', /^Throw$/i),
    atk2hSpinning: atk('Melee_2H_Attack_Spinning', /^Throw$/i),
    atk2hStab: atk('Melee_2H_Attack_Stab', /^Throw$/i),
    atkDualChop: atk('Melee_Dualwield_Attack_Chop', /^Use_Item$/i),
    atkDualSlice: atk('Melee_Dualwield_Attack_Slice', /^Throw$/i),
    atkDualStab: atk('Melee_Dualwield_Attack_Stab', /^Throw$/i),
    magicRaise: { clip: [/^Ranged_Magic_Raise$/i], lockMove: true },
    magicShoot: { clip: [/^Ranged_Magic_Shoot$/i], lockMove: true },
    crouch: { clip: [/^Crouching$/i], loop: true }
  };

  const grip = (path, slot) => ({ path, slot: slot || 'handslot.r', pos: [0, 0, 0], rot: [0, 0, 0], scale: 1 });

  const SKILLS = {
    light: { name: 'Light attack', combo: ['atkDiagonal'], time: 0.5, hitAt: 0.45, dmgMult: 1, cost: 8 },
    heavy: { name: 'Heavy attack', combo: ['atkChop'], time: 1.0, hitAt: 0.55, dmgMult: 2.2, cost: 22, arcMult: 1.3 }
  };

  const CAST_DEF = {
    melee: { time: 0.55, release: 0.3 },
    magic: { raiseTime: 0.4, shootTime: 0.5, releaseAt: 0.6 }
  };

  const DEF_KEYS = { light: ['KeyJ'], heavy: ['KeyK'] };
  const DEF_HOTBAR = ['dagger', 'sword'];
  const SPECIAL_SLOTS = ['z', 'x'];
  const SPECIAL_KEYS = { z: ['KeyZ'], x: ['KeyX'] };

  const WEAPONS = {};
  const SPECIAL_DEF = {};
  const SPECIAL_TYPES = {};
  const modules = [];

  let ctx = null, cfg = {}, weapons = null, skills = null, hotbar = [], wId = null;
  let cur = null, comboIdx = 0, comboT = 0, comboId = null, gapT = 0, lockT = 0, queue = null, queueT = 0;
  const nodes = {}, tips = {}, loading = {}, slotEls = [];
  const extra = {};
  const pose = { mirror: false, squash: 0, target: 0, dirty: false };
  let sp = null, spKeyHandler = null, uiT = 0, disposed = false;
  const spCd = {}, spCdMax = {};
  let sched = [];
  const castLogged = {};

  const isObj = v => v && typeof v === 'object' && !Array.isArray(v) && !(v instanceof RegExp);
  const deepMerge = (a, b) => {
    const o = Array.isArray(a) ? a.slice() : Object.assign({}, a);
    for (const k in (b || {})) o[k] = isObj(o[k]) && isObj(b[k]) ? deepMerge(o[k], b[k]) : b[k];
    return o;
  };

  const clamp01 = x => x < 0 ? 0 : x > 1 ? 1 : x;
  const easeIO = k => k * k * (3 - 2 * k);
  const hasFX = () => typeof SkillFX !== 'undefined' && SkillFX;
  const alive = m => !!(m && m.wrap && (!m.phase || m.phase === 'alive') && !(m.hp <= 0) && !m.wrap.isDisposed());
  const planar = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const statBonus = id => (typeof PlayerStats !== 'undefined' && PlayerStats.damageBonus) ? PlayerStats.damageBonus(id) : 0;
  const dmgOf = (w, mult) => {
    const pw = (ctx && ctx.Health && ctx.Health.player && ctx.Health.player.stats && ctx.Health.player.stats.power) || 1;
    return Math.max(1, Math.round((w.stats.damage + statBonus(wId)) * mult * pw));
  };
  const later = (delay, fn) => sched.push({ t: Math.max(0, delay), fn });
  const fwd = () => { const h = ctx.getHeading(); return [Math.sin(h), Math.cos(h)]; };
  const forward2 = () => { const h = ctx.getHeading(); return { x: Math.sin(h), z: Math.cos(h), h }; };
  const faceTo = (p, x, z) => ctx.setHeading(Math.atan2(x - p.wrap.position.x, z - p.wrap.position.z));
  const logOnce = (k, msg) => { if (!castLogged[k]) { castLogged[k] = 1; console.info(msg); } };

  function segCircle(x0, z0, x1, z1, cx, cz, r) {
    const dx = x1 - x0, dz = z1 - z0, fx_ = x0 - cx, fz_ = z0 - cz, c = fx_ * fx_ + fz_ * fz_ - r * r;
    if (c <= 0) return 0;
    const a = dx * dx + dz * dz;
    if (a < 1e-9) return null;
    const b = 2 * (fx_ * dx + fz_ * dz), disc = b * b - 4 * a * c;
    if (disc < 0) return null;
    const t = (-b - Math.sqrt(disc)) / (2 * a);
    return t >= 0 && t <= 1 ? t : null;
  }

  function hurt(m, amount, tag, wid) {
    if (!alive(m) || !ctx || !ctx.Health) return 0;
    const dealt = ctx.Health.damage(m, amount, { type: 'player', skill: tag, weapon: wid || wId });
    if (dealt > 0 && typeof Events !== 'undefined') Events.emit('combat:hit', { mob: m, amount: dealt, skill: tag, weapon: wid || wId });
    return dealt;
  }

  function mobAt(m) {
    const w = m.wrap.position;
    if (m.fxH === undefined) {
      try {
        m.wrap.computeWorldMatrix(true);
        const bb = m.wrap.getHierarchyBoundingVectors(true);
        m.fxH = Math.min(6, Math.max(0.8, bb.max.y - bb.min.y));
      } catch (e) {
        m.fxH = 1.5;
      }
    }
    return { x: w.x, y: w.y + m.fxH * 0.55, z: w.z, gy: w.y };
  }

  function playClip(p, list, dur) {
    const a = p && p.anim;
    if (!a) return;
    const c = list.find(n => a.has(n));
    if (c) a.act(c, { duration: dur });
  }

  function inCone(p, m, range, arcDeg) {
    const dx = m.wrap.position.x - p.wrap.position.x, dz = m.wrap.position.z - p.wrap.position.z, d = Math.hypot(dx, dz);
    if (d > range + 0.8) return false;
    if (d < 0.01) return true;
    const [fx_, fz] = fwd();
    return (dx * fx_ + dz * fz) / d >= Math.cos(arcDeg * Math.PI / 360);
  }

  function nearest(p, range, arc) {
    let best = null, bd = 1e9;
    for (const m of ctx.mobs) {
      if (m.phase && m.phase !== 'alive') continue;
      const d = Math.hypot(m.wrap.position.x - p.wrap.position.x, m.wrap.position.z - p.wrap.position.z);
      if (d < bd && inCone(p, m, range, arc)) { bd = d; best = m; }
    }
    return best;
  }

  function registerWeapon(id, def) {
    WEAPONS[id] = deepMerge(WEAPONS[id] || {}, def);
    if (weapons) weapons[id] = deepMerge(WEAPONS[id], (cfg.weapons && cfg.weapons[id]) || {});
  }

  function registerSpecial(type, def, startFn) {
    if (def) SPECIAL_DEF[type] = def;
    if (startFn) SPECIAL_TYPES[type] = startFn;
  }

  function applyPose(p, dt) {
    if (!p || !p.wrap || !p.wrap.scaling) return;
    if (pose.squash !== pose.target) {
      pose.squash += (pose.target - pose.squash) * Math.min(1, dt * 16);
      if (Math.abs(pose.target - pose.squash) < 0.002) pose.squash = pose.target;
    }
    const neutral = !pose.mirror && !pose.squash;
    if (neutral && !pose.dirty) return;
    const s = p.wrap.scaling;
    s.x = pose.mirror ? -1 : 1;
    s.y = 1 - pose.squash;
    pose.dirty = !neutral;
  }

  function clearPose() {
    pose.mirror = false;
    pose.target = 0;
    pose.squash = 0;
    applyPose(ctx && ctx.getPlayer(), 0);
  }

  function pickCast(p, d) {
    const a = p.anim, m = d.melee, g = d.magic;
    if (a) {
      const exact = m.anim.find(n => a.exact ? a.exact(n) : false);
      if (exact) return { mode: 'melee', segs: [{ clip: exact, at: 0, time: m.time }], releaseAt: m.release, end: m.time + 0.15 };
      if (a.has('magicRaise') && a.has('magicShoot')) {
        return { mode: 'magic', segs: [{ clip: 'magicRaise', at: 0, time: g.raiseTime }, { clip: 'magicShoot', at: g.raiseTime, time: g.shootTime }], releaseAt: g.releaseAt, end: g.raiseTime + g.shootTime + 0.1 };
      }
      const weak = m.anim.find(n => a.has(n));
      if (weak) return { mode: 'fallback-atk', segs: [{ clip: weak, at: 0, time: m.time }], releaseAt: m.release, end: m.time + 0.15 };
    }
    return { mode: 'none', segs: [], releaseAt: m.release, end: m.time };
  }

  function updateCast(s, dt, p) {
    s.t += dt;
    while (s.segI < s.segs.length && s.t >= s.segs[s.segI].at) {
      const g = s.segs[s.segI++];
      if (p.anim) p.anim.act(g.clip, { duration: g.time });
    }
    if (!s.released && s.t >= s.releaseAt) {
      s.released = true;
      s.release(s, p);
    }
    if (s.t >= Math.max(s.end, s.releaseAt + 0.05)) finishSpecial(s);
  }

  function startCast(p, w, d, slot, release) {
    const c = pickCast(p, d);
    logOnce(d.type + c.mode, '[skill] ' + d.name + ': animation mode = ' + c.mode + (c.segs.length ? ' (' + c.segs.map(x => x.clip).join(' → ') + ')' : ''));
    if (cfg.autoAim !== false) {
      const t = nearest(p, 14, 120);
      if (t) faceTo(p, t.wrap.position.x, t.wrap.position.z);
    }
    sp = { slot, type: 'cast', d, w, wid: wId, phase: 'cast', t: 0, segs: c.segs, segI: 0, releaseAt: c.releaseAt, end: c.end, released: false, release, mode: c.mode, update: updateCast };
    return true;
  }

  function updateTimeline(s, dt, p) {
    s.t += dt;
    while (s.ei < s.events.length && s.t >= s.events[s.ei].at) {
      s.events[s.ei++].fn(s, p);
      if (sp !== s) return;
    }
    if (s.upd) s.upd(s, dt, p);
    if (s.t >= s.end) finishSpecial(s);
  }

  function startTimeline(w, d, slot, events, end, hooks) {
    events.sort((a, b) => a.at - b.at);
    sp = Object.assign({ slot, type: 'tl', d, w, wid: wId, phase: 'tl', t: 0, events, ei: 0, end, update: updateTimeline }, hooks || {});
    return sp;
  }

  const core = {
    get ctx() { return ctx; },
    get cfg() { return cfg; },
    pose,
    grip,
    CAST_DEF,
    deepMerge,
    clamp01,
    easeIO,
    hasFX,
    alive,
    planar,
    dmgOf,
    later,
    fwd,
    forward2,
    nearest,
    faceTo,
    hurt,
    mobAt,
    playClip,
    segCircle,
    logOnce,
    startCast,
    startTimeline,
    setSpecial: s => { sp = s; },
    getSpecial: () => sp,
    finishSpecial,
    abortSpecial,
    getWeaponId: () => wId,
    getDisposed: () => disposed,
    getSkillFX: () => (typeof SkillFX !== 'undefined' ? SkillFX : null)
  };

  function registerModule(factory) {
    const mod = factory(core);
    if (mod) modules.push(mod);
  }

  function init(c) {
    ctx = c;
    cfg = c.cfg || {};
    weapons = deepMerge(WEAPONS, cfg.weapons);
    skills = deepMerge(SKILLS, cfg.skills);
    hotbar = (cfg.hotbar || DEF_HOTBAR).filter(id => weapons[id]);
    const keys = Object.assign({}, DEF_KEYS, cfg.keys || {});
    addEventListener('keydown', e => {
      if (e.repeat) return;
      const n = /^Digit([1-9])$/.exec(e.code);
      if (n && hotbar[+n[1] - 1]) { equip(hotbar[+n[1] - 1]); return; }
      for (const id in keys) if (keys[id].includes(e.code)) { e.preventDefault(); use(id); }
    });
    if (cfg.button !== false) {
      const b = document.createElement('div');
      b.style.cssText = 'position:fixed;right:126px;bottom:48px;width:72px;height:72px;border-radius:50%;background:rgba(255,120,100,.3);border:3px solid rgba(255,255,255,.85);color:#fff;font:700 13px sans-serif;display:flex;align-items:center;justify-content:center;z-index:20;touch-action:none;user-select:none;-webkit-user-select:none;text-shadow:0 1px 3px #000';
      b.textContent = 'ATTACK';
      b.addEventListener('pointerdown', e => { e.preventDefault(); use('light'); });
      document.body.appendChild(b);
    }
    spKeyHandler = e => {
      if (e.repeat) return;
      const sk = Object.assign({}, SPECIAL_KEYS, cfg.specialKeys || {});
      for (const slot of SPECIAL_SLOTS) if ((sk[slot] || []).includes(e.code)) { e.preventDefault(); useSpecial(slot); }
    };
    addEventListener('keydown', spKeyHandler);
    try {
      const sc = ctx.getPlayer() && ctx.getPlayer().wrap.getScene();
      if (sc && typeof SkillFX !== 'undefined') SkillFX.init(sc, cfg.skillFx);
      if (sc) sc.onDisposeObservable.add(dispose);
      if (typeof SkillUI !== 'undefined' && cfg.skillButtons !== false) SkillUI.init({ press: useSpecial, query: specialInfo });
    } catch (err) {
      console.warn('[combat] skill fx/ui init', err);
    }
    buildHotbar();
    equip(cfg.weapon && weapons[cfg.weapon] ? cfg.weapon : hotbar[0] || 'dagger');
  }

  function buildHotbar() {
    const bar = document.createElement('div');
    bar.style.cssText = 'position:fixed;left:50%;bottom:14px;transform:translateX(-50%);display:flex;gap:8px;z-index:20;touch-action:none;user-select:none;-webkit-user-select:none';
    hotbar.forEach((id, i) => {
      const s = document.createElement('div');
      s.style.cssText = 'position:relative;width:66px;height:66px;box-sizing:border-box;background:#000;border:3px solid #3a3a3a;border-radius:4px;color:#fff;display:flex;align-items:center;justify-content:center;text-align:center;font:700 11px sans-serif;cursor:pointer';
      const num = document.createElement('div');
      num.textContent = i + 1;
      num.style.cssText = 'position:absolute;top:2px;right:5px;font:700 12px sans-serif;color:#fff';
      const name = document.createElement('div');
      name.textContent = weapons[id].name || id;
      s.append(num, name);
      s.addEventListener('pointerdown', e => { e.preventDefault(); equip(id); });
      bar.appendChild(s);
      slotEls.push(s);
    });
    document.body.appendChild(bar);
  }

  function paintHotbar() {
    hotbar.forEach((id, i) => {
      const on = id === wId, s = slotEls[i];
      if (!s) return;
      s.style.borderColor = on ? '#2d8cff' : '#3a3a3a';
      s.style.boxShadow = on ? '0 0 8px #2d8cff' : 'none';
    });
  }

  const modelsOf = w => (w.models && w.models.length ? w.models : (w.model ? [w.model] : [])).filter(m => m && m.path);
  const setWeaponOn = (id, on) => {
    if (nodes[id]) nodes[id].setEnabled(on);
    (extra[id] || []).forEach(e => e.g.setEnabled(on));
  };

  function slotFor(p, m) {
    let s = p.getSlot && p.getSlot(m.slot);
    if (!s && p.findSlot) {
      const left = /(?:^|[._\-\s])(l|left)$/i.test(m.slot || '');
      s = p.findSlot(left ? /^hand.?slot.*(?:[._\-]l|left)$/i : /^hand.?slot.*(?:[._\-]r|right)$/i);
    }
    return s || null;
  }

  async function equip(id) {
    const w = weapons[id], p = ctx && ctx.getPlayer();
    if (!w || !p || p.dead || cur || sp) return false;
    const prev = wId;
    if (prev === id && nodes[id]) return true;
    wId = id; comboT = 0; comboIdx = 0; gapT = 0; lockT = 0; queue = null;
    paintHotbar();
    if (prev && prev !== id) setWeaponOn(prev, false);
    if (typeof Events !== 'undefined') Events.emit('weapon:equipped', { id, weapon: w });
    if (nodes[id]) { setWeaponOn(id, true); return true; }
    const list = modelsOf(w);
    if (!list.length || loading[id]) return true;
    loading[id] = true;
    try {
      const parts = [];
      for (let i = 0; i < list.length; i++) {
        const m = list[i], slot = slotFor(p, m);
        if (!slot) {
          console.warn('[combat] ไม่พบจุดจับ ' + m.slot + ' บนตัวละคร (โมเดลชิ้นที่ ' + (i + 1) + ' ของ ' + id + ')');
          continue;
        }
        const cont = await ctx.load(m.path);
        if (!cont) continue;
        const inst = cont.instantiateModelsToScene(n => n, false, { doNotInstantiate: true });
        const root = inst.rootNodes[0];
        const T = (typeof BABYLON !== 'undefined' && BABYLON.TransformNode) || root.constructor;
        const g = new T('grip_' + id + '_' + i, root.getScene());
        g.parent = slot;
        g.position.set(...m.pos);
        g.rotation.set(...m.rot);
        g.scaling.setAll(m.scale || 1);
        root.parent = g;
        root.getChildMeshes().forEach(x => { x.isPickable = false; });
        parts.push({ g, tip: findTip(g, root) });
      }
      if (!parts.length) return false;
      nodes[id] = parts[0].g;
      tips[id] = parts[0].tip;
      extra[id] = parts.slice(1);
      setWeaponOn(id, wId === id);
      return true;
    } finally {
      loading[id] = false;
    }
  }

  function findTip(g, root) {
    if (typeof BABYLON === 'undefined') return null;
    const V = BABYLON.Vector3;
    let best = null, bd = -1;
    try {
      g.computeWorldMatrix(true);
      const inv = g.getWorldMatrix().clone().invert();
      root.getChildMeshes().forEach(m => {
        m.computeWorldMatrix(true);
        const wm = m.getWorldMatrix(), bb = m.getBoundingInfo().boundingBox;
        bb.vectors.forEach(v => {
          const q = V.TransformCoordinates(V.TransformCoordinates(v, wm), inv), d = q.length();
          if (d > bd) { bd = d; best = q; }
        });
      });
    } catch (e) {
      console.warn('[combat] หาปลายอาวุธไม่ได้', e);
    }
    return best;
  }

  const FX_N = 20;
  let fx = null;

  function fxInit() {
    if (fx || typeof BABYLON === 'undefined') return fx;
    const B = BABYLON, p = ctx.getPlayer();
    if (!p) return null;
    const scene = p.wrap.getScene(), mesh = new B.Mesh('slashFx', scene), vd = new B.VertexData();
    const pos = new Float32Array(FX_N * 2 * 3), idx = [];
    for (let i = 0; i < FX_N - 1; i++) {
      const a = 2 * i;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    vd.positions = Array.from(pos);
    vd.indices = idx;
    vd.applyToMesh(mesh, true);
    const mat = new B.StandardMaterial('slashFxMat', scene);
    mat.disableLighting = true;
    mat.backFaceCulling = false;
    mat.diffuseColor = new B.Color3(0, 0, 0);
    mat.specularColor = new B.Color3(0, 0, 0);
    mat.alphaMode = B.Engine.ALPHA_ADD;
    mesh.material = mat;
    mesh.isPickable = false;
    mesh.alwaysSelectAsActiveMesh = true;
    mesh.visibility = 0.9;
    mesh.setEnabled(false);
    return fx = { mesh, mat, pos, samples: [], life: 0.2, clock: 0, reach: 1.5, base: 0.3, on: false };
  }

  function fxStart(w, st) {
    if (!fxInit()) return;
    const o = Object.assign({}, w.fx || {}, st.fx || {});
    fx.life = o.life || 0.2;
    fx.reach = o.reach || 1.5;
    fx.base = o.base == null ? 0.3 : o.base;
    const c = o.color || [1, 1, 1];
    fx.mat.emissiveColor = new BABYLON.Color3(c[0], c[1], c[2]);
  }

  function fxSample(p, w, st, prog) {
    const V = BABYLON.Vector3;
    let a, b;
    const all = [{ g: nodes[wId], tip: tips[wId] }].concat(extra[wId] || []);
    const sel = st.hand === 'l' && all[1] ? [all[1]] : st.hand === 'both' && all.length > 1 ? all : [all[0]];
    const live = sel.filter(x => x.g && x.tip);
    if (live.length) {
      a = new V(0, 0, 0);
      b = new V(0, 0, 0);
      live.forEach(x => {
        x.g.computeWorldMatrix(true);
        const m = x.g.getWorldMatrix();
        a.addInPlace(V.TransformCoordinates(x.tip.scale(fx.reach), m));
        b.addInPlace(V.TransformCoordinates(x.tip.scale(fx.base), m));
      });
      a.scaleInPlace(1 / live.length);
      b.scaleInPlace(1 / live.length);
    } else {
      const arc = (st.arc || w.stats.arc) * Math.PI / 180 * 0.9;
      const R = (st.range || w.stats.range);
      const ang = ctx.getHeading() + (st.dir || 1) * (prog - 0.5) * arc;
      const y = p.wrap.position.y + 1.1;
      a = new V(p.wrap.position.x + Math.sin(ang) * R, y, p.wrap.position.z + Math.cos(ang) * R);
      b = new V(p.wrap.position.x + Math.sin(ang) * R * 0.45, y, p.wrap.position.z + Math.cos(ang) * R * 0.45);
    }
    fx.samples.push({ a, b, t: fx.clock });
    if (fx.samples.length > FX_N) fx.samples.shift();
  }

  function fxUpdate(dt) {
    if (!fx) return;
    fx.clock += dt;
    while (fx.samples.length && fx.clock - fx.samples[0].t > fx.life) fx.samples.shift();
    const n = fx.samples.length;
    if (n < 2) {
      if (fx.on) { fx.mesh.setEnabled(false); fx.on = false; }
      return;
    }
    const P = fx.pos;
    for (let i = 0; i < FX_N; i++) {
      const s = fx.samples[Math.max(0, Math.min(n - 1, i - (FX_N - n)))];
      const age = Math.min(1, (fx.clock - s.t) / fx.life), k = 1 - age;
      P[i * 6] = s.a.x; P[i * 6 + 1] = s.a.y; P[i * 6 + 2] = s.a.z;
      P[i * 6 + 3] = s.a.x + (s.b.x - s.a.x) * k;
      P[i * 6 + 4] = s.a.y + (s.b.y - s.a.y) * k;
      P[i * 6 + 5] = s.a.z + (s.b.z - s.a.z) * k;
    }
    fx.mesh.updateVerticesData(BABYLON.VertexBuffer.PositionKind, P);
    fx.mesh.visibility = 0.95 * Math.max(0.15, 1 - (fx.clock - fx.samples[n - 1].t) / fx.life);
    if (!fx.on) { fx.mesh.setEnabled(true); fx.on = true; }
  }

  function stepOf(w, sk, id) {
    const cb = w.combos && w.combos[id];
    if (cb) {
      const n = cb.steps.length;
      const step = comboT > 0 && comboId === id ? (comboIdx + 1 < n ? comboIdx + 1 : 0) : 0;
      return { cb, step, st: cb.steps[step], n };
    }
    return { cb: { loop: false, window: 0, recovery: 0 }, step: 0, n: 1, st: { clip: sk.combo[0], time: sk.time, hitAt: sk.hitAt, gap: 0, mult: 1 } };
  }

  function use(id) {
    const p = ctx && ctx.getPlayer();
    const sk = skills && skills[id], w = weapons && weapons[wId];
    if (!p || !sk || !w || p.dead || p.dashing || sp || !w.skills.includes(id)) return false;
    if (lockT > 0) return false;
    if (cur) { queue = id; queueT = 0.3; return false; }
    if (gapT > 0) { queue = id; queueT = gapT + 0.15; return false; }
    if (ctx.Stamina && !ctx.Stamina.spend(sk.cost || 0)) return false;
    const { cb, step, st, n } = stepOf(w, sk, id);
    comboIdx = step;
    comboId = id;
    const spd = Math.max(0.1, w.stats.speed || 1);
    const time = (st.time || sk.time) / spd, hitAt = st.hitAt == null ? sk.hitAt : st.hitAt;
    if (cfg.autoAim !== false) {
      const t = nearest(p, w.stats.range * 1.8, w.stats.arc * 1.5);
      if (t) ctx.setHeading(Math.atan2(t.wrap.position.x - p.wrap.position.x, t.wrap.position.z - p.wrap.position.z));
    }
    let clip = st.clip;
    if (st.clips && p.anim) clip = st.clips.find(n => p.anim.exact && p.anim.exact(n)) || st.clips.find(n => p.anim.has(n)) || st.clip;
    pose.mirror = !!(st.mirror && cfg.mirrorLeft !== false);
    if (p.anim) p.anim.act(clip, { duration: time });
    fxStart(w, st);
    cur = { id, sk, w, cb, st, last: n > 1 && step === n - 1, time, hitAt, t: 0, did: false, gap: (st.gap || 0) / spd, mult: (sk.dmgMult || 1) * (st.mult || 1) };
    comboT = 0;
    return true;
  }

  function strike() {
    const p = ctx.getPlayer(), { sk, w, st } = cur;
    const pw = (ctx.Health && ctx.Health.player && ctx.Health.player.stats && ctx.Health.player.stats.power) || 1;
    const dmg = Math.max(1, Math.round((w.stats.damage + statBonus(wId)) * cur.mult * pw));
    const range = st.range || w.stats.range, arc = (st.arc || w.stats.arc) * (sk.arcMult || 1);
    for (const m of ctx.mobs) {
      if (m.phase && m.phase !== 'alive') continue;
      if (!inCone(p, m, range, arc)) continue;
      const dealt = ctx.Health ? ctx.Health.damage(m, dmg, { type: 'player', skill: cur.id, weapon: wId }) : 0;
      if (dealt > 0 && typeof Events !== 'undefined') Events.emit('combat:hit', { mob: m, amount: dealt, skill: cur.id, weapon: wId });
      if (dealt > 0 && st.impact && hasFX() && alive(m)) {
        const q = mobAt(m);
        SkillFX.hitSpark(q.x, q.y, q.z, st.impact);
      }
    }
    if (st.slam && hasFX()) {
      const f = fwd(), pos = p.wrap.position;
      SkillFX.slam(pos.x + f[0] * range * 0.5, pos.y, pos.z + f[1] * range * 0.5, range * 1.3, 1);
    }
  }

  function cancelNormal() {
    cur = null; queue = null; gapT = 0; comboT = 0; comboIdx = 0; lockT = 0; pose.mirror = false;
  }

  function specialDef(w, slot) {
    const o = w && w.special && w.special[slot];
    return o && o.enabled !== false && SPECIAL_DEF[o.type] ? deepMerge(SPECIAL_DEF[o.type], o) : null;
  }

  function specialInfo(slot) {
    const w = weapons && weapons[wId], d = specialDef(w, slot), key = slot.toUpperCase();
    if (!d) return { key, empty: true };
    const k = wId + ':' + slot, st = ctx && ctx.Stamina && ctx.Stamina.state;
    return {
      key,
      empty: false,
      name: d.name,
      cd: spCd[k] || 0,
      cdMax: spCdMax[k] || d.cooldown || 1,
      cost: d.cost || 0,
      enough: !st || st.value >= (d.cost || 0),
      active: !!(sp && sp.slot === slot),
      busy: !!sp
    };
  }

  function useSpecial(slot) {
    const p = ctx && ctx.getPlayer(), w = weapons && weapons[wId];
    if (!p || !w || p.dead || sp || p.dashing || disposed) return false;
    const d = specialDef(w, slot);
    if (!d || !SPECIAL_TYPES[d.type]) return false;
    const key = wId + ':' + slot;
    if ((spCd[key] || 0) > 0) return false;
    if (ctx.Stamina && !ctx.Stamina.spend(d.cost || 0)) return false;
    cancelNormal();
    let ok = false;
    try {
      ok = SPECIAL_TYPES[d.type](p, w, d, slot);
    } catch (e) {
      console.error('[combat] special', e);
      abortSpecial();
    }
    if (!ok) {
      if (ctx.Stamina) ctx.Stamina.add(d.cost || 0);
      return false;
    }
    spCd[key] = spCdMax[key] = d.cooldown || 0;
    if (typeof Events !== 'undefined') Events.emit('skill:used', { slot, type: d.type, weapon: wId });
    return true;
  }

  function finishSpecial(s) {
    if (sp !== s) return;
    sp = null;
    clearPose();
    if (typeof Events !== 'undefined') Events.emit('skill:ended', { slot: s.slot, type: s.d.type, weapon: s.wid });
  }

  function abortSpecial() {
    const s = sp;
    if (!s) return;
    sp = null;
    clearPose();
    if (s.onAbort) {
      try { s.onAbort(s); } catch (e) { console.error('[combat] onAbort', e); }
    }
    if (s.phase === 'dash' && ctx.cancelDash) ctx.cancelDash();
    const list = s.targets || (s.hit ? [s.hit] : []);
    list.forEach(m => { try { ctx.unstun && ctx.unstun(m); } catch (e) {} });
    if (s.fxh) s.fxh.cancel();
    if (hasFX()) SkillFX.cancelAll();
  }

  function tickSpecials(dt, p) {
    for (const k in spCd) if (spCd[k] > 0) spCd[k] = Math.max(0, spCd[k] - dt);
    if (sched.length) {
      sched.forEach(e => { e.t -= dt; });
      const due = sched.filter(e => e.t <= 0);
      sched = sched.filter(e => e.t > 0);
      if (!disposed) due.forEach(e => { try { e.fn(); } catch (err) { console.error('[combat] scheduled', err); } });
    }
    modules.forEach(m => { if (m.update) m.update(dt, p); });
    if (!sp) return;
    if (!p || p.dead || disposed) { abortSpecial(); return; }
    const s = sp;
    try {
      if (s.update) s.update(s, dt, p);
    } catch (e) {
      console.error('[combat] special update', e);
      abortSpecial();
    }
  }

  function update(dt) {
    if (!ctx) return;
    const p = ctx.getPlayer();
    tickSpecials(dt, p);
    applyPose(p, dt);
    if (lockT > 0) lockT -= dt;
    if (!cur) {
      if (comboT > 0) comboT -= dt;
      if (gapT > 0) gapT -= dt;
    } else if (!p || p.dead || p.dashing) {
      cur = null; queue = null; comboT = 0; comboIdx = 0; gapT = 0; lockT = 0; pose.mirror = false;
    } else {
      cur.t += dt;
      const prog = cur.t / cur.time;
      if (fx && (cur.st.fx && cur.st.fx.from != null ? prog >= cur.st.fx.from : prog >= cur.hitAt - 0.3) && prog <= (cur.st.fx && cur.st.fx.to != null ? cur.st.fx.to : cur.hitAt + 0.25)) {
        fxSample(p, cur.w, cur.st, Math.max(0, Math.min(1, (prog - (cur.hitAt - 0.3)) / 0.55)));
      }
      if (!cur.did && prog >= cur.hitAt) { cur.did = true; strike(); }
      if (cur.t >= cur.time) {
        const { cb, last, gap } = cur;
        cur = null;
        pose.mirror = false;
        if (last && !cb.loop) { comboT = 0; comboIdx = 0; lockT = cb.recovery || 0; gapT = 0; }
        else { gapT = gap; comboT = gap + (cb.window || 0); }
      }
    }
    fxUpdate(dt);
    if (typeof SkillFX !== 'undefined') SkillFX.update(dt);
    if (typeof SkillUI !== 'undefined' && (uiT -= dt) <= 0) {
      uiT = 0.05;
      SkillUI.update(specialInfo('z'), specialInfo('x'));
    }
    if (queue) {
      queueT -= dt;
      if (queueT <= 0) queue = null;
      else if (!cur && gapT <= 0 && lockT <= 0) {
        const q = queue;
        queue = null;
        use(q);
      }
    }
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    abortSpecial();
    sched = [];
    modules.forEach(m => { if (m.onDispose) m.onDispose(); });
    clearPose();
    for (const id in nodes) {
      try {
        setWeaponOn(id, false);
        nodes[id].dispose();
        (extra[id] || []).forEach(e => e.g.dispose());
      } catch (e) {}
      delete nodes[id];
      delete extra[id];
    }
    if (spKeyHandler) removeEventListener('keydown', spKeyHandler);
    if (hasFX()) SkillFX.dispose();
    if (typeof SkillUI !== 'undefined') SkillUI.dispose();
  }

  return {
    init,
    use,
    update,
    equip,
    grip,
    registerWeapon,
    registerSpecial,
    registerModule,
    animStates: ANIM_STATES,
    useSpecial,
    specialInfo,
    dispose,
    get specialActive() { return !!sp; },
    get weapon() { return weapons && weapons[wId]; },
    get weaponId() { return wId; },
    get stats() { return weapons && weapons[wId] && weapons[wId].stats; },
    get weapons() { return weapons; },
    get skills() { return skills; }
  };
})();
