# EVARA RESIDENCES — Interactive Prototype

A static front-end recreation of the experience shown in the supplied 11.9-second reference video.

## Stack
- HTML, CSS and vanilla JavaScript
- Three.js + OrbitControls for the interactive 3D tower
- Static image assets in `assets`
- No build step or server-side runtime required

## Run locally
Serve this directory from a local web server (ES modules and asset paths do not work reliably from `file://`):

```bash
python -m http.server 4173
```

Open `http://localhost:4173`.

## Interactions implemented
- Rotatable, zoomable procedural 20-level tower
- Clickable 20-floor selector and raycast floor selection on the 3D tower
- Floor-to-collection mapping and selected-floor highlight
- Residence panel with selectable residence cards and detailed selected residence
- Illustrative floor-plan panel
- Pan/zoom faux-360 tour with room tabs, hotspots and fullscreen control
- Private tour enquiry modal with local-browser demo persistence
- Responsive layout for phone and desktop

## Reference vs demo content
The supplied recording visibly identifies EVARA RESIDENCES, Worli / South Mumbai, 20 levels, MahaRERA ID P51900054892, Level 6 / The Emerald Podium Residences, a Level 6 2.5 BHK residence priced at ₹3.45 Cr with 1,320 sq. ft. RERA carpet, and a 3 BHK corner residence priced at ₹4.67 Cr with 1,640 sq. ft. RERA carpet. The third Level 6 listing is only partly legible, so only the visible name and price are included.

Other floors' unit inventory, floor plan graphics, all room imagery and tour booking are prototype/demo content. The visual tower is a procedural Three.js recreation, not the developer's original BIM/GLB model. The virtual tour uses panoramic-style imagery with drag-to-pan interaction, not original 360-degree capture. A real booking workflow requires a backend/CRM connection.

## Deploy to GitHub Pages
1. In the repository, open **Settings → Pages**.
2. Under **Build and deployment**, choose **Deploy from a branch**.
3. Select branch **main** and folder **/(root)**, then save.
4. Open the project URL: `https://aman482006-beep.github.io/Cricket-Worldle-preview/`.

The site uses paths relative to the repository so it works from the GitHub Pages project subpath.

## Deploy to Vercel
1. Create a new GitHub repository and upload the contents of this folder (the `index.html` file must be at the repository root).
2. In Vercel, import that GitHub repository.
3. Set Framework Preset to **Other** and Output Directory to `.`; leave Build Command and Install Command empty.
4. Deploy. Vercel serves `index.html`, `styles.css`, `app.js`, `assets/` and `vercel.json` as a static site.

Three.js is loaded from jsDelivr at runtime. The app detects a blocked Three.js import and keeps the floor/residence interface usable, but the rotatable 3D tower requires an internet connection and a WebGL-capable browser.
