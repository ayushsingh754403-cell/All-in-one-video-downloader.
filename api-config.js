// ==========================================
// api-config.js (v13 - auto-switch ready)
// ==========================================

const MASTER_KEYS = [
  "c254b0f515mshf55c530c4f26d36p12d429jsnaada8b160b33"
];

const PROXY_ENDPOINT = "";

const COOLDOWN_MS = 60 * 60 * 1000;
const AUTH_COOLDOWN_MS = 6 * 60 * 60 * 1000;
const NOT_FOUND_COOLDOWN_MS = 15 * 60 * 1000;
const REQUEST_TIMEOUT_MS = 12000;
const STORAGE_KEY = "aio_downloader_cooldowns_v13";
const VERIFIED_STORAGE_KEY = "aio_downloader_verified_v13";

const API_CONFIG = {
  instagram: {
    keys: [...MASTER_KEYS],
    routes: [
      {
        name: "instagram-primary",
        host: "instagram-downloader-download-instagram-stories-videos4.p.rapidapi.com",
        endpoint: "/convert",
        param: "url",
        method: "GET",
        mediaType: "video",
        verified: false,
        disabled: false
      },
      {
        name: "instagram-backup",
        host: "instagram-downloader-download-instagram-videos-stories1.p.rapidapi.com",
        endpoint: "/fetch",
        param: "url",
        method: "GET",
        mediaType: "video",
        verified: false,
        disabled: false
      }
    ]
  },

  facebook: {
    keys: [...MASTER_KEYS],
    routes: [
      {
        name: "facebook-primary",
        host: "facebook-reel-and-video-downloader.p.rapidapi.com",
        endpoint: "/app/main.php",
        param: "url",
        method: "GET",
        mediaType: "video",
        verified: false,
        disabled: false
      },
      {
        name: "facebook-backup",
        host: "facebook-reel-and-video-downloader.p.rapidapi.com",
        endpoint: "/api/download",
        param: "url",
        method: "GET",
        mediaType: "video",
        verified: false,
        disabled: false
      }
    ]
  },

  pinterest: {
    keys: [...MASTER_KEYS],
    routes: [
      {
        name: "pinterest-primary",
        host: "pinterest-any-media-downloader.p.rapidapi.com",
        endpoint: "/pinterest_download",
        param: "pinterest_url",
        method: "GET",
        mediaType: "video",
        verified: false,
        disabled: false
      },
      {
        name: "pinterest-backup",
        host: "pinterest-any-media-downloader.p.rapidapi.com",
        endpoint: "/api/download",
        param: "url",
        method: "GET",
        mediaType: "video",
        verified: false,
        disabled: false
      }
    ]
  },

  twitter: {
    keys: [...MASTER_KEYS],
    routes: [
      {
        name: "twitter-primary",
        host: "twitter-video-and-image-downloader.p.rapidapi.com",
        endpoint: "/twitter",
        param: "url",
        method: "GET",
        mediaType: "video",
        verified: false,
        disabled: false
      },
      {
        name: "twitter-backup",
        host: "twitter-video-and-image-downloader.p.rapidapi.com",
        endpoint: "/api/download",
        param: "url",
        method: "GET",
        mediaType: "video",
        verified: false,
        disabled: false
      }
    ]
  },

  youtube: {
    keys: [...MASTER_KEYS],
    routes: [
      {
        name: "youtube-primary",
        host: "youtube-video-fast-downloader-24-7.p.rapidapi.com",
        endpoint: "/get-video-info/{videoId}",
        param: null,
        extraParams: {
          return_available_quality: "false",
          response_mode: "default"
        },
        method: "GET",
        mediaType: "video",
        verified: false,
        disabled: false
      },
      {
        name: "youtube-backup-media",
        host: "youtube-mp4-mp3-downloader.p.rapidapi.com",
        endpoint: "/api/v2/video/download",
        param: "url",
        method: "GET",
        mediaType: "video",
        verified: false,
        disabled: false
      },
      {
        name: "youtube-subtitles-only",
        host: "youtube-mp4-mp3-downloader.p.rapidapi.com",
        endpoint: "/api/v2/subtitles/download",
        param: "url",
        extraParams: {
          source: "manual",
          format: "vtt",
          start: "0"
        },
        method: "GET",
        mediaType: "subtitles",
        allowAsVideo: false,
        verified: false,
        disabled: false
      }
    ]
  },

  tiktok: {
    keys: [...MASTER_KEYS],
    routes: [
      {
        name: "tiktok-primary",
        host: "tiktok-video-downloader-api.p.rapidapi.com",
        endpoint: "/api/download",
        param: "url",
        method: "GET",
        mediaType: "video",
        verified: false,
        disabled: false
      },
      {
        name: "tiktok-backup",
        host: "tiktok-video-downloader-api.p.rapidapi.com",
        endpoint: "/v1/video/info",
        param: "url",
        method: "GET",
        mediaType: "video",
        verified: false,
        disabled: true
      }
    ]
  }
};

