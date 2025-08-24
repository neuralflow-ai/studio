const express = require('express');
const router = express.Router();
const BackupManager = require('../utils/backup-manager');
const logger = require('../utils/logger');

// Initialize backup manager
const backupManager = new BackupManager();

// Get backup status and list all backups
router.get('/status', async (req, res) => {
    try {
        const status = await backupManager.getBackupStatus();
        res.json({
            success: true,
            data: status
        });
    } catch (error) {
        logger.error('Failed to get backup status:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to get backup status',
            message: error.message
        });
    }
});

// Create a full backup
router.post('/create/full', async (req, res) => {
    try {
        const { compress = true } = req.body;
        
        const result = await backupManager.createFullBackup({ compress });
        
        res.json({
            success: true,
            message: 'Full backup created successfully',
            data: result
        });
    } catch (error) {
        logger.error('Failed to create full backup:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to create full backup',
            message: error.message
        });
    }
});

// Create an incremental backup
router.post('/create/incremental', async (req, res) => {
    try {
        const result = await backupManager.createIncrementalBackup();
        
        res.json({
            success: true,
            message: 'Incremental backup created successfully',
            data: result
        });
    } catch (error) {
        logger.error('Failed to create incremental backup:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to create incremental backup',
            message: error.message
        });
    }
});

// Create an emergency backup (data only)
router.post('/create/emergency', async (req, res) => {
    try {
        const result = await backupManager.createEmergencyBackup();
        
        res.json({
            success: true,
            message: 'Emergency backup created successfully',
            data: result
        });
    } catch (error) {
        logger.error('Failed to create emergency backup:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to create emergency backup',
            message: error.message
        });
    }
});

// Restore from backup
router.post('/restore/:backupName', async (req, res) => {
    try {
        const { backupName } = req.params;
        const { 
            restoreData = true, 
            restoreLogs = false, 
            restoreGenerated = false 
        } = req.body;
        
        const result = await backupManager.restoreFromBackup(backupName, {
            restoreData,
            restoreLogs,
            restoreGenerated
        });
        
        res.json({
            success: true,
            message: 'Restore completed successfully',
            data: result
        });
    } catch (error) {
        logger.error('Failed to restore from backup:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to restore from backup',
            message: error.message
        });
    }
});

// Update backup configuration
router.put('/config', async (req, res) => {
    try {
        const config = req.body;
        
        // Validate configuration
        if (config.maxBackups && (config.maxBackups < 1 || config.maxBackups > 50)) {
            return res.status(400).json({
                success: false,
                error: 'Invalid configuration',
                message: 'maxBackups must be between 1 and 50'
            });
        }
        
        if (config.backupInterval && config.backupInterval < 60000) { // Minimum 1 minute
            return res.status(400).json({
                success: false,
                error: 'Invalid configuration',
                message: 'backupInterval must be at least 60000ms (1 minute)'
            });
        }
        
        await backupManager.updateConfig(config);
        
        res.json({
            success: true,
            message: 'Backup configuration updated successfully'
        });
    } catch (error) {
        logger.error('Failed to update backup config:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to update backup configuration',
            message: error.message
        });
    }
});

// Start auto backup
router.post('/auto/start', async (req, res) => {
    try {
        backupManager.startAutoBackup();
        
        res.json({
            success: true,
            message: 'Auto backup started successfully'
        });
    } catch (error) {
        logger.error('Failed to start auto backup:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to start auto backup',
            message: error.message
        });
    }
});

// Stop auto backup
router.post('/auto/stop', async (req, res) => {
    try {
        backupManager.stopAutoBackup();
        
        res.json({
            success: true,
            message: 'Auto backup stopped successfully'
        });
    } catch (error) {
        logger.error('Failed to stop auto backup:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to stop auto backup',
            message: error.message
        });
    }
});

// Delete a specific backup
router.delete('/:backupName', async (req, res) => {
    try {
        const { backupName } = req.params;
        
        const backupPath = await backupManager.findBackup(backupName);
        if (!backupPath) {
            return res.status(404).json({
                success: false,
                error: 'Backup not found',
                message: `Backup '${backupName}' does not exist`
            });
        }
        
        const fs = require('fs').promises;
        await fs.rmdir(backupPath, { recursive: true });
        
        logger.info(`Backup deleted: ${backupName}`);
        
        res.json({
            success: true,
            message: `Backup '${backupName}' deleted successfully`
        });
    } catch (error) {
        logger.error('Failed to delete backup:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to delete backup',
            message: error.message
        });
    }
});

// Get backup configuration
router.get('/config', async (req, res) => {
    try {
        const status = await backupManager.getBackupStatus();
        
        res.json({
            success: true,
            data: {
                config: status.config,
                isAutoBackupRunning: status.isAutoBackupRunning,
                isBackupInProgress: status.isBackupInProgress
            }
        });
    } catch (error) {
        logger.error('Failed to get backup config:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to get backup configuration',
            message: error.message
        });
    }
});

// Download backup (for manual download)
router.get('/download/:backupName', async (req, res) => {
    try {
        const { backupName } = req.params;
        
        const backupPath = await backupManager.findBackup(backupName);
        if (!backupPath) {
            return res.status(404).json({
                success: false,
                error: 'Backup not found',
                message: `Backup '${backupName}' does not exist`
            });
        }
        
        // For now, just return backup info
        // In a full implementation, you'd stream the backup file
        const fs = require('fs').promises;
        const manifestPath = require('path').join(backupPath, 'manifest.json');
        const manifest = JSON.parse(await fs.readFile(manifestPath, 'utf8'));
        
        res.json({
            success: true,
            message: 'Backup download info',
            data: {
                backupName,
                path: backupPath,
                manifest,
                note: 'Direct file download not implemented in this demo'
            }
        });
    } catch (error) {
        logger.error('Failed to download backup:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to download backup',
            message: error.message
        });
    }
});

// Validate backup integrity
router.post('/validate/:backupName', async (req, res) => {
    try {
        const { backupName } = req.params;
        
        const backupPath = await backupManager.findBackup(backupName);
        if (!backupPath) {
            return res.status(404).json({
                success: false,
                error: 'Backup not found',
                message: `Backup '${backupName}' does not exist`
            });
        }
        
        const fs = require('fs').promises;
        const path = require('path');
        
        // Check if manifest exists
        const manifestPath = path.join(backupPath, 'manifest.json');
        try {
            const manifestData = await fs.readFile(manifestPath, 'utf8');
            const manifest = JSON.parse(manifestData);
            
            // Basic validation
            const validation = {
                hasManifest: true,
                manifestValid: true,
                backupType: manifest.type,
                timestamp: manifest.timestamp,
                files: {
                    data: false,
                    logs: false,
                    generated: false
                }
            };
            
            // Check for data directory
            try {
                await fs.access(path.join(backupPath, 'data'));
                validation.files.data = true;
            } catch {}
            
            // Check for logs directory
            try {
                await fs.access(path.join(backupPath, 'logs'));
                validation.files.logs = true;
            } catch {}
            
            // Check for generated directory
            try {
                await fs.access(path.join(backupPath, 'generated'));
                validation.files.generated = true;
            } catch {}
            
            res.json({
                success: true,
                message: 'Backup validation completed',
                data: validation
            });
            
        } catch (manifestError) {
            res.json({
                success: false,
                error: 'Invalid backup',
                message: 'Backup manifest is missing or corrupted',
                data: {
                    hasManifest: false,
                    manifestValid: false
                }
            });
        }
        
    } catch (error) {
        logger.error('Failed to validate backup:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to validate backup',
            message: error.message
        });
    }
});

module.exports = router;