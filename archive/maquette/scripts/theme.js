/* ==========================================================================
   Tracéo - Application du thème (script classique, synchrone, dans <head>)
   Pose data-da et data-mode sur <html> avant le premier rendu.
   Expose window.Theme (utilisé par app.js pour les contrôles).
   ========================================================================== */
(function () {
  "use strict";

  var KEY_DA = "traceo.da";
  var KEY_MODE = "traceo.mode";
  var DAS = ["traceo", "parquet", "labo"];
  var MODES = ["sombre", "clair"];

  function read(key) {
    try {
      return window.localStorage.getItem(key);
    } catch (e) {
      return null;
    }
  }

  function write(key, value) {
    try {
      window.localStorage.setItem(key, value);
    } catch (e) { /* stockage indisponible */ }
  }

  function systemMode() {
    try {
      return window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches
        ? "clair" : "sombre";
    } catch (e) {
      return "sombre";
    }
  }

  function current() {
    var root = document.documentElement;
    return { da: root.getAttribute("data-da"), mode: root.getAttribute("data-mode") };
  }

  function apply(da, mode) {
    var root = document.documentElement;
    root.setAttribute("data-da", DAS.indexOf(da) >= 0 ? da : "traceo");
    root.setAttribute("data-mode", MODES.indexOf(mode) >= 0 ? mode : "sombre");
  }

  var savedDa = read(KEY_DA);
  var savedMode = read(KEY_MODE);
  apply(savedDa, MODES.indexOf(savedMode) >= 0 ? savedMode : systemMode());

  window.Theme = {
    DAS: DAS,
    get: current,
    setDa: function (da) {
      apply(da, current().mode);
      write(KEY_DA, current().da);
    },
    setMode: function (mode) {
      apply(current().da, mode);
      write(KEY_MODE, current().mode);
    }
  };

  /* Synchronise les pages ouvertes dans d'autres onglets */
  window.addEventListener("storage", function (e) {
    if (e.key === KEY_DA || e.key === KEY_MODE) {
      apply(read(KEY_DA), MODES.indexOf(read(KEY_MODE)) >= 0 ? read(KEY_MODE) : systemMode());
      document.dispatchEvent(new CustomEvent("theme-change"));
    }
  });
})();
