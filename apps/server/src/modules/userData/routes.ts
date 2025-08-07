import { Router } from 'express';
import { authMiddleware } from '../auth/middleware.js';
import {
  userDataMutationsLimiter,
  createFavorite,
  deleteFavorite,
  listFavorites,
  upsertHistory,
  deleteHistory,
  listHistory,
} from './controller.js';

const router = Router();

// All routes require auth
router.use(authMiddleware);

// Favorites
router.post('/favorites', userDataMutationsLimiter, createFavorite);
router.delete('/favorites', deleteFavorite);
router.get('/favorites', listFavorites);

// Watch history
router.post('/history', userDataMutationsLimiter, upsertHistory);
router.delete('/history', deleteHistory);
router.get('/history', listHistory);

export default router;