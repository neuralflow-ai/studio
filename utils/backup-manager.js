const fs = require('fs').promises;
const path = require('path');
const { createReadStream, createWriteStream } = require('fs');
const { pipeline } = require('stream');
const { promisify } = require('util');
const zlib = require('zlib');
const logger = require('./logger');

class BackupManager {
    constructor() {
        this.baseDir = path.join(__dirname, '..');
        this.backupDir = path.join(this.baseDir, 'backups');
        this.dataDir = path.join(this.baseDir, 'data');
        this.logsDir = path.join(this.baseDir, 'logs');
        this.generatedDir = path.join(this.baseDir, 'public', 'generated');
        
        // Backup configuration
        this.config = {
            maxBackups: 10, // Keep last 10 backups
            compressionLevel: 6,
            backupInterval: 24 * 60 * 60 * 1000, // 24 hours
            autoBackup: true,
            includeGeneratedContent: true,
            includeLogs: true
        };
        
        this.backupTimer = null;
        this.isBackupInProgress = false;
        
        this.initializeBackupSystem();
    }
    
    async initializeBackupSystem() {
        try {
            // Create backup directory
            await this.ensureDirectoryExists(this.backupDir);
            
            // Create subdirectories for different backup types
            await this.ensureDirectoryExists(path.join(this.backupDir, 'full'));
            await this.ensureDirectoryExists(path.join(this.backupDir, 'incremental'));
            await this.ensureDirectoryExists(path.join(this.backupDir, 'data-only'));
            
            // Load backup configuration if exists
            await this.loadBackupConfig();
            
            // Start automatic backup if enabled
            if (this.config.autoBackup) {
                this.startAutoBackup();
            }
            
            logger.info('Backup system initialized successfully');
        } catch (error) {
            logger.error('Failed to initialize backup system:', error);
        }
    }
    
    async ensureDirectoryExists(dirPath) {
        try {
            await fs.access(dirPath);
        } catch {
            await fs.mkdir(dirPath, { recursive: true });
        }
    }
    
    async loadBackupConfig() {
        try {
            const configPath = path.join(this.backupDir, 'backup-config.json');
            const configData = await fs.readFile(configPath, 'utf8');
            const savedConfig = JSON.parse(configData);
            this.config = { ...this.config, ...savedConfig };
        } catch {
            // Use default config if file doesn't exist
            await this.saveBackupConfig();
        }
    }
    
    async saveBackupConfig() {
        try {
            const configPath = path.join(this.backupDir, 'backup-config.json');
            await fs.writeFile(configPath, JSON.stringify(this.config, null, 2));
        } catch (error) {
            logger.error('Failed to save backup config:', error);
        }
    }
    
    async createFullBackup(options = {}) {
        if (this.isBackupInProgress) {
            throw new Error('Backup already in progress');
        }
        
        this.isBackupInProgress = true;
        const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
        const backupName = `full-backup-${timestamp}`;
        const backupPath = path.join(this.backupDir, 'full', backupName);
        
        try {
            logger.info(`Starting full backup: ${backupName}`);
            
            await this.ensureDirectoryExists(backupPath);
            
            // Backup data files
            await this.backupDataFiles(path.join(backupPath, 'data'));
            
            // Backup logs if enabled
            if (this.config.includeLogs) {
                await this.backupLogs(path.join(backupPath, 'logs'));
            }
            
            // Backup generated content if enabled
            if (this.config.includeGeneratedContent) {
                await this.backupGeneratedContent(path.join(backupPath, 'generated'));
            }
            
            // Create backup manifest
            await this.createBackupManifest(backupPath, 'full');
            
            // Compress backup if requested
            if (options.compress !== false) {
                await this.compressBackup(backupPath);
            }
            
            // Clean old backups
            await this.cleanOldBackups('full');
            
            logger.info(`Full backup completed: ${backupName}`);
            return { success: true, backupName, path: backupPath };
            
        } catch (error) {
            logger.error(`Full backup failed: ${error.message}`);
            throw error;
        } finally {
            this.isBackupInProgress = false;
        }
    }
    
