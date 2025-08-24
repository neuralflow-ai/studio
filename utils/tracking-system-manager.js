const fs = require('fs');
const path = require('path');

class TrackingSystemManager {
    constructor() {
        this.dataDir = path.join(__dirname, '..', 'data');
        this.trackingFile = path.join(this.dataDir, 'tracking-records.json');
        this.timelineFile = path.join(this.dataDir, 'editing-timeline.json');
        this.uploadsFile = path.join(this.dataDir, 'upload-records.json');
        this.metricsFile = path.join(this.dataDir, 'performance-metrics.json');
        
        this.initializeDataFiles();
    }

    initializeDataFiles() {
        // Ensure data directory exists
        if (!fs.existsSync(this.dataDir)) {
            fs.mkdirSync(this.dataDir, { recursive: true });
        }

        // Initialize tracking records file
        if (!fs.existsSync(this.trackingFile)) {
            const initialData = {
                scripts: [],
                videos: [],
                recordings: [],
                lastUpdated: new Date().toISOString()
            };
            fs.writeFileSync(this.trackingFile, JSON.stringify(initialData, null, 2));
        }

        // Initialize timeline file
        if (!fs.existsSync(this.timelineFile)) {
            const initialTimeline = {
                projects: [],
                milestones: [],
                deadlines: [],
                lastUpdated: new Date().toISOString()
            };
            fs.writeFileSync(this.timelineFile, JSON.stringify(initialTimeline, null, 2));
        }

        // Initialize uploads file
        if (!fs.existsSync(this.uploadsFile)) {
            const initialUploads = {
                uploads: [],
                platforms: ['YouTube', 'Facebook', 'Instagram', 'TikTok', 'Twitter'],
                lastUpdated: new Date().toISOString()
            };
            fs.writeFileSync(this.uploadsFile, JSON.stringify(initialUploads, null, 2));
        }

        // Initialize metrics file
        if (!fs.existsSync(this.metricsFile)) {
            const initialMetrics = {
                daily: [],
                weekly: [],
                monthly: [],
                lastUpdated: new Date().toISOString()
            };
            fs.writeFileSync(this.metricsFile, JSON.stringify(initialMetrics, null, 2));
        }
    }

    // Script Tracking Methods
    async recordScript(scriptData) {
        try {
            const data = JSON.parse(fs.readFileSync(this.trackingFile, 'utf8'));
            
            const scriptRecord = {
                id: this.generateId(),
                title: scriptData.title,
                content: scriptData.content,
                type: scriptData.type || 'monologue',
                status: 'generated',
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
                metadata: {
                    wordCount: scriptData.content ? scriptData.content.split(' ').length : 0,
                    estimatedDuration: this.estimateScriptDuration(scriptData.content),
                    category: scriptData.category || 'general',
                    priority: scriptData.priority || 'medium'
                },
                timeline: {
                    generated: new Date().toISOString(),
                    reviewed: null,
                    approved: null,
                    recorded: null,
                    edited: null,
                    uploaded: null
                }
            };
            
            data.scripts.push(scriptRecord);
            data.lastUpdated = new Date().toISOString();
            
            fs.writeFileSync(this.trackingFile, JSON.stringify(data, null, 2));
            return { success: true, scriptId: scriptRecord.id };
        } catch (error) {
            console.error('Error recording script:', error);
            return { success: false, error: error.message };
        }
    }

    async updateScriptStatus(scriptId, status, notes = '') {
        try {
            const data = JSON.parse(fs.readFileSync(this.trackingFile, 'utf8'));
            const scriptIndex = data.scripts.findIndex(s => s.id === scriptId);
            
            if (scriptIndex === -1) {
                return { success: false, error: 'Script not found' };
            }
            
            data.scripts[scriptIndex].status = status;
            data.scripts[scriptIndex].updatedAt = new Date().toISOString();
            data.scripts[scriptIndex].timeline[status] = new Date().toISOString();
            
            if (notes) {
                if (!data.scripts[scriptIndex].notes) {
                    data.scripts[scriptIndex].notes = [];
                }
                data.scripts[scriptIndex].notes.push({
                    content: notes,
                    timestamp: new Date().toISOString(),
                    status: status
                });
            }
            
            data.lastUpdated = new Date().toISOString();
            fs.writeFileSync(this.trackingFile, JSON.stringify(data, null, 2));
            
            return { success: true };
        } catch (error) {
            console.error('Error updating script status:', error);
            return { success: false, error: error.message };
        }
    }

