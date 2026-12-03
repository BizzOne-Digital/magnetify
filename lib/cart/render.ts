"use client";
import { drawSize } from "./geometry";
import { getPhotoUrl, loadImage } from "./imageStore";
import { getMagnetFont } from "./fonts";
import { FRAME_RATIO, PRINT_FLAP_PX, PRINT_PX, type MagnetShape, type TileState } from "./types";

const BLEED = 18; // ~0.06" of photo wraps onto the magnet edge
const WEBSITE = "magnetify.ca";

/**
 * Renders the print-ready cut sheet for one magnet at 300 DPI:
 * an octagon (2.75" x 2.75" for 2x2, 3.75" x 2.75" for 2x3) with the finished face in the middle (not outlined on the print),
 * "magnetify.ca" on the top flap and the order number on the bottom flap (both fold behind the magnet).
 */
export async function renderTile(tile: TileState, size: MagnetShape, orderNumber: string): Promise<Blob> {
  if (!tile.imageKey) throw new Error("Tile has no photo");
  const url = await getPhotoUrl(tile.imageKey);
  if (!url) throw new Error("A photo is missing from this device. Please re-upload it.");
  const img = await loadImage(url);
  const { w: PW, h: PH } = PRINT_PX[size]; // finished face
  const M = PRINT_FLAP_PX; // flap width on each side
  const SW = PW + 2 * M;
  const SH = PH + 2 * M;
  const canvas = document.createElement("canvas");
  canvas.width = SW;
  canvas.height = SH;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, SW, SH);

  // Octagon cut line: corners cut at 45 degrees through the face corners.
  const C = 2 * M;
  const octagon = () => {
    ctx.beginPath();
    ctx.moveTo(C, 0);
    ctx.lineTo(SW - C, 0);
    ctx.lineTo(SW, C);
    ctx.lineTo(SW, SH - C);
    ctx.lineTo(SW - C, SH);
    ctx.lineTo(C, SH);
    ctx.lineTo(0, SH - C);
    ctx.lineTo(0, C);
    ctx.closePath();
  };

  // Photo: face plus a small bleed so the magnet edge is covered.
  const ratio = FRAME_RATIO[size];
  const { w, h } = drawSize(tile, ratio);
  const cx = M + (0.5 + tile.x) * PW;
  const cy = M + (0.5 + tile.y) * PH;
  // The editor only guarantees the photo covers the face. Grow it (about its own centre, as little
  // as needed) so it also fills the bleed on every side; otherwise a white strip is left there and
  // the flap labels on that side end up further from the photo than the others.
  const grow = Math.max(
    1,
    (2 * (cx - (M - BLEED))) / (w * PW),
    (2 * (M + PW + BLEED - cx)) / (w * PW),
    (2 * (cy - (M - BLEED))) / (h * PH),
    (2 * (M + PH + BLEED - cy)) / (h * PH),
  );
  const dw = w * PW * grow;
  const dh = h * PH * grow;
  ctx.save();
  ctx.beginPath();
  ctx.rect(M - BLEED, M - BLEED, PW + 2 * BLEED, PH + 2 * BLEED);
  ctx.clip();
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, cx - dw / 2, cy - dh / 2, dw, dh);
  ctx.restore();

  if (tile.text.trim()) {
    const fontPx = Math.round(tile.textSize * PW);
    const f = getMagnetFont(tile.textFont);
    const family = getComputedStyle(document.documentElement).getPropertyValue(f.cssVar).trim() || "Arial";
    const font = `${f.weight} ${fontPx}px ${family}, Arial, sans-serif`;
    try {
      await document.fonts.load(font, tile.text);
    } catch {
      /* falls back to Arial */
    }
    ctx.save();
    ctx.font = font;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.shadowColor = "rgba(0,0,0,0.55)";
    ctx.shadowBlur = fontPx * 0.25;
    ctx.fillStyle = tile.textColor;
    const rot = ((tile.textRotation ?? 0) * Math.PI) / 180;
    ctx.translate(M + tile.textX * PW, M + tile.textY * PH);
    ctx.rotate(rot);
    ctx.fillText(tile.text.trim(), 0, 0, (tile.textRotation ?? 0) % 180 ? PH * 0.94 : PW * 0.94);
    ctx.restore();
  }

  // No dotted face line on the print: it showed through on light photos. The face outline is
  // only drawn on screen (customizer guide) for alignment.

  // Flap labels: "magnetify.ca" on the top and bottom flaps, the order number on the left and right
  // flaps. Each label is centred along its edge, set tight against the photo (just past the bleed)
  // so it shows on the narrow folded edge. Top/bottom labels are upside down on the sheet and the
  // side labels turned a quarter, so all four read the right way (top towards the photo) on the
  // back of the finished magnet.
  const LABEL_PX = 24;
  const LABEL_OFFSET = BLEED + LABEL_PX / 2 + 6; // px from the face edge to the label's centre line
  const labelFamily = getComputedStyle(document.documentElement).getPropertyValue("--font-montserrat").trim() || "Arial";
  const label = (text: string, x: number, y: number, angle: number, maxW: number) => {
    ctx.save();
    ctx.fillStyle = "#222";
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    ctx.font = `600 ${LABEL_PX}px ${labelFamily}, Arial, sans-serif`;
    ctx.translate(x, y);
    ctx.rotate(angle);
    // Centre the actual ink (not the em box) on the label line, so every label sits the same
    // distance from the photo whichever way it is turned.
    const m = ctx.measureText(text);
    ctx.fillText(text, 0, (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2, maxW);
    ctx.restore();
  };
  const order = `Order # ${orderNumber}`;
  label(WEBSITE, SW / 2, M - LABEL_OFFSET, Math.PI, PW - 40); // top
  label(WEBSITE, SW / 2, SH - M + LABEL_OFFSET, Math.PI, PW - 40); // bottom
  label(order, M - LABEL_OFFSET, SH / 2, -Math.PI / 2, PH - 40); // left
  label(order, SW - M + LABEL_OFFSET, SH / 2, Math.PI / 2, PH - 40); // right

  // Cut line on top.
  ctx.save();
  ctx.lineWidth = 2;
  ctx.strokeStyle = "#555";
  octagon();
  ctx.stroke();
  ctx.restore();

  // Everything outside the octagon stays white (trimmed off).
  ctx.save();
  ctx.globalCompositeOperation = "destination-over";
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, SW, SH);
  ctx.restore();

  return new Promise((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error("Render failed"))), "image/jpeg", 0.92));
}
