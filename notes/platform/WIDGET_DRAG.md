# How the widget background drag is built

Moved out of `ROADMAP.md` §16 on 2026-12-15 to keep that file a short plan. The section keeps its number there, with its status and the owner's decisions; this file holds the detail.

**How the widget drag is built** (2026-12-09): on by default, opt out with
`data-no-drag`, logic in the fork file `background-drag.ts` and one `@mousedown` in
`Widget.vue`. Rejected: an opt-in prop (about 10 upstream widget files to change) and
per-widget grab areas (Timer, the menu bar and Image strip have no title row). A drag
starts after 4 px, never on a control, link, editable element or scrollbar, nor in Move
mode; the click after a drag is swallowed; the anchor's x/y move, `anchor.pos` doesn't,
so the saved format is unchanged.
