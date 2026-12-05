/* HoverSpace – Flyttbare fakta- og minikurskort (window.HoverCardDrag)
   Frittstående modul som lar brukeren dra flytende kort ved å ta tak hvor som
   helst i kortet (unntatt knapper, skjemafelt og skrollfelt), og nullstille til
   standardposisjon med dobbeltklikk. */
(function () {
  "use strict";

  const VIEWPORT_MARGIN = 8;
  const DRAG_THRESHOLD_PX = 4;
  const DOUBLE_TAP_MS = 360;
  const DOUBLE_TAP_DIST_PX = 22;

  const INTERACTIVE_SELECTOR = [
    "button",
    "a",
    "input",
    "select",
    "textarea",
    "label",
    "summary",
    "[role='button']",
    "[role='slider']",
    "[contenteditable='true']",
    "[data-no-drag]"
  ].join(",");

  const KNOWN_CARD_IDS = new Set([
    "sl-card",
    "sl-picker",
    "solar-fact-card",
    "earth-fact-card",
    "solar-galaxy-card",
    "galaxy-fact-card",
    "solar-moon-card",
    "earth-follow-card",
    "moon-phase-card"
  ]);

  const EXCLUDED_IDS = new Set([
    "canvas-wrap",
    "hud-tl",
    "hud-tr",
    "hud-map",
    "hud-mb",
    "btn-exit-fullscreen",
    "beacon-progress",
    "quiz-bubble",
    "summary-overlay",
    "teacher-modal"
  ]);

  const AUTO_ID_PATTERN = /(fact-card|galaxy-card|moon-card|follow-card|lesson-card|^sl-(card|picker)$)/i;

  const attachedCards = new Set();
  const cardState = new WeakMap();
  let resizeObserver = null;
  let stylesInjected = false;
  let initialized = false;

  function ensureStyles() {
    if (stylesInjected || !document.head) return;
    stylesInjected = true;
    const style = document.createElement("style");
    style.id = "hover-card-drag-styles";
    style.textContent = `
      .hover-draggable-card {
        user-select: none;
        -webkit-user-select: none;
      }
      .hover-draggable-card input,
      .hover-draggable-card textarea,
      .hover-draggable-card [contenteditable='true'] {
        user-select: text;
        -webkit-user-select: text;
      }
      .hover-draggable-card.is-dragging {
        cursor: grabbing !important;
      }
      .hover-draggable-card.is-dragging * {
        cursor: grabbing !important;
      }
    `;
    document.head.appendChild(style);
  }

  function clearSelection() {
    try {
      const sel = window.getSelection && window.getSelection();
      if (sel && sel.rangeCount > 0) sel.removeAllRanges();
    } catch (_) {}
  }

  function matchesCardElement(el) {
    if (!el || el.nodeType !== 1) return false;
    const id = el.id || "";
    if (id && EXCLUDED_IDS.has(id)) return false;
    if (id && KNOWN_CARD_IDS.has(id)) return true;
    if (el.hasAttribute("data-draggable-card")) return true;
    if (id && AUTO_ID_PATTERN.test(id)) return true;
    return false;
  }

  function isInteractiveTarget(target, card) {
    if (!target || target.nodeType !== 1) return false;
    const hit = target.closest(INTERACTIVE_SELECTOR);
    return Boolean(hit && card.contains(hit));
  }

  function isOnScrollbar(target, card, clientX, clientY) {
    let cur = target;
    while (cur && cur.nodeType === 1) {
      const rect = cur.getBoundingClientRect();
      if (cur.scrollHeight > cur.clientHeight + 1) {
        const rightEdge = rect.left + cur.clientLeft + cur.clientWidth;
        if (clientX >= rightEdge && clientX <= rect.right) return true;
      }
      if (cur.scrollWidth > cur.clientWidth + 1) {
        const bottomEdge = rect.top + cur.clientTop + cur.clientHeight;
        if (clientY >= bottomEdge && clientY <= rect.bottom) return true;
      }
      if (cur === card) break;
      cur = cur.parentElement;
    }
    return false;
  }

  function isGrabArea(card, ev) {
    const target = ev.target;
    if (!target || !card.contains(target)) return false;
    if (isInteractiveTarget(target, card)) return false;
    if (isOnScrollbar(target, card, ev.clientX, ev.clientY)) return false;
    return true;
  }

  function clampPosition(left, top, width, height) {
    const maxLeft = Math.max(VIEWPORT_MARGIN, window.innerWidth - width - VIEWPORT_MARGIN);
    const maxTop = Math.max(VIEWPORT_MARGIN, window.innerHeight - height - VIEWPORT_MARGIN);
    return {
      left: Math.min(Math.max(VIEWPORT_MARGIN, left), maxLeft),
      top: Math.min(Math.max(VIEWPORT_MARGIN, top), maxTop)
    };
  }

  function clampMovedCard(card) {
    const st = cardState.get(card);
    if (!st || !st.moved) return;
    const rect = card.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const clamped = clampPosition(rect.left, rect.top, rect.width, rect.height);
    if (Math.abs(clamped.left - rect.left) > 0.5 || Math.abs(clamped.top - rect.top) > 0.5) {
      card.style.left = Math.round(clamped.left) + "px";
      card.style.top = Math.round(clamped.top) + "px";
    }
  }

  function snapshotOriginalStyles(card, st) {
    if (st.savedStyles) return;
    st.savedStyles = {
      left: card.style.left,
      top: card.style.top,
      right: card.style.right,
      bottom: card.style.bottom,
      transform: card.style.transform,
      margin: card.style.margin
    };
  }

  function resetCardPosition(card) {
    const st = cardState.get(card);
    if (!st || !st.moved) return;

    const orig = st.savedStyles || {};
    card.style.left = orig.left || "";
    card.style.top = orig.top || "";
    card.style.right = orig.right || "";
    card.style.bottom = orig.bottom || "";
    card.style.transform = orig.transform || "";
    card.style.margin = orig.margin || "";

    st.moved = false;
    st.savedStyles = null;
    card.removeAttribute("data-card-moved");
  }

  function attach(card) {
    if (!card || card.nodeType !== 1 || attachedCards.has(card)) return;
    ensureStyles();
    attachedCards.add(card);
    card.classList.add("hover-draggable-card");

    const st = {
      moved: false,
      savedStyles: null,
      activePointerId: null,
      dragging: false,
      startX: 0,
      startY: 0,
      originLeft: 0,
      originTop: 0,
      lastTapTime: 0,
      lastTapX: 0,
      lastTapY: 0
    };
    cardState.set(card, st);

    function onHoverMove(ev) {
      if (st.activePointerId !== null) return;
      if (ev.pointerType !== "mouse") return;
      card.style.cursor = isGrabArea(card, ev) ? "grab" : "";
    }

    function onPointerLeave() {
      if (st.activePointerId === null) {
        card.style.cursor = "";
      }
    }

    function finishDrag() {
      if (st.activePointerId === null) return;
      const wasDragging = st.dragging;
      st.activePointerId = null;
      st.dragging = false;

      window.removeEventListener("pointermove", onDragMove);
      window.removeEventListener("pointerup", onDragEnd);
      window.removeEventListener("pointercancel", onDragEnd);

      card.classList.remove("is-dragging");
      card.style.cursor = "";

      if (wasDragging) {
        clampMovedCard(card);
      }
    }

    function onDragMove(ev) {
      if (ev.pointerId !== st.activePointerId) return;
      const dx = ev.clientX - st.startX;
      const dy = ev.clientY - st.startY;

      if (!st.dragging) {
        if (Math.hypot(dx, dy) < DRAG_THRESHOLD_PX) return;
        st.dragging = true;
        clearSelection();
        snapshotOriginalStyles(card, st);
        st.moved = true;
        card.setAttribute("data-card-moved", "1");
        card.classList.add("is-dragging");
        card.style.right = "auto";
        card.style.bottom = "auto";
        card.style.transform = "none";
        card.style.margin = "0";
        card.style.left = Math.round(st.originLeft) + "px";
        card.style.top = Math.round(st.originTop) + "px";
      }

      ev.preventDefault();
      const rect = card.getBoundingClientRect();
      const next = clampPosition(st.originLeft + dx, st.originTop + dy, rect.width, rect.height);
      card.style.left = Math.round(next.left) + "px";
      card.style.top = Math.round(next.top) + "px";
    }

    function onDragEnd(ev) {
      if (ev.pointerId !== st.activePointerId) return;
      const wasDragging = st.dragging;
      finishDrag();

      // Støtte for dobbelttapp-nullstilling på touchskjerm
      if (!wasDragging && ev.pointerType !== "mouse") {
        const now = Date.now();
        const dist = Math.hypot(ev.clientX - st.lastTapX, ev.clientY - st.lastTapY);
        if (now - st.lastTapTime <= DOUBLE_TAP_MS && dist <= DOUBLE_TAP_DIST_PX) {
          st.lastTapTime = 0;
          resetCardPosition(card);
        } else {
          st.lastTapTime = now;
          st.lastTapX = ev.clientX;
          st.lastTapY = ev.clientY;
        }
      }
    }

    function onPointerDown(ev) {
      if (ev.pointerType === "mouse" && ev.button !== 0) return;
      if (st.activePointerId !== null) return;
      if (!isGrabArea(card, ev)) return;

      const rect = card.getBoundingClientRect();
      st.activePointerId = ev.pointerId;
      st.dragging = false;
      st.startX = ev.clientX;
      st.startY = ev.clientY;
      st.originLeft = rect.left;
      st.originTop = rect.top;

      // Hindrer at klikk/drag på kortet når 3D-scenen bak
      ev.stopPropagation();

      window.addEventListener("pointermove", onDragMove, { passive: false });
      window.addEventListener("pointerup", onDragEnd);
      window.addEventListener("pointercancel", onDragEnd);
    }

    function onDoubleClick(ev) {
      if (!isGrabArea(card, ev)) return;
      clearSelection();
      ev.stopPropagation();
      ev.preventDefault();
      resetCardPosition(card);
    }

    card.addEventListener("pointermove", onHoverMove);
    card.addEventListener("pointerleave", onPointerLeave);
    card.addEventListener("pointerdown", onPointerDown);
    card.addEventListener("dblclick", onDoubleClick);

    if (resizeObserver) {
      resizeObserver.observe(card);
    }
  }

  function scanTree(root) {
    if (!root || root.nodeType !== 1) return;
    if (matchesCardElement(root)) {
      attach(root);
    }
    const children = root.children;
    if (!children) return;
    for (let i = 0; i < children.length; i++) {
      const child = children[i];
      if (matchesCardElement(child)) {
        attach(child);
      }
    }
  }

  function clampAllMovedCards() {
    attachedCards.forEach((card) => {
      if (!document.body.contains(card)) return;
      clampMovedCard(card);
    });
  }

  function init() {
    if (initialized) return;
    initialized = true;
    ensureStyles();

    if (typeof ResizeObserver === "function") {
      resizeObserver = new ResizeObserver((entries) => {
        for (let i = 0; i < entries.length; i++) {
          clampMovedCard(entries[i].target);
        }
      });
    }

    if (document.body) {
      scanTree(document.body);

      const mo = new MutationObserver((mutations) => {
        for (let i = 0; i < mutations.length; i++) {
          const added = mutations[i].addedNodes;
          for (let j = 0; j < added.length; j++) {
            const node = added[j];
            if (node.nodeType === 1) scanTree(node);
          }
        }
      });
      mo.observe(document.body, { childList: true });
    }

    window.addEventListener("resize", clampAllMovedCards);
    document.addEventListener("fullscreenchange", clampAllMovedCards);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }

  window.HoverCardDrag = {
    attach,
    reset: resetCardPosition,
    resetAll() {
      attachedCards.forEach((card) => resetCardPosition(card));
    }
  };
})();