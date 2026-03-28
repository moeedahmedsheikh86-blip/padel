
async function testApiLogin() {
    const email1 = 'admin@padel-station.com';
    const email2 = 'admin@padel-pro.com';
    const password = 'admin123';

    const test = async (email) => {
        console.log(`Testing ${email}...`);
        try {
            const res = await fetch('http://localhost:3000/api/auth/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email, password })
            });
            const data = await res.json();
            if (res.ok) {
                console.log(`SUCCESS: ${email} logged in!`);
            } else {
                console.log(`FAILED: ${res.status}`, data);
            }
        } catch (err) {
            console.log(`ERROR: ${err.message}`);
        }
    };

    await test(email1);
    await test(email2);
}

testApiLogin();
