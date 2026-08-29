(() => {
  const CARD_W = 1200;
  const CARD_H = 800;
  const SITE_URL = "https://kapioka.github.io/glass-balance/";

  const shareCanvas = document.getElementById("shareCard");
  const shareCtx = shareCanvas.getContext("2d");
  const copyBtn = document.getElementById("copyResultBtn");
  const xBtn = document.getElementById("xShareBtn");
  const shareStatus = document.getElementById("shareStatus");

  const bg = new Image();
  bg.src = "result-card-bg.png";

  function roundedRect(ctx, x, y, w, h, r){
    const rr = Math.min(r, w/2, h/2);
    ctx.beginPath();
    ctx.moveTo(x+rr,y);
    ctx.arcTo(x+w,y,x+w,y+h,rr);
    ctx.arcTo(x+w,y+h,x,y+h,rr);
    ctx.arcTo(x,y+h,x,y,rr);
    ctx.arcTo(x,y,x+w,y,rr);
    ctx.closePath();
  }

  function drawGlowText(ctx, text, x, y, size, weight="800", color="#f8fcff"){
    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `${weight} ${size}px Arial, Helvetica, sans-serif`;
    ctx.fillStyle = color;
    ctx.shadowColor = "rgba(78,181,255,.95)";
    ctx.shadowBlur = 24;
    ctx.fillText(text,x,y);
    ctx.shadowBlur = 8;
    ctx.fillText(text,x,y);
    ctx.restore();
  }

  function drawLabel(ctx, text, x, y, size=38){
    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `700 ${size}px Arial, Helvetica, sans-serif`;
    ctx.fillStyle = "#38c7ff";
    ctx.shadowColor = "rgba(40,180,255,.65)";
    ctx.shadowBlur = 12;
    ctx.fillText(text,x,y);
    ctx.restore();
  }

  async function ensureBackground(){
    if(bg.complete && bg.naturalWidth) return;
    await new Promise((resolve,reject)=>{
      bg.addEventListener("load",resolve,{once:true});
      bg.addEventListener("error",reject,{once:true});
    });
  }

  async function renderResultCard(){
    await ensureBackground();
    shareCanvas.width = CARD_W;
    shareCanvas.height = CARD_H;

    shareCtx.clearRect(0,0,CARD_W,CARD_H);
    shareCtx.drawImage(bg,0,0,CARD_W,CARD_H);

    // Cover the sample SCORE/TIME area from the fixed artwork.
    const panelGrad = shareCtx.createLinearGradient(330,225,870,675);
    panelGrad.addColorStop(0,"rgba(3,19,49,.96)");
    panelGrad.addColorStop(.5,"rgba(2,22,58,.985)");
    panelGrad.addColorStop(1,"rgba(3,18,48,.96)");
    roundedRect(shareCtx,300,220,600,455,34);
    shareCtx.fillStyle = panelGrad;
    shareCtx.fill();
    shareCtx.strokeStyle = "rgba(66,196,255,.42)";
    shareCtx.lineWidth = 2;
    shareCtx.stroke();

    // Subtle inner glow lines.
    shareCtx.save();
    shareCtx.strokeStyle = "rgba(77,207,255,.34)";
    shareCtx.lineWidth = 2;
    shareCtx.beginPath();
    shareCtx.moveTo(390,300); shareCtx.lineTo(500,300);
    shareCtx.moveTo(700,300); shareCtx.lineTo(810,300);
    shareCtx.moveTo(410,535); shareCtx.lineTo(515,535);
    shareCtx.moveTo(685,535); shareCtx.lineTo(790,535);
    shareCtx.stroke();
    shareCtx.restore();

    drawLabel(shareCtx,"SCORE",600,300,42);
    drawGlowText(shareCtx,String(score),600,410,150,"800");
    drawLabel(shareCtx,"TIME",600,535,38);
    drawGlowText(shareCtx,`${elapsed.toFixed(1)} s`,600,605,78,"700");

    return shareCanvas;
  }

  function canvasToBlob(canvas){
    return new Promise((resolve,reject)=>{
      canvas.toBlob(blob=>blob ? resolve(blob) : reject(new Error("PNG生成に失敗しました")),"image/png");
    });
  }

  async function copyResultImage(){
    try{
      await renderResultCard();
      const blob = await canvasToBlob(shareCanvas);
      if(!navigator.clipboard || typeof ClipboardItem === "undefined"){
        throw new Error("このブラウザは画像コピーに対応していません");
      }
      await navigator.clipboard.write([new ClipboardItem({"image/png":blob})]);
      shareStatus.textContent = "結果画像をコピーしました。Xで Ctrl+V すると添付できます。";
      return true;
    }catch(err){
      console.error(err);
      shareStatus.textContent = "画像コピーに失敗しました。Chrome / Edge のHTTPS環境で試してください。";
      return false;
    }
  }

  async function shareToX(){
    // Open immediately so popup blockers do not stop the share window.
    const popup = window.open("about:blank","_blank");
    const copied = await copyResultImage();
    const text = [
      "Glass Balance",
      `SCORE: ${score}`,
      `TIME: ${elapsed.toFixed(1)}s`,
      "",
      SITE_URL,
      "#GlassBalance"
    ].join("\n");
    const intent = "https://x.com/intent/post?text=" + encodeURIComponent(text);
    if(popup){
      popup.location.href = intent;
    }else{
      window.open(intent,"_blank","noopener,noreferrer");
    }
    shareStatus.textContent = copied
      ? "Xを開きました。投稿欄で Ctrl+V して画像を貼り付けてください。"
      : "Xを開きました。画像は手動で添付してください。";
  }

  copyBtn.addEventListener("click", e=>{
    e.stopPropagation();
    copyResultImage();
  });

  xBtn.addEventListener("click", e=>{
    e.stopPropagation();
    shareToX();
  });

  window.renderResultCard = renderResultCard;
})();
