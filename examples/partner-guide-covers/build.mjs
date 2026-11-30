import {readFile,writeFile,mkdtemp,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {randomUUID} from 'node:crypto';
import {createServer} from 'vite';
import sharp from 'sharp';
import opentype from 'opentype.js';
import {prepareTypography,badgeSvg,badgeGeometry} from '../../src/badges.js';

// The nested-frame direction uses the gallery's original color fields as
// independent, non-destructive crops. Headline, panel and badge stay editable.
const root=new URL('../../',import.meta.url),out=new URL('./',import.meta.url);
const originalFetch=globalThis.fetch;
globalThis.fetch=async(url,...args)=>typeof url==='string'&&url.startsWith('/')
  ?new Response(await readFile(new URL('public'+url,root))):originalFetch(url,...args);
await prepareTypography();
globalThis.fetch=originalFetch;
const fontBytes=await readFile(new URL('public/fonts/CameraPlain-Bold.ttf',root));
const font=opentype.parse(fontBytes.buffer.slice(fontBytes.byteOffset,fontBytes.byteOffset+fontBytes.byteLength));
const badgeModel=badgeGeometry('expert-compact');
let badge=badgeSvg('expert-compact',{year:'2026'});
for(const match of [...badge.matchAll(/href="(\/[^\"]+)"/g)]){
  const bytes=await readFile(new URL('public'+match[1],root));
  badge=badge.replace(match[0],`href="data:image/svg+xml;base64,${bytes.toString('base64')}"`);
}
badge=badge.replace('<svg ',`<svg width="${Math.ceil(badgeModel.width)}" height="${Math.ceil(badgeModel.height)}" `);
const referenceBytes=await sharp(Buffer.from(badge)).resize({width:1200}).png().toBuffer();
const referenceMeta=await sharp(referenceBytes).metadata();
const reference={name:'Original Partners Expert badge',src:'data:image/png;base64,'+referenceBytes.toString('base64'),width:referenceMeta.width,height:referenceMeta.height};
const cacheDir=await mkdtemp(join(tmpdir(),'partner-guides-vite-'));
const server=await createServer({root:root.pathname,cacheDir,configFile:false,optimizeDeps:{noDiscovery:true,include:[]},server:{middlewareMode:true,hmr:false},appType:'custom',logLevel:'silent'});
try{
  const {websiteTokens}=await server.ssrLoadModule('/studio/src/assets-tool/websiteTokens.ts');
  const {METRICS}=await import('../../src/badges.js');
  const {assetSchema,makeNode}=await server.ssrLoadModule('/studio/src/assets-tool/model.ts');
  const {editableAssetCollection}=await server.ssrLoadModule('/studio/src/assets-tool/assetCollection.ts');
  const white=websiteTokens['color-white'],ink=websiteTokens['color-ink'];
  const inset=Number.parseInt(websiteTokens['space-10']);
  const frame=(x,y,widthPx,height)=>({position:'absolute',x,y,widthPx,height});
  const text=(id,copy,x,y,w,h,size,leading,weight=700)=>({id,kind:'text',value:{runs:[{text:copy}],style:'Text',size,align:'left',color:white},editor:{...frame(x,y,w,h),appearance:{fontFamily:'Camera Plain',fontSize:size,fontWeight:weight,lineHeight:leading/size*100,letterSpacing:0,uppercase:false}}});
  const image=(id,src,alt,x,y,w,h,fit='contain')=>({id,kind:'image',value:{src,alt,caption:'',alignment:'center',width:100},editor:{...frame(x,y,w,h),appearance:{imageFit:fit,radius:0,shadow:'none'}}});
  const specs=[
    {slug:'do-i-need-a-developer',title:'Do I need a developer?',copy:'Do I need\na developer?',motion:8,focus:[.95,.04,.95,.05]},
    {slug:'how-to-hire-a-lovable-expert',title:'How to hire a Lovable expert',copy:'How to hire\na Lovable expert',motion:3,focus:[.95,.04,.95,.04]},
    {slug:'how-to-make-money-building-with-lovable',title:'How to make money building with Lovable',copy:'How to make money\nbuilding with\nLovable',motion:4,focus:[.05,.95,.06,.9]},
    {slug:'how-to-become-a-certified-lovable-expert',title:'How to become a certified Lovable expert',copy:'How to become\na certified\nLovable expert',motion:8,focus:[.05,.95,.08,.85]},
  ];
  const assets=[];
  for(const [index,spec] of specs.entries()){
    const blocks=[];
    const bg=await readFile(new URL(`public/gallery/motion-${spec.motion}.webp`,root));
    const meta=await sharp(bg).metadata();
    const gradient='data:image/webp;base64,'+bg.toString('base64');
    const portals=[
      {id:'original-gradient',rect:[0,0,1200,675],radius:0,angle:0},
      {id:'portal-outer',rect:[72,64,1056,547],radius:76,angle:18},
      {id:'portal-middle',rect:[128,112,912,451],radius:60,angle:10},
      {id:'portal-inner',rect:[184,160,768,355],radius:44,angle:0},
    ];
    for(const [layer,p] of portals.entries()){
      const [x,y,w,h]=p.rect;
      const block=image(p.id,gradient,layer?'Original gradient · nested frame':'Original Partners gallery gradient',x,y,w,h,'cover');
      const cropHeight=meta.width*h/w;
      block.value.crop={x:0,y:(meta.height-cropHeight)*spec.focus[layer],width:meta.width,height:cropHeight,sourceWidth:meta.width,sourceHeight:meta.height};
      block.editor.appearance.radius=p.radius;
      if(p.angle){block.editor.rotationY=p.angle;block.editor.perspective=1800;}
      blocks.push(block);
    }
    const panel={x:184,y:160,w:768,h:355};
    blocks.push({id:'contrast',kind:'shape',shape:'rectangle',editor:{...frame(panel.x,panel.y,panel.w,panel.h),opacity:.1,appearance:{fill:ink,radius:44}}});
    const lines=spec.copy.split('\n');
    const maxWidth=panel.w-inset*2,preferredSize=72;
    const naturalWidth=Math.max(...lines.map(line=>font.getAdvanceWidth(line,preferredSize,{kerning:true})));
    const size=Math.floor(Math.min(preferredSize,preferredSize*maxWidth/naturalWidth));
    const leading=size*.96,height=lines.length*leading;
    const x=panel.x+inset,y=panel.y+32;
    blocks.push(text('guide-title',spec.copy,x,y,maxWidth,height+16,size,leading));
    const bh=64,bw=bh*badgeModel.width/badgeModel.height;
    const badgeBlock=image('expert-badge',reference.src,'Expert · 2026',x,panel.y+panel.h-32-bh,bw,bh);
    badgeBlock.badge={format:'expert-compact',role:['Solution','Partner'],detail:['Expert','2026'],partnerName:'',partnerImage:''};
    blocks.push(badgeBlock);
    const label=text('guide-label',`Guide ${String(index+1).padStart(2,'0')}`,panel.x+panel.w-inset-160,panel.y+panel.h-32-27,160,28,20,26,600);
    label.value.align='right';blocks.push(label);
    const document={version:1,id:randomUUID(),title:spec.title,format:'landscape',dimensions:{width:1200,height:675},background:ink,grid:false,reference,updatedAt:Date.now(),
      nodes:[makeNode('text',{name:'Guide headline',text:spec.copy,x,y,w:maxWidth,h:height+16,fontSize:size,weight:'700',color:'white'})],
      editor:{version:1,pages:[{id:'asset-page',name:spec.title,sections:[{id:'asset-board',name:'Canvas',background:'transparent',padding:0,gap:0,blockGap:0,minHeight:675,columns:[blocks]}]}]}};
    const parsed=assetSchema.parse(document);
    assets.push(parsed);
    await writeFile(new URL(`${spec.slug}.asset.json`,out),JSON.stringify(parsed,null,2)+'\n');
    console.log(`${spec.title}: ${size}px, ${blocks.length} editable layers; badge ${bw.toFixed(2)} × ${bh}`);
  }
  const collection=editableAssetCollection(assets,assets[0].id);collection.title='Partners · Guide covers';
  await writeFile(new URL('Partners guides.collection.json',out),JSON.stringify(collection,null,2)+'\n');
  await writeFile(new URL('provenance.json',out),JSON.stringify({date:'2026-11-30',workspace:'partners',supersedes:'Revises the four existing guide covers with the nested-frame direction requested by Luc. Saved browser documents and all other kit templates remain independent.',reference:'User-supplied Sundance reference and the Partners gallery portal screenshot. Luc clarified: original gradient-filled frames, white badge, ultra-clean composition and a little perspective. No black title cartouche.',source:'src/gallery.js (mountPortal), src/badges.js, src/guidelines.js, studio/src/assets-tool/websiteTokens.ts',badgeMetrics:METRICS,composition:'1200 × 675. Four original non-destructive gradient crops. The outer and middle frames use native Y rotations of 18 and 10 degrees with 1800 px perspective, stepping towards a front-facing inner gradient. Camera Plain Bold 72 px headlines and intact proportional Expert badge remain front-facing and editable. All four share the same title anchor, frame geometry and typography; gradient crops alternate across frames.',guides:specs.map(({slug,title,motion,focus})=>({title,slug,sourceUrl:`https://pr-177038-tomgandhi-lgtm.beta.lovable.dev/guides/${slug}`,background:`public/gallery/motion-${motion}.webp`,cropFocus:focus})),contentScope:'The supplied preview redirects to Lovable login. Titles come from the user-supplied URLs and existing cover collection; no unverified article claims are added.'},null,2)+'\n');
}finally{await server.close();await rm(cacheDir,{recursive:true,force:true});}
