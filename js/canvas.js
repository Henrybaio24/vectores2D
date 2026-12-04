// ========================================================
// GEOGEBRA CANVAS ENGINE (Light Graph-Paper Theme)
// ========================================================
const ZOOM_MIN = 0.02, ZOOM_MAX = 2000;

function resetLabelPositions() {
  labelOffsets[activeSystem] = {};
  renderActiveCanvas();
  showToast('Posiciones de los carteles restablecidas');
}

function canvasCssSize() {
  const canvas = document.getElementById('mainCanvas');
  const rect = canvas.parentElement.getBoundingClientRect();
  return { w: rect.width || 800, h: rect.height || 500 };
}

// Calcula una escala en la que el vector (y sus carteles) caben en el lienzo
function fitViewport(sys) {
  const vp = viewports[sys];
  const { w, h } = canvasCssSize();
  vp.offsetX = 0;
  vp.offsetY = 0;
  if (vector.r < 1e-9) { vp.scale = 38; return; }
  const halfW = Math.max(60, w / 2 - 130);
  const halfH = Math.max(50, h / 2 - 80);
  const ex = Math.abs(vector.x), ey = Math.abs(vector.y);
  const s = Math.min(ex > 1e-9 ? halfW / ex : Infinity, ey > 1e-9 ? halfH / ey : Infinity);
  const target = Math.min(s, Math.max(85, 140 / vector.r));
  vp.scale = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, target));
}

// Reencuadra solo si la punta quedó fuera de la vista o el vector es diminuto
function ensureVectorVisible(sys) {
  const vp = viewports[sys];
  const { w, h } = canvasCssSize();
  const tipX = w / 2 + vp.offsetX + vector.x * vp.scale;
  const tipY = h / 2 + vp.offsetY - vector.y * vp.scale;
  const out = tipX < 40 || tipX > w - 40 || tipY < 40 || tipY > h - 40;
  const tiny = vector.r > 1e-9 && vector.r * vp.scale < 40;
  if (out || tiny) fitViewport(sys);
}

function resetActiveViewport() {
  fitViewport(activeSystem);
  renderActiveCanvas();
}

function zoomActive(factor) {
  const vp = viewports[activeSystem];
  vp.scale = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, vp.scale * factor));
  renderActiveCanvas();
}

function toScreen(mathX, mathY, originX, originY, scale) {
  return {
    x: originX + mathX * scale,
    y: originY - mathY * scale
  };
}

