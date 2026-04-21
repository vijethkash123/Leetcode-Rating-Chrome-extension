const DATA_URL =
  "https://raw.githubusercontent.com/zerotrac/leetcode_problem_rating/refs/heads/main/data.json";
const STORAGE_KEY = "leetcode_ratings";
const TIMESTAMP_KEY = "leetcode_ratings_ts";
const ONE_DAY_MS = 24 * 60 * 60 * 1000;

function buildRatingsMap(items) {
  const ratingsMap = {};
  for (const item of items) {
    if (!item || !item.ID) continue;
    ratingsMap[item.ID] = {
      rating: Math.round(Number(item.Rating)),
      id: Number(item.ID),
      title: item.Title,
      titleSlug: item.TitleSlug || null,
    };
  }
  return ratingsMap;
}

function parseRatingsFromTsv(text) {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trimEnd())
    .filter(Boolean);

  if (lines.length < 2) {
    throw new Error("ratings.txt has no data rows");
  }

  // Expected header:
  // Rating\tID\tTitle\tTitle ZH\tTitle Slug\tContest Slug\tProblem Index
  const rows = lines.slice(1);
  const items = [];

  for (const row of rows) {
    const parts = row.split("\t");
    if (parts.length < 5) continue;

    const rating = Number(parts[0]);
    const id = Number(parts[1]);
    const title = parts[2];
    const titleSlug = parts[4];

    if (!Number.isFinite(rating) || !Number.isInteger(id) || !title) {
      continue;
    }

    items.push({
      Rating: rating,
      ID: id,
      Title: title,
      TitleSlug: titleSlug || null,
    });
  }

  if (!items.length) {
    throw new Error("Could not parse any ratings rows from TSV");
  }

  return items;
}

function parseRatingsPayload(text) {
  // Backward-compatible fallback in case upstream ever returns JSON again.
  try {
    const parsed = JSON.parse(text);
    if (Array.isArray(parsed)) {
      return parsed;
    }
  } catch {
    // Not JSON, continue with TSV parsing.
  }

  return parseRatingsFromTsv(text);
}

async function fetchAndStoreRatings() {
  try {
    const response = await fetch(DATA_URL);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const text = await response.text();
    const data = parseRatingsPayload(text);
    const ratingsMap = buildRatingsMap(data);

    await chrome.storage.local.set({
      [STORAGE_KEY]: ratingsMap,
      [TIMESTAMP_KEY]: Date.now(),
    });
    console.log(
      `[LeetCode Rating] Stored ratings for ${Object.keys(ratingsMap).length} problems`
    );
  } catch (err) {
    console.error("[LeetCode Rating] Failed to fetch ratings:", err);
  }
}

async function fetchIfStale() {
  const result = await chrome.storage.local.get(TIMESTAMP_KEY);
  const lastFetch = result[TIMESTAMP_KEY] || 0;
  if (Date.now() - lastFetch > ONE_DAY_MS) {
    await fetchAndStoreRatings();
  }
}

// Fetch on extension install / update
chrome.runtime.onInstalled.addListener(() => {
  fetchAndStoreRatings();
  // Set up a daily alarm
  chrome.alarms.create("dailyFetch", { periodInMinutes: 1440 });
});

// Fetch on alarm
chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === "dailyFetch") {
    fetchAndStoreRatings();
  }
});

// Also check staleness when the service worker wakes up
fetchIfStale();

// Listen for messages from popup / content scripts
chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg.type === "GET_RATING") {
    chrome.storage.local.get(STORAGE_KEY).then((result) => {
      const map = result[STORAGE_KEY] || {};
      const info = map[msg.problemId] || null;
      sendResponse(info);
    });
    return true; // keep channel open for async response
  }

  if (msg.type === "FIND_BY_SLUG") {
    chrome.storage.local.get(STORAGE_KEY).then((result) => {
      const map = result[STORAGE_KEY] || {};
      // Search by slug: normalize both sides
      const slug = msg.slug.toLowerCase();
      const match = Object.values(map).find((item) => {
        if (item.titleSlug) return item.titleSlug.toLowerCase() === slug;
        // Fallback: derive slug from title
        const derived = item.title
          .toLowerCase()
          .replace(/[^a-z0-9\s]/g, "")
          .trim()
          .replace(/\s+/g, "-");
        return derived === slug;
      });
      sendResponse(match || null);
    });
    return true;
  }
});
