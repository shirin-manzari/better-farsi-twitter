"use strict";

function applySettings(settings) {
  const root = document.documentElement;
  root.toggleAttribute("data-tidy-x-farsi-right", settings.enabled && settings.hideRightColumn);
}

preferences.observe(applySettings).catch(() => {
  applySettings({ enabled: false });
});
