const Events = (() => {
  const map = {};
  return {
    on(name, fn) {
      (map[name] = map[name] || []).push(fn);
      return () => Events.off(name, fn);
    },
    off(name, fn) {
      map[name] = (map[name] || []).filter(f => f !== fn);
    },
    emit(name, data) {
      (map[name] || []).slice().forEach(fn => {
        try {
          fn(data);
        } catch (e) {
          console.error('[Events]', name, e);
        }
      });
    }
  };
})();