    // Video Recording Methods
    async recordVideo(videoData) {
        try {
            const data = JSON.parse(fs.readFileSync(this.trackingFile, 'utf8'));
            
            const videoRecord = {
                id: this.generateId(),
                scriptId: videoData.scriptId,
                title: videoData.title,
                duration: videoData.duration,
                format: videoData.format || 'mp4',
                quality: videoData.quality || '1080p',
                status: 'recorded',
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
                metadata: {
                    fileSize: videoData.fileSize,
                    resolution: videoData.resolution,
                    fps: videoData.fps || 30,
                    codec: videoData.codec || 'h264'
                },
                timeline: {
                    recorded: new Date().toISOString(),
                    edited: null,
                    reviewed: null,
                    approved: null,
                    uploaded: null
                }
            };
            
            data.videos.push(videoRecord);
            data.lastUpdated = new Date().toISOString();
            
            fs.writeFileSync(this.trackingFile, JSON.stringify(data, null, 2));
            return { success: true, videoId: videoRecord.id };
        } catch (error) {
            console.error('Error recording video:', error);
            return { success: false, error: error.message };
        }
    }

    // Upload Tracking Methods
    async recordUpload(uploadData) {
        try {
            const data = JSON.parse(fs.readFileSync(this.uploadsFile, 'utf8'));
            
            const uploadRecord = {
                id: this.generateId(),
                videoId: uploadData.videoId,
                platform: uploadData.platform,
                title: uploadData.title,
                description: uploadData.description,
                tags: uploadData.tags || [],
                status: 'uploaded',
                uploadedAt: new Date().toISOString(),
                metadata: {
                    url: uploadData.url,
                    visibility: uploadData.visibility || 'public',
                    category: uploadData.category,
                    thumbnail: uploadData.thumbnail
                },
                analytics: {
                    views: 0,
                    likes: 0,
                    comments: 0,
                    shares: 0,
                    lastUpdated: new Date().toISOString()
                }
            };
            
            data.uploads.push(uploadRecord);
            data.lastUpdated = new Date().toISOString();
            
            fs.writeFileSync(this.uploadsFile, JSON.stringify(data, null, 2));
            return { success: true, uploadId: uploadRecord.id };
        } catch (error) {
            console.error('Error recording upload:', error);
            return { success: false, error: error.message };
        }
    }

    // Timeline Management
    async createProject(projectData) {
        try {
            const data = JSON.parse(fs.readFileSync(this.timelineFile, 'utf8'));
            
            const project = {
                id: this.generateId(),
                name: projectData.name,
                description: projectData.description,
                status: 'planning',
                createdAt: new Date().toISOString(),
                deadline: projectData.deadline,
                phases: [
                    { name: 'Script Generation', status: 'pending', startDate: null, endDate: null },
                    { name: 'Review & Approval', status: 'pending', startDate: null, endDate: null },
                    { name: 'Recording', status: 'pending', startDate: null, endDate: null },
                    { name: 'Editing', status: 'pending', startDate: null, endDate: null },
                    { name: 'Upload & Distribution', status: 'pending', startDate: null, endDate: null }
                ],
                assignedTo: projectData.assignedTo || [],
                priority: projectData.priority || 'medium'
            };
            
            data.projects.push(project);
            data.lastUpdated = new Date().toISOString();
            
            fs.writeFileSync(this.timelineFile, JSON.stringify(data, null, 2));
            return { success: true, projectId: project.id };
        } catch (error) {
            console.error('Error creating project:', error);
            return { success: false, error: error.message };
        }
    }

