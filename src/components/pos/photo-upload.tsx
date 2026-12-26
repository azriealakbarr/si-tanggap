"use client";

import { useId, type ChangeEvent } from "react";
import type { AnprFrameInput } from "@/lib/engine/types";
import { photoFingerprint, type LaneCapture } from "@/lib/pos/anpr-simulator";

const MAX_PHOTO_BYTES = 10 * 1024 * 1024;

/** Decode an uploaded lane photo and compute its 9 x 8 luminance grid for dHash. */
async function readLanePhoto(file: File): Promise<{ url: string; luma: number[] }> {
  if (!file.type.startsWith("image/")) throw new Error("This file is not an image. Choose a JPG, PNG or WebP.");
  if (file.size > MAX_PHOTO_BYTES) throw new Error("This photo is over 10 MB. Choose a smaller one.");
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = 9;
    canvas.height = 8;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("This browser cannot read the photo.");
    ctx.drawImage(image, 0, 0, 9, 8);
    const { data } = ctx.getImageData(0, 0, 9, 8);
    const luma: number[] = [];
    for (let i = 0; i < data.length; i += 4) {
      luma.push(0.299 * (data[i] ?? 0) + 0.587 * (data[i + 1] ?? 0) + 0.114 * (data[i + 2] ?? 0));
    }
    return { url, luma };
  } catch (error) {
    URL.revokeObjectURL(url);
    throw error instanceof Error && error.message ? error : new Error("This photo could not be opened.");
  }
}

/** The plate and load of an uploaded photo come from the form in "Try a vehicle". */
export function PhotoUpload({
  disabled,
  resolveFrame,
  onCapture,
  onError,
}: {
  disabled: boolean;
  resolveFrame: () => { ok: true; frame: AnprFrameInput } | { ok: false; message: string };
  onCapture: (capture: LaneCapture) => void;
  onError: (message: string) => void;
}) {
  const inputId = useId();

  async function onFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const resolved = resolveFrame();
    if (!resolved.ok) {
      onError(resolved.message);
      return;
    }
    try {
      const photo = await readLanePhoto(file);
      onCapture({
        source: { kind: "photo", label: file.name, imageUrl: photo.url },
        visual: "photo",
        frame: resolved.frame,
        fingerprint: photoFingerprint(photo.luma),
      });
    } catch (error) {
      onError(error instanceof Error ? error.message : "This photo could not be opened.");
    }
  }

  return (
    <>
      <input
        id={inputId}
        type="file"
        accept="image/*"
        className="file-input sr-only"
        disabled={disabled}
        onChange={(event) => void onFile(event)}
      />
      <label
        htmlFor={inputId}
        className={`btn-secondary min-h-15 cursor-pointer px-5 max-sm:w-full ${disabled ? "pointer-events-none opacity-60" : ""}`}
      >
        Upload photo
      </label>
    </>
  );
}
