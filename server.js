const express = require('express');
const WebSocket = require('ws');
const path = require('path');
const fs = require('fs');
const logger = require('./utils/logger');
const errorHandler = require('./utils/error-handler');
const SystemHealthChecker = require('./utils/system-health-checker');
const PerplexityAI = require('./utils/perplexity');
const GeminiAI = require('./utils/gemini');
const { generateHeadline, getHeadlines, deleteHeadline } = require('./utils/headlines');
const NewsMonitor = require('./utils/news-monitor');
const PakistaniScriptGenerator = require('./utils/pakistani-script-generator');
const AIOrchestrator = require('./utils/ai-orchestrator');
const AdvancedContentGenerator = require('./utils/advanced-content-generator');
const videoProcessingRoutes = require('./routes/video-processing');
require('dotenv').config();

// Set log level based on environment
if (process.env.NODE_ENV === 'development') {
    logger.setLevel('DEBUG');
} else {
    logger.setLevel('INFO');
}

const app = express();
const PORT = process.env.PORT || 3001;
const WS_PORT = process.env.WEBSOCKET_PORT || 8082; // Changed to 8082 to avoid port conflict

// Health Check endpoint (MUST be before all middleware to prevent hanging)
app.get('/health', (req, res) => {
    res.setHeader('Content-Type', 'application/json');
    const healthData = {
        status: 'ok',
        server: 'running',
        timestamp: new Date().toISOString(),
        uptime: Math.round(process.uptime()),
        memory: Math.round(process.memoryUsage().heapUsed / 1024 / 1024) + 'MB',
        pid: process.pid
    };
    res.end(JSON.stringify(healthData));
});

// File paths
const DATA_DIR = path.join(__dirname, 'data');
const PUBLIC_DIR = path.join(__dirname, 'public');
const CONTACTS_FILE = path.join(DATA_DIR, 'contacts.json');
const SCRIPTS_FILE = path.join(DATA_DIR, 'scripts.json');
const QUEUE_FILE = path.join(DATA_DIR, 'send-queue.json');
const QR_DATA_FILE = path.join(PUBLIC_DIR, 'qr-data.json');

// Middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(express.static(PUBLIC_DIR));

// Special route for QR code image to handle caching issues
app.get('/qr-code.png', (req, res) => {
    console.log('🔍 QR code image requested');
    const qrImagePath = path.join(PUBLIC_DIR, 'qr-code.png');
    console.log('📁 QR image path:', qrImagePath);
    
    // Add a random query parameter to prevent browser caching
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    res.setHeader('Surrogate-Control', 'no-store');
    
    // Check if the QR image file exists first - direct approach
    if (fs.existsSync(qrImagePath)) {
        console.log('✅ QR code image exists, sending file directly');
        return res.sendFile(qrImagePath);
    }
    
    // If image doesn't exist, try to generate it from qr-data.json
    const qrDataPath = path.join(PUBLIC_DIR, 'qr-data.json');
    if (fs.existsSync(qrDataPath)) {
        try {
            const qrData = JSON.parse(fs.readFileSync(qrDataPath, 'utf8'));
            if (qrData.qrCode && qrData.qrCode.startsWith('data:image/png;base64,')) {
                console.log('🔄 QR code data URL found in qr-data.json, generating image file');
                const base64Data = qrData.qrCode.replace(/^data:image\/png;base64,/, '');
                fs.writeFileSync(qrImagePath, Buffer.from(base64Data, 'base64'));
                
                if (fs.existsSync(qrImagePath)) {
                    console.log('✅ QR code image regenerated from data URL, sending file');
                    return res.sendFile(qrImagePath);
                }
            } else if (qrData.status !== 'waiting_for_scan' && qrData.status !== 'qr_ready' && qrData.status !== 'test-fix') {
                // If we're not in a QR code state, return a placeholder or error image
                console.log('ℹ️ No QR code available - status:', qrData.status);
                // Create a simple placeholder image instead of 404
                const placeholderPath = path.join(PUBLIC_DIR, 'placeholder-qr.png');
                if (fs.existsSync(placeholderPath)) {
                    return res.sendFile(placeholderPath);
                }
                return res.status(200).send('No QR code available - please connect WhatsApp');
            }
        } catch (error) {
            console.error('❌ Error processing QR data:', error);
        }
    }
    
    // If we still don't have a QR code, run the test-qr-fix.js script to generate one
    try {
        console.log('🔄 Attempting to generate a new QR code');
        require('./test-qr-fix');
        
        // Check if the file exists after running the fix
        if (fs.existsSync(qrImagePath)) {
            console.log('✅ QR code image found, sending file');
            return res.sendFile(qrImagePath);
        } else {
            // Return a 200 response with text instead of 404 to prevent console errors
            return res.status(200).send('QR code not available yet - please connect WhatsApp');
        }
    } catch (error) {
        console.error('❌ Error generating QR code:', error);
        return res.status(200).send('Error generating QR code - please try again');
    }
});

// Request logging middleware
app.use((req, res, next) => {
    const startTime = Date.now();
    
    // Log request
    logger.info(`${req.method} ${req.originalUrl}`, {
        type: 'http_request',
        method: req.method,
        url: req.originalUrl,
        userAgent: req.get('User-Agent'),
        ip: req.ip || req.connection.remoteAddress,
        contentLength: req.get('Content-Length')
    });
    
    // Override res.end to log response
    const originalEnd = res.end;
    res.end = function(chunk, encoding) {
        const duration = Date.now() - startTime;
        
        logger.logApiRequest(
            req.method,
            req.originalUrl,
            res.statusCode,
            duration,
            {
                contentLength: res.get('Content-Length'),
                responseSize: chunk ? chunk.length : 0
            }
        );
        
        originalEnd.call(this, chunk, encoding);
    };
    
    next();
});

// WebSocket Server
const wss = new WebSocket.Server({ port: WS_PORT });
const clients = new Set();

wss.on('connection', (ws) => {
    logger.info('New WebSocket client connected', {
        type: 'websocket_connection',
        totalClients: clients.size + 1
    });
    clients.add(ws);
    
    // Send current status to new client
    sendStatusUpdate(ws);
    
    ws.on('close', () => {
        logger.info('WebSocket client disconnected', {
            type: 'websocket_disconnection',
            totalClients: clients.size - 1
        });
        clients.delete(ws);
    });
    
    ws.on('error', (error) => {
        logger.error('WebSocket error', {
            type: 'websocket_error',
            error: error.message,
            stack: error.stack
        });
        clients.delete(ws);
    });
});

// Broadcast to all connected clients
function broadcastToClients(data) {
    const message = JSON.stringify(data);
    clients.forEach(client => {
        if (client.readyState === WebSocket.OPEN) {
            client.send(message);
        }
    });
}

// Send status update to specific client or all clients
function sendStatusUpdate(client = null) {
    try {
        const qrData = fs.existsSync(QR_DATA_FILE) ? 
            JSON.parse(fs.readFileSync(QR_DATA_FILE, 'utf8')) : 
            { status: 'disconnected' };
            
        const contacts = fs.existsSync(CONTACTS_FILE) ? 
            JSON.parse(fs.readFileSync(CONTACTS_FILE, 'utf8')) : 
            { groups: [], contacts: [] };
            
        const scripts = fs.existsSync(SCRIPTS_FILE) ? 
            JSON.parse(fs.readFileSync(SCRIPTS_FILE, 'utf8')) : 
            { scripts: [], totalGenerated: 0 };
            
        const queue = fs.existsSync(QUEUE_FILE) ? 
            JSON.parse(fs.readFileSync(QUEUE_FILE, 'utf8')) : 
            { queue: [], processing: false };

        const statusData = {
            type: 'status_update',
            data: {
                connection: qrData,
                contacts: contacts,
                scripts: {
                    total: scripts.totalGenerated || 0,
                    recent: scripts.scripts ? scripts.scripts.slice(-5) : []
                },
                queue: {
                    pending: queue.queue ? queue.queue.length : 0,
                    processing: queue.processing || false
                },
                timestamp: new Date().toISOString()
            }
        };

        if (client) {
            client.send(JSON.stringify(statusData));
        } else {
            broadcastToClients(statusData);
        }
    } catch (error) {
        console.error('Error sending status update:', error);
    }
}