    async createIncrementalBackup() {
        if (this.isBackupInProgress) {
            throw new Error('Backup already in progress');
        }
        
        this.isBackupInProgress = true;
        const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
        const backupName = `incremental-backup-${timestamp}`;
        const backupPath = path.join(this.backupDir, 'incremental', backupName);
        
        try {
            logger.info(`Starting incremental backup: ${backupName}`);
            
            await this.ensureDirectoryExists(backupPath);
            
            // Get last backup timestamp
            const lastBackupTime = await this.getLastBackupTime();
            
            // Backup only modified files
            await this.backupModifiedFiles(backupPath, lastBackupTime);
            
            // Create backup manifest
            await this.createBackupManifest(backupPath, 'incremental');
            
            // Clean old incremental backups
            await this.cleanOldBackups('incremental');
            
            logger.info(`Incremental backup completed: ${backupName}`);
            return { success: true, backupName, path: backupPath };
            
        } catch (error) {
            logger.error(`Incremental backup failed: ${error.message}`);
            throw error;
        } finally {
            this.isBackupInProgress = false;
        }
    }
    
    async backupDataFiles(targetDir) {
        await this.ensureDirectoryExists(targetDir);
        
        try {
            const files = await fs.readdir(this.dataDir);
            
            for (const file of files) {
                const sourcePath = path.join(this.dataDir, file);
                const targetPath = path.join(targetDir, file);
                
                const stats = await fs.stat(sourcePath);
                if (stats.isFile()) {
                    await fs.copyFile(sourcePath, targetPath);
                }
            }
            
            logger.info(`Backed up ${files.length} data files`);
        } catch (error) {
            logger.error('Failed to backup data files:', error);
            throw error;
        }
    }
    
    async backupLogs(targetDir) {
        await this.ensureDirectoryExists(targetDir);
        
        try {
            const files = await fs.readdir(this.logsDir);
            
            for (const file of files) {
                const sourcePath = path.join(this.logsDir, file);
                const targetPath = path.join(targetDir, file);
                
                const stats = await fs.stat(sourcePath);
                if (stats.isFile()) {
                    await fs.copyFile(sourcePath, targetPath);
                }
            }
            
            logger.info(`Backed up ${files.length} log files`);
        } catch (error) {
            logger.error('Failed to backup log files:', error);
            throw error;
        }
    }
    
    async backupGeneratedContent(targetDir) {
        await this.ensureDirectoryExists(targetDir);
        
        try {
            await this.copyDirectoryRecursive(this.generatedDir, targetDir);
            logger.info('Backed up generated content');
        } catch (error) {
            logger.error('Failed to backup generated content:', error);
            throw error;
        }
    }
    
    async copyDirectoryRecursive(source, target) {
        try {
            await fs.access(source);
        } catch {
            return; // Source doesn't exist
        }
        
        await this.ensureDirectoryExists(target);
        
        const items = await fs.readdir(source);
        
        for (const item of items) {
            const sourcePath = path.join(source, item);
            const targetPath = path.join(target, item);
            
            const stats = await fs.stat(sourcePath);
            
            if (stats.isDirectory()) {
                await this.copyDirectoryRecursive(sourcePath, targetPath);
            } else {
                await fs.copyFile(sourcePath, targetPath);
            }
        }
    }
    
    async backupModifiedFiles(targetDir, sinceTime) {
        await this.ensureDirectoryExists(targetDir);
        
        const modifiedFiles = [];
        
        // Check data files
        const dataFiles = await this.getModifiedFiles(this.dataDir, sinceTime);
        if (dataFiles.length > 0) {
            const dataTargetDir = path.join(targetDir, 'data');
            await this.ensureDirectoryExists(dataTargetDir);
            
            for (const file of dataFiles) {
                const sourcePath = path.join(this.dataDir, file);
                const targetPath = path.join(dataTargetDir, file);
                await fs.copyFile(sourcePath, targetPath);
                modifiedFiles.push(`data/${file}`);
            }
        }
        
        // Check log files
        if (this.config.includeLogs) {
            const logFiles = await this.getModifiedFiles(this.logsDir, sinceTime);
            if (logFiles.length > 0) {
                const logsTargetDir = path.join(targetDir, 'logs');
                await this.ensureDirectoryExists(logsTargetDir);
                
                for (const file of logFiles) {
                    const sourcePath = path.join(this.logsDir, file);
                    const targetPath = path.join(logsTargetDir, file);
                    await fs.copyFile(sourcePath, targetPath);
                    modifiedFiles.push(`logs/${file}`);
                }
            }
        }
        
        logger.info(`Backed up ${modifiedFiles.length} modified files`);
        return modifiedFiles;
    }
    
