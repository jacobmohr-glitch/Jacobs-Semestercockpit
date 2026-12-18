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
async function ankiConnect(action,params,t=20000){const f=CACHE+'/req.json';await fs.writeFile(f,JSON.stringify({action,version:6,params:params||{}}),'utf8');
  const r=await sh(`curl -s -m ${Math.round(t/1000)} -X POST http://127.0.0.1:8765 -d @${q(f)}`,t+5000);if(r.code!==0||!r.stdout)throw new Error('ANKI_ZU');const j=JSON.parse(r.stdout);if(j.error)throw new Error(j.error);return j.result}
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
const APP_VER='202612180135',APP_NUM='1.43';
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
const CK_VERSION='202612180135';const UPD_URL='https://raw.githubusercontent.com/jacobmohr-glitch/Jacobs-Semestercockpit/main/version.json';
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
