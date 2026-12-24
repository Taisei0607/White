async function populate() {
  const requestURL =
    "http://127.0.0.1:5000";
  const request = new Request(requestURL);

  const response = await fetch(request);
  const superHeroes = await response.json();
  
  console.log(superHeroes);
  return superHeroes;
//   populateHeader(superHeroes);
//   populateHeroes(superHeroes);
  // return superHeroes;
}

// async function populateHeader() {
//   const a = await populate();
//   console.log(populateHeader());
//   return a;
// }


async function main(id) {
  const a = await populate();
  console.log(a);
  for (let i = 0; i < a.length; i++){
    if (a[i].id == id){
      const iconElement = document.getElementById('icon');
      iconElement.src = a[i].icon;
      const nameElement = document.getElementById('name');
      nameElement.innerText = a[i].name;
    }
  }

  const sender = a.find((account) => account.id === 10001);
  if (!sender) {
    throw new Error("Account 10001 was not found");
  }
  const balanceElement = document.getElementById('balance');
  balanceElement.innerText = sender.balance;
}

async function add_send() {
  const addsendURL = "http://127.0.0.1:5000/add_send";
  const amountInput = document.querySelector('input[name="amount"]');
  const amount = amountInput.valueAsNumber;
  const message = document.querySelector('input[name="message"]').value;
  const toId = Number(new URLSearchParams(window.location.search).get("id"));

  if (!Number.isSafeInteger(amount) || amount <= 0) {
    alert("1円以上の整数を入力してください。");
    return;
  }

  if (!Number.isSafeInteger(toId) || toId <= 0) {
    alert("送金先を選択してください。");
    return;
  }

  const response = await fetch(addsendURL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ amount, to_id: toId, message }),
  });

  if (!response.ok) {
    const result = await response.json();
    alert(result.error || "送金に失敗しました。入力内容を確認してください。");
    return;
  }

  alert("送金しました。");
}

console.log(document.location.href)
console.log(decodeURIComponent(document.location.href))
console.log(new URL(decodeURIComponent(document.location.href)).searchParams)
let url = new URL(decodeURIComponent(document.location.href)).searchParams.get("id")
console.log(url)
main(url);
// const errorsElement = document.getElementById('name');
// errorsElement.innerText = "";

// const records = await populate();
// console.log(records);
