import {
  initDevUser,
  getMe,
  getCollection,
  getPacks,
  openPack,
  getAfkStatus,
  claimAfk,
  upgradeAfk,
  getPrestigeStatus,
  doPrestige,
  getMarket,
  listCardOnMarket,
  buyMarketListing,
  getLeaderboard,
  adminGetSettings,
  adminSetDropMultiplier,
  adminSetMarketFee,
  adminGrantCurrency,
  adminRecomputeLeaderboard,
  adminGetFraudFlags,
  adminBanUser,
  adminUnbanUser,
  adminResolveFraudFlag,
  adminGetModerators,
  adminAddModerator,
  adminRemoveModerator
} from './api.js';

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

async function bootstrap() {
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
  if (me && (me.isAdmin || me.isModerator)) {
    adminSettings = await adminGetSettings();
    adminFraudFlags = await adminGetFraudFlags(100);
    adminModerators = await adminGetModerators();
  }
  setState({ me, packs, collection, afk, prestige, market, leaderboard, adminSettings, adminFraudFlags, adminModerators });
}

function renderTabs() {
  const tabs = [
    { id: 'home', label: 'Главная' },
    { id: 'collection', label: 'Коллекция' },
    { id: 'market', label: 'Маркет' },
    { id: 'afk', label: 'AFK' },
    { id: 'rating', label: 'Рейтинг' }
  ];
  if (state.me && (state.me.isAdmin || state.me.isModerator)) {
    tabs.push({ id: 'admin', label: 'Админ' });
  }
  return `
    <div class="tabs">
      ${tabs
        .map(
          t => `<div class="tab ${state.activeTab === t.id ? 'active' : ''}" data-tab="${t.id}">
            ${t.label}
          </div>`
        )
        .join('')}
    </div>
  `;
}

function renderHome() {
  if (!state.me) return '';
  return `
    <div class="section">
      <h3>Профиль</h3>
      <div class="badge">ID: ${state.me.id}</div>
      <div class="badge">Баланс: ${state.me.balance} монет</div>
      <div class="badge">AFK: ${state.me.afkLevel} ур.</div>
      <div class="badge">Prestige: ${state.me.prestigeLevel}</div>
      <div class="badge">Сила коллекции: ${state.me.score}</div>
    </div>
    <div class="section">
      <h3>Наборы</h3>
      ${state.packs
        .map(
          p => `
          <div style="margin-bottom:6px;display:flex;justify-content:space-between;align-items:center;font-size:13px;">
            <div>
              <div><b>${p.name}</b></div>
              <div style="font-size:11px;opacity:0.8;">Код: ${p.code} • Цена: ${p.type === 'coins' ? p.price + ' монет' : 'донатный'}</div>
            </div>
            <button class="btn" data-pack-open="${p.code}">Открыть</button>
          </div>
        `
        )
        .join('')}
    </div>
  `;
}

function getRarityColor(r) {
  const map = {
    C: '#9ca3af',
    B: '#22c55e',
    A: '#3b82f6',
    S: '#a855f7',
    SSR: '#ec4899',
    UR: '#fbbf24'
  };
  return map[r] || '#e5e7eb';
}

function renderCollection() {
  if (!state.collection) return '<div class="section">Загрузка…</div>';
  return `
    <div class="section">
      <h3>Коллекция</h3>
      <div class="cards-grid">
        ${state.collection
          .map(
            c => `
            <div class="card-item">
              <img src="../assets/${c.image_key || 'card_c'}.png" alt="${c.name}" />
              <div class="card-title">${c.name}</div>
              <div class="card-rarity" style="color:${getRarityColor(c.rarity)};">
                ${c.rarity} • ${c.base_value} очк.
              </div>
              <button class="btn secondary" data-market-list-card="${c.user_card_id}">На маркет</button>
            </div>
          `
          )
          .join('')}
      </div>
    </div>
  `;
}

