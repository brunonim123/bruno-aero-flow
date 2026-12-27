# BRUNO AERO FLOW

**Created by Bruno · BRUNO AERO**  
Open-source browser workspace for geometry inspection and educational fluid mechanics.

## Current capabilities

- Import STL and OBJ meshes locally in the browser for 3D inspection.
- Interactive Three.js viewport with mouse orbit, zoom and pan, plus model move/rotate/scale gizmos, camera reset, grounded model placement and labelled XYZ axes.
- Configure air or water and estimate reference density, dynamic viscosity, dynamic pressure and Reynolds number.
- Run a **2D D2Q9 lattice-Boltzmann (BGK) educational solver** in a background Web Worker.
- Run an experimental **3D D3Q19 lattice-Boltzmann (BGK) research prototype** in a separate Web Worker. It voxelises sampled triangles from a closed imported mesh and renders computed 3D velocity samples and streamlines in the model viewport.
- Benchmark presets: circular cylinder, symmetric airfoil section and empty channel; an imported model can also be projected into a simplified 2D top-view convex-hull obstacle.
- View a computed velocity-magnitude field with vector indicators, plus maximum lattice speed, mean relative pressure and run time.
- Shared BRUNO AERO emblem and explicit creator attribution in the source.
- Geometry files remain in the browser; no model upload or analytics tracking is performed.

## Numerical method and scope

The first solver uses a two-dimensional, nine-velocity (D2Q9) lattice-Boltzmann BGK formulation with bounce-back solid boundaries, a simple velocity inlet and an outlet extrapolation. It is intended to make numerical flow modelling tangible and to provide a foundation for learning, testing and validation.

**Important limitations:** this is not a validated engineering CFD package or a SimScale-equivalent solver. The 2D D2Q9 implementation is simplified and uses lattice units. The experimental 3D D3Q19 BGK prototype voxelises a sampled imported mesh using ray parity and computes a low-Mach velocity/relative-pressure field with simplified inlet/outlet boundaries and bounce-back walls. It has no turbulence closure, advanced mesh quality controls, wall functions, validated force coefficients, grid-independence study or independent experimental validation. The 3D result is not calibrated aircraft performance data. Neither solver should be used for real-world design, flight-safety assessments or certification. The airfoil/cylinder presets are idealised 2D benchmark shapes. Results must not be used for real-world design, safety assessments or certification.

The imported-model option now links the geometry viewer to the 2D solver by projecting the model into a selectable X-Z top, X-Y front or Z-Y side-view convex-hull obstacle mask. This is only a coarse 2D silhouette approximation: it discards height, overhangs, concavities and 3D flow effects. The physical-property calculator reports approximate reference values; those values are not automatically coupled to the lattice solver's dimensionless Reynolds-number input.

## Run locally

Serve this folder over HTTP (ES modules and Web Workers require an HTTP origin):

```bash
python -m http.server 8000
```

Open http://localhost:8000.

## Tests

With Node.js 22 or later:

```bash
node --test tests/*.test.mjs
```

A GitHub Actions workflow runs the numerical smoke tests on pushes and pull requests.

## Roadmap

1. Validate D3Q19 against published 3D canonical benchmarks and conservation checks.
2. Improve mesh voxelisation, inlet/outlet boundaries, convergence monitoring and grid-refinement studies.
3. Add stable higher-order collision models and turbulence modelling only with verification.
4. Compare results against independent reference data before reporting physical forces.
5. Add reproducible run reports with units, assumptions, mesh/grid metadata and solver diagnostics.

## Attribution and licence

Created by **Bruno** as part of the independent **BRUNO AERO** project. The shared BRUNO AERO emblem is maintained in the main BRUNO AERO repository. Attribution is included in the page metadata, source comments and `creator.json`; no hidden tracking or user identification is used.

Licensed under the MIT License. See [LICENSE](LICENSE).
