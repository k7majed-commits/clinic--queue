const centerEl = document.getElementById("centerName");
const numberEl = document.getElementById("currentNumber");
const clinicEl = document.getElementById("currentClinic");
const messageEl = document.getElementById("currentMessage");
const clinicsRow = document.getElementById("clinicsRow");
const historyList = document.getElementById("historyList");

let ws;

function render(state){
  centerEl.textContent = state.centerName || "";
  numberEl.textContent = state.lastCall?.number || "—";
  clinicEl.textContent = state.lastCall?.clinicName || "لا يوجد نداء حالي";
  messageEl.textContent = state.lastCall?.message || "يرجى التوجه إلى العيادة";

  clinicsRow.innerHTML = (state.clinics || []).map(c => `
    <div class="mini-card">
      <h3>${c.name}</h3>
      <div class="mini-number">${c.number}</div>
    </div>
  `).join("");

  historyList.innerHTML = (state.history || []).length
    ? state.history.slice(0,6).map(item => `
        <div class="history-item">
          <span>${item.number}</span>
          <small>${item.clinicName}</small>
        </div>
      `).join("")
    : `<div class="history-item"><span>—</span><small>لا يوجد</small></div>`;
}

function speakCall(payload){
  if(!("speechSynthesis" in window)) return;

  try{
    window.speechSynthesis.cancel();
    const text = `المراجع رقم ${payload.number}. يرجى التوجه إلى ${payload.clinicName}`;
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "ar-SA";
    u.rate = 0.75;
    u.pitch = 0.9;
    window.speechSynthesis.speak(u);
  }catch(e){}
}

function connect(){
  const proto = location.protocol === "https:" ? "wss" : "ws";
  ws = new WebSocket(`${proto}://${location.host}`);

  ws.onmessage = (event) => {
    const msg = JSON.parse(event.data);
    if(msg.type === "state") render(msg.payload);
    if(msg.type === "announce") speakCall(msg.payload);
  };

  ws.onclose = () => setTimeout(connect, 1500);
}

connect();
