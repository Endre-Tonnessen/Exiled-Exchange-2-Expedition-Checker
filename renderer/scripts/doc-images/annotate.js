// Injected into the page by render.mjs. Defines window.__annotate(marks): red arrows with
// "1." numbers, the look of the original setup images (owner's pick of three tried styles).
// marks: [{ el: Element, n: number, side?: "left"|"right"|"top"|"bottom", len?: tail length in px }]
// The arrow tail sits on `side` of the target and points at it.
(() => {
  const NS = "http://www.w3.org/2000/svg";
  const RED = "#ef2b2b";
  const TAIL = 110; // default tail length
  window.__annotate = (marks) => {
    document.getElementById("__ann")?.remove();
    const svg = document.createElementNS(NS, "svg");
    svg.id = "__ann";
    Object.assign(svg.style, {
      position: "fixed",
      inset: "0",
      width: "100vw",
      height: "100vh",
      zIndex: 100000,
      pointerEvents: "none",
    });
    svg.innerHTML = `<defs><filter id="__sh"><feDropShadow dx="0" dy="1" stdDeviation="1.5" flood-color="#000" flood-opacity=".8"/></filter></defs>`;
    document.body.appendChild(svg);
    const add = (tag, attrs, text) => {
      const e = document.createElementNS(NS, tag);
      for (const k in attrs) e.setAttribute(k, attrs[k]);
      if (text != null) e.textContent = text;
      svg.appendChild(e);
    };
    for (const m of marks) {
      const r = m.el.getBoundingClientRect();
      const side = m.side || "left";
      const TAIL_ = m.len ?? TAIL;
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      const [tx, ty] = {
        left: [r.left - TAIL_, cy],
        right: [r.right + TAIL_, cy],
        top: [cx, r.top - TAIL_],
        bottom: [cx, r.bottom + TAIL_],
      }[side];
      const [hx, hy] = {
        left: [r.left - 4, cy],
        right: [r.right + 4, cy],
        top: [cx, r.top - 4],
        bottom: [cx, r.bottom + 4],
      }[side];
      const ang = Math.atan2(hy - ty, hx - tx);
      const a = 16;
      const s = 0.45;
      // Paths, not <line>: <line> did not render on this page (measured).
      add("path", {
        d: `M${tx},${ty} L${hx},${hy}`,
        stroke: RED,
        "stroke-width": 4,
        fill: "none",
        // No drop shadow here: a filter on a perfectly horizontal or vertical path has an
        // empty bounding box and makes the whole shaft vanish (measured).
      });
      add("path", {
        d: `M${hx},${hy} L${hx - a * Math.cos(ang - s)},${hy - a * Math.sin(ang - s)} L${hx - a * Math.cos(ang + s)},${hy - a * Math.sin(ang + s)} Z`,
        fill: RED,
        filter: "url(#__sh)",
      });
      const lx = side === "left" ? tx - 30 : side === "right" ? tx + 8 : tx - 8;
      const ly = side === "top" ? ty - 8 : side === "bottom" ? ty + 30 : ty + 10;
      // A dark pill behind the number: over a busy game screenshot a bare red number is
      // hard to read (owner, 2026-12-15).
      add("rect", {
        x: lx - 6,
        y: ly - 28,
        width: 40,
        height: 38,
        rx: 8,
        fill: "#000",
        "fill-opacity": 0.65,
      });
      add(
        "text",
        {
          x: lx,
          y: ly,
          fill: RED,
          "font-size": 30,
          "font-family": "Segoe UI, sans-serif",
          filter: "url(#__sh)",
        },
        `${m.n}.`,
      );
    }
    return marks.length;
  };
})();
