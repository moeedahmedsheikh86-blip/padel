import { Router, Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import { hashPassword, comparePassword, generateToken } from './authUtils';
import { authMiddleware, AuthRequest, checkPermission, superAdminMiddleware } from './middleware/auth';

const router = Router();
const prisma = new PrismaClient();

// --- AUTH ---

// --- AUTH ---
router.post('/auth/login', async (req: Request, res: Response) => {
    const { email, password } = req.body;
    try {
        const user = await prisma.user.findUnique({
            where: { email },
            include: {
                role: { include: { permissions: true } },
                business: true
            }
        });

        if (!user || !user.isActive || !(await comparePassword(password, user.password))) {
            return res.status(401).json({ error: 'Invalid email or password' });
        }

        if (!user.business.isActive) {
            return res.status(403).json({
                error: user.business.deactivationMessage || 'This business account has been deactivated. Please contact support.'
            });
        }

        const token = generateToken({
            id: user.id,
            email: user.email,
            role: user.role.name,
            businessId: user.businessId
        });

        res.json({
            token,
            user: {
                id: user.id,
                email: user.email,
                name: user.name,
                designation: user.designation,
                role: user.role.name,
                permissions: user.role.permissions,
                businessId: user.businessId,
                businessName: user.business.name,
                isSuperAdmin: user.isSuperAdmin
            }
        });
    } catch (error) {
        res.status(500).json({ error: 'Login failed' });
    }
});

router.get('/auth/me', authMiddleware, async (req: AuthRequest, res: Response) => {
    res.json({ user: req.user });
});

// --- SUPER ADMIN ---

router.get('/admin/businesses', authMiddleware, superAdminMiddleware, async (req: AuthRequest, res: Response) => {
    try {
        const businesses = await prisma.business.findMany({
            include: {
                _count: {
                    select: { users: true, courts: true, bookings: true }
                }
            }
        });
        res.json(businesses);
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch businesses' });
    }
});

router.post('/admin/businesses', authMiddleware, superAdminMiddleware, async (req: AuthRequest, res: Response) => {
    const { name, slug, adminEmail, adminName, adminPassword } = req.body;
    try {
        const result = await prisma.$transaction(async (tx) => {
            // 1. Create Business
            const business = await tx.business.create({
                data: { name, slug }
            });

            // 2. Create Default Admin Role for this business
            const adminRole = await tx.role.create({
                data: {
                    name: 'Admin',
                    description: 'Full system access',
                    businessId: business.id,
                    permissions: {
                        create: [
                            { resource: 'dashboard', canView: true, canCreate: true, canEdit: true, canDelete: true },
                            { resource: 'bookings', canView: true, canCreate: true, canEdit: true, canDelete: true },
                            { resource: 'courts', canView: true, canCreate: true, canEdit: true, canDelete: true },
                            { resource: 'customers', canView: true, canCreate: true, canEdit: true, canDelete: true },
                            { resource: 'settings', canView: true, canCreate: true, canEdit: true, canDelete: true },
                        ]
                    }
                }
            });

            // 3. Create First User (Admin)
            const hashedPassword = await hashPassword(adminPassword);
            const user = await tx.user.create({
                data: {
                    name: adminName,
                    email: adminEmail,
                    password: hashedPassword,
                    designation: 'Business Owner',
                    roleId: adminRole.id,
                    businessId: business.id,
                    isActive: true
                }
            });

            // 4. Default Configs
            await tx.systemConfig.createMany({
                data: [
                    { businessId: business.id, key: 'bookingPrefix', value: slug.substring(0, 3).toUpperCase() },
                    { businessId: business.id, key: 'bookingSequence', value: '1000' }
                ]
            });

            return { business, user };
        });

        res.status(201).json(result);
    } catch (error) {
        console.error('Failed to create business:', error);
        res.status(500).json({ error: 'Failed to create business' });
    }
});

router.patch('/admin/businesses/:id', authMiddleware, superAdminMiddleware, async (req: AuthRequest, res: Response) => {
    const { id } = req.params;
    const { isActive, deactivationMessage } = req.body;
    try {
        const business = await prisma.business.update({
            where: { id },
            data: { isActive, deactivationMessage }
        });
        res.json(business);
    } catch (error) {
        res.status(500).json({ error: 'Failed to update business' });
    }
});

// --- USERS & ROLES ---

router.get('/users', authMiddleware, checkPermission('settings', 'canView'), async (req: AuthRequest, res: Response) => {
    try {
        const users = await prisma.user.findMany({
            where: { businessId: req.user!.businessId },
            include: { role: true },
            orderBy: { createdAt: 'desc' }
        });
        res.json(users);
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch users' });
    }
});

router.post('/users', authMiddleware, checkPermission('settings', 'canEdit'), async (req: AuthRequest, res: Response) => {
    const { name, email, password, designation, roleId } = req.body;
    try {
        const hashedPassword = await hashPassword(password);
        const user = await prisma.user.create({
            data: {
                name,
                email,
                password: hashedPassword,
                designation,
                roleId,
                businessId: req.user!.businessId
            },
            include: { role: true }
        });
        res.json(user);
    } catch (error) {
        res.status(500).json({ error: 'Failed to create user' });
    }
});

router.patch('/users/:id', authMiddleware, checkPermission('settings', 'canEdit'), async (req: AuthRequest, res: Response) => {
    const { id } = req.params;
    const { isActive, name, designation, roleId } = req.body;
    try {
        // Ensure user belongs to business
        const existing = await prisma.user.findFirst({
            where: { id, businessId: req.user!.businessId }
        });

        if (!existing) return res.status(404).json({ error: 'User not found' });

        const user = await prisma.user.update({
            where: { id },
            data: {
                isActive: isActive !== undefined ? isActive : undefined,
                name: name || undefined,
                designation: designation || undefined,
                roleId: roleId || undefined
            },
            include: { role: true }
        });
        res.json(user);
    } catch (error) {
        res.status(500).json({ error: 'Failed to update user' });
    }
});

router.delete('/users/:id', authMiddleware, checkPermission('settings', 'canEdit'), async (req: AuthRequest, res: Response) => {
    const { id } = req.params;
    try {
        // Ensure user belongs to business
        const existing = await prisma.user.findFirst({
            where: { id, businessId: req.user!.businessId }
        });

        if (!existing) return res.status(404).json({ error: 'User not found' });

        // Prevent deleting yourself
        if (id === req.user!.id) {
            return res.status(400).json({ error: 'You cannot delete your own account.' });
        }

        await prisma.user.delete({ where: { id } });
        res.json({ message: 'User deleted successfully' });
    } catch (error) {
        res.status(500).json({ error: 'Failed to delete user' });
    }
});

router.get('/roles', authMiddleware, async (req: AuthRequest, res: Response) => {
    try {
        const roles = await prisma.role.findMany({
            where: { businessId: req.user!.businessId },
            include: { permissions: true }
        });
        res.json(roles);
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch roles' });
    }
});

/**
 * @swagger
 * components:
 *   schemas:
 *     Court:
 *       type: object
 *       properties:
 *         id:
 *           type: string
 *         name:
 *           type: string
 *         type:
 *           type: string
 *         hourlyRate:
 *           type: number
 *     Booking:
 *       type: object
 *       properties:
 *         id:
 *           type: string
 *         courtId:
 *           type: string
 *         customerId:
 *           type: string
 *         startTime:
 *           type: string
 *           format: date-time
 *         endTime:
 *           type: string
 *           format: date-time
 *         status:
 *           type: string
 */

// --- COURTS ---

/**
 * @swagger
 * /courts:
 *   get:
 *     summary: Get Court List
 *     tags: [Integration]
 *     responses:
 *       200:
 *         description: List of available courts
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 $ref: '#/components/schemas/Court'
 */
// (Duplicate removed)
router.get('/courts', authMiddleware, async (req: AuthRequest, res: Response) => {
    try {
        const courts = await prisma.court.findMany({
            where: { businessId: req.user!.businessId }
        });
        res.json(courts);
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch courts' });
    }
});

/**
 * @swagger
 * /courts:
 *   post:
 *     summary: Create a new court
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - name
 *               - type
 *               - hourlyRate
 *             properties:
 *               name:
 *                 type: string
 *               type:
 *                 type: string
 *               hourlyRate:
 *                 type: number
 *     responses:
 *       201:
 *         description: Created court
 */
router.post('/courts', authMiddleware, checkPermission('courts', 'canCreate'), async (req: AuthRequest, res: Response) => {
    try {
        const { name, type, hourlyRate, peakHourRate, peakHours } = req.body;
        const court = await prisma.court.create({
            data: {
                name,
                type,
                hourlyRate: parseFloat(hourlyRate),
                peakHourRate: peakHourRate ? parseFloat(peakHourRate) : null,
                peakHours: peakHours ? peakHours : null,
                businessId: req.user!.businessId
            }
        });
        res.status(201).json(court);
    } catch (error) {
        res.status(500).json({ error: 'Failed to create court' });
    }
});

router.put('/courts/:id', authMiddleware, checkPermission('courts', 'canEdit'), async (req: AuthRequest, res: Response) => {
    try {
        const { id } = req.params;
        const { name, type, hourlyRate, peakHourRate, peakHours } = req.body;

        // Ensure court belongs to business
        const court = await prisma.court.findFirst({
            where: { id, businessId: req.user!.businessId }
        });

        if (!court) return res.status(404).json({ error: 'Court not found' });

        const updatedCourt = await prisma.court.update({
            where: { id },
            data: {
                name,
                type,
                hourlyRate: parseFloat(hourlyRate),
                peakHourRate: peakHourRate ? parseFloat(peakHourRate) : null,
                peakHours: peakHours ? peakHours : null
            }
        });

        // AUTO-UPDATE: Recalculate prices for all FUTURE AVAILABLE slots
        // to match the new court settings (rate & peak hours).
        const futureSlots = await prisma.courtSlot.findMany({
            where: {
                courtId: id,
                startTime: { gte: new Date() },
                status: 'AVAILABLE'
            }
        });

        const newHourlyRate = parseFloat(hourlyRate);
        const newPeakRate = peakHourRate ? parseFloat(peakHourRate) : null;
        const newPeakHours = peakHours || [];

        for (const slot of futureSlots) {
            let price = newHourlyRate;

            // Check if slot falls in peak hours
            // Using local hours from the slot's start time
            // NOTE: This assumes peakHours config is based on local time (0-23)
            // We need to be careful about timezones, but for now we'll match simple hours.
            const slotHour = slot.startTime.getHours();

            // Simple check: is slotHour within ANY peak range?
            const isPeak = newPeakHours.some((range: any) =>
                slotHour >= range.start && slotHour < range.end
            );

            if (isPeak && newPeakRate) {
                price = newPeakRate;
            }

            // Only update if price is different (optimization)
            if (slot.price !== price) {
                await prisma.courtSlot.update({
                    where: { id: slot.id },
                    data: { price }
                });
            }
        }

        res.json(updatedCourt);
    } catch (error) {
        res.status(500).json({ error: 'Failed to update court' });
    }
});

router.delete('/courts/:id', authMiddleware, checkPermission('courts', 'canDelete'), async (req: AuthRequest, res: Response) => {
    try {
        const { id } = req.params;

        // Ensure court belongs to business
        const court = await prisma.court.findFirst({
            where: { id, businessId: req.user!.businessId }
        });

        if (!court) return res.status(404).json({ error: 'Court not found' });

        await prisma.court.delete({ where: { id } });
        res.json({ success: true });
    } catch (error) {
        // Handle constraint violations (e.g., existing bookings)
        res.status(500).json({ error: 'Failed to delete court. It may have existing bookings.' });
    }
});

// --- SLOTS ---

router.get('/courts/:id/slots', authMiddleware, async (req: AuthRequest, res: Response) => {
    try {
        const { id } = req.params;
        const { date } = req.query as { date: string };
        const where: any = {
            courtId: id,
            court: { businessId: req.user!.businessId } // Double check isolation
        };

        if (date) {
            const start = new Date(`${date}T00:00:00.000Z`);
            const end = new Date(`${date}T23:59:59.999Z`);
            where.startTime = { gte: start, lte: end };
        }

        const slots = await prisma.courtSlot.findMany({
            where,
            orderBy: { startTime: 'asc' },
            include: {
                booking: true,
                court: true
            }
        });
        res.json(slots);
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch slots' });
    }
});

router.post('/courts/:id/slots/generate', authMiddleware, checkPermission('courts', 'canEdit'), async (req: AuthRequest, res: Response) => {
    try {
        const { id } = req.params;
        const { date, startHour, endHour, durationMinutes } = req.body;
        const duration = durationMinutes || 60;

        // Fetch court details for pricing
        const court = await prisma.court.findUnique({ where: { id } });
        if (!court) return res.status(404).json({ error: 'Court not found' });

        // Example: Generate slots from 09:00 to 22:00 for a specific date
        const slotsToCreate = [];
        let currentTime = new Date(`${date}T${startHour || '09:00'}:00.000Z`);
        const endTime = new Date(`${date}T${endHour || '22:00'}:00.000Z`);

        // Parse Peak Hours safely
        let peakRanges: any[] = [];
        if (court.peakHours) {
            try {
                // Handle both string JSON and object if Prisma auto-parses
                peakRanges = typeof court.peakHours === 'string' ? JSON.parse(court.peakHours) : court.peakHours;
            } catch (e) {
                console.error('Failed to parse peakHours', e);
            }
        }

        while (currentTime < endTime) {
            const nextTime = new Date(currentTime.getTime() + duration * 60000);

            // Check if slot overlaps with existing
            const exists = await prisma.courtSlot.findFirst({
                where: {
                    courtId: id,
                    startTime: currentTime,
                    court: { businessId: req.user!.businessId }
                }
            });

            if (!exists) {
                // Calculate Price
                const hour = currentTime.getUTCHours(); // Using UTC for simplicity, should match business TZ ideally
                let price = court.hourlyRate;

                if (court.peakHourRate && peakRanges.some((r: any) => hour >= r.start && hour < r.end)) {
                    price = court.peakHourRate;
                }

                slotsToCreate.push({
                    courtId: id,
                    startTime: new Date(currentTime),
                    endTime: new Date(nextTime),
                    status: 'AVAILABLE',
                    price: price
                });
            }
            currentTime = nextTime;
        }

        if (slotsToCreate.length > 0) {
            await prisma.courtSlot.createMany({ data: slotsToCreate });
        }

        res.status(201).json({ count: slotsToCreate.length });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Failed to generate slots' });
    }
});

router.put('/slots/:id', authMiddleware, checkPermission('courts', 'canEdit'), async (req: AuthRequest, res: Response) => {
    try {
        const { id } = req.params;
        const { status, price } = req.body;

        // Ensure the slot belongs to user's business
        const slot = await prisma.courtSlot.findFirst({
            where: {
                id,
                court: { businessId: req.user!.businessId }
            }
        });

        if (!slot) return res.status(404).json({ error: 'Slot not found' });

        const updatedSlot = await prisma.courtSlot.update({
            where: { id },
            data: { status, price }
        });
        res.json(updatedSlot);
    } catch (error) {
        res.status(500).json({ error: 'Failed to update slot' });
    }
});


// --- BOOKINGS & AVAILABILITY ---

/**
 * @swagger
 * /bookings:
 *   get:
 *     summary: Get Confirmed Bookings
 *     tags: [Integration]
 *     parameters:
 *       - in: query
 *         name: date
 *         schema:
 *           type: string
 *           format: date
 *         required: true
 *         description: Date in YYYY-MM-DD format
 *     responses:
 *       200:
 *         description: List of confirmed bookings for the date
 */
router.get('/bookings', authMiddleware, async (req: AuthRequest, res: Response) => {
    try {
        const { date } = req.query as { date: string };
        if (!date) {
            return res.status(400).json({ error: 'Date is required' });
        }

        // Simple date parsing assuming YYYY-MM-DD
        const start = new Date(`${date}T00:00:00.000Z`);
        const end = new Date(`${date}T23:59:59.999Z`);

        const bookings = await prisma.booking.findMany({
            where: {
                startTime: { gte: start, lte: end },
                businessId: req.user!.businessId
            },
            include: {
                customer: true,
                court: true,
                slot: true
            }
        });
        res.json(bookings);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Failed to fetch bookings' });
    }
});

/**
 * @swagger
 * /availability:
 *   get:
 *     summary: Check Court Availability (Slots)
 *     tags: [Integration]
 *     parameters:
 *       - in: query
 *         name: date
 *         schema:
 *           type: string
 *           format: date
 *         required: true
 *         description: Date in YYYY-MM-DD format
 *     responses:
 *       200:
 *         description: List of available slots
 */
router.get('/availability', authMiddleware, async (req: AuthRequest, res: Response) => {
    try {
        const { date } = req.query as { date: string };
        if (!date) {
            return res.status(400).json({ error: 'Date is required' });
        }

        const start = new Date(`${date}T00:00:00.000Z`);
        const end = new Date(`${date}T23:59:59.999Z`);

        const slots = await prisma.courtSlot.findMany({
            where: {
                startTime: { gte: start, lte: end },
                court: { businessId: req.user!.businessId },
                status: 'AVAILABLE'
            },
            include: {
                court: true
            },
            orderBy: { startTime: 'asc' }
        });
        res.json(slots);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Failed to fetch availability' });
    }
});

/**
 * @swagger
 * /bookings/{id}:
 *   put:
 *     summary: Update/Cancel Booking
 *     tags: [Integration]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               status: { type: string, enum: [CONFIRMED, CANCELLED] }
 *     responses:
 *       200:
 *         description: Booking updated
 */

router.put('/bookings/:id', authMiddleware, checkPermission('bookings', 'canEdit'), async (req: AuthRequest, res: Response) => {
    try {
        const { id } = req.params;
        const { courtId, customerId, startTime, endTime, status, source } = req.body;

        const booking = await prisma.booking.findUnique({
            where: { id },
            include: { court: true }
        });

        if (!booking || booking.businessId !== req.user!.businessId) {
            return res.status(404).json({ error: 'Booking not found' });
        }

        let updateData: any = { courtId, customerId, startTime, endTime, status, source };

        // If status changing to CANCELLED, release slot and unlink
        if (status === 'CANCELLED' && booking.status !== 'CANCELLED') {
            if (booking.slotId) {
                await prisma.courtSlot.update({
                    where: { id: booking.slotId },
                    data: { status: 'AVAILABLE' }
                });
            }
            updateData.slotId = null;
        }

        // If status changing to CONFIRMED (re-booking), book slot
        if (status === 'CONFIRMED' && booking.status !== 'CONFIRMED') {
            // Note: If slotId was nulled, we might need logic to find it again? 
            // For now, if re-confirming a cancelled booking that LOST its slotId, we need to find a slot again.
            // But if the user is just editing other fields, this block might be complex.
            // Let's assume re-confirmation is only possible if slotId exists or we find one?
            // User request is about "create the booking again", meaning a NEW booking. 
            // Current task is fixing the Cancel. Re-enabling a cancelled booking is a separate complexity.
            // I'll stick to fixing Cancel first.
            if (booking.slotId) {
                const slot = await prisma.courtSlot.findUnique({ where: { id: booking.slotId } });
                if (slot && slot.status === 'AVAILABLE') {
                    await prisma.courtSlot.update({
                        where: { id: booking.slotId },
                        data: { status: 'BOOKED' }
                    });
                } else {
                    return res.status(400).json({ error: 'Slot is not available' });
                }
            }
        }

        const updatedBooking = await prisma.booking.update({
            where: { id },
            data: updateData
        });
        res.json(updatedBooking);
    } catch (error) {
        res.status(500).json({ error: 'Failed to update booking' });
    }
});

/**
 * @swagger
 * /bookings:
 *   post:
 *     summary: Create Booking
 *     tags: [Integration]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - courtId
 *               - customerId
 *               - startTime
 *               - endTime
 *             properties:
 *               courtId:
 *                 type: string
 *                 description: UUID of the court (optional if courtName provided)
 *               courtName:
 *                 type: string
 *                 description: Name of the court (optional if courtId provided)
 *               customerId:
 *                 type: string
 *                 description: UUID of the customer (optional if customerPhone provided)
 *               customerPhone:
 *                 type: string
 *                 description: Phone number of the customer (optional if customerId provided)
 *               customerName:
 *                 type: string
 *                 description: Customer's full name (optional, used when creating/updating customer)
 *               customerEmail:
 *                 type: string
 *                 description: Customer's email address (optional, used when creating/updating customer)
 *               startTime:
 *                 type: string
 *                 format: date-time
 *               endTime:
 *                 type: string
 *                 format: date-time
 *               source:
 *                 type: string
 *                 description: The source of the booking (e.g., "Website", "n8n Agent", "Postman")
 *           example:
 *             courtName: "Pro Court 1"
 *             customerPhone: "+923001234567"
 *             customerName: "John Doe"
 *             customerEmail: "john@example.com"
 *             startTime: "2026-01-11T14:00:00.000Z"
 *             endTime: "2026-01-11T15:00:00.000Z"
 *             source: "n8n Agent"
 *     responses:
 *       201:
 *         description: Booking created
 */
// --- SETTINGS ---
router.post('/bookings', authMiddleware, async (req: AuthRequest, res: Response) => {
    try {
        const { courtId, courtName, customerId, customerPhone, customerName, customerEmail, startTime, endTime, source } = req.body;
        const businessId = req.user!.businessId;

        // 1. Resolve Court
        let court;
        if (courtId) {
            court = await prisma.court.findUnique({ where: { id: courtId } });
        } else if (courtName) {
            court = await prisma.court.findFirst({ where: { name: courtName, businessId } });
        }

        if (!court || court.businessId !== businessId) {
            return res.status(404).json({ error: 'Court not found' });
        }

        // 2. Resolve Customer
        let customer;
        if (customerId) {
            customer = await prisma.customer.findUnique({ where: { id: customerId } });
        } else if (customerPhone) {
            customer = await prisma.customer.findFirst({ where: { phone: customerPhone, businessId } });
        }

        if (!customer) {
            // Auto-create customer for better UX (especially for WhatsApp/Agents)
            customer = await prisma.customer.create({
                data: {
                    name: customerName || 'Unknown Customer',
                    phone: customerPhone,
                    email: customerEmail || `temp-${customerPhone}@padel-customer.com`,
                    businessId
                }
            });
        } else if (customerName || customerEmail) {
            // Update existing customer with new info if provided
            const updateData: any = {};
            if (customerName) updateData.name = customerName;
            if (customerEmail) updateData.email = customerEmail;

            if (Object.keys(updateData).length > 0) {
                customer = await prisma.customer.update({
                    where: { id: customer.id },
                    data: updateData
                });
            }
        }

        // 3. Find and Update Slot (Optional but recommended)
        // Try to find a matching slot for this time
        const slot = await prisma.courtSlot.findFirst({
            where: {
                courtId: court.id,
                startTime: { lte: new Date(startTime) },
                endTime: { gt: new Date(startTime) },
                status: 'AVAILABLE'
            }
        });

        // 4. Generate Display ID
        let displayId = undefined;
        try {
            const configs = await prisma.systemConfig.findMany({
                where: {
                    businessId,
                    key: { in: ['bookingPrefix', 'bookingSequence'] }
                }
            });

            const prefixConfig = configs.find(c => c.key === 'bookingPrefix');
            const sequenceConfig = configs.find(c => c.key === 'bookingSequence');

            if (prefixConfig && sequenceConfig) {
                const prefix = prefixConfig.value;
                const sequence = parseInt(sequenceConfig.value);

                if (!isNaN(sequence)) {
                    displayId = `${prefix}-${sequence}`;

                    // Increment sequence safely
                    await prisma.systemConfig.update({
                        where: { businessId_key: { businessId, key: 'bookingSequence' } },
                        data: { value: (sequence + 1).toString() }
                    });
                }
            }
        } catch (e) {
            console.error('Failed to generate custom booking ID, falling back to default', e);
        }

        // 5. Create Booking
        const booking = await prisma.booking.create({
            data: {
                displayId, // Use custom ID if generated
                courtId: court.id,
                customerId: customer.id,
                startTime: new Date(startTime),
                endTime: new Date(endTime),
                source: source || 'API',
                businessId,
                status: 'CONFIRMED',
                slotId: slot ? slot.id : null // Link slot if found
            },
            include: {
                court: true,
                customer: true,
                slot: true
            }
        });

        // 5. Mark slot as BOOKED
        if (slot) {
            await prisma.courtSlot.update({
                where: { id: slot.id },
                data: { status: 'BOOKED' }
            });
        }

        res.status(201).json(booking);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Failed to create booking' });
    }
});

// --- SETTINGS ---
router.get('/settings', authMiddleware, async (req: AuthRequest, res: Response) => {
    try {
        const config = await prisma.systemConfig.findMany({
            where: { businessId: req.user!.businessId }
        });
        const settings = config.reduce((acc: any, curr) => {
            acc[curr.key] = curr.value;
            return acc;
        }, {});
        res.json(settings);
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch settings' });
    }
});

router.post('/settings', authMiddleware, checkPermission('settings', 'canEdit'), async (req: AuthRequest, res: Response) => {
    try {
        const settings = req.body;
        const bizId = req.user!.businessId;
        const updates = Object.keys(settings).map(key =>
            prisma.systemConfig.upsert({
                where: { businessId_key: { businessId: bizId, key } },
                update: { value: String(settings[key]) },
                create: { businessId: bizId, key, value: String(settings[key]) }
            })
        );
        await prisma.$transaction(updates);
        res.json({ success: true });
    } catch (error) {
        res.status(500).json({ error: 'Failed to update settings' });
    }
});

// (API Key generate hidden from public Swagger)
router.post('/settings/api-key', authMiddleware, checkPermission('settings', 'canEdit'), async (req: AuthRequest, res: Response) => {
    try {
        const bizId = req.user!.businessId;
        const business = await prisma.business.findUnique({ where: { id: bizId } });

        const apiKey = generateToken({
            id: `api-key-${bizId}`,
            email: `api@${business?.slug}.com`,
            role: 'Admin',
            businessId: bizId
        }, '365d');

        await prisma.systemConfig.upsert({
            where: { businessId_key: { businessId: bizId, key: 'apiKey' } },
            update: { value: apiKey },
            create: { businessId: bizId, key: 'apiKey', value: apiKey }
        });

        res.json({ apiKey });
    } catch (error) {
        res.status(500).json({ error: 'Failed to generate API Key' });
    }
});

router.get('/debug/inspect', async (req, res) => {
    try {
        const businesses = await prisma.business.findMany();
        const courts = await prisma.court.findMany();
        const users = await prisma.user.findMany({ select: { id: true, email: true, businessId: true } });
        res.json({ businesses, courts, users });
    } catch (error) {
        res.status(500).json(error);
    }
});


// ... (POST /bookings updated) ...

router.post('/bookings', authMiddleware, checkPermission('bookings', 'canCreate'), async (req: AuthRequest, res: Response) => {
    try {
        console.log('--- HELLOOO BOOKING START ---');
        console.log('RAW Body:', JSON.stringify(req.body));
        let { courtId, customerId, courtName, customerPhone, customerName, customerEmail, startTime, endTime, source } = req.body;
        const bizId = req.user!.businessId;
        console.log('Context - BizId:', bizId, 'User:', req.user!.email);

        // Resolve Court ID if name provided
        if (!courtId && courtName) {
            const trimmedName = courtName.trim().toLowerCase();
            console.log(`Resolving Court Name: "${trimmedName}"`);

            // DIAGNOSTIC 
            const debugAllCourts = await prisma.court.findMany();
            console.log(`DEBUG: Total courts in DB: ${debugAllCourts.length}`);
            debugAllCourts.forEach(c => {
                console.log(`Court: "${c.name}" | CourtBiz: "${c.businessId}" (Len: ${c.businessId.length}) | ReqBiz: "${bizId}" (Len: ${bizId.length})`);
                if (c.businessId === bizId) console.log('>>> MATCH FOUND IN LOOP <<<');
            });

            const allCourts = await prisma.court.findMany({ where: { businessId: bizId } });
            console.log('Available Courts (Filter):', JSON.stringify(allCourts.map(c => c.name)));
            const court = allCourts.find(c => c.name.trim().toLowerCase() === trimmedName);

            if (!court) {
                console.log(`MATCH FAILED for Court: "${trimmedName}"`);
                return res.status(404).json({ error: `Court "${courtName}" not found` });
            }
            courtId = court.id;
            console.log('Court Resolved to ID:', courtId);
        }

        // Resolve Customer ID if phone provided
        if (!customerId && customerPhone) {
            const trimmedPhone = customerPhone.trim();
            console.log(`Resolving Customer Phone: "${trimmedPhone}"`);
            const allCustomers = await prisma.customer.findMany({ where: { businessId: bizId } });
            let customer = allCustomers.find(c => (c.phone || '').trim() === trimmedPhone);

            if (!customer) {
                console.log(`Customer with phone "${trimmedPhone}" NOT FOUND. Creating new record...`);
                // Use provided name/email or fallbacks
                const newName = customerName || `Customer ${trimmedPhone.slice(-4)}`;
                const newEmail = customerEmail || `${trimmedPhone}@placeholder.com`;

                customer = await prisma.customer.create({
                    data: {
                        name: newName,
                        phone: trimmedPhone,
                        email: newEmail,
                        businessId: bizId
                    }
                });
                console.log('Customer Created:', customer.id);
            } else {
                // Optional: Update existing customer details if provided
                if (customerName || customerEmail) {
                    await prisma.customer.update({
                        where: { id: customer.id },
                        data: {
                            name: customerName || customer.name,
                            email: customerEmail || customer.email
                        }
                    });
                }
            }
            customerId = customer.id;
        }

        if (!courtId || !customerId) {
            console.log(`ERROR: Missing IDs. courtId: ${courtId}, customerId: ${customerId}`);
            return res.status(400).json({ error: 'Court and Customer identifiers are required' });
        }

        // Basic validation
        if (new Date(startTime) >= new Date(endTime)) {
            return res.status(400).json({ error: 'Invalid time range' });
        }

        const overlap = await prisma.booking.findFirst({
            where: {
                courtId,
                businessId: bizId,
                status: 'CONFIRMED',
                OR: [
                    { startTime: { lt: endTime }, endTime: { gt: startTime } }
                ]
            }
        });

        if (overlap) return res.status(400).json({ error: 'Slot occupied' });

        const startRange = new Date(new Date(startTime).getTime() - 1000);
        const endRange = new Date(new Date(startTime).getTime() + 1000);

        const slot = await prisma.courtSlot.findFirst({
            where: {
                courtId,
                startTime: { gte: startRange, lte: endRange }
            }
        });

        if (slot && (slot.status === 'BOOKED' || slot.status === 'BLOCKED')) {
            return res.status(400).json({ error: 'Slot not available' });
        }

        // Use transaction to generate ID and create booking safely
        const result = await prisma.$transaction(async (tx) => {
            const bizId = req.user!.businessId;
            // Get Config for specific business
            const prefixConfig = await tx.systemConfig.findUnique({
                where: { businessId_key: { businessId: bizId, key: 'bookingPrefix' } }
            });
            const seqConfig = await tx.systemConfig.findUnique({
                where: { businessId_key: { businessId: bizId, key: 'bookingSequence' } }
            });

            const prefix = prefixConfig?.value || 'BKG';
            const sequence = parseInt(seqConfig?.value || '1000');
            const displayId = `${prefix}-${sequence}`;

            // Create Booking
            const booking = await tx.booking.create({
                data: {
                    displayId,
                    courtId,
                    customerId,
                    startTime: new Date(startTime),
                    endTime: new Date(endTime),
                    slotId: slot ? slot.id : null,
                    source: source || 'Website',
                    businessId: bizId
                }
            });

            // Increment Sequence
            await tx.systemConfig.upsert({
                where: { businessId_key: { businessId: bizId, key: 'bookingSequence' } },
                update: { value: String(sequence + 1) },
                create: { businessId: bizId, key: 'bookingSequence', value: String(sequence + 1) }
            });

            // Update Slot
            if (slot) {
                await tx.courtSlot.update({
                    where: { id: slot.id },
                    data: { status: 'BOOKED' }
                });
            }

            // Fetch final booking with relations for the confirmation message
            return await tx.booking.findUnique({
                where: { id: booking.id },
                include: { court: true, customer: true }
            });
        });

        res.status(201).json(result);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Failed to create booking' });
    }
});



// --- CUSTOMERS ---

/**
 * @swagger
 * /customers:
 *   get:
 *     summary: Get Customer List & Booking History
 *     tags: [Integration]
 *     parameters:
 *       - in: query
 *         name: search
 *         schema: { type: string }
 *         description: Search by name, email or phone
 *     responses:
 *       200:
 *         description: List of customers with their booking stats and confirmed history
 *   post:
 *     summary: Create New Customer
 *     tags: [Integration]
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [name, email]
 *             properties:
 *               name: { type: string }
 *               email: { type: string }
 *               phone: { type: string }
 *     responses:
 *       201: { description: Created }
 */
router.get('/customers', authMiddleware, checkPermission('customers', 'canView'), async (req: AuthRequest, res: Response) => {
    try {
        const { search } = req.query as { search?: string };
        const query: any = {
            where: { businessId: req.user!.businessId },
            include: {
                bookings: {
                    where: { status: 'CONFIRMED' },
                    include: { court: true }
                }
            }
        };

        if (search) {
            query.where.OR = [
                { name: { contains: search } },
                { email: { contains: search } },
                { phone: { contains: search } }
            ];
        }

        const customers = await prisma.customer.findMany(query);

        // Calculate stats
        const customersWithStats = (customers as any[]).map(c => {
            const bookingCount = c.bookings?.length || 0;
            const totalRevenue = (c.bookings || []).reduce((sum: number, booking: any) => {
                const durationHours = (new Date(booking.endTime).getTime() - new Date(booking.startTime).getTime()) / (1000 * 60 * 60);
                const cost = durationHours * (booking.court?.hourlyRate || 0);
                return sum + cost;
            }, 0);

            const { bookings, ...rest } = c;
            return {
                ...rest,
                bookingCount,
                totalRevenue
            };
        });

        res.json(customersWithStats);
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch customers' });
    }
});

router.post('/customers', authMiddleware, checkPermission('customers', 'canCreate'), async (req: AuthRequest, res: Response) => {
    try {
        const { name, email, phone, gender, dateOfBirth } = req.body;
        const customer = await prisma.customer.create({
            data: {
                name,
                email,
                phone,
                gender,
                dateOfBirth: dateOfBirth ? new Date(dateOfBirth) : null,
                businessId: req.user!.businessId
            }
        });
        res.status(201).json(customer);
    } catch (error) {
        res.status(500).json({ error: 'Failed to create customer' });
    }
});

router.put('/customers/:id', authMiddleware, checkPermission('customers', 'canEdit'), async (req: AuthRequest, res: Response) => {
    try {
        const { id } = req.params;
        const { name, email, phone, gender, dateOfBirth } = req.body;

        // Ensure customer belongs to business
        const existing = await prisma.customer.findFirst({
            where: { id, businessId: req.user!.businessId }
        });

        if (!existing) return res.status(404).json({ error: 'Customer not found' });

        const customer = await prisma.customer.update({
            where: { id },
            data: {
                name,
                email,
                phone,
                gender,
                dateOfBirth: dateOfBirth ? new Date(dateOfBirth) : null
            }
        });
        res.json(customer);
    } catch (error) {
        res.status(500).json({ error: 'Failed to update customer' });
    }
});

/**
 * @swagger
 * /customers/{id}/history:
 *   get:
 *     summary: Get customer booking history
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *     responses:
 *       200: { description: History }
 */
router.get('/customers/:id/history', authMiddleware, checkPermission('customers', 'canView'), async (req: AuthRequest, res: Response) => {
    try {
        const { id } = req.params;

        // Ensure customer belongs to business
        const customer = await prisma.customer.findFirst({
            where: { id, businessId: req.user!.businessId }
        });

        if (!customer) return res.status(404).json({ error: 'Customer not found' });

        const history = await prisma.booking.findMany({
            where: { customerId: id, businessId: req.user!.businessId },
            include: { court: true },
            orderBy: { startTime: 'desc' }
        });
        res.json(history);
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch history' });
    }
});

// --- WIDGETS ---

router.get('/widgets', authMiddleware, checkPermission('settings', 'canView'), async (req: AuthRequest, res: Response) => {
    try {
        const widgets = await prisma.widgetConfig.findMany({
            where: { businessId: req.user!.businessId }
        });
        res.json(widgets);
    } catch (error) {
        console.error('Fetch Widgets Error:', error);
        res.status(500).json({ error: 'Failed to fetch widgets' });
    }
});

router.post('/widgets', authMiddleware, checkPermission('settings', 'canEdit'), async (req: AuthRequest, res: Response) => {
    try {
        const { name, title, primaryColor, logoUrl, enabled, courtId } = req.body;
        const widget = await prisma.widgetConfig.create({
            data: {
                name,
                title,
                primaryColor,
                logoUrl,
                enabled: enabled ?? true,
                businessId: req.user!.businessId,
                courtId: courtId || null
            }
        });
        res.status(201).json(widget);
    } catch (error: any) {
        if (error.code === 'P2002') {
            return res.status(400).json({ error: 'Widget name already exists' });
        }
        res.status(500).json({ error: 'Failed to create widget' });
    }
});

router.put('/widgets/:id', authMiddleware, checkPermission('settings', 'canEdit'), async (req: AuthRequest, res: Response) => {
    try {
        const { id } = req.params;
        const { name, title, primaryColor, logoUrl, enabled, courtId } = req.body;

        const existing = await prisma.widgetConfig.findFirst({
            where: { id, businessId: req.user!.businessId }
        });
        if (!existing) return res.status(404).json({ error: 'Widget not found' });

        const widget = await prisma.widgetConfig.update({
            where: { id },
            data: { name, title, primaryColor, logoUrl, enabled, courtId: courtId || null }
        });
        res.json(widget);
    } catch (error) {
        res.status(500).json({ error: 'Failed to update widget' });
    }
});

router.delete('/widgets/:id', authMiddleware, checkPermission('settings', 'canEdit'), async (req: AuthRequest, res: Response) => {
    try {
        const { id } = req.params;

        const existing = await prisma.widgetConfig.findFirst({
            where: { id, businessId: req.user!.businessId }
        });
        if (!existing) return res.status(404).json({ error: 'Widget not found' });

        await prisma.widgetConfig.delete({ where: { id } });
        res.json({ message: 'Widget deleted' });
    } catch (error) {
        res.status(500).json({ error: 'Failed to delete widget' });
    }
});

// Public Widget Config
router.get('/public/widgets/:id', async (req: Request, res: Response) => {
    try {
        const { id } = req.params;
        const widget = await prisma.widgetConfig.findUnique({
            where: { id },
            include: {
                business: {
                    select: {
                        name: true,
                        slug: true,
                        courts: { select: { id: true, name: true } },
                        configs: { where: { key: 'currency' } }
                    }
                }
            }
        });
        if (!widget || !widget.enabled) return res.status(404).json({ error: 'Widget not found or disabled' });

        res.json({
            id: widget.id,
            name: widget.name,
            title: widget.title,
            primaryColor: widget.primaryColor,
            logoUrl: widget.logoUrl,
            enabled: widget.enabled,
            courtId: widget.courtId,
            businessName: widget.business.name,
            businessSlug: widget.business.slug,
            businessId: widget.businessId,
            courts: widget.business.courts,
            currency: widget.business.configs[0]?.value || 'EUR'
        });
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch widget config' });
    }
});

router.get('/public/widgets/:id/slots', async (req: Request, res: Response) => {
    try {
        const { id } = req.params;
        const { date } = req.query as { date: string };

        const widget = await prisma.widgetConfig.findUnique({
            where: { id }
        });

        if (!widget || !widget.enabled) return res.status(404).json({ error: 'Widget not found' });
        if (!date) return res.status(400).json({ error: 'Date is required' });

        const start = new Date(`${date}T00:00:00.000Z`);
        const end = new Date(`${date}T23:59:59.999Z`);

        const where: any = {
            startTime: { gte: start, lte: end },
            court: { businessId: widget.businessId },
            status: 'AVAILABLE'
        };

        if (widget.courtId) {
            where.courtId = widget.courtId;
        } else if (req.query.courtId) {
            // Allow frontend to filter by court if widget doesn't strictly enforce one
            where.courtId = req.query.courtId as string;
        }

        const slots = await prisma.courtSlot.findMany({
            where,
            include: { court: { select: { name: true, hourlyRate: true } } },
            orderBy: { startTime: 'asc' }
        });

        // Map to simplify frontend consumption
        const mappedSlots = slots.map(slot => ({
            id: slot.id,
            startTime: slot.startTime,
            endTime: slot.endTime,
            courtId: slot.courtId,
            courtName: slot.court.name,
            price: slot.price || slot.court.hourlyRate,
            hourlyRate: slot.court.hourlyRate,
            status: slot.status
        }));

        res.json(mappedSlots);
    } catch (error) {
        console.error('Widget Slots Error:', error);
        res.status(500).json({ error: 'Failed to fetch slots' });
    }
});

export default router;
