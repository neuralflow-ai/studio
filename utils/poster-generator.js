const { GoogleGenerativeAI } = require('@google/generative-ai');
const PerplexityAI = require('./perplexity');
require('dotenv').config();

class PosterGenerator {
    constructor() {
        this.genAI = null;
        this.model = null;
        this.perplexityAI = new PerplexityAI();
        
        // Initialize Gemini AI with proper error handling
        if (process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.startsWith('AIza')) {
            try {
                this.genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
                this.model = this.genAI.getGenerativeModel({ model: 'gemini-pro' });
                console.log('✅ PosterGenerator: Gemini AI initialized');
            } catch (error) {
                console.error('❌ PosterGenerator: Failed to initialize Gemini AI:', error.message);
                this.genAI = null;
                this.model = null;
            }
        } else {
            console.warn('⚠️ PosterGenerator: Gemini API key not configured or invalid');
        }
    }

    // Generate poster line with 3-line description and captions
    async generatePosterContent(script, options = {}) {
        try {
            const { style = 'news', tone = 'professional', audience = 'pakistani' } = options;
            
            const prompt = this.buildPosterPrompt(script, style, tone, audience);
            
            let response;
            try {
                response = await this.perplexityAI.generateNewsScript(prompt);
            } catch (error) {
                console.log('Perplexity AI failed, using Gemini AI fallback');
                const result = await this.model.generateContent(prompt);
                response = result.response.text();
            }

            return this.parsePosterContent(response);
        } catch (error) {
            console.error('Error generating poster content:', error);
            throw error;
        }
    }

    // Generate multiple poster variations
    async generatePosterVariations(script, count = 3) {
        try {
            const variations = [];
            const styles = ['news', 'dramatic', 'analytical'];
            
            for (let i = 0; i < count; i++) {
                const style = styles[i % styles.length];
                const poster = await this.generatePosterContent(script, { style });
                poster.variation = i + 1;
                poster.style = style;
                variations.push(poster);
            }
            
            return variations;
        } catch (error) {
            console.error('Error generating poster variations:', error);
            throw error;
        }
    }

    // Generate captions for different social media platforms
    async generateSocialMediaCaptions(posterContent, platforms = ['facebook', 'twitter', 'instagram']) {
        try {
            const captions = {};
            
            for (const platform of platforms) {
                const prompt = this.buildCaptionPrompt(posterContent, platform);
                
                let response;
                try {
                    response = await this.perplexityAI.generateNewsScript(prompt);
                } catch (error) {
                    const result = await this.model.generateContent(prompt);
                    response = result.response.text();
                }
                
                captions[platform] = response.trim();
            }
            
            return captions;
        } catch (error) {
            console.error('Error generating social media captions:', error);
            throw error;
        }
    }

    // Generate hashtags for poster content
    async generateHashtags(posterContent, count = 10) {
        try {
            const prompt = `
دیے گئے پوسٹر کنٹنٹ کے لیے ${count} مؤثر hashtags تجویز کریں:

پوسٹر لائن: ${posterContent.posterLine}
تفصیل: ${posterContent.description.join(' ')}

Hashtags (اردو اور انگریزی میں):
`;
            
            let response;
            try {
                response = await this.perplexityAI.generateNewsScript(prompt);
            } catch (error) {
                const result = await this.model.generateContent(prompt);
                response = result.response.text();
            }
            
            return this.parseHashtags(response);
        } catch (error) {
            console.error('Error generating hashtags:', error);
            throw error;
        }
    }

    // Build poster generation prompt
    buildPosterPrompt(script, style, tone, audience) {
        const styleInstructions = {
            news: 'خبری انداز میں، حقائق پر مبنی',
            dramatic: 'دلکش اور جذباتی انداز میں',
            analytical: 'تجزیاتی اور گہرائی سے'
        };
        
        const toneInstructions = {
            professional: 'پیشہ ورانہ اور متوازن',
            patriotic: 'قومی جذبات کے ساتھ',
            critical: 'تنقیدی اور سوالیہ'
        };
        
        return `
دیے گئے اسکرپٹ سے ${styleInstructions[style]} ${toneInstructions[tone]} انداز میں:

1. ایک مؤثر پوسٹر لائن (ایک جملہ - زیادہ سے زیادہ 15 الفاظ)
2. تین لائن کی تفصیل (ہر لائن 10-12 الفاظ)
3. دلکش کیپشن (20-25 الفاظ)

اسکرپٹ: ${script.substring(0, 600)}...

فارمیٹ:
پوسٹر لائن: [یہاں پوسٹر لائن]
تفصیل:
- [لائن 1]
- [لائن 2]
- [لائن 3]
کیپشن: [یہاں کیپشن]

ہدایات:
- پاکستانی سامعین کے لیے موزوں
- واضح اور سادہ اردو
- جذباتی اپیل کے ساتھ
- حقائق پر مبنی
`;
    }

