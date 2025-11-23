
import {
  initDevUser,
  getMe,
  getPacks,
  getCollection,
  getAfkStatus,
  getPrestigeStatus,
  getMarket,
  getLeaderboard,
  adminGetSettings,
  adminGetFraudFlags,
  adminGetModerators
} from './api.js';

const TABS = [
  { id: 'home', label: 'Главная' },
  { id: 'collection', label: 'Коллекция' },
  { id: 'packs', label: 'Паки' },
  { id: 'market', label: 'Маркет' },
  { id: 'afk', label: 'AFK доход' },
  { id: 'prestige', label: 'Престиж' },
  { id: 'leaderboard', label: 'Рейтинг' },
  { id: 'admin', label: 'Overseer', adminOnly: true }
];

let state = {
  me: null,
  packs: [],
  collection: [],
  afk: null,
  prestige: null,
  market: [],
  leaderboard: [],
  adminSettings: null,
  adminFraudFlags: [],
  adminModerators: [],
  loading: false,
  activeTab: 'home'
};

function setState(patch) {
  state = { ...state, ...patch };
  render();
}

function el(tag, className, children) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (typeof children === 'string') {
    node.textContent = children;
  } else if (Array.isArray(children)) {
    children.forEach(ch => ch && node.appendChild(ch));
  } else if (children instanceof Node) {
    node.appendChild(children);
  }
  return node;
}

function formatNumber(n) {
  if (n == null) return '0';
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + 'M';
  if (n >= 1_000) return (n / 1_000).toFixed(1) + 'K';
  return String(n);
}

function renderPlayerPanel() {
  const root = document.getElementById('player-panel');
  if (!root) return;
  root.innerHTML = '';
  const { me, prestige } = state;
  if (!me) {
    root.textContent = 'Загрузка профиля...';
    return;
  }
  const name = el('div', 'player-name', me.username || ('User #' + me.id));
  const roleBadge = me.is_admin
    ? el('div', 'player-role-badge', 'OVERSEER')
    : me.is_moderator
      ? el('div', 'player-role-badge', 'MOD')
      : null;
  const mainLine = el('div', 'player-main-line', [name, roleBadge].filter(Boolean));
  const currencies = el('div', 'player-currencies', [
    (() => {
      const pill = el('div', 'currency-pill currency-pill--gold');
      pill.appendChild(el('div', 'currency-icon currency-icon--gold'));
      pill.appendChild(el('span', '', formatNumber(me.coins ?? 0) + ' CR'));
      return pill;
    })(),
    (() => {
      const pill = el('div', 'currency-pill');
      pill.appendChild(el('div', 'currency-icon'));
      pill.appendChild(el('span', '', formatNumber(prestige?.prestigePoints ?? 0) + ' PR'));
      return pill;
    })()
  ]);
  root.appendChild(mainLine);
  root.appendChild(currencies);
}

function renderTabs() {
  const bar = document.getElementById('tab-bar');
  if (!bar) return;
  bar.innerHTML = '';
  const { me, activeTab } = state;
  const isAdmin = me && (me.is_admin || me.is_moderator);
  const visibleTabs = TABS.filter(t => !t.adminOnly || isAdmin);
  visibleTabs.forEach(t => {
    const btn = el('button', 'tab-button' + (t.id === activeTab ? ' tab-button--active' : ''), t.label);
    btn.addEventListener('click', () => setState({ activeTab: t.id }));
    bar.appendChild(btn);
  });
}

function rarityOrder(r) {
  const map = { 'C': 1, 'B': 2, 'A': 3, 'S': 4, 'SSR': 5, 'UR': 6 };
  return map[r] || 0;
}

