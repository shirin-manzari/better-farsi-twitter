"use strict";

document.querySelector("#settings-controls").outerHTML = `
  <header class="menu-header">
    <h1 dir="ltr">Better Farsi Twitter</h1>
    <label class="master">
      <span class="sr-only">فعال‌سازی افزونه</span>
      <input
        class="switch"
        data-preference="enabled"
        type="checkbox"
        role="switch"
        disabled
      />
    </label>
  </header>
  <div class="menu-panels">
    <section class="panel" aria-labelledby="appearance-title">
      <h2 id="appearance-title">ظاهر</h2>
      <label class="setting">
        نوار کناری کلاسیک
        <input
          class="switch"
          data-preference="classicSidebar"
          type="checkbox"
          role="switch"
          disabled
        />
      </label>
      <label class="setting">
        پنهان‌کردن ستون سمت راست و دکمه‌ها
        <input
          class="switch"
          data-preference="hideRightColumn"
          type="checkbox"
          role="switch"
          disabled
        />
      </label>
      <label class="setting">
        فونت وزیر
        <input
          class="switch"
          data-preference="vazir"
          type="checkbox"
          role="switch"
          disabled
        />
      </label>
    </section>
    <section class="panel" aria-labelledby="timeline-title">
      <h2 id="timeline-title">تایم‌لاین</h2>
      <label class="setting">
        پنهان‌کردن پست‌های تبلیغاتی
        <input
          class="switch"
          data-preference="hidePromotedPosts"
          type="checkbox"
          role="switch"
          disabled
        />
      </label>
      <label class="setting">
        نمایش موقعیت مکانی حساب‌ها
        <input
          class="switch"
          data-preference="accountLocation"
          type="checkbox"
          role="switch"
          disabled
        />
      </label>
      <label class="setting">
        <span
          ><span id="sim-sefid-label">سیمکارت سفید</span
          ><small id="sim-sefid-description"
            >کم‌رنگ‌کردن پست‌های حساب‌های مستقر در ایران</small
          ></span
        >
        <input
          class="switch"
          data-preference="simSefid"
          type="checkbox"
          role="switch"
          aria-labelledby="sim-sefid-label"
          aria-describedby="sim-sefid-description"
          disabled
        />
      </label>
    </section>
  </div>
`;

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
