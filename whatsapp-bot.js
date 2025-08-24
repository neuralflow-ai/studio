const { default: makeWASocket, DisconnectReason, useMultiFileAuthState } = require('@whiskeysockets/baileys');
const { Boom } = require('@hapi/boom');
const QRCode = require('qrcode');
const fs = require('fs');
const path = require('path');
const PerplexityAI = require('./utils/perplexity');
const WorkflowManager = require('./utils/workflow-manager');
require('dotenv').config();

// File paths
const DATA_DIR = path.join(__dirname, 'data');
const PUBLIC_DIR = path.join(__dirname, 'public');
const CONTACTS_FILE = path.join(DATA_DIR, 'contacts.json');
const SCRIPTS_FILE = path.join(DATA_DIR, 'scripts.json');
const QUEUE_FILE = path.join(DATA_DIR, 'send-queue.json');
const QR_DATA_FILE = path.join(PUBLIC_DIR, 'qr-data.json');
const QR_IMAGE_FILE = path.join(PUBLIC_DIR, 'qr-code.png');

class WhatsAppBot {
    constructor() {
        this.sock = null;
        this.qrCode = null;
        this.isConnected = false;
        this.contacts = { groups: [], contacts: [] };
        this.messageQueue = [];
        this.isProcessingQueue = false;
        this.perplexityAI = new PerplexityAI();
        this.workflowManager = null; // Will be initialized after connection
        this.onStatusUpdate = null; // Callback for status updates
        this.connectionAttempts = 0;
        this.maxConnectionAttempts = 100; // Increased to a high value to keep trying to reconnect
        this.qrRefreshTimer = null;
        this.shouldClearAuth = false; // Flag to control auth state clearing
        
        // Rate limiting configuration
        this.rateLimiter = {
            messagesPerMinute: parseInt(process.env.RATE_LIMIT_PER_MINUTE) || 20,
            messagesSent: 0,
            lastResetTime: Date.now(),
            isLimited: false
        };
        
        // Queue statistics
        this.queueStats = {
            totalProcessed: 0,
            totalFailed: 0,
            lastProcessedTime: null
        };
        
        // Load existing data
        this.loadContacts();
        this.loadQueue();
        
        // Initialize with disconnected status
        this.initializeDisconnectedState();
        
        // Start rate limiter reset interval
        this.startRateLimiterReset();
    }

    // Load contacts from file
    loadContacts() {
        try {
            if (fs.existsSync(CONTACTS_FILE)) {
                this.contacts = JSON.parse(fs.readFileSync(CONTACTS_FILE, 'utf8'));
            }
        } catch (error) {
            console.error('Error loading contacts:', error);
        }
    }

    // Save contacts to file
    saveContacts() {
        try {
            this.contacts.lastUpdated = new Date().toISOString();
            fs.writeFileSync(CONTACTS_FILE, JSON.stringify(this.contacts, null, 2));
        } catch (error) {
            console.error('Error saving contacts:', error);
        }
    }

    // Load message queue
    loadQueue() {
        try {
            if (fs.existsSync(QUEUE_FILE)) {
                const queueData = JSON.parse(fs.readFileSync(QUEUE_FILE, 'utf8'));
                this.messageQueue = queueData.queue || [];
            }
        } catch (error) {
            console.error('Error loading queue:', error);
        }
    }

    // Save message queue
    saveQueue() {
        try {
            const queueData = {
                queue: this.messageQueue,
                processing: this.isProcessingQueue,
                lastProcessed: new Date().toISOString()
            };
            fs.writeFileSync(QUEUE_FILE, JSON.stringify(queueData, null, 2));
        } catch (error) {
            console.error('Error saving queue:', error);
        }
    }

