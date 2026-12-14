// Repack unmodified transparent sprite sheets as local scripts. A file://
// browser treats images as opaque origins, but the portrait UI needs to
// export frames from its own canvas. No server or special flags required.
const fs = require('node:fs');
const path = require('node:path');
const [name, source] = process.argv.slice(2);
if (!/^(hero|fiend|big|run|wrath|strike)$/.test(name) || !source) {
  throw Error('node tools/actors-pack.cjs <hero|fiend|big|run|wrath|strike> <original.png>');
}
const png = fs.readFileSync(source);
if (png.readUInt32BE(0) !== 0x89504e47) throw Error('Expected a PNG sheet');
const dest = path.resolve(__dirname, '../app/art/actors-' + name + '.js');
fs.writeFileSync(dest, 'window.__guidengSprite("' + name + '","data:image/png;base64,' + png.toString('base64') + '");\n');
console.log(dest, png.readUInt32BE(16), png.readUInt32BE(20));

