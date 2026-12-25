// GodoMan Tower Defense - v4 (clean build)
(() => {
  const canvas = document.getElementById('game');
  let ctx = canvas.getContext('2d');
  const W = canvas.width;
  const H = canvas.height;

  // Offscreen cache for static terrain + roads + decorations
  const staticCanvas = document.createElement('canvas');
  staticCanvas.width = W; staticCanvas.height = H;
  const staticCtx = staticCanvas.getContext('2d');
  let staticDirty = true;

  const menuCanvas = document.getElementById('menuCanvas');
  const menuCtx = menuCanvas ? menuCanvas.getContext('2d') : null;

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
  const hudMoney = document.getElementById('hudMoney');
  const hudLives = document.getElementById('hudLives');
  const hudWave = document.getElementById('hudWave');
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
  const musicVolume = document.getElementById('musicVolume');
  const sfxVolume = document.getElementById('sfxVolume');
  const shakeToggle = document.getElementById('shakeToggle');
  const compactCardsToggle = document.getElementById('compactCardsToggle');
  const pauseMusicToggle = document.getElementById('pauseMusicToggle');
  const pauseSfxToggle = document.getElementById('pauseSfxToggle');
  const pauseMusicVolume = document.getElementById('pauseMusicVolume');
  const pauseSfxVolume = document.getElementById('pauseSfxVolume');
  const pauseCompactCardsToggle = document.getElementById('pauseCompactCardsToggle');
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

  const SETTINGS_KEY = 'godo_td_settings_v1';
  let settings = { musicOn:true, sfxOn:true, musicVol:0.7, sfxVol:0.8, shake:true, waveTips:false, compactCards:false };
  function loadSettings(){
    try { const raw = localStorage.getItem(SETTINGS_KEY); if (raw) { const s = JSON.parse(raw); if (s && typeof s === 'object') settings = Object.assign(settings, s); } } catch (_) {}
  }
  function saveSettings(){ try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch (_) {} }
  function applySettingsToUI(){
    musicToggle.checked = settings.musicOn; sfxToggle.checked = settings.sfxOn;
    musicVolume.value = Math.round(settings.musicVol*100); sfxVolume.value = Math.round(settings.sfxVol*100);
    shakeToggle.checked = settings.shake;
    if (compactCardsToggle) compactCardsToggle.checked = !!settings.compactCards;
    if (pauseCompactCardsToggle) pauseCompactCardsToggle.checked = !!settings.compactCards;
    pauseMusicToggle.checked = settings.musicOn; pauseSfxToggle.checked = settings.sfxOn;
    pauseMusicVolume.value = Math.round(settings.musicVol*100); pauseSfxVolume.value = Math.round(settings.sfxVol*100);
    const wt = document.getElementById('waveTipsToggle'); if (wt) wt.checked = settings.waveTips;
  }

  // ---------- Audio ----------
  let audioCtx = null, masterGain=null, musicGain=null, sfxGain=null;
  let musicTimer = null, musicMode = 'menu';
  let musicOn = true, sfxOn = true, musicVol = 0.7, sfxVol = 0.8, shakeEnabled = true;

  function ensureAudio() {
    if (audioCtx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    audioCtx = new AC();
    masterGain = audioCtx.createGain(); masterGain.gain.value = 1; masterGain.connect(audioCtx.destination);
    musicGain = audioCtx.createGain(); musicGain.gain.value = 0.16 * musicVol; musicGain.connect(masterGain);
    sfxGain = audioCtx.createGain(); sfxGain.gain.value = 0.55 * sfxVol; sfxGain.connect(masterGain);
  }
  function resumeAudio() { ensureAudio(); if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume().catch(()=>{}); }
  function setMusicVolume(v){ musicVol = clamp(v,0,1); if (musicGain) musicGain.gain.value = 0.16 * musicVol; }
  function setSfxVolume(v){ sfxVol = clamp(v,0,1); if (sfxGain) sfxGain.gain.value = 0.55 * sfxVol; }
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
  function sfxSnap(){ resumeAudio(); playTone({freq:760,dur:0.035,type:'sine',vol:0.035,slide:90}); }
  function sfxFlame(){ resumeAudio(); playNoise({dur:0.12,vol:0.035,hp:300,lp:2600}); }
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
    normal:  { name:'Normal',  color:'#d64545', glow:'#ffb0a8', radius:13, speed:1.0,  reward:2, armor:0 },
    fast:    { name:'Hızlı',   color:'#ff7a3a', glow:'#ffd0a8', radius:11, speed:1.75, reward:2, armor:0 },
    tank:    { name:'Tank',    color:'#8d3a2f', glow:'#d8a096', radius:17, speed:0.48, reward:2, armor:0 },
    armored: { name:'Zırhlı',  color:'#8a7a7a', glow:'#d6cfca', radius:14, speed:0.85, reward:2, armor:1 },
    splitter:{ name:'Bölünen', color:'#b24ad6', glow:'#e9b3ff', radius:15, speed:0.9,  reward:2, armor:0, split:true },
    boss:    { name:'Boss',    color:'#6f1414', glow:'#ff8a7a', radius:24, speed:0.50, reward:2, armor:0, boss:true }
  };
  const DMG_ICONS = { arrow:'🏹', explosive:'💣', frost:'❄️', electric:'⚡', fire:'🔥' };
  const DMG_NAMES = { arrow:'Ok', explosive:'Patlayıcı', frost:'Buz', electric:'Elektrik', fire:'Alev' };
  const MAX_TOWER_LEVEL = 3; // Sv1..Sv4 (3 yükseltme)
  const TOWER_TYPES = [
    { id:'archer', name:'Okçu Kulesi',  cost:50,  range:145, damage:16, fireRate:1.15, color:'#7cc96f', icon:'🏹', desc:'Ucuz ve hızlı ok. Zırhlıya zayıf.', unlockLevel:1, projectileSpeed:560, projectileKind:'arrow',      slow:0,    slowDuration:0,   splash:0,  damageType:'arrow',     upCost:22 },
    { id:'cannon', name:'Topçu Kulesi',  cost:85,  range:135, damage:42, fireRate:0.72, color:'#7fa6d8', icon:'💣', desc:'Gülle atar, alan hasarı verir. Zırhlıya güçlü.', unlockLevel:1, projectileSpeed:300, projectileKind:'cannonball', slow:0,    slowDuration:0,   splash:54, damageType:'explosive', upCost:42 },
    { id:'ice',    name:'Buz Kulesi',    cost:95,  range:125, damage:11, fireRate:1.0,  color:'#7ad7ff', icon:'❄️', desc:'Düşmanları yavaşlatır, kalabalığı tutar.', unlockLevel:2, projectileSpeed:360, projectileKind:'ice',        slow:0.38, slowDuration:1.6, splash:0,  damageType:'frost',     upCost:45 },
    { id:'sniper', name:'Keskin Nişancı',cost:150, range:265, damage:150, fireRate:0.55, color:'#d6a3ff', icon:'🎯', desc:'Uzun menzil, ağır tekil hasar. Zırhlıya zayıf.', unlockLevel:3, projectileSpeed:900, projectileKind:'bolt',       slow:0,    slowDuration:0,   splash:0,  damageType:'arrow',     upCost:70 },
    { id:'mortar', name:'Havan Topu',    cost:175, range:205, damage:76, fireRate:0.40, color:'#d89a5a', icon:'🧨', desc:'Yaylı kavisle uzaktan geniş alan bombardmanı.', unlockLevel:4, projectileSpeed:220, projectileKind:'mortar',     slow:0,    slowDuration:0,   splash:82, damageType:'explosive', upCost:80 },
    { id:'tesla',  name:'Tesla Kulesi',  cost:205, range:160, damage:22, fireRate:0,    color:'#ffe07a', icon:'⚡', desc:'Kalabalığa sürekli elektrik bağı (max 5 hedef).', unlockLevel:4, projectileSpeed:0,   projectileKind:'electric',   slow:0,    slowDuration:0,   splash:0,  damageType:'electric',  beam:true, maxLinks:5, dpsPerLink:22, upCost:85 },
    { id:'flame',  name:'Alev Makinesi', cost:135, range:100, damage:30, fireRate:8.0,  color:'#ff8a4a', icon:'🔥', desc:'Kısa menzilde alev püskürtür, kalabalığı yakar.', unlockLevel:3, projectileSpeed:0,   projectileKind:'flame',      slow:0,    slowDuration:0,   splash:0,  damageType:'fire',      beam:false, flame:true, dps:30, upCost:60 }
  ];
  function makePath(points){ return points.map(p=>({x:p[0],y:p[1]})); }

  function buildWaves(baseHp, count, bossMap={}) {
    const waves=[];
    for(let w=0;w<count;w++){
      const hp=Math.round(baseHp * (1 + w*0.22));
      const groups=[
        { type:'normal', count:8+w*2, hp, interval:Math.max(0.46,0.88-w*0.05), path:0 }
      ];
      if(w>=1) groups.push({ type:'fast', count:4+w*2, hp:Math.round(hp*0.62), interval:0.44, path:1, delay:0.7 });
      if(w>=2) groups.push({ type:'armored', count:2+Math.floor(w*1.1), hp:Math.round(hp*1.5), interval:0.95, path:'alt', delay:0.9 });
      if(w>=2) groups.push({ type:'splitter', count:2+Math.floor(w*0.6), hp:Math.round(hp*1.0), interval:1.05, path:0, delay:1.2 });
      if(w>=3) groups.push({ type:'tank', count:1+Math.floor(w*0.6), hp:Math.round(hp*2.9), interval:1.35, path:'alt', delay:1.1 });
      if(bossMap[w]) (Array.isArray(bossMap[w])?bossMap[w]:[bossMap[w]]).forEach(b => groups.push({ type:'boss', count:b.count||1, hp:b.hp, interval:1.0, path:b.path||0, delay:b.delay||2.5 }));
      waves.push({groups});
    }
    return waves;
  }

  const LEVELS = [
    { id:'l1', name:'Bölüm 1 - Çayır Geçidi', biome:'grass', money:180, lives:20,
      paths:[ makePath([[-20,320],[200,320],[200,150],[460,150],[460,430],[760,430],[760,260],[980,260]]) ],
      waves: buildWaves(45, 3) },
    { id:'l2', name:'Bölüm 2 - Taşlı Çatallanma', biome:'stone', money:240, lives:18,
      paths:[
        makePath([[-20,140],[280,140],[280,250],[720,250],[720,130],[980,130]]),
        makePath([[-20,470],[320,470],[320,380],[700,380],[700,490],[980,490]])
      ],
      waves: buildWaves(65, 4) },
    { id:'l3', name:'Bölüm 3 - Kuru Kanyon', biome:'stone', money:300, lives:16,
      paths:[ makePath([[-20,500],[220,500],[220,130],[500,130],[500,470],[760,470],[760,140],[980,140]]) ],
      waves: buildWaves(85, 4, {3:{hp:1500}}) },
    { id:'l4', name:'Bölüm 4 - İkiz Vadi', biome:'grass', money:370, lives:15,
      paths:[
        makePath([[-20,120],[260,120],[260,240],[560,240],[560,120],[980,120]]),
        makePath([[-20,480],[380,480],[380,360],[720,360],[720,480],[980,480]])
      ],
      waves: buildWaves(105, 5) },
    { id:'l5', name:'Bölüm 5 - Kale Kapısı', biome:'stone', money:470, lives:14,
      paths:[
        makePath([[-20,130],[300,130],[300,240],[700,240],[700,130],[980,130]]),
        makePath([[-20,490],[380,490],[380,380],[700,380],[700,490],[980,490]])
      ],
      waves: buildWaves(130, 5, {4:{hp:2600}}) },
    { id:'l6', name:'Bölüm 6 - Yosunlu Kıvrım', biome:'grass', money:530, lives:14,
      paths:[ makePath([[-20,470],[200,470],[200,170],[540,170],[540,430],[820,430],[820,220],[980,220]]) ],
      waves: buildWaves(155, 5) },
    { id:'l7', name:'Bölüm 7 - İkiz Geçit', biome:'stone', money:600, lives:13,
      paths:[
        makePath([[-20,120],[340,120],[340,300],[760,300],[760,140],[980,140]]),
        makePath([[-20,480],[220,480],[220,400],[620,400],[620,500],[980,500]])
      ],
      waves: buildWaves(180, 5, {4:{hp:2800}}) },
    { id:'l8', name:'Bölüm 8 - Kızıl Sırt', biome:'stone', money:680, lives:13,
      paths:[ makePath([[-20,150],[420,150],[420,470],[740,470],[740,180],[980,180]]) ],
      waves: buildWaves(210, 6, {5:{hp:3300}}) },
    { id:'l9', name:'Bölüm 9 - Göl Kenarı', biome:'grass', money:760, lives:12,
      paths:[
        makePath([[-20,140],[260,140],[260,270],[690,270],[690,140],[980,140]]),
        makePath([[-20,480],[420,480],[420,390],[760,390],[760,500],[980,500]])
      ],
      waves: buildWaves(240, 6, {5:{hp:3200}}) },
    { id:'l10', name:'Bölüm 10 - Demir Kanyon', biome:'stone', money:850, lives:12,
      paths:[ makePath([[-20,500],[180,500],[180,140],[480,140],[480,440],[820,440],[820,150],[980,150]]) ],
      waves: buildWaves(275, 6, {5:{hp:3900}}) },
    { id:'l11', name:'Bölüm 11 - Çifte Akarsu', biome:'grass', money:940, lives:11,
      paths:[
        makePath([[-20,130],[320,130],[320,240],[720,240],[720,130],[980,130]]),
        makePath([[-20,490],[240,490],[240,370],[680,370],[680,490],[980,490]])
      ],
      waves: buildWaves(310, 6, {4:{hp:2200,path:1}, 5:{hp:3800,path:0}}) },
    { id:'l12', name:'Bölüm 12 - Son Savaş', biome:'stone', money:1050, lives:10,
      paths:[
        makePath([[-20,120],[250,120],[250,250],[560,250],[560,120],[980,120]]),
        makePath([[-20,490],[340,490],[340,380],[730,380],[730,490],[980,490]])
      ],
      waves: buildWaves(350, 7, {6:[{hp:4800,path:0},{hp:3200,path:1,delay:5}]}) }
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
  let bossBanner = 0;          // saniye cinsinden kalan banner süresi
  let shakeTime = 0, shakeMag = 0;
  let lastSnapValid = false, lastSnapKey = '';
  let flameTime = 0;
  let menuDemoTime = 0;

  function rand(min,max){ return Math.random()*(max-min)+min; }
  function clamp(v,a,b){ return Math.max(a,Math.min(b,v)); }
  function dist(ax,ay,bx,by){ return Math.hypot(ax-bx,ay-by); }
  function getLevel(){ return activeLevel; }

  function resetTransient() {
    towers=[]; enemies=[]; projectiles=[]; particles=[]; floatTexts=[]; decals=[]; spawnQueue=[]; waveArrows=[]; lostStats={ total:0, byType:{} };
    waveInProgress=false; spawning=false; gameOver=false; levelCleared=false; selectedTower=null; movingTower=null; dragTypeId=null; hoverPos=null;
    if (pointerDrag && pointerDrag.ghostEl) pointerDrag.ghostEl.remove();
    pointerDrag = null;
  }

  function showLevelScreen() { renderLevelSelect(); showScreen('levels'); startMusic('menu'); }
  function leaveGameToLevels() { hidePause(false); overlay.classList.add('hidden'); resetTransient(); showLevelScreen(); }
  function drawMiniMap(cv, lvl) {
    if (!cv) return;
    const c = cv.getContext('2d');
    const sx = cv.width / W, sy = cv.height / H;
    c.fillStyle = lvl.biome === 'stone' ? '#6f695e' : '#55743c'; c.fillRect(0,0,cv.width,cv.height);
    c.lineCap = 'round'; c.lineJoin = 'round';
    for (const path of lvl.paths) {
      c.strokeStyle = lvl.biome === 'stone' ? '#b5a78f' : '#c79a62'; c.lineWidth = 13;
      c.beginPath(); c.moveTo(path[0].x*sx, path[0].y*sy); for (let i=1;i<path.length;i++) c.lineTo(path[i].x*sx, path[i].y*sy); c.stroke();
      const s = path[0], e = path[path.length-1];
      c.fillStyle = '#7dff9a'; c.beginPath(); c.arc(s.x*sx, s.y*sy, 4, 0, Math.PI*2); c.fill();
      c.fillStyle = '#ff7d7d'; c.beginPath(); c.arc(e.x*sx, e.y*sy, 4, 0, Math.PI*2); c.fill();
    }
  }

  function renderLevelSelect() {
    levelsList.innerHTML = '';
    LEVELS.forEach((lvl, idx) => {
      const num = idx + 1;
      const unlocked = num <= progress.unlockedLevel;
      const item = document.createElement('div');
      item.className = 'level-card-item' + (unlocked ? '' : ' locked');
      const biomeLabel = lvl.biome === 'stone' ? 'Taşlık' : 'Çayır';
      const unlockBadge = { 1:'❄️ Buz Kulesi', 2:'🎯 Sniper + 🔥 Alev', 3:'🧨 Havan + ⚡ Tesla' }[idx] || '';
      item.innerHTML = `
        ${!unlocked ? `<div class="lock">🔒 Kilitli</div>` : ``}
        <h3>${lvl.name}</h3>
        <canvas class="mini-map" width="240" height="82"></canvas>
        <p>${lvl.paths.length > 1 ? 'İki giriş/çıkış. Dalgalar iki yoldan gelebilir.' : 'Tek yol savunma. Kıvrımları iyi kullan.'}</p>
        <div class="level-meta">
          <span class="badge gold">${lvl.waves.length} Dalga</span>
          <span class="badge green">${biomeLabel}</span>
          <span class="badge">${lvl.lives} Can</span>
          <span class="badge">${lvl.money}g</span>
          ${unlockBadge ? `<span class="badge gold">+ ${unlockBadge}</span>` : ''}
        </div>
        <div class="level-actions">
          <button class="btn primary small" ${!unlocked ? 'disabled' : ''} data-play="${idx}">Oyna</button>
        </div>`;
      drawMiniMap(item.querySelector('.mini-map'), lvl);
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
      <div class="seed-row" style="display:flex;gap:8px;align-items:center;margin-top:10px;flex-wrap:wrap;">
        <input id="seedInput" type="text" inputmode="numeric" placeholder="Seed (boş = rastgele)" style="flex:1;min-width:140px;padding:7px 9px;border-radius:8px;border:1px solid #3d4654;background:#1c222b;color:#eef2f8;font-size:12px;">
        <select id="randomDifficulty" style="padding:7px 9px;border-radius:8px;border:1px solid #3d4654;background:#1c222b;color:#eef2f8;font-size:12px;">
          <option value="easy">Kolay</option><option value="normal" selected>Normal</option><option value="hard">Zor</option>
        </select>
        <button class="btn primary small" id="playRandomBtn">Oyna</button>
      </div>
      <div id="seedInfo" class="muted" style="font-size:11px;margin-top:6px;">Seed: otomatik üretilecek · Zorluk sadece düşman HP'sini ve başlangıç parasını değiştirir (+2g ödül sabit)</div>`;
    randCard.querySelector('#playRandomBtn').addEventListener('click', () => {
      sfxClick();
      const raw = (randCard.querySelector('#seedInput').value || '').trim();
      const seed = raw ? (parseInt(raw,10) || hashString(raw)) : Math.floor(Math.random()*900000)+100000;
      const diff = randCard.querySelector('#randomDifficulty').value;
      startRandomLevel(seed, diff);
    });
    levelsList.appendChild(randCard);
  }
  let lastRandomSeed = null, lastRandomDifficulty = 'normal';
  function startFixedLevel(index) { isRandomMode=false; currentLevelIndex=index; activeLevel = JSON.parse(JSON.stringify(LEVELS[index])); beginLevel(); }
  function startRandomLevel(seed, difficulty='normal') {
    lastRandomSeed = (typeof seed === 'number' && isFinite(seed)) ? (seed|0) : null;
    lastRandomDifficulty = difficulty;
    isRandomMode=true; currentLevelIndex=-1; activeLevel = generateRandomLevel(seed, difficulty); beginLevel();
  }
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

  function generateRandomWave(r,w,total,pathsCount,hpMul=1){
    const groups=[]; const baseHp=(55 + w*26)*hpMul;
    groups.push({ type:'normal', count:8+w*2, hp:Math.floor(baseHp), interval:Math.max(0.5,0.85-w*0.04), path:(w%Math.max(1,pathsCount)) });
    if (w>=1) groups.push({ type:'fast', count:5+w*2, hp:Math.floor(baseHp*0.6), interval:0.48, path:((w+1)%Math.max(1,pathsCount)), delay:0.8 });
    if (w>=2) groups.push({ type:'armored', count:3+Math.floor(w*1.1), hp:Math.floor(baseHp*1.35), interval:0.95, path:'alt', delay:1.0 });
    if (w>=2 && r()<0.6) groups.push({ type:'splitter', count:2+Math.floor(w*0.8), hp:Math.floor(baseHp*1.0), interval:1.1, path:0, delay:1.2 });
    if (w>=3) groups.push({ type:'tank', count:2+Math.floor(w*0.5), hp:Math.floor(baseHp*2.6), interval:1.4, path:pathsCount>1?1:0, delay:1.0 });
    if (w===total-1) groups.push({ type:'boss', count:1, hp:Math.floor(780+w*220), interval:1.0, path:0, delay:2.5 });
    return {groups};
  }
  const RANDOM_DIFFICULTIES = { easy:{label:'Kolay',hp:0.8,money:330,lives:22}, normal:{label:'Normal',hp:1,money:260,lives:18}, hard:{label:'Zor',hp:1.25,money:215,lives:15} };
  function generateRandomLevel(seed, difficulty='normal'){
    const diff = RANDOM_DIFFICULTIES[difficulty] || RANDOM_DIFFICULTIES.normal;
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
    const waves=[]; for(let w=0;w<waveCount;w++) waves.push(generateRandomWave(r,w,waveCount,pathsCount,diff.hp));
    const names=['Kayalık Geçit','Rüzgarlı Tepe','Taş Köprü','Çimen Vadi','Kızıl Sırt','Dar Boğaz','Eski Yol','Göl Kenarı'];
    return { id:'random_'+actualSeed, seed:actualSeed, difficulty:difficulty, name:'Rastgele - '+names[Math.floor(r()*names.length)], biome, money:diff.money, lives:diff.lives, paths, waves, random:true };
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
    bossBanner = 0; shakeTime = 0; shakeMag = 0; lastSnapValid = false; lastSnapKey = '';
    overlay.classList.add('hidden'); pauseMenu.classList.add('hidden');
    startWaveBtn.disabled = false; startWaveBtn.textContent = 'Dalgayı Başlat';
    levelNameText.textContent = lvl.name + (lvl.random ? ` • Seed: ${lvl.seed} • ${RANDOM_DIFFICULTIES[lvl.difficulty]?.label||'Normal'}` : '');
    makeDecorations(); staticDirty = true; renderCards(); updateUI(); updateWavePreview(); hideTowerInfo(); setSpeed(1);
  }

  function updateUI() {
    const lvl = getLevel(); if (!lvl) return;
    const waveStr = `${Math.min(waveIndex + (waveInProgress ? 1 : 0), lvl.waves.length)}/${lvl.waves.length}`;
    moneyText.textContent = Math.floor(money);
    livesText.textContent = lives;
    waveText.textContent = waveStr;
    if (hudMoney) hudMoney.textContent = Math.floor(money);
    if (hudLives) hudLives.textContent = lives;
    if (hudWave) hudWave.textContent = waveStr;
    const unlockRef = (currentLevelIndex>=0?currentLevelIndex:LEVELS.length-1) + 1;
    document.querySelectorAll('.card').forEach(card => {
      const typeId = card.dataset.typeId; const type = TOWER_TYPES.find(t => t.id === typeId); if (!type) return;
      const locked = type.unlockLevel > unlockRef;
      card.classList.toggle('locked', locked);
      card.classList.toggle('cant-afford', !locked && money < type.cost);
    });
  }

  let pointerDrag = null; // {typeId, pointerId, ghostEl, moved}
  function clearPointerDrag(placePos=null) {
    if (pointerDrag && pointerDrag.ghostEl) pointerDrag.ghostEl.remove();
    if (placePos && pointerDrag && pointerDrag.typeId) {
      placeTower(pointerDrag.typeId, placePos.x, placePos.y);
    }
    pointerDrag = null;
    hoverPos = null;
    dragTypeId = null;
    lastSnapValid = false; lastSnapKey = '';
    document.querySelectorAll('.card').forEach(c=>{ c.style.outline=''; c.classList.remove('dragging'); });
  }
  function makeDragGhost(icon, color) {
    // Eski önizleme geri getirildi: canvas üzerinde kule önizlemesi çiziliyor.
    // DOM ghost kullanılmıyor.
    return null;
  }
  function applyCompactCardsMode() {
    const compact = !!settings.compactCards;
    cardsEl.classList.toggle('compact', compact);
    renderCards();
  }

  function renderCards() {
    cardsEl.innerHTML = '';
    const compact = !!settings.compactCards;
    cardsEl.classList.toggle('compact', compact);
    const unlockRef = (currentLevelIndex>=0?currentLevelIndex:LEVELS.length-1) + 1;
    TOWER_TYPES.forEach(type => {
      const unlocked = type.unlockLevel <= unlockRef;
      const card = document.createElement('div');
      card.className = 'card' + (compact ? ' compact' : '') + (unlocked ? '' : ' locked') + (!unlocked || money < type.cost ? ' cant-afford' : '');
      card.dataset.typeId = type.id;
      card.draggable = false; // özel pointer sürükleme kullanıyoruz (mobil+desktop)
      const extra = type.beam ? `<span class="pill">Max ${type.maxLinks} hedef</span>` : (type.splash ? `<span class="pill">Alan ${type.splash}</span>` : '');
      const statDmg = type.beam ? `DPS ${type.dpsPerLink}/bağ` : `Hasar ${type.damage}`;
      const statRate = type.beam ? `Sürekli` : `Hız ${type.fireRate}/sn`;
      const dmgIcon = DMG_ICONS[type.damageType] || '•';
      if (compact) {
        card.innerHTML = `
          <div class="card-icon" style="background:${type.color}22;border-color:${type.color}88">${type.icon}</div>
          <div class="compact-meta">
            <div class="card-name">${type.name.replace(' Kulesi','').replace('Keskin Nişancı','Sniper').replace('Alev Makinesi','Alev').replace('Havan Topu','Havan')}</div>
            <div class="card-cost">${type.cost}g</div>
          </div>
          ${!unlocked ? `<div class="lock-badge">B${type.unlockLevel}</div>` : ''}`;
        card.title = `${type.name} • ${type.cost}g • ${statDmg} • Menzil ${type.range}`;
      } else {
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
      }

      // Desktop HTML5 drag
      card.addEventListener('dragstart', (e) => { if (!unlocked) { e.preventDefault(); return; } dragTypeId = type.id; hideTowerInfo(); card.classList.add('dragging'); e.dataTransfer.setData('text/plain', type.id); e.dataTransfer.effectAllowed='copy'; });
      card.addEventListener('dragend', () => { dragTypeId=null; hoverPos=null; card.classList.remove('dragging'); });

      // Pointer/touch drag (works on mobile)
      card.addEventListener('pointerdown', (e) => {
        if (!unlocked) return;
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        // Prevent native drag/scroll from stealing the gesture.
        pointerDrag = { typeId:type.id, pointerId:e.pointerId, startX:e.clientX, startY:e.clientY, moved:false, ghostEl:null, icon:type.icon, color:type.color, fromCard:true };
        dragTypeId = type.id; // preview hazır olsun
        hideTowerInfo();
        card.classList.add('dragging');
        if (e.pointerType !== 'mouse') {
          try { card.setPointerCapture(e.pointerId); } catch (_) {}
        }
        e.preventDefault();
      });
      card.addEventListener('pointermove', (e) => {
        if (!pointerDrag || pointerDrag.pointerId !== e.pointerId || pointerDrag.typeId !== type.id) return;
        const dx = e.clientX - pointerDrag.startX, dy = e.clientY - pointerDrag.startY;
        if (!pointerDrag.moved && Math.hypot(dx,dy) > 6) pointerDrag.moved = true;
        const rect = canvas.getBoundingClientRect();
        const overCanvas = e.clientX >= rect.left && e.clientX <= rect.right && e.clientY >= rect.top && e.clientY <= rect.bottom;
        if (overCanvas) { hoverPos = getCanvasPos(e); snapFeedback(hoverPos); }
        else { hoverPos = null; }
        e.preventDefault();
      });
      card.addEventListener('pointerup', (e) => {
        if (!pointerDrag || pointerDrag.pointerId !== e.pointerId || pointerDrag.typeId !== type.id) return;
        const rect = canvas.getBoundingClientRect();
        const overCanvas = e.clientX >= rect.left && e.clientX <= rect.right && e.clientY >= rect.top && e.clientY <= rect.bottom;
        const pos = overCanvas ? getCanvasPos(e) : null;
        if (overCanvas) {
          clearPointerDrag(pos);
        } else if (pointerDrag.moved) {
          clearPointerDrag(null);
        } else {
          // kısa tık: seçili bırak (haritaya tıklayıp yerleştirme için)
          const keep = type.id;
          pointerDrag = null;
          hoverPos = null;
          lastSnapValid = false; lastSnapKey = '';
          document.querySelectorAll('.card').forEach(c=>{ c.classList.remove('dragging'); c.style.outline=''; });
          dragTypeId = keep;
          card.style.outline = '2px solid #6fd37a';
          hideTowerInfo();
        }
        e.preventDefault();
      });
      card.addEventListener('pointercancel', () => { if (pointerDrag && pointerDrag.typeId === type.id) clearPointerDrag(null); });

      // fallback click for keyboard/mouse without pointer drag
      card.addEventListener('click', (e) => {
        // pointerup already handled selection/drag; avoid double-toggle on mouse click after non-drag
        // but keep for accessibility
      });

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
    return Math.floor(spent * (waveIndex === 0 && !waveInProgress ? 1 : 0.7));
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
  function triggerShake(mag, dur){ if (!shakeEnabled) return; shakeMag = Math.max(shakeMag, mag); shakeTime = Math.max(shakeTime, dur); }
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
    if (wave.groups.some(g => g.type === 'boss')) bossBanner = 2.2;
    spawning = true; waveInProgress = true; waveStartLives = lives;
    startWaveBtn.disabled = true; startWaveBtn.textContent = 'Dalga sürüyor...';
    const mWave=document.getElementById('mWaveBtn'); if(mWave){ mWave.disabled=true; mWave.textContent='Dalga...'; }
    hideTowerInfo();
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
  function spawnFromDef(group){
    const e = spawnEnemy(group.type, group.hp, group.pathIndex, false, null, 0);
    if (e.boss) bossBanner = Math.max(bossBanner, 2.0);
  }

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
      if (e.burnTimer > 0) e.burnTimer -= dt;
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
    const coneHalf = 0.42; // ~48 derece alev konisi
    const victims = enemies.filter(e => {
      const d = Math.hypot(e.x - t.x, e.y - t.y);
      if (d > stats.range) return false;
      const a = Math.atan2(e.y - t.y, e.x - t.x);
      let diff = a - t.angle; while (diff > Math.PI) diff -= Math.PI*2; while (diff < -Math.PI) diff += Math.PI*2;
      return Math.abs(diff) <= coneHalf;
    });
    // Ateşleme yoksa en yakın düşmana yönel, yavaşça devir
    if (victims.length === 0) {
      let nearest = null, best = Infinity;
      for (const e of enemies) { const d = Math.hypot(e.x - t.x, e.y - t.y); if (d <= stats.range && d < best) { best = d; nearest = e; } }
      if (nearest) t.angle = Math.atan2(nearest.y - t.y, nearest.x - t.x);
      else t.angle += dt * 0.5;
      t.shootPulse = Math.max(0, t.shootPulse - dt*3);
      return;
    }
    t.shootPulse = Math.min(1, t.shootPulse + dt * 8);
    const aim = victims.sort((a,b)=>getEnemyProgress(b)-getEnemyProgress(a))[0];
    t.angle = Math.atan2(aim.y - t.y, aim.x - t.x);
    const dps = (type.dps || 30) * (1 + stats.lvl*0.28);
    for (const e of victims) { damageEnemy(e, dps * dt, 'fire', false); e.burnTimer = Math.max(e.burnTimer || 0, 0.25); }
    // Alev püskürtme: nozuldan hızla çıkan alev topakları + kıvılcım + is
    const emit = Math.min(6, Math.max(1, Math.round(dt * 60 * 1.2)));
    for (let i=0;i<emit;i++) {
      const spread = rand(-coneHalf*0.85, coneHalf*0.85);
      const a = t.angle + spread;
      const sp = rand(160, 290) * (1 + stats.lvl*0.08);
      const dist = rand(18, 28);
      particles.push({
        kind:'flame', x: t.x + Math.cos(a)*dist, y: t.y - 6 + Math.sin(a)*dist,
        vx: Math.cos(a)*sp, vy: Math.sin(a)*sp,
        life: rand(0.18, 0.34), maxLife: 0.34,
        r: rand(4.5, 8.5) * (1 + stats.lvl*0.10), hot: Math.random() < 0.35
      });
    }
    if (Math.random() < dt * 7) {
      const a = t.angle + rand(-coneHalf, coneHalf);
      particles.push({x:t.x+Math.cos(a)*22,y:t.y-6+Math.sin(a)*22,vx:Math.cos(a)*rand(40,80),vy:Math.sin(a)*rand(40,80)-12,life:0.45,maxLife:0.45,color:'rgba(60,52,48,0.45)',r:4});
    }
    t._flameSfx = (t._flameSfx || 0) - dt;
    if (t._flameSfx <= 0) { sfxFlame(); t._flameSfx = 0.24; }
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
      if (p.kind === 'mortar') triggerShake(2.5, 0.15);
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
      triggerShake(3.2, 0.20);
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
  function updateParticles(dt){
    for(let i=particles.length-1;i>=0;i--){
      const p=particles[i];
      p.x += (p.vx||0)*dt; p.y += (p.vy||0)*dt;
      if (p.kind === 'flame') { if(p.vx) p.vx *= 0.94; if(p.vy) p.vy *= 0.94; p.vy -= 8*dt; }
      else { if(p.vx) p.vx*=0.92; if(p.vy) p.vy*=0.92; }
      p.life -= dt;
      if(p.life<=0) particles.splice(i,1);
    }
  }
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
    const mWave=document.getElementById('mWaveBtn'); if(mWave){ mWave.disabled=false; mWave.textContent='Dalga'; }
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
    const mWave=document.getElementById('mWaveBtn'); if(mWave){ mWave.disabled=true; mWave.textContent='Dalga'; }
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
    const mWave=document.getElementById('mWaveBtn'); if(mWave){ mWave.disabled=true; mWave.textContent='Dalga'; }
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
  function setSpeed(s){ gameSpeed=s; [speed1Btn,speed2Btn,speed3Btn].forEach(b=>b.classList.remove('active')); if(s===1)speed1Btn.classList.add('active'); if(s===2)speed2Btn.classList.add('active'); if(s===3)speed3Btn.classList.add('active'); const m=document.getElementById('mSpeedBtn'); if(m) m.textContent=`x${s}`; }
  function showPause(){ if (gameOver || levelCleared) return; paused=true; pauseMenu.classList.remove('hidden'); pauseBtn.textContent='Devam'; const m=document.getElementById('mPauseBtn'); if(m) m.textContent='Devam'; }
  function hidePause(setFlag=true){ if(setFlag) paused=false; pauseMenu.classList.add('hidden'); pauseBtn.textContent='Duraklat'; const m=document.getElementById('mPauseBtn'); if(m) m.textContent='Duraklat'; }
  function togglePause(){ if (paused) hidePause(); else showPause(); }

  // ---------- Drawing ----------
  function renderStaticMap() {
    const main = ctx;
    ctx = staticCtx;
    ctx.clearRect(0,0,W,H);
    drawBackground(); drawDecorations(); drawPaths();
    ctx = main;
    staticDirty = false;
  }
  function draw() {
    if (!activeLevel) { if (menuCtx) drawMenuDemo(); return; }
    if (staticDirty) renderStaticMap();
    ctx.save();
    if (shakeTime > 0) ctx.translate(rand(-shakeMag, shakeMag), rand(-shakeMag, shakeMag));
    ctx.drawImage(staticCanvas, 0, 0);
    drawPathArrows();
    drawDecals();
    drawWaveArrows();
    drawTowers();
    drawEnemies();
    drawProjectiles();
    drawParticles();
    drawFloatTexts();
    drawSnapIndicator();
    drawMovePreview();
    drawHover();
    drawBossBanner();
    drawTopHint();
    ctx.restore();
  }
  function drawPathArrows() {
    const lvl = getLevel(); if (!lvl) return;
    const t = performance.now() * 0.001;
    const shift = (t * 22) % 64;
    ctx.save();
    for (const path of lvl.paths) {
      for (let i=0;i<path.length-1;i++) {
        const a=path[i], b=path[i+1];
        const dx=b.x-a.x, dy=b.y-a.y, len=Math.hypot(dx,dy); if (len < 16) continue;
        const ang = Math.atan2(dy,dx);
        for (let s=shift+20; s<len-10; s+=64) {
          const px=a.x+dx*s/len, py=a.y+dy*s/len;
          const alpha = 0.15 + 0.09*Math.sin(t*2.5 + s*0.03);
          ctx.save(); ctx.translate(px,py); ctx.rotate(ang);
          ctx.strokeStyle = `rgba(255,244,210,${alpha})`; ctx.lineWidth = 2; ctx.lineCap='round'; ctx.lineJoin='round';
          ctx.beginPath(); ctx.moveTo(-4,-5); ctx.lineTo(3,0); ctx.lineTo(-4,5); ctx.stroke();
          ctx.restore();
        }
      }
    }
    ctx.restore();
  }
  function drawSnapIndicator() {
    if (!hoverPos || (!dragTypeId && !movingTower)) return;
    const pos = hoverPos;
    const ignore = movingTower ? movingTower.tower : null;
    const typeId = ignore ? ignore.typeId : dragTypeId;
    if (!canPlaceTower(typeId, pos.x, pos.y, ignore).ok) return;
    ctx.save();
    ctx.strokeStyle = '#a6ffb4'; ctx.lineWidth = 2;
    ctx.globalAlpha = 0.55 + 0.25*Math.sin(performance.now()*0.014);
    ctx.beginPath(); ctx.arc(pos.x, pos.y, 25, 0, Math.PI*2); ctx.stroke();
    ctx.restore();
  }
  function drawBossBanner() {
    if (bossBanner <= 0) return;
    const a = clamp(bossBanner / 0.45, 0, 1);
    const alive = enemies.filter(e => e.boss && e.alive).length;
    const queued = spawnQueue.reduce((s,g) => s + (g.type === 'boss' ? g.countLeft : 0), 0);
    ctx.save(); ctx.globalAlpha = a;
    const bw = 330, bx = (W - bw) / 2, by = 50;
    ctx.fillStyle = 'rgba(58,12,15,0.9)'; roundRectPath(bx, by, bw, 48, 10); ctx.fill();
    ctx.strokeStyle = '#ff8a6a'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#ffd9a8'; ctx.font = 'bold 18px Segoe UI'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('💀 BOSS GELİYOR', W/2, by + 16);
    ctx.fillStyle = '#ffb0a0'; ctx.font = '12px Segoe UI';
    ctx.fillText(`Kalan boss: ${alive + queued}`, W/2, by + 35);
    ctx.restore();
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

  // ---------- Tower art: 4 görsel aşama (paslı -> temiz -> altın işlemeli -> epik) ----------
  function tierColors(lvl, rusty, clean, ornate, epic) {
    return [rusty, clean, ornate, epic][clamp(lvl,0,3)];
  }
  function drawTowerAt(t, x, y, ghost) {
    const stats = towerStats(t); const type = stats.type; if (!type) return;
    const lvl = stats.lvl;
    const scale = 1 + lvl * 0.055;
    const now = performance.now() * 0.001;
    ctx.save(); if (ghost) ctx.globalAlpha = 0.75;

    // Epik seviye: kulenin ARKASINDA yumuşak altın/enerji parıltısı (halka değil)
    if (lvl === 3 && !ghost) {
      const pulse = 0.75 + 0.25 * Math.sin(now * 3 + t.x * 0.02);
      const aura = ctx.createRadialGradient(x, y - 4, 4, x, y - 4, 44 * pulse);
      aura.addColorStop(0, type.id === 'ice' ? 'rgba(165,240,255,0.42)' : (type.id === 'tesla' ? 'rgba(255,240,130,0.42)' : 'rgba(255,205,95,0.40)'));
      aura.addColorStop(0.55, 'rgba(255,180,70,0.14)');
      aura.addColorStop(1, 'rgba(255,180,70,0)');
      ctx.fillStyle = aura; ctx.beginPath(); ctx.arc(x, y - 4, 44 * pulse, 0, Math.PI*2); ctx.fill();
      // yüzen küçük altın kıvılcımlar
      for (let i=0;i<4;i++) {
        const a = now * 0.9 + i * Math.PI / 2;
        const sx = x + Math.cos(a) * 26, sy = y - 6 + Math.sin(a) * 12;
        ctx.fillStyle = i % 2 ? '#fff3b0' : '#ffd166';
        ctx.beginPath(); ctx.arc(sx, sy, 1.6 + 0.6*Math.sin(now*4+i), 0, Math.PI*2); ctx.fill();
      }
    }

    // zemin gölgesi
    ctx.fillStyle = 'rgba(0,0,0,0.24)'; ctx.beginPath(); ctx.ellipse(x, y + 13, 24*scale, 10*scale, 0, 0, Math.PI*2); ctx.fill();

    // Kaide: seviyeye göre malzeme ve işçilik
    const baseTop = ['#55483c','#4a4f5a','#454d5c','#3a4050'][lvl];
    const baseLow = ['#332a22','#222730','#232a36','#181c26'][lvl];
    const bg = ctx.createLinearGradient(x, y - 14*scale, x, y + 20*scale);
    bg.addColorStop(0, baseTop); bg.addColorStop(1, baseLow);
    ctx.fillStyle = bg; ctx.strokeStyle = lvl >= 2 ? '#b48a3e' : '#1e222b'; ctx.lineWidth = lvl >= 2 ? 1.8 : 2;
    roundRectPath(x - 22*scale, y - 13*scale, 44*scale, 33*scale, 8*scale); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.10)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(x-16*scale,y-9*scale); ctx.lineTo(x+16*scale,y-9*scale); ctx.stroke();

    if (lvl === 0) {
      // Pas ve çizikler
      ctx.fillStyle = 'rgba(150,78,38,0.45)';
      for (let i=0;i<4;i++) { const px = x - 15 + i*10, py = y + 2 + (i%2)*7; ctx.beginPath(); ctx.ellipse(px, py, 4, 2.2, i, 0, Math.PI*2); ctx.fill(); }
      ctx.strokeStyle = 'rgba(35,25,18,0.6)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(x-12,y-5); ctx.lineTo(x-5,y+3); ctx.moveTo(x+7,y+10); ctx.lineTo(x+14,y+4); ctx.stroke();
    } else if (lvl === 2) {
      // Küçük altın işlemeler ve perçinler
      ctx.strokeStyle = '#e7be62'; ctx.lineWidth = 1.4;
      const bx = 19*scale, by = -10*scale;
      for (const sx of [-1,1]) for (const sy of [-1,1]) {
        const cx = x + sx*bx, cy = y + (sy<0?by:20*scale);
        ctx.beginPath(); ctx.moveTo(cx - sx*6, cy); ctx.lineTo(cx, cy); ctx.lineTo(cx, cy - sy*6); ctx.stroke();
        ctx.fillStyle = '#ffdf88'; ctx.beginPath(); ctx.arc(cx - sx*2, cy - sy*2, 1.5, 0, Math.PI*2); ctx.fill();
      }
      ctx.fillStyle = '#d9a94a';
      for (const px of [-10,0,10]) { ctx.beginPath(); ctx.arc(x+px, y+16*scale, 1.5, 0, Math.PI*2); ctx.fill(); }
    } else if (lvl === 3) {
      // Epik altın kaide: çift şerit, köşe süsleri, parlayan rozet
      ctx.strokeStyle = '#ffd774'; ctx.lineWidth = 1.8;
      roundRectPath(x - 21*scale, y - 12*scale, 42*scale, 31*scale, 7*scale); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,235,160,0.55)'; ctx.lineWidth = 1;
      roundRectPath(x - 18*scale, y - 9*scale, 36*scale, 25*scale, 5*scale); ctx.stroke();
      for (const sx of [-1,1]) {
        ctx.fillStyle = '#ffdc82';
        ctx.beginPath(); ctx.moveTo(x + sx*18*scale, y - 13*scale);
        ctx.lineTo(x + sx*23*scale, y - 18*scale);
        ctx.lineTo(x + sx*15*scale, y - 16*scale); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.arc(x + sx*16*scale, y + 16*scale, 2.2, 0, Math.PI*2); ctx.fill();
      }
      const badge = ctx.createRadialGradient(x, y+15*scale, 0.5, x, y+15*scale, 5);
      badge.addColorStop(0,'#fff7c0'); badge.addColorStop(1,'#c8892d');
      ctx.fillStyle = badge; ctx.beginPath(); ctx.arc(x, y+15*scale, 4.2, 0, Math.PI*2); ctx.fill();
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

    // Seçili kule: daire değil, köşe parantezleri
    if (selectedTower === t && !ghost) {
      const r = 29*scale, k = 8;
      ctx.strokeStyle = '#fff3a8'; ctx.lineWidth = 2;
      for (const sx of [-1,1]) for (const sy of [-1,1]) {
        ctx.beginPath();
        ctx.moveTo(x + sx*(r-k), y + sy*r);
        ctx.lineTo(x + sx*r, y + sy*r);
        ctx.lineTo(x + sx*r, y + sy*(r-k));
        ctx.stroke();
      }
    }
    ctx.restore();
  }
  function roundRectPath(x,y,w,h,r){ ctx.beginPath(); ctx.moveTo(x+r,y); ctx.arcTo(x+w,y,x+w,y+h,r); ctx.arcTo(x+w,y+h,x,y+h,r); ctx.arcTo(x,y+h,x,y,r); ctx.arcTo(x,y,x+w,y,r); ctx.closePath(); }

  function drawArcherTower(x,y,angle,recoil,lvl){
    const wood = tierColors(lvl,'#6b4b2e','#8b5a2b','#96632f','#7d4a24');
    const cloth = tierColors(lvl,'#5d7355','#6fb36a','#79c474','#8ce09a');
    const bow = tierColors(lvl,'#9c7850','#c48a4a','#e2b45e','#ffd97a');
    ctx.fillStyle=wood; ctx.fillRect(x-5,y-6,10,20);
    ctx.fillStyle=cloth; ctx.beginPath(); ctx.arc(x,y-8,7,0,Math.PI*2); ctx.fill();
    ctx.strokeStyle= lvl>=2 ? '#e0b45c' : '#2f5f2f'; ctx.lineWidth=lvl>=2?1.6:1.2; ctx.stroke();
    ctx.fillStyle='#f2d2b6'; ctx.beginPath(); ctx.arc(x,y-16,4,0,Math.PI*2); ctx.fill();
    if (lvl===0) { ctx.fillStyle='rgba(130,70,30,0.5)'; ctx.fillRect(x-4,y-2,8,4); }
    if (lvl>=2) { ctx.fillStyle='#ffd97a'; ctx.fillRect(x-6,y-18,12,2.5); }
    if (lvl===3) { // epik yeşil pelerin + altın taç
      ctx.fillStyle='#2f8f5b'; ctx.beginPath(); ctx.moveTo(x-8,y-9); ctx.lineTo(x-12,y+8); ctx.lineTo(x+12,y+8); ctx.lineTo(x+8,y-9); ctx.closePath(); ctx.fill();
      ctx.fillStyle='#ffdf7a'; ctx.beginPath(); ctx.moveTo(x-7,y-19); ctx.lineTo(x-5,y-25); ctx.lineTo(x,y-21); ctx.lineTo(x+5,y-25); ctx.lineTo(x+7,y-19); ctx.closePath(); ctx.fill();
    }
    ctx.save(); ctx.translate(x,y-4); ctx.rotate(angle); const pull=recoil*5;
    ctx.strokeStyle=bow; ctx.lineWidth=lvl>=3?3.6:3; ctx.beginPath(); ctx.arc(8-pull*0.2,0,lvl>=3?16:14,-Math.PI/2,Math.PI/2); ctx.stroke();
    ctx.strokeStyle='#eee'; ctx.lineWidth=1; ctx.beginPath(); ctx.moveTo(8-pull*0.2,-14); ctx.lineTo(2-pull,0); ctx.lineTo(8-pull*0.2,14); ctx.stroke();
    if(lvl>=2){ ctx.strokeStyle='#ffe394'; ctx.lineWidth=1.8; ctx.beginPath(); ctx.moveTo(-2-pull,-5); ctx.lineTo(22-pull*0.3,-5); ctx.moveTo(-2-pull,5); ctx.lineTo(22-pull*0.3,5); ctx.stroke(); }
    if(lvl>=3){
      // çift altın yay kolu + parlayan ok ucu
      ctx.strokeStyle='#ffd76a'; ctx.lineWidth=2.2;
      ctx.beginPath(); ctx.moveTo(-4-pull,-8); ctx.lineTo(20-pull*0.3,-10); ctx.moveTo(-4-pull,8); ctx.lineTo(20-pull*0.3,10); ctx.stroke();
      ctx.fillStyle='#d8fff0'; ctx.beginPath(); ctx.moveTo(26-pull*0.3,0); ctx.lineTo(18-pull*0.3,-4); ctx.lineTo(18-pull*0.3,4); ctx.closePath(); ctx.fill();
    } else {
      ctx.fillStyle='#cfd8e3'; ctx.beginPath(); ctx.moveTo(24-pull*0.3,0); ctx.lineTo(18-pull*0.3,-3); ctx.lineTo(18-pull*0.3,3); ctx.closePath(); ctx.fill();
    }
    ctx.strokeStyle= lvl>=2 ? '#f2d387' : '#d7c29a'; ctx.lineWidth=2;
    ctx.beginPath(); ctx.moveTo(-2-pull,0); ctx.lineTo(22-pull*0.3,0); ctx.stroke();
    ctx.strokeStyle='#fff'; ctx.lineWidth=1.2; ctx.beginPath(); ctx.moveTo(-10-pull,0); ctx.lineTo(-14-pull,-3); ctx.moveTo(-10-pull,0); ctx.lineTo(-14-pull,3); ctx.stroke();
    ctx.restore();
  }

  function drawCannonTower(x,y,angle,recoil,lvl){
    const kick=recoil*4;
    const wood = tierColors(lvl,'#5a4635','#6a4a2d','#775334','#654020');
    const wheel = tierColors(lvl,'#4a3826','#5a3a1f','#684422','#4f3015');
    const rim = tierColors(lvl,'#7a6446','#8a6a45','#e0b45a','#ffd87a');
    // ahşap kaide
    ctx.fillStyle=wood; roundRectPath(x-18,y+2,36,14,5); ctx.fill();
    ctx.strokeStyle= lvl>=2?'#9c7735':'#3a2614'; ctx.lineWidth=1.4; ctx.stroke();
    // tekerlekler
    ctx.fillStyle=wheel;
    ctx.beginPath(); ctx.arc(x-14,y+12,7,0,Math.PI*2); ctx.fill();
    ctx.beginPath(); ctx.arc(x+14,y+12,7,0,Math.PI*2); ctx.fill();
    ctx.strokeStyle= lvl>=2?'#e3b75e':'#2d1b0e'; ctx.lineWidth=lvl>=3?2.2:1.5;
    ctx.beginPath(); ctx.arc(x-14,y+12,7,0,Math.PI*2); ctx.stroke();
    ctx.beginPath(); ctx.arc(x+14,y+12,7,0,Math.PI*2); ctx.stroke();
    ctx.fillStyle=rim; ctx.beginPath(); ctx.arc(x-14,y+12,2.5,0,Math.PI*2); ctx.fill(); ctx.beginPath(); ctx.arc(x+14,y+12,2.5,0,Math.PI*2); ctx.fill();
    // döner mafsallı taban
    ctx.fillStyle='#7b838f'; ctx.beginPath(); ctx.arc(x,y+1,6,0,Math.PI*2); ctx.fill(); ctx.strokeStyle='#3f4650'; ctx.stroke();
    // namlu: Lv0 paslı -> Lv1 çelik -> Lv2 altın işlemeli -> Lv3 epik
    ctx.save(); ctx.translate(x,y-2); ctx.rotate(angle); ctx.translate(-kick,0);
    const grad = ctx.createLinearGradient(0,-11,0,11);
    if (lvl===0){ grad.addColorStop(0,'#8b7059'); grad.addColorStop(0.5,'#6b4d3b'); grad.addColorStop(1,'#4a3226'); }
    else if (lvl===1){ grad.addColorStop(0,'#8a929d'); grad.addColorStop(0.5,'#5a616b'); grad.addColorStop(1,'#3f4650'); }
    else if (lvl===2){ grad.addColorStop(0,'#aeb8c4'); grad.addColorStop(0.5,'#6b7480'); grad.addColorStop(1,'#454d57'); }
    else { grad.addColorStop(0,'#ffe19a'); grad.addColorStop(0.3,'#8d95a3'); grad.addColorStop(0.7,'#4b5260'); grad.addColorStop(1,'#2b303a'); }
    const bw = [34,34,38,46][lvl], bh = [18,18,20,23][lvl];
    ctx.fillStyle=grad; ctx.strokeStyle= lvl>=3?'#e2b95a':'#2f353d'; ctx.lineWidth=lvl>=3?2.2:1.8;
    roundRectPath(-4,-bh/2,bw,bh,6); ctx.fill(); ctx.stroke();
    if (lvl===0){ // pas lekeleri ve çentik
      ctx.fillStyle='rgba(155,76,30,0.6)'; ctx.beginPath(); ctx.ellipse(12,-4,6,2.5,0.2,0,Math.PI*2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(26,4,5,2,-0.3,0,Math.PI*2); ctx.fill();
      ctx.strokeStyle='rgba(60,30,15,0.7)'; ctx.lineWidth=1; ctx.beginPath(); ctx.moveTo(18,-bh/2); ctx.lineTo(20,-bh/2+4); ctx.stroke();
    }
    // namlu bantları
    ctx.fillStyle= lvl>=2?'#d9ad51':'#4a515a'; ctx.fillRect(8,-bh/2,3,bh); ctx.fillRect(22,-bh/2,4,bh);
    if (lvl>=2){ ctx.strokeStyle='#ffe394'; ctx.lineWidth=1; ctx.beginPath(); ctx.moveTo(10,-bh/2+3); ctx.lineTo(20,-bh/2+3); ctx.moveTo(10,bh/2-3); ctx.lineTo(20,bh/2-3); ctx.stroke(); }
    // ağızlık
    ctx.fillStyle= lvl>=3?'#e6bc5c':'#4c545e'; ctx.fillRect(28+(bw-34),-bh/2-1,7,bh+2); ctx.strokeRect(28+(bw-34),-bh/2-1,7,bh+2);
    // kama/arkası
    ctx.fillStyle= lvl>=2?'#6c7480':'#59616c'; ctx.beginPath(); ctx.arc(-2,0,10,0,Math.PI*2); ctx.fill(); ctx.stroke();
    ctx.fillStyle= lvl>=3?'#ffe394':'#7f8792'; ctx.beginPath(); ctx.arc(-3,-2,4,0,Math.PI*2); ctx.fill();
    if (lvl===3){ // epik: altın kanatçıklar + ağızda kor ateş
      ctx.fillStyle='#ffd97a';
      ctx.beginPath(); ctx.moveTo(-6,-10); ctx.lineTo(-16,-18); ctx.lineTo(-2,-13); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-6,10); ctx.lineTo(-16,18); ctx.lineTo(-2,13); ctx.closePath(); ctx.fill();
      const ember = ctx.createRadialGradient(0,-6,1,0,0,12); ember.addColorStop(0,'#fff5c0'); ember.addColorStop(1,'rgba(255,130,40,0)');
      ctx.fillStyle=ember; ctx.beginPath(); ctx.arc(0,0,12,0,Math.PI*2); ctx.fill();
    }
    if(recoil>0.1){
      ctx.fillStyle=`rgba(255,210,120,${recoil*0.55})`; ctx.beginPath(); ctx.arc(36,0,6+recoil*5,0,Math.PI*2); ctx.fill();
      ctx.fillStyle=`rgba(120,120,120,${recoil*0.35})`; ctx.beginPath(); ctx.arc(40,-2,4+recoil*4,0,Math.PI*2); ctx.fill();
    }
    ctx.restore();
  }

  function drawIceTower(x,y,angle,pulse,lvl){
    const iceOuter = tierColors(lvl,'#8faab2','#9be7ff','#a4efff','#cbf8ff');
    const iceInner = tierColors(lvl,'#c3d7dc','#d8f7ff','#e6fbff','#ffffff');
    ctx.fillStyle=iceOuter; ctx.strokeStyle= lvl>=2?'#e5bd62':'#4fa7c7'; ctx.lineWidth=lvl>=2?2.4:2;
    ctx.beginPath(); ctx.moveTo(x,y-22); ctx.lineTo(x+14,y-2); ctx.lineTo(x+8,y+16); ctx.lineTo(x-8,y+16); ctx.lineTo(x-14,y-2); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle=iceInner; ctx.beginPath(); ctx.moveTo(x,y-14-(lvl>=3?3:0)); ctx.lineTo(x+7+(lvl>=3?2:0),y-2); ctx.lineTo(x,y+10); ctx.lineTo(x-7-(lvl>=3?2:0),y-2); ctx.closePath(); ctx.fill();
    if (lvl===0){ ctx.strokeStyle='rgba(90,110,115,0.65)'; ctx.lineWidth=1; ctx.beginPath(); ctx.moveTo(x-8,y-2); ctx.lineTo(x-2,y+6); ctx.lineTo(x+4,y+3); ctx.stroke(); }
    if (lvl>=2){ // altın kristal kakma
      ctx.strokeStyle='#ffd97a'; ctx.lineWidth=1.5; ctx.beginPath(); ctx.moveTo(x,y-20); ctx.lineTo(x+11,y-2); ctx.lineTo(x+6,y+13); ctx.moveTo(x,y-20); ctx.lineTo(x-11,y-2); ctx.lineTo(x-6,y+13); ctx.stroke();
    }
    if(lvl>=3){
      ctx.fillStyle='#ecfdff'; ctx.beginPath(); ctx.moveTo(x-10,y-8); ctx.lineTo(x-18,y-2); ctx.lineTo(x-8,y+4); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(x+10,y-8); ctx.lineTo(x+18,y-2); ctx.lineTo(x+8,y+4); ctx.closePath(); ctx.fill();
      ctx.fillStyle='#ffe796'; ctx.beginPath(); ctx.moveTo(x,y-30); ctx.lineTo(x+4,y-24); ctx.lineTo(x,y-19); ctx.lineTo(x-4,y-24); ctx.closePath(); ctx.fill();
    }
    if(pulse>0.05){ ctx.fillStyle=`rgba(180,245,255,${pulse*0.35})`; ctx.beginPath(); ctx.arc(x,y-6,16,0,Math.PI*2); ctx.fill(); }
    ctx.save(); ctx.translate(x,y-4); ctx.rotate(angle); ctx.fillStyle='#bff2ff'; ctx.beginPath(); ctx.moveTo(20,0); ctx.lineTo(6,-5); ctx.lineTo(6,5); ctx.closePath(); ctx.fill(); ctx.restore();
  }

  function drawSniperTower(x,y,angle,recoil,lvl){
    const kick=recoil*5;
    ctx.strokeStyle= lvl>=2?'#b89448':'#6b6f78'; ctx.lineWidth=3;
    ctx.beginPath(); ctx.moveTo(x,y-4); ctx.lineTo(x-14,y+16); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x,y-4); ctx.lineTo(x+14,y+16); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x,y-4); ctx.lineTo(x,y+16); ctx.stroke();
    ctx.save(); ctx.translate(x,y-8); ctx.rotate(angle); ctx.translate(-kick,0);
    ctx.fillStyle= tierColors(lvl,'#6f5a7b','#7b5fa0','#8767ad','#9d73cf');
    ctx.strokeStyle= lvl>=2?'#e0b65c':'#3e2d57'; ctx.lineWidth=lvl>=2?2.2:2;
    roundRectPath(-6,-6,34,10,3); ctx.fill(); ctx.stroke();
    ctx.fillStyle= lvl===0?'#8f847c':(lvl>=3?'#cfd6e6':'#8d90a0'); ctx.fillRect(10,-3,lvl>=3?46:(lvl>=2?36:30),6);
    if (lvl===0){ ctx.fillStyle='rgba(145,78,35,0.55)'; ctx.fillRect(16,-3,8,3); }
    if(lvl>=2){ ctx.fillStyle='#ffd97a'; ctx.fillRect(46,-2,4,4); }
    ctx.fillStyle= lvl>=3?'#a47bff':'#5a6ad8'; ctx.fillRect(2,-10,lvl>=3?22:14,4);
    if(lvl>=3){
      ctx.strokeStyle='#ffe394'; ctx.lineWidth=1.4; ctx.beginPath(); ctx.arc(34,-9,5,0,Math.PI*2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(28,-9); ctx.lineTo(40,-9); ctx.moveTo(34,-15); ctx.lineTo(34,-3); ctx.stroke();
      ctx.fillStyle='#fff3b0'; ctx.beginPath(); ctx.moveTo(0,-10); ctx.lineTo(-7,-16); ctx.lineTo(4,-14); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle='#d7d9e2'; ctx.beginPath(); ctx.moveTo(lvl>=3?50:42,0); ctx.lineTo(lvl>=3?41:34,-3); ctx.lineTo(lvl>=3?41:34,3); ctx.closePath(); ctx.fill();
    if(recoil>0.1){ ctx.fillStyle=`rgba(220,210,255,${recoil*0.4})`; ctx.beginPath(); ctx.arc(44,0,4+recoil*3,0,Math.PI*2); ctx.fill(); }
    ctx.restore();
  }

  function drawMortarTower(x,y,angle,recoil,lvl){
    const kick=recoil*3;
    ctx.fillStyle= tierColors(lvl,'#4f4134','#5f4a36','#68503a','#4b3826');
    ctx.beginPath(); ctx.ellipse(x,y+10,20,9,0,0,Math.PI*2); ctx.fill();
    ctx.strokeStyle= lvl>=2?'#c69a45':'#3a2a1a'; ctx.lineWidth=lvl>=2?2:1.4; ctx.stroke();
    ctx.strokeStyle= lvl>=2?'#8f7444':'#6a5a48'; ctx.lineWidth=3.2; ctx.lineCap='round';
    ctx.beginPath(); ctx.moveTo(x-8,y+2); ctx.lineTo(x-16,y+16); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x+8,y+2); ctx.lineTo(x+16,y+16); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x,y+4); ctx.lineTo(x,y+17); ctx.stroke();
    ctx.fillStyle= lvl>=2?'#b38d46':'#7a6a58'; ctx.beginPath(); ctx.ellipse(x,y+4,12,6,0,0,Math.PI*2); ctx.fill();
    ctx.strokeStyle= lvl>=2?'#ffda7a':'#4a3d31'; ctx.lineWidth=1.2; ctx.stroke();
    ctx.save(); ctx.translate(x,y-1); ctx.rotate(angle - Math.PI/2*0.38); ctx.translate(0,kick);
    const body = ctx.createLinearGradient(-12,0,12,0);
    if (lvl===0){ body.addColorStop(0,'#5b4a3a'); body.addColorStop(0.5,'#8a6b4f'); body.addColorStop(1,'#4a3a2c'); }
    else if (lvl<=2){ body.addColorStop(0,'#6b5845'); body.addColorStop(0.5,'#9a8468'); body.addColorStop(1,'#5a4938'); }
    else { body.addColorStop(0,'#c99a4a'); body.addColorStop(0.5,'#ffe09a'); body.addColorStop(1,'#7d5a28'); }
    ctx.fillStyle=body; ctx.strokeStyle= lvl>=3?'#ffe9a6':'#3f3125'; ctx.lineWidth=lvl>=3?2.2:1.8;
    const mw = [22,22,24,28][lvl]; roundRectPath(-mw/2,-20,mw,34,7); ctx.fill(); ctx.stroke();
    if (lvl===0){ ctx.fillStyle='rgba(150,74,30,0.55)'; ctx.beginPath(); ctx.ellipse(4,-6,5,2.5,0.3,0,Math.PI*2); ctx.fill(); }
    ctx.strokeStyle= lvl>=2?'#ffda7a':'#4a3d2f'; ctx.lineWidth=lvl>=2?1.8:1.4;
    ctx.beginPath(); ctx.moveTo(-10,-8); ctx.lineTo(10,-8); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-10,4); ctx.lineTo(10,4); ctx.stroke();
    ctx.fillStyle= lvl>=3?'#ffdf86':'#7d6a56'; ctx.beginPath(); ctx.ellipse(0,-20,mw/2,4.5,0,0,Math.PI*2); ctx.fill(); ctx.strokeStyle='#3f3125'; ctx.stroke();
    ctx.fillStyle= lvl>=3?'#ff8a3a':'#2f2a26'; ctx.beginPath(); ctx.ellipse(0,-20,mw/2-3.5,3,0,0,Math.PI*2); ctx.fill();
    ctx.fillStyle= lvl>=2?'#e0b85e':'#6f6256'; ctx.beginPath(); ctx.arc(0,14,4,0,Math.PI*2); ctx.fill(); ctx.stroke();
    if (lvl===3){ // epik kanatlı kalkan
      ctx.fillStyle='#ffd87a';
      ctx.beginPath(); ctx.moveTo(-mw/2,-14); ctx.lineTo(-mw/2-11,-22); ctx.lineTo(-mw/2-3,-5); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(mw/2,-14); ctx.lineTo(mw/2+11,-22); ctx.lineTo(mw/2+3,-5); ctx.closePath(); ctx.fill();
    }
    if(recoil>0.1){
      ctx.fillStyle=`rgba(255,190,100,${recoil*0.45})`; ctx.beginPath(); ctx.ellipse(0,-26,9,5,0,0,Math.PI*2); ctx.fill();
      ctx.fillStyle=`rgba(90,90,90,${recoil*0.25})`; ctx.beginPath(); ctx.ellipse(-2,-30,5+recoil*3,3+recoil*2,0,0,Math.PI*2); ctx.fill();
    }
    ctx.restore();
    ctx.fillStyle= lvl>=2?'#9e7d46':'#7b6a57'; ctx.beginPath(); ctx.moveTo(x-12,y-2); ctx.lineTo(x+12,y-2); ctx.lineTo(x+9,y+8); ctx.lineTo(x-9,y+8); ctx.closePath(); ctx.fill();
    ctx.strokeStyle= lvl>=2?'#ffdc82':'#3f3328'; ctx.lineWidth=lvl>=2?1.6:1.2; ctx.stroke();
  }

  function drawTeslaTower(x,y,angle,pulse,linkCount,lvl){
    const glow=0.5+pulse*0.5;
    ctx.fillStyle= tierColors(lvl,'#534532','#6a5a3a','#6e5a36','#5c4624'); roundRectPath(x-14,y+2,28,14,5); ctx.fill(); ctx.strokeStyle= lvl>=2?'#d8ad52':'#3f3523'; ctx.lineWidth=lvl>=2?1.8:1.4; ctx.stroke();
    ctx.strokeStyle= lvl>=2?'#f0cf7a':'#7b838c'; ctx.lineWidth=2.2;
    ctx.beginPath(); ctx.moveTo(x-8,y+2); ctx.lineTo(x-4,y-8); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x+8,y+2); ctx.lineTo(x+4,y-8); ctx.stroke();
    const coilGrad = ctx.createLinearGradient(x-10,y-18,x+10,y+6);
    if (lvl===0){ coilGrad.addColorStop(0,'#8a8276'); coilGrad.addColorStop(0.5,'#6a655c'); coilGrad.addColorStop(1,'#4c4841'); }
    else if (lvl<=2){ coilGrad.addColorStop(0,'#aeb7c2'); coilGrad.addColorStop(0.5,'#7a838d'); coilGrad.addColorStop(1,'#5a636d'); }
    else { coilGrad.addColorStop(0,'#ffe5a0'); coilGrad.addColorStop(0.5,'#a0acbd'); coilGrad.addColorStop(1,'#586478'); }
    ctx.fillStyle=coilGrad; ctx.strokeStyle= lvl>=3?'#ffd97a':'#404852'; ctx.lineWidth=1.8; roundRectPath(x-10,y-16,20,24,6); ctx.fill(); ctx.stroke();
    ctx.strokeStyle= lvl===0?'#967046':(lvl>=2?'#ffd36a':'#d6a85a'); ctx.lineWidth=2.2;
    for(let i=0;i<(lvl>=3?5:4);i++){ ctx.beginPath(); ctx.ellipse(x,y-12+i*5,(lvl>=3?12:11),3.2,0,0,Math.PI*2); ctx.stroke(); }
    if(lvl>=2){ ctx.strokeStyle='#fff0b0'; ctx.lineWidth=1.3; for(let i=0;i<3;i++){ ctx.beginPath(); ctx.ellipse(x,y-14+i*5,12.5,3.6,0,0,Math.PI*2); ctx.stroke(); } }
    ctx.fillStyle= lvl>=2?'#c89b47':'#8a6a45'; ctx.beginPath(); ctx.ellipse(x,y-18,10,4,0,0,Math.PI*2); ctx.fill(); ctx.strokeStyle='#4a3a24'; ctx.stroke();
    ctx.strokeStyle= lvl>=2?'#ffe394':'#9aa3ad'; ctx.lineWidth=2;
    const rodCount = lvl>=3 ? 5 : (lvl>=2 ? 4 : 3);
    for(let i=0;i<rodCount;i++){ const k=i-(rodCount-1)/2; ctx.beginPath(); ctx.moveTo(x+k*5,y-20); ctx.lineTo(x+k*9,y-30-Math.abs(k)*1.5); ctx.stroke(); ctx.fillStyle= lvl>=3?'#fff2b8':'#cfd6df'; ctx.beginPath(); ctx.arc(x+k*9,y-30-Math.abs(k)*1.5,2.2,0,Math.PI*2); ctx.fill(); }
    ctx.fillStyle=`rgba(120,210,255,${0.18+glow*0.18})`; ctx.beginPath(); ctx.arc(x,y-24,18,0,Math.PI*2); ctx.fill();
    ctx.fillStyle=`rgba(255,245,150,${0.22+glow*0.25})`; ctx.beginPath(); ctx.arc(x,y-24,12,0,Math.PI*2); ctx.fill();
    const orb = ctx.createRadialGradient(x-3,y-27,2,x,y-24,9); orb.addColorStop(0,'#ffffff'); orb.addColorStop(0.4,'#fff08a'); orb.addColorStop(1,'#7fd8ff');
    ctx.fillStyle=orb; ctx.beginPath(); ctx.arc(x,y-24,lvl>=3?10:8,0,Math.PI*2); ctx.fill(); ctx.strokeStyle='#fff8bf'; ctx.lineWidth=1.4; ctx.stroke();
    if (lvl===3){ // epik: yüzen altın halka yerine taç dişleri ve parlayan çekirdek
      ctx.strokeStyle='#ffdf7a'; ctx.lineWidth=1.6;
      for(let i=0;i<6;i++){ const a=i*Math.PI/3 + performance.now()*0.0008; ctx.beginPath(); ctx.moveTo(x+Math.cos(a)*13,y-24+Math.sin(a)*7); ctx.lineTo(x+Math.cos(a)*19,y-24+Math.sin(a)*11); ctx.stroke(); }
    }
    if(linkCount>0 || pulse>0.2){
      ctx.strokeStyle='rgba(190,245,255,0.95)'; ctx.lineWidth=1.5;
      for(let i=0;i<4;i++){
        const a=(performance.now()*0.012+i*1.57);
        const r1=7,r2=15+Math.sin(performance.now()*0.02+i)*3;
        ctx.beginPath(); ctx.moveTo(x+Math.cos(a)*r1,y-24+Math.sin(a)*r1); ctx.lineTo(x+Math.cos(a+0.35)*r2,y-24+Math.sin(a+0.35)*r2); ctx.stroke();
      }
    }
  }

  function drawFlameTower(x,y,angle,pulse,lvl){
    const iron = tierColors(lvl,'#4a423b','#4a4e55','#525760','#3d414a');
    ctx.fillStyle= tierColors(lvl,'#4f4238','#5a4a3c','#63503d','#56412c'); roundRectPath(x-15,y+2,30,13,5); ctx.fill(); ctx.strokeStyle= lvl>=2?'#d8a94c':'#35281f'; ctx.lineWidth=lvl>=2?1.8:1.4; ctx.stroke();
    ctx.fillStyle=iron; ctx.beginPath(); ctx.moveTo(x-13,y-4); ctx.lineTo(x+13,y-4); ctx.lineTo(x+9,y+7); ctx.lineTo(x-9,y+7); ctx.closePath(); ctx.fill();
    ctx.strokeStyle= lvl>=2?'#f0c565':'#2c3036'; ctx.stroke();
    ctx.save(); ctx.translate(x,y-6); ctx.rotate(angle);
    ctx.fillStyle= lvl===0?'#5f5a54':(lvl>=3?'#d7a64b':'#6e737b');
    ctx.strokeStyle= lvl>=2?'#ffd97a':'#34383e'; ctx.lineWidth=lvl>=3?2:1.5;
    roundRectPath(-2,-5,lvl>=3?26:(lvl>=2?22:18),10,3); ctx.fill(); ctx.stroke();
    ctx.fillStyle= lvl>=3?'#ff9d3a':'#3f444b'; ctx.fillRect(lvl>=3?24:(lvl>=2?20:14),-6,4,12);
    if (lvl===3){ // epik: altın ejder ağzı dişleri
      ctx.fillStyle='#ffe394';
      for (const sy of [-6,6]) { ctx.beginPath(); ctx.moveTo(20,sy); ctx.lineTo(28,sy - Math.sign(sy)*2); ctx.lineTo(22,sy - Math.sign(sy)*4); ctx.closePath(); ctx.fill(); }
    }
    ctx.restore();
    const t = performance.now() * 0.018;
    const flick = 0.5 + 0.5 * Math.sin(t);
    ctx.fillStyle = `rgba(255,110,40,${0.22 + pulse*0.25})`; ctx.beginPath(); ctx.arc(x, y - 12, 14 + flick*4, 0, Math.PI*2); ctx.fill();
    ctx.fillStyle='#ff6b2a'; ctx.beginPath(); ctx.moveTo(x-6,y-6); ctx.quadraticCurveTo(x-10,y-17,x,y-25-4*pulse-(lvl>=3?4:0)); ctx.quadraticCurveTo(x+10,y-17,x+6,y-6); ctx.closePath(); ctx.fill();
    ctx.fillStyle='#ffd15a'; ctx.beginPath(); ctx.moveTo(x-3,y-6); ctx.quadraticCurveTo(x-4,y-15,x,y-19-3*pulse); ctx.quadraticCurveTo(x+4,y-15,x+3,y-6); ctx.closePath(); ctx.fill();
    if (pulse > 0.15) {
      ctx.save(); ctx.translate(x, y - 6); ctx.rotate(angle);
      const reach = 24 + 16 * pulse + flick * 5 + lvl * 3;
      for (let i = 0; i < 3; i++) {
        const spread = (i - 1) * 0.16;
        const len = reach * (i === 1 ? 1 : 0.78) * (0.85 + 0.15 * Math.sin(t * 1.7 + i * 2));
        ctx.save(); ctx.rotate(spread);
        const grad = ctx.createLinearGradient(6, 0, len, 0);
        grad.addColorStop(0, i === 1 ? 'rgba(255,245,170,0.95)' : 'rgba(255,190,70,0.85)');
        grad.addColorStop(0.45, 'rgba(255,115,35,0.85)');
        grad.addColorStop(1, 'rgba(190,35,10,0)');
        ctx.fillStyle = grad;
        const wob = Math.sin(t * 2.2 + i) * 3;
        ctx.beginPath(); ctx.moveTo(8, -5);
        ctx.quadraticCurveTo(len*0.45, -9 + wob, len, wob*0.6);
        ctx.quadraticCurveTo(len*0.45, 9 + wob, 8, 5);
        ctx.closePath(); ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    }
  }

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
      if (e.burnTimer > 0) {
        const flick = 0.5 + 0.5*Math.sin(performance.now()*0.025 + e.x);
        ctx.fillStyle = `rgba(255,110,35,${0.35 + flick*0.3})`;
        ctx.beginPath(); ctx.moveTo(e.x - e.radius*0.7, e.y - e.radius*0.3);
        ctx.quadraticCurveTo(e.x - e.radius*0.5, e.y - e.radius - 7*flick, e.x, e.y - e.radius - 13*flick);
        ctx.quadraticCurveTo(e.x + e.radius*0.5, e.y - e.radius - 7*flick, e.x + e.radius*0.7, e.y - e.radius*0.3);
        ctx.closePath(); ctx.fill();
      }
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
    function drawParticles() {
      for (const p of particles) {
        const a = clamp(p.life / (p.maxLife || 0.8), 0, 1);
        ctx.globalAlpha = a;
        if (p.kind === 'flame') {
          const r = (p.r || 6) * (0.65 + (1 - a) * 0.85);
          const grad = ctx.createRadialGradient(p.x, p.y, 0.5, p.x, p.y, r);
          grad.addColorStop(0, p.hot ? '#fff6c8' : '#ffe070');
          grad.addColorStop(0.45, '#ff9a32');
          grad.addColorStop(1, 'rgba(220,45,15,0)');
          ctx.fillStyle = grad; ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI*2); ctx.fill();
        }
        else if (p.color === 'ring') { ctx.strokeStyle = `rgba(255,210,120,${a})`; ctx.lineWidth = 3 * a; const r = p.r * (1.1 - a*0.3); ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(4, r), 0, Math.PI*2); ctx.stroke(); }
        else { ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, p.r || 2, 0, Math.PI*2); ctx.fill(); }
      }
      ctx.globalAlpha = 1;
    }
  function drawFloatTexts() { for (const f of floatTexts) { const a = clamp(f.life / 0.9, 0, 1); ctx.globalAlpha = a; ctx.fillStyle = f.color || '#fff'; ctx.font = 'bold 12px Segoe UI'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(f.text, f.x, f.y); } ctx.globalAlpha = 1; }

  function drawHover() { if (!hoverPos || !dragTypeId) return; const type = TOWER_TYPES.find(t => t.id === dragTypeId); if (!type) return; const check = canPlaceTower(dragTypeId, hoverPos.x, hoverPos.y, null); const ok = check.ok; ctx.save(); ctx.globalAlpha = 0.18; ctx.fillStyle = ok ? '#9dffad' : '#ff8f8f'; ctx.beginPath(); ctx.arc(hoverPos.x, hoverPos.y, type.range, 0, Math.PI*2); ctx.fill(); ctx.globalAlpha = 0.8; ctx.strokeStyle = ok ? '#9dffad' : '#ff8f8f'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(hoverPos.x, hoverPos.y, type.range, 0, Math.PI*2); ctx.stroke(); const fakeTower = { typeId: type.id, angle: 0, recoil:0, shootPulse:0, links:[], level:0 }; drawTowerAt(fakeTower, hoverPos.x, hoverPos.y, true); if (!ok) { ctx.globalAlpha=1; ctx.fillStyle='rgba(0,0,0,0.75)'; const msg=check.reason; ctx.font='12px Segoe UI'; const w=ctx.measureText(msg).width+14; ctx.fillRect(hoverPos.x-w/2, hoverPos.y-48, w, 22); ctx.fillStyle='#ffd2d2'; ctx.textAlign='center'; ctx.textBaseline='middle'; ctx.fillText(msg, hoverPos.x, hoverPos.y-37); } ctx.restore(); }  function drawMovePreview() { if (!movingTower) return; const t=movingTower.tower; const type=TOWER_TYPES.find(tt=>tt.id===t.typeId); if(!type) return; const pos=hoverPos||{x:t.x,y:t.y}; const check=canPlaceTower(t.typeId,pos.x,pos.y,t); const ok=check.ok; ctx.save(); ctx.globalAlpha=0.15; ctx.fillStyle=ok?'#9dffad':'#ff8f8f'; ctx.beginPath(); ctx.arc(pos.x,pos.y,towerStats(t).range,0,Math.PI*2); ctx.fill(); ctx.globalAlpha=0.9; ctx.strokeStyle=ok?'#9dffad':'#ff8f8f'; ctx.lineWidth=2; ctx.beginPath(); ctx.arc(pos.x,pos.y,towerStats(t).range,0,Math.PI*2); ctx.stroke(); drawTowerAt(t,pos.x,pos.y,true); ctx.globalAlpha=1; ctx.fillStyle='rgba(0,0,0,0.7)'; const msg=ok?'Bırak: taşı | Sağ tık: iptal':check.reason; ctx.font='12px Segoe UI'; const w=ctx.measureText(msg).width+14; ctx.fillRect(pos.x-w/2,pos.y-52,w,22); ctx.fillStyle=ok?'#eaffea':'#ffd2d2'; ctx.textAlign='center'; ctx.textBaseline='middle'; ctx.fillText(msg,pos.x,pos.y-41); ctx.restore(); }
  function drawSelectedRange() { if (!selectedTower || !towers.includes(selectedTower)) return; if (movingTower && movingTower.tower === selectedTower) return; const t=selectedTower; const stats=towerStats(t); ctx.save(); ctx.globalAlpha=0.12; ctx.fillStyle=stats.type.color; ctx.beginPath(); ctx.arc(t.x,t.y,stats.range,0,Math.PI*2); ctx.fill(); ctx.globalAlpha=0.7; ctx.strokeStyle=stats.type.color; ctx.lineWidth=2; ctx.setLineDash([6,4]); ctx.beginPath(); ctx.arc(t.x,t.y,stats.range,0,Math.PI*2); ctx.stroke(); ctx.setLineDash([]); ctx.restore(); }
  function drawTopHint() { const lvl=getLevel(); if(!lvl) return; ctx.save(); ctx.fillStyle='rgba(0,0,0,0.35)'; roundRectPath(10,52,650,24,6); ctx.fill(); ctx.fillStyle='#e9eef7'; ctx.font='12px Segoe UI'; ctx.textAlign='left'; ctx.textBaseline='middle'; const refundInfo = (waveIndex===0 && !waveInProgress) ? '1. dalga başlamadan: tam iade' : 'Satış: %70 iade'; const speedLabel = paused ? 'DURAKLATILDI' : `Hız x${gameSpeed}`; ctx.fillText(`${lvl.name}  |  ${refundInfo}  |  +2g/ölüm  |  ${speedLabel}`, 18, 64); ctx.restore(); }

  // ---------- Input / interaction ----------
  function cancelMove() { if (movingTower) { movingTower.tower.x = movingTower.origX; movingTower.tower.y = movingTower.origY; movingTower = null; moveOrigin = null; } }
  function commitMove(pos) { if (!movingTower) return false; const t=movingTower.tower; const check=canPlaceTower(t.typeId,pos.x,pos.y,t); if (check.ok) { t.x=pos.x; t.y=pos.y; spawnParticles(t.x,t.y,'#9dffad',6); movingTower=null; moveOrigin=null; sfxPlace(); updateTowerInfoIfSelected(); return true; } cancelMove(); return false; }

  function snapFeedback(pos) {
    if (!pos || (!dragTypeId && !movingTower)) return;
    const ignore = movingTower ? movingTower.tower : null;
    const typeId = ignore ? ignore.typeId : dragTypeId;
    const ok = canPlaceTower(typeId, pos.x, pos.y, ignore).ok;
    const key = Math.round(pos.x/10) + ',' + Math.round(pos.y/10) + ':' + ok;
    if (ok && (!lastSnapValid || key !== lastSnapKey)) sfxSnap();
    lastSnapValid = ok; lastSnapKey = key;
  }
  canvas.addEventListener('dragover', (e) => { e.preventDefault(); hoverPos = getCanvasPos(e); snapFeedback(hoverPos); });
  canvas.addEventListener('dragleave', () => { if (!movingTower) hoverPos = null; });
  canvas.addEventListener('drop', (e) => {
    e.preventDefault(); const pos = getCanvasPos(e);
    const typeId = e.dataTransfer.getData('text/plain') || dragTypeId;
    if (typeId) placeTower(typeId, pos.x, pos.y);
    hoverPos=null; dragTypeId=null; lastSnapValid=false; lastSnapKey='';
    hideTowerInfo();
    document.querySelectorAll('.card').forEach(c=>c.style.outline='');
  });
  canvas.addEventListener('pointermove', (e) => {
    const pos = getCanvasPos(e);
    if (dragTypeId || movingTower) { hoverPos = pos; snapFeedback(pos); }
    else hoverPos = null;
  });
  canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    resumeAudio(); startMusic(bossActive()?'boss':'battle');
    if (dragTypeId) { hideTowerInfo(); return; }
    if (waveInProgress || gameOver || levelCleared || paused) return;
    const pos=getCanvasPos(e); const t=towerAt(pos.x,pos.y);
    if (t) {
      // Sürükleme başlarken yükseltme/bilgi paneli KAPALI kalır
      movingTower={tower:t, origX:t.x, origY:t.y}; moveOrigin=pos; hoverPos=pos;
      suppressNextClick=true; hideTowerInfo();
    }
  });
  window.addEventListener('pointermove', (e) => {
    if (pointerDrag && (pointerDrag.pointerId === e.pointerId || e.pointerType === 'mouse')) {
      const dx = e.clientX - pointerDrag.startX, dy = e.clientY - pointerDrag.startY;
      if (!pointerDrag.moved && Math.hypot(dx,dy) > 6) pointerDrag.moved = true;
      const rect = canvas.getBoundingClientRect();
      const overCanvas = e.clientX >= rect.left && e.clientX <= rect.right && e.clientY >= rect.top && e.clientY <= rect.bottom;
      if (overCanvas) { hoverPos = getCanvasPos(e); snapFeedback(hoverPos); dragTypeId = pointerDrag.typeId; }
      else { hoverPos = null; }
      return;
    }
    if (!movingTower) return;
    hoverPos = getCanvasPos(e); snapFeedback(hoverPos);
  });
  window.addEventListener('pointerup', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (pointerDrag && (pointerDrag.pointerId === e.pointerId || e.pointerType === 'mouse')) {
      const rect = canvas.getBoundingClientRect();
      const overCanvas = e.clientX >= rect.left && e.clientX <= rect.right && e.clientY >= rect.top && e.clientY <= rect.bottom;
      const pos = overCanvas ? getCanvasPos(e) : null;
      if (pointerDrag.moved || overCanvas) {
        clearPointerDrag(pos);
      } else {
        // kısa dokunuş: seç
        const keep = pointerDrag.typeId;
        pointerDrag = null; hoverPos = null; lastSnapValid=false; lastSnapKey='';
        document.querySelectorAll('.card').forEach(c=>{ c.classList.remove('dragging'); c.style.outline = (c.dataset.typeId===keep ? '2px solid #6fd37a' : ''); });
        dragTypeId = keep;
      }
      return;
    }
    if (!movingTower) return;
    const pos=getCanvasPos(e);
    const dx=pos.x-(moveOrigin?moveOrigin.x:pos.x), dy=pos.y-(moveOrigin?moveOrigin.y:pos.y);
    const movedDist=Math.hypot(dx,dy);
    if (movedDist < 5) { cancelMove(); suppressNextClick=false; hoverPos=null; return; } // kısa tık: bilgi paneli açılabilir
    commitMove(pos); suppressNextClick=true; hoverPos=null; lastSnapValid=false; lastSnapKey='';
  });
  window.addEventListener('pointercancel', () => { if (movingTower) { cancelMove(); hoverPos=null; suppressNextClick=true; } });
  canvas.addEventListener('click', (e) => {
    if (suppressNextClick) { suppressNextClick=false; return; } if (movingTower) return;
    const pos=getCanvasPos(e);
    if (dragTypeId) {
      const placed = placeTower(dragTypeId, pos.x, pos.y);
      if (placed) { const type=TOWER_TYPES.find(t=>t.id===dragTypeId); if(!type || money < type.cost){ dragTypeId=null; document.querySelectorAll('.card').forEach(c=>c.style.outline=''); } }
      hideTowerInfo(); return;
    }
    const t=towerAt(pos.x,pos.y); if (t) showTowerInfo(t); else hideTowerInfo();
  });
  canvas.addEventListener('contextmenu', (e) => { e.preventDefault(); if (movingTower) { cancelMove(); hideTowerInfo(); return; } const pos=getCanvasPos(e); sellTowerAt(pos.x,pos.y); });

  // ---------- Buttons / UI events ----------
  document.getElementById('playBtn').addEventListener('click', () => { sfxClick(); showLevelScreen(); });
  document.getElementById('menuSettingsBtn').addEventListener('click', () => { sfxClick(); showScreen('settings'); });
  document.getElementById('settingsBackBtn').addEventListener('click', () => { sfxClick(); showScreen('menu'); });
  document.getElementById('levelsBackBtn').addEventListener('click', () => { sfxClick(); showScreen('menu'); });
  document.getElementById('backToLevelsBtn').addEventListener('click', () => { sfxClick(); leaveGameToLevels(); });
  document.getElementById('pauseToLevelsBtn').addEventListener('click', () => { sfxClick(); leaveGameToLevels(); });

  toggleCardsBtn.addEventListener('click', () => {
    const willOpen = cardPanel.classList.contains('closed');
    cardPanel.classList.toggle('closed', !willOpen);
    cardPanel.classList.toggle('open', willOpen);
  });
  closeCardsBtn.addEventListener('click', () => { cardPanel.classList.add('closed'); cardPanel.classList.remove('open'); });
  const wavePreviewToggle = document.getElementById('wavePreviewToggle');
  const wavePreviewEl = document.getElementById('wavePreview');
  if (wavePreviewToggle && wavePreviewEl) {
    wavePreviewToggle.addEventListener('click', () => {
      wavePreviewEl.classList.toggle('collapsed');
      const ch = document.getElementById('wpChevron');
      if (ch) ch.textContent = wavePreviewEl.classList.contains('collapsed') ? '▸' : '▾';
    });
  }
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

  // Mobil alt bar
  const mMenuBtn = document.getElementById('mMenuBtn');
  const mCardsBtn = document.getElementById('mCardsBtn');
  const mSpeedBtn = document.getElementById('mSpeedBtn');
  const mPauseBtn = document.getElementById('mPauseBtn');
  const mWaveBtn = document.getElementById('mWaveBtn');
  function updateMobileBar() {
    if (mSpeedBtn) mSpeedBtn.textContent = `x${gameSpeed}`;
    if (mPauseBtn) mPauseBtn.textContent = paused ? 'Devam' : 'Duraklat';
    if (mWaveBtn) { mWaveBtn.disabled = startWaveBtn.disabled; mWaveBtn.textContent = waveInProgress ? 'Dalga...' : 'Dalga'; }
  }
  if (mMenuBtn) mMenuBtn.addEventListener('click', () => { showPause(); updateMobileBar(); });
  if (mCardsBtn) mCardsBtn.addEventListener('click', () => {
    const willOpen = cardPanel.classList.contains('closed');
    cardPanel.classList.toggle('closed', !willOpen);
    cardPanel.classList.toggle('open', willOpen);
    cardPanel.style.display = '';
  });
  if (mSpeedBtn) mSpeedBtn.addEventListener('click', () => { setSpeed(gameSpeed === 1 ? 2 : (gameSpeed === 2 ? 3 : 1)); updateMobileBar(); });
  if (mPauseBtn) mPauseBtn.addEventListener('click', () => { togglePause(); updateMobileBar(); });
  if (mWaveBtn) mWaveBtn.addEventListener('click', () => { resumeAudio(); startMusic(bossActive()?'boss':'battle'); startWave(); updateMobileBar(); });
  document.addEventListener('fullscreenchange', updateMobileBar);

  // ---------- Settings (kalıcı) ----------
  function syncSettingsFromUI() {
    settings.musicOn = musicToggle.checked;
    settings.sfxOn = sfxToggle.checked;
    settings.musicVol = Number(musicVolume.value) / 100;
    settings.sfxVol = Number(sfxVolume.value) / 100;
    settings.shake = shakeToggle.checked;
    if (compactCardsToggle) settings.compactCards = compactCardsToggle.checked;
    if (pauseCompactCardsToggle) settings.compactCards = pauseCompactCardsToggle.checked || settings.compactCards; // handled below
    musicOn = settings.musicOn; sfxOn = settings.sfxOn;
    setMusicVolume(settings.musicVol); setSfxVolume(settings.sfxVol);
    shakeEnabled = settings.shake;
    pauseMusicToggle.checked = settings.musicOn; pauseSfxToggle.checked = settings.sfxOn;
    pauseMusicVolume.value = Math.round(settings.musicVol * 100);
    pauseSfxVolume.value = Math.round(settings.sfxVol * 100);
    if (compactCardsToggle) compactCardsToggle.checked = !!settings.compactCards;
    if (pauseCompactCardsToggle) pauseCompactCardsToggle.checked = !!settings.compactCards;
    saveSettings();
    if (musicOn && !musicTimer) startMusic(musicMode || 'menu');
    applyCompactCardsMode();
  }
  showWaveTips = !!settings.waveTips;
  const waveTipsToggle = document.getElementById('waveTipsToggle');
  if (waveTipsToggle) waveTipsToggle.addEventListener('change', e => { showWaveTips = e.target.checked; settings.waveTips = showWaveTips; saveSettings(); updateWavePreview(); });
  [musicToggle, sfxToggle, musicVolume, sfxVolume, shakeToggle, pauseMusicToggle, pauseSfxToggle, pauseMusicVolume, pauseSfxVolume].forEach(el => {
    if (el) { el.addEventListener('change', syncSettingsFromUI); el.addEventListener('input', syncSettingsFromUI); }
  });
  function onCompactToggle(source) {
    settings.compactCards = !!source.checked;
    if (compactCardsToggle) compactCardsToggle.checked = settings.compactCards;
    if (pauseCompactCardsToggle) pauseCompactCardsToggle.checked = settings.compactCards;
    saveSettings(); applyCompactCardsMode();
  }
  if (compactCardsToggle) compactCardsToggle.addEventListener('change', () => onCompactToggle(compactCardsToggle));
  if (pauseCompactCardsToggle) pauseCompactCardsToggle.addEventListener('change', () => onCompactToggle(pauseCompactCardsToggle));

  // ---------- Sekme değişince otomatik duraklat ----------
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && !gameScreen.classList.contains('hidden') && activeLevel && !paused && !gameOver && !levelCleared) showPause();
  });

  window.addEventListener('keydown', (e) => {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
    if (e.code === 'Space') { e.preventDefault(); resumeAudio(); startMusic(bossActive()?'boss':'battle'); startWave(); }
    if (e.key === 'p' || e.key === 'P') { e.preventDefault(); if (activeLevel) togglePause(); }
    if (e.key === '1') setSpeed(1); if (e.key === '2') setSpeed(2); if (e.key === '3') setSpeed(3);
    if (e.key === 's' || e.key === 'S') { if (selectedTower && !waveInProgress) sellTowerAt(selectedTower.x, selectedTower.y); }
    if (e.key === 'Escape') { if (!pauseMenu.classList.contains('hidden')) hidePause(); else if (activeLevel && overlay.classList.contains('hidden')) showPause(); }
  });

  // ---------- Ana menü canlı sahne ----------
  const MENU_PATH = [
    {x:-30,y:420},{x:210,y:420},{x:210,y:175},{x:510,y:175},{x:510,y:440},{x:770,y:440},{x:770,y:240},{x:990,y:240}
  ];
  const MENU_TOWERS = [
    {x:145,y:330,c:'#7cc96f',r:150,phase:0},
    {x:360,y:270,c:'#7fa6d8',r:140,phase:1.1},
    {x:650,y:330,c:'#ff8a4a',r:130,phase:2.2},
    {x:850,y:340,c:'#ffe07a',r:145,phase:0.6}
  ];
  function menuPathPoint(u) {
    let total = 0; const lens=[];
    for (let i=0;i<MENU_PATH.length-1;i++) { const d=Math.hypot(MENU_PATH[i+1].x-MENU_PATH[i].x, MENU_PATH[i+1].y-MENU_PATH[i].y); lens.push(d); total+=d; }
    let s = (u % 1) * total;
    for (let i=0;i<lens.length;i++) { if (s <= lens[i]) { const k=s/lens[i]; return { x:MENU_PATH[i].x+(MENU_PATH[i+1].x-MENU_PATH[i].x)*k, y:MENU_PATH[i].y+(MENU_PATH[i+1].y-MENU_PATH[i].y)*k }; } s-=lens[i]; }
    return MENU_PATH[MENU_PATH.length-1];
  }
  function drawMenuDemo() {
    if (!menuCtx) return;
    const c = menuCtx, t = menuDemoTime;
    c.clearRect(0,0,W,H);
    const g = c.createLinearGradient(0,0,0,H); g.addColorStop(0,'#3c5332'); g.addColorStop(1,'#263521');
    c.fillStyle=g; c.fillRect(0,0,W,H);
    c.save(); c.fillStyle='rgba(210,235,160,0.05)';
    for (let i=0;i<90;i++) c.fillRect((i*97)%W,(i*61)%H,3,3); c.restore();
    c.save(); c.lineCap='round'; c.lineJoin='round';
    c.strokeStyle='rgba(20,15,10,0.25)'; c.lineWidth=72; c.beginPath(); c.moveTo(MENU_PATH[0].x,MENU_PATH[0].y); for(let i=1;i<MENU_PATH.length;i++) c.lineTo(MENU_PATH[i].x,MENU_PATH[i].y); c.stroke();
    c.strokeStyle='#6a4d33'; c.lineWidth=64; c.stroke();
    c.strokeStyle='#c79a62'; c.lineWidth=46; c.stroke();
    c.strokeStyle='rgba(255,240,200,0.18)'; c.lineWidth=14; c.stroke();
    c.restore();
    // akan yol okları
    c.save();
    for (let k=0;k<16;k++) {
      const p=menuPathPoint((k/16 + t*0.02)%1), p2=menuPathPoint((k/16 + t*0.02 + 0.002)%1);
      const a=Math.atan2(p2.y-p.y,p2.x-p.x);
      c.save(); c.translate(p.x,p.y); c.rotate(a); c.strokeStyle='rgba(255,245,210,0.22)'; c.lineWidth=2;
      c.beginPath(); c.moveTo(-4,-5); c.lineTo(3,0); c.lineTo(-4,5); c.stroke(); c.restore();
    }
    c.restore();
    // düşmanlar
    for (let i=0;i<8;i++) {
      const p=menuPathPoint((i/8 + t*0.032)%1);
      c.fillStyle='rgba(0,0,0,0.2)'; c.beginPath(); c.ellipse(p.x,p.y+14,10,4,0,0,Math.PI*2); c.fill();
      c.fillStyle= i%4===0?'#ff8a4a':(i%3===0?'#9a8a80':'#d64545');
      c.beginPath(); c.arc(p.x,p.y,10+(i%4===0?3:0),0,Math.PI*2); c.fill();
      c.fillStyle='rgba(0,0,0,0.5)'; c.fillRect(p.x-12,p.y-17,24,4);
      c.fillStyle='#6ee06e'; c.fillRect(p.x-12,p.y-17,18,4);
    }
    // kuleler ve atışlar
    for (const tw of MENU_TOWERS) {
      const target=menuPathPoint((t*0.032 + tw.phase*0.13)%1);
      const a=Math.atan2(target.y-tw.y,target.x-tw.x);
      c.fillStyle='rgba(0,0,0,0.25)'; c.beginPath(); c.ellipse(tw.x,tw.y+12,20,8,0,0,Math.PI*2); c.fill();
      c.fillStyle='#48505d'; c.beginPath(); c.arc(tw.x,tw.y,16,0,Math.PI*2); c.fill();
      c.fillStyle=tw.c; c.beginPath(); c.arc(tw.x,tw.y-5,8,0,Math.PI*2); c.fill();
      c.save(); c.translate(tw.x,tw.y-5); c.rotate(a);
      c.fillStyle='#c9d2de'; c.fillRect(0,-2.5,20,5); c.restore();
      const shot = (t*1.8 + tw.phase) % 1;
      const bx=tw.x+(target.x-tw.x)*shot, by=tw.y-5+(target.y-tw.y+5)*shot;
      c.fillStyle=tw.c; c.beginPath(); c.arc(bx,by,3,0,Math.PI*2); c.fill();
    }
  }

  // ---------- Main loop ----------
  function update(dt) {
    if (gameOver || levelCleared) { updateParticles(dt); updateFloatTexts(dt); updateDecals(dt); return; }
    if (paused) return;
    updateSpawning(dt); updateEnemies(dt); updateTowers(dt); updateProjectiles(dt); updateParticles(dt); updateFloatTexts(dt); updateDecals(dt); updateWaveArrows(dt);
    checkWaveState(); updateTowerInfoIfSelected(); if (waveInProgress) ensureMusicMode();
  }
  function loop(ts) {
    if (!lastTime) lastTime = ts;
    const realDt = Math.min((ts - lastTime) / 1000, 0.05);
    lastTime = ts;
    if (shakeTime > 0) shakeTime = Math.max(0, shakeTime - realDt);
    if (!paused && bossBanner > 0) bossBanner = Math.max(0, bossBanner - realDt);
    const dt = realDt * (paused ? 0 : gameSpeed);
    update(dt); draw();
    if (menuCanvas && !menuScreen.classList.contains('hidden')) menuDemoTime += realDt;
    requestAnimationFrame(loop);
  }

  // ---------- PWA / mobil yatay / tam ekran ----------
  function isMobileLike() { return /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && Math.min(window.innerWidth, window.innerHeight) < 1000); }
  async function toggleFullscreen() {
    try {
      if (!document.fullscreenElement) {
        const el = document.documentElement;
        if (el.requestFullscreen) await el.requestFullscreen({ navigationUI: 'hide' });
        else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
      } else {
        if (document.exitFullscreen) await document.exitFullscreen();
        else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
      }
    } catch (_) {}
  }
  function updateRotateOverlay() {
    const ov = document.getElementById('rotateOverlay'); if (!ov) return;
    const portrait = window.innerHeight > window.innerWidth;
    const show = isMobileLike() && portrait;
    ov.classList.toggle('show', show);
  }
  async function tryLockLandscape() {
    try {
      if (!isMobileLike()) return;
      if (screen.orientation && screen.orientation.lock) {
        await screen.orientation.lock('landscape');
      }
    } catch (_) { /* tarayıcı desteklemeyebilir; CSS overlay devrede kalır */ }
  }
  window.addEventListener('resize', updateRotateOverlay);
  window.addEventListener('orientationchange', () => { updateRotateOverlay(); tryLockLandscape(); });
  document.addEventListener('click', () => { tryLockLandscape(); }, { once: false });
  // Mobilde ilk etkileşimde tam ekran dene (tarayıcı izin verirse)
  document.addEventListener('pointerdown', async () => {
    if (!isMobileLike()) return;
    if (!document.fullscreenElement) { try { await toggleFullscreen(); } catch (_) {} }
  }, { once: true });
  updateRotateOverlay();

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    });
  }

  // ---------- Init ----------
  loadProgress(); loadSettings(); musicOn = settings.musicOn; sfxOn = settings.sfxOn;
  setMusicVolume(settings.musicVol); setSfxVolume(settings.sfxVol); shakeEnabled = settings.shake;
  applySettingsToUI(); applyCompactCardsMode(); setSpeed(1); showScreen('menu'); startMusic('menu');
  if (isMobileLike()) { cardPanel.classList.add('closed'); cardPanel.classList.remove('open'); }
  requestAnimationFrame(loop);
})();
