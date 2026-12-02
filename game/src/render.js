// render.js — drawing only: the dusk sky, the giant sun, the mountains,
// the road in perspective, the cars. The sun is the one memorable element;
// it sits low and huge, and sinks a little every lap, so the sky itself is
// the race clock. No text lives here except the road; the HUD is hud.js.
import { FIELD, PALETTE, ROAD } from './config.js';

const { width: W, height: H } = FIELD;
const HORIZON = 330;

/** Project a world point into screen space from the camera. */
function project(point, cameraX, cameraY, cameraZ) {
  const dx = point.world.x - cameraX;
  const dy = point.world.y - cameraY;
  const dz = point.world.z - cameraZ;
  if (dz <= 0.1) return null;
  const scale = ROAD.cameraDepth / dz;
  point.camera = { x: dx, y: dy, z: dz };
  point.screen = {
    x: Math.round(W / 2 + scale * dx * (W / 2)),
    y: Math.round(H / 2 - scale * dy * (H / 2)),
    w: Math.round(scale * ROAD.roadWidth * (W / 2)),
    scale,
  };
  return point.screen;
}

function polygon(ctx, x1, y1, x2, y2, x3, y3, x4, y4, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.lineTo(x3, y3);
  ctx.lineTo(x4, y4);
  ctx.closePath();
  ctx.fill();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const scale = Math.min(canvas.width / W, canvas.height / H);
  const ox = (canvas.width - W * scale) / 2;
  const oy = (canvas.height - H * scale) / 2;

  function drawSky(progress) {
    const g = ctx.createLinearGradient(0, 0, 0, HORIZON + 40);
    g.addColorStop(0, PALETTE.skyTop);
    g.addColorStop(0.55, PALETTE.skyMid);
    g.addColorStop(1, PALETTE.skyLow);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, HORIZON + 40);
    // The sun: huge, low, sinking as the race goes on (progress 0..1).
    const sunR = 118;
    const sunX = W / 2 + 60;
    const sunY = 128 + progress * 150;
    const glow = ctx.createRadialGradient(sunX, sunY, sunR * 0.4, sunX, sunY, sunR * 2.1);
    glow.addColorStop(0, PALETTE.sunGlow);
    glow.addColorStop(0.45, 'rgba(255, 122, 26, 0.35)');
    glow.addColorStop(1, 'rgba(255, 122, 26, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sunX - sunR * 2.2, sunY - sunR * 2.2, sunR * 4.4, sunR * 4.4);
    ctx.fillStyle = PALETTE.sunRim;
    ctx.beginPath();
    ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.sunCore;
    ctx.beginPath();
    ctx.arc(sunX, sunY, sunR * 0.72, 0, Math.PI * 2);
    ctx.fill();
    // Mountain ridges, two deterministic layers, silhouetted against the sun.
    ctx.fillStyle = PALETTE.mountainFar;
    ctx.beginPath();
    ctx.moveTo(0, HORIZON);
    for (let x = 0; x <= W; x += 32) {
      ctx.lineTo(x, HORIZON - 26 - 34 * Math.abs(Math.sin(x * 0.006 + 1.7)));
    }
    ctx.lineTo(W, HORIZON);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.mountainNear;
    ctx.beginPath();
    ctx.moveTo(0, HORIZON);
    for (let x = 0; x <= W; x += 32) {
      ctx.lineTo(x, HORIZON - 8 - 22 * Math.abs(Math.sin(x * 0.011 + 4.2)));
    }
    ctx.lineTo(W, HORIZON);
    ctx.closePath();
    ctx.fill();
  }

  function drawRoad(track, player) {
    // The camera rides the wrapped position: player.z grows past the track
    // length as laps pass, but segment world.z lives in [0, track length),
    // so the camera must use the position inside one lap.
    const camZ = ((player.z % track.length) + track.length) % track.length;
    const base = Math.floor(camZ / ROAD.segmentLength) % track.segments.length;
    const baseSegment = track.segments[base];
    const basePercent = (camZ % ROAD.segmentLength) / ROAD.segmentLength;
    const playerY = baseSegment.p1.world.y + (baseSegment.p2.world.y - baseSegment.p1.world.y) * basePercent;
    const playerX = player.x * ROAD.roadWidth;
    let maxY = H;
    let xOffset = 0;
    let dxAccum = -(baseSegment.curve * basePercent);
    const drawn = [];
    for (let n = 0; n < ROAD.drawDistance; n += 1) {
      const segment = track.segments[(base + n) % track.segments.length];
      const looped = segment.index < base;
      const zCam = camZ - (looped ? track.length : 0);
      project(segment.p1, playerX - xOffset, playerY + ROAD.cameraHeight, zCam);
      project(segment.p2, playerX - xOffset - dxAccum, playerY + ROAD.cameraHeight, zCam);
      xOffset += dxAccum;
      dxAccum += segment.curve;
      segment.clip = maxY;
      if (segment.p1.screen && segment.p2.screen && segment.p1.screen.y >= segment.p2.screen.y && segment.p2.screen.y < maxY) {
        drawn.push(segment);
        maxY = segment.p2.screen.y;
      }
    }
    // Paint far to near so near segments overlap far ones.
    for (let i = drawn.length - 1; i >= 0; i -= 1) {
      const s = drawn[i];
      const p1 = s.p1.screen;
      const p2 = s.p2.screen;
      const sand = s.color === 'light' ? PALETTE.sandLight : PALETTE.sandDark;
      const road = s.color === 'light' ? PALETTE.asphaltLight : PALETTE.asphaltDark;
      const edge = s.color === 'light' ? PALETTE.roadEdgeLight : PALETTE.roadEdgeDark;
      // Sand on both sides of the road.
      polygon(ctx, 0, p2.y, W, p2.y, W, p1.y, 0, p1.y, sand);
      // Road trapezoid with cream edges.
      polygon(ctx, p1.x - p1.w, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x - p2.w, p2.y, road);
      const edgeW1 = Math.max(1, p1.w * 0.045);
      const edgeW2 = Math.max(1, p2.w * 0.045);
      polygon(ctx, p1.x - p1.w, p1.y, p1.x - p1.w + edgeW1, p1.y, p2.x - p2.w + edgeW2, p2.y, p2.x - p2.w, p2.y, edge);
      polygon(ctx, p1.x + p1.w - edgeW1, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x + p2.w - edgeW2, p2.y, edge);
      // Lane dashes on the light bands.
      if (s.color === 'light') {
        const lw1 = Math.max(1, p1.w * 0.02);
        const lw2 = Math.max(1, p2.w * 0.02);
        const lx1 = p1.x - p1.w / 3;
        const lx2 = p2.x - p2.w / 3;
        polygon(ctx, lx1 - lw1, p1.y, lx1 + lw1, p1.y, lx2 + lw2, p2.y, lx2 - lw2, p2.y, PALETTE.laneLine);
        const rx1 = p1.x + p1.w / 3;
        const rx2 = p2.x + p2.w / 3;
        polygon(ctx, rx1 - lw1, p1.y, rx1 + lw1, p1.y, rx2 + lw2, p2.y, rx2 - lw2, p2.y, PALETTE.laneLine);
      }
      // Roadside posts every 9th segment: speed you can see.
      if (s.index % 9 === 0 && p1.w > 8) {
        ctx.fillStyle = PALETTE.hudCream;
        ctx.fillRect(p1.x - p1.w - 14, p1.y - 26, 5, 26);
        ctx.fillRect(p1.x + p1.w + 9, p1.y - 26, 5, 26);
      }
    }
    return { baseSegment, playerY };
  }

  /** A rear-view car, drawn at screen position with a width in pixels. */
  function drawCarSprite(x, y, w, color, roof, isPlayer, drifting) {
    const h = w * 0.62;
    ctx.save();
    ctx.translate(x, y);
    if (drifting) ctx.translate(Math.sin(performance.now() / 90) * w * 0.02, 0);
    // Shadow.
    ctx.fillStyle = 'rgba(20, 8, 30, 0.45)';
    ctx.beginPath();
    ctx.ellipse(0, 0, w * 0.52, h * 0.1, 0, 0, Math.PI * 2);
    ctx.fill();
    // Body.
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(-w * 0.5, 0);
    ctx.lineTo(-w * 0.46, -h * 0.55);
    ctx.lineTo(-w * 0.34, -h * 0.72);
    ctx.lineTo(w * 0.34, -h * 0.72);
    ctx.lineTo(w * 0.46, -h * 0.55);
    ctx.lineTo(w * 0.5, 0);
    ctx.closePath();
    ctx.fill();
    // Roof and rear window.
    ctx.fillStyle = roof;
    ctx.beginPath();
    ctx.moveTo(-w * 0.34, -h * 0.72);
    ctx.lineTo(-w * 0.26, -h * 1.05);
    ctx.lineTo(w * 0.26, -h * 1.05);
    ctx.lineTo(w * 0.34, -h * 0.72);
    ctx.closePath();
    ctx.fill();
    // Spoiler.
    ctx.fillStyle = roof;
    ctx.fillRect(-w * 0.52, -h * 0.98, w * 1.04, h * 0.09);
    // Taillights: the glow a chaser sees.
    ctx.fillStyle = '#ff2d1a';
    ctx.fillRect(-w * 0.42, -h * 0.42, w * 0.2, h * 0.1);
    ctx.fillRect(w * 0.22, -h * 0.42, w * 0.2, h * 0.1);
    // Wheels.
    ctx.fillStyle = '#160a20';
    ctx.fillRect(-w * 0.52, -h * 0.18, w * 0.1, h * 0.2);
    ctx.fillRect(w * 0.42, -h * 0.18, w * 0.1, h * 0.2);
    if (isPlayer) {
      ctx.fillStyle = PALETTE.hudCream;
      ctx.font = `700 ${Math.max(11, w * 0.09)}px ${'system-ui, sans-serif'}`;
      ctx.textAlign = 'center';
      ctx.fillText('YOU', 0, -h * 1.18);
    }
    ctx.restore();
  }

  function drawRivals(track, player, rivals) {
    const playerSegment = track.segments[Math.floor(player.z / ROAD.segmentLength) % track.segments.length];
    for (const rival of rivals) {
      const rel = rival.z - player.z;
      if (rel < 0 || rel > ROAD.drawDistance * ROAD.segmentLength) continue;
      const seg = track.segments[Math.floor(rival.z / ROAD.segmentLength) % track.segments.length];
      if (!seg.p1.screen || !seg.p2.screen) continue;
      const t = (rival.z % ROAD.segmentLength) / ROAD.segmentLength;
      const sx = seg.p1.screen.x + (seg.p2.screen.x - seg.p1.screen.x) * t;
      const sy = seg.p1.screen.y + (seg.p2.screen.y - seg.p1.screen.y) * t;
      const sw = seg.p1.screen.w + (seg.p2.screen.w - seg.p1.screen.w) * t;
      const carX = sx + (sw * rival.x) / 1;
      const carW = Math.max(6, sw * 0.62);
      drawCarSprite(carX, sy, carW, rival.color, rival.roof, false, false);
    }
  }

  function drawDust(player, timeMs) {
    if (!player.offRoad && !player.drifting) return;
    ctx.fillStyle = 'rgba(201, 138, 75, 0.5)';
    for (let i = 0; i < 14; i += 1) {
      const a = (timeMs / 900 + i * 0.37) % 1;
      const px = W / 2 + (player.x * 300 + Math.sin(i * 7.3) * 90) * (1 - a * 0.4);
      const py = H - 60 - a * 130;
      ctx.beginPath();
      ctx.arc(px, py, 4 + a * 14, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawPlayer(player, timeMs) {
    const w = 250;
    const x = W / 2 + player.x * 40;
    const y = H - 8;
    drawCarSprite(x, y, w, '#ff7a1a', '#7a2d12', true, player.drifting);
    // Speed lines at the road edges when fast.
    if (player.speed > 7000) {
      ctx.strokeStyle = 'rgba(255, 233, 196, 0.5)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 8; i += 1) {
        const yy = 420 + ((timeMs / 3 + i * 97) % 260);
        ctx.beginPath();
        ctx.moveTo(28 + (i % 2) * 30, yy);
        ctx.lineTo(28 + (i % 2) * 30, yy + 34);
        ctx.moveTo(W - 28 - (i % 2) * 30, yy);
        ctx.lineTo(W - 28 - (i % 2) * 30, yy + 34);
        ctx.stroke();
      }
    }
  }

  return {
    draw(state, timeMs) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = PALETTE.skyTop;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.setTransform(scale, 0, 0, scale, ox, oy);
      drawSky(state.progress);
      drawRoad(state.track, state.player);
      drawRivals(state.track, state.player, state.rivals);
      drawDust(state.player, timeMs);
      drawPlayer(state.player, timeMs);
    },
    drawCarSprite,
  };
}
