const http = require('http');
const fs = require('fs');
const path = require('path');
const root = __dirname;
const dataFile = process.env.AUREA_DATA_FILE || path.join(root,'reservas-datos.json');
const lengths = {'Masaje de piedras':60,'Facial luminoso':50,'Ritual Áurea':90};
const dateKey = d => [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
const mins = t => Number(t.slice(0,2))*60+Number(t.slice(3,5));
const formatTime = m => String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');
function read() { return fs.existsSync(dataFile) ? JSON.parse(fs.readFileSync(dataFile,'utf8')) : []; }
function save(rows) { fs.writeFileSync(dataFile,JSON.stringify(rows,null,2)); }
function validDate(d) { return /^\d{4}-\d{2}-\d{2}$/.test(d) && !isNaN(new Date(d+'T12:00:00').getTime()) && dateKey(new Date(d+'T12:00:00'))===d; }
function slots(date,service,rows) {
  if (!validDate(date) || !lengths[service]) return [];
  const now=new Date(), today=dateKey(now), length=lengths[service], out=[];
  for(let m=540;m+length<=1140;m+=30) {
    if(date<today || (date===today && m<=now.getHours()*60+now.getMinutes())) continue;
    if(rows.some(b=>b.date===date && b.status!=='Cancelada' && m<mins(b.time)+lengths[b.service] && m+length>mins(b.time))) continue;
    out.push(formatTime(m));
  }
  return out;
}
function reply(res,status,obj) { res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(obj)); }
async function body(req) {
  let text=''; for await(const chunk of req) { text+=chunk; if(text.length>12000) throw Error('Solicitud demasiado larga'); }
  return JSON.parse(text);
}
const types={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.jpg':'image/jpeg','.ttf':'font/ttf'};
http.createServer(async(req,res)=>{
  try {
    const url=new URL(req.url,'http://localhost');
    if(url.pathname==='/api/status' && req.method==='GET') return reply(res,200,{app:'aurea'});
    if(url.pathname==='/api/availability' && req.method==='GET') return reply(res,200,{times:slots(url.searchParams.get('date')||'',url.searchParams.get('service'),read())});
    if(url.pathname==='/api/bookings' && req.method==='GET') return reply(res,200,read());
    if(url.pathname==='/api/bookings' && req.method==='POST') {
      const b=await body(req), rows=read(), name=String(b.name||'').trim();
      if(!name || name.length>80 || !slots(b.date,b.service,rows).includes(b.time)) return reply(res,400,{error:'Revisa los datos. El horario puede haber dejado de estar disponible.'});
      const item={id:require('crypto').randomUUID(),name,service:b.service,date:b.date,time:b.time,status:'Pendiente'};
      rows.push(item);save(rows);return reply(res,201,item);
    }
    if(url.pathname.startsWith('/api/bookings/') && req.method==='PATCH') {
      const b=await body(req), rows=read(), item=rows.find(x=>x.id===url.pathname.split('/').pop());
      if(!item || !['Pendiente','Confirmada','Cancelada'].includes(b.status)) return reply(res,400,{error:'No se pudo actualizar la reserva.'});
      if(item.status==='Cancelada' && b.status!=='Cancelada') return reply(res,400,{error:'Una cita cancelada no se puede reactivar.'});
      item.status=b.status;save(rows);return reply(res,200,item);
    }
    let file=url.pathname==='/'?'index.html':decodeURIComponent(url.pathname.slice(1));
    if(req.method!=='GET' || !(/^(index\.html|recepcion\.html|style\.css|app\.js|recepcion\.js|assets\/[a-zA-Z0-9-]+\.(jpg|ttf))$/.test(file))) {res.writeHead(404);return res.end();}
    const full=path.join(root,file);
    if(!fs.existsSync(full)) {res.writeHead(404);return res.end();}
    res.writeHead(200,{'Content-Type':types[path.extname(full)]||'application/octet-stream'});fs.createReadStream(full).pipe(res);
  } catch(e) {reply(res,400,{error:'No se pudo completar la solicitud.'});}
}).listen(process.env.PORT||4174,process.env.RENDER ? '0.0.0.0' : '127.0.0.1',()=>console.log('Áurea Spa: http://127.0.0.1:'+(process.env.PORT||4174)+' | Recepción: /recepcion.html'));


