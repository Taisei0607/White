// 請求状況確認画面
const API_BASE = "http://127.0.0.1:5000";
// ログイン中ユーザー(トップ画面のユーザー)。現状は固定値。
const CURRENT_USER_ID = 10001;

const listElement = document.getElementById('list');
const errorElement = document.getElementById('error');
const copyStatus = document.getElementById('copy-status');
const template = document.getElementById('item-template');

let allRequests = [];
let currentFilter = 'all';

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

function updateSummary() {
  const unpaid = allRequests.filter(r => r.status === 'unpaid');
  const paid = allRequests.filter(r => r.status === 'paid');
  const sum = list => list.reduce((total, r) => total + Number(r.amount), 0);
  document.getElementById('unpaid-count').innerText = unpaid.length;
  document.getElementById('unpaid-total').innerText = formatYen(sum(unpaid));
  document.getElementById('paid-count').innerText = paid.length;
  document.getElementById('paid-total').innerText = formatYen(sum(paid));
}

function render() {
  const items = currentFilter === 'all'
    ? allRequests
    : allRequests.filter(r => r.status === currentFilter);

  listElement.innerHTML = '';
  if (items.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'empty';
    empty.innerText = allRequests.length === 0
      ? 'まだ請求リンクを発行していません。'
      : '該当する請求はありません。';
    listElement.appendChild(empty);
    return;
  }

  items.forEach(r => {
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
    if (isPaid) {
      const paidAt = splitDateTime(r.paid_at);
      node.querySelector('.payer-icon').src = r.paid_by_icon || '';
      node.querySelector('.payer-name').innerText =
        (r.paid_by_name || 'ID ' + r.paid_by) + ' さんが支払いました';
      node.querySelector('.paid-at').innerText = paidAt.date + ' ' + paidAt.time;
    } else {
      payer.remove();
    }

    const link = new URL('pay.html?req=' + r.request_id, location.href).href;
    const actions = node.querySelector('.actions');
    if (isPaid) {
      actions.remove();
    } else {
      node.querySelector('.open-link').href = link;
      node.querySelector('.copy-link').addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(link);
          copyStatus.innerText = '請求リンクをコピーしました。';
        } catch (err) {
          copyStatus.innerText = 'コピーできませんでした: ' + link;
        }
      });
    }

    listElement.appendChild(node);
  });
}

async function load() {
  errorElement.innerText = '';
  try {
    const response = await fetch(API_BASE + '/requests?from_id=' + CURRENT_USER_ID);
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(data.error || '請求一覧の取得に失敗しました。');
    }
    allRequests = data;
    updateSummary();
    render();
  } catch (err) {
    console.error(err);
    listElement.innerHTML = '';
    errorElement.innerText = err.message === 'Failed to fetch'
      ? 'サーバーに接続できませんでした。app.py が起動しているか確認してください。'
      : err.message;
  }
}

document.querySelectorAll('.tab').forEach(tab => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
    tab.classList.add('active');
    currentFilter = tab.dataset.filter;
    render();
  });
});

load();
