import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient({
    datasources: {
        db: {
            url: process.env.DATABASE_URL
        }
    }
});

async function main() {
    console.log('Checking Production Users...');
    const users = await prisma.user.findMany({
        select: { id: true, email: true, name: true, businessId: true }
    });
    console.log('Users in DB:');
    console.table(users);

    const businesses = await prisma.business.findMany({
        select: { id: true, name: true }
    });
    console.log('Businesses in DB:');
    console.table(businesses);
}

main()
    .catch(e => console.error(e))
    .finally(async () => await prisma.$disconnect());
