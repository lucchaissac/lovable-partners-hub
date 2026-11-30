import qrcode from '../src/ambassadors/source/qrcode.js';
import {makeOriginalQR} from '../src/ambassadors/source/original-qr.mjs';

/** Use the original Community QR geometry, white on transparency for Partners. */
export function partnerQrSvg(url) {
  if(typeof url!=='string'||url.length>300||!/^https?:\/\/[^\s<>]+$/.test(url))throw Error('Enter a complete https:// or http:// address.');
  const parsed=new URL(url);
  if(!parsed.hostname)throw Error('Enter a complete destination address.');
  return makeOriginalQR(qrcode,{ink:'#ffffff'})(url);
}
