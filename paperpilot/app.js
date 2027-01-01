import {
  Search,
  ArrowUpRight,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowDown,
  Menu,
  Download,
  LockKeyhole,
  ShieldCheck,
  History,
  Trash2,
  X,
  UploadCloud,
  Plus,
  Eye,
  FileText,
  GripVertical,
  CloudDownload,
  Archive,
  Copy,
  RotateCcw,
} from "lucide";
import {
  categories,
  icons,
  tools,
  get,
  accept,
  art,
  combined,
  visual,
  html,
  icon,
  size,
  $,
  $$,
} from "./tools";
import {
  pdf,
  isPDF,
  isImage,
  drawPage,
  photoCanvas,
  thumb,
  zip,
  job,
  findTables,
  metadata,
  imageInfo,
  picture,
  local,
} from "./io";
import { range } from "./model";
import { settings } from "./settings";
import { editor } from "./editor";
const screen = $("#screen"),
  modal = $("#modal");
const preparedZips = new WeakMap();
// Keep prepared ZIPs attached to their buttons so the final download happens
// directly inside a fresh user click (required by some browsers).

let task = "",
  cat = 0,
  items = [],
  active = 0,
  recent = [],
  downloads = [],
  controller,
  paused = false,
  previewDoc,
  version = 0,
  loading = false,
  modalDoc,
  timer,
  dragIndex,
  installEvent;
const notify = (msg) => {
  clearTimeout(timer);
  $("#toast").textContent = msg;
  $("#toast").hidden = false;
  timer = setTimeout(() => ($("#toast").hidden = true), 4400);
};
const btn = (action, label, symbol, style = "secondary") =>
  '<button type="button" class="' +
  style +
  '" data-action="' +
  action +
  '">' +
  (symbol ? icon(symbol, 17) : "") +
  label +
  "</button>";
const mini = (action, label, symbol, attrs = "") =>
  '<button type="button" class="mini" data-action="' +
  action +
  '" aria-label="' +
  label +
  '" title="' +
  label +
  '" ' +
  attrs +
  ">" +
  icon(symbol, 17) +
  "</button>";
const badge = (t) =>
  '<span class="badge ' + t.color + '">' + icon(t.icon, 26) + "</span>";
const label = (item) =>
  '<div class="filename"><strong>' +
  html(item.file.name) +
  "</strong><small>" +
  size(item.file.size) +
  (item.pages ? " · " + item.pages + " pages" : "") +
  (item.dims ? " · " + item.dims : "") +
  "</small></div>";
const privacy =
  "Your documents stay on your device. PaperPilot processes your files locally in your browser.";
function nav() {
  $("#nav").innerHTML =
    '<span class="eyebrow">Workspace</span>' +
    categories
      .map(
        (c, i) =>
          '<button data-cat="' +
          i +
          '" class="' +
          (i === (get(task)?.cat ?? cat) ? "current" : "") +
          '">' +
          icon(icons[i], 18) +
          c +
          "</button>",
      )
      .join("") +
    "<hr>" +
    btn("recent", "Recent tools", History, "") +
    btn(
      "downloads",
      'Downloads <span id="total">' + downloads.length + "</span>",
      Download,
      "",
    );
  $("#privacy").innerHTML =
    "<strong>" +
    icon(ShieldCheck, 18) +
    " Private by design</strong><p>" +
    privacy +
    "</p>" +
    btn("clear", "Clear workspace", Trash2, "subtle");
}
$("#bar").innerHTML =
  mini("menu", "Toggle menu", Menu, 'id="hamburger"') +
  '<a href="./" class="mobilelogo"><img width="32" height="32" src="./plane.svg" alt="PaperPilot"></a><label class="search">' +
  icon(Search, 19) +
  '<input type="search" placeholder="Search tools..." aria-label="Search tools" id="search"><kbd>⌘ K</kbd></label><div class="push"></div>' +
  btn(
    "offline",
    '<span id="offline">Use offline</span>',
    CloudDownload,
    "offline",
  ) +
  '<span class="divider"></span>' +
  btn(
    "downloads",
    '<span>Downloads</span><b id="count" hidden></b>',
    Download,
    "download",
  );
const search = $("#search");
$("#bar .offline").setAttribute("aria-label", "Use offline or install");
$("#bar .download").setAttribute("aria-label", "Open downloads");
let pending;
const hasUnsaved = () =>
  items.some((it) => it.status !== "Done") || Boolean($("[name=draft]")?.value);
