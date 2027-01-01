# ZERO PRESTIGE STUDIO: Rigs & Shapes Reference

> Generated from `ACTION_REGISTRY` in `src/studio/rigs/registry.js` by `npm run docs:rigs`. Do not edit by hand.

All **173 action rigs** (20 motion, 78 LUKSO / Universal Profile, 75 music) accepted in a cue sheet.

---

## Cue structure

```json
{
  "title": "01 LUKSO ARCHITECTURE",
  "accent": "#FF2975",
  "duration": 12,
  "transition": 0.5,
  "cues": [
    {
      "start": 0,
      "end": 4,
      "action": "UP_PROFILE_HUB",
      "caption": "On-screen caption text\nsecond line",
      "params": {
        "label": "CUSTOM PRIMARY LABEL",
        "labels": ["NODE A", "NODE B", "NODE C"],
        "speed": 1,
        "scale": 1,
        "intensity": 1,
        "transition": 0.5
      }
    }
  ]
}
```

The editor checks the sheet as you type and lists problems under it. **Errors** (bad JSON, unknown action, `start` not before `end`, wrong types) stop the sheet from being applied. **Warnings** (overlapping cues, gaps where the stage is empty, cues cut off by `duration`, params that are clamped, ignored or do nothing on that rig, unknown `shape` names) still apply, but are probably not what you meant. Cue times are half-open: a cue runs from `start` up to but not including `end`, so a cue that starts at 3.0 takes over from one that ends at 3.0 on exactly that frame. If cues overlap, the one listed first is shown.

## Params that work on every rig

| Key | Type | Range | Effect |
| :--- | :--- | :--- | :--- |
| `speed` | number | 0.1 to 5 (default 1) | Multiplies continuous motion: spin, pulse, orbit, wave. Does not change cue timing, the 0 to 1 progress of rise, split and travel moves, or audio-driven motion. |
| `scale` | number | 0.2 to 3 (default 1) | Uniform scale of the rig. The camera is not scaled. |
| `intensity` | number | 0.2 to 3 (default 1) | Multiplies the bloom glow for the duration of the cue. `NODE_IGNITE` also scales node emission. |
| `react` | number | 0 to 3 (default 1) | How strongly the cue follows a loaded voiceover or track: the glow swells and the rig pulses slightly with the loudness. `0` turns audio reactivity off for the cue. Has no effect when no audio is loaded. |
| `transition` | number | 0 to 3 (default 0.5) | Seconds the camera takes to ease into this cue, and the previous rig takes to crossfade into it. `0` is a hard cut. Overrides the sheet-level `transition`. See Cue transitions below. |

## Badge overrides (LUKSO rigs only)

The 78 LUKSO / Universal Profile rigs draw text badges. The 20 motion rigs and 75 music rigs have no text, so `label` and `labels` do nothing there.

| Key | Type | Effect |
| :--- | :--- | :--- |
| `label` | string | Replaces the primary badge text. |
| `labels` | string[] | Replaces the secondary badges in the order listed in each rig's row. Missing or blank entries keep their defaults. |

Text is uppercased automatically.

---

## Motion & geometry rigs (20)

| Action ID | What you see | Rig-specific `params` |
| :--- | :--- | :--- |
| `MONOLITH_RISE` | Obsidian monoliths rise from below the frame with a staggered ease. | shape: slab \| pillar \| hexagon \| blade (default slab)<br>count: 1-5 (default 3) |
| `CARTOGRAPHY_TRACE` | Grid floor with a glowing route that traces forward while the camera drifts. | none |
| `NODE_IGNITE` | Five nodes ignite one emissive burst at a time. | shape: octahedron \| cube \| sphere \| icosahedron \| pyramid (default octahedron)<br>intensity: also scales node emission (default 1) |
| `SIGNAL_ARC` | Pulses travel along curved arcs between the five nodes. | shape: octahedron \| cube \| sphere \| icosahedron \| pyramid (default octahedron) |
| `CAMERA_ORBIT_PUSH` | Node network seen through a camera that orbits and pushes in. | none |
| `VAULT_LOCK` | Icosahedron core while two rings rotate into a locked alignment. | none |
| `HOLD_RESOLVE` | Vault settles to a near-still hold while the camera eases back. | none |
| `PRISM_SPLIT` | Six prism blocks fan out from the center into a rotating ring. | none |
| `CHAMBER_SCAN` | Wireframe chamber around an octahedron with a scan plane sweeping up. | none |
| `GRAVITY_CONVERGE` | Twenty-eight tetrahedron shards are pulled inward into a glowing core. | none |
| `WAVEFORM_PULSE` | Thirteen bars. With a voiceover or track loaded they show its real loudness, rippling outward from the center; without audio (or with react 0) they run a synthetic wave. | none |
| `HELIX_SPIRAL` | Double-helix of octahedra spiralling upward. | none |
| `ORBITAL_ATOM` | Pulsing core with three tilted electron orbits. | none |
| `PORTAL_TUNNEL` | Eight wireframe frames rush toward the camera like a tunnel. | none |
| `DATA_MATRIX` | 3x3x3 cube of cells with a pulse wave running through it. | none |
| `CROWN_HALO` | Spiked crown and halo lift into frame while rotating. | none |
| `SHATTER_SCATTER` | Thirty shards burst outward from the center and tumble. | none |
| `RINGS_ASCEND` | Six concentric rings rise into a stacked formation. | none |
| `PENDULUM_SWING` | Three pendulums swinging out of phase. | none |
| `GRID_RIPPLE` | 7x7 column grid with a radial ripple. | none |

