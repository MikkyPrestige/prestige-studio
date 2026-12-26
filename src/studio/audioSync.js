export class VoiceoverSync {
  constructor() {
    this.audio = new Audio();
    this.audio.preload = "auto";
    this.objectUrl = null;
    this.fileName = "";
    this.duration = 0;
    this.offset = 0; // the sheet's "audioStart": its time 0 is this far into the file

    this.audio.addEventListener("loadedmetadata", () => {
      if (Number.isFinite(this.audio.duration)) {
        this.duration = this.audio.duration;
      }
    });
  }

  loadFile(file) {
    if (!file) return null;

    if (this.objectUrl) {
      URL.revokeObjectURL(this.objectUrl);
      this.objectUrl = null;
    }

    this.objectUrl = URL.createObjectURL(file);
    this.fileName = file.name;
    this.audio.src = this.objectUrl;
    this.audio.load();

    return {
      fileName: this.fileName,
      url: this.objectUrl,
    };
  }

  clear() {
    this.pause();
    if (this.objectUrl) {
      URL.revokeObjectURL(this.objectUrl);
      this.objectUrl = null;
    }
    this.fileName = "";
    this.duration = 0;
    this.audio.removeAttribute("src");
    this.audio.load();
  }

  hasAudio() {
    return Boolean(this.objectUrl);
  }

  async play(startTimeSec = null) {
    if (!this.hasAudio()) return;
    if (typeof startTimeSec === "number" && Number.isFinite(startTimeSec)) {
      this.seek(startTimeSec);
    }
    try {
      await this.audio.play();
    } catch {
      // Autoplay/playback interruption safety
    }
  }

  pause() {
    if (!this.hasAudio()) return;
    this.audio.pause();
  }

  seek(timeSec) {
    if (!this.hasAudio()) return;
    const clamped = Math.max(0, Number(timeSec) || 0) + this.offset;
    if (Math.abs(this.audio.currentTime - clamped) > 0.03) {
      this.audio.currentTime = clamped;
    }
  }

  /** Keeps the same place in the sheet when its audio start changes. */
  setOffset(seconds) {
    const next = Math.max(0, Number(seconds) || 0);
    if (next === this.offset) return;
    const at = this.hasAudio() ? Math.max(0, this.audio.currentTime - this.offset) : 0;
    this.offset = next;
    this.seek(at);
  }

  getCurrentTime(fallbackTimeSec = 0) {
    if (!this.hasAudio()) return fallbackTimeSec;
    return Math.max(0, this.audio.currentTime - this.offset);
  }

  isPlaying() {
    return this.hasAudio() && !this.audio.paused && !this.audio.ended;
  }
}