// Watch for file changes and broadcast updates
function watchFiles() {
    const filesToWatch = [QR_DATA_FILE, CONTACTS_FILE, SCRIPTS_FILE, QUEUE_FILE];
    
    filesToWatch.forEach(file => {
        if (fs.existsSync(file)) {
            fs.watchFile(file, (curr, prev) => {
                console.log(`File changed: ${path.basename(file)}`);
                setTimeout(() => sendStatusUpdate(), 500); // Small delay to ensure file is fully written
            });
        }
    });
}

// API Routes

// Mount video processing routes
app.use('/api/video', videoProcessingRoutes);

// Mount social media routes
const socialMediaRoutes = require('./routes/social-media');
app.use('/api/social', socialMediaRoutes);

// Mount analytics routes
const analyticsRoutes = require('./routes/analytics');
app.use('/api/analytics', analyticsRoutes);

// Mount backup routes
const backupRoutes = require('./routes/backup');
app.use('/api/backup', backupRoutes);

// Mount localization routes
const localizationRoutes = require('./routes/localization');
app.use('/api/localization', localizationRoutes);

// Mount moderation routes
const moderationRoutes = require('./routes/moderation');
app.use('/api/moderation', moderationRoutes);

// Health check endpoint is defined later with comprehensive system health checking

// Get current status
app.get('/api/status', (req, res) => {
    try {
        const qrData = fs.existsSync(QR_DATA_FILE) ? 
            JSON.parse(fs.readFileSync(QR_DATA_FILE, 'utf8')) : 
            { status: 'disconnected' };
            
        const contacts = fs.existsSync(CONTACTS_FILE) ? 
            JSON.parse(fs.readFileSync(CONTACTS_FILE, 'utf8')) : 
            { groups: [], contacts: [] };
            
        const scripts = fs.existsSync(SCRIPTS_FILE) ? 
            JSON.parse(fs.readFileSync(SCRIPTS_FILE, 'utf8')) : 
            { scripts: [], totalGenerated: 0 };
            
        const queue = fs.existsSync(QUEUE_FILE) ? 
            JSON.parse(fs.readFileSync(QUEUE_FILE, 'utf8')) : 
            { queue: [], processing: false };

        res.json({
            connection: qrData,
            contacts: contacts,
            scripts: scripts,
            queue: queue,
            server: {
                uptime: process.uptime(),
                timestamp: new Date().toISOString()
            }
        });
    } catch (error) {
        console.error('Error getting status:', error);
        res.status(500).json({ error: 'Failed to get status' });
    }
});

// Get QR code data
app.get('/api/qr', (req, res) => {
    try {
        if (fs.existsSync(QR_DATA_FILE)) {
            const qrData = JSON.parse(fs.readFileSync(QR_DATA_FILE, 'utf8'));
            res.json(qrData);
        } else {
            res.json({ status: 'no_qr_available' });
        }
    } catch (error) {
        console.error('Error getting QR data:', error);
        res.status(500).json({ error: 'Failed to get QR data' });
    }
});

// Get contacts
app.get('/api/contacts', (req, res) => {
    try {
        if (fs.existsSync(CONTACTS_FILE)) {
            const contacts = JSON.parse(fs.readFileSync(CONTACTS_FILE, 'utf8'));
            res.json(contacts);
        } else {
            res.json({ groups: [], contacts: [] });
        }
    } catch (error) {
        console.error('Error getting contacts:', error);
        res.status(500).json({ error: 'Failed to get contacts' });
    }
});

// Get scripts
app.get('/api/scripts', (req, res) => {
    try {
        if (fs.existsSync(SCRIPTS_FILE)) {
            const scripts = JSON.parse(fs.readFileSync(SCRIPTS_FILE, 'utf8'));
            res.json(scripts);
        } else {
            res.json({ scripts: [], totalGenerated: 0 });
        }
    } catch (error) {
        console.error('Error getting scripts:', error);
        res.status(500).json({ error: 'Failed to get scripts' });
    }
});

// Get message queue with statistics
app.get('/api/queue', (req, res) => {
    try {
        if (fs.existsSync(QUEUE_FILE)) {
            const queue = JSON.parse(fs.readFileSync(QUEUE_FILE, 'utf8'));
            
            // Add queue statistics if bot is available
            let stats = null;
            if (global.whatsappBot && typeof global.whatsappBot.getQueueStats === 'function') {
                stats = global.whatsappBot.getQueueStats();
            }
            
            res.json({
                ...queue,
                statistics: stats
            });
        } else {
            res.json({ queue: [], processing: false });
        }
    } catch (error) {
        console.error('Error getting queue:', error);
        res.status(500).json({ error: 'Failed to get queue' });
    }
});

// API endpoint to get queue statistics
app.get('/api/queue/stats', (req, res) => {
    try {
        if (global.whatsappBot && typeof global.whatsappBot.getQueueStats === 'function') {
            const stats = global.whatsappBot.getQueueStats();
            res.json(stats);
        } else {
            res.status(503).json({ error: 'Bot not available' });
        }
    } catch (error) {
        res.status(500).json({ error: 'Failed to get queue statistics' });
    }
});

// API endpoint to retry failed messages
app.post('/api/queue/retry-failed', (req, res) => {
    try {
        if (global.whatsappBot && typeof global.whatsappBot.retryFailedMessages === 'function') {
            const retriedCount = global.whatsappBot.retryFailedMessages();
            res.json({ 
                success: true, 
                message: `Retried ${retriedCount} failed messages`,
                retriedCount 
            });
        } else {
            res.status(503).json({ error: 'Bot not available' });
        }
    } catch (error) {
        res.status(500).json({ error: 'Failed to retry failed messages' });
    }
});

// API endpoint to clear failed messages
app.post('/api/queue/clear-failed', (req, res) => {
    try {
        if (global.whatsappBot && typeof global.whatsappBot.clearFailedMessages === 'function') {
            const removedCount = global.whatsappBot.clearFailedMessages();
            res.json({ 
                success: true, 
                message: `Cleared ${removedCount} failed messages`,
                removedCount 
            });
        } else {
            res.status(503).json({ error: 'Bot not available' });
        }
    } catch (error) {
        res.status(500).json({ error: 'Failed to clear failed messages' });
    }
});

// API endpoint to get failed messages
app.get('/api/queue/failed', (req, res) => {
    try {
        const failedFile = path.join(__dirname, 'data', 'failed-messages.json');
        if (fs.existsSync(failedFile)) {
            const failedMessages = JSON.parse(fs.readFileSync(failedFile, 'utf8'));
            res.json(failedMessages);
        } else {
            res.json([]);
        }
    } catch (error) {
        res.status(500).json({ error: 'Failed to read failed messages' });
    }
});

