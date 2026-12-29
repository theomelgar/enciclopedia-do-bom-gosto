"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useImportPreview, useConfirmImport } from "@/hooks/use-share";
import { MapPin, Globe2 } from "lucide-react";
import { Dialog, DialogCloseButton } from "@/components/Dialog";

export function ImportCodeModal({ onClose }: { onClose: () => void }) {
  const [code, setCode] = useState("");
  const preview = useImportPreview(code.toUpperCase());
  const confirmImport = useConfirmImport();
  const router = useRouter();

  return (
    <Dialog label="Importar por código" onClose={onClose} panelClassName="w-full sm:max-w-sm bg-background rounded-t-2xl sm:rounded-2xl p-5 flex flex-col gap-3 max-h-[90vh] overflow-y-auto">
        <header className="flex items-center justify-between">
          <h2 className="font-display text-lg text-primary-accent">Importar por código</h2>
          <DialogCloseButton onClose={onClose} />
        </header>
        <input
          autoFocus
          aria-label="Código de importação"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          maxLength={6}
          placeholder="ABC123"
          className="min-h-11 rounded-xl border border-neutral/75 bg-surface px-4 py-3 text-center text-lg tracking-widest text-text placeholder:text-neutral"
        />

        {preview.isError && <p role="alert" className="text-sm text-destructive">Código inválido ou expirado.</p>}

        {preview.data && (
          <div className="rounded-xl bg-surface p-4 flex flex-col gap-1">
            <p className="text-text font-medium">{preview.data.name}</p>
            {preview.data.category && <p className="text-sm text-neutral">{preview.data.category}</p>}
            {preview.data.places.map((p, i) => (
              <p key={i} className="flex items-center gap-1.5 text-sm text-text">
                <MapPin size={14} strokeWidth={1.75} className="shrink-0 text-neutral" />
                {p.name}{p.address ? ` — ${p.address}` : ""}
              </p>
            ))}
            {preview.data.purchaseLinks.map((l, i) => (
              <p key={i} className="flex items-center gap-1.5 text-sm text-text"><Globe2 size={14} strokeWidth={1.75} className="shrink-0 text-neutral" /> {l.label}</p>
            ))}
            <p className="text-xs text-primary-accent mt-1">{preview.data.sourceLabel}</p>
          </div>
        )}

        <button
          disabled={!preview.data || confirmImport.isPending}
          onClick={() =>
            confirmImport.mutate(code, { onSuccess: (rec: any) => router.push(`/recomendacoes/${rec.id}`) })
          }
          className="rounded-xl bg-primary text-white py-3 font-medium disabled:opacity-40"
        >
          {confirmImport.isPending ? "Adicionando..." : "Adicionar ao meu Espaço"}
        </button>
    </Dialog>
  );
}