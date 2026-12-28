import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { offline, pageHead, renamePage } from './build/plugins.ts';

const PUBLIC_FOLDER = 'public';

/**
 * The same game is built in three ways:
 * - web: a folder for a web server, which also works offline after the first visit
 * - single: one HTML file to open with a double-click
 * - app: a folder for the Windows and Android apps
 */
export default defineConfig(({ mode, command }) => {
  const isSingle = mode === 'single';
  return {
    base: './',
    publicDir: isSingle ? false : PUBLIC_FOLDER,
    build: {
      outDir: `dist/${mode}`,
      target: 'es2022',
      // Three.js is most of the download and is needed at once, so splitting it would not help.
      chunkSizeWarningLimit: 1000,
    },
    plugins: [
      ...(isSingle
        ? [viteSingleFile({ removeViteModuleLoader: true }), renamePage('JCBkiKhudai.html')]
        : [pageHead(command === 'build')]),
      ...(mode === 'web' ? [offline(PUBLIC_FOLDER)] : []),
    ],
  };
});
