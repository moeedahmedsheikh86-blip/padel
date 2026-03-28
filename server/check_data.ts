import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient({
    datasources: {
        db: {
            url: "postgresql://postgres:tempPass123@35.188.55.230:5432/padel_db"
        }
    }
});

async function main() {
    console.log('--- COURTS ---');
    const courts = await prisma.court.findMany({
        include: { business: true }
    });
    courts.forEach(c => {
        console.log(`ID: ${c.id} | Name: "${c.name}" | Biz: ${c.business.name}`);
    });

    console.log('\n--- CUSTOMERS ---');
    const customers = await prisma.customer.findMany();
    customers.forEach(c => {
        console.log(`ID: ${c.id} | Name: "${c.name}" | Phone: "${c.phone}"`);
    });
}

main()
    .catch(e => console.error(e))
    .finally(async () => await prisma.$disconnect());
