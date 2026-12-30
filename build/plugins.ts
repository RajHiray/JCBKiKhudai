import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import type { HtmlTagDescriptor, Plugin } from 'vite';

/** Only files from the game itself may run or load. */
const CONTENT_POLICY = [
  "default-src 'self'",
  "img-src 'self' data: blob:",
  "style-src 'self' 'unsafe-inline'",
  "object-src 'none'",
  "base-uri 'none'",
].join('; ');

/** Adds the icon and app description, and in finished builds the content policy. The single file has none of these. */
export const pageHead = (isBuild: boolean): Plugin => ({
  name: 'page-head',
  transformIndexHtml: () => {
    const tags: HtmlTagDescriptor[] = [
      { tag: 'link', attrs: { rel: 'icon', href: './icon.svg', type: 'image/svg+xml' } },
      { tag: 'link', attrs: { rel: 'apple-touch-icon', href: './icon-192.png' } },
      { tag: 'link', attrs: { rel: 'manifest', href: './manifest.webmanifest' } },
    ];
    if (isBuild) {
      tags.push({
        tag: 'meta',
        attrs: { 'http-equiv': 'Content-Security-Policy', content: CONTENT_POLICY },
        injectTo: 'head-prepend',
      });
    }
    return tags;
  },
});

/** Writes the service worker with a list of every file the game needs, so it opens without a connection. */
export const offline = (publicFolder: string): Plugin => ({
  name: 'offline',
  apply: 'build',
  generateBundle: {
    order: 'post',
    async handler(_, bundle) {
      const template = await readFile(new URL('./service-worker.js', import.meta.url), 'utf8');
      const publicFiles = (await readdir(publicFolder)).sort();
      const hash = createHash('sha256').update(template);
      for (const name of Object.keys(bundle).sort()) {
        const output = bundle[name];
        if (output) hash.update(name).update(output.type === 'chunk' ? output.code : output.source);
      }
      for (const name of publicFiles) hash.update(name).update(await readFile(`${publicFolder}/${name}`));

      const files = ['./', ...Object.keys(bundle).sort(), ...publicFiles];
      const source = template
        .replace('__VERSION__', hash.digest('hex').slice(0, 12))
        .replace('__FILES__', JSON.stringify(files));
      this.emitFile({ type: 'asset', fileName: 'sw.js', source });
    },
  },
});

/** Gives the single-file version a name that makes sense in a Downloads folder. */
export const renamePage = (fileName: string): Plugin => ({
  name: 'rename-page',
  apply: 'build',
  enforce: 'post',
  generateBundle: {
    order: 'post',
    handler(_, bundle) {
      const page = bundle['index.html'];
      if (page) page.fileName = fileName;
    },
  },
});