// Serve QR code image with enhanced error handling
app.get('/qr-code.png', (req, res) => {
    try {
        const qrImagePath = path.join(PUBLIC_DIR, 'qr-code.png');
        
        // Check if file exists
        if (fs.existsSync(qrImagePath)) {
            // Get file stats for debugging
            const stats = fs.statSync(qrImagePath);
            console.log(`📷 Serving QR code image: ${qrImagePath} (${stats.size} bytes, modified: ${stats.mtime})`);
            
            // Set proper headers for image
            res.setHeader('Content-Type', 'image/png');
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
            res.setHeader('Pragma', 'no-cache');
            res.setHeader('Expires', '0');
            
            // Send the file
            res.sendFile(qrImagePath, (err) => {
                if (err) {
                    console.error('❌ Error serving QR code image:', err);
                    res.status(500).json({ error: 'Failed to serve QR code image' });
                }
            });
        } else {
            console.warn(`⚠️ QR code image not found at: ${qrImagePath}`);
            
            // Check if WhatsApp is connected or if we should generate QR
            const qrDataPath = path.join(PUBLIC_DIR, 'qr-data.json');
            let qrStatus = 'unknown';
            
            if (fs.existsSync(qrDataPath)) {
                try {
                    const qrData = JSON.parse(fs.readFileSync(qrDataPath, 'utf8'));
                    qrStatus = qrData.status || 'unknown';
                } catch (error) {
                    console.error('Error reading QR data:', error);
                }
            }
            
            // Return appropriate error based on status
            if (qrStatus === 'connected') {
                res.status(200).json({ 
                    message: 'WhatsApp is already connected. No QR code needed.',
                    status: 'connected'
                });
            } else if (qrStatus === 'disconnected') {
                res.status(404).json({ 
                    error: 'QR code not available. Click Connect to generate QR code.',
                    status: 'disconnected',
                    action: 'connect_required'
                });
            } else {
                res.status(404).json({ 
                    error: 'QR code not available',
                    status: qrStatus,
                    path: qrImagePath
                });
            }
        }
    } catch (error) {
        console.error('❌ Critical error in QR code endpoint:', error);
        res.status(500).json({ 
            error: 'Internal server error while serving QR code',
            details: error.message
        });
    }
});

// Test endpoint for manual script generation
// Initialize AI Services
const perplexityAI = new PerplexityAI();
const geminiAI = new GeminiAI(process.env.GEMINI_API_KEY);
const newsMonitor = new NewsMonitor();
const pakistaniScriptGenerator = new PakistaniScriptGenerator();

// Initialize AI orchestrator with dependency injection
const aiOrchestrator = new AIOrchestrator({
    perplexityAI: perplexityAI,
    geminiAI: geminiAI,
    videoProcessor: null, // Will be added later
    scriptGenerator: pakistaniScriptGenerator,
    posterGenerator: null // Will be added later
});
const advancedContentGenerator = new AdvancedContentGenerator();

// Set up the AI orchestrator reference in the content generator
advancedContentGenerator.setAIOrchestrator(aiOrchestrator);

// Start news monitoring (temporarily disabled to fix startup crash)
// newsMonitor.startMonitoring().catch(console.error);

// Test script generation with Perplexity AI
app.post('/api/test-script', async (req, res) => {
    try {
        const { message } = req.body;
        if (!message) {
            return res.status(400).json({ error: 'Message is required' });
        }

        console.log(`\n📝 Manual script generation requested for: "${message}"`);

        // Generate script using Perplexity AI utility
        const generatedScript = await perplexityAI.generateNewsScript(message);
        
        // Save the generated script
        const scriptsData = fs.existsSync(SCRIPTS_FILE) ? 
            JSON.parse(fs.readFileSync(SCRIPTS_FILE, 'utf8')) : 
            { scripts: [], lastGenerated: null, totalGenerated: 0 };
        
        const scriptEntry = {
            id: Date.now().toString(),
            originalMessage: message,
            generatedScript: generatedScript,
            timestamp: new Date().toISOString(),
            source: 'manual_test',
            status: 'completed'
        };
        
        scriptsData.scripts.push(scriptEntry);
        scriptsData.lastGenerated = new Date().toISOString();
        scriptsData.totalGenerated = (scriptsData.totalGenerated || 0) + 1;
        
        fs.writeFileSync(SCRIPTS_FILE, JSON.stringify(scriptsData, null, 2));
        
        console.log(`✅ Script generated and saved with ID: ${scriptEntry.id}`);
        
        // Broadcast update to connected clients
        sendStatusUpdate();
        
        res.json({ 
            success: true, 
            message: 'Script generated successfully',
            input: message,
            output: generatedScript,
            scriptId: scriptEntry.id
        });
    } catch (error) {
        console.error('Error generating test script:', error);
        res.status(500).json({ 
            error: 'Failed to generate script', 
            details: error.response?.data?.error || error.message 
        });
    }
});

// Advanced Content Generation Endpoints

// Generate comprehensive news package
app.post('/api/generate-news-package', async (req, res) => {
    try {
        const { topic, type = 'breaking-news', options = {} } = req.body;
        
        if (!topic) {
            return res.status(400).json({ error: 'Topic is required' });
        }
        
        console.log(`\n📦 Generating news package - Topic: "${topic}", Type: ${type}`);
        
        const result = await advancedContentGenerator.generateNewsPackage(
            { topic, type, ...options },
            options
        );
        
        if (result.success) {
            // Save the package to scripts file for tracking
            const scriptsData = fs.existsSync(SCRIPTS_FILE) ? 
                JSON.parse(fs.readFileSync(SCRIPTS_FILE, 'utf8')) : 
                { scripts: [], lastGenerated: null, totalGenerated: 0 };
            
            const packageEntry = {
                id: result.package.id,
                originalMessage: topic,
                generatedScript: result.package.mainScript,
                timestamp: new Date().toISOString(),
                source: 'advanced_package',
                status: 'completed',
                packageData: result.package,
                processingTime: result.processingTime
            };
            
            scriptsData.scripts.push(packageEntry);
            scriptsData.lastGenerated = new Date().toISOString();
            scriptsData.totalGenerated = (scriptsData.totalGenerated || 0) + 1;
            
            fs.writeFileSync(SCRIPTS_FILE, JSON.stringify(scriptsData, null, 2));
            
            console.log(`✅ News package generated successfully - ID: ${result.package.id}`);
            
            // Broadcast update to connected clients
            sendStatusUpdate();
            
            res.json({
                success: true,
                message: 'News package generated successfully',
                package: result.package,
                processingTime: result.processingTime
            });
        } else {
            res.status(500).json({
                success: false,
                error: result.error,
                packageId: result.packageId
            });
        }
        
    } catch (error) {
        console.error('Error generating news package:', error);
        res.status(500).json({
            error: 'Failed to generate news package',
            details: error.message
        });
    }
});

// Process video content
app.post('/api/process-video', async (req, res) => {
    try {
        const { videoData, options = {} } = req.body;
        
        if (!videoData || !videoData.title) {
            return res.status(400).json({ error: 'Video data with title is required' });
        }
        
        console.log(`\n🎥 Processing video: "${videoData.title}"`);
        
        const result = await advancedContentGenerator.processVideoContent(videoData, options);
        
        if (result.success) {
            console.log(`✅ Video processed successfully`);
            
            res.json({
                success: true,
                message: 'Video processed successfully',
                content: result.content,
                metadata: result.metadata
            });
        } else {
            res.status(500).json({
                success: false,
                error: result.error
            });
        }
        
    } catch (error) {
        console.error('Error processing video:', error);
        res.status(500).json({
            error: 'Failed to process video',
            details: error.message
        });
    }
});

// Get AI services status
app.get('/api/ai-status', async (req, res) => {
    try {
        const status = {
            timestamp: new Date().toISOString(),
            services: {
                perplexity: perplexityAI.getStatus(),
                orchestrator: aiOrchestrator.getStatus(),
                contentGenerator: advancedContentGenerator.getStatus()
            }
        };
        
        res.json(status);
        
    } catch (error) {
        console.error('Error getting AI status:', error);
        res.status(500).json({
            error: 'Failed to get AI status',
            details: error.message
        });
    }
});

