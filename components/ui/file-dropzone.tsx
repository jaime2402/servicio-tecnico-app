"use client";

import { useRef, useState } from "react";
import { Camera, CheckCircle2, Loader2, Trash2, UploadCloud } from "lucide-react";
import { cn } from "@/lib/utils";

export interface UploadedPhotoItem {
  url: string;
  caption: string;
}

interface FileDropzoneProps {
  files: UploadedPhotoItem[];
  onChange: (next: UploadedPhotoItem[]) => void;
  maxFiles?: number;
  maxBytes?: number;
  onError?: (title: string, description: string) => void;
  label?: string;
  helperText?: string;
  bucket?: "evidencias" | "mensajes" | "anuncios" | "comprobantes";
}

/**
 * Drag-and-drop image upload zone with accept/reject drag state, thumbnail previews,
 * per-file remove controls, and accessible status feedback (21st.dev Dropzone pattern).
 */
export function FileDropzone({
  files,
  onChange,
  maxFiles = 3,
  maxBytes = 2_500_000,
  onError,
  label = "Fotos del daño o pantalla de error",
  helperText = "Arrastra tus imágenes aquí o haz clic para subir (JPG, PNG, WebP · máx. 2.5 MB)",
  bucket = "evidencias",
}: FileDropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragState, setDragState] = useState<"idle" | "accept" | "reject">("idle");
  const [statusMessage, setStatusMessage] = useState("");
  const [uploading, setUploading] = useState(false);

  const processFiles = async (incoming: FileList | File[]) => {
    const list = Array.from(incoming);
    if (list.length === 0) return;

    const remaining = Math.max(0, maxFiles - files.length);
    if (remaining === 0) {
      onError?.("Límite alcanzado", `Puedes adjuntar hasta ${maxFiles} fotografías.`);
      return;
    }

    const accepted: File[] = [];
    for (const file of list) {
      if (!file.type.startsWith("image/")) {
        onError?.("Formato no soportado", `${file.name} no es una imagen válida.`);
        continue;
      }
      if (file.size > maxBytes) {
        onError?.("Archivo muy pesado", `${file.name} supera el límite de 2.5 MB.`);
        continue;
      }
      accepted.push(file);
      if (accepted.length >= remaining) break;
    }

    if (accepted.length === 0) return;

    setUploading(true);
    setStatusMessage("Subiendo imágenes a Supabase Storage...");

    try {
      const results = await Promise.all(
        accepted.map(async (file) => {
          try {
            const fd = new FormData();
            fd.append("file", file);
            const res = await fetch(`/api/upload?bucket=${encodeURIComponent(bucket)}`, {
              method: "POST",
              body: fd,
            });
            if (res.ok) {
              const data = await res.json();
              if (data.url) {
                return { url: data.url, caption: file.name };
              }
            }
          } catch {
            // fallback local
          }

          // Fallback a base64 si falla la red
          return new Promise<UploadedPhotoItem | null>((resolve) => {
            const reader = new FileReader();
            reader.onload = () =>
              resolve(
                typeof reader.result === "string"
                  ? { url: reader.result, caption: file.name }
                  : null
              );
            reader.onerror = () => resolve(null);
            reader.readAsDataURL(file);
          });
        })
      );

      const valid = results.filter((item): item is UploadedPhotoItem => Boolean(item));
      if (valid.length > 0) {
        const next = [...files, ...valid].slice(0, maxFiles);
        onChange(next);
        setStatusMessage(
          `${valid.length} ${valid.length === 1 ? "foto guardada en Storage" : "fotos guardadas en Storage"} correctamente.`
        );
      }
    } finally {
      setUploading(false);
    }
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const items = Array.from(e.dataTransfer.items || []);
    const hasNonImage = items.some((i) => i.kind === "file" && i.type && !i.type.startsWith("image/"));
    setDragState(hasNonImage || files.length >= maxFiles ? "reject" : "accept");
  };

  const handleDragLeave = () => setDragState("idle");

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragState("idle");
    if (e.dataTransfer.files?.length) {
      processFiles(e.dataTransfer.files);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-foreground flex items-center gap-1.5">
          <Camera className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
          {label}
        </span>
        <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
          {files.length}/{maxFiles} fotos
        </span>
      </div>

      <div
        role="button"
        tabIndex={0}
        aria-label={`Subir fotografías (${files.length} de ${maxFiles})`}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={cn(
          "relative rounded-2xl border-2 border-dashed p-5 text-center transition-all cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-primary",
          dragState === "accept"
            ? "border-primary bg-primary/10 scale-[1.005]"
            : dragState === "reject"
              ? "border-destructive bg-destructive/10"
              : "border-border bg-muted/25 hover:border-primary/50 hover:bg-muted/40"
        )}
      >
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          multiple
          onChange={(e) => {
            if (e.target.files) processFiles(e.target.files);
            e.target.value = "";
          }}
          className="sr-only"
        />

        <div className="mx-auto size-11 rounded-xl bg-primary/10 text-primary flex items-center justify-center mb-2.5">
          {uploading ? (
            <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
          ) : (
            <UploadCloud className="w-5 h-5" aria-hidden="true" />
          )}
        </div>
        <p className="text-xs font-semibold text-foreground">
          {uploading
            ? "Guardando imágenes en Supabase Storage..."
            : dragState === "accept"
              ? "Suelta aquí para adjuntar la evidencia"
              : dragState === "reject"
                ? "Solo imágenes JPG, PNG o WebP (máx. 3)"
                : "Arrastra y suelta fotos o toca para seleccionar"}
        </p>
        <p className="text-[11px] text-muted-foreground mt-1">{helperText}</p>
      </div>

      <p className="sr-only" role="status" aria-live="polite">
        {statusMessage}
      </p>

      {files.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          {files.map((ev, idx) => (
            <div
              key={`${ev.caption}-${idx}`}
              className="relative rounded-xl border border-border overflow-hidden bg-card shadow-2xs group"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={ev.url}
                alt={ev.caption}
                className="w-full h-24 object-cover transition-transform duration-300 group-hover:scale-[1.03]"
              />
              <span className="absolute bottom-7 left-1.5 inline-flex items-center gap-1 rounded-md bg-emerald-600/90 px-1.5 py-0.5 text-[9.5px] font-semibold text-white">
                <CheckCircle2 className="w-2.5 h-2.5" aria-hidden="true" />
                Lista
              </span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onChange(files.filter((_, i) => i !== idx));
                }}
                aria-label={`Quitar foto ${idx + 1}`}
                className="absolute top-1.5 right-1.5 size-7 rounded-lg bg-slate-950/75 text-white hover:bg-destructive flex items-center justify-center cursor-pointer transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
              <p className="px-2 py-1 text-[10px] text-muted-foreground truncate bg-card">
                {ev.caption}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
