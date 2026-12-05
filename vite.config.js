import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  build: {
    // The studio, plus a small page for testing Auto-captions on a device, and the plain page
    // Auto-captions listens on when the studio is too heavy for a phone.
    rollupOptions: { input: { main: 'index.html', asrTest: 'asr-test.html', captions: 'captions.html' } },
  },
  devtools: {
    // Remove this `apply` property to enable devtools for build as well
    apply: 'serve',
  },
})
