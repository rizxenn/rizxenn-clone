'use strict';
/* ---------- jembatan ke aplikasi ---------- */
function rz(cmd, ...args){
  const r = prompt('rz:'+cmd, JSON.stringify(args.map(String)));
  if(r && r.startsWith('ERR:')){ toast('Gagal: '+r.slice(4)); return null; }
  return r;
}
const J = (s,d)=>{try{return JSON.parse(s)||d}catch(e){return d}};
const $ = s=>document.querySelector(s);
const esc = s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const P = {home:'M3 11l9-8 9 8v9a1 1 0 01-1 1h-5v-6h-6v6H4a1 1 0 01-1-1z',users:'M16 21v-2a4 4 0 00-4-4H6a4 4 0 00-4 4v2M9 11a4 4 0 100-8 4 4 0 000 8M22 21v-2a4 4 0 00-3-4M16 3a4 4 0 010 8',chart:'M4 20V10M10 20V4M16 20v-7M22 20H2',tool:'M14 6a4 4 0 005 5l-9 9a2.8 2.8 0 01-4-4l9-9zM14 6l3-3',gear:'M4 6h10M18 6h2M4 12h2M10 12h10M4 18h12M20 18h0M16 4v4M8 10v4M18 16v4',plus:'M12 5v14M5 12h14',more:'M5 12h.01M12 12h.01M19 12h.01',star:'M12 3l2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.500 20.2l1-6.200L3 9.600l6.200-.9z',chat:'M21 12a8 8 0 01-8 8H4l2-3a8 8 0 1115-5z',copy:'M9 9h11v11H9zM5 15H4V4h11v1',trash:'M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14',edit:'M4 20h4L19 9l-4-4L4 16z',out:'M14 4h6v16h-6M4 12h11M11 8l4 4-4 4',send:'M22 2L11 13M22 2l-7 20-4-9-9-4z',play:'M7 4l13 8-13 8z',share:'M12 3v13M7 8l5-5 5 5M5 14v7h14v-7'};
const ic = (n,f)=>`<svg class="i" viewBox="0 0 24 24"${f?' style="fill:currentColor"':''}><path d="${P[n]}"/></svg>`;

/* ---------- data ---------- */
const DEF = {name:'',accent:0,light:false,pin:'',goal:30,log:{},hours:{},recent:[],prompts:[
  {t:'Ringkas teks',c:'Umum',b:'Ringkas teks berikut dalam 5 poin penting:\n\n'},
  {t:'Caption Instagram',c:'Sosmed',b:'Buatkan 3 caption Instagram yang menarik untuk: '},
  {t:'Perbaiki kode',c:'Koding',b:'Cari bug di kode berikut, jelaskan, lalu berikan versi perbaikannya:\n\n'},
  {t:'Terjemahkan',c:'Umum',b:'Terjemahkan ke bahasa Inggris yang natural:\n\n'}],notes:[]};
