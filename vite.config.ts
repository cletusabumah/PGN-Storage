import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  base: './', // relative links, so that a build also works in a subfolder, as on GitHub Pages
  plugins: [react()],
  test: {
    include: ['tests/**/*.test.{ts,tsx}'],
    testTimeout: 30_000, // the tests with several games take a few seconds on slow machines
  },
})
