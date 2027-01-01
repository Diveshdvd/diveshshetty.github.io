// Explicit refresh, independent of Astro builds. Only replace validated datasets.
import { readFileSync, writeFileSync, copyFileSync, mkdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import iso from "i18n-iso-countries";
import { geoCentroid } from "d3-geo";
import { feature } from "topojson-client";
import assert from "node:assert/strict";
const read = (path) => JSON.parse(readFileSync(path, "utf8"));
const input = process.argv[2];
const get = (file, url) =>
  input
    ? read(input + "/" + file + ".json")
    : JSON.parse(
        execFileSync(
          "curl",
          ["-fsSL", "--max-time", "160", "--retry", "2", url],
          { maxBuffer: 15e6 },
        ),
      );
const base = "https://api.worldbank.org/v2/country";
const codes = [
  "SP.POP.TOTL",
  "NY.GDP.PCAP.CD",
  "SP.DYN.LE00.IN",
  "AG.LND.FRST.ZS",
  "EG.ELC.ACCS.ZS",
];
const start = 2000,
  end = new Date().getUTCFullYear() - 1;
const [meta, all] = get("countries", base + "?format=json&per_page=400");
assert.equal(meta.pages, 1);
const geo = read("node_modules/world-atlas/countries-50m.json");
const shapes = feature(geo, geo.objects.countries).features;
const names = new Intl.DisplayNames(["en"], { type: "region" });
const places = all
  .filter((c) => c.region.value !== "Aggregates")
  .map((c) => {
    const code = c.id,
      flag = c.iso2Code;
    const numeric = iso.alpha3ToNumeric(code);
    const shape = numeric && shapes.find((s) => s.id === numeric);
    const coords =
      c.latitude && c.longitude
        ? [+c.longitude, +c.latitude]
        : shape
          ? geoCentroid(shape)
          : null;
    const isGroup = code === "CHI";
    const name = isGroup ? c.name : names.of(flag);
    return {
      code,
      flag: isGroup ? "" : flag,
      name,
      region: c.region.value.trim(),
      city: c.capitalCity || "",
      coords: coords?.map((n) => +n.toFixed(4)) ?? null,
      map: shape?.properties?.name || { XKX: "Kosovo" }[code] || "",
      values: {},
    };
  })
  .sort((a, b) => a.name.localeCompare(b.name, "en"));
assert(places.length >= 210);
const updated = {};
for (const code of codes) {
  const [info, records] = get(
    code,
    base +
      "/all/indicator/" +
      code +
      "?date=" +
      start +
      ":" +
      end +
      "&format=json&per_page=10000",
  );
  assert(
    info.pages === 1 &&
      records.length > 5000 &&
      records[0].indicator.id === code,
  );
  updated[code] = info.lastupdated;
  for (const place of places) {
    const series = Array(end - start + 1).fill(null);
    for (const row of records)
      if (
        row.countryiso3code === place.code &&
        Number.isFinite(row.value) &&
        +row.date >= start &&
        +row.date <= end
      )
        series[row.date - start] = +row.value.toFixed(4);
    place.values[code] = series;
  }
}
const quakes = get(
  "quake",
  "https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_week.geojson",
);
assert(
  Number.isFinite(quakes.metadata.generated) && quakes.features.length > 0,
);
const out = "public/worldscope/";
mkdirSync(out + "flags", { recursive: true });
for (const p of places)
  if (p.flag)
    copyFileSync(
      "node_modules/country-flag-icons/3x2/" + p.flag + ".svg",
      out + "flags/" + p.flag + ".svg",
    );
writeFileSync(
  out + "atlas.json",
  JSON.stringify({ start, end, updated, places }),
);
writeFileSync(
  out + "week.json",
  JSON.stringify({
    metadata: { generated: quakes.metadata.generated },
    features: quakes.features.map(
      ({ geometry, properties: { mag, place, time, url } }) => ({
        geometry,
        properties: { mag, place, time, url },
      }),
    ),
  }),
);
writeFileSync(
  out + "licenses.txt",
  [
    "lucide",
    "country-flag-icons",
    "world-atlas",
    "d3-geo",
    "d3-array",
    "internmap",
    "topojson-client",
  ]
    .map(
      (n) => n + "\n" + readFileSync("node_modules/" + n + "/LICENSE", "utf8"),
    )
    .join("\n\n"),
);
console.log(
  places.length +
    " places, " +
    codes.length +
    " series, " +
    quakes.features.length +
    " events",
);
