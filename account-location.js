"use strict";

const accountLocation = (() => {
  const authorSelector = '[data-testid="User-Name"], article .x-middot-group';
  const landmarkSelector = 'main, [role="main"]';
  const cachePrefix = "account-location:";
  const cacheLifetime = 24 * 60 * 60 * 1000;
  const pins = new Map();
  const pendingRows = new Set();
  const visibleRows = new Set();
  const unavailable = new Map();
  const locations = new Map();
  let enabled = false;
  let showPins = false;
  let dimIran = false;
  let root;
  let observedPath;
  let timer;
  let frame;
  let lookupTimer;
  let currentLookup;
  let nextLookupAt = 0;

  function cleanText(node) {
    return node.textContent.replace(/\s+/g, " ").trim();
  }

  function readAuthor(row) {
    const post = row.closest('article, [role="article"][data-testid="tweet"]');
    if (!post || post.parentElement?.closest('article, [role="article"]')) return null;

    const wrapper = post.closest('[data-href]');
    const permalink = wrapper?.getAttribute("data-href");
    const pathHandle = /^\/([a-z0-9_]{1,15})\/status\/\d+(?:[/?#]|$)/i.exec(permalink ?? "")?.[1].toLowerCase();
    const links = [...row.querySelectorAll("a[href]")].filter(
      (link) => link.origin === location.origin && !link.hasAttribute("data-bft-account-pin")
    );
    const timeLink = links.find((link) =>
      link.getAttribute("aria-hidden") !== "true" && /^\/[a-z0-9_]{1,15}\/status\/\d+\/?$/i.test(link.pathname)
    );
    const timeHandle = /^\/([a-z0-9_]{1,15})\/status\/\d+\/?$/i.exec(timeLink?.pathname ?? "")?.[1].toLowerCase();
    if (pathHandle && timeHandle && pathHandle !== timeHandle) return null;

    const handle = pathHandle ?? timeHandle;
    const handleText = [...row.querySelectorAll("span, bdi")].find((node) => {
      const text = cleanText(node).toLowerCase();
      return /^@[a-z0-9_]{1,15}$/.test(text) && (!handle || text === `@${handle}`);
    });
    const confirmedHandle = handle ?? handleText?.textContent.trim().slice(1).toLowerCase();
    if (!confirmedHandle) return null;

    const profile = links.find((link) => link.pathname.toLowerCase() === `/${confirmedHandle}`);
    if (!profile && !handle) return null;
    const timestamp = timeLink ?? row.querySelector("time");
    const marker = handleText ?? profile ?? timestamp ??
      [...row.children].findLast((node) => !node.hasAttribute("data-bft-account-pin"));
    let anchor = marker?.closest("a") ?? marker;
    if (!anchor || anchor === row || !row.contains(anchor)) return null;

    // The handle can sit inside several wrappers. Put the pin beside the
    // handle's branch in the same line as the timestamp, outside native links.
    while (timestamp && anchor.parentElement !== row &&
           !anchor.parentElement.contains(timestamp)) {
      anchor = anchor.parentElement;
    }
    return { handle: confirmedHandle, anchor };
  }

  function getCountry(handle) {
    const record = locations.get(handle);
    return record?.expiresAt > Date.now() && typeof record.country === "string" ? record.country : "";
  }

  function updatePin(item, country) {
    if (!showPins || !country) {
      item.pin?.remove();
      item.pin = null;
      return;
    }
    if (!item.pin) {
      item.pin = document.createElement("bdi");
      item.pin.setAttribute("data-bft-account-pin", "");
      item.pin.append(document.createElement("span"));
    }
    const label = `📍 ${country}`;
    const text = item.pin.firstElementChild;
    if (text.textContent !== label) text.textContent = label;
    item.pin.title = `Account based in ${country} (reported by X)`;
    if (item.pin.previousSibling !== item.anchor) item.anchor.after(item.pin);
  }

  function renderRow(row) {
    const previous = pins.get(row);
    const target = root?.contains(row) && row.matches(authorSelector) ? readAuthor(row) : null;
    if (!target?.anchor) {
      previous?.pin?.remove();
      row.removeAttribute("data-bft-sim-sefid-author");
      pins.delete(row);
      visibleRows.delete(row);
      viewport.unobserve(row);
      return;
    }
    if (!previous || previous.handle !== target.handle || previous.anchor !== target.anchor) {
      previous?.pin?.remove();
      pins.set(row, { ...target, pin: null });
      viewport.observe(row);
    }
    const country = getCountry(target.handle);
    // Match an explicit country from X's About data, never a region or bio.
    const basedInIran = /^(?:iran(?:, islamic republic of| \(islamic republic of\))?|islamic republic of iran|(?:جمهوری اسلامی )?ا[یي]ران)$/i.test(country.trim());
    row.toggleAttribute("data-bft-sim-sefid-author", dimIran && basedInIran);
    updatePin(pins.get(row), country);
  }

  const viewport = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) {
      if (isIntersecting && pins.has(target)) visibleRows.add(target);
      else visibleRows.delete(target);
    }
    scheduleLookup();
  });

  function scheduleLookup() {
    if (!enabled || document.hidden || currentLookup || lookupTimer !== undefined || !Number.isFinite(nextLookupAt)) return;
    const now = Date.now();
    let nextWake = Infinity;
    for (const row of visibleRows) {
      const handle = pins.get(row)?.handle;
      if (!handle || !root?.contains(row) || getCountry(handle)) continue;
      const readyAt = Math.max(nextLookupAt, unavailable.get(handle) ?? 0);
      if (readyAt > now) {
        nextWake = Math.min(nextWake, readyAt);
        continue;
      }
      lookupTimer = setTimeout(() => {
        lookupTimer = undefined;
        if (!document.hidden && visibleRows.has(row) && pins.get(row)?.handle === handle &&
            root?.contains(row) && !getCountry(handle)) {
          void lookup(handle);
        } else {
          scheduleLookup();
        }
      }, 0);
      return;
    }
    if (Number.isFinite(nextWake)) {
      lookupTimer = setTimeout(() => {
        lookupTimer = undefined;
        scheduleLookup();
      }, Math.min(nextWake - now, 2_147_483_647));
    }
  }

  async function lookup(handle) {
    const controller = new AbortController();
    currentLookup = controller;
    nextLookupAt = Date.now() + 1500;
    try {
      const result = await accountLocationApi.lookup(handle, controller.signal);
      if (controller.signal.aborted) return;
      if (result.paused) {
        nextLookupAt = Infinity;
      } else if (result.retryAt) {
        nextLookupAt = result.retryAt;
      } else if (result.country) {
        const record = { country: result.country, expiresAt: Date.now() + cacheLifetime };
        locations.set(handle, record);
        for (const [row, item] of pins) {
          if (item.handle === handle) pendingRows.add(row);
        }
        if (pendingRows.size) schedule();
        await chrome.storage.local.set({ [cachePrefix + handle]: record });
      } else {
        unavailable.set(handle, Date.now() + 30 * 60_000);
      }
    } catch {
      if (!controller.signal.aborted) unavailable.set(handle, Date.now() + 5 * 60_000);
    } finally {
      if (currentLookup === controller) currentLookup = undefined;
      scheduleLookup();
    }
  }

  function flush() {
    frame = undefined;
    if (!enabled) return;
    if (location.pathname !== observedPath || !root?.isConnected) {
      syncPage();
      return;
    }
    let count = 0;
    for (const row of pendingRows) {
      pendingRows.delete(row);
      renderRow(row);
      if (++count === 40) break;
    }
    if (pendingRows.size) schedule();
    scheduleLookup();
  }

  function schedule() {
    if (frame === undefined) frame = requestAnimationFrame(flush);
  }

  function collect(element) {
    if (!(element instanceof Element)) return;
    if (element.matches(authorSelector)) pendingRows.add(element);
    for (const row of element.querySelectorAll(authorSelector)) pendingRows.add(row);
  }

  const observer = new MutationObserver((mutations) => {
    let removed = false;
    for (const mutation of mutations) {
      const nodes = [...mutation.addedNodes, ...mutation.removedNodes];
      if (nodes.length && nodes.every((node) => node instanceof Element && node.hasAttribute("data-bft-account-pin"))) continue;
      const element = mutation.target instanceof Element ? mutation.target : mutation.target.parentElement;
      if (element?.closest("[data-bft-account-pin]")) continue;
      const row = element?.closest(authorSelector);
      if (row) pendingRows.add(row);
      if (mutation.attributeName === "data-href") collect(element);
      for (const node of mutation.addedNodes) collect(node);
      if (mutation.removedNodes.length) removed = true;
    }
    if (removed) {
      for (const row of pins.keys()) {
        if (!root?.contains(row)) pendingRows.add(row);
      }
    }
    if (pendingRows.size) schedule();
  });

  function disconnect() {
    observer.disconnect();
    if (frame !== undefined) cancelAnimationFrame(frame);
    frame = undefined;
    pendingRows.clear();
    viewport.disconnect();
    visibleRows.clear();
    for (const [row, { pin }] of pins) {
      pin?.remove();
      row.removeAttribute("data-bft-sim-sefid-author");
    }
    pins.clear();
    root = undefined;
  }

  function syncPage() {
    if (!enabled) return;
    const path = location.pathname;
    const nextRoot = observedPath === path && root?.isConnected
      ? root
      : document.querySelector(landmarkSelector);
    if (root === nextRoot && observedPath === path) return;

    disconnect();
    observedPath = path;
    root = nextRoot;
    if (!root) return;
    observer.observe(root, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: ["href", "data-href"],
    });
    collect(root);
    schedule();
  }

  function observeLocations() {
    let changedDuringRead = new Set();
    const onLocationChange = (changes) => {
      for (const [key, { newValue }] of Object.entries(changes)) {
        if (!key.startsWith(cachePrefix)) continue;
        const handle = key.slice(cachePrefix.length);
        changedDuringRead?.add(key);
        if (newValue) locations.set(handle, newValue);
        else locations.delete(handle);
        for (const [row, { handle: author }] of pins) {
          if (author === handle) pendingRows.add(row);
        }
      }
      if (pendingRows.size) schedule();
    };
    chrome.storage.local.onChanged.addListener(onLocationChange);
    chrome.storage.local.get(null).then((items) => {
      const expired = [];
      for (const [key, record] of Object.entries(items)) {
        if (!key.startsWith(cachePrefix) || changedDuringRead.has(key)) continue;
        if (record?.expiresAt > Date.now()) locations.set(key.slice(cachePrefix.length), record);
        else expired.push(key);
      }
      for (const row of pins.keys()) pendingRows.add(row);
      if (pendingRows.size) schedule();
      if (expired.length) return chrome.storage.local.remove(expired);
    }).catch(() => {}).finally(() => { changedDuringRead = undefined; });
  }

  observeLocations();

  return {
    setFeatures(nextShowPins, nextDimIran) {
      if (showPins === Boolean(nextShowPins) && dimIran === Boolean(nextDimIran)) return;
      showPins = Boolean(nextShowPins);
      dimIran = Boolean(nextDimIran);
      const next = showPins || dimIran;
      if (enabled === next) {
        for (const row of pins.keys()) pendingRows.add(row);
        if (pendingRows.size) schedule();
        return;
      }
      enabled = next;
      if (enabled) {
        if (!Number.isFinite(nextLookupAt)) nextLookupAt = 0;
        syncPage();
        window.navigation?.addEventListener("currententrychange", syncPage);
        document.addEventListener("visibilitychange", scheduleLookup);
        timer = setInterval(syncPage, 850);
      } else {
        clearInterval(timer);
        clearTimeout(lookupTimer);
        lookupTimer = undefined;
        currentLookup?.abort();
        currentLookup = undefined;
        window.navigation?.removeEventListener("currententrychange", syncPage);
        document.removeEventListener("visibilitychange", scheduleLookup);
        disconnect();
      }
    },
  };
})();
