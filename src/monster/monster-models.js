const MonsterModels = (() => {
  const monLogged = new Set();

  function setupAnims(inst, out, key, logFn) {
    const g = inst.animationGroups || [];
    g.forEach(a => a.stop());
    const find = rx => g.find(a => rx.test(a.name));
    const notIdle = /death|die|hit|attack|bite|punch|jump|dance|run|walk|fly|dash|duck|spin|wave|yes|no$/i;
    const A = {
      idle: find(/idle/i) || g.find(a => !notIdle.test(a.name)),
      move: find(/walk/i) || find(/run/i) || find(/fast_fly/i) || find(/fly/i)
    };
    g.forEach(a => {
      if (a !== A.idle && a !== A.move) a.dispose();
    });
    if ((!A.idle || !A.move) && !monLogged.has(key) && monLogged.add(key) && logFn) {
      logFn('แอนิเมชัน ' + key + ': idle=' + !!A.idle + ' move=' + !!A.move + '\n  ชื่อ: ' + g.map(a => a.name).join(', '));
    }
    let cur = null;
    out.play = k => {
      if (cur === k || !A[k]) return;
      if (cur && A[cur]) A[cur].stop();
      const a = A[k];
      if (k === 'idle') a.start(true, 0.9 + Math.random() * 0.2, a.from + Math.random() * (a.to - a.from), a.to);
      else a.start(true);
      cur = k;
    };
    out.pause = () => { if (cur && A[cur]) A[cur].pause(); };
    out.resume = () => { if (cur && A[cur]) A[cur].play(true); };
    out.play('idle');
  }

  return { setupAnims };
})();
