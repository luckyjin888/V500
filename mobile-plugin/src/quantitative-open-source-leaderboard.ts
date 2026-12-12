import { App, Modal, Notice, requestUrl } from "obsidian";

interface GithubQuantItem {
  full_name?: unknown;
  html_url?: unknown;
  description?: unknown;
  stargazers_count?: unknown;
  forks_count?: unknown;
  language?: unknown;
  pushed_at?: unknown;
  archived?: unknown;
  license?: { spdx_id?: unknown; name?: unknown } | null;
}
interface GithubQuantPayload { items?: unknown; total_count?: unknown; }
interface QuantEntry {
  fullName: string;
  url: string;
  description: string;
  stars: number;
  forks: number;
  language: string;
  license: string;
  pushedAt: string;
  archived: boolean;
}
const CACHE_MS = 10 * 60 * 1000;
const MAX_ARCHIVE_BYTES = 50 * 1024 * 1024;
const RESOURCE_ROOT = "V500/Resources/Quantitative-Open-Source";
let cacheAt = 0;
let cache: QuantEntry[] = [];

function normalize(value: unknown): QuantEntry | null {
  if (!value || typeof value !== "object") return null;
  const item = value as GithubQuantItem;
  if (typeof item.full_name !== "string" || !/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(item.full_name)) return null;
  if (typeof item.html_url !== "string") return null;
  let url: URL;
  try { url = new URL(item.html_url); } catch { return null; }
  if (url.protocol !== "https:" || url.hostname !== "github.com") return null;
  const license = item.license && typeof item.license === "object"
    ? (typeof item.license.spdx_id === "string" && item.license.spdx_id !== "NOASSERTION"
      ? item.license.spdx_id
      : typeof item.license.name === "string" ? item.license.name : "未识别")
    : "未识别";
  return {
    fullName: item.full_name,
    url: url.toString(),
    description: typeof item.description === "string" ? item.description : "暂无项目说明",
    stars: typeof item.stargazers_count === "number" ? item.stargazers_count : 0,
    forks: typeof item.forks_count === "number" ? item.forks_count : 0,
    language: typeof item.language === "string" ? item.language : "未标注",
    license,
    pushedAt: typeof item.pushed_at === "string" ? item.pushed_at.slice(0, 10) : "未知",
    archived: item.archived === true,
  };
}

