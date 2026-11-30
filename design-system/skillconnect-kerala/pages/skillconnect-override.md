# SkillConnect Kerala — Production Design System Calibration

> Overrides generated `MASTER.md` values to satisfy WCAG 2.2 AA contrast ratios, zero blocking CSS `@import` requests, and role-aware SaaS marketplace ergonomics.

## Color & Contrast Calibration
- **Primary Button / Solid Fill**: `#047857` (`primary-700`) with `#FFFFFF` text (`5.48:1` contrast — passes WCAG AA `4.5:1`), hover `#065F46` (`primary-800`, `7.68:1`).
- **Secondary Action Accent**: `#C2410C` (`secondary-700`) with `#FFFFFF` text (`5.18:1` contrast), hover `#9A3412` (`secondary-800`). Warm highlights on light surfaces use `#EA580C` (`secondary-600`).
- **Page Canvas & Card Surfaces**: Crisp slate/ivory canvas `#F8FAFC` with `#FFFFFF` cards (`1px solid #E2E8F0` border) and `#0F172A` / `#475569` foreground typography (`>7:1` contrast), using emerald (`#ECFDF5` / `#A7F3D0`) strictly as intentional regional & verified-status accents rather than full-viewport tints.

## Typography & Motion
- **Display/Headings**: `Plus Jakarta Sans` (`600`–`800`), `text-wrap: balance`.
- **Body/UI**: `Inter` (`400`–`700`), `tabular-nums` for currency (`₹`), ratings, and analytics counters.
- **Fonts Loaded via `<link>` in `index.html`**: Eliminates render-blocking `@import` in `index.css`.
- **Reduced Motion**: Wrapped root app in `<MotionConfig reducedMotion="user">` plus `@media (prefers-reduced-motion: reduce)` CSS fallback.
