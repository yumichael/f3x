Give me a single html file app to visualize the output values of all polynomials up to a certain degree with coefficients in a given alphabet, evaluated at a complex valued input the user chooses. I envision the UI to be something like this:

- User can drag the input point around the complex plane screen.
- Either as the user drags the point or only when the user has released pressing on the point, the polynomial values should fill the visible window; we have a checkbox UI element for deciding whether to render as the user drags or only when the input point is released.
- The polynomial values should be render in random order in order for the visual to approximate the real result fast, but it's sampling randomly without replacement, so eventually all the polynomial values get drawn and then it stops.
- The user should be able to change the size and color of the UI element displaying the input point.
- The user should be able to change the size, opacity, and color of the plotted polynomial value points.
- The user should be able to zoom in and out for the display window.
- The user should be able to choose the orientation of the real and imaginary axes. This is because I prefer the vertical axis to be real instead of the usual. Let the user choose any of the four directions for the positive real and any of the remaining two directions for the positive imaginary.

---

Ok, go with what you said. Except I do want the input and the output points to be in the same window, or at least the option for that. And if it's not clear, the exactly degree D and degree up to D should be a selection UI element. I want all of your suggested additional features. Is adding a warning before rendering if the user selected a degree or alphabet that would result in too many points being calculated that could lead to the system being slow a good addition? At least, we should have a progress bar and a display of the number of already calculated/rendered points compared to the total number of points. Also, I want to support having the user give a function of `t` using as many standard math notations as possible that traces out a path of the input. The user can select how many points to sample. I'm not sure though if I should support something like `np.linspace(0, 1, n, endpoint=False)` or just have `t` range over `range(n)` and provide `n` as a letter in the formula. And also give the option to loop the function trace. Discuss with me on my proposals.

---

Add the third mode, fixed sample subset. Also include the constant `tau` in the function expression language. Ok, include **all** the features I've asked for and give me a prompt to implement this.

---

Create a polished, responsive, single-file HTML application for interactively visualizing the values of finite-alphabet polynomials evaluated at a user-selected complex number.

The result must be one self-contained `.html` file that works locally in a modern desktop browser without a server and without network access or external dependencies.

The application is intended primarily as an exploratory generative-art tool, so prioritize:

- fast visual feedback,
- smooth interaction,
- progressive rendering,
- the ability to explore very large finite polynomial families,
- attractive output,
- reproducibility when desired.

Use efficient browser techniques such as WebGL2 where useful, Web Workers created from inline/Blob scripts, chunked processing, and `requestAnimationFrame` so that long computations do not freeze the UI.

# 1. Mathematical object

Given:

- a finite coefficient alphabet \(A\subset\mathbb C\),
- a degree \(D\),
- a complex input \(z\),

visualize

\[ p(z)=a_0+a_1z+\cdots+a_dz^d \]

for all allowed polynomials \(p\).

Provide a visible degree-mode selection UI:

- **Exactly D**
- **Up to D**

This should be a prominent segmented control or similar selection element, not a hidden setting.

## Exactly D

Include every polynomial of degree exactly \(D\):

\[ p(x)=a_0+a_1x+\cdots+a_Dx^D, \]

with coefficients from the alphabet and \(a_D\ne0\).

The zero polynomial is never included in this mode.

## Up to D

Include every distinct polynomial whose degree is at most \(D\).

Represent polynomials canonically so that leading zero coefficients do not cause duplicates. For example,

\[ 1+x \]

must not also be counted as

\[ 1+x+0x^2 \]

or any other padded representation.

If zero is in the alphabet, include the zero polynomial exactly once.

Different distinct polynomials that happen to evaluate to exactly the same value at the current \(z\) must still contribute separately to the visualization. Do not deduplicate output values.

Compute and display the exact number of allowed polynomials before rendering begins.

Use integer arithmetic capable of representing very large counts, such as JavaScript `BigInt`, where necessary.

# 2. Coefficient alphabet

Allow the user to enter a custom finite alphabet.

Examples:

