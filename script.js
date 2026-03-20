const RECIPIENT_NAME = "Allison Valencia";
const MUSIC_SRC = "";
const BOUQUET_COUNT = 7;

const FLOW_TIMINGS = {
  envelopeOpen: 0.9,
  transition: 1.0,
  nameIn: 1.0,
  mainDelay: 0.8,
  mainIn: 0.9,
  stemBuild: 1.7,
  petalBuild: 1.4,
  bouquetGlow: 1.0,
  finalIn: 1.0,
};

const FLOWER_LAYOUT = [
  { x: 80, height: 172, bend: -34, scale: 0.84 },
  { x: 124, height: 202, bend: -22, scale: 0.92 },
  { x: 166, height: 228, bend: -10, scale: 0.98 },
  { x: 210, height: 246, bend: 0, scale: 1.08 },
  { x: 252, height: 228, bend: 12, scale: 0.98 },
  { x: 294, height: 202, bend: 24, scale: 0.92 },
  { x: 338, height: 172, bend: 36, scale: 0.84 },
];

const BASE_Y = 440;

const state = {
  running: false,
  timeline: null,
  audio: null,
  musicState: "unavailable",
  stems: [],
  leaves: [],
  petals: [],
};

const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const motionFactor = prefersReducedMotion ? 0.7 : 1;
const t = (seconds) => Number((seconds * motionFactor).toFixed(3));

const introScreen = document.querySelector("#intro-screen");
const experienceScreen = document.querySelector("#experience-screen");
const envelopeButton = document.querySelector("#envelope");
const envelopeFlap = document.querySelector(".envelope__flap");
const envelopeLetter = document.querySelector(".envelope__letter");
const nameMessage = document.querySelector("#name-message");
const mainMessage = document.querySelector("#main-message");
const finalMessage = document.querySelector("#final-message");
const replayButton = document.querySelector("#replay-btn");
const musicToggleButton = document.querySelector("#music-toggle");
const bouquetGlow = document.querySelector("#bouquet-glow");
const particleLayer = document.querySelector("#particle-layer");
const stemsLayer = document.querySelector("#stems-layer");
const leavesLayer = document.querySelector("#leaves-layer");
const petalsLayer = document.querySelector("#petals-layer");

function createSvgNode(tag, attrs = {}) {
  const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
  Object.entries(attrs).forEach(([key, value]) => node.setAttribute(key, String(value)));
  return node;
}

function buildBouquet() {
  // Regeneramos el SVG completo para mantener una geometría consistente en cada reinicio.
  stemsLayer.replaceChildren();
  leavesLayer.replaceChildren();
  petalsLayer.replaceChildren();

  const stems = [];
  const leaves = [];
  const petals = [];

  FLOWER_LAYOUT.slice(0, BOUQUET_COUNT).forEach((flower, index) => {
    const topX = flower.x + flower.bend;
    const topY = BASE_Y - flower.height;
    const stem = createSvgNode("path", {
      class: "stem",
      "stroke-width": (4.2 * flower.scale).toFixed(2),
      d: [
        `M ${flower.x} ${BASE_Y}`,
        `C ${flower.x + flower.bend * 0.36} ${BASE_Y - flower.height * 0.3},`,
        `${flower.x + flower.bend * 0.7} ${BASE_Y - flower.height * 0.74},`,
        `${topX} ${topY}`,
      ].join(" "),
    });
    stem.dataset.index = String(index);
    stemsLayer.appendChild(stem);
    stems.push(stem);

    const leafAnchorY = BASE_Y - flower.height * 0.48;
    const leafAnchorX = flower.x + flower.bend * 0.44;
    const leafSize = 35 * flower.scale;

    const leftLeaf = createSvgNode("path", {
      class: "leaf",
      d: [
        `M ${leafAnchorX} ${leafAnchorY}`,
        `C ${leafAnchorX - leafSize * 0.42} ${leafAnchorY - leafSize * 0.58},`,
        `${leafAnchorX - leafSize * 1.28} ${leafAnchorY + leafSize * 0.24},`,
        `${leafAnchorX - leafSize * 0.18} ${leafAnchorY + leafSize * 0.98}`,
        `C ${leafAnchorX - leafSize * 0.04} ${leafAnchorY + leafSize * 0.54},`,
        `${leafAnchorX - leafSize * 0.02} ${leafAnchorY + leafSize * 0.2},`,
        `${leafAnchorX} ${leafAnchorY}`,
        "Z",
      ].join(" "),
    });

    const rightLeaf = createSvgNode("path", {
      class: "leaf",
      d: [
        `M ${leafAnchorX + 2} ${leafAnchorY + 10}`,
        `C ${leafAnchorX + leafSize * 0.52} ${leafAnchorY - leafSize * 0.4},`,
        `${leafAnchorX + leafSize * 1.3} ${leafAnchorY + leafSize * 0.36},`,
        `${leafAnchorX + leafSize * 0.18} ${leafAnchorY + leafSize * 1.02}`,
        `C ${leafAnchorX + leafSize * 0.08} ${leafAnchorY + leafSize * 0.52},`,
        `${leafAnchorX + leafSize * 0.02} ${leafAnchorY + leafSize * 0.24},`,
        `${leafAnchorX + 2} ${leafAnchorY + 10}`,
        "Z",
      ].join(" "),
    });

    leavesLayer.appendChild(leftLeaf);
    leavesLayer.appendChild(rightLeaf);
    leaves.push(leftLeaf, rightLeaf);

    const bloomGroup = createSvgNode("g", {
      transform: `translate(${topX}, ${topY}) scale(${flower.scale.toFixed(3)})`,
      "data-flower": String(index),
    });

    const leftPetal = createSvgNode("ellipse", {
      class: "petal",
      cx: -11,
      cy: 7,
      rx: 11.2,
      ry: 23,
      transform: "rotate(-24)",
    });

    const centerPetal = createSvgNode("ellipse", {
      class: "petal",
      cx: 0,
      cy: 1,
      rx: 12.8,
      ry: 25.2,
    });

    const rightPetal = createSvgNode("ellipse", {
      class: "petal",
      cx: 11,
      cy: 7,
      rx: 11.2,
      ry: 23,
      transform: "rotate(24)",
    });

    const innerPetal = createSvgNode("ellipse", {
      class: "petal petal--inner",
      cx: 0,
      cy: 8.5,
      rx: 8.5,
      ry: 16,
    });

    bloomGroup.append(leftPetal, centerPetal, rightPetal, innerPetal);
    petalsLayer.appendChild(bloomGroup);
    petals.push(leftPetal, centerPetal, rightPetal, innerPetal);
  });

  state.stems = stems;
  state.leaves = leaves;
  state.petals = petals;
}

