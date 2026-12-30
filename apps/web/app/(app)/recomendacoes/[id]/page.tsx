"use client";

// Tela "Recommendation" — reorganizada em tabs (V3 §7): topo = identidade, tabs = Onde/Comprar/Exp.
import { ApiError } from "@/lib/api-client";
import { useEffect, useState, Suspense } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useRecommendation, useSetVerdict, useUpdateRecommendation, useDeleteRecommendation } from "@/hooks/use-recommendation";
import { CategoryAutocomplete } from "@/components/CategoryAutocomplete";
import { useRecommendationCategories } from "@/hooks/use-categories";import { useCollections, useAddToCollection, useRemoveFromCollection } from "@/hooks/use-collections";
import { useBrands, useCreateBrand, useSetRecommendationBrand } from "@/hooks/use-brands";
import { useAddPurchaseLink, useRemovePurchaseLink } from "@/hooks/use-purchase-links";
import { useUploadPhoto, useDeletePhoto } from "@/hooks/use-photos";
import { useAddExperience } from "@/hooks/use-experiences";
import { usePlaceDedup, useCreatePlace, useLinkPlace, useUnlinkPlace } from "@/hooks/use-quick-add";
import { useAddPriceEntry } from "@/hooks/use-price-entries";
import { useDebounce } from "@/hooks/use-debounce";
import { Lightbox } from "@/components/Lightbox";
import { AvatarPhoto } from "@/components/AvatarPhoto";
import type { Verdict } from "@ebg/shared-types";
import { Navigation, X as XIcon, Check, Trash2, Link as LinkIcon, Pencil, Share2, MoveLeft, User, Star, CheckCircle2, AlertTriangle, XCircle, Folder } from "lucide-react";
import { ErrorState } from "@/components/ErrorState";
import { RecommendationDetailSkeleton, RowsSkeleton, Skeleton, Spinner } from "@/components/Skeleton";
import { useUpdateExperience } from "@/hooks/use-experiences";
import { buildShareText } from "@/lib/share-text";
import { useCreateShareCode } from "@/hooks/use-share";
import { onTabListKeyDown, tabId, tabPanelId } from "@/lib/tabs";

// Sem emoji na interface (Theo, 2026-12-29 às 19:53): veredito é ícone lucide.
const VERDICT_ICON: Record<string, typeof CheckCircle2> = {
  NOT_RECOMMEND: XCircle,
  EMERGENCY_ONLY: AlertTriangle,
  RECOMMEND: CheckCircle2,
};
function VerdictIcon({ verdict, size = 16 }: { verdict: string; size?: number }) {
  const Icon = VERDICT_ICON[verdict];
  return Icon ? <Icon aria-hidden="true" size={size} className="inline shrink-0" /> : null;
}
const VERDICT_LABEL: Record<string, string> = {
  RECOMMEND: "Recomendo",
  EMERGENCY_ONLY: "Só em emergência",
  NOT_RECOMMEND: "Não recomendo",
};
// Veredito sugerido pela nota (Theo, 2026-12-29 às 20:23–20:25):
// 4–5 Recomendo, 3 Só em emergência, 1–2 Não recomendo. É sugestão
// pré-selecionada, a pessoa confirma ou altera — e pode alterar de
// novo a qualquer momento, sem bloqueio.
function suggestedVerdict(rating: number | string | null | undefined): Verdict {
  const rounded = Math.round(Number(rating ?? 5));
  if (rounded >= 4) return "RECOMMEND";
  if (rounded === 3) return "EMERGENCY_ONLY";
  return "NOT_RECOMMEND";
}
const TABS = [
  { key: "onde", label: "Onde" },
  { key: "comprar", label: "Comprar" },
  { key: "exp", label: "Experiências" },
] as const;
type TabKey = (typeof TABS)[number]["key"];