- `-1, 1`
- `-1, 0, 1`
- `0, 1`
- `1, i, -1, -i`
- `1+i, 1-i, -1+i, -1-i`

Provide built-in presets including at least:

- `{−1, +1}`
- `{0, 1}`
- `{−1, 0, +1}`
- roots of unity of orders 3, 4, 5, 6, 7, and 8.

Use the same mathematical expression parser described later for alphabet entries where practical, so entries such as these work:

- `exp(i*pi/3)`
- `sqrt(2)/2 + i*sqrt(2)/2`
- `exp(i*tau/5)`

Validate the alphabet and give clear inline errors.

# 3. Visualization layouts

Provide three main layout modes:

## Combined

The input point \(z\) and all plotted polynomial values \(p(z)\) appear in the same complex-plane viewport.

Make this the default mode.

The input point must remain visually distinguishable from the output cloud.

Because they share the same mathematical plane, pan and zoom affect both together.

## Split

Show two complex planes side by side:

- input plane containing \(z\),
- output plane containing the values \(p(z)\).

Allow independent pan and zoom for the two planes.

## Output only

Show only the output visualization, intended especially for art/presentation mode.

# 4. Input point

The complex input \(z\) must be represented by a draggable point.

The user can:

- drag it freely,
- change its size,
- change its fill color,
- optionally change its outline color,
- optionally display a crosshair,
- enter its real and imaginary coordinates numerically,
- see a live coordinate readout.

Support keyboard movement:

- arrow keys move the point,
- a modifier such as Shift gives finer movement,
- another modifier may give larger steps.

# 5. Render while dragging

Provide a checkbox:

**Render while dragging**

When disabled:

- moving the input point should update its displayed position,
- do not recompute the output while the pointer is held down,
- when the pointer is released, cancel any stale render, clear/restart the output, and begin rendering for the new \(z\).

When enabled:

- while dragging, continuously provide a fast approximate preview,
- stale work must be cancelled as soon as \(z\) changes,
- do not attempt to exhaustively finish every intermediate position,
- when dragging ends, discard/restart the transient preview and begin the normal complete progressive traversal for the final \(z\), unless a preview-budget mode is explicitly active.

# 6. Progressive randomized rendering

Polynomial values should appear progressively rather than waiting for the complete set.

Traverse the finite polynomial family in a pseudorandom order without replacement.

Goals:

- early partial images should visually approximate the final density,
- no polynomial should be repeated during an exhaustive render,
- eventually every polynomial should have been processed exactly once,
- after all values are processed, rendering stops.

Provide a user-controlled random seed.

Using the same:

- alphabet,
- degree,
- degree mode,
- input \(z\),
- seed,

should produce the same progressive traversal order.

Do not require materializing and shuffling every coefficient tuple when the space is large.

Use a memory-efficient pseudorandom permutation of polynomial indices when practical. It is acceptable to use a normal shuffled index array for small families, but large families should use an approach that avoids \(O(N)\) permutation storage, such as a bijective integer permutation over an enclosing domain with cycle-walking/rejection or another sound deterministic permutation technique.

Map each enumerated index deterministically to its canonical coefficient sequence.

Precompute powers of \(z\), or otherwise evaluate efficiently.

# 7. Render progress

Always display:

- exact total number of allowed polynomials,
- number already processed,
- percentage complete,
- progress bar,
- current processing/render rate,
- elapsed time,
- estimated remaining time once enough information exists to estimate it.

Example:

`1,010,372 / 1,594,323`

and a corresponding progress bar.

For non-exhaustive preview/sample modes, clearly say that the render is sampled rather than complete.

Provide:

- Pause
- Resume
- Restart
- Cancel/Clear

controls.

# 8. Large-workload warning

Before starting a computationally large render, show a warning.

Base the warning on the actual prospective workload rather than degree alone.

Take into account at least:

- alphabet size,
- degree,
- Exactly D vs Up to D,
- number of resulting polynomials,
- path sample count when performing a path animation,
- whether every path frame will be completed.

The warning should state the actual counts.

