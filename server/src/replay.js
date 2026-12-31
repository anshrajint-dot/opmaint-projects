export function replay(events, from, asOf, knownAt) {
  const visible = events.filter(e => new Date(e.occurredAt) <= asOf && new Date(e.receivedAt) <= knownAt);
  const groups = new Map();
  for (const e of visible) { const a=groups.get(e.eventId)||[]; a.push(e); groups.set(e.eventId,a); }
  const clean=[], issues=[];
  for (const [eventId, rows] of groups) {
    const signatures=new Set(rows.map(e=>JSON.stringify([e.assetId,e.orderId,e.action,new Date(e.occurredAt).toISOString(),new Date(e.receivedAt).toISOString()])));
    if(signatures.size>1) issues.push({eventId,reason:'id_conflict'}); else clean.push(rows[0]);
  }
  clean.sort((a,b)=>new Date(a.occurredAt)-new Date(b.occurredAt)|| (a.eventId < b.eventId ? -1 : a.eventId > b.eventId ? 1 : 0));
  const state=new Map(), intervals=new Map(), assetSet=new Set();
  for(const e of clean){ assetSet.add(e.assetId); const key=`${e.assetId}\0${e.orderId}`; let s=state.get(key); if(!s){s={openAt:null};state.set(key,s);}
    const t=new Date(e.occurredAt);
    if(e.action==='OPEN'){if(s.openAt) issues.push({eventId:e.eventId,reason:'already_open'}); else s.openAt=t;}
    else {if(!s.openAt) issues.push({eventId:e.eventId,reason:'not_open'}); else {const arr=intervals.get(e.assetId)||[];arr.push([s.openAt,t]);intervals.set(e.assetId,arr);s.openAt=null;}}
  }
  const openByAsset=new Map();
  for(const [key,s] of state) if(s.openAt){const [asset,order]=key.split('\0'); const a=openByAsset.get(asset)||[];a.push(order);openByAsset.set(asset,a);const arr=intervals.get(asset)||[];arr.push([s.openAt,asOf]);intervals.set(asset,arr);}
  const assets=[];
  for(const assetId of assetSet){ const clipped=(intervals.get(assetId)||[]).map(([a,b])=>[new Date(Math.max(a,from)),new Date(Math.min(b,asOf))]).filter(([a,b])=>b>a).sort((x,y)=>x[0]-y[0]); let total=0, start=null,end=null;
    for(const [a,b] of clipped){if(!start){start=a;end=b;}else if(a<=end){if(b>end)end=b;}else{total+=(end-start)/1000;start=a;end=b;}} if(start)total+=(end-start)/1000;
    assets.push({assetId,downtimeSeconds:Math.floor(total),openOrders:(openByAsset.get(assetId)||[]).sort()}); }
  assets.sort((a,b)=>b.downtimeSeconds-a.downtimeSeconds||(a.assetId<b.assetId?-1:a.assetId>b.assetId?1:0));
  issues.sort((a,b)=>a.eventId<b.eventId?-1:a.eventId>b.eventId?1:0);
  return {assets,issues};
}
