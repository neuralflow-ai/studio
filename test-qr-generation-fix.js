const fs = require('fs');
const path = require('path');
const QRCode = require('qrcode');

// File paths
const PUBLIC_DIR = path.join(__dirname, 'public');
const QR_DATA_FILE = path.join(PUBLIC_DIR, 'qr-data.json');
const QR_IMAGE_FILE = path.join(PUBLIC_DIR, 'qr-code.png');

async function testQRGeneration() {
    try {
        console.log('Starting QR code generation test...');
        
        // Ensure public directory exists
        if (!fs.existsSync(PUBLIC_DIR)) {
            fs.mkdirSync(PUBLIC_DIR, { recursive: true });
            console.log(`Created directory: ${PUBLIC_DIR}`);
        } else {
            console.log(`Directory exists: ${PUBLIC_DIR}`);
        }
        
        // Test write permissions
        try {
            fs.accessSync(PUBLIC_DIR, fs.constants.W_OK);
            console.log(`✅ Write permission confirmed for ${PUBLIC_DIR}`);
        } catch (error) {
            console.error(`❌ No write permission to ${PUBLIC_DIR}:`, error.message);
            throw new Error(`No write permission to public directory: ${error.message}`);
        }
        
        // Generate test QR code data
        const testData = 'https://example.com/test-qr-code-' + Date.now();
        console.log(`Generating QR code from test data: ${testData}`);
        
        // Generate QR code as data URL
        const qrDataUrl = await QRCode.toDataURL(testData);
        console.log(`✅ QR code data URL generated (length: ${qrDataUrl.length})`);
        
        // Save QR data to JSON file (including the data URL)
        const qrInfo = {
            qrCode: qrDataUrl,
            status: 'test-fix',
            lastUpdated: new Date().toISOString(),
            timestamp: Date.now(),
            message: 'Test QR code generated with fix'
        };
        
        // Write QR data to file
        fs.writeFileSync(QR_DATA_FILE, JSON.stringify(qrInfo, null, 2));
        console.log(`✅ QR data saved to ${QR_DATA_FILE}`);
        
        // Extract image data from data URL and save as PNG
        const base64Data = qrDataUrl.replace(/^data:image\/png;base64,/, '');
        fs.writeFileSync(QR_IMAGE_FILE, Buffer.from(base64Data, 'base64'));
        
        // Verify file was written
        if (fs.existsSync(QR_IMAGE_FILE)) {
            const stats = fs.statSync(QR_IMAGE_FILE);
            console.log(`✅ QR image saved to ${QR_IMAGE_FILE} (size: ${stats.size} bytes)`);
        } else {
            console.error(`❌ Failed to save QR image to ${QR_IMAGE_FILE}`);
            throw new Error('QR image file was not created');
        }
        
        console.log('QR code generation test completed successfully!');
    } catch (error) {
        console.error('Error in QR code generation test:', error);
    }
}

// Run the test
testQRGeneration();