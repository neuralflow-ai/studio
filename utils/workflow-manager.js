const PakistaniScriptGenerator = require('./pakistani-script-generator');
const ContentModerationSystem = require('./content-moderation');
const fs = require('fs');
const path = require('path');
const logger = require('./logger');

class WorkflowManager {
    constructor(whatsappBot) {
        this.bot = whatsappBot;
        this.scriptGenerator = new PakistaniScriptGenerator();
        this.moderationSystem = new ContentModerationSystem();
        this.pendingContent = new Map(); // Store content waiting for processing
        this.scriptDatabase = new Map(); // Store all generated scripts
        this.assignmentTracker = new Map(); // Track anchor assignments
        this.recordingTracker = new Map(); // Track video recordings
        
        // Enhanced orchestration features
        this.priorityQueue = new Map(); // Priority-based content processing
        this.automatedScheduler = new Map(); // Automated scheduling system
        this.qualityAssurance = new Map(); // QA tracking
        this.performanceMetrics = new Map(); // Performance monitoring
        this.workflowTemplates = new Map(); // Workflow templates
        this.notificationSystem = new Map(); // Advanced notifications
        
        // File paths
        this.workflowDataPath = path.join(__dirname, '../data/workflow-data.json');
        this.orchestrationDataPath = path.join(__dirname, '../data/orchestration-data.json');
        this.loadWorkflowData();
        this.loadOrchestrationData();
        
        // Initialize orchestration systems
        this.initializeOrchestrationSystems();
        
        // Start content monitoring
        this.startContentMonitoring();
    }

    // Load workflow data from file
    loadWorkflowData() {
        try {
            if (fs.existsSync(this.workflowDataPath)) {
                const data = JSON.parse(fs.readFileSync(this.workflowDataPath, 'utf8'));
                this.scriptDatabase = new Map(data.scripts || []);
                this.assignmentTracker = new Map(data.assignments || []);
                this.recordingTracker = new Map(data.recordings || []);
            }
        } catch (error) {
            console.error('Error loading workflow data:', error);
        }
    }

    // Save workflow data to file
    saveWorkflowData() {
        try {
            const data = {
                scripts: Array.from(this.scriptDatabase.entries()),
                assignments: Array.from(this.assignmentTracker.entries()),
                recordings: Array.from(this.recordingTracker.entries()),
                lastUpdated: new Date().toISOString()
            };
            fs.writeFileSync(this.workflowDataPath, JSON.stringify(data, null, 2));
        } catch (error) {
            console.error('Error saving workflow data:', error);
        }
    }

    // Load orchestration data from file
    loadOrchestrationData() {
        try {
            if (fs.existsSync(this.orchestrationDataPath)) {
                const data = JSON.parse(fs.readFileSync(this.orchestrationDataPath, 'utf8'));
                this.priorityQueue = new Map(data.priorityQueue || []);
                this.automatedScheduler = new Map(data.automatedScheduler || []);
                this.qualityAssurance = new Map(data.qualityAssurance || []);
                this.performanceMetrics = new Map(data.performanceMetrics || []);
                this.workflowTemplates = new Map(data.workflowTemplates || []);
                this.notificationSystem = new Map(data.notificationSystem || []);
                logger.info('Orchestration data loaded successfully');
            }
        } catch (error) {
            logger.error('Error loading orchestration data:', error);
        }
    }

    // Save orchestration data to file
    saveOrchestrationData() {
        try {
            const data = {
                priorityQueue: Array.from(this.priorityQueue.entries()),
                automatedScheduler: Array.from(this.automatedScheduler.entries()),
                qualityAssurance: Array.from(this.qualityAssurance.entries()),
                performanceMetrics: Array.from(this.performanceMetrics.entries()),
                workflowTemplates: Array.from(this.workflowTemplates.entries()),
                notificationSystem: Array.from(this.notificationSystem.entries()),
                lastUpdated: new Date().toISOString()
            };
            fs.writeFileSync(this.orchestrationDataPath, JSON.stringify(data, null, 2));
        } catch (error) {
            logger.error('Error saving orchestration data:', error);
        }
    }

    // Initialize orchestration systems
    initializeOrchestrationSystems() {
        try {
            // Initialize workflow templates
            this.initializeWorkflowTemplates();
            
            // Start automated scheduler
            this.startAutomatedScheduler();
            
            // Initialize quality assurance system
            this.initializeQualityAssurance();
            
            // Start performance monitoring
            this.startPerformanceMonitoring();
            
            // Initialize notification system
            this.initializeNotificationSystem();
            
            logger.info('🚀 Automated workflow orchestration system initialized');
        } catch (error) {
            logger.error('Error initializing orchestration systems:', error);
        }
    }