function drawArrow(ctx, fromX, fromY, toX, toY, color, width = 3.5, headLen = 13) {
  const dx = toX - fromX;
  const dy = toY - fromY;
  const len = Math.hypot(dx, dy);
  if (len < 1e-4) return;

  const angle = Math.atan2(dy, dx);
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  ctx.beginPath();
  ctx.moveTo(fromX, fromY);
  ctx.lineTo(toX, toY);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(toX, toY);
  ctx.lineTo(toX - headLen * Math.cos(angle - Math.PI / 6), toY - headLen * Math.sin(angle - Math.PI / 6));
  ctx.lineTo(toX - headLen * Math.cos(angle + Math.PI / 6), toY - headLen * Math.sin(angle + Math.PI / 6));
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawBadge(ctx, text, x, y, options = {}) {
  const {
    bgColor = '#ffffff',
    borderColor = '#334155',
    textColor = '#0f172a',
    fontSize = 11,
    fontWeight = 'bold',
    paddingX = 8,
    paddingY = 4,
    align = 'center',
    dpr = 1
  } = options;

  const safeText = (text !== undefined && text !== null) ? String(text) : '';

  ctx.save();
  ctx.font = `${fontWeight} ${fontSize * dpr}px 'JetBrains Mono', monospace`;
  const metrics = ctx.measureText(safeText);
  const textW = metrics.width;
  const textH = fontSize * dpr * 1.25;
  const padX = paddingX * dpr;
  const padY = paddingY * dpr;
  const boxW = textW + padX * 2;
  const boxH = textH + padY * 2;

  let boxX = x - boxW / 2;
  if (align === 'left') boxX = x;
  if (align === 'right') boxX = x - boxW;
  const boxY = y - boxH / 2;

  ctx.shadowColor = 'rgba(15, 23, 42, 0.16)';
  ctx.shadowBlur = 6 * dpr;
  ctx.shadowOffsetY = 2 * dpr;

  ctx.fillStyle = bgColor;
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 1.8 * dpr;

  ctx.beginPath();
  ctx.roundRect(boxX, boxY, boxW, boxH, 6 * dpr);
  ctx.fill();
  ctx.stroke();

  ctx.shadowColor = 'transparent';
  ctx.fillStyle = textColor;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(safeText, boxX + padX, boxY + boxH / 2 + 0.5 * dpr);
  ctx.restore();
}

function drawCallout(ctx, startX, startY, endX, endY, color, dpr) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 1.8 * dpr;
  ctx.setLineDash([4 * dpr, 3 * dpr]);
  ctx.beginPath();
  ctx.moveTo(startX, startY);
  ctx.lineTo(endX, endY);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.arc(startX, startY, 3.5 * dpr, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawInteractiveBadge(ctx, badgeId, text, defaultX, defaultY, options = {}) {
  const {
    bgColor = '#ffffff',
    borderColor = '#334155',
    textColor = '#0f172a',
    fontSize = 15,
    fontWeight = 'bold',
    paddingX = 14,
    paddingY = 8,
    align = 'center',
    dpr = 1,
    anchorX = null,
    anchorY = null,
    drawLead = true,
    leaderColor = borderColor,
    maxWidth = null
  } = options;

  const safeText = (text !== undefined && text !== null) ? String(text) : '';
  if (!safeText) return;

  const sysOffsets = labelOffsets[activeSystem] || {};
  const savedOffset = sysOffsets[badgeId] || { x: 0, y: 0 };
  const userMoved = savedOffset.x !== 0 || savedOffset.y !== 0;

  let posX = defaultX + savedOffset.x * dpr;
  let posY = defaultY + savedOffset.y * dpr;

  ctx.save();
  let fs = fontSize * dpr;
  ctx.font = `${fontWeight} ${fs}px 'JetBrains Mono', monospace`;
  let textW = ctx.measureText(safeText).width;
  const padX = paddingX * dpr;
  const padY = paddingY * dpr;

  if (maxWidth && textW + padX * 2 > maxWidth) {
    fs = Math.max(8 * dpr, fs * (maxWidth - padX * 2) / textW);
    ctx.font = `${fontWeight} ${fs}px 'JetBrains Mono', monospace`;
    textW = ctx.measureText(safeText).width;
  }

  const textH = fs * 1.35;
  const boxW = textW + padX * 2;
  const boxH = textH + padY * 2;

  let boxX = posX - boxW / 2;
  if (align === 'left') boxX = posX;
  if (align === 'right') boxX = posX - boxW;
  let boxY = posY - boxH / 2;

  if (!userMoved && draggedBadgeId !== badgeId) {
    const cw = ctx.canvas.width, ch = ctx.canvas.height;
    const m = 6 * dpr;
    const gap = 4 * dpr;
    const clampX = bx => Math.min(Math.max(bx, m), Math.max(m, cw - boxW - m));
    const clampY = by => Math.min(Math.max(by, m), Math.max(m, ch - boxH - m));
    const hit = (bx, by) => currentBadgesOnScreen.some(o => !o.moved &&
      bx < o.x + o.w + gap && o.x < bx + boxW + gap && by < o.y + o.h + gap && o.y < by + boxH + gap);

    boxX = clampX(boxX);
    boxY = clampY(boxY);

    if (hit(boxX, boxY)) {
      const stepY = boxH + gap;
      const stepX = boxW * 0.5 + gap;
      let found = false;
      for (let k = 1; k <= 7 && !found; k++) {
        const cands = [[0, -k], [0, k], [-k, 0], [k, 0], [-k, -k], [k, -k], [-k, k], [k, k]];
        for (const [cx, cy] of cands) {
          const nx = clampX(boxX + cx * stepX), ny = clampY(boxY + cy * stepY);
          if (!hit(nx, ny)) { boxX = nx; boxY = ny; found = true; break; }
        }
      }
    }

    posX = align === 'left' ? boxX : (align === 'right' ? boxX + boxW : boxX + boxW / 2);
    posY = boxY + boxH / 2;
  }

  currentBadgesOnScreen.push({ id: badgeId, x: boxX, y: boxY, w: boxW, h: boxH, dpr, moved: userMoved });

  if (anchorX !== null && anchorY !== null && drawLead) {
    const distToAnchor = Math.hypot(posX - anchorX, posY - anchorY);
    if (distToAnchor > 14 * dpr) {
      drawCallout(ctx, anchorX, anchorY, posX, posY, leaderColor, dpr);
    }
  }

  const isBeingDragged = (draggedBadgeId === badgeId);

  ctx.shadowColor = isBeingDragged ? 'rgba(79, 70, 229, 0.5)' : 'rgba(15, 23, 42, 0.22)';
  ctx.shadowBlur = (isBeingDragged ? 16 : 8) * dpr;
  ctx.shadowOffsetY = (isBeingDragged ? 4 : 2.5) * dpr;

  ctx.fillStyle = isBeingDragged ? '#f5f3ff' : bgColor;
  ctx.strokeStyle = isBeingDragged ? '#4f46e5' : borderColor;
  ctx.lineWidth = (isBeingDragged ? 3.0 : 2.2) * dpr;

  ctx.beginPath();
  ctx.roundRect(boxX, boxY, boxW, boxH, 9 * dpr);
  ctx.fill();
  ctx.stroke();

  ctx.shadowColor = 'transparent';
  ctx.fillStyle = isBeingDragged ? '#4338ca' : textColor;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(safeText, boxX + padX, boxY + boxH / 2 + 0.5 * dpr);
  ctx.restore();
}

function niceStep(scaleCss) {
  const raw = 30 / scaleCss;
  const p = Math.pow(10, Math.floor(Math.log10(raw)));
  const m = raw / p;
  const mant = m <= 1 ? 1 : (m <= 2 ? 2 : (m <= 5 ? 5 : 10));
  return { step: Number((mant * p).toPrecision(12)), sub: mant === 2 ? 4 : 5 };
}

function fmtNum(v) {
  return String(Number(v.toPrecision(6)));
}

function eachLine(origin, size, pxStep, cb) {
  const i0 = Math.floor(-origin / pxStep) - 1;
  const i1 = Math.ceil((size - origin) / pxStep) + 1;
  for (let i = i0; i <= i1; i++) cb(origin + i * pxStep, i);
}

function drawGrid(ctx, w, h, originX, originY, scale, dpr) {
  ctx.save();
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, w, h);

  const { step, sub } = niceStep(scale / dpr);
  const stepPx = step * scale;
  const subStepPx = stepPx / sub;

  if (subStepPx >= 8 * dpr) {
    ctx.strokeStyle = '#f1f5f9';
    ctx.lineWidth = 0.8 * dpr;
    ctx.beginPath();
    eachLine(originX, w, subStepPx, (x) => { ctx.moveTo(x, 0); ctx.lineTo(x, h); });
    eachLine(originY, h, subStepPx, (y) => { ctx.moveTo(0, y); ctx.lineTo(w, y); });
    ctx.stroke();
  }

  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 1.2 * dpr;
  ctx.beginPath();
  eachLine(originX, w, stepPx, (x) => { ctx.moveTo(x, 0); ctx.lineTo(x, h); });
  eachLine(originY, h, stepPx, (y) => { ctx.moveTo(0, y); ctx.lineTo(w, y); });
  ctx.stroke();

  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 2.4 * dpr;
  ctx.beginPath();
  ctx.moveTo(0, originY);
  ctx.lineTo(w, originY);
  ctx.moveTo(originX, 0);
  ctx.lineTo(originX, h);
  ctx.stroke();

  const arr = 9 * dpr;
  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.moveTo(w - arr * 1.5, originY - arr / 2);
  ctx.lineTo(w, originY);
  ctx.lineTo(w - arr * 1.5, originY + arr / 2);
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(originX - arr / 2, arr * 1.5);
  ctx.lineTo(originX, 0);
  ctx.lineTo(originX + arr / 2, arr * 1.5);
  ctx.fill();

  const badgeOpts = { bgColor: '#ffffff', borderColor: '#94a3b8', textColor: '#334155', fontSize: 12, paddingX: 6, paddingY: 3, dpr };

  eachLine(originX, w, stepPx, (x, i) => {
    if (i === 0) return;
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1.5 * dpr;
    ctx.beginPath();
    ctx.moveTo(x, originY - 4 * dpr);
    ctx.lineTo(x, originY + 4 * dpr);
    ctx.stroke();
    if (Math.abs(x - originX) > 65 * dpr) {
      drawBadge(ctx, fmtNum(i * step), x, originY + 22 * dpr, badgeOpts);
    }
  });

  eachLine(originY, h, stepPx, (y, i) => {
    if (i === 0) return;
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1.5 * dpr;
    ctx.beginPath();
    ctx.moveTo(originX - 4 * dpr, y);
    ctx.lineTo(originX + 4 * dpr, y);
    ctx.stroke();
    if (Math.abs(y - originY) > 65 * dpr) {
      drawBadge(ctx, fmtNum(-i * step), originX - 28 * dpr, y, Object.assign({ align: 'right' }, badgeOpts));
    }
  });

  drawInteractiveBadge(ctx, 'origin', 'O(0,0)', originX - 52 * dpr, originY + 42 * dpr, {
    bgColor: '#f8fafc',
    borderColor: '#475569',
    textColor: '#0f172a',
    fontSize: 13,
    paddingX: 10,
    paddingY: 5,
    drawLead: false,
    dpr
  });

  ctx.restore();
}

// --------------------------------------------------------
// RENDER CARTESIAN CANVAS
// --------------------------------------------------------
function renderCartesianCanvas(ctx, w, h, originX, originY, scale, dpr) {
  currentBadgesOnScreen = [];
  drawGrid(ctx, w, h, originX, originY, scale, dpr);

  drawInteractiveBadge(ctx, 'axisX', `+X (î) [${currentUnit}]`, w - 100 * dpr, originY - 30 * dpr, {
    bgColor: '#eff6ff', borderColor: '#2563eb', textColor: '#1d4ed8', fontSize: 14, paddingX: 12, paddingY: 6, drawLead: false, dpr
  });
  drawInteractiveBadge(ctx, 'axisY', `+Y (ĵ) [${currentUnit}]`, originX + 85 * dpr, 34 * dpr, {
    bgColor: '#eff6ff', borderColor: '#2563eb', textColor: '#1d4ed8', fontSize: 14, paddingX: 12, paddingY: 6, drawLead: false, dpr
  });

  const { x, y, alphaDeg, betaDeg } = vector;
  const target = toScreen(x, y, originX, originY, scale);
  const projX = toScreen(x, 0, originX, originY, scale);
  const projY = toScreen(0, y, originX, originY, scale);

  const isXPos = x >= 0;
  const isYPos = y >= 0;

  ctx.save();
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 2.0 * dpr;
  ctx.setLineDash([6 * dpr, 4 * dpr]);
  ctx.beginPath();
  ctx.moveTo(target.x, target.y);
  ctx.lineTo(projX.x, projX.y);
  ctx.moveTo(target.x, target.y);
  ctx.lineTo(projY.x, projY.y);
  ctx.stroke();
  ctx.restore();

  drawArrow(ctx, originX, originY, projX.x, projX.y, '#0284c7', 4.5 * dpr, 14 * dpr);
  drawArrow(ctx, originX, originY, projY.x, projY.y, '#0284c7', 4.5 * dpr, 14 * dpr);

  const unitI = toScreen(1, 0, originX, originY, scale);
  const unitJ = toScreen(0, 1, originX, originY, scale);
  drawArrow(ctx, originX, originY, unitI.x, unitI.y, '#059669', 5.0 * dpr, 14 * dpr);
  drawArrow(ctx, originX, originY, unitJ.x, unitJ.y, '#059669', 5.0 * dpr, 14 * dpr);

  const unitITargetY = originY + (isYPos ? 52 : -52) * dpr;
  drawInteractiveBadge(ctx, 'unitI', 'î', unitI.x, unitITargetY, {
    bgColor: '#ecfdf5', borderColor: '#059669', textColor: '#047857', fontSize: 16, paddingX: 12, paddingY: 6, anchorX: unitI.x, anchorY: originY, leaderColor: '#059669', dpr
  });

  const unitJTargetX = originX + (isXPos ? -80 : 80) * dpr;
  drawInteractiveBadge(ctx, 'unitJ', 'ĵ', unitJTargetX, unitJ.y, {
    bgColor: '#ecfdf5', borderColor: '#059669', textColor: '#047857', fontSize: 16, paddingX: 12, paddingY: 6, anchorX: originX, anchorY: unitJ.y, leaderColor: '#059669', dpr
  });

  const midAxX = (originX + projX.x) / 2;
  const axYTarget = originY + (isYPos ? 95 : -95) * dpr;
  drawInteractiveBadge(ctx, 'compAx', `Ax = ${x.toFixed(2)}î [${currentUnit}]`, midAxX, axYTarget, {
    bgColor: '#f0f9ff', borderColor: '#0284c7', textColor: '#0369a1', fontSize: 15, paddingX: 13, paddingY: 7, anchorX: midAxX, anchorY: originY, leaderColor: '#0284c7', dpr
  });

  const midAyY = (originY + projY.y) / 2;
  const ayXTarget = originX + (isXPos ? -150 : 150) * dpr;
  drawInteractiveBadge(ctx, 'compAy', `Ay = ${y.toFixed(2)}ĵ [${currentUnit}]`, ayXTarget, midAyY, {
    bgColor: '#f0f9ff', borderColor: '#0284c7', textColor: '#0369a1', fontSize: 15, paddingX: 13, paddingY: 7, anchorX: originX, anchorY: midAyY, leaderColor: '#0284c7', dpr
  });

  const mathTheta = Math.atan2(y, x);
  const vecDist = Math.hypot(target.x - originX, target.y - originY);

  if (Math.hypot(x, y) > 0.05) {
    const arcRAlpha = Math.max(46 * dpr, Math.min(75 * dpr, vecDist * 0.42));
    const arcRBeta  = Math.max(90 * dpr, Math.min(145 * dpr, vecDist * 0.82));

    const alphaRad = (alphaDeg * Math.PI) / 180;
    const screenEndAlpha = -mathTheta;

    if (alphaDeg > 0.5) {
      ctx.save();
      ctx.strokeStyle = '#d97706';
      ctx.lineWidth = 3.6 * dpr;
      ctx.beginPath();
      const isCCWAlpha = (y >= 0);
      ctx.arc(originX, originY, arcRAlpha, 0, screenEndAlpha, isCCWAlpha);
      ctx.stroke();
      ctx.restore();

      let midAlphaScreen = isCCWAlpha ? -alphaRad / 2 : alphaRad / 2;
      const axPointX = originX + arcRAlpha * Math.cos(midAlphaScreen);
      const axPointY = originY + arcRAlpha * Math.sin(midAlphaScreen);
      const distA = arcRAlpha + 55 * dpr;
      const axBadgeX = originX + distA * Math.cos(midAlphaScreen);
      const axBadgeY = originY + distA * Math.sin(midAlphaScreen);

      drawInteractiveBadge(ctx, 'angleAlpha', `α = ${alphaDeg.toFixed(1)}°`, axBadgeX, axBadgeY, {
        bgColor: '#fffbeb', borderColor: '#d97706', textColor: '#92400e', fontSize: 15, paddingX: 13, paddingY: 7, anchorX: axPointX, anchorY: axPointY, leaderColor: '#d97706', dpr
      });
    }

    if (betaDeg > 0.5) {
      const screenStartY = -Math.PI / 2;
      const screenVecAngle = -mathTheta;

      ctx.save();
      ctx.strokeStyle = '#e11d48';
      ctx.lineWidth = 3.2 * dpr;
      ctx.setLineDash([6 * dpr, 4 * dpr]);
      ctx.beginPath();
      const sweepCCWBeta = (x < 0);
      ctx.arc(originX, originY, arcRBeta, screenStartY, screenVecAngle, sweepCCWBeta);
      ctx.stroke();
      ctx.restore();

      let midBetaScreen;
      if (!sweepCCWBeta) {
        let diff = screenVecAngle - screenStartY;
        while (diff < 0) diff += 2 * Math.PI;
        midBetaScreen = screenStartY + diff / 2;
      } else {
        let diff = screenStartY - screenVecAngle;
        while (diff < 0) diff += 2 * Math.PI;
        midBetaScreen = screenStartY - diff / 2;
      }

      const bxPointX = originX + arcRBeta * Math.cos(midBetaScreen);
      const bxPointY = originY + arcRBeta * Math.sin(midBetaScreen);
      const distB = arcRBeta + 58 * dpr;
      const bxBadgeX = originX + distB * Math.cos(midBetaScreen);
      const bxBadgeY = originY + distB * Math.sin(midBetaScreen);

      drawInteractiveBadge(ctx, 'angleBeta', `β = ${betaDeg.toFixed(1)}°`, bxBadgeX, bxBadgeY, {
        bgColor: '#fff1f2', borderColor: '#e11d48', textColor: '#be123c', fontSize: 15, paddingX: 13, paddingY: 7, anchorX: bxPointX, anchorY: bxPointY, leaderColor: '#e11d48', dpr
      });
    }
  }

  drawArrow(ctx, originX, originY, target.x, target.y, '#4338ca', 5.6 * dpr, 18 * dpr);

  ctx.fillStyle = '#4338ca';
  ctx.beginPath();
  ctx.arc(target.x, target.y, 8.0 * dpr, 0, Math.PI * 2);
  ctx.fill();

  const tipAngle = Math.atan2(target.y - originY, target.x - originX);
  const offsetDist = 92 * dpr;
  const tagTargetX = target.x + Math.cos(tipAngle) * offsetDist;
  const tagTargetY = target.y + Math.sin(tipAngle) * offsetDist;

  const signY = y >= 0 ? '+' : '-';
  const labelLine = `A⃗ = ${x.toFixed(2)}î ${signY} ${Math.abs(y).toFixed(2)}ĵ [${currentUnit}]`;
  drawInteractiveBadge(ctx, 'mainVectorCart', labelLine, tagTargetX, tagTargetY, {
    bgColor: '#ffffff',
    borderColor: '#4338ca',
    textColor: '#312e81',
    fontSize: 16,
    fontWeight: 'bold',
    paddingX: 15,
    paddingY: 9,
    anchorX: target.x,
    anchorY: target.y,
    leaderColor: '#4338ca',
    dpr
  });
}

// --------------------------------------------------------
// RENDER POLAR CANVAS
// --------------------------------------------------------
function renderPolarCanvas(ctx, w, h, originX, originY, scale, dpr) {
  currentBadgesOnScreen = [];
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, w, h);

  ctx.save();
  const ringInfo = niceStep(scale / dpr);
  const ringStep = ringInfo.step;
  const maxR = Math.hypot(w, h) / scale;
  const fullLabels = (ringStep * scale / dpr) >= 95;
  const nRings = Math.ceil(maxR / ringStep);
  for (let i = 1; i <= nRings; i++) {
    const cr = i * ringStep;
    ctx.beginPath();
    ctx.strokeStyle = (i % 2 === 0) ? '#cbd5e1' : '#e2e8f0';
    ctx.lineWidth = 1.3 * dpr;
    ctx.arc(originX, originY, cr * scale, 0, Math.PI * 2);
    ctx.stroke();

    const lx = originX + cr * scale + 10 * dpr;
    if (lx > -60 * dpr && lx < w + 60 * dpr) {
      drawBadge(ctx, fullLabels ? `r=${fmtNum(cr)} [${currentUnit}]` : fmtNum(cr), lx, originY - 22 * dpr, {
        bgColor: '#ffffff', borderColor: '#cbd5e1', textColor: '#475569', fontSize: 12, paddingX: 7, paddingY: 3.5, dpr
      });
    }
  }

  ctx.strokeStyle = '#e2e8f0';
  ctx.setLineDash([3 * dpr, 4 * dpr]);
  for (let a = 0; a < 360; a += 30) {
    const rad = (a * Math.PI) / 180;
    ctx.beginPath();
    ctx.moveTo(originX, originY);
    ctx.lineTo(originX + Math.cos(rad) * 2000, originY - Math.sin(rad) * 2000);
    ctx.stroke();
  }
  ctx.restore();

  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 2.4 * dpr;
  ctx.beginPath();
  ctx.moveTo(0, originY);
  ctx.lineTo(w, originY);
  ctx.moveTo(originX, 0);
  ctx.lineTo(originX, h);
  ctx.stroke();

  drawInteractiveBadge(ctx, 'polarAxis', 'EJE POLAR (0°)', w - 95 * dpr, originY - 28 * dpr, {
    bgColor: '#eff6ff', borderColor: '#2563eb', textColor: '#1d4ed8', fontSize: 14, paddingX: 12, paddingY: 6, drawLead: false, dpr
  });
  drawInteractiveBadge(ctx, 'polar90', '90°', originX + 36 * dpr, 32 * dpr, { bgColor: '#ffffff', borderColor: '#94a3b8', textColor: '#334155', fontSize: 13, paddingX: 8, paddingY: 4, drawLead: false, dpr });
  drawInteractiveBadge(ctx, 'polar180', '180°', 52 * dpr, originY - 24 * dpr, { bgColor: '#ffffff', borderColor: '#94a3b8', textColor: '#334155', fontSize: 13, paddingX: 8, paddingY: 4, drawLead: false, dpr });
  drawInteractiveBadge(ctx, 'polar270', '270°', originX + 36 * dpr, h - 32 * dpr, { bgColor: '#ffffff', borderColor: '#94a3b8', textColor: '#334155', fontSize: 13, paddingX: 8, paddingY: 4, drawLead: false, dpr });

  const { x, y, r, thetaDeg, phiDeg, ux, uy } = vector;
  const target = toScreen(x, y, originX, originY, scale);
  const radPolar = (thetaDeg * Math.PI) / 180;

  const arcRTheta = Math.min(95 * dpr, Math.max(38 * dpr, (r * scale) * 0.52));
  if (r > 0.05 && arcRTheta > 12 * dpr && thetaDeg > 0.5 && thetaDeg < 359.5) {
    ctx.save();
    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 3.6 * dpr;
    ctx.beginPath();
    ctx.arc(originX, originY, arcRTheta, 0, -radPolar, true);
    ctx.stroke();
    ctx.restore();

    const midThetaScreen = -radPolar / 2;
    const arcPtX = originX + arcRTheta * Math.cos(midThetaScreen);
    const arcPtY = originY + arcRTheta * Math.sin(midThetaScreen);
    const tx = originX + (arcRTheta + 62 * dpr) * Math.cos(midThetaScreen);
    const ty = originY + (arcRTheta + 62 * dpr) * Math.sin(midThetaScreen);

    drawInteractiveBadge(ctx, 'polarTheta', `θ = ${thetaDeg.toFixed(1)}°`, tx, ty, {
      bgColor: '#fffbeb', borderColor: '#d97706', textColor: '#92400e', fontSize: 15, paddingX: 13, paddingY: 7, anchorX: arcPtX, anchorY: arcPtY, leaderColor: '#d97706', dpr
    });
  }

  const isAxial = Math.abs(x) < 1e-4 || Math.abs(y) < 1e-4;
  if (!isAxial && phiDeg > 0.5 && phiDeg < 89.5) {
    ctx.save();
    ctx.strokeStyle = '#059669';
    ctx.lineWidth = 3.2 * dpr;
    ctx.setLineDash([5 * dpr, 4 * dpr]);
    const arcRefR = Math.max(28 * dpr, arcRTheta * 0.72);

    let refStartScreen = 0;
    let isCCW = true;
    let midPhiScreen = 0;
    const phiRad = (phiDeg * Math.PI) / 180;

    if (x > 0 && y > 0) {
      refStartScreen = 0;
      isCCW = true;
      midPhiScreen = -phiRad / 2;
    } else if (x < 0 && y > 0) {
      refStartScreen = Math.PI;
      isCCW = false;
      midPhiScreen = Math.PI + phiRad / 2;
    } else if (x < 0 && y < 0) {
      refStartScreen = Math.PI;
      isCCW = true;
      midPhiScreen = Math.PI - phiRad / 2;
    } else {
      refStartScreen = 0;
      isCCW = false;
      midPhiScreen = phiRad / 2;
    }

    ctx.beginPath();
    const refEndScreen = (x < 0 && y < 0) ? Math.PI - phiRad : -radPolar;
    ctx.arc(originX, originY, arcRefR, refStartScreen, refEndScreen, isCCW);
    ctx.stroke();
    ctx.restore();

    const phiPtX = originX + arcRefR * Math.cos(midPhiScreen);
    const phiPtY = originY + arcRefR * Math.sin(midPhiScreen);
    const phiBadgeX = originX + (arcRefR + 58 * dpr) * Math.cos(midPhiScreen);
    const phiBadgeY = originY + (arcRefR + 58 * dpr) * Math.sin(midPhiScreen);

    drawInteractiveBadge(ctx, 'polarPhi', `φ_ref = ${phiDeg.toFixed(1)}°`, phiBadgeX, phiBadgeY, {
      bgColor: '#ecfdf5', borderColor: '#059669', textColor: '#047857', fontSize: 14, paddingX: 11, paddingY: 6, anchorX: phiPtX, anchorY: phiPtY, leaderColor: '#059669', dpr
    });
  }

  const unitTarget = toScreen(ux, uy, originX, originY, scale);
  drawArrow(ctx, originX, originY, unitTarget.x, unitTarget.y, '#9333ea', 5.0 * dpr, 14 * dpr);

  const perpAngle = -radPolar + ((y < 0) ? -Math.PI / 2 : Math.PI / 2);
  const uTagX = unitTarget.x + Math.cos(perpAngle) * 48 * dpr;
  const uTagY = unitTarget.y + Math.sin(perpAngle) * 48 * dpr;

  drawInteractiveBadge(ctx, 'polarUnitU', 'û', uTagX, uTagY, {
    bgColor: '#faf5ff', borderColor: '#9333ea', textColor: '#6b21a8', fontSize: 16, paddingX: 12, paddingY: 6, anchorX: unitTarget.x, anchorY: unitTarget.y, leaderColor: '#9333ea', dpr
  });

  drawArrow(ctx, originX, originY, target.x, target.y, '#d97706', 5.6 * dpr, 18 * dpr);

  const midVectorX = (originX + target.x) / 2;
  const midVectorY = (originY + target.y) / 2;
  const magOffsetAngle = -radPolar + ((y < 0) ? Math.PI / 2 : -Math.PI / 2);
  const magX = midVectorX + Math.cos(magOffsetAngle) * 50 * dpr;
  const magY = midVectorY + Math.sin(magOffsetAngle) * 50 * dpr;

  drawInteractiveBadge(ctx, 'polarMag', `r = ${r.toFixed(2)} [${currentUnit}]`, magX, magY, {
    bgColor: '#fffbeb', borderColor: '#d97706', textColor: '#92400e', fontSize: 15, paddingX: 13, paddingY: 7, anchorX: midVectorX, anchorY: midVectorY, leaderColor: '#d97706', dpr
  });

  ctx.fillStyle = '#d97706';
  ctx.beginPath();
  ctx.arc(target.x, target.y, 8.0 * dpr, 0, Math.PI * 2);
  ctx.fill();

  const polarTipAngle = Math.atan2(target.y - originY, target.x - originX);
  const polarTagDist = 88 * dpr;
  const pTagX = target.x + Math.cos(polarTipAngle) * polarTagDist;
  const pTagY = target.y + Math.sin(polarTipAngle) * polarTagDist;

  drawInteractiveBadge(ctx, 'polarFinalTag', `(${r.toFixed(2)} [${currentUnit}] ; ${thetaDeg.toFixed(2)}°)`, pTagX, pTagY, {
    bgColor: '#ffffff', borderColor: '#d97706', textColor: '#78350f', fontSize: 16, paddingX: 15, paddingY: 8, anchorX: target.x, anchorY: target.y, leaderColor: '#d97706', dpr
  });
}

