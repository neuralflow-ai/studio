const QRCode = require('qrcode');
const fs = require('fs');
const path = require('path');

// File paths
const PUBLIC_DIR = path.join(__dirname, 'public');
const QR_DATA_FILE = path.join(PUBLIC_DIR, 'qr-data.json');
const QR_IMAGE_FILE = path.join(PUBLIC_DIR, 'qr-code.png');

async function testQRGeneration() {
    try {
        console.log('🔄 Starting QR code generation test...');
        console.log('📁 PUBLIC_DIR:', PUBLIC_DIR);
        console.log('📁 QR_IMAGE_FILE:', QR_IMAGE_FILE);
        console.log('📁 QR_DATA_FILE:', QR_DATA_FILE);
        
        // Ensure public directory exists
        if (!fs.existsSync(PUBLIC_DIR)) {
            fs.mkdirSync(PUBLIC_DIR, { recursive: true });
            console.log(`📁 Created public directory: ${PUBLIC_DIR}`);
        }
        
        // Test directory permissions
        const testFilePath = path.join(PUBLIC_DIR, 'test-permission.txt');
        try {
            fs.writeFileSync(testFilePath, 'Testing write permissions', 'utf8');
            console.log(`✅ Permission test successful: ${testFilePath}`);
            fs.unlinkSync(testFilePath);
            console.log('✅ Test file removed');
        } catch (permError) {
            console.error(`❌ Permission test failed: ${permError.message}`);
            throw new Error(`Cannot write to public directory: ${permError.message}`);
        }
        
        // Generate a test QR code
        const testQRData = 'This is a test QR code';
        console.log('🔄 Generating test QR code as data URL...');
        
        // Generate QR code as data URL
        const qrDataUrl = await QRCode.toDataURL(testQRData, {
            width: 300,
            margin: 2,
            color: {
                dark: '#000000',
                light: '#FFFFFF'
            }
        });
        console.log('✅ QR code data URL generated');
        
        // Save QR data to JSON file
        const qrData = {
            qrCode: qrDataUrl,
            status: 'test',
            lastUpdated: new Date().toISOString(),
            timestamp: Date.now(),
            message: 'Test QR code generated'
        };
        
        console.log('🔄 Saving QR data to file:', QR_DATA_FILE);
        fs.writeFileSync(QR_DATA_FILE, JSON.stringify(qrData, null, 2));
        console.log('✅ QR data saved successfully');
        
        // Extract and save the image data
        console.log(`🔄 Writing QR image to: ${QR_IMAGE_FILE}`);
        const base64Data = qrDataUrl.replace(/^data:image\/png;base64,/, '');
        const qrBuffer = Buffer.from(base64Data, 'base64');
        fs.writeFileSync(QR_IMAGE_FILE, qrBuffer);
        
        // Verify file was created
        if (fs.existsSync(QR_IMAGE_FILE)) {
            const stats = fs.statSync(QR_IMAGE_FILE);
            console.log(`✅ QR image saved to: ${QR_IMAGE_FILE} (${stats.size} bytes)`);
        } else {
            console.error(`❌ QR image file not found after writing`);
            throw new Error('QR code file was not created');
        }
        
        console.log('✅ QR code generation test completed successfully');
    } catch (error) {
        console.error('❌ Error in QR code generation test:', error);
        console.error(error.stack);
    }
}

// Run the test
testQRGeneration();