    // Initialize workflow templates
    initializeWorkflowTemplates() {
        const templates = {
            'breaking_news': {
                priority: 'urgent',
                processingTime: 2, // minutes
                requiredSteps: ['script_generation', 'copy_check', 'graphics', 'assignment'],
                autoAssign: true,
                qualityChecks: ['fact_check', 'language_check', 'timing_check']
            },
            'regular_news': {
                priority: 'high',
                processingTime: 5, // minutes
                requiredSteps: ['script_generation', 'copy_check', 'graphics', 'assignment'],
                autoAssign: false,
                qualityChecks: ['language_check', 'timing_check']
            },
            'feature_story': {
                priority: 'medium',
                processingTime: 10, // minutes
                requiredSteps: ['script_generation', 'copy_check', 'graphics', 'raw_videos', 'assignment'],
                autoAssign: false,
                qualityChecks: ['fact_check', 'language_check', 'timing_check', 'visual_check']
            },
            'entertainment': {
                priority: 'low',
                processingTime: 15, // minutes
                requiredSteps: ['script_generation', 'copy_check', 'graphics', 'assignment'],
                autoAssign: false,
                qualityChecks: ['language_check', 'timing_check']
            }
        };
        
        Object.entries(templates).forEach(([key, template]) => {
            this.workflowTemplates.set(key, template);
        });
        
        logger.info('Workflow templates initialized');
    }

    // Start automated scheduler
    startAutomatedScheduler() {
        // Run scheduler every 30 seconds
        setInterval(() => {
            this.processScheduledTasks();
        }, 30000);
        
        logger.info('📅 Automated scheduler started');
    }

    // Initialize quality assurance system
    initializeQualityAssurance() {
        const qaRules = {
            'script_length': { min: 800, max: 1200, weight: 0.3 },
            'readability': { threshold: 0.7, weight: 0.2 },
            'fact_accuracy': { threshold: 0.8, weight: 0.3 },
            'language_quality': { threshold: 0.8, weight: 0.2 }
        };
        
        this.qualityAssurance.set('rules', qaRules);
        this.qualityAssurance.set('scores', new Map());
        
        logger.info('✅ Quality assurance system initialized');
    }

    // Start performance monitoring
    startPerformanceMonitoring() {
        // Monitor performance every minute
        setInterval(() => {
            this.collectPerformanceMetrics();
        }, 60000);
        
        logger.info('📊 Performance monitoring started');
    }

    // Initialize notification system
    initializeNotificationSystem() {
        const notificationRules = {
            'urgent_content': { delay: 0, escalation: 300000 }, // 5 minutes
            'high_priority': { delay: 60000, escalation: 600000 }, // 10 minutes
            'medium_priority': { delay: 300000, escalation: 1800000 }, // 30 minutes
            'low_priority': { delay: 900000, escalation: 3600000 } // 1 hour
        };
        
        this.notificationSystem.set('rules', notificationRules);
        this.notificationSystem.set('pending', new Map());
        
        // Process notifications every 30 seconds
        setInterval(() => {
            this.processNotifications();
        }, 30000);
        
        logger.info('🔔 Notification system initialized');
    }

    // Start monitoring VP CONTENT group
    startContentMonitoring() {
        console.log('🔍 Starting VP CONTENT group monitoring...');
        
        // Set up priority-based content processing
        setInterval(async () => {
            // Process pending content items that haven't been processed yet
            try {
                const pendingItems = Array.from(this.pendingContent.entries())
                    .filter(([, item]) => !item.processed);
                
                if (pendingItems.length > 0) {
                    logger.info(`Processing ${pendingItems.length} pending content items`);
                    
                    // Process up to 5 oldest pending items
                    for (const [messageId, item] of pendingItems.slice(0, 5)) {
                        if (!item.processed) {
                            await this.processContentItemWithOrchestration(messageId);
                        }
                    }
                }
            } catch (error) {
                logger.error('Error processing pending content:', error);
            }
            
            await this.processPriorityQueue();
        }, parseInt(process.env.CONTENT_WAIT_TIME_MINUTES || 5) * 60 * 1000);
    }
    
    // Process pending content
    async processPendingContent() {
        try {
            const pendingItems = Array.from(this.pendingContent.entries())
                .filter(([, item]) => !item.processed)
                .sort(([, a], [, b]) => {
                    // Sort by priority first, then by timestamp
                    const priorityValues = {
                        'urgent': 4,
                        'high': 3,
                        'medium': 2,
                        'low': 1
                    };
                    
                    const aPriority = priorityValues[a.priority] || 2;
                    const bPriority = priorityValues[b.priority] || 2;
                    
                    if (aPriority !== bPriority) {
                        return bPriority - aPriority; // Higher priority first
                    }
                    
                    return a.timestamp - b.timestamp; // Older items first
                });
            
            // Process up to 5 oldest pending items
            for (const [messageId, item] of pendingItems.slice(0, 5)) {
                if (!item.processed) {
                    await this.processContentItemWithOrchestration(messageId);
                }
            }
        } catch (error) {
            logger.error('Error processing pending content:', error);
        }
    }

