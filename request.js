// 請求リンク作成画面
const API_BASE = "http://127.0.0.1:5000";
// ログイン中ユーザー(トップ画面のユーザー)。現状は固定値。
const CURRENT_USER_ID = 10001;

window.addEventListener('DOMContentLoaded', function () {
  const form = document.getElementById('request-form');
  const amountInput = document.getElementById('amount');
  const messageInput = document.getElementById('message');
  const messageCount = document.getElementById('message-count');
  const errorElement = document.getElementById('error');
  const submitButton = document.getElementById('submit');

  const result = document.getElementById('result');
  const resultAmount = document.getElementById('result-amount');
  const resultMessageRow = document.getElementById('result-message-row');
  const resultMessage = document.getElementById('result-message');
  const resultLink = document.getElementById('result-link');
  const openLink = document.getElementById('open-link');
  const copyButton = document.getElementById('copy');
  const copyStatus = document.getElementById('copy-status');
  const anotherButton = document.getElementById('another');

  messageInput.addEventListener('input', function () {
    messageCount.innerText = this.value.length;
  });

  function validate() {
    const amount = Number(amountInput.value);
    if (amountInput.value === '') {
      return '請求金額を入力してください。';
    }
    if (!Number.isInteger(amount) || amount <= 0) {
      return '請求金額は 1 円以上の整数で入力してください。';
    }
    if (messageInput.value.length > 200) {
      return 'メッセージは 200 文字以内で入力してください。';
    }
    return '';
  }

  form.addEventListener('submit', async function (event) {
    event.preventDefault();
    errorElement.innerText = '';

    const validationError = validate();
    if (validationError) {
      errorElement.innerText = validationError;
      return;
    }

    submitButton.disabled = true;
    submitButton.innerText = '作成中...';

    try {
      const response = await fetch(API_BASE + '/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          from_id: CURRENT_USER_ID,
          amount: Number(amountInput.value),
          message: messageInput.value.trim()
        })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.error || '請求リンクの作成に失敗しました。');
      }
      showResult(data.request_id);
    } catch (err) {
      console.error(err);
      errorElement.innerText = err.message === 'Failed to fetch'
        ? 'サーバーに接続できませんでした。app.py が起動しているか確認してください。'
        : err.message;
    } finally {
      submitButton.disabled = false;
      submitButton.innerText = '請求リンクを作成する';
    }
  });

  function showResult(requestId) {
    const link = new URL('pay.html?req=' + requestId, location.href).href;
    resultAmount.innerText = Number(amountInput.value).toLocaleString('ja-JP');
    const message = messageInput.value.trim();
    resultMessage.innerText = message;
    resultMessageRow.hidden = message === '';
    resultLink.value = link;
    openLink.href = link;
    copyStatus.innerText = '';

    form.hidden = true;
    result.hidden = false;
  }

  copyButton.addEventListener('click', async function () {
    resultLink.select();
    try {
      await navigator.clipboard.writeText(resultLink.value);
      copyStatus.innerText = 'リンクをコピーしました。';
    } catch (err) {
      // clipboard API が使えない場合は選択状態にしておく
      document.execCommand && document.execCommand('copy');
      copyStatus.innerText = 'リンクを選択しました。Cmd + C でコピーしてください。';
    }
  });

  anotherButton.addEventListener('click', function () {
    form.reset();
    messageCount.innerText = '0';
    errorElement.innerText = '';
    result.hidden = true;
    form.hidden = false;
    amountInput.focus();
  });
});