// --------------------------------------------------------
// RENDER GEOGRAPHIC CANVAS
// --------------------------------------------------------
function renderGeographicCanvas(ctx, w, h, originX, originY, scale, dpr) {
  currentBadgesOnScreen = [];
  drawGrid(ctx, w, h, originX, originY, scale, dpr);

  drawInteractiveBadge(ctx, 'geoMeaningBanner', `→ ${vector.geoMeaning}`, 28 * dpr, h - 34 * dpr, {
    bgColor: '#f0f9ff', borderColor: '#0284c7', textColor: '#0369a1', fontSize: 13, paddingX: 14, paddingY: 7, align: 'left', drawLead: false, maxWidth: w - 56 * dpr, dpr
  });

  ctx.save();
  ctx.strokeStyle = '#0284c7';
  ctx.lineWidth = 3.6 * dpr;
  ctx.beginPath();
  ctx.moveTo(originX, 0);
  ctx.lineTo(originX, h);
  ctx.stroke();

  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 2.6 * dpr;
  ctx.beginPath();
  ctx.moveTo(0, originY);
  ctx.lineTo(w, originY);
  ctx.stroke();

  drawInteractiveBadge(ctx, 'geoN', 'NORTE (N)', originX + 80 * dpr, 36 * dpr, {
    bgColor: '#f0f9ff', borderColor: '#0284c7', textColor: '#0369a1', fontSize: 15, paddingX: 14, paddingY: 7, drawLead: false, dpr
  });
  drawInteractiveBadge(ctx, 'geoS', 'SUR (S)', originX + 80 * dpr, h - 36 * dpr, {
    bgColor: '#f0f9ff', borderColor: '#0284c7', textColor: '#0369a1', fontSize: 15, paddingX: 14, paddingY: 7, drawLead: false, dpr
  });
  drawInteractiveBadge(ctx, 'geoE', 'ESTE (E)', w - 78 * dpr, originY - 30 * dpr, {
    bgColor: '#f8fafc', borderColor: '#334155', textColor: '#0f172a', fontSize: 15, paddingX: 14, paddingY: 7, drawLead: false, dpr
  });
  drawInteractiveBadge(ctx, 'geoW', 'OESTE (W)', 78 * dpr, originY - 30 * dpr, {
    bgColor: '#f8fafc', borderColor: '#334155', textColor: '#0f172a', fontSize: 15, paddingX: 14, paddingY: 7, drawLead: false, dpr
  });
  ctx.restore();

  const { x, y, r, geoStr, geoPrimary, geoAngle, geoSecondary } = vector;
  const target = toScreen(x, y, originX, originY, scale);
  const isWest = (geoSecondary === 'W' || geoSecondary === 'O');

  const arcRGeo = Math.min(95 * dpr, Math.max(38 * dpr, (r * scale) * 0.62));
  if (r > 0.05 && arcRGeo > 14 * dpr && geoAngle > 0.5 && geoAngle < 89.5) {
    ctx.save();
    ctx.strokeStyle = '#0891b2';
    ctx.lineWidth = 3.8 * dpr;
    ctx.beginPath();

    const startRad = (geoPrimary === 'N') ? -Math.PI / 2 : Math.PI / 2;
    const targetScreenAngle = Math.atan2(target.y - originY, target.x - originX);

    let isCCW = false;
    if (geoPrimary === 'N' && isWest) isCCW = true;
    else if (geoPrimary === 'N' && !isWest) isCCW = false;
    else if (geoPrimary === 'S' && isWest) isCCW = false;
    else if (geoPrimary === 'S' && !isWest) isCCW = true;

    ctx.arc(originX, originY, arcRGeo, startRad, targetScreenAngle, isCCW);
    ctx.stroke();
    ctx.restore();

    const rumRad = (geoAngle * Math.PI) / 180;
    let midAngle;
    if (geoPrimary === 'N' && !isWest) midAngle = -Math.PI / 2 + rumRad / 2;
    else if (geoPrimary === 'N' && isWest) midAngle = -Math.PI / 2 - rumRad / 2;
    else if (geoPrimary === 'S' && !isWest) midAngle = Math.PI / 2 - rumRad / 2;
    else midAngle = Math.PI / 2 + rumRad / 2;

    const arcPtX = originX + arcRGeo * Math.cos(midAngle);
    const arcPtY = originY + arcRGeo * Math.sin(midAngle);
    const gx = originX + (arcRGeo + 58 * dpr) * Math.cos(midAngle);
    const gy = originY + (arcRGeo + 58 * dpr) * Math.sin(midAngle);

    drawInteractiveBadge(ctx, 'geoRumbo', `Rumbo: ${geoAngle.toFixed(1)}°`, gx, gy, {
      bgColor: '#ecfeff', borderColor: '#0891b2', textColor: '#155e75', fontSize: 15, paddingX: 13, paddingY: 7, anchorX: arcPtX, anchorY: arcPtY, leaderColor: '#0891b2', dpr
    });
  }

  drawArrow(ctx, originX, originY, target.x, target.y, '#0891b2', 5.6 * dpr, 18 * dpr);

  const midVectorX = (originX + target.x) / 2;
  const midVectorY = (originY + target.y) / 2;
  const geoVecAngle = Math.atan2(target.y - originY, target.x - originX);
  const magX = midVectorX + Math.sin(geoVecAngle) * 44 * dpr;
  const magY = midVectorY - Math.cos(geoVecAngle) * 44 * dpr;

  drawInteractiveBadge(ctx, 'geoMag', `|v⃗| = ${r.toFixed(2)} ${currentUnit}`, magX, magY, {
    bgColor: '#ecfeff', borderColor: '#0891b2', textColor: '#155e75', fontSize: 15, paddingX: 13, paddingY: 7, anchorX: midVectorX, anchorY: midVectorY, leaderColor: '#0891b2', dpr
  });

  ctx.fillStyle = '#0891b2';
  ctx.beginPath();
  ctx.arc(target.x, target.y, 8.0 * dpr, 0, Math.PI * 2);
  ctx.fill();

  const geoTipAngle = Math.atan2(target.y - originY, target.x - originX);
  const geoTagDist = 85 * dpr;
  const gTagX = target.x + Math.cos(geoTipAngle) * geoTagDist;
  const gTagY = target.y + Math.sin(geoTipAngle) * geoTagDist;

  drawInteractiveBadge(ctx, 'geoFinalTag', `v⃗ = (${r.toFixed(2)} ${currentUnit}, ${geoStr})`, gTagX, gTagY, {
    bgColor: '#ffffff', borderColor: '#0891b2', textColor: '#164e63', fontSize: 16, paddingX: 15, paddingY: 8, anchorX: target.x, anchorY: target.y, leaderColor: '#0891b2', dpr
  });
}

