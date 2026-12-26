import { VoiceoverSync } from "./audioSync.js";

export class StudioAudioController {
  constructor() {
    this.voiceover = new VoiceoverSync();
    this.isExporting = false;
  }

  loadFile(file) {
    if (!file) return null;
    return this.voiceover.loadFile(file);
  }

  clearFile() {
    this.voiceover.clear();
  }

  hasAudio() {
    return this.voiceover.hasAudio();
  }

  getFileName() {
    return this.voiceover.fileName || "";
  }

  playFrom(timeSec = 0) {
    if (this.isExporting) return;
    if (this.voiceover.hasAudio()) {
      this.voiceover.play(timeSec);
    }
  }

  pause() {
    this.voiceover.pause();
  }

  setOffset(seconds) {
    this.voiceover.setOffset(seconds);
  }

  seek(timeSec) {
    if (this.isExporting) return;
    if (this.voiceover.hasAudio()) {
      this.voiceover.seek(timeSec);
    }
  }

  beforeExport() {
    this.isExporting = true;
    this.voiceover.pause();
  }

  afterExport() {
    this.isExporting = false;
  }

  stepPreviewTime({
    currentTimeSec,
    dtSec,
    durationSec,
    isPlaying,
    onReachEnd,
  }) {
    if (this.isExporting || !isPlaying) {
      return currentTimeSec;
    }

    let nextTime = currentTimeSec;

    if (this.voiceover.hasAudio()) {
      nextTime = this.voiceover.getCurrentTime(currentTimeSec);
      if (this.voiceover.audio.ended || nextTime >= durationSec) {
        this.voiceover.pause();
        nextTime = Math.min(nextTime, durationSec);
        if (typeof onReachEnd === "function") onReachEnd(nextTime);
      }
      return nextTime;
    }

    nextTime = currentTimeSec + Math.min(Math.max(0, dtSec), 0.1);
    if (nextTime >= durationSec) {
      nextTime = durationSec;
      if (typeof onReachEnd === "function") onReachEnd(nextTime);
    }
    return nextTime;
  }
}
