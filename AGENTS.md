# ICPC AAST Aswan Community Platform — Project Rules & Design System

## Installed Skills
- **UI/UX Pro Max Skill**: Installed from `https://github.com/nextlevelbuilder/ui-ux-pro-max-skill.git`.
  - Path: `.agents/skills/ui-ux-pro-max/`
  - CLI & Search Engine: `python3 .agents/skills/ui-ux-pro-max/scripts/search.py`
  - Datasets: 79 styles, 192 product palettes & reasoning rules, 74 font pairings, 119 UX guidelines.

## Design System: "Nile Cyber-Gold & Deep Obsidian Slate"
Designed specifically for the ICPC AAST Aswan competitive programming community:
- **Palette**:
  - Primary / Brand: `#0ea5e9` (Nile Cyan / Sky) & `#14b8a6` (Teal)
  - Accent / Heritage: `#f59e0b` / `#d97706` (Nubian Gold / Pharaoh Amber)
  - Status / Accepted: `#10b981` / `#22c55e` (CF AC Green)
  - Dark Surfaces: `#090d16` (Deep Obsidian Canvas), `#0f172a` (Slate 900), `#141f32` (Elevated Cards)
  - Light Contrast / Text: `#f8fafc` (Primary White/Off-white), `#94a3b8` (Muted Slate)
  - Borders: `rgba(255, 255, 255, 0.08)` to `rgba(255, 255, 255, 0.15)`
- **Typography**:
  - Headings: Plus Jakarta Sans / Inter (bold, crisp tracking, high legibility)
  - Body: Plus Jakarta Sans / Inter
  - Code & Ratings: JetBrains Mono / monospace for problem codes (`1850A`), ratings (`1450`), and tags.
- **Component Patterns**:
  - Glass cards with soft micro-borders (`backdrop-blur-md bg-slate-900/70 border border-slate-800/80`).
  - Active hover states with subtle lifts (`hover:-translate-y-0.5 transition-all duration-200`).
  - High-contrast rating pill tags with standard Codeforces color tiers.
  - Accessible touch targets (minimum 44px on mobile) and clear focus rings.
