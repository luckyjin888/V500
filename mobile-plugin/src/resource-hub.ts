import { App, Modal, Notice } from "obsidian";
import resourceData from "../../shared/resource-catalog.json";
import pluginData from "../../shared/plugin-catalog.json";

type ResourceType =
  | "all"
  | "plugin"
  | "knowledge-base"
  | "open-source-project"
  | "ai-model-service"
  | "software-tool"
  | "workflow-agent"
  | "dataset"
  | "template-resource";

interface ResourceRecord {
  id: string;
  name: string;
  type: Exclude<ResourceType, "all">;
  summary: string;
  official_url: string;
  source_url: string;
  industries: string[];
  tasks: string[];
  editorial_rank?: number;
  rank_reason: string;
  license: string;
  license_url: string | null;
  pricing: string;
  maintenance_status: string;
  catalogued_at: string;
  last_verified: string | null;
  evidence_status: string;
}

interface ResourceCatalog {
  catalog_version: number;
  generated_at: string;
  disclaimer: string;
  resources: ResourceRecord[];
}

interface PluginCatalogEntry {
  id: string;
  name: string;
  upstream_url: string | null;
  risk_level: string;
  risk_notes: string[];
  platforms: Record<string, { status: string; evidence: string }>;
  capabilities?: string[];
  recommended_role?: string;
}

interface PluginCatalog {
  plugins: PluginCatalogEntry[];
}

export interface ResourceHubState {
  favorites: string[];
  status: Record<string, "want-to-try" | "using" | "retired">;
  ratings: Record<string, number>;
  notes: Record<string, string>;
}

const catalog = resourceData as ResourceCatalog;
const plugins = (pluginData as PluginCatalog).plugins;

const labels: Record<ResourceType, string> = {
  all: "综合精选",
  plugin: "插件",
  "knowledge-base": "知识库",
  "open-source-project": "开源项目",
  "ai-model-service": "AI 模型与服务",
  "software-tool": "软件工具",
  "workflow-agent": "工作流与智能体",
  dataset: "数据集",
  "template-resource": "模板与资源包",
};

const resourceRecords: ResourceRecord[] = [
  ...catalog.resources,
  ...plugins.map((plugin): ResourceRecord => ({
    id: `plugin-${plugin.id}`,
    name: plugin.name,
    type: "plugin",
    summary: plugin.recommended_role || "Obsidian 社区插件；请查看平台兼容性证据与风险说明。",
    official_url: plugin.upstream_url || "",
    source_url: plugin.upstream_url || "",
    industries: ["知识管理"],
    tasks: plugin.capabilities || [],
    rank_reason: "来自 V500 现有插件目录；不是用户评分或跨类型排名。",
    license: "unknown",
    license_url: null,
    pricing: "unknown",
    maintenance_status: "unknown",
    catalogued_at: "2026-12-07",
    last_verified: null,
    evidence_status: `插件风险等级：${plugin.risk_level}。平台兼容性必须以目录证据为准。`,
  })),
];

function safeHttpsUrl(value: string): string | null {
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
}

function normalizeState(value: Partial<ResourceHubState> | null | undefined): ResourceHubState {
  return {
    favorites: Array.isArray(value?.favorites) ? value.favorites.filter((item): item is string => typeof item === "string") : [],
    status: value?.status && typeof value.status === "object" ? value.status : {},
    ratings: value?.ratings && typeof value.ratings === "object" ? value.ratings : {},
    notes: value?.notes && typeof value.notes === "object" ? value.notes : {},
  };
}

export class ResourceHubModal extends Modal {
  private readonly state: ResourceHubState;
  private readonly saveState: (state: ResourceHubState) => Promise<void>;
  private selectedType: ResourceType = "all";
  private selectedIndustry = "all";
  private showFavorites = false;
  private query = "";
  private compareIds: string[] = [];
  private showComparison = false;

  constructor(
    app: App,
    state: Partial<ResourceHubState> | null | undefined,
    saveState: (state: ResourceHubState) => Promise<void>,
  ) {
    super(app);
    this.state = normalizeState(state);
    this.saveState = saveState;
    this.modalEl.addClass("v500-resource-hub-modal");
  }

  onOpen(): void {
    this.render();
  }

  private async persist(): Promise<void> {
    try {
      await this.saveState(this.state);
    } catch (error) {
      const message = error instanceof Error ? error.message : "保存失败";
      new Notice(`V500 个人资源库保存失败：${message}`);
    }
  }

