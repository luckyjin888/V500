import { App, Modal, Notice, requestUrl } from "obsidian";

interface GithubVideoItem {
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
interface GithubVideoPayload { items?: unknown; total_count?: unknown; incomplete_results?: unknown; }
interface VideoEntry {
  fullName: string;
  url: string;
  description: string;
  stars: number;
  forks: number;
  language: string;
  license: string;
  pushedAt: string;
  archived: boolean;
  category: string;
}
const CACHE_MS = 10 * 60 * 1000;
const MIN_SEARCH_INTERVAL_MS = 60 * 1000;
let lastSearchAt = 0;
let inFlightSearch: Promise<VideoEntry[]> | null = null;
let cacheAt = 0;
let cache: VideoEntry[] = [];

function categoryFor(value: string): string {
  const text = value.toLowerCase();
  if (/text.to.video|image.to.video|video generation|generative video|diffusion|wan2|hunyuanvideo|ltx.video|cogvideo/.test(text)) return "AI 视频生成";
  if (/avatar|talking head|digital human|lip.?sync|face.?swap/.test(text)) return "数字人 / 口型同步";
  if (/subtitle|caption|transcri|speech.to.text|whisper|tts|voiceover|dubbing/.test(text)) return "字幕 / 配音 / 转录";
  if (/ffmpeg|video edit|editor|剪辑|render|moviepy/.test(text)) return "自动剪辑 / 渲染";
  if (/workflow|comfyui|agent|automation|pipeline|batch/.test(text)) return "视频自动化工作流";
  if (/stream|live|broadcast|record|screen.?capture/.test(text)) return "录制 / 直播 / 流媒体";
  return "视频工具 / 其他";
}

function normalize(value: unknown): VideoEntry | null {
  if (!value || typeof value !== "object") return null;
  const item = value as GithubVideoItem;
  if (typeof item.full_name !== "string" || !/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(item.full_name)) return null;
  if (typeof item.html_url !== "string") return null;
  let url: URL;
  try { url = new URL(item.html_url); } catch { return null; }
  if (url.protocol !== "https:" || url.hostname !== "github.com"
      || url.pathname.replace(/\/$/, "") !== "/" + item.full_name) return null;
  const license = item.license && typeof item.license === "object"
    ? (typeof item.license.spdx_id === "string" && item.license.spdx_id !== "NOASSERTION"
      ? item.license.spdx_id
      : typeof item.license.name === "string" ? item.license.name : "未识别")
    : "未识别";
  const description = typeof item.description === "string" ? item.description : "暂无项目说明";
  return {
    fullName: item.full_name,
    url: url.toString(),
    description,
    stars: typeof item.stargazers_count === "number" ? item.stargazers_count : 0,
    forks: typeof item.forks_count === "number" ? item.forks_count : 0,
    language: typeof item.language === "string" ? item.language : "未标注",
    license,
    pushedAt: typeof item.pushed_at === "string" ? item.pushed_at.slice(0, 10) : "未知",
    archived: item.archived === true,
    category: categoryFor(item.full_name + " " + description),
  };
}

export async function fetchAutomatedVideoTop100(forceRefresh = false): Promise<VideoEntry[]> {
  if (!forceRefresh && cache.length === 100 && Date.now() - cacheAt < CACHE_MS) return cache;
  if (inFlightSearch) return inFlightSearch;
  if (Date.now() - lastSearchAt < MIN_SEARCH_INTERVAL_MS) {
    if (cache.length === 100) return cache;
    throw new Error("GitHub 搜索刷新过于频繁；请至少间隔 60 秒再试。");
  }
  lastSearchAt = Date.now();
  const pending = (async (): Promise<VideoEntry[]> => {
  // GitHub Search allows at most five boolean operators per query. Split the
  // broad discovery vocabulary into four bounded requests, then merge by repo.
  const queries = [
    '"AI video" OR "video generation" OR "video generator" OR "video maker" OR "video creation" OR "video production"',
    '"video synthesis" OR "text-to-video" OR "image-to-video" OR "video editing" OR "video automation" OR "video agent"',
    '"video workflow" OR "automated video" OR "video summarization" OR "video translation" OR "subtitle generation" OR "talking avatar"',
    '"digital human" OR "lip sync" OR "voice cloning" OR "screen recording" OR "FFmpeg automation" OR FFmpeg',
  ];
  const groups = await Promise.all(queries.map(async (query) => {
    if (query.length > 256 || (query.match(/\b(?:AND|OR|NOT)\b/g) || []).length > 5) {
      throw new Error("视频榜单搜索条件超过 GitHub API 限制。");
    }
    const response = await requestUrl({
      url: "https://api.github.com/search/repositories?q=" + encodeURIComponent(query) + "&sort=stars&order=desc&per_page=100&page=1",
      headers: { Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" },
    });
    if (response.status < 200 || response.status >= 300) throw new Error("GitHub 搜索 API 返回 HTTP " + response.status);
    const payload = response.json as GithubVideoPayload;
    if (payload.incomplete_results === true) throw new Error("GitHub 搜索结果不完整；为避免错误排名，请稍后刷新。");
    if (!Array.isArray(payload.items)) throw new Error("GitHub 返回的数据格式不正确。");
    return payload.items.map(normalize).filter((entry): entry is VideoEntry => entry !== null);
  }));
  const unique = new Map<string, VideoEntry>();
  for (const group of groups) {
    for (const entry of group) {
      const previous = unique.get(entry.fullName);
      if (!previous || entry.stars > previous.stars) unique.set(entry.fullName, entry);
    }
  }
  const entries = Array.from(unique.values())
    .sort((a, b) => b.stars - a.stars || a.fullName.localeCompare(b.fullName)).slice(0, 100);
  if (entries.length !== 100) throw new Error("GitHub 当前只返回 " + entries.length + " 个有效视频自动化候选仓库，未达到 100 个；请稍后刷新。");
  cache = entries;
  cacheAt = Date.now();
  return entries;
  })();
  inFlightSearch = pending;
  try {
    return await pending;
  } finally {
    if (inFlightSearch === pending) inFlightSearch = null;
  }
}

export class AutomatedVideoOpenSourceLeaderboardModal extends Modal {
  constructor(app: App) { super(app); }

  onOpen(): void {
    this.contentEl.empty();
    this.contentEl.createEl("h2", { text: "全球自动化视频开源项目 Stars Top 100" });
    this.contentEl.createEl("p", {
      text: "按 GitHub 公开仓库搜索结果中的 Stars 降序排列。检索范围覆盖 AI 文生视频 / 图生视频、视频生成、自动剪辑、视频 Agent 与工作流、数字人、字幕配音和 FFmpeg 自动化等关键词；类别为基于名称与简介的自动归类。此榜是关键词候选榜，不代表生成效果、商用能力、代码质量或安全审计。请打开项目核验实际功能、模型权重要求和许可证。",
      cls: "setting-item-description",
    });
    this.contentEl.createEl("p", {
      text: "源码导入暂时关闭：Obsidian 当前公开下载接口会在返回前缓冲完整响应，无法保证接收过程中的内存上限。你仍可查看排行榜并打开 GitHub 原项目；待获得经过桌面端和移动端验证的安全流式下载方案后再恢复导入。",
      cls: "setting-item-description",
    });
    const refresh = this.contentEl.createEl("button", { text: "刷新视频自动化排行榜" });
    const status = this.contentEl.createEl("p", { text: "正在获取自动化视频开源项目前 100 名…", cls: "setting-item-description" });
    const list = this.contentEl.createDiv({ cls: "v500-github-top100-list" });
    const load = async (force: boolean): Promise<void> => {
      refresh.disabled = true;
      status.setText("正在从 GitHub 获取视频自动化候选项目…");
      list.empty();
      try {
        const entries = await fetchAutomatedVideoTop100(force);
        status.setText("已载入 " + entries.length + " 个项目 · Stars 降序 · 缓存最多 10 分钟。");
        entries.forEach((entry, index) => {
          const row = list.createDiv({ cls: "v500-github-top100-item" });
          const heading = row.createDiv({ cls: "v500-resource-card-heading" });
          heading.createEl("strong", { text: "#" + (index + 1) + " " + entry.fullName });
          heading.createEl("span", { text: "★ " + new Intl.NumberFormat().format(entry.stars) });
          row.createEl("p", { text: entry.description });
          row.createEl("p", {
            text: "类别：" + entry.category + " · Forks：" + new Intl.NumberFormat().format(entry.forks)
              + " · 语言：" + entry.language + " · 许可证：" + entry.license + " · 最近推送：" + entry.pushedAt
              + " · " + (entry.archived ? "已归档（谨慎使用）" : "未归档"),
            cls: "setting-item-description",
          });
          const actions = row.createDiv();
          const link = actions.createEl("a", { text: "打开项目", href: entry.url });
          link.setAttribute("target", "_blank");
          link.setAttribute("rel", "noopener noreferrer");
          const download = actions.createEl("button", { text: "源码导入暂不可用（安全限制）" });
          download.disabled = true;
          download.setAttribute("aria-label", "源码导入暂时关闭；请打开 GitHub 原项目查看或下载");

        });
      } catch (error) {
        const message = error instanceof Error ? error.message : "未知错误";
        status.setText("排行榜加载失败：" + message + "。GitHub 公共 API 可能限流，请稍后重试。");
        new Notice("V500：自动化视频 Top 100 加载失败。");
      } finally {
        refresh.disabled = false;
      }
    };
    refresh.addEventListener("click", () => { void load(true); });
    void load(false);
  }

  onClose(): void { this.contentEl.empty(); }
}
