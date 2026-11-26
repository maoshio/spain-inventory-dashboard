import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import worker from '../worker/index.js';
const page=fs.readFileSync(new URL('../page.html',import.meta.url),'utf8');
const scripts=[...page.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)].filter(x=>!x[1].includes('application/json')).map(x=>x[2]);
const context={console,Intl,Date};vm.createContext(context);
for(const script of scripts)if(script.includes('root.OTDCore=')||script.includes('root.DashboardCore ='))vm.runInContext(script,context);
const records=[{vin:'testA',warehouse:'Barcelona_Depot_PDI(in)_PASS',model:'Test model',inbound:'2026-11-01',sales:'SO-test',dispatch:'',issued:'2026-11-25'},{vin:'testB',warehouse:'Motril_Depot_ARRIVAL',model:'Model B',inbound:'2026-11-01',sales:'',dispatch:'',issued:''}];
const data=context.DashboardCore.aggregate(records,'2026-11-26',{hasIssuedColumn:true});
assert.ok(data.otd,'VIN aggregation must include OTD summary');
assert.equal(data.total,2);assert.equal(data.otd.valid,1);assert.equal(data.otd.buckets[1],1);assert.equal(data.otd.missing,1);assert.equal(data.asOf,'2026-11-26');
const next=context.DashboardCore.aggregate(records.slice(1),'2026-11-26',{hasIssuedColumn:true});
assert.equal(next.total,1);assert.equal(next.otd.valid,0);assert.equal(next.otd.buckets.reduce((a,b)=>a+b,0),0);
const zero=context.DashboardCore.aggregate([],'2026-11-26',{hasIssuedColumn:true});assert.equal(zero.total,0);assert.equal(zero.otd.average,null);
const objects=new Map();const env={ADMIN_TOKEN:'test-secret',BUCKET:{async get(k){return objects.has(k)?{body:objects.get(k)}:null;},async put(k,v){objects.set(k,v);}}};
const payload={data,meta:{loadedAt:'2026-11-26',sourceLabel:'test fixture'}};
let result=await worker.fetch(new Request('https://example.com/api/dashboard',{method:'PUT',headers:{Authorization:'Bearer test-secret','Content-Type':'application/json'},body:JSON.stringify(payload)}),env);
assert.equal(result.status,200);
result=await worker.fetch(new Request('https://example.com/api/dashboard'),env);
const saved=await result.json();assert.deepEqual(saved.data.otd,JSON.parse(JSON.stringify(data.otd)));
assert.ok(!JSON.stringify(saved).includes('testA'),'No raw VIN in the public aggregate');
console.log('PASS VIN integration, deletions, zero stock and existing API OTD round trip');

for(const [raw,expected] of [
 ['S05 BEV','Deepal S05 BEV'],['deepal  s05  ev','Deepal S05 BEV'],
 ['深蓝S05纯电版','Deepal S05 BEV'],['Deepal S05 PHEV','Deepal S05 PHEV'],
 ['S07 PHEV','Deepal S07 PHEV'],['Deepal S07 EV','Deepal S07 BEV'],
 ['NEVO Q05 EV','NEVO Q05 BEV'],['Q05','NEVO Q05 BEV'],
 ['S05','S05'],['S05 PHEV / BEV','S05 PHEV / BEV'],['S09 EV','S09 EV']]) {
 const got=context.DashboardCore.aggregate([{...records[0],model:raw}],'2026-11-26');
 assert.equal(got.models[0].name,expected,'Canonical model for '+raw);
}
const merged=context.DashboardCore.aggregate([
 {...records[0],vin:'merge-a',model:'S05 BEV'},
 {...records[0],vin:'merge-b',model:'Deepal S05 EV',sales:''}], '2026-11-26');
assert.equal(merged.models.length,1);assert.equal(merged.models[0].count,2);assert.equal(merged.models[0].sales,1);
const unknown=context.DashboardCore.aggregate([{...records[0],model:'S05'}],'2026-11-26');
assert.equal(unknown.unmappedModels[0],'S05');
console.log('PASS model aliases merge while ambiguous/new model labels are preserved');
