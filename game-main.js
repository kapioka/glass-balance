function frame(t){
    if(!lastT) lastT=t;
    let dt=(t-lastT)/1000;
    lastT=t;
    dt=Math.min(dt,.032);

    const steps = Math.max(1, Math.ceil(dt/.012));
    const sdt = dt/steps;
    for(let i=0;i<steps;i++) physics(sdt,t);

    render();
    requestAnimationFrame(frame);
  }

  addEventListener("resize", resize);

  addEventListener("mousemove", e=>{
    pointer.x=e.clientX;
    pointer.y=e.clientY;
    pointer.active=true;
  });

  addEventListener("mouseleave", ()=>{
    pointer.active=false;
    mouseTilt.pitch=0;
    mouseTilt.roll=0;
    gripActive=false;
    gripLabelEl.classList.remove("active");
  });

  addEventListener("keydown", e=>{
    if(e.key.toLowerCase()==="r") reset();
  });

  addEventListener("mousedown", e=>{
    // Result-share buttons must not restart the game.
    if(e.target && e.target.closest && e.target.closest(".result-actions")) return;

    if(e.button === 0){
      if(state === "playing") tryDash();
      else reset();
    } else if(e.button === 2){
      if(state === "playing"){
        gripActive = true;
        gripLabelEl.classList.add("active");
      }
    }
  });

  addEventListener("mouseup", e=>{
    if(e.button === 2){
      gripActive = false;
      gripLabelEl.classList.remove("active");
    }
  });

  addEventListener("blur", ()=>{
    gripActive = false;
    gripLabelEl.classList.remove("active");
  });

  addEventListener("contextmenu", e=>e.preventDefault());

  resize();
  reset();
  requestAnimationFrame(frame);
