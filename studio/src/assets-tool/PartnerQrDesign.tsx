import {useEffect,useRef,useState} from 'react';
import {Button,Input} from '@asset/ui';
import {DesignPanelHeader} from '../studio/DesignPanelHeader';
import type {HtmlBlock} from '../studio/htmlEditorModel';
import {partnerQrSvg} from '../../../shared/partnerQr.mjs';
import './partner-badge.css';

type ImageBlock=Extract<HtmlBlock,{kind:'image'}>;
export function PartnerQrDesign({block,locked,onChange,onClose}:{block:ImageBlock;locked:boolean;onChange:(block:ImageBlock)=>void;onClose:()=>void}){
 const [url,setUrl]=useState(block.qr!.url),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const revision=useRef(0),latest=useRef(block);latest.current=block;
 useEffect(()=>{setUrl(block.qr!.url);},[block.qr!.url]);
 useEffect(()=>()=>{revision.current++;},[]);
 async function update(){
  if(locked)return;const token=++revision.current;setBusy(true);setError('');
  try{
   const destination=url.trim(),svg=partnerQrSvg(destination),image=new Image();image.src=`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;await image.decode();
   const canvas=document.createElement('canvas');canvas.width=canvas.height=1024;canvas.getContext('2d')!.drawImage(image,0,0,1024,1024);
   if(token===revision.current){const current=latest.current;onChange({...current,qr:{url:destination},value:{...current.value,src:canvas.toDataURL('image/png'),alt:'Event QR code',link:destination}});}
  }catch(reason){if(token===revision.current)setError(reason instanceof Error?reason.message:'Could not update this QR code.');}
  finally{if(token===revision.current)setBusy(false);}
 }
 return <aside id="html-element-design" className="hcs-design-design-panel partner-badge-panel" aria-label="QR code design">
  <DesignPanelHeader title="QR code" locked={locked} onClose={onClose}/>
  <div className="hcs-design-design-body"><fieldset className="partner-badge-fields" disabled={locked||busy}>
   <div className="partner-badge-preview"><img src={block.value.src} alt="QR code preview"/></div>
   <label className="partner-badge-field"><span>Destination URL</span><Input aria-label="Destination URL" inputSize="sm" value={url} maxLength={300} autoComplete="off" onChange={event=>setUrl(event.target.value)} onKeyDown={event=>{if(event.key==='Enter'){event.preventDefault();void update();}}}/></label>
   <Button variant="neutral" onClick={()=>void update()}>{busy?'Updating…':'Update QR code'}</Button>
   {block.qr!.url.startsWith('https://example.com/')&&<p>Replace this example link before printing.</p>}
  </fieldset>{error&&<p role="alert" className="partner-badge-error">{error}</p>}</div>
 </aside>;
}