  private render(): void {
    const { contentEl } = this;
    contentEl.empty();
    contentEl.createEl("h2", { text: "V500 全生态资源中心" });
    const compareButton = contentEl.createEl("button", {
      text: `对比已选资源（${this.compareIds.length}）`,
    });
    compareButton.addEventListener("click", () => {
      this.showComparison = !this.showComparison;
      this.render();
    });
    if (this.showComparison) {
      this.renderComparison();
      return;
    }
    contentEl.createEl("p", {
      text: "发现插件、知识库、开源项目、AI 模型、软件工具、工作流、数据集与模板。",
      cls: "setting-item-description",
    });

    const notice = contentEl.createDiv({ cls: "v500-resource-hub-notice" });
    notice.createEl("strong", { text: "排行榜说明" });
    notice.createEl("p", {
      text: catalog.disclaimer,
      cls: "setting-item-description",
    });

    const search = contentEl.createEl("input", {
      type: "search",
      placeholder: "搜索名称、用途、行业或任务",
      attr: { "aria-label": "搜索 V500 资源" },
    });
    search.value = this.query;
    search.addEventListener("input", () => {
      this.query = search.value;
      this.renderResults();
    });

    const nav = contentEl.createDiv({ cls: "v500-resource-hub-nav" });
    (Object.keys(labels) as ResourceType[]).forEach((type) => {
      const button = nav.createEl("button", { text: labels[type] });
      button.addClass(type === this.selectedType ? "v500-resource-filter-active" : "v500-resource-filter");
      button.setAttribute("aria-pressed", String(type === this.selectedType));
      button.addEventListener("click", () => {
        this.selectedType = type;
        this.render();
      });
    });

    const industryFilter = contentEl.createDiv({ cls: "v500-resource-industry-filter" });
    industryFilter.createEl("label", { text: "行业筛选：" });
    const industrySelect = industryFilter.createEl("select", { attr: { "aria-label": "按行业筛选资源" } });
    industrySelect.createEl("option", { value: "all", text: "全部行业" });
    const industries = [...new Set(resourceRecords.flatMap((item) => item.industries))].sort((a, b) => a.localeCompare(b));
    for (const industry of industries) {
      industrySelect.createEl("option", { value: industry, text: industry });
    }
    industrySelect.value = this.selectedIndustry;
    industrySelect.addEventListener("change", () => {
      this.selectedIndustry = industrySelect.value;
      this.render();
    });

    const libraryButton = contentEl.createEl("button", {
      text: this.showFavorites ? "返回全部资源" : `我的资源库（${this.state.favorites.length}）`,
    });
    libraryButton.addEventListener("click", () => {
      this.showFavorites = !this.showFavorites;
      this.render();
    });

    const heading = this.showFavorites
      ? "我的资源库"
      : this.selectedIndustry === "all"
      ? (this.selectedType === "all" ? "全站综合精选" : `${labels[this.selectedType]}目录`)
      : `${this.selectedIndustry} · 行业精选`;
    contentEl.createEl("h3", { text: heading });
    contentEl.createEl("p", {
      text: "资源序位是首期人工整理的目录展示顺序，不是实时热度、用户口碑或独立评测分数。未知信息会明确标记。",
      cls: "setting-item-description",
    });
    contentEl.createDiv({ cls: "v500-resource-hub-results", attr: { "data-v500-results": "true" } });
    this.renderResults();
  }

  private renderComparison(): void {
    const { contentEl } = this;
    contentEl.createEl("p", { text: "最多选择 4 项资源进行基础资料横向比较。缺失或未核验的数据不会推测补齐。", cls: "setting-item-description" });
    const back = contentEl.createEl("button", { text: "返回资源目录" });
    back.addEventListener("click", () => {
      this.showComparison = false;
      this.render();
    });
    const selected = resourceRecords.filter((item) => this.compareIds.includes(item.id));
    if (selected.length === 0) {
      contentEl.createEl("p", { text: "还没有选择要比较的资源。" });
      return;
    }
    const table = contentEl.createEl("table", { cls: "v500-resource-compare-table" });
    const header = table.createEl("tr");
    header.createEl("th", { text: "比较项目" });
    for (const item of selected) header.createEl("th", { text: item.name });
    const rows: Array<{ label: string; value: (item: ResourceRecord) => string }> = [
      { label: "类型", value: (item) => labels[item.type] },
      { label: "行业", value: (item) => item.industries.join("、") },
      { label: "适用任务", value: (item) => item.tasks.join("、") },
      { label: "价格", value: (item) => item.pricing },
      { label: "许可证", value: (item) => item.license },
      { label: "维护状态", value: (item) => item.maintenance_status },
      { label: "目录收录日期", value: (item) => item.catalogued_at },
      { label: "最后核验", value: (item) => item.last_verified || "未核验" },
      { label: "证据状态", value: (item) => item.evidence_status },
    ];
    for (const row of rows) {
      const tr = table.createEl("tr");
      tr.createEl("th", { text: row.label });
      for (const item of selected) tr.createEl("td", { text: row.value(item) });
    }
  }

