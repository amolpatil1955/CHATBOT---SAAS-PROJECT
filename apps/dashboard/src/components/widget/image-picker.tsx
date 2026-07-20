'use client';

import { Button, cn } from '@chatbot-pro/ui';
import { Check, ImageUp, Loader2, RefreshCw, Trash2, Upload, X } from 'lucide-react';
import { useRef, useState } from 'react';

import type { WidgetAsset, WidgetAssetKind } from './use-widget-settings';

/**
 * Upload + gallery picker for widget images. Uploading is the only way to set an
 * image — there is deliberately no URL field, so nothing but our own hosted
 * assets can end up in styling that renders on a merchant's site.
 */

const ACCEPT = 'image/png,image/jpeg,image/webp,image/gif';

function formatSize(bytes: number): string {
  return bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export interface ImagePickerProps {
  kind: WidgetAssetKind;
  label: string;
  hint?: string;
  /** The currently selected asset URL, or null when nothing is set. */
  value: string | null;
  onChange: (url: string | null) => void;
  assets: WidgetAsset[];
  uploading: boolean;
  error: string | null;
  onUpload: (file: File, kind: WidgetAssetKind) => Promise<WidgetAsset | null>;
  onDelete: (id: string) => Promise<boolean>;
  disabled?: boolean;
  /** Render the preview as a circle (avatars/launchers) rather than a card. */
  round?: boolean;
}

export function ImagePicker({
  kind,
  label,
  hint,
  value,
  onChange,
  assets,
  uploading,
  error,
  onUpload,
  onDelete,
  disabled = false,
  round = false,
}: ImagePickerProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const gallery = assets.filter((asset) => asset.kind === kind);
  const selected = gallery.find((asset) => asset.url === value) ?? null;

  async function handleFiles(files: FileList | null) {
    const file = files?.[0];
    if (!file) return;
    setLocalError(null);
    if (!ACCEPT.split(',').includes(file.type)) {
      setLocalError('Use a PNG, JPEG, WEBP, or GIF image.');
      return;
    }
    const asset = await onUpload(file, kind);
    // Newly uploaded images select themselves — that's what the merchant meant.
    if (asset) onChange(asset.url);
  }

  async function handleDelete(asset: WidgetAsset) {
    const ok = await onDelete(asset.id);
    // Clearing the selection matters: a deleted URL would 404 in the live widget.
    if (ok && asset.url === value) onChange(null);
  }

  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-xs font-medium">{label}</span>
        {hint ? <span className="text-muted-foreground text-[11px]">{hint}</span> : null}
      </div>

      <input
        ref={inputRef}
        type="file"
        accept={ACCEPT}
        className="hidden"
        onChange={(e) => {
          void handleFiles(e.target.files);
          e.target.value = '';
        }}
        aria-label={`Upload ${label}`}
      />

      {selected ? (
        // ── Selected: preview + metadata + replace/remove ──
        <div className="bg-muted/30 flex items-center gap-3 rounded-lg border p-2.5">
          {/* Merchant uploads of unknown dimensions from a dynamic route —
              next/image has nothing to optimize here. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={selected.url}
            alt={selected.filename}
            className={cn(
              'bg-background size-12 shrink-0 border object-cover',
              round ? 'rounded-full' : 'rounded-md',
            )}
          />
          <div className="flex min-w-0 flex-1 flex-col">
            <span className="truncate text-xs font-medium">{selected.filename}</span>
            <span className="text-muted-foreground text-[11px]">
              {formatSize(selected.sizeBytes)} · {formatDate(selected.createdAt)}
            </span>
          </div>
          <div className="flex shrink-0 gap-1">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={disabled || uploading}
              onClick={() => inputRef.current?.click()}
              className="h-7 gap-1 px-2 text-[11px]"
            >
              {uploading ? (
                <Loader2 className="size-3 animate-spin" />
              ) : (
                <RefreshCw className="size-3" />
              )}
              Replace
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={disabled}
              onClick={() => onChange(null)}
              className="h-7 px-2 text-[11px]"
              aria-label={`Clear ${label}`}
            >
              <X className="size-3" />
            </Button>
          </div>
        </div>
      ) : (
        // ── Empty: drop zone ──
        <button
          type="button"
          disabled={disabled || uploading}
          onClick={() => inputRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            void handleFiles(e.dataTransfer.files);
          }}
          className={cn(
            'flex flex-col items-center justify-center gap-1 rounded-lg border border-dashed px-3 py-5 transition-colors',
            dragging ? 'border-primary bg-primary/5' : 'border-border hover:bg-accent/50',
            (disabled || uploading) && 'pointer-events-none opacity-60',
          )}
        >
          {uploading ? (
            <Loader2 className="text-muted-foreground size-4 animate-spin" />
          ) : (
            <ImageUp className="text-muted-foreground size-4" />
          )}
          <span className="text-xs font-medium">
            {uploading ? 'Uploading…' : 'Drop an image or click to upload'}
          </span>
          <span className="text-muted-foreground text-[11px]">
            PNG, JPEG, WEBP, or GIF · max 4 MB
          </span>
        </button>
      )}

      {/* ── Gallery: every upload of this kind, one click to switch ── */}
      {gallery.length > 0 ? (
        <div className="flex flex-col gap-1.5">
          <span className="text-muted-foreground text-[11px]">
            Your uploads ({gallery.length}) — click to use
          </span>
          <div className="flex flex-wrap gap-2">
            {gallery.map((asset) => {
              const isActive = asset.url === value;
              return (
                <div key={asset.id} className="group relative">
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => onChange(asset.url)}
                    title={`${asset.filename} · ${formatSize(asset.sizeBytes)} · ${formatDate(asset.createdAt)}`}
                    className={cn(
                      'block size-14 overflow-hidden border-2 transition-all',
                      round ? 'rounded-full' : 'rounded-md',
                      isActive
                        ? 'border-primary ring-primary/30 ring-2'
                        : 'border-border hover:border-muted-foreground/50',
                    )}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={asset.url}
                      alt={asset.filename}
                      className="size-full object-cover"
                      loading="lazy"
                    />
                  </button>
                  {isActive ? (
                    <span className="bg-primary text-primary-foreground absolute -right-1 -top-1 flex size-4 items-center justify-center rounded-full">
                      <Check className="size-2.5" />
                    </span>
                  ) : null}
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => void handleDelete(asset)}
                    aria-label={`Delete ${asset.filename}`}
                    className="bg-destructive text-destructive-foreground absolute -left-1 -top-1 flex size-4 items-center justify-center rounded-full opacity-0 transition-opacity focus-visible:opacity-100 group-hover:opacity-100"
                  >
                    <Trash2 className="size-2.5" />
                  </button>
                </div>
              );
            })}
            <button
              type="button"
              disabled={disabled || uploading}
              onClick={() => inputRef.current?.click()}
              aria-label={`Upload another ${label}`}
              className={cn(
                'text-muted-foreground hover:border-muted-foreground/50 hover:text-foreground flex size-14 items-center justify-center border-2 border-dashed transition-colors',
                round ? 'rounded-full' : 'rounded-md',
              )}
            >
              <Upload className="size-4" />
            </button>
          </div>
        </div>
      ) : null}

      {(localError ?? error) ? (
        <span className="text-destructive text-[11px]">{localError ?? error}</span>
      ) : null}
    </div>
  );
}
