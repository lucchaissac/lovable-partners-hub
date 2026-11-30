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
  for(const direction of ['perspective','classic'])for(const [index,spec] of specs.entries()){
    const blocks=[];
    const bg=await readFile(new URL(`public/gallery/motion-${spec.motion}.webp`,root));
    const meta=await sharp(bg).metadata();
    const gradient='data:image/webp;base64,'+bg.toString('base64');
    const portals=[
      {id:'original-gradient',rect:[0,0,1200,675],radius:0,angle:0},
      {id:'portal-outer',rect:[96,64,1008,547],radius:120},
      {id:'portal-middle',rect:[144,112,912,451],radius:72},
      {id:'portal-inner',rect:[192,160,816,355],radius:24},
    ];
    for(const [layer,p] of portals.entries()){
      const [x,y,w,h]=p.rect;
      const block=image(p.id,gradient,layer?'Original gradient · nested frame':'Original Partners gallery gradient',x,y,w,h,'cover');
      const cropHeight=meta.width*h/w;
      block.value.crop={x:0,y:(meta.height-cropHeight)*spec.focus[layer],width:meta.width,height:cropHeight,sourceWidth:meta.width,sourceHeight:meta.height};
      block.editor.appearance.radius=p.radius;
      blocks.push(block);
    }
    const panel={x:192,y:160,w:816,h:355};
    blocks.push({id:'contrast',kind:'shape',shape:'rectangle',editor:{...frame(panel.x,panel.y,panel.w,panel.h),opacity:.1,appearance:{fill:ink,radius:24}}});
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
    if(direction==='perspective'){
      for(const block of blocks.slice(1)){
        const e=block.editor;
        Object.assign(e,{groupId:'guide-composition',rotationY:18,perspective:1500,transformOrigin:[(600-e.x)/e.widthPx,(337.5-e.y)/e.height]});
      }
    }else{
      blocks.splice(1,3);
      const wash=blocks.find(b=>b.id==='contrast');Object.assign(wash.editor,frame(0,0,1200,675),{opacity:.14});wash.editor.appearance.radius=0;
      const headline=blocks.find(b=>b.id==='guide-title');
      const headlineSize=Math.floor(Math.min(100,100*810/Math.max(...lines.map(line=>font.getAdvanceWidth(line,100,{kerning:true})))));
      Object.assign(headline.editor,frame(64,611-lines.length*headlineSize*.96-5,810,lines.length*headlineSize*.96+16));
      Object.assign(headline.editor.appearance,{fontSize:headlineSize,lineHeight:96});headline.value.size=headlineSize;
      const h=96,w=h*badgeModel.width/badgeModel.height;Object.assign(badgeBlock.editor,frame(1136-w,515,w,h));
      Object.assign(label.editor,frame(64,64,400,36));Object.assign(label.editor.appearance,{fontSize:24,lineHeight:125});label.value.size=24;label.value.align='left';
      for(const block of blocks.filter(b=>b.kind==='text'||b.badge))block.editor.groupId='guide-content';
    }
    const title=`${spec.title} · ${direction==='classic'?'Classic':'Perspective'}`;
    const document={version:1,id:randomUUID(),title,format:'landscape',dimensions:{width:1200,height:675},background:ink,grid:false,reference,updatedAt:Date.now(),
      nodes:[makeNode('text',{name:'Guide headline',text:spec.copy,x,y,w:maxWidth,h:height+16,fontSize:size,weight:'700',color:'white'})],
      editor:{version:1,pages:[{id:'asset-page',name:title,sections:[{id:'asset-board',name:'Canvas',background:'transparent',padding:0,gap:0,blockGap:0,minHeight:675,columns:[blocks]}]}]}};
    const parsed=assetSchema.parse(document);
    assets.push(parsed);
    await writeFile(new URL(`${spec.slug}${direction==='classic'?'.classic':''}.asset.json`,out),JSON.stringify(parsed,null,2)+'\n');
    console.log(`${title}: ${blocks.length} editable layers`);
  }
  const collection=editableAssetCollection(assets,assets[0].id);collection.title='Partners · Guide covers';
  await writeFile(new URL('Partners guides.collection.json',out),JSON.stringify(collection,null,2)+'\n');
  await writeFile(new URL('provenance.json',out),JSON.stringify({date:'2026-11-30',workspace:'partners',supersedes:'Luc requested that the entire composition share perspective, including text and badge, and asked for additional classic versions. Saved browser documents and other kit templates remain independent.',reference:'Sundance reference and original Partners gallery portal. Original gradients, Camera Plain and intact Expert badge. No black cartouche.',source:'src/gallery.js, src/badges.js, studio/src/studio/elementTransform.ts',badgeMetrics:METRICS,composition:'Eight 1200 × 675 native covers: four perspective versions followed by four classic full-gradient versions. Perspective covers group all three nested frames, title, badge and label around the same 600 × 337.5 origin, with 18° Y rotation and 1500 px perspective. The 48 px frame insets correspond to radii 120, 72 and 24 px. Background stays full bleed. All layers and original crops remain editable.',guides:specs.map(({slug,title,motion,focus})=>({title,slug,sourceUrl:`https://pr-177038-tomgandhi-lgtm.beta.lovable.dev/guides/${slug}`,background:`public/gallery/motion-${motion}.webp`,cropFocus:focus})),contentScope:'Linked articles require Lovable login; only supplied titles are used.'},null,2)+'\n');
}finally{await server.close();await rm(cacheDir,{recursive:true,force:true});}
