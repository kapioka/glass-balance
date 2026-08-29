(() => {
  // Keep the supplied artwork at its native size so the result card is never
  // stretched or regenerated differently between plays.
  const CARD_W = 1672;
  const CARD_H = 941;
  const SITE_URL = "https://kapioka.github.io/glass-balance/";

  const shareCanvas = document.getElementById("shareCard");
  const shareCtx = shareCanvas.getContext("2d");
  const copyBtn = document.getElementById("copyResultBtn");
  const xBtn = document.getElementById("xShareBtn");
  const shareStatus = document.getElementById("shareStatus");
  const overlayEl = document.getElementById("overlay");

  let cardReady = false;

  const bg = new Image();
  bg.src = "result-card-bg.png?v=20260829";

  function drawGlowText(ctx, text, x, y, size, maxWidth, weight="900", blur=30){
    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    let fittedSize = size;
    do {
      ctx.font = `${weight} ${fittedSize}px "Arial Black", "Segoe UI", Arial, sans-serif`;
      if(ctx.measureText(text).width <= maxWidth) break;
      fittedSize -= 4;
    } while(fittedSize > 72);

    const fill = ctx.createLinearGradient(0, y - fittedSize * .55, 0, y + fittedSize * .55);
    fill.addColorStop(0, "#ffffff");
    fill.addColorStop(.48, "#d9f7ff");
    fill.addColorStop(1, "#72d8ff");

    ctx.lineJoin = "round";
    ctx.lineWidth = Math.max(2, fittedSize * .018);
    ctx.strokeStyle = "rgba(62, 190, 255, .95)";
    ctx.fillStyle = fill;
    ctx.shadowColor = "rgba(33, 162, 255, .98)";
    ctx.shadowBlur = blur;
    ctx.strokeText(text, x, y);
    ctx.fillText(text, x, y);
    ctx.shadowBlur = Math.max(8, blur / 3);
    ctx.strokeText(text, x, y);
    ctx.fillText(text, x, y);
    ctx.restore();
  }

  async function ensureBackground(){
    if(bg.complete && bg.naturalWidth) return;
    await new Promise((resolve,reject)=>{
      bg.addEventListener("load",resolve,{once:true});
      bg.addEventListener("error",reject,{once:true});
    });
  }

  async function renderResultCard(result = {}){
    await ensureBackground();
    shareCanvas.width = CARD_W;
    shareCanvas.height = CARD_H;

    shareCtx.clearRect(0,0,CARD_W,CARD_H);
    shareCtx.drawImage(bg,0,0,CARD_W,CARD_H);

    // The background contains all fixed artwork and labels. Only the live
    // values are drawn, making every exported card visually identical.
    const scoreValue = Number.isFinite(result.score) ? result.score : score;
    const elapsedValue = Number.isFinite(result.elapsed) ? result.elapsed : elapsed;
    drawGlowText(shareCtx, String(scoreValue), CARD_W / 2, 442, 190, 840, "900", 34);
    drawGlowText(shareCtx, `${elapsedValue.toFixed(1)} s`, CARD_W / 2, 714, 92, 560, "800", 25);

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