// ========================================================
// MAIN CANVAS DISPATCH & INTERACTION SETUP
// ========================================================
function renderActiveCanvas() {
  const canvas = document.getElementById('mainCanvas');
  if (!canvas) return;
  const rect = canvas.parentElement.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  const w = Math.floor(rect.width);
  const h = Math.floor(rect.height);
  const pw = Math.round(w * dpr), ph = Math.round(h * dpr);

  if (canvas.width !== pw || canvas.height !== ph) {
    canvas.width = pw;
    canvas.height = ph;
  }

  const ctx = canvas.getContext('2d');
  const vp = viewports[activeSystem];
  const originX = (w / 2 + vp.offsetX) * dpr;
  const originY = (h / 2 + vp.offsetY) * dpr;
  const scale = vp.scale * dpr;

  if (activeSystem === 'cartesian') {
    renderCartesianCanvas(ctx, canvas.width, canvas.height, originX, originY, scale, dpr);
  } else if (activeSystem === 'polar') {
    renderPolarCanvas(ctx, canvas.width, canvas.height, originX, originY, scale, dpr);
  } else if (activeSystem === 'geographic') {
    renderGeographicCanvas(ctx, canvas.width, canvas.height, originX, originY, scale, dpr);
  }
}

function setupMainCanvasInteractions() {
  const canvas = document.getElementById('mainCanvas');

  function findBadgeAtPos(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    const px = (clientX - rect.left) * dpr;
    const py = (clientY - rect.top) * dpr;

    for (let i = currentBadgesOnScreen.length - 1; i >= 0; i--) {
      const b = currentBadgesOnScreen[i];
      if (px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h) {
        return b;
      }
    }
    return null;
  }

  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    const vp = viewports[activeSystem];
    const rect = canvas.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;

    const w = rect.width;
    const h = rect.height;

    const currentOriginX = w / 2 + vp.offsetX;
    const currentOriginY = h / 2 + vp.offsetY;

    const mathX = (mouseX - currentOriginX) / vp.scale;
    const mathY = (currentOriginY - mouseY) / vp.scale;

    const zoomFactor = e.deltaY < 0 ? 1.15 : 0.87;
    const newScale = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, vp.scale * zoomFactor));

    vp.offsetX = mouseX - w / 2 - mathX * newScale;
    vp.offsetY = mouseY - h / 2 + mathY * newScale;
    vp.scale = newScale;

    renderActiveCanvas();
  }, { passive: false });

  canvas.addEventListener('mousemove', (e) => {
    if (!draggedBadgeId && !viewports[activeSystem].isDragging) {
      const badge = findBadgeAtPos(e.clientX, e.clientY);
      canvas.style.cursor = badge ? 'grab' : 'crosshair';
    }
  });

  canvas.addEventListener('mousedown', (e) => {
    const clickedBadge = findBadgeAtPos(e.clientX, e.clientY);
    if (clickedBadge) {
      draggedBadgeId = clickedBadge.id;
      dragBadgeMouseStartX = e.clientX;
      dragBadgeMouseStartY = e.clientY;
      const currentSysOffsets = labelOffsets[activeSystem] || {};
      const currentOffset = currentSysOffsets[draggedBadgeId] || { x: 0, y: 0 };
      dragBadgeInitialOffsetX = currentOffset.x;
      dragBadgeInitialOffsetY = currentOffset.y;
      canvas.style.cursor = 'grabbing';
      renderActiveCanvas();
      return;
    }

    const vp = viewports[activeSystem];
    vp.isDragging = true;
    vp.startX = e.clientX - vp.offsetX;
    vp.startY = e.clientY - vp.offsetY;
    canvas.style.cursor = 'grabbing';
  });

  window.addEventListener('mousemove', (e) => {
    if (draggedBadgeId) {
      const dx = e.clientX - dragBadgeMouseStartX;
      const dy = e.clientY - dragBadgeMouseStartY;
      if (!labelOffsets[activeSystem]) labelOffsets[activeSystem] = {};
      labelOffsets[activeSystem][draggedBadgeId] = {
        x: dragBadgeInitialOffsetX + dx,
        y: dragBadgeInitialOffsetY + dy
      };
      renderActiveCanvas();
      return;
    }

    const vp = viewports[activeSystem];
    if (!vp.isDragging) return;
    vp.offsetX = e.clientX - vp.startX;
    vp.offsetY = e.clientY - vp.startY;
    renderActiveCanvas();
  });

  window.addEventListener('mouseup', () => {
    if (draggedBadgeId) {
      draggedBadgeId = null;
      canvas.style.cursor = 'crosshair';
      renderActiveCanvas();
      return;
    }
    const vp = viewports[activeSystem];
    if (vp.isDragging) {
      vp.isDragging = false;
      canvas.style.cursor = 'crosshair';
    }
  });

  let touchStartX = 0, touchStartY = 0;
  canvas.addEventListener('touchstart', (e) => {
    if (e.touches.length === 1) {
      const touch = e.touches[0];
      const clickedBadge = findBadgeAtPos(touch.clientX, touch.clientY);
      if (clickedBadge) {
        draggedBadgeId = clickedBadge.id;
        dragBadgeMouseStartX = touch.clientX;
        dragBadgeMouseStartY = touch.clientY;
        const currentSysOffsets = labelOffsets[activeSystem] || {};
        const currentOffset = currentSysOffsets[draggedBadgeId] || { x: 0, y: 0 };
        dragBadgeInitialOffsetX = currentOffset.x;
        dragBadgeInitialOffsetY = currentOffset.y;
        return;
      }

      const vp = viewports[activeSystem];
      vp.isDragging = true;
      touchStartX = touch.clientX - vp.offsetX;
      touchStartY = touch.clientY - vp.offsetY;
    }
  }, { passive: true });

  canvas.addEventListener('touchmove', (e) => {
    if (e.touches.length === 1) {
      const touch = e.touches[0];
      if (draggedBadgeId) {
        const dx = touch.clientX - dragBadgeMouseStartX;
        const dy = touch.clientY - dragBadgeMouseStartY;
        if (!labelOffsets[activeSystem]) labelOffsets[activeSystem] = {};
        labelOffsets[activeSystem][draggedBadgeId] = {
          x: dragBadgeInitialOffsetX + dx,
          y: dragBadgeInitialOffsetY + dy
        };
        renderActiveCanvas();
        return;
      }

      const vp = viewports[activeSystem];
      if (vp.isDragging) {
        vp.offsetX = touch.clientX - touchStartX;
        vp.offsetY = touch.clientY - touchStartY;
        renderActiveCanvas();
      }
    }
  }, { passive: true });

  canvas.addEventListener('touchend', () => {
    if (draggedBadgeId) {
      draggedBadgeId = null;
      renderActiveCanvas();
      return;
    }
    const vp = viewports[activeSystem];
    vp.isDragging = false;
  });
}
