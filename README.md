<div align="center">

<img src="./icon-192.png" alt="Simple Sky Planner icon" width="96" height="96" style="border-radius: 22px;" />

# Simple Sky Planner

**Plan your next 5 nights around your real horizon, balcony & smart telescope.**  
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

* **🏠 Your Horizon & Balcony First**
  * Scan obstacles with your phone's camera and stabilized compass ([Horizon Mapper](https://pista-lab.github.io/simple-sky-planner/horizon_mapper.html)).
  * Save **multiple named profiles** (e.g. *South Balcony*, *North Balcony*, *Field*) and switch in 1 tap.
  * Built-in **Balcony / Window mode** to block side walls automatically plus a **Ceiling (`Alt. max`)** overhang slider — captured directly in AR or tuned manually.
  * Full `horizon.txt` import/export compatibility.

* **🔭 Built for Smart Telescopes (Dwarf & Seestar)**
  * Presets for **Dwarf Mini / II / 3 / Draco** and **Seestar S30 / S30 Pro / S50 / S50 Pro**, plus a **Custom FOV & Filter** editor.
  * **Real DSS2 sky survey framing photos** scaled dynamically to your telescope's exact angular FOV — with **90° rotate** and **zoom** toggles (plus instant offline fallback).
  * **Collapsible Session Scheduler** inside each target: choose your duration (`1h / 2h / 3h / 4h / Max`) and sub-exposure (`10s–60s`) for peak-centered `Start → Stop` times, realistic frame counts, recommended filter (`Duo-Band / LP` vs. `VIS`), **exact stop reason** (`🧱 wall`, `🏠 ceiling`, `☁️ clouds`, `🌅 dawn`), and 1-tap **`Copy ID`**.
  * **Automatic Chained Night Plan** suggesting 2–3 non-overlapping targets across the night (setting targets first → rising targets next) with a ready-to-paste schedule.

* **🌌 154+ Deep-Sky Objects + Planets, Comets & Rare Events**
  * Complete **Messier catalog (`M1–M110`)** plus top **NGC / IC / Caldwell** smart-scope targets and the Milky Way Core.
  * Dedicated **Events & Planets** bar highlighting all 7 visible planets, planet–planet & Moon–planet conjunctions (with **`Fit together in your FOV`** alerts), 3+ planet alignments, oppositions, greatest elongations, 8 major annual meteor showers, and a lightweight Keplerian comet solver.

* **☁️ Glanceable 5-Night Forecast & 4-State Curves**
  * Clear 5-night strip with big sky/moon icons and emerald highlights for clear nights.
  * Theme-aware **hourly cloud curve (`0–100%`)** color-coded by imaging quality (`≤35%` clear, `36–65%` partly, `>65%` overcast) overlaid with the Moon's altitude.
  * **4-state altitude curves** (`green` clear / `amber` partial / `dashed red` blocked by clouds / `gray` behind wall or ceiling) with cardinal trajectory (`SE → S → SW`), balcony direction filters (`N / E / S / W`), and a live **`NOW`** badge.

* **☀️ Day · 🌙 Starry Night · 🔴 Red Astronomy Modes**
  * Unified 3-state theme switcher that adapts every chart cleanly to daylight white, animated starry dark mode, or dark red night-vision (never mixing bright white with red).
  * Installable as a full-bleed **Android / iOS PWA** straight from your browser.

---

## Privacy & Local Storage

* **Camera & horizon stay on your device:** Video frames are processed live in the browser and never recorded, stored remotely, or transmitted.
* **No accounts, no backend:** Profiles, settings, and active telescope preferences live strictly in your browser's `localStorage`.
* **External read-only requests:** Coordinates are sent only to **Open-Meteo** for hourly weather forecasts; target coordinates (never your location) are sent to **CDS Aladin / DSS2** only when you expand a deep-sky target for its framing photo.

---

## Quick Start

1. Open **[Simple Sky Planner](https://pista-lab.github.io/simple-sky-planner/)** in Chrome or Safari (HTTPS).
2. Tap **Location** (GPS or city search) and **Horizon** (AR Camera, Balcony/Window preset, 8 sliders, or `.txt`).
3. Pick your telescope, tap a clear night, filter by direction if needed, and expand any target to inspect its DSS2 framing, altitude curve, and Dwarf/Seestar schedule.

---

## Support

If Simple Sky Planner helps you plan better nights under clear skies, you can leave a small voluntary tip on [PayPal.me](https://paypal.me/jormorbru).
