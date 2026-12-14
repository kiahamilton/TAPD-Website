const fs = require('node:fs');
const path = require('node:path');
const dist = path.join(__dirname, 'dist');
fs.rmSync(dist, {recursive:true, force:true});
fs.mkdirSync(dist, {recursive:true});
for (const name of ['index.html','styles.css','app.js','assets','tapd-social-preview.jpg','tapd-social-preview-v2.jpg','google1b4f115fa1ea209a.html']) {
  fs.cpSync(path.join(__dirname,name),path.join(dist,name),{recursive:true});
}
