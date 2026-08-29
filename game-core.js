"use strict";

  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");
  const scoreEl = document.getElementById("score");
  const timeEl = document.getElementById("time");
  const bestEl = document.getElementById("best");
  const finalTimeEl = document.getElementById("finalTime");
  const finalScoreEl = document.getElementById("finalScore");
  const hintEl = document.getElementById("hint");
  const dashLabelEl = document.getElementById("dashLabel");
  const dashCountEl = document.getElementById("dashCount");
  const gripLabelEl = document.getElementById("gripLabel");
  const shrinkTimerEl = document.getElementById("shrinkTimer");
  const pillarTimerEl = document.getElementById("pillarTimer");
  const pillarCountEl = document.getElementById("pillarCount");
  const overlay = document.getElementById("overlay");

  const TAU = Math.PI * 2;
  const DEG = Math.PI / 180;

  const BASE_BOARD_RADIUS = 3.55;
  const SHRINK_INTERVAL = 30;
  const SHRINK_FACTOR = 0.94;
  const MIN_BOARD_RADIUS = 1.65;
  const SHRINK_SMOOTH = 3.2;
  const BALL_RADIUS = 0.20;
  const MAX_TILT = 13 * DEG;
  const TILT_SMOOTH = 8.0;
  const GRAVITY_ON_BOARD = 7.3;
  const ROLLING_DRAG = 0.56;
  const EDGE_MARGIN = BALL_RADIUS * 0.78;
  const START_NUDGE = 0.05;

  const PILLAR_INTERVAL = 10;
  const PILLAR_HEIGHT = 0.56;
  const PILLAR_DROP_HEIGHT = 4.8;
  const PILLAR_DROP_GRAVITY = 6.8;
  const PILLAR_RESTITUTION = 1.08;
  const PILLAR_KICK = 1.65;

  const PILLAR_LOAD_TILT = {
    white: 2.0 * DEG,
    blue: 3.0 * DEG,
    purple: 4.0 * DEG,
    gold: 5.5 * DEG
  };
  const MAX_PILLAR_TILT = 9.0 * DEG;
  const MAX_TOTAL_TILT = 17.0 * DEG;

  const DASH_COOLDOWN = 5.0;
  const DASH_DURATION = 0.56;
  const DASH_MIN_SPEED = 4.0;
  const DASH_SPEED_GAIN = 1.85;
  const DASH_STRAIGHTEN = 7.5;
  const DASH_STEER_SCALE = 0.18;
  const DASH_BOUNCE_MULT = 1.34;
  const PILLAR_MIN_REBOUND_SPEED = DASH_MIN_SPEED * 0.50;
  const DASH_REBOUND_FRICTION_TIME = 0.80;
  const DASH_REBOUND_DRAG_MULT = 3.0;

  const GRIP_DRAG_MULT = 6.0;
  const GRIP_MIN_SPEED = 0.16;

  const REBOUND_ENERGY_MAX = 1.75;
  const REBOUND_ENERGY_DECAY = 1.05;
  const GRIP_REBOUND_MIN_MULT = 1.7;
  const PILLAR_REARM_MARGIN = 0.18;

  const PILLAR_TIERS = [
    {name:"white", hp:1, fill:"#e8f1f7", edge:"#ffffff"},
    {name:"blue", hp:2, fill:"#3287ff", edge:"#a9d0ff"},
    {name:"purple", hp:3, fill:"#9a59f5", edge:"#dcc5ff"},
    {name:"gold", hp:5, fill:"#e0ad32", edge:"#ffe5a0"}
  ];
  const PILLAR_TIER_WEIGHTS = [0.38, 0.30, 0.21, 0.11];
  const PILLAR_SHAPES = ["cylinder", "triangle", "square"];

  const camera = {
    pos: {x:0, y:5.9, z:7.8},
    target: {x:0, y:0, z:0},
    fov: 43 * DEG
  };

  let dpr = Math.min(window.devicePixelRatio || 1, 2);
  let W = 0, H = 0, focal = 1;

  let pointer = {x:0, y:0, active:false};
  let mouseTilt = {pitch:0, roll:0};
  let targetTilt = {pitch:0, roll:0};
  let tilt = {pitch:0, roll:0};

  let ball, state, startTime, elapsed, lastT;
  let score = 0;
  let boardRadius = BASE_BOARD_RADIUS;
  let targetBoardRadius = BASE_BOARD_RADIUS;
  let shrinkLevel = 0;
  let obstacles = [];
  let particles = [];
  let impactWaves = [];
  let nextPillarTime = PILLAR_INTERVAL;
  let pillarShapeIndex = 0;
  let dashCooldown = 0;
  let dashActive = 0;
  let dashReboundFriction = 0;
  let reboundEnergy = 0;
  let gripActive = false;
  let dashDir = {x:1,z:0};
  let fallOffset = 0, fallVel = 0;
  let best = Number(localStorage.getItem("glassBalanceBest") || 0);
  bestEl.textContent = best.toFixed(1);

  function reset() {
    score = 0;
    scoreEl.textContent = "0";
    ball = {x:START_NUDGE,z:-START_NUDGE,vx:0,vz:0};
    tilt.pitch = 0; tilt.roll = 0;
    mouseTilt.pitch = 0; mouseTilt.roll = 0;
    targetTilt.pitch = 0; targetTilt.roll = 0;
    boardRadius = BASE_BOARD_RADIUS;
    targetBoardRadius = BASE_BOARD_RADIUS;
    shrinkLevel = 0;
    obstacles = [];
    particles = [];
    impactWaves = [];
    nextPillarTime = PILLAR_INTERVAL;
    pillarShapeIndex = 0;
    dashCooldown = 0;
    dashActive = 0;
    dashReboundFriction = 0;
    reboundEnergy = 0;
    gripActive = false;
    dashDir = {x:1,z:0};
    fallOffset = 0;
    fallVel = 0;
    state = "playing";
    startTime = performance.now();
    elapsed = 0;
    shrinkTimerEl.textContent = String(SHRINK_INTERVAL);
    pillarTimerEl.textContent = String(PILLAR_INTERVAL);
    pillarCountEl.textContent = "0";
    dashLabelEl.classList.add("ready");
    dashCountEl.textContent = "READY";
    gripLabelEl.classList.remove("active");
    gripLabelEl.textContent = "GRIP";
    hintEl.textContent = "左クリック：DASH　／　右クリック長押し：GRIP（摩擦アップ）　／　R：リスタート";
    overlay.classList.remove("show");
  }

  function v3(x=0,y=0,z=0){ return {x,y,z}; }
  function add(a,b){ return v3(a.x+b.x,a.y+b.y,a.z+b.z); }
  function sub(a,b){ return v3(a.x-b.x,a.y-b.y,a.z-b.z); }
  function mul(a,s){ return v3(a.x*s,a.y*s,a.z*s); }
  function dot(a,b){ return a.x*b.x+a.y*b.y+a.z*b.z; }
  function cross(a,b){ return v3(a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x); }
  function norm(a){ const l=Math.hypot(a.x,a.y,a.z)||1; return v3(a.x/l,a.y/l,a.z/l); }

  function boardToWorld(p,pitch=tilt.pitch,roll=tilt.roll){
    let x=p.x;
    let y=p.y*Math.cos(pitch)-p.z*Math.sin(pitch);
    let z=p.y*Math.sin(pitch)+p.z*Math.cos(pitch);
    const xr=x*Math.cos(roll)-y*Math.sin(roll);
    const yr=x*Math.sin(roll)+y*Math.cos(roll);
    return v3(xr,yr,z);
  }

  function boardNormal(){ return norm(boardToWorld(v3(0,1,0))); }

  function cameraBasis(){
    const forward=norm(sub(camera.target,camera.pos));
    const right=norm(cross(forward,v3(0,1,0)));
    const up=norm(cross(right,forward));
    return {forward,right,up};
  }

  function project(world){
    const {forward,right,up}=cameraBasis();
    const rel=sub(world,camera.pos);
    const cx=dot(rel,right), cy=dot(rel,up), cz=dot(rel,forward);
    if(cz<=0.05) return null;
    const s=focal/cz;
    return {x:W*0.5+cx*s,y:H*0.51-cy*s,scale:s,depth:cz};
  }

  function resize(){
    dpr=Math.min(window.devicePixelRatio||1,2);
    W=innerWidth; H=innerHeight;
    canvas.width=Math.floor(W*dpr);
    canvas.height=Math.floor(H*dpr);
    canvas.style.width=W+"px";
    canvas.style.height=H+"px";
    ctx.setTransform(dpr,0,0,dpr,0,0);
    const {forward,right}=cameraBasis();
    let maxHorizontalRatio=0;
    for(let i=0;i<180;i++){
      const a=(i/180)*TAU;
      const world=v3(Math.cos(a)*BASE_BOARD_RADIUS,0,Math.sin(a)*BASE_BOARD_RADIUS);
      const rel=sub(world,camera.pos);
      const cx=dot(rel,right), cz=dot(rel,forward);
      if(cz>0.05) maxHorizontalRatio=Math.max(maxHorizontalRatio,Math.abs(cx/cz));
    }
    const halfBoardPixels=W*0.48;
    focal=maxHorizontalRatio>0?halfBoardPixels/maxHorizontalRatio:W;
  }

  function worldToBoard(p,pitch=tilt.pitch,roll=tilt.roll){
    const x1=p.x*Math.cos(roll)+p.y*Math.sin(roll);
    const y1=-p.x*Math.sin(roll)+p.y*Math.cos(roll);
    const z1=p.z;
    const x=x1;
    const y=y1*Math.cos(pitch)+z1*Math.sin(pitch);
    const z=-y1*Math.sin(pitch)+z1*Math.cos(pitch);
    return v3(x,y,z);
  }

  function pointerBoardPoint(){
    const {forward,right,up}=cameraBasis();
    const sx=(pointer.x-W*0.5)/focal;
    const sy=(H*0.51-pointer.y)/focal;
    const rayDir=norm(add(forward,add(mul(right,sx),mul(up,sy))));
    const n=boardNormal();
    const denom=dot(n,rayDir);
    if(Math.abs(denom)<1e-6) return {x:0,z:0,inside:false};
    const t=-dot(n,camera.pos)/denom;
    if(t<=0) return {x:0,z:0,inside:false};
    const hitWorld=add(camera.pos,mul(rayDir,t));
    const hitLocal=worldToBoard(hitWorld);
    const r=Math.hypot(hitLocal.x,hitLocal.z);
    const inside=r<=boardRadius;
    if(r>boardRadius){
      const k=boardRadius/r;
      return {x:hitLocal.x*k,z:hitLocal.z*k,inside:false};
    }
    return {x:hitLocal.x,z:hitLocal.z,inside};
  }

  function updatePointerTarget(){
    const p=pointerBoardPoint();
    const nx=p.x/boardRadius, nz=p.z/boardRadius;
    mouseTilt.roll=-nx*MAX_TILT;
    mouseTilt.pitch=nz*MAX_TILT;
  }

  function clamp(v,lo,hi){ return Math.max(lo,Math.min(hi,v)); }

  function pillarLoadTilt(){
    let roll=0,pitch=0;
    for(const o of obstacles){
      if(o.dead||!o.landed) continue;
      const dist=Math.hypot(o.x,o.z);
      if(dist<0.001) continue;
      const radial=clamp(dist/Math.max(0.001,boardRadius),0,1);
      const load=PILLAR_LOAD_TILT[o.tierName]||PILLAR_LOAD_TILT.white;
      roll+=-(o.x/dist)*load*radial;
      pitch+=(o.z/dist)*load*radial;
    }
    const mag=Math.hypot(roll,pitch);
    if(mag>MAX_PILLAR_TILT){ const k=MAX_PILLAR_TILT/mag; roll*=k; pitch*=k; }
    return {roll,pitch};
  }

  function updateCombinedTiltTarget(){
    const p=pillarLoadTilt();
    targetTilt.roll=clamp(mouseTilt.roll+p.roll,-MAX_TOTAL_TILT,MAX_TOTAL_TILT);
    targetTilt.pitch=clamp(mouseTilt.pitch+p.pitch,-MAX_TOTAL_TILT,MAX_TOTAL_TILT);
  }
