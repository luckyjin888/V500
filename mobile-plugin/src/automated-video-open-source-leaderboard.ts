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
interface GithubRepository { default_branch: string; archived: boolean; }
interface GithubCommit { sha?: unknown; commit?: { tree?: { sha?: unknown } }; }
interface GitTreeEntry { path: string; type: string; mode: string; size?: number; sha: string; }
interface GitTree { truncated: boolean; tree: GitTreeEntry[]; }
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
const MAX_SOURCE_FILES = 500;
const MAX_SOURCE_FILE_BYTES = 2 * 1024 * 1024;
const MAX_CONFIRMED_SOURCE_FILE_BYTES = 20 * 1024 * 1024;
const MAX_SOURCE_TOTAL_BYTES = 50 * 1024 * 1024;
const activeDownloadDestinations = new Set<string>();
const RESOURCE_ROOT = "V500/Resources/Automated-Video-Open-Source";
const ALLOWED_SOURCE_EXTENSIONS = new Set([
  ".md", ".mdx", ".txt", ".json", ".yaml", ".yml", ".toml", ".ini", ".cfg", ".xml",
  ".py", ".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs", ".html", ".css", ".scss",
  ".sh", ".bash", ".ps1", ".bat", ".cmd", ".go", ".rs", ".java", ".kt", ".swift",
  ".c", ".h", ".cpp", ".hpp", ".cs", ".rb", ".php", ".sql", ".ipynb",
]);
const API_HEADERS = { Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" };

function isSafeSourcePath(path: string): boolean {
  const parts = path.split("/");
  return parts.length > 0 && parts.every((part) =>
    Boolean(part) && part !== "." && part !== ".." && part.length <= 255 && !/[\\:*?"<>|]/.test(part),
  ) && path.length <= 1024
    && !parts.some((part) => ["node_modules", ".git", "vendor", "dist", "build", "__pycache__"].includes(part.toLowerCase()));
}

function sourceExtension(path: string): string {
  const name = path.split("/").pop() || "";
  const dot = name.lastIndexOf(".");
  return dot >= 0 ? name.slice(dot).toLowerCase() : "";
}

async function gitBlobSha(bytes: Uint8Array): Promise<string> {
  const header = new TextEncoder().encode("blob " + bytes.byteLength + "\0");
  const payload = new Uint8Array(header.byteLength + bytes.byteLength);
  payload.set(header);
  payload.set(bytes, header.byteLength);
  const digest = await crypto.subtle.digest("SHA-1", payload);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

/**
 * Read a raw GitHub file as a bounded stream. Fail closed when streaming is
 * unavailable: requestUrl buffers the complete response and cannot enforce
 * a receive-time memory limit.
 */
async function readBoundedRawFile(url: string, maxBytes: number): Promise<Uint8Array> {
  const response = await fetch(url, {
    method: "GET",
    headers: { Accept: "application/octet-stream" },
    cache: "no-store",
    redirect: "error",
  });
  if (!response.ok) throw new Error("源码文件下载失败（HTTP " + response.status + "）。");
  if (!response.body || typeof response.body.getReader !== "function") {
    throw new Error("当前 Obsidian 环境不支持安全的流式下载；为避免整文件进入内存，已停止下载。");
  }
  const contentLength = response.headers.get("content-length");
  if (contentLength !== null) {
    const declaredLength = Number(contentLength);
    if (!Number.isSafeInteger(declaredLength) || declaredLength < 0 || declaredLength > maxBytes) {
      await response.body.cancel();
      throw new Error("源码文件声明大小超过单文件安全上限，已在读取前停止下载。");
    }
  }

  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let receivedBytes = 0;
  try {
    while (true) {
      const result = await reader.read();
      if (result.done) break;
      const chunk = result.value;
      receivedBytes += chunk.byteLength;
      if (receivedBytes > maxBytes) {
        await reader.cancel("V500 per-file byte limit exceeded");
        throw new Error("源码文件实际接收大小超过单文件安全上限，已中止下载。");
      }
      chunks.push(chunk);
    }
  } catch (error) {
    try { await reader.cancel(); } catch { /* stream already closed */ }
    throw error;
  } finally {
    reader.releaseLock();
  }

  const bytes = new Uint8Array(receivedBytes);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  chunks.length = 0;
  return bytes;
}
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
      text: "获取源码会将可识别的代码、文档和配置文件保存到当前 Vault 的 V500/Resources/Automated-Video-Open-Source/。V500 使用可读流逐块接收源码，并在接收过程中执行单文件字节上限；不支持流式读取的环境会停止下载，不会退回整文件缓冲。每个文件下载后校验 Git SHA-1；单文件默认最多 2 MB（用户确认后最多 20 MB）、最多 500 个文件、合计最多 50 MB。不会执行代码或安装插件；模型权重、视频素材和依赖不会自动下载。",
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
          const download = actions.createEl("button", { text: "获取源码到 V500" });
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
    const parts = entry.fullName.split("/");
    const owner = parts[0];
    const repo = parts[1];
    const ownerDirectory = RESOURCE_ROOT + "/" + owner;
    const destination = ownerDirectory + "/" + repo;
    const downloadLockKey = RESOURCE_ROOT;
    if (activeDownloadDestinations.has(downloadLockKey)) {
      new Notice("V500 当前已有源码导入任务，请等待完成后再开始下一个项目。");
      return;
    }
    activeDownloadDestinations.add(downloadLockKey);
    button.disabled = true;
    button.setText("正在检查仓库…");
    const createdDirectories: string[] = [];
    const createdFiles: string[] = [];
    try {
      const base = "https://api.github.com/repos/" + owner + "/" + repo;
      const repositoryResponse = await requestUrl({ url: base, headers: API_HEADERS });
      if (repositoryResponse.status !== 200) throw new Error("GitHub 仓库信息请求失败（HTTP " + repositoryResponse.status + "）。");
      const repository = repositoryResponse.json as GithubRepository;
      if (repository.archived || entry.archived) throw new Error("仓库已归档，停止自动获取源码。");
      const commitResponse = await requestUrl({
        url: base + "/commits/" + encodeURIComponent(repository.default_branch),
        headers: API_HEADERS,
      });
      if (commitResponse.status !== 200) throw new Error("GitHub 分支提交信息读取失败（HTTP " + commitResponse.status + "）。");
      const commit = commitResponse.json as GithubCommit;
      if (typeof commit.sha !== "string" || !/^[a-f0-9]{40}$/i.test(commit.sha)
          || typeof commit.commit?.tree?.sha !== "string" || !/^[a-f0-9]{40}$/i.test(commit.commit.tree.sha)) {
        throw new Error("GitHub 未返回有效的不可变提交和文件树标识。");
      }
      const immutableCommitSha = commit.sha;
      const treeResponse = await requestUrl({
        url: base + "/git/trees/" + commit.commit.tree.sha + "?recursive=1",
        headers: API_HEADERS,
      });
      if (treeResponse.status !== 200) throw new Error("GitHub 文件目录读取失败（HTTP " + treeResponse.status + "）。");
      const tree = treeResponse.json as GitTree;
      if (tree.truncated) throw new Error("GitHub 文件树不完整；为避免漏文件，已停止获取。");
      const reservedPath = "v500-source-info.md";
      const candidates = tree.tree.filter((file) =>
        file.type === "blob" && file.mode === "100644" && isSafeSourcePath(file.path)
        && file.path.toLowerCase() !== reservedPath
        && ALLOWED_SOURCE_EXTENSIONS.has(sourceExtension(file.path)),
      );
      const foldedPaths = new Set<string>();
      for (const file of candidates) {
        const folded = file.path.toLowerCase();
        if (foldedPaths.has(folded)) {
          throw new Error("仓库包含在当前文件系统上大小写冲突的路径，已停止导入：" + file.path);
        }
        foldedPaths.add(folded);
      }
      const nonSourceAssetExtensions = new Set([
        ".mp4", ".mov", ".webm", ".mkv", ".avi", ".mp3", ".wav", ".flac", ".png", ".jpg", ".jpeg",
        ".webp", ".safetensors", ".ckpt", ".pt", ".pth", ".onnx", ".bin", ".zip", ".tar", ".gz",
      ]);
      const excludedAssets = tree.tree.filter((file) =>
        file.type === "blob" && nonSourceAssetExtensions.has(sourceExtension(file.path)),
      );
      const excludedAssetBytes = excludedAssets.reduce((sum, file) => sum + (Number.isSafeInteger(file.size) ? (file.size || 0) : 0), 0);
      const smallFiles = candidates.filter((file) =>
        Number.isSafeInteger(file.size) && (file.size || 0) >= 0 && (file.size || 0) <= MAX_SOURCE_FILE_BYTES,
      );
      const optionalLargeFiles = candidates.filter((file) =>
        Number.isSafeInteger(file.size) && (file.size || 0) > MAX_SOURCE_FILE_BYTES
          && (file.size || 0) <= MAX_CONFIRMED_SOURCE_FILE_BYTES,
      );
      const tooLargeFiles = candidates.filter((file) =>
        !Number.isSafeInteger(file.size) || (file.size || 0) > MAX_CONFIRMED_SOURCE_FILE_BYTES,
      );
      const sizeLabel = (bytes: number): string => bytes >= 1024 * 1024
        ? (bytes / 1024 / 1024).toFixed(2) + " MB"
        : (bytes / 1024).toFixed(1) + " KB";
      const optionalLargeBytes = optionalLargeFiles.reduce((sum, file) => sum + (file.size || 0), 0);
      const includeLarge = optionalLargeFiles.length > 0 && window.confirm(
        "发现较大的源码/文档文件：" + optionalLargeFiles.length + " 个，合计 " + sizeLabel(optionalLargeBytes) + "。"
        + "\n默认单文件限制为 2 MB。若选择“确定”，本次允许这些文件最高 20 MB/个，但总下载量仍不得超过 50 MB。"
        + "\n模型权重、视频素材、数据集和依赖不会纳入本次导入。"
        + "\n\n是否同时下载这些较大的源码/文档文件？",
      );
      const files = includeLarge ? [...smallFiles, ...optionalLargeFiles] : smallFiles;
      const selectedPerFileLimit = includeLarge ? MAX_CONFIRMED_SOURCE_FILE_BYTES : MAX_SOURCE_FILE_BYTES;
      const omittedLarge = candidates.length - files.length;
      if (files.length === 0) throw new Error("没有选择任何符合大小限制的受支持源码文件。");
      if (files.length > MAX_SOURCE_FILES) throw new Error("受支持文件超过 " + MAX_SOURCE_FILES + " 个；请在 GitHub 页面查看完整仓库。");
      const totalBytes = files.reduce((sum, file) => sum + (file.size || 0), 0);
      if (totalBytes > MAX_SOURCE_TOTAL_BYTES) throw new Error("所选源码文件合计超过 50 MB 安全上限；请取消大型文件或改用上游下载方式。");
      const tooLargeBytes = tooLargeFiles.reduce((sum, file) => sum + (file.size || 0), 0);
      const downloadPlanConfirmed = window.confirm(
        "V500 下载内容预览：\n"
        + "预计下载文件：" + files.length + " 个\n"
        + "预计下载总量：" + sizeLabel(totalBytes) + "\n"
        + "将跳过的超大文件：" + (tooLargeFiles.length + (includeLarge ? 0 : optionalLargeFiles.length))
        + " 个（至少 " + sizeLabel(tooLargeBytes + (includeLarge ? 0 : optionalLargeBytes)) + "）\n"
        + "媒体/模型/压缩包等非源码资源：" + excludedAssets.length + " 个（" + sizeLabel(excludedAssetBytes) + "），本次不会下载。\n"
        + "单次最多 500 个文件、总量最多 50 MB。依赖不会自动安装。\n\n"
        + "确认按此方案下载吗？",
      );
      if (!downloadPlanConfirmed) {
        button.disabled = false;
        button.setText("获取源码到 V500");
        return;
      }
      const adapter = this.app.vault.adapter;
      if (await adapter.exists(destination)) throw new Error("目标目录已存在，为避免覆盖已取消获取：" + destination);
      const progress = button.parentElement?.createEl("progress", { attr: { max: String(Math.max(totalBytes, 1)), value: "0" } });
      const progressText = button.parentElement?.createEl("span", { text: "已检查 " + files.length + " 个文件，准备逐个下载和校验…" });
      button.setText("正在获取源码…");
      for (const directory of ["V500", "V500/Resources", RESOURCE_ROOT, ownerDirectory, destination]) {
        if (!(await adapter.exists(directory))) {
          await adapter.mkdir(directory);
          createdDirectories.push(directory);
        }
      }
      let downloadedBytes = 0;
      let completedFiles = 0;
      for (const file of files) {
        if (!/^[a-f0-9]{40}$/i.test(file.sha)) throw new Error("GitHub 返回了无效的不可变 Blob SHA：" + file.path);
        // Pin every raw-file URL to the same immutable commit. Unlike
        // requestUrl, fetch exposes a readable response stream so the byte
        // limit is enforced while receiving data, before the whole file is
        // buffered. Fail closed on environments without stream support.
        const rawUrl = "https://raw.githubusercontent.com/" + owner + "/" + repo + "/" + immutableCommitSha + "/"
          + file.path.split("/").map(encodeURIComponent).join("/");
        const bytes = await readBoundedRawFile(rawUrl, selectedPerFileLimit);
        if (bytes.byteLength !== file.size) {
          throw new Error("源码文件大小与不可变提交中的文件树不一致：" + file.path);
        }
        if (await gitBlobSha(bytes) !== file.sha) throw new Error("Git SHA-1 校验失败：" + file.path);
        let parent = destination;
        for (const segment of file.path.split("/").slice(0, -1)) {
          parent += "/" + segment;
          if (!(await adapter.exists(parent))) {
            await adapter.mkdir(parent);
            createdDirectories.push(parent);
          }
        }
        const outputPath = destination + "/" + file.path;
        createdFiles.push(outputPath);
        await adapter.writeBinary(outputPath, bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer);
        downloadedBytes += bytes.byteLength;
        completedFiles += 1;
        if (progress) progress.value = Math.min(downloadedBytes, totalBytes);
        progressText?.setText("已下载并校验 " + completedFiles + "/" + files.length + " 个文件 · "
          + downloadedBytes.toLocaleString() + "/" + totalBytes.toLocaleString() + " 字节");
      }
      const infoPath = destination + "/V500-SOURCE-INFO.md";
      createdFiles.push(infoPath);
      await adapter.write(infoPath,
        "# " + entry.fullName + "\n\n- GitHub: " + entry.url + "\n- Branch: " + repository.default_branch
        + "\n- Stars at lookup: " + entry.stars + "\n- License: " + entry.license
        + "\n- Retrieved: " + new Date().toISOString() + "\n- Verified files: " + completedFiles
        + "\n- Omitted oversized files: " + omittedLarge
        + "\n\nV500 saved supported source, documentation, and configuration files only. It did not execute code or fetch model weights, media assets, dependencies, or large binary files.\n");
      if (progress) progress.value = Math.max(totalBytes, 1);
      progressText?.setText("源码获取完成：" + completedFiles + " 个文件 · " + (downloadedBytes / 1024 / 1024).toFixed(2)
        + " MB · 跳过超大文件 " + omittedLarge + " 个。");
      button.setText("源码已保存到 V500");
      new Notice("已保存 " + completedFiles + " 个经过校验的源码文件：" + destination, 8000);
    } catch (error) {
      const adapter = this.app.vault.adapter;
      for (const file of createdFiles.reverse()) {
        try { await adapter.remove(file); } catch { /* leave failed cleanup visible for manual recovery */ }
      }
      for (const directory of createdDirectories.reverse()) {
        try { await adapter.rmdir(directory, false); } catch { /* preserve non-empty directories */ }
      }
      const message = error instanceof Error ? error.message : "未知错误";
      new Notice("源码获取失败：" + message, 10000);
      button.disabled = false;
      button.setText("获取源码到 V500");
    } finally {
      activeDownloadDestinations.delete(downloadLockKey);
    }
  }

  onClose(): void { this.contentEl.empty(); }
}
