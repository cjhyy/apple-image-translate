const { ipcRenderer } = require('electron');
const path = require('path');
const fs = require('fs');

// DOM元素
const uploadArea = document.getElementById('uploadArea');
const selectBtn = document.getElementById('selectBtn');
const fileList = document.getElementById('fileList');
const fileItems = document.getElementById('fileItems');
const convertBtn = document.getElementById('convertBtn');
const clearBtn = document.getElementById('clearBtn');
const createZipCheckbox = document.getElementById('createZipCheckbox');
const progressSection = document.getElementById('progressSection');
const progressFill = document.getElementById('progressFill');
const progressText = document.getElementById('progressText');
const resultSection = document.getElementById('resultSection');
const resultList = document.getElementById('resultList');

// 状态管理
let selectedFiles = [];
let isConverting = false;

// 初始化
document.addEventListener('DOMContentLoaded', () => {
    setupEventListeners();
});

function setupEventListeners() {
    // 文件选择按钮
    selectBtn.addEventListener('click', (e) => {
        e.stopPropagation(); // 阻止事件冒泡
        selectFiles();
    });
    
    // 拖拽上传
    uploadArea.addEventListener('click', selectFiles);
    uploadArea.addEventListener('dragover', handleDragOver);
    uploadArea.addEventListener('dragleave', handleDragLeave);
    uploadArea.addEventListener('drop', handleDrop);
    
    // 控制按钮
    convertBtn.addEventListener('click', convertFiles);
    clearBtn.addEventListener('click', clearFiles);
}

// 文件选择
async function selectFiles() {
    try {
        const filePaths = await ipcRenderer.invoke('select-files');
        if (filePaths.length > 0) {
            addFiles(filePaths);
        }
    } catch (error) {
        showError('选择文件时出错: ' + error.message);
    }
}

// 拖拽处理
function handleDragOver(e) {
    e.preventDefault();
    uploadArea.classList.add('dragover');
}

function handleDragLeave(e) {
    e.preventDefault();
    uploadArea.classList.remove('dragover');
}

async function handleDrop(e) {
    e.preventDefault();
    uploadArea.classList.remove('dragover');
    
    const items = Array.from(e.dataTransfer.items);
    const allFilePaths = [];
    
    // 显示处理进度
    showProgress();
    updateProgress(0, '正在扫描文件...');
    
    try {
        for (const item of items) {
            if (item.kind === 'file') {
                const entry = item.webkitGetAsEntry();
                if (entry) {
                    const paths = await processEntry(entry);
                    allFilePaths.push(...paths);
                }
            }
        }
        
        if (allFilePaths.length > 0) {
            addFiles(allFilePaths);
        } else {
            showError('未找到任何HEIC文件');
        }
    } catch (error) {
        showError('处理拖拽文件时出错: ' + error.message);
    } finally {
        hideProgress();
    }
}

// 递归处理文件夹条目
async function processEntry(entry) {
    const filePaths = [];
    
    if (entry.isFile) {
        // 处理单个文件
        const file = await getFileFromEntry(entry);
        const ext = path.extname(file.name).toLowerCase();
        if (ext === '.heic' || ext === '.heif') {
            filePaths.push(file.path);
        }
    } else if (entry.isDirectory) {
        // 递归处理文件夹
        const entries = await readDirectory(entry);
        for (const subEntry of entries) {
            const subPaths = await processEntry(subEntry);
            filePaths.push(...subPaths);
        }
    }
    
    return filePaths;
}

// 从条目获取文件对象
function getFileFromEntry(entry) {
    return new Promise((resolve, reject) => {
        entry.file(resolve, reject);
    });
}

// 读取文件夹内容
function readDirectory(directoryEntry) {
    return new Promise((resolve, reject) => {
        const reader = directoryEntry.createReader();
        const entries = [];
        
        function readEntries() {
            reader.readEntries((results) => {
                if (results.length === 0) {
                    resolve(entries);
                } else {
                    entries.push(...results);
                    readEntries(); // 继续读取剩余条目
                }
            }, reject);
        }
        
        readEntries();
    });
}

// 添加文件到列表
function addFiles(filePaths) {
    filePaths.forEach(filePath => {
        // 检查文件扩展名
        const ext = path.extname(filePath).toLowerCase();
        if (ext === '.heic' || ext === '.heif') {
            if (!selectedFiles.find(f => f.path === filePath)) {
                const stats = fs.statSync(filePath);
                selectedFiles.push({
                    path: filePath,
                    name: path.basename(filePath),
                    size: stats.size
                });
            }
        } else {
            showError(`文件 ${path.basename(filePath)} 不是HEIC格式`);
        }
    });
    
    updateFileList();
    updateControls();
}

// 更新文件列表显示
function updateFileList() {
    if (selectedFiles.length === 0) {
        fileList.style.display = 'none';
        return;
    }
    
    fileList.style.display = 'block';
    fileItems.innerHTML = '';
    
    selectedFiles.forEach((file, index) => {
        const li = document.createElement('li');
        li.className = 'file-item';
        li.innerHTML = `
            <div class="file-icon">📷</div>
            <div class="file-info">
                <div class="file-name">${file.name}</div>
                <div class="file-size">${formatFileSize(file.size)}</div>
            </div>
        `;
        fileItems.appendChild(li);
    });
}

