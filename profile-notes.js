"use strict";

const profileNotes = (() => {
  const maxWords = 14;
  const reservedRoutes = new Set([
    "home", "explore", "notifications", "messages", "search", "compose",
    "settings", "i", "jobs", "tos", "privacy", "login", "logout", "signup",
  ]);
  const outsideProfile = 'article, [role="article"], [data-testid="UserCell"], [role="dialog"]';
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(`
    :host {
      all: initial;
      display: block;
      direction: rtl;
      margin-block: .35rem;
      font: .8125rem/1.45 Vazir, system-ui, sans-serif;
      color: CanvasText;
      color-scheme: light dark;
      --note-border: color-mix(in srgb, CanvasText 18%, Canvas);
      --note-fill: color-mix(in srgb, CanvasText 6%, Canvas);
    }
    [hidden] { display: none !important; }
    .sr-only, .status:not([data-error]) {
      position: absolute;
      inline-size: 1px;
      block-size: 1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }
    button {
      border: 1px solid transparent;
      border-radius: .5rem;
      padding: .25rem .55rem;
      background: Canvas;
      color: CanvasText;
      font: inherit;
      cursor: pointer;
    }
    button:disabled { cursor: default; opacity: .6; }
    button:not(:disabled):hover { background-color: var(--note-fill); }
    .trigger {
      display: inline-flex;
      align-items: baseline;
      gap: .45rem;
      max-inline-size: 100%;
      border-color: var(--note-border);
      border-radius: 1rem;
      padding: .2rem .6rem;
      text-align: start;
    }
    .trigger[data-saved] { background-color: var(--note-fill); }
    .trigger[data-saved]:not(:disabled):hover { border-color: GrayText; }
    .note {
      min-inline-size: 0;
      white-space: pre-wrap;
      overflow-wrap: anywhere;
    }
    .edit-mark { color: GrayText; flex: none; }
    form {
      box-sizing: border-box;
      inline-size: min(100%, 26rem);
      border: 1px solid var(--note-border);
      border-radius: .7rem;
      padding: .5rem;
      background-color: Canvas;
    }
    textarea {
      display: block;
      box-sizing: border-box;
      inline-size: 100%;
      min-block-size: 3.25rem;
      border: 0;
      border-radius: .4rem;
      padding: .4rem .5rem;
      background-color: var(--note-fill);
      color: CanvasText;
      font: inherit;
      direction: rtl;
      text-align: right;
      resize: vertical;
    }
    .actions {
      display: flex;
      direction: rtl;
      align-items: center;
      flex-wrap: wrap;
      gap: .2rem;
      margin-block-start: .4rem;
    }
    .save { border-color: var(--note-border); font-weight: 600; }
    .delete { color: GrayText; }
    .count { margin-inline-start: auto; padding-inline: .25rem; color: GrayText; white-space: nowrap; }
    :focus-visible { outline: 2px solid Highlight; outline-offset: 2px; }
    .status[data-error] { margin-block-start: .35rem; }
  `);
  let enabled = false;
  let timer;
  let view;

  function profileHandle() {
    const match = /^\/([a-z0-9_]{1,15})(?:\/(?:with_replies|media|highlights|articles|likes))?\/?$/i.exec(location.pathname);
    const handle = match?.[1].toLowerCase();
    return handle && !reservedRoutes.has(handle) ? handle : null;
  }

  function hasHandle(container, handle) {
    return [...container.querySelectorAll("span, bdi, [dir]")]
      .some((node) => !node.closest(outsideProfile) &&
        node.textContent.trim().toLowerCase() === `@${handle}`);
  }

  function findHeader(handle) {
    const main = document.querySelector('[data-testid="primaryColumn"]') ??
      document.querySelector('main, [role="main"]');
    if (!main) return null;
    // The classic layout has a profile-specific test ID. The rebuilt profile
    // has a visible h1 and a separate @handle in the same header block.
    for (const name of main.querySelectorAll('[data-testid="UserName"]')) {
      if (!name.closest(outsideProfile) && hasHandle(name, handle)) return name;
    }
    for (const heading of main.querySelectorAll('h1:not(.sr-only):not([aria-hidden="true"])')) {
      if (heading.closest(outsideProfile)) continue;
      for (let box = heading.parentElement; box && box !== main; box = box.parentElement) {
        if (box.querySelector('article, [role="article"], [role="tablist"]')) break;
        if (hasHandle(box, handle)) return box;
      }
    }
    return null;
  }

  function addElement(parent, tag, text) {
    const element = document.createElement(tag);
    if (text !== undefined) element.textContent = text;
    parent.append(element);
    return element;
  }

  function wordCount(value) {
    const text = value.trim();
    return text ? text.split(/\s+/u).length : 0;
  }

  function createView(handle) {
    const key = profileNoteStorage.keyFor(handle);
    const host = document.createElement("div");
    const shadow = host.attachShadow({ mode: "closed" });
    shadow.adoptedStyleSheets = [sheet];
    const section = addElement(shadow, "section");
    section.setAttribute("aria-label", "یادداشت خصوصی نمایه");
    const edit = addElement(section, "button");
    edit.className = "trigger";
    edit.type = "button";
    edit.disabled = true;
    edit.setAttribute("aria-expanded", "false");
    edit.setAttribute("aria-controls", "profile-note-editor");
    const icon = addElement(edit, "span", "✍️");
    icon.className = "edit-mark";
    icon.setAttribute("aria-hidden", "true");
    const displayed = addElement(edit, "span");
    displayed.className = "note";
    displayed.dir = "auto";
    const form = addElement(section, "form");
    form.id = "profile-note-editor";
    form.hidden = true;
    form.autocomplete = "off";
    const label = addElement(form, "label", "یادداشت خصوصی");
    label.className = "sr-only";
    label.htmlFor = "profile-note";
    const input = addElement(form, "textarea");
    input.id = "profile-note";
    input.rows = 2;
    input.dir = "auto";
    input.spellcheck = false;
    input.placeholder = "یادداشت خصوصی";
    input.setAttribute("aria-describedby", "profile-note-limit");
    const actions = addElement(form, "div");
    actions.className = "actions";
    const save = addElement(actions, "button", "ذخیره");
    save.className = "save";
    save.type = "submit";
    const cancel = addElement(actions, "button", "لغو");
    cancel.type = "button";
    const remove = addElement(actions, "button", "حذف");
    remove.className = "delete";
    remove.type = "button";
    remove.setAttribute("aria-label", "حذف یادداشت خصوصی");
    const limit = addElement(actions, "span");
    limit.className = "count";
    limit.id = "profile-note-limit";
    const status = addElement(section, "div");
    status.className = "status";
    status.setAttribute("role", "status");
    let note = "";
    let revision = 0;
    let saving = false;

    function update(value) {
      revision++;
      note = typeof value === "string" ? value : "";
      displayed.textContent = note || "یادداشت";
      edit.toggleAttribute("data-saved", Boolean(note));
      edit.title = note ? "ویرایش یادداشت خصوصی" : "افزودن یادداشت خصوصی";
      edit.setAttribute("aria-label", note ? `ویرایش یادداشت خصوصی. ${note}` : "افزودن یادداشت خصوصی");
      edit.disabled = false;
      remove.hidden = !note;
    }

    function updateLimit() {
      const count = wordCount(input.value);
      limit.textContent = `${count}/${maxWords} واژه`;
      input.setAttribute("aria-invalid", String(count > maxWords));
      save.disabled = saving || count === 0 || count > maxWords;
    }

    function closeEditor() {
      form.hidden = true;
      edit.hidden = false;
      edit.setAttribute("aria-expanded", "false");
      update(note);
      edit.focus();
    }

    function showStatus(message = "", error = false) {
      status.toggleAttribute("data-error", error);
      status.textContent = message;
    }

    edit.addEventListener("click", () => {
      input.value = note;
      edit.hidden = true;
      edit.setAttribute("aria-expanded", "true");
      form.hidden = false;
      showStatus();
      updateLimit();
      input.focus();
    });
    cancel.addEventListener("click", () => {
      showStatus();
      closeEditor();
    });
    input.addEventListener("input", updateLimit);

    async function write(value) {
      if (saving || !enabled || profileHandle() !== handle || !host.isConnected) return;
      saving = true;
      input.disabled = cancel.disabled = remove.disabled = true;
      updateLimit();
      try {
        if (value) await chrome.storage.local.set({ [key]: value });
        else await chrome.storage.local.remove(key);
        if (!host.isConnected || profileHandle() !== handle) return;
        update(value);
        closeEditor();
        showStatus(value ? "یادداشت ذخیره شد." : "یادداشت حذف شد.");
      } catch {
        showStatus("ذخیرهٔ تغییر انجام نشد. دوباره تلاش کنید.", true);
      } finally {
        saving = false;
        input.disabled = cancel.disabled = remove.disabled = false;
        updateLimit();
      }
    }

    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const value = input.value.trim();
      if (value && wordCount(value) <= maxWords) void write(value);
    });
    remove.addEventListener("click", () => { void write(""); });
    // Keep editor keystrokes out of X's global keyboard shortcuts.
    host.addEventListener("keydown", (event) => event.stopPropagation());

    update("");
    edit.disabled = true;
    const initialRevision = revision;
    chrome.storage.local.get(key).then((values) => {
      if (revision === initialRevision) update(values[key]);
    }).catch(() => {
      if (revision === initialRevision) showStatus("بارگذاری یادداشت انجام نشد. صفحه را تازه‌سازی کنید.", true);
    });
    return { handle, host, key, update };
  }

  function sync() {
    if (!enabled) return;
    const handle = profileHandle();
    if (view && view.handle !== handle) {
      view.host.remove();
      view = undefined;
    }
    if (!handle || view?.host.isConnected) return;
    const header = findHeader(handle);
    if (!header) return;

    view ??= createView(handle);
    header.after(view.host);
  }

  return {
    setEnabled(value) {
      const next = Boolean(value);
      if (enabled === next) return;
      enabled = next;
      if (enabled) {
        sync();
        window.navigation?.addEventListener("currententrychange", sync);
        timer = setInterval(sync, 850);
      } else {
        window.navigation?.removeEventListener("currententrychange", sync);
        clearInterval(timer);
        view?.host.remove();
        view = undefined;
      }
    },
    updateFromStorage(changes) {
      if (view && Object.hasOwn(changes, view.key)) view.update(changes[view.key].newValue);
    },
  };
})();

chrome.storage.local.onChanged.addListener(profileNotes.updateFromStorage);
