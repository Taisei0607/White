async function populate() {
  const requestURL =
    "http://127.0.0.1:5000";
  const request = new Request(requestURL);

  const response = await fetch(request);
  const superHeroes = await response.json();
  console.log(superHeroes);

  for (let i = 0; i < superHeroes.length; i++) {
    let name = document.getElementById("name"+i);
      name.innerHTML = superHeroes[i].name
    let icon = document.getElementById("icon"+i);
      icon.src = "./"+superHeroes[i].icon
  }


//   let name1 = document.getElementById("name1");
// name1.innerHTML = superHeroes[0].name
//   let icon1 = document.getElementById("icon1");
// icon1.src = "./"+superHeroes[0].icon
// console.log(superHeroes[0].icon)
// console.log(icon1.src)
// icon1.src = "human1.png.png"
//   populateHeader(superHeroes);
//   populateHeroes(superHeroes);
  // return superHeroes;
}
populate();

// const records = await populate();
// console.log(records);
