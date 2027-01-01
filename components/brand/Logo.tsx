"use client";

import { clsx } from "clsx";

/** Infinity-loop + alpha mark drawn with brand gradients. Compact, crisp at small sizes. */
export function LogoMark({ size = 34, className }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      className={clsx("shrink-0", className)}
      aria-label="Loop Alpha mark"
      role="img"
    >
      <defs>
        <linearGradient id="la-turq" x1="4" y1="24" x2="24" y2="40" gradientUnits="userSpaceOnUse">
          <stop stopColor="#35D6D0" />
          <stop offset="1" stopColor="#12C7C4" />
        </linearGradient>
        <linearGradient id="la-lime" x1="24" y1="6" x2="44" y2="34" gradientUnits="userSpaceOnUse">
          <stop stopColor="#A8E600" />
          <stop offset="1" stopColor="#38B84A" />
        </linearGradient>
        <linearGradient id="la-leaf" x1="30" y1="4" x2="44" y2="16" gradientUnits="userSpaceOnUse">
          <stop stopColor="#38B84A" />
          <stop offset="1" stopColor="#A8E600" />
        </linearGradient>
      </defs>
      {/* left loop */}
      <path
        d="M14 34c4.5 0 6.8-3.1 8.6-7C25.4 21 28.2 14 33.6 14 38.5 14 42 18.7 42 24s-3.5 10-8.4 10c-6 0-9.3-6.6-12.2-13.4C19.4 16.2 17 14 13.6 14 7.1 14 6 34.1 14 34Z"
        stroke="url(#la-turq)"
        strokeWidth="4.4"
        strokeLinecap="round"
      />
      {/* alpha */}
      <path
        d="M27 30.5C29.5 25 32 17.5 36.5 17.5c3.4 0 6 2.9 6 6.5s-2.6 6.5-6 6.5c-4.2 0-7.4-5.5-10.2-10.5"
        stroke="url(#la-lime)"
        strokeWidth="4.4"
        strokeLinecap="round"
        opacity="0.95"
      />
      {/* leaf */}
      <path
        d="M27.5 13.5c3.4-.4 6.8 1 8.6 3.2-2.4 2.4-6.6 3-9.4 1.4-.6-.4-1-1.2-.8-2 0 0 .6-2.4 1.6-2.6Z"
        fill="url(#la-leaf)"
      />
    </svg>
  );
}

/** Wordmark: "Loopα" styled tight, like the brand lockup. */
export function Wordmark({ dark = false }: { dark?: boolean }) {
  return (
    <span
      className={clsx("font-heading font-bold tracking-tight leading-none select-none")}
      style={{ fontSize: "1.32rem", color: dark ? "#F8FCFB" : "#064E50" }}
    >
      Loop
      <span style={{ color: dark ? "#A8E600" : "#12C7C4" }}>α</span>
    </span>
  );
}

export function LogoLockup({ dark = false, tagline = true }: { dark?: boolean; tagline?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <LogoMark size={36} />
      <div className="leading-tight">
        <Wordmark dark={dark} />
        {tagline && (
          <div
            className={clsx("text-[9.5px] font-medium tracking-wide mt-0.5")}
            style={{ color: dark ? "rgba(248,252,251,.72)" : "rgba(6,78,80,.62)" }}
          >
            Circular Economy &amp; Sustainability Intelligence
          </div>
        )}
      </div>
    </div>
  );
}
