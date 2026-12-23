"use client";

import { useState } from "react";
import { Printer } from "lucide-react";
import { toast } from "sonner";

// US Letter (8.5" x 11") at 300 DPI.
const PAGE_W = 2550;
const PAGE_H = 3300;
// Grid per size. Cells are sized from the artwork itself (300 DPI, face + 3/8" flap each side).
// 2x3 cut sheets are 3.95" x 2.95"; vertical ones are turned sideways so 6 still fit on a page.
const LAYOUT = {
  "2x2": { cols: 2, rows: 3, rotate: false }, // 2.75" x 2.75", 2 across x 3 down
  "2x3": { cols: 2, rows: 3, rotate: false }, // horizontal, 2 across x 3 down
  "2x3v": { cols: 2, rows: 3, rotate: true }, // vertical, turned sideways, 2 across x 3 down
} as const;

function load(src: string) {
  return new Promise<HTMLImageElement>((res, rej) => {
    const img = new Image();
    img.onload = () => res(img);
    img.onerror = () => rej(new Error("Could not load an artwork image"));
    img.src = src;
  });
}

/** Lays an order line's magnet artworks onto Letter pages, ready to print at 100% (actual size). */
export function PrintSheets({ urls, size, orderNumber }: { urls: string[]; size: string; orderNumber: string }) {
  const [busy, setBusy] = useState<number | null>(null);
  const L = LAYOUT[size as keyof typeof LAYOUT] ?? LAYOUT["2x2"];
  const perPage = L.cols * L.rows;
  const pages = Math.ceil(urls.length / perPage);

  // One page per click: browsers often block several automatic downloads from one click.
  async function run(page: number) {
    setBusy(page);
    try {
      const imgs = await Promise.all(urls.map(load));
      // Cell = largest artwork (after turning vertical ones sideways); never scaled, so it prints at actual size.
      const cw = Math.max(...imgs.map((im) => (L.rotate ? im.naturalHeight : im.naturalWidth)));
      const ch = Math.max(...imgs.map((im) => (L.rotate ? im.naturalWidth : im.naturalHeight)));
      if (L.cols * cw > PAGE_W || L.rows * ch > PAGE_H) throw new Error("Artwork is too large for a Letter page");
      const gapX = (PAGE_W - L.cols * cw) / (L.cols + 1);
      const gapY = (PAGE_H - L.rows * ch) / (L.rows + 1);
      for (let p = page; p <= page; p++) {
        const canvas = document.createElement("canvas");
        canvas.width = PAGE_W;
        canvas.height = PAGE_H;
        const ctx = canvas.getContext("2d")!;
        ctx.fillStyle = "#fff";
        ctx.fillRect(0, 0, PAGE_W, PAGE_H);
        imgs.slice(p * perPage, (p + 1) * perPage).forEach((img, i) => {
          const col = i % L.cols;
          const row = Math.floor(i / L.cols);
          // Artwork is already at 300 DPI; draw at native size, centred in its cell.
          const cx = gapX + col * (cw + gapX) + cw / 2;
          const cy = gapY + row * (ch + gapY) + ch / 2;
          ctx.save();
          ctx.translate(cx, cy);
          if (L.rotate) ctx.rotate(-Math.PI / 2);
          ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
          ctx.restore();
        });
        const blob = await new Promise<Blob>((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error("Render failed"))), "image/jpeg", 0.95));
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = `${orderNumber}-${size === "2x3v" ? "2x3-vertical" : size}-letter-page-${p + 1}.jpg`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      }
      toast.success(`Page ${page + 1} of ${pages} downloaded. Print at 100% / actual size.`);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="flex flex-wrap gap-2">
      {Array.from({ length: pages }, (_, p) => {
        const count = Math.min(perPage, urls.length - p * perPage);
        return (
          <button
            key={p}
            type="button"
            onClick={() => run(p)}
            disabled={busy !== null || !urls.length}
            className="btn-gold inline-flex items-center gap-1.5 px-3 py-1.5 text-xs"
          >
            <Printer className="h-3.5 w-3.5" aria-hidden="true" />
            {busy === p ? "Preparing…" : `Print sheet page ${p + 1} of ${pages} (${count} magnet${count > 1 ? "s" : ""})`}
          </button>
        );
      })}
    </div>
  );
}
