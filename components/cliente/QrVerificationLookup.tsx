"use client";

import { useState, useRef, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { QRCodeSVG } from "qrcode.react";
import {
  Camera,
  Check,
  Copy,
  Image as ImageIcon,
  Printer,
  QrCode,
  Search,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useOrigin } from "@/hooks/useOrigin";
import { buildVerificationUrl } from "@/lib/qr-links";

export function QrLiveStamp({ codigo }: { codigo: string }) {
  const origin = useOrigin();
  const url = buildVerificationUrl(codigo, origin);
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-border bg-muted/35 p-4">
      <div className="p-3 rounded-2xl bg-white border border-slate-200 shadow-xs">
        <QRCodeSVG value={url} size={132} level="M" includeMargin={false} />
      </div>
      <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-primary text-center break-all">
        {codigo}
      </span>
      <div className="flex flex-wrap items-center justify-center gap-2 w-full">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleCopy}
          className="h-8 rounded-xl text-xs font-semibold cursor-pointer flex-1"
        >
          {copied ? (
            <>
              <Check className="w-3.5 h-3.5 mr-1 text-emerald-500" aria-hidden="true" />
              Copiado
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5 mr-1" aria-hidden="true" />
              Copiar URL
            </>
          )}
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => window.print()}
          className="h-8 rounded-xl text-xs font-semibold cursor-pointer"
          aria-label="Imprimir certificado QR"
        >
          <Printer className="w-3.5 h-3.5" aria-hidden="true" />
        </Button>
      </div>
    </div>
  );
}

