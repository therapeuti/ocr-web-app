let selectedImage = null;

const uploadArea = document.getElementById('uploadArea');
const fileInput = document.getElementById('fileInput');
const previewSection = document.getElementById('previewSection');
const previewImage = document.getElementById('previewImage');
const resultSection = document.getElementById('resultSection');
const resultText = document.getElementById('resultText');
const clearBtn = document.getElementById('clearBtn');
const copyBtn = document.getElementById('copyBtn');
const downloadBtn = document.getElementById('downloadBtn');
const progress = document.getElementById('progress');
const progressBar = document.getElementById('progressBar');
const progressText = document.getElementById('progressText');

uploadArea.addEventListener('click', () => {
    fileInput.click();
});

uploadArea.addEventListener('dragover', (e) => {
    e.preventDefault();
    uploadArea.style.borderColor = '#764ba2';
    uploadArea.style.background = '#f0f2ff';
});

uploadArea.addEventListener('dragleave', () => {
    uploadArea.style.borderColor = '#667eea';
    uploadArea.style.background = '#f8f9ff';
});

uploadArea.addEventListener('drop', (e) => {
    e.preventDefault();
    uploadArea.style.borderColor = '#667eea';
    uploadArea.style.background = '#f8f9ff';

    const files = e.dataTransfer.files;
    if (files.length > 0) {
        handleImageSelect(files[0]);
    }
});

fileInput.addEventListener('change', (e) => {
    if (e.target.files.length > 0) {
        handleImageSelect(e.target.files[0]);
    }
});

// 붙여넣기 처리
document.addEventListener('paste', (e) => {
    const items = e.clipboardData.items;
    for (let item of items) {
        if (item.type.startsWith('image/')) {
            handleImageSelect(item.getAsFile());
            return;
        }
    }
});

function handleImageSelect(file) {
    if (!file.type.startsWith('image/')) {
        showNotification('이미지 파일만 선택 가능합니다', 'error');
        return;
    }

    selectedImage = file;
    const reader = new FileReader();

    reader.onload = (e) => {
        previewImage.src = e.target.result;
        previewSection.style.display = 'block';
        uploadArea.style.display = 'none';
        resultSection.style.display = 'none';

        performOCR(e.target.result);
    };

    reader.readAsDataURL(file);
}

async function optimizeImage(imageData) {
    return new Promise((resolve) => {
        const img = new Image();
        img.onload = () => {
            const canvas = document.createElement('canvas');
            let width = img.width;
            let height = img.height;

            // 이미지 크기 최적화 (최대 1500px)
            if (width > 1500 || height > 1500) {
                const ratio = Math.min(1500 / width, 1500 / height);
                width *= ratio;
                height *= ratio;
            }

            canvas.width = width;
            canvas.height = height;

            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, 0, 0, width, height);

            // 대비 향상으로 OCR 정확도 개선
            const imageData = ctx.getImageData(0, 0, width, height);
            const data = imageData.data;

            for (let i = 0; i < data.length; i += 4) {
                const avg = (data[i] + data[i + 1] + data[i + 2]) / 3;
                const contrast = 1.2;
                data[i] = Math.min(255, avg * contrast);
                data[i + 1] = Math.min(255, avg * contrast);
                data[i + 2] = Math.min(255, avg * contrast);
            }

            ctx.putImageData(imageData, 0, 0);
            resolve(canvas.toDataURL('image/jpeg', 0.9));
        };
        img.src = imageData;
    });
}

async function performOCR(imageData) {
    resultSection.style.display = 'block';
    progress.style.display = 'block';
    resultText.value = '';
    resultText.style.opacity = '0.5';
    resultText.disabled = true;

    try {
        // 이미지 최적화
        progressText.textContent = '이미지 최적화 중...';
        const optimizedImage = await optimizeImage(imageData);

        const { data: { text } } = await Tesseract.recognize(
            optimizedImage,
            'kor+eng',
            {
                logger: (m) => {
                    if (m.status === 'recognizing') {
                        const percent = Math.round(m.progress * 100);
                        progressBar.style.width = percent + '%';
                        progressText.textContent = `처리 중... ${percent}%`;
                    }
                }
            }
        );

        resultText.value = text;
        resultText.style.opacity = '1';
        resultText.disabled = false;
        progress.style.display = 'none';
        showNotification('텍스트 추출 완료!');
    } catch (error) {
        console.error('OCR 오류:', error);
        resultText.value = '오류 발생: ' + error.message;
        resultText.style.opacity = '1';
        resultText.disabled = false;
        progress.style.display = 'none';
        showNotification('텍스트 추출 실패', 'error');
    }
}

clearBtn.addEventListener('click', () => {
    selectedImage = null;
    previewSection.style.display = 'none';
    resultSection.style.display = 'none';
    uploadArea.style.display = 'block';
    resultText.value = '';
    fileInput.value = '';
});

copyBtn.addEventListener('click', () => {
    if (resultText.value) {
        navigator.clipboard.writeText(resultText.value);
        showNotification('클립보드에 복사되었습니다!');
    }
});

downloadBtn.addEventListener('click', () => {
    if (resultText.value) {
        const element = document.createElement('a');
        element.setAttribute('href', 'data:text/plain;charset=utf-8,' + encodeURIComponent(resultText.value));
        element.setAttribute('download', 'extracted_text.txt');
        element.style.display = 'none';
        document.body.appendChild(element);
        element.click();
        document.body.removeChild(element);
        showNotification('파일이 다운로드되었습니다!');
    }
});

function showNotification(message, type = 'success') {
    const notification = document.createElement('div');
    notification.className = 'notification';
    notification.textContent = message;
    if (type === 'error') {
        notification.style.background = '#f44336';
    }
    document.body.appendChild(notification);

    setTimeout(() => {
        notification.remove();
    }, 3000);
}