// 更新控制按钮状态
function updateControls() {
    const hasFiles = selectedFiles.length > 0;
    convertBtn.disabled = !hasFiles || isConverting;
    clearBtn.disabled = !hasFiles || isConverting;
}

// 清空文件列表
function clearFiles() {
    selectedFiles = [];
    updateFileList();
    updateControls();
    hideProgress();
    hideResult();
}

// 转换文件
async function convertFiles() {
    if (selectedFiles.length === 0 || isConverting) return;
    
    isConverting = true;
    updateControls();
    showProgress();
    hideResult();
    
    const results = [];
    const convertedFiles = [];
    const totalFiles = selectedFiles.length;
    const shouldCreateZip = createZipCheckbox.checked && totalFiles > 1;
    
    // 转换阶段
    for (let i = 0; i < totalFiles; i++) {
        const file = selectedFiles[i];
        const progress = ((i + 1) / totalFiles) * (shouldCreateZip ? 80 : 100);
        
        updateProgress(progress, `正在转换: ${file.name} (${i + 1}/${totalFiles})`);
        
        try {
            const result = await convertSingleFile(file);
            results.push({ ...result, success: true });
            convertedFiles.push({
                path: result.outputPath,
                name: path.basename(result.outputPath)
            });
        } catch (error) {
            results.push({
                file: file,
                success: false,
                error: error.message
            });
        }
    }
    
    // ZIP打包阶段
    if (shouldCreateZip && convertedFiles.length > 0) {
        try {
            updateProgress(90, '正在创建ZIP文件...');
            
            // 选择ZIP文件保存位置
            const zipPath = await selectZipSavePath();
            if (zipPath) {
                const zipResult = await ipcRenderer.invoke('create-zip', convertedFiles, zipPath);
                if (zipResult.success) {
                    results.push({
                        file: { name: 'ZIP文件' },
                        success: true,
                        message: zipResult.message,
                        outputPath: zipPath,
                        isZip: true
                    });
                }
            }
        } catch (error) {
            results.push({
                file: { name: 'ZIP文件' },
                success: false,
                error: 'ZIP文件创建失败: ' + error.message
            });
        }
    }
    
    updateProgress(100, '转换完成！');
    
    isConverting = false;
    updateControls();
    setTimeout(() => {
        hideProgress();
        showResult(results);
    }, 500);
}

// 选择ZIP文件保存路径
async function selectZipSavePath() {
    try {
        return await ipcRenderer.invoke('select-zip-save-path');
    } catch (error) {
        showError('选择保存路径时出错: ' + error.message);
        return null;
    }
}

// 转换单个文件
async function convertSingleFile(file) {
    try {
        // 读取HEIC文件
        const heicBuffer = fs.readFileSync(file.path);
        
        // 使用heic-convert库转换
        const convert = require('heic-convert');
        const jpgBuffer = await convert({
            buffer: heicBuffer,
            format: 'JPEG',
            quality: 0.9
        });
        
        // 生成输出文件名
        const outputDir = path.dirname(file.path);
        const baseName = path.basename(file.name, path.extname(file.name));
        const outputPath = path.join(outputDir, `${baseName}.jpg`);
        
        // 保存JPG文件
        const saveResult = await ipcRenderer.invoke('save-file', outputPath, jpgBuffer);
        
        if (saveResult.success) {
            return {
                file: file,
                outputPath: outputPath,
                message: '转换成功'
            };
        } else {
            throw new Error(saveResult.error);
        }
    } catch (error) {
        throw new Error(`转换失败: ${error.message}`);
    }
}

// 显示进度
function showProgress() {
    progressSection.style.display = 'block';
    updateProgress(0, '准备转换...');
}

// 更新进度
function updateProgress(percent, text) {
    progressFill.style.width = `${percent}%`;
    progressText.textContent = text;
}

// 隐藏进度
function hideProgress() {
    progressSection.style.display = 'none';
}

// 显示结果
function showResult(results) {
    resultSection.style.display = 'block';
    resultList.innerHTML = '';
    
    results.forEach(result => {
        const div = document.createElement('div');
        div.className = `result-item ${result.success ? 'result-success' : 'result-error'}`;
        
        if (result.success) {
            const icon = result.isZip ? '📦' : '✅';
            const fileName = result.isZip ? 'ZIP压缩包' : result.file.name;
            const message = result.isZip ? result.message : `${result.message} - 保存到: ${path.basename(result.outputPath)}`;
            
            div.innerHTML = `
                <div class="result-icon">${icon}</div>
                <div class="result-info">
                    <div class="result-name">${fileName}</div>
                    <div class="result-message">${message}</div>
                </div>
            `;
        } else {
            div.innerHTML = `
                <div class="result-icon">❌</div>
                <div class="result-info">
                    <div class="result-name">${result.file.name}</div>
                    <div class="result-message">${result.error}</div>
                </div>
            `;
        }
        
        resultList.appendChild(div);
    });
}

// 隐藏结果
function hideResult() {
    resultSection.style.display = 'none';
}

// 显示错误信息
function showError(message) {
    // 简单的错误提示，可以后续改进为更好的UI
    alert(message);
}

// 格式化文件大小
function formatFileSize(bytes) {
    if (bytes === 0) return '0 Bytes';
    
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}
