const logger = require('./logger');
const fs = require('fs');
const path = require('path');

/**
 * Advanced Content Generation System
 * Provides high-level content generation capabilities with AI orchestration
 */
class AdvancedContentGenerator {
    constructor(aiOrchestrator = null) {
        this.logger = logger;
        this.aiOrchestrator = aiOrchestrator;
        this.contentCache = new Map();
        this.setupContentTemplates();
        this.setupQualityFilters();
    }
    
    /**
     * Set the AI orchestrator instance
     */
    setAIOrchestrator(aiOrchestrator) {
        this.aiOrchestrator = aiOrchestrator;
    }

    /**
     * Setup content templates for different types
     */
    setupContentTemplates() {
        this.templates = {
            'breaking-news': {
                structure: ['headline', 'lead', 'body', 'conclusion'],
                tone: 'urgent',
                length: 'medium',
                style: 'journalistic'
            },
            'analysis': {
                structure: ['introduction', 'background', 'analysis', 'implications', 'conclusion'],
                tone: 'analytical',
                length: 'long',
                style: 'editorial'
            },
            'feature-story': {
                structure: ['hook', 'background', 'narrative', 'quotes', 'conclusion'],
                tone: 'engaging',
                length: 'long',
                style: 'narrative'
            },
            'social-media': {
                structure: ['hook', 'key-point', 'call-to-action'],
                tone: 'engaging',
                length: 'short',
                style: 'conversational'
            }
        };
    }

    /**
     * Setup quality filters and validation
     */
    setupQualityFilters() {
        this.qualityMetrics = {
            minLength: 100,
            maxLength: 5000,
            requiredElements: ['headline', 'content'],
            bannedWords: ['inappropriate', 'offensive'],
            languageRequirements: {
                urdu: {
                    minUrduPercentage: 70,
                    allowedEnglishTerms: ['AI', 'Pakistan', 'India', 'WhatsApp']
                }
            }
        };
    }

