# FORM_NOID — NOID Orbit Create Account

Redesigned **Create Account / Identity Gateway** experience for **NOID Orbit**, built with **React**, **Vite**, and a form-reactive **Three.js** eclipsing planet scene.

## Features
- Authentic NOID Orbit design tokens (`#030405` obsidian, `#f32330` crimson, `Space Grotesk` / `Inter` / `DM Mono`) and official brand assets.
- Interactive Three.js background with custom GLSL Fresnel planet shader, triple orbital rings, parallax starfield, and four validation-reactive lock-on beacons.
- Responsive split-stage desktop layout and safe-area-aware mobile experience.
- Live format & availability validation hooks, country calling-code selector, 6-digit OTP verification step, and matching Sign In toggle.
- Ready-to-wire Cloudflare Turnstile container (`VITE_TURNSTILE_SITE_KEY`).

## Development
```bash
npm install
npm run dev
```

## Production Build
```bash
npm run build
```

Set `VITE_TURNSTILE_SITE_KEY` in your environment to mount the live Cloudflare Turnstile widget automatically.