    // Handle incoming content from VP CONTENT group with enhanced orchestration
    async handleVPContentMessage(message, messageId) {
        try {
            logger.info('📥 New content received from VP CONTENT:', message.substring(0, 100) + '...');
            
            // Detect content priority and type
            const contentAnalysis = await this.analyzeContent(message);
            const priority = this.determinePriority(contentAnalysis);
            const workflowTemplate = this.getWorkflowTemplate(contentAnalysis.type);
            
            // Store content with enhanced metadata
            const contentItem = {
                content: message,
                timestamp: Date.now(),
                processed: false,
                priority: priority,
                contentType: contentAnalysis.type,
                workflowTemplate: workflowTemplate,
                estimatedProcessingTime: workflowTemplate.processingTime,
                qualityChecks: workflowTemplate.qualityChecks,
                autoAssign: workflowTemplate.autoAssign
            };
            
            this.pendingContent.set(messageId, contentItem);
            
            // Add to priority queue
            this.addToPriorityQueue(messageId, contentItem);
            
            // Schedule processing based on priority
            const processingDelay = this.calculateProcessingDelay(priority, workflowTemplate);
            
            setTimeout(async () => {
                await this.processContentItemWithOrchestration(messageId);
            }, processingDelay);
            
            // Create notification
            this.createNotification(messageId, contentItem);
            
            // Record performance metric
            this.recordMetric('content_received', {
                messageId,
                priority,
                contentType: contentAnalysis.type,
                timestamp: Date.now()
            });

        } catch (error) {
            logger.error('Error handling VP CONTENT message:', error);
        }
    }

    // Alias method for WhatsApp bot compatibility
    async processVPContent(message, messageTimestamp) {
        const messageId = `msg_${messageTimestamp}_${Date.now()}`;
        return await this.handleVPContentMessage(message, messageId);
    }

    // Analyze content to determine type and characteristics
    async analyzeContent(content) {
        try {
            const analysis = {
                type: 'regular_news',
                urgency: 'normal',
                keywords: [],
                sentiment: 'neutral',
                complexity: 'medium'
            };
            
            const lowerContent = content.toLowerCase();
            
            // Detect breaking news
            if (lowerContent.includes('breaking') || lowerContent.includes('urgent') || 
                lowerContent.includes('فوری') || lowerContent.includes('خبر')) {
                analysis.type = 'breaking_news';
                analysis.urgency = 'urgent';
            }
            
            // Detect entertainment content
            else if (lowerContent.includes('entertainment') || lowerContent.includes('celebrity') ||
                     lowerContent.includes('فلم') || lowerContent.includes('اداکار')) {
                analysis.type = 'entertainment';
                analysis.urgency = 'low';
            }
            
            // Detect feature stories
            else if (content.length > 1000 || lowerContent.includes('investigation') ||
                     lowerContent.includes('تحقیقات') || lowerContent.includes('خصوصی رپورٹ')) {
                analysis.type = 'feature_story';
                analysis.urgency = 'medium';
            }
            
            // Extract keywords
            const keywords = content.match(/\b\w{4,}\b/g) || [];
            analysis.keywords = keywords.slice(0, 10);
            
            return analysis;
        } catch (error) {
            logger.error('Error analyzing content:', error);
            return { type: 'regular_news', urgency: 'normal', keywords: [], sentiment: 'neutral', complexity: 'medium' };
        }
    }

    // Determine priority based on content analysis
    determinePriority(contentAnalysis) {
        const priorityMap = {
            'breaking_news': 'urgent',
            'regular_news': 'high',
            'feature_story': 'medium',
            'entertainment': 'low'
        };
        
        return priorityMap[contentAnalysis.type] || 'medium';
    }

    // Get workflow template based on content type
    getWorkflowTemplate(contentType) {
        return this.workflowTemplates.get(contentType) || this.workflowTemplates.get('regular_news');
    }

    // Calculate processing delay based on priority
    calculateProcessingDelay(priority, template) {
        const delayMap = {
            'urgent': 0, // Process immediately
            'high': 2 * 60 * 1000, // 2 minutes
            'medium': 5 * 60 * 1000, // 5 minutes
            'low': 10 * 60 * 1000 // 10 minutes
        };
        
        return delayMap[priority] || 5 * 60 * 1000;
    }

    // Add content to priority queue
    addToPriorityQueue(messageId, contentItem) {
        const priorityValue = {
            'urgent': 4,
            'high': 3,
            'medium': 2,
            'low': 1
        }[contentItem.priority] || 2;
        
        this.priorityQueue.set(messageId, {
            ...contentItem,
            priorityValue,
            queuedAt: Date.now()
        });
        
        this.saveOrchestrationData();
    }

    // Process priority queue
    async processPriorityQueue() {
        try {
            const queueItems = Array.from(this.priorityQueue.entries())
                .sort(([,a], [,b]) => b.priorityValue - a.priorityValue || a.queuedAt - b.queuedAt);
            
            for (const [messageId, item] of queueItems.slice(0, 3)) { // Process top 3 items
                if (!item.processed && Date.now() - item.queuedAt > item.estimatedProcessingTime * 60 * 1000) {
                    await this.processContentItemWithOrchestration(messageId);
                }
            }
        } catch (error) {
            logger.error('Error processing priority queue:', error);
        }
    }

