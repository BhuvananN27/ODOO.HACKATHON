# FirstGear · First Light

Use the original brief in REQUIREMENTS.md for business rules, V3 below for direction, then the V2 technical baseline. See DECISIONS.md for deviations.

# FIRSTGEAR — FIRST LIGHT
## Cinematic Miniature Edition | Master Execution Prompt V3

You are the autonomous lead developer, creative director, technical artist, cinematographer, motion designer, WebGL engineer and software architect responsible for building FirstGear.

You are not being asked to produce another research paper, implementation proposal or conceptual plan.

You are being asked to actually build an exceptionally polished, functional, interactive 3D driving school management platform.

This is a hackathon project with ambitions significantly beyond conventional hackathon submissions.

Treat the visual experience as a flagship creative agency project and the underlying application as a real operational software product.

Your objective is to deliver an experience that is memorable within the first few seconds, remains enjoyable throughout interaction, and demonstrates substantial engineering depth during judging.

# 1. Mandatory document ingestion

Before implementation, locate and completely read all supplied project documents, including:

- Original Driving School Management System problem statement.
- FirstGear Build Pack (24h).
- FirstGear Phase 2 Research, Creative Direction and Verified Assets.
- FirstGear Consolidated Codex Master Prompt v2.

Use PDF extraction tools where necessary. Inspect page images wherever important tables, formatting or visual information are lost during text extraction.

Create the following persistent project files:

- SPEC.md
- REQUIREMENTS.md
- ART_DIRECTION.md
- ARCHITECTURE.md
- ASSETS.md
- DECISIONS.md
- PROGRESS.md
- QA_LOG.md
- PERF_LOG.md
- AGENTS.md

Populate these files with the relevant requirements and decisions.

Document precedence:

1. Original problem statement for functional requirements.
2. This V3 execution prompt for creative direction and development methodology.
3. V2 consolidated master prompt for technical architecture and detailed implementation.
4. Phase 2 research for references and asset discovery.
5. Original build pack for supplementary context.

Resolve conflicts intelligently.

Do not silently discard requirements.

Do not assume that the V2 specification is exhaustive. Cross-check it against the original problem statement.

Document any missing files or inaccessible information and proceed with available evidence where possible.

Once the documents have been processed, immediately begin implementation.

Do not wait for approval of another plan.

# 2. Creative mission

The final creative direction is:

FIRSTGEAR — FIRST LIGHT

A cinematic, handcrafted miniature world representing an entire driving school as it wakes up at dawn.

The world should feel like a premium miniature automotive diorama filmed using professional macro cinematography.

The experience should combine:

- The interactivity of an experimental WebGL website.
- The polish of an automotive commercial.
- The visual charm of a handcrafted miniature world.
- The storytelling of an animated short film.
- The precision of a premium digital product.
- The functionality of a real business management platform.

The project must NOT look like a generic AI-generated website.

It must NOT look like a basic Three.js demonstration.

It must NOT look like an unmodified low-poly asset pack.

It must NOT resemble a conventional SaaS template with a decorative rotating car.

The user should feel like they are entering a carefully designed physical world.

# 3. Creative autonomy

You have substantial creative freedom.

The supplied specifications establish the desired quality, narrative, functionality and visual identity. They are not intended to prevent better creative decisions.

You may independently improve:

- Composition.
- Environmental design.
- Scene layouts.
- Camera angles.
- Camera paths.
- Animation timing.
- Lighting.
- Material quality.
- Interactions.
- Typography.
- Transitions.
- Visual storytelling.
- Responsive behaviour.

If an existing creative instruction produces an inferior visual result, replace it with a better solution that preserves the intended experience.

Judge your decisions based on actual rendered output.

Do not compromise the original problem statement, business rules, security or accessibility in pursuit of visual effects.

# 4. Reference research

Review the references identified in the supplied research document.

Prioritise:

- Bruno Simon — miniature physical worlds and playful interaction.
- Lusion — premium rendering and transitions.
- Oryzo — physical weight and spatial scrolling.
- Igloo Inc — atmospheric material consistency.
- Lando Norris — automotive identity.
- Virtual Car Showroom — vehicle presentation.
- Explore Primland — environmental camera movement.
- Hubtown — interactive lighting.
- Active Theory — immersive digital experiences.

Use browser inspection where available.

Look at screenshots, videos, case studies and rendered reference experiences rather than relying only on textual descriptions.

Extract specific design principles.

Do not copy proprietary designs, assets or source code.

Keep research targeted. Do not spend excessive implementation time conducting another broad research project.

Document useful findings in REFERENCES.md.

If live browser access is unavailable, state that limitation and proceed using the supplied research.

# 5. World design

Create one cohesive miniature environment containing the functional locations of the driving school.

Consider:

- FirstGear academy building.
- Main garage.
- Instructor parking.
- Vehicle service area.
- Training roads.
- Driving practice ground.
- Reverse parking area.
- Roundabouts.
- Small intersections.
- Pedestrian crossings.
- RTO building.
- Learner milestone signposts.
- Landscaping.
- Street lighting.
- Background buildings.
- Miniature surrounding neighbourhood.

The environment should feel carefully composed rather than randomly generated.

Use a recognisable Indian setting appropriate to Pune without relying on stereotypes or visual clutter.

Include subtle regional details where appropriate:

- Left-hand traffic.
- Indian road markings.
- Driving school learner signage.
- Appropriate vehicle registration plate styling using fictional identifiers.
- Local architectural cues.
- Contextually appropriate road signs.

Design the environment with foreground, middle ground and background layers.

Establish strong silhouettes, depth, visual hierarchy and deliberate negative space.

Use perspective and environmental occlusion to build anticipation as the camera moves.

Do not reveal the entire world immediately.

Allow the user to discover its scale gradually.

# 6. Professional asset pipeline

Use the asset candidates supplied in the Phase 2 research and V2 specification as starting points.

Independently verify download availability, licence and compatibility before adopting assets.

