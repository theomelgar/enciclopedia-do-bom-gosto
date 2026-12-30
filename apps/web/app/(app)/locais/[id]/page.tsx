"use client";
import { useParams, useRouter } from "next/navigation";
import { PlaceLocationSection } from "@/components/PlaceLocationSection";
import { AvatarPhoto } from "@/components/AvatarPhoto";
import { useEffect, useState } from "react";
import { DAY_LABEL, usePlace, useUpdatePlace } from "@/hooks/use-place";
import { DAYS_OF_WEEK, UpdatePlaceInput } from "@ebg/shared-types";
import { CategoryAutocomplete } from "@/components/CategoryAutocomplete";
import { usePlaceCategories } from "@/hooks/use-categories";
import { MapPin, Pencil, MessageCircle, Phone, Globe, Instagram as InstagramIcon, User, Star } from "lucide-react";
import { ErrorState, StaleDataNotice } from "@/components/ErrorState";
import { useAddressSearch, type AddressSuggestion } from "@/hooks/use-address-search";
import { useDebounce } from "@/hooks/use-debounce";
import { PlaceMap } from "@/components/PlaceMap";
import { RecommendationCard } from "@/components/RecommendationCard";
import { DetailSkeleton, RecommendationCardsSkeleton, RowsSkeleton } from "@/components/Skeleton";
import { onTabListKeyDown, tabId, tabPanelId } from "@/lib/tabs";

