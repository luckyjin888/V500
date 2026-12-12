import { App, Modal, Notice, requestUrl } from "obsidian";

interface GithubSearchItem {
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
interface GithubSearchPayload { items?: unknown; }
interface GithubEntry {
  fullName: string; url: string; description: string; stars: number; forks: number;
  language: string; license: string; pushedAt: string; archived: boolean;
}
const CACHE_TTL_MS = 10 * 60 * 1000;
let cachedAt = 0;
let cachedEntries: GithubEntry[] = [];

function normalizeEntry(value: unknown): GithubEntry | null {
  if (!value || typeof value !== "object") return null;
  const item = value as GithubSearchItem;
  if (typeof item.full_name !== "string" || typeof item.html_url !== "string") return null;
  let url: URL;
  try { url = new URL(item.html_url); } catch { return null; }
  if (url.protocol !== "https:" || url.hostname !== "github.com") return null;
  const license = item.license && typeof item.license === "object"
    ? (typeof item.license.spdx_id === "string" && item.license.spdx_id !== "NOASSERTION"
      ? item.license.spdx_id
      : typeof item.license.name === "string" ? item.license.name : "未识别")
    : "未识别";
  return {
    fullName: item.full_name, url: url.toString(),
    description: typeof item.description === "string" ? item.description : "暂无项目说明",
    stars: typeof item.stargazers_count === "number" ? item.stargazers_count : 0,
    forks: typeof item.forks_count === "number" ? item.forks_count : 0,
    language: typeof item.language === "string" ? item.language : "未标注",
    license,
    pushedAt: typeof item.pushed_at === "string" ? item.pushed_at.slice(0, 10) : "未知",
    archived: item.archived === true,
  };
}

export async function fetchGithubStarsTop100(forceRefresh = false): Promise<GithubEntry[]> {
  if (!forceRefresh && cachedEntries.length === 100 && Date.now() - cachedAt < CACHE_TTL_MS) return cachedEntries;
  const response = await requestUrl({
    url: "https://api.github.com/search/repositories?q=stars%3A%3E0&sort=stars&order=desc&per_page=100&page=1",
    headers: { Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" },
  });
  if (response.status < 200 || response.status >= 300) throw new Error("GitHub 搜索 API 返回 HTTP " + response.status);
  const payload = response.json as GithubSearchPayload;
  if (!Array.isArray(payload.items)) throw new Error("GitHub 返回的数据格式不正确。");
  const entries = payload.items.map(normalizeEntry).filter((entry): entry is GithubEntry => entry !== null)
    .sort((a, b) => b.stars - a.stars || a.fullName.localeCompare(b.fullName)).slice(0, 100);
  if (entries.length !== 100) throw new Error("GitHub 只返回了 " + entries.length + " 个有效仓库，未达到前 100 条；请稍后重试。");
  cachedEntries = entries;
  cachedAt = Date.now();
  return entries;
}

export class GithubStarsLeaderboardModal extends Modal {
  constructor(app: App) { super(app); }
  onOpen(): void {
    this.contentEl.empty();
    this.contentEl.addClass("v500-adminlte-modal");
    this.contentEl.createEl("h2", { text: "GitHub 全球 Stars 前 100" });
    this.contentEl.createEl("p", {
      text: "按 GitHub Search API 返回的公开仓库 Star 数从高到低排序。Stars 代表社区关注度，不代表质量、安全、维护或推荐结论；许可证请逐项核验。榜单包含已归档仓库。",
      cls: "setting-item-description",
    });
    const refresh = this.contentEl.createEl("button", { text: "刷新排行榜" });
    const status = this.contentEl.createEl("p", { text: "正在从 GitHub 获取前 100 名…", cls: "setting-item-description" });
    const list = this.contentEl.createDiv({ cls: "v500-github-top100-list" });
    const load = async (force: boolean): Promise<void> => {
      refresh.disabled = true; status.setText("正在从 GitHub 获取前 100 名…"); list.empty();
      try {
        const entries = await fetchGithubStarsTop100(force);
        status.setText("共显示 " + entries.length + " 个公开仓库 · Stars 降序 · 内存缓存最多 10 分钟。");
        entries.forEach((entry, index) => {
          const row = list.createDiv({ cls: "v500-github-top100-item" });
          const heading = row.createDiv({ cls: "v500-resource-card-heading" });
          heading.createEl("strong", { text: "#" + (index + 1) + " " + entry.fullName });
          heading.createEl("span", { text: "★ " + new Intl.NumberFormat().format(entry.stars) });
          row.createEl("p", { text: entry.description });
          row.createEl("p", {
            text: "Forks：" + new Intl.NumberFormat().format(entry.forks) + " · 语言：" + entry.language + " · 许可证：" + entry.license + " · 最近推送：" + entry.pushedAt + " · " + (entry.archived ? "已归档" : "未归档"),
            cls: "setting-item-description",
          });
          const link = row.createEl("a", { text: "打开 GitHub 仓库", href: entry.url });
          link.setAttribute("target", "_blank"); link.setAttribute("rel", "noopener noreferrer");
        });
      } catch (error) {
        const message = error instanceof Error ? error.message : "未知错误";
        status.setText("排行榜加载失败：" + message + "。GitHub 公共 API 可能限流，请稍后重试。");
        new Notice("V500：GitHub Stars 前 100 加载失败。");
      } finally { refresh.disabled = false; }
    };
    refresh.addEventListener("click", () => { void load(true); });
    void load(false);
  }
  onClose(): void { this.contentEl.empty();
    this.contentEl.addClass("v500-adminlte-modal"); }
}
