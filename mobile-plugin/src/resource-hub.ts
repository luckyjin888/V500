import { ItemView, Notice, requestUrl, WorkspaceLeaf } from "obsidian";
import resourceData from "../../shared/resource-catalog.json";
import pluginData from "../../shared/plugin-catalog.json";
import { GithubStarsLeaderboardModal } from "./github-stars-leaderboard";
import { AutomatedVideoOpenSourceLeaderboardModal } from "./automated-video-open-source-leaderboard";
import { KnowledgeBaseBatchImportModal } from "./knowledge-base-batch-import";

type ResourceType =
  | "all"
  | "plugin"
  | "knowledge-base"
  | "obsidian-knowledge-base"
  | "open-source-project"
  | "ai-model-service"
  | "software-tool"
  | "workflow-agent"
  | "dataset"
  | "template-resource";

interface GithubStats {
  repository: string;
  stars: number;
  forks: number;
  open_issues: number;
  watchers: number | null;
  created_at: string;
  updated_at: string;
  pushed_at: string | null;
  license: string;
  archived: boolean;
  latest_release: string | null;
  release_downloads: number;
  release_count_scanned: number;
  collected_at: string;
}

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
  subcategories?: string[];
  github_snapshot?: GithubStats | null;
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
  githubStats: Record<string, GithubStats>;
  referralCode: string;
}

const catalog = resourceData as ResourceCatalog;
const plugins = (pluginData as PluginCatalog).plugins;

// 用户指定的独立网站入口；网站账号与后台不属于 V500 插件本体。
const INDEPENDENT_WEBSITE_URL = "http://jars.152.32.221.43.nip.io/";

