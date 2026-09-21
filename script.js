const RECIPIENT_NAME = "Mafer";
const MUSIC_SRC = "";

const FLOW_TIMINGS = {
  envelopeOpen: 0.9,
  transition: 1.0,
  nameIn: 1.0,
  mainDelay: 0.8,
  mainIn: 0.9,
  bouquetGlow: 1.0,
};

// Disposición inspirada en un ramo de ranúnculos: muchas flores redondeadas
// superpuestas en un domo denso, con una capa trasera más pequeña y apagada
// que rellena los huecos, y los tallos finos convergiendo en un solo punto
// como un ramo atado a mano (sin papel ni listón).
const FLOWER_LAYOUT = [
  { x: 210, y: 95, scale: 1.05, color: "amber", layer: "front" },
  { x: 170, y: 120, scale: 1.0, color: "gold", layer: "front" },
  { x: 245, y: 125, scale: 0.92, color: "yellow", layer: "front" },
  { x: 195, y: 155, scale: 1.12, color: "gold", layer: "front", center: true },
  { x: 150, y: 170, scale: 0.88, color: "cream", layer: "front" },
  { x: 270, y: 165, scale: 0.85, color: "amber", layer: "front" },
  { x: 215, y: 195, scale: 1.0, color: "yellow", layer: "front" },
  { x: 175, y: 210, scale: 0.95, color: "gold", layer: "front" },
  { x: 195, y: 240, scale: 0.85, color: "amber", layer: "front" },
  { x: 155, y: 245, scale: 0.7, color: "gold", layer: "front" },
  { x: 115, y: 150, scale: 0.55, color: "yellow", layer: "back" },
  { x: 290, y: 140, scale: 0.5, color: "cream", layer: "back" },
  { x: 225, y: 155, scale: 0.5, color: "gold", layer: "back" },
  { x: 90, y: 195, scale: 0.42, color: "amber", layer: "back" },
];

// Punto donde los tallos se "atan" visualmente y base donde se abren en abanico.
const TIE_POINT = { x: 205, y: 428 };
const BASE_Y = 500;
const PETAL_COUNT = 5;
const PETAL_PATH = "M 0 0 C -11 -3, -13 -14, -10 -21 C -8 -26, 8 -26, 10 -21 C 13 -14, 11 -3, 0 0 Z";
const LEAF_PATH = "M 0 0 C -7 -12, -7 -30, 0 -42 C 7 -30, 7 -12, 0 0 Z";

function bezierPoint(p0, p1, p2, p3, tt) {
  const mt = 1 - tt;
  const mt2 = mt * mt;
  const t2 = tt * tt;
  return {
    x: mt2 * mt * p0.x + 3 * mt2 * tt * p1.x + 3 * mt * t2 * p2.x + t2 * tt * p3.x,
    y: mt2 * mt * p0.y + 3 * mt2 * tt * p1.y + 3 * mt * t2 * p2.y + t2 * tt * p3.y,
  };
}

