"use client";

import { useRef, useState } from "react";
import { toast } from "sonner";
import { Puzzle, Upload, X, ZoomIn } from "lucide-react";
import { usePhotoUrl } from "@/components/customizer/TileView";
import { ingestPhoto } from "@/lib/cart/imageStore";
import { newTile, type TileState } from "@/lib/cart/types";

const SIZES = [2, 3, 4, 5];
// Each piece's print photo reaches 18px (of 600) past the face for the bleed; cover that too so
// every piece is cut from one continuous picture.
const BLEED = 18 / 600;

interface Photo {
  key: string;
  w: number;
  h: number;
}

/** One photo split across a grid of 2x2 magnets. Every piece is an ordinary 2x2 tile showing its part of the photo. */
export function buildPuzzleTiles(photo: Photo, cols: number, rows: number, zoom: number, panX: number, panY: number): TileState[] {
  // drawSize() covers one square face at scale 1; scale up so the photo covers the whole grid plus bleed.
  const base = Math.max(1 / photo.w, 1 / photo.h);
  const cover = Math.max((cols + 2 * BLEED) / (photo.w * base), (rows + 2 * BLEED) / (photo.h * base));
  const tiles: TileState[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      tiles.push({
        ...newTile(),
        imageKey: photo.key,
        imgW: photo.w,
        imgH: photo.h,
        scale: cover * zoom,
        x: cols / 2 + panX - (c + 0.5),
        y: rows / 2 + panY - (r + 0.5),
      });
    }
  }
  return tiles;
}

export function PuzzleBuilder({ onCreate, onClose }: { onCreate: (tiles: TileState[]) => void; onClose: () => void }) {
  const [cols, setCols] = useState(3);
  const [rows, setRows] = useState(2);
  const [photo, setPhoto] = useState<Photo | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [loading, setLoading] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; px: number; py: number } | null>(null);
  const { url } = usePhotoUrl(photo?.key ?? null);

  // Photo size in grid units (1 = one magnet), and the furthest it can move while still covering.
  const base = photo ? Math.max(1 / photo.w, 1 / photo.h) : 1;
  const cover = photo ? Math.max((cols + 2 * BLEED) / (photo.w * base), (rows + 2 * BLEED) / (photo.h * base)) : 1;
  const pw = photo ? photo.w * base * cover * zoom : cols;
  const ph = photo ? photo.h * base * cover * zoom : rows;
  const maxX = Math.max(0, (pw - cols) / 2 - BLEED);
  const maxY = Math.max(0, (ph - rows) / 2 - BLEED);
  const clampPan = (x: number, y: number) => ({ x: Math.min(maxX, Math.max(-maxX, x)), y: Math.min(maxY, Math.max(-maxY, y)) });
  const p = clampPan(pan.x, pan.y);

  const pick = async (file: File) => {
    setLoading(true);
    try {
      setPhoto(await ingestPhoto(file, 4000));
      setZoom(1);
      setPan({ x: 0, y: 0 });
    } catch (err) {
      toast.error((err as Error).message || "Could not load that photo.");
    } finally {
      setLoading(false);
    }
  };

  const onPointerDown = (e: React.PointerEvent) => {
    if (!photo) return;
    (e.target as Element).setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, px: p.x, py: p.y };
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (!drag.current || !box.current) return;
    const unit = box.current.clientWidth / cols; // px per magnet
    setPan(clampPan(drag.current.px + (e.clientX - drag.current.x) / unit, drag.current.py + (e.clientY - drag.current.y) / unit));
  };

  return (
    <div className="space-y-4 rounded-xl border border-gold/40 bg-black/40 p-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 font-display text-base font-bold text-gold-light">
          <Puzzle className="h-5 w-5" aria-hidden="true" /> Photo Puzzle
        </h3>
        <button type="button" className="btn btn-ghost btn-sm px-2" onClick={onClose} aria-label="Close puzzle">
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
      <p className="text-sm text-cream/85">
        Turn one photo into a set of 2x2 magnets that fit together on the fridge. Choose the size, upload your photo, then drag and zoom to position it.
      </p>
      <div className="flex flex-wrap items-center gap-4">
        <label className="flex items-center gap-2 text-sm text-cream">
          Across
          <select className="input w-20 py-1.5" value={cols} onChange={(e) => setCols(Number(e.target.value))}>
            {SIZES.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-2 text-sm text-cream">
          Down
          <select className="input w-20 py-1.5" value={rows} onChange={(e) => setRows(Number(e.target.value))}>
            {SIZES.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
        <span className="text-sm font-semibold text-gold-light">
          = {cols * rows} magnets ({cols * 2}&quot; x {rows * 2}&quot;)
        </span>
      </div>

      <div
        ref={box}
        className="relative w-full touch-none select-none overflow-hidden rounded-md bg-[#f4f2ed]"
        style={{ aspectRatio: `${cols} / ${rows}`, cursor: photo ? "grab" : "default" }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={() => (drag.current = null)}
        onPointerCancel={() => (drag.current = null)}
      >
        {photo && url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={url}
            alt=""
            draggable={false}
            className="pointer-events-none absolute max-w-none"
            style={{
              width: `${(pw / cols) * 100}%`,
              height: `${(ph / rows) * 100}%`,
              left: `${((cols - pw) / 2 + p.x) / cols * 100}%`,
              top: `${((rows - ph) / 2 + p.y) / rows * 100}%`,
            }}
          />
        ) : (
          <button
            type="button"
            className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-sm font-semibold text-[#555]"
            onClick={() => input.current?.click()}
            disabled={loading}
          >
            <Upload className="h-6 w-6" aria-hidden="true" />
            {loading ? "Loading..." : "Upload your puzzle photo"}
          </button>
        )}
        {/* Piece lines */}
        <div
          className="pointer-events-none absolute inset-0 grid"
          style={{ gridTemplateColumns: `repeat(${cols}, 1fr)`, gridTemplateRows: `repeat(${rows}, 1fr)` }}
          aria-hidden="true"
        >
          {Array.from({ length: cols * rows }, (_, i) => (
            <div key={i} className="border border-white/80" />
          ))}
        </div>
      </div>
      <input
        ref={input}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif,image/heic,image/heif"
        className="sr-only"
        tabIndex={-1}
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) pick(f);
          e.target.value = "";
        }}
      />

      {photo ? (
        <div className="flex flex-wrap items-center gap-3">
          <ZoomIn className="h-4 w-4 text-gold" aria-hidden="true" />
          <input
            type="range"
            min={1}
            max={3}
            step={0.01}
            value={zoom}
            onChange={(e) => setZoom(Number(e.target.value))}
            className="h-2 flex-1 accent-[#D4AF37]"
            aria-label="Zoom"
          />
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => input.current?.click()}>
            Change photo
          </button>
        </div>
      ) : null}
      <p className="text-xs text-muted">
        <strong className="font-bold text-promo">For best results, please upload a bright, clear, high-resolution photo.</strong> Each piece&apos;s edges
        fold behind the magnet, so there is a small gap between pieces on the fridge.
      </p>
      <button
        type="button"
        className="btn btn-primary w-full"
        disabled={!photo}
        onClick={() => photo && onCreate(buildPuzzleTiles(photo, cols, rows, zoom, p.x, p.y))}
      >
        <Puzzle className="h-4 w-4" aria-hidden="true" /> Create puzzle ({cols * rows} magnets)
      </button>
    </div>
  );
}
