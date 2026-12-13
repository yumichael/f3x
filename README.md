# Finite Function Family Explorer

## Purpose

Finite Function Family Explorer is a single-file browser app for visually exploring **finite families of complex-valued functions**. Its core question is:

> If a finite rule system generates many related functions or transformations, what geometric structure appears when all of them are evaluated at the same complex input?

The app is intended primarily for mathematical curiosity, visual discovery, generative-art experimentation, and rapid comparison of related finite constructions. It is not designed as a proof assistant or as a numerically certified scientific-computing package.

## Core model

The app separates two ideas:

1. **Generator** — the finite set of mathematical objects to enumerate.
2. **Evaluation rule** — how each generated object, together with the complex input `z`, produces one or more complex outputs.

The resulting outputs are plotted as a point cloud in the complex plane. Moving `z` lets the user watch the entire family deform.

This organization is deliberately broader than a polynomial explorer. Ordinary restricted-coefficient polynomials are one case, but the same interface also supports sparse families, constrained integer coefficients, permutations, integer partitions, rational pairs, recurrences, Möbius maps, and matrix products.

## Family generators

The current app includes:

- coefficient words over an explicit complex alphabet;
- sparse coefficient families;
- constrained nonnegative or signed integer coefficient families;
- distinct permutations of a coefficient multiset;
- integer partitions encoded through coefficient multiplicities;
- independent polynomial pairs `(P, Q)`;
- words over a finite alphabet of 2×2 transformations or matrices;
- optional adjacency constraints on coefficient or transformation words.

Several generators have exact combinatorial counting and can be sampled deterministically without first materializing the entire family.

## Evaluation rules

Generated objects can be interpreted through several kinds of complex-valued constructions, including:

- generalized linear combinations / polynomials;
- product families;
- rational functions `P/Q`;
- finite continued fractions;
- nested radicals;
- quadratic compositions;
- a user-defined recurrence;
- Möbius-map compositions;
- observations of matrix products, such as trace, determinant, entries, eigenvalues, or spectral radius.

For generalized polynomial-like families, the basis can also vary. Built-in examples include ordinary powers, square/cubic/triangular exponents, Fibonacci-like and prime exponents, Chebyshev and Legendre polynomials, Fourier-style exponentials, sine terms, and a custom basis expression.

## Interaction and visualization

The app is built for interactive exploration rather than one-off static plotting. Major capabilities include:

- combined, split, and output-only views;
- draggable or hover-controlled complex input;
- path animation and degree sweeps;
- realtime-preview, complete-frame, and fixed-subset animation modes;
- deterministic seeded sampling;
- point rendering, density rendering, and screen-space Voronoi rendering;
- many coloring modes based on coefficient, word, permutation, partition, or descriptor properties;
- Voronoi layers with independently controllable sites, cell fills, and walls;
- configurable complex-plane axis orientation;
- optional axes, ticks, unit circle, path display, and input trail;
- pan, zoom, fit, and locked-camera workflows;
- output transforms such as `F(z)`, `1/F(z)`, `log F(z)`, and `F(z)/|F(z)|`;
- built-in curation, bookmarks, comparison pinning, and PNG export;
- a small mathematical expression language for paths, custom bases, recurrences, and matrix entries;
- built-in path presets, including several Lissajous curves and smoothly looping in-out spirals;
- transformation/matrix presets aimed at visually rich Möbius and matrix-word experiments.

Choose a view under **Built-in curation** at the top of the sidebar and click **Load** to open it at its saved input and camera position. Press **Play** in the Animation section to run its saved path.

## Bookmarks

Open **Bookmarks** or **Bookmark bundle** from the top of the sidebar. Bookmarks is your main collection for exploring saved configurations. The bundle is an independent collection for organizing, sharing, and archiving bookmarks. Both collections persist in the browser. You can switch between them in the manager, including on a narrow screen.

Use **Save current settings** in either collection. Leave the name blank to use a timestamp. Each row has a **Load** button that opens the saved view. Select one row to rename it, or use the checkboxes and **Select all** for bulk copying, moving, or deletion.

