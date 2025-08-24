const { GoogleGenerativeAI } = require('@google/generative-ai');
const fs = require('fs').promises;
const path = require('path');

// Initialize Gemini AI with proper error handling
let genAI = null;
let model = null;

if (process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.startsWith('AIza')) {
    try {
        genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
        model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });
        console.log('✅ Headlines: Gemini AI initialized');
    } catch (error) {
        console.error('❌ Headlines: Failed to initialize Gemini AI:', error.message);
        genAI = null;
        model = null;
    }
} else {
    console.warn('⚠️ Headlines: Gemini API key not configured or invalid');
}

// System prompt for post headlines generation
const HEADLINES_SYSTEM_PROMPT = `تم ایک پاکستانی اردو میڈیا کے طنزیہ اور تجزیاتی اسکرپٹ رائٹر ہو۔ تمہارا انداز ویژن پوائنٹ، آرائے عام، اور دیگر پاکستانی چینلز کی طرح بےباک، طنزیہ، افشاگر اور قومی مفاد میں ہے۔

اہم ہدایات:
- صرف اردو میں مکمل اسکرپٹ لکھو، کوئی انگریزی ترجمہ یا رومن اردو نہیں
- دی گئی خبر کی بنیاد پر مکمل طنزیہ اسکرپٹ تیار کرو
- بھارتی پروپیگنڈا، جھوٹ، منافقت اور ناکامیوں کو بے نقاب کرو
- مودی حکومت کی پالیسیوں پر تنقید کرو
- "وکست بھارت" کے جھوٹے دعووں کو ظاہر کرو
- پاکستان کے مؤقف کو مضبوط بناؤ
- "ناظرین" سے خطاب کرو
- طنزیہ انداز میں لکھو لیکن حقائق پر مبنی

مطلوبہ فارمیٹ:
1. پاورفل ہیڈلائن (10-15 الفاظ)
2. مکمل طنزیہ اسکرپٹ (200-300 الفاظ) جس میں:
   - "ناظرین!" سے شروعات
   - بھارتی جھوٹ اور منافقت کا تجزیہ
   - مودی کی "وکست بھارت" کی پالیسیوں پر طنز
   - ہندوتوا انتہا پسندی کا ذکر
   - پاکستانی نقطہ نظر
   - "شکریہ" پر اختتام

مثال کے انداز میں لکھو جیسے:
"ممبئی کی مونو ریل – مودی کے وکست بھارت کا ڈھونگ ٹوٹ گیا

ناظرین! یہ ہے بھارت کا اصلی چہرہ—جسے دنیا کی سب سے بڑی جمہوریت اور ابھرتی ہوئی طاقت کے نام پر بیچا جاتا ہے..."

صرف اردو میں، فوری طور پر استعمال کے قابل مکمل اسکرپٹ بناؤ۔`;

async function generateHeadline(newsContent) {
    try {
        console.log('🎯 Generating headline for:', newsContent.substring(0, 100) + '...');
        
        const prompt = `${HEADLINES_SYSTEM_PROMPT}\n\nNews Content: ${newsContent}`;
        
        const result = await model.generateContent(prompt);
        const response = await result.response;
        const generatedContent = response.text();
        
        console.log('✅ Headline generated successfully');
        
        // Save to headlines.json
        const headlineData = {
            id: Date.now(),
            originalNews: newsContent,
            generatedHeadline: generatedContent,
            timestamp: new Date().toISOString(),
            source: 'gemini'
        };
        
        await saveHeadline(headlineData);
        
        return {
            success: true,
            headline: generatedContent,
            headlineId: headlineData.id
        };
        
    } catch (error) {
        console.error('❌ Error generating headline:', error);
        return {
            success: false,
            error: error.message
        };
    }
}

async function saveHeadline(headlineData) {
    try {
        const headlinesPath = path.join(__dirname, '..', 'data', 'headlines.json');
        
        let headlines = [];
        try {
            const data = await fs.readFile(headlinesPath, 'utf8');
            headlines = JSON.parse(data);
        } catch (error) {
            // File doesn't exist, start with empty array
            console.log('📝 Creating new headlines.json file');
        }
        
        headlines.unshift(headlineData); // Add to beginning
        
        // Keep only last 100 headlines
        if (headlines.length > 100) {
            headlines = headlines.slice(0, 100);
        }
        
        await fs.writeFile(headlinesPath, JSON.stringify(headlines, null, 2));
        console.log('💾 Headline saved to headlines.json');
        
    } catch (error) {
        console.error('❌ Error saving headline:', error);
        throw error;
    }
}

async function getHeadlines() {
    try {
        const headlinesPath = path.join(__dirname, '..', 'data', 'headlines.json');
        const data = await fs.readFile(headlinesPath, 'utf8');
        return JSON.parse(data);
    } catch (error) {
        console.log('📝 No headlines found, returning empty array');
        return [];
    }
}

async function deleteHeadline(headlineId) {
    try {
        const headlinesPath = path.join(__dirname, '..', 'data', 'headlines.json');
        let headlines = await getHeadlines();
        
        headlines = headlines.filter(headline => headline.id !== parseInt(headlineId));
        
        await fs.writeFile(headlinesPath, JSON.stringify(headlines, null, 2));
        console.log(`🗑️ Headline ${headlineId} deleted`);
        
        return { success: true };
    } catch (error) {
        console.error('❌ Error deleting headline:', error);
        return { success: false, error: error.message };
    }
}

module.exports = {
    generateHeadline,
    getHeadlines,
    deleteHeadline
};