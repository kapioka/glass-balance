function tryDash(){
    if(state !== "playing" || dashCooldown > 0) return;

    const speed = Math.hypot(ball.vx, ball.vz);
    const downhillX = -Math.sin(tilt.roll);
    const downhillZ =  Math.sin(tilt.pitch);
    const downhillLen = Math.hypot(downhillX, downhillZ);

    let dx, dz;

    if(downhillLen > 0.035){
      dx = downhillX / downhillLen;
      dz = downhillZ / downhillLen;
    } else {
      const p = pointerBoardPoint();
      const pl = Math.hypot(p.x,p.z);

      if(pl > 0.05){
        dx = p.x/pl;
        dz = p.z/pl;
      } else if(speed > 0.22){
        dx = ball.vx/speed;
        dz = ball.vz/speed;
      } else {
        dx = 1;
        dz = 0;
      }
    }

    dashDir = {x:dx,z:dz};
    const boosted = Math.max(DASH_MIN_SPEED,Math.min(6.2,DASH_MIN_SPEED + speed * 0.72));
    ball.vx = dx * boosted;
    ball.vz = dz * boosted;
    dashActive = DASH_DURATION;
    dashCooldown = DASH_COOLDOWN;
    dashLabelEl.classList.remove("ready");
    dashCountEl.textContent = DASH_COOLDOWN.toFixed(1) + " s";
  }

  function choosePillarTier(){
    const r = Math.random();
    let acc = 0;
    for(let i=0;i<PILLAR_TIERS.length;i++){
      acc += PILLAR_TIER_WEIGHTS[i];
      if(r <= acc) return PILLAR_TIERS[i];
    }
    return PILLAR_TIERS[0];
  }

  function pillarRadius(shape){
    if(shape === "triangle") return 0.23;
    if(shape === "square") return 0.215;
    return 0.205;
  }

  function spawnPillar(){
    const shape = PILLAR_SHAPES[pillarShapeIndex % PILLAR_SHAPES.length];
    pillarShapeIndex++;
    const tier = choosePillarTier();
    const radius = pillarRadius(shape);

    let x = 0, z = 0;
    let found = false;
    const pillarNumber = pillarShapeIndex;
    const safeR = Math.max(0.55, Math.min(boardRadius * 0.72, boardRadius - radius - 0.28));

    if(pillarNumber === 1){
      x = Math.min(1.15, safeR * 0.55);
      z = -0.15;
      found = true;
    }

    for(let attempt=0; !found && attempt<50; attempt++){
      const ang = Math.random() * TAU;
      const rr = Math.sqrt(Math.random()) * safeR;
      const tx = Math.cos(ang) * rr;
      const tz = Math.sin(ang) * rr;

      if(Math.hypot(tx-ball.x, tz-ball.z) < 0.95) continue;

      let clear = true;
      for(const o of obstacles){
        if(o.dead) continue;
        if(Math.hypot(tx-o.x, tz-o.z) < radius + o.radius + 0.30){
          clear = false;
          break;
        }
      }
      if(clear){
        x = tx;
        z = tz;
        found = true;
        break;
      }
    }

    if(!found){
      const ang = Math.random() * TAU;
      const rr = safeR * 0.72;
      x = Math.cos(ang) * rr;
      z = Math.sin(ang) * rr;
    }

    obstacles.push({
      x, z, shape, radius,
      height: PILLAR_HEIGHT,
      tierName: tier.name,
      fill: tier.fill,
      edge: tier.edge,
      hp: tier.hp,
      maxHp: tier.hp,
      rotation: Math.random() * TAU,
      dropY: PILLAR_DROP_HEIGHT,
      dropVy: 0,
      landed: false,
      hitCooldown: 0,
      contactArmed: true,
      flash: 0,
      dead: false
    });
  }

  function emitImpact(x,z,color,count=8,power=1){
    for(let i=0;i<count;i++){
      const a = Math.random()*TAU;
      const sp = (0.45 + Math.random()*1.45) * power;
      particles.push({
        x, z,
        y: 0.12 + Math.random()*0.16,
        vx: Math.cos(a)*sp,
        vz: Math.sin(a)*sp,
        vy: 0.8 + Math.random()*1.7*power,
        life: 0.35 + Math.random()*0.45,
        maxLife: 0.8,
        color,
        size: 1.4 + Math.random()*2.8
      });
    }
  }

  function damagePillar(o, nx, nz, impactSpeed, isDashHit=false){
    if(o.hitCooldown > 0 || o.dead) return;

    const damage = isDashHit ? 2 : 1;
    const hitScore = isDashHit ? 50 : 10;

    o.hitCooldown = 0.22;
    o.flash = 1;
    o.hp -= damage;
    score += hitScore;
    scoreEl.textContent = String(score);

    emitImpact(
      o.x + nx*o.radius,
      o.z + nz*o.radius,
      o.edge,
      o.hp <= 0 ? 20 : 7,
      o.hp <= 0 ? 1.45 : 0.75
    );

    if(o.hp <= 0){
      o.dead = true;
      score += 100;
      scoreEl.textContent = String(score);
      emitImpact(o.x,o.z,o.fill,22,1.8);
    }
  }

  function resolvePillarCollisions(){
    for(const o of obstacles){
      if(o.dead || !o.landed) continue;

      const dx = ball.x - o.x;
      const dz = ball.z - o.z;
      let dist = Math.hypot(dx,dz);
      const minDist = BALL_RADIUS + o.radius;

      if(!o.contactArmed && dist > minDist + PILLAR_REARM_MARGIN){
        o.contactArmed = true;
      }

      if(dist >= minDist) continue;

      let nx, nz;
      if(dist < 1e-5){
        const speed = Math.hypot(ball.vx,ball.vz);
        if(speed > 1e-5){
          nx = -ball.vx/speed;
          nz = -ball.vz/speed;
        } else {
          nx = 1;
          nz = 0;
        }
        dist = 0.0001;
      } else {
        nx = dx/dist;
        nz = dz/dist;
      }

      const penetration = minDist - dist;
      ball.x += nx * (penetration + 0.002);
      ball.z += nz * (penetration + 0.002);

      const vn = ball.vx*nx + ball.vz*nz;
      const impactSpeed = Math.max(0, -vn);
      const wasDashImpact = dashActive > 0;
      if(vn < 0){
        const bounceMult = wasDashImpact ? DASH_BOUNCE_MULT : 1;
        ball.vx -= (1 + PILLAR_RESTITUTION * bounceMult) * vn * nx;
        ball.vz -= (1 + PILLAR_RESTITUTION * bounceMult) * vn * nz;

        if(wasDashImpact){
          dashReboundFriction = DASH_REBOUND_FRICTION_TIME;
          dashActive = 0;
        }
      }

      const kickMult = wasDashImpact ? DASH_BOUNCE_MULT : 1;
      ball.vx += nx * PILLAR_KICK * kickMult;
      ball.vz += nz * PILLAR_KICK * kickMult;

      const outwardSpeed = ball.vx*nx + ball.vz*nz;
      if(outwardSpeed < PILLAR_MIN_REBOUND_SPEED){
        const addSpeed = PILLAR_MIN_REBOUND_SPEED - outwardSpeed;
        ball.vx += nx * addSpeed;
        ball.vz += nz * addSpeed;
      }

      const reboundFromImpact = Math.min(
        REBOUND_ENERGY_MAX,
        (0.35 + impactSpeed / 5.2 + (wasDashImpact ? 0.25 : 0)) * REBOUND_ENERGY_MAX
      );
      reboundEnergy = Math.max(reboundEnergy, reboundFromImpact);

      if(o.contactArmed && (impactSpeed > 0.12 || Math.hypot(ball.vx,ball.vz) > 0.45)){
        o.contactArmed = false;
        damagePillar(o,nx,nz,impactSpeed,wasDashImpact);
      }
    }
  }

  function updateObstacles(dt){
    for(const o of obstacles){
      if(o.dead) continue;

      if(o.hitCooldown > 0) o.hitCooldown = Math.max(0,o.hitCooldown-dt);
      if(o.flash > 0) o.flash = Math.max(0,o.flash-dt*5.2);

      if(!o.landed){
        o.dropVy += PILLAR_DROP_GRAVITY * dt;
        o.dropY -= o.dropVy * dt;

        if(o.dropY <= 0){
          o.dropY = 0;
          o.landed = true;
          o.dropVy = 0;
          impactWaves.push({x:o.x,z:o.z,life:0.55,maxLife:0.55,r:0.16});
          emitImpact(o.x,o.z,o.edge,10,0.65);
        }
      }
    }

    obstacles = obstacles.filter(o => {
      if(o.dead) return false;
      const r = Math.hypot(o.x,o.z);
      return !o.landed || r < boardRadius + o.radius*0.15;
    });
  }

  function updateEffects(dt){
    for(const p of particles){
      p.life -= dt;
      p.x += p.vx*dt;
      p.z += p.vz*dt;
      p.y += p.vy*dt;
      p.vy -= 4.6*dt;
      p.vx *= Math.exp(-1.2*dt);
      p.vz *= Math.exp(-1.2*dt);
    }
    particles = particles.filter(p => p.life > 0);

    for(const w of impactWaves){
      w.life -= dt;
      w.r += 1.15*dt;
    }
    impactWaves = impactWaves.filter(w => w.life > 0);
  }

  function physics(dt, now){
    if(pointer.active) updatePointerTarget();
    updateCombinedTiltTarget();

    const a = 1 - Math.exp(-TILT_SMOOTH * dt);
    tilt.pitch += (targetTilt.pitch - tilt.pitch) * a;
    tilt.roll  += (targetTilt.roll  - tilt.roll ) * a;

    if(state === "playing"){
      elapsed = (now - startTime) / 1000;

      if(dashCooldown > 0) dashCooldown = Math.max(0, dashCooldown - dt);
      if(dashActive > 0) dashActive = Math.max(0, dashActive - dt);
      if(dashReboundFriction > 0) dashReboundFriction = Math.max(0, dashReboundFriction - dt);
      if(reboundEnergy > 0){
        reboundEnergy = Math.max(0, reboundEnergy - dt / REBOUND_ENERGY_DECAY);
      }

      const newShrinkLevel = Math.floor(elapsed / SHRINK_INTERVAL);
      if(newShrinkLevel !== shrinkLevel){
        shrinkLevel = newShrinkLevel;
        targetBoardRadius = Math.max(
          MIN_BOARD_RADIUS,
          BASE_BOARD_RADIUS * Math.pow(SHRINK_FACTOR, shrinkLevel)
        );
      }

      const shrinkEase = 1 - Math.exp(-SHRINK_SMOOTH * dt);
      boardRadius += (targetBoardRadius - boardRadius) * shrinkEase;

      while(elapsed >= nextPillarTime){
        spawnPillar();
        nextPillarTime += PILLAR_INTERVAL;
      }

      updateObstacles(dt);
      updateEffects(dt);

      let ax = -Math.sin(tilt.roll) * GRAVITY_ON_BOARD;
      let az =  Math.sin(tilt.pitch) * GRAVITY_ON_BOARD;

      if(gripActive){
        const reboundRatio = Math.min(1, reboundEnergy / REBOUND_ENERGY_MAX);
        const slopeScale = 0.38 + 0.47 * reboundRatio;
        ax *= slopeScale;
        az *= slopeScale;
      }

      if(dashActive > 0){
        ax *= DASH_STEER_SCALE;
        az *= DASH_STEER_SCALE;

        const speed = Math.max(DASH_MIN_SPEED * 0.82, Math.hypot(ball.vx,ball.vz));
        const targetVx = dashDir.x * speed;
        const targetVz = dashDir.z * speed;
        const keep = 1 - Math.exp(-DASH_STRAIGHTEN * dt);
        ball.vx += (targetVx - ball.vx) * keep;
        ball.vz += (targetVz - ball.vz) * keep;
      }

      ball.vx += ax * dt;
      ball.vz += az * dt;

      let effectiveDrag;

      if(gripActive){
        const reboundRatio = Math.min(1, reboundEnergy / REBOUND_ENERGY_MAX);
        const gripMult =
          GRIP_REBOUND_MIN_MULT +
          (GRIP_DRAG_MULT - GRIP_REBOUND_MIN_MULT) * (1 - reboundRatio);
        effectiveDrag = ROLLING_DRAG * gripMult;
      } else {
        effectiveDrag = dashActive > 0 ? ROLLING_DRAG*0.24 : ROLLING_DRAG;
        if(dashReboundFriction > 0){
          effectiveDrag *= DASH_REBOUND_DRAG_MULT;
        }
      }

      const drag = Math.exp(-effectiveDrag * dt);
      ball.vx *= drag;
      ball.vz *= drag;

      if(gripActive && Math.hypot(ball.vx, ball.vz) < GRIP_MIN_SPEED){
        ball.vx = 0;
        ball.vz = 0;
      }

      ball.x += ball.vx * dt;
      ball.z += ball.vz * dt;

      resolvePillarCollisions();

      timeEl.textContent = elapsed.toFixed(1);
      const remain = SHRINK_INTERVAL - (elapsed % SHRINK_INTERVAL);
      shrinkTimerEl.textContent = String(Math.max(1, Math.ceil(remain)));
      const pillarRemain = Math.max(0, nextPillarTime - elapsed);
      pillarTimerEl.textContent = String(Math.max(1, Math.ceil(pillarRemain)));
      pillarCountEl.textContent = String(obstacles.filter(o=>!o.dead).length);

      if(dashCooldown <= 0){
        dashLabelEl.classList.add("ready");
        dashCountEl.textContent = "READY";
      } else {
        dashLabelEl.classList.remove("ready");
        dashCountEl.textContent = dashCooldown.toFixed(1) + " s";
      }

      if(gripActive && reboundEnergy > 0.05){
        const gripRecovery = 1 - Math.min(1, reboundEnergy / REBOUND_ENERGY_MAX);
        gripLabelEl.textContent = "GRIP " + Math.round(gripRecovery*100) + "%";
      } else {
        gripLabelEl.textContent = "GRIP";
      }

      hintEl.textContent = pillarRemain <= 3
        ? "▲ PILLAR INCOMING — " + Math.max(1, Math.ceil(pillarRemain))
        : "左クリック：DASH　／　右クリック長押し：GRIP（摩擦アップ）　／　R：リスタート";

      const r = Math.hypot(ball.x, ball.z);
      if(r > boardRadius - EDGE_MARGIN){
        state = "falling";
        fallVel = 0.4;
        finalTimeEl.textContent = elapsed.toFixed(1) + " s";
        finalScoreEl.textContent = String(score);
        if(elapsed > best){
          best = elapsed;
          localStorage.setItem("glassBalanceBest", String(best));
          bestEl.textContent = best.toFixed(1);
        }
      }
    } else if(state === "falling"){
      updateObstacles(dt);
      updateEffects(dt);
      ball.x += ball.vx * dt;
      ball.z += ball.vz * dt;
      fallVel += 8.8 * dt;
      fallOffset += fallVel * dt;
      if(fallOffset > 3.0 && !overlay.classList.contains("show")){
        overlay.classList.add("show");
      }
    }
  }
