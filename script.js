"use strict";
const $=id=>document.getElementById(id);
const CIRC=2*Math.PI*96;
const LABELS={focus:"Focus time — one task, full attention",short:"Short break — breathe and stretch",long:"Long break — recharge properly"};
let mode="focus",remaining=25*60,total=25*60,running=false,tick=null,endAt=0;
let sessionInCycle=1,cycle=1;

let stats=JSON.parse(localStorage.getItem("pomoStats")||'{"sessions":0,"minutes":0,"cycles":0}');
let tasks=JSON.parse(localStorage.getItem("pomoTasks")||"[]");
let settings=JSON.parse(localStorage.getItem("pomoSettings")||"null");
if(settings){$("focusMin").value=settings.focus;$("shortMin").value=settings.short;
  $("longMin").value=settings.long;$("sessionsPerCycle").value=settings.per;
  $("soundToggle").checked=settings.sound!==false;}

function durations(){return{
  focus:Math.max(1,Number($("focusMin").value)||25),
  short:Math.max(1,Number($("shortMin").value)||5),
  long:Math.max(1,Number($("longMin").value)||15),
  per:Math.min(8,Math.max(2,Number($("sessionsPerCycle").value)||4))};}
function saveSettings(){const d=durations();
  localStorage.setItem("pomoSettings",JSON.stringify({...d,sound:$("soundToggle").checked}));}
function saveStats(){localStorage.setItem("pomoStats",JSON.stringify(stats));renderStats();}
function renderStats(){
  $("statSessions").textContent=stats.sessions;
  $("statMinutes").textContent=stats.minutes;
  $("statTasks").textContent=tasks.filter(t=>t.done).length;
  $("statCycles").textContent=stats.cycles;
}
function fmt(s){s=Math.max(0,Math.ceil(s));return String(Math.floor(s/60)).padStart(2,"0")+":"+String(s%60).padStart(2,"0");}
function render(){
  $("clock").textContent=fmt(remaining);
  document.title=fmt(remaining)+" · Focus Pomodoro Studio";
  $("ringFill").style.strokeDashoffset=total?CIRC*(1-remaining/total):0;
  $("phaseLabel").textContent=running?LABELS[mode]:(remaining<total?"Paused":"Ready — "+LABELS[mode].split("—")[0].trim().toLowerCase());
  $("cycleLabel").textContent=`Cycle ${cycle} · Session ${sessionInCycle} of ${durations().per}`;
  document.querySelectorAll(".mode").forEach(b=>b.classList.toggle("active",b.dataset.mode===mode));
  $("startBtn").textContent=running?"❚❚ Pause":"▶ Start";
}
function setMode(m){
  mode=m;stop();total=remaining=durations()[m]*60;render();
}
function stop(){running=false;clearInterval(tick);tick=null;}
function beep(){
  if(!$("soundToggle").checked)return;
  try{
    const ctx=new (window.AudioContext||window.webkitAudioContext)();
    [0,0.25,0.5].forEach((t,i)=>{
      const o=ctx.createOscillator(),g=ctx.createGain();
      o.frequency.value=i===2?1175:880;o.type="sine";
      g.gain.setValueAtTime(0.0001,ctx.currentTime+t);
      g.gain.exponentialRampToValueAtTime(0.25,ctx.currentTime+t+0.03);
      g.gain.exponentialRampToValueAtTime(0.0001,ctx.currentTime+t+0.22);
      o.connect(g).connect(ctx.destination);
      o.start(ctx.currentTime+t);o.stop(ctx.currentTime+t+0.25);
    });
  }catch(e){/* audio unavailable */}
}
function complete(skipped){
  stop();beep();
  const d=durations();
  if(mode==="focus"){
    if(!skipped){stats.sessions++;stats.minutes+=d.focus;saveStats();}
    if(sessionInCycle>=d.per){
      if(!skipped){stats.cycles++;saveStats();}
      sessionInCycle=1;cycle++;setMode("long");
    }else{sessionInCycle++;setMode("short");}
  }else setMode("focus");
}
function startPause(){
  if(running){remaining=Math.max(0,(endAt-Date.now())/1000);stop();render();return;}
  running=true;endAt=Date.now()+remaining*1000;
  tick=setInterval(()=>{
    remaining=(endAt-Date.now())/1000;
    if(remaining<=0){remaining=0;render();complete(false);return;}
    render();
  },200);
  render();
}
document.querySelectorAll(".mode").forEach(b=>b.addEventListener("click",()=>setMode(b.dataset.mode)));
$("startBtn").addEventListener("click",startPause);
$("resetBtn").addEventListener("click",()=>setMode(mode));
$("skipBtn").addEventListener("click",()=>complete(true));
["focusMin","shortMin","longMin","sessionsPerCycle"].forEach(id=>
  $(id).addEventListener("change",()=>{saveSettings();if(!running)setMode(mode);else render();}));
$("soundToggle").addEventListener("change",saveSettings);
$("clearStatsBtn").addEventListener("click",()=>{stats={sessions:0,minutes:0,cycles:0};saveStats();});

/* Tasks */
function renderTasks(){
  const ul=$("taskList");ul.innerHTML="";
  tasks.forEach((t,i)=>{
    const li=document.createElement("li");if(t.done)li.className="done";
    const cb=document.createElement("input");cb.type="checkbox";cb.checked=t.done;
    cb.addEventListener("change",()=>{t.done=cb.checked;saveTasks();});
    const span=document.createElement("span");span.textContent=t.text;
    const del=document.createElement("button");del.className="del";del.textContent="✕";
    del.setAttribute("aria-label","Delete task");
    del.addEventListener("click",()=>{tasks.splice(i,1);saveTasks();});
    li.append(cb,span,del);ul.appendChild(li);
  });
  $("taskEmpty").style.display=tasks.length?"none":"block";
  renderStats();
}
function saveTasks(){localStorage.setItem("pomoTasks",JSON.stringify(tasks));renderTasks();}
function addTask(){
  const v=$("taskInput").value.trim();if(!v)return;
  tasks.push({text:v,done:false});$("taskInput").value="";saveTasks();
}
$("addTaskBtn").addEventListener("click",addTask);
$("taskInput").addEventListener("keydown",e=>{if(e.key==="Enter")addTask();});

setMode("focus");renderTasks();renderStats();
