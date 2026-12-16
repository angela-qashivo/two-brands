/*
  Qashivo campaign settings · the only file you need to edit.
  After changing it, commit it to the website repo and the site updates.
*/
window.QASHIVO_CAMPAIGN = {
  // 1. Your Google Apps Script web app URL (Deploy > Web app). Starts https://script.google.com/macros/s/
  endpoint: "PASTE_APPS_SCRIPT_WEB_APP_URL_HERE",

  // 2. Booking page.
  calUrl: "https://cal.eu/simon-kramer-5051hr/15min",

  // 3. How Simon's calendar appears on the walkthrough page.
  //    "click" = the calendar loads on the page when the visitor presses "Show available times"
  //              (nothing from Cal.com loads until they ask for it)
  //    "auto"  = the calendar loads on the page as soon as the page opens
  //    "off"   = no calendar on the page; the buttons open the booking page in a new tab
  calInline: "click",

  // 4. Video files (Cloudflare R2 public URLs). Leave "" to show the placeholder.
  //    hook = the two-minute film on hello-c1 to hello-c4, stored with the site's other films in public/qashivo-site-videos/
  videos: {
    hook: "/qashivo-site-videos/qashivo-film-v5.mp4",
    walkthrough: "https://media.qashivo.com/qashivo-walkthrough.mp4" },
captions: { walkthrough: "assets/qashivo-walkthrough.vtt"
  },
  
  // 5. Where the form sends people (no need to change).
  webinarPath: "watch.html",

  // 6. Campaign label shown in the Sheet.
  campaign: "oif-2026-12"
};
