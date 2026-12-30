// ==========================================
// RapidAPI Configuration
// (Rotate the key in RapidAPI dashboard before publishing publicly)
// ==========================================
const RAPIDAPI_HOST = "instagram-downloader-download-instagram-videos-stories1.p.rapidapi.com";
const RAPIDAPI_KEY = "c254b0f515mshf55c530c4f26d36p12d429jsnaada8b160b33";
const YOUTUBE_API_HOST = "youtube-video-fast-downloader-24-7.p.rapidapi.com";
const YOUTUBE_API_KEY = "c254b0f515mshf55c530c4f26d36p12d429jsnaada8b160b33";

// DOM Elements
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
  if (lower.includes("twitter.com") || lower.includes("x.com")) return "x";
  if (lower.includes("pinterest.com") || lower.includes("pin.it")) return "pinterest";
  return "video";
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
    if (Array.isArray(arr) && arr.length > 0) {
      const mp4Items = arr.filter((item) => {
        if (!item || typeof item !== "object") return false;
        const ext = (item.extension || item.ext || item.type || item.mimeType || "").toLowerCase();
        return ext.includes("mp4") || ext.includes("video");
      });

      const candidates = mp4Items.length > 0 ? mp4Items : arr;
      for (const item of candidates) {
        if (typeof item === "string" && item.startsWith("http")) return item;
        if (item && typeof item === "object") {
          const itemUrl =
            item.url ||
            item.download_url ||
            item.downloadUrl ||
            item.link ||
            item.video_url ||
            item.videoUrl;
          if (typeof itemUrl === "string" && itemUrl.startsWith("http")) {
            return itemUrl;
          }
        }
      }
    }
  }

  if (data.data && typeof data.data === "object" && !Array.isArray(data.data)) {
    return extractVideoUrl(data.data);
  }
  if (data.result && typeof data.result === "object" && !Array.isArray(data.result)) {
    return extractVideoUrl(data.result);
  }

  return null;
}

function extractYouTubeId(url) {
  try {
    const u = new URL(url);
    let candidate = null;

    if (u.hostname.includes("youtu.be")) {
      candidate = u.pathname.replace(/^\/+/, "").split("/")[0];
    } else if (u.searchParams.get("v")) {
      candidate = u.searchParams.get("v");
    } else {
      const parts = u.pathname.split("/").filter(Boolean);
      const idx = parts.findIndex((p) => p === "shorts" || p === "embed" || p === "v" || p === "live");
      if (idx !== -1 && parts[idx + 1]) {
        candidate = parts[idx + 1];
      }
    }

    if (!candidate) return null;
    const cleanId = candidate.trim().split(/[?&/#]/)[0];
    return /^[a-zA-Z0-9_-]{11}$/.test(cleanId) ? cleanId : null;
  } catch {
    return null;
  }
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

async function fetchVideoData(targetUrl) {
  const isYouTube = targetUrl.includes("youtube.com") || targetUrl.includes("youtu.be");
  let host = RAPIDAPI_HOST;
  let key = RAPIDAPI_KEY;
  let endpoint = `https://${host}/fetch?url=${encodeURIComponent(targetUrl)}`;

  if (isYouTube) {
    const videoId = extractYouTubeId(targetUrl);
    if (!videoId) throw new Error("Could not extract a valid 11-character YouTube ID.");
    host = YOUTUBE_API_HOST;
    key = YOUTUBE_API_KEY;
    endpoint = `https://${host}/get-video-info/${encodeURIComponent(videoId)}?return_available_quality=false&response_mode=default`;
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 30000);

  try {
    const response = await fetch(endpoint, {
      method: "GET",
      headers: {
        "x-rapidapi-host": host,
        "x-rapidapi-key": key,
      },
      signal: controller.signal,
    });

    const text = await response.text();
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      throw new Error("Invalid JSON response from API.");
    }

    if (!response.ok) {
      throw new Error(data.message || data.error || `API Error (${response.status})`);
    }

    return data;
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
    const data = await fetchVideoData(targetUrl);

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
