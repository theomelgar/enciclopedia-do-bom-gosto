"use client";

import { useState } from "react";
import Link from "next/link";
import { useCollections } from "@/hooks/use-collections";
import { useCreateCollection } from "@/hooks/use-create-collection";
import { ErrorState, StaleDataNotice } from "@/components/ErrorState";
import { EmptyState } from "@/components/EmptyState";
import { Plus, Folder } from "lucide-react";
import { CollectionCardsSkeleton, Spinner } from "@/components/Skeleton";
import { Dialog } from "@/components/Dialog";

export default function ColecoesPage() {
  const { data, isLoading, error, refetch } = useCollections();
  const createCollection = useCreateCollection();
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");

  function handleCreate() {
    const trimmed = name.trim();
    if (!trimmed) return;
    createCollection.mutate(
      { name: trimmed },
      { onSuccess: () => { setName(""); setCreating(false); } }
    );
  }

  return (
    <main id="conteudo" tabIndex={-1} className="min-h-screen bg-background">
      {/* Tela da barra de navegação não tem seta de voltar (Theo,
          2026-12-30): a barra já diz onde a pessoa está. */}
      <header className="flex items-center gap-3 p-4">
        <h1 className="flex-1 font-display text-3xl text-text">Coleções</h1>
        <button
           aria-label="Nova coleção"
           onClick={() => setCreating(true)}
          className="inline-flex h-11 w-11 items-center justify-center text-primary-accent"
         >
          <Plus size={22} aria-hidden="true" />
         </button>
       </header>

       {isLoading && <CollectionCardsSkeleton />}
       {error && !data && <div className="p-4"><ErrorState message="Não deu pra carregar suas coleções. Confira sua conexão e tente de novo." onRetry={() => refetch()} /></div>}
       {error && data && <div className="px-4 pt-4"><StaleDataNotice onRetry={() => refetch()} /></div>}

      {data && data.items.length === 0 && (
        <div className="p-4">
          <EmptyState
            message="Nenhuma coleção ainda. Quer criar a primeira?"
            actionLabel="Nova coleção"
            onAction={() => setCreating(true)}
          />
        </div>
      )}
      <ul aria-label="Suas coleções" className="grid grid-cols-2 gap-3 p-4">
        {data?.items.map((c) => (
          <li key={c.id}>
          <Link
            href={`/colecao/${c.id}`}
            className="relative flex aspect-square items-end overflow-hidden rounded-xl bg-olive shadow-sm"
          >
            {c.coverUrl ? (
              <img src={c.coverUrl} alt={`Foto de capa da coleção ${c.name}`} loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover" />
            ) : (
              <span aria-hidden="true" className="absolute inset-0 flex items-center justify-center text-white/85">
                <Folder size={40} strokeWidth={1.25} />
              </span>
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-black/70 to-transparent" />
            <span className="relative z-10 truncate p-2 font-display text-sm text-white">
              {c.name}
            </span>
          </Link>
          </li>
        ))}
      </ul>

      {creating && (
        <Dialog
          label="Nova coleção"
          onClose={() => { setCreating(false); setName(""); }}
          backdropClassName="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          panelClassName="w-full max-w-sm rounded-xl bg-background p-4 shadow-md max-h-[90vh] overflow-y-auto"
        >
            <h2 className="mb-3 font-display text-text">Nova coleção</h2>
            <input
              aria-label="Nome da coleção"
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleCreate()}
              placeholder="Nome da coleção"
              className="min-h-11 w-full rounded-lg border border-neutral/75 bg-surface px-3 py-2 text-text"
            />
            <div className="mt-4 flex justify-end gap-2">
              <button
                className="min-h-11 rounded-lg px-4 py-1.5 text-sm text-neutral"
                onClick={() => { setCreating(false); setName(""); }}
              >
                Cancelar
              </button>
              <button
                className="min-h-11 rounded-lg bg-primary px-4 py-1.5 text-sm text-white disabled:opacity-60"
                onClick={handleCreate}
                disabled={createCollection.isPending || !name.trim()}
              >
                {createCollection.isPending ? <span className="inline-flex items-center gap-2"><Spinner /> Criando...</span> : "Criar"}
              </button>
            </div>
        </Dialog>
      )}
    </main>
  );
}