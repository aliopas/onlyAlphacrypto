import { Router } from 'express';
import {
    getCoinInsight,
    getAlphaFocus,
    getRadarSignals,
    getMarketMood,
    getMarketMoodHistory,
    getLatestWire,
    getWireById,
    getTopMoversController,
    getAssetCount,
    forceSeed,
    getMasterArticle,
    getMasterArticleCoins,
    getTimeline,
    getArchiveArticles,
    getStrategicOutlookHandler,
    getScorecardHandler,
    getEventImpactStatsHandler,
    getPublicMarketContextHandler,
    getPublicMarketContextCoinsHandler,
    getPublicMarketContextCoinBySymbolHandler,
} from '../controllers/market.controller';
import { apiLimiter } from '../middleware/rateLimit.middleware';
import { authMiddleware } from '../middleware/auth.middleware';
import { optionalAuth } from '../middleware/auth.middleware';

const router = Router();

router.get('/insight/:symbol', apiLimiter, getCoinInsight);
router.get('/alpha-focus', apiLimiter, getAlphaFocus);
router.get('/radar', apiLimiter, getRadarSignals);
router.get('/mood', apiLimiter, getMarketMood);
router.get('/mood/history', apiLimiter, getMarketMoodHistory);
router.get('/wire', apiLimiter, getLatestWire);
router.get('/wire/:id', apiLimiter, getWireById);
router.get('/movers', apiLimiter, getTopMoversController);
router.get('/asset-count', apiLimiter, getAssetCount);
router.get('/archive', apiLimiter, getArchiveArticles);
router.get('/outlook/:symbol', apiLimiter, getStrategicOutlookHandler);
router.get('/scorecard', apiLimiter, getScorecardHandler);
router.get('/market-context', apiLimiter, getPublicMarketContextHandler);
router.get('/market-context/coins', apiLimiter, getPublicMarketContextCoinsHandler);
router.get('/market-context/coins/:symbol', apiLimiter, getPublicMarketContextCoinBySymbolHandler);
router.get('/master/coins', apiLimiter, getMasterArticleCoins);
router.get('/master/:symbol', apiLimiter, optionalAuth, getMasterArticle);
router.get('/timeline/:symbol', apiLimiter, optionalAuth, getTimeline);

// Dev/Admin tool to force-seed the database
router.post('/force-seed', authMiddleware, forceSeed);

// Event impact stats (internal/admin only)
router.get('/event-impact-stats', authMiddleware, getEventImpactStatsHandler);

export default router;