let memoryCooldowns = {};
let memoryVerified = {};
let writeQueue = Promise.resolve();

function enqueueWrite(task) {
  writeQueue = writeQueue.then(task, task);
  return writeQueue;
}

function readStorageMap(storageKey) {
  try {
    const raw = JSON.parse(localStorage.getItem(storageKey) || "{}");
    return raw && typeof raw === "object" ? raw : {};
  } catch {
    return null;
  }
}

function loadCooldowns() {
  const disk = readStorageMap(STORAGE_KEY);
  if (disk !== null) {
    memoryCooldowns = { ...disk };
  }
  return { ...memoryCooldowns };
}

function saveCooldowns(map) {
  memoryCooldowns = { ...map };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(memoryCooldowns));
  } catch {}
}

function loadVerifiedMap() {
  const disk = readStorageMap(VERIFIED_STORAGE_KEY);
  if (disk !== null) {
    memoryVerified = { ...disk };
  }
  return { ...memoryVerified };
}

function saveVerifiedRoute(platform, routeName) {
  return enqueueWrite(() => {
    const map = loadVerifiedMap();
    map[`${platform}::${routeName}`] = Date.now();
    memoryVerified = { ...map };
    try {
      localStorage.setItem(VERIFIED_STORAGE_KEY, JSON.stringify(memoryVerified));
    } catch {}
  });
}

function isRouteVerified(platform, route, verifiedMap) {
  if (route.verified === true) return true;
  return Boolean(verifiedMap && verifiedMap[`${platform}::${route.name}`]);
}

function hashKey(key) {
  let h = 0x811c9dc5;
  const s = String(key || "");
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16);
}

function maskKey(key) {
  if (!key || key.length < 8) return "***";
  return `${key.slice(0, 4)}...${key.slice(-4)}`;
}

function getCooldownId(platform, routeName, apiKey) {
  return `${platform}::${routeName}::k_${hashKey(apiKey)}`;
}

function isCoolingDown(cooldowns, id, now) {
  const until = cooldowns[id];
  return typeof until === "number" && until > now;
}

function setCooldown(id, durationMs = COOLDOWN_MS) {
  return enqueueWrite(() => {
    const map = loadCooldowns();
    const until = Date.now() + durationMs;
    if (!map[id] || map[id] < until) {
      map[id] = until;
      saveCooldowns(map);
    }
  });
}

function clearCooldown(id) {
  return enqueueWrite(() => {
    const map = loadCooldowns();
    if (id in map) {
      delete map[id];
      saveCooldowns(map);
    }
  });
}

function extractYouTubeId(mediaUrl) {
  try {
    const u = new URL(mediaUrl);
    if (u.hostname.includes("youtu.be")) {
      const id = u.pathname.replace(/^\/+/, "").split("/")[0];
      return /^[a-zA-Z0-9_-]{6,20}$/.test(id) ? id : null;
    }
    const v = u.searchParams.get("v");
    if (v && /^[a-zA-Z0-9_-]{6,20}$/.test(v)) return v;
    const match = u.pathname.match(/\/(?:shorts|embed|v|live)\/([a-zA-Z0-9_-]{6,20})/);
    return match ? match[1] : null;
  } catch {
    return null;
  }
}

function buildApiUrl(route, mediaUrl) {
  let endpoint = route.endpoint || "";
  if (endpoint.includes("{videoId}")) {
    const videoId = extractYouTubeId(mediaUrl);
    if (!videoId) {
      throw new Error(`Invalid YouTube videoId for route: ${route.name}`);
    }
    endpoint = endpoint.replace("{videoId}", encodeURIComponent(videoId));
  }

  const url = new URL(`https://${route.host}${endpoint}`);
  if (route.extraParams && typeof route.extraParams === "object") {
    for (const [k, v] of Object.entries(route.extraParams)) {
      url.searchParams.set(k, v);
    }
  }
  if (route.param && mediaUrl) {
    url.searchParams.set(route.param, mediaUrl);
  }
  return url.toString();
}