    // Generate and save QR code
    async generateQRCode(qr) {
        try {
            console.log('🔄 Starting QR code generation process...');
            console.log('🔄 QR data length:', qr.length);
            console.log('📁 QR_IMAGE_FILE path:', QR_IMAGE_FILE);
            console.log('📁 QR_DATA_FILE path:', QR_DATA_FILE);
            
            // Ensure public directory exists
            const publicDir = path.dirname(QR_IMAGE_FILE);
            console.log('📁 Public directory path:', publicDir);
            if (!fs.existsSync(publicDir)) {
                fs.mkdirSync(publicDir, { recursive: true });
                console.log('📁 Created public directory:', publicDir);
            } else {
                console.log('📁 Public directory already exists');
            }
            
            // Generate a simple test file to verify permissions
            const testFilePath = path.join(publicDir, 'test-permission.txt');
            try {
                fs.writeFileSync(testFilePath, 'Testing write permissions', 'utf8');
                console.log(`✅ Permission test successful: ${testFilePath}`);
                fs.unlinkSync(testFilePath);
                console.log('✅ Test file removed');
            } catch (permError) {
                console.error(`❌ Permission test failed: ${permError.message}`);
                throw new Error(`Cannot write to public directory: ${permError.message}`);
            }
            
            // Generate QR code as data URL first
            console.log('🔄 Generating QR code as data URL...');
            const qrDataUrl = await QRCode.toDataURL(qr, {
                width: 300,
                margin: 2,
                color: {
                    dark: '#000000',
                    light: '#FFFFFF'
                }
            });
            console.log('✅ QR code data URL generated, length:', qrDataUrl.length);
            
            // Store the raw QR data for later use
            this.qrCode = qrDataUrl;
            
            // Save QR data with the data URL included
            const qrData = {
                qrCode: qrDataUrl, // Store the data URL in qrCode field for consistency
                status: 'waiting_for_scan',
                lastUpdated: new Date().toISOString(),
                connectionAttempts: (this.qrData?.connectionAttempts || 0) + 1,
                timestamp: Date.now(), // Add timestamp for cache busting
                message: 'QR code ready. Scan with WhatsApp to connect.'
            };
            
            this.qrData = qrData;
            console.log('🔄 Saving QR data to file:', QR_DATA_FILE);
            
            // Ensure data directory exists before writing
            const dataDir = path.dirname(QR_DATA_FILE);
            if (!fs.existsSync(dataDir)) {
                fs.mkdirSync(dataDir, { recursive: true });
                console.log('📁 Created data directory for QR data:', dataDir);
            }
            
            fs.writeFileSync(QR_DATA_FILE, JSON.stringify(qrData, null, 2));
            console.log('✅ QR data saved successfully');
            
            // Extract and save the image data
            try {
                console.log(`🔄 Writing QR image to: ${QR_IMAGE_FILE}`);
                const base64Data = qrDataUrl.replace(/^data:image\/png;base64,/, '');
                const qrBuffer = Buffer.from(base64Data, 'base64');
                console.log(`🔄 QR buffer created, size: ${qrBuffer.length} bytes`);
                fs.writeFileSync(QR_IMAGE_FILE, qrBuffer);
                console.log(`✅ QR image saved to: ${QR_IMAGE_FILE}`);
                
                // Double-check file exists
                if (fs.existsSync(QR_IMAGE_FILE)) {
                    const stats = fs.statSync(QR_IMAGE_FILE);
                    console.log('✅ QR Code file created successfully:', QR_IMAGE_FILE, `(${stats.size} bytes)`);
                } else {
                    console.error('❌ QR code file was not created at path:', QR_IMAGE_FILE);
                    throw new Error('QR code file was not created');
                }
            } catch (writeError) {
                console.error(`❌ Error writing QR image: ${writeError.message}`);
                throw writeError;
            }
            
            // Update connection status to qr_ready
            this.updateConnectionStatus('qr_ready');
            
            // Log QR code generation success
            console.log('✅ QR code generation completed successfully');
            
            console.log('✅ QR Code generated and saved to:', QR_IMAGE_FILE);
            console.log('📱 Scan the QR code with WhatsApp to connect');
            
            // Trigger immediate status update callback
            if (this.onStatusUpdate) {
                this.onStatusUpdate();
            }
            
            // Reset connection attempts when a new QR code is generated
            // This ensures we don't hit the max attempts limit too quickly
            this.connectionAttempts = 1;
            return true;
        } catch (error) {
            console.error('❌ Error generating QR code:', error);
            console.error('Error details:', error.message);
            console.error('Stack trace:', error.stack);
            
            // Update status to show error
            this.updateConnectionStatus('qr_error');
            return false;
        }
    }

    // Update connection status
    // Initialize disconnected state on startup
    initializeDisconnectedState() {
        try {
            console.log('🔄 Initializing WhatsApp with disconnected state...');
            
            // Ensure data directory exists
            if (!fs.existsSync(DATA_DIR)) {
                fs.mkdirSync(DATA_DIR, { recursive: true });
                console.log('📁 Created data directory:', DATA_DIR);
            }
            
            // Ensure public directory exists
            if (!fs.existsSync(PUBLIC_DIR)) {
                fs.mkdirSync(PUBLIC_DIR, { recursive: true });
                console.log('📁 Created public directory:', PUBLIC_DIR);
            }
            
            // Clear any existing QR code and set disconnected status
            const qrData = {
                qrCode: null,
                status: 'disconnected',
                lastUpdated: new Date().toISOString(),
                connectionAttempts: 0,
                timestamp: Date.now(),
                message: 'WhatsApp disconnected. Click Connect to generate QR code.'
            };
            
            this.qrData = qrData;
            this.qrCode = null;
            this.isConnected = false;
            
            fs.writeFileSync(QR_DATA_FILE, JSON.stringify(qrData, null, 2));
            
            // Remove existing QR code image if it exists
            if (fs.existsSync(QR_IMAGE_FILE)) {
                fs.unlinkSync(QR_IMAGE_FILE);
                console.log('🗑️ Removed existing QR code image');
            }
            
            console.log('✅ WhatsApp initialized with disconnected state');
        } catch (error) {
            console.error('❌ Error initializing disconnected state:', error);
            console.error('Error details:', error.message);
        }
    }

