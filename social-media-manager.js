const { TwitterApi } = require('twitter-api-v2');
const { FacebookAdsApi, Page } = require('facebook-nodejs-business-sdk');
const { IgApiClient } = require('instagram-private-api');
const cron = require('node-cron');
const moment = require('moment');
const fs = require('fs').promises;
const path = require('path');

class SocialMediaManager {
    constructor() {
        this.scheduledPosts = new Map();
        this.platforms = {
            twitter: null,
            facebook: null,
            instagram: null
        };
        this.initializePlatforms();
        this.loadScheduledPosts();
    }

    async initializePlatforms() {
        try {
            // Initialize Twitter
            if (process.env.TWITTER_API_KEY && process.env.TWITTER_API_SECRET) {
                this.platforms.twitter = new TwitterApi({
                    appKey: process.env.TWITTER_API_KEY,
                    appSecret: process.env.TWITTER_API_SECRET,
                    accessToken: process.env.TWITTER_ACCESS_TOKEN,
                    accessSecret: process.env.TWITTER_ACCESS_SECRET,
                });
                console.log('✅ Twitter API initialized');
            }

            // Initialize Facebook
            if (process.env.FACEBOOK_ACCESS_TOKEN) {
                FacebookAdsApi.init(process.env.FACEBOOK_ACCESS_TOKEN);
                console.log('✅ Facebook API initialized');
            }

            // Initialize Instagram
            if (process.env.INSTAGRAM_USERNAME && process.env.INSTAGRAM_PASSWORD) {
                this.platforms.instagram = new IgApiClient();
                await this.platforms.instagram.simulate.preLoginFlow();
                await this.platforms.instagram.account.login(
                    process.env.INSTAGRAM_USERNAME,
                    process.env.INSTAGRAM_PASSWORD
                );
                console.log('✅ Instagram API initialized');
            }
        } catch (error) {
            console.error('❌ Error initializing social media platforms:', error.message);
        }
    }

    async postToTwitter(content, mediaPath = null) {
        try {
            if (!this.platforms.twitter) {
                throw new Error('Twitter not initialized');
            }

            let mediaId = null;
            if (mediaPath && await this.fileExists(mediaPath)) {
                const mediaData = await fs.readFile(mediaPath);
                const uploadResult = await this.platforms.twitter.v1.uploadMedia(mediaData, {
                    mimeType: this.getMimeType(mediaPath)
                });
                mediaId = uploadResult;
            }

            const tweetOptions = {
                text: content
            };

            if (mediaId) {
                tweetOptions.media = { media_ids: [mediaId] };
            }

            const result = await this.platforms.twitter.v2.tweet(tweetOptions);
            console.log('✅ Posted to Twitter:', result.data.id);
            return { success: true, platform: 'twitter', postId: result.data.id };
        } catch (error) {
            console.error('❌ Twitter posting error:', error.message);
            return { success: false, platform: 'twitter', error: error.message };
        }
    }

    async postToFacebook(content, mediaPath = null, pageId = null) {
        try {
            if (!process.env.FACEBOOK_ACCESS_TOKEN) {
                throw new Error('Facebook not initialized');
            }

            const page = new Page(pageId || process.env.FACEBOOK_PAGE_ID);
            const postData = {
                message: content,
                access_token: process.env.FACEBOOK_ACCESS_TOKEN
            };

            if (mediaPath && await this.fileExists(mediaPath)) {
                const mediaData = await fs.readFile(mediaPath);
                postData.source = mediaData;
            }

            const result = await page.createPhoto([], postData);
            console.log('✅ Posted to Facebook:', result.id);
            return { success: true, platform: 'facebook', postId: result.id };
        } catch (error) {
            console.error('❌ Facebook posting error:', error.message);
            return { success: false, platform: 'facebook', error: error.message };
        }
    }

