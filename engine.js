/* Mental Math Trainer: engine (problems, method steps, lessons, analysis, progression).
   No DOM in here, so it can be tested in Node.
   SOURCE NOTES (kept for reference, never shown in the app):
   - Benjamin & Shermer, Secrets of Mental Math, and Benjamin's lecture guidebook "The Secrets of Mental Math":
     L1 Math in Your Head (x11 trick, squaring numbers ending in 5), L2 addition/subtraction (left to right,
     complements, turning carry problems into subtraction), L3 2-by-1 / 3-by-1 (addition + subtraction methods),
     L4 division (chunking, doubling for /5, common factors, sevenths cycle; memorise 1/2,1/3,1/4,1/5,1/10),
     L5 guesstimation (divide-and-average square roots), L6 paper (criss-cross), L7 2-by-2 (addition, subtraction,
     factoring, squaring, close-together + his method-choice order), L9 phonetic code (major system),
     L11 advanced (3-by-2 by factoring or splitting; 3- and 4-digit squares with mnemonics), L12 (chunked huge
     multiplications with criss-cross + phonetic code).
   - NOT in Benjamin, fallback sources used:
     * 10%/5% benchmarks and the percent swap (x% of y = y% of x): standard school maths (e.g. NZ Maths
       "estimate percentages using benchmarks"). Benjamin's percent material is about rounding tax/interest.
     * Unit fractions for 6, 8, 9, 11, 12 as benchmarks: standard fraction/percent tables. Benjamin says to
       memorise 2,3,4,5,10 and sevenths, and divide for the rest; we show the benchmark plus the division idea.
     * Odds -> probability, C(n,k), expected value, 2^n and n!: standard probability (as used in quant interview
       prep, e.g. Zhou's "green book"). The C(n,k) build-up (multiply then divide, staying whole) is standard.
     * General 3x3 and 4x4 multiplication of two different numbers: Benjamin's guides only do squares at these
       sizes. We assemble his own pieces: split into his 3-by-1 / 3-by-2 blocks (3x3), or 2-digit chunks with his
       criss-cross pattern (4x4, as in his lecture 12 example), holding partial results with his phonetic code. */
