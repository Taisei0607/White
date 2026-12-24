// 請求状況確認画面
const API_BASE = "http://127.0.0.1:5000";
// ログイン中ユーザー(トップ画面のユーザー)。現状は固定値。
const CURRENT_USER_ID = 10001;
// 各一覧で最初に表示する件数。残りは「すべて表示」で開く。
const PREVIEW_COUNT = 3;

const errorElement = document.getElementById('error');
const statusElement = document.getElementById('status');
const template = document.getElementById('item-template');
const clearAllButton = document.getElementById('clear-all');

let allRequests = [];
let currentKind = 'unpaid';
const expanded = { unpaid: false, paid: false };

function formatYen(value) {
  return Number(value).toLocaleString('ja-JP');
}

// "2026-12-24T11:06:07" → { date: "2026/12/24", time: "11:06" }
function splitDateTime(isoText) {
  if (!isoText) return { date: '-', time: '-' };
  const [datePart, timePart = ''] = isoText.split('T');
  return {
    date: datePart.replace(/-/g, '/'),
    time: timePart.slice(0, 5),
  };
}

function showStatus(text) {
  statusElement.innerText = text;
  if (text) {
    setTimeout(() => {
      if (statusElement.innerText === text) statusElement.innerText = '';
    }, 3000);
  }
}

function showError(err) {
  console.error(err);
  errorElement.innerText = err.message === 'Failed to fetch'
    ? 'サーバーに接続できませんでした。app.py が起動しているか確認してください。'
    : err.message;
}

async function fetchJson(url, options) {
  const response = await fetch(url, options);
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || '通信に失敗しました。');
  }
  return data;
}

function updateSummary() {
  const unpaid = allRequests.filter(r => r.status === 'unpaid');
  const paid = allRequests.filter(r => r.status === 'paid');
  const sum = list => list.reduce((total, r) => total + Number(r.amount), 0);
  document.getElementById('unpaid-count').innerText = unpaid.length;
  document.getElementById('unpaid-total').innerText = formatYen(sum(unpaid));
  document.getElementById('paid-count').innerText = paid.length;
  document.getElementById('paid-total').innerText = formatYen(sum(paid));
  document.getElementById('unpaid-tab-count').innerText = '(' + unpaid.length + ')';
  document.getElementById('paid-tab-count').innerText = '(' + paid.length + ')';
  clearAllButton.hidden = !(currentKind === 'paid' && paid.length > 0);
}

function buildItem(r) {
  const node = template.content.cloneNode(true);
  const created = splitDateTime(r.created_at);
  const isPaid = r.status === 'paid';

  node.querySelector('.amount').innerText = formatYen(r.amount) + ' 円';

  const badge = node.querySelector('.badge');
  badge.innerText = isPaid ? '支払い済み' : '請求中';
  badge.classList.add(isPaid ? 'paid' : 'unpaid');

  const message = node.querySelector('.message');
  if (r.message) {
    message.innerText = r.message;
  } else {
    message.innerText = 'メッセージなし';
    message.classList.add('none');
  }

  node.querySelector('.created-date').innerText = created.date;
  node.querySelector('.created-time').innerText = created.time;

  const payer = node.querySelector('.payer');
  const actions = node.querySelector('.actions');
  if (isPaid) {
    const paidAt = splitDateTime(r.paid_at);
    node.querySelector('.payer-icon').src = r.paid_by_icon || '';
    node.querySelector('.payer-name').innerText =
      (r.paid_by_name || 'ID ' + r.paid_by) + ' さんが支払いました';
    node.querySelector('.paid-at').innerText = paidAt.date + ' ' + paidAt.time;
    node.querySelector('.clear').addEventListener('click', () => clearOne(r.request_id));
    actions.remove();
  } else {
    payer.remove();
    const link = new URL('pay.html?req=' + r.request_id, location.href).href;
    node.querySelector('.open-link').href = link;
    node.querySelector('.copy-link').addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(link);
        showStatus('請求リンクをコピーしました。');
      } catch (err) {
        showStatus('コピーできませんでした: ' + link);
      }
    });
  }
  return node;
}

function renderList() {
  const kind = currentKind;
  const items = allRequests.filter(r => r.status === kind);
  const listElement = document.getElementById('list');
  const toggle = document.getElementById('toggle');

  listElement.innerHTML = '';
  if (items.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'empty';
    empty.innerText = kind === 'unpaid' ? '請求中のものはありません。' : '支払い済みのものはありません。';
    listElement.appendChild(empty);
    toggle.hidden = true;
    return;
  }

  const visible = expanded[kind] ? items : items.slice(0, PREVIEW_COUNT);
  visible.forEach(r => listElement.appendChild(buildItem(r)));

  if (items.length > PREVIEW_COUNT) {
    toggle.hidden = false;
    toggle.innerText = expanded[kind]
      ? '閉じる'
      : 'すべて表示(あと ' + (items.length - PREVIEW_COUNT) + ' 件)';
  } else {
    toggle.hidden = true;
  }
}

function render() {
  updateSummary();
  renderList();
}

async function clearOne(requestId) {
  errorElement.innerText = '';
  try {
    await fetchJson(API_BASE + '/request/' + requestId + '/clear', { method: 'POST' });
    allRequests = allRequests.filter(r => r.request_id !== requestId);
    render();
    showStatus('支払い済みの請求をクリアしました。');
  } catch (err) {
    showError(err);
  }
}

async function clearAll() {
  const paidCount = allRequests.filter(r => r.status === 'paid').length;
  if (paidCount === 0) return;
  if (!confirm('支払い済みの請求 ' + paidCount + ' 件を一覧からクリアします。よろしいですか?')) return;
  errorElement.innerText = '';
  try {
    const result = await fetchJson(API_BASE + '/requests/clear', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ from_id: CURRENT_USER_ID }),
    });
    allRequests = allRequests.filter(r => r.status !== 'paid');
    render();
    showStatus(result.cleared + ' 件をクリアしました。');
  } catch (err) {
    showError(err);
  }
}

async function load() {
  errorElement.innerText = '';
  try {
    allRequests = await fetchJson(API_BASE + '/requests?from_id=' + CURRENT_USER_ID);
    render();
  } catch (err) {
    document.getElementById('list').innerHTML = '';
    showError(err);
  }
}

document.querySelectorAll('.tab').forEach(tab => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
    tab.classList.add('active');
    currentKind = tab.dataset.kind;
    render();
  });
});
document.getElementById('toggle').addEventListener('click', () => {
  expanded[currentKind] = !expanded[currentKind];
  renderList();
});
clearAllButton.addEventListener('click', clearAll);

load();
