/* الرسوم (SVG symbols) مضمّنة في الصفحة. الأيقونات ورسوم الرئيسية موجودة من البداية،
   ورسوم الورق والعزيمة يضيفها كود اللعبة التي تحتاجها. */
export const addSprite = (symbols) =>
  document.getElementById("sprite").insertAdjacentHTML("beforeend", symbols);
