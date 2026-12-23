(function () {
  "use strict";

  var body = document.body;
  var paper = document.getElementById("paper");

  var yearEl = document.getElementById("year");
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  // Links back to the index from another page skip the intro (it plays on a
  // fresh visit or a reload). The inline script in index.html reads this flag.
  document.querySelectorAll("a[data-to-index]").forEach(function (a) {
    a.addEventListener("click", function () {
      try { sessionStorage.setItem("skipIntro", "1"); } catch (err) {}
    });
  });

  // ---------- project images: use images/*.png if present, else the GitHub preview ----------
  document.querySelectorAll("img[data-fallback]").forEach(function (img) {
    function useFallback() {
      if (img.dataset.fallback && img.src !== img.dataset.fallback) {
        img.src = img.dataset.fallback;
      }
    }
    img.addEventListener("error", useFallback, { once: true });
    if (img.complete && img.naturalWidth === 0) useFallback();
  });

  // ---------- name banner: size the word so it fills the black block ----------
  var fitEls = document.querySelectorAll(".fit-text");
  function fitText() {
    fitEls.forEach(function (el) {
      var box = el.parentElement;
      var style = getComputedStyle(box);
      var available = box.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
      el.style.fontSize = "100px";
      // offsetWidth is the layout width, so the intro's scale transform doesn't skew it.
      var w = el.offsetWidth;
      // Fill the width, but keep the banner under ~40% of the screen height.
      if (w > 0) el.style.fontSize = Math.min(100 * available / w, window.innerHeight * 0.4) + "px";
    });
  }
  fitText();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitText);
  window.addEventListener("resize", fitText);

  // ---------- intro: slide up -> spin 360 -> zoom in ----------
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  // Only pages that start with body.intro-running (index.html) play the intro.
  var hasIntro = body.classList.contains("intro-running");
  var introDone = !hasIntro;

  // The intro always shows the top of the paper. Stop the browser restoring an
  // old scroll position, and undo any jump to a #section in the URL
  // (fallback for browsers without overflow: clip).
  if (hasIntro && "scrollRestoration" in history) history.scrollRestoration = "manual";
  function keepPaperAtTop() {
    if (!introDone) paper.scrollTop = 0;
  }
  if (hasIntro) {
    paper.addEventListener("scroll", keepPaperAtTop);
    window.addEventListener("load", keepPaperAtTop);
    keepPaperAtTop();
  }

  function endIntro() {
    if (introDone) return;
    introDone = true;
    paper.style.animation = "none";
    body.classList.remove("intro-running");
    window.removeEventListener("keydown", endIntro);
    paper.removeEventListener("click", skipClick, true);
    fitText();

    window.scrollTo(0, 0);
    if (location.hash) {
      var target = document.querySelector(location.hash);
      if (target) target.scrollIntoView();
    }
  }

  function skipClick(e) {
    e.preventDefault();
    e.stopPropagation();
    endIntro();
  }

  if (!hasIntro) {
    // no intro on this page (or it was skipped when arriving from another page)
  } else if (reduceMotion) {
    endIntro();
  } else {
    paper.addEventListener("animationend", function (e) {
      if (e.animationName === "paperIntro") endIntro();
    });
    paper.addEventListener("click", skipClick, true);
    window.addEventListener("keydown", endIntro);
    window.setTimeout(endIntro, 4500);
  }

  // ---------- menu overlay ----------
  var menu = document.getElementById("menu");
  var menuBtn = document.getElementById("menuBtn");
  var menuClose = document.getElementById("menuClose");
  var menuLinks = menu.querySelectorAll(".menu-nav a");

  // Draw the torn edge: a ragged random-walk line across the bottom of the panel.
  // The light paper fibre hangs lower than the black ink layer, like a real tear.
  // startY sits under the black panel so the filter's fraying on that side is hidden.
  function raggedPath(minY, maxY, startY) {
    var y = (minY + maxY) / 2;
    var d = "M-20," + startY + " L-20," + y.toFixed(1);
    for (var x = 20; x <= 1000; x += 20) {
      y += (Math.random() - 0.5) * (maxY - minY) * 0.7;
      y = Math.max(minY, Math.min(maxY, y));
      d += " L" + x + "," + y.toFixed(1);
    }
    return d + " L1020," + y.toFixed(1) + " L1020," + startY + " Z";
  }
  menu.querySelector(".edge-fiber").setAttribute("d", raggedPath(30, 110, -12));
  menu.querySelector(".edge-ink").setAttribute("d", raggedPath(4, 52, -20));

  // While the panel slides, reseed the fray noise so the edge crinkles.
  var tearNoise = menu.querySelectorAll(".tear-noise");
  var crinkleTimer = null;
  function startCrinkle() {
    if (reduceMotion) return;
    menu.classList.add("moving");
    window.clearInterval(crinkleTimer);
    crinkleTimer = window.setInterval(function () {
      tearNoise.forEach(function (n) { n.setAttribute("seed", String(Math.floor(Math.random() * 1000))); });
    }, 80);
  }
  function stopCrinkle() {
    window.clearInterval(crinkleTimer);
    menu.classList.remove("moving");
  }
  menu.addEventListener("transitionend", function (e) {
    if (e.target === menu && e.propertyName === "transform") stopCrinkle();
  });

  function openMenu() {
    startCrinkle();
    menu.classList.add("open");
    menu.setAttribute("aria-hidden", "false");
    menuBtn.setAttribute("aria-expanded", "true");
    body.style.overflow = "hidden";
    window.setTimeout(function () { menuClose.focus(); }, 50);
  }
  function closeMenu(returnFocus) {
    if (!menu.classList.contains("open")) return;
    startCrinkle();
    menu.classList.remove("open");
    menu.setAttribute("aria-hidden", "true");
    menuBtn.setAttribute("aria-expanded", "false");
    body.style.overflow = "";
    if (returnFocus) menuBtn.focus();
  }

  menuBtn.addEventListener("click", openMenu);
  menuClose.addEventListener("click", function () { closeMenu(true); });
  menuLinks.forEach(function (a) {
    a.addEventListener("click", function () {
      // links to another page keep the panel down as a curtain (see below)
      if (!isPageLink(a)) closeMenu(false);
    });
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && menu.classList.contains("open")) closeMenu(true);
  });

  // ---------- page transitions: the black panel as a curtain ----------
  // Leaving: the panel drops over the page (or, if the menu is already open,
  // its words slide away), then the browser navigates. Arriving: the new page
  // starts covered (html.curtain-in, set in its <head>) and the panel lifts.
  function normPath(p) { return p.replace(/\/index\.html$/, "/"); }
  function isPageLink(a) {
    return a.origin === location.origin &&
      normPath(a.pathname) !== normPath(location.pathname) &&
      /(\/|\.html)$/.test(a.pathname) &&
      !a.hasAttribute("download") &&
      (!a.target || a.target === "_self");
  }

  // falls back to a timer (menu time + a margin) in case transitionend never fires
  function waitForMenuMove(done) {
    var maxMs = parseFloat(getComputedStyle(menu).getPropertyValue("--menu-time")) * 1000 + 400 || 2200;
    var finished = false;
    function finish() {
      if (finished) return;
      finished = true;
      menu.removeEventListener("transitionend", onEnd);
      done();
    }
    function onEnd(e) {
      if (e.target === menu && e.propertyName === "transform") finish();
    }
    menu.addEventListener("transitionend", onEnd);
    window.setTimeout(finish, maxMs);
  }

  var leaving = false;
  function leaveTo(url) {
    leaving = true;
    menu.classList.add("curtain");
    try { sessionStorage.setItem("curtain", "1"); } catch (err) {}
    function go() { window.location.href = url; }

    if (menu.classList.contains("open")) {
      // already covered: let the menu words slide out first
      window.setTimeout(go, 420);
    } else {
      startCrinkle();
      menu.classList.add("open");
      body.style.overflow = "hidden";
      waitForMenuMove(go);
    }
  }

  document.addEventListener("click", function (e) {
    if (reduceMotion || e.defaultPrevented || e.button !== 0 ||
        e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target.closest("a[href]");
    if (!a || !isPageLink(a)) return;
    e.preventDefault();
    if (!leaving) leaveTo(a.href);
  });

  function liftCurtain() {
    menu.classList.add("curtain");
    // commit the covered state before switching, so the lift animates
    void getComputedStyle(menu).transform;
    document.documentElement.classList.remove("curtain-in");
    menu.classList.remove("open");
    menu.setAttribute("aria-hidden", "true");
    menuBtn.setAttribute("aria-expanded", "false");
    body.style.overflow = "";
    startCrinkle();
    waitForMenuMove(function () { menu.classList.remove("curtain"); });
  }

  if (document.documentElement.classList.contains("curtain-in")) {
    if (reduceMotion) {
      document.documentElement.classList.remove("curtain-in");
    } else {
      // short pause so fonts and the banner size settle before the reveal
      var lifted = false;
      var lift = function () {
        if (lifted) return;
        lifted = true;
        window.requestAnimationFrame(function () { window.requestAnimationFrame(liftCurtain); });
      };
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(lift);
      window.setTimeout(lift, 500);
    }
  }

  // Back/forward can restore this page from memory with the curtain still down.
  window.addEventListener("pageshow", function (e) {
    if (!e.persisted || !leaving) return;
    leaving = false;
    try { sessionStorage.removeItem("curtain"); } catch (err) {}
    liftCurtain();
  });

  // ---------- strike through the section currently in view ----------
  // Pages other than the index mark their own link (body data-page).
  var sections = ["index", "experience", "resume"]
    .map(function (id) { return document.getElementById(id); })
    .filter(Boolean);

  function markCurrent() {
    if (body.dataset.page) {
      menuLinks.forEach(function (a) { a.classList.toggle("current", a.dataset.target === body.dataset.page); });
      return;
    }
    if (!sections.length) return;
    var mid = window.innerHeight * 0.4;
    var current = sections[0].id;
    sections.forEach(function (s) {
      if (s.getBoundingClientRect().top <= mid) current = s.id;
    });
    menuLinks.forEach(function (a) {
      a.classList.toggle("current", a.dataset.target === current);
    });
  }
  markCurrent();
  window.addEventListener("scroll", markCurrent, { passive: true });

  // ---------- print the resume ----------
  // Prints the actual resume PDF (not this web page), so the browser adds no
  // page title, URL or date, and the layout is exactly the original.
  var RESUME_PDF = "Kumanan_Mahalingam_Resume.pdf";
  var printBtn = document.getElementById("printBtn");
  if (printBtn) printBtn.addEventListener("click", function () {
    var old = document.getElementById("resumePrintFrame");
    if (old) old.remove();

    var frame = document.createElement("iframe");
    frame.id = "resumePrintFrame";
    frame.title = "Resume print preview";
    frame.setAttribute("aria-hidden", "true");
    frame.style.cssText = "position:fixed;right:0;bottom:0;width:1px;height:1px;border:0;opacity:0;pointer-events:none;";
    frame.src = RESUME_PDF;
    frame.addEventListener("load", function () {
      // Give the browser's PDF viewer a moment to render before printing.
      window.setTimeout(function () {
        try {
          frame.contentWindow.focus();
          frame.contentWindow.print();
        } catch (err) {
          // Browsers that block printing an embedded PDF: open it so the user can print from there.
          window.open(RESUME_PDF, "_blank", "noopener");
        }
      }, 400);
    });
    document.body.appendChild(frame);
  });
})();
