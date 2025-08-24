const ffmpeg = require('fluent-ffmpeg');
const ffmpegStatic = require('ffmpeg-static');
const Jimp = require('jimp');
const sharp = require('sharp');
const fs = require('fs');
const path = require('path');
const logger = require('./logger');

// Set FFmpeg path
ffmpeg.setFfmpegPath(ffmpegStatic);

class AdvancedVideoEditor {
    constructor() {
        this.outputDir = path.join(__dirname, '..', 'public', 'generated');
        this.thumbnailsDir = path.join(this.outputDir, 'thumbnails');
        this.videosDir = path.join(this.outputDir, 'videos');
        this.templatesDir = path.join(__dirname, '..', 'templates');
        
        this.ensureDirectories();
        this.initializeTemplates();
        
        logger.info('✅ Advanced Video Editor initialized');
    }

    ensureDirectories() {
        [this.outputDir, this.thumbnailsDir, this.videosDir, this.templatesDir].forEach(dir => {
            if (!fs.existsSync(dir)) {
                fs.mkdirSync(dir, { recursive: true });
            }
        });
    }

    initializeTemplates() {
        this.thumbnailTemplates = {
            breaking: {
                name: 'Breaking News',
                backgroundColor: '#FF0000',
                textColor: '#FFFFFF',
                fontSize: 72,
                fontWeight: 'bold',
                layout: 'urgent'
            },
            analysis: {
                name: 'News Analysis',
                backgroundColor: '#1E40AF',
                textColor: '#FFFFFF',
                fontSize: 64,
                fontWeight: 'normal',
                layout: 'professional'
            },
            sports: {
                name: 'Sports News',
                backgroundColor: '#059669',
                textColor: '#FFFFFF',
                fontSize: 68,
                fontWeight: 'bold',
                layout: 'dynamic'
            },
            entertainment: {
                name: 'Entertainment',
                backgroundColor: '#7C3AED',
                textColor: '#FFFFFF',
                fontSize: 60,
                fontWeight: 'normal',
                layout: 'colorful'
            },
            weather: {
                name: 'Weather Update',
                backgroundColor: '#0EA5E9',
                textColor: '#FFFFFF',
                fontSize: 66,
                fontWeight: 'normal',
                layout: 'clean'
            }
        };

        this.videoTemplates = {
            intro: {
                duration: 3,
                transition: 'fade',
                logo: true,
                music: 'intro.mp3'
            },
            outro: {
                duration: 2,
                transition: 'fade',
                logo: true,
                music: 'outro.mp3'
            },
            lower_third: {
                duration: 5,
                position: 'bottom',
                style: 'modern'
            }
        };
    }

    /**
     * Generate advanced thumbnail with text overlay
     * @param {Object} options - Thumbnail generation options
     * @returns {Promise<Object>} Generated thumbnail info
     */
    async generateAdvancedThumbnail(options) {
        try {
            const {
                text,
                template = 'breaking',
                width = 1920,
                height = 1080,
                backgroundImage = null,
                logoPath = null,
                outputName = null
            } = options;

            const templateConfig = this.thumbnailTemplates[template] || this.thumbnailTemplates.breaking;
            const filename = outputName || `thumbnail_${Date.now()}.jpg`;
            const outputPath = path.join(this.thumbnailsDir, filename);

            // Create base image
            let image = sharp({
                create: {
                    width,
                    height,
                    channels: 3,
                    background: templateConfig.backgroundColor
                }
            });

            // If background image is provided, composite it
            if (backgroundImage && fs.existsSync(backgroundImage)) {
                const bgImage = await sharp(backgroundImage)
                    .resize(width, height, { fit: 'cover' })
                    .toBuffer();
                
                image = sharp(bgImage);
            }

            // Create text overlay using SVG
            const textSvg = this.createTextSvg(text, templateConfig, width, height);
            const textBuffer = Buffer.from(textSvg);

            // Composite text onto image
            await image
                .composite([{ input: textBuffer, top: 0, left: 0 }])
                .jpeg({ quality: 95 })
                .toFile(outputPath);

            const thumbnailInfo = {
                id: `thumb_${Date.now()}`,
                filename,
                path: outputPath,
                url: `/generated/thumbnails/${filename}`,
                template,
                text,
                dimensions: { width, height },
                createdAt: new Date().toISOString(),
                size: fs.statSync(outputPath).size
            };

            logger.info(`✅ Advanced thumbnail generated: ${filename}`);
            return thumbnailInfo;

        } catch (error) {
            logger.error('Error generating advanced thumbnail:', error);
            throw error;
        }
    }

