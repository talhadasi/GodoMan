// GodoMan Tower Defense - v4 (clean build)
(() => {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const W = canvas.width;
  const H = canvas.height;

  // ---------- UI refs ----------
  const menuScreen = document.getElementById('menuScreen');
  const settingsScreen = document.getElementById('settingsScreen');
  const levelScreen = document.getElementById('levelScreen');
  const gameScreen = document.getElementById('gameScreen');
  const levelsList = document.getElementById('levelsList');
  const levelNameText = document.getElementById('levelNameText');

  const moneyText = document.getElementById('moneyText');
  const livesText = document.getElementById('livesText');
  const waveText = document.getElementById('waveText');
  const cardsEl = document.getElementById('cards');
  const toggleCardsBtn = document.getElementById('toggleCardsBtn');
  const closeCardsBtn = document.getElementById('closeCardsBtn');
  const cardPanel = document.getElementById('cardPanel');
  const startWaveBtn = document.getElementById('startWaveBtn');
  const restartBtn = document.getElementById('restartBtn');
  const overlay = document.getElementById('overlay');
  const overlayTitle = document.getElementById('overlayTitle');
  const overlayText = document.getElementById('overlayText');
  const overlayBtn = document.getElementById('overlayBtn');
  const overlaySecondaryBtn = document.getElementById('overlaySecondaryBtn');
  const pauseMenu = document.getElementById('pauseMenu');
  const pauseBtn = document.getElementById('pauseBtn');
  const resumeBtn = document.getElementById('resumeBtn');
  const speed1Btn = document.getElementById('speed1Btn');
  const speed2Btn = document.getElementById('speed2Btn');
  const speed3Btn = document.getElementById('speed3Btn');
  const wavePreviewBody = document.getElementById('wavePreviewBody');
  const towerInfo = document.getElementById('towerInfo');
  const tiName = document.getElementById('tiName');
  const tiStats = document.getElementById('tiStats');
  const sellTowerBtn = document.getElementById('sellTowerBtn');
  const closeTowerInfoBtn = document.getElementById('closeTowerInfoBtn');
  const musicToggle = document.getElementById('musicToggle');
  const sfxToggle = document.getElementById('sfxToggle');
  const volumeRange = document.getElementById('volumeRange');
  const upgDamageBtn = document.getElementById('upgDamageBtn');
  const upgRangeBtn = document.getElementById('upgRangeBtn');
  const upgSpeedBtn = document.getElementById('upgSpeedBtn');

  function showScreen(name) {
    menuScreen.classList.toggle('hidden', name !== 'menu');
    settingsScreen.classList.toggle('hidden', name !== 'settings');
    levelScreen.classList.toggle('hidden', name !== 'levels');
    gameScreen.classList.toggle('hidden', name !== 'game');
  }

  // ---------- Save / progress ----------
  const SAVE_KEY = 'godo_td_progress_v1';
  let progress = { unlockedLevel: 1 };
  function loadProgress() {
    try { const raw = localStorage.getItem(SAVE_KEY); if (raw) { const p = JSON.parse(raw); if (p && typeof p.unlockedLevel === 'number') progress.unlockedLevel = Math.max(1, Math.min(LEVELS.length, p.unlockedLevel|0)); } } catch (_) {}
  }
  function saveProgress() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(progress)); } catch (_) {} }
  function unlockLevel(n) { const v = Math.max(1, Math.min(LEVELS.length, n|0)); if (v > progress.unlockedLevel) { progress.unlockedLevel = v; saveProgress(); } }

  // ---------- Audio ----------
  let audioCtx = null, masterGain=null, musicGain=null, sfxGain=null;
  let musicTimer = null, musicMode = 'menu';
  let musicOn = true, sfxOn = true, volume = 0.7;

  function ensureAudio() {
    if (audioCtx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    audioCtx = new AC();
    masterGain = audioCtx.createGain(); masterGain.gain.value = volume; masterGain.connect(audioCtx.destination);
    musicGain = audioCtx.createGain(); musicGain.gain.value = 0.16; musicGain.connect(masterGain);
    sfxGain = audioCtx.createGain(); sfxGain.gain.value = 0.55; sfxGain.connect(masterGain);
  }
  function resumeAudio() { ensureAudio(); if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume().catch(()=>{}); }
  function setVolume(v){ volume = clamp(v,0,1); if (masterGain) masterGain.gain.value = volume; }
  function playTone({freq=440,dur=0.08,type='sine',vol=0.2,slide=0,attack=0.005,release=0.06,pan=0,bus='sfx'}){
    if (!audioCtx) return;
    if (bus==='sfx' && !sfxOn) return;
    if (bus==='music' && !musicOn) return;
    const t0 = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    let out = gain;
    if (audioCtx.createStereoPanner) { const p = audioCtx.createStereoPanner(); p.pan.value = clamp(pan,-1,1); gain.connect(p); out=p; }
    osc.type = type; osc.frequency.setValueAtTime(Math.max(40,freq), t0);
    if (slide !== 0) osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq+slide), t0+dur);
    gain.gain.setValueAtTime(0.0001,t0); gain.gain.exponentialRampToValueAtTime(vol, t0+attack); gain.gain.exponentialRampToValueAtTime(0.0001, t0+dur);
    osc.connect(gain); out.connect(bus==='music'?musicGain:sfxGain); osc.start(t0); osc.stop(t0+dur+0.03);
  }
  function playNoise({dur=0.12,vol=0.12,hp=800,lp=5000}){
    if (!audioCtx || !sfxOn) return;
    const t0 = audioCtx.currentTime; const bufferSize = Math.floor(audioCtx.sampleRate * dur);
    const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate); const data = buffer.getChannelData(0);
    for (let i=0;i<bufferSize;i++) data[i]=Math.random()*2-1;
    const src = audioCtx.createBufferSource(); src.buffer = buffer;
    const gain = audioCtx.createGain(); gain.gain.setValueAtTime(vol,t0); gain.gain.exponentialRampToValueAtTime(0.0001,t0+dur);
    let node=src; if (audioCtx.createBiquadFilter){ const hpf=audioCtx.createBiquadFilter(); hpf.type='highpass'; hpf.frequency.value=hp; const lpf=audioCtx.createBiquadFilter(); lpf.type='lowpass'; lpf.frequency.value=lp; node.connect(hpf); hpf.connect(lpf); lpf.connect(gain);} else { node.connect(gain); }
    gain.connect(sfxGain); src.start(t0); src.stop(t0+dur+0.02);
  }
  function sfxClick(){ resumeAudio(); playTone({freq:520,dur:0.05,type:'sine',vol:0.05,slide:120}); }
  function sfxShoot(kind){ resumeAudio(); if(kind==='arrow'){playTone({freq:520,dur:0.06,type:'triangle',vol:0.07,slide:-120}); playNoise({dur:0.03,vol:0.03,hp:1200,lp:6000});}
    else if(kind==='cannonball'){playNoise({dur:0.18,vol:0.18,hp:60,lp:1600}); playTone({freq:120,dur:0.16,type:'sine',vol:0.14,slide:-60});}
    else if(kind==='ice'){playTone({freq:980,dur:0.09,type:'sine',vol:0.07,slide:260});}
    else if(kind==='bolt'){playTone({freq:900,dur:0.08,type:'square',vol:0.04,slide:-300}); playNoise({dur:0.04,vol:0.04,hp:1500,lp:7000});}
    else if(kind==='mortar'){playNoise({dur:0.22,vol:0.2,hp:50,lp:1200}); playTone({freq:90,dur:0.2,type:'sine',vol:0.16,slide:-40});}
    else {playTone({freq:440,dur:0.06,type:'triangle',vol:0.06,slide:-80});} }
  function sfxHit(){ resumeAudio(); playTone({freq:180,dur:0.05,type:'triangle',vol:0.05,slide:-60}); }
  function sfxExplosion(){ resumeAudio(); playNoise({dur:0.28,vol:0.2,hp:40,lp:2200}); playTone({freq:90,dur:0.22,type:'sine',vol:0.14,slide:-50}); }
  function sfxDeath(){ resumeAudio(); playTone({freq:220,dur:0.09,type:'square',vol:0.035,slide:-140}); }
  function sfxZap(){ resumeAudio(); playTone({freq:220+Math.random()*300,dur:0.05,type:'sawtooth',vol:0.02,slide:120}); }
  function sfxPlace(){ resumeAudio(); playTone({freq:320,dur:0.07,type:'sine',vol:0.07,slide:180}); }
  function sfxSell(){ resumeAudio(); playTone({freq:500,dur:0.07,type:'sine',vol:0.06,slide:-120}); }
  function sfxUpgrade(){ resumeAudio(); playTone({freq:420,dur:0.08,type:'sine',vol:0.08,slide:260}); setTimeout(()=>playTone({freq:660,dur:0.1,type:'sine',vol:0.07,slide:120}),70); }
  function sfxPerfect(){ resumeAudio(); [660,880,990].forEach((f,i)=>setTimeout(()=>playTone({freq:f,dur:0.1,type:'sine',vol:0.07}), i*80)); }
  function sfxWin(){ resumeAudio(); [440,554,659,880].forEach((f,i)=>setTimeout(()=>playTone({freq:f,dur:0.12,type:'sine',vol:0.08}), i*90)); }
  function sfxLose(){ resumeAudio(); [220,165,110].forEach((f,i)=>setTimeout(()=>playTone({freq:f,dur:0.18,type:'triangle',vol:0.08,slide:-20}), i*120)); }

  function startMusic(mode='menu') {
    musicMode = mode;
    if (musicTimer) { clearInterval(musicTimer); musicTimer=null; }
    ensureAudio();
    const seqs = {
      menu:   { notes:[196,247,294,262,247,196,220,247], tempo:620, type:'sine', vol:0.03 },
      battle: { notes:[196,220,247,262,294,262,247,220], tempo:480, type:'triangle', vol:0.028 },
      boss:   { notes:[110,110,138,130,110,110,146,130], tempo:260, type:'sawtooth', vol:0.018 }
    };
    const seq = seqs[mode] || seqs.menu; let i=0;
    musicTimer = setInterval(() => {
      if (!musicOn || !audioCtx || paused) return;
      if (audioCtx.state === 'suspended') return;
      const f = seq.notes[i % seq.notes.length];
      playTone({freq:f, dur: mode==='boss'?0.18:0.34, type:seq.type, vol:seq.vol, slide:(i%2?2:-2), bus:'music'});
      if (i % 4 === 0) playTone({freq:f/2, dur:0.45, type:'triangle', vol:seq.vol*0.7, bus:'music'});
      if (mode==='boss' && i%2===0) playTone({freq:f*2, dur:0.06, type:'square', vol:0.008, bus:'music'});
      i++;
    }, seq.tempo);
  }
  function stopMusic(){ if (musicTimer){ clearInterval(musicTimer); musicTimer=null; } }
  function bossActive(){ return enemies.some(e=>e.boss && e.alive); }
  function ensureMusicMode() { const want = bossActive() ? 'boss' : 'battle'; if (musicMode !== want) startMusic(want); }

  // ---------- Data ----------
  const ENEMY_TYPES = {
    normal:  { name:'Normal',  color:'#d64545', glow:'#ffb0a8', radius:13, speed:1.0,  hp:1.0, reward:2, armor:0 },
    fast:    { name:'Hızlı',   color:'#ff7a3a', glow:'#ffd0a8', radius:11, speed:1.75, hp:0.58, reward:2, armor:0 },
    tank:    { name:'Tank',    color:'#8d3a2f', glow:'#d8a096', radius:17, speed:0.56, hp:2.05, reward:2, armor:0 },
    armored: { name:'Zırhlı',  color:'#8a7a7a', glow:'#d6cfca', radius:14, speed:0.85, hp:1.45, reward:2, armor:1 },
    splitter:{ name:'Bölünen', color:'#b24ad6', glow:'#e9b3ff', radius:15, speed:0.9,  hp:1.1, reward:2, armor:0, split:true },
    boss:    { name:'Boss',    color:'#6f1414', glow:'#ff8a7a', radius:24, speed:0.52, hp:7.2, reward:2, armor:0, boss:true }
  };
  const DMG_ICONS = { arrow:'🏹', explosive:'💣', frost:'❄️', electric:'⚡', fire:'🔥' };
  const DMG_NAMES = { arrow:'Ok', explosive:'Patlayıcı', frost:'Buz', electric:'Elektrik', fire:'Alev' };
    const TOWER_TYPES = [
    { id:'archer', name:'Okçu Kulesi',  cost:45,  range:150, damage:24, fireRate:1.35, color:'#7cc96f', icon:'🏹', desc:'Hızlı ok atar. Tek hedef.', unlockLevel:1, projectileSpeed:560, projectileKind:'arrow',      slow:0,    slowDuration:0,   splash:0,  damageType:'arrow',     upCost:28 },
    { id:'cannon', name:'Topçu Kulesi',  cost:85,  range:130, damage:42, fireRate:0.72, color:'#7fa6d8', icon:'💣', desc:'Gülle atar, alan hasarı verir.', unlockLevel:1, projectileSpeed:300, projectileKind:'cannonball', slow:0,    slowDuration:0,   splash:54, damageType:'explosive', upCost:45 },
    { id:'ice',    name:'Buz Kulesi',    cost:100, range:125, damage:10, fireRate:1.05, color:'#7ad7ff', icon:'❄️', desc:'Düşmanları yavaşlatır.', unlockLevel:2, projectileSpeed:360, projectileKind:'ice',        slow:0.38, slowDuration:1.6, splash:0,  damageType:'frost',     upCost:50 },
    { id:'sniper', name:'Keskin Nişancı',cost:145, range:260, damage:155, fireRate:0.55, color:'#d6a3ff', icon:'🎯', desc:'Uzun menzil, çok yüksek tekil hasar.', unlockLevel:3, projectileSpeed:900, projectileKind:'bolt',       slow:0,    slowDuration:0,   splash:0,  damageType:'arrow',     upCost:70 },
    { id:'mortar', name:'Havan Topu',    cost:175, range:200, damage:78, fireRate:0.40, color:'#d89a5a', icon:'🧨', desc:'Uzaktan top atar, geniş alan hasarı.', unlockLevel:4, projectileSpeed:220, projectileKind:'mortar',     slow:0,    slowDuration:0,   splash:82, damageType:'explosive', upCost:80 },
    { id:'tesla',  name:'Tesla Kulesi',  cost:195, range:165, damage:12, fireRate:0,    color:'#ffe07a', icon:'⚡', desc:'Yakındaki düşmanlara elektrik verir (sürekli).', unlockLevel:4, projectileSpeed:0,   projectileKind:'electric',   slow:0,    slowDuration:0,   splash:0,  damageType:'electric',  beam:true, maxLinks:5, dpsPerLink:26, upCost:85 },
    { id:'flame',  name:'Alev Kulesi',   cost:130, range:105, damage:8,  fireRate:8.0,  color:'#ff8a4a', icon:'🔥', desc:'Kısa menzil, sürekli alan yakma.', unlockLevel:3, projectileSpeed:0,   projectileKind:'flame',      slow:0,    slowDuration:0,   splash:46, damageType:'fire',      beam:false, flame:true, dps:26, upCost:60 }
  ];
  function makePath(points){ return points.map(p=>({x:p[0],y:p[1]})); }

  const LEVELS = [
    { id:'l1', name:'Bölüm 1 - Çayır Geçidi', biome:'grass', money:170, lives:20,
      paths:[ makePath([[-20,320],[200,320],[200,150],[460,150],[460,430],[760,430],[760,260],[980,260]]) ],
      waves:[
        { groups:[ {type:'normal',count:7,hp:45,interval:0.95,path:0} ] },
        { groups:[ {type:'normal',count:9,hp:58,interval:0.8,path:0}, {type:'fast',count:4,hp:38,interval:0.6,path:0,delay:1.0} ] },
        { groups:[ {type:'normal',count:10,hp:72,interval:0.72,path:0}, {type:'tank',count:2,hp:170,interval:1.5,path:0,delay:1.2} ] }
      ] },
    { id:'l2', name:'Bölüm 2 - Taşlı Çatallanma', biome:'stone', money:230, lives:18,
      paths:[ makePath([[-20,150],[320,150],[320,300],[660,300],[660,470],[980,470]]), makePath([[-20,470],[300,470],[300,320],[640,320],[640,140],[980,140]]) ],
      waves:[
        { groups:[ {type:'normal',count:8,hp:65,interval:0.8,path:0}, {type:'normal',count:8,hp:65,interval:0.8,path:1} ] },
        { groups:[ {type:'fast',count:8,hp:48,interval:0.48,path:0}, {type:'armored',count:5,hp:140,interval:1.05,path:1,delay:0.8} ] },
        { groups:[ {type:'normal',count:9,hp:85,interval:0.7,path:'alt'}, {type:'splitter',count:4,hp:130,interval:1.2,path:0,delay:1.0} ] },
        { groups:[ {type:'tank',count:4,hp:260,interval:1.45,path:1}, {type:'fast',count:10,hp:60,interval:0.5,path:0,delay:0.6}, {type:'boss',count:1,hp:850,interval:1,path:0,delay:2.5} ] }
      ] },
    { id:'l3', name:'Bölüm 3 - Kuru Kanyon', biome:'stone', money:290, lives:16,
      paths:[ makePath([[-20,500],[220,500],[220,130],[500,130],[500,470],[760,470],[760,140],[980,140]]) ],
      waves:[
        { groups:[ {type:'normal',count:12,hp:85,interval:0.68,path:0}, {type:'fast',count:6,hp:58,interval:0.5,path:0,delay:1.2} ] },
        { groups:[ {type:'armored',count:7,hp:170,interval:0.9,path:0}, {type:'normal',count:10,hp:100,interval:0.65,path:0,delay:0.8} ] },
        { groups:[ {type:'splitter',count:5,hp:150,interval:1.0,path:0}, {type:'tank',count:3,hp:360,interval:1.6,path:0,delay:1.2} ] },
        { groups:[ {type:'fast',count:14,hp:75,interval:0.42,path:0}, {type:'armored',count:7,hp:210,interval:0.9,path:0,delay:1.0}, {type:'boss',count:1,hp:1500,interval:1,path:0,delay:3.0} ] }
      ] },
    { id:'l4', name:'Bölüm 4 - İkiz Vadi', biome:'grass', money:360, lives:15,
      paths:[
        makePath([[480,-20],[480,170],[180,170],[180,430],[780,430],[780,620]]),
        makePath([[-20,340],[220,340],[220,230],[620,230],[620,360],[980,360]])
      ],
      waves:[
        { groups:[ {type:'normal',count:10,hp:105,interval:0.7,path:0}, {type:'normal',count:10,hp:105,interval:0.7,path:1} ] },
        { groups:[ {type:'fast',count:12,hp:78,interval:0.42,path:1}, {type:'armored',count:8,hp:210,interval:0.9,path:0,delay:0.8} ] },
        { groups:[ {type:'splitter',count:6,hp:180,interval:1.0,path:'alt'}, {type:'tank',count:4,hp:430,interval:1.4,path:0,delay:1.0} ] },
        { groups:[ {type:'armored',count:9,hp:260,interval:0.82,path:1}, {type:'fast',count:16,hp:95,interval:0.38,path:0,delay:0.5} ] },
        { groups:[ {type:'tank',count:5,hp:520,interval:1.25,path:'alt'}, {type:'boss',count:1,hp:2400,interval:1,path:0,delay:2.0}, {type:'boss',count:1,hp:1700,interval:1,path:1,delay:4.0} ] }
      ] },
    { id:'l5', name:'Bölüm 5 - Son Kale', biome:'stone', money:470, lives:14,
      paths:[
        makePath([[-20,90],[820,90],[820,210],[140,210],[140,350],[820,350],[820,500],[980,500]]),
        makePath([[-20,510],[260,510],[260,420],[760,420],[760,270],[260,270],[260,130],[980,130]])
      ],
      waves:[
        { groups:[ {type:'normal',count:14,hp:130,interval:0.62,path:0}, {type:'fast',count:10,hp:90,interval:0.42,path:1,delay:0.8} ] },
        { groups:[ {type:'armored',count:10,hp:260,interval:0.82,path:0}, {type:'splitter',count:7,hp:210,interval:0.95,path:1,delay:0.6} ] },
        { groups:[ {type:'tank',count:6,hp:600,interval:1.25,path:'alt'}, {type:'fast',count:16,hp:110,interval:0.38,path:'alt',delay:0.8} ] },
        { groups:[ {type:'armored',count:11,hp:320,interval:0.78,path:0}, {type:'splitter',count:8,hp:260,interval:0.85,path:1,delay:0.5}, {type:'boss',count:1,hp:3000,interval:1,path:0,delay:3.0} ] },
        { groups:[ {type:'tank',count:7,hp:760,interval:1.15,path:1}, {type:'fast',count:18,hp:130,interval:0.34,path:0,delay:0.5}, {type:'boss',count:1,hp:3600,interval:1,path:0,delay:2.5}, {type:'boss',count:1,hp:2800,interval:1,path:1,delay:5.0} ] }
      ] }
  ];

  // ---------- State ----------
  let currentLevelIndex = 0;
  let activeLevel = null;
  let isRandomMode = false;
  let money = 0;
  let lives = 0;
  let towers = [];
  let enemies = [];
  let projectiles = [];
  let particles = [];
  let floatTexts = [];
  let decals = [];
  let waveIndex = 0;
  let waveInProgress = false;
  let spawning = false;
  let spawnQueue = [];
  let levelCleared = false;
  let gameOver = false;
  let lastTime = 0;

  let dragTypeId = null;
  let hoverPos = null;
  let movingTower = null;
  let moveOrigin = null;
  let suppressNextClick = false;
  let selectedTower = null;

  let gameSpeed = 1;
  let paused = false;
  let waveStartLives = 0;
  let decorations = [];
  let waveArrows = [];
  let lostStats = { total:0, byType:{} };
  let showWaveTips = false;

  function rand(min,max){ return Math.random()*(max-min)+min; }
  function clamp(v,a,b){ return Math.max(a,Math.min(b,v)); }
  function dist(ax,ay,bx,by){ return Math.hypot(ax-bx,ay-by); }
  function getLevel(){ return activeLevel; }

  function resetTransient() {
    towers=[]; enemies=[]; projectiles=[]; particles=[]; floatTexts=[]; decals=[]; spawnQueue=[]; waveArrows=[]; lostStats={ total:0, byType:{} };
    waveInProgress=false; spawning=false; gameOver=false; levelCleared=false; selectedTower=null; movingTower=null; dragTypeId=null; hoverPos=null;
  }

  function showLevelScreen() { renderLevelSelect(); showScreen('levels'); startMusic('menu'); }
  function leaveGameToLevels() { hidePause(false); overlay.classList.add('hidden'); resetTransient(); showLevelScreen(); }

  function renderLevelSelect() {
    levelsList.innerHTML = '';
    LEVELS.forEach((lvl, idx) => {
      const num = idx + 1;
      const unlocked = num <= progress.unlockedLevel;
      const item = document.createElement('div');
      item.className = 'level-card-item' + (unlocked ? '' : ' locked');
      const biomeLabel = lvl.biome === 'stone' ? 'Taşlık' : 'Çayır';
      item.innerHTML = `
        ${!unlocked ? `<div class="lock">🔒 Kilitli</div>` : ``}
        <h3>${lvl.name}</h3>
        <p>${lvl.paths.length > 1 ? 'Çoklu giriş/çıkış. Dalgalar iki yoldan gelebilir.' : 'Tek yol savunma. Temel ama tehlikeli.'}</p>
        <div class="level-meta">
          <span class="badge gold">${lvl.waves.length} Dalga</span>
          <span class="badge green">${biomeLabel}</span>
          <span class="badge">${lvl.lives} Can</span>
        </div>
        <div class="level-actions">
          <button class="btn primary small" ${!unlocked ? 'disabled' : ''} data-play="${idx}">Oyna</button>
        </div>`;
      item.querySelector('[data-play]')?.addEventListener('click', () => { if (!unlocked) return; sfxClick(); startFixedLevel(idx); });
      levelsList.appendChild(item);
    });
    const randCard = document.createElement('div');
    randCard.className = 'level-card-item';
    randCard.style.borderColor = '#8a7a4a';
    randCard.innerHTML = `
      <h3>🎲 Rastgele Mini Harita</h3>
      <p>Şablonlu, temiz yollar. Her oynayışta farklı düzen. Seed girerek aynı haritayı tekrar oynayabilirsin.</p>
      <div class="level-meta"><span class="badge gold">Şablonlu</span><span class="badge green">Çayır/Taşlık</span><span class="badge">Tekrar oynanabilir</span></div>
      <div class="seed-row" style="display:flex;gap:8px;align-items:center;margin-top:10px;">
        <input id="seedInput" type="text" inputmode="numeric" placeholder="Seed (boş = rastgele)" style="flex:1;padding:7px 9px;border-radius:8px;border:1px solid #3d4654;background:#1c222b;color:#eef2f8;font-size:12px;">
        <button class="btn primary small" id="playRandomBtn">Oyna</button>
      </div>
      <div id="seedInfo" class="muted" style="font-size:11px;margin-top:6px;">Seed: otomatik üretilecek</div>`;
    randCard.querySelector('#playRandomBtn').addEventListener('click', () => {
      sfxClick();
      const raw = (randCard.querySelector('#seedInput').value || '').trim();
      const seed = raw ? (parseInt(raw,10) || hashString(raw)) : Math.floor(Math.random()*900000)+100000;
      startRandomLevel(seed);
    });
    levelsList.appendChild(randCard);
  }
  function startFixedLevel(index) { isRandomMode=false; currentLevelIndex=index; activeLevel = JSON.parse(JSON.stringify(LEVELS[index])); beginLevel(); }
  function startRandomLevel(seed) { isRandomMode=true; currentLevelIndex=-1; activeLevel = generateRandomLevel(seed); beginLevel(); }
  function beginLevel() { showScreen('game'); resumeAudio(); startMusic('battle'); resetLevelState(); }

  // ---------- Random map generation ----------
  // ---------- Deterministic seeded PRNG + template maps ----------
  function hashString(s){ let h=2166136261; for(let i=0;i<s.length;i++){ h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return Math.abs(h) || 12345; }
  function mulberry32(a){ return function(){ let t = a += 0x6D2B79F5; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  const RANDOM_TEMPLATES = [
    // S yolu (serpantin)
    (r) => [[-20, 120+Math.round(r()*80)],[240+Math.round(r()*60),120+Math.round(r()*80)],[240+Math.round(r()*60),270+Math.round(r()*60)],[700+Math.round(r()*60),270+Math.round(r()*60)],[700+Math.round(r()*60),470+Math.round(r()*50)],[980,470+Math.round(r()*50)]],
    // U yolu
    (r) => [[-20, 420+Math.round(r()*60)],[180+Math.round(r()*50),420+Math.round(r()*60)],[180+Math.round(r()*50),130+Math.round(r()*60)],[760+Math.round(r()*50),130+Math.round(r()*60)],[760+Math.round(r()*50),440+Math.round(r()*60)],[980,440+Math.round(r()*60)]],
    // Zikzak / W
    (r) => [[-20, 140+Math.round(r()*50)],[220+Math.round(r()*40),140+Math.round(r()*50)],[220+Math.round(r()*40),450+Math.round(r()*40)],[480+Math.round(r()*50),450+Math.round(r()*40)],[480+Math.round(r()*50),150+Math.round(r()*50)],[760+Math.round(r()*40),150+Math.round(r()*50)],[760+Math.round(r()*40),460+Math.round(r()*40)],[980,460+Math.round(r()*40)]],
    // Yatay S (ters L kıvrımlar)
    (r) => [[-20, 260+Math.round(r()*80)],[280+Math.round(r()*50),260+Math.round(r()*80)],[280+Math.round(r()*50),110+Math.round(r()*50)],[640+Math.round(r()*50),110+Math.round(r()*50)],[640+Math.round(r()*50),480+Math.round(r()*50)],[980,480+Math.round(r()*50)]],
    // Dar geçitli iniş
    (r) => [[-20, 100+Math.round(r()*40)],[420+Math.round(r()*60),100+Math.round(r()*40)],[420+Math.round(r()*60),300+Math.round(r()*50)],[180+Math.round(r()*50),300+Math.round(r()*50)],[180+Math.round(r()*50),500+Math.round(r()*40)],[980,500+Math.round(r()*40)]],
    // Merkez dolanma
    (r) => [[-20, 480+Math.round(r()*40)],[160+Math.round(r()*40),480+Math.round(r()*40)],[160+Math.round(r()*40),140+Math.round(r()*40)],[800+Math.round(r()*40),140+Math.round(r()*40)],[800+Math.round(r()*40),420+Math.round(r()*40)],[400+Math.round(r()*40),420+Math.round(r()*40)],[400+Math.round(r()*40),280+Math.round(r()*40)],[980,280+Math.round(r()*40)]]
  ];
  const RANDOM_TEMPLATES_2 = [
    // İki şerit (üstten ve alttan)
    (r) => [[-20, 120+Math.round(r()*35)],[320+Math.round(r()*50),120+Math.round(r()*35)],[320+Math.round(r()*50),260+Math.round(r()*30)],[700+Math.round(r()*50),260+Math.round(r()*30)],[700+Math.round(r()*50),130+Math.round(r()*35)],[980,130+Math.round(r()*35)]],
    (r) => [[-20, 480+Math.round(r()*35)],[260+Math.round(r()*50),480+Math.round(r()*35)],[260+Math.round(r()*50),360+Math.round(r()*30)],[660+Math.round(r()*50),360+Math.round(r()*30)],[660+Math.round(r()*50),490+Math.round(r()*35)],[980,490+Math.round(r()*35)]],
    // Çapraz iki şerit
    (r) => [[-20, 140+Math.round(r()*30)],[300+Math.round(r()*40),140+Math.round(r()*30)],[300+Math.round(r()*40),330+Math.round(r()*25)],[720+Math.round(r()*40),330+Math.round(r()*25)],[720+Math.round(r()*40),180+Math.round(r()*30)],[980,180+Math.round(r()*30)]],
    (r) => [[-20, 470+Math.round(r()*30)],[380+Math.round(r()*40),470+Math.round(r()*30)],[380+Math.round(r()*40),230+Math.round(r()*25)],[660+Math.round(r()*40),230+Math.round(r()*25)],[660+Math.round(r()*40),450+Math.round(r()*30)],[980,450+Math.round(r()*30)]]
  ];

  function clampPts(pts){ return makePath(pts.map(p => [clamp(Math.round(p[0]),-20,W+20), clamp(Math.round(p[1]),95,H-95)])); }
  function pathSelfBad(path){ for(let i=0;i<path.length-1;i++){ for(let j=i+2;j<path.length-1;j++){ const a=path[i],b=path[i+1],c=path[j],d=path[j+1];
    const pts=[[a.x,a.y],[b.x,b.y],[(a.x+b.x)/2,(a.y+b.y)/2]];
    for(const p of pts){ if(pointSegDistLocal(p[0],p[1],c.x,c.y,d.x,d.y) < 54) return true; }
  } } return false; }
  function pointSegDistLocal(px,py,x1,y1,x2,y2){ const vx=x2-x1,vy=y2-y1,wx=px-x1,wy=py-y1; const len2=vx*vx+vy*vy||1; let t=(wx*vx+wy*vy)/len2; t=Math.max(0,Math.min(1,t)); return Math.hypot(px-(x1+vx*t), py-(y1+vy*t)); }
  function pathMinDist(a,b){ let min=Infinity; for(let i=0;i<a.length-1;i++){ for(let j=0;j<b.length-1;j++){
      const ptsA=[[a[i].x,a[i].y],[a[i+1].x,a[i+1].y],[(a[i].x+a[i+1].x)/2,(a[i].y+a[i+1].y)/2]];
      for(const p of ptsA) min=Math.min(min, pointSegDistLocal(p[0],p[1],b[j].x,b[j].y,b[j+1].x,b[j+1].y));
      const ptsB=[[b[j].x,b[j].y],[b[j+1].x,b[j+1].y],[(b[j].x+b[j+1].x)/2,(b[j].y+b[j+1].y)/2]];
      for(const p of ptsB) min=Math.min(min, pointSegDistLocal(p[0],p[1],a[i].x,a[i].y,a[i+1].x,a[i+1].y));
    } } return min; }
  function pathLength(path){ let sum=0; for(let i=0;i<path.length-1;i++) sum+=Math.hypot(path[i+1].x-path[i].x,path[i+1].y-path[i].y); return sum; }

  function generateRandomWave(r,w,total,pathsCount){
    const groups=[]; const baseHp=55 + w*26;
    groups.push({ type:'normal', count:8+w*2, hp:Math.floor(baseHp), interval:Math.max(0.5,0.85-w*0.04), path:(w%Math.max(1,pathsCount)) });
    if (w>=1) groups.push({ type:'fast', count:5+w*2, hp:Math.floor(baseHp*0.6), interval:0.48, path:((w+1)%Math.max(1,pathsCount)), delay:0.8 });
    if (w>=2) groups.push({ type:'armored', count:3+Math.floor(w*1.1), hp:Math.floor(baseHp*1.35), interval:0.95, path:'alt', delay:1.0 });
    if (w>=2 && r()<0.6) groups.push({ type:'splitter', count:2+Math.floor(w*0.8), hp:Math.floor(baseHp*1.0), interval:1.1, path:0, delay:1.2 });
    if (w>=3) groups.push({ type:'tank', count:2+Math.floor(w*0.5), hp:Math.floor(baseHp*2.0), interval:1.4, path:pathsCount>1?1:0, delay:1.0 });
    if (w===total-1) groups.push({ type:'boss', count:1, hp:Math.floor(780+w*220), interval:1.0, path:0, delay:2.5 });
    return {groups};
  }
  function generateRandomLevel(seed){
    const actualSeed = (typeof seed === 'number' && isFinite(seed)) ? (seed|0) : Math.floor(Math.random()*900000)+100000;
    const r = mulberry32(actualSeed);
    const biome = r()<0.5?'grass':'stone';
    const pathsCount = r()<0.45?2:1;
    const paths=[];
    if(pathsCount===1){
      for(let attempt=0;attempt<12;attempt++){
        const tpl = RANDOM_TEMPLATES[Math.floor(r()*RANDOM_TEMPLATES.length)];
        const p = clampPts(tpl(r));
        if(pathLength(p) < 1000 || pathSelfBad(p)) continue;
        paths.push(p); break;
      }
      if(!paths.length) paths.push(clampPts(RANDOM_TEMPLATES[0](r)));
    } else {
      let ok=false;
      for(let attempt=0;attempt<18;attempt++){
        const idxA = Math.floor(r()*RANDOM_TEMPLATES_2.length);
        const p0 = clampPts(RANDOM_TEMPLATES_2[idxA](r));
        const p1 = clampPts(RANDOM_TEMPLATES_2[(idxA+2)%RANDOM_TEMPLATES_2.length](r));
        if(pathLength(p0)<750 || pathLength(p1)<750 || pathSelfBad(p0) || pathSelfBad(p1)) continue;
        if(pathMinDist(p0,p1)<105) continue;
        paths.push(p0, p1); ok=true; break;
      }
      if(!ok){ paths.push(clampPts(RANDOM_TEMPLATES_2[0](r))); paths.push(clampPts(RANDOM_TEMPLATES_2[1](r))); }
    }
    const waveCount = 4 + Math.floor(r()*2);
    const waves=[]; for(let w=0;w<waveCount;w++) waves.push(generateRandomWave(r,w,waveCount,pathsCount));
    const names=['Kayalık Geçit','Rüzgarlı Tepe','Taş Köprü','Çimen Vadi','Kızıl Sırt','Dar Boğaz','Eski Yol','Göl Kenarı'];
    return { id:'random_'+actualSeed, seed:actualSeed, name:'Rastgele - '+names[Math.floor(r()*names.length)], biome, money:255, lives:18, paths, waves, random:true };
  }
  function resetLevelState() {
    const lvl = getLevel();
    money = lvl.money;
    lives = lvl.lives;
    towers = []; enemies = []; projectiles = []; particles = []; floatTexts = []; decals = []; waveArrows = []; lostStats = { total:0, byType:{} };
    waveIndex = 0; waveInProgress = false; spawning = false; spawnQueue = [];
    levelCleared = false; gameOver = false;
    dragTypeId = null; hoverPos = null; movingTower = null; moveOrigin = null; selectedTower = null;
    paused = false; gameSpeed = 1; waveStartLives = lives;
    overlay.classList.add('hidden'); pauseMenu.classList.add('hidden');
    startWaveBtn.disabled = false; startWaveBtn.textContent = 'Dalgayı Başlat';
    levelNameText.textContent = lvl.name + (lvl.random ? ` • Seed: ${lvl.seed}` : '');
    makeDecorations(); renderCards(); updateUI(); updateWavePreview(); hideTowerInfo(); setSpeed(1);
  }

  function updateUI() {
    const lvl = getLevel(); if (!lvl) return;
    moneyText.textContent = Math.floor(money);
    livesText.textContent = lives;
    waveText.textContent = `${Math.min(waveIndex + (waveInProgress ? 1 : 0), lvl.waves.length)}/${lvl.waves.length}`;
    const unlockRef = (currentLevelIndex>=0?currentLevelIndex:LEVELS.length-1) + 1;
    document.querySelectorAll('.card').forEach(card => {
      const typeId = card.dataset.typeId; const type = TOWER_TYPES.find(t => t.id === typeId); if (!type) return;
      const locked = type.unlockLevel > unlockRef;
      card.classList.toggle('locked', locked);
      card.classList.toggle('cant-afford', !locked && money < type.cost);
    });
  }

  function renderCards() {
    cardsEl.innerHTML = '';
    const unlockRef = (currentLevelIndex>=0?currentLevelIndex:LEVELS.length-1) + 1;
    TOWER_TYPES.forEach(type => {
      const unlocked = type.unlockLevel <= unlockRef;
      const card = document.createElement('div');
      card.className = 'card' + (unlocked ? '' : ' locked') + (!unlocked || money < type.cost ? ' cant-afford' : '');
      card.dataset.typeId = type.id; card.draggable = unlocked;
      const extra = type.beam ? `<span class="pill">Max ${type.maxLinks} hedef</span>` : (type.splash ? `<span class="pill">Alan ${type.splash}</span>` : '');
      const statDmg = type.beam ? `DPS ${type.dpsPerLink}/bağ` : `Hasar ${type.damage}`;
      const statRate = type.beam ? `Sürekli` : `Hız ${type.fireRate}/sn`;
      const dmgIcon = DMG_ICONS[type.damageType] || '•';
      card.innerHTML = `
        <div class="card-top">
          <div class="card-icon" style="background:${type.color}22;border-color:${type.color}88">${type.icon}</div>
          <div><div class="card-name">${type.name}</div><div style="font-size:11px;color:#aab3c2">${dmgIcon} ${DMG_NAMES[type.damageType]||''}</div></div>
          <div class="card-cost">${type.cost}g</div>
        </div>
        <div class="card-desc">${type.desc}</div>
        <div class="card-stats">
          <span class="pill">${statDmg}</span><span class="pill">Menzil ${type.range}</span><span class="pill">${statRate}</span>
          ${type.slow ? `<span class="pill">Yavaşlat %${Math.round(type.slow*100)}</span>` : ''}${extra}
        </div>
        ${!unlocked ? `<div class="lock-badge">Kilitli (Bölüm ${type.unlockLevel})</div>` : ''}`;
      card.addEventListener('dragstart', (e) => { if (!unlocked) { e.preventDefault(); return; } dragTypeId = type.id; card.classList.add('dragging'); e.dataTransfer.setData('text/plain', type.id); e.dataTransfer.effectAllowed='copy'; });
      card.addEventListener('dragend', () => { dragTypeId=null; hoverPos=null; card.classList.remove('dragging'); });
      card.addEventListener('click', () => { if (!unlocked) return; if (dragTypeId===type.id){ dragTypeId=null; card.style.outline=''; } else { document.querySelectorAll('.card').forEach(c=>c.style.outline=''); dragTypeId=type.id; card.style.outline='2px solid #6fd37a'; hideTowerInfo(); } });
      cardsEl.appendChild(card);
    });
  }

  function updateWavePreview() {
    const lvl = getLevel(); if (!lvl) return;
    if (waveIndex >= lvl.waves.length) { wavePreviewBody.innerHTML = `<div class="wp-row"><span>Tüm dalgalar bitti</span><span class="wp-tag">✓</span></div>`; return; }
    const wave = lvl.waves[waveIndex];
    const total = wave.groups.reduce((s,g)=>s+g.count,0);
    const agg = {}; wave.groups.forEach(g => { if(!agg[g.type]) agg[g.type]={type:g.type,count:0}; agg[g.type].count += g.count; });
    const icons = { normal:'🔴', fast:'⚡', tank:'🛡️', armored:'⚙️', splitter:'🟣', boss:'💀' };
    const parts = Object.values(agg).map(a => { const et=ENEMY_TYPES[a.type]||{name:a.type}; return `<div class="wp-row"><span>${icons[a.type]||'•'} ${et.name}</span><span class="wp-tag">x${a.count}</span></div>`; }).join('');
    const summary = `${total} düşman: ` + Object.values(agg).map(a=>`${a.count} ${(ENEMY_TYPES[a.type]||{name:a.type}).name}`).join(', ');
    let tip = '';
    if (showWaveTips) {
      const suggestions = [];
      if (agg.armored || agg.tank) suggestions.push('Top/Havan');
      if (agg.fast || agg.splitter) suggestions.push('Buz/Alev');
      if (agg.boss) suggestions.push('Sniper/Tesla');
      if (suggestions.length) tip = `<div class="wp-row" style="margin-top:6px;border-top:1px solid #353e4b;padding-top:5px;color:#ffe3a8"><span>Öneri</span><span class="wp-tag">${suggestions.join(' · ')}</span></div>`;
    }
    wavePreviewBody.innerHTML = `<div class="wp-row"><span>Toplam</span><span class="wp-tag">${summary}</span></div>${parts}${tip}`;
  }

  // ---------- Decorations ----------
  function makeDecorations() {
    decorations = [];
    const lvl = getLevel(); if (!lvl) return;
    let seed = ((currentLevelIndex>=0?currentLevelIndex+1:7) * 9301 + (lvl.name.length*131) + (lvl.paths.length*77)) % 233280;
    function rnd() { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; }
    const count = lvl.biome === 'stone' ? 34 : 44;
    let tries = 0;
    while (decorations.length < count && tries < 900) {
      tries++;
      const x = 30 + rnd() * (W - 60);
      const y = 30 + rnd() * (H - 60);
      let onPath = false; for (const path of lvl.paths) { if (isOnPath(x,y,path,58)) { onPath=true; break; } }
      if (onPath) continue;
      let near = false; for (const d of decorations) { if (dist(x,y,d.x,d.y) < 26) { near=true; break; } }
      if (near) continue;
      let type;
      if (lvl.biome === 'stone') type = rnd() < 0.45 ? 'rock' : (rnd() < 0.6 ? 'pebble' : 'tuft');
      else type = rnd() < 0.55 ? 'tuft' : (rnd() < 0.55 ? 'flower' : 'pebble');
      decorations.push({ type, x, y, s: 0.6 + rnd()*0.9, r: rnd()*Math.PI*2, tint: rnd() });
    }
  }

  // ---------- Placement / helpers ----------
  function getCanvasPos(e) {
    const rect = canvas.getBoundingClientRect();
    return { x: (e.clientX - rect.left) * (canvas.width / rect.width), y: (e.clientY - rect.top) * (canvas.height / rect.height) };
  }
  function pointSegDist(px,py,x1,y1,x2,y2){ const vx=x2-x1,vy=y2-y1,wx=px-x1,wy=py-y1; const len2=vx*vx+vy*vy; let t=len2===0?0:(wx*vx+wy*vy)/len2; t=clamp(t,0,1); return Math.hypot(px-(x1+vx*t), py-(y1+vy*t)); }
  function isOnPath(x,y,path,margin=42){ for(let i=0;i<path.length-1;i++){ const a=path[i],b=path[i+1]; if(pointSegDist(x,y,a.x,a.y,b.x,b.y)<margin) return true; } return false; }
  function isNearAnyPath(x,y,margin=44){ const lvl=getLevel(); for(const p of (lvl?.paths||[])) if(isOnPath(x,y,p,margin)) return true; return false; }
  function isTooCloseToTower(x,y,minDist=44,ignoreTower=null){ for(const t of towers){ if(t===ignoreTower) continue; if(Math.hypot(t.x-x,t.y-y)<minDist) return true; } return false; }
  function canPlaceTower(typeId,x,y,ignoreTower=null){
    const type=TOWER_TYPES.find(t=>t.id===typeId); if(!type) return {ok:false,reason:'Geçersiz kule'};
    const unlockRef = (currentLevelIndex>=0?currentLevelIndex:LEVELS.length-1) + 1;
    if(type.unlockLevel > unlockRef) return {ok:false,reason:'Bu kart kilitli'};
    if(!ignoreTower && money < type.cost) return {ok:false,reason:'Yetersiz para'};
    if(x<30||x>W-30||y<30||y>H-30) return {ok:false,reason:'Harita dışı'};
    if(isNearAnyPath(x,y,44)) return {ok:false,reason:'Yolun üstüne kule konamaz'};
    if(isTooCloseToTower(x,y,44,ignoreTower)) return {ok:false,reason:'Kuleler çok yakın'};
    return {ok:true,reason:''};
  }
  function placeTower(typeId,x,y){
    const check=canPlaceTower(typeId,x,y,null); if(!check.ok) return false;
    const type=TOWER_TYPES.find(t=>t.id===typeId); money -= type.cost;
    towers.push({ id:Math.random().toString(36).slice(2), typeId:type.id, x,y, cooldown:0, angle:0, links:[], recoil:0, shootPulse:0, level:0 });
    spawnParticles(x,y,type.color,8); sfxPlace(); updateUI(); return true;
  }
  function towerLevel(tower){ return tower.level || 0; }
  function getUpgradeCost(tower){
    const type=getTowerType(tower); if(!type) return 9999;
    const lvl=towerLevel(tower); if(lvl>=3) return Infinity;
    // Curve: 1->2 ucuz, 2->3 belirgin pahalı
    const factors = [0.75, 1.15, 1.85];
    return Math.floor((type.upCost || Math.round(type.cost*0.55)) * factors[lvl]);
  }
  function getUpgradeTotalCost(tower){
    const type=getTowerType(tower); if(!type) return 0;
    let total=0; const lvl=towerLevel(tower);
    const factors = [0.75, 1.15, 1.85];
    for(let i=0;i<lvl;i++) total += Math.floor((type.upCost || Math.round(type.cost*0.55)) * factors[i]);
    return total;
  }
  function getRefundAmount(tower){
    const type=getTowerType(tower); if(!type) return 0;
    const spent = type.cost + getUpgradeTotalCost(tower);
    return Math.floor(spent * (waveIndex === 0 ? 1 : 0.7));
  }
  function getUpgradePreview(tower){
    const lvl = towerLevel(tower);
    if (lvl >= 3) return 'Maks seviye';
    const next = lvl+1;
    const dmgMul = 1 + next*0.28;
    const rangeMul = 1 + next*0.08;
    const rateMul = 1 + next*0.12;
    const curD = 1 + lvl*0.28, curR = 1 + lvl*0.08, curS = 1 + lvl*0.12;
    const d = Math.round((dmgMul/curD - 1)*100);
    const r = Math.round((rangeMul/curR - 1)*100);
    const s = Math.round((rateMul/curS - 1)*100);
    return `Sonraki: +%${d} hasar, +%${r} menzil, +%${s} hız`;
  }
    function sellTowerAt(x,y){ for(let i=towers.length-1;i>=0;i--){ const t=towers[i]; if(Math.hypot(t.x-x,t.y-y)<=24){ money += getRefundAmount(t); towers.splice(i,1); if(selectedTower===t) hideTowerInfo(); spawnParticles(x,y,'#ffd26a',10); sfxSell(); updateUI(); return true; } } return false; }
  function towerAt(x,y){ for(let i=towers.length-1;i>=0;i--){ const t=towers[i]; if(Math.hypot(t.x-x,t.y-y)<=24) return t; } return null; }

  // ---------- Upgrades (single level) ----------
  function getTowerType(t){ return TOWER_TYPES.find(tt=>tt.id===t.typeId); }
  function towerStats(tower){
    const type=getTowerType(tower);
    const lvl=towerLevel(tower);
    // Balanced single-level scaling: each level gives a solid all-around boost
    const damageMul = 1 + lvl*0.28;
    const rangeMul = 1 + lvl*0.08;
    const rateMul = 1 + lvl*0.12;
    const damage = type.beam ? (type.dpsPerLink * damageMul) : (type.flame ? ((type.dps || type.damage) * damageMul) : (type.damage * damageMul));
    const range = type.range * rangeMul;
    const fireRate = type.beam ? 0 : type.fireRate * rateMul;
    return { type, damage, range, fireRate, lvl, dmgL:lvl, rangeL:lvl, spdL:lvl, totalLevel:lvl };
  }
  function upgradeTower(){
    if(!selectedTower || !towers.includes(selectedTower)) return;
    const t=selectedTower;
    if(waveInProgress){ addFloatText(t.x,t.y-30,'Dalga bitince yükselt','#ffccaa'); return; }
    const cost=getUpgradeCost(t);
    if(!isFinite(cost)) return;
    if(money < cost){ addFloatText(t.x,t.y-30,'Yetersiz para','#ffccaa'); return; }
    money -= cost;
    t.level = towerLevel(t) + 1;
    spawnParticles(t.x,t.y,'#ffe08a',12);
    addFloatText(t.x,t.y-28,`Seviye ${t.level}`,'#ffe8a0');
    sfxUpgrade(); updateUI(); showTowerInfo(t);
  }
  function spawnParticles(x,y,color,count,opts={}){ for(let i=0;i<count;i++){ const a=Math.random()*Math.PI*2; const sp=(opts.minSp||20)+Math.random()*(opts.maxSp||80); particles.push({ x,y, vx:Math.cos(a)*sp, vy:Math.sin(a)*sp, life:(opts.minLife||0.35)+Math.random()*(opts.maxLife||0.45), maxLife:0.9, color, r:(opts.minR||2)+Math.random()*(opts.maxR||3) }); } }
  function addFloatText(x,y,text,color='#fff'){ floatTexts.push({x,y,text,color,life:0.9,vy:-28}); }

  // ---------- Waves / spawning ----------
  function startWave(){
    if (waveInProgress || gameOver || levelCleared || paused) return;
    if (movingTower) cancelMove();
    const lvl = getLevel(); if (!lvl || waveIndex >= lvl.waves.length) return;
    const wave = lvl.waves[waveIndex];
    spawnQueue = [];
    wave.groups.forEach((g, idx) => {
      const pathIndex = (g.path === 'alt') ? (idx % Math.max(1,lvl.paths.length)) : (typeof g.path === 'number' ? g.path : 0);
      spawnQueue.push({ delay:g.delay||0, timer:g.delay||0, type:g.type, countLeft:g.count, hp:g.hp, interval:g.interval||0.8, pathIndex: Math.max(0, Math.min(pathIndex, lvl.paths.length-1)) });
    });
    // spawn entry arrows (fade out when wave starts)
    waveArrows = [];
    lvl.paths.forEach((p, pi) => {
      const a=p[0], b=p[1];
      const ang = Math.atan2(b.y-a.y, b.x-a.x);
      for(let k=0;k<3;k++){
        const off = 26 + k*26;
        waveArrows.push({ x: clamp(a.x + Math.cos(ang)*off, 30, W-30), y: clamp(a.y + Math.sin(ang)*off, 30, H-30), angle: ang, phase: k*0.33, startTime: performance.now()*0.001 });
      }
    });
    spawning = true; waveInProgress = true; waveStartLives = lives;
    startWaveBtn.disabled = true; startWaveBtn.textContent = 'Dalga sürüyor...';
    hideTowerInfo(); updateUI(); ensureMusicMode();
  }

  function spawnEnemy(defType, hp, pathIndex, isMini=false, pos=null, seg=0){
    const lvl = getLevel();
    const path = lvl.paths[Math.max(0, Math.min(pathIndex, lvl.paths.length-1))];
    const start = pos ? {x:pos.x,y:pos.y} : path[0];
    const et = ENEMY_TYPES[defType] || ENEMY_TYPES.normal;
    const sizeMult = isMini ? 0.7 : 1;
    const hpMult = isMini ? 0.45 : 1;
    const speedMult = isMini ? 1.25 : 1;
    const e = {
      x:start.x, y:start.y, seg: pos ? seg : 0, pathIndex: Math.max(0, Math.min(pathIndex, lvl.paths.length-1)),
      type:defType, name:et.name,
      hp: hp * hpMult,
      maxHp: hp * hpMult,
      baseSpeed: 60 * (et.speed||1) * speedMult * (1 + (currentLevelIndex>=0?currentLevelIndex*0.02:0.04)),
      slowTimer:0, slowFactor:1,
      radius:(et.radius||13)*sizeMult, reward:2, alive:true,
      color:et.color, glow:et.glow, armor:et.armor||0, boss:!!et.boss, split:!!et.split, isMini:!!isMini,
      shield:0, maxShield:0, regenTimer:0, wasHit:false
    };
    if (e.boss) {
      e.maxShield = e.maxHp * 0.12; // küçük kalkan
      e.shield = e.maxShield;
      e.regenTimer = 999999; // boss can yenilemez
    }
    enemies.push(e);
    return e;
  }

  function applySlow(e, slow, duration){
    if (!e || !e.alive) return;
    const factor = e.boss ? 1 - slow * 0.45 : 1 - slow;
    e.slowFactor = Math.min(e.slowFactor || 1, Math.max(0.25, factor));
    e.slowTimer = Math.max(e.slowTimer || 0, duration || 1);
  }
  function spawnFromDef(group){ spawnEnemy(group.type, group.hp, group.pathIndex, false, null, 0); }

  function updateSpawning(dt) {
    if (!spawning) return;
    let anyLeft = false;
    for (const g of spawnQueue) {
      if (g.countLeft <= 0) continue;
      anyLeft = true;
      g.timer -= dt;
      if (g.timer <= 0) { spawnFromDef(g); g.countLeft--; g.timer = g.interval; }
    }
    if (!anyLeft) spawning = false;
  }

  function updateEnemies(dt) {
    const lvl = getLevel();
    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i];
      if (e.slowTimer > 0) { e.slowTimer -= dt; if (e.slowTimer <= 0) { e.slowTimer = 0; e.slowFactor = 1; } }
      // Boss: NO HP regen, NO shield regen. (fix: boss was unkillable)
      if (e.boss) {
        e.wasHit = false;
        // intentionally no regen
      }
      const speed = e.baseSpeed * e.slowFactor;
      let move = speed * dt;
      const path = lvl.paths[e.pathIndex] || lvl.paths[0];
      while (move > 0 && e.seg < path.length - 1) {
        const a = path[e.seg], b = path[e.seg + 1];
        const dx = b.x - e.x, dy = b.y - e.y; const d = Math.hypot(dx,dy);
        if (d <= 0.0001) { e.seg++; continue; }
        if (move >= d) { e.x=b.x; e.y=b.y; move-=d; e.seg++; }
        else { e.x += (dx/d)*move; e.y += (dy/d)*move; move=0; }
      }
      if (e.seg >= path.length - 1) {
        enemies.splice(i,1);
        lostStats.total++;
        lostStats.byType[e.name] = (lostStats.byType[e.name]||0) + 1;
        lives -= e.boss ? 5 : 1;
        spawnParticles(e.x,e.y,'#ff6b6b', e.boss?24:10); sfxHit();
        if (lives <= 0) { lives = 0; onGameOver(); }
        updateUI();
      }
    }
  }

  // ---------- Combat ----------
  function getEnemyProgress(e){ const path = getLevel().paths[e.pathIndex] || getLevel().paths[0]; const next = path[Math.min(e.seg+1, path.length-1)]; const prev = path[Math.min(e.seg, path.length-1)]; const segLen = Math.hypot(next.x-prev.x, next.y-prev.y) || 1; const along = Math.hypot(e.x-prev.x, e.y-prev.y) / segLen; return e.seg + along; }

  function updateTowers(dt) {
    for (const t of towers) {
      if (t.recoil > 0) t.recoil = Math.max(0, t.recoil - dt * 4);
      if (t.shootPulse > 0) t.shootPulse = Math.max(0, t.shootPulse - dt * 3);
      const stats = towerStats(t); const type = stats.type; if (!type) continue;
      if (type.beam) { updateTeslaTower(t, stats, dt); continue; }
      if (type.flame) { updateFlameTower(t, stats, dt); continue; }
      t.cooldown -= dt;
      let target = null; let bestScore = -Infinity;
      for (const e of enemies) { const d = Math.hypot(e.x - t.x, e.y - t.y); if (d <= stats.range) { const score = getEnemyProgress(e); if (score > bestScore) { bestScore = score; target = e; } } }
      if (target) { t.angle = Math.atan2(target.y - t.y, target.x - t.x); if (t.cooldown <= 0) { shoot(t, stats, target); t.cooldown = 1 / stats.fireRate; t.recoil = 1; t.shootPulse = 1; } }
    }
  }

  function shoot(tower, stats, target) {
    const type = stats.type; sfxShoot(type.projectileKind);
    const px = tower.x + Math.cos(tower.angle) * 20, py = tower.y + Math.sin(tower.angle) * 20;
    projectiles.push({
      x: px, y: py, targetRef: target, speed: type.projectileSpeed, damage: stats.damage, color: type.color,
      radius: type.projectileKind === 'cannonball' ? 7 : (type.projectileKind === 'mortar' ? 8 : 4),
      slow: type.slow || 0, slowDuration: type.slowDuration || 0, splash: type.splash || 0,
      life: 4, kind: type.projectileKind, angle: tower.angle, damageType: type.damageType || 'normal', trail: [],
      arc: type.projectileKind === 'mortar',
      sx: px, sy: py - 8, tx: target.x, ty: target.y, t: 0,
      arcDur: Math.max(0.5, Math.hypot(target.x-tower.x,target.y-tower.y) / type.projectileSpeed)
    });
  }
  function updateFlameTower(t, stats, dt) {
    const type = stats.type;
    const coneHalf = 0.45; // ~52 derece koni
    const victims = enemies.filter(e => {
      const d = Math.hypot(e.x - t.x, e.y - t.y);
      if (d > stats.range) return false;
      const a = Math.atan2(e.y - t.y, e.x - t.x);
      let diff = a - t.angle; while (diff > Math.PI) diff -= Math.PI*2; while (diff < -Math.PI) diff += Math.PI*2;
      return Math.abs(diff) <= coneHalf;
    });
    // aim at nearest enemy if not burning
    if (victims.length === 0) {
      let nearest = null, best = Infinity;
      for (const e of enemies) { const d = Math.hypot(e.x - t.x, e.y - t.y); if (d <= stats.range && d < best) { best = d; nearest = e; } }
      if (nearest) t.angle = Math.atan2(nearest.y - t.y, nearest.x - t.x);
      else t.angle += dt * 0.5;
      t.shootPulse = Math.max(0, t.shootPulse - dt*2);
      return;
    }
    t.shootPulse = 1;
    const aim = victims.sort((a,b)=>getEnemyProgress(b)-getEnemyProgress(a))[0];
    t.angle = Math.atan2(aim.y - t.y, aim.x - t.x);
    const dps = (type.dps || 22) * (1 + stats.lvl*0.28);
    for (const e of victims) damageEnemy(e, dps * dt, 'fire', false);
    if (Math.random() < 0.35 * dt * 60) {
      const dist = rand(25, stats.range);
      const spread = rand(-coneHalf, coneHalf);
      spawnParticles(t.x + Math.cos(t.angle+spread)*dist, t.y + Math.sin(t.angle+spread)*dist, Math.random()<0.5?'#ffae5a':'#ff6a3a', 1, {minSp:5,maxSp:20,minLife:0.15,maxLife:0.25,minR:1.5,maxR:3});
    }
    if (Math.random() < 0.04) sfxZap();
  }
  function updateTeslaTower(t, stats, dt) {
    const type = stats.type; const maxLinks = type.maxLinks || 6; const links = [];
    for (const ref of (t.links || [])) { if (ref && enemies.includes(ref) && Math.hypot(ref.x - t.x, ref.y - t.y) <= stats.range) links.push(ref); }
    if (links.length < maxLinks) {
      const candidates = enemies.filter(e => !links.includes(e) && Math.hypot(e.x - t.x, e.y - t.y) <= stats.range).map(e => ({e, score:getEnemyProgress(e)})).sort((a,b)=>b.score-a.score);
      for (const c of candidates) { if (links.length >= maxLinks) break; links.push(c.e); }
    }
    t.links = links;
    if (links.length > 0) {
      t.shootPulse = 1; t.angle = Math.atan2(links[0].y - t.y, links[0].x - t.x);
      if (Math.random() < 0.18) sfxZap();
      for (const e of links) { damageEnemy(e, stats.damage * dt, 'electric', false); if (Math.random() < 0.2) particles.push({x:e.x+rand(-6,6), y:e.y+rand(-6,6), vx:rand(-10,10), vy:rand(-10,10), life:0.15, maxLife:0.2, color:'#fff2a8', r:1.8}); }
    } else { t.shootPulse = Math.max(0, t.shootPulse - dt*2); }
  }

  function updateProjectiles(dt) {
    for (let i = projectiles.length - 1; i >= 0; i--) {
      const p = projectiles[i]; p.life -= dt; if (p.life <= 0) { projectiles.splice(i,1); continue; }
      if (p.trail) { p.trail.push({x:p.x,y:p.y,life:0.18}); if (p.trail.length > 8) p.trail.shift(); for(const tr of p.trail) tr.life -= dt; }
      // Mortar shell flies in a high arc: goes up then falls on target
      if (p.arc) {
        p.t += dt / p.arcDur;
        const target = p.targetRef && enemies.includes(p.targetRef) ? p.targetRef : null;
        if (target) { p.tx = target.x; p.ty = target.y; }
        const u = clamp(p.t, 0, 1);
        p.x = p.sx + (p.tx - p.sx) * u;
        p.y = p.sy + (p.ty - p.sy) * u - Math.sin(u * Math.PI) * 130;
        p.angle = Math.atan2((p.ty - p.sy) - Math.cos(u*Math.PI)*130*Math.PI, (p.tx - p.sx));
        if (Math.random() < 0.45) {
          particles.push({x:p.x+rand(-3,3), y:p.y+rand(-3,3), vx:rand(-8,8), vy:rand(-8,8), life:0.3, maxLife:0.35, color:'rgba(150,140,130,0.45)', r:2+Math.random()*2});
        }
        if (p.t >= 1) { onProjectileHit(p, target || {x:p.tx,y:p.ty}); projectiles.splice(i,1); }
        continue;
      }
      const target = p.targetRef;
      if (!target || !enemies.includes(target)) { p.x += Math.cos(p.angle)*p.speed*dt; p.y += Math.sin(p.angle)*p.speed*dt; p.life -= dt*2; continue; }
      const dx = target.x - p.x, dy = target.y - p.y; const d = Math.hypot(dx,dy); p.angle = Math.atan2(dy,dx); const step = p.speed * dt;
      if (d <= step + target.radius) { onProjectileHit(p, target); projectiles.splice(i,1); } else { p.x += (dx/d)*step; p.y += (dy/d)*step; }
      // cannonball smoke trail
      if (p.kind === 'cannonball' && Math.random() < 0.35) particles.push({x:p.x,y:p.y,vx:rand(-10,10),vy:rand(-10,10),life:0.28,maxLife:0.35,color:'rgba(135,135,135,0.4)',r:2.5});
    }
  }

  function onProjectileHit(p, target) {
    if (p.kind === 'cannonball' || p.kind === 'mortar') {
      sfxExplosion();
      spawnParticles(target.x,target.y,'#ffcc88',10);
      spawnParticles(target.x,target.y,'#888',8,{maxSp:50});
      decals.push({x:target.x,y:target.y,r:p.splash||40,life:8,maxLife:8});
      particles.push({x:target.x,y:target.y,vx:0,vy:0,life:0.25,maxLife:0.25,color:'ring',r:p.splash||40});
      applyDamage(target,p.damage,p);
    }
    else if (p.kind === 'ice') { sfxHit(); spawnParticles(target.x,target.y,'#bff4ff',8); applyDamage(target,p.damage,p); }
    else { sfxHit(); spawnParticles(target.x,target.y,p.color,5); applyDamage(target,p.damage,p); }
  }

  function applyDamage(enemy, damage, proj) {
    if (proj.splash && proj.splash > 0) {
      const impact = (typeof enemy.x === 'number') ? enemy : {x:proj.tx,y:proj.ty};
      const victims = enemies.filter(e => Math.hypot(e.x-impact.x, e.y-impact.y) <= proj.splash);
      for (const e of victims) {
        const d = Math.hypot(e.x-impact.x,e.y-impact.y);
        const mult = d < 10 ? 1 : 0.75;
        damageEnemy(e, damage*mult, proj.damageType, true);
        if (proj.slow>0) applySlow(e,proj.slow,proj.slowDuration);
      }
    }
    else { if (typeof enemy.x === 'number') { damageEnemy(enemy, damage, proj.damageType, true); if (proj.slow>0) applySlow(enemy, proj.slow, proj.slowDuration); } }
  }

  function damageMultiplierFor(enemy, damageType) {
    if (enemy.armor) { if (damageType === 'arrow') return 0.35; if (damageType === 'explosive') return 1.6; if (damageType === 'electric') return 1.15; if (damageType === 'frost') return 0.9; if (damageType === 'fire') return 0.9; }
    if (enemy.boss && damageType === 'electric') return 1.0;
    return 1;
  }

    function damageEnemy(enemy, amount, damageType='normal', showText=true) {
    if (!enemy.alive) return;
    const mult = damageMultiplierFor(enemy, damageType);
    let dmg = amount * mult;
    if (enemy.boss) enemy.wasHit = true;
    if (enemy.shield && enemy.shield > 0) {
      const absorbed = Math.min(enemy.shield, dmg);
      enemy.shield -= absorbed;
      dmg -= absorbed;
      if (showText && absorbed > 0.5 && Math.random() < 0.35) addFloatText(enemy.x, enemy.y - enemy.radius - 8, Math.round(absorbed).toString(), '#9fd8ff');
    }
    if (dmg <= 0) return;
    enemy.hp -= dmg;
    if (showText && dmg >= 1) addFloatText(enemy.x + rand(-6,6), enemy.y - enemy.radius - 4, Math.round(dmg).toString(), '#ffe7a8');
    if (enemy.hp <= 0 && enemy.alive) killEnemy(enemy);
  }
  function killEnemy(enemy) {
    enemy.alive = false;
    const reward = enemy.isMini ? 1 : 2; // bölünen parçaları 1g, diğerleri 2g
    money += reward;
    // death fx by type
    if (enemy.type === 'armored') {
      spawnParticles(enemy.x, enemy.y, '#d8d2c8', 10, {minSp:20,maxSp:90});
      spawnParticles(enemy.x, enemy.y, '#8f8a84', 8, {minSp:10,maxSp:60});
    } else if (enemy.type === 'fast') {
      spawnParticles(enemy.x, enemy.y, '#ffd2b0', 10, {minSp:30,maxSp:120});
      spawnParticles(enemy.x, enemy.y, '#c9a07a', 6, {minSp:15,maxSp:50});
    } else if (enemy.type === 'splitter' || enemy.isMini) {
      spawnParticles(enemy.x, enemy.y, '#e7a7ff', 14, {minSp:20,maxSp:100});
      spawnParticles(enemy.x, enemy.y, '#8b3fa8', 8, {minSp:10,maxSp:60});
    } else if (enemy.boss) {
      spawnParticles(enemy.x, enemy.y, '#ffb0a0', 28, {minSp:20,maxSp:120});
      spawnParticles(enemy.x, enemy.y, '#6a1a14', 16, {minSp:10,maxSp:70});
    } else {
      spawnParticles(enemy.x, enemy.y, enemy.glow || '#ffb0a8', 12);
      spawnParticles(enemy.x, enemy.y, '#7a1a1a', 6, {maxSp:40});
    }
    sfxDeath(); addFloatText(enemy.x, enemy.y - 10, `+${reward}g`, '#ffd86b');
    if (enemy.split && !enemy.isMini) {
      for (let k=0;k<2;k++) {
        const mini = spawnEnemy('normal', enemy.maxHp * 0.25, enemy.pathIndex, true, {x:enemy.x + (k===0?-8:8), y:enemy.y}, enemy.seg);
        mini.type = 'splitter_mini';
        mini.name = 'Mini';
        mini.baseSpeed *= 1.25;
        mini.radius = 9;
        mini.color='#d86ae8'; mini.glow='#f0b2ff';
        mini.reward=1; mini.isMini=true;
        mini.hp = Math.max(10, enemy.maxHp * 0.22); mini.maxHp = mini.hp; // toplam hp biraz daha az
      }
    }
    const idx = enemies.indexOf(enemy); if (idx >= 0) enemies.splice(idx,1); updateUI();
  }
  function updateWaveArrows(dt){ for(let i=waveArrows.length-1;i>=0;i--){ if(waveInProgress){ waveArrows[i].startTime = waveArrows[i].startTime || performance.now()*0.001; if(performance.now()*0.001 - waveArrows[i].startTime > 1.4) waveArrows.splice(i,1); } } }
  function updateParticles(dt){ for(let i=particles.length-1;i>=0;i--){ const p=particles[i]; p.x += (p.vx||0)*dt; p.y += (p.vy||0)*dt; if(p.vx) p.vx*=0.92; if(p.vy) p.vy*=0.92; p.life -= dt; if(p.life<=0) particles.splice(i,1); } }
  function updateFloatTexts(dt){ for(let i=floatTexts.length-1;i>=0;i--){ const f=floatTexts[i]; f.y += f.vy*dt; f.life -= dt; if(f.life<=0) floatTexts.splice(i,1); } }
  function updateDecals(dt){ for(let i=decals.length-1;i>=0;i--){ decals[i].life -= dt; if(decals[i].life<=0) decals.splice(i,1); } }

  function calcWaveEndBonus() {
    const lifeBonus = Math.max(0,lives) * 1;
    const base = 10;
    const moneyBonus = Math.floor(money * 0.02);
    return { lifeBonus, moneyBonus, base, total: base + lifeBonus + moneyBonus };
  }
  function checkWaveState() {
    if (!waveInProgress) return; if (spawning) return; if (enemies.length > 0) return;
    waveInProgress = false; waveIndex++;
    startWaveBtn.disabled = false; startWaveBtn.textContent = 'Dalgayı Başlat';
    spawnParticles(W/2, H/2, '#7dff9a', 8);
    const bonus = calcWaveEndBonus(); let totalBonus = bonus.total; let perfect = false;
    if (lives === waveStartLives) { const perfectBonus = 12 + (currentLevelIndex>=0?currentLevelIndex*3:6); totalBonus += perfectBonus; perfect = true; addFloatText(W/2, H/2 - 42, `MÜKEMMEL DALGA! +${perfectBonus}g`, '#fff08a'); sfxPerfect(); }
    if (totalBonus > 0) { money += totalBonus; addFloatText(W/2, H/2 - 20, `Dalga bonusu +${totalBonus}g`, '#9dffb0'); }
    const lvl = getLevel();
    if (waveIndex >= lvl.waves.length) onLevelCleared(bonus, perfect); else { updateWavePreview(); ensureMusicMode(); }
    updateUI();
  }
  function onLevelCleared(bonus, perfect) {
    levelCleared = true; startWaveBtn.disabled = true;
    const clearBonus = 25 + (currentLevelIndex>=0?currentLevelIndex*10:15);
    money += clearBonus; updateUI();
    if (!isRandomMode && currentLevelIndex >= 0) unlockLevel(currentLevelIndex + 2);
    const isLastCampaign = (!isRandomMode && currentLevelIndex >= LEVELS.length - 1);
    overlayTitle.textContent = isRandomMode ? 'Rastgele Harita Tamamlandı!' : (isLastCampaign ? 'Tüm Bölümler Tamamlandı!' : 'Bölüm Tamamlandı!');
    const lines = []; if (perfect) lines.push('Mükemmel dalga bonusu alındı!'); lines.push(`Dalga bonusu: +${(bonus.total)}g`); lines.push(`Bölüm bonusu: +${clearBonus}g`); lines.push(`Kalan can: ${lives} | Toplam para: ${Math.floor(money)}g`); if (isRandomMode) lines.push('Tekrar oyna ile yeni bir rastgele harita oluşturabilirsin.');
    overlayText.textContent = lines.join('\n');
    overlayBtn.textContent = isRandomMode ? 'Yeni Rastgele Harita' : (isLastCampaign ? 'Baştan Oyna' : 'Sonraki Bölüm');
    overlaySecondaryBtn.textContent = 'Bölümlere Dön'; overlaySecondaryBtn.style.display = '';
    overlay.classList.remove('hidden'); sfxWin(); updateWavePreview();
  }
  function onGameOver() {
    gameOver = true; waveInProgress = false; spawning = false; startWaveBtn.disabled = true;
    const topEntries = Object.entries(lostStats.byType).sort((a,b) => b[1]-a[1]);
    const topEscaped = topEntries.length ? `${topEntries[0][0]} (${topEntries[0][1]})` : 'Yok';
    overlayTitle.textContent = 'Kaybettin';
    overlayText.textContent = `${lostStats.total} düşman savunmayı aştı.\nEn çok kaçan: ${topEscaped}\nFarklı kule kombinasyonu ve yükseltme dene.`;
    overlayBtn.textContent = isRandomMode ? 'Yeni Rastgele Harita' : 'Bölümü Tekrarla';
    overlaySecondaryBtn.textContent = 'Bölümlere Dön'; overlaySecondaryBtn.style.display = '';
    overlay.classList.remove('hidden'); sfxLose();
  }

  function nextOrRestart() {
    overlay.classList.add('hidden');
    if (gameOver) { if (isRandomMode) startRandomLevel(); else resetLevelState(); return; }
    if (levelCleared) { if (isRandomMode) { startRandomLevel(); return; } const isLast = currentLevelIndex >= LEVELS.length - 1; if (isLast) startFixedLevel(0); else startFixedLevel(currentLevelIndex + 1); }
  }

  // ---------- Tower info panel ----------
  function showTowerInfo(t) {
    selectedTower = t; const stats = towerStats(t); const type = stats.type; const dmgIcon = DMG_ICONS[type.damageType] || '*';
    tiName.textContent = `${type.name}  [Sv ${stats.lvl}/3]`;
    const dmg = type.beam ? `${stats.damage.toFixed(1)} DPS / bağ (max ${type.maxLinks})` : (type.flame ? `${stats.damage.toFixed(1)} DPS / hedef` : `${Math.round(stats.damage)}`);
    const rate = type.beam ? 'Sürekli (elektrik bağı)' : (type.flame ? 'Sürekli alev' : `${stats.fireRate.toFixed(2)} / sn`);
    const extra = [];
    if (type.splash) extra.push(`Alan hasarı: ${type.splash}`);
    if (type.slow) extra.push(`Yavaşlatma: %${Math.round(type.slow*100)} (${type.slowDuration}sn)`);
    if (type.damageType === 'arrow') extra.push('Normal hedefe iyi, zırhlıya az');
    if (type.damageType === 'explosive') extra.push('Zırhlıya ekstra güçlü');
    if (type.damageType === 'fire') extra.push('Kalabalık ve tanklara sürekli hasar');
    extra.push(`Hasar türü: ${dmgIcon} ${DMG_NAMES[type.damageType]||''}`);
    const refund = getRefundAmount(t);
    const upCost = getUpgradeCost(t);
    const upLine = stats.lvl >= 3 ? 'Yükseltme: MAX (3/3)' : `Yükseltme: Seviye ${stats.lvl} -> ${stats.lvl+1} (${upCost}g)`;
    tiStats.textContent = `Hasar: ${dmg}\nMenzil: ${Math.round(stats.range)}\nAtış hızı: ${rate}\n${upLine}\n${getUpgradePreview(t)}\nSatış iadesi: ${refund}g\n${extra.join('\n')}`;
    setUpgradeButtons(t); towerInfo.classList.remove('hidden');
  }
  function totalStars(stats){ const n=stats.totalLevel; return n<=0?'':'★'.repeat(Math.min(3,n)); }
  function setUpgradeButtons(t){
    const canUp = !waveInProgress && !gameOver && !levelCleared;
    const lvl = towerLevel(t);
    const cost = getUpgradeCost(t);
    if (lvl >= 3) { upgDamageBtn.textContent = 'Seviye MAX'; upgDamageBtn.disabled = true; }
    else { upgDamageBtn.textContent = `Yükselt (${cost}g) · ${getUpgradePreview(t)}`; upgDamageBtn.disabled = !canUp || money < cost; }
    upgDamageBtn.title = getUpgradePreview(t);
    upgRangeBtn.style.display = 'none';
    upgSpeedBtn.style.display = 'none';
  }
    function hideTowerInfo(){ selectedTower=null; towerInfo.classList.add('hidden'); }
  function updateTowerInfoIfSelected(){ if (selectedTower && towers.includes(selectedTower)) showTowerInfo(selectedTower); else if (selectedTower) hideTowerInfo(); }
  // ---------- Pause / speed ----------
  function setSpeed(s){ gameSpeed=s; [speed1Btn,speed2Btn,speed3Btn].forEach(b=>b.classList.remove('active')); if(s===1)speed1Btn.classList.add('active'); if(s===2)speed2Btn.classList.add('active'); if(s===3)speed3Btn.classList.add('active'); }
  function showPause(){ if (gameOver || levelCleared) return; paused=true; pauseMenu.classList.remove('hidden'); pauseBtn.textContent='Devam'; }
  function hidePause(setFlag=true){ if(setFlag) paused=false; pauseMenu.classList.add('hidden'); pauseBtn.textContent='Duraklat'; }
  function togglePause(){ if (paused) hidePause(); else showPause(); }

  // ---------- Drawing ----------
  function draw() {
    ctx.clearRect(0,0,W,H);
    if (!activeLevel) return;
    drawBackground();
    drawDecorations();
    drawPaths();
    drawDecals();
    drawWaveArrows();
    drawTowers();
    drawEnemies();
    drawProjectiles();
    drawParticles();
    drawFloatTexts();
    drawMovePreview();
    drawHover();
    drawSelectedRange();
    drawTopHint();
  }
  function drawWaveArrows() {
    if (!waveArrows.length) return;
    const t = performance.now()*0.001;
    for (const a of waveArrows) {
      const pulse = 0.5 + 0.5*Math.sin((t + a.phase)*5);
      const alpha = waveInProgress ? Math.max(0, 1 - (t - (a.startTime||t))*0.8) * (0.35 + pulse*0.5) : (0.4 + pulse*0.4);
      if (alpha <= 0.01) continue;
      ctx.save(); ctx.globalAlpha = alpha;
      ctx.translate(a.x, a.y); ctx.rotate(a.angle);
      ctx.fillStyle = '#ff9a7a'; ctx.strokeStyle = 'rgba(255,220,180,0.8)'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(14,0); ctx.lineTo(-6,-8); ctx.lineTo(-2,0); ctx.lineTo(-6,8); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
  }
  function drawBackground() {
    const biome = activeLevel?.biome || 'grass';
    const g = ctx.createLinearGradient(0,0,0,H);
    if (biome === 'stone') { g.addColorStop(0,'#8b867a'); g.addColorStop(0.5,'#777266'); g.addColorStop(1,'#5f5a52'); }
    else { g.addColorStop(0,'#6f8f4b'); g.addColorStop(0.45,'#5f7f3f'); g.addColorStop(1,'#4f6a35'); }
    ctx.fillStyle = g; ctx.fillRect(0,0,W,H);

    // subtle terrain noise (less "gamey blocks")
    ctx.save();
    if (biome === 'stone') {
      ctx.globalAlpha = 0.10;
      for (let i=0;i<120;i++){ const x=(i*97)%W, y=(i*53)%H; ctx.fillStyle = i%2?'#cfc8b8':'#3e3a35'; ctx.beginPath(); ctx.ellipse(x,y,30,14,(i%5)*0.35,0,Math.PI*2); ctx.fill(); }
      ctx.globalAlpha = 0.08; ctx.strokeStyle='#d8d1c2';
      for(let i=0;i<60;i++){ const x=(i*83)%W, y=(i*61)%H; ctx.beginPath(); ctx.moveTo(x,y); ctx.lineTo(x+18,y+8); ctx.lineTo(x+8,y+18); ctx.stroke(); }
    } else {
      ctx.globalAlpha = 0.08;
      for (let i=0;i<160;i++){ const x=(i*89)%W, y=(i*57)%H; ctx.fillStyle = i%3===0?'#dceea8':(i%3===1?'#314d1d':'#8eb061'); ctx.beginPath(); ctx.ellipse(x,y,34,12,(i%7)*0.3,0,Math.PI*2); ctx.fill(); }
      // soft grass blades
      ctx.globalAlpha = 0.10; ctx.strokeStyle = '#cfe28f'; ctx.lineWidth = 1;
      for (let i=0;i<420;i++){ const x=(i*37)%W; const y=(i*29)%H; const h=4+(i%4); ctx.beginPath(); ctx.moveTo(x,y); ctx.quadraticCurveTo(x+1,y-h*0.6,x+2,y-h); ctx.stroke(); }
    }
    ctx.restore();

    // light/shadow for depth
    const light = ctx.createRadialGradient(W*0.25,H*0.2, 60, W*0.25,H*0.2, 520);
    light.addColorStop(0,'rgba(255,255,240,0.10)'); light.addColorStop(1,'rgba(255,255,240,0)');
    ctx.fillStyle = light; ctx.fillRect(0,0,W,H);

    const vg = ctx.createRadialGradient(W*0.5,H*0.5, 140, W*0.5,H*0.5, 680);
    vg.addColorStop(0,'rgba(0,0,0,0)'); vg.addColorStop(1,'rgba(0,0,0,0.30)');
    ctx.fillStyle = vg; ctx.fillRect(0,0,W,H);

    ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 4; ctx.strokeRect(2,2,W-4,H-4);
  }  function drawDecorations() {
    for (const d of decorations) { ctx.save(); ctx.translate(d.x,d.y); ctx.scale(d.s,d.s);
      if (d.type === 'tuft') { ctx.strokeStyle = d.tint>0.5 ? '#7fb05a' : '#6a9a4a'; ctx.lineWidth = 1.8; ctx.lineCap='round'; for (let i=-3;i<=3;i++){ ctx.beginPath(); ctx.moveTo(i*2,4); ctx.quadraticCurveTo(i*2 + i*1.2, -4 - Math.abs(i)*1.5, i*3.2, -8 - Math.abs(i)*1.8); ctx.stroke(); } }
      else if (d.type === 'flower') { ctx.strokeStyle = '#5f8a3d'; ctx.lineWidth=1.5; ctx.beginPath(); ctx.moveTo(0,6); ctx.lineTo(0,-2); ctx.stroke(); const colors=['#ffd76a','#ffb3c7','#fff1a8','#d2b3ff','#ffcf9a']; const c = colors[Math.floor(d.tint*colors.length)%colors.length]; for(let i=0;i<5;i++){ const a=(Math.PI*2/5)*i; ctx.fillStyle=c; ctx.beginPath(); ctx.arc(Math.cos(a)*3,-5+Math.sin(a)*3,2.2,0,Math.PI*2); ctx.fill(); } ctx.fillStyle='#ffe38a'; ctx.beginPath(); ctx.arc(0,-5,1.8,0,Math.PI*2); ctx.fill(); }
      else if (d.type === 'rock') { ctx.fillStyle = d.tint>0.5?'#8a8f98':'#7e848d'; ctx.beginPath(); ctx.moveTo(-16,8); ctx.lineTo(-10,-8); ctx.lineTo(2,-14); ctx.lineTo(16,-4); ctx.lineTo(18,8); ctx.closePath(); ctx.fill(); ctx.strokeStyle='rgba(0,0,0,0.2)'; ctx.lineWidth=1.2; ctx.stroke(); ctx.fillStyle='rgba(255,255,255,0.12)'; ctx.beginPath(); ctx.moveTo(-8,-4); ctx.lineTo(1,-10); ctx.lineTo(8,-2); ctx.lineTo(-2,0); ctx.closePath(); ctx.fill(); }
      else if (d.type === 'pebble') { ctx.fillStyle = d.tint>0.5?'#9aa0a8':'#868d96'; ctx.beginPath(); ctx.ellipse(0,0,7,4,d.r,0,Math.PI*2); ctx.fill(); ctx.strokeStyle='rgba(0,0,0,0.15)'; ctx.stroke(); }
      ctx.restore(); }
  }

  function drawPaths() {
    const lvl = getLevel(); if (!lvl) return;
    for (let pIndex=0; pIndex<lvl.paths.length; pIndex++) {
      const path = lvl.paths[pIndex]; if (path.length<2) continue;
      ctx.save(); ctx.lineCap='round'; ctx.lineJoin='round'; const stone = lvl.biome === 'stone';
      // soft terrain shadow at road edge
      ctx.strokeStyle = 'rgba(20,15,10,0.18)'; ctx.lineWidth = 78; strokePolyline(path);
      ctx.strokeStyle = stone ? '#5a5147' : '#6a4d33'; ctx.lineWidth = 68; strokePolyline(path);
      ctx.strokeStyle = stone ? '#b5a78f' : '#c79a62'; ctx.lineWidth = 50; strokePolyline(path);
      ctx.strokeStyle = stone ? 'rgba(235,228,210,0.18)' : 'rgba(255,236,200,0.16)'; ctx.lineWidth = 18; strokePolyline(path);
      ctx.strokeStyle = 'rgba(0,0,0,0.12)'; ctx.lineWidth = 54; ctx.setLineDash([2,18]); strokePolyline(path); ctx.setLineDash([]);
      ctx.globalAlpha = stone ? 0.18 : 0.10; ctx.strokeStyle = stone ? '#6a6258' : '#8a6a45'; ctx.lineWidth = 2;
      for(let i=0;i<path.length-1;i++){
        const a=path[i], b=path[i+1]; const dx=b.x-a.x, dy=b.y-a.y; const len=Math.hypot(dx,dy)||1; const nx=-dy/len, ny=dx/len;
        for(let s=20;s<len-10;s+=28){
          const px=a.x+dx*(s/len), py=a.y+dy*(s/len);
          ctx.beginPath(); ctx.moveTo(px+nx*8,py+ny*8); ctx.lineTo(px+nx*14,py+ny*14); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(px-nx*10,py-ny*10); ctx.lineTo(px-nx*16,py-ny*16); ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
      ctx.restore();
      const start=path[0], end=path[path.length-1]; drawMarker(start.x,start.y,'#7dff9a', lvl.paths.length>1?`GİRİŞ ${pIndex+1}`:'GİRİŞ'); drawMarker(end.x,end.y,'#ff7d7d', lvl.paths.length>1?`ÇIKIŞ ${pIndex+1}`:'ÇIKIŞ');
    }
  }
    function strokePolyline(path){ ctx.beginPath(); ctx.moveTo(path[0].x,path[0].y); for(let i=1;i<path.length;i++) ctx.lineTo(path[i].x,path[i].y); ctx.stroke(); }
  function drawMarker(x,y,color,label){ ctx.save(); ctx.fillStyle=color; ctx.globalAlpha=0.22; ctx.beginPath(); ctx.arc(x,y,26,0,Math.PI*2); ctx.fill(); ctx.globalAlpha=1; ctx.strokeStyle=color; ctx.lineWidth=2; ctx.beginPath(); ctx.arc(x,y,26,0,Math.PI*2); ctx.stroke(); ctx.fillStyle='#fff'; ctx.font='bold 10px Segoe UI'; ctx.textAlign='center'; ctx.textBaseline='middle'; ctx.fillText(label,x,y); ctx.restore(); }
  function drawDecals() { for (const d of decals) { const a = clamp(d.life/d.maxLife,0,1)*0.35; ctx.save(); ctx.globalAlpha=a; ctx.fillStyle='#2a1a10'; ctx.beginPath(); ctx.arc(d.x,d.y,d.r,0,Math.PI*2); ctx.fill(); ctx.globalAlpha=a*0.6; ctx.strokeStyle='#5a3a22'; ctx.lineWidth=3; ctx.beginPath(); ctx.arc(d.x,d.y,d.r*0.7,0,Math.PI*2); ctx.stroke(); ctx.restore(); } }

  function drawTowers() {
    for (const t of towers) { if (movingTower && movingTower.tower === t) { ctx.save(); ctx.globalAlpha = 0.25; drawTowerAt(t, t.x, t.y, false); ctx.restore(); } else drawTowerAt(t, t.x, t.y, false); }
    for (const t of towers) { const type = TOWER_TYPES.find(tt=>tt.id===t.typeId); if (type && type.beam) drawTeslaBeams(t); }
  }

  function drawTowerAt(t, x, y, ghost) {
    const stats = towerStats(t); const type = stats.type; if (!type) return;
    const lvl = stats.lvl;
    const scale = 1 + lvl * 0.045;
    ctx.save(); if (ghost) ctx.globalAlpha = 0.75;
    ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.beginPath(); ctx.ellipse(x, y + 12, 24*scale, 10*scale, 0, 0, Math.PI*2); ctx.fill();
    ctx.fillStyle = '#4a4f5a'; ctx.strokeStyle = '#222730'; ctx.lineWidth = 2; roundRectPath(x - 22*scale, y - 14*scale, 44*scale, 34*scale, 8*scale); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.08)'; ctx.lineWidth=1; ctx.beginPath(); ctx.moveTo(x-16*scale,y-10*scale); ctx.lineTo(x+16*scale,y-10*scale); ctx.stroke();

    // Level ring: Lv1 bronze, Lv2 silver, Lv3 gold
    if (lvl > 0) {
      const ringColors = ['', '#c98a4b', '#d5dbe3', '#ffd86b'];
      const ringGlow = ['', 'rgba(201,138,75,0.22)', 'rgba(213,219,227,0.26)', 'rgba(255,216,107,0.36)'];
      ctx.save();
      ctx.strokeStyle = ringColors[lvl]; ctx.lineWidth = 2 + lvl*0.5;
      ctx.globalAlpha = 0.9;
      ctx.beginPath(); ctx.arc(x, y, 27*scale, 0, Math.PI*2); ctx.stroke();
      ctx.fillStyle = ringGlow[lvl]; ctx.beginPath(); ctx.arc(x, y, 30*scale, 0, Math.PI*2); ctx.fill();
      if (lvl === 3) {
        ctx.strokeStyle = 'rgba(255,235,150,0.45)'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(x, y, 33*scale, 0, Math.PI*2); ctx.stroke();
      }
      ctx.restore();
    }

    ctx.save(); ctx.translate(x,y); ctx.scale(scale,scale); ctx.translate(-x,-y);
    if (type.id === 'archer') drawArcherTower(x,y,t.angle,t.recoil||0,lvl);
    else if (type.id === 'cannon') drawCannonTower(x,y,t.angle,t.recoil||0,lvl);
    else if (type.id === 'ice') drawIceTower(x,y,t.angle,t.shootPulse||0,lvl);
    else if (type.id === 'sniper') drawSniperTower(x,y,t.angle,t.recoil||0,lvl);
    else if (type.id === 'mortar') drawMortarTower(x,y,t.angle,t.recoil||0,lvl);
    else if (type.id === 'tesla') drawTeslaTower(x,y,t.angle,t.shootPulse||0,(t.links||[]).length,lvl);
    else if (type.id === 'flame') drawFlameTower(x,y,t.angle,t.shootPulse||0,lvl);
    ctx.restore();
    if (lvl > 0) { ctx.fillStyle = ['','#d8a26a','#dde3eb','#ffe388'][lvl]; ctx.font='bold 10px Segoe UI'; ctx.textAlign='center'; ctx.textBaseline='middle'; ctx.fillText(`Lv ${lvl}`, x, y + 27*scale); }
    if (selectedTower === t && !ghost) { ctx.strokeStyle='#fff6a0'; ctx.lineWidth=2; ctx.setLineDash([4,3]); ctx.beginPath(); ctx.arc(x,y,29*scale,0,Math.PI*2); ctx.stroke(); ctx.setLineDash([]); }
    ctx.restore();
  }
    function roundRectPath(x,y,w,h,r){ ctx.beginPath(); ctx.moveTo(x+r,y); ctx.arcTo(x+w,y,x+w,y+h,r); ctx.arcTo(x+w,y+h,x,y+h,r); ctx.arcTo(x,y+h,x,y,r); ctx.arcTo(x,y,x+w,y,r); ctx.closePath(); }

  function drawArcherTower(x,y,angle,recoil,lvl){ ctx.fillStyle='#8b5a2b'; ctx.fillRect(x-5,y-6,10,20); ctx.fillStyle='#6fb36a'; ctx.beginPath(); ctx.arc(x,y-8,7,0,Math.PI*2); ctx.fill(); ctx.strokeStyle='#2f5f2f'; ctx.lineWidth=1.2; ctx.stroke(); ctx.fillStyle='#f2d2b6'; ctx.beginPath(); ctx.arc(x,y-16,4,0,Math.PI*2); ctx.fill(); ctx.save(); ctx.translate(x,y-4); ctx.rotate(angle); const pull=recoil*5; ctx.strokeStyle='#c48a4a'; ctx.lineWidth=3; ctx.beginPath(); ctx.arc(8-pull*0.2,0,14,-Math.PI/2,Math.PI/2); ctx.stroke(); ctx.strokeStyle='#eee'; ctx.lineWidth=1; ctx.beginPath(); ctx.moveTo(8-pull*0.2,-14); ctx.lineTo(2-pull,0); ctx.lineTo(8-pull*0.2,14); ctx.stroke(); if(lvl>=3){ ctx.strokeStyle='#f2e2b8'; ctx.lineWidth=1.8; ctx.beginPath(); ctx.moveTo(-2-pull, -5); ctx.lineTo(22-pull*0.3,-5); ctx.moveTo(-2-pull, 5); ctx.lineTo(22-pull*0.3,5); ctx.stroke(); ctx.fillStyle='#dfe6f0'; ctx.beginPath(); ctx.moveTo(24-pull*0.3,-5); ctx.lineTo(18-pull*0.3,-8); ctx.lineTo(18-pull*0.3,-2); ctx.closePath(); ctx.fill(); ctx.beginPath(); ctx.moveTo(24-pull*0.3,5); ctx.lineTo(18-pull*0.3,2); ctx.lineTo(18-pull*0.3,8); ctx.closePath(); ctx.fill(); } ctx.strokeStyle='#d7c29a'; ctx.lineWidth=2; ctx.beginPath(); ctx.moveTo(-2-pull,0); ctx.lineTo(22-pull*0.3,0); ctx.stroke(); ctx.fillStyle='#cfd8e3'; ctx.beginPath(); ctx.moveTo(24-pull*0.3,0); ctx.lineTo(18-pull*0.3,-3); ctx.lineTo(18-pull*0.3,3); ctx.closePath(); ctx.fill(); ctx.strokeStyle='#fff'; ctx.lineWidth=1.2; ctx.beginPath(); ctx.moveTo(-10-pull,0); ctx.lineTo(-14-pull,-3); ctx.moveTo(-10-pull,0); ctx.lineTo(-14-pull,3); ctx.stroke(); ctx.restore(); }
  function drawCannonTower(x,y,angle,recoil,lvl){
    const kick=recoil*4;
    // wooden base
    ctx.fillStyle='#6a4a2d'; roundRectPath(x-18,y+2,36,14,5); ctx.fill(); ctx.strokeStyle='#3a2614'; ctx.lineWidth=1.4; ctx.stroke();
    // wheels
    ctx.fillStyle='#5a3a1f';
    ctx.beginPath(); ctx.arc(x-14,y+12,7,0,Math.PI*2); ctx.fill();
    ctx.beginPath(); ctx.arc(x+14,y+12,7,0,Math.PI*2); ctx.fill();
    ctx.strokeStyle='#2d1b0e'; ctx.lineWidth=1.5;
    ctx.beginPath(); ctx.arc(x-14,y+12,7,0,Math.PI*2); ctx.stroke();
    ctx.beginPath(); ctx.arc(x+14,y+12,7,0,Math.PI*2); ctx.stroke();
    ctx.fillStyle='#8a6a45'; ctx.beginPath(); ctx.arc(x-14,y+12,2.5,0,Math.PI*2); ctx.fill(); ctx.beginPath(); ctx.arc(x+14,y+12,2.5,0,Math.PI*2); ctx.fill();
    // pivot
    ctx.fillStyle='#7b838f'; ctx.beginPath(); ctx.arc(x,y+1,6,0,Math.PI*2); ctx.fill(); ctx.strokeStyle='#3f4650'; ctx.stroke();
    // barrel
    ctx.save(); ctx.translate(x,y-2); ctx.rotate(angle); ctx.translate(-kick,0);
    const grad = ctx.createLinearGradient(0,-10,0,10); grad.addColorStop(0,'#8a929d'); grad.addColorStop(0.5,'#5a616b'); grad.addColorStop(1,'#3f4650');
    const bw = lvl>=3 ? 44 : (lvl===2 ? 38 : 34); const bh = lvl>=3 ? 22 : (lvl===2 ? 20 : 18); ctx.fillStyle=grad; ctx.strokeStyle='#2f353d'; ctx.lineWidth=1.8; roundRectPath(-4,-bh/2,bw,bh,6); ctx.fill(); ctx.stroke();
    // barrel bands
    ctx.fillStyle='#4a515a'; ctx.fillRect(8,-10,3,20); ctx.fillRect(22,-10,4,20);
    // muzzle
    ctx.fillStyle='#4c545e'; ctx.fillRect(28+(bw-34),-bh/2-1,7,bh+2); ctx.strokeRect(28+(bw-34),-bh/2-1,7,bh+2);
    // breech
    ctx.fillStyle='#59616c'; ctx.beginPath(); ctx.arc(-2,0,10,0,Math.PI*2); ctx.fill(); ctx.stroke();
    ctx.fillStyle='#7f8792'; ctx.beginPath(); ctx.arc(-3,-2,4,0,Math.PI*2); ctx.fill();
    if(recoil>0.1){
      ctx.fillStyle=`rgba(255,210,120,${recoil*0.55})`; ctx.beginPath(); ctx.arc(36,0,6+recoil*5,0,Math.PI*2); ctx.fill();
      ctx.fillStyle=`rgba(120,120,120,${recoil*0.35})`; ctx.beginPath(); ctx.arc(40,-2,4+recoil*4,0,Math.PI*2); ctx.fill();
    }
    ctx.restore();
  }  function drawIceTower(x,y,angle,pulse,lvl){ ctx.fillStyle='#9be7ff'; ctx.strokeStyle='#4fa7c7'; ctx.lineWidth=2; ctx.beginPath(); ctx.moveTo(x,y-22); ctx.lineTo(x+14,y-2); ctx.lineTo(x+8,y+16); ctx.lineTo(x-8,y+16); ctx.lineTo(x-14,y-2); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.fillStyle='#d8f7ff'; ctx.beginPath(); ctx.moveTo(x,y-14-(lvl>=3?3:0)); ctx.lineTo(x+7+(lvl>=3?2:0),y-2); ctx.lineTo(x,y+10); ctx.lineTo(x-7-(lvl>=3?2:0),y-2); ctx.closePath(); ctx.fill(); if(lvl>=3){ ctx.fillStyle='#ecfdff'; ctx.beginPath(); ctx.moveTo(x-10,y-8); ctx.lineTo(x-16,y-2); ctx.lineTo(x-8,y+4); ctx.closePath(); ctx.fill(); ctx.beginPath(); ctx.moveTo(x+10,y-8); ctx.lineTo(x+16,y-2); ctx.lineTo(x+8,y+4); ctx.closePath(); ctx.fill(); } if(pulse>0.05){ ctx.fillStyle=`rgba(180,245,255,${pulse*0.35})`; ctx.beginPath(); ctx.arc(x,y-6,16,0,Math.PI*2); ctx.fill(); } ctx.save(); ctx.translate(x,y-4); ctx.rotate(angle); ctx.fillStyle='#bff2ff'; ctx.beginPath(); ctx.moveTo(20,0); ctx.lineTo(6,-5); ctx.lineTo(6,5); ctx.closePath(); ctx.fill(); ctx.restore(); }
  function drawSniperTower(x,y,angle,recoil,lvl){ const kick=recoil*5; ctx.strokeStyle='#6b6f78'; ctx.lineWidth=3; ctx.beginPath(); ctx.moveTo(x,y-4); ctx.lineTo(x-14,y+16); ctx.stroke(); ctx.beginPath(); ctx.moveTo(x,y-4); ctx.lineTo(x+14,y+16); ctx.stroke(); ctx.beginPath(); ctx.moveTo(x,y-4); ctx.lineTo(x,y+16); ctx.stroke(); ctx.save(); ctx.translate(x,y-8); ctx.rotate(angle); ctx.translate(-kick,0); ctx.fillStyle='#7b5fa0'; ctx.strokeStyle='#3e2d57'; ctx.lineWidth=2; roundRectPath(-6,-6,34,10,3); ctx.fill(); ctx.stroke(); ctx.fillStyle='#8d90a0'; ctx.fillRect(10,-3,lvl>=3?40:30,6); if(lvl>=3){ ctx.fillStyle='#aeb2bd'; ctx.fillRect(46,-2,4,4); } ctx.fillStyle='#5a6ad8'; ctx.fillRect(2,-10,lvl>=3?18:14,4); if(lvl>=3){ ctx.strokeStyle='#9fd8ff'; ctx.lineWidth=1; ctx.beginPath(); ctx.arc(34,-8,4,0,Math.PI*2); ctx.stroke(); ctx.beginPath(); ctx.moveTo(30,-8); ctx.lineTo(38,-8); ctx.moveTo(34,-12); ctx.lineTo(34,-4); ctx.stroke(); } ctx.fillStyle='#d7d9e2'; ctx.beginPath(); ctx.moveTo(42,0); ctx.lineTo(34,-3); ctx.lineTo(34,3); ctx.closePath(); ctx.fill(); if(recoil>0.1){ ctx.fillStyle=`rgba(220,210,255,${recoil*0.4})`; ctx.beginPath(); ctx.arc(44,0,4+recoil*3,0,Math.PI*2); ctx.fill(); } ctx.restore(); }
  function drawMortarTower(x,y,angle,recoil,lvl){
    const kick=recoil*3;
    // ground plate
    ctx.fillStyle='#5f4a36'; ctx.beginPath(); ctx.ellipse(x,y+10,20,9,0,0,Math.PI*2); ctx.fill();
    ctx.strokeStyle='#3a2a1a'; ctx.lineWidth=1.4; ctx.stroke();
    // support legs
    ctx.strokeStyle='#6a5a48'; ctx.lineWidth=3.2; ctx.lineCap='round';
    ctx.beginPath(); ctx.moveTo(x-8,y+2); ctx.lineTo(x-16,y+16); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x+8,y+2); ctx.lineTo(x+16,y+16); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x,y+4); ctx.lineTo(x,y+17); ctx.stroke();
    // turntable
    ctx.fillStyle='#7a6a58'; ctx.beginPath(); ctx.ellipse(x,y+4,12,6,0,0,Math.PI*2); ctx.fill();
    ctx.strokeStyle='#4a3d31'; ctx.lineWidth=1.2; ctx.stroke();
    // barrel (angled mortar tube)
    ctx.save(); ctx.translate(x,y-1); ctx.rotate(angle - Math.PI/2*0.38); ctx.translate(0,kick);
    const body = ctx.createLinearGradient(-12,0,12,0); body.addColorStop(0,'#6b5845'); body.addColorStop(0.5,'#9a8468'); body.addColorStop(1,'#5a4938');
    ctx.fillStyle=body; ctx.strokeStyle='#3f3125'; ctx.lineWidth=1.8;
    const mw = lvl>=3 ? 28 : 22; roundRectPath(-mw/2,-20,mw,34,7); ctx.fill(); ctx.stroke();
    // reinforcement rings
    ctx.strokeStyle='#4a3d2f'; ctx.lineWidth=1.4;
    ctx.beginPath(); ctx.moveTo(-10,-8); ctx.lineTo(10,-8); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-10,4); ctx.lineTo(10,4); ctx.stroke();
    // muzzle rim
    ctx.fillStyle='#7d6a56'; ctx.beginPath(); ctx.ellipse(0,-20,mw/2,4.5,0,0,Math.PI*2); ctx.fill(); ctx.strokeStyle='#3f3125'; ctx.stroke();
    ctx.fillStyle='#2f2a26'; ctx.beginPath(); ctx.ellipse(0,-20,mw/2-3.5,3,0,0,Math.PI*2); ctx.fill();
    // breech knob
    ctx.fillStyle='#6f6256'; ctx.beginPath(); ctx.arc(0,14,4,0,Math.PI*2); ctx.fill(); ctx.stroke();
    if(recoil>0.1){
      ctx.fillStyle=`rgba(255,190,100,${recoil*0.45})`; ctx.beginPath(); ctx.ellipse(0,-26,9,5,0,0,Math.PI*2); ctx.fill();
      ctx.fillStyle=`rgba(90,90,90,${recoil*0.25})`; ctx.beginPath(); ctx.ellipse(-2,-30,5+recoil*3,3+recoil*2,0,0,Math.PI*2); ctx.fill();
    }
    ctx.restore();
    // front shield
    ctx.fillStyle='#7b6a57'; ctx.beginPath(); ctx.moveTo(x-12,y-2); ctx.lineTo(x+12,y-2); ctx.lineTo(x+9,y+8); ctx.lineTo(x-9,y+8); ctx.closePath(); ctx.fill();
    ctx.strokeStyle='#3f3328'; ctx.lineWidth=1.2; ctx.stroke();
  }  function drawTeslaTower(x,y,angle,pulse,linkCount,lvl){
    const glow=0.5+pulse*0.5;
    // base platform
    ctx.fillStyle='#6a5a3a'; roundRectPath(x-14,y+2,28,14,5); ctx.fill(); ctx.strokeStyle='#3f3523'; ctx.lineWidth=1.4; ctx.stroke();
    // metal legs
    ctx.strokeStyle='#7b838c'; ctx.lineWidth=2.2;
    ctx.beginPath(); ctx.moveTo(x-8,y+2); ctx.lineTo(x-4,y-8); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x+8,y+2); ctx.lineTo(x+4,y-8); ctx.stroke();
    // coil body
    const coilGrad = ctx.createLinearGradient(x-10,y-18,x+10,y+6); coilGrad.addColorStop(0,'#aeb7c2'); coilGrad.addColorStop(0.5,'#7a838d'); coilGrad.addColorStop(1,'#5a636d');
    ctx.fillStyle=coilGrad; ctx.strokeStyle='#404852'; ctx.lineWidth=1.8; roundRectPath(x-10,y-16,20,24,6); ctx.fill(); ctx.stroke();
    // copper coils
    ctx.strokeStyle='#d6a85a'; ctx.lineWidth=2.2;
    for(let i=0;i<(lvl>=3?5:4);i++){ ctx.beginPath(); ctx.ellipse(x,y-12+i*5,(lvl>=3?12:11),3.2,0,0,Math.PI*2); ctx.stroke(); }
    if(lvl>=3){ ctx.strokeStyle='#ffe58a'; ctx.lineWidth=1.4; for(let i=0;i<3;i++){ ctx.beginPath(); ctx.ellipse(x,y-14+i*5,13,3.6,0,0,Math.PI*2); ctx.stroke(); } }
    // top insulator ring
    ctx.fillStyle='#8a6a45'; ctx.beginPath(); ctx.ellipse(x,y-18,10,4,0,0,Math.PI*2); ctx.fill(); ctx.strokeStyle='#4a3a24'; ctx.stroke();
    // capacitor rods
    ctx.strokeStyle='#9aa3ad'; ctx.lineWidth=2;
    const rodCount = lvl>=3 ? 5 : 3;
    for(let i=0;i<rodCount;i++){ const k=i-(rodCount-1)/2; ctx.beginPath(); ctx.moveTo(x+k*5,y-20); ctx.lineTo(x+k*9,y-30-Math.abs(k)*1.5); ctx.stroke(); ctx.fillStyle='#cfd6df'; ctx.beginPath(); ctx.arc(x+k*9,y-30-Math.abs(k)*1.5,2.2,0,Math.PI*2); ctx.fill(); }
    // glowing orb
    ctx.fillStyle=`rgba(120,210,255,${0.18+glow*0.18})`; ctx.beginPath(); ctx.arc(x,y-24,18,0,Math.PI*2); ctx.fill();
    ctx.fillStyle=`rgba(255,245,150,${0.22+glow*0.25})`; ctx.beginPath(); ctx.arc(x,y-24,12,0,Math.PI*2); ctx.fill();
    const orb = ctx.createRadialGradient(x-3,y-27,2,x,y-24,9); orb.addColorStop(0,'#ffffff'); orb.addColorStop(0.4,'#fff08a'); orb.addColorStop(1,'#7fd8ff');
    ctx.fillStyle=orb; ctx.beginPath(); ctx.arc(x,y-24,lvl>=3?10:8,0,Math.PI*2); ctx.fill(); ctx.strokeStyle='#fff8bf'; ctx.lineWidth=1.4; ctx.stroke();
    // electric sparks
    if(linkCount>0 || pulse>0.2){
      ctx.strokeStyle='rgba(190,245,255,0.95)'; ctx.lineWidth=1.5;
      for(let i=0;i<4;i++){
        const a=(performance.now()*0.012+i*1.57);
        const r1=7,r2=15+Math.sin(performance.now()*0.02+i)*3;
        ctx.beginPath(); ctx.moveTo(x+Math.cos(a)*r1,y-24+Math.sin(a)*r1); ctx.lineTo(x+Math.cos(a+0.35)*r2,y-24+Math.sin(a+0.35)*r2); ctx.stroke();
      }
    }
  }  function drawFlameTower(x,y,angle,pulse,lvl){
    // stone hearth base
    ctx.fillStyle='#5a4a3c'; roundRectPath(x-15,y+2,30,13,5); ctx.fill(); ctx.strokeStyle='#35281f'; ctx.lineWidth=1.4; ctx.stroke();
    // iron brazier bowl
    ctx.fillStyle='#4a4e55'; ctx.beginPath(); ctx.moveTo(x-13,y-4); ctx.lineTo(x+13,y-4); ctx.lineTo(x+9,y+7); ctx.lineTo(x-9,y+7); ctx.closePath(); ctx.fill(); ctx.strokeStyle='#2c3036'; ctx.stroke();
    // nozzle
    ctx.save(); ctx.translate(x,y-6); ctx.rotate(angle);
    ctx.fillStyle='#6e737b'; ctx.strokeStyle='#34383e'; ctx.lineWidth=1.5; roundRectPath(-2,-5,lvl>=3?24:18,10,3); ctx.fill(); ctx.stroke();
    ctx.fillStyle='#3f444b'; ctx.fillRect(lvl>=3?20:14,-6,4,12);
    ctx.restore();
    // flame
    const f = 0.5 + pulse*0.5;
    ctx.fillStyle=`rgba(255,110,40,${0.25+f*0.25})`; ctx.beginPath(); ctx.arc(x,y-12,16*f,0,Math.PI*2); ctx.fill();
    ctx.fillStyle='#ff6b2a'; ctx.beginPath(); ctx.moveTo(x-6-(lvl>=3?2:0),y-6); ctx.quadraticCurveTo(x-9-(lvl>=3?2:0),y-18,x,y-26-4*pulse-(lvl>=3?4:0)); ctx.quadraticCurveTo(x+9+(lvl>=3?2:0),y-18,x+6+(lvl>=3?2:0),y-6); ctx.closePath(); ctx.fill();
    ctx.fillStyle='#ffd15a'; ctx.beginPath(); ctx.moveTo(x-3,y-6); ctx.quadraticCurveTo(x-4,y-15,x,y-19-3*pulse); ctx.quadraticCurveTo(x+4,y-15,x+3,y-6); ctx.closePath(); ctx.fill();
    if (pulse > 0.2) {
      ctx.save(); ctx.translate(x,y-6); ctx.rotate(angle);
      const fr = statsFlameRange(lvl);
      const grad = ctx.createLinearGradient(10,0,fr,0);
      grad.addColorStop(0,`rgba(255,200,80,${0.35*pulse})`); grad.addColorStop(1,'rgba(255,80,30,0)');
      ctx.fillStyle = grad; ctx.beginPath(); ctx.moveTo(8,0); ctx.lineTo(fr, -0.45*fr); ctx.lineTo(fr, 0.45*fr); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
  }
  function statsFlameRange(lvl){ return 105 * (1 + lvl*0.08); }
    function drawTeslaBeams(t){ const links=t.links||[]; if(!links.length) return; ctx.save(); for(const e of links){ if(!enemies.includes(e)) continue; const x1=t.x,y1=t.y-20,x2=e.x,y2=e.y; const segments=8; const dx=(x2-x1)/segments, dy=(y2-y1)/segments; ctx.strokeStyle='rgba(120,200,255,0.25)'; ctx.lineWidth=5; ctx.beginPath(); ctx.moveTo(x1,y1); for(let i=1;i<segments;i++){ ctx.lineTo(x1+dx*i+rand(-5,5), y1+dy*i+rand(-5,5)); } ctx.lineTo(x2,y2); ctx.stroke(); ctx.strokeStyle='rgba(255,255,170,0.95)'; ctx.lineWidth=2; ctx.beginPath(); ctx.moveTo(x1,y1); for(let i=1;i<segments;i++){ ctx.lineTo(x1+dx*i+rand(-7,7), y1+dy*i+rand(-7,7)); } ctx.lineTo(x2,y2); ctx.stroke(); ctx.strokeStyle='rgba(180,240,255,0.9)'; ctx.lineWidth=1; ctx.beginPath(); ctx.moveTo(x1,y1); for(let i=1;i<segments;i++){ ctx.lineTo(x1+dx*i+rand(-3,3), y1+dy*i+rand(-3,3)); } ctx.lineTo(x2,y2); ctx.stroke(); } ctx.restore(); }

  function drawEnemies() {
    for (const e of enemies) {
      ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.beginPath(); ctx.ellipse(e.x, e.y + e.radius + 2, e.radius * 0.9, e.radius * 0.45, 0, 0, Math.PI*2); ctx.fill();
      const grad = ctx.createRadialGradient(e.x - e.radius*0.3, e.y - e.radius*0.3, 2, e.x, e.y, e.radius); grad.addColorStop(0, e.glow || '#ff9a9a'); grad.addColorStop(1, e.color || '#d93636');
      ctx.fillStyle = grad; ctx.beginPath(); ctx.arc(e.x, e.y, e.radius, 0, Math.PI*2); ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 2; ctx.stroke();
      if (e.type === 'armored') { ctx.strokeStyle = '#d6d0c8'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(e.x, e.y, e.radius*0.55, -Math.PI*0.7, Math.PI*0.7); ctx.stroke(); ctx.beginPath(); ctx.moveTo(e.x - e.radius*0.2, e.y - e.radius*0.6); ctx.lineTo(e.x - e.radius*0.2, e.y + e.radius*0.6); ctx.stroke(); ctx.beginPath(); ctx.moveTo(e.x + e.radius*0.25, e.y - e.radius*0.5); ctx.lineTo(e.x + e.radius*0.25, e.y + e.radius*0.5); ctx.stroke(); }
      else if (e.type === 'fast') { ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(e.x-6,e.y-4); ctx.lineTo(e.x+2,e.y); ctx.lineTo(e.x-6,e.y+4); ctx.stroke(); ctx.beginPath(); ctx.moveTo(e.x+1,e.y-4); ctx.lineTo(e.x+9,e.y); ctx.lineTo(e.x+1,e.y+4); ctx.stroke(); }
      else if (e.type === 'tank') { ctx.strokeStyle = 'rgba(40,10,10,0.6)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(e.x-e.radius*0.6, e.y); ctx.lineTo(e.x+e.radius*0.6, e.y); ctx.stroke(); ctx.beginPath(); ctx.moveTo(e.x, e.y-e.radius*0.6); ctx.lineTo(e.x, e.y+e.radius*0.6); ctx.stroke(); }
      else if (e.type === 'splitter' && !e.isMini) { ctx.strokeStyle = 'rgba(255,220,255,0.8)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(e.x-4, e.y-2, 4, 0, Math.PI*2); ctx.stroke(); ctx.beginPath(); ctx.arc(e.x+4, e.y+3, 4, 0, Math.PI*2); ctx.stroke(); }
      else if (e.boss) { ctx.strokeStyle = '#ffd36a'; ctx.lineWidth = 2.5; ctx.beginPath(); for (let i=0;i<5;i++){ const a = -Math.PI/2 + i*(Math.PI*2/5); const r = e.radius*0.45; const px = e.x + Math.cos(a)*r; const py = e.y + Math.sin(a)*r; if(i===0) ctx.moveTo(px,py); else ctx.lineTo(px,py);} ctx.closePath(); ctx.stroke(); }
      if (e.slowTimer > 0) { ctx.strokeStyle = '#8fe9ff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(e.x, e.y, e.radius + 3, 0, Math.PI*2); ctx.stroke(); }
      const barW = e.boss ? 46 : 28; const barH = e.boss ? 6 : 5; const px = e.x - barW/2; const py = e.y - e.radius - (e.boss ? 16 : 12);
      ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(px-1, py-1, barW+2, barH+2);
      const ratio = clamp(e.hp / e.maxHp, 0, 1); ctx.fillStyle = ratio > 0.5 ? '#6ee06e' : (ratio > 0.25 ? '#f2c94c' : '#ff6b6b'); ctx.fillRect(px, py, barW * ratio, barH);
      if (e.boss && e.maxShield > 0) { const sRatio = clamp(e.shield / e.maxShield, 0, 1); ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(px-1, py-8, barW+2, 4); ctx.fillStyle = '#7fd8ff'; ctx.fillRect(px, py-7, barW * sRatio, 2.5); }
      if (e.boss) { ctx.fillStyle = '#ffd8d8'; ctx.font = 'bold 10px Segoe UI'; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom'; ctx.fillText('BOSS', e.x, py - 8); }
    }
  }

  function drawProjectiles() {
    for (const p of projectiles) {
      if (p.trail && p.trail.length > 1) { ctx.save(); for (let i=0;i<p.trail.length;i++){ const t=p.trail[i]; const a=clamp(t.life/0.18,0,1)*0.25; ctx.fillStyle = p.kind==='ice'?`rgba(180,240,255,${a})`:(p.kind==='cannonball'||p.kind==='mortar'?`rgba(90,82,76,${a})`:`rgba(255,255,220,${a})`); ctx.beginPath(); ctx.arc(t.x,t.y,(p.radius||3)*0.6,0,Math.PI*2); ctx.fill(); } ctx.restore(); }
      // projectile ground shadow (especially mortar arc)
      if (p.arc) {
        const h = Math.max(0, p.y - (p.sy + (p.ty-p.sy)*clamp(p.t,0,1)));
        ctx.save(); ctx.fillStyle = `rgba(0,0,0,${clamp(0.25 - h*0.001,0.05,0.25)})`; ctx.beginPath(); ctx.ellipse(p.x, p.sy+(p.ty-p.sy)*clamp(p.t,0,1), 7*(1+h/250), 3.5*(1+h/250), 0,0,Math.PI*2); ctx.fill(); ctx.restore();
      }
      ctx.save();
      if (p.kind === 'arrow') {
        ctx.translate(p.x,p.y); ctx.rotate(p.angle);
        ctx.strokeStyle='rgba(255,250,210,0.35)'; ctx.lineWidth=1; ctx.beginPath(); ctx.moveTo(-22,0); ctx.lineTo(-8,0); ctx.stroke();
        ctx.strokeStyle='#ead9a8'; ctx.lineWidth=2.5; ctx.beginPath(); ctx.moveTo(-10,0); ctx.lineTo(10,0); ctx.stroke();
        ctx.fillStyle='#dce3ee'; ctx.beginPath(); ctx.moveTo(12,0); ctx.lineTo(6,-3); ctx.lineTo(6,3); ctx.closePath(); ctx.fill();
        ctx.strokeStyle='#fff'; ctx.lineWidth=1.2; ctx.beginPath(); ctx.moveTo(-10,0); ctx.lineTo(-14,-3); ctx.moveTo(-10,0); ctx.lineTo(-14,3); ctx.stroke();
      }
      else if (p.kind === 'cannonball' || p.kind === 'mortar') {
        ctx.fillStyle='rgba(0,0,0,0.22)'; ctx.beginPath(); ctx.arc(p.x+2,p.y+3,p.radius,0,Math.PI*2); ctx.fill();
        const grad=ctx.createRadialGradient(p.x-2,p.y-2,1,p.x,p.y,p.radius); grad.addColorStop(0,'#8a8f98'); grad.addColorStop(1,'#2f343d');
        ctx.fillStyle=grad; ctx.beginPath(); ctx.arc(p.x,p.y,p.radius,0,Math.PI*2); ctx.fill(); ctx.strokeStyle='#111'; ctx.lineWidth=1; ctx.stroke();
        if(p.kind==='mortar'){ ctx.strokeStyle='rgba(255,150,70,0.75)'; ctx.lineWidth=1.6; ctx.beginPath(); ctx.moveTo(p.x-Math.cos(p.angle)*10,p.y-Math.sin(p.angle)*10); ctx.lineTo(p.x,p.y); ctx.stroke(); }
      }
      else if (p.kind === 'ice') { ctx.translate(p.x,p.y); ctx.rotate(p.angle); ctx.fillStyle='#bff4ff'; ctx.strokeStyle='#7fd9f2'; ctx.lineWidth=1.5; ctx.beginPath(); ctx.moveTo(12,0); ctx.lineTo(2,-5); ctx.lineTo(-10,0); ctx.lineTo(2,5); ctx.closePath(); ctx.fill(); ctx.stroke(); }
      else if (p.kind === 'bolt') { ctx.translate(p.x,p.y); ctx.rotate(p.angle); ctx.strokeStyle='rgba(225,210,255,0.4)'; ctx.lineWidth=1.2; ctx.beginPath(); ctx.moveTo(-26,0); ctx.lineTo(-12,0); ctx.stroke(); ctx.strokeStyle='#e6dbff'; ctx.lineWidth=3; ctx.beginPath(); ctx.moveTo(-14,0); ctx.lineTo(14,0); ctx.stroke(); ctx.fillStyle='#fff'; ctx.beginPath(); ctx.moveTo(16,0); ctx.lineTo(9,-4); ctx.lineTo(9,4); ctx.closePath(); ctx.fill(); }
      else { ctx.fillStyle=p.color; ctx.beginPath(); ctx.arc(p.x,p.y,p.radius||4,0,Math.PI*2); ctx.fill(); }
      ctx.restore();
    }
  }
    function drawParticles() { for (const p of particles) { const a = clamp(p.life / (p.maxLife || 0.8), 0, 1); ctx.globalAlpha = a; if (p.color === 'ring') { ctx.strokeStyle = `rgba(255,210,120,${a})`; ctx.lineWidth = 3 * a; const r = p.r * (1.1 - a*0.3); ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(4, r), 0, Math.PI*2); ctx.stroke(); } else { ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, p.r || 2, 0, Math.PI*2); ctx.fill(); } } ctx.globalAlpha = 1; }
  function drawFloatTexts() { for (const f of floatTexts) { const a = clamp(f.life / 0.9, 0, 1); ctx.globalAlpha = a; ctx.fillStyle = f.color || '#fff'; ctx.font = 'bold 12px Segoe UI'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(f.text, f.x, f.y); } ctx.globalAlpha = 1; }

  function drawHover() { if (!hoverPos || !dragTypeId) return; const type = TOWER_TYPES.find(t => t.id === dragTypeId); if (!type) return; const check = canPlaceTower(dragTypeId, hoverPos.x, hoverPos.y, null); const ok = check.ok; ctx.save(); ctx.globalAlpha = 0.18; ctx.fillStyle = ok ? '#9dffad' : '#ff8f8f'; ctx.beginPath(); ctx.arc(hoverPos.x, hoverPos.y, type.range, 0, Math.PI*2); ctx.fill(); ctx.globalAlpha = 0.8; ctx.strokeStyle = ok ? '#9dffad' : '#ff8f8f'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(hoverPos.x, hoverPos.y, type.range, 0, Math.PI*2); ctx.stroke(); const fakeTower = { typeId: type.id, angle: 0, recoil:0, shootPulse:0, links:[], level:0 }; drawTowerAt(fakeTower, hoverPos.x, hoverPos.y, true); if (!ok) { ctx.globalAlpha=1; ctx.fillStyle='rgba(0,0,0,0.75)'; const msg=check.reason; ctx.font='12px Segoe UI'; const w=ctx.measureText(msg).width+14; ctx.fillRect(hoverPos.x-w/2, hoverPos.y-48, w, 22); ctx.fillStyle='#ffd2d2'; ctx.textAlign='center'; ctx.textBaseline='middle'; ctx.fillText(msg, hoverPos.x, hoverPos.y-37); } ctx.restore(); }  function drawMovePreview() { if (!movingTower) return; const t=movingTower.tower; const type=TOWER_TYPES.find(tt=>tt.id===t.typeId); if(!type) return; const pos=hoverPos||{x:t.x,y:t.y}; const check=canPlaceTower(t.typeId,pos.x,pos.y,t); const ok=check.ok; ctx.save(); ctx.globalAlpha=0.15; ctx.fillStyle=ok?'#9dffad':'#ff8f8f'; ctx.beginPath(); ctx.arc(pos.x,pos.y,towerStats(t).range,0,Math.PI*2); ctx.fill(); ctx.globalAlpha=0.9; ctx.strokeStyle=ok?'#9dffad':'#ff8f8f'; ctx.lineWidth=2; ctx.beginPath(); ctx.arc(pos.x,pos.y,towerStats(t).range,0,Math.PI*2); ctx.stroke(); drawTowerAt(t,pos.x,pos.y,true); ctx.globalAlpha=1; ctx.fillStyle='rgba(0,0,0,0.7)'; const msg=ok?'Bırak: taşı | Sağ tık: iptal':check.reason; ctx.font='12px Segoe UI'; const w=ctx.measureText(msg).width+14; ctx.fillRect(pos.x-w/2,pos.y-52,w,22); ctx.fillStyle=ok?'#eaffea':'#ffd2d2'; ctx.textAlign='center'; ctx.textBaseline='middle'; ctx.fillText(msg,pos.x,pos.y-41); ctx.restore(); }
  function drawSelectedRange() { if (!selectedTower || !towers.includes(selectedTower)) return; if (movingTower && movingTower.tower === selectedTower) return; const t=selectedTower; const stats=towerStats(t); ctx.save(); ctx.globalAlpha=0.12; ctx.fillStyle=stats.type.color; ctx.beginPath(); ctx.arc(t.x,t.y,stats.range,0,Math.PI*2); ctx.fill(); ctx.globalAlpha=0.7; ctx.strokeStyle=stats.type.color; ctx.lineWidth=2; ctx.setLineDash([6,4]); ctx.beginPath(); ctx.arc(t.x,t.y,stats.range,0,Math.PI*2); ctx.stroke(); ctx.setLineDash([]); ctx.restore(); }
  function drawTopHint() { const lvl=getLevel(); if(!lvl) return; ctx.save(); ctx.fillStyle='rgba(0,0,0,0.35)'; ctx.fillRect(10,10,620,28); ctx.fillStyle='#f2f5fb'; ctx.font='bold 13px Segoe UI'; ctx.textAlign='left'; ctx.textBaseline='middle'; const refundInfo = (waveIndex===0) ? 'İlk dalga: tam iade/taşıma' : 'Satış: %70 iade'; const speedLabel = paused ? 'DURAKLATILDI' : `Hız x${gameSpeed}`; ctx.fillText(`${lvl.name}  |  ${refundInfo}  |  +2g/ölüm  |  Mükemmel dalga bonusu  |  ${speedLabel}`, 18, 24); ctx.restore(); }

  // ---------- Input / interaction ----------
  function cancelMove() { if (movingTower) { movingTower.tower.x = movingTower.origX; movingTower.tower.y = movingTower.origY; movingTower = null; moveOrigin = null; } }
  function commitMove(pos) { if (!movingTower) return false; const t=movingTower.tower; const check=canPlaceTower(t.typeId,pos.x,pos.y,t); if (check.ok) { t.x=pos.x; t.y=pos.y; spawnParticles(t.x,t.y,'#9dffad',6); movingTower=null; moveOrigin=null; sfxPlace(); updateTowerInfoIfSelected(); return true; } cancelMove(); return false; }

  canvas.addEventListener('dragover', (e) => { e.preventDefault(); hoverPos = getCanvasPos(e); });
  canvas.addEventListener('dragleave', () => { if (!movingTower) hoverPos = null; });
  canvas.addEventListener('drop', (e) => { e.preventDefault(); const pos = getCanvasPos(e); const typeId = e.dataTransfer.getData('text/plain') || dragTypeId; if (typeId) placeTower(typeId, pos.x, pos.y); hoverPos=null; dragTypeId=null; document.querySelectorAll('.card').forEach(c=>c.style.outline=''); });
  canvas.addEventListener('mousemove', (e) => { const pos=getCanvasPos(e); if (dragTypeId || movingTower) hoverPos = pos; else hoverPos = null; });
  canvas.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return; resumeAudio(); startMusic(bossActive()?'boss':'battle');
    if (dragTypeId) return; if (waveInProgress || gameOver || levelCleared) return;
    const pos=getCanvasPos(e); const t=towerAt(pos.x,pos.y);
    if (t) { movingTower={tower:t, origX:t.x, origY:t.y}; moveOrigin=pos; hoverPos=pos; suppressNextClick=true; showTowerInfo(t); }
  });
  window.addEventListener('mousemove', (e) => { if (!movingTower) return; hoverPos = getCanvasPos(e); });
  window.addEventListener('mouseup', (e) => { if (e.button !== 0) return; if (!movingTower) return; const pos=getCanvasPos(e); const dx=pos.x-(moveOrigin?moveOrigin.x:pos.x); const dy=pos.y-(moveOrigin?moveOrigin.y:pos.y); const movedDist=Math.hypot(dx,dy); if (movedDist < 5) { cancelMove(); suppressNextClick=true; return; } commitMove(pos); });
  canvas.addEventListener('click', (e) => {
    if (suppressNextClick) { suppressNextClick=false; return; } if (movingTower) return;
    const pos=getCanvasPos(e);
    if (dragTypeId) { const placed = placeTower(dragTypeId, pos.x, pos.y); if (placed) { const type=TOWER_TYPES.find(t=>t.id===dragTypeId); if(!type || money < type.cost){ dragTypeId=null; document.querySelectorAll('.card').forEach(c=>c.style.outline=''); } } return; }
    const t=towerAt(pos.x,pos.y); if (t) showTowerInfo(t); else hideTowerInfo();
  });
  canvas.addEventListener('contextmenu', (e) => { e.preventDefault(); if (movingTower) { cancelMove(); return; } const pos=getCanvasPos(e); sellTowerAt(pos.x,pos.y); });

  // ---------- Buttons / UI events ----------
  document.getElementById('playBtn').addEventListener('click', () => { sfxClick(); showLevelScreen(); });
  document.getElementById('menuSettingsBtn').addEventListener('click', () => { sfxClick(); showScreen('settings'); });
  document.getElementById('settingsBackBtn').addEventListener('click', () => { sfxClick(); showScreen('menu'); });
  document.getElementById('levelsBackBtn').addEventListener('click', () => { sfxClick(); showScreen('menu'); });
  document.getElementById('backToLevelsBtn').addEventListener('click', () => { sfxClick(); leaveGameToLevels(); });
  document.getElementById('pauseToLevelsBtn').addEventListener('click', () => { sfxClick(); leaveGameToLevels(); });

  toggleCardsBtn.addEventListener('click', () => { cardPanel.classList.toggle('closed'); cardPanel.classList.toggle('open'); });
  closeCardsBtn.addEventListener('click', () => { cardPanel.classList.add('closed'); cardPanel.classList.remove('open'); });
  startWaveBtn.addEventListener('click', () => { resumeAudio(); startMusic(bossActive()?'boss':'battle'); startWave(); });
  restartBtn.addEventListener('click', () => { resetLevelState(); hidePause(); });
  overlayBtn.addEventListener('click', nextOrRestart);
  overlaySecondaryBtn.addEventListener('click', () => { overlay.classList.add('hidden'); leaveGameToLevels(); });
  pauseBtn.addEventListener('click', togglePause);
  resumeBtn.addEventListener('click', hidePause);
  speed1Btn.addEventListener('click', () => setSpeed(1)); speed2Btn.addEventListener('click', () => setSpeed(2)); speed3Btn.addEventListener('click', () => setSpeed(3));
  sellTowerBtn.addEventListener('click', () => { if (selectedTower) sellTowerAt(selectedTower.x, selectedTower.y); });
  closeTowerInfoBtn.addEventListener('click', hideTowerInfo);
  upgDamageBtn.addEventListener('click', () => upgradeTower());
  upgRangeBtn.addEventListener('click', () => upgradeTower());
  upgSpeedBtn.addEventListener('click', () => upgradeTower());

  showWaveTips = false;
  const waveTipsToggle = document.getElementById('waveTipsToggle');
  if (waveTipsToggle) waveTipsToggle.addEventListener('change', e => { showWaveTips = e.target.checked; updateWavePreview(); });
  musicToggle.addEventListener('change', (e) => { musicOn = e.target.checked; if (musicOn) startMusic(musicMode || 'menu'); });
  sfxToggle.addEventListener('change', (e) => { sfxOn = e.target.checked; });
  volumeRange.addEventListener('input', (e) => { setVolume(Number(e.target.value)/100); });

  window.addEventListener('keydown', (e) => {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
    if (e.code === 'Space') { e.preventDefault(); resumeAudio(); startMusic(bossActive()?'boss':'battle'); startWave(); }
    if (e.key === 'p' || e.key === 'P') { e.preventDefault(); if (activeLevel) togglePause(); }
    if (e.key === '1') setSpeed(1); if (e.key === '2') setSpeed(2); if (e.key === '3') setSpeed(3);
    if (e.key === 's' || e.key === 'S') { if (selectedTower && !waveInProgress) sellTowerAt(selectedTower.x, selectedTower.y); }
    if (e.key === 'Escape') { if (!pauseMenu.classList.contains('hidden')) hidePause(); else if (activeLevel && overlay.classList.contains('hidden')) showPause(); }
  });
  // ---------- Main loop ----------
  function update(dt) {
    if (gameOver || levelCleared) { updateParticles(dt); updateFloatTexts(dt); updateDecals(dt); return; }
    if (paused) return;
    updateSpawning(dt); updateEnemies(dt); updateTowers(dt); updateProjectiles(dt); updateParticles(dt); updateFloatTexts(dt); updateDecals(dt); updateWaveArrows(dt);
    checkWaveState(); updateTowerInfoIfSelected(); if (waveInProgress) ensureMusicMode();
  }
  function loop(ts) { if (!lastTime) lastTime = ts; const realDt = Math.min((ts - lastTime) / 1000, 0.05); lastTime = ts; const dt = realDt * (paused ? 0 : gameSpeed); update(dt); draw(); requestAnimationFrame(loop); }

  // ---------- Init ----------
  loadProgress(); renderCards(); setSpeed(1); showScreen('menu'); startMusic('menu'); requestAnimationFrame(loop);
})();