function navigate(id = "", category = 0, query = "") {
  if (!hasUnsaved() || controller || loading) return go(id, category, query);
  pending = () => go(id, category, query);
  search.value = "";
  show(
    "Leave this tool?",
    noteText(
      "Unsaved inputs and edits will be removed. Finished files will remain in Downloads.",
    ) +
      btn("stay", "Stay here") +
      btn("leave", "Leave tool", ArrowRight, "primary"),
  );
}
function cards(list) {
  return (
    '<div class="cards">' +
    list
      .map(
        (t) =>
          '<button class="tool" data-tool="' +
          t.id +
          '"><span class="row">' +
          badge(t) +
          icon(ArrowUpRight, 19) +
          "</span><strong>" +
          t.title +
          "</strong><span>" +
          t.desc +
          "</span></button>",
      )
      .join("") +
    "</div>"
  );
}
function heading(name, count) {
  return (
    '<div class="sectionhead"><h2>' +
    name +
    "</h2>" +
    (count ? '<span class="count">' + count + "</span>" : "") +
    "</div>"
  );
}
function home(filter = "") {
  task = "";
  nav();
  if (filter) {
    const q = filter.toLowerCase().trim(),
      matches = tools.filter((t) =>
        [
          t.title,
          t.desc,
          categories[t.cat],
          t.id,
          t.id === "render" ? "jpeg jpg png" : "",
          t.id === "convert" ? "jpg jpeg png webp" : "",
        ]
          .join(" ")
          .toLowerCase()
          .includes(q),
      );
    screen.innerHTML =
      '<h1>Search results</h1><p class="intro">' +
      (matches.length
        ? matches.length + " matching tools"
        : "No matches. Try “merge”, “image” or “text”.") +
      "</p>" +
      cards(matches);
    return;
  }
  if (cat) {
    const list = tools.filter(
      (t) => t.cat === cat || (cat === 7 && t.id === "photos"),
    );
    screen.innerHTML =
      btn("home", "All tools", ArrowLeft, "back") +
      "<h1>" +
      categories[cat] +
      '</h1><p class="intro">Choose a tool to start working locally.</p>' +
      cards(list);
    return;
  }
  screen.innerHTML =
    '<section class="hero"><div><span class="eyebrow"><i></i> Local document tools</span><h1>Every document.<br>Every tool. <em>One workspace.</em></h1><p>Work with PDFs and images right in your browser.</p></div></section>' +
    '<div class="sectionhead"><h2>Popular tools</h2>' +
    btn(
      "browse",
      "Browse all " + tools.length + " tools " + icon(ArrowRight, 15),
      null,
      "link",
    ) +
    "</div>" +
    cards(tools.slice(0, 6)) +
    '<div id="directory">' +
    heading("All tools", tools.length) +
    '<div class="filters">' +
    categories
      .slice(1)
      .map(
        (c, i) =>
          '<button class="chip" data-cat="' + (i + 1) + '">' + c + "</button>",
      )
      .join("") +
    categories
      .slice(1)
      .map(
        (c, i) =>
          '<section class="group"><h3>' +
          icon(icons[i + 1], 20) +
          c +
          "</h3>" +
          cards(tools.filter((t) => t.cat === i + 1)) +
          "</section>",
      )
      .join("") +
    '</div><p class="foot">' +
    privacy +
    "</p>";
}
function reset() {
  version++;
  loading = false;
  previewDoc?.destroy();
  previewDoc = null;
  items = [];
  active = 0;
  batch = [];
  $("#rail").classList.remove("open");
}
function go(id = "", category = 0, query = "") {
  if (controller || loading)
    return notify("Wait for file processing or cancel the queue first.");
  reset();
  search.value = query;
  cat = category;
  task = id;
  nav();
  if (!id) home(query);
  else workspace();
  window.scrollTo({ top: 0, behavior: "instant" });
}
function workspace() {
  const t = get(task);
  screen.innerHTML =
    btn("home", "All tools", ArrowLeft, "back") +
    '<div class="headline">' +
    badge(t) +
    "<div><h1>" +
    t.title +
    "</h1><p>" +
    t.desc +
    '</p></div></div><div class="layout"><section id="desk"><input hidden id="pick" type="file" multiple accept="' +
    accept[t.kind] +
    '"><button id="drop" data-action="pick"><span>' +
    icon(UploadCloud, 34) +
    "</span><strong>Drop files here</strong><small>" +
    accept[t.kind].replaceAll(".", "").replaceAll(",", " · ").toUpperCase() +
    " &nbsp; / &nbsp; up to 75 MB each</small><b>" +
    icon(Plus, 17) +
    ' Choose files</b></button><div id="queue"></div><section id="preview"></section></section><aside class="panel"><form id="options" autocomplete="off"><div class="sectionhead"><h2>Settings</h2></div>' +
    settings(task) +
    '<div class="runarea">' +
    btn(
      "run",
      (task === "metadata"
        ? "Clear metadata"
        : task === "redact"
          ? "Export redacted PDF"
          : art.includes(task)
            ? "Export PDF"
            : t.title) +
        " " +
        icon(ArrowRight, 17),
      null,
      "primary",
    ) +
    '</div></form><div id="processing" hidden></div><div class="secure">' +
    icon(LockKeyhole, 15) +
    ' Files stay on your device</div></aside></div><div id="results"></div>';
  $("#pick").onchange = (e) => {
    addFiles([...e.target.files]);
    e.target.value = "";
  };
  $("#options").onsubmit = (e) => e.preventDefault();
  $("#options").oninput = (e) => {
    const target = e.target;
    if (target.name === "preset") {
      const [dpi, q] = {
        Recommended: [130, 72],
        Low: [180, 87],
        Strong: [85, 48],
      }[target.value];
      $("[name=dpi]").value = dpi;
      $("[name=quality]").value = q;
    }
    dynamic();
  };
  dynamic();
}
function dynamic() {
  const val = (name) => $("[name=" + name + "]")?.value;
  if ($("#raster")) $("#raster").hidden = val("mode") === "Keep text";
  if ($("#custom")) $("#custom").hidden = val("paper") !== "Custom";
  if (task === "split")
    $("[name=range]").parentElement.hidden = val("mode") === "Individual pages";
  if (["crop", "trim"].includes(task)) {
    const clip = ["top", "right", "bottom", "left"]
      .map((k) => (+val(k) || 0) + "%")
      .join(" ");
    $$(".clip").forEach((el) => (el.style.clipPath = "inset(" + clip + ")"));
  }
  if (visual.includes(task) && !art.includes(task)) {
    let pages = [];
    try {
      if (val("range")) pages = range(val("range"), items[active]?.pages || 1);
    } catch {}
    $$("[data-page]").forEach((el) =>
      el.classList.toggle("selected", pages.includes(+el.dataset.page)),
    );
  }
}
function queue() {
  $("#drop").classList.toggle("compact", !!items.length);
  $("#queue").innerHTML = items.length
    ? '<div class="sectionhead"><h2>File queue</h2><span class="count">' +
      items.length +
      "</span></div>" +
      items
        .map(
          (it, i) =>
            '<div class="file ' +
            (i === active ? "focus" : "") +
            '" draggable="true" data-file="' +
            i +
            '">' +
            icon(GripVertical, 16) +
            '<button data-select="' +
            i +
            '">' +
            (it.thumb
              ? '<img alt="" src="' + it.thumb + '">'
              : icon(FileText, 28)) +
            label(it) +
            '</button><small class="status ' +
            it.status +
            '">' +
            it.status +
            '</small><div class="moves">' +
            (items.length > 1
              ? mini("up", "Move up", ArrowUp) +
                mini("down", "Move down", ArrowDown)
              : "") +
            mini("remove", "Remove file", X) +
            "</div>" +
            (it.error ? '<p class="error">' + html(it.error) + "</p>" : "") +
            "</div>",
        )
        .join("")
    : "";
}
async function addFiles(files) {
  if (!files.length || controller || loading) return;
  if ($("#results")) $("#results").innerHTML = "";
  const t = get(task);
  if (
    files.some(
      (f) =>
        !accept[t.kind]
          .split(",")
          .some((ext) => f.name.toLowerCase().endsWith(ext)),
    )
  )
    return notify("Supported files for this tool: " + accept[t.kind]);
  if (
    files.some((f) => f.size > 75 * 1024 ** 2) ||
    files.reduce(
      (s, f) => s + f.size,
      items.reduce((s, i) => s + i.file.size, 0),
    ) >
      180 * 1024 ** 2 ||
    files.length + items.length > 60
  )
    return notify("Limit the queue to 60 files, 75 MB each, 180 MB total.");
  if (
    (art.includes(task) || ["forms", "excel"].includes(task)) &&
    items.length + files.length > 1
  )
    return notify("Work on one document at a time in this tool.");
  loading = true;
  const added = files.map((file) => ({ file, status: "Reading", marks: [] }));
  items.push(...added);
  queue();
  for (const it of added) {
    let d;
    try {
      if (isPDF(it.file) && !["unlock", "repair"].includes(task)) {
        d = await pdf(it.file);
        it.pages = d.numPages;
        if (d.numPages > 3000) throw Error("Up to 3,000 pages per input.");
        it.thumb = thumb(await drawPage(d, 1, 105));
      } else if (isImage(it.file)) {
        const im = await picture(it.file);
        it.dims = im.width + " × " + im.height;
        im.close();
        it.thumb = thumb(await photoCanvas(it.file, 180));
      }
      it.status = "Ready";
    } catch (e) {
      it.error = e.message;
      it.status = "Failed";
    } finally {
      await d?.destroy();
    }
    queue();
  }
  loading = false;
  await preview(active);
}
function table(info) {
  return (
    "<dl>" +
    Object.entries(info)
      .map(([k, v]) => "<dt>" + html(k) + "</dt><dd>" + html(v) + "</dd>")
      .join("") +
    "</dl>"
  );
}
async function preview(i) {
  if (controller) return;
  const key = ++version;
  active = i;
  queue();
  const it = items[i],
    area = $("#preview");
  if ($("#fields")) $("#fields").innerHTML = "";
  previewDoc?.destroy();
  previewDoc = null;
  area.innerHTML = "";
  if (!it || (it.error && it.status === "Failed" && !it.thumb)) return;
  area.innerHTML = '<div class="busy">Opening preview…</div>';
  const valid = () => key === version;
  try {
    if (isImage(it.file)) {
      const c = await photoCanvas(it.file, 820);
      const details =
        task === "imageinfo" ? table(await imageInfo(it.file)) : "";
      if (valid()) {
        area.innerHTML =
          heading("Preview") +
          '<div class="photo"><img alt="Selected image" class="clip" src="' +
          thumb(c) +
          '"></div>' +
          details;
        dynamic();
      }
      return;
    }
    if (!isPDF(it.file)) {
      const text = await (await import("./office")).officeText(it.file);
      if (valid())
        area.innerHTML =
          heading("Text preview") +
          "<pre>" +
          html(text.slice(0, 4000)) +
          "</pre>";
      return;
    }
    if (task === "unlock" || task === "repair") {
      area.innerHTML = noteText("Preview available after a successful export.");
      return;
    }
    const doc = await pdf(it.file);
    if (!valid()) {
      doc.destroy();
      return;
    }
    previewDoc = doc;
    if (task === "metadata") {
      const data = await metadata(doc);
      if (valid())
        area.innerHTML = heading("Document properties") + table(data);
      return;
    }
    if (task === "excel") {
      it.tables = await findTables(doc, (n, total) => {
        if (valid())
          area.textContent = "Looking for tables · " + n + " / " + total;
      });
      if (valid())
        area.innerHTML =
          heading("Review tables", it.tables.length) +
          (it.tables.length
            ? it.tables
                .map(
                  ({ page, rows }, i) =>
                    '<label class="check"><input type="checkbox" checked data-table="' +
                    i +
                    '"> Page ' +
                    page +
                    " · Table " +
                    (i + 1) +
                    " · " +
                    rows.length +
                    ' rows</label><div class="scroll"><table>' +
                    rows
                      .map(
                        (row) =>
                          "<tr>" +
                          row.map((v) => "<td>" + html(v) + "</td>").join("") +
                          "</tr>",
                      )
                      .join("") +
                    "</table></div>",
                )
                .join("")
            : noteText(
                "No aligned table rows detected. Scans need OCR first.",
              ));
      return;
    }
    if (task === "forms") {
      const fields = await job("pages", {
        task: "fields",
        files: [it.file],
        o: {},
      });
      if (!valid()) return;
      it.fields = fields;
      $("#fields").innerHTML = fields.length
        ? fields
            .map(
              ({ name, value, options }, i) =>
                "<label>" +
                html(name) +
                (options
                  ? '<select data-field="' +
                    i +
                    '"><option value=""></option>' +
                    options
                      .map(
                        (v) =>
                          "<option " +
                          (v === value ? "selected" : "") +
                          ">" +
                          html(v) +
                          "</option>",
                      )
                      .join("") +
                    "</select>"
                  : '<input data-field="' +
                    i +
                    '" ' +
                    (typeof value === "boolean"
                      ? 'type="checkbox" ' + (value ? "checked" : "")
                      : 'value="' + html(value) + '"') +
                    ">") +
                "</label>",
            )
            .join("")
        : noteText("No editable fields detected. Use Edit PDF to add text.");
    }
    const isArt = art.includes(task);
    area.innerHTML =
      (isArt ? '<div id="editor"></div>' : "") +
      heading("Page preview", it.pages) +
      '<div class="gridpages"></div><div id="paging" class="lineup"></div>';
    if (isArt) await editor(it, task, doc, notify);
    if (!valid()) return;
    it.order ??= range("", it.pages);
    let start = 0;
    async function grid(offset) {
      start = offset;
      const grid = area.querySelector(".gridpages");
      grid.replaceChildren();
      const end = Math.min(start + 12, it.pages);
      $("#paging").innerHTML =
        (start ? btn("prevSet", "Previous", ArrowLeft) : "") +
        "<small>" +
        (start + 1) +
        "–" +
        end +
        " of " +
        it.pages +
        "</small>" +
        (end < it.pages ? btn("nextSet", "Next", ArrowRight) : "");
      const a = $("[data-action=prevSet]"),
        b = $("[data-action=nextSet]");
      if (a) a.onclick = () => grid(start - 12);
      if (b) b.onclick = () => grid(end);
      for (let k = offset; k < end; k++) {
        const n = it.order[k],
          c = await drawPage(doc, n, 188);
        if (!valid() || start !== offset) return;
        const el = document.createElement("button");
        el.className = "page";
        el.dataset.page = n;
        el.draggable = task === "reorder";
        el.innerHTML =
          '<img alt="Page ' +
          n +
          '" class="clip" draggable="false" src="' +
          thumb(c) +
          '"><small>' +
          n +
          "</small>";
        grid.append(el);
        el.onclick = () => {
          if (isArt) {
            it.show(n);
            $("#editor").scrollIntoView({ block: "start" });
            return;
          }
          if (
            !visual.includes(task) ||
            task === "reorder" ||
            (task === "split" && $("[name=mode]").value === "Individual pages")
          )
            return review(it.file, n);
          const box = $("[name=range]");
          let p = [];
          try {
            if (box.value) p = range(box.value, it.pages);
          } catch {}
          box.value = (
            p.includes(n) ? p.filter((v) => v !== n) : [...p, n]
          ).join(", ");
          dynamic();
        };
      }
      dynamic();
    }
    it.grid = () => grid(start);
    await grid(0);
  } catch (e) {
    if (valid())
      area.innerHTML = '<p class="error">' + html(e.message) + "</p>";
  }
}
function noteText(text) {
  return '<p class="tip">' + html(text) + "</p>";
}
function move(from, to, list) {
  if (
    from < 0 ||
    to < 0 ||
    to >= list.length ||
    from === to ||
    controller ||
    loading
  )
    return;
  list.splice(to, 0, list.splice(from, 1)[0]);
  if (list === items) preview(to);
  else {
    $("[name=range]").value = list.join(", ");
    items[active].grid();
  }
}
document.addEventListener("dragstart", (e) => {
  const page = e.target.closest("[data-page]"),
    file = e.target.closest("[data-file]");
  dragIndex = page
    ? { page: +page.dataset.page }
    : file
      ? { file: +file.dataset.file }
      : null;
  if (dragIndex) e.dataTransfer.setData("text/plain", "move");
});
document.addEventListener("dragover", (e) => {
  e.preventDefault();
  if (!task) return;
  if (e.dataTransfer.types.includes("Files")) $("#drop").classList.add("over");
});
document.addEventListener("dragleave", (e) => {
  if (!e.relatedTarget) $("#drop")?.classList.remove("over");
});
document.addEventListener("drop", (e) => {
  e.preventDefault();
  if (!task) return;
  $("#drop").classList.remove("over");
  if (e.dataTransfer.files.length) return addFiles([...e.dataTransfer.files]);
  const page = e.target.closest("[data-page]"),
    file = e.target.closest("[data-file]");
  if (page && dragIndex?.page && task === "reorder") {
    const order = items[active].order;
    move(
      order.indexOf(dragIndex.page),
      order.indexOf(+page.dataset.page),
      order,
    );
  } else if (file && dragIndex?.file != null)
    move(dragIndex.file, +file.dataset.file, items);
  dragIndex = null;
});
function show(title, body) {
  modal.innerHTML =
    '<div class="sectionhead"><h2>' +
    html(title) +
    "</h2>" +
    mini("close", "Close", X) +
    "</div>" +
    body;
  if (!modal.open) modal.showModal();
}
modal.onclose = () => {
  modalDoc?.destroy();
  modalDoc = null;
  modal.replaceChildren();
};
async function compareQuality(original, file) {
  show(
    "Quality preview",
    '<div id="qualityView"><div><h3>Original · ' +
      size(original.size) +
      "</h3></div><div><h3>Result · " +
      size(file.size) +
      "</h3></div></div>" +
      noteText(
        "First page or image. Use Preview output to inspect the complete result.",
      ),
  );
  const boxes = $$("#qualityView>div");
  for (const [i, f] of [original, file].entries()) {
    if (!boxes[i].isConnected) return;
    let d;
    try {
      if (isPDF(f)) d = await pdf(f);
      const image = d ? await drawPage(d, 1, 960) : await photoCanvas(f, 1200);
      boxes[i].append(image);
    } catch (e) {
      boxes[i].textContent = e.message;
    } finally {
      await d?.destroy();
    }
  }
}
async function review(file, start = 1) {
  show(file.name, '<div id="review"></div>');
  const box = $("#review");
  try {
    if (isPDF(file)) {
      const doc = await pdf(file);
      if (!box.isConnected) {
        await doc.destroy();
        return;
      }
      modalDoc = doc;
      async function display(i) {
        const c = await drawPage(doc, i, 1200);
        if (!box.isConnected) return;
        box.innerHTML =
          '<div class="lineup">' +
          (i > 1 ? btn("earlier", "Previous", ArrowLeft) : "") +
          "Page " +
          i +
          " / " +
          doc.numPages +
          (i < doc.numPages ? btn("later", "Next", ArrowRight) : "") +
          "</div>";
        box.append(c);
        if (i > 1) $("[data-action=earlier]").onclick = () => display(i - 1);
        if (i < doc.numPages)
          $("[data-action=later]").onclick = () => display(i + 1);
      }
      await display(start);
    } else if (isImage(file)) box.append(await photoCanvas(file, 2200));
    else {
      const text = /\.(docx|xlsx)$/i.test(file.name)
        ? await (await import("./office")).officeText(file)
        : await file.text();
      box.innerHTML =
        btn("copy", "Copy text", Copy) +
        "<pre>" +
        html(text.slice(0, 100000)) +
        "</pre>";
      box.querySelector("button").onclick = async () => {
        await navigator.clipboard.writeText(text);
        box.querySelector("button").textContent = "Copied";
      };
    }
  } catch (e) {
    box.textContent = e.message;
  }
}
function save(file, name = file.name) {
  const a = document.createElement("a"),
    url = URL.createObjectURL(file);
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
const resultList = (entries) =>
  entries
    .map((entry) => {
      const { file, change, tool } = entry,
        i = downloads.indexOf(entry);
      return (
        '<div class="result" data-result="' +
        i +
        '">' +
        icon(FileText, 25) +
        label({ file }) +
        "<small>" +
        file.name.split(".").pop().toUpperCase() +
        "</small>" +
        (change
          ? "<span>" + change + "</span>" + btn("qualityView", "Compare")
          : "") +
        (tool !== "protect" && !file.name.endsWith("pptx")
          ? mini("view", "Preview output", Eye)
          : "") +
        mini("save", "Download file", Download) +
        "</div>"
      );
    })
    .join("");
let batch = [];
async function run(retry = false) {
  if (controller || loading)
    return notify("Please wait for the current files.");
  const form = $("#options");
  if (!form.reportValidity()) return;
  const o = Object.fromEntries(new FormData(form));
  if (task === "create" && !retry) items = items.filter((it) => !it.draft);
  if (task === "create" && o.draft.trim() && !retry) {
    items.push({
      file: new File([o.draft], "note.txt"),
      status: "Ready",
      draft: true,
    });
  }
  if (!items.length) return notify("Choose a file to get started.");
  if (items.some((it) => it.pages > 3000))
    return notify("Remove inputs over 3,000 pages.");
  if (
    (task === "merge" && items.length < 2) ||
    (task === "compare" && items.length !== 2)
  )
    return notify(
      task === "merge"
        ? "Choose at least two PDFs."
        : "Choose exactly two PDFs.",
    );
  if (task === "excel") {
    if (!items[0].tables) return notify("Wait for table detection.");
    o.tables = $$("[data-table]:checked").map((el) => +el.dataset.table);
  }
  if (task === "forms") {
    if (!items[0].fields?.length)
      return notify("No editable fields available.");
    o.fields = $$("[data-field]").map((el, i) => [
      items[0].fields[i].name,
      el.type === "checkbox" ? el.checked : el.value,
    ]);
  }
  if (task === "number" && !o.header && !o.footer && !o.numbers)
    return notify("Select numbers or enter a header or footer.");
  controller = new AbortController();
  paused = false;
  const { signal } = controller;
  const jobs = combined.includes(task)
    ? [items]
    : items.filter((it) => !retry || it.status !== "Done").map((it) => [it]);
  batch = [];
  $("#results").innerHTML = "";
  const panel = $("#processing");
  panel.hidden = false;
  form.hidden = true;
  $("#desk").inert = true;
  panel.innerHTML =
    '<strong role="status" id="stage">Starting…</strong><progress></progress><div class="lineup">' +
    (jobs.length > 1 ? btn("pause", "Pause after file") : "") +
    btn("cancel", "Cancel") +
    "</div>";
  const progress = panel.querySelector("progress");
  for (const group of jobs)
    for (const it of group) {
      it.status = "Waiting";
      it.error = "";
    }
  queue();
  try {
    const { processFiles } = await import("./engine");
    for (const [j, group] of jobs.entries()) {
      while (paused && !signal.aborted) {
        $("#stage").textContent = "Queue paused";
        await new Promise((r) => setTimeout(r, 150));
      }
      if (signal.aborted) break;
      for (const it of group) it.status = "Working";
      queue();
      try {
        const output = await processFiles(
          task,
          group,
          o,
          signal,
          (i, n, msg) => {
            $("#stage").textContent =
              (jobs.length > 1
                ? "File " + (j + 1) + " / " + jobs.length + " · "
                : "") +
              msg +
              (n > 1 ? " " + Math.round(i) + " / " + n : "");
            if (i === 0) progress.removeAttribute("value");
            else progress.value = i / n;
          },
        );
        for (let file of output) {
          let count = 1,
            name = file.name;
          while (downloads.some((x) => x.file.name === name))
            name = file.name.replace(/(\.[^.]+)$/, "-" + ++count + "$1");
          if (count > 1) file = new File([file], name, { type: file.type });
          const old = group[0].file.size,
            diff = ((file.size - old) / old) * 100;
          const entry = {
            file,
            tool: task,
            original: ["compress", "quality"].includes(task)
              ? group[0].file
              : null,
            change: ["compress", "quality"].includes(task)
              ? size(old) +
                " → " +
                size(file.size) +
                " · " +
                Math.abs(diff).toFixed(1) +
                "% " +
                (diff > 0 ? "larger" : diff === 0 ? "change" : "smaller")
              : "",
          };
          downloads.push(entry);
          batch.push(entry);
        }
        for (const it of group) it.status = "Done";
      } catch (e) {
        for (const it of group) {
          it.status = signal.aborted ? "Cancelled" : "Failed";
          it.error = signal.aborted ? "" : String(e.message || e).slice(0, 240);
        }
      }
      queue();
    }
  } catch (e) {
    notify(e.message);
  } finally {
    for (const it of items)
      if (["Waiting", "Working"].includes(it.status)) it.status = "Cancelled";
    controller = null;
    panel.hidden = true;
    form.hidden = false;
    $("#desk").inert = false;
    if (o.password) $("[name=password]").value = "";
    queue();
    if (batch.length)
      recent = [task, ...recent.filter((t) => t !== task)].slice(0, 8);
    nav();
    $("#count").textContent = downloads.length;
    $("#count").hidden = !downloads.length;
    const failed = items.some((i) => i.status !== "Done");
    const result = $("#results");
    result.innerHTML =
      heading(
        batch.length ? "Ready to download" : "No files exported",
        batch.length,
      ) +
      (failed
        ? '<p class="error">Check the file queue for details. ' +
          html(items.find((it) => it.error)?.error || "") +
          "</p>"
        : "") +
      resultList(batch) +
      '<div class="lineup">' +
      (batch.length > 1
        ? btn("zip", "Download batch ZIP", Archive, "primary")
        : "") +
      (failed ? btn("retry", "Retry unfinished", RotateCcw) : "") +
      btn("new", "Start another", Plus) +
      "</div>";
    if (["text", "compare", "ocr"].includes(task) && batch.length) {
      const entry = batch.find(({ file }) => file.name.endsWith(".txt"));
      if (entry) {
        const text = await entry.file.text();
        if (result.isConnected) {
          const box = document.createElement("details");
          box.open = true;
          box.innerHTML =
            "<summary>" +
            (task === "compare" ? "Change report" : "Extracted text") +
            "</summary>" +
            btn("copy", "Copy text", Copy) +
            "<pre>" +
            html(text.slice(0, 30000)) +
            "</pre>";
          box.querySelector("button").onclick = async () => {
            try {
              await navigator.clipboard.writeText(text);
              notify("Copied");
            } catch {
              notify("Use the text file to copy the result.");
            }
          };
          result.append(box);
        }
      }
    }
    if (batch.length) result.scrollIntoView({ block: "nearest" });
  }
}
async function offline() {
  if (installEvent && navigator.serviceWorker?.controller) {
    await installEvent.prompt();
    return;
  }
  if (!navigator.serviceWorker)
    return notify("Offline mode requires HTTPS or localhost.");
  try {
    $("#offline").textContent = "Saving…";
    const reg = await navigator.serviceWorker.register(local("sw.js"), {
      scope: "./",
    });
    if (reg.installing)
      await new Promise((resolve, reject) => {
        const worker = reg.installing;
        worker.onstatechange = () => {
          if (worker.state === "redundant") reject();
          if (worker.state === "activated" || worker.state === "installed")
            resolve();
        };
      });
    await navigator.serviceWorker.ready;
    $("#offline").textContent = "Offline ready";
    notify("Application assets saved. Your documents stay in memory.");
  } catch {
    $("#offline").textContent = "Use offline";
    notify("Unable to save offline assets. Check storage and connectivity.");
  }
}
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  installEvent = e;
  if (navigator.serviceWorker?.controller)
    $("#offline").textContent = "Install app";
});
if (navigator.serviceWorker?.controller)
  $("#offline").textContent = "Offline ready";
