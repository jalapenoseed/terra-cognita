import type { Pair } from "../../apps/web/types";

const circle = (
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
) => {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
};

export function waypoint(
  ctx: CanvasRenderingContext2D,
  [x, y]: Pair,
  stamped: boolean,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = stamped ? "#f8dd96" : "#b6d9d7";
  ctx.fillStyle = "#103d4c";
  ctx.lineWidth = 1.15;
  if (stamped) {
    circle(ctx, 0, 0, 6.6);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-3, 0);
    ctx.lineTo(-1, 2.1);
    ctx.lineTo(3.4, -2.6);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(0, -4.8);
    ctx.lineTo(4.8, 0);
    ctx.lineTo(0, 4.8);
    ctx.lineTo(-4.8, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

export function destination(
  ctx: CanvasRenderingContext2D,
  [x, y]: Pair,
  name: string,
  width: number,
) {
  ctx.save();
  const glow = ctx.createRadialGradient(x, y, 2, x, y, 29);
  glow.addColorStop(0, "#ffd379ba");
  glow.addColorStop(0.48, "#ffbe512b");
  glow.addColorStop(1, "#ffc14a00");
  ctx.fillStyle = glow;
  ctx.fillRect(x - 29, y - 29, 58, 58);
  ctx.strokeStyle = "#f4d997c2";
  ctx.lineWidth = 1;
  circle(ctx, x, y, 17);
  ctx.stroke();
  ctx.fillStyle = "#183344";
  ctx.strokeStyle = "#ffdd8f";
  ctx.lineWidth = 1.6;
  circle(ctx, x, y, 9);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#ffde8a";
  ctx.beginPath();
  ctx.moveTo(x, y - 6);
  ctx.lineTo(x + 1.8, y - 1.6);
  ctx.lineTo(x + 5.2, y);
  ctx.lineTo(x + 1.8, y + 1.6);
  ctx.lineTo(x, y + 6);
  ctx.lineTo(x - 1.8, y + 1.6);
  ctx.lineTo(x - 5.2, y);
  ctx.lineTo(x - 1.8, y - 1.6);
  ctx.closePath();
  ctx.fill();

  ctx.font = "600 15px Georgia,serif";
  const textWidth = Math.min(width - 63, ctx.measureText(name).width);
  const boxWidth = textWidth + 22;
  const flip = x + boxWidth + 30 > width - 6 && x - boxWidth > 8;
  const left = Math.max(
    5,
    Math.min(width - boxWidth - 5, flip ? x - 23 - boxWidth : x + 23),
  );
  const edge = flip ? left + boxWidth : left;
  ctx.strokeStyle = "#e6bd6e";
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(x + (flip ? -10 : 10), y);
  ctx.lineTo(edge, y);
  ctx.stroke();
  ctx.fillStyle = "#102b3bf5";
  ctx.strokeStyle = "#d4b57d";
  ctx.lineWidth = 0.9;
  const top = y - 14,
    bottom = y + 14,
    right = left + boxWidth,
    notch = 4;
  ctx.beginPath();
  ctx.moveTo(left + notch, top);
  ctx.lineTo(right - notch, top);
  ctx.lineTo(right, top + notch);
  ctx.lineTo(right, bottom - notch);
  ctx.lineTo(right - notch, bottom);
  ctx.lineTo(left + notch, bottom);
  ctx.lineTo(left, bottom - notch);
  ctx.lineTo(left, top + notch);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#fff2d3";
  ctx.textBaseline = "middle";
  ctx.fillText(name, left + 11, y + 0.5, textWidth);
  ctx.restore();
}