    async getModifiedFiles(directory, sinceTime) {
        try {
            const files = await fs.readdir(directory);
            const modifiedFiles = [];
            
            for (const file of files) {
                const filePath = path.join(directory, file);
                const stats = await fs.stat(filePath);
                
                if (stats.isFile() && stats.mtime > sinceTime) {
                    modifiedFiles.push(file);
                }
            }
            
            return modifiedFiles;
        } catch (error) {
            logger.error(`Failed to get modified files from ${directory}:`, error);
            return [];
        }
    }
    
    async getLastBackupTime() {
        try {
            const manifestPath = path.join(this.backupDir, 'last-backup.json');
            const manifestData = await fs.readFile(manifestPath, 'utf8');
            const manifest = JSON.parse(manifestData);
            return new Date(manifest.timestamp);
        } catch {
            // If no previous backup, return epoch
            return new Date(0);
        }
    }
    
    async createBackupManifest(backupPath, type) {
        const manifest = {
            type,
            timestamp: new Date().toISOString(),
            version: '1.0.0',
            config: this.config,
            system: {
                platform: process.platform,
                nodeVersion: process.version,
                memory: process.memoryUsage(),
                uptime: process.uptime()
            }
        };
        
        const manifestPath = path.join(backupPath, 'manifest.json');
        await fs.writeFile(manifestPath, JSON.stringify(manifest, null, 2));
        
        // Update last backup timestamp
        const lastBackupPath = path.join(this.backupDir, 'last-backup.json');
        await fs.writeFile(lastBackupPath, JSON.stringify(manifest, null, 2));
    }
    
    async compressBackup(backupPath) {
        const archivePath = `${backupPath}.tar.gz`;
        
        try {
            // This is a simplified compression - in production, you might want to use tar or other tools
            logger.info(`Compressing backup to ${archivePath}`);
            // Implementation would depend on available compression libraries
        } catch (error) {
            logger.error('Failed to compress backup:', error);
        }
    }
    
    async cleanOldBackups(type) {
        try {
            const backupTypeDir = path.join(this.backupDir, type);
            const backups = await fs.readdir(backupTypeDir);
            
            // Sort by creation time (newest first)
            const backupStats = await Promise.all(
                backups.map(async (backup) => {
                    const backupPath = path.join(backupTypeDir, backup);
                    const stats = await fs.stat(backupPath);
                    return { name: backup, path: backupPath, created: stats.birthtime };
                })
            );
            
            backupStats.sort((a, b) => b.created - a.created);
            
            // Remove old backups beyond maxBackups limit
            if (backupStats.length > this.config.maxBackups) {
                const toDelete = backupStats.slice(this.config.maxBackups);
                
                for (const backup of toDelete) {
                    await fs.rmdir(backup.path, { recursive: true });
                    logger.info(`Deleted old backup: ${backup.name}`);
                }
            }
        } catch (error) {
            logger.error('Failed to clean old backups:', error);
        }
    }
    
    async restoreFromBackup(backupName, options = {}) {
        try {
            logger.info(`Starting restore from backup: ${backupName}`);
            
            // Find backup
            const backupPath = await this.findBackup(backupName);
            if (!backupPath) {
                throw new Error(`Backup not found: ${backupName}`);
            }
            
            // Read manifest
            const manifestPath = path.join(backupPath, 'manifest.json');
            const manifestData = await fs.readFile(manifestPath, 'utf8');
            const manifest = JSON.parse(manifestData);
            
            // Restore data files
            if (options.restoreData !== false) {
                await this.restoreDataFiles(path.join(backupPath, 'data'));
            }
            
            // Restore logs if requested
            if (options.restoreLogs && manifest.config.includeLogs) {
                await this.restoreLogs(path.join(backupPath, 'logs'));
            }
            
            // Restore generated content if requested
            if (options.restoreGenerated && manifest.config.includeGeneratedContent) {
                await this.restoreGeneratedContent(path.join(backupPath, 'generated'));
            }
            
            logger.info(`Restore completed from backup: ${backupName}`);
            return { success: true, manifest };
            
        } catch (error) {
            logger.error(`Restore failed: ${error.message}`);
            throw error;
        }
    }
    
    async findBackup(backupName) {
        const searchDirs = ['full', 'incremental', 'data-only'];
        
        for (const dir of searchDirs) {
            const backupPath = path.join(this.backupDir, dir, backupName);
            try {
                await fs.access(backupPath);
                return backupPath;
            } catch {
                continue;
            }
        }
        
        return null;
    }
    
