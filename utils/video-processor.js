const PerplexityAI = require('./perplexity');
const { GoogleGenerativeAI } = require('@google/generative-ai');

class VideoProcessor {
    constructor() {
        this.perplexityAI = new PerplexityAI();
        this.geminiAI = null;
        
        // Initialize Gemini AI with proper error handling
        if (process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.startsWith('AIza')) {
            try {
                this.geminiAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
                console.log('✅ VideoProcessor: Gemini AI initialized');
            } catch (error) {
                console.error('❌ VideoProcessor: Failed to initialize Gemini AI:', error.message);
                this.geminiAI = null;
            }
        } else {
            console.warn('⚠️ VideoProcessor: Gemini API key not configured or invalid');
        }
    }

    /**
     * Process video content and generate summary with jacket lines
     * @param {Object} videoData - Video information
     * @param {string} videoData.title - Video title
     * @param {string} videoData.description - Video description
     * @param {string} videoData.transcript - Video transcript (if available)
     * @param {string} videoData.duration - Video duration
     * @param {string} videoData.source - Video source/channel
     * @param {Object} options - Processing options
     * @returns {Promise<Object>} Processed video content
     */
    async processVideo(videoData, options = {}) {
        try {
            const {
                summaryLength = 'medium', // short, medium, long
                jacketStyle = 'news', // news, entertainment, documentary
                language = 'urdu',
                includeKeyPoints = true,
                includeTimestamps = false
            } = options;

            // Build processing prompt
            const prompt = this.buildVideoProcessingPrompt(videoData, {
                summaryLength,
                jacketStyle,
                language,
                includeKeyPoints,
                includeTimestamps
            });

            // Try PerplexityAI first, fallback to Gemini
            let response;
            try {
                response = await this.perplexityAI.generateContent(prompt);
            } catch (error) {
                console.log('🔄 Trying Gemini AI as fallback for video processing...');
                if (this.geminiAI) {
                    const model = this.geminiAI.getGenerativeModel({ model: 'gemini-pro' });
                    const result = await model.generateContent(prompt);
                    response = result.response.text();
                } else {
                    throw new Error('Both AI services failed');
                }
            }

            // Parse the response
            const processedContent = this.parseVideoProcessingResponse(response);
            
            return {
                success: true,
                videoContent: {
                    originalData: videoData,
                    summary: processedContent.summary,
                    jacketLines: processedContent.jacketLines,
                    keyPoints: processedContent.keyPoints,
                    timestamps: processedContent.timestamps,
                    metadata: {
                        processedAt: new Date().toISOString(),
                        duration: videoData.duration,
                        source: videoData.source,
                        language: language,
                        style: jacketStyle
                    }
                }
            };
        } catch (error) {
            console.error('Error processing video:', error);
            return {
                success: false,
                error: error.message
            };
        }
    }

    /**
     * Generate jacket lines for video content
     * @param {Object} videoData - Video information
     * @param {Object} options - Generation options
     * @returns {Promise<Object>} Generated jacket lines
     */
    async generateJacketLines(videoData, options = {}) {
        try {
            const {
                style = 'news', // news, entertainment, documentary, sports
                count = 5,
                language = 'urdu',
                tone = 'professional' // professional, casual, dramatic
            } = options;

            const prompt = this.buildJacketLinesPrompt(videoData, { style, count, language, tone });

            let response;
            try {
                response = await this.perplexityAI.generateContent(prompt);
            } catch (error) {
                console.log('🔄 Trying Gemini AI as fallback for jacket lines...');
                if (this.geminiAI) {
                    const model = this.geminiAI.getGenerativeModel({ model: 'gemini-pro' });
                    const result = await model.generateContent(prompt);
                    response = result.response.text();
                } else {
                    throw new Error('Both AI services failed');
                }
            }

            const jacketLines = this.parseJacketLinesResponse(response);
            
            return {
                success: true,
                jacketLines: jacketLines,
                metadata: {
                    style: style,
                    count: count,
                    language: language,
                    tone: tone,
                    generatedAt: new Date().toISOString()
                }
            };
        } catch (error) {
            console.error('Error generating jacket lines:', error);
            return {
                success: false,
                error: error.message
            };
        }
    }

