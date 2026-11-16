import { defineConfig } from 'vite'
import { resolve } from 'path'

// Builds the page-injected extract bundle as a self-contained IIFE.
// Injected via chrome.scripting.executeScript({ files: ['extract-bundle.js'] }).
// Sets window.__llExtract on each frame; a second executeScript call reads it.
export default defineConfig({
  build: {
    outDir: 'dist',
    emptyOutDir: false,
    lib: {
      entry: resolve(__dirname, 'src/extract/bundle.ts'),
      name: 'ListingLensExtract',
      formats: ['iife'],
      fileName: () => 'extract-bundle.js',
    },
    rollupOptions: {
      output: {
        inlineDynamicImports: true,
      },
    },
  },
})