let S = Object.assign({}, DEF, J(rz('load'),{}));
const save = ()=>rz('save', JSON.stringify(S));
let D = {services:[],accounts:[]};
function reload(){ D = J(rz('data'),D); D.services=D.services||[]; D.accounts=D.accounts||[]; }
const acc = id=>D.accounts.find(a=>a.id===id);
const svc = id=>D.services.find(s=>s.id===id);
const hex = c=>'#'+((c>>>0)&0xffffff).toString(16).padStart(6,'0');
const av = (s,accId)=>{const lg=S.logos&&((accId&&S.logos[accId])||(s&&S.logos[s.id]));return lg?`<img class="av" src="${lg}" style="object-fit:cover">`:`<div class="av" style="background:${s?hex(s.color):'#555'}">${esc((s?s.name:'?')[0].toUpperCase())}</div>`};
function pickLogo(id){const i=document.createElement('input');i.type='file';i.accept='image/*';i.onchange=()=>{const f=i.files[0];if(!f)return;const r=new FileReader();r.onload=()=>{S.logos=S.logos||{};S.logos[id]=r.result;save();render();toast('Logo diganti')};r.readAsDataURL(f)};i.click()}
const CAT = {ai:'AI',social:'Sosial',other:'Lainnya'};
const day = (off=0)=>{const d=new Date();d.setDate(d.getDate()-off);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const dlog = (k)=>S.log[k]||{o:0,s:0,a:{}};
const dur = s=>s<60?Math.round(s)+' dtk':s<3600?Math.floor(s/60)+' mnt':Math.floor(s/3600)+' j '+Math.floor(s%3600/60)+' m';

/* pencatatan pemakaian, dipanggil aplikasi selama sesi terbuka */
let lastTick=0,lastId='',unsaved=0;
window.rzTick = id=>{
  const now=Date.now(), k=day(), L=S.log[k]=dlog(k);
  const step = (id===lastId && now-lastTick<2000) ? (now-lastTick)/1000 : 0;
  if(id!==lastId || now-lastTick>=60000){ L.o++; S.recent=[id,...S.recent.filter(x=>x!==id)].slice(0,8); unsaved=99; }
  L.s+=step; L.a[id]=(L.a[id]||0)+step;
  const h=new Date().getDay()+'-'+Math.floor(new Date().getHours()/2); S.hours[h]=(S.hours[h]||0)+step;
  lastTick=now; lastId=id; unsaved+=step;
  if(unsaved>=3){ unsaved=0; Object.keys(S.log).sort().slice(0,-90).forEach(k=>delete S.log[k]); save(); }
};
window.rzShow = ()=>{ lastId=''; save(); reload(); render(); };

/* ---------- UI dasar ---------- */
let tab='home', q='', H=[], cat='all', range=7, tool='prompt', hq='';
let toastT; function toast(m){const t=$('#toast');t.textContent=m;t.classList.add('on');clearTimeout(toastT);toastT=setTimeout(()=>t.classList.remove('on'),2200)}
function sheet(html){ const s=$('#sheet'); s.innerHTML='<div>'+html+'</div>'; s.classList.add('on'); }
const close = ()=>$('#sheet').classList.remove('on');
$('#sheet').onclick = e=>{ if(e.target.id==='sheet') close(); };
let acts={}; const on=(name,fn)=>acts[name]=fn;
document.addEventListener('click',e=>{const b=e.target.closest('[data-a]'); if(b) acts[b.dataset.a](b.dataset.v,b);});
document.addEventListener('click',e=>{const t=e.target.closest('[data-tip]'),tip=$('#tip'); if(!t){tip.style.display='none';return}
  tip.textContent=t.dataset.tip;tip.style.display='block';const r=t.getBoundingClientRect();
  tip.style.left=Math.max(6,Math.min(innerWidth-tip.offsetWidth-6,r.x+r.width/2-tip.offsetWidth/2))+'px';tip.style.top=Math.max(6,r.y-30)+'px';});
function ask(title,fields,ok,label='Simpan'){
  sheet(`<h3>${esc(title)}</h3>`+fields.map((f,i)=>f.area?`<textarea class="f" id="f${i}" rows="6" placeholder="${esc(f.p)}">${esc(f.v||'')}</textarea>`:`<input class="f" id="f${i}" placeholder="${esc(f.p)}" value="${esc(f.v||'')}" inputmode="${f.m||'text'}">`).join('')+`<button class="btn p w" data-a="ok">${label}</button>`);
  on('ok',()=>{const v=fields.map((_,i)=>$('#f'+i).value.trim()); if(ok(v)!==false){close();render();}});
}
function confirmBox(title,msg,yes,fn){ sheet(`<h3>${esc(title)}</h3><p class="m f">${esc(msg)}</p><button class="btn d w" data-a="yes">${esc(yes)}</button>`); on('yes',()=>{close();fn();reload();render();}); }
function menu(title,items){ sheet(`<h3>${esc(title)}</h3>`+items.map((it,i)=>`<button class="mi ${it[3]?'d':''}" data-a="m" data-v="${i}">${ic(it[0])}${esc(it[1])}</button>`).join('')); on('m',i=>{close();items[i][2]();}); }

on('tab',v=>{tab=v;q='';render();$('#view').scrollTop=0});
on('open',id=>{rz('open',id)});
on('room',()=>rz('room',''));

/* ---------- Beranda ---------- */
const accRow = a=>{const s=svc(a.serviceId);return `<div class="row item"><div class="row grow" data-a="open" data-v="${a.id}">${av(s,a.id)}<div class="grow"><div class="ell"><b>${esc(a.name)}</b></div><div class="m ell">${esc(s?s.name:'')}${a.fav?' · ★ Favorit':''}</div></div></div><button class="ib" data-a="accMenu" data-v="${a.id}">${ic('more')}</button></div>`};
function streak(){let n=0,i=dlog(day()).o?0:1;while(dlog(day(i)).o){n++;i++}return n}
function columns(n,val,label,fmt){
  const data=[...Array(n)].map((_,i)=>{const off=n-1-i;return [day(off),val(dlog(day(off)))]}); const max=Math.max(1,...data.map(d=>d[1]));
  return `<div class="m">Tertinggi: ${data.some(d=>d[1])?fmt(max):'belum ada data'}</div><div class="cols">${data.map(([k,v])=>`<div data-tip="${k.slice(8)}/${k.slice(5,7)}: ${fmt(v)}"><i style="height:${v?Math.max(3,v/max*100):0}%"></i></div>`).join('')}</div><div class="xl">${data.map(([k],i)=>`<span>${n<=7?['Min','Sen','Sel','Rab','Kam','Jum','Sab'][new Date(k+'T12:00').getDay()]:(i%5===4?+k.slice(8):'')}</span>`).join('')}</div>`;
}
const VIEWS = {};
VIEWS.home = ()=>{
  const t=dlog(day()), goal=S.goal*60, pct=Math.min(100,t.s/goal*100), favs=D.accounts.filter(a=>a.fav), rec=S.recent.map(acc).filter(Boolean).slice(0,4);
  return `<div class="hero"><span class="m">Pemakaian hari ini</span><b>${dur(t.s)}</b><div class="bar"><i style="width:${pct}%"></i></div><span class="m">${Math.round(pct)}% dari target ${S.goal} menit · ${t.o} sesi dibuka</span></div>
  <button class="btn p w" data-a="room" style="padding:15px;margin-bottom:12px">${ic('chat')}Ruang AI — tanya semua AI sekaligus</button>
  <div class="g2"><div class="card kpi"><b>${D.accounts.length}</b>Akun</div><div class="card kpi"><b>${D.services.length}</b>Layanan</div><div class="card kpi"><b>${favs.length}</b>Favorit</div><div class="card kpi"><b>${streak()} hari</b>Beruntun</div></div>
  <h2>Favorit</h2><div class="card">${favs.length?favs.map(accRow).join(''):'<div class="empty">Tandai akun sebagai favorit lewat tombol ⋯</div>'}</div>
  <h2>Terakhir dibuka</h2><div class="card">${rec.length?rec.map(accRow).join(''):'<div class="empty">Belum ada. Buka salah satu akun di menu Akun.</div>'}</div>
  <h2>7 hari terakhir</h2><div class="card">${columns(7,d=>d.s,'',dur)}</div>`;
};

/* ---------- Akun ---------- */
function accList(){
  const k=q.toLowerCase(); let h='';
  for(const s of D.services){
    if(cat!=='all'&&s.cat!==cat) continue;
    const list=D.accounts.filter(a=>a.serviceId===s.id&&(!k||(a.name+' '+s.name).toLowerCase().includes(k)));
    if(k&&!list.length) continue;
    h+=`<div class="card"><div class="row">${av(s)}<div class="grow"><b>${esc(s.name)}</b><div class="m ell">${list.length} akun · ${CAT[s.cat]||'Lainnya'}</div></div><button class="ib" data-a="addAcc" data-v="${s.id}">${ic('plus')}</button><button class="ib" data-a="svcMenu" data-v="${s.id}">${ic('more')}</button></div><div style="margin-top:8px">${list.map(accRow).join('')}</div></div>`;
  }
  return h||'<div class="empty">Tidak ada yang cocok.</div>';
}
VIEWS.acc = ()=>`<input id="q" class="f" placeholder="Cari akun atau layanan…" value="${esc(q)}" style="margin-bottom:10px"><div class="chips">${[['all','Semua'],['ai','AI'],['social','Sosial'],['other','Lainnya']].map(c=>`<button class="chip ${cat===c[0]?'on':''}" data-a="cat" data-v="${c[0]}">${c[1]}</button>`).join('')}</div><div id="list">${accList()}</div><button class="btn p w" data-a="addSvc">${ic('plus')}Tambah layanan</button>`;
on('cat',v=>{cat=v;render()});
on('addAcc',id=>{rz('addacc',id);reload();render();toast('Akun baru ditambahkan')});
on('accMenu',id=>{const a=acc(id);menu(a.name,[
  ['play','Buka sesi',()=>rz('open',id)],
  ['star','Ganti logo akun',()=>pickLogo(id)],
  ['star',a.fav?'Hapus dari favorit':'Jadikan favorit',()=>{rz('fav',id);reload();render()}],
  ['edit','Ganti nama',()=>ask('Ganti nama akun',[{p:'Nama',v:a.name}],([n])=>{if(!n)return false;rz('renacc',id,n);reload()})],
  ['out','Keluar (hapus login)',()=>confirmBox('Keluar dari '+a.name+'?','Login akun ini dihapus dari aplikasi. Pada HP yang belum mendukung sesi terpisah, login semua akun ikut terhapus.','Keluar',()=>rz('logout',id)),true],
  ['trash','Hapus akun',()=>confirmBox('Hapus '+a.name+'?','Akun beserta login-nya dihapus dari aplikasi ini.','Hapus',()=>rz('delacc',id)),true]])});
on('svcMenu',id=>{const s=svc(id);menu(s.name,[
  ['star','Ganti logo layanan',()=>pickLogo(id)],
  ['edit','Ganti nama layanan',()=>ask('Ganti nama layanan',[{p:'Nama',v:s.name}],([n])=>{if(!n)return false;rz('rensvc',id,n);reload()})],
  ['trash','Hapus layanan',()=>confirmBox('Hapus '+s.name+'?','Semua akun dan login di layanan ini ikut dihapus.','Hapus',()=>rz('delsvc',id)),true]])});
const PRE=[['ChatGPT','https://chatgpt.com','ai','#10a37f'],['Claude','https://claude.ai','ai','#d97757'],['Gemini','https://gemini.google.com','ai','#4c6ef5'],['Perplexity','https://www.perplexity.ai','ai','#20808d'],['WhatsApp Web','https://web.whatsapp.com','social','#25d366'],['Instagram','https://www.instagram.com','social','#e1306c'],['TikTok','https://www.tiktok.com','social','#111827'],['Facebook','https://m.facebook.com','social','#1877f2'],['X','https://x.com','social','#333f55'],['YouTube','https://m.youtube.com','social','#e62117']];
const argb = h=>(0xff000000|parseInt(h.slice(1),16))|0;
function addService(n,u,c,col){rz('addsvc',n,u,c,argb(col));reload();close();render();toast(n+' ditambahkan')}
on('addSvc',()=>{sheet(`<h3>Tambah layanan</h3><div class="chips" style="flex-wrap:wrap">${PRE.map((p,i)=>`<button class="chip" data-a="pre" data-v="${i}">${p[0]}</button>`).join('')}</div><input class="f" id="sn" placeholder="Nama layanan lain"><input class="f" id="su" placeholder="Alamat web, mis. example.com" inputmode="url"><div class="chips">${Object.entries(CAT).map(([k,v])=>`<button class="chip ${k==='other'?'on':''}" data-a="sc" data-v="${k}">${v}</button>`).join('')}</div><button class="btn p w" data-a="custom">Tambahkan</button>`);
  let c='other'; on('sc',(v,b)=>{c=v;[...b.parentNode.children].forEach(x=>x.classList.toggle('on',x===b))});
  on('custom',()=>{const n=$('#sn').value.trim(),u=$('#su').value.trim(); if(!n||!u.includes('.')||/\s/.test(u)) return toast('Isi nama dan alamat web yang benar'); addService(n,u,c,'#7048e8')});
});
on('pre',i=>addService(...PRE[i]));

/* ---------- Statistik ---------- */
VIEWS.stat = ()=>{
  const days=[...Array(range)].map((_,i)=>dlog(day(i))), secs=days.reduce((x,d)=>x+d.s,0), opens=days.reduce((x,d)=>x+d.o,0), active=days.filter(d=>d.o).length;
  const per={}; days.forEach(d=>Object.entries(d.a).forEach(([k,v])=>per[k]=(per[k]||0)+v));
  const top=Object.entries(per).filter(([k,v])=>v>0&&(k==='@room'||acc(k))).sort((a,b)=>b[1]-a[1]).slice(0,5), tm=top.length?top[0][1]:1;
  const cats=Object.keys(CAT).map((k,i)=>[CAT[k],D.accounts.filter(a=>(svc(a.serviceId)||{}).cat===k).length,`var(--s${i+1})`]), tot=D.accounts.length||1;
  const hm=Math.max(1,...Object.values(S.hours)), hist=J(rz('history'),[]), asked=hist.filter(h=>h.kind==='user').length, rep={}; hist.filter(h=>h.kind!=='user').forEach(h=>rep[h.id]=(rep[h.id]||0)+1);
  return `<div class="chips">${[7,30].map(n=>`<button class="chip ${range===n?'on':''}" data-a="range" data-v="${n}">${n} hari</button>`).join('')}</div>
  <div class="g2"><div class="card kpi"><b>${dur(secs)}</b>Total waktu</div><div class="card kpi"><b>${opens}</b>Sesi dibuka</div><div class="card kpi"><b>${active}</b>Hari aktif</div><div class="card kpi"><b>${active?dur(secs/active):'–'}</b>Rata-rata/hari aktif</div></div>
  <h2>Waktu per hari</h2><div class="card">${columns(range,d=>d.s,'',dur)}</div>
  <h2>Sesi dibuka per hari</h2><div class="card">${columns(range,d=>d.o,'',v=>v+' sesi')}</div>
  <h2>Akun paling sering dipakai</h2><div class="card">${top.length?top.map(([k,v])=>`<div class="item"><div class="row"><span class="grow ell">${k==='@room'?'Ruang AI':esc(acc(k).name+' · '+(svc(acc(k).serviceId)||{}).name)}</span><span class="m">${dur(v)}</span></div><div class="hb" style="width:${Math.max(2,v/tm*100)}%"></div></div>`).join(''):'<div class="empty">Pemakaian mulai dicatat sejak versi ini.</div>'}</div>
  <h2>Komposisi akun</h2><div class="card"><div class="stack">${cats.filter(c=>c[1]).map(c=>`<div style="flex:${c[1]};background:${c[2]}" data-tip="${c[0]}: ${c[1]} akun"></div>`).join('')}</div>${cats.map(c=>`<div class="row"><i class="dot" style="background:${c[2]}"></i><span class="grow">${c[0]}</span><span class="m">${c[1]} akun · ${Math.round(c[1]/tot*100)}%</span></div>`).join('')}</div>
  <h2>Jam aktif (semua waktu)</h2><div class="card"><div class="heat">${[1,2,3,4,5,6,0].map(d=>`<span>${['Min','Sen','Sel','Rab','Kam','Jum','Sab'][d]}</span>`+[...Array(12)].map((_,h)=>{const v=S.hours[d+'-'+h]||0;return `<i data-tip="${h*2}.00–${h*2+2}.00: ${dur(v)}"><b style="opacity:${v?0.25+0.75*v/hm:0}"></b></i>`}).join('')).join('')}<span></span>${[0,4,8,12,16,20].map(h=>`<span style="grid-column:span 2">${h}.00</span>`).join('')}</div><div class="m" style="margin-top:8px">Makin terang, makin lama dipakai.</div></div>
  <h2>Ruang AI</h2><div class="card"><div class="row"><span class="grow">Prompt terkirim</span><b>${asked}</b></div>${Object.entries(rep).sort((a,b)=>b[1]-a[1]).slice(0,6).map(([k,v])=>`<div class="row item"><span class="grow ell">${esc(acc(k)?(svc(acc(k).serviceId)||{}).name+' · '+acc(k).name:'Akun terhapus')}</span><span class="m">${v} balasan</span></div>`).join('')}</div>
  <button class="btn w" data-a="csv">${ic('share')}Bagikan laporan (CSV)</button>`;
};
on('range',v=>{range=+v;render()});
on('csv',()=>rz('share','tanggal,sesi_dibuka,detik\n'+Object.keys(S.log).sort().map(k=>`${k},${S.log[k].o},${Math.round(S.log[k].s)}`).join('\n')));

/* ---------- Alat ---------- */
let timer={end:0,left:25*60,len:25};
const mmss=s=>String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0');
setInterval(()=>{ if(!timer.end) return; timer.left=Math.max(0,Math.round((timer.end-Date.now())/1000));
  if(!timer.left){timer.end=0;timer.left=timer.len*60;toast('Waktu fokus selesai 🎉');if(navigator.vibrate)navigator.vibrate(600);render()} const el=$('#clock'); if(el) el.textContent=mmss(timer.left); },500);
function histList(){
  const k=hq.toLowerCase(), h=J(rz('history'),[]).filter(x=>String(x.text).toLowerCase().includes(k)).reverse().slice(0,60);
  H=h; return h.length?h.map((x,i)=>`<div class="card"><div class="row"><b class="grow ell">${x.kind==='user'?'Kamu':esc(acc(x.id)?(svc(acc(x.id).serviceId)||{}).name:'AI')}</b><button class="ib" data-a="copyH" data-v="${i}">${ic('copy')}</button></div><div class="pre m">${esc(String(x.text).slice(0,600))}${String(x.text).length>600?'…':''}</div></div>`).join(''):'<div class="empty">Riwayat Ruang AI masih kosong.</div>';
}
VIEWS.tool = ()=>{
  let h=`<div class="chips">${[['prompt','Prompt'],['note','Catatan'],['timer','Timer fokus'],['hist','Riwayat'],['mail','Email']].map(t=>`<button class="chip ${tool===t[0]?'on':''}" data-a="tool" data-v="${t[0]}">${t[1]}</button>`).join('')}</div>`;
  if(tool==='prompt') h+=S.prompts.map((p,i)=>`<div class="card"><div class="row"><div class="grow"><b>${esc(p.t)}</b><div class="m">${esc(p.c)}</div></div><button class="ib" data-a="pMenu" data-v="${i}">${ic('more')}</button></div><div class="pre m" style="margin:8px 0 10px">${esc(p.b.slice(0,160))}</div><div class="row"><button class="btn grow" data-a="pCopy" data-v="${i}">${ic('copy')}Salin</button><button class="btn p grow" data-a="pSend" data-v="${i}">${ic('send')}Ke Ruang AI</button></div></div>`).join('')+`<button class="btn p w" data-a="pEdit" data-v="-1">${ic('plus')}Prompt baru</button>`;
  if(tool==='note') h+=(S.notes.length?S.notes.map((n,i)=>`<div class="card" data-a="nEdit" data-v="${i}"><b>${esc(n.t)}</b><div class="pre m">${esc(n.b.slice(0,200))}</div></div>`).join(''):'<div class="empty">Belum ada catatan.</div>')+`<button class="btn p w" data-a="nEdit" data-v="-1">${ic('plus')}Catatan baru</button>`;
  if(tool==='timer') h+=`<div class="card"><div class="timer" id="clock">${mmss(timer.left)}</div><div class="chips" style="justify-content:center">${[5,15,25,50].map(m=>`<button class="chip ${timer.len===m?'on':''}" data-a="tLen" data-v="${m}">${m} mnt</button>`).join('')}</div><button class="btn p w" data-a="tGo">${timer.end?'Jeda':'Mulai'}</button><button class="btn w" data-a="tLen" data-v="${timer.len}" style="margin-top:8px">Ulang</button></div>`;
  if(tool==='hist') h+=`<input id="hq" class="f" placeholder="Cari di riwayat…" value="${esc(hq)}" style="margin-bottom:10px"><div id="hl">${histList()}</div>`;
  if(tool==='mail') h+=mailView();
  return h;
};
on('tool',v=>{tool=v;render()});
on('tLen',v=>{timer={end:0,len:+v,left:v*60};render()});
on('tGo',()=>{timer.end=timer.end?0:Date.now()+timer.left*1000;render()});
on('copyH',i=>{rz('copy',H[i].text);toast('Disalin')});
on('pCopy',i=>{rz('copy',S.prompts[i].b);toast('Prompt disalin')});
on('pSend',i=>rz('room',S.prompts[i].b));
on('pEdit',i=>{i=+i;const p=S.prompts[i]||{t:'',c:'Umum',b:''};ask(i<0?'Prompt baru':'Edit prompt',[{p:'Judul',v:p.t},{p:'Kategori',v:p.c},{p:'Isi prompt',v:p.b,area:1}],([t,c,b])=>{if(!t||!b){toast('Judul dan isi wajib');return false}const n={t,c:c||'Umum',b};i<0?S.prompts.unshift(n):S.prompts[i]=n;save()})});
on('pMenu',i=>menu(S.prompts[i].t,[['edit','Edit',()=>acts.pEdit(i)],['trash','Hapus',()=>confirmBox('Hapus prompt?',S.prompts[i].t,'Hapus',()=>{S.prompts.splice(i,1);save()}),true]]));
on('nEdit',i=>{i=+i;const n=S.notes[i]||{t:'',b:''};ask(i<0?'Catatan baru':'Edit catatan',[{p:'Judul',v:n.t},{p:'Isi (kosongkan keduanya untuk menghapus)',v:n.b,area:1}],([t,b])=>{if(!t&&!b){if(i>=0)S.notes.splice(i,1)}else{const x={t:t||'Tanpa judul',b};i<0?S.notes.unshift(x):S.notes[i]=x}save()})});

/* ---------- Email sementara ---------- */
let MB=[];
function mailView(){
  return `<div class="card"><div class="m">Alamat (aktif 24 jam)</div><b>${esc(S.mail||'Belum ada')}</b></div><button class="btn p w" data-a="mailNew">Buat email</button>`+(S.mail?`<button class="btn w" data-a="mailCopy">Salin</button><button class="btn w" data-a="mailInbox">Cek kotak masuk</button>`:'')+`<button class="btn w" data-a="mailKey">Isi kunci API</button>`+MB.map((m,i)=>`<div class="card" data-a="mailRead" data-v="${i}"><b>${esc(m.subject||'(tanpa judul)')}</b><div class="m">${esc(m.from&&m.from.address||'')}${m.code?' · Kode: '+esc(m.code):''}</div></div>`).join('');
}
on('mailKey',()=>ask('Kunci API',[{p:'fep_...'}],([k])=>{if(!k)return false;rz('mailkey',k);toast('Kunci disimpan')}));
on('mailNew',()=>{toast('Membuat…');rz('mailnew')});
on('mailCopy',()=>{rz('copy',S.mail);toast('Disalin')});
on('mailInbox',()=>{toast('Memuat…');rz('mailinbox',S.mail)});
on('mailRead',i=>rz('mailread',S.mail,MB[i].id));
window.rzMail=(cmd,ok,body)=>{
  if(!ok) return toast('Gagal: '+body.slice(0,120));
  const d=J(body,{});
  if(cmd==='mailnew'){S.mail=d.address;MB=[];save();render()}
  if(cmd==='mailinbox'){MB=d.content||[];render();if(!MB.length)toast('Belum ada pesan')}
  if(cmd==='mailread') sheet(`<h3>${esc(d.subject||'(tanpa judul)')}</h3><p class="m f" style="white-space:pre-wrap;max-height:60vh;overflow:auto">${esc(d.text||'Pesan ini tidak punya versi teks.')}</p>`);
};

/* ---------- Pengaturan ---------- */
const ACC=[['#f5a524','#ff7a45'],['#4dd4ac','#38bdf8'],['#c084fc','#f472b6'],['#7aa2ff','#8b7bff'],['#a3e635','#22c55e']];
function theme(){const r=document.body.style;r.setProperty('--acc',ACC[S.accent][0]);r.setProperty('--acc2',ACC[S.accent][1]);document.body.classList.toggle('light',S.light)}
const opt=(a,icon,title,sub,danger)=>`<button class="mi ${danger?'d':''}" data-a="${a}">${ic(icon)}<span class="grow"><b>${title}</b><div class="m">${sub}</div></span></button>`;
VIEWS.set = ()=>`<div class="card"><b>Warna aksen</b><div class="row" style="margin-top:10px">${ACC.map((c,i)=>`<button class="sw ${S.accent===i?'on':''}" style="background:linear-gradient(135deg,${c})" data-a="accent" data-v="${i}"></button>`).join('')}</div></div>
<div class="card">${opt('light','star','Mode '+(S.light?'gelap':'terang'),'Ganti tampilan menu')}${opt('name','edit','Nama panggilan',esc(S.name)||'Belum diisi')}${opt('goal','chart','Target harian',S.goal+' menit')}${opt('pin','gear',S.pin?'Matikan PIN':'Pasang PIN',S.pin?'PIN aktif saat aplikasi dibuka':'Kunci sederhana saat aplikasi dibuka')}</div>
<div class="card">${opt('sync','share','Sinkron + Backup terenkripsi','HP dan Windows sama, pakai password kamu')}${opt('backup','share','Cadangkan data','Prompt, catatan, statistik (tanpa login akun)')}${opt('restore','copy','Pulihkan cadangan','Tempel teks cadangan')}${opt('folder','copy','Kelola folder HP','Hanya folder yang kamu izinkan')}${opt('vpn','share','VPN RIZXENN','Nyalakan atau matikan VPN')}${opt('classic','home','Tampilan klasik','Tekan tombol kembali untuk ke sini lagi')}${opt('wipe','trash','Reset statistik','Hapus catatan pemakaian',true)}</div>
<div class="empty">RIZXENN Clone 2.0</div>`;
on('accent',v=>{S.accent=+v;save();theme();render()});
on('light',()=>{S.light=!S.light;save();theme();render()});
on('name',()=>ask('Nama panggilan',[{p:'Nama',v:S.name}],([n])=>{S.name=n;save()}));
on('goal',()=>ask('Target harian (menit)',[{p:'Menit',v:S.goal,m:'numeric'}],([n])=>{S.goal=Math.max(1,Math.min(1440,parseInt(n)||30));save()}));
on('pin',()=>{if(S.pin){S.pin='';save();render();toast('PIN dimatikan')}else ask('Pasang PIN 4 angka',[{p:'4 angka',m:'numeric'},{p:'Ulangi PIN',m:'numeric'}],([a,b])=>{if(!/^\d{4}$/.test(a)||a!==b){toast('PIN harus 4 angka dan sama');return false}S.pin=a;save();toast('PIN aktif')})});
on('backup',()=>rz('share',JSON.stringify({rz:2,...S,pin:''})));
on('restore',()=>ask('Pulihkan cadangan',[{p:'Tempel teks cadangan di sini',area:1}],([t])=>{const o=J(t,null);if(!o||o.rz!==2||!Array.isArray(o.prompts)||!Array.isArray(o.notes)){toast('Teks cadangan tidak valid');return false}const pin=S.pin;S=Object.assign({},DEF,o,{pin});delete S.rz;save();theme();toast('Data dipulihkan')},'Pulihkan'));
on('classic',()=>rz('classic'));
on('vpn',()=>menu('VPN RIZXENN',[['play','Nyalakan VPN',()=>{rz('vpn','on');toast('VPN dinyalakan')}],['out','Matikan VPN',()=>{rz('vpn','off');toast('VPN dimatikan')}]]));
on('wipe',()=>confirmBox('Reset statistik?','Semua catatan pemakaian akan dihapus.','Reset',()=>{S.log={};S.hours={};S.recent=[];save()}));

/* ---------- Folder HP ---------- */
let FL=[];
function folderSheet(){
  const r=rz('dirlist'); FL=r===null?[]:J(r,[]);
  sheet(`<h3>Folder HP</h3><button class="btn p w" data-a="dirPick">Pilih folder</button><button class="btn w" data-a="folder">Muat ulang</button><button class="btn w" data-a="dirNew">Folder baru</button>`+FL.map((f,i)=>`<button class="mi" data-a="dirItem" data-v="${i}">${ic(f.dir?'copy':'edit')}${esc(f.name)}</button>`).join(''));
}
on('folder',folderSheet);
on('dirPick',()=>{close();rz('dirpick')});
on('dirNew',()=>ask('Folder baru',[{p:'Nama folder'}],([n])=>{if(!n)return false;rz('dirnew',n)}));
on('dirItem',i=>{const f=FL[i];menu(f.name,[
  ['edit','Ganti nama',()=>ask('Ganti nama',[{p:'Nama',v:f.name}],([n])=>{if(!n)return false;rz('dirren',f.id,n)})],
  ['trash','Hapus',()=>confirmBox('Hapus '+f.name+'?','Terhapus permanen dari HP, termasuk isinya jika folder.','Hapus',()=>rz('dirdel',f.id)),true]])});

/* ---------- kerangka ---------- */
function render(){
  const h=new Date().getHours(), greet=h<11?'Selamat pagi':h<15?'Selamat siang':h<19?'Selamat sore':'Selamat malam';
  const T={home:[greet+(S.name?', '+S.name:''),'RIZXENN Clone'],acc:['Akun',D.accounts.length+' akun di '+D.services.length+' layanan'],stat:['Statistik','Pemakaian kamu'],tool:['Alat','Prompt, catatan, dan timer'],set:['Pengaturan','Sesuaikan aplikasi']}[tab];
  $('#top').innerHTML=`<img src="file:///android_res/drawable/logo_rizxenn.png" style="width:52px;height:52px;border-radius:16px;object-fit:cover;margin-right:12px"><h1>${esc(T[0])}<small>${esc(T[1])}</small></h1><button class="ib" data-a="room">${ic('chat')}</button>`;
  $('#view').innerHTML=VIEWS[tab]();
  $('#nav').innerHTML=[['home','home','Beranda'],['acc','users','Akun'],['stat','chart','Statistik'],['tool','tool','Alat'],['set','gear','Atur']].map(n=>`<button class="${tab===n[0]?'on':''}" data-a="tab" data-v="${n[0]}"><span>${ic(n[1])}</span>${n[2]}</button>`).join('');
  if($('#q')) $('#q').oninput=e=>{q=e.target.value;$('#list').innerHTML=accList()};
  if($('#hq')) $('#hq').oninput=e=>{hq=e.target.value;$('#hl').innerHTML=histList()};
}
window.rzBack = ()=>{ if($('#lock').classList.contains('on')) return rz('exit'); if($('#sheet').classList.contains('on')) return close(); if(tab!=='home'){tab='home';return render()} rz('exit'); };
function lock(){
  if(!S.pin) return; let p=''; const L=$('#lock'); L.classList.add('on');
  L.innerHTML=`<b>Masukkan PIN</b><div class="dots" id="dots"></div><div class="pad">${[1,2,3,4,5,6,7,8,9,'',0,'⌫'].map(k=>k===''?'<span></span>':`<button data-a="key" data-v="${k}">${k}</button>`).join('')}</div>`;
  on('key',k=>{p=k==='⌫'?p.slice(0,-1):p+k;$('#dots').textContent='•'.repeat(p.length);if(p.length===4){if(p===S.pin)L.classList.remove('on');else{toast('PIN salah');p='';$('#dots').textContent=''}}});
}
theme(); reload(); render(); lock();

/* ---------- Sinkron + Backup terenkripsi (HP <-> Windows) ---------- */
const SYNC_URL='https://rizxenn-code.vercel.app/api/sync';
const b64=buf=>{const u=new Uint8Array(buf);let x='';for(let i=0;i<u.length;i+=32768)x+=String.fromCharCode(...u.subarray(i,i+32768));return btoa(x)};
const unb64=x=>Uint8Array.from(atob(x),c=>c.charCodeAt(0));
async function syncKey(pass,salt){const b=await crypto.subtle.importKey('raw',new TextEncoder().encode(pass),'PBKDF2',false,['deriveKey']);
  return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:150000,hash:'SHA-256'},b,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])}
