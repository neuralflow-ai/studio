const express = require('express');
const router = express.Router();
const localizationManager = require('../utils/localization');
const logger = require('../utils/logger');

/**
 * Get current language
 */
router.get('/language', (req, res) => {
    try {
        const currentLanguage = localizationManager.getCurrentLanguage();
        const supportedLanguages = localizationManager.getSupportedLanguages();
        const isRTL = localizationManager.isRTL();
        const direction = localizationManager.getDirection();
        const fontFamily = localizationManager.getFontFamily();
        
        res.json({
            success: true,
            data: {
                currentLanguage,
                supportedLanguages,
                isRTL,
                direction,
                fontFamily
            }
        });
    } catch (error) {
        logger.error('Error getting language info:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to get language information'
        });
    }
});

/**
 * Set language
 */
router.post('/language', (req, res) => {
    try {
        const { language } = req.body;
        
        if (!language) {
            return res.status(400).json({
                success: false,
                error: 'Language parameter is required'
            });
        }
        
        const success = localizationManager.setLanguage(language);
        
        if (!success) {
            return res.status(400).json({
                success: false,
                error: 'Unsupported or unavailable language'
            });
        }
        
        const isRTL = localizationManager.isRTL();
        const direction = localizationManager.getDirection();
        const fontFamily = localizationManager.getFontFamily();
        
        logger.info(`Language changed to: ${language}`);
        
        res.json({
            success: true,
            message: 'Language updated successfully',
            data: {
                currentLanguage: language,
                isRTL,
                direction,
                fontFamily
            }
        });
    } catch (error) {
        logger.error('Error setting language:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to set language'
        });
    }
});

/**
 * Get all translations for current language
 */
router.get('/translations', (req, res) => {
    try {
        const { language } = req.query;
        const translations = localizationManager.getAllTranslations(language);
        const currentLanguage = language || localizationManager.getCurrentLanguage();
        
        res.json({
            success: true,
            data: {
                language: currentLanguage,
                translations
            }
        });
    } catch (error) {
        logger.error('Error getting translations:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to get translations'
        });
    }
});

/**
 * Get specific translation
 */
router.get('/translate/:key', (req, res) => {
    try {
        const { key } = req.params;
        const { language, params } = req.query;
        
        // Parse params if provided
        let translationParams = {};
        if (params) {
            try {
                translationParams = JSON.parse(params);
            } catch (e) {
                logger.warn('Invalid params format for translation:', e);
            }
        }
        
        const translation = localizationManager.t(key, language, translationParams);
        
        res.json({
            success: true,
            data: {
                key,
                translation,
                language: language || localizationManager.getCurrentLanguage()
            }
        });
    } catch (error) {
        logger.error('Error getting translation:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to get translation'
        });
    }
});

/**
 * Get supported languages
 */
router.get('/languages', (req, res) => {
    try {
        const supportedLanguages = localizationManager.getSupportedLanguages();
        const currentLanguage = localizationManager.getCurrentLanguage();
        
        const languageInfo = supportedLanguages.map(lang => ({
            code: lang,
            name: localizationManager.t('languages.' + lang, lang),
            isRTL: localizationManager.isRTL(lang),
            direction: localizationManager.getDirection(lang),
            fontFamily: localizationManager.getFontFamily(lang),
            isCurrent: lang === currentLanguage
        }));
        
        res.json({
            success: true,
            data: {
                currentLanguage,
                languages: languageInfo
            }
        });
    } catch (error) {
        logger.error('Error getting supported languages:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to get supported languages'
        });
    }
});

/**
 * Format number according to current language
 */
router.post('/format/number', (req, res) => {
    try {
        const { number, language } = req.body;
        
        if (number === undefined || number === null) {
            return res.status(400).json({
                success: false,
                error: 'Number parameter is required'
            });
        }
        
        const formattedNumber = localizationManager.formatNumber(number, language);
        
        res.json({
            success: true,
            data: {
                original: number,
                formatted: formattedNumber,
                language: language || localizationManager.getCurrentLanguage()
            }
        });
    } catch (error) {
        logger.error('Error formatting number:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to format number'
        });
    }
});

/**
 * Format date according to current language
 */
router.post('/format/date', (req, res) => {
    try {
        const { date, language, options } = req.body;
        
        if (!date) {
            return res.status(400).json({
                success: false,
                error: 'Date parameter is required'
            });
        }
        
        const dateObj = new Date(date);
        if (isNaN(dateObj.getTime())) {
            return res.status(400).json({
                success: false,
                error: 'Invalid date format'
            });
        }
        
        const formattedDate = localizationManager.formatDate(dateObj, language, options);
        
        res.json({
            success: true,
            data: {
                original: date,
                formatted: formattedDate,
                language: language || localizationManager.getCurrentLanguage()
            }
        });
    } catch (error) {
        logger.error('Error formatting date:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to format date'
        });
    }
});

/**
 * Reload translations (admin only)
 */
router.post('/reload', (req, res) => {
    try {
        localizationManager.reloadTranslations();
        
        logger.info('Translations reloaded via API');
        
        res.json({
            success: true,
            message: 'Translations reloaded successfully'
        });
    } catch (error) {
        logger.error('Error reloading translations:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to reload translations'
        });
    }
});

/**
 * Add or update translation (admin only)
 */
router.post('/translation', (req, res) => {
    try {
        const { language, key, value } = req.body;
        
        if (!language || !key || !value) {
            return res.status(400).json({
                success: false,
                error: 'Language, key, and value parameters are required'
            });
        }
        
        localizationManager.addTranslation(language, key, value);
        
        logger.info(`Translation added/updated: ${key} for language: ${language}`);
        
        res.json({
            success: true,
            message: 'Translation added/updated successfully'
        });
    } catch (error) {
        logger.error('Error adding/updating translation:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to add/update translation'
        });
    }
});

module.exports = router;