/*
  Qashivo campaign settings · the only file you need to edit.
  After changing it, upload the site folder again (or just this file).
*/
window.QASHIVO_CAMPAIGN = {
  // 1. Your Google Apps Script web app URL (Deploy > Web app). Starts https://script.google.com/macros/s/
  endpoint: "PASTE_APPS_SCRIPT_WEB_APP_URL_HERE",

  // 2. Booking page.
  calUrl: "https://cal.eu/simon-kramer-5051hr/15min",

  // 3. Video files (Cloudflare R2 public URLs). Leave "" to show the placeholder.
  videos: {
    hook: "",
    walkthrough: ""
  },

  // 4. Where the form sends people (no need to change).
  webinarPath: "/webinar",

  // 5. Campaign label shown in the Sheet.
  campaign: "oif-2026-12"
};
