const PlayerSystem = (() => {
  const joy = { x: 0, y: 0 }, keys = {};
  const heldCodes = new Set();
  let jid = null, runToggle = false;
  let heading = 0, player = null;
  let SC = null, DC = null, RC = null, cfg = null;
  let B = null, scene = null, cam = null, focus = null, pitch = 0;
  let heightAt = null, tryMove = null;
  let sFill = null, sTick = null, dBtn = null;
  let puffs = [];

  const stam = { value: 100, since: 9, flash: 0 };
  const dash = {
    lean: 0, on: false, e: 0, dx: 0, dz: 0, cd: 0, buf: 0, trail: 0, fov: 0,
    dist: 0, dur: 0, iframe: 0, onStep: null, onEnd: null
  };

  const isHeld = codes => codes.some(c => heldCodes.has(c));
  const el = (css, parent) => {
    const d = document.createElement('div');
    d.style.cssText = css;
    (parent || document.body).appendChild(d);
    return d;
  };

  function setupInput() {
    const jz = document.getElementById('joy'), kn = document.getElementById('knob');
    if (jz && kn) {
      const joyMove = e => {
        const r = jz.getBoundingClientRect(), R = r.width / 2;
        let dx = e.clientX - (r.left + R), dy = e.clientY - (r.top + R);
        const l = Math.hypot(dx, dy);
        if (l > R) { dx *= R / l; dy *= R / l; }
        kn.style.transform = `translate(${dx}px,${dy}px)`;
        joy.x = dx / R;
        joy.y = -dy / R;
      };
      jz.addEventListener('pointerdown', e => {
        jid = e.pointerId;
        jz.setPointerCapture(jid);
        joyMove(e);
      });
      jz.addEventListener('pointermove', e => {
        if (e.pointerId === jid) joyMove(e);
      });
      ['pointerup', 'pointercancel'].forEach(t => jz.addEventListener(t, e => {
        if (e.pointerId === jid) {
          jid = null;
          joy.x = joy.y = 0;
          kn.style.transform = '';
        }
      }));
    }
    addEventListener('keydown', e => {
      keys[e.key.toLowerCase()] = 1;
      heldCodes.add(e.code);
    });
    addEventListener('keyup', e => {
      keys[e.key.toLowerCase()] = 0;
      heldCodes.delete(e.code);
    });
    addEventListener('blur', () => heldCodes.clear());
  }

  function setupHud() {
    const sBar = el(`position:fixed;left:${SC.hud.left}px;top:${SC.hud.top}px;width:${SC.hud.width}px;height:${SC.hud.height}px;background:rgba(0,0,0,.45);border:2px solid rgba(255,255,255,.8);border-radius:9px;overflow:hidden;z-index:20;pointer-events:none`);
    sFill = el('height:100%;width:100%;background:linear-gradient(#ffe97a,#f0a315)', sBar);
    sTick = el('position:absolute;top:0;width:2px;height:100%;background:rgba(255,255,255,.85)', sBar);
    dBtn = el('position:fixed;right:26px;bottom:34px;width:86px;height:86px;border-radius:50%;background:rgba(255,255,255,.22);border:3px solid rgba(255,255,255,.85);color:#fff;font:700 15px sans-serif;display:flex;align-items:center;justify-content:center;z-index:20;touch-action:none;user-select:none;-webkit-user-select:none;text-shadow:0 1px 3px #000');
    dBtn.textContent = 'DASH';
    const pressDash = () => { dash.buf = DC.buffer; };
    dBtn.addEventListener('pointerdown', e => { e.preventDefault(); pressDash(); });
    addEventListener('keydown', e => {
      if (DC.keys.includes(e.code)) {
        e.preventDefault();
        if (!e.repeat) pressDash();
      }
    });
    if (RC.button) {
      const rBtn = el('position:fixed;right:40px;bottom:134px;width:62px;height:62px;border-radius:50%;background:rgba(255,255,255,.22);border:3px solid rgba(255,255,255,.85);color:#fff;font:700 13px sans-serif;display:flex;align-items:center;justify-content:center;z-index:20;touch-action:none;user-select:none;-webkit-user-select:none;text-shadow:0 1px 3px #000');
      rBtn.textContent = 'RUN';
      rBtn.addEventListener('pointerdown', e => {
        e.preventDefault();
        runToggle = !runToggle;
        rBtn.style.background = runToggle ? 'rgba(255,200,60,.65)' : 'rgba(255,255,255,.22)';
      });
    }
  }

  function setupPuffs(matFn) {
    puffs = Array.from({ length: 10 }, () => {
      const m = B.MeshBuilder.CreateSphere('puff', { diameter: 1, segments: 6 }, scene);
      m.material = matFn('#ffffff');
      m.material.emissiveColor = new B.Color3(1, 1, 1);
      m.isPickable = false;
      m.isVisible = false;
      return { m, t: 0, life: 0.35 };
    });
  }

  function puff(x, y, z) {
    if (!puffs.length) return;
    const q = puffs.find(item => item.t <= 0) || puffs[0];
    q.t = q.life;
    q.m.position.set(x, y + 0.2, z);
    q.m.isVisible = true;
  }

  function updatePuffs(dt) {
    for (const q of puffs) {
      if (q.t > 0) {
        q.t -= dt;
        const k = 1 - Math.max(q.t, 0) / q.life;
        q.m.scaling.setAll(0.4 + k * 1.1);
        q.m.visibility = 0.5 * (1 - k);
        if (q.t <= 0) q.m.isVisible = false;
      }
    }
  }

  function updateStamina(dt) {
    stam.since += dt;
    if (!dash.on && stam.since >= SC.regenDelay) stam.value = Math.min(SC.max, stam.value + SC.regen * dt);
    stam.value = Math.min(stam.value, SC.max);
    if (stam.flash > 0) stam.flash -= dt;
    if (sFill) {
      sFill.style.width = (stam.value / SC.max * 100) + '%';
      sFill.style.background = stam.flash > 0 ? '#e5484d' : stam.value < SC.dashCost ? 'linear-gradient(#ffb36b,#e0701f)' : 'linear-gradient(#ffe97a,#f0a315)';
    }
    if (sTick) sTick.style.left = Math.min(100, SC.dashCost / SC.max * 100) + '%';
    if (dBtn) {
      const ready = dash.cd <= 0 && stam.value >= SC.dashCost;
      dBtn.style.opacity = ready ? 1 : 0.45;
    }
  }

  function startDash(mx, mz, l, o) {
    let dx, dz;
    if (l > 0.1) { dx = mx / l; dz = mz / l; }
    else { dx = Math.sin(heading); dz = Math.cos(heading); }
    dash.on = true;
    dash.e = 0;
    dash.dx = dx;
    dash.dz = dz;
    dash.trail = 0;
    dash.buf = 0;
    dash.dist = (o && o.distance) || DC.distance;
    dash.dur = (o && o.duration) || DC.duration;
    dash.iframe = o && o.iframe != null ? o.iframe : DC.iframe;
    dash.onStep = (o && o.onStep) || null;
    dash.onEnd = (o && o.onEnd) || null;
    if (!(o && o.free)) {
      stam.value -= SC.dashCost;
      stam.since = 0;
    }
    heading = Math.atan2(dx, dz);
    player.wrap.rotation.y = heading + cfg.faceOffset;
    player.invuln = true;
    player.dashing = true;
    const r = player.dash(dash.dur);
    dash.lean = r === 'real' ? 0 : DC.lean;
    const p = player.wrap.position;
    puff(p.x, p.y, p.z);
  }

  function endDash() {
    dash.on = false;
    dash.cd = DC.delay;
    dash.fov = 0;
    player.invuln = false;
    player.dashing = false;
    player.wrap.rotation.x = 0;
    const f = dash.onEnd;
    dash.onStep = dash.onEnd = null;
    if (f) {
      try { f(); } catch (e) { console.error('[dash] onEnd', e); }
    }
  }

  function stepDash(dt, p) {
    const T = dash.dur, e0 = dash.e, e1 = Math.min(T, e0 + dt);
    const ease = u => 1 - (1 - u) * (1 - u);
    const d = dash.dist * (ease(e1 / T) - ease(e0 / T));
    const n = Math.max(1, Math.ceil(d / 0.3)), x0 = p.x, z0 = p.z;
    for (let k = 0; k < n; k++) tryMove(p, p.x + dash.dx * d / n, p.z + dash.dz * d / n);
    p.y = heightAt(p.x, p.z);
    dash.e = e1;
    player.invuln = e1 < dash.iframe;
    if ((dash.trail -= dt) <= 0) {
      puff(p.x, p.y, p.z);
      dash.trail = 0.05;
    }
    dash.fov = DC.fovKick * Math.sin(Math.PI * e1 / T);
    if (dash.lean) player.wrap.rotation.x = dash.lean * Math.sin(Math.PI * e1 / T);
    if (dash.onStep) {
      try { dash.onStep(x0, z0, p.x, p.z, e1 / T); } catch (e) { console.error('[dash] onStep', e); }
      if (!dash.on) return;
    }
    if (e1 >= T) endDash();
  }

  function skillDash(o) {
    if (!player || player.dead || dash.on) return false;
    startDash(Math.sin(heading), Math.cos(heading), 1, Object.assign({ free: true }, o));
    return true;
  }

  function cancelDash() {
    if (dash.on) endDash();
  }

  function updateCam(t, snap) {
    const k = snap ? 1 : 0.15;
    focus.x += (t.x - focus.x) * k;
    focus.z += (t.z - focus.z) * k;
    focus.y += (t.y + 1 - focus.y) * k;
    cam.position.set(focus.x, focus.y + cfg.cam.dist * Math.sin(pitch), focus.z - cfg.cam.dist * Math.cos(pitch));
    cam.setTarget(focus);
  }

  function init(opts) {
    B = opts.B;
    scene = opts.scene;
    cfg = opts.cfg;
    heightAt = opts.heightAt;
    tryMove = opts.tryMove;
    SC = Object.assign({
      max: 100,
      regen: 28,
      regenDelay: 0.9,
      dashCost: 25,
      hud: { left: 16, top: 52, width: 190, height: 12 }
    }, cfg.stamina || {});
    DC = Object.assign({
      distance: 5.5,
      duration: 0.2,
      delay: 0.25,
      keys: ['Space'],
      buffer: 0.15,
      iframe: 0.16,
      fovKick: 4,
      lean: 0.3
    }, cfg.dash || {});
    RC = Object.assign({
      mult: 1.5,
      keys: ['ShiftLeft', 'ShiftRight'],
      button: true,
      staminaPerSec: 0
    }, cfg.run || {});
    stam.value = SC.max;

    window.Stamina = {
      cfg: SC,
      dash: DC,
      state: stam,
      add: n => { stam.value = Math.max(0, Math.min(SC.max, stam.value + n)); },
      refill: () => { stam.value = SC.max; },
      spend: n => {
        if (stam.value < n) { stam.flash = 0.3; return false; }
        stam.value -= n;
        stam.since = 0;
        return true;
      }
    };

    cam = new B.FreeCamera('cam', new B.Vector3(0, 10, -9), scene);
    cam.fov = cfg.cam.fov;
    cam.minZ = 0.5;
    cam.maxZ = cfg.farClip || 500;
    focus = new B.Vector3(0, 1, 0);
    pitch = cfg.cam.pitch * Math.PI / 180;

    setupInput();
    setupHud();
    setupPuffs(opts.matFn);
    return { cam, focus, Stamina: window.Stamina };
  }

  function setPlayer(p) {
    player = p;
    updateCam(player.wrap.position, true);
  }

  function update(dt, specialActive) {
    if (!player) return null;
    let mx = joy.x + (keys.d ? 1 : 0) - (keys.a ? 1 : 0);
    let mz = joy.y + (keys.w ? 1 : 0) - (keys.s ? 1 : 0);
    const l = Math.hypot(mx, mz);
    if (l > 1) { mx /= l; mz /= l; }
    const p = player.wrap.position;
    updateStamina(dt);
    if (dash.cd > 0) dash.cd -= dt;
    if (player.dead && dash.on) {
      dash.on = false;
      dash.fov = 0;
      player.invuln = false;
      player.dashing = false;
      player.wrap.rotation.x = 0;
      dash.onStep = dash.onEnd = null;
    }
    if (dash.buf > 0) {
      dash.buf -= dt;
      if (!dash.on && dash.cd <= 0 && !player.dead && !specialActive) {
        if (stam.value >= SC.dashCost) startDash(mx, mz, l);
        else { stam.flash = 0.3; dash.buf = 0; }
      }
    }
    const anim = player.anim;
    anim.tick(dt);
    if (dash.on) stepDash(dt, p);
    else if (l > 0.1 && !anim.busy() && !specialActive) {
      const running = (isHeld(RC.keys) || runToggle) && (RC.staminaPerSec <= 0 || stam.value > 0);
      if (running && RC.staminaPerSec > 0) {
        stam.value = Math.max(0, stam.value - RC.staminaPerSec * dt);
        stam.since = 0;
      }
      const spd = cfg.speed * (running ? RC.mult : 1);
      tryMove(p, p.x + mx * spd * dt, p.z + mz * spd * dt);
      const target = Math.atan2(mx, mz);
      const diff = Math.atan2(Math.sin(target - heading), Math.cos(target - heading));
      heading += diff * Math.min(1, dt * 14);
      player.wrap.rotation.y = heading + cfg.faceOffset;
      anim.loco(running ? 'run' : 'walk');
    } else anim.loco('idle');
    updatePuffs(dt);
    cam.fov += (cfg.cam.fov + dash.fov * Math.PI / 180 - cam.fov) * Math.min(1, dt * 18);
    p.y = heightAt(p.x, p.z);
    return p;
  }

  return {
    init,
    setPlayer,
    update,
    updateCam,
    skillDash,
    cancelDash,
    getPlayer: () => player,
    getHeading: () => heading,
    setHeading: h => {
      heading = h;
      if (player && player.wrap) player.wrap.rotation.y = h + cfg.faceOffset;
    },
    get cam() { return cam; },
    get focus() { return focus; }
  };
})();
