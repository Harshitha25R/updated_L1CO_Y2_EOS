/* Question data lives in questions.js. Points, badge limits and option order match the original package
   (except question 11, whose steps used to start in the correct order). */
const POINTS={"Remember/Understand":4,"Application":6,"HOTS":10};
const FILES=["fruit_catcher","scrolling_scene","square_drawer","maths_quiz","obstacle_hit","mouse_painter"];
const TOPICS=["Fruit catcher","Scrolling scene","Square drawer","Maths quiz","Obstacle hit","Mouse painter"];
const TOTAL=QUESTIONS.length,PER_FILE=3,PER_MILESTONE=6;
const REDUCED=matchMedia("(prefers-reduced-motion:reduce)").matches;

let screen="intro",index=0,answers=[],order=[],sound=false,revealTimer=null;
const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const isSequence=q=>q.type==="Arrange/Sequence";
const isTrueFalse=q=>q.type==="True/ False";

/* ---------- Shell ---------- */
function scale(){return Math.min(innerWidth/1920,innerHeight/1080);}
function fit(){$("stage").style.transform=`scale(${scale()})`;}
addEventListener("resize",fit);fit();

function say(text,good){$("console").textContent=text;$("console").classList.toggle("good",!!good);}
function setRun(label,enabled=true){$("runLabel").textContent=label;$("runBtn").disabled=!enabled;$("runBtn").hidden=false;}
function tab(name){return `<div class="tabs"><div class="tab">${name}</div></div>`;}

function drawProgress(done,current=-1){
 $("fileTree").innerHTML=FILES.map((name,f)=>{
  const first=f*PER_FILE,active=current>=first&&current<first+PER_FILE,complete=done>=first+PER_FILE;
  const pips=[0,1,2].map(n=>`<span class="pip${first+n<done?" done":first+n===current?" current":""}"></span>`).join("");
  const state=complete?"completed":active?"current":"not started";
  let html=`<li class="file${active?" active":""}${complete?" done":""}" aria-label="${TOPICS[f]}, ${state}"${active?' aria-current="step"':""}><span>${name}</span><span class="pips" aria-hidden="true">${pips}</span></li>`;
  const end=first+PER_FILE;
  if(end%PER_MILESTONE===0)html+=`<li class="flag${done>=end?" done":""}"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 1h2v18H4zM7 2h11l-3.5 4L18 10H7z"/></svg>Milestone ${end/PER_MILESTONE}</li>`;
  return html;
 }).join("");
 $("questionCount").textContent=current>=0?`Question ${current+1} of ${TOTAL}`:done?`${done} of ${TOTAL} done`:`${TOTAL} questions`;
 $("countFill").style.width=`${done/TOTAL*100}%`;
 $("countTrack").setAttribute("aria-valuenow",done);
}

/* ---------- Sound ---------- */
function setSound(on){
 sound=on;const player=$("bgm");
 $("soundBtn").textContent=`Sound: ${on?"On":"Off"}`;$("soundBtn").setAttribute("aria-pressed",on);
 if(on){player.volume=.16;const p=player.play();if(p&&p.catch)p.catch(()=>{if(sound)setSound(false);});}
 else{player.pause();player.currentTime=0;}
}

/* ---------- Screens ---------- */
function shuffle(arr,seed){const a=arr.slice();let x=(seed>>>0)||123456789;for(let i=a.length-1;i>0;i--){x=(1664525*x+1013904223)>>>0;const j=x%(i+1);[a[i],a[j]]=[a[j],a[i]];}return a;}

function showIntro(){
 screen="intro";drawProgress(0);
 $("panel").innerHTML=`<div class="pane">${tab("start_here")}<div class="page"><h1>End of Skill assessment</h1>
 <p>Welcome back! Now that you have explored the world of Coding, it’s time for the final challenge. This is your opportunity to show what you’ve learned.</p>
 <p>Read each question carefully before selecting your answer. Stay focused, trust your knowledge, and give it your best.</p>
 <dl class="facts"><div><dt>Questions</dt><dd>${TOTAL}</dd></div><div><dt>Time</dt><dd>About 20 minutes</dd></div><div><dt>Milestones</dt><dd>3</dd></div></dl></div></div>`;
 say("Ready when you are.");setRun("Start assessment");
}

function start(){
 index=0;answers=Array(TOTAL).fill(null);
 order=QUESTIONS.map((q,i)=>{
  const ids=q.options.map((_,j)=>j);
  if(isTrueFalse(q))return ids;
  const mixed=shuffle(ids,(i+1)*997+q.question.length);
  // Never show an arrange question already solved.
  if(isSequence(q)&&isCorrect(q,mixed))mixed.push(mixed.shift());
  return mixed;
 });
 setSound(true);showQuestion();
}

