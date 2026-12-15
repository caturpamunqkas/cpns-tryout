"use client";

import { useEffect, useState } from "react";

/**
 * Tautan WhatsApp yang membaca nomor admin dari pengaturan (endpoint publik).
 * Dipakai di komponen client yang tidak bisa await data server.
 */
export default function WaNumberLink({
  message,
  className,
  children,
}: {
  message?: string;
  className?: string;
  children: React.ReactNode;
}) {
  const [base, setBase] = useState<string>("https://wa.me/");

  useEffect(() => {
    let alive = true;
    fetch("/api/public/whatsapp")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (alive && d?.url) setBase(d.url);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const href = message ? `${base}?text=${encodeURIComponent(message)}` : base;
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={className}>
      {children}
    </a>
  );
}
