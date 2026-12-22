const Display = (() => {
  let api = { blocked: false, toggle() {} };

  function init(engine, canvasEl, cfg) {
    const DSP = Object.assign({ landscape: true, fullscreen: 'auto', lockOrientation: true, button: true }, cfg || {});
    const root = document.documentElement;
    api.blocked = false;

    const st = document.createElement('style');
    st.textContent = 'html,body{margin:0;padding:0;width:100%;height:100%;overflow:hidden;background:#000;overscroll-behavior:none;touch-action:none}'
      + '#c{position:fixed;left:0;top:0;width:100%;height:100%;width:100vw;height:100vh;height:100dvh;display:block;touch-action:none;outline:none}';
    document.head.appendChild(st);

    const meta = (n, c) => {
      let m = document.querySelector('meta[name="' + n + '"]');
      if (!m) {
        m = document.createElement('meta');
        m.name = n;
        document.head.appendChild(m);
      }
      m.content = c;
    };
    meta('viewport', 'width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover');
    meta('mobile-web-app-capable', 'yes');
    meta('apple-mobile-web-app-capable', 'yes');
    meta('theme-color', '#000000');

    const fsEl = () => document.fullscreenElement || document.webkitFullscreenElement;
    const canFs = !!(root.requestFullscreen || root.webkitRequestFullscreen);
    const coarse = matchMedia('(pointer:coarse)').matches;
    const lock = () => {
      if (DSP.lockOrientation && DSP.landscape && screen.orientation && screen.orientation.lock) {
        screen.orientation.lock('landscape').catch(() => {});
      }
    };

    async function enter() {
      if (!canFs || fsEl()) return;
      try {
        await (root.requestFullscreen ? root.requestFullscreen({ navigationUI: 'hide' }) : root.webkitRequestFullscreen());
      } catch (e) {
        return;
      }
      lock();
    }

    const leave = () => {
      const f = document.exitFullscreen || document.webkitExitFullscreen;
      if (f) f.call(document);
    };
    api.toggle = () => fsEl() ? leave() : enter();

    let btn = null;
    if (DSP.button && DSP.fullscreen !== false && canFs) {
      btn = document.createElement('div');
      btn.textContent = '⛶';
      btn.style.cssText = 'position:fixed;right:10px;top:10px;width:40px;height:40px;box-sizing:border-box;background:#000;border:2px solid #fff;border-radius:6px;color:#fff;font:700 22px sans-serif;display:flex;align-items:center;justify-content:center;z-index:30;cursor:pointer;user-select:none;-webkit-user-select:none;touch-action:none';
      btn.addEventListener('pointerdown', e => {
        e.preventDefault();
        e.stopPropagation();
        api.toggle();
      });
      document.body.appendChild(btn);
    }

    addEventListener('keydown', e => {
      if (e.code === 'KeyF' && !e.repeat && DSP.fullscreen !== false) api.toggle();
    });

    if (DSP.fullscreen === 'auto' && canFs) {
      const first = () => {
        removeEventListener('pointerup', first);
        removeEventListener('keydown', first);
        enter();
      };
      addEventListener('pointerup', first);
      addEventListener('keydown', first);
    }

    const ov = document.createElement('div');
    ov.style.cssText = 'position:fixed;inset:0;background:#000;color:#fff;display:none;flex-direction:column;align-items:center;justify-content:center;gap:14px;z-index:100;font:700 18px sans-serif;text-align:center;padding:24px';
    ov.innerHTML = '<div style="font-size:54px;transform:rotate(90deg)">📱</div><div>กรุณาหมุนอุปกรณ์เป็นแนวนอน</div><div style="font:400 13px sans-serif;opacity:.7">Please rotate your device to landscape</div>';
    document.body.appendChild(ov);

    function layout() {
      engine.resize();
      if (btn) btn.textContent = fsEl() ? '✕' : '⛶';
      api.blocked = !!(DSP.landscape && coarse && innerHeight > innerWidth);
      ov.style.display = api.blocked ? 'flex' : 'none';
    }

    addEventListener('resize', layout);
    addEventListener('orientationchange', () => setTimeout(layout, 150));
    document.addEventListener('fullscreenchange', layout);
    document.addEventListener('webkitfullscreenchange', layout);
    if (window.visualViewport) visualViewport.addEventListener('resize', layout);
    if (typeof ResizeObserver !== 'undefined' && canvasEl) {
      try {
        new ResizeObserver(layout).observe(canvasEl);
      } catch (e) {}
    }
    layout();
    return api;
  }

  return {
    init,
    get blocked() { return api.blocked; },
    toggle() { return api.toggle(); }
  };
})();
