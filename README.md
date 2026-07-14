# Breakout

Ein Breakout-Minispiel im Browser mit TypeScript und Vite.

## Features

- mehrere Level
- normale und härtere Blöcke
- elf Power-ups inklusive Multi-Ball, Laser, Shield, Sticky Paddle, Piercing Ball und Score-Multiplikator
- Soundeffekte
- Highscore-Speicherung im Browser
- sichtbare Anzeige aktiver Power-ups inklusive Restzeit
- Pause per `P` oder `Esc`
- mobiler Vollbild-Fokusmodus mit kompaktem Spiel-HUD
- Start-, Pause-, Sieg- und Game-Over-Menus

## Architektur

Die App bleibt bewusst eine direkte Vite-/TypeScript-Anwendung ohne UI-Framework oder externe Game-Engine.
`main.ts` koordiniert den Spielzustand, den festen Simulationsloop, Eingaben und die Verbindung zwischen den Modulen.

```text
index.html           App-Shell, Canvas, HUD und Overlays
src/style.css        Layout, responsive Oberfläche und Animationen
src/main.ts          Orchestrator: Loop, Eingabe und Gameplay-Ablauf
src/game/config.ts   zentrale Spiel- und Renderkonstanten
src/game/types.ts    gemeinsame Datenmodelle und Zustände
src/game/levelBuilder.ts  Level, Elite-Level und Finalphase
src/game/collision.ts     Kollisionsgeometrie und Paddle-Abprall
src/game/renderer.ts      zustandsloses Canvas-Rendering
src/game/audio.ts         synthetische Web-Audio-Soundeffekte
src/game/persistence.ts   Highscore, Top 10 und Spielernamen
src/game/*.ts             Missionen, Combos, Power-Ups und Upgrades
```

Die Regelmodule sind möglichst unabhängig vom DOM und werden mit Vitest getestet. Canvas-Rendering und Browser-APIs
werden über Build- und Smoke-Tests abgesichert. Neue Spielregeln gehören in die passenden `src/game`-Module; `main.ts`
soll hauptsächlich koordinieren.

## Starten

```bash
npm install
npm run dev
```

Dann die lokale Vite-URL im Browser öffnen.

## Bauen

```bash
npm run build
npm run preview
npm test
```

## GitHub

Im Repository ist eine GitHub-Actions-CI enthalten.
Bei Pushes auf `main` und bei Pull Requests fuehrt sie automatisch `npm ci` und `npm run build` aus.

## Steuerung

- Pfeiltasten links/rechts
- `A` / `D`
- Maus oder Touch
- `Enter` oder Leertaste zum Starten und Weitergehen
- `P` oder `Esc` zum Pausieren