    // Enhanced content processing with orchestration
    async processContentItemWithOrchestration(messageId) {
        try {
            const contentItem = this.pendingContent.get(messageId);
            if (!contentItem || contentItem.processed) return;

            logger.info('⚙️ Processing content item with orchestration:', messageId);
            
            const startTime = Date.now();
            const { content, workflowTemplate, qualityChecks } = contentItem;
            
            // Detect content type
            const contentType = this.scriptGenerator.detectContentType(content);
            
            // Generate 9-minute monologue script
            const scriptData = await this.scriptGenerator.generateMonologueScript(content, contentType);
            
            // Generate poster content
            const posterContent = await this.scriptGenerator.generatePosterContent(scriptData.fullScript);
            
            // Generate thumbnail lines
            const thumbnailLines = await this.scriptGenerator.generateThumbnailLines(scriptData.fullScript);
            
            // Create comprehensive script object with orchestration data
            const scriptId = `script_${Date.now()}`;
            const scriptObject = {
                id: scriptId,
                originalContent: content,
                contentType: contentType,
                script: scriptData,
                posterContent: posterContent,
                thumbnailLines: thumbnailLines,
                createdAt: new Date().toISOString(),
                status: 'generated',
                priority: contentItem.priority,
                workflowTemplate: workflowTemplate,
                orchestration: {
                    processingStarted: startTime,
                    processingCompleted: null,
                    qualityScore: null,
                    automatedSteps: [],
                    manualSteps: []
                },
                workflow: {
                    sentToResearcher: false,
                    sentToGraphics: false,
                    sentToRawVideos: false,
                    copyChecked: false,
                    finalApproved: false
                }
            };
            
            // Perform content moderation first
            logger.info('🔍 Running content moderation checks...');
            const moderationResult = await this.moderationSystem.moderateContent(content, contentType);
            scriptObject.moderation = moderationResult;
            
            // Check if content passes moderation
            if (moderationResult.status === 'rejected') {
                logger.warn(`❌ Content rejected by moderation: ${scriptId} - Score: ${moderationResult.overallScore}%`);
                scriptObject.status = 'rejected';
                scriptObject.orchestration.processingCompleted = Date.now();
                this.scriptDatabase.set(scriptId, scriptObject);
                this.saveWorkflowData();
                contentItem.processed = true;
                return scriptObject;
            }
            
            if (moderationResult.status === 'requires_review') {
                logger.warn(`⚠️ Content requires manual review: ${scriptId} - Score: ${moderationResult.overallScore}%`);
                scriptObject.status = 'pending_review';
            }
            
            // Perform quality assurance checks
            const qualityScore = await this.performQualityAssurance(scriptObject, qualityChecks);
            scriptObject.orchestration.qualityScore = qualityScore;
            
            // Store in database
            this.scriptDatabase.set(scriptId, scriptObject);
            this.saveWorkflowData();
            
            // Execute workflow steps based on template
            await this.executeWorkflowSteps(scriptObject);
            
            // Mark as processed
            contentItem.processed = true;
            scriptObject.orchestration.processingCompleted = Date.now();
            
            // Record performance metrics
            this.recordMetric('content_processed', {
                messageId,
                scriptId,
                processingTime: Date.now() - startTime,
                qualityScore,
                priority: contentItem.priority
            });
            
            // Remove from priority queue
            this.priorityQueue.delete(messageId);
            this.saveOrchestrationData();
            
            logger.info('✅ Content processing completed with orchestration for:', scriptId);
            
            return scriptObject;
            
        } catch (error) {
            logger.error('Error processing content item with orchestration:', error);
        }
    }

    // Legacy method for backward compatibility
    async processContentItem(messageId) {
        return await this.processContentItemWithOrchestration(messageId);
    }

    // Execute workflow steps based on template
    async executeWorkflowSteps(scriptObject) {
        try {
            const { workflowTemplate } = scriptObject;
            const steps = workflowTemplate.requiredSteps;
            
            // Send to Demo script group first
            await this.sendToScriptTargetGroup(scriptObject);
            
            for (const step of steps) {
                switch (step) {
                    case 'script_generation':
                        // Already completed
                        scriptObject.orchestration.automatedSteps.push('script_generation');
                        break;
                        
                    case 'copy_check':
                        await this.sendToVPResearcher(scriptObject);
                        scriptObject.orchestration.automatedSteps.push('copy_check');
                        break;
                        
                    case 'graphics':
                        await this.sendToVPGraphics(scriptObject);
                        scriptObject.orchestration.automatedSteps.push('graphics');
                        break;
                        
                    case 'raw_videos':
                        if (scriptObject.originalContent.includes('video') || scriptObject.originalContent.includes('ویڈیو')) {
                            await this.sendToVPRawVideos(scriptObject);
                            scriptObject.orchestration.automatedSteps.push('raw_videos');
                        }
                        break;
                        
                    case 'assignment':
                        if (workflowTemplate.autoAssign) {
                            await this.autoAssignScript(scriptObject);
                            scriptObject.orchestration.automatedSteps.push('assignment');
                        } else {
                            scriptObject.orchestration.manualSteps.push('assignment');
                        }
                        break;
                }
            }
            
        } catch (error) {
             logger.error('Error executing workflow steps:', error);
         }
     }

