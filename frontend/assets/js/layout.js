/* =========================================================
   layout.js - 统一后台布局
   ---------------------------------------------------------
   所有管理页面只需放一个 <div id="app"></div>，
   再调用 Layout.init({ active: 'students', title: '...' })，
   即可得到：左侧导航 + 顶部栏 + 内容容器 + 登录校验。

   菜单与《说明书》2.2 建议的系统菜单保持一致。
   ========================================================= */

(function (global) {
  'use strict';

  var MENUS = [
    {
      group: '概览',
      items: [
        { key: 'index', label: '首页', icon: '⌂', href: 'index.html' }
      ]
    },
    {
      group: '核心业务',
      items: [
        { key: 'students', label: '学生管理', icon: '👤', href: 'students.html' },
        { key: 'courses', label: '课程管理', icon: '📘', href: 'courses.html' },
        { key: 'enrollments', label: '选课管理', icon: '📝', href: 'enrollments.html' },
        { key: 'grades', label: '成绩管理', icon: '📊', href: 'grades.html' }
      ]
    },
    {
      group: '基础信息',
      items: [
        { key: 'org', label: '学院 / 专业 / 班级', icon: '🏛', href: 'org.html' },
        { key: 'teachers', label: '教师管理', icon: '👨‍🏫', href: 'teachers.html' },
        { key: 'semesters', label: '学期管理', icon: '📅', href: 'semesters.html' }
      ]
    },
    {
      group: '数据与账户',
      items: [
        { key: 'stats', label: '统计分析', icon: '📈', href: 'stats.html' },
        { key: 'account', label: '账户操作', icon: '⚙', href: 'account.html' }
      ]
    }
  ];

  function buildSidebar(active) {
    var nav = '';
    MENUS.forEach(function (g) {
      nav += '<div class="nav-group-label">' + g.group + '</div>';
      g.items.forEach(function (it) {
        nav += '<a class="nav-item' + (it.key === active ? ' active' : '') + '" href="' + it.href + '">' +
               '<span class="nav-icon">' + it.icon + '</span><span>' + it.label + '</span></a>';
      });
    });

    var sysName = (global.APP_CONFIG && global.APP_CONFIG.SYSTEM_NAME) || '学生管理系统';
    return '' +
      '<aside class="sidebar" id="sidebar">' +
        '<div class="sidebar-brand"><span class="logo">学</span><span>' + sysName + '</span></div>' +
        '<nav class="sidebar-nav">' + nav + '</nav>' +
        '<div class="sidebar-footer">' +
          (global.Api && global.Api.isMock()
            ? '模拟数据模式<br>后端就绪后改 config.js'
            : '已连接后端服务') +
        '</div>' +
      '</aside>';
  }

  function buildTopbar(title, user) {
    var name = (user && (user.real_name || user.username)) || '未登录';
    var initial = name.charAt(0).toUpperCase();
    return '' +
      '<header class="topbar">' +
        '<div class="flex-gap">' +
          '<button type="button" class="sidebar-toggle" id="sidebarToggle" aria-label="展开菜单">☰</button>' +
          '<div class="topbar-title">' + UI.esc(title || '') + '</div>' +
        '</div>' +
        '<div class="topbar-right">' +
          '<div class="user-chip">' +
            '<span class="user-avatar">' + UI.esc(initial) + '</span>' +
            '<span>' + UI.esc(name) + '</span>' +
          '</div>' +
          '<button type="button" class="btn btn-default btn-sm" id="logoutBtn">退出登录</button>' +
        '</div>' +
      '</header>';
  }

  /**
   * 初始化页面骨架。
   * opts: { active, title, breadcrumb, requireAuth }
   */
  function init(opts) {
    opts = opts || {};

    if (opts.requireAuth !== false && !global.Api.isLoggedIn()) {
      location.href = 'login.html?redirect=' + encodeURIComponent(location.pathname.split('/').pop());
      return null;
    }

    var root = document.getElementById('app');
    if (!root) {
      console.error('缺少 #app 容器');
      return null;
    }

    var user = global.Api.getUser();

    // 页面自带的内容（写在 #app 内的 .page-content 中）先取出来
    var pageContent = root.querySelector('.page-content');
    var contentHTML = pageContent ? pageContent.innerHTML : '';

    root.className = 'app-layout';
    root.innerHTML =
      buildSidebar(opts.active) +
      '<div class="main-area">' +
        buildTopbar(opts.title, user) +
        '<main class="content" id="pageContent"></main>' +
      '</div>';

    var main = document.getElementById('pageContent');
    main.innerHTML = contentHTML;

    // 侧边栏（窄屏）
    var toggle = document.getElementById('sidebarToggle');
    var sidebar = document.getElementById('sidebar');
    if (toggle && sidebar) {
      toggle.addEventListener('click', function () { sidebar.classList.toggle('open'); });
    }

    // 退出登录
    var logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) {
      logoutBtn.addEventListener('click', function () {
        UI.confirm({
          title: '退出登录',
          message: '确定要退出当前账号吗？',
          okText: '退出',
          danger: true
        }).then(function (yes) {
          if (!yes) return;
          var done = function () {
            UI.toast('已退出登录', 'success');
            setTimeout(function () { global.Api.logout(); }, 400);
          };
          if (global.Api.isMock()) { done(); return; }
          global.Api.logoutApi().then(done, done);
        });
      });
    }

    return { main: main, user: user };
  }

  global.Layout = {
    init: init,
    MENUS: MENUS
  };
})(window);
