"use strict";

const preferences = (() => {
  const key = "enabled";
  const defaultEnabled = true;

  return {
    setEnabled(enabled) {
      return chrome.storage.local.set({ [key]: enabled });
    },

    async observeEnabled(onChange) {
      let receivedChange = false;
      chrome.storage.local.onChanged.addListener((changes) => {
        if (Object.hasOwn(changes, key)) {
          receivedChange = true;
          onChange(changes[key].newValue ?? defaultEnabled);
        }
      });

      const values = await chrome.storage.local.get({ [key]: defaultEnabled });
      // A storage event can arrive while the initial read is pending.
      if (!receivedChange) {
        onChange(values[key]);
      }
    },
  };
})();
