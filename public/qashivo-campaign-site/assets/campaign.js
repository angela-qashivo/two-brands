/*
  Qashivo campaign pages · shared behaviour
  - Reads the contact code (?cid=, or the older ?r=) from the link. The page never looks the code up: it only passes it on.
  - Reads the email angle (?v=promise, cash, forecast or control) and shows the matching headline on the sign-up page.
  - When the link carries a contact code, the form is replaced by a one-click button to the walkthrough.
  - Tracks how much of each video is actually watched and sends it to the Google Sheet (Apps Script).
  - Sends the walkthrough form to the same Sheet, then opens the webinar page.
  - Adds the code to every "Book a call" link so a booking can be matched to the campaign.
  Nothing is stored on the visitor's device: no cookies, no localStorage, no third-party scripts.
*/

// Settings live in assets/config.js. These are fallbacks only.
window.QASHIVO_CAMPAIGN = Object.assign({
  endpoint: "",
  calUrl: "https://cal.eu/simon-kramer-5051hr/15min",
  videos: { hook: "", walkthrough: "" },
  webinarPath: "watch.html",
  calInline: "click",
  campaign: "oif-2026-12"
}, window.QASHIVO_CAMPAIGN || {});

/*
  Hero copy for each email angle. The link from John's reply carries ?v=...
  "promise" is the default and is also written into hello.html, so the page reads correctly with no ?v= at all.
  Each headline is two sentences: the second is shown in teal.
*/
window.QASHIVO_ANGLES = {
  promise: {
    headline: ["They said Friday.", "Charlie checks they paid."],
    subhead: "Charlie, the credit control assistant inside Qashivo, records every payment promise, checks it against what lands in your accounting software, and follows up the moment one slips. You approve what goes out."
  },
  cash: {
    headline: ["Same invoices.", "Collected sooner."],
    subhead: "Charlie plans each day's follow-ups from what customers have promised and how they've paid before, so nothing waits for someone to find the time. You approve what goes out."
  },
  forecast: {
    headline: ["See the gap", "before payroll does."],
    subhead: "Charlie tracks what every customer promised and what they actually paid, and turns it into a 13-week view of the cash coming in, invoice by invoice."
  },
  control: {
    headline: ["Chasing that sounds like you.", "On your rules."],
    subhead: "Polite to start, firmer as invoices age, never rude. Put any customer on hold, approve every message while you're getting started, and hardship always comes to a person."
  }
};