function showQuestion(){
 screen="question";clearTimeout(revealTimer);
 const q=QUESTIONS[index],file=FILES[Math.floor(index/PER_FILE)];
 drawProgress(index,index);$("helpBtn").textContent="Hint";
 $("panel").innerHTML=`<div class="pane code">${tab(file)}<div class="pane-body"><p class="scenario">${esc(q.scenario)}</p>
  <div class="canvas"><img src="${esc(q.scenarioImage)}" alt="Scenario code blocks"><button class="zoom-btn" id="zoomBtn"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5l5 5M10.5 7.8v5.4M7.8 10.5h5.4"/></svg>Enlarge</button></div></div></div>
 <div class="pane">${tab(`question_${String(index+1).padStart(2,"0")}`)}<div class="pane-body"><h1 class="question">${esc(q.question)}</h1>
  <div class="reading" id="reading"><div>Read the question and look at the code first.</div><div class="reading-track"><i id="readingFill"></i></div><button class="btn quiet" id="skipBtn">I’ve read it, show the answers</button></div>
  <div id="answerArea" style="display:contents"></div></div></div>`;
 $("zoomBtn").onclick=()=>openZoom(q.scenarioImage);
 $("skipBtn").onclick=reveal;
 setRun("Run",false);
 const justSaved=index%PER_MILESTONE>0;
 say(justSaved?`Question ${index} saved.`:"Answers will appear in a moment.",justSaved);
 // Same reading time as the original: 5 seconds for a one-line question, 8 for a longer one.
 const heading=document.querySelector(".question"),lines=Math.round(heading.offsetHeight/parseFloat(getComputedStyle(heading).lineHeight));
 const wait=lines>1?8000:5000;
 $("readingFill").style.animationDuration=`${wait}ms`;
 revealTimer=setTimeout(reveal,wait);
}

function reveal(){
 clearTimeout(revealTimer);
 if(screen!=="question"||!$("reading"))return;
 const q=QUESTIONS[index],area=$("answerArea");$("reading").remove();
 if(isSequence(q)){
  area.innerHTML=`<p class="instruction">Drag each step into place, or use the arrows.</p><ol class="answers reveal" id="steps">${order[index].map(id=>stepHtml(id,q.options[id])).join("")}</ol>`;
  $("steps").querySelectorAll(".step").forEach(enableStep);
  updateSteps();say("Put the steps in order, then press Run.");
 }else{
  area.innerHTML=`<div class="answers reveal${isTrueFalse(q)?" truefalse":""}" role="radiogroup" aria-label="Answers">${order[index].map(id=>`<button class="option" role="radio" aria-checked="false" data-id="${id}"><span>${esc(q.options[id])}</span></button>`).join("")}</div>`;
  area.querySelectorAll(".option").forEach(b=>b.onclick=()=>choose(b));
  say("Choose an answer.");
 }
}

function choose(btn){
 answers[index]=Number(btn.dataset.id);
 document.querySelectorAll(".option").forEach(b=>b.setAttribute("aria-checked",b===btn));
 setRun("Run");say("Answer selected. Press Run to lock it in.",true);
}

