"use client";

import { useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { useRecommendations } from "@/hooks/use-recommendations";
import {
  useCollections,
  useCollection,
  useUpdateCollection,
  useDeleteCollection,
  useAddRecommendationToCollection,
} from "@/hooks/use-collections";
import { ErrorState, StaleDataNotice } from "@/components/ErrorState";
import { EmptyState } from "@/components/EmptyState";
import { openQuickAdd } from "@/lib/quick-add";
import { RecommendationCard } from "@/components/RecommendationCard";
import { RecommendationCardsSkeleton, Skeleton, Spinner } from "@/components/Skeleton";
import { Pencil, Trash2, Check, X, Plus, ArrowLeft } from "lucide-react";
import { Dialog, DialogCloseButton } from "@/components/Dialog";

export default function ColecaoDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { data: all, isLoading: collectionsLoading } = useCollections();
  const {
    data: collection,
    isLoading,
    isPlaceholderData,
    error,
    refetch,
  } = useCollection(id);
  // Loading granular: nome/capa podem vir da lista já lida (placeholder);
  // só o conteúdo espera o detalhe. Ações só com o dado real em mãos.
  const ready = !!collection && !isPlaceholderData;
  // Com placeholder semeado da lista, isLoading é falso (já há data), mas os
  // itens ainda estão carregando — o skeleton dos cards precisa aparecer
  // também nesse estado, senão a área dos itens fica vazia até o detalhe chegar.
  const contentLoading = isLoading || isPlaceholderData;
  const updateCollection = useUpdateCollection(id);
  const deleteCollection = useDeleteCollection();

  const [editing, setEditing] = useState(false);
  const [name, setName] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [showAdd, setShowAdd] = useState(false);
  const [addQuery, setAddQuery] = useState("");
  const { data: searchResults, isFetching: searchFetching } = useRecommendations({ q: addQuery, limit: 10 });
  const addRecommendation = useAddRecommendationToCollection(id);

  // Título dinâmico só no cliente, após autenticação: nome privado nunca vai
  // para o HTML inicial do servidor.
  useEffect(() => {
    if (collection?.name) document.title = `${collection.name} · Enciclopédia do Bom Gosto`;
  }, [collection?.name]);

  function startEdit() {
    setName(collection?.name ?? "");
    setEditing(true);
  }

  function saveEdit() {
    if (!name.trim()) return;
    updateCollection.mutate(name.trim(), { onSuccess: () => setEditing(false) });
  }

  function handleDelete() {
    deleteCollection.mutate(id, { onSuccess: () => router.replace("/colecoes") });
  }

  // Chips em ordem fixa (Theo, 2026-12-30): a atual não pula para o
  // primeiro lugar; a fileira rola até ela, centrada, para a pessoa
  // não se perder. Trocar de coleção usa replace, sem empilhar
  // histórico a cada chip.
  const orderedCollections = all?.items ?? [];
  const currentChipRef = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    currentChipRef.current?.scrollIntoView({ inline: "center", block: "nearest" });
  }, [id, orderedCollections.length]);

  function handleBack() {
    if (window.history.length > 1) router.back();
    else router.replace("/colecoes");
  }

  return (
    <main id="conteudo" tabIndex={-1} className="min-h-screen bg-background">
      <header className="flex items-center gap-3 p-4">
        <button type="button" onClick={handleBack} aria-label="Voltar" className="inline-flex h-11 w-11 shrink-0 items-center justify-center text-text"><ArrowLeft size={22} aria-hidden="true" /></button>
        {editing ? (
          <div className="flex flex-1 items-center gap-2">
            <input
              aria-label="Nome da coleção"
              className="min-h-11 flex-1 rounded-lg border border-neutral/75 bg-surface px-3 py-1.5 text-text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoFocus
            />
            <button type="button" aria-label="Salvar nome" onClick={saveEdit} disabled={updateCollection.isPending} className="inline-flex h-11 w-11 items-center justify-center text-success">
              <Check size={18} aria-hidden="true" />
            </button>
            <button type="button" aria-label="Cancelar edição" onClick={() => setEditing(false)} className="inline-flex h-11 w-11 items-center justify-center text-neutral">
              <X size={18} aria-hidden="true" />
            </button>
          </div>
        ) : (
          <>
            {collection ? (
              <div className="min-w-0 flex-1">
                <h1 className="truncate font-display text-2xl text-text">{collection.name}</h1>
                {ready && (
                  <p className="text-sm text-olive-accent">
                    {collection.recommendations.length}{" "}
                    {collection.recommendations.length === 1 ? "recomendação" : "recomendações"}
                  </p>
                )}
              </div>
            ) : (
              <Skeleton className="h-7 flex-1" />
            )}
            {ready && (
              <>
                <button type="button" onClick={startEdit} aria-label="Editar nome da coleção" className="inline-flex h-11 w-11 items-center justify-center text-neutral">
                  <Pencil size={16} aria-hidden="true" />
                </button>
                <button type="button" onClick={() => setConfirmDelete(true)} aria-label="Excluir coleção" className="inline-flex h-11 w-11 items-center justify-center text-destructive">
                  <Trash2 size={16} aria-hidden="true" />
                </button>
              </>
            )}
          </>
        )}
      </header>

      {/* scroll lateral de todas as coleções, em ordem fixa, com a
          atual em oliva e centrada pela rolagem automática. Filtro
          estável: vindo da lista, os chips já estão lidos e não
          voltam a skeleton enquanto o conteúdo carrega. */}
      <nav aria-label="Suas coleções" className="flex gap-3 overflow-x-auto px-4 pb-4">
        {collectionsLoading &&
          Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-11 w-24 shrink-0 rounded-full" />
          ))}
        {orderedCollections.map((c) => (
          <Link
            key={c.id}
            ref={c.id === id ? currentChipRef : undefined}
            href={`/colecao/${c.id}`}
            replace
            aria-current={c.id === id ? "page" : undefined}
            className={`flex min-h-11 flex-shrink-0 items-center rounded-full px-4 py-1.5 text-sm ${
              c.id === id ? "bg-olive font-semibold text-white" : "bg-surface text-text border border-neutral/75"
            }`}
          >
            {c.name}
          </Link>
        ))}
      </nav>

      {/* recommendations vinculadas — 1º slot é sempre o tile grande de adicionar.
          Só esta parte carrega: cabeçalho e chips acima ficam estáveis. */}
      <div className="flex flex-col gap-2 px-4" aria-busy={contentLoading}>
        <button
          onClick={() => setShowAdd(true)}
          disabled={!ready}
          className="flex items-center justify-center gap-2 rounded-xl border-2 border-dashed border-neutral/75 py-6 text-primary-accent text-sm font-medium active:scale-[0.98] transition-transform disabled:opacity-50"
        >
          <Plus size={20} aria-hidden="true" /> Adicionar recomendação
        </button>

        {error && !ready && (
          <ErrorState message="Não achei essa coleção." onRetry={() => refetch()} />
        )}
        {error && ready && <StaleDataNotice onRetry={() => refetch()} />}
        {contentLoading && !error && <RecommendationCardsSkeleton />}
        {ready && collection.recommendations.length === 0 && (
          // Estado vazio útil (Theo, 2026-12-29 às 19:45): coleção vazia
          // convida a adicionar — existente ou nova já nascendo nela.
          <EmptyState
            message="Esta coleção ainda está vazia. O que entra primeiro?"
            actionLabel="Adicionar recomendação"
            onAction={() => setShowAdd(true)}
            secondaryLabel="Criar uma nova nesta coleção"
            onSecondary={() => openQuickAdd({ collectionId: id })}
          />
        )}
        {ready && (
          <ul aria-label="Recomendações da coleção" className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {collection.recommendations.map(({ recommendation: r }) => (
              <li key={r.id}>
              <RecommendationCard
                recommendation={r}
                href={`/recomendacoes/${r.id}?fromCollectionName=${encodeURIComponent(collection.name)}`}
              />
              </li>
            ))}
          </ul>
        )}
      </div>

      {showAdd && ready && (
        <Dialog
          label="Adicionar à coleção"
          onClose={() => setShowAdd(false)}
          panelClassName="w-full sm:max-w-md bg-background rounded-t-2xl sm:rounded-2xl p-5 flex flex-col gap-3 max-h-[90vh] overflow-y-auto"
        >
            <header className="flex items-center justify-between">
              <h2 className="font-display text-text">Adicionar à coleção</h2>
              <DialogCloseButton onClose={() => setShowAdd(false)} />
            </header>
            <input
              aria-label="Buscar recomendação para adicionar"
              type="search"
              enterKeyHint="search"
              autoFocus
              value={addQuery}
              onChange={(e) => setAddQuery(e.target.value)}
              placeholder="Buscar recomendação..."
              className="min-h-11 rounded-xl border border-neutral/75 bg-surface px-4 py-3 text-text placeholder:text-neutral"
            />
            <ul className="flex flex-col gap-1 overflow-y-auto">
              {searchResults?.items
                .filter((r) => !collection.recommendations.some((cr) => cr.recommendation.id === r.id))
                .map((r) => (
                  <li key={r.id}>
                    <button
                      onClick={() => addRecommendation.mutate(r.id)}
                      disabled={addRecommendation.isPending}
                      className="flex min-h-11 w-full items-center text-left px-3 py-2 rounded-xl hover:bg-surface text-sm text-text disabled:opacity-50"
                    >
                      {addRecommendation.isPending && addRecommendation.variables === r.id ? (
                        <span className="inline-flex items-center gap-2"><Spinner /> Adicionando...</span>
                      ) : r.name}
                    </button>
                  </li>
                ))}
              {addQuery && !searchFetching && searchResults?.items.length === 0 && (
                <li>
                  <EmptyState
                    message={`Nada encontrado para "${addQuery.trim()}". Quer criar agora, já nesta coleção?`}
                    actionLabel={`Criar "${addQuery.trim()}"`}
                    onAction={() => {
                      setShowAdd(false);
                      openQuickAdd({ initialName: addQuery.trim(), collectionId: id });
                    }}
                  />
                </li>
              )}
            </ul>
        </Dialog>
      )}

      {confirmDelete && (
        <Dialog
          label="Excluir coleção?"
          onClose={() => setConfirmDelete(false)}
          backdropClassName="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          panelClassName="w-full max-w-sm rounded-xl bg-background p-4 shadow-md max-h-[90vh] overflow-y-auto"
        >
            <h2 className="mb-1 font-medium text-text">Excluir coleção?</h2>
            <p className="mb-4 text-sm text-neutral">
              As recomendações não serão apagadas, só deixarão de pertencer a esta coleção.
            </p>
            <div className="flex justify-end gap-2">
              <button
                className="min-h-11 rounded-lg px-4 py-1.5 text-sm text-neutral"
                onClick={() => setConfirmDelete(false)}
              >
                Cancelar
              </button>
              <button
                className="min-h-11 rounded-lg bg-destructive-bg px-4 py-1.5 text-sm text-white"
                onClick={handleDelete}
                disabled={deleteCollection.isPending}
              >
                {deleteCollection.isPending ? <span className="inline-flex items-center gap-2"><Spinner /> Excluindo...</span> : "Excluir"}
              </button>
            </div>
        </Dialog>
      )}
    </main>
  );
}