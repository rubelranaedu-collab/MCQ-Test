// Exam data is loaded from the Google Sheet by exam code
let EXAM={}, QUESTIONS=[], CODE='';
/* ===== SETTINGS ===== */
const URL_GAS='https://script.google.com/macros/s/AKfycby_1W5w-E2Z7XMriELPJBGfzeWgBsBoTomFE6Ig2VLYYaWCZmibkWLeabtGymghmhrMQw/exec';
const PHONE='8801748699208';
let KEY='';

const $=s=>document.querySelector(s), app=$('#app');
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
let S, timer;
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}};
const typeset=()=>(window.MathJax&&MathJax.typesetPromise?MathJax.typesetPromise():Promise.resolve()).then(()=>fitOptions(app));
const today=()=>new Date().toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric'});
const brand=()=>`<div class="hero"><h1>${esc(EXAM.title||'Chapter Test')}</h1><span>${esc(EXAM.chapter)}</span></div>`;

function paper(mode){ // mode: exam | review | blank
 let last='';
 return QUESTIONS.map((x,i)=>{
  let head='';
  if(x.stem&&x.stem!==last){head=`<div class="card stem">${x.stem}</div>`;last=x.stem}
  const pick=S.answers[i];
  return head+`<div class="card qc"><b>${i+1}.</b> ${x.q}<div class="opts">${x.o.map((o,j)=>{
   let c='',m='';
   if(mode==='review'){if(j===x.a){c='ok';m='✓'}else if(j===pick){c='bad';m='✕'}}
   const lead=mode==='exam'?`<input type="radio" name="q${i}" value="${j}" ${pick===j?'checked':''}>`:`(${'abcd'[j]})${mode==='review'&&pick===j?' ●':''}`;
   return `<label class="opt ${c}">${lead}<span>${o}</span><span class="mark">${m}</span></label>`}).join('')}</div>${mode==='review'&&pick===undefined?'<small>Not answered</small>':''}</div>`;
 }).join('');
}

function lobby(){
 const rows=[['Class',EXAM.class],['Chapter',EXAM.chapter],['Topic',EXAM.topic],['Total marks',EXAM.total],['Time limit',EXAM.minutes+' minutes'],['Exam date',today()]];
 app.innerHTML=`<main><div class="card brand">${brand()}<div class="meta">${rows.map(r=>`<div><small>${r[0]}</small>${esc(r[1])}</div>`).join('')}</div>
 <p><b>Read the exam info before you start, then write your name.</b></p>
 <input type="text" id="name" placeholder="Student name" maxlength="60" value="${esc(S.name)}"><p id="err" style="color:var(--red)"></p><button id="go">${S.phase==='exam'?(Date.now()<S.end?'Resume Exam (timer is running)':'Time is up: See Result'):'Enter Exam Hall'}</button>${S.phase==='result'?'<button class="alt" id="last">View Last Result</button>':''}</div></main>`;
 $('main .card').insertAdjacentHTML('beforeend','<button class="alt" id="other">Use another exam code</button>');
 $('#other').onclick=()=>codeScreen();
 if($('#last'))$('#last').onclick=()=>{result();scrollTo(0,0)};
 $('#go').onclick=()=>{if(S.phase==='exam')return exam();const n=$('#name').value.trim();if(!n){$('#err').textContent='Type your name to enter.';return}S.name=n;begin()};
}

function start(){
 S.phase='exam';S.answers={};S.start=Date.now();S.end=S.start+EXAM.minutes*60000;save();exam();scrollTo(0,0);
}

