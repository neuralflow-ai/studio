const logger = require('./logger');
require('dotenv').config();

/**
 * Advanced AI Content Generation Orchestrator
 * Manages multiple AI models with intelligent routing, fallbacks, and optimization
 */
class AIOrchestrator {
    constructor(services = {}) {
        this.logger = logger;
        this.initializeServices(services);
        this.setupHealthMonitoring();
        this.setupPerformanceTracking();
    }

    /**
     * Initialize all AI services with dependency injection
     */
    initializeServices(services = {}) {
        try {
            // Core AI Services (injected or null)
            this.perplexityAI = services.perplexityAI || null;
            this.geminiAI = services.geminiAI || null;
            
            // Specialized Processors (injected or null)
            this.videoProcessor = services.videoProcessor || null;
            this.scriptGenerator = services.scriptGenerator || null;
            this.posterGenerator = services.posterGenerator || null;
            
            // Service Registry
            this.services = {
                perplexity: {
                    instance: this.perplexityAI,
                    priority: 1,
                    capabilities: ['news-script', 'content-generation', 'research'],
                    status: 'unknown',
                    lastUsed: null,
                    errorCount: 0,
                    avgResponseTime: 0
                },
                gemini: {
                    instance: this.geminiAI,
                    priority: 2,
                    capabilities: ['news-script', 'content-generation', 'creative-writing'],
                    status: 'unknown',
                    lastUsed: null,
                    errorCount: 0,
                    avgResponseTime: 0
                }
            };
            
            // Content Type Routing
            this.contentRouting = {
                'news-script': ['perplexity', 'gemini'],
                'video-processing': ['perplexity', 'gemini'],
                'poster-content': ['perplexity', 'gemini'],
                'research': ['perplexity'],
                'creative-writing': ['gemini', 'perplexity']
            };
            
            this.logger.log('✅ AI Orchestrator initialized with all services');
        } catch (error) {
            this.logger.logError('Failed to initialize AI Orchestrator', error);
            throw error;
        }
    }

    /**
     * Setup health monitoring for all services
     */
    setupHealthMonitoring() {
        this.healthCheckInterval = setInterval(async () => {
            await this.performHealthChecks();
        }, 5 * 60 * 1000); // Every 5 minutes
        
        // Disable initial health check to prevent startup crashes
        // setTimeout(() => this.performHealthChecks(), 2000);
    }

    /**
     * Setup performance tracking
     */
    setupPerformanceTracking() {
        this.performanceMetrics = {
            totalRequests: 0,
            successfulRequests: 0,
            failedRequests: 0,
            avgResponseTime: 0,
            serviceUsage: {},
            contentTypeStats: {}
        };
    }

    /**
     * Perform health checks on all AI services
     */
    async performHealthChecks() {
        this.logger.log('🔍 Performing AI services health check...');
        
        for (const [serviceName, service] of Object.entries(this.services)) {
            try {
                if (!service.instance) {
                    service.status = 'unavailable';
                    service.lastChecked = new Date().toISOString();
                    this.logger.log(`⚠️ ${serviceName}: unavailable (not injected)`);
                    continue;
                }
                
                const startTime = Date.now();
                
                // Test service availability
                let isHealthy = false;
                if (serviceName === 'perplexity') {
                    isHealthy = service.instance.validateApiKey();
                } else if (serviceName === 'gemini') {
                    isHealthy = await service.instance.testConnection();
                }
                
                const responseTime = Date.now() - startTime;
                
                service.status = isHealthy ? 'healthy' : 'unhealthy';
                service.avgResponseTime = responseTime;
                service.lastChecked = new Date().toISOString();
                
                this.logger.log(`${isHealthy ? '✅' : '❌'} ${serviceName}: ${service.status} (${responseTime}ms)`);
                
            } catch (error) {
                service.status = 'error';
                service.errorCount++;
                this.logger.logError(`Health check failed for ${serviceName}`, error);
            }
        }
    }

    /**
     * Intelligent service selection based on content type, health, and performance
     * @param {string} contentType - Type of content to generate
     * @param {object} options - Additional options
     * @returns {string} Selected service name
     */
    selectOptimalService(contentType, options = {}) {
        const availableServices = this.contentRouting[contentType] || ['perplexity', 'gemini'];
        
        // Filter healthy services
        const healthyServices = availableServices.filter(serviceName => {
            const service = this.services[serviceName];
            return service && service.instance && service.status === 'healthy';
        });
        
        if (healthyServices.length === 0) {
            // Fallback to any available service
            const fallbackServices = availableServices.filter(serviceName => {
                const service = this.services[serviceName];
                return service && service.instance && service.status !== 'error';
            });
            
            if (fallbackServices.length === 0) {
                throw new Error('No AI services available');
            }
            
            return fallbackServices[0];
        }
        
        // Sort by priority and performance
        healthyServices.sort((a, b) => {
            const serviceA = this.services[a];
            const serviceB = this.services[b];
            
            // Priority first
            if (serviceA.priority !== serviceB.priority) {
                return serviceA.priority - serviceB.priority;
            }
            
            // Then by error count (lower is better)
            if (serviceA.errorCount !== serviceB.errorCount) {
                return serviceA.errorCount - serviceB.errorCount;
            }
            
            // Finally by response time (lower is better)
            return serviceA.avgResponseTime - serviceB.avgResponseTime;
        });
        
        return healthyServices[0];
    }

