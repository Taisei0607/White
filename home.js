async function loadBalance() {
  const balanceElement = document.getElementById("balance");

  try {
    const response = await fetch("http://127.0.0.1:5000");
    if (!response.ok) {
      throw new Error(`Account request failed: ${response.status}`);
    }

    const accounts = await response.json();
    const account = accounts.find((item) => item.id === 10001);
    if (!account) {
      throw new Error("Account 10001 was not found");
    }

    balanceElement.textContent = account.balance;
  } catch (error) {
    console.error("口座残高を読み込めませんでした。", error);
    balanceElement.textContent = "読み込みに失敗しました";
  }
}

loadBalance();
