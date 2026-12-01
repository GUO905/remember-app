/* ============================================
   我的记账本 - 核心逻辑
   数据全部存在浏览器本地（localStorage），不上传任何服务器
   ============================================ */

// ---------- 1. 分类配置 ----------
// 每个分类有名字和线性图标（SVG 路径），改这里就能增减分类
// 图标是 24x24 的线条画，颜色自动跟随文字色（选中变红）
const SVG_ATTRS = 'viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"';

const CATEGORIES = [
  // 餐饮：叉子 + 勺子
  { name: '餐饮', icon: '<path d="M6 3v6a2 2 0 0 0 4 0V3M8 3v18M17 21v-9a3 3 0 0 0-6 0"/>' },
  // 交通：小汽车
  { name: '交通', icon: '<rect x="3" y="11" width="18" height="8" rx="2"/><path d="M5 11l2-5h10l2 5"/><circle cx="7" cy="19" r="1"/><circle cx="17" cy="19" r="1"/>' },
  // 购物：购物袋
  { name: '购物', icon: '<path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 0 1-8 0"/>' },
  // 娱乐：游戏手柄
  { name: '娱乐', icon: '<rect x="2" y="8" width="20" height="10" rx="4"/><line x1="7" y1="13" x2="11" y2="13"/><line x1="9" y1="11" x2="9" y2="15"/><circle cx="16" cy="12" r="1"/><circle cx="18" cy="15" r="1"/>' },
  // 居住：房子
  { name: '居住', icon: '<path d="M3 10l9-7 9 7v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V10z"/><path d="M9 21v-7h6v7"/>' },
  // 医疗：医药箱 + 十字
  { name: '医疗', icon: '<rect x="3" y="7" width="18" height="14" rx="2"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2"/><line x1="12" y1="11" x2="12" y2="17"/><line x1="9" y1="14" x2="15" y2="14"/>' },
  // 学习：打开的书
  { name: '学习', icon: '<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>' },
  // 其他：星光
  { name: '其他', icon: '<path d="M12 3l2 7 7 2-7 2-2 7-2-7-7-2 7-2z"/>' }
];

const DEFAULT_ICON = CATEGORIES[CATEGORIES.length - 1].icon;

// localStorage 里存数据的钥匙（同一个网址下固定不变）
const STORAGE_KEY = 'myAccountBook_records';
const PLAN_KEY = 'myAccountBook_plan';
const OTHER_BUDGET_KEY = 'myAccountBook_otherBudget';   // 清单列表（数量不限）
const THEME_KEY = 'myAccountBook_theme';                  // 当前主题

// 可选主题列表：id 对应 CSS 里的 body[data-theme="xxx"]
const THEMES = [
  { id: 'red-white',   name: '红白', desc: '热情 · 默认', swatch: 'swatch-red-white' },
  { id: 'blue-white',  name: '蓝白', desc: '清爽 · 明亮', swatch: 'swatch-blue-white' },
  { id: 'blue-black',  name: '蓝黑', desc: '沉稳 · 深色', swatch: 'swatch-blue-black' },
  { id: 'black-gold',  name: '黑金', desc: '质感 · 深色', swatch: 'swatch-black-gold' }
];

// 当前选中的分类，默认第一个
let selectedCategory = CATEGORIES[0].name;

// ---------- 2. 数据存取 ----------

// 读取所有记录。没有数据时返回空数组
function loadRecords() {
  const data = localStorage.getItem(STORAGE_KEY);
  return data ? JSON.parse(data) : [];
}

// 保存所有记录到浏览器
function saveRecords(records) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
}

// 读取周期与预算配置。没有则返回 null
function loadPlan() {
  const data = localStorage.getItem(PLAN_KEY);
  return data ? JSON.parse(data) : null;
}

// 保存周期与预算配置
function savePlan(plan) {
  localStorage.setItem(PLAN_KEY, JSON.stringify(plan));
}

