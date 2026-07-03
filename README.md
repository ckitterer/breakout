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
- Start-, Pause-, Sieg- und Game-Over-Menus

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