function extractQrCodeFromString(raw: string): string {
  let cleaned = raw.trim();
  if (cleaned.includes("/verificar/")) {
    const parts = cleaned.split("/verificar/");
    cleaned = parts[parts.length - 1].split("?")[0].split("#")[0];
  }
  return decodeURIComponent(cleaned).replace(/^#/, "").trim();
}

function QrSearchBarInner({
  initialValue = "",
  placeholder = "Verificar otro QR, serie o folio...",
  buttonLabel = "Consultar",
}: {
  initialValue?: string;
  placeholder?: string;
  buttonLabel?: string;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [code, setCode] = useState(initialValue);
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // Detección automática por parámetro en la URL (?qr=... o ?codigo=... o ?folio=...)
  useEffect(() => {
    if (!searchParams) return;
    const param =
      searchParams.get("qr") ||
      searchParams.get("codigo") ||
      searchParams.get("folio");
    if (param && param.trim()) {
      const parsed = extractQrCodeFromString(param);
      if (parsed) {
        router.push(`/verificar/${encodeURIComponent(parsed)}`);
      }
    }
  }, [searchParams, router]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = extractQrCodeFromString(code);
    if (!cleaned) return;
    router.push(`/verificar/${encodeURIComponent(cleaned)}`);
  };

  // Abrir cámara para escaneo en vivo
  const startCamera = async () => {
    setCameraError(null);
    setIsCameraOpen(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play();
      }

      // Si el navegador soporta BarcodeDetector nativo
      if ("BarcodeDetector" in window) {
        const detector = new (window as any).BarcodeDetector({
          formats: ["qr_code", "code_128", "code_39"],
        });

        const scanInterval = setInterval(async () => {
          if (!videoRef.current || !streamRef.current) {
            clearInterval(scanInterval);
            return;
          }
          try {
            const barcodes = await detector.detect(videoRef.current);
            if (barcodes.length > 0) {
              const detected = barcodes[0].rawValue;
              const extracted = extractQrCodeFromString(detected);
              if (extracted) {
                stopCamera();
                clearInterval(scanInterval);
                router.push(`/verificar/${encodeURIComponent(extracted)}`);
              }
            }
          } catch {
            // continuar escaneando cuadros
          }
        }, 400);
      }
    } catch (err) {
      console.warn("No se pudo iniciar la cámara:", err);
      setCameraError(
        "No se pudo acceder a la cámara. Revisa los permisos de tu navegador o sube una imagen del QR."
      );
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setIsCameraOpen(false);
    setCameraError(null);
  };

  // Procesar imagen subida
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      if ("BarcodeDetector" in window) {
        const detector = new (window as any).BarcodeDetector({
          formats: ["qr_code", "code_128", "code_39"],
        });
        const img = new Image();
        img.src = URL.createObjectURL(file);
        await img.decode();
        const barcodes = await detector.detect(img);
        if (barcodes.length > 0) {
          const extracted = extractQrCodeFromString(barcodes[0].rawValue);
          if (extracted) {
            router.push(`/verificar/${encodeURIComponent(extracted)}`);
            return;
          }
        }
      }

      // Si no se detectó código automáticamente en la imagen
      const manualCode = prompt(
        "Se cargó la imagen del QR. Si tu navegador no pudo leerlo automáticamente, ingresa el folio o serie del equipo:"
      );
      if (manualCode && manualCode.trim()) {
        router.push(`/verificar/${encodeURIComponent(extractQrCodeFromString(manualCode))}`);
      }
    } catch (err) {
      console.warn("Error leyendo imagen de QR:", err);
    }
  };

  return (
    <>
      <form onSubmit={handleSubmit} className="flex flex-wrap sm:flex-nowrap items-center gap-2 w-full">
        <div className="relative flex-1 min-w-[200px]">
          <QrCode
            className="w-4 h-4 text-primary absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder={placeholder}
            aria-label="Código QR, número de serie o folio"
            className="w-full h-10 sm:h-9 rounded-xl border border-input bg-background pl-9 pr-20 font-mono text-xs text-foreground outline-none focus:border-primary focus:ring-3 focus:ring-primary/15"
          />
          <div className="absolute right-1.5 top-1/2 -translate-y-1/2 flex items-center gap-1">
            <button
              type="button"
              onClick={startCamera}
              title="Escanear con cámara"
              className="p-1 rounded-lg text-muted-foreground hover:text-primary hover:bg-muted transition-colors cursor-pointer"
            >
              <Camera className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title="Subir foto del código QR"
              className="p-1 rounded-lg text-muted-foreground hover:text-primary hover:bg-muted transition-colors cursor-pointer"
            >
              <ImageIcon className="w-4 h-4" aria-hidden="true" />
            </button>
            <input
              type="file"
              ref={fileInputRef}
              accept="image/*"
              className="hidden"
              onChange={handleFileUpload}
            />
          </div>
        </div>

        <Button
          type="submit"
          size="sm"
          className="h-10 sm:h-9 px-4 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-semibold cursor-pointer shrink-0"
        >
          <Search className="w-3.5 h-3.5 mr-1" aria-hidden="true" />
          {buttonLabel}
        </Button>
      </form>

      {/* Modal Visor de Cámara para Escaneo QR */}
      {isCameraOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="relative w-full max-w-md rounded-2xl border border-border bg-card p-5 shadow-2xl text-center">
            <button
              type="button"
              onClick={stopCamera}
              className="absolute right-4 top-4 p-1 rounded-full text-muted-foreground hover:text-foreground hover:bg-muted cursor-pointer"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>

            <h3 className="text-base font-bold text-foreground mb-1">
              Escanear Código QR
            </h3>
            <p className="text-xs text-muted-foreground mb-4">
              Apunta la cámara de tu dispositivo hacia el código QR de tu orden o equipo.
            </p>

            {cameraError ? (
              <div className="p-4 rounded-xl bg-destructive/10 text-destructive text-xs font-medium mb-4">
                {cameraError}
              </div>
            ) : (
              <div className="relative aspect-square w-full rounded-xl overflow-hidden bg-black border border-border flex items-center justify-center">
                <video
                  ref={videoRef}
                  className="w-full h-full object-cover"
                  playsInline
                  muted
                />
                <div className="absolute inset-8 border-2 border-dashed border-primary/70 rounded-2xl pointer-events-none animate-pulse" />
              </div>
            )}

            <div className="mt-4 flex gap-2 justify-center">
              <Button
                variant="outline"
                size="sm"
                onClick={stopCamera}
                className="rounded-xl text-xs cursor-pointer"
              >
                Cerrar
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export function QrSearchBar(props: {
  initialValue?: string;
  placeholder?: string;
  buttonLabel?: string;
}) {
  return (
    <Suspense fallback={<div className="h-10 w-64 bg-muted/40 rounded-xl animate-pulse" />}>
      <QrSearchBarInner {...props} />
    </Suspense>
  );
}