// 读取清单列表（没有返回空数组）
// 兼容旧数据：旧格式 {id,name,plan,spent} 转成新格式 {id,name,budget,items,collapsed}
function loadOtherBudgets() {
  const data = localStorage.getItem(OTHER_BUDGET_KEY);
  if (!data) return [];
  const list = JSON.parse(data);
  return list.map(item => {
    if (item.items) return item; // 已是新格式
    return {
      id: item.id,
      name: item.name,
      budget: item.plan || 0,
      items: item.spent > 0 ? [{ id: item.id + '-old', text: '已有花费', cost: item.spent, done: true }] : [],
      collapsed: false
    };
  });
}

// 计算某张清单的现在可支配金额：预算 - 已打勾条目的费用之和
function getAvailable(list) {
  const spentDone = list.items
    .filter(it => it.done)
    .reduce((sum, it) => sum + (it.cost || 0), 0);
  return list.budget - spentDone;
}

// 保存其他预算清单
function saveOtherBudgets(list) {
  localStorage.setItem(OTHER_BUDGET_KEY, JSON.stringify(list));
}

// 读取当前主题，没设过返回默认红白
function loadTheme() {
  return localStorage.getItem(THEME_KEY) || 'red-white';
}

// 应用主题：设置 body 的 data-theme，浏览器会自动套用对应配色
function applyTheme(themeId) {
  document.body.setAttribute('data-theme', themeId);
  localStorage.setItem(THEME_KEY, themeId);
}

// ---------- 3. 工具函数 ----------

// 格式化金额：1234.5 -> "1,234.50"
function formatMoney(n) {
  return n.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

// 获取今天日期，格式 YYYY-MM-DD（用作日期输入框默认值）
function getToday() {
  const d = new Date();
  // 时区修正，避免拿到 UTC 日期差一天
  const offset = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - offset).toISOString().slice(0, 10);
}

// 把 YYYY-MM-DD 显示成 MM月DD日
function formatDate(dateStr) {
  const parts = dateStr.split('-');
  return `${parts[1]}月${parts[2]}日`;
}

// 把 YYYY-MM-DD 显示成星期几，如「周一」
function getWeekday(dateStr) {
  const names = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
  return names[parseDate(dateStr).getDay()];
}

// 把 YYYY-MM-DD 字符串转成 Date 对象（按本地时区的当天 0 点）
function parseDate(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d);
}

