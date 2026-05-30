const form = document.querySelector("#agentForm");
const results = document.querySelector("#results");
const resultTitle = document.querySelector("#resultTitle");
const modeBadge = document.querySelector("#modeBadge");
const countBadge = document.querySelector("#countBadge");
const qualityBadge = document.querySelector("#qualityBadge");
const pipeline = document.querySelector("#pipeline");
const copyBtn = document.querySelector("#copyBtn");
const downloadBtn = document.querySelector("#downloadBtn");
const sampleBtn = document.querySelector("#sampleBtn");

let latestMarkdown = "";

const sample = {
  name: "面向既有桥梁疲劳损伤的多源监测与剩余寿命评估",
  summary:
    "项目面向服役 20 年以上的钢-混组合梁桥，针对车辆荷载随机性强、疲劳裂纹早期不易识别、现场传感器噪声大、传统 S-N 曲线难以反映真实服役状态等问题，拟结合应变、加速度、温度和巡检图像数据，建立桥梁构件疲劳损伤识别与剩余寿命动态评估方法。",
  prior:
    "常规方案包括定期人工巡检、单点应变阈值报警、基于规范荷载谱的疲劳验算、有限元模型校准。已知不足是早期损伤敏感性低、多源数据融合弱、寿命评估难以随服役状态动态更新。",
  data:
    "已有连续 6 个月应变和加速度监测数据，部分裂纹巡检照片，初始有限元模型，车辆通行统计。"
};