- In **Bookmarks**, use **Copy to bundle** to gather configurations for export.
- In **Bookmark bundle**, use **Copy to bookmarks** to keep the source entries, or **Move to bookmarks** to remove them from the bundle after the destination has a copy.
- Copies are independent snapshots. Transfers and file imports skip a bookmark when the name and all saved settings already match. If the name matches and the settings differ, the app tries suffixes starting with ` (2)`.

### Import and export

Open **Bookmark bundle** to use **Append to bundle from file…** or **Replace bundle from file…**. The app validates the entire file before changing the bundle. Replacing a populated bundle and choosing **Clear bundle** both require confirmation. To recover bookmarks from an archive, append the file to the bundle, select the entries, and copy or move them to Bookmarks.

**Export bundle to file…** downloads the entire bundle. With an empty bundle, the button becomes **Export bookmarks to file…** and downloads the entire primary collection. Both actions produce the same versioned JSON format with a `.f3x` extension and leave both collections as they were. The editable bundle lives in the browser independently of the downloaded or imported file.

The JSON file contains a `format` of `"f3x-bookmarks"`, a file `version` of `1`, and a `bookmarks` array. Each entry contains a `name` and its saved `settings`. The same array supports empty, single-bookmark, and multi-bookmark files. The settings retain their original representation, including configurations created in older versions of the explorer.

### Older bookmarks and links

Bookmarks already in browser storage appear under **Bookmarks**. Older addresses that include `#pve=…` contain a snapshot of an entire collection. Open one in the updated app to merge its entries into Bookmarks, then choose a recovered entry and click **Load** to display it. The app removes the bookmark fragment from the open address after the browser saves the recovered entries. New saves use browser storage, and the file actions provide a portable backup.

## Voronoi visualization

Voronoi mode treats the currently rendered complex outputs as sites and partitions the visible output plane according to the nearest rendered site. It is intended as a geometric reinterpretation of the same finite family rather than as a separate generator. Sampling therefore matters: a Voronoi diagram made from a subset is the diagram of that subset.

The mode can independently show or hide the sites, cell fills, and cell walls. Cell colors can inherit the ordinary point-color mapping, use deterministic site-identity colors, use output geometry such as angle or radius, or use a proximity-aware palette that attempts to give neighboring cells visibly different colors. Wall rendering has separate thickness, opacity, and color strategies, including fixed colors, alternating colors, automatic contrast, and colors derived from the adjoining cells.

The cell field is produced in screen space so it follows the current camera and is suitable for animation. The general family evaluator still determines the site locations; the Voronoi rasterization is a downstream visualization step. PNG export preserves the current Voronoi raster; custom export dimensions scale that raster rather than recomputing a new Voronoi field at the export resolution.

## Default example

The shipped default is a visually interesting rational-function family:

- independent polynomial pairs `(P, Q)`;
- coefficients in `{-1, +1}`;
- degrees up to 5;
- triangular-number exponents `z^(k(k+1)/2)`;
- output `P(z)/Q(z)`;
- word-symbol-change coloring;
- Lissajous 3:4 input-path animation;
- a 15,876-member fixed subset, which in this default happens to be the entire family.

The path itself is hidden by default while the input trail remains visible.

## Precision and performance

Points mode uses **batched WebGL2 drawing** across the general evaluators. Möbius compositions, rational functions, and linear combinations have cached double-precision evaluation:

- **Möbius words:** decode the selected words once and build a prefix tree. Each frame evaluates the matrix alphabet once and each distinct word prefix once, sharing intermediate results across descendants. This supports constant and `z`-dependent matrix entries, adjacency constraints, exact/up-to lengths, and sampled families with BigInt identifiers. An intermediate pole still invalidates the word and its descendants.
- **Independent P/Q pairs:** decode each distinct polynomial once, store shared references, and evaluate each used polynomial once per frame. The default 15,876 pairs contain just 126 distinct polynomials. Triangular powers and other basis values are shared across those evaluations. Ordinary powers retain Horner evaluation.
- **Other rational and linear families:** cache coefficient arrays and share basis values across the selected family. Other evaluators also benefit from cached point colors and GPU drawing.
- **Initial preparation:** compute only the statistics required by the selected coloring. Independent P/Q families share decoded coefficient arrays across all pairs, avoiding repeated polynomial decoding during selection preparation.
- **Stable frames:** retain the family, selected-word structure, colors, and typed work buffers across animation frames. Camera and appearance changes reuse evaluated values when `z` is unchanged. Mathematical settings rebuild the relevant caches; changing a preview or fixed-subset budget immediately updates the selection.
- **GPU resources:** upload a packed buffer of visible point positions and colors, then draw it in one batch per chunk. Density and Voronoi render targets are allocated only when needed.