function prepareStemDraw() {
  // Configura el efecto de "dibujo" de cada tallo usando dash offsets.
  state.stems.forEach((stem) => {
    const length = stem.getTotalLength();
    stem.style.strokeDasharray = `${length}`;
    stem.style.strokeDashoffset = `${length}`;
  });
}

function createParticles(total = 24) {
  // Partículas suaves decorativas para dar atmósfera romántica.
  const fragment = document.createDocumentFragment();
  for (let i = 0; i < total; i += 1) {
    const particle = document.createElement("span");
    const size = (Math.random() * 7 + 3).toFixed(2);
    const left = (Math.random() * 100).toFixed(2);
    const delay = (Math.random() * -12).toFixed(2);
    const duration = (Math.random() * 14 + 10).toFixed(2);
    const drift = `${(Math.random() * 60 - 30).toFixed(2)}px`;
    particle.className = "particle";
    particle.style.setProperty("--size", `${size}px`);
    particle.style.setProperty("--left", `${left}%`);
    particle.style.setProperty("--delay", `${delay}s`);
    particle.style.setProperty("--duration", `${duration}s`);
    particle.style.setProperty("--drift", drift);
    fragment.appendChild(particle);
  }
  particleLayer.replaceChildren(fragment);
}

function setMusicState(nextState) {
  state.musicState = nextState;
  musicToggleButton.dataset.state = nextState;
  if (nextState === "on") {
    musicToggleButton.textContent = "Música: activa";
    musicToggleButton.setAttribute("aria-pressed", "true");
  } else if (nextState === "off") {
    musicToggleButton.textContent = "Música: pausada";
    musicToggleButton.setAttribute("aria-pressed", "false");
  } else {
    musicToggleButton.textContent = "Música: no disponible";
    musicToggleButton.setAttribute("aria-pressed", "false");
  }
}

function setupAudio() {
  if (!MUSIC_SRC) {
    setMusicState("unavailable");
    return;
  }

  const audio = new Audio(MUSIC_SRC);
  audio.loop = true;
  audio.preload = "auto";

  audio.addEventListener("error", () => {
    state.audio = null;
    setMusicState("unavailable");
  });

  state.audio = audio;
  setMusicState("off");
}

async function tryStartMusicFromGesture() {
  if (!state.audio || state.musicState === "unavailable") {
    return;
  }

  try {
    await state.audio.play();
    setMusicState("on");
  } catch {
    setMusicState("off");
  }
}

async function toggleMusic() {
  if (!state.audio || state.musicState === "unavailable") {
    return;
  }

  if (state.audio.paused) {
    try {
      await state.audio.play();
      setMusicState("on");
    } catch {
      setMusicState("off");
    }
    return;
  }

  state.audio.pause();
  setMusicState("off");
}

function resetScene() {
  // Estado inicial completo para poder reproducir la experiencia desde cero.
  state.running = false;

  if (state.timeline) {
    state.timeline.kill();
    state.timeline = null;
  }

  if (state.audio) {
    state.audio.pause();
    state.audio.currentTime = 0;
    setMusicState("off");
  }

  introScreen.classList.remove("is-inactive");
  experienceScreen.classList.remove("is-active");
  envelopeButton.disabled = false;

  gsap.set(introScreen, { autoAlpha: 1, filter: "blur(0px)" });
  gsap.set(experienceScreen, { autoAlpha: 0, filter: "blur(14px)" });

  gsap.set(envelopeFlap, { rotationX: 0, transformOrigin: "50% 0%" });
  gsap.set(envelopeLetter, { yPercent: 0 });

  gsap.set([nameMessage, mainMessage, finalMessage, replayButton], {
    autoAlpha: 0,
    y: 0,
    filter: "blur(0px)",
  });

  prepareStemDraw();
  gsap.set(state.leaves, { autoAlpha: 0, scale: 0, transformOrigin: "center center" });
  gsap.set(state.petals, { autoAlpha: 0, scale: 0.2, transformOrigin: "center bottom" });
  gsap.set(bouquetGlow, { autoAlpha: 0, scale: 0.72, transformOrigin: "center center" });
}

