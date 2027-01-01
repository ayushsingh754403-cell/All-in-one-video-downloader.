// ==========================================
// Upgraded script.js
// Uses centralized api-config.js + fetchWithApiFallback
// ==========================================

const urlInput = document.getElementById("videoUrl");
const downloadBtn = document.getElementById("downloadBtn");
const statusEl = document.getElementById("status");

function setStatus(message, type = "") {
  if (!statusEl) return;
  statusEl.textContent = message;
  statusEl.className = type; // "", "error", or "success"
}

function isValidUrl(string) {
  try {
    const parsed = new URL(string);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch (_) {
    return false;
  }
}

function detectPlatform(url) {
  const lower = url.toLowerCase();
  if (lower.includes("instagram.com")) return "instagram";
  if (lower.includes("youtube.com") || lower.includes("youtu.be")) return "youtube";
  if (lower.includes("facebook.com") || lower.includes("fb.watch")) return "facebook";
  if (lower.includes("tiktok.com")) return "tiktok";
  if (lower.includes("twitter.com") || lower.includes("x.com")) return "twitter";
  if (lower.includes("pinterest.com") || lower.includes("pin.it")) return "pinterest";
  return "video";
}

function extractYouTubeId(url) {
  const regExp = /(?:youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?|shorts)\/|.*[?&]v=)|youtu\.be\/)([^"&?\/\s]{11})/;
  const match = url.match(regExp);
  return match ? match[1] : null;
}

function extractVideoUrl(data) {
  if (!data) return null;

  if (typeof data === "string" && data.startsWith("http")) {
    return data;
  }

  const directFields = [
    "url",
    "download_url",
    "downloadUrl",
    "video_url",
    "videoUrl",
    "video",
    "media",
    "link",
    "hd",
    "sd"
  ];

  for (const field of directFields) {
    if (typeof data[field] === "string" && data[field].startsWith("http")) {
      return data[field];
    }
  }

  if (Array.isArray(data.original)) {
    for (const item of data.original) {
      if (!item || typeof item !== "object") continue;
      const ext = String(item.extension || item.ext || "").toLowerCase();
      const candidate =
        item.url || item.download_url || item.downloadUrl || item.link || item.video_url || item.videoUrl;
      if (
        typeof candidate === "string" &&
        candidate.startsWith("http") &&
        (ext === "mp4" || item.type === "video" || candidate.includes(".mp4"))
      ) {
        return candidate;
      }
    }
  }

  const mediaArrays = [
    data.medias,
    data.media,
    data.links,
    data.formats,
    data.videos,
    data.items,
    data.result,
    data.data
  ];

  for (const arr of mediaArrays) {
    if (!Array.isArray(arr) || arr.length === 0) continue;
    for (const item of arr) {
      if (!item || typeof item !== "object") continue;
      const candidate =
        item.url || item.download_url || item.downloadUrl || item.link || item.video_url || item.videoUrl;
      if (typeof candidate === "string" && candidate.startsWith("http")) {
        return candidate;
      }
    }
  }

  if (data.data && typeof data.data === "object") {
    return extractVideoUrl(data.data);
  }

  if (data.result && typeof data.result === "object") {
    return extractVideoUrl(data.result);
  }

  return null;
}

async function triggerDirectDownload(fileUrl, platform = "video") {
  const fileName = `${platform}_${Date.now()}.mp4`;

  try {
    const fileRes = await fetch(fileUrl);
    if (!fileRes.ok) throw new Error("Direct blob fetch failed");

    const blob = await fileRes.blob();
    const blobUrl = URL.createObjectURL(blob);

    const a = document.createElement("a");
    a.href = blobUrl;
    a.download = fileName;
    a.style.display = "none";
    document.body.appendChild(a);
    a.click();
    a.remove();

    setTimeout(() => URL.revokeObjectURL(blobUrl), 8000);
    return true;
  } catch (err) {
    const a = document.createElement("a");
    a.href = fileUrl;
    a.download = fileName;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    a.style.display = "none";
    document.body.appendChild(a);
    a.click();
    a.remove();
    return false;
  }
}

function normalizeApiPayload(payload) {
  if (!payload) return null;
  if (typeof payload === "string") {
    try {
      return JSON.parse(payload);
    } catch {
      return payload;
    }
  }
  return payload;
}

async function fetchVideoData(targetUrl, platform) {
  if (typeof window.fetchWithApiFallback !== "function") {
    throw new Error("api-config.js is not loaded before script.js");
  }

  const lookupPlatform = platform === "video" ? "instagram" : platform;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 30000);

  try {
    const queryValue =
      lookupPlatform === "youtube"
        ? extractYouTubeId(targetUrl) || targetUrl
        : targetUrl;

    const result = await window.fetchWithApiFallback(lookupPlatform, queryValue, {
      signal: controller.signal
    });

    return normalizeApiPayload(result.data);
  } finally {
    clearTimeout(timeoutId);
  }
}

async function handleDownload() {
  const targetUrl = urlInput.value.trim();

  if (!targetUrl) {
    setStatus("Please paste a video link first.", "error");
    urlInput.focus();
    return;
  }

  if (!isValidUrl(targetUrl)) {
    setStatus("Please enter a valid URL (http:// or https://).", "error");
    urlInput.focus();
    return;
  }

  downloadBtn.disabled = true;
  const originalBtnText = downloadBtn.textContent;
  downloadBtn.textContent = "Downloading...";
  setStatus("Fetching video link, please wait...");

  try {
    const platform = detectPlatform(targetUrl);
    const data = await fetchVideoData(targetUrl, platform);

    const mediaUrl = extractVideoUrl(data);
    if (!mediaUrl) {
      console.warn("API Response:", data);
      throw new Error("No video found for this link. Try another URL.");
    }

    setStatus("Video found! Starting download...", "success");
    const isBlobSuccess = await triggerDirectDownload(mediaUrl, platform);

    if (isBlobSuccess) {
      setStatus("Download started!", "success");
    } else {
      setStatus("Video opened in a new tab. Save it from there.", "success");
    }
  } catch (err) {
    if (err.name === "AbortError") {
      setStatus("Request timed out. Please try again.", "error");
    } else {
      setStatus("Error: " + err.message, "error");
    }
  } finally {
    downloadBtn.disabled = false;
    downloadBtn.textContent = originalBtnText;
  }
}

if (downloadBtn && urlInput) {
  downloadBtn.addEventListener("click", handleDownload);

  urlInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      handleDownload();
    }
  });

  urlInput.addEventListener("input", () => {
    if (statusEl && statusEl.className === "error") {
      setStatus("");
    }
  });
}