// Generate content with AI orchestrator
app.post('/api/generate-content', async (req, res) => {
    try {
        const { contentType, input, options = {} } = req.body;
        
        if (!contentType || !input) {
            return res.status(400).json({ error: 'Content type and input are required' });
        }
        
        console.log(`\n🤖 Generating content - Type: ${contentType}`);
        
        const result = await aiOrchestrator.generateContent(contentType, input, options);
        
        if (result.success) {
            console.log(`✅ Content generated successfully with ${result.metadata.serviceUsed}`);
            
            res.json({
                success: true,
                content: result.content,
                metadata: result.metadata
            });
        } else {
            res.status(500).json({
                success: false,
                error: result.error,
                metadata: result.metadata
            });
        }
        
    } catch (error) {
        console.error('Error generating content:', error);
        res.status(500).json({
            error: 'Failed to generate content',
            details: error.message
        });
    }
});

// Send script to contacts endpoint
app.post('/api/send-script', async (req, res) => {
    try {
        const { scriptId, contacts } = req.body;
        
        if (!scriptId || !contacts || !Array.isArray(contacts) || contacts.length === 0) {
            return res.status(400).json({ error: 'Script ID and contacts array are required' });
        }
        
        // Read scripts to find the script
        const scriptsData = fs.existsSync(SCRIPTS_FILE) ? 
            JSON.parse(fs.readFileSync(SCRIPTS_FILE, 'utf8')) : 
            { scripts: [], lastGenerated: null, totalGenerated: 0 };
        
        const script = scriptsData.scripts.find(s => s.id === scriptId);
        if (!script) {
            return res.status(404).json({ error: 'Script not found' });
        }
        
        console.log(`\n📤 Sending script #${scriptId} to ${contacts.length} contact(s)`);
        
        // Add to send queue for each contact
        const queueData = fs.existsSync(QUEUE_FILE) ? 
            JSON.parse(fs.readFileSync(QUEUE_FILE, 'utf8')) : 
            { queue: [], processing: false };
        
        // Add each contact to the queue
        for (const contactId of contacts) {
            const queueItem = {
                id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
                contactId: contactId,
                message: script.generatedScript,
                timestamp: new Date().toISOString(),
                status: 'pending',
                retries: 0,
                scriptId: scriptId
            };
            
            queueData.queue.push(queueItem);
        }
        
        // Write back to queue file
        fs.writeFileSync(QUEUE_FILE, JSON.stringify(queueData, null, 2));
        
        console.log(`✅ Added ${contacts.length} messages to send queue`);
        
        // Send status update to all clients
        sendStatusUpdate();
        
        res.json({ 
            success: true, 
            message: `Script queued for sending to ${contacts.length} contact(s)`
        });
        
    } catch (error) {
        console.error('❌ Error sending script:', error);
        res.status(500).json({ error: error.message });
    }
});

// Get contacts endpoint
app.get('/api/contacts', async (req, res) => {
    try {
        let contacts = { groups: [], contacts: [] };
        
        try {
            const contactsContent = fs.readFileSync(CONTACTS_FILE, 'utf8');
            contacts = JSON.parse(contactsContent);
        } catch (error) {
            console.log('📄 No contacts file found, returning empty list');
        }
        
        res.json(contacts);
        
    } catch (error) {
        console.error('❌ Error getting contacts:', error);
        res.status(500).json({ error: error.message });
    }
});

// Delete script endpoint
app.delete('/api/scripts/:scriptId', async (req, res) => {
    try {
        const { scriptId } = req.params;
        
        if (!scriptId) {
            return res.status(400).json({ error: 'Script ID is required' });
        }
        
        // Read existing scripts
        const scriptsData = fs.existsSync(SCRIPTS_FILE) ? 
            JSON.parse(fs.readFileSync(SCRIPTS_FILE, 'utf8')) : 
            { scripts: [], lastGenerated: null, totalGenerated: 0 };
        
        // Find script index
        const scriptIndex = scriptsData.scripts.findIndex(s => s.id === scriptId);
        if (scriptIndex === -1) {
            return res.status(404).json({ error: 'Script not found' });
        }
        
        // Remove script from array
        const removedScript = scriptsData.scripts.splice(scriptIndex, 1)[0];
        
        // Write back to file
        fs.writeFileSync(SCRIPTS_FILE, JSON.stringify(scriptsData, null, 2));
        
        console.log(`🗑️ Script #${scriptId} removed successfully`);
        
        // Send status update to all clients
        sendStatusUpdate();
        
        res.json({ 
            success: true, 
            message: 'Script removed successfully'
        });
        
    } catch (error) {
        console.error('❌ Error removing script:', error);
        res.status(500).json({ error: error.message });
    }
});

// Generate headline endpoint
app.post('/api/generate-headline', async (req, res) => {
    try {
        const { newsContent } = req.body;
        
        if (!newsContent) {
            return res.status(400).json({ error: 'News content is required' });
        }
        
        console.log('🎯 Generating headline for news content...');
        const result = await generateHeadline(newsContent);
        
        if (result.success) {
            // Send status update to all clients
            sendStatusUpdate();
            
            res.json({
                success: true,
                headline: result.headline,
                headlineId: result.headlineId
            });
        } else {
            res.status(500).json({ error: result.error });
        }
        
    } catch (error) {
        console.error('❌ Error generating headline:', error);
        res.status(500).json({ error: error.message });
    }
});

// Get headlines endpoint
app.get('/api/headlines', async (req, res) => {
    try {
        const headlines = await getHeadlines();
        res.json({ headlines });
    } catch (error) {
        console.error('❌ Error getting headlines:', error);
        res.status(500).json({ error: error.message });
    }
});

// Delete headline endpoint
app.delete('/api/headlines/:headlineId', async (req, res) => {
    try {
        const { headlineId } = req.params;
        
        if (!headlineId) {
            return res.status(400).json({ error: 'Headline ID is required' });
        }
        
        const result = await deleteHeadline(headlineId);
        
        if (result.success) {
            // Send status update to all clients
            sendStatusUpdate();
            
            res.json({ 
                success: true, 
                message: 'Headline removed successfully'
            });
        } else {
            res.status(500).json({ error: result.error });
        }
        
    } catch (error) {
        console.error('❌ Error removing headline:', error);
        res.status(500).json({ error: error.message });
    }
});

// Send headline to contacts endpoint
app.post('/api/send-headline', async (req, res) => {
    try {
        const { headlineId, contactIds } = req.body;
        
        if (!headlineId || !contactIds || !Array.isArray(contactIds)) {
            return res.status(400).json({ error: 'Headline ID and contact IDs are required' });
        }
        
        // Get headline content
        const headlines = await getHeadlines();
        const headline = headlines.find(h => h.id === parseInt(headlineId));
        
        if (!headline) {
            return res.status(404).json({ error: 'Headline not found' });
        }
        
        // Read existing queue
        const queueData = fs.existsSync(QUEUE_FILE) ? 
            JSON.parse(fs.readFileSync(QUEUE_FILE, 'utf8')) : 
            { queue: [], processing: false };
        
        // Add headline to queue for each contact
        contactIds.forEach(contactId => {
            queueData.queue.push({
                id: Date.now() + Math.random(),
                contactId: contactId,
                message: headline.generatedHeadline,
                type: 'headline',
                headlineId: headline.id,
                timestamp: new Date().toISOString(),
                status: 'pending'
            });
        });
        
        // Write back to file
        fs.writeFileSync(QUEUE_FILE, JSON.stringify(queueData, null, 2));
        
        console.log(`📤 Headline #${headlineId} added to queue for ${contactIds.length} contacts`);
        
        // Send status update to all clients
        sendStatusUpdate();
        
        res.json({ 
            success: true, 
            message: `Headline added to queue for ${contactIds.length} contacts`
        });
        
    } catch (error) {
        console.error('❌ Error sending headline:', error);
        res.status(500).json({ error: error.message });
    }
});