const state = {
  running: false,
  timeline: null,
  idleTween: null,
  audio: null,
  musicState: "unavailable",
  stems: [],
  leaves: [],
  petals: [],
  flowers: [],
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
const replayButton = document.querySelector("#replay-btn");
const musicToggleButton = document.querySelector("#music-toggle");
const bouquetGlow = document.querySelector("#bouquet-glow");
const particleLayer = document.querySelector("#particle-layer");
const petalFallLayer = document.querySelector("#petal-fall-layer");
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
  const flowers = [];

  const centerEntry = FLOWER_LAYOUT.find((f) => f.center) || FLOWER_LAYOUT[0];
  const total = FLOWER_LAYOUT.length;

  FLOWER_LAYOUT.forEach((flower, index) => {
    const isBack = flower.layer === "back";
    const topX = flower.x;
    const topY = flower.y;

    // Los tallos parten de puntas ligeramente abiertas en la base, se juntan
    // cerca de TIE_POINT (como un ramo atado a mano) y se abren hacia su flor.
    const bottomX = TIE_POINT.x + (index - (total - 1) / 2) * 4.5;
    const p0 = { x: bottomX, y: BASE_Y };
    const p1 = { x: TIE_POINT.x, y: BASE_Y - 45 };
    const p2 = { x: TIE_POINT.x, y: TIE_POINT.y - 55 };
    const p3 = { x: topX, y: topY };

    const stem = createSvgNode("path", {
      class: isBack ? "stem stem--back" : "stem",
      "stroke-width": (2.6 * flower.scale).toFixed(2),
      d: `M ${p0.x} ${p0.y} C ${p1.x} ${p1.y}, ${p2.x} ${p2.y}, ${p3.x} ${p3.y}`,
    });
    stem.dataset.index = String(index);
    stemsLayer.appendChild(stem);
    stems.push(stem);

    const leafEls = [];
    const leafCount = isBack ? 1 : 2;
    const leafPositions = leafCount === 2 ? [0.4, 0.74] : [0.55];
    leafPositions.forEach((tt, leafIndex) => {
      const anchor = bezierPoint(p0, p1, p2, p3, tt);
      const side = leafIndex % 2 === 0 ? -1 : 1;
      const leafScale = (0.85 + flower.scale * 0.35).toFixed(3);
      const leaf = createSvgNode("path", {
        class: isBack ? "leaf leaf--back" : "leaf",
        transform: `translate(${anchor.x.toFixed(1)}, ${anchor.y.toFixed(1)}) rotate(${
          side * 36
        }) scale(${leafScale})`,
        d: LEAF_PATH,
      });
      leavesLayer.appendChild(leaf);
      leaves.push(leaf);
      leafEls.push(leaf);
    });

    const bloomGroup = createSvgNode("g", {
      class: isBack ? "bloom bloom--back" : "bloom",
      transform: `translate(${topX}, ${topY}) scale(${flower.scale.toFixed(3)})`,
      "data-flower": String(index),
    });

    const petalClass = `petal petal--${flower.color}`;
    const petalEls = [];
    for (let i = 0; i < PETAL_COUNT; i += 1) {
      const angle = (360 / PETAL_COUNT) * i;
      // La rotación del abanico vive en el grupo exterior (estática) para que
      // la rotación que anima GSAP (el "giro" del capullo al abrirse) en el
      // <path> interior no la sobrescriba: GSAP trata "rotation" como un
      // valor absoluto, no aditivo sobre un transform="rotate()" previo.
      const petalWrap = createSvgNode("g", { transform: `rotate(${angle})` });
      const petal = createSvgNode("path", {
        class: petalClass,
        d: PETAL_PATH,
      });
      petalWrap.appendChild(petal);
      bloomGroup.appendChild(petalWrap);
      petalEls.push(petal);
    }

    const flowerCenter = createSvgNode("circle", {
      class: "petal flower-center",
      cx: 0,
      cy: 0,
      r: 4.2,
    });
    bloomGroup.appendChild(flowerCenter);
    petalEls.push(flowerCenter);

    petalsLayer.appendChild(bloomGroup);
    petals.push(...petalEls);

    const dist = Math.hypot(topX - centerEntry.x, topY - centerEntry.y);
    flowers.push({ stem, leaves: leafEls, petals: petalEls, dist });
  });

  state.stems = stems;
  state.leaves = leaves;
  state.petals = petals;
  state.flowers = flowers;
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

const FALLING_PETAL_COLORS = ["#ffcb3d", "#ffa93d", "#f2c230", "#fbe8a6", "#e8a51b", "#ffe066"];

function createFallingPetals(total = 14) {
  // Una mezcla de pétalos sueltos y florecitas diminutas cayendo lentamente
  // sobre la pantalla del ramo, para que el fondo se sienta vivo sin
  // robarle protagonismo al ramo.
  if (!petalFallLayer) {
    return;
  }
  const fragment = document.createDocumentFragment();
  for (let i = 0; i < total; i += 1) {
    const isFlower = Math.random() < 0.35;
    const size = (isFlower ? Math.random() * 8 + 16 : Math.random() * 8 + 11).toFixed(1);
    const left = (Math.random() * 100).toFixed(2);
    const duration = (Math.random() * 8 + 11).toFixed(2);
    const delay = (Math.random() * -20).toFixed(2);
    const drift = `${(Math.random() * 70 - 35).toFixed(1)}px`;
    const rotateFrom = `${Math.floor(Math.random() * 60 - 30)}deg`;
    const spin = Math.floor(Math.random() * 300 + 180) * (Math.random() < 0.5 ? -1 : 1);
    const peakOpacity = (Math.random() * 0.3 + 0.45).toFixed(2);
    const color = FALLING_PETAL_COLORS[Math.floor(Math.random() * FALLING_PETAL_COLORS.length)];

    const petal = createSvgNode("svg", { class: "falling-petal", viewBox: "-16 -28 32 32" });
    petal.style.setProperty("--size", `${size}px`);
    petal.style.setProperty("--left", `${left}%`);
    petal.style.setProperty("--duration", `${duration}s`);
    petal.style.setProperty("--delay", `${delay}s`);
    petal.style.setProperty("--drift", drift);
    petal.style.setProperty("--rotate-from", rotateFrom);
    petal.style.setProperty("--rotate-to", `${spin}deg`);
    petal.style.setProperty("--peak-opacity", peakOpacity);

    if (isFlower) {
      for (let p = 0; p < PETAL_COUNT; p += 1) {
        const angle = (360 / PETAL_COUNT) * p;
        const wrap = createSvgNode("g", { transform: `rotate(${angle}) scale(0.52)` });
        wrap.appendChild(createSvgNode("path", { d: PETAL_PATH, fill: color }));
        petal.appendChild(wrap);
      }
      petal.appendChild(createSvgNode("circle", { cx: 0, cy: 0, r: 2.6, fill: "#b0630f" }));
    } else {
      petal.appendChild(createSvgNode("path", { d: PETAL_PATH, fill: color }));
    }

    fragment.appendChild(petal);
  }
  petalFallLayer.replaceChildren(fragment);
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

  if (state.idleTween) {
    state.idleTween.kill();
    state.idleTween = null;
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

  gsap.set([nameMessage, mainMessage, replayButton], {
    autoAlpha: 0,
    y: 0,
    filter: "blur(0px)",
  });

  prepareStemDraw();
  gsap.set(state.leaves, { autoAlpha: 0, scale: 0, transformOrigin: "center center" });
  gsap.set(state.petals, {
    autoAlpha: 0,
    scale: 0.22,
    rotation: -20,
    transformOrigin: "center bottom",
  });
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
    .addLabel("bloomStart", `+=${t(0.22)}`);

  // El ramo florece "hacia afuera" desde la flor central: cada tallo, sus
  // hojas y sus pétalos se retrasan según su distancia a esa flor de referencia.
  const sortedFlowers = [...state.flowers].sort((a, b) => a.dist - b.dist);
  const maxDist = Math.max(...sortedFlowers.map((flower) => flower.dist), 1);
  const stemSpeed = 0.0016;
  const leafDelay = 0.16;
  const petalDelay = 0.42;

  sortedFlowers.forEach((flower) => {
    const offset = flower.dist * stemSpeed;

    timeline.to(
      flower.stem,
      { strokeDashoffset: 0, duration: t(0.65), ease: "power1.inOut" },
      `bloomStart+=${t(offset)}`
    );

    timeline.fromTo(
      flower.leaves,
      { autoAlpha: 0, scale: 0, transformOrigin: "center center" },
      {
        autoAlpha: 1,
        scale: 1,
        duration: t(0.55),
        ease: "back.out(1.45)",
        stagger: t(0.06),
      },
      `bloomStart+=${t(offset + leafDelay)}`
    );

    timeline.fromTo(
      flower.petals,
      { autoAlpha: 0, scale: 0.22, rotation: -20, transformOrigin: "center bottom" },
      {
        autoAlpha: 1,
        scale: 1,
        rotation: 0,
        duration: t(0.75),
        ease: "back.out(1.7)",
        stagger: t(0.035),
      },
      `bloomStart+=${t(offset + petalDelay)}`
    );
  });

  timeline.fromTo(
    bouquetGlow,
    { autoAlpha: 0, scale: 0.72, transformOrigin: "center center" },
    { autoAlpha: 0.95, scale: 1.08, duration: t(FLOW_TIMINGS.bouquetGlow), ease: "sine.out" },
    `bloomStart+=${t(maxDist * stemSpeed + petalDelay + 0.4)}`
  );
  timeline.to(bouquetGlow, { scale: 1, duration: t(0.66), ease: "sine.inOut" });
  timeline.fromTo(
    replayButton,
    { autoAlpha: 0, y: 12 },
    { autoAlpha: 1, y: 0, duration: t(0.6), ease: "power2.out" },
    `-=${t(0.3)}`
  );
  timeline.add(() => {
    startIdleSway();
  });

  return timeline;
}

function startIdleSway() {
  // Suave "respiración" continua del ramo ya florecido, para que se sienta vivo.
  if (prefersReducedMotion) {
    return;
  }
  state.idleTween = gsap.to(state.petals, {
    y: "+=2.4",
    duration: 2.6,
    ease: "sine.inOut",
    yoyo: true,
    repeat: -1,
    stagger: { each: 0.06, from: "random" },
  });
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
  createFallingPetals();
  setupAudio();
  resetScene();
  setupEvents();
}

init();
