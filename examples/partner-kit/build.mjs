import {readFile,writeFile,mkdir,mkdtemp,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {randomUUID} from 'node:crypto';
import {createServer} from 'vite';
import sharp from 'sharp';
import opentype from 'opentype.js';
import {prepareTypography,badgeSvg,badgeGeometry,METRICS} from '../../src/badges.js';
import {partnerQrSvg} from '../../shared/partnerQr.mjs';
import {partnerKitTemplates} from '../../shared/partnerKitCatalog.mjs';

const root=new URL('../../',import.meta.url),here=new URL('./',import.meta.url);
for(const dir of ['collections','previews','exports'])await mkdir(new URL(dir+'/',here),{recursive:true});
const originalFetch=globalThis.fetch;
globalThis.fetch=async(url,...args)=>typeof url==='string'&&url.startsWith('/')?new Response(await readFile(new URL('public'+url,root))):originalFetch(url,...args);
await prepareTypography();globalThis.fetch=originalFetch;
const fontBuffer=await readFile(new URL('public/fonts/CameraPlain-Bold.ttf',root));
const font=opentype.parse(fontBuffer.buffer.slice(fontBuffer.byteOffset,fontBuffer.byteOffset+fontBuffer.byteLength));
const data=(bytes,mime)=>`data:${mime};base64,${bytes.toString('base64')}`;
const originals={};
for(const [key,file] of Object.entries({white:'public/brand/assets/full-white-pure.svg',dark:'public/brand/assets/full-black.svg'})){
 const bytes=await readFile(new URL(file,root));originals[key]=data(await sharp(bytes).resize({width:1000}).png().toBuffer(),'image/png');
}
for(const index of [3,4,8])originals['gradient'+index]=data(await readFile(new URL(`public/gallery/motion-${index}.webp`,root)),'image/webp');
const badges={};
const rasterImages=new Map();
for(const family of ['expert','solution'])for(const ink of ['white','dark'])for(const layout of ['symbol','compact','horizontal']){
 const format=family+'-'+layout,m=badgeGeometry(format);
 let svg=badgeSvg(format,{year:'2026',partnerName:'Partner name',treatment:ink==='dark'?'dark-outline':'white'});
 for(const match of [...svg.matchAll(/href="(\/[^\"]+)"/g)])svg=svg.replace(match[0],`href="${data(await readFile(new URL('public'+match[1],root)),'image/svg+xml')}"`);
 svg=svg.replace('<svg ',`<svg width="${m.width}" height="${m.height}" `);
 const png=await sharp(Buffer.from(svg)).resize({width:1600}).png().toBuffer();
 badges[family+ink+(layout==='symbol'?'':layout)]={src:data(png,'image/png'),ratio:m.width/m.height};
}
const qrUrl='https://example.com/event';
const qrSource=data(await sharp(Buffer.from(partnerQrSvg(qrUrl))).resize(1024,1024).png().toBuffer(),'image/png');
const refBytes=await sharp({create:{width:4,height:4,channels:4,background:'#1b1b1b'}}).png().toBuffer();
const reference={name:'Partners native template',src:data(refBytes,'image/png'),width:4,height:4};
const cacheDir=await mkdtemp(join(tmpdir(),'partner-kit-vite-'));
const server=await createServer({root:root.pathname,cacheDir,configFile:false,optimizeDeps:{noDiscovery:true,include:[]},server:{middlewareMode:true,hmr:false},appType:'custom',logLevel:'silent'});
try{
 const {websiteTokens:t}=await server.ssrLoadModule('/studio/src/assets-tool/websiteTokens.ts');
 const {assetSchema,makeNode}=await server.ssrLoadModule('/studio/src/assets-tool/model.ts');
 const {editableAssetCollection}=await server.ssrLoadModule('/studio/src/assets-tool/assetCollection.ts');
 const ink=t['color-ink'],white=t['color-white'],beige=t['color-beige'];
 const frame=(x,y,widthPx,height)=>({position:'absolute',x,y,widthPx,height});
 const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
 const width=(s,size)=>font.getAdvanceWidth(s,size,{kerning:true});
 const wrap=(copy,size,max)=>copy.split('\n').flatMap(paragraph=>{
  const lines=[];let line='';for(const word of paragraph.split(' ')){const next=line?line+' '+word:word;if(width(next,size)>max&&line){lines.push(line);line=word;}else line=next;}lines.push(line);return lines;
 });
 function canvas(title,w,h,bg=ink){return {title:title.replaceAll('\n',' '),w,h,bg,blocks:[],counter:0,family:'expert'};}
 function text(c,copy,x,y,w,size,{leading=1.15,color=c.bg===ink?white:ink,weight=700,align='left',id}={}){
  const lines=wrap(copy,size,w),h=lines.length*size*leading;
  const block={id:id??'text-'+(++c.counter),kind:'text',value:{runs:[{text:lines.join('\n')}],style:'Text',size,align,color},editor:{...frame(x,y,w,h+8),appearance:{fontFamily:'Camera Plain',fontSize:size,fontWeight:weight,lineHeight:leading*100,letterSpacing:0,uppercase:false}}};c.blocks.push(block);return h;
 }
 function shape(c,x,y,w,h,fill,{radius=0,border=0,stroke=ink,opacity=1,id}={}){c.blocks.push({id:id??'shape-'+(++c.counter),kind:'shape',shape:'rectangle',editor:{...frame(x,y,w,h),opacity,appearance:{fill,radius,borderWidth:border,borderColor:stroke,shadow:'none'}}});}
 function image(c,src,alt,x,y,w,h,{fit='contain',id}={}){const b={id:id??'image-'+(++c.counter),kind:'image',value:{src,alt,caption:'',alignment:'center',width:100},editor:{...frame(x,y,w,h),appearance:{imageFit:fit,radius:0,shadow:'none'}}};c.blocks.push(b);return b;}
 function gradient(c,index=8,rect=[0,0,c.w,c.h]){image(c,originals['gradient'+index],'Original Partners gallery gradient',...rect,{fit:'cover',id:'original-gradient'});}
 function badge(c,x,y,h,{family='expert',dark=c.bg!==ink,layout='symbol'}={}){
  const a=badges[family+(dark?'dark':'white')+(layout==='symbol'?'':layout)],b=image(c,a.src,`${family==='expert'?'Expert':'Solution Partner'} · 2026`,x,y,h*a.ratio,h);
  b.badge={format:family+'-'+layout,role:['Solution','Partner'],detail:[family==='expert'?'Expert':'Select','2026'],partnerName:'Partner name',partnerImage:'',treatment:dark?'dark-outline':'white'};
  return h*a.ratio;
 }
 function signature(c,x,y,w,{dark=c.bg!==ink,family=c.family,layout='symbol'}={}){
  badge(c,x,y,w*(layout==='horizontal'?.25:.5),{family,dark,layout});
 }
 function qr(c,x,y,size){const b=image(c,qrSource,'Event QR code',x,y,size,size,{id:'event-qr'});b.qr={url:qrUrl};b.value.link=qrUrl;}

 function footer(c,label,page=1,total=1){c.blocks=c.blocks.filter(b=>!String(b.id).startsWith('footer-'));const before=c.blocks.length;text(c,label,48,c.h-51,c.w-140,13,{weight:600,color:c.bg===ink?'#ffffff99':'#1b1b1b99'});text(c,`${page} / ${total}`,c.w-95,c.h-51,48,13,{weight:600,align:'right',color:c.bg===ink?'#ffffff99':'#1b1b1b99'});c.blocks.slice(before).forEach((b,i)=>b.id='footer-'+i);}
 function slide(title,{cover=false,family='expert',index=8}={}){const c=canvas(title,1200,675,cover?ink:white);c.family=family;if(cover)gradient(c,index);else signature(c,64,54,170,{dark:true,layout:'horizontal'});return c;}
 function slideTitle(c,title,sub){text(c,title,64,158,1040,60,{leading:1});if(sub)text(c,sub,66,300,980,23,{weight:600,leading:1.35});}
 function columns(c,items,{y=350,size=25,body=20}={}){const w=(c.w-128-(items.length-1)*28)/items.length;items.forEach(([title,copy],i)=>{const x=64+i*(w+28);shape(c,x,y-24,w,1,c.bg===ink?'#ffffff44':'#1b1b1b33');const h=text(c,title,x,y,w,size,{leading:1.1});text(c,copy,x,y+h+16,w,body,{weight:600,leading:1.35});});}
 function cover(title,subtitle,{family='expert',index=8}={}){
  const c=slide(title,{cover:true,family,index});
  text(c,subtitle,64,64,1072,24,{weight:600});
  const size=82,lines=wrap(title,size,810),height=lines.length*size*.96;
  text(c,title,64,c.h-112-height,810,size,{leading:.96});
  badge(c,c.w-64-badges[family+'white'].ratio*140,c.h-112-140,140,{family,dark:false});
  return c;
 }

 function doc(title,{family='expert',bg=white}={}){const c=canvas(title,707,1000,bg);c.family=family;signature(c,48,48,136);text(c,title,48,154,611,44,{leading:1.04});footer(c,'Partner name · example.com');return c;}
 function section(c,title,copy,y,{size=25}={}){const h=text(c,title,48,y,611,size,{leading:1.1});const bh=text(c,copy,48,y+h+15,611,21,{weight:600,leading:1.35});return y+h+15+bh+35;}
 function note(c,copy,y){return text(c,copy,48,y,611,16,{weight:600,leading:1.4});}
 const kit=new Map();
 function add(id,canvases){kit.set(id,canvases);}
 // Events: print working dimensions keep the intended ratios without pretending
 // that a browser PNG is press-ready CMYK or includes printer-specific bleed.
 {
  const c=canvas('Pull-up banner',425,1000);gradient(c,8);signature(c,32,40,125,{partner:false,dark:false});
  text(c,'Build\nsomething\ngreat.',32,230,361,64,{leading:.96});text(c,'With a Lovable expert.',34,455,340,22,{weight:600});
  qr(c,32,650,108);text(c,'Scan to meet\nyour next builder.',160,667,233,23,{weight:600,leading:1.15});text(c,'example.com/event',34,883,350,21,{weight:600});add('partner-kit-pull-up',[c]);
 }
 {
  const c=canvas('Booth graphic',2000,1000);gradient(c,4);signature(c,100,80,250,{dark:false,family:'solution'});
  text(c,'Your next idea.\nBuilt together.',100,346,1450,155,{leading:.96});text(c,'Find us at booth [number]',1320,844,580,29,{weight:600,align:'right'});add('partner-kit-booth',[c]);
  const b=canvas('Event backdrop',1920,1080);gradient(b,8);signature(b,112,100,248,{dark:false,family:'solution'});text(b,'Build with\nLovable.',112,350,1400,190,{leading:.93});text(b,'Event name · City',1260,912,548,30,{weight:600,align:'right'});add('partner-kit-backdrop',[b]);
 }
 {
  const c=canvas('Event invitation',1080,1350);gradient(c,3);signature(c,64,64,190,{dark:false});
  text(c,'You’re\ninvited.',64,328,950,148,{leading:.96});text(c,'Build with Lovable',68,686,900,48);text(c,'[Date] · [Time]\n[Venue] · [City]',68,848,900,32,{weight:600,leading:1.35});
  qr(c,64,1092,160);text(c,'Scan to register',252,1124,764,34);text(c,'example.com/event',252,1178,764,26,{weight:600});add('partner-kit-invite',[c]);
  const f=canvas('Event flyer',707,1000);gradient(f,3);signature(f,48,48,136,{dark:false});text(f,'From idea\nto launch.',48,212,611,77,{leading:.96});
  section(f,'A hands-on Lovable session','Bring one idea. Leave with a clear next step.',416);section(f,'[Date] · [Time]','[Venue name]\n[Address] · [City]',582);
  qr(f,48,812,128);text(f,'Scan to register',200,834,459,26);text(f,'example.com/event',200,878,459,20,{weight:600});add('partner-kit-flyer',[f]);
 }
 // Webinar collection: six complete native slide layouts.
 {
  const pages=[cover('Build with\nLovable','[Session title] · [Date]',{index:3})];
  let c=slide('Webinar · Agenda');slideTitle(c,'What we’ll cover');columns(c,[['The idea','Define the problem and who it is for.'],['The build','Walk through the core workflow.'],['Your questions','Discuss next steps and open questions.']],{y:320});pages.push(c);
  c=slide('Webinar · Speaker');slideTitle(c,'Meet your host');text(c,'Speaker name',64,342,650,48);text(c,'Role · Partner name\nA short introduction to the speaker’s work.',66,420,620,23,{weight:600,leading:1.35});shape(c,854,222,282,330,beige,{radius:32});text(c,'Speaker portrait',882,370,226,20,{weight:600,align:'center'});pages.push(c);
  c=slide('Webinar · Demo');slideTitle(c,'Let’s build it.');shape(c,64,278,1072,284,beige,{radius:24});text(c,'Add your demo screenshot',104,394,992,27,{weight:600,align:'center'});pages.push(c);
  c=slide('Webinar · Takeaways');slideTitle(c,'Three things to take away');columns(c,[['[Takeaway one]','Add one practical action.'],['[Takeaway two]','Add one practical action.'],['[Takeaway three]','Add one practical action.']],{y:328});pages.push(c);
  c=cover('Your questions.','[Contact name] · [Email] · [Website]',{index:8});pages.push(c);pages.forEach((c,i)=>footer(c,'Partner name · Webinar',i+1,6));add('partner-kit-webinar',pages);
 }
 function pitch(enterprise){
  const family=enterprise?'solution':'expert',pages=[cover(enterprise?'Build for\nyour business.':'Your idea.\nOur next build.','Prepared for [Client name] · [Date]',{family,index:enterprise?4:8})];
  let c=slide('Your priorities',{family});slideTitle(c,'Start with the right problem.');columns(c,[['The challenge','[Describe the problem your client needs to solve.]'],['The people','[Name the users and the team involved.]'],['The outcome','[Define what success should look like.]']],{y:330});pages.push(c);
  c=slide('Our approach',{family});slideTitle(c,'A clear path to launch.');columns(c,[['Discover','Align on goals, users and scope.'],['Build','Design, develop and review together.'],['Launch','Test, hand over and plan support.']],{y:330});pages.push(c);
  c=slide('What we build',{family});slideTitle(c,'The right scope for your team.');columns(c,[['Product experience','[Key screens, workflows and design needs.]'],['Connected systems','[Data sources and integrations to confirm.]'],['Launch and support','[Testing, ownership and support scope.]']],{y:330});pages.push(c);
  if(enterprise){
   c=slide('Architecture and integrations',{family});slideTitle(c,'Fit the build into your systems.');columns(c,[['Data','[Sources, access and ownership.]'],['Integrations','[Systems, interfaces and dependencies.]'],['Deployment','[Environments and release process.]']],{y:330});pages.push(c);
   c=slide('Governance and review',{family});slideTitle(c,'Agree the requirements early.');columns(c,[['Security review','[Required reviews and accountable owners.]'],['Access and privacy','[Permissions, data handling and constraints.]'],['Operations','[Monitoring, handover and support owners.]']],{y:330});pages.push(c);
  }
  c=slide('Relevant work',{family});slideTitle(c,'A project with a similar challenge.');text(c,'[Client or project name]',64,324,540,31);text(c,'[Challenge]\n[What was delivered]\n[Verified result]',66,388,535,23,{weight:600,leading:1.4});shape(c,650,286,486,282,beige,{radius:24});text(c,'Project image',690,408,406,25,{weight:600,align:'center'});pages.push(c);
  c=slide('Delivery plan',{family});slideTitle(c,'Milestones you can follow.');columns(c,[['Discover','[Dates]\n[Output]'],['Design','[Dates]\n[Output]'],['Build','[Dates]\n[Output]'],['Launch','[Dates]\n[Output]']],{y:330,body:20});pages.push(c);
  c=slide('Scope and investment',{family});slideTitle(c,'A proposal built around your scope.');columns(c,[['Scope','[Deliverables and exclusions]'],['Timing','[Start date and duration]'],['Investment','[Fee and payment schedule]']],{y:330});pages.push(c);
  c=cover('Let’s build\nsomething useful.','[Name] · [Email] · [Website]',{family,index:3});pages.push(c);pages.forEach((c,i)=>footer(c,enterprise?'Partner name · Enterprise proposal':'Partner name · Pitch',i+1,pages.length));return pages;
 }
 add('partner-kit-pitch',pitch(false));add('partner-kit-enterprise',pitch(true));
 {
  const c=doc('Ideas into\nworking products.');let y=280;
  y=section(c,'What we do','[A short description of your practice and the clients you help.]',y);
  y=section(c,'How we can help','Product design and development\nIntegration and workflow delivery\nLaunch planning and ongoing support',y);
  y=section(c,'Selected work','[Project name] · [A verified outcome]\n[Project name] · [A verified outcome]',y);
  note(c,'Start a conversation: [Name] · [Email]',Math.min(y,874));add('partner-kit-one-pager',[c]);
  const a=doc('[Client name]\n[Project headline]');let yy=290;yy=section(a,'The challenge','[Describe the starting problem, users and constraints.]',yy);shape(a,48,yy,611,232,beige,{radius:20});text(a,'Project image',80,yy+94,547,23,{weight:600,align:'center'});yy+=266;section(a,'The approach','[Explain the key decision and how the solution was built.]',yy);
  const b=doc('What changed.');yy=238;yy=section(b,'The outcome','[Add a verified result, its source and the measurement period.]',yy);yy=section(b,'What we delivered','[Deliverable one]\n[Deliverable two]\n[Deliverable three]',yy);yy=section(b,'In the client’s words','“[Approved client quote]”\n[Name] · [Role]',yy);note(b,'[Project dates] · [Team] · [Technology]',Math.min(yy,870));add('partner-kit-case-study',[a,b]);
 }
 {
  const pages=[];let c=doc('Proposal for\n[Client name]');section(c,'[Project title]','Prepared by [Partner name]\n[Date] · Version [number]',300);section(c,'Your goal','[Describe the intended outcome in one short paragraph.]',515);section(c,'At a glance','[Scope] · [Timeline] · [Investment]',730);pages.push(c);
  c=doc('Scope and\ndeliverables');let y=290;y=section(c,'Included','[Deliverable one]\n[Deliverable two]\n[Deliverable three]',y);y=section(c,'Not included','[Explicit exclusions and optional work.]',y);section(c,'Dependencies','[Client inputs, access, decisions and third-party dependencies.]',y);pages.push(c);
  c=doc('Plan and\nresponsibilities');y=290;y=section(c,'Milestones','[Stage] · [Date] · [Review or output]\n[Stage] · [Date] · [Review or output]\n[Stage] · [Date] · [Review or output]',y);y=section(c,'Working together','[Project owners, review cadence and communication channel.]',y);section(c,'Acceptance','[How deliverables will be reviewed and accepted.]',y);pages.push(c);
  c=doc('Investment and\nnext steps');y=290;y=section(c,'Project fee','[Amount and currency]\n[Payment schedule]\n[Tax treatment to confirm]',y);y=section(c,'Changes and support','[Change request process]\n[Handover and support scope]',y);section(c,'Next step','[Contact name] · [Email]\n[Proposal validity date]',y);pages.push(c);pages.forEach((c,i)=>footer(c,'Partner name · Proposal',i+1,4));add('partner-kit-proposal',pages);
 }
 {
  const items=[['Retail','Product information and internal tools\nStore operations workflows\nCustomer and supplier portals'],['Professional services','Client onboarding and project portals\nInternal knowledge workflows\nReporting and approval tools'],['Manufacturing','Operations dashboards\nSupplier collaboration workflows\nQuality and service reporting']];
  add('partner-kit-industry',items.map(([name,uses])=>{const c=doc(name+'\nwith Lovable',{family:'solution'});section(c,'Where to start','[Describe the priority problem, audience and business context.]',290);section(c,'Example workflows',uses,460);section(c,'Delivery considerations','[Data, system access, integrations and review requirements.]',690);note(c,'Solution Partner: [Partner name] · [Contact]',875);return c;}));
 }
 {
  const c=canvas('Email header',1200,400);gradient(c,4);signature(c,48,40,150,{dark:false});text(c,'Your next build\nstarts here.',48,165,900,76,{leading:.96});add('partner-kit-email-header',[c]);
  const s=canvas('Email signature',600,220,white);badge(s,20,24,86,{dark:true});shape(s,166,24,1,164,'#1b1b1b33');text(s,'Your name',190,20,385,26);text(s,'Role',190,61,385,16,{weight:600});text(s,'name@example.com\nexample.com',190,105,385,16,{weight:600,leading:1.4});add('partner-kit-email-signature',[s]);
  const b=canvas('LinkedIn banner',1584,396);gradient(b,8);signature(b,490,48,156,{dark:false});text(b,'Ideas into\nworking products.',490,144,1030,83,{leading:.96});add('partner-kit-linkedin',[b]);
  const social=[];for(const [name,w,h] of [['Square',1080,1080],['Portrait',1080,1350],['Landscape',1200,675]]){const c=canvas('Social · '+name,w,h);gradient(c,name==='Portrait'?3:8);signature(c,64,56,170,{dark:false});const size=name==='Landscape'?86:112;text(c,'Build your\nnext idea.',64,h*.33,w-128,size,{leading:.96});text(c,'[Supporting line]',68,h-206,w-136,28,{weight:600});text(c,'example.com',68,h-92,w-136,24,{weight:600});social.push(c);}add('partner-kit-social',social);
 }
 {
  const c=canvas('Lovable expert certificate',1000,707,beige);
  shape(c,28,28,944,651,'transparent',{radius:18,border:1.5,stroke:'#1b1b1b55'});
  image(c,originals.dark,'Lovable',390,76,220,220*35/193,{id:'lovable-logo'});
  text(c,'Certificate of achievement',110,177,780,21,{weight:600,align:'center'});
  text(c,'Certified Lovable expert',80,228,840,44,{align:'center',leading:1.05});
  text(c,'Awarded to',150,322,700,17,{weight:600,align:'center'});
  text(c,'Recipient name',100,369,800,48,{align:'center',leading:1.05});
  text(c,'For completing [certification programme]',150,449,700,19,{weight:600,align:'center'});
  badge(c,500-badges.expertdarkcompact.ratio*35,515,70,{dark:true,layout:'compact'});
  text(c,'Issued on\n[Issue date]',72,601,250,15,{weight:600,leading:1.4});
  text(c,'Credential number\n[Credential number]',355,601,290,15,{weight:600,leading:1.4,align:'center'});
  text(c,'Valid until\n[Expiry date]',678,601,250,15,{weight:600,leading:1.4,align:'right'});
  const dark=structuredClone(c);dark.title='Lovable expert certificate · Dark';dark.bg=ink;
  for(const b of dark.blocks){
   if(b.kind==='text')b.value.color=white;
   if(b.kind==='shape')b.editor.appearance.borderColor='#ffffff55';
   if(b.id==='lovable-logo')b.value.src=originals.white;
   if(b.badge){b.value.src=badges.expertwhitecompact.src;b.badge.treatment='white';}
  }
  const motion=structuredClone(dark);motion.title='Lovable expert certificate · Animated gradient';
  motion.blocks.unshift({id:'certificate-gradient',kind:'media',format:'Video',name:'Original Partners gradient',src:'/gallery/motion-8-960.mp4',poster:originals.gradient8,autoplay:true,editor:{...frame(0,0,1000,707),appearance:{imageFit:'cover'}}},
   {id:'certificate-contrast',kind:'shape',shape:'rectangle',editor:{...frame(0,0,1000,707),opacity:.18,appearance:{fill:ink,radius:0}}});
  add('partner-kit-certificate',[c,dark,motion]);
 }
 function toAsset(c){
  const first=c.blocks.find(b=>b.kind==='text'),size=first.value.size;
  return assetSchema.parse({version:1,id:randomUUID(),title:c.title,format:c.w===c.h?'square':c.w<c.h?'portrait':'landscape',dimensions:{width:c.w,height:c.h},background:c.bg,grid:false,reference,updatedAt:Date.now(),nodes:[makeNode('text',{text:first.value.runs[0].text,x:first.editor.x,y:first.editor.y,w:Math.min(first.editor.widthPx,1350),h:Math.min(first.editor.height,c.h-first.editor.y),fontSize:Math.min(160,size),weight:'700',color:'white'})],editor:{version:1,pages:[{id:'asset-page',name:c.title,sections:[{id:'asset-board',name:'Canvas',background:'transparent',padding:0,gap:0,blockGap:0,minHeight:c.h,columns:[c.blocks]}]}]}});
 }
 async function render(asset){
  const {width:w,height:h}=asset.dimensions,content=[`<rect width="${w}" height="${h}" fill="${asset.background}"/>`];
  for(const b of asset.editor.pages[0].sections[0].columns[0]){
   const e=b.editor,a=e.appearance??{},x=e.x??0,y=e.y??0,bw=e.widthPx,bh=e.height;
   let body='';
   if(b.kind==='shape')body=`<rect x="${x}" y="${y}" width="${bw}" height="${bh}" rx="${a.radius??0}" fill="${a.fill??'none'}" stroke="${a.borderColor??'none'}" stroke-width="${a.borderWidth??0}"/>`;
   if(b.kind==='image'||b.kind==='media'&&b.poster){let src=b.kind==='image'?b.value.src:b.poster;if(src.startsWith('data:image/webp;')){if(!rasterImages.has(src))rasterImages.set(src,data(await sharp(Buffer.from(src.split(',')[1],'base64')).png().toBuffer(),'image/png'));src=rasterImages.get(src);}body=`<image href="${esc(src)}" x="${x}" y="${y}" width="${bw}" height="${bh}" preserveAspectRatio="${a.imageFit==='cover'?'xMidYMid slice':'xMidYMid meet'}"/>`;}
   if(b.kind==='text'){
    const sz=a.fontSize,lh=sz*(a.lineHeight??115)/100,ascent=font.ascender/font.unitsPerEm*sz,descent=-font.descender/font.unitsPerEm*sz;
    const baseline=y+(lh-ascent-descent)/2+ascent;
    const lines=b.value.runs.map(r=>r.text).join('').split('\n');
    body=lines.map((line,i)=>{const tw=width(line,sz),tx=x+(b.value.align==='center'?(bw-tw)/2:b.value.align==='right'?bw-tw:0);return `<path d="${font.getPath(line,tx,baseline+i*lh,sz,{kerning:true}).toPathData(3)}" fill="${b.value.color}"/>`;}).join('');
   }
   content.push(`<g opacity="${e.opacity??1}">${body}</g>`);
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${content.join('')}</svg>`;
 }
 const results=[],all=[],selected=new Set(process.argv.slice(2));
 for(const id of selected)if(!partnerKitTemplates.some(item=>item.id===id))throw Error('Unknown template: '+id);
 for(const item of partnerKitTemplates){
  if(selected.size&&!selected.has(item.id)){const existing=JSON.parse(await readFile(new URL(`collections/${item.id}.json`,here),'utf8'));all.push(...existing.assets);results.push({...item,source:`collections/${item.id}.json`});continue;}
  let assets;
  if(item.id==='partner-kit-guides'){const source=JSON.parse(await readFile(new URL('../partner-guide-covers/Partners guides.collection.json',here),'utf8'));assets=source.assets;}
  else assets=kit.get(item.id).map(toAsset);
  if(assets.length!==item.pages)throw Error(`${item.id}: expected ${item.pages}, got ${assets.length}`);
  const collection=editableAssetCollection(assets,assets[0].id);collection.title=item.name;
  if(item.id==='partner-kit-certificate')await writeFile(new URL('certificate-variants.collection.json',here),JSON.stringify({...editableAssetCollection(assets.slice(1),assets[1].id),title:'Certificate · Dark and animated variants'}));
  await writeFile(new URL(`collections/${item.id}.json`,here),JSON.stringify(collection));
  for(const [index,asset] of assets.entries()){
   for(const b of asset.editor.pages[0].sections[0].columns[0]){
    const e=b.editor;if(e.x<0||e.y<0||e.x+e.widthPx>asset.dimensions.width+.1||e.y+e.height>asset.dimensions.height+.1)throw Error(`${item.id}/${index}: out-of-bounds ${b.id}`);
    if(b.kind==='text'&&b.value.runs.some(r=>r.text.length>2&&r.text===r.text.toUpperCase()&&/[A-Z]/.test(r.text)))throw Error('Uppercase copy');
   }
   const svg=await render(asset),base=`${item.id}-${String(index+1).padStart(2,'0')}`;
   await writeFile(new URL(`previews/${base}.svg`,here),svg);
   await sharp(Buffer.from(svg)).resize({width:Math.min(1200,asset.dimensions.width)}).png().toFile(new URL(`previews/${base}.png`,here).pathname);
   if(index===0)await sharp(Buffer.from(svg)).resize({width:640}).webp({quality:85}).toFile(new URL(`previews/${item.id}.webp`,here).pathname);
  }
  all.push(...assets);results.push({...item,source:`collections/${item.id}.json`});console.log(`${item.category}: ${item.name} · ${assets.length} page(s)`);
 }
 await writeFile(new URL('all.collection.json',here),JSON.stringify({...editableAssetCollection(all,all[0].id),title:'Partners · Local kit'}));
 await writeFile(new URL('manifest.json',here),JSON.stringify({version:1,localOnly:true,date:'2026-11-30',templates:results,totalPages:all.length,newBadges:{status:'Requested separately via Hue',included:false},sources:['src/badges.js','src/guidelines.js','studio/src/assets-tool/websiteTokens.ts'],badgeMetrics:METRICS},null,2)+'\n');
 console.log(`Prepared ${results.length} templates and ${all.length} native pages.`);
}finally{await server.close();await rm(cacheDir,{recursive:true,force:true});}
