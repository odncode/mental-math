{
'use strict';
const VERSION='0.3.2';
const C=E.C,$=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const mean=E.u.mean,sec=ms=>(ms/1000).toFixed(1)+'s',fmt=E.u.fmt;
const S={rounds:[],meta:{}};E.S=S;
let R=null,LS=null;

/* ---------- storage ---------- */
const store={db:null,ok:false,mem:{rounds:new Map(),meta:new Map()},
  async open(){try{this.db=await new Promise((res,rej)=>{const r=indexedDB.open('mental-math',1);
    r.onupgradeneeded=()=>{const d=r.result;if(!d.objectStoreNames.contains('rounds'))d.createObjectStore('rounds',{keyPath:'id'});if(!d.objectStoreNames.contains('meta'))d.createObjectStore('meta')};
    r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error);r.onblocked=()=>rej(new Error('blocked'))});this.ok=true}catch(e){this.ok=false}},
  tx(n,mode,fn){return new Promise((res,rej)=>{const t=this.db.transaction(n,mode);const q=fn(t.objectStore(n));t.oncomplete=()=>res(q&&q.result);t.onerror=()=>rej(t.error);t.onabort=()=>rej(t.error)})},
  async rounds(){return this.ok?(await this.tx('rounds','readonly',s=>s.getAll()))||[]:[...this.mem.rounds.values()]},
  async putRound(r){if(this.ok)await this.tx('rounds','readwrite',s=>s.put(r));else this.mem.rounds.set(r.id,r)},
  async meta(){if(!this.ok)return Object.fromEntries(this.mem.meta);const k=await this.tx('meta','readonly',s=>s.getAllKeys()),v=await this.tx('meta','readonly',s=>s.getAll());const o={};(k||[]).forEach((x,i)=>o[x]=v[i]);return o},
  async setMeta(k,v){if(this.ok)await this.tx('meta','readwrite',s=>s.put(v,k));else this.mem.meta.set(k,v)},
  async clear(){if(this.ok){await this.tx('rounds','readwrite',s=>s.clear());await this.tx('meta','readwrite',s=>s.clear())}else{this.mem.rounds.clear();this.mem.meta.clear()}}};
async function saveMeta(){try{for(const[k,v]of Object.entries(S.meta))await store.setMeta(k,JSON.parse(JSON.stringify(v)))}catch(e){toast('Could not save progress')}}

/* ---------- screens ---------- */
const SCREENS=['home','round','results','lesson','stats','data'];
function show(id){for(const s of SCREENS)$(s).classList.toggle('hidden',s!==id);window.scrollTo(0,0)}
function toast(m){const t=$('toast');t.textContent=m;t.classList.add('on');clearTimeout(toast.h);toast.h=setTimeout(()=>t.classList.remove('on'),2800)}

const FLAG=`<svg class="flag" viewBox="0 0 40 40" aria-label="Finish"><circle cx="20" cy="20" r="19" fill="var(--gold)"/><circle cx="20" cy="20" r="15.5" fill="none" stroke="var(--card)" stroke-opacity=".55" stroke-width="1.2"/>
<path d="M14 10v21" stroke="var(--card)" stroke-width="2.2" stroke-linecap="round"/><path d="M15 11h12l-3 4.5 3 4.5H15z" fill="var(--card)"/></svg>`;

function trend(scores,goal){
  if(scores.length<2)return'<p class="muted small">Your trend line appears after 2 rounds.</p>';
  const s=scores.slice(-40),W=300,H=100,P=6,ma=s.map((_,i)=>mean(s.slice(Math.max(0,i-4),i+1)));
  const lo=Math.max(0,Math.min(...s)-3),hi=Math.max(...s,goal||0)+3;
  const x=i=>P+(W-2*P)*i/(s.length-1),y=v=>H-P-(H-2*P)*(v-lo)/((hi-lo)||1),pts=a=>a.map((v,i)=>x(i).toFixed(1)+','+y(v).toFixed(1)).join(' ');
  return`<svg class="trend" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-label="Score trend">${goal?`<line class="gl" x1="0" x2="${W}" y1="${y(goal)}" y2="${y(goal)}"/>`:''}
    <polyline class="raw" points="${pts(s)}"/><polyline class="ma" points="${pts(ma)}"/></svg>
    <div class="legend"><span><i style="background:var(--mut)"></i>Rounds</span><span><i style="background:var(--acc)"></i>5-round average</span>${goal?`<span><i style="background:var(--gold)"></i>Goal ${goal}</span>`:''}</div>`;
}

