const fs = require('fs');
const content = fs.readFileSync('ultra_latest_logs.json', 'utf8');
const logs = JSON.parse(content);
logs.forEach(l => {
    if (l.textPayload && (l.textPayload.includes('ERROR:') || l.textPayload.includes('HELLOOO'))) {
        console.log(`--- [${l.timestamp}] ---`);
        console.log(l.textPayload);
    }
});
