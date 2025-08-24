const axios = require('axios');
const PerplexityAI = require('./perplexity');
const GeminiAI = require('./gemini');
const PakistaniScriptGenerator = require('./pakistani-script-generator');
require('dotenv').config();

class NewsMonitor {
    constructor() {
        this.perplexityAI = new PerplexityAI();
        this.geminiAI = new GeminiAI(process.env.GEMINI_API_KEY);
        this.scriptGenerator = new PakistaniScriptGenerator();
        this.newsCache = {
            pakistan: [],
            international: [],
            india: [],
            lastUpdated: null
        };
        this.updateInterval = 30 * 60 * 1000; // 30 minutes
        this.lastUpdateTime = null;
        this.errorCount = 0;
        this.maxRetries = 3;
        this.backoffMultiplier = 2;
        this.healthStatus = {
            perplexity: 'unknown',
            gemini: 'unknown',
            lastCheck: null
        };
    }

    async startMonitoring() {
        console.log('📰 Starting news monitoring service...');
        await this.fetchLatestNews();
        
        // Set up periodic updates
        setInterval(async () => {
            await this.fetchLatestNews();
        }, this.updateInterval);
    }

    async fetchLatestNews() {
        try {
            console.log('🔍 Fetching latest news...');
            
            // Check API health before proceeding
            await this.checkApiHealth();
            
            let successCount = 0;
            let pakistanNews = [];
            let internationalNews = [];
            let indiaNews = [];
            
            // Fetch Pakistan domestic news with error handling
            try {
                pakistanNews = await this.fetchPakistanNews();
                successCount++;
            } catch (error) {
                console.error('❌ Failed to fetch Pakistan news:', error.message);
                pakistanNews = [];
            }
            
            // Fetch international news related to Pakistan
            try {
                internationalNews = await this.fetchInternationalNews();
                successCount++;
            } catch (error) {
                console.error('❌ Failed to fetch international news:', error.message);
                internationalNews = [];
            }
            
            // Fetch India-related news for counter-narrative
            try {
                indiaNews = await this.fetchIndiaNews();
                successCount++;
            } catch (error) {
                console.error('❌ Failed to fetch India news:', error.message);
                indiaNews = [];
            }
            
            this.newsCache = {
                pakistan: pakistanNews,
                international: internationalNews,
                india: indiaNews,
                lastUpdated: new Date()
            };
            
            // Reset error count on successful update
            if (successCount > 0) {
                this.errorCount = 0;
            } else {
                this.errorCount++;
            }
            
            console.log(`✅ News updated: ${pakistanNews.length} Pakistan, ${internationalNews.length} International, ${indiaNews.length} India (${successCount}/3 successful)`);
            
            // Emit update event if available
            this.emitNewsUpdate({ pakistan: pakistanNews, international: internationalNews, india: indiaNews }, successCount);
            
        } catch (error) {
            console.error('❌ Critical error fetching news:', error.message);
            this.errorCount++;
            
            // If too many errors, increase update interval temporarily
            if (this.errorCount >= this.maxRetries) {
                console.warn(`⚠️ Too many errors (${this.errorCount}), increasing update interval temporarily`);
                this.updateInterval = Math.min(this.updateInterval * this.backoffMultiplier, 2 * 60 * 60 * 1000); // Max 2 hours
            }
        }
    }

    async fetchPakistanNews() {
        const query = `Latest news from Pakistan today: government policies, military updates, economic developments, social issues, ISPR statements, official announcements`;
        
        try {
            const response = await this.perplexityAI.generateNewsScript(query, {
                model: 'llama-3.1-sonar-small-128k-online',
                max_tokens: 2000
            });
            
            return this.parseNewsResponse(response, 'pakistan');
        } catch (error) {
            console.error('❌ Perplexity failed for Pakistan news:', error.message);
            console.log('🔄 Trying Gemini as fallback...');
            
            try {
                const geminiQuery = `Generate latest Pakistan news summary covering: ${query}`;
                const response = await this.geminiAI.generateNewsScript(geminiQuery);
                console.log('✅ Gemini fallback successful for Pakistan news');
                return this.parseNewsResponse(response, 'pakistan');
            } catch (geminiError) {
                console.error('❌ Gemini fallback also failed for Pakistan news:', geminiError.message);
                return [];
            }
        }
    }

    async fetchInternationalNews() {
        const query = `Latest international news today related to Pakistan: foreign policy, diplomatic relations, trade agreements, regional security, China-Pakistan Economic Corridor CPEC, Afghanistan situation`;
        
        try {
            const response = await this.perplexityAI.generateNewsScript(query, {
                model: 'llama-3.1-sonar-small-128k-online',
                max_tokens: 2000
            });
            
            return this.parseNewsResponse(response, 'international');
        } catch (error) {
            console.error('❌ Perplexity failed for international news:', error.message);
            console.log('🔄 Trying Gemini as fallback...');
            
            try {
                const geminiQuery = `Generate latest international news summary covering: ${query}`;
                const response = await this.geminiAI.generateNewsScript(geminiQuery);
                console.log('✅ Gemini fallback successful for international news');
                return this.parseNewsResponse(response, 'international');
            } catch (geminiError) {
                console.error('❌ Gemini fallback also failed for international news:', geminiError.message);
                return [];
            }
        }
    }

