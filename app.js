(()=>{
const CFG=window.SITE_CONFIG||{},$=q=>document.querySelector(q);
const CATS={finanzen:'Finanzen',alltag:'Alltag & Zuhause',mindset:'Mindset',reisen:'Reisen',karriere:'Karriere',vorsorge:'Vorsorge'};
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let items=[],cat='',favOnly=false,cur=null;
let favs=new Set();try{favs=new Set(JSON.parse(localStorage.getItem('favs')||'[]'))}catch(e){}
const saveFavs=()=>{try{localStorage.setItem('favs',JSON.stringify([...favs]))}catch(e){}};
const toast=t=>{const e=$('#toast');e.textContent=t;e.classList.add('on');setTimeout(()=>e.classList.remove('on'),2200)};

async function load(){
  if(CFG.SUPABASE_URL){
    try{
      const r=await fetch(`${CFG.SUPABASE_URL}/rest/v1/gs_catalog?select=slug,title,category,teaser,pages,price_cents,is_new&order=sort_order`,{headers:{apikey:CFG.SUPABASE_ANON_KEY}});
      const j=await r.json();
      if(r.ok&&j.length)return j.map(p=>({s:p.slug,t:p.title,c:p.category,d:p.teaser,p:p.pages,n:p.is_new,price:p.price_cents}));
    }catch(e){}
  }
  return (await fetch('assets/products.json')).json();
}
function render(){
  const q=$('#q').value.trim().toLowerCase();
  const list=items.filter(p=>(!cat||p.c===cat)&&(!favOnly||favs.has(p.s))&&(!q||(p.t+' '+p.d+' '+CATS[p.c]).toLowerCase().includes(q)));
  $('#grid').innerHTML=list.map(p=>`<article class="card">${p.n?'<span class="badge">Neu</span>':''}
    <button class="fav" data-fav="${p.s}" aria-pressed="${favs.has(p.s)}" aria-label="Merken: ${esc(p.t)}">${favs.has(p.s)?'♥':'♡'}</button>
    <img src="vorschau/${p.s}-cover.png" alt="Cover von ${esc(p.t)}" loading="lazy">
    <span class="cat-l">${esc(CATS[p.c]||p.c)}${p.p?' · '+p.p+' Seiten':''}</span><h3>${esc(p.t)}</h3><p>${esc(p.d)}</p>
    <div class="acts"><button class="btn" data-open="${p.s}">${p.price>0?'Bald verfügbar':'Kostenlos holen'}</button></div></article>`).join('');
  $('#empty').hidden=list.length>0;
}
function cats(){
  const all=['',...Object.keys(CATS).filter(k=>items.some(p=>p.c===k))];
  $('#cats').innerHTML=all.map(k=>`<button class="cat" data-cat="${k}" aria-pressed="${k===cat}">${k?CATS[k]:'Alle'}</button>`).join('');
}
function openDlg(s){
  cur=items.find(p=>p.s===s);if(!cur||cur.price>0)return;
  $('#di').src=`vorschau/${s}-cover.png`;$('#di').alt='Cover von '+cur.t;
  $('#dc').textContent=CATS[cur.c]||'';$('#dt').textContent=cur.t;$('#dd').textContent=cur.d;
  $('#em').value='';$('#co').checked=false;$('#co').disabled=true;$('#msg').textContent='';$('#msg').className='msg';$('#go').disabled=false;
  $('#dlg').showModal();
}
async function getLink(){
  const email=$('#em').value.trim();
  if(!CFG.SUPABASE_URL)return{url:`produkte/${cur.s}.pdf`};
  const r=await fetch(`${CFG.SUPABASE_URL}/functions/v1/shop-create-link`,{method:'POST',
    headers:{'Content-Type':'application/json',apikey:CFG.SUPABASE_ANON_KEY,Authorization:'Bearer '+CFG.SUPABASE_ANON_KEY},
    body:JSON.stringify({slug:cur.s,email:email||undefined,consent:email?$('#co').checked:undefined})});
  const j=await r.json().catch(()=>({}));
  if(!r.ok)throw new Error(j.error||'Etwas ist schiefgelaufen. Bitte versuche es erneut.');
  return j;
}
document.addEventListener('click',e=>{
  const t=e.target.closest('button');if(!t)return;
  if(t.dataset.open)openDlg(t.dataset.open);
  if(t.dataset.cat!==undefined){cat=t.dataset.cat;cats();render()}
  if(t.dataset.fav){const s=t.dataset.fav;favs.has(s)?favs.delete(s):favs.add(s);saveFavs();render();toast(favs.has(s)?'Zur Merkliste hinzugefügt':'Von der Merkliste entfernt')}
});
$('#q').addEventListener('input',render);
$('#favOnly').addEventListener('click',e=>{favOnly=!favOnly;e.currentTarget.setAttribute('aria-pressed',favOnly);render()});
$('#x').addEventListener('click',()=>$('#dlg').close());
$('#em').addEventListener('input',()=>{const has=!!$('#em').value.trim();$('#co').disabled=!has;if(!has)$('#co').checked=false});
$('#theme').addEventListener('click',()=>{const n=document.documentElement.dataset.theme==='dark'?'light':'dark';document.documentElement.dataset.theme=n;try{localStorage.setItem('theme',n)}catch(e){}});
$('#f').addEventListener('submit',async e=>{
  e.preventDefault();const m=$('#msg');m.className='msg';
  const email=$('#em').value.trim();
  if(email&&!$('#co').checked){m.textContent='Bitte stimme der Speicherung zu oder lass das E-Mail-Feld leer.';m.className='msg err';return}
  $('#go').disabled=true;m.textContent='Einmal-Link wird erstellt …';
  try{
    const j=await getLink();
    m.textContent='Dein Download startet. '+(j.code?`Dein Löschcode: ${j.code} (bitte notieren). `:'')+(j.expires_at?'Der Link ist 30 Minuten gültig.':'');
    location.href=j.url;
  }catch(err){m.textContent=err.message;m.className='msg err';$('#go').disabled=false}
});
load().then(d=>{items=d;cats();render()});
})();
