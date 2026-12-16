"use strict";

function applySettings(settings) {
  const root = document.documentElement;
  root.toggleAttribute("data-tidy-x-farsi-classic-sidebar", settings.enabled && settings.classicSidebar);
  root.toggleAttribute("data-tidy-x-farsi-right", settings.enabled && settings.hideRightColumn);
  root.toggleAttribute("data-bft-hide-promoted-posts", settings.enabled && settings.hidePromotedPosts);
  root.toggleAttribute("data-tidy-x-farsi-vazir", settings.enabled && settings.vazir);
  const dimIran = settings.enabled && settings.simSefid;
  root.toggleAttribute("data-bft-sim-sefid", dimIran);
  accountLocation.setFeatures(settings.enabled && settings.accountLocation, dimIran);
  profileNotes.setEnabled(settings.enabled);
}

preferences.observe(applySettings).catch(() => {
  applySettings({ enabled: false });
});
