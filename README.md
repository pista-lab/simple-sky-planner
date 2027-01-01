<div align="center">

<img src="./icon-192.png?v=3" alt="Simple Sky Planner icon" width="96" height="96" style="border-radius: 22px;" />

# Simple Sky Planner

**Plan your next 5 nights around your real local horizon — fields, backyards, rooftops, or balconies.**  
Free, zero install, and **100% privacy-first** — no camera footage, accounts, or horizon profiles ever leave your device.

[![Live Web App](https://img.shields.io/badge/Live_App-Open_Planner-0ea5e9?style=for-the-badge)](https://pista-lab.github.io/simple-sky-planner/)
[![Privacy](https://img.shields.io/badge/Privacy-100%25_Local-10b981?style=for-the-badge)](#-privacy--local-storage)
[![Install](https://img.shields.io/badge/PWA-Zero_Install-6366f1?style=for-the-badge)](#-quick-start)

</div>

---

## Screenshots

| 5-Night Overview | DSS2 Framing & Altitude Curve | AR Horizon Mapper |
| :---: | :---: | :---: |
| <img src="screenshots/planner.png" alt="5-Night Overview" width="240" /> | <img src="screenshots/target.png" alt="Target Detail and DSS2 Framing" width="240" /> | <img src="screenshots/mapper.png" alt="AR Horizon Mapper" width="240" /> |

---

## Why Simple Sky Planner

* **🏔️ Any Real Horizon First (Fields, Yards, Rooftops & Balconies)**
  * Scan trees, buildings, mountains, or walls with your phone's camera and stabilized compass ([Horizon Mapper](https://pista-lab.github.io/simple-sky-planner/horizon_mapper.html)) — including iOS permission support for iPhone and iPad.
  * Save **multiple named profiles** (e.g. *Backyard*, *Field Site*, *Rooftop*, or *South Balcony*) and switch in 1 tap.
  * Optional **Balcony / Window preset** and **Ceiling (`Alt. max`)** overhang slider for restricted sites — captured directly in AR or tuned manually.
  * Full `horizon.txt` import/export compatibility.

* **🔭 Built for Smart Telescopes & Custom Rigs**
  * Presets for **Dwarf Mini / II / 3 / Draco**, **Seestar S30 / S30 Pro / S50 / S50 Pro**, **Vaonis Vespera II / Pro**, **Unistellar eVscope 2 / Odyssey**, and **Celestron Origin** — plus a **Custom FOV & Filter** editor for any DSLR, refractor, or rig.
  * **Real DSS2 sky survey framing photos** scaled dynamically to your telescope's exact angular FOV — with **90° rotate**, **zoom**, and **Mosaic** hints for wide targets (plus instant offline fallback).
  * **Collapsible Session Scheduler** with **`Alt-Az / EQ` mount mode**, duration (`1h–4h / Max`), sub-exposure warnings (`>15s` on Dwarf / `>10s` on Seestar requires EQ), brand-accurate filter recommendations (`Astro Filter / Duo-Band` vs. `IR-Cut / LP`), **exact stop reason** (`🧱 wall`, `🏠 ceiling`, `☁️ clouds`, `🌅 dawn`), and 1-tap **`Copy ID`**.
  * **Automatic Chained Night Plan** suggesting 2–3 non-overlapping targets across the night (setting targets first → rising targets next), plus a **1-tap privacy-safe Share Plan** button (never includes your city or coordinates).

* **🌌 154+ Deep-Sky Objects + Planets, Comets & Special Events**
  * Complete **Messier catalog (`M1–M110`)** plus top **NGC / IC / Caldwell** smart-scope targets and the Milky Way Core.
  * Dedicated **Special Events** bar highlighting conjunctions (with **`Fit together in your FOV`** alerts), 3+ planet alignments, oppositions, greatest elongations, 8 major annual meteor showers, and a lightweight Keplerian comet solver.
  * Dedicated **`Planets`** filter chip inside Top 10 to inspect all 7 visible planets with their full curves.

* **☁️ Glanceable 5-Night Forecast & 4-State Curves**
  * Clear 5-night strip with big sky/moon icons and emerald highlights for clear nights.
  * Theme-aware **hourly cloud curve (`0–100%`)** color-coded by imaging quality (`≤35%` clear, `36–65%` partly, `>65%` overcast) overlaid with the Moon's altitude.
  * **4-state altitude curves** (`green` clear / `amber` partial / `dashed red` blocked by clouds / `gray` behind wall or ceiling) with cardinal trajectory (`SE → S → SW`), balcony direction filters (`N / E / S / W`), and a live **`NOW`** badge.

* **☀️ Day · 🌙 Starry Night · 🔴 Red Astronomy Modes & 5 Languages**
  * Clear 3-icon segmented switcher (`☀️ | 🌙 | 🔴`) adapting every chart cleanly to daylight white, animated starry dark mode, or dark red night-vision.
  * Auto-detects your device language with full selector for **English, Spanish, French, German, and Chinese (`EN / ES / FR / DE / ZH`)**.
  * Responsive on **phones, tablets, and desktop** — installable as an **offline-capable PWA** (`sw.js`) for dark-sky sites with weak signal.

---

## Privacy & Local Storage

* **Camera & horizon stay on your device:** Video frames are processed live in the browser and never recorded, stored remotely, or transmitted.
* **No accounts, no backend:** Profiles, settings, and active telescope preferences live strictly in your browser's `localStorage`.
* **External read-only requests:** Coordinates are sent only to **Open-Meteo** for hourly weather forecasts; target coordinates (never your location) are sent to **CDS Aladin / DSS2** only when you expand a deep-sky target for its framing photo.
* **Open source & auditable:** Inspect the full source code right here on [GitHub](https://github.com/pista-lab/simple-sky-planner) to verify how everything runs locally.

---

## Quick Start

1. Open **[Simple Sky Planner](https://pista-lab.github.io/simple-sky-planner/)** in **Chrome, Firefox, Safari, or Edge** on **Android, iPhone, iPad, tablet, or desktop** (HTTPS).
2. Tap **Location** (GPS or city search) and **Horizon** (AR Camera, Balcony/Window preset, 8 sliders, or `.txt`).
3. Pick your telescope, tap a clear night, filter by direction or Planets if needed, and expand any target to inspect its DSS2 framing, altitude curve, and Alt-Az/EQ schedule.
