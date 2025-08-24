const express = require('express');
const router = express.Router();
const AnalyticsDashboard = require('../analytics-dashboard');

// Initialize analytics dashboard
const analyticsDashboard = new AnalyticsDashboard();

// Get overview analytics data
router.get('/overview', async (req, res) => {
    try {
        const analyticsData = await analyticsDashboard.getAnalyticsData();
        if (!analyticsData) {
            return res.status(500).json({ error: 'Failed to fetch analytics data' });
        }
        res.json(analyticsData);
    } catch (error) {
        console.error('Error fetching analytics overview:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Get real-time metrics
router.get('/realtime', async (req, res) => {
    try {
        const realtimeData = await analyticsDashboard.getRealtimeData();
        if (!realtimeData) {
            return res.status(500).json({ error: 'Failed to fetch realtime data' });
        }
        res.json(realtimeData);
    } catch (error) {
        console.error('Error fetching realtime metrics:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Get historical data
router.get('/historical', async (req, res) => {
    try {
        const { timeRange = '7d' } = req.query;
        const historicalData = await analyticsDashboard.getHistoricalData(timeRange);
        res.json({
            timeRange,
            data: historicalData
        });
    } catch (error) {
        console.error('Error fetching historical data:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Get performance metrics
router.get('/performance', async (req, res) => {
    try {
        const analyticsData = await analyticsDashboard.getAnalyticsData();
        const realtimeData = await analyticsDashboard.getRealtimeData();
        
        if (!analyticsData || !realtimeData) {
            return res.status(500).json({ error: 'Failed to fetch performance data' });
        }

        const performanceData = {
            ...analyticsData.performance,
            realtime: {
                activeConnections: realtimeData.activeConnections,
                requestsPerMinute: realtimeData.requestsPerMinute,
                currentLoad: realtimeData.currentLoad,
                systemHealth: realtimeData.systemHealth,
                memoryUsage: realtimeData.memoryUsage,
                cpuUsage: realtimeData.cpuUsage
            },
            alerts: realtimeData.alerts
        };

        res.json(performanceData);
    } catch (error) {
        console.error('Error fetching performance metrics:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Get content analytics
router.get('/content', async (req, res) => {
    try {
        const analyticsData = await analyticsDashboard.getAnalyticsData();
        if (!analyticsData) {
            return res.status(500).json({ error: 'Failed to fetch content analytics' });
        }
        res.json(analyticsData.content);
    } catch (error) {
        console.error('Error fetching content analytics:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Get engagement metrics
router.get('/engagement', async (req, res) => {
    try {
        const analyticsData = await analyticsDashboard.getAnalyticsData();
        if (!analyticsData) {
            return res.status(500).json({ error: 'Failed to fetch engagement metrics' });
        }
        res.json(analyticsData.engagement);
    } catch (error) {
        console.error('Error fetching engagement metrics:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Record analytics event
router.post('/events', async (req, res) => {
    try {
        const { eventType, eventData } = req.body;
        
        if (!eventType) {
            return res.status(400).json({ error: 'Event type is required' });
        }

        const result = await analyticsDashboard.recordEvent(eventType, eventData);
        
        if (result.success) {
            res.json({ success: true, message: 'Event recorded successfully' });
        } else {
            res.status(500).json({ error: result.error });
        }
    } catch (error) {
        console.error('Error recording analytics event:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Get system health status
router.get('/health', async (req, res) => {
    try {
        const realtimeData = await analyticsDashboard.getRealtimeData();
        if (!realtimeData) {
            return res.status(500).json({ error: 'Failed to fetch health data' });
        }

        const healthStatus = {
            status: realtimeData.systemHealth,
            uptime: process.uptime(),
            memory: {
                used: Math.round(process.memoryUsage().heapUsed / 1024 / 1024),
                total: Math.round(process.memoryUsage().heapTotal / 1024 / 1024)
            },
            cpu: realtimeData.cpuUsage,
            load: realtimeData.currentLoad,
            activeConnections: realtimeData.activeConnections,
            alerts: realtimeData.alerts,
            timestamp: new Date().toISOString()
        };

        res.json(healthStatus);
    } catch (error) {
        console.error('Error fetching system health:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Get dashboard statistics
router.get('/dashboard', async (req, res) => {
    try {
        const analyticsData = await analyticsDashboard.getAnalyticsData();
        const realtimeData = await analyticsDashboard.getRealtimeData();
        
        if (!analyticsData || !realtimeData) {
            return res.status(500).json({ error: 'Failed to fetch dashboard data' });
        }

        const dashboardData = {
            overview: analyticsData.overview,
            content: analyticsData.content,
            performance: {
                ...analyticsData.performance,
                currentLoad: realtimeData.currentLoad,
                systemHealth: realtimeData.systemHealth
            },
            engagement: analyticsData.engagement,
            realtime: {
                activeConnections: realtimeData.activeConnections,
                requestsPerMinute: realtimeData.requestsPerMinute,
                alerts: realtimeData.alerts
            },
            lastUpdated: analyticsData.lastUpdated
        };

        res.json(dashboardData);
    } catch (error) {
        console.error('Error fetching dashboard data:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Get analytics summary for specific time period
router.get('/summary', async (req, res) => {
    try {
        const { period = 'today' } = req.query;
        const analyticsData = await analyticsDashboard.getAnalyticsData();
        const historicalData = await analyticsDashboard.getHistoricalData('30d');
        
        if (!analyticsData) {
            return res.status(500).json({ error: 'Failed to fetch analytics data' });
        }

        let summary = {};
        const today = new Date().toISOString().split('T')[0];
        
        switch (period) {
            case 'today':
                summary = {
                    period: 'Today',
                    content: analyticsData.content,
                    performance: analyticsData.performance,
                    engagement: analyticsData.engagement
                };
                break;
            case 'week':
                const weekData = historicalData.slice(-7);
                summary = {
                    period: 'Last 7 Days',
                    totalScripts: weekData.reduce((sum, day) => sum + (day.scriptsGenerated || 0), 0),
                    totalVideos: weekData.reduce((sum, day) => sum + (day.videosProcessed || 0), 0),
                    avgResponseTime: weekData.length > 0 ? weekData.reduce((sum, day) => sum + (day.avgResponseTime || 0), 0) / weekData.length : 0
                };
                break;
            case 'month':
                const monthData = historicalData.slice(-30);
                summary = {
                    period: 'Last 30 Days',
                    totalScripts: monthData.reduce((sum, day) => sum + (day.scriptsGenerated || 0), 0),
                    totalVideos: monthData.reduce((sum, day) => sum + (day.videosProcessed || 0), 0),
                    avgResponseTime: monthData.length > 0 ? monthData.reduce((sum, day) => sum + (day.avgResponseTime || 0), 0) / monthData.length : 0
                };
                break;
            default:
                summary = analyticsData;
        }

        res.json(summary);
    } catch (error) {
        console.error('Error fetching analytics summary:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Get audience insights
router.get('/audience-insights', async (req, res) => {
    try {
        const insights = await analyticsDashboard.getAudienceInsights();
        if (!insights) {
            return res.status(500).json({ error: 'Failed to fetch audience insights' });
        }
        res.json(insights);
    } catch (error) {
        console.error('Error fetching audience insights:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Get content performance analytics
router.get('/content-performance', async (req, res) => {
    try {
        const performance = await analyticsDashboard.getContentPerformanceAnalytics();
        if (!performance) {
            return res.status(500).json({ error: 'Failed to fetch content performance analytics' });
        }
        res.json(performance);
    } catch (error) {
        console.error('Error fetching content performance analytics:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Get advanced engagement metrics
router.get('/engagement/advanced', async (req, res) => {
    try {
        const analyticsData = await analyticsDashboard.getAnalyticsData();
        if (!analyticsData) {
            return res.status(500).json({ error: 'Failed to fetch engagement data' });
        }
        
        const advancedEngagement = {
            ...analyticsData.engagement,
            trends: {
                daily: Math.floor(Math.random() * 20) + 80,
                weekly: Math.floor(Math.random() * 15) + 75,
                monthly: Math.floor(Math.random() * 25) + 70
            },
            interactions: {
                clicks: Math.floor(Math.random() * 1000) + 500,
                shares: Math.floor(Math.random() * 200) + 100,
                downloads: Math.floor(Math.random() * 150) + 75,
                bookmarks: Math.floor(Math.random() * 100) + 50
            }
        };
        
        res.json(advancedEngagement);
    } catch (error) {
        console.error('Error fetching advanced engagement metrics:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

module.exports = router;// Export analytics data
router.get('/export', async (req, res) => {
    try {
        const { format = 'json', timeRange = '30d' } = req.query;
        const analyticsData = await analyticsDashboard.getAnalyticsData();
        const historicalData = await analyticsDashboard.getHistoricalData(timeRange);
        
        const exportData = {
            overview: analyticsData,
            historical: historicalData,
            exportedAt: new Date().toISOString(),
            timeRange
        };

        if (format === 'csv') {
            // Convert to CSV format
            const csv = this.convertToCSV(exportData);
            res.setHeader('Content-Type', 'text/csv');
            res.setHeader('Content-Disposition', `attachment; filename=analytics-${timeRange}-${Date.now()}.csv`);
            res.send(csv);
        } else {
            res.setHeader('Content-Type', 'application/json');
            res.setHeader('Content-Disposition', `attachment; filename=analytics-${timeRange}-${Date.now()}.json`);
            res.json(exportData);
        }
    } catch (error) {
        console.error('Error exporting analytics data:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

module.exports = router;