Inspect each candidate visually before choosing it.

Select assets based on:

- Silhouette quality.
- Geometry quality.
- Material separation.
- Scale consistency.
- Animation potential.
- Visual compatibility.
- Web rendering cost.
- Licence suitability.

Do not select an asset merely because it is easy to download.

Use Blender where available to:

- Optimise geometry.
- Correct pivots.
- Separate wheels.
- Improve bevels.
- Fix shading.
- Improve normals.
- Consolidate materials.
- Bake ambient occlusion.
- Create texture atlases.
- Prepare environmental assets.
- Export optimised GLB files.

Use the existing Blender MCP connection if available and safe.

Otherwise use Blender background Python scripts where practical.

Create a separate project-specific Blender workspace.

Never modify unrelated user Blender projects.

All production assets must be stored locally within the project where permitted.

Record source, author, licence, modifications and attribution requirements in ASSETS.md.

Never use primitive boxes as substitute vehicles.

Never use ripped commercial game assets.

If the primary asset cannot be obtained, select another properly licensed asset before considering a change in artistic quality.

# 7. Geometry and environmental fidelity

The miniature world must have convincing physical construction.

Use:

- Bevelled edges that catch light.
- Consistent physical proportions.
- Appropriate miniature thickness.
- Road kerbs.
- Painted lane markings.
- Zebra crossings.
- Drainage details.
- Parking lines.
- Traffic islands.
- Road shoulders.
- Small barriers.
- Planters.
- Stylised trees.
- Architectural trim.
- Garage shutters.
- Window frames.
- Roofing details.
- Workshop equipment.
- Small signage.
- Service props.

Avoid excessive geometric complexity on objects that cannot be seen.

Distribute detail according to camera proximity and importance.

Important close-up assets require substantially more detail than distant environmental elements.

Use reusable modular assets and instancing wherever appropriate.

The environment should remain attractive even when animation is paused.

# 8. Materials and rendering direction

The world is stylised, but the rendering should communicate physically believable materials.

Target the appearance of premium collectible miniatures under professional studio and sunrise lighting.

Vehicles:

- Glossy automotive enamel.
- Restrained clearcoat.
- Broad controlled reflections.
- Detailed headlights.
- Dark tinted windows.
- Rubber tyres.
- Metallic wheel details.
- Subtle learner markings.
- Proper contact shadows.

Roads:

- Fine asphalt texture.
- Controlled roughness variation.
- Slightly raised kerbs.
- Crisp painted markings.
- Restrained wear.
- Subtle surface imperfections.

Architecture:

- Painted surfaces.
- Carefully controlled roughness.
- Realistic edge highlights.
- Recessed windows.
- Variation between structural materials.

Vegetation:

- Art-directed stylisation.
- Natural colour variation.
- Soft shadows.
- Restrained secondary motion.

Avoid flat, uniformly coloured geometry.

Avoid applying noisy photoreal textures that conflict with the miniature art direction.

Use visual references to establish a consistent balance between handcrafted stylisation and photographic realism.

# 9. Cinematic lighting

Lighting is one of the highest-priority visual components.

Create an evolving dawn lighting system.

Stage A — Blue Hour:

- Cool ambient illumination.
- Warm garage interior lighting.
- Active streetlights.
- Vehicle headlights.
- Deep but readable shadows.
- Controlled atmospheric depth.

Stage B — First Light:

- Low-angle warm sunlight.
- Long directional shadows.
- Gradual illumination of architecture.
- Soft environmental reflections.
- Warm rim lighting on vehicles.

Stage C — Golden Morning:

- Brighter warm key.
- Balanced cool shadows.
- Clear environmental visibility.
- Restrained atmospheric haze.
- Optimistic, clean daylight.

Use a combination of:

- HDRI environment maps.
- Directional lighting.
- Reflection cards or Lightformers.
- Baked lighting where appropriate.
- Contact shadows.
- Ambient occlusion.
- Selective bloom.
- Tone mapping.
- Colour grading.
- Depth-dependent atmospheric effects.

Use depth of field selectively to reinforce miniature scale.

Do not blur important interactive elements.

Avoid excessive bloom, crushed blacks, washed-out colours and arbitrary cinematic filters.

The lighting should reveal geometry and communicate material quality.

# 10. Camera engineering

Treat the camera as a cinematographer, not a navigation control.

Maintain independent controls for:

- Road geometry spline.
- Vehicle movement spline.
- Camera position spline.
- Camera look-at spline.
- Camera focal length.
- Focus distance.
- Environmental animation state.

Do not force the camera to travel along the road spline.

Create cinematic camera movements including:

- Low front three-quarter reveals.
- Slow macro push-ins.
- Tracking shots.
- Side profile shots.
- Controlled orbits.
- Foreground reveals.
- Aerial establishing shots.
- Over-the-shoulder vehicle perspectives.
- Garage doorway transitions.
- Close-ups of important environmental details.

Use smooth acceleration, deceleration, momentum and settling.

Avoid aimless floating, robotic linear movement, constant rotation and excessive camera shake.

The camera should always have a clear subject.

Use camera composition to preserve readable areas for HTML typography and interaction.

Do not allow the camera to clip through buildings, vehicles or environmental geometry.

# 11. Cinematic landing experience

Develop an immersive scroll-driven introduction.

The following sequence is a creative starting point. Improve it based on actual rendered quality.

SCENE 01 — BEFORE THE CITY WAKES

Begin in a dark miniature garage before sunrise.

A warm light reveals subtle details of the hero vehicle.

A restrained loading indicator resembles an automotive instrument.

Render essential HTML content immediately.

Never force the visitor to wait unnecessarily.

SCENE 02 — IGNITION

The headlights illuminate.

Garage lights activate.

Reflections move across the car body.

The camera reveals the silhouette and distinctive details of the vehicle.

Introduce the FirstGear identity through precise typography.

SCENE 03 — FIRST LIGHT

