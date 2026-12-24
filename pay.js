// 請求リンクの表示・支払い画面
const API_BASE = "http://127.0.0.1:5000";

const requestId = new URL(location.href).searchParams.get('req');
const errorElement = document.getElementById('error');
const payerSelect = document.getElementById('payer');
const payerBalance = document.getElementById('payer-balance');
const payButton = document.getElementById('pay');
const paidNotice = document.getElementById('paid-notice');

let users = [];
let requestData = null;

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

function updatePayerBalance() {
  const payer = users.find(u => String(u.id) === payerSelect.value);
  if (!payer) {
    payerBalance.innerText = '';
    payButton.disabled = true;
    return;
  }
  payerBalance.innerText = '残高: ' + Number(payer.balance).toLocaleString('ja-JP') + ' 円';
  const enough = payer.balance >= requestData.amount;
  errorElement.innerText = enough ? '' : '残高が不足しています。';
  payButton.disabled = !enough;
}

function showPaid(paidBy, paidAt) {
  const payer = users.find(u => u.id === paidBy);
  const name = payer ? payer.name : 'ID ' + paidBy;
  paidNotice.innerText = 'この請求は ' + name + ' さんが ' + paidAt.replace('T', ' ') + ' に支払い済みです。';
  paidNotice.hidden = false;
  payerSelect.disabled = true;
  payButton.disabled = true;
  payButton.innerText = '支払い済み';
}

async function load() {
  if (!requestId) {
    errorElement.innerText = '請求 ID が指定されていません。';
    return;
  }
  try {
    [requestData, users] = await Promise.all([
      fetchJson(API_BASE + '/request/' + encodeURIComponent(requestId)),
      fetchJson(API_BASE + '/'),
    ]);

    document.getElementById('icon').src = requestData.icon;
    document.getElementById('name').innerText = requestData.name;
    document.getElementById('balance').innerText = Number(requestData.amount).toLocaleString('ja-JP');
    if (requestData.message) {
      document.getElementById('message').innerText = requestData.message;
    }

    // 請求元以外のユーザーを支払い候補にする
    payerSelect.innerHTML = '<option value="">選択してください</option>';
    users
      .filter(u => u.id !== requestData.from_id)
      .forEach(u => {
        const option = document.createElement('option');
        option.value = u.id;
        option.textContent = u.name;
        payerSelect.appendChild(option);
      });

    if (requestData.status === 'paid') {
      showPaid(requestData.paid_by, requestData.paid_at);
      return;
    }
    payerSelect.disabled = false;
  } catch (err) {
    showError(err);
  }
}

payerSelect.addEventListener('change', updatePayerBalance);

payButton.addEventListener('click', async function () {
  const payerId = Number(payerSelect.value);
  if (!payerId) {
    errorElement.innerText = '支払う人を選択してください。';
    return;
  }
  payButton.disabled = true;
  payButton.innerText = '処理中...';
  errorElement.innerText = '';
  try {
    await fetchJson(API_BASE + '/request/' + encodeURIComponent(requestId) + '/pay', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ payer_id: payerId }),
    });
    location.href = 'complete.html';
  } catch (err) {
    showError(err);
    payButton.disabled = false;
    payButton.innerText = '支払う';
  }
});

load();