// 给 YYYY-MM-DD 加天数，返回新的 YYYY-MM-DD
function addDays(dateStr, days) {
  const d = parseDate(dateStr);
  d.setDate(d.getDate() + days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

// 根据起始时间和结束时间算记账天数（含首尾两天）
// 兼容旧数据：旧配置只有 days 没有 endDate，就用 days 反推
function getPlanDays(plan) {
  if (plan.endDate) {
    const diff = Math.round((parseDate(plan.endDate) - parseDate(plan.startDate)) / 86400000);
    return diff + 1;
  }
  return plan.days || 1;
}

// 拿到周期的结束日期（兼容新旧数据）
function getPlanEndDate(plan) {
  return plan.endDate || addDays(plan.startDate, (plan.days || 1) - 1);
}

// 计算今天是周期的第几天（从 1 开始），超出范围会夹到边界
// 返回 { elapsed: 已过天数(含今天), total: 总天数, left: 剩余天数, percent: 进度百分比 }
function calcPeriod(plan) {
  const today = getToday();
  const start = plan.startDate;
  const total = getPlanDays(plan);
  // 相差天数 = (今天 - 开始日期) / 一天的毫秒数
  const diff = Math.round((parseDate(today) - parseDate(start)) / 86400000);
  const elapsed = Math.min(Math.max(diff + 1, 0), total); // 第几天，最小0，最大总天数
  const left = Math.max(total - elapsed, 0);              // 剩余天数
  const percent = total > 0 ? (elapsed / total) * 100 : 0;
  return { elapsed, total, left, percent };
}

// 根据分类名找到对应的线性图标，返回一段 SVG
function getIcon(name) {
  const cat = CATEGORIES.find(c => c.name === name);
  const path = cat ? cat.icon : DEFAULT_ICON;
  return `<svg ${SVG_ATTRS}>${path}</svg>`;
}

// ---------- 4. 渲染界面 ----------

// 渲染周期与预算模块
function renderPlan() {
  const box = document.getElementById('planResult');
  const plan = loadPlan();

  // 还没设置周期，给个提示
  if (!plan) {
    box.innerHTML = '<p class="empty-tip">还没设置周期，上面填好点保存</p>';
    return;
  }

  // 周期结束日期（新数据用结束时间，旧数据用开始+天数推算）
  const endDate = getPlanEndDate(plan);

  // 只统计这个周期内的花销（日期在开始~结束之间）
  const records = loadRecords().filter(r => r.date >= plan.startDate && r.date <= endDate);
  const spent = records.reduce((sum, r) => sum + r.amount, 0);

  // 剩余预算与超支
  const remaining = plan.budget - spent;
  const overspent = remaining < 0 ? -remaining : 0; // 超了多少钱，没超就是0

  // 时间进度
  const p = calcPeriod(plan);

  box.innerHTML = `
    <div class="plan-period">
      <span class="plan-period-label">周期进度</span>
      <span class="plan-period-value">第 ${p.elapsed} 天 / 共 ${p.total} 天 · 剩 ${p.left} 天</span>
    </div>
    <div class="plan-bar-wrap">
      <div class="plan-bar" style="width: ${p.percent}%"></div>
    </div>
    <div class="plan-dates">${formatDate(plan.startDate)} 起 · ${formatDate(endDate)} 止</div>

    <div class="plan-grid">
      <div class="plan-cell">
        <span class="plan-cell-label">总预算</span>
        <span class="plan-cell-value">¥${formatMoney(plan.budget)}</span>
      </div>
      <div class="plan-cell">
        <span class="plan-cell-label">已花</span>
        <span class="plan-cell-value">¥${formatMoney(spent)}</span>
      </div>
      <div class="plan-cell">
        <span class="plan-cell-label">${remaining >= 0 ? '剩余' : '已超支'}</span>
        <span class="plan-cell-value ${remaining < 0 ? 'danger' : ''}">¥${formatMoney(Math.abs(remaining))}</span>
      </div>
    </div>
  `;
}

// 实时预览：根据输入框里当前的开始日期和天数，算出还剩多少天
function updatePlanLive() {
  const box = document.getElementById('planLive');
  const daysBox = document.getElementById('planDaysAuto');
  const startVal = document.getElementById('planStart').value;
  const endVal = document.getElementById('planEnd').value;

  // 两个日期没填完就先不显示
  if (!startVal || !endVal) {
    box.innerHTML = '';
    box.className = 'plan-live';
    daysBox.innerHTML = '';
    return;
  }

  // 用起止日期算天数（含首尾）
  const days = Math.round((parseDate(endVal) - parseDate(startVal)) / 86400000) + 1;

  if (days < 1) {
    daysBox.innerHTML = '<span class="plan-live-hint">结束时间要晚于或等于起始时间</span>';
    box.innerHTML = '';
    box.className = 'plan-live';
    return;
  }

  // 显示自动算出的天数
  daysBox.innerHTML = `<span class="days-auto-label">记账天数</span><span class="days-auto-value">${days} 天</span><span class="days-auto-note">（根据起止时间自动计算）</span>`;

  // 用一份临时配置走同一套计算逻辑，保证和保存后显示一致
  const tempPlan = { startDate: startVal, endDate: endVal, budget: 0 };
  const p = calcPeriod(tempPlan);

  // 区分三种情况：还没开始 / 进行中 / 已结束
  const today = getToday();
  let status;
  if (today < startVal) {
    const untilStart = Math.round((parseDate(startVal) - parseDate(today)) / 86400000);
    status = `还有 ${untilStart} 天开始`;
  } else if (p.left === 0) {
    status = '周期已结束';
  } else {
    status = `还剩 ${p.left} 天`;
  }

  const calendarIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="16" rx="2"/><line x1="3" y1="10" x2="21" y2="10"/><line x1="8" y1="3" x2="8" y2="7"/><line x1="16" y1="3" x2="16" y2="7"/></svg>';

  box.innerHTML = `
    <span class="plan-live-icon">${calendarIcon}</span>
    <span>共 ${days} 天 · 第 ${p.elapsed} 天 · <strong>${status}</strong></span>
    <span class="plan-live-end">到 ${formatDate(endVal)}</span>
  `;
  box.className = 'plan-live show';
}

// 渲染主题选择卡片
function renderThemes() {
  const grid = document.getElementById('themeGrid');
  const current = loadTheme();
  grid.innerHTML = '';

  THEMES.forEach(theme => {
    const card = document.createElement('div');
    card.className = 'theme-card' + (theme.id === current ? ' selected' : '');
    card.innerHTML = `
      <div class="theme-swatch ${theme.swatch}"><div class="swatch-bar"></div></div>
      <div class="theme-name">${theme.name}</div>
      <div class="theme-desc">${theme.desc}</div>
    `;
    card.addEventListener('click', () => {
      applyTheme(theme.id);
      renderThemes(); // 刷新选中状态
    });
    grid.appendChild(card);
  });
}

// 渲染预算规划：一张张备忘录卡片
function renderBudgetPlanner() {
  const list = loadOtherBudgets();
  const box = document.getElementById('memoList');
  box.innerHTML = '';

  if (list.length === 0) {
    box.innerHTML = '<p class="empty-tip">还没有清单，点右上角 + 新建一个吧～</p>';
    return;
  }

  list.forEach(item => {
    const card = document.createElement('div');
    card.className = 'memo-card' + (item.collapsed ? ' collapsed' : '');
    const avail = getAvailable(item);

    // 备忘录外部：名称 + 预算 + 现在可支配
    const head = document.createElement('div');
    head.className = 'memo-head';
    head.innerHTML = `
      <div class="memo-head-main">
        <div class="memo-name">${escapeHtml(item.name)}</div>
        <div class="memo-budget">预算 ¥${formatMoney(item.budget)}</div>
      </div>
      <div class="memo-right">
        <div class="memo-avail-label">现在可支配</div>
        <div class="memo-avail-value ${avail < 0 ? 'danger' : ''}">¥${formatMoney(avail)}</div>
      </div>
      <span class="memo-arrow">${item.collapsed ? '▾' : '▴'}</span>
    `;
    // 点外部展开/收起
    head.addEventListener('click', () => toggleMemo(item.id));
    card.appendChild(head);

    // 备忘录内部：条目清单
    const body = document.createElement('div');
    body.className = 'memo-body';

    const items = item.items || [];
    if (items.length === 0) {
      const tip = document.createElement('div');
      tip.className = 'todo-empty';
      tip.textContent = '还没写东西，在下面输入 + 费用，按回车添加';
      body.appendChild(tip);
    }

    items.forEach(t => {
      const row = document.createElement('div');
      row.className = 'todo-item' + (t.done ? ' done' : '');
      row.innerHTML = `
        <button class="todo-check" title="${t.done ? '取消完成' : '标记完成'}">${t.done ? '✓' : ''}</button>
        <span class="todo-text">${escapeHtml(t.text)}</span>
        <span class="todo-cost">¥${formatMoney(t.cost || 0)}</span>
        <button class="btn-delete-small" title="删除">×</button>
      `;
      // 打勾 / 取消
      row.querySelector('.todo-check').addEventListener('click', () => toggleTodo(item.id, t.id));
      // 删除这条
      row.querySelector('.btn-delete-small').addEventListener('click', () => deleteTodo(item.id, t.id));
      body.appendChild(row);
    });

    // 输入一项 + 费用，回车添加
    const addRow = document.createElement('div');
    addRow.className = 'todo-add-row';
    addRow.innerHTML = `
      <input type="text" class="todo-name" placeholder="要买什么？">
      <input type="number" class="todo-cost-input" inputmode="decimal" placeholder="费用" step="0.01" min="0">
    `;
    const nameInput = addRow.querySelector('.todo-name');
    const costInput = addRow.querySelector('.todo-cost-input');
    // 任一输入框按回车都添加
    [nameInput, costInput].forEach(inp => {
      inp.addEventListener('keydown', e => {
        if (e.key === 'Enter') {
          e.preventDefault();
          addTodo(item.id, nameInput.value, costInput.value);
        }
      });
    });
    body.appendChild(addRow);

    // 删除整张清单
    const delBtn = document.createElement('button');
    delBtn.className = 'memo-delete';
    delBtn.textContent = '删除这张清单';
    delBtn.addEventListener('click', () => deleteList(item.id));
    body.appendChild(delBtn);

    card.appendChild(body);
    box.appendChild(card);
  });
}

// 简单转义，防止输入内容破坏页面
function escapeHtml(str) {
  return String(str).replace(/[&<>"]/g, ch => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'
  }[ch]));
}

// 渲染分类选择按钮
function renderCategories() {
  const grid = document.getElementById('categoryGrid');
  grid.innerHTML = '';
  CATEGORIES.forEach(cat => {
    const item = document.createElement('div');
    item.className = 'category-item' + (cat.name === selectedCategory ? ' active' : '');
    item.innerHTML = `
      <span class="cat-icon">${getIcon(cat.name)}</span>
      <span class="name">${cat.name}</span>
    `;
    // 点击切换选中分类
    item.addEventListener('click', () => {
      selectedCategory = cat.name;
      renderCategories(); // 重新渲染，更新高亮
    });
    grid.appendChild(item);
  });
}

// 渲染账单列表：按日期分组，每天一个标题，下面是当天所有账单
function renderRecords() {
  const records = loadRecords();
  const list = document.getElementById('recordList');
  const emptyTip = document.getElementById('emptyTip');
  list.innerHTML = '';

  // 按日期倒序，最新在上面；同一天里按添加时间倒序
  records.sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);

  if (records.length === 0) {
    emptyTip.style.display = 'block';
    return;
  }
  emptyTip.style.display = 'none';

  // 先按日期把账单分组：{ date, items, total }
  const groups = [];
  records.forEach(record => {
    let group = groups.find(g => g.date === record.date);
    if (!group) {
      group = { date: record.date, items: [], total: 0 };
      groups.push(group);
    }
    group.items.push(record);
    group.total += record.amount;
  });

  // 每一组渲染一个日期标题 + 当天的账单
  groups.forEach(group => {
    const dayBox = document.createElement('div');
    dayBox.className = 'day-group';

    // 日期标题（左上角日期 + 星期 + 当天合计）
    const head = document.createElement('div');
    head.className = 'day-head';
    head.innerHTML = `
      <span class="day-title">${formatDate(group.date)} <span class="day-weekday">${getWeekday(group.date)}</span></span>
      <span class="day-total">-¥${formatMoney(group.total)}</span>
    `;
    dayBox.appendChild(head);

    // 当天每条账单
    group.items.forEach(record => {
      const row = document.createElement('div');
      row.className = 'record-item';
      row.innerHTML = `
        <span class="record-icon">${getIcon(record.category)}</span>
        <div class="record-info">
          <div class="record-name">${record.category}</div>
          ${record.note ? `<div class="record-meta">${record.note}</div>` : ''}
        </div>
        <span class="record-amount">-¥${formatMoney(record.amount)}</span>
        <button class="btn-delete" title="删除">×</button>
      `;
      // 绑定删除按钮
      row.querySelector('.btn-delete').addEventListener('click', () => {
        deleteRecord(record.id);
      });
      dayBox.appendChild(row);
    });

    list.appendChild(dayBox);
  });
}