    updateConnectionStatus(status) {
        try {
            console.log(`Updating connection status to: ${status}`);
            
            // Add a message based on status
            let statusMessage = '';
            switch(status) {
                case 'connected':
                    statusMessage = 'WhatsApp connected successfully. Ready to send messages.';
                    break;
                case 'disconnected':
                    statusMessage = 'WhatsApp disconnected. Click Connect to generate QR code.';
                    break;
                case 'connecting':
                    statusMessage = 'Connecting to WhatsApp. Please wait...';
                    break;
                case 'qr_ready':
                    statusMessage = 'QR code ready. Scan with WhatsApp to connect.';
                    break;
                case 'qr_error':
                    statusMessage = 'Error generating QR code. Please try again.';
                    break;
                case 'failed':
                    statusMessage = 'Connection failed. Please try again.';
                    break;
                case 'error':
                    statusMessage = 'Error connecting to WhatsApp. Please try again.';
                    break;
                default:
                    statusMessage = `WhatsApp status: ${status}`;
            }
            
            // Preserve the QR code data URL when updating status
            // Only clear it when disconnected or failed
            const shouldClearQrCode = ['disconnected', 'failed', 'error'].includes(status);
            
            const qrData = {
                qrCode: shouldClearQrCode ? null : this.qrCode,
                status: status,
                lastUpdated: new Date().toISOString(),
                connectionAttempts: this.qrData?.connectionAttempts || 0,
                timestamp: Date.now(), // Add timestamp for cache busting
                message: statusMessage
            };
            
            this.qrData = qrData;
            fs.writeFileSync(QR_DATA_FILE, JSON.stringify(qrData, null, 2));
            
            // If we have a QR code and we're in a state that should display QR, make sure the image file exists
            if ((status === 'qr_ready' || status === 'waiting_for_scan' || status === 'connecting' || status === 'test-fix') && this.qrCode && this.qrCode.startsWith('data:image/png;base64,')) {
                try {
                    console.log('Ensuring QR code image file exists...');
                    const base64Data = this.qrCode.replace(/^data:image\/png;base64,/, '');
                    const qrBuffer = Buffer.from(base64Data, 'base64');
                    fs.writeFileSync(QR_IMAGE_FILE, qrBuffer);
                    console.log(`QR image file refreshed at: ${QR_IMAGE_FILE}`);
                    
                    // Double-check file exists
                    if (fs.existsSync(QR_IMAGE_FILE)) {
                        const stats = fs.statSync(QR_IMAGE_FILE);
                        console.log('✅ QR Code file created successfully:', QR_IMAGE_FILE, `(${stats.size} bytes)`);
                    } else {
                        console.error('❌ QR code file was not created at path:', QR_IMAGE_FILE);
                        throw new Error('QR code file was not created');
                    }
                } catch (error) {
                    console.error('Error ensuring QR image file exists:', error);
                    // Try one more time with a delay
                    setTimeout(() => {
                        try {
                            console.log('Retrying QR code image file creation...');
                            const base64Data = this.qrCode.replace(/^data:image\/png;base64,/, '');
                            const qrBuffer = Buffer.from(base64Data, 'base64');
                            fs.writeFileSync(QR_IMAGE_FILE, qrBuffer);
                            console.log(`QR image file created on retry at: ${QR_IMAGE_FILE}`);
                        } catch (retryError) {
                            console.error('Final error creating QR image file:', retryError);
                        }
                    }, 1000);
                }
            }
            
            // Update connection state
            const previousConnectionState = this.isConnected;
            this.isConnected = status === 'connected';
            
            // If connection state changed from connected to disconnected, clear QR refresh timer
            if (previousConnectionState && !this.isConnected) {
                console.log('Connection state changed from connected to disconnected');
                if (this.qrRefreshTimer) {
                    clearTimeout(this.qrRefreshTimer);
                    this.qrRefreshTimer = null;
                }
            }
            
            // Trigger immediate status update callback
            if (this.onStatusUpdate) {
                this.onStatusUpdate();
            }
        } catch (error) {
            console.error('Error updating connection status:', error);
        }
    }

    // Process message with Perplexity AI
    async processWithPerplexity(message) {
        return await this.perplexityAI.generateNewsScript(message);
    }

    // Save generated script
    saveScript(originalMessage, generatedScript) {
        try {
            let scripts = { scripts: [], totalGenerated: 0 };
            
            if (fs.existsSync(SCRIPTS_FILE)) {
                scripts = JSON.parse(fs.readFileSync(SCRIPTS_FILE, 'utf8'));
            }

            const newScript = {
                id: Date.now().toString(),
                originalMessage,
                generatedScript,
                timestamp: new Date().toISOString(),
                status: 'generated'
            };

            scripts.scripts.push(newScript);
            scripts.totalGenerated = scripts.scripts.length;
            scripts.lastGenerated = new Date().toISOString();

            fs.writeFileSync(SCRIPTS_FILE, JSON.stringify(scripts, null, 2));
            
            return newScript;
        } catch (error) {
            console.error('Error saving script:', error);
            return null;
        }
    }

    // Add message to queue
    addToQueue(jid, message, type = 'text', priority = 'normal') {
        const queueItem = {
            id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
            jid,
            message,
            type,
            priority, // high, normal, low
            timestamp: new Date().toISOString(),
            status: 'pending',
            retryCount: 0,
            maxRetries: parseInt(process.env.MAX_RETRIES) || 3,
            lastAttempt: null,
            errorMessage: null
        };

        // Insert based on priority
        if (priority === 'high') {
            this.messageQueue.unshift(queueItem);
        } else {
            this.messageQueue.push(queueItem);
        }
        
        this.saveQueue();
        console.log(`Added message to queue (Priority: ${priority}):`, message.substring(0, 50) + '...');
        
        if (!this.isProcessingQueue) {
            this.processQueue();
        }
    }

