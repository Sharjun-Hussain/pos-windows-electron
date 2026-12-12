"use client";
import { useEffect, useMemo, useState } from "react";

/**
 * AnimatedCounter
 * Replicates the mechanical odometer wheel counter from RareUI:
 * - Digit wheels with 0-9 that roll smoothly using translateY
 * - Feathered edge gradient mask (fading in & out at top and bottom edges)
 * - Tabular numbers with fixed width, keeping marks & currency fixed
 * - Animates on mount (from 0 to value) and whenever value updates!
 */

const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

function DigitColumn({
  targetDigit,
  isVisible,
  animateOnMount = true,
  colIndex = 0,
}) {
  const targetNum = Number.parseInt(targetDigit, 10);
  const isValidNum = !Number.isNaN(targetNum);

  // If animateOnMount is true, start from an offset (e.g. 0 or rolled offset)
  // Even if targetNum is 0 (like in '400'), starting at an offset ensures all digits animate into place!
  const [displayedIndex, setDisplayedIndex] = useState(() => {
    if (!isValidNum) return 0;
    if (!animateOnMount) return targetNum;
    // Start at 0, or if target is 0, start at a different position so the digit rolls to 0
    return targetNum === 0 ? 5 : 0;
  });

  useEffect(() => {
    if (!isValidNum) return;
    // Stagger slightly by column index to give authentic cascade odometer effect
    const delay = Math.min(colIndex * 35, 200);
    const timeout = setTimeout(() => {
      setDisplayedIndex(targetNum);
    }, delay);

    return () => clearTimeout(timeout);
  }, [targetNum, isValidNum, colIndex]);

  if (!isValidNum) {
    return (
      <span
        className={`inline-block px-0.5 select-none transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
          isVisible
            ? "max-w-[1em] opacity-100"
            : "max-w-0 opacity-0 overflow-hidden"
        }`}
        data-slot="animated-counter-mark"
      >
        {targetDigit}
      </span>
    );
  }

  return (
    <span
      data-slot="animated-counter-digit"
      className={`relative inline-grid overflow-hidden align-middle select-none transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
        isVisible ? "max-w-[1.2ch] opacity-100" : "max-w-0 opacity-0"
      }`}
      style={{
        height: "1.35em",
        lineHeight: "1.35em",
        maskImage:
          "linear-gradient(to bottom, rgba(0,0,0,0) 0%, rgba(0,0,0,0.4) 15%, #000 28%, #000 72%, rgba(0,0,0,0.4) 85%, rgba(0,0,0,0) 100%)",
        WebkitMaskImage:
          "linear-gradient(to bottom, rgba(0,0,0,0) 0%, rgba(0,0,0,0.4) 15%, #000 28%, #000 72%, rgba(0,0,0,0.4) 85%, rgba(0,0,0,0) 100%)",
      }}
    >
      {/* Invisible spacer digit to preserve exact character bounding box */}
      <span aria-hidden="true" className="invisible [grid-area:1/1]">
        8
      </span>

      {/* Sliding wheel of numbers */}
      <span
        aria-hidden="true"
        className="absolute inset-x-0 top-0 flex flex-col transition-transform duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] font-semibold will-change-transform"
        style={{
          transform: `translateY(-${(isValidNum ? displayedIndex % 10 : 0) * 10}%)`,
        }}
      >
        {DIGITS.map((d) => (
          <span
            key={d}
            className="flex items-center justify-center"
            style={{ height: "1.35em" }}
          >
            {d}
          </span>
        ))}
      </span>
    </span>
  );
}

export function AnimatedCounter({
  value = 0,
  decimals = 2,
  prefix = "",
  suffix = "",
  className = "",
  animateOnMount = true,
}) {
  const numericVal =
    typeof value === "number" ? value : Number.parseFloat(value) || 0;

  // Format with standard localization separators
  const formattedString = useMemo(() => {
    return numericVal.toLocaleString(undefined, {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    });
  }, [numericVal, decimals]);

  // Track position from right-to-left anchored around the decimal point
  const charactersWithMeta = useMemo(() => {
    const chars = formattedString.split("");
    const dotIndex = chars.indexOf(".");

    return chars.map((char, index) => {
      let placeKey = "";
      if (dotIndex !== -1) {
        if (index > dotIndex) {
          placeKey = `dec-${index - dotIndex}`;
        } else if (index === dotIndex) {
          placeKey = "dot";
        } else {
          placeKey = `int-${dotIndex - index}`;
        }
      } else {
        placeKey = `int-${chars.length - index}`;
      }

      return {
        char,
        placeKey,
      };
    });
  }, [formattedString]);

  return (
    <span
      data-slot="animated-counter"
      className={`inline-flex items-center tabular-nums tracking-tight font-sans ${className}`}
    >
      {prefix && <span className="mr-1 shrink-0 font-sans">{prefix}</span>}
      <span className="sr-only">{formattedString}</span>
      <span aria-hidden="true" className="inline-flex items-center font-sans">
        {charactersWithMeta.map((item, index) => (
          <DigitColumn
            key={item.placeKey}
            targetDigit={item.char}
            isVisible={true}
            animateOnMount={animateOnMount}
            colIndex={index}
          />
        ))}
      </span>
      {suffix && <span className="ml-1 shrink-0 font-sans">{suffix}</span>}
    </span>
  );
}
