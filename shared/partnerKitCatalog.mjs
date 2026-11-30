// Local authoring kit. Consumers must be gated behind import.meta.env.DEV.
export const partnerKitCategories=['Events','Sales','Online','Certification','Guides'];
export const partnerKitTemplates=[
 {id:'partner-kit-pull-up',name:'Pull-up banner',category:'Events',width:425,height:1000,pages:1},
 {id:'partner-kit-booth',name:'Booth graphic',category:'Events',width:2000,height:1000,pages:1},
 {id:'partner-kit-backdrop',name:'Event backdrop',category:'Events',width:1920,height:1080,pages:1},
 {id:'partner-kit-invite',name:'Event invitation',category:'Events',width:1080,height:1350,pages:1},
 {id:'partner-kit-flyer',name:'Event flyer',category:'Events',width:707,height:1000,pages:1},
 {id:'partner-kit-webinar',name:'Webinar slides',category:'Events',width:1200,height:675,pages:6},
 {id:'partner-kit-pitch',name:'Pitch deck',category:'Sales',width:1200,height:675,pages:8},
 {id:'partner-kit-enterprise',name:'Enterprise deck · Solution Partners',category:'Sales',width:1200,height:675,pages:10},
 {id:'partner-kit-one-pager',name:'One-pager',category:'Sales',width:707,height:1000,pages:1},
 {id:'partner-kit-case-study',name:'Case study',category:'Sales',width:707,height:1000,pages:2},
 {id:'partner-kit-proposal',name:'Proposal',category:'Sales',width:707,height:1000,pages:4},
 {id:'partner-kit-industry',name:'Industry sheets · Solution Partners',category:'Sales',width:707,height:1000,pages:3},
 {id:'partner-kit-email-header',name:'Email header',category:'Online',width:1200,height:400,pages:1},
 {id:'partner-kit-email-signature',name:'Email signature',category:'Online',width:600,height:220,pages:1},
 {id:'partner-kit-linkedin',name:'LinkedIn banner',category:'Online',width:1584,height:396,pages:1},
 {id:'partner-kit-social',name:'Social post templates',category:'Online',width:1080,height:1080,pages:3},
 {id:'partner-kit-certificate',name:'Certificate',category:'Certification',width:1000,height:707,pages:1},
 {id:'partner-kit-guides',name:'Guide covers',category:'Guides',width:1200,height:675,pages:4},
];
export const isPartnerKitTemplate=id=>id==='partner-kit'||partnerKitTemplates.some(item=>item.id===id);
