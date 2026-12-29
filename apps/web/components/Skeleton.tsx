"use client";

export function Skeleton({ className = "" }: { className?: string }) {
  return <div aria-hidden="true" className={`animate-pulse rounded-xl bg-surface ${className}`} />;
}

export function RecommendationCardsSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div role="status" aria-label="Carregando recomendações" className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      {Array.from({ length: count }).map((_, index) => (
        <div key={index} className="relative h-44 overflow-hidden rounded-2xl bg-surface">
          <Skeleton className="absolute inset-0 rounded-none" />
          <div className="absolute inset-x-0 bottom-0 flex flex-col gap-2 p-3">
            <Skeleton className="h-4 w-4/5 bg-background/70" />
            <Skeleton className="h-3 w-2/5 bg-background/60" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function CollectionCardsSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div role="status" aria-label="Carregando coleções" className="grid grid-cols-2 gap-3 p-4">
      {Array.from({ length: count }).map((_, index) => (
        <Skeleton key={index} className="aspect-square rounded-2xl" />
      ))}
    </div>
  );
}

export function RowsSkeleton({ count = 4, label = "Carregando" }: { count?: number; label?: string }) {
  return (
    <div role="status" aria-label={label} className="flex flex-col gap-2">
      {Array.from({ length: count }).map((_, index) => (
        <div key={index} className="flex items-center gap-3 rounded-xl bg-surface p-3">
          <Skeleton className="h-12 w-12 shrink-0 rounded-full bg-background/70" />
          <div className="flex flex-1 flex-col gap-2">
            <Skeleton className="h-4 w-1/2 bg-background/70" />
            <Skeleton className="h-3 w-1/3 bg-background/60" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function DetailSkeleton() {
  return (
    <main id="conteudo" tabIndex={-1} className="min-h-screen bg-background p-4">
      <div role="status" aria-label="Carregando detalhes">
      <div className="flex flex-col gap-5">
        <div className="flex items-center gap-3">
          <Skeleton className="h-10 w-10 rounded-full" />
          <div className="flex flex-1 flex-col gap-2">
            <Skeleton className="h-6 w-2/3" />
            <Skeleton className="h-4 w-1/3" />
          </div>
        </div>
        <Skeleton className="h-56 w-full rounded-2xl" />
        <div className="flex gap-2">
          <Skeleton className="h-10 flex-1 rounded-full" />
          <Skeleton className="h-10 flex-1 rounded-full" />
          <Skeleton className="h-10 flex-1 rounded-full" />
        </div>
        <RowsSkeleton count={3} label="Carregando conteúdo" />
      </div>
      </div>
    </main>
  );
}

// Skeleton do detalhe de Recommendation com a MESMA geometria do detalhe
// final (feedback de teste de Theo, 2026-12-29): cabeçalho, veredito,
// Coleções, Marca, Fotos em tiles de 128px e tabs — nada de foto hero que
// depois "anda" para a região de fotos quando os dados chegam.
export function RecommendationDetailSkeleton() {
  return (
    <main id="conteudo" tabIndex={-1} aria-busy="true" className="min-h-screen flex flex-col md:pb-8">
      <div role="status" aria-label="Carregando detalhes">
        <div className="p-4 flex flex-col gap-5">
          <div className="flex items-center gap-3">
            <Skeleton className="h-11 w-11 shrink-0 rounded-full" />
            <div className="flex-1 min-w-0">
              <Skeleton className="h-7 w-2/3" />
            </div>
            <Skeleton className="h-11 w-11 shrink-0 rounded-full" />
            <Skeleton className="h-11 w-11 shrink-0 rounded-full" />
          </div>
          <div className="flex min-h-11 items-center gap-2 flex-wrap">
            <Skeleton className="h-11 w-32 rounded-full" />
            <Skeleton className="h-11 w-24 rounded-full" />
          </div>
          <section>
            <Skeleton className="mb-2 h-5 w-24" />
            <div className="flex gap-2 flex-wrap">
              <Skeleton className="h-11 w-32 rounded-full" />
              <Skeleton className="h-11 w-28 rounded-full" />
            </div>
          </section>
          <section>
            <Skeleton className="mb-2 h-5 w-16" />
            <Skeleton className="h-11 w-36 rounded-full" />
          </section>
          <section>
            <Skeleton className="mb-2 h-5 w-16" />
            <div className="flex gap-2 flex-wrap">
              <Skeleton className="h-32 w-32 rounded-xl" />
              <Skeleton className="h-32 w-32 rounded-xl" />
            </div>
          </section>
        </div>
        <div className="border-b border-neutral/20">
          <div className="flex px-4">
            <Skeleton className="my-2 mr-2 h-[30px] w-16" />
            <Skeleton className="my-2 mr-2 h-[30px] w-20" />
            <Skeleton className="my-2 h-[30px] w-24" />
          </div>
        </div>
        <div className="p-4">
          <RowsSkeleton count={3} label="Carregando conteúdo" />
        </div>
      </div>
    </main>
  );
}

export function AppSkeleton() {
  return (
    <main id="conteudo" tabIndex={-1} className="min-h-screen bg-background p-4">
      <div role="status" aria-label="Carregando aplicativo">
      <div className="flex flex-col gap-6">
        <Skeleton className="h-12 w-full rounded-xl" />
        <Skeleton className="h-40 w-full rounded-2xl" />
        <div className="flex gap-3 overflow-hidden">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-20 w-20 shrink-0 rounded-xl" />
          ))}
        </div>
        <RecommendationCardsSkeleton count={4} />
      </div>
      </div>
    </main>
  );
}

export function Spinner({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-block shrink-0 animate-spin rounded-full border-2 border-current border-t-transparent ${className}`}
    />
  );
}