    /**
     * Create SVG text overlay
     * @param {string} text - Text to render
     * @param {Object} template - Template configuration
     * @param {number} width - Image width
     * @param {number} height - Image height
     * @returns {string} SVG string
     */
    createTextSvg(text, template, width, height) {
        const lines = this.wrapText(text, 25); // Wrap text to fit
        const lineHeight = template.fontSize * 1.2;
        const totalTextHeight = lines.length * lineHeight;
        const startY = (height - totalTextHeight) / 2 + template.fontSize;

        let svgContent = `<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">`;
        
        // Add background overlay for better text readability
        svgContent += `<rect width="${width}" height="${height}" fill="rgba(0,0,0,0.3)"/>`;
        
        // Add text lines
        lines.forEach((line, index) => {
            const y = startY + (index * lineHeight);
            svgContent += `
                <text x="${width/2}" y="${y}" 
                      font-family="Arial, sans-serif" 
                      font-size="${template.fontSize}" 
                      font-weight="${template.fontWeight}" 
                      fill="${template.textColor}" 
                      text-anchor="middle" 
                      stroke="#000000" 
                      stroke-width="2">${this.escapeXml(line)}</text>`;
        });
        
        svgContent += '</svg>';
        return svgContent;
    }

    /**
     * Wrap text to fit within specified character limit
     * @param {string} text - Text to wrap
     * @param {number} maxChars - Maximum characters per line
     * @returns {Array<string>} Array of text lines
     */
    wrapText(text, maxChars) {
        const words = text.split(' ');
        const lines = [];
        let currentLine = '';

        words.forEach(word => {
            if ((currentLine + word).length <= maxChars) {
                currentLine += (currentLine ? ' ' : '') + word;
            } else {
                if (currentLine) lines.push(currentLine);
                currentLine = word;
            }
        });

        if (currentLine) lines.push(currentLine);
        return lines;
    }

