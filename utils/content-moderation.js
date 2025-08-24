const fs = require('fs');
const path = require('path');
const logger = require('./logger');

class ContentModerationSystem {
    constructor() {
        this.moderationRules = new Map();
        this.qualityThresholds = new Map();
        this.bannedWords = new Set();
        this.sensitiveTopics = new Set();
        this.factCheckCache = new Map();
        this.moderationHistory = new Map();
        
        this.initializeModerationRules();
        this.loadBannedWords();
        this.loadSensitiveTopics();
    }

    /**
     * Initialize moderation rules and quality thresholds
     */
    initializeModerationRules() {
        // Content quality thresholds
        this.qualityThresholds.set('minimum_score', 70);
        this.qualityThresholds.set('excellent_score', 90);
        this.qualityThresholds.set('min_word_count', 100);
        this.qualityThresholds.set('max_word_count', 3000);
        this.qualityThresholds.set('min_urdu_percentage', 60);
        this.qualityThresholds.set('max_english_percentage', 40);
        
        // Moderation rules
        this.moderationRules.set('profanity_check', true);
        this.moderationRules.set('hate_speech_check', true);
        this.moderationRules.set('misinformation_check', true);
        this.moderationRules.set('political_sensitivity_check', true);
        this.moderationRules.set('religious_sensitivity_check', true);
        this.moderationRules.set('cultural_appropriateness_check', true);
        this.moderationRules.set('fact_verification_required', true);
        this.moderationRules.set('source_credibility_check', true);
    }

    /**
     * Load banned words from configuration
     */
    loadBannedWords() {
        const bannedWordsUrdu = [
            'گالی', 'بدتمیز', 'نفرت', 'تشدد', 'دہشت گردی',
            'فرقہ واریت', 'نسل پرستی', 'جھوٹ', 'فریب'
        ];
        
        const bannedWordsEnglish = [
            'hate', 'violence', 'terrorism', 'fake', 'fraud',
            'scam', 'inappropriate', 'offensive', 'discriminatory'
        ];
        
        [...bannedWordsUrdu, ...bannedWordsEnglish].forEach(word => {
            this.bannedWords.add(word.toLowerCase());
        });
    }

    /**
     * Load sensitive topics that require careful handling
     */
    loadSensitiveTopics() {
        const sensitiveTopics = [
            'سیاست', 'مذہب', 'فرقہ واریت', 'کشمیر', 'بھارت پاک تعلقات',
            'politics', 'religion', 'sectarianism', 'kashmir', 'indo-pak relations',
            'military', 'terrorism', 'extremism', 'minorities', 'human rights'
        ];
        
        sensitiveTopics.forEach(topic => {
            this.sensitiveTopics.add(topic.toLowerCase());
        });
    }

