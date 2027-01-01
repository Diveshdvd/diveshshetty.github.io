const $ = <T extends HTMLElement = HTMLElement>(id: string) =>
  document.getElementById(id) as T;
const field = (id: string) => $<HTMLInputElement>(id);
const form = $<HTMLFormElement>("request");
const endpoint = field("endpoint"),
  method = field("method"),
  base = field("base"),
  headers = field("headers"),
  body = field("body");
const statusEl = $("status"),
  result = $("result"),
  feedback = $("feedback");
const key = "ds:api-studio:v1";
type Entry = {
  method: string;
  url: string;
  headers: string;
  body: string;
  name: string;
  folder: string;
};
let saved: Entry[] = [],
  recent: Entry[] = [];
try {
  const items = JSON.parse(localStorage.getItem(key) ?? "[]");
  if (Array.isArray(items))
    saved = items.filter(
      (e) =>
        e &&
        ["method", "name", "url", "body", "headers", "folder"].every(
          (k) => typeof e[k] === "string",
        ),
    );
} catch {
  feedback.textContent = "Storage unavailable. You can still send requests.";
}
function snapshot(): Entry {
  return {
    method: method.value,
    url: endpoint.value.trim(),
    headers: headers.value,
    body: body.disabled ? "" : body.value,
    name: field("title").value.trim(),
    folder: field("folder").value.trim(),
  };
}
function sync() {
  body.disabled = ["GET", "HEAD"].includes(method.value);
  $("bodylabel").textContent = body.disabled
    ? "JSON body · disabled for " + method.value
    : "JSON body";
}
let views: Record<string, string> = {};
const buttons = [
  ...document.querySelectorAll<HTMLButtonElement>("[data-view]"),
];
function show(mode: string) {
  for (const b of buttons) {
    b.disabled = views[b.dataset.view!] === undefined;
    b.setAttribute("aria-pressed", String(b.dataset.view === mode));
  }
  const text = views[mode] ?? "";
  if (mode !== "JSON") {
    result.textContent = text || "(empty)";
    return;
  }
  result.replaceChildren();
  if (text.length > 50000) {
    result.textContent = text;
    return;
  }
  let end = 0;
  for (const m of text.matchAll(/"(?:[^"\\]|\\.)*"/g)) {
    const el = document.createElement(
      text[m.index! + m[0].length] === ":" ? "b" : "span",
    );
    el.textContent = m[0];
    result.append(text.slice(end, m.index), el);
    end = m.index! + m[0].length;
  }
  result.append(text.slice(end));
}
buttons.forEach((b) => (b.onclick = () => show(b.dataset.view!)));
let active: AbortController | undefined;
function load(e?: Entry) {
  if (active) return;
  endpoint.value = e?.url ?? "";
  method.value = e?.method ?? "GET";
  headers.value = e?.headers ?? "";
  body.value = e?.body ?? "";
  field("title").value = e?.name ?? "";
  field("folder").value = e?.folder || "Workspace";
  sync();
  views = {};
  show("");
  result.textContent = "Send a request to inspect the response.";
  statusEl.textContent = "";
  endpoint.focus();
}
function persist(list: Entry[]) {
  try {
    localStorage.setItem(key, JSON.stringify(list));
    saved = list;
    feedback.textContent = "Collection updated.";
    render();
  } catch {
    feedback.textContent = "Could not save. Check browser storage.";
  }
}
function render() {
  for (const collection of [recent, saved]) {
    const history = collection === recent,
      wrap = $(history ? "recent" : "saved");
    wrap.replaceChildren();
    if (history && !collection.length) wrap.textContent = "No requests yet.";
    const groups = new Map<string, Entry[]>();
    for (const e of collection) {
      const k = history ? "This tab" : e.folder;
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k)!.push(e);
    }
    for (const [name, entries] of groups) {
      const label = document.createElement("span");
      label.className = "mono";
      label.textContent = name;
      wrap.append(label);
      for (const e of entries) {
        const row = document.createElement("div"),
          open = document.createElement("button"),
          del = document.createElement("button");
        row.className = "item";
        open.type = del.type = "button";
        open.textContent = e.method + " " + (history ? e.url : e.name);
        open.title = e.url;
        open.onclick = () => load(e);
        del.textContent = "×";
        del.setAttribute("aria-label", "Remove " + open.textContent);
        del.onclick = () => {
          const left = collection.filter((item) => item !== e);
          if (history) {
            recent = left;
            render();
          } else persist(left);
        };
        row.append(open, del);
        wrap.append(row);
      }
    }
  }
}
$("clear").onclick = () => {
  recent = [];
  render();
};
$("save").onclick = () => {
  const entry = snapshot();
  entry.headers = "";
  if (!entry.name || !entry.folder || !entry.url) {
    feedback.textContent = "Enter the URL, collection and request name.";
    return;
  }
  if (saved.some((e) => e.name === entry.name && e.folder === entry.folder)) {
    feedback.textContent = "Choose a new name or remove the existing entry.";
    return;
  }
  persist([entry, ...saved]);
};
$("example").onclick = () => {
  if (active) return;
  form.reset();
  base.value = location.origin;
  load(snapshot());
};
$("reset").onclick = () => load();
method.onchange = sync;
$("cancel").onclick = () => active?.abort();
async function readText(response: Response) {
  const reader = response.body?.getReader();
  if (!reader) return "";
  const decoder = new TextDecoder();
  let count = 0,
    text = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) return text + decoder.decode();
    if (count + value.length > 1000000) {
      text += decoder.decode(value.subarray(0, 1000000 - count));
      await reader.cancel();
      return text + "\n[Preview truncated at 1 MB]";
    }
    count += value.length;
    text += decoder.decode(value, { stream: true });
  }
}
form.onsubmit = async (event) => {
  event.preventDefault();
  if (active) return;
  const e = snapshot(),
    control = new AbortController();
  let timer = 0,
    timeout = false,
    received = "";
  views = {};
  show("");
  statusEl.classList.remove("bad");
  statusEl.textContent = "";
  result.textContent = "";
  try {
    let url: URL;
    try {
      url = new URL(
        e.url.replaceAll("{base}", () => base.value.replace(/\/$/, "")),
      );
    } catch {
      throw Error("Enter a full URL or use {base}/path.");
    }
    if (
      !["http:", "https:"].includes(url.protocol) ||
      url.username ||
      url.password
    )
      throw Error("Use an HTTP(S) URL without embedded credentials.");
    const h = new Headers();
    for (const line of e.headers.split(/\r?\n/)) {
      if (!line.trim()) continue;
      const split = line.indexOf(":");
      if (split < 1) throw Error("Enter each header as Name: value.");
      try {
        h.append(line.slice(0, split).trim(), line.slice(split + 1).trim());
      } catch {
        throw Error("Invalid header name or value.");
      }
    }
    if (e.body.trim()) {
      try {
        JSON.parse(e.body);
      } catch {
        throw Error("Invalid JSON body. Check quotes, commas and brackets.");
      }
      if (!h.has("content-type")) h.set("Content-Type", "application/json");
    }
    active = control;
    $("cancel").hidden = false;
    for (const el of document.querySelectorAll<HTMLInputElement>(
      "#request input,#request textarea,#method,#send,#save",
    ))
      el.disabled = true;
    recent = [e, ...recent].slice(0, 20);
    render();
    statusEl.textContent = "Sending…";
    timer = window.setTimeout(() => {
      timeout = true;
      control.abort();
    }, 30000);
    const start = performance.now();
    const response = await fetch(url, {
      method: e.method,
      headers: h,
      body: e.body.trim() ? e.body : undefined,
      credentials: "omit",
      referrerPolicy: "no-referrer",
      signal: control.signal,
      cache: "no-store",
    });
    received = response.status + " " + response.statusText;
    const text = await readText(response);
    statusEl.textContent =
      received + " · " + Math.round(performance.now() - start) + " ms";
    statusEl.classList.toggle("bad", !response.ok);
    views = {
      Text: text,
      Headers: Array.from(response.headers, ([k, v]) => k + ": " + v).join(
        "\n",
      ),
    };
    try {
      views.JSON = JSON.stringify(JSON.parse(text), null, 2);
    } catch {
      /* Text or partial preview */
    }
    show(views.JSON ? "JSON" : "Text");
  } catch (error) {
    statusEl.classList.add("bad");
    statusEl.textContent = received
      ? received + " · incomplete"
      : active
        ? "No response"
        : "Not sent";
    result.textContent = !active
      ? (error as Error).message
      : timeout
        ? "Timed out after 30 seconds."
        : control.signal.aborted
          ? "Cancelled."
          : "Unable to read the response. Check the network, HTTPS and the server’s CORS policy. The request may have reached the server.";
  } finally {
    clearTimeout(timer);
    active = undefined;
    $("cancel").hidden = true;
    for (const el of document.querySelectorAll<HTMLInputElement>(
      "#request input,#request textarea,#method,#send,#save",
    ))
      el.disabled = false;
    sync();
  }
};
base.value = location.origin;
sync();
render();
show("");
result.textContent = "Send a request to inspect the response.";
export {};
