import {readFile,writeFile,mkdtemp,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {randomUUID} from 'node:crypto';
import {createServer} from 'vite';
import sharp from 'sharp';
import opentype from 'opentype.js';
import {prepareTypography,badgeSvg,badgeGeometry} from '../../src/badges.js';

// Covers belong to Partners, using its existing badge renderer and authored
// gallery artwork. Import the result through Make's ordinary source upload.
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
  const inset=Number.parseInt(websiteTokens['space-8'])*2;
  const frame=(x,y,widthPx,height)=>({position:'absolute',x,y,widthPx,height});
  const text=(id,copy,x,y,w,h,size,leading,weight=700)=>({id,kind:'text',value:{runs:[{text:copy}],style:'Text',size,align:'left',color:white},editor:{...frame(x,y,w,h),appearance:{fontFamily:'Camera Plain',fontSize:size,fontWeight:weight,lineHeight:leading/size*100,letterSpacing:0,uppercase:false}}});
  const image=(id,src,alt,x,y,w,h,fit='contain')=>({id,kind:'image',value:{src,alt,caption:'',alignment:'center',width:100},editor:{...frame(x,y,w,h),appearance:{imageFit:fit,radius:0,shadow:'none'}}});
  const specs=[
    {slug:'do-i-need-a-developer',title:'Do I need a developer?',copy:'Do I need\na developer?',motion:8,size:104},
    {slug:'how-to-hire-a-lovable-expert',title:'How to hire a Lovable expert',copy:'How to hire\na Lovable\nexpert',motion:3,size:100},
    {slug:'how-to-make-money-building-with-lovable',title:'How to make money building with Lovable',copy:'How to make money\nbuilding with\nLovable',motion:4,size:92},
    {slug:'how-to-become-a-certified-lovable-expert',title:'How to become a certified Lovable expert',copy:'How to become\na certified\nLovable expert',motion:null,size:96},
  ];
  const assets=[];
  for(const [index,spec] of specs.entries()){
    const blocks=[];
    if(spec.motion){
      const bg=await readFile(new URL(`public/gallery/motion-${spec.motion}.webp`,root));
      blocks.push(image('original-gradient','data:image/webp;base64,'+bg.toString('base64'),'Original Partners gallery gradient',0,0,1200,675,'cover'));
      // A separate native, editable dark wash maintains headline contrast.
      blocks.push({id:'contrast',kind:'shape',shape:'rectangle',editor:{...frame(0,0,1200,675),opacity:.14,appearance:{fill:ink,radius:0}}});
    }
    const lines=spec.copy.split('\n');
    const maxWidth=760;
    const naturalWidth=Math.max(...lines.map(line=>font.getAdvanceWidth(line,spec.size,{kerning:true})));
    const size=Math.floor(Math.min(spec.size,spec.size*maxWidth/naturalWidth));
    const leading=size*.96,height=lines.length*leading;
    const y=675-inset-height-5;
    blocks.push(text('guide-label',`Guide ${String(index+1).padStart(2,'0')}`,inset,inset,400,36,24,30,600));
    blocks.push(text('guide-title',spec.copy,inset,y,maxWidth,height+16,size,leading));
    const bh=112,bw=bh*badgeModel.width/badgeModel.height;
    const badgeBlock=image('expert-badge',reference.src,'Expert · 2026',1200-inset-bw,675-inset-bh,bw,bh);
    badgeBlock.badge={format:'expert-compact',role:['Solution','Partner'],detail:['Expert','2026'],partnerName:'',partnerImage:''};
    blocks.push(badgeBlock);
    const document={version:1,id:randomUUID(),title:spec.title,format:'landscape',dimensions:{width:1200,height:675},background:ink,grid:false,reference,updatedAt:Date.now(),
      nodes:[makeNode('text',{name:'Guide headline',text:spec.copy,x:inset,y,w:maxWidth,h:height+16,fontSize:size,weight:'700',color:'white'})],
      editor:{version:1,pages:[{id:'asset-page',name:spec.title,sections:[{id:'asset-board',name:'Canvas',background:'transparent',padding:0,gap:0,blockGap:0,minHeight:675,columns:[blocks]}]}]}};
    const parsed=assetSchema.parse(document);
    assets.push(parsed);
    await writeFile(new URL(`${spec.slug}.asset.json`,out),JSON.stringify(parsed,null,2)+'\n');
    console.log(`${spec.title}: ${size}px, ${blocks.length} editable layers; badge ${bw.toFixed(2)} × ${bh}`);
  }
  const collection=editableAssetCollection(assets,assets[0].id);collection.title='Partners · Guide covers';
  await writeFile(new URL('Partners guides.collection.json',out),JSON.stringify(collection,null,2)+'\n');
  await writeFile(new URL('provenance.json',out),JSON.stringify({date:'2026-11-30',workspace:'partners',supersedes:'The generated paper-cut cover direction was rejected. These covers use the actual Partners source system and are imported as an editable four-page collection into Make.',source:'src/badges.js, src/guidelines.js, studio/src/assets-tool/websiteTokens.ts, studio/src/assets-tool/starter.ts',badgeMetrics:METRICS,composition:'1200 × 675, 64 px insets derived from the 32 px spacing token, Camera Plain Bold native headlines, original structured Expert compact badge, original gallery backgrounds. Original badge geometry is unchanged. Cover 4 uses the dark ink token.',guides:specs.map(({slug,title,motion})=>({title,slug,sourceUrl:`https://pr-177038-tomgandhi-lgtm.beta.lovable.dev/guides/${slug}`,background:motion?`public/gallery/motion-${motion}.webp`:ink})),contentScope:'The preview requires a different Lovable account. Titles come from the user-supplied URLs; no unverified article claims are added.'},null,2)+'\n');
}finally{await server.close();await rm(cacheDir,{recursive:true,force:true});}
