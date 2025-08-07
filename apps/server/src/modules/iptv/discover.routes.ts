import { Router } from 'express';
import { authMiddleware } from '../auth/middleware.js';
import { trending, search } from './discover.controller.js';

const router = Router();

// All discovery routes require auth
router.use(authMiddleware);

// GET /api/iptv/discover/trending
router.get('/trending', trending);

// GET /api/iptv/discover/search
router.get('/search', search);

export default router;