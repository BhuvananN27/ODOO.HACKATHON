# First Light · creative research

Reviewed 19 December 2026. This is an original production using the school's assets. Page content, published case studies and technical documentation informed these notes. Browser attempts at Linear and Polestar returned text but screenshots timed out on fonts. Lando's screenshot reached only the lime loader. Ferrari F80 and Active Theory returned gates. The Awwwards daily index failed to render here, so no ranking or interaction timing is inferred.

## Six close studies

- [Bruno Simon](https://bruno-simon.com/) makes the vehicle the visitor's point of view and explicitly offers recovery, sound and quality controls. Keep one identifiable learner car from first contact to fleet recovery. Make the quick path through labelled stops as useful as the scenic one. A visitor should never have to learn driving controls to get help.
- [Virtual Car Showroom](https://www.awwwards.com/sites/virtual-car-showroom) features HDR environment transitions around a configurable product. The invariant is the silhouette. Separate the body clearcoat, dark glass and tyre response, place warm practical lights against cold steel and preserve the camera's point of interest while the learner picks a course.
- [Porsche 911 configurator](https://www.porsche.com/usa/models/911/configure/) repeats comparable variant details with a filter and routes back to a build. Give the four gears the same price and duration line, change a single subject in place and carry the choice into the form. No automatic page jump on selection.
- [Polestar 4](https://www.polestar.com/us/polestar-4/) separates interior, key numbers and configuration. Treat a stop as one decision with one dominant action. Keep enquiry and access visible in the global navigation while the supporting numbers change.
- [Linear](https://linear.app/) shows a workspace, projects and activity in a stable frame. Let alignment do the grouping. Use muted metadata, a narrow active indicator and stronger contrast for times than for labels. Filter lists locally and keep the selected resource visible next to its actions.
- [Emotion Agency production notes](https://tympanus.net/codrops/2026/12/18/emotion-agency/) describe suspending invisible worlds and avoiding rendering behind forms. The public journey can share a canvas between stops. Release it on entry to operations. Only an explicitly visible garage needs further 3D work. Stills are the baseline for constrained devices.

## Supporting references

- [Lando Norris](https://landonorris.com/) pairs a single high-chroma identity with race metadata and scroll instructions. Reserve amber for decisions and position. Skip the full-screen preload.
- [Lusion](https://lusion.co/) moves from a short proposition into selected work. Use one sentence before the first action.
- [Lamborghini Temerario](https://www.lamborghini.com/en-en/models/temerario) breaks complex engineering into named details with animation preferences. Offer separate training and licensing chapters.
- [Apple iPhone](https://www.apple.com/iphone/) keeps model exploration and purchasing adjacent. Pair exploration with direct trial access.
- [Stripe Dashboard](https://docs.stripe.com/dashboard/basics) separates the summary from operational records. Surface billing totals before the ledger and distinguish demo actions.
- [Raycast](https://www.raycast.com/) teaches a keyboard-first product through its own controls. Expose real shortcuts and keep equivalent buttons.
- [Codrops gallery](https://tympanus.net/codrops/2026/02/02/building-a-scroll-revealed-webgl-gallery-with-gsap-three-js-astro-and-barba-js/) coordinates DOM and GL from one scroll position. Keep native scroll and a single normalized progress value.
- [Camera path study](https://tympanus.net/codrops/2026/07/07/building-a-scroll-driven-3d-gallery-using-a-blender-camera-path-with-three-js-and-gsap/) suggests authored framing and reusing interpolation work. Keep the road and camera rails independent.
- [Velocity and colour](https://tympanus.net/codrops/2026/03/09/building-a-scroll-reactive-3d-gallery-with-three-js-velocity-and-mood-based-backgrounds/) uses layered depth and palette changes. Tie light to distance so reversing the journey restores dawn.
- [Persistent scenes](https://tympanus.net/codrops/2026/03/18/building-seamless-3d-transitions-with-webflow-gsap-and-three-js/) use shared compressed resources. Reuse the local Meshopt assemblies between bays.

## Engineering choices

[ScrollTrigger](https://gsap.com/docs/v3/Plugins/ScrollTrigger/) already tracks scroll. A second scroll controller would complicate touch, focus and short screens. Use CSS for control transitions and GSAP for overlapping entrances. [R3F scaling](https://r3f.docs.pmnd.rs/advanced/scaling-performance) documents invalidation for direct camera mutation. Keep moving frames while settling, then rest. [Three WebGPU](https://threejs.org/docs/pages/WebGPURenderer.html) can choose a fallback backend, but changing the renderer and material pipeline adds risk for this local demo. Prefer WebGL2, instancing and local stills. The three bundled OFL notices cover Bricolage Grotesque for display, Inter Tight for reading and JetBrains Mono for tabular times and instruments.
