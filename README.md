# Stratagem Hero: Freedom Edition

A browser-based tactical input trainer inspired by the *Stratagem Hero* arcade minigame from *Helldivers 2*. Built with vanilla HTML, CSS, and JavaScript, with synthesized Web Audio SFX/BGM and zero build tools or external package dependencies.

## Running Locally

Because all stylesheets and scripts load cleanly without ES modules or bundlers, you can run the game in either of two ways:

1. **Direct file open (`file://`)**
   Open `index.html` directly in any modern browser.
2. **Local static HTTP server**
   ```bash
   python -m http.server 8000
   ```
   Then open `http://localhost:8000` in your browser.

> Note: An internet connection is only used to load the Google Fonts (`Orbitron` and `Share Tech Mono`) and external stratagem SVG icons. If offline, the UI falls back to local system monospace/sans-serif fonts and built-in category vector icons.

## Game Modes

### Classic Mode
- Timed arcade rounds drawn from themed stratagem pools (Eagle, Orbital, Support, Robotics, Engineering, Bridge, General).
- Completing sequences restores timer progress; clearing a round without mistakes builds a Perfect Streak combo multiplier.
- Score and round progress accelerate each round.

### Adventure Mode
A two-phase mission format with rest breaks (`BATCH COMPLETED!`) between batches:
- **Phase 1 — Infiltration**: Complete stratagem batches to reach 100% upload progress while managing environmental modifiers and security lockouts:
  - **Field Modifiers**: *Jammer* (scrambled sequences), *Ion Storm* (fading arrow visibility), *Heavy Rain* (terminal blur and rain overlay), *Reverse Input* (right-to-left input cue), and *Glitched Sensors*.
  - **System Lockout Minigames**: *Align Signal* (dual-fader calibration), *Security Captcha* (symbol pattern match), *Power Grid Routing* (directional node path), and *Verification Sequence*.
  - **Patrol Alertness**: During *High Alert*, keep the detection bar low by pressing the Suppress key while the indicator passes through the target zone.
- **Phase 2 — Extraction**: Survive the 150-second extraction countdown with the Patrol Alertness gauge continuously active. The timer pauses at the **75%**, **50%**, and **25%** checkpoint gates until the required number of batches are cleared; once the timer reaches `0s`, complete the active batch to extract.
- Completing Adventure Mode unlocks **Infinicode Mode**.

### Custom Architect
- Create custom stratagems or import entries from the Classic database.
- Group stratagems into custom themes, configure base timer, decay rate, chaos chance, wave scaling, and boss wave intervals.
- Attach custom combat BGM via direct audio URL or local file upload, and export/import loadouts as `.txt` files.

### Infinicode Mode
- Endless procedural stratagem stream rendered on a continuous conveyor track.
- Each accurate keystroke extends the survival timer while drain rate scales up over time.

## Controls & Settings

| Action | Default Key |
| :--- | :--- |
| Stratagem Up / Down / Left / Right | `W` `S` `A` `D` (or Arrow Keys) |
| Stealth Suppress | `Space` |
| Pause Terminal | `Esc` |
| Quick Start (from Main Menu) | `Enter` |

All directional inputs, Stealth Suppress, Pause, and Arrow-key fallback can be rebound in **Settings**. Volume faders and mute toggles are split across **Master**, **Music (BGM)**, **Gameplay SFX**, and **UI & Slider Cues**, with settings and service records saved in `localStorage`.

## Folder Structure

```text
.
├── index.html          # Main document, screens, and inline SVG arrow store
├── css/
│   ├── base.css        # Theme variables, typography, CRT cabinet frame, buttons
│   ├── screens.css     # Menu, settings mixer, custom editor, summary, pause, game over
│   ├── gameplay.css    # HUD, stratagem queue, arrow conveyor, timer bar
│   └── adventure.css   # Adventure overlays, patrol alertness HUD, lockout minigames
└── js/
    ├── config.js       # Stratagem database, mode constants, defaults
    ├── logic.js        # Pure input evaluation, scoring, conveyor math, gate rules
    ├── storage.js      # localStorage persistence for records, audio, and keybinds
    ├── audio.js        # Procedural Web Audio synthesizer for BGM and SFX
    ├── background.js   # Canvas starfield and rain overlay renderer
    ├── custom.js       # Custom Architect editor and .txt import/export
    ├── adventure.js    # Infiltration/Extraction loop, hazards, and lockout minigames
    ├── infinicode.js   # Procedural infinite stream and drain scaling
    ├── settings.js     # Audio mixer and keybinding capture handlers
    ├── game.js         # Core loop, queue builder, and conveyor animation
    └── main.js         # Screen router, input listeners, and initialization
```

## Credits & Disclaimer

- Stratagem icons sourced from [nvigneux/Helldivers-2-Stratagems-icons-svg](https://github.com/nvigneux/Helldivers-2-Stratagems-icons-svg).
- Fan-made tribute project. Not affiliated with, endorsed by, or connected to Arrowhead Game Studios or Sony Interactive Entertainment.