// 渲染本月统计（总额 + 分类占比）
function renderStats() {
  const records = loadRecords();
  const now = new Date();
  const thisMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

  // 只筛选本月的记录
  const monthRecords = records.filter(r => r.date.startsWith(thisMonth));
  const total = monthRecords.reduce((sum, r) => sum + r.amount, 0);

  // 更新顶部总额
  document.getElementById('monthTotal').textContent = `¥${formatMoney(total)}`;

  // 按分类汇总金额
  const byCategory = {};
  monthRecords.forEach(r => {
    byCategory[r.category] = (byCategory[r.category] || 0) + r.amount;
  });

  // 按金额从大到小排序
  const sorted = Object.entries(byCategory).sort((a, b) => b[1] - a[1]);

  const statsBox = document.getElementById('stats');
  statsBox.innerHTML = '';

  if (sorted.length === 0) {
    statsBox.innerHTML = '<p class="empty-tip">本月还没有数据</p>';
  } else {
  sorted.forEach(([name, amount]) => {
    const percent = total > 0 ? (amount / total) * 100 : 0;
    const row = document.createElement('div');
    row.className = 'stat-row';
    row.innerHTML = `
      <span class="stat-name">${getIcon(name)} ${name}</span>
      <div class="stat-bar-wrap">
        <div class="stat-bar" style="width: ${percent}%"></div>
      </div>
      <span class="stat-amount">¥${formatMoney(amount)}</span>
    `;
    statsBox.appendChild(row);
  });
  }
}