async function codeHashOf(pass){const h=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('rizxenn-sync:'+pass));
  return [...new Uint8Array(h)].map(b=>b.toString(16).padStart(2,'0')).join('')}
async function syncApi(action,pass,extra={}){const r=await fetch(SYNC_URL,{method:'POST',headers:{'Content-Type':'application/json'},
  body:JSON.stringify({action,codeHash:await codeHashOf(pass),...extra})});
  const d=await r.json().catch(()=>null); if(!r.ok||!d||!d.ok) throw new Error((d&&d.message)||'Server sinkron tidak menjawab'); return d}
function parseCookies(str){return String(str||'').split(';').map(x=>x.trim()).filter(x=>x.includes('=')).map(x=>{const i=x.indexOf('=');return{name:x.slice(0,i),value:x.slice(i+1)}})}
on('sync',()=>menu('Sinkron + Backup terenkripsi',[
  ['share','Backup ke server',()=>ask('Password sinkron (sama di Windows)',[{p:'Password minimal 6 karakter'}],([pass])=>{syncPush(pass);return false},'Backup')],
  ['copy','Tarik dari server',()=>ask('Password sinkron (sama di Windows)',[{p:'Password sinkron'}],([pass])=>{syncPull(pass);return false},'Tarik')]]));
async function syncPush(pass){
  if(!pass||pass.length<6)return toast('Password minimal 6 karakter');
  toast('Membackup...');
  try{
    reload();
    const cookies={};
    for(const a of D.accounts) cookies[a.id]=parseCookies(rz('cookies',a.id));
    const accounts=D.accounts.map(a=>{const sv=svc(a.serviceId)||{};return{id:a.id,name:a.name,service:sv.name||'',url:sv.url||'',active:true}});
    const payload={accounts,android:D,pro:{...S,pin:''},history:J(rz('history'),[]),cookies,device:'android'};
    const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));
    const key=await syncKey(pass,salt);
    const data=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,new TextEncoder().encode(JSON.stringify(payload)));
    await syncApi('push',pass,{blob:{v:1,salt:b64(salt),iv:b64(iv),data:b64(data)},updatedAt:Date.now()});
    close();toast('Backup tersimpan. Di Windows pakai password sama lalu Tarik.');
  }catch(e){toast('Gagal: '+e.message)}
}
async function syncPull(pass){
  if(!pass||pass.length<6)return toast('Password minimal 6 karakter');
  toast('Menarik data...');
  try{
    const d=await syncApi('pull',pass);
    if(!d.found)return toast('Belum ada backup untuk password ini');
    const key=await syncKey(pass,unb64(d.blob.salt));
    let p; try{const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:unb64(d.blob.iv)},key,unb64(d.blob.data));
      p=JSON.parse(new TextDecoder().decode(plain));}catch(e){return toast('Password salah, backup tidak bisa dibuka')}
    if(p.android&&Array.isArray(p.android.accounts)){
      rz('restoredata',JSON.stringify(p.android),p.pro?JSON.stringify({...S,...p.pro,pin:S.pin}):'');
    }else if(Array.isArray(p.accounts)){
      // Backup dari Windows: buat layanan+akun yang belum ada
      reload();
      for(const a of p.accounts){
        let sv=D.services.find(x=>x.url===a.url);
        if(!sv){rz('addsvc',a.service||'Layanan',a.url,'ai',-16733465);reload();sv=D.services.find(x=>x.url===a.url);}
        if(sv&&!D.accounts.some(x=>x.name===a.name&&x.serviceId===sv.id)){rz('addacc',sv.id);reload();
          const na=D.accounts[D.accounts.length-1]; if(na&&na.name!==a.name)rz('renacc',na.id,a.name);}
      }
    }
    reload();
    let restored=0;
    for(const a of D.accounts){
      const list=(p.cookies&&p.cookies[a.id])||[];
      if(list.length) restored+=parseInt(rz('setcookies',a.id,JSON.stringify(list.map(c=>c.name+'='+c.value)))||'0')||0;
    }
    close();render();
    toast('Data dipulihkan: '+D.accounts.length+' akun, '+restored+' cookie login. Tutup-buka aplikasi bila akun belum tampil.');
  }catch(e){toast('Gagal: '+e.message)}
}