(function () {
  "use strict";
  var C = window.QASHIVO_CAMPAIGN;
  var params = new URLSearchParams(window.location.search);
  var CODE_RE = /^[A-Za-z0-9_-]{4,40}$/;

  // Contact code: ?cid= from John's reply link. ?r= is the older name and still works.
  var cid = params.get("cid");
  var hasCid = !!cid && CODE_RE.test(cid);
  var code = hasCid ? cid : params.get("r");
  if (!code || !CODE_RE.test(code)) code = "";

  // Email angle
  var ANGLES = window.QASHIVO_ANGLES || {};
  // Each sign-up page (hello-c1 to hello-c4) names its own angle on the body tag; ?v= is the fallback.
  var angle = document.body.getAttribute("data-angle") || params.get("v");
  if (!angle || !Object.prototype.hasOwnProperty.call(ANGLES, angle)) angle = "promise";
  var campaign = params.get("c") && CODE_RE.test(params.get("c")) ? params.get("c") : C.campaign;
  var page = document.body.getAttribute("data-page") || "unknown";
  var session = Math.random().toString(36).slice(2, 10);
  var endpointReady = /^https:\/\/script\.google\.com\//.test(C.endpoint);

  function newCode() {
    var chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
    var out = "w";
    var buf = new Uint32Array(9);
    (window.crypto || window.msCrypto).getRandomValues(buf);
    for (var i = 0; i < buf.length; i++) out += chars[buf[i] % chars.length];
    return out;
  }

  function send(payload, useBeacon) {
    payload.angle = angle;
    if (!endpointReady) { if (window.console) console.info("[campaign] not sent (no endpoint yet)", payload); return Promise.resolve(); }
    var body = JSON.stringify(payload);
    if (useBeacon && navigator.sendBeacon) {
      navigator.sendBeacon(C.endpoint, new Blob([body], { type: "text/plain;charset=utf-8" }));
      return Promise.resolve();
    }
    return fetch(C.endpoint, {
      method: "POST", mode: "no-cors", keepalive: true,
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: body
    }).catch(function () {});
  }

  /* Hero: headline and subhead follow the email angle */
  var hEl = document.querySelector("[data-angle-headline]");
  var sEl = document.querySelector("[data-angle-subhead]");
  if (hEl && sEl && ANGLES[angle]) {
    hEl.textContent = ANGLES[angle].headline[0] + " ";
    var hl = document.createElement("span");
    hl.className = "hl";
    hl.textContent = ANGLES[angle].headline[1];
    hEl.appendChild(hl);
    sEl.textContent = ANGLES[angle].subhead;
    document.title = ANGLES[angle].headline.join(" ") + " | Qashivo";
  }

  /* Address of the walkthrough page, carrying the code and angle forward */
  function walkthroughUrl() {
    var u = new URL(C.webinarPath, window.location.href);
    if (code) u.searchParams.set(hasCid ? "cid" : "r", code);
    if (angle !== "promise") u.searchParams.set("v", angle);
    if (campaign !== C.campaign) u.searchParams.set("c", campaign);
    return u.toString();
  }

  /* Someone who replied to John (link carries ?cid=): no form, one button.
     PLACEHOLDER: the brief asks for "Welcome, {first_name}." The page does not know the name,
     because it never looks the code up. Showing it needs either the name in the link or a lookup
     against John's list: decide with John, then set the text of [data-welcome-line] here. */
  var welcomeLink = document.querySelector("[data-walkthrough-link]");
  if (hasCid && welcomeLink) {
    document.documentElement.classList.add("has-cid");
    welcomeLink.setAttribute("href", walkthroughUrl());
    welcomeLink.addEventListener("click", function () {
      send({ type: "event", event: "walkthrough_click", r: code, campaign: campaign, page: page, where: "welcome", session: session }, true);
    });
  }

  /* Booking links: add the code and campaign as Cal.com metadata */
  function bookingUrl() {
    var u = new URL(C.calUrl);
    if (code) u.searchParams.set("metadata[r]", code);
    u.searchParams.set("metadata[campaign]", campaign);
    u.searchParams.set("metadata[angle]", angle);
    u.searchParams.set("metadata[page]", page);
    return u.toString();
  }
  document.querySelectorAll("[data-book]").forEach(function (a) {
    a.setAttribute("href", bookingUrl());
    a.setAttribute("target", "_blank");
    a.setAttribute("rel", "noopener");
    a.addEventListener("click", function () {
      send({ type: "event", event: "book_click", r: code, campaign: campaign, page: page, where: a.getAttribute("data-book") || "", session: session }, true);
    });
  });

  /* Video: build the player or leave the placeholder, then track real viewing */
  var MILESTONES = [10, 25, 50, 75, 90, 100];

  function watchedSeconds(v) {
    var total = 0;
    for (var i = 0; i < v.played.length; i++) total += v.played.end(i) - v.played.start(i);
    return total;
  }

  function track(v, name) {
    var sent = {};
    var furthest = 0;
    var started = false;

    function snapshot(event) {
      var d = isFinite(v.duration) ? v.duration : 0;
      var w = watchedSeconds(v);
      return {
        type: "progress", event: event, video: name, r: code, campaign: campaign, page: page, session: session,
        watched: Math.round(w), duration: Math.round(d), percent: d ? Math.min(100, Math.round((w / d) * 100)) : 0,
        furthest: Math.round(furthest)
      };
    }

    v.addEventListener("play", function () {
      if (!started) { started = true; send(snapshot("start")); }
      // Playing again from anywhere (play button, a chapter, "Watch again") clears the end panel
      var overlay = v.parentNode.querySelector(".end-overlay");
      if (overlay) overlay.classList.remove("show");
    });
    v.addEventListener("timeupdate", function () {
      if (v.currentTime > furthest) furthest = v.currentTime;
      var s = snapshot("milestone");
      MILESTONES.forEach(function (m) {
        if (s.percent >= m && !sent[m]) { sent[m] = true; s.event = "milestone_" + m; send(s); }
      });
    });
    v.addEventListener("ended", function () {
      send(snapshot("ended"));
      var overlay = v.parentNode.querySelector(".end-overlay");
      if (overlay) overlay.classList.add("show");
    });
    function leave() { if (started) send(snapshot("leave"), true); }
    window.addEventListener("pagehide", leave);
    document.addEventListener("visibilitychange", function () { if (document.visibilityState === "hidden") leave(); });
  }

  document.querySelectorAll("[data-video]").forEach(function (frame) {
    var name = frame.getAttribute("data-video");
    var src = C.videos[name];
    if (!src) return; // keep the placeholder
    var v = document.createElement("video");
    v.setAttribute("controls", "");
    v.setAttribute("playsinline", "");
    v.setAttribute("preload", "metadata");
    var poster = frame.getAttribute("data-poster");
    if (poster) v.setAttribute("poster", poster);
    v.src = src;
    // Captions: a .vtt file on this site, set in config.js as captions: { walkthrough: "assets/..." }
    var cap = C.captions && C.captions[name];
    if (cap) {
      var tr = document.createElement("track");
      tr.kind = "captions"; tr.srclang = "en"; tr.label = "English"; tr.src = cap; tr.default = true;
      v.appendChild(tr);
    }
    var ph = frame.querySelector(".video-placeholder");
    if (ph) ph.remove();
    frame.insertBefore(v, frame.firstChild);
    frame.videoEl = v;
    track(v, name);
  });

  /* Chapters (walkthrough page): click to play from that point */
  var chapterButtons = Array.prototype.slice.call(document.querySelectorAll("[data-seek]"));
  function seekTo(seconds, where) {
    var frame = document.querySelector("[data-video='walkthrough']");
    var v = frame && frame.videoEl;
    frame && frame.scrollIntoView({ behavior: "smooth", block: "center" });
    send({ type: "event", event: "chapter_click", r: code, campaign: campaign, page: page, where: where + ":" + seconds, session: session });
    if (!v) return;
    var endPanel = frame.querySelector(".end-overlay");
    if (endPanel) endPanel.classList.remove("show");
    var go = function () { v.currentTime = seconds; v.play().catch(function () {}); };
    if (v.readyState >= 1) go(); else v.addEventListener("loadedmetadata", go, { once: true });
  }
  chapterButtons.forEach(function (b) {
    b.addEventListener("click", function () { seekTo(parseFloat(b.getAttribute("data-seek")) || 0, "chapter"); });
  });
  // Highlight the chapter being played
  (function () {
    var frame = document.querySelector("[data-video='walkthrough']");
    var v = frame && frame.videoEl;
    if (!v || !chapterButtons.length) return;
    v.addEventListener("timeupdate", function () {
      var current = null;
      chapterButtons.forEach(function (b) { if (v.currentTime >= (parseFloat(b.getAttribute("data-seek")) || 0)) current = b; });
      chapterButtons.forEach(function (b) { b.classList.toggle("is-current", b === current); });
    });
  })();
  // A link can open at a chapter: watch.html?t=156 starts at 02:36 (chapter 3, What Charlie prepares overnight)
  (function () {
    var t = parseFloat(params.get("t"));
    var frame = document.querySelector("[data-video='walkthrough']");
    var v = frame && frame.videoEl;
    if (!v || !isFinite(t) || t <= 0) return;
    var set = function () { v.currentTime = t; };
    if (v.readyState >= 1) set(); else v.addEventListener("loadedmetadata", set, { once: true });
  })();

  /* Calendar on the page (walkthrough page) */
  var calBox = document.getElementById("cal-embed");
  function loadCal() {
    if (!calBox || calBox.classList.contains("loaded")) return;
    var u = new URL(bookingUrl());
    u.searchParams.set("embed", "true");
    u.searchParams.set("layout", "month_view");
    var f = document.createElement("iframe");
    f.setAttribute("title", "Book a call with the Qashivo team");
    f.setAttribute("loading", "lazy");
    f.src = u.toString();
    calBox.textContent = "";
    calBox.appendChild(f);
    calBox.classList.add("loaded");
    send({ type: "event", event: "calendar_shown", r: code, campaign: campaign, page: page, where: "times", session: session });
  }
  if (calBox) {
    if (C.calInline === "auto") loadCal();
    var loadBtn = calBox.querySelector("[data-load-cal]");
    if (loadBtn) loadBtn.addEventListener("click", function () {
      if (C.calInline === "off") { window.open(bookingUrl(), "_blank", "noopener"); return; }
      loadCal();
    });
  }
  document.querySelectorAll("[data-show-times]").forEach(function (a) {
    a.addEventListener("click", function (e) {
      send({ type: "event", event: "book_click", r: code, campaign: campaign, page: page, where: "show-times", session: session });
      if (C.calInline === "off") { e.preventDefault(); window.open(bookingUrl(), "_blank", "noopener"); return; }
      loadCal();
    });
  });
  document.querySelectorAll("[data-replay]").forEach(function (b) {
    b.addEventListener("click", function () {
      var frame = b.closest("[data-video]");
      var v = frame && frame.videoEl;
      if (!v) return;
      frame.querySelector(".end-overlay").classList.remove("show");
      v.currentTime = 0; v.play().catch(function () {});
    });
  });

  /* Page view */
  send({ type: "event", event: "page_view", r: code, campaign: campaign, page: page, session: session, where: "v=" + angle });

  /* Walkthrough form */
  var form = document.getElementById("walkthrough-form");
  if (form) {
    var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
    function setInvalid(input, bad) { input.setAttribute("aria-invalid", bad ? "true" : "false"); }

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var name = form.elements["name"];
      var email = form.elements["email"];
      var company = form.elements["company"];
      var ok = true;
      setInvalid(name, !name.value.trim()); ok = ok && !!name.value.trim();
      var emailOk = EMAIL_RE.test(email.value.trim());
      setInvalid(email, !emailOk); ok = ok && emailOk;
      setInvalid(company, !company.value.trim()); ok = ok && !!company.value.trim();
      if (!ok) { form.querySelector("[aria-invalid='true']").focus(); return; }

      if (!code) code = newCode();
      var button = form.querySelector("button[type='submit']");
      button.setAttribute("aria-disabled", "true");
      button.textContent = "Opening the walkthrough";

      var payload = {
        type: "lead", r: code, campaign: campaign, page: page, session: session,
        name: name.value.trim().slice(0, 120),
        email: email.value.trim().slice(0, 200),
        company: company.value.trim().slice(0, 160),
        marketing: form.elements["marketing"].checked ? "Yes" : "No",
        website: form.elements["website"].value // honeypot, should be empty
      };

      var go = function () { window.location.href = walkthroughUrl(); };
      var timer = setTimeout(go, 2500);
      send(payload).then(function () { clearTimeout(timer); go(); });
    });

    ["name", "email", "company"].forEach(function (f) {
      form.elements[f].addEventListener("input", function () {
        if (this.getAttribute("aria-invalid") === "true") this.setAttribute("aria-invalid", "false");
      });
    });
  }
})();
