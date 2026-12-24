// Starter cue sheets. Each is built from real rigs and passes the validator
// with no errors and no warnings (tests/templates.test.js checks that), so a
// template is always a safe place to start from. Captions state only things
// that are true of LUKSO's standards (LSP0, LSP1, LSP4, LSP6, LSP7/8, LSP9,
// LSP25, LSP26, ERC725Y); the Music templates use gold and music rigs and have TRACK TITLE / lyric placeholders;
// colour belongs to the group (LUKSO pink, Music gold, General cyan) and no rig appears in two templates
// (tests/templates.test.js checks both);
// the "Hook · Proof · CTA" captions are placeholders to rewrite.

import { BRAND_PALETTE } from "./schema.js";

const cue = (start, end, action, caption, params = {}) => ({ start, end, action, caption, params });
const clone = (v) => JSON.parse(JSON.stringify(v));

const BUILT_IN = [
  {
    id: "lukso-architecture",
    name: "LUKSO in 30 seconds",
    description: "~30 s read-aloud intro: what LUKSO is, what a Universal Profile is and holds, onchain follows, one profile everywhere. Six different rigs.",
    group: "LUKSO",
    sheet: {
      title: "LUKSO IN 30 SECONDS",
      accent: BRAND_PALETTE.pink,
      duration: 30,
      cues: [
        cue(0, 5, "LUKSO_NETWORK", "LUKSO IS A BLOCKCHAIN BUILT FOR SOCIAL, CULTURE AND CREATORS.", { labels: ["LYX COIN", "LSP STANDARDS", "CREATORS"] }),
        cue(5, 10, "BUILDING_BLOCKS", "ITS COIN IS LYX. ITS BUILDING BLOCKS ARE CALLED LSP STANDARDS.", { label: "LYX COIN", labels: ["LSP STANDARDS"] }),
        cue(10, 15, "CONTRACT_ACCOUNT", "A UNIVERSAL PROFILE IS A SMART CONTRACT.", { label: "SMART CONTRACT", labels: ["CODE, NOT JUST A KEY"] }),
        cue(15, 20, "UP_PROFILE_HUB", "IT HOLDS YOUR PROFILE DATA, YOUR ASSETS AND YOUR CONNECTIONS."),
        cue(20, 25, "SOCIAL_GRAPH_LINK", "WHO YOU FOLLOW IS ONCHAIN TOO, SO ANY APP CAN READ IT.", { label: "ONCHAIN FOLLOWS" }),
        cue(25, 30, "PROFILE_TRAVELS", "ONE PROFILE, AND IT TRAVELS WITH YOU.", { label: "ONE PROFILE", labels: ["EVERY APP"] }),
      ],
    },
  },
  {
    id: "gasless-in-3-beats",
    name: "Gasless explained",
    description: "~30 s read-aloud: one key vs a profile, relayed transactions, batched calls. Six cues, six different rigs: a lone key and its vault, a smart account, a relayer, a gas tank, a batch and a sponsor's cover.",
    group: "LUKSO",
    sheet: {
      title: "GASLESS EXPLAINED",
      accent: BRAND_PALETTE.pink,
      duration: 30,
      cues: [
        cue(0, 5, "SINGLE_KEY_VAULT", "MOST WALLETS ARE ONE KEY. LOSE IT AND YOU LOSE EVERYTHING.", { label: "ONE KEY", labels: ["LOSE IT, LOSE ALL"] }),
        cue(5, 10, "SEED_VS_UP_COMPARE", "A PROFILE IS ONE ACCOUNT. YOU CAN ADD AND REMOVE KEYS.", { label: "UNIVERSAL PROFILE", labels: ["MANY KEYS, ONE ACCOUNT"] }),
        cue(10, 15, "RELAY_GASLESS", "WITH A RELAY, YOU SIGN AND SOMEONE ELSE SENDS IT.", { labels: ["YOU SIGN", "SENT FOR YOU"] }),
        cue(15, 20, "GAS_SPONSOR", "THEY PAY THE GAS. YOU KEEP CONTROL.", { label: "RELAYER PAYS GAS", labels: ["YOU KEEP CONTROL"] }),
        cue(20, 25, "MULTICALL_BATCH", "BATCH CALLS TOO: APPROVE, SWAP AND STAKE IN ONE TRANSACTION."),
        cue(25, 30, "GAS_ALLOWANCE", "FEWER STEPS. AND GASLESS ONLY WORKS WHEN SOMEONE COVERS THE GAS.", { label: "SOMEONE COVERS THE GAS", labels: ["NO COVER, NO SEND"] }),
      ],
    },
  },
  {
    id: "permissions-explained",
    name: "Permissions explained",
    description: "~30 s read-aloud: controllers, scoped permissions, revoking an AI agent, a vault, staying in charge. Six different rigs.",
    group: "LUKSO",
    sheet: {
      title: "PERMISSIONS EXPLAINED",
      accent: BRAND_PALETTE.pink,
      duration: 30,
      cues: [
        cue(0, 5, "KEY_MANAGER_GATE", "A PROFILE CAN HAVE MANY KEYS. EACH ONE IS A CONTROLLER."),
        cue(5, 10, "PERMISSION_MATRIX", "EACH CONTROLLER GETS ONLY WHAT IT NEEDS: SIGN, SET DATA, CALL, SEND."),
        cue(10, 15, "APP_SCOPE", "A POSTING APP MAY SET DATA. IT NEVER NEEDS TO MOVE YOUR COINS.", { label: "POSTING APP", labels: ["DATA: YES. COINS: NO."] }),
        cue(15, 20, "AGENT_REVOKE", "GIVE AN AI AGENT A LIMITED KEY. REVOKE IT ANYTIME.", { label: "AGENT KEY", labels: ["REVOKE ANYTIME"] }),
        cue(20, 25, "LSP9_VAULT_SPLIT", "PUT RISKY EXPERIMENTS IN A VAULT, AWAY FROM YOUR MAIN IDENTITY."),
        cue(25, 30, "OWNER_ROOT", "YOU STAY IN CHARGE. THE PROFILE STAYS YOURS.", { label: "YOU STAY IN CHARGE", labels: ["OWNER KEY ON TOP"] }),
      ],
    },
  },
  {
    id: "assets-explained",
    name: "Assets explained",
    description: "~30 s read-aloud: receiving tokens, LSP7 vs LSP8, token metadata, what a profile lists. Six different rigs: receive flow, coins vs item, token card, profile shelves, receiver reaction and registry.",
    group: "LUKSO",
    sheet: {
      title: "ASSETS EXPLAINED",
      accent: BRAND_PALETTE.pink,
      duration: 30,
      cues: [
        cue(0, 5, "ASSET_RECEIVE_FLOW", "SEND A TOKEN TO A PROFILE AND THE PROFILE GETS NOTIFIED."),
        cue(5, 10, "COIN_VS_ITEM", "LSP7 FOR COINS. LSP8 FOR UNIQUE ITEMS LIKE ART OR TICKETS.", { label: "LSP7 COINS", labels: ["LSP8 UNIQUE ITEM"] }),
        cue(10, 15, "TOKEN_CARD", "EVERY TOKEN CARRIES ITS OWN DETAILS: NAME, CREATORS, IMAGE LINK.", { label: "LSP4: TOKEN DETAILS", labels: ["NAME + CREATORS ONCHAIN", "IMAGE: LINKED FILE"] }),
        cue(15, 20, "PROFILE_SHELVES", "THE PROFILE KEEPS A LIST OF WHAT IT MADE AND WHAT IT RECEIVED.", { label: "LSP5: RECEIVED ASSETS", labels: ["LSP12: ISSUED ASSETS"] }),
        cue(20, 25, "RECEIVER_REACT", "A PROFILE CAN REACT WHEN SOMETHING ARRIVES.", { label: "LSP1 REACTS", labels: ["ASSET ARRIVES"] }),
        cue(25, 30, "ONCHAIN_REGISTRY", "THOSE RECORDS LIVE ONCHAIN, SO ANY APP CAN READ THEM.", { label: "ONCHAIN DATA", labels: ["LSP4: TOKEN METADATA", "LSP12: ISSUED ASSETS", "ERC725Y: STORAGE"] }),
      ],
    },
  },
  {
    id: "the-grid",
    name: "The Grid",
    description: "~30 s read-aloud: LSP28, your profile as a page of tiles. What it holds, mini-apps in tiles, how it is stored, who can change it, and why a private tab is not private. Six different rigs.",
    group: "LUKSO",
    sheet: {
      title: "THE GRID",
      accent: BRAND_PALETTE.pink,
      duration: 30,
      cues: [
        cue(0, 5, "PROFILE_PAGE", "YOUR PROFILE CAN BE A PAGE, NOT JUST A NAME AND AVATAR.", { label: "LSP28: THE GRID", labels: ["YOUR PROFILE PAGE"] }),
        cue(5, 10, "TILE_TYPES", "THE GRID IS TILES: MINI-APPS, TEXT, IMAGES, QR CODES, SOCIAL EMBEDS.", { label: "TILE TYPES", labels: ["MINI-APPS, TEXT, IMAGES, QR"] }),
        cue(10, 15, "MINI_APP_FRAME", "A MINI-APP IS A WEB APP RUNNING INSIDE A TILE.", { label: "IFRAME TILE", labels: ["WEB APP IN YOUR PROFILE"] }),
        cue(15, 20, "GRID_KEY_POINTER", "THE WHOLE LAYOUT IS ONE ONCHAIN KEY THAT POINTS TO A JSON FILE.", { label: "LSP28 KEY", labels: ["HASH + LINK", "JSON FILE"] }),
        cue(20, 25, "SETDATA_GATE", "ONLY A KEY WITH SETDATA PERMISSION CAN CHANGE IT. ANYONE CAN READ IT.", { label: "SETDATA PERMISSION", labels: ["ANYONE CAN READ"] }),
        cue(25, 30, "PRIVATE_TAB", "A PRIVATE TAB IS ONLY HIDDEN IN THE APP. THE DATA IS STILL PUBLIC.", { label: "PRIVATE IS A HINT", labels: ["ONCHAIN DATA IS PUBLIC"] }),
      ],
    },
  },
  {
    id: "social-recovery",
    name: "Social recovery",
    description: "~30 s read-aloud: LSP11. Lose a key and keep the profile: guardians, a threshold, a recovery contract that only swaps controllers, the same new key picked, and nothing else changes. Six different rigs.",
    group: "LUKSO",
    sheet: {
      title: "SOCIAL RECOVERY",
      accent: BRAND_PALETTE.pink,
      duration: 30,
      cues: [
        cue(0, 5, "PROFILE_SURVIVES", "LOSE A KEY AND THE PROFILE DOES NOT HAVE TO GO WITH IT.", { label: "ONE KEY LOST", labels: ["PROFILE STAYS"] }),
        cue(5, 10, "GUARDIAN_THRESHOLD", "YOU PICK GUARDIANS AND SET HOW MANY MUST AGREE.", { label: "GUARDIANS", labels: ["THRESHOLD, E.G. 3 OF 5"] }),
        cue(10, 15, "RECOVERY_KEY_SCOPE", "THE RECOVERY CONTRACT IS A KEY WITH ONE JOB: SWAPPING CONTROLLERS.", { label: "RECOVERY CONTRACT", labels: ["SWAP CONTROLLERS ONLY"] }),
        cue(15, 20, "GUARDIAN_PICKS", "ENOUGH GUARDIANS PICK THE SAME NEW KEY, AND THE SECRET MATCHES.", { label: "SAME NEW KEY", labels: ["SECRET MATCHES"] }),
        cue(20, 25, "KEY_SWAP", "THEN THE NEW KEY IS ADDED AND THE OLD ONE REMOVED.", { label: "OLD KEY OUT", labels: ["NEW KEY IN"] }),
        cue(25, 30, "SAME_ADDRESS", "SAME ADDRESS, SAME ASSETS, SAME HISTORY.", { label: "SAME ADDRESS", labels: ["SAME ASSETS, SAME HISTORY"] }),
      ],
    },
  },
  {
    id: "follow-graph",
    name: "Follow graph",
    description: "~30 s read-aloud: LSP26, following on LUKSO. One shared registry, two lists per address, follow and unfollow from any address, many follows in one transaction, the notification a follow sends, and reading counts and pages. Six different rigs.",
    group: "LUKSO",
    sheet: {
      title: "FOLLOW GRAPH",
      accent: BRAND_PALETTE.pink,
      duration: 30,
      cues: [
        cue(0, 5, "FOLLOW_REGISTRY", "ONE SHARED CONTRACT HOLDS WHO FOLLOWS WHO. EVERY APP READS THE SAME GRAPH.", { label: "LSP26", labels: ["ONE SHARED REGISTRY"] }),
        cue(5, 10, "TWO_LISTS", "EVERY ADDRESS GETS TWO LISTS: WHO IT FOLLOWS, AND WHO FOLLOWS IT.", { label: "FOLLOWS", labels: ["FOLLOWERS"] }),
        cue(10, 15, "FOLLOW_CALL", "FOLLOW AND UNFOLLOW ARE ONE CALL EACH, FROM ANY ADDRESS.", { label: "FOLLOW / UNFOLLOW", labels: ["ANY ADDRESS"] }),
        cue(15, 20, "FOLLOW_BATCH", "FOLLOW MANY IN ONE TRANSACTION.", { label: "FOLLOW MANY", labels: ["ONE TRANSACTION"] }),
        cue(20, 25, "FOLLOW_NOTIFY", "A FOLLOW PINGS THE PROFILE, SO IT CAN REACT RIGHT AWAY.", { label: "NOTIFICATION", labels: ["PROFILE CAN REACT"] }),
        cue(25, 30, "FOLLOW_COUNTS", "COUNTS AND LISTS ARE READ STRAIGHT FROM THE CONTRACT, PAGE BY PAGE.", { label: "COUNTS", labels: ["PAGED LIST"] }),
      ],
    },
  },
  {
    id: "extend-profile",
    name: "Extend a profile",
    description: "~30 s read-aloud: LSP17, adding functions to a Universal Profile. Fixed contract code, unknown calls forwarded to an extension, one storage entry per function, the permissions needed to add one, the caller and value an extension receives, and why each extension must be trusted. Six different rigs.",
    group: "LUKSO",
    sheet: {
      title: "EXTEND A PROFILE",
      accent: BRAND_PALETTE.pink,
      duration: 30,
      cues: [
        cue(0, 5, "FIXED_CODE", "A DEPLOYED CONTRACT CANNOT GAIN NEW FUNCTIONS. ITS CODE IS FIXED.", { label: "FIXED CODE", labels: ["NO NEW FUNCTIONS"] }),
        cue(5, 10, "CALL_FORWARD", "LSP17 FIXES THAT: A CALL IT DOES NOT KNOW GETS FORWARDED TO AN EXTENSION.", { label: "LSP17 EXTENSION", labels: ["UNKNOWN CALL FORWARDED"] }),
        cue(10, 15, "SELECTOR_MAP", "EACH FUNCTION'S EXTENSION IS RECORDED IN THE PROFILE'S OWN STORAGE.", { label: "ONE ENTRY PER FUNCTION", labels: ["POINTS TO AN EXTENSION"] }),
        cue(15, 20, "PLUG_IN_EXTENSION", "ADDING ONE NEEDS THE ADDEXTENSIONS PERMISSION.", { label: "ADDEXTENSIONS", labels: ["CHANGEEXTENSIONS"] }),
        cue(20, 25, "CALLER_APPENDED", "THE EXTENSION GETS THE CALLER AND THE VALUE SENT ALONG WITH THE CALL.", { label: "CALLER + VALUE APPENDED", labels: ["EXTENSION SEES THE PROFILE"] }),
        cue(25, 30, "EXTENSION_TRUST", "THE CODE NEVER CHANGES. EXTENSIONS ACT AS THE PROFILE, SO TRUST EACH ONE.", { label: "CODE NEVER CHANGES", labels: ["TRUST EACH EXTENSION"] }),
      ],
    },
  },
  {
    id: "profile-one-transaction",
    name: "A profile in one transaction",
    description: "~30 s read-aloud: LSP23 and LSP16, deploying a Universal Profile and its Key Manager in one call. The circular address problem, one factory call that links both, addresses known before deploying, the module that hands over ownership, the setup data, and the same address on another chain. Six different rigs.",
    group: "LUKSO",
    sheet: {
      title: "A PROFILE IN ONE TRANSACTION",
      accent: BRAND_PALETTE.pink,
      duration: 30,
      cues: [
        cue(0, 5, "MUTUAL_ADDRESS", "A PROFILE AND ITS KEY MANAGER EACH NEED THE OTHER'S ADDRESS TO BE DEPLOYED.", { label: "NEEDS THE OTHER'S ADDRESS", labels: ["PROFILE + KEY MANAGER"] }),
        cue(5, 10, "LINKED_DEPLOY", "LSP23 DEPLOYS BOTH IN ONE CALL AND LINKS THEM.", { label: "LSP23 FACTORY", labels: ["ONE CALL, TWO CONTRACTS"] }),
        cue(10, 15, "ADDRESS_PREVIEW", "THE ADDRESSES CAN BE WORKED OUT BEFORE ANYTHING IS DEPLOYED.", { label: "ADDRESSES KNOWN FIRST", labels: ["THEN DEPLOYED"] }),
        cue(15, 20, "OWNERSHIP_HANDOFF", "A SETUP MODULE OWNS THE PROFILE FIRST, THEN HANDS IT TO THE KEY MANAGER.", { label: "POST-DEPLOYMENT MODULE", labels: ["THEN TO KEY MANAGER"] }),
        cue(20, 25, "SETUP_BUNDLE", "THE SETUP DATA CARRIES THE PROFILE INFO, THE RECEIVER AND THE CONTROLLER'S PERMISSIONS.", { label: "SETUP DATA", labels: ["INFO, RECEIVER, PERMS"] }),
        cue(25, 30, "CHAINS_MATCH", "SAME FACTORY AND SAME DEPLOYMENT ON ANOTHER CHAIN GIVE THE SAME ADDRESS.", { label: "SAME INPUTS, SAME ADDRESS", labels: ["LSP16 + LSP23 SALT"] }),
      ],
    },
  },
  {
    id: "calling-profile-directly",
    name: "Calling a profile directly",
    description: "~30 s read-aloud: LSP20 call verification. The old detour through the Key Manager, calling the profile directly, a non-owner call forwarded to the owner, the Key Manager's checks, the magic value that lets the call run, and the check that can follow the call. Six different rigs.",
    group: "LUKSO",
    sheet: {
      title: "CALLING A PROFILE DIRECTLY",
      accent: BRAND_PALETTE.pink,
      duration: 30,
      cues: [
        cue(0, 5, "OWNER_DETOUR", "THE KEY MANAGER OWNS THE PROFILE, SO CALLS USED TO GO THROUGH IT FIRST.", { label: "OLD WAY", labels: ["VIA THE KEY MANAGER"] }),
        cue(5, 10, "DIRECT_CALL", "LSP20 LETS ANYONE CALL THE PROFILE DIRECTLY, LIKE EXECUTE OR SETDATA.", { label: "LSP20", labels: ["CALL THE PROFILE"] }),
        cue(10, 15, "FORWARD_TO_OWNER", "A CALL FROM A NON-OWNER GETS FORWARDED TO THE OWNER TO CHECK.", { label: "NOT THE OWNER", labels: ["FORWARDED TO OWNER"] }),
        cue(15, 20, "CALL_CHECKLIST", "THE KEY MANAGER CHECKS THE CALLER'S PERMISSIONS, ALLOWED CALLS, VALUE AND DATA.", { label: "PERMISSIONS, ALLOWED CALLS", labels: ["VALUE, CALLDATA"] }),
        cue(20, 25, "MAGIC_VALUE_GO", "ONLY IF THE OWNER SAYS YES DOES THE CALL RUN.", { label: "LSP20 MAGIC VALUE", labels: ["RETURNED TO RUN THE CALL"] }),
        cue(25, 30, "POST_CALL_CHECK", "THE ANSWER CAN ALSO TRIGGER A SECOND CHECK AFTER THE CALL RUNS.", { label: "AFTER THE CALL", labels: ["RESULT CHECKED"] }),
      ],
    },
  },
  {
    id: "transfer-ownership",
    name: "Transferring ownership",
    description: "~30 s read-aloud: LSP14 two-step ownership. The one-step transfer that can hand control to a lost address, the pending owner, accepting, why a wrong address cannot accept, the notification to a contract, and the two-call renounce. Six different rigs.",
    group: "LUKSO",
    sheet: {
      title: "TRANSFERRING OWNERSHIP",
      accent: BRAND_PALETTE.pink,
      duration: 30,
      cues: [
        cue(0, 5, "ONE_STEP_LOSS", "ONE-STEP TRANSFER CAN HAND CONTROL TO A LOST OR MISTYPED ADDRESS.", { label: "ONE STEP", labels: ["MISTYPED, CONTROL LOST"] }),
        cue(5, 10, "PENDING_OWNER", "THE OWNER STARTS THE TRANSFER, AND THE NEW ADDRESS BECOMES A PENDING OWNER.", { label: "STEP 1: TRANSFEROWNERSHIP", labels: ["PENDING OWNER, NOT OWNER"] }),
        cue(10, 15, "ACCEPT_SWITCH", "UNTIL THE PENDING OWNER CALLS ACCEPTOWNERSHIP, THE OLD OWNER KEEPS CONTROL.", { label: "STEP 2: ACCEPTOWNERSHIP", labels: ["CONTROL CHANGES HERE"] }),
        cue(15, 20, "NEVER_ACCEPTS", "A WRONG ADDRESS CANNOT ACCEPT, SO CONTROL STAYS WITH THE OWNER.", { label: "NO ACCEPT", labels: ["CONTROL STAYS"] }),
        cue(20, 25, "TRANSFER_NOTICE", "A CONTRACT AS NEW OWNER IS NOTIFIED THAT A TRANSFER IS WAITING.", { label: "LSP1 NOTIFICATION", labels: ["PENDING TRANSFER"] }),
        cue(25, 30, "RENOUNCE_TWO_STEP", "GIVING UP OWNERSHIP ALSO TAKES TWO CALLS, WITH A WAIT BETWEEN THEM.", { label: "RENOUNCE: TWO CALLS", labels: ["WAIT, THEN NO OWNER"] }),
      ],
    },
  },
  {
    id: "universal-receiver",
    name: "Universal Receiver",
    description: "~30 s read-aloud: LSP1. Why an ERC-20 transfer cannot react, the one universalReceiver function with its typeId and data, what typeIds say, the call on each contract side of a token transfer, the delegate behind a profile whose address can change, and a delegate accepting or reverting an asset. Six different rigs.",
    group: "LUKSO",
    sheet: {
      title: "UNIVERSAL RECEIVER",
      accent: BRAND_PALETTE.pink,
      duration: 30,
      cues: [
        cue(0, 5, "SILENT_TRANSFER", "AN ERC-20 TRANSFER NEVER CALLS THE RECIPIENT, SO IT CANNOT REACT.", { label: "ERC-20 TRANSFER", labels: ["RECIPIENT NEVER CALLED"] }),
        cue(5, 10, "RECEIVER_SOCKET", "LSP1 ADDS ONE FUNCTION: UNIVERSALRECEIVER, WITH A TYPEID AND SOME DATA.", { label: "UNIVERSALRECEIVER", labels: ["TYPEID + DATA"] }),
        cue(10, 15, "TYPEID_TAGS", "THE TYPEID SAYS WHAT HAPPENED: TOKENS RECEIVED, LYX RECEIVED, A NEW FOLLOWER.", { label: "TYPEID = HASH OF A NAME", labels: ["TOKENS · LYX · FOLLOW"] }),
        cue(15, 20, "TRANSFER_HOOK", "A TOKEN TRANSFER CALLS UNIVERSALRECEIVER ON EACH SIDE THAT IS AN LSP1 CONTRACT.", { label: "CALLS BOTH SIDES", labels: ["WALLET: NO CALL"] }),
        cue(20, 25, "DELEGATE_SWAP", "THE PROFILE PASSES THE CALL TO A DELEGATE. THE DELEGATE'S ADDRESS CAN BE CHANGED.", { label: "RECEIVER DELEGATE", labels: ["ADDRESS CAN CHANGE"] }),
        cue(25, 30, "ACCEPT_OR_REJECT", "A DELEGATE CAN ACCEPT AN ASSET OR REVERT TO REJECT IT.", { label: "ACCEPT OR REVERT", labels: ["REVERT TO REJECT"] }),
      ],
    },
  },
  {
    id: "assets-lists",
    name: "Received and issued assets",
    description: "~30 s read-aloud: LSP5 and LSP12. The list of assets a profile owns, the map key per asset with its type tag, the LSP1 delegate adding an entry when a token arrives, the entry removed when the balance hits zero, the creator's list of issued assets, and checking a token across both. Six different rigs.",
    group: "LUKSO",
    sheet: {
      title: "RECEIVED AND ISSUED ASSETS",
      accent: BRAND_PALETTE.pink,
      duration: 30,
      cues: [
        cue(0, 5, "OWNED_LIST", "LSP5: A PROFILE LISTS EVERY TOKEN AND NFT IT OWNS, IN ITS OWN STORAGE.", { label: "RECEIVED ASSETS", labels: ["LSP5 LIST"] }),
        cue(5, 10, "ASSET_MAP", "A MAP KEY PER ASSET STORES ITS INTERFACE ID AND HELPS PREVENT DUPLICATES.", { label: "MAP KEY PER ASSET", labels: ["TYPE TAG, NO DUPLICATES"] }),
        cue(10, 15, "AUTO_REGISTER", "WHEN A TOKEN ARRIVES, THE LSP1 DELEGATE ADDS IT TO THE LIST AUTOMATICALLY.", { label: "LSP1 DELEGATE", labels: ["ADDS THE ENTRY"] }),
        cue(15, 20, "ENTRY_REMOVED", "SEND THE WHOLE BALANCE AND THE ENTRY IS REMOVED FROM THE LIST.", { label: "BALANCE ZERO", labels: ["ENTRY REMOVED"] }),
        cue(20, 25, "ISSUED_LIST", "LSP12 IS THE OTHER SIDE: A CREATOR PROFILE LISTS THE ASSETS IT ISSUED.", { label: "ISSUED ASSETS", labels: ["LSP12 LIST"] }),
        cue(25, 30, "CROSS_LINK", "CHECK A TOKEN: FIND ITS CREATOR, THEN LOOK FOR IT IN THAT CREATOR'S LIST.", { label: "TOKEN > CREATOR > LIST", labels: ["CHECK THE CROSS-LINK"] }),
      ],
    },
  },
  {
    id: "track-teaser",
    name: "Track teaser",
    description: "~20 s teaser for a new song: record, sub-bass, chord, meter. Replace TRACK TITLE and load the song as the voiceover so the rigs move with it.",
    group: "Music",
    sheet: {
      title: "TRACK TEASER",
      accent: BRAND_PALETTE.gold,
      duration: 20,
      cues: [
        cue(0, 5, "VINYL_RECORD", "NEW MUSIC FROM PRESTIGE."),
        cue(5, 10, "SUBWOOFER_CONE", "TURN IT UP. THE LOW END CARRIES IT."),
        cue(10, 15, "CHORD_PRISM", "ONE IDEA, SAID PLAIN. MADE TO BE SUNG BACK."),
        cue(15, 20, "VU_NEEDLE", "TRACK TITLE. COMING SOON."),
      ],
    },
  },
  {
    id: "lyric-video",
    name: "Lyric video",
    description: "~30 s lyric video: big words that light up as they are sung. Paste your lines, load the song, and use Auto-captions for the word timing.",
    group: "Music",
    sheet: {
      title: "LYRIC VIDEO",
      accent: BRAND_PALETTE.gold,
      duration: 30,
      captionStyle: "lyric",
      cues: [
        cue(0, 5, "RADIAL_EQ_HALO", "LYRIC LINE ONE GOES HERE."),
        cue(5, 10, "EQ_LED_BARS", "LYRIC LINE TWO GOES HERE."),
        cue(10, 15, "OSCILLOSCOPE", "LYRIC LINE THREE GOES HERE."),
        cue(15, 20, "RADIAL_EQ_HALO", "LYRIC LINE FOUR GOES HERE."),
        cue(20, 25, "EQ_LED_BARS", "LYRIC LINE FIVE GOES HERE."),
        cue(25, 30, "OSCILLOSCOPE", "LYRIC LINE SIX GOES HERE."),
      ],
    },
  },
  {
    id: "release-announcement",
    name: "Release announcement",
    description: "~15 s announcement: cassette, mixer, drum pads and a call to play it. Replace TRACK TITLE.",
    group: "Music",
    sheet: {
      title: "OUT NOW",
      accent: BRAND_PALETTE.gold,
      duration: 15,
      cues: [
        cue(0, 5, "CASSETTE_REELS", "TRACK TITLE IS OUT NOW."),
        cue(5, 10, "MIXER_FADERS", "MIXED, FINISHED AND READY FOR YOU."),
        cue(10, 15, "DRUM_PAD_MATRIX", "PRESS PLAY, THEN SHARE IT."),
      ],
    },
  },
  {
    id: "hook-proof-cta",
    name: "Hook · Proof · CTA",
    description: "A generic three-part short. Rewrite the captions for your topic.",
    group: "General",
    sheet: {
      title: "YOUR TITLE HERE",
      accent: BRAND_PALETTE.cyan,
      duration: 15,
      cues: [
        cue(0, 4, "PORTAL_TUNNEL", "THE HOOK: ONE LINE THAT MAKES THEM STAY."),
        cue(4, 11, "DATA_MATRIX", "THE PROOF: SHOW HOW IT WORKS."),
        cue(11, 15, "CROWN_HALO", "THE CALL TO ACTION."),
      ],
    },
  },
  {
    id: "camera-showcase",
    name: "Camera showcase",
    description: "Slow, long transitions: a good way to see the camera moves.",
    group: "General",
    sheet: {
      title: "CAMERA SHOWCASE",
      accent: BRAND_PALETTE.cyan,
      duration: 14,
      cues: [
        cue(0, 5, "CARTOGRAPHY_TRACE", "TRACE THE MAP."),
        cue(5, 10, "CAMERA_ORBIT_PUSH", "ORBIT AND PUSH IN.", { transition: 1.5 }),
        cue(10, 14, "HOLD_RESOLVE", "HOLD, THEN RESOLVE.", { transition: 1.5 }),
      ],
    },
  },
  {
    id: "blank-starter",
    name: "Blank starter",
    description: "One cue. Start from here and add your own.",
    group: "General",
    sheet: {
      title: "UNTITLED",
      accent: BRAND_PALETTE.cyan,
      duration: 6,
      cues: [cue(0, 6, "MONOLITH_RISE", "YOUR CAPTION HERE.")],
    },
  },
];

