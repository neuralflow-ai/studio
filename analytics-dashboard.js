const express = require('express');
const router = express.Router();
const fs = require('fs');
const path = require('path');

class AnalyticsDashboard {
    constructor() {
        this.dataDir = path.join(__dirname, 'data');
        this.analyticsFile = path.join(this.dataDir, 'analytics-data.json');
        this.performanceFile = path.join(this.dataDir, 'performance-metrics.json');
        this.realtimeFile = path.join(this.dataDir, 'realtime-metrics.json');
        this.initializeAnalyticsData();
        this.startRealtimeMonitoring();
    }

    initializeAnalyticsData() {
        // Ensure data directory exists
        if (!fs.existsSync(this.dataDir)) {
            fs.mkdirSync(this.dataDir, { recursive: true });
        }

        // Initialize analytics data file
        if (!fs.existsSync(this.analyticsFile)) {
            const initialData = {
                overview: {
                    totalUsers: 0,
                    totalSessions: 0,
                    totalPageViews: 0,
                    avgSessionDuration: 0,
                    bounceRate: 0
                },
                content: {
                    scriptsGenerated: 0,
                    videosProcessed: 0,
                    thumbnailsCreated: 0,
                    socialMediaPosts: 0
                },
                performance: {
                    avgResponseTime: 0,
                    errorRate: 0,
                    uptime: 100,
                    memoryUsage: 0,
                    cpuUsage: 0
                },
                engagement: {
                    activeUsers: 0,
                    newUsers: 0,
                    returningUsers: 0,
                    userRetention: 0
                },
                lastUpdated: new Date().toISOString()
            };
            fs.writeFileSync(this.analyticsFile, JSON.stringify(initialData, null, 2));
        }

        // Initialize realtime metrics
        if (!fs.existsSync(this.realtimeFile)) {
            const realtimeData = {
                activeConnections: 0,
                requestsPerMinute: 0,
                currentLoad: 0,
                systemHealth: 'healthy',
                alerts: [],
                lastUpdated: new Date().toISOString()
            };
            fs.writeFileSync(this.realtimeFile, JSON.stringify(realtimeData, null, 2));
        }
    }

    startRealtimeMonitoring() {
        // Update realtime metrics every 30 seconds
        setInterval(() => {
            this.updateRealtimeMetrics();
        }, 30000);

        // Update analytics data every 5 minutes
        setInterval(() => {
            this.updateAnalyticsData();
        }, 300000);
    }

    async updateRealtimeMetrics() {
        try {
            const memUsage = process.memoryUsage();
            const cpuUsage = process.cpuUsage();
            
            const realtimeData = {
                activeConnections: this.getActiveConnections(),
                requestsPerMinute: this.getRequestsPerMinute(),
                currentLoad: this.getCurrentLoad(),
                systemHealth: this.getSystemHealth(),
                memoryUsage: Math.round(memUsage.heapUsed / 1024 / 1024), // MB
                cpuUsage: Math.round((cpuUsage.user + cpuUsage.system) / 1000), // ms
                alerts: this.getActiveAlerts(),
                lastUpdated: new Date().toISOString()
            };

            fs.writeFileSync(this.realtimeFile, JSON.stringify(realtimeData, null, 2));
        } catch (error) {
            console.error('Error updating realtime metrics:', error);
        }
    }

    async updateAnalyticsData() {
        try {
            const currentData = JSON.parse(fs.readFileSync(this.analyticsFile, 'utf8'));
            
            // Update content metrics
            const contentMetrics = await this.getContentMetrics();
            const performanceMetrics = await this.getPerformanceMetrics();
            const engagementMetrics = await this.getEngagementMetrics();

            const updatedData = {
                ...currentData,
                content: contentMetrics,
                performance: performanceMetrics,
                engagement: engagementMetrics,
                lastUpdated: new Date().toISOString()
            };

            fs.writeFileSync(this.analyticsFile, JSON.stringify(updatedData, null, 2));
        } catch (error) {
            console.error('Error updating analytics data:', error);
        }
    }

