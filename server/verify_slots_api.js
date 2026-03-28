
const axios = require('axios');
const API_URL = 'http://localhost:3000/api';

async function verifySlots() {
    try {
        console.log('1. Logging in as admin@padel-pro.com...');
        const loginRes = await axios.post(`${API_URL}/auth/login`, {
            email: 'admin@padel-pro.com',
            password: 'admin123'
        });
        const token = loginRes.data.token;
        const bizId = loginRes.data.user.businessId;
        const headers = { Authorization: `Bearer ${token}` };

        console.log('2. Fetching courts...');
        const courtsRes = await axios.get(`${API_URL}/courts`, { headers });
        const court = courtsRes.data.find(c => c.name === 'Pro Court 1');
        console.log(`Found court: ${court.name} (ID: ${court.id})`);

        const today = new Date().toISOString().split('T')[0];
        console.log(`3. Generating slots for Today (${today})...`);
        await axios.post(`${API_URL}/courts/${court.id}/slots/generate`, {
            date: today,
            startHour: '09:00',
            endHour: '22:00',
            durationMinutes: 60
        }, { headers });

        console.log('4. Fetching slots (Dashboard simulation)...');
        const slotsRes = await axios.get(`${API_URL}/courts/${court.id}/slots?date=${today}`, { headers });

        console.log(`RESULTS: Found ${slotsRes.data.length} slots for ${today}`);
        if (slotsRes.data.length > 0) {
            console.log('SUCCESS: Slots are reflected in the API response!');
            console.log('First slot:', JSON.stringify(slotsRes.data[0], null, 2));
        } else {
            console.log('FAILURE: Slots still not reflected.');
        }

    } catch (error) {
        console.error('ERROR:', error.response?.data || error.message);
    }
}

verifySlots();
