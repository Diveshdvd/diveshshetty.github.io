import { drawPage, picture, canvas } from "./io";
import { bounds, paint } from "./paint";
import { icon, $, $$ } from "./tools";
import {
  ChevronLeft,
  ChevronRight,
  Undo2,
  Redo2,
  ZoomIn,
  ZoomOut,
  Trash2,
} from "lucide";
export async function editor(item, task, doc, notify) {
  const names =
    task === "redact"
      ? ["Redact"]
      : task === "sign"
        ? ["Signature", "Image"]
        : [
            "Text",
            "Image",
            "Rectangle",
            "Circle",
            "Highlight",
            "Underline",
            "Strike",
            "Draw",
            "Note",
            "Arrow",
            "Stamp",
            "Signature",
          ];
  names.push("Select", "Pan");
  const parent = $("#editor");
  parent.innerHTML =
    '<div class="lineup modes">' +
    names
      .map(
        (n, i) =>
          '<button class="chip ' +
          (i ? "" : "active") +
          '" data-mode="' +
          n +
          '">' +
          n +
          "</button>",
      )
      .join("") +
    "</div>" +
    (task === "redact"
      ? ""
      : '<div class="lineup props"><input type="text" maxlength="200" aria-label="Text for annotation" id="caption" placeholder="Type your text" value="' +
        (task === "edit" ? "Your text" : "") +
        '"><input type="color" aria-label="Ink" id="ink" value="#1b2844"><label>Size <input type="number" id="size" value="18" min="6" max="100"></label><input type="file" id="artfile" aria-label="Insert image" accept=".png,.webp,.jpg,.jpeg" hidden></div>') +
    '<div class="lineup editorbar">' +
    [
      ["prev", ChevronLeft, "Previous page"],
      ["num"],
      ["next", ChevronRight, "Next page"],
      ["minus", ZoomOut, "Zoom out"],
      ["plus", ZoomIn, "Zoom in"],
      ["undo", Undo2, "Undo"],
      ["redo", Redo2, "Redo"],
      ["remove", Trash2, "Remove selected"],
    ]
      .map(([id, img, label]) =>
        img
          ? '<button id="' +
            id +
            '" class="mini" title="' +
            label +
            '" aria-label="' +
            label +
            '">' +
            icon(img, 17) +
            "</button>"
          : '<span id="num"></span>',
      )
      .join("") +
    '</div><small id="hint"></small><div id="pan"><div id="sheet"></div></div>';
  let page = 1,
    zoom = 100,
    mode = names[0],
    overlay,
    selected = -1,
    pic,
    drag,
    serial = 0;
  const past = [],
    future = [];
  function restore(state) {
    item.marks = state;
    selected = -1;
    redraw();
  }
  function save() {
    past.push([...item.marks]);
    if (past.length > 80) past.shift();
    future.length = 0;
  }
  function redraw() {
    if (!overlay) return;
    overlay.getContext("2d").clearRect(0, 0, overlay.width, overlay.height);
    item.marks.forEach((m, i) => {
      if (m.page === page) paint(overlay, m, i === selected);
    });
    $("#undo").disabled = !past.length;
    $("#redo").disabled = !future.length;
    $("#remove").disabled = selected < 0;
  }
  function choose(n) {
    mode = n;
    selected = -1;
    $$("[data-mode]").forEach((el) =>
      el.classList.toggle("active", el.dataset.mode === n),
    );
    const typed = ["Text", "Note", "Stamp"].includes(n);
    if ($("#caption")) {
      $("#caption").hidden = !typed;
      $("#artfile").hidden = n !== "Image";
      if (n === "Stamp") $("#caption").value = "APPROVED";
    }
    $("#pan").classList.toggle("grab", mode === "Pan");
    $("#hint").textContent = typed
      ? "Enter text above, then click the page to place it."
      : n === "Image"
        ? "Choose an image and drag a box to place it."
        : n === "Select"
          ? "Drag a mark to move it. Use the bin to delete it."
          : n === "Pan"
            ? "Drag to pan the zoomed page."
            : "Drag on the page to add a mark.";
    redraw();
  }
  if ($("#artfile"))
    $("#artfile").onchange = async (e) => {
      try {
        pic = await picture(e.target.files[0]);
      } catch (e) {
        notify(e.message);
      }
    };
  $$("[data-mode]").forEach((b) => (b.onclick = () => choose(b.dataset.mode)));
  $("#undo").onclick = () => {
    if (past.length) {
      future.push([...item.marks]);
      restore(past.pop());
    }
  };
  $("#redo").onclick = () => {
    if (future.length) {
      past.push([...item.marks]);
      restore(future.pop());
    }
  };
  $("#remove").onclick = () => {
    if (selected >= 0) {
      save();
      item.marks.splice(selected, 1);
      selected = -1;
      redraw();
    }
  };
  const pan = $("#pan"),
    sheet = $("#sheet");
  function showZoom() {
    sheet.style.width = zoom + "%";
    $("#num").textContent = page + " / " + doc.numPages + " · " + zoom + "%";
  }
  $("#plus").onclick = () => {
    zoom = Math.min(350, zoom + 25);
    showZoom();
  };
  $("#minus").onclick = () => {
    zoom = Math.max(50, zoom - 25);
    showZoom();
  };
  function point(e) {
    const b = overlay.getBoundingClientRect();
    return [(e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height].map(
      (v) => Math.min(1, Math.max(v, 0)),
    );
  }
  function start(e) {
    if (drag || e.button !== 0) return;
    e.preventDefault();
    overlay.setPointerCapture(e.pointerId);
    const p = point(e);
    if (mode === "Pan") {
      drag = {
        pan: true,
        x: e.clientX + pan.scrollLeft,
        y: e.clientY + pan.scrollTop,
      };
      return;
    }
    if (mode === "Select") {
      selected = item.marks.findLastIndex((m) => {
        const [x, y, r, b] = bounds(m);
        return (
          m.page === page &&
          p[0] >= x - 0.01 &&
          p[0] <= r + 0.01 &&
          p[1] >= y - 0.01 &&
          p[1] <= b + 0.01
        );
      });
      if (selected !== -1) {
        save();
        drag = { p, move: item.marks[selected] };
      }
      redraw();
      return;
    }
    if (mode === "Image" && !pic) return notify("Choose an image first.");
    const text = $("#caption")?.value || "",
      size = Math.max(6, Math.min(100, +$("#size")?.value || 18));
    const marks = {
      page,
      kind: mode,
      text,
      size,
      color: $("#ink")?.value || "#000",
      points: [p, p],
      pic: mode === "Image" ? pic : null,
    };
    if (["Text", "Note", "Stamp"].includes(mode)) {
      if (!text.trim()) return notify("Enter some text.");
      const w = Math.min(0.95, ((text.length * 0.59 + 0.6) * size) / 620),
        h = (((size * 1.55) / 620) * overlay.width) / overlay.height;
      const x = Math.min(1 - w, p[0]),
        y = Math.min(1 - h, p[1]);
      marks.points = [
        [x, y],
        [x + w, y + h],
      ];
    } else drag = { p };
    save();
    item.marks.push(marks);
    selected = -1;
    redraw();
  }
  function move(e) {
    if (!drag) return;
    if (drag.pan) {
      pan.scrollLeft = drag.x - e.clientX;
      pan.scrollTop = drag.y - e.clientY;
      return;
    }
    const p = point(e);
    if (drag.move) {
      const m = drag.move,
        [x, y, r, b] = bounds(m),
        dx = Math.min(1 - r, Math.max(-x, p[0] - drag.p[0])),
        dy = Math.min(1 - b, Math.max(-y, p[1] - drag.p[1]));
      item.marks[selected] = {
        ...m,
        points: m.points.map(([x, y]) => [x + dx, y + dy]),
      };
    } else {
      const last = item.marks.at(-1);
      if (["Signature", "Draw"].includes(last.kind)) last.points.push(p);
      else last.points[1] = p;
    }
    redraw();
  }
  function end() {
    if (drag && !drag.move && !drag.pan) {
      const m = item.marks.at(-1),
        [x, y, r, b] = bounds(m);
      if (
        (r - x < 0.002 && b - y < 0.002) ||
        (mode === "Redact" && (r - x < 0.002 || b - y < 0.002))
      ) {
        item.marks.pop();
        past.pop();
        notify("Drag across the area to mark it.");
      }
    }
    drag = null;
    redraw();
  }
  async function show(i) {
    const id = ++serial;
    const c = await drawPage(doc, i, 1350);
    if (id !== serial || !parent.isConnected) return;
    page = i;
    selected = -1;
    drag = null;
    overlay = canvas(c.width, c.height, false);
    sheet.replaceChildren(c, overlay);
    overlay.onpointerdown = start;
    overlay.onpointermove = move;
    overlay.onpointerup = end;
    overlay.onpointercancel = end;
    $("#prev").disabled = i === 1;
    $("#next").disabled = i === doc.numPages;
    $$("[data-page]").forEach((el) =>
      el.classList.toggle("selected", +el.dataset.page === page),
    );
    pan.scrollTop = 0;
    showZoom();
    redraw();
  }
  $("#prev").onclick = () => show(page - 1);
  $("#next").onclick = () => show(page + 1);
  item.show = show;
  choose(mode);
  await show(1);
}
