import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
    const bookings = await prisma.booking.findMany();
    let maxSeq = 0;

    for (const b of bookings) {
        if (b.displayId) {
            const parts = b.displayId.split('-');
            if (parts.length > 1) {
                const seq = parseInt(parts[parts.length - 1]);
                if (!isNaN(seq) && seq > maxSeq) {
                    maxSeq = seq;
                }
            }
        }
    }

    console.log(`Max existing sequence: ${maxSeq}`);
    const nextSeq = maxSeq + 1;
    console.log(`Updating system config bookingSequence to: ${nextSeq}`);

    await prisma.systemConfig.upsert({
        where: { key: 'bookingSequence' },
        update: { value: String(nextSeq) },
        create: { key: 'bookingSequence', value: String(nextSeq) }
    });

    console.log('Update complete.');
}

main()
    .catch((e) => {
        console.error(e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
