import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
    console.log('Fixing cancelled bookings...');

    const cancelledBookings = await prisma.booking.findMany({
        where: {
            status: 'CANCELLED',
            slotId: { not: null }
        }
    });

    console.log(`Found ${cancelledBookings.length} cancelled bookings holding slots.`);

    for (const booking of cancelledBookings) {
        if (booking.slotId) {
            // Ensure slot is available
            await prisma.courtSlot.update({
                where: { id: booking.slotId },
                data: { status: 'AVAILABLE' }
            }).catch(() => console.log('Slot might not exist or verify failed'));

            // Unlink slot
            await prisma.booking.update({
                where: { id: booking.id },
                data: { slotId: null }
            });
            console.log(`Fixed booking ${booking.id}`);
        }
    }

    console.log('Fix complete.');
}

main()
    .catch((e) => {
        console.error(e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