function exam(){
 app.innerHTML=`<div class="hud"><div><span class="clock" id="box"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M9 2h6"/></svg><b id="clock"></b></span><span id="count"></span></div><div><progress id="bar" max="${QUESTIONS.length}"></progress></div></div><main>${paper('exam')}<button id="sub">Submit Exam</button></main>`;
 app.onchange=e=>{if(e.target.type==='radio'){S.answers[e.target.name.slice(1)]=+e.target.value;save();hud()}};
 $('#sub').onclick=()=>{
  const left=QUESTIONS.length-Object.keys(S.answers).length;
  if(!left)return submit();
  app.insertAdjacentHTML('beforeend',`<div class="overlay" id="ask"><div class="card"><h2>${left} unanswered</h2><p>Submit anyway?</p><button id="yes">Submit Exam</button><button class="alt" id="no">Keep working</button></div></div>`);
  $('#yes').onclick=submit;$('#no').onclick=()=>$('#ask').remove();
 };
 clearInterval(timer);timer=setInterval(hud,500);hud();typeset();
}

function hud(){
 if(S.phase!=='exam')return;
 const s=Math.max(0,Math.ceil((S.end-Date.now())/1000)), n=Object.keys(S.answers).length;
 $('#box').classList.toggle('low',s<=60);$('#clock').textContent=String(s/60|0).padStart(2,'0')+':'+String(s%60).padStart(2,'0');
 $('#count').textContent=`Attempted ${n}, remaining ${QUESTIONS.length-n}`;
 $('#bar').value=n;
 if(!s)submit();
}

function submit(){
 if(S.phase!=='exam')return;
 clearInterval(timer);
 let correct=0,wrong=0;
 QUESTIONS.forEach((x,i)=>{if(S.answers[i]===x.a)correct++;else if(S.answers[i]!==undefined)wrong++});
 const total=QUESTIONS.length, sec=Math.round((Math.min(Date.now(),S.end)-S.start)/1000);
 const r={timestamp:new Date().toISOString(),date:today(),studentName:S.name,class:EXAM.class,chapter:EXAM.chapter,topic:EXAM.topic,
  score:Math.round(correct*EXAM.total/total*100)/100,totalMarks:EXAM.total,examCode:CODE,cardId:cardId(),percentage:Math.round(correct/total*100),timeTaken:`${sec/60|0}m ${sec%60}s`,
  answersJSON:JSON.stringify(QUESTIONS.map((x,i)=>({q:i+1,chosen:S.answers[i]??null,correct:x.a})))};
 S.result={...r,correct,wrong,skipped:total-correct-wrong};
 S.history.push(S.result);S.queue.push(r);S.phase='result';save();
 app.innerHTML=`<div class="overlay"><div class="card"><div class="spin"></div><p>Checking your script & calculating marks...</p></div></div>`;
 send();
 setTimeout(()=>{result();party()},4000);
}

let sending=false;
async function send(){ // unsent attempts stay queued until the network works
 if(sending)return;sending=true;
 while(S.queue.length){
  try{await fetch(URL_GAS,{method:'POST',mode:'no-cors',keepalive:true,body:JSON.stringify(S.queue[0])});S.queue.shift();save()}
  catch(e){break}
 }
 sending=false;
}
addEventListener('online',send);

