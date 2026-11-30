"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const MIN_THUMB_PX = 36;
const RAIL_PAD_PX = 6;

export default function CustomScrollbar() {
  const pathname = usePathname();
  const [metrics, setMetrics] = useState({
    canScroll: false,
    railTop: 0,
    railHeight: 0,
    thumbHeight: MIN_THUMB_PX,
    thumbTop: 0,
  });
  const [scrolling, setScrolling] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [dragging, setDragging] = useState(false);

  const targetRef = useRef<HTMLElement | Window | null>(null);
  const hideTimerRef = useRef<number | null>(null);
  const dragStartRef = useRef<{
    pointerY: number;
    startScrollTop: number;
  } | null>(null);

  const resolveScrollTarget = useCallback((): HTMLElement | Window => {
    if (typeof document === "undefined") return window;
    const customRoot = document.querySelector<HTMLElement>('[data-scroll-root="true"]');
    if (customRoot) return customRoot;
    return window;
  }, []);

  const readScrollValues = useCallback((target: HTMLElement | Window) => {
    if (target instanceof Window) {
      const doc = document.documentElement;
      return {
        scrollTop: window.scrollY || doc.scrollTop || 0,
        scrollHeight: doc.scrollHeight,
        clientHeight: window.innerHeight,
        railTop: 0,
        railHeight: window.innerHeight,
      };
    }
    const rect = target.getBoundingClientRect();
    return {
      scrollTop: target.scrollTop,
      scrollHeight: target.scrollHeight,
      clientHeight: target.clientHeight,
      railTop: Math.max(0, rect.top),
      railHeight: Math.max(0, rect.height),
    };
  }, []);

  const updateMetrics = useCallback(() => {
    if (typeof window === "undefined") return;
    const target = resolveScrollTarget();
    targetRef.current = target;

    const { scrollTop, scrollHeight, clientHeight, railTop, railHeight } =
      readScrollValues(target);

    const maxScroll = scrollHeight - clientHeight;
    if (maxScroll <= 4 || railHeight <= 40) {
      setMetrics((prev) =>
        prev.canScroll ? { ...prev, canScroll: false } : prev
      );
      return;
    }

    const usableTrack = Math.max(40, railHeight - RAIL_PAD_PX * 2);
    const ratio = clientHeight / scrollHeight;
    const thumbHeight = Math.max(
      MIN_THUMB_PX,
      Math.min(usableTrack - 8, Math.round(usableTrack * ratio))
    );
    const maxThumbOffset = usableTrack - thumbHeight;
    const progress = Math.min(1, Math.max(0, scrollTop / maxScroll));
    const thumbTop = RAIL_PAD_PX + progress * maxThumbOffset;

    setMetrics({
      canScroll: true,
      railTop,
      railHeight,
      thumbHeight,
      thumbTop,
    });
  }, [readScrollValues, resolveScrollTarget]);

  const pulseVisible = useCallback(() => {
    setScrolling(true);
    if (hideTimerRef.current) {
      window.clearTimeout(hideTimerRef.current);
    }
    hideTimerRef.current = window.setTimeout(() => {
      setScrolling(false);
    }, 1100);
  }, []);

  useEffect(() => {
    let rafId = 0;
    const onScrollOrResize = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        updateMetrics();
        pulseVisible();
      });
    };

    // Inicializar al cambiar de ruta
    const initTimer = window.setTimeout(() => {
      updateMetrics();
    }, 40);

    const customRoot = document.querySelector<HTMLElement>('[data-scroll-root="true"]');
    const activeTarget: HTMLElement | Window = customRoot ?? window;
    targetRef.current = activeTarget;

    activeTarget.addEventListener("scroll", onScrollOrResize, { passive: true });
    window.addEventListener("resize", onScrollOrResize, { passive: true });

    const resizeObserver = new ResizeObserver(() => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(updateMetrics);
    });

    if (customRoot) {
      resizeObserver.observe(customRoot);
      if (customRoot.firstElementChild) {
        resizeObserver.observe(customRoot.firstElementChild);
      }
    } else if (document.body) {
      resizeObserver.observe(document.body);
    }

    return () => {
      window.clearTimeout(initTimer);
      cancelAnimationFrame(rafId);
      activeTarget.removeEventListener("scroll", onScrollOrResize);
      window.removeEventListener("resize", onScrollOrResize);
      resizeObserver.disconnect();
      if (hideTimerRef.current) {
        window.clearTimeout(hideTimerRef.current);
      }
    };
  }, [pathname, updateMetrics, pulseVisible]);

  const scrollToOffset = (nextScrollTop: number, smooth = false) => {
    const target = targetRef.current ?? resolveScrollTarget();
    if (target instanceof Window) {
      window.scrollTo({
        top: nextScrollTop,
        behavior: smooth ? "smooth" : "auto",
      });
    } else {
      target.scrollTo({
        top: nextScrollTop,
        behavior: smooth ? "smooth" : "auto",
      });
    }
  };

  const handleTrackClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (dragging) return;
    const target = targetRef.current ?? resolveScrollTarget();
    const { scrollHeight, clientHeight, railTop, railHeight } =
      readScrollValues(target);
    const maxScroll = scrollHeight - clientHeight;
    if (maxScroll <= 0) return;

    const clickY = e.clientY - railTop - RAIL_PAD_PX - metrics.thumbHeight / 2;
    const usableTrack = Math.max(1, railHeight - RAIL_PAD_PX * 2 - metrics.thumbHeight);
    const ratio = Math.min(1, Math.max(0, clickY / usableTrack));
    scrollToOffset(ratio * maxScroll, true);
  };

  const handleThumbPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.preventDefault();
    const target = targetRef.current ?? resolveScrollTarget();
    const { scrollTop } = readScrollValues(target);

    dragStartRef.current = {
      pointerY: e.clientY,
      startScrollTop: scrollTop,
    };
    setDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleThumbPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging || !dragStartRef.current) return;
    const target = targetRef.current ?? resolveScrollTarget();
    const { scrollHeight, clientHeight, railHeight } = readScrollValues(target);
    const maxScroll = scrollHeight - clientHeight;
    if (maxScroll <= 0) return;

    const usableTrack = Math.max(1, railHeight - RAIL_PAD_PX * 2 - metrics.thumbHeight);
    const deltaY = e.clientY - dragStartRef.current.pointerY;
    const scrollDelta = (deltaY / usableTrack) * maxScroll;
    scrollToOffset(
      Math.min(maxScroll, Math.max(0, dragStartRef.current.startScrollTop + scrollDelta)),
      false
    );
  };

  const handleThumbPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging) return;
    setDragging(false);
    dragStartRef.current = null;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore if already released
    }
    pulseVisible();
  };

  if (!metrics.canScroll) return null;

  const isActive = scrolling || hovered || dragging;

  return (
    <div
      aria-hidden="true"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onClick={handleTrackClick}
      style={{
        top: `${metrics.railTop}px`,
        height: `${metrics.railHeight}px`,
      }}
      className={cn(
        "fixed right-0 z-[90] w-3 sm:w-3.5 select-none transition-opacity duration-250",
        "pointer-events-none sm:pointer-events-auto print:hidden",
        isActive ? "opacity-100" : "opacity-0 sm:opacity-30"
      )}
    >
      {/* Guía sutil de riel visible únicamente al interactuar */}
      <div
        className={cn(
          "absolute right-[3px] top-1.5 bottom-1.5 rounded-full transition-all duration-200",
          hovered || dragging
            ? "w-[7px] bg-foreground/[0.06] dark:bg-white/[0.06]"
            : "w-[4px] bg-transparent"
        )}
      />

      {/* Píldora deslizante profesional */}
      <div
        onPointerDown={handleThumbPointerDown}
        onPointerMove={handleThumbPointerMove}
        onPointerUp={handleThumbPointerUp}
        onPointerCancel={handleThumbPointerUp}
        style={{
          height: `${metrics.thumbHeight}px`,
          transform: `translate3d(0, ${metrics.thumbTop}px, 0)`,
        }}
        className={cn(
          "absolute right-[3px] top-0 rounded-full transition-[width,background-color,box-shadow] duration-150 will-change-transform cursor-grab active:cursor-grabbing",
          hovered || dragging
            ? "w-[7px] bg-primary/85 shadow-[0_0_10px_rgba(37,99,235,0.35)]"
            : "w-[3.5px] sm:w-[4px] bg-foreground/30 dark:bg-foreground/35"
        )}
      />
    </div>
  );
}
