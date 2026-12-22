const PlayerStats = (() => {
  const KEYS = ['melee', 'health', 'fruit', 'sword'];
  const DEF = {
    pointsPerLevel: 3,
    perPoint: { staminaMax: 5, meleeDamage: 5, maxHp: 5, fruitDamage: 5, swordDamage: 5 },
    weaponClass: { dagger: 'melee', dualAxe: 'melee', sword: 'sword' },
    debugLevelUp: false
  };

  let cfg = DEF, H = null, S = null, ready = false;
  let level = 1;
  const stats = { melee: 1, health: 1, fruit: 1, sword: 1 };
  const base = { hp: 100, stamina: 100 };
  const listeners = [];

  const spent = () => KEYS.reduce((n, k) => n + (stats[k] - 1), 0);
  const total = () => Math.max(0, (level - 1) * cfg.pointsPerLevel);
  const available = () => Math.max(0, total() - spent());

  function apply() {
    if (!ready) return;
    const hpMax = base.hp + (stats.health - 1) * cfg.perPoint.maxHp;
    if (H && H.setPlayerMaxHp) H.setPlayerMaxHp(hpMax);
    const stMax = base.stamina + (stats.melee - 1) * cfg.perPoint.staminaMax;
    if (S && S.cfg) {
      const diff = stMax - S.cfg.max;
      S.cfg.max = stMax;
      if (diff > 0 && S.add) S.add(diff);
      else if (S.state && S.state.value > stMax) S.state.value = stMax;
    }
  }

  function changed() {
    apply();
    const snap = snapshot();
    listeners.forEach(fn => {
      try { fn(snap); } catch (e) { console.error(e); }
    });
    if (typeof Events !== 'undefined' && Events.emit) Events.emit('stats:changed', snap);
  }

  function snapshot() {
    return { level, stats: Object.assign({}, stats), total: total(), spent: spent(), available: available() };
  }

  function init(o) {
    o = o || {};
    const c = o.cfg || {};
    cfg = Object.assign({}, DEF, c, {
      perPoint: Object.assign({}, DEF.perPoint, c.perPoint || {}),
      weaponClass: Object.assign({}, DEF.weaponClass, c.weaponClass || {})
    });
    H = o.Health || (typeof Health !== 'undefined' ? Health : null);
    S = o.Stamina || window.Stamina || null;
    if (H && H.player && H.player.hpMax) base.hp = H.player.hpMax;
    if (S && S.cfg) base.stamina = S.cfg.max;
    ready = true;
    if (typeof Events !== 'undefined' && typeof Events.on === 'function') {
      Events.on('player:level', d => { if (d && d.level) setLevel(d.level); });
    }
    changed();
    return api;
  }

  function setLevel(n) {
    n = Math.max(1, Math.floor(+n || 1));
    if (n === level) return;
    level = n;
    if (spent() > total()) KEYS.forEach(k => { stats[k] = 1; });
    changed();
    if (typeof Events !== 'undefined' && Events.emit) Events.emit('player:levelup', { level });
  }

  const addLevel = (n = 1) => setLevel(level + n);

  function upgrade(key, n = 1) {
    if (!KEYS.includes(key) || available() < n || n < 1) return false;
    stats[key] += n;
    changed();
    return true;
  }

  function reset() {
    KEYS.forEach(k => { stats[k] = 1; });
    changed();
  }

  const weaponClassOf = id => cfg.weaponClass[id] || 'melee';
  function damageBonus(weaponId) {
    return weaponClassOf(weaponId) === 'sword'
      ? (stats.sword - 1) * cfg.perPoint.swordDamage
      : (stats.melee - 1) * cfg.perPoint.meleeDamage;
  }

  const fruitDamage = () => (stats.fruit - 1) * cfg.perPoint.fruitDamage;

  const api = {
    KEYS,
    init,
    setLevel,
    addLevel,
    upgrade,
    reset,
    damageBonus,
    fruitDamage,
    snapshot,
    get level() { return level; },
    get stats() { return stats; },
    get available() { return available(); },
    get total() { return total(); },
    get spent() { return spent(); },
    get cfg() { return cfg; },
    onChange: fn => { listeners.push(fn); }
  };
  return api;
})();
window.PlayerStats = PlayerStats;