function result(){
 const r=S.result,p=r.percentage;
 const [icon,head,msg,col]=p<40?['🌱','Keep going','Do not give up. Go back over the chapter basics and try again.','#c4262e']:p<60?['📈','Steady progress','Sharpen the key ideas and you will climb higher.','#b86e00']:p<80?['👏','Well done','You have a good command and solid accuracy.','#1d5fbf']:['🏆','Outstanding','You have mastered this. Celebrate, champion!','#137a45'];
 app.innerHTML=`<main><div class="card brand" style="--tier:${col};--p:${p}">${brand()}<h2>${esc(r.studentName)}</h2><div class="ring"><div><b>${p}%</b>${r.score} / ${r.totalMarks}</div></div>
 <div class="msg"><i>${icon}</i><span><b>${head}</b>${msg}</span></div>
 <div class="stats">${[['Correct',r.correct],['Wrong',r.wrong],['Unanswered',r.skipped],['Time taken',r.timeTaken]].map(x=>`<div>${x[1]}<small>${x[0]}</small></div>`).join('')}</div>
 ${p>=80?'<button id="gift" class="gift">🎁 Open Your Gift</button>':''}
 <button id="mycard" class="gift">🏅 Download My Card</button>
 <button id="show">Show Answer Sheet</button><button class="alt" id="pc">Print Checked Answer Paper</button><button class="alt" id="pq">Print Question Paper Only</button><button id="wa" style="background:var(--green);border-color:var(--green)">Send Report to WhatsApp</button><button class="alt" id="again">Retake Exam</button><button class="alt" id="clear">Clear All</button></div><div id="sheet" hidden>${paper('review')}</div></main>`;
 $('#show').onclick=()=>{const h=$('#sheet').hidden=!$('#sheet').hidden;$('#show').textContent=h?'Show Answer Sheet':'Hide Answer Sheet';typeset()};
 $('#pc').onclick=()=>print_('review');
 $('#pq').onclick=()=>print_('blank');
 $('#wa').onclick=()=>open(`https://wa.me/${PHONE}?text=`+encodeURIComponent(`Exam report\nName: ${r.studentName}\nClass: ${r.class}\nChapter: ${r.chapter}\nScore: ${r.score}/${r.totalMarks}\nPercentage: ${p}%\nDate: ${r.date}`),'_blank');
 $('#again').onclick=begin;
 if($('#gift'))$('#gift').onclick=gift;
 $('#mycard').onclick=showCard;
 $('#clear').onclick=e=>{const b=e.target;if(!b.dataset.sure){b.dataset.sure=1;b.textContent='Tap again to clear all';return}
  S={...blank(),queue:S.queue};save();lobby();scrollTo(0,0)};
 typeset();
}

async function print_(mode){
 const r=S.result, checked=mode==='review';
  $('#print').innerHTML=`<div class="phead"><h1>${esc(EXAM.title)}</h1><div style="display:flex;justify-content:space-between;align-items:center;gap:6mm;margin:4px 0 8px;text-align:left"><span style="font-size:14pt"><b>Name: ${esc(r.studentName||S.name)}</b></span>${checked?`<span class="total" style="position:static;margin:0;white-space:nowrap">Total Mark: <big>${r.score} / ${r.totalMarks}</big></span>`:''}</div><div class="pgrid"><span><b>Class:</b> ${esc(EXAM.class)}</span><span><b>Chapter name:</b> ${esc(EXAM.chapter)}</span><span><b>Topic:</b> ${esc(EXAM.topic)}</span><span><b>Date:</b> ${checked?r.date:'______________'}</span><span><b>Time:</b> ${EXAM.minutes} minutes</span><span><b>Marks:</b> ${EXAM.total}</span></div></div><div class="qs">${paper(mode)}</div>`;
 await typeset();const pr=$('#print');pr.classList.add('sizing');fitOptions(pr);pr.classList.remove('sizing');window.print();
}

const PRIZES=['💵 $1000 cash','📱 iPhone 17 Pro Max','💻 MacBook Pro','🏍️ A brand new bike','✈️ A world tour ticket'];
function gift(){
 if(!S.result.prize){S.result.prize=PRIZES[Math.random()*PRIZES.length|0];save()}
 app.insertAdjacentHTML('beforeend',`<div class="overlay" id="gbox"><div class="card"><h2>Scratch the card!</h2><div class="scratch"><div><span>You won</span><b>${S.result.prize}</b><small>Just for fun, not a real prize 😜</small></div><canvas id="sc" width="280" height="170"></canvas></div><button id="shut">Close</button></div></div>`);
 $('#shut').onclick=()=>$('#gbox').remove();
 const c=$('#sc'),g=c.getContext('2d',{willReadFrequently:true});
 g.fillStyle='#b9c0cc';g.fillRect(0,0,280,170);g.fillStyle='#14284b';g.font='bold 20px sans-serif';g.textAlign='center';g.fillText('✨ Scratch here ✨',140,92);
 g.globalCompositeOperation='destination-out';
 let down=false,done=false;
 const rub=e=>{if(!down||done)return;const b=c.getBoundingClientRect();g.beginPath();g.arc((e.clientX-b.left)*280/b.width,(e.clientY-b.top)*170/b.height,20,0,7);g.fill()};
 c.onpointerdown=e=>{down=true;c.setPointerCapture(e.pointerId);rub(e)};
 c.onpointermove=rub;
 c.onpointerup=c.onpointercancel=()=>{down=false;const d=g.getImageData(0,0,280,170).data;let n=0;for(let i=3;i<d.length;i+=4)if(!d[i])n++;
  if(!done&&n>280*170*.4){done=true;c.style.opacity=0;party()}};
}