    // Perform quality assurance checks
    async performQualityAssurance(scriptObject, qualityChecks) {
        try {
            let totalScore = 0;
            let checkCount = 0;
            
            const qaRules = this.qualityAssurance.get('rules');
            
            for (const check of qualityChecks) {
                let score = 0;
                
                switch (check) {
                    case 'script_length':
                        const wordCount = scriptObject.script.wordCount || 0;
                        if (wordCount >= qaRules.script_length.min && wordCount <= qaRules.script_length.max) {
                            score = 1;
                        } else {
                            score = Math.max(0, 1 - Math.abs(wordCount - (qaRules.script_length.min + qaRules.script_length.max) / 2) / 200);
                        }
                        break;
                        
                    case 'language_check':
                        // Simple language quality check based on script structure
                        const hasUrduContent = /[\u0600-\u06FF]/.test(scriptObject.script.fullScript);
                        const hasProperStructure = scriptObject.script.fullScript.includes('\n');
                        score = (hasUrduContent ? 0.5 : 0) + (hasProperStructure ? 0.5 : 0);
                        break;
                        
                    case 'timing_check':
                        const estimatedDuration = scriptObject.script.estimatedDuration || 0;
                        score = estimatedDuration >= 8 && estimatedDuration <= 10 ? 1 : 0.7;
                        break;
                        
                    case 'fact_check':
                        // Placeholder for fact checking - would integrate with fact-checking service
                        score = 0.8; // Default score
                        break;
                        
                    case 'visual_check':
                        // Check if poster content is generated properly
                        score = scriptObject.posterContent && scriptObject.posterContent.posterLine ? 1 : 0.5;
                        break;
                }
                
                totalScore += score * qaRules[check]?.weight || 0.2;
                checkCount++;
            }
            
            const finalScore = checkCount > 0 ? totalScore : 0.8;
            
            // Store QA score
            const qaScores = this.qualityAssurance.get('scores') || new Map();
            qaScores.set(scriptObject.id, {
                score: finalScore,
                checks: qualityChecks,
                timestamp: Date.now()
            });
            this.qualityAssurance.set('scores', qaScores);
            
            return finalScore;
            
        } catch (error) {
            logger.error('Error performing quality assurance:', error);
            return 0.5; // Default score on error
        }
    }

    // Auto-assign script to available anchor
    async autoAssignScript(scriptObject) {
        try {
            // Get available anchors (this would be configured based on your anchor list)
            const availableAnchors = ['Anchor1', 'Anchor2', 'Anchor3']; // Replace with actual anchor management
            
            // Simple round-robin assignment for now
            const anchorIndex = Array.from(this.scriptDatabase.keys()).length % availableAnchors.length;
            const selectedAnchor = availableAnchors[anchorIndex];
            
            // Calculate scheduled time based on priority
            const now = new Date();
            const scheduledTime = new Date(now.getTime() + (scriptObject.priority === 'urgent' ? 30 : 60) * 60 * 1000);
            
            await this.assignToAnchor(scriptObject.id, selectedAnchor, scheduledTime.toISOString());
            
            logger.info(`📋 Auto-assigned script ${scriptObject.id} to ${selectedAnchor}`);
            
        } catch (error) {
            logger.error('Error auto-assigning script:', error);
        }
    }

    // Send script to VP RESEARCHER group
    async sendToVPResearcher(scriptObject) {
        try {
            const researcherGroup = this.bot.findGroupByName(process.env.VP_RESEARCHER_GROUP);
            if (!researcherGroup) {
                console.error('VP RESEARCHER group not found');
                return;
            }

            const message = `📝 **Copy Check Required**\n\n**Script ID:** ${scriptObject.id}\n\n**Heading:** ${scriptObject.script.heading}\n\n**Script:**\n${scriptObject.script.fullScript}\n\n**Word Count:** ${scriptObject.script.wordCount}\n**Estimated Duration:** ${scriptObject.script.estimatedDuration} minutes`;
            
            this.bot.addToQueue(researcherGroup.jid, message, 'text', 'high');
            scriptObject.workflow.sentToResearcher = true;
            
            console.log('📤 Script sent to VP RESEARCHER group:', scriptObject.id);
        } catch (error) {
            console.error('Error sending to VP RESEARCHER:', error);
        }
    }

    // Send poster content to VP GRAPHICS
    async sendToVPGraphics(scriptObject) {
        try {
            const graphicsGroup = this.bot.findGroupByName(process.env.VP_GRAPHICS_GROUP);
            if (!graphicsGroup) {
                console.error('VP GRAPHICS group not found');
                return;
            }

            const message = `🎨 **Graphics Content Request**\n\n**Script ID:** ${scriptObject.id}\n\n**Poster Line:** ${scriptObject.posterContent.posterLine}\n\n**Description:**\n${scriptObject.posterContent.description.join('\n')}\n\n**Caption:** ${scriptObject.posterContent.caption}`;
            
            this.bot.addToQueue(graphicsGroup.jid, message, 'text', 'high');
            scriptObject.workflow.sentToGraphics = true;
            
            console.log('📤 Poster content sent to VP GRAPHICS group:', scriptObject.id);
        } catch (error) {
            console.error('Error sending to VP GRAPHICS:', error);
        }
    }

