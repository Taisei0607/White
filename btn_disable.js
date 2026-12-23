window.addEventListener('DOMContentLoaded', function(){
  
  // input要素を取得
  let input_name = document.getElementById("amount");

  // イベントリスナーでイベント「change」を登録
  input_name.addEventListener("change",function(){
    console.log("Change action");
    console.log(this.value);

    let bal = document.getElementById('balance').innerText
    

    if (Number(this.value) <= bal) {
        const buttonElement = document.getElementById('submit');
        buttonElement.disabled = false;
        console.log("1");
    } else {
        const errorElement = document.getElementById('error');
        errorElement.innerText = "送金上限額を超えています。";
        console.log("2");
    };
    console.log(this.value);
    console.log(bal);
})
});


