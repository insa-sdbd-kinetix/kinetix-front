/* ==========================================================================
   Tracéo - JS partagé (script classique, compatible file://)
   Expose window.App : utilitaires timecode, terrains SVG, side panel mobile.
   ========================================================================== */
(function () {
  "use strict";

  var SVG_NS = "http://www.w3.org/2000/svg";

  var SPORTS = {
    basket: "Basket",
    foot: "Football",
    tennis: "Tennis",
    volley: "Volley"
  };

  /* ---- Timecodes -------------------------------------------------------- */
  function pad(n) {
    return (n < 10 ? "0" : "") + n;
  }

  function formatTimecode(seconds) {
    var s = Math.max(0, Math.floor(seconds || 0));
    var h = Math.floor(s / 3600);
    var m = Math.floor((s % 3600) / 60);
    return pad(h) + ":" + pad(m) + ":" + pad(s % 60);
  }

  /* Renvoie un nombre de secondes, ou null si le format HH:MM:SS est invalide. */
  function parseTimecode(value) {
    var match = /^(\d{2,}):([0-5]\d):([0-5]\d)$/.exec(String(value).trim());
    if (!match) return null;
    return Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3]);
  }

  /* ---- Lecture des tokens CSS ------------------------------------------ */
  function cssDurationMs(name, fallback) {
    var raw = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    if (!raw) return fallback;
    var n = parseFloat(raw);
    if (isNaN(n)) return fallback;
    return /ms$/.test(raw) ? n : n * 1000;
  }

  function prefersReducedMotion() {
    return window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  /* ---- Terrains SVG (vue de dessus, viewBox 160 x 90) ------------------ */
  var COURTS = {
    basket:
      '<rect class="court-line" x="8" y="6" width="144" height="78"/>' +
      '<line class="court-line" x1="80" y1="6" x2="80" y2="84"/>' +
      '<circle class="court-line" cx="80" cy="45" r="10"/>' +
      '<rect class="court-line" x="8" y="33" width="28" height="24"/>' +
      '<circle class="court-line" cx="36" cy="45" r="8"/>' +
      '<path class="court-line" d="M8 12 H18 A33 33 0 0 1 18 78 H8"/>' +
      '<circle class="court-hoop" cx="13" cy="45" r="2"/>' +
      '<rect class="court-line" x="124" y="33" width="28" height="24"/>' +
      '<circle class="court-line" cx="124" cy="45" r="8"/>' +
      '<path class="court-line" d="M152 12 H142 A33 33 0 0 0 142 78 H152"/>' +
      '<circle class="court-hoop" cx="147" cy="45" r="2"/>',
    foot:
      '<rect class="court-line" x="8" y="6" width="144" height="78"/>' +
      '<line class="court-line" x1="80" y1="6" x2="80" y2="84"/>' +
      '<circle class="court-line" cx="80" cy="45" r="11"/>' +
      '<rect class="court-line" x="8" y="24" width="22" height="42"/>' +
      '<rect class="court-line" x="8" y="36" width="8" height="18"/>' +
      '<path class="court-line" d="M30 39 A10 10 0 0 1 30 51"/>' +
      '<rect class="court-line" x="4" y="40" width="4" height="10"/>' +
      '<rect class="court-line" x="130" y="24" width="22" height="42"/>' +
      '<rect class="court-line" x="144" y="36" width="8" height="18"/>' +
      '<path class="court-line" d="M130 39 A10 10 0 0 0 130 51"/>' +
      '<rect class="court-line" x="152" y="40" width="4" height="10"/>',
    tennis:
      '<rect class="court-line" x="18" y="12" width="124" height="66"/>' +
      '<line class="court-line" x1="18" y1="20" x2="142" y2="20"/>' +
      '<line class="court-line" x1="18" y1="70" x2="142" y2="70"/>' +
      '<line class="court-line" x1="47" y1="20" x2="47" y2="70"/>' +
      '<line class="court-line" x1="113" y1="20" x2="113" y2="70"/>' +
      '<line class="court-line" x1="47" y1="45" x2="113" y2="45"/>' +
      '<line class="court-net" x1="80" y1="8" x2="80" y2="82"/>',
    volley:
      '<rect class="court-line" x="32" y="18" width="96" height="54"/>' +
      '<line class="court-line" x1="64" y1="18" x2="64" y2="72"/>' +
      '<line class="court-line" x1="96" y1="18" x2="96" y2="72"/>' +
      '<line class="court-net" x1="80" y1="12" x2="80" y2="78"/>'
  };

  /* Positions de joueurs fictives pour donner vie aux miniatures */
  var PLAYERS = {
    basket: { a: [[40, 30], [52, 50], [62, 68], [30, 60], [70, 40]], b: [[46, 36], [58, 56], [66, 62], [36, 52], [24, 44]], ball: [52, 46] },
    foot:   { a: [[22, 45], [44, 28], [48, 60], [70, 42], [92, 30], [96, 62]], b: [[138, 45], [112, 34], [108, 58], [84, 50], [64, 24], [60, 66]], ball: [74, 44] },
    tennis: { a: [[30, 56]], b: [[132, 32]], ball: [96, 40] },
    volley: { a: [[44, 30], [44, 60], [60, 26], [60, 45], [60, 64], [52, 45]], b: [[116, 30], [116, 60], [100, 26], [100, 45], [100, 64], [108, 45]], ball: [86, 22] }
  };

  /* Petit décalage déterministe pour que deux miniatures du même sport diffèrent */
  function jitter(seed, i, axis) {
    var v = Math.sin(seed * 12.9898 + i * 78.233 + axis * 37.719) * 43758.5453;
    return (v - Math.floor(v) - 0.5) * 14;
  }

  function courtSVG(sport, options) {
    var opts = options || {};
    var key = COURTS[sport] ? sport : "basket";
    var seed = Number(opts.seed) || 0;
    var html = '<svg viewBox="0 0 160 90" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">' +
      '<rect class="court-bg" x="0" y="0" width="160" height="90"/>' + COURTS[key];
    if (opts.players !== false) {
      var p = PLAYERS[key];
      ["a", "b"].forEach(function (team) {
        p[team].forEach(function (pos, i) {
          var x = pos[0] + (seed ? jitter(seed, i, team === "a" ? 1 : 2) : 0);
          var y = pos[1] + (seed ? jitter(seed, i, team === "a" ? 3 : 4) * 0.6 : 0);
          html += '<circle class="dot-' + team + '" cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="2.6"/>';
        });
      });
      html += '<circle class="dot-ball" cx="' + (p.ball[0] + (seed ? jitter(seed, 9, 5) : 0)).toFixed(1) +
        '" cy="' + p.ball[1] + '" r="1.6"/>';
    }
    return html + "</svg>";
  }

  /* Remplit tous les éléments [data-court] (miniatures placeholder) */
  function renderCourts(root) {
    (root || document).querySelectorAll("[data-court]").forEach(function (el) {
      var existing = el.querySelector("svg.court-placeholder");
      if (existing) existing.remove();
      el.insertAdjacentHTML("afterbegin", courtSVG(el.getAttribute("data-court"), {
        seed: el.getAttribute("data-seed"),
        players: el.getAttribute("data-players") !== "false"
      }));
      el.firstElementChild.classList.add("court-placeholder");
    });
  }

  /* ---- Side panel mobile ------------------------------------------------ */
  function initSidepanel() {
    var toggle = document.getElementById("menu-toggle");
    var panel = document.getElementById("sidepanel");
    var backdrop = document.getElementById("sidepanel-backdrop");
    if (!toggle || !panel || !backdrop) return;

    function setOpen(open) {
      panel.classList.toggle("is-open", open);
      backdrop.hidden = !open;
      toggle.setAttribute("aria-expanded", String(open));
      toggle.querySelector(".visually-hidden").textContent = open ? "Fermer le menu" : "Ouvrir le menu";
      if (open) {
        var current = panel.querySelector('[aria-current="page"]') || panel.querySelector("a");
        if (current) current.focus();
      }
    }

    toggle.addEventListener("click", function () {
      setOpen(!panel.classList.contains("is-open"));
    });
    backdrop.addEventListener("click", function () {
      setOpen(false);
      toggle.focus();
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && panel.classList.contains("is-open")) {
        setOpen(false);
        toggle.focus();
      }
    });
  }

  /* ---- Contrôles segmentés génériques ---------------------------------- */
  /* <div class="segmented" data-segmented> avec des <button aria-pressed>.
     Émet un évènement "segment-change" (detail.value) sur le conteneur. */
  function initSegmented(root) {
    (root || document).querySelectorAll("[data-segmented]").forEach(function (group) {
      group.addEventListener("click", function (e) {
        var btn = e.target.closest("button");
        if (!btn || !group.contains(btn)) return;
        group.querySelectorAll("button").forEach(function (b) {
          b.setAttribute("aria-pressed", String(b === btn));
        });
        group.dispatchEvent(new CustomEvent("segment-change", { detail: { value: btn.value } }));
      });
    });
  }

  /* ---- Thème : sélecteur de DA + bouton jour/nuit (side panel) ---------- */
  /* Les attributs data-da / data-mode sont posés par theme.js (dans le head).
     Ici : injection des contrôles et branchement sur window.Theme. */
  var DA_LABELS = [
    { id: "traceo", label: "Tracéo" },
    { id: "parquet", label: "Parquet" },
    { id: "labo", label: "Labo" }
  ];

  function initThemeControls() {
    var panel = document.getElementById("sidepanel");
    var Theme = window.Theme;
    if (!panel || !Theme || panel.querySelector(".theme-controls")) return;

    var daButtons = DA_LABELS.map(function (d) {
      return '<button type="button" value="' + d.id + '" aria-pressed="false">' + d.label + "</button>";
    }).join("");

    var html =
      '<div class="theme-controls">' +
        '<p class="nav-section-title" id="theme-title">Apparence</p>' +
        '<div class="theme-row">' +
          '<div class="segmented" role="group" aria-labelledby="theme-title" id="da-switch">' + daButtons + "</div>" +
          '<button type="button" class="btn btn-secondary btn-icon" id="mode-toggle" aria-label="Mode nuit" aria-pressed="true">' +
            '<svg class="icon-moon" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z"/></svg>' +
            '<svg class="icon-sun" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4"/></svg>' +
          "</button>" +
        "</div>" +
      "</div>";

    var footer = panel.querySelector(".sidepanel-footer");
    if (footer) footer.insertAdjacentHTML("beforebegin", html);
    else panel.insertAdjacentHTML("beforeend", html);

    var group = document.getElementById("da-switch");
    var modeBtn = document.getElementById("mode-toggle");

    function sync() {
      var state = Theme.get();
      group.querySelectorAll("button").forEach(function (b) {
        b.setAttribute("aria-pressed", String(b.value === state.da));
      });
      modeBtn.setAttribute("aria-pressed", String(state.mode === "sombre"));
    }

    group.addEventListener("click", function (e) {
      var btn = e.target.closest("button");
      if (!btn || !group.contains(btn)) return;
      Theme.setDa(btn.value);
      sync();
    });
    modeBtn.addEventListener("click", function () {
      Theme.setMode(Theme.get().mode === "sombre" ? "clair" : "sombre");
      sync();
    });
    document.addEventListener("theme-change", sync);
    sync();
  }

  /* ---- Repérage des cas d'utilisation ---------------------------------- */
  var CU_KEY = "traceo.afficherCU";

  function readCuPref() {
    try {
      return window.localStorage.getItem(CU_KEY) !== "0";
    } catch (e) {
      return true;
    }
  }

  function applyCu(show) {
    document.documentElement.classList.toggle("cu-hidden", !show);
  }

  function initCuToggle() {
    var toggle = document.getElementById("cu-toggle");
    var show = readCuPref();
    applyCu(show);
    if (!toggle) return;
    toggle.checked = show;
    toggle.addEventListener("change", function () {
      applyCu(toggle.checked);
      try {
        window.localStorage.setItem(CU_KEY, toggle.checked ? "1" : "0");
      } catch (e) { /* stockage indisponible (file://, navigation privée) */ }
    });
  }

  /* Étiquette « CU-B08 · P1 » ; priorité facultative */
  function cu() {
    var html = "";
    for (var i = 0; i < arguments.length; i++) {
      var parts = String(arguments[i]).split(" ");
      var id = parts[0], prio = parts[1];
      html += '<span class="cu-tag"' + (prio ? ' data-prio="' + prio + '"' : "") +
        ' title="Cas d\'utilisation ' + id + (prio ? ", priorité " + prio : "") + '">' +
        id + (prio ? " · " + prio : "") + "</span>";
    }
    return '<span class="cu-tags">' + html + "</span>";
  }

  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }

  function fr(n, digits) {
    return Number(n).toFixed(digits || 0).replace(".", ",");
  }

  /* Applique le réglage dès le chargement du script pour limiter le clignotement */
  applyCu(readCuPref());

  window.App = {
    cu: cu,
    esc: esc,
    fr: fr,
    SPORTS: SPORTS,
    SVG_NS: SVG_NS,
    formatTimecode: formatTimecode,
    parseTimecode: parseTimecode,
    cssDurationMs: cssDurationMs,
    prefersReducedMotion: prefersReducedMotion,
    courtSVG: courtSVG,
    renderCourts: renderCourts,
    /* Positions de base (vue de dessus 160 x 90) des joueurs d'un sport */
    courtPlayers: function (sport) {
      return PLAYERS[COURTS[sport] ? sport : "basket"];
    },
    /* Paramètres d'URL simples (fonctionne en file://) */
    param: function (name) {
      return new URLSearchParams(window.location.search).get(name);
    }
  };

  document.addEventListener("DOMContentLoaded", function () {
    initSidepanel();
    initSegmented();
    initThemeControls();
    initCuToggle();
    renderCourts();
  });
})();