function renderHome(){
  const m=E.M(),sc=E.scored(),last=sc[sc.length-1],best=sc.length?Math.max(...sc.map(r=>r.score)):0,step=E.nextStep();
  let h=`<div class="top"><h1>Mental Math</h1>${m.baseline!=null?`<span class="pill">Level ${m.level}</span>`:''}</div>`;
  if(m.baseline==null){
    h+=`<div class="card"><b style="font-size:18px">First, your starting point</b><p class="muted" style="margin:6px 0 0">Three 2-minute rounds. Type the answer; it moves on by itself when you're right. After that, just keep pressing the green button.</p></div>`;
  }else{
    const j=E.journey();
    h+=`<div class="card journey"><div class="jhead"><div class="pace">${j.avg?j.avg.toFixed(0):'–'}<small>pace</small></div><span class="muted small">5-round average</span></div>
      <div class="track"><i class="fill" id="jfill"></i>${j.checks.map(c=>`<span class="cp ${c.done?'on':''}" style="left:${(c.x*100).toFixed(1)}%"></span><span class="cpl" style="left:${(c.x*100).toFixed(1)}%">${c.at}<small>L${c.l}</small></span>`).join('')}${FLAG}</div>
      <div class="jfoot"><span>${j.done?'You made it. Keep climbing.':'Keep pressing Play'}</span><b>Jane Street ready · ${C.JS_READY}</b></div></div>
      <div class="tiles"><div class="tile"><b>${last?last.score:'–'}</b><span>Last</span></div><div class="tile"><b>${best}</b><span>Best</span></div><div class="tile"><b>${E.streak()}</b><span>Day streak</span></div></div>`;
  }
  h+=`<button class="primary" id="go">${esc(step.label)}</button>`;
  if(m.goal!=null)h+=`<div class="goal"><span>Next goal <b>${m.goal}</b> in one round</span><span>${E.today()} today</span></div>`;
  if(sc.length>1)h+=`<div class="card"><b>Trend</b>${trend(sc.map(r=>r.score),m.goal)}</div>`;
  h+=`<div class="links"><a href="#" data-go="stats">Stats</a> · <a href="#" data-go="data">Backup</a></div>`;
  if(!store.ok)h+=`<p class="small bad" style="text-align:center">Storage isn't available here, so progress lasts only until you close this page.</p>`;
  $('home').innerHTML=h;$('go').onclick=()=>go(step);show('home');
  const f=$('jfill');if(f){const j=E.journey();requestAnimationFrame(()=>requestAnimationFrame(()=>{f.style.width=(j.pct*100).toFixed(1)+'%'}))}
}
function go(step){step=step||E.nextStep();
  if(step.kind==='baseline')return startRound({type:'baseline'});
  if(step.kind==='lesson')return startLesson(step.q,!!step.bonus);
  if(step.kind==='bonus')return startRound({type:'bonus'});
  startRound({type:'random'});
}

