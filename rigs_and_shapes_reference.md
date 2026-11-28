# ZERO PRESTIGE STUDIO — Rigs & Shapes Reference

Quick-lookup catalog of all **31 action rigs**, their underlying 3D shapes, and supported `params` overrides for JSON cue sheets.

---

## Cue Structure & Common Parameters

Every cue object inside `cues` follows this structure:

```json
{
  "start": 0,
  "end": 4,
  "action": "RIG_NAME_HERE",
  "caption": "On-screen caption text",
  "params": {
    "label": "CUSTOM PRIMARY LABEL",
    "labels": ["NODE A", "NODE B", "NODE C"]
  }
}
```

### Universal `params` Keys

| Key | Type | Description |
| :--- | :--- | :--- |
| `label` | `string` | Overrides the primary badge/title card text on single-subject and concept rigs. |
| `labels` | `string[]` | Overrides node/satellite badge labels in sequence on multi-node rigs. |
| `speed` | `number` | Multiplier for internal rotation, pulse, or orbit velocity (default `1`). |
| `scale` | `number` | Uniform scale multiplier applied to the active rig group (default `1`). |
| `intensity` | `number` | Controls glow, emission pulse, or displacement amplitude (default `1`). |

---

## Part 1: Geometric & Abstract Motion Rigs (20)

| Action ID | Primary Shapes & Meshes | Motion & Visual Behavior | Supported Overrides |
| :--- | :--- | :--- | :--- |
| `CORE_PULSE` | Icosahedron core + concentric wireframe rings | Rhythmic scale pulse with counter-rotating orbital rings | `label`, `speed`, `scale`, `intensity` |
| `ORBITAL_RINGS` | 3 tilted Torus rings + central Sphere | Gyroscopic multi-axis gimbal rotation around a glowing nucleus | `label`, `speed`, `scale` |
| `HELIX_STREAM` | Dual-strand Sphere & Cylinder rungs | Rising DNA-style double helix spiral with vertical flow | `label`, `speed`, `scale` |
| `CUBE_MATRIX` | $3 \times 3 \times 3$ Rounded Box / Cube lattice | Staggered wave expansion and collective lattice rotation | `label`, `speed`, `scale` |
| `MONOLITH_RISE` | Chamfered vertical Box slab + base plinth | Slow architectural ascent with dramatic rim-light sweep | `label`, `speed`, `scale` |
| `PRISM_SHATTER` | Triangulated Pyramid / Tetrahedron fragments | Explodes outward from center and reassembles cleanly at cue end | `label`, `intensity`, `scale` |
| `WAVE_GRID` | Instanced grid of vertical Cylinders / Pillars | Traveling sine-wave height ripple across the floor plane | `label`, `speed`, `intensity` |
| `VORTEX_TUNNEL` | Sequential Octahedron / Torus frames | Forward camera-aligned tunnel pull with rotational twist | `label`, `speed`, `scale` |
| `SIGNAL_BEAM` | Central Cylinder column + expanding Ring shockwaves | Vertical energy beam firing upward with radial floor pulses | `label`, `speed`, `intensity` |
| `PENDULUM_ARC` | Suspended Spheres on thin Cylinder rods | Phase-shifted harmonic wave swing across aligned nodes | `label`, `speed`, `scale` |
| `GYRO_SPHERE` | Nested geodesic Wireframe Spheres | Opposite-direction spherical shell rotation with inner core glow | `label`, `speed`, `scale` |
| `CRYSTAL_CLUSTER` | Grouped hexagonal Prisms / Cones | Clustered mineral spires pulsing sequentially from center out | `label`, `intensity`, `scale` |
| `DATA_STREAM` | Vertical dashed Box / Capsule streaks | High-speed upward data packet flow in cylindrical columns | `label`, `speed`, `intensity` |
| `NODE_NETWORK` | Distributed Spheres + Line/Cylinder edges | Connected mesh graph with pulsing signal travel along edges | `label`, `labels`, `speed` |
| `SHIELD_DOME` | Segmented geodesic Hemisphere | Protective hex/triangle dome assembling piece by piece | `label`, `intensity`, `scale` |
| `HOURGLASS_FLOW` | Inverted dual Cones + particle Spheres | Continuous particle transfer from upper cone to lower cone | `label`, `speed`, `scale` |
| `STEP_PYRAMID` | Tiered concentric square Box platforms | Sequential bottom-to-top tier elevation and lock-in | `label`, `speed`, `scale` |
| `TORSION_BAR` | Stacked horizontal Box bars | Helical twist wave propagating vertically up the stack | `label`, `speed`, `intensity` |
| `RADAR_SWEEP` | Flat circular Disc + rotating wedge beam + ping Spheres | Sonar sweep revealing blips across a 3D tactical plane | `label`, `labels`, `speed` |
| `SINGULARITY_COLLAPSE` | Accretion Torus + dense central Sphere + inward particles | Gravitational pull drawing surrounding nodes into a tight core | `label`, `speed`, `intensity` |