Example:

**Large render**

`18,874,368 polynomial values per complete frame.`

`240 path samples would require up to 4.53 billion polynomial evaluations in Complete Each Frame mode.`

Recommend a preview or fixed-subset mode when appropriate.

The warning must be overridable with a clear **Render anyway** action.

Do not permanently prohibit large computations.

Put warning thresholds in clearly named constants in the code so they can easily be adjusted.

Also display the prospective polynomial count in the normal UI even when no warning is triggered.

# 9. Point rendering controls

For ordinary point rendering, allow the user to control:

- point size in screen pixels,
- opacity,
- point color.

Point size should remain visually constant as the user zooms.

Provide single-color rendering plus optional coloring modes described later.

# 10. Density rendering

Provide at least two output rendering styles:

- **Points**
- **Density**

Density rendering should accumulate contributions into screen/image pixels rather than merely drawing large numbers of overlapping alpha-blended circles.

Provide tone-mapping options:

- linear,
- square root,
- logarithmic.

Provide useful controls for density exposure/normalization.

The density image should make high-density and low-density structure visible even when millions of polynomial values overlap.

# 11. Coloring modes

Provide:

## Single color

User selects one color.

## Color by degree

Useful particularly in Up to D mode.

Provide an attractive continuous or discrete palette.

## Color by coefficient property

Allow coloring by at least:

- leading coefficient,
- constant coefficient,
- coefficient sum,
- number of nonzero coefficients.

Where a property is complex-valued, choose a sensible mapping and document it briefly in the UI tooltip/help.

Allow the user to return easily to single-color rendering.

# 12. Pan, zoom, fit, and camera controls

Support smooth mouse/trackpad pan and zoom.

Provide:

- **Fit cloud** / Auto-fit output,
- Reset view,
- optional continuous Auto-fit,
- **Lock output camera**.

Locking the output camera means that moving \(z\) or changing frames does not automatically alter the output viewport.

This is important for seeing the actual deformation of the cloud rather than having camera rescaling hide it.

In Combined mode, the shared camera governs both the input point and output values.

# 13. Complex-plane axis orientation

Allow complete control over screen orientation of the real and imaginary axes.

For each independent complex-plane viewport:

- choose any of the four cardinal screen directions as positive real:
  - up,
  - down,
  - left,
  - right;
- choose either of the two perpendicular directions as positive imaginary.

This is purely a display-coordinate transformation.

It must never change the mathematical value of \(z\) or \(p(z)\).

Provide convenience presets such as:

- Standard: `+Re right, +Im up`
- Real up
- Real down
- Real left

My preferred orientation is positive real upward, so make that easy to select.

Show axes/ticks optionally and allow them to be hidden for artwork.

# 14. Output transformations

Allow the plotted output to optionally be transformed before display.

Include at least:

- \(p(z)\)
- \(1/p(z)\)
- \(\log p(z)\), using the principal complex logarithm
- \(p(z)/|p(z)|\)

Handle singular/undefined cases robustly:

- do not crash,
- skip or specially count undefined outputs,
- report how many were omitted.

These transformations affect only the output visualization, not the underlying polynomial enumeration.

# 15. Degree sweep

Provide an animated degree-sweep mode.

Allow the user to animate:

\[ D=0,1,2,\ldots,D\_{\max}. \]

Provide both:

- **Current degree only**
- **Cumulative through current degree**

Allow:

- play,
- pause,
- loop,
- speed control,
- frame stepping.

This should make it possible to watch the output structure emerge as polynomial degree increases.

# 16. Path-function animation for the input

Allow the user to define a complex-valued function

\[ z(t) \]

that traces a path for the input point.

Provide controls:

- expression for `z(t)`,
- start value of `t`,
- end value of `t`,
- number of samples `N`,
- Include endpoint checkbox,
- Loop checkbox,
- playback speed,
- Play/Pause,
- previous/next frame,
- restart.

Do not make users specify sampling using something like `np.linspace(...)`.

Keep the path definition and path sampling separate.

