"use client";

import { useEffect, useRef } from "react";
import { animate, useReducedMotion } from "framer-motion";

interface NumberTickerProps {
  value: string;
  className?: string;
}

/**
 * Animated number / currency ticker inspired by 21st.dev (Number Ticker, id: 21513 / 21515).
 * Parses optional prefix (e.g. "$"), formatted number, and suffix (e.g. "%", "/5")
 * and smoothly tweens via DOM ref off React's render loop.
 */
export function NumberTicker({ value, className }: NumberTickerProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const match = value.match(/^([^0-9-]*)(-?\d[\d,]*(?:\.\d+)?)(.*)$/);
    if (!match || reduceMotion) {
      el.textContent = value;
      return;
    }

    const [, prefix, rawNum, suffix] = match;
    const target = parseFloat(rawNum.replace(/,/g, ""));
    if (isNaN(target)) {
      el.textContent = value;
      return;
    }

    const decimalPart = rawNum.split(".")[1];
    const decimals = decimalPart ? decimalPart.length : 0;
    const useGrouping = rawNum.includes(",") || Math.abs(target) >= 1000;

    const controls = animate(0, target, {
      duration: 0.7,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (latest) => {
        const formatted = latest.toLocaleString("es-MX", {
          minimumFractionDigits: decimals,
          maximumFractionDigits: decimals,
          useGrouping,
        });
        el.textContent = `${prefix}${formatted}${suffix}`;
      },
      onComplete: () => {
        el.textContent = value;
      },
    });

    return () => controls.stop();
  }, [value, reduceMotion]);

  return (
    <span ref={ref} className={className}>
      {value}
    </span>
  );
}