/* ---------- rounds ---------- */
function keypad(extra){return`${extra||''}<div class="pad" id="pad">${'123456789'.split('').map(k=>`<button data-k="${k}">${k}</button>`).join('')}<button class="fn" data-k=".">.</button><button data-k="0">0</button><button class="fn" data-k="B" aria-label="Backspace">⌫</button></div>`}
function startRound(o){
  const set=o.type==='bonus';
  R={id:Date.now().toString(36)+Math.random().toString(36).slice(2,7),ts:Date.now(),type:o.type,tag:o.tag||null,lessonQ:o.lessonQ||null,lessonBonus:!!o.lessonBonus,
     set,n:set?C.BONUS_SET:0,tier:set?E.M().bonus.tier:null,problems:[],score:0,t0:performance.now(),input:'',last:'',w:o.type==='random'?E.mixWeights():null};
  const tl=o.type==='baseline'?'Baseline round':o.type==='targeted'?'Drill: '+esc(E.label(o.tag)):set?'Bonus: '+esc(E.label(R.tier)):'';
  $('round').innerHTML=`<div class="rtop"><button class="quit" id="quit">✕ Quit</button><span class="t" id="rt">${set?'0:00':'2:00'}</span><span id="rsw">${set?`<b id="rs">1</b> / ${R.n}`:`Score <b id="rs">0</b>`}</span></div>
    <div class="tbar"><i id="tb"${set?' style="width:0"':''}></i></div>
    <div class="stage"><div class="tagline">${tl}</div><div class="q" id="rq"></div><div class="ans" id="ra"></div></div>
    ${keypad(set?`<div class="tools"><button id="clr">Clear</button><button id="skip">Show answer</button></div>`:'')}`;
  $('quit').onclick=()=>{stop();R=null;toast('Round discarded');renderHome()};
  if(set){$('clr').onclick=()=>{if(R&&!R.busy){R.input='';paint()}};$('skip').onclick=reveal}
  // no clock, time bar or live score on screen during a timed round; a bonus set keeps its question count
  $('round').classList.toggle('notime',!set);$('round').classList.toggle('noclock',!!set);
  show('round');next();R.timer=setInterval(tick,200);tick();
}
function genProblem(){if(R.type==='targeted')return E.genFor(R.tag);if(R.set)return E.gen(R.tier);if(R.type==='baseline')return E.gen(E.u.pick(E.L1));return E.pickRandom(R.w)}
function next(){if(R.set&&R.problems.length>=R.n)return endRound();
  let p,i=0;do{p=genProblem()}while(p.q===R.last&&i++<20);R.last=p.q;R.cur=p;R.input='';R.wrong=false;R.att=0;R.wv=[];R.p0=performance.now();R.busy=false;
  const q=$('rq');q.textContent=p.q;q.className='q'+(p.q.length>16?' long':p.q.length>11?' mid':'');$('ra').className='ans';paint();
  if(R.set)$('rs').textContent=R.problems.length+1;
}
function paint(){if(!R)return;const a=$('ra');a.textContent=R.input&&/^\d{5,}$/.test(R.input)?fmt(R.input):R.input;if(!R.set)$('rs').textContent=R.score}
function record(extra){const c=R.cur,pts=R.type==='random'?E.ptsOf(c.type):1;
  R.problems.push(Object.assign({q:c.q,ans:c.ans,type:c.type,tags:c.tags,ms:Math.round(performance.now()-R.p0),wrong:R.wrong,att:R.att+1,pts},R.wv.length?{wv:R.wv.slice(0,5)}:{},extra||{}));
}
function press(k){
  if(!R||R.busy)return;
  if(k==='B'){R.input=R.input.slice(0,-1);$('ra').classList.remove('wrong');return paint()}
  if(k==='.'&&R.input.includes('.'))return;
  if(R.input.length>=10)return;
  if(R.set&&$('ra').classList.contains('wrong'))return; // fix the wrong answer first
  R.input+=k;const res=E.check(R.cur,R.input);
  if(res==='ok'){record();R.score+=R.problems[R.problems.length-1].pts;return next()}
  if(res==='wrong'){R.wrong=true;R.att++;R.wv.push(R.input);const el=$('ra');el.classList.remove('wrong');void el.offsetWidth;el.classList.add('wrong');try{navigator.vibrate&&navigator.vibrate(25)}catch(e){}
    if(!R.set){R.input='';setTimeout(()=>{el.classList.remove('wrong')},220)}}
  paint();
}
function reveal(){if(!R||!R.set||R.busy)return;R.busy=true;R.wrong=true;const a=$('ra');a.classList.remove('wrong');a.classList.add('reveal');a.textContent=fmt(R.cur.ans);record({skipped:true});
  setTimeout(()=>{if(R){R.busy=false;next()}},1600)}
