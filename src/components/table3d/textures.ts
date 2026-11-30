import * as THREE from "three";
import type { CardRank, CardSuit } from "../../types/game";

const faceCache = new Map<string, THREE.CanvasTexture>();
let backCache: THREE.CanvasTexture | null = null;
let tableWoodCache: THREE.CanvasTexture | null = null;
let brickWallCache: THREE.CanvasTexture | null = null;
let floorWoodCache: THREE.CanvasTexture | null = null;

function finalizeTexture(
  canvas: HTMLCanvasElement,
  anisotropy = 8,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  if (repeatX > 1 || repeatY > 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

function getSuitGlyph(suit: CardSuit): string {
  switch (suit) {
    case "spades":
      return "♠";
    case "hearts":
      return "♥";
    case "diamonds":
      return "♦";
    case "clubs":
      return "♣";
    case "wild":
      return "★";
  }
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

/**
 * Generates crisp, stylized custom illustrated card faces (K, Q, A, JOKER)
 * on weathered white ivory cardstock with bold corner letters and court art.
 */
export function getCardFaceTexture(rank: CardRank, suit: CardSuit, anisotropy = 8): THREE.CanvasTexture {
  const key = `${rank}_${suit}`;
  const cached = faceCache.get(key);
  if (cached) return cached;

  const w = 512;
  const h = 716;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;

  const isJoker = rank === "JOKER";
  const isRed = suit === "hearts" || suit === "diamonds";
  const ink = isJoker ? "#F4CE74" : isRed ? "#B91C1C" : "#181412";
  const accentGold = "#C89B45";
  const glyph = getSuitGlyph(suit);

  // Card paper background
  if (isJoker) {
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, "#1E1612");
    grad.addColorStop(0.5, "#110D0C");
    grad.addColorStop(1, "#261812");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  } else {
    const grad = ctx.createRadialGradient(w * 0.5, h * 0.45, 60, w * 0.5, h * 0.5, 450);
    grad.addColorStop(0, "#FDFBF5");
    grad.addColorStop(0.85, "#F2EADB");
    grad.addColorStop(1, "#E4D7C0");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  }

  // Subtle paper grain specks
  ctx.fillStyle = isJoker ? "rgba(244,206,116,0.035)" : "rgba(40,28,18,0.035)";
  for (let i = 0; i < 420; i++) {
    const px = (i * 97) % w;
    const py = (i * 173) % h;
    ctx.fillRect(px, py, 2, 2);
  }

  // Outer engraved card frame
  drawRoundedRect(ctx, 20, 20, w - 40, h - 40, 22);
  ctx.lineWidth = 4;
  ctx.strokeStyle = isJoker ? "#D4A34A" : "rgba(28,22,18,0.22)";
  ctx.stroke();

  // Inner illustration panel
  drawRoundedRect(ctx, 84, 108, w - 168, h - 216, 16);
  ctx.fillStyle = isJoker ? "rgba(212,163,74,0.07)" : "rgba(26,20,16,0.035)";
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = isJoker ? "rgba(244,206,116,0.55)" : "rgba(180,140,70,0.55)";
  ctx.stroke();

  // Stylized Central Illustration by Rank
  ctx.save();
  ctx.translate(w / 2, h / 2);

  if (rank === "K") {
    // Stylized Sovereign King Portrait
    // Mantle & Shoulders
    ctx.fillStyle = isRed ? "#8F1D1D" : "#221D1A";
    ctx.beginPath();
    ctx.moveTo(-125, 195);
    ctx.quadraticCurveTo(-115, 70, -55, 58);
    ctx.lineTo(55, 58);
    ctx.quadraticCurveTo(115, 70, 125, 195);
    ctx.closePath();
    ctx.fill();

    // Gold Collar & Robe Sash
    ctx.strokeStyle = accentGold;
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(-62, 65);
    ctx.lineTo(0, 130);
    ctx.lineTo(62, 65);
    ctx.stroke();

    // Sculpted Head & Beard
    ctx.fillStyle = "#E8D5BD";
    ctx.beginPath();
    ctx.ellipse(0, -18, 56, 68, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = "#1E1815";
    ctx.stroke();

    // Regal Beard & Mustache
    ctx.fillStyle = "#2A221E";
    ctx.beginPath();
    ctx.moveTo(-54, -8);
    ctx.quadraticCurveTo(-56, 62, 0, 80);
    ctx.quadraticCurveTo(56, 62, 54, -8);
    ctx.quadraticCurveTo(22, 12, 0, 8);
    ctx.quadraticCurveTo(-22, 12, -54, -8);
    ctx.fill();

    // Stern Eyes
    ctx.fillStyle = "#181412";
    ctx.fillRect(-28, -32, 16, 7);
    ctx.fillRect(12, -32, 16, 7);

    // Ornate Gold Crown
    ctx.fillStyle = "#D4A34A";
    ctx.strokeStyle = "#231B15";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-68, -68);
    ctx.lineTo(-78, -148);
    ctx.lineTo(-32, -108);
    ctx.lineTo(0, -166);
    ctx.lineTo(32, -108);
    ctx.lineTo(78, -148);
    ctx.lineTo(68, -68);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Crown Jewels
    ctx.fillStyle = "#B91C1C";
    ctx.beginPath();
    ctx.arc(0, -96, 10, 0, Math.PI * 2);
    ctx.arc(-44, -88, 7, 0, Math.PI * 2);
    ctx.arc(44, -88, 7, 0, Math.PI * 2);
    ctx.fill();

    // Suit crest on chest
    ctx.fillStyle = "#F5EFE6";
    ctx.font = "bold 54px Georgia, serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(glyph, 0, 152);
  } else if (rank === "Q") {
    // Stylized Queen Portrait
    // Flowing Veil
    ctx.fillStyle = isRed ? "#7F1D1D" : "#251E22";
    ctx.beginPath();
    ctx.moveTo(-120, 195);
    ctx.quadraticCurveTo(-110, -40, 0, -110);
    ctx.quadraticCurveTo(110, -40, 120, 195);
    ctx.closePath();
    ctx.fill();

    // Royal Gown Neckline
    ctx.fillStyle = isRed ? "#B91C1C" : "#1A1718";
    ctx.beginPath();
    ctx.moveTo(-105, 195);
    ctx.quadraticCurveTo(-78, 75, 0, 88);
    ctx.quadraticCurveTo(78, 75, 105, 195);
    ctx.closePath();
    ctx.fill();

    // Face
    ctx.fillStyle = "#F0DFC8";
    ctx.beginPath();
    ctx.ellipse(0, -10, 48, 60, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = "#1E1815";
    ctx.stroke();

    // Eyes & Crimson Lips
    ctx.fillStyle = "#1A1512";
    ctx.beginPath();
    ctx.ellipse(-19, -20, 7, 4, 0, 0, Math.PI * 2);
    ctx.ellipse(19, -20, 7, 4, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#B91C1C";
    ctx.beginPath();
    ctx.ellipse(0, 18, 12, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Gold Tiara Diadem
    ctx.fillStyle = "#E1B254";
    ctx.strokeStyle = "#231B15";
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(-58, -62);
    ctx.lineTo(-42, -124);
    ctx.lineTo(-16, -88);
    ctx.lineTo(0, -152);
    ctx.lineTo(16, -88);
    ctx.lineTo(42, -124);
    ctx.lineTo(58, -62);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Pearl Necklace & Rose Crest
    ctx.strokeStyle = "#F4CE74";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(0, 56, 42, 0.25 * Math.PI, 0.75 * Math.PI);
    ctx.stroke();

    ctx.fillStyle = "#F7F2E7";
    ctx.font = "bold 54px Georgia, serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(glyph, 0, 146);
  } else if (rank === "A") {
    // Ornate Tavern Filigree Ace Medallion
    ctx.strokeStyle = accentGold;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(0, 0, 126, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = isRed ? "rgba(185,28,28,0.35)" : "rgba(24,20,18,0.35)";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, 108, 0, Math.PI * 2);
    ctx.stroke();

    // Decorative compass rays
    for (let i = 0; i < 8; i++) {
      const ang = (i * Math.PI) / 4;
      ctx.beginPath();
      ctx.moveTo(Math.cos(ang) * 112, Math.sin(ang) * 112);
      ctx.lineTo(Math.cos(ang) * 138, Math.sin(ang) * 138);
      ctx.strokeStyle = accentGold;
      ctx.lineWidth = 4;
      ctx.stroke();
    }

    ctx.fillStyle = ink;
    ctx.font = "bold 170px Georgia, serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(glyph, 0, 8);
  } else {
    // Wild JOKER Tarot Emblem
    // Radiating gold starburst
    ctx.strokeStyle = "rgba(244,206,116,0.35)";
    ctx.lineWidth = 3;
    for (let i = 0; i < 16; i++) {
      const ang = (i * Math.PI) / 8;
      ctx.beginPath();
      ctx.moveTo(0, -10);
      ctx.lineTo(Math.cos(ang) * 145, -10 + Math.sin(ang) * 145);
      ctx.stroke();
    }

    // Three-pronged Jester Hat
    ctx.fillStyle = "#B91C1C";
    ctx.strokeStyle = "#F4CE74";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-75, -35);
    ctx.quadraticCurveTo(-118, -145, -45, -155);
    ctx.quadraticCurveTo(-25, -100, 0, -165);
    ctx.quadraticCurveTo(25, -100, 45, -155);
    ctx.quadraticCurveTo(118, -145, 75, -35);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Jester Bells
    ctx.fillStyle = "#F4CE74";
    [
      [-70, -142],
      [0, -168],
      [70, -142]
    ].forEach(([bx, by]) => {
      ctx.beginPath();
      ctx.arc(bx, by, 13, 0, Math.PI * 2);
      ctx.fill();
    });

    // Dramatic Grinning Mask
    ctx.fillStyle = "#F7F2E7";
    ctx.beginPath();
    ctx.ellipse(0, 12, 66, 74, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#D4A34A";
    ctx.lineWidth = 5;
    ctx.stroke();

    // Diamond Eyes
    ctx.fillStyle = "#181412";
    [-25, 25].forEach((ex) => {
      ctx.beginPath();
      ctx.moveTo(ex, -14);
      ctx.lineTo(ex + 13, 0);
      ctx.lineTo(ex, 14);
      ctx.lineTo(ex - 13, 0);
      ctx.closePath();
      ctx.fill();
    });

    // Wide Mischievous Grin
    ctx.strokeStyle = "#B91C1C";
    ctx.lineWidth = 8;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(0, 16, 40, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();

    // WILD Banner
    ctx.fillStyle = "#F4CE74";
    ctx.font = "900 48px Georgia, serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("WILD JOKER", 0, 148);
  }
  ctx.restore();

  // Corner Rank & Suit Labels (Top-Left + Rotated Bottom-Right)
  const label = isJoker ? "★" : rank;
  const drawCorner = () => {
    ctx.fillStyle = ink;
    ctx.font = "900 72px Georgia, serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillText(label, 52, 30);

    ctx.font = "bold 46px Georgia, serif";
    ctx.fillText(isJoker ? "W" : glyph, 52, 102);
  };

  drawCorner();
  ctx.save();
  ctx.translate(w, h);
  ctx.rotate(Math.PI);
  drawCorner();
  ctx.restore();

  const tex = finalizeTexture(canvas, anisotropy);
  faceCache.set(key, tex);
  return tex;
}

/**
 * Ornate gold-and-black playing card back pattern for opponents & face-down pile.
 */
export function getCardBackTexture(anisotropy = 8): THREE.CanvasTexture {
  if (backCache) return backCache;

  const w = 512;
  const h = 716;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;

  // Matte obsidian card back with cream outer edge
  ctx.fillStyle = "#EFE6D4";
  ctx.fillRect(0, 0, w, h);

  drawRoundedRect(ctx, 18, 18, w - 36, h - 36, 18);
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, "#1A1411");
  bg.addColorStop(0.5, "#0E0B0A");
  bg.addColorStop(1, "#221612");
  ctx.fillStyle = bg;
  ctx.fill();

  // Diagonal subtle gold diamond lattice
  ctx.save();
  ctx.beginPath();
  drawRoundedRect(ctx, 36, 36, w - 72, h - 72, 12);
  ctx.clip();

  ctx.strokeStyle = "rgba(212,163,74,0.22)";
  ctx.lineWidth = 2;
  const step = 36;
  for (let x = -h; x < w + h; x += step) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + h, h);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(x, h);
    ctx.lineTo(x + h, 0);
    ctx.stroke();
  }
  ctx.restore();

  // Double gold filigree borders
  drawRoundedRect(ctx, 32, 32, w - 64, h - 64, 14);
  ctx.lineWidth = 5;
  ctx.strokeStyle = "#D4A34A";
  ctx.stroke();

  drawRoundedRect(ctx, 48, 48, w - 96, h - 96, 10);
  ctx.lineWidth = 2;
  ctx.strokeStyle = "rgba(244,206,116,0.65)";
  ctx.stroke();

  // Central ornate medallion
  ctx.save();
  ctx.translate(w / 2, h / 2);

  // Outer diamond
  ctx.fillStyle = "#16100E";
  ctx.strokeStyle = "#D4A34A";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(0, -155);
  ctx.lineTo(118, 0);
  ctx.lineTo(0, 155);
  ctx.lineTo(-118, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Inner circle + 8-point gold compass star
  ctx.beginPath();
  ctx.arc(0, 0, 74, 0, Math.PI * 2);
  ctx.strokeStyle = "#F4CE74";
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = "#D4A34A";
  for (let i = 0; i < 8; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 4);
    ctx.beginPath();
    ctx.moveTo(0, -64);
    ctx.lineTo(11, -14);
    ctx.lineTo(0, 0);
    ctx.lineTo(-11, -14);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  ctx.fillStyle = "#140F0D";
  ctx.beginPath();
  ctx.arc(0, 0, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#F4CE74";
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();

  backCache = finalizeTexture(canvas, anisotropy);
  return backCache;
}

/**
 * Scarred dark oak round tavern table texture with planks, scratches, mug rings,
 * and a worn painted white inner play circle.
 */
export function getWoodTableTexture(anisotropy = 8): THREE.CanvasTexture {
  if (tableWoodCache) return tableWoodCache;

  const size = 1024;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;

  // Base warm aged oak wood
  const baseGrad = ctx.createRadialGradient(size / 2, size / 2, 40, size / 2, size / 2, size * 0.55);
  baseGrad.addColorStop(0, "#4F3322");
  baseGrad.addColorStop(0.55, "#3A2316");
  baseGrad.addColorStop(1, "#21120B");
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, size, size);

  // Horizontal wood planks & grain streaks
  const plankCount = 9;
  const plankH = size / plankCount;
  for (let p = 0; p < plankCount; p++) {
    const y0 = p * plankH;
    // Slight per-plank tone shift
    ctx.fillStyle = p % 2 === 0 ? "rgba(255,215,175,0.035)" : "rgba(0,0,0,0.08)";
    ctx.fillRect(0, y0, size, plankH);

    // Grain fibers
    for (let g = 0; g < 38; g++) {
      const gy = y0 + ((g * 29 + p * 17) % plankH);
      ctx.strokeStyle = g % 3 === 0 ? "rgba(18,9,5,0.28)" : "rgba(140,92,55,0.12)";
      ctx.lineWidth = 1 + (g % 3);
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.bezierCurveTo(
        size * 0.33,
        gy + Math.sin(g + p) * 6,
        size * 0.66,
        gy - Math.cos(g) * 6,
        size,
        gy
      );
      ctx.stroke();
    }

    // Plank seam groove
    ctx.fillStyle = "rgba(8,4,2,0.58)";
    ctx.fillRect(0, y0, size, 3);
  }

  // Knife scars & pub wear scratches
  ctx.strokeStyle = "rgba(218,176,130,0.16)";
  ctx.lineWidth = 1.5;
  for (let s = 0; s < 55; s++) {
    const sx = ((s * 193) % (size - 160)) + 80;
    const sy = ((s * 271) % (size - 160)) + 80;
    const ang = ((s * 47) % 360) * (Math.PI / 180);
    const len = 18 + (s % 45);
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + Math.cos(ang) * len, sy + Math.sin(ang) * len);
    ctx.stroke();
  }

  // Subtle dried mug rings near outer edge
  const rings = [
    [220, 260, 42],
    [790, 310, 38],
    [270, 770, 40],
    [760, 740, 44]
  ];
  rings.forEach(([rx, ry, rr]) => {
    ctx.strokeStyle = "rgba(15,8,4,0.3)";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(rx, ry, rr, 0, Math.PI * 2);
    ctx.stroke();
  });

  // Painted Worn White Inner Ring (iconic center card drop zone)
  ctx.save();
  ctx.translate(size / 2, size / 2);
  ctx.strokeStyle = "rgba(242, 236, 224, 0.78)";
  ctx.lineWidth = 14;
  ctx.setLineDash([48, 8, 92, 6, 65, 10]);
  ctx.beginPath();
  ctx.arc(0, 0, size * 0.21, 0, Math.PI * 2);
  ctx.stroke();

  ctx.setLineDash([]);
  ctx.strokeStyle = "rgba(242, 236, 224, 0.25)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, size * 0.19, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  tableWoodCache = finalizeTexture(canvas, anisotropy);
  return tableWoodCache;
}

/**
 * Dark underground pub brick wall texture.
 */
export function getBrickWallTexture(anisotropy = 4): THREE.CanvasTexture {
  if (brickWallCache) return brickWallCache;

  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = "#17110F";
  ctx.fillRect(0, 0, size, size);

  const rows = 12;
  const cols = 6;
  const bh = size / rows;
  const bw = size / cols;

  for (let r = 0; r < rows; r++) {
    const offset = r % 2 === 0 ? 0 : bw / 2;
    for (let c = -1; c <= cols; c++) {
      const shade = 26 + ((r * 13 + c * 29) % 18);
      const red = shade + 18;
      const green = shade - 2;
      const blue = shade - 6;
      ctx.fillStyle = `rgb(${red},${green},${blue})`;
      ctx.fillRect(c * bw + offset + 3, r * bh + 3, bw - 6, bh - 6);

      // Subtle brick grime highlight
      ctx.fillStyle = "rgba(0,0,0,0.22)";
      ctx.fillRect(c * bw + offset + 3, r * bh + bh - 8, bw - 6, 5);
    }
  }

  brickWallCache = finalizeTexture(canvas, anisotropy, 3, 2);
  return brickWallCache;
}

/**
 * Worn dark tavern floor plank texture.
 */
export function getFloorWoodTexture(anisotropy = 4): THREE.CanvasTexture {
  if (floorWoodCache) return floorWoodCache;

  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = "#18110C";
  ctx.fillRect(0, 0, size, size);

  const planks = 8;
  const pw = size / planks;
  for (let i = 0; i < planks; i++) {
    const tone = 20 + ((i * 19) % 14);
    ctx.fillStyle = `rgb(${tone + 10}, ${tone + 2}, ${tone - 3})`;
    ctx.fillRect(i * pw + 2, 0, pw - 4, size);
  }

  floorWoodCache = finalizeTexture(canvas, anisotropy, 4, 4);
  return floorWoodCache;
}

let saloonWallCache: THREE.CanvasTexture | null = null;
let sheetMusicCache: THREE.CanvasTexture | null = null;

/**
 * Warm frontier saloon vertical timber wall paneling with horizontal wainscoting rail.
 */
export function getSaloonWallTexture(anisotropy = 4): THREE.CanvasTexture {
  if (saloonWallCache) return saloonWallCache;

  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;

  // Warm cedar-walnut base
  ctx.fillStyle = "#3A2214";
  ctx.fillRect(0, 0, size, size);

  // Vertical tongue-and-groove wood planks
  const plankCount = 10;
  const pw = size / plankCount;
  for (let i = 0; i < plankCount; i++) {
    const x0 = i * pw;
    const tone = (i * 17) % 16;
    ctx.fillStyle = `rgb(${64 + tone}, ${38 + Math.floor(tone * 0.65)}, ${21 + Math.floor(tone * 0.4)})`;
    ctx.fillRect(x0 + 2, 0, pw - 3, size);

    // Vertical wood grain streaks
    for (let g = 0; g < 14; g++) {
      const gx = x0 + 4 + ((g * 11 + i * 7) % (pw - 8));
      ctx.strokeStyle = g % 2 === 0 ? "rgba(28,14,7,0.22)" : "rgba(170,115,62,0.1)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx + Math.sin(g + i) * 3, size);
      ctx.stroke();
    }

    // Plank bevel groove
    ctx.fillStyle = "rgba(15,8,4,0.65)";
    ctx.fillRect(x0, 0, 2.5, size);
  }

  // Horizontal wainscoting chair-rail & darker lower paneling
  ctx.fillStyle = "rgba(18,10,5,0.28)";
  ctx.fillRect(0, size * 0.62, size, size * 0.38);

  ctx.fillStyle = "#4F2E1A";
  ctx.fillRect(0, size * 0.6, size, 16);
  ctx.fillStyle = "rgba(12,6,3,0.75)";
  ctx.fillRect(0, size * 0.6 + 16, size, 5);
  ctx.fillStyle = "rgba(218,162,98,0.16)";
  ctx.fillRect(0, size * 0.6, size, 3);

  saloonWallCache = finalizeTexture(canvas, anisotropy, 4, 1);
  return saloonWallCache;
}

/**
 * Crisp vintage parchment sheet music pages for the upright saloon piano.
 */
export function getSheetMusicTexture(anisotropy = 4): THREE.CanvasTexture {
  if (sheetMusicCache) return sheetMusicCache;

  const w = 256;
  const h = 192;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = "#F0E5CC";
  ctx.fillRect(0, 0, w, h);

  // Center fold shadow
  ctx.fillStyle = "rgba(45,30,15,0.22)";
  ctx.fillRect(w / 2 - 2, 0, 4, h);

  // Musical staves & notes on both pages
  const drawPage = (offsetX: number) => {
    ctx.strokeStyle = "rgba(35,26,18,0.65)";
    ctx.lineWidth = 1;
    for (let staff = 0; staff < 4; staff++) {
      const yBase = 26 + staff * 40;
      for (let line = 0; line < 5; line++) {
        ctx.beginPath();
        ctx.moveTo(offsetX + 12, yBase + line * 4);
        ctx.lineTo(offsetX + 114, yBase + line * 4);
        ctx.stroke();
      }
      // Notes
      ctx.fillStyle = "#1E1610";
      for (let n = 0; n < 7; n++) {
        const nx = offsetX + 20 + n * 14;
        const ny = yBase + ((n * 7 + staff * 5) % 16);
        ctx.beginPath();
        ctx.ellipse(nx, ny, 3.2, 2.2, -0.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(nx + 2.5, ny - 11, 1.1, 11);
      }
    }
  };

  drawPage(0);
  drawPage(w / 2);

  sheetMusicCache = finalizeTexture(canvas, anisotropy);
  return sheetMusicCache;
}

