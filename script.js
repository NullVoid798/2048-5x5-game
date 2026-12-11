(() => {
  const N = 5;
  const $ = id => document.getElementById(id);
  const tilesEl = $('tiles'), cellsEl = $('cells'), scoreEl = $('score'), bestEl = $('best'),
        toast = $('toast'), over = $('over'), boardEl = $('board');
  for (let i = 0; i < N * N; i++) cellsEl.appendChild(document.createElement('div'));

  const COLORS = {
    2:'#f7efe6', 4:'#ffe69a', 8:'#ffb06b', 16:'#ff9f9f', 32:'#ff9ccf', 64:'#d3a3ff',
    128:'#a3b3ff', 256:'#7cc8ff', 512:'#6fe3e0', 1024:'#8ef0a0', 2048:'#d9ff5c',
    4096:'linear-gradient(135deg,#ffe680,#ff9ec4)',
    8192:'linear-gradient(135deg,#9ff0ff,#d0a3ff)'
  };
  const colorFor = v => COLORS[v] || 'linear-gradient(135deg,#ffffff,#ffe680)';

  // 1,000 / 2,000 / 5,000 / 10,000 / 20,000 / 50,000 / 100,000 ...
  const MILES = [];
  for (let k = 3; k <= 8; k++) for (const m of [1, 2, 5]) MILES.push(m * 10 ** k);

  let tiles, score, best = 0, mi, gameOver, toastTimer;
  try { best = +localStorage.getItem('crimson2048-best') || 0; } catch (e) {}
  const fmt = n => n.toLocaleString('en-US');

  function draw(t) {
    t.face.textContent = t.v;
    t.face.dataset.d = String(t.v).length;
    t.face.style.background = colorFor(t.v);
    t.el.style.setProperty('--r', t.r);
    t.el.style.setProperty('--c', t.c);
  }

  function spawn() {
    const occ = new Set(tiles.map(t => t.r * N + t.c)), free = [];
    for (let i = 0; i < N * N; i++) if (!occ.has(i)) free.push(i);
    if (!free.length) return;
    const p = free[Math.random() * free.length | 0];
    const el = document.createElement('div');
    el.className = 'tile';
    el.innerHTML = '<div class="face new"></div>';
    const t = { v: Math.random() < 0.9 ? 2 : 4, r: p / N | 0, c: p % N, el, face: el.firstChild };
    tilesEl.appendChild(el);
    draw(t);
    tiles.push(t);
  }

  function updateScore() {
    scoreEl.textContent = fmt(score);
    if (score > best) {
      best = score;
      try { localStorage.setItem('crimson2048-best', best); } catch (e) {}
    }
    bestEl.textContent = fmt(best);
  }

  function showToast(m) {
    toast.innerHTML = '<strong>You are playing well! 🎉</strong><span>' + fmt(m) + ' points reached</span>';
    toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('show'), 3000);
  }

  function checkMilestone() {
    let hit = null;
    while (mi < MILES.length && score >= MILES[mi]) { hit = MILES[mi]; mi++; }
    if (hit) showToast(hit);
  }

  function canMove() {
    if (tiles.length < N * N) return true;
    const g = Array.from({ length: N }, () => []);
    tiles.forEach(t => g[t.r][t.c] = t.v);
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
      if (c + 1 < N && g[r][c] === g[r][c + 1]) return true;
      if (r + 1 < N && g[r][c] === g[r + 1][c]) return true;
    }
    return false;
  }

  // dir: 0 left, 1 up, 2 right, 3 down
  function move(dir) {
    if (gameOver) return;
    const horiz = dir % 2 === 0, rev = dir >= 2;
    let moved = false, gain = 0;
    tiles.forEach(t => t.merged = false);
    for (let i = 0; i < N; i++) {
      const line = tiles.filter(t => (horiz ? t.r : t.c) === i)
        .sort((a, b) => { const d = horiz ? a.c - b.c : a.r - b.r; return rev ? -d : d; });
      let pos = 0, prev = null;
      for (const t of line) {
        const or = t.r, oc = t.c;
        if (prev && !prev.merged && prev.v === t.v) {
          t.r = prev.r; t.c = prev.c; t.dead = true;
          prev.v *= 2; prev.merged = true; gain += prev.v;
        } else {
          const k = rev ? N - 1 - pos : pos; pos++;
          if (horiz) { t.r = i; t.c = k; } else { t.c = i; t.r = k; }
          prev = t;
        }
        if (t.r !== or || t.c !== oc) moved = true;
      }
    }
    if (!moved) return;
    tiles.forEach(t => {
      draw(t);
      if (t.dead) t.el.style.zIndex = 0;
      else if (t.merged) {
        t.face.classList.remove('pop'); void t.face.offsetWidth; t.face.classList.add('pop');
      }
    });
    const dead = tiles.filter(t => t.dead);
    tiles = tiles.filter(t => !t.dead);
    setTimeout(() => dead.forEach(t => t.el.remove()), 130);
    score += gain;
    spawn();
    updateScore();
    checkMilestone();
    if (!canMove()) {
      gameOver = true;
      $('final').textContent = 'Final score: ' + fmt(score);
      setTimeout(() => over.hidden = false, 350);
    }
  }

  function newGame() {
    tilesEl.innerHTML = '';
    tiles = []; score = 0; mi = 0; gameOver = false;
    over.hidden = true;
    clearTimeout(toastTimer); toast.classList.remove('show');
    spawn(); spawn(); updateScore();
  }

  const KEYS = { ArrowLeft:0, a:0, A:0, ArrowUp:1, w:1, W:1, ArrowRight:2, d:2, D:2, ArrowDown:3, s:3, S:3 };
  document.addEventListener('keydown', e => {
    if (e.metaKey || e.ctrlKey || e.altKey || !(e.key in KEYS)) return;
    e.preventDefault();
    move(KEYS[e.key]);
  });

  let sx, sy;
  boardEl.addEventListener('touchstart', e => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
  boardEl.addEventListener('touchend', e => {
    if (sx == null) return;
    const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
    sx = null;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
    move(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 2 : 0) : (dy > 0 ? 3 : 1));
  }, { passive: true });

  $('restart').addEventListener('click', newGame);
  $('again').addEventListener('click', newGame);
  newGame();
})();
