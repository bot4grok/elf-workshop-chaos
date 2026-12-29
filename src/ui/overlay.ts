export type OverlayHandlers = {
  onStart: () => void;
  onGo: () => void;
  onPause: () => void;
  onResume: () => void;
  onContinue: () => void;
  onRestart: () => void;
};

export function createOverlay(root: HTMLElement, handlers: OverlayHandlers) {
  root.innerHTML = `
    <section class="screen interactive" data-screen="title">
      <h1>Elf Workshop Chaos</h1>
      <p class="tagline">Christmas tasks, faster and faster, until the cocoa runs out.</p>
      <p class="high-score">Best <span data-highscore>0</span></p>
      <button class="btn" type="button" data-action="start">Start</button>
    </section>
    <section class="screen interactive" data-screen="tutorial">
      <article class="tutorial-card">
        <h1 data-tutorial-title>Wrap!</h1>
        <div class="tutorial-art" data-tutorial-art></div>
        <p data-tutorial-body></p>
        <button class="btn" type="button" data-action="go">Go!</button>
      </article>
    </section>
    <section class="screen" data-screen="intro">
      <p class="prompt" data-prompt>Go!</p>
    </section>
    <div class="hud" data-hud>
      <span data-lives></span>
      <button class="btn btn-pause" type="button" data-action="pause">Pause</button>
      <span data-score></span>
    </div>
    <div class="play-controls" data-play-controls></div>
    <section class="screen interactive" data-screen="paused">
      <h1>Paused</h1>
      <button class="btn" type="button" data-action="resume">Resume</button>
    </section>
    <section class="screen interactive" data-screen="result">
      <p class="result-title" data-result-title>Nice!</p>
      <p class="high-score" data-result-score></p>
      <button class="btn" type="button" data-action="continue">Continue</button>
    </section>
    <section class="screen interactive" data-screen="gameover">
      <h1>Game Over</h1>
      <p class="high-score" data-final-score></p>
      <button class="btn" type="button" data-action="restart">Play again</button>
    </section>
  `;

  const screens = {
    title: root.querySelector('[data-screen="title"]') as HTMLElement,
    tutorial: root.querySelector('[data-screen="tutorial"]') as HTMLElement,
    intro: root.querySelector('[data-screen="intro"]') as HTMLElement,
    paused: root.querySelector('[data-screen="paused"]') as HTMLElement,
    result: root.querySelector('[data-screen="result"]') as HTMLElement,
    gameover: root.querySelector('[data-screen="gameover"]') as HTMLElement,
  };
  const hud = root.querySelector("[data-hud]") as HTMLElement;
  const controls = root.querySelector("[data-play-controls]") as HTMLElement;
  const tutorialTitle = root.querySelector("[data-tutorial-title]") as HTMLElement;
  const tutorialArt = root.querySelector("[data-tutorial-art]") as HTMLElement;
  const tutorialBody = root.querySelector("[data-tutorial-body]") as HTMLElement;
  const highScoreEl = root.querySelector("[data-highscore]") as HTMLElement;
  const promptEl = root.querySelector("[data-prompt]") as HTMLElement;
  const livesEl = root.querySelector("[data-lives]") as HTMLElement;
  const scoreEl = root.querySelector("[data-score]") as HTMLElement;
  const resultTitle = root.querySelector("[data-result-title]") as HTMLElement;
  const resultScore = root.querySelector("[data-result-score]") as HTMLElement;
  const finalScore = root.querySelector("[data-final-score]") as HTMLElement;

  function show(name: keyof typeof screens | "playing") {
    for (const screen of Object.values(screens)) screen.classList.remove("active");
    hud.classList.toggle("active", name === "playing");
    controls.classList.toggle("active", name === "playing");
    if (name !== "playing") screens[name].classList.add("active");
  }

  root.querySelector('[data-action="start"]')!.addEventListener("click", handlers.onStart);
  root.querySelector('[data-action="go"]')!.addEventListener("click", handlers.onGo);
  root.querySelector('[data-action="pause"]')!.addEventListener("click", handlers.onPause);
  root.querySelector('[data-action="resume"]')!.addEventListener("click", handlers.onResume);
  root.querySelector('[data-action="continue"]')!.addEventListener("click", handlers.onContinue);
  root.querySelector('[data-action="restart"]')!.addEventListener("click", handlers.onRestart);

  return {
    controls,
    showTitle(highScore: number) {
      highScoreEl.textContent = String(highScore);
      show("title");
    },
    showTutorial(title: string, body: string, illustration: string) {
      tutorialTitle.textContent = title;
      tutorialBody.textContent = body;
      tutorialArt.innerHTML = illustration;
      show("tutorial");
    },
    showIntro(prompt: string) {
      promptEl.textContent = prompt;
      show("intro");
    },
    showPlaying(lives: number, score: number) {
      livesEl.textContent = `Lives ${lives}`;
      scoreEl.textContent = `Score ${score}`;
      show("playing");
    },
    showPaused() {
      show("paused");
    },
    showResult(success: boolean, score: number) {
      resultTitle.textContent = success ? "Nice!" : "Oops!";
      resultScore.textContent = `Score ${score}`;
      show("result");
    },
    showGameOver(score: number, highScore: number) {
      finalScore.textContent = `Score ${score} · Best ${highScore}`;
      show("gameover");
    },
  };
}
