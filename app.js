const $=s=>document.querySelector(s), YN=['','oui','non'];
const F={'Identité':[['titre','Titre'],['marque','Marque'],['pieces','Nombre de pièces','number'],['code','Code-barres']],
'Achat':[['occasion','Occasion',['non','oui']],['prix','Prix payé (€)','number']],
'Technique et illustration':[['poster','Poster inclus',YN],['dos','Couleur du dos des pièces'],['origine','Origine du visuel',['Inconnu',"Illustration d'auteur",'IA','Autre']],['artiste','Illustrateur / artiste']],
'Suivi':[['statut','Statut',[['attente','En attente'],['encours','En cours'],['fait','Fait']]],['date','Date (facultative)','date'],['decision','Après montage',['','garder','me débarrasser']],['cession','Comment le céder',['','don','vente','échange']]],
'Ressenti':[['plaisir','Plaisir',['','1','2','3','4','5']],['difficulte','Difficulté',['','1','2','3','4','5']],['poussiere','Poussière',['','non','peu','oui']],['emboitement','Emboîtement',['','mauvais','moyen','bon','excellent']],['faux','Faux amis',['','non','quelques-uns','oui']],['etat','État des pièces',['','complet','pièce manquante']],['prete','Prêté à']]};
const KEYS=['id',...Object.values(F).flat().map(x=>x[0]),'image'];
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
let db,items=[],cur={},tab='attente',stream;

$('#fields').innerHTML=Object.entries(F).map(([g,l])=>`<fieldset><legend>${g}</legend>${l.map(([k,n,t])=>`<label>${n}${Array.isArray(t)?`<select name="${k}">${t.map(o=>{const [v,x]=[].concat(o,o);return `<option value="${esc(v)}">${esc(x||'—')}</option>`}).join('')}</select>`:`<input name="${k}" type="${t||'text'}" ${t=='number'?'min="0" step="any"':''} ${k=='artiste'?'list="artists"':''}>`}</label>`).join('')}</fieldset>`).join('');

const store=m=>db.transaction('p',m).objectStore('p');
const done=r=>new Promise((ok,ko)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>ko(r.error)});
async function load(){items=await done(store('readonly').getAll());render()}
const open=indexedDB.open('puzzles',1);
open.onupgradeneeded=()=>open.result.createObjectStore('p',{keyPath:'id'});
open.onsuccess=()=>{db=open.result;load();navigator.storage?.persist?.()};

function render(){
 const q=$('#q').value.toLowerCase(),s=$('#fs').value,p=$('#fp').value,o=$('#fo').value,r=$('#fr').value,a=$('#fa').value.toLowerCase();
 const l=items.filter(x=>{const [min,max]=p.split('-');return (!s||x.statut==s)&&(!p||(+x.pieces>=+min&&+x.pieces<=+max))&&(!o||x.occasion==o)&&(!r||x.origine==r)&&(!a||(x.artiste||'').toLowerCase().includes(a))&&(!$('#fc').checked||x.decision=='me débarrasser')&&(!q||[x.titre,x.marque,x.artiste,x.code].join(' ').toLowerCase().includes(q))});
 $('#count').textContent=`${l.length} affiché(s) sur ${items.length}`;
 $('#list').innerHTML=l.map(x=>`<button class="card" data-id="${esc(x.id)}">${x.image?`<img src="${esc(x.image)}" alt="">`:'<span class="ph"></span>'}<span><h3>${esc(x.titre||'Sans titre')}</h3><small>${esc(x.marque)}</small><small>${x.pieces?esc(x.pieces)+' pièces':''}</small><small>${esc(x.decision=='me débarrasser'?'À céder '+(x.cession?'('+x.cession+')':''):x.prete?'Prêté à '+x.prete:'')}</small></span></button>`).join('')||'<p>Aucun puzzle ici. Touchez « Ajouter » ou élargissez les filtres.</p>';
 $('#artists').innerHTML=[...new Set(items.map(x=>x.artiste).filter(Boolean))].map(v=>`<option value="${esc(v)}">`).join('');
}
['q','fs','fp','fo','fr','fa','fc'].forEach(i=>$('#'+i).oninput=render);
document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>{
 tab=b.dataset.t;document.querySelectorAll('nav button').forEach(x=>x.classList.toggle('on',x==b));
 $('#fs').value=tab=='ceder'?'':tab;$('#fc').checked=tab=='ceder';render()});

function edit(x){
 stop();$('#scan').close();cur={...x};$('#f').reset();
 for(const e of $('#f').elements) if(e.name&&cur[e.name]!=null) e.value=cur[e.name];
 $('#prev').hidden=!cur.image;$('#prev').src=cur.image||'';
 $('#del').hidden=!items.some(i=>i.id==cur.id);$('#sheet').showModal();
}
const blank=code=>({id:crypto.randomUUID(),code,statut:tab=='ceder'?'attente':tab});
$('#list').onclick=e=>{const c=e.target.closest('.card');if(c)edit(items.find(x=>x.id==c.dataset.id))};
$('#add').onclick=()=>{$('#code').value='';$('#msg').textContent='';$('#scan').showModal()};
$('#manual').onclick=()=>edit(blank($('#code').value.trim()));