function tick(){if(!R)return;const el=performance.now()-R.t0;
  if(R.set){const s=Math.floor(el/1000);$('rt').textContent=Math.floor(s/60)+':'+String(s%60).padStart(2,'0');$('tb').style.width=(100*R.problems.length/R.n)+'%';return}
  const left=Math.max(0,C.ROUND_MS-el),s=Math.ceil(left/1000);$('rt').textContent=Math.floor(s/60)+':'+String(s%60).padStart(2,'0');$('tb').style.width=(100*left/C.ROUND_MS)+'%';
  if(left<=0)endRound()}
function stop(){if(R&&R.timer)clearInterval(R.timer)}
async function endRound(){
  if(!R||R.ending)return;R.ending=true;stop();
  const x=R;R=null;
  const r={id:x.id,ts:x.ts,type:x.type,tag:x.tag,tier:x.tier,duration:x.set?Math.round(performance.now()-x.t0):C.ROUND_MS,score:x.score,problems:x.problems,v:3};
  S.rounds.push(r);try{await store.putRound(r)}catch(e){toast('Could not save this round')}
  let notes=[];
  if(r.type==='bonus')notes=E.afterBonus(r);else notes=E.afterRound(r);
  if(x.lessonQ){E.finishLesson(x.lessonQ,x.lessonBonus);notes.unshift({k:'good',t:'Lesson done. The new method now shows up in your normal rounds.'})}
  await saveMeta();renderResults(r,notes);
}

function renderResults(r,notes){
  const sc=E.scored(),scoredR=r.type==='random'||r.type==='baseline',prev=scoredR?sc[sc.length-2]:null,ps=r.problems;
  const done=ps.filter(p=>!p.skipped),slow=[...done].sort((a,b)=>b.ms-a.ms).slice(0,3),miss=ps.filter(p=>p.wrong).length,avg=mean(done.map(p=>Math.min(p.ms,C.CAP*4)));
  const nx=E.nextStep();
  let h;
  if(r.type==='bonus'){const ok=ps.filter(p=>!p.wrong&&!p.skipped).length;
    h=`<p class="muted" style="margin:8px 0 0;font-weight:700">Bonus · ${esc(E.label(r.tier))}</p><div class="big">${ok}/${ps.length}</div>
      <p class="sub">clean solves · ${done.length?sec(avg)+' average':'–'}</p>`;
  }else{
    const label=r.type==='baseline'?'Baseline round':r.type==='targeted'?'Drill · '+esc(E.label(r.tag)):'Round';
    h=`<p class="muted" style="margin:8px 0 0;font-weight:700">${label}</p><div class="big">${r.score}</div>
      <p class="sub">${prev?`<span class="${r.score>=prev.score?'good':'bad'}">${r.score>=prev.score?'+':''}${r.score-prev.score} vs last</span> · `:''}${ps.length?sec(avg)+' average':'no answers'} · ${miss} miss${miss===1?'':'es'}</p>`;
  }
  for(const n of notes)h+=`<div class="note ${n.k}">${esc(n.t)}</div>`;
  if(slow.length)h+=`<div class="card"><b>${r.type==='bonus'?'Your times':'Slowest 3'}</b>${(r.type==='bonus'?ps:slow).map(p=>`<div class="slow"><span>${esc(p.q)} = ${esc(fmt(p.ans))}${p.skipped?' <span class="bad">shown</span>':p.wrong?' <span class="bad">✗</span>':''}</span><span class="muted">${sec(p.ms)}</span></div>`).join('')}</div>`;
  if(scoredR&&sc.length>1)h+=`<div class="card"><b>Trend</b>${trend(sc.map(x=>x.score),E.M().goal)}</div>`;
  h+=`<button class="primary" id="again">${esc(nx.kind==='round'?'Next round':nx.label)}</button><div class="links"><a href="#" data-go="home">Home</a></div>`;
  $('results').innerHTML=h;$('again').onclick=()=>go(nx);show('results');
}