function party(){
 if(matchMedia('(prefers-reduced-motion:reduce)').matches)return;
 const c=$('#confetti'),g=c.getContext('2d');c.hidden=false;c.width=innerWidth;c.height=innerHeight;
 const bits=Array.from({length:150},()=>({x:Math.random()*c.width,y:-Math.random()*c.height,v:2+Math.random()*4,a:Math.random()*6,col:`hsl(${Math.random()*360} 85% 55%)`}));
 const t0=Date.now();
 (function f(){g.clearRect(0,0,c.width,c.height);bits.forEach(b=>{b.y+=b.v;b.a+=.1;g.fillStyle=b.col;g.fillRect(b.x+Math.sin(b.a)*15,b.y,8,12*Math.abs(Math.cos(b.a)))});
  if(Date.now()-t0<5000)requestAnimationFrame(f);else c.hidden=true})();
}

/* ===== EXAM CODE ===== */
const blank=()=>({phase:'lobby',name:'',answers:{},history:[],queue:[]});
const read=k=>{try{return JSON.parse(localStorage.getItem(k))}catch(e){return null}};
const write=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
const fetchExam=async code=>(await fetch(URL_GAS+'?exam='+encodeURIComponent(code),{cache:'no-store'})).json();

function use(x){
 CODE=x.code;KEY='chtest-'+CODE;
 EXAM={title:x.title,class:x.class,chapter:x.chapter,topic:x.topic,minutes:+x.minutes,total:+x.totalMarks};
 QUESTIONS=JSON.parse(x.questionsJSON);
 S=read(KEY)||blank();
 write('chtest-exam-'+CODE,x);write('chtest-last',CODE);
}

function codeScreen(msg=''){
 clearInterval(timer);
 app.innerHTML=`<main><div class="card brand"><div class="hero"><h1>Chapter Test</h1><span>Enter your exam code</span></div>
 <p><input type="text" id="code" placeholder="Exam code" maxlength="30" autocapitalize="characters" value="${esc(CODE||new URLSearchParams(location.search).get('code')||read('chtest-last')||'')}"></p>
 <p id="err" style="color:var(--red)">${esc(msg)}</p><button id="open">Open Exam</button></div></main>`;
 $('#open').onclick=async()=>{
  const code=$('#code').value.trim().toUpperCase();if(!code)return;
  const b=$('#open');b.disabled=true;b.textContent='Loading...';
  const saved=read('chtest-exam-'+code), st=read('chtest-'+code);
  let res;try{res=await fetchExam(code)}catch(e){res={message:'No internet connection. Try again.'}}
  if(res.status==='success'){use(res.exam);lobby()}
  else if(saved&&st&&st.phase!=='lobby'){use(saved);lobby()} // closed or offline: resume or see result
  else codeScreen(res.message);
 };
}

/* a new attempt is allowed only while the exam is open */
async function begin(){
 let res;try{res=await fetchExam(CODE)}catch(e){res={message:'Connect to the internet to start.'}}
 if(res.status!=='success')return codeScreen(res.message);
 const keep=S;use(res.exam);S=keep;start();
}

async function sendAll(){ // unsent results from the last exam used
 const last=read('chtest-last');if(!last)return;
 const x=read('chtest-exam-'+last);if(x){use(x);await send()}
}
sendAll();
codeScreen();