export default function PlacePage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { data: place, isLoading, isPlaceholderData, error, refetch } = usePlace(id);
  // Loading granular: nome/endereço podem vir do cache (placeholder);
  // conteúdo e edição só com o detalhe real.
  const ready = !!place && !isPlaceholderData;
  const updatePlace = useUpdatePlace(id);
  const [showEdit, setShowEdit] = useState(false);
  const [form, setForm] = useState<UpdatePlaceInput>({});
  const [sameAsPhone, setSameAsPhone] = useState(true);
  const [tab, setTab] = useState<"info" | "exp">("info");

  // --- edição de endereço (reaproveita o mesmo fluxo do QuickAddSheet) ---
  const [editingAddress, setEditingAddress] = useState(false);
  const [addressQuery, setAddressQuery] = useState("");
  const [selectedAddress, setSelectedAddress] = useState<AddressSuggestion | null>(null);
  const [showManualAddress, setShowManualAddress] = useState(false);
  const [manualAddress, setManualAddress] = useState("");
  const debouncedAddressQuery = useDebounce(addressQuery);
  const addressSearch = useAddressSearch(selectedAddress ? "" : debouncedAddressQuery);

 function openEdit() {
    setForm({
       categoryName: place?.category?.name ?? "",
       phone: place?.phone ?? "",
       whatsapp: place?.whatsapp ?? "",
       instagram: place?.instagram ?? "",
       website: place?.website ?? "",
       notes: place?.notes ?? "",
       openingHours: place?.openingHours ?? {},
     });
     setSameAsPhone(!place?.whatsapp || place?.whatsapp === place?.phone);
    setEditingAddress(false);
    setAddressQuery(place?.address ?? "");
    setSelectedAddress(null);
    setShowManualAddress(false);
    setManualAddress("");
    setShowEdit(true);
   }

  function handleSaveWithAddress() {
    const addressPatch = !editingAddress
      ? {}
      : selectedAddress
        ? { address: selectedAddress.label, latitude: selectedAddress.latitude, longitude: selectedAddress.longitude }
        : manualAddress.trim()
          // endereço manual = sem geocoding; zera coords explicitamente pra não deixar geom desalinhado
          ? { address: manualAddress.trim(), latitude: null, longitude: null }
          : {};
      updatePlace.mutate({ ...form, ...addressPatch }, {
      onSuccess: () => setShowEdit(false),
    });
  }

  function field<K extends "categoryName" | "phone" | "whatsapp" | "instagram" | "website" | "notes">(key: K) {
    return {
      value: (form[key] as string) ?? "",
      onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
        setForm((f) => ({ ...f, [key]: e.target.value })),
    };
  }
  
  const cover = place?.photos?.[0]?.url;

  // Título dinâmico só no cliente, após autenticação (nome privado fora do HTML inicial).
  useEffect(() => {
    if (place?.name) document.title = `${place.name} · Enciclopédia do Bom Gosto`;
  }, [place?.name]);

  if (isLoading && !place) return <DetailSkeleton />;

  return (
    <main id="conteudo" tabIndex={-1} className="min-h-screen flex flex-col">
        {/* Hero só existe quando há foto real — sem cover, tudo cabe numa linha compacta */}
      {cover && (
        <div className="relative h-40 bg-surface">
          <img src={cover} alt={`Foto de ${place?.name ?? "local"}`} className="h-full w-full object-cover" />
          <button
            type="button"
            aria-label="Voltar"
            onClick={() => router.back()}
            className="absolute top-3 left-3 h-11 w-11 rounded-full bg-background/90 flex items-center justify-center text-lg shadow-sm"
          >
            <span aria-hidden="true">←</span>
          </button>
        </div>
      )}

      <div className="p-4 flex flex-col gap-4">
        <header className="flex items-center gap-3">
          {!cover && (
            <button type="button" aria-label="Voltar" onClick={() => router.back()} className="inline-flex h-11 w-11 items-center justify-center text-2xl shrink-0">
              <span aria-hidden="true">←</span>
            </button>
          )}
          <span aria-hidden="true" className="h-10 w-10 rounded-lg bg-surface flex items-center justify-center text-xl shrink-0">
            <MapPin aria-hidden="true" size={20} className="text-primary-accent" />
          </span>
          <div className="min-w-0 flex-1">
            <h1 className="font-display text-xl text-text truncate">{place?.name ?? "Local"}</h1>
            {place?.category?.name && <p className="text-neutral text-sm">{place.category.name}</p>}
          </div>
        </header>

        {error && !place && (
          <ErrorState
            message="Não deu pra carregar este local. Confira sua conexão e tente de novo."
            onRetry={() => refetch()}
          />
        )}
        {error && place && <StaleDataNotice onRetry={() => refetch()} />}
        <section className="flex flex-col gap-2" aria-busy={isLoading}>
          <h2 className="font-display text-base text-text">O que encontram aqui</h2>

          {isPlaceholderData && <RecommendationCardsSkeleton count={4} />}
          {ready && place.recommendations.length === 0 && (
            <p className="text-neutral text-sm">Nenhuma Recommendation vinculada ainda.</p>
          )}

          {ready && (
            <ul aria-label={`Recomendações em ${place.name}`} className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {place.recommendations.map(({ recommendation: rec, lastPrice }) => (
                <li key={rec.id}>
                  <RecommendationCard
                    recommendation={rec}
                    price={lastPrice}
                    onClick={() => router.push(`/recomendacoes/${rec.id}`)}
                  />
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Itens do lugar primeiro; localização e perto daqui depois
            (Theo, 2026-12-29 às 19:52: quem abre um lugar quer ver antes
            o que encontra nele, não o que tem perto). */}
        {place && (
          <PlaceLocationSection
            placeId={place.id}
            placeName={place.name}
            address={place.address}
            neighborhood={place.neighborhood}
            city={place.city}
            state={place.state}
            zipCode={place.zipCode}
            latitude={place.latitude}
            longitude={place.longitude}
          />
        )}

        <div
          className="flex border-b border-neutral/20 -mx-4 px-4"
          role="tablist"
          aria-label="Detalhes do local"
          onKeyDown={(e) => onTabListKeyDown(e, ["info", "exp"] as const, setTab)}
        >
          <button
            type="button"
            role="tab"
            id={tabId("local", "info")}
            aria-selected={tab === "info"}
            aria-controls={tabPanelId("local", "info")}
            tabIndex={tab === "info" ? 0 : -1}
            onClick={() => setTab("info")}
            className={`min-h-11 px-4 py-3 text-sm font-medium border-b-2 transition-colors ${
              tab === "info" ? "border-primary-accent text-primary-accent" : "border-transparent text-neutral"
            }`}
          >
            Informações
          </button>
          <button
            type="button"
            role="tab"
            id={tabId("local", "exp")}
            aria-selected={tab === "exp"}
            aria-controls={tabPanelId("local", "exp")}
            tabIndex={tab === "exp" ? 0 : -1}
            onClick={() => setTab("exp")}
            className={`min-h-11 px-4 py-3 text-sm font-medium border-b-2 transition-colors ${
              tab === "exp" ? "border-primary-accent text-primary-accent" : "border-transparent text-neutral"
            }`}
          >
            Experiências
          </button>
        </div>

        {isPlaceholderData && <RowsSkeleton count={3} label="Carregando informações do local" />}

        {ready && tab === "info" && (
          <section role="tabpanel" id={tabPanelId("local", "info")} aria-labelledby={tabId("local", "info")} tabIndex={0} className="flex flex-col gap-3">
            <h2 className="sr-only">Informações</h2>
            {place && !showEdit && (
              <button
                type="button"
                aria-expanded={showEdit}
                onClick={openEdit}
                className="min-h-11 self-start flex items-center gap-1.5 rounded-full border border-neutral/75 bg-surface px-4 py-1.5 text-primary-accent text-sm font-medium"
              >
                <Pencil size={14} aria-hidden="true" /> Editar informações
              </button>
             )}

            {!showEdit && (
              <>
                {(place?.phone || place?.whatsapp) && (
                   <div className="flex gap-2 flex-wrap">
                     {place!.whatsapp && (
                      <a href={`https://wa.me/${place!.whatsapp}`} aria-label={`WhatsApp de ${place!.name}`} className="flex min-h-11 items-center gap-1.5 px-4 py-2 rounded-xl border border-neutral/75 bg-surface text-sm">
                        <MessageCircle size={15} aria-hidden="true" /> WhatsApp
                       </a>
                     )}
                     {place!.phone && place!.phone !== place!.whatsapp && (
                      <a href={`tel:${place!.phone}`} aria-label={`Ligar para ${place!.name}`} className="flex min-h-11 items-center gap-1.5 px-4 py-2 rounded-xl border border-neutral/75 bg-surface text-sm">
                        <Phone size={15} aria-hidden="true" /> Ligar
                       </a>
                     )}
                     {place!.website && (
                      <a href={place!.website} target="_blank" rel="noreferrer" aria-label={`Site de ${place!.name} (abre em nova aba)`} className="flex min-h-11 items-center gap-1.5 px-4 py-2 rounded-xl border border-neutral/75 bg-surface text-sm">
                        <Globe size={15} aria-hidden="true" /> Site
                       </a>
                     )}
                     {place!.instagram && (
                      <a href={`https://instagram.com/${place!.instagram}`} target="_blank" rel="noreferrer" aria-label={`Instagram de ${place!.name} (abre em nova aba)`} className="flex min-h-11 items-center gap-1.5 px-4 py-2 rounded-xl border border-neutral/75 bg-surface text-sm">
                        <InstagramIcon size={15} aria-hidden="true" /> Instagram
                       </a>
                     )}
                   </div>
                 )}
                {place?.openingHours && Object.keys(place.openingHours).length > 0 && (
                  <>
                  <h3 className="font-display text-base text-text">Horário de funcionamento</h3>
                  <ul className="text-sm text-text flex flex-col gap-0.5">
                    {DAYS_OF_WEEK.map((day) => {
                      const h = place.openingHours?.[day];
                      if (h === undefined) return null;
                      return (
                        <li key={day} className="flex justify-between">
                          <span className="text-neutral">{DAY_LABEL[day]}</span>
                          <span>{h ? `${h.open} – ${h.close}` : "Fechado"}</span>
                        </li>
                      );
                    })}
                  </ul>
                  </>
                )}
                {place?.notes && <p className="text-text text-sm whitespace-pre-wrap">{place.notes}</p>}
                {!place?.phone && !place?.whatsapp && !place?.website && !place?.instagram && !place?.notes && !place?.openingHours && (
                  <p className="text-neutral text-sm">Nenhuma informação cadastrada ainda.</p>
                )}
              </>
            )}

            {showEdit && (
               <div className="flex flex-col gap-2 rounded-xl bg-surface p-4">
                {/* Endereço — read-only até o usuário pedir explicitamente pra trocar (evita re-geocodificar sem querer) */}
                <div className="flex flex-col gap-2">
                  <span id="endereco-local-label" className="text-sm text-neutral">Endereço</span>
                  {!editingAddress ? (
                    <button
                      type="button"
                      aria-expanded={editingAddress}
                      aria-label={`Alterar endereço de ${place?.name ?? "local"}`}
                      onClick={() => setEditingAddress(true)}
                      className="flex min-h-11 items-center gap-2 rounded-xl border border-neutral/75 bg-background px-3 py-2 text-sm text-left"
                    >
                      <MapPin size={14} aria-hidden="true" className="text-primary-accent shrink-0" />
                      <span className="flex-1 truncate text-text">{place?.address ?? "Não informado"}</span>
                      <span className="text-primary-accent shrink-0">alterar</span>
                    </button>
                  ) : (
                    <div className="flex flex-col gap-2">
                      <input
                        aria-label="Buscar novo endereço"
                        autoFocus
                        value={addressQuery}
                        onChange={(e) => { setAddressQuery(e.target.value); setSelectedAddress(null); setShowManualAddress(false);}}
                        placeholder="Buscar novo endereço..."
                        className="min-h-11 rounded-xl border border-neutral/75 bg-background px-3 py-2 text-sm"
                      />
                      {selectedAddress && (
                        <>
                          <div className="rounded-xl bg-background px-3 py-2 flex justify-between items-center gap-2">
                            <span className="flex items-center gap-1.5 text-sm text-text min-w-0">
                              <MapPin size={14} aria-hidden="true" className="text-primary-accent shrink-0" />
                              <span className="truncate">{selectedAddress.label}</span>
                            </span>
                            <button
                              type="button"
                              onClick={() => setSelectedAddress(null)}
                              className="min-h-11 px-2 text-sm text-primary-accent shrink-0"
                            >
                              Trocar
                            </button>
                          </div>
                          <PlaceMap latitude={selectedAddress.latitude} longitude={selectedAddress.longitude} height={160} label={`Mapa do endereço selecionado: ${selectedAddress.label}`} />
                        </>
                      )}
                      {!selectedAddress && addressSearch.data && addressSearch.data.length > 0 && (
                        <div className="flex flex-col gap-1.5">
                          {addressSearch.data.map((s) => (
                            <button
                              key={s.id}
                              type="button"
                              onClick={() => setSelectedAddress(s)}
                              className="min-h-11 text-left rounded-xl border border-neutral/75 bg-background px-3 py-2 text-sm hover:bg-background/70"
                            >
                              {s.label}
                            </button>
                          ))}
                        </div>
                      )}
                      {!selectedAddress &&
                        !addressSearch.isLoading &&
                        addressSearch.data?.length === 0 &&
                        debouncedAddressQuery.trim().length > 2 && (
                          <div className="flex flex-col gap-2">
                            <p className="text-xs text-neutral">Não encontramos esse endereço automaticamente.</p>
                            {!showManualAddress ? (
                              <button
                                type="button"
                                aria-expanded={showManualAddress}
                                onClick={() => setShowManualAddress(true)}
                                className="min-h-11 text-left text-sm text-primary-accent"
                              >
                                Digitar endereço manualmente
                              </button>
                            ) : (
                              <input
                                aria-label="Endereço manual"
                                autoFocus
                                value={manualAddress}
                                onChange={(e) => setManualAddress(e.target.value)}
                                placeholder="Endereço (sem mapa — geocodificação manual)"
                                className="min-h-11 rounded-xl border border-neutral/75 bg-background px-3 py-2 text-sm"
                              />
                            )}
                          </div>
                        )}
                      <button
                        type="button"
                          onClick={() => {
                          setEditingAddress(false);
                          setSelectedAddress(null);
                          setShowManualAddress(false);
                          setManualAddress("");
                          setAddressQuery(place?.address ?? "");
                        }}                        className="min-h-11 self-start px-2 text-sm text-neutral"
                      >
                        Cancelar troca de endereço
                      </button>
                    </div>
                  )}
                </div>

                <CategoryAutocomplete
                  value={form.categoryName ?? ""}
                  onChange={(name) => setForm((f) => ({ ...f, categoryName: name }))}
                  useSearch={usePlaceCategories}
                />                <input
                  aria-label="Telefone ou WhatsApp"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  placeholder="Telefone / WhatsApp"
                  value={form.phone ?? ""}
                  onChange={(e) => {
                    const v = e.target.value;
                    setForm((f) => ({ ...f, phone: v, ...(sameAsPhone ? { whatsapp: v } : {}) }));
                  }}
                  className="min-h-11 rounded-xl border border-neutral/75 bg-background px-3 py-2 text-sm"
                />
                <label className="flex min-h-11 items-center gap-2 text-sm text-neutral">
                  <input
                    type="checkbox"
                    checked={sameAsPhone}
                    onChange={(e) => {
                      setSameAsPhone(e.target.checked);
                      if (e.target.checked) setForm((f) => ({ ...f, whatsapp: f.phone }));
                    }}
                  />
                  WhatsApp é o mesmo número
                </label>
                {!sameAsPhone && (
                  <input aria-label="WhatsApp" type="tel" inputMode="tel" placeholder="WhatsApp" {...field("whatsapp")} className="min-h-11 rounded-xl border border-neutral/75 bg-background px-3 py-2 text-sm" />
                )}
                <input aria-label="Instagram, usuário sem arroba" autoComplete="off" autoCapitalize="none" spellCheck={false} placeholder="Instagram (usuário, sem @)" {...field("instagram")} className="min-h-11 rounded-xl border border-neutral/75 bg-background px-3 py-2 text-sm" />
                <input aria-label="Site" type="url" inputMode="url" placeholder="Site" {...field("website")} className="min-h-11 rounded-xl border border-neutral/75 bg-background px-3 py-2 text-sm" />
                <textarea aria-label="Notas do local" placeholder="Notas" {...field("notes")} className="min-h-11 rounded-xl border border-neutral/75 bg-background px-3 py-2 text-sm" />
                <div className="flex flex-col gap-1">
                  <h3 className="text-sm text-neutral">Horário de funcionamento</h3>
                  {DAYS_OF_WEEK.map((day) => {
                    const h = form.openingHours?.[day];
                    const closed = h === null || h === undefined;
                    return (
                      <div key={day} className="flex items-center gap-2 text-sm">
                        <span className="w-16 shrink-0 text-text">{DAY_LABEL[day]}</span>
                        <label className="flex min-h-11 items-center gap-2 text-neutral">
                          <input
                            aria-label={`${DAY_LABEL[day]} aberto`}
                            type="checkbox"
                            checked={!closed}
                            onChange={(e) =>
                              setForm((f) => ({
                                ...f,
                                openingHours: {
                                  ...f.openingHours,
                                  [day]: e.target.checked ? { open: "09:00", close: "18:00" } : null,
                                },
                              }))
                            }
                          />
                          aberto
                        </label>
                        {!closed && (
                          <>
                            <input
                              aria-label={`${DAY_LABEL[day]} abre às`}
                              type="time"
                              value={h?.open ?? "09:00"}
                              onChange={(e) =>
                                setForm((f) => ({
                                  ...f,
                                  openingHours: { ...f.openingHours, [day]: { open: e.target.value, close: h?.close ?? "18:00" } },
                                }))
                              }
                              className="min-h-11 rounded-lg border border-neutral/75 bg-background px-2 py-1"
                            />
                            <span aria-hidden="true" className="text-neutral">–</span>
                            <input
                              aria-label={`${DAY_LABEL[day]} fecha às`}
                              type="time"
                              value={h?.close ?? "18:00"}
                              onChange={(e) =>
                                setForm((f) => ({
                                  ...f,
                                  openingHours: { ...f.openingHours, [day]: { open: h?.open ?? "09:00", close: e.target.value } },
                                }))
                              }
                              className="min-h-11 rounded-lg border border-neutral/75 bg-background px-2 py-1"
                            />
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>
                <div className="flex gap-2 mt-1">
                  <button
                    type="button"
                    disabled={updatePlace.isPending}
                    onClick={handleSaveWithAddress}
                    className="min-h-11 flex-1 rounded-xl bg-primary text-white py-2 text-sm disabled:opacity-60"
                  >
                    {updatePlace.isPending ? "Salvando..." : "Salvar"}
                  </button>
                  <button type="button" onClick={() => setShowEdit(false)} className="min-h-11 text-neutral text-sm px-3">
                    Cancelar
                  </button>
                </div>
              </div>
            )}
          </section>
        )}

        {ready && tab === "exp" && (
          <section role="tabpanel" id={tabPanelId("local", "exp")} aria-labelledby={tabId("local", "exp")} tabIndex={0} className="flex flex-col gap-2">
            <h2 className="sr-only">Experiências</h2>
            {place && place.experiences?.length === 0 && <p className="text-neutral text-sm">Nenhuma experiência ainda.</p>}
            {place?.experiences && place.experiences.length > 0 && (
              <ul aria-label={`Experiências em ${place.name}`} className="flex flex-col gap-2">
            {place.experiences.map((exp) => (
             <li key={exp.id}>
              {/* Avatar é botão próprio (amplia a foto, pedido de Theo em
                  2026-12-29 às 19:19); o restante do card continua levando
                  à recomendação. Sem botão dentro de botão. */}
              <div className="flex gap-3 rounded-xl border border-neutral/20 bg-surface px-4 py-3">
                  <AvatarPhoto url={exp.author.avatarUrl} name={exp.author.name} />
                  <button
                    type="button"
                    aria-label={`Experiência de ${exp.author.name} em ${exp.recommendation.name}, nota ${exp.rating} de 5`}
                    onClick={() => router.push(`/recomendacoes/${exp.recommendation.id}`)}
                    className="min-h-11 min-w-0 flex-1 text-left transition-colors hover:bg-surface/80"
                  >
                  
                  <div className="min-w-0 flex-1">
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
                        <span>{exp.rating}<span className="sr-only"> de 5</span></span>
                      </span>
                    </div>
                  
                    <p className="mt-0.5 text-xs text-neutral truncate">
                      <span className="text-primary-accent">
                        {exp.recommendation.name}
                      </span>
                    </p>
                  
                    {exp.comment && (
                      <p className="mt-2 text-sm leading-relaxed text-text">
                        {exp.comment}
                      </p>
                    )}
                  </div>
                  </button>
              </div>
             </li>
            ))}
              </ul>
            )}
          </section>
        )}
      </div>
    </main>
  );
}