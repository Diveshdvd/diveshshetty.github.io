import { createMap } from "./map";
import { chart } from "./chart";
import { getQuakes, loadLocal, cities, type City } from "./feeds";
import {
  el,
  button,
  select,
  pressed,
  metrics,
  format,
  valueOf,
  palette,
  fetchJSON,
  clamp,
  stamp,
  flag,
  escapeText as esc,
  type Layer,
  type Atlas,
  type Place,
  type Quake,
} from "./model";

function init(atlas: Atlas) {
  const { start, end, places, updated } = atlas;
  const byCode = (s: string | null) => places.find((p) => p.code === s);
  const params = new URLSearchParams(location.search);
  const layer: Layer = {
    place: byCode(params.get("place")) || byCode("IND")!,
    other: byCode(params.get("compare")),
    metric: metrics.find((m) => m.key === params.get("layer")) || metrics[0],
    year: end,
    start,
  };
  if (layer.place === layer.other) layer.other = undefined;
  const map = createMap(
    places,
    (p) => choose(p),
    (q) => showEvent(q, true),
  );
  const slider = el<HTMLInputElement>("year"),
    compare = select("compare");
  const choices = Array.from(
    document.querySelectorAll<HTMLButtonElement>("#scope [data-layer]"),
  );
  const dialog = el<HTMLDialogElement>("dialog"),
    content = el("content");
  let saved: Place[] = [];
  try {
    const codes = JSON.parse(localStorage.getItem("ws-places") || "[]");
    if (Array.isArray(codes))
      saved = places.filter((p) => codes.includes(p.code));
  } catch {}
  let last = end,
    timer = 0,
    toastTimer = 0;
  function toast(s: string) {
    clearTimeout(toastTimer);
    el("toast").hidden = false;
    el("toast").textContent = s;
    toastTimer = window.setTimeout(() => (el("toast").hidden = true), 2400);
  }
  function modal(title: string, html: string, download = false) {
    stop();
    el("dialog-title").textContent = title;
    content.innerHTML = html;
    button("export").hidden = !download;
    dialog.showModal();
    content.scrollTop = 0;
  }
  button("close").onclick = () => dialog.close();
  dialog.onclick = (e) => {
    if (
      e.target === dialog &&
      (e.offsetX < 0 ||
        e.offsetX > dialog.clientWidth ||
        e.offsetY < 0 ||
        e.offsetY > dialog.clientHeight)
    )
      dialog.close();
  };
  function saveStatus() {
    const active = saved.includes(layer.place),
      b = button("save");
    pressed(b, active);
    b.title = active ? "Remove from saved places" : "Save place";
    b.setAttribute("aria-label", b.title);
  }
  button("save").onclick = () => {
    const p = layer.place,
      was = saved.includes(p);
    saved = was ? saved.filter((x) => x !== p) : [...saved, p];
    saveStatus();
    try {
      localStorage.setItem(
        "ws-places",
        JSON.stringify(saved.map((x) => x.code)),
      );
      toast(was ? "Removed " + p.name : "Saved " + p.name);
    } catch {
      toast("Saved list updated for this tab only.");
    }
  };
  function pickList() {
    content.querySelectorAll<HTMLButtonElement>("[data-code]").forEach(
      (b) =>
        (b.onclick = () => {
          dialog.close();
          choose(byCode(b.dataset.code!)!);
        }),
    );
  }
  button("saved").onclick = () => {
    modal(
      "Saved places",
      saved.length
        ? saved
            .map(
              (p) =>
                '<button class="ws-item" data-code="' +
                p.code +
                '">' +
                flag(p) +
                esc(p.name) +
                "<small>" +
                esc(p.city) +
                "</small></button>",
            )
            .join("")
        : "<p>Use the bookmark on a country profile to save it on this device.</p>",
    );
    pickList();
  };
  button("share").onclick = async () => {
    const u = new URL(location.pathname, location.origin);
    u.searchParams.set("place", layer.place.code);
    u.searchParams.set("layer", layer.quakes ? "quakes" : layer.metric.key);
    if (layer.quakes) u.searchParams.set("min", select("strength").value);
    else {
      u.searchParams.set("year", String(layer.year));
      if (layer.other) u.searchParams.set("compare", layer.other.code);
    }
    if (map.isFlat()) u.searchParams.set("view", "map");
    try {
      await navigator.clipboard.writeText(u.href);
      toast("View link copied");
    } catch {
      modal(
        "Share this view",
        '<input aria-label="View link" readonly value="' + esc(u.href) + '"/>',
      );
      content.querySelector("input")!.select();
    }
  };
  const search = el<HTMLInputElement>("search"),
    results = el("options");
  const norm = (s: string) =>
    s
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .trim();
  let active = 0,
    matches: Place[] = [];
  function closeResults() {
    results.hidden = true;
    search.setAttribute("aria-expanded", "false");
    search.removeAttribute("aria-activedescendant");
  }
  function focusResult(i: number) {
    active = i;
    const opts = Array.from(results.querySelectorAll("button"));
    opts.forEach((b, j) => b.setAttribute("aria-selected", String(i === j)));
    if (opts[i]) {
      search.setAttribute("aria-activedescendant", opts[i].id);
      if (
        opts[i].offsetTop < results.scrollTop ||
        opts[i].offsetTop + opts[i].offsetHeight >
          results.scrollTop + results.clientHeight
      )
        results.scrollTop = opts[i].offsetTop;
    } else search.removeAttribute("aria-activedescendant");
  }
  const aliases: Record<string, string> = {
    GBR: "uk|britain|england|great britain",
    TUR: "turkey",
    ARE: "uae",
    USA: "america",
    CIV: "ivory coast",
    UKR: "kyiv",
    CZE: "czech republic",
  };
  function suggest() {
    const q = norm(search.value);
    matches = q
      ? places
          .filter((p) =>
            norm(
              [p.name, p.city, p.code, p.flag, aliases[p.code]].join(" "),
            ).includes(q),
          )
          .sort((a, b) => score(b) - score(a))
          .slice(0, 12)
      : places;
    function score(p: Place) {
      return [
        p.name,
        p.city,
        p.code,
        p.flag,
        ...(aliases[p.code] ?? "").split("|"),
      ].some((x) => norm(x) === q)
        ? 3
        : norm(p.name).startsWith(q)
          ? 2
          : norm(p.city).startsWith(q)
            ? 1
            : 0;
    }
    results.innerHTML =
      matches
        .map(
          (p, i) =>
            '<button tabindex="-1" class="ws-item" id="ws-option-' +
            i +
            '" role="option">' +
            flag(p) +
            esc(p.name) +
            "<small>" +
            esc(p.city) +
            "</small></button>",
        )
        .join("") || "<p>No places found. Try a country name or code.</p>";
    results.hidden = false;
    search.setAttribute("aria-expanded", "true");
    results.scrollTop = 0;
    focusResult(0);
    results
      .querySelectorAll("button")
      .forEach((b, i) => (b.onclick = () => choose(matches[i])));
  }
  search.oninput = search.onfocus = suggest;
  search.onclick = () => {
    if (results.hidden) suggest();
  };
  search.onkeydown = (e) => {
    if (e.key === "Escape") {
      closeResults();
      search.blur();
      return;
    }
    if (e.key === "Enter" && !results.hidden && matches[active])
      choose(matches[active]);
    if (["ArrowDown", "ArrowUp"].includes(e.key)) {
      e.preventDefault();
      if (results.hidden) suggest();
      else if (matches.length)
        focusResult(
          (active + (e.key === "ArrowDown" ? 1 : -1) + matches.length) %
            matches.length,
        );
    }
  };
  document.addEventListener("keydown", (e) => {
    if (e.key === "/" && !dialog.open && document.activeElement !== search) {
      e.preventDefault();
      search.focus();
    }
  });
  for (const ev of ["pointerdown", "focusin"])
    document.addEventListener(ev, (e) => {
      if (!search.parentElement!.contains(e.target as Node)) closeResults();
    });
  function choose(p: Place, city?: City) {
    stop();
    search.value = "";
    closeResults();
    search.blur();
    layer.place = p;
    if (layer.other === p) layer.other = undefined;
    layer.quakes = undefined;
    layer.event = undefined;
    el("region").textContent = p.region;
    el("place").innerHTML = flag(p) + esc(p.name);
    el("city").textContent = p.city ? "Reference city · " + p.city : p.code;
    saveStatus();
    compare.innerHTML =
      '<option value="">Compare with another country</option>' +
      places
        .filter((x) => x !== p)
        .map(
          (x) => '<option value="' + x.code + '">' + esc(x.name) + "</option>",
        )
        .join("");
    compare.value = layer.other?.code || "";
    render(true);
    loadLocal(
      city || {
        name: p.city ? p.city + ", " + p.name : p.name,
        coords: p.coords,
      },
    );
  }
  button("findcity").onclick = () => {
    modal(
      "Find a city",
      '<form><input required minlength="2" aria-label="City name" placeholder="Enter a city, e.g. Mumbai"><button class="ws-btn">Search</button></form><div role="status">Choose a city to load its weather and air quality and open the corresponding country profile.</div>',
    );
    const input = content.querySelector("input")!,
      box = content.querySelector("div")!;
    input.focus();
    let request = 0;
    content.querySelector("form")!.onsubmit = async (e) => {
      e.preventDefault();
      const id = ++request;
      box.textContent = "Looking up cities…";
      try {
        const found = await cities(input.value.trim());
        if (id !== request) return;
        box.innerHTML =
          found
            .map((c) => '<button class="ws-item">' + esc(c.name) + "</button>")
            .join("") || "No cities found. Try another spelling.";
        box.querySelectorAll("button").forEach(
          (b, i) =>
            (b.onclick = () => {
              const city = found[i],
                p = places.find((x) => x.flag && x.flag === city.country);
              dialog.close();
              if (p) choose(p, city);
              else loadLocal(city);
            }),
        );
      } catch {
        if (id === request)
          box.textContent = "City search is unavailable. Try again.";
      }
    };
  };
  function order() {
    return places
      .filter((p) => valueOf(p, layer) !== null)
      .sort((a, b) => valueOf(b, layer)! - valueOf(a, layer)!);
  }
  function ranking() {
    const list = order(),
      m = layer.metric;
    const rank = (p: Place) =>
      list.findIndex((x) => valueOf(x, layer) === valueOf(p, layer)) + 1;
    modal(
      m.name + " · " + layer.year,
      "<p>" +
        list.length +
        " reporting economies · World Bank</p>" +
        list
          .map(
            (p) =>
              '<button class="ws-item" data-code="' +
              p.code +
              '"><span>' +
              rank(p) +
              "</span>" +
              flag(p) +
              esc(p.name) +
              "<b>" +
              format(valueOf(p, layer), m, true) +
              "</b></button>",
          )
          .join(""),
      true,
    );
    pickList();
    button("export").onclick = () => {
      const rows = [
        "Rank,ISO3,Economy,Year,Indicator,Value,Source",
        ...list.map((p) =>
          [
            rank(p),
            p.code,
            '"' + p.name.replaceAll('"', '""') + '"',
            layer.year,
            m.id,
            valueOf(p, layer),
            "World Bank",
          ].join(","),
        ),
      ];
      const link = document.createElement("a");
      link.href = URL.createObjectURL(
        new Blob([rows.join("\r\n")], { type: "text/csv;charset=utf-8" }),
      );
      link.download = "WorldScope-" + m.key + "-" + layer.year + ".csv";
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    };
  }
  button("rank").onclick = button("table").onclick = ranking;
  function stop() {
    clearInterval(timer);
    timer = 0;
    pressed(button("play"), false);
    button("play").setAttribute("aria-label", "Play timeline");
  }
  function setYear(v: number) {
    stop();
    layer.year = clamp(v, start, last);
    render();
  }
  slider.oninput = () => setYear(+slider.value);
  button("play").onclick = () => {
    if (timer) {
      stop();
      return;
    }
    if (layer.year === last) layer.year = start;
    render();
    pressed(button("play"), true);
    button("play").setAttribute("aria-label", "Pause timeline");
    timer = window.setInterval(() => {
      layer.year++;
      render();
      if (layer.year >= last) stop();
    }, 850);
  };
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stop();
  });
  compare.onchange = () => {
    layer.other = byCode(compare.value);
    render();
  };
  function changeMetric(i: number) {
    stop();
    if (i === metrics.length) {
      void seismic();
      return;
    }
    layer.metric = metrics[i];
    const wasQuakes = !!layer.quakes;
    layer.quakes = undefined;
    layer.event = undefined;
    last = latestYear();
    layer.year = Math.min(layer.year, last);
    render(wasQuakes);
  }
  function latestYear(metric = layer.metric) {
    let y = end;
    while (
      y > start &&
      places.filter((p) => p.values[metric.id][y - start] !== null).length < 100
    )
      y--;
    return y;
  }
  choices.forEach((b, i) => (b.onclick = () => changeMetric(i)));
  function legend() {
    if (layer.quakes) {
      el("legend").innerHTML =
        '<b>Magnitude</b><span class="ws-dots"><i></i> 4.5+ <i></i> 5+ <i></i> 6+</span>';
      return;
    }
    const m = layer.metric;
    const label = (v: number) => format(v, m).replace(" years", " yr");
    el("legend").innerHTML =
      "<b>" +
      m.name +
      '</b><div class="ws-scale">' +
      palette
        .map(
          (color, i) =>
            '<i title="' +
            (i
              ? label(m.bins[i - 1]) + " and above"
              : "Below " + label(m.bins[0])) +
            '" style="background:' +
            color +
            '"></i>',
        )
        .join("") +
      '</div><div class="ws-row"><span>&lt;' +
      label(m.bins[0]) +
      "</span><span>" +
      label(m.bins.at(-1)!) +
      "+</span></div>";
  }
  function render(center = false) {
    const { place: p, year, metric: m, other } = layer,
      quakes = !!layer.quakes;
    choices.forEach((b, i) =>
      pressed(b, i === (quakes ? metrics.length : metrics.indexOf(m))),
    );
    el("timeline").hidden = el("profile").hidden = quakes;
    el("seismic").hidden = el("quake-bar").hidden = !quakes;
    const source = el<HTMLAnchorElement>("source");
    source.href = quakes
      ? "https://earthquake.usgs.gov/earthquakes/feed/v1.0/geojson.php"
      : "https://data.worldbank.org/indicator/" + m.id;
    source.firstChild!.textContent = quakes
      ? "USGS "
      : "World Bank · " + year + " ";
    el("note").textContent = quakes
      ? "Select a marker or an event to see its location, depth and time."
      : m.note + " Grey indicates no data.";
    map.update(layer, center);
    legend();
    if (quakes) return;
    const v = valueOf(p, layer),
      list = order(),
      rank = list.findIndex((x) => valueOf(x, layer) === v) + 1;
    slider.min = String(start);
    slider.max = String(last);
    slider.value = String(year);
    slider.style.setProperty(
      "--fill",
      (100 * (year - start)) / (last - start) + "%",
    );
    el("date").textContent = String(year);
    el("years").innerHTML = [
      start,
      start + 5,
      start + 10,
      start + 15,
      start + 20,
      last,
    ]
      .map(
        (y) =>
          '<span style="left:' +
          (100 * (y - start)) / (last - start) +
          '%">' +
          y +
          "</span>",
      )
      .join("");
    el("metric").textContent = m.name + " · " + year;
    button("rank").textContent = rank
      ? "#" + rank + " of " + list.length
      : "Unranked";
    el("number").textContent = format(v, m);
    el("number").title = format(v, m, true);
    const before = p.values[m.id][year - start - 1];
    const change = el("change");
    if (other)
      change.innerHTML =
        '<span class="ws-key"></span>' +
        esc(p.name) +
        '　<span class="ws-key second"></span>' +
        esc(other.name) +
        " · " +
        format(valueOf(other, layer), m);
    else if (v === null)
      change.textContent = "No figure published for this year.";
    else if (before != null && before > 0) {
      const delta = (100 * (v - before)) / before;
      change.innerHTML =
        "<b>" +
        (delta > 0 ? "+" : "") +
        delta.toFixed(2) +
        "%</b> since " +
        (year - 1);
    } else change.textContent = format(v, m, true);
    chart(layer, last, setYear);
    const host = el("other");
    host.innerHTML = metrics
      .filter((x) => x !== m)
      .map((x) => {
        const v = p.values[x.id][year - start];
        const otherVal = other?.values[x.id][year - start];
        return (
          '<button data-key="' +
          x.key +
          '"><span>' +
          x.name +
          "</span><b>" +
          format(v, x) +
          "</b>" +
          (other ? "<b>" + format(otherVal ?? null, x) + "</b>" : "") +
          "</button>"
        );
      })
      .join("");
    host
      .querySelectorAll("button")
      .forEach(
        (b) =>
          (b.onclick = () =>
            changeMetric(metrics.findIndex((x) => x.key === b.dataset.key))),
      );
  }
  let events: Quake[] | undefined,
    busy = false;
  function showEvent(q: Quake, scroll: boolean) {
    layer.event = q;
    map.update(layer, true);
    el("detail").innerHTML =
      "<b>M " +
      q.mag.toFixed(1) +
      " · " +
      esc(q.place) +
      "</b><p>" +
      stamp(q.time) +
      " · " +
      q.depth.toFixed(1) +
      ' km deep</p><a href="' +
      esc(q.url) +
      '" target="_blank" rel="noreferrer">USGS event report ↗</a>';
    el("events")
      .querySelectorAll("button")
      .forEach((b, i) => {
        pressed(b, layer.quakes?.[i] === q);
        if (scroll && layer.quakes?.[i] === q)
          el("events").scrollTop = b.offsetTop;
      });
  }
  function filterEvents() {
    if (!layer.quakes || !events) return;
    const selected = (layer.quakes = events.filter(
      (q) => q.mag >= +select("strength").value,
    ));
    layer.event = undefined;
    el("summary").textContent = selected.length + " events · Seven days";
    el("events").innerHTML = selected
      .map(
        (q) =>
          "<button><b>M " +
          q.mag.toFixed(1) +
          "</b><span>" +
          esc(q.place) +
          "<small>" +
          stamp(q.time) +
          "</small></span></button>",
      )
      .join("");
    el("events")
      .querySelectorAll("button")
      .forEach((b, i) => (b.onclick = () => showEvent(selected[i], false)));
    el("events").scrollTop = 0;
    if (selected.length) showEvent(selected[0], false);
    else {
      el("detail").textContent =
        "No events at this magnitude. Try a lower threshold.";
      map.update(layer, true);
    }
  }
  async function seismic(refresh = false) {
    layer.quakes = [];
    layer.event = undefined;
    render(true);
    if (busy) return;
    if (events && !refresh) {
      filterEvents();
      return;
    }
    busy = true;
    button("refresh").disabled = true;
    el("feed").textContent = "Checking USGS…";
    el("summary").textContent = "Loading events…";
    el("detail").textContent = el("events").textContent = "";
    try {
      const data = await getQuakes();
      events = data.items;
      el("feed").textContent = data.label;
      filterEvents();
    } catch {
      events = undefined;
      el("feed").textContent = "Feed unavailable";
      el("summary").textContent =
        "Could not load earthquakes. Use Refresh to retry.";
    } finally {
      busy = false;
      button("refresh").disabled = false;
    }
  }
  select("strength").onchange = filterEvents;
  button("refresh").onclick = () => void seismic(true);
  last = latestYear();
  const commonYear = Math.min(...metrics.map((m) => latestYear(m)));
  layer.year = clamp(
    Number.parseInt(params.get("year") || "", 10) || commonYear,
    start,
    last,
  );
  el("updated").textContent =
    "World Development Indicators · " +
    start +
    "–" +
    end +
    " · Source updated " +
    [...new Set(Object.values(updated))].join(", ") +
    ". Select a layer for its original series. The selected country is highlighted in orange. The comparison country has a white outline.";
  el("app").hidden = false;
  el("loading").hidden = true;
  stop();
  if (params.get("view") === "map") map.view(true);
  choose(layer.place);
  if (params.get("layer") === "quakes") {
    const min = params.get("min");
    if (min && ["4.5", "5", "6"].includes(min)) select("strength").value = min;
    void seismic();
  }
}
fetchJSON("/worldscope/atlas.json")
  .then(init)
  .catch((error) => {
    console.error(error);
    el("loading").hidden = false;
    el("loading").innerHTML =
      'Unable to load the atlas. <a class="ws-link" href="">Reload WorldScope</a>';
  });