/* ---------- lessons ---------- */
function startLesson(q,bonus){
  let L;try{L=E.buildLesson(q.id,q.tag)}catch(e){E.finishLesson(q,bonus);saveMeta();toast('Skipped a lesson that failed to load');return renderHome()}
  LS={q,bonus,L,phase:'read',shown:1,ti:0,input:'',hint:false};renderLesson();show('lesson');
}
function renderLesson(){const{L}=LS;let h=`<div class="top"><span class="kicker">${LS.bonus?'Bonus lesson':'Lesson'}</span><button class="quit" id="lq">Later</button></div><h1>${esc(L.title)}</h1>`;
  if(LS.phase==='read'){
    h+=`<div class="rule">${L.rule.map(x=>`<p>${esc(x)}</p>`).join('')}</div><div class="card"><div class="muted small" style="font-weight:700">Example</div><div class="ex">${esc(L.ex.q)}</div>
      <ol class="steps">${L.ex.steps.slice(0,LS.shown).map((s,i)=>`<li${i===LS.shown-1?' class="new"':''}>${esc(s)}</li>`).join('')}</ol>
      ${LS.shown<L.ex.steps.length?`<button class="tap" id="more">Next step</button>`:''}</div>
      ${LS.shown>=L.ex.steps.length?`<button class="primary" id="ltry">Your turn</button>`:''}`;
  }else if(LS.phase==='try'){const t=L.tries[LS.ti];
    h+=`<p class="muted" style="margin:6px 0 0">Try ${LS.ti+1} of ${L.tries.length}. Use the method; tap Hint if you get stuck.</p>
      <div class="card"><div class="tryq">${esc(t.q)}</div><div class="tryans" id="ta">${esc(LS.input)}</div>
      ${LS.hint?`<ol class="steps">${t.steps.map(s=>`<li>${esc(s)}</li>`).join('')}</ol>`:`<button class="tap" id="hint">Hint</button>`}</div>
      <div class="lpad">${keypad()}</div>`;
  }else{
    const drill=LS.q.id!=='phonetic';
    h+=`<div class="card"><b style="font-size:18px">Got it.</b><p class="muted" style="margin:6px 0 0">${drill?(LS.bonus?'Now a bonus set of 5 using it. No clock pressure: get them right.':'Now a 2-minute drill on just this, to make it automatic. Expect to be a bit slower at first; that passes.'):'You\'ll use this to hold numbers in the bonus problems.'}</p></div>
      <button class="primary" id="ldone">${drill?(LS.bonus?'Start bonus set':'Start drill'):'Continue'}</button>`;
  }
  $('lesson').innerHTML=h;
  $('lq').onclick=()=>{LS=null;renderHome()};
  if($('more'))$('more').onclick=()=>{LS.shown++;renderLesson()};
  if($('ltry'))$('ltry').onclick=()=>{LS.phase='try';LS.input='';renderLesson()};
  if($('hint'))$('hint').onclick=()=>{LS.hint=true;renderLesson()};
  if($('ldone'))$('ldone').onclick=async()=>{const{q,bonus}=LS;LS=null;
    if(q.id==='phonetic'){E.finishBonusLesson(q);await saveMeta();return renderHome()}
    if(bonus){E.finishBonusLesson(q);await saveMeta();return startRound({type:'bonus'})}
    startRound({type:'targeted',tag:q.tag,lessonQ:q})};
}
function lessonPress(k){if(!LS||LS.phase!=='try')return;const t=LS.L.tries[LS.ti],el=$('ta');
  if(k==='B'){LS.input=LS.input.slice(0,-1);el.classList.remove('wrong');el.textContent=LS.input;return}
  if(k==='.'&&LS.input.includes('.'))return;if(LS.input.length>=10)return;
  LS.input+=k;const res=E.check({ans:t.ans,m:t.m||{}},LS.input);el.textContent=LS.input;
  if(res==='ok'){el.classList.remove('wrong');setTimeout(()=>{if(!LS)return;LS.ti++;LS.input='';LS.hint=false;if(LS.ti>=LS.L.tries.length)LS.phase='done';renderLesson()},350)}
  else if(res==='wrong'){el.classList.remove('wrong');void el.offsetWidth;el.classList.add('wrong');LS.hint=true;setTimeout(()=>{if(LS&&LS.phase==='try'){LS.input='';renderLesson()}},500)}
}

