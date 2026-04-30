const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const PORT = process.env.PORT || 8080;
const ROOT = __dirname;

let state = {
  centerName: "مركز عبدالعزيز بن علي الشويعر الصحي بجلاجل",
  clinics: [
    { id: "ortho", name: "عيادة جراحة العظام", number: 1 },
    { id: "sports", name: "عيادة الإصابات الرياضية والمناظير", number: 1 }
  ],
  lastCall: {
    clinicId: "",
    clinicName: "لا يوجد نداء حالي",
    number: "—",
    message: "يرجى التوجه إلى العيادة"
  },
  history: []
};

const clients = new Set();

function wsSend(socket, data) {
  const payload = Buffer.from(JSON.stringify(data));
  const len = payload.length;
  let header;

  if (len < 126) {
    header = Buffer.from([0x81, len]);
  } else if (len < 65536) {
    header = Buffer.alloc(4);
    header[0] = 0x81;
    header[1] = 126;
    header.writeUInt16BE(len, 2);
  } else {
    header = Buffer.alloc(10);
    header[0] = 0x81;
    header[1] = 127;
    header.writeBigUInt64BE(BigInt(len), 2);
  }

  socket.write(Buffer.concat([header, payload]));
}

function broadcast(type, payload) {
  const data = { type, payload };
  for (const socket of [...clients]) {
    try {
      wsSend(socket, data);
    } catch {
      clients.delete(socket);
    }
  }
}

function decodeFrame(buffer) {
  if (buffer.length < 2) return null;

  const secondByte = buffer[1];
  let length = secondByte & 127;
  let offset = 2;

  if (length === 126) {
    length = buffer.readUInt16BE(offset);
    offset += 2;
  } else if (length === 127) {
    length = Number(buffer.readBigUInt64BE(offset));
    offset += 8;
  }

  const masked = !!(secondByte & 0x80);
  let maskingKey;

  if (masked) {
    maskingKey = buffer.slice(offset, offset + 4);
    offset += 4;
  }

  const payload = buffer.slice(offset, offset + length);

  if (masked) {
    for (let i = 0; i < payload.length; i++) {
      payload[i] ^= maskingKey[i % 4];
    }
  }

  try {
    return JSON.parse(payload.toString("utf8"));
  } catch {
    return null;
  }
}

function updateHistory(clinic) {
  state.lastCall = {
    clinicId: clinic.id,
    clinicName: clinic.name,
    number: String(clinic.number),
    message: "يرجى التوجه إلى العيادة"
  };

  state.history = [
    {
      clinicName: clinic.name,
      number: String(clinic.number),
      time: new Date().toLocaleTimeString("ar-SA", {
        hour: "2-digit",
        minute: "2-digit"
      })
    },
    ...state.history
  ].slice(0, 12);
}

function contentType(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  return {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "application/javascript; charset=utf-8",
    ".json": "application/json; charset=utf-8"
  }[ext] || "application/octet-stream";
}

const server = http.createServer((req, res) => {
  if (req.url === "/state") {
    res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
    return res.end(JSON.stringify(state));
  }

  let reqPath = req.url.split("?")[0];

  if (reqPath === "/") reqPath = "/display.html";
  if (reqPath === "/display") reqPath = "/display.html";
  if (reqPath === "/control") reqPath = "/control.html";

  const filePath = path.join(ROOT, reqPath);

  if (!filePath.startsWith(ROOT) || !fs.existsSync(filePath)) {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    return res.end("Not found");
  }

  res.writeHead(200, { "Content-Type": contentType(filePath) });
  fs.createReadStream(filePath).pipe(res);
});

server.on("upgrade", (req, socket) => {
  if (req.headers["upgrade"] !== "websocket") {
    socket.end("HTTP/1.1 400 Bad Request");
    return;
  }

  const key = req.headers["sec-websocket-key"];
  const acceptKey = crypto
    .createHash("sha1")
    .update(key + "258EAFA5-E914-47DA-95CA-C5AB0DC85B11")
    .digest("base64");

  socket.write([
    "HTTP/1.1 101 Switching Protocols",
    "Upgrade: websocket",
    "Connection: Upgrade",
    `Sec-WebSocket-Accept: ${acceptKey}`,
    "",
    ""
  ].join("\r\n"));

  clients.add(socket);
  wsSend(socket, { type: "state", payload: state });

  socket.on("data", (buffer) => {
    const msg = decodeFrame(buffer);
    if (!msg) return;

    if (msg.type === "setCenterName") {
      state.centerName = String(msg.payload?.centerName || state.centerName).trim();
      broadcast("state", state);
      return;
    }

    if (msg.type === "next") {
      const clinic = state.clinics.find(c => c.id === msg.payload?.clinicId);
      if (!clinic) return;
      clinic.number += 1;
      updateHistory(clinic);
      broadcast("state", state);
      broadcast("announce", { clinicName: clinic.name, number: String(clinic.number) });
      return;
    }

    if (msg.type === "call") {
      const clinic = state.clinics.find(c => c.id === msg.payload?.clinicId);
      if (!clinic) return;
      updateHistory(clinic);
      broadcast("state", state);
      broadcast("announce", { clinicName: clinic.name, number: String(clinic.number) });
      return;
    }

    if (msg.type === "previous") {
      const clinic = state.clinics.find(c => c.id === msg.payload?.clinicId);
      if (!clinic) return;
      clinic.number = Math.max(1, clinic.number - 1);
      state.lastCall = {
        clinicId: clinic.id,
        clinicName: clinic.name,
        number: String(clinic.number),
        message: "يرجى التوجه إلى العيادة"
      };
      broadcast("state", state);
      return;
    }

    if (msg.type === "reset") {
      const clinic = state.clinics.find(c => c.id === msg.payload?.clinicId);
      if (!clinic) return;
      clinic.number = 1;
      state.lastCall = {
        clinicId: clinic.id,
        clinicName: clinic.name,
        number: String(clinic.number),
        message: "يرجى التوجه إلى العيادة"
      };
      broadcast("state", state);
      return;
    }

    if (msg.type === "resetAll") {
      state.clinics = state.clinics.map(c => ({ ...c, number: 1 }));
      state.lastCall = {
        clinicId: "",
        clinicName: "لا يوجد نداء حالي",
        number: "—",
        message: "يرجى التوجه إلى العيادة"
      };
      state.history = [];
      broadcast("state", state);
      return;
    }
  });

  socket.on("close", () => clients.delete(socket));
  socket.on("error", () => clients.delete(socket));
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`Clinic queue is running on port ${PORT}`);
});