const PAGE_SHARE_HOST_RE =
  /(?:^|\.)(?:instagram\.com|facebook\.com|fb\.watch|pin\.it|pinterest\.com|twitter\.com|x\.com|youtube\.com|youtu\.be|tiktok\.com|vm\.tiktok\.com)(?:\/|$)/i;

const STRICT_MEDIA_KEY_RE =
  /^(?:download_url|video_url|play_url|stream_url|hd_url|sd_url|media_url|audio_url|hq_url|mux_url|manifest_url|m3u8_url|mp4_url)$/i;

const NON_MEDIA_KEY_HINT_RE =
  /(?:thumb|thumbnail|poster|cover|avatar|icon|logo|profile|share|page|webpage|canonical|redirect|info|error|message|origin|referer)/i;

function isMediaUrl(value, mediaType, keyHint = "") {
  if (typeof value !== "string") return false;
  const s = value.trim();
  let parsed;
  try {
    parsed = new URL(s);
  } catch {
    return false;
  }
  if (!/^https?:$/i.test(parsed.protocol)) return false;

  if (
    /(?:error|message|not_found|login|captcha|invalid_url)/i.test(s) &&
    !/\.(mp4|m3u8|webm|mov|mp3|m4a|vtt|srt)(\?|#|$)/i.test(s)
  ) {
    return false;
  }

  if (mediaType === "subtitles") {
    return /\.(vtt|srt|ass|ttml)(\?|#|$)/i.test(s) || /(subtitle|caption|timedtext)/i.test(s);
  }

  const hasMediaExt = /\.(mp4|m3u8|webm|mov|mp3|m4a)(\?|#|$)/i.test(s);
  const hasStreamHint =
    /(?:\/download|\/stream|\/playback|\/get_media|\/video_proxy|mime=(?:video|audio)|token=|signature=|expires=)/i.test(s);

  if (PAGE_SHARE_HOST_RE.test(parsed.hostname) && !hasMediaExt) return false;
  if (hasMediaExt || hasStreamHint) return true;

  if (
    keyHint &&
    STRICT_MEDIA_KEY_RE.test(keyHint) &&
    !NON_MEDIA_KEY_HINT_RE.test(keyHint) &&
    !/\.(jpg|jpeg|png|webp|gif|svg|ico|html|php|json|xml)(\?|#|$)/i.test(s)
  ) {
    return true;
  }

  return false;
}

function isErrorNode(node) {
  if (!node || typeof node !== "object") return false;
  if (node.error === true || node.success === false || node.status === "error" || node.status === "fail") {
    return true;
  }
  if (typeof node.error === "string" && node.error.trim().length > 0) {
    return true;
  }
  return false;
}

function extractMediaUrls(data, mediaType = "video") {
  const found = [];
  if (!data) return found;

  if (typeof data === "string") {
    if (
      mediaType === "subtitles" &&
      (data.includes("WEBVTT") || /^\d+\s*\r?\n\d{2}:\d{2}:\d{2}/m.test(data))
    ) {
      found.push(data);
    } else if (isMediaUrl(data, mediaType)) {
      found.push(data.trim());
    }
    return found;
  }

  if (typeof data !== "object" || isErrorNode(data)) return found;

  const stack = [{ node: data, keyHint: "" }];
  const seen = new Set();
  let steps = 0;

  while (stack.length > 0 && steps < 400) {
    const { node: cur, keyHint } = stack.pop();
    steps++;
    if (!cur || typeof cur !== "object" || seen.has(cur) || isErrorNode(cur)) continue;
    seen.add(cur);

    if (Array.isArray(cur)) {
      for (const item of cur) {
        if (typeof item === "string" && isMediaUrl(item, mediaType, keyHint)) {
          found.push(item.trim());
        } else if (item && typeof item === "object" && !isErrorNode(item)) {
          stack.push({ node: item, keyHint });
        }
      }
      continue;
    }

    for (const [k, v] of Object.entries(cur)) {
      if (typeof v === "string") {
        const trimmed = v.trim();
        if (isMediaUrl(trimmed, mediaType, k)) {
          found.push(trimmed);
        } else if (
          mediaType === "subtitles" &&
          /^(vtt|srt|subtitles?|captions?|transcript)$/i.test(k) &&
          trimmed.length > 20
        ) {
          found.push(trimmed);
        }
      } else if (v && typeof v === "object" && !isErrorNode(v)) {
        stack.push({ node: v, keyHint: k });
      }
    }
  }

  return [...new Set(found)];
}

async function parseBody(response) {
  const rawText = await response.text().catch(() => "");
  if (!rawText) return { data: null, rawText: "" };
  try {
    return { data: JSON.parse(rawText), rawText };
  } catch {
    return { data: rawText, rawText };
  }
}

function createTimeoutSignal(externalSignal, timeoutMs = REQUEST_TIMEOUT_MS) {
  const controller = new AbortController();
  let timedOut = false;

  const onAbort = () => {
    controller.abort(externalSignal.reason || new DOMException("Aborted", "AbortError"));
  };

  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort(externalSignal.reason);
    } else {
      externalSignal.addEventListener("abort", onAbort, { once: true });
    }
  }

  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort(new DOMException("Request timed out", "TimeoutError"));
  }, timeoutMs);

  return {
    signal: controller.signal,
    didTimeout: () => timedOut,
    cleanup: () => {
      clearTimeout(timer);
      if (externalSignal) externalSignal.removeEventListener("abort", onAbort);
    }
  };
}

