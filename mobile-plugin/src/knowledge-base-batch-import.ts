import { App, Modal, Notice, requestUrl } from "obsidian";

export interface KnowledgeBaseSource {
  id: string;
  name: string;
  source_url: string;
  official_url: string;
  license: string;
}

interface GitHubRepository {
  default_branch: string;
  size: number;
  archived: boolean;
  license?: { spdx_id?: string | null; name?: string | null } | null;
}
interface GitTreeEntry {
  path: string;
  type: string;
  mode: string;
  size?: number;
  sha: string;
}
interface GitTree {
  truncated: boolean;
  tree: GitTreeEntry[];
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
      text: "支持从公开 GitHub 仓库导入经过许可核验的 Markdown、Canvas、文本、数据和常见附件文件。网站目录、非 GitHub 来源、未知许可证和超出安全限制的仓库会被跳过；不会覆盖已有文件。",
      cls: "setting-item-description",
    });
    const list = contentEl.createDiv();
    for (const source of this.sources) {
      const row = list.createDiv();
      row.createEl("strong", { text: source.name });
      row.createEl("p", { text: source.source_url || source.official_url, cls: "setting-item-description" });
    }
    const run = contentEl.createEl("button", { text: `检查并导入所选知识库（${this.sources.length}）` });
    run.disabled = this.sources.length === 0;
    run.addEventListener("click", async () => {
      run.disabled = true;
      let imported = 0;
      let skipped = 0;
      for (const source of this.sources) {
        const status = list.createEl("p", { text: `${source.name}：正在检查来源、许可证和文件清单…`, cls: "setting-item-description" });
        try {
          const parsed = parseRepository(source.source_url) || parseRepository(source.official_url);
          if (!parsed) throw new Error("不是可识别的 GitHub 仓库地址；请通过资源卡片打开来源。");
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
          const total = files.reduce((sum, file) => sum + (file.size || 0), 0);
          if (files.some((file) => !Number.isSafeInteger(file.size) || (file.size || 0) > MAX_FILE_BYTES)
              || total > MAX_TOTAL_BYTES) throw new Error("文件大小超过单文件 5 MB 或总计 25 MB 的安全限制。");
          const destination = `V500/Knowledge-Bases/${slug(source.id)}`;
          const adapter = this.app.vault.adapter;
          const existing = await adapter.exists(destination);
          if (existing) throw new Error(`目标目录已存在：${destination}。为防止覆盖，请先手动检查或改名。`);
          if (!window.confirm(
            `即将导入：${source.name}\n仓库：${parsed.owner}/${parsed.repo}\n许可证：${license}\n文件：${files.length}\n预计大小：${(total / 1024 / 1024).toFixed(2)} MB\n目标：${destination}\n\n只导入允许的文本和附件格式，不覆盖现有文件。继续？`,
          )) {
            status.setText("用户取消");
            skipped += 1;
            continue;
          }
          status.setText(`许可和清单通过，正在导入 ${files.length} 个文件…`);
          const createdDirectories: string[] = [];
          const createdFiles: string[] = [];
          for (const directory of ["V500", "V500/Knowledge-Bases", destination]) {
            if (!(await adapter.exists(directory))) {
              await adapter.mkdir(directory);
              createdDirectories.push(directory);
            }
          }
          let written = 0;
          try {
            for (const file of files) {
              const raw = await requestUrl({
                url: `https://raw.githubusercontent.com/${parsed.owner}/${parsed.repo}/${encodeURIComponent(repository.default_branch)}/${file.path.split("/").map(encodeURIComponent).join("/")}`,
                headers: { Accept: "application/octet-stream" },
              });
              if (raw.status !== 200) throw new Error(`下载失败：${file.path}（HTTP ${raw.status}）。`);
              const bytes = new Uint8Array(raw.arrayBuffer);
              if (bytes.byteLength !== file.size) throw new Error(`文件大小校验失败：${file.path}。`);
              if (await gitBlobSha(bytes) !== file.sha) throw new Error(`Git 对象 SHA-1 校验失败：${file.path}。`);
              const segments = file.path.split("/");
              let parent = destination;
              for (const segment of segments.slice(0, -1)) {
                parent += `/${segment}`;
                if (!(await adapter.exists(parent))) {
                  await adapter.mkdir(parent);
                  createdDirectories.push(parent);
                }
              }
              const outputPath = `${destination}/${file.path}`;
              createdFiles.push(outputPath);
              await adapter.writeBinary(outputPath, bytes);
              written += 1;
            }
            await adapter.write(`${destination}/V500-IMPORT-INFO.md`,
              `# ${source.name}\n\n- Source: https://github.com/${parsed.owner}/${parsed.repo}\n- License: ${license}\n- Imported: ${new Date().toISOString()}\n- Files: ${written}\n\nThis import contains only supported file types. Review upstream attribution and any external assets/links.`);
            status.setText(`导入成功：${written} 个文件 · 许可证 ${license} · ${destination}`);
            imported += 1;
          } catch (error) {
            // Remove only files/directories created by this transaction; never recursively erase concurrent user content.
            for (const outputPath of createdFiles.reverse()) {
              try { await adapter.remove(outputPath); } catch { /* retain leftovers for manual recovery */ }
            }
            for (const directory of createdDirectories.reverse()) {
              try { await adapter.rmdir(directory, false); } catch { /* retain non-empty folders for manual recovery */ }
            }
            throw error;
          }
        } catch (error) {
          status.setText(`跳过 / 失败：${error instanceof Error ? error.message : "未知错误"}`);
          skipped += 1;
        }
      }
      list.createEl("p", { text: `批量获取完成：成功 ${imported} 个，跳过或失败 ${skipped} 个。文件位于当前 Vault 的 V500/Knowledge-Bases/。` });
      run.setText("批量获取已完成");
      new Notice(`V500 知识库批量获取完成：成功 ${imported}，跳过 / 失败 ${skipped}。`, 12000);
    });
  }
}
