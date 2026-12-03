// Classic-script entry for hosts that cannot load ES modules (the tablet's file:// WebView):
// exposes the 360° aerial as window.BriqOrbit. Built by scripts/build-orbit-bundle.mjs.
import { createOrbit } from './viewer.js';

window.BriqOrbit = { createOrbit };
