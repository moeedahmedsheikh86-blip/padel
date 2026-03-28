import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient({
    datasources: {
        db: {
            url: "postgresql://postgres:tempPass123@35.188.55.230:5432/padel_db"
        }
    }
});

async function main() {
    console.log('--- ALL BUSINESSES ---');
    const businesses = await prisma.business.findMany();
    businesses.forEach(b => console.log(`ID: ${b.id} | Name: ${b.name} | Slug: ${b.slug}`));

    console.log('\n--- ALL COURTS ---');
    const courts = await prisma.court.findMany();
    courts.forEach(c => console.log(`ID: ${c.id} | Name: ${c.name} | BizId: ${c.businessId}`));

    console.log('\n--- ALL USERS ---');
    const users = await prisma.user.findMany();
    users.forEach(u => console.log(`ID: ${u.id} | Email: ${u.email} | BizId: ${u.businessId}`));
}

main()
    .catch(e => console.error(e))
    .finally(async () => await prisma.$disconnect());
