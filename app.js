// Smart Conveyor Simulator 1.0 — browser-only educational PLC logic
"use strict";
const state = {
  running:false, auto:false, fault:false, sensors:[false,false,false],
  motors:[false,false,false,false], memory:false, position:0, stage:0,
  cycles:0, sensorEvents:0, startedAt:null, elapsed:0, lastFrame:0,
  manualSensors:false
};
const $ = id => document.getElementById(id);
const names=["BT1 Feed","BT2 Transfer A","BT3 Transfer B","BT4 Discharge"];
const inputs=["L1","L2","L3"];
function log(message){
  const time=new Date().toLocaleTimeString("vi-VN",{hour:"2-digit",minute:"2-digit",second:"2-digit"});
  const entry=document.createElement("div");entry.className="log-entry";
  const t=document.createElement("time");t.textContent=time;
  const s=document.createElement("span");s.textContent=message;
  entry.append(t,s);$("eventLog").prepend(entry);
}
function start(){
  if(state.fault){log("START rejected: fault active. Press RESET.");return;}
  state.running=true;state.memory=true;state.startedAt=performance.now();
  log("START command accepted. M0.0 latched ON.");render();
}
function stop(){
  state.running=false;state.memory=false;state.motors=[false,false,false,false];
  log("STOP command: run memory cleared.");render();
}
function emergency(){
  state.running=false;state.memory=false;state.fault=true;
  state.motors=[false,false,false,false];
  log("EMERGENCY STOP: fault latched, all outputs OFF.");render();
}
function reset(){
  state.running=false;state.memory=false;state.fault=false;
  state.sensors=[false,false,false];state.motors=[false,false,false,false];
  state.position=0;state.stage=0;state.elapsed=0;state.startedAt=null;
  log("RESET: fault and input states cleared.");render();
}
function toggleSensor(i){
  if(state.auto){log("Manual sensor ignored while AUTO mode is active.");return;}
  state.sensors[i]=!state.sensors[i];state.sensorEvents++;
  log(`${inputs[i]} input I0.${i} = ${state.sensors[i]?"ON":"OFF"}`);
  render();
}
function toggleMode(){
  state.auto=!state.auto;
  state.sensors=[false,false,false];
  log("Mode changed to "+(state.auto?"AUTO":"MANUAL")+".");
  render();
}
// Educational interlock sequence: each stage motor is inhibited by its downstream sensor.
function solveLogic(){
  const run=state.running&&!state.fault;
  state.motors=[
    run&&!state.sensors[0],
    run&&state.sensors[0]&&!state.sensors[1],
    run&&state.sensors[1]&&!state.sensors[2],
    run&&state.sensors[2]
  ];
}
function render(){
  solveLogic();
  $("plcLed").classList.toggle("on",state.running&&!state.fault);
  $("headerState").textContent=state.fault?"FAULT LATCHED":state.running?"PLC RUNNING":"PLC STOPPED";
  $("systemStatus").textContent=state.fault?"FAULT":state.running?"RUNNING":"STOPPED";
  $("systemStatus").className=state.fault?"fault":state.running?"running":"";
  $("statusDetail").textContent=state.fault?"Emergency stop active":state.auto?"Automatic sequence selected":"Awaiting operator command";
  $("processPill").textContent=state.fault?"FAULT":state.running?"RUNNING":"IDLE";
  $("processPill").className="pill "+(state.fault?"pill-amber":state.running?"pill-green":"pill-gray");
  $("modeBtn").textContent="AUTO MODE: "+(state.auto?"ON":"OFF");
  document.querySelectorAll("[data-sensor]").forEach(btn=>{
    const i=Number(btn.dataset.sensor);btn.classList.toggle("active",state.sensors[i]);
  });
  state.sensors.forEach((on,i)=>$("pointL"+(i+1)).classList.toggle("active",on));
  $("outputs").innerHTML=state.motors.map((on,i)=>`<div class="output-row ${on?"on":""}"><span class="output-led"></span><b>Q0.${i} / K${i+1}</b><span>${names[i]}</span><small>${on?"ENERGIZED":"OFF"}</small></div>`).join("");
  $("outputCount").textContent=state.motors.filter(Boolean).length+" / 4 ON";
  $("motorCount").textContent=state.motors.filter(Boolean).length;
  $("cycleCount").textContent=String(state.cycles).padStart(3,"0");
  $("sensorCount").textContent=state.sensorEvents;
  $("runtime").textContent=fmt(state.elapsed);
  const rungData=[
    {no:"01",contacts:[["STOP NC",!state.running],["START / M0.0",state.memory]],coil:"M0.0",on:state.memory},
    {no:"02",contacts:[["M0.0",state.running],["L1 NC",!state.sensors[0]]],coil:"K1 / Q0.0",on:state.motors[0]},
    {no:"03",contacts:[["M0.0",state.running],["L1 NO",state.sensors[0]],["L2 NC",!state.sensors[1]]],coil:"K2 / Q0.1",on:state.motors[1]},
    {no:"04",contacts:[["M0.0",state.running],["L2 NO",state.sensors[1]],["L3 NC",!state.sensors[2]]],coil:"K3 / Q0.2",on:state.motors[2]},
    {no:"05",contacts:[["M0.0",state.running],["L3 NO",state.sensors[2]]],coil:"K4 / Q0.3",on:state.motors[3]}
  ];
  $("ladder").innerHTML=rungData.map(r=>`<div class="rung"><span class="rung-no">${r.no}</span><div class="rung-body"><i class="rail"></i>${r.contacts.map(c=>`<span class="contact ${c[1]?"true":""}">${c[0]}</span><i class="wire ${c[1]?"true":""}"></i>`).join("")}<span class="coil ${r.on?"true":""}">(${r.coil})</span><i class="rail"></i></div><span class="${r.on?"on":"off"}">${r.on?"TRUE":"FALSE"}</span></div>`).join("");
  state.motors.forEach((on,i)=>$("belt"+(i+1)).classList.toggle("running",on));
}
function fmt(seconds){const s=Math.floor(seconds),m=Math.floor(s/60);return String(m).padStart(2,"0")+":"+String(s%60).padStart(2,"0");}
function tick(now){
  if(state.lastFrame){
    const dt=Math.min((now-state.lastFrame)/1000,.05);
    if(state.running&&!state.fault){
      state.elapsed+=dt;
      if(state.auto){
        state.position+=dt*90;
        const p=state.position%400;
        state.sensors=[p>85&&p<105,p>190&&p<210,p>295&&p<315];
        if(state.position>=400){state.position=0;state.cycles++;log("Workpiece completed one virtual cycle.");}
        // Animate workpiece across each conveyor as a single virtual line.
        const x=Math.min(92,(p/400)*92);
        [1,2,3,4].forEach((n,i)=>$("piece"+n).style.left=Math.max(4,Math.min(88,x+(i*3)))+"%");
      }
    }
  }
  state.lastFrame=now;render();requestAnimationFrame(tick);
}
$("startBtn").addEventListener("click",start);
$("stopBtn").addEventListener("click",stop);
$("estopBtn").addEventListener("click",emergency);
$("resetBtn").addEventListener("click",reset);
$("modeBtn").addEventListener("click",toggleMode);
$("clearLog").addEventListener("click",()=>{$("eventLog").innerHTML="";log("Event history cleared.");});
document.querySelectorAll("[data-sensor]").forEach(btn=>btn.addEventListener("click",()=>toggleSensor(Number(btn.dataset.sensor))));
render();log("I/O map loaded. Virtual PLC ready.");requestAnimationFrame(tick);
