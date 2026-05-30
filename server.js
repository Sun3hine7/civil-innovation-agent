const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");

const root = __dirname;
loadEnvFile(path.join(root, ".env"));

const port = Number(process.env.PORT || 4173);
const provider = (process.env.AI_PROVIDER || "openai").toLowerCase();
const apiKey = process.env.AI_API_KEY || process.env.OPENAI_API_KEY || "";
const model = process.env.AI_MODEL || process.env.OPENAI_MODEL || defaultModel(provider);
const baseUrl = trimTrailingSlash(process.env.AI_BASE_URL || defaultBaseUrl(provider));

const mime = {
  ".html": "text/html;charset=utf-8",
  ".css": "text/css;charset=utf-8",
  ".js": "application/javascript;charset=utf-8",
  ".md": "text/markdown;charset=utf-8"
};

const server = http.createServer(async (req, res) => {
  try {
    if (req.method === "POST" && req.url === "/api/analyze") {
      const body = await readBody(req);
      const payload = JSON.parse(body || "{}");
      const report = await runCivilAgent(payload);
      sendJson(res, report);
      return;
    }

    const safeUrl = req.url === "/" ? "/index.html" : decodeURIComponent(req.url.split("?")[0]);
    const filePath = path.normalize(path.join(root, safeUrl));
    if (!filePath.startsWith(root)) {
      res.writeHead(403);
      res.end("Forbidden");
      return;
    }

    fs.readFile(filePath, (error, data) => {
      if (error) {
        res.writeHead(404);
        res.end("Not found");
        return;
      }
      res.writeHead(200, { "Content-Type": mime[path.extname(filePath)] || "application/octet-stream" });
      res.end(data);
    });
  } catch (error) {
    sendJson(res, { error: error.message }, 500);
  }
});

server.listen(port, () => {
  console.log(`Civil Innovation Agent running at http://localhost:${port}`);
  console.log(`AI provider: ${provider}`);
  console.log(`AI model: ${model}`);
  console.log("Share on LAN: http://<your-ip>:" + port);
});

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return;
  const lines = fs.readFileSync(filePath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const index = trimmed.indexOf("=");
    if (index === -1) continue;
    const key = trimmed.slice(0, index).trim();
    const value = trimmed.slice(index + 1).trim().replace(/^["']|["']$/g, "");
    if (key && process.env[key] === undefined) process.env[key] = value;
  }
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
      if (body.length > 1_000_000) {
        reject(new Error("Request body too large"));
        req.destroy();
      }
    });
    req.on("end", () => resolve(body));
    req.on("error", reject);
  });
}

async function runCivilAgent(payload) {
  if (!apiKey) {
    throw new Error("AI_API_KEY is not configured. 请先在 .env 中配置 AI_API_KEY，再运行 node server.js。");
  }

  if (provider === "openai") {
    return runOpenAIResponses(payload);
  }

  return runChatCompletions(payload);
}

async function runOpenAIResponses(payload) {
  const response = await fetch(`${baseUrl}/responses`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model,
      input: [
        {
          role: "system",
          content: [
            {
              type: "input_text",
              text: civilSystemPrompt()
            }
          ]
        },
        {
          role: "user",
          content: [{ type: "input_text", text: buildPrompt(payload) }]
        }
      ],
      text: {
        format: {
          type: "json_schema",
          name: "civil_innovation_agent_report",
          schema: reportSchema(),
          strict: true
        }
      }
    })
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`OpenAI API failed: ${response.status} ${text}`);
  }

  const data = await response.json();
  const text = data.output_text || data.output?.flatMap((item) => item.content || []).map((item) => item.text).join("") || "{}";
  return { ...JSON.parse(text), mode: `土木工程在线 Agent (${provider}/${model})` };
}