function directionsUrl(place: { name: string; address: string | null; latitude: number | null; longitude: number | null }) {
  const query =
    place.latitude != null && place.longitude != null
      ? `${place.latitude},${place.longitude}`
      : place.address ?? place.name;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

export default function RecommendationDetailPage() {
  return (
    <Suspense fallback={<RecommendationDetailSkeleton />}>
      <RecommendationDetailContent />
    </Suspense>
  );
}

function RecommendationDetailContent() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { data: rec, isLoading, isPlaceholderData, error, refetch } = useRecommendation(id);
  const searchParams = useSearchParams();
  const fromCollectionName = searchParams.get("fromCollectionName");

  const setVerdict = useSetVerdict(id);
  const updateRecommendation = useUpdateRecommendation(id);
  const [showCategoryEdit, setShowCategoryEdit] = useState(false);
  const [categoryDraft, setCategoryDraft] = useState("");
  const [showVerdictForm, setShowVerdictForm] = useState(false);
  const [verdict, setVerdictValue] = useState<Verdict>("RECOMMEND");

  const createShareCode = useCreateShareCode(id);

  const { data: allCollections } = useCollections();
  const addToCollection = useAddToCollection(id);
  const removeFromCollection = useRemoveFromCollection(id);
  const [showCollectionPicker, setShowCollectionPicker] = useState(false);

  // --- Brand ---
  const { data: brands } = useBrands();
  const createBrand = useCreateBrand();
  const setBrand = useSetRecommendationBrand(id);
  const [showBrandPicker, setShowBrandPicker] = useState(false);
  const [newBrandName, setNewBrandName] = useState("");

  // --- PurchaseLink ---
  const addLink = useAddPurchaseLink(id);
  const removeLink = useRemovePurchaseLink(id);
  const [showLinkForm, setShowLinkForm] = useState(false);
  const [linkLabel, setLinkLabel] = useState("");
  const [linkUrl, setLinkUrl] = useState("");

  // --- Photo ---
  const uploadPhoto = useUploadPhoto(id);

  // --- Experience ---
  const addExperience = useAddExperience(id);
  const updateExperience = useUpdateExperience(id);
  const [showExpForm, setShowExpForm] = useState(false);
  const [expRating, setExpRating] = useState(5);
  const [expComment, setExpComment] = useState("");
  const [expPlaceId, setExpPlaceId] = useState<string>("");
  const [editingExpId, setEditingExpId] = useState<string | null>(null);
  // Data da experiência (cobrança de Theo em 2026-12-29 às 19:37:
  // "Você não colocou as datas nas experiências."). Padrão hoje,
  // editável, nunca obrigatória — cadastro em menos de um minuto e
  // observabilidade temporal para sugestões sazonais/retrospectiva.
  const todayInputValue = () => {
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  };
  const dateInputValue = (iso: string) => {
    const d = new Date(iso);
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  };
  const formatVisitedAt = (iso: string) =>
    new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "short", year: "numeric" }).format(
      new Date(iso),
    );
  // Meio-dia local: a data escolhida não escorrega de dia por fuso.
  const visitedAtIso = (inputValue: string) =>
    inputValue ? new Date(`${inputValue}T12:00:00`).toISOString() : undefined;
  const [expDate, setExpDate] = useState<string>(todayInputValue);

  // --- Place ---
  const [showPlaceForm, setShowPlaceForm] = useState(false);
  const [placeName, setPlaceName] = useState("");
  const debouncedPlaceName = useDebounce(placeName);
  const placeDedup = usePlaceDedup(debouncedPlaceName);
  const createPlace = useCreatePlace();
  // Trava de deduplicação (Theo, 2026-12-29 às 19:52): 409 com o local
  // existente; o caminho é usar ele.
  const [duplicatePlace, setDuplicatePlace] = useState<{ id: string; name: string; address?: string | null } | null>(null);
  const linkPlace = useLinkPlace(id);
  const unlinkPlace = useUnlinkPlace(id);

  // --- Price ---
  const addPriceEntry = useAddPriceEntry(id);
  const [priceFormPlaceId, setPriceFormPlaceId] = useState<string | null>(null);
  const [priceValue, setPriceValue] = useState("");

  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

  // Título dinâmico só no cliente, após autenticação (nome privado fora do HTML inicial).
  useEffect(() => {
    if (rec?.name) document.title = `${rec.name} · Enciclopédia do Bom Gosto`;
  }, [rec?.name]);
  const [tab, setTab] = useState<TabKey>("onde");

  // confirmação leve pra ações destrutivas (Nielsen 3) — substitui o ícone único por confirmar/cancelar
  const [confirmUnlinkId, setConfirmUnlinkId] = useState<string | null>(null);
  const [confirmRemoveLinkId, setConfirmRemoveLinkId] = useState<string | null>(null);
  const deletePhoto = useDeletePhoto(id);
  const deleteRecommendation = useDeleteRecommendation(id);
  const [confirmDeletePhotoId, setConfirmDeletePhotoId] = useState<string | null>(null);
  const [confirmDeleteRec, setConfirmDeleteRec] = useState(false);

  async function handleCreateAndLinkPlace() {
    setDuplicatePlace(null);
    try {
      const place = await createPlace.mutateAsync({ name: placeName });
      await linkPlace.mutateAsync({ placeId: place.id });
      setPlaceName("");
      setShowPlaceForm(false);
    } catch (e) {
      if (e instanceof ApiError && e.status === 409 && e.existingPlace) {
        setDuplicatePlace(e.existingPlace);
      } else {
        throw e;
      }
    }
  }

  function handleSavePrice(placeId: string) {
      const trimmed = priceValue.trim();
      if (trimmed === "") return;
      const price = Number(trimmed.replace(",", "."));
      if (Number.isNaN(price) || price < 0) return;
      addPriceEntry.mutate(
        { placeId, price },
       { onSuccess: () => { setPriceFormPlaceId(null); setPriceValue(""); } },
     );
   }

  // Loading granular: vindo de um card, a identidade já foi lida — mostra
  // nome/veredito/nota de imediato e skeleton só no restante, ocupando a
  // MESMA geometria do detalhe final (feedback de teste de Theo,
  // 2026-12-29): a foto já nasce no tile de 128px da seção Fotos, sem
  // hero temporário que depois se reorganiza e empurra o conteúdo.
  if (rec && isPlaceholderData) {
    const cover = rec.photos[0]?.url;
    return (
      <main id="conteudo" tabIndex={-1} aria-busy="true" className="min-h-screen flex flex-col md:pb-8">
        <div className="p-4 flex flex-col gap-5">
          <header className="flex items-center gap-3">
            <button type="button" aria-label="Voltar" onClick={() => router.back()} className="inline-flex h-11 w-11 shrink-0 items-center justify-center text-2xl">
              <MoveLeft size={20} aria-hidden="true" />
            </button>
            <div className="flex-1 min-w-0">
              <h1 className="font-display text-xl text-text truncate">{rec.name}</h1>
              {fromCollectionName && (
                <p className="text-xs text-olive-accent">em: {decodeURIComponent(fromCollectionName)}</p>
              )}
            </div>
            <Skeleton className="h-11 w-11 shrink-0 rounded-full" />
            <Skeleton className="h-11 w-11 shrink-0 rounded-full" />
          </header>
          <section className="flex min-h-11 items-center gap-2 flex-wrap">
            {rec.verdict ? (
              <span className="text-sm px-3 py-1 rounded-full bg-surface font-medium text-text">
                <VerdictIcon verdict={rec.verdict} /> {VERDICT_LABEL[rec.verdict]}
              </span>
            ) : (
              <span className="text-neutral text-sm rounded-full bg-surface px-3 py-1">
                Quero experimentar
              </span>
            )}
            {rec.rating && <span className="text-text text-sm"><span aria-hidden="true">★</span> {rec.rating}<span className="sr-only"> de 5</span></span>}
            {rec.category ? (
              <span className="inline-flex min-h-11 items-center text-sm text-neutral rounded-full border border-neutral/75 bg-surface px-4 py-1">
                {rec.category.name}
              </span>
            ) : (
              <Skeleton className="h-11 w-28 rounded-full" />
            )}
          </section>
          {!rec.verdict && <Skeleton className="h-12 w-full rounded-xl" />}
          <section>
            <h2 className="font-display text-sm text-neutral uppercase tracking-wide mb-2">Coleções</h2>
            <div className="flex gap-2 flex-wrap">
              <Skeleton className="h-11 w-32 rounded-full" />
              <Skeleton className="h-11 w-28 rounded-full" />
            </div>
          </section>
          <section>
            <h2 className="font-display text-sm text-neutral uppercase tracking-wide mb-2">Marca</h2>
            <Skeleton className="h-11 w-36 rounded-full" />
          </section>
          <section>
            <h2 className="font-display text-sm text-neutral uppercase tracking-wide mb-2">Fotos</h2>
            <div className="flex gap-2 flex-wrap">
              {cover ? (
                <img src={cover} alt={`Foto de ${rec.name}`} className="h-32 w-32 rounded-xl object-cover" />
              ) : (
                <Skeleton className="h-32 w-32 rounded-xl" />
              )}
              <Skeleton className="h-32 w-32 rounded-xl" />
            </div>
          </section>
        </div>
        <div aria-hidden="true" className="border-b border-neutral/20">
          <div className="flex px-4">
            {TABS.map((t) => (
              <span key={t.key} className="min-h-11 px-4 py-3 text-sm font-medium border-b-2 border-transparent text-neutral">
                {t.label}
              </span>
            ))}
          </div>
        </div>
        <div className="p-4">
          <RowsSkeleton count={3} label="Carregando detalhes" />
        </div>
      </main>
    );
  }
  if (isLoading) return <RecommendationDetailSkeleton />;
  if (error || !rec) {
    return (
      <main id="conteudo" tabIndex={-1} className="min-h-screen flex items-center justify-center bg-background p-4">
        <ErrorState message="Não achei essa recomendação." onRetry={() => refetch()} />
      </main>
    );
  }
  const linkedIds = new Set(rec.collections.map((c) => c.collection.id));

  async function handleShare() {
    if (!rec) return;
    const { code } = await createShareCode.mutateAsync();
    const text = buildShareText(rec, code);
    if (navigator.share) {
      try { await navigator.share({ text, title: rec.name }); } catch { /* usuário cancelou — ok */ }
    } else {
      window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank");
    }
  }

  return (
    <main id="conteudo" tabIndex={-1} className="min-h-screen flex flex-col md:pb-8">
      {/* Identidade — sempre visível */}
      <div className="p-4 flex flex-col gap-5">
        <header className="flex items-center gap-3">
          <button type="button" aria-label="Voltar" onClick={() => router.back()} className="inline-flex h-11 w-11 shrink-0 items-center justify-center text-2xl">
            <MoveLeft size={20} aria-hidden="true" />
          </button>
          <div className="flex-1 min-w-0">
            <h1 className="font-display text-xl text-text truncate">{rec.name}</h1>
            {fromCollectionName && (
              <p className="text-xs text-olive-accent">em: {decodeURIComponent(fromCollectionName)}</p>
            )}
          </div>
          <button type="button" aria-label={`Compartilhar ${rec.name}`} aria-busy={createShareCode.isPending || undefined} onClick={handleShare} className="inline-flex h-11 w-11 shrink-0 items-center justify-center text-primary-accent">
            <Share2 size={20} aria-hidden="true" />
          </button>
          <button type="button" aria-label={`Excluir ${rec.name}`} aria-expanded={confirmDeleteRec} onClick={() => setConfirmDeleteRec(true)} className="inline-flex h-11 w-11 shrink-0 items-center justify-center text-destructive">
            <Trash2 size={20} aria-hidden="true" />
          </button>
        </header>

          {confirmDeleteRec && (
            <div role="alert" aria-label={`Confirmar exclusão de ${rec.name}`} className="rounded-xl bg-destructive/10 p-4 flex flex-col gap-2">
              <p className="text-sm text-text">
                Excluir <strong>{rec.name}</strong>? Essa ação não pode ser desfeita.
              </p>
              <div className="flex gap-2">
                <button
                  disabled={deleteRecommendation.isPending}
                  onClick={() => deleteRecommendation.mutate(undefined, { onSuccess: () => router.push("/") })}
                  className="min-h-11 rounded-xl bg-destructive-bg text-white py-2 px-4 text-sm disabled:opacity-60"
                >
                  {deleteRecommendation.isPending ? "Excluindo..." : "Confirmar exclusão"}
                </button>
                <button onClick={() => setConfirmDeleteRec(false)} className="min-h-11 text-neutral text-sm px-3">
                  Cancelar
                </button>
              </div>
            </div>
          )}
        <section className="flex items-center gap-2 flex-wrap">
          {rec.verdict ? (
            <span className="text-sm px-3 py-1 rounded-full bg-surface font-medium text-text">
              <VerdictIcon verdict={rec.verdict} /> {VERDICT_LABEL[rec.verdict]}
            </span>
          ) : (
            <span className="text-neutral text-sm rounded-full bg-surface px-3 py-1">
              Quero experimentar
            </span>
          )}
          {rec.rating && <span className="text-text text-sm"><span aria-hidden="true">★</span> {rec.rating}<span className="sr-only"> de 5</span></span>}
          {!showCategoryEdit && (
            <button
              type="button"
              aria-label={rec.category ? `Editar categoria ${rec.category.name}` : "Adicionar categoria"}
              aria-expanded={showCategoryEdit}
              onClick={() => { setCategoryDraft(rec.category?.name ?? ""); setShowCategoryEdit(true); }}
              className="min-h-11 text-sm text-neutral rounded-full border border-neutral/75 bg-surface px-4 py-1"
            >
              {rec.category ? rec.category.name : "+ categoria"}
            </button>
          )}
        </section>
        {showCategoryEdit && (
          <section className="flex flex-col gap-2 rounded-xl bg-surface p-4">
            <CategoryAutocomplete
              value={categoryDraft}
              onChange={setCategoryDraft}
              useSearch={useRecommendationCategories}
            />
            <div className="flex gap-2">
              <button
                disabled={updateRecommendation.isPending}
                onClick={() =>
                  updateRecommendation.mutate(
                    categoryDraft.trim() ? { categoryName: categoryDraft.trim() } : { categoryId: null },
                    { onSuccess: () => setShowCategoryEdit(false) },
                  )
                }
                className="min-h-11 flex-1 rounded-xl bg-primary text-white py-2 text-sm disabled:opacity-60"
              >
                {updateRecommendation.isPending ? "Salvando..." : "Salvar"}
              </button>
              <button onClick={() => setShowCategoryEdit(false)} className="min-h-11 text-neutral text-sm px-3">
                Cancelar
              </button>
            </div>
          </section>
        )}

        {rec.description && <p className="text-text">{rec.description}</p>}

        {!showVerdictForm && (
          <button
            type="button"
            aria-expanded={showVerdictForm}
            onClick={() => {
              setVerdictValue((rec.verdict as Verdict | null) ?? suggestedVerdict(rec.rating));
              setShowVerdictForm(true);
            }}
            className={
              rec.verdict
                ? "min-h-11 self-start rounded-full border border-neutral/75 bg-surface px-4 py-1.5 text-sm font-medium text-primary-accent"
                : "min-h-11 rounded-xl bg-primary text-white py-3 font-medium"
            }
          >
            {rec.verdict ? "Alterar veredito" : "Já experimentei — dar veredito"}
          </button>
        )}

        {showVerdictForm && (
          <div className="flex flex-col gap-3 rounded-xl bg-surface p-4">
            <div className="flex gap-2">
              {(["NOT_RECOMMEND", "EMERGENCY_ONLY", "RECOMMEND"] as const).map((v) => (
                <button
                  key={v}
                  type="button"
                  aria-label={VERDICT_LABEL[v]}
                  aria-pressed={verdict === v}
                  onClick={() => setVerdictValue(v)}
                  className={`min-h-11 flex-1 rounded-xl py-2 text-sm ${
                    verdict === v ? "bg-primary text-white" : "bg-background text-text border border-neutral/75"
                  }`}
                >
                  <VerdictIcon verdict={v} />
                </button>
              ))}
            </div>
            <p className="text-sm text-neutral text-center">
              {rec.rating
                ? `Sugerido pela sua nota média: ${VERDICT_LABEL[suggestedVerdict(rec.rating)]}. Confirme ou altere — dá para mudar quando quiser.`
                : "A nota é calculada pela média das suas experiências."}
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setShowVerdictForm(false)}
                className="min-h-11 flex-1 rounded-xl border border-neutral/75 bg-background py-3 font-medium text-text"
              >
                Cancelar
              </button>
              <button
                disabled={setVerdict.isPending}
                onClick={() => setVerdict.mutate({ verdict }, { onSuccess: () => setShowVerdictForm(false) })}
                className="min-h-11 flex-1 rounded-xl bg-primary text-white py-3 font-medium disabled:opacity-60"
              >
                {setVerdict.isPending ? "Salvando..." : "Confirmar"}
              </button>
            </div>
          </div>
        )}

        <section>
          <h2 className="font-display text-sm text-neutral uppercase tracking-wide mb-2">Coleções</h2>
          <div className="flex gap-2 flex-wrap items-center">
            {rec.collections.map((c) => (
              <button
                key={c.collection.id}
                type="button"
                aria-label={`Remover de ${c.collection.name}`}
                onClick={() => removeFromCollection.mutate(c.collection.id)}
                disabled={removeFromCollection.isPending}
                className="min-h-11 rounded-full border border-neutral/75 bg-surface px-4 py-1 text-sm disabled:opacity-50"
              >
                <Folder aria-hidden="true" size={14} className="mr-1 inline" />{c.collection.name} <span aria-hidden="true">{removeFromCollection.isPending ? "..." : "✕"}</span>
              </button>
            ))}
            <button
              type="button"
              aria-expanded={showCollectionPicker}
              onClick={() => setShowCollectionPicker((v) => !v)}
              className="min-h-11 rounded-full border border-neutral/75 bg-surface px-4 py-1 text-sm text-primary-accent"
            >
              + adicionar
            </button>
          </div>

          {showCollectionPicker && (
            <ul className="mt-2 flex flex-col gap-1 rounded-xl bg-surface p-2">
              {allCollections?.items
                .filter((c) => !linkedIds.has(c.id))
                .map((c) => (
                  <li key={c.id}>
                    <button
                      onClick={() => addToCollection.mutate(c.id, { onSuccess: () => setShowCollectionPicker(false) })}
                      disabled={addToCollection.isPending}
                      className="flex min-h-11 w-full items-center text-left px-3 py-1 text-sm hover:bg-background rounded-lg disabled:opacity-50"
                    >
                      {addToCollection.isPending ? "Adicionando..." : <><Folder aria-hidden="true" size={14} className="mr-1 inline" />{c.name}</>}
                    </button>
                  </li>
                ))}
              {allCollections?.items.filter((c) => !linkedIds.has(c.id)).length === 0 && (
                <li className="text-neutral text-sm px-2 py-1">Nenhuma coleção disponível.</li>
              )}
            </ul>
          )}
        </section>

        <section>
          <h2 className="font-display text-sm text-neutral uppercase tracking-wide mb-2">Marca</h2>
          {rec.brand ? (
            <button
              type="button"
              aria-label={`Remover marca ${rec.brand.name}`}
              onClick={() => setBrand.mutate(null)}
              disabled={setBrand.isPending}
              className="min-h-11 rounded-full border border-neutral/75 bg-surface px-4 py-1 text-sm disabled:opacity-50"
            >
              {rec.brand.name} <span aria-hidden="true">{setBrand.isPending ? "..." : "✕"}</span>
            </button>
          ) : (
            <>
              <button
                type="button"
                aria-expanded={showBrandPicker}
                onClick={() => setShowBrandPicker((v) => !v)}
                className="min-h-11 rounded-full border border-neutral/75 bg-surface px-4 py-1 text-sm text-primary-accent"
              >
                + adicionar marca
              </button>
              {showBrandPicker && (
                <div className="mt-2 flex flex-col gap-2">
                  <ul className="flex flex-col gap-1 rounded-xl bg-surface p-2">
                    {brands?.items.map((b) => (
                      <li key={b.id}>
                        <button
                          onClick={() => setBrand.mutate(b.id, { onSuccess: () => setShowBrandPicker(false) })}
                          className="flex min-h-11 w-full items-center text-left px-3 py-1 text-sm hover:bg-background rounded-lg"
                        >
                          {b.name}
                        </button>
                      </li>
                    ))}
                  </ul>
                  <div className="flex gap-2">
                    <input
                      aria-label="Nova marca"
                      value={newBrandName}
                      onChange={(e) => setNewBrandName(e.target.value)}
                      placeholder="Nova marca..."
                      className="min-h-11 flex-1 rounded-xl border border-neutral/75 bg-surface px-3 py-2 text-sm"
                    />
                    <button
                      onClick={async () => {
                        if (!newBrandName.trim()) return;
                        const b = await createBrand.mutateAsync(newBrandName.trim());
                        setBrand.mutate(b.id, { onSuccess: () => setShowBrandPicker(false) });
                        setNewBrandName("");
                      }}
                      className="min-h-11 rounded-xl bg-primary text-white px-4 text-sm"
                    >
                      Criar
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </section>

        <section>
          <h2 className="font-display text-sm text-neutral uppercase tracking-wide mb-2">Fotos</h2>
          <div className="flex gap-2 flex-wrap">
            {rec.photos.map((p, index) => (
              <div key={p.id} className="relative w-32 h-32">
                <button
                  type="button"
                  aria-label={`Ampliar foto ${index + 1} de ${rec.name}`}
                  onClick={() => setLightboxUrl(p.url)}
                  className="block h-32 w-32 overflow-hidden rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary-accent"
                >
                  <img src={p.url} alt={`Foto ${index + 1} de ${rec.name}`} className="h-full w-full object-cover hover:opacity-80" />
                </button>
                {confirmDeletePhotoId === p.id ? (
                  <div className="absolute inset-0 rounded-xl bg-black/60 flex items-center justify-center gap-4">
                    <button
                      aria-label={`Confirmar exclusão da foto ${index + 1} de ${rec.name}`}
                      disabled={deletePhoto.isPending}
                      onClick={() => { deletePhoto.mutate(p.id); setConfirmDeletePhotoId(null); }}
                      className="h-11 w-11 flex items-center justify-center rounded-full bg-destructive-bg text-white"
                    >
                      <Check size={14} aria-hidden="true" />
                    </button>
                    <button
                      aria-label="Cancelar exclusão da foto"
                      onClick={() => setConfirmDeletePhotoId(null)}
                      className="h-11 w-11 flex items-center justify-center rounded-full bg-white/90 text-neutral"
                    >
                      <XIcon size={14} aria-hidden="true" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    aria-label={`Excluir foto ${index + 1} de ${rec.name}`}
                    onClick={() => setConfirmDeletePhotoId(p.id)}
                    className="absolute -top-2 -right-2 flex h-11 w-11 items-center justify-center rounded-full bg-destructive-bg text-white shadow-sm"
                  >
                    <XIcon size={14} aria-hidden="true" />
                  </button>
                )}
              </div>
            ))}
            <label
              aria-label={`Adicionar foto de ${rec.name}`}
              className="w-32 h-32 rounded-xl border border-neutral/75 bg-surface flex items-center justify-center text-primary-accent cursor-pointer focus-within:ring-2 focus-within:ring-primary-accent focus-within:ring-offset-2"
            >
              {uploadPhoto.isPending ? (
                <span role="status" className="flex flex-col items-center gap-2 text-sm"><span aria-hidden="true" className="w-5 h-5 border-2 border-primary-accent border-t-transparent rounded-full animate-spin" />Enviando…</span>
              ) : (
                <span aria-hidden="true" className="text-2xl">+</span>
              )}
              <input
                aria-label={`Adicionar foto de ${rec.name}`}
                type="file"
                accept="image/*,.heic,.heif"
                className="sr-only"
                disabled={uploadPhoto.isPending}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) uploadPhoto.mutate(file);
                }}
              />
            </label>
          </div>
        </section>
      </div>

      {/* Tabs */}
      <div className="sticky top-[57px] md:top-0 bg-background border-b border-neutral/20 z-10">
        <div
          className="flex px-4"
          role="tablist"
          aria-label="Detalhes da recomendação"
          onKeyDown={(e) => onTabListKeyDown(e, TABS.map((t) => t.key), setTab)}
        >
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              role="tab"
              id={tabId("recomendacao", t.key)}
              aria-selected={tab === t.key}
              aria-controls={tabPanelId("recomendacao", t.key)}
              tabIndex={tab === t.key ? 0 : -1}
              onClick={() => setTab(t.key)}
              className={`min-h-11 px-4 py-3 text-sm font-medium border-b-2 transition-colors ${
                tab === t.key ? "border-primary-accent text-primary-accent" : "border-transparent text-neutral"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <div className="p-4 flex flex-col gap-4">
        {tab === "onde" && (
          <section role="tabpanel" id={tabPanelId("recomendacao", "onde")} aria-labelledby={tabId("recomendacao", "onde")} tabIndex={0}>
            <h2 className="sr-only">Onde</h2>
            {rec.places.length === 0 && <p className="text-neutral text-sm">Nenhum local vinculado ainda.</p>}
            <ul className="flex flex-col gap-2">
              {rec.places.map((rp) => (
                <li key={rp.id} className="rounded-xl bg-surface p-4 flex flex-col gap-3">
                  {/* cabeçalho: identidade do local */}
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => router.push(`/locais/${rp.place.id}`)}
                      className="flex min-h-11 flex-col justify-center text-left min-w-0"
                    >
                      <span className="text-text font-medium truncate">{rp.place.name}</span>
                      {rp.place.address && (
                        <span className="text-sm text-neutral truncate">{rp.place.address}</span>
                      )}
                    </button>
                    <div className="flex items-center gap-1 shrink-0">
                      
                      <a  href={directionsUrl(rp.place)}
                        target="_blank"
                        rel="noreferrer"
                        aria-label={`Como chegar em ${rp.place.name} (abre em nova aba)`}
                        className="h-11 w-11 flex items-center justify-center rounded-full border border-neutral/75 bg-background text-primary-accent"
                      >
                        <Navigation size={16} aria-hidden="true" />
                      </a>
                      {confirmUnlinkId === rp.place.id ? (
                        <>
                          <button
                            onClick={() => { unlinkPlace.mutate(rp.place.id); setConfirmUnlinkId(null); }}
                            disabled={unlinkPlace.isPending}
                            aria-label={`Confirmar desvincular ${rp.place.name}`}
                            className="h-11 w-11 flex items-center justify-center rounded-full bg-destructive-bg text-white"
                          >
                            <Check size={16} aria-hidden="true" />
                          </button>
                          <button
                            onClick={() => setConfirmUnlinkId(null)}
                            aria-label="Cancelar desvincular"
                            className="h-11 w-11 flex items-center justify-center rounded-full border border-neutral/75 bg-background text-neutral"
                          >
                            <XIcon size={16} aria-hidden="true" />
                          </button>
                        </>
                      ) : (
                        <button
                          onClick={() => setConfirmUnlinkId(rp.place.id)}
                          aria-label={`Desvincular ${rp.place.name}`}
                          className="h-11 w-11 flex items-center justify-center rounded-full border border-neutral/75 bg-background text-destructive"
                        >
                          <XIcon size={16} aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* preço: maior peso da linha — é a resposta que a pessoa veio buscar */}
                  <div className="flex items-center justify-between border-t border-neutral/20 pt-3">
                    {rp.lastPrice != null ? (
                      <span className="text-text text-lg font-semibold">
                        {Number(rp.lastPrice) === 0 ? "Grátis" : `R$ ${rp.lastPrice}`}
                      </span>
                    ) : (
                      <span className="text-neutral text-sm">Sem preço registrado</span>
                    )}
                    {priceFormPlaceId !== rp.place.id && (
                      <button
                        type="button"
                        aria-label={`${rp.lastPrice != null ? "Atualizar" : "Registrar"} preço em ${rp.place.name}`}
                        aria-expanded={priceFormPlaceId === rp.place.id}
                        onClick={() => { setPriceFormPlaceId(rp.place.id); setPriceValue(""); }}
                        className="min-h-11 px-2 text-primary-accent text-sm font-medium"
                      >
                        {rp.lastPrice != null ? "atualizar" : "+ registrar"}
                      </button>
                    )}
                  </div>

                  {priceFormPlaceId === rp.place.id && (
                    <>
                      <input
                          aria-label={`Preço em ${rp.place.name}`}
                          autoFocus
                          inputMode="decimal"
                          value={priceValue}
                          onChange={(e) => setPriceValue(e.target.value)}
                          onKeyDown={(e) => e.key === "Enter" && handleSavePrice(rp.place.id)}
                          placeholder="0,00"
                          className="min-h-11 flex-1 rounded-xl border border-neutral/75 bg-background px-3 py-2 text-sm"
                        />
                      <div className="flex gap-2">
                        <button
                          onClick={() => setPriceValue("0")}
                          className="min-h-11 rounded-xl border border-neutral/75 bg-background px-4 text-sm text-neutral"
                        >
                          Grátis
                        </button>
                        <button
                          disabled={!priceValue.trim() || addPriceEntry.isPending}
                          onClick={() => handleSavePrice(rp.place.id)}
                          className="min-h-11 rounded-xl bg-primary text-white px-4 text-sm disabled:opacity-40"
                        >
                          {addPriceEntry.isPending ? "..." : "Salvar"}
                        </button>
                        <button onClick={() => setPriceFormPlaceId(null)} className="min-h-11 text-neutral text-sm px-3">
                          Cancelar
                        </button>
                      </div>
                    </>
                  )}
                </li>
              ))}
            </ul>

            {!showPlaceForm ? (
              <button type="button" aria-expanded={showPlaceForm} onClick={() => setShowPlaceForm(true)} className="mt-3 min-h-11 text-sm text-primary-accent">
                + vincular local
              </button>
            ) : (
              <div className="mt-3 flex flex-col gap-2">
                <input
                  aria-label="Nome do local"
                  autoFocus
                  value={placeName}
                  onChange={(e) => setPlaceName(e.target.value)}
                  placeholder="Nome do local"
                  className="min-h-11 rounded-xl border border-neutral/75 bg-surface px-4 py-3 text-sm"
                />
                {placeDedup.data && placeDedup.data.length > 0 && (
                  <div className="flex flex-col gap-2">
                    <p className="text-sm text-neutral">Já existe — é esse?</p>
                    {placeDedup.data.map((c) => (
                      <button
                        key={c.id}
                        onClick={() => linkPlace.mutate({ placeId: c.id }, { onSuccess: () => setShowPlaceForm(false) })}
                        disabled={linkPlace.isPending}
                        className="min-h-11 text-left rounded-xl border border-neutral/75 bg-surface px-4 py-2 text-sm disabled:opacity-50"
                      >
                        {linkPlace.isPending ? "Vinculando..." : c.name}
                      </button>
                    ))}
                  </div>
                )}
                {duplicatePlace && (
                  <div role="alert" className="flex flex-col gap-2 rounded-xl bg-surface px-4 py-3">
                    <p className="text-sm text-text">
                      Já existe um local muito parecido: <strong>{duplicatePlace.name}</strong>
                      {duplicatePlace.address ? ` (${duplicatePlace.address})` : ""}. Use o
                      existente em vez de criar outro.
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        linkPlace.mutate(
                          { placeId: duplicatePlace.id },
                          { onSuccess: () => { setDuplicatePlace(null); setPlaceName(""); setShowPlaceForm(false); } },
                        )
                      }
                      className="min-h-11 rounded-xl bg-primary px-4 text-sm font-medium text-white"
                    >
                      Usar {duplicatePlace.name}
                    </button>
                  </div>
                )}
                <button
                  disabled={!placeName.trim() || createPlace.isPending || linkPlace.isPending}
                  onClick={handleCreateAndLinkPlace}
                  className="min-h-11 rounded-xl bg-primary text-white py-2 text-sm disabled:opacity-40"
                >
                  Criar novo local e vincular
                </button>
              </div>
            )}
          </section>
        )}

        {tab === "comprar" && (
          <section role="tabpanel" id={tabPanelId("recomendacao", "comprar")} aria-labelledby={tabId("recomendacao", "comprar")} tabIndex={0}>
            <h2 className="sr-only">Comprar</h2>
            {rec.purchaseLinks.length === 0 && <p className="text-neutral text-sm">Nenhum link ainda.</p>}
            <ul className="flex flex-col gap-2">
               {rec.purchaseLinks.map((link) => (
                 <li key={link.id} className="rounded-xl bg-surface px-4 py-3 flex justify-between items-center">
                  <a href={link.url} target="_blank" rel="noreferrer" aria-label={`${link.label} (abre em nova aba)`} className="flex min-h-11 flex-1 items-center gap-2">
                    <LinkIcon size={14} aria-hidden="true" className="text-primary-accent" /> {link.label}
                   </a>
                  {confirmRemoveLinkId === link.id ? (
                    <span className="flex items-center gap-2">
                      <button
                        type="button"
                        aria-label={`Confirmar remover link ${link.label}`}
                        onClick={() => { removeLink.mutate(link.id); setConfirmRemoveLinkId(null); }}
                        className="min-h-11 px-2 text-destructive text-sm font-medium"
                      >
                        Confirmar
                      </button>
                      <button type="button" aria-label="Cancelar remover link" onClick={() => setConfirmRemoveLinkId(null)} className="min-h-11 px-2 text-neutral text-sm">
                        Cancelar
                      </button>
                    </span>
                  ) : (
                    <button
                      type="button"
                      aria-label={`Remover link ${link.label}`}
                      onClick={() => setConfirmRemoveLinkId(link.id)}
                      disabled={removeLink.isPending}
                      className="inline-flex h-11 w-11 items-center justify-center text-destructive text-sm disabled:opacity-50"
                    >
                      <Trash2 size={16} aria-hidden="true" />
                    </button>
                  )}
                 </li>
               ))}
             </ul>
             {!showLinkForm ? (
              <button type="button" aria-expanded={showLinkForm} onClick={() => setShowLinkForm(true)} className="mt-3 min-h-11 text-sm text-primary-accent">
                 + adicionar link
              </button>
            ) : (
              <div className="mt-3 flex flex-col gap-2">
                <input aria-label="Nome do link de compra" value={linkLabel} onChange={(e) => setLinkLabel(e.target.value)} placeholder="Ex: Amazon" className="min-h-11 rounded-xl border border-neutral/75 bg-surface px-4 py-2 text-sm" />
                <input aria-label="Endereço do link de compra" type="url" inputMode="url" value={linkUrl} onChange={(e) => setLinkUrl(e.target.value)} placeholder="https://..." className="min-h-11 rounded-xl border border-neutral/75 bg-surface px-4 py-2 text-sm" />
                <button
                  disabled={!linkUrl.trim() || addLink.isPending}
                  onClick={() => addLink.mutate({ label: linkLabel || "Link", url: linkUrl, kind: "OTHER" }, { onSuccess: () => { setShowLinkForm(false); setLinkLabel(""); setLinkUrl(""); } })}
                  className="min-h-11 rounded-xl bg-primary text-white py-2 text-sm disabled:opacity-40"
                >
                  {addLink.isPending ? <span className="inline-flex items-center justify-center gap-2"><Spinner /> Salvando link...</span> : "Salvar link"}
                </button>
              </div>
            )}
          </section>
        )}

        {tab === "exp" && (
          <section role="tabpanel" id={tabPanelId("recomendacao", "exp")} aria-labelledby={tabId("recomendacao", "exp")} tabIndex={0}>
            <h2 className="sr-only">Experiências</h2>
            {rec.experiences.length === 0 && <p className="text-neutral text-sm">Nenhuma ainda.</p>}
            <ul className="flex flex-col gap-2">
               {rec.experiences.map((exp) => (
                 <li key={exp.id} className="rounded-xl bg-surface p-4">
                  {editingExpId === exp.id ? (
                    <div className="flex flex-col gap-2">
                      <input
                        aria-label="Nota da experiência"
                        aria-valuetext={`${String(expRating).replace(".", ",")} de 5`}
                        type="range" min={1} max={5} step={0.5}
                        value={expRating}
                        onChange={(e) => setExpRating(Number(e.target.value))}
                      />
                      <span aria-hidden="true" className="text-sm text-center">★ {expRating}</span>
                      <textarea
                        aria-label="Comentário da experiência"
                        value={expComment}
                        onChange={(e) => setExpComment(e.target.value)}
                        placeholder="Comentário (opcional)"
                        className="min-h-11 rounded-xl border border-neutral/75 bg-background px-3 py-2 text-sm"
                      />
                      <label className="flex flex-col gap-1 text-sm text-neutral">
                        Data da experiência
                        <input
                          type="date"
                          value={expDate}
                          max={todayInputValue()}
                          onChange={(e) => setExpDate(e.target.value)}
                          className="min-h-11 rounded-xl border border-neutral/75 bg-background px-3 py-2 text-sm text-text"
                        />
                      </label>
                      {rec.places.length > 0 && (
                        <select
                          aria-label="Onde foi a experiência"
                          value={expPlaceId}
                          onChange={(e) => setExpPlaceId(e.target.value)}
                          className="min-h-11 rounded-xl border border-neutral/75 bg-background px-3 py-2 text-sm text-text"
                        >
                          <option value="">Onde foi? (opcional)</option>
                          {rec.places.map((rp) => (
                            <option key={rp.place.id} value={rp.place.id}>{rp.place.name}</option>
                          ))}
                        </select>
                      )}
                      <div className="flex gap-2">
                        <button
                          disabled={updateExperience.isPending}
                          onClick={() =>
                            updateExperience.mutate(
                              { expId: exp.id, rating: expRating, comment: expComment || undefined, placeId: expPlaceId || null, visitedAt: visitedAtIso(expDate) },
                              { onSuccess: () => setEditingExpId(null) },
                            )
                          }
                          className="min-h-11 rounded-xl bg-primary text-white px-4 py-1.5 text-sm disabled:opacity-60"
                        >
                          {updateExperience.isPending ? "Salvando..." : "Salvar"}
                        </button>
                        <button onClick={() => setEditingExpId(null)} className="min-h-11 text-neutral text-sm px-3">
                          Cancelar
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                    <div className="flex gap-3">
                        <AvatarPhoto url={exp.author.avatarUrl} name={exp.author.name} />
                        
                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="text-sm font-semibold text-text truncate">
                                  {exp.author.name}
                                </span>
                        
                                <span className="flex items-center gap-1 shrink-0 text-sm text-text">
                                  <Star
                                    size={14}
                                    aria-hidden="true"
                                    className="fill-amber text-amber"
                                  />
                                  <span>{Number(exp.rating)}<span className="sr-only"> de 5</span></span>
                                </span>
                              </div>
                        
                              <time dateTime={exp.visitedAt} className="mt-0.5 block text-xs text-neutral">
                                {formatVisitedAt(exp.visitedAt)}
                              </time>
                              {exp.place && (
                                <button
                                  type="button"
                                  onClick={() => router.push(`/locais/${exp.place!.id}`)}
                                  className="mt-0.5 inline-flex min-h-11 items-center text-xs text-primary-accent hover:underline truncate max-w-full text-left"
                                >
                                  {exp.place.name}
                                </button>
                              )}
                            </div>
                            
                            <button
                              type="button"
                              aria-label={`Editar experiência de ${exp.author.name}`}
                              onClick={() => {
                                setEditingExpId(exp.id);
                                setExpRating(Number(exp.rating));
                                setExpComment(exp.comment ?? "");
                                setExpPlaceId(exp.place?.id ?? "");
                                setExpDate(dateInputValue(exp.visitedAt));
                              }}
                              className="inline-flex h-11 w-11 shrink-0 items-center justify-center -mr-2 rounded-md text-neutral hover:text-text hover:bg-background transition-colors"
                            >
                              <Pencil size={14} aria-hidden="true" />
                            </button>
                          </div>
                            
                          {exp.comment && (
                            <p className="mt-2 text-sm leading-relaxed text-text">
                              {exp.comment}
                            </p>
                          )}
                        </div>
                      </div>
                    </>
                  )}
                 </li>
               ))}
             </ul>
            {!showExpForm ? (
              <button type="button" aria-expanded={showExpForm} onClick={() => { setExpDate(todayInputValue()); setShowExpForm(true); }} className="mt-3 min-h-11 text-sm text-primary-accent">
                 + nova experiência
              </button>
            ) : (
              <div className="mt-3 flex flex-col gap-2">
                <input aria-label="Nota da experiência" aria-valuetext={`${String(expRating).replace(".", ",")} de 5`} type="range" min={1} max={5} step={0.5} value={expRating} onChange={(e) => setExpRating(Number(e.target.value))} />
                <span aria-hidden="true" className="text-sm text-center">★ {expRating}</span>
                <textarea aria-label="Comentário da experiência" value={expComment} onChange={(e) => setExpComment(e.target.value)} placeholder="Comentário (opcional)" className="min-h-11 rounded-xl border border-neutral/75 bg-surface px-4 py-2 text-sm" />
                <label className="flex flex-col gap-1 text-sm text-neutral">
                  Data da experiência
                  <input
                    type="date"
                    value={expDate}
                    max={todayInputValue()}
                    onChange={(e) => setExpDate(e.target.value)}
                    className="min-h-11 rounded-xl border border-neutral/75 bg-surface px-4 py-2 text-sm text-text"
                  />
                </label>
                {rec.places.length > 0 && (
                  <select
                    aria-label="Onde foi a experiência"
                    value={expPlaceId}
                    onChange={(e) => setExpPlaceId(e.target.value)}
                    className="min-h-11 rounded-xl border border-neutral/75 bg-surface px-4 py-2 text-sm text-text"
                  >
                    <option value="">Onde foi? (opcional)</option>
                    {rec.places.map((rp) => (
                      <option key={rp.place.id} value={rp.place.id}>
                        {rp.place.name}
                      </option>
                    ))}
                  </select>
                )}
                <button
                  disabled={addExperience.isPending}
                  aria-busy={addExperience.isPending || undefined}
                  onClick={() =>
                    addExperience.mutate(
                      { rating: expRating, comment: expComment || undefined, placeId: expPlaceId || undefined, visitedAt: visitedAtIso(expDate) },
                      { onSuccess: () => { setShowExpForm(false); setExpComment(""); setExpPlaceId(""); } },
                    )
                  }
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary text-white py-2 text-sm disabled:opacity-60"
                >
                  {addExperience.isPending && <Spinner />}
                  {addExperience.isPending ? "Salvando..." : "Salvar"}
                </button>
              </div>
            )}
          </section>
        )}
      </div>

      {lightboxUrl && <Lightbox url={lightboxUrl} alt={`Foto de ${rec.name}`} onClose={() => setLightboxUrl(null)} />}
    </main>
  );
}