function renderMarket() {
  return `
    <div class="section">
      <h3>Маркет</h3>
      <div style="display:flex;gap:4px;margin-bottom:8px;">
        <input id="market-filter-name" placeholder="Поиск по названию" style="flex:2;padding:6px;border-radius:999px;border:none;font-size:12px;">
        <input id="market-filter-min" placeholder="Мин" style="flex:1;padding:6px;border-radius:999px;border:none;font-size:12px;">
        <input id="market-filter-max" placeholder="Макс" style="flex:1;padding:6px;border-radius:999px;border:none;font-size:12px;">
        <button class="btn secondary" id="market-filter-apply">OK</button>
      </div>
      <div>
        ${state.market
          .map(
            l => `
            <div style="border-radius:10px;border:1px solid rgba(255,255,255,0.08);padding:6px;margin-bottom:6px;font-size:12px;display:flex;justify-content:space-between;align-items:center;">
              <div>
                <div><b>${l.card_name}</b> <span style="color:${getRarityColor(l.rarity)}">${l.rarity}</span></div>
                <div style="opacity:0.8;font-size:11px;">Продавец: ${l.seller_username || l.seller_id}</div>
                <div style="font-size:11px;">Цена: ${l.price} монет</div>
              </div>
              <button class="btn" data-market-buy="${l.id}">Купить</button>
            </div>
          `
          )
          .join('') || '<p style="font-size:12px;opacity:0.8;">Пока нет лотов.</p>'}
      </div>
    </div>
  `;
}

function renderAfk() {
  if (!state.afk) return '<div class="section">Загрузка AFK…</div>';
  const prestige = state.prestige || {};
  const bonus = state.afk.prestigeBonusPct || 0;
  const canPrestige = !!prestige.canPrestige;
  return `
    <div>
      <div class="section">
        <h3>AFK фарм</h3>
        <p>Уровень: ${state.afk.level}</p>
        <p>Доход в час: ${state.afk.incomePerHour} монет ${bonus ? `(с учётом +${bonus}% престижа)` : ''}</p>
        <p>Дневной лимит: ${state.afk.dailyCap} монет (лимит не растёт от престижа)</p>
        <p>Накоплено сейчас: ${state.afk.generated} монет</p>
        <button class="btn" id="afk-claim-btn">Забрать</button>
        <button class="btn secondary" id="afk-upgrade-btn">Апгрейд</button>
      </div>

      <div class="section">
        <h3>Престиж (жёсткая система)</h3>
        <p>Престиж-уровень: <b>${prestige.prestigeLevel || 0}</b></p>
        <p>Legacy Shards: <b>${prestige.legacyShards || 0}</b></p>
        <p>Бонус к скорости AFK: <b>+${bonus}%</b> (кап +15%, дневной лимит не меняется)</p>
        ${
          prestige.minScore
            ? `<p>Условие престижа: сила коллекции ≥ ${prestige.minScore} и AFK уровень ≥ ${prestige.minAfkLevel}</p>`
            : ''
        }
        ${
          prestige.score != null
            ? `<p>Текущая сила коллекции: ${prestige.score}</p>`
            : ''
        }
        ${
          prestige.nextRewardShards
            ? `<p>Награда за следующий престиж: ${prestige.nextRewardShards} Legacy Shards</p>`
            : ''
        }
        ${
          canPrestige
            ? '<button class="btn" id="prestige-do-btn">Сделать престиж (сбросить баланс и AFK)</button>'
            : '<p style="font-size:12px;opacity:0.8;">Ещё рано для престижа. Продолжай усиливать коллекцию.</p>'
        }
      </div>
    </div>
  `;
}

function renderRating() {
  return `
    <div class="section">
      <h3>Топ коллекций</h3>
      ${
        state.leaderboard
          .map(
            (u, idx) => `
            <div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:4px;">
              <div>#${idx + 1} • ${u.username || 'Игрок ' + u.id}</div>
              <div>${u.score} очк. • P${u.prestige_level || 0}</div>
            </div>
          `
          )
          .join('') || '<p style="font-size:12px;opacity:0.8;">Данных пока нет.</p>'
      }
    </div>
  `;
}


