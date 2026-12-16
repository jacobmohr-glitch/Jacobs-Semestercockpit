"""Semester-Cockpit (Web): neue Verlaufszeile aus veranstaltungen.csv + querschnitt.csv berechnen.
Aufruf:  python3 verlauf.py veranstaltungen.csv querschnitt.csv verlauf.csv   (verlauf.csv wird ergänzt bzw. die heutige Zeile ersetzt)
Gleiches Noten-Modell wie im Cockpit."""
import csv,sys,datetime
def num(x):
    try: return float(str(x).replace(',','.'))
    except: return 0.0
vp,qp,hp=sys.argv[1:4]
rows=list(csv.DictReader(open(vp,encoding='utf-8')));qrows=list(csv.DictReader(open(qp,encoding='utf-8')))
BASIS,SPANNE=0.35,0.60
def ls(r): return max(0,round(num(r['anki_gelernt'])*.35+num(r['anki_trefferquote'])*.15+num(r['tellme_sicher'])*.30+num(r['altfragen_sicher'])*.10+(10 if r['erklaert']=='1' else 0)-num(r['fehler'])*5))
def lq(r): return min(100,round(num(r['anki_gelernt'])*.5+num(r['tellme_sicher'])*.4+(10 if r['erklaert']=='1' else 0)))
heute=datetime.date.today().isoformat()
def had(r):  # laut Stundenplan schon dran (heute eingeschlossen); ohne Termin = gehabt
    t=str(r.get('termin') or '')[:10]
    return not (len(t)==10 and t[4]=='-' and t[7]=='-') or t<=heute
hr=[r for r in rows if had(r)]
Lm=sum(ls(r) for r in hr)/max(1,len(hr));tot=0.0;nm=0
for m in ['M17','M18','M19','M20']:
    a=[r for r in hr if r['modul']==m]
    if not a: continue
    ws=[(num(r['schnitt_gesamt'])+num(r['schnitt_s23']))/2 for r in a]; S=sum(ws)
    tot+=20*(sum(w*ls(r) for r,w in zip(a,ws))/S if S else sum(ls(r) for r in a)/len(a)); nm+=1
qw=[max(1,num(r['summe'])) for r in qrows]
Lq=sum(w*lq(r) for r,w in zip(qrows,qw))/sum(qw) if qrows else Lm
Lw=(tot+40*Lq)/(20*nm+40)   # Ist-Stand: nur Module/Veranstaltungen, die schon dran waren, + Querschnitt
pkt=120*(BASIS+SPANNE*Lw/100);pz=pkt/120*100
note=1 if pz>=90 else 2 if pz>=80 else 3 if pz>=70 else 4 if pz>=60 else 5
heute=datetime.date.today().isoformat();VF=['datum','lernstand','lernstand_gewichtet','punkte','prozent','note','qs','basis']
try: alt=list(csv.DictReader(open(hp,encoding='utf-8')))
except FileNotFoundError: alt=[]
alt=[r for r in alt if r['datum']!=heute]+[{'datum':heute,'lernstand':round(Lm,1),'lernstand_gewichtet':round(Lw,1),'punkte':round(pkt,1),'prozent':round(pz,1),'note':note,'qs':round(Lq,1),'basis':'gehabt'}]
with open(hp,'w',newline='',encoding='utf-8') as f:
    w=csv.DictWriter(f,fieldnames=VF);w.writeheader();w.writerows(sorted(alt,key=lambda r:r['datum']))
print(f'{heute}: Lernstand {Lw:.1f}, ≈ {pkt:.0f}/120 Punkte, Note {note}')
