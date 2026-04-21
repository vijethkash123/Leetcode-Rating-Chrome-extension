# LeetCode Problem Rating Chrome Extension

This Chrome extension shows a contest-based rating for the current LeetCode problem.

It fetches problem rating data from:

- `https://raw.githubusercontent.com/zerotrac/leetcode_problem_rating/refs/heads/main/data.json`

The extension stores that data locally, refreshes it at most once every 24 hours, and displays rating + tier color in the popup.

## What Each File Does

### `manifest.json`
This is the extension configuration file (required by Chrome).

Main things it defines:

- Extension metadata: name, version, description.
- Permissions:
  - `storage`: save ratings locally.
  - `alarms`: schedule daily refresh.
  - `activeTab`: access current tab information from popup.
  - `scripting`: allows script interactions (kept for extension capabilities).
- `host_permissions`:
  - access to `raw.githubusercontent.com` for rating data.
  - access to `leetcode.com` pages.
- `background.service_worker`: points to `background.js`.
- `action.default_popup`: points to `popup.html`.
- `content_scripts`: injects `content.js` on `https://leetcode.com/problems/*`.
- `icons` and `action.default_icon`: icon files used by Chrome.

### `background.js`
This is the background service worker. Think of it as the extension backend.

Responsibilities:

- Downloads the rating dataset from the remote URL.
- Parses payload safely:
  - primarily JSON (`data.json`).
  - fallback TSV parser kept for compatibility if source format changes.
- Converts array data into a fast lookup map by problem ID.
- Rounds rating values with `Math.round(...)` before storing.
- Saves data in `chrome.storage.local`:
  - `leetcode_ratings` (map of problem data)
  - `leetcode_ratings_ts` (last fetch timestamp)
- Ensures refresh is not too frequent:
  - checks staleness with `ONE_DAY_MS = 24 * 60 * 60 * 1000`.
- Schedules automatic daily refresh via `chrome.alarms`.
- Handles popup/content requests via message passing:
  - `GET_RATING` (lookup by numeric ID)
  - `FIND_BY_SLUG` (fallback lookup by problem slug)

### `content.js`
This script runs inside LeetCode problem pages.

Responsibilities:

- Extracts problem number from page title area (for example `3024. Type of Triangle`).
- Extracts problem slug from URL (`/problems/<slug>/`).
- Responds to popup request `GET_PROBLEM_INFO` with:
  - `problemNumber`
  - `slug`

Why this file is needed:

- The popup cannot directly read page DOM from all sites by default.
- Content script acts as bridge between page DOM and extension logic.

### `popup.html`
This is the popup UI structure and styling shown when user clicks extension icon.

Contains:

- Header (`LC Problem Rating`)
- Dynamic content container (`#content`) where JS inserts result cards/messages.
- CSS for:
  - card styling
  - rating dot colors
  - tier badge colors
  - footer text
- Footer credit line:
  - `made with ❤️ + ☕️ by AI and Vijeth Kashyap`

### `popup.js`
This is popup behavior logic.

Responsibilities:

- Determines tier label based on rating:
  - Easy: `< 1400`
  - Medium: `1400 - 1599`
  - Medium-Hard: `1600 - 1899`
  - Hard: `1900 - 2199`
  - Extreme: `2200+`
- Renders the result card in popup with:
  - problem number
  - title
  - rounded rating
  - colored dot + badge
- Validates active tab is a LeetCode problem page.
- Requests problem info from `content.js`.
- Asks `background.js` for rating by ID first.
- If ID lookup fails, does slug-based fallback lookup.
- Shows helpful messages for:
  - non-LeetCode pages
  - data still loading
  - no rating found

### `icon48.png`, `icon128.png`
Extension icons.

- `48x48` is commonly used in extension management surfaces.
- `128x128` is used for larger/high-resolution contexts and Web Store assets.

## Overall Working of the App (End-to-End)

### 1. Extension starts
When Chrome loads/installs the extension:

- `background.js` runs.
- It fetches latest dataset immediately.
- It stores parsed map in local storage.
- It creates a daily alarm for refresh.

### 2. Daily refresh logic
At least once every 24 hours:

- `chrome.alarms` triggers fetch.
- OR when service worker wakes up, it checks if data is stale.
- If stale, fetch happens again.

This keeps data fresh while avoiding too-frequent network requests.

### 3. User opens a LeetCode problem
`content.js` is already injected on matching URL pattern and can read:

- problem number from page title
- slug from URL

### 4. User clicks extension icon
`popup.html` opens and `popup.js` starts:

- gets active tab URL
- validates it is a LeetCode problem page
- requests problem number + slug from `content.js`

### 5. Rating lookup flow
`popup.js` sends a message to `background.js`:

1. Try `GET_RATING` by numeric problem ID.
2. If not found, try `FIND_BY_SLUG` fallback.

`background.js` reads from locally cached map and responds.

### 6. UI display
If match found, popup shows:

- problem number
- problem name
- rounded rating
- tier color dot + tier badge

If no match found, popup shows an explanatory message.

## Data Shape Used Internally

Each stored map entry has this structure:

```json
{
  "rating": 1135,
  "id": 3024,
  "title": "Type of Triangle",
  "titleSlug": "type-of-triangle"
}
```

- `rating` is rounded from source `Rating`.
- key in map is `ID` (numeric problem id).

## Install / Run (Developer Mode)

1. Open Chrome and go to `chrome://extensions/`.
2. Turn on **Developer mode**.
3. Click **Load unpacked**.
4. Select this project folder.
5. Open a LeetCode problem and click extension icon.

## Troubleshooting

### Popup says data still loading
- Wait a few seconds and reopen popup.
- Check extension service worker logs in Chrome extension page.

### No rating found
- Some problems may be too new or not in contest rating dataset yet.
- Slug fallback is already implemented, but dataset coverage still matters.

### Wrong/old rating
- Data refresh happens daily.
- You can reload extension to trigger fresh install/start behavior.

## Tech Summary

- Chrome Extension Manifest V3
- Background Service Worker
- Content Script + Popup Script message passing
- Local storage cache + 24h refresh policy
- External rating source from zerotrac GitHub repo
