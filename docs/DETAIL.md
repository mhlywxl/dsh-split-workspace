![Two DeepSeek Harness conversations side by side in the split workspace, with the session sidebar on the left and a draggable divider between the panes](preview.svg)

## Session menu entries

Every supported DSH build opens the session menu from a conversation row's **⋯** button. DSH 0.2.1 and older have no session right-click menu: the menu lists the four actions as flat rows — **Add to split / Leave split**, **Enter floating window / Exit floating window**, **Enter independent window / Exit independent window**, and **Enter system window / Exit system window** — after the stock rows, after a hairline separator, with no **Split plugin** header.

On DSH 0.2.2+ the `⋯` button and right-click open the same menu, where those four actions sit in its **Split plugin** submenu instead of as extra flat rows, so each action appears once; every row reads **Enter …** or **Exit …** according to the live state. See the [README](../README.md) for the rest.

## Reloading a conversation inside a pane (0.14.6)

Each pane owns its own slice of the conversation: the retained session generation, its history/event window, and the captured native components. If one of those breaks, the host keeps producing output while the pane stays on the last thing it painted — and leaving/re-entering split view does not rebuild the pane (the canvas is warm-held for 20 seconds), so only resetting the split used to recover.

The pane header's **⟳** (in the ⋯ menu of compact panes) releases that pane's session resources, drops the caches and remounts the pane body, so it re-retains the session, reopens its window and re-captures the native components; `window.__dshSplitWorkspace.reloadPane(sessionId)` is the console equivalent. Panes also retry a session window that is not open (bounded backoff, with an amber ⟳ hint in the header) and re-bind automatically when the upstream session generation is replaced.

In the same release, entering plan mode no longer drags the split canvas onto the right sidebar (the canvas stays on the conversation column while the plan preview is open, the plan-review card stays inside its own pane, and its buttons wrap instead of clipping in narrow panes), and clicking a file reference inside a pane always ends in a visible outcome (the preview opens in the right sidebar with a confirmation, and failures are reported).
