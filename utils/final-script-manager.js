const fs = require('fs');
const path = require('path');
const PakistaniScriptGenerator = require('./pakistani-script-generator');
const { VideoProcessor } = require('./video-processor');

class FinalScriptManager {
    constructor() {
        this.finalScriptsFile = path.join(__dirname, '..', 'data', 'final-scripts.json');
        this.visualsFile = path.join(__dirname, '..', 'data', 'visuals.json');
        this.scriptGenerator = new PakistaniScriptGenerator();
        this.videoProcessor = new VideoProcessor();
        this.initializeDataFiles();
    }

    initializeDataFiles() {
        // Initialize final scripts file
        if (!fs.existsSync(this.finalScriptsFile)) {
            const initialData = {
                scripts: [],
                lastUpdated: new Date().toISOString(),
                totalProcessed: 0
            };
            fs.writeFileSync(this.finalScriptsFile, JSON.stringify(initialData, null, 2));
        }

        // Initialize visuals file
        if (!fs.existsSync(this.visualsFile)) {
            const initialData = {
                visuals: [],
                lastGenerated: new Date().toISOString(),
                totalGenerated: 0
            };
            fs.writeFileSync(this.visualsFile, JSON.stringify(initialData, null, 2));
        }
    }

    // Process script for final approval
    async processFinalScript(scriptData, options = {}) {
        try {
            const {
                includeVisuals = true,
                generateThumbnail = true,
                generatePoster = true,
                generateJacketLines = true,
                language = 'urdu',
                visualStyle = 'news'
            } = options;

            console.log('🎬 Processing script for final approval...');

            const finalScript = {
                id: this.generateScriptId(),
                originalScript: scriptData,
                processedAt: new Date().toISOString(),
                status: 'pending_approval',
                adminSelection: {
                    approved: false,
                    selectedBy: null,
                    selectionDate: null,
                    notes: ''
                },
                visuals: {},
                metadata: {
                    language,
                    visualStyle,
                    processingOptions: options
                }
            };

            // Generate visuals if requested
            if (includeVisuals) {
                console.log('🎨 Generating visual content...');
                
                if (generatePoster) {
                    const posterResult = await this.generatePosterContent(scriptData.content, language, visualStyle);
                    if (posterResult.success) {
                        finalScript.visuals.poster = posterResult.poster;
                    }
                }

                if (generateThumbnail) {
                    const thumbnailResult = await this.generateThumbnailLines(scriptData.content, language);
                    if (thumbnailResult.success) {
                        finalScript.visuals.thumbnail = thumbnailResult.thumbnail;
                    }
                }

                if (generateJacketLines) {
                    const jacketResult = await this.generateJacketLines(scriptData.content, language, visualStyle);
                    if (jacketResult.success) {
                        finalScript.visuals.jacketLines = jacketResult.jacketLines;
                    }
                }
            }

            // Save to final scripts database
            this.saveFinalScript(finalScript);

            console.log('✅ Final script processed successfully:', finalScript.id);
            return {
                success: true,
                script: finalScript
            };

        } catch (error) {
            console.error('❌ Error processing final script:', error);
            return {
                success: false,
                error: error.message
            };
        }
    }

    // Generate poster content
    async generatePosterContent(scriptContent, language = 'urdu', style = 'news') {
        try {
            const prompt = this.buildPosterPrompt(scriptContent, language, style);
            const result = await this.scriptGenerator.generateWithGemini(prompt);
            
            if (result.success) {
                const posterData = this.parsePosterContent(result.content);
                return {
                    success: true,
                    poster: {
                        mainHeading: posterData.mainHeading,
                        subHeading: posterData.subHeading,
                        description: posterData.description,
                        callToAction: posterData.callToAction,
                        hashtags: posterData.hashtags,
                        generatedAt: new Date().toISOString()
                    }
                };
            }
            
            return { success: false, error: 'Failed to generate poster content' };
        } catch (error) {
            console.error('Error generating poster content:', error);
            return { success: false, error: error.message };
        }
    }