// 渲染历史各月统计（从新到旧，每月显示总额+分类明细）
function renderHistoryStats() {
  const records = loadRecords();
  const now = new Date();
  const thisMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

  // 按 YYYY-MM 分组，排除本月
  const byMonth = {};
  records.forEach(r => {
    const month = r.date.slice(0, 7); // "2026-11-30" -> "2026-11"
    if (month === thisMonth) return;  // 本月在第一部分显示，这里跳过
    if (!byMonth[month]) byMonth[month] = [];
    byMonth[month].push(r);
  });

  // 月份从新到旧排序
  const months = Object.keys(byMonth).sort((a, b) => b.localeCompare(a));

  const box = document.getElementById('historyStats');
  box.innerHTML = '';

  if (months.length === 0) {
    box.innerHTML = '<p class="empty-tip">还没有历史月份的记录</p>';
    return;
  }

  months.forEach(month => {
    const monthRecords = byMonth[month];
    const total = monthRecords.reduce((sum, r) => sum + r.amount, 0);

    // 该月分类汇总
    const byCategory = {};
    monthRecords.forEach(r => {
      byCategory[r.category] = (byCategory[r.category] || 0) + r.amount;
    });
    const sorted = Object.entries(byCategory).sort((a, b) => b[1] - a[1]);

    // 月份标题
    const title = document.createElement('div');
    title.className = 'history-month';
    const [y, m] = month.split('-');
    title.innerHTML = `<span class="history-month-name">${y}年${parseInt(m)}月</span><span class="history-month-total">¥${formatMoney(total)}</span>`;
    box.appendChild(title);

    // 分类明细
    const detail = document.createElement('div');
    detail.className = 'history-detail';
    sorted.forEach(([name, amount]) => {
      const percent = total > 0 ? (amount / total) * 100 : 0;
      detail.innerHTML += `
        <div class="stat-row">
          <span class="stat-name">${getIcon(name)} ${name}</span>
          <div class="stat-bar-wrap">
            <div class="stat-bar" style="width: ${percent}%"></div>
          </div>
          <span class="stat-amount">¥${formatMoney(amount)}</span>
        </div>
      `;
    });
    box.appendChild(detail);
  });
}