    /**
     * Generate comprehensive news content package
     * @param {object} input - Input parameters
     * @param {string} input.topic - Main topic or news item
     * @param {string} input.type - Content type (breaking-news, analysis, feature-story)
     * @param {object} options - Generation options
     * @returns {Promise<object>} Complete content package
     */
    async generateNewsPackage(input, options = {}) {
        const startTime = Date.now();
        const packageId = `pkg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
        
        this.logger.log(`📦 Generating news package [${packageId}] - Topic: ${input.topic}`);
        
        try {
            const {
                topic,
                type = 'breaking-news',
                language = 'urdu',
                audience = 'pakistani',
                urgency = 'normal',
                includeVisuals = true,
                includeSocialMedia = true
            } = input;
            
            const template = this.templates[type] || this.templates['breaking-news'];
            
            // Generate main script
            if (!this.aiOrchestrator) {
                throw new Error('AI Orchestrator not initialized');
            }
            
            const scriptResult = await this.aiOrchestrator.generateContent(
                'news-script',
                topic,
                {
                    template,
                    language,
                    audience,
                    urgency,
                    ...options
                }
            );
            
            if (!scriptResult.success) {
                throw new Error(`Script generation failed: ${scriptResult.error}`);
            }
            
            const mainScript = scriptResult.content;
            
            // Generate additional content components
            const contentPackage = {
                id: packageId,
                topic,
                type,
                mainScript,
                metadata: {
                    generatedAt: new Date().toISOString(),
                    language,
                    audience,
                    template: template,
                    serviceUsed: scriptResult.metadata.serviceUsed
                }
            };
            
            // Generate poster content if requested
            if (includeVisuals) {
                this.logger.log(`🎨 Generating visual content for [${packageId}]`);
                
                if (!this.aiOrchestrator) {
                    this.logger.logError('AI Orchestrator not available for poster generation');
                } else {
                    const posterResult = await this.aiOrchestrator.generateContent(
                        'poster-content',
                        mainScript,
                        {
                            style: type,
                            audience,
                            language
                        }
                    );
                    
                    if (posterResult.success) {
                        contentPackage.posterContent = posterResult.content;
                    } else {
                        this.logger.logError('Poster generation failed', new Error(posterResult.error));
                    }
                }
                

            }
            
            // Generate social media variants if requested
            if (includeSocialMedia) {
                this.logger.log(`📱 Generating social media content for [${packageId}]`);
                
                const socialMediaVariants = await this.generateSocialMediaVariants(
                    mainScript,
                    { language, audience, topic }
                );
                
                contentPackage.socialMedia = socialMediaVariants;
            }
            
            // Generate research insights
            this.logger.log(`🔍 Generating research insights for [${packageId}]`);
            
            if (!this.aiOrchestrator) {
                this.logger.logError('AI Orchestrator not available for research generation');
            } else {
                const researchResult = await this.aiOrchestrator.generateContent(
                    'research',
                    topic,
                    {
                        depth: 'comprehensive',
                    focus: 'pakistani-perspective'
                }
            );
            
            if (researchResult.success) {
                contentPackage.researchInsights = researchResult.content;
            }
            }
            
            // Quality validation
            const qualityScore = this.validateContentQuality(contentPackage);
            contentPackage.qualityScore = qualityScore;
            
            // Cache the result
            this.cacheContent(packageId, contentPackage);
            
            const totalTime = Date.now() - startTime;
            this.logger.log(`✅ News package generated [${packageId}] in ${totalTime}ms - Quality: ${qualityScore.overall}%`);
            
            return {
                success: true,
                package: contentPackage,
                processingTime: totalTime
            };
            
        } catch (error) {
            this.logger.logError(`❌ News package generation failed [${packageId}]`, error);
            
            return {
                success: false,
                error: error.message,
                packageId
            };
        }
    }

    /**
     * Generate social media variants
     */
    async generateSocialMediaVariants(mainScript, options = {}) {
        const variants = {};
        
        const platforms = [
            {
                name: 'twitter',
                maxLength: 280,
                style: 'concise',
                hashtags: true
            },
            {
                name: 'facebook',
                maxLength: 500,
                style: 'engaging',
                hashtags: false
            },
            {
                name: 'instagram',
                maxLength: 300,
                style: 'visual-focused',
                hashtags: true
            },
            {
                name: 'whatsapp',
                maxLength: 400,
                style: 'conversational',
                hashtags: false
            }
        ];
        
        for (const platform of platforms) {
            try {
                const prompt = this.buildSocialMediaPrompt(mainScript, platform, options);
                
                if (!this.aiOrchestrator) {
                    this.logger.logError('AI Orchestrator not available for social media generation');
                    continue;
                }
                
                const result = await this.aiOrchestrator.generateContent(
                    'news-script',
                    prompt,
                    {
                        maxTokens: 200,
                        temperature: 0.8
                    }
                );
                
                if (result.success) {
                    variants[platform.name] = {
                        content: result.content,
                        platform: platform.name,
                        metadata: {
                            maxLength: platform.maxLength,
                            style: platform.style,
                            generatedAt: new Date().toISOString()
                        }
                    };
                }
                
            } catch (error) {
                this.logger.logError(`Failed to generate ${platform.name} variant`, error);
            }
        }
        
        return variants;
    }

    /**
     * Build social media specific prompt
     */
    buildSocialMediaPrompt(mainScript, platform, options) {
        const { language = 'urdu', audience = 'pakistani', topic } = options;
        
        return `
Create a ${platform.style} social media post for ${platform.name} based on this news script:

${mainScript.substring(0, 500)}...

Requirements:
- Maximum ${platform.maxLength} characters
- Language: ${language}
- Audience: ${audience}
- Style: ${platform.style}
- ${platform.hashtags ? 'Include relevant hashtags' : 'No hashtags needed'}
- Maintain the core message and Pakistani perspective
- Make it engaging and shareable

Generate the social media post now:
`;
    }

    /**
     * Process video content with enhanced AI analysis
     */
    async processVideoContent(videoData, options = {}) {
        this.logger.log(`🎥 Processing video content: ${videoData.title}`);
        
        try {
            if (!this.aiOrchestrator) {
                throw new Error('AI Orchestrator not initialized');
            }
            
            const result = await this.aiOrchestrator.generateContent(
                'video-processing',
                videoData,
                options
            );
            
            if (result.success) {
                // Enhance with additional analysis
                const enhancedContent = await this.enhanceVideoAnalysis(result.content, videoData);
                
                return {
                    success: true,
                    content: enhancedContent,
                    metadata: result.metadata
                };
            }
            
            return result;
            
        } catch (error) {
            this.logger.logError('Video processing failed', error);
            return {
                success: false,
                error: error.message
            };
        }
    }

    /**
     * Enhance video analysis with additional insights
     */
    async enhanceVideoAnalysis(videoContent, originalData) {
        try {
            // Generate additional insights
            const insightsPrompt = `
Analyze this video content and provide additional insights:

Title: ${originalData.title}
Content: ${JSON.stringify(videoContent, null, 2)}

Provide:
1. Key themes and messages
2. Potential controversy or sensitive topics
3. Pakistani audience relevance
4. Suggested editorial angle
5. Fact-checking requirements

Format as structured analysis:
`;
            
            if (!this.aiOrchestrator) {
                this.logger.logError('AI Orchestrator not available for video enhancement');
                return videoContent;
            }
            
            const insightsResult = await this.aiOrchestrator.generateContent(
                'research',
                insightsPrompt
            );
            
            if (insightsResult.success) {
                videoContent.additionalInsights = insightsResult.content;
            }
            
            return videoContent;
            
        } catch (error) {
            this.logger.logError('Video enhancement failed', error);
            return videoContent;
        }
    }

    /**
     * Validate content quality
     */
    validateContentQuality(content) {
        const scores = {
            length: 0,
            structure: 0,
            language: 0,
            relevance: 0
        };
        
        // Length validation
        const contentLength = content.mainScript?.length || 0;
        if (contentLength >= this.qualityMetrics.minLength && contentLength <= this.qualityMetrics.maxLength) {
            scores.length = 100;
        } else {
            scores.length = Math.max(0, 100 - Math.abs(contentLength - 1000) / 10);
        }
        
        // Structure validation
        const hasHeadline = content.mainScript?.includes('**') || content.mainScript?.includes('#');
        const hasContent = contentLength > 200;
        scores.structure = (hasHeadline ? 50 : 0) + (hasContent ? 50 : 0);
        
        // Language validation (basic)
        const urduPattern = /[\u0600-\u06FF]/g;
        const urduMatches = content.mainScript?.match(urduPattern) || [];
        const urduPercentage = (urduMatches.length / contentLength) * 100;
        scores.language = Math.min(100, urduPercentage * 2);
        
        // Relevance (basic check)
        const pakistanMentions = (content.mainScript?.toLowerCase().match(/pakistan|پاکستان/g) || []).length;
        scores.relevance = Math.min(100, pakistanMentions * 25);
        
        const overall = Math.round((scores.length + scores.structure + scores.language + scores.relevance) / 4);
        
        return {
            overall,
            breakdown: scores,
            recommendations: this.generateQualityRecommendations(scores)
        };
    }

    /**
     * Generate quality improvement recommendations
     */
    generateQualityRecommendations(scores) {
        const recommendations = [];
        
        if (scores.length < 80) {
            recommendations.push('Consider adjusting content length for better engagement');
        }
        
        if (scores.structure < 80) {
            recommendations.push('Improve content structure with clear headlines and sections');
        }
        
        if (scores.language < 80) {
            recommendations.push('Increase Urdu content ratio for target audience');
        }
        
        if (scores.relevance < 80) {
            recommendations.push('Add more Pakistan-specific context and references');
        }
        
        return recommendations;
    }

    /**
     * Cache content for performance
     */
    cacheContent(id, content) {
        this.contentCache.set(id, {
            content,
            timestamp: Date.now()
        });
        
        // Cleanup old cache entries (keep last 100)
        if (this.contentCache.size > 100) {
            const oldestKey = this.contentCache.keys().next().value;
            this.contentCache.delete(oldestKey);
        }
    }

    /**
     * Get cached content
     */
    getCachedContent(id) {
        const cached = this.contentCache.get(id);
        if (cached && (Date.now() - cached.timestamp) < 3600000) { // 1 hour
            return cached.content;
        }
        return null;
    }

    /**
     * Get comprehensive status
     */
    getStatus() {
        return {
            contentGenerator: {
                status: 'active',
                cacheSize: this.contentCache.size,
                templates: Object.keys(this.templates),
                qualityMetrics: this.qualityMetrics
            },
            aiOrchestrator: this.aiOrchestrator ? this.aiOrchestrator.getStatus() : { status: 'not_initialized' }
        };
    }

    /**
     * Cleanup resources
     */
    cleanup() {
        this.contentCache.clear();
        if (this.aiOrchestrator) {
            this.aiOrchestrator.cleanup();
        }
        this.logger.log('🧹 Advanced Content Generator cleanup completed');
    }
}

module.exports = AdvancedContentGenerator;