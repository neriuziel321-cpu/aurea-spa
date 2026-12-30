(() => {
  const $ = s => document.querySelector(s);
  const all = s => [...document.querySelectorAll(s)];
  const storage = {
    read(key) { try { return JSON.parse(localStorage.getItem(key) || '[]'); } catch { return []; } },
    write(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; } }
  };
  const booking = $('#booking'), form = $('#booking-form'), service = $('#service'), date = $('#date'), time = $('#time');
  const duration = {'Masaje de piedras':60,'Facial luminoso':50,'Ritual Áurea':90};
  const localDate = d => [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
  const minutes = t => { const [h,m] = t.split(':').map(Number); return h*60+m; };
  const formatDate = d => new Date(d+'T12:00:00').toLocaleDateString('es-MX',{day:'numeric',month:'long',year:'numeric'});
  let bookings = storage.read('aurea-bookings'), chat = storage.read('aurea-chat'), shared=false, request=0;
  $('#year').textContent = new Date().getFullYear();
  const ready = location.protocol.startsWith('http') ? fetch('/api/status').then(r=>r.json()).then(x=>{shared=x.app==='aurea';}).catch(()=>{}) : Promise.resolve();
  ready.then(()=>{
    if(shared) { $('#show-saved').hidden=true; $('.demo-note').textContent='Tu solicitud se enviará a recepción para su confirmación.'; }
  });
  const hint=document.createElement('p');
  hint.className='muted'; hint.setAttribute('aria-live','polite');
  const next=document.createElement('button');
  next.type='button'; next.className='text-btn'; next.textContent='Buscar próximo horario'; next.hidden=true;
  time.closest('.form-row').after(hint,next);
  function addDays(d,n) {
    const x=new Date(d+'T12:00:00Z'); x.setUTCDate(x.getUTCDate()+n);
    return x.toISOString().slice(0,10);
  }
  async function available(d,svc) {
    await ready;
    if(shared) {
      const res=await fetch('/api/availability?'+new URLSearchParams({date:d,service:svc}));
      if(!res.ok) throw Error('No se pudo consultar la disponibilidad.');
      return (await res.json()).times;
    }
    const length=duration[svc];
    return AureaHours.slots(d,length).filter(t=>{
      const m=minutes(t);
      return !bookings.some(b=>b.date===d && m<minutes(b.time)+duration[b.service] && m+length>minutes(b.time));
    });
  }
  function displayTimes(times) {
    time.replaceChildren(new Option(times.length?'Elige una hora':'Sin horarios disponibles',''));
    times.forEach(t=>time.add(new Option(t,t)));
    hint.textContent=times.length?'Selecciona una hora disponible.':'No hay citas disponibles ese día.';
    next.hidden=!!times.length;
  }
  async function refreshTimes() {
    const current=++request, d=date.value, svc=service.value;
    time.replaceChildren(new Option('Selecciona','')); next.hidden=true;
    if(!d || !svc) {hint.textContent='Elige un tratamiento para consultar horarios.';return;}
    hint.textContent='Consultando horarios…';
    try {
      const times=await available(d,svc);
      if(current===request) displayTimes(times);
    } catch {
      if(current===request) {hint.textContent='No se pudieron consultar los horarios. Intenta de nuevo.';next.hidden=false;}
    }
  }
  async function findNext() {
    const svc=service.value;
    if(!svc) return;
    const current=++request, start=date.value || AureaHours.today();
    time.replaceChildren(new Option('Consultando…','')); next.hidden=true;
    hint.textContent='Buscando la próxima cita disponible…';
    try {
      for(let i=0;i<30;i++) {
        const d=addDays(start,i);
        if(!AureaHours.ranges(d).length) continue;
        const times=await available(d,svc);
        if(current!==request) return;
        if(times.length) {
          date.value=d; displayTimes(times);
          hint.textContent='Próxima fecha disponible: '+formatDate(d)+'. Elige una hora.';
          return;
        }
      }
      if(current===request) {displayTimes([]);hint.textContent='No hay citas disponibles en los próximos 30 días.';}
    } catch {
      if(current===request) {hint.textContent='No se pudieron consultar los horarios. Intenta de nuevo.';next.hidden=false;}
    }
  }
  next.addEventListener('click',findNext);
  function openBooking(selected='') {
    $('#chat-panel').hidden=true; form.hidden=false; form.reset();
    $('#booking-result').hidden=true; $('#saved-list').hidden=true;
    date.min=AureaHours.today(); date.value=date.min; service.value=selected;
    if(selected) findNext(); else refreshTimes();
    if(!booking.open) booking.showModal();
    $('.header nav').classList.remove('open'); $('.menu-toggle').setAttribute('aria-expanded','false');
  }
  all('[data-book]').forEach(b=>b.addEventListener('click',()=>openBooking()));
  all('[data-service]').forEach(b=>b.addEventListener('click',()=>openBooking(b.dataset.service)));
  booking.addEventListener('close',()=>{request++;});
  $('[data-close]').addEventListener('click',()=>booking.close());
  booking.addEventListener('click',e=>{ if(e.target===booking) { const r=booking.getBoundingClientRect(); if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom) booking.close(); } });
  date.addEventListener('change',refreshTimes); service.addEventListener('change',()=>service.value?findNext():refreshTimes());
  form.addEventListener('submit',async e=>{
    e.preventDefault(); if(!form.reportValidity()) return;
    await ready;
    const item={name:$('#guest').value.trim(),service:service.value,date:date.value,time:time.value};
    if(!item.name) { $('#guest').focus(); return; }
    const submit=form.querySelector('[type=submit]'); submit.disabled=true;
    try {
      if(shared) {
        const res=await fetch('/api/bookings',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(item)});
        if(!res.ok) throw Error('El horario ya no está disponible o los datos son incorrectos.');
      } else { item.id=Date.now(); bookings.push(item); storage.write('aurea-bookings',bookings); }
      form.hidden=true; const result=$('#booking-result'); result.hidden=false;
      result.textContent=(shared?'Solicitud enviada para confirmar · ':'Reserva local guardada · ')+item.service+' · '+formatDate(item.date)+' a las '+item.time+'.';
      $('#saved-list').hidden=true;
    } catch(err) {
      const result=$('#booking-result'); result.hidden=false; result.textContent=err.message || 'No se pudo enviar la solicitud.';
      refreshTimes();
    } finally { submit.disabled=false; }
  });
  $('#show-saved').addEventListener('click',()=>{
    const list=$('#saved-list'); list.hidden=!list.hidden; if(!list.hidden) renderSaved();
  });
  function renderSaved() {
    const list=$('#saved-list'); list.replaceChildren();
    if(!bookings.length) { list.textContent='Aún no tienes reservas guardadas.'; return; }
    bookings.slice().reverse().forEach(b=>{
      const row=document.createElement('div'); row.className='saved-item';
      const label=document.createElement('span'); label.textContent=b.service+' · '+formatDate(b.date)+' · '+b.time+' · '+b.name;
      const cancel=document.createElement('button'); cancel.className='text-btn'; cancel.textContent='Cancelar';
      cancel.addEventListener('click',()=>{bookings=bookings.filter(x=>x.id!==b.id);storage.write('aurea-bookings',bookings);refreshTimes();renderSaved();});
      row.append(label,cancel); list.append(row);
    });
  }
  function renderChat() {
    const box=$('#messages'); box.replaceChildren();
    const history=chat.length?chat:[{role:'bot',text:'¡Bienvenido a Áurea! Soy el asistente virtual. Puedo ayudarte a conocer los tratamientos y reservar una cita.'}];
    history.forEach(m=>{const el=document.createElement('div');el.className='bubble '+(m.role==='user'?'user':'bot');el.textContent=m.text;box.append(el);});
    box.scrollTop=box.scrollHeight;
  }
  function openChat() {
    if (booking.open) booking.close();
    $('#chat-panel').hidden=false; renderChat(); $('#message').focus();
    $('.header nav').classList.remove('open'); $('.menu-toggle').setAttribute('aria-expanded','false');
  }
  all('[data-chat]').forEach(b=>b.addEventListener('click',openChat));
  $('#close-chat').addEventListener('click',()=>{$('#chat-panel').hidden=true;$('.chat-launch').focus();});
  function sendMessage(raw) {
    const msg=raw.trim(); if(!msg) return;
    const q=msg.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
    let reply='Puedo orientarte sobre tratamientos, precios, horarios y reservas. ¿Qué te gustaría saber?';
    if (/reserv|cita|agendar/.test(q)) reply='Puedes reservar desde el botón «Reservar cita». Elige un tratamiento, una fecha y un horario disponible.';
    else if (/precio|cuanto|costo|cuesta/.test(q)) reply='Nuestros precios de muestra son $1,200 MXN por masaje de piedras, $950 MXN por facial luminoso y $1,850 MXN por Ritual Áurea.';
    else if (/tratamiento|servicio|ritual|masaje|facial/.test(q)) reply='Ofrecemos masaje de piedras (60 min), facial luminoso (50 min) y Ritual Áurea (90 min). Puedes ver los detalles en Tratamientos.';
    else if (/horario|hora|abren/.test(q)) reply='Atendemos de lunes a viernes de 9:00 a 14:00 y de 15:00 a 19:00. Sábados de 10:00 a 16:00. Domingos cerrados. Hora de Ciudad de México.';
    else if (/hola|buenos|buenas/.test(q)) reply='¡Hola! ¿Te gustaría conocer nuestros tratamientos o reservar una cita?';
    chat.push({role:'user',text:msg},{role:'bot',text:reply}); chat=chat.slice(-100);storage.write('aurea-chat',chat);renderChat();
  }
  $('#chat-form').addEventListener('submit',e=>{e.preventDefault();sendMessage($('#message').value);$('#message').value='';$('#message').focus();});
  all('[data-message]').forEach(b=>b.addEventListener('click',()=>sendMessage(b.dataset.message)));
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('#chat-panel').hidden){$('#chat-panel').hidden=true;$('.chat-launch').focus();}});
  $('.menu-toggle').addEventListener('click',()=>{const open=$('.header nav').classList.toggle('open');$('.menu-toggle').setAttribute('aria-expanded',String(open));});
  all('.header nav a').forEach(a=>a.addEventListener('click',()=>{$('.header nav').classList.remove('open');$('.menu-toggle').setAttribute('aria-expanded','false');all('.header nav a').forEach(x=>x.classList.toggle('active',x===a));}));
})();
