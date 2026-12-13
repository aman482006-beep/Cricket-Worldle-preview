# EVARA RESIDENCES — Interactive website recreation

A static, responsive front-end recreation based on the supplied reference recording.

## Run locally
Use a local web server (do not open the HTML file directly):

```bash
python -m http.server 4173
```

Then open `http://localhost:4173`. The project uses plain HTML, CSS and JavaScript. No build step is required.

## Included interactions
- Full-screen architectural tower scene with subtle parallax and eased transitions.
- Twenty-level selector, animated selected-floor marker and collection mapping.
- Level 6 residence listing and selected-residence detail panel.
- Other levels are clearly marked as illustrative previews; sizes and pricing are not invented.
- Floor-plan modal, room-tour viewer with draggable panoramic-style imagery, room tabs and hotspots.
- Private-tour enquiry form saved locally in the browser only. No CRM or email service is connected.

## Values transcribed from the supplied video
- EVARA RESIDENCES, Worli, South Mumbai; 20 levels; MahaRERA ID P51900054892.
- Level 6 / The Emerald Podium Residences.
- Residence A — 2.5 BHK Podium Deck, 1,320 sq. ft. RERA carpet, East-facing, ₹3.45 Cr.
- Residence B — 3 BHK Corner Sanctuary, 1,640 sq. ft. RERA carpet, West-facing, ₹4.67 Cr.
- Residence C — 2.5 BHK Garden View, 1,290 sq. ft. RERA carpet, North-East-facing, ₹3.73 Cr.

Other-floor inventory and all room/tower images are visual demo content. The original BIM/GLB tower model and original 360-degree captures were not included with the reference video. The room view is a draggable panoramic-style demo, not a connected 360 capture. Booking submissions are stored only in the visitor's browser.

## GitHub Pages
This project uses relative asset paths and works when published from the repository root on branch `main`. In repository Settings → Pages, select **Deploy from a branch**, branch **main**, folder **/(root)**.
