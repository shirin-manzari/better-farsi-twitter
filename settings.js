"use strict";

const toggles = document.querySelectorAll("input[data-preference]");
const status = document.querySelector("#status");
const saving = new Set();
let savedSettings;

function showSettings(settings) {
  savedSettings = settings;
  for (const toggle of toggles) {
    const key = toggle.dataset.preference;
    if (saving.has(key)) continue;
    toggle.checked = settings[key];
    toggle.disabled = false;
  }
}

preferences.observe(showSettings).catch(() => {
  status.textContent = "Could not load settings. Reopen this page to try again.";
});

for (const toggle of toggles) {
  toggle.addEventListener("change", async () => {
    const key = toggle.dataset.preference;
    const value = toggle.checked;
    status.textContent = "";
    saving.add(key);
    toggle.disabled = true;
    try {
      await preferences.set(key, value);
    } catch {
      toggle.checked = savedSettings[key];
      status.textContent = "Could not save the setting. Try again.";
    } finally {
      saving.delete(key);
      toggle.checked = savedSettings[key];
      toggle.disabled = false;
    }
  });
}

document.querySelector("#open-options")?.addEventListener("click", async () => {
  try {
    await chrome.runtime.openOptionsPage();
    window.close();
  } catch {
    status.textContent = "Could not open settings. Try again.";
  }
});