    /**
     * Generate video summary
     * @param {Object} videoData - Video information
     * @param {Object} options - Summary options
     * @returns {Promise<Object>} Generated summary
     */
    async generateSummary(videoData, options = {}) {
        try {
            const {
                length = 'medium', // short, medium, long
                language = 'urdu',
                includeKeyPoints = true,
                focusArea = 'general' // general, political, sports, entertainment
            } = options;

            const prompt = this.buildSummaryPrompt(videoData, { length, language, includeKeyPoints, focusArea });

            let response;
            try {
                response = await this.perplexityAI.generateContent(prompt);
            } catch (error) {
                console.log('🔄 Trying Gemini AI as fallback for summary...');
                if (this.geminiAI) {
                    const model = this.geminiAI.getGenerativeModel({ model: 'gemini-pro' });
                    const result = await model.generateContent(prompt);
                    response = result.response.text();
                } else {
                    throw new Error('Both AI services failed');
                }
            }

            const summary = this.parseSummaryResponse(response);
            
            return {
                success: true,
                summary: summary,
                metadata: {
                    length: length,
                    language: language,
                    focusArea: focusArea,
                    generatedAt: new Date().toISOString()
                }
            };
        } catch (error) {
            console.error('Error generating summary:', error);
            return {
                success: false,
                error: error.message
            };
        }
    }

    buildVideoProcessingPrompt(videoData, options) {
        const { summaryLength, jacketStyle, language, includeKeyPoints, includeTimestamps } = options;
        
        let lengthInstruction = '';
        switch (summaryLength) {
            case 'short':
                lengthInstruction = '2-3 sentences';
                break;
            case 'medium':
                lengthInstruction = '4-6 sentences';
                break;
            case 'long':
                lengthInstruction = '8-10 sentences';
                break;
        }

        return `
You are a professional video content processor for a Pakistani news channel. Process the following video content and provide a comprehensive analysis.

Video Information:
Title: ${videoData.title}
Description: ${videoData.description || 'Not provided'}
Duration: ${videoData.duration || 'Unknown'}
Source: ${videoData.source || 'Unknown'}
${videoData.transcript ? `Transcript: ${videoData.transcript}` : ''}

Please provide the following in ${language === 'urdu' ? 'Urdu' : 'English'}:

1. SUMMARY (${lengthInstruction}):
A comprehensive summary of the video content focusing on the main points and key information.

2. JACKET LINES (5 variations for ${jacketStyle} style):
Create 5 different jacket lines that can be used for video promotion. Each should be:
- Engaging and attention-grabbing
- Suitable for ${jacketStyle} content
- Brief but informative
- Appropriate for Pakistani audience

${includeKeyPoints ? `
3. KEY POINTS (3-5 bullet points):
List the most important points covered in the video.
` : ''}

${includeTimestamps ? `
4. TIMESTAMPS (if applicable):
Provide key timestamps for important segments.
` : ''}

Format your response clearly with proper headings and maintain professional tone throughout.
        `.trim();
    }

    buildJacketLinesPrompt(videoData, options) {
        const { style, count, language, tone } = options;
        
        return `
Create ${count} engaging jacket lines for the following video content in ${language === 'urdu' ? 'Urdu' : 'English'}:

Video Title: ${videoData.title}
Description: ${videoData.description || 'Not provided'}
Duration: ${videoData.duration || 'Unknown'}

Style: ${style}
Tone: ${tone}

Requirements:
- Each jacket line should be unique and engaging
- Suitable for ${style} content
- ${tone} tone throughout
- Appropriate for Pakistani television audience
- Brief but informative (maximum 2 lines each)
- Should encourage viewers to watch the video

Provide exactly ${count} jacket lines, numbered 1-${count}.
        `.trim();
    }