(function(root){
'use strict';
const E={S:{rounds:[],meta:{}}};
const DAY=864e5;
E.C={ROUND_MS:120000,CAP:20000,MIN_N:20,SLOW:1.5,ERR:0.10,WIN:40,OWIN:400,DAY,
  BONUS_AFTER:5,LESSON_GAP:2,EVAL_DAYS:3,JS_READY:80,LEVEL_AT:{2:50,3:65,4:75},BONUS_SET:5,
  M32_TARGET:20000,M33_TARGET:60000};
const C=E.C;

/* ---------- small helpers ---------- */
const rint=(a,b)=>a+Math.floor(Math.random()*(b-a+1));
const pick=a=>a[Math.floor(Math.random()*a.length)];
const gcd=(a,b)=>{while(b){[a,b]=[b,a%b]}return a};
const mean=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:0;
const tens=x=>x-x%10, ones=x=>x%10;
const up10=x=>Math.ceil(x/10)*10;
const fact=n=>n<=1?1:n*fact(n-1);
const fmt=n=>{const s=String(n);if(!/^\d+$/.test(s)||s.length<5)return s;return s.replace(/\B(?=(\d{3})+(?!\d))/g,',')};
const d1=x=>{const r=Math.round(x*10)/10;return Number.isInteger(r)?String(r):r.toFixed(1)};
const n2=x=>Number.isInteger(x)?String(x):(Math.round(x*100)/100).toString();
E.u={rint,pick,gcd,mean,fmt,d1,fact};
function P(type,q,ans,tags,m){return{type,q,ans:String(ans),tags,m:m||{}}}
function smallFactors(n){const r=[];for(let p=9;p>=2;p--)if(n%p===0&&n/p>=2&&n/p<=9)r.push([p,n/p]);return r}

/* ---------- problem types ---------- */
// lvl: level that unlocks it; share: slice of a random round once active; pts: default points (score weight)
const T={};
T.add={lvl:1,pts:1,gen(){const a=rint(2,100),b=rint(2,100),s=a+b;
  return P('add',`${a} + ${b}`,s,[s>=100?'add.cross100':(a%10+b%10>=10?'add.carry':'add.nocarry')],{a,b})}};
T.sub={lvl:1,pts:1,gen(){const a=rint(2,100),b=rint(2,100),c=a+b;
  return P('sub',`${c} − ${a}`,b,[c>=100&&b<100?'sub.cross100':(c%10<a%10?'sub.borrow':'sub.noborrow')],{c,a})}};
T.mul={lvl:1,pts:1,gen(){const a=rint(2,12),b=rint(2,100),t=['mul.x'+a,b<10?'mul.small':'mul.big'];
  if(b>=10&&b<100)t.push(a*(b%10)>=10?'mul.carry':'mul.nocarry');return P('mul',`${a} × ${b}`,a*b,t,{n:a,b})}};
T.div={lvl:1,pts:1,gen(){const a=rint(2,12),b=rint(2,100);return P('div',`${a*b} ÷ ${a}`,b,['div.d'+a],{D:a*b,n:a})}};
// Level 2
T.sq2={lvl:2,pts:2,share:.07,gen(){let x;do{x=rint(11,99)}while(x%10===0);
  return P('sq2',`${x}²`,x*x,['sq2',x%10===5?'sq2.end5':'sq2.gen'],{x})}};
T.m22={lvl:2,pts:3,share:.07,gen(){let a,b;do{a=rint(11,99);b=rint(11,99)}while(a%10===0||b%10===0||a===11||b===11);
  return P('m22',`${a} × ${b}`,a*b,['m22'],{a,b})}};
T.m31={lvl:2,pts:2,share:.07,gen(){let a;do{a=rint(101,999)}while(a%100===0);const n=rint(3,9);
  return P('m31',`${a} × ${n}`,a*n,['m31'],{n,b:a})}};
// Level 3
const DENS=[2,3,4,5,6,7,8,9,10,11,12];
T.frac={lvl:3,pts:2,share:.05,gen(){let a,b;do{b=pick(DENS);a=rint(1,b-1)}while(gcd(a,b)!==1);
  return P('frac',`${a}/${b} = ?%`,d1(100*a/b),['frac','frac.d'+b],{a,b})}};
T.pct={lvl:3,pts:2,share:.05,gen(){
  if(Math.random()<.5){ // benchmark: 10% and 5%
    const p=pick([5,10,15,20,25,30,35,40,45,60,70,80,90]),N=20*rint(2,40);
    return P('pct',`${p}% of ${N}`,p*N/100,['pct'],{p,N,how:'bench'})}
  const N=pick([20,25,50,75]);let p;do{p=rint(2,16)}while((p*N)%100!==0); // swap: p% of N = N% of p
  return P('pct',`${p}% of ${N}`,p*N/100,['pct'],{p,N,how:'swap'})}};
T.m32={lvl:3,pts:6,share:.05,gen(){let a,b;do{a=rint(101,999);b=rint(11,99)}while(a%10===0||b%10===0);
  return P('m32',`${a} × ${b}`,a*b,['m32'],{a,b})}};
// Level 4: QT arithmetic
T.ncr={lvl:4,pts:2,share:.03,gen(){const n=rint(5,12),k=rint(2,Math.min(4,n-2));let v=1;for(let i=1;i<=k;i++)v=v*(n-k+i)/i;
  return P('ncr',`${n} choose ${k}`,v,['ncr'],{n,k})}};
T.odds={lvl:4,pts:2,share:.03,gen(){let a,b;do{a=rint(1,9);b=rint(1,9)}while(a===b||gcd(a,b)!==1);const ag=Math.random()<.5;
  return P('odds',`${a} to ${b} ${ag?'against':'on'}: P(win)%`,d1(100*(ag?b:a)/(a+b)),['odds'],{a,b,ag})}};
T.ev={lvl:4,pts:3,share:.03,gen(){for(;;){const p=10*rint(1,9),W=5*rint(2,20),L=5*rint(1,20),ev=(p*W-(100-p)*L)/100;
  if(ev>=0&&Number.isInteger(ev))return P('ev',`${p}% win $${W}, else lose $${L}. EV?`,ev,['ev'],{p,W,L})}}};
T.sqrt={lvl:4,pts:2,share:.03,gen(){let N;do{N=rint(2,200)}while(Number.isInteger(Math.sqrt(N)));
  return P('sqrt',`√${N} (1 dp)`,(Math.round(Math.sqrt(N)*10)/10).toFixed(1),['sqrt'],{N,tol:.1})}};
T.pow={lvl:4,pts:1,share:.03,gen(){if(Math.random()<.5){const n=rint(4,12);return P('pow',`2^${n}`,2**n,['pow','pow.two'],{n,k:'two'})}
  const n=rint(3,8);return P('pow',`${n}!`,fact(n),['pow','pow.fact'],{n,k:'fact'})}};
// Bonus track
T.m33={lvl:'bonus',pts:0,gen(){let a,b;do{a=rint(101,999);b=rint(101,999)}while(a%10===0||b%10===0||b%100<10);
  return P('m33',`${a} × ${b}`,a*b,['m33'],{a,b})}};
T.m44={lvl:'bonus',pts:0,gen(){let a,b;do{a=rint(1001,9999);b=rint(1001,9999)}while(a%10===0||b%10===0);
  return P('m44',`${a} × ${b}`,a*b,['m44'],{a,b})}};
E.T=T;
E.L1=['add','sub','mul','div'];
E.typeOf=p=>p.type||p.op;
E.gen=t=>T[t].gen();
E.genFor=function(tag){const t=tag.split('.')[0];if(!T[t])return T.add.gen();for(let i=0;i<20000;i++){const p=T[t].gen();if(p.tags.includes(tag))return p}return T[t].gen()};

/* answer checking: 'ok' | 'wrong' | 'pending' */
E.check=function(p,inp){
  if(!inp)return'pending';
  if(p.m&&p.m.tol){const t=Math.sqrt(p.m.N),ip=p.ans.split('.')[0];
    if(/^\d+\.\d$/.test(inp))return Math.abs(+inp-t)<=p.m.tol+1e-9?'ok':'wrong';
    if(/^\d+\.\d\d/.test(inp))return'wrong';
    return inp.split('.')[0].length>ip.length?'wrong':'pending'}
  if(inp===p.ans)return'ok';
  return inp.length>=p.ans.length?'wrong':'pending';
};

/* ---------- labels ---------- */
const LBL={'add.nocarry':'+ no carry','add.carry':'+ carry','add.cross100':'+ over 100','sub.noborrow':'− no borrow','sub.borrow':'− borrow',
  'sub.cross100':'− across 100','mul.small':'× 1-digit','mul.big':'× 2-digit','mul.nocarry':'× no carry','mul.carry':'× carry',
  sq2:'Squares','sq2.end5':'Squares ending 5','sq2.gen':'Other squares',m22:'2×2',m31:'3×1',frac:'Fractions → %',pct:'Percent of',m32:'3×2',
  ncr:'n choose k',odds:'Odds → %',ev:'Expected value',sqrt:'Square roots',pow:'Powers',  'pow.two':'Powers of 2','pow.fact':'Factorials',m33:'3×3',m44:'4×4'};
E.label=t=>{if(LBL[t])return LBL[t];const[o,k]=t.split('.');if(o==='mul'&&k&&k[0]==='x')return'×'+k.slice(1);if(o==='div')return'÷'+k.slice(1);
  if(o==='frac')return'Fractions /'+k.slice(1);return t};

/* ---------- method steps (each one is Benjamin's method unless the source note says otherwise) ---------- */
const S={};
S.addLtr=(a,b)=>{const t=tens(b),o=ones(b);return t&&o?[`${a} + ${t} = ${a+t}`,`${a+t} + ${o} = ${a+b}`]:[`${a} + ${b} = ${a+b}`]};
S.addRound=(a,b)=>{const r=up10(b),d=r-b;return d?[`${b} is ${r} − ${d}`,`${a} + ${r} = ${a+r}`,`${a+r} − ${d} = ${a+b}`]:[`${a} + ${b} = ${a+b}`]};
S.subLtr=(c,a)=>{const t=tens(a),o=ones(a);return t&&o?[`${c} − ${t} = ${c-t}`,`${c-t} − ${o} = ${c-a}`]:[`${c} − ${a} = ${c-a}`]};
S.subRound=(c,a)=>{const r=up10(a),d=r-a;return d?[`${a} is ${r} − ${d}`,`${c} − ${r} = ${c-r}`,`${c-r} + ${d} = ${c-a}`]:[`${c} − ${a} = ${c-a}`]};
S.subComp=(c,a)=>c<100||a>=100?S.subLtr(c,a):[`${c} − 100 = ${c-100}`,`${a} is 100 − ${100-a}, so add ${100-a} back`,`${c-100} + ${100-a} = ${c-a}`];
S.mulLtr=(n,b)=>{const ds=String(b).split('').map(Number),L=ds.length,parts=ds.map((d,i)=>d*10**(L-1-i)).filter(x=>x);
  if(parts.length<2)return[`${n} × ${b} = ${n*b}`];let run=0;return parts.map((x,i)=>{run+=n*x;return i?`${n} × ${x} = ${n*x}, total ${fmt(run)}`:`${n} × ${x} = ${fmt(n*x)}`})};
S.mulSub=(n,b)=>{const r=up10(b),d=r-b;return d?[`${b} is ${r} − ${d}`,`${n} × ${r} = ${fmt(n*r)}`,`${n} × ${d} = ${n*d}`,`${fmt(n*r)} − ${n*d} = ${fmt(n*b)}`]:S.mulLtr(n,b)};
S.x11=b=>{if(b<10||b>=100)return[`11 × ${b} = ${11*b}`];const x=Math.floor(b/10),y=b%10,s=x+y;
  return s<10?[`Split ${x}…${y} and put ${x} + ${y} = ${s} in the middle`,`= ${11*b}`]:[`${x} + ${y} = ${s}: write ${s-10} in the middle and carry 1 onto the ${x}`,`= ${11*b}`]};
S.x12=b=>[`${b} × 10 = ${10*b}`,`${b} × 2 = ${2*b}`,`${10*b} + ${2*b} = ${12*b}`];
S.mulFactor=(n,b)=>{const f=smallFactors(n);if(!f.length)return S.mulLtr(n,b);const[p,q]=f[0];return[`${n} = ${p} × ${q}`,`${b} × ${p} = ${b*p}`,`${b*p} × ${q} = ${fmt(b*n)}`]};
S.divChunk=(D,n)=>{const q=D/n;if(q<10)return[`${n} × ${q} = ${D}`];const t=q>=100?100:tens(q),r=D-n*t;
  return r?[`${n} × ${t} = ${n*t}`,`${D} − ${n*t} = ${r} left`,`${r} ÷ ${n} = ${q-t}`,`${t} + ${q-t} = ${q}`]:[`${n} × ${t} = ${D}`,`so ${q}`]};
S.divHalve=(D,n)=>{const st=[];while(n%2===0&&n>1){st.push(`${D} ÷ ${n} → ${D/2} ÷ ${n/2}`);D/=2;n/=2}
  if(n===1)st.push(`= ${D}`);else st.push(...S.divChunk(D,n));return st};
S.divDouble=D=>[`Double both: ${D} ÷ 5 = ${2*D} ÷ 10`,`= ${D/5}`];
S.square=x=>{const o=ones(x);if(!o)return[`${x}² = ${x*x}`];const d=o<=5?o:o-10,lo=x-d,hi=x+d,ad=Math.abs(d);
  return[`Go ${ad} down and ${ad} up: ${Math.min(lo,hi)} and ${Math.max(lo,hi)}`,`${Math.min(lo,hi)} × ${Math.max(lo,hi)} = ${fmt(lo*hi)}`,`Add ${ad}² = ${ad*ad}`,`= ${fmt(x*x)}`]};
S.end5=x=>{const t=Math.floor(x/10);return[`${t} × ${t+1} = ${t*(t+1)}`,`Stick 25 on the end: ${fmt(x*x)}`]};
S.m22Add=(a,b)=>{const[s,f]=ones(a)<=ones(b)?[a,b]:[b,a];const t=tens(s),o=ones(s);
  return o?[`${s} = ${t} + ${o}`,`${f} × ${t} = ${fmt(f*t)}`,`${f} × ${o} = ${f*o}`,`${fmt(f*t)} + ${f*o} = ${fmt(a*b)}`]:[`${f} × ${s} = ${fmt(a*b)}`]};
S.m22Sub=(a,b)=>{const[s,f]=(ones(a)>=ones(b))?[a,b]:[b,a];const r=up10(s),d=r-s;
  return d?[`${s} is ${r} − ${d}`,`${f} × ${r} = ${fmt(f*r)}`,`${f} × ${d} = ${f*d}`,`${fmt(f*r)} − ${f*d} = ${fmt(a*b)}`]:S.m22Add(a,b)};
S.m22Factor=(a,b)=>{const fa=smallFactors(a),fb=smallFactors(b);if(!fa.length&&!fb.length)return S.m22Add(a,b);
  const[n,o,f]=fb.length?[b,a,fb[0]]:[a,b,fa[0]];const[p,q]=f;return[`${n} = ${p} × ${q}`,`${o} × ${p} = ${fmt(o*p)}`,`${fmt(o*p)} × ${q} = ${fmt(a*b)}`]};
S.close=(a,b)=>{const z=Math.round((a+b)/20)*10,da=a-z,db=b-z,base=z*(a+db),pr=da*db;
  const sg=v=>v>=0?`+${v}`:`−${-v}`;
  return[`Round number ${z}: ${a} is ${sg(da)}, ${b} is ${sg(db)}`,`${a} ${db>=0?'+':'−'} ${Math.abs(db)} = ${a+db}, × ${z} = ${fmt(base)}`,`${sg(da)} × ${sg(db)} = ${pr}`,`${fmt(base)} ${pr>=0?'+':'−'} ${Math.abs(pr)} = ${fmt(a*b)}`]};
// Benjamin's own order for picking a 2x2 method
E.m22Method=(a,b)=>a===b?'square':Math.abs(a-b)<=8?'close':(smallFactors(a).length||smallFactors(b).length)?'factor':
  (ones(a)>=7||ones(b)>=7||a>=90||b>=90)?'sub':'add';
S.m22Spot=(a,b)=>{const m=E.m22Method(a,b);return m==='square'?S.square(a):m==='close'?S.close(a,b):m==='factor'?S.m22Factor(a,b):m==='sub'?S.m22Sub(a,b):S.m22Add(a,b)};
S.m32=(a,b)=>{const f=smallFactors(b);if(f.length){const[p,q]=f[0];return[`${b} = ${p} × ${q}`,`${a} × ${p} = ${fmt(a*p)}`,`${fmt(a*p)} × ${q} = ${fmt(a*b)}`]}
  return[`${b} = ${tens(b)} + ${ones(b)}`,`${a} × ${tens(b)} = ${fmt(a*tens(b))}`,`${a} × ${ones(b)} = ${fmt(a*ones(b))}`,`${fmt(a*tens(b))} + ${fmt(a*ones(b))} = ${fmt(a*b)}`]};
const SEV={1:'142857',2:'285714',3:'428571',4:'571428',5:'714285',6:'857142'};
const UNIT={2:'50',3:'33.33…',4:'25',5:'20',6:'16.66… (half of 1/3)',8:'12.5 (half of 1/4)',9:'11.11…',10:'10',11:'9.09…',12:'8.33… (half of 1/6)'};
S.frac=(a,b)=>{const v=100*a/b,c=d1(v);if(b===7)return[`Sevenths all use the cycle 1 4 2 8 5 7`,`${a}/7 is a bit over ${a*14}%, so start the cycle at ${SEV[a][0]}: 0.${SEV[a]}…`,`= ${c}%`];
  if(a===1)return[`1/${b} = ${UNIT[b]}%`,`= ${c}%`];
  const term=[2,4,5,8,10].includes(b);return[`1/${b} = ${UNIT[b]}%`,`${a} × that = ${term?c:(Math.round(v*100)/100).toFixed(2)+'…'}`,`= ${c}%`]};
S.pct=m=>m.how==='swap'?[`Swap them: ${m.p}% of ${m.N} = ${m.N}% of ${m.p}`,`${m.N}% of ${m.p} = ${n2(m.p*m.N/100)}`]:
  (()=>{const t=m.N/10,tc=Math.floor(m.p/10),f=m.p%10===5,st=[`10% of ${m.N} = ${t}`];
    if(tc)st.push(`${tc*10}% = ${tc} × ${t} = ${n2(t*tc)}`);if(f)st.push(`5% = half of 10% = ${n2(t/2)}`);if(tc&&f)st.push(`${n2(t*tc)} + ${n2(t/2)} = ${n2(m.p*m.N/100)}`);return st})();
S.ncr=(n,k)=>{let v=1;const st=[`Multiply up, dividing as you go (it stays whole)`];for(let i=1;i<=k;i++){const nv=v*(n-k+i)/i;st.push(`${v} × ${n-k+i} ÷ ${i} = ${nv}`);v=nv}return st};
S.odds=m=>{const w=m.ag?m.b:m.a;return[`${m.a} to ${m.b} ${m.ag?'against':'on'}: you win ${w} times in ${m.a+m.b}`,`${w}/${m.a+m.b} = ${d1(100*w/(m.a+m.b))}%`]};
S.ev=m=>{const w=m.p*m.W/100,l=(100-m.p)*m.L/100;return[`${m.p}% × ${m.W} = ${n2(w)}`,`${100-m.p}% × ${m.L} = ${n2(l)}`,`${n2(w)} − ${n2(l)} = ${n2(w-l)}`]};
S.sqrt=N=>{const g=Math.round(Math.sqrt(N)),q=N/g,a=(g+q)/2;return[`${g}² = ${g*g}, close to ${N}`,`${N} ÷ ${g} ${Number.isInteger(q*100)?'=':'≈'} ${(Math.round(q*100)/100)}`,`Average of ${g} and ${Math.round(q*100)/100} ≈ ${(Math.round(a*100)/100)}`,`≈ ${(Math.round(a*10)/10).toFixed(1)}`]};
S.pow=m=>m.k==='two'?(m.n>=10?[`2^10 = 1024`,...Array.from({length:m.n-10},(_,i)=>`double → ${2**(11+i)}`)]:[`2^5 = 32`,...(m.n>5?Array.from({length:m.n-5},(_,i)=>`double → ${2**(6+i)}`):[`2^${m.n} = ${2**m.n}`])]):
  [`${m.n-1}! = ${fact(m.n-1)}`,`× ${m.n} = ${fact(m.n)}`];
const SOUND=['S/Z','T/D','N','M','R','L','J/SH','K/G','F/V','P/B'];
E.sounds=n=>String(n).split('').map(d=>SOUND[+d].split('/')[0]).join('·');
S.m33=(a,b)=>{const h=Math.floor(b/100),r=b%100,big=a*h*100;
  return[`${b} = ${h*100} + ${r}`,`${a} × ${h} = ${fmt(a*h)}, so ${a} × ${h*100} = ${fmt(big)}`,`Hold ${fmt(big)}: say the sounds ${E.sounds(a*h)}`,...S.m32(a,r).map(s=>'  '+s.trim()),`${fmt(big)} + ${fmt(a*r)} = ${fmt(a*b)}`]};
S.m44=(a,b)=>{const a1=Math.floor(a/100),a2=a%100,b1=Math.floor(b/100),b2=b%100,p1=a1*b1,x=a1*b2+a2*b1,p3=a2*b2;
  return[`Chunks: ${a1}|${String(a2).padStart(2,'0')} and ${b1}|${String(b2).padStart(2,'0')}`,`Front: ${a1} × ${b1} = ${fmt(p1)} → ${fmt(p1*10000)} (hold: ${E.sounds(p1)})`,
    `Criss-cross: ${a1}×${b2} + ${a2}×${b1} = ${fmt(a1*b2)} + ${fmt(a2*b1)} = ${fmt(x)} → ${fmt(x*100)}`,`Back: ${a2} × ${b2} = ${fmt(p3)}`,`${fmt(p1*10000)} + ${fmt(x*100)} + ${fmt(p3)} = ${fmt(a*b)}`]};
E.steps=S;

/* ---------- lessons ----------
   gen(tag) makes a worked example for that skill; steps(m) shows the method on it. One method per lesson. */
const gN=t=>+t.replace(/\D/g,'')||7;
function mk(type,cond){for(let i=0;i<5000;i++){const p=T[type].gen();if(!cond||cond(p))return p}return T[type].gen()}
const L={
 'add-ltr':{title:'Add left to right',rule:['Add the tens first, then the ones.','Say the running total in your head: "seventy-seven… eighty-five."'],
   gen:t=>mk('add',p=>p.m.b%10&&p.m.b>10&&p.m.b<100&&p.tags.includes(t)),steps:m=>S.addLtr(m.a,m.b)},
 'add-round':{title:'Round up, then take back',rule:['When a number ends in 7, 8 or 9, add the round number above it, then take back the difference.'],
   gen:t=>mk('add',p=>p.m.b%10>=7&&p.m.b<100&&p.tags.includes(t)),steps:m=>S.addRound(m.a,m.b)},
 'sub-ltr':{title:'Subtract left to right',rule:['Take off the tens first, then the ones.'],
   gen:t=>mk('sub',p=>p.m.a%10&&p.m.a>10&&p.m.a<100&&p.tags.includes(t)),steps:m=>S.subLtr(m.c,m.a)},
 'sub-round':{title:'Take off too much, add back',rule:['When the number you subtract ends in 7, 8 or 9, subtract the round number above it, then add the difference back.'],
   gen:t=>mk('sub',p=>p.m.a%10>=7&&p.m.a<100&&p.m.c-up10(p.m.a)>0&&p.tags.includes(t)),steps:m=>S.subRound(m.c,m.a)},
 'sub-comp':{title:'Use the complement',rule:['Crossing 100? Subtract 100 instead, then add back the complement: what the number needs to reach 100.','Complement trick: first digits make 9, last digits make 10. 57 → 43.'],
   gen:()=>mk('sub',p=>p.m.c>=100&&p.m.a<100&&p.m.a%10&&p.m.a>10&&p.tags.includes('sub.cross100')),steps:m=>S.subComp(m.c,m.a)},
 'mul-ltr':{title:'Multiply left to right',rule:['Split the big number by place value and multiply the biggest part first.','Add as you go and say the running total.'],
   gen:t=>{const n=t.startsWith('mul.x')?gN(t):0;return mk('mul',p=>p.m.b>=12&&p.m.b<100&&p.m.b%10&&(n?p.m.n===n:p.tags.includes(t)&&p.m.n<=9))},steps:m=>S.mulLtr(m.n,m.b)},
 'mul-sub':{title:'Round up, then subtract',rule:['If the big number ends in 7, 8 or 9, round it up, multiply, then subtract the extra.'],
   gen:t=>{const n=t.startsWith('mul.x')?gN(t):0;return mk('mul',p=>p.m.b%10>=7&&p.m.b<100&&(n?p.m.n===n:true)&&p.m.n<=9)},steps:m=>S.mulSub(m.n,m.b)},
 'mul-11':{title:'The 11 trick',rule:['For 11 × a 2-digit number: keep the outside digits and put their sum in the middle.','If the sum is 10 or more, carry the 1 to the front.'],
   gen:()=>mk('mul',p=>p.m.n===11&&p.m.b>=12&&p.m.b<100),steps:m=>S.x11(m.b)},
 'mul-12':{title:'12 is 10 + 2',rule:['Times 10, plus times 2, then add.'],gen:()=>mk('mul',p=>p.m.n===12&&p.m.b>=12&&p.m.b<100),steps:m=>S.x12(m.b)},
 'mul-factor':{title:'Factor it',rule:['12 is 6 × 2 (or 4 × 3). Multiply by one factor, then the other.'],
   gen:()=>mk('mul',p=>p.m.n===12&&p.m.b>=12&&p.m.b<100),steps:m=>S.mulFactor(m.n,m.b)},
 'div-chunk':{title:'Divide in chunks',rule:['Divide off a big round chunk first (tens), then divide what is left.','It is multiplication backwards: how many tens fit?'],
   gen:t=>mk('div',p=>p.m.D/p.m.n>=12&&(t.startsWith('div.d')?p.m.n===gN(t):true)),steps:m=>S.divChunk(m.D,m.n)},
 'div-halve':{title:'Halve both first',rule:['Even divisor? Halve both numbers. Same answer, smaller problem. Repeat while you can.'],
   gen:t=>mk('div',p=>p.m.n===gN(t)&&p.m.D/p.m.n>=12),steps:m=>S.divHalve(m.D,m.n)},
 'div-double':{title:'Dividing by 5',rule:['Double both numbers: dividing by 5 becomes dividing by 10.'],gen:()=>mk('div',p=>p.m.n===5&&p.m.D/5>=12),steps:m=>S.divDouble(m.D)},
 'sq-square':{title:'Squares: down and up',rule:['Move the number down to a round number and up by the same amount. Multiply those two, then add the amount squared.','Ends in 5? Shortcut: first digit × next number up, then stick 25 on the end.'],
   gen:()=>mk('sq2',p=>p.m.x%10!==5),steps:m=>S.square(m.x)},
 'sq-end5':{title:'Squares ending in 5',rule:['First digit × the next number up, then 25.'],gen:()=>mk('sq2',p=>p.m.x%10===5),steps:m=>S.end5(m.x)},
 'm22-add':{title:'2×2: split one number',rule:['Split the number that ends in a small digit into tens and ones.','Do two 2×1 problems and add them.'],
   gen:()=>mk('m22',p=>Math.min(p.m.a%10,p.m.b%10)<=4),steps:m=>S.m22Add(m.a,m.b)},
 'm22-spot':{title:'2×2: spot the shortcut',rule:['Same number: square it. Close together: use a round number between them.','One number factors into small digits: factor it. Ends in 7, 8, 9 or near 100: round up and subtract.','Otherwise split and add.'],
   gen:()=>{const want=pick(['close','factor','sub','square']);return want==='square'?(x=>({type:'m22',q:`${x} × ${x}`,ans:String(x*x),tags:['m22'],m:{a:x,b:x}}))(rint(21,89)):mk('m22',p=>E.m22Method(p.m.a,p.m.b)===want)},steps:m=>S.m22Spot(m.a,m.b)},
 'm31-ltr':{title:'3×1: left to right',rule:['Hundreds first, then tens, then ones. Keep a running total.'],gen:()=>mk('m31',p=>p.m.b%10&&Math.floor(p.m.b/10)%10),steps:m=>S.mulLtr(m.n,m.b)},
 'frac':{title:'Fractions as percents',rule:['Know halves, thirds, quarters, fifths and tenths by heart.','Sevenths go round the cycle 1 4 2 8 5 7.','The rest: take 1/n, then multiply. Answer to one decimal.'],
   gen:()=>mk('frac',p=>p.m.a>1),steps:m=>S.frac(m.a,m.b)},
 'pct':{title:'Percent of a number',rule:['Find 10% (move the point), then build: 5% is half of it, 30% is three of it.'],gen:()=>mk('pct',p=>p.m.how==='bench'&&p.m.p%10===5&&p.m.p>5),steps:S.pct},
 'pct-swap':{title:'Swap the percent',rule:['x% of y is the same as y% of x. 8% of 25 is 25% of 8, which is 2.'],gen:()=>mk('pct',p=>p.m.how==='swap'),steps:S.pct},
 'm32':{title:'3×2: factor or split',rule:['If the 2-digit number factors into small digits, multiply by one, then the other.','If not, split it into tens and ones and add the two 3×1 answers.'],
   gen:()=>mk('m32',p=>smallFactors(p.m.b).length>0),steps:m=>S.m32(m.a,m.b)},
 'ncr':{title:'n choose k, fast',rule:['Build it up: × the next number, ÷ the step number. Every stop is a whole number.'],gen:()=>mk('ncr',p=>p.m.k>=3),steps:m=>S.ncr(m.n,m.k)},
 'odds':{title:'Odds to probability',rule:['"3 to 1 against" means 1 win in 3 + 1 = 4 tries: 25%.','"On" (or "for") means the first number is the wins.'],gen:()=>T.odds.gen(),steps:S.odds},
 'ev':{title:'Expected value',rule:['Chance × win, minus chance × loss.'],gen:()=>T.ev.gen(),steps:S.ev},
 'sqrt':{title:'Square roots: divide and average',rule:['Pick the nearest square you know. Divide by its root. The answer sits between the two: average them.'],gen:()=>T.sqrt.gen(),steps:m=>S.sqrt(m.N)},
 'pow':{title:'Powers of 2 and factorials',rule:['Anchor on 2^5 = 32 and 2^10 = 1024, then double.','Factorials: last one × the next number.'],gen:()=>T.pow.gen(),steps:S.pow},
 'phonetic':{title:'Hold numbers as sounds',rule:['Each digit is a sound: 1 t/d, 2 n, 3 m, 4 r, 5 l, 6 j/sh, 7 k/g, 8 f/v, 9 p/b, 0 s/z.','Vowels are free. NAIL = 25, FISH = 86, CAKE = 77.','Big problems: turn the part you are holding into a word, so your head is free for the next part.'],
   gen:()=>{const w=pick([['MOAT',31],['RAIN',42],['LOVE',58],['PIPE',99],['TOMB',139],['NAMES',230],['ROCKET',471],['MUFFIN',382]]);return{type:'phon',q:`${w[0]} = ?`,ans:String(w[1]),tags:[],m:{w}}},
   steps:m=>[m.w[0].split('').filter(c=>!'AEIOUWHY'.includes(c)).join(' · ')+' → '+m.w[1]]},
 'm33':{title:'3×3: hundreds, then the rest',rule:['Split the second number into its hundreds and a 2-digit part.','Do the hundreds part, hold it as sounds, do the 3×2 part, add.'],gen:()=>T.m33.gen(),steps:m=>S.m33(m.a,m.b)},
 'm44':{title:'4×4: chunks and criss-cross',rule:['Treat each number as two 2-digit chunks.','Front × front, then the criss-cross pair, then back × back. Hold each part as sounds.'],gen:()=>T.m44.gen(),steps:m=>S.m44(m.a,m.b)}
};
E.LES=L;
// which lesson fixes a tag: [plan A, plan B]
E.plans=function(tag){
  const[o,k]=tag.split('.');
  if(o==='add')return['add-ltr','add-round'];
  if(o==='sub')return tag==='sub.cross100'?['sub-comp','sub-ltr']:['sub-ltr','sub-round'];
  if(o==='mul'){if(tag==='mul.x11')return['mul-11','mul-ltr'];if(tag==='mul.x12')return['mul-12','mul-factor'];return['mul-ltr','mul-sub']}
  if(o==='div'){const n=gN(tag);return['div-chunk',n===5?'div-double':(n%2===0?'div-halve':null)]}
  if(o==='sq2')return tag==='sq2.end5'?['sq-end5','sq-square']:['sq-square','sq-end5'];if(o==='m22')return['m22-add','m22-spot'];if(o==='m31')return['m31-ltr','mul-sub'];
  if(o==='frac')return['frac',null];if(o==='pct')return['pct','pct-swap'];
  return[L[o]?o:null,null];
};
E.lessonDrillTag=(id,tag)=>tag;
// Build the screen content for a lesson
E.buildLesson=function(id,tag){const l=L[id];const ex=l.gen(tag);
  const tries=[l.gen(tag),l.gen(tag)];
  return{id,tag,title:l.title,rule:l.rule,ex:{q:ex.q,ans:ex.ans,steps:l.steps(ex.m)},tries:tries.map(p=>({q:p.q,ans:p.ans,m:p.m,steps:l.steps(p.m)}))}};
E.INTRO={2:['sq-square','m22-add','m31-ltr'],3:['frac','pct','m32'],4:['ncr','odds','ev','sqrt','pow']};
E.INTRO_TYPE={'sq-square':'sq2','m22-add':'m22','m31-ltr':'m31','frac':'frac','pct':'pct','m32':'m32','ncr':'ncr','odds':'odds','ev':'ev','sqrt':'sqrt','pow':'pow'};

/* ---------- analysis ---------- */
const st=()=>E.S;
E.scored=()=>st().rounds.filter(r=>r.type==='random'||r.type==='baseline').sort((a,b)=>a.ts-b.ts);
E.r5=()=>{const s=E.scored().slice(-5);return s.length?mean(s.map(r=>r.score)):0};
E.ptsOf=t=>{const m=st().meta;return(m.pts&&m.pts[t])||(T[t]?T[t].pts:1)||1};
E.skillStats=function(){
  const ps=[];for(const r of E.scored())for(const p of r.problems)ps.push(p);
  const l1=ps.filter(p=>E.L1.includes(E.typeOf(p)));
  const base=mean(l1.slice(-C.OWIN).map(p=>Math.min(p.ms,C.CAP)));
  const win={},tot={},ty={};
  for(let i=ps.length-1;i>=0;i--){const p=ps[i];for(const t of p.tags||[]){tot[t]=(tot[t]||0)+1;ty[t]=E.typeOf(p);(win[t]||(win[t]=[])).length<C.WIN&&win[t].push(p)}}
  const out={};
  for(const t in win){const a=win[t],typ=ty[t],cap=E.L1.includes(typ)?C.CAP:C.CAP*Math.max(1,E.ptsOf(typ)),
      avg=mean(a.map(p=>Math.min(p.ms,cap))),err=a.filter(p=>p.wrong).length/a.length,exp=base*E.ptsOf(typ),ratio=exp?avg/exp:0;
    out[t]={tag:t,type:typ,n:tot[t],avg,err,ratio,weak:tot[t]>=C.MIN_N&&(ratio>=C.SLOW||err>C.ERR),sev:Math.max(ratio/C.SLOW,err/C.ERR)}}
  return{overall:base,by:out,total:ps.length};
};
E.expGain=avg=>Math.max(0.5,Math.min(2,2-(avg-50)*1.5/40));
E.plateau=function(now=Date.now()){
  const rs=E.scored(),wk=i=>rs.filter(r=>now-r.ts>=i*7*DAY&&now-r.ts<(i+1)*7*DAY),w=[wk(0),wk(1),wk(2)];
  if(w.some(x=>x.length<5))return{state:'collecting',n:w.map(x=>x.length)};
  const m=w.map(x=>mean(x.map(r=>r.score))),th=E.expGain(m[1]),g1=m[0]-m[1],g2=m[1]-m[2];
  if(g1>=th||g2>=th)return{state:'improving',diff:g1,th};
  return{state:'plateau',diff:g1,th};
};
const dk=ts=>{const d=new Date(ts);return d.getFullYear()+'-'+d.getMonth()+'-'+d.getDate()};
E.dk=dk;
E.streak=function(now=Date.now()){const days=new Set(st().rounds.map(r=>dk(r.ts)));const d=new Date(now);
  if(!days.has(dk(d))){d.setDate(d.getDate()-1);if(!days.has(dk(d)))return 0}let n=0;while(days.has(dk(d))){n++;d.setDate(d.getDate()-1)}return n};
E.today=(now=Date.now())=>E.scored().filter(r=>dk(r.ts)===dk(now)).length;

/* ---------- progression ---------- */
function M(){const m=st().meta;m.level=m.level||1;m.active=m.active||{};m.lq=m.lq||[];m.lr=m.lr||{};m.ms=m.ms||[];m.pts=m.pts||{};m.bonus=m.bonus||{};m.bq=m.bq||[];return m}
E.M=M;
E.mixWeights=function(){const m=M(),rs=E.scored(),out=[];
  for(const t in m.active){if(!T[t]||!T[t].share)continue;const since=rs.filter(r=>r.ts>=m.active[t]).length;out.push([t,T[t].share*Math.min(1,(since+1)/8)])}
  return out};
E.pickRandom=function(w){w=w||E.mixWeights();let x=Math.random();for(const[t,p]of w){if(x<p)return T[t].gen();x-=p}return T[pick(E.L1)].gen()};
E.queueLesson=function(id,tag,kind){const m=M();if(!id||!L[id])return false;if(m.lq.some(q=>q.id===id&&q.tag===tag))return false;m.lq.push({id,tag,kind});return true};
E.roundsSinceLesson=function(){const m=M();return E.scored().filter(r=>r.ts>(m.lastLessonAt||0)).length};
// What the one button does next
E.nextStep=function(now=Date.now()){const m=M();
  if(m.baseline==null){const nb=st().rounds.filter(r=>r.type==='baseline').length;return{kind:'baseline',label:`Baseline ${Math.min(nb+1,3)} of 3`}}
  if(m.lq.length&&(!m.lastLessonAt||E.roundsSinceLesson()>=C.LESSON_GAP)){const q=m.lq[0];return{kind:'lesson',label:'Lesson: '+L[q.id].title,q}}
  if(m.bonus.tier&&E.today(now)>=C.BONUS_AFTER&&m.bonus.lastDay!==dk(now)){
    if(m.bq.length)return{kind:'lesson',label:'Bonus lesson: '+L[m.bq[0].id].title,q:m.bq[0],bonus:true};
    return{kind:'bonus',label:'Bonus: '+E.label(m.bonus.tier)}}
  return{kind:'round',label:'Play'};
};
// Called when a lesson (and its drill) is finished
E.finishLesson=function(q,bonus,now=Date.now()){const m=M();
  const list=bonus?m.bq:m.lq;const i=list.findIndex(x=>x.id===q.id&&x.tag===q.tag);if(i>=0)list.splice(i,1);
  if(!bonus)m.lastLessonAt=now;
  if(q.kind==='intro'){const t=E.INTRO_TYPE[q.id];if(t&&!m.active[t])m.active[t]=now}
  if(q.kind==='fix'){const s=E.skillStats().by[q.tag];m.lr[q.tag]={id:q.id,plan:q.plan||'A',at:now,before:s?s.avg:null,status:'active'}}
};
// Runs after every round. Returns notes for the results screen.
E.afterRound=function(r,now=Date.now()){const m=M(),notes=[];if(r.type==='targeted'||r.type==='bonus')return notes;
  // baseline
  if(r.type==='baseline'&&m.baseline==null){const b=st().rounds.filter(x=>x.type==='baseline').sort((x,y)=>x.ts-y.ts);
    if(b.length>=3){const base=Math.round(mean(b.slice(0,3).map(x=>x.score)));m.baseline=base;m.goal=base+10;notes.push({k:'good',t:`Baseline set: ${base}. First goal: ${base+10}.`})}
    return notes}
  // goal
  if(m.goal!=null&&r.score>=m.goal){const old=m.goal;while(r.score>=m.goal)m.goal+=10;notes.push({k:'good',t:`Goal ${old} hit. Next goal: ${m.goal}.`})}
  // streak milestones
  const sk=E.streak(now);if([7,30,50,100,200,365].includes(sk)&&!m.ms.includes('streak'+sk)){m.ms.push('streak'+sk);notes.push({k:'good',t:`${sk}-day streak.`})}
  // levels
  const avg=E.r5();for(const lv of[2,3,4])if(m.level<lv&&avg>=C.LEVEL_AT[lv]&&m.level===lv-1){m.level=lv;
    for(const id of E.INTRO[lv])E.queueLesson(id,E.INTRO_TYPE[id],'intro');
    notes.push({k:'level',t:`Level ${lv} unlocked. ${lv===2?'Squares, 2×2 and 3×1':lv===3?'Fractions, percents and 3×2':'QT arithmetic: odds, n choose k, EV, roots, powers'} join your rounds, one quick lesson at a time.`})}
  // freeze points for new types once you have a feel for them (attempts 16-30)
  const ss=E.skillStats();
  for(const t in m.active){if(m.pts[t]||!T[t])continue;const ps=[];for(const x of E.scored())for(const p of x.problems)if(E.typeOf(p)===t)ps.push(p);
    if(ps.length>=30&&ss.overall){const a=mean(ps.slice(15,30).map(p=>Math.min(p.ms,C.CAP*4)));m.pts[t]=Math.max(1,Math.min(12,Math.round(a/ss.overall)))}}
  // lesson follow-up: plan B after 3 days if no gain
  for(const tag in m.lr){const l=m.lr[tag];if(l.status!=='active'||now-l.at<C.EVAL_DAYS*DAY)continue;
    const ps=[];for(const x of E.scored())if(x.ts>l.at)for(const p of x.problems)if((p.tags||[]).includes(tag))ps.push(p);
    if(ps.length<8)continue;const after=mean(ps.slice(-C.WIN).map(p=>Math.min(p.ms,C.CAP))),s=ss.by[tag];
    if((l.before&&after<=l.before*0.9)||(s&&!s.weak)){l.status='fixed';l.after=after;
      notes.push({k:'good',t:l.before&&after<=l.before*0.9?`Your ${E.label(tag)} went from ${(l.before/1000).toFixed(1)}s to ${(after/1000).toFixed(1)}s.`:`${E.label(tag)} is no longer a weak spot.`});
      if(!m.ms.includes('firstfix')){m.ms.push('firstfix');notes.push({k:'good',t:'First skill fixed.'})}}
    else{const[,b]=E.plans(tag);if(l.plan==='A'&&b){l.status='switch';m.lq.push({id:b,tag,kind:'fix',plan:'B'});notes.push({k:'info',t:`${E.label(tag)} hasn't moved yet, so there's a different method waiting for you.`})}else l.status='tried'}}
  // plateau → lessons on the weakest skills (at most one batch a week)
  const pl=E.plateau(now);
  if(pl.state==='plateau'&&!m.lq.some(q=>q.kind==='fix')&&now-(m.plateauAt||0)>=7*DAY){
    const busy=t=>{const l=m.lr[t];return l&&(l.status==='active'||now-l.at<14*DAY)};
    const weak=Object.values(ss.by).filter(s=>s.weak&&!busy(s.tag)&&E.plans(s.tag)[0]).sort((a,b)=>b.sev-a.sev);
    let added=0;for(const s of weak){if(added>=2)break;
      if(s.tag.startsWith('div.d')){const mt='mul.x'+gN(s.tag),ms=ss.by[mt];if(ms&&ms.weak&&!busy(mt)){m.lq.push({id:E.plans(mt)[0],tag:mt,kind:'fix',plan:'A'});added++;continue}}
      m.lq.push({id:E.plans(s.tag)[0],tag:s.tag,kind:'fix',plan:'A'});added++}
    if(added){m.plateauAt=now;notes.push({k:'info',t:`Plateau: your weekly gain is under ${pl.th.toFixed(1)}. Lessons on your weakest skills are next.`})}}
  // bonus unlocks
  if(!m.bonus.tier){const s=ss.by.m32;if(s&&s.n>=C.MIN_N&&s.err<=C.ERR&&s.avg<=C.M32_TARGET){m.bonus.tier='m33';m.bonus.at=now;
    m.bq.push({id:'phonetic',tag:'phon',kind:'bonus'},{id:'m33',tag:'m33',kind:'bonus'});notes.push({k:'level',t:'Bonus track unlocked: 3×3. It shows up after your daily rounds.'})}}
  return notes;
};
// After a bonus set
E.afterBonus=function(r,now=Date.now()){const m=M(),notes=[];m.bonus.lastDay=dk(now);
  if(m.bonus.tier==='m33'){const ps=[];for(const x of st().rounds)if(x.type==='bonus')for(const p of x.problems)if(E.typeOf(p)==='m33'&&!p.skipped)ps.push(p);
    const all=[];for(const x of st().rounds)if(x.type==='bonus')for(const p of x.problems)if(E.typeOf(p)==='m33')all.push(p);
    const last=all.slice(-10),acc=last.length?last.filter(p=>!p.wrong&&!p.skipped).length/last.length:0,avg=mean(last.filter(p=>!p.skipped).map(p=>p.ms));
    if(last.length>=10&&acc>=0.9&&avg<=C.M33_TARGET){m.bonus.tier='m44';m.bq.push({id:'m44',tag:'m44',kind:'bonus'});notes.push({k:'level',t:'4×4 unlocked. Your ceiling is in sight.'})}}
  if(!m.ms.includes('bonus-'+m.bonus.tier)&&r.problems.some(p=>!p.wrong&&!p.skipped)){m.ms.push('bonus-'+m.bonus.tier);notes.push({k:'good',t:`First ${E.label(m.bonus.tier)} solved.`})}
  return notes};
E.finishBonusLesson=function(q){const m=M();const i=m.bq.findIndex(x=>x.id===q.id);if(i>=0)m.bq.splice(i,1)};

/* journey bar: baseline → JS_READY, with level checkpoints */
E.journey=function(){const m=M(),b=m.baseline??0,avg=E.r5(),end=C.JS_READY,lo=Math.min(b,40);
  const pos=v=>Math.max(0,Math.min(1,(v-lo)/(end-lo)));
  return{pct:pos(avg),avg,checks:[2,3,4].map(l=>({l,at:C.LEVEL_AT[l],x:pos(C.LEVEL_AT[l]),done:m.level>=l})),done:avg>=end}};

if(typeof module!=='undefined')module.exports=E;else root.E=E;
})(typeof window!=='undefined'?window:globalThis);
