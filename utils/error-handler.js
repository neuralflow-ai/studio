const logger = require('./logger');

class ErrorHandler {
    constructor() {
        this.errorCodes = {
            // Client errors (4xx)
            BAD_REQUEST: { code: 400, message: 'Bad Request' },
            UNAUTHORIZED: { code: 401, message: 'Unauthorized' },
            FORBIDDEN: { code: 403, message: 'Forbidden' },
            NOT_FOUND: { code: 404, message: 'Not Found' },
            METHOD_NOT_ALLOWED: { code: 405, message: 'Method Not Allowed' },
            CONFLICT: { code: 409, message: 'Conflict' },
            VALIDATION_ERROR: { code: 422, message: 'Validation Error' },
            RATE_LIMITED: { code: 429, message: 'Too Many Requests' },
            
            // Server errors (5xx)
            INTERNAL_ERROR: { code: 500, message: 'Internal Server Error' },
            NOT_IMPLEMENTED: { code: 501, message: 'Not Implemented' },
            BAD_GATEWAY: { code: 502, message: 'Bad Gateway' },
            SERVICE_UNAVAILABLE: { code: 503, message: 'Service Unavailable' },
            GATEWAY_TIMEOUT: { code: 504, message: 'Gateway Timeout' },
            
            // Custom application errors
            AI_SERVICE_ERROR: { code: 503, message: 'AI Service Unavailable' },
            WHATSAPP_ERROR: { code: 503, message: 'WhatsApp Service Error' },
            DATABASE_ERROR: { code: 500, message: 'Database Error' },
            FILE_SYSTEM_ERROR: { code: 500, message: 'File System Error' },
            NETWORK_ERROR: { code: 502, message: 'Network Error' },
            QUOTA_EXCEEDED: { code: 429, message: 'API Quota Exceeded' },
            AUTHENTICATION_FAILED: { code: 401, message: 'Authentication Failed' }
        };
        
        this.errorStats = {
            total: 0,
            byType: new Map(),
            byEndpoint: new Map(),
            last24Hours: []
        };
        
        // Clean old error stats every hour
        setInterval(() => this.cleanOldStats(), 60 * 60 * 1000);
    }
    
    // Create custom error class
    createError(type, message, details = {}) {
        const errorInfo = this.errorCodes[type] || this.errorCodes.INTERNAL_ERROR;
        
        const error = new Error(message || errorInfo.message);
        error.name = type;
        error.statusCode = errorInfo.code;
        error.type = type;
        error.details = details;
        error.timestamp = new Date().toISOString();
        error.id = this.generateErrorId();
        
        return error;
    }
    