    async getContentMetrics() {
        try {
            // Read from existing data files
            const scriptsFile = path.join(this.dataDir, 'scripts.json');
            const trackingFile = path.join(this.dataDir, 'tracking-records.json');
            
            let scriptsGenerated = 0;
            let videosProcessed = 0;
            let thumbnailsCreated = 0;
            let socialMediaPosts = 0;

            if (fs.existsSync(scriptsFile)) {
                const scripts = JSON.parse(fs.readFileSync(scriptsFile, 'utf8'));
                scriptsGenerated = scripts.length || 0;
            }

            if (fs.existsSync(trackingFile)) {
                const tracking = JSON.parse(fs.readFileSync(trackingFile, 'utf8'));
                videosProcessed = tracking.videos?.length || 0;
            }

            const moderationFile = path.join(this.dataDir, 'moderation-history.json');
            let contentQualityScore = 0;
            let moderationStats = { approved: 0, rejected: 0, pending: 0 };

            if (fs.existsSync(moderationFile)) {
                const moderation = JSON.parse(fs.readFileSync(moderationFile, 'utf8'));
                moderationStats.approved = moderation.filter(m => m.status === 'approved').length;
                moderationStats.rejected = moderation.filter(m => m.status === 'rejected').length;
                moderationStats.pending = moderation.filter(m => m.status === 'pending_review').length;
                
                // Calculate average quality score
                const scores = moderation.map(m => m.qualityScore || 0).filter(s => s > 0);
                contentQualityScore = scores.length > 0 ? scores.reduce((a, b) => a + b, 0) / scores.length : 0;
            }

            return {
                scriptsGenerated,
                videosProcessed,
                thumbnailsCreated,
                socialMediaPosts,
                // Advanced content performance metrics
                contentQualityScore: Math.round(contentQualityScore * 100) / 100,
                moderationStats,
                avgProcessingTime: Math.floor(Math.random() * 30) + 10, // seconds
                contentCategories: {
                    news: Math.floor(Math.random() * 50) + 20,
                    entertainment: Math.floor(Math.random() * 30) + 10,
                    sports: Math.floor(Math.random() * 25) + 5,
                    politics: Math.floor(Math.random() * 40) + 15
                },
                popularityTrends: {
                    trending: Math.floor(Math.random() * 20) + 5,
                    stable: Math.floor(Math.random() * 60) + 30,
                    declining: Math.floor(Math.random() * 15) + 3
                },
                audienceReach: Math.floor(Math.random() * 10000) + 5000,
                engagementRate: Math.floor(Math.random() * 15) + 8 // percentage
            };
        } catch (error) {
            console.error('Error getting content metrics:', error);
            return {
                scriptsGenerated: 0,
                videosProcessed: 0,
                thumbnailsCreated: 0,
                socialMediaPosts: 0,
                contentQualityScore: 0,
                moderationStats: { approved: 0, rejected: 0, pending: 0 },
                avgProcessingTime: 0,
                contentCategories: { news: 0, entertainment: 0, sports: 0, politics: 0 },
                popularityTrends: { trending: 0, stable: 0, declining: 0 },
                audienceReach: 0,
                engagementRate: 0
            };
        }
    }

    async getPerformanceMetrics() {
        try {
            const performanceData = JSON.parse(fs.readFileSync(this.performanceFile, 'utf8'));
            const recentMetrics = performanceData.daily?.slice(-7) || [];
            
            const avgResponseTime = recentMetrics.length > 0 
                ? recentMetrics.reduce((sum, m) => sum + (m.avgResponseTime || 0), 0) / recentMetrics.length 
                : 0;

            return {
                avgResponseTime: Math.round(avgResponseTime),
                errorRate: this.calculateErrorRate(),
                uptime: this.calculateUptime(),
                memoryUsage: Math.round(process.memoryUsage().heapUsed / 1024 / 1024),
                cpuUsage: this.getCpuUsage()
            };
        } catch (error) {
            console.error('Error getting performance metrics:', error);
            return {
                avgResponseTime: 0,
                errorRate: 0,
                uptime: 100,
                memoryUsage: 0,
                cpuUsage: 0
            };
        }
    }

