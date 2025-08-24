const fs = require('fs');
const path = require('path');

class Logger {
    constructor() {
        this.logDir = path.join(__dirname, '..', 'logs');
        this.logFile = path.join(this.logDir, 'application.log');
        this.errorFile = path.join(this.logDir, 'errors.log');
        this.debugFile = path.join(this.logDir, 'debug.log');
        this.performanceFile = path.join(this.logDir, 'performance.log');
        
        // Ensure logs directory exists
        this.ensureLogDirectory();
        
        // Log levels
        this.levels = {
            ERROR: 0,
            WARN: 1,
            INFO: 2,
            DEBUG: 3,
            TRACE: 4
        };
        
        this.currentLevel = this.levels.INFO;
        this.maxLogSize = 10 * 1024 * 1024; // 10MB
        this.maxLogFiles = 5;
        
        // Performance tracking
        this.performanceMetrics = new Map();
        
        // Error tracking
        this.errorCounts = new Map();
        this.lastErrors = [];
        this.maxLastErrors = 100;
        
        // Initialize log rotation
        this.checkLogRotation();
    }
    
    ensureLogDirectory() {
        if (!fs.existsSync(this.logDir)) {
            fs.mkdirSync(this.logDir, { recursive: true });
        }
    }
    
    formatMessage(level, message, meta = {}) {
        const timestamp = new Date().toISOString();
        const pid = process.pid;
        const memUsage = Math.round(process.memoryUsage().heapUsed / 1024 / 1024);
        
        const logEntry = {
            timestamp,
            level,
            pid,
            memory: `${memUsage}MB`,
            message,
            ...meta
        };
        
        // Console format
        const consoleMessage = `[${timestamp}] [${level}] [PID:${pid}] [MEM:${memUsage}MB] ${message}`;
        
        // File format (JSON)
        const fileMessage = JSON.stringify(logEntry);
        
        return { consoleMessage, fileMessage, logEntry };
    }
    
    writeToFile(filename, message) {
        try {
            fs.appendFileSync(filename, message + '\n');
        } catch (error) {
            console.error('Failed to write to log file:', error);
        }
    }
    
    checkLogRotation() {
        const logFiles = [this.logFile, this.errorFile, this.debugFile, this.performanceFile];
        
        logFiles.forEach(file => {
            if (fs.existsSync(file)) {
                const stats = fs.statSync(file);
                if (stats.size > this.maxLogSize) {
                    this.rotateLog(file);
                }
            }
        });
    }
    
    rotateLog(filename) {
        try {
            const ext = path.extname(filename);
            const base = filename.replace(ext, '');
            
            // Remove oldest log if we have too many
            const oldestLog = `${base}.${this.maxLogFiles}${ext}`;
            if (fs.existsSync(oldestLog)) {
                fs.unlinkSync(oldestLog);
            }
            
            // Rotate existing logs
            for (let i = this.maxLogFiles - 1; i >= 1; i--) {
                const currentLog = `${base}.${i}${ext}`;
                const nextLog = `${base}.${i + 1}${ext}`;
                
                if (fs.existsSync(currentLog)) {
                    fs.renameSync(currentLog, nextLog);
                }
            }
            
            // Move current log to .1
            fs.renameSync(filename, `${base}.1${ext}`);
            
        } catch (error) {
            console.error('Failed to rotate log:', error);
        }
    }
    
    log(level, message, meta = {}) {
        if (this.levels[level] > this.currentLevel) {
            return;
        }
        
        const { consoleMessage, fileMessage, logEntry } = this.formatMessage(level, message, meta);
        
        // Console output with colors
        const colors = {
            ERROR: '\x1b[31m', // Red
            WARN: '\x1b[33m',  // Yellow
            INFO: '\x1b[36m',  // Cyan
            DEBUG: '\x1b[35m', // Magenta
            TRACE: '\x1b[37m'  // White
        };
        
        const resetColor = '\x1b[0m';
        console.log(`${colors[level] || ''}${consoleMessage}${resetColor}`);
        
        // Write to main log file
        this.writeToFile(this.logFile, fileMessage);
        
        // Write to specific log files
        if (level === 'ERROR') {
            this.writeToFile(this.errorFile, fileMessage);
            this.trackError(logEntry);
        }
        
        if (level === 'DEBUG' || level === 'TRACE') {
            this.writeToFile(this.debugFile, fileMessage);
        }
        
        // Check for log rotation
        if (Math.random() < 0.01) { // 1% chance to check rotation
            this.checkLogRotation();
        }
    }
    
    trackError(logEntry) {
        const errorKey = logEntry.message;
        const count = this.errorCounts.get(errorKey) || 0;
        this.errorCounts.set(errorKey, count + 1);
        
        this.lastErrors.unshift(logEntry);
        if (this.lastErrors.length > this.maxLastErrors) {
            this.lastErrors = this.lastErrors.slice(0, this.maxLastErrors);
        }
    }
    
    // Convenience methods
    error(message, meta = {}) {
        this.log('ERROR', message, meta);
    }
    
    warn(message, meta = {}) {
        this.log('WARN', message, meta);
    }
    
    info(message, meta = {}) {
        this.log('INFO', message, meta);
    }
    