const labels: Record<ResourceType, string> = {
  all: "综合精选",
  plugin: "插件",
  "knowledge-base": "知识库",
  "obsidian-knowledge-base": "Obsidian 知识库与 Vault",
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
    github_snapshot: null,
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

function githubRepoFromUrl(value: string): string | null {
  try {
    const url = new URL(value);
    if (url.hostname.toLowerCase() !== "github.com") return null;
    const parts = url.pathname.split("/").filter(Boolean);
    if (parts.length < 2) return null;
    const owner = parts[0];
    const repo = parts[1].replace(/\.git$/i, "");
    if (!/^[A-Za-z0-9_.-]+$/.test(owner) || !/^[A-Za-z0-9_.-]+$/.test(repo)) return null;
    return `${owner}/${repo}`;
  } catch {
    return null;
  }
}

function formatCount(value: number): string {
  return new Intl.NumberFormat().format(value);
}

function dateOnly(value: string | null): string {
  return value ? value.slice(0, 10) : "未知";
}

function normalizeState(value: Partial<ResourceHubState> | null | undefined): ResourceHubState {
  return {
    favorites: Array.isArray(value?.favorites) ? value.favorites.filter((item): item is string => typeof item === "string") : [],
    status: value?.status && typeof value.status === "object" ? value.status : {},
    ratings: value?.ratings && typeof value.ratings === "object" ? value.ratings : {},
    notes: value?.notes && typeof value.notes === "object" ? value.notes : {},
    githubStats: value?.githubStats && typeof value.githubStats === "object" ? value.githubStats : {},
    referralCode: typeof value?.referralCode === "string" && value.referralCode.trim()
      ? value.referralCode.trim().slice(0, 32)
      : "SP500",
  };
}

export interface PluginInventoryRecord {
  status: "permission-required" | "not-installed" | "installed-enabled" | "installed-disabled" | "invalid" | "error";
  version: string | null;
  path: string;
  detail?: string;
}

export const V500_RESOURCE_HUB_VIEW = "v500-resource-hub-view";

export class ResourceHubView extends ItemView {
  private readonly state: ResourceHubState;
  private readonly saveState: (state: ResourceHubState) => Promise<void>;
  private selectedType: ResourceType = "all";
  private selectedIndustry = "all";
  private selectedSubcategory = "all";
  private sortMode: "editorial" | "stars" | "downloads" | "recent" = "editorial";
  private showFavorites = false;
  private personalStatusFilter: "all" | "want-to-try" | "using" | "retired" = "all";
  private query = "";
  private compareIds: string[] = [];
  private selectedResourceIds = new Set<string>();
  private showComparison = false;
  private readonly refreshingGithub = new Set<string>();
  private installStatusFilter: "all" | PluginInventoryRecord["status"] = "all";
  private readonly pluginInventoryCache = new Map<string, PluginInventoryRecord>();
  private readonly pluginInventoryPending = new Set<string>();

  constructor(
    leaf: WorkspaceLeaf,
    state: Partial<ResourceHubState> | null | undefined,
    saveState: (state: ResourceHubState) => Promise<void>,
    private readonly openPluginInstaller: (pluginId: string) => void,
    private readonly openPluginUpdates: () => void,
    private readonly openPluginBatchInstaller: (pluginIds: string[]) => void,
    private readonly openKnowledgeBaseBatchImporter: (resources: ResourceRecord[]) => void,
    private readonly readPluginInventory: (pluginId: string) => Promise<PluginInventoryRecord>,
  ) {
    super(leaf);
    this.state = normalizeState(state);
    this.saveState = saveState;
    this.contentEl.addClass("v500-resource-hub-view");
  }

  getViewType(): string { return V500_RESOURCE_HUB_VIEW; }

  getDisplayText(): string { return "V500 全生态资源中心"; }

  getIcon(): string { return "blocks"; }

  async onOpen(): Promise<void> {
    this.render();
  }

  async onClose(): Promise<void> {
    this.contentEl.empty();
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
    contentEl.addClass("v500-shell");

    const topbar = contentEl.createDiv({ cls: "v500-topbar" });
    const brand = topbar.createDiv({ cls: "v500-brand" });
    brand.createDiv({ cls: "v500-brand-mark", text: "V" });
    const brandCopy = brand.createDiv({ cls: "v500-brand-copy" });
    brandCopy.createEl("strong", { text: "V500" });
    brandCopy.createEl("span", { text: "数字资源中心" });
    const topActions = topbar.createDiv({ cls: "v500-top-actions" });
    const website = topActions.createEl("button", { text: "独立网站入口", cls: "v500-btn v500-btn-soft" });
    website.setAttribute("aria-label", "在浏览器中打开独立网站");
    website.addEventListener("click", () => {
      const win = this.containerEl.ownerDocument.defaultView;
      if (win) win.open(INDEPENDENT_WEBSITE_URL, "_blank", "noopener,noreferrer");
      else new Notice("请在浏览器中打开独立网站入口。");
    });
    const updates = topActions.createEl("button", { text: "插件更新与版本管理", cls: "v500-btn v500-btn-primary" });
    updates.addEventListener("click", () => this.openPluginUpdates());
    const starsTop = topActions.createEl("button", { text: "GitHub 全球 Stars 前 100", cls: "v500-btn v500-btn-soft" });
    starsTop.addEventListener("click", () => new GithubStarsLeaderboardModal(this.app).open());
    const videoTop = topActions.createEl("button", { text: "自动化视频开源 Top 100", cls: "v500-btn v500-btn-soft" });
    videoTop.addEventListener("click", () => new AutomatedVideoOpenSourceLeaderboardModal(this.app).open());
    const compareTop = topActions.createEl("button", { text: `资源对比 ${this.compareIds.length}/4`, cls: "v500-btn v500-btn-soft v500-compare-top-button" });
    compareTop.addEventListener("click", () => { this.showComparison = !this.showComparison; this.render(); });

    // 保留项目维护者的币安邀请推广入口；与量化资源目录完全分离。
    const referral = contentEl.createDiv({ cls: "v500-referral-banner" });
    const referralCopy = referral.createDiv({ cls: "v500-referral-copy" });
    referralCopy.createEl("strong", { text: "币安邀请注册 · 项目推广入口" });
    referralCopy.createEl("p", { text: "通过邀请入口注册前，请先在币安官方验证页面核验注册链接。数字资产交易有风险，请独立判断。" });
    const referralAction = referral.createDiv({ cls: "v500-referral-action" });
    const referralCodeInput = referralAction.createEl("input", {
      type: "text",
      placeholder: "邀请码",
      attr: { "aria-label": "币安邀请邀请码", maxlength: "32" },
    });
    referralCodeInput.value = this.state.referralCode;
    referralCodeInput.addEventListener("change", async () => {
      this.state.referralCode = referralCodeInput.value.trim().slice(0, 32) || "SP500";
      referralCodeInput.value = this.state.referralCode;
      await this.persist();
    });
    const openRegistration = referralAction.createEl("button", { text: "币安邀请注册", cls: "v500-button-primary" });
    openRegistration.addEventListener("click", () => {
      const registrationUrl = `https://www.bsmkweb.net/register?ref=${encodeURIComponent(this.state.referralCode)}`;
      const win = this.containerEl.ownerDocument.defaultView;
      if (win) win.open(registrationUrl, "_blank", "noopener,noreferrer");
      else new Notice("请在浏览器中打开币安邀请注册入口。");
    });
    const verifyReferral = referralAction.createEl("button", { text: "币安官方核验", cls: "v500-button-secondary" });
    verifyReferral.addEventListener("click", () => {
      const win = this.containerEl.ownerDocument.defaultView;
      if (win) win.open("https://www.binance.com/en/official-verification", "_blank", "noopener,noreferrer");
    });
    const copyReferral = referralAction.createEl("button", { text: "复制邀请码", cls: "v500-button-secondary" });
    copyReferral.addEventListener("click", () => {
      const code = this.state.referralCode;
      const clipboard = this.containerEl.ownerDocument.defaultView?.navigator.clipboard;
      if (clipboard?.writeText) {
        void clipboard.writeText(code).then(() => new Notice(`邀请码 ${code} 已复制。`))
          .catch(() => new Notice(`请手动复制邀请码：${code}`));
      } else new Notice(`请手动复制邀请码：${code}`);
    });

    if (this.showComparison) {
      const hero = contentEl.createDiv({ cls: "v500-page-heading" });
      hero.createEl("span", { text: "个人工作区", cls: "v500-eyebrow" });
      hero.createEl("h2", { text: "资源对比" });
      this.renderComparison();
      return;
    }

    const hero = contentEl.createDiv({ cls: "v500-hero" });
    const heroCopy = hero.createDiv({ cls: "v500-hero-copy" });
    heroCopy.createEl("span", { text: "发现 · 评估 · 管理", cls: "v500-eyebrow" });
    heroCopy.createEl("h2", { text: "探索值得使用的数字资源" });
    heroCopy.createEl("p", { text: "从插件、知识库到开源项目与 AI 工具，在一个地方发现、筛选、比较并整理你的资源。" });
    const heroSearch = hero.createDiv({ cls: "v500-hero-search" });
    const search = heroSearch.createEl("input", {
      type: "search",
      placeholder: "搜索资源名称、用途、行业或任务…",
      attr: { "aria-label": "搜索 V500 资源" },
    });
    search.value = this.query;
    search.addEventListener("input", () => { this.query = search.value; this.renderResults(); });
    const searchHint = heroSearch.createEl("span", { text: "输入关键词即时筛选" });
    searchHint.addClass("v500-search-hint");

    const stats = contentEl.createDiv({ cls: "v500-stat-grid" });
    const pluginCount = resourceRecords.filter((item) => item.type === "plugin").length;
    const usingCount = Object.values(this.state.status).filter((value) => value === "using").length;
    const statItems = [
      { label: "资源总数", value: String(resourceRecords.length), icon: "▦", tone: "blue" },
      { label: "插件目录", value: String(pluginCount), icon: "◇", tone: "violet" },
      { label: "正在使用", value: String(usingCount), icon: "✓", tone: "green" },
      { label: "我的收藏", value: String(this.state.favorites.length), icon: "☆", tone: "amber" },
    ];
    for (const item of statItems) {
      const tile = stats.createDiv({ cls: `v500-stat-card v500-tone-${item.tone}` });
      tile.createDiv({ cls: "v500-stat-icon", text: item.icon });
      const copy = tile.createDiv({ cls: "v500-stat-copy" });
      copy.createEl("span", { text: item.label });
      copy.createEl("strong", { text: item.value });
    }

    const quick = contentEl.createDiv({ cls: "v500-quick-actions" });
    const quickTitle = quick.createDiv({ cls: "v500-section-heading" });
    quickTitle.createEl("h3", { text: "快速入口" });
    quickTitle.createEl("span", { text: "按资源类别浏览" });
    const nav = quick.createDiv({ cls: "v500-resource-hub-nav" });
    (Object.keys(labels) as ResourceType[]).forEach((type) => {
      const button = nav.createEl("button", { text: labels[type], cls: "v500-nav-chip" });
      if (type === this.selectedType) button.addClass("is-active");
      button.setAttribute("aria-pressed", String(type === this.selectedType));
      button.addEventListener("click", () => {
        if (this.selectedType === "obsidian-knowledge-base" && type !== "obsidian-knowledge-base") this.selectedSubcategory = "all";
        this.selectedType = type;
        this.showFavorites = false;
        this.render();
      });
    });

    const tools = contentEl.createDiv({ cls: "v500-toolbar" });
    const filters = tools.createDiv({ cls: "v500-filter-group" });
    const industryWrap = filters.createDiv({ cls: "v500-filter-field" });
    industryWrap.createEl("label", { text: "行业筛选" });
    const industrySelect = industryWrap.createEl("select", { attr: { "aria-label": "按行业筛选资源" } });
    industrySelect.createEl("option", { value: "all", text: "全部行业" });
    const industries = [...new Set(resourceRecords.flatMap((item) => item.industries))].sort((a, b) => a.localeCompare(b));
    for (const industry of industries) industrySelect.createEl("option", { value: industry, text: industry });
    industrySelect.value = this.selectedIndustry;
    industrySelect.addEventListener("change", () => { this.selectedIndustry = industrySelect.value; this.render(); });

    if (this.selectedType === "obsidian-knowledge-base") {
      const subcategoryWrap = filters.createDiv({ cls: "v500-filter-field" });
      subcategoryWrap.createEl("label", { text: "Vault 类型" });
      const subcategorySelect = subcategoryWrap.createEl("select", { attr: { "aria-label": "按 Obsidian Vault 类型筛选" } });
      subcategorySelect.createEl("option", { value: "all", text: "全部 Vault 类型" });
      const subcategories = [...new Set(resourceRecords.filter((item) => item.type === "obsidian-knowledge-base").flatMap((item) => item.subcategories || []))].sort((a, b) => a.localeCompare(b));
      for (const subcategory of subcategories) subcategorySelect.createEl("option", { value: subcategory, text: subcategory });
      subcategorySelect.value = this.selectedSubcategory;
      subcategorySelect.addEventListener("change", () => { this.selectedSubcategory = subcategorySelect.value; this.renderResults(); });
    }

    const sortWrap = filters.createDiv({ cls: "v500-filter-field" });
    sortWrap.createEl("label", { text: "排序方式" });
    const sortSelect = sortWrap.createEl("select", { attr: { "aria-label": "资源排序方式" } });
    for (const option of [
      { value: "editorial", label: "编辑精选" },
      { value: "stars", label: "GitHub Stars" },
      { value: "downloads", label: "Release 下载量" },
      { value: "recent", label: "最近更新" },
    ]) sortSelect.createEl("option", { value: option.value, text: option.label });
    sortSelect.value = this.sortMode;
    sortSelect.addEventListener("change", () => { this.sortMode = sortSelect.value as typeof this.sortMode; this.renderResults(); });

    const installWrap = filters.createDiv({ cls: "v500-filter-field" });
    installWrap.createEl("label", { text: "插件状态" });
    const installStatusSelect = installWrap.createEl("select", { attr: { "aria-label": "按本地插件安装状态筛选" } });
    const installStatusOptions: Array<["all" | PluginInventoryRecord["status"], string]> = [
      ["all", "全部状态"], ["installed-enabled", "已安装 · 已启用"],
      ["installed-disabled", "已安装 · 未启用"], ["not-installed", "未安装"],
      ["invalid", "安装异常"], ["error", "状态读取失败"], ["permission-required", "尚未授权检查"],
    ];
    for (const [value, label] of installStatusOptions) installStatusSelect.createEl("option", { value, text: label });
    installStatusSelect.value = this.installStatusFilter;
    installStatusSelect.addEventListener("change", () => { this.installStatusFilter = installStatusSelect.value as typeof this.installStatusFilter; this.renderResults(); });

    const personalActions = tools.createDiv({ cls: "v500-personal-actions" });
    const libraryButton = personalActions.createEl("button", {
      text: this.showFavorites ? "返回全部资源" : `我的收藏（${this.state.favorites.length}）`,
      cls: "v500-btn v500-btn-soft",
    });
    libraryButton.addEventListener("click", () => { this.showFavorites = !this.showFavorites; this.render(); });
    const compareButton = personalActions.createEl("button", {
      text: `资源对比（${this.compareIds.length}/4）`,
      cls: "v500-btn v500-btn-soft v500-compare-toolbar-button",
    });
    compareButton.addEventListener("click", () => { this.showComparison = true; this.render(); });
    const personalStatus = personalActions.createEl("select", { attr: { "aria-label": "按个人使用状态筛选资源" } });
    for (const option of [
      { value: "all", label: "全部个人状态" },
      { value: "want-to-try", label: "准备试用" },
      { value: "using", label: "正在使用" },
      { value: "retired", label: "已停止使用" },
    ]) personalStatus.createEl("option", { value: option.value, text: option.label });
    personalStatus.value = this.personalStatusFilter;
    personalStatus.addEventListener("change", () => { this.personalStatusFilter = personalStatus.value as typeof this.personalStatusFilter; this.renderResults(); });
    const exportPersonal = personalActions.createEl("button", { text: "复制个人资源数据", cls: "v500-btn v500-btn-soft" });
    exportPersonal.addEventListener("click", () => {
      const payload = {
        schemaVersion: 1,
        product: "V500",
        exportedAt: new Date().toISOString(),
        favorites: this.state.favorites,
        status: this.state.status,
        ratings: this.state.ratings,
        notes: this.state.notes,
        referralCode: this.state.referralCode,
      };
      const clipboard = this.containerEl.ownerDocument.defaultView?.navigator.clipboard;
      if (!clipboard?.writeText) {
        new Notice("当前设备不支持剪贴板导出。你的个人数据仍保存在当前 Vault 的 V500 插件数据中。", 10000);
        return;
      }
      void clipboard.writeText(JSON.stringify(payload, null, 2))
        .then(() => new Notice("个人资源数据 JSON 已复制。请妥善保存；其中可能包含你的私人备注。"))
        .catch(() => new Notice("复制失败。个人数据仍保存在当前 Vault 的 V500 插件数据中。", 8000));
    });

    const contentHead = contentEl.createDiv({ cls: "v500-section-heading v500-results-heading" });
    const heading = this.showFavorites ? "我的收藏" : this.selectedIndustry === "all"
      ? (this.selectedType === "all" ? "全部资源" : `${labels[this.selectedType]}目录`)
      : `${this.selectedIndustry} · 资源`;
    contentHead.createEl("h3", { text: heading });
    contentHead.createEl("span", { text: "资源信息以来源和证据状态为准；未知信息不会推测补齐。" });

    const notice = contentEl.createDiv({ cls: "v500-resource-hub-notice" });
    notice.createEl("strong", { text: "目录与评估说明" });
    notice.createEl("p", { text: catalog.disclaimer, cls: "setting-item-description" });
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
      { label: "GitHub Stars", value: (item) => String(this.state.githubStats[item.id]?.stars ?? item.github_snapshot?.stars ?? "未知") },
      { label: "GitHub Forks", value: (item) => String(this.state.githubStats[item.id]?.forks ?? item.github_snapshot?.forks ?? "未知") },
      { label: "GitHub Watchers", value: (item) => this.state.githubStats[item.id] && typeof this.state.githubStats[item.id].watchers === "number" ? String(this.state.githubStats[item.id].watchers) : "刷新后获取" },
      { label: "Release 下载量（最多最近100个）", value: (item) => String(this.state.githubStats[item.id]?.release_downloads ?? item.github_snapshot?.release_downloads ?? "未知") },
    ];
    for (const row of rows) {
      const tr = table.createEl("tr");
      tr.createEl("th", { text: row.label });
      for (const item of selected) tr.createEl("td", { text: row.value(item) });
    }
  }

  private async refreshGithubStats(resourceId: string, repository: string): Promise<void> {
    if (this.refreshingGithub.has(resourceId)) return;
    this.refreshingGithub.add(resourceId);
    this.renderResults();
    try {
      const headers = { Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" };
      const encodedRepo = repository.split("/").map((part) => encodeURIComponent(part)).join("/");
      const repoResponse = await requestUrl({ url: `https://api.github.com/repos/${encodedRepo}`, headers });
      if (repoResponse.status < 200 || repoResponse.status >= 300) {
        throw new Error(`仓库 API 返回 HTTP ${repoResponse.status}`);
      }
      const repoData = repoResponse.json as Record<string, unknown>;
      const releasesResponse = await requestUrl({ url: `https://api.github.com/repos/${encodedRepo}/releases?per_page=100`, headers });
      if (releasesResponse.status < 200 || releasesResponse.status >= 300) {
        throw new Error(`Release API 返回 HTTP ${releasesResponse.status}`);
      }
      const releases = Array.isArray(releasesResponse.json) ? releasesResponse.json as Array<Record<string, unknown>> : [];
      const latest = releases.find((release) => release.draft !== true && release.prerelease !== true);
      const releaseDownloads = releases.reduce((total, release) => {
        const assets = Array.isArray(release.assets) ? release.assets as Array<Record<string, unknown>> : [];
        return total + assets.reduce((sum, asset) => sum + (typeof asset.download_count === "number" ? asset.download_count : 0), 0);
      }, 0);
      const licenseData = repoData.license && typeof repoData.license === "object" ? repoData.license as Record<string, unknown> : null;
      this.state.githubStats[resourceId] = {
        repository,
        stars: typeof repoData.stargazers_count === "number" ? repoData.stargazers_count : 0,
        forks: typeof repoData.forks_count === "number" ? repoData.forks_count : 0,
        open_issues: typeof repoData.open_issues_count === "number" ? repoData.open_issues_count : 0,
        watchers: typeof repoData.subscribers_count === "number" ? repoData.subscribers_count : 0,
        created_at: typeof repoData.created_at === "string" ? repoData.created_at : "",
        updated_at: typeof repoData.updated_at === "string" ? repoData.updated_at : "",
        pushed_at: typeof repoData.pushed_at === "string" ? repoData.pushed_at : null,
        license: typeof licenseData?.spdx_id === "string" ? licenseData.spdx_id : "unknown",
        archived: repoData.archived === true,
        latest_release: typeof latest?.tag_name === "string" ? latest.tag_name : null,
        release_downloads: releaseDownloads,
        release_count_scanned: releases.length,
        collected_at: new Date().toISOString().slice(0, 10),
      };
      await this.persist();
      new Notice(`已更新 ${repository} 的 GitHub 指标。`);
    } catch (error) {
      const message = error instanceof Error ? error.message : "请求失败";
      new Notice(`GitHub 指标更新失败：${message}。请检查网络或稍后重试；GitHub 公共 API 可能限流。`);
    } finally {
      this.refreshingGithub.delete(resourceId);
      this.renderResults();
    }
  }

  private ensurePluginInventory(pluginId: string): void {
    if (this.pluginInventoryCache.has(pluginId) || this.pluginInventoryPending.has(pluginId)) return;
    this.pluginInventoryPending.add(pluginId);
    void this.readPluginInventory(pluginId).then((inventory) => {
      this.pluginInventoryCache.set(pluginId, inventory);
      this.pluginInventoryPending.delete(pluginId);
      this.renderResults();
    }).catch((error) => {
      this.pluginInventoryPending.delete(pluginId);
      this.pluginInventoryCache.set(pluginId, {
        status: "error",
        version: null,
        path: `${this.app.vault.configDir}/plugins/${pluginId}`,
        detail: error instanceof Error ? error.message : "状态读取失败。",
      });
      this.renderResults();
    });
  }

  private renderResults(): void {
    const list = this.contentEl.querySelector(".v500-resource-hub-results") as HTMLDivElement | null;
    if (!list) return;
    list.empty();

    const normalized = this.query.trim().toLowerCase();
    const matches = resourceRecords
      .filter((item) => this.selectedType === "all" || item.type === this.selectedType)
      .filter((item) => this.selectedIndustry === "all" || item.industries.includes(this.selectedIndustry))
      .filter((item) => this.selectedSubcategory === "all" || (item.subcategories || []).includes(this.selectedSubcategory))
      .filter((item) => !this.showFavorites || this.state.favorites.includes(item.id))
      .filter((item) => this.personalStatusFilter === "all" || this.state.status[item.id] === this.personalStatusFilter)
      .filter((item) => {
        if (this.installStatusFilter === "all") return true;
        if (item.type !== "plugin") return false;
        const pluginId = item.id.slice("plugin-".length);
        const inventory = this.pluginInventoryCache.get(pluginId);
        if (!inventory) {
          this.ensurePluginInventory(pluginId);
          return false;
        }
        return inventory.status === this.installStatusFilter;
      })
      .filter((item) => {
        if (!normalized) return true;
        const haystack = [item.name, item.summary, item.license, item.pricing, item.maintenance_status, item.evidence_status, item.rank_reason, ...item.industries, ...item.tasks, ...(item.subcategories || [])].join(" ").toLowerCase();
        return haystack.includes(normalized);
      })
      .sort((a, b) => {
        const aStats = this.state.githubStats[a.id] || a.github_snapshot || null;
        const bStats = this.state.githubStats[b.id] || b.github_snapshot || null;
        if (this.sortMode === "stars") return (bStats?.stars ?? -1) - (aStats?.stars ?? -1);
        if (this.sortMode === "downloads") return (bStats?.release_downloads ?? -1) - (aStats?.release_downloads ?? -1);
        if (this.sortMode === "recent") return (Date.parse(bStats?.pushed_at || "") || 0) - (Date.parse(aStats?.pushed_at || "") || 0);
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

    const selectable = matches.filter((item) =>
      item.type === "plugin" || item.type === "knowledge-base" || item.type === "obsidian-knowledge-base",
    );
    if (selectable.length > 0) {
      const bulk = list.createDiv({ cls: "v500-resource-bulk-actions" });
      bulk.createEl("span", { text: `已选择 ${selectable.filter((item) => this.selectedResourceIds.has(item.id)).length} / ${selectable.length}` });
      const selectAll = bulk.createEl("button", { text: "全选当前筛选结果" });
      selectAll.addEventListener("click", () => {
        for (const item of selectable) this.selectedResourceIds.add(item.id);
        this.renderResults();
      });
      const clear = bulk.createEl("button", { text: "取消全选" });
      clear.addEventListener("click", () => {
        for (const item of selectable) this.selectedResourceIds.delete(item.id);
        this.renderResults();
      });
      const selectedPlugins = selectable.filter((item) => item.type === "plugin" && this.selectedResourceIds.has(item.id));
      if (selectedPlugins.length > 0) {
        const install = bulk.createEl("button", { text: `一次性安装所选插件（${selectedPlugins.length}）`, cls: "v500-button-primary" });
        install.addEventListener("click", () => this.openPluginBatchInstaller(selectedPlugins.map((item) => item.id.slice("plugin-".length))));
      }
      const selectedKnowledge = selectable.filter((item) =>
        (item.type === "knowledge-base" || item.type === "obsidian-knowledge-base") && this.selectedResourceIds.has(item.id),
      );
      if (selectedKnowledge.length > 0) {
        const acquire = bulk.createEl("button", { text: "知识库一键导入暂不可用（安全限制）" });
        acquire.disabled = true;
        acquire.setAttribute("aria-label", "知识库批量导入暂时关闭；可使用下方按钮打开原始来源网页");
        const openSources = bulk.createEl("button", { text: "批量打开来源网页" });
        openSources.addEventListener("click", () => {
          let opened = 0;
          for (const item of selectedKnowledge) {
            const url = safeHttpsUrl(item.source_url) || safeHttpsUrl(item.official_url);
            if (!url) continue;
            const win = this.containerEl.ownerDocument.defaultView;
            if (win?.open(url, "_blank", "noopener,noreferrer")) opened += 1;
          }
          new Notice(`已尝试打开 ${opened} 个知识库来源网页。`, 10000);
        });
        bulk.createEl("p", {
          text: "知识库可查看介绍并打开原始来源网页。Vault 内批量导入暂时关闭，因为 Obsidian 当前公开下载接口会先缓冲完整响应，无法保证下载过程中的内存上限。",
          cls: "setting-item-description",
        });
      }
    }

    for (const item of matches) {
      const card = list.createDiv({ cls: "v500-resource-card" });
      if (item.type === "plugin" || item.type === "knowledge-base" || item.type === "obsidian-knowledge-base") {
        const selection = card.createEl("label", { cls: "v500-resource-select" });
        const checkbox = selection.createEl("input", { attr: { type: "checkbox", "aria-label": `选择 ${item.name}` } });
        checkbox.checked = this.selectedResourceIds.has(item.id);
        checkbox.addEventListener("change", () => {
          if (checkbox.checked) this.selectedResourceIds.add(item.id);
          else this.selectedResourceIds.delete(item.id);
          this.renderResults();
        });
        selection.createSpan({ text: " 选择" });
      }
      if (item.type === "plugin") {
        const pluginId = item.id.slice("plugin-".length);
        const inventoryStatus = card.createEl("p", {
          text: "本地安装状态：正在检查…",
          cls: "setting-item-description",
        });
        const renderInventory = (inventory: PluginInventoryRecord): void => {
          const labels: Record<PluginInventoryRecord["status"], string> = {
            "permission-required": "尚未授权检查当前 Vault",
            "not-installed": "未安装",
            "installed-enabled": "已安装 · 已启用",
            "installed-disabled": "已安装 · 未启用",
            invalid: "安装异常 · manifest 无效或缺失",
            error: "安装状态读取失败",
          };
          inventoryStatus.setText(
            "本地安装状态：" + labels[inventory.status]
            + (inventory.version ? " · 本地版本 v" + inventory.version : "")
            + " · 路径：" + inventory.path
            + (inventory.detail ? " · " + inventory.detail : ""),
          );
          if (inventory.status === "permission-required") {
            const consentButton = card.createEl("button", { text: "授权检查本地插件状态" });
            consentButton.addEventListener("click", () => this.openPluginUpdates());
          } else if (inventory.status === "installed-enabled" || inventory.status === "installed-disabled") {
            const pathButton = card.createEl("button", { text: "复制插件目录相对路径" });
            pathButton.addEventListener("click", async () => {
              const clipboard = this.containerEl.ownerDocument.defaultView?.navigator.clipboard;
              if (!clipboard?.writeText) {
                new Notice("当前设备不支持剪贴板 API；Vault 内插件目录：" + inventory.path, 10000);
                return;
              }
              try {
                const fullPath = inventory.path;
                await clipboard.writeText(fullPath);
                new Notice("已复制当前 Vault 内插件目录路径：" + fullPath, 8000);
              } catch {
                new Notice("复制失败；插件目录：" + inventory.path, 10000);
              }
            });
          }
          const refreshButton = card.createEl("button", { text: "重新检查安装状态" });
          refreshButton.addEventListener("click", () => {
            this.pluginInventoryCache.delete(pluginId);
            this.ensurePluginInventory(pluginId);
            inventoryStatus.setText("本地安装状态：正在重新检查…");
          });
        };
        const cachedInventory = this.pluginInventoryCache.get(pluginId);
        if (cachedInventory) renderInventory(cachedInventory);
        else this.ensurePluginInventory(pluginId);
      }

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
        "obsidian-knowledge-base": "Vault 完整度、知识结构、内容质量、更新频率、插件依赖、安全与许可",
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

      const githubRepo = githubRepoFromUrl(item.source_url) || githubRepoFromUrl(item.official_url);
      if (githubRepo) {
        const stats = this.state.githubStats[item.id] || item.github_snapshot || null;
        const liveWatchers = this.state.githubStats[item.id]?.watchers;
        const githubSection = card.createDiv({ cls: "v500-github-metrics" });
        githubSection.createEl("strong", { text: "GitHub 社区数据" });
        if (stats) {
          const metrics = githubSection.createDiv({ cls: "v500-github-metrics-grid" });
          const metricValues = [
            ["Stars", formatCount(stats.stars)],
            ["Forks", formatCount(stats.forks)],
            ["Watchers", typeof liveWatchers === "number" ? formatCount(liveWatchers) : "刷新后获取"],
            ["开放 Issues/PRs", formatCount(stats.open_issues)],
            ["Release 下载量", `${formatCount(stats.release_downloads)}（扫描 ${stats.release_count_scanned} 个 Release）`],
            ["最新 Release", stats.latest_release || "无正式 Release"],
            ["仓库创建", dateOnly(stats.created_at)],
            ["仓库更新", dateOnly(stats.updated_at)],
            ["最近推送", dateOnly(stats.pushed_at)],
            ["许可证", stats.license],
            ["仓库状态", stats.archived ? "已归档" : "未归档"],
          ];
          for (const [label, value] of metricValues) {
            const metric = metrics.createDiv({ cls: "v500-github-metric" });
            metric.createEl("span", { text: label });
            metric.createEl("strong", { text: value });
          }
          githubSection.createEl("p", { text: `数据采集：${stats.collected_at} · 来源：github.com/${stats.repository} · 开放 Issues 数包含 PR`, cls: "setting-item-description" });
        } else {
          githubSection.createEl("p", { text: "尚未采集 GitHub 指标；点击下方按钮获取公开仓库数据。", cls: "setting-item-description" });
        }
        const refresh = githubSection.createEl("button", { text: this.refreshingGithub.has(item.id) ? "正在刷新…" : "刷新 GitHub 指标" });
        refresh.disabled = this.refreshingGithub.has(item.id);
        refresh.addEventListener("click", () => { void this.refreshGithubStats(item.id, githubRepo); });
      }

      const actions = card.createDiv({ cls: "v500-resource-actions" });
      if (item.type === "plugin") {
        const install = actions.createEl("button", { text: "单独安装此插件", cls: "v500-button-primary" });
        install.addEventListener("click", () => {
          this.openPluginInstaller(item.id.slice("plugin-".length));
        });
      }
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
        const topCompare = this.contentEl.querySelector(".v500-compare-top-button") as HTMLButtonElement | null;
        if (topCompare) topCompare.setText(`资源对比 ${this.compareIds.length}/4`);
        const toolbarCompare = this.contentEl.querySelector(".v500-compare-toolbar-button") as HTMLButtonElement | null;
        if (toolbarCompare) toolbarCompare.setText(`资源对比（${this.compareIds.length}/4）`);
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
