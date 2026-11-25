import { cp, mkdir, rm } from 'node:fs/promises';
import { resolve } from 'node:path';

const outDir = resolve('site-dist');
const siteDir = resolve('site');
const gameDistDir = resolve('dist');

await rm(outDir, { recursive: true, force: true });
await mkdir(outDir, { recursive: true });
await cp(siteDir, outDir, { recursive: true });
await cp(gameDistDir, resolve(outDir, 'jogar'), { recursive: true });
console.log('Built combined Official Website + Web Game (/jogar/) into site-dist/');
