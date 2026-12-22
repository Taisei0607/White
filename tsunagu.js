async function populate(){
    const requestURL = 
    "http://127.0.0.1:5000"
    const request = new Request(requestURL);
    
    const reponse = await fetch(request);
    const superHeroes = await Response.json();

    populateHeader(superHeroes);
    populateHereos(superHeroes);
}



const records = populate();
console.log(records);