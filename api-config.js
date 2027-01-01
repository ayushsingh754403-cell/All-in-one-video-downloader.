// ==========================================
// api-config.js
// 6 Platforms + Key Pool + 429/Quota Cooldown + Route Fallback
// ==========================================

const MASTER_KEYS = [
  "c254b0f515mshf55c530c4f26d36p12d429jsnaada8b160b33"
  // दूसरी/तीसरी RapidAPI Key हो तो यहाँ जोड़ें:
  // "SECOND_RAPIDAPI_KEY",
  // "THIRD_RAPIDAPI_KEY"
];

const COOLDOWN_MS = 60 * 60 * 1000; // 1 घंटा
const STORAGE_KEY = "aio_downloader_cooldowns_v1";

const API_CONFIG = {
  instagram: {
    keys: [...MASTER_KEYS],
    routes: [
      {
        name: "instagram-primary",
        host: "instagram-downloader-download-instagram-stories-videos4.p.rapidapi.com",
        endpoint: "/convert",
        param: "url",
        method: "GET"
      },
      {
        name: "instagram-backup",
        host: "instagram-downloader-download-instagram-videos-stories1.p.rapidapi.com",
        endpoint: "/fetch",
        param: "url",
        method: "GET"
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
        method: "GET"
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
        method: "GET"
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
        method: "GET"
      }
    ]
  },
  youtube: {
    keys: [...MASTER_KEYS],
    routes: [
      {
        name: "youtube-primary",
        host: "youtube-video-fast-downloader-24-7.p.rapidapi.com",
        endpoint: "/get-video-info",
        param: "url",
        method: "GET"
      },
      {
        name: "youtube-backup-subtitles",
        host: "youtube-mp4-mp3-downloader.p.rapidapi.com",
        endpoint: "/api/v2/subtitles/download",
        param: "url",
        extraParams: {
          source: "manual",
          format: "vtt",
          start: "0"
        },
        method: "GET"
      }
    ]
  },
  tiktok: {
    keys: [...MASTER_KEYS],
    routes: [
      {
        name: "tiktok-primary",
        host: "tiktok-video-downloader-api.p.rapidapi.com",
        endpoint: "/user/khaby.lame",
        param: "url",
        method: "GET"
      }
    ]
  }
};

function loadCooldowns() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
    return raw && typeof raw === "object" ? raw : {};
  } catch {
    return {};
  }
}

function saveCooldowns(map) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore storage quota errors
  }
}

function getCooldownId(platform, routeName, apiKey) {
  return `${platform}::${routeName}::${apiKey}`;
}

function isCoolingDown(cooldowns, id, now) {
  const until = cooldowns[id];
  return typeof until === "number" && until > now;
}

function setCooldown(id, durationMs = COOLDOWN_MS) {
  const cooldowns = loadCooldowns();
  cooldowns[id] = Date.now() + durationMs;
  saveCooldowns(cooldowns);
}

function clearCooldown(id) {
  const cooldowns = loadCooldowns();
  if (cooldowns[id]) {
    delete cooldowns[id];
    saveCooldowns(cooldowns);
  }
}

function buildApiUrl(route, mediaUrl) {
  const url = new URL(`https://${route.host}${route.endpoint}`);
  if (route.extraParams && typeof route.extraParams === "object") {
    Object.entries(route.extraParams).forEach(([k, v]) => {
      url.searchParams.set(k, v);
    });
  }
  if (route.param && mediaUrl) {
    url.searchParams.set(route.param, mediaUrl);
  }
  return url.toString();
}

function isFallbackStatus(status) {
  return status === 429 || [401, 402, 403, 408].includes(status) || status >= 500;
}

function maskKey(key) {
  if (!key || key.length < 8) return "***";
  return `${key.slice(0, 4)}...${key.slice(-4)}`;
}

async function parseResponseBody(response) {
  const text = await response.text().catch(() => "");
  if (!text) return { data: null, rawText: "" };
  try {
    return { data: JSON.parse(text), rawText: text };
  } catch {
    return { data: text, rawText: text };
  }
}

async function fetchWithApiFallback(platform, mediaUrl, options = {}) {
  const key = String(platform || "").toLowerCase().trim();
  const config = API_CONFIG[key];

  if (!config || !Array.isArray(config.routes) || config.routes.length === 0) {
    throw new Error(`No API configured for: ${platform}`);
  }

  const keys = [
    ...new Set(
      [...(config.keys || []), ...MASTER_KEYS]
        .map((k) => String(k || "").trim())
        .filter(Boolean)
    )
  ];

  if (keys.length === 0) {
    throw new Error(`No API keys configured for: ${platform}`);
  }

  const cooldowns = loadCooldowns();
  const now = Date.now();
  const attempts = [];

  // Key-first rotation: पहले हर route की active keys ट्राई करो, फिर cooldown वाली keys
  const activePairs = [];
  const cooledPairs = [];

  for (const route of config.routes) {
    for (const apiKey of keys) {
      const id = getCooldownId(key, route.name, apiKey);
      const pair = { route, apiKey, id };
      if (isCoolingDown(cooldowns, id, now)) {
        cooledPairs.push(pair);
      } else {
        activePairs.push(pair);
      }
    }
  }

  const orderedPairs = [...activePairs, ...cooledPairs];

  for (const item of orderedPairs) {
    const requestUrl = buildApiUrl(item.route, mediaUrl);

    try {
      const response = await fetch(requestUrl, {
        method: item.route.method || "GET",
        signal: options.signal,
        headers: {
          "x-rapidapi-host": item.route.host,
          "x-rapidapi-key": item.apiKey,
          ...(options.headers || {})
        }
      });

      const { data, rawText } = await parseResponseBody(response);

      if (response.ok) {
        clearCooldown(item.id);
        return {
          ok: true,
          platform: key,
          route: item.route.name,
          keyUsed: maskKey(item.apiKey),
          status: response.status,
          data
        };
      }

      const quotaHit =
        response.status === 429 ||
        /quota|limit|exceeded|too many requests|rate limit|subscribe/i.test(rawText);

      if (isFallbackStatus(response.status)) {
        setCooldown(item.id, quotaHit ? COOLDOWN_MS : 10 * 60 * 1000);
      }

      attempts.push({
        route: item.route.name,
        keyUsed: maskKey(item.apiKey),
        status: response.status,
        quotaHit,
        error: rawText.slice(0, 200)
      });
    } catch (err) {
      if (err && err.name === "AbortError") {
        throw err;
      }

      setCooldown(item.id, 5 * 60 * 1000);
      attempts.push({
        route: item.route.name,
        keyUsed: maskKey(item.apiKey),
        status: null,
        error: (err && err.message) || "Network error"
      });
    }
  }

  const lastAttempt = attempts[attempts.length - 1];
  const detail = lastAttempt
    ? ` (${lastAttempt.route}, status: ${lastAttempt.status ?? "network"})`
    : "";
  const err = new Error(`All APIs/keys failed for ${platform}${detail}`);
  err.attempts = attempts;
  throw err;
}

window.API_CONFIG = API_CONFIG;
window.fetchWithApiFallback = fetchWithApiFallback;

