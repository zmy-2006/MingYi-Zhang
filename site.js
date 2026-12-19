(() => {
  'use strict';
  const $ = s => document.querySelector(s);
  const language = $('.language');
  const hero = $('#hero');
  const motion = $('#motion-switch');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const viewer = $('#viewer');
  const screen = $('.screen');
  const picker = $('.picker');
  const english = () => new URL(location.href).searchParams.get('lang') !== 'zh';
  let en = english();
  const tr = (zh, eng) => en ? eng : zh;
  const projects = {
    'topogap': {
      title: ['TopoGap · 实车实验', 'TopoGap · Track tests'],
      clips: [
        ['中间穿越', 'Between cars', 'middle.mp4'],
        ['同侧双超', 'Same side', 'same-side.mp4'],
        ['先右后左', 'Right then left', 'switch.mp4']
      ]
    },
    'roboracer': {
      title: ['IFAC RoboRacer · 第 29 届国际赛亚军', 'IFAC RoboRacer · 2nd place'],
      clips: [['参赛车辆与奖杯', 'Cars and trophy', 'roboracer.webp']]
    },
    'sim-one': {
      title: ['Sim-One · 自动驾驶仿真', 'Sim-One · Autonomous driving'],
      clips: [
        ['全程', 'Full run', 'sim-one.mp4', 0],
        ['路口转向', 'Intersection', 'sim-one.mp4', 30],
        ['弯道绕障', 'Bend', 'sim-one.mp4', 71],
        ['多车道绕障', 'Multi-lane', 'sim-one.mp4', 155]
      ]
    },
    'sky-engine': {
      title: ['穹光引擎 · 旋转体积显示', 'Sky Engine · Volumetric display'],
      clips: [
        ['展示视频', 'Film', 'sky-engine.mp4'],
        ['传动结构', 'Drive', 'drive.webp'],
        ['扩展板', 'Circuit board', 'board.webp'],
        ['触控屏', 'Touchscreen', 'display.webp']
      ]
    }
  };
  const trackFiles = new Set(projects.topogap.clips.map(clip => clip[2]));
  const videoURL = file => 'assets/video/' + file + (trackFiles.has(file) ? '?v=2' : '');
  function translate() {
    document.documentElement.lang = tr('zh-CN', 'en');
    document.title = tr('张铭浥 Mingyi Zhang · 浙江大学', 'Mingyi Zhang · Zhejiang University');
    language.textContent = tr('EN', '中文');
    language.setAttribute('aria-label', tr('English', '中文'));
    for (const [key, prop] of [['zh', 'textContent'], ['alt', 'alt'], ['label', 'aria-label']]) {
      document.querySelectorAll('[data-' + key + ']').forEach(el => {
        const original = 'en' + key;
        el.dataset[original] ??= prop === 'textContent' ? el.textContent : el.getAttribute(prop);
        const value = tr(el.dataset[key], el.dataset[original]);
        if (prop === 'textContent') el.textContent = value;
        else el.setAttribute(prop, value);
      });
    }
    previews.forEach(p => p.sync());
  }
  language.addEventListener('click', () => {
    const url = new URL(location.href);
    en = !en;
    if (en) url.searchParams.delete('lang');
    else url.searchParams.set('lang', 'zh');
    history.replaceState(history.state, '', url);
    translate();
  });

  // Fetch motion footage only when the corresponding section is in view.
  function preview(video, toggle, file) {
    let wanted = !reduced.matches && !navigator.connection?.saveData;
    let visible = false;
    const sync = () => {
      const label = video.paused ? tr('播放', 'Play') : tr('暂停', 'Pause');
      toggle.setAttribute('aria-label', label + (video === hero ? tr('动画',' animation') : tr('实车实验',' footage')));
      toggle.querySelector('use').setAttribute('href', video.paused ? '#play' : '#pause');
    };
    function update() {
      if (visible && wanted && !document.hidden && !viewer.open) {
        if (!video.hasAttribute('src')) video.src = videoURL(file);
        video.play().catch(sync);
      } else video.pause();
    }
    function change(newFile) {
      file = newFile;
      video.src = videoURL(newFile);
      wanted = true;
      update();
    }
    video.addEventListener('play', sync);
    video.addEventListener('pause', sync);
    toggle.hidden = false;
    toggle.onclick = () => { wanted = video.paused; update(); };
    reduced.addEventListener('change', () => { wanted = !reduced.matches; update(); });
    document.addEventListener('visibilitychange', update);
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      update();
    }).observe(video);
    return {sync, update, change};
  }
  const previews = [preview(hero, motion, 'hero.mp4'), preview($('#lap'), $('#lap-switch'), 'middle.mp4')];
  function updatePreviews() { previews.forEach(p => p.update()); }
  let run = 0;
  const modes = document.querySelectorAll('.modes button');
  modes.forEach((button, i) => {
    button.onclick = () => {
      run = i;
      modes.forEach((btn,j) => btn.setAttribute('aria-pressed', String(j === i)));
      const file = projects.topogap.clips[i][2];
      document.querySelectorAll('[data-view=topogap]').forEach(a => a.href = videoURL(file));
      previews[1].change(file);
    };
  });
  translate();
  const header = $('header');
  const scrollNav = () => header.classList.toggle('scrolled', scrollY > 12);
  scrollNav();
  window.addEventListener('scroll',scrollNav, {passive:true});

  function clearMedia() {
    const active = screen.querySelector('video');
    if (active) {
      active.pause();
      active.removeAttribute('src');
      active.load();
    }
    screen.replaceChildren();
  }
  function select(project, index, autoplay = true) {
    const [zh, eng, file, time] = project.clips[index];
    Array.from(picker.children).forEach((item, n) => item.setAttribute('aria-pressed', String(n === index)));
    if (file.endsWith('.mp4')) {
      let video = screen.querySelector('video');
      if (!video || video.dataset.file !== file) {
        clearMedia();
        video = document.createElement('video');
        video.controls = true;
        video.playsInline = true;
        video.loop = project === projects.topogap;
        video.dataset.file = file;
        video.src = videoURL(file);
        if (file === 'sim-one.mp4') video.poster = 'assets/images/simulation.webp';
        if (file === 'sky-engine.mp4') video.poster = 'assets/images/sky.webp';
        if (file === 'middle.mp4') video.poster = 'assets/images/track.jpg';
        video.style.aspectRatio = file === 'sim-one.mp4' ? '640 / 452' : '16 / 9';
        screen.append(video);
      }
      video.setAttribute('aria-label', tr(...project.title) + ' · ' + tr(zh, eng));
      if (time != null) video.currentTime = time;
      if (autoplay) video.play().catch(() => {});
    } else {
      clearMedia();
      const photo = new Image();
      photo.alt = tr(zh, eng);
      photo.src = 'assets/images/' + file;
      if (file === 'drive.webp' || file === 'board.webp') photo.className = 'part';
      screen.append(photo);
    }
  }
  function show(key, autoplay) {
    const project = projects[key];
    $('#project-title').textContent = tr(...project.title);
    picker.replaceChildren();
    if (project.clips.length > 1) {
      project.clips.forEach(([zh, eng], i) => {
        const button = document.createElement('button');
        button.textContent = tr(zh, eng);
        button.onclick = () => select(project, i);
        picker.append(button);
      });
    }
    viewer.showModal();
    updatePreviews();
    select(project, key === "topogap" ? run : 0, autoplay);
  }
  document.querySelectorAll('[data-view]').forEach(link => {
    link.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      const key = link.dataset.view;
      history.pushState({ view: key }, '', '#' + key);
      show(key, true);
    });
  });
  function closeViewer() {
    if (history.state?.view) history.back();
    else {
      history.replaceState(null, '', location.pathname + location.search + '#projects');
      viewer.close();
    }
  }
  $('.bar button').onclick = closeViewer;
  viewer.addEventListener('cancel', e => { e.preventDefault(); closeViewer(); });
  viewer.addEventListener('click', e => { if (e.target === viewer) closeViewer(); });
  viewer.addEventListener('close', () => { clearMedia(); updatePreviews(); });
  function route() {
    if (en !== english()) { en = english(); translate(); }
    const key = location.hash.slice(1);
    if (Object.hasOwn(projects, key)) show(key, false);
    else if (viewer.open) viewer.close();
  }
  window.addEventListener('popstate', route);
  route();
})();
