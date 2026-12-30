(() => {
  const list=document.querySelector('#reservation-list'), notice=document.querySelector('#notice'), filter=document.querySelector('#filter');
  let rows=[];
  const dateText=d=>new Date(d+'T12:00:00').toLocaleDateString('es-MX',{day:'numeric',month:'long',year:'numeric'});
  function element(tag,cls,txt) { const e=document.createElement(tag);if(cls)e.className=cls;if(txt!==undefined)e.textContent=txt;return e; }
  function render() {
    document.querySelector('#pending').textContent=rows.filter(r=>r.status==='Pendiente').length;
    document.querySelector('#confirmed').textContent=rows.filter(r=>r.status==='Confirmada').length;
    document.querySelector('#cancelled').textContent=rows.filter(r=>r.status==='Cancelada').length;
    list.replaceChildren();
    const shown=rows.filter(r=>!filter.value || r.status===filter.value).sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time));
    if(!shown.length) {list.append(element('p','muted','No hay reservas para mostrar.'));return;}
    shown.forEach(r=>{
      const card=element('article','reservation'), info=element('div');
      info.append(element('h3','',r.name),element('p','',r.service+' · '+dateText(r.date)+' · '+r.time));
      const cls=r.status==='Confirmada'?' confirmed':r.status==='Cancelada'?' cancelled':'';
      info.append(element('span','state-pill'+cls,r.status)); card.append(info);
      if(r.status!=='Cancelada') {
        const actions=element('div','reservation-actions');
        if(r.status==='Pendiente') { const confirm=element('button','btn dark','Confirmar'); confirm.onclick=()=>update(r.id,'Confirmada');actions.append(confirm); }
        const cancel=element('button','btn','Cancelar');cancel.onclick=()=>update(r.id,'Cancelada');actions.append(cancel);card.append(actions);
      }
      list.append(card);
    });
  }
  async function load() {
    try { const res=await fetch('/api/bookings');if(!res.ok)throw Error();rows=await res.json();render();notice.textContent='Última actualización · '+new Date().toLocaleTimeString('es-MX',{hour:'2-digit',minute:'2-digit'}); }
    catch {notice.textContent='No se pudo conectar. Abre el panel desde la aplicación en ejecución.';}
  }
  async function update(id,status) {
    if(status==='Cancelada' && !confirm('¿Cancelar esta reserva?')) return;
    try { const res=await fetch('/api/bookings/'+encodeURIComponent(id),{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({status})});if(!res.ok)throw Error();await load(); }
    catch {notice.textContent='No se pudo actualizar la reserva.';}
  }
  filter.onchange=render;document.querySelector('#reload').onclick=load;load();setInterval(load,15000);
})();