/* ===== DOWNLOADABLE RESULT CARD (credit card shape) ===== */
function cardId(){
 const A='ABCDEFGHJKLMNPQRSTUVWXYZ',D='23456789',all=A+D,n=crypto.getRandomValues(new Uint32Array(10));
 return Array.from(n,(v,i)=>{const set=i===0?A:i===1?D:all;return set[v%set.length]}).join('');
}
function cardSVG(r){
 const p=r.percentage,T=p>=80?[3,'SUPER STAR','Outstanding! You have mastered this. Celebrate!','#0b1638','#2a1d5c','#ffd36b','TOP SCORE']
  :p>=60?[2,'WELL DONE','Good command and solid accuracy. Keep it up!','#052b3c','#0f6b72','#7ff0dc','GREAT JOB']
  :p>=40?[1,'GOOD EFFORT','Steady progress. You will climb higher!','#2b1244','#8a2f6b','#ffb4d0','GOING UP']
  :[0,'PARTICIPATION','Do not give up. Try again, you can do it!','#17242f','#47657a','#a9e6b8','I TRIED'];
 const [n,title,msg,c1,c2,acc,badge]=T, sl=n?'#fff0a8':'#e8f4ff', sd=n?'#f0a500':'#8fa9bf';
 const fit=(s,max,w)=>Math.min(max,Math.floor(w/(String(s).length*.62)));
 const t=(x,y,s,size,fill='#fff',extra='')=>`<text x="${x}" y="${y}" font-family="Inter,Roboto,sans-serif" font-weight="bold" font-size="${size}" fill="${fill}" ${extra}>${esc(s)}</text>`;
 const pt=(x,y,q,d)=>`${(x+q*Math.sin(d*Math.PI/180)).toFixed(1)},${(y-q*Math.cos(d*Math.PI/180)).toFixed(1)}`;
 const star=(x,y,q)=>`<circle cx="${x}" cy="${y}" r="${q*1.25}" fill="url(#glow)"/><polygon points="${Array.from({length:10},(_,i)=>pt(x,y,i%2?q*.45:q,36*i)).join(' ')}" fill="${sd}" stroke="#fff7d1" stroke-width="5" stroke-linejoin="round"/>`+
  [0,1,2,3,4].map(i=>`<polygon points="${x},${y} ${pt(x,y,q,72*i)} ${pt(x,y,q*.45,72*i-36)}" fill="${sl}"/>`).join('');
 const spark=(x,y,q,c='#fff')=>`<path d="M${x} ${y-q}Q${x} ${y} ${x+q} ${y}Q${x} ${y} ${x} ${y+q}Q${x} ${y} ${x-q} ${y}Q${x} ${y} ${x} ${y-q}Z" fill="${c}"/>`;
 const stars={3:[[745,122,45],[840,100,64],[935,122,45]],2:[[805,112,54],[915,112,54]],1:[[890,112,64]],0:[[890,108,46]]}[n];
 return `<svg xmlns="http://www.w3.org/2000/svg" width="1012" height="638" viewBox="0 0 1012 638"><defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient><radialGradient id="glow"><stop offset="0" stop-color="${sl}" stop-opacity=".55"/><stop offset="1" stop-color="${sl}" stop-opacity="0"/></radialGradient></defs>
 <rect width="1012" height="638" rx="40" fill="url(#bg)"/><circle cx="820" cy="470" r="150" fill="#fff" opacity=".06"/><path d="M0 500Q260 420 540 510T1012 480V598Q1012 638 972 638H40Q0 638 0 598Z" fill="#000" opacity=".22"/>
 <rect x="18" y="18" width="976" height="602" rx="28" fill="none" stroke="${acc}" stroke-width="2.5" opacity=".8"/>
 ${spark(520,70,9,acc)+spark(610,130,6)+spark(560,200,10)+spark(660,250,7,acc)+spark(705,62,17)+spark(975,62,12,acc)}
 ${t(58,82,'CHAPTER TEST',22,acc,'letter-spacing="7"')+t(56,144,title,54)}
 ${n?'':`<path d="M865 130L840 200L874 188L890 214L900 150ZM915 130L940 200L906 188L890 214L880 150Z" fill="${acc}"/>`}${stars.map(s=>star(...s)).join('')}
 <path d="M58 180H430" stroke="${acc}" stroke-width="4" stroke-linecap="round"/>
 ${t(58,238,'AWARDED TO',17,acc,'letter-spacing="4"')+t(56,305,r.studentName,fit(r.studentName,60,660))}
 ${t(58,366,'CHAPTER',16,acc,'letter-spacing="3"')+t(58,404,r.chapter,fit(r.chapter,30,390))+t(470,366,'EXAM DATE',16,acc,'letter-spacing="3"')+t(470,404,r.date,fit(r.date,30,260))}
 <rect x="742" y="232" width="212" height="180" rx="26" fill="#fff"/>${t(848,312,r.score+'/'+r.totalMarks,fit(r.score+'/'+r.totalMarks,60,200),c1,'text-anchor="middle"')}<rect x="790" y="335" width="116" height="48" rx="24" fill="${c2}"/>${t(848,369,p+'%',28,'#fff','text-anchor="middle"')}
 ${t(58,475,msg,27)}<rect x="56" y="528" width="300" height="62" rx="14" fill="#000" opacity=".35"/><rect x="372" y="528" width="350" height="62" rx="14" fill="#000" opacity=".35"/>${t(392,553,'EXAM ID',13,acc,'letter-spacing="3"')+t(392,579,r.examCode||CODE,fit(r.examCode||CODE,25,310),'#fff','letter-spacing="1"')}${t(76,553,'CARD ID',13,acc,'letter-spacing="3"')+t(76,579,r.cardId,25,'#fff','letter-spacing="4"')}
 <g transform="rotate(-6 850 540)"><rect x="745" y="510" width="210" height="58" rx="29" fill="${acc}" stroke="#fff" stroke-width="5"/>${t(850,549,badge,25,c1,'text-anchor="middle"')}</g>
 ${t(506,611,'© 2026 Rubel Rana',14,'#fff','text-anchor="middle"')}</svg>`;
}
function showCard(){
 if(!S.result.cardId){S.result.cardId=cardId();save()}
 const img=new Image();
 img.onload=()=>{
  const c=document.createElement('canvas');c.width=1012;c.height=638;c.getContext('2d').drawImage(img,0,0);
  const url=c.toDataURL('image/png');
  app.insertAdjacentHTML('beforeend',`<div class="overlay" id="cbox"><div class="card" style="max-width:520px"><img src="${url}" alt="Your result card" style="width:100%"><a id="dl" class="dl" href="${url}" download="result-card-${S.result.cardId}.png">Download PNG</a><p><small>If it does not download, press and hold the card to save it.</small></p><button class="alt" id="cshut">Close</button></div></div>`);
  $('#cshut').onclick=()=>$('#cbox').remove();
 };
 img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(cardSVG(S.result));
}

