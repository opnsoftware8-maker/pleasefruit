const ModelLoader = (() => {
  let B = null, scene = null, base = 'assets/';
  const cache = {};
  const resolved = {};

  const fixTex = u => u.replace(/(^|\/)Textures\//i, '$1');

  function init(opts) {
    B = opts.B;
    scene = opts.scene;
    base = opts.base || 'assets/';
    try {
      B.Tools.PreprocessUrl = fixTex;
    } catch (e) {}
    B.SceneLoader.OnPluginActivatedObservable.add(l => {
      if ('preprocessUrlAsync' in l || l.name === 'gltf') {
        l.preprocessUrlAsync = u => Promise.resolve(fixTex(u));
      }
    });
  }

  function load(path) {
    if (!cache[path]) {
      cache[path] = tryLoad(path).then(res => {
        resolved[path] = res;
        return res;
      });
    }
    return cache[path];
  }

  function get(path) {
    return Object.prototype.hasOwnProperty.call(resolved, path) ? resolved[path] : undefined;
  }

  function preload(paths, concurrency) {
    const queue = [];
    const seen = new Set();
    for (let i = 0; i < paths.length; i++) {
      const p = paths[i];
      if (!p || seen.has(p) || Object.prototype.hasOwnProperty.call(resolved, p)) continue;
      seen.add(p);
      queue.push(p);
    }
    if (!queue.length) return Promise.resolve();
    const limit = Math.max(1, Math.min(concurrency || 8, queue.length));
    let idx = 0;
    const workers = [];
    for (let w = 0; w < limit; w++) {
      workers.push((async () => {
        while (idx < queue.length) {
          const p = queue[idx++];
          await load(p);
        }
      })());
    }
    return Promise.all(workers);
  }

  async function tryLoad(path) {
    const i = path.lastIndexOf('/') + 1;
    const rawDir = base + path.slice(0, i);
    const f = path.slice(i);
    const dirs = [];
    for (const d of [rawDir, rawDir.replace(/\/monster(s?)\//i, '/monster$1/'), rawDir.replace(/\/monsters?\//i, '/Monster/')]) {
      for (const v of [d, d.replace(/\/(blob|big|flying)\//i, m => '/' + m.slice(1, 2).toUpperCase() + m.slice(2).toLowerCase())]) {
        if (!dirs.includes(v)) dirs.push(v);
      }
    }
    const names = [...new Set([
      f,
      f[0].toUpperCase() + f.slice(1),
      f.replace(/(^|[_-])([a-z])/g, (m, a, b) => a + b.toUpperCase())
    ])];
    let err = '';
    for (const dir of dirs) {
      for (const n of names) {
        try {
          return await B.SceneLoader.LoadAssetContainerAsync(dir, n, scene);
        } catch (e) {
          err = (e && (e.message || e.reason || e)) + '';
        }
      }
    }
    console.warn('โหลดไม่ได้: ' + rawDir + f + '\n  ลองแล้ว: ' + dirs.join(', ') + '\n  สาเหตุ: ' + err.slice(0, 150));
    return null;
  }

  return { init, load, get, preload, fixTex };
})();