    // Process message queue with enhanced rate limiting and retry logic
    async processQueue() {
        if (this.isProcessingQueue || this.messageQueue.length === 0) {
            return;
        }
        
        // Check if socket is available
        if (!this.sock || !this.isConnected) {
            console.log('⚠️ Cannot process queue: WhatsApp is not connected');
            // Don't mark messages as failed, they will be processed when connection is restored
            setTimeout(() => this.processQueue(), 10000); // Try again in 10 seconds
            return;
        }

        this.isProcessingQueue = true;
        console.log(`Processing queue with ${this.messageQueue.length} items...`);
        
        while (this.messageQueue.length > 0) {
            // Check rate limiting
            if (this.rateLimiter.isLimited) {
                console.log('Rate limit reached, pausing queue processing...');
                break;
            }
            
            const item = this.messageQueue.shift();
            item.lastAttempt = new Date().toISOString();
            
            try {
                // Check if socket is still connected
                if (!this.sock || !this.isConnected) {
                    console.log('⚠️ Connection lost while processing queue, returning message to queue');
                    this.messageQueue.unshift(item);
                    break; // Exit the loop, will retry later
                }
                
                // Check if we can send more messages
                if (!this.canSendMessage()) {
                    // Put item back at the beginning and wait
                    this.messageQueue.unshift(item);
                    console.log('Rate limit reached, waiting...');
                    await this.waitForRateLimit();
                    continue;
                }
                
                // Verify the JID is valid before sending
                if (!item.jid || (!item.jid.endsWith('@s.whatsapp.net') && !item.jid.endsWith('@g.us'))) {
                    console.error(`❌ Invalid JID format: ${item.jid}`);
                    item.status = 'failed';
                    item.errorMessage = 'Invalid JID format';
                    continue; // Skip this message
                }
                
                // Send the message with timeout protection
                const sendPromise = this.sock.sendMessage(item.jid, { text: item.message });
                const timeoutPromise = new Promise((_, reject) => 
                    setTimeout(() => reject(new Error('Send timeout')), 15000)
                );
                
                await Promise.race([sendPromise, timeoutPromise]);
                
                // Update statistics
                this.rateLimiter.messagesSent++;
                this.queueStats.totalProcessed++;
                this.queueStats.lastProcessedTime = new Date().toISOString();
                
                console.log(`✅ Message sent to ${item.jid} (${this.rateLimiter.messagesSent}/${this.rateLimiter.messagesPerMinute}):`, item.message.substring(0, 50) + '...');
                
                // Rate limiting delay between messages
                const delay = parseInt(process.env.MESSAGE_DELAY) || 2000;
                await new Promise(resolve => setTimeout(resolve, delay));
                
            } catch (error) {
                console.error('❌ Error sending message:', error.message);
                
                // Handle retry logic
                item.retryCount++;
                item.errorMessage = error.message;
                
                if (item.retryCount < item.maxRetries) {
                    // Retry with exponential backoff
                    const retryDelay = Math.min(1000 * Math.pow(2, item.retryCount), 30000);
                    console.log(`🔄 Retrying message in ${retryDelay}ms (attempt ${item.retryCount}/${item.maxRetries})`);
                    
                    setTimeout(() => {
                        item.status = 'pending';
                        this.messageQueue.push(item);
                        this.saveQueue();
                    }, retryDelay);
                } else {
                    // Max retries reached, mark as failed
                    item.status = 'failed';
                    this.queueStats.totalFailed++;
                    console.log(`❌ Message failed permanently after ${item.maxRetries} attempts:`, item.message.substring(0, 50) + '...');
                    
                    // Save failed message for manual review
                    this.saveFailedMessage(item);
                }
            }
        }

        this.isProcessingQueue = false;
        this.saveQueue();
        
        if (this.messageQueue.length > 0) {
            // Schedule next processing if there are still items
            setTimeout(() => this.processQueue(), 5000);
        }
    }

    // Rate limiting methods
    startRateLimiterReset() {
        setInterval(() => {
            this.rateLimiter.messagesSent = 0;
            this.rateLimiter.lastResetTime = Date.now();
            this.rateLimiter.isLimited = false;
            console.log('📊 Rate limiter reset - can send', this.rateLimiter.messagesPerMinute, 'messages this minute');
        }, 60000); // Reset every minute
    }
    
    canSendMessage() {
        return this.rateLimiter.messagesSent < this.rateLimiter.messagesPerMinute;
    }
    
    async waitForRateLimit() {
        const timeUntilReset = 60000 - (Date.now() - this.rateLimiter.lastResetTime);
        const waitTime = Math.max(timeUntilReset, 5000); // Wait at least 5 seconds
        
        this.rateLimiter.isLimited = true;
        console.log(`⏳ Waiting ${Math.round(waitTime/1000)}s for rate limit reset...`);
        
        await new Promise(resolve => setTimeout(resolve, waitTime));
        this.rateLimiter.isLimited = false;
    }
    
