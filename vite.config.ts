import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { pages, pageTitle, type Page } from './src/pages'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    {
      // Directory indexes keep deep links working on static hosts without rewrite rules.
      name: 'lab-page-entries',
      enforce: 'post',
      generateBundle(_, bundle) {
        const index = bundle['index.html']
        if (index?.type !== 'asset') this.error('Missing lab entry page')
        for (const key of Object.keys(pages) as Page[]) {
          if (key === 'start') continue
          this.emitFile({
            type: 'asset',
            fileName: pages[key].path.slice(1) + 'index.html',
            source: String(index.source).replace(
              /<title>.*?<\/title>/,
              '<title>' + pageTitle(key) + '</title>',
            ),
          })
        }
      },
    },
  ],
})
