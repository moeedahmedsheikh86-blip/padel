const fs = require('fs');
const readline = require('readline');

// Create interface to read file line by line
const rl = readline.createInterface({
    input: fs.createReadStream('diagnostic_logs.json'),
    crlfDelay: Infinity
});

rl.on('line', (line) => {
    if (line.includes('CourtBiz')) {
        // Try to parse the line as JSON if possible to get textPayload
        try {
            // The line might be part of a JSON object or array, or a full JSON object
            // Simple heuristic: look for "textPayload": "..."
            const match = line.match(/"textPayload": "(.*?)"/);
            if (match) {
                console.log(match[1].replace(/\\"/g, '"'));
            } else {
                // Fallback: just print the line if it looks like raw text
                console.log(line.trim());
            }
        } catch (e) {
            // ignore
        }
    }
});