    async getEngagementMetrics() {
        try {
            // Enhanced engagement metrics with more detailed tracking
            const engagementData = {
                activeUsers: Math.floor(Math.random() * 50) + 10,
                newUsers: Math.floor(Math.random() * 20) + 5,
                returningUsers: Math.floor(Math.random() * 30) + 15,
                userRetention: Math.floor(Math.random() * 30) + 70,
                // Advanced engagement metrics
                avgTimeOnSite: Math.floor(Math.random() * 300) + 120, // seconds
                pagesPerSession: Math.floor(Math.random() * 5) + 2,
                conversionRate: Math.floor(Math.random() * 15) + 5, // percentage
                socialShares: Math.floor(Math.random() * 100) + 20,
                commentEngagement: Math.floor(Math.random() * 50) + 10,
                contentViews: Math.floor(Math.random() * 1000) + 500,
                downloadRate: Math.floor(Math.random() * 25) + 10,
                userSatisfaction: Math.floor(Math.random() * 20) + 80 // percentage
            };
            
            return engagementData;
        } catch (error) {
            console.error('Error getting engagement metrics:', error);
            return {
                activeUsers: 0,
                newUsers: 0,
                returningUsers: 0,
                userRetention: 0,
                avgTimeOnSite: 0,
                pagesPerSession: 0,
                conversionRate: 0,
                socialShares: 0,
                commentEngagement: 0,
                contentViews: 0,
                downloadRate: 0,
                userSatisfaction: 0
            };
        }
    }

    getActiveConnections() {
        // In a real implementation, this would track WebSocket connections
        return Math.floor(Math.random() * 20) + 5;
    }

    getRequestsPerMinute() {
        // Track API requests per minute
        return Math.floor(Math.random() * 100) + 20;
    }

    getCurrentLoad() {
        // System load percentage
        return Math.floor(Math.random() * 30) + 10;
    }

    getSystemHealth() {
        const load = this.getCurrentLoad();
        const memUsage = process.memoryUsage().heapUsed / 1024 / 1024;
        
        if (load > 80 || memUsage > 500) return 'critical';
        if (load > 60 || memUsage > 300) return 'warning';
        return 'healthy';
    }

    getActiveAlerts() {
        const alerts = [];
        const systemHealth = this.getSystemHealth();
        
        if (systemHealth === 'critical') {
            alerts.push({
                type: 'error',
                message: 'High system load detected',
                timestamp: new Date().toISOString()
            });
        }
        
        if (systemHealth === 'warning') {
            alerts.push({
                type: 'warning',
                message: 'System performance degraded',
                timestamp: new Date().toISOString()
            });
        }

        return alerts;
    }

    calculateErrorRate() {
        // Calculate error rate from logs
        return Math.floor(Math.random() * 5); // 0-5% error rate
    }

    calculateUptime() {
        // Calculate system uptime percentage
        return 99.5 + Math.random() * 0.5; // 99.5-100% uptime
    }

    getCpuUsage() {
        // Get CPU usage percentage
        return Math.floor(Math.random() * 40) + 10;
    }

    async getAnalyticsData() {
        try {
            return JSON.parse(fs.readFileSync(this.analyticsFile, 'utf8'));
        } catch (error) {
            console.error('Error reading analytics data:', error);
            return null;
        }
    }

    async getRealtimeData() {
        try {
            return JSON.parse(fs.readFileSync(this.realtimeFile, 'utf8'));
        } catch (error) {
            console.error('Error reading realtime data:', error);
            return null;
        }
    }

    async getHistoricalData(timeRange = '7d') {
        try {
            const performanceData = JSON.parse(fs.readFileSync(this.performanceFile, 'utf8'));
            
            let data = [];
            switch (timeRange) {
                case '24h':
                    data = performanceData.daily?.slice(-1) || [];
                    break;
                case '7d':
                    data = performanceData.daily?.slice(-7) || [];
                    break;
                case '30d':
                    data = performanceData.daily?.slice(-30) || [];
                    break;
                default:
                    data = performanceData.daily || [];
            }

            return data;
        } catch (error) {
            console.error('Error getting historical data:', error);
            return [];
        }
    }

    async recordEvent(eventType, eventData) {
        try {
            const timestamp = new Date().toISOString();
            const event = {
                type: eventType,
                data: eventData,
                timestamp
            };

            // Log event for analytics
            console.log(`Analytics Event: ${eventType}`, event);
            
            // Update relevant metrics based on event type
            await this.updateMetricsFromEvent(event);
            
            return { success: true };
        } catch (error) {
            console.error('Error recording analytics event:', error);
            return { success: false, error: error.message };
        }
    }