/* ---------- stats + backup ---------- */
const T2=[];for(let n=2;n<=12;n++)T2.push(n);
function groups(){const m=E.M(),g=[['Addition',['add.nocarry','add.carry','add.cross100']],['Subtraction',['sub.noborrow','sub.borrow','sub.cross100']],
  ['Times tables',T2.map(n=>'mul.x'+n)],['Multiplication shape',['mul.small','mul.big','mul.nocarry','mul.carry']],['Division',T2.map(n=>'div.d'+n)]];
  const extra=Object.keys(m.active).filter(t=>E.T[t]);if(extra.length)g.push(['Unlocked levels',extra]);return g}
function renderStats(){const st=E.skillStats(),m=E.M();
  let h=`<div class="top"><h1>Stats</h1><button class="btn" data-go="home">Done</button></div>
    <p class="small muted" style="margin-top:0">Average for the basic set: <b>${st.overall?sec(st.overall):'–'}</b>. A skill turns red when it's ≥${C.SLOW}× its expected time (the tick) or misses more than ${C.ERR*100}%, once it has ${C.MIN_N}+ tries. Bigger problems are judged against their own expected time.</p>
    <div class="skh"><span>Skill</span><span>Speed</span><span style="text-align:right">Avg</span><span style="text-align:right">Miss</span></div>`;
  for(const[g,tags]of groups()){h+=`<h2>${g}</h2>`;
    for(const t of tags){const s=st.by[t];
      if(!s){h+=`<div class="sk thin"><span>${esc(E.label(t))}</span><span class="bar"><i style="width:0"></i></span><span class="n">–</span><span class="n">0/${C.MIN_N}</span></div>`;continue}
      h+=`<div class="sk ${s.weak?'weak':s.n<C.MIN_N?'thin':''}"><span>${esc(E.label(t))}${s.n<C.MIN_N?` <small>${s.n}/${C.MIN_N}</small>`:''}</span><span class="bar"><i style="width:${Math.min(100,s.ratio/2*100)}%"></i></span><span class="n">${sec(s.avg)}</span><span class="n">${Math.round(s.err*100)}%</span></div>`}}
  if(m.bonus.tier)h+=`<h2>Bonus</h2><p class="small muted">Current tier: ${esc(E.label(m.bonus.tier))}. 4×4 opens at 90% clean over your last 10 3×3s, averaging under ${C.M33_TARGET/1000}s.</p>`;
  $('stats').innerHTML=h;show('stats');
}
function renderData(){const np=S.rounds.reduce((n,r)=>n+r.problems.length,0);
  $('data').innerHTML=`<div class="top"><h1>Backup</h1><button class="btn" data-go="home">Done</button></div>
    <div class="card small">${S.rounds.length} rounds · ${np} problems<br><span class="muted">${store.ok?'Saved on this phone. A backup now and then is your safety net if you switch phones.':'Not saved: storage is unavailable here.'}</span></div>
    <h2>Save a backup</h2><div class="row"><button class="btn" id="exp">Save file</button><button class="btn" id="cpy">Copy</button></div>
    <h2>Restore</h2><p class="small muted" style="margin:0 0 8px">Merges with what's here, so restoring twice is harmless.</p>
    <label class="btn" style="display:inline-flex;align-items:center;border-radius:14px;cursor:pointer">Choose file<input id="file" type="file" accept="application/json,.json" hidden></label>
    <textarea id="paste" placeholder="…or paste a backup here" aria-label="Paste backup"></textarea><button class="btn" id="imp" style="margin-top:8px">Restore pasted backup</button>
    <h2>Start over</h2><button class="btn danger" id="rst">Delete everything</button><p class="small muted">v${VERSION}</p>`;
  $('exp').onclick=exportFile;$('cpy').onclick=copyJSON;
  $('file').onchange=async e=>{const f=e.target.files[0];if(f){if(f.size>50e6)return toast('That file is too big to be a backup');importJSON(await f.text())}};
  $('imp').onclick=()=>importJSON($('paste').value);
  $('rst').onclick=async e=>{const b=e.currentTarget;if(!b.dataset.arm){b.dataset.arm=1;b.textContent='Tap again to delete everything';setTimeout(()=>{if(b.isConnected){delete b.dataset.arm;b.textContent='Delete everything'}},4000);return}
    await store.clear();S.rounds=[];S.meta={};toast('Everything deleted');renderHome()};
  show('data');
}
const dump=()=>JSON.stringify({app:'mental-math',version:3,exportedAt:new Date().toISOString(),meta:S.meta,rounds:S.rounds});
async function exportFile(){const d=new Date(),name=`mental-math-${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}.json`;
  const file=new File([dump()],name,{type:'application/json'});
  try{if(navigator.canShare&&navigator.canShare({files:[file]})){await navigator.share({files:[file],title:name});return}}catch(e){if(e.name==='AbortError')return}
  try{const a=document.createElement('a');a.href=URL.createObjectURL(file);a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1500);toast('If nothing downloaded, use Copy instead')}catch(e){toast('Saving files is blocked here: use Copy')}}
