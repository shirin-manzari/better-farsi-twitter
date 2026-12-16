"use strict";

function applySettings(settings) {
  const root = document.documentElement;
  root.toggleAttribute("data-tidy-x-farsi-classic-sidebar", settings.enabled && settings.classicSidebar);
  root.toggleAttribute("data-tidy-x-farsi-right", settings.enabled && settings.hideRightColumn);
  root.toggleAttribute("data-tidy-x-farsi-vazir", settings.enabled && settings.vazir);
  accountLocation.setEnabled(settings.enabled && settings.accountLocation);
}

preferences.observe(applySettings).catch(() => {
  applySettings({ enabled: false });
});
