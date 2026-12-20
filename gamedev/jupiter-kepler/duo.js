(() => {
  // Each glyph is drawn from the same bars, with unlit segments left visible.
  const segments = [
    [12, 10, 33, 10], [43, 10, 64, 10],
    [69, 17, 69, 46], [69, 64, 69, 93],
    [43, 100, 64, 100], [12, 100, 33, 100],
    [7, 64, 7, 93], [7, 17, 7, 46],
    [12, 55, 33, 55], [43, 55, 64, 55],
    [15, 20, 31, 45], [38, 18, 38, 46], [61, 20, 45, 45],
    [15, 90, 31, 65], [38, 64, 38, 92], [61, 90, 45, 65],
    [76, 100, 76, 100], [38, 100, 38, 100]
  ];
  const glyphs = {
    " ": [],
    "!": [11, 14, 17],
    "1": [2, 3],
    "2": [0, 1, 2, 4, 5, 6, 8, 9],
    D: [1, 2, 3, 4, 11, 14],
    G: [0, 1, 3, 4, 5, 6, 7, 9],
    H: [2, 3, 6, 7, 8, 9],
    I: [0, 1, 4, 5, 11, 14],
    O: [0, 1, 2, 3, 4, 5, 6, 7],
    P: [0, 1, 2, 6, 7, 8, 9],
    R: [0, 1, 2, 6, 7, 8, 9, 15],
    Y: [10, 12, 14]
  };
  const cues = {
    idle: { label: "Attract mode", jupiter: "P1 HI", kepler: "P2 HI" },
    ready: { label: "Players ready", jupiter: "P1RDY", kepler: "P2RDY" },
    round: { label: "Round start", jupiter: " GO! ", kepler: " GO! " }
  };

  const displays = ["jupiter", "kepler"].map((id) => {
    const canvas = document.getElementById(id + "-display");
    const bezel = canvas.parentElement;
    const context = canvas.getContext("2d");
    if (context) bezel.classList.add("canvas-ready");
    return {
      id, canvas, context,
      fallback: bezel.querySelector(".display-fallback"),
      color: getComputedStyle(bezel).getPropertyValue("--station-light").trim()
    };
  });
  const controls = document.getElementById("controls");
  const motion = document.getElementById("motion");
  const status = document.getElementById("cue-status");
  const cueButtons = controls.querySelectorAll("[data-cue]");
  // Walk the outside of the five-digit display from left to right and back.
  const perimeter = [6, 7].concat(
    Array.from({ length: 5 }, (_, digit) => [digit * segments.length, digit * segments.length + 1]).flat(),
    [4 * segments.length + 2, 4 * segments.length + 3],
    Array.from({ length: 5 }, (_, digit) => {
      const offset = (4 - digit) * segments.length;
      return [offset + 4, offset + 5];
    }).flat()
  );
  let activeCue = "idle";
  let step = 0;
  let timer = null;

  function render() {
    for (const display of displays) {
      const message = cues[activeCue][display.id];
      const { canvas, context, color, fallback } = display;
      fallback.textContent = message;
      if (!context) continue;

      const offset = display.id === "kepler" ? 6 : 0;
      const lit = timer === null ? null : perimeter[(step + offset) % perimeter.length];
      context.clearRect(0, 0, canvas.width, canvas.height);
      context.lineCap = "round";
      context.lineWidth = 6;
      context.strokeStyle = color;
      [...message].forEach((character, digit) => {
        const x = 22 + digit * 84;
        const on = glyphs[character];
        segments.forEach(([x1, y1, x2, y2], index) => {
          const moving = digit * segments.length + index === lit;
          context.globalAlpha = moving ? 1 : on.includes(index) ? 0.75 : 0.12;
          context.shadowBlur = moving ? 16 : 0;
          context.shadowColor = color;
          context.beginPath();
          context.moveTo(x + x1, 4 + y1);
          context.lineTo(x + x2, 4 + y2);
          context.stroke();
        });
      });
    }
  }

  function setMotion(enabled) {
    if (timer !== null) window.clearInterval(timer);
    step = 0;
    timer = enabled ? window.setInterval(() => {
      step = (step + 1) % perimeter.length;
      render();
    }, 110) : null;
    motion.setAttribute("aria-pressed", String(enabled));
    render();
  }

  function selectCue(id) {
    activeCue = id;
    const cue = cues[id];
    for (const button of cueButtons) {
      button.setAttribute("aria-pressed", String(button.dataset.cue === id));
    }
    motion.disabled = id !== "idle" || displays.some((display) => !display.context);
    setMotion(false);
    status.textContent = cue.label + " · Jupiter shows " + cue.jupiter.trim()
      + ". Kepler shows " + cue.kepler.trim() + ".";
  }

  for (const button of cueButtons) {
    button.addEventListener("click", () => selectCue(button.dataset.cue));
  }
  motion.addEventListener("click", () => setMotion(timer === null));
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && timer !== null) setMotion(false);
  });

  selectCue("idle");
  controls.hidden = false;
  document.getElementById("display-notice").hidden = true;
})();