// Connect WhatsApp endpoint
app.post('/api/connect', async (req, res) => {
    try {
        if (!whatsappBot) {
            return res.status(400).json({ error: 'WhatsApp bot is not initialized' });
        }
        
        if (whatsappBot.isConnected) {
            return res.status(400).json({ error: 'WhatsApp is already connected' });
        }
        
        console.log('🔌 Starting WhatsApp connection via API');
        await whatsappBot.start();
        
        // Send status update to all clients
        sendStatusUpdate();
        res.json({ success: true, message: 'WhatsApp connection initiated' });
        
    } catch (error) {
        console.error('❌ Error connecting WhatsApp:', error);
        res.status(500).json({ error: 'Failed to connect WhatsApp' });
    }
});

// Disconnect WhatsApp endpoint
app.post('/api/disconnect', async (req, res) => {
    try {
        if (!whatsappBot) {
            return res.status(400).json({ error: 'WhatsApp bot is not initialized' });
        }
        
        const result = await whatsappBot.disconnect();
        
        if (result.success) {
            console.log('✅ WhatsApp disconnected via API');
            // Send status update to all clients
            sendStatusUpdate();
            res.json({ success: true, message: result.message });
        } else {
            res.status(400).json({ error: result.message });
        }
        
    } catch (error) {
        console.error('❌ Error disconnecting WhatsApp:', error);
        res.status(500).json({ error: 'Failed to disconnect WhatsApp' });
    }
});

// Clear WhatsApp authentication state endpoint
app.post('/api/clear-auth', async (req, res) => {
    try {
        if (!whatsappBot) {
            return res.status(400).json({ error: 'WhatsApp bot is not initialized' });
        }
        
        const cleared = whatsappBot.clearAuthState();
        
        if (cleared) {
            console.log('✅ WhatsApp auth state cleared via API');
            // Send status update to all clients
            sendStatusUpdate();
            res.json({ success: true, message: 'Authentication state cleared successfully' });
        } else {
            res.json({ success: true, message: 'No authentication state to clear' });
        }
        
    } catch (error) {
        console.error('❌ Error clearing auth state:', error);
        res.status(500).json({ error: 'Failed to clear authentication state' });
    }
});

// Restart WhatsApp connection endpoint
app.post('/api/restart', async (req, res) => {
    try {
        if (!whatsappBot) {
            return res.status(400).json({ error: 'WhatsApp bot is not initialized' });
        }
        
        const success = await whatsappBot.restartConnection();
        
        if (success) {
            console.log('🔄 WhatsApp connection restart initiated via API');
            // Send status update to all clients
            sendStatusUpdate();
            res.json({ success: true, message: 'WhatsApp connection restart initiated' });
        } else {
            res.status(500).json({ success: false, error: 'Failed to restart connection' });
        }
        
    } catch (error) {
        console.error('❌ Error restarting connection:', error);
        res.status(500).json({ error: 'Failed to restart WhatsApp connection' });
    }
});

// Pakistani News Workflow API Endpoints

