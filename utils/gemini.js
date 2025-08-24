const { GoogleGenerativeAI } = require('@google/generative-ai');
const Boom = require('@hapi/boom');

class GeminiAI {
    constructor(apiKey) {
        this.apiKey = apiKey;
        this.genAI = null;
        this.model = null;
        this.isInitialized = false;
        this.isAvailable = false;
        
        if (this.validateApiKey()) {
            try {
                this.genAI = new GoogleGenerativeAI(apiKey);
                this.model = this.genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });
                this.isInitialized = true;
                this.isAvailable = true;
                console.log('✅ Gemini AI initialized successfully');
            } catch (error) {
                console.error('❌ Failed to initialize Gemini AI:', error.message);
                this.isInitialized = false;
                this.isAvailable = false;
            }
        } else {
            console.log('⚠️ Gemini AI not initialized due to invalid API key');
            this.isInitialized = false;
            this.isAvailable = false;
        }
    }

    /**
     * Validate API key format
     * @returns {boolean} - True if API key is valid format
     */
    validateApiKey() {
        if (!this.apiKey) {
            console.warn('⚠️ Gemini API key not configured');
            return false;
        }
        
        // Check for placeholder values
        if (this.apiKey === 'YOUR_GEMINI_API_KEY_HERE' || this.apiKey.includes('YOUR_') || this.apiKey.includes('_HERE')) {
            console.warn('⚠️ Gemini API key is set to placeholder value');
            return false;
        }
        
        // Check if API key starts with expected prefix
        if (!this.apiKey.startsWith('AIza')) {
            console.warn('⚠️ Gemini API key format appears invalid');
            return false;
        }
        
        return true;
    }

    /**
     * Generate news script using Gemini AI with enhanced error handling
     * @param {string} message - The input message/topic
     * @param {object} options - Additional options
     * @returns {Promise<string>} - Generated news script
     */
    async generateNewsScript(message, options = {}) {
        try {
            if (!this.isInitialized) {
                throw new Error('Gemini AI not properly initialized');
            }

            if (!this.isAvailable) {
                throw new Error('Gemini AI service is currently unavailable');
            }

            console.log('🤖 Generating script with Gemini AI (fallback)...');
            
            const retryAttempts = options.retryAttempts || 2;
            const maxTokens = options.maxTokens || 2000;
            
            const systemPrompt = options.customPrompt || this.getDefaultSystemPrompt();
            
            const fullPrompt = `${systemPrompt}\n\nTopic/Content to analyze: ${message}\n\nGenerate the script now:`;
            
            for (let attempt = 1; attempt <= retryAttempts; attempt++) {
                try {
                    const result = await this.model.generateContent({
                        contents: [{
                            role: 'user',
                            parts: [{ text: fullPrompt }]
                        }],
                        generationConfig: {
                            maxOutputTokens: maxTokens,
                            temperature: 0.7,
                            topP: 0.8,
                            topK: 40
                        }
                    });

                    const response = await result.response;
                    const generatedScript = response.text();
                    
                    if (!generatedScript || generatedScript.trim().length === 0) {
                        throw new Error('Empty response from Gemini AI');
                    }

                    console.log(`✅ Script generated successfully with Gemini AI (attempt ${attempt})`);
                    return generatedScript.trim();
                    
                } catch (attemptError) {
                    console.warn(`⚠️ Gemini attempt ${attempt} failed:`, attemptError.message);
                    
                    // Handle specific error types
                    if (attemptError.message.includes('quota') || attemptError.message.includes('429')) {
                        console.log(`🔄 Quota limit hit, waiting before retry...`);
                        await new Promise(resolve => setTimeout(resolve, 3000 * attempt)); // Exponential backoff
                    } else if (attemptError.message.includes('API key')) {
                        throw new Error('Gemini API authentication failed - check API key');
                    } else if (attempt === retryAttempts) {
                        throw attemptError; // Last attempt failed
                    }
                }
            }

        } catch (error) {
            console.error('❌ Error generating script with Gemini:', error.message);
            
            // Enhanced error reporting
            const errorDetails = {
                service: 'Gemini AI',
                message: error.message,
                timestamp: new Date().toISOString(),
                isInitialized: this.isInitialized,
                isAvailable: this.isAvailable
            };
            
            console.error('📊 Gemini Error Details:', errorDetails);
            
            // Handle specific Gemini errors
            if (error.message?.includes('API_KEY_INVALID')) {
                this.isAvailable = false;
                throw Boom.unauthorized('Invalid Gemini API key');
            }
            
            if (error.message?.includes('QUOTA_EXCEEDED')) {
                throw Boom.tooManyRequests('Gemini API quota exceeded');
            }
            
            if (error.message?.includes('SAFETY')) {
                throw Boom.badRequest('Content blocked by Gemini safety filters');
            }
            
            // Network or timeout errors
            if (error.code === 'ECONNRESET' || error.code === 'ETIMEDOUT') {
                throw Boom.gatewayTimeout('Gemini API connection timeout');
            }
            
            // Generic error
            throw Boom.badImplementation(`Gemini AI error: ${error.message}`);
        }
    }

    /**
     * Get default system prompt for Pakistani news script generation
     * @returns {string} System prompt
     */
    getDefaultSystemPrompt() {
        return `Your task is to write a serious, hard-hitting, and satirical monologue script of 6–9 minutes in fluent Urdu for Vision Point AI Studio.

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
     * Test the Gemini API connection
     * @returns {Promise<boolean>} - True if connection is successful
     */
    async testConnection() {
        try {
            if (!this.isInitialized || !this.model) {
                console.warn('Gemini AI not properly initialized for connection test');
                return false;
            }
            
            const result = await this.model.generateContent('Test message');
            const response = await result.response;
            const text = response.text();
            return text && text.length > 0;
        } catch (error) {
            console.error('Gemini connection test failed:', error);
            this.isAvailable = false;
            return false;
        }
    }

    /**
     * Get the current status of Gemini AI service
     * @returns {Object} - Status information
     */
    getStatus() {
        return {
            service: 'Gemini AI',
            available: this.isAvailable,
            model: 'gemini-1.5-flash',
            apiKeyConfigured: !!this.apiKey
        };
    }
}

module.exports = GeminiAI;