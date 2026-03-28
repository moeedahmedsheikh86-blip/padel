import express from 'express';
import cors from 'cors';
import swaggerUi from 'swagger-ui-express';
import { swaggerSpec } from './swagger';
import routes from './routes';

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

// Documentation
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec, {
    customCss: `
        .swagger-ui .topbar { background-color: #4f46e5; }
        .swagger-ui .topbar .wrapper { max-width: 1400px; }
        .swagger-ui .info { margin: 20px 0; }
        .swagger-ui .info .title { color: #1e293b; font-family: sans-serif; }
        .swagger-ui .scheme-container { background-color: #f8fafc; box-shadow: none; border-bottom: 1px solid #e2e8f0; }
        .swagger-ui .btn.authorize { color: #4f46e5; border-color: #4f46e5; }
        .swagger-ui .btn.authorize svg { fill: #4f46e5; }
        .swagger-ui .opblock.opblock-get .opblock-summary-method { background: #3b82f6; }
        .swagger-ui .opblock.opblock-get { background: rgba(59,130,246,.1); border-color: #3b82f6; }
        .swagger-ui .opblock.opblock-post .opblock-summary-method { background: #22c55e; }
        .swagger-ui .opblock.opblock-post { background: rgba(34,197,94,.1); border-color: #22c55e; }
        .swagger-ui .opblock.opblock-put .opblock-summary-method { background: #f59e0b; }
        .swagger-ui .opblock.opblock-put { background: rgba(245,158,11,.1); border-color: #f59e0b; }
        .swagger-ui .opblock.opblock-delete .opblock-summary-method { background: #ef4444; }
        .swagger-ui .opblock.opblock-delete { background: rgba(239,68,68,.1); border-color: #ef4444; }
        .swagger-ui .servers { margin-bottom: 20px; }
        .swagger-ui .servers > label { display: none; }
        .swagger-ui .servers select { 
            border: 1px solid #e2e8f0; 
            border-radius: 4px; 
            padding: 5px; 
            min-width: 300px;
        }
    `,
    customSiteTitle: "Padel Platform API Docs"
}));

// Health check / Welcome
app.get('/', (req, res) => {
    res.json({
        message: 'Padel Booking Platform API is running',
        status: 'OK',
        docs: '/api-docs',
        api: '/api'
    });
});

// API Routes
app.use('/api', routes);

app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
    console.log(`Swagger docs available at http://localhost:${PORT}/api-docs`);
});
