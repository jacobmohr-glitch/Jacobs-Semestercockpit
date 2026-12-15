/* Mini-Laufzeit für die dash-API, damit das Cockpit ohne Daten-Typ läuft */
(function(){
const D={},calcs={},draws={},od=[],mounted=new Map();
window.dash={calc:(n,o)=>{calcs[n]=o},draw:(n,f)=>{draws[n]=f},data:n=>D[n]||{status:'loading'},onData:f=>od.push(f),
  redraw:n=>run(n)};
function run(only){
  for(const n in draws){if(only&&n!==only)continue;document.querySelectorAll('[data-draw="'+n+'"]').forEach(el=>{const f=draws[n];
    try{if(typeof f==='function')f(el);else{if(!mounted.has(el)){mounted.set(el,f.mount?f.mount(el):null)}f.update&&f.update(el,mounted.get(el))}}catch(e){console.error(n,e)}})}}
window.ckSetData=function(sets){for(const k in sets)D[k]={status:'ok',data:sets[k]};
  for(const n in calcs){const c=calcs[n];try{D[n]={status:'ok',data:c.fn(...c.inputs.map(i=>(D[i]&&D[i].data)||[]))}}catch(e){console.error(n,e);D[n]={status:'error'}}}
  run();od.forEach(f=>{try{f()}catch(e){console.error(e)}})};
})();
