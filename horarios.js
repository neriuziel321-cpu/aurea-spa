(function(root){
  const zone='America/Mexico_City';
  const formatter=new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
  function now() {
    const p=Object.fromEntries(formatter.formatToParts(new Date()).map(x=>[x.type,x.value]));
    return {date:p.year+'-'+p.month+'-'+p.day,minute:Number(p.hour)*60+Number(p.minute)};
  }
  function ranges(date) {
    if(!/^\d{4}-\d{2}-\d{2}$/.test(date)) return [];
    const day=new Date(date+'T12:00:00Z').getUTCDay();
    if(day===0 || Number.isNaN(day)) return [];
    if(day===6) return [[600,960]];
    return [[540,840],[900,1140]];
  }
  const format=m=>String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');
  function slots(date,length) {
    const current=now(), out=[];
    for(const [start,end] of ranges(date)) {
      for(let m=start;m+length<=end;m+=30) {
        if(date<current.date || (date===current.date && m<=current.minute)) continue;
        out.push(format(m));
      }
    }
    return out;
  }
  const api={today:()=>now().date,ranges,slots};
  if(typeof module!=='undefined' && module.exports) module.exports=api;
  else root.AureaHours=api;
})(globalThis);
