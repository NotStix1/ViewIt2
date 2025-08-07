import { Router } from 'express';
import { authMiddleware } from '../auth/middleware.js';
import {
  iptvMutationsLimiter,
  listAccounts,
  createAccount,
  updateAccount,
  deleteAccount,
  testAccount,
  contentSummary,
  listLive,
  listMovies,
  listSeries,
  listEpg,
  getStreamUrl,
} from './controller.js';
import discoverRouter from './discover.routes.js';

const router = Router();

// All IPTV routes require auth
router.use(authMiddleware);

// Accounts
router.get('/accounts', listAccounts);
router.post('/accounts', iptvMutationsLimiter, createAccount);
router.patch('/accounts/:id', iptvMutationsLimiter, updateAccount);
router.delete('/accounts/:id', deleteAccount);
router.post('/accounts/:id/test', iptvMutationsLimiter, testAccount);

// Content discovery
router.get('/content/summary', contentSummary);
router.get('/live', listLive);
router.get('/movies', listMovies);
router.get('/series', listSeries);
router.get('/epg', listEpg);
router.get('/stream-url', getStreamUrl);

// New discovery endpoints
router.use('/discover', discoverRouter);

export default router;