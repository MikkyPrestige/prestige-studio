# Built-in templates

Every template is a ready cue sheet you can open from **Templates** and change. Colour belongs to the group: LUKSO pink, music gold, general cyan. Each LUKSO template is six cues of 5 s with a different rig in every cue (a test checks that no LUKSO template repeats a rig), a script you can read aloud at 2.8 words a second or slower, and "onchain" and "offchain" spelled as one word. The LUKSO scripts are written from the LUKSO docs, and where the docs do not say something the template leaves it out. The music *Lyric video* repeats rigs on purpose, because a chorus repeats.

Every template opens with its own background palette; see [the cue sheet reference](./cue-sheet.md#background).

## LUKSO

### LUKSO in 30 seconds

~30 s read-aloud intro: what LUKSO is, what a Universal Profile is and holds, onchain follows, one profile everywhere. Six different rigs.

| Cue | Time | Rig | What it shows |
|---|---|---|---|
| 1 | 0–5 s | `LUKSO_NETWORK` | Network core with a ring and three satellite concept badges. |
| 2 | 5–10 s | `BUILDING_BLOCKS` | One LYX coin, six studded LSP blocks snap into a wall. |
| 3 | 10–15 s | `CONTRACT_ACCOUNT` | A bare key beside a contract box whose code lines are scanned by a running highlight. |
| 4 | 15–20 s | `UP_PROFILE_HUB` | Universal Profile hub with three orbiting data nodes. |
| 5 | 20–25 s | `SOCIAL_GRAPH_LINK` | Linked profile nodes pulsing as a social graph. |
| 6 | 25–30 s | `PROFILE_TRAVELS` | One profile mark hops into three differently laid-out apps and stays lit in each. |

### Gasless explained

~30 s read-aloud: one key vs a profile, relayed transactions, batched calls. Six cues, six different rigs: a lone key and its vault, a smart account, a relayer, a gas tank, a batch and a sponsor's cover.

| Cue | Time | Rig | What it shows |
|---|---|---|---|
| 1 | 0–5 s | `SINGLE_KEY_VAULT` | One key, the vault it guards, the snap and what falls away. |
| 2 | 5–10 s | `SEED_VS_UP_COMPARE` | Fragmented EOA boxes next to a single smart-account core. |
| 3 | 10–15 s | `RELAY_GASLESS` | A transaction pulse flows from the user through a relayer to the chain. |
| 4 | 15–20 s | `GAS_SPONSOR` | Your seal stays steady while the relayer's tank drains. |
| 5 | 20–25 s | `MULTICALL_BATCH` | Three separate calls merge into one batched transaction. |
| 6 | 25–30 s | `GAS_ALLOWANCE` | The sponsor's cover runs down cell by cell and the send is blocked when it is empty. |

### Permissions explained

~30 s read-aloud: controllers, scoped permissions, revoking an AI agent, a vault, staying in charge. Six different rigs.

| Cue | Time | Rig | What it shows |
|---|---|---|---|
| 1 | 0–5 s | `KEY_MANAGER_GATE` | Controller key passes a pulse through the LSP6 Key Manager to the profile. |
| 2 | 5–10 s | `PERMISSION_MATRIX` | LSP6 permission list: three rows enabled, one locked. |
| 3 | 10–15 s | `APP_SCOPE` | An app key circles an outer ring writing posts, then dives at the coin chest and bounces off the barrier. |
| 4 | 15–20 s | `AGENT_REVOKE` | An agent works over a key tether, the tether is cut, the key drops and the agent drifts away while the profile stays lit. |
| 5 | 20–25 s | `LSP9_VAULT_SPLIT` | Main identity and an LSP9 vault cage slide apart. |
| 6 | 25–30 s | `OWNER_ROOT` | One owner key on top, controllers hanging from it, authority packets flowing down to the profile. |

### Assets explained

~30 s read-aloud: receiving tokens, LSP7 vs LSP8, token metadata, what a profile lists. Six different rigs: receive flow, coins vs item, token card, profile shelves, receiver reaction and registry.

| Cue | Time | Rig | What it shows |
|---|---|---|---|
| 1 | 0–5 s | `ASSET_RECEIVE_FLOW` | An asset token travels into a Universal Receiver hook. |
| 2 | 5–10 s | `COIN_VS_ITEM` | Identical coins split and merge, one faceted serial-tagged item stays whole. |
| 3 | 10–15 s | `TOKEN_CARD` | Name, creators and an image link that points off to a file. |
| 4 | 15–20 s | `PROFILE_SHELVES` | Made and received tokens slide onto two shelves. |
| 5 | 20–25 s | `RECEIVER_REACT` | A token lands, the profile pulses and a response goes back to the sender. |
| 6 | 25–30 s | `ONCHAIN_REGISTRY` | Four registry key slabs slide up in sequence. |

### The Grid (LSP28)

~30 s read-aloud: LSP28, your profile as a page of tiles. What it holds, mini-apps in tiles, how it is stored, who can change it, and why a private tab is not private. Six different rigs.

| Cue | Time | Rig | What it shows |
|---|---|---|---|
| 1 | 0–5 s | `PROFILE_PAGE` | A profile card widens into a page header with four tiles under it. |
| 2 | 5–10 s | `TILE_TYPES` | Five tiles slide in, each drawn as a different kind: mini-app window, text, image, QR code, social post. |
| 3 | 10–15 s | `MINI_APP_FRAME` | A web app window settles inside a tile and keeps running. |
| 4 | 15–20 s | `GRID_KEY_POINTER` | One key leads to a hash-and-link tag, which leads to the JSON file. |
| 5 | 20–25 s | `SETDATA_GATE` | A key with the SETDATA permission passes the gate and rewrites a tile, a key without it is turned back, an eye reads the grid freely. |
| 6 | 25–30 s | `PRIVATE_TAB` | A lock covers the tab in the app view while the same data on the chain stays open. |

LSP28 is still a draft standard in the LUKSO docs.

### Social recovery (LSP11)

~30 s read-aloud: LSP11. Lose a key and keep the profile: guardians, a threshold, a recovery contract that only swaps controllers, the same new key picked, and nothing else changes. Six different rigs.

| Cue | Time | Rig | What it shows |
|---|---|---|---|
| 1 | 0–5 s | `PROFILE_SURVIVES` | Four controller keys ring a profile core; one goes dark and drifts away while the core and the others stay lit. |
| 2 | 5–10 s | `GUARDIAN_THRESHOLD` | Five guardians over a five-cell meter; a marker settles after the third cell and three guardians light up. |
| 3 | 10–15 s | `RECOVERY_KEY_SCOPE` | A dark, sleeping key beside five permission switches, only the two swap switches on. |
| 4 | 15–20 s | `GUARDIAN_PICKS` | Three of five guardians send a beam to the same new key, then a stored hash and the plain secret show the same pattern and an equals sign lights. |
| 5 | 20–25 s | `KEY_SWAP` | The old key slides out of its slot and goes dark, the new key slides in. |
| 6 | 25–30 s | `SAME_ADDRESS` | The address tag, three assets and a history line that runs unbroken through the swap marker. |

The threshold shown is an example (3 of 5); the owner sets it.

### Follow graph (LSP26)

~30 s read-aloud: LSP26, following on LUKSO. One shared registry, two lists per address, follow and unfollow from any address, many follows in one transaction, the notification a follow sends, and reading counts and pages. Six different rigs.

| Cue | Time | Rig | What it shows |
|---|---|---|---|
| 1 | 0–5 s | `FOLLOW_REGISTRY` | One contract block with three different apps linking to it one after another, then read packets run to each app. |
| 2 | 5–10 s | `TWO_LISTS` | A profile with a three-row follows list whose arrow leaves it and a four-row followers list whose arrow points at it. |
| 3 | 10–15 s | `FOLLOW_CALL` | A profile and a plain wallet each send a follow packet and an entry appears for each; the profile then unfollows and its entry goes. |
| 4 | 15–20 s | `FOLLOW_BATCH` | Five follow packets sit in one crate that slides to the registry as a single move and the five entries land together. |
| 5 | 20–25 s | `FOLLOW_NOTIFY` | A follow goes to the registry, a notification goes on to the profile whose receiver rings pulse, and a reply runs back to the follower. |
| 6 | 25–30 s | `FOLLOW_COUNTS` | Two counters tick up cell by cell while a window steps down a nine-row list one page of three rows at a time. |

### Extend a profile (LSP17)

~30 s read-aloud: LSP17, adding functions to a Universal Profile. Fixed contract code, unknown calls forwarded to an extension, one storage entry per function, the permissions needed to add one, the caller and value an extension receives, and why each extension must be trusted. Six different rigs.

| Cue | Time | Rig | What it shows |
|---|---|---|---|
| 1 | 0–5 s | `FIXED_CODE` | A sealed block with three filled function slots and one empty; a new call goes for the empty slot and bounces off the seal twice. |
| 2 | 5–10 s | `CALL_FORWARD` | A known call lights one of the profile's own slots; an unknown call matches nothing and is handed along a chute to an extension block. |
| 3 | 10–15 s | `SELECTOR_MAP` | A storage table of three function-id chips, each linking across to its own extension. |
| 4 | 15–20 s | `PLUG_IN_EXTENSION` | A key whose two permission switches light in turn; only then does the extension module move up and plug into the profile's socket. |
| 5 | 20–25 s | `CALLER_APPENDED` | A call packet picks up a caller chip and a value coin at the profile and carries both to the extension, which shows the profile as the sender. |
| 6 | 25–30 s | `EXTENSION_TRUST` | A sealed core with four extension modules, each wearing a small copy of the core's shape; one is flagged and pulses. |

### A profile in one transaction (LSP23 + LSP16)

~30 s read-aloud: LSP23 and LSP16, deploying a Universal Profile and its Key Manager in one call. The circular address problem, one factory call that links both, addresses known before deploying, the module that hands over ownership, the setup data, and the same address on another chain. Six different rigs.

| Cue | Time | Rig | What it shows |
|---|---|---|---|
| 1 | 0–5 s | `MUTUAL_ADDRESS` | A profile and a Key Manager each with an empty address slot and an arrow to the other; a packet from each starts out, stops half-way and turns back, and the slots never fill. |
| 2 | 5–10 s | `LINKED_DEPLOY` | One call packet drops into a factory block, the profile and the Key Manager come out of it together, and the link between them closes with a lit seal. |
| 3 | 10–15 s | `ADDRESS_PREVIEW` | Two ghost outlines and an address tag over each appear first; only then do the solid contracts fill the outlines, and the tags never change. |
| 4 | 15–20 s | `OWNERSHIP_HANDOFF` | A module block owns the profile over a lit link while three setup marks appear; that link goes out, a new one joins the profile to the Key Manager, which gets a seal. |
| 5 | 20–25 s | `SETUP_BUNDLE` | A profile card, a receiver plug and a key with permission switches go into the profile one after another, each lighting one mark. |
| 6 | 25–30 s | `CHAINS_MATCH` | Two chain panels with a factory each; the same call drops into both, the same address tag lands in both, then an equals sign lights. |

The last cue says "on another chain with the same factory"; the LSP16 claim about assets being reachable on both chains is left out on purpose.

### Calling a profile directly (LSP20)

~30 s read-aloud: LSP20 call verification. The old detour through the Key Manager, calling the profile directly, a non-owner call forwarded to the owner, the Key Manager's checks, the magic value that lets the call run, and the check that can follow the call. Six different rigs.

| Cue | Time | Rig | What it shows |
|---|---|---|---|
| 1 | 0–5 s | `OWNER_DETOUR` | A caller and a profile with a crossed-out straight line; a call packet in a wire shell goes up to the Key Manager block, loses the shell, and goes on down to the profile. |
| 2 | 5–10 s | `DIRECT_CALL` | Two different calls go straight from the caller into the profile while the Key Manager block sits to the side, idle. |
| 3 | 10–15 s | `FORWARD_TO_OWNER` | A call reaches the profile and is held there as an outline; a lit copy runs on to the Key Manager again and again. |
| 4 | 15–20 s | `CALL_CHECKLIST` | A Key Manager panel with four rows, each with its own symbol, whose ticks light in turn: permissions, allowed calls, value, calldata. |
| 5 | 20–25 s | `MAGIC_VALUE_GO` | The profile holds the call as an outline; a lit token travels from the Key Manager to the profile, and only when it arrives does the call turn solid and a ring light. |
| 6 | 25–30 s | `POST_CALL_CHECK` | A first tick lights, the call runs, a result packet goes back to the Key Manager, and only then does the second tick light. |

What happens when the check fails is not in the docs, so no cue shows it.

### Transferring ownership (LSP14)

~30 s read-aloud: LSP14 two-step ownership. The one-step transfer that can hand control to a lost address, the pending owner, accepting, why a wrong address cannot accept, the notification to a contract, and the two-call renounce. Six different rigs.

| Cue | Time | Rig | What it shows |
|---|---|---|---|
| 1 | 0–5 s | `ONE_STEP_LOSS` | A crown slides in one move from an owner block to an address nobody controls, whose core goes dim and cracks. |
| 2 | 5–10 s | `PENDING_OWNER` | The crown stays on the owner while a packet runs to the new address, which gets only a ghost crown outline and a pending ring. |
| 3 | 10–15 s | `ACCEPT_SWITCH` | A packet from the pending owner reaches a lever; the lever flips and only then does the crown slide across. |
| 4 | 15–20 s | `NEVER_ACCEPTS` | The crown stays on the owner, the pending block stays dark, and a clock between them keeps going round. |
| 5 | 20–25 s | `TRANSFER_NOTICE` | A packet runs to a contract block, whose receiver socket pulses and a lit exclamation mark appears. |
| 6 | 25–30 s | `RENOUNCE_TWO_STEP` | Call one lights a pip and starts a bar filling; when it is full call two lights the second pip, and only then does the crown lift off and vanish. |

The crown is the shared helper `rigs/crown.js`.

The renounce delay is left without numbers on purpose: the LSP14 docs give two different values.

### Universal Receiver (LSP1)

~30 s read-aloud: LSP1. Why an ERC-20 transfer cannot react, the one universalReceiver function with its typeId and data, what typeIds say, the call on each contract side of a token transfer, the delegate behind a profile whose address can change, and a delegate accepting or reverting an asset. Six different rigs.

| Cue | Time | Rig | What it shows |
|---|---|---|---|
| 1 | 0–5 s | `SILENT_TRANSFER` | A token runs to a contract; the ledger bar moves but the contract's socket and core stay dark and a cross lands over the socket. |
| 2 | 5–10 s | `RECEIVER_SOCKET` | A typeId tag and a data crate seat into a socket block, then an event ring fires. |
| 3 | 10–15 s | `TYPEID_TAGS` | Three packets of three shapes with three different tags run in one after another, and each tag is pinned in a log row. |
| 4 | 15–20 s | `TRANSFER_HOOK` | A token runs from one contract to another and both sockets pulse; a second token runs to a plain wallet with no socket, and only the sender's socket pulses. |
| 5 | 20–25 s | `DELEGATE_SWAP` | A call is passed on to a delegate module in a slot; the module is swapped for a different shape and a second call goes to the new one while the profile stays as it is. |
| 6 | 25–30 s | `ACCEPT_OR_REJECT` | One asset is taken into a delegate block and a tick lights; another stops at its face and goes dim, and a cross lights. |

The rig shows only the delegate's verdict: the LUKSO docs do not say what a revert does to the transfer.

Accepting an asset also registers it in LSP5, which is covered by the *Received and issued assets* template.

### Received and issued assets (LSP5 + LSP12)

~30 s read-aloud: LSP5 and LSP12. The list of assets a profile owns, the map key per asset with its type tag, the LSP1 delegate adding an entry when a token arrives, the entry removed when the balance hits zero, the creator's list of issued assets, and checking a token across both. Six different rigs.

| Cue | Time | Rig | What it shows |
|---|---|---|---|
| 1 | 0–5 s | `OWNED_LIST` | A profile block linked to a list frame that fills with address chips, a ring mark for a token and a diamond for an NFT. |
| 2 | 5–10 s | `ASSET_MAP` | Three list chips linked to three map entries with a type tag each; a candidate chip for an address already listed rises toward the list, its entry pulses, and it stops short and goes dim. |
| 3 | 10–15 s | `AUTO_REGISTER` | A token rises into a profile, a call is passed to a delegate module, and a write packet adds a third chip to the list with no call from the owner. |
| 4 | 15–20 s | `ENTRY_REMOVED` | Three chips with three balance segments each; three packets rise out of the profile and drain the middle chip, a ring zero shows, then that chip shrinks away while the others stay put. |
| 5 | 20–25 s | `ISSUED_LIST` | A creator profile with a trunk and elbow branches to three issued token blocks of different shapes, each followed by a list entry with the same shape mark. |
| 6 | 25–30 s | `CROSS_LINK` | A token sends a packet to its creator, which pulses, then on to the creator's list; the chip with the same shape lights with a frame and a tick, while a dim token of another shape stays unlinked. |

## Music

### Track teaser

~20 s teaser for a new song: record, sub-bass, chord, meter. Replace TRACK TITLE and load the song as the voiceover so the rigs move with it.

| Cue | Time | Rig | What it shows |
|---|---|---|---|
| 1 | 0–5 s | `VINYL_RECORD` | A record spinning on a turntable. The vinyl look has grooves and a tonearm that settles on the record; the disc look is a CD with a mirror band. The spin kicks with the audio. |
| 2 | 5–10 s | `SUBWOOFER_CONE` | A speaker cone that pushes toward the camera on every hit, with rings spreading out from it. Hits follow the loudness of the audio; without audio they land on a steady beat. |
| 3 | 10–15 s | `CHORD_PRISM` | A beam enters a turning prism and splits into three notes. The notes light up one after another (an arpeggio) and every fourth step all three ring together. With audio loaded, louder passages make the notes swell. |
| 4 | 15–20 s | `VU_NEEDLE` | Two analogue VU meters, left and right. The needle jumps up with the loudness and falls back slowly, like a real meter; the last three ticks are the hot zone. Without audio the needles swing on their own. |

### Lyric video

~30 s lyric video: big words that light up as they are sung. Paste your lines, load the song, and use Auto-captions for the word timing.

| Cue | Time | Rig | What it shows |
|---|---|---|---|
| 1 | 0–5 s | `RADIAL_EQ_HALO` | Forty-eight bars around a ring, mirrored left and right, that grow outward with the loudness while the whole halo turns slowly. Without audio they run a synthetic wave. |
| 2 | 5–10 s | `EQ_LED_BARS` | Ten columns of LED segments that fill from the bottom in a rich pink, each with a brighter peak segment that falls back slowly. With audio loaded they follow its loudness; without, they run a synthetic pattern. |
| 3 | 10–15 s | `OSCILLOSCOPE` | A scope screen with a grey graticule and a thick live trace. The trace gets taller with the loudness (older audio to the left, the newest on the right); without audio it is a steady synthetic wave. |
| 4 | 15–20 s | `RADIAL_EQ_HALO` | Forty-eight bars around a ring, mirrored left and right, that grow outward with the loudness while the whole halo turns slowly. Without audio they run a synthetic wave. |
| 5 | 20–25 s | `EQ_LED_BARS` | Ten columns of LED segments that fill from the bottom in a rich pink, each with a brighter peak segment that falls back slowly. With audio loaded they follow its loudness; without, they run a synthetic pattern. |
| 6 | 25–30 s | `OSCILLOSCOPE` | A scope screen with a grey graticule and a thick live trace. The trace gets taller with the loudness (older audio to the left, the newest on the right); without audio it is a steady synthetic wave. |

### Release announcement

~15 s announcement: cassette, mixer, drum pads and a call to play it. Replace TRACK TITLE.

| Cue | Time | Rig | What it shows |
|---|---|---|---|
| 1 | 0–5 s | `CASSETTE_REELS` | A cassette with turning reels. The tape winds from the left reel to the right over the length of the cue, so the left spool shrinks and the right one grows. |
| 2 | 5–10 s | `MIXER_FADERS` | Six channel strips: each fader cap slides to its own level and each knob turns. With audio loaded the faders ride the loudness at slightly different delays; without audio they drift on their own. |
| 3 | 10–15 s | `DRUM_PAD_MATRIX` | A 4x4 drum machine: a playhead steps through sixteen pads. The nine armed pads keep a dim fill so the pattern reads, and light up and pop when the playhead lands. With audio loaded, harder hits pop higher. |

## General

### Hook · Proof · CTA

A generic three-part short. Rewrite the captions for your topic.

| Cue | Time | Rig | What it shows |
|---|---|---|---|
| 1 | 0–4 s | `PORTAL_TUNNEL` | Eight wireframe frames rush toward the camera like a tunnel. |
| 2 | 4–11 s | `DATA_MATRIX` | 3x3x3 cube of cells with a pulse wave running through it. |
| 3 | 11–15 s | `CROWN_HALO` | Spiked crown and halo lift into frame while rotating. |

### Camera showcase

Slow, long transitions: a good way to see the camera moves.

| Cue | Time | Rig | What it shows |
|---|---|---|---|
| 1 | 0–5 s | `CARTOGRAPHY_TRACE` | Grid floor with a glowing route that traces forward while the camera drifts. |
| 2 | 5–10 s | `CAMERA_ORBIT_PUSH` | Node network seen through a camera that orbits and pushes in. |
| 3 | 10–14 s | `HOLD_RESOLVE` | Vault settles to a near-still hold while the camera eases back. |

### Blank starter

One cue. Start from here and add your own.

| Cue | Time | Rig | What it shows |
|---|---|---|---|
| 1 | 0–6 s | `MONOLITH_RISE` | Obsidian monoliths rise from below the frame with a staggered ease. |
