(() => {
  "use strict";
  const $ = (selector, root = document) => root.querySelector(selector);
  const all = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const moves = ["JAB", "CROSS", "HOOK", "BLOCK", "KICK", "SWEEP", "DASH", "SUPER"];
  const leds = ["#ff333d", "#ff9b18", "#f8ed42", "#4cf887", "#fd4ab7", "#b270ff", "#328bff", "#27ebff"];
  const cues = {
    idle:  ["JUPTR", "KEPLR"],
    ready: ["P1RDY", "P2RDY"],
    round: [" GO! ", " GO! "]
  };
  const directions = ["RIGHT", "DN RT", "DOWN", "DN LT", "LEFT", "UP LT", "UP", "UP RT"];
  const motion = $("#motion");
  const cueButtons = all("[data-cue]");
  let cue = "idle";
  let cueTimer, chaseTimer, step = 0;

  // Two half-bars per horizontal, four sides, four diagonals, two center
  // verticals and two dots in each of the five character cells.
  const bars = [
    [10,14,39,14], [41,14,70,14], [74,18,74,54], [74,58,74,94],
    [41,98,70,98], [10,98,39,98], [6,58,6,94], [6,18,6,54],
    [10,56,39,56], [41,56,70,56],
    [13,21,36,50], [40,18,40,51], [67,21,44,50],
    [13,91,36,62], [40,61,40,94], [67,91,44,62],
    [86,98,86,98], [40,98,40,98]
  ];
  const glyphs = {
    " ": [], "!": [11,14,17], "1": [2,3], "2": [0,1,2,4,5,6,8,9],
    A: [0,1,2,3,6,7,8,9], B: [0,1,2,3,4,5,9,11,14],
    C: [0,1,4,5,6,7], D: [0,1,2,3,4,5,11,14], E: [0,1,4,5,6,7,8,9],
    F: [0,1,6,7,8,9], G: [0,1,3,4,5,6,7,9], H: [2,3,6,7,8,9],
    I: [0,1,4,5,11,14], J: [2,3,4,5,6], K: [6,7,8,12,15], L: [4,5,6,7],
    N: [2,3,6,7,10,15], O: [0,1,2,3,4,5,6,7], P: [0,1,2,6,7,8,9],
    R: [0,1,2,6,7,8,9,15], S: [0,1,3,4,5,7,8,9], T: [0,1,11,14],
    U: [2,3,4,5,6,7], W: [2,3,6,7,13,15], Y: [10,12,14]
  };
  const perimeter = [6,7];
  for (let digit = 0; digit < 5; digit++) perimeter.push(18*digit, 18*digit+1);
  perimeter.push(74,75);
  for (let digit = 4; digit >= 0; digit--) perimeter.push(18*digit+4, 18*digit+5);

  function segment(ctx, bar, x) {
    const [x1, y1, x2, y2] = bar;
    const length = Math.hypot(x2 - x1, y2 - y1);
    ctx.save();
    ctx.translate(x + x1, y1);
    ctx.rotate(Math.atan2(y2 - y1, x2 - x1));
    if (!length) {
      ctx.moveTo(4,0);
      ctx.arc(0,0,4,0,Math.PI*2);
    } else {
      ctx.moveTo(0,0);
      ctx.lineTo(3.7,-4);
      ctx.lineTo(length-3.7,-4);
      ctx.lineTo(length,0);
      ctx.lineTo(length-3.7,4);
      ctx.lineTo(3.7,4);
    }
    ctx.closePath();
    ctx.restore();
  }

  function render(station) {
    const { ctx, color, core, index } = station;
    const message = station.message || cues[cue][index];
    if (station.last !== message) {
      station.fallback.textContent = message;
      station.output.textContent = station.name + " displays " + message.trim();
      station.last = message;
    }
    if (!ctx) return;
    const chase = chaseTimer && !station.message && cue === "idle";
    const position = (step + index*6) % perimeter.length;
    const phases = [[], [], []];
    const text = message.padStart(Math.floor((5 + message.length) / 2)).padEnd(5);
    [...text].forEach((letter, digit) => {
      const on = glyphs[letter];
      bars.forEach((bar, n) => {
        const head = chase && digit * bars.length + n === perimeter[position];
        const layer = head ? 2 : on.includes(n) ? 1 : 0;
        phases[layer].push([bar, 31 + digit * 112]);
      });
    });
    ctx.clearRect(0,0,590,112);
    phases.forEach((elements, i) => {
      if (!elements.length) return;
      ctx.beginPath();
      for (const [bar, x] of elements) segment(ctx, bar, x);
      ctx.globalAlpha = i ? 1 : .105;
      ctx.shadowColor = color;
      ctx.shadowBlur = i ? 23 : 0;
      ctx.fillStyle = color;
      ctx.fill();
      if (i) {
        ctx.shadowBlur = 7;
        ctx.fillStyle = i === 2 ? "#fff" : core;
        ctx.fill();
      }
    });
  }

  const stations = all(".station").map((node,index) => {
    const ctx = $("canvas", node).getContext("2d");
    const styles = getComputedStyle(node);
    const station = {
      node, ctx, index, name: index ? "Kepler" : "Jupiter",
      inputs: $(".inputs", node), fallback: $(".fallback", node), output: $("output", node),
      color: styles.getPropertyValue("--station-light").trim(),
      core: styles.getPropertyValue("--core").trim(),
      held: new Map(), pads: [], message: "", timer: null
    };
    if (ctx) {
      ctx.scale(2,2);
      $(".screen", node).classList.add("lit");
    }
    return station;
  });

  function selectCue(id) {
    clearTimeout(cueTimer);
    cue = id;
    for (const button of cueButtons) button.setAttribute("aria-pressed", String(button.dataset.cue === id));
    for (const s of stations) {
      if (!s.held.size) {
        clearTimeout(s.timer);
        s.message = "";
      }
      render(s);
    }
    if (id !== "idle") cueTimer = setTimeout(() => selectCue("idle"), 2600);
  }
  function toggleChase(on) {
    clearInterval(chaseTimer);
    step = 0;
    chaseTimer = on ? setInterval(() => {
      step = (step + 1) % perimeter.length;
      stations.forEach(render);
    }, 105) : null;
    motion.setAttribute("aria-pressed", String(on));
    stations.forEach(render);
  }
  cueButtons.forEach(button => button.addEventListener("click", () => selectCue(button.dataset.cue)));
  motion.addEventListener("click", () => {
    if (cue !== "idle") selectCue("idle");
    toggleChase(!chaseTimer);
  });
  if (stations.some(s => !s.ctx)) motion.hidden = true;

  // Input sources have independent lifetimes, including simultaneous fingers.
  function update(s) {
    const active = [...s.held.values()];
    const last = active[active.length - 1];
    for (const pad of s.pads) pad.classList.toggle("down", active.some(a => a.pad === pad));
    const stick = active.reverse().find(a => a.pad === s.lever);
    s.node.classList.toggle("moving", !!stick);
    s.node.style.setProperty("--move-x", (stick?.x || 0) * 1.9 + "%");
    s.node.style.setProperty("--move-y", (stick?.y || 0) * 1.8 + "%");
    clearTimeout(s.timer);
    if (last) {
      s.message = last.message;
      render(s);
    } else {
      s.timer = setTimeout(() => {
        s.message = "";
        render(s);
      }, 720);
    }
  }
  function hold(s, source, pad, message, x = 0, y = 0) {
    const current = s.held.get(source);
    if (current?.message === message && current.x === x && current.y === y) return;
    s.held.delete(source);
    s.held.set(source, { pad, message, x, y });
    update(s);
  }
  function release(s, source) {
    if (s.held.delete(source)) update(s);
  }
  function steer(s, source, x, y) {
    const length = Math.hypot(x, y);
    if (length < .22) {
      hold(s, source, s.lever, s.index ? "P2 HI" : "P1 HI");
      return;
    }
    const sector = (Math.round(Math.atan2(y,x) * 4 / Math.PI) + 8) % 8;
    hold(s, source, s.lever, directions[sector], x / Math.max(length, 1), y / Math.max(length, 1));
  }
  function makeButton(s, type, name, message) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = type;
    button.title = name;
    button.setAttribute("aria-label", s.name + " " + name);
    s.inputs.append(button);
    const isStick = type === "lever";
    function move(event) {
      const box = button.getBoundingClientRect();
      steer(s, event.pointerId,
        (event.clientX - box.left - box.width/2) / (box.width/2),
        (event.clientY - box.top - box.height/2) / (box.height/2));
    }
    button.addEventListener("pointerdown", event => {
      if (event.button !== 0) return;
      button.setPointerCapture(event.pointerId);
      if (isStick) move(event);
      else hold(s, event.pointerId, button, message);
    });
    if (isStick) button.addEventListener("pointermove", event => {
      if (button.hasPointerCapture(event.pointerId)) move(event);
    });
    for (const eventName of ["pointerup","pointercancel","lostpointercapture"]) {
      button.addEventListener(eventName, event => release(s,event.pointerId));
    }
    // Native activation without a pointer, e.g. a screen reader or switch.
    button.addEventListener("click", event => {
      if (event.detail) return;
      hold(s, "click", button, message);
      setTimeout(() => release(s,"click"), 160);
    });
    button.addEventListener("keydown", event => {
      if (!["Enter"," "].includes(event.key)) return;
      event.preventDefault();
      if (!event.repeat) hold(s, event.key, button, message);
    });
    return button;
  }
  const arrowKeys = { ArrowUp: [0,-1], ArrowDown: [0,1], ArrowLeft: [-1,0], ArrowRight: [1,0] };
  for (const s of stations) {
    const grip = document.createElement("span");
    grip.className = "grip";
    s.inputs.before(grip);
    s.lever = makeButton(s, "lever", "joystick", s.index ? "P2 HI" : "P1 HI");
    moves.forEach((move,n) => {
      const pad = makeButton(s, "pad", "button " + (n+1) + " · " + move, move);
      // Button centres on the 2061 × 763 artwork, local to either half.
      pad.style.setProperty("--x", [49.04,59.49,70.04,80.63][n % 4] + "%");
      pad.style.setProperty("--y", (36.85 + (n >= 4 ? 11.83 : 0) + (n % 4 ? 0 : 2.06)) + "%");
      pad.style.setProperty("--led", leds[n]);
      s.pads.push(pad);
    });
    s.pads.push(makeButton(s,"side","side button · Coin","COIN"));
    s.node.addEventListener("keydown", event => {
      if (event.altKey || event.metaKey || event.ctrlKey) return;
      const key = event.key;
      const direction = arrowKeys[key];
      const number = /^[1-8]$/.test(key);
      if (!direction && !number) return;
      event.preventDefault();
      if (event.repeat) return;
      if (direction) steer(s,key,...direction);
      else hold(s,key,s.pads[key - 1],moves[key - 1]);
    });
  }
  window.addEventListener("keyup", event => {
    for (const s of stations) release(s,event.key);
  });
  function resetInputs() {
    for (const s of stations) {
      s.held.clear();
      update(s);
      clearTimeout(s.timer);
      s.message = "";
    }
    selectCue("idle");
  }
  window.addEventListener("blur", resetInputs);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      toggleChase(false);
      resetInputs();
    }
  });
  selectCue("idle");
  document.body.classList.add("enabled");
  $("#controls").hidden = false;

  const instructions = $("#instructions");
  const viewer = $("#viewer");
  for (const [i,move] of moves.entries()) {
    const item = document.createElement("li");
    const key = document.createElement("kbd");
    key.textContent = i+1;
    key.style.setProperty("--led",leds[i]);
    item.append(key, move);
    $(".keymap").append(item);
  }
  $("#help").addEventListener("click", () => instructions.showModal());
  all("dialog").forEach(dialog => {
    $(".close",dialog).addEventListener("click",()=> dialog.close());
    dialog.addEventListener("click", event => {
      if (event.target !== dialog) return;
      const r = dialog.getBoundingClientRect();
      if (event.clientX < r.left || event.clientY < r.top || event.clientX > r.right || event.clientY > r.bottom) dialog.close();
    });
  });

  // Standard browser gamepads are optional. No hardware access is needed for
  // the on-screen controls. Only poll while a pad and this tab are active.
  if (navigator.getGamepads) {
    const slots = [null,null];
    let frame;
    function clearPad(s) {
      for (const source of s.held.keys()) {
        if (typeof source === "string" && source.startsWith("pad:")) release(s,source);
      }
    }
    function poll() {
      frame = null;
      if (document.hidden || !document.hasFocus() || viewer.open || instructions.open) {
        stations.forEach(clearPad);
        return;
      }
      let pads;
      try { pads = Array.from(navigator.getGamepads()).filter(Boolean); }
      catch { $("#pad-help").hidden = true; return; }
      for (const s of stations) {
        if (!pads.some(p => p.index === slots[s.index])) {
          clearPad(s);
          slots[s.index] = null;
        }
      }
      for (const pad of pads) {
        if (slots.includes(pad.index) || !slots.includes(null)) continue;
        slots[slots.indexOf(null)] = pad.index;
      }
      for (const s of stations) {
        const pad = pads.find(p => p.index === slots[s.index]);
        if (!pad) continue;
        const pressed = n => !!pad.buttons[n]?.pressed;
        const axis = n => Math.abs(pad.axes[n]) > .42 ? Math.sign(pad.axes[n]) : 0;
        const x = (pressed(15)-pressed(14)) || axis(0);
        const y = (pressed(13)-pressed(12)) || axis(1);
        if (x || y) steer(s,"pad:stick",x,y);
        else release(s,"pad:stick");
        moves.forEach((move, i) => {
          if (pressed(i)) hold(s,"pad:"+i,s.pads[i],move);
          else release(s,"pad:"+i);
        });
      }
      if (pads.length) frame = requestAnimationFrame(poll);
    }
    function resume() { if (!frame) frame = requestAnimationFrame(poll); }
    $("#pad-help").hidden = false;
    window.addEventListener("gamepadconnected",resume);
    window.addEventListener("focus",resume);
    document.addEventListener("visibilitychange",resume);
    instructions.addEventListener("close",resume);
    viewer.addEventListener("close",resume);
    resume();
  }

  const photos = all(".photos a");
  const filters = all(".filters button");
  function showBoard(id) {
    for (const album of all(".album")) album.hidden = album.id !== id;
    for (const button of filters) button.setAttribute("aria-pressed", String(button.getAttribute("aria-controls") === id));
  }
  filters.forEach(button => button.addEventListener("click", () => showBoard(button.getAttribute("aria-controls"))));
  showBoard("alpha");
  $(".filters").hidden = false;
  let photo = 0;
  const stage = $(".photo-stage");
  function displayPhoto(index) {
    photo = (index + photos.length) % photos.length;
    const link = photos[photo];
    const album = link.closest(".album");
    showBoard(album.id);
    const img = $("img",stage);
    img.src = link.href;
    img.alt = $("img",link).alt;
    $("#photo-title").textContent = $(".caption",link).textContent;
    $("#photo-info").textContent = link.dataset.caption;
    $("#photo-count").textContent = (photo + 1) + " / " + photos.length;
    $("#full").href = link.href;
  }
  if (viewer.showModal) {
    photos.forEach((link,index) => {
      link.setAttribute("aria-haspopup","dialog");
      link.addEventListener("click",event => {
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        displayPhoto(index);
        viewer.showModal();
      });
    });
    all("[data-step]").forEach(button => button.addEventListener("click",() => displayPhoto(photo + Number(button.dataset.step))));
    viewer.addEventListener("keydown",event => {
      if (event.key === "ArrowRight") displayPhoto(photo + 1);
      if (event.key === "ArrowLeft") displayPhoto(photo - 1);
    });
    viewer.addEventListener("close",() => photos[photo].focus({preventScroll:true}));
    let start;
    stage.addEventListener("touchstart",e => { start = e.touches.length === 1 ? e.touches[0] : null; }, {passive:true});
    stage.addEventListener("touchend",e => {
      if (!start) return;
      const dx = e.changedTouches[0].clientX - start.clientX;
      const dy = e.changedTouches[0].clientY - start.clientY;
      if (Math.abs(dx) > Math.max(48, Math.abs(dy)*1.4)) displayPhoto(photo + (dx < 0 ? 1 : -1));
      start = null;
    });
  }

  // A still field of stars, generated once per size.
  const sky = $("#stars");
  const skyCtx = sky.getContext("2d");
  function paintSky() {
    if (!skyCtx) return;
    const w = sky.clientWidth, h = sky.clientHeight;
    const ratio = Math.min(2,window.devicePixelRatio || 1);
    sky.width = w*ratio;
    sky.height = h*ratio;
    skyCtx.scale(ratio,ratio);
    let seed = 253;
    const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    for (let i = 0; i < w*h/1550; i++) {
      const x = random()*w, y = random()*h;
      const r = .26 + Math.pow(random(),5) * .94;
      skyCtx.fillStyle = "rgba(216,226,255," + (.18 + random()*.52) + ")";
      skyCtx.beginPath();
      skyCtx.arc(x,y,r,0,Math.PI*2);
      skyCtx.fill();
    }
  }
  paintSky();
  if ("ResizeObserver" in window) new ResizeObserver(paintSky).observe(sky);
})();
