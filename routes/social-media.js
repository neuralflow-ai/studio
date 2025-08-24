const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs').promises;
const SocialMediaManager = require('../social-media-manager');

const router = express.Router();
const socialMediaManager = new SocialMediaManager();

// Configure multer for file uploads
const storage = multer.diskStorage({
    destination: async (req, file, cb) => {
        const uploadDir = path.join(__dirname, '..', 'uploads', 'social-media');
        try {
            await fs.mkdir(uploadDir, { recursive: true });
            cb(null, uploadDir);
        } catch (error) {
            cb(error);
        }
    },
    filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, `social-${uniqueSuffix}${path.extname(file.originalname)}`);
    }
});

const upload = multer({
    storage: storage,
    limits: {
        fileSize: 50 * 1024 * 1024 // 50MB limit
    },
    fileFilter: (req, file, cb) => {
        const allowedTypes = /jpeg|jpg|png|gif|mp4|mov|avi/;
        const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
        const mimetype = allowedTypes.test(file.mimetype);
        
        if (mimetype && extname) {
            return cb(null, true);
        } else {
            cb(new Error('Only image and video files are allowed'));
        }
    }
});

// Get social media statistics
router.get('/stats', async (req, res) => {
    try {
        const stats = await socialMediaManager.getStats();
        res.json({ success: true, stats });
    } catch (error) {
        console.error('Error getting social media stats:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// Post immediately to social media platforms
router.post('/post', upload.single('media'), async (req, res) => {
    try {
        const { platforms, content } = req.body;
        
        if (!platforms || !content) {
            return res.status(400).json({ 
                success: false, 
                error: 'Platforms and content are required' 
            });
        }

        const platformList = JSON.parse(platforms);
        const mediaPath = req.file ? req.file.path : null;
        
        const results = await socialMediaManager.postImmediately(
            platformList, 
            content, 
            mediaPath
        );
        
        res.json({ 
            success: true, 
            message: 'Posts sent to platforms', 
            results 
        });
    } catch (error) {
        console.error('Error posting to social media:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// Schedule a post
router.post('/schedule', upload.single('media'), async (req, res) => {
    try {
        const { platforms, content, scheduledTime } = req.body;
        
        if (!platforms || !content || !scheduledTime) {
            return res.status(400).json({ 
                success: false, 
                error: 'Platforms, content, and scheduled time are required' 
            });
        }

        const platformList = JSON.parse(platforms);
        const mediaPath = req.file ? req.file.path : null;
        
        const result = await socialMediaManager.schedulePost(
            platformList, 
            content, 
            mediaPath, 
            scheduledTime
        );
        
        res.json({ 
            success: true, 
            message: 'Post scheduled successfully', 
            ...result 
        });
    } catch (error) {
        console.error('Error scheduling post:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// Get scheduled posts
router.get('/scheduled', async (req, res) => {
    try {
        const { status } = req.query;
        const posts = await socialMediaManager.getScheduledPosts(status);
        
        res.json({ 
            success: true, 
            posts: posts.map(post => ({
                ...post,
                scheduledTime: post.scheduledTime.format('YYYY-MM-DD HH:mm:ss'),
                createdAt: post.createdAt.format('YYYY-MM-DD HH:mm:ss'),
                executedAt: post.executedAt ? post.executedAt.format('YYYY-MM-DD HH:mm:ss') : null
            }))
        });
    } catch (error) {
        console.error('Error getting scheduled posts:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// Update a scheduled post
router.put('/scheduled/:postId', upload.single('media'), async (req, res) => {
    try {
        const { postId } = req.params;
        const updates = { ...req.body };
        
        if (req.file) {
            updates.mediaPath = req.file.path;
        }
        
        if (updates.platforms) {
            updates.platforms = JSON.parse(updates.platforms);
        }
        
        const result = await socialMediaManager.updateScheduledPost(postId, updates);
        
        res.json(result);
    } catch (error) {
        console.error('Error updating scheduled post:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// Cancel a scheduled post
router.delete('/scheduled/:postId', async (req, res) => {
    try {
        const { postId } = req.params;
        const result = await socialMediaManager.cancelScheduledPost(postId);
        
        res.json(result);
    } catch (error) {
        console.error('Error cancelling scheduled post:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// Get post analytics
router.get('/analytics/:postId', async (req, res) => {
    try {
        const { postId } = req.params;
        const result = await socialMediaManager.getPostAnalytics(postId);
        
        res.json(result);
    } catch (error) {
        console.error('Error getting post analytics:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// Test platform connections
router.get('/test-connections', async (req, res) => {
    try {
        const results = {
            twitter: false,
            facebook: false,
            instagram: false
        };
        
        // Test Twitter connection
        try {
            if (socialMediaManager.platforms.twitter) {
                await socialMediaManager.platforms.twitter.v2.me();
                results.twitter = true;
            }
        } catch (error) {
            console.log('Twitter connection test failed:', error.message);
        }
        
        // Test Facebook connection
        try {
            if (process.env.FACEBOOK_ACCESS_TOKEN) {
                // Simple test - this would need actual API call
                results.facebook = true;
            }
        } catch (error) {
            console.log('Facebook connection test failed:', error.message);
        }
        
        // Test Instagram connection
        try {
            if (socialMediaManager.platforms.instagram) {
                await socialMediaManager.platforms.instagram.user.info(
                    socialMediaManager.platforms.instagram.state.cookieUserId
                );
                results.instagram = true;
            }
        } catch (error) {
            console.log('Instagram connection test failed:', error.message);
        }
        
        res.json({ success: true, connections: results });
    } catch (error) {
        console.error('Error testing connections:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// Get platform templates/suggestions
router.get('/templates', async (req, res) => {
    try {
        const templates = {
            twitter: {
                news: [
                    "🚨 BREAKING: {title}\n\n{summary}\n\n#BreakingNews #Pakistan",
                    "📰 Latest Update: {title}\n\n{summary}\n\nRead more: {link}",
                    "⚡ URGENT: {title}\n\n{summary}\n\n#NewsAlert #Pakistan"
                ],
                general: [
                    "📢 {title}\n\n{content}\n\n#News #Pakistan",
                    "🔥 Trending: {title}\n\n{content}\n\n#Trending",
                    "💡 Did you know? {content}\n\n#FactCheck #Knowledge"
                ]
            },
            facebook: {
                news: [
                    "🚨 BREAKING NEWS 🚨\n\n{title}\n\n{summary}\n\nStay informed with the latest updates. Share your thoughts in the comments below.\n\n#BreakingNews #Pakistan #NewsUpdate",
                    "📰 LATEST UPDATE\n\n{title}\n\n{summary}\n\nWhat are your thoughts on this development? Let us know in the comments!\n\n#News #Pakistan #CurrentAffairs"
                ],
                general: [
                    "{title}\n\n{content}\n\nWe'd love to hear your perspective on this. Share your thoughts below! 👇\n\n#Discussion #Pakistan",
                    "📢 Important Update\n\n{content}\n\nTag someone who should see this!\n\n#Update #Information"
                ]
            },
            instagram: {
                news: [
                    "🚨 BREAKING: {title}\n\n{summary}\n\n#BreakingNews #Pakistan #NewsUpdate #StayInformed #CurrentEvents",
                    "📰 Latest News Alert\n\n{title}\n\n{summary}\n\n#News #Pakistan #Update #Information #Trending"
                ],
                general: [
                    "{title}\n\n{content}\n\n#Pakistan #Information #Update #News #Trending #Daily",
                    "💡 {title}\n\n{content}\n\n#Knowledge #Facts #Pakistan #Education #Awareness"
                ]
            }
        };
        
        res.json({ success: true, templates });
    } catch (error) {
        console.error('Error getting templates:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// Bulk schedule posts
router.post('/bulk-schedule', upload.array('media', 10), async (req, res) => {
    try {
        const { posts } = req.body;
        
        if (!posts) {
            return res.status(400).json({ 
                success: false, 
                error: 'Posts data is required' 
            });
        }
        
        const postsData = JSON.parse(posts);
        const results = [];
        
        for (let i = 0; i < postsData.length; i++) {
            const post = postsData[i];
            const mediaFile = req.files && req.files[i] ? req.files[i].path : null;
            
            try {
                const result = await socialMediaManager.schedulePost(
                    post.platforms,
                    post.content,
                    mediaFile,
                    post.scheduledTime
                );
                results.push({ index: i, ...result });
            } catch (error) {
                results.push({ 
                    index: i, 
                    success: false, 
                    error: error.message 
                });
            }
        }
        
        res.json({ 
            success: true, 
            message: 'Bulk scheduling completed', 
            results 
        });
    } catch (error) {
        console.error('Error bulk scheduling posts:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

module.exports = router;