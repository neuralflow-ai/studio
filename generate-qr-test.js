const fs = require('fs');
const path = require('path');
const QRCode = require('qrcode');

async function generateTestQR() {
    const publicDir = path.join(__dirname, 'public');
    const qrImagePath = path.join(publicDir, 'qr-code.png');
    const qrDataPath = path.join(publicDir, 'qr-data.json');
    
    console.log('Starting QR code test generation');
    console.log(`Public directory: ${publicDir}`);
    console.log(`QR image path: ${qrImagePath}`);
    
    // Test directory permissions
    try {
        const testFilePath = path.join(publicDir, 'test-permission.txt');
        fs.writeFileSync(testFilePath, 'Testing write permissions', 'utf8');
        console.log(`✅ Permission test successful: ${testFilePath}`);
        fs.unlinkSync(testFilePath);
        console.log('✅ Test file removed');
    } catch (permError) {
        console.error(`❌ Permission test failed: ${permError.message}`);
        return;
    }
    
    // Generate a test QR code
    try {
        // Generate QR code as data URL
        console.log('Generating QR code as data URL...');
        const qrDataUrl = await QRCode.toDataURL('Test QR Code', {
            width: 300,
            margin: 2,
            color: {
                dark: '#000000',
                light: '#FFFFFF'
            }
        });
        console.log('✅ QR code data URL generated');
        
        // Extract and save the image data
        console.log(`Writing QR image to: ${qrImagePath}`);
        const base64Data = qrDataUrl.replace(/^data:image\/png;base64,/, '');
        const qrBuffer = Buffer.from(base64Data, 'base64');
        fs.writeFileSync(qrImagePath, qrBuffer);
        console.log(`✅ QR image saved to: ${qrImagePath}`);
        
        // Verify file was created
        if (fs.existsSync(qrImagePath)) {
            console.log(`✅ Verified QR image exists: ${qrImagePath}`);
            const stats = fs.statSync(qrImagePath);
            console.log(`📊 QR image size: ${stats.size} bytes`);
        } else {
            console.error(`❌ QR image file not found after writing`);
        }
        
        // Save QR data
        const qrData = {
            qrCode: 'Test QR Code',
            qrDataUrl: qrDataUrl,
            status: 'test',
            lastUpdated: new Date().toISOString(),
            timestamp: Date.now(),
            message: 'Test QR code generated'
        };
        
        console.log(`Writing QR data to: ${qrDataPath}`);
        fs.writeFileSync(qrDataPath, JSON.stringify(qrData, null, 2));
        console.log(`✅ QR data saved successfully`);
        
    } catch (error) {
        console.error(`❌ Error generating test QR code: ${error.message}`);
        console.error(error.stack);
    }
}

generateTestQR();