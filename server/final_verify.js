
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function verify() {
    try {
        const today = new Date().toISOString().split('T')[0];
        console.log(`Checking for slots on ${today}...`);

        const courts = await prisma.court.findMany({ include: { _count: { select: { slots: true } } } });
        console.log('Courts and Slot Counts:');
        courts.forEach(c => {
            console.log(`- ${c.name} (${c.id}): ${c._count.slots} slots total`);
        });

        // Generate slots for Today's date for 'Pro Court 1' if none exist
        const proCourt = courts.find(c => c.name === 'Pro Court 1');
        if (proCourt) {
            const existingToday = await prisma.courtSlot.count({
                where: {
                    courtId: proCourt.id,
                    startTime: { gte: new Date(`${today}T00:00:00.000Z`) }
                }
            });

            if (existingToday === 0) {
                console.log(`Generating 5 slots for ${proCourt.name} on ${today}...`);
                const slots = [];
                for (let i = 9; i < 14; i++) {
                    slots.push({
                        courtId: proCourt.id,
                        startTime: new Date(`${today}T${String(i).padStart(2, '0')}:00:00.000Z`),
                        endTime: new Date(`${today}T${String(i).padStart(2, '0')}:59:00.000Z`),
                        status: 'AVAILABLE'
                    });
                }
                await prisma.courtSlot.createMany({ data: slots });
                console.log('Slots generated.');
            } else {
                console.log(`Already found ${existingToday} slots for Today.`);
            }
        }

        const finalCheck = await prisma.courtSlot.findMany({
            where: { startTime: { gte: new Date(`${today}T00:00:00.000Z`) } },
            include: { court: true }
        });
        console.log(`\nFinal check: Found ${finalCheck.length} slots for Today in the DB.`);
        if (finalCheck.length > 0) {
            console.log('Sample Slot:', JSON.stringify(finalCheck[0], null, 2));
        }

    } catch (e) { console.error(e); }
    finally { await prisma.$disconnect(); }
}

verify();