function renderCollectionView(container) {
  const { collection } = state;
  const titleRow = el('div', 'view-title-row', [
    el('div', 'view-title', 'Коллекция'),
    el('div', 'view-subtitle', `Всего карт: ${collection.length}`)
  ]);
  const chips = el('div', 'chip-row', [
    el('div', 'chip chip--accent', 'По редкости'),
    el('div', 'chip', 'Фракции'),
    el('div', 'chip', 'Дубликаты')
  ]);
  const grid = el('div', 'card-grid');
  const sorted = [...collection].sort((a, b) => {
    const r = rarityOrder(b.rarity) - rarityOrder(a.rarity);
    if (r !== 0) return r;
    return (b.value || 0) - (a.value || 0);
  });
  sorted.forEach(card => {
    const cls = 'card-frame card--' + (card.rarity || 'C');
    const frame = el('div', cls);
    const top = el('div', 'card-inner-top', [
      el('div', 'card-rarity', card.rarity || 'C'),
      el('div', 'card-faction', card.faction || 'NEON')
    ]);
    const art = el('div', 'card-art');
    if (card.image_key) {
      art.style.backgroundImage = `url("/public/assets/${card.image_key}.png")`;
    } else {
      art.style.backgroundImage = 'radial-gradient(circle at 0 0, #4d8dff, #050510)';
    }
    const bottom = el('div', 'card-bottom', [
      el('div', 'card-name', card.name || card.code || 'Безымянная'),
      (() => {
        const v = el('div', 'card-value');
        v.appendChild(el('span', '', '⧉'));
        v.appendChild(el('span', '', String(card.value ?? card.base_value ?? 0)));
        return v;
      })()
    ]);
    frame.appendChild(top);
    frame.appendChild(art);
    frame.appendChild(bottom);
    grid.appendChild(frame);
  });
  container.appendChild(titleRow);
  container.appendChild(chips);
  container.appendChild(grid);
}

function renderSimpleTextView(title, subtitle, contentHtml) {
  const container = document.createElement('div');
  container.innerHTML = `
    <div class="view-title-row">
      <div class="view-title">${title}</div>
      <div class="view-subtitle">${subtitle}</div>
    </div>
    <div class="view-body">${contentHtml}</div>
  `;
  return container;
}

function renderPacksView(container) {
  const { packs } = state;
  const titleRow = el('div', 'view-title-row', [
    el('div', 'view-title', 'Паки'),
    el('div', 'view-subtitle', 'Открывайте паки и собирайте редкие карты')
  ]);
  const list = el('div', 'chip-row');
  packs.forEach(p => {
    const btn = el('button', 'btn btn--purple', [
      el('span', '', p.name || p.code || 'Пак'),
      el('span', '', `• ${p.price} CR`)
    ]);
    btn.addEventListener('click', () => {
      alert('Анимация открытия пака будет здесь (в проде подключим WebP-эффекты).');
    });
    list.appendChild(btn);
  });
  container.appendChild(titleRow);
  container.appendChild(list);
}

function renderMarketView(container) {
  const { market } = state;
  const titleRow = el('div', 'view-title-row', [
    el('div', 'view-title', 'Маркет'),
    el('div', 'view-subtitle', 'Торгуйте картами с другими игроками')
  ]);
  const list = el('div', 'chip-row');
  market.slice(0, 12).forEach(item => {
    const btn = el('button', 'btn btn--blue', [
      el('span', '', item.card?.name || item.card?.code || 'Карта'),
      el('span', '', `${item.price} CR`)
    ]);
    list.appendChild(btn);
  });
  container.appendChild(titleRow);
  container.appendChild(list);
}

function renderAfkView(container) {
  const { afk } = state;
  const titleRow = el('div', 'view-title-row', [
    el('div', 'view-title', 'AFK доход'),
    el('div', 'view-subtitle', 'Пассивный заработок монет в кибер-сети')
  ]);
  const body = el('div', 'view-body');
  const rate = afk?.currentRate ?? 0;
  const cap = afk?.dailyCap ?? 0;
  body.innerHTML = `
    <p>Текущий доход: <strong>${rate}</strong> CR / час</p>
    <p>Лимит на день: <strong>${cap}</strong> CR</p>
    <p style="font-size:11px;color:#9ca3c7;">Система жёстко контролирует честность фарма. Любые аномалии фиксируются антифродом.</p>
  `;
  container.appendChild(titleRow);
  container.appendChild(body);
}

function renderPrestigeView(container) {
  const { prestige } = state;
  const titleRow = el('div', 'view-title-row', [
    el('div', 'view-title', 'Престиж'),
    el('div', 'view-subtitle', 'Долгосрочный прогресс и мягкий ресет')
  ]);
  const body = el('div', 'view-body');
  body.innerHTML = `
    <p>Уровень престижа: <strong>${prestige?.level ?? 0}</strong></p>
    <p>Очки престижа: <strong>${prestige?.prestigePoints ?? 0}</strong></p>
  `;
  container.appendChild(titleRow);
  container.appendChild(body);
}

