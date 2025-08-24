const express = require('express');
const router = express.Router();
const ContentModerationSystem = require('../utils/content-moderation');
const logger = require('../utils/logger');

// Initialize content moderation system
const moderationSystem = new ContentModerationSystem();

/**
 * @route POST /api/moderation/moderate
 * @desc Moderate content for quality and compliance
 */
router.post('/moderate', async (req, res) => {
    try {
        const { content, contentType = 'script' } = req.body;
        
        if (!content || content.trim().length === 0) {
            return res.status(400).json({
                success: false,
                error: 'Content is required for moderation'
            });
        }
        
        logger.info('🔍 Content moderation request received');
        
        const moderationResult = await moderationSystem.moderateContent(content, contentType);
        
        res.json({
            success: true,
            data: moderationResult
        });
        
    } catch (error) {
        logger.error('Error in content moderation:', error);
        res.status(500).json({
            success: false,
            error: 'Internal server error during moderation'
        });
    }
});

/**
 * @route GET /api/moderation/history
 * @desc Get moderation history
 */
router.get('/history', async (req, res) => {
    try {
        const { limit = 50 } = req.query;
        const history = moderationSystem.getModerationHistory(parseInt(limit));
        
        res.json({
            success: true,
            data: {
                history,
                total: history.length
            }
        });
        
    } catch (error) {
        logger.error('Error fetching moderation history:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to fetch moderation history'
        });
    }
});

/**
 * @route GET /api/moderation/stats
 * @desc Get moderation statistics
 */
router.get('/stats', async (req, res) => {
    try {
        const stats = moderationSystem.getModerationStats();
        
        res.json({
            success: true,
            data: stats
        });
        
    } catch (error) {
        logger.error('Error fetching moderation stats:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to fetch moderation statistics'
        });
    }
});

/**
 * @route POST /api/moderation/batch
 * @desc Moderate multiple content items
 */
router.post('/batch', async (req, res) => {
    try {
        const { contents } = req.body;
        
        if (!Array.isArray(contents) || contents.length === 0) {
            return res.status(400).json({
                success: false,
                error: 'Contents array is required for batch moderation'
            });
        }
        
        if (contents.length > 10) {
            return res.status(400).json({
                success: false,
                error: 'Maximum 10 items allowed for batch moderation'
            });
        }
        
        logger.info(`🔍 Batch moderation request for ${contents.length} items`);
        
        const results = [];
        
        for (const item of contents) {
            if (!item.content || item.content.trim().length === 0) {
                results.push({
                    id: item.id || 'unknown',
                    status: 'error',
                    error: 'Content is required'
                });
                continue;
            }
            
            try {
                const moderationResult = await moderationSystem.moderateContent(
                    item.content, 
                    item.contentType || 'script'
                );
                
                results.push({
                    id: item.id || moderationResult.id,
                    ...moderationResult
                });
                
            } catch (error) {
                results.push({
                    id: item.id || 'unknown',
                    status: 'error',
                    error: error.message
                });
            }
        }
        
        res.json({
            success: true,
            data: {
                results,
                processed: results.length,
                successful: results.filter(r => r.status !== 'error').length,
                failed: results.filter(r => r.status === 'error').length
            }
        });
        
    } catch (error) {
        logger.error('Error in batch moderation:', error);
        res.status(500).json({
            success: false,
            error: 'Internal server error during batch moderation'
        });
    }
});

/**
 * @route GET /api/moderation/result/:id
 * @desc Get specific moderation result by ID
 */
router.get('/result/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const history = moderationSystem.getModerationHistory(1000);
        const result = history.find(h => h.id === id);
        
        if (!result) {
            return res.status(404).json({
                success: false,
                error: 'Moderation result not found'
            });
        }
        
        res.json({
            success: true,
            data: result
        });
        
    } catch (error) {
        logger.error('Error fetching moderation result:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to fetch moderation result'
        });
    }
});

/**
 * @route POST /api/moderation/quick-check
 * @desc Quick content check for basic validation
 */
router.post('/quick-check', async (req, res) => {
    try {
        const { content } = req.body;
        
        if (!content || content.trim().length === 0) {
            return res.status(400).json({
                success: false,
                error: 'Content is required for quick check'
            });
        }
        
        // Perform basic checks only
        const wordCount = content.split(/\s+/).length;
        const charCount = content.length;
        const urduPattern = /[\u0600-\u06FF]/g;
        const urduMatches = content.match(urduPattern) || [];
        const urduPercentage = (urduMatches.length / charCount) * 100;
        
        const quickResult = {
            wordCount,
            charCount,
            urduPercentage: Math.round(urduPercentage),
            estimatedReadingTime: Math.ceil(wordCount / 200), // minutes
            basicChecks: {
                hasContent: wordCount > 10,
                appropriateLength: wordCount >= 50 && wordCount <= 3000,
                hasUrduContent: urduPercentage > 30,
                properStructure: content.includes('\n') || content.includes('۔')
            }
        };
        
        // Calculate quick score
        const checks = Object.values(quickResult.basicChecks);
        const passedChecks = checks.filter(check => check).length;
        quickResult.quickScore = Math.round((passedChecks / checks.length) * 100);
        
        res.json({
            success: true,
            data: quickResult
        });
        
    } catch (error) {
        logger.error('Error in quick check:', error);
        res.status(500).json({
            success: false,
            error: 'Internal server error during quick check'
        });
    }
});

/**
 * @route GET /api/moderation/rules
 * @desc Get current moderation rules and thresholds
 */
router.get('/rules', async (req, res) => {
    try {
        const rules = {
            qualityThresholds: {
                minimum_score: 70,
                excellent_score: 90,
                min_word_count: 100,
                max_word_count: 3000,
                min_urdu_percentage: 60,
                max_english_percentage: 40
            },
            moderationChecks: [
                'profanity_check',
                'hate_speech_check',
                'misinformation_check',
                'political_sensitivity_check',
                'religious_sensitivity_check',
                'cultural_appropriateness_check',
                'fact_verification_required',
                'source_credibility_check'
            ],
            scoreWeights: {
                profanity: 20,
                hateSpeech: 20,
                misinformation: 15,
                sensitivity: 10,
                quality: 15,
                factCheck: 10,
                language: 5,
                structure: 5
            },
            statusThresholds: {
                approved: 90,
                approved_with_warnings: 70,
                requires_review: 50,
                rejected: 0
            }
        };
        
        res.json({
            success: true,
            data: rules
        });
        
    } catch (error) {
        logger.error('Error fetching moderation rules:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to fetch moderation rules'
        });
    }
});

module.exports = router;