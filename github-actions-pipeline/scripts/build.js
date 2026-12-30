// A stand-in build step, so the workflow has something to run and upload.
const fs = require('node:fs');
const path = require('node:path');

const out = path.join(__dirname, '..', 'dist');
fs.mkdirSync(out, { recursive: true });
const stamp = new Date().toISOString();
fs.writeFileSync(path.join(out, 'build-info.json'), JSON.stringify({ builtAt: stamp, node: process.version }, null, 2));
console.log(`wrote dist/build-info.json for node ${process.version}`);
