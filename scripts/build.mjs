import {cp, mkdir, readFile, rm, writeFile} from 'node:fs/promises';
import {build} from 'esbuild';
import postcss from 'postcss';
import tailwindcss from 'tailwindcss';

await rm('dist/public', {recursive: true, force: true});
await mkdir('dist/public', {recursive: true});
const [client, display] = await Promise.all([
  build({
    entryPoints: ['lan/main.tsx'],
    outdir: 'dist/public/bundle',
    entryNames: '[name]-[hash]',
    bundle: true,
    minify: true,
    target: ['es2022', 'safari16.4'],
    metafile: true,
    external: ['/assets/*'],
    plugins: [{
      name: 'tailwind',
      setup(builder) {
        builder.onLoad({filter: /base\.css$/}, async ({path}) => ({
          contents: (await postcss([tailwindcss({content: ['./*.tsx', './lan/*.tsx', './utils/*.tsx']})])
            .process(await readFile(path, 'utf8'), {from: path})).css,
          loader: 'css',
        }));
      },
    }],
  }),
  build({
    entryPoints: ['lan/display.ts'],
    outdir: 'dist/public/bundle',
    entryNames: '[name]-[hash]',
    bundle: true,
    minify: true,
    format: 'iife',
    target: 'chrome53',
    metafile: true,
    external: ['/assets/*'],
  }),
  build({
    entryPoints: ['lan/server.ts'],
    outfile: 'dist/server.mjs',
    bundle: true,
    platform: 'node',
    format: 'esm',
    packages: 'external',
  }),
  cp('assets', 'dist/public/assets', {recursive: true}),
]);
function pathFor(result, extension) {
  return Object.keys(result.metafile.outputs).find((path) => path.endsWith(extension)).replace(/^dist\/public/, '');
}
const page = (await readFile('index.html', 'utf8')).replace('CLIENT_JS', pathFor(client, '.js')).replace('CLIENT_CSS', pathFor(client, '.css'));
const tv = (await readFile('lan/display.html', 'utf8')).replace('DISPLAY_JS', pathFor(display, '.js')).replace('DISPLAY_CSS', pathFor(display, '.css'));
await Promise.all([writeFile('dist/public/index.html', page), writeFile('dist/public/tv.html', tv)]);
