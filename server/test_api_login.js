
const axios = require('axios');

async function testApiLogin() {
    try {
        console.log('Testing admin@padel-station.com login...');
        const res = await axios.post('http://localhost:3000/api/auth/login', {
            email: 'admin@padel-station.com',
            password: 'admin123'
        });
        console.log('SUCCESS:', res.data.user.email, 'logged in!');
    } catch (err) {
        console.log('FAILED:', err.response?.status, err.response?.data);
    }

    try {
        console.log('\nTesting admin@padel-pro.com login...');
        const res = await axios.post('http://localhost:3000/api/auth/login', {
            email: 'admin@padel-pro.com',
            password: 'admin123'
        });
        console.log('SUCCESS:', res.data.user.email, 'logged in!');
    } catch (err) {
        console.log('FAILED:', err.response?.status, err.response?.data);
    }
}

testApiLogin();