    generateErrorId() {
        return `err_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    }
    
    // Express error middleware
    middleware() {
        return (error, req, res, next) => {
            // Track error statistics
            this.trackError(error, req);
            
            // Determine if error is operational or programming error
            const isOperational = error.statusCode && error.statusCode < 500;
            
            // Log error with appropriate level
            const logLevel = isOperational ? 'warn' : 'error';
            const errorContext = {
                errorId: error.id || this.generateErrorId(),
                type: error.type || 'UNKNOWN_ERROR',
                statusCode: error.statusCode || 500,
                method: req.method,
                url: req.originalUrl,
                userAgent: req.get('User-Agent'),
                ip: req.ip || req.connection.remoteAddress,
                body: req.body,
                query: req.query,
                params: req.params,
                stack: error.stack,
                details: error.details || {}
            };
            
            logger[logLevel](`${error.message}`, errorContext);
            
            // Prepare response
            const statusCode = error.statusCode || 500;
            const response = {
                success: false,
                error: {
                    id: errorContext.errorId,
                    type: error.type || 'INTERNAL_ERROR',
                    message: isOperational ? error.message : 'An unexpected error occurred',
                    timestamp: error.timestamp || new Date().toISOString()
                }
            };
            
            // Add details for development environment
            if (process.env.NODE_ENV === 'development') {
                response.error.details = error.details;
                response.error.stack = error.stack;
            }
            
            // Send response
            res.status(statusCode).json(response);
        };
    }
    
    // Track error statistics
    trackError(error, req) {
        this.errorStats.total++;
        
        const errorType = error.type || 'UNKNOWN_ERROR';
        const endpoint = `${req.method} ${req.route?.path || req.originalUrl}`;
        
        // Track by type
        const typeCount = this.errorStats.byType.get(errorType) || 0;
        this.errorStats.byType.set(errorType, typeCount + 1);
        
        // Track by endpoint
        const endpointCount = this.errorStats.byEndpoint.get(endpoint) || 0;
        this.errorStats.byEndpoint.set(endpoint, endpointCount + 1);
        
        // Track for last 24 hours
        this.errorStats.last24Hours.push({
            timestamp: new Date().toISOString(),
            type: errorType,
            endpoint,
            statusCode: error.statusCode || 500
        });
    }
    
    // Clean old error statistics
    cleanOldStats() {
        const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000); // 24 hours ago
        this.errorStats.last24Hours = this.errorStats.last24Hours.filter(
            stat => new Date(stat.timestamp) > cutoff
        );
    }
    
    // Get error statistics
    getStats() {
        const last24HoursCount = this.errorStats.last24Hours.length;
        const topErrorTypes = Array.from(this.errorStats.byType.entries())
            .sort((a, b) => b[1] - a[1])
            .slice(0, 10)
            .map(([type, count]) => ({ type, count }));
        
        const topErrorEndpoints = Array.from(this.errorStats.byEndpoint.entries())
            .sort((a, b) => b[1] - a[1])
            .slice(0, 10)
            .map(([endpoint, count]) => ({ endpoint, count }));
        
        return {
            total: this.errorStats.total,
            last24Hours: last24HoursCount,
            topErrorTypes,
            topErrorEndpoints,
            recentErrors: this.errorStats.last24Hours.slice(-10)
        };
    }
    
    // Async error wrapper for route handlers
    asyncHandler(fn) {
        return (req, res, next) => {
            Promise.resolve(fn(req, res, next)).catch(next);
        };
    }
    
    // Validation error handler
    validationError(errors) {
        const error = this.createError('VALIDATION_ERROR', 'Validation failed', {
            validationErrors: errors
        });
        return error;
    }
    
    // AI service error handler
    aiServiceError(service, originalError) {
        const error = this.createError('AI_SERVICE_ERROR', 
            `${service} service is currently unavailable`, {
            service,
            originalError: originalError.message,
            retryAfter: 60 // seconds
        });
        return error;
    }
    
    // WhatsApp error handler
    whatsappError(operation, originalError) {
        const error = this.createError('WHATSAPP_ERROR', 
            `WhatsApp ${operation} failed`, {
            operation,
            originalError: originalError.message
        });
        return error;
    }
    
    // File system error handler
    fileSystemError(operation, path, originalError) {
        const error = this.createError('FILE_SYSTEM_ERROR', 
            `File system ${operation} failed`, {
            operation,
            path,
            originalError: originalError.message
        });
        return error;
    }
    
    // Rate limiting error handler
    rateLimitError(limit, windowMs) {
        const error = this.createError('RATE_LIMITED', 
            `Rate limit exceeded: ${limit} requests per ${windowMs}ms`, {
            limit,
            windowMs,
            retryAfter: Math.ceil(windowMs / 1000)
        });
        return error;
    }
    
    // Authentication error handler
    authenticationError(reason) {
        const error = this.createError('AUTHENTICATION_FAILED', 
            'Authentication failed', {
            reason
        });
        return error;
    }
    
    // Handle uncaught exceptions
    handleUncaughtException() {
        process.on('uncaughtException', (error) => {
            console.error('\n=== UNCAUGHT EXCEPTION ===');
            console.error('Error:', error.message);
            console.error('Stack:', error.stack);
            console.error('========================\n');
            
            logger.error('Uncaught Exception', {
                type: 'uncaught_exception',
                error: error.message,
                stack: error.stack
            });
            
            // Graceful shutdown
            process.exit(1);
        });
    }
    
    // Handle unhandled promise rejections
    handleUnhandledRejection() {
        process.on('unhandledRejection', (reason, promise) => {
            logger.error('Unhandled Promise Rejection', {
                type: 'unhandled_rejection',
                reason: reason?.message || reason,
                stack: reason?.stack,
                promise: promise.toString()
            });
            
            // Graceful shutdown
            process.exit(1);
        });
    }
    
    // Initialize global error handlers
    initialize() {
        this.handleUncaughtException();
        this.handleUnhandledRejection();
        
        logger.info('Error handler initialized', {
            type: 'system_startup',
            errorTypes: Object.keys(this.errorCodes).length
        });
    }
    
    // Health check for error handler
    healthCheck() {
        const stats = this.getStats();
        const isHealthy = stats.last24Hours < 100; // Less than 100 errors in 24h
        
        return {
            healthy: isHealthy,
            stats,
            timestamp: new Date().toISOString()
        };
    }
}

// Create singleton instance
const errorHandler = new ErrorHandler();

// Initialize global error handlers
errorHandler.initialize();

module.exports = errorHandler;