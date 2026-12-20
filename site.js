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
        ['扩展板', 'PCB', 'board.webp'],
        ['焊接', 'Soldering', 'soldering.webp'],
        ['触控屏', 'Display', 'display.webp']
      ]
    }
  };
  // Each tier is an ordinary fast-start MP4. The original stays available
  // through the link, even without JS. Sim-One already fits the smaller budget.
  const connection = navigator.connection;
  const narrow = matchMedia('(max-width: 740px)');
  let slowPlayback = false;
  const lowBandwidth = () => slowPlayback || connection?.saveData ||
    ['slow-2g', '2g', '3g'].includes(connection?.effectiveType) || connection?.downlink < 2.6;
  function videoURL(file) {
    const compact = narrow.matches || lowBandwidth();
    const tier = compact && file !== 'sim-one.mp4' ? 'compact' : 'web';
    return 'assets/video/' + tier + '/' + file;
  }

  // A failed media request can still use the other encode. Preserve the
  // playhead and the user's pause choice, including on chapter changes.
  function setSource(video, file) {
    video.dataset.file = file;
    const url = videoURL(file);
    const fallback = file === 'sim-one.mp4' ? 'assets/video/' + file :
      url.replace(/\/(web|compact)\//, (_, tier) => tier === 'web' ? '/compact/' : '/web/');
    video.onerror = () => {
      if (!video.error || !video.hasAttribute('src')) return;
      video.onerror = null;
      const position = video.currentTime;
      const playing = !video.paused;
      video.src = fallback;
      if (position) video.currentTime = position;
      if (playing) video.play().catch(() => {});
    };
    video.src = url;
  }
  document.addEventListener('waiting', event => {
    const video = event.target;
    if (video instanceof HTMLVideoElement && video.currentTime > 0 && !video.seeking) {
      slowPlayback = true;
    }
  }, true);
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
    document.dispatchEvent(new Event("topogap:language"));
  }
  language.addEventListener('click', () => {
    const url = new URL(location.href);
    en = !en;
    if (en) url.searchParams.delete('lang');
    else url.searchParams.set('lang', 'zh');
    history.replaceState(history.state, '', url);
    translate();
  });

  const previews = [
    {video: hero, toggle: motion, file: 'hero.mp4'},
    {video: $('#lap'), toggle: $('#lap-switch'), file: 'middle.mp4'}
  ];
  const autoPlay = () => !reduced.matches && !connection?.saveData;
  const inForeground = () => !document.hidden && !viewer.open;

  function bufferedEnd(video) {
    return video.buffered.length ? video.buffered.end(0) : 0;
  }

  // Avoid two cold downloads in the first viewport. Give the hero a head
  // start, unless the visitor scrolls to the track or selects a maneuver.
  function updatePreviews() {
    const [intro, track] = previews;
    const heroActive = inForeground() && intro.wanted && intro.visible;
    const end = bufferedEnd(hero);
    const heroReady = end >= hero.duration - 0.05 ||
      (!lowBandwidth() && end - hero.currentTime >= 3.5);
    for (const p of previews) {
      const {video} = p;
      const deferTrack = p === track && heroActive && !heroReady && !p.requested &&
        !video.hasAttribute('src') && !hero.error;
      if (!p.visible || !p.wanted || !inForeground() || deferTrack) {
        if (!video.paused) video.pause();
        continue;
      }
      if (video.dataset.file !== p.file) setSource(video, p.file);
      if (video.paused && !video.error) video.play().catch(p.sync);
    }
  }

  const visibility = new IntersectionObserver(entries => {
    for (const entry of entries) {
      const p = previews.find(item => item.video === entry.target);
      p.visible = entry.isIntersecting && entry.intersectionRatio >= 0.2;
    }
    updatePreviews();
  }, {threshold: 0.2});

  for (const p of previews) {
    const {video, toggle} = p;
    p.wanted = autoPlay();
    p.sync = () => {
      const label = video.paused ? tr('播放', 'Play') : tr('暂停', 'Pause');
      toggle.setAttribute('aria-label', label + (video === hero ? tr('动画',' animation') : tr('实车实验',' footage')));
      toggle.querySelector('use').setAttribute('href', video.paused ? '#play' : '#pause');
    };
    video.addEventListener('play', p.sync);
    video.addEventListener('pause', p.sync);
    toggle.hidden = false;
    toggle.onclick = () => {
      p.requested = true;
      p.wanted = video.paused;
      updatePreviews();
    };
    visibility.observe(video);
  }
  hero.addEventListener('progress', updatePreviews);
  hero.addEventListener('error', updatePreviews);
  reduced.addEventListener('change', () => {
    previews.forEach(p => { p.wanted = autoPlay(); });
    updatePreviews();
  });
  document.addEventListener('visibilitychange', updatePreviews);
  let run = 0;
  const modes = document.querySelectorAll('.modes button');
  modes.forEach((button, i) => {
    button.onclick = () => {
      run = i;
      modes.forEach((btn,j) => btn.setAttribute('aria-pressed', String(j === i)));
      const file = projects.topogap.clips[i][2];
      document.querySelectorAll('[data-view=topogap]').forEach(a => a.href = 'assets/video/' + file);
      Object.assign(previews[1], {file, requested: true, wanted: true});
      updatePreviews();
    };
  });
  translate();
  const header = $('header');
  const scrollNav = () => header.classList.toggle('scrolled', scrollY > 12);
  scrollNav();
  window.addEventListener('scroll',scrollNav, {passive:true});

  let selection = 0;
  function clearMedia() {
    ++selection;
    const active = screen.querySelector('video');
    if (active) {
      active.pause();
      active.removeAttribute('src');
      active.load();
    }
    screen.replaceChildren();
  }
  async function select(project, index, autoplay = true) {
    const current = ++selection;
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
        setSource(video, file);
        if (file === 'sim-one.mp4') video.poster = 'assets/images/simulation.webp';
        if (file === 'sky-engine.mp4') video.poster = 'assets/images/sky.webp';
        if (file === 'middle.mp4') video.poster = 'assets/images/track.webp';
        screen.append(video);
      }
      screen.querySelector('img')?.remove();
      video.hidden = false;
      video.setAttribute('aria-label', tr(...project.title) + ' · ' + tr(zh, eng));
      if (time != null) video.currentTime = time;
      if (autoplay) video.play().catch(() => {});
    } else {
      const video = screen.querySelector('video');
      video?.pause();
      const photo = new Image();
      photo.alt = file === 'soldering.webp'
        ? tr('焊接旋转显示器内部电路板的特写', 'Soldering the circuit board inside the rotating display')
        : tr(zh, eng);
      photo.src = 'assets/images/' + file;
      if (file === 'drive.webp' || file === 'board.webp') photo.className = 'part';
      // Keep the previous frame visible until the replacement is ready.
      try { await photo.decode(); } catch { /* Leave the native alt text available. */ }
      if (current !== selection || !viewer.open) return;
      if (video) video.hidden = true;
      screen.querySelector('img')?.remove();
      screen.append(photo);
    }
  }
  function show(key, autoplay) {
    const project = projects[key];
    viewer.dataset.project = key;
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
