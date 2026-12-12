"use client";

import React, { useRef, useEffect, useCallback } from "react";

/**
 * AutoFitText dynamically scales down the font-size of single-line text
 * (such as currency numbers or statistics) so that it NEVER wraps or truncates,
 * fitting cleanly within its container without ellipsis.
 */
export function AutoFitText({
  children,
  maxFontSize = 24,
  minFontSize = 11,
  className = "",
  containerClassName = "",
}) {
  const containerRef = useRef(null);
  const textRef = useRef(null);

  const adjustFontSize = useCallback(() => {
    if (typeof window === "undefined") return;
    const container = containerRef.current;
    const text = textRef.current;
    if (!container || !text) return;

    // Temporarily reset to maxFontSize to measure natural unconstrained width
    text.style.fontSize = `${maxFontSize}px`;
    const availableWidth = container.clientWidth;
    const contentWidth = text.scrollWidth;

    if (availableWidth > 0 && contentWidth > 0) {
      if (contentWidth > availableWidth) {
        // Calculate the ratio needed to fit with a 2px safety buffer
        const ratio = (availableWidth - 2) / contentWidth;
        const targetSize = Math.max(minFontSize, Math.floor(maxFontSize * ratio));
        text.style.fontSize = `${targetSize}px`;
      } else {
        text.style.fontSize = `${maxFontSize}px`;
      }
    }
  }, [maxFontSize, minFontSize]);

  useEffect(() => {
    adjustFontSize();

    // Re-adjust if web fonts finish loading
    if (typeof document !== "undefined" && document.fonts?.ready) {
      document.fonts.ready.then(() => adjustFontSize()).catch(() => {});
    }

    const container = containerRef.current;
    if (!container || typeof ResizeObserver === "undefined") return;

    let rafId = null;
    const ro = new ResizeObserver(() => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(adjustFontSize);
    });
    ro.observe(container);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [children, adjustFontSize]);

  return (
    <div
      ref={containerRef}
      className={`w-full min-w-0 overflow-hidden flex items-baseline ${containerClassName}`}
    >
      <span
        ref={textRef}
        style={{ fontSize: `${maxFontSize}px` }}
        className={`inline-block font-bold text-foreground tabular-nums tracking-tight whitespace-nowrap leading-tight ${className}`}
      >
        {children ?? ""}
      </span>
    </div>
  );
}

export default AutoFitText;

