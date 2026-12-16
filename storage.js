"use strict";

const preferences = (() => {
  const defaults = {
    enabled: true,
    classicSidebar: true,
    hideRightColumn: true,
    vazir: true,
    accountLocation: true,
    simSefid: true,
  };

  return {
    set(key, value) {
      return chrome.storage.local.set({ [key]: value });
    },

    async observe(onChange) {
      let current;
      const pending = {};

      chrome.storage.local.onChanged.addListener((changes) => {
        const updates = {};
        for (const key of Object.keys(defaults)) {
          if (Object.hasOwn(changes, key)) {
            const value = changes[key].newValue;
            updates[key] = typeof value === "boolean" ? value : defaults[key];
          }
        }
        if (Object.keys(updates).length === 0) return;

        if (current) {
          current = { ...current, ...updates };
          onChange(current);
        } else {
          Object.assign(pending, updates);
        }
      });

      const stored = await chrome.storage.local.get(defaults);
      for (const key of Object.keys(defaults)) {
        if (typeof stored[key] !== "boolean") stored[key] = defaults[key];
      }
      // Keep any newer storage events that arrived during the initial read.
      current = { ...stored, ...pending };
      onChange(current);
    },
  };
})();
