const fs = require('fs');
const path = require('path');
const logger = require('./logger');

class LocalizationManager {
    constructor() {
        this.currentLanguage = 'en'; // Default language
        this.supportedLanguages = ['en', 'ur'];
        this.translations = new Map();
        this.fallbackLanguage = 'en';
        this.localesPath = path.join(__dirname, '../locales');
        
        // Load all language files
        this.loadTranslations();
        
        // Set default language based on environment or user preference
        this.initializeLanguage();
    }

    /**
     * Load all translation files
     */
    loadTranslations() {
        try {
            for (const lang of this.supportedLanguages) {
                const filePath = path.join(this.localesPath, `${lang}.json`);
                if (fs.existsSync(filePath)) {
                    const translations = JSON.parse(fs.readFileSync(filePath, 'utf8'));
                    this.translations.set(lang, translations);
                    logger.info(`Loaded translations for language: ${lang}`);
                } else {
                    logger.warn(`Translation file not found: ${filePath}`);
                }
            }
        } catch (error) {
            logger.error('Error loading translations:', error);
        }
    }

    /**
     * Initialize language based on environment or default
     */
    initializeLanguage() {
        // Check environment variable for default language
        const envLang = process.env.DEFAULT_LANGUAGE;
        if (envLang && this.supportedLanguages.includes(envLang)) {
            this.currentLanguage = envLang;
        }
        
        // For Pakistani audience, default to Urdu if no preference set
        if (!envLang && process.env.TARGET_AUDIENCE === 'pakistani') {
            this.currentLanguage = 'ur';
        }
        
        logger.info(`Initialized localization with language: ${this.currentLanguage}`);
    }

    /**
     * Get translation for a key
     * @param {string} key - Translation key (e.g., 'common.loading')
     * @param {string} language - Language code (optional, uses current language if not provided)
     * @param {object} params - Parameters for string interpolation
     * @returns {string} Translated text
     */
    t(key, language = null, params = {}) {
        const lang = language || this.currentLanguage;
        const translations = this.translations.get(lang);
        
        if (!translations) {
            logger.warn(`Translations not found for language: ${lang}`);
            return this.getFallbackTranslation(key, params);
        }

        const translation = this.getNestedValue(translations, key);
        
        if (translation === undefined) {
            logger.warn(`Translation key not found: ${key} for language: ${lang}`);
            return this.getFallbackTranslation(key, params);
        }

        return this.interpolateString(translation, params);
    }

    /**
     * Get fallback translation
     * @param {string} key - Translation key
     * @param {object} params - Parameters for interpolation
     * @returns {string} Fallback translation or key
     */
    getFallbackTranslation(key, params = {}) {
        if (this.currentLanguage !== this.fallbackLanguage) {
            const fallbackTranslations = this.translations.get(this.fallbackLanguage);
            if (fallbackTranslations) {
                const translation = this.getNestedValue(fallbackTranslations, key);
                if (translation !== undefined) {
                    return this.interpolateString(translation, params);
                }
            }
        }
        
        // Return the key itself as last resort
        return key;
    }

    /**
     * Get nested value from object using dot notation
     * @param {object} obj - Object to search in
     * @param {string} key - Dot-separated key
     * @returns {any} Value or undefined
     */
    getNestedValue(obj, key) {
        return key.split('.').reduce((current, keyPart) => {
            return current && current[keyPart] !== undefined ? current[keyPart] : undefined;
        }, obj);
    }

    /**
     * Interpolate string with parameters
     * @param {string} str - String with placeholders
     * @param {object} params - Parameters to replace
     * @returns {string} Interpolated string
     */
    interpolateString(str, params) {
        if (typeof str !== 'string' || Object.keys(params).length === 0) {
            return str;
        }

        return str.replace(/\{\{(\w+)\}\}/g, (match, key) => {
            return params[key] !== undefined ? params[key] : match;
        });
    }

