# BRUNO AERO FLOW

An open-source, browser-based educational workspace for inspecting 3D geometry and exploring basic fluid-flow properties.

**Status:** Early development · Educational tool · Not validated CFD software.

## Current features

- Import STL and OBJ meshes locally in the browser.
- Interactive 3D inspection with orbit, zoom, pan, reset and wireframe controls.
- Configure air or water, speed, direction, temperature and reference length.
- Calculate approximate reference density, dynamic viscosity, dynamic pressure and Reynolds number.
- No model files are uploaded to a server.

## Important limitations

This initial version is **not a computational fluid dynamics solver**. It does not calculate flow around the uploaded geometry, forces, lift, drag, turbulence, boundary layers or surface-pressure distributions. The reference properties are simplified estimates and should not be used for engineering decisions, safety assessments or design certification.

The Reynolds number is calculated from the user-provided reference length, speed and approximate fluid properties. Common pipe-flow regime thresholds do not directly classify flow around arbitrary 3D bodies.

## Run locally

This is a static browser application using Three.js ES modules from jsDelivr. Because browser module loading is restricted for local files, serve the folder over HTTP:

```bash
python -m http.server 8000
```

Open http://localhost:8000.

## GitHub Pages

The repository includes a GitHub Actions workflow to publish the static site. In the repository settings, set **Pages → Build and deployment → Source → GitHub Actions** if it is not already selected.

## Roadmap

1. Improve geometry diagnostics and unit handling.
2. Add transparent, documented educational flow visualisations.
3. Introduce solver integration only after benchmark validation, numerical testing and clear documentation.
4. Add exportable reports and example datasets.

## Contributing

Issues and pull requests are welcome. Please include reproducible steps, test cases and sources for any proposed physical-property data.

## Licence

MIT. See [LICENSE](LICENSE).

---

Part of the BRUNO AERO independent learning and software portfolio. This is an educational project in development, not a commercial engineering service.