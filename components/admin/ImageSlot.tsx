"use client";

import { ChevronLeft, ChevronRight, ImagePlus, LoaderCircle, RefreshCw, X } from "lucide-react";
import Image from "next/image";
import { useId, useRef, useState, type DragEvent } from "react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";

export type StoredImage = { id: string; url: string; svg?: boolean };

export function ImageSlot({
  label,
  hint,
  image,
  busy,
  aspect = "video",
  onFile,
  onRemove,
  onMoveLeft,
  onMoveRight,
}: {
  label: string;
  hint?: string;
  image: StoredImage | null;
  busy: boolean;
  aspect?: "video" | "poster";
  onFile: (file: File) => void;
  onRemove: () => void;
  onMoveLeft?: () => void;
  onMoveRight?: () => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const id = useId();
  const [dragging, setDragging] = useState(false);

  const drop = (event: DragEvent) => {
    if ((event.dataTransfer.files?.length ?? 0) > 1) return;
    event.preventDefault();
    event.stopPropagation();
    setDragging(false);
    const file = event.dataTransfer.files?.[0];
    if (file) onFile(file);
  };

  return (
    <figure className="min-w-0 space-y-2">
      <div
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={drop}
        className={cn(
          "relative overflow-hidden rounded-lg border bg-muted/40",
          aspect === "video" ? "aspect-video" : "aspect-[2/3]",
          !image && "border-dashed",
          dragging && "border-primary ring-2 ring-primary/40",
        )}
      >
        {image ? (
          <Image
            src={image.url}
            alt={label}
            fill
            unoptimized
            sizes="(min-width: 1024px) 320px, 50vw"
            className="object-cover"
          />
        ) : (
          <button
            type="button"
            onClick={() => input.current?.click()}
            className="flex size-full flex-col items-center justify-center gap-1.5 p-3 text-center text-sm text-muted-foreground hover:text-foreground"
          >
            <ImagePlus aria-hidden="true" className="size-6" />
            <span>Wgraj albo upuść plik</span>
          </button>
        )}
        {busy && (
          <div role="status" className="absolute inset-0 grid place-items-center bg-background/70">
            <LoaderCircle aria-hidden="true" className="size-6 animate-spin" />
            <span className="sr-only">Wgrywam {label}</span>
          </div>
        )}
      </div>
      <figcaption className="flex items-center justify-between gap-1">
        <span className="min-w-0">
          <span className="block truncate text-sm font-medium">{label}</span>
          {hint && <span className="block truncate text-xs text-muted-foreground">{hint}</span>}
        </span>
        <span className="flex shrink-0">
          {onMoveLeft && (
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={`Przesuń ${label} wcześniej`}
              onClick={onMoveLeft}
            >
              <ChevronLeft />
            </Button>
          )}
          {onMoveRight && (
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={`Przesuń ${label} dalej`}
              onClick={onMoveRight}
            >
              <ChevronRight />
            </Button>
          )}
          {image && (
            <>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={`Zmień ${label}`}
                onClick={() => input.current?.click()}
              >
                <RefreshCw />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={`Usuń ${label}`}
                className="text-muted-foreground hover:text-destructive"
                onClick={onRemove}
              >
                <X />
              </Button>
            </>
          )}
        </span>
      </figcaption>
      <input
        ref={input}
        id={id}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/avif"
        className="sr-only"
        tabIndex={-1}
        aria-label={`Plik: ${label}`}
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) onFile(file);
          event.target.value = "";
        }}
      />
    </figure>
  );
}