---

## Part 2: LUKSO & Universal Profile Rigs (11)

| Action ID | Primary Shapes & Meshes | Concept & Visual Behavior | Supported Overrides |
| :--- | :--- | :--- | :--- |
| `UP_PROFILE_HUB` | Central Rounded Box profile card + 3 orbiting Sphere/Card nodes | Represents a **Universal Profile** anchoring assets, vaults, and permissions | `label`, `labels` (up to 3) |
| `LSP6_KEY_MANAGER` | Shielded Octahedron lock + concentric key-ring Torus + access nodes | Visualizes **LSP6 Key Manager** filtering and authorizing controller keys | `label`, `labels` (up to 4) |
| `LSP9_VAULT` | Armored segmented Cube vault + inner glowing core + outer ring | Depicts an **LSP9 Vault** isolating high-value assets from main profile interactions | `label`, `labels` (up to 3) |
| `LSP7_DIGITAL_ASSET` | Minted faceted Coin / Cylinder + orbital supply rings | Represents **LSP7 Digital Asset** (fungible token / divisible supply standard) | `label`, `labels` |
| `LSP8_IDENTIFIABLE_ASSET` | Distinct numbered Prism / Card tokens in a structured grid | Represents **LSP8 Identifiable Digital Asset** (unique NFTs with metadata) | `label`, `labels` (up to 4) |
| `LSP0_ERC725_ACCOUNT` | Dual-chamber core (`ERC725X` execution + `ERC725Y` storage) | Breaks down the **LSP0 Account** standard into execution and key-value storage | `label`, `labels` (2 nodes) |
| `LSP1_UNIVERSAL_RECEIVER` | Dish/funnel Torus receiver + incoming packet Spheres + reaction beams | Shows **LSP1 Universal Receiver** reacting automatically to incoming transfers | `label`, `labels` (up to 3) |
| `RELAY_TRANSACTION` | User node $\rightarrow$ Relayer bridge Cylinder $\rightarrow$ Blockchain target | Illustrates **Gasless / Meta-Transactions** executed via a Transaction Relayer | `label`, `labels` (3 stages) |
| `RECOVERY_GUARDIANS` | Central Profile core surrounded by 3–5 linked Guardian Shield nodes | Visualizes **Social / Multi-Guardian Recovery** restoring profile access | `label`, `labels` (up to 5) |
| `PERMISSION_MATRIX` | Grid of toggleable permission Tiles / Cubes with active highlight beams | Displays granular **Controller Permissions** (`SETDATA`, `CALL`, `TRANSFERVALUE`) | `label`, `labels` (up to 6) |
| `ECOSYSTEM_LUKSO_GRID` | Central `UP` hub connected to dApp, Marketplace, and Social nodes | Wide architectural view of a single **Universal Profile** across dApps | `label`, `labels` (up to 4) |

---