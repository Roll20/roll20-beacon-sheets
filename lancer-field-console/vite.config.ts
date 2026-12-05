import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
export default defineConfig(({ mode }) => ({
  plugins: [vue()],
  base: process.env.VITE_SHEET_PATH && process.env.VITE_SHEET_SHORT_NAME ? `${process.env.VITE_SHEET_PATH}/${process.env.VITE_SHEET_SHORT_NAME}/` : './',
  define: { __OFFLINE__: JSON.stringify(mode === 'development') },
  build: {
    target: 'es2022', cssCodeSplit: false,
    rollupOptions: { input: 'src/main.ts', output: { entryFileNames: 'sheet.js', inlineDynamicImports: true, assetFileNames: a => a.names?.some(n => n.endsWith('.css')) ? 'sheet.css' : 'assets/[name][extname]' } }
  }
}));