    // Save failed messages for manual review
    saveFailedMessage(item) {
        try {
            const failedFile = path.join(DATA_DIR, 'failed-messages.json');
            let failedMessages = [];
            
            if (fs.existsSync(failedFile)) {
                failedMessages = JSON.parse(fs.readFileSync(failedFile, 'utf8'));
            }
            
            failedMessages.push({
                ...item,
                failedAt: new Date().toISOString()
            });
            
            // Keep only last 100 failed messages
            if (failedMessages.length > 100) {
                failedMessages = failedMessages.slice(-100);
            }
            
            fs.writeFileSync(failedFile, JSON.stringify(failedMessages, null, 2));
        } catch (error) {
            console.error('Error saving failed message:', error);
        }
    }
    
    // Get queue statistics
    getQueueStats() {
        return {
            ...this.queueStats,
            currentQueueSize: this.messageQueue.length,
            isProcessing: this.isProcessingQueue,
            rateLimiter: {
                messagesPerMinute: this.rateLimiter.messagesPerMinute,
                messagesSent: this.rateLimiter.messagesSent,
                remainingThisMinute: this.rateLimiter.messagesPerMinute - this.rateLimiter.messagesSent,
                isLimited: this.rateLimiter.isLimited
            }
        };
    }
    
    // Clear failed messages from queue
    clearFailedMessages() {
        const beforeCount = this.messageQueue.length;
        this.messageQueue = this.messageQueue.filter(item => item.status !== 'failed');
        const removedCount = beforeCount - this.messageQueue.length;
        
        this.saveQueue();
        console.log(`🧹 Cleared ${removedCount} failed messages from queue`);
        return removedCount;
    }
    
    // Retry all failed messages
    retryFailedMessages() {
        let retriedCount = 0;
        
        this.messageQueue.forEach(item => {
            if (item.status === 'failed') {
                item.status = 'pending';
                item.retryCount = 0;
                item.errorMessage = null;
                retriedCount++;
            }
        });
        
        this.saveQueue();
        console.log(`🔄 Reset ${retriedCount} failed messages for retry`);
        
        if (retriedCount > 0 && !this.isProcessingQueue) {
            this.processQueue();
        }
        
        return retriedCount;
    }

    // Find group by name
    findGroupByName(name) {
        const group = this.contacts.groups.find(group => 
            group.name && group.name.toLowerCase().includes(name.toLowerCase())
        );
        
        if (!group) {
            console.warn(`⚠️ Group not found: ${name}`);
        }
        
        return group;
    }
    
    // Verify target groups exist and log their status
    verifyTargetGroups() {
        try {
            console.log('🔍 Verifying target groups...');
            
            const scriptGroup = this.findGroupByName(process.env.SCRIPT_TARGET_GROUP);
            const visualGroup = this.findGroupByName(process.env.VISUAL_TARGET_GROUP);
            
            if (scriptGroup) {
                console.log(`✅ Script target group found: ${process.env.SCRIPT_TARGET_GROUP} (${scriptGroup.jid})`);
            } else {
                console.error(`❌ Script target group not found: ${process.env.SCRIPT_TARGET_GROUP}`);
            }
            
            if (visualGroup) {
                console.log(`✅ Visual target group found: ${process.env.VISUAL_TARGET_GROUP} (${visualGroup.jid})`);
            } else {
                console.error(`❌ Visual target group not found: ${process.env.VISUAL_TARGET_GROUP}`);
            }
            
            return { scriptGroup, visualGroup };
        } catch (error) {
            console.error('Error verifying target groups:', error);
            return { scriptGroup: null, visualGroup: null };
        }
    }

