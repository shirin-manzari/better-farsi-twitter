"use strict";

const accountLocationApi = (() => {
  // X uses different AboutAccountQuery operations in its two web layouts.
  const classic = "https://x.com/i/api/graphql/XRqGa7EeokUU5kppkh13EA/AboutAccountQuery";
  const modern = "https://api.x.com/graphql/3M2SBIjPPDiTvMXkIWTx_w/AboutAccountQuery";
  // This is X's public web client identifier. The browser supplies the
  // signed-in session, and the request uses its existing CSRF protection.
  const webClient = "AAAAAAAAAAAAAAAAAAAAANRILgAAAAAAnNwIzUejRCOuH5E6I8xnZz4puTs%3D1Zv7ttfk8LF81IUq16cHjhLTvJu4FA33AGWWjCpTnA";

  async function lookup(handle, signal) {
    const csrf = document.cookie.match(/(?:^|;\s*)ct0=([a-f0-9]+)(?:;|$)/i)?.[1];
    if (!csrf) return { paused: true };

    const isModern = document.documentElement.hasAttribute("data-app-version");
    const url = new URL(isModern ? modern : classic);
    const variables = { screenName: handle };
    if (isModern) variables.__relay_internal__pv__xclientsfeaturesappviewerisloggedinrelayprovider = true;
    url.searchParams.set("variables", JSON.stringify(variables));

    const response = await fetch(url, {
      credentials: "include",
      redirect: "error",
      signal: AbortSignal.any([signal, AbortSignal.timeout(8000)]),
      headers: {
        authorization: `Bearer ${webClient}`,
        "x-csrf-token": csrf,
        "x-twitter-active-user": "yes",
        "x-twitter-auth-type": "OAuth2Session",
      },
    });
    if (response.status === 429) {
      const retry = response.headers.get("retry-after");
      const reset = Number(response.headers.get("x-rate-limit-reset")) * 1000;
      const retryAt = retry && /^\d+$/.test(retry)
        ? Date.now() + Number(retry) * 1000
        : Date.parse(retry ?? "");
      return { retryAt: Math.max(reset || 0, retryAt || 0, Date.now() + 60_000) };
    }
    if (response.status === 401 || response.status === 403 || response.status === 404) {
      return { paused: true };
    }
    if (!response.ok) return {};

    const { data } = await response.json();
    const account = data?.user_result_by_screen_name?.result ?? data?.user?.result;
    const returnedHandle = account?.core?.screen_name ?? account?.legacy?.screen_name;
    if (returnedHandle && returnedHandle.toLowerCase() !== handle) return {};
    const value = account?.about_profile?.account_based_in;
    const country = typeof value === "string" ? value.trim() : "";
    return { country: country.length <= 80 && !/^(unknown|not available|unavailable|n\/a)$/i.test(country) ? country : "" };
  }

  return { lookup };
})();
