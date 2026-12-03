(() => {
  "use strict";

  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");
  const liveStatus = document.getElementById("game-status");
  const W = canvas.width;
  const H = canvas.height;
  const keys = new Set();
  const pointer = { x: W * 0.68, y: H * 0.5 };
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const MAX_PARTICLES = 96;

  const levels = {
    1: {
      name: "THE QUIET MOORING",
      subtitle: "GUIDED STARTER / LOW CROSSWIND",
      windEvery: 13,
      windDuration: 3.2,
      windForce: 34,
      anchors: [{ x: 175, y: 370 }, { x: 518, y: 340 }, { x: 825, y: 366 }],
      platforms: [
        { x: 48, y: 488, w: 345, h: 22, guardL: true, guardR: true },
        { x: 423, y: 454, w: 236, h: 22, guardL: true, guardR: true },
        { x: 690, y: 488, w: 263, h: 22, guardL: true, guardR: true }
      ],
      chambers: [{ x: 297, y: 292, w: 72, h: 118 }, { x: 706, y: 283, w: 75, h: 132 }],
      sources: [{ x: 333, y: 346 }, { x: 741, y: 345 }],
      tokens: [{ x: 190, y: 466, vx: 0, radius: 11, label: "CARGO 01" }]
    },
    2: {
      name: "THE HOLLOW SPAN",
      subtitle: "ADVANCED / CROSSWIND WARNING",
      windEvery: 8,
      windDuration: 4.1,
      windForce: 92,
      anchors: [{ x: 115, y: 359 }, { x: 356, y: 322 }, { x: 603, y: 369 }, { x: 870, y: 320 }],
      platforms: [
        { x: 35, y: 492, w: 220, h: 22, guardL: true, guardR: false },
        { x: 282, y: 446, w: 214, h: 22, guardL: false, guardR: false },
        { x: 527, y: 495, w: 202, h: 22, guardL: false, guardR: false },
        { x: 760, y: 445, w: 207, h: 22, guardL: false, guardR: true }
      ],
      chambers: [
        { x: 166, y: 271, w: 69, h: 130 }, { x: 425, y: 265, w: 74, h: 132 },
        { x: 674, y: 290, w: 73, h: 125 }
      ],
      sources: [{ x: 201, y: 328 }, { x: 462, y: 327 }, { x: 711, y: 350 }],
      tokens: [
        { x: 132, y: 470, vx: 0, radius: 11, label: "CARGO 01" },
        { x: 628, y: 473, vx: 0, radius: 11, label: "CARGO 02" }
      ]
    }
  };

  let state;
  let previous = performance.now();
  let lastAnnouncement = "";

  function startLevel(number) {
    const level = levels[number];
    state = {
      mode: "playing", levelNumber: number, level,
      player: { x: 91, y: 454, vx: 0, vy: 0, w: 22, h: 34, grounded: false },
      sources: level.sources.map(source => ({ ...source, progress: 0, mapped: false })),
      tokens: level.tokens.map(token => ({ ...token, lost: false })),
      integrity: 3, mapped: 0, time: 0, gustLeft: 0, gustWait: level.windEvery,
      windDirection: 1, cable: { anchor: null, tension: 0, snapFlash: 0 },
      particles: [], message: "", transition: 0
    };
  }

  function setPointer(event) {
    const rect = canvas.getBoundingClientRect();
    pointer.x = (event.clientX - rect.left) * W / rect.width;
    pointer.y = (event.clientY - rect.top) * H / rect.height;
  }

  function nearestAnchor(x, y, maxDistance) {
    let best = null;
    let bestDistance = maxDistance;
    for (const anchor of state.level.anchors) {
      const distance = Math.hypot(anchor.x - x, anchor.y - y);
      if (distance < bestDistance) { best = anchor; bestDistance = distance; }
    }
    return best;
  }

  function toggleCable() {
    if (state.mode !== "playing") return;
    const player = state.player;
    const anchor = nearestAnchor(pointer.x, pointer.y, 82) ||
      nearestAnchor(player.x + player.w / 2, player.y + 10, 112);
    if (!anchor) {
      state.message = "NO ANCHOR IN RANGE";
      state.messageTime = 1.1;
      return;
    }
    if (state.cable.anchor === anchor) {
      state.cable.anchor = null;
      state.cable.tension = 0;
    } else {
      state.cable.anchor = anchor;
      state.cable.tension = 0;
      state.message = "LINE RE-ANCHORED";
      state.messageTime = 1;
    }
  }

  function handleKey(event, down) {
    const key = event.key.toLowerCase();
    if ([" ", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(key)) event.preventDefault();
    if (!down) { keys.delete(key); return; }
    keys.add(key);
    if (key === "escape" && !event.repeat) {
      if (state.mode === "playing") state.mode = "paused";
      else if (state.mode === "paused") {
        state.mode = "playing";
        previous = performance.now();
      }
      return;
    }
    if (key === "r") startLevel(state.levelNumber);
    if (key === "1") startLevel(1);
    if (key === "2") startLevel(2);
    if (key === "enter" && state.mode !== "playing") {
      if (state.mode === "won" && state.levelNumber === 1) startLevel(2);
      else startLevel(state.levelNumber);
    }
  }

  window.addEventListener("keydown", event => handleKey(event, true));
  window.addEventListener("keyup", event => handleKey(event, false));
  window.addEventListener("blur", () => keys.clear());
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && state.mode === "playing") {
      state.mode = "paused";
      keys.clear();
    }
  });
  canvas.addEventListener("mousemove", setPointer);
  canvas.addEventListener("pointermove", setPointer);
  canvas.addEventListener("contextmenu", event => event.preventDefault());
  canvas.addEventListener("mousedown", event => {
    setPointer(event);
    if (event.button === 2) toggleCable();
    if (event.button === 0 && state.mode !== "playing") startLevel(pointer.x < W / 2 ? 1 : 2);
  });
  document.querySelectorAll("[data-hold-key]").forEach(button => {
    const key = button.dataset.holdKey;
    const release = () => keys.delete(key);
    button.addEventListener("pointerdown", event => {
      event.preventDefault();
      keys.add(key);
      button.setPointerCapture(event.pointerId);
    });
    button.addEventListener("pointerup", release);
    button.addEventListener("pointercancel", release);
    button.addEventListener("lostpointercapture", release);
  });
  document.getElementById("touch-harpoon").addEventListener("click", toggleCable);
  canvas.addEventListener("touchstart", event => {
    setPointer(event.changedTouches[0]);
    if (state.mode !== "playing") startLevel(pointer.x < W / 2 ? 1 : 2);
  }, { passive: true });

  function update(dt) {
    if (state.mode !== "playing") {
      state.transition += dt;
      announceStatus();
      return;
    }
    state.time += dt;
    state.messageTime = Math.max(0, (state.messageTime || 0) - dt);
    state.cable.snapFlash = Math.max(0, state.cable.snapFlash - dt);
    updateWind(dt);
    updatePlayer(dt);
    updateCable(dt);
    updateScan(dt);
    updateTokens(dt);
    updateParticles(dt);
    if (state.integrity <= 0) {
      state.mode = "lost";
      state.message = "CARGO INTEGRITY LOST";
    } else if (state.mapped === state.sources.length) {
      state.mode = "won";
      state.message = "ALL SIGNATURES MAPPED";
    }
    announceStatus();
  }

  function announceStatus() {
    let message = "";
    if (state.mode === "paused") message = "Survey paused. Press Escape to resume.";
    else if (state.mode === "won") message = "Survey complete. All heat signatures mapped.";
    else if (state.mode === "lost") message = "Survey failed. Cargo integrity lost.";
    else if (state.messageTime > 0) message = state.message;
    if (message !== lastAnnouncement) {
      liveStatus.textContent = message;
      lastAnnouncement = message;
    }
  }

  function updateWind(dt) {
    if (state.gustLeft > 0) {
      state.gustLeft -= dt;
      if (state.gustLeft <= 0) {
        state.gustLeft = 0;
        state.gustWait = state.level.windEvery;
      }
    } else {
      state.gustWait -= dt;
      if (state.gustWait <= 0) {
        state.gustLeft = state.level.windDuration;
        state.windDirection = Math.random() > 0.5 ? 1 : -1;
        state.message = "WIND FRONT / CARGO EXPOSED";
        state.messageTime = 1.5;
        if (!reduceMotion) {
          for (let i = 0; i < 16; i++) {
            addParticle({
              x: state.windDirection > 0 ? -8 : W + 8,
              y: 135 + Math.random() * 380,
              vx: state.windDirection * (100 + Math.random() * 130),
              vy: -8 + Math.random() * 16,
              life: 1.7 + Math.random(), maxLife: 2.7
            });
          }
        }
      }
    }
  }

  function addParticle(particle) {
    if (state.particles.length >= MAX_PARTICLES) return;
    state.particles.push(particle);
  }

  function updatePlayer(dt) {
    const player = state.player;
    const move = (keys.has("d") || keys.has("arrowright") ? 1 : 0) -
      (keys.has("a") || keys.has("arrowleft") ? 1 : 0);
    player.vx += (move * 210 - player.vx) * Math.min(1, dt * (move ? 9 : 12));
    if (state.gustLeft > 0) player.vx += state.windDirection * state.level.windForce * dt * 0.48;
    if ((keys.has("w") || keys.has("arrowup")) && player.grounded) {
      player.vy = -360;
      player.grounded = false;
    }
    player.vy += 850 * dt;
    player.x += player.vx * dt;
    player.y += player.vy * dt;
    player.x = Math.max(12, Math.min(W - player.w - 12, player.x));
    player.grounded = false;
    for (const platform of state.level.platforms) {
      const previousBottom = player.y + player.h - player.vy * dt;
      if (player.vy >= 0 && player.x + player.w > platform.x && player.x < platform.x + platform.w &&
          previousBottom <= platform.y + 4 && player.y + player.h >= platform.y) {
        player.y = platform.y - player.h;
        player.vy = 0;
        player.grounded = true;
      }
    }
    if (player.y > H + 80) {
      player.x = 60; player.y = 380; player.vx = 0; player.vy = 0;
      state.integrity--;
      state.message = "DOCK EDGE / INTEGRITY -1";
      state.messageTime = 1.6;
    }
  }

  function updateCable(dt) {
    const cable = state.cable;
    if (!cable.anchor) { cable.tension = Math.max(0, cable.tension - dt * 1.5); return; }
    const player = state.player;
    const distance = Math.hypot(player.x + player.w / 2 - cable.anchor.x, player.y + player.h / 2 - cable.anchor.y);
    const tautDistance = state.levelNumber === 1 ? 305 : 240;
    cable.tension = Math.max(0, cable.tension + (distance > tautDistance ? dt * (state.gustLeft > 0 ? .72 : .32) : -dt * 1.2));
    if (distance > tautDistance) {
      player.vx += (cable.anchor.x - player.x) * dt * .22;
      if (state.gustLeft > 0) cable.tension += dt * .2;
    }
    if (cable.tension >= (state.levelNumber === 1 ? 4.8 : 2.8)) {
      cable.anchor = null;
      cable.tension = 0;
      cable.snapFlash = 1;
      state.message = "CABLE SNAP — REPOSITION";
      state.messageTime = 1.8;
      state.integrity--;
    }
  }

  function updateScan(dt) {
    if (!keys.has(" ") || state.mode !== "playing") return;
    const aimedSource = getAimedSource();
    if (aimedSource) {
      aimedSource.progress = Math.min(1, aimedSource.progress + dt / 1.55);
      if (aimedSource.progress >= 1 && !aimedSource.mapped) {
        aimedSource.mapped = true;
        state.mapped++;
        state.message = "THERMAL SIGNATURE MAPPED";
        state.messageTime = 1.5;
        if (!reduceMotion) {
          for (let i = 0; i < 12; i++) {
            const angle = Math.random() * Math.PI * 2;
            addParticle({
              x: aimedSource.x, y: aimedSource.y, vx: Math.cos(angle) * 55,
              vy: Math.sin(angle) * 55, life: .7, maxLife: .7
            });
          }
        }
      }
    } else {
      for (const source of state.sources) if (!source.mapped) source.progress = Math.max(0, source.progress - dt * .28);
    }
  }

  function getAimedSource() {
    const player = state.player;
    const origin = { x: player.x + player.w / 2, y: player.y + 10 };
    const angle = Math.atan2(pointer.y - origin.y, pointer.x - origin.x);
    for (const source of state.sources) {
      if (source.mapped) continue;
      const sourceAngle = Math.atan2(source.y - origin.y, source.x - origin.x);
      const angleDiff = Math.abs(Math.atan2(Math.sin(sourceAngle - angle), Math.cos(sourceAngle - angle)));
      const sourceDistance = Math.hypot(source.x - origin.x, source.y - origin.y);
      if (angleDiff < .13 && sourceDistance < 380) return source;
    }
    return null;
  }

  function updateTokens(dt) {
    for (const token of state.tokens) {
      if (token.lost) continue;
      const platform = state.level.platforms.find(p =>
        token.x + token.radius > p.x && token.x - token.radius < p.x + p.w &&
        Math.abs(token.y + token.radius - p.y) < 9);
      if (!platform) continue;
      if (state.gustLeft > 0) token.vx += state.windDirection * state.level.windForce * dt * .88;
      token.vx *= Math.pow(.72, dt);
      token.x += token.vx * dt;
      token.x = Math.max(platform.x - 4, Math.min(platform.x + platform.w + 4, token.x));
      token.y = platform.y - token.radius;
      const beyondLeft = token.x - token.radius < platform.x - 3;
      const beyondRight = token.x + token.radius > platform.x + platform.w + 3;
      if (beyondLeft && !platform.guardL || beyondRight && !platform.guardR) {
        token.lost = true;
        state.integrity--;
        state.message = `${token.label} LOST / INTEGRITY -1`;
        state.messageTime = 1.8;
      }
    }
  }

  function updateParticles(dt) {
    state.particles = state.particles.filter(particle => {
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.life -= dt;
      return particle.life > 0;
    });
  }

  function draw() {
    drawSky(); drawClouds(); drawDock(); drawChambers(); drawAnchors();
    drawTokens(); drawPlayer(); drawSensor(); drawParticles(); drawHud();
    if (state.mode === "paused") drawPauseOverlay();
    else if (state.mode !== "playing") drawEndCard();
  }

  function drawPauseOverlay() {
    ctx.fillStyle = "rgba(4, 8, 10, .72)";
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = "center";
    ctx.fillStyle = "#9ce0c9";
    ctx.font = "10px 'DM Mono', monospace";
    ctx.fillText("SURVEY PAUSED", W / 2, H / 2 - 12);
    ctx.fillStyle = "#e5e9dd";
    ctx.font = "14px 'Space Grotesk', sans-serif";
    ctx.fillText("PRESS ESCAPE TO RESUME", W / 2, H / 2 + 17);
    ctx.textAlign = "left";
  }

  function drawSky() {
    const gradient = ctx.createLinearGradient(0, 0, 0, H);
    gradient.addColorStop(0, "#111d22");
    gradient.addColorStop(.55, "#172629");
    gradient.addColorStop(1, "#10191b");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, W, H);
    ctx.save();
    ctx.globalAlpha = .45;
    for (let i = 0; i < 70; i++) {
      ctx.fillStyle = i % 5 === 0 ? "#b5d4c7" : "#7c9a9b";
      ctx.fillRect((i * 193 + 41) % W, (i * 89 + 32) % 310, i % 5 === 0 ? 2 : 1, 1);
    }
    ctx.restore();
    ctx.strokeStyle = "rgba(161, 206, 194, .06)";
    ctx.lineWidth = 1;
    for (let x = 0; x <= W; x += 50) { ctx.beginPath(); ctx.moveTo(x, 100); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = 110; y <= H; y += 50) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
  }

  function drawClouds() {
    const t = reduceMotion ? 0 : state.time * .15;
    for (let i = 0; i < 7; i++) {
      const x = ((i * 184 + 20 + t * (i % 2 ? 1 : -1) + W) % (W + 170)) - 85;
      const y = 115 + (i % 3) * 57;
      ctx.fillStyle = "rgba(131, 167, 158, .055)";
      ctx.beginPath();
      ctx.ellipse(x, y, 100, 19, 0, 0, Math.PI * 2);
      ctx.ellipse(x - 34, y + 6, 48, 15, 0, 0, Math.PI * 2);
      ctx.ellipse(x + 32, y + 4, 57, 16, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "rgba(7, 14, 17, .4)";
    ctx.beginPath();
    ctx.ellipse(504, 187, 111, 21, -.02, 0, Math.PI * 2);
    ctx.moveTo(409, 184); ctx.lineTo(369, 168); ctx.lineTo(385, 194);
    ctx.moveTo(596, 183); ctx.lineTo(632, 168); ctx.lineTo(618, 195);
    ctx.fill();
    ctx.fillStyle = "rgba(148, 181, 170, .22)";
    ctx.fillRect(490, 199, 1, 25); ctx.fillRect(522, 202, 1, 19);
  }

  function drawDock() {
    for (const platform of state.level.platforms) {
      const deck = ctx.createLinearGradient(0, platform.y, 0, platform.y + platform.h + 14);
      deck.addColorStop(0, "#59675f"); deck.addColorStop(.25, "#38463f"); deck.addColorStop(1, "#202b2a");
      ctx.fillStyle = deck;
      ctx.fillRect(platform.x, platform.y, platform.w, platform.h);
      ctx.fillStyle = "#9ca68c";
      ctx.fillRect(platform.x, platform.y, platform.w, 3);
      ctx.fillStyle = "rgba(13, 20, 20, .5)";
      for (let x = platform.x + 12; x < platform.x + platform.w; x += 26) ctx.fillRect(x, platform.y + 9, 2, 2);
      for (let x = platform.x + 18; x < platform.x + platform.w; x += 72) {
        ctx.strokeStyle = "rgba(189, 202, 167, .15)";
        ctx.beginPath(); ctx.moveTo(x, platform.y + 4); ctx.lineTo(x + 8, platform.y + 18); ctx.stroke();
      }
      if (platform.guardL) drawRail(platform.x, platform.y);
      if (platform.guardR) drawRail(platform.x + platform.w - 3, platform.y);
    }
    ctx.strokeStyle = "rgba(147, 186, 168, .18)";
    ctx.setLineDash([5, 6]);
    for (const platform of state.level.platforms) {
      ctx.beginPath();
      ctx.moveTo(platform.x, platform.y + platform.h + 10); ctx.lineTo(platform.x, H);
      ctx.moveTo(platform.x + platform.w, platform.y + platform.h + 10); ctx.lineTo(platform.x + platform.w, H);
      ctx.stroke();
    }
    ctx.setLineDash([]);
  }

  function drawRail(x, y) {
    ctx.fillStyle = "#819084";
    ctx.fillRect(x, y - 17, 3, 18); ctx.fillRect(x - 2, y - 18, 8, 3);
  }

  function drawChambers() {
    for (let i = 0; i < state.level.chambers.length; i++) {
      const chamber = state.level.chambers[i];
      const source = state.sources[i];
      ctx.fillStyle = "rgba(5, 10, 13, .78)";
      ctx.fillRect(chamber.x, chamber.y, chamber.w, chamber.h);
      ctx.strokeStyle = "rgba(129, 165, 155, .38)";
      ctx.lineWidth = 2;
      ctx.strokeRect(chamber.x, chamber.y, chamber.w, chamber.h);
      ctx.fillStyle = "rgba(169, 189, 164, .4)";
      ctx.fillRect(chamber.x + 6, chamber.y + 8, 4, 2);
      ctx.fillStyle = "rgba(133, 161, 153, .52)";
      ctx.font = "8px 'DM Mono', monospace";
      ctx.fillText(`NODE 0${i + 1}`, chamber.x + 7, chamber.y + chamber.h - 9);
      if (source.mapped) {
        ctx.save(); ctx.shadowBlur = 22; ctx.shadowColor = "#ffa864"; ctx.fillStyle = "#ffca84";
        ctx.beginPath(); ctx.arc(source.x, source.y, 6, 0, Math.PI * 2); ctx.fill(); ctx.restore();
        ctx.strokeStyle = "rgba(255, 190, 120, .6)";
        const pulse = reduceMotion ? 0 : Math.sin(state.time * 3) * 2;
        ctx.beginPath(); ctx.arc(source.x, source.y, 14 + pulse, 0, Math.PI * 2); ctx.stroke();
      } else {
        const flicker = .12 + (reduceMotion ? 0 : Math.sin(state.time * 4 + i) * .035) + source.progress * .55;
        ctx.fillStyle = `rgba(255, 144, 77, ${flicker})`;
        ctx.beginPath(); ctx.arc(source.x, source.y, 12 + source.progress * 12, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = `rgba(255, 176, 100, ${.25 + source.progress * .65})`;
        ctx.beginPath(); ctx.arc(source.x, source.y, 3 + source.progress * 4, 0, Math.PI * 2); ctx.fill();
      }
      if (source.progress > 0 && !source.mapped) {
        ctx.strokeStyle = "#f3b77b"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(source.x, source.y, 20, -Math.PI / 2, -Math.PI / 2 + source.progress * Math.PI * 2); ctx.stroke();
      }
    }
  }

  function drawAnchors() {
    for (const anchor of state.level.anchors) {
      const active = state.cable.anchor === anchor;
      ctx.strokeStyle = active ? "#f2ae6e" : "rgba(136, 205, 190, .55)";
      ctx.lineWidth = active ? 2 : 1;
      ctx.beginPath(); ctx.arc(anchor.x, anchor.y, active ? 8 : 5, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(anchor.x - 10, anchor.y); ctx.lineTo(anchor.x + 10, anchor.y);
      ctx.moveTo(anchor.x, anchor.y - 10); ctx.lineTo(anchor.x, anchor.y + 10); ctx.stroke();
    }
  }

  function drawTokens() {
    for (const token of state.tokens) {
      if (token.lost) continue;
      ctx.save(); ctx.translate(token.x, token.y);
      ctx.fillStyle = "#9c7550"; ctx.fillRect(-10, -10, 20, 20);
      ctx.strokeStyle = "#d1a16b"; ctx.lineWidth = 1; ctx.strokeRect(-10, -10, 20, 20);
      ctx.fillStyle = "#3c3028"; ctx.fillRect(-7, -7, 14, 14);
      ctx.strokeStyle = "#c29b70";
      ctx.beginPath(); ctx.moveTo(-7, -2); ctx.lineTo(7, -2); ctx.moveTo(0, -7); ctx.lineTo(0, 7); ctx.stroke();
      ctx.fillStyle = "rgba(224, 206, 169, .7)"; ctx.font = "7px 'DM Mono', monospace";
      ctx.fillText(token.label, -24, -16); ctx.restore();
    }
  }

  function drawPlayer() {
    const player = state.player;
    const x = player.x + player.w / 2;
    const y = player.y + player.h / 2;
    if (state.cable.anchor) {
      const anchor = state.cable.anchor;
      ctx.strokeStyle = state.cable.tension > 1.2 ? "#f08c62" : "rgba(139, 218, 202, .75)";
      ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(anchor.x, anchor.y); ctx.lineTo(x, y); ctx.stroke();
      if (state.cable.tension > .1) {
        ctx.fillStyle = "#f0a26d";
        ctx.beginPath(); ctx.arc((anchor.x + x) / 2, (anchor.y + y) / 2, 2 + state.cable.tension, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.fillStyle = "rgba(0, 0, 0, .35)";
    ctx.beginPath(); ctx.ellipse(x, player.y + player.h + 3, 15, 4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#b6c1ad"; ctx.fillRect(player.x + 4, player.y + 13, 14, 19);
    ctx.fillStyle = "#657d74"; ctx.fillRect(player.x + 3, player.y + 9, 16, 8);
    ctx.fillStyle = "#dfd6ae"; ctx.fillRect(player.x + 6, player.y + 1, 11, 12);
    ctx.fillStyle = "#edb66f"; ctx.fillRect(player.x + 14, player.y + 5, 4, 3);
    ctx.fillStyle = "#4c5c54"; ctx.fillRect(player.x + 5, player.y + 30, 5, 4); ctx.fillRect(player.x + 13, player.y + 30, 5, 4);
  }

  function drawSensor() {
    const player = state.player;
    const x = player.x + player.w / 2;
    const y = player.y + 10;
    const angle = Math.atan2(pointer.y - y, pointer.x - x);
    const scanning = keys.has(" ") && state.mode === "playing";
    ctx.save(); ctx.translate(x, y); ctx.rotate(angle);
    ctx.strokeStyle = scanning ? "rgba(244, 173, 103, .85)" : "rgba(126, 216, 203, .68)";
    ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(40, 0); ctx.stroke();
    ctx.strokeStyle = scanning ? "rgba(255, 170, 103, .28)" : "rgba(128, 213, 199, .16)";
    ctx.beginPath(); ctx.moveTo(10, -7); ctx.lineTo(340, -36); ctx.lineTo(340, 36); ctx.lineTo(10, 7); ctx.closePath(); ctx.stroke();
    if (scanning) { ctx.fillStyle = "rgba(245, 164, 98, .055)"; ctx.fill(); }
    ctx.restore();
    ctx.strokeStyle = scanning ? "#f1b273" : "rgba(142, 218, 202, .8)";
    ctx.beginPath(); ctx.arc(pointer.x, pointer.y, scanning ? 9 : 6, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(pointer.x - 12, pointer.y); ctx.lineTo(pointer.x + 12, pointer.y);
    ctx.moveTo(pointer.x, pointer.y - 12); ctx.lineTo(pointer.x, pointer.y + 12); ctx.stroke();
    const aimedSource = getAimedSource();
    if (aimedSource) {
      ctx.strokeStyle = scanning ? "#ffd099" : "#f1b273";
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(aimedSource.x, aimedSource.y, 18, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = "#f1b273"; ctx.font = "8px 'DM Mono', monospace";
      ctx.fillText(scanning ? "MAPPING" : "TARGET LOCK", aimedSource.x + 20, aimedSource.y - 12);
    }
    if (scanning) {
      ctx.fillStyle = "#f1b273"; ctx.font = "9px 'DM Mono', monospace";
      ctx.fillText("THERMAL SWEEP", pointer.x + 13, pointer.y - 10);
    }
  }

  function drawParticles() {
    for (const particle of state.particles) {
      ctx.globalAlpha = Math.max(0, particle.life / particle.maxLife) * .65;
      ctx.fillStyle = "#a9c5b5"; ctx.fillRect(particle.x, particle.y, 2, 2);
    }
    ctx.globalAlpha = 1;
  }

  function drawHud() {
    ctx.fillStyle = "rgba(7, 13, 16, .79)"; ctx.fillRect(18, 17, W - 36, 64);
    ctx.strokeStyle = "rgba(153, 191, 180, .2)"; ctx.strokeRect(18, 17, W - 36, 64);
    ctx.fillStyle = "#8b9d9a"; ctx.font = "9px 'DM Mono', monospace";
    ctx.fillText("DOCK / " + String(state.levelNumber).padStart(2, "0"), 34, 36);
    ctx.fillStyle = "#e3e7d8"; ctx.font = "13px 'Space Grotesk', sans-serif";
    ctx.fillText(state.level.name, 34, 58);
    ctx.fillStyle = "#829392"; ctx.font = "8px 'DM Mono', monospace";
    ctx.fillText(state.level.subtitle, 258, 37); ctx.fillText("HEAT SIGNATURES", 258, 58);
    for (let i = 0; i < state.sources.length; i++) {
      const x = 361 + i * 19;
      ctx.strokeStyle = state.sources[i].mapped ? "#f0af72" : "rgba(151, 183, 174, .38)";
      ctx.fillStyle = state.sources[i].mapped ? "rgba(240, 175, 114, .9)" : "transparent";
      ctx.beginPath(); ctx.arc(x, 54, 5, 0, Math.PI * 2);
      if (state.sources[i].mapped) ctx.fill(); else ctx.stroke();
    }
    ctx.fillStyle = "#78908c"; ctx.fillText("INTEGRITY", 480, 37);
    for (let i = 0; i < 3; i++) {
      ctx.strokeStyle = i < state.integrity ? "#d69068" : "rgba(214, 144, 104, .25)";
      ctx.fillStyle = i < state.integrity ? "#d69068" : "transparent";
      ctx.beginPath(); ctx.arc(493 + i * 16, 55, 5, 0, Math.PI * 2);
      if (i < state.integrity) ctx.fill(); else ctx.stroke();
    }
    ctx.fillStyle = "#78908c"; ctx.fillText("WIND", 565, 37);
    const gusting = state.gustLeft > 0;
    ctx.fillStyle = gusting ? "#f0a66c" : "#85cabb";
    ctx.font = "10px 'DM Mono', monospace";
    ctx.fillText(gusting ? `GUST ${state.windDirection > 0 ? ">>>" : "<<<"}` : `CALM  ${Math.ceil(state.gustWait)}s`, 565, 57);
    ctx.fillStyle = "#78908c"; ctx.font = "8px 'DM Mono', monospace"; ctx.fillText("CABLE / TENSION", 705, 37);
    const tension = state.cable.tension;
    ctx.fillStyle = state.cable.snapFlash > 0 ? "#fa735d" : tension > 1.2 ? "#e68d65" : "#83cbbb";
    ctx.font = "10px 'DM Mono', monospace";
    ctx.fillText(state.cable.snapFlash > 0 ? "SNAPPED" : state.cable.anchor ? `LIVE  ${Math.min(99, Math.round(tension * 25))}%` : "UNCLIPPED", 705, 57);
    ctx.strokeStyle = "rgba(141, 174, 165, .27)"; ctx.strokeRect(810, 48, 107, 7);
    ctx.fillStyle = tension > 1.2 ? "#e68d65" : "#83cbbb";
    ctx.fillRect(811, 49, 105 * Math.min(1, tension / 4), 5);
    ctx.fillStyle = "#78908c"; ctx.font = "8px 'DM Mono', monospace"; ctx.fillText("TIME", 929, 37);
    ctx.fillStyle = "#e3e7d8"; ctx.font = "10px 'DM Mono', monospace";
    ctx.fillText(formatTime(state.time), 929, 57);
    if (state.messageTime > 0 && state.message) {
      ctx.fillStyle = "rgba(8, 13, 15, .78)"; ctx.fillRect(W / 2 - 145, 96, 290, 28);
      ctx.strokeStyle = "rgba(239, 177, 115, .45)"; ctx.strokeRect(W / 2 - 145, 96, 290, 28);
      ctx.fillStyle = "#f0bc88"; ctx.textAlign = "center"; ctx.font = "10px 'DM Mono', monospace";
      ctx.fillText(state.message, W / 2, 114); ctx.textAlign = "left";
    }
    ctx.fillStyle = "rgba(190, 206, 191, .58)"; ctx.font = "8px 'DM Mono', monospace";
    ctx.fillText("HOLD SPACE / AIM AT AMBER HEAT · RIGHT CLICK AN ANCHOR", 23, H - 19);
  }

  function drawEndCard() {
    ctx.fillStyle = "rgba(4, 8, 10, .78)"; ctx.fillRect(0, 0, W, H);
    const won = state.mode === "won";
    ctx.strokeStyle = won ? "rgba(132, 211, 188, .6)" : "rgba(230, 120, 94, .6)";
    ctx.fillStyle = "rgba(10, 18, 20, .95)"; ctx.fillRect(W / 2 - 223, H / 2 - 117, 446, 234);
    ctx.strokeRect(W / 2 - 223, H / 2 - 117, 446, 234);
    ctx.textAlign = "center"; ctx.fillStyle = won ? "#9ce0c9" : "#ee9278";
    ctx.font = "10px 'DM Mono', monospace"; ctx.fillText(won ? "SURVEY COMPLETE" : "DOCK INCIDENT", W / 2, H / 2 - 65);
    ctx.fillStyle = "#e5e9dd"; ctx.font = "25px 'Space Grotesk', sans-serif";
    ctx.fillText(won ? state.message : "SIGNAL LOST", W / 2, H / 2 - 25);
    ctx.fillStyle = "#9ba9a4"; ctx.font = "11px 'DM Mono', monospace";
    ctx.fillText(won ? `${state.mapped} / ${state.sources.length} SIGNATURES MAPPED` : state.message, W / 2, H / 2 + 5);
    const securedCargo = state.tokens.filter(token => !token.lost).length;
    ctx.fillStyle = "#82958d"; ctx.font = "9px 'DM Mono', monospace";
    ctx.fillText(`${securedCargo} / ${state.tokens.length} CARGO SECURED · ${formatTime(state.time)} ELAPSED`, W / 2, H / 2 + 30);
    ctx.fillStyle = "#82958d"; ctx.font = "10px 'DM Mono', monospace";
    if (won && state.levelNumber === 1) {
      ctx.fillText("CLICK LEFT: REPLAY DOCK 01    /    CLICK RIGHT: DOCK 02", W / 2, H / 2 + 50);
      ctx.fillText("PRESS 2 FOR THE HOLLOW SPAN", W / 2, H / 2 + 73);
    } else {
      ctx.fillText("CLICK TO RESTART    /    PRESS R TO RESTART", W / 2, H / 2 + 56);
      ctx.fillText("PRESS 1 OR 2 TO SELECT A DOCK", W / 2, H / 2 + 78);
    }
    ctx.textAlign = "left";
  }

  function formatTime(seconds) {
    const elapsed = Math.floor(seconds);
    const minutes = String(Math.floor(elapsed / 60)).padStart(2, "0");
    const remainder = String(elapsed % 60).padStart(2, "0");
    return `${minutes}:${remainder}`;
  }

  function frame(now) {
    const dt = Math.min((now - previous) / 1000, .033);
    previous = now;
    update(dt);
    draw();
    requestAnimationFrame(frame);
  }

  startLevel(1);
  requestAnimationFrame(frame);
})();