    // Send video content to VP RAW VIDEOS
    async sendToVPRawVideos(scriptObject) {
        try {
            const rawVideosGroup = this.bot.findGroupByName(process.env.VP_RAW_VIDEOS_GROUP);
            if (!rawVideosGroup) {
                console.error('VP RAW VIDEOS group not found');
                return;
            }

            const message = `🎬 **Video Content Processing**\n\n**Script ID:** ${scriptObject.id}\n\n**Summary Poster Line:** ${scriptObject.posterContent.posterLine}\n\n**Jacket Line:** ${scriptObject.script.heading}\n\n**Description:**\n${scriptObject.posterContent.description.join('\n')}\n\n**Caption:** ${scriptObject.posterContent.caption}`;
            
            this.bot.addToQueue(rawVideosGroup.jid, message, 'text', 'high');
            scriptObject.workflow.sentToRawVideos = true;
            
            console.log('📤 Video content sent to VP RAW VIDEOS group:', scriptObject.id);
        } catch (error) {
            console.error('Error sending to VP RAW VIDEOS:', error);
        }
    }
    
    // Send script to target group (Demo script)
    async sendToScriptTargetGroup(scriptObject) {
        try {
            const scriptTargetGroup = this.bot.findGroupByName(process.env.SCRIPT_TARGET_GROUP);
            if (!scriptTargetGroup) {
                console.error(`Script target group '${process.env.SCRIPT_TARGET_GROUP}' not found`);
                return;
            }

            const message = `📝 **Generated Script**\n\n**Script ID:** ${scriptObject.id}\n\n**Heading:** ${scriptObject.script.heading}\n\n**Script:**\n${scriptObject.script.fullScript}\n\n**Word Count:** ${scriptObject.script.wordCount}\n**Estimated Duration:** ${scriptObject.script.estimatedDuration} minutes`;
            
            this.bot.addToQueue(scriptTargetGroup.jid, message, 'text', 'high');
            
            console.log(`📤 Script sent to ${process.env.SCRIPT_TARGET_GROUP} group:`, scriptObject.id);
        } catch (error) {
            console.error(`Error sending to ${process.env.SCRIPT_TARGET_GROUP}:`, error);
        }
    }

    // Handle copy-checked scripts from FINAL SCRIPT GROUP
    async handleFinalScript(scriptId, approvedScript) {
        try {
            const scriptObject = this.scriptDatabase.get(scriptId);
            if (!scriptObject) {
                console.error('Script not found:', scriptId);
                return;
            }

            // Update script with approved version
            scriptObject.script.finalScript = approvedScript;
            scriptObject.workflow.copyChecked = true;
            scriptObject.workflow.finalApproved = true;
            scriptObject.status = 'approved';
            
            this.saveWorkflowData();
            
            console.log('✅ Script approved and ready for assignment:', scriptId);
            
            // Notify admin for anchor selection
            return scriptObject;
            
        } catch (error) {
            console.error('Error handling final script:', error);
        }
    }

    // Assign script to anchor
    async assignToAnchor(scriptId, anchorName, scheduledTime) {
        try {
            const scriptObject = this.scriptDatabase.get(scriptId);
            if (!scriptObject) {
                console.error('Script not found:', scriptId);
                return;
            }

            const assignmentId = `assignment_${Date.now()}`;
            const assignment = {
                id: assignmentId,
                scriptId: scriptId,
                anchorName: anchorName,
                scheduledTime: scheduledTime,
                status: 'assigned',
                createdAt: new Date().toISOString()
            };
            
            this.assignmentTracker.set(assignmentId, assignment);
            scriptObject.assignment = assignment;
            
            // Send to anchor via WhatsApp
            await this.sendScriptToAnchor(scriptObject, anchorName);
            
            // Send assignment info to VP ASSIGNMENTS group
            await this.sendToVPAssignments(assignment);
            
            this.saveWorkflowData();
            
            console.log('📋 Script assigned to anchor:', anchorName, 'for', scheduledTime);
            
        } catch (error) {
            console.error('Error assigning to anchor:', error);
        }
    }

    // Send script to anchor
    async sendScriptToAnchor(scriptObject, anchorName) {
        try {
            // Find anchor in contacts (assuming anchors are in contacts)
            const anchor = this.bot.contacts.contacts.find(contact => 
                contact.name && contact.name.toLowerCase().includes(anchorName.toLowerCase())
            );
            
            if (!anchor) {
                console.error('Anchor contact not found:', anchorName);
                return;
            }

            const message = `🎯 **Script Assignment**\n\n**Script ID:** ${scriptObject.id}\n\n**Heading:** ${scriptObject.script.heading}\n\n**Script:**\n${scriptObject.script.finalScript || scriptObject.script.fullScript}\n\n**Duration:** ${scriptObject.script.estimatedDuration} minutes\n\n**Scheduled Time:** ${scriptObject.assignment.scheduledTime}\n\nPlease confirm when you can record this script.`;
            
            this.bot.addToQueue(anchor.jid, message, 'text', 'high');
            
            console.log('📤 Script sent to anchor:', anchorName);
        } catch (error) {
            console.error('Error sending script to anchor:', error);
        }
    }

