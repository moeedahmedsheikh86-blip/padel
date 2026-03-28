import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient({
    datasources: {
        db: {
            url: process.env.DATABASE_URL
        }
    }
});

async function main() {
    console.log('Inspecting Court Slots...');
    const slots = await prisma.courtSlot.findMany({
        take: 5,
        orderBy: { startTime: 'desc' },
        select: {
            id: true,
            courtId: true,
            startTime: true,
            endTime: true,
            status: true,
            court: { select: { name: true } }
        }
    });

    slots.forEach(s => {
        console.log(`Slot: ${s.court.name} | Start: ${s.startTime.toISOString()} | End: ${s.endTime.toISOString()} | Status: ${s.status}`);
    });

    // Test a match
    if (slots.length > 0) {
        const target = slots[0];
        const match = await prisma.courtSlot.findFirst({
            where: {
                courtId: target.courtId,
                startTime: target.startTime,
                endTime: target.endTime
            }
        });
        console.log(`Match search for ${target.id}: ${match ? 'FOUND' : 'NOT FOUND'}`);
    }
}

main()
    .catch(e => console.error(e))
    .finally(async () => await prisma.$disconnect());
