(() => {
  const DPR = Math.min(2, window.devicePixelRatio || 1);
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');

  // HiDPI crispness
  function resizeForDPR(){
    const cssW = canvas.width;
    const cssH = canvas.height;
    canvas.width = Math.round(cssW * DPR);
    canvas.height = Math.round(cssH * DPR);
    canvas.style.width = cssW + 'px';
    canvas.style.height = cssH + 'px';
    ctx.setTransform(DPR,0,0,DPR,0,0);
  }
  resizeForDPR();

  const W = canvas.width / DPR;
  const H = canvas.height / DPR;

  // Theme colors (sync with CSS)
  const COLOR = {
    pipe: '#f97316',
    pipeDark: '#c2410c',
    ground: '#f59e0b',
    groundDark: '#b45309',
    bird: '#fff7ed',
    birdBeak: '#fb923c',
    text: '#ffffff'
  };

  // Game state
  let state = 'start'; // 'start' | 'play' | 'gameover'
  let score = 0;
  let best = Number(localStorage.getItem('fb_best')||0);

  // HUD
  const scoreEl = document.getElementById('score');
  const bestEl = document.getElementById('best');
  const hintEl = document.getElementById('hint');
  bestEl.textContent = best;

  // Bird
  const bird = {
    x: 100,
    y: H/2,
    r: 14,
    vy: 0,
    gravity: 0.42,
    flap: -7.8,
    maxFall: 12
  };

  // Pipes
  const pipes = [];
  const pipeConf = { gap: 150, w: 64, min: 60, speed: 2.6, spawnEvery: 95 };
  let frame = 0;

  function reset(){
    state = 'start';
    score = 0;
    scoreEl.textContent = '0';
    bird.x = 100; bird.y = H/2; bird.vy = 0;
    pipes.length = 0; frame = 0;
    hintEl.innerHTML = 'Press <b>Space</b> / <b>↑</b> or <b>Tap</b> to flap • <a class="link" href="#" id="restartLink2">Restart</a>';
  }

  function startPlay(){ state = 'play'; }

  function gameOver(){
    state = 'gameover';
    best = Math.max(best, score);
    localStorage.setItem('fb_best', best);
    bestEl.textContent = best;
    hintEl.innerHTML = `Game Over — Score: <b>${score}</b>. Press <b>Space</b> / <b>Tap</b> to retry.`;
  }

  function flap(){
    if (state === 'start') startPlay();
    if (state === 'gameover') { reset(); return; }
    bird.vy = bird.flap;
  }

  // Input
  window.addEventListener('keydown', e=>{
    if (e.code === 'Space' || e.code === 'ArrowUp') {
      e.preventDefault(); flap();
    }
    if (e.code === 'KeyR') { reset(); }
  }, {passive:false});
  canvas.addEventListener('mousedown', flap);
  canvas.addEventListener('touchstart', (e)=>{ e.preventDefault(); flap(); }, {passive:false});
  document.addEventListener('click', (e)=>{
    if (e.target && (e.target.id === 'restartLink' || e.target.id === 'restartLink2')) {
      e.preventDefault(); reset();
    }
  });

  function spawnPipe(){
    const hTop = Math.floor(Math.random() * (H - pipeConf.gap - pipeConf.min*2)) + pipeConf.min;
    const x = W + pipeConf.w;
    pipes.push({ x, top: hTop, bottom: hTop + pipeConf.gap, passed:false });
  }

  function update(){
    if (state === 'play'){
      frame++;
      if (frame % pipeConf.spawnEvery === 0) spawnPipe();

      // Bird physics
      bird.vy = Math.min(bird.vy + bird.gravity, bird.maxFall);
      bird.y += bird.vy;

      // Ceiling
      if (bird.y - bird.r <= 0) { bird.y = bird.r; bird.vy = 0; }

      // Move pipes
      for (let i=0;i<pipes.length;i++){
        pipes[i].x -= pipeConf.speed;
      }
      // Remove offscreen
      while (pipes.length && pipes[0].x + pipeConf.w < 0) pipes.shift();

      // Collision + scoring
      for (const p of pipes){
        // Scoring
        if (!p.passed && p.x + pipeConf.w < bird.x - bird.r){
          p.passed = true; score++; scoreEl.textContent = score;
        }
        // Collision
        const inX = (bird.x + bird.r) > p.x && (bird.x - bird.r) < (p.x + pipeConf.w);
        const hitTop = (bird.y - bird.r) < p.top;
        const hitBot = (bird.y + bird.r) > p.bottom;
        if (inX && (hitTop || hitBot)) { gameOver(); }
      }
      // Ground line as fail
      const groundY = H - 50;
      if (bird.y + bird.r > groundY){ gameOver(); }
    }
  }

  function drawBackground(){
    // Ground strip
    ctx.fillStyle = COLOR.ground;
    ctx.fillRect(0, H-50, W, 50);
    // Ground accent
    ctx.fillStyle = COLOR.groundDark;
    for (let x=0; x<W; x+=20){
      ctx.fillRect(x, H-50 + (x%40===0?10:0), 16, 6);
    }

    // Subtle clouds
    ctx.save();
    ctx.globalAlpha = 0.12;
    for (let i=0;i<6;i++){
      const cx = (i*120 + (frame*0.6)%120) % (W+200) - 100;
      const cy = 80 + (i%3)*40;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 40, 18, 0, 0, Math.PI*2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
    }
    ctx.restore();
  }

  function drawPipes(){
    for (const p of pipes){
      ctx.fillStyle = COLOR.pipe;
      // Top pipe
      ctx.fillRect(p.x, 0, pipeConf.w, p.top);
      // Cap
      ctx.fillStyle = COLOR.pipeDark;
      ctx.fillRect(p.x-4, p.top-16, pipeConf.w+8, 16);

      // Bottom pipe
      ctx.fillStyle = COLOR.pipe;
      ctx.fillRect(p.x, p.bottom, pipeConf.w, H - p.bottom - 50);
      // Cap
      ctx.fillStyle = COLOR.pipeDark;
      ctx.fillRect(p.x-4, p.bottom, pipeConf.w+8, 16);
    }
  }

  function drawBird(){
    ctx.save();
    ctx.translate(bird.x, bird.y);
    const rot = Math.max(-0.35, Math.min(0.5, bird.vy/12));
    ctx.rotate(rot);
    // body
    ctx.fillStyle = COLOR.bird;
    ctx.beginPath(); ctx.arc(0,0,bird.r,0,Math.PI*2); ctx.fill();
    // eye
    ctx.fillStyle = '#111827';
    ctx.beginPath(); ctx.arc(4,-4,2,0,Math.PI*2); ctx.fill();
    // beak
    ctx.fillStyle = COLOR.birdBeak;
    ctx.beginPath(); ctx.moveTo(bird.r-2,0); ctx.lineTo(bird.r+8,-3); ctx.lineTo(bird.r+8,3); ctx.closePath(); ctx.fill();
    // wing
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath(); ctx.ellipse(-6,2,6,4,0,0,Math.PI*2); ctx.fill();
    ctx.restore();
  }

  function drawStartScreen(){
    ctx.fillStyle = 'rgba(0,0,0,.3)';
    ctx.fillRect(0,0,W,H);
    ctx.fillStyle = COLOR.text;
    ctx.font = 'bold 28px system-ui, Segoe UI, Roboto, Arial';
    ctx.textAlign = 'center';
    ctx.fillText('Flappy Bird — Blue & Orange', W/2, H/2 - 40);
    ctx.font = '18px system-ui, Segoe UI, Roboto, Arial';
    ctx.fillText('Press Space / Tap to Start', W/2, H/2);
  }

  function drawGameOver(){
    ctx.fillStyle = 'rgba(0,0,0,.35)';
    ctx.fillRect(0,0,W,H);
    ctx.fillStyle = COLOR.text;
    ctx.textAlign = 'center';
    ctx.font = 'bold 34px system-ui, Segoe UI, Roboto, Arial';
    ctx.fillText('Game Over', W/2, H/2 - 20);
    ctx.font = '20px system-ui, Segoe UI, Roboto, Arial';
    ctx.fillText(`Score: ${score}  •  Best: ${best}`, W/2, H/2 + 12);
    ctx.fillText('Press Space / Tap to Retry', W/2, H/2 + 42);
  }

  function render(){
    ctx.clearRect(0,0,W,H);
    // Game layers
    drawPipes();
    drawBird();
    // Overlays
    if (state === 'start') drawStartScreen();
    if (state === 'gameover') drawGameOver();
    // Foreground
    drawBackground();
  }

  function loop(){
    update();
    render();
    requestAnimationFrame(loop);
  }

  reset();
  loop();
})();
