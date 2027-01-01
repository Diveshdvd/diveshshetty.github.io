import {
  el,
  button,
  fetchJSON,
  escapeText as esc,
  stamp,
  type Point,
  type Quake,
} from "./model";
export type City = { name: string; coords: Point | null; country?: string };
type Forecast = {
  current: {
    time: string;
    temperature_2m: number;
    relative_humidity_2m: number;
    wind_speed_10m: number;
    weather_code: number;
  };
  daily: {
    time: string[];
    temperature_2m_max: number[];
    temperature_2m_min: number[];
    precipitation_probability_max: number[];
  };
};
type Air = {
  current: { time: string; pm2_5: number; pm10: number; us_aqi: number };
};
const local = (s: string) => esc(s.replace("T", " ")) + " local time";
const num = (v: number, unit = "") => (Number.isFinite(v) ? v + unit : "—");
function sky(n: number) {
  if (!Number.isFinite(n)) return "Forecast";
  return n === 0
    ? "Clear sky"
    : n === 1
      ? "Mainly clear"
      : n === 2
        ? "Partly cloudy"
        : n === 3
          ? "Overcast"
          : n < 50
            ? "Fog"
            : n < 60
              ? "Drizzle"
              : n < 70
                ? "Rain"
                : n < 80
                  ? "Snow"
                  : n < 85
                    ? "Showers"
                    : n < 90
                      ? "Snow showers"
                      : "Thunderstorms";
}
function weather({ current: c, daily: d }: Forecast) {
  const min = Math.min(...d.temperature_2m_min.filter(Number.isFinite)),
    max = Math.max(...d.temperature_2m_max.filter(Number.isFinite));
  if (
    !Number.isFinite(c.temperature_2m) ||
    !d.time.length ||
    !Number.isFinite(min + max)
  )
    throw Error();
  const bars = d.time
    .map((t, i) => {
      const lo = d.temperature_2m_min[i],
        hi = d.temperature_2m_max[i],
        r = Math.max(1, max - min);
      if (!Number.isFinite(lo) || !Number.isFinite(hi)) return "<div>—</div>";
      const day = new Date(t + "T12:00:00Z").toLocaleDateString("en-GB", {
        weekday: "short",
        timeZone: "UTC",
      });
      return (
        "<div><b>" +
        day +
        "</b><span>" +
        num(Math.round(hi), "°") +
        '</span><i><em style="bottom:' +
        ((lo - min) / r) * 100 +
        "%;height:" +
        Math.max(3, ((hi - lo) / r) * 100) +
        '%"></em></i><span>' +
        num(Math.round(lo), "°") +
        "</span><small>" +
        num(d.precipitation_probability_max[i], "%") +
        "</small></div>"
      );
    })
    .join("");
  return (
    "<strong>" +
    num(c.temperature_2m, "°C") +
    "</strong> " +
    sky(c.weather_code) +
    "<p>Humidity " +
    num(c.relative_humidity_2m, "%") +
    " · Wind " +
    num(c.wind_speed_10m, " km/h") +
    '</p><div class="ws-bars">' +
    bars +
    "</div><small>Daily high / low · Chance of precipitation</small><small>" +
    local(c.time) +
    ' · <a href="https://open-meteo.com/">Open-Meteo ↗</a></small>'
  );
}
function air({ current: c }: Air) {
  const a = c.us_aqi;
  if (!Number.isFinite(a)) throw Error();
  const bins = [50, 100, 150, 200, 300],
    levels = [
      "Good",
      "Moderate",
      "Unhealthy for sensitive groups",
      "Unhealthy",
      "Very unhealthy",
      "Hazardous",
    ];
  const status = levels[bins.filter((b) => a > b).length];
  return (
    "<strong>" +
    num(a) +
    "</strong> US AQI<p>" +
    status +
    '</p><div class="ws-gauge"><i style="left:' +
    Math.max(0, Math.min(100, a / 5)) +
    '%"></i></div><div class="ws-row"><span>0</span><span>500</span></div><div class="ws-particles"><p>PM2.5 <b>' +
    num(c.pm2_5, " µg/m³") +
    "</b></p><p>PM10 <b>" +
    num(c.pm10, " µg/m³") +
    "</b></p></div><small>" +
    local(c.time) +
    ' · <a href="https://open-meteo.com/en/docs/air-quality-api">CAMS / Open-Meteo ↗</a></small>'
  );
}
let current: AbortController | undefined;
export function loadLocal(city: City) {
  current?.abort();
  current = new AbortController();
  const signal = current.signal;
  el("localplace").textContent = city.name;
  button("retry").onclick = () => loadLocal(city);
  const coords = city.coords;
  if (!coords) {
    for (const id of ["weather", "air"])
      el(id).textContent =
        "No reference coordinates. Choose a city to see conditions.";
    return;
  }
  const query = "?latitude=" + coords[1] + "&longitude=" + coords[0];
  async function update<T>(id: string, url: string, markup: (x: T) => string) {
    const box = el(id);
    box.textContent = "Checking local conditions…";
    try {
      const data = await fetchJSON(url, signal);
      if (!signal.aborted) box.innerHTML = markup(data);
    } catch {
      if (!signal.aborted)
        box.innerHTML =
          'This forecast is unavailable. <button class="ws-link">Try again</button>';
      if (!signal.aborted)
        box.querySelector("button")!.onclick = () => update(id, url, markup);
    }
  }
  void update(
    "weather",
    "https://api.open-meteo.com/v1/forecast" +
      query +
      "&current=temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=auto",
    weather,
  );
  void update(
    "air",
    "https://air-quality-api.open-meteo.com/v1/air-quality" +
      query +
      "&current=pm2_5,pm10,us_aqi&timezone=auto",
    air,
  );
}
export async function cities(q: string): Promise<City[]> {
  const data = await fetchJSON(
    "https://geocoding-api.open-meteo.com/v1/search?count=12&language=en&name=" +
      encodeURIComponent(q),
  );
  return (data.results ?? [])
    .filter(
      (c: { longitude: number; latitude: number }) =>
        Number.isFinite(c.longitude) && Number.isFinite(c.latitude),
    )
    .map(
      (c: {
        name: string;
        admin1?: string;
        country: string;
        longitude: number;
        latitude: number;
        country_code: string;
      }) => ({
        name: [c.name, c.admin1, c.country].filter(Boolean).join(", "),
        country: c.country_code,
        coords: [c.longitude, c.latitude],
      }),
    );
}
type Feature = {
  geometry: { coordinates: number[] };
  properties: { mag: number; time: number; place: string; url: string };
};
function parseFeed(
  data: { features: Feature[]; metadata: { generated: number } },
  archive: boolean,
) {
  if (
    !Array.isArray(data.features) ||
    !Number.isFinite(data.metadata.generated)
  )
    throw Error();
  const items: Quake[] = [];
  for (const f of data.features) {
    const [x, y, depth] = f.geometry?.coordinates ?? [];
    const { mag, time, place, url } = f.properties ?? {};
    if (
      ![x, y, depth, mag, time].every(Number.isFinite) ||
      Math.abs(x) > 180 ||
      Math.abs(y) > 90 ||
      mag < 4.5 ||
      !/^https:\/\/earthquake\.usgs\.gov\//.test(url)
    )
      continue;
    items.push({
      coords: [x, y],
      depth,
      mag,
      time,
      place: place || "Unnamed region",
      url,
    });
  }
  if (!items.length && data.features.length) throw Error();
  return {
    items: items.sort((a, b) => b.time - a.time),
    label:
      (archive ? "Saved week ending " : "Week ending ") +
      stamp(data.metadata.generated),
  };
}
export async function getQuakes() {
  try {
    return parseFeed(
      await fetchJSON(
        "https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_week.geojson",
      ),
      false,
    );
  } catch {
    return parseFeed(await fetchJSON("/worldscope/week.json"), true);
  }
}
