const fs = require('fs');
const path = require('path');
const logger = require('./logger');

class SystemHealthChecker {
    constructor() {
        this.healthStatus = {
            overall: 'unknown',
            components: {},
            lastCheck: null,
            issues: []
        };
    }

    async withTimeout(promise, timeoutMs, checkName) {
        return Promise.race([
            promise,
            new Promise((_, reject) => 
                setTimeout(() => reject(new Error(`${checkName} check timed out after ${timeoutMs}ms`)), timeoutMs)
            )
        ]);
    }

    async performHealthCheck() {
        logger.info('Starting comprehensive system health check');
        
        const checks = [
            this.withTimeout(this.checkFileSystem(), 2000, 'FileSystem'),
            this.withTimeout(this.checkEnvironmentVariables(), 1000, 'Environment'),
            this.withTimeout(this.checkDataFiles(), 2000, 'DataFiles'),
            this.withTimeout(this.checkAPIConnectivity(), 1000, 'API'),
            this.withTimeout(this.checkWhatsAppBot(), 1000, 'WhatsApp'),
            this.withTimeout(this.checkDependencies(), 2000, 'Dependencies')
        ];

        const results = await Promise.allSettled(checks);
        
        this.healthStatus.lastCheck = new Date().toISOString();
        this.healthStatus.issues = [];
        
        let healthyComponents = 0;
        let totalComponents = results.length;

        results.forEach((result, index) => {
            const componentName = this.getComponentName(index);
            
            if (result.status === 'fulfilled' && result.value.healthy) {
                this.healthStatus.components[componentName] = {
                    status: 'healthy',
                    message: result.value.message,
                    details: result.value.details || {}
                };
                healthyComponents++;
            } else {
                const error = result.status === 'rejected' ? result.reason : result.value;
                this.healthStatus.components[componentName] = {
                    status: 'unhealthy',
                    message: error.message || 'Unknown error',
                    details: error.details || {}
                };
                this.healthStatus.issues.push({
                    component: componentName,
                    severity: error.severity || 'medium',
                    message: error.message || 'Unknown error',
                    solution: error.solution || 'Manual investigation required'
                });
            }
        });

        // Determine overall health
        const healthPercentage = (healthyComponents / totalComponents) * 100;
        if (healthPercentage >= 90) {
            this.healthStatus.overall = 'excellent';
        } else if (healthPercentage >= 70) {
            this.healthStatus.overall = 'good';
        } else if (healthPercentage >= 50) {
            this.healthStatus.overall = 'fair';
        } else {
            this.healthStatus.overall = 'poor';
        }

        logger.info(`System health check completed: ${this.healthStatus.overall} (${healthPercentage.toFixed(1)}%)`);
        
        return this.healthStatus;
    }

    getComponentName(index) {
        const names = [
            'filesystem',
            'environment',
            'datafiles',
            'api_connectivity',
            'whatsapp_bot',
            'dependencies'
        ];
        return names[index] || `component_${index}`;
    }

    async checkFileSystem() {
        try {
            const requiredDirs = [
                path.join(__dirname, '../data'),
                path.join(__dirname, '../public'),
                path.join(__dirname, '../utils'),
                path.join(__dirname, '../logs')
            ];

            const missingDirs = [];
            const details = {};

            for (const dir of requiredDirs) {
                if (!fs.existsSync(dir)) {
                    missingDirs.push(dir);
                    // Create missing directories
                    fs.mkdirSync(dir, { recursive: true });
                    logger.info(`Created missing directory: ${dir}`);
                }
                
                // Check permissions
                try {
                    fs.accessSync(dir, fs.constants.R_OK | fs.constants.W_OK);
                    details[path.basename(dir)] = 'accessible';
                } catch (error) {
                    details[path.basename(dir)] = 'permission_error';
                }
            }

            return {
                healthy: true,
                message: `File system check passed. ${missingDirs.length > 0 ? `Created ${missingDirs.length} missing directories.` : 'All directories exist.'}`,
                details
            };
        } catch (error) {
            return {
                healthy: false,
                message: 'File system check failed',
                details: { error: error.message },
                severity: 'high',
                solution: 'Check file system permissions and disk space'
            };
        }
    }

