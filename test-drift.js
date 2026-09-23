const padY = 10;
let stroke_y = 100;
const fontSize = 28;
const ascender = fontSize * 0.75;
const descender = fontSize * 0.2;
const lineH = fontSize * 1.5;
const totalTextH = 0 * lineH + ascender + descender;

for (let i=0; i<5; i++) {
  const textTop = stroke_y - ascender;
  const boxY = textTop - padY;
  const boxH = totalTextH + padY * 2;
  
  const rootCenterY = boxY + boxH / 2;
  
  const newBoxY = rootCenterY - boxH / 2;
  stroke_y = newBoxY + padY + ascender;
  console.log("Iteration", i, "stroke_y:", stroke_y);
}