function renderLeaderboardView(container) {
  const { leaderboard } = state;
  const titleRow = el('div', 'view-title-row', [
    el('div', 'view-title', 'Рейтинг'),
    el('div', 'view-subtitle', 'По стоимости коллекции')
  ]);
  const body = document.createElement('div');
  body.className = 'view-body';
  const list = document.createElement('ol');
  list.style.paddingLeft = '18px';
  leaderboard.forEach((row, idx) => {
    const li = document.createElement('li');
    li.textContent = `${row.username || ('User ' + row.userId)} — ${formatNumber(row.value || 0)} CRV`;
    list.appendChild(li);
  });
  body.appendChild(list);
  container.appendChild(titleRow);
  container.appendChild(body);
}

function renderAdminView(container) {
  const { me, adminSettings, adminFraudFlags, adminModerators } = state;
  if (!me || !(me.is_admin || me.is_moderator)) {
    container.appendChild(renderSimpleTextView('Overseer', 'Доступ ограничен', '<p>У вас нет прав для этой панели.</p>'));
    return;
  }
  const wrapper = document.createElement('div');
  wrapper.innerHTML = `
    <div class="view-title-row">
      <div class="view-title">Overseer Panel</div>
      <div class="view-subtitle">Глобальные настройки, ивенты и антифрод</div>
    </div>
  `;
  const body = document.createElement('div');
  body.className = 'view-body';
  body.innerHTML = `
    <p style="font-size:11px;color:#9ca3c7;">Здесь вы сможете запускать сезонные ивенты, менять глобальные шансы дропа, управлять модераторами и просматривать флаги антифрода. Функционал зависит от сервера.</p>
  `;
  wrapper.appendChild(body);
  container.appendChild(wrapper);
}

function render() {
  renderPlayerPanel();
  renderTabs();
  const container = document.getElementById('view-container');
  if (!container) return;
  container.innerHTML = '';
  if (state.loading) {
    container.textContent = 'Загрузка...';
    return;
  }
  switch (state.activeTab) {
    case 'home':
      container.appendChild(
        renderSimpleTextView(
          'Главная',
          'Добро пожаловать в LEGACYCARDS',
          '<p>Собирайте коллекцию киберпанк-карт, торгуйте с другими игроками и развивайте свой AFK-доход. Ваша цель — стать самым ценным коллекционером вселенной.</p>'
        )
      );
      break;
    case 'collection':
      renderCollectionView(container);
      break;
    case 'packs':
      renderPacksView(container);
      break;
    case 'market':
      renderMarketView(container);
      break;
    case 'afk':
      renderAfkView(container);
      break;
    case 'prestige':
      renderPrestigeView(container);
      break;
    case 'leaderboard':
      renderLeaderboardView(container);
      break;
    case 'admin':
      renderAdminView(container);
      break;
    default:
      container.textContent = 'Неизвестная вкладка';
  }
}

async function bootstrap() {
  setState({ loading: true });
  await initDevUser();
  const [me, packs, collection, afk, prestige, market, leaderboard] = await Promise.all([
    getMe(),
    getPacks(),
    getCollection(),
    getAfkStatus(),
    getPrestigeStatus(),
    getMarket({}),
    getLeaderboard()
  ]);
  let adminSettings = null;
  let adminFraudFlags = [];
  let adminModerators = [];
  if (me && (me.is_admin || me.is_moderator)) {
    try {
      adminSettings = await adminGetSettings();
      adminFraudFlags = await adminGetFraudFlags();
      adminModerators = await adminGetModerators();
    } catch (e) {
      console.warn('Admin data fetch failed', e);
    }
  }
  setState({
    me,
    packs,
    collection,
    afk,
    prestige,
    market,
    leaderboard,
    adminSettings,
    adminFraudFlags,
    adminModerators,
    loading: false
  });
}

bootstrap().catch(err => {
  console.error(err);
  const container = document.getElementById('view-container');
  if (container) {
    container.innerHTML = '<p>Ошибка инициализации: ' + (err.message || err) + '</p>';
  }
});