async function copyJSON(){try{await navigator.clipboard.writeText(dump());toast('Copied')}catch(e){$('paste').value=dump();$('paste').select();toast('Copy is blocked here: the backup is in the box, select it manually')}}
function validRound(r){return r&&typeof r==='object'&&typeof r.id==='string'&&r.id.length<80&&Number.isFinite(r.ts)&&r.ts>1e12&&r.ts<Date.now()+DAYMS&&
  ['baseline','random','targeted','bonus'].includes(r.type)&&Number.isFinite(r.score)&&Array.isArray(r.problems)}
const DAYMS=864e5;
function validProblem(p){return p&&typeof p==='object'&&Array.isArray(p.tags)&&p.tags.every(t=>typeof t==='string'&&t.length<30)&&Number.isFinite(p.ms)&&p.ms>=0&&typeof p.q==='string'&&p.q.length<80}
async function importJSON(txt){
  let d;try{d=JSON.parse(txt)}catch(e){return toast('That is not a backup (could not read it)')}
  if(!d||!Array.isArray(d.rounds))return toast('No rounds found in that backup');
  const have=new Set(S.rounds.map(r=>r.id));let n=0,skipped=0;
  for(const r of d.rounds){if(!validRound(r)||have.has(r.id)){skipped++;continue}
    r.problems=r.problems.filter(validProblem).map(p=>Object.assign(p,{q:String(p.q),ans:String(p.ans??''),pts:Number.isFinite(p.pts)?Math.max(0,Math.min(20,p.pts)):1}));
    r.score=Math.max(0,Math.min(2000,r.score));S.rounds.push(r);have.add(r.id);try{await store.putRound(r)}catch(e){};n++}
  if(d.meta&&typeof d.meta==='object'&&!Array.isArray(d.meta)){const im=d.meta;
    if(S.meta.baseline==null&&Number.isFinite(im.baseline)){S.meta=sanitizeMeta(im)}
    else{if(Number.isFinite(im.goal)&&im.goal>(S.meta.goal||0))S.meta.goal=im.goal;if(Number.isFinite(im.level)&&im.level>(S.meta.level||1))S.meta.level=Math.min(4,im.level)}}
  await saveMeta();toast(`Restored ${n} round${n===1?'':'s'}${skipped?`, skipped ${skipped}`:''}`);renderData();
}
function sanitizeMeta(m){const o={};
  if(Number.isFinite(m.baseline))o.baseline=Math.max(0,Math.min(500,m.baseline));if(Number.isFinite(m.goal))o.goal=Math.max(0,Math.min(600,m.goal));
  if(Number.isFinite(m.level))o.level=Math.max(1,Math.min(4,Math.round(m.level)));
  const obj=x=>x&&typeof x==='object'&&!Array.isArray(x);
  o.active={};if(obj(m.active))for(const k in m.active)if(E.T[k]&&Number.isFinite(m.active[k]))o.active[k]=m.active[k];
  o.pts={};if(obj(m.pts))for(const k in m.pts)if(E.T[k]&&Number.isFinite(m.pts[k]))o.pts[k]=Math.max(1,Math.min(12,m.pts[k]));
  const okQ=q=>obj(q)&&E.LES[q.id]&&typeof q.tag==='string';
  o.lq=Array.isArray(m.lq)?m.lq.filter(okQ).slice(0,20):[];o.bq=Array.isArray(m.bq)?m.bq.filter(okQ).slice(0,5):[];
  o.lr={};if(obj(m.lr))for(const k in m.lr)if(obj(m.lr[k])&&Number.isFinite(m.lr[k].at))o.lr[k]=m.lr[k];
  o.ms=Array.isArray(m.ms)?m.ms.filter(x=>typeof x==='string').slice(0,200):[];
  o.bonus={};if(obj(m.bonus)&&['m33','m44'].includes(m.bonus.tier))o.bonus={tier:m.bonus.tier,at:m.bonus.at,lastDay:m.bonus.lastDay};
  for(const k of['lastLessonAt','plateauAt'])if(Number.isFinite(m[k]))o[k]=m[k];return o}

