"use client";

import { useRef } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";

interface OtpPinInputProps {
  length?: 4 | 6;
  value: string;
  onChange: (next: string) => void;
  status?: "idle" | "success" | "error";
  disabled?: boolean;
  ariaLabel?: string;
  idPrefix?: string;
}

/**
 * Segmented OTP / PIN code input (21st.dev Caliper OTP Input pattern).
 * Auto-advances on typing, backspaces cleanly, accepts paste, arrow-key navigates,
 * highlights success in emerald, and shakes smoothly on validation error.
 */
export function OtpPinInput({
  length = 6,
  value,
  onChange,
  status = "idle",
  disabled = false,
  ariaLabel = "Código numérico de verificación",
  idPrefix = "otp-cell",
}: OtpPinInputProps) {
  const inputsRef = useRef<Array<HTMLInputElement | null>>([]);
  const reduceMotion = useReducedMotion();

  const digits = Array.from({ length }, (_, idx) => value[idx] || "");

  const updateAt = (index: number, raw: string) => {
    const clean = raw.replace(/\D/g, "");
    if (!clean) {
      const next = [...digits];
      next[index] = "";
      onChange(next.join(""));
      return;
    }

    // Pegado o autocompletado de varios dígitos
    if (clean.length > 1) {
      const next = [...digits];
      for (let offset = 0; offset < clean.length && index + offset < length; offset++) {
        next[index + offset] = clean[offset];
      }
      onChange(next.join("").slice(0, length));
      const focusIdx = Math.min(length - 1, index + clean.length);
      inputsRef.current[focusIdx]?.focus();
      return;
    }

    const next = [...digits];
    next[index] = clean;
    onChange(next.join(""));
    if (index < length - 1) {
      inputsRef.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace") {
      if (digits[index]) {
        const next = [...digits];
        next[index] = "";
        onChange(next.join(""));
      } else if (index > 0) {
        const next = [...digits];
        next[index - 1] = "";
        onChange(next.join(""));
        inputsRef.current[index - 1]?.focus();
      }
      e.preventDefault();
    } else if (e.key === "ArrowLeft" && index > 0) {
      e.preventDefault();
      inputsRef.current[index - 1]?.focus();
    } else if (e.key === "ArrowRight" && index < length - 1) {
      e.preventDefault();
      inputsRef.current[index + 1]?.focus();
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, length);
    if (!pasted) return;
    onChange(pasted);
    const focusIdx = Math.min(length - 1, pasted.length - 1);
    inputsRef.current[Math.max(0, focusIdx)]?.focus();
  };

  return (
    <motion.div
      role="group"
      aria-label={ariaLabel}
      animate={
        status === "error" && !reduceMotion
          ? { x: [0, -7, 7, -5, 5, 0] }
          : { x: 0 }
      }
      transition={{ duration: 0.35 }}
      className="flex items-center justify-center gap-2 sm:gap-2.5"
    >
      {digits.map((digit, idx) => (
        <div key={idx} className="flex items-center gap-2 sm:gap-2.5">
          <input
            ref={(el) => {
              inputsRef.current[idx] = el;
            }}
            id={`${idPrefix}-${idx}`}
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            autoComplete={idx === 0 ? "one-time-code" : "off"}
            maxLength={length}
            disabled={disabled}
            value={digit}
            aria-label={`Dígito ${idx + 1} de ${length}`}
            onChange={(e) => updateAt(idx, e.target.value)}
            onKeyDown={(e) => handleKeyDown(idx, e)}
            onPaste={handlePaste}
            onFocus={(e) => e.currentTarget.select()}
            className={cn(
              "size-11 sm:size-12 rounded-xl border text-center font-mono text-lg font-bold tabular-nums outline-none transition-all",
              status === "success"
                ? "border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 ring-2 ring-emerald-500/20"
                : status === "error"
                  ? "border-destructive bg-destructive/8 text-destructive ring-2 ring-destructive/20"
                  : digit
                    ? "border-primary/60 bg-primary/5 text-foreground focus:border-primary focus:ring-3 focus:ring-primary/20"
                    : "border-input bg-background text-foreground focus:border-primary focus:ring-3 focus:ring-primary/20"
            )}
          />
          {length === 6 && idx === 2 && (
            <span className="text-muted-foreground font-mono font-bold select-none" aria-hidden="true">
              –
            </span>
          )}
        </div>
      ))}
    </motion.div>
  );
}