Default to:

- `t` from `0` to `1`,
- endpoint excluded,
- a reasonable sample count.

Endpoint-excluded sampling is especially useful for looping closed paths so the first and last frame are not duplicates.

# 17. Path expression language

Implement a safe mathematical expression language.

Do not execute arbitrary JavaScript from the expression field.

Expose these variables/constants:

- `t` — current continuous path parameter,
- `k` — current integer sample index,
- `N` — total number of path samples,
- `i` — imaginary unit,
- `pi` and `π` — \(\pi\),
- `tau` and `τ` — \(2\pi\),
- `e` — Euler's constant.

Support at least these functions:

- `sin`
- `cos`
- `tan`
- `asin` / `arcsin`
- `acos` / `arccos`
- `atan` / `arctan`
- `sinh`
- `cosh`
- `tanh`
- `exp`
- `log`
- `sqrt`
- `abs`
- `re`
- `im`
- `arg`
- `conj`

Support complex arithmetic.

Accept both `^` and `**` for exponentiation.

Support ordinary programmer notation such as:

`0.8 * exp(i * tau * t)`

but also accept as much familiar mathematical notation as is practical, including implicit multiplication in common cases such as:

- `2cos(3t)`
- `3i`
- `i sin(t)`
- `2(1+i)`
- `(1+i)(1-i)`

Examples that should work:

`0.8 exp(i tau t)`

`0.6 cos(3 tau t) + 0.8i sin(5 tau t)`

`0.5 exp(i tau k/N)`

`(0.8 + 0.15 cos(7 tau t)) exp(i tau t)`

Show clear parser errors inline without destroying the current valid visualization.

# 18. Path visualization

Allow the path itself to be visible on the input plane.

Provide toggles for:

- show full path curve,
- show current input point,
- show a trail of recent input positions.

Allow trail length and opacity to be adjusted.

In Combined mode, the path can be shown together with the polynomial-value cloud.

# 19. Three path-rendering modes

Provide three explicit rendering modes for path animation.

## A. Realtime Preview

Prioritize smooth animation.

Each path frame receives only a bounded computation budget, controlled by either:

- maximum number of polynomial samples per frame,
- or an approximate time budget.

Randomly sample enough polynomials to produce a useful approximation.

Clearly indicate that the frame is a preview and not exhaustive.

## B. Complete Each Frame

For each path sample:

1. process the complete allowed polynomial family,
2. finish the frame,
3. only then advance to the next path sample.

Show frame rendering progress.

This may be slow but should produce complete frames.

## C. Fixed Sample Subset

Choose a random subset of polynomial identities once and reuse that exact subset at every path sample.

Provide a user setting for subset size.

Use the current random seed to determine the subset.

This mode is intended to produce visually smooth morphing because each displayed point corresponds to the same polynomial as \(z(t)\) changes.

If the requested subset size is at least the total polynomial count, simply use the full polynomial set.

Show:

- subset size,
- total family size,
- current path frame.

This mode should be suitable for smooth real-time animation.

# 20. Preview point budget

Outside path animation, also provide a general preview/sample mode.

Allow the user to say, for example:

- render all,
- sample 10,000,
- sample 100,000,
- sample 1,000,000,
- custom sample count.

Sampling should be without replacement whenever the requested sample size is no greater than the finite family size.

Clearly distinguish sampled renders from exhaustive renders.

# 21. Degree animation versus path animation

Provide a clear top-level mode selector such as:

- Static input
- Path animation
- Degree sweep

Do not make the UI confusing by accidentally running unrelated animation systems simultaneously.

Preserve settings when switching modes.

# 22. Bookmarks

Allow the user to bookmark interesting states.

A bookmark should store at least:

- \(z\),
- alphabet,
- degree,
- degree mode,
- output transformation,
- rendering style,
- camera position/zoom,
- axis orientation,
- relevant color settings.

Allow bookmarks to be:

- named,
- recalled,
- deleted.

Use browser local storage so they survive page reloads.

# 23. Side-by-side / pinned comparison

