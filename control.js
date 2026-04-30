const statusEl = document.getElementById("connectionStatus");
const centerInput = document.getElementById("centerNameInput");
const clinicGrid = document.getElementById("clinicGrid");

let ws;

function send(type, payload={}){
  if(!ws || ws.readyState !== WebSocket.OPEN){
    alert("الاتصال غير جاهز. انتظر ثواني ثم حاول.");
    return;
  }
  ws.send(JSON.stringify({ type, payload }));
}

function render(state){
  centerInput.value = state.centerName || "";

  clinicGrid.innerHTML = (state.clinics || []).map(c => `
    <article class="clinic-card">
      <h2>${c.name}</h2>
      <div class="big-number">${c.number}</div>
      <div class="clinic-actions">
        <button class="gold" onclick="nextClinic('${c.id}')">التالي</button>
        <button class="primary" onclick="callClinic('${c.id}')">نداء</button>
        <button class="green" onclick="previousClinic('${c.id}')">السابق</button>
        <button class="danger" onclick="resetClinic('${c.id}')">تصفير</button>
      </div>
    </article>
  `).join("");
}

function saveCenterName(){
  send("setCenterName", { centerName: centerInput.value });
}

function nextClinic(id){ send("next", { clinicId: id }); }
function callClinic(id){ send("call", { clinicId: id }); }
function previousClinic(id){ send("previous", { clinicId: id }); }
function resetClinic(id){ send("reset", { clinicId: id }); }
function resetAll(){ send("resetAll", {}); }

function connect(){
  const proto = location.protocol === "https:" ? "wss" : "ws";
  ws = new WebSocket(`${proto}://${location.host}`);

  ws.onopen = () => {
    statusEl.textContent = "متصل";
    statusEl.style.color = "#0a7a47";
  };

  ws.onmessage = (event) => {
    const msg = JSON.parse(event.data);
    if(msg.type === "state") render(msg.payload);
  };

  ws.onclose = () => {
    statusEl.textContent = "انقطع الاتصال - إعادة المحاولة";
    statusEl.style.color = "#b42318";
    setTimeout(connect, 1500);
  };
}

connect();
