// HomeLedger charts: small canvas charts drawn by hand, no library. A donut for
// spending by category and grouped bars for income against spending, month by
// month. Both scale to the device pixel ratio so they stay crisp on a phone.

function setupCanvas(canvas) {
  const ratio = window.devicePixelRatio || 1;
  const rect = canvas.getBoundingClientRect();
  const width = Math.max(1, Math.round(rect.width * ratio));
  const height = Math.max(1, Math.round(rect.height * ratio));
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.scale(ratio, ratio);
  return { ctx, width: rect.width, height: rect.height };
}

export function drawDonut(canvas, slices) {
  const { ctx, width, height } = setupCanvas(canvas);
  const total = slices.reduce((sum, s) => sum + s.amount, 0);
  const cx = width / 2;
  const cy = height / 2;
  const outer = Math.min(width, height) / 2 - 6;
  const inner = outer * 0.62;
  ctx.clearRect(0, 0, width, height);
  if (total <= 0) {
    ctx.beginPath();
    ctx.arc(cx, cy, outer, 0, Math.PI * 2);
    ctx.fillStyle = '#e7e2d6';
    ctx.fill();
  } else {
    let angle = -Math.PI / 2;
    for (const slice of slices) {
      const sweep = (slice.amount / total) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, outer, angle, angle + sweep);
      ctx.closePath();
      ctx.fillStyle = slice.color;
      ctx.fill();
      angle += sweep;
    }
  }
  ctx.beginPath();
  ctx.arc(cx, cy, inner, 0, Math.PI * 2);
  ctx.fillStyle = '#fffdf8';
  ctx.fill();
  ctx.fillStyle = '#243b3a';
  ctx.font = '700 22px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`$${Math.round(total).toLocaleString('en-US')}`, cx, cy - 8);
  ctx.fillStyle = '#6b7c7a';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText('spent', cx, cy + 13);
}

export function drawBars(canvas, months, income, spending) {
  const { ctx, width, height } = setupCanvas(canvas);
  const niceMax = Math.ceil(Math.max(...income, ...spending, 1) / 1000) * 1000;
  const max = niceMax;
  const padLeft = 52;
  const padBottom = 26;
  const padTop = 14;
  const plotW = width - padLeft - 12;
  const plotH = height - padTop - padBottom;
  ctx.clearRect(0, 0, width, height);
  ctx.strokeStyle = '#e3ddd0';
  ctx.lineWidth = 1;
  ctx.fillStyle = '#8a9490';
  ctx.font = '11px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  for (let i = 0; i <= 4; i++) {
    const value = (max / 4) * i;
    const y = padTop + plotH - (plotH * i) / 4;
    ctx.beginPath();
    ctx.moveTo(padLeft, y);
    ctx.lineTo(width - 12, y);
    ctx.stroke();
    ctx.fillText(`$${(value / 1000).toFixed(value % 1000 === 0 ? 0 : 1)}k`, padLeft - 8, y);
  }
  const groupW = plotW / months.length;
  const barW = Math.min(22, (groupW - 18) / 2);
  months.forEach((label, i) => {
    const gx = padLeft + i * groupW + groupW / 2;
    const incomeH = (income[i] / max) * plotH;
    const spendH = (spending[i] / max) * plotH;
    ctx.fillStyle = '#2f6f6a';
    ctx.fillRect(gx - barW - 2, padTop + plotH - incomeH, barW, incomeH);
    ctx.fillStyle = '#d95f4b';
    ctx.fillRect(gx + 2, padTop + plotH - spendH, barW, spendH);
    ctx.fillStyle = '#5d6b69';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(label, gx, padTop + plotH + 8);
  });
}

export function drawLegend(container, items) {
  container.innerHTML = '';
  for (const item of items) {
    const row = document.createElement('div');
    row.className = 'legend-row';
    const dot = document.createElement('span');
    dot.className = 'legend-dot';
    dot.style.background = item.color;
    const name = document.createElement('span');
    name.className = 'legend-name';
    name.textContent = item.label;
    const value = document.createElement('span');
    value.className = 'legend-value';
    value.textContent = `$${Math.round(item.amount).toLocaleString('en-US')}`;
    row.append(dot, name, value);
    container.append(row);
  }
}
