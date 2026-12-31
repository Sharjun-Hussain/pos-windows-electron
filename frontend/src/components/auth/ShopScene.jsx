"use client";

import { useEffect, useRef } from "react";
import { ShopArt } from "./ShopArt";

/* Where the shutter starts on each drawing, so it hangs under the roof. */
const SHUTTER_TOP = {
  electronics: 50,
  clothing: 66,
  grocery: 78,
  pharmacy: 60,
  hardware: 58,
  furniture: 64,
  bakery: 62,
  restaurant: 60,
  parts: 60,
  manufacturing: 80,
  distribution: 66,
  wholesale: 62,
};

const SKY = ["#130c2e", "#1f1450", "#2f1c7c", "#4322b0"];
const BULBS = Array.from({ length: 12 }, (_, i) => {
  const t = (i + 0.5) / 12;
  return [
    Math.round(t * 600),
    Math.round(18 + Math.sin(t * Math.PI * 3) ** 2 * 34),
  ];
});
const WIRE = `M${BULBS.map((p) => p.join(" ")).join("L")}`;

function Shutter({ shop }) {
  const top = SHUTTER_TOP[shop] || 62;
  let slats = "";
  for (let y = top + 8; y < 150; y += 9) slats += `M12 ${y}h136`;
  return (
    <g className="au-shutter">
      <path fill="#cfc8e6" d={`M12 ${top}h136v${150 - top}H12z`} />
      <path stroke="#a79dcb" strokeWidth="2.5" d={slats} />
      <path fill="#5b4aa3" d="M12 144h136v6H12zM70 138h20v6H70z" />
    </g>
  );
}

/**
 * The shop beside the form. It opens as the person moves through the steps.
 * progress: 0 to 1 through the form. open: finished. lights: 0 to 12 bulbs.
 */
export default function ShopScene({
  shop = "bakery",
  progress = 0,
  open = false,
  lights = 0,
  headline,
}) {
  const plot = useRef(null);
  const last = useRef({ shop, open });

  useEffect(() => {
    const before = last.current;
    last.current = { shop, open };
    const svg = plot.current?.querySelector("svg");
    if (
      !svg?.animate ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    if (before.shop !== shop) {
      svg.animate([{ transform: "scale(.6)" }, { transform: "none" }], {
        duration: 550,
        easing: "cubic-bezier(.34,1.5,.5,1)",
      });
    }
    if (open && !before.open) {
      svg.animate(
        [
          { transform: "none" },
          { transform: "scale(1.06,.92)" },
          { transform: "scale(.96,1.08) translateY(-4%)" },
          { transform: "none" },
        ],
        { duration: 700, delay: 350, easing: "ease-out" },
      );
    }
  }, [shop, open]);

  return (
    <div
      className={`au-scene${open ? " is-open" : ""}`}
      style={{
        "--p": open ? 1 : progress * 0.62,
        "--sky": open
          ? "#6a2ff0"
          : SKY[Math.min(3, Math.round(progress * 3))],
      }}
      aria-hidden="true"
    >
      <p className="au-headline">
        <span key={headline}>{headline}</span>
      </p>
      <div className="au-sun" />
      <div className="au-moon" />
      <svg className="au-bulbs"
        viewBox="0 0 600 70"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path d={WIRE} fill="none" stroke="#7a6bb8" strokeWidth="2" />
        {BULBS.map(([x, y], i) => (
          <ellipse
            key={x}
            className={open || i < lights ? "is-lit" : ""}
            cx={x}
            cy={y + 7}
            rx="7"
            ry="8"
          />
        ))}
      </svg>
      <div className="au-plot" ref={plot}>
        <ShopArt id={shop}>
          <Shutter shop={shop} />
        </ShopArt>
      </div>
      <div className="au-sign">
        <div>
          <b>Closed</b>
          <b>Open</b>
        </div>
      </div>
    </div>
  );
}