// 一键刷新所有界面
function renderAll() {
  renderPlan();
  renderRecords();
  renderStats();
  renderHistoryStats();
  renderBudgetPlanner();
  renderThemes();
}

// ---------- 5. 交互操作 ----------

// 添加一笔记录
function addRecord() {
  const amountInput = document.getElementById('amount');
  const noteInput = document.getElementById('note');
  const dateInput = document.getElementById('date');

  const amount = parseFloat(amountInput.value);

  // 简单校验：金额必须大于 0
  if (!amount || amount <= 0) {
    alert('请输入有效的金额');
    amountInput.focus();
    return;
  }

  const records = loadRecords();
  records.push({
    id: Date.now(),                    // 用时间戳当唯一编号
    amount: amount,
    category: selectedCategory,
    note: noteInput.value.trim(),
    date: dateInput.value || getToday()
  });

  saveRecords(records);

  // 清空输入框，方便记下一笔
  amountInput.value = '';
  noteInput.value = '';

  renderAll();

  // 保存成功后自动跳到本月预算页看结果
  switchPage('page-cycle');
}

// 删除一笔记录
function deleteRecord(id) {
  if (!confirm('确定删除这笔记录吗？')) return;
  const records = loadRecords().filter(r => r.id !== id);
  saveRecords(records);
  renderAll();
}

