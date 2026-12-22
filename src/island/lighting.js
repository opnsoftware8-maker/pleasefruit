const Lighting = (() => {
  const DEF = {
    enabled: true,
    brightness: 1,
    debug: false,
    sun: { azimuth: -39, elevation: 57, color: [1, 0.95, 0.82], intensity: 1.0 },
    ambient: { intensity: 0.5, sky: [0.85, 0.92, 1], ground: [0.45, 0.42, 0.38] },
    shadows: {
      enabled: true,
      size: 1024,
      radius: 90,
      darkness: 0.25,
      filter: 'pcf',
      quality: 'low',
      bias: 0.0004,
      normalBias: null,
      refreshEvery: 1,
      casterRefresh: 0.25
    },
    casters: {
      characters: true,
      monsters: true,
      props: ['^palm', '^pine$', '^tree$', '^tower(L|M)?$', '^house(L)?$', '^tent$', '^mast(L)?$', '^ship(L)?$', '^wreck$'],
      exclude: 'fx|puff|slash|particle|spark|trail|debug|helper|gizmo|hpbar|bar$|^ph$|ring|grip|shadow'
    },
    receivers: { terrain: true }
  };
  const isObj = v => v && typeof v === 'object' && !Array.isArray(v);
  const merge = (a, b) => {
    const o = Object.assign({}, a);
    for (const k in (b || {})) o[k] = isObj(o[k]) && isObj(b[k]) ? merge(o[k], b[k]) : b[k];
    return o;
  };

  let S = null;

  function init(scene, opts) {
    if (S) dispose();
    const B = (opts && opts.B) || BABYLON;
    const user = typeof LIGHTING_CONFIG !== 'undefined' ? LIGHTING_CONFIG : {};
    S = {
      B,
      scene,
      engine: (opts && opts.engine) || scene.getEngine(),
      cfg: merge(DEF, user),
      hemi: null,
      sun: null,
      ownHemi: false,
      ownSun: false,
      gen: null,
      sig: '',
      entries: [],
      map: new Map(),
      receivers: new Set(),
      propRx: [],
      excludeRx: null,
      acc: 1e9,
      dirty: false,
      dir: new B.Vector3(0, -1, 0),
      right: new B.Vector3(1, 0, 0),
      up: new B.Vector3(0, 0, 1),
      dist: 0
    };
    const lights = scene.lights || [];
    S.sun = lights.find(l => l instanceof B.DirectionalLight) || null;
    S.hemi = lights.find(l => l instanceof B.HemisphericLight) || null;
    if (!S.sun) {
      S.sun = new B.DirectionalLight('sun', new B.Vector3(0, -1, 0), scene);
      S.ownSun = true;
    }
    if (!S.hemi) {
      S.hemi = new B.HemisphericLight('ambient', new B.Vector3(0, 1, 0), scene);
      S.ownHemi = true;
    }
    if (lights.filter(l => l instanceof B.DirectionalLight).length > 1) {
      console.warn('[lighting] มี DirectionalLight หลายดวง — ปรับและทอดเงาเฉพาะดวงแรก');
    }
    scene.onDisposeObservable.addOnce(dispose);
    configure();
    if (S.cfg.debug) {
      console.info('[lighting] เปิดแล้ว | แดด ' + S.sun.intensity.toFixed(2) + ' + แสงเติม ' + S.hemi.intensity.toFixed(2) + ' | เงา ' + (S.gen ? S.cfg.shadows.size + (S.gen.usePercentageCloserFiltering ? ' PCF' : ' Poisson') : 'ปิด'));
    }
    return api;
  }

  function configure() {
    const { B, cfg, sun, hemi } = S, C = a => new B.Color3(a[0], a[1], a[2]);
    S.propRx = (cfg.casters.props || []).map(s => new RegExp(s, 'i'));
    S.excludeRx = cfg.casters.exclude ? new RegExp(cfg.casters.exclude, 'i') : null;
    const az = cfg.sun.azimuth * Math.PI / 180, el = cfg.sun.elevation * Math.PI / 180;
    S.dir.set(Math.sin(az) * Math.cos(el), -Math.sin(el), Math.cos(az) * Math.cos(el)).normalize();
    sun.direction = S.dir.clone();
    sun.diffuse = C(cfg.sun.color);
    sun.specular = C(cfg.sun.color);
    sun.intensity = cfg.enabled ? cfg.sun.intensity * cfg.brightness : 0;
    hemi.diffuse = C(cfg.ambient.sky);
    hemi.groundColor = C(cfg.ambient.ground);
    hemi.specular = B.Color3.Black();
    hemi.intensity = cfg.ambient.intensity * cfg.brightness;
    B.Vector3.CrossToRef(B.Vector3.Up(), S.dir, S.right);
    S.right.normalize();
    B.Vector3.CrossToRef(S.dir, S.right, S.up);
    S.up.normalize();
    S.receivers.forEach(m => { m.receiveShadows = !!(cfg.enabled && cfg.shadows.enabled); });
    const c = cfg.shadows;
    const sig = [cfg.enabled, c.enabled, c.size, c.filter, c.quality, c.radius, c.bias, c.normalBias, c.refreshEvery, c.darkness].join('|');
    if (sig !== S.sig) {
      S.sig = sig;
      buildShadow();
    }
  }

  function buildShadow() {
    const { B, cfg, sun } = S, c = cfg.shadows;
    if (S.gen) {
      S.gen.dispose();
      S.gen = null;
    }
    if (!cfg.enabled || !c.enabled) {
      sun.shadowEnabled = false;
      return;
    }
    const gen = new B.ShadowGenerator(c.size, sun);
    const gl2 = (S.engine.webGLVersion || 1) >= 2;
    if (c.filter === 'pcf' && gl2) {
      gen.usePercentageCloserFiltering = true;
      gen.filteringQuality = {
        low: B.ShadowGenerator.QUALITY_LOW,
        medium: B.ShadowGenerator.QUALITY_MEDIUM,
        high: B.ShadowGenerator.QUALITY_HIGH
      }[c.quality] ?? B.ShadowGenerator.QUALITY_LOW;
    } else if (c.filter !== 'none') {
      gen.usePoissonSampling = true;
    }
    const R = c.radius, texel = 2 * R / c.size;
    gen.bias = c.bias;
    gen.normalBias = c.normalBias == null ? texel * 0.6 : c.normalBias;
    gen.setDarkness(c.darkness);
    gen.transparencyShadow = false;
    gen.forceBackFacesOnly = false;
    S.dist = R * 1.4;
    sun.autoUpdateExtends = false;
    sun.autoCalcShadowZBounds = false;
    sun.shadowFrustumSize = 2 * R;
    sun.shadowMinZ = 1;
    sun.shadowMaxZ = S.dist + R * 2.2;
    sun.shadowEnabled = true;
    const sm = gen.getShadowMap();
    sm.refreshRate = Math.max(1, c.refreshEvery | 0);
    sm.renderList.length = 0;
    S.gen = gen;
    S.acc = 1e9;
  }

  function register(root, key, p) {
    if (!S || !p || p.inst) return 0;
    const cs = S.cfg.casters;
    const ok = p.char ? cs.characters : p.mon ? cs.monsters : S.propRx.some(r => r.test(key));
    return ok ? addCaster(root) : 0;
  }

  function addCaster(node) {
    if (!S) return 0;
    const list = node.getChildMeshes ? node.getChildMeshes(false) : [];
    if (node.getTotalVertices) list.unshift(node);
    let n = 0;
    for (const m of list) {
      if (S.map.has(m) || !m.getTotalVertices || m.getTotalVertices() === 0 || m.getClassName() === 'InstancedMesh') continue;
      if (S.excludeRx && S.excludeRx.test(m.name || '')) continue;
      if (m.metadata && m.metadata.noShadow) continue;
      m.computeWorldMatrix(true);
      const e = { m, obs: m.onDisposeObservable.addOnce(() => removeCaster(m)) };
      S.entries.push(e);
      S.map.set(m, e);
      n++;
    }
    if (n) S.dirty = true;
    return n;
  }

  function removeCaster(node) {
    if (!S) return;
    const list = node.getChildMeshes ? node.getChildMeshes(false) : [];
    if (node.getTotalVertices) list.unshift(node);
    for (const m of list) {
      const e = S.map.get(m);
      if (!e) continue;
      S.map.delete(m);
      m.onDisposeObservable.remove(e.obs);
      const i = S.entries.indexOf(e);
      if (i >= 0) {
        S.entries[i] = S.entries[S.entries.length - 1];
        S.entries.pop();
      }
    }
    S.dirty = true;
  }

  function addReceiver(mesh) {
    if (!S) return;
    S.receivers.add(mesh);
    mesh.receiveShadows = !!(S.cfg.enabled && S.cfg.shadows.enabled);
  }

  function update(dt, f) {
    if (!S || !S.gen) return;
    const c = S.cfg.shadows, R = c.radius, texel = 2 * R / c.size, d = S.dir, r = S.right, u = S.up;
    const px = Math.round((f.x * r.x + f.y * r.y + f.z * r.z) / texel) * texel;
    const py = Math.round((f.x * u.x + f.y * u.y + f.z * u.z) / texel) * texel;
    const pd = f.x * d.x + f.y * d.y + f.z * d.z - S.dist;
    S.sun.position.copyFromFloats(r.x * px + u.x * py + d.x * pd, r.y * px + u.y * py + d.y * pd, r.z * px + u.z * py + d.z * pd);
    S.acc += dt;
    if (!S.dirty && S.acc < c.casterRefresh) return;
    if (S.dirty && S.acc < Math.min(0.12, c.casterRefresh)) return;
    S.acc = 0;
    S.dirty = false;
    const rl = S.gen.getShadowMap().renderList, lim = (R * 1.3) * (R * 1.3);
    rl.length = 0;
    for (let i = 0; i < S.entries.length; i++) {
      const m = S.entries[i].m, p = m.getAbsolutePosition(), dx = p.x - f.x, dz = p.z - f.z;
      if (dx * dx + dz * dz <= lim) rl.push(m);
    }
  }

  function refreshShadows() {
    if (!S) return;
    S.dirty = true;
    S.acc = 1e9;
  }

  function set(patch) {
    if (!S) return;
    S.cfg = merge(S.cfg, patch);
    configure();
  }

  function dispose() {
    if (!S) return;
    const s = S;
    S = null;
    if (s.gen) s.gen.dispose();
    s.sun.shadowEnabled = false;
    s.entries.forEach(e => e.m.onDisposeObservable.remove(e.obs));
    s.receivers.forEach(m => { m.receiveShadows = false; });
    s.entries.length = 0;
    s.map.clear();
    s.receivers.clear();
    if (s.ownSun) s.sun.dispose();
    if (s.ownHemi) s.hemi.dispose();
  }

  const api = {
    init,
    register,
    addCaster,
    removeCaster,
    addReceiver,
    update,
    refreshShadows,
    set,
    dispose,
    get config() { return S && S.cfg; },
    get casterCount() { return S ? S.entries.length : 0; },
    get shadowGenerator() { return S && S.gen; }
  };
  return api;
})();
