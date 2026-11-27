/*
  Qashivo campaign pages · shared behaviour
  - Reads the campaign code (?r=) from the link. The page never looks the code up: it only passes it on.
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
  webinarPath: "/webinar",
  campaign: "oif-2026-12"
}, window.QASHIVO_CAMPAIGN || {});

(function () {
  "use strict";
  var C = window.QASHIVO_CAMPAIGN;
  var params = new URLSearchParams(window.location.search);
  var CODE_RE = /^[A-Za-z0-9_-]{4,40}$/;

  var code = params.get("r");
  if (!code || !CODE_RE.test(code)) code = "";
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

  /* Booking links: add the code and campaign as Cal.com metadata */
  function bookingUrl() {
    var u = new URL(C.calUrl);
    if (code) u.searchParams.set("metadata[r]", code);
    u.searchParams.set("metadata[campaign]", campaign);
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
    var ph = frame.querySelector(".video-placeholder");
    if (ph) ph.remove();
    frame.insertBefore(v, frame.firstChild);
    frame.videoEl = v;
    track(v, name);
  });

  /* Chapters (webinar page) */
  document.querySelectorAll("[data-seek]").forEach(function (b) {
    b.addEventListener("click", function () {
      var frame = document.querySelector("[data-video='walkthrough']");
      var v = frame && frame.videoEl;
      frame && frame.scrollIntoView({ behavior: "smooth", block: "center" });
      if (!v) return;
      v.currentTime = parseFloat(b.getAttribute("data-seek")) || 0;
      v.play().catch(function () {});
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
  send({ type: "event", event: "page_view", r: code, campaign: campaign, page: page, session: session, where: "" });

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

      var go = function () {
        var u = new URL(C.webinarPath, window.location.href);
        u.searchParams.set("r", code);
        if (campaign !== C.campaign) u.searchParams.set("c", campaign);
        window.location.href = u.toString();
      };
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
