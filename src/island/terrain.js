const IslandTerrain = (() => {
  let B = null, scene = null, cfg = null;
  let CELL = 4, COLS = 0, ROWS = 0, X0 = 0, ZN = 0;
  let LV = null, COL = null, RAMP = null;
  let ter = null, sea = null;
  const COLL = [];
  const props = [];
  let _head = null;

  const chAt = (c, i) => (c < 0 || i < 0 || c >= COLS || i >= ROWS) ? '.' : MAP[i][c];

  function flatH(c, i) {
    const ch = chAt(c, i);
    if (ch === '=') return flatH(c - 1, i) ?? flatH(c, i - 1) ?? 0;
    return LV[ch] ?? null;
  }

  function rampBase(c, i) {
    const d = RAMP[chAt(c, i)];
    return flatH(c - d[0], i + d[1]) ?? 0;
  }

  function corners(c, i) {
    const f = flatH(c, i);
    if (f !== null) return [f, f, f, f];
    const d = RAMP[chAt(c, i)];
    if (!d) return [-1.5, -1.5, -1.5, -1.5];
    const b = rampBase(c, i), t = b + cfg.step;
    if (d[1] === 1) return [t, t, b, b];
    if (d[1] === -1) return [b, b, t, t];
    return d[0] === 1 ? [b, t, t, b] : [t, b, b, t];
  }

  function heightAt(x, z) {
    const u = (x - X0) / CELL, v = (ZN - z) / CELL;
    const c = Math.floor(u), i = Math.floor(v);
    const h = corners(c, i), fx = u - c, fz = 1 - (v - i);
    const n = h[0] + (h[1] - h[0]) * fx;
    const s = h[3] + (h[2] - h[3]) * fx;
    return s + (n - s) * fz;
  }

  function onPath(x, z) {
    return PATHS.some(pl => {
      for (let k = 0; k < pl.length - 1; k++) {
        const [ax, az] = pl[k], [bx, bz] = pl[k + 1], dx = bx - ax, dz = bz - az;
        const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / ((dx * dx + dz * dz) || 1)));
        if (Math.hypot(x - (ax + dx * t), z - (az + dz * t)) < (cfg.pathW || 2.5)) return true;
      }
      return false;
    });
  }

  function mat(hex) {
    const m = new B.StandardMaterial('m', scene);
    m.diffuseColor = B.Color3.FromHexString(hex);
    m.specularColor = B.Color3.Black();
    return m;
  }

  function build(opts) {
    B = opts.B;
    scene = opts.scene;
    cfg = opts.cfg;
    CELL = cfg.cell;
    COLS = MAP[0].length;
    ROWS = MAP.length;
    X0 = -COLS * CELL / 2;
    ZN = ROWS * CELL / 2;
    LV = cfg.lv || { ',': 0, g: 2, h: 4, A: 4, p: 0 };
    COL = Object.assign({ ',': '#e8d49a', g: '#79c24f', h: '#6fae45', A: '#e2c88a', p: '#9a6b3a' }, cfg.groundColors || {});
    RAMP = { '^': [0, 1], v: [0, -1], '>': [1, 0], '<': [-1, 0] };
    const pathHex = cfg.pathColor || '#cfa66a';

    const P = [], N = [], C = [], I = [];
    function quad(a, b, c, d, n, col) {
      const k = P.length / 3;
      [a, b, c, d].forEach(v => {
        P.push(v[0], v[1], v[2]);
        N.push(n[0], n[1], n[2]);
        C.push(col.r, col.g, col.b, 1);
      });
      I.push(k, k + 1, k + 2, k, k + 2, k + 3);
    }

    let sideCol;
    function side(p, q, ha, hb, na, nb, n) {
      if ((ha - na) + (hb - nb) <= 0.01) return;
      const ba = Math.min(ha, na), bb = Math.min(hb, nb);
      quad([p[0], ha, p[1]], [q[0], hb, q[1]], [q[0], bb, q[1]], [p[0], ba, p[1]], n, sideCol);
    }

    for (let i = 0; i < ROWS; i++) {
      for (let c = 0; c < COLS; c++) {
        const ch = MAP[i][c];
        if (ch === '.' || ch === '=') continue;
        const h = corners(c, i), x0 = X0 + c * CELL, x1 = x0 + CELL, z1 = ZN - i * CELL, z0 = z1 - CELL;
        const shade = 0.95 + 0.06 * ((c + i) & 1) + 0.05 * Math.sin(c * 0.23) * Math.cos(i * 0.19);
        const top = B.Color3.FromHexString(
          RAMP[ch]
            ? '#a89b84'
            : (flatH(c, i) !== null && ch !== 'p' && onPath(x0 + CELL / 2, z0 + CELL / 2))
              ? pathHex
              : COL[ch]
        ).scale(shade);
        const sx = ((h[1] + h[2]) - (h[0] + h[3])) / 2 / CELL;
        const sz = ((h[0] + h[1]) - (h[2] + h[3])) / 2 / CELL;
        const nl = Math.hypot(sx, 1, sz);
        quad([x0, h[0], z1], [x1, h[1], z1], [x1, h[2], z0], [x0, h[3], z0], [-sx / nl, 1 / nl, -sz / nl], top);
        sideCol = B.Color3.FromHexString(ch === ',' ? '#bfa86f' : ch === 'p' ? '#6e4a26' : '#848d97');
        const nb = (dc, di) => corners(c + dc, i + di);
        side([x0, z1], [x1, z1], h[0], h[1], nb(0, -1)[3], nb(0, -1)[2], [0, 0, 1]);
        side([x0, z0], [x1, z0], h[3], h[2], nb(0, 1)[0], nb(0, 1)[1], [0, 0, -1]);
        side([x0, z1], [x0, z0], h[0], h[3], nb(-1, 0)[1], nb(-1, 0)[2], [-1, 0, 0]);
        side([x1, z1], [x1, z0], h[1], h[2], nb(1, 0)[0], nb(1, 0)[3], [1, 0, 0]);
      }
    }

    const vd = new B.VertexData();
    vd.positions = P;
    vd.indices = I;
    vd.normals = N;
    vd.colors = C;
    ter = new B.Mesh('terrain', scene);
    vd.applyToMesh(ter);
    const tm = new B.StandardMaterial('tm', scene);
    tm.specularColor = B.Color3.Black();
    tm.backFaceCulling = false;
    ter.material = tm;
    ter.isPickable = false;
    ter.freezeWorldMatrix();

    sea = B.MeshBuilder.CreateGround('sea', { width: cfg.seaSize || 600, height: cfg.seaSize || 600 }, scene);
    sea.position.y = -1;
    sea.material = mat('#3d9bd6');
    sea.isPickable = false;

    const rings = typeof RINGS !== 'undefined' ? RINGS : [[-46, 34, '#c0392b', 3.5], [44, 0, '#e67e22', 3.5]];
    rings.forEach(([x, z, c, rad]) => {
      const d = B.MeshBuilder.CreateDisc('ring', { radius: rad || 3.5, tessellation: 48 }, scene);
      d.rotation.x = Math.PI / 2;
      d.position.set(x, heightAt(x, z) + 0.06, z);
      d.material = mat(c);
      d.isPickable = false;
    });

    _head = new B.Vector3();
    return { terrain: ter, sea };
  }

  function perimeterFence() {
    const out = [], NB = [[0, -1, 3, 2], [0, 1, 0, 1], [-1, 0, 1, 2], [1, 0, 0, 3]];
    for (let i = 0; i < ROWS; i++) {
      for (let c = 0; c < COLS; c++) {
        const ch = MAP[i][c];
        if (!(ch in LV) || ch === ',' || ch === 'p') continue;
        const h = flatH(c, i), x0 = X0 + c * CELL, z0 = ZN - (i + 1) * CELL;
        NB.forEach(([dc, di, ia, ib], k) => {
          const n = corners(c + dc, i + di);
          if (n[ia] >= h - 0.05 && n[ib] >= h - 0.05) return;
          if ((c + i) % (cfg.fenceStep || 1)) return;
          const pos = [
            [x0 + 2, z0 + CELL - 0.4, 0],
            [x0 + 2, z0 + 0.4, 0],
            [x0 + 0.4, z0 + 2, Math.PI / 2],
            [x0 + CELL - 0.4, z0 + 2, Math.PI / 2]
          ][k];
          out.push(['fenceE', pos[0], pos[1], pos[2]]);
        });
      }
    }
    return out;
  }

  function buildCellProps() {
    const cellProps = [];
    for (let i = 0; i < ROWS; i++) {
      for (let c = 0; c < COLS; c++) {
        const ch = MAP[i][c], x = X0 + c * CELL + CELL / 2, z = ZN - i * CELL - CELL / 2;
        if (ch === 'p') cellProps.push(['dock', x, z, 0]);
        if (ch === '=') {
          cellProps.push(['bridge', x, z, (chAt(c - 1, i) !== '.' && chAt(c + 1, i) !== '.') ? 0 : Math.PI / 2]);
        }
      }
    }
    return cellProps;
  }

  const hitProp = (x, z) => COLL.some(c => (x - c[0]) ** 2 + (z - c[1]) ** 2 < (c[2] + 0.45) ** 2);

  function onBridge(x, z) {
    const c = Math.floor((x - X0) / CELL), i = Math.floor((ZN - z) / CELL);
    if (chAt(c, i) !== '=') return true;
    const ew = chAt(c - 1, i) !== '.' && chAt(c + 1, i) !== '.';
    return (ew ? Math.abs(z - (ZN - i * CELL - 2)) : Math.abs(x - (X0 + c * CELL + 2))) < 1.5;
  }

  function tryMove(p, nx, nz) {
    const gy = heightAt(p.x, p.z);
    const ok = (x, z) => {
      const h = heightAt(x, z);
      return h > -1 && Math.abs(h - gy) < 0.7 && !hitProp(x, z) && onBridge(x, z);
    };
    if (ok(nx, p.z)) p.x = nx;
    if (ok(p.x, nz)) p.z = nz;
  }

  function interior(x, z) {
    const c = Math.floor((x - X0) / CELL), i = Math.floor((ZN - z) / CELL), f = flatH(c, i);
    if (f === null) return false;
    for (let a = -1; a <= 1; a++) {
      for (let b = -1; b <= 1; b++) {
        if (flatH(c + a, i + b) !== f) return false;
      }
    }
    return true;
  }

  const inKeepout = (x, z) => typeof KEEPOUT !== 'undefined' && KEEPOUT.some(k => x > k[0] && z > k[1] && x < k[2] && z < k[3]);

  function expandScatter() {
    const out = [], pts = [[0, 0], ...PLACE.map(p => [p[1], p[2]])];
    SCATTER.forEach(([k, n, x1, z1, x2, z2, seed]) => {
      let s = seed * 9973 + 1;
      const rnd = () => (s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296;
      let got = 0, tries = 0;
      while (got < n && tries++ < n * 40) {
        const x = x1 + (x2 - x1) * rnd(), z = z1 + (z2 - z1) * rnd();
        if (!interior(x, z) || inKeepout(x, z) || onPath(x, z) || pts.some(q => (q[0] - x) ** 2 + (q[1] - z) ** 2 < 12)) continue;
        pts.push([x, z]);
        out.push([k, x, z, rnd() * 6.28]);
        got++;
      }
    });
    return out;
  }

  function isFlatAllowed(x, z) {
    const ch = chAt(Math.floor((x - X0) / CELL), Math.floor((ZN - z) / CELL));
    return ch in LV && ch !== 'p';
  }

  function addCollider(x, z, r) {
    COLL.push([x, z, r]);
  }

  function registerProp(meshes) {
    const prop = { meshes, v: 1 };
    meshes.forEach(m => { m.metadata = { prop }; });
    props.push(prop);
  }

  function fadeProps(p, cam) {
    if (!_head || !scene) return;
    _head.copyFromFloats(p.x, p.y + 1.2, p.z);
    const dir = _head.subtract(cam.position), len = dir.length();
    const ray = new B.Ray(cam.position, dir.normalize(), len);
    const hit = new Set(scene.multiPickWithRay(ray, m => m.metadata && m.metadata.prop).map(h => h.pickedMesh.metadata.prop));
    props.forEach(pr => {
      const t = hit.has(pr) ? 0.2 : 1;
      if (pr.v === t) return;
      pr.v += (t - pr.v) * 0.2;
      if (Math.abs(pr.v - t) < 0.02) pr.v = t;
      pr.meshes.forEach(m => { m.visibility = pr.v; });
    });
  }

  function zoneNameAt(x, z) {
    const zf = typeof ZONES !== 'undefined' && ZONES.find(item => Math.hypot(x - item.x, z - item.z) < item.r);
    return zf ? zf.name : 'ลานกลางเกาะ';
  }

  return {
    build,
    heightAt,
    chAt,
    flatH,
    corners,
    onPath,
    perimeterFence,
    buildCellProps,
    expandScatter,
    tryMove,
    hitProp,
    onBridge,
    interior,
    inKeepout,
    isFlatAllowed,
    addCollider,
    registerProp,
    fadeProps,
    zoneNameAt,
    mat,
    get terrain() { return ter; },
    get sea() { return sea; },
    get colliders() { return COLL; },
    get props() { return props; }
  };
})();
