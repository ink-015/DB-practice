/* =========================================================
   ui.js - 通用界面组件
   ---------------------------------------------------------
   提供：提示条、确认框、模态窗、分页器、表格渲染、
   成绩等级着色、SVG 图表。所有页面共用。
   ========================================================= */

(function (global) {
  'use strict';

  /* ---------- 工具函数 ---------- */

  function esc(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  function fmtDate(d) { return d ? String(d).slice(0, 10) : '-'; }

  /* ---------- Toast ---------- */

  function toast(message, type, duration) {
    var box = $('.toast-container');
    if (!box) {
      box = document.createElement('div');
      box.className = 'toast-container';
      document.body.appendChild(box);
    }
    var el = document.createElement('div');
    el.className = 'toast ' + (type || 'info');
    var icon = { success: '✓', error: '✕', warning: '!', info: 'i' }[type || 'info'];
    el.innerHTML = '<span style="font-weight:700">' + icon + '</span><span>' + esc(message) + '</span>';
    box.appendChild(el);
    setTimeout(function () {
      el.style.transition = 'opacity .25s, transform .25s';
      el.style.opacity = '0';
      el.style.transform = 'translateX(20px)';
      setTimeout(function () { el.remove(); }, 260);
    }, duration || 2600);
  }

  /* ---------- 模态窗 ---------- */

  var modalStack = [];

  function openModal(opts) {
    var backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop';

    var sizeClass = opts.size ? ' modal-' + opts.size : '';
    backdrop.innerHTML =
      '<div class="modal' + sizeClass + '" role="dialog" aria-modal="true">' +
        '<div class="modal-header">' +
          '<h3 class="modal-title">' + esc(opts.title || '') + '</h3>' +
          '<button type="button" class="modal-close" aria-label="关闭">&times;</button>' +
        '</div>' +
        '<div class="modal-body"></div>' +
        (opts.footer === false ? '' : '<div class="modal-footer"></div>') +
      '</div>';

    document.body.appendChild(backdrop);
    var modal = $('.modal', backdrop);
    var body = $('.modal-body', backdrop);
    var footer = $('.modal-footer', backdrop);

    if (typeof opts.body === 'string') body.innerHTML = opts.body;
    else if (opts.body) body.appendChild(opts.body);

    function close() {
      backdrop.remove();
      modalStack = modalStack.filter(function (m) { return m !== backdrop; });
      if (opts.onClose) opts.onClose();
    }

    $('.modal-close', backdrop).addEventListener('click', close);
    backdrop.addEventListener('click', function (e) {
      if (e.target === backdrop && opts.maskClosable !== false) close();
    });

    if (footer) {
      (opts.buttons || []).forEach(function (b) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'btn ' + (b.className || 'btn-default');
        btn.textContent = b.text;
        if (b.id) btn.id = b.id;
        btn.addEventListener('click', function () {
          if (b.onClick) {
            var r = b.onClick(close, btn);
            if (r === false) return;
          }
          if (b.autoClose !== false) close();
        });
        footer.appendChild(btn);
      });
    }

    modalStack.push(backdrop);
    var firstInput = body.querySelector('input, select, textarea');
    if (firstInput && opts.autofocus !== false) setTimeout(function () { firstInput.focus(); }, 50);

    return { el: backdrop, body: body, footer: footer, close: close };
  }

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && modalStack.length) {
      var top = modalStack[modalStack.length - 1];
      var closeBtn = top.querySelector('.modal-close');
      if (closeBtn) closeBtn.click();
    }
  });

  /* 确认框 */
  function confirm(opts) {
    return new Promise(function (resolve) {
      openModal({
        title: opts.title || '请确认',
        size: 'sm',
        body: '<div style="font-size:14px;line-height:1.7">' + (opts.html || esc(opts.message || '')) + '</div>',
        buttons: [
          { text: opts.cancelText || '取消', className: 'btn-default', onClick: function () { resolve(false); } },
          {
            text: opts.okText || '确定',
            className: opts.danger ? 'btn-danger' : 'btn-primary',
            onClick: function () { resolve(true); }
          }
        ],
        onClose: function () { resolve(false); }
      });
    });
  }

  /* ---------- 表格渲染 ---------- */

  /**
   * columns: [{ key, title, align, width, render(row) -> html, className }]
   */
  function renderTable(container, columns, rows, opts) {
    opts = opts || {};
    if (!rows || !rows.length) {
      container.innerHTML =
        '<div class="table-empty">' +
          '<div class="empty-title">' + esc(opts.emptyTitle || '暂无数据') + '</div>' +
          '<div>' + esc(opts.emptyDesc || '可调整查询条件，或点击右上角按钮新增记录') + '</div>' +
        '</div>';
      return;
    }
    var html = '<div class="table-wrap"><table class="data-table"><thead><tr>';
    columns.forEach(function (c) {
      html += '<th' + (c.align ? ' class="' + c.align + '"' : '') +
              (c.width ? ' style="width:' + c.width + '"' : '') + '>' + esc(c.title) + '</th>';
    });
    html += '</tr></thead><tbody>';
    rows.forEach(function (row) {
      html += '<tr data-id="' + esc(row.id) + '">';
      columns.forEach(function (c) {
        var val = c.render ? c.render(row) : esc(row[c.key]);
        html += '<td class="' + (c.align || '') + ' ' + (c.className || '') + '">' + val + '</td>';
      });
      html += '</tr>';
    });
    html += '</tbody></table></div>';
    container.innerHTML = html;
  }

  function renderLoading(container, text) {
    container.innerHTML = '<div class="loading"><span class="spinner"></span>' + esc(text || '加载中…') + '</div>';
  }

  function renderError(container, message, onRetry) {
    container.innerHTML =
      '<div class="table-empty">' +
        '<div class="empty-title">加载失败</div>' +
        '<div class="text-danger mb-8">' + esc(message) + '</div>' +
        '<button type="button" class="btn btn-default btn-sm" data-retry>重试</button>' +
      '</div>';
    var btn = container.querySelector('[data-retry]');
    if (btn && onRetry) btn.addEventListener('click', onRetry);
  }

  /* ---------- 分页器 ---------- */

  function renderPagination(container, meta, onChange) {
    if (!meta) { container.innerHTML = ''; return; }
    var total = meta.total || 0;
    var page = meta.page || 1;
    var size = meta.page_size || 10;
    var totalPages = meta.total_pages || 1;

    var start = total === 0 ? 0 : (page - 1) * size + 1;
    var end = Math.min(total, page * size);

    var html = '<div class="table-footer">' +
      '<div>共 <b>' + total + '</b> 条，显示第 ' + start + '~' + end + ' 条</div>' +
      '<div class="pagination">';

    html += '<button class="page-btn" data-page="1"' + (page <= 1 ? ' disabled' : '') + '>首页</button>';
    html += '<button class="page-btn" data-page="' + (page - 1) + '"' + (page <= 1 ? ' disabled' : '') + '>上一页</button>';

    var from = Math.max(1, page - 2);
    var to = Math.min(totalPages, from + 4);
    from = Math.max(1, to - 4);
    for (var i = from; i <= to; i++) {
      html += '<button class="page-btn' + (i === page ? ' active' : '') + '" data-page="' + i + '">' + i + '</button>';
    }

    html += '<button class="page-btn" data-page="' + (page + 1) + '"' + (page >= totalPages ? ' disabled' : '') + '>下一页</button>';
    html += '<button class="page-btn" data-page="' + totalPages + '"' + (page >= totalPages ? ' disabled' : '') + '>末页</button>';
    html += '</div></div>';

    container.innerHTML = html;
    $$('.page-btn', container).forEach(function (btn) {
      btn.addEventListener('click', function () {
        var p = parseInt(btn.getAttribute('data-page'), 10);
        if (p >= 1 && p <= totalPages && p !== page) onChange(p);
      });
    });
  }

  /* ---------- 成绩等级 ---------- */

  function scoreClass(score) {
    if (score === null || score === undefined || score === '') return '';
    var s = Number(score);
    if (s >= 90) return 'score-excellent';
    if (s < 60) return 'score-fail';
    if (s >= 80) return 'score-pass';
    return '';
  }

  function scoreTag(score) {
    if (score === null || score === undefined || score === '') {
      return '<span class="tag">未录入</span>';
    }
    var s = Number(score);
    if (s >= 90) return '<span class="tag tag-primary">优秀</span>';
    if (s >= 80) return '<span class="tag tag-success">良好</span>';
    if (s >= 60) return '<span class="tag tag-warning">及格</span>';
    return '<span class="tag tag-danger">不及格</span>';
  }

  function scoreCell(score) {
    if (score === null || score === undefined || score === '') {
      return '<span class="text-muted">—</span>';
    }
    return '<span class="' + scoreClass(score) + '">' + score + '</span>';
  }

  /* ---------- 表单校验 ---------- */

  /**
   * 校验带 data-rule 的字段。返回 { valid, errors }
   */
  function validateForm(form) {
    var errors = {};
    $$('[data-rule]', form).forEach(function (field) {
      var rules = field.getAttribute('data-rule').split('|');
      var label = field.getAttribute('data-label') || '该项';
      var val = (field.value || '').trim();
      var msg = '';

      rules.forEach(function (rule) {
        if (msg) return;
        var parts = rule.split(':');
        var name = parts[0];
        var arg = parts[1];

        if (name === 'required' && !val) msg = label + '不能为空';
        else if (name === 'number' && val && isNaN(Number(val))) msg = label + '必须是数字';
        else if (name === 'min' && val && Number(val) < Number(arg)) msg = label + '不能小于 ' + arg;
        else if (name === 'max' && val && Number(val) > Number(arg)) msg = label + '不能大于 ' + arg;
        else if (name === 'minlen' && val && val.length < Number(arg)) msg = label + '至少 ' + arg + ' 个字符';
        else if (name === 'phone' && val && !/^1[3-9]\d{9}$/.test(val)) msg = '手机号格式不正确';
        else if (name === 'date' && val && !/^\d{4}-\d{2}-\d{2}$/.test(val)) msg = label + '格式应为 YYYY-MM-DD';
        else if (name === 'match') {
          var other = form.querySelector('[name="' + arg + '"]');
          if (other && other.value !== field.value) msg = '两次输入的密码不一致';
        }
      });

      field.classList.toggle('invalid', !!msg);
      var errEl = field.parentElement.querySelector('.field-error');
      if (errEl) errEl.textContent = msg;
      if (msg) errors[field.name] = msg;
    });

    return { valid: Object.keys(errors).length === 0, errors: errors };
  }

  function clearValidation(form) {
    $$('.invalid', form).forEach(function (f) { f.classList.remove('invalid'); });
    $$('.field-error', form).forEach(function (e) { e.textContent = ''; });
  }

  /* ---------- 图表（纯 SVG / CSS，无第三方依赖） ---------- */

  var PALETTE = ['#2563eb', '#16a34a', '#d97706', '#dc2626', '#7c3aed', '#0891b2', '#db2777', '#65a30d'];

  /* 纵向柱状图 */
  function barChart(container, data, opts) {
    opts = opts || {};
    if (!data || !data.length) {
      container.innerHTML = '<div class="chart-empty">暂无统计数据</div>';
      return;
    }
    var W = opts.width || 620;
    var H = opts.height || 260;
    var padL = 44, padR = 16, padT = 18, padB = 46;
    var plotW = W - padL - padR;
    var plotH = H - padT - padB;
    var max = Math.max.apply(null, data.map(function (d) { return d.value; })) || 1;
    var step = Math.max(1, Math.ceil(max / 4));
    var yMax = step * 4;

    var svg = '<svg viewBox="0 0 ' + W + ' ' + H + '" width="100%" height="' + H + '" preserveAspectRatio="xMidYMid meet">';

    // 网格线 + Y 轴刻度
    for (var i = 0; i <= 4; i++) {
      var y = padT + plotH - (plotH / 4) * i;
      var v = step * i;
      svg += '<line x1="' + padL + '" y1="' + y + '" x2="' + (W - padR) + '" y2="' + y + '" stroke="#e2e8f0" stroke-width="1"/>';
      svg += '<text x="' + (padL - 8) + '" y="' + (y + 4) + '" text-anchor="end" font-size="11" fill="#94a3b8">' + v + '</text>';
    }

    var n = data.length;
    var slot = plotW / n;
    var barW = Math.min(46, slot * 0.6);

    data.forEach(function (d, idx) {
      var h = (d.value / yMax) * plotH;
      var x = padL + slot * idx + (slot - barW) / 2;
      var y = padT + plotH - h;
      var color = d.color || PALETTE[idx % PALETTE.length];
      svg += '<rect x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + barW.toFixed(1) +
             '" height="' + Math.max(h, 0).toFixed(1) + '" rx="4" fill="' + color + '"/>';
      if (d.value > 0) {
        svg += '<text x="' + (x + barW / 2).toFixed(1) + '" y="' + (y - 6).toFixed(1) +
               '" text-anchor="middle" font-size="11.5" font-weight="600" fill="#334155">' + d.value + '</text>';
      }
      var label = d.label.length > 8 ? d.label.slice(0, 7) + '…' : d.label;
      svg += '<text x="' + (x + barW / 2).toFixed(1) + '" y="' + (padT + plotH + 18) +
             '" text-anchor="middle" font-size="11" fill="#64748b">' + esc(label) + '</text>';
    });

    svg += '</svg>';
    container.innerHTML = svg;
  }

  /* 环形图 */
  function donutChart(container, data, opts) {
    opts = opts || {};
    var total = (data || []).reduce(function (a, d) { return a + d.value; }, 0);
    if (!total) {
      container.innerHTML = '<div class="chart-empty">暂无统计数据</div>';
      return;
    }
    var size = opts.size || 220;
    var r = size / 2 - 16;
    var cx = size / 2, cy = size / 2;
    var inner = r * 0.58;

    var svg = '<svg viewBox="0 0 ' + size + ' ' + size + '" width="' + size + '" height="' + size + '">';
    var startAngle = -Math.PI / 2;
    data.forEach(function (d, i) {
      if (!d.value) return;
      var angle = (d.value / total) * Math.PI * 2;
      var end = startAngle + angle;
      var large = angle > Math.PI ? 1 : 0;
      var x1 = cx + r * Math.cos(startAngle), y1 = cy + r * Math.sin(startAngle);
      var x2 = cx + r * Math.cos(end), y2 = cy + r * Math.sin(end);
      var x3 = cx + inner * Math.cos(end), y3 = cy + inner * Math.sin(end);
      var x4 = cx + inner * Math.cos(startAngle), y4 = cy + inner * Math.sin(startAngle);
      var color = d.color || PALETTE[i % PALETTE.length];
      svg += '<path d="M ' + x1.toFixed(2) + ' ' + y1.toFixed(2) +
             ' A ' + r + ' ' + r + ' 0 ' + large + ' 1 ' + x2.toFixed(2) + ' ' + y2.toFixed(2) +
             ' L ' + x3.toFixed(2) + ' ' + y3.toFixed(2) +
             ' A ' + inner + ' ' + inner + ' 0 ' + large + ' 0 ' + x4.toFixed(2) + ' ' + y4.toFixed(2) +
             ' Z" fill="' + color + '"/>';
      startAngle = end;
    });
    svg += '<text x="' + cx + '" y="' + (cy - 4) + '" text-anchor="middle" font-size="22" font-weight="700" fill="#0f172a">' + total + '</text>';
    svg += '<text x="' + cx + '" y="' + (cy + 16) + '" text-anchor="middle" font-size="11.5" fill="#64748b">' + esc(opts.centerLabel || '总数') + '</text>';
    svg += '</svg>';

    var legend = '<div class="chart-legend">' + data.map(function (d, i) {
      var color = d.color || PALETTE[i % PALETTE.length];
      var pct = total ? Math.round(d.value / total * 1000) / 10 : 0;
      return '<span class="legend-item"><span class="swatch" style="background:' + color + '"></span>' +
             esc(d.label) + '：' + d.value + '（' + pct + '%）</span>';
    }).join('') + '</div>';

    container.innerHTML = '<div style="display:flex;flex-direction:column;align-items:center">' + svg + legend + '</div>';
  }

  /* 横向条形图（HTML 实现，适合名称较长的课程/班级） */
  function hBarChart(container, data, opts) {
    opts = opts || {};
    if (!data || !data.length) {
      container.innerHTML = '<div class="chart-empty">暂无统计数据</div>';
      return;
    }
    var max = Math.max.apply(null, data.map(function (d) { return d.value; })) || 1;
    var unit = opts.unit || '';
    var html = data.map(function (d, i) {
      var pct = Math.round(d.value / max * 1000) / 10;
      var color = d.color || opts.color || PALETTE[i % PALETTE.length];
      return '<div class="bar-row">' +
        '<div class="bar-label" title="' + esc(d.label) + '">' + esc(d.label) + '</div>' +
        '<div class="bar-track"><div class="bar-fill" style="width:' + pct + '%;background:' + color + '"></div></div>' +
        '<div class="bar-value">' + d.value + unit + '</div>' +
      '</div>';
    }).join('');
    container.innerHTML = html;
  }

  /* ---------- 下拉选项填充 ---------- */

  function fillSelect(select, items, opts) {
    opts = opts || {};
    var valueKey = opts.valueKey || 'id';
    var labelKey = opts.labelKey || 'name';
    var html = opts.placeholder ? '<option value="">' + esc(opts.placeholder) + '</option>' : '';
    items.forEach(function (it) {
      html += '<option value="' + esc(it[valueKey]) + '">' + esc(it[labelKey]) + '</option>';
    });
    select.innerHTML = html;
    if (opts.selected !== undefined && opts.selected !== null) select.value = String(opts.selected);
  }

  /* ---------- 导出 ---------- */

  global.UI = {
    esc: esc,
    $: $,
    $$: $$,
    fmtDate: fmtDate,
    toast: toast,
    openModal: openModal,
    confirm: confirm,
    renderTable: renderTable,
    renderLoading: renderLoading,
    renderError: renderError,
    renderPagination: renderPagination,
    scoreClass: scoreClass,
    scoreTag: scoreTag,
    scoreCell: scoreCell,
    validateForm: validateForm,
    clearValidation: clearValidation,
    barChart: barChart,
    donutChart: donutChart,
    hBarChart: hBarChart,
    fillSelect: fillSelect,
    PALETTE: PALETTE
  };
})(window);