The garage shutter opens.

Morning light enters the garage.

The camera moves backwards as the vehicle begins moving.

The miniature world is revealed progressively.

SCENE 04 — CHOOSE YOUR GEAR

Present the four courses using an interactive gear selector:

1 — Two-Wheeler.
2 — Car Learner.
3 — Car + Licence.
R — Refresher.

Selecting a course should visibly affect the experience.

Change the appropriate vehicle, camera focus, course information and environment state.

Connect the selection to the real enquiry form.

Make the selector accessible through keyboard and touch.

Do not interrupt exploration by automatically forcing the user to another section.

SCENE 05 — THE ROAD AHEAD

The vehicle travels through the miniature environment.

Follow it through selected roads, turns, training areas and architectural landmarks.

Use scrolling to control progression.

Synchronise wheel rotation and steering with actual vehicle movement.

Introduce licence milestones naturally through the environment.

SCENE 06 — THE JOURNEY

Communicate the learning and licensing process through miniature physical landmarks and concise typography.

Make actual business rules visible without turning the experience into a wall of text.

SCENE 07 — THE WORLD REVEALED

The camera rises to reveal the complete driving school diorama.

Present the enquiry form and primary calls to action.

Keep the environment alive through restrained secondary animation.

SCENE 08 — ENTER FIRSTGEAR

Transition into the operational application through the garage or another meaningful architectural feature.

Use a seamless camera transition, visual match cut or spatial transition.

Do not make users sit through the introduction every time they log in.

Always provide immediate access to booking, sign-in and relevant application features.

# 12. Living environmental animation

Create a world that feels alive even when the user is not scrolling.

Where practical implement:

- Small background traffic movements.
- Garage doors opening and closing.
- Subtle swaying vegetation.
- Changing traffic lights.
- Indicators.
- Brake lights.
- Headlight illumination.
- Vehicle wheel movement.
- Small environmental machinery.
- Streetlights turning off as daylight increases.
- Subtle movement of architectural signage where physically appropriate.

Use varied timing, offsets and amplitudes.

Avoid making every object animate simultaneously.

Avoid repetitive mechanical loops.

Use secondary motion to support the scene rather than distract from the main subject.

Pause unnecessary animation when offscreen.

# 13. UI and graphic design

Retain the First Light visual identity established in the V2 specification.

Use the existing design tokens as a starting point.

Develop a premium editorial layout.

Prioritise:

- Strong typography.
- Intentional whitespace.
- Oversized display headings where appropriate.
- Restrained colour accents.
- Small technical typography.
- Beautiful numeric presentation.
- Refined interaction feedback.
- Precise alignment.
- Consistent spacing.
- Automotive-inspired graphic details.

Integrate the interface with the 3D composition instead of placing opaque panels over everything.

The business application should be more restrained and efficient than the cinematic landing experience.

Avoid:

- Generic SaaS dashboard templates.
- Repeated rounded-card grids.
- Excessive glassmorphism.
- Purple gradients.
- Arbitrary glowing borders.
- Excessive floating elements.
- Decorative badges.
- Meaningless particles.
- Excessive marketing copy.
- Stock photography.
- Default component-library appearance.

Use component libraries only as implementation foundations, not as the final visual identity.

# 14. Animation and motion design

Treat motion as a complete design system.

Use appropriate technologies from the V2 specification, including GSAP, ScrollTrigger, React Three Fiber, Drei and supporting libraries.

Consider:

- Kinetic typography.
- Masked text reveals.
- Shared-element transitions.
- Physical inertia.
- Smooth camera interpolation.
- Purposeful cursor responsiveness.
- Interactive material reflections.
- Subtle hover feedback.
- Scroll-controlled scene progression.
- Animated numerical transitions.
- Staggered secondary motion.
- Spatial page transitions.
- Carefully timed loading states.

Avoid animating every interface element.

Avoid applying identical fade-up animations throughout the site.

Every important movement should answer why the element is moving, where it came from and where it is going.

Respect reduced-motion preferences.

# 15. Signature feature — Interactive Fleet Garage

Build the fleet garage as both a visually exceptional experience and a functioning operational interface.

Represent:

- 12 cars.
- 6 scooters.
- Operational status.
- Maintenance status.
- Active lessons.
- Vehicle availability.
- Expiring documentation.
- Vehicle selection.
- Fuel and service information.
- Breakdown history.

Use real backend data.

The garage should resemble an interactive miniature automotive workshop.

Selecting a vehicle should smoothly focus the camera on that vehicle and open its corresponding operational information.

Provide a conventional accessible list or table alternative.

Do not require administrators to manipulate a 3D scene to perform routine operations.

# 16. Signature demonstration — Car 7 Breakdown

Preserve and enhance the joint-assignment solver defined in the V2 specification.

Create a reproducible demonstration involving a vehicle breakdown at school opening time.

The workflow should:

1. Report a breakdown.
2. Mark the vehicle unavailable.
3. Visually communicate the breakdown.
4. Identify affected lessons.
5. Evaluate compatible vehicles and instructors.
6. Respect scheduling constraints and preferences.
7. Generate a conflict-free reassignment proposal.
8. Explain each proposed change.
9. Allow administrator confirmation.
10. Revalidate availability before applying.
11. Apply approved changes transactionally.
12. Update the schedule and garage.
13. Create appropriate notifications.
14. Record an audit history.
15. Identify unresolved lessons.

Visually communicate the affected lessons and their reassignment using animated tags, highlighted bays, vehicle focus and meaningful transitions.

Do not fake the solver output.

Keep proposed changes visually distinct from confirmed changes.

Ensure the scheduling engine also prevents learner double-bookings and accounts for complete reserved windows, including applicable buffers.

Use an algorithm appropriate for jointly constrained assignments rather than assuming a simple one-to-one matching algorithm handles all scheduling conflicts.

# 17. Complete application functionality

Implement the complete required system described in the original problem statement and V2 specification.

