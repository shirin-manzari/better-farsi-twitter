"use strict";

const preferences = (() => {
  const defaults = {
    enabled: true,
    classicSidebar: true,
    hideRightColumn: true,
    hidePromotedPosts: true,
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

const profileNoteStorage = (() => {
  const prefix = "profile-note:";

  function apply(notes, key, value) {
    if (!key.startsWith(prefix)) return false;
    const handle = key.slice(prefix.length);
    if (!/^[a-z0-9_]{1,15}$/.test(handle)) return false;
    if (typeof value === "string" && value.trim()) notes.set(handle, value);
    else notes.delete(handle);
    return true;
  }

  return {
    keyFor(handle) {
      return prefix + handle;
    },

    async observe(onChange) {
      const notes = new Map();
      const pending = new Map();
      let ready = false;
      chrome.storage.local.onChanged.addListener((changes) => {
        let changed = false;
        for (const [key, { newValue }] of Object.entries(changes)) {
          if (!ready) {
            if (key.startsWith(prefix)) pending.set(key, newValue);
          } else if (apply(notes, key, newValue)) {
            changed = true;
          }
        }
        if (changed) onChange(notes);
      });

      const stored = await chrome.storage.local.get(null);
      for (const [key, value] of Object.entries(stored)) apply(notes, key, value);
      // A profile can save or delete a note while the first read is pending.
      for (const [key, value] of pending) apply(notes, key, value);
      pending.clear();
      ready = true;
      onChange(notes);
    },
  };
})();
