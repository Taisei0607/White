async function populate() {
  const requestURL =
    "http://127.0.0.1:5000";
  const request = new Request(requestURL);

  const response = await fetch(request);
  const superHeroes = await response.json();
  console.log(superHeroes);

//   populateHeader(superHeroes);
//   populateHeroes(superHeroes);
  // return superHeroes;
}
populate();


// const records = await populate();
// console.log(records);