function renderAdmin() {
  if (!state.me || (!state.me.isAdmin && !state.me.isModerator)) return '<div class="section">Нет доступа</div>';
  const s = state.adminSettings || { dropMultiplier: 1, marketFeePercent: 5 };
  const mods = state.adminModerators || [];
  const isSuper = !!state.me.isAdmin;
  return `
    <div class="section">
      <h3>Админ панель</h3>
      <p style="font-size:12px;opacity:0.8;">Управление дропом, комиссией, тестовой валютой, модераторами и антифродом.</p>
    </div>
    <div class="section">
      <h4>Глобальные настройки</h4>
      <p>Drop multiplier: <input id="admin-drop" value="${s.dropMultiplier}" style="width:60px;"> <button class="btn secondary" id="admin-drop-save">Сохранить</button></p>
      <p>Комиссия маркета (%): <input id="admin-fee" value="${s.marketFeePercent}" style="width:60px;"> <button class="btn secondary" id="admin-fee-save">Сохранить</button></p>
    </div>
    <div class="section">
      <h4>Баланс и рейтинг</h4>
      <p>
        Выдать монеты: userId
        <input id="admin-grant-user" style="width:60px;">
        сумма
        <input id="admin-grant-amount" style="width:80px;">
        <button class="btn secondary" id="admin-grant-btn">Ok</button>
      </p>
      <p><button class="btn secondary" id="admin-recompute-leaderboard">Пересчитать рейтинг (логический)</button></p>
    </div>
    <div class="section">
      <h4>Модераторы</h4>
      <p style="font-size:12px;opacity:0.8;">Администраторы и модераторы не участвуют в рейтинге коллекций.</p>
      <div style="margin-bottom:6px;">
        ${
          mods.length
            ? mods
                .map(
                  m => `
            <div style="display:flex;justify-content:space-between;align-items:center;font-size:12px;margin-bottom:4px;">
              <div>
                <b>${m.username || ('Игрок ' + m.id)}</b>
                <span class="badge">${m.is_admin ? 'ADMIN' : 'MOD'}</span>
              </div>
              ${
                isSuper && !m.is_admin
                  ? `<button class="btn secondary" data-admin-mod-remove="${m.id}">Убрать модератора</button>`
                  : ''
              }
            </div>
          `
                )
                .join('')
            : '<p style="font-size:12px;opacity:0.8;">Модераторов пока нет.</p>'
        }
      </div>
      ${
        isSuper
          ? `
        <div style="font-size:12px;">
          Добавить модератора (userId):
          <input id="admin-mod-add-id" style="width:80px;">
          <button class="btn secondary" id="admin-mod-add-btn">Добавить</button>
        </div>
      `
          : ''
      }
    </div>
    <div class="section">
      <h4>Антифрод</h4>
      <button class="btn secondary" id="admin-fraud-refresh">Обновить список</button>
      <div style="margin-top:8px;">
        ${
          state.adminFraudFlags && state.adminFraudFlags.length
            ? state.adminFraudFlags
                .map(
                  f => `
              <div style="border:1px solid rgba(255,255,255,0.15);border-radius:6px;padding:6px;margin-bottom:6px;font-size:11px;">
                <div><b>#${f.id}</b> • userId=${f.user_id} • ${f.username || ''}</div>
                <div style="opacity:0.8;">Тип: ${f.type} • severity: ${f.severity} • ${f.resolved ? 'resolved' : 'ACTIVE'}</div>
                <div>${f.comment || ''}</div>
                <div style="margin-top:4px;display:flex;gap:4px;flex-wrap:wrap;">
                  <button class="btn secondary" data-admin-fraud-ban="${f.user_id}">Бан</button>
                  <button class="btn secondary" data-admin-fraud-unban="${f.user_id}">Разбан</button>
                  <button class="btn secondary" data-admin-fraud-resolve="${f.id}">Флаг обработан</button>
                </div>
              </div>
            `
                )
                .join('')
            : '<p style="font-size:12px;opacity:0.8;">Подозрительных событий нет.</p>'
        }
      </div>
    </div>
  `;
}
function render() {
  const app = document.getElementById('app');
  if (!app) return;
  const tab = state.activeTab;
  let content = '';
  if (!state.me) {
    app.innerHTML = 'Загрузка…';
    return;
  }
  if (tab === 'home') content = renderHome();
  else if (tab === 'collection') content = renderCollection();
  else if (tab === 'market') content = renderMarket();
  else if (tab === 'afk') content = renderAfk();
  else if (tab === 'rating') content = renderRating();
  else if (tab === 'admin') content = renderAdmin();

  app.innerHTML = `
    <div class="card">
      <div class="header">
        <div class="header-logo">
          <img src="../assets/logo.png" alt="logo">
        </div>
        <div>
          <div class="header-title">Card Legacy</div>
          <div class="header-sub">Коллекционная мини-игра в Telegram</div>
        </div>
      </div>
      ${renderTabs()}
      ${content}
    </div>
  `;

  const tabEls = app.querySelectorAll('.tab[data-tab]');
  tabEls.forEach(el => {
    el.addEventListener('click', () => {
      const id = el.getAttribute('data-tab');
      setState({ activeTab: id });
    });
  });

  // Packs
  app.querySelectorAll('[data-pack-open]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const code = btn.getAttribute('data-pack-open');
      const res = await openPack(code);
      if (res.error) {
        alert(res.error);
        return;
      }
      const [me, collection] = await Promise.all([getMe(), getCollection()]);
      setState({ me, collection });
      alert(`Открыт набор ${code}, получено карт: ${res.cards.length}`);
    });
  });

  // Collection -> market listing
  app.querySelectorAll('[data-market-list-card]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const id = Number(btn.getAttribute('data-market-list-card'));
      const priceStr = prompt('Цена в монетах:');
      const price = Number(priceStr);
      if (!price || price <= 0) return;
      const res = await listCardOnMarket(id, price);
      if (res.error) alert(res.error);
      const market = await getMarket({});
      setState({ market });
    });
  });

  // Market filter & buy
  const filterBtn = app.querySelector('#market-filter-apply');
  if (filterBtn) {
    filterBtn.addEventListener('click', async () => {
      const name = app.querySelector('#market-filter-name').value;
      const minPrice = app.querySelector('#market-filter-min').value;
      const maxPrice = app.querySelector('#market-filter-max').value;
      const market = await getMarket({
        name,
        minPrice: minPrice ? Number(minPrice) : undefined,
        maxPrice: maxPrice ? Number(maxPrice) : undefined
      });
      setState({ market });
    });
  }
  app.querySelectorAll('[data-market-buy]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const id = Number(btn.getAttribute('data-market-buy'));
      const res = await buyMarketListing(id);
      if (res.error) {
        alert(res.error);
        return;
      }
      const [me, collection, market] = await Promise.all([getMe(), getCollection(), getMarket({})]);
      setState({ me, collection, market });
    });
  });

  // AFK
  const afkClaimBtn = app.querySelector('#afk-claim-btn');
  if (afkClaimBtn) {
    afkClaimBtn.addEventListener('click', async () => {
      const status = await claimAfk();
      const me = await getMe();
      setState({ afk: status, me });
    });
  }
  const afkUpgradeBtn = app.querySelector('#afk-upgrade-btn');
  if (afkUpgradeBtn) {
    afkUpgradeBtn.addEventListener('click', async () => {
      const status = await upgradeAfk();
      const me = await getMe();
      setState({ afk: status, me });
    });
  }
  const prestigeBtn = app.querySelector('#prestige-do-btn');
  if (prestigeBtn) {
    prestigeBtn.addEventListener('click', async () => {
      const ok = confirm('Сделать престиж? Баланс монет и AFK-уровень будут сброшены.');
      if (!ok) return;
      const res = await doPrestige();
      if (res.error) {
        alert(res.error);
        return;
      }
      alert(`Престиж выполнен. Новый уровень: ${res.prestigeLevel}, получено шардов: ${res.rewardShards}.`);
      const [me, afk, prestige] = await Promise.all([getMe(), getAfkStatus(), getPrestigeStatus()]);
      setState({ me, afk, prestige });
    });
  }

  // Admin
  if (state.me && (state.me.isAdmin || state.me.isModerator)) {
    const dropSave = app.querySelector('#admin-drop-save');
    if (dropSave) {
      dropSave.addEventListener('click', async () => {
        const v = app.querySelector('#admin-drop').value;
        const r = await adminSetDropMultiplier(Number(v));
        if (r.error) alert(r.error);
        else alert('Сохранено');
      });
    }
    const feeSave = app.querySelector('#admin-fee-save');
    if (feeSave) {
      feeSave.addEventListener('click', async () => {
        const v = app.querySelector('#admin-fee').value;
        const r = await adminSetMarketFee(Number(v));
        if (r.error) alert(r.error);
        else alert('Сохранено');
      });
    }
    const grantBtn = app.querySelector('#admin-grant-btn');
    if (grantBtn) {
      grantBtn.addEventListener('click', async () => {
        const userId = Number(app.querySelector('#admin-grant-user').value);
        const amount = Number(app.querySelector('#admin-grant-amount').value);
        const r = await adminGrantCurrency(userId, amount);
        if (r.error) alert(r.error);
        else alert('Готово');
      });
    }
    const recomputeBtn = app.querySelector('#admin-recompute-leaderboard');
    if (recomputeBtn) {
      recomputeBtn.addEventListener('click', async () => {
        const r = await adminRecomputeLeaderboard();
        if (r.error) alert(r.error);
        else {
          alert('Рейтинг пересчитан логически');
          const leaderboard = await getLeaderboard();
          setState({ leaderboard });
        }
      });
    }
    const fraudRefresh = app.querySelector('#admin-fraud-refresh');
    if (fraudRefresh) {
      fraudRefresh.addEventListener('click', async () => {
        const flags = await adminGetFraudFlags(100);
        setState({ adminFraudFlags: flags });
      });
    }
    app.querySelectorAll('[data-admin-fraud-ban]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const userId = Number(btn.getAttribute('data-admin-fraud-ban'));
        const r = await adminBanUser(userId);
        if (r.error) alert(r.error);
        else alert('Пользователь забанен');
      });
    });
    app.querySelectorAll('[data-admin-fraud-unban]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const userId = Number(btn.getAttribute('data-admin-fraud-unban'));
        const r = await adminUnbanUser(userId);
        if (r.error) alert(r.error);
        else alert('Пользователь разбанен');
      });
    });
    app.querySelectorAll('[data-admin-fraud-resolve]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const flagId = Number(btn.getAttribute('data-admin-fraud-resolve'));
        const r = await adminResolveFraudFlag(flagId);
        if (r.error) alert(r.error);
        else {
          alert('Флаг помечен обработанным');
          const flags = await adminGetFraudFlags(100);
          setState({ adminFraudFlags: flags });
        }
      });

    // Moderators management (only superadmin can change list)
    const modAddBtn = app.querySelector('#admin-mod-add-btn');
    if (modAddBtn) {
      modAddBtn.addEventListener('click', async () => {
        const idStr = app.querySelector('#admin-mod-add-id').value;
        const userId = Number(idStr);
        if (!userId) return;
        const r = await adminAddModerator(userId);
        if (r.error) alert(r.error);
        else {
          alert('Модератор добавлен');
          const mods = await adminGetModerators();
          setState({ adminModerators: mods });
        }
      });
    }
    app.querySelectorAll('[data-admin-mod-remove]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const userId = Number(btn.getAttribute('data-admin-mod-remove'));
        const r = await adminRemoveModerator(userId);
        if (r.error) alert(r.error);
        else {
          alert('Модератор снят');
          const mods = await adminGetModerators();
          setState({ adminModerators: mods });
        }
      });
    });
    });
  }
}

bootstrap().catch(err => {
  console.error(err);
  const app = document.getElementById('app');
  if (app) app.innerText = 'Ошибка инициализации: ' + err.message;
});