    // Start WhatsApp connection
    async startConnection() {
        try {
            // Update status to connecting
            this.updateConnectionStatus('connecting');
            
            // Generate a test QR code first to ensure the QR code generation works
            // This helps ensure the QR code file is created before the actual connection
            const testQrData = 'https://example.com/test-qr-code';
            try {
                await this.generateQRCode(testQrData);
                console.log('✅ Test QR code generated successfully');
            } catch (qrError) {
                console.error('❌ Failed to generate test QR code:', qrError);
            }
            
            // Increment connection attempts
            this.connectionAttempts++;
            console.log(`Connection attempt ${this.connectionAttempts}/${this.maxConnectionAttempts}`);
            
            // Stop if too many attempts
            if (this.connectionAttempts > this.maxConnectionAttempts) {
                console.log('Max connection attempts reached. Stopping automatic reconnection.');
                this.updateConnectionStatus('failed');
                return;
            }
            
            // Always clear auth state to prevent 401 Unauthorized errors
            const authDir = path.join(__dirname, 'auth_info_baileys');
            if (fs.existsSync(authDir)) {
                console.log('🔄 Clearing auth state to prevent 401 Unauthorized errors...');
                fs.rmSync(authDir, { recursive: true, force: true });
            }
            this.shouldClearAuth = false;
            console.log('📁 Creating fresh auth state for new session');
            
            const { state, saveCreds } = await useMultiFileAuthState('auth_info_baileys');
            
            // Create a proper logger implementation
            const logger = {
                level: 'silent',
                info: () => {},
                error: () => {},
                warn: () => {},
                debug: () => {},
                trace: () => {},
                child: () => logger
            };
            
            this.sock = makeWASocket({
                auth: state,
                printQRInTerminal: true, // Enable terminal QR for debugging
                logger: logger,
                qrTimeout: 0, // Disable QR timeout to prevent automatic disconnection
                connectTimeoutMs: 0, // Disable connection timeout to prevent automatic disconnection
                defaultQueryTimeoutMs: 300000, // Increase query timeout to 5 minutes
                keepAliveIntervalMs: 10000, // More frequent keep-alive for better persistence
                browser: ['WhatsApp News Bot', 'Desktop', '1.0.0'], // Standard browser info
                version: [2, 2412, 54], // Use stable WhatsApp Web version
                markOnlineOnConnect: false, // Don't mark as online immediately
                syncFullHistory: false, // Don't sync full history for faster connection
                generateHighQualityLinkPreview: false, // Disable link previews for performance
                retryRequestDelayMs: 250, // Add retry delay
                maxMsgRetryCount: 5, // Increase retry count
                patchMessageBeforeSending: true, // Patch messages for better delivery
                getMessage: async (key) => {
                    return { conversation: 'Hello' }; // Simple message getter
                },
                // Disable automatic logout on connection close
                // Prevent disconnection after QR scan
                reconnectMode: 'on-any-error', // Always try to reconnect on any error
                // This helps maintain the session even when connection is temporarily lost
                shouldIgnoreJid: () => false,
                // Set mobile link timeout to 0 to prevent automatic disconnection
                mobileLinkTimeoutMs: 0,
                // Enable automatic reconnection handling
                fireInitQueries: true,
                // Additional settings to maintain connection
                emitOwnEvents: true,
                // Prevent automatic logout
                shouldSyncHistoryMessage: () => false
            });

            this.sock.ev.on('connection.update', async (update) => {
                const { connection, lastDisconnect, qr } = update;
                
                if (qr) {
                    console.log('✅ New QR code received, generating image...');
                    console.log('📱 QR Code Data Length:', qr.length);
                    
                    // Update status to qr_ready before generating QR code
                    this.updateConnectionStatus('qr_ready');
                    
                    // Try multiple times to generate QR code if needed
                    let qrGenerated = false;
                    let attempts = 0;
                    const maxAttempts = 3;
                    
                    while (!qrGenerated && attempts < maxAttempts) {
                        attempts++;
                        try {
                            await this.generateQRCode(qr);
                            console.log(`✅ QR code successfully generated and saved (attempt ${attempts})`);
                            
                            // Double-check file exists
                            if (fs.existsSync(QR_IMAGE_FILE)) {
                                const stats = fs.statSync(QR_IMAGE_FILE);
                                console.log('✅ Verified QR Code file exists:', QR_IMAGE_FILE, `(${stats.size} bytes)`);
                                qrGenerated = true;
                                
                                // Update status to waiting_for_scan after successful QR generation
                                this.updateConnectionStatus('waiting_for_scan');
                            } else {
                                console.error(`❌ QR code file was not created (attempt ${attempts})`);
                                // Short delay before retry
                                await new Promise(resolve => setTimeout(resolve, 1000));
                            }
                        } catch (qrError) {
                            console.error(`❌ Error generating QR code (attempt ${attempts}):`, qrError);
                            // Short delay before retry
                            await new Promise(resolve => setTimeout(resolve, 1000));
                        }
                    }
                    
                    if (!qrGenerated) {
                        console.error('❌ Failed to generate QR code after multiple attempts');
                    }
                    
                    // Set a timer to refresh QR code if not scanned within 80 seconds
                    // Only if we're not already connected
                    if (this.qrRefreshTimer) {
                        clearTimeout(this.qrRefreshTimer);
                    }
                    
                    // Only set QR refresh timer if we're not connected
                    // This prevents automatic disconnection after successful QR scan
                    if (!this.isConnected) {
                        // Set a very long timeout to prevent automatic disconnection
                        this.qrRefreshTimer = setTimeout(() => {
                            console.log('⏰ QR code still active, maintaining connection...');
                            // Don't restart the connection or end the socket
                            // This effectively prevents automatic disconnection
                        }, 86400000); // 24 hours timeout
                    }
                }
                
                if (connection === 'close') {
                    const shouldReconnect = (lastDisconnect?.error)?.output?.statusCode !== DisconnectReason.loggedOut;
                    const errorCode = lastDisconnect?.error?.output?.statusCode;
                    
                    console.log('Connection closed due to:', lastDisconnect?.error);
                    console.log('Error code:', errorCode);
                    this.updateConnectionStatus('disconnected');
                    
                    // Check if this is a manual disconnect (initiated by user)
                    const isManualDisconnect = errorCode === DisconnectReason.loggedOut;
                    
                    // Only attempt to reconnect if it's not a manual disconnect
                    if (!isManualDisconnect && shouldReconnect && this.connectionAttempts < this.maxConnectionAttempts) {
                        if (errorCode === DisconnectReason.restartRequired) {
                            console.log(`Restart required (attempt ${this.connectionAttempts}/${this.maxConnectionAttempts}), reconnecting in 5 seconds...`);
                            setTimeout(() => this.startConnection(), 5000);
                        } else if (errorCode === DisconnectReason.connectionLost) {
                            console.log(`Connection lost (attempt ${this.connectionAttempts}/${this.maxConnectionAttempts}), reconnecting in 8 seconds...`);
                            setTimeout(() => this.startConnection(), 8000);
                        } else {
                            console.log(`Other disconnect reason (attempt ${this.connectionAttempts}/${this.maxConnectionAttempts}), waiting 15 seconds before reconnect...`);
                            setTimeout(() => this.startConnection(), 15000);
                        }
                    } else {
                        if (isManualDisconnect) {
                            console.log('Manual disconnect detected - not attempting to reconnect');
                            this.initializeDisconnectedState();
                        } else if (this.connectionAttempts >= this.maxConnectionAttempts) {
                            console.log('❌ Max connection attempts reached. Please scan the QR code or restart the connection manually.');
                            this.updateConnectionStatus('failed');
                        } else {
                            console.log('Not reconnecting - logged out or permanent disconnect');
                            this.initializeDisconnectedState();
                        }
                    }
                } else if (connection === 'open') {
                    console.log('WhatsApp connection opened successfully!');
                    this.connectionAttempts = 0; // Reset attempts on successful connection
                    this.updateConnectionStatus('connected');
                    
                    // Clear QR refresh timer if it exists
                    if (this.qrRefreshTimer) {
                        clearTimeout(this.qrRefreshTimer);
                        this.qrRefreshTimer = null;
                    }
                    
                    // Set up a keep-alive ping to prevent disconnection
                    if (this.keepAliveInterval) {
                        clearInterval(this.keepAliveInterval);
                    }
                    
                    this.keepAliveInterval = setInterval(() => {
                        if (this.sock && this.isConnected) {
                            console.log('🔄 Sending keep-alive ping to maintain connection');
                            // This is a lightweight operation to keep the connection alive
                            this.sock.sendPresenceUpdate('available');
                        }
                    }, 30000); // Every 30 seconds
                    
                    await this.discoverContacts();
                    
                    // Initialize workflow manager after connection
                    this.workflowManager = new WorkflowManager(this);
                    console.log('🚀 Pakistani News Workflow Manager initialized');
                    
                    // Verify target groups exist and log their status
                    this.verifyTargetGroups();
                }
            });

            this.sock.ev.on('creds.update', saveCreds);
            
            this.sock.ev.on('messages.upsert', async (m) => {
                const message = m.messages[0];
                if (!message.message || message.key.fromMe) return;

                const messageText = message.message.conversation || 
                                 message.message.extendedTextMessage?.text || '';
                
                const chatId = message.key.remoteJid;
                const isGroup = chatId.endsWith('@g.us');
                
                if (isGroup) {
                    const groupInfo = await this.sock.groupMetadata(chatId);
                    
                    // Check if this is the VP CONTENT group (Pakistani news workflow)
                    if (groupInfo.subject === process.env.VP_CONTENT_GROUP) {
                        console.log('🇵🇰 VP CONTENT group message detected!');
                        if (this.workflowManager) {
                            await this.workflowManager.processVPContent(messageText, message.messageTimestamp);
                        }
                    }
                    // Check if this is the original source group
                    else if (groupInfo.subject === process.env.SOURCE_GROUP_NAME) {
                        console.log(`Message received from ${process.env.SOURCE_GROUP_NAME}:`, messageText);
                        
                        // Process with Perplexity AI
                        const generatedScript = await this.processWithPerplexity(messageText);
                        
                        // Save the script
                        const savedScript = this.saveScript(messageText, generatedScript);
                        
                        if (savedScript) {
                            // Find target groups and add to queue
                            const scriptGroup = this.findGroupByName(process.env.SCRIPT_TARGET_GROUP);
                            const visualGroup = this.findGroupByName(process.env.VISUAL_TARGET_GROUP);
                            
                            if (scriptGroup) {
                                console.log(`📤 Adding script to queue for group: ${process.env.SCRIPT_TARGET_GROUP}`);
                                this.addToQueue(scriptGroup.jid, generatedScript, 'text', 'high'); // Set high priority
                                
                                // Add confirmation message to source group
                                this.addToQueue(chatId, `✅ Script generated and queued for "${process.env.SCRIPT_TARGET_GROUP}" group`, 'text', 'normal');
                            } else {
                                console.error(`❌ Cannot send script - target group not found: ${process.env.SCRIPT_TARGET_GROUP}`);
                                // Notify source group about the error
                                this.addToQueue(chatId, `⚠️ Error: Script target group "${process.env.SCRIPT_TARGET_GROUP}" not found`, 'text', 'high');
                            }
                            
                            if (visualGroup) {
                                console.log(`📤 Adding visual content request to queue for group: ${process.env.VISUAL_TARGET_GROUP}`);
                                this.addToQueue(visualGroup.jid, `Visual content for: ${messageText.substring(0, 100)}...`, 'text', 'high');
                                
                                // Add confirmation message to source group
                                this.addToQueue(chatId, `✅ Visual content request queued for "${process.env.VISUAL_TARGET_GROUP}" group`, 'text', 'normal');
                            } else {
                                console.error(`❌ Cannot send visual content request - target group not found: ${process.env.VISUAL_TARGET_GROUP}`);
                                // Notify source group about the error
                                this.addToQueue(chatId, `⚠️ Error: Visual target group "${process.env.VISUAL_TARGET_GROUP}" not found`, 'text', 'high');
                            }
                            
                            // Process queue immediately
                            if (!this.isProcessingQueue) {
                                this.processQueue();
                            }
                        }
                    }
                }
            });
            
        } catch (error) {
            console.error('Error starting WhatsApp connection:', error);
            this.updateConnectionStatus('error');
            
            // Don't automatically retry on certain errors
            if (error.message && error.message.includes('ENOENT')) {
                console.error('File system error - check permissions and paths');
                return;
            }
            
            // Only retry if under max attempts
            if (this.connectionAttempts < this.maxConnectionAttempts) {
                const retryDelay = Math.min(30000, 5000 * Math.pow(2, this.connectionAttempts || 0));
                console.log(`Retrying connection in ${retryDelay/1000} seconds... (attempt ${this.connectionAttempts}/${this.maxConnectionAttempts})`);
                setTimeout(() => this.startConnection(), retryDelay);
            } else {
                console.log('❌ Max connection attempts reached due to errors. Please restart manually.');
                this.updateConnectionStatus('failed');
            }
        }
    }

