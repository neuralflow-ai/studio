const { GoogleGenerativeAI } = require('@google/generative-ai');
const PerplexityAI = require('./perplexity');
require('dotenv').config();

class PakistaniScriptGenerator {
    constructor() {
        this.perplexityAI = new PerplexityAI();
        this.genAI = null;
        this.model = null;
        
        // Initialize Gemini AI with proper error handling
        if (process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.startsWith('AIza')) {
            try {
                this.genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
                this.model = this.genAI.getGenerativeModel({ model: 'gemini-pro' });
                console.log('✅ PakistaniScriptGenerator: Gemini AI initialized');
            } catch (error) {
                console.error('❌ PakistaniScriptGenerator: Failed to initialize Gemini AI:', error.message);
                this.genAI = null;
                this.model = null;
            }
        } else {
            console.warn('⚠️ PakistaniScriptGenerator: Gemini API key not configured or invalid');
        }
    }

    // Generate 9-minute monologue script based on Pakistani official POV
    async generateMonologueScript(content, topic = 'general') {
        try {
            const prompt = this.buildPakistaniPOVPrompt(content, topic);
            
            // Try Perplexity first, fallback to Gemini
            let response;
            try {
                response = await this.perplexityAI.generateNewsScript(prompt);
            } catch (error) {
                console.log('Perplexity failed, using Gemini:', error.message);
                const result = await this.model.generateContent(prompt);
                response = result.response.text();
            }

            return this.formatScript(response);
        } catch (error) {
            console.error('Error generating Pakistani script:', error);
            throw error;
        }
    }

    // Build prompt for Pakistani official narrative
    buildPakistaniPOVPrompt(content, topic) {
        const basePrompt = `
آپ پاکستان کے سرکاری نیوز چینل کے لیے اردو میں 9 منٹ کا مونولاگ اسکرپٹ لکھ رہے ہیں۔

محتویات: ${content}

ہدایات:
1. صرف ایک مرکزی ہیڈنگ استعمال کریں
2. پاکستان کی سرکاری پالیسی اور فوج کے نقطہ نظر کے مطابق
3. پاکستان کی سرکاری بیانیہ سازی کے مطابق
4. 9 منٹ کا مکمل مونولاگ (تقریباً 1350-1400 الفاظ)
5. اردو میں لکھیں
6. پیشہ ورانہ اور معلوماتی انداز

`;

        // Add specific prompts based on topic
        switch (topic) {
            case 'india-related':
                return basePrompt + `
خاص توجہ:
- بھارتی پالیسیوں کی ناکامیوں پر روشنی ڈالیں
- مودی کی فاشزم پر تبصرہ
- مقبوضہ کشمیر کی صورتحال
- بھارت میں اقلیتوں کے حقوق
- بھارتی خارجہ پالیسی کی ناکامیاں
- پاکستان کے حق میں دلائل پیش کریں`;
            
            case 'international':
                return basePrompt + `
خاص توجہ:
- پاکستان کے بین الاقوامی تعلقات
- پاکستان کے مفادات کے مطابق تجزیہ
- علاقائی اور عالمی سیاست میں پاکستان کا کردار`;
            
            case 'domestic':
                return basePrompt + `
خاص توجہ:
- پاکستان کی اندرونی ترقی
- حکومتی پالیسیوں کی کامیابیاں
- قومی مفادات کا تحفظ
- عوامی بہبود کے اقدامات`;
            
            default:
                return basePrompt + `
عمومی ہدایات:
- متوازن اور معلوماتی انداز
- پاکستان کے قومی مفادات کو مدنظر رکھیں
- حقائق پر مبنی تجزیہ`;
        }
    }

    // Generate poster line with 3-line description
    async generatePosterContent(script) {
        try {
            const prompt = `
دیے گئے اسکرپٹ سے:
1. ایک مؤثر پوسٹر لائن (ایک جملہ)
2. تین لائن کی تفصیل
3. کیپشن

اسکرپٹ: ${script.substring(0, 500)}...

فارمیٹ:
پوسٹر لائن: [یہاں پوسٹر لائن]
تفصیل:
- [لائن 1]
- [لائن 2] 
- [لائن 3]
کیپشن: [یہاں کیپشن]
`;

            let response;
            try {
                response = await this.perplexityAI.generateNewsScript(prompt);
            } catch (error) {
                const result = await this.model.generateContent(prompt);
                response = result.response.text();
            }

            return this.parsePosterContent(response);
        } catch (error) {
            console.error('Error generating poster content:', error);
            throw error;
        }
    }

    // Generate thumbnail lines for editors
    async generateThumbnailLines(script) {
        try {
            const prompt = `
دیے گئے اسکرپٹ کے لیے thumbnail کے لیے مؤثر لائنز تجویز کریں:

اسکرپٹ: ${script.substring(0, 300)}...

تھمبنیل لائنز (3-4 مختصر اور دلکش لائنز):
`;

            let response;
            try {
                response = await this.perplexityAI.generateNewsScript(prompt);
            } catch (error) {
                const result = await this.model.generateContent(prompt);
                response = result.response.text();
            }

            return response.trim();
        } catch (error) {
            console.error('Error generating thumbnail lines:', error);
            throw error;
        }
    }

    // Format script with proper structure
    formatScript(rawScript) {
        const lines = rawScript.split('\n').filter(line => line.trim());
        let formattedScript = '';
        let heading = '';
        let content = '';

        // Extract heading and content
        for (let i = 0; i < lines.length; i++) {
            const line = lines[i].trim();
            if (i === 0 || line.includes('ہیڈنگ') || line.includes('عنوان')) {
                heading = line.replace(/ہیڈنگ:|عنوان:/, '').trim();
            } else {
                content += line + '\n';
            }
        }

        formattedScript = `**${heading}**\n\n${content.trim()}`;
        
        return {
            heading: heading,
            content: content.trim(),
            fullScript: formattedScript,
            wordCount: content.split(' ').length,
            estimatedDuration: Math.ceil(content.split(' ').length / 150) // Assuming 150 words per minute
        };
    }

    // Parse poster content response
    parsePosterContent(response) {
        const lines = response.split('\n');
        let posterLine = '';
        let description = [];
        let caption = '';

        for (const line of lines) {
            if (line.includes('پوسٹر لائن:')) {
                posterLine = line.replace('پوسٹر لائن:', '').trim();
            } else if (line.includes('- ')) {
                description.push(line.replace('- ', '').trim());
            } else if (line.includes('کیپشن:')) {
                caption = line.replace('کیپشن:', '').trim();
            }
        }

        return {
            posterLine,
            description,
            caption,
            formatted: `${posterLine}\n\n${description.join('\n')}\n\n${caption}`
        };
    }

    // Detect content type for appropriate processing
    detectContentType(content) {
        const indiaKeywords = ['بھارت', 'مودی', 'کشمیر', 'indian', 'india', 'modi'];
        const internationalKeywords = ['بین الاقوامی', 'عالمی', 'international', 'global', 'world'];
        
        const lowerContent = content.toLowerCase();
        
        if (indiaKeywords.some(keyword => lowerContent.includes(keyword.toLowerCase()))) {
            return 'india-related';
        } else if (internationalKeywords.some(keyword => lowerContent.includes(keyword.toLowerCase()))) {
            return 'international';
        } else {
            return 'domestic';
        }
    }
}

module.exports = PakistaniScriptGenerator;