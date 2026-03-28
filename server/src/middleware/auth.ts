import { Request, Response, NextFunction } from 'express';
import { verifyToken } from '../authUtils';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export interface AuthRequest extends Request {
    user?: {
        id: string;
        email: string;
        role: string;
        permissions: any[];
        businessId: string;
        isSuperAdmin: boolean;
    };
}

export const authMiddleware = async (req: AuthRequest, res: Response, next: NextFunction) => {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'Unauthorized: No token provided' });
    }

    const token = authHeader.split(' ')[1];
    const decoded = verifyToken(token);

    if (!decoded) {
        return res.status(401).json({ error: 'Unauthorized: Invalid token' });
    }

    try {
        // Handle API Key (System/Bot Access)
        if (decoded.id && decoded.id.startsWith('api-key-')) {
            const storedKey = await prisma.systemConfig.findUnique({
                where: {
                    businessId_key: {
                        businessId: decoded.businessId,
                        key: 'apiKey'
                    }
                }
            });

            // Verification: Token in header must match the active key in DB.
            // This ensures generating a new key invalidates the old one.
            if (!storedKey || storedKey.value !== token) {
                return res.status(401).json({ error: 'Unauthorized: API Key revoked or invalid' });
            }

            req.user = {
                id: decoded.id,
                email: decoded.email, // e.g. api@business-slug.com
                role: 'Admin', // API Keys get full Admin access
                permissions: [], // Admin role bypasses permission checks
                businessId: decoded.businessId,
                isSuperAdmin: false
            };

            return next();
        }

        // Handle Human User
        const user = await prisma.user.findUnique({
            where: { id: decoded.id },
            include: {
                role: {
                    include: {
                        permissions: true
                    }
                }
            }
        });

        if (!user || !user.isActive) {
            return res.status(401).json({ error: 'Unauthorized: User not found or inactive' });
        }

        req.user = {
            id: user.id,
            email: user.email,
            role: user.role.name,
            permissions: user.role.permissions,
            businessId: user.businessId,
            isSuperAdmin: user.isSuperAdmin
        };

        next();
    } catch (err) {
        console.error('Auth middleware error:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
};

export const checkPermission = (resource: string, action: 'canView' | 'canCreate' | 'canEdit' | 'canDelete') => {
    return (req: AuthRequest, res: Response, next: NextFunction) => {
        if (!req.user) {
            return res.status(401).json({ error: 'Unauthorized' });
        }

        // Admin has all permissions
        if (req.user.role === 'Admin') {
            return next();
        }

        const permission = req.user.permissions.find(p => p.resource === resource);

        if (!permission || !permission[action]) {
            return res.status(403).json({ error: `Forbidden: Missing ${action} permission for ${resource}` });
        }

        next();
    };
};

export const superAdminMiddleware = (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.user || !req.user.isSuperAdmin) {
        return res.status(403).json({ error: 'Forbidden: Super Admin access required' });
    }
    next();
};
