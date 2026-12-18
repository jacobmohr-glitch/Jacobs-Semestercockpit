/* Mac-App: liest den Obsidian-Vault direkt und rechnet den Export selbst */
(async()=>{
const VAULT='~/Library/Mobile Documents/iCloud~md~obsidian/Documents/Charite';
const bar=document.getElementById('ck-bar'),btn=document.getElementById('ck-refresh'),msg=document.getElementById('ck-msg');
const say=t=>{msg.textContent=t;const i=document.querySelector('.ck-isl.on.mini.busy .tx');if(i)i.textContent=t};
const SNAP=window.CK_SNAPSHOT;
const parse=s=>d3.csvParse(s);
ckSetData({v:parse(SNAP.v),f:parse(SNAP.f),h:parse(SNAP.h),l:parse(SNAP.l),s:parse(SNAP.s),q:parse(SNAP.q||'erkrankung\n')});
let desktop=null;try{desktop=await claude.use('desktop')}catch(e){}
if(!desktop?.fs){
  bar.classList.add('web');say('Gespeicherter Stand. Live-Daten gibt es nur in der installierten Mac-App.');
  const st=await desktop?.install?.state?.().catch(()=>'unavailable');
  if(st==='available'||(st==='installed'&&desktop.install.open)){btn.hidden=false;btn.textContent=st==='installed'?'Mac-App öffnen':'Als Mac-App installieren';
    btn.onclick=()=>desktop.install[st==='installed'?'open':'request']().then(r=>{if(r==='installed')say('Installiert. Öffne „Semester-Cockpit“ jetzt über deine Programme oder das Dock.')}).catch(e=>say('Ging nicht: '+e.message))}
  else btn.hidden=true;
  return}
/* --- in der App --- */
desktop.app.dock.setIcon(icon()).catch(()=>{});
desktop.window.setOptions({titleBarStyle:'hiddenInset',dragHeight:12,backgroundColor:'#000000',width:1320,height:920,minWidth:760,minHeight:600}).catch(()=>{});
document.documentElement.classList.add('in-app');
const fs=desktop.fs;
const csv=(rows,F)=>[F.join(',')].concat(rows.map(r=>F.map(k=>{const v=r[k]==null?'':String(r[k]);return /[",\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v}).join(','))).join('\n')+'\n';
const F=['id','modul','woche','semesterwoche','titel','rang','relevanz','status','erklaert','fehler','anki_gelernt','anki_trefferquote','tellme_geklickt','tellme_sicher','altfragen_sicher','termin','notiz','schnitt_gesamt','schnitt_s23'];
async function exportVault(){
  const rows=[];const mods=(await fs.readdir(VAULT)).filter(e=>e.isDirectory&&/^M[12]\d$/.test(e.name)).map(e=>e.name).sort();
  for(const m of mods){const files=(await fs.readdir(VAULT+'/'+m)).filter(e=>e.isFile&&/^M.*-.*\.md$/.test(e.name)).map(e=>e.name).sort();
    const texts=await Promise.all(files.map(f=>fs.readFile(VAULT+'/'+m+'/'+f,'utf8').catch(()=>'')));
    texts.forEach((t,i)=>{const mm=t.match(/^---\n([\s\S]*?)\n---/);if(!mm)return;const fm={};
      mm[1].split('\n').forEach(l=>{if(l.includes(':')&&!l.startsWith(' ')){const k=l.slice(0,l.indexOf(':')).trim();fm[k]=l.slice(l.indexOf(':')+1).trim().replace(/^"|"$/g,'')}});
      if(!fm.id||!(fm.tags||'').includes('veranstaltung'))return;const r={};F.forEach(k=>r[k]=fm[k]||'');r.erklaert=fm.erklaert==='true'?'1':'0';r.notiz=files[i].replace(/\.md$/,'');rows.push(r)})}
  /* Querschnitt: 41 Katalog-Erkrankungen + Gewicht aus Q Ranking */
  const QF=['erkrankung','modul','status','erklaert','anki_gelernt','tellme_sicher','summe','familien','rang','faecher','notiz'];const rk={};
  const rkt=await fs.readFile(VAULT+'/Querschnitt/Q Ranking.md','utf8').catch(()=>'');
  rkt.split('\n').forEach(l=>{const m=l.match(/^\|\s*(\d+)\s*\|\s*\[\[(Q [^\]|\\]+)/);if(!m)return;const c=l.trim().replace(/^\||\|$/g,'').split('|').map(x=>x.trim());const o=c.length>7?1:0;rk[m[2]]={rang:m[1],familien:c[3+o],summe:c[4+o],faecher:c[6+o]||''}});
  const qrows=[];const qfiles=(await fs.readdir(VAULT+'/Querschnitt').catch(()=>[])).filter(e=>e.isFile&&/^Q .*\.md$/.test(e.name)).map(e=>e.name).sort();
  const qtexts=await Promise.all(qfiles.map(f=>fs.readFile(VAULT+'/Querschnitt/'+f,'utf8').catch(()=>'')));
  qtexts.forEach((t,i)=>{const mm=t.match(/^---\n([\s\S]*?)\n---/);if(!mm)return;const fm={};mm[1].split('\n').forEach(l=>{if(l.includes(':')&&!l.startsWith(' ')){const k=l.slice(0,l.indexOf(':')).trim();fm[k]=l.slice(l.indexOf(':')+1).trim().replace(/^"|"$/g,'')}});
    if(!fm.erkrankung)return;const n=qfiles[i].replace(/\.md$/,'');const r={};QF.forEach(k=>r[k]=fm[k]||'');r.erklaert=fm.erklaert==='true'?'1':'0';r.notiz=n;['rang','familien','summe','faecher'].forEach(k=>r[k]=(rk[n]||{})[k]||'');qrows.push(r)});
  const fr=[];const fl=await fs.readFile(VAULT+'/Fehlerliste/Fehlerliste.md','utf8').catch(()=>'');
  fl.split('\n').forEach(l=>{if(l.startsWith('| 20')){const c=l.trim().replace(/^\||\|$/g,'').split('|').map(x=>x.trim());const idm=(c[1]||'').match(/\[\[(M\d\d-[^ \]]+)/);fr.push({datum:c[0],id:idm?idm[1]:'',thema:c[2]||'',n:c[3]||'',status:c[c.length-1]})}});
  /* Noten-Schätzung wie im Cockpit */
  const IST=window.ckIst(rows,qrows);const Lm=IST.Lm,Lq=IST.Lq,Lw=IST.Lw,pz=(.35+.6*Math.min(100,Lw)/100)*100,note=pz>=90?1:pz>=80?2:pz>=70?3:pz>=60?4:5;
  const n=new Date(),heute=`${n.getFullYear()}-${String(n.getMonth()+1).padStart(2,'0')}-${String(n.getDate()).padStart(2,'0')}`;
  const vp=VAULT+'/Cockpit/verlauf.csv';const old=d3.csvParse(await fs.readFile(vp,'utf8').catch(()=>'datum\n'));
  const hist=old.filter(r=>r.datum&&r.datum!==heute).concat([{datum:heute,lernstand:Lm.toFixed(1),lernstand_gewichtet:Lw.toFixed(1),punkte:(pz*1.2).toFixed(1),prozent:pz.toFixed(1),note,qs:Lq.toFixed(1),basis:'gehabt'}]).sort((a,b)=>a.datum.localeCompare(b.datum));
  await fs.mkdir(VAULT+'/Cockpit',{recursive:true});
  await fs.writeFile(VAULT+'/Cockpit/veranstaltungen.csv',csv(rows,F),'utf8');
  await fs.writeFile(VAULT+'/Cockpit/fehler.csv',csv(fr,['datum','id','thema','n','status']),'utf8');
  await fs.writeFile(vp,csv(hist,['datum','lernstand','lernstand_gewichtet','punkte','prozent','note','qs','basis']),'utf8');
  await fs.writeFile(VAULT+'/Cockpit/querschnitt.csv',csv(qrows,QF),'utf8');
  await fs.writeFile(VAULT+'/Cockpit/.stand',heute,'utf8');
  return {v:rows,f:fr,h:hist,q:qrows}}
const btnAll=document.getElementById('ck-all');
/* HOME erst beim ersten Klick holen: ein Rechte-Dialog beim Laden blockierte sonst die Knöpfe */
let HOME=null,ABS_VAULT=null,CACHE=null;
const ensureHome=async()=>{if(HOME)return HOME;HOME=await desktop.os.homedir().catch(()=>null);if(HOME){ABS_VAULT=HOME+'/Library/Mobile Documents/iCloud~md~obsidian/Documents/Charite';CACHE=HOME+'/Library/Caches/semester-cockpit'}return HOME};
const PATHS='export PATH=/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin:$HOME/.local/bin; ';
const sh=(cmd,t=60000)=>desktop.childProcess.exec(PATHS+cmd,{timeout:t});
const q=x=>"'"+String(x).replace(/'/g,"'\\''")+"'";
/* --- Heute in Anki: Kopie der Anki-Sammlung lesen (geht auch bei offenem Anki) --- */
async function ankiHeute(){
  if(!HOME)return null;const base=HOME+'/Library/Application Support/Anki2';
  const prof=[];for(const e of await fs.readdir(base).catch(()=>[])){if(!e.isDirectory)continue;const p=base+'/'+e.name+'/collection.anki2';if(await fs.exists(p).catch(()=>false)){const st=await fs.stat(p);prof.push([st.mtimeMs,p])}}
  if(!prof.length)return null;prof.sort((a,b)=>b[0]-a[0]);const col=prof[0][1];
  await fs.mkdir(CACHE,{recursive:true});const db=CACHE+'/c.db';
  await sh(`cp ${q(col)} ${q(db)} && (if [ -f ${q(col+'-wal')} ]; then cp ${q(col+'-wal')} ${q(db+'-wal')}; else rm -f ${q(db+'-wal')}; fi)`);
  const n=new Date(),d=new Date(n.getFullYear(),n.getMonth(),n.getDate(),4);if(n<d)d.setDate(d.getDate()-1);
  const r1=await sh(`sqlite3 -json ${q(db)} ${q('select c.did as did, count(*) as wdh, count(distinct r.cid) as karten from revlog r join cards c on c.id=r.cid where r.id>='+d.getTime()+' and r.type<4 group by c.did')}`);
  if(r1.code!==0)throw new Error('Anki-Sammlung nicht lesbar: '+(r1.stderr||'').slice(0,120));
  const rows=r1.stdout.trim()?JSON.parse(r1.stdout):[];const names={};
  const r2=await sh(`sqlite3 -json ${q(db)} ${q('select id,name from decks')}`);
  if(r2.code===0&&r2.stdout.trim())JSON.parse(r2.stdout).forEach(x=>names[x.id]=x.name);
  else{const r3=await sh(`sqlite3 ${q(db)} ${q('select decks from col')}`);try{const j=JSON.parse(r3.stdout);for(const k in j)names[k]=j[k].name}catch(e){}}
  return rows.map(r=>({deck:String(names[r.did]||'Deck '+r.did).replace(/\x1f/g,'::'),karten:r.karten,wdh:r.wdh}))}
let busy=false,last=0,prevV=null,prevF=null,prevK=null,prevQ=null;
const setBusy=(on,which,quiet)=>{busy=on;btn.disabled=btnAll.disabled=on;bar.classList.toggle('busy',on);btn.classList.toggle('run',on&&which===btn);btnAll.classList.toggle('run',on&&which===btnAll);if(on&&!quiet)island('mini',{kind:'busy',text:msg.textContent||'Aktualisiere …'})};
const LBL=new Map([[btn,btn.textContent],[btnAll,btnAll.textContent]]);let flashT=0;
const runLbl=w=>{w.textContent=w===btn?'Lese Vault …':'Läuft …'};
const flash=(w,kind)=>{clearTimeout(flashT);[btn,btnAll].forEach(b=>{b.classList.remove('r-ok','r-warn','r-err');b.textContent=LBL.get(b)});
  bar.classList.remove('d-ok','d-warn','d-err');void bar.offsetWidth;bar.classList.add('d-'+kind);
  w.classList.add('r-'+kind);w.textContent=kind==='ok'?'✓ Aktualisiert':kind==='warn'?'! Teilweise':'✕ Fehlgeschlagen';
  flashT=setTimeout(()=>{w.classList.remove('r-'+kind);w.textContent=LBL.get(w);bar.classList.remove('d-'+kind)},2800)};
/* --- Rückmeldung (Mitteilung oben rechts) --- */
const hhmm=()=>new Date().toLocaleTimeString('de-DE',{hour:'2-digit',minute:'2-digit'});
const de1=x=>(Math.round(x*10)/10).toLocaleString('de-DE');
let toastT=null;
/* Dynamic Island oben in der Mitte (ersetzt die Mitteilung oben rechts) */
const isl=document.createElement('div');isl.className='ck-isl';isl.setAttribute('role','status');isl.setAttribute('aria-live','polite');document.body.append(isl);
const islRow=(ic,txt)=>{const r=document.createElement('div');r.className='row';const i=document.createElement('span');i.className='ii';if(ic==='spin'){i.className='ii sp'}else i.textContent=ic;const t=document.createElement('span');t.className='tx';t.textContent=txt;r.append(i,t);return r};
function island(mode,{kind='ok',title='',lines=[],steps=[],text='',ms=0,onClick=null}={}){clearTimeout(toastT);isl.className='ck-isl on '+mode+' '+kind+(onClick?' act':'');isl.replaceChildren();isl._cb=onClick;
  if(mode==='mini'){isl.append(islRow(kind==='busy'?'spin':kind==='ok'?'✓':kind==='warn'?'!':'✕',text))}
  else{const hd=islRow(kind==='ok'?'✓':kind==='warn'?'!':'✕',title);const tm=document.createElement('time');tm.textContent=hhmm();hd.append(tm);isl.append(hd);const bd=document.createElement('div');bd.className='bd';
    if(steps.length){const ul=document.createElement('ul');ul.className='st';steps.forEach(([ok,tx])=>{const li=document.createElement('li');li.className=ok===true?'y':ok===false?'n':'s';li.textContent=tx;ul.append(li)});bd.append(ul)}
    if(lines.length){const ul=document.createElement('ul');ul.className='ch';lines.forEach(tx=>{const li=document.createElement('li');li.textContent=tx;ul.append(li)});bd.append(ul)}isl.append(bd)}
  if(ms)toastT=setTimeout(()=>{if(mode==='big'&&kind==='ok'){island('mini',{kind:'ok',text:title,ms:2200})}else isl.classList.remove('on')},ms)}
isl.addEventListener('click',()=>{if(isl._cb){const f=isl._cb;isl._cb=null;clearTimeout(toastT);isl.classList.remove('on');f();return}if(isl.classList.contains('big'))isl.classList.remove('on')});
{const st=document.createElement('style');st.textContent='.ck-isl.act{cursor:pointer}.ck-isl.act .tx{text-decoration:none}.ck-isl.act:hover{transform:translateX(-50%) scale(1.04)}';document.head.append(st)}
window.ckIsland=island;
function toast(kind,title,lines,steps){island('big',{kind,title,lines:lines||[],steps:steps||[],ms:kind==='ok'?7000:0})}
const LS=r=>window.ckLs?window.ckLs(r):0;
const CKB=()=>{let b='Cockpit';try{b=(JSON.parse(localStorage.getItem('ck-settings')||'{}')||{}).ordner||'Cockpit'}catch(e){}b=String(b).replace(/\\/g,'/').split('/').filter(x=>x&&x!=='.'&&x!=='..').join('/');return b||'Cockpit'};
function gradeOf(rows,qr){const nb=x=>{const n=parseFloat(x);return isNaN(n)?0:n};const Lm=rows.length?d3.mean(rows,LS):0;let tot=0;
  ['M17','M18','M19','M20'].forEach(m=>{const a=rows.filter(r=>r.modul===m);const w=a.map(r=>(nb(r.schnitt_gesamt)+nb(r.schnitt_s23))/2);const S=d3.sum(w)||1;a.forEach((r,i)=>tot+=20*w[i]/S*LS(r))});
  const Lq=window.ckQs?window.ckQs(qr,Lm):Lm;const Lw=(tot+40*Lq)/120,pz=(.35+.6*Math.min(100,Lw)/100)*100;return {Lm,Lq,Lw,pz,note:pz>=90?1:pz>=80?2:pz>=70?3:pz>=60?4:5}}
function changes(v,f,k,q){const out=[];if(!prevV){return out}
  const g0=gradeOf(prevV,prevQ),g1=gradeOf(v,q);const old={};prevV.forEach(r=>old[r.id]=r);
  const keys=['anki_gelernt','anki_trefferquote','tellme_sicher','altfragen_sicher','erklaert','status','fehler'];
  const ch=v.filter(r=>{const o=old[r.id];return !o||keys.some(x=>(o[x]||'')!==(r[x]||''))});
  const st=v.filter(r=>old[r.id]&&old[r.id].status!==r.status);
  if(Math.abs(g1.Lw-g0.Lw)>=.05)out.push(`Lernstand (gewichtet) ${de1(g0.Lw)} → ${de1(g1.Lw)} (${g1.Lw>g0.Lw?'+':''}${de1(g1.Lw-g0.Lw)})`);
  if(Math.abs(g1.Lq-g0.Lq)>=.05)out.push(`Querschnitt-Lernstand ${de1(g0.Lq)} → ${de1(g1.Lq)}`);
  if(Math.abs(g1.pz-g0.pz)>=.05)out.push(`Notenschätzung ${de1(g0.pz)} % → ${de1(g1.pz)} %`+(g1.note!==g0.note?` · Note ${g0.note} → ${g1.note}`:''));
  if(ch.length)out.push(`${ch.length} Veranstaltung${ch.length>1?'en':''} mit neuem Stand: `+ch.slice(0,4).map(r=>r.id).join(', ')+(ch.length>4?' …':''));
  st.slice(0,3).forEach(r=>out.push(`${r.id}: ${old[r.id].status} → ${r.status}`));
  const fo=prevF?prevF.filter(r=>!/sitzt|erledigt/.test(r.status||'')).length:null,fn=f.filter(r=>!/sitzt|erledigt/.test(r.status||'')).length;if(fo!==null&&fo!==fn)out.push(`Offene Fehler ${fo} → ${fn}`);
  if(k){const s=d3.sum(k,r=>+r.karten),s0=prevK?d3.sum(prevK,r=>+r.karten):null;if(s0!==null&&s!==s0)out.push(`Heute in Anki: ${s0} → ${s} Karten`)}
  if(!out.length)out.push('Keine Änderungen seit dem letzten Lesen – alles ist auf dem neuesten Stand.');
  return out}

/* --- Vault-Spiegel: macOS lässt python3 (Kindprozess) nicht in iCloud Drive (EPERM).
   Darum: Notizen per App-Dateizugriff in den Cache spiegeln, Skript dort laufen lassen, Änderungen zurückschreiben. --- */
async function withMirror(run){const T=CACHE+'/home',M=T+'/mnt/Charite',orig=new Map();
  await sh(`rm -rf ${q(M)} && mkdir -p ${q(M)} ${q(T+'/mnt')} && ln -sfn ${q(HOME+'/AnkiExport')} ${q(T+'/mnt/AnkiExport')}`);
  const cp=async r=>{const t=await fs.readFile(VAULT+'/'+r,'utf8');orig.set(r,t);await fs.writeFile(M+'/'+r,t,'utf8')};
  async function walk(rel,dep){const ents=await fs.readdir(VAULT+(rel?'/'+rel:'')).catch(()=>[]);if(rel)await fs.mkdir(M+'/'+rel,{recursive:true});const jobs=[];
    for(const e of ents){const r=(rel?rel+'/':'')+e.name;
      if(e.isDirectory){if(e.name==='.obsidian'&&!rel){await fs.mkdir(M+'/'+r,{recursive:true});for(const f of await fs.readdir(VAULT+'/'+r).catch(()=>[]))if(f.isFile&&/^claude_.*\.(json|py)$/.test(f.name))jobs.push(cp(r+'/'+f.name));continue}
        if(e.name.startsWith('.')||dep>5)continue;await walk(r,dep+1)}
      else if(e.isFile&&/\.(md|json|csv)$/i.test(e.name))jobs.push(cp(r))}
    for(let i=0;i<jobs.length;i+=40)await Promise.all(jobs.slice(i,i+40))}
  await walk('',0);await sh(`touch ${q(T+'/.mark')} && sleep 1`);
  const res=await run(T,M);
  const lst=await sh(`cd ${q(M)} && find . -type f \\( -name '*.md' -o -name '*.json' -o -name '*.csv' \\) -newer ${q(T+'/.mark')}`);let n=0;
  for(const l of (lst.stdout||'').split('\n')){const r=l.trim().replace(/^\.\//,'');if(!r)continue;const t=await fs.readFile(M+'/'+r,'utf8').catch(()=>null);if(t==null||orig.get(r)===t)continue;
    const d=r.includes('/')?r.slice(0,r.lastIndexOf('/')):'';if(d)await fs.mkdir(VAULT+'/'+d,{recursive:true}).catch(()=>{});await fs.writeFile(VAULT+'/'+r,t,'utf8');n++}
  res.written=n;return res}
async function loadKB(){try{if(ABS_VAULT)await sh(`cd ${q(ABS_VAULT)} && python3 .obsidian/claude_wissen_export.py`,30000);const t=await fs.readFile(VAULT+'/Cockpit/wissen.json','utf8');if(window.ckSetKB)window.ckSetKB(JSON.parse(t))}catch(e){}}
async function readAll(){await ensureHome();const d=await exportVault();await loadKB();let k=null,kerr='';try{k=await ankiHeute()}catch(e){kerr=e.message}
  const sets={v:d.v,f:d.f,h:d.h,q:d.q,l:parse(SNAP.l),s:parse(SNAP.s)};if(k)sets.k=k;const diff=changes(d.v,d.f,k,d.q);ckSetData(sets);prevV=d.v;prevF=d.f;prevQ=d.q;if(k)prevK=k;return {d,k,kerr,diff}}
const isHid=e=>/ENOTSUP|window is hidden|while the app's window/i.test(String(e&&e.message||e));
const errText=e=>{const m=String(e&&e.message||e);if(isHid(e))return 'Im Vollbild (oder im Hintergrund) kann macOS nicht nach dem Zugriff fragen. Bitte Vollbild verlassen (grüner Knopf oben links oder ⌃⌘F), dann auf „↻ Vault“ klicken, dann klappt es.';return m.startsWith('EPERM')||/permission/i.test(m)?'Kein Zugriff auf den Vault. Klicke auf „↻ Vault“ und erlaube den Zugriff, wenn macOS fragt.':m.startsWith('ENOENT')?'Vault-Ordner nicht gefunden. Ist iCloud Drive auf diesem Mac aktiv und der Obsidian-Ordner geladen?':'Unerwarteter Fehler: '+m};
let pendVis=false;const visible=()=>document.visibilityState==='visible';
async function refresh(silent){if(busy)return;if(silent&&!visible()){pendVis=true;return}setBusy(true,btn,silent);if(!silent)runLbl(btn);say('Lese deinen Vault …');const t0=performance.now();
  try{const {d,k,kerr,diff}=await readAll();last=Date.now();const sec=((performance.now()-t0)/1000).toLocaleString('de-DE',{maximumFractionDigits:1});
    say(`✓ Aktualisiert um ${hhmm()} · ${d.v.length} Veranstaltungen in ${sec} s`);bar.classList.add('fresh');
    if(!silent){const st=[[true,`Vault gelesen: ${d.v.length} Veranstaltungen, ${d.q.length} Querschnitt-Erkrankungen, ${d.f.length} Einträge in der Fehlerliste`],[true,'Cockpit-Dateien im Vault gespeichert (Cockpit/*.csv)'],[k?true:null,k?`Heute in Anki: ${d3.sum(k,r=>+r.karten)} Karten`:'Heute in Anki: '+(kerr||'keine Anki-Sammlung gefunden')]];
      toast('ok','Vault aktualisiert',diff,st);setBusy(false);flash(btn,'ok')}}
  catch(e){if(silent&&isHid(e)){pendVis=true;say('Wartet, bis das Fenster offen ist … Im Vollbild? Erst verlassen (⌃⌘F).');setBusy(false);return}say('Aktualisieren fehlgeschlagen');bar.classList.remove('fresh');toast('err','Vault nicht aktualisiert',[errText(e)]);setBusy(false);flash(btn,'err')}
  finally{setBusy(false)}}
/* --- Alles: Anki-Sync (iPad) + Live-Export + Anki-Abgleich-Skript + Vault --- */
let reqN=0;async function ankiConnect(action,params,t=20000){const f=CACHE+'/req'+(reqN++%8)+'.json';await fs.writeFile(f,JSON.stringify({action,version:6,params:params||{}}),'utf8');
  const r=await sh(`curl -s -m ${Math.round(t/1000)} -X POST http://127.0.0.1:8765 -d @${q(f)}`,t+5000);if(r.code!==0||!r.stdout)throw new Error('ANKI_ZU');const j=JSON.parse(r.stdout);if(j.error)throw new Error(j.error);return j.result}
window.ckAnki=ankiConnect;window.ckRefreshAll=()=>refreshAll();
async function refreshAll(){if(busy)return;setBusy(true,btnAll);runLbl(btnAll);const t0=performance.now();const steps=[];let warn=false;await ensureHome();
  try{await fs.mkdir(CACHE,{recursive:true});
    let live=false;say('1/4 · Anki suchen …');
    try{await ankiConnect('version',{},4000);live=true;steps.push([true,'Anki gefunden'])}catch(e){warn=true;steps.push([false,'Anki war nicht geöffnet: kein Sync mit dem iPad. Abgleich nutzt die letzte Sicherung.'])}
    if(live){say('2/4 · Anki synchronisiert (holt deine iPad-Klicks) …');try{await ankiConnect('sync',{},120000);steps.push([true,'Anki mit AnkiWeb synchronisiert (iPad-Klicks geholt)'])}catch(e){warn=true;steps.push([false,'Sync ging nicht: '+e.message+'. Bist du in Anki angemeldet?'])}
      say('2/4 · Live-Export tell.me und MC 5.FS …');let ex=0;
      for(const [deck,file] of [['Tellme 05.Semester (M17-M20)','live_tellme.apkg'],['MC 5.FS (Stand WiSe25)','live_mc.apkg']]){try{await ankiConnect('exportPackage',{deck,path:HOME+'/AnkiExport/'+file,includeSched:true},180000);ex++}catch(e){warn=true;steps.push([false,deck+': Export ging nicht'])}}
      if(ex===2)steps.push([true,'tell.me- und Altfragen-Deck exportiert'])}
    say('3/4 · Anki-Abgleich ins Vault …');
    let chk=await sh('(xcode-select -p >/dev/null 2>&1 || [ -x /opt/homebrew/bin/python3 ] || [ -x /usr/local/bin/python3 ]) && command -v python3 >/dev/null && echo PY; command -v zstd >/dev/null && echo ZSTD');
    if(/PY/.test(chk.stdout)&&!/ZSTD/.test(chk.stdout)){say('3/4 · Installiere zstd (einmalig, ca. 1 min) …');await sh('command -v brew >/dev/null && brew install zstd 2>&1 | tail -2',300000).catch(()=>{});chk=await sh('command -v python3 >/dev/null && echo PY; command -v zstd >/dev/null && echo ZSTD')}
    if(!/PY/.test(chk.stdout)){warn=true;steps.push([false,'Anki-Abgleich übersprungen: python3 fehlt. Einmal im Terminal „xcode-select --install“ ausführen.'])}
    else if(!/ZSTD/.test(chk.stdout)){warn=true;steps.push([false,'Anki-Abgleich übersprungen: zstd fehlt und ließ sich nicht automatisch installieren (Homebrew fehlt?). Sag Claude Bescheid.'])}
    else{const r=await withMirror(async(T,M)=>{const x=await sh(`cd ${q(HOME+'/AnkiExport')} && UB="$(python3 -m site --user-base 2>/dev/null)" && HOME=${q(T)} PYTHONUSERBASE="$UB" python3 claude_anki_sync.py 2>&1 | tail -5`,300000);await sh(`cd ${q(M)} && python3 .obsidian/claude_wissen_export.py`,60000).catch(()=>{});return x});
      const lastLine=(r.stdout||'').trim().split('\n').pop().slice(0,140);
      if(r.code!==0||/Traceback|Error/.test(r.stdout)){warn=true;steps.push([false,'Anki-Abgleich meldet einen Fehler: '+lastLine])}else steps.push([true,'Anki-Stand in die Notizen geschrieben: '+r.written+' Dateien aktualisiert'+(lastLine?' ('+lastLine+')':'')])}
    say('4/4 · Vault neu lesen …');const {d,k,kerr,diff}=await readAll();last=Date.now();steps.push([true,`Vault neu gelesen: ${d.v.length} Veranstaltungen`]);
    steps.push([k?true:null,k?`Heute in Anki: ${d3.sum(k,r=>+r.karten)} Karten`:'Heute in Anki: '+(kerr||'keine Anki-Sammlung gefunden')]);
    const sec=Math.round((performance.now()-t0)/1000);
    say(`${warn?'⚠ Teilweise':'✓ Alles'} aktualisiert um ${hhmm()} · ${sec} s`);bar.classList.toggle('fresh',!warn);
    toast(warn?'warn':'ok',warn?'Teilweise aktualisiert':'Alles aktualisiert',diff,steps);setBusy(false);flash(btnAll,warn?'warn':'ok')}
  catch(e){say('Aktualisieren fehlgeschlagen');toast('err','Aktualisieren fehlgeschlagen',[errText(e)],steps);setBusy(false);flash(btnAll,'err')}
  finally{setBusy(false)}}
window.ckOpenURL=u=>{if(!/^(obsidian:\/\/|https:\/\/claude\.ai\/|https:\/\/next\.amboss\.com\/de\/search\?|https:\/\/viamedici\.thieme\.de\/suche\?|https:\/\/github\.com\/[\w-]+\/[\w-]+\/issues\/new\?)/.test(u))return;sh(`open ${q(u)}`).then(r=>{if(r&&r.code)island&&island('mini',{kind:'warn',text:'Obsidian ließ sich nicht öffnen',ms:3000})}).catch(()=>{})};
const APP_VER='202612180941',APP_NUM='1.49';
(()=>{const v=APP_VER;const m=/^(\d{4})(\d\d)(\d\d)(\d\d)(\d\d)/.exec(v);const t=m?`${m[3]}.${m[2]}.${m[1]}, ${m[4]}:${m[5]} Uhr`:v;
  const root=document.getElementById('cockpit')||document.querySelector('.ck')||document.body;const f=document.createElement('div');f.className='ck-ver';f.textContent='Semester-Cockpit · Version '+APP_NUM+' vom '+t;
  f.style.cssText='text-align:center;color:#636366;font:12px -apple-system,BlinkMacSystemFont,system-ui,sans-serif;padding:28px 0 36px;letter-spacing:.01em;line-height:1.9';
  const st=document.createElement('style');st.textContent=`.ck-ver .by{display:block;color:#8e8e93}.ck-ver .nm{position:relative;color:inherit;font-weight:inherit;cursor:default}
.ck-ver .nm::after{content:attr(data-t);position:absolute;left:50%;bottom:calc(100% + 10px);transform:translate(-50%,6px) scale(.9);opacity:0;pointer-events:none;white-space:nowrap;background:#2c2c2e;color:#f5f5f7;border-radius:12px;padding:8px 13px;font:500 13px -apple-system,BlinkMacSystemFont,system-ui,sans-serif;box-shadow:0 10px 30px rgba(0,0,0,.5);transition:opacity .25s,transform .35s cubic-bezier(.2,.9,.3,1.3)}
.ck-ver .nm.ema::after{font-size:26px;padding:6px 14px;letter-spacing:4px}
.ck-ver .nm:hover::after{opacity:1;transform:translate(-50%,0) scale(1)}
.ck-ver .nm.ema:hover::after{animation:ckHeart 1.1s ease-in-out .35s infinite}
@keyframes ckHeart{0%,100%{transform:translate(-50%,0) scale(1)}15%{transform:translate(-50%,0) scale(1.15)}30%{transform:translate(-50%,0) scale(1)}45%{transform:translate(-50%,0) scale(1.1)}}`;document.head.append(st);
  const by=document.createElement('span');by.className='by';const nm=(t,c,tip)=>{const e=document.createElement('span');e.className='nm '+c;e.textContent=t;e.dataset.t=tip;return e};
  by.append('von Jacob für ',nm('Ema','ema','❤️ 🇸🇮'),' und ',nm('Jan','jan','Begründer der MC Arena und Bierballlegende 🍺'));
  /* Knopf „Nach Updates suchen“ (1.23): prüft version.json im Repo sofort; Freunde-Kopien setzen window.ckUpdCheck (öffnet das Update-Blatt) */
  const us=document.createElement('style');us.textContent=`.ck-ver .upc{all:unset;display:inline-flex;align-items:center;gap:6px;margin:2px 0 8px;padding:5px 13px;border-radius:14px;background:rgba(120,120,128,.18);color:#aeaeb2;font:600 12px -apple-system,BlinkMacSystemFont,system-ui,sans-serif;cursor:pointer;transition:background .2s,color .2s,transform .15s cubic-bezier(.32,.72,0,1);-webkit-app-region:no-drag;app-region:no-drag}
.ck-ver .upc:hover{background:rgba(120,120,128,.3);color:#f5f5f7}.ck-ver .upc:active{transform:scale(.95)}.ck-ver .upc[disabled]{cursor:default;opacity:.8}
.ck-ver .upc.ok{color:#30d158;background:rgba(48,209,88,.14)}.ck-ver .upc.neu{color:#64d2ff;background:rgba(10,132,255,.18)}.ck-ver .upc.err{color:#ff9f0a;background:rgba(255,159,10,.14)}
.ck-ver .upc i{width:11px;height:11px;border-radius:50%;border:1.5px solid currentColor;border-right-color:transparent;animation:ckUpcSp .8s linear infinite}@keyframes ckUpcSp{to{transform:rotate(360deg)}}`;document.head.append(us);
  const ub=document.createElement('button');ub.type='button';ub.className='upc';ub.textContent='Nach Updates suchen';const ubr=document.createElement('div');ubr.append(ub);
  const URL0='https://raw.githubusercontent.com/jacobmohr-glitch/Jacobs-Semestercockpit/main/version.json';let ubT=0;
  const plain=async()=>{const r=await sh((/^win/i.test(navigator.platform)?'curl.exe':'curl')+' -fsSL -m 8 '+URL0,12000);if(r.code||!r.stdout)throw new Error('offline');const j=JSON.parse(r.stdout);return {neu:!!j.version&&String(j.version)>APP_VER,j}};
  ub.onclick=async ev=>{ev.stopPropagation();if(ub.disabled)return;clearTimeout(ubT);ub.disabled=true;ub.className='upc';ub.replaceChildren(document.createElement('i'),'Suche …');let r;
    try{r=window.ckUpdCheck?await window.ckUpdCheck():await plain()}catch(e){r={err:1}}
    ub.disabled=false;if(r.err){ub.className='upc err';ub.textContent='Keine Verbindung zu GitHub · nochmal versuchen'}
    else if(r.neu){ub.className='upc neu';ub.textContent='⬆ Version '+((r.j&&r.j.name)||'')+' verfügbar'+(window.ckUpdCheck?'':' (im Repo)')}
    else{ub.className='upc ok';ub.textContent='✓ Du hast die neueste Version'}
    ubT=setTimeout(()=>{ub.className='upc';ub.textContent='Nach Updates suchen'},6000)};
  /* Feedback & Vorschläge (1.26): Text → GitHub-Issue im Repo (vorausgefüllt) oder kopieren; kein Server, keine Adresse im Code */
  const fs2=document.createElement('style');fs2.textContent=`.ck-ver .fbw{display:grid;grid-template-rows:0fr;opacity:0;transition:grid-template-rows .55s cubic-bezier(.32,.72,0,1),opacity .35s}.ck-ver .fbw.on{grid-template-rows:1fr;opacity:1}.ck-ver .fbw>div{overflow:hidden}
.ck-ver .fb{width:min(460px,calc(100% - 40px));margin:6px auto 14px;padding:16px;border-radius:18px;background:#1c1c1e;border:.5px solid rgba(255,255,255,.1);text-align:left;line-height:1.45}
.ck-ver .fb b{display:block;color:#f5f5f7;font:600 14px -apple-system,BlinkMacSystemFont,system-ui,sans-serif;margin-bottom:2px}.ck-ver .fb p{margin:0 0 10px;color:#8e8e93;font-size:12px}
.ck-ver .fb textarea{box-sizing:border-box;width:100%;min-height:92px;resize:vertical;border:0;outline:0;border-radius:12px;padding:10px 12px;background:rgba(120,120,128,.16);color:#f5f5f7;font:14px/1.4 -apple-system,BlinkMacSystemFont,system-ui,sans-serif;transition:box-shadow .2s}.ck-ver .fb textarea:focus{box-shadow:0 0 0 3px rgba(10,132,255,.45)}
.ck-ver .fb .r{display:flex;gap:8px;justify-content:flex-end;margin-top:10px}.ck-ver .fb .upc{margin:0}.ck-ver .fb .upc.go{background:#0a84ff;color:#fff}.ck-ver .fb .upc.go:hover{background:#409cff}.ck-ver .fb .upc[disabled]{opacity:.4}
html.ck-light .ck-ver .fb{background:#fff;border-color:rgba(0,0,0,.08)}html.ck-light .ck-ver .fb b{color:#1d1d1f}html.ck-light .ck-ver .fb textarea{background:rgba(120,120,128,.12);color:#1d1d1f}`;document.head.append(fs2);
  const fbb=document.createElement('button');fbb.type='button';fbb.className='upc';fbb.style.marginLeft='8px';fbb.textContent='💬 Feedback & Vorschläge';ubr.append(fbb);
  const fw=document.createElement('div');fw.className='fbw';const fin=document.createElement('div');fw.append(fin);const fb=document.createElement('div');fb.className='fb';fin.append(fb);
  const fh=document.createElement('b');fh.textContent='Feedback & Vorschläge an Jacob';const fp=document.createElement('p');fp.textContent='Was klappt nicht, was wünschst du dir? „Senden“ öffnet GitHub mit deinem Text (kostenloses Konto nötig, dort auf „Create“ klicken). Ohne Konto: Text kopieren und Jacob schicken.';
  const ta=document.createElement('textarea');ta.placeholder='z. B. „Der Anki-Knopf zeigt einen Fehler, wenn …“';const fr=document.createElement('div');fr.className='r';
  const fc=document.createElement('button');fc.type='button';fc.className='upc';fc.textContent='Text kopieren';const fg=document.createElement('button');fg.type='button';fg.className='upc go';fg.textContent='Über GitHub senden';fr.append(fc,fg);fb.append(fh,fp,ta,fr);
  const env=()=>'Version '+APP_NUM+' · '+(/^win/i.test(navigator.platform)?'Windows-App':'Mac-App');const upd=()=>{fc.disabled=fg.disabled=!ta.value.trim()};ta.oninput=upd;upd();
  fbb.onclick=ev=>{ev.stopPropagation();const on=fw.classList.toggle('on');if(on)setTimeout(()=>{ta.focus();fw.scrollIntoView({behavior:'smooth',block:'nearest'})},220)};fb.onclick=ev=>ev.stopPropagation();
  fc.onclick=()=>{try{navigator.clipboard.writeText(ta.value.trim()+'\n\n('+env()+')')}catch(e){}fc.textContent='✓ Kopiert';setTimeout(()=>fc.textContent='Text kopieren',2500)};
  fg.onclick=()=>{const t=ta.value.trim();if(!t)return;const ti='Feedback: '+t.split('\n')[0].slice(0,60);window.ckOpenURL('https://github.com/jacobmohr-glitch/Jacobs-Semestercockpit/issues/new?title='+encodeURIComponent(ti)+'&body='+encodeURIComponent(t+'\n\n---\n'+env()));fg.textContent='✓ GitHub geöffnet';setTimeout(()=>{fg.textContent='Über GitHub senden';ta.value='';upd();fw.classList.remove('on')},2500)};
  f.append(ubr,fw,by);root.append(f)})();
/* --- Einrichtung zum Durchklicken (erster Start, später ⌘,) --- */
const ZSTD_WRAP=site=>`#!/usr/bin/python3
import sys
sys.path.insert(0, ${JSON.stringify(site)})
import zstandard
a=[x for x in sys.argv[1:] if x not in ('-f','-q','-d','--decompress','-c','--stdout')]
if '--version' in sys.argv or '-V' in sys.argv:
    print('zstd (python-zstandard) '+zstandard.__version__); sys.exit(0)
out=None
if '-o' in a:
    i=a.index('-o'); out=a[i+1]; del a[i:i+2]
src=open(a[0],'rb') if a else sys.stdin.buffer
dst=open(out,'wb') if out else sys.stdout.buffer
zstandard.ZstdDecompressor().copy_stream(src,dst)
`;
function wizard(){if(document.querySelector('.ck-wiz'))return;const W=document.createElement('div');W.className='ck-wiz';document.body.append(W);
  const st=document.createElement('style');st.textContent=`.ck-wiz{position:fixed;inset:0;z-index:2000;background:rgba(0,0,0,.6);-webkit-backdrop-filter:blur(24px);backdrop-filter:blur(24px);display:grid;place-items:center;font:15px/1.5 -apple-system,BlinkMacSystemFont,Inter,system-ui,sans-serif;color:#f5f5f7;animation:ckwf .35s ease}
@keyframes ckwf{from{opacity:0}}.ck-wiz .cd{width:min(560px,92vw);background:#1c1c1e;border:.5px solid rgba(255,255,255,.12);border-radius:24px;padding:30px 32px;box-shadow:0 40px 100px rgba(0,0,0,.6)}
.ck-wiz .dots{display:flex;gap:6px;margin-bottom:22px}.ck-wiz .dots i{height:6px;flex:1;border-radius:3px;background:rgba(120,120,128,.3);transition:background .4s}.ck-wiz .dots i.on{background:#0a84ff}
.ck-wiz h2{margin:0 0 8px;font-size:26px;letter-spacing:-.02em}.ck-wiz p{color:#aeaeb2;margin:8px 0}.ck-wiz code{background:rgba(120,120,128,.2);padding:1px 6px;border-radius:6px;font-size:12.5px;word-break:break-all}
.ck-wiz .ac{display:flex;gap:10px;flex-wrap:wrap;margin-top:22px}.ck-wiz button{border:0;border-radius:10px;padding:9px 16px;font:500 14px -apple-system,BlinkMacSystemFont,Inter,system-ui,sans-serif;cursor:pointer;background:rgba(120,120,128,.28);color:#f5f5f7;transition:transform .12s,background .2s}.ck-wiz button:active{transform:scale(.95)}.ck-wiz button.p{background:#0a84ff;color:#fff}.ck-wiz button:disabled{opacity:.45}
.ck-wiz .wl{margin-top:14px;display:grid;gap:7px}.ck-wiz .wl div{display:flex;gap:10px;align-items:flex-start}.ck-wiz .wl b{width:20px;flex:none;text-align:center}.ck-wiz .ok{color:#30d158}.ck-wiz .no{color:#ff9f0a}.ck-wiz .wt{color:#8e8e93}`;W.append(st);
  const cd=document.createElement('div');cd.className='cd';W.append(cd);
  const H=t=>{const e=document.createElement(t.split('.')[0]);if(t.includes('.'))e.className=t.split('.')[1];return e};
  const steps=[s0,sP,s1,s2,s3,s4];let k=0;
  const show=(dir=1)=>{cd.replaceChildren();const d=H('div.dots');steps.forEach((_,i)=>{const x=H('i');if(i<=k)x.className='on';d.append(x)});cd.append(d);steps[k]();cd.animate([{opacity:0,transform:`translateX(${dir*30}px)`},{opacity:1,transform:'none'}],{duration:320,easing:'cubic-bezier(.2,.8,.3,1)'})};
  const txt=(t,h)=>{const e=H(t);e.textContent=h;cd.append(e);return e};
  const acts=()=>{const a=H('div.ac');cd.append(a);return a};
  const B=(a,l,p,f)=>{const b=H('button'+(p?'.p':''));b.textContent=l;b.type='button';b.onclick=f;a.append(b);return b};
  const list=()=>{const c=H('div.wl');cd.append(c);return(ok,t)=>{const r=H('div');const i=H('b');i.className=ok===true?'ok':ok===false?'no':'wt';i.textContent=ok===true?'✓':ok===false?'!':'…';const s=H('span');s.textContent=t;r.append(i,s);c.append(r);return r}};
  const next=()=>{k++;show(1)},prev=()=>{k--;show(-1)};
  function s0(){txt('h2','Willkommen im Semester-Cockpit');txt('p','Zuerst stellst du deinen Stundenplan ein, dann verbinden wir das Cockpit in vier kurzen Schritten mit deinem Obsidian-Vault und deinem Anki. Jeder Knopf erledigt den Schritt direkt, du musst nichts im Terminal tippen.');
    txt('p','Am Anfang steht alles auf 0. Sobald du lernst und auf „Aktualisieren“ drückst, füllen sich Ringe, Landkarte, Notenkurve und Puls.');const a=acts();B(a,'Los geht’s','p',next);B(a,'Später',0,()=>W.remove())}
  function sP(){txt('h2','Dein Stundenplan');txt('p','Alle Termine, Countdowns und Erinnerungen hängen an deinem Stundenplan. Ohne eigenen Export nutzt das Cockpit den Plan von Gruppe 11. Lade deshalb jetzt deinen eigenen: Charité-Stundenplan öffnen → Exportieren → Excel (.xlsx) oder CSV.');
    const L=list();const P=window.ckPlan&&window.ckPlan.get();if(P)L(true,'Eigener Stundenplan vom '+new Date(P.at).toLocaleDateString('de-DE')+': '+P.n+' Termine');
    const fi=H('input');fi.type='file';fi.accept='.xlsx,.csv,.txt';fi.hidden=true;cd.append(fi);const a=acts();
    fi.onchange=async()=>{const f=fi.files&&fi.files[0];if(!f)return;const r=L(null,'Lese '+f.name+' …');try{const o=await window.ckPlan.importFile(f);r.remove();L(true,o.n+' Termine, '+o.ids+' Veranstaltungen erkannt');try{localStorage.setItem('ck-planchk-142','1')}catch(e){}try{window.ckPlanSync&&window.ckPlanSync()}catch(e){}a.replaceChildren();B(a,'Weiter','p',next);B(a,'Zurück',0,prev)}catch(e){r.remove();L(false,'Ging nicht: '+(e&&e.message||e))}};
    if(!window.ckPlan){L(false,'Eigener Stundenplan geht nur in der App.');B(a,'Weiter','p',next);B(a,'Zurück',0,prev);return}
    B(a,P?'Neuen Export laden':'Export laden','p',()=>fi.click());B(a,P?'Passt so':'Ich bin in Gruppe 11',0,()=>{try{if(!P)localStorage.setItem('ck-plan-wahl','g11');localStorage.setItem('ck-planchk-142','1')}catch(e){}try{window.ckPlanSync&&window.ckPlanSync()}catch(e){}next()});B(a,'Zurück',0,prev)}
  function s1(){txt('h2','1 · Zugriff erlauben');txt('p','Das Cockpit liest deine Notizen direkt von der Festplatte und schreibt seine Übersichten in den Ordner „Cockpit“ im Vault. Dafür fragt macOS einmal nach dem Vollzugriff.');
    const L=list();const a=acts();const b=B(a,'Zugriff erlauben','p',async()=>{b.disabled=true;try{const r=await desktop.permissions.request(['full-access']);if(r['full-access']==='granted'){L(true,'Zugriff erteilt');b.remove();B(a,'Weiter','p',next)}else{L(false,'Noch nicht erlaubt ('+r['full-access']+'). Bitte erneut versuchen.');b.disabled=false}}catch(e){L(false,errText(e));b.disabled=false}});B(a,'Zurück',0,prev)}
  async function s2(){txt('h2','2 · Obsidian-Vault');txt('p','Das Cockpit erwartet deinen Vault hier:');const c=H('p');const cc=H('code');cc.textContent=VAULT;c.append(cc);cd.append(c);
    const L=list();const a=acts();const chk=async()=>{const has=await fs.exists(VAULT).catch(()=>false);let n=0;if(has){for(const m of ['M17','M18','M19','M20']){const e=await fs.readdir(VAULT+'/'+m).catch(()=>[]);n+=e.filter(x=>x.isFile&&/^M.*\.md$/.test(x.name)).length}}return{has,n}};
    const run=async()=>{a.replaceChildren();const {has,n}=await chk();
      if(!has){L(false,'Ordner „Charite“ gibt es noch nicht.');B(a,'Ordner anlegen','p',async()=>{await fs.mkdir(VAULT+'/Cockpit',{recursive:true});for(const m of ['M17','M18','M19','M20','Fehlerliste','Erkrankungen','Medikamente','Querschnitt'])await fs.mkdir(VAULT+'/'+m,{recursive:true});L(true,'Ordner angelegt. Jetzt die Vault-Vorlage aus dem Starterpaket hineinkopieren (das macht dein Claude), dann „Erneut prüfen“.');run()})}
      else if(n<100){L(false,`Vault gefunden, aber erst ${n} Veranstaltungs-Notizen (erwartet: 120). Die Vorlage aus dem Starterpaket fehlt noch.`);B(a,'Erneut prüfen','p',run);B(a,'Trotzdem weiter',0,next)}
      else{L(true,`Vault gefunden: ${n} Veranstaltungs-Notizen.`);await fs.mkdir(VAULT+'/Cockpit',{recursive:true});L(true,'Ordner „Cockpit“ bereit.');B(a,'Weiter','p',next)}
      B(a,'Zurück',0,prev)};run()}
  async function s3(){await ensureHome();txt('h2','3 · Anki verbinden');txt('p','Für den Anki-Abgleich braucht das Cockpit den Ordner „AnkiExport“ mit dem Abgleich-Skript, Python 3 und ein kleines Entpack-Werkzeug (zstd). Fehlt etwas, richtet der Knopf es ein.');
    const L=list();const a=acts();const AE=HOME+'/AnkiExport';
    const run=async()=>{a.replaceChildren();const c=await sh(`[ -d ${q(AE)} ] && echo DIR; [ -f ${q(AE+'/claude_anki_sync.py')} ] && echo SYNC; command -v python3 >/dev/null && python3 -c 1 2>/dev/null && echo PY; command -v zstd >/dev/null && echo ZSTD; [ -d ${q(HOME+'/Library/Application Support/Anki2')} ] && echo ANKI`).catch(e=>({stdout:''}));const o=c.stdout||'';
      L(/ANKI/.test(o),/ANKI/.test(o)?'Anki ist installiert':'Anki nicht gefunden: Anki installieren und einmal mit AnkiWeb synchronisieren');
      L(/DIR/.test(o),/DIR/.test(o)?'Ordner AnkiExport vorhanden':'Ordner AnkiExport fehlt');L(/SYNC/.test(o),/SYNC/.test(o)?'Abgleich-Skript vorhanden':'claude_anki_sync.py fehlt noch in AnkiExport (kommt aus dem Starterpaket)');
      L(/PY/.test(o),/PY/.test(o)?'Python 3 vorhanden':'Python 3 fehlt: im Terminal einmal „xcode-select --install“ (macOS fragt selbst nach)');L(/ZSTD/.test(o),/ZSTD/.test(o)?'zstd vorhanden':'zstd fehlt');
      if(!/DIR/.test(o))B(a,'Ordner anlegen','p',async()=>{await fs.mkdir(AE,{recursive:true});L(true,'AnkiExport angelegt');run()});
      if(/PY/.test(o)&&!/ZSTD/.test(o))B(a,'zstd einrichten','p',async e=>{e.target.disabled=true;L(null,'Installiere … (ca. 30 s)');const r=await sh('command -v brew >/dev/null && brew install zstd >/dev/null 2>&1 && echo BREW || python3 -m pip install --user --quiet zstandard 2>&1 | tail -1; python3 -m site --user-site',240000).catch(x=>({stdout:'',stderr:String(x)}));
        if(!/BREW/.test(r.stdout)){const site=(r.stdout||'').trim().split('\n').pop();await fs.mkdir(HOME+'/.local/bin',{recursive:true});await fs.writeFile(HOME+'/.local/bin/zstd',ZSTD_WRAP(site),'utf8');await sh(`chmod +x ${q(HOME+'/.local/bin/zstd')}`)}run()});
      if(/DIR/.test(o)&&/SYNC/.test(o)&&/PY/.test(o)&&/ZSTD/.test(o))B(a,'Weiter','p',next);else{B(a,'Erneut prüfen',0,run);B(a,'Ohne Anki weiter',0,next)}B(a,'Zurück',0,prev)};run()}
  function s4(){txt('h2','4 · Cockpit füllen');txt('p','Jetzt liest das Cockpit deinen Vault zum ersten Mal. Später reicht oben „↻ Vault“ (⌘R) oder „⟳ Alles inkl. Anki“ (⌘⇧R). Vorher in Anki erst das iPad und dann den Mac synchronisieren.');
    txt('p','Tipp: Die Einrichtung öffnest du jederzeit wieder mit ⌘, (Komma).');const a=acts();B(a,'Jetzt aktualisieren','p',async()=>{localStorage.setItem('ck-setup','1');W.animate([{opacity:1},{opacity:0}],{duration:300}).onfinish=()=>W.remove();await refresh()});B(a,'Zurück',0,prev)}
  show()}
window.addEventListener('keydown',e=>{if((e.metaKey||e.ctrlKey)&&e.key===','){e.preventDefault();wizard()}});


/* --- Update-Hinweis: fragt beim Start GitHub nach der neuesten Version --- */
const CK_VERSION='202612180941';const UPD_URL='https://raw.githubusercontent.com/jacobmohr-glitch/Jacobs-Semestercockpit/main/version.json';
const UPD_PROMPT='Bitte aktualisiere mein Semester-Cockpit (Mac-App, Artifact „Semester-Cockpit“). Lade die Dateien index.html, app.js, d3.min.js und shim.js aus dem Ordner mac-app von https://github.com/jacobmohr-glitch/Jacobs-Semestercockpit (Branch main, z. B. über raw.githubusercontent.com/jacobmohr-glitch/Jacobs-Semestercockpit/main/mac-app/…) und veröffentliche sie mit publish_files als neue Version meines bestehenden Artifacts. Nur diese 4 Dateien ersetzen (Modus patch); alle anderen Dateien bleiben unbedingt liegen, vor allem egg1.bin, egg2.bin und ältere Foto-Dateien wie face.webp, prof.webp, face.jpg oder prof.jpg. Meine Daten liegen im Obsidian-Vault und bleiben unverändert. Danach: App mit ⌘Q schließen und neu öffnen.';
const updDate=v=>{const m=/^(\d{4})(\d\d)(\d\d)(\d\d)(\d\d)/.exec(String(v||''));return m?`${m[3]}.${m[2]}.${m[1]}, ${m[4]}:${m[5]} Uhr`:String(v||'')};
function updCss(){if(document.getElementById('ck-upd-css'))return;const st=document.createElement('style');st.id='ck-upd-css';st.textContent=`
button.ck-upd{display:inline-flex!important;align-items:center;gap:7px;margin-left:6px;border:0!important;border-radius:16px!important;padding:6px 12px 6px 10px!important;background:rgba(10,132,255,.18)!important;color:#64d2ff!important;box-shadow:none!important;font:600 12.5px -apple-system,BlinkMacSystemFont,system-ui,sans-serif;cursor:pointer;-webkit-app-region:no-drag;transition:background .2s,transform .15s;animation:ckUpdIn .5s cubic-bezier(.2,.9,.3,1.2)}
button.ck-upd:hover{background:rgba(10,132,255,.3)!important}.ck-upd:active{transform:scale(.95)}
.ck-upd i{width:7px;height:7px;border-radius:50%;background:#0a84ff;box-shadow:0 0 0 0 rgba(10,132,255,.6);animation:ckUpdP 2s infinite}
@keyframes ckUpdP{0%{box-shadow:0 0 0 0 rgba(10,132,255,.55)}70%{box-shadow:0 0 0 7px rgba(10,132,255,0)}100%{box-shadow:0 0 0 0 rgba(10,132,255,0)}}
@keyframes ckUpdIn{from{opacity:0;transform:scale(.8)}to{opacity:1;transform:none}}
.ck-updsh{width:min(520px,100%);padding:28px 28px 24px!important;box-sizing:border-box;font-family:-apple-system,BlinkMacSystemFont,system-ui,sans-serif;color:#f5f5f7}
.ck-updsh .ic{width:54px;height:54px;border-radius:14px;background:linear-gradient(#0a84ff,#0060df);display:grid;place-items:center;font-size:26px;margin-bottom:14px}
.ck-updsh h3{font-size:22px;font-weight:700;letter-spacing:-.02em;margin:0 0 4px}
.ck-updsh .sub{color:#8e8e93;font-size:13px;margin:0 0 18px}
.ck-updsh .new{background:rgba(120,120,128,.14);border-radius:14px;padding:12px 16px;margin-bottom:16px}
.ck-updsh .new b{display:block;font-size:12px;color:#8e8e93;text-transform:uppercase;letter-spacing:.05em;margin-bottom:6px}
.ck-updsh .new li{font-size:14px;line-height:1.45;margin:3px 0 3px 18px}
.ck-updsh ol{list-style:none;margin:0 0 18px;padding:0;display:grid;gap:8px}
.ck-updsh ol li{display:grid;grid-template-columns:28px 1fr;gap:12px;align-items:center;font-size:14px;line-height:1.4}
.ck-updsh ol li span{width:28px;height:28px;border-radius:50%;background:rgba(120,120,128,.24);display:grid;place-items:center;font-weight:600;font-size:13px}
.ck-updsh ol li small{display:block;color:#8e8e93;font-size:12.5px}
.ck-updsh .row{margin-top:4px;display:flex;gap:10px;justify-content:flex-end;align-items:center}
.ck-updsh .row p{flex:1;margin:0;color:#8e8e93;font-size:12px}
.ck-updsh .b1,.ck-updsh .b2{border:0;border-radius:11px;padding:9px 16px;font:600 14px -apple-system,BlinkMacSystemFont,system-ui,sans-serif;cursor:pointer;transition:transform .15s,background .2s}
.ck-updsh .b1{background:#0a84ff;color:#fff}.ck-updsh .b1.ok{background:#30d158}.ck-updsh .b2{background:rgba(120,120,128,.24);color:#f5f5f7}
.ck-updsh .b1:active,.ck-updsh .b2:active{transform:scale(.96)}`;document.head.append(st)}
function updSheet(j){const U=window.ckUI;const el=(t,c,p,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;if(p)p.append(e);return e};
  const sh=el('div','ck-sheet ck-updsh');sh.setAttribute('role','dialog');el('div','ic',sh,'⬆');el('h3',null,sh,'Neue Version verfügbar');el('p','sub',sh,`Neu: Version ${j.name||'?'} vom ${updDate(j.version)} · deine: Version ${APP_NUM}`);
  const notes=Array.isArray(j.notes)?j.notes:(j.notes?String(j.notes).split(/\s*;\s*/):[]);if(notes.length){const n=el('div','new',sh);el('b',null,n,'Was ist neu');const ul=el('ul',null,n);notes.slice(0,8).forEach(t=>el('li',null,ul,t))}
  const ol=el('ol',null,sh);[['Auf „Mit Claude aktualisieren“ klicken','Claude öffnet sich mit dem fertigen Auftrag'],['Senden drücken','Claude spielt das Update selbst ein'],['App neu starten','mit ⌘Q schließen und wieder öffnen']].forEach(([a,b],i)=>{const li=el('li',null,ol);el('span',null,li,String(i+1));const d=el('div',null,li,a);el('small',null,d,b)});
  const row=el('div','row',sh);el('p',null,row,'Der Auftrag liegt zusätzlich in der Zwischenablage. Deine Daten im Vault bleiben.');const b2=el('button','b2',row,'Später');b2.type='button';const b1=el('a','b1',row,'Mit Claude aktualisieren');b1.href='https://claude.ai/new?q='+encodeURIComponent(UPD_PROMPT);b1.target='_blank';b1.rel='noopener';b1.style.textDecoration='none';
  b2.onclick=()=>U?U.closeOv():ov.remove();b1.onclick=()=>{navigator.clipboard.writeText(UPD_PROMPT).catch(()=>{});setTimeout(()=>{b1.textContent='✓ Claude ist offen · Senden drücken';b1.classList.add('ok')},300)};
  let ov=null;if(U&&U.openOv)U.openOv(sh);else{ov=el('div','ck-ov in',document.body);ov.append(sh)}}
window.ckUpdCheck=async()=>{const r=await sh((/^win/i.test(navigator.platform)?'curl.exe':'curl')+' -fsSL -m 8 '+UPD_URL,12000);if(r.code||!r.stdout)throw new Error('offline');const j=JSON.parse(r.stdout);if(!j.version||String(j.version)<=CK_VERSION)return {neu:false,j};updCss();updSheet(j);return {neu:true,j}};
const updOn=()=>{try{return (JSON.parse(localStorage.getItem('ck-settings')||'{}')||{}).auto?.upd!==false}catch(e){return true}};let updT=0;
async function checkUpdate(){if(!updOn())return;updT=Date.now();if(document.visibilityState!=='visible'){const f=()=>{if(document.visibilityState==='visible'){document.removeEventListener('visibilitychange',f);checkUpdate()}};document.addEventListener('visibilitychange',f);return}try{const r=await sh(`curl -fsSL -m 8 ${q(UPD_URL)}`,12000);if(r.code||!r.stdout)return;const j=JSON.parse(r.stdout);if(!j.version||String(j.version)<=CK_VERSION)return;
  if(document.querySelector('.ck-upd'))return;updCss();const b=document.createElement('button');b.className='ck-upd';b.type='button';b.append(document.createElement('i'),'Update verfügbar');b.title='Neue Version '+(j.name||'')+' vom '+updDate(j.version);
  b.onclick=()=>updSheet(j);btnAll.after(b);island('big',{kind:'ok',title:'Neue Version '+(j.name||'')+' verfügbar',lines:['Klick hier oder oben auf „Update verfügbar“: zeigt, was neu ist, und spielt es mit Claude ein.'],ms:12000,onClick:()=>updSheet(j)})}catch(e){}}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&Date.now()-updT>6e5&&!document.querySelector('.ck-upd'))checkUpdate()});btnAll.addEventListener('click',()=>{if(!document.querySelector('.ck-upd'))setTimeout(checkUpdate,400)});
btn.hidden=false;btnAll.hidden=false;btn.onclick=()=>refresh();btnAll.onclick=()=>refreshAll();
const st=await desktop.permissions.state('full-access').catch(()=>'unavailable');
if(!localStorage.getItem('ck-setup'))setTimeout(wizard,400);else if(st==='granted')refresh(true).then(()=>{const n=(prevF||[]).filter(r=>/offen/.test(r.status||'')).length;if(n)setTimeout(()=>island('mini',{kind:'warn',text:n+(n===1?' Fehler':' Fehler')+' fällig · Fehlerliste wiederholen',ms:5000}),600)});else say('Einmal auf „↻ Vault“ klicken und den Zugriff auf deinen Vault erlauben.');
const onVis=()=>{if(!visible())return;if(pendVis){pendVis=false;setTimeout(()=>refresh(true),400)}else if(last&&Date.now()-last>10*60e3)refresh(true)};document.addEventListener('visibilitychange',onVis);window.addEventListener('focus',onVis);
window.addEventListener('keydown',e=>{if((e.metaKey||e.ctrlKey)&&e.key==='r'){e.preventDefault();e.shiftKey?refreshAll():refresh()}});
if(st==='granted')setTimeout(checkUpdate,3000);
/* --- Backend für Veranstaltungs-Karte: Vorbereitung und Abfrage --- */
let filesNS=null;claude.use('files').then(f=>{filesNS=f}).catch(()=>{});
const dec=b=>typeof b==='string'?b:b instanceof ArrayBuffer?new TextDecoder().decode(new Uint8Array(b)):b&&b.buffer?new TextDecoder().decode(b):'';
const rdProj=async p=>{if(!filesNS)return '';for(const q of [p,'/'+p,'/mnt/project-files/'+p]){try{const r=await filesNS.read(q);const t=dec(r&&r.bytes);if(t)return t}catch(e){}}return ''};
if(window.ckSetBackend)window.ckSetBackend({
  async context(kind,R,what){const parts=[];
    if(kind==='v'){const kk=await rdProj(`knowledge/kurzkarten/${R.id}.md`);if(kk)parts.push('### Kurzkarte (Prüfungsfakten, Altfragen-Familien mit n×)\n'+kk.slice(0,16000));
      /* Wortlaut nur für die Abfrage: spart bei der Vorbereitung ~5k Tokens */
      if(what!=='prep'){const af=await rdProj(`knowledge/ids/${R.id}/altfragen.md`);if(af)parts.push('### Altfragen im Wortlaut (Auszug)\n'+af.slice(0,14000))}}
    const path=kind==='v'?`${VAULT}/${R.modul}/${R.notiz}.md`:`${VAULT}/Querschnitt/${R.notiz}.md`;const note=await fs.readFile(path,'utf8').catch(()=>'');
    if(note)parts.push('### Obsidian-Notiz '+R.notiz+'\n'+note.replace(/^---[\s\S]*?\n---\n/,'').slice(0,kind==='v'&&parts.length?(what==='quiz'?12000:20000):30000));
    return parts.join('\n\n')},
  async loadPrep(name,folder){folder=folder||'Vorbereitungen';const safe=name.replace(/[\\/:*?"<>|#^\[\]]/g,'-').slice(0,120);await ensureHome().catch(()=>null);
    const dirs=[VAULT+'/'+CKB()+'/'+folder];if(ABS_VAULT)dirs.push(ABS_VAULT+'/'+CKB()+'/'+folder);if(CKB()!=='Cockpit'){dirs.push(VAULT+'/Cockpit/'+folder);if(ABS_VAULT)dirs.push(ABS_VAULT+'/Cockpit/'+folder)}
    const id=(/^(M\d\d-\S+) /.exec(name)||[])[1];const nf=s=>String(s).normalize('NFC');
    for(const d of dirs){let cand=[safe+'.md',safe.normalize('NFD')+'.md'];
      try{const ls=(await fs.readdir(d)).map(e=>e.name||e).filter(n=>/\.md$/.test(n));const hit=ls.filter(n=>nf(n)===nf(safe+'.md')||(id&&nf(n).startsWith(id+' ')));cand=hit.concat(cand)}catch(e){}
      for(const c of cand){const p=d+'/'+c;const text=await fs.readFile(p,'utf8').catch(()=>null);if(!text)continue;let at=null;try{const st=await fs.stat(p);at=new Date(st.mtimeMs||st.mtime)}catch(e){}return{text,at,path:(d.endsWith('/'+CKB()+'/'+folder)?CKB():'Cockpit')+'/'+folder+'/'+c}}}
    return null},
  /* POL (1.40): eine JSON-Datei pro Fall in POL/.daten (Quelle), dazu eine lesbare Notiz POL/<Name>.md */
  async polLoad(){const d=VAULT+'/POL/.daten';const out=[];for(const e of await fs.readdir(d).catch(()=>[])){if(!e.isFile||!/^pol-[\w-]+\.json$/.test(e.name))continue;try{out.push(JSON.parse(await fs.readFile(d+'/'+e.name,'utf8')))}catch(x){}}return out},
  async polSave(c,name,text){if(!/^pol-[\w-]+$/.test(c.id))throw new Error('ungültige Fall-ID');await fs.mkdir(VAULT+'/POL/.daten',{recursive:true});await fs.writeFile(VAULT+'/POL/.daten/'+c.id+'.json',JSON.stringify(c),'utf8');
    const safe=String(name).replace(/[\\/:*?"<>|#^\[\]]/g,'-').slice(0,120);await fs.writeFile(VAULT+'/POL/'+safe+'.md',text,'utf8');return 'POL/'+safe+'.md'},
  async proj(p){return rdProj(p)},
  /* Einrichtungs-Assistent (1.43): prüft nur auf Knopfdruck, was da ist. Keine Rechte-Abfrage. */
  async setupCheck(){const ex=async p=>{try{await fs.stat(p);return true}catch(e){return false}};const r={};
    r.obsidian=await ex('/Applications/Obsidian.app')||await ex(HOME+'/Applications/Obsidian.app');
    r.vault=await ex(VAULT);r.anki=await ex('/Applications/Anki.app')||await ex(HOME+'/Applications/Anki.app');
    try{const v=await ankiConnect('version',{},4000);r.ankiconnect=!!v;const d=await ankiConnect('deckNames',{},5000);r.decks=(d||[]).length;r.deckNamen=(d||[]).slice(0,40)}catch(e){r.ankiconnect=false;r.ankiAus=String(e&&e.message||e).includes('ANKI_ZU')}
    return r},
  async openApp(n){if(!/^(Anki|Obsidian)$/.test(n))return false;await sh(`open -a "${n}"`,8000).catch(()=>null);return true},
  /* Stundenplan-Spiegel (1.42): eigener Stundenplan zusätzlich im Vault, damit er ein Update/Neuinstallieren überlebt */
  async planRead(){return await fs.readFile(VAULT+'/'+CKB()+'/.stundenplan.json','utf8').catch(()=>null)},
  async planWrite(t){await fs.mkdir(VAULT+'/'+CKB(),{recursive:true});await fs.writeFile(VAULT+'/'+CKB()+'/.stundenplan.json',String(t),'utf8');return true},
  async notify(t,b){const s=x=>JSON.stringify(String(x).replace(/[\n\r]+/g,' ').slice(0,200));await sh('osascript -e '+q('display notification '+s(b)+' with title '+s(t)),8000)},
  async touch(folder){await fs.mkdir(VAULT+'/'+CKB()+'/'+folder,{recursive:true});return true},
  async save(folder,name,text){const dir=VAULT+'/'+CKB()+'/'+folder;await fs.mkdir(dir,{recursive:true});const safe=name.replace(/[\\/:*?"<>|#^\[\]]/g,'-').slice(0,120);await fs.writeFile(dir+'/'+safe+'.md',text,'utf8');return CKB()+'/'+folder+'/'+safe+'.md'}});
function icon(){const c=document.createElement('canvas');c.width=c.height=256;const x=c.getContext('2d');
  const g=x.createLinearGradient(0,0,256,256);g.addColorStop(0,'#2c2c2e');g.addColorStop(1,'#000000');x.fillStyle=g;x.beginPath();x.roundRect(8,8,240,240,56);x.fill();
  x.lineWidth=18;x.strokeStyle='rgba(10,132,255,.22)';x.beginPath();x.arc(128,128,76,0,Math.PI*2);x.stroke();
  const a=x.createLinearGradient(40,40,216,216);a.addColorStop(0,'#0a84ff');a.addColorStop(1,'#64d2ff');x.strokeStyle=a;x.lineCap='round';x.beginPath();x.arc(128,128,76,-Math.PI/2,Math.PI*1.05);x.stroke();
  x.fillStyle='#fff';x.font='bold 64px -apple-system, Helvetica, sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillText('MC',128,132);return c.toDataURL('image/png')}
})();
/* CK-ALTKLAUSUREN-START: Altklausuren + tell.me kreuzen mit Anki und Controller (nur Mac-App, 18.12.2026) */
(function(){
const MC='MC 5.FS (Stand WiSe25)',TM='Tellme 05.Semester (M17-M20)',LET='ABCDEFGH',PASS=60;
const LS='ck-ak',LSQ='ck-ak-queue',LSS='ck-ak-set';
const ld=(k,d)=>{try{const v=JSON.parse(localStorage.getItem(k));return v==null?d:v}catch(e){return d}};
const sv=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
const E=(t,c,h,p)=>{const e=document.createElement(t);if(c)e.className=c;if(h!=null)e.innerHTML=h;if(p)p.append(e);return e};
const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const isl=(kind,text)=>{if(window.ckIsland)window.ckIsland('mini',{kind,text,ms:2600})};
async function anki(a,p,t){
  if(window.ckAnki)return window.ckAnki(a,p||{},t||20000);
  if(window.CK_ANKI_PROXY){const r=await fetch(window.CK_ANKI_PROXY,{method:'POST',body:JSON.stringify({action:a,version:6,params:p||{}})});const j=await r.json();if(j.error)throw new Error(j.error);return j.result}
  throw new Error('ANKI_ZU')}
const ankiOk=async()=>{try{await anki('version',{},4000);return true}catch(e){return false}};
const dvV=()=>(window.ckUI&&window.ckUI.dv('v'))||[];

/* ---------- Einstellungen ---------- */
const ACTS=[['A','Antwort A'],['B','Antwort B'],['C','Antwort C'],['D','Antwort D'],['E','Antwort E'],['F','Antwort F'],
  ['up','Hoch'],['down','Runter'],['ok','Einloggen · Weiter · Vorschlag'],['g1','Nochmal'],['g2','Schwer'],['g3','Gut'],['g4','Leicht'],['undo','Rückgängig'],['back','Zurück']];
const DEF={keys:{A:['a'],B:['b'],C:['c'],D:['d'],E:['e'],F:['f'],up:['ArrowUp'],down:['ArrowDown'],ok:[' ','Enter'],g1:['1'],g2:['2'],g3:['3'],g4:['4'],undo:['z'],back:['Escape']},
  pad:{up:['b12','a2-'],down:['b13','a2+'],ok:['b0','b2'],g1:['b1'],g2:['b3'],g3:['b2'],g4:['b0'],undo:['b5'],back:['b4']},instant:true,showPad:false,hard:60,easy:15};
let SET=Object.assign(JSON.parse(JSON.stringify(DEF)),ld(LSS,{}));SET.keys=Object.assign({},DEF.keys,SET.keys);SET.pad=Object.assign({},DEF.pad,SET.pad);
const saveSet=()=>sv(LSS,SET);
const keyName=k=>({' ':'Leertaste',Enter:'Enter',Escape:'Esc',ArrowUp:'↑',ArrowDown:'↓',ArrowLeft:'←',ArrowRight:'→',Backspace:'⌫',Tab:'Tab'}[k]||k.toUpperCase());
const PADN={b0:'✕',b1:'○',b2:'□',b3:'△',b4:'L1',b5:'R1',b6:'L2',b7:'R2',b8:'Share',b9:'Options',b10:'L3',b11:'R3',b12:'↑',b13:'↓',b14:'←',b15:'→',b16:'PS'};
const padShort=c=>PADN[c]||(c[0]==='a'?'Achse '+c.slice(1):c);
const padName=c=>PADN[c]?PADN[c]+' · Knopf '+c.slice(1):c[0]==='a'?'Achse '+c.slice(1,-1)+' '+(c.endsWith('-')?'−':'+'):c;

/* ---------- Speicher ---------- */
let DB=Object.assign({prog:{},res:{},hist:{}},ld(LS,{}));const saveDB=()=>sv(LS,DB);
let Q=ld(LSQ,[]);const saveQ=()=>sv(LSQ,Q);
let flushing=false;
async function flush(){if(flushing||!Q.length)return;flushing=true;
  try{const batch=Q.slice(0,50);const r=await anki('answerCards',{answers:batch.map(x=>({cardId:x.cid,ease:x.ease}))},30000);
    const keep=batch.filter((x,i)=>!(r&&r[i]));keep.forEach(x=>x.n=(x.n||0)+1);
    Q=keep.filter(x=>x.n<6).concat(Q.slice(50));saveQ();if(Q.length&&keep.length<batch.length)setTimeout(flush,500)}
  catch(e){}finally{flushing=false;drawStatus()}}
function send(cid,ease){if(!cid)return;Q.push({cid,ease,t:Date.now()});saveQ();drawStatus();clearTimeout(send.t);send.t=setTimeout(flush,4000)}
function unsend(cid){const i=Q.map(x=>x.cid).lastIndexOf(cid);if(i>=0){Q.splice(i,1);saveQ();drawStatus();return true}return false}

/* ---------- Anki-Daten ---------- */
const fv=(f,k)=>(f[k]&&f[k].value)||'';
function toItem(n){const f=n.fields;const opts=[];for(let i=1;i<=8;i++){const k=Object.keys(f).find(x=>x.startsWith('option_'+i+' '));opts.push(k?fv(f,k).trim():'')}
  while(opts.length&&!opts[opts.length-1].replace(/<[^>]*>|&nbsp;/g,'').trim())opts.pop();
  const exp=f.Explanation_A?LET.split('').slice(0,opts.length).map(l=>fv(f,'Explanation_'+l)):null;
  return {nid:n.noteId,cid:(n.cards||[])[0],q:fv(f,'Question'),opts,ans:LET.indexOf(fv(f,'Ans').replace(/<[^>]*>/g,'').trim().toUpperCase().charAt(0)),
    exp,exp1:fv(f,'Explanation'),sem:fv(f,'Semester').split(/[;,]/).map(s=>s.trim()).filter(Boolean),ver:fv(f,'Veranstaltung')||fv(f,'Course'),num:+fv(f,'Question_Number')||0}}
async function notes(query){const ids=await anki('findNotes',{query:query+FS()},30000);const out=[];
  for(let i=0;i<ids.length;i+=150){const r=await anki('notesInfo',{notes:ids.slice(i,i+150)},60000);out.push(...r.filter(n=>n&&n.fields).map(toItem))}
  return out.filter(x=>x.opts.length&&x.ans>=0)}
const arr=r=>Array.isArray(r)?r:(r&&Array.isArray(r.result))?r.result:[];
let DECKS=null;
async function decks(){if(DECKS)return DECKS;const names=(await anki('deckNames')).filter(d=>d.startsWith(MC+'::'));
  const counts=await anki('multi',{actions:names.map(d=>({action:'findCards',params:{query:`"deck:${d}"`}}))},30000);
  DECKS=names.map((d,i)=>({deck:d,name:d.slice(MC.length+2),n:arr(counts[i]).length}));return DECKS}
const nice=d=>{const m=d.match(/^(SoSe|WiSe)_?(\d\d)_?(M\d\d_)?(\w+)$/);return m?`${m[1]} ${m[2]} · ${m[3]?m[3].replace('_','')+' · ':''}Teil ${m[4]}`:d};
const yk=d=>{const m=d.match(/(SoSe|WiSe)_?(\d\d)/);return m?(+m[2])*2+(m[1]==='WiSe'?1:0):0};
const yName=d=>{const m=d.match(/(SoSe|WiSe)_?(\d\d)/);return !m?'Andere':m[1]==='WiSe'?`Wintersemester 20${m[2]}/${+m[2]+1}`:`Sommersemester 20${m[2]}`};
const repQuery=n=>`"deck:${MC}" "Semester:re:(?:[^;]*;){${Math.max(0,n-1)}}"`;
const squash=t=>String(t).replace(/<[^>]*>/g,' ').toLowerCase().replace(/[^a-z0-9äöüß]+/g,'');

/* tell.me: gleiche Zuordnung wie claude_anki_sync.py (Schlagwort → Veranstaltung) */
const nrm=t=>String(t||'').trim().replace(/^(Vorlesung( Prolog| Epilog)?|Seminar( \d+)?|Histologiepraktikum|Praktikum|Histologiekurs|UaK( 2:1| \[6\])?|Patientenvorstellung|KIT)\s*:?\s*/i,'').toLowerCase().replace(/[^a-zäöüß0-9 ]/g,' ');
function matchLect(mod,weeks,title,L){const t=title.trim();const s=t.match(/^Seminar\s*(\d+)/);
  if(s)for(const wk of weeks.concat(['Pro','W1','W2','W3','Epi']))if(L[`${mod}-${wk}-S${s[1]}`]!=null)return `${mod}-${wk}-S${s[1]}`;
  const typ=/^UaK/.test(t)?'U':t.startsWith('Seminar')?'S':/^(Praktikum|Histologie)/.test(t)?'P':/^(Vorlesung|Patientenvorstellung)/.test(t)?'V':t.startsWith('KIT')?'KIT':'';
  if(typ==='U')for(const wk of weeks)if(L[`${mod}-${wk}-U`]!=null)return `${mod}-${wk}-U`;
  const ids=Object.keys(L);let c=ids.filter(i=>{const p=i.split('-');return p[0]===mod&&weeks.includes(p[1])&&(!typ||(p[2]||'').startsWith(typ))});if(!c.length)c=ids.filter(i=>{const p=i.split('-');return p[0]===mod&&weeks.includes(p[1])});
  const a=new Set(nrm(title).split(/\s+/).filter(w=>w.length>3));let best=null,bs=-1;
  c.forEach(i=>{const b=new Set(nrm(L[i]).split(/\s+/).filter(w=>w.length>3));let k=0;a.forEach(w=>{if(b.has(w))k++});const sc=k/Math.max(1,a.size);if(sc>bs){bs=sc;best=i}});return best}
const tmQuery=tags=>`"deck:${TM}" (${tags.map(t=>`"tag:${t.replace(/["\\]/g,'')}"`).join(' OR ')})`;
let TMIDX=null;
async function tmIndex(){if(TMIDX)return TMIDX;const L={};dvV().forEach(r=>L[r.id]=r.titel||'');const tags=await anki('getTags',{},30000);const map={};
  tags.forEach(t=>{const p=t.split('::');if(p.length<3)return;const mod=p[0].toUpperCase();if(!/^M(17|18|19|20)$/.test(mod))return;
    const title=p[2].replace(/_/g,' ').replace(/^UaK 2 1/,'UaK 2:1');const weeks=/^MW/i.test(p[1])?['W'+p[1].slice(-1)]:/Prolog/.test(title)?['Pro']:/Epilog/.test(title)?['Epi']:['Pro','Epi'];
    const id=matchLect(mod,weeks,title,L);if(id)(map[id]=map[id]||[]).push(t)});
  const ids=Object.keys(map);const res=ids.length?await anki('multi',{actions:ids.map(id=>({action:'findNotes',params:{query:tmQuery(map[id])}}))},60000):[];
  TMIDX={};ids.forEach((id,i)=>{const n=arr(res[i]).length;if(n)TMIDX[id]={tags:map[id],n}});return TMIDX}

/* ---------- Bilder und HTML aus Anki ---------- */
const IMG=new Map();
async function media(fn){if(IMG.has(fn))return IMG.get(fn);const p=anki('retrieveMediaFile',{filename:fn},30000).then(b=>{if(!b)throw 0;const ext=(fn.split('.').pop()||'').toLowerCase();
  return `data:${ext==='svg'?'image/svg+xml':ext==='png'?'image/png':ext==='gif'?'image/gif':ext==='webp'?'image/webp':'image/jpeg'};base64,${b}`}).catch(()=>null);IMG.set(fn,p);return p}
function html(h){const d=new DOMParser().parseFromString('<div>'+(h||'')+'</div>','text/html');const root=d.body.firstChild;
  root.querySelectorAll('script,style,iframe,object,embed,link,meta,audio,video').forEach(e=>e.remove());
  root.querySelectorAll('*').forEach(e=>{[...e.attributes].forEach(a=>{if(/^on/i.test(a.name)||a.name==='color'||a.name==='bgcolor'||a.name==='face'||(a.name==='href'&&/^\s*javascript/i.test(a.value)))e.removeAttribute(a.name)});
    if(e.style){e.style.color='';e.style.background='';e.style.backgroundColor='';e.style.fontSize='';e.style.fontFamily=''}});
  root.querySelectorAll('img').forEach(im=>{const s=im.getAttribute('src')||'';im.removeAttribute('src');im.removeAttribute('width');im.removeAttribute('height');im.className='akx-img';
    if(s&&!/^(https?:|data:)/.test(s)){im.alt='Bild lädt …';media(decodeURIComponent(s)).then(u=>{if(u)im.src=u;else im.alt='Bild fehlt in Anki: '+s})}else if(s)im.src=s;
    im.addEventListener('click',e=>{e.stopPropagation();zoom(im.src)})});
  const f=document.createDocumentFragment();while(root.firstChild)f.append(root.firstChild);return f}
const prefetch=it=>{if(!it)return;(it.q+it.opts.join('')).replace(/<img[^>]+src="([^"]+)"/g,(m,s)=>{if(!/^(https?:|data:)/.test(s))media(decodeURIComponent(s));return m})};
function zoom(src){if(!src||!ov)return;const z=E('div','akx-zoom',null,ov);const im=E('img',null,null,z);im.src=src;requestAnimationFrame(()=>z.classList.add('in'));z.onclick=()=>{z.classList.remove('in');setTimeout(()=>z.remove(),350)}}

/* ---------- Stil (Cockpit-Designsprache: #1c1c1e, SF, Systemfarben, eine Bewegungskurve) ---------- */
const EZ='cubic-bezier(.32,.72,0,1)';
const css=`
.akx-ov{position:fixed;inset:0;z-index:960;background:#000;color:#f5f5f7;overflow:auto;opacity:0;transform:scale(.985);transition:opacity .5s ${EZ},transform .5s ${EZ};-webkit-font-smoothing:antialiased}
.akx-ov.in{opacity:1;transform:none}
.akx-ov,.akx-ov *{box-sizing:border-box;font-family:-apple-system,BlinkMacSystemFont,"SF Pro Text",system-ui,sans-serif}
:where(.akx-ov) button{all:unset;box-sizing:border-box;cursor:pointer;font-family:inherit}
.akx-ov{overscroll-behavior:contain}
.akx-ov button:focus-visible{outline:none}
.akx-w{max-width:900px;margin:0 auto;padding:30px 24px 90px}
.akx-hd{display:flex;align-items:center;gap:10px;margin-bottom:6px;min-height:34px}
.akx-hd .sp{flex:1}
.akx-ib{display:inline-flex!important;align-items:center;gap:6px;height:32px;padding:0 13px!important;border-radius:980px;background:rgba(120,120,128,.24);color:#f5f5f7;font:500 14px -apple-system,BlinkMacSystemFont,system-ui,sans-serif!important;transition:background .25s ${EZ},transform .15s ${EZ}}
.akx-ib:hover{background:rgba(120,120,128,.36)}.akx-ib:active{transform:scale(.96)}
.akx-ib.round{width:32px;padding:0!important;justify-content:center}
.akx-h1{font:700 30px/1.15 -apple-system,BlinkMacSystemFont,"SF Pro Display",system-ui,sans-serif!important;letter-spacing:-.02em;margin:14px 0 4px}
.akx-sub{color:#98989d;font-size:14.5px;margin:0 0 18px}
.akx-st{display:inline-flex;align-items:center;gap:7px;height:32px;padding:0 12px;border-radius:980px;background:#1c1c1e;font-size:13px;color:#d1d1d6;white-space:nowrap}
.akx-st i{width:7px;height:7px;border-radius:50%;background:#30d158;transition:background .4s ${EZ}}.akx-st.off i{background:#636366}.akx-st.warn i{background:#ff9f0a}
.akx-seg{display:inline-flex;background:rgba(118,118,128,.24);border-radius:10px;padding:2px;margin:4px 0 18px;position:relative}
.akx-seg button{position:relative;z-index:1;padding:7px 18px!important;font:600 13.5px -apple-system,BlinkMacSystemFont,system-ui,sans-serif!important;color:#d1d1d6;border-radius:8px;transition:color .3s ${EZ}}
.akx-seg button.on{color:#fff}
.akx-seg .knob{position:absolute;top:2px;bottom:2px;border-radius:8px;background:#636366;box-shadow:0 3px 8px rgba(0,0,0,.25);transition:left .45s ${EZ},width .45s ${EZ}}
.akx-v{animation:akxIn .55s ${EZ} both}.akx-v.bk{animation-name:akxBk}
@keyframes akxIn{from{opacity:0;transform:translateX(24px)}to{opacity:1;transform:none}}@keyframes akxBk{from{opacity:0;transform:translateX(-24px)}to{opacity:1;transform:none}}
.akx-gh{margin:26px 0 10px;font:600 12px -apple-system,BlinkMacSystemFont,system-ui,sans-serif;color:#8e8e93;text-transform:uppercase;letter-spacing:.05em}
.akx-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:10px}
.akx-ex{display:block!important;background:#1c1c1e;border:1px solid rgba(255,255,255,.08);border-radius:16px;padding:14px 15px 13px!important;transition:background .3s ${EZ},border-color .3s ${EZ},transform .2s ${EZ}}
.akx-ex:hover{background:#232325;border-color:rgba(255,255,255,.16)}.akx-ex:active{transform:scale(.98)}
.akx-ex .n{display:block;font-weight:600;font-size:15px;line-height:1.3;color:#f5f5f7}
.akx-ex .s{display:block;color:#8e8e93;font-size:12.5px;margin-top:2px;line-height:1.35;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.akx-ex .f{display:flex;justify-content:space-between;color:#98989d;font-size:12px;margin-top:8px;font-variant-numeric:tabular-nums}
.akx-bar{height:4px;border-radius:2px;background:rgba(120,120,128,.24);margin-top:11px;overflow:hidden;display:flex}.akx-bar i{display:block;height:100%;transition:width .6s ${EZ}}
.akx-kf{box-shadow:0 0 0 2px rgba(10,132,255,.75)!important}
.akx-card{background:#1c1c1e;border:1px solid rgba(255,255,255,.08);border-radius:22px;padding:22px}
.akx-card h2{margin:0 0 4px;font:700 20px/1.25 -apple-system,BlinkMacSystemFont,"SF Pro Display",system-ui,sans-serif!important;letter-spacing:-.01em}
.akx-p{color:#98989d;font-size:14px;margin:0;line-height:1.5}
.akx-row{display:flex;gap:10px;flex-wrap:wrap;margin-top:16px;align-items:center}
.akx-btn{display:inline-flex!important;align-items:center;gap:7px;font:600 14.5px -apple-system,BlinkMacSystemFont,system-ui,sans-serif!important;border-radius:12px;padding:11px 16px!important;background:#0a84ff;color:#fff;transition:background .2s ${EZ},transform .12s ${EZ}}
.akx-btn:hover{background:#2491ff}.akx-btn:active{transform:scale(.96)}
.akx-btn.s{background:rgba(120,120,128,.24);color:#f5f5f7}.akx-btn.s:hover{background:rgba(120,120,128,.36)}
.akx-chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:14px}
.akx-chips button{min-width:44px;text-align:center;padding:6px 12px!important;border-radius:980px;background:rgba(120,120,128,.24);color:#98989d;font:600 13px -apple-system,BlinkMacSystemFont,system-ui,sans-serif!important;font-variant-numeric:tabular-nums;transition:background .3s ${EZ},color .3s ${EZ}}
.akx-chips button:hover{background:rgba(120,120,128,.36)}.akx-chips button.on{background:rgba(10,132,255,.24);color:#64d2ff}
.akx-cnt{font-variant-numeric:tabular-nums;color:#f5f5f7;font-weight:600}
.akx-top{display:flex;align-items:center;gap:10px;margin-bottom:12px}.akx-top .t{flex:1;min-width:0}
.akx-top .t b{display:block;font-size:15px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.akx-top .t small{color:#8e8e93;font-size:12.5px}
.akx-score{display:inline-flex;align-items:center;height:32px;padding:0 13px;border-radius:980px;background:#1c1c1e;font:600 14px -apple-system,system-ui,sans-serif;font-variant-numeric:tabular-nums;transition:color .4s ${EZ}}
.akx-mini{display:flex;gap:2px;margin-bottom:16px}.akx-mini i{flex:1;height:4px;border-radius:2px;background:rgba(120,120,128,.24);transition:background .5s ${EZ}}
.akx-mini i.ok{background:#30d158}.akx-mini i.no{background:#ff453a}.akx-mini i.x{background:#8e8e93}.akx-mini i.cur{background:#0a84ff}
.akx-meta{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:14px}
.akx-chip{font-size:12px;font-weight:600;padding:3px 9px;border-radius:7px;background:rgba(120,120,128,.24);color:#98989d}.akx-chip.n{background:rgba(255,69,58,.15);color:#ff6961}
.akx-q{font-size:17px;font-weight:600;margin:0 0 16px;line-height:1.5;color:#f5f5f7}
.akx-img{max-width:100%;max-height:360px;border-radius:12px;display:block;margin:12px 0;cursor:zoom-in;background:#2c2c2e;min-height:40px}
.akx-opts{display:flex;flex-direction:column;gap:8px}
.akx-opt{position:relative;display:flex!important;gap:12px;align-items:flex-start;background:#2c2c2e;border-radius:14px;padding:12px 15px!important;overflow:hidden;
  transition:background .35s ${EZ},opacity .35s ${EZ},transform .35s ${EZ},box-shadow .3s ${EZ}}
.akx-opt .lt{display:flex;gap:5px;align-items:center;flex:none}
.akx-opt .lt b{width:26px;height:26px;border-radius:50%;display:grid;place-items:center;font-size:13px;font-weight:700;background:rgba(255,255,255,.08);transition:background .35s ${EZ},color .35s ${EZ},transform .35s ${EZ}}
.akx-opt .lt kbd{font:600 11px -apple-system,system-ui,sans-serif;color:#98989d;background:rgba(120,120,128,.24);border-radius:6px;padding:2px 6px}
.akx-opt .tx{padding-top:2px;line-height:1.45}
.akx-opt:not([disabled]):hover,.akx-opt.sel{background:#3a3a3c}
.akx-opt:not([disabled]):hover .lt b,.akx-opt.sel .lt b{background:rgba(10,132,255,.3);color:#fff;transform:scale(1.06)}
.akx-opt:not([disabled]):active{transform:scale(.985)}
.akx-opt[disabled]{cursor:default}.akx-opt.dim{opacity:.45}
.akx-opt.right{background:rgba(48,209,88,.16)}.akx-opt.right .lt b{background:#30d158;color:#000}
.akx-opt.wrong{background:rgba(255,69,58,.16)}.akx-opt.wrong .lt b{background:#ff453a;color:#fff}
.akx-opt.picked{background:#3a3a3c}.akx-opt.picked .lt b{background:#0a84ff;color:#fff}
.akx-opt .xp{display:block;color:#a1a1a6;font-size:13px;margin-top:6px;max-height:0;overflow:hidden;opacity:0;transition:max-height .6s ${EZ},opacity .45s ${EZ}}
.akx-opt.open .xp{max-height:700px;opacity:1}
.akx-after{overflow:hidden;max-height:0;opacity:0;transition:max-height .65s ${EZ},opacity .45s ${EZ}}.akx-after.show{max-height:1600px;opacity:1}
.akx-xp1{color:#a1a1a6;font-size:14px;margin:14px 0 0;max-height:340px;overflow:auto;line-height:1.5}
.akx-verd{margin:16px 0 4px;font-weight:600;font-size:15px}
.akx-gr{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-top:12px}
.akx-g{text-align:center;border-radius:14px;padding:11px 6px 10px!important;background:#2c2c2e;transition:background .25s ${EZ},transform .15s ${EZ},box-shadow .3s ${EZ}}
.akx-g:hover{background:#3a3a3c}.akx-g:active{transform:scale(.96)}
.akx-g span{display:block}.akx-g .k{font-size:17px;line-height:1;color:#f5f5f7}.akx-g .l{font-weight:600;font-size:14px;margin-top:5px}.akx-g .i{font-size:11px;color:#8e8e93;margin-top:1px}
.akx-g.c1 .l{color:#ff453a}.akx-g.c2 .l{color:#ff9f0a}.akx-g.c3 .l{color:#30d158}.akx-g.c4 .l{color:#0a84ff}
.akx-flt{margin:-6px 0 18px}.akx-flt .akx-seg{margin:0 0 4px}.akx-flt .akx-why{margin-top:8px;max-width:680px}
.akx-ex.akx-none{opacity:.38}
.akx-g.sug.c1{box-shadow:inset 0 0 0 2px #ff453a}.akx-g.sug.c2{box-shadow:inset 0 0 0 2px #ff9f0a}.akx-g.sug.c3{box-shadow:inset 0 0 0 2px #30d158}.akx-g.sug.c4{box-shadow:inset 0 0 0 2px #0a84ff}
.akx-why{color:#8e8e93;font-size:13px;margin:10px 0 0;line-height:1.5}
.akx-big{font:700 52px/1 -apple-system,BlinkMacSystemFont,"SF Pro Display",system-ui,sans-serif!important;letter-spacing:-.02em;font-variant-numeric:tabular-nums;margin:6px 0 8px}
.akx-sum{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin:16px 0}.akx-sum div{background:#2c2c2e;border-radius:14px;padding:11px 13px}.akx-sum b{font-size:22px;display:block;font-variant-numeric:tabular-nums}.akx-sum small{color:#8e8e93;font-size:12px}
.akx-list{list-style:none;margin:8px 0 0;padding:0}.akx-list li{padding:11px 0;border-top:.5px solid rgba(255,255,255,.09);font-size:14px;line-height:1.45}.akx-list li:first-child{border-top:0}.akx-list small{display:block;color:#8e8e93;font-size:12.5px;margin-top:3px}
.akx-leg{position:fixed;left:0;right:0;bottom:0;display:flex;justify-content:center;gap:18px;padding:14px 16px 18px;background:linear-gradient(transparent,rgba(0,0,0,.95) 45%);font-size:13px;color:#8e8e93;flex-wrap:wrap;pointer-events:none}
.akx-leg span{display:flex;gap:7px;align-items:center}.akx-leg kbd{font:600 12px -apple-system,system-ui,sans-serif;background:#2c2c2e;color:#f5f5f7;border-radius:7px;padding:3px 8px;min-width:24px;text-align:center}
.akx-zoom{position:fixed;inset:0;z-index:5;background:rgba(0,0,0,.9);display:grid;place-items:center;opacity:0;transition:opacity .35s ${EZ};cursor:zoom-out}.akx-zoom.in{opacity:1}.akx-zoom img{max-width:94vw;max-height:92vh;border-radius:12px}
.akx-grp{background:#1c1c1e;border-radius:14px;overflow:hidden}
.akx-r{display:flex;align-items:center;justify-content:space-between;gap:14px;padding:11px 16px;min-height:48px;font-size:15px;color:#f5f5f7}
.akx-r+.akx-r{border-top:.5px solid rgba(255,255,255,.09)}
.akx-r small{display:block;color:#8e8e93;font-size:12px;margin-top:2px}
.akx-r .bd{display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end}
.akx-key{padding:5px 10px!important;border-radius:8px;background:rgba(120,120,128,.24);color:#f5f5f7;font:600 13px -apple-system,system-ui,sans-serif!important;transition:background .25s ${EZ}}
.akx-key:hover{background:rgba(120,120,128,.36)}.akx-key.add{color:#0a84ff;background:transparent}.akx-key.add:hover{background:rgba(10,132,255,.14)}
.akx-key.cap{background:rgba(255,159,10,.2);color:#ff9f0a}
.akx-key.pad{color:#64d2ff}
.akx-sw{appearance:none;-webkit-appearance:none;width:51px;height:31px;border-radius:31px;background:rgba(120,120,128,.32);position:relative;cursor:pointer;flex:none;margin:0;transition:background .3s ${EZ}}
.akx-sw::after{content:'';position:absolute;top:2px;left:2px;width:27px;height:27px;border-radius:50%;background:#fff;box-shadow:0 3px 8px rgba(0,0,0,.25);transition:transform .3s ${EZ}}
.akx-sw:checked{background:#30d158}.akx-sw:checked::after{transform:translateX(20px)}
.akx-rg{-webkit-appearance:none;appearance:none;width:170px;height:28px;background:transparent;margin:0;cursor:pointer;--p:50%}
.akx-rg::-webkit-slider-runnable-track{height:6px;border-radius:3px;background:linear-gradient(90deg,#0a84ff var(--p),rgba(120,120,128,.32) var(--p))}
.akx-rg::-webkit-slider-thumb{-webkit-appearance:none;width:26px;height:26px;border-radius:50%;background:#fff;box-shadow:0 2px 8px rgba(0,0,0,.35),0 0 0 .5px rgba(0,0,0,.04);margin-top:-10px;transition:transform .25s ${EZ}}
.akx-rg:active::-webkit-slider-thumb{transform:scale(1.1)}
.akx-rg:focus{outline:none}
.akx-sl{margin-top:16px}.akx-sl .akx-rg{width:100%}
.akx-tk{display:flex;justify-content:space-between;padding:0 6px;margin-top:4px}
.akx-tk span{width:20px;text-align:center;color:#636366;font-size:12px;font-weight:600;font-variant-numeric:tabular-nums;transition:color .3s ${EZ}}.akx-tk span.on{color:#f5f5f7}
.akx-test{padding:13px 16px;font-size:14px;color:#d1d1d6;line-height:1.55}.akx-test b{color:#64d2ff;font-weight:600}
.akx-test .big{display:block;font:700 22px -apple-system,system-ui,sans-serif;color:#f5f5f7;margin:2px 0}
.akx-foot{color:#8e8e93;font-size:12.5px;line-height:1.5;margin:10px 4px 0}
.akx-empty{color:#8e8e93;font-size:14px;padding:24px 4px}
`;
let ov=null,wrap=null,leg=null,view='list',tab='mc',S=null,pad={on:false,id:'',err:'',last:''};
function ensureCss(){if(!document.getElementById('akx-css')){const s=E('style');s.id='akx-css';s.textContent=css;document.head.append(s)}}
function openOv(){ensureCss();if(!ov){document.documentElement.style.overflow='hidden';ov=E('div','akx-ov',null,document.body);wrap=E('div','akx-w',null,ov);leg=E('div','akx-leg',null,ov);requestAnimationFrame(()=>ov.classList.add('in'));
  addEventListener('keydown',onKey,true);padLoop()}flush()}
function closeOv(){if(!ov)return;saveProg();document.documentElement.style.overflow='';const o=ov;ov=null;o.classList.remove('in');setTimeout(()=>o.remove(),500);removeEventListener('keydown',onKey,true);flush();card()}
function bar(back,extra){const h=E('div','akx-hd');const b=E('button','akx-ib',back?esc(back.label):'✕  Schließen',h);b.onclick=back?back.fn:closeOv;E('span','sp',null,h);
  if(extra)h.append(extra);const st=E('span','akx-st','<i></i><span>Anki …</span>',h);st.id='akx-st';const pd=E('span','akx-st off','<i></i><span>Controller</span>',h);pd.id='akx-pd';
  if(view!=='set'){const g=E('button','akx-ib round','⚙︎',h);g.title='Einstellungen';g.onclick=()=>settings()}return h}
let ankiUp=null;
function drawStatus(){if(!ov)return;const st=ov.querySelector('#akx-st');if(st){st.className='akx-st'+(ankiUp===false?' off':Q.length?' warn':'');
  st.lastChild.textContent=ankiUp===false?(Q.length?`Anki zu · ${Q.length} warten`:'Anki ist zu'):Q.length?`${Q.length} gehen an Anki`:'Anki'}
  const pd=ov.querySelector('#akx-pd');if(pd){pd.className='akx-st'+(pad.on?'':' off');pd.lastChild.textContent=pad.on?'Controller':'kein Controller'}}
async function checkAnki(){ankiUp=await ankiOk();drawStatus();return ankiUp}
function show(nodes,back){wrap.replaceChildren();const v=E('div','akx-v'+(back?' bk':''),null,wrap);nodes.filter(Boolean).forEach(n=>v.append(n));drawStatus();ov.scrollTop=0;kf=-1;return v}
function legend(L){leg.replaceChildren(...L.map(([a,t])=>{const s=E('span',null,null);s.innerHTML=`<kbd>${esc(bindLabel(a))}</kbd>${esc(t)}`;return s}))}
function bindLabel(a){const p=(SET.pad[a]||[])[0],k=(SET.keys[a]||[])[0];return pad.on&&p?padShort(p):k?keyName(k):'–'}
function seg(items,cur,on){const w=E('div','akx-seg');const knob=E('span','knob',null,w);const bs=items.map(([k,l])=>{const b=E('button',k===cur?'on':'',esc(l),w);b.dataset.nav=1;b.onclick=()=>{if(k!==cur)on(k)};return b});
  requestAnimationFrame(()=>{const b=bs[items.findIndex(x=>x[0]===cur)];if(b){knob.style.left=b.offsetLeft+'px';knob.style.width=b.offsetWidth+'px'}});return w}
const tile=(g,n,s,done,ok,tot,foot,fn)=>{const b=E('button','akx-ex',null,g);b.dataset.nav=1;
  b.innerHTML=`<span class="n">${esc(n)}</span><span class="s">${esc(s)}</span><span class="akx-bar"><i style="width:${tot?ok/tot*100:0}%;background:#30d158"></i><i style="width:${tot?(done-ok)/tot*100:0}%;background:#ff453a"></i></span><span class="f"><span>${esc(foot)}</span><span>${done?Math.round(ok/done*100)+' %':''}</span></span>`;b.onclick=fn;return b};
const stand=(key,n)=>{const r=DB.res[key],p=DB.prog[key];const done=p?p.a.filter(Boolean).length:r?r.n:0,ok=p?p.a.filter(x=>x&&x.ok).length:r?r.ok:0;
  return {done,ok,own:!!(p||r),foot:p?'Pausiert bei Frage '+(p.i+1):r?'Zuletzt '+new Date(r.at).toLocaleDateString('de-DE',{day:'2-digit',month:'2-digit'})+(r.mode==='pruef'?' · Prüfung':''):'Lade Anki-Stand …'}};
/* Stand direkt aus Anki: neu (blau), gelernt, heute fällig – egal ob in Anki oder hier gekreuzt */
const AST={};
const FL={alle:['','Alle'],faellig:[' (is:due OR is:learn)','Heute fällig'],falsch:[' (rated:365:1 OR rated:365:2)','Falsch']};
let FILT=FL[SET.filt]?SET.filt:'alle';const FS=()=>FL[FILT][0];const KS=()=>FILT==='alle'?'':'|'+FILT;
async function ankiFill(tiles){const todo=tiles.filter(t=>!AST[t.q]);
  if(todo.length){const acts=[];todo.forEach(t=>{acts.push({action:'findCards',params:{query:t.q}},{action:'findCards',params:{query:t.q+' is:new'}},{action:'findCards',params:{query:t.q+FL.faellig[0]}},{action:'findCards',params:{query:t.q+FL.falsch[0]}})});
    try{for(let i=0;i<acts.length;i+=150){const r=await anki('multi',{actions:acts.slice(i,i+150)},60000);r.forEach((x,j)=>{const k=i+j,t=todo[Math.floor(k/4)];const A=AST[t.q]=AST[t.q]||{};A[['n','neu','due','bad'][k%4]]=arr(x).length})}}catch(e){}}
  tiles.forEach(t=>{const A=AST[t.q];if(!A||A.n==null||!t.b.isConnected)return;const n=A.n||1,gel=A.n-A.neu,bad=Math.min(A.bad||0,gel),ok=Math.max(0,gel-bad);
    const bar=t.b.querySelector('.akx-bar');bar.innerHTML=`<i style="width:${ok/n*100}%;background:#30d158"></i><i style="width:${bad/n*100}%;background:#ff9f0a"></i>`;
    const parts=!gel?[`${A.neu} neu`]:[A.neu?`${gel} gelernt`:'Alles gelernt'];if(bad)parts.push(`${bad} falsch`);if(A.due)parts.push(`${A.due} fällig`);if(gel&&A.neu)parts.push(`${A.neu} neu`);
    const sel=FILT==='faellig'?A.due:FILT==='falsch'?bad:A.n;t.b.classList.toggle('akx-none',FILT!=='alle'&&!sel);
    const f=t.b.querySelector('.f span');f.textContent=(t.own?f.textContent+' · ':'')+parts.join(' · ');
    if(FILT!=='alle'){const sn=t.b.querySelector('.s');sn.textContent=sel?`${sel} ${FILT==='faellig'?'heute fällig':'falsch'} von ${A.n}`:`nichts ${FILT==='faellig'?'fällig':'falsch'} · ${A.n} Fragen`}
    t.b.title=`In Anki: ${A.n} Karten · ${gel} gelernt · ${bad} schon mal falsch (Rot/Orange) · ${A.due} heute fällig · ${A.neu} neu`})}
function filterBox(){const w=E('div','akx-flt');w.append(seg(Object.keys(FL).map(k=>[k,FL[k][1]]),FILT,k=>{FILT=k;SET.filt=k;saveSet();list(false)}));
  E('p','akx-why','Farben wie in Anki: <b style="color:#ff453a">Rot</b> = Katastrophe · <b style="color:#ff9f0a">Orange</b> = falsch · <b style="color:#30d158">Grün</b> = gut · <b style="color:#0a84ff">Blau</b> = sicher. „Falsch“ sind alle Karten, die du in den letzten 12 Monaten mindestens einmal mit Rot oder Orange beantwortet hast. „Heute fällig“ sind die, die Anki heute abfragen will.',w);return w}

/* ---------- Übersicht: Altklausuren | tell.me ---------- */
async function list(back,keepTab){view='list';S=null;const body=E('div');
  const v=show([bar(null),E('h1','akx-h1','Altfragen'),E('p','akx-sub',tab==='mc'?'Alle Altklausuren aus „'+MC+'“. Ergebnisse gehen direkt an Anki.':'tell.me-Fragen je Veranstaltung. Ergebnisse gehen direkt an Anki.'),seg([['mc','Altklausuren'],['tm','tell.me']],tab,k=>{tab=k;list(false)}),filterBox(),body],back);
  legend([['up','wählen'],['ok','öffnen'],['back','schließen']]);
  if(!await checkAnki()){body.append(E('div','akx-card','<h2>Anki ist nicht offen</h2><p class="akx-p">Öffne Anki, dann hier nochmal versuchen. Ergebnisse, die noch warten, gehen danach automatisch raus.</p>'));
    const c=body.lastChild;const r=E('div','akx-row',null,c);const b=E('button','akx-btn','Nochmal versuchen',r);b.dataset.nav=1;const info=E('p','akx-why','Startet dasselbe wie „Alles inkl. Anki aktualisieren“, damit die Verbindung zu Anki wieder steht.',c);
    b.onclick=async()=>{if(b.dataset.busy)return;b.dataset.busy=1;b.textContent='Verbinde mit Anki …';info.textContent='Synchronisiere alles inkl. Anki, das dauert einen Moment.';
      try{if(window.ckRefreshAll)await window.ckRefreshAll()}catch(e){}
      for(let i=0;i<8&&!(await ankiOk());i++)await new Promise(r=>setTimeout(r,1500));
      if(ov)list()};return}
  if(tab==='tm')return listTm(body,back);
  let D;try{D=await decks()}catch(e){body.append(E('p','akx-empty','Konnte die Klausurliste nicht lesen: '+esc(e.message)));return}
  const rp=E('div','akx-card',null,body);const cur=DB.repN||5;
  rp.innerHTML=`<h2>Nur Wiederholer</h2><p class="akx-p">Fragen, die schon in mindestens <span class="akx-cnt" id="akx-rn">${cur}</span> Altklausuren dran waren. Jede Frage nur einmal, die häufigsten zuerst.</p>`;
  const sl=E('div','akx-sl',null,rp);const rg=E('input','akx-rg',null,sl);rg.type='range';rg.min=2;rg.max=10;rg.step=1;rg.value=cur;const tk=E('div','akx-tk',null,sl);
  for(let n=2;n<=10;n++)E('span',null,n+'×',tk);const rc=E('p','akx-why','…',rp);const rr=E('div','akx-row',null,rp);
  const paint=()=>{const n=+rg.value;rg.style.setProperty('--p',((n-2)/8*100)+'%');[...tk.children].forEach((t,i)=>t.classList.toggle('on',i+2===n));rp.querySelector('#akx-rn').textContent=n};paint();
  let ct=null;rg.oninput=()=>{paint();DB.repN=+rg.value;saveDB();clearTimeout(ct);ct=setTimeout(cnt,250)};
  const rb=E('button','akx-btn','Lernmodus',rr);rb.dataset.nav=1;const rb2=E('button','akx-btn s','Prüfungsmodus',rr);rb2.dataset.nav=1;
  const cnt=async()=>{const n=DB.repN||5;try{const ids=await anki('findNotes',{query:repQuery(n)+FS()});if((DB.repN||5)===n)rc.innerHTML=`<span class="akx-cnt">${ids.length}</span> Karten im Stapel · gleiche Fragen werden beim Start zusammengelegt`}catch(e){rc.textContent=''}};cnt();
  const startRep=async mode=>{const n=DB.repN||5;rc.textContent='Lade Fragen …';const it=await notes(repQuery(n));const seen=new Map();
    it.forEach(x=>{const k=squash(x.q).slice(0,160);const o=seen.get(k);if(!o||yk(x.sem[x.sem.length-1]||'')>yk(o.sem[o.sem.length-1]||''))seen.set(k,x)});
    const items=[...seen.values()].sort((a,b)=>b.sem.length-a.sem.length);start({key:'rep:'+n,title:`Wiederholer ab ${n}×`,items,mode,kind:'rep'})};
  rb.onclick=()=>startRep('lern');rb2.onclick=()=>startRep('pruef');
  const TL=[];const by={};D.forEach(d=>(by[yk(d.name)]=by[yk(d.name)]||[]).push(d));
  Object.keys(by).sort((a,b)=>b-a).forEach(y=>{E('div','akx-gh',esc(yName(by[y][0].name)),body);const g=E('div','akx-grid',null,body);
    by[y].forEach(d=>{const s=stand(d.deck+KS(),d.n);TL.push({q:`"deck:${d.deck}"`,own:s.own,b:tile(g,nice(d.name),d.n+' Fragen',s.done,s.ok,d.n,s.foot,()=>startSheet({key:d.deck,q:`"deck:${d.deck}"`,title:nice(d.name),n:d.n,kind:'mc',load:async()=>(await notes(`"deck:${d.deck}"`)).sort((a,b)=>a.num-b.num)}))})})});ankiFill(TL);
  refocus(v,back)}
async function listTm(body,back){const p=E('p','akx-empty','Lade tell.me aus Anki …',body);let I;try{I=await tmIndex()}catch(e){p.textContent='Ging nicht: '+e.message;return}p.remove();
  const TL=[];const rows=dvV().filter(r=>I[r.id]);if(!rows.length){body.append(E('p','akx-empty','Keine tell.me-Karten gefunden.'));return}
  const WO={Pro:'Prolog',W1:'Woche 1',W2:'Woche 2',W3:'Woche 3',Epi:'Epilog'};const grp={};
  rows.forEach(r=>{const k=r.modul+' · '+(WO[r.id.split('-')[1]]||r.woche||'');(grp[k]=grp[k]||[]).push(r)});
  const ord=k=>{const [m,w]=k.split(' · ');return m+'-'+(['Prolog','Woche 1','Woche 2','Woche 3','Epilog'].indexOf(w))};
  Object.keys(grp).sort((a,b)=>ord(a).localeCompare(ord(b))).forEach(k=>{E('div','akx-gh',esc(k),body);const g=E('div','akx-grid',null,body);
    grp[k].sort((a,b)=>a.id.localeCompare(b.id)).forEach(r=>{const n=I[r.id].n,s=stand('tm:'+r.id+KS(),n);TL.push({q:tmQuery(I[r.id].tags),own:s.own,b:tile(g,String(r.titel||r.id).replace(/^[^:]{0,40}:\s*/,''),r.id+' · '+n+' Fragen',s.done,s.ok,n,s.foot,()=>startSheet(tmDef(r)))})})});ankiFill(TL);
  refocus(body.parentNode,back)}
const tmDef=r=>({key:'tm:'+r.id,q:TMIDX&&TMIDX[r.id]?tmQuery(TMIDX[r.id].tags):'',title:String(r.titel||r.id).replace(/^[^:]{0,40}:\s*/,''),sub:r.id+' · tell.me',n:TMIDX&&TMIDX[r.id]?TMIDX[r.id].n:0,kind:'tm',load:async()=>notes(tmQuery((await tmIndex())[r.id].tags))});
let lastKey=null;
function refocus(v,back){if(!back||!lastKey)return;const t=[...ov.querySelectorAll('[data-nav]')].findIndex(x=>x.dataset.key===lastKey||x.textContent.includes(lastKey));if(t>=0)focusNav(t)}
function startSheet(d){view='start';lastKey=d.title;const p=DB.prog[d.key+KS()],r=DB.res[d.key+KS()];const c=E('div','akx-card');
  c.innerHTML=`<p class="akx-p">${esc(d.sub||(d.kind==='tm'?'tell.me':'Altklausur'))} · ${d.n} Fragen</p><p class="akx-p" style="margin-top:6px">${r?`Zuletzt am ${new Date(r.at).toLocaleDateString('de-DE')}: <b style="color:#f5f5f7">${r.ok} von ${r.n}</b> richtig (${Math.round(r.ok/r.n*100)} %)${r.mode==='pruef'?' im Prüfungsmodus':''}.`:'Hier noch nicht gekreuzt.'}${d.q&&AST[d.q]&&AST[d.q].n!=null?` In Anki: ${AST[d.q].n-AST[d.q].neu} von ${AST[d.q].n} gelernt, ${AST[d.q].bad||0} schon mal falsch, ${AST[d.q].due} heute fällig.`+(FILT!=='alle'?` <b style="color:#f5f5f7">Gekreuzt werden nur die ${FILT==='faellig'?'heute fälligen':'falschen'} (${FILT==='faellig'?AST[d.q].due:AST[d.q].bad||0}).</b>`:''):''}</p>`;
  const row=E('div','akx-row',null,c);const info=E('p','akx-why','',c);
  const go=(mode,resume)=>async()=>{info.textContent='Lade Fragen aus Anki …';try{const items=await d.load();start({key:d.key,title:d.title,items,mode,kind:d.kind,resume})}catch(e){info.textContent='Ging nicht: '+e.message}};
  if(p){const b=E('button','akx-btn',`Weitermachen bei Frage ${p.i+1}`,row);b.dataset.nav=1;b.onclick=go(p.mode,true)}
  const b1=E('button','akx-btn'+(p?' s':''),'Lernmodus',row);b1.dataset.nav=1;b1.onclick=go('lern');
  const b2=E('button','akx-btn s','Prüfungsmodus',row);b2.dataset.nav=1;b2.onclick=go('pruef');
  E('p','akx-foot','Lernmodus: nach jeder Frage Auflösung und Erklärung, oben rechts deine Quote. Prüfungsmodus: Uhr läuft, Auflösung erst am Ende. In beiden Fällen gehen die Ergebnisse an Anki.',c);
  show([bar({label:'‹  Übersicht',fn:()=>list(true)}),E('h1','akx-h1',esc(d.title)),E('p','akx-sub',''),c]);focusNav(0);legend([['up','wählen'],['ok','starten'],['back','zurück']])}

/* ---------- Kreuzen ---------- */
function start(o){o.key=o.key+KS();const p=o.resume&&DB.prog[o.key];
  S={key:o.key,title:o.title,kind:o.kind,mode:o.mode,items:o.items,i:0,a:[],round:'main',start:Date.now(),acc:0};
  if(p&&p.ids&&p.ids.length===o.items.length){S.i=Math.min(p.i,o.items.length-1);S.a=p.a||[];S.acc=p.acc||0}
  if(!S.items.length){isl('err','Keine Fragen gefunden');return}
  delete DB.prog[o.key];saveDB();ask()}
function saveProg(){if(!S||S.round!=='main'||S.done)return;if(!S.a.some(Boolean))return;
  DB.prog[S.key]={i:S.i,a:S.a,mode:S.mode,ids:S.items.map(x=>x.nid),acc:S.acc+(Date.now()-S.start)};saveDB()}
const elapsed=()=>S.acc+(Date.now()-S.start);
const clock=ms=>{const s=Math.floor(ms/1000),h=Math.floor(s/3600);return `${h?h+':':''}${String(Math.floor(s/60)%60).padStart(h?2:1,'0')}:${String(s%60).padStart(2,'0')}`};
let tick=null,opt=-1,phase='q',t0=0;
const optPad=k=>SET.showPad&&(SET.pad[LET[k]]||[])[0];
function ask(back){view='q';phase='q';opt=-1;clearInterval(tick);const it=S.items[S.i];prefetch(S.items[S.i+1]);
  const sc=E('span','akx-score','');sc.id='akx-sc';
  const top=bar({label:'‹  Übersicht',fn:()=>{saveProg();list(true)}},sc);
  const tt=E('div','akx-top');E('div','t',`<b>${esc(S.round==='fehler'?'Fehler-Runde · '+S.title:S.title)}</b><small>Frage ${S.i+1} von ${S.items.length} · ${S.mode==='pruef'?'Prüfungsmodus':'Lernmodus'}</small>`,tt);
  const mini=E('div','akx-mini');const N=S.items.length;if(N<=200)for(let k=0;k<N;k++){const i=E('i',null,null,mini);const a=S.a[k];if(a)i.className=S.mode==='pruef'?'x':a.ok?'ok':'no';else if(k===S.i)i.className='cur'}
  const c=E('div','akx-card');const m=E('div','akx-meta',null,c);
  if(it.sem.length>1)E('span','akx-chip n',`kam in ${it.sem.length} Klausuren`,m);if(it.ver)E('span','akx-chip',esc(it.ver),m);
  const qp=E('div','akx-q',null,c);qp.append(html(it.q));const os=E('div','akx-opts',null,c);
  it.opts.forEach((t,k)=>{const b=E('button','akx-opt',null,os);const lt=E('span','lt',null,b);E('b',null,LET[k],lt);const pk=optPad(k);if(pk)E('kbd',null,esc(padShort(pk)),lt);
    const sp=E('span','tx',null,b);sp.append(html(t));if(it.exp&&it.exp[k]){const xp=E('span','xp',null,sp);xp.append(html(it.exp[k]))}b.onclick=()=>{pick(k);lock()}});
  E('div','akx-after',null,c);show([top,tt,mini,c],back);t0=Date.now();score();
  tick=setInterval(score,1000);legend([['A','A–E'],['up','wählen'],['ok','einloggen'],['undo','zurück'],['back','Übersicht']])}
function score(){const sc=ov&&ov.querySelector('#akx-sc');if(!sc||!S)return;
  if(S.mode==='pruef'){sc.textContent='⏱ '+clock(elapsed());sc.style.color='#f5f5f7';return}
  const d=S.a.filter(Boolean),ok=d.filter(x=>x.ok).length;if(!d.length){sc.textContent='– %';sc.style.color='#8e8e93';return}
  const p=Math.round(ok/d.length*100);sc.textContent=p+' % richtig';sc.style.color=p>=PASS+10?'#30d158':p>=PASS?'#ffd60a':'#ff453a'}
function pick(k){if(phase!=='q')return;opt=k;ov.querySelectorAll('.akx-opt').forEach((b,j)=>b.classList.toggle('sel',j===k));const s=ov.querySelector('.akx-opt.sel');if(s)s.scrollIntoView({block:'nearest',behavior:'smooth'})}
function moveOpt(d){const n=S.items[S.i].opts.length;pick(opt<0?(d>0?0:n-1):(opt+d+n)%n)}
function suggest(ok,sec,nid){if(!ok)return 1;if(sec>SET.hard)return 2;if(sec<SET.easy&&(DB.hist[nid]||0)>0)return 4;return 3}
function lock(){if(phase!=='q'||opt<0)return;const it=S.items[S.i],ok=opt===it.ans,sec=(Date.now()-t0)/1000;const g=suggest(ok,sec,it.nid);
  S.a[S.i]={pick:opt,ok,sec:Math.round(sec),sug:g,grade:null};
  if(S.mode==='pruef'){ov.querySelectorAll('.akx-opt').forEach((b,j)=>{b.classList.remove('sel');b.classList.toggle('picked',j===opt)});phase='x';setTimeout(next,280);return}
  phase='a';clearInterval(tick);score();
  ov.querySelectorAll('.akx-opt').forEach((b,j)=>{b.disabled=true;b.classList.remove('sel');if(j===it.ans)b.classList.add('right','open');else if(j===opt)b.classList.add('wrong','open');else b.classList.add('dim')});
  const a=ov.querySelector('.akx-after');E('p','akx-verd',ok?'Richtig':'Falsch · richtig ist '+LET[it.ans],a).style.color=ok?'#30d158':'#ff453a';
  if(!it.exp&&it.exp1){const x=E('div','akx-xp1',null,a);x.append(html(it.exp1))}
  if(ok){const gr=E('div','akx-gr',null,a);[['○','Nochmal'],['△','Schwer'],['□','Gut'],['✕','Leicht']].forEach(([k,l],j)=>{const b=E('button','akx-g c'+(j+1)+(j+1===g?' sug':''),`<span class="k">${pad.on?esc(padShort((SET.pad['g'+(j+1)]||[])[0]||'')||k):esc(keyName((SET.keys['g'+(j+1)]||[''])[0]||''))}</span><span class="l">${l}</span><span class="i">${j+1===g?'Vorschlag · ':''}${['Katastrophe','falsch','gut','sicher'][j]}</span>`,gr);b.onclick=()=>grade(j+1)});
    E('p','akx-why',['',`Richtig, aber ${Math.round(sec)} s gebraucht (über ${SET.hard} s), deshalb Schwer.`,'Richtig in normalem Tempo, deshalb Gut.',`Richtig in ${Math.round(sec)} s und schon früher gewusst, deshalb Leicht.`][g-1]+` ${bindLabel('ok')} nimmt den Vorschlag.`,a);
    legend([['g1','Nochmal'],['g2','Schwer'],['g3','Gut'],['g4','Leicht'],['ok','Vorschlag']])}
  else{E('p','akx-why',`Zählt als falsch und geht als „Nochmal“ an Anki. Am Ende siehst du alle Fehler noch einmal. ${bindLabel('ok')} = weiter.`,a);legend([['ok','weiter'],['back','Übersicht']])}
  requestAnimationFrame(()=>a.classList.add('show'));setTimeout(()=>a.scrollIntoView({block:'nearest',behavior:'smooth'}),220)}
function grade(g){if(phase!=='a')return;const r=S.a[S.i];r.grade=r.ok?g:1;commit(S.items[S.i],r);phase='x';setTimeout(next,220)}
function commit(it,r){send(it.cid,r.grade);if(r.ok)DB.hist[it.nid]=(DB.hist[it.nid]||0)+1;r.sent=1}
function next(){if(S.i<S.items.length-1){S.i++;saveProg();ask()}else finish()}
function undo(){if(S.i===0||phase!=='q')return;S.i--;const r=S.a[S.i];
  if(r&&r.sent){const it=S.items[S.i];if(!unsend(it.cid))isl('warn','War schon an Anki geschickt, zählt dort trotzdem');if(r.ok&&DB.hist[it.nid])DB.hist[it.nid]--}
  S.a[S.i]=undefined;saveProg();ask(true)}

/* ---------- Ergebnis ---------- */
function finish(){clearInterval(tick);S.done=true;Object.keys(AST).forEach(k=>delete AST[k]);const A=S.a.filter(Boolean),ok=A.filter(x=>x.ok).length,n=S.items.length,pct=Math.round(ok/Math.max(1,n)*100);
  if(S.mode==='pruef')S.items.forEach((it,k)=>{const r=S.a[k];if(r&&!r.sent){r.grade=r.sug;commit(it,r)}});
  if(S.round==='main'){DB.res[S.key]={at:Date.now(),n,ok,mode:S.mode,ms:elapsed()};delete DB.prog[S.key];saveDB()}
  flush();view='done';
  const c=E('div','akx-card');E('p','akx-p',`${S.mode==='pruef'?'Prüfungsmodus':'Lernmodus'} · ${clock(elapsed())}`,c);E('div','akx-big',`${ok} / ${n}`,c);
  E('p','akx-p',`${pct} % richtig`+(S.round==='main'&&S.kind!=='tm'?(pct>=PASS?` · bestanden (Grenze ${PASS} %)`:` · bestanden wäre ab ${Math.ceil(n*PASS/100)} richtigen`):''),c).style.color=pct>=PASS?'#30d158':'#ff9f0a';
  const sm=E('div','akx-sum',null,c);['Nochmal','Schwer','Gut','Leicht'].forEach((l,j)=>E('div',null,`<b>${A.filter(r=>r.grade===j+1).length}</b><small>${l}</small>`,sm));
  E('p','akx-why',`Alles ist an Anki gegangen${Q.length?' oder wartet, bis Anki offen ist':''}. Die falschen kommen in Anki bald wieder dran.`,c);
  const row=E('div','akx-row',null,c);const wrong=S.items.map((it,k)=>[it,S.a[k]]).filter(([,r])=>r&&!r.ok);
  if(wrong.length){const b=E('button','akx-btn',`Fehler-Runde (${wrong.length})`,row);b.dataset.nav=1;b.onclick=()=>{const key=S.key,title=S.title,kind=S.kind;
    S={key,title,kind,mode:'lern',items:wrong.map(([it])=>it),i:0,a:[],round:'fehler',start:Date.now(),acc:0};ask()}}
  if(window.ckRefreshAll){const b=E('button','akx-btn s','In Notenprognose übernehmen',row);b.dataset.nav=1;b.onclick=()=>{closeOv();setTimeout(()=>window.ckRefreshAll(),500)}}
  const bo=E('button','akx-btn s','Zur Übersicht',row);bo.dataset.nav=1;bo.onclick=()=>list(true);
  if(wrong.length){E('div','akx-gh','Deine Fehler',c);const ul=E('ul','akx-list',null,c);
    wrong.forEach(([it,r])=>{const li=E('li',null,null,ul);const t=E('div',null,null,li);t.append(html(it.q));t.querySelectorAll('.akx-img').forEach(i=>i.remove());
      E('small',null,`Deine Antwort ${LET[r.pick]} · richtig ${LET[it.ans]}: ${esc(it.opts[it.ans].replace(/<[^>]*>/g,''))}`,li)})}
  show([bar({label:'‹  Übersicht',fn:()=>list(true)}),E('h1','akx-h1',esc(S.round==='fehler'?'Fehler-Runde · '+S.title:S.title)),E('p','akx-sub','Ergebnis'),c]);focusNav(0);legend([['up','wählen'],['ok','auswählen'],['back','Übersicht']])}

/* ---------- Einstellungen ---------- */
let cap=null,setBack='list';
function settings(){if(view!=='set')setBack=view;view='set';const prev=setBack;
  const back=()=>{cap=null;prev==='q'&&S&&!S.done?ask(true):prev==='done'&&S?finish():prev==='start'?list(true):list(true)};
  const body=E('div');const gh=t=>E('div','akx-gh',t,body);const grp=()=>E('div','akx-grp',null,body);
  const row=(g,t,sm)=>{const r=E('div','akx-r',null,g);const l=E('div',null,esc(t),r);if(sm)E('small',null,esc(sm),l);return r};
  gh('Controller');const g1=grp();const tb=E('div','akx-test',null,g1);tb.id='akx-padtest';padTest(tb);
  const r0=row(g1,'Controller-Knopf neben A–E zeigen','Zeigt den Knopf, den du unten bei „Antwort A–E“ zugeordnet hast');const sw0=E('input','akx-sw',null,r0);sw0.type='checkbox';sw0.checked=SET.showPad;sw0.onchange=()=>{SET.showPad=sw0.checked;saveSet()};
  E('p','akx-foot','Belegung wie in deinem Contanki-Profil. Tipp: In Contanki die Belegung „Focus Main Window“ leeren, sonst springt Anki beim Drücken nach vorne.',body);
  gh('Tasten und Knöpfe');const g2=grp();
  ACTS.forEach(([a,l])=>{const r=row(g2,l);const bd=E('div','bd',null,r);
    (SET.keys[a]||[]).forEach((x,i)=>{const b=E('button','akx-key',esc(keyName(x)),bd);b.title='Rechtsklick: entfernen';b.oncontextmenu=e=>{e.preventDefault();SET.keys[a].splice(i,1);saveSet();settings()}});
    (SET.pad[a]||[]).forEach((x,i)=>{const b=E('button','akx-key pad',esc(padShort(x)),bd);b.title=padName(x)+' · Rechtsklick: entfernen';b.oncontextmenu=e=>{e.preventDefault();SET.pad[a].splice(i,1);saveSet();settings()}});
    const on=t=>cap&&cap.a===a&&cap.t===t;
    const kb=E('button','akx-key add'+(on('k')?' cap':''),on('k')?'Taste drücken …':'+ Taste',bd);kb.onclick=()=>{cap={a,t:'k'};settings()};
    const pb=E('button','akx-key add'+(on('p')?' cap':''),on('p')?'Knopf drücken …':'+ Knopf',bd);pb.onclick=()=>{cap={a,t:'p'};settings()}});
  E('p','akx-foot','Auf „+ Taste“ oder „+ Knopf“ klicken, dann drücken. Rechtsklick auf eine Belegung entfernt sie. Eine Taste gehört immer nur zu einer Aktion.',body);
  gh('Kreuzen');const g3=grp();const r1=row(g3,'Antwort-Taste loggt sofort ein','Sonst erst auswählen, dann mit Einloggen bestätigen');const sw=E('input','akx-sw',null,r1);sw.type='checkbox';sw.checked=SET.instant;sw.onchange=()=>{SET.instant=sw.checked;saveSet()};
  [['hard','„Schwer“ vorschlagen ab','wenn richtig, aber langsam',20,180],['easy','„Leicht“ vorschlagen unter','wenn richtig, schnell und schon früher gewusst',5,40]].forEach(([k,l,sm,mn,mx])=>{const r=row(g3,l,sm);const w=E('div','bd',null,r);w.style.alignItems='center';
    const o=E('span','akx-cnt','',w);const rg=E('input','akx-rg',null,w);rg.type='range';rg.min=mn;rg.max=mx;rg.value=SET[k];const u=()=>{o.textContent=rg.value+' s';rg.style.setProperty('--p',((rg.value-mn)/(mx-mn)*100)+'%')};u();rg.oninput=()=>{SET[k]=+rg.value;saveSet();u()}});
  const rw=E('div','akx-row',null,body);const rs=E('button','akx-btn s','Alles auf Standard',rw);rs.onclick=()=>{SET=JSON.parse(JSON.stringify(DEF));saveSet();settings()};
  E('p','akx-foot',Q.length?`${Q.length} Bewertungen warten noch auf Anki.`:'Keine Bewertungen offen.',body);
  const v=show([bar({label:'‹  Zurück',fn:back}),E('h1','akx-h1','Einstellungen'),E('p','akx-sub','Altfragen und tell.me · gelten nur auf diesem Mac'),body]);legend([['back','zurück']])}
function padTest(el){el=el||ov&&ov.querySelector('#akx-padtest');if(!el)return;
  if(pad.err){el.innerHTML='Diese App darf den Controller nicht lesen ('+esc(pad.err)+'). Bitte Tastatur nehmen.';return}
  if(!pad.on){el.innerHTML='<span class="big">Kein Controller</span>Einschalten und einmal einen Knopf drücken, während dieses Fenster vorne ist.';return}
  const l=pad.last;const what=ph=>{const a=actFor(l,ph);return a?ACTS.find(x=>x[0]===a)[1]:'nichts'};
  el.innerHTML=`<span class="big">${esc(pad.id.replace(/\(.*?\)/g,'').trim()||'Controller')}</span>`+(l?`Gedrückt: <b>${esc(padName(l))}</b><br>Beim Kreuzen: <b>${esc(what('q'))}</b> · nach dem Einloggen: <b>${esc(what('a'))}</b> · in Listen: <b>${esc(what('nav'))}</b>`:'Erkannt. Drück einen Knopf zum Testen.')}

/* ---------- Eingabe ---------- */
const PH={q:['A','B','C','D','E','F','up','down','ok','undo','back'],a:['g1','g2','g3','g4','ok','back'],nav:['up','down','ok','back']};
function actFor(code,ph,isKey){const M=isKey?SET.keys:SET.pad;const L=PH[ph]||PH.nav;
  if(ph==='a'){for(const a of ['g1','g2','g3','g4'])if((M[a]||[]).includes(code))return a}
  for(const a of L)if((M[a]||[]).includes(code))return a;return null}
const curPh=()=>view==='q'?(phase==='a'?'a':phase==='q'?'q':'x'):'nav';
let kf=-1;
function focusNav(i){const n=[...ov.querySelectorAll('[data-nav]')];if(!n.length)return;kf=Math.max(0,Math.min(n.length-1,i));n.forEach((x,j)=>x.classList.toggle('akx-kf',j===kf));n[kf].scrollIntoView({block:'nearest',behavior:'smooth'})}
function act(a){if(!ov||!a)return;const ph=curPh();if(ph==='x')return;
  if(ph==='nav'){if(a==='up')focusNav(kf<0?0:kf-1);else if(a==='down')focusNav(kf<0?0:kf+1);else if(a==='ok'){const n=[...ov.querySelectorAll('[data-nav]')];if(n[Math.max(0,kf)])n[Math.max(0,kf)].click()}
    else if(a==='back'){if(view==='list')closeOv();else ov.querySelector('.akx-hd .akx-ib').click()}return}
  if(a==='back'){ov.querySelector('.akx-hd .akx-ib').click();return}
  if(ph==='q'){if(LET.includes(a)){const k=LET.indexOf(a);if(k<S.items[S.i].opts.length){pick(k);if(SET.instant)lock()}}else if(a==='up')moveOpt(-1);else if(a==='down')moveOpt(1);else if(a==='ok')lock();else if(a==='undo')undo();return}
  if(ph==='a'){const r=S.a[S.i];if(!r.ok){if(a==='ok'||/^g/.test(a))grade(1);return}if(/^g/.test(a))grade(+a[1]);else if(a==='ok')grade(r.sug)}}
function onKey(e){if(!ov)return;const tg=(document.activeElement||{}).tagName||'';
  if(cap&&cap.t==='k'){e.preventDefault();e.stopPropagation();const a=cap.a,kk=e.key.length===1?e.key.toLowerCase():e.key;Object.keys(SET.keys).forEach(x=>{if(x!==a)SET.keys[x]=(SET.keys[x]||[]).filter(k=>k!==kk)});SET.keys[a]=(SET.keys[a]||[]).filter(k=>k!==kk).concat(kk);saveSet();cap=null;settings();return}
  if(tg==='INPUT'&&/Arrow/.test(e.key))return;if(e.metaKey||e.ctrlKey||e.altKey)return;
  const k=e.key.length===1?e.key.toLowerCase():e.key;const a=actFor(k,curPh(),true);
  e.stopPropagation();if(a){e.preventDefault();act(a)}}
let prevB=[],prevA=[];
function padLoop(){if(!ov)return;let pads=[];try{pads=[...(navigator.getGamepads?navigator.getGamepads():[])].filter(Boolean);pad.err=''}catch(e){pad.err=e.message||'gesperrt'}
  const was=pad.on;pad.on=pads.length>0;if(pad.on)pad.id=pads[0].id;if(was!==pad.on){drawStatus();padTest()}
  if(pad.on){const p=pads[0];const hit=c=>{pad.last=c;padTest();if(cap&&cap.t==='p'){const a=cap.a;SET.pad[a]=(SET.pad[a]||[]).filter(x=>x!==c).concat(c);saveSet();cap=null;settings();return}act(actFor(c,curPh(),false))};
    p.buttons.forEach((b,k)=>{const on=b.pressed||b.value>.5;if(on&&!prevB[k])hit('b'+k);prevB[k]=on});
    p.axes.forEach((v,k)=>{const s=v<-.6?'-':v>.6?'+':'';if(s&&s!==prevA[k])hit('a'+k+s);prevA[k]=s})}
  requestAnimationFrame(padLoop)}
/* Controller verbunden: Hinweis in der Notch, wie bei AirPods */
let lastPadNote=0;
addEventListener('gamepadconnected',e=>{pad.on=true;drawStatus();padTest();if(Date.now()-lastPadNote<20000)return;lastPadNote=Date.now();
  const n=String(e.gamepad&&e.gamepad.id||'').replace(/\(.*?\)/g,'').replace(/Wireless Controller/i,'').trim();
  if(window.ckIsland)window.ckIsland('big',{kind:'ok',title:'🎮 Controller verbunden',lines:[(n||'Controller')+' · bereit zum Kreuzen'],ms:3200})});
addEventListener('gamepaddisconnected',()=>{pad.on=false;drawStatus();padTest();if(window.ckIsland)window.ckIsland('mini',{kind:'warn',text:'🎮 Controller getrennt',ms:2200})});

/* ---------- Einstiege ---------- */
window.ckAltklausuren=t=>{tab=t||tab;openOv();list()};
window.ckTellme=async R=>{tab='tm';openOv();view='load';const p=E('p','akx-empty','Lade tell.me-Fragen aus Anki …');show([bar({label:'‹  Übersicht',fn:()=>list(true)}),E('h1','akx-h1',esc(String(R.titel||R.id).replace(/^[^:]{0,40}:\s*/,''))),p]);
  if(!await checkAnki()){p.textContent='Anki ist nicht offen. Bitte Anki öffnen und nochmal.';return}
  try{const I=await tmIndex();if(!I[R.id]){p.textContent='Für diese Veranstaltung gibt es keine tell.me-Karten.';return}startSheet(tmDef(R))}catch(e){p.textContent='Ging nicht: '+e.message}};
window.ckSheetActs=(R,acts)=>{if(!window.ckAnki&&!window.CK_ANKI_PROXY)return;const b=document.createElement('button');b.type='button';b.className='s';b.textContent='tell.me kreuzen';b.title='tell.me-Fragen dieser Veranstaltung kreuzen, Ergebnis geht direkt an Anki';
  b.onclick=()=>{if(window.ckUI)window.ckUI.closeOv(true);window.ckTellme(R)};acts.prepend(b)};
const cardCss=`#altklausuren .akx-c-row{display:flex;gap:10px;flex-wrap:wrap;margin-top:14px}
#altklausuren .akx-c-row button{all:unset;cursor:pointer;font:600 14.5px -apple-system,BlinkMacSystemFont,system-ui,sans-serif;border-radius:12px;padding:11px 16px;display:inline-flex;gap:7px;align-items:center;transition:transform .12s cubic-bezier(.32,.72,0,1),background .2s cubic-bezier(.32,.72,0,1)}
#altklausuren .akx-c-row button:active{transform:scale(.96)}
#altklausuren .akx-c-row .p{background:#0a84ff;color:#fff}#altklausuren .akx-c-row .p:hover{background:#2491ff}
#altklausuren .akx-c-row .s{background:rgba(120,120,128,.24);color:#f5f5f7}#altklausuren .akx-c-row .s:hover{background:rgba(120,120,128,.36)}
html.ck-light #altklausuren .akx-c-row .s{color:#1d1d1f}
#altklausuren .akx-c-sub{margin:2px 0 0;color:#98989d;font-size:14px}`;
function card(){const host=document.getElementById('stundenplan');if(!host)return;if(!document.getElementById('akx-card-css')){const st=document.createElement('style');st.id='akx-card-css';st.textContent=cardCss;document.head.append(st)}
  let s=document.getElementById('altklausuren');if(!s){s=document.createElement('section');s.className='ck-glass ck-sec';s.id='altklausuren';host.after(s)}
  const r=Object.entries(DB.res).filter(([k])=>!k.startsWith('tm:')).sort((a,b)=>b[1].at-a[1].at)[0];
  s.innerHTML=`<h2>Altfragen kreuzen</h2><p class="akx-c-sub">43 Altklausuren und alle tell.me-Fragen, mit Controller. Ergebnis geht direkt in Anki.${r?` Zuletzt: ${esc(r[0].startsWith('rep:')?'Wiederholer':nice(r[0].split('::').pop()))}, ${Math.round(r[1].ok/r[1].n*100)} %.`:''}</p><div class="akx-c-row"><button class="p" type="button">Altklausuren</button><button class="s" type="button">tell.me</button></div>`;
  const [b1,b2]=s.querySelectorAll('button');b1.onclick=()=>window.ckAltklausuren('mc');b2.onclick=()=>window.ckAltklausuren('tm')}
let tries=0;const boot=()=>{if(window.ckAnki||window.CK_ANKI_PROXY)card();else if(++tries<40)setTimeout(boot,800)};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot);else boot();
setInterval(()=>{if(Q.length&&!flushing)flush()},60000);
})();
/* CK-ALTKLAUSUREN-ENDE */
