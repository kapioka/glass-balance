function drawBackground(){
    const grad = ctx.createRadialGradient(W*.5,H*.58,20,W*.5,H*.58,Math.min(W,H)*.62);
    grad.addColorStop(0,"rgba(78,135,170,0.10)");
    grad.addColorStop(.45,"rgba(34,71,96,0.05)");
    grad.addColorStop(1,"rgba(0,0,0,0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0,0,W,H);
  }

  function drawBoard(){
    const pts = [];
    const N = 120;
    for(let i=0;i<N;i++){
      const a = (i/N)*TAU;
      const p = boardToWorld(v3(Math.cos(a)*boardRadius,0,Math.sin(a)*boardRadius));
      const s = project(p);
      if(s) pts.push(s);
    }
    if(pts.length < 3) return;

    const centerShadow = project(v3(0,-0.72,0));
    if(centerShadow){
      ctx.save();
      ctx.translate(centerShadow.x, centerShadow.y+12);
      ctx.scale(1.8,.42);
      const sh = ctx.createRadialGradient(0,0,4,0,0,80);
      sh.addColorStop(0,"rgba(0,0,0,.34)");
      sh.addColorStop(1,"rgba(0,0,0,0)");
      ctx.fillStyle = sh;
      ctx.beginPath();
      ctx.arc(0,0,80,0,TAU);
      ctx.fill();
      ctx.restore();
    }

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(pts[0].x,pts[0].y);
    for(let i=1;i<pts.length;i++) ctx.lineTo(pts[i].x,pts[i].y);
    ctx.closePath();

    const fill = ctx.createLinearGradient(W*.5,H*.27,W*.5,H*.78);
    fill.addColorStop(0,"rgba(183,229,255,.10)");
    fill.addColorStop(.45,"rgba(117,193,232,.065)");
    fill.addColorStop(1,"rgba(162,222,255,.13)");
    ctx.fillStyle = fill;
    ctx.fill();

    ctx.lineWidth = 7;
    ctx.strokeStyle = "rgba(178,229,255,.08)";
    ctx.stroke();

    ctx.lineWidth = 1.5;
    ctx.strokeStyle = "rgba(215,244,255,.56)";
    ctx.stroke();

    const inner = boardRadius * .965;
    ctx.beginPath();
    for(let i=0;i<=N;i++){
      const a=(i/N)*TAU;
      const s=project(boardToWorld(v3(Math.cos(a)*inner,0.012,Math.sin(a)*inner)));
      if(!s) continue;
      if(i===0) ctx.moveTo(s.x,s.y); else ctx.lineTo(s.x,s.y);
    }
    ctx.strokeStyle="rgba(220,247,255,.14)";
    ctx.lineWidth=1;
    ctx.stroke();

    for(const rr of [.34,.67]){
      ctx.beginPath();
      for(let i=0;i<=N;i++){
        const a=(i/N)*TAU;
        const s=project(boardToWorld(v3(Math.cos(a)*boardRadius*rr,0.008,Math.sin(a)*boardRadius*rr)));
        if(!s) continue;
        if(i===0) ctx.moveTo(s.x,s.y); else ctx.lineTo(s.x,s.y);
      }
      ctx.strokeStyle="rgba(186,227,246,.055)";
      ctx.lineWidth=1;
      ctx.stroke();
    }

    for(const axis of ["x","z"]){
      ctx.beginPath();
      for(let i=0;i<=40;i++){
        const t=-boardRadius + (2*boardRadius)*(i/40);
        const p=axis==="x" ? v3(t,.009,0) : v3(0,.009,t);
        const s=project(boardToWorld(p));
        if(!s) continue;
        if(i===0) ctx.moveTo(s.x,s.y); else ctx.lineTo(s.x,s.y);
      }
      ctx.strokeStyle="rgba(191,232,250,.045)";
      ctx.stroke();
    }
    ctx.restore();
  }

  function pointerLocal(){ return pointerBoardPoint(); }

  function drawWeightMarker(){
    if(!pointer.active || state!=="playing") return;
    const t = pointerLocal();
    const s = project(boardToWorld(v3(t.x,.012,t.z)));
    if(!s) return;

    ctx.save();
    ctx.globalCompositeOperation="screen";
    const r = 8 + s.scale*.015;
    const g=ctx.createRadialGradient(s.x,s.y,0,s.x,s.y,r*3.2);
    g.addColorStop(0,"rgba(196,241,255,.36)");
    g.addColorStop(.23,"rgba(151,221,252,.18)");
    g.addColorStop(1,"rgba(151,221,252,0)");
    ctx.fillStyle=g;
    ctx.beginPath();
    ctx.arc(s.x,s.y,r*3.2,0,TAU);
    ctx.fill();

    ctx.strokeStyle="rgba(215,248,255,.58)";
    ctx.lineWidth=1;
    ctx.beginPath();
    ctx.arc(s.x,s.y,r,0,TAU);
    ctx.stroke();

    ctx.fillStyle="rgba(233,251,255,.78)";
    ctx.beginPath();
    ctx.arc(s.x,s.y,2.1,0,TAU);
    ctx.fill();
    ctx.restore();
  }

  function shadeHex(hex, amount){
    const n = parseInt(hex.slice(1),16);
    const r = Math.max(0,Math.min(255,(n>>16)+amount));
    const g = Math.max(0,Math.min(255,((n>>8)&255)+amount));
    const b = Math.max(0,Math.min(255,(n&255)+amount));
    return `rgb(${r},${g},${b})`;
  }

  function pillarSides(o){
    if(o.shape === "triangle") return 3;
    if(o.shape === "square") return 4;
    return 18;
  }

  function drawImpactWaves(){
    for(const w of impactWaves){
      const alpha = Math.max(0,w.life/w.maxLife);
      const N = 48;
      ctx.save();
      ctx.beginPath();
      let started = false;
      for(let i=0;i<=N;i++){
        const a = i/N*TAU;
        const s = project(boardToWorld(v3(w.x + Math.cos(a)*w.r,0.014,w.z + Math.sin(a)*w.r)));
        if(!s) continue;
        if(!started){ctx.moveTo(s.x,s.y); started=true;} else ctx.lineTo(s.x,s.y);
      }
      ctx.strokeStyle = `rgba(225,248,255,${0.34*alpha})`;
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawPillar(o){
    if(o.dead) return;

    const nSides = pillarSides(o);
    const base = [];
    const top = [];

    for(let i=0;i<nSides;i++){
      const a = o.rotation + i/nSides*TAU;
      const lx = o.x + Math.cos(a)*o.radius;
      const lz = o.z + Math.sin(a)*o.radius;
      const baseWorld = add(boardToWorld(v3(lx,-0.18,lz)), v3(0,o.dropY,0));
      const topWorld  = add(boardToWorld(v3(lx,o.height-0.18,lz)), v3(0,o.dropY,0));
      base.push(project(baseWorld));
      top.push(project(topWorld));
    }

    if(base.some(p=>!p) || top.some(p=>!p)) return;

    if(o.dropY < 1.25){
      const c = project(boardToWorld(v3(o.x,0.012,o.z)));
      if(c){
        const closeness = 1-Math.min(1,o.dropY/1.25);
        ctx.save();
        ctx.translate(c.x+4,c.y+5);
        ctx.scale(1.4,.48);
        const sr = Math.max(7,o.radius*c.scale*1.18);
        const sg = ctx.createRadialGradient(0,0,0,0,0,sr*1.7);
        sg.addColorStop(0,`rgba(0,0,0,${0.25*closeness})`);
        sg.addColorStop(1,"rgba(0,0,0,0)");
        ctx.fillStyle=sg;
        ctx.beginPath();
        ctx.arc(0,0,sr*1.7,0,TAU);
        ctx.fill();
        ctx.restore();
      }
    }

    const faces = [];
    for(let i=0;i<nSides;i++){
      const j=(i+1)%nSides;
      faces.push({pts:[base[i],base[j],top[j],top[i]],depth:(base[i].depth+base[j].depth+top[j].depth+top[i].depth)/4,idx:i});
    }
    faces.sort((a,b)=>b.depth-a.depth);

    ctx.save();
    const flash = o.flash;
    for(const f of faces){
      const lum = ((f.idx/nSides)*2-1)*12;
      ctx.beginPath();
      ctx.moveTo(f.pts[0].x,f.pts[0].y);
      for(let k=1;k<f.pts.length;k++) ctx.lineTo(f.pts[k].x,f.pts[k].y);
      ctx.closePath();
      ctx.fillStyle = flash>0 ? shadeHex(o.fill,55) : shadeHex(o.fill,lum-12);
      ctx.globalAlpha = 0.93;
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = o.edge;
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }

    ctx.beginPath();
    ctx.moveTo(top[0].x,top[0].y);
    for(let i=1;i<top.length;i++) ctx.lineTo(top[i].x,top[i].y);
    ctx.closePath();
    ctx.fillStyle = flash>0 ? "#ffffff" : shadeHex(o.fill,34);
    ctx.globalAlpha = 0.98;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = o.edge;
    ctx.lineWidth = 2.0;
    ctx.stroke();

    if(o.landed && o.maxHp > 1){
      const c = project(boardToWorld(v3(o.x,o.height+0.02,o.z)));
      if(c){
        const gap=5.2;
        const total=(o.maxHp-1)*gap;
        for(let i=0;i<o.maxHp;i++){
          ctx.beginPath();
          ctx.arc(c.x-total/2+i*gap,c.y-7,1.45,0,TAU);
          ctx.fillStyle = i<o.hp ? "rgba(255,255,255,.92)" : "rgba(10,14,20,.46)";
          ctx.fill();
        }
      }
    }
    ctx.restore();
  }

  function drawParticles(){
    ctx.save();
    for(const p of particles){
      const s=project(boardToWorld(v3(p.x,p.y,p.z)));
      if(!s) continue;
      const a=Math.max(0,Math.min(1,p.life/p.maxLife));
      ctx.globalAlpha=a;
      ctx.fillStyle=p.color;
      ctx.beginPath();
      ctx.arc(s.x,s.y,p.size,0,TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  function ballScreenDepth(){
    const n = boardNormal();
    const p = add(boardToWorld(v3(ball.x,0,ball.z)),mul(n,BALL_RADIUS));
    const s=project(p);
    return s ? s.depth : Infinity;
  }

  function drawBall(){
    const n = boardNormal();
    let planeWorld = boardToWorld(v3(ball.x,0,ball.z));
    let centerWorld = add(planeWorld, mul(n, BALL_RADIUS));
    if(state==="falling") centerWorld = add(centerWorld, v3(0,-fallOffset,0));

    const s = project(centerWorld);
    if(!s) return;

    if(state==="playing"){
      const sh = project(add(planeWorld, mul(n,.012)));
      if(sh){
        const distFromCenter = Math.min(1, Math.hypot(ball.x,ball.z)/boardRadius);
        ctx.save();
        ctx.translate(sh.x+5,sh.y+8);
        ctx.scale(1.7,.58);
        const rr=Math.max(7, BALL_RADIUS*s.scale*1.08);
        const g=ctx.createRadialGradient(0,0,0,0,0,rr*1.6);
        g.addColorStop(0,`rgba(0,0,0,${.27-.08*distFromCenter})`);
        g.addColorStop(1,"rgba(0,0,0,0)");
        ctx.fillStyle=g;
        ctx.beginPath();
        ctx.arc(0,0,rr*1.6,0,TAU);
        ctx.fill();
        ctx.restore();
      }
    }

    const r = Math.max(9, BALL_RADIUS * s.scale);

    if(dashActive > 0){
      const speed = Math.hypot(ball.vx,ball.vz);
      if(speed > 0.2){
        const tailLocal = v3(ball.x - (ball.vx/speed)*0.58,BALL_RADIUS*0.6,ball.z - (ball.vz/speed)*0.58);
        const tailWorld = boardToWorld(tailLocal);
        const ts = project(tailWorld);
        if(ts){
          const tg = ctx.createLinearGradient(ts.x,ts.y,s.x,s.y);
          tg.addColorStop(0,"rgba(126,205,255,0)");
          tg.addColorStop(1,"rgba(207,244,255,.55)");
          ctx.save();
          ctx.strokeStyle=tg;
          ctx.lineWidth=Math.max(3,r*.55);
          ctx.lineCap="round";
          ctx.beginPath();
          ctx.moveTo(ts.x,ts.y);
          ctx.lineTo(s.x,s.y);
          ctx.stroke();
          ctx.restore();
        }
      }
    }

    const g=ctx.createRadialGradient(s.x-r*.34, s.y-r*.42, r*.08,s.x, s.y, r);
    g.addColorStop(0,"#ffffff");
    g.addColorStop(.18,"#dceeff");
    g.addColorStop(.48,"#6faee6");
    g.addColorStop(.78,"#316da9");
    g.addColorStop(1,"#173556");

    ctx.save();
    ctx.shadowColor="rgba(62,151,226,.32)";
    ctx.shadowBlur=18;
    ctx.fillStyle=g;
    ctx.beginPath();
    ctx.arc(s.x,s.y,r,0,TAU);
    ctx.fill();

    ctx.shadowBlur=0;
    ctx.lineWidth=1.2;
    ctx.strokeStyle="rgba(240,250,255,.68)";
    ctx.stroke();

    ctx.fillStyle="rgba(255,255,255,.72)";
    ctx.beginPath();
    ctx.arc(s.x-r*.33,s.y-r*.37,r*.14,0,TAU);
    ctx.fill();
    ctx.restore();
  }

  function drawCenterPivotHint(){
    const s=project(boardToWorld(v3(0,.014,0)));
    if(!s) return;
    ctx.save();
    ctx.fillStyle="rgba(220,246,255,.17)";
    ctx.beginPath();
    ctx.arc(s.x,s.y,2.2,0,TAU);
    ctx.fill();
    ctx.restore();
  }

  function render(){
    ctx.clearRect(0,0,W,H);
    drawBackground();
    drawBoard();
    drawImpactWaves();
    drawCenterPivotHint();
    drawWeightMarker();

    const bDepth = ballScreenDepth();
    const ordered = obstacles
      .filter(o=>!o.dead)
      .map(o=>{
        const p=project(boardToWorld(v3(o.x,Math.max(0,o.dropY),o.z)));
        return {o, depth:p ? p.depth : Infinity};
      })
      .sort((a,b)=>b.depth-a.depth);

    for(const item of ordered){ if(item.depth > bDepth) drawPillar(item.o); }
    drawBall();
    for(const item of ordered){ if(item.depth <= bDepth) drawPillar(item.o); }

    drawParticles();
  }