    async checkEnvironmentVariables() {
        try {
            const requiredVars = [
                'PERPLEXITY_API_KEY',
                'GEMINI_API_KEY',
                'PORT',
                'BOT_NAME'
            ];

            const missingVars = [];
            const invalidVars = [];
            const details = {};

            for (const varName of requiredVars) {
                const value = process.env[varName];
                if (!value) {
                    missingVars.push(varName);
                    details[varName] = 'missing';
                } else if (value.includes('YOUR_') || value.includes('PLACEHOLDER')) {
                    invalidVars.push(varName);
                    details[varName] = 'placeholder';
                } else {
                    details[varName] = 'configured';
                }
            }

            const issues = [...missingVars, ...invalidVars];
            
            return {
                healthy: issues.length === 0,
                message: issues.length === 0 
                    ? 'All environment variables are properly configured'
                    : `${issues.length} environment variables need attention: ${issues.join(', ')}`,
                details,
                severity: issues.length > 2 ? 'high' : 'medium',
                solution: 'Update .env file with valid API keys and configuration values'
            };
        } catch (error) {
            return {
                healthy: false,
                message: 'Environment variables check failed',
                details: { error: error.message },
                severity: 'high',
                solution: 'Check .env file exists and is readable'
            };
        }
    }

    async checkDataFiles() {
        try {
            const dataDir = path.join(__dirname, '../data');
            const requiredFiles = [
                'contacts.json',
                'scripts.json',
                'headlines.json',
                'send-queue.json'
            ];

            const missingFiles = [];
            const corruptFiles = [];
            const details = {};

            for (const fileName of requiredFiles) {
                const filePath = path.join(dataDir, fileName);
                
                if (!fs.existsSync(filePath)) {
                    missingFiles.push(fileName);
                    // Create empty JSON file
                    fs.writeFileSync(filePath, '[]', 'utf8');
                    details[fileName] = 'created';
                    logger.info(`Created missing data file: ${fileName}`);
                } else {
                    try {
                        const content = fs.readFileSync(filePath, 'utf8');
                        JSON.parse(content);
                        details[fileName] = 'valid';
                    } catch (parseError) {
                        corruptFiles.push(fileName);
                        details[fileName] = 'corrupt';
                    }
                }
            }

            return {
                healthy: corruptFiles.length === 0,
                message: corruptFiles.length === 0
                    ? `Data files check passed. ${missingFiles.length > 0 ? `Created ${missingFiles.length} missing files.` : 'All files exist and are valid.'}`
                    : `${corruptFiles.length} data files are corrupted: ${corruptFiles.join(', ')}`,
                details,
                severity: corruptFiles.length > 0 ? 'medium' : 'low',
                solution: 'Backup and recreate corrupted JSON files'
            };
        } catch (error) {
            return {
                healthy: false,
                message: 'Data files check failed',
                details: { error: error.message },
                severity: 'medium',
                solution: 'Check data directory permissions and file integrity'
            };
        }
    }

    async checkAPIConnectivity() {
        const results = {
            perplexity: 'not_tested',
            gemini: 'not_tested'
        };

        // Test Perplexity API
        if (process.env.PERPLEXITY_API_KEY && !process.env.PERPLEXITY_API_KEY.includes('YOUR_')) {
            try {
                // Simple connectivity test - we won't make actual API calls to avoid quota usage
                results.perplexity = 'configured';
            } catch (error) {
                results.perplexity = 'error';
            }
        } else {
            results.perplexity = 'not_configured';
        }

        // Test Gemini API
        if (process.env.GEMINI_API_KEY && !process.env.GEMINI_API_KEY.includes('YOUR_')) {
            try {
                results.gemini = 'configured';
            } catch (error) {
                results.gemini = 'error';
            }
        } else {
            results.gemini = 'not_configured';
        }

        const configuredAPIs = Object.values(results).filter(status => status === 'configured').length;
        const totalAPIs = Object.keys(results).length;

        return {
            healthy: configuredAPIs > 0,
            message: `${configuredAPIs}/${totalAPIs} AI APIs are configured`,
            details: results,
            severity: configuredAPIs === 0 ? 'high' : 'low',
            solution: 'Configure valid API keys in .env file'
        };
    }

