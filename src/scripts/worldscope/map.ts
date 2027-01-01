import {
  geoOrthographic,
  geoNaturalEarth1,
  geoPath,
  geoGraticule10,
  geoDistance,
  type GeoProjection,
} from "d3-geo";
import { feature } from "topojson-client";
import type { Topology, GeometryCollection } from "topojson-specification";
import low from "world-atlas/countries-110m.json";
import high from "world-atlas/countries-50m.json?url";
import {
  el,
  button,
  pressed,
  clamp,
  valueOf,
  format,
  palette,
  fetchJSON,
  type Layer,
  type Point,
  type Place,
  type Quake,
} from "./model";

type World = Topology<{ countries: GeometryCollection<{ name: string }> }>;
const features = (data: World) =>
  feature(data, data.objects.countries).features;
const graticule = geoGraticule10();
const sphere = { type: "Sphere" } as const;
const distance = (x: number, y: number, p: Point) =>
  Math.hypot(x - p[0], y - p[1]);
const wrap = (v: number) => ((((v + 180) % 360) + 360) % 360) - 180;
const coord = (n: number, pos: string, neg: string) =>
  Math.abs(n).toFixed(1) + "°" + (n >= 0 ? pos : neg);

export function createMap(
  places: Place[],
  pick: (p: Place) => void,
  openEvent: (q: Quake) => void,
) {
  const canvas = el<HTMLCanvasElement>("map"),
    ctx = canvas.getContext("2d")!,
    tip = el("tip");
  const byShape = new Map(places.filter((p) => p.map).map((p) => [p.map, p]));
  const coarse = features(low as unknown as World);
  let fine = coarse;
  let state: Layer,
    flat = false,
    zoom = 1,
    lon = 60,
    lat = 23,
    shiftX = 0,
    shiftY = 0;
  let w = 0,
    h = 0,
    scale = 1,
    dpr = 1,
    projection: GeoProjection,
    anim = 0,
    frame = 0;
  let drag:
    | {
        x: number;
        y: number;
        lon: number;
        lat: number;
        dx: number;
        dy: number;
        moved: boolean;
        id: number;
      }
    | undefined;
  let hits: { path: Path2D; place: Place }[] = [],
    dots: { pt: Point; q: Quake }[] = [];
  const reduced = matchMedia("(prefers-reduced-motion:reduce)");
  const isLight = () => document.documentElement.dataset.theme === "light";
  const visible = (c: Point) =>
    flat || geoDistance([lon, lat], c) < Math.PI / 2;
  function draw() {
    if (!state || !w || !h) return;
    const light = isLight(),
      moving = !!drag?.moved || !!anim;
    const cx = w / 2,
      cy = h / 2 - 4;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    if (flat) {
      scale = Math.min(w / 5.65, (h - 44) / 2.95) * zoom;
      projection = geoNaturalEarth1()
        .scale(scale)
        .translate([cx + shiftX, cy + shiftY]);
    } else {
      scale = Math.min(w * 0.45, h * 0.448) * zoom;
      projection = geoOrthographic()
        .rotate([-lon, -lat])
        .translate([cx, cy])
        .scale(scale)
        .clipAngle(90);
    }
    const path = geoPath(projection.precision(moving ? 1.5 : 0.45));
    const bounds = new Path2D(path(sphere) ?? "");
    ctx.save();
    ctx.shadowColor = light ? "#387b9c50" : "#2dd6ff66";
    ctx.shadowBlur = flat ? 10 : 28 * dpr;
    ctx.fillStyle = light ? "#e1f4fa" : "#0d253c";
    ctx.fill(bounds);
    ctx.restore();
    ctx.save();
    ctx.clip(bounds);
    const ocean = ctx.createRadialGradient(
      cx - scale * 0.26,
      cy - scale * 0.38,
      0,
      cx,
      cy,
      scale * 1.05,
    );
    ocean.addColorStop(0, light ? "#f3fcff" : "#153b54");
    ocean.addColorStop(1, light ? "#aad4e3" : "#051423");
    if (!flat) {
      ctx.fillStyle = ocean;
      ctx.fill(bounds);
    }
    ctx.strokeStyle = light ? "#558fa743" : "#7fd7f02d";
    ctx.lineWidth = 0.6;
    ctx.stroke(new Path2D(path(graticule) ?? ""));
    hits = [];
    dots = [];
    const outlines: { shape: Path2D; color: string }[] = [];
    for (const land of moving ? coarse : fine) {
      const d = path(land);
      if (!d) continue;
      const shape = new Path2D(d),
        p = byShape.get(land.properties.name);
      const v = p ? valueOf(p, state) : null;
      const selected = !!p && p === state.place,
        secondary = !!p && p === state.other;
      const fill = state.quakes
        ? light
          ? "#73a6af"
          : "#275267"
        : v === null
          ? light
            ? "#a6adb1"
            : "#45515d"
          : palette[state.metric.bins.filter((t) => v >= t).length];
      ctx.fillStyle = selected && !state.quakes ? "#ff683d" : fill;
      ctx.strokeStyle = light ? "#ffffffaa" : "#081d2a";
      ctx.lineWidth = 0.65;
      ctx.fill(shape);
      ctx.stroke(shape);
      if (p && !moving) hits.push({ path: shape, place: p });
      if ((selected || secondary) && !state.quakes)
        outlines.push({ shape, color: selected ? "#ffcca1" : "#fff" });
    }
    if (!flat) {
      const shade = ctx.createRadialGradient(
        cx - scale * 0.33,
        cy - scale * 0.41,
        0,
        cx,
        cy,
        scale,
      );
      shade.addColorStop(0, "#b3fff616");
      shade.addColorStop(0.5, "#00081400");
      shade.addColorStop(0.92, light ? "#12385630" : "#00081c80");
      shade.addColorStop(1, light ? "#cff7ff75" : "#76e2ff55");
      ctx.fillStyle = shade;
      ctx.fill(bounds);
    }
    for (const { shape, color } of outlines) {
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.6;
      ctx.stroke(shape);
    }
    ctx.restore();
    ctx.strokeStyle = light ? "#477c9473" : "#9ce4fb99";
    ctx.lineWidth = 1.1;
    ctx.stroke(bounds);
    function dot(pt: Point, r: number, color: string, active = false) {
      ctx.beginPath();
      ctx.arc(...pt, r + 5, 0, Math.PI * 2);
      ctx.fillStyle = color + "4a";
      ctx.fill();
      ctx.strokeStyle = active ? "#ffffff" : "#fff8";
      ctx.lineWidth = active ? 1.8 : 0.7;
      ctx.beginPath();
      ctx.arc(...pt, r, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.stroke();
    }
    if (state.quakes) {
      for (const q of state.quakes) {
        if (!visible(q.coords)) continue;
        const pt = projection(q.coords)!;
        dots.push({ pt, q });
        dot(
          pt,
          3 + (q.mag - 4.5) * 2.1,
          q.mag >= 6 ? "#ff464c" : q.mag >= 5 ? "#ff8345" : "#ffcf64",
          q === state.event,
        );
      }
      if (state.event && visible(state.event.coords)) {
        const q = state.event;
        dot(
          projection(q.coords)!,
          3 + (q.mag - 4.5) * 2.1,
          q.mag >= 6 ? "#ff464c" : q.mag >= 5 ? "#ff8345" : "#ffcf64",
          true,
        );
        ctx.beginPath();
        ctx.arc(...projection(q.coords)!, 13, 0, 2 * Math.PI);
        ctx.strokeStyle = light ? "#162526" : "#fff";
        ctx.stroke();
      }
    } else {
      for (const p of [state.other, state.place]) {
        if (!p?.coords || !visible(p.coords)) continue;
        const pt = projection(p.coords)!;
        if (pt[0] < 0 || pt[0] > w || pt[1] < 0 || pt[1] > h) continue;
        dot(pt, 4, p === state.place ? "#ff673a" : "#19a798", true);
        if (p !== state.place || moving) continue;
        const label = p.name;
        ctx.font = "600 13px Inter, sans-serif";
        const len = ctx.measureText(label).width + 24;
        const x = clamp(pt[0] - len / 2, 4, w - len - 4),
          y = pt[1] - 47;
        ctx.fillStyle = "#0c151ff5";
        ctx.strokeStyle = "#fff4";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(x, y, len, 28, 7);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(pt[0], y + 33);
        ctx.lineTo(pt[0] - 6, y + 27);
        ctx.lineTo(pt[0] + 6, y + 27);
        ctx.fill();
        ctx.fillStyle = "#fff";
        ctx.fillText(label, x + 12, y + 18);
      }
    }
    el("coordinates").textContent = flat
      ? "Natural Earth"
      : coord(lat, "N", "S") + "  " + coord(lon, "E", "W");
  }
  function queue() {
    if (!frame)
      frame = requestAnimationFrame(() => {
        frame = 0;
        draw();
      });
  }
  function size() {
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    dpr = Math.min(2, devicePixelRatio);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    draw();
  }
  function cancel() {
    cancelAnimationFrame(anim);
    anim = 0;
    tip.hidden = true;
  }
  function center(point?: Point | null, smooth = true) {
    cancel();
    shiftX = shiftY = 0;
    zoom = 1;
    const [x, y] = point || [60, 23];
    const target = wrap(x - (state.quakes ? 0 : 13)),
      from = lon,
      delta = wrap(target - lon),
      startY = lat,
      endY = clamp(y, -80, 80);
    if (flat || reduced.matches || !smooth) {
      lon = target;
      lat = endY;
      draw();
      return;
    }
    const start = performance.now();
    const turn = (now: number) => {
      const t = clamp((now - start) / 650, 0, 1),
        amount = 1 - (1 - t) ** 3;
      lon = wrap(from + amount * delta);
      lat = startY + (endY - startY) * amount;
      anim = t < 1 ? requestAnimationFrame(turn) : 0;
      draw();
    };
    anim = requestAnimationFrame(turn);
  }
  function reset(smooth = true) {
    center(state.quakes ? state.event?.coords : state.place.coords, smooth);
  }
  function pan(x: number, y: number) {
    cancel();
    if (flat) {
      shiftX = clamp(x, -w * zoom * 0.46, w * zoom * 0.46);
      shiftY = clamp(y, -h * zoom * 0.46, h * zoom * 0.46);
    } else {
      lon = wrap(x);
      lat = clamp(y, -89, 89);
    }
    queue();
  }
  function magnify(ratio: number) {
    cancel();
    const prev = zoom;
    zoom = clamp(zoom * ratio, flat ? 1 : 0.75, 7);
    shiftX *= zoom / prev;
    shiftY *= zoom / prev;
    queue();
  }
  function hit(x: number, y: number): Place | Quake | undefined {
    if (state.quakes)
      return dots
        .filter((d) => distance(x, y, d.pt) < 13)
        .sort((a, b) => distance(x, y, a.pt) - distance(x, y, b.pt))[0]?.q;
    return hits.find((h) => ctx.isPointInPath(h.path, x * dpr, y * dpr))?.place;
  }
  canvas.onpointerdown = (e) => {
    if (e.button !== 0 || drag) return;
    cancel();
    canvas.setPointerCapture(e.pointerId);
    drag = {
      x: e.clientX,
      y: e.clientY,
      lon,
      lat,
      dx: shiftX,
      dy: shiftY,
      moved: false,
      id: e.pointerId,
    };
  };
  canvas.onpointermove = (e) => {
    if (drag) {
      if (drag.id !== e.pointerId) return;
      const dx = e.clientX - drag.x,
        dy = e.clientY - drag.y;
      if (Math.hypot(dx, dy) > 4) drag.moved = true;
      if (drag.moved)
        flat
          ? pan(drag.dx + dx, drag.dy + dy)
          : pan(drag.lon - (dx / scale) * 66, drag.lat + (dy / scale) * 66);
      return;
    }
    if (anim || e.pointerType === "touch") return;
    const p = hit(e.offsetX, e.offsetY);
    canvas.style.cursor = p ? "pointer" : "grab";
    tip.hidden = !p;
    if (p) {
      tip.textContent =
        "mag" in p
          ? "M " + p.mag.toFixed(1) + " · " + p.place
          : p.name + " · " + format(valueOf(p, state), state.metric);
      tip.style.left = clamp(e.offsetX + 12, 6, w - tip.offsetWidth - 6) + "px";
      tip.style.top = clamp(e.offsetY + 16, 5, h - tip.offsetHeight - 5) + "px";
    }
  };
  canvas.onpointerleave = () => (tip.hidden = true);
  canvas.onpointercancel = () => {
    drag = undefined;
    queue();
  };
  canvas.onpointerup = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const moved = drag.moved;
    drag = undefined;
    queue();
    if (!moved) {
      const p = hit(e.offsetX, e.offsetY);
      if (p) "mag" in p ? openEvent(p) : pick(p);
    }
  };
  canvas.onkeydown = (e) => {
    if (e.key === "+" || e.key === "=") magnify(1.35);
    else if (e.key === "-") magnify(1 / 1.35);
    else if (e.key === "Home") reset();
    else if (e.key.startsWith("Arrow")) {
      const dx = +(e.key === "ArrowRight") - +(e.key === "ArrowLeft"),
        dy = +(e.key === "ArrowUp") - +(e.key === "ArrowDown");
      flat
        ? pan(shiftX - dx * 35, shiftY + dy * 35)
        : pan(lon + (dx * 12) / zoom, lat + (dy * 12) / zoom);
    } else return;
    e.preventDefault();
  };
  button("in").onclick = () => magnify(1.35);
  button("out").onclick = () => magnify(1 / 1.35);
  button("reset").onclick = () => reset();
  function view(asFlat: boolean) {
    flat = asFlat;
    pressed(button("globe"), !flat);
    pressed(button("flat"), flat);
    el("hint").textContent = flat ? "Drag to pan" : "Drag to rotate";
    if (state) reset(false);
  }
  button("globe").onclick = () => view(false);
  button("flat").onclick = () => view(true);
  new ResizeObserver(size).observe(canvas);
  new MutationObserver(queue).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme"],
  });
  fetchJSON(high)
    .then((t) => {
      fine = features(t);
      queue();
    })
    .catch(() => {
      /* The bundled low-resolution globe stays interactive. */
    });
  view(false);
  return {
    update(next: Layer, recenter = false) {
      const init = !state;
      state = next;
      tip.hidden = true;
      if (init || recenter) reset(!init);
      else queue();
    },
    view,
    isFlat: () => flat,
  };
}
