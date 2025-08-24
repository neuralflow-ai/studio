const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { AdvancedVideoEditor } = require('../utils/advanced-video-editor');
const logger = require('../utils/logger');

const router = express.Router();
const videoEditor = new AdvancedVideoEditor();

// Configure multer for file uploads
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        const uploadDir = path.join(__dirname, '..', 'uploads');
        if (!fs.existsSync(uploadDir)) {
            fs.mkdirSync(uploadDir, { recursive: true });
        }
        cb(null, uploadDir);
    },
    filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname));
    }
});

const upload = multer({ 
    storage,
    limits: {
        fileSize: 100 * 1024 * 1024 // 100MB limit
    },
    fileFilter: (req, file, cb) => {
        const allowedTypes = /jpeg|jpg|png|gif|mp4|avi|mov|wmv|flv|webm/;
        const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
        const mimetype = allowedTypes.test(file.mimetype);
        
        if (mimetype && extname) {
            return cb(null, true);
        } else {
            cb(new Error('Only image and video files are allowed'));
        }
    }
});

/**
 * Generate advanced thumbnail
 * POST /api/video/thumbnail/generate
 */
router.post('/thumbnail/generate', async (req, res) => {
    try {
        const {
            text,
            template = 'breaking',
            width = 1920,
            height = 1080,
            backgroundImage = null,
            outputName = null
        } = req.body;

        if (!text) {
            return res.status(400).json({
                success: false,
                error: 'Text is required for thumbnail generation'
            });
        }

        const thumbnailInfo = await videoEditor.generateAdvancedThumbnail({
            text,
            template,
            width: parseInt(width),
            height: parseInt(height),
            backgroundImage,
            outputName
        });

        res.json({
            success: true,
            data: thumbnailInfo,
            message: 'Thumbnail generated successfully'
        });

    } catch (error) {
        logger.error('Error in thumbnail generation endpoint:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

/**
 * Generate thumbnail with uploaded background
 * POST /api/video/thumbnail/generate-with-upload
 */
router.post('/thumbnail/generate-with-upload', upload.single('background'), async (req, res) => {
    try {
        const {
            text,
            template = 'breaking',
            width = 1920,
            height = 1080,
            outputName = null
        } = req.body;

        if (!text) {
            return res.status(400).json({
                success: false,
                error: 'Text is required for thumbnail generation'
            });
        }

        const backgroundImage = req.file ? req.file.path : null;

        const thumbnailInfo = await videoEditor.generateAdvancedThumbnail({
            text,
            template,
            width: parseInt(width),
            height: parseInt(height),
            backgroundImage,
            outputName
        });

        // Clean up uploaded file if it was used
        if (backgroundImage && fs.existsSync(backgroundImage)) {
            fs.unlinkSync(backgroundImage);
        }

        res.json({
            success: true,
            data: thumbnailInfo,
            message: 'Thumbnail generated successfully with uploaded background'
        });

    } catch (error) {
        logger.error('Error in thumbnail generation with upload:', error);
        
        // Clean up uploaded file on error
        if (req.file && fs.existsSync(req.file.path)) {
            fs.unlinkSync(req.file.path);
        }
        
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

/**
 * Create video intro/outro
 * POST /api/video/intro/create
 */
router.post('/intro/create', async (req, res) => {
    try {
        const {
            title,
            subtitle = '',
            template = 'intro',
            duration = 3,
            outputName = null
        } = req.body;

        if (!title) {
            return res.status(400).json({
                success: false,
                error: 'Title is required for video intro creation'
            });
        }

        const videoInfo = await videoEditor.createVideoIntro({
            title,
            subtitle,
            template,
            duration: parseInt(duration),
            outputName
        });

        res.json({
            success: true,
            data: videoInfo,
            message: 'Video intro created successfully'
        });

    } catch (error) {
        logger.error('Error in video intro creation:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

/**
 * Add lower third to video
 * POST /api/video/lower-third/add
 */
router.post('/lower-third/add', upload.single('video'), async (req, res) => {
    try {
        const {
            text,
            subtitle = '',
            startTime = 0,
            duration = 5,
            outputName = null
        } = req.body;

        if (!text) {
            return res.status(400).json({
                success: false,
                error: 'Text is required for lower third'
            });
        }

        if (!req.file) {
            return res.status(400).json({
                success: false,
                error: 'Video file is required'
            });
        }

        const videoInfo = await videoEditor.addLowerThird({
            inputVideoPath: req.file.path,
            text,
            subtitle,
            startTime: parseFloat(startTime),
            duration: parseInt(duration),
            outputName
        });

        // Clean up uploaded file
        if (fs.existsSync(req.file.path)) {
            fs.unlinkSync(req.file.path);
        }

        res.json({
            success: true,
            data: videoInfo,
            message: 'Lower third added successfully'
        });

    } catch (error) {
        logger.error('Error adding lower third:', error);
        
        // Clean up uploaded file on error
        if (req.file && fs.existsSync(req.file.path)) {
            fs.unlinkSync(req.file.path);
        }
        
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

/**
 * Extract thumbnail from video
 * POST /api/video/thumbnail/extract
 */
router.post('/thumbnail/extract', upload.single('video'), async (req, res) => {
    try {
        const {
            timeOffset = '00:00:01',
            outputName = null
        } = req.body;

        if (!req.file) {
            return res.status(400).json({
                success: false,
                error: 'Video file is required'
            });
        }

        const thumbnailInfo = await videoEditor.extractVideoThumbnail({
            videoPath: req.file.path,
            timeOffset,
            outputName
        });

        // Clean up uploaded file
        if (fs.existsSync(req.file.path)) {
            fs.unlinkSync(req.file.path);
        }

        res.json({
            success: true,
            data: thumbnailInfo,
            message: 'Thumbnail extracted successfully'
        });

    } catch (error) {
        logger.error('Error extracting thumbnail:', error);
        
        // Clean up uploaded file on error
        if (req.file && fs.existsSync(req.file.path)) {
            fs.unlinkSync(req.file.path);
        }
        
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

/**
 * Get video information
 * POST /api/video/info
 */
router.post('/info', upload.single('video'), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({
                success: false,
                error: 'Video file is required'
            });
        }

        const videoInfo = await videoEditor.getVideoInfo(req.file.path);

        // Clean up uploaded file
        if (fs.existsSync(req.file.path)) {
            fs.unlinkSync(req.file.path);
        }

        res.json({
            success: true,
            data: videoInfo,
            message: 'Video information retrieved successfully'
        });

    } catch (error) {
        logger.error('Error getting video info:', error);
        
        // Clean up uploaded file on error
        if (req.file && fs.existsSync(req.file.path)) {
            fs.unlinkSync(req.file.path);
        }
        
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

/**
 * Get available templates
 * GET /api/video/templates
 */
router.get('/templates', (req, res) => {
    try {
        const templates = videoEditor.getAvailableTemplates();
        
        res.json({
            success: true,
            data: templates,
            message: 'Templates retrieved successfully'
        });

    } catch (error) {
        logger.error('Error getting templates:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

/**
 * Clean up old files
 * POST /api/video/cleanup
 */
router.post('/cleanup', async (req, res) => {
    try {
        const { maxAge = 24 * 60 * 60 * 1000 } = req.body; // 24 hours default
        
        const cleanedCount = await videoEditor.cleanupOldFiles(parseInt(maxAge));
        
        res.json({
            success: true,
            data: { cleanedCount },
            message: `Cleaned up ${cleanedCount} old files`
        });

    } catch (error) {
        logger.error('Error cleaning up files:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

/**
 * List generated files
 * GET /api/video/files
 */
router.get('/files', (req, res) => {
    try {
        const { type = 'all' } = req.query;
        const files = [];
        
        const thumbnailsDir = path.join(__dirname, '..', 'public', 'generated', 'thumbnails');
        const videosDir = path.join(__dirname, '..', 'public', 'generated', 'videos');
        
        if (type === 'all' || type === 'thumbnails') {
            if (fs.existsSync(thumbnailsDir)) {
                const thumbnailFiles = fs.readdirSync(thumbnailsDir).map(file => {
                    const filePath = path.join(thumbnailsDir, file);
                    const stats = fs.statSync(filePath);
                    return {
                        name: file,
                        type: 'thumbnail',
                        url: `/generated/thumbnails/${file}`,
                        size: stats.size,
                        createdAt: stats.birthtime,
                        modifiedAt: stats.mtime
                    };
                });
                files.push(...thumbnailFiles);
            }
        }
        
        if (type === 'all' || type === 'videos') {
            if (fs.existsSync(videosDir)) {
                const videoFiles = fs.readdirSync(videosDir).map(file => {
                    const filePath = path.join(videosDir, file);
                    const stats = fs.statSync(filePath);
                    return {
                        name: file,
                        type: 'video',
                        url: `/generated/videos/${file}`,
                        size: stats.size,
                        createdAt: stats.birthtime,
                        modifiedAt: stats.mtime
                    };
                });
                files.push(...videoFiles);
            }
        }
        
        // Sort by creation date (newest first)
        files.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
        
        res.json({
            success: true,
            data: {
                files,
                total: files.length,
                thumbnails: files.filter(f => f.type === 'thumbnail').length,
                videos: files.filter(f => f.type === 'video').length
            },
            message: 'Files retrieved successfully'
        });

    } catch (error) {
        logger.error('Error listing files:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// Error handling middleware for multer
router.use((error, req, res, next) => {
    if (error instanceof multer.MulterError) {
        if (error.code === 'LIMIT_FILE_SIZE') {
            return res.status(400).json({
                success: false,
                error: 'File too large. Maximum size is 100MB.'
            });
        }
    }
    
    if (error.message === 'Only image and video files are allowed') {
        return res.status(400).json({
            success: false,
            error: error.message
        });
    }
    
    next(error);
});

module.exports = router;