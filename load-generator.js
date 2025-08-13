// file: load-generator.js
const axios = require('axios');

async function sendRequest() {
  try {
    const res = await axios.get('http://localhost:8080/');
    console.log(`[${new Date().toISOString()}] Status: ${res.status}`);
  } catch (err) {
    console.error(`[${new Date().toISOString()}] Request failed:`, err.message);
  }
}

async function loop() {
  while (true) {
    await sendRequest();
    await new Promise(r => setTimeout(r, 3000)); // 3 Sekunden Pause
  }
}

loop();
