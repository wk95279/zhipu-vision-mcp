# zhipu-vision-mcp

智谱 GLM-4V-Flash 图片识别 MCP Server，为 Claude Code 提供视觉理解能力。

## 功能

- **recognize_image** — 单张图片识别（支持 URL 和 Base64）
- **batch_recognize** — 批量识别多张图片（最多5张）

## 安装

```bash
npm install
```

## 配置

在 Claude Code 的 MCP 配置文件（`~/.claude/.mcp.json`）中添加：

```json
{
  "mcpServers": {
    "zhipu-vision": {
      "command": "node",
      "args": ["/path/to/zhipu-vision/index.js"],
      "env": {
        "ZHIPU_API_KEY": "your_api_key_here"
      }
    }
  }
}
```

API Key 从 [智谱开放平台](https://open.bigmodel.cn) 获取。

## 使用

重启 Claude Code 后，直接对话即可自动调用：

> "帮我识别这张图片 https://example.com/photo.jpg"

## 模型

默认使用 `glm-4v-flash`（免费），也可在调用时指定 `glm-4v-plus` 等其他模型。
