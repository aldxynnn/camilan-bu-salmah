// Only files in this list belong on the public site. No npm installation is needed.
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const output = path.join(root, 'dist');
const dishes = ['rempeyek', 'rengginang', 'donat', 'popcorn', 'odading'];
const files = [
  'index.html',
  'style.css',
  'journey.css',
  'tray.js',
  'tray-worker.js',
  'journey.js',
  'script.js',
  'assets/icons/mark.svg',
  'assets/scene/pelamunan.svg',
  ...[
    'caveat-latin-500-normal',
    'dm-sans-latin-wght-normal',
    'newsreader-latin-standard-italic',
    'newsreader-latin-standard-normal',
  ].map((name) => 'assets/fonts/' + name + '.woff2'),
  ...['caveat', 'dm-sans', 'newsreader'].map((name) => 'assets/fonts/' + name + '-LICENSE.txt'),
  ...[...dishes, 'rempeyek-sm', ...dishes.map((name) => name + '-detail')].map(
    (name) => 'assets/menu/' + name + '.webp'
  ),
  ...['dapur', 'daun', 'kacang', 'meja-sm', 'meja', 'peyek', 'remah', 'sajian'].map(
    (name) => 'assets/scene/' + name + '.webp'
  ),
  ...[...dishes, 'dapur', 'jagung', 'popcorn-2', 'popcorn-3'].map((name) => 'assets/tour/' + name + '.webp'),
  'assets/tour/sore.mp3',
  'assets/tour/world.js',
  'assets/tour/mesh-worker.js',
  'assets/tour/THREE-LICENSE.txt',
];

for (const file of files) {
  const entry = fs.lstatSync(path.join(root, file));
  if (!entry.isFile() || entry.size === 0) throw new Error('Missing public asset ' + file);
}
// Refuse to overwrite unrelated files if dist is reused locally.
if (fs.existsSync(output)) {
  if (!fs.lstatSync(output).isDirectory()) throw new Error('Invalid dist directory');
  for (const entry of fs.readdirSync(output, { recursive: true, withFileTypes: true })) {
    const relative = path.relative(output, path.join(entry.parentPath, entry.name)).split(path.sep).join('/');
    if (entry.isSymbolicLink() || (!entry.isDirectory() && !files.includes(relative))) {
      throw new Error('Unexpected entry in dist/ ' + relative);
    }
  }
}
for (const file of files) {
  const target = path.join(output, file);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.copyFileSync(path.join(root, file), target);
}
console.log('Ready in dist/ with', files.length, 'public files.');