## LUKSO & Universal Profile rigs (78)

| Action ID | What you see | Rig-specific `params` |
| :--- | :--- | :--- |
| `LUKSO_NETWORK` | Network core with a ring and three satellite concept badges. | label, labels. label: "LUKSO NETWORK"; labels: "LYX NATIVE", "LSP STANDARDS", "CREATIVE ECONOMY" |
| `UP_PROFILE_HUB` | Universal Profile hub with three orbiting data nodes. | label, labels. label: "UNIVERSAL PROFILE"; labels: "LSP3 METADATA", "LSP7 / LSP8 ASSETS", "SOCIAL GRAPH" |
| `KEY_MANAGER_GATE` | Controller key passes a pulse through the LSP6 Key Manager to the profile. | label, labels. label: "LSP6 KEY MANAGER"; labels: "CONTROLLER KEY", "UNIVERSAL PROFILE" |
| `PERMISSION_MATRIX` | LSP6 permission list: three rows enabled, one locked. | label, labels. label: "LSP6 PERMISSIONS"; labels: "SIGN MESSAGES", "SET DATA KEYS", "CALL CONTRACTS", "TRANSFER VALUE" (": ON" / ": LOCKED" is appended automatically) |
| `LSP9_VAULT_SPLIT` | Main identity and an LSP9 vault cage slide apart. | label, labels. label: "MAIN IDENTITY"; labels: "LSP9 VAULT" |
| `MULTICALL_BATCH` | Three separate calls merge into one batched transaction. | label, labels. label: "1-CLICK MULTICALL"; labels: "1. APPROVE", "2. SWAP", "3. STAKE" |
| `RELAY_GASLESS` | A transaction pulse flows from the user through a relayer to the chain. | label, labels. label: "RELAYER SERVICE"; labels: "USER (0 LYX GAS)", "EXECUTED ON LUKSO" |
| `ASSET_RECEIVE_FLOW` | An asset token travels into a Universal Receiver hook. | label, labels. label: "LSP1 UNIVERSAL RECEIVER"; labels: "LSP7 / LSP8 ASSET" |
| `SOCIAL_GRAPH_LINK` | Linked profile nodes pulsing as a social graph. | label only. label: "LSP26 SOCIAL GRAPH" (no secondary badges) |
| `SEED_VS_UP_COMPARE` | Fragmented EOA boxes next to a single smart-account core. | label, labels. label: "SMART ACCOUNT"; labels: "FRAGMENTED EOAS" |
| `ONCHAIN_REGISTRY` | Four registry key slabs slide up in sequence. | label, labels. label: first slab "LSP3: PROFILE DATA"; labels: "LSP4: TOKEN METADATA", "LSP12: ISSUED ASSETS", "ERC725Y: STORAGE" |
| `SINGLE_KEY_VAULT` | One key slides into a vault, then snaps, and what the vault held falls away. | label, labels. label: "ONE KEY"; labels: "LOSE IT, LOSE ALL" |
| `GAS_SPONSOR` | Signature packets flow from your steady seal into a relayer's tank, which drains as it pays the gas. | label, labels. label: "RELAYER PAYS GAS"; labels: "YOU KEEP CONTROL" |
| `GAS_ALLOWANCE` | A stack of cells, the sponsor's cover, runs down one by one; when it is empty the send is blocked. | label, labels. label: "SPONSOR COVERS GAS"; labels: "NO COVER, NO SEND" |
| `COIN_VS_ITEM` | Identical coins split apart and merge back on one side; one faceted, serial-tagged item stays whole on the other. | label, labels. label: "LSP7 COINS"; labels: "LSP8 UNIQUE ITEM" |
| `TOKEN_CARD` | A token card fills in its name, creators and an image link; the link points off to a separate file. | label, labels. label: "LSP4: TOKEN DETAILS"; labels: "NAME + CREATORS ONCHAIN", "IMAGE: LINKED FILE" |
| `PROFILE_SHELVES` | Two shelves on a profile: tokens it made slide in from the left, tokens it received slide in from the right. | label, labels. label: "LSP5: RECEIVED ASSETS"; labels: "LSP12: ISSUED ASSETS" |
| `RECEIVER_REACT` | A token lands on a profile, the profile pulses, and a response travels back to the sender. | label, labels. label: "LSP1 REACTS"; labels: "ASSET ARRIVES" |
| `PROFILE_PAGE` | A profile card (avatar, name, bio) widens into a page header and four tiles fill in under it. | label, labels. label: "LSP28: THE GRID"; labels: "YOUR PROFILE PAGE" |
| `TILE_TYPES` | Five tiles slide in, each drawn as a different kind: mini-app window, text, image, QR code and social post. | label, labels. label: "TILE TYPES"; labels: "MINI-APPS, TEXT, IMAGES, QR" |
| `MINI_APP_FRAME` | A web app window settles inside a profile tile and keeps running, its bars moving, inside the tile's border. | label, labels. label: "IFRAME TILE"; labels: "WEB APP IN YOUR PROFILE" |
| `GRID_KEY_POINTER` | One key leads to a hash-and-link tag, which leads to the JSON file that holds the layout. | label, labels. label: "LSP28 KEY"; labels: "HASH + LINK", "JSON FILE" |
| `SETDATA_GATE` | A key carrying the SETDATA token passes a gate and rewrites a tile; a key without it is turned back; an eye reads the grid freely. | label, labels. label: "SETDATA PERMISSION"; labels: "ANYONE CAN READ" |
| `PRIVATE_TAB` | The app view of a private tab is covered by a lock, while the same tab's data on the chain stays open and an eye reads it. | label, labels. label: "PRIVATE IS A HINT"; labels: "ONCHAIN DATA IS PUBLIC" |
| `BUILDING_BLOCKS` | One coin turns on the left while six studded blocks drop in and snap together into a wall on the right. | label, labels. label: "LYX COIN"; labels: "LSP STANDARDS" |
| `CONTRACT_ACCOUNT` | A bare key with an address tag, and beside it a contract box whose lines of code are scanned by a running highlight. | label, labels. label: "SMART CONTRACT"; labels: "CODE, NOT JUST A KEY" |
| `PROFILE_TRAVELS` | Three differently laid-out app windows; one profile mark hops from window to window and stays lit in each. | label, labels. label: "ONE PROFILE"; labels: "EVERY APP" |
| `APP_SCOPE` | An app key circles an outer ring writing posts, then dives at the coin chest in the middle and bounces off the barrier ring. | label, labels. label: "POSTING APP"; labels: "DATA: YES. COINS: NO." |
| `AGENT_REVOKE` | An agent works over a key-tether to the profile, packets flowing. The tether is cut, the key drops, and the agent drifts away while the profile stays lit. | label, labels. label: "AGENT KEY"; labels: "REVOKE ANYTIME" |
| `OWNER_ROOT` | One owner key on top, three controllers hanging from it, the profile below: authority packets flow down from the owner. | label, labels. label: "YOU STAY IN CHARGE"; labels: "OWNER KEY ON TOP" |
| `PROFILE_SURVIVES` | A profile core ringed by four controller keys. One key flickers, goes dark and drifts away; the core and the other keys stay lit. | label, labels. label: "ONE KEY LOST"; labels: "PROFILE STAYS" |
| `GUARDIAN_THRESHOLD` | Five guardians stand over a five-cell meter. A threshold marker settles after the third cell; three guardians light up and fill the first three cells. | label, labels. label: "GUARDIANS"; labels: "THRESHOLD, E.G. 3 OF 5" |
| `RECOVERY_KEY_SCOPE` | A dark, sleeping key beside a panel of five permission switches; only the two that swap controllers are on. | label, labels. label: "RECOVERY CONTRACT"; labels: "SWAP CONTROLLERS ONLY" |
| `GUARDIAN_PICKS` | Three of five guardians each send a beam to the same new key; then a stored hash and the plain secret show the same pattern and an equals sign lights. | label, labels. label: "SAME NEW KEY"; labels: "SECRET MATCHES" |
| `KEY_SWAP` | The old controller key slides out of its slot and goes dark; the new key slides in from the other side and the slot's pips light. | label, labels. label: "OLD KEY OUT"; labels: "NEW KEY IN" |
| `SAME_ADDRESS` | An address tag, three assets and a history line that runs unbroken through the key-swap marker: nothing changes. | label, labels. label: "SAME ADDRESS"; labels: "SAME ASSETS, SAME HISTORY" |
| `FOLLOW_REGISTRY` | One contract block at the top; three different apps (list, tiles, chart) link to it one after another, then read packets run from the contract to each app. | label, labels. label: "LSP26"; labels: "ONE SHARED REGISTRY" |
| `TWO_LISTS` | A profile in the middle. The follows list (three rows, arrows leaving the profile) builds on the left first; then the followers list (four rows, arrows pointing at the profile) on the right. | label, labels. label: "FOLLOWS"; labels: "FOLLOWERS" |
| `FOLLOW_CALL` | A profile and a plain wallet each send a follow packet to the registry; an entry appears for each. The profile then unfollows: a dark packet goes up and its entry shrinks away. | label, labels. label: "FOLLOW / UNFOLLOW"; labels: "ANY ADDRESS" |
| `FOLLOW_BATCH` | Five follow packets stack up beside a profile, one crate closes round all five, the crate slides to the registry as a single move, and the five entries land together. | label, labels. label: "FOLLOW MANY"; labels: "ONE TRANSACTION" |
| `FOLLOW_NOTIFY` | A follower sends a follow to the registry; the registry sends a notification on to the profile, whose receiver rings pulse; a reply packet then runs back to the follower along a lower path. | label, labels. label: "NOTIFICATION"; labels: "PROFILE CAN REACT" |
| `FOLLOW_COUNTS` | Two counters tick up cell by cell (followers taller than following) while a window steps down a nine-row list one page of three rows at a time, lighting the rows it is on. | label, labels. label: "COUNTS"; labels: "PAGED LIST" |
| `FIXED_CODE` | A sealed block with three filled function slots and one empty one. A new call goes for the empty slot and bounces off the seal twice, with a cross each time; the slot stays empty. | label, labels. label: "FIXED CODE"; labels: "NO NEW FUNCTIONS" |
| `CALL_FORWARD` | A known call lands on one of the profile's own slots and the slot lights. An unknown call matches no slot, so the profile hands it along a chute to an extension block, which lights when it arrives. | label, labels. label: "LSP17 EXTENSION"; labels: "UNKNOWN CALL FORWARDED" |
| `SELECTOR_MAP` | A storage table of three rows, each a function id chip with its own bar pattern; one after another each row links across to its own extension (a box, an octahedron, a dodecahedron). A packet then runs along the second row. | label, labels. label: "ONE ENTRY PER FUNCTION"; labels: "POINTS TO AN EXTENSION" |
| `PLUG_IN_EXTENSION` | A key with two permission switches (ADDEXTENSIONS, CHANGEEXTENSIONS). The switches light one after the other; only then does the extension module move up and plug into the profile's socket, which lights once it is seated. | label, labels. label: "ADDEXTENSIONS"; labels: "CHANGEEXTENSIONS" |
| `CALLER_APPENDED` | A call packet runs from a caller to the profile; there a caller chip and a value coin clip on behind it. The packet runs on to the extension with both chips, the extension lights, and a small profile mark shows who it sees as the sender. | label, labels. label: "CALLER + VALUE APPENDED"; labels: "EXTENSION SEES THE PROFILE" |
| `EXTENSION_TRUST` | A sealed core with a lit ring (the code never changes) and four extension modules linked around it. Each puts on a small copy of the core's shape (it acts as the profile); then one is flagged with a triangle and pulses. | label, labels. label: "CODE NEVER CHANGES"; labels: "TRUST EACH EXTENSION" |
| `MUTUAL_ADDRESS` | A profile and a Key Manager side by side, each with an empty address slot above it and an arrow to the other. A packet starts out from each along its arrow, stops half-way and turns back, again and again; the slots never fill. | label, labels. label: "NEEDS THE OTHER'S ADDRESS"; labels: "PROFILE + KEY MANAGER" |
| `LINKED_DEPLOY` | One call packet drops into a factory block; the profile and the Key Manager come out of it together, side by side, and a link between them closes with a lit seal. | label, labels. label: "LSP23 FACTORY"; labels: "ONE CALL, TWO CONTRACTS" |
| `ADDRESS_PREVIEW` | Two ghost outlines (a profile and a Key Manager) appear first, then an address tag over each; only then do the solid contracts fill the outlines. The tags never change. | label, labels. label: "ADDRESSES KNOWN FIRST"; labels: "THEN DEPLOYED" |
| `OWNERSHIP_HANDOFF` | A module block owns the new profile first, over a lit link, while setup marks appear on the profile; then that link goes out and a new one joins the profile to the Key Manager, which gets a seal. | label, labels. label: "POST-DEPLOYMENT MODULE"; labels: "THEN TO KEY MANAGER" |
| `SETUP_BUNDLE` | Three items wait above a profile block: a profile card, a receiver plug and a key with permission switches. They go into the profile one after another, each lighting one mark on it. | label, labels. label: "SETUP DATA"; labels: "INFO, RECEIVER, PERMS" |
| `CHAINS_MATCH` | Two chain panels, each with a factory block. The same call drops into both, the same address tag lands in both, and then an equals sign lights between them. | label, labels. label: "SAME INPUTS, SAME ADDRESS"; labels: "LSP16 + LSP23 SALT" |
| `OWNER_DETOUR` | A caller and a profile with a crossed-out straight line between them. A call packet in a wire shell goes up to the Key Manager block, loses the shell there, and goes on down to the profile. | label, labels. label: "OLD WAY"; labels: "VIA THE KEY MANAGER" |
| `DIRECT_CALL` | Two different call packets go straight from a caller into the profile along their own rails, taking turns, while the Key Manager block sits to the side, idle, with nothing near it. | label, labels. label: "LSP20"; labels: "CALL THE PROFILE" |
| `FORWARD_TO_OWNER` | A call packet runs from a caller to the profile and stops there, held as an outline. A lit copy then runs from the profile on to the Key Manager block, again and again. | label, labels. label: "NOT THE OWNER"; labels: "FORWARDED TO OWNER" |
| `CALL_CHECKLIST` | A Key Manager panel with four rows, each with its own symbol (key, list, coin, data bars) and a tick that lights in turn: permissions, allowed calls, value, calldata. | label, labels. label: "PERMISSIONS, ALLOWED CALLS"; labels: "VALUE, CALLDATA" |
| `MAGIC_VALUE_GO` | A profile holds a call as an outline above it. A lit token travels from the Key Manager block to the profile; only when it arrives does the held call turn solid and a ring light around the profile. | label, labels. label: "LSP20 MAGIC VALUE"; labels: "RETURNED TO RUN THE CALL" |
| `POST_CALL_CHECK` | A profile and a Key Manager with two tick slots above the Key Manager. The first tick lights early; the call runs inside the profile; a result packet goes back to the Key Manager, and only then does the second tick light. | label, labels. label: "AFTER THE CALL"; labels: "RESULT CHECKED" |
| `ONE_STEP_LOSS` | A crown slides in one move from an owner block to an address block that nobody controls. When it lands the block's core goes dim and a crack crosses it, and the owner is left with nothing. | label, labels. label: "ONE STEP"; labels: "MISTYPED, CONTROL LOST" |
| `PENDING_OWNER` | The owner's crown stays on the owner. A packet runs to the new address, which gets only a ghost crown outline and a ring marking it as pending. | label, labels. label: "STEP 1: TRANSFEROWNERSHIP"; labels: "PENDING OWNER, NOT OWNER" |
| `ACCEPT_SWITCH` | A crown sits on the old owner, with a ghost outline on the pending owner. A packet goes from the pending owner to a lever between them; the lever flips, and only then does the crown slide across to the new owner. | label, labels. label: "STEP 2: ACCEPTOWNERSHIP"; labels: "CONTROL CHANGES HERE" |
| `NEVER_ACCEPTS` | The crown stays on the owner. The pending block stays dark with only a ghost crown, and a clock between them keeps going round while nothing happens. | label, labels. label: "NO ACCEPT"; labels: "CONTROL STAYS" |
| `TRANSFER_NOTICE` | A packet runs from the owner block to a contract block with a receiver socket on its face. When it arrives the socket pulses, and a lit exclamation mark appears above the contract. | label, labels. label: "LSP1 NOTIFICATION"; labels: "PENDING TRANSFER" |
| `RENOUNCE_TWO_STEP` | An owner holds a crown. Call one lights a pip and starts a bar filling along a track; when it is full, call two lights the second pip, and only then does the crown lift off and vanish, leaving a block with no owner. | label, labels. label: "RENOUNCE: TWO CALLS"; labels: "WAIT, THEN NO OWNER" |
| `SILENT_TRANSFER` | A token runs from a wallet block to a contract block. A ledger bar under the contract fills, but the contract's socket and core stay dark and a cross lands over the socket: the recipient is never called. | label, labels. label: "ERC-20 TRANSFER"; labels: "RECIPIENT NEVER CALLED" |
| `RECEIVER_SOCKET` | A socket block with a slot on each side. A diamond tag (the typeId) arrives from the left, then a data crate from the right; once both are seated an event ring fires outward. | label, labels. label: "UNIVERSALRECEIVER"; labels: "TYPEID + DATA" |
| `TYPEID_TAGS` | Three packets of three different shapes run one after another into a socket block. Each carries its own tag with a different bar pattern, and a copy of its tag is pinned in a log row above once it lands. | label, labels. label: "TYPEID = HASH OF A NAME"; labels: "TOKENS · LYX · FOLLOW" |
| `TRANSFER_HOOK` | Two contract blocks with receiver sockets. A token runs from the sender to the recipient and both sockets pulse. A second token runs from the sender to a plain wallet with no socket: only the sender's socket pulses and the wallet stays dark. | label, labels. label: "CALLS BOTH SIDES"; labels: "WALLET: NO CALL" |
| `DELEGATE_SWAP` | A call packet reaches a profile block and is passed along a rail to a delegate module in a slot, which pulses. Then the module is swapped for a different shape and a second packet is passed to the new module. The profile never changes. | label, labels. label: "RECEIVER DELEGATE"; labels: "ADDRESS CAN CHANGE" |
| `ACCEPT_OR_REJECT` | A tall delegate block across two lanes. A diamond asset runs in and is taken into the block, and a tick lights beside its lane. A cube asset runs to the block's face, stops there and goes dim, and a cross lights beside its lane. | label, labels. label: "ACCEPT OR REVERT"; labels: "REVERT TO REJECT" |
| `OWNED_LIST` | A profile block linked to a list frame. Address chips fill the list one after another, each with a ring mark for a token or a diamond mark for an NFT. | label, labels. label: "RECEIVED ASSETS"; labels: "LSP5 LIST" |
| `ASSET_MAP` | A list of three address chips linked to three map entries, each with a type tag and an index mark. A candidate chip for an address already listed rises toward the list; its map entry pulses and the candidate stops short and goes dim, so the list stays at three. | label, labels. label: "MAP KEY PER ASSET"; labels: "TYPE TAG, NO DUPLICATES" |
| `AUTO_REGISTER` | A token rises into a profile block; its socket pulses and a call is passed to a delegate module, which pulses. A write packet runs from the module to a list frame with two chips, and a third chip appears in the empty slot. The owner makes no call. | label, labels. label: "LSP1 DELEGATE"; labels: "ADDS THE ENTRY" |
| `ENTRY_REMOVED` | A profile block linked to a list of three chips, each with three balance segments. Three packets rise out of the profile one after another, each draining one segment of the middle chip. A ring zero shows, then that chip shrinks away while the other two stay put. | label, labels. label: "BALANCE ZERO"; labels: "ENTRY REMOVED" |
| `ISSUED_LIST` | A creator profile with a trunk and elbow branches to three issued token blocks of three different shapes. For each asset a branch grows, the block appears, then an entry with the same shape mark joins the creator's list on the right. | label, labels. label: "ISSUED ASSETS"; labels: "LSP12 LIST" |
| `CROSS_LINK` | A token (octahedron) sends a packet to its creator profile, which pulses; a second packet runs on to the creator's list of three chips. The chip with the same shape mark lights with a frame and a tick. A second, dim token of a different shape sits unlinked and never lights. | label, labels. label: "TOKEN > CREATOR > LIST"; labels: "CHECK THE CROSS-LINK" |

