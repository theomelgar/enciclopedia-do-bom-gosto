// Marca tipográfica (especificação de Theo, 2026-12-30): linha 1
// "ENCICLOPÉDIA" em caixa alta espaçada + "do" itálico minúsculo um pouco
// maior, em neutral; linha 2 "Bom Gosto" em Fraunces peso 300 com opsz
// 144, só "Gosto" itálico em primary-accent. Na capa, tudo em creme.
// Variantes: login 48px centrada com filetes laterais na linha 1,
// cabeçalho 28px, capa 54px centrada, Sidebar 30px.
const SIZES = { login: 48, header: 28, cover: 54, sidebar: 30 } as const;

export type BrandMarkVariant = keyof typeof SIZES;

export function BrandMark({
  variant,
  className = "",
}: {
  variant: BrandMarkVariant;
  className?: string;
}) {
  const size = SIZES[variant];
  const centered = variant === "login" || variant === "cover";
  const onCover = variant === "cover";
  const line1Size = Math.max(9, Math.round(size * 0.21));

  const line1 = (
    <span
      className={`font-display font-light uppercase leading-none ${
        onCover ? "text-cover-text" : "text-neutral"
      }`}
      style={{ fontSize: line1Size, letterSpacing: "0.32em" }}
    >
      Enciclopédia
      <span
        className="normal-case italic"
        style={{ fontSize: line1Size + 3, letterSpacing: "normal" }}
      >
        {" "}
        do
      </span>
    </span>
  );

  return (
    <span
      role="img"
      aria-label="Enciclopédia do Bom Gosto"
      className={`block leading-none ${centered ? "text-center" : ""} ${className}`}
    >
      <span aria-hidden="true" className="block">
        {variant === "login" ? (
          <span className="flex items-center justify-center gap-3">
            <span className="h-px w-7 shrink-0 bg-neutral/60" />
            {line1}
            <span className="h-px w-7 shrink-0 bg-neutral/60" />
          </span>
        ) : (
          line1
        )}
        <span
          className={`mt-1 block whitespace-nowrap font-display font-light leading-none ${
            onCover ? "text-cover-text" : "text-text"
          }`}
          style={{
            fontSize: size,
            fontVariationSettings: '"opsz" 144',
          }}
        >
          Bom{" "}
          <span className={`italic ${onCover ? "" : "text-primary-accent"}`}>
            Gosto
          </span>
        </span>
      </span>
    </span>
  );
}