    /**
     * Comprehensive content moderation
     */
    async moderateContent(content, contentType = 'script') {
        try {
            const moderationId = `mod_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
            const startTime = Date.now();
            
            logger.info(`🔍 Starting content moderation: ${moderationId}`);
            
            const moderationResult = {
                id: moderationId,
                contentType: contentType,
                timestamp: new Date().toISOString(),
                status: 'pending',
                overallScore: 0,
                checks: {
                    profanity: { passed: false, score: 0, issues: [] },
                    hateSpeech: { passed: false, score: 0, issues: [] },
                    misinformation: { passed: false, score: 0, issues: [] },
                    sensitivity: { passed: false, score: 0, issues: [] },
                    quality: { passed: false, score: 0, issues: [] },
                    factCheck: { passed: false, score: 0, issues: [] },
                    language: { passed: false, score: 0, issues: [] },
                    structure: { passed: false, score: 0, issues: [] }
                },
                recommendations: [],
                processingTime: 0
            };
            
            // Run all moderation checks
            await this.checkProfanity(content, moderationResult.checks.profanity);
            await this.checkHateSpeech(content, moderationResult.checks.hateSpeech);
            await this.checkMisinformation(content, moderationResult.checks.misinformation);
            await this.checkSensitivity(content, moderationResult.checks.sensitivity);
            await this.checkQuality(content, moderationResult.checks.quality);
            await this.checkFactAccuracy(content, moderationResult.checks.factCheck);
            await this.checkLanguageCompliance(content, moderationResult.checks.language);
            await this.checkStructure(content, moderationResult.checks.structure);
            
            // Calculate overall score
            moderationResult.overallScore = this.calculateOverallScore(moderationResult.checks);
            
            // Determine status
            moderationResult.status = this.determineModerationStatus(moderationResult.overallScore);
            
            // Generate recommendations
            moderationResult.recommendations = this.generateRecommendations(moderationResult.checks);
            
            // Record processing time
            moderationResult.processingTime = Date.now() - startTime;
            
            // Store in history
            this.moderationHistory.set(moderationId, moderationResult);
            
            logger.info(`✅ Content moderation completed: ${moderationId} - Score: ${moderationResult.overallScore}% - Status: ${moderationResult.status}`);
            
            return moderationResult;
            
        } catch (error) {
            logger.error('Error in content moderation:', error);
            return {
                status: 'error',
                error: error.message,
                overallScore: 0
            };
        }
    }

    /**
     * Check for profanity and inappropriate language
     */
    async checkProfanity(content, result) {
        try {
            const issues = [];
            const contentLower = content.toLowerCase();
            
            for (const bannedWord of this.bannedWords) {
                if (contentLower.includes(bannedWord)) {
                    issues.push(`Contains inappropriate word: ${bannedWord}`);
                }
            }
            
            result.score = issues.length === 0 ? 100 : Math.max(0, 100 - (issues.length * 20));
            result.passed = result.score >= 80;
            result.issues = issues;
            
        } catch (error) {
            result.score = 0;
            result.issues = ['Error checking profanity'];
        }
    }

    /**
     * Check for hate speech and discriminatory content
     */
    async checkHateSpeech(content, result) {
        try {
            const issues = [];
            const contentLower = content.toLowerCase();
            
            const hateSpeechPatterns = [
                /نفرت\s*انگیز/g,
                /تشدد\s*پسند/g,
                /فرقہ\s*واریت/g,
                /hate\s*speech/gi,
                /discriminat/gi,
                /extremist/gi
            ];
            
            hateSpeechPatterns.forEach(pattern => {
                const matches = contentLower.match(pattern);
                if (matches) {
                    issues.push(`Potential hate speech detected: ${matches[0]}`);
                }
            });
            
            result.score = issues.length === 0 ? 100 : Math.max(0, 100 - (issues.length * 25));
            result.passed = result.score >= 90;
            result.issues = issues;
            
        } catch (error) {
            result.score = 0;
            result.issues = ['Error checking hate speech'];
        }
    }

    /**
     * Check for potential misinformation
     */
    async checkMisinformation(content, result) {
        try {
            const issues = [];
            const contentLower = content.toLowerCase();
            
            const misinformationIndicators = [
                /جھوٹی\s*خبر/g,
                /غلط\s*معلومات/g,
                /fake\s*news/gi,
                /unverified/gi,
                /rumor/gi,
                /conspiracy/gi
            ];
            
            misinformationIndicators.forEach(pattern => {
                const matches = contentLower.match(pattern);
                if (matches) {
                    issues.push(`Potential misinformation indicator: ${matches[0]}`);
                }
            });
            
            // Check for unsubstantiated claims
            const claimPatterns = [
                /یقینی\s*طور\s*پر/g,
                /بلاشبہ/g,
                /definitely/gi,
                /absolutely/gi,
                /without\s*doubt/gi
            ];
            
            claimPatterns.forEach(pattern => {
                const matches = contentLower.match(pattern);
                if (matches && matches.length > 2) {
                    issues.push('Multiple unsubstantiated claims detected');
                }
            });
            
            result.score = issues.length === 0 ? 100 : Math.max(0, 100 - (issues.length * 15));
            result.passed = result.score >= 85;
            result.issues = issues;
            
        } catch (error) {
            result.score = 0;
            result.issues = ['Error checking misinformation'];
        }
    }

    /**
     * Check for sensitive topics that require careful handling
     */
    async checkSensitivity(content, result) {
        try {
            const issues = [];
            const warnings = [];
            const contentLower = content.toLowerCase();
            
            for (const topic of this.sensitiveTopics) {
                if (contentLower.includes(topic)) {
                    warnings.push(`Sensitive topic detected: ${topic}`);
                }
            }
            
            // Check for balanced reporting on sensitive topics
            if (warnings.length > 0) {
                const balanceIndicators = [
                    /دونوں\s*طرف/g,
                    /متوازن/g,
                    /both\s*sides/gi,
                    /balanced/gi,
                    /objective/gi
                ];
                
                const hasBalance = balanceIndicators.some(pattern => contentLower.match(pattern));
                if (!hasBalance && warnings.length > 2) {
                    issues.push('Sensitive content lacks balanced perspective');
                }
            }
            
            result.score = issues.length === 0 ? (warnings.length > 0 ? 80 : 100) : Math.max(0, 100 - (issues.length * 20));
            result.passed = result.score >= 70;
            result.issues = [...issues, ...warnings];
            
        } catch (error) {
            result.score = 0;
            result.issues = ['Error checking sensitivity'];
        }
    }

    /**
     * Check content quality metrics
     */
    async checkQuality(content, result) {
        try {
            const issues = [];
            const wordCount = content.split(/\s+/).length;
            const charCount = content.length;
            
            // Word count check
            const minWords = this.qualityThresholds.get('min_word_count');
            const maxWords = this.qualityThresholds.get('max_word_count');
            
            if (wordCount < minWords) {
                issues.push(`Content too short: ${wordCount} words (minimum: ${minWords})`);
            } else if (wordCount > maxWords) {
                issues.push(`Content too long: ${wordCount} words (maximum: ${maxWords})`);
            }
            
            // Structure check
            const hasHeadlines = /^#+\s|\*\*.*\*\*/m.test(content);
            if (!hasHeadlines && wordCount > 200) {
                issues.push('Long content lacks proper structure/headlines');
            }
            
            // Readability check
            const avgWordsPerSentence = wordCount / (content.split(/[۔.!?]/).length || 1);
            if (avgWordsPerSentence > 25) {
                issues.push('Sentences too long, may affect readability');
            }
            
            result.score = issues.length === 0 ? 100 : Math.max(0, 100 - (issues.length * 15));
            result.passed = result.score >= this.qualityThresholds.get('minimum_score');
            result.issues = issues;
            
        } catch (error) {
            result.score = 0;
            result.issues = ['Error checking quality'];
        }
    }

    /**
     * Check fact accuracy (basic implementation)
     */
    async checkFactAccuracy(content, result) {
        try {
            const issues = [];
            const warnings = [];
            
            // Check for specific claims that need verification
            const factualClaims = [
                /\d+%/g,  // Percentages
                /\d+\s*(billion|million|thousand|ارب|کروڑ|لاکھ|ہزار)/gi,  // Large numbers
                /according\s*to|کے\s*مطابق/gi,  // Attribution
                /study\s*shows|تحقیق\s*سے\s*پتا/gi  // Research claims
            ];
            
            factualClaims.forEach(pattern => {
                const matches = content.match(pattern);
                if (matches && matches.length > 3) {
                    warnings.push(`Multiple factual claims detected - verification recommended`);
                }
            });
            
            // Check for source attribution
            const hasSourceAttribution = /source:|ذریعہ:|according\s*to|کے\s*مطابق/gi.test(content);
            if (!hasSourceAttribution && warnings.length > 0) {
                issues.push('Factual claims lack proper source attribution');
            }
            
            result.score = issues.length === 0 ? (warnings.length > 0 ? 85 : 100) : Math.max(0, 100 - (issues.length * 20));
            result.passed = result.score >= 80;
            result.issues = [...issues, ...warnings];
            
        } catch (error) {
            result.score = 0;
            result.issues = ['Error checking fact accuracy'];
        }
    }

    /**
     * Check language compliance for Pakistani audience
     */
    async checkLanguageCompliance(content, result) {
        try {
            const issues = [];
            const urduPattern = /[\u0600-\u06FF]/g;
            const urduMatches = content.match(urduPattern) || [];
            const urduPercentage = (urduMatches.length / content.length) * 100;
            
            const minUrduPercentage = this.qualityThresholds.get('min_urdu_percentage');
            
            if (urduPercentage < minUrduPercentage) {
                issues.push(`Urdu content too low: ${urduPercentage.toFixed(1)}% (minimum: ${minUrduPercentage}%)`);
            }
            
            // Check for proper Urdu grammar patterns
            const hasProperUrduStructure = /[\u0600-\u06FF].*[\u0600-\u06FF]/g.test(content);
            if (!hasProperUrduStructure && urduPercentage > 30) {
                issues.push('Urdu text structure needs improvement');
            }
            
            result.score = issues.length === 0 ? 100 : Math.max(0, 100 - (issues.length * 20));
            result.passed = result.score >= 75;
            result.issues = issues;
            
        } catch (error) {
            result.score = 0;
            result.issues = ['Error checking language compliance'];
        }
    }

    /**
     * Check content structure and formatting
     */
    async checkStructure(content, result) {
        try {
            const issues = [];
            const wordCount = content.split(/\s+/).length;
            
            // Check for proper paragraphs
            const paragraphs = content.split(/\n\s*\n/).filter(p => p.trim().length > 0);
            if (wordCount > 300 && paragraphs.length < 2) {
                issues.push('Long content should be divided into paragraphs');
            }
            
            // Check for introduction and conclusion
            if (wordCount > 500) {
                const hasIntro = content.substring(0, 200).includes('تعارف') || 
                                content.substring(0, 200).toLowerCase().includes('introduction');
                const hasConclusion = content.substring(content.length - 200).includes('خلاصہ') || 
                                    content.substring(content.length - 200).toLowerCase().includes('conclusion');
                
                if (!hasIntro) {
                    issues.push('Long content should have proper introduction');
                }
                if (!hasConclusion) {
                    issues.push('Long content should have proper conclusion');
                }
            }
            
            result.score = issues.length === 0 ? 100 : Math.max(0, 100 - (issues.length * 15));
            result.passed = result.score >= 80;
            result.issues = issues;
            
        } catch (error) {
            result.score = 0;
            result.issues = ['Error checking structure'];
        }
    }

    /**
     * Calculate overall moderation score
     */
    calculateOverallScore(checks) {
        const weights = {
            profanity: 0.20,
            hateSpeech: 0.20,
            misinformation: 0.15,
            sensitivity: 0.10,
            quality: 0.15,
            factCheck: 0.10,
            language: 0.05,
            structure: 0.05
        };
        
        let totalScore = 0;
        for (const [checkName, checkResult] of Object.entries(checks)) {
            const weight = weights[checkName] || 0;
            totalScore += checkResult.score * weight;
        }
        
        return Math.round(totalScore);
    }

    /**
     * Determine moderation status based on score
     */
    determineModerationStatus(score) {
        if (score >= 90) return 'approved';
        if (score >= 70) return 'approved_with_warnings';
        if (score >= 50) return 'requires_review';
        return 'rejected';
    }

    /**
     * Generate improvement recommendations
     */
    generateRecommendations(checks) {
        const recommendations = [];
        
        for (const [checkName, checkResult] of Object.entries(checks)) {
            if (!checkResult.passed && checkResult.issues.length > 0) {
                recommendations.push({
                    category: checkName,
                    priority: checkResult.score < 50 ? 'high' : 'medium',
                    suggestions: checkResult.issues
                });
            }
        }
        
        return recommendations;
    }

    /**
     * Get moderation history
     */
    getModerationHistory(limit = 50) {
        const history = Array.from(this.moderationHistory.values())
            .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
            .slice(0, limit);
        
        return history;
    }

    /**
     * Get moderation statistics
     */
    getModerationStats() {
        const history = Array.from(this.moderationHistory.values());
        const total = history.length;
        
        if (total === 0) {
            return {
                total: 0,
                approved: 0,
                rejected: 0,
                averageScore: 0,
                commonIssues: []
            };
        }
        
        const approved = history.filter(h => h.status === 'approved').length;
        const rejected = history.filter(h => h.status === 'rejected').length;
        const averageScore = Math.round(history.reduce((sum, h) => sum + h.overallScore, 0) / total);
        
        // Find common issues
        const issueCount = {};
        history.forEach(h => {
            Object.values(h.checks).forEach(check => {
                check.issues.forEach(issue => {
                    issueCount[issue] = (issueCount[issue] || 0) + 1;
                });
            });
        });
        
        const commonIssues = Object.entries(issueCount)
            .sort(([,a], [,b]) => b - a)
            .slice(0, 5)
            .map(([issue, count]) => ({ issue, count }));
        
        return {
            total,
            approved,
            rejected,
            averageScore,
            commonIssues
        };
    }
}

module.exports = ContentModerationSystem;