function createExperienceTimeline() {
  // Timeline maestro con toda la narrativa visual en orden.
  const timeline = gsap.timeline({
    paused: true,
    defaults: { ease: "power2.out" },
    onComplete: () => {
      state.running = false;
    },
  });

  timeline
    .add(() => {
      introScreen.classList.add("is-inactive");
      experienceScreen.classList.add("is-active");
    }, 0)
    .to(
      envelopeFlap,
      {
        rotationX: -165,
        transformOrigin: "50% 0%",
        duration: t(FLOW_TIMINGS.envelopeOpen),
        ease: "power2.inOut",
      },
      0
    )
    .to(
      envelopeLetter,
      {
        yPercent: -16,
        duration: t(0.45),
        ease: "sine.out",
      },
      t(0.2)
    )
    .to(
      introScreen,
      {
        autoAlpha: 0,
        filter: "blur(14px)",
        duration: t(FLOW_TIMINGS.transition),
        ease: "power2.inOut",
      },
      t(0.24)
    )
    .fromTo(
      experienceScreen,
      { autoAlpha: 0, filter: "blur(16px)" },
      {
        autoAlpha: 1,
        filter: "blur(0px)",
        duration: t(FLOW_TIMINGS.transition),
        ease: "power2.out",
      },
      t(0.35)
    )
    .fromTo(
      nameMessage,
      { autoAlpha: 0, y: 24 },
      { autoAlpha: 1, y: 0, duration: t(FLOW_TIMINGS.nameIn), ease: "power2.out" },
      `+=${t(0.08)}`
    )
    .to({}, { duration: t(FLOW_TIMINGS.mainDelay) })
    .fromTo(
      mainMessage,
      { autoAlpha: 0, y: 20 },
      { autoAlpha: 1, y: 0, duration: t(FLOW_TIMINGS.mainIn), ease: "power2.out" }
    )
    .to(
      state.stems,
      {
        strokeDashoffset: 0,
        duration: t(FLOW_TIMINGS.stemBuild),
        ease: "power1.inOut",
        stagger: t(0.16),
      },
      `+=${t(0.22)}`
    )
    .fromTo(
      state.leaves,
      { autoAlpha: 0, scale: 0, transformOrigin: "center center" },
      {
        autoAlpha: 1,
        scale: 1,
        duration: t(0.8),
        ease: "back.out(1.45)",
        stagger: t(0.1),
      },
      "<0.18"
    )
    .fromTo(
      state.petals,
      { autoAlpha: 0, scale: 0.2, transformOrigin: "center bottom" },
      {
        autoAlpha: 1,
        scale: 1,
        duration: t(FLOW_TIMINGS.petalBuild),
        ease: "back.out(1.8)",
        stagger: t(0.08),
      },
      `-=${t(0.45)}`
    )
    .fromTo(
      bouquetGlow,
      { autoAlpha: 0, scale: 0.72, transformOrigin: "center center" },
      { autoAlpha: 0.95, scale: 1.08, duration: t(FLOW_TIMINGS.bouquetGlow), ease: "sine.out" },
      `-=${t(0.4)}`
    )
    .to(bouquetGlow, { scale: 1, duration: t(0.66), ease: "sine.inOut" })
    .fromTo(
      finalMessage,
      { autoAlpha: 0, y: 18, filter: "blur(6px)" },
      {
        autoAlpha: 1,
        y: 0,
        filter: "blur(0px)",
        duration: t(FLOW_TIMINGS.finalIn),
        ease: "power2.out",
      }
    )
    .fromTo(
      replayButton,
      { autoAlpha: 0, y: 12 },
      { autoAlpha: 1, y: 0, duration: t(0.6), ease: "power2.out" }
    );

  return timeline;
}

async function startExperience() {
  if (state.running) {
    return;
  }

  state.running = true;
  envelopeButton.disabled = true;
  await tryStartMusicFromGesture();

  state.timeline = createExperienceTimeline();
  state.timeline.play(0);
}

function setupText() {
  nameMessage.textContent = `${RECIPIENT_NAME} 🌼`;
}

function setupEvents() {
  envelopeButton.addEventListener("click", startExperience);
  replayButton.addEventListener("click", resetScene);
  musicToggleButton.addEventListener("click", toggleMusic);
}

function init() {
  if (typeof window.gsap === "undefined") {
    throw new Error("GSAP no se pudo cargar.");
  }

  setupText();
  buildBouquet();
  createParticles();
  setupAudio();
  resetScene();
  setupEvents();
}

init();
