import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createServer} from 'vite';
import {localKitPreviewPlugin} from '../server/localKitPreview.mjs';
import {partnerQrSvg} from '../shared/partnerQr.mjs';

test('Regenerating the local kit invalidates its cache without reloading an open studio',()=>{
 const changed=[],module={id:'preview'},server={moduleGraph:{invalidateModule:m=>changed.push(m)}};
 const update=localKitPreviewPlugin().handleHotUpdate;
 assert.deepEqual(update({file:'/repo/examples/partner-kit/previews/cover.webp',modules:[module],server}),[]);
 assert.deepEqual(changed,[module]);
 assert.equal(update({file:'/repo/src/main.js',modules:[module],server}),undefined);
});
test('Partners uses the original white transparent Community QR, with a real destination',()=>{
 const svg=partnerQrSvg('https://example.com/event');
 assert.match(svg,/fill="#ffffff"/);assert.doesNotMatch(svg,/<rect /);
 assert.throws(()=>partnerQrSvg('javascript:alert(1)'));
 assert.throws(()=>partnerQrSvg('not a link'));
});
test('Kit imports remain independent collections and preserve editable QR and badge settings',async()=>{
 const cacheDir=await mkdtemp(join(tmpdir(),'kit-test-'));
 const server=await createServer({root:process.cwd(),configFile:false,cacheDir,optimizeDeps:{noDiscovery:true,include:[]},server:{middlewareMode:true,hmr:false},appType:'custom',logLevel:'silent'});
 try{
  const {partnerKitAssets}=await server.ssrLoadModule('/studio/src/assets-tool/partnerKit.ts');
  const a=await partnerKitAssets('partner-kit-webinar'),b=await partnerKitAssets('partner-kit-webinar');
  assert.equal(a.length,6);assert.equal(new Set([...a,...b].map(p=>p.id)).size,12);
  for(const page of a)assert.deepEqual(page.series.map(p=>p.id),a.map(p=>p.id));
  const pull=(await partnerKitAssets('partner-kit-pull-up'))[0];
  const blocks=pull.editor.pages[0].sections[0].columns[0];
  assert.equal(blocks.find(b=>b.qr).qr.url,'https://example.com/event');
  const badge=blocks.find(b=>b.badge);assert.equal(badge.badge.format,'expert-symbol');assert.equal(badge.badge.partnerName,'Partner name');
  const email=(await partnerKitAssets('partner-kit-email-signature'))[0];
  const eb=email.editor.pages[0].sections[0].columns[0];
  assert.equal(eb.filter(b=>b.badge).length,1);assert.equal(eb.find(b=>b.badge).badge.treatment,'dark-outline');
  const guides=await partnerKitAssets('partner-kit-guides');assert.equal(guides.length,8);
  for(const guide of guides.slice(0,4)){
   const layers=guide.editor.pages[0].sections[0].columns[0].filter(b=>b.id!=='original-gradient');
   assert.equal(new Set(layers.map(b=>b.editor.groupId)).size,1);
   assert.ok(layers.some(b=>b.kind==='text'));assert.ok(layers.some(b=>b.badge));
   for(const {editor:e} of layers){
    assert.equal(e.rotationY,18);
    assert.ok(Math.abs(e.x+e.widthPx*e.transformOrigin[0]-600)<.001);
    assert.ok(Math.abs(e.y+e.height*e.transformOrigin[1]-337.5)<.001);
   }
  }
  for(const guide of guides.slice(4))assert.ok(guide.editor.pages[0].sections[0].columns[0].every(b=>!b.editor.rotationY));
  const all=await partnerKitAssets('partner-kit');assert.equal(all.length,56);
 }finally{await server.close();await rm(cacheDir,{recursive:true,force:true});}
});
