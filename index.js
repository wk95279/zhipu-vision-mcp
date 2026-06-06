import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

const API_KEY = process.env.ZHIPU_API_KEY;
if (!API_KEY) {
  console.error("Error: ZHIPU_API_KEY environment variable is required");
  process.exit(1);
}

const API_URL = "https://open.bigmodel.cn/api/paas/v4/chat/completions";

const server = new McpServer({
  name: "zhipu-vision",
  version: "1.0.0",
});

// Tool: recognize_image
server.tool(
  "recognize_image",
  "使用智谱 GLM-4V-Flash 模型识别和理解图片内容",
  {
    image_url: z
      .string()
      .optional()
      .describe("图片的 URL 地址（与 image_base64 二选一）"),
    image_base64: z
      .string()
      .optional()
      .describe("图片的 Base64 编码（与 image_url 二选一）"),
    prompt: z
      .string()
      .optional()
      .describe('对图片的识别提示词，默认为 "请描述这张图片的内容"'),
    model: z
      .string()
      .optional()
      .describe('使用的模型名称，默认为 "glm-4v-flash"'),
  },
  async ({ image_url, image_base64, prompt, model }) => {
    // Validate: at least one image source
    if (!image_url && !image_base64) {
      return {
        content: [
          {
            type: "text",
            text: "错误：必须提供 image_url 或 image_base64 其中之一",
          },
        ],
        isError: true,
      };
    }

    // Build image part
    const imagePart = image_url
      ? { type: "image_url", image_url: { url: image_url } }
      : {
          type: "image_url",
          image_url: { url: `data:image/png;base64,${image_base64}` },
        };

    const textPart = {
      type: "text",
      text: prompt || "请描述这张图片的内容",
    };

    const body = {
      model: model || "glm-4v-flash",
      messages: [
        {
          role: "user",
          content: [imagePart, textPart],
        },
      ],
    };

    try {
      const response = await fetch(API_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${API_KEY}`,
        },
        body: JSON.stringify(body),
      });

      if (!response.ok) {
        const errText = await response.text();
        return {
          content: [
            {
              type: "text",
              text: `API 请求失败 (${response.status}): ${errText}`,
            },
          ],
          isError: true,
        };
      }

      const data = await response.json();
      const result =
        data.choices?.[0]?.message?.content || "未获取到识别结果";

      return {
        content: [
          {
            type: "text",
            text: result,
          },
        ],
      };
    } catch (err) {
      return {
        content: [
          {
            type: "text",
            text: `请求异常: ${err.message}`,
          },
        ],
        isError: true,
      };
    }
  }
);

// Tool: batch_recognize
server.tool(
  "batch_recognize",
  "批量识别多张图片（最多5张）",
  {
    images: z
      .array(z.string())
      .min(1)
      .max(5)
      .describe("图片 URL 或 Base64 编码的数组（最多5张）"),
    prompt: z
      .string()
      .optional()
      .describe("对所有图片的统一识别提示词"),
    model: z.string().optional().describe("使用的模型名称"),
  },
  async ({ images, prompt, model }) => {
    const results = [];

    for (let i = 0; i < images.length; i++) {
      const img = images[i];
      const isBase64 = !img.startsWith("http");
      const imagePart = isBase64
        ? { type: "image_url", image_url: { url: `data:image/png;base64,${img}` } }
        : { type: "image_url", image_url: { url: img } };

      const textPart = {
        type: "text",
        text: prompt || "请描述这张图片的内容",
      };

      try {
        const response = await fetch(API_URL, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${API_KEY}`,
          },
          body: JSON.stringify({
            model: model || "glm-4v-flash",
            messages: [{ role: "user", content: [imagePart, textPart] }],
          }),
        });

        if (!response.ok) {
          const errText = await response.text();
          results.push(`图片 ${i + 1}: 请求失败 (${response.status}) - ${errText}`);
        } else {
          const data = await response.json();
          const desc = data.choices?.[0]?.message?.content || "未获取到结果";
          results.push(`图片 ${i + 1}:\n${desc}`);
        }
      } catch (err) {
        results.push(`图片 ${i + 1}: 异常 - ${err.message}`);
      }
    }

    return {
      content: [
        {
          type: "text",
          text: results.join("\n\n---\n\n"),
        },
      ],
    };
  }
);

// Start server
const transport = new StdioServerTransport();
await server.connect(transport);
