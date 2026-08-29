(() => {
  const CARD_W = 1200;
  const CARD_H = 675;
  const SITE_URL = "https://kapioka.github.io/glass-balance/";

  const shareCanvas = document.getElementById("shareCard");
  const shareCtx = shareCanvas.getContext("2d");
  const copyBtn = document.getElementById("copyResultBtn");
  const xBtn = document.getElementById("xShareBtn");
  const shareStatus = document.getElementById("shareStatus");
  const overlayEl = document.getElementById("overlay");

  let cardReady = false;

  const bg = new Image();
  bg.src = "result-card-bg.svg";

  function drawGlowText(ctx, text, x, y, size, weight="800", blur=24){
    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `${weight} ${size}px Arial, Helvetica, sans-serif`;
    ctx.fillStyle = "#f8fcff";
    ctx.shadowColor = "rgba(75,185,255,.98)";
    ctx.shadowBlur = blur;
    ctx.fillText(text,x,y);
    ctx.shadowBlur = Math.max(6,blur/3);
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

    // The background contains all fixed artwork and labels.
    // Only the live result values are drawn here.
    drawGlowText(shareCtx,String(score),600,350,152,"800",28);
    drawGlowText(shareCtx,`${elapsed.toFixed(1)} s`,600,520,64,"700",20);

    cardReady = true;
    return shareCanvas;
  }

  function canvasToBlob(canvas){
    return new Promise((resolve,reject)=>{
      canvas.toBlob(blob=>blob ? resolve(blob) : reject(new Error("PNG生成に失敗しました")),"image/png");
    });
  }

  async function copyResultImage(){
    try{
      if(!cardReady) await renderResultCard();
      if(!navigator.clipboard || typeof ClipboardItem === "undefined"){
        throw new Error("このブラウザは画像コピーに対応していません");
      }

      const pngPromise = canvasToBlob(shareCanvas);
      const item = new ClipboardItem({"image/png":pngPromise});
      await navigator.clipboard.write([item]);

      shareStatus.textContent = "結果カードをコピーしました。Xの投稿欄で Ctrl+V すると画像を貼れます。";
      return true;
    }catch(err){
      console.error(err);
      shareStatus.textContent = "画像コピーに失敗しました。Chrome / Edge のHTTPS環境で試してください。";
      return false;
    }
  }

  async function shareToX(){
    const copied = await copyResultImage();
    const text = [
      "Glass Balance",
      `SCORE: ${score}`,
      `TIME: ${elapsed.toFixed(1)}s`,
      "",
      SITE_URL,
      "#GlassBalance"
    ].join("\n");

    const intent = "https://x.com/intent/tweet?text=" + encodeURIComponent(text);

    shareStatus.textContent = copied
      ? "結果カードをコピーしました。Xへ移動します。投稿欄で Ctrl+V してください。"
      : "Xへ移動します。画像は手動で添付してください。";

    window.location.href = intent;
  }

  copyBtn.addEventListener("click", e=>{
    e.stopPropagation();
    copyResultImage();
  });

  xBtn.addEventListener("click", e=>{
    e.stopPropagation();
    shareToX();
  });

  const observer = new MutationObserver(()=>{
    if(overlayEl.classList.contains("show")){
      cardReady = false;
      renderResultCard().catch(err=>{
        console.error(err);
        shareStatus.textContent = "結果カードの準備に失敗しました。";
      });
    }else{
      cardReady = false;
      shareStatus.textContent = "";
    }
  });
  observer.observe(overlayEl,{attributes:true,attributeFilter:["class"]});

  window.renderResultCard = renderResultCard;
})();