## Music rigs (75)

Built to sit under a song. With a track loaded in the voiceover slot they follow its loudness (`react` sets how much; `react: 0` uses the built-in pattern). Without audio they still move.

| Action ID | What you see | Rig-specific `params` |
| :--- | :--- | :--- |
| `VINYL_RECORD` | A record spinning on a turntable. The vinyl look has grooves and a tonearm that settles on the record; the disc look is a CD with a mirror band. The spin kicks with the audio. | style: "vinyl" (default) or "disc" |
| `EQ_LED_BARS` | Ten columns of LED segments that fill from the bottom in a rich pink, each with a brighter peak segment that falls back slowly. With audio loaded they follow its loudness; without, they run a synthetic pattern. | none |
| `RADIAL_EQ_HALO` | Forty-eight bars around a ring, mirrored left and right, that grow outward with the loudness while the whole halo turns slowly. Without audio they run a synthetic wave. | none |
| `SUBWOOFER_CONE` | A speaker cone that pushes toward the camera on every hit, with rings spreading out from it. Hits follow the loudness of the audio; without audio they land on a steady beat. | none |
| `DRUM_PAD_MATRIX` | A 4x4 drum machine: a playhead steps through sixteen pads. The nine armed pads keep a dim fill so the pattern reads, and light up and pop when the playhead lands. With audio loaded, harder hits pop higher. | bpm: 40 to 200 (default 96) |
| `CASSETTE_REELS` | A cassette with turning reels. The tape winds from the left reel to the right over the length of the cue, so the left spool shrinks and the right one grows. | none |
| `MIXER_FADERS` | Six channel strips: each fader cap slides to its own level and each knob turns. With audio loaded the faders ride the loudness at slightly different delays; without audio they drift on their own. | none |
| `VU_NEEDLE` | Two analogue VU meters, left and right. The needle jumps up with the loudness and falls back slowly, like a real meter; the last three ticks are the hot zone. Without audio the needles swing on their own. | none |
| `OSCILLOSCOPE` | A scope screen with a grey graticule and a thick live trace. The trace gets taller with the loudness (older audio to the left, the newest on the right); without audio it is a steady synthetic wave. | none |
| `CHORD_PRISM` | A beam enters a turning prism and splits into three notes. The notes light up one after another (an arpeggio) and every fourth step all three ring together. With audio loaded, louder passages make the notes swell. | bpm: 40 to 200 (default 96) |
| `MICROPHONE` | A studio condenser microphone behind a pop filter. Rings of sound leave the grille and spread toward the viewer, and the grille bars light from the bottom up with the loudness. Without audio it hums on a steady synthetic level. | none |
| `KEYBOARD_ROLL` | A piano keyboard with a piano roll falling onto it. One note lands per beat, the key under it is pressed and lights up, and the notes widen with the loudness. A fixed 16-step melody, so it is the same on every pass. | bpm: 40 to 200 (default 96) |
| `SYNTH_KNOBS` | A synth panel with four rotary knobs. Each has a ring of ticks that light up to its value. With audio the knobs follow the loudness, each a little behind the one before; without audio they sweep slowly on their own. | none |
| `METRONOME` | A pyramid metronome. The arm swings once per two beats, ticking on each side, and the lamp flashes on every beat. With audio loaded, louder passages swing the arm wider. | bpm: 40 to 200 (default 96) |
| `HEADPHONES` | A pair of over-ear headphones seen from the front. The speaker discs swell with the loudness and rings of sound spread out of each ear cup. Without audio they pulse on a steady synthetic beat. | none |
| `STEP_RING` | A 16-step sequencer laid out as a ring. A hand sweeps round once per bar; armed steps keep a dim fill and light up when the hand reaches them. The hub swells with the loudness. | bpm: 40 to 200 (default 96) |
| `DAW_TIMELINE` | A DAW arrangement view: four tracks of clips and a playhead that sweeps left to right, looping every four bars. Clips under the playhead light up and grow taller with the loudness. | bpm: 40 to 200 (default 96) |
| `RADIO_DIAL` | A radio tuner. The needle starts off the station, hunts back and forth and locks on to params.freq (88 to 108, default 101.0). Once locked, the five signal lights follow the loudness. | freq: 88 to 108 (default 101.0) |
| `DJ_DECKS` | Two turntable platters with a crossfader under them. The platters spin at slightly different speeds, the crossfader slides from side to side, and the level lights above each deck follow the loudness. | none |
| `GUITAR_STRINGS` | Six guitar strings over a fretboard, strummed once a beat, with the chord shape changing every four beats. Upright in vertical video, lying flat in wide. With audio loaded, louder passages swing the strings further. | bpm: 40 to 200 (default 96) |
| `SOUND_TUNNEL` | Six-sided rings fly out of the distance and past the viewer, twisting as they come, with a bright core that hits on the beat. With audio loaded, louder passages push the near rings wider. | bpm: 40 to 200 (default 96) |
| `LASER_HARP` | A harp of upright light beams. On every beat one is plucked: it stops at the finger with a spark, and the lit chord changes every four beats. With audio loaded, louder passages make the spark bigger. | bpm: 40 to 200 (default 96) |
| `STAGE_LIGHTS` | Stage lamps on a truss throw beams that sweep the floor, and the lamps hit on the beat, every other one in turn. With audio loaded, louder passages brighten the beams. | bpm: 40 to 200 (default 96) |
| `CROWD_LIGHTS` | Rows of a crowd in front of a stage, jumping on the beat and waving lit phones while spotlights swing above. With audio loaded, louder passages make them jump higher. | bpm: 40 to 200 (default 96) |
| `PATCH_BAY` | A patch bay: cables hang between sockets, a signal runs down each one and kicks the socket it reaches, and the patch is rewired every eight beats. With audio loaded, louder passages swell the signals. | bpm: 40 to 200 (default 96) |
| `DRUM_KIT` | A drum kit seen from the front playing a trap pattern: each drum jumps and each cymbal shakes when it is hit. With audio loaded, louder passages hit harder. | bpm: 40 to 200 (default 96) |
| `CLOSING_BELL` | A big bell swinging from its bar, with sound spreading from both sides of it and paper falling around it. It swings harder when the song is loud. For an ending, a launch or the close of a year. | none |
| `CHAT_BUBBLES` | A group chat: two short messages pop in, then one very long message whose lines write themselves, while someone else starts typing. For lines about a chat, a post or word getting round. | none |
| `LONG_POST` | One long post being typed: line after line appears behind a blinking cursor and the page scrolls to keep up. For lines about writing, reading or a story that would not end. | none |
| `VICTORY_LAP` | A bright trail runs one lap of a track while a cup rises in the middle, and paper falls when the lap is done. For a win, a milestone or a finished year. | none |
| `WEEK_LOOP` | Seven days in a ring light up one by one while an arrow sweeps round and comes back to the start, then it all goes again. For a week passing, a comeback or a habit. | none |
| `TASTE_GEM` | Question marks circle a turning gem and drop away one by one, then the gem throws light. For being doubted and being right about it. | none |
| `YEAR_CALENDAR` | A calendar page of twelve months that light up and get ticked one after another until the year is full, then paper falls. For a year in review. | none |
| `TOAST_GLASSES` | Two glasses swing together and clink on the beat, with a splash of light and drops flying off the rim. For cheers, thanks and celebrations. | none |
| `FIREWORKS` | Rockets climb and burst one after another, bigger when the song is louder. For New Year, a finale or a big announcement. | none |
| `PHONE_CROWD` | A phone whose screen fills with faces one by one while hearts float up off it. For community, followers, comments or a group online. | none |
| `GM_SUNRISE` | The sun rises over the horizon with its rays out, and a big GM drops in above it. For good mornings and new beginnings. | none |
| `DIP_CLIMB` | A candle chart that drops hard, sits at the bottom and then climbs past where it started. For a rough patch that turned around. | none |
| `BLOCK_TOWER` | Blocks drop one by one and stack into a tower, then a flag goes up on top. For builders, progress and putting something together. | none |
| `PEOPLE_CIRCLE` | People appear one at a time round a circle and link up with each other and the light in the middle. For friends, a team or a whole community. | none |
| `CHAIN_RESCUE` | A chain drops to a block that has sunk under the waves and hauls it back up into the light. For a rescue, a recovery or something that held. | none |
| `COIN_STACK` | Coins drop one at a time onto three stacks that grow taller. For saving, building up and stacking what you can. | none |
| `CHEER_CLAP` | Two open hands clap together and light bursts from where they meet. Wide video has three pairs. For applause, cheers and hype. | none |
| `FIRM_GRIP` | Two jaws close on a coin and hold it still while arrows fall past. For holding on, not selling and keeping your nerve. | none |
| `HEAD_QUESTIONS` | A head in the middle while question marks pop up in bubbles all round it and it shakes off the noise. For doubters, questions and overthinking. | none |
| `HUSH_AND_ROAR` | Sound bars that sit low under a moon and then jump high under a sun, taking turns. For quiet days and loud days, or any steady routine with highs and lows. | none |
| `WAKE_UP_CALL` | An alarm clock rings and shakes while a phone beside it lights up with new messages. For mornings, routines and showing up every day. | none |
| `LOW_POINT_RIDE` | A roller coaster car drops to the bottom of the track and climbs again, with the rider still in it. For hard times sat through. | none |
| `HAND_SHAKE` | A price tag falls out of the way and two arms come in from the sides to shake hands, with hearts rising. For people over money and meeting your crowd. | none |
| `RAIN_TOAST` | A single glass is raised while it rains from a cloud above, then the rain stops and light breaks out. For the hard days worth a toast too. | none |
| `BAG_AND_PLAN` | A bag of money flies away while a pinned plan stays put and draws its route again. For losing money but not the idea. | none |
| `CORK_POP` | A bottle shakes, the cork shoots out and fizz sprays after it. Wide video has a bottle from each side. For celebrations and the countdown moment. | none |
| `SPARKLER_TRAILS` | Sparklers trace loops of light across the frame and throw sparks from their tips. For new year, night parties and outros. | none |
| `LONG_TABLE` | A long table seen from above fills with plates, glasses and people round it. For dinners, gatherings and good people near. | none |
| `MARQUEE_SIGN` | A theatre sign with bulbs chasing round its edge and a big play button in the middle. For out now, premieres and links. | none |
| `TILTING_ROOM` | A room of frames that leans one way and snaps back on the beat, further in loud parts. For a hard verse or a drop. | none |
| `FRACTURED_GRID` | A floor grid running to a low sun, cracked down the middle; the break jumps with the beat. | none |
| `STROBE_BEAMS` | Lamps overhead throwing beams that sweep and cut in and out on the beat. For a club drop. | none |
| `OFFBEAT_FIGURE` | A head and shoulders with two echoes slipping out of step behind it, and torn lines beside them. | none |
| `SILK_CURRENT` | Ribbons of light flowing across the frame and swelling with the song. For a smooth, floating verse. | none |
| `ZITHER_STRINGS` | Long strings on movable bridges, plucked one after another so each one ripples. | none |
| `RISING_LANTERNS` | Paper lanterns drifting up and glowing brighter with the song. For a quiet lift or a wish. | none |
| `MOON_WATER` | A moon over still water, with rings opening below it and its broken reflection. | none |
| `OPEN_ROAD` | A road running to a sun on the horizon, its centre line rushing towards you. | none |
| `HANDS_UP` | Raised hands swaying together and jumping higher in loud parts. For a chorus everyone sings. | none |
| `HEART_PULSE` | A heart beating inside hearts that spread outwards, with a pulse line running through. | none |
| `OPENING_DOORS` | Doorways one behind another, the nearest swinging open onto rising sparks. For a new path or a first step. | none |
| `BOWED_CELLO` | A cello played by a moving bow, its sound spreading to both sides. For strings, piano and slow feeling. | none |
| `MORNING_WINDOW` | A window as the morning comes: the sun climbs behind it and light falls across the room. | none |
| `WARM_CUP` | A warm cup with steam curling up from it. For a morning, a pause or something small and good. | none |
| `SPROUT` | A seedling coming up and opening its leaves, roots spreading under it. For growth and starting again. | none |
| `VOICES_JOINING` | Many separate voices running together into one strong wave. For community, a choir or a shared chorus. | none |
| `LINKED_GLOBE` | A turning globe with points on it joining up. For a worldwide release or a community reaching out. | none |
| `MOSAIC_TILES` | Scattered tiles flying in to make one picture, then shimmering with the song. For many people making one thing. | none |
| `PROFILE_ASSEMBLE` | A profile card putting itself together: picture, name, then its pieces. For saying this is yours. | none |

