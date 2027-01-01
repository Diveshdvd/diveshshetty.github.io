// Normalised coordinates keep the preview and exported overlay aligned at any zoom.
export function bounds(m) {
  const points = m.points;
  const xs = points.map((p) => p[0]),
    ys = points.map((p) => p[1]);
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}
export function paint(c, m, selected = false) {
  const ctx = c.getContext("2d"),
    W = c.width,
    H = c.height;
  const [[ax, ay], [bx, by]] = [m.points[0], m.points.at(-1)];
  const [l, t, r, b] = bounds(m),
    x = l * W,
    y = t * H,
    w = (r - l) * W,
    h = (b - t) * H;
  const size = (m.size * W) / 620;
  ctx.save();
  ctx.strokeStyle = ctx.fillStyle = m.color;
  ctx.lineWidth = Math.max(1, size / 7);
  ctx.lineCap = ctx.lineJoin = "round";
  const line = (a, b, c, d) => {
    ctx.beginPath();
    ctx.moveTo(a, b);
    ctx.lineTo(c, d);
    ctx.stroke();
  };
  switch (m.kind) {
    case "Redact":
      ctx.fillStyle = "#000";
      ctx.fillRect(
        Math.floor(x) - 1,
        Math.floor(y) - 1,
        Math.ceil(w) + 3,
        Math.ceil(h) + 3,
      );
      break;
    case "Image":
      ctx.drawImage(m.pic, x, y, w, h);
      break;
    case "Rectangle":
      ctx.strokeRect(x, y, w, h);
      break;
    case "Circle":
      ctx.beginPath();
      ctx.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
      ctx.stroke();
      break;
    case "Highlight":
      ctx.globalAlpha = 0.4;
      ctx.fillStyle = "#ffda16";
      ctx.fillRect(x, y, w, h);
      break;
    case "Strike":
      line(x, y + h / 2, x + w, y + h / 2);
      break;
    case "Underline":
      line(x, y + h, x + w, y + h);
      break;
    case "Arrow": {
      const a = Math.atan2((by - ay) * H, (bx - ax) * W);
      line(ax * W, ay * H, bx * W, by * H);
      for (const n of [-0.5, 0.5])
        line(
          bx * W,
          by * H,
          bx * W - size * Math.cos(a + n),
          by * H - size * Math.sin(a + n),
        );
      break;
    }
    case "Draw":
    case "Signature":
      ctx.beginPath();
      for (const [a, b] of m.points) ctx.lineTo(a * W, b * H);
      ctx.stroke();
      break;
    default: {
      if (m.kind === "Note") {
        ctx.fillStyle = "#fff09f";
        ctx.fillRect(x, y, w, h);
        ctx.fillStyle = "#272117";
      }
      if (m.kind === "Stamp") ctx.strokeRect(x, y, w, h);
      ctx.font = (m.kind === "Stamp" ? "bold " : "") + size + "px Arial";
      ctx.textBaseline = "middle";
      ctx.fillText(
        m.text,
        x + size * 0.2,
        y + h / 2,
        Math.max(1, w - size * 0.4),
      );
    }
  }
  ctx.restore();
  if (selected) {
    ctx.save();
    ctx.strokeStyle = "#367de7";
    ctx.setLineDash([6, 4]);
    ctx.lineWidth = 2;
    ctx.strokeRect(x - 3, y - 3, w + 6, h + 6);
    ctx.restore();
  }
}
