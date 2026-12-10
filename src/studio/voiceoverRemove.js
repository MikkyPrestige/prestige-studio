// Takes the loaded voiceover or track out of the studio. Everything it
// touches is passed in, so the order of the steps can be tested without a
// browser. The order matters: stop sound first, make a decode that is still
// running throw its result away, then drop the audio and its saved copy.

export const REMOVED_NOTE =
  "Audio removed. Preview and export are silent now. Choose Audio or Record to add one again.";

export async function removeVoiceover({ pause, cancelLoad, clearAudio, clearData, clearSaved, refresh }) {
  pause();
  cancelLoad();
  clearAudio();
  clearData();
  await clearSaved();
  refresh();
  return REMOVED_NOTE;
}
