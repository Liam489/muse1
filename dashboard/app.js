// Token Launch Radar (model radar-2). Reads window.RADAR from data.js beside this page and
// renders the ranked board, filters, a per-protocol drawer and the live-token view. No network:
// every figure shown comes from the snapshot data shipped with the page.
(function () {
  'use strict';
  var DATA = window.RADAR || null;
  var countEl = document.getElementById('count');
  if (!DATA || !DATA.rows) {
    if (countEl) countEl.textContent = 'Snapshot data did not load.';
    return;
  }

  var state = { q: '', category: 'all', chain: 'all', tvl: 'all', wl: false, tab: 'pre', sort: 'implied', dir: -1, selected: null };
  var drawerOpen = false, returnFocus = null;

  var usd0 = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
  function fmtUsd(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    if (Math.abs(n) >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
    if (Math.abs(n) >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
    if (Math.abs(n) >= 1e3) return '$' + Math.round(n / 1e3) + 'K';
    return usd0.format(n);
  }
  function fmtPct(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    return (n > 0 ? '+' : '') + n.toFixed(2) + '%';
  }
  function fmtAge(d) {
    if (d === null || d === undefined) return 'unknown';
    if (d >= 365) return (d / 365).toFixed(1) + 'y';
    return Math.max(0, Math.round(d)) + 'd';
  }
  function fmtMult(n) { return 'x' + n.toFixed(4).replace(/0+$/, '').replace(/\.$/, '.0'); }
  function esc(s) {
    return String(s === null || s === undefined ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }

  // ---- radar-2 model: the page recomputes each row from the snapshot figures and checks the
  // number the board carries, so the page's code and the board's data are visibly the same arithmetic.
  function chainsCount(r) { return (typeof r.chains_count === 'number' ? r.chains_count : (r.chains || []).length); }
  function impliedOf(r) {
    var change = (r.change_7d === null || r.change_7d === undefined) ? 0 : r.change_7d;
    var growthPct = clamp(change, -60, 120);
    var growthMult = 1 + (growthPct / 100) * 0.5;
    var age = (r.age_days === null || r.age_days === undefined) ? 365 : r.age_days;
    var maturityMult = 0.6 + (Math.min(Math.max(age, 0), 1095) / 1095) * 0.4;
    var n = chainsCount(r);
    var breadthMult = 1 + 0.05 * Math.min(Math.max(n - 1, 0), 4);
    var base = r.tvl_usd * 0.25;
    var value = Math.max(1, Math.round(base * growthMult * maturityMult * breadthMult));
    return {
      value: value, base: base,
      growthMult: growthMult,
      maturityMult: maturityMult,
      breadthMult: breadthMult,
      growthPct: growthPct, ageUsed: age, chains: n
    };
  }

  // ---- farm plan: a verbatim port of lib/model.ts farmSteps, so the page shows exactly the
  // steps board.json carries. Category, chains, TVL and age decide the action, the capital,
  // the hold and every cost and time. No name is special-cased.
  function chainOf(p) { return (p.chains && p.chains.length > 0) ? p.chains[0] : 'its main chain'; }
  function capitalFor(p) {
    if (p.tvl_usd >= 5e9) return 250;
    if (p.tvl_usd >= 1e9) return 150;
    if (p.tvl_usd >= 1e8) return 100;
    return 50;
  }
  function holdDaysFor(age) {
    if (age === null || age === undefined) return 30;
    if (age < 180) return 60;
    if (age < 365) return 45;
    return 30;
  }
  function gasTier(chain) {
    if (chain === 'Ethereum') return 'about $5-$15 of gas per transaction on Ethereum';
    if (chain === 'Arbitrum' || chain === 'Optimism' || chain === 'Base' || chain === 'Linea' ||
        chain === 'zkSync Era' || chain === 'Blast' || chain === 'Scroll' || chain === 'Mantle' ||
        chain === 'Mode' || chain === 'Polygon zkEVM' || chain === 'Starknet')
      return 'about $0.50-$2 of gas per transaction on ' + chain;
    if (chain === 'Solana') return 'about $0.01-$0.05 of gas per transaction on Solana';
    return 'about $0.50-$3 of gas per transaction on ' + chain;
  }
  function actionFor(p, capital, chain) {
    var c = (p.category || '').toLowerCase(), n = p.name;
    if (c.indexOf('lend') >= 0 || c.indexOf('cdp') >= 0 || c.indexOf('collateral') >= 0 || c.indexOf('uncollateralized') >= 0)
      return 'Supply $' + capital + ' of USDC to ' + n + ' on ' + chain + ' and keep the position open so it counts in the protocol\'s snapshots.';
    if (c.indexOf('perpetual') >= 0)
      return 'Deposit $' + capital + ' of USDC as margin on ' + n + ' on ' + chain + ' and open one small hedge, then leave the margin in place.';
    if (c.indexOf('derivative') >= 0)
      return 'Deposit $' + capital + ' of USDC as margin for one small derivatives position on ' + n + ' on ' + chain + ' and keep it open.';
    if (c.indexOf('dex') >= 0 || c.indexOf('amm') >= 0 || c.indexOf('liquidity manager') >= 0)
      return 'Provide $' + capital + ' of liquidity to ' + n + '\'s main pool on ' + chain + ' and keep the position open.';
    if (c.indexOf('bridge') >= 0)
      return 'Bridge $' + capital + ' of USDC to ' + chain + ' through ' + n + ' and use the bridged funds inside its app.';
    if (c.indexOf('staking') >= 0 || c.indexOf('restak') >= 0)
      return 'Stake $' + capital + ' of the chain\'s staking asset through ' + n + ' on ' + chain + ' and keep the receipt token.';
    if (c.indexOf('prediction') >= 0)
      return 'Fund $' + capital + ' and place one market position on ' + n + ' on ' + chain + ', then leave the position to settle.';
    if (c.indexOf('option') >= 0)
      return 'Deposit $' + capital + ' of USDC as collateral on ' + n + ' on ' + chain + ' and open one small options position.';
    if (c.indexOf('insurance') >= 0)
      return 'Buy $' + capital + ' of cover from ' + n + ' on ' + chain + ' and keep the policy active.';
    if (c.indexOf('stable') >= 0)
      return 'Mint or deposit $' + capital + ' of the stable asset through ' + n + ' on ' + chain + ' and hold it.';
    if (c.indexOf('rwa') >= 0)
      return 'Mint $' + capital + ' of the protocol\'s yield asset on ' + chain + ' and hold it in your wallet.';
    if (c.indexOf('nft') >= 0)
      return 'Use $' + capital + ' to mint or trade through ' + n + '\'s marketplace on ' + chain + ' and keep the asset in your wallet.';
    if (c.indexOf('gaming') >= 0 || c.indexOf('game') >= 0)
      return 'Deposit $' + capital + ' into ' + n + ' on ' + chain + ' and play one full session so the wallet is active.';
    if (c.indexOf('payment') >= 0 || c.indexOf('card') >= 0)
      return 'Spend $' + capital + ' through ' + n + ' on ' + chain + ' and keep the receipt for your farm log.';
    if (c.indexOf('privacy') >= 0)
      return 'Deposit $' + capital + ' into ' + n + '\'s private pool on ' + chain + ' and keep the position open.';
    if (c.indexOf('cross chain') >= 0 || c.indexOf('cross-chain') >= 0)
      return 'Move $' + capital + ' across chains through ' + n + ' on ' + chain + ' and use the funds on the destination chain.';
    if (c.indexOf('aggregator') >= 0 || c.indexOf('allocator') >= 0 || c.indexOf('curator') >= 0)
      return 'Deposit $' + capital + ' into a ' + n + ' vault on ' + chain + ' and keep the shares.';
    if (c.indexOf('yield') >= 0 || c.indexOf('farm') >= 0 || c.indexOf('leveraged') >= 0 || c.indexOf('basis') >= 0 || c.indexOf('interest rate') >= 0)
      return 'Deposit $' + capital + ' into ' + n + '\'s yield strategy on ' + chain + ' and keep the position open.';
    if (c.indexOf('index') >= 0)
      return 'Buy $' + capital + ' of the index token through ' + n + ' on ' + chain + ' and hold it.';
    return 'Deposit $' + capital + ' of USDC into ' + n + ' on ' + chain + ' and keep the position open.';
  }
  function stepText(s) {
    var out = s.text + ' Cost: ' + s.cost + '. Time: ' + s.time + '.';
    if (out.length > 600) out = out.slice(0, 596) + '...';
    if (out.length < 20) out += ' Hold the position and check the protocol\'s own page.';
    return out;
  }
  function farmSteps(p) {
    var chain = chainOf(p), capital = capitalFor(p), hold = holdDaysFor(p.age_days), gas = gasTier(chain);
    var action = actionFor(p, capital, chain);
    var secondChain = (p.chains && p.chains.length >= 2) ? p.chains[1] : null;
    var diversify = secondChain !== null
      ? 'Repeat the same position on ' + secondChain + ' as well, so the farm is not tied to one chain\'s snapshot.'
      : 'Open a second position of the same kind on ' + chain + ' in a different pool or vault, so the farm is not tied to one pool.';
    return [
      { text: 'Use a fresh wallet that holds only the funds you plan to farm, and keep its seed phrase offline on paper, never in a screenshot or a chat.',
        cost: 'no capital, about $1 of gas to fund it', time: '10 minutes' },
      { text: action,
        cost: '$' + capital + ' of capital and ' + gas, time: '15 minutes to set up' },
      { text: 'Do one qualifying action every week, such as a deposit, a swap, a borrow or a vote, so the wallet stays active.',
        cost: gas + ' a week', time: '10 minutes a week' },
      { text: 'Hold the position for at least ' + hold + ' days so the activity spans more than one snapshot window.',
        cost: 'the $' + capital + ' stays in the position', time: hold + ' days' },
      { text: 'Before you withdraw, open the protocol\'s own points or rewards page from its official site and claim only through the link it publishes; never pay a fee to claim.',
        cost: 'no fee to check, and never pay to claim', time: '10 minutes' },
      { text: diversify,
        cost: 'up to another $' + capital + ' of capital and ' + gas, time: '15 minutes' },
      { text: 'Write the wallet address, the dates and every transaction hash in a farm log, so you can repeat the position or unwind it later.',
        cost: 'nothing but the log', time: '5 minutes' },
      { text: 'When you exit, unwind in small steps and check the gas cost first. This table only says the protocol has no token record in the snapshot; it does not predict a token launch.',
        cost: gas + ' to unwind', time: '10 minutes to exit' }
    ].map(stepText);
  }

  // ---- filters, sorting, hash
  function isWatchlist(r) { return r.tvl_usd >= DATA.floor_usd; }
  function matchTvl(r) {
    if (state.tvl === 'gte1b') return r.tvl_usd >= 1e9;
    if (state.tvl === 'mid') return r.tvl_usd >= 1e8 && r.tvl_usd < 1e9;
    if (state.tvl === 'lt100m') return r.tvl_usd < 1e8;
    return true;
  }
  function matchCommon(r) {
    if (state.category !== 'all' && (r.category || 'Other') !== state.category) return false;
    if (state.chain !== 'all' && (r.chains || []).indexOf(state.chain) < 0) return false;
    if (!matchTvl(r)) return false;
    var q = state.q.trim().toLowerCase();
    if (q) {
      var hay = [r.name, r.slug, r.category, (r.chains || []).join(' ')].join(' ').toLowerCase();
      if (hay.indexOf(q) < 0) return false;
    }
    return true;
  }
  function filteredRows() {
    return DATA.rows.filter(function (r) {
      if (state.wl && !isWatchlist(r)) return false;
      return matchCommon(r);
    });
  }
  function filteredLive() { return (DATA.live || []).filter(matchCommon); }
  function keyOf(r, k) {
    if (k === 'name') return r.name.toLowerCase();
    if (k === 'category') return (r.category || 'Other').toLowerCase();
    if (k === 'chains') return (r.chains || []).length;
    if (k === 'tvl') return r.tvl_usd;
    if (k === 'change') return r.change_7d;
    if (k === 'age') return r.age_days;
    if (k === 'implied') return r.implied_value_usd;
    return r.rank;
  }
  function sortList(list) {
    var k = state.sort, d = state.dir;
    return list.slice().sort(function (a, b) {
      var av = keyOf(a, k), bv = keyOf(b, k);
      if (av === null && bv === null) return a.slug < b.slug ? -1 : 1;
      if (av === null) return 1;
      if (bv === null) return -1;
      if (av < bv) return -d;
      if (av > bv) return d;
      return a.slug < b.slug ? -1 : 1;
    });
  }
  // The hash is the whole filter state: reset to defaults first, then apply what it carries,
  // so a shared link or a back-button step reproduces the same view from a fresh load.
  function readHash() {
    state.q = ''; state.category = 'all'; state.chain = 'all'; state.tvl = 'all'; state.wl = false; state.tab = 'pre'; state.selected = null;
    var params = new URLSearchParams(window.location.hash.replace(/^#/, ''));
    if (params.get('q') !== null) state.q = params.get('q');
    if (params.get('category')) state.category = params.get('category');
    if (params.get('chain')) state.chain = params.get('chain');
    if (params.get('tvl')) state.tvl = params.get('tvl');
    if (params.get('wl') === '1') state.wl = true;
    if (params.get('tab') === 'live') state.tab = 'live';
    if (params.get('p')) state.selected = params.get('p');
  }
  function writeHash() {
    var params = new URLSearchParams();
    if (state.q) params.set('q', state.q);
    if (state.category !== 'all') params.set('category', state.category);
    if (state.chain !== 'all') params.set('chain', state.chain);
    if (state.tvl !== 'all') params.set('tvl', state.tvl);
    if (state.wl) params.set('wl', '1');
    if (state.tab === 'live') params.set('tab', 'live');
    if (state.selected) params.set('p', state.selected);
    var next = params.toString();
    try {
      if (next) window.history.replaceState(null, '', '#' + next);
      else window.history.replaceState(null, '', window.location.pathname + window.location.search);
    } catch (e) {
      // Some file-URL contexts refuse replaceState; setting the hash directly still records the filter.
      try { window.location.hash = next; } catch (e2) { /* hash stays as it is */ }
    }
  }

  // ---- rendering
  function chainText(r) {
    var c = r.chains || [];
    if (!c.length) return '—';
    return c.slice(0, 2).join(', ') + (c.length > 2 ? ' +' + (c.length - 2) : '');
  }
  function rowHtml(r, maxImp) {
    var g = fmtPct(r.change_7d), gc = (r.change_7d === null) ? '' : (r.change_7d >= 0 ? 'pos' : 'neg');
    var pct = Math.max(2, Math.round((r.implied_value_usd / maxImp) * 100));
    return '<tr tabindex="0" data-slug="' + esc(r.slug) + '" data-selected="' + (state.selected === r.slug) + '">'
      + '<td class="num">' + r.rank + '</td>'
      + '<td><div class="name"><b>' + esc(r.name) + '</b><span>' + esc(r.slug) + '</span></div></td>'
      + '<td>' + esc(r.category || 'Other') + '</td>'
      + '<td>' + esc(chainText(r)) + '</td>'
      + '<td class="num">' + fmtUsd(r.tvl_usd) + '</td>'
      + '<td class="num ' + gc + '">' + g + '</td>'
      + '<td class="num">' + fmtAge(r.age_days) + '</td>'
      + '<td><div class="implied"><div class="bar" aria-hidden="true"><i style="width:' + pct + '%"></i></div>'
      + '<span class="num">' + fmtUsd(r.implied_value_usd) + '</span></div></td>'
      + '<td><span class="status">No token recorded</span></td></tr>';
  }
  function liveHtml(r) {
    var g = fmtPct(r.change_7d), gc = (r.change_7d === null) ? '' : (r.change_7d >= 0 ? 'pos' : 'neg');
    return '<tr><td><div class="name"><b>' + esc(r.name) + '</b><span>' + esc(r.slug) + '</span></div></td>'
      + '<td>' + esc(r.category || 'Other') + '</td>'
      + '<td class="num">' + fmtUsd(r.tvl_usd) + '</td>'
      + '<td class="num">' + fmtUsd(r.mcap_usd) + '</td>'
      + '<td class="num ' + gc + '">' + g + '</td>'
      + '<td><span class="status live">Already trades</span></td></tr>';
  }
  function renderSpotlight() {
    var top = DATA.rows.slice().sort(function (a, b) { return a.rank - b.rank; }).slice(0, 10);
    document.getElementById('spotlight').innerHTML = top.map(function (r) {
      return '<li><button type="button" data-slug="' + esc(r.slug) + '" aria-label="Rank ' + r.rank + ', ' + esc(r.name) + ', open details">'
        + '<span class="spot-rank">#' + r.rank + '</span>'
        + '<span class="spot-name">' + esc(r.name) + '</span>'
        + '<span class="spot-num"><span>TVL <b>' + fmtUsd(r.tvl_usd) + '</b></span>'
        + '<span>Implied <b class="imp">' + fmtUsd(r.implied_value_usd) + '</b></span></span></button></li>';
    }).join('');
  }
  function renderTable() {
    var tbody = document.getElementById('rows');
    var tableWrap = document.querySelector('.table-wrap');
    var liveWrap = document.getElementById('live-wrap');
    var empty = document.getElementById('empty');
    var maxImp = 1;
    DATA.rows.forEach(function (r) { if (r.implied_value_usd > maxImp) maxImp = r.implied_value_usd; });
    if (state.tab === 'live') {
      var live = filteredLive();
      tableWrap.hidden = true;
      liveWrap.hidden = false;
      document.getElementById('live-rows').innerHTML = live.map(liveHtml).join('');
      empty.hidden = live.length > 0;
      countEl.textContent = live.length + ' live-token protocols shown';
    } else {
      var list = sortList(filteredRows());
      tableWrap.hidden = false;
      liveWrap.hidden = true;
      tbody.innerHTML = list.map(function (r) { return rowHtml(r, maxImp); }).join('');
      empty.hidden = list.length > 0;
      countEl.textContent = list.length + ' rows shown';
    }
    document.querySelectorAll('#board-table thead th button[data-sort]').forEach(function (btn) {
      var th = btn.parentElement;
      if (btn.getAttribute('data-sort') === state.sort) th.setAttribute('aria-sort', state.dir < 0 ? 'descending' : 'ascending');
      else th.removeAttribute('aria-sort');
      var arr = btn.querySelector('.arr');
      if (arr) arr.remove();
      if (btn.getAttribute('data-sort') === state.sort) {
        var s = document.createElement('span');
        s.className = 'arr'; s.setAttribute('aria-hidden', 'true');
        s.textContent = state.dir < 0 ? ' \u25BC' : ' \u25B2';
        btn.appendChild(s);
      }
    });
    document.getElementById('tab-pre').setAttribute('aria-pressed', state.tab === 'pre' ? 'true' : 'false');
    document.getElementById('tab-live').setAttribute('aria-pressed', state.tab === 'live' ? 'true' : 'false');
  }
  function renderMeta() {
    document.getElementById('meta-asof').textContent = DATA.as_of;
    document.getElementById('meta-model').textContent = DATA.model_version || 'radar-2';
    document.getElementById('method-asof').textContent = DATA.as_of;
    document.getElementById('method-floor').textContent = fmtUsd(DATA.floor_usd);
    var wlCount = DATA.rows.filter(isWatchlist).length;
    document.getElementById('kpi-watch').textContent = wlCount + ' / ' + DATA.watchlist_size;
    document.getElementById('kpi-board').textContent = String(DATA.board_size);
    document.getElementById('kpi-live').textContent = String(DATA.live_size);
  }
  function fillOptions() {
    var cats = {}, chains = {};
    DATA.rows.concat(DATA.live || []).forEach(function (r) {
      cats[r.category || 'Other'] = true;
      (r.chains || []).forEach(function (c) { chains[c] = true; });
    });
    var catSel = document.getElementById('cat');
    catSel.innerHTML = '<option value="all">All categories</option>' + Object.keys(cats).sort().map(function (c) {
      return '<option value="' + esc(c) + '"' + (state.category === c ? ' selected' : '') + '>' + esc(c) + '</option>';
    }).join('');
    var chainSel = document.getElementById('chain');
    chainSel.innerHTML = '<option value="all">All chains</option>' + Object.keys(chains).sort().map(function (c) {
      return '<option value="' + esc(c) + '"' + (state.chain === c ? ' selected' : '') + '>' + esc(c) + '</option>';
    }).join('');
  }
  function syncControls() {
    document.getElementById('q').value = state.q;
    document.getElementById('cat').value = state.category;
    document.getElementById('chain').value = state.chain;
    document.getElementById('tvl').value = state.tvl;
    document.getElementById('wl').checked = state.wl;
  }

  // ---- detail drawer
  var drawer = document.getElementById('drawer'), scrim = document.getElementById('scrim');
  var drawerSlug = null;
  function openDetail(slug) {
    var row = null;
    DATA.rows.forEach(function (r) { if (r.slug === slug) row = r; });
    if (!row) return;
    state.selected = slug;
    writeHash();
    returnFocus = document.activeElement;
    var m = impliedOf(row);
    var match = m.value === row.implied_value_usd;
    document.getElementById('drawer-kicker').textContent = 'Rank ' + row.rank + ' of ' + DATA.board_size + ' · Pre-token';
    document.getElementById('drawer-title').textContent = row.name;
    document.getElementById('drawer-sub').textContent = (row.category || 'Other') + ' on ' + ((row.chains || []).join(', ') || 'an unnamed chain');
    var steps = farmSteps(row);
    var stepsHtml = steps.map(function (s) {
      var at = s.indexOf(' Cost: ');
      var action = at >= 0 ? s.slice(0, at) : s;
      var tail = at >= 0 ? s.slice(at + 1) : '';
      return '<li>' + esc(action) + ' <span class="cost">' + esc(tail) + '</span></li>';
    }).join('');
    document.getElementById('drawer-body').innerHTML =
      '<section class="dsec"><h3>Implied value</h3><div class="kv">'
      + '<div><span>TVL</span><b>' + fmtUsd(row.tvl_usd) + '</b></div>'
      + '<div><span>Seven-day change</span><b>' + fmtPct(row.change_7d) + '</b></div>'
      + '<div><span>Age with no token</span><b>' + fmtAge(row.age_days) + '</b></div>'
      + '<div><span>Chains</span><b>' + m.chains + '</b></div>'
      + '<div><span>Base — TVL &times; 0.25</span><b>' + fmtUsd(m.base) + '</b></div>'
      + '<div><span>Growth multiplier</span><b>' + fmtMult(m.growthMult) + '</b></div>'
      + '<div><span>Maturity multiplier</span><b>' + fmtMult(m.maturityMult) + '</b></div>'
      + '<div><span>Breadth multiplier</span><b>' + fmtMult(m.breadthMult) + '</b></div>'
      + '<div class="total"><span>Implied value</span><b>' + fmtUsd(row.implied_value_usd) + '</b></div>'
      + '</div><p class="check-line">Recomputed here as <b class="' + (match ? '' : 'bad') + '">' + fmtUsd(m.value) + '</b> — '
      + (match ? 'matches the board value.' : 'differs from the board value ' + fmtUsd(row.implied_value_usd) + '; treat the board as stale.')
      + ' An estimate, not a price.</p></section>'
      + '<section class="dsec"><h3>Farm plan <span class="tag">8 steps, derived from this protocol&rsquo;s own record</span></h3>'
      + '<ol class="steps">' + stepsHtml + '</ol></section>'
      + '<p class="risk"><strong>Risk:</strong> the snapshot records no token for ' + esc(row.name)
      + '; that is not proof it has none, and this plan does not predict a token launch. Never pay to claim a '
      + 'reward, and only use links the protocol itself publishes.</p>';
    drawer.hidden = false;
    scrim.hidden = false;
    drawerOpen = true;
    drawerSlug = slug;
    renderTable();
    document.getElementById('drawer-close').focus();
  }
  function closeDetail() {
    if (!drawerOpen) return;
    drawer.hidden = true;
    scrim.hidden = true;
    drawerOpen = false;
    drawerSlug = null;
    state.selected = null;
    writeHash();
    renderTable();
    if (returnFocus && returnFocus.focus) returnFocus.focus();
  }

  function render() {
    renderMeta();
    renderSpotlight();
    renderTable();
    if (state.selected && drawerSlug !== state.selected) openDetail(state.selected);
  }

  // ---- wiring
  document.getElementById('q').addEventListener('input', function (e) { state.q = e.target.value; writeHash(); renderTable(); });
  document.getElementById('cat').addEventListener('change', function (e) { state.category = e.target.value; writeHash(); renderTable(); });
  document.getElementById('chain').addEventListener('change', function (e) { state.chain = e.target.value; writeHash(); renderTable(); });
  document.getElementById('tvl').addEventListener('change', function (e) { state.tvl = e.target.value; writeHash(); renderTable(); });
  document.getElementById('wl').addEventListener('change', function (e) { state.wl = e.target.checked; writeHash(); renderTable(); });
  document.getElementById('tab-pre').addEventListener('click', function () { state.tab = 'pre'; writeHash(); renderTable(); });
  document.getElementById('tab-live').addEventListener('click', function () { state.tab = 'live'; writeHash(); renderTable(); });
  document.getElementById('clear-filters').addEventListener('click', function () {
    state.q = ''; state.category = 'all'; state.chain = 'all'; state.tvl = 'all'; state.wl = false;
    syncControls(); writeHash(); renderTable();
  });
  document.querySelector('#board-table thead').addEventListener('click', function (e) {
    var btn = e.target.closest ? e.target.closest('button[data-sort]') : null;
    if (!btn) return;
    var key = btn.getAttribute('data-sort');
    if (state.sort === key) state.dir = -state.dir;
    else { state.sort = key; state.dir = (key === 'name' || key === 'category' || key === 'rank') ? 1 : -1; }
    renderTable();
  });
  document.getElementById('rows').addEventListener('click', function (e) {
    var tr = e.target.closest ? e.target.closest('tr[data-slug]') : null;
    if (tr) openDetail(tr.getAttribute('data-slug'));
  });
  document.getElementById('rows').addEventListener('keydown', function (e) {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    var tr = e.target.closest ? e.target.closest('tr[data-slug]') : null;
    if (tr) { e.preventDefault(); openDetail(tr.getAttribute('data-slug')); }
  });
  document.getElementById('spotlight').addEventListener('click', function (e) {
    var btn = e.target.closest ? e.target.closest('button[data-slug]') : null;
    if (btn) openDetail(btn.getAttribute('data-slug'));
  });
  document.getElementById('drawer-close').addEventListener('click', closeDetail);
  scrim.addEventListener('click', closeDetail);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeDetail(); });
  window.addEventListener('hashchange', function () {
    readHash(); syncControls(); renderTable();
    if (state.selected) { if (drawerSlug !== state.selected) openDetail(state.selected); }
    else if (drawerOpen) closeDetail();
  });

  readHash();
  fillOptions();
  syncControls();
  render();
})();