    /**
     * Set current language
     * @param {string} language - Language code
     * @returns {boolean} Success status
     */
    setLanguage(language) {
        if (!this.supportedLanguages.includes(language)) {
            logger.warn(`Unsupported language: ${language}`);
            return false;
        }

        if (!this.translations.has(language)) {
            logger.warn(`Translations not loaded for language: ${language}`);
            return false;
        }

        this.currentLanguage = language;
        logger.info(`Language changed to: ${language}`);
        return true;
    }

    /**
     * Get current language
     * @returns {string} Current language code
     */
    getCurrentLanguage() {
        return this.currentLanguage;
    }

    /**
     * Get supported languages
     * @returns {Array} Array of supported language codes
     */
    getSupportedLanguages() {
        return [...this.supportedLanguages];
    }

    /**
     * Get all translations for current language
     * @returns {object} All translations
     */
    getAllTranslations(language = null) {
        const lang = language || this.currentLanguage;
        return this.translations.get(lang) || {};
    }

    /**
     * Check if language is RTL (Right-to-Left)
     * @param {string} language - Language code
     * @returns {boolean} True if RTL
     */
    isRTL(language = null) {
        const lang = language || this.currentLanguage;
        const rtlLanguages = ['ur', 'ar', 'fa', 'he'];
        return rtlLanguages.includes(lang);
    }

    /**
     * Get language direction
     * @param {string} language - Language code
     * @returns {string} 'rtl' or 'ltr'
     */
    getDirection(language = null) {
        return this.isRTL(language) ? 'rtl' : 'ltr';
    }

    /**
     * Format number according to language locale
     * @param {number} number - Number to format
     * @param {string} language - Language code
     * @returns {string} Formatted number
     */
    formatNumber(number, language = null) {
        const lang = language || this.currentLanguage;
        const localeMap = {
            'en': 'en-US',
            'ur': 'ur-PK'
        };
        
        const locale = localeMap[lang] || 'en-US';
        return new Intl.NumberFormat(locale).format(number);
    }

    /**
     * Format date according to language locale
     * @param {Date} date - Date to format
     * @param {string} language - Language code
     * @param {object} options - Intl.DateTimeFormat options
     * @returns {string} Formatted date
     */
    formatDate(date, language = null, options = {}) {
        const lang = language || this.currentLanguage;
        const localeMap = {
            'en': 'en-US',
            'ur': 'ur-PK'
        };
        
        const locale = localeMap[lang] || 'en-US';
        const defaultOptions = {
            year: 'numeric',
            month: 'long',
            day: 'numeric'
        };
        
        return new Intl.DateTimeFormat(locale, { ...defaultOptions, ...options }).format(date);
    }

    /**
     * Get language-specific font family
     * @param {string} language - Language code
     * @returns {string} Font family CSS
     */
    getFontFamily(language = null) {
        const lang = language || this.currentLanguage;
        const fontMap = {
            'en': 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
            'ur': '"Noto Nastaliq Urdu", "Jameel Noori Nastaleeq", "Urdu Typesetting", Tahoma, Arial, sans-serif'
        };
        
        return fontMap[lang] || fontMap['en'];
    }

    /**
     * Reload translations from files
     */
    reloadTranslations() {
        this.translations.clear();
        this.loadTranslations();
        logger.info('Translations reloaded');
    }

    /**
     * Add or update translation
     * @param {string} language - Language code
     * @param {string} key - Translation key
     * @param {string} value - Translation value
     */
    addTranslation(language, key, value) {
        if (!this.translations.has(language)) {
            this.translations.set(language, {});
        }
        
        const translations = this.translations.get(language);
        this.setNestedValue(translations, key, value);
        
        logger.info(`Added translation: ${key} for language: ${language}`);
    }

    /**
     * Set nested value in object using dot notation
     * @param {object} obj - Object to modify
     * @param {string} key - Dot-separated key
     * @param {any} value - Value to set
     */
    setNestedValue(obj, key, value) {
        const keys = key.split('.');
        const lastKey = keys.pop();
        
        const target = keys.reduce((current, keyPart) => {
            if (!current[keyPart]) {
                current[keyPart] = {};
            }
            return current[keyPart];
        }, obj);
        
        target[lastKey] = value;
    }
}

// Create singleton instance
const localizationManager = new LocalizationManager();

module.exports = localizationManager;