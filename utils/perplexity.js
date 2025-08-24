const axios = require('axios');
const GeminiAI = require('./gemini');
require('dotenv').config();

class PerplexityAI {
    constructor() {
        this.apiKey = process.env.PERPLEXITY_API_KEY;
        this.baseURL = 'https://api.perplexity.ai/chat/completions';
        this.model = 'sonar';
        
        // Initialize Gemini as fallback
        this.geminiAI = null;
        if (process.env.GEMINI_API_KEY) {
            try {
                this.geminiAI = new GeminiAI(process.env.GEMINI_API_KEY);
                console.log('✅ Gemini AI initialized as fallback');
            } catch (error) {
                console.warn('⚠️  Failed to initialize Gemini AI fallback:', error.message);
            }
        } else {
            console.warn('⚠️  GEMINI_API_KEY not found - no fallback available');
        }
        
        if (!this.apiKey) {
            console.warn('⚠️  PERPLEXITY_API_KEY not found in environment variables');
        }
    }

    /**
     * Validate API key format
     * @returns {boolean} - True if API key is valid format
     */
    validateApiKey() {
        if (!this.apiKey) {
            console.warn('⚠️ Perplexity API key not configured');
            return false;
        }
        
        // Check if API key starts with expected prefix
        if (!this.apiKey.startsWith('pplx-')) {
            console.warn('⚠️ Perplexity API key format appears invalid');
            return false;
        }
        
        return true;
    }

    /**
     * Check API quota status
     * @returns {Promise<boolean>} - True if API is available
     */
    async checkApiStatus() {
        try {
            const response = await axios.post(this.baseURL, {
                model: 'sonar',
                messages: [{ role: 'user', content: 'test' }],
                max_tokens: 10
            }, {
                headers: {
                    'Authorization': `Bearer ${this.apiKey}`,
                    'Content-Type': 'application/json'
                },
                timeout: 5000
            });
            return true;
        } catch (error) {
            if (error.response?.status === 429) {
                console.warn('⚠️ Perplexity API quota exceeded');
                return false;
            }
            if (error.response?.status === 401) {
                console.warn('⚠️ Perplexity API authentication failed');
                return false;
            }
            return false;
        }
    }

    /**
     * Generate Pakistani news script using Perplexity AI with enhanced error handling
     * @param {string} message - Input message to process
     * @param {object} options - Additional options
     * @returns {Promise<string>} Generated script
     */
    async generateNewsScript(message, options = {}) {
        try {
            // Validate API key first
            if (!this.validateApiKey()) {
                throw new Error('Perplexity API key validation failed');
            }

            console.log('🤖 Generating script with Perplexity AI...');
            
            const systemPrompt = options.customPrompt || this.getDefaultSystemPrompt();
            const maxTokens = options.maxTokens || 1500;
            const temperature = options.temperature || 0.7;
            const retryAttempts = options.retryAttempts || 2;

            for (let attempt = 1; attempt <= retryAttempts; attempt++) {
                try {
                    const response = await axios.post(this.baseURL, {
                        model: this.model,
                        messages: [
                            {
                                role: 'system',
                                content: systemPrompt
                            },
                            {
                                role: 'user',
                                content: message
                            }
                        ],
                        max_tokens: maxTokens,
                        temperature: temperature
                    }, {
                        headers: {
                            'Authorization': `Bearer ${this.apiKey}`,
                            'Content-Type': 'application/json'
                        },
                        timeout: 30000 // 30 second timeout
                    });

                    const generatedScript = response.data.choices[0].message.content;
                    console.log(`✅ Successfully generated script with Perplexity AI (attempt ${attempt})`);
                    return generatedScript;

                } catch (attemptError) {
                    console.warn(`⚠️ Perplexity attempt ${attempt} failed:`, attemptError.response?.status || attemptError.message);
                    
                    // Handle specific error types
                    if (attemptError.response?.status === 429) {
                        console.log(`🔄 Rate limit hit, waiting before retry...`);
                        await new Promise(resolve => setTimeout(resolve, 2000 * attempt)); // Exponential backoff
                    } else if (attemptError.response?.status === 401) {
                        throw new Error('Perplexity API authentication failed - check API key');
                    } else if (attempt === retryAttempts) {
                        throw attemptError; // Last attempt failed
                    }
                }
            }

        } catch (error) {
            console.error('❌ Error processing with Perplexity:', error.response?.data || error.message);
            
            // Try Gemini as fallback
            if (this.geminiAI && this.geminiAI.isAvailable) {
                console.log('🔄 Trying Gemini AI as fallback...');
                try {
                    const geminiResult = await this.geminiAI.generateNewsScript(message);
                    console.log('✅ Successfully generated script with Gemini AI (fallback)');
                    return geminiResult;
                } catch (geminiError) {
                    console.error('❌ Gemini fallback also failed:', geminiError.message);
                    return this.handleError(error, geminiError);
                }
            }
            
            return this.handleError(error);
        }
    }

