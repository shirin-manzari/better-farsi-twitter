"use strict";

const toggle = document.querySelector("#enabled");
const status = document.querySelector("#status");
let savedEnabled;

function showEnabled(enabled) {
  savedEnabled = enabled;
  toggle.checked = enabled;
  toggle.disabled = false;
  status.textContent = "";
}

preferences.observeEnabled(showEnabled).catch(() => {
  status.textContent = "Could not load the setting. Reopen this page to try again.";
});

toggle.addEventListener("change", async () => {
  status.textContent = "";
  toggle.disabled = true;
  try {
    await preferences.setEnabled(toggle.checked);
  } catch {
    toggle.checked = savedEnabled;
    status.textContent = "Could not save the setting. Try again.";
  } finally {
    toggle.disabled = false;
  }
});

document.querySelector("#open-options")?.addEventListener("click", async () => {
  try {
    await chrome.runtime.openOptionsPage();
    window.close();
  } catch {
    status.textContent = "Could not open settings. Try again.";
  }
});