export async function fetchQuantitativeTop100(forceRefresh = false): Promise<QuantEntry[]> {
  if (!forceRefresh && cache.length === 100 && Date.now() - cacheAt < CACHE_MS) return cache;
  const query = "quantitative finance OR algorithmic trading OR trading bot OR backtesting OR portfolio optimization";
  const response = await requestUrl({
    url: "https://api.github.com/search/repositories?q=" + encodeURIComponent(query) + "&sort=stars&order=desc&per_page=100&page=1",
    headers: { Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" },
  });
  if (response.status < 200 || response.status >= 300) throw new Error("GitHub 搜索 API 返回 HTTP " + response.status);
  const payload = response.json as GithubQuantPayload;
  if (!Array.isArray(payload.items)) throw new Error("GitHub 返回的数据格式不正确。");
  const entries = payload.items.map(normalize).filter((entry): entry is QuantEntry => entry !== null)
    .sort((a, b) => b.stars - a.stars || a.fullName.localeCompare(b.fullName)).slice(0, 100);
  if (entries.length !== 100) throw new Error("GitHub 当前只返回 " + entries.length + " 个有效量化候选仓库，未达到 100 个；请稍后刷新。");
  cache = entries;
  cacheAt = Date.now();
  return entries;
}

export class QuantitativeOpenSourceLeaderboardModal extends Modal {
  constructor(app: App) { super(app); }

  onOpen(): void {
    this.contentEl.empty();
    this.contentEl.createEl("h2", { text: "全球量化开源项目 Stars Top 100" });
    this.contentEl.createEl("p", {
      text: "按 GitHub 公开仓库搜索结果中的 Stars 降序排列。检索范围覆盖量化金融、算法交易、交易机器人、回测和组合优化关键词；这是可复现的关键词候选榜，不代表策略收益、代码质量或安全审计。具体功能与许可证请打开项目核验。",
      cls: "setting-item-description",
    });
    this.contentEl.createEl("p", {
      text: "下载会保存 ZIP 源码包到当前 Vault 的 V500/Resources/Quantitative-Open-Source/，不会执行代码、安装插件或修改其他 Vault。",
      cls: "setting-item-description",
    });
    const refresh = this.contentEl.createEl("button", { text: "刷新量化排行榜" });
    const status = this.contentEl.createEl("p", { text: "正在获取量化开源项目前 100 名…", cls: "setting-item-description" });
    const list = this.contentEl.createDiv({ cls: "v500-github-top100-list" });
    const load = async (force: boolean): Promise<void> => {
      refresh.disabled = true;
      status.setText("正在从 GitHub 获取量化候选项目…");
      list.empty();
      try {
        const entries = await fetchQuantitativeTop100(force);
        status.setText("已载入 " + entries.length + " 个项目 · Stars 降序 · 缓存最多 10 分钟。");
        entries.forEach((entry, index) => {
          const row = list.createDiv({ cls: "v500-github-top100-item" });
          const heading = row.createDiv({ cls: "v500-resource-card-heading" });
          heading.createEl("strong", { text: "#" + (index + 1) + " " + entry.fullName });
          heading.createEl("span", { text: "★ " + new Intl.NumberFormat().format(entry.stars) });
          row.createEl("p", { text: entry.description });
          row.createEl("p", {
            text: "Forks：" + new Intl.NumberFormat().format(entry.forks) + " · 语言：" + entry.language
              + " · 许可证：" + entry.license + " · 最近推送：" + entry.pushedAt
              + " · " + (entry.archived ? "已归档（谨慎使用）" : "未归档"),
            cls: "setting-item-description",
          });
          const actions = row.createDiv();
          const link = actions.createEl("a", { text: "打开项目", href: entry.url });
          link.setAttribute("target", "_blank");
          link.setAttribute("rel", "noopener noreferrer");
          const download = actions.createEl("button", { text: "下载到 V500 资源中心" });
          download.addEventListener("click", () => { void this.downloadRepository(entry, download); });
        });
      } catch (error) {
        const message = error instanceof Error ? error.message : "未知错误";
        status.setText("排行榜加载失败：" + message + "。GitHub 公共 API 可能限流，请稍后重试。");
        new Notice("V500：量化开源 Top 100 加载失败。");
      } finally {
        refresh.disabled = false;
      }
    };
    refresh.addEventListener("click", () => { void load(true); });
    void load(false);
  }

  private async downloadRepository(entry: QuantEntry, button: HTMLButtonElement): Promise<void> {
    const safeName = entry.fullName.replace("/", "__").replace(/[^A-Za-z0-9_.-]/g, "_");
    const filePath = RESOURCE_ROOT + "/" + safeName + "-" + new Date().toISOString().replace(/[:.]/g, "-") + ".zip";
    const confirmed = window.confirm(
      "下载 " + entry.fullName + " 的 GitHub ZIP 源码包到当前 Vault：\n"
      + filePath + "\n\n许可证：" + entry.license + "。未识别许可证不代表允许再分发。下载后请先检查源码与依赖；V500 不会执行或安装它。继续？",
    );
    if (!confirmed) return;
    button.disabled = true;
    button.setText("下载中…");
    try {
      const archiveUrl = "https://api.github.com/repos/" + entry.fullName + "/zipball";
      const response = await requestUrl({
        url: archiveUrl,
        headers: { Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" },
      });
      if (response.status < 200 || response.status >= 300) throw new Error("GitHub 下载返回 HTTP " + response.status);
      const archiveBuffer = response.arrayBuffer;
      const bytes = new Uint8Array(archiveBuffer);
      if (bytes.length < 4 || bytes[0] !== 0x50 || bytes[1] !== 0x4b) throw new Error("下载内容不是有效 ZIP 文件。");
      if (bytes.length > MAX_ARCHIVE_BYTES) throw new Error("源码包超过 50 MB 安全上限；请在 GitHub 页面手动查看。");
      const adapter = this.app.vault.adapter;
      for (const directory of ["V500", "V500/Resources", RESOURCE_ROOT]) {
        if (!(await adapter.exists(directory))) await adapter.mkdir(directory);
      }
      if (await adapter.exists(filePath)) throw new Error("目标文件已存在，为避免覆盖已取消下载。");
      await adapter.writeBinary(filePath, archiveBuffer);
      new Notice("已保存量化源码包：" + filePath, 8000);
      button.setText("已下载到 V500");
    } catch (error) {
      const message = error instanceof Error ? error.message : "未知错误";
      new Notice("下载失败：" + message, 10000);
      button.disabled = false;
      button.setText("下载到 V500 资源中心");
    }
  }

  onClose(): void { this.contentEl.empty(); }
}