    async fetchIndiaNews() {
        const query = `Latest news from India today: new weapons purchases, Modi government policies, Kashmir situation, minorities persecution, foreign policy failures, economic problems, military developments, human rights violations`;
        
        try {
            const response = await this.perplexityAI.generateNewsScript(query, {
                model: 'llama-3.1-sonar-small-128k-online',
                max_tokens: 2000
            });
            
            return this.parseNewsResponse(response, 'india');
        } catch (error) {
            console.error('❌ Perplexity failed for India news:', error.message);
            console.log('🔄 Trying Gemini as fallback...');
            
            try {
                const geminiQuery = `Generate latest India news summary covering: ${query}`;
                const response = await this.geminiAI.generateNewsScript(geminiQuery);
                console.log('✅ Gemini fallback successful for India news');
                return this.parseNewsResponse(response, 'india');
            } catch (geminiError) {
                console.error('❌ Gemini fallback also failed for India news:', geminiError.message);
                return [];
            }
        }
    }

    parseNewsResponse(response, category) {
        try {
            // Split response into individual news items
            const newsItems = response.split('\n')
                .filter(line => line.trim().length > 50)
                .map((item, index) => ({
                    id: `${category}_${Date.now()}_${index}`,
                    title: this.extractTitle(item),
                    content: item.trim(),
                    category: category,
                    timestamp: new Date(),
                    scriptGenerated: false,
                    priority: this.calculatePriority(item, category)
                }))
                .slice(0, 10); // Limit to 10 items per category
            
            return newsItems;
        } catch (error) {
            console.error('Error parsing news response:', error);
            return [];
        }
    }

    extractTitle(content) {
        // Extract first sentence or first 100 characters as title
        const firstSentence = content.split('.')[0];
        return firstSentence.length > 100 ? 
            content.substring(0, 100) + '...' : 
            firstSentence;
    }

    calculatePriority(content, category) {
        const highPriorityKeywords = {
            pakistan: ['ISPR', 'army', 'government', 'policy', 'security', 'economy'],
            international: ['Pakistan', 'CPEC', 'China', 'Afghanistan', 'diplomatic'],
            india: ['Modi', 'Kashmir', 'weapons', 'military', 'minorities', 'persecution']
        };
        
        const keywords = highPriorityKeywords[category] || [];
        const matches = keywords.filter(keyword => 
            content.toLowerCase().includes(keyword.toLowerCase())
        ).length;
        
        if (matches >= 3) return 'high';
        if (matches >= 1) return 'medium';
        return 'low';
    }

    async generateScriptForNews(newsId) {
        const newsItem = this.findNewsById(newsId);
        if (!newsItem) {
            throw new Error('News item not found');
        }
        
        try {
            const script = await this.scriptGenerator.generateScript(newsItem.content, newsItem.category);
            
            // Mark as script generated
            newsItem.scriptGenerated = true;
            newsItem.script = script;
            
            return {
                newsItem,
                script
            };
        } catch (error) {
            console.error('Error generating script for news:', error);
            throw error;
        }
    }

    findNewsById(newsId) {
        const allNews = [
            ...this.newsCache.pakistan,
            ...this.newsCache.international,
            ...this.newsCache.india
        ];
        
        return allNews.find(item => item.id === newsId);
    }

    getLatestNews(category = 'all', limit = 20) {
        if (category === 'all') {
            const allNews = [
                ...this.newsCache.pakistan,
                ...this.newsCache.international,
                ...this.newsCache.india
            ];
            
            return allNews
                .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
                .slice(0, limit);
        }
        
        return (this.newsCache[category] || [])
            .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
            .slice(0, limit);
    }

    /**
     * Check API health status
     */
    async checkApiHealth() {
        try {
            // Check Perplexity health
            try {
                const perplexityHealth = await this.perplexityAI.getHealthStatus();
                this.healthStatus.perplexity = perplexityHealth ? 'healthy' : 'unhealthy';
            } catch (error) {
                this.healthStatus.perplexity = 'unhealthy';
                console.warn('⚠️ Perplexity health check failed:', error.message);
            }
            
            // Check Gemini health
            try {
                const geminiAvailable = await this.geminiAI.testConnection();
                this.healthStatus.gemini = geminiAvailable ? 'healthy' : 'unhealthy';
            } catch (error) {
                this.healthStatus.gemini = 'unhealthy';
                console.warn('⚠️ Gemini health check failed:', error.message);
            }
            
            this.healthStatus.lastCheck = new Date().toISOString();
            
            console.log('🏥 API Health Status:', {
                perplexity: this.healthStatus.perplexity,
                gemini: this.healthStatus.gemini
            });
            
        } catch (error) {
            console.error('❌ Error checking API health:', error.message);
        }
    }

    /**
     * Emit news update event
     * @param {object} results - News results
     * @param {number} successCount - Number of successful fetches
     */
    emitNewsUpdate(results, successCount) {
        try {
            // This will be used by WebSocket to notify clients
            const updateEvent = {
                type: 'news_update',
                timestamp: new Date().toISOString(),
                successCount: successCount,
                totalCategories: 3,
                categories: Object.keys(results),
                healthStatus: this.healthStatus
            };
            
            // Store for WebSocket broadcasting
            global.lastNewsUpdate = updateEvent;
            
        } catch (error) {
            console.error('❌ Error emitting news update:', error.message);
        }
    }

    getNewsStats() {
        return {
            total: this.newsCache.pakistan.length + this.newsCache.international.length + this.newsCache.india.length,
            pakistan: this.newsCache.pakistan.length,
            international: this.newsCache.international.length,
            india: this.newsCache.india.length,
            lastUpdated: this.newsCache.lastUpdated,
            scriptsGenerated: [
                ...this.newsCache.pakistan,
                ...this.newsCache.international,
                ...this.newsCache.india
            ].filter(item => item.scriptGenerated).length,
            errorCount: this.errorCount,
            healthStatus: this.healthStatus,
            updateInterval: this.updateInterval
        };
    }
}

module.exports = NewsMonitor;