// 保存周期与预算
function savePlanFromForm() {
  const startInput = document.getElementById('planStart');
  const endInput = document.getElementById('planEnd');
  const budgetInput = document.getElementById('planBudget');

  if (!startInput.value) {
    alert('请选择起始时间');
    startInput.focus();
    return;
  }
  if (!endInput.value) {
    alert('请选择结束时间');
    endInput.focus();
    return;
  }

  // 用起止日期算天数（含首尾）
  const days = Math.round((parseDate(endInput.value) - parseDate(startInput.value)) / 86400000) + 1;
  if (days < 1) {
    alert('结束时间要晚于或等于起始时间');
    endInput.focus();
    return;
  }

  const budget = parseFloat(budgetInput.value);
  if (budgetInput.value === '' || isNaN(budget) || budget < 0) {
    alert('请输入有效的预算金额');
    budgetInput.focus();
    return;
  }

  // 起止时间一起存到原本的周期配置模块
  savePlan({
    startDate: startInput.value,
    endDate: endInput.value,
    days: days,       // 保留天数，兼容旧逻辑
    budget: budget
  });

  renderPlan();
  updatePlanLive();
}

// ------- 备忘录清单操作 -------

// 打开新建清单弹窗
function openListModal() {
  document.getElementById('newListName').value = '';
  document.getElementById('newListBudget').value = '';
  document.getElementById('listModal').classList.add('show');
  setTimeout(() => document.getElementById('newListName').focus(), 50);
}

// 关闭新建清单弹窗
function closeListModal() {
  document.getElementById('listModal').classList.remove('show');
}

// 确认新建清单
function createList() {
  const nameInput = document.getElementById('newListName');
  const budgetInput = document.getElementById('newListBudget');

  const name = nameInput.value.trim();
  if (!name) {
    alert('请填写计划清单名称');
    nameInput.focus();
    return;
  }
  const budget = parseFloat(budgetInput.value);
  if (budgetInput.value === '' || isNaN(budget) || budget < 0) {
    alert('请输入有效的预算金额');
    budgetInput.focus();
    return;
  }

  const list = loadOtherBudgets();
  list.push({
    id: Date.now() + Math.random(), // 避免同一毫秒添加重复
    name: name,
    budget: budget,
    items: [],
    collapsed: false
  });
  saveOtherBudgets(list);

  closeListModal();
  renderBudgetPlanner();
}

// 展开 / 收起某张清单
function toggleMemo(id) {
  const list = loadOtherBudgets();
  const item = list.find(x => x.id === id);
  if (!item) return;
  item.collapsed = !item.collapsed;
  saveOtherBudgets(list);
  renderBudgetPlanner();
}

// 往某张清单里添加一条（回车触发）
function addTodo(listId, text, costStr) {
  const textVal = String(text).trim();
  if (!textVal) {
    alert('请写下要买的东西');
    return;
  }
  const cost = parseFloat(costStr);
  if (costStr === '' || isNaN(cost) || cost < 0) {
    alert('请输入有效的费用');
    return;
  }

  const list = loadOtherBudgets();
  const item = list.find(x => x.id === listId);
  if (!item) return;
  item.items.push({
    id: Date.now() + Math.random(),
    text: textVal,
    cost: cost,
    done: false // 新加的是待处理圆圈
  });
  saveOtherBudgets(list);
  renderBudgetPlanner();
}