    // Generate thumbnail lines
    async generateThumbnailLines(scriptContent, language = 'urdu') {
        try {
            const prompt = this.buildThumbnailPrompt(scriptContent, language);
            const result = await this.scriptGenerator.generateWithGemini(prompt);
            
            if (result.success) {
                const thumbnailData = this.parseThumbnailContent(result.content);
                return {
                    success: true,
                    thumbnail: {
                        lines: thumbnailData.lines,
                        style: thumbnailData.style,
                        colors: thumbnailData.colors,
                        generatedAt: new Date().toISOString()
                    }
                };
            }
            
            return { success: false, error: 'Failed to generate thumbnail lines' };
        } catch (error) {
            console.error('Error generating thumbnail lines:', error);
            return { success: false, error: error.message };
        }
    }

    // Generate jacket lines using video processor
    async generateJacketLines(scriptContent, language = 'urdu', style = 'news') {
        try {
            const videoData = {
                title: 'Script Content',
                description: scriptContent,
                source: 'final_script'
            };

            const options = {
                style: style,
                count: 5,
                language: language,
                tone: 'engaging'
            };

            const result = await this.videoProcessor.generateJacketLines(videoData, options);
            return result;
        } catch (error) {
            console.error('Error generating jacket lines:', error);
            return { success: false, error: error.message };
        }
    }

    // Admin approval interface
    async approveScript(scriptId, adminId, notes = '', modifications = {}) {
        try {
            const finalScriptsData = this.loadFinalScripts();
            const scriptIndex = finalScriptsData.scripts.findIndex(s => s.id === scriptId);
            
            if (scriptIndex === -1) {
                return { success: false, error: 'Script not found' };
            }

            const script = finalScriptsData.scripts[scriptIndex];
            
            // Apply modifications if provided
            if (modifications.content) {
                script.originalScript.content = modifications.content;
            }
            if (modifications.visuals) {
                script.visuals = { ...script.visuals, ...modifications.visuals };
            }

            // Update approval status
            script.adminSelection = {
                approved: true,
                selectedBy: adminId,
                selectionDate: new Date().toISOString(),
                notes: notes
            };
            script.status = 'approved';

            // Save updated data
            finalScriptsData.scripts[scriptIndex] = script;
            finalScriptsData.lastUpdated = new Date().toISOString();
            fs.writeFileSync(this.finalScriptsFile, JSON.stringify(finalScriptsData, null, 2));

            console.log('✅ Script approved by admin:', scriptId);
            return {
                success: true,
                script: script
            };

        } catch (error) {
            console.error('❌ Error approving script:', error);
            return { success: false, error: error.message };
        }
    }

    // Reject script
    async rejectScript(scriptId, adminId, reason = '') {
        try {
            const finalScriptsData = this.loadFinalScripts();
            const scriptIndex = finalScriptsData.scripts.findIndex(s => s.id === scriptId);
            
            if (scriptIndex === -1) {
                return { success: false, error: 'Script not found' };
            }

            const script = finalScriptsData.scripts[scriptIndex];
            script.adminSelection = {
                approved: false,
                selectedBy: adminId,
                selectionDate: new Date().toISOString(),
                notes: reason
            };
            script.status = 'rejected';

            finalScriptsData.scripts[scriptIndex] = script;
            finalScriptsData.lastUpdated = new Date().toISOString();
            fs.writeFileSync(this.finalScriptsFile, JSON.stringify(finalScriptsData, null, 2));

            console.log('❌ Script rejected by admin:', scriptId);
            return {
                success: true,
                script: script
            };

        } catch (error) {
            console.error('❌ Error rejecting script:', error);
            return { success: false, error: error.message };
        }
    }

    // Get all final scripts
    getFinalScripts(status = null) {
        try {
            const finalScriptsData = this.loadFinalScripts();
            let scripts = finalScriptsData.scripts;
            
            if (status) {
                scripts = scripts.filter(s => s.status === status);
            }
            
            return {
                success: true,
                scripts: scripts,
                stats: this.calculateStats(finalScriptsData.scripts)
            };
        } catch (error) {
            console.error('Error getting final scripts:', error);
            return { success: false, error: error.message };
        }
    }

