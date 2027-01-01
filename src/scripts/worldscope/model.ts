export const metrics = [
  {
    key: "population",
    name: "Population",
    id: "SP.POP.TOTL",
    bins: [1e6, 5e6, 20e6, 50e6, 100e6, 500e6],
    note: "The estimated number of people living in the country or territory at midyear.",
  },
  {
    key: "gdp",
    name: "GDP per person",
    id: "NY.GDP.PCAP.CD",
    bins: [1000, 3000, 6000, 15000, 35000, 65000],
    note: "Annual economic output per resident in current US dollars. Prices and exchange rates can change this figure.",
  },
  {
    key: "life",
    name: "Life expectancy",
    id: "SP.DYN.LE00.IN",
    bins: [55, 60, 65, 70, 75, 80],
    note: "Years a newborn could expect to live if mortality rates for that year stayed the same.",
  },
  {
    key: "forest",
    name: "Forest cover",
    id: "AG.LND.FRST.ZS",
    bins: [5, 10, 20, 35, 50, 70],
    note: "The share of land covered by forests, including planted forests. Agricultural tree crops are excluded.",
  },
  {
    key: "power",
    name: "Electricity access",
    id: "EG.ELC.ACCS.ZS",
    bins: [30, 50, 70, 85, 95, 99],
    note: "The share of people with access to electricity. This measure does not describe how often the power goes out.",
  },
];
export type Metric = (typeof metrics)[number];
export type Point = [number, number];
export type Place = {
  name: string;
  code: string;
  flag: string;
  region: string;
  city: string;
  coords: Point | null;
  map: string;
  values: Record<string, (number | null)[]>;
};
export type Atlas = {
  start: number;
  end: number;
  updated: Record<string, string>;
  places: Place[];
};
export type Quake = {
  coords: Point;
  depth: number;
  place: string;
  time: number;
  mag: number;
  url: string;
};
export type Layer = {
  place: Place;
  other?: Place;
  year: number;
  metric: Metric;
  start: number;
  quakes?: Quake[];
  event?: Quake;
};
export const palette = [
  "#19435c",
  "#1c5773",
  "#1f7288",
  "#208f99",
  "#2bb4aa",
  "#5ed8ba",
  "#b6f8ce",
];
export function valueOf(p: Place, l: Layer) {
  return p.values[l.metric.id][l.year - l.start] ?? null;
}
export function format(v: number | null, m: Metric, exact = false) {
  if (v === null || !Number.isFinite(v)) return "No data";
  if (m.key === "population")
    return exact
      ? v.toLocaleString("en-US")
      : v.toLocaleString("en-US", {
          notation: "compact",
          maximumFractionDigits: 2,
        });
  if (m.key === "gdp")
    return (
      "$" + v.toLocaleString("en-US", { maximumFractionDigits: exact ? 2 : 0 })
    );
  return (
    v.toLocaleString("en-US", { maximumFractionDigits: exact ? 3 : 1 }) +
    (m.key === "life" ? " years" : "%")
  );
}
export const clamp = (x: number, a: number, b: number) =>
  Math.min(b, Math.max(a, x));
export function escapeText(value: unknown) {
  return String(value).replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt(0) + ";");
}
export function flag(p: Place) {
  return p.flag
    ? '<img alt="" loading="lazy" width="33" height="22" src="/worldscope/flags/' +
        p.flag +
        '.svg">'
    : "";
}
export function stamp(t: number) {
  return new Date(t).toISOString().slice(0, 16).replace("T", " ") + " UTC";
}
export function el<T extends HTMLElement = HTMLElement>(id: string) {
  return document.getElementById("ws-" + id) as T;
}
export const button = (id: string) => el<HTMLButtonElement>(id);
export const select = (id: string) => el<HTMLSelectElement>(id);
export function pressed(b: HTMLElement, on: boolean) {
  b.setAttribute("aria-pressed", String(on));
}
export async function fetchJSON(path: string, signal?: AbortSignal) {
  const timeout = AbortSignal.timeout(14000);
  const res = await fetch(path, {
    signal: signal ? AbortSignal.any([timeout, signal]) : timeout,
    credentials: "omit",
    referrerPolicy: "no-referrer",
  });
  if (!res.ok) throw Error("Request failed");
  return res.json();
}