function isRouteEligible(route, options = {}, verifiedMap = {}) {
  if (!route || !route.host || !route.endpoint) return false;
  if (options.includeDisabled !== true && route.disabled === true) return false;
  if (options.verifiedOnly && !isRouteVerified(options.platform, route, verifiedMap)) return false;
  const requestedType = options.mediaType || "video";
  if (requestedType === "video") {
    if (route.allowAsVideo === false) return false;
    if (route.mediaType && route.mediaType !== "video") return false;
  } else if (route.mediaType && route.mediaType !== requestedType) {
    return false;
  }
  return true;
}

function isFallbackStatus(status) {
  return status === 429 || [401, 402, 403, 404, 408].includes(status) || status >= 500;
}

function mergeHeadersSafe(baseHeaders, extraHeaders) {
  const merged = new Headers(baseHeaders || {});
  if (!extraHeaders) return merged;
  const incoming = new Headers(extraHeaders);
  for (const [k, v] of incoming.entries()) {
    const lower = k.toLowerCase();
    if (
      lower === "content-type" ||
      lower === "authorization" ||
      lower === "x-rapidapi-key" ||
      lower === "x-rapidapi-host"
    ) {
      continue;
    }
    merged.set(k, v);
  }
  return merged;
}

async function performRequest(item, url, options) {
  const proxyUrl = options.proxyEndpoint || PROXY_ENDPOINT;
  if (proxyUrl) {
    const headers = mergeHeadersSafe({ "Content-Type": "application/json" }, options.headers);
    return fetch(proxyUrl, {
      method: "POST",
      signal: options.signal,
      headers,
      body: JSON.stringify({
        platform: item.platform,
        route: item.route.name,
        host: item.route.host,
        method: item.route.method || "GET",
        url,
        keyHint: maskKey(item.apiKey)
      })
    });
  }

  if (!item.apiKey && !options.allowUnkeyed) {
    throw new Error(`Missing API key for direct request on ${item.route.name}`);
  }

  const headers = mergeHeadersSafe(
    {
      "x-rapidapi-host": item.route.host,
      "x-rapidapi-key": item.apiKey
    },
    options.headers
  );

  return fetch(url, {
    method: item.route.method || "GET",
    signal: options.signal,
    headers
  });
}

function markRouteVerified(platform, routeName) {
  const cfg = API_CONFIG[platform];
  if (!cfg || !Array.isArray(cfg.routes)) return;
  const route = cfg.routes.find((r) => r.name === routeName);
  if (route) route.verified = true;
  return saveVerifiedRoute(platform, routeName);
}