    debug(message, meta = {}) {
        this.log('DEBUG', message, meta);
    }
    
    trace(message, meta = {}) {
        this.log('TRACE', message, meta);
    }
    
    // Performance tracking
    startTimer(label) {
        this.performanceMetrics.set(label, {
            startTime: Date.now(),
            startMemory: process.memoryUsage().heapUsed
        });
    }
    
    endTimer(label, meta = {}) {
        const metrics = this.performanceMetrics.get(label);
        if (!metrics) {
            this.warn(`Timer '${label}' was not started`);
            return;
        }
        
        const endTime = Date.now();
        const endMemory = process.memoryUsage().heapUsed;
        const duration = endTime - metrics.startTime;
        const memoryDelta = endMemory - metrics.startMemory;
        
        const performanceData = {
            label,
            duration: `${duration}ms`,
            memoryDelta: `${Math.round(memoryDelta / 1024)}KB`,
            ...meta
        };
        
        this.info(`Performance: ${label} completed`, performanceData);
        
        // Write to performance log
        const performanceEntry = {
            timestamp: new Date().toISOString(),
            label,
            duration,
            memoryDelta,
            ...meta
        };
        
        this.writeToFile(this.performanceFile, JSON.stringify(performanceEntry));
        
        this.performanceMetrics.delete(label);
        
        return { duration, memoryDelta };
    }
    
    // API request logging
    logApiRequest(method, url, statusCode, duration, meta = {}) {
        const level = statusCode >= 400 ? 'ERROR' : statusCode >= 300 ? 'WARN' : 'INFO';
        const message = `${method} ${url} - ${statusCode} (${duration}ms)`;
        
        this.log(level, message, {
            type: 'api_request',
            method,
            url,
            statusCode,
            duration,
            ...meta
        });
    }
    
    // WhatsApp specific logging
    logWhatsAppEvent(event, data = {}) {
        this.info(`WhatsApp: ${event}`, {
            type: 'whatsapp_event',
            event,
            ...data
        });
    }
    
    // AI model logging
    logAiRequest(model, prompt, response, duration, meta = {}) {
        this.info(`AI Request: ${model}`, {
            type: 'ai_request',
            model,
            promptLength: prompt ? prompt.length : 0,
            responseLength: response ? response.length : 0,
            duration,
            ...meta
        });
    }
    
    // Error statistics
    getErrorStats() {
        const totalErrors = Array.from(this.errorCounts.values()).reduce((sum, count) => sum + count, 0);
        const uniqueErrors = this.errorCounts.size;
        const topErrors = Array.from(this.errorCounts.entries())
            .sort((a, b) => b[1] - a[1])
            .slice(0, 10)
            .map(([error, count]) => ({ error, count }));
        
        return {
            totalErrors,
            uniqueErrors,
            topErrors,
            recentErrors: this.lastErrors.slice(0, 10)
        };
    }
    
    // System health logging
    logSystemHealth() {
        const memUsage = process.memoryUsage();
        const uptime = process.uptime();
        
        this.info('System Health Check', {
            type: 'system_health',
            uptime: `${Math.round(uptime)}s`,
            memory: {
                heapUsed: `${Math.round(memUsage.heapUsed / 1024 / 1024)}MB`,
                heapTotal: `${Math.round(memUsage.heapTotal / 1024 / 1024)}MB`,
                external: `${Math.round(memUsage.external / 1024 / 1024)}MB`,
                rss: `${Math.round(memUsage.rss / 1024 / 1024)}MB`
            },
            activeTimers: this.performanceMetrics.size,
            errorCount: this.errorCounts.size
        });
    }
    
    // Set log level
    setLevel(level) {
        if (this.levels[level] !== undefined) {
            this.currentLevel = this.levels[level];
            this.info(`Log level set to ${level}`);
        } else {
            this.warn(`Invalid log level: ${level}`);
        }
    }
    
    // Clean old logs
    cleanOldLogs(daysToKeep = 7) {
        const cutoffTime = Date.now() - (daysToKeep * 24 * 60 * 60 * 1000);
        
        try {
            const files = fs.readdirSync(this.logDir);
            let cleanedCount = 0;
            
            files.forEach(file => {
                const filePath = path.join(this.logDir, file);
                const stats = fs.statSync(filePath);
                
                if (stats.mtime.getTime() < cutoffTime) {
                    fs.unlinkSync(filePath);
                    cleanedCount++;
                }
            });
            
            if (cleanedCount > 0) {
                this.info(`Cleaned ${cleanedCount} old log files`);
            }
        } catch (error) {
            this.error('Failed to clean old logs', { error: error.message });
        }
    }
}

// Create singleton instance
const logger = new Logger();

// Log system startup
logger.info('Logger initialized', {
    type: 'system_startup',
    logDir: logger.logDir,
    level: Object.keys(logger.levels)[logger.currentLevel]
});

// Schedule periodic health checks
setInterval(() => {
    logger.logSystemHealth();
}, 5 * 60 * 1000); // Every 5 minutes

// Schedule log cleanup
setInterval(() => {
    logger.cleanOldLogs();
}, 24 * 60 * 60 * 1000); // Daily

module.exports = logger;