    /**
     * Escape XML special characters
     * @param {string} text - Text to escape
     * @returns {string} Escaped text
     */
    escapeXml(text) {
        return text
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    /**
     * Create video intro/outro
     * @param {Object} options - Video creation options
     * @returns {Promise<Object>} Generated video info
     */
    async createVideoIntro(options) {
        try {
            const {
                title,
                subtitle = '',
                template = 'intro',
                duration = 3,
                outputName = null
            } = options;

            const filename = outputName || `intro_${Date.now()}.mp4`;
            const outputPath = path.join(this.videosDir, filename);
            const templateConfig = this.videoTemplates[template];

            return new Promise((resolve, reject) => {
                // Create a simple color background video with text overlay
                ffmpeg()
                    .input(`color=c=blue:size=1920x1080:duration=${duration}`)
                    .inputFormat('lavfi')
                    .videoFilter([
                        `drawtext=text='${title}':fontcolor=white:fontsize=72:x=(w-text_w)/2:y=(h-text_h)/2-50`,
                        subtitle ? `drawtext=text='${subtitle}':fontcolor=white:fontsize=48:x=(w-text_w)/2:y=(h-text_h)/2+50` : ''
                    ].filter(Boolean))
                    .outputOptions([
                        '-c:v libx264',
                        '-pix_fmt yuv420p',
                        '-r 30'
                    ])
                    .output(outputPath)
                    .on('end', () => {
                        const videoInfo = {
                            id: `video_${Date.now()}`,
                            filename,
                            path: outputPath,
                            url: `/generated/videos/${filename}`,
                            template,
                            title,
                            subtitle,
                            duration,
                            createdAt: new Date().toISOString(),
                            size: fs.statSync(outputPath).size
                        };
                        
                        logger.info(`✅ Video intro created: ${filename}`);
                        resolve(videoInfo);
                    })
                    .on('error', (error) => {
                        logger.error('Error creating video intro:', error);
                        reject(error);
                    })
                    .run();
            });

        } catch (error) {
            logger.error('Error in createVideoIntro:', error);
            throw error;
        }
    }

    /**
     * Add lower third graphics to video
     * @param {Object} options - Lower third options
     * @returns {Promise<Object>} Processed video info
     */
    async addLowerThird(options) {
        try {
            const {
                inputVideoPath,
                text,
                subtitle = '',
                startTime = 0,
                duration = 5,
                outputName = null
            } = options;

            if (!fs.existsSync(inputVideoPath)) {
                throw new Error('Input video file not found');
            }

            const filename = outputName || `lower_third_${Date.now()}.mp4`;
            const outputPath = path.join(this.videosDir, filename);

            return new Promise((resolve, reject) => {
                ffmpeg(inputVideoPath)
                    .videoFilter([
                        `drawbox=x=0:y=h-150:w=w:h=150:color=black@0.7:t=fill:enable='between(t,${startTime},${startTime + duration})'`,
                        `drawtext=text='${text}':fontcolor=white:fontsize=36:x=50:y=h-120:enable='between(t,${startTime},${startTime + duration})'`,
                        subtitle ? `drawtext=text='${subtitle}':fontcolor=white:fontsize=24:x=50:y=h-80:enable='between(t,${startTime},${startTime + duration})'` : ''
                    ].filter(Boolean))
                    .outputOptions([
                        '-c:v libx264',
                        '-c:a copy',
                        '-pix_fmt yuv420p'
                    ])
                    .output(outputPath)
                    .on('end', () => {
                        const videoInfo = {
                            id: `video_${Date.now()}`,
                            filename,
                            path: outputPath,
                            url: `/generated/videos/${filename}`,
                            type: 'lower_third',
                            text,
                            subtitle,
                            startTime,
                            duration,
                            createdAt: new Date().toISOString(),
                            size: fs.statSync(outputPath).size
                        };
                        
                        logger.info(`✅ Lower third added: ${filename}`);
                        resolve(videoInfo);
                    })
                    .on('error', (error) => {
                        logger.error('Error adding lower third:', error);
                        reject(error);
                    })
                    .run();
            });

        } catch (error) {
            logger.error('Error in addLowerThird:', error);
            throw error;
        }
    }

    /**
     * Extract thumbnail from video at specific time
     * @param {Object} options - Extraction options
     * @returns {Promise<Object>} Extracted thumbnail info
     */
    async extractVideoThumbnail(options) {
        try {
            const {
                videoPath,
                timeOffset = '00:00:01',
                outputName = null
            } = options;

            if (!fs.existsSync(videoPath)) {
                throw new Error('Video file not found');
            }

            const filename = outputName || `video_thumb_${Date.now()}.jpg`;
            const outputPath = path.join(this.thumbnailsDir, filename);

            return new Promise((resolve, reject) => {
                ffmpeg(videoPath)
                    .seekInput(timeOffset)
                    .frames(1)
                    .output(outputPath)
                    .on('end', () => {
                        const thumbnailInfo = {
                            id: `thumb_${Date.now()}`,
                            filename,
                            path: outputPath,
                            url: `/generated/thumbnails/${filename}`,
                            type: 'video_extract',
                            sourceVideo: videoPath,
                            timeOffset,
                            createdAt: new Date().toISOString(),
                            size: fs.statSync(outputPath).size
                        };
                        
                        logger.info(`✅ Video thumbnail extracted: ${filename}`);
                        resolve(thumbnailInfo);
                    })
                    .on('error', (error) => {
                        logger.error('Error extracting video thumbnail:', error);
                        reject(error);
                    })
                    .run();
            });

        } catch (error) {
            logger.error('Error in extractVideoThumbnail:', error);
            throw error;
        }
    }

    /**
     * Get video information
     * @param {string} videoPath - Path to video file
     * @returns {Promise<Object>} Video metadata
     */
    async getVideoInfo(videoPath) {
        try {
            if (!fs.existsSync(videoPath)) {
                throw new Error('Video file not found');
            }

            return new Promise((resolve, reject) => {
                ffmpeg.ffprobe(videoPath, (error, metadata) => {
                    if (error) {
                        reject(error);
                    } else {
                        const videoStream = metadata.streams.find(stream => stream.codec_type === 'video');
                        const audioStream = metadata.streams.find(stream => stream.codec_type === 'audio');
                        
                        const info = {
                            duration: metadata.format.duration,
                            size: metadata.format.size,
                            bitrate: metadata.format.bit_rate,
                            video: videoStream ? {
                                codec: videoStream.codec_name,
                                width: videoStream.width,
                                height: videoStream.height,
                                fps: eval(videoStream.r_frame_rate),
                                bitrate: videoStream.bit_rate
                            } : null,
                            audio: audioStream ? {
                                codec: audioStream.codec_name,
                                sampleRate: audioStream.sample_rate,
                                channels: audioStream.channels,
                                bitrate: audioStream.bit_rate
                            } : null
                        };
                        
                        resolve(info);
                    }
                });
            });

        } catch (error) {
            logger.error('Error getting video info:', error);
            throw error;
        }
    }

    /**
     * Get available templates
     * @returns {Object} Available templates
     */
    getAvailableTemplates() {
        return {
            thumbnails: Object.keys(this.thumbnailTemplates).map(key => ({
                id: key,
                ...this.thumbnailTemplates[key]
            })),
            videos: Object.keys(this.videoTemplates).map(key => ({
                id: key,
                ...this.videoTemplates[key]
            }))
        };
    }

    /**
     * Clean up old generated files
     * @param {number} maxAge - Maximum age in milliseconds
     */
    async cleanupOldFiles(maxAge = 24 * 60 * 60 * 1000) { // 24 hours default
        try {
            const directories = [this.thumbnailsDir, this.videosDir];
            const now = Date.now();
            let cleanedCount = 0;

            for (const dir of directories) {
                const files = fs.readdirSync(dir);
                
                for (const file of files) {
                    const filePath = path.join(dir, file);
                    const stats = fs.statSync(filePath);
                    
                    if (now - stats.mtime.getTime() > maxAge) {
                        fs.unlinkSync(filePath);
                        cleanedCount++;
                    }
                }
            }

            logger.info(`🧹 Cleaned up ${cleanedCount} old generated files`);
            return cleanedCount;

        } catch (error) {
            logger.error('Error cleaning up old files:', error);
            throw error;
        }
    }
}

module.exports = { AdvancedVideoEditor };