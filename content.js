"use strict";

function applyEnabled(enabled) {
  // Future page styles can use this attribute as their master switch.
  document.documentElement.toggleAttribute("data-tidy-x-farsi-enabled", enabled);
}

preferences.observeEnabled(applyEnabled).catch(() => {
  applyEnabled(false);
});
