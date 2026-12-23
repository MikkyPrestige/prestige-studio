# Auto-captions notes

How Auto-captions listens on a device, what survives a crashed tab, and what was tried on iPhone. Use `/asr-test.html` to compare speech library versions before changing anything.

## How it works

### Auto-captions

With a voiceover loaded or recorded, **Auto-captions** listens to it on your device with a Whisper speech model and shows what it heard, one line per phrase. Fix wrong words, untick lines that are not speech, then choose **Fit my N cues** (keeps your actions, groups the lines at the longest pauses) or **One cue per line**. Apply writes the captions and cue times. The model runs in a Web Worker so the page stays responsive; **Quick** (smallest download) or **Better** (larger, slower). Nothing about your audio is uploaded: the speech library loads from jsDelivr (pinned to one version) and the model files from Hugging Face once, then they are cached in your browser. A short list of LUKSO terms (LUKSO, LYX, LSP6, ERC725Y) is corrected automatically; check names and jargon, because small models mishear them. Limit: 10 minutes of audio. Music and singing transcribe badly.


### Languages

The dialog has a language picker (English, Chinese, Japanese, Korean, German, French, Spanish, Indonesian, Dutch, Igbo, Yoruba) that is remembered between visits. English uses the small English-only models. The other languages use Whisper's multilingual models: Quick is the Base model and Better is the Small one, both larger downloads than the English pair. The Tiny model is too weak outside English to offer.

Chinese and Japanese are written without spaces, so every character is one caption word: lines break between characters, punctuation stays with the character before it, and the word highlight steps character by character. A Latin word or number inside the text stays whole. Korean, German, French, Spanish, Indonesian and Dutch use spaces like English; UPPERCASE follows each language's own letters (German ß becomes SS).

Igbo and Yoruba are captioned from a script instead, because the speech models cannot do them reliably: Igbo is not supported at all, and Yoruba gets more words wrong than right at the sizes that run in a browser. Pick the language, paste what you said with one line for each cue, and press Place my lines. No model is used and nothing downloads. The lines are placed using the pauses in your recording, the same way Time to voiceover finds cue changes, so leave a clear pause between lines. The result shows each line with its time, ready to edit, and a line that lands in the wrong place can be moved afterwards by dragging its marker in Time to voiceover. Script captions have no word-by-word highlight, since nothing knows when each word is said. Dot-below letters and tone marks are kept, and UPPERCASE keeps them too.

The word fixes (LUKSO, LYX, LSP numbers) are English only, and UPPERCASE is offered for every language that has capitals. Accuracy depends on the language, the model and the recording, so read the lines before applying them.
### Survives a crashed tab

The loaded voiceover is kept in your browser (IndexedDB, up to 40 MB, never uploaded), so it comes back after a reload. While Auto-captions is listening, a small note is left in browser storage; if the page is gone at the next start, the status bar says Auto-captions did not finish and that the device most likely ran out of memory. That is a message, not a fix: a phone that cannot hold the speech model will still drop the page. Try a computer or a shorter recording.

### Edited captions keep their highlight

If you fix a caption in Auto-captions and the number of words changes, the word highlight is kept. The first word keeps the time it was heard, and the rest are spread to the end of the phrase in proportion to word length, so the highlight stays roughly in step (the status note says how many captions use estimated timing). Untouched captions keep their exact times. Common mishearings of LUKSO (`luxu`, `luksu`, `lucsu`) are corrected too.

## Phones

### Auto-captions on phones listens on a clean page

on iPhone, iPad and low-memory Android phones, Start leaves the studio and listens on a plain page (`captions.html`, no 3D at all, extra safety on top of the pinned library), then brings you straight back with the result open. Your cue sheet is kept (it is autosaved) and the voiceover is read from the copy kept in the browser. If the browser still cuts the run off, reloading the plain page does not start again; you land on the studio with the "did not finish" note. If the voiceover was not stored (too big, or storage blocked), it listens in place as before. Laptops listen in place.

### Picture steps aside for Auto-captions

while Auto-captions listens, the 3D preview shrinks to a tiny size to free its big buffers, so the speech model has the memory to itself (phones close the page when both are held at once). It returns at full size, and is redrawn, when the run finishes, fails, is cancelled or the box is closed.

### Auto-captions on iPhone: parked

Works on laptops (library pinned to 4.3.2, checked with captions and MP4 export). On an iPhone the browser closes the page while the model listens, and the studio shows a "did not finish" note when you come back. What was tried, so it is not repeated: freeing the 3D preview (no help); listening on a plain page with no 3D (`captions.html`, no help); Low-memory mode (crashed on 4.3.2, returned nothing on 3.0.2, removed); library 3.0.2 (finished once on the test page, was cut off another time); library 4.3.2 (cut off). Known cause class: the browser's memory limit on iPhone, and newer ONNX Runtime builds with memory trouble on Safari 26 (https://github.com/microsoft/onnxruntime/issues/26827, https://github.com/huggingface/transformers.js/issues/1827). Ideas not tried: the Whisper Web demo's exact library and settings, a smaller or different speech model, running the speech in a different page with the model files pre-stored. Use `/asr-test.html` on the phone to compare versions before changing anything.

## Test page

### Auto-captions test page

`/asr-test.html` runs the same speech code as the studio with no 3D preview, lets you pick the speech library version, and notes how far each run got (loading, downloading, starting, listening). If the browser kills the page mid-run, reload it and the top box says which step it died at. Use it to tell a problem in the studio page from a problem in the speech library or the device. The file picker lists mp3, wav, m4a and the other common sound types, and a file the browser cannot read says so in plain words (a screen recording's sound often cannot be read; use an audio file).