// Get latest news
app.get('/api/news', async (req, res) => {
    try {
        const { category = 'all', limit = 20 } = req.query;
        const news = newsMonitor.getLatestNews(category, parseInt(limit));
        
        res.json({
            success: true,
            news,
            stats: newsMonitor.getNewsStats()
        });
    } catch (error) {
        console.error('❌ Error fetching news:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// Generate script for specific news
app.post('/api/news/:newsId/generate-script', async (req, res) => {
    try {
        const { newsId } = req.params;
        const { includeVisuals = false } = req.body;
        
        const result = await newsMonitor.generateScriptForNews(newsId);
        
        if (includeVisuals) {
            // Generate poster content and thumbnail lines
            const posterContent = await pakistaniScriptGenerator.generatePosterContent(result.script.content);
            const thumbnailLines = await pakistaniScriptGenerator.generateThumbnailLines(result.script.content);
            
            result.visuals = {
                poster: posterContent,
                thumbnail: thumbnailLines
            };
        }
        
        res.json({
            success: true,
            ...result
        });
    } catch (error) {
        console.error('❌ Error generating script:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// Refresh news manually
app.post('/api/news/refresh', async (req, res) => {
    try {
        await newsMonitor.fetchLatestNews();
        
        res.json({
            success: true,
            message: 'News refreshed successfully',
            stats: newsMonitor.getNewsStats()
        });
    } catch (error) {
        console.error('❌ Error refreshing news:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// Get workflow statistics
app.get('/api/workflow/stats', async (req, res) => {
    try {
        const stats = {
            news: newsMonitor.getNewsStats(),
            workflow: whatsappBot?.workflowManager?.getWorkflowStats() || null
        };
        
        res.json({
            success: true,
            stats
        });
    } catch (error) {
        console.error('❌ Error fetching workflow stats:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// Send script to anchor (VP Assignments)
app.post('/api/workflow/assign-script', async (req, res) => {
    try {
        const { scriptId, anchorName, scheduledTime } = req.body;
        
        if (!whatsappBot?.workflowManager) {
            return res.status(400).json({
                success: false,
                error: 'Workflow manager not initialized'
            });
        }
        
        await whatsappBot.workflowManager.assignScriptToAnchor(scriptId, anchorName, scheduledTime);
        
        res.json({
            success: true,
            message: 'Script assigned to anchor successfully'
        });
    } catch (error) {
        console.error('❌ Error assigning script:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// Record video completion
app.post('/api/workflow/record-completion', async (req, res) => {
    try {
        const { scriptId, anchorName, editorName, completionTime } = req.body;
        
        if (!whatsappBot?.workflowManager) {
            return res.status(400).json({
                success: false,
                error: 'Workflow manager not initialized'
            });
        }
        
        await whatsappBot.workflowManager.recordVideoCompletion(scriptId, anchorName, editorName, completionTime);
        
        res.json({
            success: true,
            message: 'Video completion recorded successfully'
        });
    } catch (error) {
        console.error('❌ Error recording completion:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// Get all scripts with workflow status
app.get('/api/workflow/scripts', async (req, res) => {
    try {
        if (!whatsappBot?.workflowManager) {
            return res.status(400).json({
                success: false,
                error: 'Workflow manager not initialized'
            });
        }
        
        const scripts = whatsappBot.workflowManager.getAllScripts();
        
        res.json({
            success: true,
            scripts
        });
    } catch (error) {
        console.error('❌ Error fetching workflow scripts:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// Manually send script to VP RESEARCHER
app.post('/api/workflow/send-to-researcher', async (req, res) => {
    try {
        const { scriptId } = req.body;
        
        if (!whatsappBot?.workflowManager) {
            return res.status(400).json({
                success: false,
                error: 'Workflow manager not initialized'
            });
        }
        
        const script = whatsappBot.workflowManager.getScript(scriptId);
        if (!script) {
            return res.status(404).json({
                success: false,
                error: 'Script not found'
            });
        }
        
        await whatsappBot.workflowManager.sendToVPResearcher(script);
        
        res.json({
            success: true,
            message: 'Script sent to VP RESEARCHER successfully'
        });
    } catch (error) {
        console.error('❌ Error sending to researcher:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// Update copy check status
app.post('/api/workflow/update-copy-status', async (req, res) => {
    try {
        const { scriptId, copyChecked, feedback } = req.body;
        
        if (!whatsappBot?.workflowManager) {
            return res.status(400).json({
                success: false,
                error: 'Workflow manager not initialized'
            });
        }
        
        const script = whatsappBot.workflowManager.getScript(scriptId);
        if (!script) {
            return res.status(404).json({
                success: false,
                error: 'Script not found'
            });
        }
        
        script.workflow.copyChecked = copyChecked;
        script.workflow.copyFeedback = feedback || null;
        script.workflow.copyCheckedAt = new Date().toISOString();
        
        whatsappBot.workflowManager.saveWorkflowData();
        
        res.json({
            success: true,
            message: 'Copy check status updated successfully'
        });
    } catch (error) {
        console.error('❌ Error updating copy status:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// VP GRAPHICS Workflow API endpoints
const PosterGenerator = require('./utils/poster-generator');
const posterGenerator = new PosterGenerator();

app.post('/api/graphics/generate-poster', async (req, res) => {
    try {
        const { script, options = {} } = req.body;
        
        if (!script) {
            return res.status(400).json({ success: false, error: 'Script content required' });
        }
        
        const posterContent = await posterGenerator.generatePosterContent(script, options);
        res.json({ success: true, posterContent });
    } catch (error) {
        console.error('Error generating poster:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

app.post('/api/graphics/generate-poster-package', async (req, res) => {
    try {
        const { script, options = {} } = req.body;
        
        if (!script) {
            return res.status(400).json({ success: false, error: 'Script content required' });
        }
        
        const posterPackage = await posterGenerator.generatePosterPackage(script, options);
        res.json({ success: true, posterPackage });
    } catch (error) {
        console.error('Error generating poster package:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

app.post('/api/graphics/generate-variations', async (req, res) => {
    try {
        const { script, count = 3 } = req.body;
        
        if (!script) {
            return res.status(400).json({ success: false, error: 'Script content required' });
        }
        
        const variations = await posterGenerator.generatePosterVariations(script, count);
        res.json({ success: true, variations });
    } catch (error) {
        console.error('Error generating poster variations:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

app.post('/api/graphics/generate-social-captions', async (req, res) => {
    try {
        const { posterContent, platforms = ['facebook', 'twitter', 'instagram'] } = req.body;
        
        if (!posterContent) {
            return res.status(400).json({ success: false, error: 'Poster content required' });
        }
        
        const captions = await posterGenerator.generateSocialMediaCaptions(posterContent, platforms);
        res.json({ success: true, captions });
    } catch (error) {
        console.error('Error generating social media captions:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

app.post('/api/graphics/generate-hashtags', async (req, res) => {
    try {
        const { posterContent, count = 10 } = req.body;
        
        if (!posterContent) {
            return res.status(400).json({ success: false, error: 'Poster content required' });
        }
        
        const hashtags = await posterGenerator.generateHashtags(posterContent, count);
        res.json({ success: true, hashtags });
    } catch (error) {
        console.error('Error generating hashtags:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

app.post('/api/workflow/send-to-graphics', (req, res) => {
    try {
        const { scriptId } = req.body;
        
        if (!scriptId) {
            return res.status(400).json({ success: false, error: 'Script ID required' });
        }
        
        const scriptObject = whatsappBot.workflowManager.getScript(scriptId);
        if (!scriptObject) {
            return res.status(404).json({ success: false, error: 'Script not found' });
        }
        
        whatsappBot.workflowManager.sendToVPGraphics(scriptObject);
        res.json({ success: true, message: 'Script sent to VP GRAPHICS' });
    } catch (error) {
        console.error('Error sending to VP GRAPHICS:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// VP RAW VIDEOS endpoints
const { VideoProcessor } = require('./utils/video-processor');
const videoProcessor = new VideoProcessor();

app.post('/api/videos/process', async (req, res) => {
    try {
        const { videoData, options } = req.body;
        
        if (!videoData || !videoData.title) {
            return res.status(400).json({ 
                success: false, 
                error: 'Video data with title is required' 
            });
        }
        
        const result = await videoProcessor.processVideo(videoData, options);
        res.json(result);
        
    } catch (error) {
        console.error('Error processing video:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

app.post('/api/videos/generate-summary', async (req, res) => {
    try {
        const { videoData, options } = req.body;
        
        if (!videoData || !videoData.title) {
            return res.status(400).json({ 
                success: false, 
                error: 'Video data with title is required' 
            });
        }
        
        const result = await videoProcessor.generateSummary(videoData, options);
        res.json(result);
        
    } catch (error) {
        console.error('Error generating video summary:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

app.post('/api/videos/generate-jacket-lines', async (req, res) => {
    try {
        const { videoData, options } = req.body;
        
        if (!videoData || !videoData.title) {
            return res.status(400).json({ 
                success: false, 
                error: 'Video data with title is required' 
            });
        }
        
        const result = await videoProcessor.generateJacketLines(videoData, options);
        res.json(result);
        
    } catch (error) {
        console.error('Error generating jacket lines:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

app.post('/api/workflow/send-to-raw-videos', (req, res) => {
    try {
        const { videoId, summary, jacketLines, keyPoints } = req.body;
        
        if (!videoId || !summary) {
            return res.status(400).json({ 
                success: false, 
                error: 'Video ID and summary are required' 
            });
        }
        
        // Add to VP RAW VIDEOS queue (placeholder implementation)
        console.log(`📤 Sending to VP RAW VIDEOS: ${videoId}`);
        console.log(`📝 Summary: ${summary.substring(0, 100)}...`);
        
        res.json({ 
            success: true, 
            message: 'Video content sent to VP RAW VIDEOS successfully' 
        });
        
    } catch (error) {
        console.error('Error sending to VP RAW VIDEOS:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// FINAL SCRIPT GROUP Integration
const { FinalScriptManager } = require('./utils/final-script-manager');
const finalScriptManager = new FinalScriptManager();

app.get('/api/final-scripts', async (req, res) => {
    try {
        const scripts = await finalScriptManager.getFinalScripts();
        res.json(scripts);
    } catch (error) {
        console.error('Error fetching final scripts:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

app.get('/api/final-scripts/stats', async (req, res) => {
    try {
        const stats = await finalScriptManager.getStats();
        res.json(stats);
    } catch (error) {
        console.error('Error fetching final script stats:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

app.post('/api/final-scripts/process', async (req, res) => {
    try {
        const { scriptId, title, content, category } = req.body;
        
        if (!scriptId || !title || !content) {
            return res.status(400).json({ 
                success: false, 
                error: 'Script ID, title, and content are required' 
            });
        }
        
        const result = await finalScriptManager.processScript({
            scriptId,
            title,
            content,
            category: category || 'general'
        });
        
        res.json(result);
        
    } catch (error) {
        console.error('Error processing final script:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

app.post('/api/final-scripts/:scriptId/approve', async (req, res) => {
    try {
        const { scriptId } = req.params;
        const { adminId, notes } = req.body;
        
        const result = await finalScriptManager.approveScript(scriptId, adminId, notes);
        res.json(result);
        
    } catch (error) {
        console.error('Error approving final script:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

app.post('/api/final-scripts/:scriptId/reject', async (req, res) => {
    try {
        const { scriptId } = req.params;
        const { adminId, reason } = req.body;
        
        const result = await finalScriptManager.rejectScript(scriptId, adminId, reason);
        res.json(result);
        
    } catch (error) {
        console.error('Error rejecting final script:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

app.get('/api/final-scripts/visuals/:scriptId', async (req, res) => {
    try {
        const { scriptId } = req.params;
        const visuals = await finalScriptManager.getVisuals(scriptId);
        res.json(visuals);
    } catch (error) {
        console.error('Error fetching script visuals:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// VP ASSIGNMENTS - Anchor Assignment System
const AnchorAssignmentManager = require('./utils/anchor-assignment-manager');
const anchorAssignmentManager = new AnchorAssignmentManager();

app.get('/api/anchors', async (req, res) => {
    try {
        const anchors = await anchorAssignmentManager.getAnchors();
        res.json(anchors);
    } catch (error) {
        console.error('Error fetching anchors:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

app.get('/api/assignments', async (req, res) => {
    try {
        const assignments = await anchorAssignmentManager.getAssignments();
        res.json(assignments);
    } catch (error) {
        console.error('Error fetching assignments:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

app.get('/api/assignments/stats', async (req, res) => {
    try {
        const stats = await anchorAssignmentManager.getStats();
        res.json(stats);
    } catch (error) {
        console.error('Error fetching assignment stats:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

app.post('/api/assignments/assign', async (req, res) => {
    try {
        const { scriptId, title, content, category, priority, deadline } = req.body;
        
        if (!scriptId || !title || !content || !category) {
            return res.status(400).json({ 
                success: false, 
                error: 'Script ID, title, content, and category are required' 
            });
        }
        
        const result = await anchorAssignmentManager.assignScript({
            scriptId,
            title,
            content,
            category,
            priority,
            deadline
        });
        
        res.json(result);
        
    } catch (error) {
        console.error('Error assigning script:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

app.post('/api/assignments/:assignmentId/status', async (req, res) => {
    try {
        const { assignmentId } = req.params;
        const { status, notes } = req.body;
        
        if (!status) {
            return res.status(400).json({ 
                success: false, 
                error: 'Status is required' 
            });
        }
        
        const result = await anchorAssignmentManager.updateAssignmentStatus(assignmentId, status, notes);
        res.json(result);
        
    } catch (error) {
        console.error('Error updating assignment status:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

app.get('/api/schedules', async (req, res) => {
    try {
        const schedules = await anchorAssignmentManager.getSchedules();
        res.json(schedules);
    } catch (error) {
        console.error('Error fetching schedules:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

app.post('/api/schedules/create', async (req, res) => {
    try {
        const { anchorId, date, timeSlots, type } = req.body;
        
        if (!anchorId || !date || !timeSlots) {
            return res.status(400).json({ 
                success: false, 
                error: 'Anchor ID, date, and time slots are required' 
            });
        }
        
        const result = await anchorAssignmentManager.createSchedule({
            anchorId,
            date,
            timeSlots,
            type
        });
        
        res.json(result);
        
    } catch (error) {
        console.error('Error creating schedule:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// UNIQUE IDEAS - Editor Assignment and Thumbnail Generation API Endpoints
const UniqueIdeasManager = require('./utils/unique-ideas-manager');
const uniqueIdeasManager = new UniqueIdeasManager();

// Get all unique ideas
app.get('/api/unique-ideas', async (req, res) => {
    try {
        const ideas = await uniqueIdeasManager.getIdeas();
        res.json(ideas);
    } catch (error) {
        console.error('Error fetching unique ideas:', error);
        res.status(500).json({ error: 'Failed to fetch unique ideas' });
    }
});

// Add new unique idea
app.post('/api/unique-ideas', async (req, res) => {
    try {
        const { title, description, category, priority, deadline } = req.body;
        const result = await uniqueIdeasManager.addIdea(title, description, category, priority, deadline);
        res.json(result);
    } catch (error) {
        console.error('Error adding unique idea:', error);
        res.status(500).json({ error: 'Failed to add unique idea' });
    }
});

// Update idea status
app.put('/api/unique-ideas/:ideaId/status', async (req, res) => {
    try {
        const { ideaId } = req.params;
        const { status, notes } = req.body;
        const result = await uniqueIdeasManager.updateIdeaStatus(ideaId, status, notes);
        res.json(result);
    } catch (error) {
        console.error('Error updating idea status:', error);
        res.status(500).json({ error: 'Failed to update idea status' });
    }
});

// Get all editors
app.get('/api/editors', async (req, res) => {
    try {
        const editors = await uniqueIdeasManager.getEditors();
        res.json(editors);
    } catch (error) {
        console.error('Error fetching editors:', error);
        res.status(500).json({ error: 'Failed to fetch editors' });
    }
});

// Assign editor to idea
app.post('/api/unique-ideas/:ideaId/assign', async (req, res) => {
    try {
        const { ideaId } = req.params;
        const { editorId, deadline, notes } = req.body;
        const result = await uniqueIdeasManager.assignEditor(ideaId, editorId, deadline, notes);
        res.json(result);
    } catch (error) {
        console.error('Error assigning editor:', error);
        res.status(500).json({ error: 'Failed to assign editor' });
    }
});

// Get assignments
app.get('/api/unique-assignments', async (req, res) => {
    try {
        const assignments = await uniqueIdeasManager.getAssignments();
        res.json(assignments);
    } catch (error) {
        console.error('Error fetching assignments:', error);
        res.status(500).json({ error: 'Failed to fetch assignments' });
    }
});

// Update assignment status
app.put('/api/unique-assignments/:assignmentId/status', async (req, res) => {
    try {
        const { assignmentId } = req.params;
        const { status, notes } = req.body;
        const result = await uniqueIdeasManager.updateAssignmentStatus(assignmentId, status, notes);
        res.json(result);
    } catch (error) {
        console.error('Error updating assignment status:', error);
        res.status(500).json({ error: 'Failed to update assignment status' });
    }
});

// Generate thumbnail
app.post('/api/unique-ideas/:ideaId/thumbnail', async (req, res) => {
    try {
        const { ideaId } = req.params;
        const { style, elements, text } = req.body;
        const result = await uniqueIdeasManager.generateThumbnail(ideaId, style, elements, text);
        res.json(result);
    } catch (error) {
        console.error('Error generating thumbnail:', error);
        res.status(500).json({ error: 'Failed to generate thumbnail' });
    }
});

// Get unique ideas statistics
app.get('/api/unique-ideas/stats', async (req, res) => {
    try {
        const stats = await uniqueIdeasManager.getStats();
        res.json(stats);
    } catch (error) {
        console.error('Error fetching unique ideas stats:', error);
        res.status(500).json({ error: 'Failed to fetch stats' });
    }
});

// TRACKING SYSTEM - Recording and Tracking API Endpoints
const TrackingSystemManager = require('./utils/tracking-system-manager');
const trackingSystemManager = new TrackingSystemManager();

// Get all tracking records
app.get('/api/tracking/records', async (req, res) => {
    try {
        const records = await trackingSystemManager.getAllRecords();
        res.json(records);
    } catch (error) {
        console.error('Error fetching tracking records:', error);
        res.status(500).json({ error: 'Failed to fetch tracking records' });
    }
});

// Record new script
app.post('/api/tracking/record-script', async (req, res) => {
    try {
        const { scriptId, title, content, assignedTo } = req.body;
        const record = await trackingSystemManager.recordScript(scriptId, title, content, assignedTo);
        res.json(record);
    } catch (error) {
        console.error('Error recording script:', error);
        res.status(500).json({ error: 'Failed to record script' });
    }
});

// Update script status
app.put('/api/tracking/scripts/:scriptId/status', async (req, res) => {
    try {
        const { scriptId } = req.params;
        const { status, notes } = req.body;
        const record = await trackingSystemManager.updateScriptStatus(scriptId, status, notes);
        res.json(record);
    } catch (error) {
        console.error('Error updating script status:', error);
        res.status(500).json({ error: 'Failed to update script status' });
    }
});

// Record new video
app.post('/api/tracking/record-video', async (req, res) => {
    try {
        const { videoId, scriptId, title, duration, recordedBy } = req.body;
        const record = await trackingSystemManager.recordVideo(videoId, scriptId, title, duration, recordedBy);
        res.json(record);
    } catch (error) {
        console.error('Error recording video:', error);
        res.status(500).json({ error: 'Failed to record video' });
    }
});

// Track upload
app.post('/api/tracking/track-upload', async (req, res) => {
    try {
        const { videoId, platform, uploadedBy, scheduledTime } = req.body;
        const record = await trackingSystemManager.trackUpload(videoId, platform, uploadedBy, scheduledTime);
        res.json(record);
    } catch (error) {
        console.error('Error tracking upload:', error);
        res.status(500).json({ error: 'Failed to track upload' });
    }
});

// Get project timeline
app.get('/api/tracking/timeline/:projectId', async (req, res) => {
    try {
        const { projectId } = req.params;
        const timeline = await trackingSystemManager.getProjectTimeline(projectId);
        res.json(timeline);
    } catch (error) {
        console.error('Error fetching project timeline:', error);
        res.status(500).json({ error: 'Failed to fetch project timeline' });
    }
});

// Update project timeline
app.put('/api/tracking/timeline/:projectId', async (req, res) => {
    try {
        const { projectId } = req.params;
        const { phase, status, notes } = req.body;
        const timeline = await trackingSystemManager.updateProjectTimeline(projectId, phase, status, notes);
        res.json(timeline);
    } catch (error) {
        console.error('Error updating project timeline:', error);
        res.status(500).json({ error: 'Failed to update project timeline' });
    }
});

// Get analytics data
app.get('/api/tracking/analytics', async (req, res) => {
    try {
        const analytics = await trackingSystemManager.getAnalytics();
        res.json(analytics);
    } catch (error) {
        console.error('Error fetching analytics:', error);
        res.status(500).json({ error: 'Failed to fetch analytics' });
    }
});

// Update performance metrics
app.post('/api/tracking/metrics', async (req, res) => {
    try {
        const { type, value, metadata } = req.body;
        const metrics = await trackingSystemManager.updateMetrics(type, value, metadata);
        res.json(metrics);
    } catch (error) {
        logger.error('Error updating metrics', {
            type: 'api_error',
            endpoint: '/api/tracking/metrics',
            error: error.message,
            stack: error.stack
        });
        next(errorHandler.createError('INTERNAL_SERVER_ERROR', 'Failed to update metrics', error));
    }
});

// Get tracking statistics
app.get('/api/tracking/stats', async (req, res) => {
    try {
        const stats = await trackingSystemManager.getStats();
        res.json(stats);
    } catch (error) {
        logger.error('Error fetching tracking stats', {
            type: 'api_error',
            endpoint: '/api/tracking/stats',
            error: error.message,
            stack: error.stack
        });
        next(errorHandler.createError('INTERNAL_SERVER_ERROR', 'Failed to fetch tracking stats', error));
    }
});

// Error handling middleware
app.use(errorHandler.middleware);

// 404 handler
app.use((req, res) => {
    logger.warn(`404 - Endpoint not found: ${req.method} ${req.originalUrl}`, {
        type: 'http_404',
        method: req.method,
        url: req.originalUrl,
        userAgent: req.get('User-Agent'),
        ip: req.ip || req.connection.remoteAddress
    });
    res.status(404).json({ 
        error: 'Endpoint not found',
        message: `The requested endpoint ${req.method} ${req.originalUrl} does not exist`,
        timestamp: new Date().toISOString()
    });
});

// Import and start WhatsApp bot
const WhatsAppBot = require('./whatsapp-bot');

// Make bot globally available for API endpoints
let whatsappBot = null;

// Initialize WhatsApp bot (but don't auto-connect)
try {
    whatsappBot = new WhatsAppBot();
    
    // Set up callback for immediate status updates
    whatsappBot.onStatusUpdate = () => {
        logger.info('QR code updated, sending immediate WebSocket update', {
            type: 'whatsapp_qr_update'
        });
        sendStatusUpdate();
    };
    
    global.whatsappBot = whatsappBot;
    logger.info('WhatsApp Bot initialized (not connected)', {
        type: 'whatsapp_init_success'
    });
} catch (error) {
    logger.error('Failed to initialize WhatsApp Bot', {
        type: 'whatsapp_init_error',
        error: error.message,
        stack: error.stack
    });
}

// Health endpoint is now defined at the top of the file before middleware

// System Health Issues endpoint
app.get('/api/health/issues', async (req, res) => {
    try {
        const healthChecker = new SystemHealthChecker();
        const healthStatus = await healthChecker.performHealthCheck();
        const fixScript = await healthChecker.generateFixScript();
        
        res.json({
            issues: healthStatus.issues,
            fix_script: fixScript,
            last_check: healthStatus.lastCheck
        });
    } catch (error) {
        logger.error('Health issues check failed', {
            type: 'health_issues_error',
            error: error.message
        });
        next(errorHandler.createError('INTERNAL_SERVER_ERROR', 'Failed to get health issues', error));
    }
});

// Start server
app.listen(PORT, async () => {
    console.log(`\n🚀 WhatsApp News Bot Server Started`);
    console.log(`📊 Dashboard: http://localhost:${PORT}`);
    console.log(`🔌 WebSocket: ws://localhost:${WS_PORT}`);
    console.log(`📡 API Health: http://localhost:${PORT}/health`);
    console.log(`\n📋 Available Endpoints:`);
    console.log(`   GET  /health           - Health check`);
    console.log(`   GET  /api/status       - Bot status`);
    console.log(`   GET  /api/qr              - QR code data`);
    console.log(`   GET  /api/contacts        - WhatsApp contacts and groups`);
    console.log(`   GET  /api/scripts         - Generated scripts`);
    console.log(`   GET  /api/headlines       - Generated headlines`);
    console.log(`   GET  /api/queue           - Message queue`);
    console.log(`   POST /api/send-script     - Send script to contacts`);
    console.log(`   POST /api/send-headline   - Send headline to contacts`);
    console.log(`   POST /api/generate-headline - Generate new headline`);
    console.log(`   POST /api/connect         - Connect WhatsApp`);
    console.log(`   POST /api/disconnect      - Disconnect WhatsApp`);
    console.log(`   DELETE /api/scripts/:id   - Delete a script`);
    console.log(`   DELETE /api/headlines/:id - Delete a headline`);
    console.log(`   GET  /qr-code.png         - QR code image`);
    console.log(`   POST /api/test-script     - Test script generation`);
    
    // Start watching files for changes
    watchFiles();
    
    // Initialize analytics dashboard
    const AnalyticsDashboard = require('./analytics-dashboard');
    const analyticsDashboard = new AnalyticsDashboard();
    console.log('📊 Analytics Dashboard initialized');
    
    // Initialize backup system
    const BackupManager = require('./utils/backup-manager');
    const backupManager = new BackupManager();
    console.log('💾 Backup System initialized');
    
    // Send initial status update
    setTimeout(() => sendStatusUpdate(), 1000);
});

// WebSocket server info
console.log(`\n🔌 WebSocket Server: ws://localhost:${WS_PORT}`);
console.log(`   Real-time updates for QR codes and bot status`);

// Graceful shutdown
process.on('SIGINT', () => {
    console.log('\n🛑 Shutting down server...');
    
    // Close WhatsApp bot
    if (whatsappBot) {
        console.log('📱 Stopping WhatsApp Bot...');
    }
    
    // Close WebSocket server
    wss.close(() => {
        console.log('WebSocket server closed');
    });
    
    // Close HTTP server
    process.exit(0);
});

module.exports = { app, wss, broadcastToClients };