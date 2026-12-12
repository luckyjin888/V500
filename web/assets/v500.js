(() => {
  const titles = {
    home: ["首页总览", "发现、比较和管理有用的数字资源"],
    plugins: ["插件", "查看 V500 的插件目录和安装适配器"],
    knowledge: ["知识库", "发现专业文档、资料集合和学习资源"],
    resources: ["其他数字资源", "发现开源项目、AI 服务、软件、工作流、数据集和模板"],
    library: ["我的资源库", "管理本地收藏和资源比较清单"],
    settings: ["设置与说明", "了解 V500 的类别、证据和隐私边界"]
  };
  const labels = {
    "knowledge-base": "知识库", "obsidian-knowledge-base": "Obsidian 知识库",
    "open-source-project": "开源项目", "ai-model-service": "AI 模型与服务",
    "software-tool": "软件与工具", "workflow-agent": "工作流与智能体",
    dataset: "数据集", "template-resource": "模板与资源包"
  };
  let resources = [];
  const readSet = key => { try { return new Set(JSON.parse(localStorage.getItem(key) || "[]")); } catch { return new Set(); } };
  let saved = readSet("v500-saved");
  let compared = readSet("v500-compared");
  const persist = () => {
    localStorage.setItem("v500-saved", JSON.stringify([...saved]));
    localStorage.setItem("v500-compared", JSON.stringify([...compared]));
  };
  const esc = value => String(value ?? "").replace(/[&<>"']/g, ch => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
  const card = item => {
    const isSaved = saved.has(item.id), isCompared = compared.has(item.id);
    const rank = item.editorial_rank ? `<span class="badge text-bg-light">编辑精选入口 ${item.editorial_rank}</span>` : "";
    const evidence = item.evidence_status || "待核验";
    return `<div class="col-md-6 col-xl-4"><div class="card h-100 resource-card"><div class="card-body d-flex flex-column"><div class="d-flex justify-content-between gap-2 mb-2"><span class="badge text-bg-primary">${esc(labels[item.type] || item.type)}</span>${rank}</div><h5>${esc(item.name)}</h5><p class="text-secondary small flex-grow-1">${esc(item.summary)}</p><div class="small text-secondary mb-2">行业：${esc((item.industries || []).join("、"))}</div><div class="small text-secondary mb-3">许可：${esc(item.license || "未知")} · 价格：${esc(item.pricing || "未知")}</div><div class="small text-secondary mb-3">证据：${esc(evidence)}</div><div class="d-flex flex-wrap gap-2 mt-auto"><a class="btn btn-sm btn-primary" href="${esc(item.official_url)}" target="_blank" rel="noopener noreferrer">官方网站</a><button class="btn btn-sm ${isSaved ? "btn-warning" : "btn-outline-secondary"}" data-save="${esc(item.id)}">${isSaved ? "已收藏" : "收藏"}</button><button class="btn btn-sm ${isCompared ? "btn-info" : "btn-outline-secondary"}" data-compare="${esc(item.id)}">${isCompared ? "已加入比较" : "加入比较"}</button></div></div></div></div>`;
  };
  const render = (target, list) => { const el=document.getElementById(target); if(el) el.innerHTML=list.length ? list.map(card).join("") : '<div class="col-12"><div class="card"><div class="card-body text-secondary">暂无匹配资源。</div></div></div>'; };
  const other = () => resources.filter(x => !["knowledge-base","obsidian-knowledge-base"].includes(x.type));
  const knowledge = () => resources.filter(x => ["knowledge-base","obsidian-knowledge-base"].includes(x.type));
  const renderHome = () => {
    const types = new Set(resources.map(x=>x.type));
    document.getElementById("summaryCards").innerHTML = [
      ["资源总数", resources.length, "bi-collection"],
      ["知识库", knowledge().length, "bi-journal-richtext"],
      ["其他数字资源", other().length, "bi-grid"],
      ["资源类型", types.size, "bi-tags"]
    ].map(([name,count,icon])=>`<div class="col-6 col-xl-3"><div class="info-box"><span class="info-box-icon text-bg-primary"><i class="bi ${icon}"></i></span><div class="info-box-content"><span class="info-box-text">${name}</span><span class="info-box-number">${count}</span></div></div></div>`).join("");
    render("featuredResources", [...resources].sort((a,b)=>(a.editorial_rank||999)-(b.editorial_rank||999)).slice(0,3));
  };
  const fillFilters = () => {
    const industries=[...new Set(resources.flatMap(x=>x.industries||[]))].sort();
    const types=[...new Set(other().map(x=>x.type))].sort();
    document.getElementById("industryFilter").innerHTML='<option value="">全部行业</option>'+industries.map(x=>`<option value="${esc(x)}">${esc(x)}</option>`).join("");
    document.getElementById("typeFilter").innerHTML='<option value="">全部类型</option>'+types.map(x=>`<option value="${esc(x)}">${esc(labels[x]||x)}</option>`).join("");
  };
  const filterOther = () => {
    const q=(document.getElementById("resourceSearch").value||"").trim().toLowerCase();
    const industry=document.getElementById("industryFilter").value, type=document.getElementById("typeFilter").value;
    render("resourceGrid", other().filter(x=>(!q||[x.name,x.summary,...(x.industries||[]),...(x.tasks||[])].join(" ").toLowerCase().includes(q))&&(!industry||(x.industries||[]).includes(industry))&&(!type||x.type===type)));
  };
  const renderComparison = () => {
    const list=resources.filter(x=>compared.has(x.id));
    document.getElementById("comparisonList").innerHTML=list.length ? list.map(x=>`<div class="status-row"><span><strong>${esc(x.name)}</strong><small class="d-block text-secondary">${esc(labels[x.type]||x.type)} · ${esc(x.license||"许可未知")}</small></span><button class="btn btn-sm btn-outline-danger" data-compare="${esc(x.id)}">移除</button></div>`).join("") : '<span class="text-secondary small">还没有选择比较资源。</span>';
  };
  const renderLibrary = () => {
    render("savedResources", resources.filter(x=>saved.has(x.id)));
    renderComparison();
  };
  const navigate = page => {
    if(!titles[page]) return;
    document.querySelectorAll("[data-panel]").forEach(el=>el.classList.toggle("d-none",el.dataset.panel!==page));
    document.querySelectorAll("[data-page]").forEach(el=>el.classList.toggle("active",el.dataset.page===page));
    document.getElementById("pageTitle").textContent=titles[page][0];
    document.getElementById("pageSubtitle").textContent=titles[page][1];
    if(location.hash!=="#"+page) history.replaceState(null,"","#"+page);
  };
  document.addEventListener("click",event=>{
    const link=event.target.closest("[data-page]");
    if(link){event.preventDefault();navigate(link.dataset.page);}
    const save=event.target.closest("[data-save]");
    if(save){const id=save.dataset.save;saved.has(id)?saved.delete(id):saved.add(id);persist();renderHome();filterOther();renderLibrary();}
    const compare=event.target.closest("[data-compare]");
    if(compare){const id=compare.dataset.compare;if(compared.has(id)) compared.delete(id);else if(compared.size<4) compared.add(id);else {window.alert("比较清单最多选择 4 项。");return;}persist();renderHome();filterOther();renderLibrary();}
  });
  document.getElementById("sidebarToggle").addEventListener("click",()=>document.body.classList.toggle("sidebar-collapse"));
  document.getElementById("resourceSearch").addEventListener("input",filterOther);
  document.getElementById("industryFilter").addEventListener("change",filterOther);
  document.getElementById("typeFilter").addEventListener("change",filterOther);
  document.getElementById("globalSearch").addEventListener("keydown",event=>{if(event.key==="Enter"){document.getElementById("resourceSearch").value=event.target.value;navigate("resources");filterOther();}});
  document.getElementById("searchButton").addEventListener("click",()=>{document.getElementById("resourceSearch").value=document.getElementById("globalSearch").value;navigate("resources");filterOther();});
  document.getElementById("clearCompare").addEventListener("click",()=>{compared.clear();persist();renderLibrary();filterOther();});
  fetch("./data/resources.json").then(response=>{if(!response.ok)throw new Error("资源目录读取失败");return response.json();}).then(data=>{
    resources=Array.isArray(data.resources)?data.resources:[];
    renderHome();fillFilters();filterOther();render("knowledgeResources",knowledge());
    document.getElementById("knowledgeCount").textContent=knowledge().length+" 项";
    document.getElementById("otherCount").textContent=other().length+" 项";
    renderLibrary();
    const initial=location.hash.slice(1);navigate(titles[initial]?initial:"home");
  }).catch(error=>{
    document.getElementById("summaryCards").innerHTML='<div class="col-12"><div class="alert alert-danger">资源目录加载失败。请从仓库根目录启动本地静态服务器，或检查部署是否包含 web/data/resources.json。</div></div>';
    console.error(error);
  });
})();