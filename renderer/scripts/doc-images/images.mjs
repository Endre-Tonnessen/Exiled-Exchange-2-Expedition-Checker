// The image list: one entry per PNG the Expedition docs use. render.mjs runs each entry's
// `steps` against a fresh page, draws `marks`, then crops to `crop` and writes `file`.
//
//   file   output name in docs/reference-images/
//   steps  async (ctx) => void. ctx: { page, wm, addExpeditionWidget(), q.* helpers }
//   marks  [{ target: <JS expression for an Element>, n: <arrow number>, side: <where the
//          arrow's tail sits> }]  (red arrows, see annotate.js)
//   crop   { around: [<JS expressions for Elements>], pad: { l, t, r, b } } - the PNG is
//          the union of these elements and the arrows, plus padding, clamped to the page.
//          Crop to what the reader needs; never include the supporters strip under the
//          settings window ("App development continues thanks to ...").
//
// Elements are found by their visible text or stable class, not by generated ids, so a
// wording change in the app fails the run loudly (render.mjs throws on a missing target)
// instead of producing a wrong picture.

// JS-expression builders (strings run inside the page).
const byText = (selector, text) =>
  `[...document.querySelectorAll(${JSON.stringify(selector)})].find(e=>e.innerText.trim().toLowerCase()===${JSON.stringify(text.toLowerCase())})`;
const section = (title) =>
  `[...document.querySelectorAll('section')].find(s=>s.querySelector('h3')&&s.querySelector('h3').innerText.trim().toLowerCase().startsWith(${JSON.stringify(title.toLowerCase())}))`;
// The settings that say what a row shows: 0 the name, 1 the price. The runes have a section.
const ROW_SETTING = (i) => `${section("What each row tells you")}.children[${i + 1}]`;
const RUNES = section("Rune tracking");
const BOX = "document.querySelector('div.fixed.cursor-move')";

// The reward rows (icons and text) in the reference screenshot, as fractions of the frame:
// from the first rune to where the rows end, as the app asks for. Green box in Step 3.
const REGION = { x: 0.0115, y: 0.109, width: 0.2575, height: 0.5 };
const GUIDE = "document.querySelector('div.fixed.pointer-events-none.border-green-500')";

/** Scrolls the settings pane so `sectionExpr`'s section starts at the top of it. */
const scrollSectionToTop = (ctx, sectionExpr) =>
  ctx.page.eval(
    `(()=>{const s=${sectionExpr};if(!s)throw new Error('section not found');
      const pane=s.closest('.overflow-y-auto');pane.scrollTop=s.offsetTop-pane.offsetTop-8;return pane.scrollTop})()`,
  );

export const images = [
  {
    file: "ExpeditionSetupStep1.png",
    // The add-widget popover opens on a real mouse hover over the ... button (CDP
    // Input.dispatchMouseEvent); a synthetic click event does not open it.
    steps: async ({ page }) => {
      await page.hover("document.querySelector('#widget-1 .fa-ellipsis-h').closest('button')");
      await page.waitFor(`!!(${byText("*", "Expedition Price Check")})`);
    },
    marks: [
      { target: "document.querySelector('#widget-1 .fa-ellipsis-h').closest('button')", n: 1, side: "right" },
      { target: byText("*", "Expedition Price Check"), n: 2, side: "left" },
    ],
    crop: {
      around: [
        "document.querySelector('#widget-1 .fa-ellipsis-h').closest('button')",
        byText("*", "Expedition Price Check"),
        byText("*", "Quest tracker"),
        byText("button", "Price check (Ctrl + V)") + "||document.querySelector('#widget-1 textarea')",
        byText("button", "Map rolling"),
      ],
      pad: { l: 20, t: 20, r: 20, b: 20 },
    },
  },
  {
    file: "ExpeditionSetupStep3.png",
    // Adding the widget opens its settings with the green region box; the box is then
    // placed over the reward column through the settings clone's region, the same object
    // a drag writes and Save commits.
    steps: async (ctx) => {
      await ctx.addExpeditionWidget();
      await ctx.setRegion(REGION);
    },
    marks: [
      // Short tail: a longer one runs the crop down into the game HUD's stat readout.
      { target: BOX, n: 1, side: "bottom", len: 50 },
      { target: "document.querySelector('input.font-poe')", n: 2, side: "left" },
      { target: byText("button", "save"), n: 3, side: "left" },
    ],
    crop: {
      around: [BOX, section("Setup"), byText("button", "save"), byText("button", "cancel")],
      // Starts at the Setup heading, below the title bar: the game HUD (FPS counter, buff
      // icons) sits at the very top of the reference screenshot.
      pad: { l: 12, t: -3, r: 15, b: 10 },
    },
  },
  {
    file: "ExpeditionFitBox.png",
    // What shows while the box is dragged: pressed, not released, so the guide stays.
    steps: async (ctx) => {
      await ctx.addExpeditionWidget();
      await ctx.setRegion(REGION);
      const [x, y] = await ctx.page.center(BOX);
      await ctx.page.mouse("mousePressed", x, y);
      await ctx.page.waitFor(`!!(${GUIDE})&&${GUIDE}.querySelector('img').complete`);
    },
    marks: [],
    crop: { around: [BOX, GUIDE], pad: { l: 12, t: 12, r: 12, b: 12 } },
  },
  {
    file: "ExpeditionSettings.png",
    // The name and price cards.
    steps: async (ctx) => {
      await ctx.addExpeditionWidget();
      await scrollSectionToTop(ctx, section("What each row tells you"));
    },
    marks: [],
    crop: {
      around: [ROW_SETTING(0), ROW_SETTING(1)],
      pad: { l: 10, t: 6, r: 10, b: 6 },
    },
  },
  {
    file: "ExpeditionRuneDisplay.png",
    // The rune cards with a rune choice picked, so the colour legend shows too.
    steps: async (ctx) => {
      await ctx.addExpeditionWidget();
      // The three stacked cards are taller than the settings window's 38rem cap, and a crop
      // of them would run into the Save/Cancel footer. Lift the cap for this image.
      await ctx.page.eval(
        `document.head.insertAdjacentHTML('beforeend','<style>[class*=_window_]{max-height:60rem !important}</style>')`,
      );
      const card = `${RUNES}.querySelectorAll('[role=radio]')[1]`;
      // Scrolled into view first: a real mouse click lands on whatever is at that point.
      await ctx.page.eval(`${card}.scrollIntoView({block:'center'})`);
      await ctx.page.click(card);
      await ctx.page.waitFor(`/no opinion recorded/i.test(${RUNES}.innerText)`);
      await scrollSectionToTop(ctx, RUNES);
    },
    marks: [],
    crop: {
      around: [RUNES],
      pad: { l: 10, t: 6, r: 10, b: 6 },
    },
  },
];
