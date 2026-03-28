import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
    console.log('Start multi-tenant seeding ...');

    const businesses = [
        { name: 'PadelPro', slug: 'padel-pro' },
        { name: 'PadelStation', slug: 'padel-station' }
    ];

    let platformAdminCreated = false;

    for (const bizData of businesses) {
        console.log(`\n--- Seeding for Business: ${bizData.name} ---`);

        // 1. Create/Update Business
        const business = await prisma.business.upsert({
            where: { slug: bizData.slug },
            update: { name: bizData.name },
            create: bizData
        });

        // 2. System Config for this business
        const configs = [
            { key: 'bookingPrefix', value: bizData.slug === 'padel-pro' ? 'PPRO' : 'PSTA' },
            { key: 'bookingSequence', value: '1000' }
        ];

        for (const config of configs) {
            await prisma.systemConfig.upsert({
                where: { businessId_key: { businessId: business.id, key: config.key } },
                update: {},
                create: { ...config, businessId: business.id }
            });
        }

        // 3. Roles & Permissions for this business
        const rolesData = [
            {
                name: 'Admin',
                description: 'Full system access',
                permissions: [
                    { resource: 'dashboard', canView: true, canCreate: true, canEdit: true, canDelete: true },
                    { resource: 'bookings', canView: true, canCreate: true, canEdit: true, canDelete: true },
                    { resource: 'courts', canView: true, canCreate: true, canEdit: true, canDelete: true },
                    { resource: 'customers', canView: true, canCreate: true, canEdit: true, canDelete: true },
                    { resource: 'settings', canView: true, canCreate: true, canEdit: true, canDelete: true },
                ]
            },
            {
                name: 'Receptionist',
                description: 'Front desk operations',
                permissions: [
                    { resource: 'dashboard', canView: true, canCreate: false, canEdit: false, canDelete: false },
                    { resource: 'bookings', canView: true, canCreate: true, canEdit: true, canDelete: false },
                    { resource: 'courts', canView: true, canCreate: false, canEdit: false, canDelete: false },
                    { resource: 'customers', canView: true, canCreate: true, canEdit: true, canDelete: false },
                    { resource: 'settings', canView: false, canCreate: false, canEdit: false, canDelete: false },
                ]
            }
        ];

        for (const r of rolesData) {
            await prisma.role.upsert({
                where: { businessId_name: { businessId: business.id, name: r.name } },
                update: {},
                create: {
                    name: r.name,
                    description: r.description,
                    businessId: business.id,
                    permissions: {
                        create: r.permissions
                    }
                }
            });
        }

        // 4. Admin User for this business
        const adminEmail = `admin@${bizData.slug}.com`;
        const adminRole = await prisma.role.findUnique({
            where: { businessId_name: { businessId: business.id, name: 'Admin' } }
        });

        if (adminRole) {
            const hashedPassword = await bcrypt.hash('admin123', 10);
            await prisma.user.upsert({
                where: { email: adminEmail },
                update: { businessId: business.id, roleId: adminRole.id },
                create: {
                    name: `${bizData.name} Admin`,
                    email: adminEmail,
                    password: hashedPassword,
                    designation: 'Administrator',
                    roleId: adminRole.id,
                    businessId: business.id,
                    isActive: true
                }
            });
            console.log(`Created admin user: ${adminEmail} (password: admin123)`);

            // 4a. Platform Super Admin (Create once)
            if (!platformAdminCreated) {
                const superAdminEmail = 'superadmin@padel.com';
                const hashedSuperPassword = await bcrypt.hash('super123', 10);
                await prisma.user.upsert({
                    where: { email: superAdminEmail },
                    update: { isSuperAdmin: true, businessId: business.id, roleId: adminRole.id },
                    create: {
                        name: 'Platform Owner',
                        email: superAdminEmail,
                        password: hashedSuperPassword,
                        designation: 'Super Admin',
                        isSuperAdmin: true,
                        isActive: true,
                        roleId: adminRole.id,
                        businessId: business.id
                    }
                });
                console.log(`Created Platform Super Admin: ${superAdminEmail} (password: super123)`);
                platformAdminCreated = true;
            }
        }

        // 5. Courts for this business
        const courts = bizData.slug === 'padel-pro'
            ? [{ name: 'Pro Court 1', type: 'Indoor', hourlyRate: 25 }]
            : [{ name: 'Station Court 1', type: 'Outdoor', hourlyRate: 15 }];

        for (const court of courts) {
            await prisma.court.upsert({
                where: { businessId_name: { businessId: business.id, name: court.name } },
                update: {},
                create: { ...court, businessId: business.id }
            });
            console.log(`Created court for ${bizData.name}: ${court.name}`);
        }
    }

    console.log('\nSeeding finished.');
}

main()
    .catch((e) => {
        console.error(e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
