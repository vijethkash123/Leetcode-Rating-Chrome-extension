// Content script: extracts the problem number from a LeetCode problem page.
// Responds to messages from the popup asking for the problem info.

function getProblemNumber() {
  // Method 1: Look for the problem number in heading elements like "123. Title"
  const selectors = [
    '[data-cy="question-title"]',
    ".mr-2.text-lg.font-medium", // modern LeetCode UI
    "div.text-title-large a",
    "div[class*='title'] a",
  ];

  for (const sel of selectors) {
    const el = document.querySelector(sel);
    if (el) {
      const match = el.textContent.match(/^(\d+)\./);
      if (match) return parseInt(match[1], 10);
    }
  }

  // Method 2: Scan all text nodes for "NUMBER. Title" pattern in the header area
  const allElements = document.querySelectorAll(
    "div[class*='title'], span, a, h1, h2, h3, h4"
  );
  for (const el of allElements) {
    const text = el.textContent.trim();
    const match = text.match(/^(\d+)\.\s+\S/);
    if (match) return parseInt(match[1], 10);
  }

  return null;
}

function getProblemSlug() {
  const match = window.location.pathname.match(/\/problems\/([^/]+)/);
  return match ? match[1] : null;
}

// Respond to popup requests
chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg.type === "GET_PROBLEM_INFO") {
    sendResponse({
      problemNumber: getProblemNumber(),
      slug: getProblemSlug(),
    });
  }
});
