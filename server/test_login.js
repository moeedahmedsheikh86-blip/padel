
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcrypt');
const prisma = new PrismaClient();

async function testLogin() {
    const email = 'admin@padel-station.com';
    const password = 'admin123';

    try {
        const user = await prisma.user.findUnique({
            where: { email },
            include: { business: true }
        });

        if (!user) {
            console.log('USER NOT FOUND');
            return;
        }

        const isMatch = await bcrypt.compare(password, user.password);
        console.log(`User: ${user.email}`);
        console.log(`Business: ${user.business.name} (Active: ${user.business.isActive})`);
        console.log(`User Active: ${user.isActive}`);
        console.log(`Password Match: ${isMatch}`);
        console.log(`Hash in DB: ${user.password}`);

    } catch (e) {
        console.error(e);
    } finally {
        await prisma.$disconnect();
    }
}

testLogin();