Allow the user to pin the current state as a comparison.

Then permit comparing it with the live state using:

- side-by-side output views,
- or overlay when mathematically meaningful.

The live side can then change:

- \(z\),
- alphabet,
- degree,
- rendering settings.

Provide a clear **Unpin comparison** action.

# 24. Random seed and reproducibility

Expose a seed field.

The seed should determine:

- progressive random traversal,
- preview sampling,
- fixed sample subset.

Provide a button to generate a new random seed.

Where practical, the same state and seed should reproduce the same sampled polynomial identities and progressive order.

# 25. High-resolution image export

Provide screenshot/export support.

Allow exporting the visualization as PNG at:

- current viewport resolution,
- a user-specified width and height,
- common presets such as 1920×1080 and 3840×2160.

The export should rerender at the requested resolution rather than merely scaling a low-resolution screenshot where practical.

Provide options for:

- include axes,
- include input point,
- include path,
- transparent or solid background.

# 26. Presentation / art mode

Provide a button or keyboard shortcut to hide all UI.

In presentation mode show only the visualization.

Allow UI to be restored easily with Escape or another obvious shortcut.

# 27. Styling

Use a clean, modern, unobtrusive interface suitable for generative-art exploration.

Prefer a dark neutral default background, but allow background color customization.

Controls should be organized into sensible collapsible sections rather than one enormous undifferentiated form.

Suggested sections:

- Polynomial
- Input
- Rendering
- Camera / Axes
- Animation
- Appearance
- Export
- Bookmarks / Compare

The visualization should occupy most of the window.

# 28. Performance architecture

The application should remain responsive even while processing large polynomial families.

Use:

- chunked computation,
- cancellation tokens/generation IDs so stale renders stop immediately,
- Web Workers where useful,
- WebGL2 or another efficient GPU-backed approach for large point clouds/density rendering,
- typed arrays where appropriate,
- minimal garbage allocation in hot loops.

Do not create one DOM element per plotted point.

For a fixed \(z\), evaluate polynomial values efficiently using precomputed powers of \(z\) or an equivalent recurrence.

For path animation with Fixed Sample Subset, preserve polynomial identities and avoid repeatedly reconstructing unnecessary coefficient objects.

Do not allocate all output values when streaming them directly into a render buffer or density accumulator is sufficient.

# 29. Auto-fit behavior

Provide:

- Fit Cloud button,
- optional Auto-fit toggle.

Auto-fit should use a robust range estimate when appropriate so a tiny number of extreme points do not make the main structure invisible.

However, allow a mode that includes every finite point exactly.

When output-camera lock is enabled, automatic fitting must not override the user's camera.

# 30. Interaction details

When any parameter that changes the mathematical output changes:

- alphabet,
- degree,
- degree mode,
- \(z\),
- output transformation,

cancel stale work immediately.

Do not allow an old worker result to paint into a newer visualization.

Changes that affect appearance only, such as point color or axis visibility, should not unnecessarily recompute polynomial values.

# 31. Status and errors

Provide a compact status area showing useful information such as:

- current \(z\),
- alphabet size,
- polynomial count,
- render mode,
- processed count,
- rate,
- elapsed time,
- path frame if applicable,
- omitted invalid transformed values if applicable.

Errors should be clear and non-destructive.

Invalid expression input should not erase the last successfully rendered state until the new expression becomes valid.

# 32. Initial state

On first load, choose a visually interesting but computationally modest default.

For example:

- alphabet `{−1, +1}`,
- moderate degree,
- Combined view,
- positive real axis upward,
- positive imaginary axis to the right or another valid perpendicular direction,
- point rendering or a visually pleasant density rendering,
- an input \(z\) inside the unit disk that produces a nontrivial output cloud.

Make the initial state render quickly.

# 33. Code quality

Although everything must be contained in one HTML file, organize the JavaScript internally into clear logical sections/classes/modules for:

- complex arithmetic,
- expression parsing,
- polynomial family/index mapping,
- randomized traversal,
- worker computation,
- rendering,
- camera transforms,
- path animation,
- UI state,
- persistence/export.

