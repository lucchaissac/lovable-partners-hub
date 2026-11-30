import sharp from 'sharp';

const esc=value=>String(value).replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;');

/** Local kit previews mirror the native image crop, rounded mask and Y perspective.
 * Only preview pixels are projected: source collections retain original artwork
 * and editable native transforms, which the studio renders and exports itself.
 */
export async function renderKitImage(block,src){
 const e=block.editor,a=e.appearance??{},w=e.widthPx,h=e.height,x=e.x??0,y=e.y??0;
 const crop=block.kind==='image'?block.value.crop:undefined;
 const content=crop
  ?`<svg width="${w}" height="${h}" viewBox="${crop.x} ${crop.y} ${crop.width} ${crop.height}" preserveAspectRatio="xMidYMid slice"><image href="${esc(src)}" width="${crop.sourceWidth}" height="${crop.sourceHeight}"/></svg>`
  :`<image href="${esc(src)}" width="${w}" height="${h}" preserveAspectRatio="${a.imageFit==='cover'?'xMidYMid slice':'xMidYMid meet'}"/>`;
 const clip=`clip-${block.id}`;
 const masked=`<defs><clipPath id="${clip}"><rect width="${w}" height="${h}" rx="${a.radius??0}"/></clipPath></defs><g clip-path="url(#${clip})">${content}</g>`;
 return `<g transform="translate(${x} ${y})">${masked}</g>`;
}

/** Project every native layer about its saved origin, including text and badges. */
export async function projectKitMarkup(block,body){
 const e=block.editor,w=e.widthPx,h=e.height,x=e.x??0,y=e.y??0;
 if(!e.rotationY)return body;
 if(e.rotationX||e.rotation||e.depth)throw Error('The local kit preview supports Y perspective only.');
 const scale=2,theta=e.rotationY*Math.PI/180,c=Math.cos(theta),s=Math.sin(theta),p=e.perspective??800;
 const ox=(e.transformOrigin?.[0]??.5)*w,oy=(e.transformOrigin?.[1]??.5)*h;
 const project=(u,v)=>[c*u/(1+s*u/p),v/(1+s*u/p)];
 const corners=[project(-ox,-oy),project(w-ox,-oy),project(w-ox,h-oy),project(-ox,h-oy)];
 const left=Math.floor(Math.min(...corners.map(q=>q[0]))),top=Math.floor(Math.min(...corners.map(q=>q[1])));
 const width=Math.ceil(Math.max(...corners.map(q=>q[0])))-left,height=Math.ceil(Math.max(...corners.map(q=>q[1])))-top;
 const source=await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${Math.round(w*scale)}" height="${Math.round(h*scale)}" viewBox="${x} ${y} ${w} ${h}">${body}</svg>`)).ensureAlpha().raw().toBuffer({resolveWithObject:true});
 const ow=width*scale,oh=height*scale,pixels=Buffer.alloc(ow*oh*4);
 for(let row=0;row<oh;row++)for(let col=0;col<ow;col++){
  const px=left+(col+.5)/scale,py=top+(row+.5)/scale;
  const u=px/(c-px*s/p),v=py*(1+s*u/p);
  const sx=Math.floor((u+ox)/w*source.info.width),sy=Math.floor((v+oy)/h*source.info.height);
  if(sx<0||sy<0||sx>=source.info.width||sy>=source.info.height)continue;
  const si=(sy*source.info.width+sx)*4,di=(row*ow+col)*4;
  for(let channel=0;channel<4;channel++)pixels[di+channel]=source.data[si+channel];
 }
 const png=await sharp(pixels,{raw:{width:ow,height:oh,channels:4}}).png().toBuffer();
 return `<image href="data:image/png;base64,${png.toString('base64')}" x="${x+ox+left}" y="${y+oy+top}" width="${width}" height="${height}"/>`;
}