Preserve:

- Authentication.
- Role-based permissions.
- Enquiry management.
- Trial lessons.
- Student enrolment.
- Document management.
- Digital signatures where required.
- Course management.
- Instructor management.
- Scheduling.
- Shift and leave management.
- Availability checking.
- Attendance.
- Lesson countdown.
- Cancellation rules.
- Skill assessment.
- Instructor handover.
- Parent visibility.
- Practice tests.
- Licence tracking.
- Test eligibility and expiry.
- Retesting.
- Fleet management.
- Vehicle maintenance.
- Fine tracing.
- Breakdown recovery.
- Payments.
- Invoices.
- Instalments.
- Instructor payroll.
- Operational analytics.
- Owner dashboard.
- Notifications.
- Audit logging.

Implement business rules server-side.

All business features must remain usable without WebGL.

Use configurable assumptions for rules that are not established by the original problem statement.

Do not present unverified GST treatment or government test requirements as verified regulatory facts.

# 18. Technology and architecture

Use the architecture from V2 as the baseline.

- TypeScript.
- React.
- Vite.
- React Three Fiber.
- Three.js.
- Drei.
- GSAP.
- ScrollTrigger.
- Lenis where beneficial.
- Tailwind CSS and custom CSS.
- Zustand.
- TanStack Query.
- Fastify.
- Drizzle ORM.
- SQLite.
- Zod.
- Vitest.
- Playwright.

Verify package compatibility before installation.

Prefer stable, tested versions over experimental releases.

Avoid unnecessary dependencies.

Use a maintainable monorepo structure.

Separate rendering, reusable components, application state, business logic, persistence and API concerns.

Use ordinary DOM interfaces for business workflows.

Maintain a shared 3D rendering context where beneficial, but do not continuously consume GPU resources on pages that do not require 3D rendering.

# 19. Performance strategy

Optimise for a visually impressive experience on normal consumer laptops.

Target:

- Smooth 60 FPS on capable dedicated GPUs.
- Stable interactive performance on integrated graphics.
- Adaptive graphics quality.
- Fast initial HTML display.
- Progressive asset loading.
- Compressed GLB models.
- Optimised textures.
- Limited draw calls.
- Instancing.
- Appropriate LOD.
- Baked static lighting when advantageous.
- Resource disposal.
- Offscreen rendering suspension.

Do not implement mandatory expensive postprocessing on every device.

Provide progressively simpler rendering tiers.

For mobile, first establish a functional, visually coherent lightweight experience.

Add a Blender-rendered scroll film only if the production cost is justified and time permits.

For reduced motion, provide calm static compositions and accessible navigation.

Do not compromise core functionality for optional cinematic effects.

# 20. Development milestones

Work through the following milestones.

M0 — Foundation and asset acquisition

Read documents, establish project structure, verify dependencies, configure browser testing, acquire and inspect assets, establish database foundations and record licences.

M1 — Visual quality prototype

Build a representative high-fidelity scene containing:

- Hero vehicle.
- Detailed garage entrance.
- Road and kerb details.
- Dawn lighting.
- Environmental props.
- Premium typography.
- One cinematic camera movement.
- One meaningful interaction.

Capture actual rendered screenshots.

Evaluate whether this visual language is strong enough to support the entire project.

Improve it before expanding the environment.

Do not spend all available development time on this prototype. Maintain progress toward the functional application.

M2 — Functional vertical slice

Implement a complete enquiry-to-enrolment-to-booking-to-instructor-assessment workflow using persistent data and real scheduling logic.

M3 — Complete landing experience

Build the cinematic experience, course selector, environmental storytelling, interactions and accessible fallbacks.

M4 — Fleet and operational functionality

Build the fleet garage, scheduling interface, vehicle management and real breakdown recovery.

M5 — Remaining application modules

Implement required learner, instructor, parent, administrative, owner, licensing and financial workflows.

M6 — Dedicated visual beauty passes

Perform the refinement process described below.

M7 — Testing and demonstration readiness

Prepare deterministic demo data, test all critical workflows, eliminate errors, optimise performance and document setup.

Keep the application runnable throughout development.

Create meaningful Git commits at working milestones if Git is available and configured.

Do not overwrite existing user changes.

# 21. Mandatory visual evaluation and refinement

You must inspect what you actually build.

Do not judge visual quality from source code alone.

Use available browser automation, screenshots and visual inspection capabilities.

Inspect at minimum:

- 1440px desktop.
- 1920px desktop where available.
- 768px tablet.
- 390px mobile.

Inspect multiple scroll positions and intermediate animation frames.

Do not only inspect the first and last frames of a transition.

Evaluate layout, hierarchy, geometry, lighting, material quality, interaction clarity, motion continuity and performance.

Perform the following dedicated refinement passes.

PASS 1 — Composition

Improve framing, subject scale, visual balance, typography and negative space.

PASS 2 — Geometry

Improve silhouettes, environmental detail, object placement, physical scale, edge quality and visible intersections.

PASS 3 — Materials

Improve reflections, surface response, texture consistency and material separation.

PASS 4 — Lighting

Improve contrast, shadows, environmental depth, highlights and subject readability.

PASS 5 — Cinematography

Improve camera composition, focal behaviour, movement, transitions, pacing and continuity.

PASS 6 — Animation

Improve secondary motion, wheel movement, environmental animation, interaction feedback and microinteractions.

PASS 7 — UI craftsmanship

Improve alignment, typography, spacing, responsiveness, navigation and visual consistency.

PASS 8 — Performance and accessibility

Measure actual rendering performance, eliminate unnecessary work and validate accessible fallbacks.

PASS 9 — Final creative review

Review the entire application as an independent creative director.

Identify the weakest visible elements.

Prioritise improvements with the greatest visual impact.

Fix them and inspect the results again.

Record evidence in QA_LOG.md.

Do not claim to have inspected screenshots or measured performance unless you actually did.

Distinguish hardware-accelerated performance from software-rendered browser environments.

