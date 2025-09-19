const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const path = require('path');
const fs = require('fs');

let mainWindow;

function createWindow() {
  // 创建浏览器窗口
  mainWindow = new BrowserWindow({
    width: 1000,
    height: 800,
    minWidth: 800,
    minHeight: 600,
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false,
      enableRemoteModule: true
    },
    icon: path.join(__dirname, 'mimi.png'),
    title: 'HEIC to JPG Converter',
    autoHideMenuBar: true, // 自动隐藏菜单栏
    frame: true, // 保留窗口边框
    titleBarStyle: 'default' // 使用默认标题栏样式
  });

  // 加载应用的index.html
  mainWindow.loadFile('index.html');

  // 打开开发者工具（开发时使用）
  if (process.argv.includes('--dev')) {
    mainWindow.webContents.openDevTools();
  }
}

// 当Electron完成初始化并准备创建浏览器窗口时调用此方法
app.whenReady().then(createWindow);

// 当所有窗口都关闭时退出应用
app.on('window-all-closed', () => {
  // 在macOS上，应用和菜单栏通常会保持活动状态，直到用户使用Cmd + Q明确退出
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  // 在macOS上，当点击dock图标并且没有其他窗口打开时，通常会在应用中重新创建一个窗口
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});

// 处理文件选择
ipcMain.handle('select-files', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openFile', 'multiSelections'],
    filters: [
      { name: 'HEIC Images', extensions: ['heic', 'heif'] },
      { name: 'All Files', extensions: ['*'] }
    ]
  });

  if (!result.canceled) {
    return result.filePaths;
  }
  return [];
});

// 处理文件夹选择
ipcMain.handle('select-folders', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openDirectory', 'multiSelections']
  });

  if (!result.canceled) {
    return result.filePaths;
  }
  return [];
});

// 处理文件保存
ipcMain.handle('save-file', async (event, filePath, buffer) => {
  try {
    fs.writeFileSync(filePath, buffer);
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

// 处理选择保存目录
ipcMain.handle('select-save-directory', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openDirectory']
  });

  if (!result.canceled) {
    return result.filePaths[0];
  }
  return null;
});

// 处理选择ZIP保存路径
ipcMain.handle('select-zip-save-path', async () => {
  const result = await dialog.showSaveDialog(mainWindow, {
    title: '保存ZIP文件',
    defaultPath: `converted_images_${new Date().toISOString().slice(0, 10)}.zip`,
    filters: [
      { name: 'ZIP文件', extensions: ['zip'] }
    ]
  });

  return result.canceled ? null : result.filePath;
});

// 处理创建ZIP文件 - 使用Node.js内置模块
ipcMain.handle('create-zip', async (event, files, outputPath) => {
  try {
    // 动态导入archiver，如果不存在则使用备用方案
    let archiver;
    try {
      archiver = require('archiver');
    } catch (err) {
      // 如果archiver不可用，返回错误信息
      return {
        success: false,
        error: 'ZIP功能暂时不可用，请直接使用转换后的JPG文件'
      };
    }

    return new Promise((resolve, reject) => {
      try {
        const output = fs.createWriteStream(outputPath);
        const archive = archiver('zip', {
          zlib: { level: 9 }
        });

        output.on('close', () => {
          resolve({
            success: true,
            size: archive.pointer(),
            message: `ZIP文件创建成功，大小: ${(archive.pointer() / 1024 / 1024).toFixed(2)} MB`
          });
        });

        archive.on('error', (err) => {
          reject(err);
        });

        archive.pipe(output);

        // 添加文件到ZIP
        files.forEach(file => {
          if (fs.existsSync(file.path)) {
            archive.file(file.path, { name: file.name });
          }
        });

        archive.finalize();
      } catch (error) {
        reject(error);
      }
    });
  } catch (error) {
    return {
      success: false,
      error: 'ZIP创建失败: ' + error.message
    };
  }
});
