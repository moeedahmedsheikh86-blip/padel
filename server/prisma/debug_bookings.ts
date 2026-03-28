import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
    const bookings = await prisma.booking.findMany();
    console.log(JSON.stringify(bookings, null, 2));

    const slots = await prisma.courtSlot.findMany();
    console.log('Slots:', JSON.stringify(slots, null, 2));
}

main()
    .finally(async () => {
        await prisma.$disconnect();
    });