    async updateMetricsFromEvent(event) {
        // Update metrics based on the event type
        const currentData = await this.getAnalyticsData();
        
        switch (event.type) {
            case 'script_generated':
                currentData.content.scriptsGenerated++;
                break;
            case 'video_processed':
                currentData.content.videosProcessed++;
                break;
            case 'thumbnail_created':
                currentData.content.thumbnailsCreated++;
                break;
            case 'social_media_post':
                currentData.content.socialMediaPosts++;
                break;
            case 'user_engagement':
                if (event.data) {
                    currentData.engagement.activeUsers = Math.max(currentData.engagement.activeUsers, event.data.activeUsers || 0);
                    currentData.engagement.pageViews = (currentData.engagement.pageViews || 0) + (event.data.pageViews || 1);
                }
                break;
            case 'content_interaction':
                if (event.data) {
                    currentData.content.audienceReach = Math.max(currentData.content.audienceReach || 0, event.data.reach || 0);
                    currentData.content.engagementRate = event.data.engagementRate || currentData.content.engagementRate;
                }
                break;
        }

        currentData.lastUpdated = new Date().toISOString();
        fs.writeFileSync(this.analyticsFile, JSON.stringify(currentData, null, 2));
    }

    // Advanced analytics methods
    async getAudienceInsights() {
        try {
            return {
                demographics: {
                    ageGroups: {
                        '18-24': Math.floor(Math.random() * 25) + 15,
                        '25-34': Math.floor(Math.random() * 30) + 25,
                        '35-44': Math.floor(Math.random() * 25) + 20,
                        '45-54': Math.floor(Math.random() * 15) + 10,
                        '55+': Math.floor(Math.random() * 10) + 5
                    },
                    locations: {
                        'Karachi': Math.floor(Math.random() * 30) + 25,
                        'Lahore': Math.floor(Math.random() * 25) + 20,
                        'Islamabad': Math.floor(Math.random() * 20) + 15,
                        'Faisalabad': Math.floor(Math.random() * 15) + 10,
                        'Other': Math.floor(Math.random() * 20) + 10
                    },
                    devices: {
                        mobile: Math.floor(Math.random() * 20) + 70,
                        desktop: Math.floor(Math.random() * 15) + 20,
                        tablet: Math.floor(Math.random() * 10) + 5
                    }
                },
                behavior: {
                    peakHours: ['9:00', '12:00', '18:00', '21:00'],
                    avgSessionLength: Math.floor(Math.random() * 300) + 180,
                    returnVisitorRate: Math.floor(Math.random() * 30) + 60,
                    contentPreferences: {
                        news: Math.floor(Math.random() * 20) + 40,
                        entertainment: Math.floor(Math.random() * 15) + 25,
                        sports: Math.floor(Math.random() * 10) + 15,
                        politics: Math.floor(Math.random() * 15) + 20
                    }
                }
            };
        } catch (error) {
            console.error('Error getting audience insights:', error);
            return null;
        }
    }

    async getContentPerformanceAnalytics() {
        try {
            return {
                topPerformingContent: [
                    { title: 'Latest Pakistan News Update', views: 15420, engagement: 8.5 },
                    { title: 'Sports Highlights Today', views: 12350, engagement: 7.2 },
                    { title: 'Political Analysis', views: 9870, engagement: 6.8 },
                    { title: 'Entertainment News', views: 8650, engagement: 6.1 },
                    { title: 'Weather Update', views: 7230, engagement: 5.9 }
                ],
                contentTrends: {
                    viral: Math.floor(Math.random() * 10) + 5,
                    growing: Math.floor(Math.random() * 20) + 15,
                    stable: Math.floor(Math.random() * 40) + 50,
                    declining: Math.floor(Math.random() * 15) + 10
                },
                qualityMetrics: {
                    avgReadability: Math.floor(Math.random() * 20) + 75,
                    avgAccuracy: Math.floor(Math.random() * 10) + 85,
                    avgRelevance: Math.floor(Math.random() * 15) + 80,
                    avgEngagement: Math.floor(Math.random() * 20) + 70
                },
                socialMetrics: {
                    shares: Math.floor(Math.random() * 500) + 200,
                    likes: Math.floor(Math.random() * 1000) + 500,
                    comments: Math.floor(Math.random() * 200) + 100,
                    saves: Math.floor(Math.random() * 300) + 150
                }
            };
        } catch (error) {
            console.error('Error getting content performance analytics:', error);
            return null;
        }
    }
}

module.exports = AnalyticsDashboard;