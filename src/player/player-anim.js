const PlayerAnim = (() => {
  const LOCO_FALLBACK = { walk: 'run', run: 'walk' };
  const ANIM_DEBUG_ORDER = ['hit', 'death', 'interact', 'pickup', 'throw', 'useItem', 'spawnGround', 'spawnAir', 'idleAlt'];
  let animDebugged = false;
  let animCfg = { blend: 0.1, debugKeys: false };
  let animStates = {};
  let animConts = [];

  function init(cfg, extraStates) {
    animCfg = Object.assign({ blend: 0.1, debugKeys: false }, cfg || {});
    animStates = Object.assign({
      idle: { clip: [/^Idle_A$/i, /idle/i], loop: true, randomStart: true },
      walk: { clip: [/^Walking_A$/i, /walk/i], loop: true },
      run: { clip: [/^Running_A$/i, /run/i], loop: true },
      dash: { clip: [/dodge_forward/i, /dodge|roll|evade|sidestep/i] },
      dashFallback: { clip: [/^Running_B$/i, /run/i], loop: true, speed: 2 },
      idleAlt: { clip: [/^Idle_B$/i], loop: true, randomStart: true },
      hit: { clip: [/^Hit_A$/i] },
      hitAlt: { clip: [/^Hit_B$/i] },
      death: { clip: [/^Death_A$/i], lockMove: true, hold: true },
      deathAlt: { clip: [/^Death_B$/i], lockMove: true, hold: true },
      interact: { clip: [/^Interact$/i], lockMove: true },
      pickup: { clip: [/^PickUp$/i], lockMove: true },
      throw: { clip: [/^Throw$/i], lockMove: true },
      useItem: { clip: [/^Use_Item$/i], lockMove: true },
      spawnGround: { clip: [/^Spawn_Ground$/i], lockMove: true },
      spawnAir: { clip: [/^Spawn_Air$/i], lockMove: true }
    }, extraStates || {}, animCfg.states || {});
  }

  function setContainers(conts) {
    animConts = conts || [];
  }

  function bindDebugKeys(getPlayer) {
    if (!animCfg.debugKeys) return;
    addEventListener('keydown', e => {
      const player = getPlayer();
      if (!player || !player.anim || !/^Digit[0-9]$/.test(e.code)) return;
      const n = +e.code.slice(5);
      if (n === 0) player.anim.reset();
      else if (ANIM_DEBUG_ORDER[n - 1]) player.anim.act(ANIM_DEBUG_ORDER[n - 1]);
    });
  }

  function setup(root, out, getPlayer, logFn) {
    const map = {};
    root.getChildTransformNodes(false).concat(root.getChildMeshes()).forEach(n => { map[n.name] = n; });
    const groups = [];
    animConts.forEach(ac => ac && ac.animationGroups.forEach(g => {
      const cl = g.clone('c_' + g.name, t => map[t.name] || null);
      cl.stop();
      groups.push(cl);
    }));
    groups.forEach(g => g.targetedAnimations.forEach(t => {
      t.animation.enableBlending = true;
      t.animation.blendingSpeed = animCfg.blend;
    }));
    if (!window._clipList) {
      window._clipList = 1;
      console.info('[anims] ท่าที่โหลดได้ ' + groups.length + ' ท่า:', groups.map(g => g.name.replace(/^c_/, '')).join(', '));
    }

    const states = {};
    for (const k in animStates) {
      const d = animStates[k];
      let g = null, idx = -1;
      [].concat(d.clip).some((rx, i) => {
        g = groups.find(x => rx.test(x.name.replace(/^c_/, '')));
        idx = i;
        return !!g;
      });
      if (g) states[k] = Object.assign({}, d, { g, idx });
    }

    const weakAtk = Object.keys(animStates).filter(k => /^atk(?!2h|Dual)/.test(k) && (!states[k] || states[k].idx > 0));
    if (weakAtk.length && !window._atkWarned && (window._atkWarned = 1) && logFn) {
      logFn('ท่าฟันบางท่าไม่พบคลิปชื่อตรง: ' + weakAtk.join(', ') + '\n  ตรวจว่าโหลด weapon/Rig_Medium_CombatMelee.glb ใน CFG.anims แล้ว (ต้องอยู่ที่ assets/weapon/)');
    }
    if (!animDebugged && (!states.idle || !(states.walk || states.run))) {
      animDebugged = true;
      if (logFn) {
        logFn('แอนิเมชัน: พบ ' + groups.length + ' ท่า, idle=' + !!states.idle + ', walk=' + !!states.walk + ', run=' + !!states.run + '\n  ชื่อ: ' + groups.slice(0, 6).map(g => g.name).join(', '));
      }
    }

    let cur = null, act = null;
    const fpsOf = g => (g.targetedAnimations[0] && g.targetedAnimations[0].animation.framePerSecond) || 30;
    function begin(name, speed, to) {
      const st = states[name];
      if (!st) return null;
      if (cur && states[cur]) states[cur].g.stop();
      const g = st.g;
      let sp = speed || st.speed || 1;
      if (st.randomStart) sp *= 0.9 + Math.random() * 0.2;
      g.start(!!st.loop, sp, g.from, to || g.to);
      if (st.randomStart) g.goToFrame(g.from + Math.random() * (g.to - g.from));
      cur = name;
      return { st, sp };
    }

    const api = {
      state: () => cur,
      has: n => !!states[n],
      exact: n => !!(states[n] && states[n].idx === 0),
      list: () => Object.keys(states),
      busy: () => !!(act && act.st.lockMove),
      loco(n) {
        const player = getPlayer ? getPlayer() : null;
        if (act) {
          if (act.done && act.st.hold && !(player && player.dead)) {
            act = null;
            cur = null;
          } else return;
        }
        if (!states[n]) n = LOCO_FALLBACK[n];
        if (n && cur !== n) begin(n);
      },
      act(n, o) {
        const st = states[n];
        if (!st) return false;
        act = null;
        if (st.loop) {
          begin(n);
          return true;
        }
        const g = st.g, len = (g.to - g.from) / fpsOf(g);
        const r = begin(n, o && o.duration ? len / o.duration : 0);
        act = { st, left: len / r.sp, done: false };
        return true;
      },
      reset() {
        if (cur && states[cur]) states[cur].g.stop();
        act = null;
        cur = null;
      },
      tick(dt) {
        if (act && !act.done && (act.left -= dt) <= 0) {
          if (act.st.hold) act.done = true;
          else {
            act = null;
            cur = null;
          }
        }
      },
      dash(dur) {
        act = null;
        if (states.dash) {
          const g = states.dash.g, fps = fpsOf(g), len = (g.to - g.from) / fps, r = Math.min(2.5, len / dur);
          begin('dash', r, Math.min(g.to, g.from + r * dur * fps));
          return 'real';
        }
        return begin('dashFallback') ? 'fallback' : false;
      }
    };

    out.anim = api;
    out.getSlot = n => map[n] || null;
    out.findSlot = rx => {
      const k = Object.keys(map).find(n => rx.test(n));
      return k ? map[k] : null;
    };
    console.info('[anims] จุดจับมือที่พบบนตัวละคร:', Object.keys(map).filter(n => /hand|slot/i.test(n)));
    out.dash = api.dash;
    out.play = k => {
      if (k === 'move') return api.loco('walk');
      const st = states[k];
      return st && st.loop ? api.loco(k) : api.act(k);
    };
    api.loco('idle');
  }

  return { init, setContainers, bindDebugKeys, setup };
})();
