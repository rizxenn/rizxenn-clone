/* Isi email dan OTP otomatis di halaman sesi. Hanya mengisi kolom, tombol kirim tetap ditekan sendiri. */
'use strict';
function rzFill(kind, value, onlyEmpty){
  function visible(e){var r=e.getBoundingClientRect(),s=getComputedStyle(e);return r.width>0&&r.height>0&&s.visibility!=='hidden'&&!e.disabled&&!e.readOnly}
  function hint(e){var l=e.labels&&e.labels[0]?e.labels[0].innerText:'';return [e.name,e.id,e.placeholder,e.getAttribute('aria-label'),e.autocomplete,l].join(' ').toLowerCase()}
  function set(e,v){var d=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;e.focus();d.call(e,v);
    e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}))}
  var all=[].slice.call(document.querySelectorAll('input')).filter(function(e){return visible(e)&&/^(text|email|tel|number|password|)$/.test(e.getAttribute('type')||'')});
  var text=all.filter(function(e){return e.type!=='password'});
  if(kind==='email'){
    var m=text.filter(function(e){return e.type==='email'})[0]
      ||text.filter(function(e){return /e-?mail|surel/.test(hint(e))})[0]
      ||text.filter(function(e){return e.autocomplete==='username'})[0];
    if(!m) return 'none';
    if(onlyEmpty&&m.value) return 'filled';
    set(m,value); return 'ok';
  }
  /* OTP: kotak terpisah satu angka */
  var boxes=all.filter(function(e){return e.maxLength===1});
  if(boxes.length>=4){
    if(onlyEmpty&&boxes.some(function(e){return e.value})) return 'filled';
    if(!value) return 'found';
    if(value.length>boxes.length) return 'none';
    boxes.slice(0,value.length).forEach(function(e,i){set(e,value[i])}); return 'ok';
  }
  var o=all.filter(function(e){return e.autocomplete==='one-time-code'})[0]
    ||all.filter(function(e){var h=hint(e);return /otp|one.?time|verif|kode|\bcode\b|[_-]code|code[_-]|passcode/.test(h)&&!/post|zip|promo|referr|coupon|kupon|voucher|country|negara|area|invite|undangan|e-?mail|phone|telp/.test(h)})[0];
  if(!o) return 'none';
  if(onlyEmpty&&o.value) return 'filled';
  if(!value) return 'found';
  set(o,value); return 'ok';
}

const MX={cur:'',seq:0,wait:{},mail:{},temp:new Set(),used:new Set(),filled:new Set(),otpSince:0,lastInbox:0,lastStep:0,busy:0};
const mxToast=m=>{toast(m);rz('mxtoast',m)};
/* jalankan kode di halaman sesi akun yang sedang dibuka */
function mxRun(kind,value,onlyEmpty,cb){
  const id=++MX.seq; MX.wait[id]=cb;
  rz('mxeval',id,MX.cur,'('+rzFill+')('+[kind,value,onlyEmpty].map(v=>JSON.stringify(v)).join(',')+')');
}
window.mxDone=(id,r)=>{const cb=MX.wait[id];delete MX.wait[id];if(cb)cb(r||'none')};
/* panggilan email: hasilnya datang lewat rzMail */
const mxOld=window.rzMail;
window.rzMail=(cmd,ok,body)=>{const cb=MX.mail[cmd]; if(!cb) return mxOld(cmd,ok,body); delete MX.mail[cmd]; MX.busy=0;
  if(!ok) return mxToast('Gagal: '+String(body).slice(0,120)); cb(J(body,{}));};
function mxApi(cmd,args,cb){ MX.busy=Date.now(); MX.mail[cmd]=cb; const r=rz(cmd,...args); if(r===null){delete MX.mail[cmd];MX.busy=0;mxToast('Gagal memanggil email')} }
const mxIdle=()=>Date.now()-MX.busy>40000;