    // Analytics and Metrics
    async updateMetrics() {
        try {
            const trackingData = JSON.parse(fs.readFileSync(this.trackingFile, 'utf8'));
            const uploadsData = JSON.parse(fs.readFileSync(this.uploadsFile, 'utf8'));
            const timelineData = JSON.parse(fs.readFileSync(this.timelineFile, 'utf8'));
            const metricsData = JSON.parse(fs.readFileSync(this.metricsFile, 'utf8'));
            
            const today = new Date().toISOString().split('T')[0];
            
            const dailyMetrics = {
                date: today,
                scripts: {
                    generated: trackingData.scripts.filter(s => s.createdAt.startsWith(today)).length,
                    completed: trackingData.scripts.filter(s => s.status === 'uploaded' && s.updatedAt.startsWith(today)).length
                },
                videos: {
                    recorded: trackingData.videos.filter(v => v.createdAt.startsWith(today)).length,
                    edited: trackingData.videos.filter(v => v.timeline.edited && v.timeline.edited.startsWith(today)).length
                },
                uploads: {
                    total: uploadsData.uploads.filter(u => u.uploadedAt.startsWith(today)).length,
                    byPlatform: this.getUploadsByPlatform(uploadsData.uploads, today)
                },
                projects: {
                    active: timelineData.projects.filter(p => p.status === 'in-progress').length,
                    completed: timelineData.projects.filter(p => p.status === 'completed' && p.updatedAt && p.updatedAt.startsWith(today)).length
                }
            };
            
            // Update or add daily metrics
            const existingDayIndex = metricsData.daily.findIndex(d => d.date === today);
            if (existingDayIndex >= 0) {
                metricsData.daily[existingDayIndex] = dailyMetrics;
            } else {
                metricsData.daily.push(dailyMetrics);
            }
            
            // Keep only last 30 days
            metricsData.daily = metricsData.daily.slice(-30);
            
            metricsData.lastUpdated = new Date().toISOString();
            fs.writeFileSync(this.metricsFile, JSON.stringify(metricsData, null, 2));
            
            return { success: true };
        } catch (error) {
            console.error('Error updating metrics:', error);
            return { success: false, error: error.message };
        }
    }

    // Getter Methods
    async getTrackingRecords() {
        try {
            return JSON.parse(fs.readFileSync(this.trackingFile, 'utf8'));
        } catch (error) {
            console.error('Error reading tracking records:', error);
            return { scripts: [], videos: [], recordings: [] };
        }
    }

    async getTimeline() {
        try {
            return JSON.parse(fs.readFileSync(this.timelineFile, 'utf8'));
        } catch (error) {
            console.error('Error reading timeline:', error);
            return { projects: [], milestones: [], deadlines: [] };
        }
    }

    async getUploads() {
        try {
            return JSON.parse(fs.readFileSync(this.uploadsFile, 'utf8'));
        } catch (error) {
            console.error('Error reading uploads:', error);
            return { uploads: [], platforms: [] };
        }
    }

    async getMetrics() {
        try {
            return JSON.parse(fs.readFileSync(this.metricsFile, 'utf8'));
        } catch (error) {
            console.error('Error reading metrics:', error);
            return { daily: [], weekly: [], monthly: [] };
        }
    }

    async getStats() {
        try {
            const trackingData = await this.getTrackingRecords();
            const uploadsData = await this.getUploads();
            const timelineData = await this.getTimeline();
            
            return {
                totalScripts: trackingData.scripts.length,
                completedScripts: trackingData.scripts.filter(s => s.status === 'uploaded').length,
                totalVideos: trackingData.videos.length,
                totalUploads: uploadsData.uploads.length,
                activeProjects: timelineData.projects.filter(p => p.status === 'in-progress').length,
                completedProjects: timelineData.projects.filter(p => p.status === 'completed').length
            };
        } catch (error) {
            console.error('Error getting stats:', error);
            return {
                totalScripts: 0,
                completedScripts: 0,
                totalVideos: 0,
                totalUploads: 0,
                activeProjects: 0,
                completedProjects: 0
            };
        }
    }

    // Helper Methods
    generateId() {
        return Date.now().toString(36) + Math.random().toString(36).substr(2);
    }

    estimateScriptDuration(content) {
        if (!content) return 0;
        const wordsPerMinute = 150; // Average speaking rate
        const wordCount = content.split(' ').length;
        return Math.ceil(wordCount / wordsPerMinute);
    }

    getUploadsByPlatform(uploads, date) {
        const platforms = {};
        uploads.filter(u => u.uploadedAt.startsWith(date)).forEach(upload => {
            platforms[upload.platform] = (platforms[upload.platform] || 0) + 1;
        });
        return platforms;
    }
}

module.exports = TrackingSystemManager;