sampleBtn.addEventListener("click", () => {
  document.querySelector("#projectName").value = sample.name;
  document.querySelector("#projectSummary").value = sample.summary;
  document.querySelector("#priorArt").value = sample.prior;
  document.querySelector("#dataCondition").value = sample.data;
  document.querySelector("#civilBranch").value = "桥梁与隧道工程";
  document.querySelector("#projectStage").value = "已有实验/仿真数据";
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const payload = readPayload();
  if (!payload.projectName || !payload.projectSummary) return;

  setLoading(payload.projectName);

  if (location.protocol === "file:") {
    showError("当前是 file:// 静态预览，不能调用在线 Agent。请在终端运行 node server.js，然后打开 http://localhost:4173。");
    return;
  }

  try {
    const response = await fetch("/api/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || `HTTP ${response.status}`);
    renderReport(payload, data, data.mode || "土木工程在线 Agent");
  } catch (error) {
    showError(`在线 Agent 运行失败：${error.message}`);
  }
});

copyBtn.addEventListener("click", async () => {
  if (!latestMarkdown) return;
  await navigator.clipboard.writeText(latestMarkdown);
  copyBtn.textContent = "已复制";
  setTimeout(() => (copyBtn.textContent = "复制"), 1200);
});

downloadBtn.addEventListener("click", () => {
  if (!latestMarkdown) return;
  const blob = new Blob([latestMarkdown], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "civil-innovation-agent-report.md";
  link.click();
  URL.revokeObjectURL(url);
});

function readPayload() {
  return {
    projectName: document.querySelector("#projectName").value.trim(),
    projectSummary: document.querySelector("#projectSummary").value.trim(),
    priorArt: document.querySelector("#priorArt").value.trim(),
    civilBranch: document.querySelector("#civilBranch").value,
    projectStage: document.querySelector("#projectStage").value,
    dataCondition: document.querySelector("#dataCondition").value.trim(),
    goal: document.querySelector("#goal").value,
    strictness: document.querySelector("#strictness").value,
    modules: {
      contradiction: document.querySelector("#useContradiction").checked,
      claimScoring: document.querySelector("#useClaimScoring").checked,
      evidencePlan: document.querySelector("#useEvidencePlan").checked,
      searchPlan: document.querySelector("#useSearchPlan").checked
    }
  };
}

function setLoading(name) {
  resultTitle.textContent = `正在运行：${name}`;
  modeBadge.textContent = "在线分析中";
  countBadge.textContent = "分析中";
  qualityBadge.textContent = "评分中";
  setPipelineActive("decompose");
  results.className = "results";
  results.innerHTML = `<div class="empty-state"><h3>土木工程 Agent 正在分阶段分析...</h3><p>正在拆解工程对象、力学机理、规范约束、试验/仿真条件与可专利化技术特征。</p></div>`;
}

function showError(message) {
  resultTitle.textContent = "无法运行在线 Agent";
  modeBadge.textContent = "需要后端";
  countBadge.textContent = "0 个候选";
  qualityBadge.textContent = "未运行";
  latestMarkdown = "";
  results.className = "results";
  results.innerHTML = `
    <div class="empty-state">
      <h3>需要启动在线后端</h3>
      <p>${escapeHtml(message)}</p>
      <p>运行方式：在项目目录执行 <strong>node server.js</strong>，并确保已配置 <strong>OPENAI_API_KEY</strong>。</p>
    </div>
  `;
}

function renderReport(payload, data, mode) {
  setPipelineActive("plan");
  const ideas = data.ideas || [];
  resultTitle.textContent = payload.projectName;
  modeBadge.textContent = mode;
  countBadge.textContent = `${ideas.length} 个候选`;
  qualityBadge.textContent = qualityLabel(ideas);
  latestMarkdown = toMarkdown(payload, data, mode);
  results.className = "results";
  results.innerHTML = [
    renderDecomposition(data.decomposition),
    renderBaseline(data.baseline),
    renderContradictions(data.contradictions),
    ...ideas.map(renderIdea),
    renderSearchPlan(data.searchPlan),
    renderNextSteps(data.nextSteps)
  ].join("");
}

function renderDecomposition(decomposition = {}) {
  return `
    <section class="section-card">
      <h3>土木工程要素拆解</h3>
      <p class="mini">Agent 先把项目拆成工程对象、作用机理、约束边界和可验证指标。</p>
      <div class="token-row">${(decomposition.technicalElements || []).map((item) => `<span class="token">${escapeHtml(item)}</span>`).join("")}</div>
      <div class="detail-grid">
        <div class="detail"><strong>土木方向</strong><p>${escapeHtml(decomposition.civilBranch || "未识别")}</p></div>
        <div class="detail"><strong>工程对象</strong><p>${escapeHtml((decomposition.engineeringObjects || []).join("；"))}</p></div>
        <div class="detail"><strong>机理 / 约束</strong><p>${escapeHtml((decomposition.mechanisms || []).join("；"))}</p></div>
      </div>
    </section>
  `;
}

function renderBaseline(baseline = {}) {
  return `
    <section class="section-card">
      <h3>现有技术与规范基线</h3>
      <div class="detail-grid">
        <div class="detail"><strong>用户已知线索</strong><p>${escapeHtml((baseline.known || []).join("；") || "未提供")}</p></div>
        <div class="detail"><strong>常规工程做法</strong><p>${escapeHtml((baseline.conventionalPractice || []).join("；"))}</p></div>
        <div class="detail"><strong>容易重复的方向</strong><p>${escapeHtml((baseline.nonNovelRisks || []).join("；"))}</p></div>
      </div>
    </section>
  `;
}

function renderContradictions(contradictions = []) {
  return `
    <section class="section-card">
      <h3>土木工程技术矛盾</h3>
      <div class="detail-grid">
        ${contradictions.map((item) => `
          <div class="detail">
            <strong>${escapeHtml(item.name)}</strong>
            <p>${escapeHtml(item.description)} ${escapeHtml(item.innovationTrigger)}</p>
          </div>
        `).join("")}
      </div>
    </section>
  `;
}

function renderIdea(item, index) {
  const gradeClass = item.grade === "强候选" ? "strong" : item.grade === "待验证" ? "watch" : "weak";
  return `
    <article class="idea-card">
      <div class="idea-head">
        <div>
          <h3>${index + 1}. ${escapeHtml(item.title)}</h3>
          <p class="meta">${escapeHtml(item.civilBranch)} / ${escapeHtml(item.dimension)}</p>
        </div>
        <span class="badge ${gradeClass}">${escapeHtml(item.grade)}</span>
      </div>
      <div class="detail-grid">
        <div class="detail"><strong>技术问题</strong><p>${escapeHtml(item.problem)}</p></div>
        <div class="detail"><strong>技术手段</strong><p>${escapeHtml(item.method)}</p></div>
        <div class="detail"><strong>技术效果</strong><p>${escapeHtml(item.effect)}</p></div>
      </div>
      <div class="matrix">
        <div class="cell"><strong>新颖性</strong><span>${item.scores?.novelty ?? "-"}/10</span></div>
        <div class="cell"><strong>创造性</strong><span>${item.scores?.inventiveness ?? "-"}/10</span></div>
        <div class="cell"><strong>工程可实施</strong><span>${item.scores?.engineeringFeasibility ?? "-"}/10</span></div>
        <div class="cell"><strong>验证充分性</strong><span>${item.scores?.evidence ?? "-"}/10</span></div>
        <div class="cell"><strong>权利要求价值</strong><span>${item.scores?.claimValue ?? "-"}/10</span></div>
      </div>
      <div class="detail-grid">
        <div class="detail"><strong>验证路径</strong><p>${escapeHtml(item.validationPlan)}</p></div>
        <div class="detail"><strong>查新风险</strong><p>${escapeHtml(item.risk)}</p></div>
        <div class="detail"><strong>所需数据</strong><p>${escapeHtml(item.requiredData)}</p></div>
      </div>
      <p class="claim"><strong>权利要求骨架：</strong>${escapeHtml(item.claimDraft)}</p>
    </article>
  `;
}

function renderSearchPlan(searchPlan = []) {
  return `
    <section class="section-card">
      <h3>土木查新检索式</h3>
      <div class="token-row">${searchPlan.map((item) => `<span class="token">${escapeHtml(item)}</span>`).join("")}</div>
    </section>
  `;
}

function renderNextSteps(nextSteps = []) {
  return `
    <section class="section-card">
      <h3>下一步行动</h3>
      <div class="detail-grid">
        ${nextSteps.map((item) => `<div class="detail"><p>${escapeHtml(item)}</p></div>`).join("")}
      </div>
    </section>
  `;
}

function qualityLabel(ideas) {
  const strong = ideas.filter((item) => item.grade === "强候选").length;
  if (strong >= 3) return "可优先推进";
  if (strong >= 1) return "需补查新";
  return "需补信息";
}

function setPipelineActive(step) {
  pipeline.querySelectorAll("li").forEach((item) => {
    const current = item.dataset.step;
    const order = ["decompose", "baseline", "ideate", "score", "plan"];
    item.classList.toggle("active", order.indexOf(current) <= order.indexOf(step));
  });
}

function toMarkdown(payload, data, mode) {
  const lines = [
    `# ${payload.projectName}土木工程创新点 Agent 报告`,
    "",
    `- 模式：${mode}`,
    `- 土木方向：${payload.civilBranch}`,
    `- 项目阶段：${payload.projectStage}`,
    `- 目标：${payload.goal}`,
    "",
    "## 候选创新点"
  ];

  (data.ideas || []).forEach((item, index) => {
    lines.push(
      "",
      `### ${index + 1}. ${item.title}`,
      `- 等级：${item.grade}`,
      `- 技术问题：${item.problem}`,
      `- 技术手段：${item.method}`,
      `- 技术效果：${item.effect}`,
      `- 评分：新颖性 ${item.scores?.novelty}/10，创造性 ${item.scores?.inventiveness}/10，工程可实施 ${item.scores?.engineeringFeasibility}/10，验证充分性 ${item.scores?.evidence}/10，权利要求价值 ${item.scores?.claimValue}/10`,
      `- 验证路径：${item.validationPlan}`,
      `- 查新风险：${item.risk}`,
      `- 所需数据：${item.requiredData}`,
      `- 权利要求骨架：${item.claimDraft}`
    );
  });

  lines.push("", "## 查新检索式", ...(data.searchPlan || []).map((item) => `- ${item}`));
  lines.push("", "## 下一步", ...(data.nextSteps || []).map((item) => `- ${item}`));
  return lines.join("\n");
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}