Comment the non-obvious algorithms, especially:

- canonical polynomial enumeration,
- count computation,
- memory-efficient random permutation,
- expression parsing,
- cancellation of stale work,
- density rendering.

Do not leave placeholder buttons or unimplemented UI.

Deliver a fully working single HTML file.

# Addendum

Optimize performance, with the following quoted text as a guide, but not as a request (use your judgement on whether it will help with performance or not):

> Use WebGPU as the preferred high-performance backend when available. Polynomial evaluation, output transformations, point positioning, coloring, and density rendering should remain on the GPU wherever practical. For each polynomial, use a compute shader or GPU shader invocation to evaluate \(p(z)\) using complex Horner evaluation. Avoid GPU-to-CPU readback of polynomial values when the values are needed only for visualization.
>
> For Fixed Sample Subset mode, upload or encode the chosen polynomial identities once and reuse them entirely on the GPU as \(z\) changes, so path animation requires changing only the current \(z\) and dispatching evaluation/render passes.
>
> Provide a fallback backend when WebGPU is unavailable, preferably WebGL2 for GPU rendering/evaluation where practical and a Web Worker CPU implementation otherwise. Detect capabilities at startup and show the active backend in the status/debug information.
>
> Benchmark/design around GPU-resident fixed-subset animation

Also, you can use float32 when using GPU, but make sure to also include a float64 option (even if that's CPU only) so the user can verify the float32 option gets more-or-less the correct result visually.

Furthermore, do the following:

- Add an option for the user to be able to mouse over without clicking and count as moving the input. This mode always renders while the input moves.
- Add an option to disable displaying the input circle.
- For the axes, include an option to draw the unit circle.
- The `+Re` and `+Im` should probably move with the axes.
- Default to not autofit and lock output camera.
- I think there's a bug in the path animation: the trail doesn't follow the input node.
- Complete each frame option gives me "573,956,280 polynomial evaluations are requested." even though the family size is only 1,594,323.
- When animating, changing some menu items causes a stuck loop of the menu showing up and disappearing and the UI becomes locked unless I go to another window and come back.
- Add more preset animation paths.
- Think of more coloring options. For example, positive real component coefficients count, negative real component coefficients count, positive imaginary component coefficients count, negative imaginary component coefficients count, coefficient sum real component (the real line forms a gradient), coefficient sum imaginary component (the imaginary line forms a gradient).

---

Some bugs:

- The color selector covers the prompt text for it.
- The sampled progress bar text is glitchy; it seems to be overlayed on top of some other text.
- The save/load doesn't seem to work; after I save and reload the page, I cannot get back the saved parameterization state.

---

Ok well the results are not trivial, but it's just like transformations of a fairly household fractal, like variants of the dragon fractal. Now I'm interested in other polynomial sets, or even general function sets. Can you help me brain storm what other set families I can try?

---

- Möbius-function alphabets \[ w\mapsto\frac{aw+b}{cw+d}. \]
- Nonlinear composition alphabets \[ w\mapsto w^2+c_j. \]
- Restricted sums with non-geometric exponents \[ \sum a_k z^{k^2}, \quad \sum a_kz^{p_k}. \]
- Finite continued fractions \[ a_0+\frac1{a_1+\frac1{\cdots}}. \]

---

Ok, let's go with everything you said that can be naturally placed into a generalized version of the current HTML app I have. Can we also easily include:

- sparse polynomial families
- product families
- rational function families
- matrix products then observe a scalar
- permutations
- integer partitions
- also my original idea, allow coefficients to be either only nonnegative or both negative and nonnegative integers, but have them sum to a specific integer, or have their sum be constrained in an absolute range. Or use their sum of absolute values.

? Don't generate code, just discuss with me for now.

---

My favorite settings are:

- Generator = Independent polynomial pairs (`P`, `Q`)
- Coefficient alphabet = `{-1, 1}`
- Degree = 5
- Up to `D`
- Sequence constraint = Any adjacent coefficients
- Evaluation rule = Rational function `P/Q`
- Basis / exponent family = `z^(k(k+1)/2)`
- Output transform = `F(z)`
- Hover moves input (no click)
- Show input point
- Slightly smaller than default input size
- No crosshair
- Color by = Word symbol changes
- Show axes/ticks
- Draw unit circle
- Animation mode = Path animation
- Path preset = Lissajous 3:4
- Samples N = 960
- FPS = 30
- Render mode = Fixed sample subset
- Preview budget = 15876
- Fixed subset = 15876
- Do not show path
- Show trail

Other settings are as default. Make these settings the new default.

The bookmarks are only named by time within a day. Please also add the date to the bookmark naming.

Diagnose why Fixed Sample Subset and Realtime Preview both run smoother and faster than Complete Each Frame even though the Preview budget and Fixed subset are equal to the family size in the new default settings.

Mobius-map composition and Matrix-product observation don't work: they just take me back to Linear combination / generalized polynomial.

For Hover moves input (no mouse click), I think both the first and second version have their merits. Allow option to switch between them: one is that on mouse move the render budget is smaller (on a fixed subset order, hopefully), but once the mouse stays still everything else fully renders; the other is that even if the mouse stays still the render budget is a fixed subset. Also expose the render budget while moving amount for user to change instead of locking it.

Add performance improvements as you have identified. Namely, that's, changing the integer ID encoding so you can do Horner's rule on GPU. And cleaning up the code. Regarding the three ID caching behaviors (regenerate IDs every frame, cache IDs in JS, or "best GPU design"), that seems more difficult to judge. The current performance seems comparable between the two versions, so I would say keep it simple but don't leave definitive performance gains on the table.

Generate a new version of the HTML app according to my feedback. Also generate a companion Markdown file intended to be read by a human or by an AI agent who has never seen our chat conversation who wants to understand what the app is for. Keep the Markdown doc high level, focusing on intent and scope, while letting technical design speak for itself inside the code.

---

I found only these Transformation / matrix words settings resulted in interesting results:

```
Mobius: Complex rotations mixed with inversion
1, 1, 1, 0
-1, 1, 1, 0
i, 1, 1, 0
-i, 1, 1, 0

Mobius: Four affine maps with rotational symmetry
- Doesn't move much but is an interesting enough static pattern
0.55i, 1, 0, 1
0.55i, -1, 0, 1
0.55i, i, 0, 1
0.55i, -i, 0, 1

Mobius: `z` and conjugate-like rotational roles
z, 1, 1, 0
z, -1, 1, 0

Mobius: Four-way `z`-dependent continued-fraction system
z, 1, 1, 0
-z, 1, 1, 0
i*z, 1, 1, 0
-i*z, 1, 1, 0
```

Can you add these as presets? And think of more presets, not the ones you gave that I excluded, because those ones had too trivial results (points too concentrated probably; I couldn't see much structure), but more along these examples' lines.

Also can you add more animation path presets? For example, more Lissajous curves. I mainly want more options for traversing all areas within and/or around the unit circle. Also include one or more (going around the center different counts) spiral paths that spiral out but then spirals back in to smoothly loop and repeat.

---

Can you make the default input size slightly smaller.

Also, can you add more render modes? Like, for example, I want to see Voronoi diagram made from the points. Enable/disable seeing the points, walls, and coloring the cells. Multiple color settings on the walls. For cells, give more options than just have the same color as the point in it; like, somehow make adjacent cells differently colored, smartly.

Talk me through what you want to implement first.

---

Optimize this app so I can turn up the number of points to render and still run smoothly. Focus on the default Points style of render mode. My favorite selections are rational functions on triangular powers basis and certain Mobius function transformations. The rational functions run fine with a family size of around 15,000, which is basically decent, but I am really hoping for more on the Mobius functions (the setting I'm looking at now has 4 transforms in the alphabet, and I go up to word length `D=6` before it slows down) which struggles at around a family size of 20,000 at 30fps. Maybe find a way to use the GPU instead of the CPU? Or go multi-threaded? It's up to you to just make it faster in any way possible. Feel free to tighten up any other parts of the code I haven't specifically mentioned that you see could be improved.

---

The Complete Each Frame option still lags on high point count compared to the other options. Fix it. The other two options work flawlessly, gradually slowing down the frames refresh rate and therefore gracefully degrading performance as more points are added by the parameterization; Complete Each Frame should do the same. Also, not sure if related, but for Complete Each Frame, the finished message is "127.9 ms CPU frame work · 183.4 ms elapsed · 1,398,101 members" but in progress it's "Preparing complete frame", which is a much shorter message, so the box flashes in length sometimes, and also the progress bar continually flashes in this setting. I don't see why you can't just treat Complete Each Frame the same as Fixed Sample Subset but with a massive, never-reachable count.

---

I want to migrate the app in `/Users/michaelyu/gdrive/mac/art/function_explorer` to this folder, to be managed under `git`. There are two main files, the markdown doc and the html app. Initiate the git repo in `f3x`, and commit each version of the files chronologically. If there is no content change between nominally different versions, skip that commit. I want the files to have always been named as `index.html` and `README.md`. No need to inspect the contents of the files to e.g. come up with intelligent commit messages: just say "Save version of file originally named <filename>" for the commit messages. Do not delete or move the original files.

Before acting, review what you will do with me.

---

I don't like how `'` is used both for next state and for derivative.

---

~~Can you make export/import functionality? The idea is that the user will be able to export all their bookmarks into a collection file (with extension `.f3x`, although the format of the file can be anything you want), and then they can import such a file too. When they have imported such a file, there will be a view that says something like "imported settings", which the user can load from, and can also ~~

Implement a two-collection bookmark management system:

- **Bookmarks**: the user's primary collection of saved configurations.
- **Bookmark bundle**: an independently editable collection for organizing bookmarks for import, export, sharing, and archival.

Both collections persist in browser storage across sessions. The bundle is not associated with a particular external file.

Support saving current settings directly into either collection, as well as loading, renaming, and deleting bookmarks in either collection. Support multi-selection and bulk operations, including selecting all.

Use the following action terminology:

- Copy to bundle
- Copy to bookmarks
- Move to bookmarks
- Replace bundle from file…
- Append to bundle from file…
- Export bundle to file…
- Clear bundle

When the bundle is empty, change the export button's label to **Export bookmarks to file…** and export the primary bookmark collection instead. Use the same file format in both cases. Exporting does not modify either collection.

Copying creates independent snapshots. Skip incoming bookmarks with identical names and complete saved configurations, and automatically append numerical suffixes starting with ` (2)` for conflicting names. Never silently overwrite existing bookmarks during collection transfers or file imports.

Use a single versioned JSON file format but with a `.f3x` extension that accommodates any number of bookmarks. Validate files before modifying the bundle. Protect destructive replacement and clearing operations with confirmation or undo.

File imports act exclusively on the bundle. Restoration of bookmarks can be accomplished through ordinary file import and bulk transfer operations without a dedicated restoration feature.

Design a convenient collection-management interface that works well on both desktop and mobile. Keep both collections readily accessible for ordinary exploration.

Preserve existing user bookmarks and compatibility with previously saved bookmark configurations. Review the existing URL-based bookmark persistence mechanism in light of the new design, ensuring that existing data is not lost.

Add appropriate regression tests and update the documentation.

---

I particularly like the fourway galactic leaves preset. I noticed a few things about the function family.

- It starts to look like 4 separate leaves rotating in a fractal like way outside of the circle of radius 2 centered at the origin. Not super interesting, but worth seeing in an animation.
- It looks interesting in a somewhat fat area around the lines -2 to -1 and 1 to 2.
- It looks interesting in a small radius (within 0.1) around the origin.
- It looks interesting in an even smaller radius (within 0.02) around the points -i and i.

My question is, how can we support creating animation paths that visit just these interesting areas in different ways? Brainstorm ideas.
