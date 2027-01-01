// Every rig module, in order. A module is one file that holds a rig's scene
// builder(s) (`parts`) and the registry entries that drive them (`entries`).
//
// ORDER MATTERS. Parts are built in this order, and object creation order breaks
// render ties, so reordering existing modules can change pixels. Add new rigs
// at the end of the list (a new category goes after the last one). The same order is used for the generated docs.

import * as monolith from "./motion/monolith.js";
import * as cartography from "./motion/cartography.js";
import * as nodeNetwork from "./motion/node-network.js";
import * as vault from "./motion/vault.js";
import * as prism from "./motion/prism.js";
import * as scan from "./motion/scan.js";
import * as converge from "./motion/converge.js";
import * as waveform from "./motion/waveform.js";
import * as helix from "./motion/helix.js";
import * as atom from "./motion/atom.js";
import * as tunnel from "./motion/tunnel.js";
import * as matrix from "./motion/matrix.js";
import * as crown from "./motion/crown.js";
import * as scatter from "./motion/scatter.js";
import * as ringsAscend from "./motion/rings-ascend.js";
import * as pendulum from "./motion/pendulum.js";
import * as ripple from "./motion/ripple.js";
import * as luksoNetwork from "./lukso/lukso-network.js";
import * as upProfileHub from "./lukso/up-profile-hub.js";
import * as keyManagerGate from "./lukso/key-manager-gate.js";
import * as permissionMatrix from "./lukso/permission-matrix.js";
import * as lsp9VaultSplit from "./lukso/lsp9-vault-split.js";
import * as multicallBatch from "./lukso/multicall-batch.js";
import * as relayGasless from "./lukso/relay-gasless.js";
import * as assetReceiveFlow from "./lukso/asset-receive-flow.js";
import * as socialGraphLink from "./lukso/social-graph-link.js";
import * as seedVsUpCompare from "./lukso/seed-vs-up-compare.js";
import * as onchainRegistry from "./lukso/onchain-registry.js";
import * as singleKeyVault from "./lukso/single-key-vault.js";
import * as gasSponsor from "./lukso/gas-sponsor.js";
import * as gasAllowance from "./lukso/gas-allowance.js";
import * as coinVsItem from "./lukso/coin-vs-item.js";
import * as tokenCard from "./lukso/token-card.js";
import * as profileShelves from "./lukso/profile-shelves.js";
import * as receiverReact from "./lukso/receiver-react.js";
import * as profilePage from "./lukso/profile-page.js";
import * as tileTypes from "./lukso/tile-types.js";
import * as miniAppFrame from "./lukso/mini-app-frame.js";
import * as gridKeyPointer from "./lukso/grid-key-pointer.js";
import * as setdataGate from "./lukso/setdata-gate.js";
import * as privateTab from "./lukso/private-tab.js";
import * as buildingBlocks from "./lukso/building-blocks.js";
import * as contractAccount from "./lukso/contract-account.js";
import * as profileTravels from "./lukso/profile-travels.js";
import * as appScope from "./lukso/app-scope.js";
import * as agentRevoke from "./lukso/agent-revoke.js";
import * as ownerRoot from "./lukso/owner-root.js";
import * as profileSurvives from "./lukso/profile-survives.js";
import * as guardianThreshold from "./lukso/guardian-threshold.js";
import * as recoveryKeyScope from "./lukso/recovery-key-scope.js";
import * as guardianPicks from "./lukso/guardian-picks.js";
import * as keySwap from "./lukso/key-swap.js";
import * as sameAddress from "./lukso/same-address.js";
import * as followRegistry from "./lukso/follow-registry.js";
import * as twoLists from "./lukso/two-lists.js";
import * as followCall from "./lukso/follow-call.js";
import * as followBatch from "./lukso/follow-batch.js";
import * as followNotify from "./lukso/follow-notify.js";
import * as followCounts from "./lukso/follow-counts.js";
import * as fixedCode from "./lukso/fixed-code.js";
import * as callForward from "./lukso/call-forward.js";
import * as selectorMap from "./lukso/selector-map.js";
import * as plugInExtension from "./lukso/plug-in-extension.js";
import * as callerAppended from "./lukso/caller-appended.js";
import * as extensionTrust from "./lukso/extension-trust.js";
import * as mutualAddress from "./lukso/mutual-address.js";
import * as linkedDeploy from "./lukso/linked-deploy.js";
import * as addressPreview from "./lukso/address-preview.js";
import * as ownershipHandoff from "./lukso/ownership-handoff.js";
import * as setupBundle from "./lukso/setup-bundle.js";
import * as chainsMatch from "./lukso/chains-match.js";
import * as ownerDetour from "./lukso/owner-detour.js";
import * as directCall from "./lukso/direct-call.js";
import * as forwardToOwner from "./lukso/forward-to-owner.js";
import * as callChecklist from "./lukso/call-checklist.js";
import * as magicValueGo from "./lukso/magic-value-go.js";
import * as postCallCheck from "./lukso/post-call-check.js";
import * as oneStepLoss from "./lukso/one-step-loss.js";
import * as pendingOwner from "./lukso/pending-owner.js";
import * as acceptSwitch from "./lukso/accept-switch.js";
import * as neverAccepts from "./lukso/never-accepts.js";
import * as transferNotice from "./lukso/transfer-notice.js";
import * as renounceTwoStep from "./lukso/renounce-two-step.js";
import * as silentTransfer from "./lukso/silent-transfer.js";
import * as receiverSocket from "./lukso/receiver-socket.js";
import * as typeIdTags from "./lukso/typeid-tags.js";
import * as transferHook from "./lukso/transfer-hook.js";
import * as delegateSwap from "./lukso/delegate-swap.js";
import * as acceptOrReject from "./lukso/accept-or-reject.js";
import * as ownedList from "./lukso/owned-list.js";
import * as assetMap from "./lukso/asset-map.js";
import * as autoRegister from "./lukso/auto-register.js";
import * as entryRemoved from "./lukso/entry-removed.js";
import * as issuedList from "./lukso/issued-list.js";
import * as crossLink from "./lukso/cross-link.js";
import * as vinyl from "./music/vinyl.js";
import * as eqLedBars from "./music/eq-led-bars.js";
import * as radialEqHalo from "./music/radial-eq-halo.js";
import * as subwooferCone from "./music/subwoofer-cone.js";
import * as drumPadMatrix from "./music/drum-pad-matrix.js";
import * as cassetteReels from "./music/cassette-reels.js";
import * as mixerFaders from "./music/mixer-faders.js";
import * as vuNeedle from "./music/vu-needle.js";
import * as oscilloscope from "./music/oscilloscope.js";
import * as chordPrism from "./music/chord-prism.js";
import * as microphone from "./music/microphone.js";
import * as keyboardRoll from "./music/keyboard-roll.js";
import * as synthKnobs from "./music/synth-knobs.js";
import * as metronome from "./music/metronome.js";
import * as headphones from "./music/headphones.js";
import * as stepRing from "./music/step-ring.js";
import * as dawTimeline from "./music/daw-timeline.js";
import * as radioDial from "./music/radio-dial.js";
import * as djDecks from "./music/dj-decks.js";
import * as guitarStrings from "./music/guitar-strings.js";
import * as soundTunnel from "./music/sound-tunnel.js";
import * as laserHarp from "./music/laser-harp.js";
import * as stageLights from "./music/stage-lights.js";
import * as crowdLights from "./music/crowd-lights.js";
import * as patchBay from "./music/patch-bay.js";
import * as drumKit from "./music/drum-kit.js";
import * as closingBell from "./music/closing-bell.js";
import * as chatBubbles from "./music/chat-bubbles.js";
import * as longPost from "./music/long-post.js";
import * as victoryLap from "./music/victory-lap.js";
import * as weekLoop from "./music/week-loop.js";
import * as tasteGem from "./music/taste-gem.js";
import * as yearCalendar from "./music/year-calendar.js";
import * as toastGlasses from "./music/toast-glasses.js";
import * as fireworks from "./music/fireworks.js";
import * as phoneCrowd from "./music/phone-crowd.js";
import * as gmSunrise from "./music/gm-sunrise.js";
import * as dipClimb from "./music/dip-climb.js";
import * as blockTower from "./music/block-tower.js";
import * as peopleCircle from "./music/people-circle.js";
import * as chainRescue from "./music/chain-rescue.js";
import * as coinStack from "./music/coin-stack.js";
import * as cheerClap from "./music/cheer-clap.js";
import * as firmGrip from "./music/firm-grip.js";
import * as headQuestions from "./music/head-questions.js";
import * as hushAndRoar from "./music/hush-and-roar.js";
import * as wakeUpCall from "./music/wake-up-call.js";
import * as lowPointRide from "./music/low-point-ride.js";
import * as handShake from "./music/hand-shake.js";
import * as rainToast from "./music/rain-toast.js";
import * as bagAndPlan from "./music/bag-and-plan.js";
import * as corkPop from "./music/cork-pop.js";
import * as sparklerTrails from "./music/sparkler-trails.js";
import * as longTable from "./music/long-table.js";
import * as marqueeSign from "./music/marquee-sign.js";
import * as tiltingRoom from "./music/tilting-room.js";
import * as fracturedGrid from "./music/fractured-grid.js";
import * as strobeBeams from "./music/strobe-beams.js";
import * as offbeatFigure from "./music/offbeat-figure.js";
import * as silkCurrent from "./music/silk-current.js";
import * as zitherStrings from "./music/zither-strings.js";
import * as risingLanterns from "./music/rising-lanterns.js";
import * as moonWater from "./music/moon-water.js";
import * as openRoad from "./music/open-road.js";
import * as handsUp from "./music/hands-up.js";
import * as heartPulse from "./music/heart-pulse.js";
import * as openingDoors from "./music/opening-doors.js";
import * as bowedCello from "./music/bowed-cello.js";
import * as morningWindow from "./music/morning-window.js";
import * as warmCup from "./music/warm-cup.js";
import * as sprout from "./music/sprout.js";
import * as voicesJoining from "./music/voices-joining.js";
import * as linkedGlobe from "./music/linked-globe.js";
import * as mosaicTiles from "./music/mosaic-tiles.js";
import * as profileAssemble from "./music/profile-assemble.js";

