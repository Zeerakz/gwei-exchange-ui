"use client";

import { useEffect, useMemo, useState } from "react";

type AppLoaderProps = {
  /** tampilkan/ sembunyikan komponen */
  visible?: boolean;
  /** ukuran SVG utama */
  size?: number;
  /** kelas backdrop (khusus overlay) */
  backdropClassName?: string;
  /** dipanggil saat loader menyembunyikan diri */
  onHidden?: () => void;
  /** durasi satu siklus tukar (detik) */
  durationSec?: number;
  /** "overlay" = fullscreen, "inline" = di dalam kontainer/card */
  variant?: "overlay" | "inline";
  /** kelas tambahan untuk wrapper (berguna untuk inline) */
  className?: string;
  /** untuk overlay: sembunyikan otomatis ketika window 'load' */
  autoHideOnWindowLoad?: boolean;
};

export default function AppLoader({
  visible = true,
  size,
  backdropClassName = "bg-card2",
  onHidden,
  durationSec = 1.8,
  variant = "overlay",
  className,
  autoHideOnWindowLoad,
}: AppLoaderProps) {
  const isOverlay = variant === "overlay";
  const [open, setOpen] = useState(visible);

  // default size: overlay 88, inline 64 (bisa di-override lewat prop size)
  const actualSize = useMemo(() => size ?? (isOverlay ? 88 : 64), [size, isOverlay]);

  // default autoHide: true untuk overlay, false untuk inline (kamu kontrol sendiri via "visible")
  const shouldAutoHide = useMemo(
    () => (autoHideOnWindowLoad ?? isOverlay),
    [autoHideOnWindowLoad, isOverlay]
  );

  useEffect(() => setOpen(visible), [visible]);

  useEffect(() => {
    if (!open || !shouldAutoHide) return;

    const hide = () => {
      setTimeout(() => {
        setOpen(false);
        onHidden?.();
      }, 150);
    };

    if (document.readyState === "complete") hide();
    else window.addEventListener("load", hide, { once: true });

    return () => window.removeEventListener("load", hide);
  }, [open, shouldAutoHide, onHidden]);

  if (!open) return null;

  const Content = (
    <>
      {/* Bungkus untuk sinkronisasi var(--dur) ke SVG & teks */}
      <div
        className="flex flex-col items-center text-center select-none"
        style={{ ["--dur" as any]: `${durationSec}s` }}
      >
        <svg
          role="img"
          aria-label="Loading"
          width={actualSize}
          height={actualSize}
          viewBox="0 0 1121 889"
          xmlns="http://www.w3.org/2000/svg"
        >
          <title>Loading</title>

          <style>
            {`
              /* Geser kiri–kanan */
              @keyframes moveLeft {
                0%, 100% { transform: translateX(0); }
                50%     { transform: translateX(-25%); }
              }
              @keyframes moveRight {
                0%, 100% { transform: translateX(0); }
                50%     { transform: translateX(25%); }
              }
              .front1 {
                animation: moveRight var(--dur, 1.8s) ease-in-out infinite;
              }
              .front2 {
                animation: moveLeft var(--dur, 1.8s) ease-in-out infinite;
              }
            `}
          </style>

          {/* Lapis depan (swap place) */}
          <g className="fx front1">
            <path
              d="M415.165 873.826C289.164 873.513 2.74486 559.082 0.106893 435.936C-2.53108 312.79 297.218 -6.05025 426.142 0.134586C555.065 6.31942 829.822 306.057 838.283 432.153C846.744 558.249 541.166 874.138 415.165 873.826Z"
              fill="#FFBC33"
            />
          </g>
          <g className="fx front2">
            <path
              d="M697.433 888.826C571.431 888.513 285.012 574.082 282.374 450.936C279.737 327.79 579.486 8.94973 708.409 15.1346C837.333 21.3194 1112.09 321.057 1120.55 447.153C1129.01 573.249 823.434 889.138 697.433 888.826Z"
              fill="#FFAB00"
            />
          </g>
        </svg>

        {/* Teks logo */}
        <div className="mt-1 leading-tight">
          {/* GWEI (uppercase) */}
          <div className="relative font-black uppercase tracking-[0.28em]">
            {/* lapisan utama dengan shimmer */}
            <span
              className="text-transparent bg-clip-text drop-shadow-[0_0_12px_rgba(255,184,0,0.35)] bg-gradient-to-r from-amber-300 via-gold to-orange-500 bg-[length:200%_100%] block text-[clamp(18px,4vw,26px)]"
              style={{ animation: "shimmer var(--dur, 1.8s) linear infinite" }}
            >
              GWEI
            </span>
            {/* glow lembut (duplikasi teks) */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 text-[clamp(18px,4vw,26px)] text-transparent bg-clip-text bg-gradient-to-r from-amber-300 via-gold to-orange-500 blur-md opacity-50"
              style={{ animation: "glowPulse calc(var(--dur, 1.8s)*1.2) ease-in-out infinite" }}
            >
              GWEI
            </span>
          </div>

          {/* exchange (lowercase) */}
          <div className="lowercase text-neutral-200/85 tracking-[0.32em] text-[clamp(9px,2.2vw,12px)]">
            exchange
          </div>
        </div>
      </div>

      <span className="sr-only">Memuat…</span>

      {/* Animasi untuk teks logo */}
      <style jsx>{`
        @keyframes shimmer {
          0%   { background-position:   0% 50%; }
          100% { background-position: 200% 50%; }
        }
        @keyframes glowPulse {
          0%, 100% { opacity: 0.55; filter: drop-shadow(0 0 10px rgba(255,190,0,0.28)); }
          50%      { opacity: 0.95; filter: drop-shadow(0 0 24px rgba(255,190,0,0.55)); }
        }
      `}</style>
    </>
  );

  if (isOverlay) {
    return (
      <div
        id="app-loader"
        aria-live="polite"
        aria-busy="true"
        className={`fixed inset-0 z-[9999] grid place-items-center ${backdropClassName} transition-opacity duration-300`}
      >
        {Content}
      </div>
    );
  }

  // INLINE
  return (
    <div
      id="app-loader-inline"
      aria-live="polite"
      aria-busy="true"
      className={`grid place-items-center ${className ?? ""}`}
    >
      {Content}
    </div>
  );
}