---

## Cue transitions

Each rig has its own camera shot: most use the default front view, while `CARTOGRAPHY_TRACE`, `CAMERA_ORBIT_PUSH` and `HOLD_RESOLVE` move it. When one cue hands over to the next, nothing jumps. The camera eases (slow in, slow out) from where the previous shot ended to the new cue's shot, and the previous rig crossfades into the new one, both over `transition` seconds, default 0.5. The old rig is drawn at the end of its cue and keeps its time-based motion going while it fades. A cue that follows a gap fades in from an empty stage; the first cue of the clip starts fully on screen; a cue followed by a gap still cuts to the empty stage.

- Set `"transition"` at the top of the sheet for every cue, or in a cue's `params` to override it. `0` gives a hard cut.
- The camera sweeps around the subject on an arc instead of cutting a straight line through the middle of the scene, so a swing from one side to the other keeps its distance.
- A transition is limited to the time its cue is on screen. A 3 second transition on a 1 second cue becomes 1 second, so the camera and the fade have always arrived by the time the next cue takes over and nothing pops. The editor warns when an explicit `transition` is longer than its cue.
- The camera holds still through a gap between cues. The first cue has nothing to ease from.
- It is a pure function of time, so scrubbing, preview and export show the same camera and the same fade.

## Captions

