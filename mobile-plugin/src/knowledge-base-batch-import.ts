import { App, Modal, Notice, requestUrl } from "obsidian";

export interface KnowledgeBaseSource {
  id: string;
  name: string;
  source_url: string;
  official_url: string;
  license: string;
}
interface GitHubRepository { default_branch: string; archived: boolean; }
interface GitTreeEntry { path: string; type: string; mode: string; size?: number; sha: string; }
interface GitTree { truncated: boolean; tree: GitTreeEntry[]; }
interface ImportPlan {
  source: KnowledgeBaseSource;
  owner: string;
  repo: string;
  branch: string;
  license: string;
  files: GitTreeEntry[];
  totalBytes: number;
  destination: string;
  status: HTMLElement;
  progress: HTMLProgressElement;
  progressText: HTMLElement;
}
const MAX_FILES = 250;
const MAX_FILE_BYTES = 5 * 1024 * 1024;
const MAX_TOTAL_BYTES = 25 * 1024 * 1024;
const ALLOWED_EXTENSIONS = new Set([
  ".md", ".canvas", ".txt", ".csv", ".json", ".yaml", ".yml",
  ".png", ".jpg", ".jpeg", ".gif", ".webp", ".pdf",
]);
const API_HEADERS = { Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" };

function parseRepository(value: string): { owner: string; repo: string } | null {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.hostname !== "github.com") return null;
    const parts = url.pathname.split("/").filter(Boolean);
    if (parts.length !== 2 || !/^[A-Za-z0-9_.-]+$/.test(parts[0]) || !/^[A-Za-z0-9_.-]+$/.test(parts[1])) return null;
    return { owner: parts[0], repo: parts[1].replace(/\.git$/i, "") };
  } catch { return null; }
}
function safePath(path: string): boolean {
  const parts = path.split("/");
  return parts.length > 0 && parts.every((part) =>
    Boolean(part) && part !== "." && part !== ".." && !part.startsWith(".")
    && !/[\\\\:*?"<>|]/.test(part),
  );
}
function extension(path: string): string {
  const name = path.split("/").pop() || "";
  const dot = name.lastIndexOf(".");
  return dot >= 0 ? name.slice(dot).toLowerCase() : "";
}
function slug(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 64) || "knowledge-base";
}
async function gitBlobSha(bytes: Uint8Array): Promise<string> {
  const header = new TextEncoder().encode(`blob ${bytes.byteLength}\0`);
  const payload = new Uint8Array(header.byteLength + bytes.byteLength);
  payload.set(header);
  payload.set(bytes, header.byteLength);
  const digest = await crypto.subtle.digest("SHA-1", payload);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export class KnowledgeBaseBatchImportModal extends Modal {
  constructor(app: App, private readonly sources: KnowledgeBaseSource[]) { super(app); }

  onOpen(): void {
    const { contentEl } = this;
    contentEl.empty();
    contentEl.createEl("h2", { text: "V500 批量获取知识库" });
    contentEl.createEl("p", {
      text: "一次预检全部所选资源，并在一个确认后依次导入。仅支持公开 GitHub 仓库、GitHub 可核验的 SPDX 许可证及允许的文件类型；网站目录、未知许可证、超限仓库会跳过，不覆盖现有文件。",
      cls: "setting-item-description",
    });
    const list = contentEl.createDiv();
    const overallProgress = contentEl.createEl("progress", { attr: { max: "100", value: "0" } });
    const overallProgressText = contentEl.createEl("p", { text: "等待预检所选知识库。", cls: "setting-item-description" });
    for (const source of this.sources) {
      const row = list.createDiv();
      row.createEl("strong", { text: source.name });
      row.createEl("p", { text: source.source_url || source.official_url, cls: "setting-item-description" });
    }
    const run = contentEl.createEl("button", { text: `预检并一次性导入所选知识库（${this.sources.length}）` });
    const cancel = contentEl.createEl("button", { text: "取消导入" });
    cancel.disabled = true;
    let cancelRequested = false;
    cancel.addEventListener("click", () => {
      cancelRequested = true;
      cancel.disabled = true;
      cancel.setText("已请求取消；等待当前文件请求结束…");
    });
    run.disabled = this.sources.length === 0;
    run.addEventListener("click", async () => {
      run.disabled = true;
      const plans: ImportPlan[] = [];
      let skipped = 0;
      for (const source of this.sources) {
        const status = list.createEl("p", { text: `${source.name}：正在核验来源、许可证和文件清单…`, cls: "setting-item-description" });
        const progress = list.createEl("progress", { attr: { max: "100", value: "0" } });
        const progressText = list.createEl("p", { text: "等待下载。", cls: "setting-item-description" });
        try {
          const parsed = parseRepository(source.source_url) || parseRepository(source.official_url);
          if (!parsed) throw new Error("不是可识别的 GitHub 仓库地址；仅可批量导入公开 GitHub 仓库。");
          const base = `https://api.github.com/repos/${parsed.owner}/${parsed.repo}`;
          const repositoryResponse = await requestUrl({ url: base, headers: API_HEADERS });
          if (repositoryResponse.status !== 200) throw new Error(`GitHub 仓库信息请求失败（HTTP ${repositoryResponse.status}）。`);
          const repository = repositoryResponse.json as GitHubRepository;
          if (repository.archived) throw new Error("仓库已归档，停止自动导入。");
          const licenseResponse = await requestUrl({ url: `${base}/license`, headers: API_HEADERS });
          if (licenseResponse.status !== 200) throw new Error("无法从 GitHub 核验仓库许可证。");
          const license = (licenseResponse.json as { license?: { spdx_id?: string | null } }).license?.spdx_id;
          if (!license || license === "NOASSERTION" || license === "OTHER") throw new Error("许可证未知或无法识别，停止自动导入。");
          const treeResponse = await requestUrl({
            url: `${base}/git/trees/${encodeURIComponent(repository.default_branch)}?recursive=1`,
            headers: API_HEADERS,
          });
          if (treeResponse.status !== 200) throw new Error(`GitHub 文件目录读取失败（HTTP ${treeResponse.status}）。`);
          const tree = treeResponse.json as GitTree;
          if (tree.truncated) throw new Error("仓库文件树过大，GitHub 返回截断结果，停止导入。");
          const files = tree.tree.filter((entry) => entry.type === "blob" && entry.mode === "100644"
            && safePath(entry.path) && ALLOWED_EXTENSIONS.has(extension(entry.path)));
          if (files.length === 0) throw new Error("仓库中没有受支持的知识库文件。");
          if (files.length > MAX_FILES) throw new Error(`文件数 ${files.length} 超过上限 ${MAX_FILES}。`);
          const totalBytes = files.reduce((sum, file) => sum + (file.size || 0), 0);
          if (files.some((file) => !Number.isSafeInteger(file.size) || (file.size || 0) > MAX_FILE_BYTES)
              || totalBytes > MAX_TOTAL_BYTES) throw new Error("文件大小超过单文件 5 MB 或总计 25 MB 的安全限制。");
          const destination = `V500/Knowledge-Bases/${slug(source.id)}`;
          if (await this.app.vault.adapter.exists(destination)) throw new Error(`目标目录已存在：${destination}。为防止覆盖，请先手动检查或改名。`);
          progress.max = Math.max(totalBytes, 1);
          progress.value = 0;
          progressText.setText(`预检通过；等待下载并校验 0 / ${totalBytes.toLocaleString()} 字节。`);
          plans.push({ source, owner: parsed.owner, repo: parsed.repo, branch: repository.default_branch, license, files, totalBytes, destination, status, progress, progressText });
          status.setText(`预检通过：${files.length} 个文件 · ${(totalBytes / 1024 / 1024).toFixed(2)} MB · ${license}`);
        } catch (error) {
          status.setText(`跳过：${error instanceof Error ? error.message : "未知错误"}`);
          skipped += 1;
        }
      }
      if (plans.length === 0) {
        list.createEl("p", { text: `没有可安全导入的知识库；跳过 ${skipped} 个。` });
        run.setText("预检完成，无可导入项");
        new Notice(`V500 知识库预检结束：可导入 0，跳过 ${skipped}。`, 10000);
        return;
      }
      const totalFiles = plans.reduce((sum, plan) => sum + plan.files.length, 0);
      const totalBytes = plans.reduce((sum, plan) => sum + plan.totalBytes, 0);
      overallProgress.max = Math.max(totalBytes, 1);
      overallProgress.value = 0;
      overallProgressText.setText(`下载 / 校验进度：0 / ${totalBytes.toLocaleString()} 字节 · ${plans.length} 个知识库待处理。`);
      const summary = plans.map((plan) => `${plan.source.name}（${plan.license}，${plan.files.length} 文件，${(plan.totalBytes / 1024 / 1024).toFixed(2)} MB）`).join("\\n");
      if (!window.confirm(
        `V500 将一次性导入以下 ${plans.length} 个知识库：\\n\\n${summary}\\n\\n合计：${totalFiles} 个文件，${(totalBytes / 1024 / 1024).toFixed(2)} MB。\\n目标目录：当前 Vault/V500/Knowledge-Bases/\\n只导入允许的文件类型；逐文件校验 Git SHA-1；任何已存在目标均跳过，不覆盖文件。每个知识库独立处理，失败不会撤销已成功项目。\\n\\n确认开始？`,
      )) {
        for (const plan of plans) plan.status.setText("预检通过；用户取消导入");
        run.setText("已取消");
        return;
      }
      cancel.disabled = false;
      let imported = 0;
      let totalDownloadedBytes = 0;
      for (let planIndex = 0; planIndex < plans.length; planIndex += 1) {
        const plan = plans[planIndex];
        if (cancelRequested) {
          const notStarted = plans.slice(planIndex);
          for (const remaining of notStarted) {
            remaining.status.setText("用户取消；此知识库未开始导入。");
            remaining.progressText.setText("未开始。");
          }
          skipped += notStarted.length;
          break;
        }
        const { source, owner, repo, branch, license, files, destination, status } = plan;
        const adapter = this.app.vault.adapter;
        const createdDirectories: string[] = [];
        const createdFiles: string[] = [];
        let written = 0;
        let downloadedBytes = 0;
        try {
          status.setText(`正在下载并校验 ${files.length} 个文件…`);
          for (const directory of ["V500", "V500/Knowledge-Bases", destination]) {
            if (!(await adapter.exists(directory))) {
              await adapter.mkdir(directory);
              createdDirectories.push(directory);
            }
          }
          for (const file of files) {
            if (cancelRequested) throw new Error("用户取消导入。");
            const raw = await requestUrl({
              url: `https://raw.githubusercontent.com/${owner}/${repo}/${encodeURIComponent(branch)}/${file.path.split("/").map(encodeURIComponent).join("/")}`,
              headers: { Accept: "application/octet-stream" },
            });
            if (raw.status !== 200) throw new Error(`下载失败：${file.path}（HTTP ${raw.status}）。`);
            if (cancelRequested) throw new Error("用户取消导入；当前文件请求已结束，尚未写入此文件。");
            const bytes = new Uint8Array(raw.arrayBuffer);
            if (bytes.byteLength !== file.size) throw new Error(`文件大小校验失败：${file.path}。`);
            if (await gitBlobSha(bytes) !== file.sha) throw new Error(`Git 对象 SHA-1 校验失败：${file.path}。`);
            let parent = destination;
            for (const segment of file.path.split("/").slice(0, -1)) {
              parent += `/${segment}`;
              if (!(await adapter.exists(parent))) {
                await adapter.mkdir(parent);
                createdDirectories.push(parent);
              }
            }
            const outputPath = `${destination}/${file.path}`;
            createdFiles.push(outputPath);
            await adapter.writeBinary(outputPath, bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer);
            written += 1;
            downloadedBytes += bytes.byteLength;
            totalDownloadedBytes += bytes.byteLength;
            plan.progress.max = Math.max(plan.totalBytes, 1);
            plan.progress.value = Math.min(downloadedBytes, plan.totalBytes);
            plan.progressText.setText(`已下载并校验：${downloadedBytes.toLocaleString()} / ${plan.totalBytes.toLocaleString()} 字节 · ${written}/${files.length} 个文件`);
            overallProgress.value = Math.min(totalDownloadedBytes, totalBytes);
            overallProgressText.setText(`下载 / 校验进度：${totalDownloadedBytes.toLocaleString()} / ${totalBytes.toLocaleString()} 字节 · ${written} 个文件已处理`);
            status.setText(`正在导入：${written}/${files.length}`);
          }
          if (cancelRequested) throw new Error("用户取消导入；正在清理本知识库已创建的文件。");
          const infoPath = `${destination}/V500-IMPORT-INFO.md`;
          createdFiles.push(infoPath);
          await adapter.write(infoPath,
            `# ${source.name}\\n\\n- Source: https://github.com/${owner}/${repo}\\n- License: ${license}\\n- Imported: ${new Date().toISOString()}\\n- Files: ${written}\\n\\nThis import contains only supported file types. Review upstream attribution and any external assets/links.`);
          status.setText(`导入成功：${written} 个文件 · ${license} · ${destination}`);
          plan.progress.value = plan.totalBytes;
          plan.progressText.setText(`全部文件已下载并校验：${downloadedBytes.toLocaleString()} 字节。`);
          imported += 1;
        } catch (error) {
          for (const outputPath of createdFiles.reverse()) {
            try { await adapter.remove(outputPath); } catch { /* retain leftovers for manual recovery */ }
          }
          for (const directory of createdDirectories.reverse()) {
            try { await adapter.rmdir(directory, false); } catch { /* retain non-empty folders for manual recovery */ }
          }
          status.setText(cancelRequested
            ? "用户取消导入（已尝试清理本次创建内容）。"
            : `导入失败（已尝试清理本次创建内容）：${error instanceof Error ? error.message : "未知错误"}`);
          plan.progressText.setText(`已接收并校验 ${downloadedBytes.toLocaleString()} 字节；本知识库导入失败。`);
          skipped += 1;
        }
      }
      list.createEl("p", { text: `批量获取完成：成功 ${imported} 个，跳过或失败 ${skipped} 个。文件位于当前 Vault 的 V500/Knowledge-Bases/。` });
      run.setText(cancelRequested ? "批量获取已取消" : "批量获取已完成");
      cancel.disabled = true;
      overallProgressText.setText(`${cancelRequested ? "已取消" : "批量任务结束"}：${totalDownloadedBytes.toLocaleString()} / ${totalBytes.toLocaleString()} 字节已下载并校验；成功 ${imported} 个。`);
      new Notice(`V500 知识库批量获取完成：成功 ${imported}，跳过 / 失败 ${skipped}。`, 12000);
    });
  }
}