export const RIG_MODULES = [
  monolith,
  cartography,
  nodeNetwork,
  vault,
  prism,
  scan,
  converge,
  waveform,
  helix,
  atom,
  tunnel,
  matrix,
  crown,
  scatter,
  ringsAscend,
  pendulum,
  ripple,
  luksoNetwork,
  upProfileHub,
  keyManagerGate,
  permissionMatrix,
  lsp9VaultSplit,
  multicallBatch,
  relayGasless,
  assetReceiveFlow,
  socialGraphLink,
  seedVsUpCompare,
  onchainRegistry,
  singleKeyVault,
  gasSponsor,
  gasAllowance,
  coinVsItem,
  tokenCard,
  profileShelves,
  receiverReact,
  profilePage,
  tileTypes,
  miniAppFrame,
  gridKeyPointer,
  setdataGate,
  privateTab,
  buildingBlocks,
  contractAccount,
  profileTravels,
  appScope,
  agentRevoke,
  ownerRoot,
  profileSurvives,
  guardianThreshold,
  recoveryKeyScope,
  guardianPicks,
  keySwap,
  sameAddress,
  followRegistry,
  twoLists,
  followCall,
  followBatch,
  followNotify,
  followCounts,
  fixedCode,
  callForward,
  selectorMap,
  plugInExtension,
  callerAppended,
  extensionTrust,
  mutualAddress,
  linkedDeploy,
  addressPreview,
  ownershipHandoff,
  setupBundle,
  chainsMatch,
  ownerDetour,
  directCall,
  forwardToOwner,
  callChecklist,
  magicValueGo,
  postCallCheck,
  oneStepLoss,
  pendingOwner,
  acceptSwitch,
  neverAccepts,
  transferNotice,
  renounceTwoStep,
  silentTransfer,
  receiverSocket,
  typeIdTags,
  transferHook,
  delegateSwap,
  acceptOrReject,
  ownedList,
  assetMap,
  autoRegister,
  entryRemoved,
  issuedList,
  crossLink,
  vinyl,
  eqLedBars,
  radialEqHalo,
  subwooferCone,
  drumPadMatrix,
  cassetteReels,
  mixerFaders,
  vuNeedle,
  oscilloscope,
  chordPrism,
  microphone,
  keyboardRoll,
  synthKnobs,
  metronome,
  headphones,
  stepRing,
  dawTimeline,
  radioDial,
  djDecks, guitarStrings, soundTunnel, laserHarp, stageLights, crowdLights, patchBay, drumKit,
  closingBell, chatBubbles, longPost, victoryLap, weekLoop, tasteGem, yearCalendar,
  toastGlasses, fireworks, phoneCrowd, gmSunrise, dipClimb, blockTower, peopleCircle, chainRescue, coinStack,
  cheerClap, firmGrip, headQuestions, hushAndRoar, wakeUpCall, lowPointRide, handShake, rainToast, bagAndPlan, corkPop, sparklerTrails, longTable, marqueeSign,
  tiltingRoom, fracturedGrid, strobeBeams, offbeatFigure, silkCurrent, zitherStrings, risingLanterns, moonWater, openRoad, handsUp,
  heartPulse, openingDoors, bowedCello, morningWindow, warmCup, sprout, voicesJoining, linkedGlobe, mosaicTiles, profileAssemble,
];

// Construction order for ActionRig: every part of every module.
export const PARTS = RIG_MODULES.flatMap((m) => m.parts);