    // Send assignment info to VP ASSIGNMENTS group
    async sendToVPAssignments(assignment) {
        try {
            const assignmentsGroup = this.bot.findGroupByName(process.env.VP_ASSIGNMENTS_GROUP);
            if (!assignmentsGroup) {
                console.error('VP ASSIGNMENTS group not found');
                return;
            }

            const message = `📅 **New Assignment**\n\n**Assignment ID:** ${assignment.id}\n**Script ID:** ${assignment.scriptId}\n**Anchor:** ${assignment.anchorName}\n**Scheduled Time:** ${assignment.scheduledTime}\n**Status:** ${assignment.status}`;
            
            this.bot.addToQueue(assignmentsGroup.jid, message, 'text', 'normal');
            
            console.log('📤 Assignment sent to VP ASSIGNMENTS group:', assignment.id);
        } catch (error) {
            console.error('Error sending to VP ASSIGNMENTS:', error);
        }
    }

    // Handle recording completion
    async handleRecordingComplete(scriptId, editorName) {
        try {
            const scriptObject = this.scriptDatabase.get(scriptId);
            if (!scriptObject) {
                console.error('Script not found:', scriptId);
                return;
            }

            const recordingId = `recording_${Date.now()}`;
            const recording = {
                id: recordingId,
                scriptId: scriptId,
                editorName: editorName,
                recordedAt: new Date().toISOString(),
                status: 'recorded'
            };
            
            this.recordingTracker.set(recordingId, recording);
            scriptObject.recording = recording;
            
            // Send to UNIQUE IDEAS group for editing
            await this.sendToUniqueIdeas(scriptObject);
            
            this.saveWorkflowData();
            
            console.log('🎥 Recording completed for script:', scriptId);
            
        } catch (error) {
            console.error('Error handling recording completion:', error);
        }
    }

    // Send to UNIQUE IDEAS group for editing
    async sendToUniqueIdeas(scriptObject) {
        try {
            const uniqueIdeasGroup = this.bot.findGroupByName(process.env.UNIQUE_IDEAS_GROUP);
            if (!uniqueIdeasGroup) {
                console.error('UNIQUE IDEAS group not found');
                return;
            }

            const message = `💡 **Video Ready for Editing**\n\n**Script ID:** ${scriptObject.id}\n**Recording ID:** ${scriptObject.recording.id}\n**Recorded At:** ${scriptObject.recording.recordedAt}\n\n**Thumbnail Lines:**\n${scriptObject.thumbnailLines}\n\n**Visual Links:** [To be generated]\n\nVideo is ready for editing.`;
            
            this.bot.addToQueue(uniqueIdeasGroup.jid, message, 'text', 'normal');
            
            console.log('📤 Video info sent to UNIQUE IDEAS group:', scriptObject.id);
        } catch (error) {
            console.error('Error sending to UNIQUE IDEAS:', error);
        }
    }

    // Get workflow statistics
    getWorkflowStats() {
        const totalScripts = this.scriptDatabase.size;
        const pendingScripts = Array.from(this.scriptDatabase.values()).filter(s => s.status === 'generated').length;
        const approvedScripts = Array.from(this.scriptDatabase.values()).filter(s => s.status === 'approved').length;
        const totalAssignments = this.assignmentTracker.size;
        const totalRecordings = this.recordingTracker.size;
        
        return {
            totalScripts,
            pendingScripts,
            approvedScripts,
            totalAssignments,
            totalRecordings,
            pendingContent: this.pendingContent.size
        };
    }

    // Get all scripts for admin dashboard
    getAllScripts() {
        return Array.from(this.scriptDatabase.values());
    }

    // Get script by ID
    getScript(scriptId) {
        return this.scriptDatabase.get(scriptId);
    }

    // Create notification for content processing
    createNotification(messageId, contentItem) {
        try {
            const notificationRules = this.notificationSystem.get('rules');
            const rule = notificationRules[contentItem.priority + '_priority'] || notificationRules['medium_priority'];
            
            const notification = {
                id: `notif_${Date.now()}`,
                messageId: messageId,
                type: 'content_processing',
                priority: contentItem.priority,
                createdAt: Date.now(),
                scheduledAt: Date.now() + rule.delay,
                escalationAt: Date.now() + rule.escalation,
                sent: false,
                escalated: false
            };
            
            const pendingNotifications = this.notificationSystem.get('pending') || new Map();
            pendingNotifications.set(notification.id, notification);
            this.notificationSystem.set('pending', pendingNotifications);
            
            this.saveOrchestrationData();
            
        } catch (error) {
            logger.error('Error creating notification:', error);
        }
    }

    // Process pending notifications
    async processNotifications() {
        try {
            const pendingNotifications = this.notificationSystem.get('pending') || new Map();
            const now = Date.now();
            
            for (const [notifId, notification] of pendingNotifications.entries()) {
                if (!notification.sent && now >= notification.scheduledAt) {
                    await this.sendNotification(notification);
                    notification.sent = true;
                }
                
                if (!notification.escalated && now >= notification.escalationAt) {
                    await this.escalateNotification(notification);
                    notification.escalated = true;
                }
                
                // Remove old notifications (older than 24 hours)
                if (now - notification.createdAt > 24 * 60 * 60 * 1000) {
                    pendingNotifications.delete(notifId);
                }
            }
            
            this.saveOrchestrationData();
            
        } catch (error) {
            logger.error('Error processing notifications:', error);
        }
    }

