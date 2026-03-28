const fs = require('fs');
const content = fs.readFileSync('all_raw_bodies.txt', 'utf8');
const lines = content.split('\n');
lines.forEach(l => {
    if (l.includes('customerPhone') && !l.includes('"customerPhone":""')) {
        console.log('--- FOUND NON-EMPTY PHONE ---');
        console.log(l);
    }
});
