import {assetCollectionSchema} from './assetCollection';
import {linkAssetPages} from './assetSeries';
import type {AssetDocument} from './model';
import {isPartnerKitTemplate,partnerKitTemplates} from '../../../shared/partnerKitCatalog.mjs';

const sources=import.meta.glob('../../../examples/partner-kit/collections/*.json',{import:'default'});

/** Load only in local development. Every opening gets independent native drafts. */
export async function partnerKitAssets(templateId:string):Promise<AssetDocument[]> {
 if(!import.meta.env.DEV||!isPartnerKitTemplate(templateId))throw Error('This template is available in the local Partners kit.');
 const ids=templateId==='partner-kit'?partnerKitTemplates.map(item=>item.id):[templateId];
 const assets:AssetDocument[]=[];
 for(const id of ids){
  const load=sources[`../../../examples/partner-kit/collections/${id}.json`];
  if(!load)throw Error('This local template has not been prepared.');
  const source=assetCollectionSchema.parse(await load());
  assets.push(...source.assets.map(asset=>({...structuredClone(asset),id:crypto.randomUUID(),series:undefined,updatedAt:Date.now()})));
 }
 return linkAssetPages(assets);
}