/* ---------- Arrange steps ---------- */
function stepHtml(id,text){
 const arrow=(dir,d)=>`<button class="move" data-dir="${dir}" aria-label="Move ${dir<0?"up":"down"}: ${esc(text)}"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg></button>`;
 return `<li class="step" data-id="${id}"><span class="key"></span><svg class="grip" viewBox="0 0 10 16" aria-hidden="true"><circle cx="2" cy="2" r="1.6"/><circle cx="8" cy="2" r="1.6"/><circle cx="2" cy="8" r="1.6"/><circle cx="8" cy="8" r="1.6"/><circle cx="2" cy="14" r="1.6"/><circle cx="8" cy="14" r="1.6"/></svg><span class="text">${esc(text)}</span>${arrow(-1,"M5 15l7-7 7 7")}${arrow(1,"M5 9l7 7 7-7")}</li>`;
}
function numberSteps(){[...$("steps").children].forEach((el,i)=>{el.querySelector(".key").textContent=i+1;});}
function updateSteps(){
 const steps=[...$("steps").children];
 numberSteps();
 steps.forEach((el,i)=>{const [up,down]=el.querySelectorAll(".move");up.disabled=i===0;down.disabled=i===steps.length-1;});
 answers[index]=steps.map(el=>Number(el.dataset.id));
 setRun("Run");
}
function slide(el,distance){if(!REDUCED)el.animate([{transform:`translateY(${distance}px)`},{transform:"none"}],{duration:150,easing:"ease-out"});}
function stageTop(){return $("stage").getBoundingClientRect().top;}
function enableStep(el){
 el.querySelectorAll(".move").forEach(btn=>btn.onclick=()=>{
  const dir=Number(btn.dataset.dir),other=dir<0?el.previousElementSibling:el.nextElementSibling;
  if(!other)return;
  el.parentNode.classList.remove("reveal");
  const gap=Math.abs(other.offsetTop-el.offsetTop);
  if(dir<0)other.before(el);else other.after(el);
  slide(el,-dir*gap);slide(other,dir*gap);
  updateSteps();say("Order changed. Press Run when you’re happy with it.",true);
  (btn.disabled?el.querySelector(".move:not(:disabled)"):btn).focus();
 });
 el.onpointerdown=event=>{
  if(event.button!==0||event.target.closest(".move")||document.querySelector(".dragging"))return;
  event.preventDefault();
  const s=scale(),grab=event.clientY-el.getBoundingClientRect().top;
  el.parentNode.classList.remove("reveal");el.classList.add("dragging");
  const middleOf=n=>stageTop()+(n.offsetTop+n.offsetHeight/2)*s;
  const move=e=>{
   if(e.pointerId!==event.pointerId)return;
   el.style.transform="none";
   // Neighbours move around the dragged step, so it never leaves the page mid-drag.
   const middle=e.clientY-grab+el.offsetHeight*s/2;
   for(let n;(n=el.previousElementSibling)&&middle<middleOf(n);){const gap=el.offsetTop-n.offsetTop;el.after(n);slide(n,-gap);}
   for(let n;(n=el.nextElementSibling)&&middle>middleOf(n);){const gap=n.offsetTop-el.offsetTop;el.before(n);slide(n,gap);}
   numberSteps();
   el.style.transform=`translateY(${(e.clientY-grab-el.getBoundingClientRect().top)/s}px)`;
  };
  const stop=e=>{
   if(e.pointerId!==event.pointerId)return;
   removeEventListener("pointermove",move);removeEventListener("pointerup",stop);removeEventListener("pointercancel",stop);
   el.style.transform="";el.classList.remove("dragging");
   if(el.isConnected){updateSteps();say("Press Run when you’re happy with the order.",true);}
  };
  addEventListener("pointermove",move);addEventListener("pointerup",stop);addEventListener("pointercancel",stop);
 };
}

/* ---------- Milestone, submit, report ---------- */
function showMilestone(n){
 screen="milestone";drawProgress(index);$("helpBtn").textContent="Help";
 const nextFiles=FILES.slice(index/PER_FILE,index/PER_FILE+2);
 $("panel").innerHTML=`<div class="pane">${tab(`milestone_${n}`)}<div class="milestone"><img src="img/milestone-${["one","two","three"][n-1]}.png" alt="">
 <div><h1>${n===3?"Fantastic!":"Well done!"}</h1><p>You’ve completed ${index} questions.</p>
 <div class="next-up">${nextFiles.length?`Next scenarios<ul>${nextFiles.map(f=>`<li>${f}</li>`).join("")}</ul>`:"All that’s left is to submit your answers."}</div></div></div></div>`;
 say(`Question ${index} saved. Milestone ${n} of 3 reached.`,true);setRun("Continue");
}

function showConfirm(){
 screen="confirm";drawProgress(TOTAL);
 $("panel").innerHTML=`<div class="pane">${tab("submit")}<div class="page"><h1>Ready to submit?</h1><p>You have answered all ${TOTAL} questions. Once submitted, your answers are locked and cannot be changed. Your results will appear next.</p>
 <ul class="saved">${FILES.map(f=>`<li>${f}<span>3 of 3 saved</span></li>`).join("")}</ul></div></div>`;
 say("All answers saved.",true);setRun("Submit answers");
}

