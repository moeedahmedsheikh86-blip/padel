import swaggerJsdoc from 'swagger-jsdoc';

const options = {
    definition: {
        openapi: '3.0.0',
        info: {
            title: 'Padel Booking API',
            version: '1.0.0',
            description: 'API for Padel Court Booking Platform',
        },
        servers: (process.env.NODE_ENV === 'production' || process.env.K_SERVICE)
            ? [
                {
                    url: 'https://api.whatsapp4padel.com/api',
                    description: 'Production Server',
                }
            ]
            : [
                {
                    url: 'https://api.whatsapp4padel.com/api',
                    description: 'Production Server',
                },
                {
                    url: 'http://localhost:3000/api',
                    description: 'Local development',
                }
            ],
        components: {
            securitySchemes: {
                bearerAuth: {
                    type: 'http',
                    scheme: 'bearer',
                    bearerFormat: 'JWT',
                },
            },
        },
        security: [
            {
                bearerAuth: [],
            },
        ],
    },
    apis: ['./src/routes.ts', './dist/routes.js', './routes.js', './src/routes.js'], // Broadening path discovery for dev and prod
};

export const swaggerSpec = swaggerJsdoc(options);
