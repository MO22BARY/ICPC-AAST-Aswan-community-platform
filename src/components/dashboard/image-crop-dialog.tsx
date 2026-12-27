// src/components/dashboard/image-crop-dialog.tsx
"use client";

import { useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";

const MAX_ZOOM = 3;

interface ImageCropDialogProps {
  file: File;
  /** Width / height of the frame the cropped image must fill. */
  aspect: number;
  title: string;
  /** Longest side of the stored image; smaller sources are not upscaled. */
  outputWidth: number;
  busy: boolean;
  onCancel: () => void;
  onConfirm: (blob: Blob) => void;
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

export function ImageCropDialog({
  file,
  aspect,
  title,
  outputWidth,
  busy,
  onCancel,
  onConfirm,
}: ImageCropDialogProps) {
  const [url, setUrl] = useState<string | null>(null);
  const [natural, setNatural] = useState<{ w: number; h: number } | null>(null);
  const [frame, setFrame] = useState({ w: 0, h: 0 });
  const [zoom, setZoom] = useState(1);
  const [focus, setFocus] = useState({ x: 0.5, y: 0.5 });
  const [dragging, setDragging] = useState(false);
  const [encoding, setEncoding] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // The dialog puts its content on the page a moment after this component appears.
  const [frameNode, setFrameNode] = useState<HTMLDivElement | null>(null);
  const dragRef = useRef<{ x: number; y: number; fx: number; fy: number; dw: number; dh: number } | null>(
    null
  );

  useEffect(() => {
    const next = URL.createObjectURL(file);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [file]);

  useEffect(() => {
    if (!frameNode) return;
    const measure = () => setFrame({ w: frameNode.clientWidth, h: frameNode.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(frameNode);
    return () => observer.disconnect();
  }, [frameNode]);

  // Cover-scale the image inside the frame, then let zoom push it past the edges.
  // dx/dy are the drawn image's offsets; clamping them keeps the frame full.
  const layout = useMemo(() => {
    if (!natural || !frame.w || !frame.h) return null;
    const base = Math.max(frame.w / natural.w, frame.h / natural.h);
    const scale = base * zoom;
    const dw = natural.w * scale;
    const dh = natural.h * scale;
    const dx = clamp(frame.w / 2 - focus.x * dw, frame.w - dw, 0);
    const dy = clamp(frame.h / 2 - focus.y * dh, frame.h - dh, 0);
    return { scale, dw, dh, dx, dy };
  }, [natural, frame, zoom, focus]);

  function startDrag(event: PointerEvent<HTMLDivElement>) {
    if (!layout) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = {
      x: event.clientX,
      y: event.clientY,
      fx: focus.x,
      fy: focus.y,
      dw: layout.dw,
      dh: layout.dh,
    };
    setDragging(true);
  }

  function moveDrag(event: PointerEvent<HTMLDivElement>) {
    const drag = dragRef.current;
    if (!drag) return;
    setFocus({
      x: clamp(drag.fx - (event.clientX - drag.x) / drag.dw, 0, 1),
      y: clamp(drag.fy - (event.clientY - drag.y) / drag.dh, 0, 1),
    });
  }

  function endDrag(event: PointerEvent<HTMLDivElement>) {
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    dragRef.current = null;
    setDragging(false);
  }

  async function confirm() {
    if (!layout || !natural || encoding) return;
    setEncoding(true);
    setError(null);
    try {
      const bitmap = await createImageBitmap(file);
      const sw = frame.w / layout.scale;
      const sh = frame.h / layout.scale;
      const sx = -layout.dx / layout.scale;
      const sy = -layout.dy / layout.scale;
      const outW = Math.max(1, Math.min(outputWidth, Math.round(sw)));
      const outH = Math.max(1, Math.round(outW / aspect));
      const canvas = document.createElement("canvas");
      canvas.width = outW;
      canvas.height = outH;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("canvas unavailable");
      // JPEG has no see-through parts: without a background they come out black.
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, outW, outH);
      ctx.drawImage(bitmap, sx, sy, sw, sh, 0, 0, outW, outH);
      bitmap.close();
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, "image/jpeg", 0.9)
      );
      if (!blob) throw new Error("encode failed");
      onConfirm(blob);
    } catch {
      setError("Could not read that image. Try a different file.");
    } finally {
      setEncoding(false);
    }
  }

  const working = busy || encoding;

  return (
    <Dialog open onOpenChange={(open) => !open && !working && onCancel()}>
      <DialogContent
        overlayClassName="bg-black/70"
        className="block max-w-[calc(100vw-2rem)] border-gray-300 bg-white p-4 shadow-xl dark:border-zinc-700 dark:bg-zinc-900 sm:max-w-md"
      >
        <DialogTitle className="pr-6 text-sm font-bold text-gray-900 dark:text-zinc-100">{title}</DialogTitle>
        <DialogDescription className="mt-1 text-[11px] text-gray-500 dark:text-zinc-400">
          Drag the image to choose what stays in frame, then zoom if you need a closer crop.
        </DialogDescription>

        <div
          ref={setFrameNode}
          onPointerDown={startDrag}
          onPointerMove={moveDrag}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          style={{ aspectRatio: String(aspect), touchAction: "none" }}
          className={`relative mt-3 w-full select-none overflow-hidden rounded bg-gray-100 ring-1 ring-inset ring-gray-300 dark:bg-zinc-950 dark:ring-zinc-700 ${
            dragging ? "cursor-grabbing" : "cursor-grab"
          }`}
        >
          {url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={url}
              alt=""
              draggable={false}
              onLoad={(event) =>
                setNatural({
                  w: event.currentTarget.naturalWidth,
                  h: event.currentTarget.naturalHeight,
                })
              }
              onError={() => setError("This picture could not be opened. Try a different file.")}
              className="pointer-events-none absolute max-w-none"
              style={
                layout
                  ? {
                      width: layout.dw,
                      height: layout.dh,
                      left: layout.dx,
                      top: layout.dy,
                    }
                  : { opacity: 0 }
              }
            />
          ) : null}
        </div>

        <div className="mt-3 flex items-center gap-3">
          <span className="text-[11px] font-bold text-gray-500 dark:text-zinc-400">Zoom</span>
          <input
            type="range"
            min={1}
            max={MAX_ZOOM}
            step={0.01}
            value={zoom}
            disabled={!natural || working}
            aria-label="Zoom"
            onChange={(event) => setZoom(Number(event.target.value))}
            className="h-1 flex-1 accent-sky-600"
          />
          <span className="w-9 text-right font-mono text-[11px] text-gray-500 dark:text-zinc-400">
            {zoom.toFixed(1)}×
          </span>
        </div>

        {error ? (
          <p role="alert" className="mt-2 text-[11px] font-semibold text-red-600 dark:text-red-400">
            {error}
          </p>
        ) : null}

        <div className="mt-4 flex justify-end gap-2">
          <Button size="sm" variant="ghost" disabled={working} onClick={onCancel}>
            Cancel
          </Button>
          <Button
            size="sm"
            variant="primaryBlue"
            disabled={!layout || working}
            onClick={confirm}
          >
            {working ? "Saving..." : "Apply & upload"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
