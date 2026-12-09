// Hand-drawn pictures for words that have no emoji. Each function draws into a
// Phaser Graphics object centred on (0, 0), fitting roughly a 220x220 box.

const RAINBOW = [0xe8483f, 0xf2902f, 0xf2c230, 0x4fc45a, 0x3f8ee8, 0x8a5be0, 0xe85bb5];

function mallet(g, x1, y1, x2, y2, color) {
  g.lineStyle(6, 0x8a5a2b);
  g.lineBetween(x1, y1, x2, y2);
  g.fillStyle(color);
  g.fillCircle(x2, y2, 13);
}

function xilofono(g) {
  // two rails, then bars getting shorter from left to right
  g.fillStyle(0x8a5a2b);
  g.fillRect(-105, -32, 210, 10);
  g.fillRect(-105, 28, 210, 10);
  RAINBOW.forEach((color, i) => {
    const h = 150 - i * 12;
    const x = -101 + i * 30;
    g.fillStyle(color);
    g.fillRoundedRect(x, -h / 2 + 3, 24, h, 6);
    g.fillStyle(0xffffff, 0.8);
    g.fillCircle(x + 12, -27, 3);
    g.fillCircle(x + 12, 33, 3);
  });
  mallet(g, -60, 105, -20, 55, 0xe8483f);
  mallet(g, 70, 105, 40, 50, 0x3f8ee8);
}

function noquis(g) {
  // plate
  g.fillStyle(0xc9ced9);
  g.fillEllipse(0, 20, 230, 150);
  g.fillStyle(0xffffff);
  g.fillEllipse(0, 14, 214, 134);
  g.fillStyle(0xeef0f5);
  g.fillEllipse(0, 18, 150, 88);
  // tomato sauce
  g.fillStyle(0xd9412f);
  g.fillEllipse(0, 14, 136, 74);
  // gnocchi: little ridged dumplings
  const spots = [[-42, 2], [-10, -10], [26, -4], [48, 16], [-30, 26], [4, 16], [28, 34], [-4, 40], [-52, 20]];
  for (const [x, y] of spots) {
    g.fillStyle(0xc9a96a);
    g.fillEllipse(x, y + 3, 32, 22);
    g.fillStyle(0xf3dda4);
    g.fillEllipse(x, y, 32, 22);
    g.lineStyle(2, 0xc9a96a);
    for (const dx of [-7, 0, 7]) g.lineBetween(x + dx, y - 7, x + dx, y + 7);
  }
  // basil leaf
  g.fillStyle(0x3b9c45);
  g.fillEllipse(8, -22, 26, 12);
  g.fillEllipse(-8, -26, 20, 10);
}

function yogur(g) {
  const pot = (color, top, bottom, halfTop, halfBottom) => {
    g.fillStyle(color);
    g.beginPath();
    g.moveTo(-halfTop, top);
    g.lineTo(halfTop, top);
    g.lineTo(halfBottom, bottom);
    g.lineTo(-halfBottom, bottom);
    g.closePath();
    g.fillPath();
  };
  // spoon standing in the pot
  g.fillStyle(0x9aa3b5);
  g.fillRoundedRect(30, -112, 12, 80, 6);
  g.fillEllipse(36, -112, 28, 36);
  // strawberry yogurt heaped over the rim
  g.fillStyle(0xffc2d4);
  g.fillEllipse(0, -44, 150, 56);
  // pot, narrower at the bottom, with a label
  pot(0x9fc4ee, -40, 100, 84, 62);
  pot(0xfff0b8, -8, 66, 79, 67);
  g.fillStyle(0x5b8fd0);
  g.fillRoundedRect(-92, -50, 184, 18, 9);
  // strawberry on the label
  g.fillStyle(0xd9412f);
  g.fillTriangle(-24, 22, 24, 22, 0, 60);
  g.fillCircle(-11, 22, 13);
  g.fillCircle(11, 22, 13);
  g.fillStyle(0x3b9c45);
  g.fillEllipse(0, 10, 32, 11);
}

export const ART = { xilofono, noquis, yogur };
