
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function checkData() {
    try {
        console.log('--- ALL BUSINESSES ---');
        const businesses = await prisma.business.findMany();
        console.log(JSON.stringify(businesses, null, 2));

        console.log('\n--- ALL COURTS ---');
        const courts = await prisma.court.findMany({ include: { business: true } });
        console.log(JSON.stringify(courts, null, 2));

        console.log('\n--- UNIQUE SLOT DATES ---');
        const uniqueDates = await prisma.$queryRaw`SELECT DISTINCT date(startTime) as slotDate FROM CourtSlot`;
        console.log(JSON.stringify(uniqueDates, null, 2));

        console.log('\n--- SLOTS FOR TODAY ---');
        const today = new Date().toISOString().split('T')[0];
        const todaySlots = await prisma.courtSlot.count({
            where: {
                startTime: {
                    gte: new Date(`${today}T00:00:00.000Z`),
                    lte: new Date(`${today}T23:59:59.999Z`)
                }
            }
        });
        console.log(`Slots for ${today}: ${todaySlots}`);

        console.log('\n--- ALL USERS ---');
        const users = await prisma.user.findMany({ include: { business: true } });
        console.log(JSON.stringify(users.map(u => ({ email: u.email, business: u.business.name })), null, 2));

    } catch (error) {
        console.error(error);
    } finally {
        await prisma.$disconnect();
    }
}

checkData();