async function runChatCompletions(payload) {
  const response = await fetch(`${baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model,
      messages: [
        {
          role: "system",
          content: `${civilSystemPrompt()}\n\n你必须只输出一个 JSON 对象，字段必须符合用户给出的 schema 说明。不要输出 Markdown 代码块。`
        },
        {
          role: "user",
          content: `${buildPrompt(payload)}\n\nJSON 字段要求：${schemaInstructions()}`
        }
      ],
      temperature: Number(process.env.AI_TEMPERATURE || 0.35),
      response_format: { type: "json_object" }
    })
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`${provider} API failed: ${response.status} ${text}`);
  }

  const data = await response.json();
  const text = data.choices?.[0]?.message?.content || "{}";
  const report = parseJsonObject(text);
  validateReportShape(report);
  return { ...report, mode: `土木工程在线 Agent (${provider}/${model})` };
}

function civilSystemPrompt() {
  return `
你是“土木工程创新点发现 Agent”，服务对象是土木工程论文、发明专利、工程科研立项。
你的任务不是通用头脑风暴，而是用土木工程专业框架发现可验证、可检索、可写权利要求的创新点。

必须优先围绕土木工程内核分析：
- 工程对象：结构构件、桥梁、隧道、道路、边坡、基坑、地基、地下空间、建筑材料、施工过程、运维系统、城市基础设施。
- 作用机理：荷载-结构响应、材料劣化、裂缝扩展、疲劳损伤、渗流-应力耦合、温湿度作用、冻融/腐蚀/碳化、地震/风/火灾/爆炸、多灾种耦合。
- 技术手段：试验方法、监测传感、有限元/离散元/多物理场仿真、BIM/数字孪生、机器学习、可靠度分析、优化设计、施工控制、加固修复、低碳材料。
- 约束边界：规范条文、工程安全系数、施工可操作性、现场噪声、长期耐久性、成本、全寿命周期、尺度效应、模型可解释性。

创新点判定原则：
1. 不把“使用 AI/BIM/传感器/数字孪生”本身当创新点，必须指出具体土木问题、工程机理、技术路径和可量化效果。
2. 不把常规材料替换、普通参数优化、简单系统集成包装成强创新。
3. 每个候选点必须写清“技术问题-技术手段-技术效果”，并说明如何通过试验、仿真、现场监测或工程案例验证。
4. 专利候选必须能抽象成方法/系统/装置/材料/施工工艺的权利要求骨架。
5. 缺少现有技术线索或验证条件时要降分，并明确需要补充的查新和数据。
6. 输出必须严格符合 JSON Schema，不要 Markdown，不要额外解释。
`;
}

function buildPrompt(payload) {
  return `
项目名称：${payload.projectName}
土木方向：${payload.civilBranch}
项目阶段：${payload.projectStage}
项目概述：${payload.projectSummary}
现有方案 / 规范 / 论文专利线索：${payload.priorArt || "未提供"}
可用数据 / 试验 / 仿真条件：${payload.dataCondition || "未提供"}
目标：${payload.goal}
严格程度：${payload.strictness}
启用模块：${JSON.stringify(payload.modules)}

请按以下土木工程 agent 流程执行：
1. 识别土木细分方向，不要泛化为“工程技术”。
2. 拆解工程对象、作用机理、荷载/环境/施工/规范约束、可量化指标。
3. 建立现有技术与规范基线：用户已知线索、常规工程做法、容易重复或显而易见的方向。
4. 生成 6-8 个候选创新点，覆盖不同维度：机理模型、试验方法、监测诊断、施工工艺、材料/结构构造、数字孪生/运维、可靠度/韧性评价、低碳全寿命周期。
5. 每个候选点必须包含技术问题、技术手段、技术效果、验证路径、所需数据、查新风险、权利要求骨架。
6. 每个候选按 novelty、inventiveness、engineeringFeasibility、evidence、claimValue 五项 1-10 分评分。
7. 等级只能是“强候选”“待验证”“弱候选”。高严格模式下，没有工程验证路径或可专利技术特征的候选不得评为强候选。
8. 给出中英文混合查新检索式，包含土木对象、机理词、方法词和 patent / 专利 / 论文检索关键词。
`;
}

function reportSchema() {
  const stringArray = { type: "array", items: { type: "string" } };
  const scoreSchema = {
    type: "object",
    additionalProperties: false,
    properties: {
      novelty: { type: "number" },
      inventiveness: { type: "number" },
      engineeringFeasibility: { type: "number" },
      evidence: { type: "number" },
      claimValue: { type: "number" }
    },
    required: ["novelty", "inventiveness", "engineeringFeasibility", "evidence", "claimValue"]
  };

  return {
    type: "object",
    additionalProperties: false,
    properties: {
      decomposition: {
        type: "object",
        additionalProperties: false,
        properties: {
          civilBranch: { type: "string" },
          technicalElements: stringArray,
          engineeringObjects: stringArray,
          mechanisms: stringArray,
          constraints: stringArray,
          measurableIndicators: stringArray
        },
        required: ["civilBranch", "technicalElements", "engineeringObjects", "mechanisms", "constraints", "measurableIndicators"]
      },
      baseline: {
        type: "object",
        additionalProperties: false,
        properties: {
          known: stringArray,
          conventionalPractice: stringArray,
          codeOrStandardContext: stringArray,
          nonNovelRisks: stringArray
        },
        required: ["known", "conventionalPractice", "codeOrStandardContext", "nonNovelRisks"]
      },
      contradictions: {
        type: "array",
        items: {
          type: "object",
          additionalProperties: false,
          properties: {
            name: { type: "string" },
            description: { type: "string" },
            innovationTrigger: { type: "string" }
          },
          required: ["name", "description", "innovationTrigger"]
        }
      },
      ideas: {
        type: "array",
        items: {
          type: "object",
          additionalProperties: false,
          properties: {
            civilBranch: { type: "string" },
            dimension: { type: "string" },
            title: { type: "string" },
            problem: { type: "string" },
            method: { type: "string" },
            effect: { type: "string" },
            validationPlan: { type: "string" },
            requiredData: { type: "string" },
            claimDraft: { type: "string" },
            risk: { type: "string" },
            scores: scoreSchema,
            grade: { type: "string", enum: ["强候选", "待验证", "弱候选"] }
          },
          required: [
            "civilBranch",
            "dimension",
            "title",
            "problem",
            "method",
            "effect",
            "validationPlan",
            "requiredData",
            "claimDraft",
            "risk",
            "scores",
            "grade"
          ]
        }
      },
      searchPlan: stringArray,
      nextSteps: stringArray
    },
    required: ["decomposition", "baseline", "contradictions", "ideas", "searchPlan", "nextSteps"]
  };
}

function schemaInstructions() {
  return `
根对象字段：
- decomposition: { civilBranch, technicalElements[], engineeringObjects[], mechanisms[], constraints[], measurableIndicators[] }
- baseline: { known[], conventionalPractice[], codeOrStandardContext[], nonNovelRisks[] }
- contradictions[]: 每项 { name, description, innovationTrigger }
- ideas[]: 6-8 项，每项 { civilBranch, dimension, title, problem, method, effect, validationPlan, requiredData, claimDraft, risk, scores, grade }
- scores: { novelty, inventiveness, engineeringFeasibility, evidence, claimValue }，每项 1-10 数字
- grade: 只能是 强候选、待验证、弱候选
- searchPlan[]: 中英文混合查新检索式
- nextSteps[]: 下一步查新、试验、仿真、专利撰写动作
`;
}

function parseJsonObject(text) {
  const cleaned = text
    .trim()
    .replace(/^```(?:json)?/i, "")
    .replace(/```$/i, "")
    .trim();

  try {
    return JSON.parse(cleaned);
  } catch (error) {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start >= 0 && end > start) {
      return JSON.parse(cleaned.slice(start, end + 1));
    }
    throw error;
  }
}

function validateReportShape(report) {
  const required = ["decomposition", "baseline", "contradictions", "ideas", "searchPlan", "nextSteps"];
  for (const key of required) {
    if (!(key in report)) throw new Error(`模型输出缺少字段：${key}`);
  }
  if (!Array.isArray(report.ideas) || report.ideas.length === 0) {
    throw new Error("模型输出没有候选创新点。");
  }
}

function defaultBaseUrl(name) {
  if (name === "siliconflow") return "https://api.siliconflow.cn/v1";
  if (name === "openai-compatible") return "https://api.openai.com/v1";
  return "https://api.openai.com/v1";
}

function defaultModel(name) {
  if (name === "siliconflow") return "Qwen/Qwen3-235B-A22B-Instruct-2507";
  return "gpt-4.1";
}

function trimTrailingSlash(value) {
  return String(value || "").replace(/\/+$/, "");
}

function sendJson(res, data, status = 200) {
  res.writeHead(status, { "Content-Type": "application/json;charset=utf-8" });
  res.end(JSON.stringify(data));
}
