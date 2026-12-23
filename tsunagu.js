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
      const balanceElement = document.getElementById('balance');
      balanceElement.innerText = a[i].balance;
    }
    }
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
