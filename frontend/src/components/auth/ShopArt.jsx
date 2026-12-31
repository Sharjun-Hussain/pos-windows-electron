"use client";

import { memo } from "react";

/* The same shop drawings as the CoDesk website (components/ShopArt.jsx there).
   Each one stands on a 160 x 150 plot; `.w` is a window. */
export const SHOPS = {
  restaurant: (
    <>
      <path fill="#8d2a14" d="M118 4h16v36h-16z" />
      <g className="smoke" fill="#f3e6df">
        <circle cx="126" cy="-3" r="7" />
        <circle cx="126" cy="-3" r="7" />
        <circle cx="126" cy="-3" r="7" />
      </g>
      <path className="wall" fill="#e8502a" d="M12 44h136v106H12z" />
      <path fill="#8d2a14" d="M4 46l16-24h120l16 24z" />
      <circle cx="80" cy="32" r="19" fill="#fff" />
      <path stroke="#e8502a" strokeWidth="3" d="M66 20v8q0 5 5 5t5-5v-8M71 20v25M90 45V20q-6 4-6 14h6" fill="none" />
      <path className="w" d="M24 62h66v50H24z" />
      <path fill="#6b1d0c" d="M102 82h34v68h-34z" />
    </>
  ),
  hardware: (
    <>
      <path className="wall" fill="#f2b705" d="M12 40h136v110H12z" />
      <path fill="#150e33" d="M6 24h148v24H6z" />
      <path fill="#ffd640" d="M58 33h34v7H58zM88 28h14v17H88z" />
      <path className="w" d="M22 60h56v44H22z" />
      <path fill="#7a5a00" d="M92 72h44v78H92z" />
      <path fill="#9c7400" d="M92 82h44v4H92zM92 96h44v4H92z" />
    </>
  ),
  clothing: (
    <>
      <path className="wall" fill="#8a45ff" d="M14 26h132v124H14z" />
      <path fill="#fff" d="M8 40h144l-7 18H15z" />
      <path fill="#c9a6ff" d="M36 40h22l-2 18H34zM80 40h22l2 18H80zM124 40h28l-7 18h-17z" />
      <path stroke="#ff9bd2" strokeWidth="5" fill="none" d="M74 0c0-9 13-8 12 0 0 4-6 4-6 9L54 23h52L80 9" />
      <path className="w" d="M24 70h72v56H24z" />
      <path fill="#3d1391" d="M106 78h30v72h-30z" />
    </>
  ),
  bakery: (
    <>
      <path className="wall" fill="#f5c48a" d="M12 44h136v106H12z" />
      <path fill="#a85413" d="M4 48C10 16 150 16 156 48z" />
      <path fill="#ffe3bd" d="M52 40c0-20 56-20 56 0z" />
      <path stroke="#a85413" strokeWidth="4" d="M68 29l4 8M80 26v10M92 29l-4 8" />
      <path className="w" d="M22 66h70v44H22z" />
      <path fill="#8a4310" d="M22 110h70v8H22zM104 80h32v70h-32z" />
    </>
  ),
  electronics: (
    <>
      <path className="wall" fill="#1f7ae0" d="M16 22h128v128H16z" />
      <path fill="#0b3a75" d="M10 14h140v26H10z" />
      <path fill="#7df5c8" d="M84 16l-14 13h9l-4 9 15-13h-9z" />
      <path className="w" d="M26 52h70v58H26z" />
      <path fill="#0b3a75" d="M106 70h28v80h-28z" />
    </>
  ),
  parts: (
    <>
      <path className="wall" fill="#6b7694" d="M8 40h144v110H8z" />
      <path fill="#e0245e" d="M8 30h144v18H8z" />
      <circle cx="80" cy="34" r="22" fill="#150e33" />
      <circle cx="80" cy="34" r="10" fill="#dfe4f3" />
      <path className="w" d="M18 66h54v40H18z" />
      <path fill="#343c52" d="M84 74h58v76H84z" />
      <path fill="#4a546f" d="M84 84h58v4H84zM84 98h58v4H84z" />
    </>
  ),
  furniture: (
    <>
      <path className="wall" fill="#a8683d" d="M10 52h140v98H10z" />
      <path fill="#5c3319" d="M2 54L80 14l78 40z" />
      <path fill="#ffd640" d="M66 32h28v6H66zM68 38h4v10h-4zM88 38h4v10h-4z" />
      <path className="w" d="M20 66h80v62H20z" />
      <path fill="#4a2712" d="M110 80h30v70h-30z" />
      <g className="stock">
        <path fill="#17a2b8" d="M34 100h52v14H34z" />
        <path fill="#0e7383" d="M28 106h10v20H28zM82 106h10v20H82zM38 114h44v10H38z" />
      </g>
    </>
  ),
  pharmacy: (
    <>
      <path className="wall" fill="#1fa37b" d="M20 40h120v110H20z" />
      <path fill="#fff" d="M10 34h140v16H10z" />
      <circle cx="80" cy="22" r="20" fill="#fff" />
      <path fill="#e0245e" d="M75 10h10v7h7v10h-7v7H75v-7h-7V17h7z" />
      <path className="w" d="M32 64h42v44H32zM86 64h42v22H86z" />
      <path fill="#0c5c44" d="M88 98h38v52H88z" />
    </>
  ),
  manufacturing: (
    <>
      <path fill="#8b93c9" d="M112 10h16v60h-16z" />
      <g className="smoke" fill="#d7daf5">
        <circle cx="120" cy="2" r="7" />
        <circle cx="120" cy="2" r="7" />
        <circle cx="120" cy="2" r="7" />
      </g>
      <path className="wall" fill="#4c5bd4" d="M12 150V74l34-24v24l34-24v24l34-24v24h34v76z" />
      <path className="w" d="M26 90h24v18H26zM60 90h24v18H60zM94 90h24v18H94z" />
      <path fill="#2a338a" d="M56 120h48v30H56z" />
    </>
  ),
  distribution: (
    <>
      <path className="wall" fill="#ef7d22" d="M8 52l72-26 72 26v98H8z" />
      <path className="w" d="M58 46h44v14H58z" />
      <path fill="#8f430a" d="M22 80h50v70H22zM88 80h50v70H88z" />
      <path fill="#b9601c" d="M22 90h50v4H22zM22 104h50v4H22zM88 90h50v4H88z" />
      <path className="stock" fill="#ffd9a8" d="M96 128h16v22H96zM114 134h16v16h-16z" />
    </>
  ),
  grocery: (
    <>
      <path className="wall" fill="#d92b6a" d="M12 34h136v116H12z" />
      <path fill="#ffd640" d="M34 12h92v24H34z" />
      <path fill="#150e33" d="M48 21h64v6H48z" />
      <path fill="#fff" d="M4 52h152l-8 24H12z" />
      <path fill="#ff7aa8" d="M23 52h19l-4 24H20zM61 52h19v24H61zM99 52h19l2 24h-19zM137 52h19l-8 24h-9z" />
      <path className="w" d="M22 88h62v40H22z" />
      <path fill="#7d0f38" d="M98 88h38v62H98z" />
    </>
  ),
  wholesale: (
    <>
      <path className="wall" fill="#17a2b8" d="M6 58C40 30 120 30 154 58v92H6z" />
      <path className="w" d="M20 68h32v18H20zM64 68h32v18H64zM108 68h32v18h-32z" />
      <path fill="#0b5a68" d="M36 98h88v52H36z" />
      <path className="stock" fill="#ffd640" d="M44 128h22v22H44zM68 128h22v22H68zM56 105h22v22H56z" />
    </>
  ),
};

export const ShopArt = memo(function ShopArt({ id, children }) {
  return (
    <svg viewBox="0 -14 160 164" aria-hidden="true">
      {SHOPS[id] || SHOPS.grocery}
      {children}
    </svg>
  );
});
