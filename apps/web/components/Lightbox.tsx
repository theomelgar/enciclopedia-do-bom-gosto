"use client";

import { Dialog } from "@/components/Dialog";

interface LightboxProps {
  url: string;
  alt?: string;
  onClose: () => void;
}

export function Lightbox({ url, alt = "Foto ampliada", onClose }: LightboxProps) {
  return (
    <Dialog
      label={alt}
      onClose={onClose}
      closeOnBackdrop
      backdropClassName="fixed inset-0 z-[60] bg-black/80 flex items-center justify-center p-4"
      panelClassName="relative flex max-h-full max-w-full items-center justify-center"
    >
      <button
        type="button"
        aria-label="Fechar"
        onClick={onClose}
        className="absolute -top-2 right-0 z-10 inline-flex h-11 w-11 items-center justify-center text-white text-3xl leading-none"
      >
        <span aria-hidden="true">×</span>
      </button>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={url} alt={alt} className="max-h-full max-w-full object-contain rounded-lg" />
    </Dialog>
  );
}