    // Send notification
    async sendNotification(notification) {
        try {
            // This would integrate with your notification system (WhatsApp, email, etc.)
            logger.info(`🔔 Notification: ${notification.type} - Priority: ${notification.priority}`);
            
        } catch (error) {
            logger.error('Error sending notification:', error);
        }
    }

    // Escalate notification
    async escalateNotification(notification) {
        try {
            logger.warn(`⚠️ Escalated notification: ${notification.type} - Priority: ${notification.priority}`);
            
        } catch (error) {
            logger.error('Error escalating notification:', error);
        }
    }

    // Record performance metric
    recordMetric(metricType, data) {
        try {
            const metrics = this.performanceMetrics.get(metricType) || [];
            metrics.push({
                ...data,
                recordedAt: Date.now()
            });
            
            // Keep only last 1000 metrics per type
            if (metrics.length > 1000) {
                metrics.splice(0, metrics.length - 1000);
            }
            
            this.performanceMetrics.set(metricType, metrics);
            
        } catch (error) {
            logger.error('Error recording metric:', error);
        }
    }

    // Collect performance metrics
    collectPerformanceMetrics() {
        try {
            const now = Date.now();
            const oneHourAgo = now - 60 * 60 * 1000;
            
            // Calculate processing metrics
            const processedMetrics = this.performanceMetrics.get('content_processed') || [];
            const recentProcessed = processedMetrics.filter(m => m.recordedAt > oneHourAgo);
            
            const avgProcessingTime = recentProcessed.length > 0 
                ? recentProcessed.reduce((sum, m) => sum + m.processingTime, 0) / recentProcessed.length 
                : 0;
            
            const avgQualityScore = recentProcessed.length > 0
                ? recentProcessed.reduce((sum, m) => sum + m.qualityScore, 0) / recentProcessed.length
                : 0;
            
            // Record system metrics
            this.recordMetric('system_performance', {
                avgProcessingTime,
                avgQualityScore,
                contentProcessedLastHour: recentProcessed.length,
                pendingContentCount: this.pendingContent.size,
                priorityQueueSize: this.priorityQueue.size,
                totalScripts: this.scriptDatabase.size
            });
            
            this.saveOrchestrationData();
            
        } catch (error) {
            logger.error('Error collecting performance metrics:', error);
        }
    }

    // Process scheduled tasks
    async processScheduledTasks() {
        try {
            const scheduledTasks = this.automatedScheduler.get('tasks') || new Map();
            const now = Date.now();
            
            for (const [taskId, task] of scheduledTasks.entries()) {
                if (!task.completed && now >= task.scheduledTime) {
                    await this.executeScheduledTask(task);
                    task.completed = true;
                    task.completedAt = now;
                }
                
                // Remove completed tasks older than 24 hours
                if (task.completed && now - task.completedAt > 24 * 60 * 60 * 1000) {
                    scheduledTasks.delete(taskId);
                }
            }
            
            this.saveOrchestrationData();
            
        } catch (error) {
            logger.error('Error processing scheduled tasks:', error);
        }
    }

    // Execute scheduled task
    async executeScheduledTask(task) {
        try {
            switch (task.type) {
                case 'auto_assign':
                    const script = this.scriptDatabase.get(task.scriptId);
                    if (script && !script.assignment) {
                        await this.autoAssignScript(script);
                    }
                    break;
                    
                case 'quality_review':
                    // Trigger quality review for scripts
                    break;
                    
                case 'performance_report':
                    // Generate performance report
                    break;
            }
            
            logger.info(`✅ Executed scheduled task: ${task.type}`);
            
        } catch (error) {
            logger.error('Error executing scheduled task:', error);
        }
    }

    // Get enhanced workflow statistics
    getEnhancedWorkflowStats() {
        const basicStats = this.getWorkflowStats();
        
        // Calculate quality metrics
        const qaScores = this.qualityAssurance.get('scores') || new Map();
        const scores = Array.from(qaScores.values()).map(s => s.score);
        const avgQualityScore = scores.length > 0 ? scores.reduce((a, b) => a + b, 0) / scores.length : 0;
        
        // Calculate processing metrics
        const processedMetrics = this.performanceMetrics.get('content_processed') || [];
        const recentMetrics = processedMetrics.filter(m => Date.now() - m.recordedAt < 24 * 60 * 60 * 1000);
        const avgProcessingTime = recentMetrics.length > 0 
            ? recentMetrics.reduce((sum, m) => sum + m.processingTime, 0) / recentMetrics.length 
            : 0;
        
        return {
            ...basicStats,
            orchestration: {
                priorityQueueSize: this.priorityQueue.size,
                avgQualityScore: Math.round(avgQualityScore * 100) / 100,
                avgProcessingTime: Math.round(avgProcessingTime / 1000), // in seconds
                contentProcessedToday: recentMetrics.length,
                automatedAssignments: Array.from(this.assignmentTracker.values())
                    .filter(a => a.automated).length,
                pendingNotifications: (this.notificationSystem.get('pending') || new Map()).size
            }
        };
    }
}

module.exports = WorkflowManager;