    async checkWhatsAppBot() {
        try {
            const qrDataPath = path.join(__dirname, '../public/qr-data.json');
            const authDir = path.join(__dirname, '../auth_info_baileys');
            
            const details = {
                qr_data_exists: fs.existsSync(qrDataPath),
                auth_dir_exists: fs.existsSync(authDir),
                connection_status: 'unknown'
            };

            // Check if bot is globally available
            if (global.whatsappBot) {
                details.bot_initialized = true;
                details.connection_status = global.whatsappBot.connectionStatus || 'unknown';
            } else {
                details.bot_initialized = false;
            }

            const isHealthy = details.qr_data_exists && details.bot_initialized;

            return {
                healthy: isHealthy,
                message: isHealthy 
                    ? 'WhatsApp bot is initialized and ready'
                    : 'WhatsApp bot needs attention',
                details,
                severity: 'medium',
                solution: 'Initialize WhatsApp bot and ensure QR code generation works'
            };
        } catch (error) {
            return {
                healthy: false,
                message: 'WhatsApp bot check failed',
                details: { error: error.message },
                severity: 'medium',
                solution: 'Check WhatsApp bot initialization and dependencies'
            };
        }
    }

    async checkDependencies() {
        try {
            const packageJsonPath = path.join(__dirname, '../package.json');
            const nodeModulesPath = path.join(__dirname, '../node_modules');
            
            const details = {
                package_json_exists: fs.existsSync(packageJsonPath),
                node_modules_exists: fs.existsSync(nodeModulesPath),
                dependencies_count: 0
            };

            if (details.package_json_exists) {
                try {
                    const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'));
                    details.dependencies_count = Object.keys(packageJson.dependencies || {}).length;
                } catch (error) {
                    details.package_json_valid = false;
                }
            }

            const isHealthy = details.package_json_exists && details.node_modules_exists;

            return {
                healthy: isHealthy,
                message: isHealthy 
                    ? `Dependencies check passed. ${details.dependencies_count} packages installed.`
                    : 'Dependencies need to be installed',
                details,
                severity: isHealthy ? 'low' : 'high',
                solution: 'Run npm install to install missing dependencies'
            };
        } catch (error) {
            return {
                healthy: false,
                message: 'Dependencies check failed',
                details: { error: error.message },
                severity: 'high',
                solution: 'Check package.json and run npm install'
            };
        }
    }

    getHealthReport() {
        return this.healthStatus;
    }

    getIssues() {
        return this.healthStatus.issues || [];
    }

    async generateFixScript() {
        const issues = this.getIssues();
        const fixes = [];

        for (const issue of issues) {
            switch (issue.component) {
                case 'environment':
                    fixes.push('# Update .env file with valid API keys');
                    fixes.push('# Visit https://aistudio.google.com/app/apikey for Gemini API key');
                    fixes.push('# Visit https://www.perplexity.ai/settings/api for Perplexity API key');
                    break;
                case 'dependencies':
                    fixes.push('npm install');
                    break;
                case 'datafiles':
                    fixes.push('# Data files will be auto-created on next server start');
                    break;
                case 'whatsapp_bot':
                    fixes.push('# Restart server to reinitialize WhatsApp bot');
                    break;
            }
        }

        return fixes.join('\n');
    }
}

module.exports = SystemHealthChecker;