    buildSummaryPrompt(videoData, options) {
        const { length, language, includeKeyPoints, focusArea } = options;
        
        let lengthInstruction = '';
        switch (length) {
            case 'short':
                lengthInstruction = '2-3 sentences';
                break;
            case 'medium':
                lengthInstruction = '4-6 sentences';
                break;
            case 'long':
                lengthInstruction = '8-10 sentences';
                break;
        }

        return `
Create a ${length} summary (${lengthInstruction}) for the following video content in ${language === 'urdu' ? 'Urdu' : 'English'}:

Video Title: ${videoData.title}
Description: ${videoData.description || 'Not provided'}
Duration: ${videoData.duration || 'Unknown'}
Source: ${videoData.source || 'Unknown'}
${videoData.transcript ? `Transcript: ${videoData.transcript}` : ''}

Focus Area: ${focusArea}

Requirements:
- Comprehensive yet concise summary
- Focus on ${focusArea} aspects
- Maintain factual accuracy
- Use professional language
- Suitable for Pakistani audience

${includeKeyPoints ? `
Also provide 3-5 key points as bullet points after the summary.
` : ''}
        `.trim();
    }

    parseVideoProcessingResponse(response) {
        const sections = {
            summary: '',
            jacketLines: [],
            keyPoints: [],
            timestamps: []
        };

        try {
            const lines = response.split('\n');
            let currentSection = '';
            
            for (const line of lines) {
                const trimmedLine = line.trim();
                
                if (trimmedLine.includes('SUMMARY') || trimmedLine.includes('خلاصہ')) {
                    currentSection = 'summary';
                    continue;
                } else if (trimmedLine.includes('JACKET LINES') || trimmedLine.includes('جیکٹ لائنز')) {
                    currentSection = 'jacketLines';
                    continue;
                } else if (trimmedLine.includes('KEY POINTS') || trimmedLine.includes('اہم نکات')) {
                    currentSection = 'keyPoints';
                    continue;
                } else if (trimmedLine.includes('TIMESTAMPS') || trimmedLine.includes('ٹائم سٹیمپس')) {
                    currentSection = 'timestamps';
                    continue;
                }
                
                if (trimmedLine && !trimmedLine.match(/^\d+\.|^[A-Z\s]+:$/)) {
                    if (currentSection === 'summary') {
                        sections.summary += (sections.summary ? ' ' : '') + trimmedLine;
                    } else if (currentSection === 'jacketLines' && trimmedLine.match(/^\d+\./)) {
                        sections.jacketLines.push(trimmedLine.replace(/^\d+\.\s*/, ''));
                    } else if (currentSection === 'keyPoints' && (trimmedLine.startsWith('•') || trimmedLine.startsWith('-') || trimmedLine.match(/^\d+\./))) {
                        sections.keyPoints.push(trimmedLine.replace(/^[•\-\d\.\s]+/, ''));
                    } else if (currentSection === 'timestamps' && trimmedLine.includes(':')) {
                        sections.timestamps.push(trimmedLine);
                    }
                }
            }
        } catch (error) {
            console.error('Error parsing video processing response:', error);
        }

        return sections;
    }

    parseJacketLinesResponse(response) {
        const jacketLines = [];
        
        try {
            const lines = response.split('\n');
            
            for (const line of lines) {
                const trimmedLine = line.trim();
                if (trimmedLine.match(/^\d+\./)) {
                    jacketLines.push(trimmedLine.replace(/^\d+\.\s*/, ''));
                }
            }
        } catch (error) {
            console.error('Error parsing jacket lines response:', error);
        }

        return jacketLines;
    }

    parseSummaryResponse(response) {
        try {
            // Extract summary part (before key points if they exist)
            const keyPointsIndex = response.toLowerCase().indexOf('key points');
            const summaryText = keyPointsIndex > -1 ? response.substring(0, keyPointsIndex) : response;
            
            return summaryText.trim().replace(/^(SUMMARY|خلاصہ):?\s*/i, '');
        } catch (error) {
            console.error('Error parsing summary response:', error);
            return response;
        }
    }
}

module.exports = { VideoProcessor };