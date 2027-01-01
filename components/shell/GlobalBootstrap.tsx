/**
 * Loop Alpha — global bootstrap + toast host (client island mounted in root layout).
 */
"use client";

import { useEffect } from "react";
import { useStore } from "@/lib/store";
import { ToastHost } from "@/components/ui/overlay";

export function GlobalBootstrap() {
  const hydrated = useStore((s) => s.hydrated);
  const toasts = useStore((s) => s.toasts);
  const bootstrap = useStore((s) => s.bootstrap);
  const dismissToast = useStore((s) => s.dismissToast);

  useEffect(() => {
    void bootstrap();
  }, [bootstrap]);

  return (
    <>
      {!hydrated && (
        <div
          aria-hidden
          className="fixed inset-0 z-[200] flex items-center justify-center pointer-events-none opacity-0"
          style={{ transition: "opacity .2s" }}
        />
      )}
      <ToastHost toasts={toasts} dismiss={dismissToast} />
    </>
  );
}
