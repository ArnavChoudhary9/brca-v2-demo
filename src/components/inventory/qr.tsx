"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { cn } from "@/lib/utils";

/** QR code for an item's tag, drawn client-side. */
export function QrTag({ value, size = 128, className }: { value: string; size?: number; className?: string }) {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    QRCode.toDataURL(value, { margin: 1, width: size * 2, color: { dark: "#2B1B3D", light: "#ffffff" } }).then((url) => live && setSrc(url));
    return () => {
      live = false;
    };
  }, [value, size]);
  return (
    <div className={cn("rounded-lg border bg-white p-1.5", className)} style={{ width: size + 14, height: size + 14 }}>
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={`QR code for ${value}`} width={size} height={size} />
      ) : (
        <div className="size-full animate-pulse rounded bg-muted" />
      )}
    </div>
  );
}