`Auto: GPU drawing / fast evaluation` also permits the existing f32 GPU evaluator for supported ordinary polynomial families. `f64 evaluation + GPU drawing` keeps mathematical evaluation in JavaScript double precision while still using the GPU to draw Points. In the general Points path, output transforms and camera projection happen in double precision before screen coordinates are converted to f32. Colors and rasterization use GPU precision. Circular GPU point edges can differ slightly from Canvas 2D rasterization. If WebGL2 is unavailable, cached evaluation still works and Points fall back to Canvas 2D; unusually large points exceeding the GPU's supported size also use that fallback.

For smooth animation, use **Fixed Sample Subset** or **Realtime Preview**, then increase the corresponding point budget. The HUD reports main-thread frame work in milliseconds for directly rendered animation frames; it measures JavaScript preparation, any CPU evaluation and projection, and GPU draw submission. GPU evaluation and rasterization run asynchronously, so this timing does not measure GPU completion or displayed FPS. At a 30 FPS target the whole frame has about 33 ms, so leave room for browser drawing and compositing. The first frame after changing a family, subset, or coloring may take longer while caches are built. Very large initial selections can briefly block the UI; retained caches also trade memory for speed. Sampling remains important because family sizes grow exponentially.

The **Master render limit** caps every normal render: parameter changes, moving hover and drag previews, idle refinement, degree sweeps, and all path-animation modes. It offers All, powers of ten from 10,000 through 100,000,000, and Custom. Moving, realtime-preview, and fixed-subset budgets can further reduce their selections. Changing the master limit immediately rebuilds the active selection. Complete Each Frame completes the selection allowed by the master limit. Mathematical settings rebuild the evaluation plans.

**Render all (bypass limit)** is the sole full-family override. It stops animation and pending interaction callbacks, resets Resume to Pause, and renders the current input without changing the master limit. The render uses the same cached evaluation and GPU drawing as normal Points frames. Cooperative tasks adjust batch sizes from measured preparation and drawing costs, with a bounded pipeline of asynchronous GPU completion checks providing backpressure; they yield to input without waiting for a display refresh after every batch. Pause/Resume, Clear, or starting another render can interrupt a long run. Full rendering reuses exhaustive selections already prepared by normal rendering, and selection views share evaluation and color buffers. Prepared point projections and resident GPU uploads are reused when the input, camera, transform, and coloring are unchanged. Warmed incremental projections can be assembled cooperatively into one reusable full-frame draw. Selection and evaluation caches from the latest run are reused by subsequent runs with the same family and seed. Density presents once per work turn; Voronoi collects sites first and builds its final colors cooperatively. Optional automatic fitting is also prepared incrementally before drawing. Individual evaluations and browser drawing calls are indivisible, so an unusually expensive operation can exceed the work-time target.

Direct Points frames retain their selections and complete each frame before updating the HUD, with refresh rate decreasing as work grows. Their HUD reports main-thread frame work. Progressive renders report main-thread work and elapsed time through final draw submission, including yields and any pipeline backpressure; neither timing waits for the final GPU draw to finish. The app remains a self-contained HTML file: no server, worker files, or external dependencies are required.

Density rendering keeps its existing evaluation path. Voronoi mode evaluates sites on the CPU and performs its screen-space nearest-site stage on the GPU when WebGL2 floating-point render targets are available.


### Hover settling and drag release

In Points mode, stopping a hover or releasing the input refines the seeded preview up to the Master render limit. The moving selection is already capped by that limit, so completion preserves its points and appends only missing members in one direct batch. If the moving budget reaches the master limit, settling reuses the existing raster and evaluation caches.

The remaining selection retains its IDs and evaluation plan between gestures. Choosing **Use preview** in the large-render warning keeps the moving subset and leaves the master limit unchanged. Completion cancels any pending preview callback so it cannot replace the final render. As with direct animation frames, initial preparation can block input while a large selection's plan is built; retained plans trade memory for faster subsequent renders. Optional automatic fitting uses already evaluated Points values and redraws them at the fitted camera.

