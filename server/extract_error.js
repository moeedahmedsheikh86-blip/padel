const fs = require('fs');
const readline = require('readline');

const rl = readline.createInterface({
    input: fs.createReadStream('diagnostic_logs.json'),
    crlfDelay: Infinity
});

let buffer = [];
rl.on('line', (line) => {
    buffer.push(line);
    if (buffer.length > 20) buffer.shift(); // Keep last 20 lines context

    if (line.includes('"severity": "ERROR"')) {
        console.log('--- ERROR FOUND ---');
        // Print the buffer which likely contains the textPayload
        buffer.forEach(l => console.log(l));
        // And print next few lines
        // (This script is simple, so it just prints what it has seen)
    }
});