    async postToInstagram(content, mediaPath) {
        try {
            if (!this.platforms.instagram || !mediaPath) {
                throw new Error('Instagram not initialized or no media provided');
            }

            if (!await this.fileExists(mediaPath)) {
                throw new Error('Media file not found');
            }

            const result = await this.platforms.instagram.publish.photo({
                file: await fs.readFile(mediaPath),
                caption: content
            });

            console.log('✅ Posted to Instagram:', result.media.id);
            return { success: true, platform: 'instagram', postId: result.media.id };
        } catch (error) {
            console.error('❌ Instagram posting error:', error.message);
            return { success: false, platform: 'instagram', error: error.message };
        }
    }

    async schedulePost(platforms, content, mediaPath, scheduledTime, postId = null) {
        const id = postId || this.generatePostId();
        const scheduledPost = {
            id,
            platforms: Array.isArray(platforms) ? platforms : [platforms],
            content,
            mediaPath,
            scheduledTime: moment(scheduledTime),
            status: 'scheduled',
            createdAt: moment(),
            results: []
        };

        this.scheduledPosts.set(id, scheduledPost);
        await this.saveScheduledPosts();

        // Schedule the cron job
        const cronTime = this.convertToCronTime(scheduledTime);
        const job = cron.schedule(cronTime, async () => {
            await this.executeScheduledPost(id);
            job.stop();
        }, {
            scheduled: false
        });

        job.start();
        console.log(`📅 Post scheduled for ${moment(scheduledTime).format('YYYY-MM-DD HH:mm:ss')}`);
        
        return { success: true, postId: id, scheduledTime: scheduledPost.scheduledTime };
    }

    async executeScheduledPost(postId) {
        const post = this.scheduledPosts.get(postId);
        if (!post) {
            console.error('❌ Scheduled post not found:', postId);
            return;
        }

        console.log(`🚀 Executing scheduled post: ${postId}`);
        post.status = 'executing';
        
        for (const platform of post.platforms) {
            let result;
            switch (platform.toLowerCase()) {
                case 'twitter':
                    result = await this.postToTwitter(post.content, post.mediaPath);
                    break;
                case 'facebook':
                    result = await this.postToFacebook(post.content, post.mediaPath);
                    break;
                case 'instagram':
                    result = await this.postToInstagram(post.content, post.mediaPath);
                    break;
                default:
                    result = { success: false, platform, error: 'Unknown platform' };
            }
            post.results.push(result);
        }

        post.status = 'completed';
        post.executedAt = moment();
        await this.saveScheduledPosts();
        
        console.log(`✅ Scheduled post completed: ${postId}`);
    }

    async postImmediately(platforms, content, mediaPath = null) {
        const results = [];
        const platformList = Array.isArray(platforms) ? platforms : [platforms];
        
        for (const platform of platformList) {
            let result;
            switch (platform.toLowerCase()) {
                case 'twitter':
                    result = await this.postToTwitter(content, mediaPath);
                    break;
                case 'facebook':
                    result = await this.postToFacebook(content, mediaPath);
                    break;
                case 'instagram':
                    result = await this.postToInstagram(content, mediaPath);
                    break;
                default:
                    result = { success: false, platform, error: 'Unknown platform' };
            }
            results.push(result);
        }
        
        return results;
    }

    async getScheduledPosts(status = null) {
        const posts = Array.from(this.scheduledPosts.values());
        if (status) {
            return posts.filter(post => post.status === status);
        }
        return posts;
    }

    async cancelScheduledPost(postId) {
        const post = this.scheduledPosts.get(postId);
        if (!post) {
            return { success: false, error: 'Post not found' };
        }

        if (post.status === 'completed') {
            return { success: false, error: 'Post already completed' };
        }

        post.status = 'cancelled';
        await this.saveScheduledPosts();
        
        return { success: true, message: 'Post cancelled successfully' };
    }

