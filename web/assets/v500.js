(() => {
  const titles = {
    dashboard: ["总览仪表盘", "查看量化系统运行概况和个人账户数据"],
    bots: ["我的机器人", "管理个人名下的量化机器人"],
    strategies: ["策略管理", "管理策略模板和参数配置"],
    trades: ["交易记录", "查询个人交易历史和执行结果"],
    users: ["用户管理", "平台管理员专用的用户与权限管理"],
    servers: ["服务器监控", "查看量化运行节点和基础设施状态"],
    settings: ["平台设置", "配置身份认证、数据存储和服务连接"]
  };
  const showToast = (message) => {
    const node = document.getElementById("demoToast");
    document.getElementById("toastMessage").textContent = message + "：当前为静态预览，尚未连接后台。";
    if (window.bootstrap && node) bootstrap.Toast.getOrCreateInstance(node).show();
  };
  const navigate = (page) => {
    if (!titles[page]) return;
    document.querySelectorAll("[data-panel]").forEach(el => el.classList.toggle("d-none", el.dataset.panel !== page));
    document.querySelectorAll("[data-page]").forEach(el => el.classList.toggle("active", el.dataset.page === page));
    document.getElementById("pageTitle").textContent = titles[page][0];
    document.getElementById("pageSubtitle").textContent = titles[page][1];
    if (location.hash !== "#" + page) history.replaceState(null, "", "#" + page);
  };
  document.addEventListener("click", (event) => {
    const link = event.target.closest("[data-page]");
    if (link) { event.preventDefault(); navigate(link.dataset.page); }
    const action = event.target.closest("[data-demo-action]");
    if (action) showToast(action.dataset.demoAction);
  });
  document.getElementById("sidebarToggle")?.addEventListener("click", () => {
    document.body.classList.toggle("sidebar-collapse");
  });
  document.getElementById("accountButton")?.addEventListener("click", () => {
    showToast("注册、登录和个人账户");
  });
  const filterTrades = () => {
    const query = (document.getElementById("tradeSearch")?.value || "").toLowerCase();
    const side = document.getElementById("tradeSide")?.value || "";
    document.querySelectorAll("#tradeTable tbody tr").forEach(row => {
      const matchesText = row.textContent.toLowerCase().includes(query);
      const matchesSide = !side || row.cells[3].textContent.trim() === side;
      row.classList.toggle("d-none", !(matchesText && matchesSide));
    });
  };
  document.getElementById("tradeSearch")?.addEventListener("input", filterTrades);
  document.getElementById("tradeSide")?.addEventListener("change", filterTrades);
  const initial = location.hash.replace("#", "");
  navigate(titles[initial] ? initial : "dashboard");
})();