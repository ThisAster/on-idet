'use strict';
const fs = require('node:fs');
const path = require('node:path');
const {createHash}=require('node:crypto');
const root = path.resolve(__dirname, '..');
const text = name => fs.readFileSync(path.join(root, name), 'utf8');
const media = name => fs.readFileSync(path.join(root, 'assets', name), 'base64');
const audio = ['amb', 'door', 'breath', 'laugh', 'scare', 'whisper','father','call','pig-line'];
const clips = Object.fromEntries(audio.map(name => [name, media('sounds/' + name + '.mp3')]));
const faces = Array.from({length: 7}, (_, i) =>
  'data:image/jpeg;base64,' + media('faces/' + (i + 1) + '.jpg'));
const portraits = ['01-stare','02-grin','03-signal','04-scream'].map(name =>
  'data:image/webp;base64,' + media('portraits/' + name + '.webp'));
const modules = ['festival', 'mayhem', 'hunters', 'core', 'raster', 'materials', 'torches', 'school', 'figures', 'ravil', 'items', 'basketball', 'finds', 'locks', 'sound', 'ui', 'credits', 'transport', 'net', 'voice', 'cinema', 'pig', 'inventory', 'zasvet', 'winter', 'revel', 'battle', 'main'];
const source = modules.map(name => text('src/' + name + '.js')).join('\n')
  .replace('INCLUDE_PORTRAITS', () => JSON.stringify(portraits))
  .replace('INCLUDE_TITLE', () => media('credits.png'))
  .replace('INCLUDE_ZFACE', () => media('portraits/zasvet.webp'))
  .replace('INCLUDE_CLIPS', () => JSON.stringify(clips))
  .replace('INCLUDE_PHOTOS', () => JSON.stringify(faces));
const engine = '/*\n' + text('node_modules/three/LICENSE') + '\n*/\n' +
  text('node_modules/three/build/three.min.js');
const page = text('src/template.html')
  .replace('/*ENGINE*/', () => engine)
  .replace('/*APP*/', () => source);
// Reproducible across local, hosted and offline copies, including server-only changes.
const build=createHash('sha256').update(page).update(text('server.cjs')).update(text('src/rooms.cjs'))
  .update(text('src/voice-server.cjs')).update(fs.readFileSync(path.join(root,'docs/credits.mp3'))).digest('hex').slice(0,8);
const html=page.replace('BUILD_ID',build);
for (const script of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) new Function(script[1]);
if (process.argv.includes('--check')) {
  if (text('docs/index.html') !== html) throw new Error('Выполни npm run build и добавь обновлённый docs/index.html в коммит.');
  console.log('Готовый HTML соответствует исходникам.');
} else {
  fs.mkdirSync(path.join(root, 'docs'), {recursive: true});
  fs.writeFileSync(path.join(root, 'docs/index.html'), html);
  console.log('Игра собрана в docs/index.html');
  const offline=process.argv.indexOf('--offline');
  if(offline>=0){
    const target=process.argv[offline+1];
    if(!target||path.resolve(target)===path.join(root,'docs/index.html'))throw Error('Укажи отдельный HTML для игры без сервера.');
    const track=fs.readFileSync(path.join(root,'docs/credits.mp3'),'base64');
    fs.writeFileSync(target,html.replace("'./credits.mp3'",()=>"'data:audio/mpeg;base64,"+track+"'"));
  }
}