async function fetchWithApiFallback(platform, mediaUrl, options = {}) {
  const key = String(platform || "").toLowerCase().trim();
  const cfg = API_CONFIG[key];

  if (!cfg || !Array.isArray(cfg.routes) || cfg.routes.length === 0) {
    throw new Error(`No API configured for: ${platform}`);
  }

  const verifiedMap = loadVerifiedMap();
  const requestedType = options.mediaType || "video";
  const routes = cfg.routes
    .filter((r) =>
      isRouteEligible(
        r,
        {
          platform: key,
          mediaType: requestedType,
          verifiedOnly: options.verifiedOnly,
          includeDisabled: options.includeDisabled
        },
        verifiedMap
      )
    )
    .sort((a, b) => {
      const va = isRouteVerified(key, a, verifiedMap) ? 1 : 0;
      const vb = isRouteVerified(key, b, verifiedMap) ? 1 : 0;
      return vb - va;
    });

  if (routes.length === 0) {
    throw new Error(`No active ${requestedType} route for: ${platform}`);
  }

  const proxyUrl = options.proxyEndpoint || PROXY_ENDPOINT;
  const keys = proxyUrl
    ? [MASTER_KEYS[0] || "proxy"]
    : [
        ...new Set(
          [...(cfg.keys || []), ...MASTER_KEYS]
            .map((k) => String(k || "").trim())
            .filter(Boolean)
        )
      ];

  if (keys.length === 0) {
    throw new Error(`No API key configured for: ${platform}`);
  }

  const attempts = [];
  const skippedCooldown = [];
  const queue = [];

  const initialCooldowns = loadCooldowns();
  const initialNow = Date.now();

  for (const apiKey of keys) {
    for (const route of routes) {
      const id = getCooldownId(key, route.name, apiKey);
      if (isCoolingDown(initialCooldowns, id, initialNow)) {
        skippedCooldown.push({
          route: route.name,
          keyUsed: proxyUrl ? "proxy" : maskKey(apiKey),
          cooldownUntil: initialCooldowns[id]
        });
      } else {
        queue.push({ platform: key, route, apiKey, id });
      }
    }
  }

  if (queue.length === 0) {
    const err = new Error(`All routes/keys for ${platform} are in cooldown.`);
    err.skippedCooldown = skippedCooldown;
    throw err;
  }

  for (const item of queue) {
    const liveCooldowns = loadCooldowns();
    const now = Date.now();
    if (isCoolingDown(liveCooldowns, item.id, now)) {
      skippedCooldown.push({
        route: item.route.name,
        keyUsed: proxyUrl ? "proxy" : maskKey(item.apiKey),
        cooldownUntil: liveCooldowns[item.id]
      });
      continue;
    }

    let url;
    try {
      url = buildApiUrl(item.route, mediaUrl);
    } catch (e) {
      attempts.push({
        route: item.route.name,
        keyUsed: proxyUrl ? "proxy" : maskKey(item.apiKey),
        status: null,
        error: e.message
      });
      continue;
    }

    const t = createTimeoutSignal(options.signal, options.timeoutMs || REQUEST_TIMEOUT_MS);

    try {
      const res = await performRequest(item, url, { ...options, signal: t.signal });
      const { data, rawText } = await parseBody(res);
      const expectedType = item.route.mediaType || "video";
      const mediaUrls = extractMediaUrls(data, expectedType);

      if (res.ok && mediaUrls.length > 0) {
        await markRouteVerified(key, item.route.name);
        await clearCooldown(item.id);
        return {
          ok: true,
          platform: key,
          route: item.route.name,
          mediaType: expectedType,
          keyUsed: proxyUrl ? "proxy" : maskKey(item.apiKey),
          status: res.status,
          verified: true,
          mediaUrls,
          data
        };
      }

      const isAuth = res.status === 401 || res.status === 403;
      const isNotFound = res.status === 404;
      const isQuota =
        res.status === 429 ||
        (!isAuth && /quota|limit exceeded|too many requests|rate limit/i.test(rawText));

      if (!res.ok && isFallbackStatus(res.status)) {
        const cd = isAuth
          ? AUTH_COOLDOWN_MS
          : isQuota
            ? COOLDOWN_MS
            : isNotFound
              ? NOT_FOUND_COOLDOWN_MS
              : 10 * 60 * 1000;
        await setCooldown(item.id, cd);
      } else if (res.ok) {
        await setCooldown(item.id, 5 * 60 * 1000);
      }

      attempts.push({
        route: item.route.name,
        keyUsed: proxyUrl ? "proxy" : maskKey(item.