    // Discover and save contacts
    async discoverContacts() {
        try {
            const groups = await this.sock.groupFetchAllParticipating();
            
            this.contacts.groups = Object.values(groups).map(group => ({
                jid: group.id,
                name: group.subject,
                participants: group.participants.length,
                lastUpdated: new Date().toISOString()
            }));
            
            console.log(`Discovered ${this.contacts.groups.length} groups`);
            this.saveContacts();
            
        } catch (error) {
            console.error('Error discovering contacts:', error);
        }
    }

    // Clear authentication state manually
    clearAuthState() {
        try {
            console.log('🧹 Manually clearing authentication state...');
            this.shouldClearAuth = true; // Set flag for next connection
            
            const authDir = path.join(__dirname, 'auth_info_baileys');
            if (fs.existsSync(authDir)) {
                fs.rmSync(authDir, { recursive: true, force: true });
                console.log('✅ Authentication state cleared');
            }
            
            // Reset connection attempts
            this.connectionAttempts = 0;
            
            // Clear QR refresh timer
            if (this.qrRefreshTimer) {
                clearTimeout(this.qrRefreshTimer);
                this.qrRefreshTimer = null;
            }
            
            // Also clear QR data
            this.initializeDisconnectedState();
            
            // Update status
            this.updateConnectionStatus('disconnected');
            
            return true;
        } catch (error) {
            console.error('Error clearing auth state:', error);
            return false;
        }
    }

