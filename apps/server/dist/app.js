import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import morgan from 'morgan';
import { sendOk, errorMiddleware } from './shared/responses.js';
const app = express();
// Security and middleware
app.use(helmet());
app.use(cors({
    origin: '*', // adjust later
    credentials: false,
}));
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(morgan('dev'));
// Rate limiting (100 req / 15 min per IP as approved)
const limiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 100,
    standardHeaders: true,
    legacyHeaders: false,
});
app.use(limiter);
// Health check
app.get('/health', (_req, res) => sendOk(res, { status: 'ok' }));
// 404 handler
app.use((_req, res) => res.status(404).json({ error: 'NotFound' }));
// Centralized error handler (includes Zod adapter)
app.use(errorMiddleware);
export default app;
//# sourceMappingURL=app.js.map