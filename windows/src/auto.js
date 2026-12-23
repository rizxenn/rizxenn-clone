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

/* Adaptasi Windows dari auto.js Android: halaman sesi adalah <webview>,
   panggilan email lewat rzNative.mail (proses utama), bukan rzMail. */
const MX={cur:'',temp:new Set(),used:new Set(),filled:new Set(),otpSince:0,lastInbox:0,lastStep:0,busy:0};
let mxToastT;
function mxToast(m){const t=$('#mxToast');t.textContent=m;t.hidden=false;clearTimeout(mxToastT);mxToastT=setTimeout(()=>{t.hidden=true},2600)}
/* jalankan kode di halaman sesi akun yang sedang dibuka */
function mxRun(kind,value,onlyEmpty,cb){
  const w=views.get(MX.cur);
  if(!w) return cb('none');
  w.executeJavaScript('('+rzFill+')('+[kind,value,onlyEmpty].map(v=>JSON.stringify(v)).join(',')+')')
    .then(r=>cb(r||'none')).catch(()=>cb('none'));
}
/* panggilan email: hasilnya dari proses utama lewat mailCall() di app.js */
function mxApi(cmd,args,cb){
  MX.busy=Date.now();
  mailCall(cmd,...args)
    .then(d=>{MX.busy=0;cb(d)})
    .catch(e=>{MX.busy=0;mxToast('Gagal: '+String(e.message||e).slice(0,120))});
}
const mxIdle=()=>Date.now()-MX.busy>40000;

function mxFillTemp(){const acc=MX.cur;mxRun('email',S.mail,false,r=>{if(r==='ok')MX.temp.add(acc);mxToast(r==='ok'?'Email diisi':'Kolom email tidak ditemukan')})}
function mxNewMail(){
  if(!mxIdle()) return mxToast('Tunggu sebentar…');
  mxToast('Membuat email…');
  mxApi('mailnew',[],d=>{if(!d.address)return mxToast('Alamat tidak diterima dari layanan');S.mail=d.address;mailMessages=[];MX.used.clear();MX.filled.clear();MX.otpSince=0;save();renderMail();mxFillTemp()});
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
      else if(manual){navigator.clipboard.writeText(code);mxToast('Kode '+code+' disalin, kolom OTP tidak ditemukan')} }) };
  if(manual)mxToast('Memeriksa kotak masuk…');
  mxApi('mailinbox',[mail],d=>{
    mailMessages=d.content||[]; renderMail();
    const list=mailMessages.filter(m=>!MX.used.has(m.id));
    const next=i=>{const m=list[i]; if(!m)return none(); if(m.code)return give(m.id,String(m.code));
      mxApi('mailread',[mail,m.id],full=>{const c=mxCode((full.subject||'')+'\n'+(full.text||'')); c?give(m.id,c):next(i+1)})};
    next(0);
  });
}
function mxGmail(){
  if(!S.gmail) return mxToast('Isi dulu Gmail kamu di Email Sementara');
  const acc=MX.cur; mxRun('email',S.gmail,false,r=>{if(r==='ok')MX.temp.delete(acc);mxToast(r==='ok'?'Gmail diisi':'Kolom email tidak ditemukan')});
}
/* dipanggil dari tombol ✉ */
function mxMenu(i){
  [()=>S.mail?mxFillTemp():mxNewMail(), ()=>mxOtp(true), mxNewMail, mxGmail,
   ()=>{if(!S.mail)return mxToast('Belum ada email sementara');navigator.clipboard.writeText(S.mail);mxToast('Disalin')},
   ()=>{S.auto=!S.auto;MX.filled.clear();save();mxToast('Isi otomatis '+(S.auto?'aktif':'mati'))}][i]();
}
/* dipanggil tiap detik selama sesi terbuka */
function mxTick(){
  const now=Date.now(), acc=MX.cur;
  if(!S.auto||now-MX.lastStep<2000)return; MX.lastStep=now;
  if(MX.temp.has(acc)) mxRun('otp','',true,r=>{   /* OTP hanya untuk sesi yang memakai email sementara */
    if(r!=='found'){MX.otpSince=0;return}
    if(!MX.otpSince)MX.otpSince=now;
    if(now-MX.otpSince<180000&&now-MX.lastInbox>6000&&mxIdle()){MX.lastInbox=now;mxOtp(false)}
  });
  if(S.mail){const w=views.get(acc);const key=acc+' '+((w&&w.getURL&&w.getURL())||'');
    if(!MX.filled.has(key)) mxRun('email',S.mail,true,r=>{
      if(r==='none')return; MX.filled.add(key); if(r==='ok')MX.temp.add(acc)})}
}
setInterval(()=>{
  const open=$('#room').hidden && !!S.current && views.has(S.current);
  $('#btnMailFloat').hidden=!open;
  if(!open||!document.hasFocus())return;
  MX.cur=S.current;
  mxTick();
},1000);
$('#btnMailFloat').onclick=()=>{MX.cur=S.current;$('#mailMenuModal').hidden=false};
$('#mailMenuClose').onclick=()=>{$('#mailMenuModal').hidden=true};
document.querySelectorAll('.mailMenuItem').forEach(b=>b.onclick=()=>{
  $('#mailMenuModal').hidden=true; MX.cur=S.current; mxMenu(+b.dataset.i);
});
/* tambahan di panel Email Sementara */
function renderGmailBtn(){$('#mailGmailSet').textContent=S.gmail?'Gmail: '+S.gmail:'Simpan Gmail saya'}
$('#mailGmailSet').onclick=()=>{
  const g=prompt('Gmail saya',S.gmail||'');
  if(g===null)return;
  S.gmail=g.trim();save();renderGmailBtn();
};
renderGmailBtn();