    async restoreDataFiles(sourceDir) {
        try {
            await fs.access(sourceDir);
        } catch {
            return; // No data to restore
        }
        
        const files = await fs.readdir(sourceDir);
        
        for (const file of files) {
            const sourcePath = path.join(sourceDir, file);
            const targetPath = path.join(this.dataDir, file);
            await fs.copyFile(sourcePath, targetPath);
        }
        
        logger.info(`Restored ${files.length} data files`);
    }
    
    async restoreLogs(sourceDir) {
        try {
            await fs.access(sourceDir);
        } catch {
            return; // No logs to restore
        }
        
        const files = await fs.readdir(sourceDir);
        
        for (const file of files) {
            const sourcePath = path.join(sourceDir, file);
            const targetPath = path.join(this.logsDir, file);
            await fs.copyFile(sourcePath, targetPath);
        }
        
        logger.info(`Restored ${files.length} log files`);
    }
    
    async restoreGeneratedContent(sourceDir) {
        try {
            await fs.access(sourceDir);
        } catch {
            return; // No generated content to restore
        }
        
        await this.copyDirectoryRecursive(sourceDir, this.generatedDir);
        logger.info('Restored generated content');
    }
    
    startAutoBackup() {
        if (this.backupTimer) {
            clearInterval(this.backupTimer);
        }
        
        this.backupTimer = setInterval(async () => {
            try {
                await this.createIncrementalBackup();
            } catch (error) {
                logger.error('Auto backup failed:', error);
            }
        }, this.config.backupInterval);
        
        logger.info(`Auto backup started with ${this.config.backupInterval / 1000 / 60 / 60} hour interval`);
    }
    
    stopAutoBackup() {
        if (this.backupTimer) {
            clearInterval(this.backupTimer);
            this.backupTimer = null;
            logger.info('Auto backup stopped');
        }
    }
    
    async getBackupStatus() {
        try {
            const backups = {
                full: [],
                incremental: [],
                'data-only': []
            };
            
            for (const type of Object.keys(backups)) {
                const typeDir = path.join(this.backupDir, type);
                try {
                    const items = await fs.readdir(typeDir);
                    
                    for (const item of items) {
                        const itemPath = path.join(typeDir, item);
                        const stats = await fs.stat(itemPath);
                        
                        if (stats.isDirectory()) {
                            const manifestPath = path.join(itemPath, 'manifest.json');
                            try {
                                const manifestData = await fs.readFile(manifestPath, 'utf8');
                                const manifest = JSON.parse(manifestData);
                                
                                backups[type].push({
                                    name: item,
                                    created: stats.birthtime,
                                    size: await this.getDirectorySize(itemPath),
                                    manifest
                                });
                            } catch {
                                // Skip if no manifest
                            }
                        }
                    }
                } catch {
                    // Directory doesn't exist
                }
            }
            
            return {
                backups,
                config: this.config,
                isAutoBackupRunning: !!this.backupTimer,
                isBackupInProgress: this.isBackupInProgress,
                lastBackupTime: await this.getLastBackupTime()
            };
        } catch (error) {
            logger.error('Failed to get backup status:', error);
            throw error;
        }
    }
    
    async getDirectorySize(dirPath) {
        let totalSize = 0;
        
        try {
            const items = await fs.readdir(dirPath);
            
            for (const item of items) {
                const itemPath = path.join(dirPath, item);
                const stats = await fs.stat(itemPath);
                
                if (stats.isDirectory()) {
                    totalSize += await this.getDirectorySize(itemPath);
                } else {
                    totalSize += stats.size;
                }
            }
        } catch {
            // Ignore errors
        }
        
        return totalSize;
    }
    
    async updateConfig(newConfig) {
        this.config = { ...this.config, ...newConfig };
        await this.saveBackupConfig();
        
        // Restart auto backup if interval changed
        if (this.config.autoBackup && this.backupTimer) {
            this.startAutoBackup();
        }
        
        logger.info('Backup configuration updated');
    }
    
    // Emergency backup for critical data only
    async createEmergencyBackup() {
        const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
        const backupName = `emergency-backup-${timestamp}`;
        const backupPath = path.join(this.backupDir, 'data-only', backupName);
        
        try {
            logger.info(`Creating emergency backup: ${backupName}`);
            
            await this.ensureDirectoryExists(backupPath);
            await this.backupDataFiles(path.join(backupPath, 'data'));
            await this.createBackupManifest(backupPath, 'emergency');
            
            logger.info(`Emergency backup completed: ${backupName}`);
            return { success: true, backupName, path: backupPath };
            
        } catch (error) {
            logger.error(`Emergency backup failed: ${error.message}`);
            throw error;
        }
    }
}

module.exports = BackupManager;