function isCorrect(q,a){return isSequence(q)?Array.isArray(a)&&a.map(n=>q.options[n]).join("\n")===q.answer:q.options[a]===q.answer;}
function score(){
 const levels=Object.fromEntries(Object.keys(POINTS).map(k=>[k,{p:0,max:0}])),files=FILES.map(()=>({p:0,max:0}));
 let points=0,correct=0;
 QUESTIONS.forEach((q,i)=>{
  const p=POINTS[q.thinking],level=levels[q.thinking],file=files[Math.floor(i/PER_FILE)];
  level.max+=p;file.max+=p;
  if(isCorrect(q,answers[i])){points+=p;correct++;level.p+=p;file.p+=p;}
 });
 const pct=Math.round(points/1.2*10)/10;
 return {points,correct,levels,files,pct,badge:pct>80?"Gold":pct>=40?"Silver":"Bronze"};
}
function showReport(){
 screen="report";setSound(false);drawProgress(TOTAL);
 const r=score(),row=(label,v)=>`<div class="row"><span>${label}</span><div class="meter"><i style="width:${v.p/v.max*100}%"></i></div><b>${v.p}/${v.max}</b></div>`;
 $("panel").innerHTML=`<div class="pane">${tab("your_result")}<div class="report"><section class="award"><img src="img/badge-${r.badge.toLowerCase()}.png" alt=""><h1>${r.badge} badge</h1><div class="pct">${r.pct.toFixed(1)}%</div>
 <dl><div><dt>Rank points</dt><dd>${r.points}/120</dd></div><div><dt>Correct</dt><dd>${r.correct}/${TOTAL}</dd></div></dl></section>
 <div class="detail"><section><h2>Results by thinking level</h2>${Object.entries(r.levels).map(([k,v])=>row(k,v)).join("")}</section>
 <section><h2>Results by scenario</h2>${r.files.map((v,i)=>row(`${TOPICS[i]}<small>ILM ${i+1}</small>`,v)).join("")}</section></div></div></div>`;
 say("Assessment completed.",true);setRun("End");
}
function showEnd(){
 screen="end";
 $("panel").innerHTML=`<div class="pane">${tab("the_end")}<div class="page"><h1>Thank you!</h1><p>You have completed the End of Skill assessment.</p></div></div>`;
 say("Session ended.");$("runBtn").hidden=true;$("helpBtn").disabled=true;$("soundBtn").disabled=true;
}

/* ---------- Moving forward ---------- */
function next(){
 if($("runBtn").disabled||$("runBtn").hidden)return;
 if(screen==="intro")start();
 else if(screen==="question"){
  if(answers[index]===null)return;
  index++;
  if(index%PER_MILESTONE===0)showMilestone(index/PER_MILESTONE);else showQuestion();
 }
 else if(screen==="milestone"){if(index>=TOTAL)showConfirm();else showQuestion();}
 else if(screen==="confirm")showReport();
 else if(screen==="report")showEnd();
}

/* ---------- Dialogs ---------- */
let opener=null;
function openOverlay(id,focusId){opener=document.activeElement;$(id).hidden=false;$(focusId).focus();}
function closeOverlay(){$("overlay").hidden=$("zoom").hidden=true;if(opener&&opener.isConnected)opener.focus();opener=null;}
function openZoom(src){$("zoomImg").src=src;openOverlay("zoom","closeZoom");}
function openHelp(){
 const hint=screen==="question";
 $("dialogTitle").textContent=hint?"Hint":"How it works";
 $("dialogText").textContent=hint?QUESTIONS[index].hint:"Choose your answer to each question, then press Run to lock it in and move on. You’ll reach a milestone every 6 questions, and see your results at the end.";
 openOverlay("overlay","closeDialog");
}
$("runBtn").onclick=next;
$("helpBtn").onclick=openHelp;
$("soundBtn").onclick=()=>setSound(!sound);
$("closeDialog").onclick=$("closeZoom").onclick=closeOverlay;
[$("overlay"),$("zoom")].forEach(o=>o.onclick=e=>{if(e.target===o)closeOverlay();});

addEventListener("keydown",e=>{
 if(!$("overlay").hidden||!$("zoom").hidden){
  if(e.key==="Escape")closeOverlay();
  if(e.key==="Tab")e.preventDefault(); // each dialog has a single button
  return;
 }
 if(e.ctrlKey||e.altKey||e.metaKey)return;
 const options=[...document.querySelectorAll(".option")];
 if(/^[1-9]$/.test(e.key)&&options[e.key-1]){options[e.key-1].focus();choose(options[e.key-1]);return;}
 if(e.key!=="Enter")return;
 if(e.repeat){e.preventDefault();return;}
 const button=e.target.closest&&e.target.closest("button");
 // Enter presses the focused button, except on an already chosen answer, where it runs.
 if(!button||button.getAttribute("aria-checked")==="true"){e.preventDefault();next();}
});

showIntro();