    // Build caption prompt for specific platform
    buildCaptionPrompt(posterContent, platform) {
        const platformSpecs = {
            facebook: 'Facebook کے لیے تفصیلی کیپشن (50-80 الفاظ)',
            twitter: 'Twitter کے لیے مختصر کیپشن (25-35 الفاظ)',
            instagram: 'Instagram کے لیے دلکش کیپشن (30-50 الفاظ)'
        };
        
        return `
دیے گئے پوسٹر کنٹنٹ سے ${platformSpecs[platform]} بنائیں:

پوسٹر لائن: ${posterContent.posterLine}
تفصیل: ${posterContent.description.join(' ')}

${platform.toUpperCase()} کیپشن:
`;
    }

    // Parse poster content from AI response
    parsePosterContent(response) {
        const lines = response.split('\n');
        let posterLine = '';
        let description = [];
        let caption = '';

        for (const line of lines) {
            if (line.includes('پوسٹر لائن:')) {
                posterLine = line.replace('پوسٹر لائن:', '').trim();
            } else if (line.includes('- ')) {
                const desc = line.replace('- ', '').trim();
                if (desc && description.length < 3) {
                    description.push(desc);
                }
            } else if (line.includes('کیپشن:')) {
                caption = line.replace('کیپشن:', '').trim();
            }
        }

        // Ensure we have exactly 3 description lines
        while (description.length < 3) {
            description.push('تفصیلی معلومات کے لیے مکمل ویڈیو دیکھیں');
        }
        
        if (description.length > 3) {
            description = description.slice(0, 3);
        }

        return {
            posterLine: posterLine || 'اہم خبر',
            description,
            caption: caption || 'مزید تفصیلات کے لیے ویڈیو دیکھیں',
            formatted: `${posterLine}\n\n${description.join('\n')}\n\n${caption}`,
            generatedAt: new Date().toISOString()
        };
    }

    // Parse hashtags from AI response
    parseHashtags(response) {
        const lines = response.split('\n');
        const hashtags = [];
        
        for (const line of lines) {
            const matches = line.match(/#[\w\u0600-\u06FF]+/g);
            if (matches) {
                hashtags.push(...matches);
            }
        }
        
        // Remove duplicates and limit to reasonable number
        return [...new Set(hashtags)].slice(0, 15);
    }

    // Generate poster package (complete graphics package)
    async generatePosterPackage(script, options = {}) {
        try {
            const { includeVariations = true, includeSocialMedia = true, includeHashtags = true } = options;
            
            const posterPackage = {
                id: Date.now().toString(),
                script: {
                    id: script.id || Date.now().toString(),
                    title: script.title || 'Untitled',
                    content: script.content || script
                },
                generatedAt: new Date().toISOString()
            };
            
            // Generate main poster content
            posterPackage.mainPoster = await this.generatePosterContent(script.content || script);
            
            // Generate variations if requested
            if (includeVariations) {
                posterPackage.variations = await this.generatePosterVariations(script.content || script, 2);
            }
            
            // Generate social media captions if requested
            if (includeSocialMedia) {
                posterPackage.socialMediaCaptions = await this.generateSocialMediaCaptions(posterPackage.mainPoster);
            }
            
            // Generate hashtags if requested
            if (includeHashtags) {
                posterPackage.hashtags = await this.generateHashtags(posterPackage.mainPoster);
            }
            
            return posterPackage;
        } catch (error) {
            console.error('Error generating poster package:', error);
            throw error;
        }
    }
}

module.exports = PosterGenerator;