function stop(){stream?.getTracks().forEach(t=>t.stop());stream=null;$('#vid').hidden=true}
$('#scan').onclose=stop;
$('#go').onclick=async()=>{
 stop();
 if(!('BarcodeDetector' in window)){$('#msg').textContent='Ce navigateur ne sait pas scanner. Utilisez Chrome, tapez le code ou saisissez manuellement.';return}
 try{
  const s=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment'}});
  if(!$('#scan').open){s.getTracks().forEach(t=>t.stop());return}
  stream=s;const v=$('#vid');v.srcObject=s;v.hidden=false;await v.play();
  $('#msg').textContent='Placez le code-barres face à la caméra.';
  const d=new BarcodeDetector({formats:['ean_13','ean_8','upc_a','upc_e']});
  while(stream==s){const [c]=await d.detect(v);if(c){$('#code').value=c.rawValue;stop();lookup();return}await new Promise(r=>setTimeout(r,250))}
 }catch{stop();$('#msg').textContent='Caméra indisponible. Tapez le code ou saisissez manuellement.'}
};
async function lookup(){
 const code=$('#code').value.trim();if(!code)return;
 const known=items.find(x=>x.code==code);
 if(known&&confirm('Ce code est déjà dans votre collection. Ouvrir la fiche existante ?'))return edit(known);
 $('#msg').textContent='Recherche en ligne… vous pouvez saisir manuellement sans attendre.';
 try{
  const r=await fetch(`https://world.openproductsfacts.org/api/v2/product/${encodeURIComponent(code)}.json`,{signal:AbortSignal.timeout(7000)});
  const p=(await r.json()).product;
  if(!$('#scan').open||$('#code').value.trim()!=code)return;
  if(!p?.product_name)throw 0;
  const m=`${p.product_name} ${p.quantity||''}`.match(/(\d[\d ]{1,5})\s*(pi[eè]ces|pcs|teile|pieces)/i);
  edit({...blank(code),titre:p.product_name,marque:p.brands,pieces:m?+m[1].replace(/ /g,''):'',image:p.image_url});
 }catch{if($('#scan').open)$('#msg').textContent='Code introuvable ou pas de réseau. Touchez « Saisir manuellement » : le numéro sera conservé.'}
}
$('#find').onclick=lookup;
$('#web').onclick=()=>window.open('https://www.google.com/search?q='+encodeURIComponent('puzzle '+$('#f').elements.code.value),'_blank');

$('#photo').onchange=async e=>{
 const file=e.target.files[0];if(!file)return;
 const b=await createImageBitmap(file),k=Math.min(1,900/Math.max(b.width,b.height)),c=document.createElement('canvas');
 c.width=b.width*k;c.height=b.height*k;c.getContext('2d').drawImage(b,0,0,c.width,c.height);
 cur.image=c.toDataURL('image/jpeg',.75);$('#prev').src=cur.image;$('#prev').hidden=false;
};
$('#f').onsubmit=async e=>{
 e.preventDefault();Object.assign(cur,Object.fromEntries(new FormData(e.target)));
 try{await done(store('readwrite').put(cur));$('#sheet').close();load()}catch{alert("Enregistrement impossible : vérifiez l'espace libre du téléphone.")}
};
$('#cancel').onclick=()=>$('#sheet').close();
$('#del').onclick=async()=>{if(confirm('Supprimer définitivement ce puzzle ?')){await done(store('readwrite').delete(cur.id));$('#sheet').close();load()}};

function save(text,ext,type){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type}));a.download=`puzzles-${new Date().toISOString().slice(0,10)}.${ext}`;a.click()}
$('#json').onclick=()=>save(JSON.stringify(items),'json','application/json');
$('#csv').onclick=()=>{const cols=KEYS.filter(k=>k!='image');
 const cell=v=>{v=String(v??'');if(/^[=+\-@]/.test(v))v="'"+v;return `"${v.replace(/"/g,'""')}"`};
 save('\ufeff'+[cols,...items.map(x=>cols.map(k=>x[k]))].map(r=>r.map(cell).join(';')).join('\n'),'csv','text/csv')};
$('#imp').onchange=async e=>{
 try{const d=JSON.parse(await e.target.files[0].text()).filter(x=>x&&x.id);
  if(!confirm(`Importer ${d.length} puzzle(s) ? Les fiches identiques seront remplacées.`))return;
  const s=store('readwrite');d.forEach(x=>s.put(x));s.transaction.oncomplete=load;
 }catch{alert("Ce fichier n'est pas une sauvegarde JSON valide.")}
 e.target.value='';
};
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js');