    // Manual restart method
    async restartConnection() {
        try {
            console.log('🔄 Manually restarting WhatsApp connection...');
            
            // Disconnect current connection if exists
            if (this.sock) {
                await this.disconnect();
            }
            
            // Clear auth state and reset attempts
            this.clearAuthState();
            
            // Wait a moment then start fresh connection
            setTimeout(() => {
                this.startConnection();
            }, 2000);
            
            return true;
        } catch (error) {
            console.error('Error restarting connection:', error);
            return false;
        }
    }

    // Disconnect WhatsApp
    async disconnect() {
        try {
            if (this.sock) {
                console.log('Disconnecting WhatsApp...');
                
                // Clear any existing QR refresh timer
                if (this.qrRefreshTimer) {
                    clearTimeout(this.qrRefreshTimer);
                    this.qrRefreshTimer = null;
                }
                
                // Set flag to prevent automatic reconnection
                this.shouldClearAuth = true;
                
                // Reset connection attempts to prevent auto-reconnect
                this.connectionAttempts = this.maxConnectionAttempts;
                
                await this.sock.logout();
                this.sock = null;
                this.isConnected = false;
                this.updateConnectionStatus('disconnected');
                console.log('WhatsApp disconnected successfully');
                return { success: true, message: 'WhatsApp disconnected successfully' };
            } else {
                return { success: false, message: 'WhatsApp is not connected' };
            }
        } catch (error) {
            console.error('Error disconnecting WhatsApp:', error);
            
            // Even on error, ensure we're fully disconnected
            this.sock = null;
            this.isConnected = false;
            this.updateConnectionStatus('disconnected');
            
            // Reset connection attempts to prevent auto-reconnect
            this.connectionAttempts = this.maxConnectionAttempts;
            
            return { success: false, message: 'Error during disconnect: ' + error.message };
        }
    }

    // Initialize disconnected state
    initializeDisconnectedState() {
        this.updateConnectionStatus('disconnected');
        this.isConnected = false;
        
        // Clear all timers and intervals
        if (this.qrRefreshTimer) {
            clearTimeout(this.qrRefreshTimer);
            this.qrRefreshTimer = null;
        }
        
        if (this.keepAliveInterval) {
            clearInterval(this.keepAliveInterval);
            this.keepAliveInterval = null;
        }
        
        // Don't immediately set sock to null to allow for reconnection attempts
        // Only set to null if it's a manual disconnect or max retries reached
        if (this.connectionAttempts >= this.maxConnectionAttempts) {
            this.sock = null;
        }
    }
    
    // Start the bot
    async start() {
        console.log('Starting WhatsApp News Bot...');
        console.log('Environment:', {
            sourceGroup: process.env.SOURCE_GROUP_NAME,
            scriptTarget: process.env.SCRIPT_TARGET_GROUP,
            visualTarget: process.env.VISUAL_TARGET_GROUP
        });
        
        // Reset connection attempts
        this.connectionAttempts = 0;
        
        // Always start fresh - clear any existing state
        this.initializeDisconnectedState();
        
        await this.startConnection();
    }
}

// Export the WhatsAppBot class for use in server.js

module.exports = WhatsAppBot;