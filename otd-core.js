/* In-stock ticket waiting days. Curated official calendars; see docs/otd-calendar-sources.md. */
(function(root){
  'use strict';
  const MS=86400000;
  const REGIONAL={
    catalonia:{
      2026:['01-01','01-06','04-03','04-06','05-01','06-24','08-15','09-11','10-12','12-08','12-25','12-26'],
      2027:['01-01','01-06','03-26','03-29','05-01','06-24','09-11','10-12','11-01','12-06','12-08','12-25']
    },
    basque:{
      2026:['01-01','01-06','03-19','04-02','04-03','04-06','05-01','07-25','08-15','10-12','12-08','12-25'],
      2027:['01-01','01-06','03-25','03-26','03-29','05-01','10-07','10-12','11-01','12-06','12-08','12-25']
    },
    andalusia:{
      2026:['01-01','01-06','02-28','04-02','04-03','05-01','08-15','10-12','11-02','12-07','12-08','12-25'],
      2027:['01-01','01-06','03-01','03-25','03-26','05-01','08-16','10-12','11-01','12-06','12-08','12-25']
    }
  };
  const LOCAL={
    barcelona:{region:'catalonia',2026:['05-25','09-24'],2027:['05-17','09-24']},
    motril:{region:'andalusia',2026:['05-04','06-24'],2027:['05-03','06-24']},
    archidona:{region:'andalusia',2026:['05-15','08-18'],2027:['05-15','08-18']}
  };
  // Port municipality not yet confirmed. Count only when all possible local calendars agree.
  const PASAJES_CANDIDATES=['lezo','pasaiaDonibane','pasaiaSanPedro','pasaiaAntxo','pasaiaTrintxerpe','errenteria','donostia'];
  for(const [city,localDay] of Object.entries({lezo:'09-14',pasaiaDonibane:'06-24',pasaiaSanPedro:'06-29',pasaiaAntxo:'07-07',pasaiaTrintxerpe:'07-16',errenteria:'07-22',donostia:'01-20'})) LOCAL[city]={region:'basque',2026:['07-31',localDay],2027:['07-31',localDay]};
  const ALIASES={
    'barcelona compound':'barcelona','motril compound':'motril','salinas compound':'archidona','pasajes compound':'pasajes',
    'barcelona_depot_pdi(in)_pass':'barcelona','barcelona pdi':'barcelona','es-sales and marketing':'barcelona',
    'motril_depot_arrival':'motril','motril arrival':'motril',
    'salinas_depot_pdi(in)_pass':'archidona','salinas pdi':'archidona'
  };
  const text=x=>x==null?'':String(x).trim();
  function dateKey(value,date1904=false){
    if(typeof value==='number'||/^\d+(\.\d+)?$/.test(text(value))){
      const serial=Number(value)+(date1904?1462:0);
      if(!Number.isFinite(serial)||serial<1||serial>100000) return null;
      const d=new Date((Math.floor(serial)-25569)*MS);
      return d.toISOString().slice(0,10);
    }
    let raw=text(value).replace(/年|\//g,'-').replace(/月/g,'-').replace(/日/g,'');
    let m=/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T].*)?$/.exec(raw);
    if(!m){const d=/^(\d{1,2})-(\d{1,2})-(\d{4})(?:[ T].*)?$/.exec(raw);if(d)m=[d[0],d[3],d[2],d[1]];}
    if(!m)return null;
    const [y,mo,day]=m.slice(1).map(Number),dt=new Date(Date.UTC(y,mo-1,day));
    if(y<1900||y>2199||dt.getUTCFullYear()!==y||dt.getUTCMonth()!==mo-1||dt.getUTCDate()!==day)return null;
    return dt.toISOString().slice(0,10);
  }
  function madridToday(date=new Date()){
    const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Madrid',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(date);
    const get=k=>parts.find(p=>p.type===k).value;
    return `${get('year')}-${get('month')}-${get('day')}`;
  }
  const holidayCache=new Map(),dayCache=new Map();
  function holidays(city,year){
    const local=LOCAL[city],regional=local&&REGIONAL[local.region][year];
    if(!regional||!local[year])return null;
    const key=city+year;
    if(!holidayCache.has(key))holidayCache.set(key,new Set([...regional,...local[year]].map(d=>`${year}-${d}`)));
    return holidayCache.get(key);
  }
  function workdays(start,end,city){
    start=dateKey(start);end=dateKey(end);
    if(!start||!end)return {days:null,reason:'invalid'};
    if(start>end)return {days:null,reason:'future'};
    if(city==='pasajes'){
      const alternatives=PASAJES_CANDIDATES.map(candidate=>workdays(start,end,candidate));
      if(alternatives.some(x=>x.days==null)||new Set(alternatives.map(x=>x.days)).size!==1)return {days:null,reason:'calendar'};
      return {days:alternatives[0].days};
    }
    const startYear=Number(start.slice(0,4)),endYear=Number(end.slice(0,4));
    for(let y=startYear;y<=endYear;y++)if(!holidays(city,y))return {days:null,reason:'calendar'};
    const key=city+start+end;
    if(dayCache.has(key))return {days:dayCache.get(key)};
    let days=0;
    for(let time=Date.parse(start+'T00:00:00Z')+MS,last=Date.parse(end+'T00:00:00Z');time<=last;time+=MS){
      const date=new Date(time),wd=date.getUTCDay();
      if(wd!==0&&wd!==6&&!holidays(city,date.getUTCFullYear()).has(date.toISOString().slice(0,10)))days++;
    }
    if(dayCache.size>20000)dayCache.clear();
    dayCache.set(key,days);return {days};
  }
  function summarize(records,asOf,hasColumn=true){
    asOf=dateKey(asOf);if(!asOf)throw new Error('Invalid data cutoff date');
    const result={version:1,calendarVersion:'es-local-2026-2027-v2',hasColumn,asOf,valid:0,missing:0,invalid:0,calendarMissing:0,buckets:Array(12).fill(0),sum:0,max:null,average:null,unknownWarehouses:[],unsupportedYears:[]};
    const unique=new Map(),unknown=new Set(),years=new Set();
    for(const r of records)if(text(r.vin))unique.set(text(r.vin),r);
    for(const r of unique.values()){
      if(!text(r.issued)){result.missing++;continue;}
      const issued=dateKey(r.issued,!!r.date1904);
      if(!issued||issued>asOf){result.invalid++;continue;}
      const city=ALIASES[text(r.warehouse).replace(/\s+/g,' ').toLowerCase()];
      const duration=workdays(issued,asOf,city);
      if(duration.reason==='calendar'){
        result.calendarMissing++;if(!city||city==='pasajes')unknown.add(text(r.warehouse)||'未填库房');
        for(let y=Number(issued.slice(0,4));y<=Number(asOf.slice(0,4));y++)if(y<2026||y>2027)years.add(y);
        continue;
      }
      if(duration.days==null){result.invalid++;continue;}
      result.valid++;result.sum+=duration.days;result.max=Math.max(result.max??0,duration.days);result.buckets[Math.min(duration.days,11)]++;
    }
    result.average=result.valid?result.sum/result.valid:null;
    result.unknownWarehouses=[...unknown];result.unsupportedYears=[...years];return result;
  }
  function project(summary,cumulative=false){
    let running=0;
    return summary.buckets.map((n,i)=>{running+=n;const count=cumulative?running:n;return {day:i===11?null:i,count,ratio:summary.valid?count/summary.valid:null,cumulative,tail:i===11};});
  }
  root.OTDCore={dateKey,madridToday,workdays,summarize,project,calendars:LOCAL};
})(typeof globalThis!=='undefined'?globalThis:this);
