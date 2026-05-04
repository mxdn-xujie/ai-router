# AI Router - 智能模型中转站

一个功能强大的 AI 模型路由中转服务，支持多上游提供商接入、智能路由、聚合模型和延迟监控。

## 功能特性

### 🔌 多提供商接入
- 支持 100+ 模型提供商模板（OpenAI、DeepSeek、智谱AI、NVIDIA、OpenRouter、Anthropic、Google 等）
- 自定义提供商配置（Base URL、端点、认证方式）
- 提供商搜索自动补全，输入关键词即可快速匹配
- 单独模型模式，适用于只提供一个模型的提供商

### 📦 模型库管理
- 一键扫描提供商的所有模型
- 自动检测模型能力（图片识别、工具调用、推理）
- 模型查重与合并，跨提供商同名模型自动合并能力标签
- 按延迟排序，不可用模型自动隐藏
- 模型搜索与筛选（按提供商、能力）

### ⚡ 聚合模型
- 创建聚合模型，将多个上游模型组合为一个入口
- **能力优先路由**：根据请求内容自动识别所需能力（图片识别/工具调用/推理），优先选择具备该能力的模型
- 副策略支持：最快响应优先、轮询、随机
- 自动故障转移，模型调用失败时自动切换

### 📊 调用统计
- 总调用次数、成功率、平均响应时间、失败次数
- Token 使用统计（总 Token、Prompt Token、Completion Token）
- 系统运行时间监控
- 上游模型和聚合模型分开统计

### 🧪 API 测试
- 内置 API 测试工具
- 支持流式和非流式输出
- 自动按延迟排序可用模型

### ⏱️ 延迟监控
- 自动批量延迟扫描（30个/批，批间60秒间隔）
- 延迟状态可视化（快/中/慢/超时/错误）
- 单模型提供商首次添加时自动延迟检测
- 可跳过指定提供商的延迟扫描

### 🔗 下游 API
- 兼容 OpenAI API 格式
- 支持 `/v1/chat/completions` 和 `/v1/models` 端点
- 可直接对接任何支持 OpenAI 格式的客户端应用

## 快速开始

### 方式一：Docker Compose（推荐）

```bash
# 克隆仓库
git clone https://github.com/YOUR_USERNAME/ai-router.git
cd ai-router

# 启动服务
docker-compose up -d

# 访问管理界面
# http://localhost:3000
```

### 方式二：手动部署

```bash
# 克隆仓库
git clone https://github.com/YOUR_USERNAME/ai-router.git
cd ai-router

# 安装依赖
npm install

# 启动服务
npm start

# 访问管理界面
# http://localhost:3000
```

## 使用方法

### 1. 添加上游提供商

进入「上游API管理」页面，点击「添加提供商」：
- 搜索并选择提供商类型（输入关键词自动匹配）
- 填写 API 密钥
- 如果是单独模型，勾选「仅提供单独模型」并输入模型 ID，可手动设置模型能力

### 2. 扫描模型

对于非单独模型的提供商，点击「🔍 搜索模型」按钮，系统会自动扫描该提供商的所有可用模型。

### 3. 创建聚合模型

进入「聚合模型」页面，点击「创建聚合模型」：
- 设置名称和描述
- 选择副策略（主策略为按能力匹配）
- 选择上游模型
- 设置能力标签

### 4. 调用 API

将下游 API 端点配置到你的客户端应用中：

```
端点: http://your-server:3000/v1/chat/completions
```

请求格式与 OpenAI API 完全兼容：

```json
{
  "model": "your-aggregated-model-name",
  "messages": [{"role": "user", "content": "Hello!"}],
  "stream": false
}
```

## 项目结构

```
ai-router/
├── app.js                    # 主入口
├── config/
│   ├── templates.js          # 提供商模板配置
│   └── system.js             # 系统全局常量
├── data-layer/
│   └── store.js              # 数据存储与持久化
├── services/
│   ├── latency.js            # 延迟扫描服务
│   └── proxy.js              # 模型调用与智能路由
├── routes/
│   ├── providers.js          # 提供商路由
│   ├── models.js             # 模型路由
│   ├── aggregated.js         # 聚合模型路由
│   ├── stats.js              # 统计路由
│   └── chat.js               # 下游 API 路由
├── public/
│   ├── index.html            # 主页面
│   ├── css/
│   │   └── style.css         # 样式
│   └── js/
│       ├── common.js         # 公共工具
│       ├── autocomplete.js   # 搜索自动补全
│       ├── providers.js      # 提供商页面
│       ├── models.js         # 模型库页面
│       ├── aggregated.js     # 聚合模型页面
│       ├── stats.js          # 统计页面
│       ├── test.js           # API 测试页面
│       └── app.js            # 应用入口
├── data/                     # 数据持久化目录
├── Dockerfile
├── docker-compose.yml
└── package.json
```

## 环境变量

| 变量 | 默认值 | 说明 |
|------|--------|------|
| `PORT` | `3000` | 服务端口 |
| `NODE_ENV` | - | 运行环境 |

## 技术栈

- **后端**: Node.js + Express
- **前端**: 原生 HTML/CSS/JavaScript
- **数据持久化**: JSON 文件存储
- **部署**: Docker / Docker Compose

## License

MIT
