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
const MAX_ARCHIVE_BYTES = 50 * 1024 * 1024;
const RESOURCE_ROOT = "V500/Resources/Automated-Video-Open-Source";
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
  if (url.protocol !== "https:" || url.hostname !== "github.com") return null;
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
  // GitHub Search allows at most five boolean operators per query. Split the
  // broad discovery vocabulary into four bounded requests, then merge by repo.
  const queries = [
    '"AI video" OR "video generation" OR "video generator" OR "video maker" OR "video creation" OR "video production"',
    '"video synthesis" OR "text-to-video" OR "image-to-video" OR "video editing" OR "video automation" OR "video agent"',
    '"video workflow" OR "automated video" OR "video summarization" OR "video translation" OR "subtitle generation" OR "talking avatar"',
    '"digital human" OR "lip sync" OR "voice cloning" OR "screen recording" OR "FFmpeg automation" OR FFmpeg',
  ];
  const groups = await Promise.all(queries.map(async (query) => {
    if (query.length > 256 || (query.match(/\\b(?:AND|OR|NOT)\\b/g) || []).length > 5) {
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
      text: "下载会保存 ZIP 源码包到当前 Vault 的 V500/Resources/Automated-Video-Open-Source/，不会执行代码、安装插件或修改其他 Vault。模型权重、视频素材和依赖通常不包含在源码 ZIP 中。",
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
          const download = actions.createEl("button", { text: "下载到 V500 资源中心" });
          download.addEventListener("click", () => { void this.downloadRepository(entry, download); });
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

  private async downloadRepository(entry: VideoEntry, button: HTMLButtonElement): Promise<void> {
    const safeName = entry.fullName.replace("/", "__").replace(/[^A-Za-z0-9_.-]/g, "_");
    const filePath = RESOURCE_ROOT + "/" + safeName + "-" + new Date().toISOString().replace(/[:.]/g, "-") + ".zip";
    const confirmed = window.confirm(
      "下载 " + entry.fullName + " 的 GitHub ZIP 源码包到当前 Vault：\n"
      + filePath + "\n\n许可证：" + entry.license + "。未识别许可证不代表允许再分发。下载后请先检查源码、模型权重来源与依赖；V500 不会执行或安装它。继续？",
    );
    if (!confirmed) return;
    button.disabled = true;
    button.setText("下载中…");
    try {
      const archiveUrl = "https://api.github.com/repos/" + entry.fullName + "/zipball";
      // requestUrl buffers the entire response. Use the Web Streams API so the
      // byte ceiling is enforced while receiving data, before the full archive
      // can occupy memory or be written into the Vault.
      const response = await fetch(archiveUrl, {
        headers: { Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" },
      });
      if (!response.ok) throw new Error("GitHub 下载返回 HTTP " + response.status);
      const lengthHeader = response.headers.get("content-length");
      const expectedBytes = lengthHeader ? Number(lengthHeader) : 0;
      if (Number.isFinite(expectedBytes) && expectedBytes > MAX_ARCHIVE_BYTES) {
        throw new Error("源码包超过 50 MB 安全上限；下载已在接收前阻止。");
      }
      const reader = response.body?.getReader();
      if (!reader) throw new Error("当前 Obsidian WebView 不支持安全的流式下载；未使用无上限缓冲方式回退。");
      const chunks: Uint8Array[] = [];
      let downloadedBytes = 0;
      const progress = button.parentElement?.createEl("progress", { attr: { max: "100" } });
      const progressText = button.parentElement?.createEl("span", { text: "正在安全接收 ZIP…" });
      if (!expectedBytes && progress) progress.removeAttribute("value");
      try {
        while (true) {
          const part = await reader.read();
          if (part.done) break;
          if (!part.value) continue;
          downloadedBytes += part.value.byteLength;
          if (downloadedBytes > MAX_ARCHIVE_BYTES) {
            await reader.cancel();
            throw new Error("源码包超过 50 MB 安全上限；已在下载过程中停止。");
          }
          chunks.push(part.value);
          if (expectedBytes > 0) {
            if (progress) progress.value = Math.min(99, Math.floor(downloadedBytes / expectedBytes * 100));
            progressText?.setText("下载中：" + (downloadedBytes / 1024 / 1024).toFixed(2) + " / " + (expectedBytes / 1024 / 1024).toFixed(2) + " MB");
          } else {
            progressText?.setText("已下载：" + (downloadedBytes / 1024 / 1024).toFixed(2) + " MB · 总大小未知");
          }
        }
      } catch (error) {
        try { await reader.cancel(); } catch { /* stream already closed */ }
        throw error;
      }
      const archiveBuffer = new Uint8Array(downloadedBytes);
      let offset = 0;
      for (const chunk of chunks) {
        archiveBuffer.set(chunk, offset);
        offset += chunk.byteLength;
      }
      if (progress) progress.value = 100;
      progressText?.setText("下载完成：" + (downloadedBytes / 1024 / 1024).toFixed(2) + " MB · 正在校验 ZIP…");
      const bytes = archiveBuffer;
      if (bytes.length < 4 || bytes[0] !== 0x50 || bytes[1] !== 0x4b) throw new Error("下载内容不是有效 ZIP 文件。");
      if (bytes.length > MAX_ARCHIVE_BYTES) throw new Error("源码包超过 50 MB 安全上限；请在 GitHub 页面手动查看。");
      const adapter = this.app.vault.adapter;
      for (const directory of ["V500", "V500/Resources", RESOURCE_ROOT]) {
        if (!(await adapter.exists(directory))) await adapter.mkdir(directory);
      }
      if (await adapter.exists(filePath)) throw new Error("目标文件已存在，为避免覆盖已取消下载。");
      await adapter.writeBinary(filePath, archiveBuffer.buffer.slice(archiveBuffer.byteOffset, archiveBuffer.byteOffset + archiveBuffer.byteLength) as ArrayBuffer);
      new Notice("已保存视频自动化源码包：" + filePath, 8000);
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
