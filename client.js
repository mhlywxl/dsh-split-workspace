/**
 * GENERATED FILE — edit src/client/*.js and run `node scripts/build-client.mjs`.
 * The sections share one module-loader closure; their order matters.
 */
//#region src/client/entry.js
// dsh-split-workspace — browser half (module-loader bundle)
//
// ARCHITECTURE MAP (top → bottom):
//   constants + locale / stylesheet / icons
//   split-tree store (persistence, activation gate: isActive = >= 2 panes)
//   root standard faces (harvested from this plugin's shell.overlay seat)
//   session list sources (0.1.x store / 0.2.0 bounded DOM adapter)
//   0.2.0 session bindings + pane readiness
//   slot capture & re-host kit (prepareNative, renderers, PaneBoundary)
//   native pane components (transcript / header / composer / TUI line)
//   fallback transcript + composer (zero-capture renderers)
//   pane frame + drop zones + canvas/dividers
//   rail/session picker, focus resolution, global chords (ctx-effect owned)
//   inactive-mode drag bridge (split entry while the overlay is off)
//   WorkspaceApp (activation-gated overlay) + plugin apply()
//
// ACTIVATION MODEL (v1.4.0): the workspace is SPLIT-ONLY. With zero or one
// pane the plugin renders NOTHING — the stock conversation view keeps the
// viewport, every stock control (workspace chooser, agent-preset hero) stays
// reachable, and no observer/session-staging exists. The overlay takes over
// only with two or more panes, is constrained to the measured conversation
// column (all four edges, fail-closed), and hands the viewport back when the
// second-to-last pane closes. Entry points: drag a conversation from the
// sidebar onto the conversation column (drag bridge), drop onto a pane edge,
// or the pane-header split buttons.
//
// Panes re-host the REAL native UI: the plugin captures the registered slot
// entries (the stock ChatView, the stock InputBar, the keyed chat-node
// renderers, the model/plan/attachment seats, and plugin contributions like
// the results-only toggle and the stats line) through ctx.slots.entries(),
// then re-composes their props per pane. The ui-conversation inject faces
// are (sessionId) => ... factories, so every pane gets its own real input
// machine (inputHub.shell(sessionId)), real tool rows, real model chip, and
// real plugin chrome — the composer behaves exactly like the main window's,
// including Enter/steer semantics, notices, slash menu, and attachments.
// Every captured render sits behind an error boundary with a built-in
// fallback renderer, so an upstream change degrades gracefully instead of
// crashing the workspace.
//
// RESOURCE CONTRACT (v1.4.0): while INACTIVE the plugin's steady-state cost
// is zero observers, zero session staging, zero DOM scraping. While ACTIVE,
// every observer path is bounded — the DOM session-list adapter throttles to
// >=200ms with rAF coalescing and textContent (never innerText), the
// composer-geometry settle loops exit on stable geometry, TUI panes mount no
// measurement observers, and the Lexical editor-root guard is rate-limited
// with a circuit breaker so a contested root can never ping-pong the editor
// DOM into a freeze.
//
// Session faces come from ctx.sessions.binding(id).session (+ the `open()`
// staging bridge documented in multiple-chat-panels' FUTURE_UPSTREAM.md).
// The split tree (horizontal + vertical, recursive) persists to
// localStorage. All side effects ride ctx.effect disposers.

window.__ModuleLoader__.load({
  id: "dsh-split-workspace",
  factory: (require) => {
    var module = { exports: {} };
    var exports = module.exports;

    let React = require("react");
    if (React === null || typeof React !== "object") {
      throw new Error("dsh-split-workspace: react is unavailable");
    }
    if (React.useState === undefined && React.default !== undefined && typeof React.default === "object") {
      React = React.default;
    }
    const h = React.createElement;

    const P = require("@deepseek-ai/dsh-client-ui-primitives") || {};
//#endregion src/client/entry.js

//#region src/client/constants.js
    // ---------------------------------------------------------------------
    // constants + locale
    // ---------------------------------------------------------------------

    const PLUGIN_ID = "dsh-split-workspace";
    const PLUGIN_VERSION = "0.14.10";
    const LOG_PREFIX = "[dsh-split-workspace]";
    const TREE_KEY = "dsh.split-workspace.tree.v1";
    const OPEN_KEY = "dsh.split-workspace.open.v2";
    const RAIL_KEY = "dsh.split-workspace.rail.v1";
    const ENABLED_KEY = "dsh.split-workspace.enabled.v1";
    const HEALTH_KEY = "dsh.split-workspace.health.v1";
    const HINT_KEY = "dsh.split-workspace.hint.v1";
    const MIN_KEY = "dsh.split-workspace.minimized.v1";
    const CHIP_KEY = "dsh.split-workspace.chip.v1";
    const FLOAT_KEY = "dsh.split-workspace.float.v1";
    const PERF_KEY = "dsh.split-workspace.performance.v1";
    const SEEN_VERSION_KEY = "dsh.split-workspace.seen-version.v1";
    const UPDATE_DISMISSED_KEY = "dsh.split-workspace.update-dismissed.v1";
    const FREEZE_KEY = "dsh.split-workspace.resize-freeze.v1";
    const UPDATE_POLL_MS = 120000;
    /** Quiet window after the last resize event before pane measurements run. */
    const LAYOUT_SETTLE_MS = 130;
    /** How long a hidden canvas stays mounted before its pane tree is dropped.
        This is what makes panel ⇄ split and minimize ⇄ restore switches reuse
        the live native conversations instead of re-creating them. */
    const WARM_HIDE_MS = 20000;
    /** The main-panel id of the "分屏视图" entry; the sidebar row selects it
        and the layout renders the workspace canvas in the main column. */
    const SPLIT_PANEL_ID = "split-view";
    /** Icon keys for the session context menu's "分屏插件" group and its rows.
        Each key is registered into the context manager's inline icon slot. */
    const CONTEXT_ICON_PANEL = "dsh-split-workspace:panel";
    const CONTEXT_ICON_SPLIT = "dsh-split-workspace:split";
    const CONTEXT_ICON_FLOAT = "dsh-split-workspace:float";
    const CONTEXT_ICON_WINDOW = "dsh-split-workspace:window";
    const CONTEXT_ICON_NATIVE = "dsh-split-workspace:native";

    // ---- layout-busy tracker (0.12.0 resize responsiveness) ----------------
    // Window resizes and divider drags change every pane's box on every frame.
    // Measuring, re-rendering and re-laying-out the re-hosted native UI for
    // each of those frames is what made live window resizing janky even in
    // performance mode. These helpers let the per-pane observers skip the
    // intermediate frames: they record "busy" from the first event and hand
    // out a single settle callback that runs once, after the last resize /
    // the divider release. The browser still reflows the panes natively (CSS
    // percentages); only the JavaScript measurement and derived state wait.
    let windowResizeAt = 0;
    let windowResizeTimer = 0;
    let dividerDragging = false;
    const layoutSettleListeners = new Set();
    /** True while the OS window is being resized (not a divider drag). */
    function windowResizing() {
      return windowResizeAt !== 0 && Date.now() - windowResizeAt < LAYOUT_SETTLE_MS;
    }
    /** True while the window is being resized OR a divider is being dragged. */
    function layoutBusy() {
      return dividerDragging === true || windowResizing();
    }
    /** Run a callback once after the current resize gesture / divider drag settles. */
    function onLayoutSettle(fn) {
      layoutSettleListeners.add(fn);
      return () => { layoutSettleListeners.delete(fn); };
    }
    function notifyLayoutSettle() {
      for (const fn of [...layoutSettleListeners]) {
        try { fn(); } catch (error) {
          try { console.warn(LOG_PREFIX + " layout-settle listener failed:", String(error).slice(0, 120)); } catch {}
        }
      }
    }
    function markDividerDrag(value) {
      if (dividerDragging === (value === true)) return;
      dividerDragging = value === true;
      if (dividerDragging !== true) notifyLayoutSettle();
    }
    function noteWindowResize() {
      windowResizeAt = Date.now();
      try { document.documentElement.setAttribute("data-dsv-resizing", ""); } catch {}
      if (windowResizeTimer !== 0) {
        try { window.clearTimeout(windowResizeTimer); } catch {}
        windowResizeTimer = 0;
      }
      windowResizeTimer = window.setTimeout(() => {
        windowResizeTimer = 0;
        windowResizeAt = 0;
        try { document.documentElement.removeAttribute("data-dsv-resizing"); } catch {}
        notifyLayoutSettle();
      }, LAYOUT_SETTLE_MS);
    }
    /** Installed with the plugin lifetime; plain listeners so a reload cannot
        stack duplicates. */
    function installWindowResizeTracker() {
      window.addEventListener("resize", noteWindowResize);
      return () => {
        window.removeEventListener("resize", noteWindowResize);
        if (windowResizeTimer !== 0) {
          try { window.clearTimeout(windowResizeTimer); } catch {}
          windowResizeTimer = 0;
        }
        windowResizeAt = 0;
        dividerDragging = false;
        try { document.documentElement.removeAttribute("data-dsv-resizing"); } catch {}
      };
    }

    // ---- split-view main panel selection (0.12.0) -------------------------
    /** The layout service, read lazily: ui-layout is a core shell service, but
        the plugin must keep working (overlay mode) on a host that lacks it. */
    function layoutService() {
      try {
        return pluginCtx !== null && pluginCtx !== undefined && typeof pluginCtx.get === "function"
          ? (pluginCtx.get("layout") ?? null)
          : null;
      } catch { return null; }
    }
    /** True while the main column shows the plugin's own split-view panel. */
    function splitPanelActive() {
      try {
        const layout = layoutService();
        const info = layout !== null && layout !== undefined && layout.panelInfo !== undefined && layout.panelInfo !== null
          ? (typeof layout.panelInfo.getSnapshot === "function" ? layout.panelInfo.getSnapshot() : null)
          : null;
        return info !== null && info !== undefined && info.activePanelId === SPLIT_PANEL_ID;
      } catch { return false; }
    }
    /** Show the split-view panel in the main column. */
    function selectSplitPanel() {
      try {
        const layout = layoutService();
        if (layout !== null && layout !== undefined && typeof layout.selectPanel === "function") {
          layout.selectPanel(SPLIT_PANEL_ID);
          return true;
        }
      } catch {}
      return false;
    }
    /** Return the main column to the stock conversation view. */
    function leaveSplitPanel() {
      if (!splitPanelActive()) return false;
      try {
        const layout = layoutService();
        if (layout !== null && layout !== undefined && typeof layout.selectPanel === "function") {
          layout.selectPanel(null);
          return true;
        }
      } catch {}
      return false;
    }

    function readChipPos() {
      const raw = storageGet(CHIP_KEY);
      if (!raw) return null;
      try {
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== "object") return null;
        const x = Number(parsed.x);
        const y = Number(parsed.y);
        if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
        return { x, y };
      } catch { return null; }
    }
    function writeChipPos(pos) {
      try { storageSet(CHIP_KEY, JSON.stringify({ x: Math.round(pos.x), y: Math.round(pos.y) })); } catch {}
    }
    function readMinimized() {
      return storageGet(MIN_KEY) === "1";
    }
    function writeMinimized(value) {
      storageSet(MIN_KEY, value === true ? "1" : "0");
    }
    /** Performance mode is a persisted, user-visible preference: it trades
        optional observers / animations for responsiveness on slow machines.
        It is ON by default; only an explicit "0" turns it off, so existing
        users who already chose the fast mode keep a normal experience. */
    function readPerformanceMode() {
      return storageGet(PERF_KEY) !== "0";
    }
    function writePerformanceMode(value) {
      storageSet(PERF_KEY, value === true ? "1" : "0");
    }
    /** Live-resize canvas freeze (see 12-chrome): ON by default; an explicit
        "0" turns it off for users who prefer a true per-frame reflow. */
    function readResizeFreeze() {
      return storageGet(FREEZE_KEY) !== "0";
    }
    function writeResizeFreeze(value) {
      storageSet(FREEZE_KEY, value === true ? "1" : "0");
    }
    /* There is exactly one layout policy: AUTO, derived from the pane count.
       The old per-run mode menu (columns/rows/grid) is gone: it only ever
       produced a hand-picked arrangement that the next add/close immediately
       rewrote, and a persisted manual choice reopened the split "竖排". */
    /** Chat-flow row native DSH renders when a compaction command settles. */
    const COMPACTION_SELECTOR = '[data-chat-flow-kind="manual-compaction"]';
    const MIME_SESSION = "application/x-dsv-session";
    const MIME_PANE = "application/x-dsv-pane";
    /** Session id of the sidebar-row drag currently in flight. The HTML5 DnD
        data store hides `getData` during dragover, so the dragstart capture
        records the id here for the pane hover guard. */
    let externalDragSessionId = null;
    /** The floating "virtual window" that follows the pointer while dragging. */
    let dragPreviewEl = null;
    let dragPreviewFrame = 0;
    let dragPreviewX = 0;
    let dragPreviewY = 0;
    /** Cached preview box (px). Reading offsetWidth in the rAF loop forced a
        layout of the preview document on every pointer move. */
    let dragPreviewW = 224;
    let dragPreviewH = 64;
    /** A 1x1 transparent canvas: suppresses the browser's opaque drag snapshot
        so only the floating preview is visible. Chromium only honours a drag
        image that is attached and rendered, hence the persistent off-screen
        node. */
    let dragImageCanvas = null;
    function transparentDragImage() {
      try {
        if (dragImageCanvas === null || dragImageCanvas.isConnected !== true) {
          const canvas = document.createElement("canvas");
          canvas.width = 1;
          canvas.height = 1;
          canvas.style.cssText = "position:fixed;left:-32px;top:-32px;width:1px;height:1px;opacity:0;pointer-events:none;";
          canvas.setAttribute("aria-hidden", "true");
          document.body.appendChild(canvas);
          dragImageCanvas = canvas;
        }
        return dragImageCanvas;
      } catch { return null; }
    }
    /** Keep only the conversation rows around the pane's current scroll
        viewport in a drag thumbnail. A long transcript can hold thousands of
        off-screen nodes; laying all of them out made the first preview frame
        cost 500ms+. Rows above the viewport become same-height blanks (so the
        visible rows keep their position); rows below are hidden. */
    function prunePreviewTranscript(pane, clone) {
      try {
        let scroller = null;
        for (const el of pane.querySelectorAll("*")) {
          if (el.clientHeight < 100) continue;
          // No getComputedStyle here: resolving style for every node in a
          // 3000-node conversation took ~1.5s at dragstart. A clipped element
          // with a much taller scrollHeight is the transcript scroller, and the
          // tallest one is the one we want.
          if (el.scrollHeight > el.clientHeight + 80
            && (scroller === null || el.scrollHeight > scroller.scrollHeight)) {
            scroller = el;
          }
        }
        if (scroller === null) return null;
        let column = null;
        let columnNodes = 0;
        for (const child of scroller.children) {
          const count = child.querySelectorAll("*").length;
          if (count > columnNodes) { column = child; columnNodes = count; }
        }
        if (column === null || column.children.length < 2) return null;
        const all = pane.querySelectorAll("*");
        const scrollerIndex = Array.prototype.indexOf.call(all, scroller);
        const columnIndex = Array.prototype.indexOf.call(all, column);
        const cloneAll = clone.querySelectorAll("*");
        const cloneScroller = cloneAll[scrollerIndex];
        const cloneColumn = cloneAll[columnIndex];
        if (cloneScroller === undefined || cloneColumn === undefined) return null;
        const scrollTop = scroller.scrollTop;
        const viewTop = scrollTop;
        const viewBottom = scrollTop + scroller.clientHeight;
        const buffer = 80;
        const columnTop = column.getBoundingClientRect().top;
        const plan = [];
        for (const child of column.children) {
          const rect = child.getBoundingClientRect();
          plan.push({ top: rect.top - columnTop, height: rect.height });
        }
        for (let i = 0; i < plan.length && i < cloneColumn.children.length; i++) {
          const row = plan[i];
          const cloneRow = cloneColumn.children[i];
          // Drop everything outside the viewport instead of preserving the
          // original 10k-pixel scroll height with blank spacers: a short clone
          // lets the browser rasterise the miniature once instead of laying
          // out a full-length transcript inside it.
          if (row.top + row.height < viewTop - buffer || row.top > viewBottom + buffer) {
            cloneRow.style.display = "none";
          }
        }
        cloneScroller.style.overflow = "hidden";
        return { scroller: cloneScroller, scrollTop: 0 };
      } catch { return null; }
    }

    /** Strip live-only hooks from a pane clone used as a drag thumbnail:
        React refs/ids, focusability, duplicated pane identity. Styling classes
        stay, so the clone looks like the real pane. */
    function sanitizePreviewClone(root) {
      try {
        root.removeAttribute("data-dsv-pane");
        root.removeAttribute("data-dsv-leaf");
        root.removeAttribute("id");
        root.removeAttribute("tabindex");
        root.classList.remove("focused");
        root.classList.add("dsv-drag-preview-clone");
        root.setAttribute("inert", "");
        root.setAttribute("aria-hidden", "true");
        const nodes = root.querySelectorAll("*");
        for (const el of nodes) {
          el.removeAttribute("id");
          el.removeAttribute("tabindex");
          el.removeAttribute("contenteditable");
          el.removeAttribute("data-dsv-pane");
          el.removeAttribute("data-dsv-leaf");
          if (el.classList.contains("dsv-drop-ghost")
            || el.classList.contains("dsv-pane-invalid")
            || el.classList.contains("dsv-mode-btn")) {
            el.style.display = "none";
          }
        }
      } catch {}
    }

    /** The live pane element for a session, if that session is open in a pane. */
    function paneElementForSession(id) {
      try {
        const escaped = typeof CSS !== "undefined" && CSS.escape ? CSS.escape(id) : String(id).replace(/"/g, "\\\"");
        return document.querySelector('.dsv-pane[data-dsv-pane="' + escaped + '"]');
      } catch { return null; }
    }

    /** Cheap miniature: the actual title plus the visible transcript text in
        a window frame. Few nodes, no layout of the full conversation. */
    function buildMiniPreview(pane, title, width, height) {
      const el = document.createElement("div");
      el.className = "dsv-drag-preview dsv-drag-preview-thumb";
      el.dataset.plugin = PLUGIN_ID;
      el.setAttribute("aria-hidden", "true");
      el.style.width = width + "px";
      el.style.height = height + "px";
      const win = document.createElement("div");
      win.className = "dsv-preview-mini";
      const head = document.createElement("div");
      head.className = "dsv-preview-mini-head";
      for (const tone of ["r", "y", "g"]) {
        const dot = document.createElement("span");
        dot.className = "dsv-preview-mini-dot " + tone;
        head.appendChild(dot);
      }
      const label = document.createElement("span");
      label.className = "dsv-preview-mini-title";
      label.textContent = typeof title === "string" && title !== "" ? title : t("label");
      head.appendChild(label);
      const body = document.createElement("div");
      body.className = "dsv-preview-mini-body";
      // textContent, not innerText: innerText forces a full layout of the
      // transcript (the drag-start stall). The current conversation is at the
      // end of the text, so keep the tail.
      let text = "";
      try {
        // The stock transcript exposes data-conversation-scroll; use it
        // directly instead of scanning every scroll-classed node at dragstart.
        // The old scan resolved textContent for each candidate, which cost a
        // long task on a large conversation before the first drag frame.
        let source = pane.querySelector("[data-conversation-scroll]");
        if (source === null) {
          let sourceLength = 0;
          for (const node of pane.querySelectorAll('[class*="scroll"]')) {
            const length = (node.textContent || "").length;
            if (length > sourceLength) { source = node; sourceLength = length; }
          }
        }
        text = (source !== null ? source.textContent : pane.textContent) || "";
      } catch { text = ""; }
      text = String(text).replace(/\s+/g, " ").trim();
      if (text.length > 1400) text = "…" + text.slice(-1400);
      body.textContent = text;
      const composer = document.createElement("div");
      composer.className = "dsv-preview-mini-composer";
      composer.textContent = t("composerPlaceholder");
      win.appendChild(head);
      win.appendChild(body);
      win.appendChild(composer);
      el.appendChild(win);
      return el;
    }

    function beginDragPreview(title, hint, sourceEl, size) {
      endDragPreview();
      // Performance mode: the floating preview is the expensive part of a
      // drag. It clones (or builds) a whole conversation window and moves it
      // with the pointer on every frame, so the fast mode skips it entirely.
      // Dragging still works: the drop target and the reflow hole stay, only
      // the thumbnail preview disappears.
      if (performanceModeOn()) return;
      // A pane drag carries a real miniature of the conversation window: clone
      // the live pane, scale it down, and hold the clone as the floating
      // preview. Sidebar drags of an already-open session find their pane the
      // same way; a session that is not open falls back to the title card.
      let pane = null;
      try {
        if (sourceEl !== null && sourceEl !== undefined) {
          pane = typeof sourceEl.closest === "function" ? sourceEl.closest(".dsv-pane") : null;
          if (pane === null && sourceEl.nodeType === 1 && sourceEl.classList && sourceEl.classList.contains("dsv-pane")) pane = sourceEl;
        }
      } catch {}
      const simpleOnly = typeof window !== "undefined" && window.__DSV_SIMPLE_PREVIEW === true;
      const realThumb = typeof window !== "undefined" && window.__DSV_REAL_THUMB === true;
      try {
        if (simpleOnly !== true && pane !== null && pane !== undefined) {
          const naturalW = size !== null && size !== undefined && size.w >= 80 ? size.w : 220;
          const naturalH = size !== null && size !== undefined && size.h >= 80 ? size.h : 165;
          if (realThumb !== true && naturalW >= 80 && naturalH >= 80) {
            const scale = Math.min(280 / naturalW, 240 / naturalH, 0.4);
            const width = Math.max(110, Math.round(naturalW * scale));
            const height = Math.max(80, Math.round(naturalH * scale));
            const el = buildMiniPreview(pane, title, width, height);
            el.style.transform = "translate3d(-9999px,-9999px,0)";
            document.body.appendChild(el);
            dragPreviewW = width;
            dragPreviewH = height;
            dragPreviewEl = el;
            return;
          }
          const rect = pane.getBoundingClientRect();
          if (rect.width >= 80 && rect.height >= 80 && pane.querySelectorAll("*").length <= 8000) {
            const scale = Math.min(280 / rect.width, 240 / rect.height, 0.4);
            const width = Math.max(110, Math.round(rect.width * scale));
            const height = Math.max(80, Math.round(rect.height * scale));
            const el = document.createElement("div");
            el.className = "dsv-drag-preview dsv-drag-preview-thumb";
            el.dataset.plugin = PLUGIN_ID;
            el.setAttribute("aria-hidden", "true");
            el.style.width = width + "px";
            el.style.height = height + "px";
            const clone = pane.cloneNode(true);
            // Keep the reading position visible in the miniature.
            try {
              const sourceNodes = pane.querySelectorAll("*");
              const cloneNodes = clone.querySelectorAll("*");
              const count = Math.min(sourceNodes.length, cloneNodes.length);
              for (let i = 0; i < count; i++) {
                const top = sourceNodes[i].scrollTop;
                const left = sourceNodes[i].scrollLeft;
                if (top || left) {
                  cloneNodes[i].scrollTop = top;
                  cloneNodes[i].scrollLeft = left;
                }
              }
            } catch {}
            const pruned = prunePreviewTranscript(pane, clone);
            sanitizePreviewClone(clone);
            clone.style.width = rect.width + "px";
            clone.style.height = rect.height + "px";
            clone.style.boxSizing = "border-box";
            clone.style.transform = "scale(" + (width / rect.width) + ")";
            clone.style.transformOrigin = "top left";
            clone.style.position = "absolute";
            clone.style.left = "0";
            clone.style.top = "0";
            el.appendChild(clone);
            el.style.transform = "translate3d(-9999px,-9999px,0)";
            document.body.appendChild(el);
            if (pruned !== null) {
              try { pruned.scroller.scrollTop = pruned.scrollTop; } catch {}
            }
            dragPreviewW = width;
            dragPreviewH = height;
            dragPreviewEl = el;
            return;
          }
        }
      } catch {}
      // Fallback: a title-card "window" for sessions that are not rendered.
      try {
        const el = document.createElement("div");
        el.className = "dsv-drag-preview";
        el.dataset.plugin = PLUGIN_ID;
        el.setAttribute("aria-hidden", "true");
        const bar = document.createElement("div");
        bar.className = "dsv-drag-preview-bar";
        for (const tone of ["r", "y", "g"]) {
          const dot = document.createElement("span");
          dot.className = "dsv-drag-preview-dot " + tone;
          bar.appendChild(dot);
        }
        const label = document.createElement("span");
        label.className = "dsv-drag-preview-title";
        label.textContent = typeof title === "string" && title !== "" ? title : t("label");
        bar.appendChild(label);
        const body = document.createElement("div");
        body.className = "dsv-drag-preview-body";
        body.textContent = typeof hint === "string" && hint !== "" ? hint : t("dragHint");
        el.appendChild(bar);
        el.appendChild(body);
        el.style.transform = "translate3d(-9999px,-9999px,0)";
        document.body.appendChild(el);
        dragPreviewW = el.offsetWidth || 224;
        dragPreviewH = el.offsetHeight || 64;
        dragPreviewEl = el;
      } catch {}
    }

    function moveDragPreview(x, y) {
      if (dragPreviewEl === null) return;
      dragPreviewX = x;
      dragPreviewY = y;
      if (dragPreviewFrame !== 0) return;
      const step = () => {
        dragPreviewFrame = 0;
        const el = dragPreviewEl;
        if (el === null) return;
        try {
          const width = dragPreviewW > 0 ? dragPreviewW : 224;
          const height = dragPreviewH > 0 ? dragPreviewH : 64;
          // The pointer rides the TOP CENTRE of the virtual window, so the
          // thumbnail hangs below the cursor instead of covering it.
          const px = Math.max(6, Math.min(window.innerWidth - width - 6, dragPreviewX - width / 2));
          const py = Math.max(6, Math.min(window.innerHeight - height - 6, dragPreviewY));
          el.style.transform = "translate3d(" + px + "px," + py + "px,0)";
        } catch {}
      };
      if (typeof window.requestAnimationFrame !== "function") { step(); return; }
      dragPreviewFrame = window.requestAnimationFrame(step);
    }

    function endDragPreview() {
      if (dragPreviewFrame !== 0) {
        try { window.cancelAnimationFrame(dragPreviewFrame); } catch {}
        dragPreviewFrame = 0;
      }
      const node = dragPreviewEl;
      dragPreviewEl = null;
      dragPreviewW = 224;
      dragPreviewH = 64;
      externalDragSessionId = null;
      if (node !== null) {
        try { node.classList.add("leaving"); } catch {}
        setTimeout(() => { try { node.remove(); } catch {} }, 140);
      }
    }

    /** First visible line of a sidebar session row, used as the drag label. */
    function rowDragTitle(row) {
      try {
        const titled = row.querySelector('[class*="_title"], [class*="_name"]');
        if (titled !== null && titled !== undefined) {
          const text = (titled.textContent || "").trim();
          if (text !== "") return text;
        }
        const first = (row.innerText || "").split("\n").map((part) => part.trim()).find((part) => part !== "");
        if (first !== undefined) return first;
      } catch {}
      return t("label");
    }
    const GAP = 10;
    const MIN_PANE_PX = 200;
    // ---- safety-layer limits (documented in README) -----------------------
    /** Persisted trees nested deeper than this are invalid. Pane COUNT is not
        limited; only recursion depth is, so a corrupt payload cannot overflow
        the recursive renderer. */
    const MAX_TREE_DEPTH = 32;
    /** Session ids are opaque short tokens; anything else is invalid input. */
    const MAX_SESSION_ID_LENGTH = 128;
    /** A deliberate activation must stay up this long before it counts healthy. */
    const HEALTHY_AFTER_MS = 9000;
    /** While active, lastHealthyAt is refreshed at most this often. */
    const HEALTHY_REFRESH_MS = 30000;
    /** Boundary error budget: this many catches inside the window => safe mode. */
    const ERROR_BUDGET_COUNT = 3;
    const ERROR_BUDGET_WINDOW_MS = 20000;
    /** Host releases this build has been exercised against. Informational only:
        an untested release still activates (the crash-loop guard protects the
        host); it only gets one console note and a health() flag.
        0.2.1-rc.2 signed off by the release verifier on the isolated real
        0.2.1 desktop host (docs/VERIFICATION-2026-10-19.md). */
    const TESTED_RELEASES = ["0.2.0-rc.2", "0.2.1-rc.2", "0.2.2-rc.3", "0.3.0-rc.1"];
    /** Bounded self-heal attempts for a pane whose session window is not open
        (cold / loading / error). See ChatPane's openState effect. */
    const PANE_OPEN_RETRY_LIMIT = 4;
    /** The conversation column must be at least this big to be usable. */
    const COLUMN_MIN_WIDTH = 360;
    const COLUMN_MIN_HEIGHT = 240;

    const EN = {
      label: "Split view",
      openTitle: "Toggle the split view",
      exit: "Exit",
      addCurrent: "Add current conversation",
      layoutLabel: "Layout",
      layoutCount: "panes",
      exitSplit: "Exit split",
      openSplit: "Split view",
      panelTitle: "Split view",
      panelPickTitle: "Choose conversations to split",
      panelPickHint: "Select at least two conversations — the split view opens as soon as you confirm.",
      panelPickConfirm: "Open split view",
      returningTitle: "Back to the conversation",
      returningHint: "The split is minimized — switching to the conversation view…",
      panelNeedTwo: "Select at least two conversations to open the split view.",
      panelDisabledTitle: "Split view is disabled",
      panelDisabledBody: "Enable it to open the split view again. Your saved layout is kept.",
      panelEnable: "Enable split view",
      panelSafeTitle: "Split view is paused after a crash",
      panelSafeBody: "Retry to reopen the saved layout; the stock conversation view is untouched meanwhile.",
      panelNoSessions: "No conversations are available yet. Start a conversation first, then pick two to split.",
      panelMinimizeHint: "Minimize from the footer menu returns to the conversation.",
      minimizeSplit: "Minimize",
      rightbar: "Right sidebar",
      rightbarOpen: "Open right sidebar",
      rightbarClose: "Collapse right sidebar",
      restoreSplit: "Restore split",
      minimizedTitle: "Split view minimized",
      maximize: "Maximize",
      restore: "Restore",
      renameHint: "Click to rename",
      renameBlank: "A blank conversation cannot be renamed",
      copy: "Copy session id and title",
      copied: "Session id and title copied",
      copyFailed: "Could not copy",
      reloadPane: "Reload this conversation",
      reloaded: "Conversation reloaded",
      reloadFailed: "Could not reload this conversation",
      sessionStale: "This pane is not following the conversation — click ⟳ to reload it",
      fileOpened: "Opened {name} in the right sidebar",
      fileOpenFailed: "Could not open that file preview",
      splitRight: "Split right",
      splitDown: "Split down",
      closePane: "Close pane",
      railSearch: "Search conversations",
      railShow: "Show conversations",
      railHide: "Hide conversations",
      emptyTitle: "No panes yet",
      emptyHint: "Drag a conversation from the left, or add the current one. Drop near a pane edge to split, center to move.",
      dropSplitLeft: "Split left",
      dropSplitRight: "Split right",
      dropSplitTop: "Split top",
      dropSplitBottom: "Split bottom",
      dropMove: "Move here",
      extDropHint: "Release to open in this pane",
      sessionEnded: "Session ended",
      loadingHistory: "Loading history…",
      loadError: "Failed to load history",
      loadOlder: "Load older",
      toBottom: "Jump to latest",
      noMessages: "No conversations",
      emptyTranscript: "No messages yet",
      composerPlaceholder: "Send a message…",
      stop: "Stop",
      send: "Send",
      running: "Deep diving…",
      countSuffix: " panes",
      queuedBadge: "queued",
      helpTitle: "Split view — shortcuts and help",
      helpShotsTitle: "Where things are",
      helpShotMenu: "Session menu (row ⋯ button, or right-click on DSH 0.2.2+)",
      helpShotFooter: "Split button menu (bottom-left)",
      helpShotSettings: "Settings → Split workspace",
      helpShotZoom: "Click to enlarge",
      helpOpen: "Split view help",
      helpClose: "Close",
      helpShortcuts: "Shortcuts",
      helpGestures: "Use the sidebar-footer split menu (Add split / Exit split / Minimize / Reset split) or drag a conversation from the sidebar onto the page to start a split. Open a conversation's session menu (its row ⋯ button, or right-click on DSH builds that have a session right-click menu) for Add to split / Leave split / Enter floating window; a floating window's Dock to split button puts it back. Drag a pane by its header to move it: its slot closes and a dashed hole previews where it will land. Drag the dividers to resize. ✕ closes a pane. ⟳ in a pane header reloads that conversation (it releases and re-opens the pane's session resources) when the pane stops following new output.",
      helpDisable: "Disable split view: run window.__dshSplitWorkspace.setEnabled(false), or set localStorage 'dsh.split-workspace.enabled.v1' to \"0\". Reset the layout: window.__dshSplitWorkspace.reset().",
      helpDiagnostics: "Diagnostics: window.__dshSplitWorkspace.health() — see the README section “Safety, recovery and diagnostics”.",
      helpRestart: "If an update or a full-restart change does not take effect, open the split menu and choose “Restart DSH” (Desktop), or quit DSH and open it again. Installed plugins are normally loaded live by DSH's HMR; the restart entry is the fallback.",
      tipTitle: "Split view is on",
      tipBody: "Alt+T toggles the compact composer · Alt+Shift+←/→/↑/↓ moves between panes · drag a conversation from the sidebar to split · ✕ closes a pane. To turn split view off, run window.__dshSplitWorkspace.setEnabled(false).",
      compactionDone: "Context compacted — the summary is in the conversation.",
      compactionFailed: "Compaction did not complete — details are in the conversation.",
      safeModeTitle: "Split screen paused after a crash",
      safeModeBody: "The stock view is untouched; your saved layout is kept.",
      retryLabel: "Retry",
      disableLabel: "Disable",
      dismissLabel: "Dismiss",
      blockedTitle: "Split view could not start on this window",
      paneFailed: "This pane failed to render",
      sameSessionBody: "This conversation is already open in a pane.",
      sameSessionCurrent: "This conversation is already open in the workspace.",
      moreActions: "More actions",
      dragHint: "Drop into a pane to split",
      dragHintPane: "Release to place the pane",
      pickerEmpty: "No other conversations available",
      menuTitle: "Split view menu",
      menuAddSplit: "Add split",
      menuAddToSplit: "Add to split",
      menuMinimizeSplit: "Minimize split",
      menuResetSplit: "Reset split",
      resetDone: "Split view data cleared — layout, cache and temporary state were removed.",
      pendingAdded: "Added to the pending split. Add one more conversation to start splitting.",
      pendingBadge: "{n} pending",
      addSplitTitle: "Add split",
      addSplitHint: "Select the conversations to split. Unchecking a pane removes it; fewer than two conversations exits split view.",
      addSplitSelected: "{n} selected",
      addSplitConfirm: "OK",
      addSplitCancel: "Cancel",
      addSplitEmpty: "No conversations available",
      addSplitInSplit: "In split",
      addSplitPending: "Pending",
      splitExited: "Split view closed",
      splitLeft: "Left split view",
      menuFloatOpen: "Enter floating window",
      menuFloatClose: "Exit floating window",
      floatDock: "Dock to split",
      floatClose: "Close floating window",
      floatEntered: "Opened in a floating window",
      floatDocked: "Docked to the split view",
      floatClosed: "Floating window closed",
      floatHint: "Drag the title bar to move · drag an edge to resize",
      helpFloat: "Open a conversation's session menu (its row ⋯ button, or right-click) → Enter floating window detaches it into a movable window; Dock to split puts it back.",
      helpIndependent: "Open a conversation's session menu (its row ⋯ button, or right-click) → Enter independent window / Enter system window. The independent window is an app-internal single-conversation window; the system window (macOS, or Windows) is a real OS window with no left sidebar and the stock right sidebar. On Windows it uses WebView2, and falls back to a chromeless Microsoft Edge app window when the WebView2 helper cannot start.",
      menuSystemWindow: "Open in independent window",
      systemWindowOpened: "Opened in an independent window",
      systemWindowFailed: "Could not open the system window. Use Enter independent window instead.",
      systemWindowOpening: "Opening the system window…",
      systemWindowClosing: "Closing the system window…",
      systemWindowNativeOpened: "Entered the system window",
      systemWindowEdgeOpened: "Entered the system window (Edge app window)",
      systemWindowNativeClosed: "System window closed",
      systemWindowUnsupported: "The native system window needs DSH Desktop on macOS or Windows. Use Enter independent window instead.",
      systemWindowWebView2Missing: "The native system window needs the Microsoft Edge WebView2 Runtime. Install it, then try again, or use Enter independent window.",
      systemWindowAuthFailed: "The Host could not mint an authenticated URL for the system window. Restart DSH, then try again; the system window log has the details.",
      menuGroup: "Split plugin",
      menuIndependentOpen: "Enter independent window",
      menuIndependentClose: "Exit independent window",
      menuNativeOpen: "Enter system window",
      menuNativeClose: "Exit system window",
      independentMinimize: "Minimize",
      independentRestore: "Restore window",
      independentClose: "Close window",
      settingsNav: "Split workspace",
      settingsHeading: "Split workspace",
      settingsDesc: "Unlimited native panes, floating windows and app-internal independent windows. These settings apply to the whole plugin.",
      settingsStatus: "Status",
      settingsVersion: "Version",
      settingsPanes: "Panes",
      settingsPending: "Pending split",
      settingsFloats: "Floating windows",
      settingsPerformance: "Performance mode",
      settingsPerformanceDesc: "Reduces animations and background observers, and skips the drag-preview thumbnail.",
      settingsActions: "Actions",
      standaloneFullscreen: "Fullscreen",
      performanceMode: "Performance mode",
      performanceOn: "Performance mode on — animations and background observers are reduced",
      performanceOff: "Performance mode off",
      reloadClient: "Reload interface",
      refreshInterface: "Refresh interface",
      restartApp: "Restart DSH",
      restartTitle: "Restart DSH?",
      restartBody: "This closes and reopens DeepSeek Harness so newly installed plugins and changes that need a full restart can load. Running tasks will be interrupted.",
      restartNow: "Restart now",
      restarting: "Restarting DSH…",
      restartFailed: "Could not restart DSH automatically — quit DSH and open it again.",
      restartUnsupported: "Automatic restart is available in DSH Desktop. In a browser, reload the page or restart the `dsh web` process.",
      fallbackLauncher: "Split view",
      updateReady: "Version {v} is installed — reload to apply",
      updateRestart: "Version {v} is installed — if the interface did not update, restart DSH",
      reloadNow: "Reload now",
      gotIt: "Got it",
      laterLabel: "Later",
      updatedToast: "Updated to v{v}",
    };
    const ZH = {
      label: "分屏视图",
      openTitle: "切换分屏视图",
      exit: "退出",
      addCurrent: "添加当前对话",
      layoutLabel: "布局",
      layoutCount: "窗格",
      exitSplit: "退出分屏",
      openSplit: "分屏视图",
      panelTitle: "分屏视图",
      panelPickTitle: "选择要分屏的会话",
      panelPickHint: "至少选择两个会话，确定后立即显示分屏界面。",
      panelPickConfirm: "打开分屏",
      returningTitle: "正在返回会话",
      returningHint: "分屏已最小化，正在切换到会话视图…",
      panelNeedTwo: "至少选择两个会话才能打开分屏视图。",
      panelDisabledTitle: "分屏视图已禁用",
      panelDisabledBody: "启用后可重新打开分屏视图，已保存的布局会保留。",
      panelEnable: "启用分屏视图",
      panelSafeTitle: "分屏在崩溃后已暂停",
      panelSafeBody: "点“重试”可重新打开已保存的布局；期间原生会话视图不受影响。",
      panelNoSessions: "还没有可用的会话。先开始对话，再选择两个进行分屏。",
      panelMinimizeHint: "从底部菜单最小化会回到会话界面。",
      minimizeSplit: "最小化",
      rightbar: "右侧栏",
      rightbarOpen: "打开右侧边栏",
      rightbarClose: "收起右侧边栏",
      restoreSplit: "恢复分屏",
      minimizedTitle: "分屏已最小化",
      maximize: "最大化",
      restore: "还原",
      renameHint: "点击重命名",
      renameBlank: "空白会话不能重命名",
      copy: "复制会话 id 和标题",
      copied: "已复制会话 id 和标题",
      copyFailed: "复制失败",
      reloadPane: "重新加载这个会话",
      reloaded: "已重新加载会话",
      reloadFailed: "重新加载会话失败",
      sessionStale: "该面板没有跟随会话更新 — 点击 ⟳ 重新加载",
      fileOpened: "已在右侧栏打开 {name}",
      fileOpenFailed: "无法打开该文件预览",
      splitRight: "向右分屏",
      splitDown: "向下分屏",
      closePane: "关闭面板",
      railSearch: "搜索对话",
      railShow: "显示对话列表",
      railHide: "隐藏对话列表",
      emptyTitle: "还没有面板",
      emptyHint: "从左侧拖入对话，或添加当前对话。靠近面板边缘释放即分屏，居中释放为移动。",
      dropSplitLeft: "左侧分屏",
      dropSplitRight: "右侧分屏",
      dropSplitTop: "上方分屏",
      dropSplitBottom: "下方分屏",
      dropMove: "移动到此处",
      extDropHint: "松开鼠标，打开到这个位置",
      sessionEnded: "会话已结束",
      loadingHistory: "正在加载历史…",
      loadError: "历史加载失败",
      loadOlder: "加载更早消息",
      toBottom: "回到底部",
      noMessages: "暂无对话",
      emptyTranscript: "暂无消息",
      composerPlaceholder: "发送消息…",
      stop: "停止",
      send: "发送",
      running: "Deep diving…",
      countSuffix: " 个面板",
      queuedBadge: "条排队",
      helpTitle: "分屏视图 — 快捷键与帮助",
      helpShotsTitle: "界面指引",
      helpShotMenu: "会话菜单（行尾「⋯」按钮，0.2.2+ 也可右键）",
      helpShotFooter: "左下角分屏按钮菜单",
      helpShotSettings: "设置 → 分屏工作区",
      helpShotZoom: "点击查看大图",
      helpOpen: "分屏帮助",
      helpClose: "关闭",
      helpShortcuts: "快捷键",
      helpGestures: "点击侧边栏底部的分屏按钮打开菜单（添加分屏 / 退出分屏 / 最小化分屏 / 重置分屏），或从左侧会话列表把对话拖到页面即可分屏；打开会话行的「⋯」菜单（有会话右键菜单的 DSH 版本也可以右键）可加入 / 退出分屏，也可以“进入浮窗”把会话变成独立浮窗（浮窗标题栏的“回到分屏”可放回）。拖住面板标题栏可移动面板：原位置收起，虚线空位预览落点。拖动分隔条可调整大小，✕ 关闭面板。窗格停止跟随新输出时，标题栏的 ⟳（重新加载这个会话）会释放并重新打开该窗格的会话资源。",
      helpDisable: "停用分屏：运行 window.__dshSplitWorkspace.setEnabled(false)，或将 localStorage 'dsh.split-workspace.enabled.v1' 设为 \"0\"。重置布局：window.__dshSplitWorkspace.reset()。",
      helpDiagnostics: "诊断：window.__dshSplitWorkspace.health() — 详见 README“安全性、恢复与诊断”。",
      helpRestart: "如果更新或需要完整重启的更改没有生效，可打开分屏菜单选择“重启 DSH”（桌面版），或退出 DSH 后重新打开。DSH 的 HMR 通常会自动加载已安装的插件；重启入口是兜底方案。",
      tipTitle: "分屏视图已开启",
      tipBody: "Alt+T 切换紧凑输入行 · Alt+Shift+←/→/↑/↓ 切换面板 · 从左侧拖入对话可分屏 · ✕ 关闭面板。如需停用，运行 window.__dshSplitWorkspace.setEnabled(false)。",
      compactionDone: "上下文已压缩 — 摘要已写入对话。",
      compactionFailed: "压缩未完成 — 详情见对话。",
      safeModeTitle: "分屏在崩溃后已暂停",
      safeModeBody: "原生界面未受影响，已保存的布局仍然保留。",
      retryLabel: "重试",
      disableLabel: "停用",
      dismissLabel: "忽略",
      blockedTitle: "分屏视图无法在此窗口启动",
      paneFailed: "此面板渲染失败",
      sameSessionBody: "该会话已经在分屏中，不能重复分屏。",
      sameSessionCurrent: "该会话已经在当前工作区中，不能重复打开。",
      moreActions: "更多操作",
      dragHint: "拖入面板即可分屏",
      dragHintPane: "松开即可放置面板",
      pickerEmpty: "没有可用的其他会话",
      menuTitle: "分屏菜单",
      menuAddSplit: "添加分屏",
      menuAddToSplit: "加入分屏",
      menuMinimizeSplit: "最小化分屏",
      menuResetSplit: "重置分屏",
      resetDone: "分屏数据已重置 — 布局、缓存与临时状态已清空。",
      pendingAdded: "已加入待分屏，再添加一个会话即可开始分屏。",
      pendingBadge: "{n} 个待分屏",
      addSplitTitle: "添加分屏",
      addSplitHint: "勾选要分屏的会话；取消勾选会移除对应面板，少于两个会话将退出分屏。",
      addSplitSelected: "已选 {n} 个",
      addSplitConfirm: "确定",
      addSplitCancel: "取消",
      addSplitEmpty: "没有可用的会话",
      addSplitInSplit: "分屏中",
      addSplitPending: "待分屏",
      splitExited: "已退出分屏",
      splitLeft: "已退出分屏",
      menuFloatOpen: "进入浮窗",
      menuFloatClose: "退出浮窗",
      floatDock: "回到分屏",
      floatClose: "关闭浮窗",
      floatEntered: "已在浮窗中打开",
      floatDocked: "已回到分屏",
      floatClosed: "浮窗已关闭",
      floatHint: "拖动标题栏移动 · 拖动边缘调整大小",
      helpFloat: "打开会话行的「⋯」菜单（或右键会话）→ 进入浮窗，可把该会话变成独立浮窗；浮窗标题栏的“回到分屏”可放回分屏。",
      helpIndependent: "打开会话行的「⋯」菜单（或右键会话）→ 进入独立窗口 / 进入系统窗口。独立窗口在应用内单独显示该会话（关闭 / 最小化 / 最大化 / 全屏）；系统窗口（macOS，或 Windows）是真正的操作系统窗口，不显示左侧栏、保留右侧栏。Windows 上优先用 WebView2，helper 起不来时会退回无地址栏的 Edge 应用窗口。",
      menuSystemWindow: "在独立窗口打开",
      systemWindowOpened: "已在独立窗口中打开",
      systemWindowFailed: "无法打开系统窗口；可改用“进入独立窗口”。",
      systemWindowOpening: "正在打开系统窗口…",
      systemWindowClosing: "正在关闭系统窗口…",
      systemWindowNativeOpened: "已进入系统窗口",
      systemWindowEdgeOpened: "已进入系统窗口（Edge 应用窗口）",
      systemWindowNativeClosed: "已关闭系统窗口",
      systemWindowUnsupported: "系统窗口仅支持 DSH 桌面版（macOS / Windows）；可改用“进入独立窗口”。",
      systemWindowWebView2Missing: "系统窗口需要 Microsoft Edge WebView2 运行时，请先安装再试；也可改用“进入独立窗口”。",
      systemWindowAuthFailed: "Host 没能为系统窗口签发认证链接；请重启 DSH 后重试，详情见系统窗口日志。",
      menuGroup: "分屏插件",
      menuIndependentOpen: "进入独立窗口",
      menuIndependentClose: "退出独立窗口",
      menuNativeOpen: "进入系统窗口",
      menuNativeClose: "退出系统窗口",
      independentMinimize: "最小化",
      independentRestore: "恢复窗口",
      independentClose: "关闭窗口",
      settingsNav: "分屏工作区",
      settingsHeading: "分屏工作区",
      settingsDesc: "无限原生窗格、浮窗与应用内独立窗口。这里的设置对整个插件生效。",
      settingsStatus: "状态",
      settingsVersion: "版本",
      settingsPanes: "窗格",
      settingsPending: "待分屏",
      settingsFloats: "浮窗",
      settingsPerformance: "性能模式",
      settingsPerformanceDesc: "减少动画与后台观察器，并跳过拖动缩略图预览。",
      settingsActions: "操作",
      standaloneFullscreen: "全屏",
      performanceMode: "性能模式",
      performanceOn: "性能模式已开启：动画与后台观察器已精简",
      performanceOff: "性能模式已关闭",
      reloadClient: "重载界面",
      refreshInterface: "刷新界面",
      restartApp: "重启 DSH",
      restartTitle: "重启 DSH？",
      restartBody: "将关闭并重新打开 DeepSeek Harness，以加载新安装的插件或需要完整重启的更改。正在运行的任务会被中断。",
      restartNow: "立即重启",
      restarting: "正在重启 DSH…",
      restartFailed: "无法自动重启 DSH，请退出 DSH 后重新打开。",
      restartUnsupported: "自动重启仅支持 DSH 桌面版；浏览器中请刷新页面或重启 dsh web 进程。",
      fallbackLauncher: "分屏视图",
      updateReady: "已安装 v{v}，刷新页面生效",
      updateRestart: "已安装 v{v}，若界面未更新请重启 DSH",
      reloadNow: "刷新页面",
      gotIt: "知道了",
      laterLabel: "稍后",
      updatedToast: "已更新到 v{v}",
    };

    /** Fallback translator: every locale wrapper unwraps back to this. */
    const FALLBACK_TRANSLATE = (key) => (EN[key] !== undefined ? EN[key] : key);
    let translate = FALLBACK_TRANSLATE;
    function t(key, vars) {
      let text = translate(key);
      if (vars !== null && vars !== undefined) {
        for (const name of Object.keys(vars)) {
          text = text.split("{" + name + "}").join(String(vars[name]));
        }
      }
      return text;
    }
//#endregion src/client/constants.js

//#region src/client/styles.js
    // ---------------------------------------------------------------------
    // stylesheet (native ui-conversation rules copied under dsv- names —
    // used by the built-in fallback renderer and the workspace chrome)
    // ---------------------------------------------------------------------

    const DSV_CSS = `
    .dsv-overlay {
      position: fixed; top: 0; bottom: 0; right: 0; z-index: 60;
      animation: dsv-overlay-in .18s ease-out;
      background: var(--dsw-alias-bg-base);
      display: flex; flex-direction: column;
      color: var(--dsw-alias-label-primary);
      font-family: var(--dsw-font-family, system-ui, sans-serif);
      /* mirrors the stock ConversationRoot values so panes render the
         composer card and transcript at the same 748px content width
         (CSS has no // comments — a // line here used to swallow this
         declaration and uncapped every composer card in split view) */
      --dsh-chat-content-width: 748px;
      --dsh-composer-card-max-width: calc(var(--dsh-chat-content-width) + 32px);
      --dsh-composer-side-clearance: 16px;
      --dsh-composer-dock-inset: 8px;
    }
    .dsv-overlay:focus { outline: none; }
    .dsv-overlay.dsv-leaving { opacity: 0; pointer-events: none; transition: opacity .15s ease; }
    .dsv-minimized-chip { animation: dsv-fade-in .15s ease-out; transition: opacity .15s ease; }
    .dsv-minimized-chip.dsv-leaving { opacity: 0; pointer-events: none; }

    .dsv-topbar {
      flex: none; height: 40px; display: flex; align-items: center; gap: 8px;
      padding: 0 10px 0 14px; border-bottom: 1px solid var(--dsw-alias-border-l2);
      background: var(--dsw-alias-bg-base);
    }
    .dsv-topbar-title { font-size: 13px; font-weight: 600; line-height: 18px; }
    .dsv-topbar-count { font-size: 12px; color: var(--dsw-alias-label-tertiary); margin-left: 2px; }
    .dsv-topbar-spacer { flex: 1; }
    .dsv-topbar-btn {
      display: inline-flex; align-items: center; gap: 6px; height: 28px;
      padding: 0 8px; border: none; border-radius: 8px; cursor: pointer;
      background: transparent; color: var(--dsw-alias-label-secondary);
      font-size: 12px; line-height: 18px; font-family: inherit;
    }
    .dsv-topbar-btn:hover { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); }
    .dsv-topbar-btn.accent { color: var(--dsw-static-deepseek-500); }
    .dsv-topbar-btn.accent:hover { background: color-mix(in srgb, var(--dsw-static-deepseek-500) 10%, transparent); }

    .dsv-body-column { flex: 1; min-height: 0; display: flex; flex-direction: column; }
    .dsv-layout-bar {
      position: relative;
      flex: none; height: 32px; display: flex; align-items: center; gap: 8px;
      padding: 0 10px; border-bottom: 1px solid var(--dsw-alias-border-l2);
      background: var(--dsw-alias-bg-layer-1); user-select: none;
      white-space: nowrap; overflow: hidden;
      -webkit-app-region: drag;
    }
    /* A dedicated drag surface behind every child: the whole bar (including
       the 8px gaps around buttons and the last stretch before 右侧栏) moves the
       window. Buttons and labels sit above it and keep their no-drag hit area. */
    .dsv-layout-dragfill {
      position: absolute; inset: 0; z-index: 0;
      -webkit-app-region: drag;
    }
    .dsv-layout-bar > :not(.dsv-layout-dragfill) { position: relative; z-index: 1; }
    .dsv-layout-bar button { -webkit-app-region: no-drag; }
    /* Labels never wrap: the bar has a fixed 32px height, so a squeezed flex
       item used to stack 布局/右侧栏/最小化 into two or three lines. Every
       fixed child refuses to shrink; only the drag spacer gives width back.
       Very narrow columns switch to the compact variants below. */
    .dsv-layout-title { flex: none; white-space: nowrap; font-size: 11px; font-weight: 600; color: var(--dsw-alias-label-secondary); }
    .dsv-layout-count { flex: none; white-space: nowrap; font-size: 11px; color: var(--dsw-alias-label-tertiary); }
    .dsv-layout-bar[data-compact] { gap: 6px; padding: 0 8px; }
    .dsv-layout-bar[data-compact] .dsv-layout-title,
    .dsv-layout-bar[data-compact="2"] .dsv-layout-count { display: none; }
    .dsv-layout-bar[data-compact] .dsv-layout-exit { padding-left: 6px; padding-right: 6px; }
    /* The blank stretch between the layout modes and the right-aligned actions
       is a window-drag handle, like the stock titlebar. pointer-events:none
       makes the BAR the hit target (the span itself is anonymous chrome), so no
       default no-drag child can swallow the gesture. */
    .dsv-layout-spacer {
      flex: 1; align-self: stretch;
      -webkit-app-region: drag;
    }
    .dsv-layout-exit {
      flex: none; white-space: nowrap;
      height: 24px; padding: 0 9px; border: 1px solid transparent; border-radius: 6px;
      background: transparent; color: var(--dsw-alias-label-secondary); cursor: pointer;
      font: 11px/1 inherit; font-family: inherit;
    }
    .dsv-layout-exit:hover { color: #e5484d; background: color-mix(in srgb, #e5484d 10%, transparent); }
    /* Same panel icon + ghost treatment as the stock right-sidebar control
       that the split overlay covers (see the LayoutBar). */
    .dsv-layout-icon {
      flex: none; width: 24px; height: 24px; padding: 0;
      display: grid; place-items: center;
      border: 0; border-radius: 6px; background: transparent; cursor: pointer;
      color: var(--dsw-alias-label-secondary);
    }
    .dsv-layout-icon:hover { color: var(--dsw-alias-label-primary); background: var(--dsw-alias-bg-base); }
    /* Open state: accent glyph on a tinted seat, so the panel toggle reads as
       ON even before the pointer hovers it. */
    .dsv-layout-icon.is-open {
      color: var(--dsw-static-deepseek-500);
      background: color-mix(in srgb, var(--dsw-static-deepseek-500) 12%, transparent);
    }
    .dsv-layout-icon.is-open:hover {
      color: var(--dsw-static-deepseek-500);
      background: color-mix(in srgb, var(--dsw-static-deepseek-500) 20%, transparent);
    }
    .dsv-layout-icon svg { display: block; }
    .dsv-footer-btn {
      position: relative;
      display: inline-flex; align-items: center; justify-content: center;
      width: 28px; height: 28px; padding: 0; border: 0; border-radius: 7px;
      background: transparent; color: var(--dsw-alias-label-secondary); cursor: pointer;
    }
    .dsv-footer-btn:hover,
    .dsv-footer-btn[data-open="true"] { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); }
    .dsv-footer-btn[data-open="true"] { color: var(--dsw-static-deepseek-500); }
    .dsv-footer-badge {
      position: absolute; top: -3px; right: -3px; min-width: 13px; height: 13px; padding: 0 3px;
      display: inline-flex; align-items: center; justify-content: center;
      border-radius: 999px; background: var(--dsw-static-deepseek-500); color: #fff;
      font-size: 9px; line-height: 1; font-weight: 600; pointer-events: none;
      box-shadow: 0 0 0 1.5px var(--dsw-alias-bg-layer-1, var(--dsw-alias-bg-base));
    }

    /* Fallback launcher: shown only when the stock sidebar footer does not
       render the plugin's action, so the split menu stays reachable from the
       conversation column's bottom-left corner. */
    .dsv-fallback-launcher {
      position: fixed; left: 16px; bottom: 16px; z-index: 130;
      display: inline-flex; align-items: center; gap: 6px;
      height: 30px; padding: 0 10px; border-radius: 9px;
      border: 1px solid var(--dsw-alias-border-l2);
      background: var(--dsw-alias-bg-layer-1, var(--dsw-alias-bg-base));
      color: var(--dsw-alias-label-secondary);
      font-family: var(--dsw-font-family, system-ui, sans-serif); font-size: 12px;
      cursor: pointer; box-shadow: 0 4px 14px rgba(0, 0, 0, 0.12);
    }
    .dsv-fallback-launcher:hover { color: var(--dsw-alias-label-primary); background: var(--dsw-alias-interactive-bg-hover); }
    .dsv-fallback-label { white-space: nowrap; }
    html[data-dsv-performance="1"] .dsv-fallback-launcher { box-shadow: none; }

    /* ---- settings page (0.10.0): the same controls as the footer menu,
       contributed to the system Settings panel through settings.section. ---- */
    .dsv-settings {
      display: flex; flex-direction: column; gap: 14px;
      padding: 2px 2px 28px;
      color: var(--dsw-alias-label-primary);
      font-family: var(--dsw-font-family, system-ui, sans-serif);
    }
    .dsv-settings-desc { font-size: 12px; line-height: 19px; color: var(--dsw-alias-label-tertiary); }
    .dsv-settings-group {
      display: flex; flex-direction: column;
      border: 1px solid var(--dsw-alias-border-l2); border-radius: 12px;
      background: var(--dsw-alias-bg-layer-1, var(--dsw-alias-bg-base));
      padding: 4px 14px;
    }
    .dsv-settings-group-title {
      margin: 0; padding: 10px 0 6px;
      font-size: 12px; font-weight: 600; line-height: 18px;
      color: var(--dsw-alias-label-secondary);
    }
    .dsv-settings-row {
      display: flex; align-items: center; gap: 12px; min-height: 44px;
      padding: 6px 0; border-top: 1px solid color-mix(in srgb, var(--dsw-alias-border-l2) 62%, transparent);
    }
    .dsv-settings-group-title + .dsv-settings-row { border-top: 0; }
    .dsv-settings-label { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
    .dsv-settings-row-label { flex: 1; min-width: 0; font-size: 13px; line-height: 20px; }
    .dsv-settings-value {
      flex: none; max-width: 52%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
      font-size: 12px; line-height: 19px; color: var(--dsw-alias-label-tertiary);
    }
    .dsv-settings-actions { display: flex; flex-wrap: wrap; gap: 8px; padding: 10px 0 12px; }
    .dsv-settings-btn {
      height: 30px; padding: 0 12px; border-radius: 8px;
      border: 1px solid var(--dsw-alias-border-l2); background: transparent;
      color: var(--dsw-alias-label-primary); font-family: inherit; font-size: 12px;
      cursor: pointer;
    }
    .dsv-settings-btn:hover:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover); }
    .dsv-settings-btn:disabled { opacity: 0.42; cursor: default; }
    .dsv-settings-btn.accent { background: var(--dsw-static-deepseek-500); border-color: transparent; color: #fff; }
    .dsv-settings-btn.accent:hover:not(:disabled) { background: var(--dsw-static-deepseek-500); filter: brightness(1.05); }
    .dsv-settings-btn.danger { color: #e5484d; }

    /* ---- 0.5.0 launcher: the sidebar footer menu and the multi-select
       "add split" dialog. Both mount through the shell overlay seat, so they
       are never clipped by the sidebar column or the split overlay. ---- */
    .dsv-launcher-menu {
      position: fixed; z-index: 140; width: 200px; padding: 6px;
      border: 1px solid var(--dsw-alias-border-l2); border-radius: 12px;
      background: var(--dsw-alias-bg-layer-1, var(--dsw-alias-bg-base));
      box-shadow: 0 12px 32px rgba(0, 0, 0, 0.18);
      color: var(--dsw-alias-label-primary);
      font-family: var(--dsw-font-family, system-ui, sans-serif);
      animation: dsv-launcher-in 0.12s ease-out;
    }
    .dsv-launcher-header {
      padding: 4px 8px 6px; font-size: 11px; line-height: 15px;
      color: var(--dsw-alias-label-tertiary);
      white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
    }
    .dsv-launcher-item {
      display: flex; align-items: center; gap: 8px; width: 100%; height: 32px; padding: 0 8px;
      border: 0; border-radius: 8px; background: transparent; color: inherit;
      font: inherit; font-size: 13px; text-align: left; cursor: pointer;
    }
    .dsv-launcher-item:hover:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover); }
    .dsv-launcher-item:disabled { opacity: 0.42; cursor: default; }
    .dsv-launcher-item.danger { color: #e5484d; }
    .dsv-launcher-item.danger:hover:not(:disabled) { background: color-mix(in srgb, #e5484d 12%, transparent); }
    .dsv-launcher-icon { flex: none; width: 18px; display: grid; place-items: center; font-size: 13px; line-height: 1; opacity: 0.85; }
    .dsv-launcher-separator { height: 1px; margin: 5px 8px; background: var(--dsw-alias-border-l2); }
    @keyframes dsv-launcher-in { from { opacity: 0; transform: translateY(4px); } }

    .dsv-modal-backdrop {
      position: fixed; inset: 0; z-index: 2147483002;
      display: flex; align-items: center; justify-content: center;
      background: rgba(0, 0, 0, 0.32);
      animation: dsv-fade-in 0.12s ease-out;
      font-family: var(--dsw-font-family, system-ui, sans-serif);
    }
    .dsv-modal {
      width: min(520px, calc(100vw - 32px)); max-height: min(620px, calc(100vh - 64px));
      display: flex; flex-direction: column; overflow: hidden;
      border: 1px solid var(--dsw-alias-border-l2); border-radius: 14px;
      background: var(--dsw-alias-bg-layer-1, var(--dsw-alias-bg-base));
      color: var(--dsw-alias-label-primary);
      box-shadow: 0 24px 60px rgba(0, 0, 0, 0.28);
    }
    .dsv-modal-head { flex: none; display: flex; align-items: center; gap: 10px; padding: 14px 16px 8px; }
    .dsv-modal-title { flex: 1; min-width: 0; font-size: 14px; font-weight: 600; }
    .dsv-modal-close {
      flex: none; width: 26px; height: 26px; display: grid; place-items: center;
      border: 0; border-radius: 7px; background: transparent;
      color: var(--dsw-alias-label-secondary); font: inherit; font-size: 16px; cursor: pointer;
    }
    .dsv-modal-close:hover { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); }
    .dsv-modal-hint { flex: none; padding: 0 16px 10px; font-size: 11px; line-height: 16px; color: var(--dsw-alias-label-tertiary); }
    .dsv-modal-search {
      flex: none; margin: 0 16px 10px; height: 30px; padding: 0 10px;
      border-radius: 9px; border: 1px solid var(--dsw-alias-border-l2);
      background: transparent; color: var(--dsw-alias-label-primary);
      font: inherit; font-size: 12px; outline: none;
    }
    .dsv-modal-search:focus { border-color: color-mix(in srgb, var(--dsw-static-deepseek-500) 45%, transparent); }
    .dsv-modal-search::placeholder { color: var(--dsw-alias-label-caption); }
    .dsv-modal-body {
      flex: 1; min-height: 0; overflow-y: auto; padding: 0 10px 10px;
      display: flex; flex-direction: column; gap: 2px;
    }
    .dsv-pick-row {
      display: flex; align-items: center; gap: 10px; width: 100%; padding: 8px;
      border: 0; border-radius: 10px; background: transparent; color: inherit;
      font: inherit; text-align: left; cursor: pointer;
    }
    .dsv-pick-row:hover { background: var(--dsw-alias-interactive-bg-hover); }
    .dsv-pick-check {
      flex: none; box-sizing: border-box;
      width: 16px; height: 16px;
      display: grid; place-items: center;
      border: 1.5px solid var(--dsw-alias-border-l2); border-radius: 4px;
      font-size: 11px; line-height: 1; color: #fff; background: transparent;
    }
    .dsv-pick-row[aria-checked="true"] .dsv-pick-check {
      background: var(--dsw-static-deepseek-500); border-color: transparent;
    }
    .dsv-pick-text { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 1px; }
    .dsv-pick-title { font-size: 13px; line-height: 18px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .dsv-pick-sub { font-size: 11px; line-height: 16px; color: var(--dsw-alias-label-tertiary); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .dsv-pick-tag {
      flex: none; padding: 0 6px; border-radius: 999px; font-size: 10px; line-height: 16px;
      color: var(--dsw-static-deepseek-500);
      background: color-mix(in srgb, var(--dsw-static-deepseek-500) 12%, transparent);
    }
    .dsv-pick-empty { padding: 22px 12px; text-align: center; font-size: 12px; color: var(--dsw-alias-label-tertiary); }
    .dsv-modal-foot {
      flex: none; display: flex; align-items: center; gap: 8px;
      padding: 10px 16px 14px; border-top: 1px solid var(--dsw-alias-border-l2);
    }
    .dsv-modal-count { flex: 1; min-width: 0; font-size: 11px; line-height: 16px; color: var(--dsw-alias-label-tertiary); }
    .dsv-modal-btn {
      flex: none; height: 30px; padding: 0 14px; border-radius: 8px;
      border: 1px solid var(--dsw-alias-border-l2); background: transparent;
      color: var(--dsw-alias-label-primary); font: inherit; font-size: 12px; cursor: pointer;
    }
    .dsv-modal-btn:hover { background: var(--dsw-alias-interactive-bg-hover); }
    .dsv-modal-btn.accent { background: var(--dsw-static-deepseek-500); border-color: transparent; color: #fff; }
    .dsv-modal-btn.accent:hover { filter: brightness(1.05); background: var(--dsw-static-deepseek-500); }
    @keyframes dsv-fade-in { from { opacity: 0; } }
    @media (prefers-reduced-motion: reduce) {
      .dsv-launcher-menu, .dsv-modal-backdrop { animation: none; }
    }
    /* ---- 0.6.0 floating windows: a movable/resizable in-app window that
       hosts ONE native conversation. Floats render from the always-mounted
       shell.overlay seat, sit above the split overlay, and are mutually
       exclusive with split panes per session (enter/leave switches modes). ---- */
    .dsv-float-layer {
      position: fixed; inset: 0; z-index: 85; pointer-events: none;
      font-family: var(--dsw-font-family, system-ui, sans-serif);
      color: var(--dsw-alias-label-primary);
    }
    .dsv-float-window {
      position: fixed; display: flex; flex-direction: column;
      box-sizing: border-box;
      min-width: 320px; min-height: 220px; overflow: hidden;
      border: 1px solid var(--dsw-alias-border-l2); border-radius: 14px;
      background: var(--dsw-alias-bg-base);
      box-shadow: 0 18px 48px rgba(15, 23, 42, .22), 0 2px 6px rgba(15, 23, 42, .12);
      pointer-events: auto;
      animation: dsv-float-in .16s ease-out;
      transition: box-shadow .16s ease, border-color .16s ease;
      --dsh-chat-content-width: 748px;
      --dsh-composer-card-max-width: calc(var(--dsh-chat-content-width) + 32px);
      --dsh-composer-side-clearance: 16px;
      --dsh-composer-dock-inset: 8px;
    }
    .dsv-float-window.focused {
      border-color: color-mix(in srgb, var(--dsw-static-deepseek-500) 32%, var(--dsw-alias-border-l2));
      box-shadow: 0 0 0 1px color-mix(in srgb, var(--dsw-static-deepseek-500) 28%, transparent),
        0 22px 56px rgba(15, 23, 42, .26);
    }
    .dsv-float-body { flex: 1; min-height: 0; display: flex; }
    .dsv-float-body > .dsv-pane { flex: 1; min-width: 0; min-height: 0; }
    /* The outer window owns the frame: the re-hosted pane drops its card
       chrome (border/radius/glow) and keeps only its header + content. */
    .dsv-float-window .dsv-pane,
    .dsv-float-window .dsv-pane.focused {
      border: 0; border-radius: 0; box-shadow: none; background: transparent;
    }
    .dsv-float-window .dsv-pane-header { height: 34px; border-top-left-radius: 14px; border-top-right-radius: 14px; }
    .dsv-float-resize { position: absolute; z-index: 2; touch-action: none; }
    .dsv-float-resize-n, .dsv-float-resize-s { left: 12px; right: 12px; height: 6px; cursor: row-resize; }
    .dsv-float-resize-n { top: -3px; }
    .dsv-float-resize-s { bottom: -3px; }
    .dsv-float-resize-e, .dsv-float-resize-w { top: 12px; bottom: 12px; width: 6px; cursor: col-resize; }
    .dsv-float-resize-e { right: -3px; }
    .dsv-float-resize-w { left: -3px; }
    .dsv-float-resize-ne, .dsv-float-resize-nw, .dsv-float-resize-se, .dsv-float-resize-sw { width: 16px; height: 16px; }
    .dsv-float-resize-ne { right: -4px; top: -4px; cursor: nesw-resize; }
    .dsv-float-resize-nw { left: -4px; top: -4px; cursor: nwse-resize; }
    .dsv-float-resize-se { right: -4px; bottom: -4px; cursor: nwse-resize; }
    .dsv-float-resize-sw { left: -4px; bottom: -4px; cursor: nesw-resize; }
    @keyframes dsv-float-in { from { opacity: 0; transform: translateY(6px) scale(.992); } }
    @media (prefers-reduced-motion: reduce) {
      .dsv-float-window { animation: none; transition: none; }
    }
    /* ---- independent window: one conversation fills the surface, rendered
       inside the in-app window frame with its own close / minimize /
       maximize / fullscreen controls. ---- */
    html[data-dsv-standalone] { overflow: hidden; }
    html[data-dsv-standalone] body { overflow: hidden; }
    .dsv-standalone {
      position: fixed; inset: 0; z-index: 1200;
      display: flex; flex-direction: column; min-width: 0; min-height: 0;
      background: var(--dsw-alias-bg-base);
      color: var(--dsw-alias-label-primary);
      font-family: var(--dsw-font-family, system-ui, sans-serif);
      --dsh-chat-content-width: 748px;
      --dsh-composer-card-max-width: calc(var(--dsh-chat-content-width) + 32px);
      --dsh-composer-side-clearance: 16px;
      --dsh-composer-dock-inset: 8px;
    }
    .dsv-standalone > .dsv-pane {
      flex: 1; min-width: 0; min-height: 0;
      border: 0; border-radius: 0; box-shadow: none;
    }

    /* ---- independent window (0.10.0): a first-class in-app window for one
       conversation. DSH exposes no plugin-facing BrowserWindow API, so this
       replaces the old browser window with an application surface. ---- */
    .dsv-app-window-layer {
      position: fixed; inset: 0; z-index: 999;
      display: flex; align-items: center; justify-content: center;
      background: color-mix(in srgb, #000 18%, transparent);
    }
    .dsv-app-window {
      position: relative; overflow: hidden;
      width: min(1120px, calc(100vw - 96px));
      height: min(780px, calc(100vh - 96px));
      min-width: 0; min-height: 0;
      border: 1px solid var(--dsw-alias-border-l2); border-radius: 14px;
      background: var(--dsw-alias-bg-base);
      box-shadow: 0 24px 64px rgba(0, 0, 0, 0.28), 0 4px 12px rgba(0, 0, 0, 0.12);
    }
    .dsv-app-window.maximized {
      width: 100vw; height: 100vh; border: 0; border-radius: 0; box-shadow: none;
    }
    .dsv-app-window .dsv-standalone-embedded {
      position: absolute; inset: 0; z-index: auto;
    }
    .dsv-app-window-chip { left: 16px; right: auto; bottom: 16px; z-index: 1200; }
    .dsv-app-window-chip .dsv-chip-text {
      max-width: 240px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
    }
    html[data-dsv-performance="1"] .dsv-app-window { box-shadow: none; }
    @media (max-width: 900px) {
      .dsv-app-window { width: 100vw; height: 100vh; border: 0; border-radius: 0; }
    }
    .dsv-standalone .dsv-pane-header { height: 40px; }
    /* One title per pane: the pane header owns it. The stock header keeps its
       view tabs and action rows but not its breadcrumb; the slim header's own
       title span is removed in JSX. */
    .dsv-pane nav[class*="_crumbs"] { display: none !important; }
    .dsv-pane .dsv-slim-title { display: none !important; }
    /* The stock conversation header's action cluster deliberately overhangs a
       16px window gutter (margin-right:-16px) to reach the window edge. A split
       pane has no gutter: overflow:hidden clipped the last icon (open right
       sidebar) by ~15px. Pull the corner back inside the pane so every action
       is fully visible — including in a maximized/fullscreen pane. */
    .dsv-pane [class*="_headerCorner"] { margin-right: 0 !important; }
    /* Every pane re-hosts a stock conversation header, and that header injects
       its own "open right sidebar" affordance from the PANE session's sidebar
       store. The right sidebar is one global column driven by the workspace
       toolbar, so the per-pane copy is both redundant and clipped at the pane
       edge (its stock -16px overhang has no window gutter to land in). The
       split toolbar's 右侧栏 button is the single owner. */
    .dsv-pane [data-sidebar-right-expand] { display: none !important; }
    .dsv-minimized-chip { bottom: 18px; right: 18px; cursor: grab; touch-action: none; user-select: none; }
    .dsv-minimized-chip.dragging { cursor: grabbing; opacity: .96; }
    .dsv-minimized-chip .dsv-chip-text { pointer-events: none; }
    .dsv-minimized-grip {
      flex: none; cursor: grab; user-select: none; pointer-events: auto;
      color: var(--dsw-alias-label-tertiary); font-size: 14px; line-height: 1;
      letter-spacing: 1px; padding: 0 2px;
    }
    .dsv-minimized-chip.dragging .dsv-minimized-grip { cursor: grabbing; }
    .dsv-pane-title-edit { cursor: text; }
    .dsv-pane-title-edit:hover { color: var(--dsw-static-deepseek-500); }
    .dsv-pane-title-input {
      box-sizing: border-box;
      flex: 0 1 170px; width: 170px; min-width: 80px; max-width: 170px; height: 20px; padding: 0 5px;
      border: 1px solid var(--dsw-static-deepseek-500); border-radius: 5px;
      background: var(--dsw-alias-bg-base); color: var(--dsw-alias-label-primary);
      font: 12px/1.2 inherit; font-family: inherit; outline: none;
    }
    .dsv-body { flex: 1; min-height: 0; display: flex; gap: 10px; padding: 10px; }

    .dsv-rail {
      flex: none; width: 232px; min-height: 0; display: flex; flex-direction: column;
      border: 1px solid var(--dsw-alias-border-l2); border-radius: 14px;
      background: var(--dsw-alias-bg-layer-1, transparent); overflow: hidden;
    }
    .dsv-rail-search {
      flex: none; margin: 10px 10px 6px; height: 30px; border-radius: 10px;
      border: 1px solid var(--dsw-alias-border-l2); background: transparent;
      color: var(--dsw-alias-label-primary); padding: 0 10px; font-size: 13px;
      font-family: inherit; outline: none;
    }
    .dsv-rail-search:focus { border-color: color-mix(in srgb, var(--dsw-static-deepseek-500) 45%, transparent); }
    .dsv-rail-search::placeholder { color: var(--dsw-alias-label-caption); }
    .dsv-rail-list { flex: 1; min-height: 0; overflow-y: auto; padding: 4px 6px 10px; display: flex; flex-direction: column; gap: 2px; }
    .dsv-rail-item {
      display: flex; align-items: center; gap: 8px; padding: 7px 8px;
      border-radius: 10px; cursor: grab; border: none; background: transparent;
      color: inherit; text-align: left; font-family: inherit; width: 100%;
    }
    .dsv-rail-item:hover { background: var(--dsw-alias-interactive-bg-hover); }
    .dsv-rail-item:active { cursor: grabbing; }
    .dsv-rail-item-text { min-width: 0; display: flex; flex-direction: column; gap: 1px; flex: 1; }
    .dsv-rail-item-title { font-size: 13px; line-height: 18px; color: var(--dsw-alias-label-primary); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .dsv-rail-item-sub { font-size: 11px; line-height: 16px; color: var(--dsw-alias-label-tertiary); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .dsv-rail-dot { flex: none; width: 7px; height: 7px; border-radius: 50%; background: var(--dsw-alias-border-l3, var(--dsw-alias-border-l2)); }
    .dsv-rail-dot.running { background: var(--dsw-static-deepseek-500); animation: dsv-pulse 1.6s ease-in-out infinite; }
    .dsv-rail-dot.open { background: color-mix(in srgb, var(--dsw-static-deepseek-500) 55%, var(--dsw-alias-label-tertiary)); }
    @keyframes dsv-pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.45; } }
    .dsv-rail-empty { padding: 18px 14px; color: var(--dsw-alias-label-tertiary); font-size: 12px; line-height: 18px; text-align: center; }

    .dsv-canvas { flex: 1; min-width: 0; min-height: 0; position: relative; display: flex; }
    .dsv-split { display: flex; min-width: 0; min-height: 0; flex: 1; }
    .dsv-split[data-dir="h"] { flex-direction: row; }
    .dsv-split[data-dir="v"] { flex-direction: column; }
    .dsv-pane-wrap, .dsv-split-wrap { display: flex; min-width: 0; min-height: 0; }
    .dsv-pane-wrap > .dsv-pane { flex: 1; }
    .dsv-split-wrap > .dsv-split { flex: 1; }

    .dsv-divider { flex: none; position: relative; z-index: 3; touch-action: none; }
    .dsv-split[data-dir="h"] .dsv-divider { width: 10px; cursor: col-resize; }
    .dsv-split[data-dir="v"] .dsv-divider { height: 10px; cursor: row-resize; }
    .dsv-divider::after {
      content: ""; position: absolute; border-radius: 999px;
      background: transparent; transition: background .12s ease;
    }
    .dsv-split[data-dir="h"] .dsv-divider::after { top: 20%; bottom: 20%; left: 3px; width: 4px; }
    .dsv-split[data-dir="v"] .dsv-divider::after { left: 20%; right: 20%; top: 3px; height: 4px; }
    .dsv-divider:hover::after, .dsv-divider.active::after {
      background: color-mix(in srgb, var(--dsw-static-deepseek-500) 40%, transparent);
    }

    .dsv-pane {
      position: relative; display: flex; flex-direction: column;
      min-width: 0; min-height: 0; overflow: hidden;
      border: 1px solid var(--dsw-alias-border-l2); border-radius: 14px;
      background: var(--dsw-alias-bg-base);
      box-shadow: 0 1px 2px rgba(0, 0, 0, 0.04);
      transition: box-shadow .18s ease, border-color .18s ease, opacity .15s ease, transform .15s ease;
    }
    .dsv-pane.dsv-pane-closing { opacity: 0; transform: scale(.986); pointer-events: none; }
    /* Split geometry animates when panes are added/closed. Divider drags hand
       the browser a fresh ratio on every pointermove, so transitions are cut
       while a divider is active (otherwise the pane would lag the pointer). */
    .dsv-pane-wrap, .dsv-split-wrap { transition: width .18s ease, height .18s ease; }
    .dsv-canvas:has(.dsv-divider.active) .dsv-pane-wrap,
    .dsv-canvas:has(.dsv-divider.active) .dsv-split-wrap { transition: none; }
    .dsv-pane-wrap { animation: dsv-fade-in .18s ease-out; }
    @keyframes dsv-fade-in { from { opacity: 0; } }
    @keyframes dsv-overlay-in { from { opacity: 0; } }
    @keyframes dsv-preview-in { from { opacity: 0; } }
    @media (prefers-reduced-motion: reduce) {
      .dsv-pane-wrap, .dsv-split-wrap { transition: none; animation: none; }
      .dsv-pane, .dsv-overlay, .dsv-drag-preview { transition: none !important; animation: none !important; }
    }
    /* Light & shadow focus: a thin luminous rim over a modest ambient drop —
       elevation, not a selection rectangle. Deliberately TWO shadow layers
       (1px rim + 12px drop): the old four-layer stack (36px blur + 30px glow)
       read heavy and multiplied GPU compositing cost per focused pane during
       streaming. Single-pane mode never lights up (see the .flush gate below). */
    .dsv-pane.focused {
      border-color: color-mix(in srgb, var(--dsw-static-deepseek-500) 24%, var(--dsw-alias-border-l2));
      box-shadow:
        0 0 0 1px color-mix(in srgb, var(--dsw-static-deepseek-500) 22%, transparent),
        0 4px 16px rgba(15, 23, 42, 0.14);
    }
    .dsv-body.flush .dsv-pane.focused {
      border-color: var(--dsw-alias-border-l2);
      box-shadow: 0 1px 2px rgba(0, 0, 0, 0.04);
    }
    @media (prefers-reduced-motion: reduce) {
      .dsv-pane { transition: none; }
    }
    /* A lone pane loses the card chrome entirely: it reads as the stock view. */
    .dsv-pane.bare { border: none; border-radius: 0; box-shadow: none; }
    .dsv-body.flush { padding: 0; gap: 0; }
    .dsv-pane-header {
      flex: none; height: 36px; display: flex; align-items: center; gap: 8px;
      padding: 0 4px 0 12px; border-bottom: 1px solid var(--dsw-alias-border-l2);
      cursor: grab; user-select: none;
      /* The stock conversation stays mounted behind this overlay and its header
         (class *__header) declares an Electron window-drag region
         (-webkit-app-region: drag) over the top of the column. Native drag
         regions swallow clicks BEFORE the DOM, so whenever a covered stock
         conversation exists — i.e. after restoring a split that was minimized to
         a conversation — our pane header buttons were click-dead. A no-drag
         region on our own header subtracts that area again. */
      -webkit-app-region: no-drag;
    }
    .dsv-pane-header:active { cursor: grabbing; }
    /* Slim header for narrow panes: one 30px row instead of the tall stock
       header stack (breadcrumb + tabs + actions). */
    .dsv-slim-header {
      flex: none; height: 30px; display: flex; align-items: center; gap: 8px;
      padding: 0 6px 0 12px; border-bottom: 1px solid var(--dsw-alias-border-l2);
      min-width: 0;
    }
    .dsv-slim-title {
      font-size: 12px; font-weight: 600; color: var(--dsw-alias-label-primary);
      white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
      min-width: 0; flex: 0 1 auto;
      max-width: 40%; cursor: grab; user-select: none;
    }
    .dsv-slim-title:active { cursor: grabbing; }
    .dsv-slim-tabs { display: flex; align-items: center; gap: 2px; margin-left: auto; flex: none; }
    /* Re-hosted conversation.session.header.actions (agent-team trigger,
       agent-preset label, cost-meter statistics) for narrow panes. It is a
       container context on purpose: the entries' own CSS collapses their
       labels via @container (width<=480px) — the stock header provides the
       same context, so the entries behave identically here. */
    .dsv-slim-actions {
      display: flex; align-items: center; gap: 2px; flex: none; min-width: 0;
      max-width: 58%; overflow: hidden; justify-content: flex-end;
      margin-left: auto; container-type: inline-size;
    }
    .dsv-slim-header[data-actions] .dsv-slim-tabs { margin-left: 0; }
    .dsv-slim-tab {
      border: none; background: transparent; cursor: pointer; height: 22px;
      padding: 0 8px; border-radius: 6px; font-size: 11.5px; line-height: 22px;
      color: var(--dsw-alias-label-secondary); font-family: inherit; white-space: nowrap;
    }
    .dsv-slim-tab:hover { background: color-mix(in srgb, var(--dsw-alias-label-primary) 8%, transparent); }
    .dsv-slim-tab.active {
      background: color-mix(in srgb, var(--dsw-static-deepseek-500) 14%, transparent);
      color: var(--dsw-static-deepseek-500); font-weight: 600;
    }
    /* TUI composer: a terminal-grade single line wired to the real input
       machine — for short (vertically split) panes. */
    /* the TUI line rides the SAME measured card geometry as the full-mode
       composer (PaneFrame's --dsv-card-* vars) so Alt+T never moves the
       input's edges — the toggle and the send key keep their positions.
       Center alignment puts the prompt arrow, the text line, the send key
       and the toggle on ONE vertical midline between the box's edges. */
    /* the block owns the TUI frame (edges + measured card geometry) so the
       queued-messages line and the input line read as ONE terminal surface;
       with no queue the block renders only the input line — pixel-identical
       to the pre-queue layout. */
    .dsv-tui-block {
      flex: none;
      width: var(--dsv-card-w, calc(100% - 32px));
      max-width: calc(var(--dsh-chat-content-width) + 32px);
      /* auto margins CENTER the line when no card box has been measured. The
         stock card is centred in its own root (.uV2eYG_root sets
         align-items: center; the card itself is width: 100% with
         max-width: var(--dsh-composer-card-max-width)), so a fixed 16px left
         fallback pinned the line to the LEFT of a wide pane — combined with the
         780px cap it read as "the TUI line sits on the left instead of
         centred". A measured box still wins: both vars are published together,
         and an explicit value beats auto. (No backticks in this comment — it
         lives inside a template literal.) */
      margin: 0 var(--dsv-card-right-inset, auto) 0 var(--dsv-card-left, auto);
      border-top: 1px solid var(--dsw-alias-border-l2);
      background: var(--dsw-alias-bg-base);
    }
    .dsv-tui {
      flex: none; display: flex; align-items: center; gap: 6px;
      /* 14px left = the stock composer card's own text inset (the native
         editor carries padding-left:14px inside the card), so Alt+T keeps the
         line start on the same vertical as the full composer's text; 12px
         right keeps the send key on its previous band. */
      padding: 6px 12px 6px 14px;
      font-family: var(--dsw-font-family, system-ui, sans-serif);
      /* the composer card's type scale, not the bare pane's inherited 16px */
      font-size: var(--dsv-composer-font-size, 14px);
      line-height: var(--dsv-composer-line-height, 24px);
    }
    /* queued-messages badge: one dim monospace line under the block's top
       rule — terminal-adjacent, no card chrome. Count in brand color, first
       queued message as a truncated preview, full list in the tooltip. */
    .dsv-tui-queue {
      display: flex; align-items: baseline; gap: 6px;
      min-width: 0; padding: 5px 12px 0;
      font-family: ui-monospace, SFMono-Regular, Consolas, "Courier New", monospace;
      font-size: 11px; line-height: 15px;
      color: var(--dsw-alias-label-tertiary);
      white-space: nowrap; user-select: none;
    }
    .dsv-tui-queue-glyph, .dsv-tui-queue-count {
      flex: none; color: var(--dsw-static-deepseek-500); font-weight: 700;
    }
    .dsv-tui-queue-preview {
      min-width: 0; overflow: hidden; text-overflow: ellipsis; opacity: .9;
      border-left: 1px solid var(--dsw-alias-border-l2); padding-left: 7px;
    }
    .dsv-tui-attach {
      flex: none; width: calc(100% - 32px); max-width: calc(var(--dsh-chat-content-width) + 32px);
      margin: 0 auto;
    }
    .dsv-tui-prompt {
      color: var(--dsw-static-deepseek-500); font-weight: 700; user-select: none;
      display: flex; align-items: center;
    }
    .dsv-tui-input {
      flex: 1; min-width: 0; resize: none; border: none; outline: none; background: transparent;
      color: var(--dsw-alias-label-primary);
      /* native caret token (InputBar.module.css), not a brand colour guess */
      caret-color: var(--dsw-alias-state-business-primary);
      font-family: var(--dsw-font-family, system-ui, sans-serif);
      /* the composer card's own type scale — a textarea does NOT inherit the
         row's font, so this has to be explicit or the terminal line renders
         at the pane's 16px/normal and visibly larger than the chat */
      font-size: var(--dsv-composer-font-size, 14px);
      line-height: var(--dsv-composer-line-height, 24px);
      /* border-box is REQUIRED for the centered first line: the auto-grow
         effect sets height = scrollHeight, and scrollHeight already includes
         this 4px+4px padding — under the UA-default content-box that height
         grows the box another 8px past the text, leaving dead space at the
         bottom so the glyphs ride high of the TUI band's midline (the flex
         row still centers the box itself, so buttons stayed centered while
         the text did not). border-box makes the box exactly hug the text
         (native editor: padding 4px 8px 0 14px, min-height 36px). */
      box-sizing: border-box;
      padding: 4px 0;
      max-height: 96px;
    }
    .dsv-tui-btn {
      flex: none; border: none; background: transparent; cursor: pointer;
      color: var(--dsw-alias-label-secondary); display: grid; place-items: center;
      height: 26px; width: 26px; border-radius: 6px; padding: 0;
      /* bottom 0 puts the button's band exactly on the pinned toggle's
         band (the row's 7px bottom padding doubles as the toggle offset) */
      margin-bottom: 0;
    }
    .dsv-tui-btn:hover { background: color-mix(in srgb, var(--dsw-alias-label-primary) 8%, transparent); }
    .dsv-tui-btn:disabled { opacity: 0.4; cursor: default; }
    /* one-line dock: a fixed text area mirroring the chat box geometry.
       DockLine pins margin-left/width inline from the LIVE composer box
       (wrapper-anchored via useComposerAlignedRow): the left edge lands on
       the card's left border + 4px buffer, and the right edge 60px short of
       the card's right — 24px+ clear of the pinned toggle. Nothing is ever
       hidden — overflowing cells are revealed by dragging the row. */
    .dsv-dock-line {
      display: flex; align-items: center; min-width: 0;
      margin: 5px 0 0 4px;
      padding: 2px 0;
      border: 1px solid transparent; border-radius: 12px;
      background: var(--dsw-alias-bg-base);
      overflow: hidden; user-select: none; cursor: default;
    }
    /* the native stats root centers itself with 32px side padding for the
       stock layout — inside a dock cell the row owns the geometry, so the
       cell starts flush and the row's buffers decide the edges */
    .dsv-dock-cell > * { max-width: none !important; margin: 0 !important; padding-left: 0 !important; padding-right: 0 !important; text-align: left !important; }
    /* queue strip: the native merge-into-card design. The stock QueueDock
       panel styles itself (radius 12 12 0 0, hairline border top/left/right,
       no bottom) and only needs the card's measured width plus the native
       bottom tuck. */
    .dsv-queue-strip {
      flex: none;
      /* Native geometry, straight from QueueDock.module.css: the dock is
         card − 2×side-clearance(16) − 2×dock-inset(8) = card − 48px wide and
         carries padding 0 8px, so the PANEL inside is card − 64px. The
         earlier card − 16px guess made the queued-message block ~32px wider
         than the input card it merges into (and at wide panes the stock card
         is capped at 780px, so the overhang was much larger than that). */
      box-sizing: border-box;
      width: calc(var(--dsv-card-w, calc(100% - 32px)) - 48px);
      max-width: 100%;
      margin: 0 auto;
      padding: 0 8px;
      min-width: 0;
    }
    /* Native vertical rhythm: the stock dock lives in .composerStack, which
       sets --dsh-composer-stack-gap:6px and gap:6px, and the dock carries
       margin-bottom: calc(0px - stack-gap - 3px) = -9px — so the card overlaps
       the panel's bottom by exactly 3px and its rounded top corners cover that
       edge. The pane's column has no gap, so the net -3px rides the strip.
       :not(:empty) is load-bearing: the wrapper div exists even when QueueDock
       renders nothing, and an unconditional negative margin would lift the
       whole composer card off its stock position while the queue is empty.
       (The old -15px hid the bottom of the 28px edit/remove/steer buttons.) */
    .dsv-queue-strip:not(:empty) { margin-bottom: -3px; }
    .dsv-queue-strip > * {
      width: 100% !important;
      max-width: none !important;
      margin: 0 !important;
    }
    .dsv-input-dock {
      min-width: 0;
      /* exact card box via the sticky measured vars */
      margin-left: var(--dsv-card-left, 16px);
      width: var(--dsv-card-w, calc(100% - 32px));
    }
    /* Reserve a stable band under the composer card for the pinned TUI
       toggle. Without it the band is only the composer container's ~10px
       bottom padding, so the 26px toggle (centered in that band) rides up
       into the card's bottom-right corner — straight over the send key.
       Dock lines (stats, queue) widen the band when present, which is why
       the overlap appeared and disappeared with the stats line. 22px plus
       the stock padding keeps the toggle fully below the card whether or
       not a dock line renders, so its position stops depending on them. */
    .dsv-pane [data-dsv-composer-card] { margin-bottom: 22px; }
    /* Composer-anchored floating overlays (prompt-history browse pill,
       slash/mention menus, model popovers) belong to the pane's own input.
       Each pane mounts its own overlay slot, so after focus moves the old
       pane kept painting its pill above a composer the user was no longer
       typing in — with several panes that read as a hint "in the wrong
       place". Hidden (not unmounted) while the pane is inactive, so a
       plugin's browse state survives a focus round-trip. */
    .dsv-pane:not([data-dsv-composer-active]) [data-composer-overlay] { visibility: hidden; }
    /* queue dock (card−48/764) and todo panel (card−64/748) carry different
       stock width formulas — neutralize them so every strip spans the strip
       zone (= the measured chat box) edge to edge; vertical margins survive
       so the queue panel keeps its merge-into-card rhythm */
    .dsv-input-dock > * {
      width: 100% !important;
      max-width: none !important;
      margin-left: 0 !important;
      margin-right: 0 !important;
      padding-left: 0 !important;
      padding-right: 0 !important;
    }
    /* programmatic transcript focus is silent — the UA focus ring here is
       just a white rectangle around the chat area (Alt+Shift+Arrow used to
       leave one behind; the chord now targets the input, and the Esc path
       keeps its silent focus too) */
    .dsv-silent-focus:focus, .dsv-silent-focus:focus-visible { outline: none !important; }
    .dsv-dock-line.overflown { cursor: grab; }
    .dsv-dock-line.dragging { cursor: grabbing; }
    .dsv-dock-inner { display: flex; align-items: center; gap: 12px; flex: none; width: max-content; }
    .dsv-dock-cell { flex: none; white-space: nowrap; }
    /* pinned composer-mode button: absolute bottom-right of the pane, so its
       position is pixel-identical in full and TUI modes — repeated clicks
       never require moving the cursor. */
    .dsv-mode-btn {
      position: absolute; bottom: 4px; z-index: 6;
      width: 26px; height: 26px; border-radius: 8px; padding: 0;
      border: 1px solid var(--dsw-alias-border-l2);
      background: var(--dsw-alias-bg-base); color: var(--dsw-alias-label-secondary);
      display: grid; place-items: center; cursor: pointer;
      box-shadow: 0 1px 4px rgba(0, 0, 0, 0.12);
      transition: color .15s ease, border-color .15s ease, box-shadow .15s ease;
    }
    .dsv-mode-btn:hover {
      color: var(--dsw-static-deepseek-500);
      border-color: color-mix(in srgb, var(--dsw-static-deepseek-500) 40%, var(--dsw-alias-border-l2));
      box-shadow: 0 0 10px color-mix(in srgb, var(--dsw-static-deepseek-500) 25%, transparent);
    }
    /* inline variant: a flex child of the TUI line (no absolute positioning,
       so it can never overlap the send key) */
    .dsv-mode-btn.inline { position: static; }
    /* Fixed title slot: equal panes align their titles (and the cwd after
       them) on the same column. The slot can shrink on a narrow pane, but it
       never hugs the text, so short titles no longer leave a ragged row. */
    .dsv-pane-title {
      flex: 0 1 170px; width: 170px; max-width: 170px; min-width: 0;
      display: flex; align-items: center; overflow: hidden;
    }
    /* The rename target stays content-width INSIDE the slot: blank space
       after a short title still starts a drag, never a rename. */
    .dsv-pane-title-text {
      display: block; min-width: 0; max-width: 100%;
      font-size: 13px; font-weight: 500; line-height: 18px;
      color: var(--dsw-alias-label-primary); white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
    }
    /* Stale-session warning: the host says this pane's session window is not
       open, so the pane cannot follow new output. A quiet amber glyph that
       reloads the pane when clicked (the recovery is the ⟳ control, not an
       error dialog). */
    .dsv-pane-warn {
      flex: none; display: inline-flex; align-items: center; justify-content: center;
      width: 18px; height: 18px; margin-right: 4px; padding: 0;
      border: none; border-radius: 6px; cursor: pointer;
      background: var(--dsw-alias-state-warn-tertiary, rgba(217, 145, 22, .16));
      color: var(--dsw-alias-state-warn-primary, #b26a00);
      font-size: 12px; line-height: 18px;
      -webkit-app-region: no-drag;
    }
    .dsv-pane-warn:hover { background: var(--dsw-alias-state-warn-secondary, rgba(217, 145, 22, .26)); }
    .dsv-pane-warn:focus-visible { outline: 2px solid var(--dsw-alias-state-business-primary, #4d6bfe); outline-offset: 1px; }
    /* Narrow panes can host the stock composer-chain takeovers (plan review,
       question / approval cards) because every pane re-hosts the real input
       chain. Those cards are designed for the full conversation column and keep
       their verdict buttons on one rigid row, which OVERFLOWS and clips the
       primary action as soon as a pane is ~260px wide (two-column split with a
       preview open). Let the footer and its action row wrap, and align the card
       with the pane's own composer inset instead of the stock 32px band. */
    .dsv-pane [data-plan-review-key],
    .dsv-pane [data-question-key] {
      padding-left: calc(var(--dsh-composer-side-clearance, 16px) + 4px);
      padding-right: calc(var(--dsh-composer-side-clearance, 16px) + 4px);
    }
    .dsv-pane [data-plan-review-key] > section,
    .dsv-pane [data-question-key] > section { max-width: 100%; }
    .dsv-pane [data-plan-review-key] > section > div:last-child {
      flex-wrap: wrap; row-gap: 6px;
    }
    .dsv-pane [data-plan-review-key] > section > div:last-child > div:last-child {
      flex-wrap: wrap; justify-content: flex-end; row-gap: 6px;
    }
    /* The plan strip's "view full text" link and its title must be able to
       shrink (a 260px pane truncated them into a hard clip before). */
    .dsv-pane [data-plan-review-key] > section > div:first-child { min-width: 0; }
    .dsv-pane [data-plan-review-key] > section > div:first-child > div { min-width: 0; }
    .dsv-pane [data-plan-review-key] > section > div:nth-child(2) { min-width: 0; }
    .dsv-pane.dsv-compact .dsv-pane-title { flex: 1 1 auto; width: auto; max-width: none; }
    .dsv-pane.dsv-compact .dsv-pane-cwd { display: none; }
    /* The blank stretch between the title and the action cluster is a drag
       handle, not part of the rename target. pointer-events:none lets the
       header itself receive the drag. */
    .dsv-pane-header-spacer {
      flex: 1 1 auto; min-width: 8px; align-self: stretch;
      pointer-events: none; user-select: none;
    }
    .dsv-pane-menu {
      position: absolute; top: 36px; right: 6px; z-index: 25;
      min-width: 156px; padding: 4px; display: flex; flex-direction: column; gap: 1px;
      border: 1px solid var(--dsw-alias-border-l2); border-radius: 10px;
      background: var(--dsw-alias-bg-layer-1, var(--dsw-alias-bg-base));
      box-shadow: 0 10px 30px rgba(15, 23, 42, .18);
      animation: dsv-fade-in .12s ease-out;
    }
    .dsv-pane-menu-item {
      display: flex; align-items: center; gap: 8px;
      height: 28px; padding: 0 8px; border: 0; border-radius: 6px;
      background: transparent; color: var(--dsw-alias-label-primary);
      font: 12px/1 inherit; font-family: inherit; text-align: left; cursor: pointer;
    }
    .dsv-pane-menu-item:hover { background: var(--dsw-alias-interactive-bg-hover); }
    .dsv-pane-menu-item.danger { color: #e5484d; }
    .dsv-pane-menu-item.danger:hover { background: color-mix(in srgb, #e5484d 12%, transparent); }
    /* Fallback row for the stock "⋯" session menu on a host that does not
       export the primitives' MenuItemButton (the normal path uses it). */
    .dsv-session-menu-row {
      display: flex; align-items: center; gap: 8px; width: 100%;
      height: 28px; padding: 0 8px; border: 0; border-radius: 6px;
      background: transparent; color: var(--dsw-alias-label-primary);
      font: 12px/1 inherit; font-family: inherit; text-align: left; cursor: pointer;
    }
    .dsv-session-menu-row:hover { background: var(--dsw-alias-interactive-bg-hover); }
    .dsv-session-menu-row:disabled { opacity: .5; cursor: default; }
    .dsv-pane-cwd {
      flex: 0 1 auto; min-width: 0; max-width: 130px; font-size: 11px; line-height: 16px;
      color: var(--dsw-alias-label-tertiary); white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
    }
    .dsv-pane-running { flex: none; width: 7px; height: 7px; border-radius: 50%; background: var(--dsw-static-deepseek-500); animation: dsv-pulse 1.6s ease-in-out infinite; }
    /* Idle panes keep the dot's slot so titles start on the same column. */
    .dsv-pane-running.idle { background: transparent; animation: none; }
    .dsv-pane-btn {
      flex: none; width: 26px; height: 26px; display: grid; place-items: center;
      border: none; border-radius: 8px; background: transparent; cursor: pointer;
      color: var(--dsw-alias-label-secondary); padding: 0;
    }
    .dsv-pane-btn:hover { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); }
    /* Close is a destructive action: tinted at rest so it reads as the
       close control at a glance, not just another ghost icon. */
    .dsv-pane-btn-close {
      color: #e5484d;
      background: color-mix(in srgb, #e5484d 12%, transparent);
      /* an inset ring, not a border: the 26px hit box of every action button
         stays identical, so the header cluster never shifts */
      box-shadow: inset 0 0 0 1px color-mix(in srgb, #e5484d 30%, transparent);
      border-radius: 8px;
    }
    .dsv-pane-btn-close:hover {
      color: #fff; background: #e5484d;
      box-shadow: inset 0 0 0 1px #e5484d;
    }
    .dsv-pane-btn-close svg { display: block; }

    .dsv-drop-ghost {
      position: absolute; z-index: 6; pointer-events: none;
      border-radius: 12px; display: flex; align-items: center; justify-content: center;
      background: color-mix(in srgb, var(--dsw-static-deepseek-500) 13%, transparent);
      border: 1.5px dashed color-mix(in srgb, var(--dsw-static-deepseek-500) 65%, transparent);
      transition: all 60ms ease;
    }
    .dsv-drop-label {
      font-size: 12px; line-height: 18px; font-weight: 500;
      color: var(--dsw-static-deepseek-500); background: var(--dsw-alias-bg-base);
      border: 1px solid color-mix(in srgb, var(--dsw-static-deepseek-500) 45%, transparent);
      border-radius: 999px; padding: 2px 10px; white-space: nowrap;
    }
    /* fixed-position variant for the inactive-mode drag bridge (ghost floats
       over the conversation column before any pane exists); inline styles
       carry the pixel box, this only lifts it above the stock chrome */
    .dsv-drop-ghost[data-dsv-fixed] { z-index: 90; }

    /* Live pane reflow (dragging a pane by its header). The wrappers are
       absolutely placed from the split tree for the duration of the drag, so
       the preview can close the dragged pane's slot and open a hole at the
       destination without rebuilding (and remounting) the React tree. The
       split containers become display:contents so the leaf wrappers resolve
       their containing block against the canvas; dividers are hidden. */
    .dsv-canvas.dsv-reflowing .dsv-split-wrap,
    .dsv-canvas.dsv-reflowing .dsv-split { display: contents; }
    .dsv-canvas.dsv-reflowing .dsv-divider { display: none; }
    /* The drag preview is geometry-only, so it must NOT transition the
       pane boxes while the pointer moves. A 180ms width/height transition
       laid out every re-hosted transcript on every frame (the jank users
       felt when dragging a conversation window around), and the pane-local
       ResizeObservers re-rendered each pane in the same rhythm. Live drags
       therefore snap; only the animate-back path opts into the transition
       through .dsv-reflow-settling. */
    .dsv-canvas.dsv-reflowing .dsv-pane-wrap {
      position: absolute !important;
      left: var(--dsv-rl, 0px) !important;
      top: var(--dsv-rt, 0px) !important;
      width: var(--dsv-rw, 0px) !important;
      height: var(--dsv-rh, 0px) !important;
      z-index: 1;
      will-change: auto;
      transition: opacity .12s ease;
    }
    .dsv-canvas.dsv-reflowing.dsv-reflow-settling .dsv-pane-wrap {
      will-change: left, top, width, height;
      transition:
        left .18s cubic-bezier(.22, .61, .36, 1),
        top .18s cubic-bezier(.22, .61, .36, 1),
        width .18s cubic-bezier(.22, .61, .36, 1),
        height .18s cubic-bezier(.22, .61, .36, 1),
        opacity .12s ease;
    }
    .dsv-canvas.dsv-reflowing .dsv-pane-wrap[data-dsv-source] {
      z-index: 0; opacity: 0 !important; pointer-events: none;
    }
    /* The hole is the exact box the drop will fill. It lives on <body> so a
       React commit inside the canvas can never reclaim the node. */
    .dsv-reflow-hole {
      /* Above every stock chrome layer: the stock composer + desktop pet
         are fixed overlays that otherwise paint through an empty slot. */
      position: fixed; z-index: 9998; pointer-events: none;
      left: var(--dsv-rl, 0px); top: var(--dsv-rt, 0px);
      width: var(--dsv-rw, 0px); height: var(--dsv-rh, 0px);
      box-sizing: border-box; border-radius: 14px;
      display: flex; align-items: center; justify-content: center;
      /* Opaque: the stock conversation is still mounted underneath the
         split overlay, and an empty slot must not show it through. */
      background: color-mix(in srgb, var(--dsw-static-deepseek-500) 6%, var(--dsw-alias-bg-base));
      border: 1.5px dashed color-mix(in srgb, var(--dsw-static-deepseek-500) 55%, transparent);
      box-shadow: inset 0 1px 3px rgba(15, 23, 42, 0.04);
      animation: dsv-hole-in .16s ease-out;
      transition:
        left .18s cubic-bezier(.22, .61, .36, 1),
        top .18s cubic-bezier(.22, .61, .36, 1),
        width .18s cubic-bezier(.22, .61, .36, 1),
        height .18s cubic-bezier(.22, .61, .36, 1),
        opacity .12s ease;
    }
    .dsv-reflow-hole[hidden] { display: none; }
    /* External (sidebar → split) hole: names the conversation that will land
       here, so the preview reads as the post-drop pane, not an empty slot. */
    .dsv-ext-hole { flex-direction: column; gap: 4px; padding: 10px; text-align: center; }
    .dsv-hole-title {
      max-width: 92%; font-size: 13px; font-weight: 600; line-height: 18px;
      color: var(--dsw-alias-label-primary);
      white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
    }
    .dsv-hole-sub { font-size: 11px; line-height: 16px; color: var(--dsw-alias-label-tertiary); }
    /* A TOC grip that belongs to the hidden stock conversation, to a
       non-pane view, or to a duplicate pane copy (see tocGripSync). */
    .dsv-toc-hidden { display: none !important; }
    /* While a pane/external drop preview lays the panes out, the grips would
       float over the hole at their old (pre-preview) stops; hide them until
       the layout settles and tocGripSync re-places them. */
    body.dsv-layout-previewing .dsh-ph-toc-grip { display: none !important; }
    @keyframes dsv-hole-in { from { opacity: 0; } }
    @media (prefers-reduced-motion: reduce) {
      .dsv-canvas.dsv-reflowing .dsv-pane-wrap,
      .dsv-canvas.dsv-reflowing.dsv-reflow-settling .dsv-pane-wrap,
      .dsv-reflow-hole { transition: none !important; animation: none !important; }
    }

    /* Virtual window that follows the pointer during a conversation drag. It
       replaces the browser's opaque drag snapshot (setDragImage uses a 1x1
       transparent canvas) so the gesture reads as "carrying a window". */
    .dsv-drag-preview {
      position: fixed; left: 0; top: 0; z-index: 9999; pointer-events: none;
      width: 224px; border-radius: 10px; overflow: hidden;
      animation: dsv-preview-in .12s ease-out;
      background: var(--dsw-alias-bg-layer-1, var(--dsw-alias-bg-base));
      border: .5px solid var(--dsw-alias-border-l2);
      box-shadow: 0 14px 36px rgba(15, 23, 42, .22), 0 2px 6px rgba(15, 23, 42, .12);
      opacity: .96; will-change: transform; user-select: none;
      contain: strict; backface-visibility: hidden;
      font-family: inherit; color: var(--dsw-alias-label-primary);
      transform: translate3d(-9999px, -9999px, 0);
    }
    /* A cloned conversation can carry hundreds of running animations,
       backdrop filters and shadows; none of them need to repaint inside a
       moving miniature. Killing them keeps the drag at compositor speed. */
    .dsv-drag-preview-clone,
    .dsv-drag-preview-clone * {
      animation: none !important;
      transition: none !important;
      backdrop-filter: none !important;
      -webkit-backdrop-filter: none !important;
      box-shadow: none !important;
      text-shadow: none !important;
      filter: none !important;
    }
    .dsv-drag-preview-bar {
      display: flex; align-items: center; gap: 6px; height: 26px;
      padding: 0 9px; background: var(--dsw-alias-bg-layer-2, transparent);
      border-bottom: .5px solid var(--dsw-alias-border-l2);
    }
    .dsv-drag-preview-dot { flex: none; width: 7px; height: 7px; border-radius: 50%; }
    .dsv-drag-preview-dot.r { background: #ff5f57; }
    .dsv-drag-preview-dot.y { background: #febc2e; }
    .dsv-drag-preview-dot.g { background: #28c840; }
    .dsv-drag-preview-title {
      flex: 1; min-width: 0; margin-left: 4px;
      font-size: 11.5px; line-height: 16px; font-weight: 500;
      white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
    }
    .dsv-drag-preview-body {
      padding: 7px 10px 8px; font-size: 11px; line-height: 16px;
      color: var(--dsw-alias-label-tertiary);
      white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
    }

    /* Same-conversation drop guard: a red wash over the pane that cannot take
       the dragged conversation. pointer-events:none keeps HTML5 drag events
       flowing so the wash clears as soon as the pointer leaves. */
    .dsv-pane-invalid[data-dsv-fixed] { position: fixed; inset: auto; z-index: 92; }
    .dsv-drag-preview.leaving { opacity: 0; transition: opacity .12s ease; }
    .dsv-drag-preview.dsv-drag-preview-thumb {
      width: auto; border-radius: 12px;
      background: var(--dsw-alias-bg-base);
      border: 1px solid var(--dsw-alias-border-l3, var(--dsw-alias-border-l2));
      box-shadow: 0 18px 44px rgba(15, 23, 42, .26), 0 2px 8px rgba(15, 23, 42, .12);
    }
    /* Lightweight live-text miniature: the real header/title, the visible
       transcript text and a composer strip. A full DOM clone of a long
       conversation cost ~1.7s to rasterise on the first drag frame, so this is
       the default; the full clone remains behind __DSV_REAL_THUMB. */
    .dsv-preview-mini {
      position: absolute; inset: 0; display: flex; flex-direction: column;
      overflow: hidden; background: var(--dsw-alias-bg-base);
      color: var(--dsw-alias-label-primary); font-family: inherit;
    }
    .dsv-preview-mini-head {
      flex: none; height: 13px; display: flex; align-items: center; gap: 2.5px;
      padding: 0 4px; border-bottom: .5px solid var(--dsw-alias-border-l2);
      background: var(--dsw-alias-bg-layer-1, transparent);
    }
    .dsv-preview-mini-dot { flex: none; width: 3px; height: 3px; border-radius: 50%; }
    .dsv-preview-mini-dot.r { background: #ff5f57; }
    .dsv-preview-mini-dot.y { background: #febc2e; }
    .dsv-preview-mini-dot.g { background: #28c840; }
    .dsv-preview-mini-title {
      flex: 1; min-width: 0; margin-left: 2px;
      font-size: 5px; line-height: 1.2; font-weight: 600;
      white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
    }
    .dsv-preview-mini-body {
      flex: 1 1 auto; min-height: 0; overflow: hidden;
      padding: 3px 5px; color: var(--dsw-alias-label-secondary);
      font-size: 4.2px; line-height: 1.55; white-space: pre-wrap;
      overflow-wrap: anywhere;
    }
    .dsv-preview-mini-composer {
      flex: none; margin: 3px 4px 4px; height: 13px; box-sizing: border-box;
      display: flex; align-items: center; padding: 0 3px;
      border: .5px solid var(--dsw-alias-border-l2); border-radius: 3px;
      background: var(--dsw-alias-bg-layer-1, transparent);
      font-size: 4px; color: var(--dsw-alias-label-tertiary);
      white-space: nowrap; overflow: hidden;
    }
    .dsv-drag-preview-clone {
      position: absolute; left: 0; top: 0; margin: 0 !important;
      transform-origin: top left; pointer-events: none;
      border-radius: 0 !important; box-shadow: none !important;
    }
    .dsv-pane-invalid {
      position: absolute; inset: 0; z-index: 30; pointer-events: none;
      animation: dsv-fade-in .14s ease-out;
      display: flex; align-items: center; justify-content: center;
      background: color-mix(in srgb, var(--dsw-alias-state-error-primary, #e5484d) 14%, transparent);
      border: 1.5px solid color-mix(in srgb, var(--dsw-alias-state-error-primary, #e5484d) 55%, transparent);
      border-radius: inherit;
    }
    .dsv-pane-invalid-card {
      display: flex; align-items: center; gap: 8px;
      max-width: 80%; padding: 8px 13px; border-radius: 10px;
      background: var(--dsw-alias-bg-layer-1, var(--dsw-alias-bg-base));
      color: var(--dsw-alias-state-error-primary, #e5484d);
      box-shadow: 0 6px 20px rgba(15, 23, 42, .16);
      font-size: 12px; line-height: 18px; font-weight: 500;
    }
    .dsv-pane-invalid-icon { flex: none; font-size: 15px; line-height: 1; }
    .dsv-picker-empty {
      padding: 14px 12px; text-align: center;
      font-size: 12px; line-height: 18px;
      color: var(--dsw-alias-label-tertiary);
    }

    .dsv-empty {
      flex: 1; border: 1.5px dashed var(--dsw-alias-border-l2); border-radius: 16px;
      display: flex; flex-direction: column; align-items: center; justify-content: center;
      gap: 10px; color: var(--dsw-alias-label-tertiary); text-align: center; padding: 20px;
    }
    .dsv-empty-title { font-size: 15px; font-weight: 500; color: var(--dsw-alias-label-secondary); }
    .dsv-empty-hint { font-size: 12px; line-height: 18px; max-width: 420px; }
    .dsv-empty-btn {
      margin-top: 6px; height: 32px; padding: 0 14px; border: none; border-radius: 999px;
      background: var(--dsw-static-deepseek-500); color: #fff; font-size: 13px;
      font-weight: 500; cursor: pointer; font-family: inherit;
      display: inline-flex; align-items: center; gap: 6px;
    }
    .dsv-empty-btn:hover { background: color-mix(in srgb, var(--dsw-static-deepseek-500) 88%, #000); }

    /* ---- fallback transcript (ui-conversation ChatView.module.css) ---- */
    .dsv-chat-root { flex-direction: column; flex: auto; min-height: 0; display: flex; position: relative; }
    .dsv-chat-scroll {
      min-height: 0; padding: 16px calc(var(--dsh-composer-side-clearance) + 12px);
      flex: auto; overflow-y: auto; container-type: inline-size;
    }
    .dsv-chat-column {
      max-width: var(--dsh-chat-content-width); flex-direction: column; gap: 16px;
      width: 100%; margin: 0 auto; display: flex;
    }
    .dsv-flow-item { min-width: 0; }
    .dsv-flow-item:empty { display: none; }
    .dsv-turn-status {
      height: 26px; font: var(--dsw-font-s-strong-14, 600 14px/26px var(--dsw-font-family, system-ui)); white-space: nowrap;
      background: linear-gradient(90deg, var(--dsw-static-deepseek-500) 0%, var(--dsw-static-deepseek-500) 40%, var(--dsw-static-deepseek-200) 50%, var(--dsw-static-deepseek-500) 60%, var(--dsw-static-deepseek-500) 100%);
      color: #0000; -webkit-text-fill-color: transparent; background-position: 100% 0; background-size: 250% 100%;
      -webkit-background-clip: text; background-clip: text; flex: none; align-self: flex-start;
      align-items: center; animation: 1.8s linear infinite dsv-shimmer; display: inline-flex;
    }
    .dsv-turn-status-clock {
      font: var(--dsw-font-xs-13, 400 13px/18px var(--dsw-font-family, system-ui)); font-variant-numeric: tabular-nums;
      color: var(--dsw-alias-label-caption); -webkit-text-fill-color: var(--dsw-alias-label-caption);
      margin-left: 8px; font-weight: 400;
    }
    @keyframes dsv-shimmer { to { background-position: 0 0; } }
    @media (prefers-reduced-motion: reduce) {
      .dsv-turn-status { background-position: 0 0; background-size: 100% 100%; animation: none; }
    }
    .dsv-hint { color: var(--dsw-alias-label-tertiary); font-size: 12px; line-height: 18px; }
    .dsv-open-error { color: var(--dsw-alias-state-error-primary); font-size: 12px; line-height: 18px; }
    .dsv-older { justify-content: center; display: flex; }
    .dsv-older button {
      color: var(--dsw-alias-label-secondary); background: var(--dsw-alias-interactive-bg-hover-solid, var(--dsw-alias-interactive-bg-hover));
      cursor: pointer; border: none; border-radius: 14px; padding: 4px 12px; font-size: 12px; font-family: inherit;
    }
    .dsv-older button:disabled { cursor: default; opacity: 0.6; }
    .dsv-to-bottom-slot {
      z-index: 8; height: 0; padding-right: 0; pointer-events: none;
      justify-content: flex-end; display: flex; position: sticky; bottom: 12px;
    }
    .dsv-to-bottom {
      border: 1px solid var(--dsw-alias-border-l2); width: 34px; height: 34px;
      color: var(--dsw-alias-label-primary); background: var(--dsw-alias-button-floating-fill, var(--dsw-alias-bg-layer-1, var(--dsw-alias-bg-base)));
      box-shadow: var(--dsw-shadow-lv2); cursor: pointer; pointer-events: auto;
      border-radius: 100px; justify-content: center; align-items: center; margin-top: -34px; padding: 0; display: flex;
    }
    .dsv-to-bottom:hover { background: var(--dsw-alias-button-floating-hover, var(--dsw-alias-interactive-bg-hover)); }

    /* ---- fallback user bubble (MessageItem.module.css) ---- */
    .dsv-user-row { flex-direction: column; align-items: flex-end; gap: 6px; display: flex; }
    .dsv-user-row[data-pending-steering] { opacity: 0.72; }
    .dsv-user-stack { flex-direction: column; align-items: flex-end; gap: 8px; min-width: 0; max-width: min(525px, 82%); display: flex; }
    .dsv-bubble {
      background: var(--dsw-specific-bubble); max-width: 100%; color: var(--dsw-alias-label-primary);
      border-radius: 22px; padding: 10px 16px; font-size: 16px; line-height: 24px;
      white-space: pre-wrap; overflow-wrap: anywhere;
    }

    /* ---- fallback assistant markdown (AssistantMarkdown.module.css) ---- */
    .dsv-md-root { color: var(--dsw-alias-label-primary); flex-direction: column; font-size: 16px; line-height: 28px; display: flex; }
    .dsv-md-body { flex-direction: column; gap: 16px; display: flex; }
    .dsv-md-stopped {
      background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-tertiary);
      border-radius: 6px; align-self: flex-start; padding: 0 6px; font-size: 11px; line-height: 18px;
    }

    /* ---- fallback think row (ReasoningRow.module.css) ---- */
    .dsv-think-root { flex-direction: column; display: flex; }
    .dsv-think-row { position: relative; overflow: hidden; }
    .dsv-think-root[data-state="running"] .dsv-think-row::after {
      content: ""; inset-block: 0; width: 300px; position: absolute; left: 0;
      background: linear-gradient(90deg, transparent 0%, color-mix(in srgb, var(--dsw-alias-bg-base) 60%, transparent) 55%, transparent 100%);
      pointer-events: none; animation: 2.6s ease-out infinite dsv-row-sweep;
    }
    @keyframes dsv-row-sweep { 0% { left: -300px; } 90%, 100% { left: 100%; } }
    @media (prefers-reduced-motion: reduce) {
      .dsv-think-root[data-state="running"] .dsv-think-row::after { animation: none; }
      .dsv-rowcard-root[data-state="running"] .dsv-rowcard-row::after { animation: none; }
    }
    .dsv-think-leading { flex-shrink: 0; }
    .dsv-think-chevron { color: var(--dsw-alias-label-secondary); }
    .dsv-think-title { font-weight: 400; }
    .dsv-think-separator { background: var(--dsw-alias-label-caption); border-radius: 1px; flex: none; width: 2px; height: 2px; margin: 0 8px; }
    .dsv-think-summary { min-width: 0; color: var(--dsw-alias-label-tertiary); text-overflow: ellipsis; white-space: nowrap; flex: auto; font-size: 14px; line-height: 24px; overflow: hidden; }
    .dsv-think-summary[data-follow-end] { text-overflow: clip; }
    .dsv-think-body { color: var(--dsw-alias-label-tertiary); white-space: pre-wrap; word-break: break-word; padding: 4px 0 4px 22px; font-size: 14px; line-height: 24px; }

    /* ---- fallback command / tool rows (GenericCommandCard.module.css) ---- */
    .dsv-rowcard-root { flex-direction: column; display: flex; }
    .dsv-rowcard-row { position: relative; overflow: hidden; }
    .dsv-rowcard-root[data-state="running"] .dsv-rowcard-row::after {
      content: ""; inset-block: 0; width: 300px; position: absolute; left: 0;
      background: linear-gradient(90deg, transparent 0%, color-mix(in srgb, var(--dsw-alias-bg-base) 60%, transparent) 55%, transparent 100%);
      pointer-events: none; animation: 2.6s ease-out infinite dsv-row-sweep;
    }
    .dsv-rowcard-leading { flex-shrink: 0; }
    .dsv-rowcard-chevron { color: var(--dsw-alias-label-secondary); }
    .dsv-rowcard-title { font-weight: 400; }
    .dsv-rowcard-separator { background: var(--dsw-alias-label-caption); border-radius: 1px; flex: none; width: 2px; height: 2px; margin: 0 8px; }
    .dsv-rowcard-summary { min-width: 0; color: var(--dsw-alias-label-tertiary); text-overflow: ellipsis; white-space: nowrap; flex: auto; font-size: 14px; line-height: 24px; overflow: hidden; }
    .dsv-rowcard-summary[data-error] { color: var(--dsw-alias-state-error-primary); }
    .dsv-rowcard-body {
      border: 1px solid var(--dsw-alias-border-l1, var(--dsw-alias-border-l2)); background: var(--dsw-alias-markdown-code-block, var(--dsw-alias-bg-layer-1, transparent));
      max-height: 260px; color: var(--dsw-alias-label-primary);
      font: var(--dsw-font-markdown-code-block-small, 400 12px/18px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace);
      white-space: pre-wrap; border-radius: 12px; margin: 4px 0 4px 4px; padding: 12px 16px; overflow: auto;
    }
    .dsv-rowcard-body[data-error] { color: var(--dsw-alias-state-error-primary); }
    .dsv-turn-error { color: var(--dsw-alias-state-error-primary); font-size: 13px; line-height: 20px; align-self: center; text-align: center; }

    /* ---- fallback composer (InputBar.module.css, simplified) ---- */
    .dsv-composer { flex: none; padding: 0 var(--dsh-composer-side-clearance) 10px; display: flex; flex-direction: column; }
    .dsv-composer-card {
      box-sizing: border-box; width: 100%;
      border: 1px solid var(--dsw-alias-border-l2-darkmode-thin, var(--dsw-alias-border-l2));
      background: var(--dsw-specific-input-major, var(--dsw-alias-bg-layer-1, transparent));
      box-shadow: var(--dsw-shadow-lv2); border-radius: 22px;
      flex-direction: column; gap: 8px; padding-top: 10px; font-size: 16px; line-height: 24px; display: flex; position: relative;
    }
    .dsv-composer-text {
      resize: none; width: 100%; color: var(--dsw-alias-label-primary);
      caret-color: var(--dsw-alias-state-business-primary); background: transparent;
      border: none; outline: none; font-family: var(--dsw-font-family, inherit);
      font-size: 16px; line-height: 24px; white-space: pre-wrap; overflow-y: auto;
      padding: 4px 14px 0 16px; max-height: 168px; box-sizing: border-box;
    }
    .dsv-composer-text::placeholder { color: var(--dsw-alias-label-caption); }
    .dsv-composer-text:disabled { cursor: not-allowed; }
    .dsv-composer-row {
      flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 12px;
      min-width: 0; padding: 2px 8px 6px; display: flex;
    }
    .dsv-composer-hint { font-size: 12px; line-height: 18px; color: var(--dsw-alias-label-caption); padding-left: 8px; }
    /* The stock hero row (workspace chip + agent-preset chooser) that a pane
       otherwise never renders — see ChatPane's heroBlank note. Geometry rides
       the same clearance/width vars as the composer it sits above, plus the
       card's own 8px text inset on the left, so the seat lines up with the
       workspace chip on the stock page. */
    .dsv-hero-row {
      flex: none; display: flex; align-items: center; gap: 8px; min-width: 0;
      box-sizing: border-box; width: 100%;
      max-width: var(--dsh-composer-card-max-width);
      margin: 0 auto; padding: 0 calc(var(--dsh-composer-side-clearance) + 8px) 6px;
    }
    .dsv-composer-trailing { flex: none; display: flex; align-items: center; gap: 12px; margin-left: auto; }
    .dsv-send {
      background: var(--dsw-alias-button-info-fill, var(--dsw-static-deepseek-500)); color: #fff; cursor: pointer;
      border: none; border-radius: 999px; flex: none; place-items: center; width: 34px; height: 34px;
      transition: background-color .1s; display: grid; transform: translateY(-2px); padding: 0;
    }
    .dsv-send:hover:not(:disabled) { background: var(--dsw-alias-button-info-hover, var(--dsw-static-deepseek-500)); }
    .dsv-send:disabled { opacity: 0.4; cursor: default; }
    .dsv-send.stop { background: var(--dsw-alias-state-error-primary); }
    .dsv-send.stop:hover { background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 88%, #000); }

    .dsv-visually-hidden { clip: rect(0 0 0 0); white-space: nowrap; width: 1px; height: 1px; position: absolute; overflow: hidden; }

    /* ---- 1.6.0 safety chrome: every element here is plugin-owned and small,
       fixed to a corner or inside the plugin overlay — it must never cover a
       stock control, and everything respects reduced motion. ---- */
    .dsv-chip {
      position: fixed; right: 12px; bottom: 12px; z-index: 95;
      display: flex; align-items: center; gap: 8px;
      max-width: min(420px, calc(100vw - 24px));
      padding: 8px 10px 8px 12px; border-radius: 12px;
      border: 1px solid var(--dsw-alias-border-l2);
      background: var(--dsw-alias-bg-layer-1, var(--dsw-alias-bg-base));
      color: var(--dsw-alias-label-primary);
      font-family: var(--dsw-font-family, system-ui, sans-serif);
      font-size: 12px; line-height: 18px;
      box-shadow: 0 6px 24px rgba(0, 0, 0, 0.16);
    }
    .dsv-chip-text { min-width: 0; }
    .dsv-chip-btn {
      flex: none; height: 24px; padding: 0 10px; border-radius: 7px;
      border: 1px solid var(--dsw-alias-border-l2); background: transparent;
      color: var(--dsw-alias-label-primary); font-family: inherit; font-size: 12px;
      cursor: pointer;
    }
    .dsv-chip-btn:hover { background: var(--dsw-alias-interactive-bg-hover); }
    .dsv-chip-btn.accent { background: var(--dsw-static-deepseek-500); border-color: transparent; color: #fff; }
    .dsv-chip-btn.icon { width: 24px; padding: 0; display: grid; place-items: center; }
    .dsv-help-card, .dsv-tip-card {
      position: absolute; left: 50%; transform: translateX(-50%); bottom: 16px; z-index: 9;
      max-width: min(560px, calc(100% - 32px));
      padding: 14px 16px; border-radius: 14px;
      border: 1px solid var(--dsw-alias-border-l2);
      background: var(--dsw-alias-bg-layer-1, var(--dsw-alias-bg-base));
      color: var(--dsw-alias-label-primary);
      box-shadow: 0 10px 30px rgba(0, 0, 0, 0.18);
      font-size: 12px; line-height: 18px;
    }
    .dsv-help-title { font-size: 13px; font-weight: 600; margin-bottom: 6px; display: flex; align-items: center; gap: 8px; }
    /* fixed variant: used by the inactive "could not start" chip path, where
       the plugin overlay (the card's normal containing block) is not rendered */
    .dsv-help-card-fixed { position: fixed; bottom: 56px; z-index: 2147482999; }
    .dsv-help-row { display: flex; gap: 10px; padding: 2px 0; }
    .dsv-help-keys {
      flex: none; min-width: 150px; font-family: ui-monospace, SFMono-Regular, Consolas, "Courier New", monospace;
      color: var(--dsw-static-deepseek-500);
    }
    .dsv-help-body { color: var(--dsw-alias-label-secondary); white-space: pre-wrap; overflow-wrap: anywhere; }
    .dsv-help-actions { display: flex; gap: 8px; margin-top: 10px; }
    /* help-card screenshots: a wider, scrollable card with three thumbnails;
       clicking one opens a viewport-level lightbox. No transform on the card,
       so the fixed lightbox is not trapped in a transformed containing block. */
    .dsv-help-card {
      left: 0; right: 0; margin-left: auto; margin-right: auto; transform: none;
      width: min(680px, calc(100% - 32px));
      max-height: min(78vh, 760px); overflow: auto; overscroll-behavior: contain;
    }
    .dsv-help-section-title { margin-top: 10px; font-size: 12px; font-weight: 600; }
    .dsv-help-shots { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; margin-top: 6px; }
    .dsv-help-shot {
      margin: 0; padding: 0; border: 1px solid var(--dsw-alias-border-l2); border-radius: 10px;
      overflow: hidden; background: var(--dsw-alias-bg-base); cursor: zoom-in;
    }
    .dsv-help-shot:hover { border-color: var(--dsw-static-deepseek-500); }
    .dsv-help-shot img {
      display: block; width: 100%; height: 124px; object-fit: contain; object-position: top center;
      background: var(--dsw-alias-bg-layer-1);
    }
    .dsv-help-shot figcaption {
      font-size: 10px; line-height: 14px; padding: 4px 6px;
      color: var(--dsw-alias-label-tertiary); text-align: center;
    }
    .dsv-help-lightbox {
      position: fixed; inset: 0; z-index: 2147483000; display: flex; align-items: center; justify-content: center;
      padding: 24px; background: rgba(0, 0, 0, 0.62); cursor: zoom-out;
    }
    .dsv-help-lightbox img {
      max-width: min(92vw, 1200px); max-height: 86vh; border-radius: 12px;
      box-shadow: 0 18px 60px rgba(0, 0, 0, 0.35); background: var(--dsw-alias-bg-base); cursor: default;
    }
    .dsv-pane-error {
      flex: 1; min-height: 0; display: flex; flex-direction: column; align-items: center;
      justify-content: center; gap: 8px; padding: 20px; text-align: center;
    }
    .dsv-pane-error-title { font-size: 13px; font-weight: 600; }
    .dsv-pane-error-body { font-size: 11px; color: var(--dsw-alias-label-tertiary); max-width: 90%; overflow-wrap: anywhere; }
    @media (prefers-reduced-motion: reduce) {
      .dsv-drop-ghost { transition: none; }
    }
    /* ---- 0.12.0 "分屏视图" main panel -------------------------------------
       The same pane canvas as the overlay, but hosted in the layout's main
       column: the panel fills its host (absolute inset 0 inside a relative
       flex root), so no conversation-column geometry is needed. The picker
       page reuses the modal card/pick styles with a page-sized shell. ---- */
    .dsv-panel-root {
      position: relative; flex: 1; min-width: 0; min-height: 0;
      display: flex; flex-direction: column;
      background: var(--dsw-alias-bg-base); color: var(--dsw-alias-label-primary);
      font-family: var(--dsw-font-family, system-ui, sans-serif);
    }
    /* Warm-held canvas: mounted and still laid out, but invisible. Keeping the
       box in layout is deliberate: showing it again is then a visibility flip
       (no full re-layout of N conversation trees), which is what makes minimize
       ⇄ restore and panel ⇄ conversation switches feel instant inside the warm
       window. It also means a warm split keeps doing layout work for streaming
       output until the window expires, and then its tree is dropped. */
    .dsv-overlay.dsv-warm { visibility: hidden !important; }
    /* Invariant: a canvas that is not warm-held is visible AND clickable. A
       visible-but-click-through overlay (left behind by an interrupted warm
       hold or a hot-swapped older instance) is the worst state: the panes paint
       but every control inside them is dead. visibility:hidden already keeps
       the warm canvas out of hit-testing, so the warm rule no longer needs
       pointer-events at all, and this rule re-asserts interactivity whenever the
       class is gone. */
    .dsv-overlay:not(.dsv-warm) { visibility: visible !important; pointer-events: auto !important; }
    /* When an active split overlay covers the main column, hide the stock
       conversation behind it (e.g. translucent themes like Aqua glass would
       otherwise bleed the original view through, and its Electron drag region
       can compete with the pane header). Keep the layout box intact (visibility/
       opacity rather than display:none) so geometry measurement stays exact. */
    body:has([data-shell-overlay] .dsv-overlay:not(.dsv-warm):not(.dsv-leaving)) [class*="centerCol"] > [class*="mainPanel"],
    body:has([data-shell-overlay] .dsv-app-window.maximized) [class*="centerCol"] > [class*="mainPanel"] {
      opacity: 0 !important;
      visibility: hidden !important;
      pointer-events: none !important;
    }
    body:has([data-shell-overlay] .dsv-overlay:not(.dsv-warm):not(.dsv-leaving)) [class*="centerCol"] > [class*="mainPanel"] *,
    body:has([data-shell-overlay] .dsv-app-window.maximized) [class*="centerCol"] > [class*="mainPanel"] * {
      visibility: hidden !important;
      pointer-events: none !important;
      -webkit-app-region: no-drag !important;
    }
    /* Belt and braces for the reported symptom: if an ancestor ever ends up with
       pointer-events:none, the pane header row (where every per-pane action
       lives) still wins its own hit-testing. */
    .dsv-overlay:not(.dsv-warm) .dsv-pane-header,
    .dsv-overlay:not(.dsv-warm) .dsv-pane-header .dsv-pane-btn { pointer-events: auto; }
    .dsv-panel-picker { flex: 1; min-height: 0; display: flex; align-items: center; justify-content: center; padding: 24px; }
    .dsv-panel-card { width: min(620px, 100%); max-height: min(640px, 100%); box-shadow: 0 18px 50px rgba(0, 0, 0, 0.16); }
    .dsv-panel-card-narrow { width: min(460px, 100%); }
    .dsv-panel-glyph { flex: none; display: grid; place-items: center; width: 22px; height: 22px; color: var(--dsw-static-deepseek-500); }
    /* Shown for the one/two frames in which the split-view panel has hidden the
       canvas but is still waiting for the deferred switch to the stock
       conversation (that switch mounts a whole native conversation). */
    .dsv-panel-loading { display: flex; align-items: center; gap: 9px; padding: 14px 18px 16px; font-size: 12px; line-height: 18px; color: var(--dsw-alias-label-secondary); }
    .dsv-panel-spinner { flex: none; width: 13px; height: 13px; border-radius: 50%; border: 1.6px solid color-mix(in srgb, var(--dsw-static-deepseek-500) 35%, transparent); border-top-color: var(--dsw-static-deepseek-500); animation: dsv-spin .7s linear infinite; }
    @keyframes dsv-spin { to { transform: rotate(360deg); } }
    /* While the OS window is being resized, cut every pane transition: the
       shells' percentage widths already follow the live window edge, and a
       180ms width/height transition would chase each resize frame (visible
       rubber-banding + extra layout per frame). The CSS reflow is the only
       work left; JS measurement waits for the settle. */
    html[data-dsv-resizing] .dsv-pane,
    html[data-dsv-resizing] .dsv-pane-wrap,
    html[data-dsv-resizing] .dsv-split-wrap,
    html[data-dsv-resizing] .dsv-split,
    html[data-dsv-resizing] .dsv-canvas,
    html[data-dsv-resizing] .dsv-overlay,
    html[data-dsv-resizing] .dsv-panel-root {
      transition: none !important;
      animation: none !important;
    }

    /* ---- performance mode -------------------------------------------------
       One HTML attribute turns off every non-essential paint/animation cost:
       no card shadows, no focus glow, no fade/zoom transitions, no render-loop
       animations. JS-side observers are reduced by performanceModeOn() gates. */
    html[data-dsv-performance="1"] .dsv-pane,
    html[data-dsv-performance="1"] .dsv-overlay,
    html[data-dsv-performance="1"] .dsv-float-window,
    html[data-dsv-performance="1"] .dsv-minimized-chip,
    html[data-dsv-performance="1"] .dsv-chip,
    html[data-dsv-performance="1"] .dsv-launcher-menu,
    html[data-dsv-performance="1"] .dsv-modal,
    html[data-dsv-performance="1"] .dsv-drop-ghost,
    html[data-dsv-performance="1"] .dsv-drag-preview {
      animation: none !important;
      transition: none !important;
    }
    html[data-dsv-performance="1"] .dsv-pane,
    html[data-dsv-performance="1"] .dsv-float-window,
    html[data-dsv-performance="1"] .dsv-chip,
    html[data-dsv-performance="1"] .dsv-launcher-menu,
    html[data-dsv-performance="1"] .dsv-modal {
      box-shadow: none !important;
    }
    html[data-dsv-performance="1"] .dsv-pane.focused {
      border-color: var(--dsw-alias-border-l2) !important;
      box-shadow: none !important;
    }
    html[data-dsv-performance="1"] .dsv-pane-wrap,
    html[data-dsv-performance="1"] .dsv-split-wrap,
    html[data-dsv-performance="1"] .dsv-divider::after,
    html[data-dsv-performance="1"] .dsv-pane-btn,
    html[data-dsv-performance="1"] .dsv-mode-btn {
      animation: none !important;
      transition: none !important;
    }
    html[data-dsv-performance="1"] .dsv-pane,
    html[data-dsv-performance="1"] .dsv-float-window {
      border-radius: 8px;
    }
    html[data-dsv-performance="1"] .dsv-think-root[data-state="running"] .dsv-think-row::after,
    html[data-dsv-performance="1"] .dsv-rowcard-root[data-state="running"] .dsv-rowcard-row::after {
      animation: none !important;
      display: none !important;
    }
    /* update-ready chip: shown when the on-disk plugin version differs from
       the client bundle this page loaded. */
    .dsv-update-chip {
      position: fixed; right: 16px; bottom: 16px; z-index: 2147483000;
      display: flex; align-items: center; gap: 8px;
      padding: 8px 10px 8px 12px; border-radius: 10px;
      border: 1px solid var(--dsw-alias-border-l2);
      background: var(--dsw-alias-bg-overlay, var(--dsw-alias-bg-layer-1));
      color: var(--dsw-alias-label-primary);
      box-shadow: 0 6px 24px rgba(0, 0, 0, .16);
      font-family: var(--dsw-font-family, system-ui, sans-serif); font-size: 12px;
    }
    .dsv-update-chip-btn {
      height: 24px; padding: 0 10px; border-radius: 7px; cursor: pointer;
      border: 1px solid var(--dsw-alias-border-l2); background: transparent;
      color: var(--dsw-alias-label-primary); font-family: inherit; font-size: 12px;
    }
    .dsv-update-chip-btn.accent { background: var(--dsw-static-deepseek-500); border-color: transparent; color: #fff; }
    .dsv-update-chip-btn:hover { background: var(--dsw-alias-interactive-bg-hover); }
    html[data-dsv-performance="1"] .dsv-update-chip { box-shadow: none; }

    /* Native system window (0.11.0): the OS window shows one conversation.
       The left sidebar is removed; the right sidebar and every other column
       stay exactly as the stock layout renders them. The frame's first grid
       track is also zeroed by the client boot (React owns that inline style). */
    html[data-dsv-system-window="1"] [data-slot="sidebar"],
    html[data-dsv-system-window="1"] [data-side="sidebar"],
    html[data-dsv-system-window="1"] [data-shell-leading],
    html[data-dsv-system-window="1"] [data-sidebar-mask] {
      display: none !important;
    }
    html[data-dsv-system-window="1"] .dsv-footer-btn,
    html[data-dsv-system-window="1"] .dsv-fallback-launcher,
    html[data-dsv-system-window="1"] .dsv-app-window-layer,
    html[data-dsv-system-window="1"] .dsv-chip,
    html[data-dsv-system-window="1"] .dsv-update-chip,
    html[data-dsv-system-window="1"] .dsv-toast {
      display: none !important;
    }
    `;

    function insertStyle(css) {
      const tag = document.createElement("style");
      tag.dataset.plugin = PLUGIN_ID;
      tag.dataset.pluginCss = "split-view";
      tag.textContent = css;
      document.head.appendChild(tag);
      return () => {
        tag.remove();
      };
    }
//#endregion src/client/styles.js

//#region src/client/runtime.js
    // ---------------------------------------------------------------------
    // icon helpers
    // ---------------------------------------------------------------------

    function PrimIcon(props) {
      const name = props.prim;
      const rest = {};
      for (const key of Object.keys(props)) {
        if (key !== "prim") rest[key] = props[key];
      }
      const C = P[name];
      if (typeof C === "function" || (C !== null && typeof C === "object")) {
        return h(C, rest);
      }
      return h("span", { style: { fontSize: "11px", lineHeight: "12px", opacity: 0.8 } }, "•");
    }

    function SplitIconV({ size }) {
      const s = size || 16;
      return h(
        "svg",
        { viewBox: "0 0 16 16", width: s, height: s, "aria-hidden": true },
        h("rect", { x: 1.5, y: 2.5, width: 5.4, height: 11, rx: 2, stroke: "currentColor", strokeWidth: 1.4, fill: "none" }),
        h("rect", { x: 9.1, y: 2.5, width: 5.4, height: 11, rx: 2, stroke: "currentColor", strokeWidth: 1.4, fill: "none" }),
      );
    }
    function SplitIconH({ size }) {
      const s = size || 16;
      return h(
        "svg",
        { viewBox: "0 0 16 16", width: s, height: s, "aria-hidden": true },
        h("rect", { x: 2.5, y: 1.5, width: 11, height: 5.4, rx: 2, stroke: "currentColor", strokeWidth: 1.4, fill: "none" }),
        h("rect", { x: 2.5, y: 9.1, width: 11, height: 5.4, rx: 2, stroke: "currentColor", strokeWidth: 1.4, fill: "none" }),
      );
    }
    /** The split-view identity glyph: two panes with the right one filled.
        One drawing is reused by the sidebar's "分屏视图" panel row, the
        bottom-left launcher button, the page itself and the session context
        menu, so the entry reads as the same thing everywhere. Drawn, not a
        font character: emoji/symbol codepoints are platform-font dependent
        (the old "⏻" restart row rendered as a tofu box on Windows). */
    function SplitViewGlyph({ size, active }) {
      const s = size || 16;
      return h(
        "svg",
        {
          viewBox: "0 0 16 16", width: s, height: s, fill: "none",
          stroke: "currentColor", strokeWidth: 1.4, "aria-hidden": true,
        },
        h("rect", { x: 1.8, y: 2, width: 12.4, height: 12, rx: 3 }),
        h("path", { d: "M8.4 2.6v10.8", strokeLinecap: "round" }),
        h("rect", {
          x: 9.7, y: 3.3, width: 3.4, height: 9.4, rx: 1.3,
          fill: "currentColor", stroke: "none", opacity: active === true ? 0.9 : 0.42,
        }),
      );
    }

    /* Close is a plain drawn X. The stock close glyph is not guaranteed to
       exist in every primitives build — a missing primitive falls back to a
       single bullet, which is exactly the "small red dot" the close control
       used to show. The one control that destroys a pane is drawn here. */
    function CloseIcon({ size }) {
      const s = size || 14;
      return h(
        "svg",
        {
          viewBox: "0 0 16 16", width: s, height: s, fill: "none",
          stroke: "currentColor", strokeWidth: 1.9, strokeLinecap: "round",
          "aria-hidden": true,
        },
        h("path", { d: "M4.4 4.4 11.6 11.6" }),
        h("path", { d: "M11.6 4.4 4.4 11.6" }),
      );
    }

    /** Restart glyph: a circular arrow drawn as SVG. The launcher menu used to
        render the U+23FB POWER SYMBOL, which is missing from the default
        Windows CJK font stack and showed as a mojibake/□ box there. */
    function RestartIcon({ size }) {
      const s = size || 14;
      return h(
        "svg",
        {
          viewBox: "0 0 16 16", width: s, height: s, fill: "none",
          stroke: "currentColor", strokeWidth: 1.5,
          strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true,
        },
        h("path", { d: "M13 8.2A5 5 0 1 1 11.5 3.8" }),
        h("path", { d: "M13.2 2.2v3.6H9.6" }),
      );
    }

    /** Pane hard-reload glyph: a full circular refresh arrow (drawn, not the
        U+21BB character, which renders as tofu on some Windows fonts). */
    function ReloadIcon({ size }) {
      const s = size || 14;
      return h(
        "svg",
        {
          viewBox: "0 0 16 16", width: s, height: s, fill: "none",
          stroke: "currentColor", strokeWidth: 1.5,
          strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true,
        },
        h("path", { d: "M13.2 7.1A5.3 5.3 0 1 0 12 11.6" }),
        h("path", { d: "M13.4 2.6v4.6H8.8" }),
      );
    }

    /** Session-context-menu glyphs, all drawn in the same 16px frame and in
        currentColor so the stock menu's hover/muted colors flow through. */
    function TwoPaneGlyph({ size }) {
      const s = size || 14;
      return h(
        "svg",
        { viewBox: "0 0 16 16", width: s, height: s, fill: "none", stroke: "currentColor", strokeWidth: 1.3, "aria-hidden": true },
        h("rect", { x: 2, y: 2.4, width: 5.2, height: 11.2, rx: 1.8 }),
        h("rect", { x: 8.8, y: 2.4, width: 5.2, height: 11.2, rx: 1.8 }),
      );
    }
    function FloatPaneGlyph({ size }) {
      const s = size || 14;
      return h(
        "svg",
        { viewBox: "0 0 16 16", width: s, height: s, fill: "none", stroke: "currentColor", strokeWidth: 1.3, "aria-hidden": true },
        h("rect", { x: 1.8, y: 2, width: 9, height: 8.4, rx: 1.8, opacity: 0.5 }),
        h("rect", { x: 5.4, y: 5.6, width: 8.8, height: 8.4, rx: 1.8, fill: "var(--dsw-alias-bg-layer-1, transparent)" }),
      );
    }
    function WindowGlyph({ size }) {
      const s = size || 14;
      return h(
        "svg",
        { viewBox: "0 0 16 16", width: s, height: s, fill: "none", stroke: "currentColor", strokeWidth: 1.3, "aria-hidden": true },
        h("rect", { x: 1.9, y: 2.2, width: 12.2, height: 11.6, rx: 2.2 }),
        h("path", { d: "M1.9 6h12.2", strokeLinecap: "round" }),
        h("circle", { cx: 4.2, cy: 4.1, r: 0.65, fill: "currentColor", stroke: "none" }),
      );
    }
    function NativeWindowGlyph({ size }) {
      const s = size || 14;
      return h(
        "svg",
        { viewBox: "0 0 16 16", width: s, height: s, fill: "none", stroke: "currentColor", strokeWidth: 1.3, "aria-hidden": true },
        h("rect", { x: 1.6, y: 2.2, width: 12.8, height: 9.2, rx: 2 }),
        h("path", { d: "M5.4 14h5.2", strokeLinecap: "round" }),
        h("path", { d: "M8 11.4V14", strokeLinecap: "round" }),
      );
    }

    // ---------------------------------------------------------------------
    // safety layer (1.6.0)
    //
    // The plugin must never leave the user with a broken host. This section
    // owns, before anything else runs:
    //   * the KILL SWITCH   (localStorage dsh.split-workspace.enabled.v1 === "0")
    //   * the CRASH-LOOP GUARD / SAFE MODE
    //                       (localStorage dsh.split-workspace.health.v1, see README)
    //   * the ERROR BUDGET  (boundary catches while the workspace is active)
    //   * host-release compatibility reporting (informational; never blocks)
    //   * the data behind window.__dshSplitWorkspace.health()/retry()/reset()
    // Every storage access is try/catch'd: a throwing localStorage (private
    // mode, storage disabled, quota) degrades to "no persisted state" instead
    // of breaking plugin load. All messages share the [dsh-split-workspace] prefix.
    // ---------------------------------------------------------------------

    function storageGet(key) {
      try { return window.localStorage.getItem(key); } catch { return null; }
    }
    function storageSet(key, value) {
      try { window.localStorage.setItem(key, value); return true; } catch { return false; }
    }
    function storageRemove(key) {
      try { window.localStorage.removeItem(key); return true; } catch { return false; }
    }

    // ---------------------------------------------------------------------
    // public diagnostics global (one fresh object per bundle execution)
    //
    // `window.__dshSplitWorkspace` outlives the bundle that created it: DSH
    // swaps a rebuilt client bundle into the running page (client HMR `rebuilt`
    // frame) and a disable / enable cycle re-creates the entry without reloading
    // the page. The next factory execution therefore used to inherit the
    // previous one's descriptors — and the read-only `__test` seam is
    // non-configurable, so re-defining it on the inherited object threw
    // `TypeError: Cannot redefine property: __test`. That exception aborted the
    // whole factory: the footer button, the session menus and the Settings page
    // stayed missing (DSH listed the entry as a failed page synchronization)
    // until the user reloaded the page or restarted DSH. A fresh object per
    // execution makes every definition legal again and also stops a replacement
    // from publishing closures that belong to the previous bundle (health(),
    // retry(), __test helpers, …). Nothing inside the plugin reads the global,
    // so swapping the identity is safe.
    // ---------------------------------------------------------------------

    /** The API object of THIS bundle execution. */
    let publicApiGlobal = null;

    function pluginPublicApi() {
      if (publicApiGlobal === null) {
        publicApiGlobal = {};
        window.__dshSplitWorkspace = publicApiGlobal;
      }
      return publicApiGlobal;
    }

    /** Define one member of the public global; a diagnostics seam must never
        take the plugin down, so a refused definition is only a warning. */
    function definePublicMember(key, descriptor) {
      const target = pluginPublicApi();
      if (Object.prototype.hasOwnProperty.call(target, key)) return false;
      try {
        Object.defineProperty(target, key, Object.assign({
          configurable: false,
          enumerable: false,
          writable: false,
        }, descriptor));
        return true;
      } catch (error) {
        try {
          const message = error !== null && error !== undefined && error.message !== undefined ? error.message : error;
          console.warn(LOG_PREFIX + " diagnostics seam '" + key + "' kept from the previous bundle: " + String(message));
        } catch {}
        return false;
      }
    }

    /** Host release from the boot graph the web frontend injects:
        window.__DSH_BOOT__ = { release: { version, commit }, … }. */
    function readHostRelease() {
      try {
        const boot = window.__DSH_BOOT__;
        const release = boot !== null && boot !== undefined ? boot.release : undefined;
        const version = release !== null && release !== undefined ? release.version : undefined;
        return typeof version === "string" && version !== "" ? version : null;
      } catch {
        return null;
      }
    }

    const hostRelease = readHostRelease();
    const testedHost = hostRelease === null ? null : TESTED_RELEASES.indexOf(hostRelease) !== -1;

    /** Persisted crash-loop guard record (dsh.split-workspace.health.v1). */
    function readHealthRecord() {
      const empty = { attempts: 0, lastAttemptAt: 0, lastHealthyAt: 0, safeMode: false, release: null };
      const raw = storageGet(HEALTH_KEY);
      if (raw === null) return empty;
      let parsed = null;
      try { parsed = JSON.parse(raw); } catch { parsed = null; }
      if (parsed === null || typeof parsed !== "object") return empty;
      const positive = (value) => (typeof value === "number" && Number.isFinite(value) && value > 0 ? value : 0);
      return {
        attempts: positive(parsed.attempts) > 0 ? Math.min(1000, Math.floor(parsed.attempts)) : 0,
        lastAttemptAt: positive(parsed.lastAttemptAt),
        lastHealthyAt: positive(parsed.lastHealthyAt),
        safeMode: parsed.safeMode === true,
        release: typeof parsed.release === "string" && parsed.release !== "" ? parsed.release : null,
      };
    }

    /** Runtime UI state: one immutable snapshot store for the plugin's own
        chrome and for the diagnostics API. Persisted health fields are mirrored
        here so the API never has to re-read storage. */
    let runtimeState = {
      enabled: storageGet(ENABLED_KEY) !== "0",
      safeMode: false,
      active: false,
      failures: 0,
      lastError: null,
      attempts: 0,
      lastAttemptAt: 0,
      lastHealthyAt: 0,
      epoch: 0,
      generation: 0,
      geometryBlocked: false,
      helpOpen: false,
      tipVisible: false,
      chipDismissed: false,
      geometry: { ok: false, left: 0, right: 0, top: 0, bottom: 0 },
      persistedTree: "unknown",
      maximized: null,
      minimized: readMinimized(),
      performance: readPerformanceMode(),
      resizeFreeze: readResizeFreeze(),
      // The canvas is mounted but hidden for a short warm window while the
      // split is minimized / another panel owns the column. Diagnostics only.
      panelWarm: false,
      // Number of times the canvas showed up in a dead (not hit-testable)
      // state after a restore and had to be repaired. Should stay 0.
      canvasRepairs: 0,
      updateReady: null,
      // One conversation in an in-app independent window. DSH Desktop has no
      // plugin-facing BrowserWindow API, so this replaces the old browser
      // window with a first-class surface inside the application.
      appWindow: null,
    };
    // True while the split-view panel is minimizing itself: its page stays
    // mounted for a couple of frames (the column switch is deferred so the
    // click paints first), and its "selecting the panel restores the split"
    // effect must not undo that minimize in the meantime.
    let splitPanelMinimizeInFlight = false;

    const runtimeListeners = new Set();
    function runtimeSnapshot() {
      return runtimeState;
    }
    function runtimeSubscribe(listener) {
      if (listener === undefined || typeof listener !== "function") return () => {};
      runtimeListeners.add(listener);
      return () => { runtimeListeners.delete(listener); };
    }
    function notifyRuntime() {
      for (const listener of [...runtimeListeners]) {
        try { listener(); } catch {}
      }
    }
    function setRuntime(patch) {
      let changed = false;
      for (const key of Object.keys(patch)) {
        if (runtimeState[key] !== patch[key]) { changed = true; break; }
      }
      if (!changed) return runtimeState;
      runtimeState = Object.assign({}, runtimeState, patch);
      notifyRuntime();
      return runtimeState;
    }
    /** The same runtime state as a store object, for context-menu observes. */
    const runtimeStore = { getSnapshot: runtimeSnapshot, subscribe: runtimeSubscribe };

    /** The plugin's own state store as a hook (safe before apply() runs). */
    function useRuntime() {
      return React.useSyncExternalStore(runtimeSubscribe, runtimeSnapshot, runtimeSnapshot);
    }

    /** Performance mode: one boolean consumed by observers and CSS alike. */
    function performanceModeOn() {
      return runtimeState.performance === true;
    }
    /** Mirror performance mode onto <html> so the stylesheet can drop
        animations/shadows without re-rendering every pane. */
    function applyPerformanceClass() {
      try {
        if (typeof document !== "undefined" && document.documentElement !== null) {
          document.documentElement.setAttribute("data-dsv-performance", performanceModeOn() ? "1" : "0");
        }
      } catch {}
    }
    function setPerformanceMode(value) {
      const next = value === true;
      writePerformanceMode(next);
      setRuntime({ performance: next });
      applyPerformanceClass();
      showPaneToast(t(next ? "performanceOn" : "performanceOff"), true);
      return next;
    }
    /** Toggle the live-resize canvas freeze (performance-mode refinement). */
    function setResizeFreeze(value) {
      const next = value === true;
      writeResizeFreeze(next);
      setRuntime({ resizeFreeze: next });
      return next;
    }
    function resizeFreezeOn() {
      return runtimeState.resizeFreeze !== false;
    }

    /** True only when the workspace may take over the viewport at all. The
        `geometryBlocked` flag closes the diagnosis's "invisible active" hole:
        a persisted split whose column cannot be measured must NOT eat the
        user's Alt+T / Alt+Shift+Arrow chords or claim drags while it renders
        nothing (the chrome chip explains the state instead). */
    function dsvOperational() {
      return runtimeState.enabled === true && runtimeState.safeMode !== true
        && runtimeState.geometryBlocked !== true && runtimeState.minimized !== true;
    }

    function persistHealthState() {
      storageSet(HEALTH_KEY, JSON.stringify({
        attempts: runtimeState.attempts,
        lastAttemptAt: runtimeState.lastAttemptAt,
        lastHealthyAt: runtimeState.lastHealthyAt,
        safeMode: runtimeState.safeMode,
        release: PLUGIN_VERSION,
      }));
    }

    /** Bounded failure log for the console (never grows with render count). */
    const failureLog = new Set();
    const failureWindow = [];
    function noteFailure(source, error) {
      const now = Date.now();
      while (failureWindow.length > 0 && now - failureWindow[0] > ERROR_BUDGET_WINDOW_MS) failureWindow.shift();
      failureWindow.push(now);
      const message = source + ": " + String(error === undefined || error === null ? "unknown error" : error).slice(0, 240);
      setRuntime({ failures: failureWindow.length, lastError: message });
      if (failureLog.size < 60 && failureLog.has(message) === false) {
        failureLog.add(message);
        try { console.warn(LOG_PREFIX + " pane component failure (" + message + "). The stock view stays in charge; see window.__dshSplitWorkspace.health()."); } catch {}
      }
      if (runtimeState.active === true && runtimeState.safeMode !== true && failureWindow.length >= ERROR_BUDGET_COUNT) {
        enterSafeMode("error-budget");
      }
    }

    /** Crash-loop safe mode: stop, keep the tree, render only the chip. */
    function enterSafeMode(reason) {
      if (runtimeState.safeMode === true) return false;
      setRuntime({ safeMode: true, active: false, chipDismissed: false, helpOpen: false, tipVisible: false });
      persistHealthState();
      try {
        console.warn(LOG_PREFIX + " split view was paused automatically (" + String(reason || "crash")
          + ") so a failing pane can never take the host down. Your layout is kept and the stock view is untouched."
          + " Retry: window.__dshSplitWorkspace.retry() — Disable: window.__dshSplitWorkspace.setEnabled(false)."
          + " See README > Safety, recovery and diagnostics.");
      } catch {}
      return true;
    }

    /** A deliberate activation attempt: persisted before it can crash. */
    let activationMarked = false;
    function markActivationAttempt() {
      if (activationMarked) return;
      activationMarked = true;
      setRuntime({ attempts: runtimeState.attempts + 1, lastAttemptAt: Date.now() });
      persistHealthState();
    }
    /** The workspace stayed up and responsive: reset the crash counter. */
    function markHealthy() {
      if (runtimeState.safeMode === true) return;
      setRuntime({ attempts: 0, lastHealthyAt: Date.now() });
      persistHealthState();
    }
    /** Low-cost periodic health refresh while the workspace is active. */
    function refreshHealthy() {
      if (runtimeState.safeMode === true || runtimeState.active !== true) return;
      setRuntime({ lastHealthyAt: Date.now() });
      persistHealthState();
    }

    /** Kill switch: stops the workspace unconditionally (persisted). */
    function setEnabled(flag) {
      const next = flag !== false;
      storageSet(ENABLED_KEY, next ? "1" : "0");
      setRuntime({ enabled: next, ...(next ? {} : { active: false, helpOpen: false, tipVisible: false, chipDismissed: false }) });
      return next;
    }

    /** Clear the crash counters + safe mode and re-activate the kept tree. */
    function retryWorkspace() {
      activationMarked = false;
      failureWindow.length = 0;
      failureLog.clear();
      storageRemove(HEALTH_KEY);
      storageSet(ENABLED_KEY, "1");
      setRuntime({
        enabled: true,
        safeMode: false,
        active: false,
        geometryBlocked: false,
        attempts: 0,
        lastAttemptAt: 0,
        lastHealthyAt: 0,
        failures: 0,
        lastError: null,
        chipDismissed: false,
        epoch: runtimeState.epoch + 1,
      });
      return true;
    }

    /** Drop the persisted tree + crash counters and stay in the stock view. */
    function resetWorkspace() {
      activationMarked = false;
      failureWindow.length = 0;
      failureLog.clear();
      storageRemove(HEALTH_KEY);
      let cleared = false;
      try {
        treeStore.reset();
        cleared = true;
      } catch {}
      setRuntime({
        safeMode: false,
        active: false,
        geometryBlocked: false,
        attempts: 0,
        lastAttemptAt: 0,
        lastHealthyAt: 0,
        failures: 0,
        lastError: null,
        helpOpen: false,
        tipVisible: false,
        chipDismissed: false,
        epoch: runtimeState.epoch + 1,
      });
      return { reset: cleared, enabled: runtimeState.enabled };
    }

    /** Serialized health, plain JSON-safe data, never throws. */
    function healthSummary() {
      return {
        pluginVersion: PLUGIN_VERSION,
        hostRelease,
        testedHost,
        testedReleases: TESTED_RELEASES.slice(),
        enabled: runtimeState.enabled,
        safeMode: runtimeState.safeMode,
        active: runtimeState.active,
        panelSelected: splitPanelActive(),
        panelWarm: runtimeState.panelWarm === true,
        canvasRepairs: runtimeState.canvasRepairs,
        minimized: runtimeState.minimized === true,
        performance: runtimeState.performance === true,
        resizeFreeze: resizeFreezeOn(),
        geometryBlocked: runtimeState.geometryBlocked === true,
        panes: (() => { try { return treeStore.leafIds().length; } catch { return 0; } })(),
        floats: (() => { try { return floatStore.ids(); } catch { return []; } })(),
        floatLayerMounted: floatLayerMounted,
        appWindow: runtimeState.appWindow === null ? null : Object.assign({}, runtimeState.appWindow),
        blockedReason: (() => { try { return blockedReason(); } catch { return "unknown"; } })(),
        failures: runtimeState.failures,
        lastError: runtimeState.lastError,
        geometry: Object.assign({ ok: false, left: 0, right: 0, top: 0, bottom: 0 }, runtimeState.geometry),
        // Per-pane composer-editor ownership. A pane whose composer host does
        // not own the shared Lexical root is a plain contenteditable: typing
        // paints, Enter/Ctrl+A/the "/" trigger feed are dead. That state used to
        // be invisible here ("green health, dead composer"), so surface it.
        editorRoots: (() => {
          const out = [];
          try {
            for (const [sid, guard] of paneEditorGuards) {
              let root = null;
              try {
                if (guard !== null && guard !== undefined && guard.editor !== null && guard.editor !== undefined
                    && typeof guard.editor.getRootElement === "function") {
                  root = guard.editor.getRootElement();
                }
              } catch {}
              let host = null;
              try {
                const pane = document.querySelector('.dsv-pane[data-dsv-pane="' + String(sid).replace(/"/g, '\\"') + '"]');
                host = pane === null ? null : pane.querySelector("[data-composer-input]");
              } catch {}
              out.push({
                sessionId: sid,
                paneHost: host !== null,
                owned: host !== null && root === host,
                rootInPane: host !== null && root !== null
                  && (root === host || (typeof host.contains === "function" && host.contains(root))),
                root: root === null ? null
                  : (root === host ? "this-pane"
                    : (typeof root.closest === "function" && root.closest(".dsv-pane") !== null ? "other-pane" : "elsewhere")),
              });
            }
          } catch {}
          return out;
        })(),
        // Per-pane host session-window state (openState). Anything not "open"
        // means that pane cannot follow new output; ⟳ reloadPane() recovers it.
        sessionWindows: (() => {
          const out = [];
          try {
            for (const [sid, state] of paneSessionStates) {
              out.push({ sessionId: sid, openState: state.openState, message: state.message });
            }
          } catch {}
          return out;
        })(),
        persistedTree: runtimeState.persistedTree,
        crashGuard: {
          attempts: runtimeState.attempts,
          lastAttemptAt: runtimeState.lastAttemptAt,
          lastHealthyAt: runtimeState.lastHealthyAt,
        },
        release: PLUGIN_VERSION,
      };
    }

    function helpText() {
      return {
        version: PLUGIN_VERSION,
        shortcuts: [
          { keys: "Alt+T", action: "Toggle the focused pane between the full composer and the compact TUI line" },
          { keys: "Alt+Shift+Left/Right/Up/Down", action: "Move keyboard focus to the neighbouring pane" },
        ],
        gestures: [
          "Drag a conversation from the sidebar onto the page to start a split",
          "Drag a pane by its header to move it: its slot closes and a dashed hole previews where it will land",
          "Drag the dividers to resize; ✕ closes a pane; the pane header ❓ opens this help",
        ],
        disable: "window.__dshSplitWorkspace.setEnabled(false) — or localStorage 'dsh.split-workspace.enabled.v1' = \"0\"",
        reset: "window.__dshSplitWorkspace.reset()",
        diagnostics: "window.__dshSplitWorkspace.health()",
        docs: "README — Safety, recovery and diagnostics",
      };
    }

    /** The one reason the workspace is (or is not) taking the viewport. */
    function blockedReason() {
      if (runtimeState.enabled !== true) return "kill-switch";
      if (runtimeState.safeMode === true) return "safe-mode";
      let leaves = 0;
      try { leaves = treeStore.leafIds().length; } catch { return "unknown"; }
      if (leaves < 2) return "no-split";
      if (runtimeState.minimized === true) return "minimized";
      if (runtimeState.panelWarm === true) return "panel";
      if (runtimeState.active !== true || runtimeState.geometry.ok !== true) return "geometry";
      return null;
    }

    /** Publish the latest column measurement into the runtime state. Only
        changed values notify (the geometry path runs on rAF during sidebar
        transitions), so this can never drive a render loop. It also derives
        `geometryBlocked` — B3 "invisible active": a persisted split whose
        column cannot be measured renders NOTHING, so it must not eat the
        user's chords or treat the phantom workspace as active. */
    function noteGeometry(bounds) {
      const next = {
        ok: bounds !== null && bounds !== undefined && bounds.ok === true,
        left: bounds !== null && bounds !== undefined && typeof bounds.left === "number" ? bounds.left : 0,
        right: bounds !== null && bounds !== undefined && typeof bounds.right === "number" ? bounds.right : 0,
        top: bounds !== null && bounds !== undefined && typeof bounds.top === "number" ? bounds.top : 0,
        bottom: bounds !== null && bounds !== undefined && typeof bounds.bottom === "number" ? bounds.bottom : 0,
      };
      let blocked = false;
      try { blocked = treeStore.leafIds().length >= 2 && next.ok !== true; } catch {}
      const current = runtimeState.geometry;
      const same = current.ok === next.ok && current.left === next.left && current.right === next.right
        && current.top === next.top && current.bottom === next.bottom;
      if (same && runtimeState.geometryBlocked === blocked) return;
      setRuntime(same ? { geometryBlocked: blocked } : { geometry: next, geometryBlocked: blocked });
    }

    /** Diagnostics wrapper: every public method returns plain data, never throws. */
    function safeCall(label, fn, fallback) {
      try {
        return fn();
      } catch (error) {
        try { console.warn(LOG_PREFIX + " " + label + " failed:", String(error).slice(0, 160)); } catch {}
        return fallback;
      }
    }

    // ---- boot-time guard -------------------------------------------------
    (function applyBootHealth() {
      const record = readHealthRecord();
      // A different plugin release resets the guard: this build may be the fix,
      // so a crash counter from an older bundle must not latch the user forever.
      if (record.release !== null && record.release !== PLUGIN_VERSION) {
        storageRemove(HEALTH_KEY);
        return;
      }
      runtimeState = Object.assign({}, runtimeState, {
        attempts: record.attempts,
        lastAttemptAt: record.lastAttemptAt,
        lastHealthyAt: record.lastHealthyAt,
        safeMode: record.safeMode,
      });
      // Crash-loop guard: the previous activation never reached healthy, or the
      // same tree was attempted repeatedly => do NOT auto-activate the persisted
      // tree this boot. The tree itself is kept; only the overlay stays off.
      const neverHealthy = record.lastAttemptAt > record.lastHealthyAt;
      if (record.safeMode !== true && (neverHealthy || record.attempts >= 2)) {
        runtimeState = Object.assign({}, runtimeState, { safeMode: true });
        persistHealthState();
      }
      if (runtimeState.safeMode === true) {
        try {
          console.warn(LOG_PREFIX + " split view is paused in SAFE MODE after a previous crash before it could become healthy."
            + " Your layout is kept and the stock view is untouched. Retry: window.__dshSplitWorkspace.retry() —"
            + " Disable: window.__dshSplitWorkspace.setEnabled(false). See README > Safety, recovery and diagnostics.");
        } catch {}
      }
    })();

    if (runtimeState.enabled !== true) {
      try {
        console.info(LOG_PREFIX + " split view is disabled by the kill switch (localStorage '" + ENABLED_KEY
          + "' = \"0\"). Enable it with window.__dshSplitWorkspace.setEnabled(true).");
      } catch {}
    }
    if (hostRelease !== null && testedHost === false) {
      try {
        console.info(LOG_PREFIX + " host release " + hostRelease + " is not in this build's tested list ("
          + TESTED_RELEASES.join(", ") + "). Split view still activates; the crash-loop guard and safe mode are the protection."
          + " If the UI misbehaves: window.__dshSplitWorkspace.health() / retry() / setEnabled(false). See README > Safety, recovery and diagnostics.");
      } catch {}
    }
//#endregion src/client/runtime.js

//#region src/client/tree.js
    // ---------------------------------------------------------------------
    // split-tree store
    // ---------------------------------------------------------------------

    let splitSeq = 0;
    function nextSplitId() {
      splitSeq += 1;
      return "sp" + splitSeq;
    }

    function leafOf(node, out) {
      if (node === null) return out;
      if (node.t === "leaf") out.push(node.id);
      else for (const kid of node.kids) leafOf(kid, out);
      return out;
    }

    function findLeafNode(node, id) {
      if (node === null) return null;
      if (node.t === "leaf") return node.id === id ? node : null;
      for (const kid of node.kids) {
        const found = findLeafNode(kid, id);
        if (found !== null) return found;
      }
      return null;
    }

    function replaceBySid(node, sid, replacer) {
      if (node === null || node.t !== "split") return node;
      if (node.sid === sid) return replacer(node);
      let changed = false;
      const kids = node.kids.map((kid) => {
        const next = replaceBySid(kid, sid, replacer);
        if (next !== kid) changed = true;
        return next;
      });
      return changed ? { t: "split", sid: node.sid, dir: node.dir, kids, sizes: node.sizes.slice() } : node;
    }

    function removeLeaf(node, id) {
      if (node === null) return [null, false];
      if (node.t === "leaf") return [node, false];
      const kids = [];
      let removed = false;
      for (const kid of node.kids) {
        if (kid.t === "leaf" && kid.id === id) {
          removed = true;
          continue;
        }
        const [nextKid, removedHere] = removeLeaf(kid, id);
        removed = removed || removedHere;
        kids.push(nextKid);
      }
      if (!removed) return [node, false];
      if (kids.length === 0) return [null, true];
      if (kids.length === 1) return [kids[0], true];
      const even = 1 / kids.length;
      return [{ t: "split", sid: node.sid, dir: node.dir, kids, sizes: kids.map(() => even) }, true];
    }

    function splitLeafTree(root, leafId, dir, newId, side) {
      const target = findLeafNode(root, leafId);
      if (target === null) return [root, false];
      const fresh = { t: "leaf", id: newId };
      const pair = side === "before" ? [fresh, target] : [target, fresh];
      const replacement = { t: "split", sid: nextSplitId(), dir, kids: pair, sizes: [0.5, 0.5] };
      function walk(node) {
        if (node === null) return null;
        if (node.t === "leaf") return node === target ? replacement : node;
        const kids = node.kids.map(walk);
        for (let i = 0; i < kids.length; i++) {
          if (kids[i] !== node.kids[i]) {
            return { t: "split", sid: node.sid, dir: node.dir, kids, sizes: node.sizes.slice() };
          }
        }
        return node;
      }
      return [walk(root), true];
    }

    /** Session ids are opaque tokens handed out by the host. Persistence is a
        capability grant, so the id grammar stays strict: short strings only,
        no control characters, no separators that could confuse a CSS selector
        or a DOM attribute. */
    function isValidSessionId(id) {
      if (typeof id !== "string" || id === "" || id.length > MAX_SESSION_ID_LENGTH) return false;
      return /^[A-Za-z0-9._:@+-]+$/.test(id);
    }

    /** Validate + bound a persisted split tree.

        Persistence is the only thing that decides whether the plugin covers the
        stock UI at boot, so a stored tree is treated as untrusted input:
          * leaf ids must pass isValidSessionId,
          * ids must be UNIQUE across the whole tree (two panes on one session
            mount two composers on one Lexical editor — the permanently-dead
            composer state the audit describes),
          * at most MAX_TREE_DEPTH levels (a hand-edited or corrupt payload can
            never stack-overflow a recursive render); the number of panes is
            deliberately NOT capped,
          * sizes are normalized again after dropped kids.
        `seen`/`stats` are threaded through the recursion; the caller decides
        whether a repaired tree is kept (repaired) or a null result is discarded. */
    function normalizeTree(value, options) {
      const context = options === undefined || options === null ? {} : options;
      const depth = typeof context.depth === "number" ? context.depth : 0;
      const seen = context.seen instanceof Set ? context.seen : new Set();
      const stats = context.stats !== undefined && context.stats !== null ? context.stats : { duplicates: 0, depthLimited: 0 };
      if (value === null || typeof value !== "object") return null;
      if (depth > MAX_TREE_DEPTH) { stats.depthLimited += 1; return null; }
      if (value.t === "leaf") {
        if (!isValidSessionId(value.id)) return null;
        if (seen.has(value.id)) { stats.duplicates += 1; return null; }
        seen.add(value.id);
        return { t: "leaf", id: value.id };
      }
      if (value.t === "split" && (value.dir === "h" || value.dir === "v") && Array.isArray(value.kids)) {
        const kids = [];
        for (const kid of value.kids) {
          const normalized = normalizeTree(kid, { depth: depth + 1, seen, stats });
          if (normalized !== null) kids.push(normalized);
        }
        if (kids.length === 0) return null;
        if (kids.length === 1) return kids[0];
        const even = 1 / kids.length;
        const sizes = Array.isArray(value.sizes) && value.sizes.length === kids.length
          ? value.sizes.map((s) => (typeof s === "number" && Number.isFinite(s) && s > 0.05 ? s : even))
          : kids.map(() => even);
        const total = sizes.reduce((a, b) => a + b, 0) || 1;
        return {
          t: "split",
          sid: typeof value.sid === "string" && value.sid !== "" ? value.sid : nextSplitId(),
          dir: value.dir,
          kids,
          sizes: sizes.map((s) => s / total),
        };
      }
      return null;
    }

    function replaceLeafId(node, leafId, newId) {
      if (node === null || node === undefined) return null;
      if (node.t === "leaf") return node.id === leafId ? { t: "leaf", id: newId } : node;
      const kids = node.kids.map((kid) => replaceLeafId(kid, leafId, newId));
      let changed = false;
      for (let i = 0; i < kids.length; i++) if (kids[i] !== node.kids[i]) changed = true;
      return changed ? { t: "split", sid: node.sid, dir: node.dir, kids, sizes: node.sizes.slice() } : node;
    }

    function autoLayoutMode(count, aspect) {
      if (count <= 1) return "columns";
      if (count === 2) return aspect >= 1.05 ? "columns" : "rows";
      return "grid";
    }
    function buildArrangedRoot(ids, mode) {
      const leaves = ids.map((id) => ({ t: "leaf", id }));
      const equal = leaves.map(() => 1 / Math.max(1, leaves.length));
      if (leaves.length === 1) return leaves[0];
      if (mode !== "grid" || leaves.length === 2) {
        const dir = mode === "rows" ? "v" : "h";
        return { t: "split", sid: nextSplitId(), dir, kids: leaves, sizes: equal };
      }
      if (leaves.length === 3) {
        return {
          t: "split", sid: nextSplitId(), dir: "v", sizes: [0.5, 0.5],
          kids: [
            { t: "split", sid: nextSplitId(), dir: "h", kids: [leaves[0], leaves[1]], sizes: [0.5, 0.5] },
            leaves[2],
          ],
        };
      }
      // 4+ panes: a balanced row-major grid. Four keeps the familiar 2x2;
      // larger counts grow by roughly sqrt(n) columns, so the grid stays as
      // square as the pane count allows instead of stretching one row.
      const cols = leaves.length === 4 ? 2 : Math.max(2, Math.ceil(Math.sqrt(leaves.length)));
      const rows = Math.ceil(leaves.length / cols);
      const rowKids = [];
      for (let row = 0; row < rows; row += 1) {
        const slice = leaves.slice(row * cols, (row + 1) * cols);
        rowKids.push(slice.length === 1 ? slice[0] : {
          t: "split", sid: nextSplitId(), dir: "h", kids: slice,
          sizes: slice.map(() => 1 / slice.length),
        });
      }
      return {
        t: "split", sid: nextSplitId(), dir: "v", kids: rowKids,
        sizes: rowKids.map(() => 1 / rows),
      };
    }

    function createTreeStore() {
      let state = { root: null, focus: null };
      let revision = 0;
      const listeners = new Set();

      // ---- defensive load: validate, de-duplicate, cap, discard-on-invalid --
      // The persisted tree is the capability grant that decides whether the
      // plugin covers the stock UI at boot; it is never trusted verbatim.
      let persistedStatus = "absent";
      const raw = storageGet(TREE_KEY);
      if (raw !== null) {
        let parsed = null;
        try { parsed = JSON.parse(raw); } catch { parsed = null; }
        const stats = { duplicates: 0, depthLimited: 0 };
        const root = parsed !== null && parsed !== undefined && typeof parsed === "object"
          ? normalizeTree(parsed.root, { depth: 0, seen: new Set(), stats })
          : null;
        if (root !== null && leafOf(root, []).length < 2) {
          // A one-pane tree is not a split. Older builds could persist one
          // after closing the second-to-last pane; that kept the surviving
          // conversation tagged "in split" while nothing rendered. Discard it.
          storageRemove(TREE_KEY);
          persistedStatus = "absent";
          try {
            console.info(LOG_PREFIX + " dropped a persisted one-pane layout on load (a split needs at least two panes).");
          } catch {}
        } else if (root !== null) {
          state = { root, focus: null };
          const repaired = stats.duplicates > 0 || stats.depthLimited > 0;
          persistedStatus = repaired ? "repaired" : "ok";
          if (repaired) {
            try {
              console.warn(LOG_PREFIX + " the saved split layout was repaired on load (duplicate panes dropped: "
                + stats.duplicates + ", too-deep nodes: " + stats.depthLimited + ").");
            } catch {}
            // Persist the repaired tree immediately: the bad payload must never
            // be re-read after a reload.
            storageSet(TREE_KEY, JSON.stringify({ root }));
          }
        } else {
          persistedStatus = "invalid";
          storageRemove(TREE_KEY);
          try {
            console.warn(LOG_PREFIX + " the saved split layout is invalid and was DISCARDED (the stock view stays in charge)."
              + " Reset: window.__dshSplitWorkspace.reset(). See README > Safety, recovery and diagnostics.");
          } catch {}
        }
      }
      setRuntime({ persistedTree: persistedStatus });

      function commit(next, skipPersist) {
        const before = leafOf(state.root, []);
        state = next;
        const ids = leafOf(state.root, []);
        const after = new Set(ids);
        if (state.focus === null || !ids.includes(state.focus)) state = { root: state.root, focus: ids[0] ?? null };
        // EVERY leaf-mutation path funnels through commit, so this is where
        // departed panes are scheduled for resource disposal (the audit's
        // "only the ✕ button tears down" leak: sidebar swaps, closeFocused and
        // movePane all bypassed the old handler).
        for (const id of before) {
          if (!after.has(id)) deferPaneDisposeCheck(id);
        }
        if (runtimeState.maximized !== null && !after.has(runtimeState.maximized)) {
          setRuntime({ maximized: null });
        }
        if (skipPersist !== true) {
          storageSet(TREE_KEY, JSON.stringify({ root: state.root }));
          setRuntime({ persistedTree: state.root === null ? "absent" : "ok" });
        }
        revision += 1;
        for (const listener of [...listeners]) listener();
      }

      /** The split ended because fewer than two panes remain. Clear the WHOLE
          tree (not just the closed pane): a one-pane tree is not a split, and
          keeping it would leave the surviving conversation tagged "in split"
          in the context menu / add-split dialog while nothing renders. */
      function endSplitBecauseTooSmall() {
        const before = leafOf(state.root, []);
        state = { root: null, focus: null };
        for (const id of before) deferPaneDisposeCheck(id);
        storageRemove(TREE_KEY);
        setRuntime({ persistedTree: "absent", maximized: null, minimized: false });
        writeMinimized(false);
        revision += 1;
        for (const listener of [...listeners]) listener();
      }

      return {
        getSnapshot: () => state,
        getRevision: () => revision,
        subscribe(listener) {
          listeners.add(listener);
          return () => {
            listeners.delete(listener);
          };
        },
        leafIds: () => leafOf(state.root, []),
        /** The workspace only takes the viewport when it actually SPLITS:
            two or more panes. With zero or one pane the stock view stays
            untouched (and fully interactive) — see the activation gate notes
            in WorkspaceApp. */
        isActive: () => leafOf(state.root, []).length >= 2,
        /** Hard reset: drop the persisted tree and stay in the stock view. */
        reset() {
          state = { root: null, focus: null };
          storageRemove(TREE_KEY);
          revision += 1;
          setRuntime({ persistedTree: "absent" });
          for (const listener of [...listeners]) listener();
        },
        setFocus(id) {
          if (state.focus === id) return;
          state = { root: state.root, focus: id };
          revision += 1;
          for (const listener of [...listeners]) listener();
        },
        // Swap the focused leaf's session to the native sidebar's current
        // session (click-to-swap). If that session is already a pane, focus it;
        // if there is no focused leaf yet, fall back to addPane.
        swapFocus(id) {
          if (state.focus === id) {
            if (findLeafNode(state.root, id) !== null) return;
          }
          if (findLeafNode(state.root, id) !== null) {
            commit({ root: state.root, focus: id });
            return;
          }
          const focus = state.focus ?? leafOf(state.root, [])[0];
          if (focus === undefined || findLeafNode(state.root, focus) === null) {
            this.addPane(id);
            return;
          }
          const next = replaceLeafId(state.root, focus, id);
          if (next === null) {
            this.addPane(id);
            return;
          }
          commit({ root: next, focus: id });
        },
        addPane(sessionId) {
          if (!isValidSessionId(sessionId)) return;
          // A conversation is either a pane or a float, never both: any path
          // that adds a pane retires its floating window first.
          try { if (floatStore.has(sessionId)) floatStore.remove(sessionId); } catch {}
          if (findLeafNode(state.root, sessionId) !== null) {
            commit({ root: state.root, focus: sessionId });
            return;
          }
          if (state.root === null) {
            commit({ root: { t: "leaf", id: sessionId }, focus: sessionId });
            return;
          }
          const anchor = state.focus ?? leafOf(state.root, [])[0];
          if (anchor === undefined || findLeafNode(state.root, anchor) === null) {
            commit({
              root: { t: "split", sid: nextSplitId(), dir: "h", kids: [state.root, { t: "leaf", id: sessionId }], sizes: [0.5, 0.5] },
              focus: sessionId,
            });
            this.settleAuto();
            return;
          }
          const [next] = splitLeafTree(state.root, anchor, "h", sessionId, "after");
          commit({ root: next, focus: sessionId });
          this.settleAuto();
        },
        settleAuto() {
          const ids = leafOf(state.root, []);
          if (ids.length < 2) return;
          const root = buildArrangedRoot(ids, autoLayoutMode(ids.length, 1.2));
          commit({ root, focus: state.focus !== null && ids.includes(state.focus) ? state.focus : ids[0] });
        },
        // Public `arrange()` compatibility: the menu is gone, so every call
        // re-runs AUTO against the live aspect (an explicit mode is ignored).
        arrange(_mode, aspect) {
          const ids = leafOf(state.root, []);
          if (ids.length === 0) return;
          const root = buildArrangedRoot(ids, autoLayoutMode(ids.length, aspect));
          commit({ root, focus: state.focus !== null && ids.includes(state.focus) ? state.focus : ids[0] });
        },
        splitLeaf(leafId, dir, newId, side) {
          if (!isValidSessionId(newId)) return;
          try { if (floatStore.has(newId)) floatStore.remove(newId); } catch {}
          if (findLeafNode(state.root, newId) !== null) {
            commit({ root: state.root, focus: newId });
            return;
          }
          const [next, ok] = splitLeafTree(state.root, leafId, dir, newId, side);
          // A directional split must keep the direction the user aimed at.
          // settleAuto() used to rewrite every split into the auto layout
          // (2 panes => columns), so dropping on the bottom edge still landed
          // right. Auto-arrange stays on addPane/closeLeaf, where no direction
          // was requested.
          if (ok) commit({ root: next, focus: newId });
        },
        closeLeaf(id) {
          const before = leafOf(state.root, []);
          const [next, removed] = removeLeaf(state.root, id);
          if (!removed) return;
          // Closing the second-to-last pane ends the split: clear every pane
          // instead of keeping an invisible one-pane tree with stale membership.
          if (before.length >= 2 && leafOf(next, []).length < 2) {
            endSplitBecauseTooSmall();
            return;
          }
          commit({ root: next, focus: state.focus });
          this.settleAuto();
        },
        movePane(srcId, dstId, zone) {
          if (srcId === dstId) return;
          const [afterRemove, removed] = removeLeaf(state.root, srcId);
          if (!removed) {
            this.splitLeaf(dstId, zone.dir, srcId, zone.side);
            return;
          }
          if (afterRemove === null) {
            commit({ root: { t: "leaf", id: dstId }, focus: state.focus });
            this.splitLeaf(dstId, zone.dir, srcId, zone.side);
            return;
          }
          const [next, ok] = splitLeafTree(afterRemove, dstId, zone.dir, srcId, zone.side);
          if (ok) commit({ root: next, focus: state.focus });
        },
        /** Commit a tree that was computed OUTSIDE the store (the live drag
            preview). The preview already knows the exact tree the drop must
            produce, so recomputing it here could only introduce a mismatch
            (the split ids are fresh, and a set of new ids would remount the
            panes the preview was showing). */
        replaceRoot(root) {
          if (root === null) return;
          commit({ root, focus: state.focus });
        },
        setSizes(sid, sizes) {
          const root = replaceBySid(state.root, sid, (node) => ({ t: "split", sid: node.sid, dir: node.dir, kids: node.kids, sizes }));
          if (root !== state.root) commit({ root, focus: state.focus }, true); // live drag: no persist per move
        },
        persistNow() {
          storageSet(TREE_KEY, JSON.stringify({ root: state.root }));
        },
      };
    }

    const treeStore = createTreeStore();
//#endregion src/client/tree.js

//#region src/client/pending.js
    // ---------------------------------------------------------------------
    // pending split + launcher state (0.5.0)
    //
    // "Add to split" on a session row is only meaningful once a split exists.
    // While the workspace is inactive the first pick is parked in this store
    // (the "pending split") and the SECOND pick starts the split; the footer
    // button shows the pending count so the parked pick is never invisible.
    // The launcher store drives the footer menu and the multi-select dialog;
    // both render through the always-mounted shell overlay seat, so the
    // sidebar's clipping/stacking can never cut them.
    // ---------------------------------------------------------------------

    const pendingSplitStore = (() => {
      let ids = [];
      const listeners = new Set();
      const emit = () => {
        for (const listener of [...listeners]) {
          try { listener(); } catch {}
        }
      };
      return {
        getSnapshot: () => ids,
        subscribe(listener) {
          if (typeof listener !== "function") return () => {};
          listeners.add(listener);
          return () => { listeners.delete(listener); };
        },
        has: (id) => ids.indexOf(id) !== -1,
        /** @returns {boolean} true when the id was newly parked. */
        add(id) {
          if (!isValidSessionId(id) || ids.indexOf(id) !== -1) return false;
          ids = ids.concat([id]);
          emit();
          return true;
        },
        remove(id) {
          if (ids.indexOf(id) === -1) return false;
          ids = ids.filter((entry) => entry !== id);
          emit();
          return true;
        },
        clear() {
          if (ids.length === 0) return;
          ids = [];
          emit();
        },
        size: () => ids.length,
        ids: () => ids.slice(),
      };
    })();

    /** Footer-menu / add-dialog request. `mode`: closed | menu | dialog. */
    let launcherState = { mode: "closed", rect: null, source: null };
    const launcherListeners = new Set();
    function setLauncherState(next) {
      const same = launcherState.mode === next.mode
        && launcherState.source === next.source
        && launcherState.rect === next.rect;
      if (same) return launcherState;
      launcherState = next;
      for (const listener of [...launcherListeners]) {
        try { listener(); } catch {}
      }
      return launcherState;
    }
    function useLauncherState() {
      return React.useSyncExternalStore(
        (listener) => { launcherListeners.add(listener); return () => { launcherListeners.delete(listener); }; },
        () => launcherState,
        () => launcherState,
      );
    }
    function closeLauncher() {
      setLauncherState({ mode: "closed", rect: null, source: null });
    }
    function openLauncherMenu(anchorEl) {
      let rect = null;
      try {
        rect = anchorEl !== null && anchorEl !== undefined && typeof anchorEl.getBoundingClientRect === "function"
          ? anchorEl.getBoundingClientRect() : null;
      } catch { rect = null; }
      setLauncherState({ mode: "menu", rect, source: "footer" });
    }
    function openAddSplitDialog(source) {
      setLauncherState({ mode: "dialog", rect: null, source: source === "footer" ? "footer" : "session" });
    }
    function openRestartDialog() {
      setLauncherState({ mode: "restart", rect: null, source: "footer" });
    }

    // ---------------------------------------------------------------------
    // floating windows (0.6.0)
    //
    // DSH has no second native window: the Desktop main window denies
    // window.open() and the Web client has no per-session deep link, so a
    // "window" here is an in-app floating surface rendered by the
    // always-mounted shell.overlay seat. It hosts the SAME native ChatPane the
    // split re-hosts, and it is mutually exclusive with a split pane for one
    // session: entering a float detaches the pane, docking it back re-attaches
    // it. Geometry lives in viewport CSS pixels, persisted under FLOAT_KEY and
    // clamped to the conversation column on every gesture/resize.
    // ---------------------------------------------------------------------

    const FLOAT_W = 680;
    const FLOAT_H = 620;
    const FLOAT_MIN_W = 320;
    const FLOAT_MIN_H = 220;

    function readFloatWindows() {
      const raw = storageGet(FLOAT_KEY);
      if (!raw) return [];
      let parsed = null;
      try { parsed = JSON.parse(raw); } catch { return []; }
      const list = parsed !== null && parsed !== undefined && Array.isArray(parsed.windows) ? parsed.windows : [];
      const out = [];
      for (const entry of list) {
        if (entry === null || typeof entry !== "object") continue;
        const id = entry.id;
        if (!isValidSessionId(id)) continue;
        if (out.some((win) => win.id === id)) continue;
        const x = Number(entry.x);
        const y = Number(entry.y);
        const w = Number(entry.w);
        const h = Number(entry.h);
        const z = Number(entry.z);
        out.push({
          id,
          x: Number.isFinite(x) ? x : 0,
          y: Number.isFinite(y) ? y : 0,
          w: Number.isFinite(w) && w >= FLOAT_MIN_W ? w : FLOAT_W,
          h: Number.isFinite(h) && h >= FLOAT_MIN_H ? h : FLOAT_H,
          z: Number.isFinite(z) ? z : out.length + 1,
        });
      }
      return out;
    }

    const floatStore = (() => {
      let windows = readFloatWindows();
      let focused = windows.length > 0 ? windows[windows.length - 1].id : null;
      let persistTimer = 0;
      const listeners = new Set();
      let snapshot = Object.freeze({ windows: windows.slice(), focused });
      const emit = () => {
        for (const listener of [...listeners]) {
          try { listener(); } catch {}
        }
      };
      const publish = () => {
        snapshot = Object.freeze({ windows: windows.slice(), focused });
        emit();
      };
      const write = () => {
        persistTimer = 0;
        try { storageSet(FLOAT_KEY, JSON.stringify({ windows })); } catch {}
      };
      const schedulePersist = (immediate) => {
        if (persistTimer !== 0) {
          try { window.clearTimeout(persistTimer); } catch {}
          persistTimer = 0;
        }
        if (immediate === true) { write(); return; }
        try { persistTimer = window.setTimeout(write, 200); } catch { write(); }
      };
      const find = (id) => windows.find((win) => win.id === id);
      return {
        getSnapshot: () => snapshot,
        subscribe(listener) {
          if (typeof listener !== "function") return () => {};
          listeners.add(listener);
          return () => { listeners.delete(listener); };
        },
        ids: () => windows.map((win) => win.id),
        size: () => windows.length,
        has: (id) => windows.some((win) => win.id === id),
        focusedId: () => focused,
        add(id, rect) {
          if (!isValidSessionId(id) || windows.some((win) => win.id === id)) return false;
          const max = windows.reduce((acc, win) => Math.max(acc, win.z), 0);
          windows = windows.concat([{
            id,
            x: rect !== null && rect !== undefined && Number.isFinite(rect.x) ? rect.x : 0,
            y: rect !== null && rect !== undefined && Number.isFinite(rect.y) ? rect.y : 0,
            w: rect !== null && rect !== undefined && Number.isFinite(rect.w) ? rect.w : FLOAT_W,
            h: rect !== null && rect !== undefined && Number.isFinite(rect.h) ? rect.h : FLOAT_H,
            z: max + 1,
          }]);
          focused = id;
          publish();
          schedulePersist(false);
          return true;
        },
        remove(id) {
          const next = windows.filter((win) => win.id !== id);
          if (next.length === windows.length) return false;
          windows = next;
          if (focused === id) {
            const top = windows.reduce((acc, win) => (acc === null || win.z > acc.z ? win : acc), null);
            focused = top === null ? null : top.id;
          }
          publish();
          schedulePersist(true);
          return true;
        },
        clear() {
          const had = windows.length > 0 || focused !== null;
          windows = [];
          focused = null;
          if (had) {
            publish();
            schedulePersist(true);
          }
        },
        focus(id) {
          const target = find(id);
          if (target === undefined) {
            focused = null;
            publish();
            return;
          }
          const max = windows.reduce((acc, win) => Math.max(acc, win.z), 0);
          if (target.z !== max || focused !== id) {
            target.z = max + 1;
            focused = id;
            publish();
            schedulePersist(false);
          }
        },
        setRect(id, rect, immediate) {
          const target = find(id);
          if (target === undefined) return;
          if (target.x === rect.x && target.y === rect.y && target.w === rect.w && target.h === rect.h) return;
          target.x = rect.x;
          target.y = rect.y;
          target.w = rect.w;
          target.h = rect.h;
          windows = windows.slice();
          publish();
          schedulePersist(immediate === true);
        },
        persistNow() {
          if (persistTimer !== 0) {
            try { window.clearTimeout(persistTimer); } catch {}
            persistTimer = 0;
          }
          write();
        },
      };
    })();

    function useFloats() {
      return React.useSyncExternalStore(floatStore.subscribe, floatStore.getSnapshot, floatStore.getSnapshot);
    }

    /** Keep a rect inside the conversation column (the same work area the
        restore chip uses; falls back to the viewport below the title bar). */
    function clampFloatRect(rect, work) {
      const width = Math.max(FLOAT_MIN_W, Math.min(rect.w, Math.max(FLOAT_MIN_W, work.width)));
      const height = Math.max(FLOAT_MIN_H, Math.min(rect.h, Math.max(FLOAT_MIN_H, work.height)));
      const x = Math.round(Math.min(Math.max(rect.x, work.left), Math.max(work.left, work.left + work.width - width)));
      const y = Math.round(Math.min(Math.max(rect.y, work.top), Math.max(work.top, work.top + work.height - height)));
      return { x, y, w: Math.round(width), h: Math.round(height) };
    }

    function defaultFloatRect() {
      const work = chipWorkRect();
      const w = Math.min(FLOAT_W, Math.max(FLOAT_MIN_W, Math.round(work.width * 0.74)));
      const h = Math.min(FLOAT_H, Math.max(FLOAT_MIN_H, Math.round(work.height * 0.74)));
      // Cascade successive windows so a second float never lands exactly on
      // the first one (the user can still drag them anywhere afterwards).
      let index = 0;
      try { index = floatStore.size(); } catch {}
      const offset = (index % 8) * 28;
      const x = work.left + Math.round((work.width - w) / 2) + offset;
      const y = work.top + Math.round(Math.max(0, (work.height - h) * 0.16)) + Math.round(offset * 0.5);
      return clampFloatRect({ x, y, w, h }, work);
    }

    /** Enter floating-window mode. A split pane (or a parked pending pick) is
        detached first so the same conversation is never hosted twice. */
    function floatSession(sessionId) {
      if (!isValidSessionId(sessionId)) return false;
      closeAppWindowFor(sessionId);
      prepareExplicitSplit();
      if (floatStore.has(sessionId)) {
        floatStore.focus(sessionId);
        return false;
      }
      pendingSplitStore.remove(sessionId);
      try {
        if (treeStore.leafIds().indexOf(sessionId) !== -1) treeStore.closeLeaf(sessionId);
      } catch {}
      try {
        const remaining = treeStore.leafIds();
        if (remaining.length > 0 && remaining.length < 2) treeStore.reset();
      } catch {}
      floatStore.add(sessionId, defaultFloatRect());
      showPaneToast(t("floatEntered"), true);
      return true;
    }

    /** Close a float without putting it back into the split. */
    function closeFloatWindow(sessionId, options) {
      if (!floatStore.has(sessionId)) return false;
      floatStore.remove(sessionId);
      if (options === undefined || options.silent !== true) showPaneToast(t("floatClosed"), true);
      return true;
    }

    /** Switch one float back to split mode: append it to a live split, or
        rebuild/start from the pending pick when no split is running yet. */
    function dockFloatToSplit(sessionId) {
      if (!isValidSessionId(sessionId)) return false;
      if (!floatStore.has(sessionId)) return false;
      floatStore.remove(sessionId);
      const leaves = treeStore.leafIds();
      if (leaves.indexOf(sessionId) !== -1) {
        try { treeStore.setFocus(sessionId); } catch {}
        return true;
      }
      if (leaves.length > 0) {
        prepareExplicitSplit();
        unminimizeForSplit();
        try { treeStore.addPane(sessionId); } catch {}
        showPaneToast(t("floatDocked"), true);
        return true;
      }
      const pending = pendingSplitStore.ids().filter((id) => id !== sessionId);
      if (pending.length > 0) {
        pendingSplitStore.clear();
        buildSplitFromSessions(pending.concat([sessionId]));
        showPaneToast(t("floatDocked"), true);
        return true;
      }
      pendingSplitStore.add(sessionId);
      showPaneToast(t("pendingAdded"), true);
      return true;
    }

    /** Leave every in-app surface (split pane, pending pick, float) because the
        conversation now lives in a separate system window. The split ends
        through closeLeaf's own too-small rule when only one pane would remain. */
    function detachSessionForSystemWindow(sessionId) {
      try { if (floatStore.has(sessionId)) floatStore.remove(sessionId); } catch {}
      pendingSplitStore.remove(sessionId);
      try {
        const leaves = treeStore.leafIds();
        if (leaves.indexOf(sessionId) !== -1) treeStore.closeLeaf(sessionId);
        else if (leaves.length > 0 && leaves.length < 2) treeStore.reset();
      } catch {}
    }

    /** Open one conversation in the in-app independent window.
        DSH Desktop exposes no BrowserWindow API to plugins and denies
        window.open, so a real OS window is impossible here. The independent
        window is a first-class surface inside the application (no browser
        dependency): close / minimize / maximize-restore / fullscreen, and the
        same native conversation component. */
    function openSystemWindow(sessionId) {
      if (!isValidSessionId(sessionId)) return Promise.resolve(false);
      detachSessionForSystemWindow(sessionId);
      const opened = openAppWindow(sessionId);
      if (opened === true) showPaneToast(t("systemWindowOpened"), true);
      return Promise.resolve(opened === true);
    }

    let floatLayerMounted = false;

    // One gesture at a time (move or resize); the element that captured the
    // pointer owns it until pointerup/cancel.
    let floatGesture = null;
    function beginFloatGesture(sessionId, mode, event) {
      if (event === null || event === undefined || event.button !== 0) return;
      const state = floatStore.getSnapshot();
      const win = state.windows.find((entry) => entry.id === sessionId);
      if (win === undefined) return;
      const target = event.target;
      if (mode === "move" && target !== null && target !== undefined && typeof target.closest === "function"
          && target.closest("button,input,.dsv-pane-title-text") !== null) return;
      event.preventDefault();
      floatGesture = {
        id: sessionId,
        mode,
        pointerId: event.pointerId,
        sx: event.clientX,
        sy: event.clientY,
        start: { x: win.x, y: win.y, w: win.w, h: win.h },
        work: chipWorkRect(),
      };
      floatStore.focus(sessionId);
      try { event.currentTarget.setPointerCapture(event.pointerId); } catch {}
    }
    function moveFloatGesture(event) {
      const gesture = floatGesture;
      if (gesture === null || gesture.pointerId !== event.pointerId) return;
      const dx = event.clientX - gesture.sx;
      const dy = event.clientY - gesture.sy;
      let next;
      if (gesture.mode === "move") {
        next = { x: gesture.start.x + dx, y: gesture.start.y + dy, w: gesture.start.w, h: gesture.start.h };
      } else {
        let left = gesture.start.x;
        let top = gesture.start.y;
        let right = gesture.start.x + gesture.start.w;
        let bottom = gesture.start.y + gesture.start.h;
        if (gesture.mode.indexOf("e") !== -1) right = Math.max(left + FLOAT_MIN_W, gesture.start.x + gesture.start.w + dx);
        if (gesture.mode.indexOf("w") !== -1) left = Math.min(right - FLOAT_MIN_W, gesture.start.x + dx);
        if (gesture.mode.indexOf("s") !== -1) bottom = Math.max(top + FLOAT_MIN_H, gesture.start.y + gesture.start.h + dy);
        if (gesture.mode.indexOf("n") !== -1) top = Math.min(bottom - FLOAT_MIN_H, gesture.start.y + dy);
        next = { x: left, y: top, w: right - left, h: bottom - top };
      }
      floatStore.setRect(gesture.id, clampFloatRect(next, gesture.work), false);
    }
    function endFloatGesture(event) {
      const gesture = floatGesture;
      if (gesture === null || (event !== undefined && event.pointerId !== gesture.pointerId)) return;
      floatGesture = null;
      try { event.currentTarget.releasePointerCapture(event.pointerId); } catch {}
      floatStore.persistNow();
    }

    let dragPayload = null; // { kind: 'session' | 'pane', id }
//#endregion src/client/pending.js

//#region src/client/drag-reflow.js
    // ---------------------------------------------------------------------
    // live pane reflow
    //
    // Dragging a pane by its header behaves like dragging a grid tile: the
    // dragged pane's slot closes immediately (the remaining panes fill it),
    // and moving over another pane opens a hole on the side the gesture is
    // heading for, so the destination is visible before the mouse is
    // released. The preview is PURE GEOMETRY — the React tree is untouched
    // until the drop. Rebuilding the tree on every hover would remount every
    // re-hosted ChatView (transcript reload, composer state) and would make
    // the preview jitter; the wrappers are absolutely placed for the length
    // of the drag instead, and the real tree is swapped in once on drop.
    // ---------------------------------------------------------------------
    const REFLOW_HOLE_ID = "__dsv_hole__";
    const reflowState = {
      active: false,     // drag is ours; document listeners act on it
      armed: false,      // preview applied (never inside dragstart itself)
      settling: false,   // cancel animation is running, class still applied
      sourceId: null,
      root: null,        // tree snapshot taken at drag start
      canvas: null,
      canvasRect: null,  // client rect of the canvas at drag start
      originalRects: null, // leaf id -> { left, top, width, height } (canvas space)
      sourceRect: null,  // the dragged pane's slot at drag start
      collapsedRects: null, // layout after removing the source (what is on screen)
      leftSource: false, // pointer has left the source slot at least once
      wrappers: null,    // leaf id -> .dsv-pane-wrap element
      rects: null,       // geometry currently applied
      hole: null,
      targetId: null,
      zone: null,        // { dir, side, label }
      acc: { x: 0, y: 0 }, // movement since the last direction decision
      direction: null,   // last committed gesture direction (pauses keep it)
      last: null,
      start: null,
      timer: 0,          // settle animation timer
      pendingTimer: 0,   // deferred dragend finish (a drop may arrive after it)
      dropped: false,
      overCount: 0,
      dropCount: 0,
      endCount: 0,
      lastOver: null,
      lastDrop: null,
    };

    function setReflowBox(el, rect) {
      // Diff before writing. Every write invalidates style/layout for the
      // whole pane (and its transcript), so a zone change used to dirty all
      // panes even when only one box actually moved.
      const prev = el.__dsvReflowBox;
      if (prev !== undefined
        && prev.left === rect.left && prev.top === rect.top
        && prev.width === rect.width && prev.height === rect.height) return;
      el.__dsvReflowBox = { left: rect.left, top: rect.top, width: rect.width, height: rect.height };
      el.style.setProperty("--dsv-rl", rect.left + "px");
      el.style.setProperty("--dsv-rt", rect.top + "px");
      el.style.setProperty("--dsv-rw", rect.width + "px");
      el.style.setProperty("--dsv-rh", rect.height + "px");
    }
    function clearReflowBox(el) {
      delete el.__dsvReflowBox;
      el.style.removeProperty("--dsv-rl");
      el.style.removeProperty("--dsv-rt");
      el.style.removeProperty("--dsv-rw");
      el.style.removeProperty("--dsv-rh");
    }
    /** True while a pane-drag preview is laying panes out. Geometry-derived
        React state and dock measurements are frozen for the duration: every
        preview frame would otherwise re-render each pane and re-measure its
        composer, which is what made a drag feel heavy. */
    function inLiveReflow(el) {
      try {
        return el !== null && el !== undefined && typeof el.closest === "function"
          && el.closest(".dsv-canvas.dsv-reflowing") !== null;
      } catch { return false; }
    }

    function reflowWrappers(canvas) {
      const map = new Map();
      for (const el of canvas.querySelectorAll(".dsv-pane-wrap[data-dsv-leaf]")) {
        map.set(el.getAttribute("data-dsv-leaf"), el);
      }
      return map;
    }

    /** Rects for a tree laid out in `box`, measured in canvas space. Mirrors
        RenderSplit/childStyle: dividers take GAP px out of the axis, the
        kids split the rest by ratio. */
    function reflowLayoutRects(node, box, out) {
      if (node === null || node === undefined) return out;
      if (node.t === "leaf") {
        out[node.id] = { left: box.left, top: box.top, width: box.width, height: box.height };
        return out;
      }
      const kids = Array.isArray(node.kids) ? node.kids : [];
      if (kids.length === 1) {
        reflowLayoutRects(kids[0], box, out);
        return out;
      }
      const horizontal = node.dir === "h";
      const avail = Math.max(0, (horizontal ? box.width : box.height) - GAP * (kids.length - 1));
      const sizes = Array.isArray(node.sizes) && node.sizes.length === kids.length
        ? node.sizes
        : kids.map(() => 1 / kids.length);
      let offset = 0;
      for (let i = 0; i < kids.length; i++) {
        const size = Math.max(0, sizes[i] * avail);
        reflowLayoutRects(
          kids[i],
          horizontal
            ? { left: box.left + offset, top: box.top, width: size, height: box.height }
            : { left: box.left, top: box.top + offset, width: box.width, height: size },
          out,
        );
        offset += size + GAP;
      }
      return out;
    }

    function reflowZoneFor(direction) {
      if (direction === "left") return { dir: "h", side: "before", label: "dropSplitLeft" };
      if (direction === "right") return { dir: "h", side: "after", label: "dropSplitRight" };
      if (direction === "up") return { dir: "v", side: "before", label: "dropSplitTop" };
      if (direction === "down") return { dir: "v", side: "after", label: "dropSplitBottom" };
      return null;
    }

    /** The tree the drop would produce: the source is removed first (its slot
        closes) and then re-inserted beside the target — the same arithmetic
        as treeStore.movePane, with the new leaf named either the preview's
        placeholder or the real session id. */
    function reflowTree(root, sourceId, targetId, zone, newLeafId) {
      if (root === null) return null;
      const [base] = removeLeaf(root, sourceId);
      if (targetId === null || zone === null) return base;
      if (base === null) return null;
      const [tree, ok] = splitLeafTree(base, targetId, zone.dir, newLeafId, zone.side);
      return ok ? tree : base;
    }

    /** Commit a direction after ~8px of movement, whichever way that motion
        pointed. Accumulating (rather than reading the last event) makes slow
        drags work, keeps a pause from erasing the hole, and lets a deliberate
        L-shaped move switch the drop side in one gesture. */
    function reflowNoteMotion(dx, dy) {
      reflowState.acc.x += dx;
      reflowState.acc.y += dy;
      if (Math.hypot(reflowState.acc.x, reflowState.acc.y) < 8) return;
      const ax = Math.abs(reflowState.acc.x);
      const ay = Math.abs(reflowState.acc.y);
      if (ax >= ay) reflowState.direction = reflowState.acc.x >= 0 ? "right" : "left";
      else reflowState.direction = reflowState.acc.y >= 0 ? "down" : "up";
      reflowState.acc.x = 0;
      reflowState.acc.y = 0;
    }

    function reflowHole() {
      if (reflowState.hole !== null && reflowState.hole.isConnected) return reflowState.hole;
      const hole = document.createElement("div");
      hole.className = "dsv-reflow-hole";
      hole.dataset.plugin = PLUGIN_ID;
      hole.dataset.dsvFixed = "true";
      const label = document.createElement("span");
      label.className = "dsv-drop-label";
      hole.appendChild(label);
      hole.hidden = true;
      document.body.appendChild(hole);
      reflowState.hole = hole;
      return hole;
    }

    function reflowApply(tree, zone) {
      const canvas = reflowState.canvas;
      if (canvas === null || tree === null || reflowState.canvasRect === null) return;
      const rects = reflowLayoutRects(tree, { left: 0, top: 0, width: reflowState.canvasRect.width, height: reflowState.canvasRect.height }, {});
      for (const [id, el] of reflowState.wrappers) {
        const rect = rects[id];
        if (rect !== undefined) setReflowBox(el, rect);
      }
      const holeRect = zone !== null ? rects[REFLOW_HOLE_ID] : undefined;
      const hole = reflowHole();
      if (holeRect === undefined) {
        hole.hidden = true;
      } else {
        hole.hidden = false;
        const left = reflowState.canvasRect.left + holeRect.left;
        const top = reflowState.canvasRect.top + holeRect.top;
        hole.style.left = left + "px";
        hole.style.top = top + "px";
        hole.style.width = holeRect.width + "px";
        hole.style.height = holeRect.height + "px";
        hole.firstChild.textContent = t(zone.label);
      }
      reflowState.rects = rects;
    }

    function beginPaneReflow(sessionId, frameEl) {
      try {
        if (!treeStore.isActive()) return;
        if (runtimeState.maximized !== null) return;
        if (frameEl === null || frameEl === undefined || typeof frameEl.closest !== "function") return;
        const canvas = frameEl.closest(".dsv-canvas");
        if (canvas === null) return;
        endPaneReflow(false);
        const origin = canvas.getBoundingClientRect();
        const wrappers = reflowWrappers(canvas);
        if (wrappers.size < 2) return;
        const rects = {};
        for (const [id, el] of wrappers) {
          const r = el.getBoundingClientRect();
          rects[id] = { left: r.left - origin.left, top: r.top - origin.top, width: r.width, height: r.height };
        }
        reflowState.active = true;
        reflowState.armed = false;
        reflowState.settling = false;
        reflowState.sourceId = sessionId;
        reflowState.root = treeStore.getSnapshot().root;
        reflowState.canvas = canvas;
        reflowState.canvasRect = origin;
        reflowState.originalRects = rects;
        reflowState.sourceRect = rects[sessionId] !== undefined ? rects[sessionId] : null;
        const [baseTree] = removeLeaf(reflowState.root, sessionId);
        reflowState.collapsedRects = baseTree === null
          ? {}
          : reflowLayoutRects(baseTree, { left: 0, top: 0, width: origin.width, height: origin.height }, {});
        reflowState.leftSource = false;
        reflowState.wrappers = wrappers;
        reflowState.rects = null;
        reflowState.targetId = null;
        reflowState.zone = null;
        reflowState.acc = { x: 0, y: 0 };
        reflowState.direction = null;
        reflowState.last = null;
        reflowState.start = null;
        reflowState.timer = 0;
        reflowState.pendingTimer = 0;
        reflowState.dropped = false;
        reflowState.overCount = 0;
        reflowState.dropCount = 0;
        reflowState.endCount = 0;
        reflowState.lastOver = null;
        reflowState.lastDrop = null;
      } catch {
        endPaneReflow(false);
      }
    }

    /** First dragover: the drag is definitely in flight, so hiding the drag
        source now can no longer cancel it. Seed the absolute boxes with the
        live flex geometry, force one layout, then let the collapse run. */
    function reflowArm() {
      if (!reflowState.active || reflowState.armed) return;
      const canvas = reflowState.canvas;
      if (canvas === null || !canvas.isConnected) {
        endPaneReflow(false);
        return;
      }
      reflowState.wrappers = reflowWrappers(canvas);
      canvas.classList.add("dsv-reflowing");
      document.body.classList.add("dsv-layout-previewing");
      for (const [id, el] of reflowState.wrappers) {
        const rect = reflowState.originalRects[id];
        if (rect !== undefined) setReflowBox(el, rect);
        if (id === reflowState.sourceId) {
          el.setAttribute("data-dsv-source", "");
          el.style.opacity = "0";
          el.style.pointerEvents = "none";
        }
      }
      // Positions transitioned from `auto` do not animate: establish the
      // start values with a synchronous layout read first.
      void canvas.offsetWidth;
      reflowApply(reflowTree(reflowState.root, reflowState.sourceId, null, null, REFLOW_HOLE_ID), null);
      reflowState.armed = true;
    }

    function updatePaneReflow(event) {
      if (!reflowState.active) return;
      if (!reflowState.armed) reflowArm();
      if (!reflowState.active || !reflowState.armed) return;
      const origin = reflowState.canvasRect;
      if (origin === null) return;
      const x = event.clientX;
      const y = event.clientY;
      reflowState.overCount += 1;
      reflowState.lastOver = { x: Math.round(x), y: Math.round(y) };
      if (reflowState.start === null) {
        reflowState.start = { x, y };
        reflowState.last = { x, y, t: event.timeStamp };
      } else {
        reflowNoteMotion(x - reflowState.last.x, y - reflowState.last.y);
        reflowState.last = { x, y, t: event.timeStamp };
      }
      const moved = Math.hypot(x - reflowState.start.x, y - reflowState.start.y);
      if (moved < 8) return;
      const rx = x - origin.left;
      const ry = y - origin.top;
      const sourceRect = reflowState.sourceRect;
      if (sourceRect !== null
        && (rx < sourceRect.left || rx > sourceRect.left + sourceRect.width
          || ry < sourceRect.top || ry > sourceRect.top + sourceRect.height)) {
        // The source slot answers "no target" only UNTIL the pointer leaves
        // it once. After that the same screen area belongs to the pane that
        // expanded into it, so dragging back over the old slot must show a
        // hole again (the returned-to-home case).
        reflowState.leftSource = true;
      }
      // Hit-test the COLLAPSED layout: that is exactly what the screen shows
      // after the source slot closed, and it is fixed for the whole drag, so
      // the preview can never steer its own next target.
      let targetId = null;
      if (reflowState.leftSource && rx >= 0 && ry >= 0 && rx <= origin.width && ry <= origin.height) {
        for (const [id, rect] of Object.entries(reflowState.collapsedRects)) {
          if (rx >= rect.left && rx <= rect.left + rect.width && ry >= rect.top && ry <= rect.top + rect.height) {
            targetId = id;
            break;
          }
        }
      }
      // A pause before release can deliver one final zero-delta dragover;
      // letting that erase the direction would close the hole under the
      // cursor and drop as a no-op. reflowNoteMotion only commits on movement.
      const direction = reflowState.direction;
      const zone = targetId !== null && direction !== null ? reflowZoneFor(direction) : null;
      const sameZone = zone === null
        ? reflowState.zone === null
        : reflowState.zone !== null && reflowState.zone.label === zone.label;
      if (targetId === reflowState.targetId && sameZone) return;
      reflowState.targetId = targetId;
      reflowState.zone = zone;
      reflowApply(reflowTree(reflowState.root, reflowState.sourceId, targetId, zone, REFLOW_HOLE_ID), zone);
    }

    function sameTreeShape(a, b) {
      if (a === b) return true;
      if (a === null || b === null || a === undefined || b === undefined) return false;
      if (a.t !== b.t) return false;
      if (a.t === "leaf") return a.id === b.id;
      if (a.dir !== b.dir || !Array.isArray(a.kids) || !Array.isArray(b.kids) || a.kids.length !== b.kids.length) return false;
      for (let i = 0; i < a.kids.length; i += 1) {
        if (!sameTreeShape(a.kids[i], b.kids[i])) return false;
      }
      return true;
    }

    function collapsePaneReflow() {
      const state = reflowState;
      if (state.timer !== 0) {
        try { window.clearTimeout(state.timer); } catch {}
        state.timer = 0;
      }
      if (state.pendingTimer !== 0) {
        try { window.clearTimeout(state.pendingTimer); } catch {}
        state.pendingTimer = 0;
      }
      const canvas = state.canvas;
      if (canvas !== null) canvas.classList.remove("dsv-reflowing", "dsv-reflow-settling");
      document.body.classList.remove("dsv-layout-previewing");
      scheduleTocGripSync(260);
      if (state.wrappers !== null) {
        for (const el of state.wrappers.values()) {
          if (el !== null && el !== undefined) {
            el.removeAttribute("data-dsv-source");
            el.style.opacity = "";
            el.style.pointerEvents = "";
            clearReflowBox(el);
          }
        }
      }
      if (state.hole !== null) {
        const hole = state.hole;
        state.hole = null;
        try { hole.remove(); } catch {}
      }
      state.active = false;
      state.armed = false;
      state.settling = false;
      state.sourceId = null;
      state.root = null;
      state.canvas = null;
      state.canvasRect = null;
      state.originalRects = null;
      state.sourceRect = null;
      state.collapsedRects = null;
      state.leftSource = false;
      state.wrappers = null;
      state.rects = null;
      state.targetId = null;
      state.zone = null;
      state.last = null;
      state.start = null;
      state.direction = null;
      state.acc = { x: 0, y: 0 };
      state.dropped = false;
    }

    /** End the drag: on a drop the committed tree already equals the preview,
        so the class is removed in the same frame as the commit. On a cancel,
        the panes glide back to the boxes measured at drag start first. */
    function endPaneReflow(animateBack) {
      if (!reflowState.active && !reflowState.settling) return;
      const canAnimate = animateBack !== false
        && reflowState.armed
        && reflowState.canvas !== null
        && reflowState.canvas.isConnected
        && reflowState.wrappers !== null
        && reflowState.originalRects !== null
        && !prefersReducedMotion();
      if (!canAnimate) {
        collapsePaneReflow();
        return;
      }
      // Arm the transition only for the glide-back, never for the live
      // preview (see the stylesheet comment).
      const settleCanvas = reflowState.canvas;
      if (settleCanvas !== null && settleCanvas.isConnected) settleCanvas.classList.add("dsv-reflow-settling");
      for (const [id, el] of reflowState.wrappers) {
        const rect = reflowState.originalRects[id];
        if (rect !== undefined) setReflowBox(el, rect);
        el.removeAttribute("data-dsv-source");
        el.style.opacity = "";
        el.style.pointerEvents = "";
      }
      if (reflowState.hole !== null) reflowState.hole.hidden = true;
      reflowState.active = false;
      reflowState.settling = true;
      reflowState.timer = window.setTimeout(() => {
        reflowState.timer = 0;
        collapsePaneReflow();
      }, 220);
    }

    function dropPaneReflow() {
      if (!reflowState.active && !reflowState.settling) return;
      if (reflowState.pendingTimer !== 0) {
        try { window.clearTimeout(reflowState.pendingTimer); } catch {}
        reflowState.pendingTimer = 0;
      }
      const root = reflowState.root;
      const sourceId = reflowState.sourceId;
      const targetId = reflowState.targetId;
      const zone = reflowState.zone;
      // A tree changed under the drag (a pane closed from a keyboard path,
      // a session swap) invalidates the preview: do not resurrect leaves.
      const current = treeStore.getSnapshot().root;
      const finalTree = targetId !== null && zone !== null && current === root
        ? reflowTree(root, sourceId, targetId, zone, sourceId)
        : null;
      reflowState.dropCount += 1;
      reflowState.lastDrop = {
        sourceId,
        targetId,
        zone: zone === null ? null : zone.label,
        active: reflowState.active,
        settling: reflowState.settling,
        treeChanged: current !== root,
        commit: finalTree !== null && !sameTreeShape(finalTree, current),
      };
      collapsePaneReflow();
      if (finalTree !== null && !sameTreeShape(finalTree, current)) {
        treeStore.replaceRoot(finalTree);
      }
    }

    /** dragend does not always arrive after drop: Chromium's synthesized
        drag gestures have delivered it first, and the old immediate cancel
        swallowed the drop. Defer one task; if a drop lands in that window the
        commit wins, otherwise the preview glides back. */
    function finishPaneReflowGesture() {
      if (!reflowState.active && !reflowState.settling) return;
      if (reflowState.pendingTimer !== 0) return;
      reflowState.pendingTimer = window.setTimeout(() => {
        reflowState.pendingTimer = 0;
        if (!reflowState.active && !reflowState.settling) return;
        reflowState.endCount += 1;
        if (reflowState.dropped) dropPaneReflow();
        else endPaneReflow(true);
      }, 0);
    }

    function registerPaneReflow() {
      const onDragOver = (event) => {
        if (!reflowState.active) return;
        event.preventDefault();
        try { event.dataTransfer.dropEffect = "move"; } catch {}
        event.stopPropagation();
        updatePaneReflow(event);
      };
      const onDrop = (event) => {
        if (!reflowState.active && !reflowState.settling) return;
        event.preventDefault();
        event.stopPropagation();
        reflowState.dropped = true;
        dropPaneReflow();
      };
      const onDragEnd = () => {
        finishPaneReflowGesture();
      };
      // Escape is deliberately NOT handled here: Chromium cancels the native
      // drag itself and fires dragend, and deactivating the preview mid-flight
      // would let a later drop fall through to the pane's own handler.
      document.addEventListener("dragover", onDragOver, true);
      document.addEventListener("drop", onDrop, true);
      document.addEventListener("dragend", onDragEnd, true);
      window.addEventListener("blur", onDragEnd);
      return () => {
        document.removeEventListener("dragover", onDragOver, true);
        document.removeEventListener("drop", onDrop, true);
        document.removeEventListener("dragend", onDragEnd, true);
        window.removeEventListener("blur", onDragEnd);
        if (reflowState.timer !== 0) {
          try { window.clearTimeout(reflowState.timer); } catch {}
          reflowState.timer = 0;
        }
        if (reflowState.pendingTimer !== 0) {
          try { window.clearTimeout(reflowState.pendingTimer); } catch {}
          reflowState.pendingTimer = 0;
        }
        collapsePaneReflow();
      };
    }

    // ---------------------------------------------------------------------
    // live EXTERNAL drop preview (sidebar conversation -> workspace)
    //
    // Dropping a conversation dragged out of the stock sidebar onto a pane
    // edge splits that pane. A dashed 50% ghost used to be the only feedback,
    // so the user never saw what the split would actually look like until the
    // mouse was released. The preview below lays the REAL tree out before the
    // drop: every existing pane is absolutely placed at its post-drop box and
    // the new pane's slot is a hole showing the dragged conversation's title.
    // Nothing is committed until the drop; the store's own splitLeaf/addPane
    // then performs the exact mutation the geometry promised.
    // ---------------------------------------------------------------------
    const EXT_REFLOW_LEAF = "__dsv_ext__";
    const extReflow = {
      active: false,
      armed: false,
      canvas: null,
      canvasRect: null,
      wrappers: null,
      originalRects: null,
      root: null,
      sessionId: null,
      title: "",
      targetId: null,
      zone: null,      // { dir, side, label, zone } | null (centre = auto add)
      hit: false,      // pointer is over a pane right now
      hole: null,
      timer: 0,
    };

    /** Sidebar row title for the hole; falls back to the list snapshot/id. */
    function extSessionTitle(sessionId) {
      try {
        const selector = '[data-row-key="session:' + (typeof CSS !== "undefined" && CSS.escape ? CSS.escape(sessionId) : sessionId) + '"]';
        const row = document.querySelector(selector);
        if (row !== null) {
          const title = rowDragTitle(row);
          if (typeof title === "string" && title !== "") return title;
        }
      } catch {}
      try {
        const snap = sessionsListSource !== undefined && sessionsListSource !== null
          && typeof sessionsListSource.getSnapshot === "function" ? sessionsListSource.getSnapshot() : null;
        const entry = snap !== null && snap !== undefined && snap.byId !== undefined ? snap.byId[sessionId] : null;
        const title = entry !== null && entry !== undefined ? (entry.displayTitle || entry.title) : "";
        if (typeof title === "string" && title !== "") return title;
      } catch {}
      return sessionId;
    }

    function extHoleEl() {
      if (extReflow.hole !== null && extReflow.hole.isConnected) return extReflow.hole;
      const hole = document.createElement("div");
      hole.className = "dsv-reflow-hole dsv-ext-hole";
      hole.dataset.plugin = PLUGIN_ID;
      hole.dataset.dsvFixed = "true";
      const title = document.createElement("span");
      title.className = "dsv-hole-title";
      const hint = document.createElement("span");
      hint.className = "dsv-hole-sub";
      hole.appendChild(title);
      hole.appendChild(hint);
      hole.hidden = true;
      document.body.appendChild(hole);
      extReflow.hole = hole;
      return hole;
    }

    /** The tree `addPane` would build for the dragged session. Mirrors
        treeStore.addPane (anchor on the focused leaf, settleAuto in auto
        mode) so the centre preview and the drop cannot disagree. */
    function extAddPaneTree(root) {
      const ids = leafOf(root, []);
      const snapshot = treeStore.getSnapshot();
      const anchor = snapshot.focus ?? ids[0];
      let next;
      if (anchor === undefined || anchor === null || findLeafNode(root, anchor) === null) {
        next = {
          t: "split", sid: nextSplitId(), dir: "h", sizes: [0.5, 0.5],
          kids: [root, { t: "leaf", id: EXT_REFLOW_LEAF }],
        };
      } else {
        const [tree, ok] = splitLeafTree(root, anchor, "h", EXT_REFLOW_LEAF, "after");
        if (!ok) return root;
        next = tree;
      }
      const all = leafOf(next, []);
      next = buildArrangedRoot(all, autoLayoutMode(all.length, 1.2));
      return next;
    }

    function extPreviewTree(root, targetId, zone) {
      if (zone === null || zone.dir === null) return extAddPaneTree(root);
      const [tree, ok] = splitLeafTree(root, targetId, zone.dir, EXT_REFLOW_LEAF, zone.side);
      return ok ? tree : root;
    }

    function extSetBoxes(rects) {
      for (const [id, el] of extReflow.wrappers) {
        const rect = rects[id];
        if (rect !== undefined) setReflowBox(el, rect);
      }
    }

    function extShowHole(rects) {
      const hole = extHoleEl();
      const rect = rects[EXT_REFLOW_LEAF];
      if (rect === undefined) {
        hole.hidden = true;
        return;
      }
      const origin = extReflow.canvasRect;
      hole.hidden = false;
      hole.style.left = origin.left + rect.left + "px";
      hole.style.top = origin.top + rect.top + "px";
      hole.style.width = rect.width + "px";
      hole.style.height = rect.height + "px";
      hole.firstChild.textContent = extReflow.title;
      hole.lastChild.textContent = t("extDropHint");
    }

    function extApply(tree) {
      const origin = extReflow.canvasRect;
      if (origin === null) return;
      const rects = reflowLayoutRects(tree, { left: 0, top: 0, width: origin.width, height: origin.height }, {});
      extSetBoxes(rects);
      extShowHole(rects);
    }

    function extArm() {
      const canvas = extReflow.canvas;
      if (canvas === null || !canvas.isConnected) return;
      extReflow.wrappers = reflowWrappers(canvas);
      canvas.classList.add("dsv-reflowing");
      document.body.classList.add("dsv-layout-previewing");
      extSetBoxes(extReflow.originalRects);
      // positions that transitioned from `auto` need a synchronous start value
      void canvas.offsetWidth;
      extReflow.armed = true;
    }

    function extBegin(canvas, sessionId) {
      if (extReflow.active) return;
      if (extReflow.timer !== 0) {
        try { window.clearTimeout(extReflow.timer); } catch {}
        extReflow.timer = 0;
      }
      if (runtimeState.maximized !== null) return;
      if (treeStore.leafIds().length === 0) return;
      const root = treeStore.getSnapshot().root;
      if (root === null) return;
      const wrappers = reflowWrappers(canvas);
      if (wrappers.size === 0) return;
      const origin = canvas.getBoundingClientRect();
      const rects = {};
      for (const [id, el] of wrappers) {
        const r = el.getBoundingClientRect();
        rects[id] = { left: r.left - origin.left, top: r.top - origin.top, width: r.width, height: r.height };
      }
      extReflow.active = true;
      extReflow.armed = false;
      extReflow.canvas = canvas;
      extReflow.canvasRect = origin;
      extReflow.wrappers = wrappers;
      extReflow.originalRects = rects;
      extReflow.root = root;
      extReflow.sessionId = sessionId;
      extReflow.title = extSessionTitle(sessionId);
      extReflow.targetId = null;
      extReflow.zone = null;
      extReflow.hit = false;
      extReflow.timer = 0;
    }

    /** Apply the post-drop layout while the pointer moves. `targetId` is the
        pane under the cursor; a centre position previews addPane (auto). */
    function extUpdate(event) {
      if (!extReflow.active) return;
      const canvas = extReflow.canvas;
      if (canvas === null || !canvas.isConnected) {
        extEnd(false);
        return;
      }
      if (!extReflow.armed) extArm();
      if (!extReflow.armed) return;
      const origin = extReflow.canvasRect;
      const x = event.clientX;
      const y = event.clientY;
      if (x < origin.left || x > origin.left + origin.width || y < origin.top || y > origin.top + origin.height) {
        extEnd(true);
        return;
      }
      const rx = x - origin.left;
      const ry = y - origin.top;
      let targetId = null;
      for (const [id, rect] of Object.entries(extReflow.originalRects)) {
        if (rx >= rect.left && rx <= rect.left + rect.width && ry >= rect.top && ry <= rect.top + rect.height) {
          targetId = id;
          break;
        }
      }
      if (targetId === null) {
        if (extReflow.hit) {
          extReflow.hit = false;
          extReflow.targetId = null;
          extReflow.zone = null;
          extApply(extReflow.root);
        }
        return;
      }
      // originalRects are CANVAS-relative; zoneFor works on viewport
      // coordinates (it subtracts rect.left/top from the pointer).
      const rect = extReflow.originalRects[targetId];
      const hit = zoneFor({
        left: rect.left + origin.left,
        top: rect.top + origin.top,
        width: rect.width,
        height: rect.height,
      }, x, y);
      const zone = hit.zone === null ? null : { dir: hit.dir, side: hit.side, label: hit.label, zone: hit.zone };
      const same = extReflow.hit && extReflow.targetId === targetId
        && (zone === null ? extReflow.zone === null : extReflow.zone !== null && extReflow.zone.label === zone.label);
      if (same) return;
      extReflow.hit = true;
      extReflow.targetId = targetId;
      extReflow.zone = zone;
      extApply(extPreviewTree(extReflow.root, targetId, zone));
    }

    function extCollapse() {
      if (extReflow.timer !== 0) {
        try { window.clearTimeout(extReflow.timer); } catch {}
        extReflow.timer = 0;
      }
      const canvas = extReflow.canvas;
      if (canvas !== null) canvas.classList.remove("dsv-reflowing", "dsv-reflow-settling");
      document.body.classList.remove("dsv-layout-previewing");
      scheduleTocGripSync(260);
      if (extReflow.wrappers !== null) {
        for (const el of extReflow.wrappers.values()) {
          if (el !== null && el !== undefined) clearReflowBox(el);
        }
      }
      if (extReflow.hole !== null) {
        const hole = extReflow.hole;
        extReflow.hole = null;
        try { hole.remove(); } catch {}
      }
      extReflow.active = false;
      extReflow.armed = false;
      extReflow.canvas = null;
      extReflow.canvasRect = null;
      extReflow.wrappers = null;
      extReflow.originalRects = null;
      extReflow.root = null;
      extReflow.sessionId = null;
      extReflow.title = "";
      extReflow.targetId = null;
      extReflow.zone = null;
      extReflow.hit = false;
      extReflow.timer = 0;
    }

    /** Cancel: glide the panes back to the boxes they had before the drag. */
    function extEnd(animate) {
      if (!extReflow.active) return;
      const canAnimate = animate !== false
        && extReflow.armed
        && extReflow.canvas !== null
        && extReflow.canvas.isConnected
        && extReflow.wrappers !== null
        && extReflow.originalRects !== null
        && !prefersReducedMotion();
      if (!canAnimate) {
        extCollapse();
        return;
      }
      const settleCanvas = extReflow.canvas;
      if (settleCanvas !== null && settleCanvas.isConnected) settleCanvas.classList.add("dsv-reflow-settling");
      extSetBoxes(extReflow.originalRects);
      if (extReflow.hole !== null) extReflow.hole.hidden = true;
      extReflow.active = false;
      extReflow.timer = window.setTimeout(() => {
        extReflow.timer = 0;
        extCollapse();
      }, 200);
    }

    /** Drop: perform exactly the mutation the preview showed. */
    function extDrop(sessionId) {
      if (!extReflow.active) return false;
      const hit = extReflow.hit;
      const targetId = extReflow.targetId;
      const zone = extReflow.zone;
      extCollapse();
      if (!hit || targetId === null) return false;
      if (treeStore.leafIds().indexOf(sessionId) !== -1) return false;
      if (zone === null || zone.dir === null) {
        treeStore.addPane(sessionId);
      } else {
        treeStore.splitLeaf(targetId, zone.dir, sessionId, zone.side);
      }
      treeStore.setFocus(sessionId);
      return true;
    }

    function registerExternalReflow() {
      const isSessionDrag = (event) => {
        if (dragPayload !== null) return false;
        if (externalDragSessionId === null) return false;
        const data = event.dataTransfer;
        if (data === null || data === undefined) return false;
        try {
          if (Array.prototype.indexOf.call(data.types, "Files") !== -1) return false;
          return Array.prototype.indexOf.call(data.types, MIME_SESSION) !== -1;
        } catch {
          return false;
        }
      };
      const onDragOver = (event) => {
        if (!treeStore.isActive()) return;
        if (runtimeState.maximized !== null) return;
        if (!isSessionDrag(event)) return;
        const canvas = document.querySelector(".dsv-canvas");
        if (canvas === null) return;
        const id = externalDragSessionId;
        if (id === null) return;
        // An already-open conversation gets the pane's red refusal wash, not a
        // split preview — leave the event to the pane for that case.
        if (treeStore.leafIds().indexOf(id) !== -1) {
          if (extReflow.active) extEnd(true);
          return;
        }
        event.preventDefault();
        event.stopPropagation();
        try { event.dataTransfer.dropEffect = "move"; } catch {}
        if (!extReflow.active) extBegin(canvas, id);
        if (extReflow.active) extUpdate(event);
      };
      const onDrop = (event) => {
        if (!extReflow.active) return;
        event.preventDefault();
        event.stopPropagation();
        let id = externalDragSessionId;
        try {
          const mime = event.dataTransfer !== null && event.dataTransfer !== undefined
            ? event.dataTransfer.getData(MIME_SESSION) : "";
          if (typeof mime === "string" && mime !== "") id = mime;
        } catch {}
        if (id === null || id === undefined || id === "") {
          extEnd(false);
          return;
        }
        extDrop(id);
      };
      const onDragEnd = () => {
        if (extReflow.active) extEnd(true);
      };
      const onDragLeave = (event) => {
        if (!extReflow.active) return;
        if (event.relatedTarget === null || event.relatedTarget === undefined) extEnd(true);
      };
      document.addEventListener("dragover", onDragOver, true);
      document.addEventListener("drop", onDrop, true);
      document.addEventListener("dragend", onDragEnd, true);
      document.addEventListener("dragleave", onDragLeave, true);
      return () => {
        document.removeEventListener("dragover", onDragOver, true);
        document.removeEventListener("drop", onDrop, true);
        document.removeEventListener("dragend", onDragEnd, true);
        document.removeEventListener("dragleave", onDragLeave, true);
        extCollapse();
      };
    }

    // ---------------------------------------------------------------------
    // "会话目录" (TOC) grip containment
    //
    // dsh-prompt-history portals one draggable .dsh-ph-toc-grip to <body> per
    // mounted conversation instance. In split view that is one per pane PLUS
    // one for the stock conversation hidden under the overlay and one for the
    // IM view — all of them read the same saved position, so they stack
    // exactly on top of each other (the "several overlapping buttons" report).
    // The workspace keeps one grip per LIVE pane, hides the non-pane copies,
    // and pushes a grip whose saved position sits outside its pane (e.g. over
    // the sidebar) back inside that pane. Repositioning uses a synthetic drag
    // so the plugin's own state, its TOC panel anchor and the saved position
    // all stay in sync.
    // ---------------------------------------------------------------------
    const TOC_GRIP_SELECTOR = ".dsh-ph-toc-grip";
    const TOC_GRIP_HIDDEN = "dsv-toc-hidden";
    /** Last pane box each grip was placed against. A geometry change (split,
       close, arrange, divider drag, maximize, rightbar push) re-centers that
       pane's grip on the left edge; an unchanged box leaves the user's own
       vertical position alone. */
    const tocGripGeometry = new Map();
    const tocGripTries = new Map();
    /** Pane-id signature of the last sync. A structural change (add, close,
       swap, re-arrange) remounts the portal grips at their default stop, so
       every surviving pane re-centers once even when its own box is unchanged. */
    let tocPaneKey = "";

    /** Session id + "this grip was mounted by a split pane" for a portal grip.
        The pane check uses component IDENTITY (RenderLeaf/PaneFrame), not
        display names, so it survives a minified host build. */
    function tocGripInfo(grip) {
      let key = null;
      try {
        for (const name of Object.keys(grip)) {
          if (name.indexOf("__reactFiber$") === 0) { key = name; break; }
        }
      } catch { key = null; }
      if (key === null) return null;
      let fiber = grip[key];
      let sessionId = null;
      let inPane = false;
      let hops = 0;
      while (fiber !== null && fiber !== undefined && hops < 80) {
        const props = fiber.memoizedProps;
        if (sessionId === null && props !== null && props !== undefined && typeof props.sessionId === "string") {
          sessionId = props.sessionId;
        }
        if (fiber.type === RenderLeaf || fiber.type === PaneFrame) inPane = true;
        fiber = fiber.return;
        hops += 1;
      }
      return { sessionId, inPane };
    }

    /** Move a grip with real mouse events: the plugin's drag handler updates
        its React state, the TOC panel anchor and localStorage from these. */
    function tocGripMoveTo(grip, left, top) {
      let rect;
      try { rect = grip.getBoundingClientRect(); } catch { return; }
      if (rect.width <= 0 || rect.height <= 0) return;
      if (Math.abs(rect.left - left) < 1.5 && Math.abs(rect.top - top) < 1.5) return;
      const sx = rect.left + rect.width / 2;
      const sy = rect.top + rect.height / 2;
      const tx = left + 10;
      const ty = top + 26;
      try {
        grip.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true, clientX: sx, clientY: sy, button: 0 }));
        window.dispatchEvent(new MouseEvent("mousemove", { bubbles: true, cancelable: true, clientX: tx, clientY: ty, button: 0, buttons: 1 }));
        window.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, cancelable: true, clientX: tx, clientY: ty, button: 0 }));
      } catch {}
    }

    function tocGripsRestore() {
      try {
        for (const grip of document.querySelectorAll(TOC_GRIP_SELECTOR)) {
          grip.classList.remove(TOC_GRIP_HIDDEN);
        }
      } catch {}
    }

    /** Re-place the grips a beat after a preview/drop settles, when the pane
       boxes have their final geometry. */
    function scheduleTocGripSync(delay) {
      try {
        window.setTimeout(() => {
          try { tocGripSync(); } catch {}
        }, delay);
      } catch {}
    }

    function tocGripSync() {
      let grips;
      try { grips = Array.prototype.slice.call(document.querySelectorAll(TOC_GRIP_SELECTOR)); } catch { return; }
      if (grips.length === 0) return;
      if (reflowState.active || extReflow.active) return;
      if (document.body.classList.contains("dsv-layout-previewing")) {
        // Self-heal a flag left behind by an interrupted/crashed preview.
        if (reflowState.timer === 0 && extReflow.timer === 0) {
          document.body.classList.remove("dsv-layout-previewing");
        } else {
          return;
        }
      }
      const canvas = document.querySelector(".dsv-canvas");
      if (canvas !== null && canvas.classList.contains("dsv-reflowing")) return;
      if (document.querySelector(".dsv-divider.active") !== null) return;
      for (const grip of grips) {
        // A grip being dragged right now owns the pointer; never fight it.
        if (grip.style.cursor === "grabbing") return;
      }
      const active = treeStore.isActive() && runtimeState.active === true && runtimeState.maximized === null;
      if (!active) {
        tocGripGeometry.clear();
        tocGripTries.clear();
        tocPaneKey = "";
        tocGripsRestore();
        return;
      }
      const panes = new Map();
      try {
        for (const el of document.querySelectorAll(".dsv-canvas .dsv-pane[data-dsv-pane]")) {
          const id = el.getAttribute("data-dsv-pane");
          if (id === null || id === "") continue;
          panes.set(id, el.getBoundingClientRect());
        }
      } catch {}
      if (panes.size === 0) return;
      const paneKey = [...panes.keys()].sort().join("|");
      const structChanged = paneKey !== tocPaneKey;
      tocPaneKey = paneKey;
      const keep = new Map();
      for (const grip of grips) {
        const info = tocGripInfo(grip);
        const pane = info !== null && info.inPane && info.sessionId !== null ? panes.get(info.sessionId) : undefined;
        if (pane === undefined || pane === null || keep.has(info.sessionId)) {
          grip.classList.add(TOC_GRIP_HIDDEN);
          continue;
        }
        keep.set(info.sessionId, grip);
        grip.classList.remove(TOC_GRIP_HIDDEN);
      }
      // Drop bookkeeping for panes that no longer exist.
      for (const id of [...tocGripGeometry.keys()]) if (!keep.has(id)) tocGripGeometry.delete(id);
      for (const [id, grip] of keep) {
        const pane = panes.get(id);
        const r = grip.getBoundingClientRect();
        const minTop = pane.top + 40;
        const maxTop = Math.max(minTop, pane.bottom - 60);
        // The grip lives on the pane's LEFT edge (the TOC panel opens to its
        // right) and, after every layout adjustment, is re-homed to the
        // VERTICAL CENTER of that pane. A pane box that did not change keeps
        // the user's own vertical drag; only a changed box re-centers.
        const boxKey = Math.round(pane.left) + ":" + Math.round(pane.top) + ":"
          + Math.round(pane.width) + ":" + Math.round(pane.height);
        const recenter = structChanged || tocGripGeometry.get(id) !== boxKey;
        tocGripGeometry.set(id, boxKey);
        const targetLeft = pane.left + 12;
        const rawTop = recenter
          ? pane.top + Math.max(0, pane.height - Math.max(1, r.height)) / 2
          : (r.height > 0 ? r.top : pane.top + pane.height * 0.34);
        const targetTop = Math.max(minTop, Math.min(maxTop, rawTop));
        const offTarget = Math.abs(r.left - targetLeft) >= 1.5 || Math.abs(r.top - targetTop) >= 1.5;
        if (!offTarget) {
          tocGripGeometry.set(id, boxKey);
          tocGripTries.delete(id);
          continue;
        }
        if (recenter) {
          // A portal grip that just remounted may not have its drag handler
          // attached yet; a single synthetic move would silently no-op and
          // leave it at the plugin's default stop (top+40). Retry a few times
          // instead of recording the box as "done".
          const tries = tocGripTries.get(id) ?? 0;
          if (tries >= 3) {
            tocGripGeometry.set(id, boxKey);
            tocGripTries.delete(id);
            continue;
          }
          tocGripTries.set(id, tries + 1);
          tocGripGeometry.delete(id);
          tocGripMoveTo(grip, targetLeft, targetTop);
          scheduleTocGripSync(140);
          continue;
        }
        tocGripMoveTo(grip, targetLeft, targetTop);
      }
    }

    // ---------------------------------------------------------------------
    // services (bound in apply)
    // ---------------------------------------------------------------------

    let sessionsService = undefined;
    let sessionsListSource = undefined;
    let domListSourceDispose = null;
    let slotsService = undefined;
    let localeService = undefined;
    let uiSessionService = undefined;
    let conversationT = null;

    // ---------------------------------------------------------------------
//#endregion src/client/drag-reflow.js

//#region src/client/faces.js
    // root standard faces (0.1.x + 0.2.0)
    //
    // The stock components a pane re-hosts read GLOBAL standard faces too —
    // `useSessions`, `useSessionStatus`, `useSessionRetainInfo`, `useResource`,
    // `useWorkspaces`, `usePanelInfo`. Those live in the renderer's ROOT
    // standard binding, which 0.1.5 merged into `uiSession.resolve(id)` but
    // 0.2.0 keeps strictly apart: a session binding carries session faces only,
    // and no public client service hands out the root binding.
    //
    // The renderer DOES hand it to every root-scoped slot entry it renders, and
    // this plugin already owns one: its workspace is registered into
    // `shell.overlay` (declared `kind: list, scope: root`). So the overlay
    // component receives the fully materialized root kit as its props —
    // `useSessions`, `useSessionStatus`, `useSessionRetainInfo` and anything a
    // third-party plugin contributed through `slots.provideRoot` — and this is
    // where it is harvested for the panes. No renderer internals, no private
    // service fields: the same props the framework would have handed a stock
    // root entry.
    // ---------------------------------------------------------------------

    /** Root standard faces as last published by the overlay's own props.
        `generation` is the host-renderer generation the current kit belongs to;
        pane keys include it, so a controlled remount (instead of silently
        swapping face identities mid-flight) is the only response to a new
        standard kit. */
    const rootStandard = { value: null, generation: 0, pending: null, pendingGeneration: false, listeners: new Set() };

    /** The renderer's root kit minus the seats it synthesizes per entry:
        `renderFactorySlot` (always), `t` (locale declaration), `useStore` +
        `actions` (store declaration), `renderSlot`/`renderSlotChain`/
        `SessionProvider` (children declaration). This plugin's overlay entry
        declares none of those, but filtering them keeps the harvest honest if
        that ever changes. */
    const FRAMEWORK_SEATS = new Set(["renderFactorySlot", "t", "useStore", "actions", "renderSlot", "renderSlotChain", "SessionProvider"]);

    function extractRootStandard(props) {
      const out = {};
      if (props === null || props === undefined || typeof props !== "object") return out;
      for (const key of Object.keys(props)) {
        if (FRAMEWORK_SEATS.has(key)) continue;
        out[key] = props[key];
      }
      return out;
    }

    /** Faces the adopted kit is MISSING but this render provided. Root
        contributions are static for the page's lifetime, so this is the only
        legitimate change: a face that did not exist during the first render
        (a third-party plugin contributing later, a slow root roster). */
    function missingRootFaces(current, next) {
      let merged = null;
      for (const key of Object.keys(next)) {
        const value = next[key];
        if (value === undefined || current[key] !== undefined) continue;
        if (merged === null) merged = Object.assign({}, current);
        merged[key] = value;
      }
      return merged;
    }

    /** A whole-kit identity swap: the same face NAMES arrive but share NO
        identity with the adopted kit. That is not a normal root re-render (the
        0.2.x renderer memoizes the standard per binding); it means the renderer
        remounted/HMR'd or a second shell generation took over, and the panes are
        holding hooks from the dead generation. The controlled response is to
        bump the generation so panes remount and rebuild their kits and editor
        guards ONCE — never to swap the faces underneath live panes, which is how
        per-pane `prepareNative` stormed. */
    function isGenerationChange(current, next) {
      const nextKeys = Object.keys(next).filter((key) => next[key] !== undefined);
      if (nextKeys.length === 0) return false;
      const currentKeys = Object.keys(current).filter((key) => current[key] !== undefined);
      if (nextKeys.length !== currentKeys.length) return false;
      for (const key of nextKeys) {
        if (current[key] === undefined) return false;
        if (current[key] === next[key]) return false;
      }
      return true;
    }

    /** READ during the overlay's render: write-once lazy adoption so panes
        rendered in the same pass already see the kit. After adoption this is a
        pure read — later renders can only add missing faces, and only from the
        layout effect below (never a notify from render). */
    function readRootStandard(props) {
      if (rootStandard.value !== null) return rootStandard.value;
      const next = extractRootStandard(props);
      if (Object.keys(next).length === 0) return next;
      rootStandard.value = next;
      return rootStandard.value;
    }

    /** Called from the overlay's layout effect. Computes the only two legal
        changes (add missing faces, or a generation swap) and stashes them for
        publishRootStandard — no store mutation during render. */
    function harvestRootStandard(props) {
      if (rootStandard.value === null) {
        const next = extractRootStandard(props);
        if (Object.keys(next).length > 0) {
          rootStandard.value = next;
          rootStandard.pending = next;
          rootStandard.pendingGeneration = false;
        }
        return;
      }
      if (rootStandard.pending !== null) return;
      const current = rootStandard.value;
      const next = extractRootStandard(props);
      const missing = missingRootFaces(current, next);
      if (missing !== null) {
        rootStandard.pending = missing;
        rootStandard.pendingGeneration = false;
        return;
      }
      if (isGenerationChange(current, next)) {
        rootStandard.pending = next;
        rootStandard.pendingGeneration = true;
      }
    }

    /** Notify panes that the root faces (re)settled. Runs from a layout effect. */
    function publishRootStandard() {
      if (rootStandard.pending === null) return;
      const next = rootStandard.pending;
      const generationChange = rootStandard.pendingGeneration === true;
      rootStandard.pending = null;
      rootStandard.pendingGeneration = false;
      rootStandard.value = next;
      if (generationChange) {
        rootStandard.generation += 1;
        // One controlled remount pass: panes' unmount effects dispose their
        // retained references/guards/listeners, and the per-generation caches
        // of inject faces and entry stores must not outlive the faces they were
        // derived from.
        clearEntryInjectCache();
        entryStoreCache.clear();
        setRuntime({ generation: rootStandard.generation });
        try {
          console.warn(LOG_PREFIX + " the host renderer published a new root standard generation; remounting the split panes once to pick it up cleanly (the old generation's faces are dead).");
        } catch {}
      }
      for (const listener of [...rootStandard.listeners]) {
        try {
          listener();
        } catch (error) {
          try { console.warn(LOG_PREFIX + " root standard subscriber failed:", String(error).slice(0, 140)); } catch {}
        }
      }
    }

    function subscribeRootStandard(listener) {
      rootStandard.listeners.add(listener);
      return () => rootStandard.listeners.delete(listener);
    }

    /** Re-render the caller whenever the root faces change. Panes use it so a
        workspace opened before the root roster settled still picks it up. */
    function useRootStandard() {
      return React.useSyncExternalStore(
        subscribeRootStandard,
        () => rootStandard.value,
        () => rootStandard.value,
      );
    }

    /** Diagnostics (see composerChainDebug): the root faces this plugin
        harvested from its `shell.overlay` seat, and the faces of one session's
        binding. `window.__dshSplitWorkspace.rootFaces` / `.sessionFaces(id)`. */
    function rootFaceNames() {
      return rootStandard.value === null ? [] : Object.keys(rootStandard.value);
    }

    function sessionFaceNames(sessionId) {
      const binding = resolveSessionBinding(sessionId);
      if (binding === undefined || binding === null) return { hooks: [], keyedHooks: [], props: [], key: null };
      return {
        hooks: Object.keys(binding.hooks ?? {}),
        keyedHooks: Object.keys(binding.keyedHooks ?? {}),
        props: Object.keys(binding.props ?? {}),
        key: typeof binding.key === "string" ? binding.key : null,
      };
    }

    // ---------------------------------------------------------------------
    // dsh 0.2.0 session list + current session
    //
    // 0.2.0 dropped the client `sessions.list` store (its `sessions` service
    // only retains/binds single sessions now) and the list store's `current`
    // field. Both are read from the rendered sidebar instead: every row carries
    // `data-row-key="session:<id>"` and the open one is `aria-selected`, which
    // is exactly what the user sees. The DOM source is only built when the
    // service store is missing, so 0.1.x keeps its native store untouched.
    // ---------------------------------------------------------------------

    const SESSION_ROW_SELECTOR = '[data-row-key^="session:"], div[class*="_sessionRow"]';
    const SELECTED_ROW_SELECTOR = 'div[class*="_sessionRow"][aria-selected="true"], [data-row-key^="session:"][aria-selected="true"]';

    /** Session id of the selected sidebar row, or undefined. */
    function selectedSidebarSessionId() {
      try {
        const row = document.querySelector(SELECTED_ROW_SELECTOR);
        const key = row === null ? null : row.getAttribute("data-row-key");
        if (key === null || key.indexOf("session:") !== 0) return undefined;
        const id = key.slice("session:".length);
        return id === "" ? undefined : id;
      } catch {
        return undefined;
      }
    }

    /** The rendered sidebar as the snapshot shape the list consumers expect
        (ids in display order, byId[id].title/displayTitle). */
    function readSidebarSessions() {
      const ids = [];
      const byId = {};
      let rows;
      try {
        rows = document.querySelectorAll(SESSION_ROW_SELECTOR);
      } catch {
        return { ids, byId, current: undefined };
      }
      for (const row of rows) {
        const key = row.getAttribute("data-row-key");
        if (key === null || key.indexOf("session:") !== 0) continue;
        const id = key.slice("session:".length);
        if (id === "" || byId[id] !== undefined) continue;
        // textContent, NOT innerText: innerText forces a synchronous layout
        // per row, and this read runs on sidebar mutations — with streaming
        // sessions that became a forced-reflow storm (the desktop freeze
        // reported as whole-machine stalls). textContent reads the DOM
        // without layout; the whitespace normalization below makes the two
        // equivalent for these single-line titles.
        const title = (row.textContent ?? "").replace(/\s+/g, " ").trim();
        ids.push(id);
        byId[id] = { title, displayTitle: title };
      }
      return { ids, byId, current: selectedSidebarSessionId() };
    }

    /** A store face over the rendered sidebar. Reads are BOUNDED: the observer
        is only attached while the split workspace is ACTIVE (see setActive),
        re-reads coalesce through requestAnimationFrame, and a minimum spacing
        (DOM_LIST_MIN_READ_MS) throttles re-reads with one trailing catch-up —
        so continuous streaming text can never drive this into a per-frame
        full-sidebar scan. Emits a fresh snapshot object on real changes so
        React's identity check re-renders consumers. */
    const DOM_LIST_MIN_READ_MS = 200;
    /** Sidebar scraping cadence; perf mode reads at most once a second. */
    function domListMinReadMs() {
      return performanceModeOn() ? 1000 : DOM_LIST_MIN_READ_MS;
    }

    function createDomSessionListSource() {
      let snapshot = readSidebarSessions();
      const listeners = new Set();
      let observer = null;
      let active = false;
      let rafPending = false;
      let timerPending = false;
      let lastReadAt = 0;

      const publish = () => {
        lastReadAt = Date.now();
        const next = readSidebarSessions();
        if (next.ids.length === snapshot.ids.length && next.ids.every((id, index) => snapshot.ids[index] === id)
          && next.current === snapshot.current
          && next.ids.every((id) => snapshot.byId[id] !== undefined && snapshot.byId[id].title === next.byId[id].title)) {
          return;
        }
        snapshot = next;
        for (const listener of Array.from(listeners)) {
          try {
            listener();
          } catch {}
        }
      };
      const maybePublish = () => {
        const minRead = domListMinReadMs();
        const since = Date.now() - lastReadAt;
        if (since < minRead) {
          if (!timerPending) {
            timerPending = true;
            window.setTimeout(() => {
              timerPending = false;
              if (active && listeners.size > 0) publish();
            }, minRead - since);
          }
          return;
        }
        publish();
      };
      const schedule = () => {
        if (rafPending || timerPending || !active || listeners.size === 0) return;
        rafPending = true;
        window.requestAnimationFrame(() => {
          rafPending = false;
          if (active && listeners.size > 0) maybePublish();
        });
      };
      const attach = () => {
        if (observer === null) {
          try {
            observer = new MutationObserver(schedule);
          } catch {
            observer = null;
            return;
          }
        }
        try {
          observer.observe(document.body, {
            subtree: true,
            childList: true,
            characterData: true,
            attributes: true,
            attributeFilter: ["aria-selected", "data-row-key"],
          });
        } catch {}
      };
      const detach = () => {
        if (observer !== null) {
          try {
            observer.disconnect();
          } catch {}
        }
      };
      const dispose = () => {
        detach();
        observer = null;
        listeners.clear();
      };
      return {
        getSnapshot: () => snapshot,
        /** The observer only exists while the workspace is split (>=2 panes).
            Inactive = zero DOM observation cost, no matter what streams. */
        setActive(flag) {
          active = flag === true;
          if (active && listeners.size > 0) attach();
          else if (!active) detach();
        },
        /** Force one bounded re-read (the add-split dialog opens while the
            workspace may be inactive, when the observer is detached). */
        refresh: () => { publish(); },
        subscribe: (listener) => {
          if (listener === undefined || typeof listener !== "function") return () => {};
          listeners.add(listener);
          if (active) attach();
          return () => {
            listeners.delete(listener);
            if (listeners.size === 0) detach();
          };
        },
        dispose,
      };
    }

    /** The active session id across both store generations. 0.1.x answers from
        the list store (`current`); 0.2.0 dropped that field, so main-view
        retention and finally the selected sidebar row answer instead. */
    function currentSessionId() {
      if (sessionsListSource !== undefined && sessionsListSource !== null
        && typeof sessionsListSource.getSnapshot === "function") {
        try {
          const snapshot = sessionsListSource.getSnapshot();
          if (snapshot !== null && snapshot !== undefined) {
            if (snapshot.current !== undefined && snapshot.current !== null) return snapshot.current;
            const byId = snapshot.byId;
            if (byId !== undefined && byId !== null) {
              for (const id of Object.keys(byId)) {
                const entry = byId[id];
                const retained = entry === undefined || entry === null ? undefined : entry.retainedBy;
                const mainView = retained === undefined || retained === null ? undefined : retained.mainView;
                if (typeof mainView === "number" && mainView > 0) return id;
              }
            }
          }
        } catch {}
      }
      return selectedSidebarSessionId();
    }

    // S2 (1.6.0): the aria-selected MutationObserver that used to turn every
    // programmatic selection change into a focused-pane swap is GONE. The
    // focused pane now follows only a genuine click on a sidebar session row
    // (see the click-to-load effect in WorkspaceApp).

    // ---------------------------------------------------------------------
    // 0.2.0 standard session bindings
    //
    // 0.1.5 published session-scoped standard faces (useChat, useSessionStatus,
    // useConversation, ...) through `uiSession.resolve(id)`. 0.2.0 keeps the
    // same binding SHAPE ({ props, hooks, keyedHooks }) but hands it out per
    // retained SessionReference: `sessions.retain(id, { source })` and then
    // `uiSession.bindingSource(reference).value`, which settles once that
    // reference is ready. References are held for the pane's lifetime and
    // released when it closes, so retention counts stay honest.
    // ---------------------------------------------------------------------

    const paneSessionReferences = new Map();

    /** Per-session retain/binding failure records for diagnostics (1.6.1).
        The 1.6.0 regression: the pane retried `sessions.retain()` exactly once,
        at mount, when the host session catalog can still be empty — retain then
        returns undefined, the error was swallowed, and the pane stayed on
        "Session ended" forever (deterministically on the 0.2.1 desktop host,
        where the first attempted retain always raced the catalog). Every failed
        attempt is now recorded with its message and surfaced via
        `paneDebug.faces[sid].lastRetainError`, `health().lastError` and one
        `console.warn` when the bounded retries are exhausted. */
    const paneRetainFailures = new Map();
    function noteRetainFailure(sessionId, message) {
      const previous = paneRetainFailures.get(sessionId);
      paneRetainFailures.set(sessionId, {
        message: String(message).slice(0, 200),
        attempts: (previous !== undefined ? previous.attempts : 0) + 1,
        at: Date.now(),
      });
    }
    function clearRetainFailure(sessionId) {
      paneRetainFailures.delete(sessionId);
    }
    function retainFailureOf(sessionId) {
      return paneRetainFailures.get(sessionId);
    }

    /** Retain `sessionId` for this plugin (0.2.0 path only). A transient
        failure is NOT swallowed: it is recorded (with the exact message) so the
        retry driver below can report/backoff, and the caller can tell "not yet"
        from "gone". */
    function ensureSessionReference(sessionId) {
      if (sessionsService === undefined || sessionsService === null) {
        noteRetainFailure(sessionId, "sessions service is unavailable");
        return undefined;
      }
      if (typeof sessionsService.retain !== "function") {
        noteRetainFailure(sessionId, "sessions.retain is not a function on this host");
        return undefined;
      }
      const cached = paneSessionReferences.get(sessionId);
      if (cached !== undefined) return cached;
      try {
        // 0.2.2-rc.4+/0.3.0 gate Conversation assembly behind a retained
        // `conversation` facet: `retain()` without it hands out a binding whose
        // conversation face publishes the last snapshot another view folded (or
        // an empty one), which is exactly the "pane shows a header + composer but
        // no transcript" failure on DSH 0.3.0-rc.1. Older hosts ignore the key.
        const reference = sessionsService.retain(sessionId, {
          source: "splitView",
          facets: { conversation: true },
        });
        if (reference === undefined || reference === null) {
          // The 0.2.1 host returns undefined when the session catalog has not
          // loaded this id yet — exactly the race that made 1.6.0 panes stick on
          // "Session ended". Record it; the retry driver backs off and retries.
          noteRetainFailure(sessionId, "sessions.retain() returned " + String(reference) + " (session not resolvable yet?)");
          return undefined;
        }
        paneSessionReferences.set(sessionId, reference);
        return reference;
      } catch (error) {
        noteRetainFailure(sessionId, "sessions.retain threw: " + String(error !== null && error !== undefined && error.message !== undefined ? error.message : error).slice(0, 160));
        return undefined;
      }
    }

    function releaseSessionReference(sessionId) {
      const reference = paneSessionReferences.get(sessionId);
      if (reference === undefined) return;
      paneSessionReferences.delete(sessionId);
      try {
        if (typeof reference.release === "function") reference.release();
      } catch {}
    }

    // ---------------------------------------------------------------------
    // Pane resource lifetime (1.6.0)
    //
    // Everything a pane stages on the host must be released on EVERY leaf
    // mutation path — not just the ✕ button. Two mechanisms cover every path:
    //   * treeStore.commit() schedules disposePaneIfUnused() for every leaf id
    //     that disappeared (sidebar swapFocus, closeFocused, movePane, ✕);
    //   * ChatPane retains/releases per React mount with a per-session
    //     reference count, so the pane's own unmount is the primary teardown.
    // The refcount also means a session shown by two panes (only possible
    // through a corrupt tree; persistence validation de-dupes) is disposed only
    // when the LAST pane leaves. disposePane itself is idempotent.
    // ---------------------------------------------------------------------

    const paneLiveRefs = new Map();
    const paneDisposeChecks = new Map();

    function retainPaneSession(sessionId) {
      if (typeof sessionId !== "string" || sessionId === "") return;
      paneLiveRefs.set(sessionId, (paneLiveRefs.get(sessionId) || 0) + 1);
      const timer = paneDisposeChecks.get(sessionId);
      if (timer !== undefined) {
        try { window.clearTimeout(timer); } catch {}
        paneDisposeChecks.delete(sessionId);
      }
    }

    function releasePaneSession(sessionId) {
      if (typeof sessionId !== "string" || sessionId === "") return;
      const count = paneLiveRefs.get(sessionId);
      if (count === undefined) return;
      if (count > 1) {
        paneLiveRefs.set(sessionId, count - 1);
        return;
      }
      paneLiveRefs.delete(sessionId);
      disposePaneIfUnused(sessionId);
    }

    /** Idempotent: release every host resource one pane staged. Safe to call
        twice (maps are deleted on first use). */
    function disposePane(sessionId) {
      if (typeof sessionId !== "string" || sessionId === "") return;
      // Stop the retain retry driver FIRST: a timer must never resurrect a
      // reference after this pane's resources are released.
      const resolver = sessionFaceResolvers.get(sessionId);
      if (resolver !== undefined) {
        sessionFaceResolvers.delete(sessionId);
        try { resolver.dispose(); } catch {}
      }
      try { releaseSessionReference(sessionId); } catch {}
      clearRetainFailure(sessionId);
      paneChatStores.delete(sessionId);
      paneImageIntake.delete(sessionId);
      paneSessionStates.delete(sessionId);
      paneDebug.faces[sessionId] = undefined;
      try { delete paneDebug.faces[sessionId]; } catch {}
      if (rootPendingBySession.has(sessionId)) setRootPending(sessionId, undefined);
      const guardEntry = paneEditorGuards.get(sessionId);
      if (guardEntry !== undefined) {
        paneEditorGuards.delete(sessionId);
        // `retire`, not a synchronous `dispose`: the pane's own unmount still
        // has to clear the shared editor root, and the guard is what hands it
        // back to the stock composer afterwards (see prepareNative).
        try {
          if (typeof guardEntry.retire === "function") guardEntry.retire();
          else if (typeof guardEntry.dispose === "function") guardEntry.dispose();
        } catch {}
      }
      const unsubTyping = paneTypingUnsubs.get(sessionId);
      if (unsubTyping !== undefined) {
        try { unsubTyping(); } catch {}
        paneTypingUnsubs.delete(sessionId);
      }
    }

    function paneInTree(sessionId) {
      try { return findLeafNode(treeStore.getSnapshot().root, sessionId) !== null; } catch { return false; }
    }

    // ---------------------------------------------------------------------
    // per-pane hard reload ("重新加载这个会话")
    //
    // A pane re-hosts the stock ChatView/composer OUTSIDE the slot renderer, so
    // it owns pieces the stock page recreates by itself:
    //   * the retained SessionReference + the bound session generation,
    //   * the session's history/stream WINDOW (`session.open()`),
    //   * the captured kit (inject faces, entry stores, editor guard, the
    //     per-pane chat store).
    // When any of those dies (a transient open error, a generation replaced
    // while the pane kept the old face, a captured face that stopped matching)
    // the pane can keep painting its last snapshot forever: the host keeps
    // producing output, the stock view behind the overlay keeps receiving it,
    // and the pane does not. Leaving and re-entering split view does NOT help
    // while the canvas is warm-held (WARM_HIDE_MS): the panes stay mounted, with
    // the same dead state. Only tearing the panes down (reset) rebuilt them.
    //
    // Two answers, both below:
    //   1. an epoch store + forceReloadPane(): drop EVERY per-session resource
    //      and remount that pane's subtree once (`key` on the pane body), which
    //      re-retains the session, re-opens its window and re-captures the kit;
    //   2. revalidatePaneBinding(): the cheap self-heal the pane runs whenever
    //      the session list ticks — it adopts a REPLACED session generation and
    //      re-retains a reference that was released behind the pane's back.
    // ---------------------------------------------------------------------

    /** sessionId -> monotonically increasing remount epoch. */
    const paneReloadEpochs = new Map();
    const paneReloadListeners = new Set();
    function paneReloadEpoch(sessionId) {
      return paneReloadEpochs.get(sessionId) || 0;
    }
    function paneReloadSubscribe(listener) {
      if (typeof listener !== "function") return () => {};
      paneReloadListeners.add(listener);
      return () => { paneReloadListeners.delete(listener); };
    }
    function notePaneReload(sessionId) {
      const next = paneReloadEpoch(sessionId) + 1;
      if (paneReloadEpochs.size > 64 && !paneReloadEpochs.has(sessionId)) paneReloadEpochs.clear();
      paneReloadEpochs.set(sessionId, next);
      for (const listener of [...paneReloadListeners]) {
        try { listener(sessionId); } catch {}
      }
      return next;
    }
    // ---- per-pane session-window health (header warning + diagnostics) ------
    // `openState` is the host's own history/stream window state for a session.
    // A pane whose window is not open cannot follow new output, so the header
    // says so and points at the ⟳ control instead of leaving the reader to
    // guess why the conversation stopped moving.
    const paneSessionStates = new Map();
    const paneSessionStateListeners = new Set();

    function notePaneSessionState(sessionId, openState, message) {
      if (typeof sessionId !== "string" || sessionId === "") return;
      const previous = paneSessionStates.get(sessionId);
      const next = {
        openState: typeof openState === "string" ? openState : null,
        message: message === null || message === undefined ? null : String(message).slice(0, 200),
      };
      if (previous !== undefined && previous.openState === next.openState && previous.message === next.message) return;
      if (paneSessionStates.size > 64 && previous === undefined) paneSessionStates.clear();
      paneSessionStates.set(sessionId, next);
      for (const listener of [...paneSessionStateListeners]) {
        try { listener(); } catch {}
      }
    }
    function paneSessionState(sessionId) {
      const state = paneSessionStates.get(sessionId);
      return state === undefined ? null : state;
    }
    function usePaneSessionState(sessionId) {
      const subscribe = React.useCallback((listener) => {
        paneSessionStateListeners.add(listener);
        return () => { paneSessionStateListeners.delete(listener); };
      }, []);
      const read = React.useCallback(() => paneSessionState(sessionId), [sessionId]);
      return React.useSyncExternalStore(subscribe, read, read);
    }

    /** The pane body subscribes to its own epoch; a bump remounts it. */
    function usePaneReloadEpoch(sessionId) {
      const subscribe = React.useCallback((listener) => paneReloadSubscribe(() => listener()), []);
      const read = React.useCallback(() => paneReloadEpoch(sessionId), [sessionId]);
      return React.useSyncExternalStore(subscribe, read, read);
    }

    /** Drop the entry stores a pane minted for this session (renderer parity
        instances: chat view state, turn-process expansion, …). They are this
        plugin's own instances, so a reload really can start from zero. */
    function forgetEntryStores(sessionId) {
      if (typeof sessionId !== "string" || sessionId === "") return;
      const keys = [sessionId, "session-" + sessionId];
      for (const bySession of entryStoreCache.values()) {
        for (const key of keys) {
          try { bySession.delete(key); } catch {}
        }
      }
    }

    /** Hard-reload one pane: release every resource it staged and remount it. */
    function forceReloadPane(sessionId) {
      if (typeof sessionId !== "string" || sessionId === "") return false;
      // Stop live panes from keeping the old generation alive: disposePane is
      // the same teardown a closed pane runs (reference, resolver, editor
      // guard, chat store, intake, pending probe, typing subscription).
      try { disposePane(sessionId); } catch {}
      for (const timer of [paneDisposeChecks.get(sessionId)]) {
        if (timer === undefined) continue;
        try { window.clearTimeout(timer); } catch {}
        paneDisposeChecks.delete(sessionId);
      }
      forgetEntryStores(sessionId);
      // The transcript should come back pinned to the tail, not to a position
      // remembered from the stale render.
      try { chatScrollMemory.delete(sessionId); } catch {}
      // A fresh resolver so the next mount re-retains instead of replaying the
      // previous attempt's exhausted state.
      const previous = sessionFaceResolvers.get(sessionId);
      if (previous !== undefined) {
        try { previous.dispose(); } catch {}
        sessionFaceResolvers.delete(sessionId);
      }
      paneRetainFailures.delete(sessionId);
      paneKitWarned.delete(sessionId);
      notePaneReload(sessionId);
      return true;
    }

    /** Hard-reload every pane of the split (diagnostics + the pane menu). */
    function forceReloadAllPanes() {
      let ids = [];
      try { ids = treeStore.leafIds(); } catch { ids = []; }
      let count = 0;
      for (const id of ids) {
        if (forceReloadPane(id)) count += 1;
      }
      return count;
    }

    /** Cheap pane self-heal, run whenever the session list ticks (see
        useSessionFace). Two failure shapes:
          * the retained SessionReference was released behind the pane's back
            (another feature dropped it, a tree mutation swept it, an upstream
            generation ended) → the pane must retain again, or its faces stay
            attached to a dead generation;
          * the session object itself was REPLACED (retire + re-materialize
            creates a brand-new Session) → the pane's kit is bound to the old
            one and can never see new output.
        Returns the live session face the pane should use, or undefined while a
        re-retain is in flight. Never throws. */
    function revalidatePaneBinding(sessionId) {
      try {
        // Legacy compositions (0.1.x) have no retained-generation model: the
        // binding may legitimately resolve to nothing at any moment, and
        // clearing the face there would flicker every pane to "loading" on each
        // list tick. Only hosts that DO expose `sessions.binding()` can go stale
        // this way.
        if (sessionsService === undefined || sessionsService === null || typeof sessionsService.binding !== "function") {
          const legacy = sessionFaceResolvers.get(sessionId);
          return legacy !== undefined ? legacy.face : undefined;
        }
        const record = sessionFaceResolvers.get(sessionId);
        const reference = paneSessionReferences.get(sessionId);
        if (reference !== undefined) {
          try {
            // ClientSessionReference throws once released.
            void reference.binding;
          } catch {
            paneSessionReferences.delete(sessionId);
            noteRetainFailure(sessionId, "SessionReference was released outside the pane; re-retaining");
          }
        }
        const live = bindSessionFace(sessionId);
        if (live !== undefined && live !== null) {
          if (record !== undefined) record.bindMisses = 0;
          if (record !== undefined && record.face !== live) {
            record.face = live;
            if (typeof record.publishFace === "function") record.publishFace(live);
            notePaneFace(sessionId, {
              path: "revalidated",
              attempts: 0,
              lastRetainError: null,
              reference: paneSessionReferences.has(sessionId),
              hasSession: true,
            });
            try {
              console.info(LOG_PREFIX + " re-bound pane session " + String(sessionId)
                + " to its current generation (the previous binding was replaced upstream).");
            } catch {}
          }
          return live;
        }
        // No live binding: either we no longer hold a reference (re-retain) or
        // the catalog has not materialized it yet (the retry driver covers it).
        // A single undefined sample is not evidence — the catalog legitimately
        // blips during a reload — so only TWO consecutive misses drop the face.
        if (record !== undefined && record.face !== undefined) {
          record.bindMisses = (record.bindMisses || 0) + 1;
          if (record.bindMisses >= 2) {
            record.bindMisses = 0;
            record.face = undefined;
            if (typeof record.publishFace === "function") record.publishFace(undefined);
          }
        }
        if (paneSessionReferences.get(sessionId) === undefined) ensureSessionReference(sessionId);
        if (record !== undefined && typeof record.nudge === "function") record.nudge();
        return undefined;
      } catch {
        return undefined;
      }
    }

    /** Dispose only when the session is neither in the tree nor mounted. */
    function disposePaneIfUnused(sessionId) {
      if (typeof sessionId !== "string" || sessionId === "") return;
      if ((paneLiveRefs.get(sessionId) || 0) > 0) return;
      if (paneInTree(sessionId)) return;
      disposePane(sessionId);
    }

    /** Deferred safety sweep from treeStore.commit: the departing pane's React
        unmount normally disposes it a commit later; this makes sure resource
        release also happens if an (unexpected) latched subtree kept it mounted. */
    function deferPaneDisposeCheck(sessionId) {
      if (typeof sessionId !== "string" || sessionId === "") return;
      if (paneDisposeChecks.has(sessionId)) return;
      paneDisposeChecks.set(sessionId, window.setTimeout(() => {
        paneDisposeChecks.delete(sessionId);
        disposePaneIfUnused(sessionId);
      }, 1200));
    }

    /** The standard binding for one session on either generation. */
    function resolveSessionBinding(sessionId) {
      const ui = uiSessionService;
      if (ui === undefined || ui === null) return undefined;
      if (typeof ui.resolve === "function") {
        try {
          return ui.resolve(sessionId);
        } catch {
          return undefined;
        }
      }
      if (typeof ui.bindingSource !== "function") return undefined;
      const reference = ensureSessionReference(sessionId);
      if (reference !== undefined) {
        try {
          const source = ui.bindingSource(reference);
          if (source !== undefined && source !== null && source.value !== undefined && source.value !== null) {
            return source.value;
          }
        } catch {}
      }
      // A pane showing the active conversation can borrow the main binding.
      const main = ui.current;
      if (main !== undefined && main !== null && main.value !== undefined && main.value !== null
        && selectedSidebarSessionId() === sessionId) {
        return main.value;
      }
      return undefined;
    }

    /** Whether the standard binding can be materialized yet. 0.1.x resolves
        synchronously, so the gate is a no-op there; 0.2.0 waits for the
        retained reference to open, because a pane kit is built exactly once
        WITH its faces — rebuilding would re-run per-call inject factories.

        Bounded: if the reference never opens (an unloadable session, a runtime
        that dropped bindingSource), the pane proceeds anyway after a short
        grace period and renders its own transcript/composer instead of sitting
        on a loading hint forever. */
    const SESSION_BINDING_GRACE_MS = 2500;

    function useSessionBindingReady(sessionId) {
      const status = useSessionFaceStatus(sessionId);
      const [ready, setReady] = React.useState(() => {
        if (uiSessionService === undefined || uiSessionService === null) return true;
        // 0.1.x resolves by id, and a runtime without the 0.2.0 surface has
        // nothing to wait for.
        if (typeof uiSessionService.resolve === "function") return true;
        if (typeof uiSessionService.bindingSource !== "function") return true;
        // Already materializable (e.g. the pane shows the main session):
        // do not make the kit wait for a reference it does not need.
        return paneKitTrustworthy(sessionId);
      });
      React.useEffect(() => {
        if (ready) return undefined;
        // 1.6.1: do NOT settle as a failure while the retain retries remain —
        // that was the 1.6.0 regression path (first retain raced the host
        // session catalog, settled, and the pane showed "Session ended"). The
        // gate resolves only when a face is bound, the retries are exhausted,
        // or the bounded grace period is over.
        if (status.face !== undefined && status.face !== null) {
          setReady(true);
          return undefined;
        }
        if (status.exhausted === true) {
          setReady(true);
          return undefined;
        }
        let cancelled = false;
        const timer = window.setTimeout(() => {
          if (cancelled) return;
          warnPaneKitUnavailable(sessionId);
          setReady(true);
        }, SESSION_BINDING_GRACE_MS);
        return () => {
          cancelled = true;
          try { window.clearTimeout(timer); } catch {}
        };
      }, [ready, status.face, status.exhausted, sessionId]);
      return ready;
    }

    // ---------------------------------------------------------------------
    // pane readiness
    //
    // A pane re-hosts the stock transcript/composer OUTSIDE the slot renderer,
    // so it must assemble the same standard faces that renderer would:
    //   * ROOT faces (useSessions, useSessionStatus, useSessionRetainInfo,
    //     useResource, useWorkspaces, usePanelInfo, …) are harvested from this
    //     plugin's own root-scoped `shell.overlay` entry — see the root
    //     standard-face section above.
    //   * SESSION faces (chat, conversation, input, inputActions, session,
    //     projection, trajectory, …) come from the session binding: 0.1.5
    //     `uiSession.resolve(id)`, 0.2.0 `sessions.retain()` +
    //     `uiSession.bindingSource(reference)`.
    //   * The Chat node seat's `useDisclosure`/`useTurnData` are neither: they
    //     are the `conversation.chat.node` slot's contextual inject hooks,
    //     bound per render from the hookContext ChatView itself dispatches.
    // A pane therefore only has to WAIT for its session binding to open; it
    // never has to be suppressed. If the binding never arrives, the pane still
    // renders through this plugin's own fallback transcript/composer.
    // ---------------------------------------------------------------------

    const paneKitWarned = new Set();

    /** Whether the session-scoped standard faces are materialized yet. The
        0.1.x path resolves synchronously and is always trusted. */
    function sessionFacesReady(sessionId) {
      if (uiSessionService !== undefined && uiSessionService !== null
        && typeof uiSessionService.resolve === "function") return true;
      try {
        const binding = resolveSessionBinding(sessionId);
        if (binding === undefined || binding === null) return false;
        const hooks = binding.hooks === undefined || binding.hooks === null ? {} : binding.hooks;
        return hooks.chat !== undefined || hooks.conversation !== undefined;
      } catch {
        return false;
      }
    }

    /** Kept for the call sites that used to bail out on an incomplete kit: the
        session binding is all a pane needs now, and a missing one degrades to
        the plugin's own renderers instead of hiding the workspace. */
    function paneKitTrustworthy(sessionId) {
      return sessionFacesReady(sessionId);
    }

    function warnPaneKitUnavailable(sessionId) {
      const key = String(sessionId);
      if (paneKitWarned.has(key)) return;
      paneKitWarned.add(key);
      console.warn("[dsh-split-workspace] session faces are not materialized for " + key
        + " yet; the pane renders its built-in transcript/composer instead of the stock ones.");
    }

    /** Last composer-chain election per pane, published on
        `window.__dshSplitWorkspace.composerChain`. When an agent asks a question and
        no card appears, this says exactly which link failed: no chain entries
        captured, no pending interaction resolved for the session, no entry
        elected, or an entry elected without a store face. Diagnostics only —
        nothing in the render path reads it. */
    const composerChainDebug = { last: null, slots: null };
    Object.assign(pluginPublicApi(), { composerChain: composerChainDebug });

    /** Probe both slot-ledger surfaces for the keys this plugin consumes.
        `entries()` is the raw registration view (chain keys consume every
        entry); `entriesOfSlot()` is the per-cell winner view the outlets
        actually render (list/array/single keys). They can disagree — a key
        whose entries are owned by a session scope only shows up in one of
        them — and the pane needs whichever surface has the roster. */
    function slotRosterProbe(keys) {
      const out = {};
      for (const key of keys) {
        let raw = null;
        let cells = null;
        try {
          const value = slotsService.entries(key);
          raw = Array.isArray(value) ? value.length : "not-array";
        } catch (error) { raw = "ERR:" + String(error).slice(0, 60); }
        try {
          const value = slotsService.entriesOfSlot(key);
          cells = Array.isArray(value) ? value.length : "not-array";
        } catch (error) { cells = "ERR:" + String(error).slice(0, 60); }
        out[key] = { entries: raw, entriesOfSlot: cells };
      }
      composerChainDebug.slots = out;
      return out;
    }
    Object.defineProperty(composerChainDebug, "live", {
      enumerable: false,
      get: () => slotRosterProbe(["conversation.view", "conversation.composer", "conversation.session.header", "conversation.chat.node"]),
    });
    Object.defineProperty(composerChainDebug, "rootFaces", {
      enumerable: false,
      get: rootFaceNames,
    });
    Object.defineProperty(composerChainDebug, "sessionFaces", {
      enumerable: false,
      get: () => (sessionId) => sessionFaceNames(sessionId),
    });
    Object.defineProperty(composerChainDebug, "panes", {
      enumerable: false,
      get: () => paneDebug,
    });

    /** Last prepared pane bundle, for diagnostics only. */
    const paneDebug = { last: null, faces: {} };

    /** Diagnostics-only writes: cap the per-session map so long-lived
        sessions cannot grow it without bound. */
    function notePaneFace(sessionId, entry) {
      let count = 0;
      for (const key in paneDebug.faces) count += 1;
      if (count > 32) paneDebug.faces = {};
      paneDebug.faces[sessionId] = entry;
    }

    function bindSessionFace(sessionId) {
      if (sessionsService === undefined || sessionsService === null) return undefined;
      try {
        const binding = sessionsService.binding(sessionId);
        if (binding === undefined || binding === null) return undefined;
        return binding.session;
      } catch (error) {
        noteRetainFailure(sessionId, "sessions.binding threw: " + String(error !== null && error !== undefined && error.message !== undefined ? error.message : error).slice(0, 160));
        return undefined;
      }
    }

    // ---- bounded retain retry (1.6.1 regression fix) ---------------------
    // 1.6.0 attempted `sessions.retain()` exactly once, at pane mount. On the
    // 0.2.1 desktop host that attempt loses a race with the session catalog:
    // retain() returns undefined (the session is not resolvable yet), the error
    // was swallowed, no retry was armed, and the pane sat on "Session ended"
    // forever — deterministic on every boot. 1.5.1 was only saved by an
    // incidental re-run when the scraped session-list snapshot arrived, so the
    // fix is an explicit retry driver: backoff 200/600/1500/3000/5000 ms (max
    // 6 attempts), re-armed by `reference.ready`, by session-list snapshot
    // updates and by pane remounts. "Not yet" and "gone" are now distinct:
    // loading hint while retries remain, fallback only after exhaustion, with
    // one console.warn carrying the last caught retain error.
    const RETAIN_RETRY_DELAYS_MS = [200, 600, 1500, 3000, 5000];
    /** Pure policy: delay before retry attempt N+1, null when exhausted. */
    function retainRetryDelay(attempt) {
      if (typeof attempt !== "number" || !Number.isFinite(attempt) || attempt < 0) return null;
      const index = Math.floor(attempt);
      return index >= RETAIN_RETRY_DELAYS_MS.length ? null : RETAIN_RETRY_DELAYS_MS[index];
    }

    const sessionFaceResolvers = new Map();

    /** One pane-session's face + bounded retain retry driver. Deliberately
        plain module code (no React hooks) so the hooks below and the test seam
        drive the SAME logic. `delays` is a test-only override. */
    function createSessionFaceResolver(sessionId, delays) {
      const configured = Array.isArray(delays) && delays.length > 0 ? delays.slice() : null;
      const record = {
        sessionId,
        face: undefined,
        snapshot: { face: undefined, loading: true, exhausted: false, attempts: 0, lastError: null },
        listeners: new Set(),
        attempts: 0,
        exhausted: false,
        lastError: null,
        timer: 0,
        cancelled: false,
        warned: false,
        // Consecutive `sessions.binding()` misses while a face is bound; see
        // revalidatePaneBinding (two misses drop a stale face).
        bindMisses: 0,
      };
      const delayFor = (attempt) => {
        if (configured !== null) return attempt < configured.length ? configured[attempt] : null;
        return retainRetryDelay(attempt);
      };
      const publish = (patch) => {
        record.snapshot = Object.assign({}, record.snapshot, patch);
        for (const listener of [...record.listeners]) {
          try { listener(); } catch {}
        }
      };
      const failureMessage = () => {
        const failure = retainFailureOf(sessionId);
        if (failure !== undefined && failure !== null) return failure.message;
        return record.lastError !== null ? record.lastError : "unknown retain failure";
      };
      const bindNow = () => {
        const face = bindSessionFace(sessionId);
        if (face === undefined || face === null) return false;
        record.face = face;
        record.attempts = 0;
        record.exhausted = false;
        record.lastError = null;
        record.warned = false;
        clearRetainFailure(sessionId);
        notePaneFace(sessionId, {
          path: "bound",
          attempts: record.attempts,
          lastRetainError: null,
          reference: paneSessionReferences.has(sessionId),
          hasSession: true,
        });
        publish({ face, loading: false, exhausted: false, attempts: 0, lastError: null });
        return true;
      };
      const schedule = () => {
        if (record.cancelled || record.face !== undefined || record.timer !== 0) return;
        if (record.listeners.size === 0) return;
        if (record.exhausted === true) return; // already settled; never re-publish in a loop
        const delay = delayFor(record.attempts);
        if (delay === null) {
          record.exhausted = true;
          record.lastError = failureMessage();
          publish({ loading: false, exhausted: true, attempts: record.attempts, lastError: record.lastError });
          notePaneFace(sessionId, { path: "exhausted", attempts: record.attempts, lastRetainError: record.lastError });
          setRuntime({ lastError: "retain:" + String(sessionId) + ": " + record.lastError });
          if (record.warned !== true) {
            record.warned = true;
            try {
              console.warn(LOG_PREFIX + " could not retain session '" + String(sessionId) + "' for a pane after "
                + (record.attempts + 1) + " attempts (" + record.lastError + "). That pane shows its own fallback renderer"
                + " instead of the native transcript. If this persists: window.__dshSplitWorkspace.retry() or reset();"
                + " diagnostics: window.__dshSplitWorkspace.health().lastError — see README > Safety, recovery and diagnostics.");
            } catch {}
          }
          return;
        }
        record.attempts += 1;
        publish({ loading: true, attempts: record.attempts, exhausted: false });
        record.timer = window.setTimeout(() => {
          record.timer = 0;
          attempt();
        }, delay);
      };
      const attempt = () => {
        if (record.cancelled || record.face !== undefined || record.listeners.size === 0) return;
        if (bindNow()) return;
        const reference = ensureSessionReference(sessionId);
        if (record.cancelled || record.face !== undefined) return;
        if (reference === undefined) {
          record.lastError = failureMessage();
          notePaneFace(sessionId, { path: "retain-failed", attempts: record.attempts, lastRetainError: record.lastError });
          schedule();
          return;
        }
        notePaneFace(sessionId, {
          path: "retained",
          attempts: record.attempts,
          lastRetainError: null,
          reference: true,
          hasSession: reference.binding !== undefined && reference.binding !== null,
        });
        if (bindNow()) return;
        // Reference obtained but its binding has not materialized yet: retry on
        // `ready` AND keep the backoff armed, so a never-settling ready promise
        // cannot strand the pane either.
        try {
          const pending = reference.ready;
          if (pending !== undefined && pending !== null && typeof pending.then === "function") {
            pending.then(
              () => { if (!record.cancelled && record.face === undefined) attempt(); },
              () => { if (!record.cancelled && record.face === undefined) schedule(); },
            );
          }
        } catch {}
        schedule();
      };
      record.start = () => {
        if (record.face !== undefined) {
          publish({ face: record.face, loading: false, exhausted: false, lastError: null });
          return;
        }
        if (record.cancelled) { record.cancelled = false; }
        if (record.timer !== 0) return;
        // A (re)mount after exhaustion gets ONE fresh bounded cycle: the host
        // catalog may have loaded in the meantime. List-snapshot nudges below do
        // NOT re-arm, so an exhausted pane can never be driven into a loop.
        if (record.exhausted === true) {
          record.exhausted = false;
          record.attempts = 0;
          record.warned = false;
        }
        // Defer the first probe out of the commit/passive-effect pass: the
        // catalog race resolves a tick later anyway, and this keeps the store
        // subscription setup free of synchronous publishes.
        record.timer = window.setTimeout(() => {
          record.timer = 0;
          attempt();
        }, 0);
      };
      record.nudge = () => {
        if (record.cancelled || record.face !== undefined || record.timer !== 0) return;
        if (record.listeners.size === 0) return;
        if (record.exhausted === true) return; // settled; wait for a remount
        attempt();
      };
      record.subscribe = (listener) => {
        record.listeners.add(listener);
        if (record.listeners.size === 1) record.start();
        return () => {
          record.listeners.delete(listener);
          if (record.listeners.size === 0 && record.timer !== 0) {
            try { window.clearTimeout(record.timer); } catch {}
            record.timer = 0;
          }
        };
      };
      record.getSnapshot = () => record.snapshot;
      /** Adopt a DIFFERENT live session face (generation replaced upstream).
          The snapshot object is replaced too, so the reactive hooks re-render. */
      record.publishFace = (face) => {
        if (record.cancelled) return;
        if (record.snapshot.face === face && record.snapshot.loading !== true) return;
        publish({ face, loading: false, exhausted: false, attempts: 0, lastError: null });
      };
      record.dispose = () => {
        record.cancelled = true;
        if (record.timer !== 0) {
          try { window.clearTimeout(record.timer); } catch {}
          record.timer = 0;
        }
        record.listeners.clear();
      };
      return record;
    }

    function sessionFaceResolver(sessionId) {
      let record = sessionFaceResolvers.get(sessionId);
      if (record === undefined) {
        record = createSessionFaceResolver(sessionId);
        sessionFaceResolvers.set(sessionId, record);
      }
      return record;
    }

    /** Reactive face + retry status for one pane's session. */
    function useSessionFaceStatus(sessionId) {
      const resolver = sessionFaceResolver(sessionId);
      return React.useSyncExternalStore(resolver.subscribe, resolver.getSnapshot, resolver.getSnapshot);
    }

    /** One pane's session face, RETAINED with bounded retries.
        0.2.0 hands out a binding only for an already-retained generation
        (`sessions.binding(id)` borrows without extending), so a pane opened on
        a session nobody else holds — a dropped-in conversation, or a pane on a
        session the native view has moved away from — has no face until this
        plugin retains it. `sessionFaceResolver` owns the retain call, its
        backoff and its diagnostics; this hook only subscribes.
        The scraped sidebar list is ADVISORY ONLY: a live pane whose row is
        temporarily filtered/collapsed/virtualized out of the sidebar must keep
        rendering its last-known face (the old cleared-on-list-loss behaviour
        showed "Session ended" over a live conversation). A LATE list snapshot
        is used as a retry signal instead. */
    function useSessionFace(sessionId) {
      const status = useSessionFaceStatus(sessionId);
      const listSnapshot = useSessionsList();
      React.useEffect(() => {
        if (listSnapshot !== null && listSnapshot !== undefined) sessionFaceResolver(sessionId).nudge();
        // A session-list tick is also the cheapest moment to notice that the
        // pane's binding went stale (generation replaced / reference dropped):
        // re-binding here is what lets a pane recover WITHOUT the reload button.
        try { revalidatePaneBinding(sessionId); } catch {}
      }, [listSnapshot, sessionId]);
      return status.face;
    }

    /** Sticky last-known summaries: the pane header keeps the title/cwd of a
        live session whose sidebar row disappeared. Bounded. */
    const lastSessionSummaries = new Map();
    function rememberSessionSummary(sessionId, summary) {
      if (typeof sessionId !== "string" || sessionId === "" || summary === null || summary === undefined) return;
      if (lastSessionSummaries.size > 64 && !lastSessionSummaries.has(sessionId)) lastSessionSummaries.clear();
      lastSessionSummaries.set(sessionId, summary);
    }


    function basenameOf(cwd) {
      if (typeof cwd !== "string" || cwd === "") return "";
      return cwd.replace(/[\\/]+$/, "").split(/[\\/]/).pop() || cwd;
    }

    // ---------------------------------------------------------------------
    // hooks
    // ---------------------------------------------------------------------

    function useObserved(source, fallback) {
      const subscribe = React.useMemo(
        () => (source === undefined || source === null ? () => () => {} : (fn) => source.subscribe(fn)),
        [source],
      );
      const getSnapshot = React.useMemo(
        () => (source === undefined || source === null ? () => fallback : () => source.getSnapshot()),
        [source, fallback],
      );
      return React.useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
    }

    function useTree() {
      React.useSyncExternalStore(treeStore.subscribe, treeStore.getRevision, treeStore.getRevision);
      return treeStore.getSnapshot();
    }

    /** LEGACY pending-interaction source (0.1.5): the uiSession service exposed
        the pending map directly. The 0.2.x UiSession service has NO such
        property, so this path yields nothing on the live host — it stays as the
        fallback for 0.1.x compositions. The live source is the ROOT standard
        `useSessionStatus` hook, read by RootPendingProbe below. */
    const EMPTY_PENDING_INTERACTIONS = new Map();
    function pendingInteractionsSource() {
      const service = uiSessionService;
      if (service === undefined || service === null) return undefined;
      const source = service.pendingInteractions;
      return source !== undefined && source !== null && typeof source.getSnapshot === "function" ? source : undefined;
    }
    function useLegacySessionPendingInteraction(selector) {
      const subscribe = React.useCallback((notify) => {
        const source = pendingInteractionsSource();
        if (source === undefined || typeof source.subscribe !== "function") return () => {};
        return source.subscribe(notify);
      }, []);
      const getSnapshot = React.useCallback(
        () => {
          const source = pendingInteractionsSource();
          return source === undefined ? EMPTY_PENDING_INTERACTIONS : source.getSnapshot();
        },
        [],
      );
      const snapshot = React.useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
      if (selector === undefined) return snapshot;
      return snapshot === null || snapshot === undefined || typeof snapshot.get !== "function"
        ? undefined
        : selector(snapshot);
    }

    // ---- root-sourced pending interactions (0.2.x) ------------------------
    // The stock conversation reads
    //   useSessionStatus((snapshot) => snapshot.get(sessionId)?.pendingInteraction)
    // from its ROOT standard kit. A root hook can only be called inside a
    // component, so each pane mounts a tiny probe component that subscribes the
    // root hook and publishes the value into this module store; ChatPane then
    // reads it without branching its own hook list.
    const rootPendingBySession = new Map();
    const rootPendingListeners = new Set();
    function setRootPending(sessionId, pending) {
      if (typeof sessionId !== "string" || sessionId === "") return;
      const previous = rootPendingBySession.get(sessionId);
      if (previous === pending) return;
      if (pending === undefined || pending === null) rootPendingBySession.delete(sessionId);
      else rootPendingBySession.set(sessionId, pending);
      for (const listener of [...rootPendingListeners]) {
        try { listener(); } catch {}
      }
    }
    function useRootPendingInteraction(sessionId) {
      return React.useSyncExternalStore(
        (listener) => {
          rootPendingListeners.add(listener);
          return () => { rootPendingListeners.delete(listener); };
        },
        () => rootPendingBySession.get(sessionId),
        () => rootPendingBySession.get(sessionId),
      );
    }
    /** Mounted by ChatPane only when the harvested root kit carries
        `useSessionStatus`; its OWN hook list is fixed (one root hook + one
        effect), so the root source can appear/disappear without touching the
        pane's hook order. */
    function RootPendingProbe({ useSessionStatus, sessionId }) {
      const pending = useSessionStatus((snapshot) => {
        if (snapshot === null || snapshot === undefined || typeof snapshot.get !== "function") return undefined;
        const status = snapshot.get(sessionId);
        return status !== null && status !== undefined ? status.pendingInteraction : undefined;
      });
      React.useEffect(() => {
        setRootPending(sessionId, pending === null ? undefined : pending);
      }, [pending, sessionId]);
      React.useEffect(() => () => setRootPending(sessionId, undefined), [sessionId]);
      return null;
    }

    function useSessionsList() {
      return useObserved(sessionsListSource, null);
    }

    /** Selector hook factory over one SessionFace. Registers no hooks in the
        factory itself (it may run conditionally). */
    function makeUseSession(face) {
      const subscribe =
        face === undefined || face === null
          ? (cb) => () => {}
          : (cb) => face.subscribe(cb);
      const readSnapshot = face === undefined || face === null ? () => null : () => face.getSnapshot();
      return function useSession(selector) {
        const cache = React.useRef({ snapshot: undefined, selector: undefined, value: undefined });
        const compute = () => {
          const snapshot = readSnapshot();
          const entry = cache.current;
          if (entry.snapshot === snapshot && entry.selector === selector) return entry.value;
          const value = snapshot === null ? null : selector(snapshot);
          cache.current = { snapshot, selector, value };
          return value;
        };
        return React.useSyncExternalStore(subscribe, compute, compute);
      };
    }

    /** Selector hook factory over any observable store face. */
    function makeUseStoreFace(store, fallbackValue) {
      const subscribe =
        store === undefined || store === null || typeof store.subscribe !== "function"
          ? (cb) => () => {}
          : (cb) => store.subscribe(cb);
      const read = store === undefined || store === null || typeof store.getSnapshot !== "function"
        ? () => (fallbackValue === undefined ? null : fallbackValue)
        : () => store.getSnapshot();
      return function useStoreFace(selector) {
        const cache = React.useRef({ snapshot: undefined, selector: undefined, value: undefined });
        const compute = () => {
          const snapshot = read();
          const entry = cache.current;
          if (entry.snapshot === snapshot && entry.selector === selector) return entry.value;
          const value = selector === undefined ? snapshot : selector(snapshot);
          cache.current = { snapshot, selector, value };
          return value;
        };
        return React.useSyncExternalStore(subscribe, compute, compute);
      };
    }

    /** useSessions standard-kit hook: selector over the sessions list store. */
    function makeUseSessions() {
      const useList = makeUseStoreFace(sessionsListSource, { ids: [], byId: {} });
      return function useSessions(selector) {
        return useList(selector || ((s) => s));
      };
    }

    /** useProjection standard-kit hook over session projections. Per-face
        hooks are cached so subscribe identities stay stable across renders.

        An UNRESOLVED face is deliberately not cached. The kit is built once
        per pane, so caching a miss would freeze that projection key to
        `undefined` for the pane's whole life: `useProjection("sessionStats")`
        would fall back to the window-scoped derive path (counts and the tok/s
        average lagging behind) and `useProjection("tokenUsage")` would drop
        the whole token / cache-hit half of the composer stats row, because
        `hasTokens` then stays false. The stock renderer re-resolves its
        projection source on every render, so retrying here is the parity fix.

        Every render still calls exactly ONE store hook — the unresolved path
        hands back a shared no-op face — because skipping the call would change
        the hook count and blow up React the moment the face appeared. */
    function makeUseProjection(session) {
      const cache = new Map();
      const pending = makeUseStoreFace(undefined, undefined);
      return function useProjection(name, selector) {
        let useFace = cache.get(name);
        if (useFace === undefined) {
          let face;
          try {
            face = session !== undefined && session !== null && session.projections !== undefined
              ? session.projections.faceOf(name)
              : undefined;
          } catch {
            face = undefined;
          }
          if (face !== undefined && face !== null) {
            useFace = makeUseStoreFace(face, undefined);
            cache.set(name, useFace);
          } else {
            if (captureLog["projection:" + name] !== true) {
              captureLog["projection:" + name] = true;
              console.warn("[dsh-split-workspace] projection '" + name + "' is not resolvable yet; retrying every render");
            }
            useFace = pending;
          }
        }
        return useFace((snapshot) => {
          if (snapshot === null || snapshot === undefined) return undefined;
          return selector === undefined ? snapshot : selector(snapshot);
        });
      };
    }

    // ---------------------------------------------------------------------
    // chat snapshot helpers (fallback renderer)
    // ---------------------------------------------------------------------

    function blockText(content) {
      if (!Array.isArray(content)) return "";
      return content
        .map((block) => (block !== null && typeof block === "object" && block.type === "text" && typeof block.text === "string" ? block.text : ""))
        .join("");
    }

    function firstLine(text, max) {
      const line = String(text).split("\n").find((candidate) => candidate.trim() !== "") || "";
      return line.length > max ? line.slice(0, max - 1) + "…" : line;
    }

    function formatClock(ms) {
      const total = Math.max(0, Math.round(ms / 1000));
      const m = Math.floor(total / 60);
      const s = total % 60;
      return m > 0 ? m + "m" + String(s).padStart(2, "0") + "s" : s + "s";
    }

    // One transient pane toast at a time (4s floor between announcements).
    let paneToastAt = 0;
    /** Fire-and-forget transient toast for outcomes the native UI renders only
        as a muted transcript row (e.g. /compact completion). Never throws. */
    /** Rename a pane session through the host's binding, the same path the
        stock rename dialog uses. Never throws; a rejected rename just leaves
        the title unchanged and the next summary refresh corrects it. */
    function renamePaneSession(sessionId, nextTitle) {
      try {
        if (sessionsService !== undefined && sessionsService !== null && typeof sessionsService.using === "function") {
          Promise.resolve(sessionsService.using(sessionId, { source: "splitView" }, (reference) => reference.binding.session.rename(nextTitle))).catch(() => {});
          return;
        }
        const binding = sessionsService !== undefined && sessionsService !== null && typeof sessionsService.binding === "function"
          ? sessionsService.binding(sessionId)
          : undefined;
        if (binding !== undefined && binding !== null && binding.session !== undefined) {
          Promise.resolve(binding.session.rename(nextTitle)).catch(() => {});
        }
      } catch {}
    }

    function showPaneToast(message, force) {
      const now = Date.now();
      if (force !== true && now - paneToastAt < 4000) return;
      paneToastAt = now;
      try {
        // One toast at a time: forced action feedback may replace an earlier
        // one before its 4.2s lifetime ends.
        for (const previous of document.querySelectorAll(".dsv-toast")) {
          try { previous.remove(); } catch {}
        }
        const el = document.createElement("div");
        el.className = "dsv-toast";
        el.setAttribute("role", "status");
        el.textContent = String(message);
        el.style.cssText = "position:fixed;left:50%;bottom:104px;transform:translateX(-50%);z-index:2147483000;"
          + "max-width:min(640px,80vw);padding:8px 14px;border-radius:10px;"
          + "background:var(--dsw-alias-bg-overlay,rgba(28,28,32,.96));color:var(--dsw-alias-label-primary,#f2f2f2);"
          + "border:1px solid var(--dsw-alias-border-l1,rgba(255,255,255,.18));box-shadow:0 6px 24px rgba(0,0,0,.35);"
          + "font-size:12px;line-height:18px;pointer-events:none;text-align:center;";
        document.body.appendChild(el);
        window.setTimeout(() => { try { el.remove(); } catch {} }, 4200);
      } catch {}
    }

    // ---------------------------------------------------------------------
//#endregion src/client/faces.js

//#region src/client/pane-kit.js
    // slot capture: re-host the native conversation components per pane
    // ---------------------------------------------------------------------

    const captureLog = {};

    function capturedEntries(key) {
      if (slotsService === undefined || slotsService === null) return [];
      try {
        // Prefer the renderer's OWN outlet view. `entriesOfSlot` yields the
        // winners a slot outlet would render: it skips entries the slot core
        // has ABDICATED (an entry that threw is permanently benched) and
        // dedupes by cell id. `entries()` is the raw registration ledger and
        // does neither, so a benched or crashed entry stayed mounted here
        // forever, re-throwing on every render into a PaneBoundary that
        // renders null — the cell silently vanished from the pane while the
        // stock outlet kept rendering its neighbours.
        const source = typeof slotsService.entriesOfSlot === "function"
          ? (name) => slotsService.entriesOfSlot(name)
          : (name) => slotsService.entries(name);
        const raw = source(key);
        if (!Array.isArray(raw)) return [];
        return raw;
      } catch (error) {
        if (captureLog[key] !== true) {
          captureLog[key] = true;
          console.warn("[dsh-split-workspace] slots.entries(" + key + ") unavailable:", String(error).slice(0, 120));
        }
        return [];
      }
    }

    /** Best-effort extraction of { options, component, raw } from an entry record.
        Ground truth (SlotCore.register): the record is
        { component, options: {key?,id?,order?,label?,priority?}, select?, inject?,
          children?, store?, locale?, registrant? } — select/inject live on the
          record itself, not inside options. */
    function entryParts(entry) {
      if (entry === null || entry === undefined) return null;
      const options = entry.options !== undefined ? entry.options : entry;
      const component =
        entry.component !== undefined ? entry.component
        : entry.Component !== undefined ? entry.Component
        : entry.value !== undefined ? entry.value
        : entry.render !== undefined ? entry.render
        : typeof entry === "function" ? entry
        : null;
      if (component === null || component === undefined) return null;
      return { options, component, raw: entry };
    }

    function findEntryInList(entries, match) {
      for (const entry of entries) {
        const parts = entryParts(entry);
        if (parts === null) continue;
        if (match === undefined) return parts;
        if (match(parts.options, parts.component)) return parts;
      }
      return null;
    }

    function findEntry(key, match) {
      return findEntryInList(capturedEntries(key), match);
    }

    function conversationTranslate() {
      if (conversationT !== null) return conversationT;
      if (localeService === undefined || localeService === null) return (key) => key;
      try {
        conversationT = localeService.bind("conversation");
      } catch {
        conversationT = null;
      }
      return conversationT !== null ? conversationT : (key) => key;
    }

    /** The framework binds each slot occupant's `t` to that occupant's OWN
        locale namespace. The kit's `t` is bound to "conversation", so entries
        from other packages (model selection: "effort.providerDefault", …)
        would render raw keys. Bind per entry when the record carries a
        different namespace. */
    function entryTranslate(entry) {
      if (localeService === undefined || localeService === null) return undefined;
      try {
        const ns = entry !== null && entry !== undefined && typeof entry.locale === "string" ? entry.locale : null;
        if (ns === null || ns === "" || ns === "conversation") return undefined;
        const bound = localeService.bind(ns);
        return typeof bound === "function" ? bound : undefined;
      } catch {
        return undefined;
      }
    }

    /** Per-session scroll positions for re-hosted chat/trajectory views.
        Bounded: a long page life with many conversations must not grow this
        map without limit (one entry per session, oldest out first). */
    const chatScrollMemory = new Map();
    function rememberChatScroll(sessionId, position) {
      if (typeof sessionId !== "string" || sessionId === "") return;
      if (position === null || position === undefined) {
        chatScrollMemory.delete(sessionId);
        return;
      }
      if (chatScrollMemory.size >= 32 && !chatScrollMemory.has(sessionId)) {
        const oldest = chatScrollMemory.keys().next();
        if (oldest.done !== true) chatScrollMemory.delete(oldest.value);
      }
      chatScrollMemory.set(sessionId, position);
    }

    /** Per-pane image intake (drag-drop + clipboard paste) wired to each
        pane's re-hosted composer face. */
    const paneImageIntake = new Map();

    /** Per-pane Lexical root guards ({ editor, dispose, retire }) — see
        prepareNative: the hidden stock composer for the same session strips or
        steals the editor's root element on mount/unmount, orphaning the pane's
        editor. */
    const paneEditorGuards = new Map();

    /** Elements carrying a LIVE IME composition (element -> last event stamp).
        Lexical binds its composition listeners — and its keymap's `composing`
        flag — to the editor ROOT element, so anything that re-points that root,
        or re-lays-out its surroundings, while a composition is live ORPHANS the
        preedit: the browser keeps painting the composition underline, Lexical
        never sees the compositionend, and every composition-gated branch
        (Enter above all) misfires from then on. So the plugin stands down on a
        pane while a composition is live inside it.

        Keyed by the element the composition targets (the contenteditable, or a
        TUI textarea). A `focusout` retires the entry, so a composition killed
        without a compositionend cannot wedge a pane forever; the age cap is a
        second backstop. */
    const composingSince = new Map();
    const COMPOSITION_STALE_MS = 30000;
    const noteComposition = (event) => {
      const target = event.target;
      if (target === null || target === undefined || target.nodeType !== 1) return;
      if (event.type === "compositionend") composingSince.delete(target);
      else composingSince.set(target, Date.now());
    };
    const retireComposition = (event) => {
      const target = event.target;
      if (target !== null && target !== undefined && target.nodeType === 1) composingSince.delete(target);
    };
    /** True while `scope` (or anything inside it) has a live composition. */
    const composingIn = (scope) => {
      if (scope === null || scope === undefined) return false;
      const now = Date.now();
      for (const [el, at] of composingSince) {
        if (now - at > COMPOSITION_STALE_MS) { composingSince.delete(el); continue; }
        if (el === scope) return true;
        try { if (typeof scope.contains === "function" && scope.contains(el)) return true; } catch {}
      }
      return false;
    };

    /** Last session the user actually typed into — focus fallback target. */
    let lastTypedSessionId = null;
    const paneTypingUnsubs = new Map();
    try { lastTypedSessionId = window.localStorage.getItem("dsh.split-workspace.last-typed.v1"); } catch {}
    function rememberTypedSession(id) {
      lastTypedSessionId = id;
      try { window.localStorage.setItem("dsh.split-workspace.last-typed.v1", id); } catch {}
    }

    /** Per-pane chat store instances (selection/inspect/draft/view currency). */
    const paneChatStores = new Map();
    function paneChatStore(sessionId) {
      let store = paneChatStores.get(sessionId);
      if (store !== undefined) return store;
      let snapshot = { selection: null, draft: "", view: null, inspect: null, turnProcesses: [] };
      const listeners = new Set();
      const emit = () => {
        for (const fn of [...listeners]) fn();
      };
      store = {
        useStore(selector) {
          const use = makeUseStoreFace(
            { subscribe: (fn) => store.subscribe(fn), getSnapshot: () => snapshot },
            snapshot,
          );
          return use(selector);
        },
        subscribe(fn) {
          listeners.add(fn);
          return () => {
            listeners.delete(fn);
          };
        },
        getSnapshot: () => snapshot,
        actions: {
          select: (target) => {
            snapshot = { ...snapshot, selection: target };
            emit();
          },
          setDraft: (text) => {
            snapshot = { ...snapshot, draft: text };
            emit();
          },
          setView: (view) => {
            snapshot = { ...snapshot, view };
            emit();
          },
          setInspect: (target) => {
            snapshot = { ...snapshot, inspect: target };
            emit();
          },
          // dsh 0.1.5 chat store action: the manually expanded answer per
          // Turn (storedTurnProcessEntry reads snapshot.turnProcesses).
          setTurnProcessOpen: (turn, answerStep, open) => {
            const list = Array.isArray(snapshot.turnProcesses) ? [...snapshot.turnProcesses] : [];
            const index = list.findIndex((entry) => entry !== null && entry !== undefined && entry.turn === turn);
            if (open !== true) {
              if (index >= 0) list.splice(index, 1);
            } else if (index < 0) {
              list.push({ turn, answerStep });
            } else {
              list[index] = { turn, answerStep };
            }
            snapshot = { ...snapshot, turnProcesses: list };
            emit();
          },
        },
      };
      paneChatStores.set(sessionId, store);
      return store;
    }

    /** Standard hook prop naming (matches the slots runtime's
        standardHookPropName): "chat" → "useChat", "chatNode" → "useChatNode". */
    function hookPropName(name) {
      const text = String(name);
      return "use" + text.charAt(0).toUpperCase() + text.slice(1);
    }

    /** Keyed selector hook over a keyed-source resolver — the local port of
        the renderer's keyedObservableHook: use<Name>(key, selector). */
    function makeKeyedUseFace(resolver) {
      const cache = new Map();
      return function useKeyedFace(key, selector, equal) {
        let use = cache.get(key);
        if (use === undefined) {
          let source;
          try { source = resolver(key); } catch { source = undefined; }
          use = makeUseStoreFace(source, undefined);
          cache.set(key, use);
        }
        return use(selector === undefined ? (value) => value : selector);
      };
    }

    /** Per-entry store instances (renderer parity): handle -> session -> instance. */
    const entryStoreCache = new Map();

    /** Instantiate the store an entry declares, exactly like the renderer's
        host.storeOf(entry, scoped binding): the declared handle mints one
        instance per scope key. Components read their own domain store through
        it (ExpandButton reads state.bySession[sessionId], ChatView reads
        state.turnProcesses, …) — handing them any other store crashes their
        selectors.

        `scopeKey` is the renderer's own scope key: a Session binding's key on
        0.2.0 (the session id), the legacy "session-<id>" spelling on 0.1.x.
        The instance is this plugin's own either way (the renderer's cache is
        not reachable), so the key only has to be stable and distinct. */
    function entryStoreInstance(parts, sessionId, scopeKey) {
      if (parts === null || parts === undefined) return null;
      const raw = parts.raw;
      const opts = parts.options;
      let handle = raw !== null && raw !== undefined && raw.store !== undefined ? raw.store
        : (opts !== null && opts !== undefined && opts.store !== undefined ? opts.store : undefined);
      // Registration accepts a handle or a thunk that mints one; the registry
      // resolves the thunk once (`typeof options.store === "function"`).
      if (typeof handle === "function" && handle.create === undefined) {
        try { handle = handle(); } catch (error) { handle = undefined; }
      }
      if (handle === undefined || handle === null || typeof handle.create !== "function") return null;
      let bySession = entryStoreCache.get(handle);
      if (bySession === undefined) {
        bySession = new Map();
        entryStoreCache.set(handle, bySession);
      }
      const key = typeof scopeKey === "string" && scopeKey !== "" ? scopeKey : "session-" + sessionId;
      if (bySession.has(key)) return bySession.get(key);
      let instance = null;
      try { instance = handle.create(key); } catch (error) { instance = null; }
      bySession.set(key, instance);
      return instance;
    }

    /** The useStore/actions pair for one entry, or {} when it declares no store. */
    function entryStoreProps(parts, sessionId, scopeKey) {
      const instance = entryStoreInstance(parts, sessionId, scopeKey);
      if (instance === null || instance === undefined) return {};
      return {
        useStore: makeUseStoreFace(instance, undefined),
        actions: instance.actions,
      };
    }

    /** Mirror the slots runtime's InjectFace semantics: an inject result of
        { hooks: { name: store } } surfaces each store as a `use<Name>` hook
        prop (hooks.duration → useDuration), and { keyedHooks: { name: resolver } }
        surfaces as a keyed `use<Name>(key, selector)` prop (0.1.5's ChatView
        reads useChatNode/useChatNodeProcess this way). Everything else passes
        through. Without this, re-hosted views (TrajectoryView and friends)
        never receive their hook props and render broken. */
    function injectFaceProps(result) {
      if (result === null || result === undefined) return {};
      const out = {};
      for (const key of Object.keys(result)) {
        const value = result[key];
        if (key === "hooks" && value !== null && typeof value === "object") {
          for (const hookName of Object.keys(value)) {
            if (value[hookName] === undefined) continue;
            out[hookPropName(hookName)] = makeUseStoreFace(value[hookName], undefined);
          }
        } else if (key === "keyedHooks" && value !== null && typeof value === "object") {
          for (const hookName of Object.keys(value)) {
            if (value[hookName] === undefined) continue;
            out[hookPropName(hookName)] = makeKeyedUseFace(value[hookName]);
          }
        } else {
          out[key] = value;
        }
      }
      return out;
    }

    /** dsh 0.1.5: materialize one session's standard source exactly like the
        slots renderer does (materializeStandardBinding): plain props verbatim,
        hooks as identity-stable use<Name> selector hooks, keyed hooks as keyed
        selector hooks. The re-hosted native components read standard faces
        (useChat, useConversation, useInput, useSession, ...) off this kit; on
        0.1.5 they come from the uiSession service's registered contributions
        (ui-chat contributes `chat`, ui-conversation `conversation`/`input`
        + inputActions, ui-session `session`, ...). */
    function materializeSessionStandard(sessionId) {
      const binding = resolveSessionBinding(sessionId);
      if (binding === undefined || binding === null) return { faces: {}, key: undefined };
      const out = {};
      const props = binding.props;
      if (props !== null && props !== undefined && typeof props === "object") {
        for (const key of Object.keys(props)) out[key] = props[key];
      }
      const hooks = binding.hooks;
      if (hooks !== null && hooks !== undefined && typeof hooks === "object") {
        for (const key of Object.keys(hooks)) {
          if (hooks[key] === undefined) continue;
          out[hookPropName(key)] = makeUseStoreFace(hooks[key], undefined);
        }
      }
      const keyedHooks = binding.keyedHooks;
      if (keyedHooks !== null && keyedHooks !== undefined && typeof keyedHooks === "object") {
        for (const key of Object.keys(keyedHooks)) {
          if (keyedHooks[key] === undefined) continue;
          out[hookPropName(key)] = makeKeyedUseFace(keyedHooks[key]);
        }
      }
      // 0.2.0 store scope key: the registry mints entry stores with
      // `handle.create(scopeBinding.key)`, and a Session binding's key IS the
      // session id (ui-session's materialize: `key: binding.sessionId`).
      // 0.1.x bindings carried no key, so the legacy "session-<id>" spelling
      // stays as the fallback (the plugin owns these instances either way).
      const key = typeof binding.key === "string" && binding.key !== "" ? binding.key : "session-" + sessionId;
      return { faces: out, key };
    }

    /** The standard session kit for one pane. Built ONCE per (sessionId,
        session) in ChatPane's memo — identities must stay stable so the
        re-hosted native components do not resubscribe every render.

        Returns the component kit, the STANDARD faces alone (root + session,
        exactly what the renderer passes to slot-level inject factories as
        `standard`), and the store scope key for entry stores. */
    function makeKit(sessionId, session, rootFaces) {
      const kit = {
        sessionId,
        useSession: makeUseSession(session),
        useSessions: makeUseSessions(),
        useProjection: makeUseProjection(session),
        t: conversationTranslate(),
      };
      // Root faces are the canonical implementations of the GLOBAL hooks
      // (useSessions over the real list store, useSessionStatus, …): they beat
      // this plugin's own stand-ins, which exist only for compositions that
      // never published a root kit (0.1.5 resolve() merges them itself).
      if (rootFaces !== null && rootFaces !== undefined) {
        for (const key of Object.keys(rootFaces)) kit[key] = rootFaces[key];
      }
      // Session-scoped faces win over everything (0.1.5 injects them here too).
      const sessionStandard = materializeSessionStandard(sessionId);
      for (const key of Object.keys(sessionStandard.faces)) kit[key] = sessionStandard.faces[key];
      const standard = rootFaces !== null && rootFaces !== undefined
        ? { ...rootFaces, ...sessionStandard.faces }
        : { ...sessionStandard.faces };
      // The kit is built once per pane, so a resolution miss here is permanent
      // for that pane. `useChat` is the one that matters most: slot occupants
      // like the composer stats row call it unconditionally, and without it
      // they throw on every render straight into the (silent) pane boundary —
      // the cell just disappears. Say so loudly instead of letting it vanish.
      if (kit.useChat === undefined) {
        const seen = captureLog["kit:useChat:" + sessionId];
        captureLog["kit:useChat:" + sessionId] = (seen === undefined ? 0 : seen) + 1;
        if (seen === undefined) {
          console.warn("[dsh-split-workspace] standard session faces unresolved for " + sessionId
            + " (no useChat); slot occupants that need them will render nothing. keys: "
            + Object.keys(sessionStandard.faces).join(","));
        }
      }
      return { kit, standard, scopeKey: sessionStandard.key };
    }

    /** Clone the kit (shallow) and merge extras — owner props win. */
    function kitProps(kit, extra) {
      const props = { ...kit };
      if (extra !== undefined && extra !== null) {
        for (const key of Object.keys(extra)) props[key] = extra[key];
      }
      return props;
    }

    // ---------------------------------------------------------------------
    // slot-level inject faces (0.1.x + 0.2.0)
    //
    // Beside the entry's own `inject(sessionId, actions)` face, a slot KEY can
    // declare a common inject face on the registration that declares it
    // (`children: { "<key>": { kind, scope, inject } }`). The stock renderer
    // folds it into every entry of that key in two halves:
    //   * `hooks`/`keyedHooks` sources          -> bound use<Name> props
    //   * FUNCTION-valued `hooks` members       -> "slot hook factories",
    //     invoked per render occurrence with (standard, hookContext)
    // The second half is what 0.2.0 introduced for the Chat node seat:
    // ui-chat declares `inject: { hooks: { turnData: …, disclosure:
    // (_standard, { disclosureReset }) => … } }` and ChatView passes the
    // per-node context through its `renderSlot(..., { hookContext })` call.
    // A pane that re-hosts ChatView must therefore honor `hookContext` and run
    // those factories, or every reasoning/tool row dies on
    // "useDisclosure is not a function".
    // ---------------------------------------------------------------------

    const slotInjectCache = new WeakMap();
    const EMPTY_SLOT_INJECT = { props: {} };

    /** Normalize one slot-level inject face by object identity (the declaration
        keeps one face object for the slot's whole life). */
    function cachedSlotInject(face) {
      if (face === undefined || face === null) return EMPTY_SLOT_INJECT;
      let bound = slotInjectCache.get(face);
      if (bound !== undefined) return bound;
      const definitions = face.hooks;
      if (definitions === undefined || definitions === null || typeof definitions !== "object") {
        bound = { props: face };
        slotInjectCache.set(face, bound);
        return bound;
      }
      const props = {};
      for (const key of Object.keys(face)) {
        if (key !== "hooks") props[key] = face[key];
      }
      let factories = null;
      for (const name of Object.keys(definitions)) {
        const definition = definitions[name];
        if (definition === undefined) continue;
        const hookName = hookPropName(name);
        if (typeof definition === "function") {
          if (factories === null) factories = {};
          factories[name] = definition;
        } else {
          props[hookName] = makeUseStoreFace(definition, undefined);
        }
      }
      bound = factories === null ? { props } : { props, slotHookFactories: factories };
      slotInjectCache.set(face, bound);
      return bound;
    }

    /** The declaration-owned inject face of one slot key, or undefined. */
    function slotInjectFaceOf(name) {
      const service = slotsService;
      if (service === undefined || service === null || typeof service.spec !== "function") return undefined;
      try {
        const spec = service.spec(name);
        return spec === undefined || spec === null ? undefined : spec.inject;
      } catch (error) {
        return undefined;
      }
    }

    /** Bind the function-valued slot hooks for ONE render occurrence. */
    function bindSlotHookFactories(factories, standard, hookContext) {
      const hooks = {};
      for (const name of Object.keys(factories)) {
        try {
          hooks[hookPropName(name)] = factories[name](standard, hookContext);
        } catch (error) {
          if (captureLog["slotFactory:" + name] !== true) {
            captureLog["slotFactory:" + name] = true;
            console.warn("[dsh-split-workspace] slot hook factory '" + name + "' failed:", String(error).slice(0, 140));
          }
        }
      }
      return hooks;
    }

    // ---------------------------------------------------------------------
    // factory-slot parity (0.2.1 framework seats)
    //
    // The 0.2.1 renderer attaches `renderFactorySlot` to EVERY re-hosted entry
    // (see renderer `standardKit`). Components migrated to factory slots call it
    // unconditionally — the user-message bubble (`UserStyleBubble` in ui-chat
    // calls `props.renderFactorySlot("conversation.chat.user.content", …)`) and
    // the model selector's label (`ModelSelect` calls
    // `props.renderSlot("conversation.input.model.label", …)` from its factory
    // kit) are the live-breakage cases. Without this seat the re-hosted render
    // throws "renderFactorySlot is not a function" / "renderSlot is not a
    // function" into the pane boundary, so user messages and model-label seats
    // vanish on 0.2.1.
    //
    // This is a GUARDED reimplementation of the renderer's FactoryOutlet on top
    // of the public host face (`slotsService.hostFace()`): version
    // subscription, factory lookup, ancestry recursion guard, its own error
    // boundary that renders the caller's fallback and never escalates to the
    // pane boundary, the factory kit assembled from THIS pane's standard faces
    // (plus the declared-children renderSlot/renderSlotChain seats, locale `t`,
    // store pair and inject face), and a `useFactorySlot` stub for nested local
    // slots. When the host face is unavailable the outlet renders the fallback
    // and logs once — it never throws into React render. Compatible with the
    // 0.2.0 host face too (same subscribeFactory/factoryOf surface).
    // ---------------------------------------------------------------------

    /** Cordis ctx of the plugin, used as the synthetic factory store scope
        owner (`bindStoreScope` wants {key, ctx}). Set in apply(). */
    let pluginCtx = null;
    let hostFaceCache = null;
    function factoryHostFace() {
      const service = slotsService;
      if (service === undefined || service === null || typeof service.hostFace !== "function") return null;
      if (hostFaceCache !== null && hostFaceCache.service === service) return hostFaceCache.face;
      try {
        const face = service.hostFace();
        if (face === undefined || face === null
            || typeof face.subscribeFactory !== "function"
            || typeof face.getFactoryVersion !== "function"
            || typeof face.factoryOf !== "function") return null;
        hostFaceCache = { service, face };
        return face;
      } catch {
        return null;
      }
    }

    const EMPTY_FACTORY_ANCESTRY = new Set();
    let factoryAncestryContext = null;
    function factoryAncestry() {
      // Lazy so module evaluation never depends on React.createContext (the
      // bundle also evaluates under minimal test shims).
      if (factoryAncestryContext === null) factoryAncestryContext = React.createContext(EMPTY_FACTORY_ANCESTRY);
      return factoryAncestryContext;
    }
    const NOOP_FACTORY_COMPONENT = () => null;
    /** `useFactorySlot` replacement: a local-slot factory renders its declared
        fallback (or nothing) instead of throwing outside its occurrence. */
    function factorySlotStub(name, fallback) {
      return fallback !== undefined && fallback !== null ? fallback : NOOP_FACTORY_COMPONENT;
    }
    function bindFactoryLocale(namespace) {
      if (typeof namespace !== "string" || namespace === "" || localeService === undefined || localeService === null) return undefined;
      try {
        const bound = localeService.bind(namespace);
        return typeof bound === "function" ? bound : undefined;
      } catch {
        return undefined;
      }
    }

    class FactorySlotBoundary extends React.Component {
      constructor(props) {
        super(props);
        this.state = { failed: false };
      }
      static getDerivedStateFromError() {
        return { failed: true };
      }
      componentDidCatch(error) {
        try {
          const key = "factory:" + String(this.props.name);
          if (captureLog[key] !== true) {
            captureLog[key] = true;
            console.warn(LOG_PREFIX + " factory slot '" + String(this.props.name)
              + "' failed to render (showing its fallback; the rest of the pane keeps running):", String(error).slice(0, 200));
          }
        } catch {}
      }
      render() {
        if (this.state.failed === true) {
          return this.props.fallback !== undefined && this.props.fallback !== null ? this.props.fallback : null;
        }
        return this.props.children;
      }
    }

    /** One factory occurrence: mirrors the renderer's FactoryOutlet semantics. */
    function FactorySlotOccurrence({ name, inputProps, slots, fallback, standard, sessionId, scopeKey, kitT, paneRenderers }) {
      const host = factoryHostFace();
      const AncestryContext = factoryAncestry();
      const ancestors = React.useContext(AncestryContext);
      const subscribeFactory = React.useCallback(
        (notify) => (host === null ? NOOP_SUBSCRIBE() : host.subscribeFactory(name, notify)),
        [host, name],
      );
      const readFactoryVersion = React.useCallback(
        () => (host === null ? 0 : host.getFactoryVersion(name)),
        [host, name],
      );
      const factoryVersion = React.useSyncExternalStore(subscribeFactory, readFactoryVersion);
      const occurrence = React.useRef({}).current;
      const nextAncestors = React.useMemo(() => new Set(ancestors).add(name), [ancestors, name]);
      const boundFactorySlot = React.useMemo(
        () => makeFactorySlotRenderer(standard, sessionId, scopeKey, kitT, paneRenderers),
        [standard, sessionId, scopeKey, kitT, paneRenderers],
      );
      React.useEffect(() => {
        if (host === null) return undefined;
        let release = undefined;
        try {
          const definition = host.factoryOf(name);
          if (definition !== undefined && definition !== null && typeof host.retainFactoryOccurrence === "function") {
            release = host.retainFactoryOccurrence(definition, occurrence);
          }
        } catch {}
        return () => {
          if (typeof release === "function") {
            try { release(); } catch {}
          }
        };
      }, [host, name, occurrence]);
      const definition = host === null ? undefined : (() => {
        try { return host.factoryOf(name); } catch { return undefined; }
      })();
      if (host === null || definition === undefined || definition === null) {
        return fallback !== undefined && fallback !== null ? fallback : null;
      }
      if (ancestors.has(name)) {
        // Recursion: the stock outlet throws a SlotOwnershipError here; a throw
        // from a shared content factory would blank every re-hosted row, so
        // degrade to the fallback instead.
        return fallback !== undefined && fallback !== null ? fallback : null;
      }
      const children = definition.children;
      const childrenDeclared = children !== undefined && children !== null && typeof children === "object";
      let registrationKit = null;
      try {
        registrationKit = {
          renderFactorySlot: boundFactorySlot,
          useFactorySlot: factorySlotStub,
        };
        const localeT = definition.locale !== undefined ? bindFactoryLocale(definition.locale) : undefined;
        registrationKit.t = localeT !== undefined ? localeT : (kitT !== undefined ? kitT : conversationTranslate());
        if (childrenDeclared) {
          if (paneRenderers !== null && paneRenderers !== undefined) {
            registrationKit.renderSlot = paneRenderers.renderSlot;
            let hasChain = false;
            for (const childKey of Object.keys(children)) {
              const child = children[childKey];
              if (child !== null && child !== undefined && child.kind === "chain") { hasChain = true; break; }
            }
            if (hasChain) registrationKit.renderSlotChain = paneRenderers.renderSlotChain;
          }
        }
      } catch (error) {
        if (captureLog.factoryKit !== true) {
          captureLog.factoryKit = true;
          console.warn(LOG_PREFIX + " could not assemble the kit for factory slot '" + name + "':", String(error).slice(0, 160));
        }
        registrationKit = { renderFactorySlot: boundFactorySlot, useFactorySlot: factorySlotStub };
      }
      // Factory store: the renderer resolves it from a session scope binding;
      // ours is synthetic ({key, ctx}) because the pane lives outside the stock
      // React scope tree. Every step is guarded — a factory without its store
      // fails into the boundary instead of taking the pane down.
      let store = undefined;
      if (definition.store !== undefined && pluginCtx !== null) {
        try {
          if (typeof host.factoryStoreOf === "function") {
            store = host.factoryStoreOf(definition, { key: scopeKey, ctx: pluginCtx }, occurrence);
          }
        } catch (error) {
          if (captureLog.factoryStore !== true) {
            captureLog.factoryStore = true;
            console.warn(LOG_PREFIX + " factory store resolution failed for '" + name + "' (continuing without it):", String(error).slice(0, 160));
          }
          store = undefined;
        }
      }
      let injected = EMPTY_FACTORY_INJECT;
      try {
        injected = runFactoryInject(definition, sessionId, store !== undefined && store !== null ? store.actions : undefined);
      } catch {}
      const provided = Object.assign({}, standard, registrationKit);
      if (store !== undefined && store !== null) {
        provided.useStore = makeUseStoreFace(store, undefined);
        provided.actions = store.actions;
      }
      const props = Object.assign({}, provided, injected, inputProps !== undefined && inputProps !== null ? inputProps : {});
      if (slots !== undefined && slots !== null && typeof slots === "object") props.slots = slots;
      const Comp = definition.component;
      if (Comp === undefined || Comp === null) return fallback !== undefined && fallback !== null ? fallback : null;
      const body = h(AncestryContext.Provider, { value: nextAncestors }, h(Comp, props));
      return h(FactorySlotBoundary, {
        name,
        fallback,
        key: name + ":" + String(factoryVersion),
      }, body);
    }

    const EMPTY_FACTORY_INJECT = {};

    function runFactoryInject(definition, sessionId, actions) {
      const inject = definition !== null && definition !== undefined ? definition.inject : undefined;
      if (typeof inject !== "function") return EMPTY_FACTORY_INJECT;
      try {
        const args = [sessionId];
        if (actions !== undefined && actions !== null) args.push(actions);
        return injectFaceProps(inject(...args));
      } catch (error) {
        const key = "factoryInject:" + String(definition.name);
        if (captureLog[key] !== true) {
          captureLog[key] = true;
          console.warn(LOG_PREFIX + " factory inject failed for '" + String(definition.name) + "':", String(error).slice(0, 140));
        }
        return EMPTY_FACTORY_INJECT;
      }
    }

    /** `renderFactorySlot(name, inputProps, options)` bound to one pane. Returns
        a React element (never throws): unknown factory => fallback, missing host
        face => fallback + one console note, factory crash => local boundary. */
    function makeFactorySlotRenderer(standard, sessionId, scopeKey, kitT, paneRenderers) {
      return function renderFactorySlot(name, inputProps, options) {
        const fallback = options !== undefined && options !== null ? options.fallback : undefined;
        const safeFallback = fallback !== undefined && fallback !== null ? fallback : null;
        if (typeof name !== "string" || name === "") return safeFallback;
        const host = factoryHostFace();
        if (host === null) {
          if (captureLog.factoryHost !== true) {
            captureLog.factoryHost = true;
            console.warn(LOG_PREFIX + " this host release exposes no slot factory host face; factory-seat content (user bubbles, model labels, …) degrades to its fallback. The panes keep working — see window.__dshSplitWorkspace.health().");
          }
          return safeFallback;
        }
        try {
          return h(FactorySlotOccurrence, {
            name,
            inputProps: inputProps !== undefined && inputProps !== null ? inputProps : {},
            slots: options !== undefined && options !== null ? options.slots : undefined,
            fallback,
            standard,
            sessionId,
            scopeKey,
            kitT,
            paneRenderers,
          });
        } catch (error) {
          return safeFallback;
        }
      };
    }

    /** Cached per-entry `inject(sessionId, actions)` faces, exactly like the
        stock renderer ("cached entry inject"). The plugin used to re-run the
        factory on EVERY render of EVERY captured entry — including the
        per-chat-node renderers on the streaming hot path — which allocated new
        hook props each time (defeating all downstream memoization) and re-ran
        arbitrary per-call side effects the inject contract allows. Keyed by the
        entry RECORD object (a re-registration is a new object) + session +
        store scope, so the cache follows the ledger. Bounded by a generous
        fixed ceiling (the pane count is no longer capped; the cache exists to
        release abandoned scopes, not to ration them). */
    let entryInjectCache = new WeakMap();
    function clearEntryInjectCache() {
      entryInjectCache = new WeakMap();
    }
    function cachedEntryInject(parts, sessionId, scopeKey, compute) {
      const raw = parts !== null && parts !== undefined ? parts.raw : null;
      if (raw === null || raw === undefined || typeof raw !== "object") return compute();
      let byScope = entryInjectCache.get(raw);
      if (byScope === undefined) {
        byScope = new Map();
        entryInjectCache.set(raw, byScope);
      }
      const key = String(sessionId) + "\u0000" + String(scopeKey);
      if (byScope.has(key)) return byScope.get(key);
      const face = compute();
      if (byScope.size > 64) byScope.clear();
      byScope.set(key, face);
      return face;
    }

    /** renderSlot / renderSlotChain / renderList dispatchers routing into the
        captured slot ledger with the pane kit merged in. */
    function makeRenderers(sessionId, session, kit, standard, scopeKey, paneActions) {
      const merge = (props, source) => {
        if (source !== undefined && source !== null) {
          for (const key of Object.keys(source)) props[key] = source[key];
        }
        return props;
      };
      /** Apply a captured entry's inject(sessionId) factory — the stock slots
          runtime does this for every render; the generic dispatchers here
          never did, so slot occupants that need their injected face (the
          cost-meter dock line, header actions, queue/todo strips, chat-node
          context bodies) rendered bare or not at all. Owner props still win.
          The result is CACHED per (entry record, session, scope): see
          cachedEntryInject. */
      const entryInjectProps = (parts) => {
        const raw = parts.raw;
        const fn = raw !== null && raw !== undefined && typeof raw.inject === "function"
          ? raw.inject
          : (parts.options !== null && parts.options !== undefined && typeof parts.options.inject === "function" ? parts.options.inject : null);
        if (fn === null) return {};
        return cachedEntryInject(parts, sessionId, scopeKey, () => {
          try {
            const face = injectFaceProps(fn(sessionId, paneActions));
            // Agent-Teams compatibility. The stock openTeammate (from
            // dsh-experimental-client-ui-agent-team) guards on
            // `retainedBy.mainView > 0` for the pane's session and silently
            // returns otherwise — a pane session is usually retained by the
            // split view, not the main view, so member rows were dead clicks
            // in panes. While the split workspace is active, route the click
            // into the workspace instead: focus the member's pane, or split it
            // in beside this one (see splitAwareOpenTeammate). Not active or
            // not a list-known conversation: stock behavior.
            if (face !== null && face !== undefined && typeof face.openTeammate === "function") {
              face.openTeammate = splitAwareOpenTeammate(face.openTeammate);
            }
            return face;
          } catch (error) {
            const id = parts.options !== null && parts.options !== undefined && parts.options.id !== undefined ? String(parts.options.id) : "entry";
            if (captureLog["inj:" + id] !== true) {
              captureLog["inj:" + id] = true;
              console.warn("[dsh-split-workspace] slot inject failed for '" + id + "':", String(error).slice(0, 140));
            }
            return {};
          }
        });
      };
      /** The slot-level half of one render, in the renderer's own order:
          kit first, then the entry inject, then the slot's static injected
          props, then its contextual hook factories, then the owner props. */
      const slotShare = (name, props, options) => {
        const injected = cachedSlotInject(slotInjectFaceOf(name));
        merge(props, injected.props);
        if (injected.slotHookFactories !== undefined) {
          const hasContext = options !== undefined && options !== null && Object.prototype.hasOwnProperty.call(options, "hookContext");
          if (!hasContext) {
            // The renderer treats this as an assembly failure (it throws): a
            // factory like the Chat node's `disclosure` cannot be bound without
            // its occurrence context. Warn once per slot and skip the entry
            // instead of spamming one thrown render per row.
            if (captureLog["slotCtx:" + name] !== true) {
              captureLog["slotCtx:" + name] = true;
              console.warn("[dsh-split-workspace] slot '" + name + "' declares contextual injected Hooks but the render position passed no hookContext; its entries are skipped in panes.");
            }
            return false;
          }
          merge(props, bindSlotHookFactories(injected.slotHookFactories, standard, options.hookContext));
        }
        return true;
      };
      /** The declared kind of one slot key ("list" | "single" | "keyed" |
          "chain"), or null when the spec is unavailable. The stock outlet
          dispatches on this: a LIST slot renders EVERY entry, single/keyed
          render one. The plugin's renderSlot used to pick entries[0] for
          every kind, so list-kind rows (conversation.session.header.actions:
          agent-team -20, agent-preset -10, cost-meter 1, …;
          conversation.session.header.utilities) silently lost every entry
          after the first in panes. */
      const slotKindOf = (name) => {
        try {
          const spec = slotsService !== undefined && slotsService !== null && typeof slotsService.spec === "function"
            ? slotsService.spec(name)
            : null;
          return spec !== null && spec !== undefined && typeof spec.kind === "string" ? spec.kind : null;
        } catch {
          return null;
        }
      };
      const renderSlot = (name, owner, options) => {
        let entries = capturedEntries(name);
        // Re-hosted panes use THIS dispatcher for the stock session header.
        // The sidebar-right expand button is a session-scoped seat with its own
        // store handle; mounting it inside every pane creates a second store
        // for the same session, and the shared right sidebar then reads a
        // different instance than the pane that nav acts on (dead-looking tab
        // icons). Panes never show that button anyway (the split toolbar owns
        // the rightbar toggle), so drop store-backed corner entries here: the
        // stock header keeps the only sidebar-right store.
        if (name === "conversation.session.header.corner") {
          entries = entries.filter((entry) => entry === null || entry === undefined
            || entry.store === undefined || entry.store === null);
        }
        if (entries.length === 0) {
          return options !== undefined && options !== null && options.fallback !== undefined ? options.fallback : null;
        }
        // Stock parity for list-kind slots: renderSlot on a list renders
        // every entry (see slotKindOf) — the runtime's SlotOutlet does the
        // same, and callers like the session header pass a plain {} owner.
        if (slotKindOf(name) === "list") {
          const rows = renderList(name, owner, options);
          if (Array.isArray(rows) && rows.length > 0) return rows;
          return options !== undefined && options !== null && options.fallback !== undefined ? options.fallback : null;
        }
        let picked = null;
        if (options !== undefined && options !== null && options.entryKey !== undefined) {
          picked = findEntryInList(entries, (opts) => opts !== null && opts !== undefined && opts.key === options.entryKey);
        } else {
          picked = entryParts(entries[0]);
        }
        if (picked === null) {
          return options !== undefined && options !== null && options.fallback !== undefined ? options.fallback : null;
        }
        const props = merge(merge(merge({ ...kit }, entryInjectProps(picked)), entryStoreProps(picked, sessionId, scopeKey)), owner);
        if (!slotShare(name, props, options)) {
          return options !== undefined && options !== null && options.fallback !== undefined ? options.fallback : null;
        }
        // node renderers need the renderer dispatchers + turn-data hook access
        if (name === "conversation.chat.node") {
          const useSession = kit.useSession;
          const useTurnData = (turnKey) =>
            useSession((snapshot) => {
              if (snapshot === null || snapshot === undefined) return undefined;
              try {
                const node = snapshot.chat.nodes.get(options.entryKey);
                const location = node !== undefined && node !== null ? node.location : undefined;
                return location !== undefined && (location.kind === "turn" || location.kind === "step")
                  ? location.turn.data.get(turnKey)
                  : undefined;
              } catch {
                return undefined;
              }
            });
          props.hooks = { ...(props.hooks !== undefined && props.hooks !== null ? props.hooks : {}), turnData: useTurnData };
          props.useTurnData = useTurnData;
        }
        props.renderSlot = renderSlot;
        props.renderSlotChain = renderSlotChain;
        const pickedT = entryTranslate(picked.raw);
        if (pickedT !== undefined) props.t = pickedT;
        return h(PaneBoundary, { fallback: null }, h(picked.component, props));
      };
      const renderSlotChain = (name, owner, options) => {
        const entries = capturedEntries(name);
        const out = [];
        for (const entry of entries) {
          const parts = entryParts(entry);
          if (parts === null) continue;
          const select = entry.select !== undefined ? entry.select : parts.options.select;
          let matched = null;
          try {
            matched = typeof select === "function" ? select(owner) : null;
          } catch {
            matched = null;
          }
          if (matched === null || matched === undefined) continue;
          const props = merge(merge(merge({ ...kit }, entryInjectProps(parts)), entryStoreProps(parts, sessionId, scopeKey)), owner);
          if (!slotShare(name, props, options)) continue;
          props.matched = matched;
          props.renderSlot = renderSlot;
          props.renderSlotChain = renderSlotChain;
          // stock-outlet parity (see renderList's data-slot note)
          if (props["data-slot"] === undefined) props["data-slot"] = name;
          const chainT = entryTranslate(entry);
          if (chainT !== undefined) props.t = chainT;
          out.push(h(PaneBoundary, { key: (parts.options !== null && parts.options !== undefined && parts.options.id) || out.length, fallback: null, slotKey: name }, h(parts.component, props)));
        }
        return out;
      };
      const renderList = (name, extraProps, options) => {
        const entries = capturedEntries(name);
        const skipEntryIds = options !== null && options !== undefined && Array.isArray(options.skipEntryIds)
          ? options.skipEntryIds
          : null;
        const out = [];
        for (const entry of entries) {
          const parts = entryParts(entry);
          if (parts === null) continue;
          const entryId = parts.options !== null && parts.options !== undefined && parts.options.id !== undefined
            ? String(parts.options.id) : "";
          if (skipEntryIds !== null && entryId !== "" && skipEntryIds.indexOf(entryId) !== -1) continue;
          const props = merge(merge(merge({ ...kit }, entryInjectProps(parts)), entryStoreProps(parts, sessionId, scopeKey)), extraProps);
          if (!slotShare(name, props, options)) continue;
          // Stock-outlet parity: every entry the outlet renders also gets the
          // render dispatchers, list-kind rows included. Deliverables
          // (conversation.chat.turnTail) calls props.renderSlot from inside its
          // row map — without this the row threw "renderSlot is not a function"
          // on every render in panes and vanished behind the boundary. The
          // single/chain dispatchers above already attach both.
          props.renderSlot = renderSlot;
          props.renderSlotChain = renderSlotChain;
          if (parts.options !== null && parts.options !== undefined && parts.options.id !== undefined && parts.options.id !== null) {
            props["data-slot-id"] = parts.options.id;
          }
          // Stock-outlet parity: the stock outlet stamps `data-slot="<key>"`
          // on what it renders, and third-party global CSS keys on it (the
          // cost meter lays its dock entries out through
          // `div:has(>[data-slot="conversation.composer.dock"] …)`). Panes
          // used to stamp only `data-slot-id`, so such rules silently did
          // not apply inside panes and the dock area rendered with different
          // geometry than the stock page — the two plugins "fought" over the
          // same row. Stamp both, exactly like the outlet.
          if (props["data-slot"] === undefined) props["data-slot"] = name;
          const listT = entryTranslate(entry);
          if (listT !== undefined) props.t = listT;
          out.push(h(PaneBoundary, { key: (parts.options !== null && parts.options !== undefined && parts.options.id) || out.length, fallback: null, slotKey: name }, h(parts.component, props)));
        }
        return out;
      };
      // `entryInjectProps` is also used by callers that render an entry
      // themselves outside the dispatchers (ChatPane's composer-chain
      // election): the stock rule is that EVERY entry render gets its own
      // inject face, and the ask/approval cards depend on it — the
      // `conversation.composer` elected entry (ui-user-questions QuestionFlow)
      // declares `keyedHooks: { questionCard: … }`, which materializes the
      // `useQuestionCard` prop. Omitting it threw
      // "useQuestionCard is not a function" and left the turn pending forever.
      return { renderSlot, renderSlotChain, renderList, entryInjectProps };
    }

    /** PURE (no React) props assembly for an elected composer-chain entry, in
        the stock renderer's merge order: kit -> entry inject face -> slot-level
        injected props -> entry store pair -> owner props -> matched -> locale
        `t`, plus the render dispatchers and the `data-slot` outlet stamp the
        stock outlet adds. Exposed through `window.__dshSplitWorkspace.__test` so the
        parity contract is regression-tested without a DOM. */
    function composerChainProps(kit, injectFace, slotProps, storeProps, ownerProps, matched, tFn, renderers) {
      const props = Object.assign({}, kit);
      if (injectFace !== undefined && injectFace !== null && typeof injectFace === "object") Object.assign(props, injectFace);
      if (slotProps !== undefined && slotProps !== null && typeof slotProps === "object") Object.assign(props, slotProps);
      if (storeProps !== undefined && storeProps !== null && typeof storeProps === "object") Object.assign(props, storeProps);
      if (ownerProps !== undefined && ownerProps !== null && typeof ownerProps === "object") Object.assign(props, ownerProps);
      props.matched = matched;
      if (tFn !== undefined) props.t = tFn;
      if (renderers !== undefined && renderers !== null) {
        if (props.renderSlot === undefined) props.renderSlot = renderers.renderSlot;
        if (props.renderSlotChain === undefined) props.renderSlotChain = renderers.renderSlotChain;
      }
      if (props["data-slot"] === undefined) props["data-slot"] = "conversation.composer";
      return props;
    }

    /** PURE chain election (stock semantics): the first entry whose
        `select(owner)` returns a non-null value owns the chain; selector
        crashes decline that entry (logged through the debug sink). Returns
        null when nothing matches, which the caller renders as its fallback
        (composerBar for the composer chain). Exposed via the __test seam so the
        ask/approval-card election path is regression-tested without a DOM. */
    function electComposerChain(entries, ownerProps, debug) {
      const list = Array.isArray(entries) ? entries : [];
      for (const entry of list) {
        const parts = entryParts(entry);
        if (parts === null) continue;
        const select = parts.raw !== null && parts.raw !== undefined && typeof parts.raw.select === "function"
          ? parts.raw.select
          : (parts.options !== null && parts.options !== undefined && typeof parts.options.select === "function" ? parts.options.select : null);
        if (select === null) continue;
        let matched = null;
        try {
          matched = select(ownerProps);
        } catch (error) {
          matched = null;
          if (debug !== undefined && debug !== null) debug.electionError = String(error).slice(0, 200);
        }
        if (matched === null || matched === undefined) continue;
        return { parts, matched, entry };
      }
      return null;
    }

    /** Error boundary so one pane's capture problem never kills the workspace.
        It logs EVERY distinct failure (once per message, plus a running total)
        and marks the DOM: the old latch logged only the first failure
        page-wide, so a slot cell that threw on every render — e.g. the
        composer stats row when a face it needs never arrived — simply vanished
        from the pane with nothing in the console to say why. The stock outlet
        logs every crash and stamps `data-slot-error`, so this matches it. */
    class PaneBoundary extends React.Component {
      constructor(props) {
        super(props);
        this.state = { error: null };
      }
      static getDerivedStateFromError(error) {
        return { error };
      }
      componentDidUpdate(prevProps) {
        // Controlled re-attempt: when the pane's prepared bundle/generation
        // changes (resetKey), a latched slot boundary gets one fresh render.
        // Without this a transient capture error removed that slot for the
        // pane's whole life. Note: NO automatic loop — this only runs when the
        // reset key actually changes.
        if (this.state.error !== null && prevProps.resetKey !== this.props.resetKey) {
          this.setState({ error: null });
        }
      }
      componentDidCatch(error, info) {
        try {
          const message = String(error).slice(0, 200);
          const seen = captureLog["boundary:" + message];
          captureLog["boundary:" + message] = (seen === undefined ? 0 : seen) + 1;
          captureLog.boundaryCount = (captureLog.boundaryCount === undefined ? 0 : captureLog.boundaryCount) + 1;
          if (seen === undefined || seen === 0) {
            const where = this.props !== null && this.props !== undefined && this.props.slotKey !== undefined
              ? " in slot '" + this.props.slotKey + "'" : "";
            console.warn("[dsh-split-workspace] pane component failed" + where + " (rendering fallback):", message);
          }
          // Error budget: repeated boundary catches while the workspace is
          // active deactivate it to safe mode (single console.warn from there).
          noteFailure("slot", error);
        } catch {}
      }
      render() {
        if (this.state.error !== null) {
          if (this.props.fallback !== undefined && this.props.fallback !== null) return this.props.fallback;
          return h("div", { "data-dsv-slot-error": this.props.slotKey !== undefined ? String(this.props.slotKey) : "true" });
        }
        return this.props.children;
      }
    }

    /** Per-pane fail isolation (S3): a throw anywhere in the pane body — the
        ChatPane hook graph, NativeViewArea, the editor guard, a re-hosted
        component outside a slot boundary — renders THIS pane's retry card
        instead of unmounting the whole workspace. The retry button re-attempts
        the body; the other panes keep streaming untouched. */
    class PaneShellBoundary extends React.Component {
      constructor(props) {
        super(props);
        this.state = { error: null, attempt: 0 };
      }
      static getDerivedStateFromError(error) {
        return { error };
      }
      componentDidCatch(error) {
        try {
          console.warn(LOG_PREFIX + " pane '" + String(this.props.sessionId) + "' failed and was isolated — the other panes keep running. Use the pane's Retry button; see window.__dshSplitWorkspace.health().");
        } catch {}
        noteFailure("pane-shell", error);
      }
      render() {
        if (this.state.error !== null) {
          return h("div", { className: "dsv-pane-error", "data-dsv-pane-error": String(this.props.sessionId) },
            h("div", { className: "dsv-pane-error-title" }, t("paneFailed")),
            h("div", { className: "dsv-pane-error-body" }, String(this.state.error).slice(0, 240)),
            h("button", {
              type: "button",
              className: "dsv-empty-btn",
              onClick: () => { this.setState({ error: null, attempt: this.state.attempt + 1 }); },
            }, t("retryLabel")),
          );
        }
        return this.props.children;
      }
    }

    // ---------------------------------------------------------------------
//#endregion src/client/pane-kit.js

//#region src/client/pane-renderers.js
    // native pane (re-hosted ChatView + InputBar with graceful fallback)
    // ---------------------------------------------------------------------

    /** Prepare everything needed to re-host the native transcript + composer
        for one pane. Built ONCE per (sessionId, session, root faces): inject
        factories can have per-call side effects, so they run exactly once
        here. Returns null fields when a capture is unavailable. */
    function prepareNative(sessionId, session, rootFaces) {
      const bundle = makeKit(sessionId, session, rootFaces);
      const kit = bundle.kit;
      const store = paneChatStore(sessionId);
      const renderers = makeRenderers(sessionId, session, kit, bundle.standard, bundle.scopeKey, store.actions);
      // Framework seats EVERY re-hosted entry receives from the stock renderer
      // (standardKit): `renderFactorySlot` always, and the declared-children
      // render dispatchers. 0.2.1 components call them unconditionally (user
      // bubbles, model labels), so they belong on the shared pane kit — the
      // dispatchers spread the kit, and kitProps-based consumers inherit them.
      kit.renderFactorySlot = makeFactorySlotRenderer(bundle.standard, sessionId, bundle.scopeKey, kit.t, renderers);
      kit.useFactorySlot = factorySlotStub;
      kit.renderSlot = renderers.renderSlot;
      kit.renderSlotChain = renderers.renderSlotChain;

      // transcript: the stock chat view entry
      const view = findEntry("conversation.view", (opts) => opts !== null && opts !== undefined && (opts.id === "chat" || opts.key === "chat"));
      let transcriptInjected = null;
      if (view !== null) {
        try {
          const injectFn = view.raw.inject !== undefined ? view.raw.inject : view.options.inject;
          if (typeof injectFn === "function") transcriptInjected = injectFaceProps(injectFn(sessionId, store.actions));
        } catch (error) {
          console.warn("[dsh-split-workspace] chat view inject failed:", String(error).slice(0, 140));
          transcriptInjected = null;
        }
      }

      // composer: the stock InputBar entry + its per-session input face
      const bar = findEntry("conversation.composer.bar");
      let composer = null;
      if (bar !== null) {
        let face = null;
        try {
          const injectFn = bar.raw.inject !== undefined ? bar.raw.inject : bar.options.inject;
          face = typeof injectFn === "function" ? injectFn(sessionId) : null;
        } catch (error) {
          console.warn("[dsh-split-workspace] composer inject failed:", String(error).slice(0, 140));
          face = null;
        }
        if (face !== null && face !== undefined) {
          const shell = face.keyboard;
          if (shell === undefined || shell === null) {
            // silent fallback cliff: without the keyboard shell the pane drops
            // to the plain-textarea composer — say so, loudly, once
            if (captureLog.composerFace !== true) {
              captureLog.composerFace = true;
              console.warn("[dsh-split-workspace] composer inject face has no keyboard shell; face keys: " + Object.keys(face !== null && face !== undefined ? face : {}).join(","));
            }
          } else {
            const inputSource = shell.state !== undefined && shell.state !== null && typeof shell.state.subscribe === "function"
              ? shell.state
              : shell;
            const useInput = makeUseStoreFace(inputSource, undefined);
            const inputActions = {
              setDraft: (text) => (typeof shell.setDraft === "function" ? shell.setDraft(text) : undefined),
              // dsh 0.1.5 action names (the stock InputBar reads these —
              // e.g. its attachment-prune effect calls pruneAttachments, and
              // a missing member throws mid-render and takes the bar down)
              addAttachments: (ids) => (typeof shell.addAttachments === "function" ? shell.addAttachments(ids) : false),
              removeAttachment: (id) => (typeof shell.removeAttachment === "function" ? shell.removeAttachment(id) : undefined),
              pruneAttachments: (ids) => (typeof shell.pruneAttachments === "function" ? shell.pruneAttachments(ids) : undefined),
              submit: () => (typeof shell.submit === "function" ? shell.submit() : undefined),
              // 0.1.4 aliases, kept for older cores
              addImages: (ids) => (typeof shell.addImages === "function" ? shell.addImages(ids) : (typeof shell.addAttachments === "function" ? shell.addAttachments(ids) : false)),
              removeImage: (id) => (typeof shell.removeImage === "function" ? shell.removeImage(id) : (typeof shell.removeAttachment === "function" ? shell.removeAttachment(id) : undefined)),
              pruneImages: (ids) => (typeof shell.pruneImages === "function" ? shell.pruneImages(ids) : (typeof shell.pruneAttachments === "function" ? shell.pruneAttachments(ids) : undefined)),
            };
            // pane-level intake for drag-drop + clipboard paste. (files,
            // text): files ride the stock draft pipeline and clipboard TEXT
            // lands at the input's caret — mixed text+image pastes land BOTH,
            // exactly like the stock handler. dsh 0.1.5 replaced the 0.1.4
            // image intake (face.addImages / shell.pasteBegin) with
            // face.addFiles (= createDrafts + addAttachments, error string or
            // null) and shell.paste (Lexical insert at selection); both
            // generations are supported, 0.1.5 first.
            const paneAddFiles = typeof face.addFiles === "function" ? face.addFiles
              : (typeof face.addImages === "function" ? face.addImages : null);
            paneImageIntake.set(sessionId, (files, text) => {
              try {
                if (Array.isArray(files) && files.length > 0) {
                  if (paneAddFiles === null) {
                    console.warn("[dsh-split-workspace] image intake unavailable: composer face has no addFiles/addImages");
                  } else {
                    const outcome = paneAddFiles.call(face, files);
                    if (typeof outcome === "string" && outcome !== "") {
                      console.warn("[dsh-split-workspace] image intake rejected:", outcome);
                    }
                  }
                }
                if (typeof text === "string" && text !== "") {
                  const el = document.activeElement;
                  const inPane = el !== null && el !== undefined
                    && (el.tagName === "TEXTAREA" || el.tagName === "INPUT" || el.isContentEditable === true);
                  if (!inPane) return;
                  if (typeof shell.paste === "function") {
                    // 0.1.5: inserts at the editor's current selection (or
                    // document end when collapsed), undo-boundaried like stock
                    shell.paste(text);
                  } else if (typeof shell.pasteBegin === "function" && el.tagName === "TEXTAREA") {
                    // legacy 0.1.4 caret-span path
                    const start = typeof el.selectionStart === "number" ? el.selectionStart : String(el.value || "").length;
                    const end = typeof el.selectionEnd === "number" ? el.selectionEnd : start;
                    shell.pasteBegin(text, { start, end });
                    const caret = start + text.length;
                    try { el.setSelectionRange(caret, caret); } catch {}
                  }
                }
              } catch (error) {
                console.warn("[dsh-split-workspace] image intake failed:", String(error).slice(0, 140));
              }
            });
            // Root guard for the pane's composer. The pane's contenteditable
            // hosts this session's Lexical editor, but the HIDDEN stock page
            // still mounts/unmounts its own composer for the same session —
            // its mount calls editor.setRootElement(stockEl) and its unmount
            // cleanup unconditionally calls editor.setRootElement(null), so
            // every sidebar session switch strips the root from whichever
            // pane owns that editor. The pane's editor turns into an orphan
            // plain contenteditable: typed text appears, but Lexical and the
            // input machine never see it — the grey placeholder stays, Enter
            // and attachments go dead. This listener re-claims the root for
            // the pane the instant anyone else takes or clears it.
            if (shell.editor !== undefined && shell.editor !== null && typeof shell.editor.registerRootListener === "function") {
              const paneEditor = shell.editor;
              const paneSelector = '.dsv-pane[data-dsv-pane="' + String(sessionId).replace(/"/g, '\\"') + '"]';
              // The composer div this pane currently hosts, if any — but only
              // while the pane is actually RENDERED. The workspace toggle
              // (session-hotkeys' Alt+W) hides the whole overlay with
              // `display:none`, and a hidden element is still `isConnected`, so
              // a visibility-blind check let the invisible pane keep the
              // session's Lexical root hostage. The visible stock composer was
              // then an orphan: typing painted characters into a plain
              // contenteditable while the input machine never heard them, the
              // send key stayed disabled and Enter did nothing — the stock
              // chatbox looked completely dead.
              const paneHost = () => {
                const pane = document.querySelector(paneSelector);
                if (pane === null) return null;
                // FIRST VISIBLE input, not just the first: transient/hidden
                // seats (a takeover card mid-transition, an unmounting bar)
                // can precede the live editor in document order with a zero
                // rect — returning null for those parked the editor on the
                // covered stock composer while a perfectly good host sat
                // right behind it.
                let found = null;
                try {
                  for (const candidate of pane.querySelectorAll("[data-composer-input]")) {
                    if (!candidate.isConnected) continue;
                    try { if (candidate.getClientRects().length === 0) continue; } catch {}
                    found = candidate;
                    break;
                  }
                } catch {}
                return found;
              };
              /** A host this editor may hand the root to: connected, and
                  rendered when the platform can tell us. */
              const usableHost = (candidate) => {
                if (candidate === null || candidate === undefined || !candidate.isConnected) return false;
                try { if (candidate.getClientRects().length === 0) return false; } catch {}
                return true;
              };
              // Whatever ELSE this editor was rooted at and is still in the
              // document — in practice the covered stock page's composer for
              // this same session. Only ever an element this very editor
              // occupied, so handing the root back can never land it on a
              // different session's composer.
              let displacedHost = null;
              // Seed it from whatever the editor is rooted at RIGHT NOW. At
              // guard-installation time this pane has not claimed the root yet,
              // so if the stock page mounted first (the normal boot order) that
              // element IS this session's other composer — and without the seed
              // the guard has no hand-over target when the pane later stops
              // being rendered, which leaves the visible stock chatbox an
              // orphan with typing that never reaches the input machine.
              try {
                const seed = paneEditor.getRootElement();
                if (seed !== null && seed !== undefined && typeof seed.closest === "function"
                    && seed.closest(paneSelector) === null) {
                  displacedHost = seed;
                }
              } catch {}
              let alive = true;
              let repairRaf = 0;
              let deferredRepairRaf = 0;
              let retireTimer = 0;
              // Re-point rate limiter (1.7.0: no more permanent breaker). Every
              // setRootElement rebuilds the editor's whole DOM, so two owners
              // contesting the root (the hidden stock composer vs this pane — and
              // on desktop compositions both may believe they are the visible
              // one) can ping-pong forever, which reads as a frozen app. The
              // limiter therefore keeps a minimum spacing and a rolling budget.
              // It used to TRIP A BREAKER and stand down for good when the
              // budget was spent; ordinary main-view navigation legitimately
              // re-points the shared editor once per session switch, so a few
              // switches between two split conversations spent the budget and
              // left the visible pane composer as a plain contenteditable
              // (typing painted, Enter / Ctrl+A / the "/" trigger feed dead).
              // When the budget is spent now the limiter only THROTTLES to one
              // repair per second — it never stops repairing — and it re-arms
              // once ownership is stable again. The give-back path (pane closed /
              // not rendering) stays armed so teardown still hands the root back
              // to the stock composer.
              const GUARD_MIN_REPOINT_MS = 250;
              const GUARD_WINDOW_MS = 10000;
              const GUARD_MAX_REPOINTS = 24;
              const GUARD_THROTTLE_MS = 1000;
              let repointTimes = [];
              let guardThrottled = false;
              const noteThrottle = () => {
                if (guardThrottled) return;
                guardThrottled = true;
                console.warn("[dsh-split-workspace] editor-root guard: the shared composer editor is being re-pointed often (main-view switches between split conversations do this); repairs are throttled to one per second until it settles. The pane composer stays live.");
              };
              const mayRepoint = () => {
                const now = Date.now();
                repointTimes = repointTimes.filter((t) => now - t < GUARD_WINDOW_MS);
                const last = repointTimes.length > 0 ? repointTimes[repointTimes.length - 1] : 0;
                if (repointTimes.length >= GUARD_MAX_REPOINTS) {
                  noteThrottle();
                  if (now - last < GUARD_THROTTLE_MS) return false;
                }
                if (repointTimes.length > 0 && now - last < GUARD_MIN_REPOINT_MS) return false;
                return true;
              };
              const noteRepoint = () => { repointTimes.push(Date.now()); };
              const guardRoot = (defer) => {
                if (!alive) return;
                let changed = false;
                try {
                  const el = paneHost();
                  const root = paneEditor.getRootElement();
                  if (el !== null) {
                    if (root !== el) {
                      // Lexical binds keydown, paste, copy, cut, drop,
                      // beforeinput and BOTH composition events to the root
                      // element, and it rebuilds that element's whole DOM when
                      // the root is re-pointed. Doing that while an IME
                      // composition is live in this div is what leaves the
                      // composition underline painted for good and strands
                      // `isComposing() === true` (which in turn makes the root
                      // keydown handler drop every later Enter). So while a
                      // composition is live here, leave the root exactly where
                      // it is; the flush below runs on compositionend, and on
                      // focusout or the next event if that never arrives.
                      if (composingIn(el)) return;
                      if (!mayRepoint()) return; // throttled: a later event retries
                      if (root !== null && root.isConnected) displacedHost = root;
                      paneEditor.setRootElement(el); // reclaim from the stock page
                      noteRepoint();
                      changed = true;
                    } else if (guardThrottled && repointTimes.length > 0
                        && Date.now() - repointTimes[repointTimes.length - 1] > 3000) {
                      // Ownership has been stable for a few seconds: re-arm the
                      // throttle warning (and the full budget) so a later genuine
                      // contention fight is still reported and repairable.
                      repointTimes = [];
                      guardThrottled = false;
                    }
                  } else {
                    // No RENDERED pane composer. Either the pane is tucked away
                    // (the workspace toggle), in TUI mode, or its composer is
                    // unmounted — and in every one of those cases the pane must
                    // not keep this session's editor: if the root is still
                    // parked in an invisible/unusable host, hand it to the
                    // session's other composer so the view the user is actually
                    // looking at keeps working. This path is deliberately NOT
                    // rate-limited: it is self-limiting by construction (it needs
                    // root === null or a root parked inside this pane) and it is
                    // what teardown uses — blocking it would strand the stock
                    // composer rootless after a pane closes, i.e. "the input is
                    // focused but completely dead".
                    const hostage = root !== null && root !== undefined
                      && (!root.isConnected || (typeof root.closest === "function" && root.closest(paneSelector) !== null));
                    if (hostage && usableHost(displacedHost) && !composingIn(root)) {
                      paneEditor.setRootElement(displacedHost);
                      noteRepoint();
                      changed = true;
                    } else if (root === null && usableHost(displacedHost) && !composingIn(displacedHost)) {
                      // the pane is gone (closed, or the composer is unmounted):
                      // the session's editor must not be left rootless — the
                      // stock page still shows this session
                      paneEditor.setRootElement(displacedHost);
                      noteRepoint();
                      changed = true;
                    }
                  }
                } catch {}
                // One deferred pass. A pane teardown nulls the root while its
                // own div is STILL connected (React runs the layout-effect
                // cleanup before it removes the host node), so the useful
                // re-check only lands after that commit.
                if (changed && defer !== false && repairRaf === 0) {
                  repairRaf = requestAnimationFrame(() => { repairRaf = 0; guardRoot(false); });
                }
              };
              let offGuard = null;
              try { offGuard = paneEditor.registerRootListener(guardRoot); } catch { offGuard = null; }
              // The root listener only fires on ownership changes that go
              // THROUGH the editor API after it exists. A pane whose editor is
              // already orphaned by then — the hidden stock page claimed the
              // root before this pane mounted, or its teardown raced the
              // mount — produces no further root event at all, and the pane's
              // contenteditable stays a plain div: typed characters paint, the
              // grey placeholder sticks, and Enter plus the attachment
              // pipeline are dead while the send key still works. Re-validate
              // on every event that lands inside this pane (idempotent while
              // the root is healthy) so that race cannot outlive the first
              // keystroke or click.
              const paneTargetOf = (event) => {
                const target = event.target;
                if (target === null || target === undefined || typeof target.closest !== "function") return null;
                let inPane = false;
                try { inPane = target.closest(paneSelector) !== null; } catch { return null; }
                // Also react to the session's OTHER composer (the covered stock
                // page). When the workspace is tucked away that is the visible
                // one, and a click or a keystroke landing in it is exactly the
                // moment to hand the editor root over — the toggle only flips a
                // class on <html>, which fires no event the pane could see.
                if (!inPane) {
                  try { if (target.closest("[data-composer-input]") === null) return null; } catch { return null; }
                }
                return target;
              };
              // Typing must NOT rebuild the focused editor's DOM inside the
              // keydown/beforeinput that carries it — that is what destroyed the
              // caret/selection and swallowed the model update. Key events only
              // schedule the repair for the next frame (idempotent while the
              // root is healthy); focus and pointer events repair immediately.
              const repairGuardSoon = () => {
                if (deferredRepairRaf !== 0) return;
                deferredRepairRaf = requestAnimationFrame(() => {
                  deferredRepairRaf = 0;
                  if (alive) guardRoot(false);
                });
              };
              const guardOnPointer = (event) => {
                if (paneTargetOf(event) === null) return;
                guardRoot();
              };
              const guardOnTyping = (event) => {
                if (paneTargetOf(event) === null) return;
                if (event.type === "keydown" && event.key === "a"
                    && (event.ctrlKey === true || event.metaKey === true)
                    && event.altKey !== true && event.shiftKey !== true) {
                  // Ctrl/Cmd+A on an orphaned host would select stray native
                  // characters on the covered page (Lexical never sees the
                  // chord). Repair first, then select this pane's text
                  // ourselves so "select all" keeps working.
                  const el = paneHost();
                  let root = null;
                  try { root = paneEditor.getRootElement(); } catch {}
                  if (el !== null && root !== el) {
                    event.preventDefault();
                    guardRoot(false);
                    window.requestAnimationFrame(() => {
                      const host = paneHost();
                      if (host === null) return;
                      try { host.focus({ preventScroll: true }); } catch { try { host.focus(); } catch {} }
                      try {
                        const range = document.createRange();
                        range.selectNodeContents(host);
                        const selection = window.getSelection();
                        if (selection !== null) {
                          selection.removeAllRanges();
                          selection.addRange(range);
                        }
                      } catch {}
                    });
                  }
                  return;
                }
                repairGuardSoon();
              };
              // Flush a reclaim that was deferred for a live composition. The
              // retirement is done here rather than left to the document-wide
              // tracker so this cannot depend on listener registration order.
              const guardOnCompositionEnd = (event) => {
                const target = event.target;
                if (target !== null && target !== undefined && target.nodeType === 1) composingSince.delete(target);
                guardRoot();
              };
              document.addEventListener("focusin", guardOnPointer, true);
              document.addEventListener("pointerdown", guardOnPointer, true);
              document.addEventListener("beforeinput", guardOnTyping, true);
              document.addEventListener("keydown", guardOnTyping, true);
              document.addEventListener("compositionend", guardOnCompositionEnd, true);
              const dispose = () => {
                if (!alive) return;
                // ORDER MATTERS: Lexical REPLAYS a root listener with
                // (null, prevRoot) when it is unregistered, so clearing `alive`
                // first is what stops a disposal from re-pointing the shared
                // root at an element React is about to delete.
                alive = false;
                if (repairRaf !== 0) { try { cancelAnimationFrame(repairRaf); } catch {} repairRaf = 0; }
                if (deferredRepairRaf !== 0) { try { cancelAnimationFrame(deferredRepairRaf); } catch {} deferredRepairRaf = 0; }
                if (retireTimer !== 0) { try { clearTimeout(retireTimer); } catch {} retireTimer = 0; }
                document.removeEventListener("focusin", guardOnPointer, true);
                document.removeEventListener("pointerdown", guardOnPointer, true);
                document.removeEventListener("beforeinput", guardOnTyping, true);
                document.removeEventListener("keydown", guardOnTyping, true);
                document.removeEventListener("compositionend", guardOnCompositionEnd, true);
                try { if (typeof offGuard === "function") offGuard(); } catch {}
              };
              const retire = () => {
                // Pane close: do NOT dispose synchronously. The pane's own
                // unmount is still ahead of us and will call
                // editor.setRootElement(null); the guard has to survive that
                // to hand the root back to the stock composer, and only then
                // can it be retired.
                if (retireTimer !== 0) return;
                retireTimer = window.setTimeout(() => { retireTimer = 0; dispose(); }, 400);
              };
              const previousGuard = paneEditorGuards.get(sessionId);
              if (previousGuard !== undefined) {
                // useMemo re-runs when the session face changes identity; the
                // superseded guard must not keep listening. Safe to do at once:
                // `dispose` clears `alive` before unregistering, so the replay
                // is a no-op.
                try { previousGuard.dispose(); } catch {}
              }
              paneEditorGuards.set(sessionId, { editor: paneEditor, dispose, retire, repair: () => guardRoot(false) });
            }
            // remember the last pane the user actually typed into (focus
            // fallback target when no pane is focused)
            try {
              const stateStore = shell.state !== undefined && shell.state !== null && typeof shell.state.subscribe === "function" ? shell.state : shell;
              if (stateStore !== undefined && stateStore !== null && typeof stateStore.subscribe === "function") {
                let lastDraft = null;
                try {
                  const snap = typeof stateStore.getSnapshot === "function" ? stateStore.getSnapshot() : null;
                  if (snap !== null && snap !== undefined && snap.draft !== undefined) lastDraft = snap.draft;
                } catch {}
                const unsubTyping = stateStore.subscribe(() => {
                  try {
                    const snap = typeof stateStore.getSnapshot === "function" ? stateStore.getSnapshot() : null;
                    const draft = snap !== null && snap !== undefined ? snap.draft : undefined;
                    if (typeof draft === "string" && draft !== lastDraft) {
                      lastDraft = draft;
                      if (draft !== "") rememberTypedSession(sessionId);
                    }
                  } catch {}
                });
                const previousTypingUnsub = paneTypingUnsubs.get(sessionId);
                if (previousTypingUnsub !== undefined) {
                  // A rebuilt prepared bundle installs a fresh typing
                  // subscription; the superseded one must not stay behind (the
                  // old code just overwrote the map entry and leaked it).
                  try { previousTypingUnsub(); } catch {}
                  paneTypingUnsubs.delete(sessionId);
                }
                if (typeof unsubTyping === "function") paneTypingUnsubs.set(sessionId, unsubTyping);
              }
            } catch {}
            composer = {
              bar,
              face,
              useInput,
              inputActions,
              // The bar entry's own store pair (stock standardKit supplies
              // useStore/actions when the registration declares a store).
              storeProps: entryStoreProps(bar, sessionId, bundle.scopeKey),
              // synchronous snapshot read for non-React guards (the pane's
              // last-resort Enter path in ChatPane) — the same store useInput
              // subscribes to
              readInput: () => {
                try { return typeof inputSource.getSnapshot === "function" ? inputSource.getSnapshot() : null; } catch { return null; }
              },
              useNotices: makeUseStoreFace(face.hooks !== undefined ? face.hooks.notices : undefined, null),
              useLexicon: makeUseStoreFace(face.hooks !== undefined ? face.hooks.lexicon : undefined, new Map()),
              useMenuLauncher: makeUseStoreFace(face.hooks !== undefined ? face.hooks.menuLauncher : undefined, null),
              renderSlot: (name, owner, options) => {
                if (name === "conversation.input.model" || name === "conversation.input.plan" || name === "conversation.input.attachments") {
                  const parts = findEntry(name);
                  if (parts === null) return null;
                  let seatInject = null;
                  try {
                    const injectFn = parts.raw.inject !== undefined ? parts.raw.inject : parts.options.inject;
                    if (typeof injectFn === "function") seatInject = injectFaceProps(injectFn(sessionId));
                  } catch {}
                  // Stock parity: the entry's own store pair rides the props
                  // too when it declares one (the kit otherwise supplies only
                  // the pane's standard faces).
                  const seatStore = entryStoreProps(parts, sessionId, bundle.scopeKey);
                  const props = kitProps(kit, {
                    locked: false,
                    inputActions,
                    ...(seatInject !== null && seatInject !== undefined ? seatInject : {}),
                    ...seatStore,
                  });
                  const seatT = entryTranslate(parts.raw);
                  if (seatT !== undefined) props.t = seatT;
                  if (owner !== undefined && owner !== null) {
                    for (const key of Object.keys(owner)) props[key] = owner[key];
                  }
                  return h(PaneBoundary, { fallback: null, slotKey: name }, h(parts.component, props));
                }
                return renderers.renderSlot(name, owner, options);
              },
            };
          }
        }
      }

      // header strip: the stock breadcrumb title, view tabs, and action row
      const header = findEntry("conversation.session.header");
      let headerFace = null;
      let headerInjected = null;
      if (header !== null) {
        try {
          const injectFn = header.raw.inject !== undefined ? header.raw.inject : header.options.inject;
          if (typeof injectFn === "function") {
            headerFace = injectFn(sessionId, store.actions);
            headerInjected = injectFaceProps(headerFace);
          }
        } catch (error) {
          console.warn("[dsh-split-workspace] header inject failed:", String(error).slice(0, 140));
          headerFace = null;
          headerInjected = null;
        }
      }

      // every registered view tab (chat, trajectory, context, …) with its
      // per-pane injected props, so tabs switch inside the pane.
      // The roster comes from the SLOT LEDGER, not from the header face:
      // 0.1.5's header inject carries `conversationViews` (a hook) and no
      // `.views` array at all, so gating this capture on `headerFace.views`
      // left `viewEntries` permanently empty — the header could list Chat /
      // Trajectory / Context while the pane always fell back to the chat view.
      const viewLedger = headerFace !== null && headerFace !== undefined && headerFace.views !== undefined
        ? headerFace.views
        : null;
      const viewEntries = [];
      for (const entry of capturedEntries("conversation.view")) {
        const parts = entryParts(entry);
        if (parts === null) continue;
        let injected = null;
        try {
          const injectFn = parts.raw.inject !== undefined ? parts.raw.inject : parts.options.inject;
          if (typeof injectFn === "function") injected = injectFaceProps(injectFn(sessionId, store.actions));
        } catch {}
        viewEntries.push({
          id: parts.options !== null && parts.options !== undefined ? (parts.options.id ?? parts.options.key ?? null) : null,
          parts,
          injected,
          t: entryTranslate(entry),
        });
      }

      paneDebug.last = {
        sessionId,
        scopeKey: bundle.scopeKey,
        rootFaces: Object.keys(rootFaces ?? {}),
        standardFaces: Object.keys(bundle.standard ?? {}),
        kitFaces: Object.keys(kit),
        view: view === null ? null : String(view.options?.id ?? view.options?.key ?? view.component?.name ?? "?"),
        composer: composer === null ? null : true,
        header: header === null ? null : true,
        viewEntries: viewEntries.length,
      };

      return { kit, standard: bundle.standard, scopeKey: bundle.scopeKey, renderers, store, view, transcriptInjected, composer, header, headerInjected, viewLedger, viewEntries };
    }
    /** Shared extra props for re-hosted view components. Injected faces come
        first; the pane-scoped store/render dispatchers always win so every
        view (chat, trajectory, …) routes into this pane's captured ledger. */
    function viewExtras(prepared, session, injected, storeProps) {
      const extra = {
        ...(injected !== null && injected !== undefined ? injected : {}),
        useStore: prepared.store.useStore,
        actions: prepared.store.actions,
        renderSlot: prepared.renderers.renderSlot,
        // Declared-children parity (stock standardKit attaches this when any
        // child kind is "chain"); a re-hosted view that dispatches a chain slot
        // threw "renderSlotChain is not a function" without it.
        renderSlotChain: prepared.renderers.renderSlotChain,
      };
      // 0.1.5: a view entry that declares its own store (ChatView → the chat
      // store) must read THAT store; the pane store backs only the plugin's
      // own tab/inspect currency.
      if (storeProps !== undefined && storeProps !== null && storeProps.useStore !== undefined) {
        extra.useStore = storeProps.useStore;
        extra.actions = storeProps.actions !== undefined ? storeProps.actions : extra.actions;
      }
      if (extra.loadOlder === undefined) extra.loadOlder = () => { try { session.loadOlder(); } catch {} };
      // per-session scroll memory (mirrors the shell's chatScrollPositions map)
      if (extra.chatScroll === undefined) {
        extra.chatScroll = {
          save: (position) => {
            try { rememberChatScroll(prepared.kit.sessionId, position); } catch {}
          },
          read: () => {
            try {
              const position = chatScrollMemory.get(prepared.kit.sessionId);
              return position !== undefined ? position : null;
            } catch { return null; }
          },
        };
      }
      if (extra.fileMentions === undefined) extra.fileMentions = () => undefined;
      // route inspect into the trajectory tab exactly like the stock shell does
      if (extra.inspectCall === undefined) extra.inspectCall = (callId) => {
        try {
          prepared.store.actions.setInspect({ callId });
          prepared.store.actions.setView("trajectory");
        } catch {}
      };
      if (extra.forkAt === undefined) extra.forkAt = () => {};
      // File references: the entry inject normally carries the stock openFile /
      // loadImage, but a capture that misses them used to hand the pane a
      // resolved `null` — a file chip click in a pane then did nothing at all
      // and image attachments stayed empty boxes. Fall back to the same public
      // services the stock implementations use (see openPaneFile / paneImageUrl).
      // Either way the pane uses its own wrapper: the stock face is kept (it is
      // the authoritative implementation), but the click now always ends in a
      // visible outcome — a preview in the right sidebar plus one short toast
      // saying where it went, or an explicit failure.
      const injectedOpenFile = extra.openFile;
      extra.openFile = (path, options) => {
        const run = typeof injectedOpenFile === "function"
          ? Promise.resolve().then(() => injectedOpenFile(path, options))
          : Promise.resolve(null);
        return run.then(
          (value) => {
            try {
              const name = String(path).split(/[/\\]/).pop() || String(path);
              showPaneToast(t("fileOpened", { name }), true);
            } catch {}
            return value;
          },
          (error) => {
            try {
              console.warn("[dsh-split-workspace] file preview failed:", String(error).slice(0, 160));
              showPaneToast(t("fileOpenFailed"), true);
            } catch {}
            // Fall back to our own resolver so a capture-level failure still
            // lands somewhere instead of swallowing the click.
            return openPaneFile(prepared.kit.sessionId, session, path, options).catch(() => null);
          },
        );
      };
      if (extra.loadImage === undefined) {
        extra.loadImage = (attachment) => paneImageUrl(prepared.kit.sessionId, attachment);
      }
      // Required props of the stock ChatView (0.2.0 AND 0.2.1 destructure them
      // unconditionally): the plugin never supplied them, so an in-pane
      // "load through" / external-link click threw into the pane boundary and
      // blanked the transcript. Degrade safely; only when the captured kit does
      // not already carry a real implementation.
      if (extra.loadThrough === undefined && prepared.kit.loadThrough === undefined) {
        extra.loadThrough = () => Promise.resolve();
      }
      if (extra.openExternalLink === undefined && prepared.kit.openExternalLink === undefined) {
        extra.openExternalLink = (url) => {
          try { window.open(url, "_blank", "noopener,noreferrer"); } catch {}
        };
      }
      return extra;
    }

    function NativeTranscript({ prepared, session, fallback }) {
      const view = prepared.view;
      if (view === null || view === undefined) return fallback;
      const injected = prepared.transcriptInjected;
      const props = kitProps(prepared.kit, viewExtras(prepared, session, injected, entryStoreProps(view, prepared.kit.sessionId, prepared.scopeKey)));
      const viewT = entryTranslate(view.raw);
      if (viewT !== undefined) props.t = viewT;
      return h(PaneBoundary, { fallback }, h(view.component, props));
    }

    /** The stock session header per pane: breadcrumb title, view tabs
        (chat / trajectory / …), and the action row — fully traceable. */
    function NativeHeader({ prepared }) {
      const header = prepared.header;
      if (header === null || header === undefined) return null;
      const injected = prepared.headerInjected;
      if (injected === null || injected === undefined) return null;
      const props = kitProps(prepared.kit, {
        ...injected,
        // the header's OWN view state lives in the pane store: its injected
        // selectView writes through the actions this pane handed the face, so
        // useStore must read the same store. Nested header entries (the
        // utilities/actions rows) get their own entry stores via the
        // renderSlot dispatcher.
        useStore: prepared.store.useStore,
        actions: prepared.store.actions,
        renderSlot: prepared.renderers.renderSlot,
        renderSlotChain: prepared.renderers.renderSlotChain,
      });
      const headerT = entryTranslate(header.raw);
      if (headerT !== undefined) props.t = headerT;
      return h(PaneBoundary, { fallback: null }, h(header.component, props));
    }

    /** Renders the pane's ACTIVE view (tab) with the same ledger the stock
        header tabs write into — so switching tabs re-renders in the pane. */
    const NOOP_SUBSCRIBE = () => () => {};

    /** RULES OF HOOKS (M1): this component deliberately calls ZERO hooks. The
        old implementation called useSyncExternalStore/useStore AFTER early
        returns, and `prepared` is rebuilt when root faces/session identity
        change — a rebuild could flip those branches and throw "Rendered
        more/fewer hooks than expected". The closest boundary was the
        workspace-wide one, so a hook-order throw unmounted EVERY pane; with a
        persisted tree that made a boot crash loop. All hook state now lives in
        NativeViewTabs (a separate component type that only appears when there
        is a tab roster), so the branch decision costs no hook order at all. */
    function NativeViewArea({ prepared, session, fallback }) {
      const ledger = prepared.viewLedger;
      // dsh 0.1.5: the header face no longer carries a `.views` ledger — the
      // tab roster rides the standard session hook `conversationViews`
      // (injectFaceProps materialized it onto headerInjected as
      // useConversationViews). Without it the pane could never switch views.
      const viewsHook = prepared.headerInjected !== null && prepared.headerInjected !== undefined && typeof prepared.headerInjected.useConversationViews === "function"
        ? prepared.headerInjected.useConversationViews
        : null;
      if ((ledger === null || ledger === undefined) && viewsHook === null) {
        return h(NativeTranscript, { prepared, session, fallback });
      }
      if (prepared.viewEntries.length === 0) {
        return h(NativeTranscript, { prepared, session, fallback });
      }
      return h(NativeViewTabs, {
        prepared,
        session,
        fallback,
        ledger: ledger === undefined ? null : ledger,
        viewsHook,
      });
    }

    /** Hooky half of the pane view area. Its hook list is FIXED for the
        component's lifetime (one ledger subscription callback pair + two store
        hooks), so nothing downstream of a `prepared` rebuild can change it. */
    function NativeViewTabs({ prepared, session, fallback, ledger, viewsHook }) {
      const ledgerReadable = ledger !== null && ledger !== undefined && typeof ledger.subscribe === "function";
      const subscribeLedger = React.useCallback(
        (notify) => (ledgerReadable ? ledger.subscribe(notify) : NOOP_SUBSCRIBE()),
        [ledger, ledgerReadable],
      );
      const readLedgerVersion = React.useCallback(() => {
        if (ledger === null || ledger === undefined) return null;
        try { return typeof ledger.version === "function" ? ledger.version() : ledger.version; } catch { return null; }
      }, [ledger]);
      React.useSyncExternalStore(subscribeLedger, readLedgerVersion);
      const currentView = prepared.store.useStore((s) => (s !== null && s !== undefined ? s.view : null));
      // Always called (never behind `props.inspect === undefined`): the old
      // conditional call was the second Rules-of-Hooks violation here.
      const paneInspect = prepared.store.useStore((s) => (s !== null && s !== undefined ? s.inspect : null));
      let tabs = [];
      if (ledger !== null && ledger !== undefined) {
        try {
          tabs = ledger.list() || [];
        } catch {
          tabs = [];
        }
      } else {
        try {
          tabs = viewsHook((value) => value) || [];
        } catch {
          tabs = [];
        }
      }
      if (!Array.isArray(tabs)) tabs = [];
      let activeId = null;
      if (typeof currentView === "string" && tabs.some((tab) => tab !== null && tab !== undefined && tab.id === currentView)) {
        activeId = currentView;
      }
      if (activeId === null) {
        const chatTab = tabs.find((tab) => tab !== null && tab !== undefined && tab.id === "chat");
        activeId = chatTab !== undefined ? chatTab.id : (tabs.length > 0 && tabs[0] !== null && tabs[0] !== undefined ? tabs[0].id : "chat");
      }
      let found = prepared.viewEntries.find((ve) => ve.id === activeId);
      if (found === undefined) {
        // a tab the header offered has no ledger entry: say so once instead of
        // silently rendering the chat view under another tab's selection
        const key = "view:" + String(activeId);
        if (captureLog[key] !== true) {
          captureLog[key] = true;
          console.warn("[dsh-split-workspace] view '" + String(activeId) + "' is not in the pane's view ledger (have: "
            + prepared.viewEntries.map((ve) => String(ve.id)).join(",") + ") — falling back to chat");
        }
        found = prepared.viewEntries.find((ve) => ve.id === "chat");
      }
      if (found === undefined) return h(NativeTranscript, { prepared, session, fallback });
      const props = kitProps(prepared.kit, viewExtras(prepared, session, found.injected, entryStoreProps(found.parts, prepared.kit.sessionId, prepared.scopeKey)));
      // ConvViewProps carry the inspect selection + its dismissal — views like
      // trajectory render their detail panes through them
      if (props.inspect === undefined) {
        props.inspect = paneInspect;
        props.onInspectDone = () => {
          try { prepared.store.actions.setInspect(null); } catch {}
        };
      }
      if (found.t !== undefined) props.t = found.t;
      return h(PaneBoundary, { fallback: found.id === "chat" ? fallback : null }, h(found.parts.component, props));
    }

    // ---------------------------------------------------------------------
    // active-composer pane store (input-enhancement plugin scoping)
    //
    // Some input plugins (dsh-prompt-history) are page singletons: their
    // prediction overlay is one module-level DOM node and every mounted
    // composer instance shares it. With one instance per pane, arrow keys and
    // Tab were handled by every instance, and the single ghost stayed glued to
    // whichever pane painted it last. These plugins are therefore mounted only
    // in the ACTIVE pane; the store below tells each pane's composer whether
    // it is the active one and re-renders the right-hand slot when focus moves.
    // ---------------------------------------------------------------------
    const GLOBAL_COMPOSER_ENTRY_IDS = ["dsh-prompt-history", "dsh-prompt-for-me"];
    /** sessionId -> the pane composer's inputActions (active pane only). */
    const composerActionsBySession = new Map();
    let activeComposerPaneId = null;
    const activeComposerPaneListeners = new Set();
    function getActiveComposerPaneId() { return activeComposerPaneId; }
    function subscribeActiveComposerPane(listener) {
      activeComposerPaneListeners.add(listener);
      return () => { activeComposerPaneListeners.delete(listener); };
    }
    function setActiveComposerPaneId(id) {
      const next = typeof id === "string" && id !== "" ? id : null;
      if (activeComposerPaneId === next) return;
      activeComposerPaneId = next;
      for (const listener of [...activeComposerPaneListeners]) {
        try { listener(); } catch {}
      }
    }
    function useActiveComposerPaneId() {
      if (typeof React.useSyncExternalStore === "function") {
        return React.useSyncExternalStore(subscribeActiveComposerPane, getActiveComposerPaneId, getActiveComposerPaneId);
      }
      return activeComposerPaneId;
    }

    /** Revert draft writes that land in an INACTIVE pane. Page-singleton input
        plugins (and the hidden stock page's copy) call their own
        inputActions.setDraft when the user presses ↑/↓/Tab in any composer;
        with several panes mounted that wrote the same history line into every
        conversation. Legitimate edits always make their pane active first
        (focusin/pointerdown), so an inactive draft change is an external
        write; restore the last value the pane owned. */
    function ComposerDraftGuard({ composer, active }) {
      const draft = composer.useInput((state) => (state !== null && state !== undefined ? state.draft : ""));
      const last = React.useRef(draft);
      React.useEffect(() => {
        if (active === true) { last.current = draft; return; }
        if (draft === last.current) return;
        const restore = last.current;
        last.current = restore;
        try { composer.inputActions.setDraft(restore); } catch {}
      }, [draft, active, composer]);
      return null;
    }

    function NativeComposer({ prepared, session, fallback, sessionId: composerSessionId }) {
      const activeComposerPane = useActiveComposerPaneId();
      // null = the bridge has not measured a pane yet: keep every entry so a
      // first render never drops chrome. Once a pane is active, only it may
      // mount page-singleton input plugins.
      const composerIsActive = activeComposerPane === null || activeComposerPane === composerSessionId;
      const composer = prepared.composer;
      // the stock zone carries the input machine STATE snapshot (with
      // .occurrences) — dock entries like the vision toolkit's paste dock
      // read props.input.occurrences and crash on the raw shell
      const inputState = composer === null || composer === undefined
        ? null
        : composer.useInput((s) => (s !== null && s !== undefined ? s : null));
      if (composer === null || composer === undefined) return fallback;
      const draftGuard = h(ComposerDraftGuard, { composer, active: composerIsActive });
      if (composerIsActive && composerSessionId !== undefined) {
        composerActionsBySession.set(composerSessionId, composer.inputActions);
      }
      // the stock page renders left/right/dock/overlay entries with a zone
      // owner ({ session, input }) — mirror it so entries keyed on the session
      // (cost line, context meter, attachment rail) bind to THIS pane
      const zone = {
        session,
        input: inputState !== null && inputState !== undefined
          ? inputState
          : (composer.face.keyboard !== undefined ? composer.face.keyboard : composer.face),
      };
      const dockEntries = prepared.renderers.renderList("conversation.composer.dock", zone);
      const props = kitProps(prepared.kit, {
        // The bar entry's own store pair, stock order: kit -> store -> inject.
        ...(composer.storeProps !== undefined && composer.storeProps !== null ? composer.storeProps : {}),
        // forward the WHOLE injected face, hooks materialized to use<Name>
        // props the way the slots runtime does — 0.1.5's InputBar reads
        // useBusyEnter/useFileUploads/useNotices off the face's hooks block.
        // Any prop the stock InputBar expects that the explicit whitelist
        // below does not know about still lands.
        ...injectFaceProps(composer.face),
        useInput: composer.useInput,
        inputActions: composer.inputActions,
        keyboard: composer.face.keyboard,
        addImages: composer.face.addImages,
        removeImage: composer.face.removeImage,
        draftImages: composer.face.draftImages,
        resolveSubmitMode: composer.face.resolveSubmitMode,
        toggleCommandMenu: composer.face.toggleCommandMenu,
        stop: composer.face.stop,
        command: composer.face.command,
        renderSlot: composer.renderSlot,
        renderSlotChain: prepared.renderers.renderSlotChain,
        renderFactorySlot: prepared.kit.renderFactorySlot,
        useNotices: composer.useNotices,
        useLexicon: composer.useLexicon,
        useMenuLauncher: composer.useMenuLauncher,
        variant: "composer",
        leftItems: prepared.renderers.renderList("conversation.input.left", zone),
        rightItems: prepared.renderers.renderList(
          "conversation.input.right",
          zone,
          composerIsActive ? undefined : { skipEntryIds: GLOBAL_COMPOSER_ENTRY_IDS },
        ),
        footer: h(DockLine, { entries: dockEntries }),
        overlay: prepared.renderers.renderList("conversation.input.overlay", zone),
      });
      // the stock composition renders the conversation.input.dock strips
      // (plan/todo, queue) ABOVE the bar — re-host them too, or panes lose them
      const dock = prepared.renderers.renderList("conversation.input.dock", zone);
      // The queue strip merges INTO the composer card natively (top-rounded
      // panel tucked under the card's top edge), which the one-line dock box
      // (draggable overflow + 60px-right text alignment) structurally breaks
      // — queue buttons (edit / remove / send-now) ended up clipped off the
      // draggable row's right edge and the strip sat misaligned. Queue
      // entries therefore render in their own native-geometry wrapper below,
      // and only the remaining strips stay in the dock line.
      // Identifying the queue entry is NOT about the data-queue-dock DOM
      // attribute: QueueDock paints that on its own root node, so it never
      // reaches this React element. What renderList DOES stamp onto the
      // element props is data-slot-id (the registrant's slot id); the stock
      // dock registrations are "todo" (order 0) and "queue" (order 20), and
      // the component itself is the exported QueueDock. renderList also wraps
      // every entry in a PaneBoundary element, so the component and its props
      // live one level down. Collect EVERY signal and accept a match on any
      // of them — a wrong-but-present data-slot-id must not mask the others.
      const isQueueEntry = (el) => {
        if (el === null || el === undefined || typeof el !== "object") return false;
        const props = el.props;
        if (props === null || props === undefined) return false;
        const child = props.children;
        const childProps = child !== null && child !== undefined && typeof child === "object" ? child.props : null;
        const component = child !== null && child !== undefined && typeof child === "object" ? child.type : null;
        const name = component !== null && component !== undefined ? (component.displayName || component.name) : null;
        const signals = [
          props["data-slot-id"],
          props["data-queue-dock"] !== undefined ? "queue" : null,
          childProps !== null && childProps !== undefined ? childProps["data-slot-id"] : null,
          childProps !== null && childProps !== undefined && childProps["data-queue-dock"] !== undefined ? "queue" : null,
          typeof name === "string" ? name : null,
        ];
        for (const signal of signals) {
          if (typeof signal !== "string") continue;
          if (signal === "queue" || signal.indexOf("QueueDock") !== -1) return true;
        }
        return false;
      };
      const queueEntries = [];
      const otherEntries = [];
      for (const el of dock) {
        if (isQueueEntry(el)) queueEntries.push(el);
        else otherEntries.push(el);
      }
      return h(PaneBoundary, { fallback }, h(React.Fragment, null,
        draftGuard,
        otherEntries.length > 0 ? h(DsvInputDock, null, h(DockLine, { entries: otherEntries })) : null,
        queueEntries.length > 0 ? h("div", { className: "dsv-queue-strip" }, queueEntries) : null,
        h(composer.bar.component, props),
      ));
    }

    /** Composer-mode toggle glyph: terminal (go TUI) vs maximize (go full). */
    function ComposerModeIcon({ tui }) {
      return tui === true
        ? h("svg", { width: 13, height: 13, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true },
            h("polyline", { points: "15 3 21 3 21 9" }),
            h("polyline", { points: "9 21 3 21 3 15" }),
            h("line", { x1: 21, y1: 3, x2: 14, y2: 10 }),
            h("line", { x1: 3, y1: 21, x2: 10, y2: 14 }))
        : h("svg", { width: 13, height: 13, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true },
            h("polyline", { points: "4 17 10 11 4 5" }),
            h("line", { x1: 12, y1: 19, x2: 20, y2: 19 }));
    }

    /** Queued-message / todo / plan strips (conversation.input.dock): the
        stock entries carry DIFFERENT width formulas (queue is card−16,
        todo is card−32), so they never line up with each other or with the
        input box. Pin the strip zone to the exact measured card box and
        neutralize each entry's horizontal metrics — every strip is then
        exactly as wide as the chat box above it. */
    /** The widest VISIBLE composer box (native card / TUI line) inside a
        scope. Transient or hidden seats can precede the real card in
        document order with a zero rect, so skip anything tiny — and only
        accept boxes that actually CONTAIN a textarea (the live input), so
        card-shaped decorations can never win the measurement. */
    function visibleComposerRect(scope) {
      let best = null;
      const nodes = scope.querySelectorAll("[data-composer-card], [data-dsv-composer-card], .dsv-tui");
      for (const node of nodes) {
        // dsh 0.1.5 renders the composer as a Lexical contenteditable, so a
        // textarea-only probe never matches the real card and every derived
        // width (queue strip, dock row) silently fell back to the full pane.
        // Accept the real input marker too — the same predicate `hasEditor`
        // uses for the geometry measurement.
        if (node.querySelector("textarea") === null && node.querySelector("[data-composer-input]") === null) continue;
        const rect = node.getBoundingClientRect();
        if (rect.width < 80 || rect.height < 12) continue;
        if (best === null || rect.width > best.width) best = rect;
      }
      return best;
    }

    /** Pin a row's left edge and width to the LIVE composer box, measured
        relative to the row's OWN wrapper — the footer/dock containers have
        their own offset, so pane-relative coordinates land shifted.
        Negative margins are required and valid: the wrapper can start
        right of the card's left edge. Writes only changed values: style
        writes would otherwise retrigger the subtree MutationObserver into
        an rAF-loop. */
    function useComposerAlignedRow(rowRef, leftBuffer, rightInset) {
      const performanceMode = useRuntime().performance === true;
      React.useLayoutEffect(() => {
        const row = rowRef.current;
        if (row === null) return;
        const pane = row.closest("[data-dsv-pane]");
        if (pane === null) return;
        let raf = 0;
        let applied = "";
        let stableCount = 0;
        // Re-apply briefly after mount/switch (mode flips and late-mounted
        // bars produce transient layouts), but BOUNDED: ~12 frames with an
        // early exit once the same geometry lands twice in a row. The old
        // fixed 90-tick loop kept measuring (forced layout per tick) for
        // ~1.5s on EVERY dock line of EVERY pane — pure cost once the layout
        // had already settled.
        const SETTLE_TICKS = 12;
        let settleTicks = SETTLE_TICKS;
        const apply = () => {
          const best = visibleComposerRect(pane);
          if (best === null) return;
          // Do not re-lay-out the composer's surroundings under a live IME:
          // the browser paints the composition underline at a cached position
          // and a shifted box can strand it there. The observer fires again on
          // the DOM churn the commit causes, so the alignment catches up.
          if (composingIn(pane)) return;
          const rowRect = row.getBoundingClientRect();
          const cs = getComputedStyle(row);
          const baseLeft = rowRect.left - (parseFloat(cs.marginLeft) || 0);
          const left = Math.round(best.left - baseLeft) + leftBuffer;
          const width = Math.max(120, Math.round(best.width) - leftBuffer - rightInset);
          const sig = left + "/" + width;
          if (sig === applied) {
            stableCount += 1;
            return;
          }
          stableCount = 0;
          applied = sig;
          row.style.marginLeft = left + "px";
          row.style.width = width + "px";
          row.style.maxWidth = "none";
        };
        const tick = () => {
          if (inLiveReflow(pane)) { settleTicks = 0; raf = 0; return; }
          // While the window resizes / a divider drags every frame moves the
          // pane edge; skip the forced-layout pass per frame and let the
          // settle listener below run it once at the end of the gesture.
          if (layoutBusy()) { settleTicks = SETTLE_TICKS; raf = 0; return; }
          apply();
          if (stableCount >= 2) { settleTicks = 0; raf = 0; return; }
          if (settleTicks > 0) { settleTicks -= 1; raf = requestAnimationFrame(tick); }
          else raf = 0;
        };
        const schedule = () => {
          if (raf === 0) raf = requestAnimationFrame(tick);
        };
        apply();
        if (typeof ResizeObserver !== "function") return;
        const observer = new ResizeObserver(schedule);
        observer.observe(pane);
        let mutation = null;
        if (!performanceMode && typeof MutationObserver === "function") {
          mutation = new MutationObserver(schedule);
          mutation.observe(pane, { childList: true, subtree: true, attributes: true, attributeFilter: ["data-composer-card", "data-dsv-composer-card"] });
        }
        const perfTimer = performanceMode ? window.setInterval(schedule, 1500) : 0;
        const offSettle = onLayoutSettle(schedule);
        raf = requestAnimationFrame(tick);
        return () => {
          offSettle();
          if (raf !== 0) cancelAnimationFrame(raf);
          observer.disconnect();
          if (mutation !== null) mutation.disconnect();
          if (perfTimer !== 0) window.clearInterval(perfTimer);
        };
      }, [leftBuffer, rightInset, performanceMode]);
    }

    function DsvInputDock({ children }) {
      const ref = React.useRef(null);
      useComposerAlignedRow(ref, 0, 0);
      return h("div", { ref, className: "dsv-input-dock" }, children);
    }

    /** Fixed one-line dock: a limited text area mirroring the chat box, left
        aligned. Cells are never hidden or shrunk — when they overflow, the
        row becomes draggable and panning reveals the clipped right side
        (the area itself never changes size). Drag skips real controls so
        their clicks keep working. */
    function DockLine({ entries }) {
      const rowRef = React.useRef(null);
      const innerRef = React.useRef(null);
      const [overflown, setOverflown] = React.useState(false);
      useComposerAlignedRow(rowRef, 4, 60);
      React.useEffect(() => {
        const row = rowRef.current;
        const inner = innerRef.current;
        if (row === null || inner === null || typeof ResizeObserver !== "function") return;
        const measure = () => {
          if (inLiveReflow(row) || layoutBusy()) return;
          setOverflown(row.scrollWidth > row.clientWidth + 1);
        };
        measure();
        const observer = new ResizeObserver(measure);
        observer.observe(row);
        observer.observe(inner);
        const offSettle = onLayoutSettle(measure);
        return () => {
          offSettle();
          observer.disconnect();
        };
        // `entries`, not `entries.length`: the cells re-render with new text
        // (a growing tok/s or token count) without changing the cell COUNT, and
        // the overflow flag has to follow that or a longer value stays clipped
        // behind the row's `overflow: hidden` with no pan affordance.
      }, [entries]);
      const onRowMouseDown = (event) => {
        if (event.button !== 0) return;
        const row = rowRef.current;
        if (row === null || row.scrollWidth <= row.clientWidth + 1) return;
        const target = event.target;
        if (target !== null && target !== undefined && typeof target.closest === "function" && target.closest("button, a, input, textarea, select") !== null) return;
        // Do NOT preventDefault on mousedown. It cancels the browser's focus
        // move for the whole click, so any press landing on this row (the
        // stats line / a cost-meter dock entry makes it long enough to
        // overflow) used to leave the composer unfocused — "cannot click
        // into the input". The drag now engages only after real movement;
        // until then the click behaves like a normal click.
        const startX = event.clientX;
        const startLeft = row.scrollLeft;
        let engaged = false;
        const onMove = (e) => {
          const dx = e.clientX - startX;
          if (!engaged) {
            if (Math.abs(dx) < 3) return;
            engaged = true;
            row.classList.add("dragging");
            try { window.getSelection().removeAllRanges(); } catch {}
          }
          row.scrollLeft = startLeft - dx;
        };
        const onUp = () => {
          if (engaged) row.classList.remove("dragging");
          window.removeEventListener("pointermove", onMove);
          window.removeEventListener("pointerup", onUp);
        };
        window.addEventListener("pointermove", onMove);
        window.addEventListener("pointerup", onUp);
      };
      return h("div", { ref: rowRef, className: "dsv-dock-line" + (overflown ? " overflown" : ""), onMouseDown: onRowMouseDown },
        h("div", { ref: innerRef, className: "dsv-dock-inner" },
          entries.map((el, index) => h("div", { key: index, className: "dsv-dock-cell" }, el)),
        ),
      );
    }

    /** Minimal terminal-style composer wired to the pane's REAL input machine:
        same draft, same submit path (images/slash/mode semantics included).
        Pasted / dropped images ride the same draft as in full mode — the
        native attachments strip renders above the line so they stay
        visible (and removable) instead of silently sitting in the draft. */
    /** Queued-messages badge for TUI mode: the stock dock strip is part of
        the full composer, so TUI panes had NO sign of queued sends. One dim
        monospace line under the block's top rule — a glyph, the count in
        brand color, the first queued message as a truncated preview, and the
        full list in the tooltip. Steering sends are excluded: the native
        transcript already renders those as pending bubbles. */
    function TuiQueueLine({ useSession }) {
      const queue = useSession((s) => (s !== null && s !== undefined && Array.isArray(s.queue) ? s.queue : []));
      const items = [];
      for (const item of queue) {
        if (item !== null && item !== undefined && item.placement !== "steering") items.push(item);
      }
      if (items.length === 0) return null;
      const textOf = (item) => {
        const content = item !== null && item !== undefined ? item.content : null;
        return typeof content === "string" ? content : blockText(content);
      };
      const first = firstLine(textOf(items[0]), 48).trim();
      const all = items.map((item, i) => String(i + 1) + ". " + firstLine(textOf(item), 120)).join("\n");
      return h("div", { className: "dsv-tui-queue", title: all },
        h("span", { className: "dsv-tui-queue-glyph" }, "\u2261"),
        h("span", { className: "dsv-tui-queue-count" }, String(items.length) + " " + t("queuedBadge")),
        first !== "" ? h("span", { className: "dsv-tui-queue-preview" }, first) : null,
      );
    }

    function TuiMachineComposer({ prepared, running, toggle, useSession }) {
      const composer = prepared.composer;
      const draft = composer.useInput((s) => (s !== null && s !== undefined && s.draft !== undefined ? s.draft : ""));
      // dsh 0.1.5 input state carries `attachmentIds` (images AND files);
      // the 0.1.4 face exposed `imageIds` — read both, prefer the live one.
      const attachmentIds = composer.useInput((s) => {
        if (s === null || s === undefined) return [];
        if (Array.isArray(s.attachmentIds)) return s.attachmentIds;
        if (Array.isArray(s.imageIds)) return s.imageIds;
        return [];
      });
      const attachments = React.useMemo(() => {
        const face = composer.face;
        if (attachmentIds.length === 0 || face === null || face === undefined) return [];
        try {
          if (typeof face.resolveDraftAttachments === "function") {
            const list = face.resolveDraftAttachments(attachmentIds);
            return Array.isArray(list) ? list : [];
          }
        } catch {}
        try {
          if (typeof face.draftImages === "function") {
            const list = face.draftImages(attachmentIds);
            return Array.isArray(list) ? list : [];
          }
        } catch {}
        return [];
      }, [attachmentIds, composer.face]);
      const inputRef = React.useRef(null);
      React.useLayoutEffect(() => {
        const el = inputRef.current;
        if (el === null) return;
        el.style.height = "auto";
        el.style.height = Math.min(Math.max(el.scrollHeight, 18), 96) + "px";
      }, [draft]);
      const submit = () => { try { composer.inputActions.submit(); } catch {} };
      const onKeyDown = (event) => {
        if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
          event.preventDefault();
          submit();
        }
      };
      const attachStrip = attachments.length > 0
        ? h("div", { className: "dsv-tui-attach" },
            composer.renderSlot("conversation.input.attachments", {
              attachments,
              canAcceptDrop: true,
              // 0.1.5 seat props (onAddFiles / onRemoveAttachment) with the
              // 0.1.4 names kept for older faces — the seat renders whichever
              // callbacks its generation knows
              onAddFiles: (files) => {
                const face = composer.face;
                try {
                  if (face !== null && face !== undefined && typeof face.addFiles === "function") { face.addFiles(files); return; }
                  if (face !== null && face !== undefined && typeof face.addImages === "function") face.addImages(files);
                } catch {}
              },
              onRemoveAttachment: (id) => {
                const face = composer.face;
                try {
                  if (face !== null && face !== undefined && typeof face.removeAttachment === "function") { face.removeAttachment(id); return; }
                  if (face !== null && face !== undefined && typeof face.removeImage === "function") face.removeImage(id);
                } catch {}
              },
              onAddImages: (files) => { try { composer.face.addImages(files); } catch {} },
              onRemoveImage: (id) => { try { composer.face.removeImage(id); } catch {} },
            }),
          )
        : null;
      return h(React.Fragment, null, attachStrip,
        h("div", { className: "dsv-tui-block" },
          h(TuiQueueLine, { useSession }),
          h("div", { className: "dsv-tui" },
        h("span", { className: "dsv-tui-prompt" }, "›"),
        h("textarea", {
          ref: inputRef, rows: 1, className: "dsv-tui-input", value: draft,
          placeholder: t("composerPlaceholder"), "aria-label": t("composerPlaceholder"),
          "data-dsv-tui-input": "true",
          spellCheck: false,
          onChange: (event) => { try { composer.inputActions.setDraft(event.target.value); } catch {} },
          onKeyDown,
        }),
        // stock primary-button semantics (primaryStops): while running, Stop
        // owns the key only when the draft is empty — a non-empty draft keeps
        // the send key, which delivers through submit()'s queue placement
        (running && String(draft).trim() === "")
          ? h("button", { type: "button", className: "dsv-tui-btn", title: t("stop"), "aria-label": t("stop"), onClick: () => { try { composer.face.stop(); } catch {} } }, h(PrimIcon, { prim: "IconStopFill16" }))
          : h("button", { type: "button", className: "dsv-tui-btn", title: t("send"), "aria-label": t("send"), disabled: String(draft).trim() === "", onClick: submit }, h(PrimIcon, { prim: "IconSendOutline14" })),
        toggle,
      )));
    }

    /** Plain fallback TUI composer (no native face captured): local draft over
        session.prompt / session.command. */
    function TuiPlainComposer({ sessionId, session, running, toggle, useSession }) {
      const [draft, setDraft] = React.useState("");
      const submit = () => {
        const text = draft.trim();
        // running must NOT gate the submit: stock semantics deliver the draft
        // with placement "queue" and the host resolves it — a plain send when
        // idle, a queued item when the agent is busy. Refusing here made
        // Enter dead exactly while a pane's session was running.
        if (text === "") return;
        try {
          const result = text.startsWith("/") ? session.command(text) : session.prompt([{ type: "text", text }], "queue");
          if (result !== undefined && result !== null && typeof result.then === "function") result.catch(() => {});
          setDraft("");
        } catch {}
      };
      const onKeyDown = (event) => {
        if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); submit(); }
      };
      return h(React.Fragment, null,
        h("div", { className: "dsv-tui-block" },
          h(TuiQueueLine, { useSession }),
          h("div", { className: "dsv-tui" },
        h("span", { className: "dsv-tui-prompt" }, "›"),
        h("textarea", { rows: 1, className: "dsv-tui-input", value: draft, placeholder: t("composerPlaceholder"), "aria-label": t("composerPlaceholder"), "data-dsv-tui-input": "true", spellCheck: false, onChange: (event) => setDraft(event.target.value), onKeyDown }),
        toggle
      )));
    }

    /** One slim row for narrow panes: title + header actions + view tabs.
        The actions cluster re-hosts `conversation.session.header.actions`
        (agent-team trigger, agent-preset label, cost-meter statistics, …) so
        narrow panes keep the same menu-bar functionality the stock header
        shows — the slim row used to drop it entirely. */
    function SlimHeader({ prepared, summary, sessionId }) {
      const currentView = prepared.store.useStore((s) => (s !== null && s !== undefined ? s.view : null));
      const title = summary ? summary.displayTitle || summary.title || sessionId : sessionId;
      const actions = prepared.renderers.renderSlot("conversation.session.header.actions", {});
      const hasActions = Array.isArray(actions) ? actions.length > 0 : actions !== null && actions !== undefined;
      const tabs = [];
      for (const ve of prepared.viewEntries) {
        let labelText = ve.id;
        try {
          const label = ve.parts.options !== null && ve.parts.options !== undefined ? ve.parts.options.label : null;
          if (typeof label === "function") labelText = label() || ve.id;
        } catch {}
        tabs.push({ id: ve.id, label: labelText });
      }
      const titleRef = React.useRef(null);
      const dragRef = React.useRef(null);
      const onTitleMouseDown = (event) => {
        const el = titleRef.current;
        if (el === null || el.scrollWidth <= el.clientWidth + 1) return;
        dragRef.current = { x: event.clientX, left: el.scrollLeft };
        const onMove = (e) => {
          const st = dragRef.current;
          if (st === null) return;
          el.scrollLeft = st.left + (st.x - e.clientX);
        };
        const onUp = () => {
          dragRef.current = null;
          window.removeEventListener("pointermove", onMove);
          window.removeEventListener("pointerup", onUp);
        };
        window.addEventListener("pointermove", onMove);
        window.addEventListener("pointerup", onUp);
      };
      return h("div", { className: "dsv-slim-header", "data-actions": hasActions ? "" : undefined },
        hasActions ? h("div", { className: "dsv-slim-actions" }, actions) : null,
        h("div", { className: "dsv-slim-tabs" },
          tabs.map((tab) => h("button", {
            key: tab.id !== null && tab.id !== undefined ? tab.id : tab.label,
            type: "button",
            className: "dsv-slim-tab" + (currentView === tab.id || (currentView === null && tab.id === "chat") ? " active" : ""),
            onClick: () => { try { prepared.store.actions.setView(tab.id); } catch {} },
          }, tab.label)),
        ),
      );
    }

    // ---------------------------------------------------------------------
    // fallback transcript + composer (built-in renderer, no captures needed)
    // ---------------------------------------------------------------------

    function PrimDisclosure(props) {
      const C = P.DisclosureRow;
      if (C !== undefined && C !== null) return h(C, props);
      const body = props.open ? [props.collapsedContent, props.children] : props.collapsedContent;
      return h(
        "div",
        { className: props.rowClassName, onClick: props.expandOnRowClick ? props.onToggle : undefined, style: { cursor: "pointer" } },
        h("span", { className: props.leadingClassName }, props.icon),
        h("span", { className: props.titleClassName }, props.title),
        body,
      );
    }

    function UserBubble({ content, pending }) {
      const text = blockText(content);
      if (text === "") return null;
      return h(
        "div",
        { className: "dsv-user-row", "data-pending-steering": pending || undefined },
        h("div", { className: "dsv-user-stack" }, h("div", { className: "dsv-bubble" }, text)),
      );
    }

    function ReasoningRow({ text, running }) {
      const [expanded, setExpanded] = React.useState(false);
      const summaryRef = React.useRef(null);
      const visible = String(text || "");
      const summary = running
        ? visible.trimEnd().split("\n").pop() || ""
        : visible.split("\n").find((c) => c.trim() !== "") || "";
      React.useEffect(() => {
        const el = summaryRef.current;
        if (el !== null) el.scrollLeft = running ? el.scrollWidth - el.clientWidth : 0;
      }, [running, summary]);
      return h(
        "div",
        { className: "dsv-think-root", "data-variant": "think", "data-state": running ? "running" : "ok" },
        h(PrimDisclosure, {
          rowClassName: "dsv-think-row",
          leadingClassName: "dsv-think-leading",
          titleClassName: "dsv-think-title",
          chevronClassName: "dsv-think-chevron",
          icon: h(PrimIcon, { prim: "IconThinkOutline14", size: 14 }),
          title: "Think",
          open: expanded,
          expandable: true,
          expandOnRowClick: true,
          onToggle: () => setExpanded((v) => !v),
          collapsedContent: [
            h("span", { className: "dsv-think-separator", "aria-hidden": true }),
            h("span", { ref: summaryRef, className: "dsv-think-summary", "data-follow-end": running || undefined }, summary),
          ],
          children: h("div", { className: "dsv-think-body" }, visible),
        }),
      );
    }

    function RowCard({ state, icon, title, summary, error, bodies }) {
      const [expanded, setExpanded] = React.useState(false);
      const expandedBody = bodies.filter((b) => b !== null && b !== undefined);
      return h(
        "div",
        { className: "dsv-rowcard-root", "data-state": state },
        h(PrimDisclosure, {
          rowClassName: "dsv-rowcard-row",
          leadingClassName: "dsv-rowcard-leading",
          titleClassName: "dsv-rowcard-title",
          chevronClassName: "dsv-rowcard-chevron",
          icon,
          title,
          open: expanded,
          expandable: expandedBody.length > 0,
          expandOnRowClick: expandedBody.length > 0,
          onToggle: () => setExpanded((v) => !v),
          collapsedContent: [
            h("span", { className: "dsv-rowcard-separator", "aria-hidden": true }),
            h("span", { className: "dsv-rowcard-summary", "data-error": error || undefined }, summary),
          ],
          children: expandedBody.length > 0 ? h("div", {}, expandedBody) : null,
        }),
      );
    }

    function monoBody(text, error) {
      if (text === null || text === undefined || text === "") return null;
      return h("pre", { className: "dsv-rowcard-body", "data-error": error || undefined }, String(text));
    }

    function callRows(root, depth) {
      if (root === null || root === undefined || typeof root !== "object") return [];
      const rows = [];
      const name = typeof root.name === "string" ? root.name : "tool";
      const settled = root.result !== undefined && root.result !== null;
      const state = !settled ? "running" : root.error !== undefined && root.error !== null ? "error" : "ok";
      const argsRaw = typeof root.argsRaw === "string" ? root.argsRaw : "";
      let resultText = null;
      let isError = false;
      if (settled) {
        if (Array.isArray(root.result.content)) {
          resultText = root.result.content
            .map((item) => (item !== null && typeof item === "object" && item.type === "text" && typeof item.text === "string" ? item.text : JSON.stringify(item)))
            .join("\n");
        } else if (typeof root.result === "string") {
          resultText = root.result;
        }
        isError = root.result.isError === true || (root.error !== undefined && root.error !== null);
      }
      rows.push(
        h(RowCard, {
          key: String(root.callId || name) + ":" + depth + ":" + rows.length,
          state,
          icon: h(PrimIcon, { prim: "IconCodeOutline16", size: 14 }),
          title: name,
          summary: firstLine(argsRaw, 120) || (!settled ? "Running…" : isError ? "Error" : "Completed"),
          error: isError,
          bodies: [monoBody(argsRaw, false), monoBody(resultText, isError)],
        }),
      );
      if (Array.isArray(root.subCalls)) {
        for (const sub of root.subCalls) rows.push(...callRows(sub, depth + 1));
      }
      return rows;
    }

    function ToolCallNode({ data }) {
      return h("div", {}, callRows(data && data.root, 0));
    }

    function CommandNode({ data }) {
      const name = (data && data.name) || (data && data.commandId) || "command";
      const args = data && typeof data.args === "string" ? data.args : "";
      const outcome = data ? data.outcome : undefined;
      const failed = outcome !== null && outcome !== undefined && outcome.kind === "error";
      const state = outcome === null || outcome === undefined ? "running" : failed ? "error" : "ok";
      const outcomeText = outcome !== null && outcome !== undefined && typeof outcome.text === "string" ? outcome.text : "";
      const summary = (outcomeText !== "" && firstLine(outcomeText, 120)) || (failed ? "Failed" : state === "running" ? "Running…" : "Completed");
      return h(RowCard, {
        state,
        icon: h("span", { style: { fontSize: 12, lineHeight: "16px" } }, "⌘"),
        title: "/" + name,
        summary,
        error: failed,
        bodies: [monoBody(args, false), outcomeText !== "" ? monoBody(outcomeText, failed) : null],
      });
    }

    function AssistantBlocks({ blocks, streaming, interrupted }) {
      const list = Array.isArray(blocks) ? blocks : [];
      const last = list.length - 1;
      const rendered = [];
      for (let i = 0; i < list.length; i++) {
        const block = list[i];
        if (block === null || block === undefined) continue;
        if (block.kind === "text") {
          rendered.push(
            P.MarkdownText !== undefined && P.MarkdownText !== null
              ? h(P.MarkdownText, { key: i, text: block.text, streaming, codeLabels: { copyLabel: "Copy", copiedLabel: "Copied" } })
              : h("div", { key: i }, block.text),
          );
        } else if (block.kind === "reasoning") {
          rendered.push(h(ReasoningRow, { key: i, text: block.text, running: streaming && i === last }));
        } else if (block.kind === "image") {
          rendered.push(h("div", { key: i, className: "dsv-hint" }, "🖼"));
        } else if (block.kind === "tool-call") {
          // tool calls render as their own flow nodes
        } else {
          rendered.push(h("pre", { key: i, className: "dsv-rowcard-body" }, JSON.stringify(block, null, 2)));
        }
      }
      if (rendered.length === 0 && !interrupted) return null;
      return h(
        "div",
        { className: "dsv-md-root", "data-streaming": streaming || undefined },
        h(
          "div",
          { className: "dsv-md-body" },
          rendered,
          interrupted ? h("span", { className: "dsv-md-stopped" }, "Stopped") : null,
        ),
      );
    }

    function TurnStatusLine({ startTime }) {
      const [mountedAt] = React.useState(() => Date.now());
      const anchor = startTime || mountedAt;
      const [elapsed, setElapsed] = React.useState(() => Math.max(0, Date.now() - anchor));
      React.useEffect(() => {
        const tick = () => setElapsed(Math.max(0, Date.now() - anchor));
        tick();
        const id = window.setInterval(tick, 1000);
        return () => window.clearInterval(id);
      }, [anchor]);
      return h(
        "div",
        { className: "dsv-turn-status", role: "status", "aria-live": "polite" },
        t("running"),
        elapsed >= 15000 ? h("span", { className: "dsv-turn-status-clock", "aria-hidden": true }, formatClock(elapsed)) : null,
      );
    }

    function FlowNode({ node }) {
      const data = node.data || {};
      switch (node.kind) {
        case "user":
        case "steering":
          return h(UserBubble, { content: data.content, pending: false });
        case "assistant-step":
          return h(AssistantBlocks, {
            blocks: data.blocks,
            streaming: data.status === "running",
            interrupted: data.status === "interrupted",
          });
        case "tool-call":
          return h(ToolCallNode, { data });
        case "command":
        case "command-input":
          return h(CommandNode, { data });
        case "turn-error":
          return h("div", { className: "dsv-turn-error" }, typeof data.message === "string" ? data.message : "Turn failed");
        case "turn-max-tokens":
          return h("div", { className: "dsv-turn-error" }, "Turn stopped by the output-token limit");
        default:
          return null;
      }
    }

    function FallbackTranscript({ useSession, session }) {
      const scrollerRef = React.useRef(null);
      const atBottomRef = React.useRef(true);
      const [, forceTick] = React.useState(0);

      const order = useSession((s) => (s !== null && s.chat !== undefined && s.chat !== null ? s.chat.order : []));
      const nodes = useSession((s) => (s !== null && s.chat !== undefined && s.chat !== null ? s.chat.nodes : null));
      const running = useSession((s) => (s !== null ? s.running === true : false));
      const openState = useSession((s) => (s !== null && s.openState !== undefined && s.openState !== null ? s.openState : "open"));
      const openError = useSession((s) => (s !== null ? s.openError : null));
      const hasMore = useSession((s) => (s !== null ? s.hasMore === true : false));
      const loadingOlder = useSession((s) => (s !== null ? s.loadingOlder === true : false));
      const queue = useSession((s) => (s !== null && Array.isArray(s.queue) ? s.queue : []));
      const timeline = useSession((s) => (s !== null && s.chat !== undefined && s.chat !== null && s.chat.timeline !== undefined ? s.chat.timeline : null));

      let runningStart = null;
      if (timeline !== null && timeline !== undefined && timeline.turns !== undefined) {
        try {
          for (const turn of timeline.turns.values()) {
            if (turn.status === "open" && turn.start !== undefined) runningStart = turn.start.time;
          }
        } catch {}
      }

      const toBottom = React.useCallback(() => {
        const el = scrollerRef.current;
        if (el === null) return;
        el.scrollTop = el.scrollHeight;
        atBottomRef.current = true;
        forceTick((v) => v + 1);
      }, []);

      // Auto-follow ONLY when the flow actually grew (new nodes, run state,
      // queued items) — not on EVERY render. The effect reads scrollHeight
      // (forced layout); with no deps it ran per streaming token batch per
      // pane, a constant reflow storm.
      React.useLayoutEffect(() => {
        if (atBottomRef.current) {
          const el = scrollerRef.current;
          if (el !== null) el.scrollTop = el.scrollHeight;
        }
      }, [order, running, queue.length]);

      const onScroll = () => {
        const el = scrollerRef.current;
        if (el === null) return;
        const next = el.scrollHeight - el.scrollTop - el.clientHeight <= 25;
        if (next !== atBottomRef.current) {
          atBottomRef.current = next;
          forceTick((v) => v + 1);
        }
      };

      const kids = [];
      if (openState === "loading") kids.push(h("div", { className: "dsv-hint", key: "hint" }, t("loadingHistory")));
      if (openState === "error") {
        kids.push(h("div", { className: "dsv-open-error", key: "error" }, t("loadError") + (openError && openError.message ? ": " + openError.message : "")));
      }
      if (hasMore) {
        kids.push(
          h("div", { className: "dsv-older", key: "older" },
            h("button", {
              type: "button",
              disabled: loadingOlder,
              onClick: () => { try { session.loadOlder(); } catch {} },
            }, loadingOlder ? "…" : t("loadOlder"))),
        );
      }
      if (openState === "open") {
        if (order.length === 0) {
          kids.push(h("div", { className: "dsv-hint", key: "empty", style: { alignSelf: "center", padding: "32px 0" } }, t("emptyTranscript")));
        } else {
          for (let i = 0; i < order.length; i++) {
            const key = order[i];
            let node = null;
            try {
              node = nodes !== null && nodes !== undefined ? nodes.get(key) : null;
            } catch {
              node = null;
            }
            if (node === null || node === undefined) continue;
            kids.push(
              h("div", { className: "dsv-flow-item", key, "data-chat-flow-key": key, "data-chat-flow-kind": String(node.kind || "") },
                h(FlowNode, { node })),
            );
          }
        }
      }
      if (running) kids.push(h(TurnStatusLine, { key: "status", startTime: runningStart }));
      let pendingIndex = 0;
      for (const item of queue) {
        if (item === null || item === undefined || item.placement !== "steering") continue;
        pendingIndex += 1;
        kids.push(h(UserBubble, { key: "steer-" + (item.id || pendingIndex), content: item.content, pending: true }));
      }

      return h(
        "div",
        { className: "dsv-chat-root" },
        h("div", { className: "dsv-chat-scroll", ref: scrollerRef, onScroll }, h("div", { className: "dsv-chat-column" }, kids)),
        !atBottomRef.current
          ? h("div", { className: "dsv-to-bottom-slot" },
              h("button", { type: "button", className: "dsv-to-bottom", "aria-label": t("toBottom"), title: t("toBottom"), onClick: toBottom },
                h(PrimIcon, { prim: "IconChevronDownOutline14" })))
          : null,
      );
    }

    function FallbackComposer({ sessionId, session, running }) {
      const [draft, setDraft] = React.useState("");
      const [imageIds, setImageIds] = React.useState([]);
      const inputRef = React.useRef(null);

      /** Upload pasted image files through the conversation service (same
          createDraftImages pipeline the stock composer uses) and keep the
          returned draft ids for the next submit. */
      const conversationService = () => {
        try {
          const scope = sessionsService !== undefined && sessionsService !== null && typeof sessionsService.scope === "function"
            ? sessionsService.scope(sessionId)
            : undefined;
          return scope !== undefined && scope !== null ? scope.get("conversation") : undefined;
        } catch {
          return undefined;
        }
      };
      const uploadPastedFiles = (files) => {
        const conversation = conversationService();
        if (conversation === undefined || conversation === null) return 0;
        // dsh 0.1.5: createDrafts(sessionId, files) registers image drafts
        // (and starts background uploads for files); 0.1.4 exposed the
        // image-only createDraftImages — prefer whichever the service carries
        const ids = [];
        try {
          if (typeof conversation.createDrafts === "function") {
            const drafts = conversation.createDrafts(sessionId, files);
            for (const draft of (drafts !== null && drafts !== undefined ? drafts : [])) {
              if (draft !== null && draft !== undefined && draft.id !== undefined) ids.push(draft.id);
            }
          } else if (typeof conversation.createDraftImages === "function") {
            const attachments = conversation.createDraftImages(files);
            for (const attachment of (attachments !== null && attachments !== undefined ? attachments : [])) {
              if (attachment !== null && attachment !== undefined && attachment.id !== undefined) ids.push(attachment.id);
            }
          } else {
            return 0;
          }
        } catch {
          return 0;
        }
        if (ids.length === 0) return 0;
        setImageIds((prev) => [...prev, ...ids]);
        return ids.length;
      };
      const onPaste = (event) => {
        const data = event.clipboardData;
        const files = data !== null && data !== undefined && data.files !== undefined && data.files !== null
          ? Array.from(data.files).filter((file) => file !== null && file !== undefined && typeof file.type === "string" && file.type.startsWith("image/"))
          : [];
        if (files.length === 0) return;
        if (uploadPastedFiles(files) > 0) event.preventDefault();
      };

      React.useLayoutEffect(() => {
        const el = inputRef.current;
        if (el === null) return;
        el.style.height = "auto";
        const natural = Math.min(el.scrollHeight, 168);
        el.style.height = Math.max(natural, 28) + "px";
      }, [draft]);

      const submit = () => {
        const text = draft.trim();
        // running must NOT gate the submit (see TuiPlainComposer): the "queue"
        // placement below is resolved host-side — a plain send when idle, a
        // queued item when the agent is busy. The old `|| running` refusal
        // made Enter dead exactly while the pane's session was running.
        if (text === "" && imageIds.length === 0) return;
        try {
          let result;
          if (text.startsWith("/") && imageIds.length === 0) {
            result = session.command(text);
          } else {
            let sent = false;
            if (imageIds.length > 0) {
              const conversation = conversationService();
              if (conversation !== undefined && conversation !== null && typeof conversation.sendSession === "function") {
                result = conversation.sendSession(session, text, imageIds, "queue");
                sent = true;
              }
            }
            if (!sent) result = session.prompt([{ type: "text", text }], "queue");
          }
          if (result !== undefined && result !== null && typeof result.then === "function") result.catch(() => {});
          setDraft("");
          setImageIds([]);
        } catch {}
      };

      const onKeyDown = (event) => {
        if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
          event.preventDefault();
          submit();
        }
      };

      return h(
        "div",
        { className: "dsv-composer" },
        h(
          "div",
          { className: "dsv-composer-card" },
          h("textarea", {
            ref: inputRef,
            className: "dsv-composer-text",
            rows: 1,
            value: draft,
            placeholder: t("composerPlaceholder"),
            "aria-label": t("composerPlaceholder"),
            onChange: (event) => setDraft(event.target.value),
            onKeyDown,
            onPaste,
          }),
          h(
            "div",
            { className: "dsv-composer-row" },
            h("div", { className: "dsv-composer-hint" },
              imageIds.length > 0 ? imageIds.length + " 🖼 · Enter ↵" : "Enter ↵"),
            h(
              "div",
              { className: "dsv-composer-trailing" },
              // stock primaryStops rule: Stop only for an empty draft while
              // running; a non-empty draft keeps a (queue-)send button
              (running && draft.trim() === "" && imageIds.length === 0)
                ? h("button", {
                    type: "button",
                    className: "dsv-send stop",
                    title: t("stop"),
                    "aria-label": t("stop"),
                    onClick: () => { try { session.cancel(); } catch {} },
                  }, h(PrimIcon, { prim: "IconStopFill16" }))
                : h("button", {
                    type: "button",
                    className: "dsv-send",
                    disabled: draft.trim() === "" && imageIds.length === 0,
                    title: t("send"),
                    "aria-label": t("send"),
                    onClick: submit,
                  }, h(PrimIcon, { prim: "IconSendOutline14" })),
            ),
          ),
        ),
      );
    }

    // ---------------------------------------------------------------------
    // pane assembly
    // ---------------------------------------------------------------------

    function ChatPane({ sessionId, session, narrow, summary, composerMode, onToggleComposerMode, toggleNode }) {
      const useSession = React.useMemo(() => makeUseSession(session), [session]);
      const running = useSession((s) => (s !== null ? s.running === true : false));
      // Pane resources ride the React MOUNT: retain on mount, release on
      // unmount. Together with treeStore.commit's departed-leaf sweep this
      // covers EVERY leaf mutation path (✕, sidebar click-to-load, closeFocused,
      // movePane) — the old cleanup list lived only in the ✕ handler, so a
      // sidebar click leaked a retained SessionReference, an editor guard with
      // five document capture listeners, a typing subscription and the image
      // intake, and every stale guard then ran on every keystroke app-wide.
      React.useEffect(() => {
        retainPaneSession(sessionId);
        return () => { releasePaneSession(sessionId); };
      }, [sessionId]);
      // Pending user interactions (ask_user_question / plan-review, approvals)
      // come from the ROOT standard hook `useSessionStatus` — the same source the
      // stock ConversationRoot reads — because the 0.2.x UiSession service has
      // NO `pendingInteractions` property (the old read silently returned
      // nothing, so in-pane question/approval cards never appeared). The legacy
      // uiSession source remains only as the 0.1.x fallback. A root hook can only
      // be called from a component, so RootPendingProbe (rendered below) feeds
      // the value into a module store; this pane's hook list stays fixed.
      const rootFaces = useRootStandard();
      const useSessionStatus = rootFaces !== null && rootFaces !== undefined && typeof rootFaces.useSessionStatus === "function"
        ? rootFaces.useSessionStatus
        : null;
      const legacyPending = useLegacySessionPendingInteraction((snapshot) =>
        snapshot === null || snapshot === undefined || typeof snapshot.get !== "function"
          ? undefined
          : snapshot.get(sessionId),
      );
      const rootPending = useRootPendingInteraction(sessionId);
      const pendingInteraction = useSessionStatus !== null ? rootPending : legacyPending;
      // the native re-hosting bundle (kit, inject faces, hook factories) is
      // built once per (sessionId, session, root faces) — identities stay
      // stable. On 0.2.0 the session faces only exist once the retained
      // SessionReference has opened, so the build waits for it instead of
      // freezing an empty kit; the ROOT faces arrive on this plugin's own
      // `shell.overlay` entry, so subscribing here lets a pane that was opened
      // before the root roster settled pick them up without a remount.
      const bindingReady = useSessionBindingReady(sessionId);
      // "Not yet" vs "gone": while the bounded retain retries are still armed,
      // a pane without a session face shows the loading hint, NOT "Session
      // ended" (the 1.6.0 regression: the first retain raced the host catalog
      // and the pane settled into the ended state permanently).
      const faceStatus = useSessionFaceStatus(sessionId);
      const prepared = React.useMemo(
        () => (session === undefined || session === null || !bindingReady ? null : prepareNative(sessionId, session, rootFaces)),
        [sessionId, session, bindingReady, rootFaces],
      );

      React.useEffect(() => {
        if (session === undefined || session === null) return;
        // runtime-internal staging bridge: history window + live events
        try {
          const result = session.open();
          if (result !== undefined && result !== null && typeof result.catch === "function") result.catch(() => {});
        } catch {}
      }, [session]);

      // Session-window liveness. `openState` is the host's own view of this
      // session's history/stream window (`cold` | `loading` | `open` | `error`).
      // A pane that ends up NOT open is frozen at whatever it last painted: the
      // host keeps producing output, but the pane's window never follows and
      // nothing in the pane ever retries (the stock page remounts on selection;
      // a warm-held pane does not). Re-arm `open()` with backoff, and publish
      // the state so the pane header can offer the ⟳ reload control.
      const openState = useSession((snapshot) => (snapshot !== null && snapshot !== undefined ? snapshot.openState : undefined));
      const openError = useSession((snapshot) => {
        if (snapshot === null || snapshot === undefined) return null;
        const failure = snapshot.openError;
        if (failure === null || failure === undefined) return null;
        return typeof failure.message === "string" ? failure.message : String(failure);
      });
      React.useEffect(() => {
        notePaneSessionState(sessionId, openState, openError);
      }, [sessionId, openState, openError]);
      React.useEffect(() => {
        if (session === undefined || session === null) return undefined;
        if (typeof session.open !== "function") return undefined;
        if (openState === "open") return undefined;
        // Bounded: a session that is genuinely gone (or a host without the
        // window API) must not spin. The ⟳ button stays available either way.
        let cancelled = false;
        let attempt = 0;
        let timer = 0;
        const retry = () => {
          if (cancelled) return;
          attempt += 1;
          try {
            const result = session.open();
            if (result !== undefined && result !== null && typeof result.catch === "function") result.catch(() => {});
          } catch {}
          if (attempt < PANE_OPEN_RETRY_LIMIT) timer = window.setTimeout(retry, 900 * attempt);
        };
        timer = window.setTimeout(retry, openState === "error" ? 500 : 1400);
        return () => {
          cancelled = true;
          if (timer !== 0) { try { window.clearTimeout(timer); } catch {} }
        };
      }, [session, openState]);

      if (session === undefined || session === null) {
        const stillRetrying = faceStatus !== undefined && faceStatus !== null
          && faceStatus.exhausted !== true && faceStatus.face === undefined;
        return h("div", { style: { flex: 1, minHeight: 0, display: "flex", alignItems: "center", justifyContent: "center" } },
          h("div", { className: "dsv-hint" }, t(stillRetrying === true ? "loadingHistory" : "sessionEnded")));
      }
      // Waiting for the retained SessionReference to open (bounded by
      // SESSION_BINDING_GRACE_MS). Hold the frame with a hint for that one
      // render — the native components below dereference the prepared bundle.
      if (prepared === null) {
        return h("div", { style: { flex: 1, minHeight: 0, display: "flex", alignItems: "center", justifyContent: "center" } },
          h("div", { className: "dsv-hint" }, t("loadingHistory")));
      }
      // TUI mode strips the stock session header entirely (breadcrumb, view
      // tabs, actions) — only the plugin's own pane header remains. Otherwise:
      // slim header for narrow panes, full stock header for wide ones.
      const header = composerMode === "tui"
        ? null
        : (narrow === true
          ? h(SlimHeader, { prepared, summary, sessionId })
          : h(NativeHeader, { prepared }));

      const transcript = h(NativeViewArea, {
        prepared,
        session,
        fallback: h(FallbackTranscript, { useSession, session }),
      });
      const composerBar = h(NativeComposer, {
        prepared,
        session,
        sessionId,
        fallback: h(FallbackComposer, { sessionId, session, running }),
      });
      // conversation.composer chain: entries such as the ask_user question
      // editor, approval prompts, and plan reviews TAKE OVER the composer
      // while they match. Stock semantics: every chain entry receives the SAME
      // owner props and the first entry whose `select()` returns non-null owns
      // the composer — `pendingInteraction` (this pane's Session, from
      // uiSession) is the carrier they all read, so it must ride the props.
      // The stock page renders this chain with the bar as fallback.
      let composer = composerBar;
      const chainOwner = { sessionId, session, pendingInteraction };
      const chainEntries = capturedEntries("conversation.composer");
      // Static slot-level injected props for the chain declaration, plus the
      // entry inject face per elected entry — the stock renderer merges
      // kit -> entry inject -> slot inject -> store -> owner, and entries like
      // ui-user-questions declare their face as an entry inject with
      // `keyedHooks: { questionCard }` (=> `useQuestionCard`). Without the
      // entry inject the elected QuestionFlow throws
      // "useQuestionCard is not a function" and the turn stays pending.
      const chainSlotProps = cachedSlotInject(slotInjectFaceOf("conversation.composer")).props;
      const chainDebug = {
        sessionId,
        entries: chainEntries.length,
        pendingKind: pendingInteraction === null || pendingInteraction === undefined
          ? null
          : String(pendingInteraction.kind ?? pendingInteraction.constructor?.name ?? typeof pendingInteraction),
        elected: null,
        electionError: null,
        store: false,
        inject: false,
      };
      composerChainDebug.last = chainDebug;
      const elected = electComposerChain(chainEntries, chainOwner, chainDebug);
      if (elected !== null) {
        const parts = elected.parts;
        const matched = elected.matched;
        const chainT = entryTranslate(elected.entry);
        // Entry-declared stores ride the SAME per-entry kit share the stock
        // renderer builds (standardKit: useStore + actions). Without it the
        // question composer's QuestionFlow throws "useStore is not a function"
        // and the pane falls back to the plain InputBar — the card never shows.
        const storeProps = entryStoreProps(parts, sessionId, prepared.scopeKey);
        const injectFace = prepared.renderers.entryInjectProps(parts);
        chainDebug.elected = String(parts.options?.id ?? parts.options?.key ?? parts.component?.name ?? "entry");
        chainDebug.store = typeof storeProps.useStore === "function";
        chainDebug.inject = injectFace !== undefined && injectFace !== null && Object.keys(injectFace).length > 0;
        const props = composerChainProps(
          prepared.kit,
          injectFace,
          chainSlotProps,
          storeProps,
          chainOwner,
          matched,
          chainT !== undefined ? chainT : prepared.kit.t,
          prepared.renderers,
        );
        composer = h(PaneBoundary, { fallback: composerBar, slotKey: "conversation.composer" }, h(parts.component, props));
      }
      // TUI mode: a terminal-grade single line. A matching chain entry
      // (question / approval / plan review) still takes precedence over it.
      const composerNode = composer !== composerBar
        ? composer
        : (composerMode === "tui"
          ? (prepared.composer !== null && prepared.composer !== undefined
              ? h(TuiMachineComposer, { prepared, running, toggle: toggleNode, useSession })
              : h(TuiPlainComposer, { sessionId, session, running, toggle: toggleNode, useSession }))
          : composerBar);
      // Last-resort Enter for the re-hosted native editor. Its Enter is run by
      // a keymap registered on the SHARED per-session Lexical editor — the
      // hidden stock page registers the same keymap for the same session, and
      // whoever owns the editor root at that moment decides. Whenever the
      // keymap does not run (root re-pointed behind the pane's back, the
      // registration disposed with the stock composer, a keymap of another
      // generation answering for this editor), Lexical just inserts a
      // paragraph: the draft stays put, nothing is sent, and no toast says so.
      // The stock keymap preventDefaults the key in every branch that consumed
      // it, so a plain Enter that reaches this pane's React tree unconsumed is
      // by definition a dead submit — run it through the pane's own input
      // machine. Gated on a non-empty draft so it can never fire blind, and
      // scoped to the native editor so the TUI line and the fallback card keep
      // their own handlers.
      const onComposerKeyDown = (event) => {
        if (event.key !== "Enter" || event.shiftKey === true || event.altKey === true
            || event.ctrlKey === true || event.metaKey === true) return;
        const native = event.nativeEvent;
        if (native !== undefined && native !== null && (native.isComposing === true || native.keyCode === 229)) return;
        if (event.defaultPrevented === true) return; // the stock keymap owns it
        const target = event.target;
        if (target === null || target === undefined || typeof target.closest !== "function") return;
        const editorEl = target.closest("[data-composer-input]");
        if (editorEl === null) return; // TUI line / fallback card submit themselves
        // Only when the editor's root really is this div. A root that was just
        // re-claimed can lag the visible text, and sending a half-typed draft
        // would be worse than sending nothing — the guard repairs the root and
        // the next Enter works.
        const editor = editorEl.__lexicalEditor;
        if (editor === undefined || editor === null || typeof editor.getRootElement !== "function") return;
        if (editor.getRootElement() !== editorEl) {
          // Orphaned host: repair the ownership and REQUIRE the next Enter. The
          // keystroke that triggered the repair was never in the Lexical model,
          // and the repair rebuilds the DOM from that model — submitting now
          // would send a stale draft.
          const guard = paneEditorGuards.get(sessionId);
          if (guard !== undefined && guard !== null && typeof guard.repair === "function") {
            try { guard.repair(); } catch {}
          }
          return;
        }
        if (composer !== composerBar) return; // a question / approval card owns the composer
        const machine = prepared.composer;
        if (machine === null || machine === undefined) return;
        const snapshot = typeof machine.readInput === "function" ? machine.readInput() : null;
        const draft = snapshot !== null && snapshot !== undefined && typeof snapshot.draft === "string" ? snapshot.draft : "";
        if (draft.trim() === "") return;
        event.preventDefault();
        try { machine.inputActions.submit(); } catch {}
      };
      // ---- hero row: the agent-preset ("模式") chooser --------------------
      // The agent-preset seat lives in ConversationRoot's hero row
      // (`heroWorkspaceRow`, ui-conversation), and a pane NEVER renders that
      // component: a pane hosts the chat VIEW (ui-chat's transcript), the
      // composer bar and the session header — not the ConversationRoot that owns
      // the hero. On a blank session the stock page therefore offers
      // "标准模式 / PTC 模式 / Creator 模式 / 极简模式" next to the workspace
      // chip while every pane offered nothing, and this seat is the ONLY
      // chooser that exists (the header label is read-only — its own hint reads
      // "本会话运行的 Agent 预设，开始时即固定"), so split view could never
      // start a session in a non-default preset.
      //
      // `blank`/`awaitingFirstTurn`/`promptAttempted`/`running` are the SAME
      // session-face fields ui-conversation folds into `conversationPhase()`:
      //   phase === "blank"  ⟺  (blank || awaitingFirstTurn) && !running &&
      //                          !promptAttempted   (&& activeTargets.size === 0)
      // and the stock hero shows while `shellPhase === "blank"`. The sessions
      // LIST entry's own `blank` field is NOT usable here — it reads true for
      // long-lived conversations too, which put a preset chooser on panes whose
      // stock page shows no hero at all.
      const heroBlank = session !== undefined && session !== null
        && (session.blank === true || session.awaitingFirstTurn === true)
        && session.running !== true
        && session.promptAttempted !== true;
      const heroSeat = heroBlank
        ? prepared.renderers.renderSlot("conversation.hero.agentPreset", {}, undefined)
        : null;
      const heroRow = heroSeat !== null && heroSeat !== undefined
        ? h("div", { className: "dsv-hero-row", "data-dsv-hero": "" }, heroSeat)
        : null;
      return h(
        "div",
        { style: { flex: 1, minHeight: 0, display: "flex", flexDirection: "column" }, onKeyDown: onComposerKeyDown },
        // Root-hook probe: subscribes this pane's session to the harvested
        // `useSessionStatus` and publishes the pending interaction for the
        // composer chain above. A separate component so ChatPane's own hook
        // list never changes when the root source appears/disappears.
        useSessionStatus !== null ? h(RootPendingProbe, { useSessionStatus, sessionId }) : null,
        header,
        transcript,
        heroRow,
        composerNode,
      );
    }

    // ---------------------------------------------------------------------
//#endregion src/client/pane-renderers.js

//#region src/client/pane-frame.js
    // pane frame with drop zones
    // ---------------------------------------------------------------------

    /** True while an OS file/image drag hovers the pane (Explorer, browser
        drags). Session drags ride text/plain instead. */
    function isFileDrag(event) {
      const types = event.dataTransfer !== undefined && event.dataTransfer !== null ? event.dataTransfer.types : null;
      if (types === null || types === undefined) return false;
      try {
        for (let i = 0; i < types.length; i++) {
          if (types[i] === "Files") return true;
        }
      } catch {}
      return false;
    }

    /** Image files out of a DataTransfer / clipboard payload. */
    function imageFilesOf(data) {
      if (data === null || data === undefined || data.files === undefined || data.files === null) return [];
      return Array.from(data.files).filter((file) => file !== null && file !== undefined && typeof file.type === "string" && file.type.startsWith("image/"));
    }

    function zoneFor(rect, x, y) {
      const w = rect.width;
      const hh = rect.height;
      const dx = x - rect.left;
      const dy = y - rect.top;
      const edge = Math.max(48, Math.min(w, hh) * 0.28);
      const left = dx < edge;
      const right = dx > w - edge;
      const top = dy < edge;
      const bottom = dy > hh - edge;
      if (left && !right) return { dir: "h", side: "before", label: "dropSplitLeft", zone: { dir: "h", side: "before" } };
      if (right && !left) return { dir: "h", side: "after", label: "dropSplitRight", zone: { dir: "h", side: "after" } };
      if (top && !bottom) return { dir: "v", side: "before", label: "dropSplitTop", zone: { dir: "v", side: "before" } };
      if (bottom && !top) return { dir: "v", side: "after", label: "dropSplitBottom", zone: { dir: "v", side: "after" } };
      return { dir: null, side: null, label: "dropMove", zone: null };
    }

    function ghostStyle(zone) {
      if (zone === null || zone.dir === null) return { left: 4, top: 4, right: 4, bottom: 4 };
      if (zone.dir === "h") {
        return zone.side === "before" ? { left: 4, top: 4, bottom: 4, width: "50%" } : { right: 4, top: 4, bottom: 4, width: "50%" };
      }
      return zone.side === "before" ? { top: 4, left: 4, right: 4, height: "50%" } : { bottom: 4, left: 4, right: 4, height: "50%" };
    }

    function PaneFrame({ sessionId, session, summary, focused, chrome, onFocus, onClose, pickerFor, floating, standalone, appWindow, appWindowMaximized }) {
      const runtime = useRuntime();
      const performanceMode = runtime.performance === true;
      const maximized = runtime.maximized === sessionId;
      const [renaming, setRenaming] = React.useState(false);
      const [renameDraft, setRenameDraft] = React.useState("");
      const [zone, setZone] = React.useState(null);
      const [invalidDrop, setInvalidDrop] = React.useState(false);
      const frameRef = React.useRef(null);
      const headerRef = React.useRef(null);
      const running = summary ? summary.running === true : false;
      const title = summary ? summary.displayTitle || summary.title || sessionId : sessionId;
      const cwd = summary ? basenameOf(summary.cwd) : "";
      const sessions = useSessionsList();
      // pane geometry: narrow panes get the slim header; short panes
      // (vertically split) default to the TUI composer. Hysteresis keeps the
      // composer mode from flip-flopping while a divider is dragged.
      const [paneSize, setPaneSize] = React.useState({ w: 0, h: 0 });
      const shortRef = React.useRef(false);
      React.useEffect(() => {
        const el = frameRef.current;
        if (el === null || typeof ResizeObserver !== "function") return undefined;
        // 0.12.0: commit the pane box at most once per resize gesture. Each
        // commit re-renders the pane (header + re-hosted native conversation)
        // and re-runs the composer measurement; doing that for every live
        // window-resize frame is what made resizing feel janky even in
        // performance mode. The box is held while the layout is busy and read
        // once when the gesture settles.
        let pending = null;
        let raf = 0;
        const apply = () => {
          raf = 0;
          if (pending === null) return;
          const next = pending;
          pending = null;
          shortRef.current = next.h < 280 ? true : next.h > 340 ? false : shortRef.current;
          setPaneSize((prev) => (prev.w === next.w && prev.h === next.h ? prev : { w: next.w, h: next.h }));
        };
        const schedule = () => {
          if (raf !== 0) return;
          raf = window.requestAnimationFrame(apply);
        };
        const observer = new ResizeObserver((entries) => {
          if (inLiveReflow(el)) return;
          for (const entry of entries) {
            const w = Math.round(entry.contentRect.width);
            const h = Math.round(entry.contentRect.height);
            // A warm-hidden canvas (display:none) reports a zero box; keep the
            // last real geometry so restoring it needs no header/composer churn.
            if (w < 2 || h < 2) continue;
            pending = { w, h };
          }
          if (layoutBusy()) return;
          schedule();
        });
        const offSettle = onLayoutSettle(() => {
          try {
            const rect = el.getBoundingClientRect();
            if (rect.width <= 2 || rect.height <= 2) return;
            pending = { w: Math.round(rect.width), h: Math.round(rect.height) };
          } catch { return; }
          apply();
        });
        observer.observe(el);
        return () => {
          offSettle();
          if (raf !== 0) {
            try { window.cancelAnimationFrame(raf); } catch {}
            raf = 0;
          }
          observer.disconnect();
        };
      }, []);
      const narrow = paneSize.w > 0 && paneSize.w < 560;
      // Below this width the header actions no longer fit beside the title:
      // collapse them into one ⋯ button that opens a menu. The threshold moved
      // 320 → 360 when the ⟳ reload control joined the row (seven buttons now),
      // so a pane at 320–360px keeps a readable title instead of a squeezed one.
      const compactHeader = paneSize.w > 0 && paneSize.w < 360;
      const [menuOpen, setMenuOpen] = React.useState(false);
      React.useEffect(() => {
        if (!menuOpen) return undefined;
        const onDown = (event) => {
          const target = event.target;
          if (target !== null && target !== undefined && typeof target.closest === "function"
              && target.closest(".dsv-pane-menu, .dsv-pane-menu-btn") !== null) return;
          setMenuOpen(false);
        };
        document.addEventListener("pointerdown", onDown, true);
        return () => document.removeEventListener("pointerdown", onDown, true);
      }, [menuOpen]);
      React.useEffect(() => {
        if (!compactHeader) setMenuOpen(false);
      }, [compactHeader]);
      const shortPane = paneSize.h === 0 ? false : shortRef.current;
      // Hard reload of THIS pane: see forceReloadPane(). The epoch remounts the
      // pane body, so every captured face is rebuilt and the session's window is
      // reopened — the manual escape hatch for a pane that stopped following its
      // session while the host kept producing output.
      const reloadEpoch = usePaneReloadEpoch(sessionId);
      // Host-reported session window state: when it is not "open" this pane
      // cannot follow the conversation, so the header shows the recovery hint
      // instead of silently freezing (see ChatPane's openState effect).
      const sessionState = usePaneSessionState(sessionId);
      // Only the host's explicit FAILURE state earns the warning: `cold` and
      // `loading` are normal during a mount and would flash an amber badge on
      // every pane open.
      const sessionStale = sessionState !== null && sessionState !== undefined
        && sessionState.openState === "error";
      // explicit mode lives in the module store so the Alt+T chord can
      // toggle the focused pane from the window keydown path; subscribing
      // re-renders this pane only when some pane's mode changes
      const [, bumpModeVersion] = React.useState(0);
      React.useEffect(() => composerModeStore.subscribe(() => bumpModeVersion((v) => v + 1)), []);
      const explicitMode = composerModeStore.getExplicit(sessionId);
      const composerMode = explicitMode !== null ? explicitMode : (shortPane ? "tui" : "full");
      composerModeStore.registerEffective(sessionId, composerMode);
      const toggleComposerMode = () => composerModeStore.toggle(sessionId);
      // the pinned toggle's right edge AND the dock text area both track the
      // LIVE chat box (composer card / TUI line) — measured from the DOM
      // rather than assumed from pane width, so both stay glued to the
      // input's real geometry whatever the bar resolves to. The box rides
      // the pane as CSS vars so deep children (dock row) inherit it.
      const [cardBox, setCardBox] = React.useState(null);
      // the composer card's own typography, mirrored onto the TUI line so
      // Alt+T swaps the input without changing the reader's type scale. The
      // stock card sets font-size/line-height from --dsh-content-font-*; the
      // bare pane is 16px/normal by inheritance, which made the terminal line
      // visibly larger and off the chat's baseline. Held in a ref as well:
      // in TUI mode the native card is unmounted, so the last measured values
      // must survive the swap.
      const [cardFont, setCardFont] = React.useState(null);
      const cardFontRef = React.useRef(null);
      const learnedFull = React.useRef(false);
      // frame width the learned box belongs to — a box measured for another
      // frame width cannot be reused (see the invalidation in measure())
      const learnedAtWidth = React.useRef(-1);
      React.useEffect(() => {
        const frame = frameRef.current;
        if (frame === null || typeof ResizeObserver !== "function") return;
        // TUI mode mounts no native card to measure (the learned box survives
        // in refs across this effect's re-runs), so install no observers at
        // all: streaming commits would otherwise schedule a full measure pass
        // on every token batch for nothing.
        if (composerMode === "tui") return;
        let raf = 0;
        let lastMeasureAt = 0;
        const measure = () => {
          // Visibility + rate gates FIRST: this observer fires on every React
          // commit while a pane streams. A hidden window has nothing to measure,
          // and passes are capped to ~12/s per pane so a streaming burst cannot
          // turn layout reads into per-commit work (S4).
          if (typeof document.visibilityState === "string" && document.visibilityState === "hidden") return;
          // A live resized window changes the box on every frame; measure once
          // when the gesture settles instead (see onLayoutSettle below).
          if (layoutBusy()) return;
          const now = Date.now();
          if (now - lastMeasureAt < 80) return;
          lastMeasureAt = now;
          // Cheap gate FIRST: no composer card markers in the frame at all
          // (takeover cards, transient unmounts) → nothing to re-mark or
          // measure, and no forced layout below. This observer fires on every
          // React commit while a pane streams, so the single querySelector
          // here is the only steady-state cost.
          if (frame.querySelector("[data-composer-card], [data-dsv-composer-card]") === null) return;
          // pick the widest VISIBLE composer box: transient or hidden seats
          // can precede the real card in document order with a zero rect,
          // and a stale mount-time measure never self-corrects on a quiet
          // pane — so re-derive from live DOM on every trigger
          // The pane's card carries BOTH markers. The rename used to REMOVE
          // `data-composer-card`, to opt panes out of the vision toolkit's
          // document-level paste hijack — but that hijack also requires the
          // paste target to be an HTMLTextAreaElement, and the 0.1.5 composer
          // is a Lexical contenteditable, so the opt-out stopped protecting
          // anything while the missing attribute kept silently breaking every
          // core consumer that keys on it:
          //   - input-trigger's `closest("[data-composer-card]")` keep-open
          //     guard went falsy, so any pointerdown inside a pane's own
          //     composer closed its / or @ menu;
          //   - the model-selector and message-feedback toasts lost their card
          //     anchor and fell back to the default placement.
          // Publishing the original marker as well restores every consumer
          // that resolves the card from a node INSIDE the pane (nearest
          // ancestor), and consumers that learned the renamed one keep
          // working. A consumer that still does a document-wide
          // `querySelector("[data-composer-card]")` keeps picking the stock
          // page's card, because that one comes first in document order — that
          // is a core-side defect this plugin cannot fix from here.
          for (const node of frame.querySelectorAll("[data-composer-card]")) {
            node.setAttribute("data-dsv-composer-card", "");
          }
          // ONE geometry source: the real full-mode card (must contain the
          // live editor). dsh 0.1.5 renders that editor as a Lexical
          // contenteditable (`[data-composer-input]`) — the stock InputBar
          // only falls back to a <textarea> — so a textarea-only probe never
          // finds the card, `--dsv-card-w` stays unset, and every derived
          // width (queue strip, dock row, TUI line) falls back to full pane
          // width. Once learned, the TUI line never overwrites it — the TUI
          // line lives in a different container, so measuring it would move
          // the toggle on every Alt+T. The learned box is also published as
          // CSS vars for the TUI line and the dock row.
          const hasEditor = (node) => node.querySelector("textarea") !== null || node.querySelector("[data-composer-input]") !== null;
          let best = null;
          let bestNode = null;
          const nodes = frame.querySelectorAll("[data-dsv-composer-card]");
          for (const node of nodes) {
            if (!hasEditor(node)) continue;
            const rect = node.getBoundingClientRect();
            if (rect.width < 80 || rect.height < 12) continue;
            if (best === null || rect.width > best.width) {
              best = rect;
              bestNode = node;
            }
          }
          // The frame's own width keys the learned box: a box measured at a
          // different width cannot be reused (the invalidation below).
          const frameWidth = Math.round(frame.getBoundingClientRect().width);
          if (best !== null) {
            learnedFull.current = true;
            learnedAtWidth.current = frameWidth;
            // mirror the card's OWN typography (the stock card declares
            // font-size: var(--dsh-content-font-size) and the matching line
            // height); a bare pane would otherwise hand the TUI line 16px
            const cardStyle = window.getComputedStyle(bestNode);
            const fontSize = cardStyle.fontSize !== "" ? cardStyle.fontSize : "14px";
            const lineHeight = cardStyle.lineHeight !== "" && cardStyle.lineHeight !== "normal" ? cardStyle.lineHeight : "24px";
            const font = { fontSize, lineHeight };
            const previousFont = cardFontRef.current;
            if (previousFont === null || previousFont.fontSize !== font.fontSize || previousFont.lineHeight !== font.lineHeight) {
              cardFontRef.current = font;
              setCardFont(font);
            }
          } else if (learnedFull.current === true && learnedAtWidth.current === frameWidth) {
            return; // keep the learned full-mode box through TUI sessions
          } else {
            // No full-mode card to measure. The TUI line's own box is NOT a
            // substitute: `.dsv-tui-block` is laid out BY the vars this function
            // publishes, so measuring it feeds the published geometry back into
            // itself and freezes whatever the line happened to be at that
            // instant. A short pane mounts straight into TUI (`composerMode`
            // "tui" below the height threshold) and never sees a card, so it
            // baked its own fallback box in as the card box; the same freeze
            // kept a pre-resize box after the frame changed width, leaving the
            // line pinned to the left of a wider/narrower pane while the card
            // above it stayed centred.
            //
            // Drop the box instead (idempotent — React bails out on an equal
            // state): the vars go unpublished and the CSS fallback lays the
            // line out centred at the card's own width. The next full-mode
            // render re-learns the real box.
            learnedFull.current = false;
            learnedAtWidth.current = -1;
            setCardBox(null);
            return;
          }
          if (best === null) return;
          const frameRect = frame.getBoundingClientRect();
          const left = Math.max(0, Math.round(best.left - frameRect.left));
          const right = Math.max(left, Math.round(best.right - frameRect.left));
          const rightDist = Math.max(0, Math.round(frameRect.right - best.right));
          const bottomDist = Math.max(0, Math.round(frameRect.bottom - best.bottom));
          setCardBox((prev) => (prev !== null && prev.left === left && prev.right === right && prev.bottomDist === bottomDist ? prev : { left, right, rightDist, bottomDist }));
        };
        const schedule = () => {
          if (inLiveReflow(frame)) return;
          if (raf === 0) raf = requestAnimationFrame(() => { raf = 0; measure(); });
        };
        const observer = new ResizeObserver(schedule);
        observer.observe(frame);
        // Perf mode: the pane subtree mutates on EVERY streaming token, and a
        // subtree MutationObserver here used to re-measure geometry (forced
        // layout) for each one. Keep resize-driven measuring + a slow poll.
        const mutation = !performanceMode && typeof MutationObserver === "function" ? new MutationObserver(schedule) : null;
        if (mutation !== null) mutation.observe(frame, { childList: true, subtree: true });
        const perfTimer = performanceMode ? window.setInterval(schedule, 1500) : 0;
        // One measure after a window resize / divider drag settles: the effect
        // stays mounted across width changes (no per-frame teardown), and the
        // learned card box is refreshed from the final geometry.
        const offSettle = onLayoutSettle(schedule);
        schedule();
        return () => {
          offSettle();
          if (raf !== 0) cancelAnimationFrame(raf);
          observer.disconnect();
          if (mutation !== null) mutation.disconnect();
          if (perfTimer !== 0) window.clearInterval(perfTimer);
        };
        // No paneSize dependency: the observer + settle listener re-measure; the
        // old dependency re-created every observer on each resize frame.
      }, [composerMode, performanceMode]);
      // a composer is never narrower than this — narrower "boxes" are
      // transient seats, not the real input; fall back to stock geometry
      const cardBoxSane = cardBox !== null && cardBox.right - cardBox.left >= 160;
      // ---- composer-mode toggle placement --------------------------------
      // The toggle must never share pixels with the composer's own controls.
      // Its home is the band between the card's bottom edge and the pane's
      // bottom edge (the stock stats row), where it is centred: a 26px button
      // needs 26 + 2px margins = 30px of band. A pane whose composer is FLUSH
      // with its bottom edge — a vertically split pane — has no such band,
      // and clamping `bottom` to 2px anyway parked the 26px button straight
      // on top of the stock send key. Two fallbacks, in order:
      //   gutter — right of the card's right border, i.e. OUTSIDE the card,
      //            so nothing inside the card can be covered (needs 28px);
      //   header — the pane chrome row (⬎ / ⬏ / ✕), which only exists for
      //            split panes. A lone pane (chrome === false) always keeps
      //            the stock stats band, so the header branch implies one.
      const MODE_BTN = 26;
      const MODE_GAP = 2;
      const bandFits = cardBoxSane && cardBox.bottomDist >= MODE_BTN + MODE_GAP * 2;
      const gutterFits = cardBoxSane && cardBox.rightDist >= MODE_BTN + MODE_GAP * 2;
      const tight = cardBoxSane && !bandFits && !gutterFits;
      // Historical corner anchor (2px inset so the toggle reads as attached to
      // the card's right border, centred in the band). Measured layouts put
      // the band at 30-53px, so this stays the normal path; it is also the
      // last resort for a lone pane, which has no header to dock into.
      const cornerRight = cardBoxSane ? Math.max(10, cardBox.rightDist + MODE_GAP) : 18;
      const cornerBottom = cardBoxSane ? Math.max(MODE_GAP, Math.round((cardBox.bottomDist - MODE_BTN) / 2)) : 4;
      // Only the GUTTER case moves the toggle off the historical corner: the
      // header branch renders it in the header instead, the band branch is the
      // corner, and an unmeasured card (cardBoxSane false) keeps the blind
      // corner rather than snapping to the pane's very edge. `tight` already
      // implies !bandFits && !gutterFits, so testing gutterFits alone is exact.
      const modeBtnInHeader = tight && chrome !== false;
      const modeBtnRight = cardBoxSane && gutterFits ? MODE_GAP : cornerRight;
      const modeBtnBottom = cardBoxSane && gutterFits ? MODE_GAP : cornerBottom;
      // in TUI mode the toggle is an INLINE flex child of the TUI line —
      // structural placement can never overlap the send key, and both stay
      // in the same band at the same size
      const modeBtnNode = chrome !== false ? h("button", {
        type: "button",
        className: "dsv-mode-btn inline",
        title: "TUI composer (Alt+T)",
        "aria-label": "TUI composer (Alt+T)",
        onMouseDown: (event) => event.stopPropagation(),
        onClick: (event) => {
          event.stopPropagation();
          toggleComposerMode();
        },
      }, h(ComposerModeIcon, { tui: composerMode === "tui" })) : null;

      const knownId = (id) => {
        if (typeof id !== "string" || id === "") return false;
        if (sessions !== null && sessions !== undefined && Array.isArray(sessions.ids)) return sessions.ids.indexOf(id) !== -1;
        return false;
      };
      const externalSessionDrag = (event) => {
        if (dragPayload !== null) return false;
        // Only drags that PROVABLY carry a sidebar conversation are claimed:
        // the plugin's dragstart capture (registerDragBridge) stamps
        // MIME_SESSION on the stock row drag. Plain text/plain drags (selected
        // chat text, links, text from another app) are never preventDefault'ed —
        // the old over-broad text/plain claim swallowed stock drops (S6).
        const types = event.dataTransfer ? event.dataTransfer.types : null;
        if (types === null || types === undefined) return false;
        try {
          return Array.prototype.indexOf.call(types, MIME_SESSION) !== -1;
        } catch {
          return false;
        }
      };

      const onDragOver = (event) => {
        if (dragPayload === null && isFileDrag(event)) {
          // image/file drags belong to the composer pipeline, not pane splitting
          event.preventDefault();
          try { event.dataTransfer.dropEffect = "copy"; } catch {}
          return;
        }
        const sourceId = dragPayload !== null ? dragPayload.id : externalDragSessionId;
        // A pane can never hold the same conversation twice. An internal pane
        // drag over its own frame, and any sidebar drag of a conversation that
        // is already a pane, get a red refusal wash instead of a drop zone. We
        // deliberately skip preventDefault so the browser reports "no drop".
        const refused = sourceId !== null && sourceId !== undefined && sourceId !== ""
          && (sourceId === sessionId || (dragPayload === null && treeStore.leafIds().indexOf(sourceId) !== -1));
        if (refused) {
          setZone((current) => (current === null ? current : null));
          setInvalidDrop(true);
          return;
        }
        if (dragPayload === null && !externalSessionDrag(event)) return;
        setInvalidDrop(false);
        event.preventDefault();
        try {
          event.dataTransfer.dropEffect = "move";
        } catch {}
        const rect = frameRef.current === null ? null : frameRef.current.getBoundingClientRect();
        if (rect === null) return;
        const next = zoneFor(rect, event.clientX, event.clientY);
        setZone((current) => (current === null || current.label !== next.label ? next : current));
      };
      const onDragLeave = (event) => {
        if (frameRef.current !== null && event.relatedTarget instanceof Node && frameRef.current.contains(event.relatedTarget)) return;
        setZone((current) => (current === null ? current : null));
        setInvalidDrop(false);
      };
      const onDrop = (event) => {
        setZone(null);
        setInvalidDrop(false);
        if (dragPayload === null && isFileDrag(event)) {
          event.preventDefault();
          event.stopPropagation();
          const files = imageFilesOf(event.dataTransfer);
          const intake = paneImageIntake.get(sessionId);
          if (intake !== undefined && files.length > 0) intake(files);
          // the re-hosted attachment seats listen on document for their
          // overlay reset — a pane drop never reaches them, so release the
          // overlay here through the window "dragend" reset they also watch
          try { window.dispatchEvent(new Event("dragend")); } catch {}
          return;
        }
        const payload = dragPayload;
        dragPayload = null;
        if (payload !== null) {
          event.preventDefault();
          event.stopPropagation();
          const rect = frameRef.current === null ? null : frameRef.current.getBoundingClientRect();
          const hit = rect === null ? { zone: null } : zoneFor(rect, event.clientX, event.clientY);
          if (payload.kind === "pane" && payload.id === sessionId) return;
          if (hit.zone === null) {
            if (payload.kind === "pane") treeStore.movePane(payload.id, sessionId, { dir: "h", side: "after" });
            else treeStore.addPane(payload.id);
            return;
          }
          if (payload.kind === "pane") treeStore.movePane(payload.id, sessionId, hit.zone);
          else treeStore.splitLeaf(sessionId, hit.zone.dir, payload.id, hit.zone.side);
          return;
        }
        // External drop from the native sidebar rows. 1.6.0: the plugin's
        // dragstart capture stamps MIME_SESSION on the stock row drag; the id is
        // read from that MIME first. A plain-text fallback is kept for host
        // compositions where dragstart data is unavailable — but only when the
        // dropped text names a conversation the sidebar actually shows, so an
        // arbitrary text drop is never hijacked.
        let mimeId = "";
        let plainId = "";
        try {
          if (event.dataTransfer) {
            mimeId = event.dataTransfer.getData(MIME_SESSION) || "";
            plainId = event.dataTransfer.getData("text/plain") || "";
          }
        } catch {
          mimeId = "";
          plainId = "";
        }
        const extId = (mimeId || plainId).trim();
        const viaMime = mimeId !== "";
        if (extId === "" || extId === sessionId) return;
        if (!isValidSessionId(extId)) return;
        if (!viaMime && !knownId(extId)) return;
        event.preventDefault();
        event.stopPropagation();
        const rect = frameRef.current === null ? null : frameRef.current.getBoundingClientRect();
        const hit = rect === null ? { zone: null } : zoneFor(rect, event.clientX, event.clientY);
        if (hit.zone === null) treeStore.addPane(extId);
        else treeStore.splitLeaf(sessionId, hit.zone.dir, extId, hit.zone.side);
      };

      // Shared action handlers: the full header renders them as icon buttons,
      // the compact header renders the same actions in a ⋯ menu.
      const doMaximize = () => setRuntime({ maximized: maximized ? null : sessionId });
      const doCopy = () => {
        const text = "会话 id：" + sessionId + "\n会话标题：" + (title || "");
        try {
          navigator.clipboard.writeText(text).then(
            () => showPaneToast(t("copied")),
            () => showPaneToast(t("copyFailed")),
          );
        } catch { showPaneToast(t("copyFailed")); }
      };
      const doHelp = () => openHelp();
      const doReload = () => {
        setMenuOpen(false);
        let ok = false;
        try { ok = forceReloadPane(sessionId); } catch { ok = false; }
        showPaneToast(t(ok ? "reloaded" : "reloadFailed"), true);
      };
      const doSplit = (dir, anchor) => pickerFor(sessionId, dir, anchor);
      const doClose = () => onClose(sessionId);
      const actionButton = (key, label, glyph, onClick) => h("button", {
        key,
        type: "button",
        className: "dsv-pane-btn" + (key === "close" ? " dsv-pane-btn-close" : ""),
        title: label,
        "aria-label": label,
        onClick: (event) => {
          event.stopPropagation();
          onClick(event);
        },
      }, glyph);
      const doFullscreen = () => {
        try {
          if (document.fullscreenElement !== null && document.fullscreenElement !== undefined) {
            if (typeof document.exitFullscreen === "function") document.exitFullscreen();
          } else if (typeof document.documentElement.requestFullscreen === "function") {
            document.documentElement.requestFullscreen();
          }
        } catch {}
      };
      const actionButtons = appWindow === true
        ? [
          actionButton("reload", t("reloadPane"), h(ReloadIcon, { size: 14 }), doReload),
          actionButton("copy", t("copy"), "⧉", doCopy),
          actionButton("help", t("helpOpen"), "?", doHelp),
          actionButton("fullscreen", t("standaloneFullscreen"), "⛶", doFullscreen),
          actionButton("minimize", t("independentMinimize"), "—", minimizeAppWindow),
          actionButton("maximize", appWindowMaximized === true ? t("restore") : t("maximize"), appWindowMaximized === true ? "⤡" : "⤢", toggleMaximizeAppWindow),
          actionButton("close", t("independentClose"), h(CloseIcon, { size: 14 }), closeAppWindow),
        ]
        : standalone === true
        ? [
          actionButton("reload", t("reloadPane"), h(ReloadIcon, { size: 14 }), doReload),
          actionButton("copy", t("copy"), "⧉", doCopy),
          actionButton("help", t("helpOpen"), "?", doHelp),
          actionButton("fullscreen", t("standaloneFullscreen"), "⛶", doFullscreen),
        ]
        : floating === true
        ? [
          actionButton("dock", t("floatDock"), "⇲", () => { dockFloatToSplit(sessionId); }),
          actionButton("reload", t("reloadPane"), h(ReloadIcon, { size: 14 }), doReload),
          actionButton("help", t("helpOpen"), "?", doHelp),
          actionButton("close", t("floatClose"), h(CloseIcon, { size: 14 }), () => { closeFloatWindow(sessionId); }),
        ]
        : [
          actionButton("maximize", maximized ? t("restore") : t("maximize"), maximized ? "⤡" : "⤢", doMaximize),
          // Reload sits right next to the title-side controls: it is the
          // recovery control, not a pane-management one.
          actionButton("reload", t("reloadPane"), h(ReloadIcon, { size: 14 }), doReload),
          actionButton("copy", t("copy"), "⧉", doCopy),
          actionButton("help", t("helpOpen"), "?", doHelp),
          actionButton("splitRight", t("splitRight"), h(SplitIconV, { size: 15 }), (event) => doSplit("h", event.currentTarget)),
          actionButton("splitDown", t("splitDown"), h(SplitIconH, { size: 15 }), (event) => doSplit("v", event.currentTarget)),
          actionButton("close", t("closePane"), h(CloseIcon, { size: 14 }), doClose),
        ];
      const menuItem = (key, label, onClick, danger) => h("button", {
        key,
        type: "button",
        className: "dsv-pane-menu-item" + (danger === true ? " danger" : ""),
        onClick: (event) => {
          event.stopPropagation();
          onClick(event);
        },
      }, label);

      const startHeaderDrag = (event) => {
        if (floating === true) { beginFloatGesture(sessionId, "move", event); return; }
        const target = event.target;
        if (target !== null && target !== undefined && typeof target.closest === "function"
            && target.closest("button,input") !== null) {
          event.preventDefault();
          return;
        }
        dragPayload = { kind: "pane", id: sessionId };
        beginDragPreview(title, t("dragHintPane"), frameRef.current, { w: paneSize.w, h: paneSize.h });
        // Live reflow: from the first dragover on, the pane's slot closes and
        // a hole opens at the destination (see beginPaneReflow).
        beginPaneReflow(sessionId, frameRef.current);
        try {
          event.dataTransfer.setData(MIME_PANE, sessionId);
          event.dataTransfer.setData("text/plain", sessionId);
          event.dataTransfer.effectAllowed = "move";
          const blank = transparentDragImage();
          if (blank !== null) event.dataTransfer.setDragImage(blank, 0, 0);
        } catch {}
      };
      const endHeaderDrag = () => {
        dragPayload = null;
        setZone(null);
        setInvalidDrop(false);
        endDragPreview();
        finishPaneReflowGesture();
        if (headerRef.current !== null) headerRef.current.draggable = false;
      };
      // A drop outside this pane (or a cancelled drag) never reaches the pane's
      // own onDrop, so clear the refusal wash from the document lifecycle too.
      React.useEffect(() => {
        const reset = () => setInvalidDrop(false);
        document.addEventListener("dragend", reset, true);
        document.addEventListener("drop", reset, true);
        return () => {
          document.removeEventListener("dragend", reset, true);
          document.removeEventListener("drop", reset, true);
        };
      }, []);

      return h(
        "div",
        {
          ref: frameRef,
          className: "dsv-pane" + (focused ? " focused" : "") + (chrome !== false ? "" : " bare")
            + (compactHeader ? " dsv-compact" : ""),
          "data-dsv-pane": sessionId,
          style: cardBoxSane ? {
            "--dsv-card-w": (cardBox.right - cardBox.left) + "px",
            "--dsv-card-left": cardBox.left + "px",
            "--dsv-card-right-inset": cardBox.rightDist + "px",
            "--dsv-card-bottom-inset": cardBox.bottomDist + "px",
            // the TUI line reads these so Alt+T keeps the composer's type scale
            "--dsv-composer-font-size": (cardFont !== null ? cardFont.fontSize : "var(--dsh-content-font-size, 14px)"),
            "--dsv-composer-line-height": (cardFont !== null ? cardFont.lineHeight : "calc(24px + var(--dsh-content-font-delta, 0px))"),
          } : (cardFont !== null ? {
            "--dsv-composer-font-size": cardFont.fontSize,
            "--dsv-composer-line-height": cardFont.lineHeight,
          } : undefined),
          onMouseDown: () => onFocus(sessionId),
          onDragOver,
          onDragLeave,
          onDrop,
          onPasteCapture: (event) => {
            // ANY clipboard paste carrying images routes into THIS pane's
            // intake — the same path as drag-drop. Image+text pastes land
            // BOTH (text at the caret, images as attachments). When the
            // clipboard carries only text/html (webpage copies), <img src>
            // references are fetched and attached, and the text still lands.
            const data = event.clipboardData;
            if (data === null || data === undefined) return;
            // Pastes landing in the NATIVE editor are the stock InputBar's
            // business: its Lexical keymap routes files through the upload
            // pipeline and text through keyboard.paste, with limits and
            // toasts. Intercepting here would double-handle (or, on the old
            // intake, drop) them — only the TUI / fallback textareas below
            // need this capture-phase intake.
            const target = event.target;
            if (target !== null && target !== undefined && typeof target.closest === "function"
                && (target.closest("[data-composer-input]") !== null
                    || (target.isContentEditable === true && target.closest("[data-dsv-composer-card]") !== null))) {
              return;
            }
            let files = imageFilesOf(data);
            if (files.length === 0 && data.items !== undefined && data.items !== null) {
              const recovered = [];
              for (const item of data.items) {
                if (item.kind !== "file" || typeof item.type !== "string" || !item.type.startsWith("image/")) continue;
                const file = typeof item.getAsFile === "function" ? item.getAsFile() : null;
                if (file !== null) recovered.push(file);
              }
              files = recovered;
            }
            const text = typeof data.getData === "function" ? (data.getData("text/plain") || "") : "";
            const intake = paneImageIntake.get(sessionId);
            if (intake === undefined) return; // fallback composer pastes via its own handler
            if (files.length > 0) {
              event.preventDefault();
              event.stopPropagation();
              intake(files, text);
              return;
            }
            let html = "";
            try { html = typeof data.getData === "function" ? (data.getData("text/html") || "") : ""; } catch { html = ""; }
            const srcs = [];
            const re = /<img[^>]*\ssrc="(https?:\/\/[^"]+)"/gi;
            let match;
            while ((match = re.exec(html)) !== null && srcs.length < 8) srcs.push(match[1]);
            if (srcs.length === 0 || text === "") return; // plain text paste: stock path
            // The TEXT half of a rich paste can only land through the editor's
            // own paste (`intake` → shell.paste at the native editor's
            // selection), so it only lands when THIS pane's native editor holds
            // the caret. In TUI mode — which short panes switch to
            // automatically — that editor is unmounted, and a paste fired with
            // no editable focus has nowhere to go either. preventDefault() here
            // then swallows the whole paste with no trace, which is exactly how
            // a link copied from a web page disappears. Fall through to the
            // browser's own paste whenever we cannot land the text.
            const caret = document.activeElement;
            const paneSel = '.dsv-pane[data-dsv-pane="' + String(sessionId).replace(/"/g, '\\"') + '"]';
            if (caret === null || caret === undefined || typeof caret.closest !== "function"
                || caret.closest(paneSel) === null
                || caret.closest("[data-composer-input]") === null) {
              return;
            }
            event.preventDefault();
            event.stopPropagation();
            intake([], text); // text lands first
            for (const src of srcs) {
              fetch(src, { mode: "cors" }).then((res) => (res.ok ? res.blob() : null)).then((blob) => {
                if (blob === null || !String(blob.type).startsWith("image/")) return;
                const name = decodeURIComponent(src.split("?")[0].split("/").pop() || "pasted-image");
                const file = new File([blob], name, { type: blob.type || "image/png" });
                const hook = paneImageIntake.get(sessionId);
                if (hook !== undefined) hook([file]);
              }).catch(() => {});
            }
          },
        },
        chrome !== false ? h(
          "div",
          {
            ref: headerRef,
            className: "dsv-pane-header", draggable: false,
            onMouseDown: floating === true || standalone === true ? undefined : (event) => {
              const header = headerRef.current;
              if (header === null) return;
              const target = event.target;
              const interactive = target !== null && target !== undefined && typeof target.closest === "function"
                && target.closest("button,input,.dsv-pane-title-text") !== null;
              header.draggable = !interactive;
            },
            onDragStart: floating === true || standalone === true ? undefined : startHeaderDrag,
            onDragEnd: floating === true || standalone === true ? undefined : endHeaderDrag,
            onPointerDown: floating === true ? startHeaderDrag : undefined,
            onPointerMove: floating === true ? moveFloatGesture : undefined,
            onPointerUp: floating === true ? endFloatGesture : undefined,
            onPointerCancel: floating === true ? endFloatGesture : undefined,
            title: floating === true ? t("floatHint") : title,
            onDoubleClick: floating === true ? undefined : appWindow === true
              ? (event) => {
                  const target = event.target;
                  if (target !== null && target !== undefined && typeof target.closest === "function"
                      && target.closest("button,input,.dsv-pane-title-text") !== null) return;
                  toggleMaximizeAppWindow();
                }
              : standalone === true
              ? (event) => {
                  const target = event.target;
                  if (target !== null && target !== undefined && typeof target.closest === "function"
                      && target.closest("button,input,.dsv-pane-title-text") !== null) return;
                  doFullscreen();
                }
              : (event) => {
                  const target = event.target;
                  if (target !== null && target !== undefined && typeof target.closest === "function"
                      && target.closest("button,input,.dsv-pane-title-text") !== null) return;
                  setRuntime({ maximized: maximized ? null : sessionId });
                },
          },
          // Reserved even when idle: the dot used to appear/disappear and
          // shifted the title's left edge by 15px between panes.
          h("span", { className: "dsv-pane-running" + (running ? "" : " idle"), title: running ? t("running") : undefined }),
          renaming
            ? h("input", {
                className: "dsv-pane-title-input",
                value: renameDraft,
                autoFocus: true,
                onChange: (event) => setRenameDraft(event.target.value),
                onClick: (event) => event.stopPropagation(),
                onKeyDown: (event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    const next = renameDraft.trim();
                    setRenaming(false);
                    if (next && next !== title) renamePaneSession(sessionId, next);
                  } else if (event.key === "Escape") {
                    event.preventDefault();
                    setRenaming(false);
                  }
                },
                onBlur: () => {
                  const next = renameDraft.trim();
                  setRenaming(false);
                  if (next && next !== title) renamePaneSession(sessionId, next);
                },
                "aria-label": t("renameHint"),
              })
            : h("span", { className: "dsv-pane-title" },
                sessionStale ? h("button", {
                  type: "button",
                  className: "dsv-pane-warn",
                  title: (sessionState.message ? sessionState.message + "\n" : "") + t("sessionStale"),
                  "aria-label": t("sessionStale"),
                  "data-dsv-session-state": String(sessionState.openState),
                  onClick: (event) => {
                    event.stopPropagation();
                    doReload();
                  },
                }, "⟳") : null,
                h("span", {
                  className: "dsv-pane-title-text dsv-pane-title-edit",
                  title: t("renameHint"),
                  onClick: (event) => {
                    event.stopPropagation();
                    if (summary !== null && summary !== undefined && summary.blank === true) {
                      showPaneToast(t("renameBlank"));
                      return;
                    }
                    setRenameDraft(title);
                    setRenaming(true);
                  },
                }, title)),
          cwd !== "" && cwd !== title ? h("span", { className: "dsv-pane-cwd" }, cwd) : null,
          h("span", { className: "dsv-pane-header-spacer" }),
          // no band under the card and no gutter beside it: the toggle docks
          // here, where the composer can never reach it. TUI mode renders the
          // toggle inline in its own line, so the header must stay out of it.
          modeBtnInHeader && composerMode !== "tui" ? modeBtnNode : null,
          compactHeader
            ? h("button", {
                type: "button",
                className: "dsv-pane-btn dsv-pane-menu-btn",
                title: t("moreActions"),
                "aria-label": t("moreActions"),
                onClick: (event) => { event.stopPropagation(); setMenuOpen((v) => !v); },
              }, "⋯")
            : actionButtons,
        ) : null,
        h(ChatPane, {
          // A hard reload remounts the pane body: every captured face, store and
          // session window is rebuilt from the live generation.
          key: "pane-body:" + String(sessionId) + ":" + String(reloadEpoch),
          sessionId, session, narrow, summary, composerMode,
          onToggleComposerMode: toggleComposerMode,
          toggleNode: composerMode === "tui" ? modeBtnNode : null,
        }),
        composerMode !== "tui" && chrome !== false && !modeBtnInHeader ? h("button", {
          type: "button",
          className: "dsv-mode-btn",
          style: { right: modeBtnRight + "px", bottom: modeBtnBottom + "px" },
          title: "TUI composer (Alt+T)",
          "aria-label": "TUI composer (Alt+T)",
          onClick: (event) => {
            event.stopPropagation();
            toggleComposerMode();
          },
        }, h(ComposerModeIcon, { tui: composerMode === "tui" })) : null,
        compactHeader && menuOpen ? h("div", {
          className: "dsv-pane-menu",
          onPointerDown: (event) => event.stopPropagation(),
        },
          ...(appWindow === true ? [
            menuItem("reload", t("reloadPane"), doReload),
            menuItem("copy", t("copy"), () => { setMenuOpen(false); doCopy(); }),
            menuItem("help", t("helpOpen"), () => { setMenuOpen(false); doHelp(); }),
            menuItem("fullscreen", t("standaloneFullscreen"), () => { setMenuOpen(false); doFullscreen(); }),
            menuItem("minimize", t("independentMinimize"), () => { setMenuOpen(false); minimizeAppWindow(); }),
            menuItem("maximize", appWindowMaximized === true ? t("restore") : t("maximize"), () => { setMenuOpen(false); toggleMaximizeAppWindow(); }),
            menuItem("close", t("independentClose"), () => { setMenuOpen(false); closeAppWindow(); }, true),
          ] : standalone === true ? [
            menuItem("reload", t("reloadPane"), doReload),
            menuItem("copy", t("copy"), () => { setMenuOpen(false); doCopy(); }),
            menuItem("help", t("helpOpen"), () => { setMenuOpen(false); doHelp(); }),
            menuItem("fullscreen", t("standaloneFullscreen"), () => { setMenuOpen(false); doFullscreen(); }),
          ] : floating === true ? [
            menuItem("dock", t("floatDock"), () => { setMenuOpen(false); dockFloatToSplit(sessionId); }),
            menuItem("reload", t("reloadPane"), doReload),
            menuItem("help", t("helpOpen"), () => { setMenuOpen(false); doHelp(); }),
            menuItem("close", t("floatClose"), () => { setMenuOpen(false); closeFloatWindow(sessionId); }, true),
          ] : [
            menuItem("maximize", maximized ? t("restore") : t("maximize"), () => { setMenuOpen(false); doMaximize(); }),
            menuItem("reload", t("reloadPane"), doReload),
            menuItem("copy", t("copy"), () => { setMenuOpen(false); doCopy(); }),
            menuItem("help", t("helpOpen"), () => { setMenuOpen(false); doHelp(); }),
            menuItem("splitRight", t("splitRight"), (event) => { doSplit("h", event.currentTarget); setMenuOpen(false); }),
            menuItem("splitDown", t("splitDown"), (event) => { doSplit("v", event.currentTarget); setMenuOpen(false); }),
            menuItem("close", t("closePane"), () => { setMenuOpen(false); doClose(); }, true),
          ]),
        ) : null,
        zone !== null
          ? h("div", { className: "dsv-drop-ghost", style: ghostStyle(zone) }, h("span", { className: "dsv-drop-label" }, t(zone.label)))
          : null,
        invalidDrop
          ? h("div", { className: "dsv-pane-invalid", "data-dsv-invalid-drop": "true", "aria-hidden": "true" },
              h("div", { className: "dsv-pane-invalid-card" },
                h("span", { className: "dsv-pane-invalid-icon" }, "⊘"),
                h("span", null, t("sameSessionBody"))))
          : null,
      );
    }

    /** Memoized pane frame: the sessions list mutates on every activity tick,
        which used to re-render every pane's re-hosted native components. The
        comparator treats dispatcher closures as stable (they are pure calls
        into module singletons) and compares summaries by displayed fields. */
    function summaryShallowEqual(a, b) {
      if (a === b) return true;
      if (a === undefined || a === null || b === undefined || b === null) return a === b;
      return a.running === b.running
        && (a.displayTitle !== undefined ? a.displayTitle : a.title) === (b.displayTitle !== undefined ? b.displayTitle : b.title)
        && a.cwd === b.cwd;
    }
    const PaneFrameMemo = React.memo(
      PaneFrame,
      (a, b) => a.sessionId === b.sessionId
        && a.session === b.session
        && a.focused === b.focused
        && a.chrome === b.chrome
        && a.floating === b.floating
        && a.standalone === b.standalone
        && a.appWindow === b.appWindow
        && a.appWindowMaximized === b.appWindowMaximized
        && summaryShallowEqual(a.summary, b.summary),
    );

    // ---------------------------------------------------------------------
    // canvas: recursive split rendering + dividers
    // ---------------------------------------------------------------------

    function childStyle(sizes, index, count, dir) {
      const ratio = sizes && sizes[index] ? sizes[index] : 1 / count;
      const gaps = GAP * (count - 1);
      const basis = "calc(" + (ratio * 100).toFixed(4) + "% - " + (gaps / count).toFixed(4) + "px)";
      return dir === "h" ? { width: basis, height: "100%" } : { height: basis, width: "100%" };
    }

    function RenderLeaf({ id, chrome, generation, floating, standalone, appWindow, appWindowMaximized }) {
      const state = useTree();
      const sessions = useSessionsList();
      const liveSummary = sessions !== null && sessions !== undefined && sessions.byId !== undefined ? sessions.byId[id] : undefined;
      if (liveSummary !== undefined && liveSummary !== null) rememberSessionSummary(id, liveSummary);
      // Sticky: the scraped sidebar is advisory (see useSessionFace). A live
      // pane whose row is filtered/collapsed out keeps its title instead of
      // flipping to "Session ended"/bare-id.
      const summary = liveSummary !== undefined && liveSummary !== null ? liveSummary : lastSessionSummaries.get(id);
      // Retained on demand and re-resolved when the binding appears: a pane
      // added for a session nobody holds has no face on the first render
      // (0.2.0 borrows bindings, it does not create them).
      const session = useSessionFace(id);
      return h(PaneShellBoundary, { sessionId: id, resetKey: generation }, h(PaneFrameMemo, {
        sessionId: id,
        session,
        summary,
        // A lone pane renders without the pane header, so a single
        // conversation looks exactly like the stock view.
        chrome: chrome !== false,
        floating: floating === true,
        standalone: standalone === true,
        appWindow: appWindow === true,
        appWindowMaximized: appWindowMaximized === true,
        focused: floating !== true && standalone !== true && state.focus === id,
        onFocus: floating === true ? (sid) => { floatStore.focus(sid); } : (sid) => treeStore.setFocus(sid),
        // Teardown is NOT done here any more: treeStore.commit schedules the
        // departed leaf for disposal and ChatPane releases on unmount, so every
        // leaf-mutation path (✕, sidebar swap, closeFocused, movePane) is
        // covered by the same idempotent path.
        onClose: floating === true ? () => closeFloatWindow(id) : appWindow === true ? () => closeAppWindow() : (sid) => closePaneAnimated(sid),
        pickerFor: floating === true || standalone === true ? () => {} : (...args) => togglePicker(...args),
      }));
    }

    function RenderSplit({ node, generation }) {
      const kids = Array.isArray(node.kids) ? node.kids : [];
      const dir = node.dir === "v" ? "v" : "h";
      const count = Math.max(1, kids.length);
      const elements = [];
      kids.forEach((kid, index) => {
        const style = childStyle(node.sizes, index, count, dir);
        // The generation is part of the key: a root-standard generation change
        // remounts every pane ONCE, which lets their unmount effects dispose the
        // dead generation's guards/references instead of swapping face
        // identities underneath live panes (the prepareNative storm path).
        if (kid.t === "leaf") {
          elements.push(
            h("div", { key: kid.id + ":" + generation, style, className: "dsv-pane-wrap", "data-dsv-leaf": kid.id },
              h(RenderLeaf, { id: kid.id, chrome: true, generation })),
          );
        } else {
          elements.push(
            h("div", { key: (kid.sid || "s" + index) + ":" + generation, style, className: "dsv-split-wrap" },
              h(RenderSplit, { node: kid, generation })),
          );
        }
        if (index < count - 1) elements.push(h(Divider, { key: "d" + index + "-" + node.sid, dir, node, index }));
      });
      return h("div", { className: "dsv-split", "data-dir": dir }, elements);
    }

    function Divider({ dir, node, index }) {
      const [active, setActive] = React.useState(false);
      const dragRef = React.useRef(null);
      const onPointerDown = (event) => {
        event.preventDefault();
        const parent = event.currentTarget.parentElement;
        if (parent === null) return;
        const rect = parent.getBoundingClientRect();
        const total = (dir === "h" ? rect.width : rect.height) - GAP * (Math.max(1, node.kids.length) - 1);
        const kidCount = Math.max(1, node.kids.length);
        const evenRatio = 1 / kidCount;
        dragRef.current = {
          pointerId: event.pointerId,
          start: dir === "h" ? event.clientX : event.clientY,
          total: Math.max(1, total),
          ratios: Array.isArray(node.sizes) && node.sizes.length === node.kids.length
            ? node.sizes.slice()
            : node.kids.map(() => evenRatio),
          index,
          min: Math.max(0.04, MIN_PANE_PX / Math.max(1, total)),
        };
        setActive(true);
        // Pane boxes follow the pointer every move; mark the gesture so the
        // per-pane observers defer their measurement/derived state to the
        // release (the layout still tracks the pointer frame by frame).
        markDividerDrag(true);
        try {
          event.currentTarget.setPointerCapture(event.pointerId);
        } catch {}
      };
      const onPointerMove = (event) => {
        const drag = dragRef.current;
        if (drag === null || drag.pointerId !== event.pointerId) return;
        const delta = (dir === "h" ? event.clientX : event.clientY) - drag.start;
        const ratios = drag.ratios.slice();
        const a = drag.index;
        const b = drag.index + 1;
        const pair = ratios[a] + ratios[b];
        ratios[a] = Math.min(pair - drag.min, Math.max(drag.min, drag.ratios[a] + delta / drag.total));
        ratios[b] = pair - ratios[a];
        treeStore.setSizes(node.sid, ratios);
      };
      const finish = (event) => {
        if (dragRef.current === null || dragRef.current.pointerId !== event.pointerId) return;
        dragRef.current = null;
        setActive(false);
        markDividerDrag(false);
        treeStore.persistNow();
        if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
      };
      return h("div", {
        className: "dsv-divider" + (active ? " active" : ""),
        onPointerDown,
        onPointerMove,
        onPointerUp: finish,
        onPointerCancel: finish,
        role: "separator",
        "aria-orientation": dir === "h" ? "vertical" : "horizontal",
      });
    }

    function addCurrentSession() {
      const id = currentSessionId();
      if (id === undefined || id === null) return;
      // A pane never needs a "complete" kit any more: it re-hosts the stock
      // transcript when the session faces are up and its own renderers when
      // they are not (see sessionFacesReady). Only a genuinely unresolvable
      // session is refused.
      if (!paneKitTrustworthy(id)) warnPaneKitUnavailable(id);
      try {
        treeStore.addPane(id);
      } catch {}
    }

    function Canvas({ generation }) {
      const state = useTree();
      useRuntime();
      if (state.root === null) {
        return h(
          "div",
          { className: "dsv-empty" },
          h(SplitIconV, { size: 34 }),
          h("div", { className: "dsv-empty-title" }, t("emptyTitle")),
          h("div", { className: "dsv-empty-hint" }, t("emptyHint")),
          h("button", { type: "button", className: "dsv-empty-btn", onClick: addCurrentSession },
            h(PrimIcon, { prim: "IconPlusOutline16" }), t("addCurrent")),
        );
      }
      const maximized = runtimeState.maximized;
      if (maximized !== null && findLeafNode(state.root, maximized) !== null) {
        return h(
          "div",
          { className: "dsv-canvas" },
          h("div", { className: "dsv-pane-wrap", "data-dsv-leaf": maximized, style: { flex: 1, display: "flex", minWidth: 0, minHeight: 0 } },
            h(RenderLeaf, { id: maximized, chrome: true, generation })),
        );
      }
      return h(
        "div",
        { className: "dsv-canvas" },
        state.root.t === "leaf"
          ? h("div", { className: "dsv-pane-wrap", "data-dsv-leaf": state.root.id, style: { flex: 1, display: "flex", minWidth: 0, minHeight: 0 } },
              h(RenderLeaf, { id: state.root.id, chrome: false, generation }))
          : h(RenderSplit, { node: state.root, generation }),
      );
    }

    // ---------------------------------------------------------------------
//#endregion src/client/pane-frame.js

//#region src/client/navigation.js
    // rail + session picker
    // ---------------------------------------------------------------------

    let pickerRequest = null;
    const pickerListeners = new Set();
    function openPicker(leafId, dir, anchorEl) {
      const rect = anchorEl !== null && anchorEl !== undefined && typeof anchorEl.getBoundingClientRect === "function"
        ? anchorEl.getBoundingClientRect()
        : { left: window.innerWidth / 2 - 130, bottom: window.innerHeight / 2 };
      pickerRequest = { leafId, dir, rect };
      for (const fn of [...pickerListeners]) fn();
    }
    function closePicker() {
      pickerRequest = null;
      for (const fn of [...pickerListeners]) fn();
    }
    /** Split buttons toggle: same leaf + direction while open closes. */
    function togglePicker(leafId, dir, anchorEl) {
      if (pickerRequest !== null && pickerRequest.leafId === leafId && pickerRequest.dir === dir) closePicker();
      else openPicker(leafId, dir, anchorEl);
    }

    function SessionPicker({ request, onPick }) {
      const sessions = useSessionsList();
      const tree = useTree();
      const [query, setQuery] = React.useState("");
      const req = request;
      if (req === null || req === undefined) return null;
      const style = {
        position: "fixed",
        zIndex: 80,
        left: Math.min(req.rect.left, window.innerWidth - 284),
        top: Math.min(req.rect.bottom + 6, window.innerHeight - 330),
        width: 268,
        maxHeight: 314,
        overflowY: "auto",
        background: "var(--dsw-alias-bg-layer-1, var(--dsw-alias-bg-base))",
        border: "1px solid var(--dsw-alias-border-l2)",
        borderRadius: 14,
        boxShadow: "var(--dsw-shadow-lv2, 0 8px 30px rgba(0,0,0,.16))",
        padding: 6,
      };
      const items = [];
      // Sessions already occupying a pane are not split candidates: the tree
      // must never hold one conversation twice. Blank (never-used) sessions and
      // subagent transcripts are not renderable pane conversations either.
      const openIds = tree === null || tree === undefined || tree.root === null ? [] : leafOf(tree.root, []);
      if (sessions !== null && sessions !== undefined && Array.isArray(sessions.ids)) {
        const q = query.trim().toLowerCase();
        for (const id of sessions.ids) {
          const summary = sessions.byId ? sessions.byId[id] : undefined;
          if (summary === undefined || summary.parentId !== undefined) continue;
          if (summary.origin === "subagent" || summary.blank === true) continue;
          // IM / channel sessions (`im:…`) are not standard conversations: the
          // split pane re-hosts a conversation body and they cannot supply one.
          if (id.indexOf("session-") !== 0) continue;
          if (openIds.indexOf(id) !== -1) continue;
          const title = summary.displayTitle || summary.title || id;
          if (q !== "" && !title.toLowerCase().includes(q)) continue;
          items.push({ id, summary, title });
        }
        // Same ordering as the stock conversation list: most recently updated
        // first. Sorting from the live snapshot keeps it live — the sessions
        // store emits on every activity mutation, so this re-renders and
        // re-sorts while the picker is open.
        items.sort((a, b) => (Number(b.summary.updatedAt) || 0) - (Number(a.summary.updatedAt) || 0));
      }
      return h(
        "div",
        {
          className: "dsv-picker",
          style,
          onKeyDown: (event) => {
            if (event.key === "Escape") {
              event.stopPropagation();
              closePicker();
            }
          },
        },
        h("input", {
          className: "dsv-rail-search",
          style: { margin: "2px 2px 6px", width: "calc(100% - 4px)" },
          autoFocus: true,
          type: "search",
          placeholder: t("railSearch"),
          value: query,
          onChange: (event) => setQuery(event.target.value),
        }),
        items.map(({ id, summary, title }) =>
          h(
            "button",
            {
              key: id,
              type: "button",
              className: "dsv-rail-item",
              onClick: () => {
                onPick(id);
                closePicker();
              },
            },
            h("span", { className: "dsv-rail-dot" + (summary.running ? " running" : "") }),
            h(
              "span",
              { className: "dsv-rail-item-text" },
              h("span", { className: "dsv-rail-item-title" }, title),
              summary.cwd !== undefined ? h("span", { className: "dsv-rail-item-sub" }, basenameOf(summary.cwd)) : null,
            ),
          ),
        ),
        items.length === 0 ? h("div", { className: "dsv-picker-empty" }, t("pickerEmpty")) : null,
      );
    }

    // ---------------------------------------------------------------------
    // focus resolution + keyboard navigation (Esc-to-chat bridge, Alt+Shift+
    // arrows pane navigation) — consumed here and by dsh-session-hotkeys
    // ---------------------------------------------------------------------

    /** The session whose pane should currently count as focused: the explicit
        focus when valid, else the last session typed into, else the first
        pane. The resolved id is committed back so the glow follows. */
    function resolveFocusedSessionId() {
      const ids = treeStore.leafIds();
      if (ids.length === 0) return null;
      const state = treeStore.getSnapshot();
      if (state.focus !== null && state.focus !== undefined && ids.includes(state.focus)) return state.focus;
      if (lastTypedSessionId !== null && lastTypedSessionId !== undefined && ids.includes(lastTypedSessionId)) {
        treeStore.setFocus(lastTypedSessionId);
        return lastTypedSessionId;
      }
      treeStore.setFocus(ids[0]);
      return ids[0];
    }

    /** Focus the chat transcript scroller of one pane. ChatView's scroller is
        CSS-module hashed (no stable attribute), so after trying the stock
        markers we pick the pane's dominant scrollable geometrically. */
    function focusPaneScroller(sessionId) {
      const pane = document.querySelector('.dsv-pane[data-dsv-pane="' + String(sessionId).replace(/"/g, '\\"') + '"]');
      if (pane === null) return false;
      let scroller = pane.querySelector("[data-conversation-scroll], [data-chat-scroll]");
      if (scroller === null) {
        let best = null;
        let bestSurplus = 0;
        const candidates = pane.querySelectorAll("div, section, main");
        for (const el of candidates) {
          try {
            if (el.scrollHeight <= el.clientHeight + 4) continue;
            if (el.clientHeight < 120) continue;
            const overflowY = getComputedStyle(el).overflowY;
            if (overflowY !== "auto" && overflowY !== "scroll" && overflowY !== "overlay") continue;
            const surplus = el.scrollHeight - el.clientHeight;
            if (surplus > bestSurplus) { bestSurplus = surplus; best = el; }
          } catch {}
        }
        scroller = best;
      }
      const target = scroller !== null ? scroller : pane;
      try {
        if (target.getAttribute("tabindex") === null) {
          target.setAttribute("tabindex", "-1");
          target.classList.add("dsv-silent-focus");
        }
        target.focus({ preventScroll: true });
        // The glow follows keyboard focus too: commit the pane so the focused
        // rim/halo stays lit while the transcript holds focus (previously the
        // glow followed only mouse-downs and Alt+Shift+Arrow pane-nav, so a
        // programmatic hand-off — e.g. the session-hotkeys Esc-to-chat — left
        // the pane unlit). setFocus is a no-op when the pane is already the
        // focused one.
        try { treeStore.setFocus(sessionId); } catch {}
        return true;
      } catch {
        try { target.focus(); return true; } catch { return false; }
      }
    }

    /** Per-pane explicit composer mode ("tui" | "full"), module-level so
        the Alt+T chord can toggle the focused pane from the window keydown
        path. PaneFrame also registers its current EFFECTIVE mode (explicit
        or auto), so toggling flips correctly even when the pane is still in
        its auto (height-derived) mode. */
    const composerModeStore = (() => {
      const explicit = new Map();
      const effective = new Map();
      const listeners = new Set();
      const emit = () => { for (const fn of listeners) { try { fn(); } catch {} } };
      return {
        getExplicit: (id) => (explicit.has(id) ? explicit.get(id) : null),
        registerEffective: (id, mode) => { if (effective.get(id) !== mode) effective.set(id, mode); },
        toggle: (id) => {
          const current = explicit.get(id) || effective.get(id) || "full";
          explicit.set(id, current === "tui" ? "full" : "tui");
          emit();
        },
        subscribe: (fn) => { listeners.add(fn); return () => { listeners.delete(fn); }; },
        clear: () => { explicit.clear(); effective.clear(); },
      };
    })();
    /** Focus a pane's composer input (the chat box). TUI line first, then the
        native Lexical editor, then a legacy textarea; the caret goes to the
        end of the draft so typing appends. Falls back to the transcript when
        the pane has no input (e.g. takeover view).

        The list has to name the 0.1.5 editor AND this plugin's renamed card
        marker: it used to ask for `[data-composer-card] textarea` /
        `textarea[data-phase]`, neither of which exists in a pane (the marker
        is renamed to `data-dsv-composer-card`, and the input is a Lexical
        contenteditable, not a textarea). Every caller therefore fell through
        to `focusPaneScroller` — Alt+Shift+Arrow pane navigation parked focus
        on the transcript instead of the chat box, and Alt+T's caret re-seat
        after swapping the composer left focus nowhere at all. */
    function focusPaneInput(sessionId) {
      const pane = document.querySelector('.dsv-pane[data-dsv-pane="' + String(sessionId).replace(/"/g, '\\"') + '"]');
      if (pane === null) return false;
      const selectors = [
        "textarea[data-dsv-tui-input]",
        "[data-dsv-composer-card] [data-composer-input]",
        "[data-composer-input]",
        "[data-dsv-composer-card] textarea",
      ];
      let input = null;
      for (const selector of selectors) {
        input = pane.querySelector(selector);
        if (input !== null) break;
      }
      if (input === null) return focusPaneScroller(sessionId);
      try {
        input.focus({ preventScroll: true });
        // Textareas need an explicit caret; the Lexical editor restores its
        // own selection on focus, and collapsing a Range behind its back would
        // fight that.
        if (typeof input.setSelectionRange === "function") {
          const end = String(input.value !== undefined && input.value !== null ? input.value : "").length;
          try { input.setSelectionRange(end, end); } catch {}
        }
        try { treeStore.setFocus(sessionId); } catch {}
        return true;
      } catch {
        return focusPaneScroller(sessionId);
      }
    }

    /** Alt+Shift+Arrow spatial navigation over pane geometry. */
    function focusSiblingPane(dir) {
      const panes = Array.prototype.slice.call(document.querySelectorAll(".dsv-pane[data-dsv-pane]"));
      if (panes.length < 2) return;
      const focusId = resolveFocusedSessionId();
      let current = null;
      for (const pane of panes) {
        if (pane.getAttribute("data-dsv-pane") === focusId) { current = pane; break; }
      }
      if (current === null) current = panes[0];
      const currentRect = current.getBoundingClientRect();
      const centerX = currentRect.left + currentRect.width / 2;
      const centerY = currentRect.top + currentRect.height / 2;
      let best = null;
      let bestScore = Infinity;
      for (const pane of panes) {
        if (pane === current) continue;
        const rect = pane.getBoundingClientRect();
        const dx = rect.left + rect.width / 2 - centerX;
        const dy = rect.top + rect.height / 2 - centerY;
        let forward = false;
        let primary = 0;
        let cross = 0;
        if (dir === "left") { forward = dx < -8; primary = -dx; cross = Math.abs(dy); }
        else if (dir === "right") { forward = dx > 8; primary = dx; cross = Math.abs(dy); }
        else if (dir === "up") { forward = dy < -8; primary = -dy; cross = Math.abs(dx); }
        else { forward = dy > 8; primary = dy; cross = Math.abs(dx); }
        if (!forward) continue;
        const score = primary + cross * 2.5;
        if (score < bestScore) { bestScore = score; best = pane; }
      }
      if (best !== null) {
        const id = best.getAttribute("data-dsv-pane");
        treeStore.setFocus(id);
        return id;
      }
      return null;
    }

    const PANE_NAV_KEYS = { ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down" };

    /** Alt+Shift+Arrow spatial navigation over pane geometry. Registered and
        disposed with the plugin's apply() lifetime (see registerGlobalKeys) —
        the old module-scope registration stacked a fresh listener on every
        plugin reload and never removed one. */
    function onPaneNavKeydown(event) {
      if (event.altKey !== true || event.shiftKey !== true || event.ctrlKey === true || event.metaKey === true) return;
      const dir = PANE_NAV_KEYS[event.key];
      if (dir === undefined) return;
      if (!dsvOperational() || !treeStore.isActive()) return;
      // S7: preventDefault only — stopPropagation() made plugin co-existence
      // order-dependent (another plugin bound to the same chord never saw it).
      event.preventDefault();
      const nextId = focusSiblingPane(dir);
      if (nextId !== null && nextId !== undefined) {
        // release the old pane's caret so arrows keep navigating, then put
        // the caret INTO the new pane's chat box (user preference: the chord
        // lands on the input, ready to type — not on the transcript)
        const active = document.activeElement;
        if (active !== null && active !== undefined && (active.tagName === "TEXTAREA" || active.tagName === "INPUT" || active.isContentEditable === true)) {
          try { active.blur(); } catch {}
        }
        focusPaneInput(nextId);
      }
    }

    /** Alt+T: toggle the focused pane's composer mode (TUI <-> full). Works
        while the caret is in any input — the swap re-seats the caret into
        the new input so an in-flight draft keeps flowing. Matched on the
        physical `event.code` ("KeyT") with an `event.key` fallback: on macOS
        Option+T yields a dead-key character, so a key-only match would
        never fire there. */
    function onComposerModeKeydown(event) {
      if (event.altKey !== true || event.ctrlKey === true || event.metaKey === true || event.shiftKey === true) return;
      const codeIsT = event.code === "KeyT";
      const keyIsT = event.key === "t" || event.key === "T";
      if (!codeIsT && !keyIsT) return;
      if (!dsvOperational() || !treeStore.isActive()) return;
      event.preventDefault();
      const id = resolveFocusedSessionId();
      if (id === null || id === undefined) return;
      const pane = document.querySelector('.dsv-pane[data-dsv-pane="' + String(id).replace(/"/g, '\\"') + '"]');
      const active = document.activeElement;
      const caretInside = pane !== null && active !== null && active !== undefined && pane.contains(active)
        && (active.tagName === "TEXTAREA" || active.tagName === "INPUT" || active.isContentEditable === true);
      composerModeStore.toggle(id);
      if (caretInside) {
        window.requestAnimationFrame(() => { focusPaneInput(id); });
      }
    }

    /** Both global chords, as one disposables-managed registration. */
    function registerGlobalKeys() {
      window.addEventListener("keydown", onPaneNavKeydown, true);
      window.addEventListener("keydown", onComposerModeKeydown, true);
      return () => {
        window.removeEventListener("keydown", onPaneNavKeydown, true);
        window.removeEventListener("keydown", onComposerModeKeydown, true);
      };
    }

    /** Bridge for dsh-session-hotkeys (Esc-to-chat delegation, Alt+W close) plus
        the 1.6.0 diagnostics/control API. Every method returns plain
        serializable data and NEVER throws (safeCall). The `__test` seam exposes
        the PURE geometry/persistence helpers so the supported shell frame
        shapes (0.2.0 / 0.2.1) can be regression-tested from a node sandbox.

        focusChat returns true when a pane scroller was focused. closeFocused
        closes the FOCUSED pane (3 panes → 2 → 1); when a single pane remains
        it is deliberately KEPT and { exit: true } is reported instead — the
        session-hotkeys side hides the whole workspace shell (persisted, with a
        restore affordance) and the tree comes back intact on restore.
        Returns null when there is no pane to close. */
    Object.assign(pluginPublicApi(), {
      split(sessionId) {
        return safeCall("split()", () => {
          if (typeof sessionId !== "string" || sessionId === "") return null;
          treeStore.addPane(sessionId);
          return treeStore.leafIds();
        }, null);
      },
      restore() {
        return safeCall("restore()", () => { restoreSplit(); return treeStore.leafIds(); }, null);
      },
      arrange(mode) {
        return safeCall("arrange()", () => {
          treeStore.arrange(typeof mode === "string" ? mode : "auto", 1.2);
          return treeStore.leafIds();
        }, null);
      },
      focusChat() {
        return safeCall("focusChat()", () => {
          const id = resolveFocusedSessionId();
          if (id === null || id === undefined) return false;
          return focusPaneScroller(id);
        }, false);
      },
      closeFocused() {
        return safeCall("closeFocused()", () => {
          if (!dsvOperational()) return null;
          const ids = treeStore.leafIds();
          if (ids.length === 0) return null;
          const id = resolveFocusedSessionId();
          if (id === null || id === undefined) return null;
          if (ids.length <= 2) {
            try { treeStore.closeLeaf(id); } catch {}
            scheduleRightbarHeal(450);
            return { exit: true, remaining: treeStore.leafIds().length };
          }
          treeStore.closeLeaf(id);
          return { exit: false, remaining: treeStore.leafIds().length };
        }, null);
      },
      /** Hard-reload the pane showing one session: drops every captured face,
          store and retained reference, then remounts the pane body so it
          re-binds to the live session generation and reopens its history
          window. The escape hatch for a pane that stopped following its
          conversation (see forceReloadPane). */
      reloadPane(sessionId) {
        return safeCall("reloadPane()", () => forceReloadPane(sessionId), false);
      },
      /** Hard-reload every pane of the split. */
      reloadAllPanes() {
        return safeCall("reloadAllPanes()", () => forceReloadAllPanes(), 0);
      },
      /** Full diagnostics: version/host/guard state/geometry/persistence. */
      health() {
        return safeCall("health()", healthSummary, {
          pluginVersion: PLUGIN_VERSION,
          enabled: false,
          safeMode: true,
          error: "health() failed",
        });
      },
      /** Last pane-drag preview (live reflow) state. Diagnostics only. */
      reflow() {
        return safeCall("reflow()", () => ({
          active: reflowState.active,
          armed: reflowState.armed,
          settling: reflowState.settling,
          dropped: reflowState.dropped,
          sourceId: reflowState.sourceId,
          targetId: reflowState.targetId,
          zone: reflowState.zone === null ? null : reflowState.zone.label,
          overCount: reflowState.overCount,
          dropCount: reflowState.dropCount,
          endCount: reflowState.endCount,
          lastOver: reflowState.lastOver,
          lastDrop: reflowState.lastDrop,
        }), null);
      },
      /** Clear tree + crash counters, stay in the stock view. */
      reset() {
        return safeCall("reset()", resetWorkspace, { reset: false });
      },
      /** Hard reset: also wipes every plugin-owned localStorage/sessionStorage
          key and the pane runtime caches, so a split can always start again. */
      resetAll() {
        return safeCall("resetAll()", resetSplitEnvironment, { reset: false, cleared: 0 });
      },
      /** Add one session to the split (or park it in the pending split while
          the workspace is inactive). */
      addToSplit(sessionId) {
        return safeCall("addToSplit()", () => addSessionToSplit(sessionId), false);
      },
      /** Remove one session from the split / pending pick. Dropping to one
          pane exits split mode. */
      removeFromSplit(sessionId) {
        return safeCall("removeFromSplit()", () => removeSessionFromSplit(sessionId), false);
      },
      /** Enter floating-window mode for one session (detaches a split pane). */
      float(sessionId) {
        return safeCall("float()", () => floatSession(sessionId), false);
      },
      /** Dock a floating window back into the split (or the pending pick). */
      dockFloat(sessionId) {
        return safeCall("dockFloat()", () => dockFloatToSplit(sessionId), false);
      },
      /** Close one floating window without docking it. */
      closeFloat(sessionId) {
        return safeCall("closeFloat()", () => closeFloatWindow(sessionId), false);
      },
      /** Current floating-window ids, in stable creation order. */
      floats() {
        return safeCall("floats()", () => floatStore.ids(), []);
      },
      /** Open one conversation in the app-internal independent window. */
      openSystemWindow(sessionId) {
        return safeCall("openSystemWindow()", () => openSystemWindow(sessionId), false);
      },
      /** Alias for openSystemWindow: independent of any browser window. */
      openIndependentWindow(sessionId) {
        return safeCall("openIndependentWindow()", () => openSystemWindow(sessionId), false);
      },
      /** Open one conversation in a real OS window (macOS native window). */
      openNativeWindow(sessionId) {
        return safeCall("openNativeWindow()", () => requestSystemWindow(sessionId, "open"), false);
      },
      /** Close the native OS window currently showing one conversation. */
      closeNativeWindow(sessionId) {
        return safeCall("closeNativeWindow()", () => requestSystemWindow(sessionId, "close"), false);
      },
      /** Session ids whose native OS window is currently open. */
      nativeWindows() {
        return safeCall("nativeWindows()", () => nativeWindowStore.getSnapshot().slice(), []);
      },
      /** Host diagnostics for the system window (log tail; tokens redacted). */
      systemWindowLog() {
        return safeCall("systemWindowLog()", () => systemWindowLog(), Promise.resolve(""));
      },
      /** Current independent-window state ({ id, minimized, maximized } or null). */
      appWindow() {
        return safeCall("appWindow()", () => (runtimeState.appWindow === null ? null : Object.assign({}, runtimeState.appWindow)), null);
      },
      /** Toggle performance mode (persisted; reduces animations/observers). */
      setPerformanceMode(flag) {
        return safeCall("setPerformanceMode()", () => setPerformanceMode(flag !== false), false);
      },
      /** Current performance-mode flag. */
      performanceMode() {
        return safeCall("performanceMode()", () => performanceModeOn(), false);
      },
      /** Toggle the live-resize canvas freeze (performance-mode refinement). */
      setResizeFreeze(flag) {
        return safeCall("setResizeFreeze()", () => setResizeFreeze(flag !== false), false);
      },
      resizeFreeze() {
        return safeCall("resizeFreeze()", () => resizeFreezeOn(), true);
      },
      /** Reload the page to pick up an updated client bundle (same as Ctrl+R). */
      reloadClient() {
        return safeCall("reloadClient()", () => { try { location.reload(); } catch {} return true; }, false);
      },
      /** Close and reopen DSH Desktop so changes that need a full restart load. */
      restartApp() {
        return safeCall("restartApp()", () => { restartApplication(); return true; }, false);
      },
      /** Sessions waiting for a second pick before the split starts. */
      pending() {
        return safeCall("pending()", () => pendingSplitStore.ids(), []);
      },
      /** Open the add-split dialog programmatically (footer menu equivalent). */
      openAddSplitDialog() {
        return safeCall("openAddSplitDialog()", () => { openAddSplitDialog("footer"); return true; }, false);
      },
      /** Clear crash counters/safe mode and re-activate the kept tree. */
      retry() {
        return safeCall("retry()", retryWorkspace, false);
      },
      /** Kill switch (persisted): false = never take over the viewport. */
      setEnabled(flag) {
        return safeCall("setEnabled()", () => setEnabled(flag !== false), runtimeState.enabled);
      },
      /** Diagnostics: ids of the entries captured for one slot. */
      composerEntries(name) {
        return safeCall("composerEntries()", () => {
          if (typeof name !== "string" || name === "") return [];
          const out = [];
          for (const entry of capturedEntries(name)) {
            const parts = entryParts(entry);
            const id = parts !== null && parts.options !== null && parts.options !== undefined
              ? parts.options.id : undefined;
            out.push(id !== undefined ? String(id) : "");
          }
          return out;
        }, []);
      },
      /** Shortcut/help data (the "?" card shows the same information). */
      help() {
        return safeCall("help()", helpText, { version: PLUGIN_VERSION, shortcuts: [] });
      },
      /** Open/close the in-plugin help card. */
      setHelpOpen(flag) {
        return safeCall("setHelpOpen()", () => {
          setRuntime({ helpOpen: flag === true, tipVisible: false });
          return runtimeState.helpOpen;
        }, false);
      },
    });
    // Live service seam (diagnostics only): lets the maintainer inspect the
    // right-sidebar controller and the shell layout while split view runs.
    definePublicMember("__svc", {
      value: Object.freeze({
        ctxAlive: () => pluginCtx !== null && pluginCtx !== undefined,
        names() {
          try { return pluginCtx === null ? null : Object.keys(pluginCtx); } catch (error) { return String(error); }
        },
        get(name) {
          try {
            if (pluginCtx === null || typeof pluginCtx.get !== "function") return null;
            return pluginCtx.get(name) ?? null;
          } catch (error) { return { __error: String(error) }; }
        },
      }),
      configurable: true,
    });
    // Read-only test seam: production calls the very same functions, so the
    // logic under test is the logic that runs on the user's host. It is
    // deliberately non-configurable; the fresh per-execution API object (see
    // pluginPublicApi) is what keeps a live bundle replacement from throwing
    // `Cannot redefine property`.
    definePublicMember("__test", {
      value: Object.freeze({
        frameColumns,
        selectFrameColumns,
        computeColumnBounds,
        measureColumnBounds,
        frameChildrenSnapshot,
        chooseConversationProbe,
        conversationProbeCandidates,
        rectSnapshot,
        normalizeTree,
        isValidSessionId,
        noteGeometry,
        operational: () => dsvOperational(),
        // Retain-retry driver seam (1.6.1): the SAME resolver the pane hooks
        // use, driveable with a fake sessions service and short delays.
        createSessionFaceResolver,
        retainRetryDelay,
        RETAIN_RETRY_DELAYS_MS: RETAIN_RETRY_DELAYS_MS.slice(),
        // Composer-chain parity seam (ask/approval cards): the PURE prop
        // assembly the elected chain entry receives, plus the inject-face
        // materializer it feeds (keyedHooks.questionCard => useQuestionCard).
        composerChainProps,
        electComposerChain,
        injectFaceProps,
        MAX_TREE_DEPTH,
        COLUMN_MIN_WIDTH,
        COLUMN_MIN_HEIGHT,
        TESTED_RELEASES: TESTED_RELEASES.slice(),
      }),
      configurable: false,
    });

    // ---------------------------------------------------------------------
    // integrated workspace (overlay constrained to the conversation column)
    // ---------------------------------------------------------------------

    /** The conversation column's usable box, as window-relative insets.
        The shell is a CSS grid `sidebar | conversation | details`; the split
        workspace must live INSIDE the middle track only — never over the
        sidebar (workspace switcher, agent presets live around it), never over
        the details column, and never over desktop-only chrome above/below the
        shell frame (title bars, tab strips) or the 0.2.1 `shell.bottom` row.

        Every edge has an element-rect source first and a computed-style
        fallback; when the two outer edges cannot be resolved with confidence
        the measurement reports `ok: false` and the workspace stays INACTIVE —
        a wrong guess here is how the overlay once covered the whole window
        (nothing selectable) on desktop compositions. Fail-closed.

        The decision itself is a PURE function (`computeColumnBounds`), and the
        DOM adapters below only snapshot rects/flags into it, so the 0.2.0 and
        0.2.1 frame shapes are regression-tested without a DOM (see the
        `window.__dshSplitWorkspace.__test` seam and tests/safety.mjs). */
    function rectSnapshot(rect) {
      return {
        left: rect.left,
        right: rect.right,
        top: rect.top,
        bottom: rect.bottom,
        width: rect.width,
        height: rect.height,
      };
    }

    /** PURE column selection: pick sidebar / centre / details out of the frame's
        layout children. `children` entries are {skip, position, rect, role} and
        are NEVER selected by index or count — the centre is the column under
        the conversation scroller when that probe is available, else the widest
        positive-width column; sidebar/details are the nearest significant
        columns on either side. A full-frame-width SHORT child is a shell ROW
        (0.2.1 `shell.bottom`, 0-height today, populated by other plugins
        tomorrow), never a column. This is what makes the 0.2.1 frame shape
        structurally measurable.

        `role` (0.2.2 shell) marks the columns the shell itself names: "details"
        is the column carrying `data-rightbar-col`, "sidebar" the leading one.
        It is the tie-breaker that cannot drift: the details column can be WIDER
        than the conversation (a wide plan/file preview does exactly that), so
        "widest column wins" pinned the canvas onto the right sidebar whenever
        the stock conversation was not mounted (the split panel selected) — with
        the plan preview open the split then overlapped it and the stock page
        stayed visible on the left. Roles only ever DISQUALIFY a column from
        being the centre; they never invent one. */
    function selectFrameColumns(children, probeRect, viewportWidth) {
      const layout = [];
      const kids = children === null || children === undefined ? [] : children;
      const frameWidth = typeof viewportWidth === "number" && Number.isFinite(viewportWidth) ? viewportWidth : null;
      for (const child of kids) {
        if (child === null || child === undefined) continue;
        if (child.skip === true) continue;
        if (child.position === "absolute" || child.position === "fixed") continue;
        if (child.rect === null || child.rect === undefined) continue;
        // Rows spanning the full frame width are never conversation columns.
        if (frameWidth !== null && child.rect.width >= frameWidth - 2 && child.rect.height < COLUMN_MIN_HEIGHT) continue;
        layout.push(child);
      }
      layout.sort((left, right) => left.rect.left - right.rect.left);
      let center = null;
      if (probeRect !== null && probeRect !== undefined && probeRect.width > 0) {
        const probeX = probeRect.left + probeRect.width / 2;
        for (const column of layout) {
          if (column.rect.width <= 0) continue;
          if (probeX >= column.rect.left - 1 && probeX <= column.rect.right + 1) { center = column; break; }
        }
        // A probe that lands in the details column is a measurement artifact
        // (something inside the preview rendered a conversation scroller).
        if (center !== null && center.role === "details") center = null;
      }
      if (center === null) {
        for (const column of layout) {
          if (column.rect.width <= 0) continue;
          if (column.role === "details") continue;
          if (center === null || column.rect.width > center.rect.width) center = column;
        }
      }
      if (center === null) {
        for (const column of layout) {
          if (column.rect.width <= 0) continue;
          if (center === null || column.rect.width > center.rect.width) center = column;
        }
      }
      if (center === null) center = layout.length > 0 ? layout[0] : null;
      let sidebar = null;
      let details = null;
      if (center !== null) {
        for (const column of layout) {
          if (column === center || column.rect.width <= 0) continue;
          if (column.rect.right <= center.rect.left + 1) {
            if (sidebar === null || column.rect.right > sidebar.rect.right) sidebar = column;
          } else if (column.rect.left >= center.rect.right - 1) {
            if (details === null || column.rect.left < details.rect.left) details = column;
          }
        }
      }
      return { sidebar, center, details, columns: layout };
    }

    /** PURE bounds decision (window-relative insets + confidence).
        Input: { viewportWidth, viewportHeight, frameRect, children, scrollRect,
        fallbackLeft, gridTracks } — all plain data. Vertical insets come from
        the CENTRE column's own rect when known (the shell.bottom row lives
        outside it); horizontal insets come from the columns, with the
        grid-template-columns tracks as a validated fallback: if the
        element-derived box is inconsistent (width below COLUMN_MIN_WIDTH) but
        the grid-derived conversation track is sane, the grid wins. If neither
        is confident the result is ok:false (fail-closed). */
    function computeColumnBounds(input) {
      const out = { left: null, right: null, top: 0, bottom: 0, ok: false, source: "fail-closed" };
      const viewportWidth = input !== null && input !== undefined ? input.viewportWidth : undefined;
      const viewportHeight = input !== null && input !== undefined ? input.viewportHeight : undefined;
      if (typeof viewportWidth !== "number" || !Number.isFinite(viewportWidth)
          || typeof viewportHeight !== "number" || !Number.isFinite(viewportHeight)) return out;
      const frameRect = input.frameRect !== undefined && input.frameRect !== null
        ? { left: input.frameRect.left, top: input.frameRect.top, right: input.frameRect.right, bottom: input.frameRect.bottom }
        : null;
      if (frameRect !== null) {
        out.top = Math.max(0, Math.round(frameRect.top));
        out.bottom = Math.max(0, Math.round(viewportHeight - frameRect.bottom));
      }
      const probeRect = input.scrollRect !== undefined && input.scrollRect !== null ? input.scrollRect : null;
      const selection = selectFrameColumns(input.children, probeRect, viewportWidth);
      const center = selection.center;
      const centerRect = center !== null && center !== undefined ? center.rect : null;
      if (centerRect !== null && centerRect.height > 0) {
        out.top = Math.max(0, Math.round(centerRect.top));
        out.bottom = Math.max(0, Math.round(viewportHeight - centerRect.bottom));
      }
      let elementLeft = null;
      let elementRight = null;
      if (centerRect !== null) {
        elementLeft = selection.sidebar !== null ? Math.round(selection.sidebar.rect.right) : Math.round(centerRect.left);
        elementRight = selection.details !== null
          ? Math.max(0, Math.round(viewportWidth - selection.details.rect.left))
          : Math.max(0, Math.round(viewportWidth - centerRect.right));
      }
      const fallbackLeft = typeof input.fallbackLeft === "number" && Number.isFinite(input.fallbackLeft) ? input.fallbackLeft : null;
      if (elementLeft === null) elementLeft = fallbackLeft;
      // grid-template-columns fallback, validated below instead of trusted.
      let gridLeft = null;
      let gridRight = null;
      const tracks = Array.isArray(input.gridTracks)
        ? input.gridTracks.filter((value) => typeof value === "number" && Number.isFinite(value))
        : [];
      if (tracks.length >= 2 && frameRect !== null) {
        gridLeft = Math.round(frameRect.left + tracks[0]);
        gridRight = Math.max(0, Math.round(viewportWidth - (frameRect.left + tracks[0] + tracks[1])));
      }
      const measure = (left, right) => {
        if (left === null || right === null) return null;
        if (!Number.isFinite(left) || !Number.isFinite(right)) return null;
        const width = viewportWidth - left - right;
        const height = viewportHeight - out.top - out.bottom;
        return width >= COLUMN_MIN_WIDTH && height >= COLUMN_MIN_HEIGHT ? width : null;
      };
      let left = elementLeft;
      let right = elementRight;
      if (measure(left, right) === null && measure(gridLeft, gridRight) !== null) {
        left = gridLeft;
        right = gridRight;
        out.source = "grid";
      } else if (measure(left, right) !== null) {
        out.source = "elements";
      }
      if (left === null || !Number.isFinite(left)) return out;
      if (right === null || !Number.isFinite(right)) right = 0;
      out.left = Math.max(0, Math.round(left));
      out.right = Math.max(0, Math.round(right));
      const width = viewportWidth - out.left - out.right;
      const height = viewportHeight - out.top - out.bottom;
      out.ok = width >= COLUMN_MIN_WIDTH && height >= COLUMN_MIN_HEIGHT;
      out.width = width;
      out.height = height;
      return out;
    }

    /** DOM: true for frame children that are shell chrome, not layout columns.
        `data-shell-overlay` is the overlay layer; `data-shell-bottom` is the
        0.2.1 `shell.bottom` row (a fourth static child — treating it as the
        details column made the measured conversation width negative, so the
        workspace never activated on 0.2.1); `data-shell-leading` is the macOS
        titlebar seat; `data-side` marks the column drag handles. Positioned
        children (overlay layer, split handles) are transparent to layout by
        definition. */
    function isFrameChromeChild(el) {
      try {
        if (el.hasAttribute("data-shell-overlay")
            || el.hasAttribute("data-shell-bottom")
            || el.hasAttribute("data-shell-leading")
            || el.hasAttribute("data-side")) return true;
      } catch {}
      try {
        const position = window.getComputedStyle(el).position;
        if (position === "absolute" || position === "fixed") return true;
      } catch {}
      return false;
    }

    /** The shell frame's real layout column ELEMENTS, in visual order. Used to
        choose what to observe; the measured decision goes through
        computeColumnBounds/selectFrameColumns. */
    function frameColumns(frame) {
      const columns = [];
      if (frame === null || frame === undefined) return columns;
      const kids = frame.children;
      if (kids === null || kids === undefined) return columns;
      for (let i = 0; i < kids.length; i += 1) {
        const kid = kids[i];
        if (kid === null || kid === undefined) continue;
        if (isFrameChromeChild(kid)) continue;
        columns.push(kid);
      }
      columns.sort((left, right) => {
        try { return left.getBoundingClientRect().left - right.getBoundingClientRect().left; } catch { return 0; }
      });
      return columns;
    }

    /** DOM snapshot of the frame's children → pure-data input for the decision. */
    function frameChildrenSnapshot(frame) {
      const children = [];
      if (frame === null || frame === undefined) return children;
      const kids = frame.children;
      if (kids === null || kids === undefined) return children;
      for (let i = 0; i < kids.length; i += 1) {
        const kid = kids[i];
        if (kid === null || kid === undefined) continue;
        let position = "static";
        try { position = window.getComputedStyle(kid).position; } catch {}
        let rect = null;
        try { rect = rectSnapshot(kid.getBoundingClientRect()); } catch {}
        // Shell-named columns: the details column carries data-rightbar-col
        // (see selectFrameColumns — "widest column" is not trustworthy when a
        // wide preview is open). Everything else stays unlabeled.
        let role = null;
        try {
          if (kid.matches("[data-rightbar-col]") || kid.querySelector("[data-rightbar-col]") !== null) role = "details";
        } catch {}
        children.push({ skip: isFrameChromeChild(kid), position, rect, role });
      }
      return children;
    }

    /** The STOCK conversation scroller: the first `[data-conversation-scroll]`
        that does NOT live inside this plugin's own canvas.

        Panes re-host the stock ChatView, so on some host builds the pane's own
        scroller carries the same marker as the stock page's. A probe that
        samples a PANE scroller is self-referential: the column under it is
        whatever column the overlay already covers, so the measurement feeds
        itself and a single bad frame becomes permanent. Excluding everything
        inside `.dsv-overlay` removes that failure mode by construction.

        The reproduced plan-mode failure was the sibling case: with the split
        PANEL selected there is no stock scroller at all, and the "widest column
        is the conversation column" fallback picked the wider details column
        (the plan preview, 680px vs 552px). Both are fixed — here, and by the
        `role: "details"` disqualification in selectFrameColumns.

        `candidates` is `[{ rect, inCanvas }]` (pure data, for the offline test
        seam); returns the first rect outside the canvas, else null. */
    function chooseConversationProbe(candidates) {
      const list = Array.isArray(candidates) ? candidates : [];
      for (const candidate of list) {
        if (candidate === null || candidate === undefined) continue;
        if (candidate.inCanvas === true) continue;
        if (candidate.rect === null || candidate.rect === undefined) continue;
        return candidate.rect;
      }
      return null;
    }

    /** Snapshot every conversation scroller with its canvas membership. */
    function conversationProbeCandidates() {
      const out = [];
      let nodes = [];
      try { nodes = document.querySelectorAll("[data-conversation-scroll]"); } catch { nodes = []; }
      for (const node of nodes) {
        let inCanvas = false;
        try {
          inCanvas = typeof node.closest === "function" && node.closest(".dsv-overlay") !== null;
        } catch {}
        let rect = null;
        try { rect = rectSnapshot(node.getBoundingClientRect()); } catch { rect = null; }
        out.push({ inCanvas, rect });
      }
      return out;
    }

    function measureColumnBounds() {
      let frameRect = null;
      let children = [];
      let scrollRect = null;
      let fallbackLeft = null;
      let gridTracks = [];
      try {
        const overlayLayer = document.querySelector("[data-shell-overlay]");
        const frame = overlayLayer !== null && overlayLayer.parentElement !== null ? overlayLayer.parentElement : null;
        if (frame !== null) {
          try { frameRect = rectSnapshot(frame.getBoundingClientRect()); } catch { frameRect = null; }
          children = frameChildrenSnapshot(frame);
          const cols = getComputedStyle(frame).gridTemplateColumns;
          const tracks = String(cols).match(/(\d+(?:\.\d+)?)px/g);
          if (tracks !== null) gridTracks = tracks.map((value) => parseFloat(value));
        }
      } catch {}
      try {
        const probe = chooseConversationProbe(conversationProbeCandidates());
        if (probe !== null) {
          scrollRect = probe;
          fallbackLeft = probe.left;
        } else {
          const aside = document.querySelector("aside");
          if (aside !== null) fallbackLeft = aside.getBoundingClientRect().right;
        }
      } catch {}
      return computeColumnBounds({
        viewportWidth: window.innerWidth,
        viewportHeight: window.innerHeight,
        frameRect,
        children,
        scrollRect,
        fallbackLeft,
        gridTracks,
      });
    }

    /** The conversation column as a plain rect (for the drag bridge's zone
        math — zoneFor reads left/top/width/height only). */
    function columnRect() {
      const bounds = measureColumnBounds();
      if (bounds.left === null) return null;
      const left = bounds.left;
      const top = bounds.top;
      const width = window.innerWidth - bounds.left - bounds.right;
      const height = window.innerHeight - bounds.top - bounds.bottom;
      return { left, top, width, height };
    }

    /** The right-sidebar controller / shell layout, read defensively: they are
       optional services (a Web host may not load the sidebar plugin). */
    function rightbarService() {
      try {
        return pluginCtx !== null && pluginCtx !== undefined && typeof pluginCtx.get === "function"
          ? (pluginCtx.get("sidebarRight") ?? null)
          : null;
      } catch { return null; }
    }
    function rightbarLayout() {
      try {
        return pluginCtx !== null && pluginCtx !== undefined && typeof pluginCtx.get === "function"
          ? (pluginCtx.get("layout") ?? null)
          : null;
      } catch { return null; }
    }

    /** Width-based state of the stock right sidebar; the split toolbar shows
        the same open/collapse control the stock header would. */
    function rightbarIsOpen() {
      const column = document.querySelector("[data-rightbar-col]");
      return column !== null && column.getBoundingClientRect().width > 1;
    }

    // ---------------------------------------------------------------------
    // in-pane file references (click a file chip / image attachment)
    //
    // A re-hosted ChatView receives `openFile`, `loadImage` and friends from its
    // entry inject. Those faces exist on every supported host, but the plugin
    // used to substitute a resolved `null` whenever the capture missed one — so
    // in a pane a file chip click could silently do NOTHING (the reader cannot
    // tell "nothing to preview" from "the click was swallowed"), and image
    // attachments in the transcript stayed empty boxes. Both are reimplemented
    // here from the public services, mirroring the stock implementations:
    //   openFile -> `ctx.sidebarRight.openResource(dsh-resource://file/…)`
    //   loadImage -> `ctx.uiConversation.imageUrl(sessionId, attachment)`
    // The address format is the host's own (`dsh-resource://file/session/<id>/
    // <path>`), so the stock file preview tab renders it exactly like a stock
    // click — the split canvas is unaffected because the preview lives in the
    // right sidebar column, not over the panes.
    // ---------------------------------------------------------------------

    const FILE_ADDRESS_PREFIX = "dsh-resource://file/";

    function encodeFileSegment(segment) {
      return encodeURIComponent(String(segment)).replace(/%3A/gi, ":");
    }
    function encodeFilePath(path) {
      return String(path).split("/").map(encodeFileSegment).join("/");
    }
    function isWindowsStyleFilePath(value) {
      return /^[A-Za-z]:[/\\]/.test(String(value)) || String(value).startsWith("\\\\");
    }
    function isAbsoluteFilePath(value) {
      return String(value).startsWith("/") || isWindowsStyleFilePath(value);
    }
    /** Resolve a possibly-relative path against the session working directory. */
    function resolvePanePath(cwd, path) {
      const raw = String(path === undefined || path === null ? "" : path);
      if (isAbsoluteFilePath(raw)) return raw;
      if (typeof cwd !== "string" || cwd === "") return raw;
      const separator = isWindowsStyleFilePath(cwd) && cwd.indexOf("\\") !== -1 ? "\\" : "/";
      return String(cwd).replace(/[/\\]+$/, "") + separator + raw.replace(/^(?:\.?[/\\])+/, "");
    }
    /** The stock file-resource address for one path in one session. */
    function paneFileAddress(sessionId, cwd, path) {
      const normalized = String(path === undefined || path === null ? "" : path).replace(/\\/g, "/");
      let relative = normalized;
      if (isAbsoluteFilePath(normalized)) {
        const root = typeof cwd === "string" ? cwd.replace(/\\/g, "/").replace(/\/+$/, "") : "";
        if (root !== "" && normalized === root) relative = "";
        else if (root !== "" && normalized.indexOf(root + "/") === 0) relative = normalized.slice(root.length + 1);
      }
      relative = relative.replace(/^(?:\.\/)+/, "");
      return FILE_ADDRESS_PREFIX + "session/" + encodeFileSegment(sessionId) + "/" + encodeFilePath(relative);
    }
    /** The session's working directory, from the list row or its projection. */
    function paneWorkingDirectory(sessionId, session) {
      let cwd = "";
      try {
        const list = sessionsListSource !== undefined && sessionsListSource !== null && typeof sessionsListSource.getSnapshot === "function"
          ? sessionsListSource.getSnapshot()
          : null;
        const row = list !== null && list.byId !== undefined ? list.byId[sessionId] : undefined;
        if (row !== undefined && row !== null && typeof row.cwd === "string") cwd = row.cwd;
      } catch {}
      if (cwd === "") {
        try {
          const face = session !== undefined && session !== null && session.projections !== undefined
            ? session.projections.faceOf("workingDirectory")
            : undefined;
          const value = face !== undefined && face !== null && typeof face.getSnapshot === "function" ? face.getSnapshot() : undefined;
          if (typeof value === "string") cwd = value;
        } catch {}
      }
      return cwd;
    }
    /** Open one file reference in the stock right-sidebar preview. Returns a
        promise that always resolves (the stock ChatView awaits it). */
    function openPaneFile(sessionId, session, path, options) {
      return Promise.resolve().then(() => {
        if (typeof path !== "string" || path === "") return null;
        if (typeof isValidSessionId === "function" && !isValidSessionId(sessionId)) return null;
        const cwd = paneWorkingDirectory(sessionId, session);
        const url = paneFileAddress(sessionId, cwd, resolvePanePath(cwd, path));
        const line = options !== null && options !== undefined && options.line !== undefined ? options.line : undefined;
        const sr = rightbarService();
        try {
          if (sr !== null && sr !== undefined && typeof sr.openResource === "function") {
            sr.openResource(url, line === undefined ? undefined : { params: { line } });
            return url;
          }
        } catch (error) {
          try { console.warn(LOG_PREFIX + " could not open the file preview in the right sidebar:", String(error).slice(0, 160)); } catch {}
        }
        // No right sidebar on this host: at least take the reader somewhere
        // real instead of swallowing the click.
        try { window.open(url, "_blank", "noopener,noreferrer"); } catch {}
        return url;
      });
    }
    /** Resolve one attachment's image URL through the stock conversation face. */
    function paneImageUrl(sessionId, attachment) {
      return Promise.resolve().then(() => {
        try {
          const svc = pluginCtx !== null && pluginCtx !== undefined && typeof pluginCtx.get === "function"
            ? pluginCtx.get("uiConversation")
            : null;
          if (svc !== null && svc !== undefined && typeof svc.imageUrl === "function") {
            return svc.imageUrl(sessionId, attachment);
          }
        } catch {}
        return null;
      });
    }

    /** The repair path used when a stock control is stale. A split/exit used to
       leave the sidebar-right store's `expanded` flag out of step with the live
       column: the corner button either vanished (store said open, column was
       closed) or swallowed clicks (it wrote to a seat nobody rendered). The
       controller face and the shell layout still know the truth, so open the
       column through them and let the seat re-adopt its store. */
    function rightbarForce(open) {
      const sr = rightbarService();
      const layout = rightbarLayout();
      let expanded = null;
      try { expanded = typeof sr?.isExpanded === "function" ? sr.isExpanded() : null; } catch {}
      try {
        if (open) {
          // The shell layout is authoritative for SHOWING the column: opening
          // it first also covers the case where the seat's own store says
          // "expanded" but its React tree never rendered. Then align the store
          // so the collapsed button / panel agree with the visible column.
          if (layout !== null && typeof layout.openRightbar === "function") {
            layout.openRightbar(true, false);
          }
          if (expanded === false && typeof sr?.toggleExpanded === "function") sr.toggleExpanded();
          return;
        }
        if (layout !== null && typeof layout.closeRightbar === "function") {
          layout.closeRightbar();
        }
        if (expanded === true && typeof sr?.toggleExpanded === "function") sr.toggleExpanded();
      } catch (error) {
        console.warn(LOG_PREFIX, "rightbar repair failed", error);
      }
    }

    // One scheduled repair at a time: a stock click and the toolbar's own
    // fallback must not toggle the column twice.
    let rightbarRepairTimer = 0;
    let rightbarRepairWant = null;
    function scheduleRightbarRepair(open, delay) {
      rightbarRepairWant = open;
      if (rightbarRepairTimer !== 0) window.clearTimeout(rightbarRepairTimer);
      rightbarRepairTimer = window.setTimeout(() => {
        rightbarRepairTimer = 0;
        const want = rightbarRepairWant;
        rightbarRepairWant = null;
        if (want === null || rightbarIsOpen() === want) return;
        rightbarForce(want);
      }, delay === undefined ? 280 : delay);
    }

    /** Stock expand/collapse controls can be dead after a split teardown.
        Watch their clicks in the capture phase and repair a no-op after the
        animation window; a control that worked is simply left alone. */
    function onRightbarStockClick(event) {
      try {
        if (runtimeState.enabled !== true) return;
        const target = event.target;
        if (target === null || target === undefined || typeof target.closest !== "function") return;
        if (target.closest("[data-sidebar-right-expand]") !== null) {
          scheduleRightbarRepair(true, 300);
          return;
        }
        if (target.closest("[data-sidebar-right-toggle]") !== null) {
          scheduleRightbarRepair(false, 300);
        }
      } catch {}
    }

    /** Self-heal the "expanded but closed, with no way back" state: the store
        says the panel is open, the column is 0 wide and no expand button is
        rendered. Honor the stored state by opening the panel (which also
        restores its own collapse control). */
    function rightbarSelfHeal() {
      try {
        if (runtimeState.enabled !== true) return;
        if (rightbarIsOpen()) return;
        if (document.querySelector("[data-sidebar-right-expand]") !== null) return;
        const sr = rightbarService();
        if (sr === null || typeof sr.isExpanded !== "function") return;
        if (sr.isExpanded() !== true) return;
        rightbarForce(true);
      } catch {}
    }

    function toggleRightbar() {
      try {
        const open = rightbarIsOpen();
        const want = !open;
        // Use the stock controls first: they act on the seat the user sees and
        // the Open button also runs the default-page seeding.
        if (open) {
          const collapse = document.querySelector("[data-sidebar-right-toggle]");
          if (collapse !== null && collapse !== undefined) {
            collapse.click();
            scheduleRightbarRepair(want, 300);
            return;
          }
        } else {
          const expands = Array.prototype.slice.call(document.querySelectorAll("[data-sidebar-right-expand]"));
          const stock = expands.find((button) => button.closest(".dsv-pane") === null);
          if (stock !== undefined) {
            stock.click();
            scheduleRightbarRepair(want, 300);
            return;
          }
        }
        rightbarForce(want);
      } catch (error) {
        console.warn(LOG_PREFIX, "rightbar toggle failed", error);
      }
    }
    function useRightbarOpen() {
      const [open, setOpen] = React.useState(rightbarIsOpen);
      const performanceMode = useRuntime().performance === true;
      React.useEffect(() => {
        let column = null;
        let observer = null;
        let timer = 0;
        const sync = () => {
          setOpen(rightbarIsOpen());
          const next = document.querySelector("[data-rightbar-col]");
          if (next === column) return;
          column = next;
          if (observer !== null) {
            try { observer.disconnect(); } catch {}
            observer = null;
          }
          if (column !== null && typeof ResizeObserver === "function") {
            observer = new ResizeObserver(sync);
            try { observer.observe(column); } catch {}
          }
        };
        sync();
        // The column can be created/removed by the stock layout; a cheap
        // low-frequency re-scan re-attaches the observer and catches toggles
        // that did not go through this plugin's button.
        timer = window.setInterval(sync, performanceMode ? 3500 : 800);
        window.addEventListener("resize", sync);
        return () => {
          window.clearInterval(timer);
          window.removeEventListener("resize", sync);
          if (observer !== null) {
            try { observer.disconnect(); } catch {}
          }
        };
      }, [performanceMode]);
      return open;
    }
    /** Two distinct right-sidebar glyphs: a right chevron while the panel is
        closed (the click opens it) and a left chevron while it is open (the
        click collapses it). The frame stays the panel-with-divider shared with
        the stock control so the two read as the same affordance. */
    function RightbarIcon({ open }) {
      return h("svg", {
        width: 16, height: 16, viewBox: "0 0 16 16", fill: "none",
        "aria-hidden": "true", strokeWidth: 1,
      },
        h("rect", {
          x: 1.5, y: 1.5, width: 13, height: 13, rx: 2.5,
          stroke: "currentColor",
          fill: open === true ? "currentColor" : "none",
          fillOpacity: open === true ? 0.12 : 0,
        }),
        h("path", { d: "M5.5 2V14", stroke: "currentColor" }),
        h("path", {
          d: open === true ? "M10.8 6.1L8.6 8l2.2 1.9" : "M8.6 6.1L10.8 8l-2.2 1.9",
          stroke: "currentColor", strokeLinecap: "round", strokeLinejoin: "round",
        }));
    }

    function LayoutBar() {
      const state = useTree();
      const rightbarOpen = useRightbarOpen();
      const barRef = React.useRef(null);
      // 0 = full, 1 = hide the "布局" label, 2 = hide the count as well.
      // The bar keeps a fixed 32px height; labels are never allowed to wrap.
      const [compact, setCompact] = React.useState(0);
      React.useEffect(() => {
        const el = barRef.current;
        if (el === null) return undefined;
        const update = () => {
          const width = el.clientWidth;
          const next = width < 400 ? 2 : width < 520 ? 1 : 0;
          setCompact((previous) => (previous === next ? previous : next));
        };
        update();
        if (typeof ResizeObserver !== "function") {
          window.addEventListener("resize", update);
          return () => window.removeEventListener("resize", update);
        }
        const observer = new ResizeObserver(update);
        observer.observe(el);
        return () => observer.disconnect();
      }, []);
      const count = state.root === null ? 0 : leafOf(state.root, []).length;
      return h("div", {
        ref: barRef,
        className: "dsv-layout-bar",
        "data-plugin": PLUGIN_ID,
        "data-window-drag": true,
        ...(compact === 0 ? {} : { "data-compact": String(compact) }),
      },
        h("div", { className: "dsv-layout-dragfill", "data-window-drag": true, "aria-hidden": "true" }),
        h("span", { className: "dsv-layout-title" }, t("layoutLabel")),
        h("span", { className: "dsv-layout-count", title: t("layoutLabel") }, String(count)),
        // The empty stretch of the bar is the window's drag region, like the
        // stock titlebar — buttons around it stay clickable (the global
        // [data-window-drag] rule makes interactive children no-drag).
        h("span", { className: "dsv-layout-spacer", "data-window-drag": true }),
        h("button", {
          type: "button",
          className: "dsv-layout-icon" + (rightbarOpen ? " is-open" : ""),
          title: rightbarOpen ? t("rightbarClose") : t("rightbarOpen"),
          "aria-label": rightbarOpen ? t("rightbarClose") : t("rightbarOpen"),
          "aria-pressed": rightbarOpen ? "true" : "false",
          "data-open": rightbarOpen ? "true" : "false",
          onClick: toggleRightbar,
        }, h(RightbarIcon, { open: rightbarOpen })),
        h("button", {
          type: "button", className: "dsv-layout-exit", title: t("minimizeSplit"),
          onClick: minimizeWorkspace,
        }, t("minimizeSplit")),
        h("button", {
          type: "button", className: "dsv-layout-exit", title: t("exitSplit"),
          onClick: exitWorkspace,
        }, t("exitSplit")),
      );
    }

    // ---------------------------------------------------------------------
    // third-party composer-anchored overlay compatibility
    //
    // Prompt-enhancement plugins address the composer with GLOBAL lookups:
    // `document.querySelector("[data-composer-card]")` (dsh-prompt-history's
    // ghost/prediction overlay, dsh-agent-preset's anchor) or a keydown
    // handler scoped through `anchor.closest("[data-composer-card]")`. Those
    // selectors were written for the stock single-composer page. In split
    // view the hidden stock page still owns the FIRST composer card in
    // document order, so such a plugin measured the covered composer and
    // painted its suggestion at the stock position (or, with several panes,
    // at the first pane rather than the focused one).
    //
    // The bridge keeps the selector truthful without touching third-party
    // code: every pane card gets `data-dsv-composer-card` for this plugin's
    // own measurements, the hidden stock card loses `data-composer-card`
    // while split is active, and only the FOCUSED pane card carries
    // `data-composer-card`. A plugin's global query therefore resolves to
    // the pane the user is typing in, on focus, before the next keydown.
    // Attribute values are restored on deactivate.
    // ---------------------------------------------------------------------
    let composerAnchorBridge = null;

    function paneCardOf(pane) {
      try {
        return pane.querySelector("[data-dsv-composer-card], [data-composer-card]");
      } catch { return null; }
    }

    function installComposerAnchorBridge() {
      if (composerAnchorBridge !== null) {
        composerAnchorBridge.refresh();
        return composerAnchorBridge;
      }
      const state = {
        activePane: null,
        stock: new Map(), // stock card -> was it originally marked?
        seat: null,
        seatObserver: null,
        seatFrame: 0,
        timer: 0,
        lastSyncAt: 0,
      };
      // Scoped global selectors: prompt-enhancement plugins read the
      // transcript with document.querySelector(All) (dsh-prompt-history's
      // buildContext reads [data-chat-anchor-key], its observer watches
      // [data-conversation-scroll]). Those globals resolve to the hidden
      // stock page or the first/last pane, so a pane predicted from another
      // conversation. While split is active the same selectors resolve inside
      // the ACTIVE pane; every other selector is untouched.
      const nativeDocumentQuerySelector = document.querySelector.bind(document);
      const nativeDocumentQuerySelectorAll = document.querySelectorAll.bind(document);
      const SCOPED_GLOBAL_SELECTORS = new Set([
        "[data-conversation-scroll]",
        "[data-chat-anchor-key]",
        "[data-conversation-content]",
        "[data-conversation-session]",
      ]);
      function scopedGlobalQuery(selector, all) {
        const pane = state.activePane;
        if (pane !== null && pane.isConnected && typeof selector === "string" && SCOPED_GLOBAL_SELECTORS.has(selector)) {
          try {
            return all ? pane.querySelectorAll(selector) : pane.querySelector(selector);
          } catch {}
        }
        return all ? nativeDocumentQuerySelectorAll(selector) : nativeDocumentQuerySelector(selector);
      }
      try {
        document.querySelector = function querySelector(selector) { return scopedGlobalQuery(String(selector), false); };
        document.querySelectorAll = function querySelectorAll(selector) { return scopedGlobalQuery(String(selector), true); };
      } catch {}

      const observer = typeof MutationObserver === "function"
        ? new MutationObserver((records) => {
            for (const record of records) {
              const card = record.target;
              if (card === null || card === undefined || !(card instanceof Element)) continue;
              // React owns the stock composer and re-applies its declarative
              // attr on some updates; the covered card must stay unmarked.
              if (card.closest(".dsv-pane") === null && card.hasAttribute("data-composer-card")) {
                card.removeAttribute("data-composer-card");
              }
            }
          })
        : null;

      if (typeof MutationObserver === "function") {
        state.seatObserver = new MutationObserver(() => {
          if (state.seatFrame !== 0) return;
          // Perf mode: streaming mutates the overlay continuously. Sync at most
          // twice a second instead of once per animation frame.
          if (performanceModeOn()) {
            const now = Date.now();
            if (now - state.lastSyncAt < 500) return;
            state.lastSyncAt = now;
          }
          const run = () => { state.seatFrame = 0; sync(); };
          state.seatFrame = typeof requestAnimationFrame === "function"
            ? requestAnimationFrame(run)
            : setTimeout(run, 0);
        });
      }

      /** Drop the page-singleton prediction before its pane stops being the
          active one. dsh-prompt-history owns ONE module-level ghost node; its
          Escape handler is the only public way to reset that node before the
          inactive instance unmounts. */
      function dismissComposerPrediction(pane) {
        if (pane === null || pane === undefined || !pane.isConnected) return;
        const input = pane.querySelector("[data-composer-input]");
        if (input === null) return;
        try {
          input.dispatchEvent(new KeyboardEvent("keydown", {
            key: "Escape", code: "Escape", bubbles: true, cancelable: true,
          }));
        } catch {}
      }

      function publishActivePane() {
        const pane = state.activePane;
        const id = pane !== null && pane.isConnected ? pane.getAttribute("data-dsv-pane") : null;
        setActiveComposerPaneId(id);
        try { composerChainDebug.activePane = id; } catch {}
      }

      function paneForTarget(target) {
        if (target === null || target === undefined || typeof target.closest !== "function") return null;
        return target.closest(".dsv-pane[data-dsv-pane]");
      }

      /** Re-scan when the stock composer is remounted behind the overlay
          (session switches replace the card). Observing only the stock
          composer seat keeps transcript streaming out of this path. */
      function watchStockSeat(card) {
        const seat = card.closest("[data-composer-seat]");
        if (seat === null || seat === state.seat || state.seatObserver === null) return;
        if (state.seat !== null) {
          try { state.seatObserver.disconnect(); } catch {}
        }
        state.seat = seat;
        try { state.seatObserver.observe(seat, { childList: true, subtree: true }); } catch {}
      }

      function adoptStock(card) {
        if (card === null || card === undefined) return;
        if (!state.stock.has(card)) {
          state.stock.set(card, card.hasAttribute("data-composer-card"));
          if (observer !== null) {
            try { observer.observe(card, { attributes: true, attributeFilter: ["data-composer-card"] }); } catch {}
          }
          watchStockSeat(card);
        }
        if (card.hasAttribute("data-composer-card")) card.removeAttribute("data-composer-card");
      }

      function paneCards() {
        const out = [];
        for (const pane of document.querySelectorAll(".dsv-pane[data-dsv-pane]")) {
          const card = paneCardOf(pane);
          if (card === null) continue;
          if (!card.hasAttribute("data-dsv-composer-card")) card.setAttribute("data-dsv-composer-card", "");
          out.push({ pane, card });
        }
        return out;
      }

      function sync() {
        const cards = paneCards();
        if (state.activePane === null || !state.activePane.isConnected) {
          state.activePane = document.querySelector(".dsv-pane.focused") || (cards.length > 0 ? cards[0].pane : null);
        }
        for (const entry of cards) {
          if (entry.pane === state.activePane) {
            if (!entry.pane.hasAttribute("data-dsv-composer-active")) entry.pane.setAttribute("data-dsv-composer-active", "");
            if (!entry.card.hasAttribute("data-composer-card")) entry.card.setAttribute("data-composer-card", "true");
          } else {
            if (entry.pane.hasAttribute("data-dsv-composer-active")) entry.pane.removeAttribute("data-dsv-composer-active");
            if (entry.card.hasAttribute("data-composer-card")) entry.card.removeAttribute("data-composer-card");
          }
        }
        for (const card of document.querySelectorAll("[data-composer-card]")) {
          if (card.closest(".dsv-pane") === null) adoptStock(card);
        }
        publishActivePane();
      }

      function refresh() {
        // New panes arrive after tree commits; pick up their cards and, when
        // the previous active pane is gone, fall back to the focused one.
        sync();
      }

      function activate(pane) {
        if (pane === null || pane === undefined || !pane.isConnected) return;
        if (state.activePane === pane) { sync(); return; }
        dismissComposerPrediction(state.activePane);
        state.activePane = pane;
        sync();
      }

      const onFocusIn = (event) => { activate(paneForTarget(event.target)); };
      const onPointerDown = (event) => { activate(paneForTarget(event.target)); };

      /** Accept a visible dsh-prompt-history prediction for the ACTIVE pane.
          The plugin's own Tab handler lives on the document and its hidden
          stock copy would write the first pane; this runs at window capture,
          stops every downstream handler, clears the shared ghost and writes
          the active pane's draft through its own inputActions. */
      const onSuggestionAccept = (event) => {
        if (event.key !== "Tab" && event.key !== "ArrowRight") return;
        if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
        const pane = paneForTarget(event.target);
        if (pane === null || pane !== state.activePane) return;
        const input = pane.querySelector("[data-composer-input]");
        if (input === null || String(input.textContent || "").trim() !== "") return;
        const ghost = document.querySelector(".dsh-ph-suggest");
        if (ghost === null || ghost.classList.contains("dsh-ph-suggest--pending")) return;
        const textEl = ghost.querySelector(".dsh-ph-suggest-text");
        const text = textEl !== null ? String(textEl.textContent || "").trim()
          : String(ghost.textContent || "").replace(/\s*(?:按\s*Tab\s*键?接受|Press\s+Tab[^ ]*).*$/i, "").trim();
        if (text === "") return;
        const actions = composerActionsBySession.get(pane.getAttribute("data-dsv-pane"));
        if (actions === undefined || typeof actions.setDraft !== "function") return;
        event.preventDefault();
        event.stopImmediatePropagation();
        // Clear the plugin's shared ghost first, then write this pane's draft.
        try {
          input.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", code: "Escape", bubbles: true, cancelable: true }));
        } catch {}
        try { actions.setDraft(text); } catch {}
      };
      window.addEventListener("keydown", onSuggestionAccept, true);

      document.addEventListener("focusin", onFocusIn, true);
      document.addEventListener("pointerdown", onPointerDown, true);
      refresh();
      // A pane composer can be remounted by a session/view switch without a
      // focus change. Re-assert the marker cheaply (writes only when needed)
      // so a global lookup can never fall back to the hidden stock card.
      state.timer = window.setInterval(sync, 1000);
      // Panes mount in stages (the composer can appear a frame after the
      // frame); one deferred pass catches that without a permanent observer.
      let late = 0;
      if (typeof window !== "undefined" && typeof window.setTimeout === "function") {
        late = window.setTimeout(refresh, 120);
      }

      function dispose() {
        try {
          document.querySelector = nativeDocumentQuerySelector;
          document.querySelectorAll = nativeDocumentQuerySelectorAll;
        } catch {}
        window.removeEventListener("keydown", onSuggestionAccept, true);
        document.removeEventListener("focusin", onFocusIn, true);
        document.removeEventListener("pointerdown", onPointerDown, true);
        composerActionsBySession.clear();
        if (observer !== null) { try { observer.disconnect(); } catch {} }
        if (state.seatObserver !== null) { try { state.seatObserver.disconnect(); } catch {} }
        if (state.timer !== 0) { try { window.clearInterval(state.timer); } catch {} state.timer = 0; }
        if (state.seatFrame !== 0) {
          try {
            if (typeof cancelAnimationFrame === "function") cancelAnimationFrame(state.seatFrame);
            else clearTimeout(state.seatFrame);
          } catch {}
          state.seatFrame = 0;
        }
        if (late !== 0) { try { window.clearTimeout(late); } catch {} }
        // Restore the stock page's marker and re-mark every pane card: the
        // workspace is leaving, so the stock card must own the selector again.
        for (const [card, had] of state.stock) {
          if (!card.isConnected) continue;
          if (had && !card.hasAttribute("data-composer-card")) card.setAttribute("data-composer-card", "true");
        }
        for (const pane of document.querySelectorAll(".dsv-pane[data-dsv-pane]")) {
          const card = paneCardOf(pane);
          if (card !== null && !card.hasAttribute("data-composer-card")) card.setAttribute("data-composer-card", "true");
          pane.removeAttribute("data-dsv-composer-active");
        }
        setActiveComposerPaneId(null);
        composerAnchorBridge = null;
      }

      composerAnchorBridge = { refresh, sync, dispose, state };
      return composerAnchorBridge;
    }

    /** Refcounted bridge ownership: the split body and the float layer can
        both host pane composers, and whichever unmounts last disposes. */
    let composerAnchorBridgeRefs = 0;
    function acquireComposerAnchorBridge() {
      installComposerAnchorBridge();
      composerAnchorBridgeRefs += 1;
      let released = false;
      return () => {
        if (released) return;
        released = true;
        composerAnchorBridgeRefs = Math.max(0, composerAnchorBridgeRefs - 1);
        if (composerAnchorBridgeRefs === 0 && composerAnchorBridge !== null) {
          try { composerAnchorBridge.dispose(); } catch {}
          composerAnchorBridge = null;
        }
      };
    }

    const WorkspaceBody = React.memo(function WorkspaceBody({ generation }) {
      const state = useTree();
      React.useLayoutEffect(() => {
        const release = acquireComposerAnchorBridge();
        return release;
      }, []);
      // A pane add/close/move mounts new composer cards after this commit.
      React.useEffect(() => {
        if (composerAnchorBridge !== null) composerAnchorBridge.refresh();
      }, [state.root]);
      return h(
        "div",
        { className: "dsv-body-column" },
        h(LayoutBar, {}),
        h(
          "div",
          { className: "dsv-body" + (state.root !== null && state.root.t === "leaf" ? " flush" : "") },
          h(Canvas, { generation }),
        ),
      );
    });

    /** Top-level fail containment: if the workspace itself throws (a desktop
        service quirk, a faces mismatch), it isolates itself and the stock view
        keeps the viewport. 1.6.0: the crash also enters SAFE MODE with the tree
        KEPT (the chip offers Retry/Disable), so a deterministic crash can never
        loop the boot even though the persisted tree is still installed. */
    class WorkspaceBoundary extends React.Component {
      constructor(props) {
        super(props);
        this.state = { failed: false };
      }
      static getDerivedStateFromError() {
        return { failed: true };
      }
      componentDidCatch(error) {
        noteFailure("workspace", error);
        enterSafeMode("workspace-crash");
      }
      render() {
        return this.state.failed === true ? null : this.props.children;
      }
    }

    // ---------------------------------------------------------------------
//#endregion src/client/navigation.js

//#region src/client/chrome.js
    // plugin chrome: safe-mode chip, blocked chip, help + first-split tips.
    // All of it is plugin-owned, small and corner-anchored (or inside the
    // plugin's own overlay) so it can never cover stock controls.
    // ---------------------------------------------------------------------

    function openHelp() {
      setRuntime({ helpOpen: true, tipVisible: false });
    }
    function closeHelp() {
      setRuntime({ helpOpen: false });
    }

    function SafeModeChip() {
      return h("div", {
        className: "dsv-chip",
        role: "status",
        "aria-live": "polite",
        "data-plugin": PLUGIN_ID,
        title: t("safeModeBody"),
      },
        h("span", { className: "dsv-chip-text" }, t("safeModeTitle")),
        h("button", { type: "button", className: "dsv-chip-btn accent", onClick: () => { try { retryWorkspace(); } catch {} } }, t("retryLabel")),
        h("button", { type: "button", className: "dsv-chip-btn", onClick: () => { try { setEnabled(false); } catch {} } }, t("disableLabel")),
        h("button", {
          type: "button",
          className: "dsv-chip-btn icon",
          title: t("dismissLabel"),
          "aria-label": t("dismissLabel"),
          onClick: () => setRuntime({ chipDismissed: true }),
        }, "×"),
      );
    }

    function BlockedChip() {
      return h("div", {
        className: "dsv-chip",
        role: "status",
        "data-plugin": PLUGIN_ID,
        title: t("helpDiagnostics"),
      },
        h("span", { className: "dsv-chip-text" }, t("blockedTitle")),
        h("button", { type: "button", className: "dsv-chip-btn icon", title: t("helpOpen"), "aria-label": t("helpOpen"), onClick: openHelp }, "?"),
        h("button", { type: "button", className: "dsv-chip-btn accent", onClick: () => { try { retryWorkspace(); } catch {} } }, t("retryLabel")),
        h("button", { type: "button", className: "dsv-chip-btn", onClick: () => { try { setEnabled(false); } catch {} } }, t("disableLabel")),
      );
    }

    /** Screenshots shown in the help card. The Host serves them from
        docs/screenshots under /dsv/help/, so the same relative URL works in
        the Desktop shell and the Web client. */
    const HELP_SHOTS = [
      { id: "session-menu", src: "/dsv/help/session-menu.png", label: "helpShotMenu" },
      { id: "footer-menu", src: "/dsv/help/footer-menu.png", label: "helpShotFooter" },
      { id: "settings", src: "/dsv/help/settings.png", label: "helpShotSettings" },
    ];

    /** Full-size screenshot opened from a help thumbnail. */
    function HelpShotLightbox({ shot, onClose }) {
      React.useEffect(() => {
        const onKeyDown = (event) => {
          if (event.key !== "Escape") return;
          event.preventDefault();
          event.stopPropagation();
          onClose();
        };
        document.addEventListener("keydown", onKeyDown, true);
        return () => document.removeEventListener("keydown", onKeyDown, true);
      }, [onClose]);
      return h("div", {
        className: "dsv-help-lightbox",
        role: "dialog",
        "aria-modal": "true",
        "aria-label": t(shot.label),
        "data-plugin": PLUGIN_ID,
        onClick: onClose,
      },
        h("img", { src: shot.src, alt: t(shot.label), draggable: false, onClick: (event) => event.stopPropagation() }),
      );
    }

    /** The one help card: opened by the pane header "?" and by the blocked
        chip. Lives inside the plugin overlay when active (fixed variant for the
        inactive chip path). */
    function HelpCard({ fixed }) {
      const help = helpText();
      const [shot, setShot] = React.useState(null);
      return h("div", {
        className: "dsv-help-card" + (fixed === true ? " dsv-help-card-fixed" : ""),
        role: "dialog",
        "aria-label": t("helpTitle"),
        "data-plugin": PLUGIN_ID,
      },
        h("div", { className: "dsv-help-title" },
          t("helpTitle"),
          h("button", {
            type: "button",
            className: "dsv-chip-btn icon",
            style: { marginLeft: "auto" },
            title: t("helpClose"),
            "aria-label": t("helpClose"),
            onClick: closeHelp,
          }, "×"),
        ),
        help.shortcuts.map((item) => h("div", { className: "dsv-help-row", key: item.keys },
          h("span", { className: "dsv-help-keys" }, item.keys),
          h("span", { className: "dsv-help-body" }, item.action),
        )),
        h("div", { className: "dsv-help-body", style: { marginTop: "6px" } }, t("helpGestures")),
        h("div", { className: "dsv-help-body", style: { marginTop: "6px" } }, t("helpIndependent")),
        h("div", { className: "dsv-help-section-title" }, t("helpShotsTitle")),
        h("div", { className: "dsv-help-shots" }, HELP_SHOTS.map((item) => h("figure", {
          key: item.id,
          className: "dsv-help-shot",
          title: t("helpShotZoom"),
          onClick: () => setShot(item),
        },
          h("img", { src: item.src, alt: t(item.label), loading: "lazy", draggable: false }),
          h("figcaption", null, t(item.label)),
        ))),
        shot !== null ? h(HelpShotLightbox, { shot, onClose: () => setShot(null) }) : null,
        h("div", { className: "dsv-help-body", style: { marginTop: "6px" } }, t("helpDisable")),
        h("div", { className: "dsv-help-body", style: { marginTop: "2px" } }, t("helpDiagnostics")),
        h("div", { className: "dsv-help-body", style: { marginTop: "2px" } }, t("helpRestart")),
        h("div", { className: "dsv-help-actions" },
          h("button", { type: "button", className: "dsv-chip-btn", onClick: closeHelp }, t("helpClose")),
          h("button", { type: "button", className: "dsv-chip-btn", onClick: () => setEnabled(false) }, t("disableLabel")),
        ),
      );
    }

    /** One-time first-split tip (localStorage dsh.split-workspace.hint.v1). */
    function FirstSplitTip() {
      React.useEffect(() => {
        storageSet(HINT_KEY, "1");
      }, []);
      return h("div", { className: "dsv-tip-card", "data-plugin": PLUGIN_ID },
        h("div", { className: "dsv-help-title" }, t("tipTitle")),
        h("div", { className: "dsv-help-body" }, t("tipBody")),
        h("div", { className: "dsv-help-actions" },
          h("button", { type: "button", className: "dsv-chip-btn accent", onClick: () => setRuntime({ tipVisible: false }) }, t("helpClose")),
        ),
      );
    }

    /** Draggable, edge-snapping restore chip shown while the split is
        minimized. Its position persists; a release snaps it to the nearest
        corner so it never floats in the middle of the conversation. */
    function chipWorkRect() {
      let bounds = null;
      try { bounds = measureColumnBounds(); } catch { bounds = null; }
      const ok = bounds !== null && bounds !== undefined && bounds.ok === true;
      const doc = document.documentElement;
      const darwin = (doc.dataset && doc.dataset.platform === "darwin")
        || (/Electron/.test(navigator.userAgent) && /Macintosh|Mac OS X/.test(navigator.userAgent));
      const fullscreen = doc.hasAttribute("data-fullscreen");
      const titlebarInset = darwin && !fullscreen ? 52 : (doc.hasAttribute("data-windows-titlebar") ? 40 : 0);
      const left = ok ? Math.max(0, bounds.left) : 0;
      const right = ok ? Math.max(0, bounds.right) : 0;
      const top = Math.max(ok ? Math.max(0, bounds.top) : 0, titlebarInset);
      const bottom = ok ? Math.max(0, bounds.bottom) : 0;
      const width = Math.max(120, window.innerWidth - left - right);
      const height = Math.max(60, window.innerHeight - top - bottom);
      return { left, top, width, height };
    }

    /** Draggable restore chip shown while the split is minimized. It is
        confined to the conversation workspace (never the sidebar or the macOS
        traffic-light corner), can be dropped anywhere, and snaps to the NEAREST
        EDGE on release — the position along that edge is kept, so it can sit
        anywhere on any edge instead of only in the four corners. The chosen
        position persists across minimize cycles. */
    function MinimizedChip() {
      const MARGIN = 18;
      const ref = React.useRef(null);
      const dragRef = React.useRef(null);
      const defaultPos = () => {
        const work = chipWorkRect();
        const el = ref.current;
        const width = el ? el.offsetWidth : 229;
        const height = el ? el.offsetHeight : 42;
        const saved = readChipPos();
        if (saved !== null) {
          return {
            x: Math.min(Math.max(saved.x, work.left + MARGIN), Math.max(work.left + MARGIN, work.left + work.width - width - MARGIN)),
            y: Math.min(Math.max(saved.y, work.top + MARGIN), Math.max(work.top + MARGIN, work.top + work.height - height - MARGIN)),
          };
        }
        return {
          // First appearance (no remembered drag position): the right edge,
          // vertically centered in the conversation workspace — visible beside
          // the conversation without covering the composer, and symmetric with
          // the sidebar on the left. A user drag still wins afterwards.
          x: work.left + work.width - width - MARGIN,
          y: work.top + Math.round((work.height - height) / 2),
        };
      };
      const [pos, setPos] = React.useState(defaultPos);
      const [dragging, setDragging] = React.useState(false);


      const clampToWork = React.useCallback((next) => {
        const work = chipWorkRect();
        const el = ref.current;
        const width = el ? el.offsetWidth : 229;
        const height = el ? el.offsetHeight : 42;
        return {
          x: Math.min(Math.max(next.x, work.left + MARGIN), Math.max(work.left + MARGIN, work.left + work.width - width - MARGIN)),
          y: Math.min(Math.max(next.y, work.top + MARGIN), Math.max(work.top + MARGIN, work.top + work.height - height - MARGIN)),
        };
      }, []);

      React.useEffect(() => {
        // Bring a restored position back inside the current work area after the
        // layout has been measured (the first render may predate it).
        setPos((current) => clampToWork(current));
        const onResize = () => setPos((current) => clampToWork(current));
        window.addEventListener("resize", onResize);
        return () => window.removeEventListener("resize", onResize);
      }, [clampToWork]);

      const onPointerDown = (event) => {
        if (event.button !== 0) return;
        const target = event.target;
        if (target !== null && target !== undefined && typeof target.closest === "function" && target.closest("button") !== null) return;
        const el = ref.current;
        if (el === null) return;
        const rect = el.getBoundingClientRect();
        dragRef.current = { pointerId: event.pointerId, dx: event.clientX - rect.left, dy: event.clientY - rect.top, moved: false, last: null };
        setDragging(true);
        try { el.setPointerCapture(event.pointerId); } catch {}
      };
      const onPointerMove = (event) => {
        const drag = dragRef.current;
        if (drag === null || drag.pointerId !== event.pointerId) return;
        const next = clampToWork({ x: event.clientX - drag.dx, y: event.clientY - drag.dy });
        if (drag.last === null || Math.abs(next.x - drag.last.x) > 1 || Math.abs(next.y - drag.last.y) > 1) drag.moved = true;
        drag.last = next;
        setPos(next);
      };
      const finish = (event) => {
        const drag = dragRef.current;
        if (drag === null || drag.pointerId !== event.pointerId) return;
        dragRef.current = null;
        setDragging(false);
        if (!drag.moved) return;
        const el = ref.current;
        if (el === null) return;
        const work = chipWorkRect();
        const width = el.offsetWidth;
        const height = el.offsetHeight;
        const base = drag.last !== null ? drag.last : { x: el.offsetLeft, y: el.offsetTop };
        // Snap to the nearest EDGE only. The coordinate along that edge keeps
        // the drop position, so the chip can rest anywhere on any edge — not
        // just in the four corners.
        const leftDist = base.x - work.left;
        const rightDist = work.left + work.width - (base.x + width);
        const topDist = base.y - work.top;
        const bottomDist = work.top + work.height - (base.y + height);
        const nearest = Math.min(leftDist, rightDist, topDist, bottomDist);
        const snapped = { x: base.x, y: base.y };
        if (nearest === leftDist) snapped.x = work.left + MARGIN;
        else if (nearest === rightDist) snapped.x = work.left + work.width - width - MARGIN;
        else if (nearest === topDist) snapped.y = work.top + MARGIN;
        else snapped.y = work.top + work.height - height - MARGIN;
        const next = clampToWork(snapped);
        setPos(next);
        writeChipPos(next);
      };

      const style = { left: pos.x + "px", top: pos.y + "px", right: "auto", bottom: "auto" };
      return h("div", {
        ref,
        className: "dsv-chip dsv-minimized-chip" + (dragging ? " dragging" : ""),
        style,
        role: "status",
        "data-plugin": PLUGIN_ID,
        onPointerDown,
        onPointerMove,
        onPointerUp: finish,
        onPointerCancel: finish,
      },
        h("span", { className: "dsv-minimized-grip", title: t("minimizedTitle"), "aria-hidden": true }, "⠿"),
        h("span", { className: "dsv-chip-text" }, t("minimizedTitle")),
        h("button", {
          type: "button", className: "dsv-chip-btn accent",
          onClick: restoreSplit,
        }, t("restoreSplit")),
        h("button", {
          type: "button", className: "dsv-chip-btn icon",
          title: t("exitSplit"), "aria-label": t("exitSplit"),
          onClick: exitWorkspace,
        }, "×"),
      );
    }

    /** Always-mounted overlay-seat chrome: the safe-mode chip (with the tree
        kept), and a "could not start" chip when a persisted split cannot take
        the viewport (geometry fail-closed) — both dismissible and never over
        stock controls. While the split-view panel owns the main column this
        chrome steps aside: the panel page renders its own state card. */
    function PluginChrome({ panelOwned }) {
      const runtime = useRuntime();
      const tree = useTree();
      const leaves = tree.root === null ? 0 : leafOf(tree.root, []).length;
      const wantsActive = runtime.enabled === true && leaves >= 2;
      const [settledBlocked, setSettledBlocked] = React.useState(false);
      // Unconditional hooks above; the panel-owned gate belongs here, after
      // them. An early return before useState/useEffect violated the hooks
      // order when the split-view panel was selected (React error #300: the
      // overlay slot entry crashed but still rendered).
      const panelOwnedUi = panelOwned === true;
      React.useEffect(() => {
        if (panelOwnedUi) return undefined;
        if (!wantsActive || runtime.safeMode === true || runtime.active === true) {
          setSettledBlocked(false);
          return undefined;
        }
        // Give the geometry effect a few frames to measure before announcing a
        // failure: the bounds state is a placeholder until the first measure.
        const timer = window.setTimeout(() => setSettledBlocked(true), 3000);
        return () => {
          try { window.clearTimeout(timer); } catch {}
        };
      }, [wantsActive, runtime.safeMode, runtime.active, panelOwnedUi]);
      if (panelOwnedUi) return null;
      if (runtime.enabled !== true) return null;
      if (runtime.minimized === true && wantsActive) {
        return h(MinimizedChip, null);
      }
      if (runtime.safeMode === true) {
        if (runtime.chipDismissed === true) return null;
        return h(SafeModeChip, null);
      }
      if (settledBlocked !== true) return null;
      if (runtime.helpOpen === true) return h(HelpCard, { fixed: true });
      return h(BlockedChip, null);
    }

    /** The shell.overlay seat component: the workspace (keyed by the retry
        epoch, so Retry remounts a crashed/latched boundary) plus the chrome. */
    /** Update-ready chip: the Host serves the on-disk plugin version, so a
        running page can notice a freshly installed/updated bundle and reload
        itself (client-only changes) without a full DSH restart. */
    function UpdateNotice() {
      const [ready, setReady] = React.useState(null);
      React.useEffect(() => {
        let stopped = false;
        const check = () => {
          fetch("/dsv/version", { cache: "no-store" }).then((response) => {
            if (!response.ok) return null;
            return response.json().catch(() => null);
          }).then((payload) => {
            if (stopped || payload === null || payload === undefined) return;
            const version = typeof payload.version === "string" ? payload.version : null;
            if (version === null || version === "" || version === PLUGIN_VERSION) return;
            if (storageGet(UPDATE_DISMISSED_KEY) === version) return;
            setReady(version);
          }).catch(() => {});
        };
        const bootTimer = window.setTimeout(check, 4000);
        const timer = window.setInterval(() => {
          if (document.visibilityState === "visible") check();
        }, UPDATE_POLL_MS);
        return () => {
          stopped = true;
          window.clearTimeout(bootTimer);
          window.clearInterval(timer);
        };
      }, []);
      if (ready === null) return null;
      const desktop = desktopShell();
      // Desktop app code is applied through the Host's HMR/rebuild path when
      // it can be, but a Host-half or linked-package change can still need a
      // full restart. Offer the restart itself instead of asking the user to
      // quit the app by hand. The Web GUI reloads the page.
      return h("div", { className: "dsv-update-chip", role: "status" },
        h("span", null, t(desktop ? "updateRestart" : "updateReady", { v: ready })),
        desktop ? h("button", {
          type: "button",
          className: "dsv-update-chip-btn accent",
          onClick: () => { closeLauncher(); openRestartDialog(); },
        }, t("restartApp")) : h("button", {
          type: "button",
          className: "dsv-update-chip-btn accent",
          onClick: () => { try { location.reload(); } catch {} },
        }, t("reloadNow")),
        h("button", {
          type: "button",
          className: "dsv-update-chip-btn",
          onClick: () => {
            storageSet(UPDATE_DISMISSED_KEY, ready);
            setReady(null);
          },
        }, t(desktop ? "gotIt" : "laterLabel")),
      );
    }

    function SplitWorkspaceSeat(props) {
      const runtime = useRuntime();
      const appWindowState = runtime.appWindow;
      const appWindowOpen = appWindowState !== null && appWindowState !== undefined && appWindowState.minimized !== true;
      // The canvas ALWAYS lives here, the single live pane tree. Selecting the
      // "分屏视图" panel must not move it (the panel page below is empty and the
      // overlay covers exactly that column), otherwise every panel ⇄ split
      // switch would tear down and re-create N native conversations.
      const activePanelId = typeof props.usePanelInfo === "function"
        ? props.usePanelInfo((info) => (info !== null && info !== undefined ? info.activePanelId : null))
        : null;
      const panelOwned = activePanelId === SPLIT_PANEL_ID;
      return h(React.Fragment, null,
        h(WorkspaceBoundary, { key: "workspace-" + runtime.epoch },
          h(WorkspaceApp, Object.assign({}, props, { dsvAppWindowOpen: appWindowOpen }))),
        h(PluginChrome, { panelOwned }),
        h(WorkspaceBoundary, { key: "floats-" + runtime.epoch }, h(FloatLayer, null)),
        h(SplitLauncherLayer, null),
        h(AppWindowChip, null),
        h(AppWindowLayer, null),
        // The settings page and the help action can open the card without a
        // live split; the pane/overlay path only renders it while active.
        runtime.helpOpen === true && runtime.active !== true ? h(HelpCard, { fixed: true }) : null,
        h(UpdateNotice, null),
      );
    }

    // ---- live window-resize canvas freeze (0.12.0) -------------------------
    // Every pane re-hosts the stock conversation view; those components
    // re-measure their own scrollers on every size change, so a live window
    // resize used to re-layout and re-measure N conversations on every frame
    // (the trace showed style-recalc + per-frame chat ticks as the dominant
    // cost, in performance mode too). Keeping the canvas's inner layout frozen
    // at the gesture-start size and scaling the rendered layer to the live
    // window edge removes that per-frame work: the transform is a compositor
    // operation, and one real relayout happens at settle. Tradeoff: text is
    // scaled (slightly stretched) for the duration of the drag and crisps up
    // when it ends.
    function clearCanvasFreeze(el) {
      if (el === null || el === undefined) return;
      try {
        el.style.transform = "";
        el.style.transformOrigin = "";
        el.style.width = "";
        el.style.height = "";
        el.style.right = "";
        el.style.bottom = "";
        el.style.willChange = "";
      } catch {}
    }
    /** Keep a frozen inner box but present it at the live target box. */
    function applyCanvasFreeze(el, frozenW, frozenH, targetW, targetH, left, top) {
      if (frozenW <= 2 || frozenH <= 2 || targetW <= 2 || targetH <= 2) return false;
      try {
        el.style.left = left + "px";
        el.style.top = top + "px";
        el.style.right = "auto";
        el.style.bottom = "auto";
        el.style.width = frozenW + "px";
        el.style.height = frozenH + "px";
        el.style.transformOrigin = "0 0";
        // Promote the frozen layer once per gesture: the per-frame scale is a
        // compositor transform, not a repaint of the conversation text.
        el.style.willChange = "transform";
        el.style.transform = "scale(" + (targetW / frozenW) + "," + (targetH / frozenH) + ")";
        return true;
      } catch { return false; }
    }

    function WorkspaceApp(props) {
      // This component IS the plugin's root-scoped seat: `shell.overlay` is
      // declared `kind: list, scope: root`, so the renderer hands it the
      // materialized ROOT standard kit (useSessions, useSessionStatus,
      // useSessionRetainInfo, useResource, useWorkspaces, usePanelInfo, plus
      // anything a third-party plugin contributed through slots.provideRoot).
      // Panes re-host stock components outside the slot renderer, so they need
      // those faces; harvesting them here keeps the whole port on public API.
      //
      // M4: adoption is WRITE-ONCE during render (so panes rendered in the same
      // pass see the kit) and every later change is published from the layout
      // effect below — adding missing faces only, or a controlled generation
      // remount. Render never mutates the store after adoption and never
      // notifies subscribers.
      readRootStandard(props);
      React.useLayoutEffect(() => {
        harvestRootStandard(props);
        publishRootStandard();
      });
      const runtime = useRuntime();
      const state = useTree();
      const activePanelId = typeof props.usePanelInfo === "function"
        ? props.usePanelInfo((info) => (info !== null && info !== undefined ? info.activePanelId : null))
        : null;
      const generation = runtime.generation;
      const leaves = state.root === null ? [] : leafOf(state.root, []);
      // The activation gate: >=2 panes AND the kill switch/safe mode allow it.
      // Everything below keys off this — observers, DOM scraping, the overlay.
      const minimized = runtime.minimized === true;
      // An independent window owns the screen while it is open; keep the
      // split tree (and its observers) quiet underneath.
      const appWindowOpen = props.dsvAppWindowOpen === true;
      const active = appWindowOpen !== true && leaves.length >= 2
        && runtime.enabled === true && runtime.safeMode !== true && minimized !== true;
      const [picker, setPicker] = React.useState(pickerRequest);
      const [bounds, setBounds] = React.useState({ left: 0, right: 0, top: 0, bottom: 0, ok: false });
      // Warm hold (0.13.0): the overlay canvas is the ONE live pane tree. When
      // the split is minimized, or another global panel (Plugins, Settings, …)
      // takes the main column, or the "分屏视图" panel is merely selected, the
      // canvas hides WITHOUT unmounting for WARM_HIDE_MS. Remounting N native
      // conversations (session retain, editor guards, transcript views) was the
      // latency behind every panel ⇄ split and minimize ⇄ restore switch; after
      // the warm window the tree is dropped so a long-hidden split stops
      // streaming in the background.
      const [warmCold, setWarmCold] = React.useState(false);
      const geometryWarnedRef = React.useRef(false);
      const overlayRef = React.useRef(null);
      // B3 "invisible active": the workspace is OPERATIONAL only when it can
      // actually render (>=2 panes AND a confident column measurement). All
      // input/observation paths gate on this, so a persisted split whose
      // geometry fails renders nothing and also does NOT eat Alt+T /
      // Alt+Shift+Arrow (the chrome chip explains the state instead).
      // The split-view main panel is NOT a foreign panel: the canvas covers
      // exactly that column, so selecting it must not step aside.
      const otherPanelActive = activePanelId !== null && activePanelId !== undefined
        && activePanelId !== SPLIT_PANEL_ID;
      const visible = active === true && otherPanelActive !== true;
      const warmEligible = appWindowOpen !== true && leaves.length >= 2
        && runtime.enabled === true && runtime.safeMode !== true;
      const warmHold = warmEligible === true && warmCold !== true && visible !== true;
      const operational = visible && bounds.ok === true;

      // The DOM session-list source (0.2.0 path) observes the document only
      // while the workspace is operational — otherwise zero observation cost.
      React.useEffect(() => {
        if (sessionsListSource !== null && sessionsListSource !== undefined
            && typeof sessionsListSource.setActive === "function") {
          sessionsListSource.setActive(operational);
        }
      }, [operational]);

      // Track the workspace's own liveness for the health/diagnostics API.
      // `active` here means OPERATIONAL: the stock view is never claimed to be
      // covered while nothing is rendered.
      React.useEffect(() => {
        setRuntime({ active: operational });
      }, [operational]);

      // Surface the warm-hold state for health()/diagnostics.
      React.useEffect(() => {
        setRuntime({ panelWarm: warmHold === true });
      }, [warmHold]);

      // Warm-hold timer: start it when the canvas becomes hidden and drop the
      // tree (cold) once the window expires; any show resets it.
      React.useEffect(() => {
        if (warmEligible !== true || visible === true) {
          if (warmCold !== false) setWarmCold(false);
          return undefined;
        }
        if (warmCold === true) return undefined;
        const timer = window.setTimeout(() => setWarmCold(true), WARM_HIDE_MS);
        return () => {
          try { window.clearTimeout(timer); } catch {}
        };
      }, [warmEligible, visible, warmCold]);

      // Invariant: a canvas that (re)appears must be hit-testable. A warm hold
      // that never fully cleared, a window-resize freeze interrupted by a
      // minimize, an interrupted pane drag or a hot-swapped older instance can
      // leave interaction styles behind so that the panes paint but every
      // control inside them — most visibly the pane header buttons — is dead
      // after "restore split". Repair once, one frame after the canvas shows,
      // and count it in health().canvasRepairs (should stay 0).
      React.useEffect(() => {
        if (visible !== true) return undefined;
        let raf = 0;
        try {
          raf = window.requestAnimationFrame(() => {
            raf = 0;
            const el = overlayRef.current;
            if (el === null || el === undefined || !el.isConnected) return;
            let repaired = false;
            try {
              if (el.style.transform !== "" || el.style.width !== "") {
                // A freeze survived the hidden phase: drop it and re-write the
                // real box (React may skip style writes it believes unchanged).
                clearCanvasFreeze(el);
                const box = measureColumnBounds();
                if (box !== null && box !== undefined && box.ok === true) {
                  el.style.left = box.left + "px";
                  el.style.right = box.right + "px";
                  el.style.top = box.top + "px";
                  el.style.bottom = box.bottom + "px";
                }
                repaired = true;
              }
              const computed = window.getComputedStyle(el);
              if (computed.pointerEvents === "none" || computed.visibility === "hidden") {
                el.style.setProperty("pointer-events", "auto", "important");
                el.style.setProperty("visibility", "visible", "important");
                repaired = true;
              }
              for (const header of el.querySelectorAll(".dsv-pane-header")) {
                if (window.getComputedStyle(header).pointerEvents === "none") {
                  header.style.setProperty("pointer-events", "auto", "important");
                  repaired = true;
                }
              }
              // A pane whose drag-to-reflow was interrupted keeps the inline
              // pointer-events:none / opacity:0 and stays dead to the mouse.
              if (reflowState.active !== true && reflowState.settling !== true) {
                for (const source of el.querySelectorAll("[data-dsv-source]")) {
                  source.removeAttribute("data-dsv-source");
                  if (source.style !== null && source.style !== undefined) {
                    source.style.pointerEvents = "";
                    source.style.opacity = "";
                  }
                  repaired = true;
                }
              }
            } catch {}
            if (repaired) {
              try { setRuntime({ canvasRepairs: runtimeState.canvasRepairs + 1 }); } catch {}
            }
          });
        } catch {}
        return () => {
          if (raf !== 0) {
            try { window.cancelAnimationFrame(raf); } catch {}
          }
        };
      }, [visible]);

      // One TOC grip per live pane (see tocGripSync): hide the portal copies
      // mounted by the hidden stock view / IM view and keep every pane's grip
      // inside that pane. Portals mount asynchronously, so a body childList
      // observer plus a low-frequency re-scan catches new panes.
      React.useEffect(() => {
        if (!operational || runtime.performance === true) {
          tocGripsRestore();
          return undefined;
        }
        let raf = 0;
        const schedule = () => {
          if (raf !== 0) return;
          raf = window.requestAnimationFrame(() => {
            raf = 0;
            try { tocGripSync(); } catch {}
          });
        };
        schedule();
        let observer = null;
        try {
          if (typeof MutationObserver === "function") {
            observer = new MutationObserver(schedule);
            observer.observe(document.body, { childList: true });
          }
        } catch { observer = null; }
        const timer = window.setInterval(schedule, 1000);
        document.addEventListener("mouseup", schedule, true);
        window.addEventListener("resize", schedule);
        return () => {
          if (raf !== 0) {
            try { window.cancelAnimationFrame(raf); } catch {}
          }
          if (observer !== null) {
            try { observer.disconnect(); } catch {}
          }
          window.clearInterval(timer);
          document.removeEventListener("mouseup", schedule, true);
          window.removeEventListener("resize", schedule);
          document.body.classList.remove("dsv-layout-previewing");
          tocGripsRestore();
        };
      }, [operational, runtime.performance]);

      React.useEffect(() => {
        const onPicker = () => setPicker(pickerRequest);
        pickerListeners.add(onPicker);
        return () => {
          pickerListeners.delete(onPicker);
        };
      }, []);

      // click-away: a pointer-down outside the picker card closes it (the
      // split buttons are excluded — they toggle via togglePicker)
      React.useEffect(() => {
        if (picker === null || picker === undefined) return;
        const onPointerDown = (event) => {
          const target = event.target;
          if (target !== null && target !== undefined && typeof target.closest === "function") {
            try {
              if (target.closest(".dsv-picker") !== null) return;
              if (target.closest(".dsv-pane-btn") !== null) return;
            } catch {}
          }
          closePicker();
        };
        document.addEventListener("pointerdown", onPointerDown, true);
        return () => document.removeEventListener("pointerdown", onPointerDown, true);
      }, [picker]);

      // Conversation-column bounds, tracked ONLY while active. All four edges
      // are followed (sidebar on the left, details panel on the right, desktop
      // chrome above/below, the 0.2.1 shell.bottom row) so the overlay can never
      // grow over stock UI. A measurement that stops being confident
      // deactivates the workspace (render gate) and the chrome chip says so.
      React.useEffect(() => {
        if (!visible) return undefined;
        let raf = 0;
        let frozen = null;
        const apply = () => {
          raf = 0;
          const next = measureColumnBounds();
          noteGeometry(next);
          const overlayEl = overlayRef.current;
          // Freeze is a fluidity-first tradeoff (scaled text while dragging),
          // so it belongs to performance mode; normal mode keeps transitions
          // and a true per-frame reflow.
          if (overlayEl !== null && runtime.performance === true && runtime.resizeFreeze !== false && windowResizing()) {
            // Live resize: hold the pane layout at the gesture-start size and
            // scale the rendered layer to the current column box. No setBounds
            // here — React must not rewrite the insets mid-gesture.
            if (frozen !== null && (frozen.left !== next.left || frozen.top !== next.top)) {
              // The sidebar moved (auto-collapse breakpoint): rebase.
              clearCanvasFreeze(overlayEl);
              frozen = null;
            }
            if (frozen === null) {
              let rect = null;
              try { rect = overlayEl.getBoundingClientRect(); } catch {}
              if (rect !== null && rect.width > 2 && rect.height > 2) {
                frozen = { w: Math.round(rect.width), h: Math.round(rect.height), left: next.left, top: next.top };
              }
            }
            if (frozen !== null && next.ok) {
              const targetW = window.innerWidth - next.left - next.right;
              const targetH = window.innerHeight - next.top - next.bottom;
              if (applyCanvasFreeze(overlayEl, frozen.w, frozen.h, targetW, targetH, next.left, next.top)) return;
            }
          } else if (frozen !== null) {
            // Gesture over: drop the freeze AND write the final box directly.
            // React may skip a style write it believes is unchanged, and the
            // freeze left inline values (right/bottom/transform) behind.
            clearCanvasFreeze(overlayEl);
            frozen = null;
            if (overlayEl !== null) {
              try {
                overlayEl.style.left = next.left + "px";
                overlayEl.style.right = next.right + "px";
                overlayEl.style.top = next.top + "px";
                overlayEl.style.bottom = next.bottom + "px";
              } catch {}
            }
          }
          // One warning per unconfident episode (cleared once geometry is
          // back), next to a REAL measurement — the render gate used to warn
          // from the placeholder bounds on every boot.
          if (!next.ok) {
            if (geometryWarnedRef.current !== true) {
              geometryWarnedRef.current = true;
              console.warn(LOG_PREFIX + " the conversation column could not be measured confidently on this shell; the split workspace stays inactive and the stock view keeps the viewport. Diagnose with window.__dshSplitWorkspace.health() (geometry + hostRelease). See README > Safety, recovery and diagnostics.");
            }
          } else if (geometryWarnedRef.current !== false) {
            geometryWarnedRef.current = false;
          }
          setBounds((prev) => {
            const same = prev.left === next.left && prev.right === next.right
              && prev.top === next.top && prev.bottom === next.bottom && prev.ok === next.ok;
            return same ? prev : next;
          });
        };
        const schedule = () => {
          if (raf === 0) raf = window.requestAnimationFrame(apply);
        };
        apply();
        let observer = null;
        // A ResizeObserver can lose its columns when the shell replaces a track
        // (right sidebar open/close, desktop window resize). A single missed
        // measurement used to leave the whole workspace invisible until the
        // next full reload; this low-frequency backstop re-measures regardless.
        let fallbackInterval = window.setInterval(schedule, runtime.performance === true ? 3500 : 1000);
        let transitionHost = null;
        try {
          const overlayLayer = document.querySelector("[data-shell-overlay]");
          const frame = overlayLayer !== null && overlayLayer.parentElement !== null ? overlayLayer.parentElement : null;
          const columns = frame !== null ? frameColumns(frame) : [];
          if (columns.length > 0 && typeof ResizeObserver === "function") {
            observer = new ResizeObserver(schedule);
            const observed = new Set();
            for (const column of columns) {
              if (observed.has(column)) continue;
              observed.add(column);
              try { observer.observe(column); } catch {}
            }
            if (frame !== null) {
              transitionHost = frame;
              frame.addEventListener("transitionend", schedule);
            }
          }
        } catch {}
        const offSettle = onLayoutSettle(() => {
          // Gesture over: the scheduled apply below drops the freeze and writes
          // the final box in the same frame, so the canvas never spends a
          // frame at the intermediate "explicit width cleared" state.
          schedule();
        });
        window.addEventListener("resize", schedule);
        document.addEventListener("visibilitychange", schedule);
        return () => {
          offSettle();
          if (raf !== 0) window.cancelAnimationFrame(raf);
          if (observer !== null) {
            try { observer.disconnect(); } catch {}
          }
          if (transitionHost !== null) transitionHost.removeEventListener("transitionend", schedule);
          if (fallbackInterval !== 0) window.clearInterval(fallbackInterval);
          const overlayEl = overlayRef.current;
          if (overlayEl !== null) clearCanvasFreeze(overlayEl);
          window.removeEventListener("resize", schedule);
          document.removeEventListener("visibilitychange", schedule);
        };
      }, [visible, runtime.performance, runtime.resizeFreeze]);

      // Crash-loop guard timers: a deliberate activation is persisted BEFORE it
      // can crash; a healthy, responsive workspace clears the counter after
      // HEALTHY_AFTER_MS and refreshes lastHealthyAt at most every 30s.
      React.useEffect(() => {
        if (!visible || bounds.ok !== true) return undefined;
        markActivationAttempt();
        const healthyTimer = window.setTimeout(() => { markHealthy(); }, HEALTHY_AFTER_MS);
        const refreshTimer = window.setInterval(() => { refreshHealthy(); }, HEALTHY_REFRESH_MS);
        return () => {
          try { window.clearTimeout(healthyTimer); } catch {}
          try { window.clearInterval(refreshTimer); } catch {}
        };
      }, [visible, bounds.ok]);

      // One-time first-split tip.
      React.useEffect(() => {
        if (!operational) return;
        if (storageGet(HINT_KEY) === "1") return;
        setRuntime({ tipVisible: true });
      }, [operational]);

      // Click-to-load into the focused pane. S2 FIX: the old effect watched
      // every `aria-selected` change across the document and swapped the focused
      // pane on ANY programmatic selection change (teams navigation, hotkeys,
      // other plugins). Only a genuine click on a sidebar session row swaps now,
      // and only while the workspace is actually rendered (B3: no invisible
      // tree mutations from a geometry-blocked workspace).
      React.useEffect(() => {
        if (!operational) return undefined;
        const onClick = (event) => {
          if (event.defaultPrevented === true) return;
          if (dragPayload !== null) return;
          const target = event.target;
          if (target === null || target === undefined || typeof target.closest !== "function") return;
          let row = null;
          try { row = target.closest('[data-row-key^="session:"]'); } catch { return; }
          if (row === null) return;
          let key = null;
          try { key = row.getAttribute("data-row-key"); } catch { return; }
          if (key === null || key.indexOf("session:") !== 0) return;
          const id = key.slice("session:".length);
          if (id === "" || !isValidSessionId(id)) return;
          if (findLeafNode(treeStore.getSnapshot().root, id) !== null) {
            treeStore.setFocus(id);
            return;
          }
          // Clicking a conversation that is not one of the panes means "show me
          // this conversation". The overlay would cover it, so tuck the split
          // away and let the stock click open it in the single-session view.
          // The pane tree is kept; the restore chip brings the split back.
          minimizeWorkspace();
        };
        document.addEventListener("click", onClick, true);
        return () => document.removeEventListener("click", onClick, true);
      }, [operational]);

      // S3 (1.7.0): follow the ROOT session binding, not only pointer clicks.
      // A sidebar click is not the only way the stock main view changes
      // conversation. dsh-session-hotkeys' Alt+Up/Down (and search, teams
      // navigation, and every other programmatic `uiWorkspace.openSession`
      // caller) move the SAME root binding through
      // `sessions.retain(id, { source: "mainView" })` but emit no DOM click.
      // The 1.6.0 click-only contract therefore left the panes on the previous
      // conversation while the covered stock view moved underneath — the S2
      // policy's cost, reported as "Alt+Up/Down doesn't behave like a click".
      // The selected sidebar row's `aria-selected` flag is the observable
      // carrier of that root move on 0.2.x (the client `sessions` service has
      // no list store there); the DOM list source already observes exactly
      // `aria-selected` / `data-row-key` while the workspace is operational, so
      // this subscription adds no extra DOM observation. The click fast path
      // above still swaps synchronously; this follower then no-ops because the
      // focused leaf already equals the target.
      React.useEffect(() => {
        if (!operational) return undefined;
        const source = sessionsListSource;
        if (source === undefined || source === null || typeof source.subscribe !== "function") return undefined;
        let last = currentSessionId();
        // Prime on mount: a tree restored from storage must not yank the
        // focused pane to whatever session happened to be selected at boot.
        let primed = last !== undefined && last !== null;
        let scheduled = false;
        const read = () => {
          scheduled = false;
          const next = currentSessionId();
          if (next === undefined || next === null) return;
          if (!primed) {
            primed = true;
            last = next;
            return;
          }
          if (next === last) return;
          last = next;
          const tree = treeStore.getSnapshot();
          if (tree === null || tree.root === null) return;
          if (tree.focus === next) return;
          if (findLeafNode(tree.root, next) !== null) {
            treeStore.setFocus(next);
            return;
          }
          // The stock New Session button navigates the main view to a fresh
          // blank session. The split overlay would hide it, so minimize the
          // split (tree kept) and show that single session; the restore chip
          // returns to the split.
          try {
            const snap = sessionsListSource.getSnapshot();
            const row = snap !== null && snap !== undefined && snap.byId !== undefined ? snap.byId[next] : undefined;
            if (row !== undefined && row !== null && row.blank === true) {
              minimizeWorkspace();
              return;
            }
          } catch {}
          minimizeWorkspace();
        };
        read();
        const unsubscribe = source.subscribe(() => {
          if (scheduled) return;
          scheduled = true;
          window.requestAnimationFrame(read);
        });
        return () => {
          unsubscribe();
        };
      }, [operational]);

      // 1.7.0: compaction is the one command whose outcome the native UI shows
      // only as a muted row at the transcript tail (and, when it is typed in a
      // pane, its inline composer notice can land in the covered stock page).
      // Watch the flow for a NEW manual-compaction row (in any pane or the
      // stock view) and announce the outcome with a transient toast, so
      // "/compact" is never silent.
      React.useEffect(() => {
        if (!operational || runtime.performance === true) return undefined;
        if (typeof MutationObserver !== "function") return undefined;
        const seen = new WeakSet();
        const seenText = new Set();
        const noticePattern = /(compacted|no compactable|compaction could not|compact failed|已压缩|压缩未完成|没有可压缩)/i;
        const announceText = (node, text) => {
          if (node === null || node === undefined || seen.has(node)) return;
          seen.add(node);
          let clean = "";
          try { clean = String(text || "").replace(/\s+/g, " ").trim(); } catch {}
          if (clean === "" || clean.length > 400) return;
          if (seenText.has(clean)) return;
          seenText.add(clean);
          const failed = /could not|failed|失败|无法/i.test(clean);
          showPaneToast(t(failed ? "compactionFailed" : "compactionDone"));
        };
        const announce = (node) => {
          let text = "";
          try { text = node.textContent || ""; } catch {}
          announceText(node, text);
        };
        const scan = (root) => {
          if (root === null || root === undefined) return;
          try {
            if (typeof root.closest === "function" && root.closest(".dsv-toast") !== null) return;
            if (typeof root.matches === "function" && root.matches(COMPACTION_SELECTOR)) {
              announce(root);
              return;
            }
            if (typeof root.querySelectorAll !== "function") return;
            for (const node of root.querySelectorAll(COMPACTION_SELECTOR)) announce(node);
            // The no-history / rejection path renders a composer status line
            // (role=status) instead of a transcript row; detect that too.
            const statuses = [];
            if (typeof root.matches === "function" && root.matches('[role="status"]')) statuses.push(root);
            for (const node of root.querySelectorAll('[role="status"]')) statuses.push(node);
            for (const node of statuses) {
              let text = "";
              try { text = node.textContent || ""; } catch {}
              if (text !== "" && noticePattern.test(text)) announceText(node, text);
            }
          } catch {}
        };
        // Rows/notices already present when the split activates are not new
        // events (a re-render of the same row must not re-announce it).
        try {
          for (const node of document.querySelectorAll(COMPACTION_SELECTOR + ', [role="status"]')) {
            seen.add(node);
            const text = String(node.textContent || "").replace(/\s+/g, " ").trim();
            if (text !== "" && text.length <= 400) seenText.add(text);
          }
        } catch {}
        const observer = new MutationObserver((records) => {
          for (const record of records) {
            const added = record.addedNodes;
            for (let i = 0; i < added.length; i += 1) {
              const node = added[i];
              if (node === null || node === undefined || node.nodeType !== 1) continue;
              scan(node);
            }
          }
        });
        try { observer.observe(document.body, { childList: true, subtree: true }); } catch { return undefined; }
        return () => {
          try { observer.disconnect(); } catch {}
        };
      }, [operational, runtime.performance]);

      // NOTE: there is deliberately NO "auto-add the current conversation"
      // effect any more. The old one flipped the workspace on at boot —
      // covering the stock hero row (workspace chooser + agent presets) from
      // the very first render, which is exactly how "enabled the plugin and
      // could no longer pick a workspace / preset" happened. Splitting now
      // starts explicitly: drag a conversation onto the conversation column
      // (the inactive drag bridge), drop one onto a pane edge, or use the
      // pane-header split buttons.

      const pickerPick = (sessionId) => {
        const req = picker;
        if (req === null || req === undefined) return;
        if (findLeafNode(state.root, req.leafId) !== null) {
          treeStore.splitLeaf(req.leafId, req.dir, sessionId, "after");
        } else {
          treeStore.addPane(sessionId);
        }
      };

      // Render gates (after every hook). Hidden states keep the canvas mounted
      // (warm hold) so the expensive pane tree is reused on the way back; only
      // a cold hold / disabled / <2 panes / independent window unmounts it.
      if (visible !== true) {
        if (warmHold !== true || bounds.ok !== true) return null;
        return h("div", {
          ref: overlayRef,
          className: "dsv-overlay dsv-warm",
          style: { left: bounds.left, right: bounds.right, top: bounds.top, bottom: bounds.bottom },
          "aria-hidden": "true",
        }, h(WorkspaceBody, { generation }));
      }
      if (bounds.ok !== true) return null;

      return h(
        "div",
        {
          ref: overlayRef,
          className: "dsv-overlay",
          style: { left: bounds.left, right: bounds.right, top: bounds.top, bottom: bounds.bottom },
          tabIndex: -1,
          "aria-label": t("label"),
          onKeyDown: (event) => {
            if (event.key !== "Escape") return;
            const target = event.target;
            if (target !== null && target !== undefined && typeof target.tagName === "string"
                && (target.tagName === "TEXTAREA" || target.tagName === "INPUT")) {
              return;
            }
            if (pickerRequest !== null) closePicker();
            else if (runtime.helpOpen === true) closeHelp();
          },
        },
        h(WorkspaceBody, { generation }),
        picker !== null && picker !== undefined ? h(SessionPicker, { request: picker, onPick: pickerPick }) : null,
        runtime.helpOpen === true ? h(HelpCard, null) : null,
      );
    }

    /** The "分屏视图" main-panel page. The live canvas is the shell.overlay
        workspace, which stays mounted across panel ⇄ conversation switches so the
        native pane tree is never re-created for a mere navigation; this page is
        only the page state — the inline add-split picker while fewer than two
        conversations are staged, and an empty column the canvas covers once the
        split exists. */
    function SplitPanelView() {
      const runtime = useRuntime();
      const state = useTree();
      // Selecting the panel is also the restore affordance for a minimized
      // split: clear the flag so the (warm, still mounted) canvas shows again.
      React.useEffect(() => {
        if (runtime.minimized !== true || splitPanelMinimizeInFlight === true) return;
        try {
          setRuntime({ minimized: false });
          writeMinimized(false);
        } catch {}
      }, [runtime.minimized]);
      const leaves = state.root === null ? [] : leafOf(state.root, []);
      const splitReady = leaves.length >= 2 && runtime.enabled === true && runtime.safeMode !== true;
      // Panel-minimize: the canvas is already hidden and the column switch to a
      // native conversation is deferred one task (that mount costs ~0.5s). Paint
      // this card in the gap so the click never leaves a frozen blank column.
      if (splitReady && runtime.minimized === true) {
        return h("div", { className: "dsv-panel-picker", "data-plugin": PLUGIN_ID },
          h("div", { className: "dsv-modal dsv-panel-card dsv-panel-card-narrow" },
            h("div", { className: "dsv-modal-head" },
              h("span", { className: "dsv-panel-glyph", "aria-hidden": "true" }, h(SplitViewGlyph, { size: 18 })),
              h("span", { className: "dsv-modal-title" }, t("returningTitle")),
            ),
            h("div", { className: "dsv-panel-loading" },
              h("span", { className: "dsv-panel-spinner", "aria-hidden": "true" }),
              h("span", null, t("returningHint")),
            ),
          ),
        );
      }
      return h("div", { className: "dsv-panel-root", "data-plugin": PLUGIN_ID },
        splitReady ? null : h(PanelSplitPicker, null));
    }

    // ---------------------------------------------------------------------
//#endregion src/client/chrome.js

//#region src/client/drag-bridge.js
    // inactive-mode drag bridge — the split entry point while the overlay is
    // off. Dragging a conversation from the stock sidebar onto the
    // conversation column (still showing the stock view) splits it: a fixed
    // ghost previews the target half, edge drops split there, a center drop
    // opens the second pane to the right. Document-level listeners, all
    // disposables-managed; they stand down the moment the workspace is
    // active (panes own their own drop zones then).
    // ---------------------------------------------------------------------

    /** Fixed ghost box over one half/zone of the conversation column. */
    function bridgeGhostStyle(rect, zone) {
      if (zone === null || zone.dir === null) {
        return { left: rect.left + 4, top: rect.top + 4, width: rect.width - 8, height: rect.height - 8 };
      }
      if (zone.dir === "h") {
        return zone.side === "before"
          ? { left: rect.left + 4, top: rect.top + 4, width: Math.round(rect.width / 2) - 8, height: rect.height - 8 }
          : { left: rect.left + Math.round(rect.width / 2) + 4, top: rect.top + 4, width: Math.round(rect.width / 2) - 8, height: rect.height - 8 };
      }
      return zone.side === "before"
        ? { left: rect.left + 4, top: rect.top + 4, width: rect.width - 8, height: Math.round(rect.height / 2) - 8 }
        : { left: rect.left + 4, top: rect.top + Math.round(rect.height / 2) + 4, width: rect.width - 8, height: Math.round(rect.height / 2) - 8 };
    }

    /** A session id the rendered sidebar actually knows (cheap single-row
        probe — no full-list scrape; the DOM source is idle while inactive). */
    function sidebarKnowsSession(id) {
      if (typeof id !== "string" || id === "") return false;
      try {
        const selector = '[data-row-key="session:' + (typeof CSS !== "undefined" && CSS.escape ? CSS.escape(id) : id) + '"]';
        return document.querySelector(selector) !== null;
      } catch {
        return false;
      }
    }

    /** A session id the live list source knows (store path first, DOM probe
        as the 0.2.0 fallback). */
    function sessionKnownToList(id) {
      try {
        const snapshot = sessionsListSource !== undefined && sessionsListSource !== null
          && typeof sessionsListSource.getSnapshot === "function"
          ? sessionsListSource.getSnapshot()
          : null;
        if (snapshot !== null && snapshot !== undefined && Array.isArray(snapshot.ids) && snapshot.ids.indexOf(id) !== -1) return true;
      } catch {}
      return sidebarKnowsSession(id);
    }

    /** Split-aware replacement for the Agent-Teams header action's
        openTeammate (wrapped per pane in entryInjectProps). Stock behavior
        navigates the MAIN view and guards on main-view retention, which a
        pane session rarely has — while the split workspace is active the
        click routes into the workspace instead: focus the member's existing
        pane, or split its conversation in beside the focused pane. Falls
        back to the stock action when the workspace is inactive or the target
        is not a list-known conversation (e.g. a detached member session the
        sidebar does not list). */
    function splitAwareOpenTeammate(original) {
      return (sessionId, childSessionId) => {
        try {
          if (treeStore.isActive() && typeof childSessionId === "string" && childSessionId !== "") {
            const leafIds = treeStore.leafIds();
            if (leafIds.indexOf(childSessionId) !== -1) {
              treeStore.setFocus(childSessionId);
              return;
            }
            if (sessionKnownToList(childSessionId)) {
              treeStore.addPane(childSessionId);
              return;
            }
            // Unknown to the list: let the stock action try the main view.
          }
        } catch {}
        try {
          original(sessionId, childSessionId);
        } catch {}
      };
    }

    function registerDragBridge() {
      let ghost = null;
      let invalidGhost = null;
      const removeGhost = () => {
        if (ghost !== null) {
          try { ghost.remove(); } catch {}
          ghost = null;
        }
      };
      const removeInvalidGhost = () => {
        if (invalidGhost !== null) {
          try { invalidGhost.remove(); } catch {}
          invalidGhost = null;
        }
      };
      /** Red refusal wash over the stock conversation while the dragged
          sidebar conversation is the one already on screen. */
      const showInvalidGhost = (rect) => {
        if (invalidGhost === null) {
          invalidGhost = document.createElement("div");
          invalidGhost.className = "dsv-pane-invalid";
          invalidGhost.dataset.plugin = PLUGIN_ID;
          invalidGhost.dataset.dsvFixed = "true";
          const card = document.createElement("div");
          card.className = "dsv-pane-invalid-card";
          const icon = document.createElement("span");
          icon.className = "dsv-pane-invalid-icon";
          icon.textContent = "⊘";
          const text = document.createElement("span");
          text.textContent = t("sameSessionCurrent");
          card.appendChild(icon);
          card.appendChild(text);
          invalidGhost.appendChild(card);
          document.body.appendChild(invalidGhost);
        }
        invalidGhost.style.left = rect.left + "px";
        invalidGhost.style.top = rect.top + "px";
        invalidGhost.style.width = rect.width + "px";
        invalidGhost.style.height = rect.height + "px";
      };
      const showGhost = (rect, zone) => {
        if (ghost === null) {
          ghost = document.createElement("div");
          ghost.className = "dsv-drop-ghost";
          ghost.dataset.plugin = PLUGIN_ID;
          ghost.dataset.dsvFixed = "true";
          const label = document.createElement("span");
          label.className = "dsv-drop-label";
          ghost.appendChild(label);
          document.body.appendChild(ghost);
        }
        const style = bridgeGhostStyle(rect, zone);
        ghost.style.left = style.left + "px";
        ghost.style.top = style.top + "px";
        ghost.style.width = style.width + "px";
        ghost.style.height = style.height + "px";
        ghost.firstChild.textContent = t(zone === null || zone.dir === null ? "dropMove" : zone.label);
      };
      /** S6 FIX: the bridge claims ONLY drags that provably carry a sidebar
          conversation. A capture-phase `dragstart` listener stamps the
          plugin's MIME (`application/x-dsv-session`) onto a stock session-row
          drag before any target handler runs; plain text/plain drags (selected
          chat text, links, text from other apps) are left entirely to the
          browser/stock drop targets. */
      const sessionDragInFlight = (event) => {
        if (dragPayload !== null) return false; // internal pane drag: panes own it
        const data = event.dataTransfer !== undefined && event.dataTransfer !== null ? event.dataTransfer : null;
        if (data === null) return false;
        try {
          if (Array.prototype.indexOf.call(data.types, "Files") !== -1) return false; // file drag: composer pipeline
          return Array.prototype.indexOf.call(data.types, MIME_SESSION) !== -1;
        } catch {
          return false;
        }
      };
      const onDragStart = (event) => {
        // Runs for every dragstart in the document (capture), but only stamps
        // when the drag source is a sidebar session row. Adding a data type is
        // allowed in dragstart and does not disturb the stock row's own
        // text/plain payload.
        try {
          const target = event.target;
          if (target === null || target === undefined || typeof target.closest !== "function") return;
          const row = target.closest('[data-row-key^="session:"]');
          if (row === null) return;
          const key = row.getAttribute("data-row-key");
          if (key === null || key.indexOf("session:") !== 0) return;
          const id = key.slice("session:".length);
          if (!isValidSessionId(id)) return;
          if (event.dataTransfer === null || event.dataTransfer === undefined) return;
          event.dataTransfer.setData(MIME_SESSION, id);
          beginDragPreview(rowDragTitle(row), t("dragHint"), paneElementForSession(id));
          externalDragSessionId = id;
          const blank = transparentDragImage();
          if (blank !== null) event.dataTransfer.setDragImage(blank, 0, 0);
        } catch {}
      };
      const onPreviewOver = (event) => {
        moveDragPreview(event.clientX, event.clientY);
      };
      const onDragOver = (event) => {
        if (!dsvOperational()) return;
        if (treeStore.isActive()) return; // panes handle drops while split
        if (!sessionDragInFlight(event)) return;
        const rect = columnRect();
        if (rect === null) return;
        const inside = event.clientX >= rect.left && event.clientX <= rect.left + rect.width
          && event.clientY >= rect.top && event.clientY <= rect.top + rect.height;
        if (!inside) {
          removeGhost();
          removeInvalidGhost();
          return;
        }
        const current = selectedSidebarSessionId() ?? currentSessionId();
        if (externalDragSessionId !== null
          && current !== undefined && current !== null
          && externalDragSessionId === current) {
          // Dropping the conversation that already fills the workspace is a
          // no-op; show why instead of a misleading split target.
          removeGhost();
          showInvalidGhost(rect);
          return;
        }
        removeInvalidGhost();
        event.preventDefault();
        try { event.dataTransfer.dropEffect = "move"; } catch {}
        const hit = zoneFor(rect, event.clientX, event.clientY);
        // A centre drop in the stock view lands as a right split (the first
        // pane keeps the current conversation). Show that half — the old
        // full-column "move here" ghost promised a move that cannot happen.
        const zone = hit.zone === null
          ? { dir: "h", side: "after", label: "dropSplitRight" }
          : { dir: hit.dir, side: hit.side, label: hit.label };
        showGhost(rect, zone);
      };
      const onDrop = (event) => {
        removeGhost();
        removeInvalidGhost();
        if (!dsvOperational()) return;
        if (treeStore.isActive() || dragPayload !== null) return;
        if (!sessionDragInFlight(event)) return;
        const rect = columnRect();
        if (rect === null) return;
        const inside = event.clientX >= rect.left && event.clientX <= rect.left + rect.width
          && event.clientY >= rect.top && event.clientY <= rect.top + rect.height;
        if (!inside) return;
        let droppedId = "";
        try {
          if (event.dataTransfer !== undefined && event.dataTransfer !== null) {
            droppedId = event.dataTransfer.getData(MIME_SESSION) || "";
            if (droppedId === "") droppedId = event.dataTransfer.getData("text/plain") || "";
          }
        } catch {
          droppedId = "";
        }
        droppedId = (droppedId || "").trim();
        if (droppedId === "" || !sidebarKnowsSession(droppedId)) return;
        const current = selectedSidebarSessionId() ?? currentSessionId();
        if (current === undefined || current === null || current === droppedId) return;
        event.preventDefault();
        event.stopPropagation();
        // First pane = the conversation the user is looking at; the dropped
        // one goes beside it. Two leaves ⇒ the activation gate turns the
        // workspace on.
        if (treeStore.leafIds().length === 0) treeStore.addPane(current);
        const anchor = treeStore.getSnapshot().focus ?? treeStore.leafIds()[0];
        const hit = zoneFor(rect, event.clientX, event.clientY);
        if (hit.zone === null) treeStore.splitLeaf(anchor, "h", droppedId, "after");
        else treeStore.splitLeaf(anchor, hit.zone.dir, droppedId, hit.zone.side);
      };
      const onDragLeaveWindow = (event) => {
        if (event.relatedTarget === null || event.relatedTarget === undefined) {
          removeGhost();
          removeInvalidGhost();
        }
      };
      document.addEventListener("dragstart", onDragStart, true);
      document.addEventListener("dragover", onDragOver, true);
      document.addEventListener("dragover", onPreviewOver, true);
      document.addEventListener("drop", onDrop, true);
      document.addEventListener("drop", endDragPreview, true);
      document.addEventListener("dragleave", onDragLeaveWindow, true);
      document.addEventListener("dragend", removeGhost, true);
      document.addEventListener("dragend", removeInvalidGhost, true);
      document.addEventListener("dragend", endDragPreview, true);
      return () => {
        document.removeEventListener("dragstart", onDragStart, true);
        document.removeEventListener("dragover", onDragOver, true);
        document.removeEventListener("dragover", onPreviewOver, true);
        document.removeEventListener("drop", onDrop, true);
        document.removeEventListener("drop", endDragPreview, true);
        document.removeEventListener("dragleave", onDragLeaveWindow, true);
        document.removeEventListener("dragend", removeGhost, true);
        document.removeEventListener("dragend", removeInvalidGhost, true);
        document.removeEventListener("dragend", endDragPreview, true);
        removeGhost();
        removeInvalidGhost();
        endDragPreview();
      };
    }

    // ---------------------------------------------------------------------
    // plugin apply
    // ---------------------------------------------------------------------

    /** Bring the split back. If a plugin/skills/settings panel is showing, the
        overlay would cover it, so first return the main view to the focused
        pane's conversation. */
    // ---------------------------------------------------------------------
    // transitions: minimize / exit / close used to swap the DOM in one frame.
    // They now play a short fade on the element that is about to disappear;
    // the new layout's width transitions + the pane entry animation carry the
    // rest. (View transitions are deliberately not used: the split overlay
    // contains live editors and dozens of panes re-render on a drop, and the
    // snapshot cost is not worth a 150ms effect.)
    // ---------------------------------------------------------------------
    let minimizeTimer = 0;
    let exitTimer = 0;
    const closingPaneSessions = new Set();
    function prefersReducedMotion() {
      try {
        return typeof window.matchMedia === "function"
          && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      } catch { return false; }
    }
    function scheduleRightbarHeal(delay) {
      try { window.setTimeout(() => { try { rightbarSelfHeal(); } catch {} }, delay === undefined ? 400 : delay); } catch {}
    }
    function minimizeWorkspace() {
      // While the split-view panel owns the main column, "minimize" means
      // "step back to the conversation": hide the split and return the column
      // to the stock conversation view in the same commit (the panel is
      // leaving, so there is no overlay to fade).
      if (splitPanelActive()) {
        splitPanelMinimizeInFlight = true;
        try { setRuntime({ minimized: true }); writeMinimized(true); } catch {}
        // Leaving the plugin page for the stock conversation mounts a whole
        // native conversation synchronously (~0.5s on a live desktop). Run it
        // as its own task so the click paints immediately: the canvas hides and
        // the chip + "returning to the conversation" card appear first; only
        // then does the column switch (and its mount) block.
        const switchPanel = () => {
          try { leaveSplitPanel(); } catch {}
          splitPanelMinimizeInFlight = false;
          scheduleRightbarHeal(450);
        };
        try {
          window.requestAnimationFrame(() => {
            window.requestAnimationFrame(switchPanel);
          });
        } catch {
          switchPanel();
        }
        return;
      }
      const finish = () => {
        try { setRuntime({ minimized: true }); writeMinimized(true); } catch {}
        scheduleRightbarHeal(450);
      };
      try {
        const overlay = document.querySelector(".dsv-overlay");
        if (overlay === null || overlay === undefined || prefersReducedMotion()) { finish(); return; }
        overlay.classList.add("dsv-leaving");
        clearTimeout(minimizeTimer);
        minimizeTimer = setTimeout(finish, 150);
      } catch { finish(); }
    }
    function exitWorkspace() {
      const finish = () => {
        try {
          treeStore.reset();
          setRuntime({ minimized: false });
          writeMinimized(false);
        } catch {}
        // Exiting from the split-view panel returns the main column to the
        // stock conversation view instead of leaving an empty picker page.
        leaveSplitPanel();
        // The stock view owns the rightbar again; repair a stale open/collapse
        // state the split teardown may have left behind.
        scheduleRightbarHeal(450);
      };
      // The panel page leaves with its own router switch; fading the canvas
      // first would only delay the return to the conversation.
      if (splitPanelActive()) {
        finish();
        return;
      }
      try {
        const overlay = document.querySelector(".dsv-overlay");
        const target = overlay !== null && overlay !== undefined
          ? overlay
          : document.querySelector(".dsv-minimized-chip");
        if (target === null || target === undefined || prefersReducedMotion()) { finish(); return; }
        target.classList.add("dsv-leaving");
        clearTimeout(exitTimer);
        exitTimer = setTimeout(finish, 150);
      } catch { finish(); }
    }
    function closePaneAnimated(sessionId) {
      if (closingPaneSessions.has(sessionId)) return;
      // Closing one of the last two panes ends the split. The store clears the
      // whole tree in that case (see endSplitBecauseTooSmall), so the other
      // conversation immediately loses its "in split" membership.
      if (treeStore.leafIds().length <= 2) {
        try { treeStore.closeLeaf(sessionId); } catch {}
        scheduleRightbarHeal(450);
        showPaneToast(t("splitExited"), true);
        return;
      }
      const pane = paneElementForSession(sessionId);
      if (pane === null || pane === undefined || prefersReducedMotion()) {
        try { treeStore.closeLeaf(sessionId); } catch {}
        return;
      }
      closingPaneSessions.add(sessionId);
      pane.classList.add("dsv-pane-closing");
      setTimeout(() => {
        closingPaneSessions.delete(sessionId);
        try { treeStore.closeLeaf(sessionId); } catch {}
      }, 150);
    }

    // ---------------------------------------------------------------------
//#endregion src/client/drag-bridge.js

//#region src/client/launcher.js
    // split launcher + session membership (0.5.0)
    //
    // The sidebar footer button opens a small menu (add / exit / minimize /
    // reset) and the "add split" dialog multi-selects conversations. Both are
    // rendered from the always-mounted shell.overlay seat, so neither is
    // clipped by the sidebar column nor covered by the split overlay. The
    // session-row menus contribute the same four membership/window actions
    // through two surfaces: the stock "⋯" session menu (every supported build,
    // including 0.2.0/0.2.1 which have no session right-click menu) and the
    // host's contextMenus service (0.2.2+). The stock menu keeps owning the
    // presentation, so the contributions disappear when this plugin unloads.
    // ---------------------------------------------------------------------

    function usePendingSplit() {
      return React.useSyncExternalStore(
        pendingSplitStore.subscribe,
        pendingSplitStore.getSnapshot,
        pendingSplitStore.getSnapshot,
      );
    }

    function sameSessionIds(left, right) {
      if (left.length !== right.length) return false;
      for (let index = 0; index < left.length; index += 1) {
        if (left[index] !== right[index]) return false;
      }
      return true;
    }

    /** DSH Desktop exposes its preload product API; the browser Web GUI does
        not. Restarting the app is only possible from the Desktop. */
    function desktopShell() {
      return typeof window !== "undefined" && typeof window.dshDesktop !== "undefined";
    }

    /** Ask the Host half to close and reopen DSH. The Host is a Node child of
        the Desktop shell, so it can drive an OS-level quit+relaunch even
        though production DSH has no in-app restart entry. */
    function restartApplication() {
      if (!desktopShell()) {
        showPaneToast(t("restartUnsupported"), true);
        return;
      }
      showPaneToast(t("restarting"), true);
      try {
        fetch("/dsv/restart", {
          method: "POST",
          headers: { "content-type": "application/json", "x-dsv-restart": "1" },
          body: "{\"confirm\":true}",
          cache: "no-store",
          keepalive: true,
        }).then((response) => response.json().catch(() => null)).then((payload) => {
          if (payload === null || payload === undefined || payload.ok !== true) throw new Error("restart");
        }).catch(() => {
          showPaneToast(t("restartFailed"), true);
        });
      } catch {
        showPaneToast(t("restartFailed"), true);
      }
    }

    /** Confirmation before the app closes: running tasks are interrupted. */
    function RestartDialog() {
      React.useEffect(() => {
        const onKeyDown = (event) => {
          if (event.key !== "Escape") return;
          event.preventDefault();
          event.stopPropagation();
          closeLauncher();
        };
        document.addEventListener("keydown", onKeyDown, true);
        return () => document.removeEventListener("keydown", onKeyDown, true);
      }, []);
      return h("div", {
        className: "dsv-modal-backdrop",
        onPointerDown: (event) => {
          if (event.target === event.currentTarget) closeLauncher();
        },
      },
        h("div", {
          className: "dsv-modal",
          role: "dialog",
          "aria-modal": "true",
          "aria-label": t("restartTitle"),
        },
          h("div", { className: "dsv-modal-head" },
            h("span", { className: "dsv-modal-title" }, t("restartTitle")),
            h("button", {
              type: "button",
              className: "dsv-modal-close",
              title: t("addSplitCancel"),
              "aria-label": t("addSplitCancel"),
              onClick: closeLauncher,
            }, "×"),
          ),
          h("div", { className: "dsv-modal-hint" }, t("restartBody")),
          h("div", { className: "dsv-modal-foot", style: { borderTop: "none", paddingTop: 0 } },
            h("span", { className: "dsv-modal-count" }, ""),
            h("button", { type: "button", className: "dsv-modal-btn", onClick: closeLauncher }, t("addSplitCancel")),
            h("button", {
              type: "button",
              className: "dsv-modal-btn accent",
              onClick: () => { closeLauncher(); restartApplication(); },
            }, t("restartNow")),
          ),
        ),
      );
    }

    /** Aspect ratio of the conversation column; only decides columns vs rows
        for a two-pane split (the same 1.2 fallback settleAuto uses). */
    function splitColumnAspect() {
      try {
        const bounds = measureColumnBounds();
        if (bounds !== null && bounds !== undefined && bounds.ok === true) {
          const width = window.innerWidth - bounds.left - bounds.right;
          const height = window.innerHeight - bounds.top - bounds.bottom;
          if (width > 0 && height > 0) return width / height;
        }
      } catch {}
      return 1.2;
    }

    /** A deliberate split action overrides the soft guards (kill switch and
        crash-loop safe mode): the user just asked for a split now. */
    function prepareExplicitSplit() {
      try {
        if (runtimeState.enabled !== true) setEnabled(true);
        if (runtimeState.safeMode === true) retryWorkspace();
      } catch {}
    }

    function unminimizeForSplit() {
      if (runtimeState.minimized !== true) return;
      try {
        setRuntime({ minimized: false });
        writeMinimized(false);
      } catch {}
    }

    function openSessionInMainView(sessionId) {
      try {
        const workspace = pluginCtx !== null && pluginCtx !== undefined && typeof pluginCtx.get === "function"
          ? pluginCtx.get("uiWorkspace")
          : null;
        if (workspace !== null && workspace !== undefined && typeof workspace.openSession === "function") {
          workspace.openSession(sessionId);
        }
      } catch {}
    }

    /** Build the split from an ordered session list. Zero/one selection leaves
        split mode entirely (a one-pane workspace is not a split) and shows the
        single conversation in the stock main view. */
    function buildSplitFromSessions(ids) {
      const ordered = [];
      for (const id of Array.isArray(ids) ? ids : []) {
        if (!isValidSessionId(id) || ordered.indexOf(id) !== -1) continue;
        if (floatStore.has(id)) floatStore.remove(id);
        closeAppWindowFor(id);
        ordered.push(id);
      }
      if (ordered.length < 2) {
        try { exitWorkspace(); } catch {}
        if (ordered.length === 1) openSessionInMainView(ordered[0]);
        return false;
      }
      pendingSplitStore.clear();
      prepareExplicitSplit();
      unminimizeForSplit();
      const root = buildArrangedRoot(ordered, autoLayoutMode(ordered.length, splitColumnAspect()));
      try { treeStore.replaceRoot(root); } catch {}
      return true;
    }

    /** Add one conversation to the split. Inactive: park it in the pending
        split until a second pick exists. Active: append a pane immediately. */
    function addSessionToSplit(sessionId) {
      if (!isValidSessionId(sessionId)) return false;
      if (floatStore.has(sessionId)) floatStore.remove(sessionId);
      closeAppWindowFor(sessionId);
      const leaves = treeStore.leafIds();
      if (leaves.indexOf(sessionId) !== -1) {
        try { treeStore.setFocus(sessionId); } catch {}
        return false;
      }
      if (leaves.length > 0) {
        pendingSplitStore.clear();
        prepareExplicitSplit();
        unminimizeForSplit();
        try { treeStore.addPane(sessionId); } catch {}
        return true;
      }
      pendingSplitStore.add(sessionId);
      if (pendingSplitStore.size() >= 2) {
        const ids = pendingSplitStore.ids();
        pendingSplitStore.clear();
        buildSplitFromSessions(ids);
      } else {
        showPaneToast(t("pendingAdded"), true);
      }
      return true;
    }

    /** Remove one conversation from the split (or from the pending pick).
        Dropping to one pane exits split mode entirely. */
    function removeSessionFromSplit(sessionId) {
      if (!isValidSessionId(sessionId)) return false;
      if (pendingSplitStore.has(sessionId)) {
        pendingSplitStore.remove(sessionId);
        showPaneToast(t("splitLeft"), true);
        return true;
      }
      const leaves = treeStore.leafIds();
      if (leaves.indexOf(sessionId) === -1) return false;
      if (leaves.length <= 2) {
        pendingSplitStore.clear();
        try { exitWorkspace(); } catch {}
        showPaneToast(t("splitExited"), true);
        return true;
      }
      closePaneAnimated(sessionId);
      return true;
    }

    /** Remove every transient node the plugin may have appended to the body. */
    function clearTransientSplitDom() {
      try {
        for (const selector of [".dsv-toast", ".dsv-drag-preview", ".dsv-drop-ghost", ".dsv-pane-invalid"]) {
          for (const element of document.querySelectorAll(selector)) {
            try { element.remove(); } catch {}
          }
        }
      } catch {}
      try {
        if (dragImageCanvas !== null && dragImageCanvas !== undefined) dragImageCanvas.remove();
      } catch {}
      dragImageCanvas = null;
      try { endDragPreview(); } catch {}
      try { document.body.classList.remove("dsv-layout-previewing"); } catch {}
      try { tocGripsRestore(); } catch {}
    }

    /** Drop per-pane runtime caches after the reset's unmount had a frame to
        run its own lifetime cleanup. A broken teardown could otherwise leave a
        stale retain/editor guard behind and the next split would inherit it. */
    function clearPaneRuntimeCaches() {
      try { treeStore.reset(); } catch {}
      if (composerAnchorBridge !== null) {
        try { composerAnchorBridge.dispose(); } catch {}
        composerAnchorBridge = null;
      }
      composerAnchorBridgeRefs = 0;
      for (const reference of paneSessionReferences.values()) {
        try { if (reference !== null && typeof reference.release === "function") reference.release(); } catch {}
      }
      paneSessionReferences.clear();
      for (const guard of paneEditorGuards.values()) {
        try { if (guard !== null && typeof guard.dispose === "function") guard.dispose(); } catch {}
      }
      paneEditorGuards.clear();
      for (const timer of paneDisposeChecks.values()) {
        try { window.clearTimeout(timer); } catch {}
      }
      paneDisposeChecks.clear();
      paneLiveRefs.clear();
      for (const resolver of sessionFaceResolvers.values()) {
        try { if (resolver !== null && typeof resolver.dispose === "function") resolver.dispose(); } catch {}
      }
      sessionFaceResolvers.clear();
      paneRetainFailures.clear();
      for (const unsubscribe of paneTypingUnsubs.values()) {
        try { unsubscribe(); } catch {}
      }
      paneTypingUnsubs.clear();
      chatScrollMemory.clear();
      lastSessionSummaries.clear();
      entryStoreCache.clear();
      clearEntryInjectCache();
      paneImageIntake.clear();
      paneKitWarned.clear();
      rootPendingBySession.clear();
      rootPendingListeners.clear();
      composerModeStore.clear();
      composerActionsBySession.clear();
      setActiveComposerPaneId(null);
      paneToastAt = 0;
      lastTypedSessionId = null;
      storageRemove("dsh.split-workspace.last-typed.v1");
    }

    /** "Reset split": wipe every key this plugin owns (localStorage AND
        sessionStorage, current and older releases), the persisted tree, the
        crash guard, the kill switch, minimized/maximized UI state and all
        transient pane data — so a split can always be started again even after
        a cache-driven failure. */
    function resetSplitEnvironment() {
      const cleared = [];
      closeLauncher();
      pendingSplitStore.clear();
      floatStore.clear();
      try { window.clearTimeout(minimizeTimer); } catch {}
      try { window.clearTimeout(exitTimer); } catch {}
      minimizeTimer = 0;
      exitTimer = 0;
      closingPaneSessions.clear();
      dragPayload = null;
      externalDragSessionId = null;
      clearTransientSplitDom();
      // Layout, safe mode, health counters, geometry block and the retry epoch
      // (the epoch bump remounts the overlay boundary with clean state).
      try { resetWorkspace(); } catch {}
      clearSplitStorage(window.localStorage, cleared);
      clearSplitStorage(window.sessionStorage, cleared);
      // resetWorkspace() keeps a kill switch intact; this action is explicitly
      // "make the split work again", so drop the flag (an absent key means
      // enabled) and clear the runtime flag below.
      storageRemove(ENABLED_KEY);
      setRuntime({
        enabled: true,
        safeMode: false,
        active: false,
        minimized: false,
        geometryBlocked: false,
        maximized: null,
        chipDismissed: false,
        tipVisible: false,
        helpOpen: false,
        appWindow: null,
      });
      const resetEpoch = runtimeState.epoch;
      try {
        window.setTimeout(() => {
          // A split started within the grace window owns the caches now.
          if (runtimeState.epoch !== resetEpoch) return;
          try {
            if (treeStore.leafIds().length !== 0) return;
            clearPaneRuntimeCaches();
          } catch {}
        }, 350);
      } catch { try { clearPaneRuntimeCaches(); } catch {} }
      showPaneToast(t("resetDone"), true);
      return { reset: true, cleared: cleared.length };
    }

    const SPLIT_STORAGE_PREFIX = "dsh.split-workspace.";
    // User preferences survive "reset split": a hard reset is about the split
    // environment (layout/caches), not about the performance setting or the
    // update notices.
    const PRESERVED_STORAGE_KEYS = new Set([PERF_KEY, SEEN_VERSION_KEY, UPDATE_DISMISSED_KEY]);
    function clearSplitStorage(storage, cleared) {
      if (storage === null || storage === undefined) return;
      const keys = [];
      try {
        for (let index = 0; index < storage.length; index += 1) {
          const key = storage.key(index);
          if (typeof key === "string" && key.indexOf(SPLIT_STORAGE_PREFIX) === 0 && !PRESERVED_STORAGE_KEYS.has(key)) keys.push(key);
        }
      } catch {}
      for (const key of keys) {
        try {
          storage.removeItem(key);
          cleared.push(key);
        } catch {}
      }
    }

    /** Live membership of one conversation across the plugin's four surfaces:
        the split tree / pending pick, floats, the in-app window, and the
        Host-tracked native window list. Both session-menu surfaces read this,
        so they can never disagree about Enter vs Exit. */
    function sessionSurfaceState(id) {
      const inSplit = treeStore.leafIds().indexOf(id) !== -1;
      const pending = pendingSplitStore.has(id);
      const splitMember = inSplit || pending;
      const floating = floatStore.has(id);
      const appWindow = appWindowSnapshot();
      const independent = appWindow !== null && appWindow.id === id;
      const nativeWindow = nativeWindowStore.has(id);
      return { splitMember, floating, independent, nativeWindow };
    }

    /** Run one surface's Enter/Exit toggle. The state is re-read here (instead
        of trusting the label the row rendered) so a menu resolved a moment ago
        still acts on the live surface. */
    function runSessionSurfaceAction(kind, id) {
      if (!isValidSessionId(id)) return;
      if (kind === "split") {
        // 加入分屏 / 退出分屏 is one toggle: a member (split pane or pending
        // pick) exits, everything else joins.
        if (sessionSurfaceState(id).splitMember) removeSessionFromSplit(id);
        else if (floatStore.has(id)) dockFloatToSplit(id);
        else addSessionToSplit(id);
        return;
      }
      if (kind === "float") {
        if (floatStore.has(id)) closeFloatWindow(id);
        else floatSession(id);
        return;
      }
      if (kind === "independent") {
        if (sessionSurfaceState(id).independent) closeAppWindowFor(id);
        else openAppWindow(id);
        return;
      }
      if (kind === "native") {
        requestSystemWindow(id, nativeWindowStore.has(id) ? "close" : "open");
      }
    }

    /** Rows for one conversation: one "分屏插件" first-level group whose
        second level holds the split-membership toggle and the three window
        surfaces. Every entry is a single Enter/Exit toggle that mirrors its
        live state. Hosts with the `contextMenus` service (DSH 0.2.2+ only)
        render this group in the session right-click menu; every build gets the
        same four actions in the stock "⋯" session menu below. */
    function sessionMenuActions(id) {
      const { splitMember, floating, independent, nativeWindow } = sessionSurfaceState(id);
      return [
        {
          id: "split-plugin",
          label: t("menuGroup"),
          icon: { key: CONTEXT_ICON_PANEL },
          separatorBefore: true,
          children: [
            {
              id: "split",
              label: t(splitMember ? "exitSplit" : "menuAddToSplit"),
              icon: { key: CONTEXT_ICON_SPLIT },
              run: () => runSessionSurfaceAction("split", id),
            },
            {
              id: "float",
              label: t(floating ? "menuFloatClose" : "menuFloatOpen"),
              icon: { key: CONTEXT_ICON_FLOAT },
              run: () => runSessionSurfaceAction("float", id),
            },
            {
              id: "independent",
              label: t(independent ? "menuIndependentClose" : "menuIndependentOpen"),
              icon: { key: CONTEXT_ICON_WINDOW },
              failureLabel: t("systemWindowFailed"),
              run: () => runSessionSurfaceAction("independent", id),
            },
            {
              id: "native",
              label: t(nativeWindow ? "menuNativeClose" : "menuNativeOpen"),
              icon: { key: CONTEXT_ICON_NATIVE },
              failureLabel: t("systemWindowFailed"),
              run: () => runSessionSurfaceAction("native", id),
            },
          ],
        },
      ];
    }

    /** True once this plugin's session right-click group is registered on a host
        that ships the `contextMenus` service (DSH 0.2.2+). On those builds the
        session row's "⋯" button is a context-menu trigger for the SAME popup,
        which already renders the "分屏插件" group; the flat rows below must stay
        hidden so the four actions are not listed twice in one menu. */
    let sessionContextMenuActive = false;

    /** Contribute the "分屏插件" group to the stock session right-click menu.
        The service ships only from DSH 0.2.2; the same four actions reach every
        other build through the stock "⋯" session menu below. Looked up lazily:
        a host without the service simply does not get these rows. */
    function installSplitSessionMenu() {
      const ctx = pluginCtx;
      if (ctx === null || ctx === undefined || typeof ctx.get !== "function") return () => {};
      let timer = 0;
      let tries = 0;
      let dispose = null;
      const attempt = () => {
        timer = 0;
        let menus = undefined;
        try { menus = ctx.get("contextMenus"); } catch {}
        if (menus !== undefined && menus !== null && typeof menus.register === "function") {
          try {
            dispose = menus.register({
              id: "split-workspace.session",
              target: "session",
              order: 350,
              observe: () => [treeStore, pendingSplitStore, floatStore, runtimeStore, nativeWindowStore],
              resolve: (target) => {
                const id = target !== null && target !== undefined ? target.sessionId : undefined;
                if (!isValidSessionId(id)) return [];
                // Refresh the Host-tracked native-window list before building
                // the rows, so a window closed outside DSH already shows Enter.
                return nativeWindowStore.refresh().then(() => sessionMenuActions(id)).catch(() => []);
              },
            });
            sessionContextMenuActive = true;
          } catch (error) {
            try { console.warn(LOG_PREFIX + " could not register the session menu contribution:", String(error).slice(0, 160)); } catch {}
          }
          return;
        }
        if (tries >= 60) return;
        tries += 1;
        timer = window.setTimeout(attempt, 250);
      };
      attempt();
      return () => {
        sessionContextMenuActive = false;
        if (timer !== 0) { try { window.clearTimeout(timer); } catch {} }
        if (dispose !== null) { try { dispose(); } catch {} }
      };
    }

    // Stock "⋯" session menu rows (hosts without a session context menu)
    //
    // Every supported build renders the session row's ellipsis menu from the
    // `sidebar.workspaces.session.menu.item` list. On 0.2.0/0.2.1 builds that
    // list is the ONLY session menu (there is no right-click menu there), so
    // these four rows are what makes the split/float/window actions reachable.
    // On 0.2.2+ the ellipsis button is a context-menu trigger for the SAME popup
    // that renders this plugin's right-click "分屏插件" group; there the rows
    // render nothing (sessionFlatRowsSuppressed) so no action appears twice in
    // one menu. They go through the host's row primitive, which keeps the stock
    // markup, styling, keyboard walk and focus return; a host that does not
    // export that primitive still gets a working role="menuitem" button.
    // -----------------------------------------------------------------------

    /** The owner passes its menu-open hook through the occurrence hook context;
        a host that does not inject one still gets a working (never-closing)
        row, so the registration can never crash the menu. */
    const DETACHED_MENU_OPEN_STATE = [false, () => {}];
    function useDetachedMenuOpenState() {
      return DETACHED_MENU_OPEN_STATE;
    }
    function useOwnedMenuOpenState(props) {
      const useOpenState = props !== null && props !== undefined && typeof props.useMenuOpenState === "function"
        ? props.useMenuOpenState
        : useDetachedMenuOpenState;
      return useOpenState();
    }

    /** On 0.2.2+ the "⋯" button opens the same popup that already renders the
        plugin's right-click group, so the flat rows must render nothing — one
        menu must never list the same four actions twice. On 0.2.0/0.2.1 there is
        no context-menu service and the rows render normally. */
    function sessionFlatRowsSuppressed() {
      return sessionContextMenuActive;
    }

    /** One session-menu row through the host's row primitive. */
    function sessionMenuRow(props) {
      if (P !== null && P !== undefined && typeof P.MenuItemButton === "function") {
        return h(P.MenuItemButton, props);
      }
      return h("button", {
        type: "button",
        role: "menuitem",
        className: "dsv-session-menu-row",
        disabled: props.disabled === true,
        onClick: props.onSelect,
      },
        props.icon !== undefined && props.icon !== null ? props.icon : null,
        h("span", null, props.children),
      );
    }

    /** The four rows. Each subscribes only to the stores whose state its own
        label shows, so an open menu tracks nothing it does not display. */
    function SplitSessionMenuItem(props) {
      const id = props !== null && props !== undefined ? props.sessionId : undefined;
      const [, setMenuOpen] = useOwnedMenuOpenState(props);
      useTree();
      usePendingSplit();
      const splitMember = isValidSessionId(id) && sessionSurfaceState(id).splitMember;
      if (sessionFlatRowsSuppressed()) return null;
      return sessionMenuRow({
        separatorBefore: true,
        icon: h(TwoPaneGlyph, { size: 14 }),
        onSelect: () => {
          setMenuOpen(false);
          runSessionSurfaceAction("split", id);
        },
        children: t(splitMember ? "exitSplit" : "menuAddToSplit"),
      });
    }

    function FloatSessionMenuItem(props) {
      const id = props !== null && props !== undefined ? props.sessionId : undefined;
      const [, setMenuOpen] = useOwnedMenuOpenState(props);
      useFloats();
      const floating = isValidSessionId(id) && floatStore.has(id);
      if (sessionFlatRowsSuppressed()) return null;
      return sessionMenuRow({
        icon: h(FloatPaneGlyph, { size: 14 }),
        onSelect: () => {
          setMenuOpen(false);
          runSessionSurfaceAction("float", id);
        },
        children: t(floating ? "menuFloatClose" : "menuFloatOpen"),
      });
    }

    function IndependentSessionMenuItem(props) {
      const id = props !== null && props !== undefined ? props.sessionId : undefined;
      const [, setMenuOpen] = useOwnedMenuOpenState(props);
      const runtime = useRuntime();
      const appWindow = runtime !== null && runtime !== undefined ? runtime.appWindow : null;
      const independent = isValidSessionId(id) && appWindow !== null && appWindow !== undefined && appWindow.id === id;
      if (sessionFlatRowsSuppressed()) return null;
      return sessionMenuRow({
        icon: h(WindowGlyph, { size: 14 }),
        onSelect: () => {
          setMenuOpen(false);
          runSessionSurfaceAction("independent", id);
        },
        children: t(independent ? "menuIndependentClose" : "menuIndependentOpen"),
      });
    }

    function NativeSessionMenuItem(props) {
      const id = props !== null && props !== undefined ? props.sessionId : undefined;
      const [, setMenuOpen] = useOwnedMenuOpenState(props);
      // The Host owns these windows; subscribing starts the store's bounded
      // poll, and the explicit refresh makes the first open read a window that
      // was closed outside DSH while no menu was watching.
      React.useSyncExternalStore(nativeWindowStore.subscribe, nativeWindowStore.getSnapshot, nativeWindowStore.getSnapshot);
      React.useEffect(() => {
        try { nativeWindowStore.refresh(); } catch {}
      }, []);
      const nativeWindow = isValidSessionId(id) && nativeWindowStore.has(id);
      if (sessionFlatRowsSuppressed()) return null;
      return sessionMenuRow({
        icon: h(NativeWindowGlyph, { size: 14 }),
        onSelect: () => {
          setMenuOpen(false);
          runSessionSurfaceAction("native", id);
        },
        children: t(nativeWindow ? "menuNativeClose" : "menuNativeOpen"),
      });
    }

    function SplitPickCheck({ checked }) {
      return h("span", {
        className: "dsv-pick-check",
        "aria-hidden": "true",
      }, checked ? "✓" : "");
    }

    function SplitPickRow({ item, checked, onToggle }) {
      return h("button", {
        type: "button",
        role: "checkbox",
        "aria-checked": checked ? "true" : "false",
        className: "dsv-pick-row",
        onClick: onToggle,
      },
        h(SplitPickCheck, { checked }),
        h("span", { className: "dsv-pick-text" },
          h("span", { className: "dsv-pick-title" }, item.title),
          item.sub !== "" ? h("span", { className: "dsv-pick-sub" }, item.sub) : null,
        ),
        item.tag !== null && item.tag !== undefined ? h("span", { className: "dsv-pick-tag" }, t(item.tag)) : null,
      );
    }

    /** The pickable-conversation roster shared by the modal "添加分屏" dialog
        and the split-view panel's inline picker: real, non-blank, non-subagent
        chat sessions plus any already-selected id that dropped out of the live
        list (so it can still be unchecked). */
    function splitPickableItems(sessions, selected) {
      const items = [];
      const seen = new Set();
      if (sessions !== null && sessions !== undefined && Array.isArray(sessions.ids)) {
        for (const id of sessions.ids) {
          const summary = sessions.byId ? sessions.byId[id] : undefined;
          if (summary === undefined || summary === null) continue;
          if (summary.parentId !== undefined) continue;
          if (summary.origin === "subagent" || summary.blank === true) continue;
          if (id.indexOf("session-") !== 0) continue;
          seen.add(id);
          items.push({ id, summary, title: summary.displayTitle || summary.title || id });
        }
      }
      for (const id of Array.isArray(selected) ? selected : []) {
        if (seen.has(id)) continue;
        seen.add(id);
        items.push({ id, summary: null, title: id });
      }
      // Same ordering as the stock conversation list: most recently updated
      // first, re-sorted from the live snapshot while the picker is open.
      items.sort((a, b) => (Number(b.summary && b.summary.updatedAt) || 0) - (Number(a.summary && a.summary.updatedAt) || 0));
      return items;
    }

    /** Multi-select "添加分屏" dialog. Opened from the footer menu, so the
        current members stay selected and can be unchecked (the final selection
        rebuilds the split) or extended with more conversations. */
    function AddSplitDialog() {
      const sessions = useSessionsList();
      const tree = useTree();
      const treeLeaves = tree.root === null ? [] : leafOf(tree.root, []);
      const initialSelection = treeLeaves.length >= 2 ? treeLeaves : pendingSplitStore.ids();
      const [selected, setSelected] = React.useState(() => initialSelection.slice());
      const [query, setQuery] = React.useState("");

      // The DOM-backed list source observes only while the split is active;
      // refresh on mount so a picker opened from the stock view is current.
      React.useEffect(() => {
        try {
          if (sessionsListSource !== undefined && sessionsListSource !== null
              && typeof sessionsListSource.refresh === "function") sessionsListSource.refresh();
        } catch {}
      }, []);

      const pendingIds = pendingSplitStore.ids();
      const needle = query.trim().toLowerCase();
      const visible = splitPickableItems(sessions, selected)
        .filter((item) => needle === "" || item.title.toLowerCase().includes(needle));

      const toggle = (id) => setSelected((previous) => (previous.indexOf(id) === -1
        ? previous.concat([id])
        : previous.filter((entry) => entry !== id)));

      const confirm = () => {
        const ids = selected.slice();
        closeLauncher();
        if (ids.length >= 2) {
          prepareExplicitSplit();
          unminimizeForSplit();
          const leavesNow = treeStore.leafIds();
          const additionsOnly = leavesNow.length >= 2 && ids.length > leavesNow.length
            && leavesNow.every((id) => ids.indexOf(id) !== -1);
          if (additionsOnly) {
            for (const id of ids) {
              if (leavesNow.indexOf(id) === -1) {
                try { floatStore.remove(id); } catch {}
                try { treeStore.addPane(id); } catch {}
              }
            }
          } else if (!sameSessionIds(ids, leavesNow)) {
            buildSplitFromSessions(ids);
          }
          pendingSplitStore.clear();
          return;
        }
        const wasActive = treeStore.leafIds().length >= 2;
        pendingSplitStore.clear();
        if (!wasActive) {
          // Not in split mode yet: one pick becomes the pending split (the
          // dialog is also a way to stage the first conversation).
          if (ids.length === 1) {
            pendingSplitStore.add(ids[0]);
            showPaneToast(t("pendingAdded"), true);
          }
          return;
        }
        try { exitWorkspace(); } catch {}
        if (ids.length === 1) openSessionInMainView(ids[0]);
        showPaneToast(t("splitExited"), true);
      };

      return h("div", {
        className: "dsv-modal-backdrop",
        onPointerDown: (event) => {
          if (event.target === event.currentTarget) closeLauncher();
        },
        onKeyDown: (event) => {
          if (event.key !== "Escape") return;
          event.preventDefault();
          event.stopPropagation();
          closeLauncher();
        },
      },
        h("div", {
          className: "dsv-modal",
          role: "dialog",
          "aria-modal": "true",
          "aria-label": t("addSplitTitle"),
        },
          h("div", { className: "dsv-modal-head" },
            h("span", { className: "dsv-modal-title" }, t("addSplitTitle")),
            h("button", {
              type: "button",
              className: "dsv-modal-close",
              title: t("addSplitCancel"),
              "aria-label": t("addSplitCancel"),
              onClick: closeLauncher,
            }, "×"),
          ),
          h("div", { className: "dsv-modal-hint" }, t("addSplitHint")),
          h("input", {
            className: "dsv-modal-search",
            type: "search",
            autoFocus: true,
            placeholder: t("railSearch"),
            value: query,
            onChange: (event) => setQuery(event.target.value),
          }),
          h("div", { className: "dsv-modal-body" },
            visible.length === 0 ? h("div", { className: "dsv-pick-empty" }, t("addSplitEmpty")) : null,
            visible.map((item) => h(SplitPickRow, {
              key: item.id,
              item: {
                title: item.title,
                sub: item.summary !== null && item.summary.cwd !== undefined ? basenameOf(item.summary.cwd) : "",
                tag: treeLeaves.indexOf(item.id) !== -1
                  ? "addSplitInSplit"
                  : (pendingIds.indexOf(item.id) !== -1 ? "addSplitPending" : null),
              },
              checked: selected.indexOf(item.id) !== -1,
              onToggle: () => toggle(item.id),
            })),
          ),
          h("div", { className: "dsv-modal-foot" },
            h("span", { className: "dsv-modal-count" }, t("addSplitSelected", { n: selected.length })),
            h("button", { type: "button", className: "dsv-modal-btn", onClick: closeLauncher }, t("addSplitCancel")),
            h("button", { type: "button", className: "dsv-modal-btn accent", onClick: confirm }, t("addSplitConfirm")),
          ),
        ),
      );
    }

    /** The split-view panel's own page while it cannot show the canvas yet.
        Three states share one card shell: the kill switch is off (offer Enable),
        the crash guard paused the split (offer Retry), or fewer than two
        conversations are staged (the multi-select picker). Confirming the
        picker with two or more conversations builds the split immediately, so
        the panel turns into the canvas without leaving the page. */
    function PanelSplitPicker() {
      const runtime = useRuntime();
      const sessions = useSessionsList();
      const tree = useTree();
      const treeLeaves = tree === null || tree === undefined || tree.root === null ? [] : leafOf(tree.root, []);
      const initial = treeLeaves.length > 0 ? treeLeaves.slice() : pendingSplitStore.ids().slice();
      const [selected, setSelected] = React.useState(initial);
      const [query, setQuery] = React.useState("");
      const pendingIds = pendingSplitStore.ids();
      const items = splitPickableItems(sessions, selected);
      React.useEffect(() => {
        try {
          if (sessionsListSource !== undefined && sessionsListSource !== null
              && typeof sessionsListSource.refresh === "function") sessionsListSource.refresh();
        } catch {}
      }, []);
      const card = (titleText, bodyText, action, options) => h("div", { className: "dsv-panel-picker", "data-plugin": PLUGIN_ID },
        h("div", { className: "dsv-modal dsv-panel-card dsv-panel-card-narrow" },
          h("div", { className: "dsv-modal-head" },
            h("span", { className: "dsv-panel-glyph", "aria-hidden": "true" }, h(SplitViewGlyph, { size: 18 })),
            h("span", { className: "dsv-modal-title" }, titleText),
          ),
          bodyText !== null && bodyText !== undefined ? h("div", { className: "dsv-modal-hint" }, bodyText) : null,
          action !== null && action !== undefined
            ? h("div", { className: "dsv-modal-foot" },
                h("span", { className: "dsv-modal-count" }, options !== undefined && options.note !== undefined ? options.note : ""),
                h("button", { type: "button", className: "dsv-modal-btn accent", onClick: action.run }, action.label),
              )
            : null,
        ),
      );
      if (runtime.enabled !== true) {
        return card(t("panelDisabledTitle"), t("panelDisabledBody"), {
          label: t("panelEnable"),
          run: () => { try { setEnabled(true); } catch {} },
        });
      }
      if (runtime.safeMode === true) {
        return card(t("panelSafeTitle"), t("panelSafeBody"), {
          label: t("retryLabel"),
          run: () => { try { retryWorkspace(); } catch {} },
        });
      }
      const needle = query.trim().toLowerCase();
      const visible = items.filter((item) => needle === "" || item.title.toLowerCase().includes(needle));
      const toggle = (id) => setSelected((previous) => (previous.indexOf(id) === -1
        ? previous.concat([id])
        : previous.filter((value) => value !== id)));
      const confirm = () => {
        if (selected.length < 2) {
          showPaneToast(t("panelNeedTwo"), true);
          return;
        }
        if (!buildSplitFromSessions(selected)) showPaneToast(t("panelNeedTwo"), true);
      };
      return h("div", { className: "dsv-panel-picker", "data-plugin": PLUGIN_ID },
        h("div", { className: "dsv-modal dsv-panel-card" },
          h("div", { className: "dsv-modal-head" },
            h("span", { className: "dsv-panel-glyph", "aria-hidden": "true" }, h(SplitViewGlyph, { size: 18 })),
            h("span", { className: "dsv-modal-title" }, t("panelPickTitle")),
          ),
          h("div", { className: "dsv-modal-hint" }, t("panelPickHint")),
          h("input", {
            className: "dsv-modal-search",
            type: "search",
            placeholder: t("railSearch"),
            value: query,
            onChange: (event) => setQuery(event.target.value),
          }),
          h("div", { className: "dsv-modal-body" },
            visible.length === 0 ? h("div", { className: "dsv-pick-empty" }, t("panelNoSessions")) : null,
            visible.map((item) => h(SplitPickRow, {
              key: item.id,
              item: {
                title: item.title,
                sub: item.summary !== null && item.summary.cwd !== undefined ? basenameOf(item.summary.cwd) : "",
                tag: treeLeaves.indexOf(item.id) !== -1
                  ? "addSplitInSplit"
                  : (pendingIds.indexOf(item.id) !== -1 ? "addSplitPending" : null),
              },
              checked: selected.indexOf(item.id) !== -1,
              onToggle: () => toggle(item.id),
            })),
          ),
          h("div", { className: "dsv-modal-foot" },
            h("span", { className: "dsv-modal-count" },
              selected.length < 2 ? t("panelNeedTwo") : t("addSplitSelected", { n: selected.length })),
            h("button", {
              type: "button",
              className: "dsv-modal-btn accent",
              disabled: selected.length < 2,
              onClick: confirm,
            }, t("panelPickConfirm")),
          ),
        ),
      );
    }

    function SplitLauncherMenu({ request }) {
      const runtime = useRuntime();
      const tree = useTree();
      const pending = usePendingSplit();
      const ref = React.useRef(null);
      const [pos, setPos] = React.useState(null);
      const leaves = tree.root === null ? [] : leafOf(tree.root, []);
      const active = leaves.length >= 2;

      React.useLayoutEffect(() => {
        const element = ref.current;
        if (element === null) return;
        const width = element.offsetWidth || 200;
        const height = element.offsetHeight || 210;
        const rect = request !== null && request !== undefined ? request.rect : null;
        let left = rect !== null && rect !== undefined ? rect.left : 12;
        left = Math.min(Math.max(8, left), Math.max(8, window.innerWidth - width - 8));
        let top;
        if (rect !== null && rect !== undefined) {
          top = rect.top - height - 6;
          if (top < 8) top = Math.min(window.innerHeight - height - 8, rect.bottom + 6);
        } else {
          top = window.innerHeight - height - 12;
        }
        setPos({ left, top });
      }, [request]);

      React.useEffect(() => {
        const onPointerDown = (event) => {
          const target = event.target;
          if (target !== null && target !== undefined && typeof target.closest === "function") {
            try {
              if (target.closest(".dsv-launcher-menu") !== null) return;
              if (target.closest(".dsv-footer-btn") !== null) return;
              if (target.closest(".dsv-fallback-launcher") !== null) return;
            } catch {}
          }
          closeLauncher();
        };
        const onKeyDown = (event) => {
          if (event.key !== "Escape") return;
          event.preventDefault();
          event.stopPropagation();
          closeLauncher();
        };
        document.addEventListener("pointerdown", onPointerDown, true);
        document.addEventListener("keydown", onKeyDown, true);
        return () => {
          document.removeEventListener("pointerdown", onPointerDown, true);
          document.removeEventListener("keydown", onKeyDown, true);
        };
      }, []);

      const row = (key, icon, label, onClick, options) => h("button", {
        key,
        type: "button",
        role: "menuitem",
        className: "dsv-launcher-item" + (options !== undefined && options.danger === true ? " danger" : ""),
        disabled: options !== undefined && options.disabled === true,
        onClick: options !== undefined && options.disabled === true ? undefined : onClick,
      },
        h("span", { className: "dsv-launcher-icon", "aria-hidden": "true" }, icon),
        h("span", null, label),
      );

      return h("div", {
        ref,
        className: "dsv-launcher-menu",
        role: "menu",
        "aria-label": t("menuTitle"),
        style: pos === null ? { left: "-9999px", top: "-9999px" } : pos,
      },
        h("div", { className: "dsv-launcher-header" },
          pending.length > 0 ? t("pendingBadge", { n: pending.length }) : t("menuTitle")),
        row("add", "＋", t("menuAddSplit"), () => { closeLauncher(); openAddSplitDialog(request.source); }),
        h("div", { key: "separator-top", className: "dsv-launcher-separator" }),
        row("exit", "✕", t("exitSplit"), () => { closeLauncher(); try { exitWorkspace(); } catch {} }, { disabled: !active }),
        row("minimize", "—", t("menuMinimizeSplit"), () => { closeLauncher(); try { minimizeWorkspace(); } catch {} }, {
          disabled: !active || runtime.minimized === true,
        }),
        h("div", { key: "separator-bottom", className: "dsv-launcher-separator" }),
        row("performance", "⚡", t("performanceMode") + (runtime.performance === true ? " ✓" : ""),
          () => { closeLauncher(); setPerformanceMode(runtime.performance !== true); }),
        row("reload", "↻", t("refreshInterface"), () => { closeLauncher(); try { location.reload(); } catch {} }),
        desktopShell()
          // Drawn SVG, not the U+23FB power symbol: that codepoint is missing
          // from the default CJK font stack on Windows and rendered as a
          // mojibake box in the launcher menu.
          ? row("restart", h(RestartIcon, { size: 15 }), t("restartApp"), () => { closeLauncher(); openRestartDialog(); })
          : null,
        row("help", "?", t("helpOpen"), () => { closeLauncher(); openHelp(); }),
        row("reset", "↺", t("menuResetSplit"), () => { closeLauncher(); resetSplitEnvironment(); }, { danger: true }),
      );
    }

    /** Settings → Split workspace page: the same controls as the footer menu,
        reachable from the system Settings panel as well. */
    function SettingsSection(props) {
      const runtime = useRuntime();
      const tree = useTree();
      const pending = usePendingSplit();
      const floats = useFloats();
      const leaves = tree.root === null ? [] : leafOf(tree.root, []);
      const active = leaves.length >= 2;
      const appWindow = runtime.appWindow;
      const closeThen = (fn) => {
        try { if (props !== null && props !== undefined && typeof props.close === "function") props.close(); } catch {}
        try { fn(); } catch {}
      };
      const value = (text) => h("span", { className: "dsv-settings-value" }, text);
      const row = (key, label, content) => h("div", { key, className: "dsv-settings-row" },
        h("span", { className: "dsv-settings-row-label" }, label),
        content,
      );
      const button = (key, label, onClick, options) => h("button", {
        key,
        type: "button",
        className: "dsv-settings-btn"
          + (options !== undefined && options.accent === true ? " accent" : "")
          + (options !== undefined && options.danger === true ? " danger" : ""),
        disabled: options !== undefined && options.disabled === true,
        onClick: options !== undefined && options.disabled === true ? undefined : onClick,
      }, label);
      return h("div", { className: "dsv-settings", "data-plugin": PLUGIN_ID },
        h("div", { className: "dsv-settings-desc" }, t("settingsDesc")),
        h("section", { className: "dsv-settings-group" },
          h("h3", { className: "dsv-settings-group-title" }, t("settingsStatus")),
          row("version", t("settingsVersion"), value("v" + PLUGIN_VERSION)),
          row("panes", t("settingsPanes"), value(String(leaves.length))),
          row("pending", t("settingsPending"), value(String(pending.length))),
          row("floats", t("settingsFloats"), value(String(floats.windows.length))),
          appWindow !== null && appWindow !== undefined
            ? row("appwindow", t("menuSystemWindow"), value(appWindow.id))
            : null,
        ),
        h("section", { className: "dsv-settings-group" },
          h("h3", { className: "dsv-settings-group-title" }, t("settingsPerformance")),
          h("div", { className: "dsv-settings-row" },
            h("div", { className: "dsv-settings-label" },
              h("span", null, t("settingsPerformance")),
              h("span", { className: "dsv-settings-value" }, t("settingsPerformanceDesc")),
            ),
            button("performance", runtime.performance === true ? t("performanceOn") : t("performanceOff"),
              () => setPerformanceMode(runtime.performance !== true),
              { accent: runtime.performance === true }),
          ),
        ),
        h("section", { className: "dsv-settings-group" },
          h("h3", { className: "dsv-settings-group-title" }, t("settingsActions")),
          h("div", { className: "dsv-settings-actions" },
            button("panel", t("panelTitle"), () => closeThen(() => selectSplitPanel())),
            button("add", t("menuAddSplit"), () => closeThen(() => openAddSplitDialog("footer")), { accent: true }),
            button("exit", t("exitSplit"), () => { try { exitWorkspace(); } catch {} }, { disabled: !active }),
            button("minimize", t("menuMinimizeSplit"), () => { try { minimizeWorkspace(); } catch {} }, { disabled: !active || runtime.minimized === true }),
            button("refresh", t("refreshInterface"), () => { try { location.reload(); } catch {} }),
            desktopShell()
              ? button("restart", t("restartApp"), () => closeThen(() => openRestartDialog()))
              : null,
            appWindow !== null && appWindow !== undefined
              ? button("closeappwindow", t("independentClose"), () => closeThen(() => closeAppWindow()))
              : null,
            button("help", t("helpOpen"), () => closeThen(() => setRuntime({ helpOpen: true }))),
            button("reset", t("menuResetSplit"), () => { try { resetSplitEnvironment(); } catch {} }, { danger: true }),
          ),
        ),
      );
    }

    /** Fallback entry point when the stock sidebar footer does not render this
        plugin's action (collapsed/absent sidebar, a layout that replaces the
        footer, or an older host whose footer slot is empty). The launcher menu
        stays reachable from the conversation column's bottom-left corner. */
    function LauncherFallback() {
      const runtime = useRuntime();
      const launcher = useLauncherState();
      const pending = usePendingSplit();
      const [footerVisible, setFooterVisible] = React.useState(true);
      React.useEffect(() => {
        const check = () => {
          let visible = false;
          try {
            const button = document.querySelector(".dsv-footer-btn");
            visible = button !== null && button !== undefined && button.getBoundingClientRect().width > 0;
          } catch {}
          setFooterVisible(visible);
        };
        check();
        const timer = window.setInterval(check, runtime.performance === true ? 3000 : 1200);
        return () => { try { window.clearInterval(timer); } catch {} };
      }, [runtime.performance, runtime.enabled]);
      if (runtime.enabled !== true || footerVisible || launcher.mode !== "closed") return null;
      // Own the conversation column's bottom-left corner when its bounds are
      // known (so the fallback never sits on the stock sidebar controls); fall
      // back to the viewport corner when geometry is not measured yet.
      let style = null;
      try {
        const bounds = measureColumnBounds();
        if (bounds !== null && bounds !== undefined && bounds.ok === true) {
          style = {
            left: Math.max(8, bounds.left) + 16 + "px",
            bottom: Math.max(8, bounds.bottom) + 16 + "px",
          };
        }
      } catch {}
      return h("button", {
        type: "button",
        className: "dsv-fallback-launcher",
        style,
        title: t("menuTitle"),
        "aria-label": t("fallbackLauncher"),
        "aria-haspopup": "menu",
        onClick: (event) => openLauncherMenu(event.currentTarget),
      },
        h(SplitViewGlyph, { size: 15 }),
        h("span", { className: "dsv-fallback-label" }, t("fallbackLauncher")),
        pending.length > 0 ? h("span", { className: "dsv-footer-badge" }, String(pending.length)) : null,
      );
    }

    /** Always-mounted launcher layer (inside the shell.overlay seat). */
    function SplitLauncherLayer() {
      const launcher = useLauncherState();
      // A split that becomes active through any other entry point (drag,
      // pane-header picker, external API) retires the pending pick, so the
      // badge can never promise a pending conversation that is now a pane.
      React.useEffect(() => treeStore.subscribe(() => {
        if (treeStore.isActive() && pendingSplitStore.size() > 0) pendingSplitStore.clear();
      }), []);
      if (launcher.mode === "menu") return h(SplitLauncherMenu, { request: launcher });
      if (launcher.mode === "dialog") return h(AddSplitDialog, null);
      if (launcher.mode === "restart") return h(RestartDialog, null);
      return h(LauncherFallback, null);
    }


    /** One floating window: a fixed, movable, resizable frame around the real
        pane (header + transcript + composer). The pane header is the drag
        handle; the wrapper draws the window frame and owns the resize edges. */
//#endregion src/client/launcher.js

//#region src/client/float-window.js
    function FloatWindow({ id, x, y, width, height, zIndex, focused }) {
      const runtime = useRuntime();
      const style = {
        left: x + "px", top: y + "px", width: width + "px", height: height + "px",
        zIndex: zIndex,
      };
      return h("div", {
        className: "dsv-float-window" + (focused ? " focused" : ""),
        "data-dsv-float": id,
        style,
        onPointerDownCapture: () => { try { floatStore.focus(id); } catch {} },
      },
        h("div", { className: "dsv-float-body" },
          h(RenderLeaf, { id, chrome: true, generation: runtime.generation, floating: true })),
        ["n", "s", "e", "w", "ne", "nw", "se", "sw"].map((dir) => h("div", {
          key: dir,
          className: "dsv-float-resize dsv-float-resize-" + dir,
          "data-dsv-float-resize": dir,
          onPointerDown: (event) => beginFloatGesture(id, dir, event),
          onPointerMove: moveFloatGesture,
          onPointerUp: endFloatGesture,
          onPointerCancel: endFloatGesture,
        })),
      );
    }

    /** Always-mounted floating layer. It renders above the split overlay and
        is independent of the split activation gate: one conversation can float
        with zero panes. The composer bridge is acquired only while at least one
        window exists, so the inactive plugin still observes nothing. */
    function FloatLayer() {
      const runtime = useRuntime();
      const floats = useFloats();
      const windows = floats.windows;
      const count = windows.length;
      const appWindow = runtime.appWindow;
      const appWindowOpen = appWindow !== null && appWindow !== undefined && appWindow.minimized !== true;
      React.useEffect(() => {
        if (runtime.enabled !== true || count === 0) return undefined;
        floatLayerMounted = true;
        const release = acquireComposerAnchorBridge();
        return () => { floatLayerMounted = false; release(); };
      }, [runtime.enabled, count === 0]);
      React.useEffect(() => {
        if (count === 0) return undefined;
        const clampAll = () => {
          // Window resizes clamp once at settle (the settle listener below);
          // this path used to re-measure the column on every resize frame.
          if (layoutBusy()) return;
          const work = chipWorkRect();
          for (const win of floatStore.getSnapshot().windows) {
            const next = clampFloatRect(win, work);
            if (next.x !== win.x || next.y !== win.y || next.w !== win.w || next.h !== win.h) {
              floatStore.setRect(win.id, next, false);
            }
          }
        };
        clampAll();
        window.addEventListener("resize", clampAll);
        const offSettle = onLayoutSettle(clampAll);
        // The column can change without a window resize (right-sidebar open/
        // close, shell layout transitions), so re-clamp on a low-frequency
        // backstop while floats exist. setRect is a no-op when nothing moved.
        // Perf mode keeps only the resize path.
        const timer = performanceModeOn() ? 0 : window.setInterval(clampAll, 1000);
        return () => {
          window.removeEventListener("resize", clampAll);
          offSettle();
          if (timer !== 0) {
            try { window.clearInterval(timer); } catch {}
          }
        };
      }, [count, runtime.performance]);
      if (runtime.enabled !== true || count === 0 || appWindowOpen) return null;
      // Stacking is a z-index swap, never a DOM reorder: moving a live editor
      // subtree (keyed React children) would blur the composer.
      const ranks = new Map();
      windows.slice().sort((a, b) => a.z - b.z).forEach((win, index) => ranks.set(win.id, index + 1));
      return h("div", {
        className: "dsv-float-layer",
        "data-dsv-float-layer": "true",
        "data-plugin": PLUGIN_ID,
      }, windows.map((win) => h(FloatWindow, {
        key: win.id,
        id: win.id,
        x: win.x,
        y: win.y,
        width: win.w,
        height: win.h,
        zIndex: ranks.get(win.id) || 1,
        focused: floats.focused === win.id,
      })));
    }

    /** Whole-page view used inside a standalone system window: one native
        conversation, native window controls, no split / floats / launcher. */
//#endregion src/client/float-window.js

//#region src/client/standalone.js
    // ---------------------------------------------------------------------
    // independent window (0.10.0)
    //
    // DSH Desktop exposes no plugin-facing BrowserWindow API: the main window
    // denies window.open, and a Host plugin runs in a Node child process. The
    // old "system window" therefore had to open the default browser. This
    // surface replaces it with a first-class window inside the application:
    // one native conversation, close / minimize / maximize-restore /
    // fullscreen controls, no browser dependency. It covers the app while
    // open and collapses to a restore chip when minimized.
    // ---------------------------------------------------------------------

    function appWindowSnapshot() {
      const state = runtimeState.appWindow;
      return state === null || state === undefined ? null : state;
    }

    /** Replace the browser window with the in-app independent window. */
    function openAppWindow(sessionId) {
      if (!isValidSessionId(sessionId)) return false;
      try { closeLauncher(); } catch {}
      try { if (floatStore.has(sessionId)) floatStore.remove(sessionId); } catch {}
      pendingSplitStore.remove(sessionId);
      setRuntime({ appWindow: { id: sessionId, minimized: false, maximized: false } });
      return true;
    }

    /** Close the independent window for one session (a different window stays). */
    function closeAppWindowFor(sessionId) {
      const state = appWindowSnapshot();
      if (state === null || state.id !== sessionId) return false;
      return closeAppWindow();
    }

    /** Close the independent window and return to the main conversation view. */
    function closeAppWindow() {
      const state = appWindowSnapshot();
      if (state === null) return false;
      setRuntime({ appWindow: null });
      try { openSessionInMainView(state.id); } catch {}
      return true;
    }

    function minimizeAppWindow() {
      const state = appWindowSnapshot();
      if (state === null || state.minimized === true) return false;
      setRuntime({ appWindow: Object.assign({}, state, { minimized: true }) });
      return true;
    }

    function restoreAppWindow() {
      const state = appWindowSnapshot();
      if (state === null || state.minimized !== true) return false;
      setRuntime({ appWindow: Object.assign({}, state, { minimized: false }) });
      return true;
    }

    function toggleMaximizeAppWindow() {
      const state = appWindowSnapshot();
      if (state === null) return false;
      setRuntime({ appWindow: Object.assign({}, state, { maximized: state.maximized !== true, minimized: false }) });
      return true;
    }

    /** One native conversation filling the independent window. */
    function IndependentSessionWindow({ sessionId, embedded }) {
      const runtime = useRuntime();
      const sessions = useSessionsList();
      const summary = sessions !== null && sessions !== undefined && sessions.byId !== undefined
        ? sessions.byId[sessionId]
        : undefined;
      const title = summary !== null && summary !== undefined
        ? (summary.displayTitle || summary.title || sessionId)
        : sessionId;
      React.useEffect(() => {
        const previous = document.title;
        try { document.title = title + " — DeepSeek Harness"; } catch {}
        return () => { try { document.title = previous; } catch {} };
      }, [title]);
      // The DOM session-list source normally observes only while a split is
      // live. This surface is a one-conversation workspace, so keep it warm
      // for the title and the re-hosted header.
      React.useEffect(() => {
        const source = sessionsListSource;
        if (source === undefined || source === null || typeof source.setActive !== "function") return undefined;
        try { source.setActive(true); } catch {}
        try { if (typeof source.refresh === "function") source.refresh(); } catch {}
        return () => {
          try { source.setActive(false); } catch {}
        };
      }, []);
      const state = appWindowSnapshot();
      return h("div", {
        className: "dsv-standalone" + (embedded === true ? " dsv-standalone-embedded" : ""),
        "data-dsv-standalone-window": sessionId,
      },
        h(RenderLeaf, {
          id: sessionId,
          chrome: true,
          generation: runtime.generation,
          standalone: true,
          appWindow: embedded === true,
          appWindowMaximized: state !== null && state.maximized === true,
        }),
      );
    }

    /** Window layer, rendered from the always-mounted shell overlay seat. */
    function AppWindowLayer() {
      const runtime = useRuntime();
      const state = runtime.appWindow;
      if (runtime.enabled !== true) return null;
      if (state === null || state === undefined || state.minimized === true) return null;
      return h("div", {
        className: "dsv-app-window-layer",
        "data-plugin": PLUGIN_ID,
      },
        h("div", {
          className: "dsv-app-window" + (state.maximized === true ? " maximized" : ""),
          "data-dsv-app-window": state.id,
        },
          h(IndependentSessionWindow, { sessionId: state.id, embedded: true }),
        ),
      );
    }

    /** Restore chip shown while the independent window is minimized. */
    function AppWindowChip() {
      const runtime = useRuntime();
      const sessions = useSessionsList();
      const state = runtime.appWindow;
      if (state === null || state === undefined || state.minimized !== true) return null;
      const summary = sessions !== null && sessions !== undefined && sessions.byId !== undefined
        ? sessions.byId[state.id]
        : undefined;
      const title = summary !== null && summary !== undefined
        ? (summary.displayTitle || summary.title || state.id)
        : state.id;
      return h("div", {
        className: "dsv-chip dsv-app-window-chip",
        "data-plugin": PLUGIN_ID,
        role: "status",
      },
        h("span", { className: "dsv-chip-text", title }, title),
        h("button", { type: "button", className: "dsv-chip-btn accent", onClick: restoreAppWindow }, t("independentRestore")),
        h("button", {
          type: "button", className: "dsv-chip-btn icon",
          title: t("independentClose"), "aria-label": t("independentClose"),
          onClick: closeAppWindow,
        }, "×"),
      );
    }

    // ---------------------------------------------------------------------
    // native system window (0.11.0)
    //
    // DSH Desktop has no plugin-facing BrowserWindow API, so the Host opens the
    // closest native equivalent: a real OS window (macOS AppKit NSWindow with a
    // WKWebView, driven by osascript) that loads the Host's authenticated web
    // client. The URL carries a hash marker, and this client boot turns that
    // page into a one-conversation window: no left sidebar, the requested
    // conversation active, and every other column (the right sidebar included)
    // left to the stock shell.
    // ---------------------------------------------------------------------

    const SYSTEM_WINDOW_HASH = "#dsv-system-window=";

    /** The session id carried by the native window URL hash, if any. */
    function systemWindowSessionId() {
      try {
        const hash = String(window.location.hash || "");
        if (!hash.startsWith(SYSTEM_WINDOW_HASH)) return null;
        const value = decodeURIComponent(hash.slice(SYSTEM_WINDOW_HASH.length).split("&")[0] || "");
        return isValidSessionId(value) ? value : null;
      } catch {
        return null;
      }
    }

    /** Zero the sidebar grid track while keeping the solved centre and
        right-sidebar tracks. AppFrame writes the whole track list as an inline
        React style, so only the first track is rewritten. */
    function zeroSystemWindowSidebarTrack() {
      try {
        const root = document.querySelector('[data-slot="root"]');
        if (root === null || root === undefined) return false;
        let frame = null;
        for (const element of root.querySelectorAll("div[style]")) {
          if (element.style !== undefined && element.style.gridTemplateColumns !== "") {
            frame = element;
            break;
          }
        }
        if (frame === null) return false;
        const value = String(frame.style.gridTemplateColumns || "");
        if (value === "" || value.startsWith("0px ")) return true;
        frame.style.gridTemplateColumns = "0px " + value.replace(/^\s*\S+\s+/, "");
        return true;
      } catch {
        return false;
      }
    }

    /** Re-zero the track whenever React re-solves the columns (right sidebar
        toggles, window resize, drawer mode). */
    function watchSystemWindowLayout() {
      let observer = null;
      let timer = 0;
      const attach = () => {
        const root = document.querySelector('[data-slot="root"]');
        if (root === null || root === undefined) return false;
        try {
          observer = new MutationObserver(() => { zeroSystemWindowSidebarTrack(); });
          observer.observe(root, { attributes: true, subtree: true, attributeFilter: ["style"] });
        } catch {}
        zeroSystemWindowSidebarTrack();
        return true;
      };
      if (!attach()) {
        let tries = 0;
        timer = window.setInterval(() => {
          tries += 1;
          if (attach() || tries >= 40) {
            window.clearInterval(timer);
            timer = 0;
          }
        }, 250);
      }
      return () => {
        if (observer !== null) {
          try { observer.disconnect(); } catch {}
        }
        if (timer !== 0) {
          try { window.clearInterval(timer); } catch {}
        }
      };
    }

    /** Activate the requested conversation once the stock shell is ready. The
        web client boots a fresh session first, so retry until the main view
        actually shows the requested id. */
    function activateSystemWindowSession(sessionId) {
      let tries = 0;
      const attempt = () => {
        tries += 1;
        if (currentSessionId() === sessionId) return;
        openSessionInMainView(sessionId);
        if (tries >= 12) return;
        window.setTimeout(attempt, 350);
      };
      window.setTimeout(attempt, 200);
    }

    // ---------------------------------------------------------------------
    // CSS anchor positioning fallback (native system window only)
    //
    // DSH's menus place portaled panels with CSS anchor positioning
    // (`position-anchor` + `anchor()` insets). Chromium implements it; WebKit /
    // WKWebView does not, so every dropdown loses its insets and falls back to
    // `top: 12px; left: 12px` — the top-left corner of the window, on top of the
    // header. This fallback reproduces the placement from the trigger that
    // opened the panel, using the placement attributes the stock Menu primitive
    // already publishes (`data-anchor-side` / `data-anchor-align`) and the
    // anchor custom properties the model selector keeps inline. It is inert on
    // engines with real anchor positioning support.
    // ---------------------------------------------------------------------

    // dsv-anchor-fallback:start — self-contained fallback (WKWebView fixture test).
    /** True when the engine can lay out `position: fixed` panels from anchors. */
    function cssAnchorPositioningSupported() {
      try {
        return typeof CSS !== "undefined"
          && typeof CSS.supports === "function"
          && CSS.supports("position-anchor: --dsv-probe")
          && CSS.supports("top: anchor(top)");
      } catch {
        return false;
      }
    }

    // dsv-anchor-math:start — pure placement math (unit-tested in test.mjs).
    function anchorPanelInsets(anchorRect, viewport, side, align, gap) {
      const margin = 12;
      const width = Math.max(0, viewport.width);
      const height = Math.max(0, viewport.height);
      const insets = {
        left: null, right: null, top: null, bottom: null,
        maxWidth: Math.max(120, width - margin * 2), maxHeight: null,
      };
      if (side === "top" || side === "bottom") {
        const space = side === "top"
          ? anchorRect.top - gap - margin
          : height - anchorRect.bottom - gap - margin;
        insets.maxHeight = Math.max(80, Math.min(space, height - margin * 2));
        if (side === "top") insets.bottom = height - anchorRect.top + gap;
        else insets.top = anchorRect.bottom + gap;
        if (align === "end") insets.right = Math.max(margin, width - anchorRect.right);
        else insets.left = Math.max(margin, anchorRect.left);
        return insets;
      }
      if (side === "right" || side === "left") {
        insets.top = Math.max(margin, Math.min(anchorRect.top, height - margin - 80));
        insets.maxHeight = Math.max(80, height - margin * 2);
        if (side === "right") insets.left = anchorRect.right + gap;
        else insets.right = Math.max(margin, width - anchorRect.left + gap);
        return insets;
      }
      return null;
    }
    // dsv-anchor-math:end

    /** Apply one computed placement to a portaled panel. */
    function applyAnchorPanelInsets(panel, anchor, side, align, gap) {
      const rect = anchor.getBoundingClientRect();
      if (rect.width <= 0 && rect.height <= 0) return false;
      const insets = anchorPanelInsets(rect, {
        width: document.documentElement.clientWidth || window.innerWidth || 0,
        height: document.documentElement.clientHeight || window.innerHeight || 0,
      }, side, align, gap);
      if (insets === null) return false;
      const style = panel.style;
      style.position = "fixed";
      style.top = insets.top === null ? "auto" : insets.top + "px";
      style.bottom = insets.bottom === null ? "auto" : insets.bottom + "px";
      style.left = insets.left === null ? "auto" : insets.left + "px";
      style.right = insets.right === null ? "auto" : insets.right + "px";
      style.maxHeight = insets.maxHeight + "px";
      style.maxWidth = insets.maxWidth + "px";
      try { panel.dataset.dsvAnchorFallback = ""; } catch {}
      return true;
    }

    /** The trigger a panel points at, when DSH shares it as a custom property
        with the trigger (the model selector does: --dsh-model-anchor). */
    function anchorFromCustomProperty(panel) {
      if (panel.style === undefined) return null;
      let name = "";
      let value = "";
      for (let index = 0; index < panel.style.length; index += 1) {
        const property = panel.style.item(index);
        if (typeof property !== "string" || !property.startsWith("--")) continue;
        const candidate = String(panel.style.getPropertyValue(property) || "").trim();
        if (!candidate.startsWith("--")) continue;
        name = property;
        value = candidate;
        break;
      }
      if (name === "" || value === "") return null;
      for (const node of document.querySelectorAll("[style]")) {
        if (node === panel || panel.contains(node)) continue;
        if (node.hasAttribute("data-menu-backing")) continue;
        if (String(node.style.getPropertyValue(name) || "").trim() !== value) continue;
        const rect = node.getBoundingClientRect();
        if (rect.width > 0 || rect.height > 0) return node;
      }
      return null;
    }

    /** Re-place stock menus while CSS anchor positioning is unavailable. */
    function installAnchorFallback() {
      if (cssAnchorPositioningSupported()) return null;
      if (document.body === null || document.body === undefined) return null;
      const state = { target: null, at: 0 };
      const timers = new Map();

      const remember = (element) => {
        if (element === null || element === undefined) return;
        state.target = element;
        state.at = Date.now();
      };
      const buttonFrom = (target) => (target instanceof Element
        ? target.closest('button, [role="button"], [role="menuitem"], [aria-haspopup]')
        : null);
      const onPointerDown = (event) => { remember(buttonFrom(event.target)); };
      const onPointerOver = (event) => {
        remember(event.target instanceof Element ? event.target.closest('[aria-haspopup="menu"]') : null);
      };
      const onKeyDown = (event) => {
        if (event.key !== "Enter" && event.key !== " " && event.key !== "Spacebar") return;
        remember(buttonFrom(event.target));
      };
      window.addEventListener("pointerdown", onPointerDown, true);
      window.addEventListener("pointerover", onPointerOver, true);
      window.addEventListener("keydown", onKeyDown, true);

      /** A trigger is usable when it is still mounted and has a box. Menu rows
          stay usable: a submenu anchors to the row that opened it. */
      const visibleAnchor = (element) => {
        if (!(element instanceof Element) || element.isConnected !== true) return null;
        const rect = element.getBoundingClientRect();
        return rect.width > 0 || rect.height > 0 ? element : null;
      };
      const recentAnchor = () => {
        if (state.target === null || Date.now() - state.at > 4000) return null;
        return visibleAnchor(state.target);
      };
      const activeAnchor = () => {
        const active = document.activeElement;
        if (!(active instanceof Element)) return null;
        // Focus usually moves into the opened menu; a menu row is not a trigger.
        if (active.closest('[role="menu"], [role="listbox"]') !== null) return null;
        return visibleAnchor(active.closest('button, [role="button"], [aria-haspopup]') || active);
      };

      const stop = (panel) => {
        const timer = timers.get(panel);
        if (timer === undefined) return;
        try { window.clearInterval(timer); } catch {}
        timers.delete(panel);
      };

      const update = (panel, anchor) => {
        if (panel.isConnected !== true) { stop(panel); return false; }
        const current = anchor.isConnected === true ? anchor : (recentAnchor() || activeAnchor());
        if (current === null) return false;
        const menu = panel.hasAttribute("data-anchor-side");
        const side = menu ? (panel.getAttribute("data-anchor-side") || "bottom") : "top";
        const align = menu ? (panel.getAttribute("data-anchor-align") || "start") : "end";
        const gap = String(panel.style.getPropertyValue("--dsh-model-anchor") || "") === "" ? 4 : 8;
        return applyAnchorPanelInsets(panel, current, side, align, gap);
      };

      const place = (panel) => {
        if (!(panel instanceof Element) || timers.has(panel)) return false;
        const menu = panel.hasAttribute("data-anchor-side");
        const model = panel.style !== undefined
          && String(panel.style.getPropertyValue("--dsh-model-anchor") || "") !== "";
        if (!menu && !model) return false;
        const anchor = anchorFromCustomProperty(panel) || recentAnchor() || activeAnchor();
        if (anchor === null) return false;
        update(panel, anchor);
        timers.set(panel, window.setInterval(() => { update(panel, anchor); }, 150));
        return true;
      };

      const observer = new MutationObserver((records) => {
        for (const record of records) {
          for (const node of record.addedNodes) {
            if (!(node instanceof Element)) continue;
            if (place(node)) continue;
            for (const panel of node.querySelectorAll("[data-anchor-side]")) place(panel);
          }
          for (const node of record.removedNodes) {
            if (!(node instanceof Element)) continue;
            stop(node);
            for (const panel of node.querySelectorAll("[data-anchor-side]")) stop(panel);
          }
        }
      });
      try {
        observer.observe(document.body, { childList: true, subtree: false });
      } catch {
        return null;
      }

      return () => {
        try { observer.disconnect(); } catch {}
        window.removeEventListener("pointerdown", onPointerDown, true);
        window.removeEventListener("pointerover", onPointerOver, true);
        window.removeEventListener("keydown", onKeyDown, true);
        for (const [, timer] of timers) {
          try { window.clearInterval(timer); } catch {}
        }
        timers.clear();
      };
    }
    // dsv-anchor-fallback:end

    /** Boot hook: returns a disposer only in a native system window. */
    function bootSystemWindow() {
      const sessionId = systemWindowSessionId();
      if (sessionId === null) return null;
      try { document.documentElement.dataset.dsvSystemWindow = "1"; } catch {}
      const disposeLayout = watchSystemWindowLayout();
      const disposeAnchorFallback = installAnchorFallback();
      activateSystemWindowSession(sessionId);
      return () => {
        try { disposeLayout(); } catch {}
        try { if (typeof disposeAnchorFallback === "function") disposeAnchorFallback(); } catch {}
      };
    }

    // The Host owns the system windows. This store mirrors their session ids
    // so the session menu can offer Enter / Exit; it polls only while a menu
    // observes it, and every open/close updates it optimistically.
    const nativeWindowStore = (() => {
      let sessions = [];
      const listeners = new Set();
      let timer = 0;
      let inflight = null;
      const emit = () => {
        for (const listener of [...listeners]) {
          try { listener(); } catch {}
        }
      };
      const publish = (value) => {
        const next = [];
        for (const id of Array.isArray(value) ? value : []) {
          if (isValidSessionId(id) && next.indexOf(id) === -1) next.push(id);
        }
        const same = next.length === sessions.length && next.every((id, index) => sessions[index] === id);
        if (same) return;
        sessions = next;
        emit();
      };
      /** Fetch the Host's window list; concurrent callers share one request.
          The returned promise always settles, so the menu never hangs. */
      const read = () => {
        if (inflight !== null) return inflight;
        inflight = Promise.resolve().then(() => {
          try {
            return fetch("/dsv/system-window", {
              method: "GET",
              cache: "no-store",
              headers: { "x-dsv-system-window": "1" },
            }).then((response) => response.json().catch(() => null)).then((payload) => {
              if (payload !== null && payload !== undefined && payload.ok === true && Array.isArray(payload.sessions)) {
                publish(payload.sessions);
              }
            }).catch(() => {});
          } catch {
            return undefined;
          }
        }).finally(() => { inflight = null; });
        return inflight;
      };
      return {
        getSnapshot: () => sessions,
        subscribe(listener) {
          if (typeof listener !== "function") return () => {};
          listeners.add(listener);
          if (listeners.size === 1) {
            read();
            timer = window.setInterval(read, 2000);
          }
          return () => {
            listeners.delete(listener);
            if (listeners.size === 0 && timer !== 0) {
              try { window.clearInterval(timer); } catch {}
              timer = 0;
            }
          };
        },
        has: (id) => sessions.indexOf(id) !== -1,
        markOpen(id) {
          if (!isValidSessionId(id) || sessions.indexOf(id) !== -1) return;
          sessions = sessions.concat([id]);
          emit();
        },
        markClosed(id) {
          if (sessions.indexOf(id) === -1) return;
          sessions = sessions.filter((entry) => entry !== id);
          emit();
        },
        refresh: () => read(),
      };
    })();

    /** Host action: open or close the native (OS) window for one conversation. */
    function requestSystemWindow(sessionId, mode) {
      if (!isValidSessionId(sessionId)) return false;
      const closing = mode === "close";
      if (!desktopShell()) {
        showPaneToast(t("systemWindowUnsupported"), true);
        return false;
      }
      showPaneToast(t(closing ? "systemWindowClosing" : "systemWindowOpening"), true);
      try {
        fetch("/dsv/system-window", {
          method: "POST",
          headers: { "content-type": "application/json", "x-dsv-system-window": "1" },
          body: JSON.stringify({ sessionId, action: closing ? "close" : "open" }),
          cache: "no-store",
        }).then((response) => response.json().catch(() => null)).then((payload) => {
          if (payload !== null && payload !== undefined && payload.ok === true) {
            if (closing) {
              nativeWindowStore.markClosed(sessionId);
              showPaneToast(t("systemWindowNativeClosed"), true);
            } else {
              nativeWindowStore.markOpen(sessionId);
              showPaneToast(t(payload.engine === "edge" ? "systemWindowEdgeOpened" : "systemWindowNativeOpened"), true);
            }
            return;
          }
          const code = payload !== null && payload !== undefined ? payload.error : undefined;
          if (payload !== null && payload !== undefined && typeof payload.detail === "string" && payload.detail !== "") {
            try { console.warn("[dsh-split-workspace] system window failed:", payload.detail); } catch {}
          }
          const failure = code === "unsupported-platform" || code === "not-desktop"
            ? "systemWindowUnsupported"
            : code === "webview2"
              ? "systemWindowWebView2Missing"
              : code === "auth"
                ? "systemWindowAuthFailed"
                : "systemWindowFailed";
          showPaneToast(t(failure), true);
        }).catch(() => {
          showPaneToast(t("systemWindowFailed"), true);
        });
      } catch {
        showPaneToast(t("systemWindowFailed"), true);
        return false;
      }
      return true;
    }

    /** Host diagnostics for system windows: returns the Host log tail (launch
        tokens are redacted by the Host). Also printed to the dev console. */
    function systemWindowLog() {
      try {
        return fetch("/dsv/system-window-log", {
          method: "GET",
          cache: "no-store",
          headers: { "x-dsv-system-window": "1" },
        }).then((response) => response.json().catch(() => null)).then((payload) => {
          if (payload === null || payload === undefined || typeof payload.log !== "string") return "";
          try {
            console.log("[dsh-split-workspace] system window log (" + String(payload.path || "") + "):\n" + payload.log);
          } catch {}
          return payload.log;
        }).catch(() => "");
      } catch {
        return Promise.resolve("");
      }
    }
//#endregion src/client/standalone.js

//#region src/client/apply.js
    function restoreSplit() {
      // Show the canvas FIRST: while the pane tree is warm-held, unminimizing is
      // just a visibility flip. The old order ran layout.selectPanel() and a full
      // native conversation switch (uiWorkspace.openSession) before the state
      // update, so the user waited through that switch for a view the canvas
      // immediately covers anyway.
      setRuntime({ minimized: false });
      writeMinimized(false);
      try {
        const layout = pluginCtx !== null && pluginCtx !== undefined && typeof pluginCtx.get === "function"
          ? pluginCtx.get("layout")
          : null;
        if (layout !== null && layout !== undefined && typeof layout.selectPanel === "function") {
          layout.selectPanel(null);
        }
        const tree = treeStore.getSnapshot();
        const sid = tree !== null && tree !== undefined
          ? (tree.focus !== null && tree.focus !== undefined ? tree.focus : treeStore.leafIds()[0])
          : undefined;
        if (sid !== undefined && sid !== null) {
          const workspace = pluginCtx !== null && pluginCtx !== undefined && typeof pluginCtx.get === "function"
            ? pluginCtx.get("uiWorkspace")
            : null;
          if (workspace !== null && workspace !== undefined && typeof workspace.openSession === "function") {
            // Align the covered stock view a moment later, and skip it when it
            // already shows that conversation. It stays invisible under the
            // canvas, so a native session switch there must never gate the
            // restore itself.
            window.setTimeout(() => {
              try {
                if (currentSessionId() === sid) return;
                workspace.openSession(sid);
              } catch {}
            }, 150);
          }
        }
      } catch {}
    }

    /** The sidebar's "分屏视图" row glyph; the sidebar renders it at its own
        icon size and tells it whether this panel is the selected one. */
    function SplitNavIcon(props) {
      const size = props !== null && props !== undefined && typeof props.size === "number" ? props.size : 18;
      const active = props !== null && props !== undefined && props.active === true;
      return h(SplitViewGlyph, { size, active });
    }

    /** Sidebar-footer entry point: opens the split menu (add / exit / minimize
        / reset). Adding a split from the menu makes the feature discoverable
        without a pane already open; drag-to-split stays the primary gesture. */
    function FooterSplitButton() {
      const launcher = useLauncherState();
      const pending = usePendingSplit();
      const open = launcher.mode !== "closed";
      return h("button", {
        type: "button",
        className: "dsv-footer-btn",
        title: pending.length > 0 ? t("pendingBadge", { n: pending.length }) : t("menuTitle"),
        "aria-label": t("menuTitle"),
        "aria-haspopup": "menu",
        "aria-expanded": open ? "true" : "false",
        "data-open": launcher.mode === "menu" ? "true" : "false",
        onClick: (event) => {
          if (open) {
            closeLauncher();
            return;
          }
          openLauncherMenu(event.currentTarget);
        },
      },
        h(SplitViewGlyph, { size: 15 }),
        pending.length > 0 ? h("span", { className: "dsv-footer-badge" }, String(pending.length)) : null,
      );
    }

    /** True while apply() has installed the plugin; guards double-apply (a
        Cordis reload used to stack a second registration and a second batch
        of effects on top of the live one). */
    let appliedOnce = false;

    function apply(ctx) {
      if (appliedOnce) return;
      const slots = ctx.get("slots");
      if (slots === undefined) return;
      appliedOnce = true;
      try {
        install(ctx, slots);
      } catch (error) {
        // DSH retries a failed client entry by re-running apply() on the SAME
        // module exports (the fiber restart does not re-materialize the
        // bundle), so keeping the once-guard set here would turn a single setup
        // throw into a plugin that never mounts again — no footer button, no
        // session menus, no Settings section, until the page is reloaded. That
        // is the "restart DSH to get the menus back" symptom. Clearing the flag
        // lets the next retry rebuild everything; whatever this attempt already
        // registered is disposed with the failed fiber.
        appliedOnce = false;
        throw error;
      }
    }

    /** Everything one successful apply() installs. Kept separate from the
        once-guard so a failed setup can clear it before DSH retries. */
    function install(ctx, slots) {
      const locale = ctx.get("locale");
      pluginCtx = ctx;
      sessionsService = ctx.get("sessions");
      // 0.1.x exposes the live list store on the sessions service; 0.2.0 does
      // not, so the rendered sidebar stands in (same snapshot shape, see
      // createDomSessionListSource).
      const serviceList = sessionsService !== undefined && sessionsService !== null ? sessionsService.list : undefined;
      if (serviceList !== undefined && serviceList !== null) {
        sessionsListSource = serviceList;
      } else {
        const domSource = createDomSessionListSource();
        sessionsListSource = domSource;
        domListSourceDispose = () => domSource.dispose();
      }
      uiSessionService = ctx.get("uiSession");
      slotsService = slots;
      localeService = locale;

      if (locale !== undefined) {
        try {
          ctx.effect(() => {
            const d1 = locale.register("splitView", "zh-CN", ZH);
            const d2 = locale.register("splitView", "zh", ZH);
            const d3 = locale.register("splitView", "en", EN);
            return () => {
              d1();
              d2();
              d3();
            };
          });
          const bound = locale.bind("splitView");
          const previous = translate;
          translate = (key) => {
            try {
              const value = bound(key);
              if (typeof value === "string" && value !== "" && value !== key) return value;
            } catch {}
            return previous(key);
          };
        } catch {}
      }

      ctx.effect(() => {
        // ONE composition tracker for the whole document — see composingIn.
        document.addEventListener("compositionstart", noteComposition, true);
        document.addEventListener("compositionupdate", noteComposition, true);
        document.addEventListener("compositionend", noteComposition, true);
        document.addEventListener("focusout", retireComposition, true);
        return () => {
          document.removeEventListener("compositionstart", noteComposition, true);
          document.removeEventListener("compositionupdate", noteComposition, true);
          document.removeEventListener("compositionend", noteComposition, true);
          document.removeEventListener("focusout", retireComposition, true);
          composingSince.clear();
        };
      }, "dsh-split-workspace: IME composition tracker");

      ctx.effect(() => insertStyle(DSV_CSS), "dsh-split-workspace: stylesheet");

      // A native system window boots this same client on the plain web origin.
      // Remove the left sidebar, keep the stock right sidebar, and activate the
      // conversation named by the URL hash. No-op in every other window.
      ctx.effect(bootSystemWindow, "dsh-split-workspace: system window");

      // Performance mode is a CSS class on <html>; mirror the persisted flag
      // on every apply so a reload keeps it.
      ctx.effect(() => {
        applyPerformanceClass();
        return () => {
          try { document.documentElement.removeAttribute("data-dsv-performance"); } catch {}
        };
      }, "dsh-split-workspace: performance class");

      // Acknowledge the freshly loaded bundle. When the stored version is older
      // than this client, the user just got an update (usually after a reload
      // or a DSH restart) — say so once. The update-ready chip covers the
      // opposite direction: a newer version sitting on disk while this page
      // still runs the old bundle.
      ctx.effect(() => {
        try {
          const seen = storageGet(SEEN_VERSION_KEY);
          storageSet(SEEN_VERSION_KEY, PLUGIN_VERSION);
          if (seen !== null && seen !== undefined && seen !== "" && seen !== PLUGIN_VERSION) {
            const timer = window.setTimeout(() => {
              try { showPaneToast(t("updatedToast", { v: PLUGIN_VERSION }), true); } catch {}
            }, 1400);
            return () => { try { window.clearTimeout(timer); } catch {} };
          }
        } catch {}
        return () => {};
      }, "dsh-split-workspace: version notice");

      // Global chords (Alt+T, Alt+Shift+Arrows) ride the plugin's OWN
      // lifetime now: the old module-scope listeners stacked on every reload
      // and were never removed.
      ctx.effect(registerGlobalKeys, "dsh-split-workspace: global keys");

      // Inactive-mode drag bridge: dragging a conversation onto the stock
      // conversation column starts the split.
      ctx.effect(registerDragBridge, "dsh-split-workspace: drag bridge");

      // Session-row actions on both surfaces. 0.2.2+ gets them in the stock
      // session right-click menu through the contextMenus service; EVERY
      // supported build (including 0.2.0/0.2.1, which have no session right-
      // click menu) gets the same four rows in the stock "⋯" session menu via
      // this list slot. The slot is declared by the sidebar browser, so the
      // injection simply never runs on a host that does not ship it.
      ctx.effect(installSplitSessionMenu, "dsh-split-workspace: session menu");
      slots.inject("sidebar.workspaces.session.menu.item", function* () {
        const rows = [
          ["split-workspace.split", 500, SplitSessionMenuItem],
          ["split-workspace.float", 510, FloatSessionMenuItem],
          ["split-workspace.independent", 520, IndependentSessionMenuItem],
          ["split-workspace.native", 530, NativeSessionMenuItem],
        ];
        for (const [id, order, Component] of rows) {
          yield slots.register({
            name: "sidebar.workspaces.session.menu.item",
            id,
            order,
            locale: "splitView",
          }, Component);
        }
      });

      // 0.12.0: drawn icons for the session context menu's "分屏插件" group and
      // its four rows. The context menu resolves each action's icon key
      // through its inline keyed icon slot; the rows keep their stock text and
      // hover states, they just gain a glyph in front.
      const contextIcons = [
        [CONTEXT_ICON_PANEL, () => h(SplitViewGlyph, { size: 15, active: true })],
        [CONTEXT_ICON_SPLIT, () => h(TwoPaneGlyph, { size: 15 })],
        [CONTEXT_ICON_FLOAT, () => h(FloatPaneGlyph, { size: 15 })],
        [CONTEXT_ICON_WINDOW, () => h(WindowGlyph, { size: 15 })],
        [CONTEXT_ICON_NATIVE, () => h(NativeWindowGlyph, { size: 15 })],
      ];
      for (const entry of contextIcons) {
        const key = entry[0];
        const Icon = entry[1];
        slots.inject("contextMenu.icon", () =>
          slots.register({ name: "contextMenu.icon", key }, Icon),
        );
      }

      // Zero-cost when idle: marks the "layout is changing" window so the
      // per-pane observers can skip intermediate resize frames and measure
      // once when the window stops moving (0.12.0 resize responsiveness).
      ctx.effect(installWindowResizeTracker, "dsh-split-workspace: window resize tracker");

      // Right-sidebar repair: the split teardown could leave the sidebar-right
      // store open while its column was closed (the corner button then vanished
      // with no way back) or leave a stock control writing to a seat nobody
      // rendered (clicks looked dead). Watch those controls and heal the state.
      ctx.effect(() => {
        document.addEventListener("click", onRightbarStockClick, true);
        const kick = window.setTimeout(() => { try { rightbarSelfHeal(); } catch {} }, 1400);
        const timer = window.setInterval(() => { try { rightbarSelfHeal(); } catch {} }, 2000);
        return () => {
          document.removeEventListener("click", onRightbarStockClick, true);
          window.clearTimeout(kick);
          window.clearInterval(timer);
        };
      }, "dsh-split-workspace: rightbar repair");

      // Live reflow while a pane is dragged inside the split (move + hole
      // preview). Capture-phase so the reflow owns the drop before a pane's
      // own HTML5 drop handler can also move it.
      ctx.effect(registerPaneReflow, "dsh-split-workspace: pane reflow");

      // Live preview while a conversation is dragged from the stock sidebar
      // into the split: the panes take their post-drop boxes and a hole shows
      // the new pane before the mouse is released.
      ctx.effect(registerExternalReflow, "dsh-split-workspace: external drop preview");

      ctx.effect(
        () => () => {
          closeLauncher();
          pendingSplitStore.clear();
          try { document.querySelectorAll(".dsv-launcher-menu").forEach((element) => element.remove()); } catch {}
          sessionsService = undefined;
          sessionsListSource = undefined;
          if (domListSourceDispose !== null) {
            try {
              domListSourceDispose();
            } catch {}
            domListSourceDispose = null;
          }
          uiSessionService = undefined;
          slotsService = undefined;
          localeService = undefined;
          conversationT = null;
          dragPayload = null;
          pluginCtx = null;
          hostFaceCache = null;
          paneChatStores.clear();
          // Full teardown of the module-level registries: every retained
          // session reference, editor guard, intake hook and subscription
          // used to survive a plugin unload and leak into the next load.
          for (const reference of paneSessionReferences.values()) {
            try {
              if (reference !== null && typeof reference.release === "function") reference.release();
            } catch {}
          }
          paneSessionReferences.clear();
          for (const guard of paneEditorGuards.values()) {
            try {
              if (guard !== null && typeof guard.dispose === "function") guard.dispose();
            } catch {}
          }
          paneEditorGuards.clear();
          for (const timer of paneDisposeChecks.values()) {
            try { window.clearTimeout(timer); } catch {}
          }
          paneDisposeChecks.clear();
          paneLiveRefs.clear();
          for (const resolver of sessionFaceResolvers.values()) {
            try { resolver.dispose(); } catch {}
          }
          sessionFaceResolvers.clear();
          paneRetainFailures.clear();
          for (const unsubscribe of paneTypingUnsubs.values()) {
            try { unsubscribe(); } catch {}
          }
          paneTypingUnsubs.clear();
          chatScrollMemory.clear();
          lastSessionSummaries.clear();
          entryStoreCache.clear();
          clearEntryInjectCache();
          paneImageIntake.clear();
          paneKitWarned.clear();
          rootPendingBySession.clear();
          rootPendingListeners.clear();
          for (const key of Object.keys(captureLog)) delete captureLog[key];
          paneDebug.faces = {};
          paneDebug.last = null;
          composerChainDebug.last = null;
          rootStandard.value = null;
          rootStandard.pending = null;
          rootStandard.pendingGeneration = false;
          rootStandard.listeners.clear();
          composerModeStore.clear();
          composingSince.clear();
          lastTypedSessionId = null;
          // S9: translate used to wrap itself on every apply (closure chain
          // growth); reset to the EN fallback so a reload starts clean.
          translate = FALLBACK_TRANSLATE;
          activationMarked = false;
          failureWindow.length = 0;
          failureLog.clear();
          setRuntime({ active: false, geometryBlocked: false, helpOpen: false, tipVisible: false, appWindow: null });
          appliedOnce = false;
        },
        "dsh-split-workspace: service cleanup",
      );

      // The workspace rides inside a fail-open boundary AND hosts the plugin's
      // own chrome (safe-mode / blocked chip). SplitWorkspaceSeat is keyed by
      // the retry epoch, so a latched boundary can be remounted deliberately
      // instead of looping.
      slots.inject("shell.overlay", () =>
        slots.register({ name: "shell.overlay", id: "split-view-workspace", order: 0, label: () => t("label") }, (props) =>
          h(SplitWorkspaceSeat, props),
        ),
      );
      slots.inject("sidebar.footer.action", () =>
        slots.register({ name: "sidebar.footer.action", id: "split-workspace", order: 30, label: () => t("openSplit") }, () =>
          h(FooterSplitButton),
        ),
      );
      // 0.12.0: the "分屏视图" sidebar entry — a global panel row next to the
      // stock "插件" row (same sidebar.panellist list) plus the main panel it
      // selects. The row id and the main key MUST match: the row IS the panel
      // selector, and the layout resolves the main slot by that key.
      slots.inject("sidebar.panellist", () =>
        slots.register({
          name: "sidebar.panellist",
          id: SPLIT_PANEL_ID,
          // Directly below the stock "插件" row (order 0), above the other
          // customizable panels, so the entry sits at the top of the nav.
          order: 5,
          label: () => t("panelTitle"),
          locale: "splitView",
        }, SplitNavIcon),
      );
      slots.inject("main", () =>
        slots.register({
          name: "main",
          key: SPLIT_PANEL_ID,
          locale: "splitView",
        }, (props) => h(SplitPanelView, props)),
      );
      // A second entry point in the system Settings panel. The slot is
      // declared by the settings shell; injection waits until it exists.
      slots.inject("settings.section", () =>
        slots.register({
          name: "settings.section",
          id: "split-workspace",
          order: 40,
          label: () => t("settingsNav"),
        }, (props) => h(SettingsSection, props)),
      );
      slots.inject("settings.section.icon", () =>
        slots.register({ name: "settings.section.icon", id: "split-workspace" }, (props) =>
          h(SplitIconV, { size: props !== null && props !== undefined && typeof props.size === "number" ? props.size : 16 }),
        ),
      );
    }

    // dsh 0.1.5: client services (sessions/locale) are provided asynchronously
    // after the module map finishes loading. Without this declaration the
    // client plugin boots first, caches undefined services, and silently
    // renders empty panes. Cordis holds apply() until every listed service is
    // live; all three are available within ~3s on 0.1.5-rc.2.
    exports.inject = ["slots", "sessions", "locale", "uiSession"];
    exports.apply = apply;
    return module.exports;
  },
});
//#endregion src/client/apply.js
