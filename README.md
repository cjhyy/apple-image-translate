# HEIC to JPG Converter

一个使用Electron构建的桌面应用程序，用于将苹果手机HEIC照片转换为JPG格式。

## 功能特点

- 🖼️ 支持HEIC和HEIF格式文件
- 📁 支持批量转换多个文件
- 🎨 现代化的用户界面
- 📱 拖拽上传支持
- 📊 实时转换进度显示
- 💾 自动保存到原文件目录

## 安装和运行

### 1. 安装依赖

```bash
npm install
```

### 2. 运行应用

```bash
npm start
```

### 3. 开发模式

```bash
npm run dev
```

## 使用方法

1. **选择文件**：点击"选择文件"按钮或直接拖拽HEIC文件到上传区域
2. **查看文件列表**：确认要转换的文件
3. **开始转换**：点击"开始转换"按钮
4. **查看结果**：转换完成后查看结果列表

## 技术栈

- **Electron**: 跨平台桌面应用框架
- **heic-convert**: HEIC格式转换库
- **HTML/CSS/JavaScript**: 前端界面

## 项目结构

```
├── main.js          # Electron主进程
├── index.html       # 应用界面
├── styles.css       # 样式文件
├── renderer.js      # 渲染进程逻辑
├── package.json     # 项目配置
└── README.md        # 说明文档
```

## 构建发布

```bash
npm run build
```

构建完成后，可执行文件将在 `dist` 目录中。

## 注意事项

- 确保选择的文件是HEIC或HEIF格式
- 转换后的JPG文件将保存在原文件相同的目录中
- 转换质量设置为90%，平衡文件大小和图片质量

## 系统要求

- Windows 10/11
- macOS 10.14+
- Linux (Ubuntu 18.04+)

## 许可证

MIT License
