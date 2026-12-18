"use strict";

const notebookSearch = document.querySelector("#notebook-search");
const notebookStatus = document.querySelector("#notebook-status");
const notebookEntries = document.querySelector("#notebook-entries");
let notebookNotes = [];

function normalizeSearch(text) {
  return text
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[يى]/g, "ی")
    .replace(/ك/g, "ک")
    .replace(/\u200c/g, "");
}

function renderNotebook() {
  const query = normalizeSearch(notebookSearch.value).trim();
  const terms = query.split(/\s+/).filter(Boolean);
  const matches = notebookNotes.filter(({ searchable }) =>
    terms.every((term) => searchable.includes(term)),
  );
  const list = document.createDocumentFragment();
  for (const { handle, note } of matches) {
    const item = document.createElement("li");
    const link = document.createElement("a");
    link.href = `https://x.com/${handle}`;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    const name = document.createElement("strong");
    name.dir = "ltr";
    name.textContent = `@${handle}`;
    const text = document.createElement("span");
    text.dir = "auto";
    text.textContent = note;
    link.append(name, text);
    item.append(link);
    list.append(item);
  }
  notebookEntries.replaceChildren(list);

  if (!notebookNotes.length) {
    notebookStatus.textContent =
      "برای نمایش یادداشت، در نمایه یک حساب توییتر یادداشت خصوصی اضافه کنید.";
  } else if (!matches.length) {
    notebookStatus.textContent = "حسابی پیدا نشد.";
  } else {
    const count = matches.length;
    notebookStatus.textContent = `${count} حساب`;
  }
  notebookSearch.disabled = !notebookNotes.length;
}

notebookSearch.addEventListener("input", renderNotebook);
profileNoteStorage
  .observe((notes) => {
    notebookNotes = [...notes.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([handle, note]) => ({
        handle,
        note,
        searchable: normalizeSearch(`@${handle} ${note}`),
      }));
    renderNotebook();
  })
  .catch(() => {
    notebookStatus.textContent =
      "بارگذاری یادداشت‌ها انجام نشد. صفحهٔ تنظیمات را تازه‌سازی کنید.";
  });
