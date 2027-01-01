import { el, format, escapeText as esc, type Layer, type Place } from "./model";
export function chart(l: Layer, last: number, choose: (year: number) => void) {
  const { start, year, metric, place, other } = l;
  const series = other ? [place, other] : [place];
  const values = series
    .flatMap((p) => p.values[metric.id])
    .filter((n): n is number => n !== null);
  const lo = Math.min(...values),
    hi = Math.max(...values);
  if (!values.length) {
    el("chart").textContent = "There are no observations for this series.";
    return;
  }
  const x = (i: number) => 55 + (257 * i) / (last - start);
  const y = (v: number) => (hi === lo ? 46 : 84 - (74 * (v - lo)) / (hi - lo));
  const points = (p: Place) => p.values[metric.id].slice(0, last - start + 1);
  const line = (p: Place, k: number) => {
    const color = k ? "var(--aqua)" : "var(--accent)";
    let d = "",
      area = "",
      dots = "",
      first = -1;
    const data = points(p);
    data.forEach((v, i) => {
      if (v === null) return;
      if (first === -1) first = i;
      const cmd = (first === i ? "M" : "L") + x(i) + "," + y(v);
      d += cmd;
      area += cmd;
      const end = data[i + 1] == null;
      if (i === year - start || (first === i && end))
        dots +=
          '<circle cx="' +
          x(i) +
          '" cy="' +
          y(v) +
          '" r="4" fill="' +
          color +
          '" stroke="var(--surface)" stroke-width="1.6"/>';
      if (end) {
        area += "L" + x(i) + ",93L" + x(first) + ",93Z";
        first = -1;
      }
    });
    return (
      (!k && !other ? '<path d="' + area + '" fill="url(#ws-tint)"/>' : "") +
      '<path d="' +
      d +
      '" fill="none" stroke="' +
      color +
      '" stroke-width="2.5" stroke-linejoin="round"/>' +
      dots
    );
  };
  const host = el("chart");
  const ticks = hi === lo ? [lo] : [hi, lo];
  const labels = ticks
    .map((v) => {
      const value =
        metric.key === "gdp"
          ? "$" +
            v.toLocaleString("en-US", {
              notation: "compact",
              maximumFractionDigits: 1,
            })
          : format(v, metric).replace(" years", " yr");
      return (
        '<text x="0" y="' +
        (y(v) + 3) +
        '" font-size="10" fill="var(--sub)" font-family="var(--mono)">' +
        value +
        "</text>"
      );
    })
    .join("");

  host.innerHTML =
    '<svg viewBox="0 0 320 98" role="img" aria-label="' +
    esc(metric.name) +
    " trend from " +
    start +
    " to " +
    last +
    '"><defs><linearGradient id="ws-tint" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#ff6038" stop-opacity=".34"/><stop offset="1" stop-color="#ff6038" stop-opacity="0"/></linearGradient></defs><path d="M55 10H312M55 47H312M55 84H312" stroke="var(--edge)" stroke-dasharray="4 4"/><path d="M' +
    x(year - start) +
    ' 5V93" stroke="var(--muted)" stroke-dasharray="3 3"/>' +
    labels +
    series.map(line).join("") +
    '</svg><div class="ws-row" style="margin-left:14%"><span>' +
    start +
    "</span><span>" +
    Math.round((last + start) / 2) +
    "</span><span>" +
    last +
    '</span></div><div class="ws-chart-tip" hidden></div>';
  const svg = host.querySelector("svg")!,
    tip = host.querySelector<HTMLElement>(".ws-chart-tip")!;
  function nearest(e: MouseEvent) {
    const box = svg.getBoundingClientRect();
    return Math.max(
      0,
      Math.min(
        last - start,
        Math.round(
          ((((e.clientX - box.left) / box.width) * 320 - 55) / 257) *
            (last - start),
        ),
      ),
    );
  }
  svg.onpointermove = (e) => {
    const i = nearest(e);
    tip.hidden = false;
    tip.textContent = [
      String(i + start),
      ...series.map((p) => p.name + " · " + format(points(p)[i], metric, true)),
    ].join("\n");
  };
  svg.onpointerleave = () => (tip.hidden = true);
  svg.onclick = (e) => choose(start + nearest(e));
}
