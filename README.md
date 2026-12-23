# Family Bingo Night (PWA)

A mobile-first, offline-ready Progressive Web App for playing Bingo with friends and family.

## Features

- **Classic Number Bingo (25–100 Balls)**: Defaults to classic **75-Ball** (`B-I-N-G-O`), with quick presets for **75 / 90 / 100** and custom ball counts up to **100** (including callout nicknames 1–100).
- **Family Theme Packs & Custom Themes**: Built-in *Family Game Night*, *Movie Night*, *Road Trip*, and *Holiday Party* packs, plus a **Custom Theme** creator saved locally.
- **Winning Patterns + Custom Pattern Drawer**: 6 classic patterns (*1 Line*, *2 Lines*, *4 Corners*, *Letter X*, *Frame*, *Blackout*) plus an interactive 5×5 **Draw Custom Pattern** board.
- **Multi-Card & Custom Card Builder**: Play 1–12 cards at once, craft your own custom cards, daub with 6 ink colors, haptic feedback, and offline Web Audio SFX.
- **Host / Caller Console**: 3D ball reveal, Web Speech API voice announcer, Auto-Draw timer, Master Board, Host Play-Along card, offline QR Code invites, and deterministic 4-letter Card Code verification.
- **PWA & Offline Support**: Installable on iOS & Android home screens with Workbox precaching, Screen Wake Lock, pure white + Darker Midnight Teal light theme, and cozy dark mode.

## Local Development & LAN Play

```bash
npm install
npm run dev      # Dev server with HMR + WebSocket LAN sync
npm run build    # Production PWA build -> dist/
npm start        # Production PWA + Wi-Fi live room sync server
```

## Deploy to Cloudflare Workers

Built static PWA assets in `dist/` can be deployed directly to Cloudflare Workers Static Assets (with SPA routing and `public/_headers` caching rules).