// The background each built-in template opens with, so exports do not all look the
// same. It is set here, once, and the entries above stay as they are. Pink and its
// relatives are for LUKSO only: LUKSO templates use LUKSO palettes, and Music and
// General templates use Music palettes (no pink, magenta, rose, red or purple).
// General templates also need a palette the cyan accent reads clearly on (3.8:1).
// `background` goes in front of the cues, next to the other sheet settings.
const BACKGROUND_BY_TEMPLATE = {
  "lukso-architecture": "dusk",
  "gasless-in-3-beats": "aurora",
  "permissions-explained": "nightfall",
  "assets-explained": "ember",
  "the-grid": "royal",
  "social-recovery": "lagoon",
  "follow-graph": "nightfall",
  "extend-profile": "aurora",
  "profile-one-transaction": "dusk",
  "calling-profile-directly": "ember",
  "transfer-ownership": "royal",
  "universal-receiver": "lagoon",
  "assets-lists": "dusk",
  "track-teaser": "forest",
  "lyric-video": "copper",
  "release-announcement": "forest",
  "hook-proof-cta": "copper",
  "camera-showcase": "cobalt",
  "blank-starter": "forest",
};

export const TEMPLATES = BUILT_IN.map((t) => {
  const background = BACKGROUND_BY_TEMPLATE[t.id];
  if (!background) return t;
  const { cues, ...settings } = t.sheet;
  return { ...t, sheet: { ...settings, background, cues } };
});

export const getTemplate = (id) => TEMPLATES.find((t) => t.id === id) || null;

/** The editor text for a template (a fresh copy every time). */
export function templateText(id) {
  const t = getTemplate(id);
  return t ? JSON.stringify(clone(t.sheet), null, 2) : null;
}