/* ===== AUTO OPTION LAYOUT: 2x2 when all four fit, otherwise one per line ===== */
document.head.insertAdjacentHTML('beforeend',`<style>
.opts.one{grid-template-columns:minmax(0,1fr)!important}
.opts.measure{grid-template-columns:max-content max-content!important}
.opts.measure .opt{white-space:nowrap}
.opts.measure svg{max-width:none}
/* off-screen copy of the A4 layout, used only for measuring */
#print.sizing{display:block;position:absolute;left:-9999px;top:0;width:190mm;font:10.5pt/1.3 "Times New Roman",Tinos,serif}
#print.sizing .qs{columns:2;column-gap:7mm}
#print.sizing .card{border:0;padding:0;font-size:10.5pt}
#print.sizing .opts{gap:1px 8px}
#print.sizing .opt{min-height:0;padding:1px 3px;gap:4px}
</style>`);
function fitOptions(root){
 root.querySelectorAll('.opts').forEach(box=>{
  box.classList.remove('one');
  if(!box.clientWidth)return; // hidden: measured again when shown
  box.classList.add('measure');
  const widest=Math.max(...[...box.children].map(o=>o.getBoundingClientRect().width));
  box.classList.remove('measure');
  box.classList.toggle('one',widest>(box.clientWidth-8)/2);
 });
}
addEventListener('resize',()=>fitOptions(app));
addEventListener('load',()=>fitOptions(app));