// 打勾 / 取消完成：只有打勾的才扣可支配
function toggleTodo(listId, todoId) {
  const list = loadOtherBudgets();
  const item = list.find(x => x.id === listId);
  if (!item) return;
  const todo = item.items.find(t => t.id === todoId);
  if (!todo) return;
  todo.done = !todo.done;
  saveOtherBudgets(list);
  renderBudgetPlanner(); // 重新渲染时可支配金额会自动重算
}

// 删除某条
function deleteTodo(listId, todoId) {
  const list = loadOtherBudgets();
  const item = list.find(x => x.id === listId);
  if (!item) return;
  item.items = item.items.filter(t => t.id !== todoId);
  saveOtherBudgets(list);
  renderBudgetPlanner();
}

// 删除整张清单
function deleteList(id) {
  if (!confirm('确定删除这张清单吗？')) return;
  const list = loadOtherBudgets().filter(item => item.id !== id);
  saveOtherBudgets(list);
  renderBudgetPlanner();
}

// ---------- 6. 底部导航切换 ----------

// 切换到指定页面
function switchPage(pageId) {
  // 切换页面显示
  document.querySelectorAll('.page').forEach(p => {
    p.classList.toggle('active', p.id === pageId);
  });
  // 切换底部标签高亮（中间的 + 按钮不高亮，保持常亮）
  document.querySelectorAll('.tab-item').forEach(tab => {
    tab.classList.toggle('active', tab.dataset.page === pageId);
  });
  // 切页后回到顶部
  window.scrollTo(0, 0);
}

// ---------- 7. 初始化 ----------
function init() {
  // 先应用保存的主题（必须在渲染界面前，否则颜色会闪一下）
  applyTheme(loadTheme());
  // 日期默认填今天
  document.getElementById('date').value = getToday();

  // 如果之前设过周期，把配置回填到输入框
  const plan = loadPlan();
  if (plan) {
    document.getElementById('planStart').value = plan.startDate;
    document.getElementById('planEnd').value = getPlanEndDate(plan); // 新数据用结束时间，旧数据推算
    document.getElementById('planBudget').value = plan.budget;
  } else {
    // 没设过的话，起始时间默认今天，结束时间默认 30 天后
    document.getElementById('planStart').value = getToday();
    document.getElementById('planEnd').value = addDays(getToday(), 29);
  }

  // 生成分类按钮
  renderCategories();

  // 绑定按钮
  document.getElementById('saveBtn').addEventListener('click', addRecord);
  document.getElementById('savePlanBtn').addEventListener('click', savePlanFromForm);

  // 新建清单弹窗：+ 打开、取消关闭、确定创建、点遮罩关闭
  document.getElementById('addListBtn').addEventListener('click', openListModal);
  document.getElementById('addListBtn2').addEventListener('click', openListModal);
  document.getElementById('cancelListBtn').addEventListener('click', closeListModal);
  document.getElementById('confirmListBtn').addEventListener('click', createList);
  document.getElementById('listModal').addEventListener('click', e => {
    if (e.target.id === 'listModal') closeListModal();
  });

  // 改动起止时间时，实时更新天数和"还剩多少天"
  document.getElementById('planStart').addEventListener('change', updatePlanLive);
  document.getElementById('planEnd').addEventListener('change', updatePlanLive);

  // 绑定底部导航：所有带 data-page 的按钮都能切页
  document.querySelectorAll('[data-page]').forEach(btn => {
    btn.addEventListener('click', () => switchPage(btn.dataset.page));
  });

  // 首次渲染界面
  renderAll();
  updatePlanLive();
}

// 页面加载完成后执行初始化
init();
