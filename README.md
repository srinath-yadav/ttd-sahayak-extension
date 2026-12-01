# TTD Sahayak

Chrome extension for Tirumala pilgrims: crowd alerts, TTD booking updates, quick form filling.

## Data sources

- Crowd status: TTD News daily bulletin — `news.tirumala.org/wp-json/wp/v2/posts`
- Booking updates: `ttdevasthanams.ap.gov.in/cms/api/universal-latest-updates`

## Run locally

1. `chrome://extensions` → enable Developer mode → **Load unpacked** → pick this folder.
2. Click the toolbar icon → **Test alert** to see a notification.

## Test

`node test/parse.test.mjs && node test/updates.test.mjs`
