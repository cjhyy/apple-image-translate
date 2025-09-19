#!/bin/bash

echo "正在安装HEIC to JPG Converter..."
echo

# 检查Node.js是否已安装
if ! command -v node &> /dev/null; then
    echo "错误: 未找到Node.js，请先安装Node.js"
    echo "下载地址: https://nodejs.org/"
    exit 1
fi

echo "Node.js已安装，版本:"
node --version

echo
echo "安装项目依赖..."
npm install

if [ $? -ne 0 ]; then
    echo "错误: 依赖安装失败"
    exit 1
fi

echo
echo "安装完成！"
echo
echo "运行应用程序:"
echo "  npm start"
echo
echo "开发模式:"
echo "  npm run dev"
echo
