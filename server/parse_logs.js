const fs = require('fs');

try {
    const content = fs.readFileSync('diagnostic_logs.json', 'utf8');
    const logs = JSON.parse(content);

    logs.forEach(log => {
        const text = log.textPayload;
        if (text && (text.includes("CourtBiz") || text.includes("ReqBiz") || text.includes("Available Courts"))) {
            console.log(text);
        }
    });
} catch (e) {
    console.error(e);
}
