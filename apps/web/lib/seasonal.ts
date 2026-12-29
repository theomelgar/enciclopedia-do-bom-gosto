// Sugestão sazonal configurável (Theo, 2026-12-29 às 20:03: "Deixa
// configurado para a pessoa poder escolher."): liga/desliga e
// granularidade mês ou dia, escolhidos no Perfil e lidos na Home.
// Preferência do aparelho, sem conta nem notificação.
export type SeasonalGranularity = "month" | "day";

const ON_KEY = "ebg-sazonal";
const GRANULARITY_KEY = "ebg-sazonal-granularidade";

export function seasonalEnabled(): boolean {
  return window.localStorage.getItem(ON_KEY) !== "off";
}

export function setSeasonalEnabled(on: boolean) {
  window.localStorage.setItem(ON_KEY, on ? "on" : "off");
}

export function seasonalGranularity(): SeasonalGranularity {
  return window.localStorage.getItem(GRANULARITY_KEY) === "day" ? "day" : "month";
}

export function setSeasonalGranularity(g: SeasonalGranularity) {
  window.localStorage.setItem(GRANULARITY_KEY, g);
}