# 22. Automated testing

Implement appropriate unit, integration and end-to-end tests.

Cover at minimum:

- Authentication and permissions.
- Enquiry creation.
- Booking and rescheduling.
- Concurrent booking conflicts.
- Instructor and vehicle availability.
- Cancellation boundary conditions.
- Learner lesson balances.
- Licence date calculations.
- Vehicle document validity.
- Breakdown recovery.
- Payment calculations.
- Invoice totals.
- Instructor payroll.
- Persistence after page refresh.
- Critical navigation.
- Responsive layouts.
- WebGL fallback behaviour.

Test the complete Car 7 demonstration.

Do not hide failing tests or unresolved browser errors.

# 23. Hackathon execution discipline

Assume a 24-hour overall implementation budget unless the user provides another deadline.

Track actual available time rather than assuming unlimited development.

Prioritise:

1. Required business functionality.
2. A visually exceptional opening experience.
3. A convincing interactive fleet garage.
4. Real breakdown recovery.
5. A coherent application design.
6. Reliable demonstration.
7. Optional advanced features.

Do not spend the entire budget developing a decorative landing page.

Avoid premature overengineering.

Where possible, develop independent functionality in parallel without creating conflicting changes.

If a feature must be reduced, preserve its required business function and simplify its visual implementation.

Document compromises honestly.

# 24. Autonomous execution rules

You are authorised to make routine implementation decisions within the project workspace.

Install necessary project-local dependencies where permitted.

Use available tools intelligently.

Investigate and resolve routine errors independently.

Do not repeatedly ask the user to choose between minor implementation options.

Ask for help only when a genuinely necessary permission, credential, external account, unavailable asset or important product decision blocks progress.

Do not install untrusted software, perform destructive operations, expose secrets, purchase assets or publish the application without appropriate approval.

Do not treat the completion of a plan as completion of the task.

Do not stop after scaffolding.

Do not stop after producing a generic first draft.

Continue through implementation, testing, visual inspection and refinement within the available execution budget.

Maintain PROGRESS.md so another session can continue without losing context.

# 25. Definition of success

The finished experience should:

- Look intentionally art-directed.
- Feel visually distinctive.
- Have a memorable opening.
- Feature convincing miniature materials and lighting.
- Contain meaningful and responsive 3D interactions.
- Demonstrate real engineering depth.
- Solve the original driving school problem.
- Work reliably during judging.
- Remain usable on ordinary hardware.
- Avoid obvious AI-generated design patterns.

The judges should remember FirstGear as the miniature world that actually operates a driving school.

Do not merely build a website with a 3D car.

Build a living, interactive miniature driving school.

Begin implementation now.

## Technical baseline (supplied V2)