    async updateScheduledPost(postId, updates) {
        const post = this.scheduledPosts.get(postId);
        if (!post) {
            return { success: false, error: 'Post not found' };
        }

        if (post.status === 'completed') {
            return { success: false, error: 'Cannot update completed post' };
        }

        // Update allowed fields
        if (updates.content) post.content = updates.content;
        if (updates.mediaPath) post.mediaPath = updates.mediaPath;
        if (updates.scheduledTime) post.scheduledTime = moment(updates.scheduledTime);
        if (updates.platforms) post.platforms = updates.platforms;

        await this.saveScheduledPosts();
        return { success: true, message: 'Post updated successfully' };
    }

    async getPostAnalytics(postId) {
        const post = this.scheduledPosts.get(postId);
        if (!post) {
            return { success: false, error: 'Post not found' };
        }

        const analytics = {
            postId,
            status: post.status,
            platforms: post.platforms,
            scheduledTime: post.scheduledTime,
            executedAt: post.executedAt,
            results: post.results,
            success: post.results.filter(r => r.success).length,
            failed: post.results.filter(r => !r.success).length
        };

        return { success: true, analytics };
    }

    // Utility methods
    generatePostId() {
        return 'post_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
    }

    convertToCronTime(dateTime) {
        const moment_time = moment(dateTime);
        return `${moment_time.second()} ${moment_time.minute()} ${moment_time.hour()} ${moment_time.date()} ${moment_time.month() + 1} *`;
    }

    getMimeType(filePath) {
        const ext = path.extname(filePath).toLowerCase();
        const mimeTypes = {
            '.jpg': 'image/jpeg',
            '.jpeg': 'image/jpeg',
            '.png': 'image/png',
            '.gif': 'image/gif',
            '.mp4': 'video/mp4',
            '.mov': 'video/quicktime'
        };
        return mimeTypes[ext] || 'application/octet-stream';
    }

    async fileExists(filePath) {
        try {
            await fs.access(filePath);
            return true;
        } catch {
            return false;
        }
    }

    async saveScheduledPosts() {
        try {
            const data = JSON.stringify(Array.from(this.scheduledPosts.entries()), null, 2);
            await fs.writeFile(path.join(__dirname, 'data', 'scheduled-posts.json'), data);
        } catch (error) {
            console.error('❌ Error saving scheduled posts:', error.message);
        }
    }

    async loadScheduledPosts() {
        try {
            const dataPath = path.join(__dirname, 'data', 'scheduled-posts.json');
            if (await this.fileExists(dataPath)) {
                const data = await fs.readFile(dataPath, 'utf8');
                const posts = JSON.parse(data);
                this.scheduledPosts = new Map(posts);
                
                // Reschedule pending posts
                for (const [id, post] of this.scheduledPosts) {
                    if (post.status === 'scheduled' && moment(post.scheduledTime).isAfter(moment())) {
                        const cronTime = this.convertToCronTime(post.scheduledTime);
                        const job = cron.schedule(cronTime, async () => {
                            await this.executeScheduledPost(id);
                            job.stop();
                        }, { scheduled: false });
                        job.start();
                    }
                }
                
                console.log(`📅 Loaded ${this.scheduledPosts.size} scheduled posts`);
            }
        } catch (error) {
            console.error('❌ Error loading scheduled posts:', error.message);
        }
    }

    async getStats() {
        const posts = Array.from(this.scheduledPosts.values());
        return {
            total: posts.length,
            scheduled: posts.filter(p => p.status === 'scheduled').length,
            completed: posts.filter(p => p.status === 'completed').length,
            cancelled: posts.filter(p => p.status === 'cancelled').length,
            failed: posts.filter(p => p.status === 'failed').length,
            platforms: {
                twitter: this.platforms.twitter ? 'connected' : 'disconnected',
                facebook: process.env.FACEBOOK_ACCESS_TOKEN ? 'connected' : 'disconnected',
                instagram: this.platforms.instagram ? 'connected' : 'disconnected'
            }
        };
    }
}

module.exports = SocialMediaManager;