    // Helper methods
    generateScriptId() {
        return `FS_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    }

    saveFinalScript(script) {
        const finalScriptsData = this.loadFinalScripts();
        finalScriptsData.scripts.push(script);
        finalScriptsData.totalProcessed += 1;
        finalScriptsData.lastUpdated = new Date().toISOString();
        fs.writeFileSync(this.finalScriptsFile, JSON.stringify(finalScriptsData, null, 2));
    }

    loadFinalScripts() {
        return JSON.parse(fs.readFileSync(this.finalScriptsFile, 'utf8'));
    }

    calculateStats(scripts) {
        return {
            total: scripts.length,
            pending: scripts.filter(s => s.status === 'pending_approval').length,
            approved: scripts.filter(s => s.status === 'approved').length,
            rejected: scripts.filter(s => s.status === 'rejected').length
        };
    }

    buildPosterPrompt(scriptContent, language, style) {
        return `
Create poster content for a ${style} video in ${language === 'urdu' ? 'Urdu' : 'English'}:

Script Content: ${scriptContent}

Generate the following poster elements:
1. MAIN HEADING (catchy and attention-grabbing)
2. SUB HEADING (supporting information)
3. DESCRIPTION (2-3 lines explaining the content)
4. CALL TO ACTION (encouraging engagement)
5. HASHTAGS (5 relevant hashtags)

Format your response clearly with proper headings.
        `.trim();
    }

    buildThumbnailPrompt(scriptContent, language) {
        return `
Create thumbnail text lines for a video in ${language === 'urdu' ? 'Urdu' : 'English'}:

Script Content: ${scriptContent}

Generate:
1. THUMBNAIL LINES (3-4 short, impactful lines for video thumbnail)
2. STYLE SUGGESTIONS (font style, layout suggestions)
3. COLOR RECOMMENDATIONS (color scheme for text and background)

Keep lines short and visually impactful for thumbnail display.
        `.trim();
    }

    parsePosterContent(content) {
        const sections = {
            mainHeading: '',
            subHeading: '',
            description: '',
            callToAction: '',
            hashtags: []
        };

        const lines = content.split('\n');
        let currentSection = null;

        for (const line of lines) {
            const trimmedLine = line.trim();
            if (!trimmedLine) continue;

            if (trimmedLine.toLowerCase().includes('main heading')) {
                currentSection = 'mainHeading';
            } else if (trimmedLine.toLowerCase().includes('sub heading')) {
                currentSection = 'subHeading';
            } else if (trimmedLine.toLowerCase().includes('description')) {
                currentSection = 'description';
            } else if (trimmedLine.toLowerCase().includes('call to action')) {
                currentSection = 'callToAction';
            } else if (trimmedLine.toLowerCase().includes('hashtag')) {
                currentSection = 'hashtags';
            } else if (currentSection && !trimmedLine.match(/^\d+\./)) {
                if (currentSection === 'hashtags') {
                    const hashtags = trimmedLine.split(/[\s,]+/).filter(tag => tag.startsWith('#'));
                    sections.hashtags.push(...hashtags);
                } else {
                    sections[currentSection] = trimmedLine;
                }
            }
        }

        return sections;
    }

    parseThumbnailContent(content) {
        const sections = {
            lines: [],
            style: '',
            colors: ''
        };

        const lines = content.split('\n');
        let currentSection = null;

        for (const line of lines) {
            const trimmedLine = line.trim();
            if (!trimmedLine) continue;

            if (trimmedLine.toLowerCase().includes('thumbnail lines')) {
                currentSection = 'lines';
            } else if (trimmedLine.toLowerCase().includes('style')) {
                currentSection = 'style';
            } else if (trimmedLine.toLowerCase().includes('color')) {
                currentSection = 'colors';
            } else if (currentSection && !trimmedLine.match(/^\d+\./)) {
                if (currentSection === 'lines') {
                    sections.lines.push(trimmedLine);
                } else {
                    sections[currentSection] = trimmedLine;
                }
            }
        }

        return sections;
    }
}

module.exports = { FinalScriptManager };