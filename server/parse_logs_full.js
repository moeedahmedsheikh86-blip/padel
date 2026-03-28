const fs = require('fs');

try {
    const content = fs.readFileSync('diagnostic_logs.json', 'utf8');
    const logs = JSON.parse(content);

    console.log(`Parsed ${logs.length} logs.`);

    logs.forEach(log => {
        if (log.textPayload) {
            if (log.textPayload.includes('Court:')) {
                console.log('--- FOUND LOG ---');
                console.log(log.textPayload);
            }
            if (log.textPayload.includes('DEBUG:')) {
                console.log('--- DEBUG HEADER ---');
                console.log(log.textPayload);
            }
        }
    });

} catch (e) {
    console.error('Failed to parse:', e.message);
    // fallback: print raw lines with Court:
    const lines = content.split('\n');
    lines.forEach(l => {
        if (l.includes('Court:')) console.log('RAW LINE:', l);
    });
}
