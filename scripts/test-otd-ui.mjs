import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {DOMParser}=require(process.env.OTD_XMLDOM || '@xmldom/xmldom');
const page=fs.readFileSync(new URL('../page.html',import.meta.url),'utf8');
const document=new DOMParser().parseFromString(page,'text/html');
const events=new WeakMap();
function patch(el){
 if(!el||el.__patched)return el;el.__patched=true;
 el.style={setProperty(k,v){this[k]=v;}};el.dataset={};for(let i=0;i<el.attributes.length;i++){const a=el.attributes[i];if(a.name.startsWith('data-'))el.dataset[a.name.slice(5)]=a.value;}
 el.classList={toggle(c,on){const names=new Set((el.getAttribute('class')||'').split(/\s+/));if(on)names.add(c);else names.delete(c);el.setAttribute('class',[...names].join(' '));},add(c){this.toggle(c,true);},remove(c){this.toggle(c,false);},contains(c){return (el.getAttribute('class')||'').split(/\s+/).includes(c);}};
 el.append=(...children)=>children.forEach(x=>el.appendChild(typeof x==='string'?document.createTextNode(x):x));
 el.replaceChildren=(...children)=>{while(el.firstChild)el.removeChild(el.firstChild);el.append(...children);};
 el.addEventListener=(type,fn)=>{const map=events.get(el)||{};map[type]=fn;events.set(el,map);};
 return el;
}
const originalCreate=document.createElement.bind(document);document.createElement=(...a)=>patch(originalCreate(...a));
for(const el of Array.from(document.getElementsByTagName('*')))patch(el);
document.body=document.getElementsByTagName('body')[0];
document.querySelectorAll=selector=>selector==='[data-zh][data-en]'?Array.from(document.getElementsByTagName('*')).filter(el=>el.hasAttribute('data-zh')&&el.hasAttribute('data-en')):[];
document.addEventListener=()=>{};document.fonts={ready:Promise.resolve()};
const store=new Map();const fetched=[];
const window={document,console,Intl,Date,DOMParser,TextDecoder,TextEncoder,ArrayBuffer,Uint8Array,Uint16Array,Uint32Array,Int32Array,DataView,setTimeout,clearTimeout,Promise,Blob,SHARED_MODE:'admin',DASHBOARD_API_ORIGIN:'https://example.com',localStorage:{getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v)},addEventListener(){},print(){},fetch:async(url,options)=>{if(options?.method==='PUT'){fetched.push(JSON.parse(options.body));return {ok:true,json:async()=>({ok:true})};}return {status:404,ok:false};}};
window.window=window;vm.createContext(window);
const scripts=[...page.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)].filter(x=>!x[1].includes('application/json')).map(x=>x[2]);
for(let script of scripts){if(script.includes('const { aggregate } = window.DashboardCore'))script=script.replace(/\}\)\(\);\s*$/, 'window.testAPI={readExcel,loadFile,render,renderOTD};})();');vm.runInContext(script,window);}
await new Promise(r=>setTimeout(r,0));
const el=id=>document.getElementById(id);
assert.match(el('otd-empty').textContent,/起票时间/,'Legacy data asks for new Excel');
assert.equal(el('otd-grid').hidden,true);
const headers=['发运单号','起票时间','车型','Vin','销售单号','库房','入库时间'];
const rows=[headers,['','2026-11-25','Model A','test-VIN-A','SO-test','Barcelona_Depot_PDI(in)_PASS','2026-11-01'],['','','Model B','test-VIN-B','','Motril_Depot_ARRIVAL','2026-11-01']];
function sheet(rows){return '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>'+rows.map((r,i)=>'<row r="'+(i+1)+'">'+r.map((v,j)=>`<c r="${String.fromCharCode(65+j)}${i+1}" t="inlineStr"><is><t>${v}</t></is></c>`).join('')+'</row>').join('')+'</sheetData></worksheet>';}
async function fileFor(rows){const zip=new window.JSZip();zip.file('xl/workbook.xml','<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="库存明细列表" sheetId="1" r:id="rId1"/></sheets></workbook>');zip.file('xl/_rels/workbook.xml.rels','<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Target="worksheets/sheet1.xml"/></Relationships>');zip.file('xl/worksheets/sheet1.xml',sheet(rows));const bytes=await zip.generateAsync({type:'arraybuffer'});return {name:'test-inventory.xlsx',arrayBuffer:async()=>bytes};}
const file=await fileFor(rows);
const parsed=await window.testAPI.readExcel(file);assert.equal(parsed.hasIssuedColumn,true);assert.equal(parsed.records[0].issued,'2026-11-25');
el('admin-password').value='test';el('cutoff-date').value='2026-11-26';
await window.testAPI.loadFile(file);
assert.equal(fetched.length,1);assert.equal(fetched[0].data.total,2);assert.equal(fetched[0].data.otd.buckets[1],1);assert.equal(el('otd-grid').childNodes.length,12);assert.equal(el('otd-empty').hidden,true);assert.equal(el('otd-average').textContent,'1.0 天');
events.get(el('otd-cumulative')).click();assert.match(el('otd-grid').childNodes[1].textContent,/≤ 1 天1100.0%/);assert.equal(el('otd-cumulative').getAttribute('aria-pressed'),'true');
assert.match(el('otd-grid').childNodes[1].getAttribute('aria-label'),/1 台, 100.0%/,'Accessible label retains the vehicle unit');
events.get(el('lang-en')).click();assert.match(el('flow-title').textContent,/In-stock/);assert.match(el('otd-grid').childNodes[1].textContent,/≤ 1 days1100.0%/);
events.get(el('lang-zh')).click();
const legacyNames=JSON.parse(JSON.stringify(fetched[0].data));
legacyNames.models[0].name='Deepal S05 EV';legacyNames.models[1].name='S07 PHEV';
window.testAPI.render(legacyNames);
assert.equal(el('model-list').childNodes[0].firstChild.textContent,'Deepal S05 BEV','Existing snapshots also display full model and BEV');
assert.equal(el('model-list').childNodes[1].firstChild.textContent,'Deepal S07 PHEV','PHEV is retained with the model');
await window.testAPI.loadFile(await fileFor([headers]));assert.equal(fetched[1].data.total,0);assert.equal(fetched[1].data.otd.valid,0);assert.equal(el('otd-empty').hidden,false);assert.equal(el('otd-average').textContent,'—');
await window.testAPI.loadFile(await fileFor([headers.filter(x=>x!=='起票时间')]));assert.equal(fetched.length,2);assert.match(el('notice').textContent,/缺少“起票时间”/);
console.log('PASS actual XLSX parsing with reordered columns, authenticated PUT payload, heatmap render/toggle, bilingual, empty snapshot and missing header rejection');
// Optional local regression against a real workbook. Raw rows remain local.
if(process.env.INVENTORY_XLSX){
 const bytes=fs.readFileSync(process.env.INVENTORY_XLSX);
 const file={name:process.env.INVENTORY_XLSX.split('/').pop(),arrayBuffer:async()=>bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)};
 const parsed=await window.testAPI.readExcel(file);
 const data=window.DashboardCore.aggregate(parsed.records,'2026-11-26',{hasIssuedColumn:parsed.hasIssuedColumn});
 const payload={data,meta:{loadedAt:data.asOf,uploadedAt:new Date().toISOString(),sourceLabel:`已发布 ${file.name} · ${parsed.sheetName} · ${data.total} 台`}};
 assert.equal(data.total,2242);assert.equal(data.otd.valid,728);assert.equal(data.otd.missing,1514);assert.equal(data.otd.calendarMissing,0);assert.equal(data.unmappedModels.length,0);
 assert.equal(data.models.reduce((n,m)=>n+m.count,0),data.total);
 if(process.env.AGGREGATE_OUT)fs.writeFileSync(process.env.AGGREGATE_OUT,JSON.stringify(payload));
 console.log(JSON.stringify({total:data.total,sales:data.sales,dispatch:data.dispatch,otd:data.otd,models:data.models}));
}
