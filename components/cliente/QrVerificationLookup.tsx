"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { QRCodeSVG } from "qrcode.react";
import { Check, Copy, Printer, QrCode, Search } from "lucide-react";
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

export function QrSearchBar({
  initialValue = "",
  placeholder = "Verificar otro QR, serie o folio...",
  buttonLabel = "Validar",
}: {
  initialValue?: string;
  placeholder?: string;
  buttonLabel?: string;
}) {
  const router = useRouter();
  const [code, setCode] = useState(initialValue);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = code.trim();
    if (!cleaned) return;
    router.push(`/verificar/${encodeURIComponent(cleaned)}`);
  };

  return (
    <form onSubmit={handleSubmit} className="flex items-center gap-2 w-full sm:w-auto">
      <div className="relative flex-1 sm:w-72">
        <QrCode
          className="w-4 h-4 text-primary absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
          aria-hidden="true"
        />
        <input
          value={code}
          onChange={(e) => setCode(e.target.value)}
          placeholder={placeholder}
          aria-label="Código QR, número de serie o folio"
          className="w-full h-10 sm:h-9 rounded-xl border border-input bg-background pl-9 pr-3 font-mono text-xs text-foreground outline-none focus:border-primary focus:ring-3 focus:ring-primary/15"
        />
      </div>
      <Button
        type="submit"
        size="sm"
        className="h-10 sm:h-9 px-3.5 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-semibold cursor-pointer shrink-0"
      >
        <Search className="w-3.5 h-3.5 mr-1" aria-hidden="true" />
        {buttonLabel}
      </Button>
    </form>
  );
}
