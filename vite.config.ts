import react from '@vitejs/plugin-react'
import { configDefaults, defineConfig } from 'vitest/config'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  test: {
    // Locally installed agent skills ship their own test files.
    exclude: [...configDefaults.exclude, '.claude/**'],
  },
})