document.addEventListener("click", async (e) => {
  const b = e.target.closest("button");
  if (!e.target.closest("#rail,#hamburger"))
    $("#rail").classList.remove("open");
  if (!b) return;
  const { action, cat, tool, select } = b.dataset;
  if (tool) {
    modal.close();
    return navigate(tool);
  }
  if (cat != null) return navigate("", +cat);
  if (select != null) return !loading && +select !== active && preview(+select);
  const i = +b.closest("[data-file]")?.dataset.file;
  const f = downloads[+b.closest("[data-result]")?.dataset.result]?.file;
  switch (action) {
    case "menu":
      $("#rail").classList.toggle("open");
      break;
    case "home":
      navigate();
      break;
    case "stay":
      modal.close();
      break;
    case "leave":
      modal.close();
      pending?.();
      pending = null;
      break;
    case "browse":
      $("#directory").scrollIntoView();
      break;
    case "offline":
      offline();
      break;
    case "pick":
      $("#pick").click();
      break;
    case "run":
      run();
      break;
    case "retry":
      run(true);
      break;
    case "pause":
      paused = !paused;
      b.textContent = paused ? "Resume" : "Pause after file";
      break;
    case "cancel":
      controller?.abort();
      break;
    case "new":
      go(task);
      break;
    case "up":
      move(i, i - 1, items);
      break;
    case "down":
      move(i, i + 1, items);
      break;
    case "remove":
      if (!loading && !controller) {
        items.splice(i, 1);
        preview(0);
      }
      break;
    case "clear":
      if (controller || loading)
        return notify("Cancel or finish the queue first.");
      show(
        "Clear workspace?",
        noteText(
          "Remove files, results, recent tools and unsaved edits from this tab. Downloaded copies stay on your device.",
        ) + btn("confirm", "Clear workspace", Trash2, "primary"),
      );
      break;
    case "confirm":
      location.reload();
      break;
    case "downloads":
      show(
        "Downloads",
        downloads.length
          ? resultList(downloads) +
              (downloads.length > 1
                ? btn("allzip", "Download all as ZIP", Archive, "primary")
                : "") +
              btn("clear", "Clear workspace", Trash2)
          : noteText(
              "Finished files will appear here until you clear the workspace or reload.",
            ),
      );
      break;
    case "recent":
      show(
        "Recent tools",
        recent.length
          ? cards(recent.map(get))
          : noteText(
              "Tools you use to export files in this tab will appear here.",
            ),
      );
      break;
    case "close":
      modal.close();
      break;
    case "save":
      save(f);
      break;
    case "view":
      review(f);
      break;
    case "qualityView":
      compareQuality(downloads.find((x) => x.file === f).original, f);
      break;
    case "zip":
    case "allzip": {
      // Once prepared, download immediately on this click. Do not await anything
      // before save(): browsers may otherwise block the download as unprompted.
      const prepared = preparedZips.get(b);
      if (prepared) {
        save(prepared, "PaperPilot.zip");
        b.textContent = "Download ZIP again";
        break;
      }

      const originalHTML = b.innerHTML;
      b.disabled = true;
      b.textContent = "Preparing ZIP…";
      try {
        const output = await zip(
          (action === "zip" ? batch : downloads).map((x) => x.file),
          (p) => (b.textContent = "Packing " + p + "%"),
        );
        preparedZips.set(b, output);
        b.disabled = false;
        b.textContent = "Download ZIP";
        b.setAttribute("aria-label", "ZIP ready. Click to download.");
        notify("ZIP is ready. Click Download ZIP to save it.");
      } catch (e) {
        b.innerHTML = originalHTML;
        b.disabled = false;
        notify(e.message);
      }
      break;
    }
  }
});
search.oninput = () => navigate("", 0, search.value);
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") $("#rail").classList.remove("open");
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
    e.preventDefault();
    search.focus();
    search.select();
  }
});
home();