function mxFillTemp(){const acc=MX.cur;mxRun('email',S.mail,false,r=>{if(r==='ok')MX.temp.add(acc);mxToast(r==='ok'?'Email diisi':'Kolom email tidak ditemukan')})}
function mxNewMail(){
  if(!mxIdle()) return mxToast('Tunggu sebentar…');
  mxToast('Membuat email…');
  mxApi('mailnew',[],d=>{if(!d.address)return mxToast('Alamat tidak diterima dari layanan');S.mail=d.address;MB=[];MX.used.clear();MX.filled.clear();MX.otpSince=0;save();mxFillTemp()});
}
function mxCode(text){
  const m=text.match(/\b(?:code|kode|otp|pin)\b\D{0,40}?\b(\d{4,8})\b/i)   /* "kode Anda: 123456" */
    ||text.match(/\b(\d{4,8})\b\D{0,30}?\b(?:code|kode|otp)\b/i)          /* "123456 adalah kode Anda" */
    ||text.match(/(?:^|[^\d#])(\d{6})(?!\d)/);
  return m?m[1]:null;
}
function mxOtp(manual){
  if(!S.mail){if(manual)mxToast('Belum ada email sementara');return}
  if(!mxIdle()){if(manual)mxToast('Tunggu sebentar…');return}
  const mail=S.mail, acc=MX.cur, none=()=>{if(manual)mxToast('Kode belum masuk, coba lagi sebentar')};
  const give=(id,code)=>{ if(mail!==S.mail||acc!==MX.cur)return;
    mxRun('otp',code,!manual,r=>{ if(r==='ok'){MX.used.add(id);MX.otpSince=0;mxToast('Kode '+code+' diisi')}
      else if(manual){rz('copy',code);mxToast('Kode '+code+' disalin, kolom OTP tidak ditemukan')} }) };
  if(manual)mxToast('Memeriksa kotak masuk…');
  mxApi('mailinbox',[mail],d=>{
    MB=d.content||[]; const list=MB.filter(m=>!MX.used.has(m.id));
    const next=i=>{const m=list[i]; if(!m)return none(); if(m.code)return give(m.id,String(m.code));
      mxApi('mailread',[mail,m.id],full=>{const c=mxCode((full.subject||'')+'\n'+(full.text||'')); c?give(m.id,c):next(i+1)})};
    next(0);
  });
}
function mxGmail(){
  if(!S.gmail) return mxToast('Isi dulu Gmail kamu di Alat > Email');
  const acc=MX.cur; mxRun('email',S.gmail,false,r=>{if(r==='ok')MX.temp.delete(acc);mxToast(r==='ok'?'Gmail diisi':'Kolom email tidak ditemukan')});
}
/* dipanggil dari tombol ✉ */
window.mxMenu=(i,acc)=>{ MX.cur=acc;
  [()=>S.mail?mxFillTemp():mxNewMail(), ()=>mxOtp(true), mxNewMail, mxGmail,
   ()=>{if(!S.mail)return mxToast('Belum ada email sementara');rz('copy',S.mail);mxToast('Disalin')},
   ()=>{S.auto=!S.auto;MX.filled.clear();save();mxToast('Isi otomatis '+(S.auto?'aktif':'mati'))}][i]();
};
/* dipanggil tiap detik selama sesi terbuka */
window.mxTick=acc=>{
  MX.cur=acc; const now=Date.now();
  if(!S.auto||now-MX.lastStep<2000)return; MX.lastStep=now;
  if(MX.temp.has(acc)) mxRun('otp','',true,r=>{   /* OTP hanya untuk sesi yang memakai email sementara */
    if(r!=='found'){MX.otpSince=0;return}
    if(!MX.otpSince)MX.otpSince=now;
    if(now-MX.otpSince<180000&&now-MX.lastInbox>6000&&mxIdle()){MX.lastInbox=now;mxOtp(false)}
  });
  if(S.mail){const key=acc+' '+rz('mxurl'); if(!MX.filled.has(key)) mxRun('email',S.mail,true,r=>{
    if(r==='none')return; MX.filled.add(key); if(r==='ok')MX.temp.add(acc)})}
};
/* tambahan di layar Alat > Email */
const mxView=mailView;
mailView=()=>`<div class="card"><div class="m">Buka sesi akun lalu tekan tombol ✉ untuk mengisi email dan kode OTP.</div></div>`+mxView()+
  `<button class="btn w" data-a="mxGmailSet">${S.gmail?'Gmail: '+esc(S.gmail):'Simpan Gmail saya'}</button>`;
on('mxGmailSet',()=>ask('Gmail saya',[{p:'nama@gmail.com',v:S.gmail||''}],([g])=>{S.gmail=g;save()}));
render();