    /**
     * Generate content with intelligent routing and fallbacks
     * @param {string} contentType - Type of content to generate
     * @param {string} input - Input content/prompt
     * @param {object} options - Generation options
     * @returns {Promise<object>} Generated content with metadata
     */
    async generateContent(contentType, input, options = {}) {
        const startTime = Date.now();
        const requestId = `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
        
        this.logger.log(`🚀 Starting content generation [${requestId}] - Type: ${contentType}`);
        
        try {
            this.performanceMetrics.totalRequests++;
            
            // Select optimal service
            const selectedService = this.selectOptimalService(contentType, options);
            this.logger.log(`🎯 Selected service: ${selectedService}`);
            
            // Generate content based on type
            let result;
            switch (contentType) {
                case 'news-script':
                    result = await this.generateNewsScript(input, selectedService, options);
                    break;
                case 'video-processing':
                    result = await this.processVideo(input, selectedService, options);
                    break;
                case 'poster-content':
                    result = await this.generatePosterContent(input, selectedService, options);
                    break;
                case 'research':
                    result = await this.performResearch(input, selectedService, options);
                    break;
                default:
                    throw new Error(`Unsupported content type: ${contentType}`);
            }
            
            const responseTime = Date.now() - startTime;
            
            // Update performance metrics
            this.updatePerformanceMetrics(selectedService, contentType, responseTime, true);
            
            this.logger.log(`✅ Content generation completed [${requestId}] in ${responseTime}ms`);
            
            return {
                success: true,
                content: result,
                metadata: {
                    requestId,
                    contentType,
                    serviceUsed: selectedService,
                    responseTime,
                    timestamp: new Date().toISOString()
                }
            };
            
        } catch (error) {
            const responseTime = Date.now() - startTime;
            this.performanceMetrics.failedRequests++;
            
            this.logger.logError(`❌ Content generation failed [${requestId}]`, error);
            
            return {
                success: false,
                error: error.message,
                metadata: {
                    requestId,
                    contentType,
                    responseTime,
                    timestamp: new Date().toISOString()
                }
            };
        }
    }

    /**
     * Generate news script with enhanced capabilities
     */
    async generateNewsScript(input, serviceName, options = {}) {
        const service = this.services[serviceName];
        
        if (!service || !service.instance) {
            throw new Error(`Service ${serviceName} not available`);
        }
        
        if (serviceName === 'perplexity') {
            return await service.instance.generateNewsScript(input, options);
        } else if (serviceName === 'gemini') {
            return await service.instance.generateNewsScript(input, options);
        }
        
        throw new Error(`Service ${serviceName} not supported for news script generation`);
    }

    /**
     * Process video content
     */
    async processVideo(videoData, serviceName, options = {}) {
        if (!this.videoProcessor) {
            throw new Error('Video processor not available');
        }
        return await this.videoProcessor.processVideo(videoData, options);
    }

    /**
     * Generate poster content
     */
    async generatePosterContent(script, serviceName, options = {}) {
        if (!this.posterGenerator) {
            throw new Error('Poster generator not available');
        }
        return await this.posterGenerator.generatePosterContent(script, options);
    }

    /**
     * Perform research with AI
     */
    async performResearch(query, serviceName, options = {}) {
        const service = this.services[serviceName];
        
        if (!service || !service.instance) {
            throw new Error(`Service ${serviceName} not available`);
        }
        
        const researchPrompt = `
Conduct comprehensive research on the following topic and provide detailed analysis:

Topic: ${query}

Please provide:
1. Key facts and current information
2. Multiple perspectives and viewpoints
3. Recent developments and trends
4. Relevant statistics and data
5. Expert opinions and analysis
6. Potential implications and future outlook

Format the response in a structured, informative manner suitable for news content creation.
`;
        
        if (serviceName === 'perplexity') {
            return await service.instance.generateNewsScript(researchPrompt, options);
        } else if (serviceName === 'gemini') {
            return await service.instance.generateNewsScript(researchPrompt, options);
        }
        
        throw new Error(`Service ${serviceName} not supported for research`);
    }

    /**
     * Update performance metrics
     */
    updatePerformanceMetrics(serviceName, contentType, responseTime, success) {
        if (success) {
            this.performanceMetrics.successfulRequests++;
        }
        
        // Update service usage
        if (!this.performanceMetrics.serviceUsage[serviceName]) {
            this.performanceMetrics.serviceUsage[serviceName] = 0;
        }
        this.performanceMetrics.serviceUsage[serviceName]++;
        
        // Update content type stats
        if (!this.performanceMetrics.contentTypeStats[contentType]) {
            this.performanceMetrics.contentTypeStats[contentType] = {
                count: 0,
                avgResponseTime: 0
            };
        }
        
        const stats = this.performanceMetrics.contentTypeStats[contentType];
        stats.avgResponseTime = (stats.avgResponseTime * stats.count + responseTime) / (stats.count + 1);
        stats.count++;
        
        // Update service metrics
        const service = this.services[serviceName];
        if (service) {
            service.lastUsed = new Date().toISOString();
            if (success) {
                service.errorCount = Math.max(0, service.errorCount - 1); // Reduce error count on success
            } else {
                service.errorCount++;
            }
        }
    }

    /**
     * Get comprehensive status of all AI services
     */
    getStatus() {
        return {
            orchestrator: {
                status: 'active',
                uptime: process.uptime(),
                totalRequests: this.performanceMetrics.totalRequests,
                successRate: this.performanceMetrics.totalRequests > 0 ? 
                    (this.performanceMetrics.successfulRequests / this.performanceMetrics.totalRequests * 100).toFixed(2) + '%' : '0%'
            },
            services: this.services,
            performance: this.performanceMetrics,
            contentRouting: this.contentRouting
        };
    }

    /**
     * Cleanup resources
     */
    cleanup() {
        if (this.healthCheckInterval) {
            clearInterval(this.healthCheckInterval);
        }
        this.logger.log('🧹 AI Orchestrator cleanup completed');
    }
}

module.exports = AIOrchestrator;