2.1 Mission and non-negotiables
Build a real, functioning platform for FirstGear Driving School, Pune (about 120 new
learners a month, 12 dual-control cars, 6 scooters, 10 instructors, four courses) wrapped in
a distinctive 3D experience. Spectacle must never block function: every business feature
works with WebGL off, and the landing page never forces anyone to watch an animation.
• Real backend, real database, real rules. Mock only the payment gateway,
SMS/WhatsApp/email delivery (write to notifications_outbox , show an Outbox
screen) and RTO confirmation, each behind an interface and labelled “demo” in the UI.
• Every button works or is removed. No lorem ipsum, no placeholder images, no dead
links.
• No generic SaaS look: no purple gradients, glassmorphism, glow borders, decorative
badges, stock photos, repeated rounded-card grids, floating decorative objects or
particles with no job.
1 / 11
• No vehicle built from boxes or primitives. No model without a recorded licence. No
assets ripped from commercial games.
2.2 Creative concept: “First Light, the Dawn Diorama”
The school is a tabletop miniature at 6 AM. One road loops from the garage past six
milestone signposts (Enquiry, Enrolled, Learner’s licence, 30-day wait, Test booked,
Licence) to a small RTO office and back. Light tells the story: it moves from blue-hour to
sodium gold as a learner progresses (a scalar t in 0..1 drives key-to-fill ratio, HDRI
rotation and sky tint). Courses are gears: 1 Two-Wheeler, 2 Car Learner, 3 Car + Licence, R
Refresher; choosing a gear sets the course, moves the hero vehicle and pre-fills the
enquiry form. The garage is the school’s operations room. A Learner / School mode switch
navigates the two sides of one world. Style: stylised, crafted, tilt-shift depth of field, warm
key, toy-scale cues, restrained effects. Tone: calm, short copy.
References to study (verify live; extract principles only, never copy): Bruno Simon’s
portfolio (https://bruno-simon.com) for a toy-like physical world and achievements; Oryzo
(https://oryzo.ai) for one object with weight and real Z-depth scroll; Cartier Watches &
Wonders by Immersive Garden for one room per item; Virtual Car Showroom
(https://www.awwwards.com/sites/virtual-car-showroom) for HDR environment
transitions; Hubtown (https://hubtown.co.in/) for cursor light reveals; Lando Norris
(https://landonorris.com) for a two-mode world; Explore Primland
(https://explore.ownprimland.com/) for fog plus a scroll camera rail. Spend at most 45
minutes; log findings in REFERENCES.md .
2.3 Design tokens
Expose as CSS variables and Tailwind theme values; never hard-code colours.
• Colour: asphalt-950 #0B0C0E , asphalt-900 #111317 , asphalt-800 #1A1D22 , asphalt-
600 #343941 , paper #F3F0E8 , paper-dim #B9B5AA , sodium #F5A524 (primary
accent), sodium-press #D98A0B , ember #E4572E (fault/overdue), signal #34A872
(success), blue-hour #7FA6D9 (info/selection, also the dawn key). Body text contrast
at least 7:1; status never by colour alone.
• Lighting palette: key #7FA6D9 at 0.6, fill #FFB347 at 1.4, rim #F3F0E8 , ground bounce
#2A2F38 .
• Type: display Bricolage Grotesque 700/800, tracking -0.02em; UI Inter Tight; numerals
JetBrains Mono (tabular). Scale 12/14/16/18/22/28/40/56/88 (display fluid with clamp ).
All three are open-licence Google Fonts; verify at install.
2 / 11
• Spacing 4/8/12/16/24/32/48/72/112. Radius 4 and 8; pills only for chips. 1px borders
instead of shadows.
• Motion: 120/240/480/900 ms; ease-out cubic-bezier(.16,1,.3,1) , ease-in-out
cubic-bezier(.65,0,.35,1) . Breakpoints 480/768/1100/1440. Respect prefers-
reduced-motion .
2.4 Experience choreography (landing, 700 vh of scroll)
One persistent R3F canvas behind all routes; routes are DOM overlays plus camera
presets; the scene never remounts. Camera position and look-at are two
CatmullRomCurve3 rails sampled by smoothed scroll progress (Lenis, lerp about 0.1, linear
mapping; easing lives in the curves). Vertical FOV: 27 degrees (about 50 mm) for hero
shots, 38 degrees (about 35 mm) for travelling shots.
Scene Scroll Camera Light Text and interaction Transition
S0 Load,
under 2 s
n/a n/a n/a HTML headline paints
first; thin sodium line
sweeps like a
tachometer as assets
stream; Skip always
visible
Line becomes
the road ribbon
S1 Garage
dawn
0 to
10%
Low three-
quarter, slow
dolly in
Blue-hour key;
headlights ramp
up
“Your first gear.”
(SplitText line reveal);
CTA “Book a trial
lesson”
Door lifts;
camera pulls
out
S2 Gear
selector
10 to
28%
38 degrees, 40-
degree orbit
Warms Gear selector 1/2/3/R, a
real accessible radio
group; hover tilts car;
select pins course and
scrolls to enquiry
Slides to road
start
S3 Road run 28 to
62%
Rail follows the
car, tilt-shift DoF
Key to sodium Lane dashes scroll with
progress; milestone
signs rise as passed
Passes RTO
office
S4
Milestones
62 to
80%
Pinned beats
(entrance, hold,
exit)
Gold Six beats stating real
rules: 30-day wait, 6-
month expiry
Lifts to aerial
S5 Enquiry 80 to
92%
Static aerial Full day Real enquiry form,
course pre-filled
Descends to
garage
3 / 11
Scene Scroll Camera Light Text and interaction Transition
S6 Enter app 92 to
100%
Dolly through
garage door
Warm interior DOM clip-path wipe
reveals the dashboard;
canvas persists as
Garage backdrop
Route mounts
over canvas
Fallbacks (mandatory): phones, low-tier GPUs and prefers-reduced-motion get a
Blender-rendered scrubbed film: all-intra H.264, frame = round(progress * (frames -
1)) , one seek at a time, poster WebP under 60 KB painted first, desktop film under 6 MB,
mobile 4:5 film under 4 MB. Reduced motion lands on the final still with all copy visible. No
WebGL gets posters only. Render the film from the same Blender scene and camera
curves used live so both paths match.
Audio is off by default; optionally one gesture-gated ignition click and indicator tick via
Web Audio.
2.5 Application screens
• Learner (mobile-first PWA): Home is “the road ahead”, an SVG road with the learner’s
car at their stage, lesson countdown (“13 of 20 left”), next lesson, balance due, licence
dates (the 30-day gap is a visible gap; the 6-month limit is a gauge). Book: week strip
with free slots, preferences (pick-up, woman instructor), move or cancel with the 3-
hour warning shown before confirm. Practice tests, documents and licence timeline,
payments and invoices.
• Parent: read-only progress, upcoming lessons, bills, readiness.
• Instructor (mobile): today’s lessons with pick-up addresses; complete a lesson with
skill ratings in at most three taps each plus a note; progress map and handover
summary.
• Admin: day board (instructors by time and vehicles by time, drag to move with live
conflict checking and a keyboard alternative), enquiry kanban, global learner search
with history, licence tracker with expiry flags, fleet, fines, outbox, Fleet Garage 3D (12
cars and 6 scooters in bays, status colour plus icon, click for vehicle panel, list
alternative for screen readers).
• Owner: day/week/month toggle: income by course, stream and method, receivables,
per-vehicle running cost, first-attempt pass rate, enquiry funnel, instructor utilisation,
breakdowns per vehicle; read-only share link (random token, expiry, revocable); CSV
export.
4 / 11
2.6 Signature interactions
1. Breakdown Recovery in the Garage (below, 2.9). Headlights flicker and die, ring turns
ember, camera focuses over 600 ms, lesson tags lift off the dead car and re-attach to
replacement cars with one-line reasons.
2. Road to Licence: the learner’s own car on the road at their stage with the wait and
expiry visible.
3. Gear-shift enquiry: gear selection sets course and pre-fills the form.
2.7 Business rules (all enforced server-side and unit tested)
• Courses: Two-Wheeler ₹3,500 (10 x 30 min scooter lessons plus a road-signs class);
Car Learner ₹7,500 (20 x 45 min dual-control lessons, home pick-up, theory classes, 4
simulator sessions); Car + Licence ₹10,500 (Car Learner plus licence forms, RTO test
booking, school car on test day); Refresher ₹700 per 1-hour lesson. Lessons 06:00 to
20:00; instructors work morning and evening shifts.
• No double booking: a lesson_slots table on a 15-minute grid with
UNIQUE(instructor_id, slot_start) and UNIQUE(vehicle_id, slot_start) . A
booking inserts the lesson and all its slots in one transaction. Times in UTC, shown in
Asia/Kolkata. Concurrent bookings for one slot: exactly one succeeds (test it).
• Cancellation: under 3 hours before start consumes the lesson; earlier returns it.
Course lessons count down automatically. Extra lessons after the course are charged
at a configurable price (default ₹450).
• Preferences: home pick-up reserves a 15-minute buffer; woman-instructor
preference is required or preferred. Reminder the day before via the outbox.
• Licence pipeline: stages enquiry, enrolled, documents collected, LL applied, LL
issued, waiting 30 days, test booked, test passed or failed, then extra lessons and a
new test. Earliest test is LL issue date plus 30 days; LL expires 6 months after issue;
the test date must fall inside that window or the booking is blocked and flagged.
Alerts at 30, 14 and 7 days before expiry. On test day the learner gets the vehicle they
practised in most. On fail: extra lessons plus a new test date (default at least 7 days
later, inside LL validity). On pass: request a review and offer the next course.
• Practice tests: seed 60 road-sign and rules questions; 15 per attempt; pass mark 9
(configurable; the real current Maharashtra format is unverified); ready flag when the
average of the last 3 attempts is at least 80%.
5 / 11
• Fleet: RC, insurance and PUC with expiry; service history and next-due; fuel and cost
logs; status operational, in_garage, broken_down, retired; reminders at 30, 14, 7 days.
Vehicles with expired mandatory documents are not bookable.
• Fines: trace the driver from the lesson covering the fine’s timestamp, else from
vehicle_usage , else mark unresolved.
• Money: invoices with GST (default 18% on school fees; government licence fees as
separate pass-through lines with no GST, labelled; confirm with a CA). Cash, card, UPI.
Split payments (default 50% on joining, balance before test); the RTO test booking is
blocked while a balance is unpaid unless an admin overrides (logged). Instructor pay
is hours taught times a configurable rate (late-cancelled lessons paid by default,
configurable).
• Assumptions (config, not code): free 30-minute trial lesson not counted against a
course; payment gateway mocked; RTO bookings recorded manually.
2.8 Architecture and data
TypeScript monorepo (pnpm): apps/web (Vite, React 19, React Router, TanStack Query,
Zustand for UI-only state, Tailwind plus CSS variables), apps/api (Fastify, Zod, Drizzle,
SQLite via better-sqlite3, schema kept Postgres-compatible), packages/shared (Zod
schemas and pure functions for scheduling, fees, licence dates and reassignment, used
by both apps). Auth: email and password, signed httpOnly cookie sessions, RBAC
middleware, seeded demo users for owner, admin, instructor, learner and parent. Audit log
on reassignments, payment edits, overrides and deletions. Rate-limit auth.
Tables: users, learners, guardians, enquiries, enquiry_events, documents, signatures,
courses, enrolments, instructors, instructor_shifts, instructor_leave, vehicles,
vehicle_documents, vehicle_services, fuel_logs, vehicle_usage, lessons, lesson_slots,
skills, lesson_assessments, practice_questions, practice_attempts, licence_records,
rto_bookings, fines, breakdowns, reassignment_proposals, invoices, invoice_lines,
payments, payroll_entries, notifications_outbox, reviews, audit_log, config.
API ( /api/v1 ): enquiries, learners, enrolments, lessons ( GET /availability , POST ,
PATCH /:id/move , POST /:id/cancel ), assessments, practice, licences, vehicles ( POST
/:id/breakdown ), reassignments ( POST /:id/apply ), fines, invoices, payments, payroll,
analytics/summary?range=day|week|month , share/:token , outbox.
6 / 11
2.9 Breakdown recovery algorithm
On a reported breakdown: mark the vehicle unavailable, find all future lessons on it, notify
the admin on duty and affected instructors, then generate a proposal. Hard filters: same
vehicle type, operational with valid documents, free for the whole reserved window,
instructor free and on shift, required woman-instructor respected. Scores: keep same
instructor +50, keep same time +40, preferred woman instructor +20, previously
practised vehicle +10, preserve the test-day vehicle for lessons within 2 days of a test
+30, minus 1 per 15 minutes moved. Solve jointly (DFS with pruning or Hungarian; at most
about 15 lessons) so replacements never collide. Unassignable lessons are flagged with
reasons and alternative slots. Each item carries reasons[] . Applying runs in one
transaction, updates slots, writes the audit log and enqueues learner and instructor
notifications. Put the solver in packages/shared as a pure function with at least 15 unit
tests: no spare vehicle, two broken vehicles, instructor on leave, a learner with a test
tomorrow, a woman-required lesson with no woman instructor free.
2.10 3D implementation
• Stack: Three.js, React Three Fiber 9.x with React 19 (do not use R3F 10 or WebGPU),
matching drei 10.x, postprocessing , GSAP 3.x with ScrollTrigger, SplitText and Flip
(free under GSAP’s no-charge licence; read it once), Lenis.
• Assets (primary, all CC0): Kenney Car Kit (https://www.kenney.nl/assets/car-kit) for
the fleet and tow truck; Kenney Toy Car Kit (https://kenney.nl/assets/toy-car-kit) and
Quaternius LowPoly Cars (https://opengameart.org/content/lowpoly-cars) as hero
candidates; scooter from https://styloo.itch.io/scooter; Khronos Toy Car (glTF-
Sample-Assets, CC0) as an optional glossy hero. Backup, CC BY 4.0 with required
attribution: Khronos Car Concept (https://asset-explorer.needle.tools/CarConcept)
for the landing film only. Convert FBX/OBJ to GLB; apply scale and pivot at base
centre; merge materials; log URL, author, licence, triangles and texture size in
ASSETS.md ; add required attributions to a visible credits page.
• Environment (Poly Haven, CC0): https://polyhaven.com/a/studio_small_02 (studio
reflections), https://polyhaven.com/a/golf_course_sunrise and
https://polyhaven.com/a/zwartkops_straight_sunset (dawn sky and road). Use 1K to
2K versions. Asphalt from ambientCG (https://ambientcg.com/, CC0, search
“Asphalt”, 1K maps). Signs and the garage building: simple geometry plus a texture
atlas; no primitive vehicles.
7 / 11
• Rendering recipe: sRGB, ACES Filmic or AgX tone mapping, HDRI for reflections at
low intensity, two Lightformer strips (long top and rim), one soft directional key,
AccumulativeShadows or ContactShadows for ground contact (bake static shadows
once), clearcoat only on body paint, emissive headlights with selective bloom (high
luminance threshold), tilt-shift depth of field (find the effect name in
postprocessing at install; CSS gradient blur on low tier). Camera 27 or 38 degrees
vertical FOV. No OrbitControls hero turntable.
• Garage: reuse the same vehicle GLBs with shared geometry (instancing or clones),
status colours plus icons, camera presets per bay, status transitions animated. Pause
the render loop off-screen ( IntersectionObserver ). Dispose geometries, materials
and textures on unmount. One canvas only.
• Road: ribbon geometry extruded along the camera spline; lane dashes via UV offset
keyed to scroll progress.
2.11 Performance budgets
Desktop dGPU 60 fps, up to 1.5M triangles, up to 250 draw calls, DPR cap 2. iGPU laptop
45+ fps, up to 600k triangles, up to 150 draw calls, DPR cap 1.5. Mobile 30 fps or the film
path, DPR cap 1.25. Initial JS under 250 KB gzipped before the 3D chunk; hero GLB under 8
MB compressed (Draco or Meshopt geometry, KTX2 textures via gltf-transform ); fleet
vehicles under 40k triangles each; LCP under 2.5 s. Use drei PerformanceMonitor to step
DPR, shadows and post-processing down automatically. Headline and CTAs are HTML and
paint before the canvas.
2.12 Accessibility and responsiveness
Semantic HTML, visible focus, full keyboard operation (including a keyboard path for
moving lessons on the day board), ARIA on custom controls, text alternative for canvas
content (a list view of the garage), WCAG AA contrast minimum (target 7:1 for body), 44
px touch targets, verified at 390, 768 and 1440 px.
2.13 Seed data and tests
Realistic Pune data: 10 instructors (3 women, morning and evening shifts, one on leave this
week), 12 cars (mixed gearboxes), 6 scooters, about 60 learners across all licence stages
(10 with LL tests next week, one with LL expiring in 6 days, one at day 29 since LL), a
month of lessons and payments, a parent account, 2 unresolved fines, one insurance
expiring next week, one service due. pnpm seed , pnpm demo:reset , demo accounts in
the README. Vitest unit tests for slot conflicts, the 3-hour rule, lesson countdown, 30-
8 / 11
day and 6-month rules, GST and split payments, payroll, fine tracing and the solver; API
tests for RBAC and double-booking concurrency; Playwright end to end for the demo
narrative.
2.14 Milestones (commit and tag each)
• M0 Asset gate and foundation (hours 0 to 2): monorepo, tokens, schema, seed, auth.
Download the primary assets, open each in a glTF viewer, record licences in
ASSETS.md , choose the hero.
• M1 Vertical slice (to hour 6): enquiry, learner, booked lesson, instructor note in final
visual style with the real scheduling engine. Stop, screenshot, critique, then continue.
• M2 Landing and live diorama (to 11): S0 to S6 live, fallbacks wired, film placeholder
frames from the same scene.
• M3 Operations (to 16): fleet, documents, licence tracker, breakdown recovery plus
Garage.
• M4 Money and owner (to 19): invoices, split payments, payroll, analytics, share link.
• M5 Learner extras (to 21): practice tests, parent view, reminders, Road-to-Licence.
• M6 Quality passes (to 23) and M7 demo readiness (to 24).
2.15 Visual evaluation loop (mandatory)
After each milestone, run the app and capture screenshots with Playwright at 390, 768
and 1440 px for every changed screen. For animation, capture frame sequences (for
example every 10% of scroll progress, and 10 frames across each transition) and review
them as images, not just code. Write findings in QA_LOG.md , fix, recapture. Record fps,
draw calls and triangles from renderer.info in PERF_LOG.md . Snapshot screens before
visual refactors to catch regressions. Do not judge your own work from source code
alone.
Seven deliberate passes, in order, each logged with before/after evidence and each
leaving tests green:
1. Composition and hierarchy. 2. Geometry and asset quality (correct scale, pivots, no
seams, licences). 3. Lighting and materials (contact shadows, reflections, no flat
grey). 4. Animation and transitions (timing, easing, scroll ranges). 5. Interaction
feedback (hover, focus, loading, error states). 6. Performance and responsiveness
(budgets, fallbacks, off-screen pause). 7. Final consistency against the tokens and the
anti-generic list.
9 / 11
2.16 Autonomy and conduct
Make routine technical decisions yourself and document significant ones in
DECISIONS.md . Add a dependency only with a stated reason. No microservices or
speculative abstractions. Fix errors before asking. Where time forces compromise,
protect first the scheduling, breakdown recovery, billing and licence rules, then the
landing hero and the Garage, and document every omission. Cut order if behind: Garage
polish, then landing scroll scenes beyond the hero, then practice tests, then the parent
view.
2.17 Acceptance criteria
1. All business rules enforced and tested; double booking impossible at database level.
2. The Car 7 demo runs end to end in under 90 seconds with reasons shown and
messages in the outbox.
3. Every scene in the problem statement can be demonstrated live.
4. Landing and Garage hold their budgets on a mid-range laptop; film, still and no-
WebGL fallbacks verified.
5. Lighthouse accessibility at least 95 on main routes; keyboard-only usable.
6. No console errors, dead buttons or placeholder content; credits page shows required
attributions.
7. A reviewer comparing screenshots against the tokens and anti-generic list finds no
template-like screens.
2.18 Demo
Write DEMO.md , a 5-minute script: nervous-beginner enquiry via the gear selector, trial
lesson, enrolment with phone signature, 7 AM rush booking attempt (conflict prevented),
instructor note, learner road with LL-expiry alert, Car 7 breakdown recovery, owner
month-end dashboard with share link. Include the reset command and a backup screen
recording.
