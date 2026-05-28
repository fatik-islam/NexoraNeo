"use client";

import type { ChangeEvent } from "react";
import { useEffect, useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const targetSize = 512;
const previewSize = 160;

type AvatarUploadFieldProps = {
  label: string;
  hint?: string;
  accept?: string;
  initialPreviewUrl?: string | null;
};

type LoadedImage = {
  src: string;
  width: number;
  height: number;
};

export function AvatarUploadField({
  label,
  hint,
  accept = "image/png,image/jpeg,image/webp,image/avif",
  initialPreviewUrl
}: AvatarUploadFieldProps) {
  const zoomId = useId();
  const horizontalId = useId();
  const verticalId = useId();
  const [previewUrl, setPreviewUrl] = useState(initialPreviewUrl ?? "");
  const [croppedDataUrl, setCroppedDataUrl] = useState("");
  const [loadedImage, setLoadedImage] = useState<LoadedImage | null>(null);
  const [zoom, setZoom] = useState(1);
  const [offsetX, setOffsetX] = useState(0);
  const [offsetY, setOffsetY] = useState(0);

  useEffect(() => {
    return () => {
      if (loadedImage?.src.startsWith("blob:")) URL.revokeObjectURL(loadedImage.src);
    };
  }, [loadedImage]);

  useEffect(() => {
    if (!loadedImage) return;

    const canvas = document.createElement("canvas");
    canvas.width = targetSize;
    canvas.height = targetSize;
    const context = canvas.getContext("2d");
    if (!context) return;

    context.fillStyle = "#f7f4ed";
    context.fillRect(0, 0, targetSize, targetSize);
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = "high";

    const scale = Math.max(targetSize / loadedImage.width, targetSize / loadedImage.height) * zoom;
    const drawWidth = loadedImage.width * scale;
    const drawHeight = loadedImage.height * scale;
    const shiftLimit = targetSize * 0.22;
    const drawX = (targetSize - drawWidth) / 2 + (offsetX / 100) * shiftLimit;
    const drawY = (targetSize - drawHeight) / 2 + (offsetY / 100) * shiftLimit;

    const image = new Image();
    image.onload = () => {
      context.drawImage(image, drawX, drawY, drawWidth, drawHeight);
      const nextDataUrl = canvas.toDataURL("image/jpeg", 0.92);
      setPreviewUrl(nextDataUrl);
      setCroppedDataUrl(nextDataUrl);
    };
    image.src = loadedImage.src;
  }, [loadedImage, offsetX, offsetY, zoom]);

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) {
      setLoadedImage(null);
      setPreviewUrl(initialPreviewUrl ?? "");
      setCroppedDataUrl("");
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      setZoom(1);
      setOffsetX(0);
      setOffsetY(0);
      setLoadedImage({
        src: objectUrl,
        width: image.width,
        height: image.height
      });
    };
    image.src = objectUrl;
  }

  function resetFraming() {
    setZoom(1);
    setOffsetX(0);
    setOffsetY(0);
  }

  return (
    <div className="space-y-3 md:col-span-2">
      <div>
        <Label>{label}</Label>
        <Input name="avatar_file" type="file" accept={accept} onChange={handleFileChange} />
        <input type="hidden" name="avatar_file_data_url" value={croppedDataUrl} />
        {hint ? <p className="mt-1 text-xs text-muted-foreground">{hint}</p> : null}
      </div>

      <div className="grid gap-4 rounded-lg border bg-background/60 p-4 md:grid-cols-[180px_1fr]">
        <div className="flex flex-col items-center gap-3">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">Avatar preview</p>
          <div
            className="flex items-center justify-center overflow-hidden rounded-full border border-secondary/40 bg-secondary/10"
            style={{ width: previewSize, height: previewSize }}
          >
            {previewUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={previewUrl} alt="Avatar preview" className="h-full w-full object-cover" />
            ) : (
              <span className="px-6 text-center text-xs text-muted-foreground">Choose an image to preview the final crop.</span>
            )}
          </div>
        </div>

        <div className="space-y-4">
          <RangeField
            id={zoomId}
            label="Zoom"
            value={zoom}
            min={1}
            max={2.5}
            step={0.01}
            disabled={!loadedImage}
            displayValue={`${zoom.toFixed(2)}x`}
            onChange={(value) => setZoom(value)}
          />
          <RangeField
            id={horizontalId}
            label="Horizontal framing"
            value={offsetX}
            min={-100}
            max={100}
            step={1}
            disabled={!loadedImage}
            displayValue={String(offsetX)}
            onChange={(value) => setOffsetX(value)}
          />
          <RangeField
            id={verticalId}
            label="Vertical framing"
            value={offsetY}
            min={-100}
            max={100}
            step={1}
            disabled={!loadedImage}
            displayValue={String(offsetY)}
            onChange={(value) => setOffsetY(value)}
          />
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" size="sm" onClick={resetFraming} disabled={!loadedImage}>
              Reset framing
            </Button>
            <p className="self-center text-xs text-muted-foreground">
              The uploaded image is cropped to the same square used by the site avatar icon.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

function RangeField({
  id,
  label,
  value,
  min,
  max,
  step,
  disabled,
  displayValue,
  onChange
}: {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  disabled?: boolean;
  displayValue: string;
  onChange: (value: number) => void;
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-4">
        <Label htmlFor={id}>{label}</Label>
        <span className="text-xs font-medium text-muted-foreground">{displayValue}</span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(Number(event.target.value))}
        className="h-2 w-full cursor-pointer appearance-none rounded-full bg-secondary/20 accent-primary disabled:cursor-not-allowed disabled:opacity-50"
      />
    </div>
  );
}