A cue's `caption` is shown while the cue is on screen, in a dark box sized to the text, centred near the bottom, clear of phone UI.

- Use `\n` in the JSON for a manual line break. Lines are trimmed and blank lines dropped; long lines wrap, and a word too long for a line is split.
- When the caption changes between cues, the old one fades up and out, then the new one rises in, so the two never overprint. The fade lasts up to 0.3 seconds, or the cue's transition if that is shorter. `transition: 0` cuts.
- A caption that is identical on the next cue stays put, with no flicker. A caption leaving into a gap fades out. The first cue's caption is there from the first frame, and the last caption is held to the end of the clip.
- The editor warns about a blank caption and about one longer than about 3 lines (an estimate; real wrapping depends on the font).

## Audio reactivity

When a voiceover or track is loaded, its loudness envelope is computed once from the decoded audio (windowed RMS, normalised so quiet and loud files behave alike, fast attack and slow release). The preview and the MP4 export read the same envelope at the same time, so what you see is what exports. The bloom glow and a small scale pulse follow it on every rig, and `WAVEFORM_PULSE` draws it directly as bars. Set `react` to 0 on a cue to switch this off.

## Determinism

Every rig is a pure function of `(cue, progress, time, audio loudness)`. Nothing carries over from the previous frame, so scrubbing, preview and export render identical frames for the same time. Only the encoded MP4 bytes can differ slightly between runs, because H.264 encoders are not bit-exact.
