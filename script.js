class QRCodeManager {
    constructor() {
        this.initElements();
        this.initEventListeners();
        this.initDatabase();
        this.scanning = false;
        this.mediaStream = null;
    }

    initElements() {
        // Scanner elements
        this.video = document.getElementById('scanner-video');
        this.canvas = document.getElementById('scanner-canvas');
        this.canvasContext = this.canvas.getContext('2d');
        this.startScanBtn = document.getElementById('start-scan');
        this.stopScanBtn = document.getElementById('stop-scan');
        this.uploadImageBtn = document.getElementById('upload-image');
        this.fileInput = document.getElementById('file-input');
        this.scanOutput = document.getElementById('scan-output');
        this.saveScanBtn = document.getElementById('save-scan');
        
        // Generator elements
        this.qrText = document.getElementById('qr-text');
        this.qrSize = document.getElementById('qr-size');
        this.generateQrBtn = document.getElementById('generate-qr');
        this.qrOutput = document.getElementById('qr-output');
        this.downloadQrBtn = document.getElementById('download-qr');
        this.saveQrBtn = document.getElementById('save-qr');
        
        // Database elements
        this.loadCodesBtn = document.getElementById('load-codes');
        this.clearAllBtn = document.getElementById('clear-all');
        this.codesTableBody = document.getElementById('codes-table-body');
        this.noCodesMessage = document.getElementById('no-codes');
        
        // Toast
        this.toast = document.getElementById('toast');
    }

    initEventListeners() {
        // Scanner events
        this.startScanBtn.addEventListener('click', () => this.startScanner());
        this.stopScanBtn.addEventListener('click', () => this.stopScanner());
        this.uploadImageBtn.addEventListener('click', () => this.fileInput.click());
        this.fileInput.addEventListener('change', (e) => this.handleImageUpload(e));
        this.saveScanBtn.addEventListener('click', () => this.saveScannedCode());
        
        // Generator events
        this.generateQrBtn.addEventListener('click', () => this.generateQRCode());
        this.downloadQrBtn.addEventListener('click', () => this.downloadQRCode());
        this.saveQrBtn.addEventListener('click', () => this.saveGeneratedCode());
        
        // Database events
        this.loadCodesBtn.addEventListener('click', () => this.loadAllCodes());
        this.clearAllBtn.addEventListener('click', () => this.clearAllCodes());
        
        // Initialize with some sample text
        this.qrText.value = 'https://github.com';
        this.generateQRCode();
    }

    initDatabase() {
        // Using localStorage as a simple database
        if (!localStorage.getItem('qrcodes')) {
            localStorage.setItem('qrcodes', JSON.stringify([]));
        }
    }

    async startScanner() {
        try {
            this.mediaStream = await navigator.mediaDevices.getUserMedia({
                video: {
                    facingMode: 'environment',
                    width: { ideal: 1280 },
                    height: { ideal: 720 }
                }
            });
            
            this.video.srcObject = this.mediaStream;
            this.video.play();
            
            this.startScanBtn.disabled = true;
            this.stopScanBtn.disabled = false;
            this.scanning = true;
            
            this.scanOutput.textContent = 'Scanning...';
            this.scanOutput.style.color = '#ff6b6b';
            this.saveScanBtn.disabled = true;
            
            this.scanFrame();
            
            this.showToast('Scanner started! Point camera at QR/barcode', 'success');
        } catch (error) {
            console.error('Error accessing camera:', error);
            this.showToast('Cannot access camera. Please check permissions.', 'error');
        }
    }

    stopScanner() {
        if (this.mediaStream) {
            this.mediaStream.getTracks().forEach(track => track.stop());
            this.mediaStream = null;
        }
        
        this.video.srcObject = null;
        this.startScanBtn.disabled = false;
        this.stopScanBtn.disabled = true;
        this.scanning = false;
        
        this.showToast('Scanner stopped', 'info');
    }

    scanFrame() {
        if (!this.scanning) return;
        
        if (this.video.readyState === this.video.HAVE_ENOUGH_DATA) {
            this.canvas.width = this.video.videoWidth;
            this.canvas.height = this.video.videoHeight;
            
            this.canvasContext.drawImage(this.video, 0, 0, this.canvas.width, this.canvas.height);
            
            const imageData = this.canvasContext.getImageData(0, 0, this.canvas.width, this.canvas.height);
            const code = jsQR(imageData.data, imageData.width, imageData.height);
            
            if (code) {
                this.handleScanResult(code.data);
            }
        }
        
        if (this.scanning) {
            requestAnimationFrame(() => this.scanFrame());
        }
    }

    handleScanResult(data) {
        this.scanOutput.textContent = data;
        this.scanOutput.style.color = '#42e695';
        this.saveScanBtn.disabled = false;
        this.scannedData = data;
    }

    handleImageUpload(event) {
        const file = event.target.files[0];
        if (!file) return;
        
        const reader = new FileReader();
        reader.onload = (e) => {
            const img = new Image();
            img.onload = () => {
                this.canvas.width = img.width;
                this.canvas.height = img.height;
                this.canvasContext.drawImage(img, 0, 0);
                
                const imageData = this.canvasContext.getImageData(0, 0, img.width, img.height);
                const code = jsQR(imageData.data, img.width, img.height);
                
                if (code) {
                    this.handleScanResult(code.data);
                    this.showToast('Code found in image!', 'success');
                } else {
                    this.scanOutput.textContent = 'No QR/barcode found in image';
                    this.scanOutput.style.color = '#ff6b6b';
                    this.saveScanBtn.disabled = true;
                    this.showToast('No code found in image', 'error');
                }
            };
            img.src = e.target.result;
        };
        reader.readAsDataURL(file);
        
        // Reset file input
        event.target.value = '';
    }

    saveScannedCode() {
        if (!this.scannedData) return;
        
        const codeData = {
            id: Date.now(),
            type: 'Scanned',
            content: this.scannedData,
            date: new Date().toLocaleString(),
            timestamp: Date.now()
        };
        
        this.saveToDatabase(codeData);
        this.showToast('Scanned code saved to database!', 'success');
        this.saveScanBtn.disabled = true;
    }

    generateQRCode() {
        const text = this.qrText.value.trim();
        const size = parseInt(this.qrSize.value);
        
        if (!text) {
            this.showToast('Please enter text to generate QR code', 'error');
            return;
        }
        
        // Clear previous QR code
        this.qrOutput.innerHTML = '';
        
        // Generate QR code
        QRCode.toCanvas(text, { 
            width: size,
            margin: 2,
            color: {
                dark: '#000000',
                light: '#FFFFFF'
            }
        }, (err, canvas) => {
            if (err) {
                console.error(err);
                this.showToast('Error generating QR code', 'error');
                return;
            }
            
            canvas.style.width = '100%';
            canvas.style.height = 'auto';
            canvas.style.maxWidth = '300px';
            this.qrOutput.appendChild(canvas);
            
            this.generatedQR = {
                canvas: canvas,
                text: text,
                size: size
            };
            
            this.downloadQrBtn.disabled = false;
            this.saveQrBtn.disabled = false;
            
            this.showToast('QR code generated successfully!', 'success');
        });
    }

    downloadQRCode() {
        if (!this.generatedQR) return;
        
        const link = document.createElement('a');
        link.download = `qrcode-${Date.now()}.png`;
        link.href = this.generatedQR.canvas.toDataURL('image/png');
        link.click();
        
        this.showToast('QR code downloaded!', 'success');
    }

    saveGeneratedCode() {
        if (!this.generatedQR) return;
        
        const codeData = {
            id: Date.now(),
            type: 'Generated',
            content: this.generatedQR.text,
            date: new Date().toLocaleString(),
            timestamp: Date.now(),
            qrData: this.generatedQR.canvas.toDataURL('image/png')
        };
        
        this.saveToDatabase(codeData);
        this.showToast('Generated code saved to database!', 'success');
    }

    saveToDatabase(codeData) {
        const codes = JSON.parse(localStorage.getItem('qrcodes')) || [];
        codes.push(codeData);
        localStorage.setItem('qrcodes', JSON.stringify(codes));
        
        // Refresh the display
        this.loadAllCodes();
    }

    loadAllCodes() {
        const codes = JSON.parse(localStorage.getItem('qrcodes')) || [];
        
        if (codes.length === 0) {
            this.codesTableBody.innerHTML = '';
            this.noCodesMessage.style.display = 'block';
            return;
        }
        
        this.noCodesMessage.style.display = 'none';
        
        // Sort by timestamp (newest first)
        codes.sort((a, b) => b.timestamp - a.timestamp);
        
        const tableHTML = codes.map(code => `
            <tr data-id="${code.id}">
                <td><span class="badge ${code.type === 'Scanned' ? 'badge-scanned' : 'badge-generated'}">${code.type}</span></td>
                <td><div class="code-content">${this.truncateText(code.content, 50)}</div></td>
                <td>${code.date}</td>
                <td>
                    <button onclick="qrManager.viewCode('${code.id}')" class="action-btn btn-view">
                        <i class="fas fa-eye"></i> View
                    </button>
                    <button onclick="qrManager.copyCode('${code.id}')" class="action-btn btn-copy">
                        <i class="fas fa-copy"></i> Copy
                    </button>
                    <button onclick="qrManager.deleteCode('${code.id}')" class="action-btn btn-delete">
                        <i class="fas fa-trash"></i> Delete
                    </button>
                </td>
            </tr>
        `).join('');
        
        this.codesTableBody.innerHTML = tableHTML;
        
        // Add some CSS for badges
        this.addBadgeStyles();
    }

    addBadgeStyles() {
        if (!document.getElementById('badge-styles')) {
            const style = document.createElement('style');
            style.id = 'badge-styles';
            style.textContent = `
                .badge {
                    padding: 4px 12px;
                    border-radius: 20px;
                    font-size: 0.85rem;
                    font-weight: 600;
                    display: inline-block;
                }
                .badge-scanned {
                    background: linear-gradient(135deg, #42e695 0%, #3bb2b8 100%);
                    color: white;
                }
                .badge-generated {
                    background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
                    color: white;
                }
                .code-content {
                    max-width: 300px;
                    overflow: hidden;
                    text-overflow: ellipsis;
                    white-space: nowrap;
                }
                .btn-view {
                    background: #4facfe;
                    color: white;
                }
                .btn-copy {
                    background: #42e695;
                    color: white;
                }
                .btn-delete {
                    background: #ff6b6b;
                    color: white;
                }
            `;
            document.head.appendChild(style);
        }
    }

    viewCode(id) {
        const codes = JSON.parse(localStorage.getItem('qrcodes')) || [];
        const code = codes.find(c => c.id == id);
        
        if (code) {
            this.showToast(`Code content: ${this.truncateText(code.content, 100)}`, 'info');
            alert(`Full Content:\n\n${code.content}\n\nType: ${code.type}\nDate: ${code.date}`);
        }
    }

    copyCode(id) {
        const codes = JSON.parse(localStorage.getItem('qrcodes')) || [];
        const code = codes.find(c => c.id == id);
        
        if (code) {
            navigator.clipboard.writeText(code.content)
                .then(() => this.showToast('Code copied to clipboard!', 'success'))
                .catch(err => this.showToast('Failed to copy', 'error'));
        }
    }

    deleteCode(id) {
        if (confirm('Are you sure you want to delete this code?')) {
            let codes = JSON.parse(localStorage.getItem('qrcodes')) || [];
            codes = codes.filter(c => c.id != id);
            localStorage.setItem('qrcodes', JSON.stringify(codes));
            
            this.loadAllCodes();
            this.showToast('Code deleted!', 'success');
        }
    }

    clearAllCodes() {
        if (confirm('Are you sure you want to delete ALL codes? This cannot be undone.')) {
            localStorage.setItem('qrcodes', JSON.stringify([]));
            this.loadAllCodes();
            this.showToast('All codes cleared!', 'success');
        }
    }

    truncateText(text, maxLength) {
        if (text.length <= maxLength) return text;
        return text.substring(0, maxLength) + '...';
    }

    showToast(message, type = 'info') {
        this.toast.textContent = message;
        this.toast.className = 'toast';
        
        // Set background based on type
        switch(type) {
            case 'success':
                this.toast.style.background = 'linear-gradient(135deg, #42e695 0%, #3bb2b8 100%)';
                break;
            case 'error':
                this.toast.style.background = 'linear-gradient(135deg, #ff6b6b 0%, #ff8e53 100%)';
                break;
            case 'warning':
                this.toast.style.background = 'linear-gradient(135deg, #ffd93d 0%, #ff6b6b 100%)';
                break;
            default:
                this.toast.style.background = 'linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)';
        }
        
        this.toast.classList.add('show');
        
        setTimeout(() => {
            this.toast.classList.remove('show');
        }, 3000);
    }
}

// Initialize the app when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    window.qrManager = new QRCodeManager();
    qrManager.loadAllCodes();
});