To keep exactly the moving subset after a hover, select **Hover behavior → Fixed subset only**. Density and Voronoi use their existing normal-render completion path.

### Browser regression checks

With Node.js, Playwright, and its Chromium browser installed, run `node tests/rendering.cjs`. `F3X_PLAYWRIGHT` can select an existing Playwright module, and `F3X_BROWSER` can select an installed Chromium-compatible browser executable. The checks cover the master cap across interaction, animation, and render styles; exact full-family coverage; Pause/Resume and reset; cancellation; automatic fitting; BigInt families; degree sweeps; timer progress during a long render; warmed projection reuse without decoding; and exact raster parity after input, camera, transform, and coloring changes, including shader ranges and Canvas fallback.

Run `node tests/bookmarks.cjs` with the same setup to check both collections, legacy recovery, file round trips, conflict handling, destructive-action confirmation, and mobile selection.

### Validation and measured frame costs

In headless Chromium at a 950×800 output size with software WebGL, the optimized Points path produced these measurements. Warm figures are medians of seven changing-input frames and include CPU evaluation, projection, clearing, HUD updates, and draw submission; they exclude the input overlay and are not displayed-FPS measurements. Hardware GPU results and browser scheduling will differ.

| Family | Members | First frame, including preparation | Warm main-thread frame work |
| --- | ---: | ---: | ---: |
| Default triangular-basis rational pairs | 15,876 | 127 ms | 2.8 ms |
| Four-symbol z-dependent Möbius words, up to D=7 | 21,845 | 114 ms | 6.6 ms |
| Same, up to D=8 | 87,381 | 437 ms | 11.6 ms |
| Same, up to D=9 | 349,525 | 1,677 ms | 43.0 ms |

Numerical regression checks compared 15,972 outputs across 54 configurations with the original descriptor evaluator, with no observed numerical differences. Coverage included all matrix presets, constrained words, exact and up-to lengths, the empty word, intermediate poles, BigInt samples, and rational functions from six generators over five bases. Hover-settle regression checks verified zero draw/clear/decode calls when the preview already met the final target (87,381 points; about 0.4 ms completion), append-only completion without duplicate IDs, cached completion on repeated gestures, cancellation by new movement, smaller targets, and fitting without decoding. Browser checks also covered Points/density/Voronoi switching, ordinary polynomial GPU evaluation, matrix eigenvalue pairs, budget changes, cache invalidation, Canvas fallback, and composite snapshots.

Complete-frame regression checks additionally verified mode switching from an exhaustive preview without decoding, exact once-only coverage of all 1,398,101 members of the four-symbol Möbius family up to D=10, persistent batch identities, cancellation into a 200-member fixed subset, and pause/resume with no decoding. In the same headless software-WebGL setup, this large complete family took about 5.5 seconds to prepare initially and 0.2 seconds per warmed complete frame (about 171 ms active CPU work). Switching from an exhaustive 21,845-member preview took about 3 ms. These timings illustrate preparation versus reuse, not a hardware FPS guarantee.

## Expression language

Custom expressions use complex arithmetic and familiar mathematical names such as `sin`, `cos`, `exp`, `log`, `sqrt`, `abs`, `arg`, and `conj`. The language recognizes constants such as `i`, `pi` / `π`, `tau` / `τ`, and `e`, plus context-specific variables such as `z`, `t`, `k`, `N`, `w`, `a`, and `x`.

The parser is intentionally limited to mathematical expressions rather than arbitrary JavaScript.

## Scope and philosophy

The app is meant to make it cheap to ask questions such as:

- What changes when the coefficient set changes?
- What changes when the same combinatorial family is evaluated in a different basis?
- Which restrictions create qualitatively new geometry rather than another familiar affine-IFS pattern?
- How does a cloud deform as the complex input moves along a path?
- Which combinatorial statistics make useful visual color coordinates?
- Which constructions produce visually distinctive families worth studying more deeply?

The emphasis is on **exploration of families**, especially combinations of discrete combinatorial rules with complex-valued evaluation.

## Running the app

Open the HTML file directly in a modern desktop browser. The app is self-contained and does not require a server or external JavaScript dependencies.
