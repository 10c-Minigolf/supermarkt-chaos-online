const fs = require('node:fs');
const { unzipSync } = require('fflate');
const files=unzipSync(fs.readFileSync('cloudflare-game.zip'));
fs.mkdirSync('public/assets',{recursive:true});
for (const name of Object.keys(files)) {
  if (/^public\/(index\.html|assets\/[a-zA-Z0-9_-]+\.(css|js))$/.test(name))
    fs.writeFileSync(name,files[name]);
}
if(!files['public/index.html']) throw Error('Missing game');
