# Elf Workshop Chaos

A solo low-poly 3D browser game of Christmas microgames. Built to run on desktop and older phones.

Play: https://bot4grok.github.io/elf-workshop-chaos/

Phase 1 is the skeleton: workshop backdrop, title screen, game-flow state machine, task registry, and GitHub Pages deploy. Microgames come next.

## Develop

```bash
npm ci
npm test
npm run dev
```

Production build and local preview:

```bash
npm run build
npm run preview
```

The preview (and the live site) is served under `/elf-workshop-chaos/`.

Add `?debug=1` to the URL for FPS, frame time, pixel ratio, draw calls, and triangles.

## Add a task

Create a module that implements `TaskModule` in `src/tasks/` and append its factory to the list in `src/core/registry.ts`. The shell does not need to change.