/* ---------- events ---------- */
document.addEventListener('pointerdown',e=>{const k=e.target.closest('[data-k]');if(!k)return;e.preventDefault();
  if(!$('round').classList.contains('hidden'))press(k.dataset.k);else if(!$('lesson').classList.contains('hidden'))lessonPress(k.dataset.k)});
document.addEventListener('click',e=>{const g=e.target.closest('[data-go]');if(g){e.preventDefault();({home:renderHome,stats:renderStats,data:renderData})[g.dataset.go]()}});
document.addEventListener('keydown',e=>{
  const k=/^[0-9.]$/.test(e.key)?e.key:e.key==='Backspace'?'B':null;
  if(R&&k){e.preventDefault();return press(k)}
  if(LS&&LS.phase==='try'&&k){e.preventDefault();return lessonPress(k)}
  if(R&&e.key==='Escape')return $('quit').click();
  if(!R&&e.key==='Enter'){const b=document.querySelector('main:not(.hidden) .primary');if(b){e.preventDefault();b.click()}}});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&R&&!R.ending){stop();R=null;renderHome();setTimeout(()=>toast('Round discarded: the app went to the background'),300)}});
window.addEventListener('error',e=>{try{toast('Something went wrong. Your saved data is safe.')}catch(_){}});

(async()=>{
  await store.open();
  try{S.rounds=(await store.rounds()).filter(validRound);S.meta=await store.meta()}catch(e){S.rounds=[];S.meta={}}
  if(S.meta&&typeof S.meta!=='object')S.meta={};
  try{navigator.storage&&navigator.storage.persist&&navigator.storage.persist()}catch(e){}
  renderHome();
  try{if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{})}catch(e){}
})();
}
