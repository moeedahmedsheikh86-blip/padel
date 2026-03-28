const { Client } = require('pg');

const client = new Client({
    connectionString: "postgresql://postgres:tempPass123@35.188.55.230:5432/padel_db"
});

async function main() {
    await client.connect();

    console.log('--- COURTS ---');
    const courtsRes = await client.query('SELECT "id", "name" FROM "Court"');
    courtsRes.rows.forEach(r => console.log(`ID: ${r.id} | Name: "${r.name}"`));

    console.log('\n--- CUSTOMERS ---');
    const customersRes = await client.query('SELECT "id", "name", "phone" FROM "Customer"');
    customersRes.rows.forEach(r => console.log(`ID: ${r.id} | Name: "${r.name}" | Phone: "${r.phone}"`));

    await client.end();
}

main().catch(console.error);
