const contentEl = document.getElementById("content");

function getDifficultyInfo(rating) {
  if (rating < 1400) return { label: "Easy",        cls: "easy" };
  if (rating < 1600) return { label: "Medium",      cls: "medium" };
  if (rating < 1900) return { label: "Medium-Hard", cls: "medium-hard" };
  if (rating < 2200) return { label: "Hard",        cls: "hard" };
  return               { label: "Extreme",    cls: "extreme" };
}

function showRating(info) {
  const diff = getDifficultyInfo(info.rating);
  contentEl.innerHTML = `
    <div class="card">
      <div class="problem-number">#${info.id}</div>
      <div class="problem-title">${escapeHtml(info.title)}</div>
      <div class="rating-label">Contest Rating</div>
      <div class="rating-row">
        <span class="tier-dot dot-${diff.cls}"></span>
        <span class="rating-value color-${diff.cls}">${info.rating}</span>
      </div>
      <span class="difficulty-badge badge-${diff.cls}">${diff.label}</span>
    </div>
  `;
}

function showMessage(msg) {
  contentEl.innerHTML = `<div class="status">${msg}</div>`;
}

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}

async function init() {
  // 1. Get the active tab
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab) {
    showMessage("No active tab found.");
    return;
  }

  // Check if we're on a LeetCode problem page
  const urlMatch = tab.url && tab.url.match(/leetcode\.com\/problems\/([^/]+)/);
  if (!urlMatch) {
    showMessage(
      'Navigate to a <a href="https://leetcode.com/problemset/" target="_blank">LeetCode problem</a> to see its rating.'
    );
    return;
  }

  const slug = urlMatch[1];

  // 2. Try to get problem number from the content script
  let problemNumber = null;
  try {
    const response = await chrome.tabs.sendMessage(tab.id, {
      type: "GET_PROBLEM_INFO",
    });
    if (response && response.problemNumber) {
      problemNumber = response.problemNumber;
    }
  } catch {
    // Content script may not be injected yet — that's okay
  }

  // 3. Look up rating by problem ID first, then by slug
  if (problemNumber) {
    const info = await chrome.runtime.sendMessage({
      type: "GET_RATING",
      problemId: problemNumber,
    });
    if (info) {
      showRating(info);
      return;
    }
  }

  // Fallback: search by slug
  const info = await chrome.runtime.sendMessage({
    type: "FIND_BY_SLUG",
    slug: slug,
  });
  if (info) {
    showRating(info);
    return;
  }

  // Check if data is loaded at all
  const result = await chrome.storage.local.get("leetcode_ratings");
  if (!result.leetcode_ratings || Object.keys(result.leetcode_ratings).length === 0) {
    showMessage("Rating data is still loading.<br>Please try again in a few seconds.");
  } else {
    showMessage("No rating found for this problem.<br>It may be too new for contest ratings.");
  }
}

init();