  private renderResults(): void {
    const list = this.contentEl.querySelector(".v500-resource-hub-results") as HTMLDivElement | null;
    if (!list) return;
    list.empty();

    const normalized = this.query.trim().toLowerCase();
    const matches = resourceRecords
      .filter((item) => this.selectedType === "all" || item.type === this.selectedType)
      .filter((item) => this.selectedIndustry === "all" || item.industries.includes(this.selectedIndustry))
      .filter((item) => !this.showFavorites || this.state.favorites.includes(item.id))
      .filter((item) => {
        if (!normalized) return true;
        const haystack = [item.name, item.summary, ...item.industries, ...item.tasks].join(" ").toLowerCase();
        return haystack.includes(normalized);
      })
      .sort((a, b) => {
        if (this.selectedType === "all") {
          return labels[a.type].localeCompare(labels[b.type])
            || (a.editorial_rank ?? 999) - (b.editorial_rank ?? 999)
            || a.name.localeCompare(b.name);
        }
        return (a.editorial_rank ?? 999) - (b.editorial_rank ?? 999) || a.name.localeCompare(b.name);
      });

    if (matches.length === 0) {
      list.createEl("p", { text: this.showFavorites ? "我的资源库还是空的。点击资源卡片上的“收藏”即可添加。" : "没有找到匹配的资源。" });
      return;
    }

    for (const item of matches) {
      const card = list.createDiv({ cls: "v500-resource-card" });
      const heading = card.createDiv({ cls: "v500-resource-card-heading" });
      heading.createEl("h4", { text: item.name });
      heading.createEl("span", {
        text: labels[item.type],
        cls: "v500-resource-type",
      });
      if (item.editorial_rank) {
        card.createEl("p", {
          text: this.selectedType === "all"
            ? `编辑精选 · ${labels[item.type]}类型序位 #${item.editorial_rank}（非跨类型排名）· ${item.rank_reason}`
            : `V500 编辑精选序位 #${item.editorial_rank} · ${item.rank_reason}`,
          cls: "setting-item-description",
        });
      } else {
        card.createEl("p", { text: item.rank_reason, cls: "setting-item-description" });
      }
      card.createEl("p", { text: item.summary });
      const evaluationCriteria: Record<Exclude<ResourceType, "all">, string> = {
        plugin: "功能、易用性、稳定性、兼容性、维护、安全",
        "knowledge-base": "来源可信度、准确性、覆盖度、更新频率、检索效果、许可",
        "open-source-project": "代码质量、文档、测试、维护、许可证、安全",
        "ai-model-service": "任务能力、延迟、成本、可靠性、隐私",
        "software-tool": "核心功能、体验、稳定性、平台支持、价格、数据可迁移性",
        "workflow-agent": "任务成功率、失败恢复、效率、可解释性、权限安全",
        dataset: "来源、完整性、准确性、时效、偏差、使用许可",
        "template-resource": "实用性、完整度、易用性、可维护性、许可证",
      };
      card.createEl("p", {
        text: `V500 独立评测：待评测 · 评估标准：${evaluationCriteria[item.type]}`,
        cls: "setting-item-description",
      });
      card.createEl("p", {
        text: `行业：${item.industries.join("、")} · 任务：${item.tasks.join("、")}`,
        cls: "setting-item-description",
      });

      const metadata = card.createDiv({ cls: "v500-resource-metadata" });
      metadata.createEl("span", { text: `许可：${item.license}` });
      metadata.createEl("span", { text: `价格：${item.pricing}` });
      metadata.createEl("span", { text: `维护：${item.maintenance_status}` });
      metadata.createEl("span", { text: `收录：${item.catalogued_at}` });
      metadata.createEl("span", { text: `核验：${item.last_verified || "未核验"}` });
      metadata.createEl("p", { text: `证据状态：${item.evidence_status}`, cls: "setting-item-description" });

      const actions = card.createDiv({ cls: "v500-resource-actions" });
      const officialUrl = safeHttpsUrl(item.official_url);
      if (officialUrl) {
        const open = actions.createEl("button", { text: "官方网站" });
        open.addEventListener("click", () => {
          const win = this.containerEl.ownerDocument.defaultView;
          win?.open(officialUrl, "_blank", "noopener,noreferrer");
        });
      }
      const sourceUrl = safeHttpsUrl(item.source_url);
      if (sourceUrl && sourceUrl !== officialUrl) {
        const source = actions.createEl("button", { text: "来源 / 仓库" });
        source.addEventListener("click", () => {
          const win = this.containerEl.ownerDocument.defaultView;
          win?.open(sourceUrl, "_blank", "noopener,noreferrer");
        });
      }

      const licenseUrl = safeHttpsUrl(item.license_url || "");
      if (licenseUrl) {
        const license = actions.createEl("button", { text: "许可证来源" });
        license.addEventListener("click", () => {
          const win = this.containerEl.ownerDocument.defaultView;
          win?.open(licenseUrl, "_blank", "noopener,noreferrer");
        });
      }

      const compare = actions.createEl("button", {
        text: this.compareIds.includes(item.id) ? "移出比较" : "加入比较",
      });
      compare.addEventListener("click", () => {
        if (this.compareIds.includes(item.id)) {
          this.compareIds = this.compareIds.filter((id) => id !== item.id);
        } else if (this.compareIds.length < 4) {
          this.compareIds.push(item.id);
        } else {
          new Notice("一次最多比较 4 项资源。");
          return;
        }
        this.renderResults();
        const button = this.contentEl.querySelector("button");
        if (button) button.setText(`对比已选资源（${this.compareIds.length}）`);
      });

      const favorite = actions.createEl("button", {
        text: this.state.favorites.includes(item.id) ? "已收藏 ★" : "收藏 ☆",
      });
      favorite.addEventListener("click", async () => {
        const index = this.state.favorites.indexOf(item.id);
        if (index >= 0) this.state.favorites.splice(index, 1);
        else this.state.favorites.push(item.id);
        await this.persist();
        this.renderResults();
      });

      const status = actions.createEl("select", { attr: { "aria-label": `${item.name}个人使用状态` } });
      const statusOptions: Array<{ value: string; label: string }> = [
        { value: "", label: "未标记" },
        { value: "want-to-try", label: "想试用" },
        { value: "using", label: "正在使用" },
        { value: "retired", label: "已弃用" },
      ];
      for (const option of statusOptions) status.createEl("option", { value: option.value, text: option.label });
      status.value = this.state.status[item.id] || "";
      status.addEventListener("change", async () => {
        const value = status.value as ResourceHubState["status"][string] | "";
        if (value) this.state.status[item.id] = value;
        else delete this.state.status[item.id];
        await this.persist();
      });

      const rating = card.createDiv({ cls: "v500-resource-rating" });
      rating.createEl("span", { text: "我的评分：" });
      for (let score = 1; score <= 5; score += 1) {
        const button = rating.createEl("button", {
          text: score <= (this.state.ratings[item.id] || 0) ? "★" : "☆",
          attr: { "aria-label": `给${item.name}评${score}分` },
        });
        button.addEventListener("click", async () => {
          if (this.state.ratings[item.id] === score) delete this.state.ratings[item.id];
          else this.state.ratings[item.id] = score;
          await this.persist();
          this.renderResults();
        });
      }
      rating.createEl("span", {
        text: "由 V500 保存在当前 Vault 的插件数据中，不发送到 V500 服务器，也不会计入公共排行榜；若开启 Obsidian 设置同步，可能随 Obsidian 同步。",
        cls: "setting-item-description",
      });

      const note = card.createEl("textarea", {
        attr: { "aria-label": `${item.name}个人备注`, rows: "2" },
        placeholder: "个人备注（仅本地保存）",
      });
      note.value = this.state.notes[item.id] || "";
      note.addEventListener("change", async () => {
        const value = note.value.trim();
        if (value) this.state.notes[item.id] = value;
        else delete this.state.notes[item.id];
        await this.persist();
      });
    }
  }
}
