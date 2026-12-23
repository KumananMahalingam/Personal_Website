(function () {
  "use strict";

  var track = document.getElementById("track");
  if (!track) return;

  var projects = Array.prototype.slice.call(track.querySelectorAll(".project"));
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var phone = window.matchMedia("(max-width: 760px)");
  var OPEN_MS = 850; // keep in sync with --open-time in styles.css

  // ---------- stamp artwork: perforated edge + sunburst ----------
  var SVG_NS = "http://www.w3.org/2000/svg";
  var dots = document.getElementById("perfDots");
  if (dots) {
    var r = 3.2, step = 10;
    for (var x = 5; x <= 115; x += step) { addDot(x, 0); addDot(x, 140); }
    for (var y = 5; y <= 135; y += step) { addDot(0, y); addDot(120, y); }
  }
  function addDot(cx, cy) {
    var c = document.createElementNS(SVG_NS, "circle");
    c.setAttribute("cx", cx); c.setAttribute("cy", cy); c.setAttribute("r", r);
    dots.appendChild(c);
  }
  var rays = document.getElementById("stampRays");
  if (rays) {
    for (var i = 0; i <= 12; i++) {
      var a = Math.PI + (Math.PI * i) / 12;
      var l = document.createElementNS(SVG_NS, "line");
      l.setAttribute("x1", 60 + Math.cos(a) * 8);  l.setAttribute("y1", 62 + Math.sin(a) * 8);
      l.setAttribute("x2", 60 + Math.cos(a) * 34); l.setAttribute("y2", 62 + Math.sin(a) * 34);
      rays.appendChild(l);
    }
  }

  // ---------- open / close ----------
  function setOpen(project, open) {
    project.classList.toggle("open", open);
    project.querySelector(".spine").setAttribute("aria-expanded", String(open));
    var panel = project.querySelector(".panel");
    if (open) panel.removeAttribute("inert"); else panel.setAttribute("inert", "");
    var entry = document.querySelector('.feat-index a[data-open="' + project.id + '"]');
    if (entry) entry.classList.toggle("current", open);
  }

  function openProject(project, instant) {
    var previous = projects.filter(function (p) { return p !== project && p.classList.contains("open"); })[0];

    // Where this project's spine will sit once the previous panel has finished closing.
    var target = project.offsetLeft;
    if (previous && previous.offsetLeft < project.offsetLeft) {
      target -= previous.querySelector(".panel").offsetWidth;
    }

    if (instant) track.classList.add("no-anim");
    if (previous) setOpen(previous, false);
    setOpen(project, true);
    history.replaceState(null, "", "#" + project.id);

    if (phone.matches) {
      window.setTimeout(function () {
        project.scrollIntoView({ behavior: instant || reduceMotion ? "auto" : "smooth", block: "start" });
      }, instant ? 0 : 50);
    } else {
      scrollTrackTo(target, instant || reduceMotion ? 0 : OPEN_MS);
    }
    if (instant) {
      void track.offsetWidth; // apply the open state without transitions
      track.classList.remove("no-anim");
    }
  }

  function closeProject(project) {
    setOpen(project, false);
    history.replaceState(null, "", location.pathname + location.search);
  }

  // Scroll alongside the panel animation, with the same easing (0.77, 0, 0.18, 1).
  var scrollAnim = null;
  function scrollTrackTo(target, duration) {
    window.cancelAnimationFrame(scrollAnim);
    var start = track.scrollLeft;
    if (!duration) {
      track.scrollLeft = target;
      // panel width is applied instantly too, but re-apply after layout just in case
      window.requestAnimationFrame(function () { track.scrollLeft = target; });
      return;
    }
    var t0 = performance.now();
    (function frame(now) {
      var t = Math.min(1, (now - t0) / duration);
      track.scrollLeft = start + (target - start) * easeInOut(t);
      if (t < 1) scrollAnim = window.requestAnimationFrame(frame);
    })(t0);
  }
  function easeInOut(t) {
    // close to cubic-bezier(0.77, 0, 0.18, 1)
    return t < 0.5 ? 8 * t * t * t * t : 1 - Math.pow(-2 * t + 2, 4) / 2;
  }

  projects.forEach(function (project) {
    project.querySelector(".spine").addEventListener("click", function () {
      if (project.classList.contains("open")) closeProject(project);
      else openProject(project, false);
    });
  });

  // Contents list in the intro opens the matching project.
  document.querySelectorAll(".feat-index a[data-open]").forEach(function (a) {
    a.addEventListener("click", function (e) {
      var project = document.getElementById(a.dataset.open);
      if (!project) return;
      e.preventDefault();
      if (!project.classList.contains("open")) openProject(project, false);
    });
  });

  // Deep link, e.g. projects.html#proofr
  if (location.hash) {
    var linked = document.getElementById(location.hash.slice(1));
    if (linked && linked.classList.contains("project")) {
      window.requestAnimationFrame(function () { openProject(linked, true); });
    }
  }

  // ---------- vertical mouse wheel scrolls the shelf sideways ----------
  track.addEventListener("wheel", function (e) {
    if (phone.matches || e.ctrlKey) return;
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return; // trackpad sideways swipe: native

    // Let a panel or the intro scroll vertically while it still can.
    var scroller = e.target.closest(".panel-inner, .feat-intro");
    if (scroller && canScrollY(scroller, e.deltaY)) return;

    var unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? track.clientWidth : 1;
    window.cancelAnimationFrame(scrollAnim);
    track.scrollLeft += e.deltaY * unit;
    e.preventDefault();
  }, { passive: false });

  function canScrollY(el, dy) {
    if (el.scrollHeight <= el.clientHeight + 1) return false;
    if (dy < 0) return el.scrollTop > 0;
    return el.scrollTop + el.clientHeight < el.scrollHeight - 1;
  }

  // ---------- drag sideways with the mouse ----------
  var drag = null;
  var justDragged = false;
  track.addEventListener("pointerdown", function (e) {
    if (phone.matches || e.pointerType !== "mouse" || e.button !== 0) return;
    if (e.target.closest("a, .panel-inner, .feat-intro")) return; // keep text selectable, links clickable
    drag = { x: e.clientX, left: track.scrollLeft, id: e.pointerId, moved: false };
  });
  track.addEventListener("pointermove", function (e) {
    if (!drag || e.pointerId !== drag.id) return;
    var dx = e.clientX - drag.x;
    if (!drag.moved && Math.abs(dx) > 6) {
      drag.moved = true;
      track.classList.add("dragging");
      try { track.setPointerCapture(drag.id); } catch (err) {}
      window.cancelAnimationFrame(scrollAnim);
    }
    if (drag.moved) track.scrollLeft = drag.left - dx;
  });
  function endDrag() {
    if (!drag) return;
    if (drag.moved) {
      justDragged = true;
      window.setTimeout(function () { justDragged = false; }, 0);
    }
    track.classList.remove("dragging");
    drag = null;
  }
  track.addEventListener("pointerup", endDrag);
  track.addEventListener("pointercancel", endDrag);
  // A drag that ends on a spine shouldn't also open it.
  track.addEventListener("click", function (e) {
    if (justDragged) { e.preventDefault(); e.stopPropagation(); }
  }, true);
})();