    /**
     * Get default system prompt for Pakistani news content
     * @returns {string} System prompt
     */
    getDefaultSystemPrompt() {
        return `You are a Pakistani news script writer for Vision Point AI Studio. Your task is to write a serious, hard-hitting, and satirical monologue script of 6–9 minutes in fluent Urdu.

The script must follow these rules strictly:

• Only one main heading should be used.
• The style should be monologue for a news anchor (anchor-style but sharp and refined).
• The language must be simple, powerful, and easy Urdu, but include difficult or heavy words with their clarification in brackets (English).
• The tone must be serious, satirical, and critical, exposing India's failures, hypocrisy, Hindutva extremism, military blunders, foreign policy disasters, and internal decay.
• Always write from Pakistan's point of view (pro-Pakistan perspective).
• Avoid flowery or poetic exaggerations—focus on clear narrative, political impact, and emotional punch.
• The script must read like Vision Point's refined journalistic style: intelligent, bold, emotionally engaging, and easy for viewers to grasp.
• No extra sections, subheadings, or hashtags—just one main heading and then the full monologue script.
• The script should directly address the viewers (e.g., "Nazeereen!", "Sochiye zara!", etc.) and build momentum.
• If quotes or editorial notes are provided, integrate them naturally into the script with commentary and analysis.
• Maintain journalistic integrity while supporting Pakistani interests.
• Keep the tone professional, authoritative, and patriotic.

Your input will always be a news report, political statement, editorial note, or headline. Based on that, you will create a full 6–9 minute Urdu monologue script exactly in Vision Point style.

Format:
**[Main Heading]**

[Full monologue script - 6-9 minutes of content]

Remember: Write as a Pakistani news anchor addressing Pakistani viewers with sharp, satirical commentary on the given topic.`;
    }

    /**
     * Handle API errors and return user-friendly messages
     * @param {Error} error - The primary error object
     * @param {Error} fallbackError - The fallback error object (optional)
     * @returns {string} User-friendly error message
     */
    handleError(error, fallbackError = null) {
        if (error.response?.status === 401) {
            return `❌ Perplexity API Error: Invalid API key. Please check your PERPLEXITY_API_KEY in .env file.`;
        } else if (error.response?.status === 429) {
            return `❌ Perplexity API Error: Rate limit exceeded. Please try again later.`;
        } else if (error.response?.status === 400) {
            return `❌ Perplexity API Error: Bad request. Please check your input message.`;
        } else if (error.code === 'ECONNABORTED') {
            return `❌ Perplexity API Error: Request timeout. Please try again.`;
        } else if (error.code === 'ENOTFOUND' || error.code === 'ECONNREFUSED') {
            return `❌ Perplexity API Error: Network connection failed. Please check your internet connection.`;
        } else {
            let errorMessage = `❌ Error processing message with Perplexity AI: ${error.message}`;
            if (fallbackError) {
                errorMessage += `\n❌ Gemini AI fallback also failed: ${fallbackError.message}`;
            } else if (!this.geminiAI) {
                errorMessage += `\n⚠️  No fallback AI service available`;
            }
            return errorMessage;
        }
    }

    /**
     * Test the Perplexity API connection with comprehensive diagnostics
     * @returns {Promise<object>} Connection status and details
     */
    async testConnection() {
        const testResult = {
            connected: false,
            apiKeyValid: false,
            quotaAvailable: false,
            responseTime: null,
            error: null
        };

        try {
            const startTime = Date.now();
            
            // Check API key format
            testResult.apiKeyValid = this.validateApiKey();
            if (!testResult.apiKeyValid) {
                testResult.error = 'Invalid API key format';
                return testResult;
            }

            // Test with minimal request
            const testScript = await this.generateNewsScript('Test connection', {
                maxTokens: 10,
                retryAttempts: 1
            });
            
            testResult.responseTime = Date.now() - startTime;
            testResult.connected = testScript && testScript.length > 0;
            testResult.quotaAvailable = true;
            
            console.log('✅ Perplexity connection test successful');
            return testResult;
            
        } catch (error) {
            testResult.error = error.message;
            testResult.responseTime = Date.now() - (testResult.responseTime || Date.now());
            
            if (error.response?.status === 429) {
                testResult.quotaAvailable = false;
            }
            
            console.error('❌ Perplexity connection test failed:', error.message);
            return testResult;
        }
    }

    /**
     * Get API status and usage information
     * @returns {object} Status information
     */
    getStatus() {
        const status = {
            perplexity: {
                apiKeyConfigured: !!this.apiKey,
                model: this.model,
                baseURL: this.baseURL,
                lastUsed: this.lastUsed || null
            }
        };
        
        if (this.geminiAI) {
            status.gemini = this.geminiAI.getStatus();
        } else {
            status.gemini = {
                service: 'Gemini AI',
                available: false,
                apiKeyConfigured: !!process.env.GEMINI_API_KEY
            };
        }
        
        return status;
    }

    /**
     * Get comprehensive API usage statistics
     * @returns {object} Usage stats
     */
    getUsageStats() {
        return {
            apiKey: this.apiKey ? `Configured (${this.apiKey.substring(0, 8)}...)` : 'Not configured',
            apiKeyValid: this.validateApiKey(),
            model: this.model,
            baseURL: this.baseURL,
            lastChecked: new Date().toISOString(),
            status: 'Ready for testing'
        };
    }

    /**
     * Get health status of Perplexity API
     * @returns {Promise<object>} Health status
     */
    async getHealthStatus() {
        const health = {
            service: 'Perplexity AI',
            status: 'unknown',
            details: {},
            timestamp: new Date().toISOString()
        };

        try {
            const connectionTest = await this.testConnection();
            
            if (connectionTest.connected) {
                health.status = 'healthy';
                health.details = {
                    responseTime: `${connectionTest.responseTime}ms`,
                    quotaAvailable: connectionTest.quotaAvailable,
                    apiKeyValid: connectionTest.apiKeyValid
                };
            } else {
                health.status = 'unhealthy';
                health.details = {
                    error: connectionTest.error,
                    apiKeyValid: connectionTest.apiKeyValid,
                    quotaAvailable: connectionTest.quotaAvailable
                };
            }
        } catch (error) {
            health.status = 'error';
            health.details = { error: error.message };
        }

        return health;
    }
}

module.exports = PerplexityAI;