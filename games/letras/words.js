// How each letter is said out loud ("Pulsa la hache de Helado").
// The I is written with an accent so the recorded voice reads it as a Spanish i
// (it read a bare "i" as "e").
export const LETTER_NAMES = {
  A: 'a', B: 'be', C: 'ce', D: 'de', E: 'e', F: 'efe', G: 'ge', H: 'hache', I: 'í',
  J: 'jota', K: 'ka', L: 'ele', M: 'eme', N: 'ene', Ñ: 'eñe', O: 'o', P: 'pe', Q: 'cu',
  R: 'erre', S: 'ese', T: 'te', U: 'u', V: 'uve', W: 'uve doble', X: 'equis',
  Y: 'i griega', Z: 'zeta',
};

// [letter, word, picture]. The picture is an emoji, or 'art:<name>' for one of
// the hand-drawn pictures in art.js (for words that have no emoji).
// Five examples per letter (four for W). The word normally starts with the
// letter; for Ñ and X, which start very few words, most examples just contain it.
export const WORDS = [
  ['A', 'Avión', '✈️'],
  ['A', 'Árbol', '🌳'],
  ['A', 'Abeja', '🐝'],
  ['A', 'Araña', '🕷️'],
  ['A', 'Ardilla', '🐿️'],

  ['B', 'Barco', '⛵'],
  ['B', 'Ballena', '🐋'],
  ['B', 'Bicicleta', '🚲'],
  ['B', 'Balón', '⚽'],
  ['B', 'Búho', '🦉'],

  ['C', 'Casa', '🏠'],
  ['C', 'Coche', '🚗'],
  ['C', 'Caballo', '🐴'],
  ['C', 'Corazón', '❤️'],
  ['C', 'Conejo', '🐰'],

  ['D', 'Dado', '🎲'],
  ['D', 'Delfín', '🐬'],
  ['D', 'Dinosaurio', '🦕'],
  ['D', 'Diente', '🦷'],
  ['D', 'Dragón', '🐉'],

  ['E', 'Elefante', '🐘'],
  ['E', 'Estrella', '⭐'],
  ['E', 'Escoba', '🧹'],
  ['E', 'Erizo', '🦔'],
  ['E', 'Escalera', '🪜'],

  ['F', 'Flor', '🌸'],
  ['F', 'Foca', '🦭'],
  ['F', 'Fresa', '🍓'],
  ['F', 'Fuego', '🔥'],
  ['F', 'Fantasma', '👻'],

  ['G', 'Gato', '🐱'],
  ['G', 'Globo', '🎈'],
  ['G', 'Guitarra', '🎸'],
  ['G', 'Gallina', '🐔'],
  ['G', 'Gafas', '👓'],

  ['H', 'Helado', '🍦'],
  ['H', 'Hormiga', '🐜'],
  ['H', 'Hueso', '🦴'],
  ['H', 'Hoja', '🍃'],
  ['H', 'Huevo', '🥚'],

  ['I', 'Isla', '🏝️'],
  ['I', 'Imán', '🧲'],
  ['I', 'Iglesia', '⛪'],
  ['I', 'Iguana', '🦎'],
  ['I', 'Impresora', '🖨️'],

  ['J', 'Jirafa', '🦒'],
  ['J', 'Jabón', '🧼'],
  ['J', 'Joya', '💎'],
  ['J', 'Jarrón', '🏺'],
  ['J', 'Judías', '🫘'],

  ['K', 'Kiwi', '🥝'],
  ['K', 'Koala', '🐨'],
  ['K', 'Kimono', '👘'],
  ['K', 'Kárate', '🥋'],
  ['K', 'Kayak', '🛶'],

  ['L', 'León', '🦁'],
  ['L', 'Luna', '🌙'],
  ['L', 'Lápiz', '✏️'],
  ['L', 'Libro', '📖'],
  ['L', 'Limón', '🍋'],

  ['M', 'Manzana', '🍎'],
  ['M', 'Mono', '🐵'],
  ['M', 'Mariposa', '🦋'],
  ['M', 'Mano', '✋'],
  ['M', 'Moto', '🏍️'],

  ['N', 'Nube', '☁️'],
  ['N', 'Naranja', '🍊'],
  ['N', 'Nariz', '👃'],
  ['N', 'Nido', '🪺'],
  ['N', 'Nieve', '❄️'],

  ['Ñ', 'Ñu', '🐃'],
  ['Ñ', 'Ñoquis', 'art:noquis'],
  ['Ñ', 'Año', '📅'],
  ['Ñ', 'Uña', '💅'],
  ['Ñ', 'Piña', '🍍'],

  ['O', 'Oso', '🐻'],
  ['O', 'Oveja', '🐑'],
  ['O', 'Ojo', '👁️'],
  ['O', 'Oreja', '👂'],
  ['O', 'Ola', '🌊'],

  ['P', 'Perro', '🐶'],
  ['P', 'Pato', '🦆'],
  ['P', 'Plátano', '🍌'],
  ['P', 'Pez', '🐟'],
  ['P', 'Pingüino', '🐧'],

  ['Q', 'Queso', '🧀'],
  ['Q', 'Química', '🧪'],
  ['Q', 'Quiosco', '🏪'],
  ['Q', 'Quitasol', '⛱️'],
  ['Q', 'Quetzal', '🦜'],

  ['R', 'Ratón', '🐭'],
  ['R', 'Rana', '🐸'],
  ['R', 'Robot', '🤖'],
  ['R', 'Regalo', '🎁'],
  ['R', 'Rosa', '🌹'],

  ['S', 'Sol', '☀️'],
  ['S', 'Serpiente', '🐍'],
  ['S', 'Sandía', '🍉'],
  ['S', 'Silla', '🪑'],
  ['S', 'Sombrero', '👒'],

  ['T', 'Tortuga', '🐢'],
  ['T', 'Tren', '🚂'],
  ['T', 'Tomate', '🍅'],
  ['T', 'Tigre', '🐯'],
  ['T', 'Tambor', '🥁'],

  ['U', 'Uvas', '🍇'],
  ['U', 'Unicornio', '🦄'],
  ['U', 'Ukelele', '🪕'],
  ['U', 'Uno', '1️⃣'],
  ['U', 'Universo', '🌌'],

  ['V', 'Vaca', '🐮'],
  ['V', 'Vela', '🕯️'],
  ['V', 'Volcán', '🌋'],
  ['V', 'Violín', '🎻'],
  ['V', 'Ventana', '🪟'],

  ['W', 'Waterpolo', '🤽'],
  ['W', 'Wafle', '🧇'],
  ['W', 'Web', '🕸️'],
  ['W', 'Windsurf', '🏄'],

  ['X', 'Xilófono', 'art:xilofono'],
  ['X', 'Taxi', '🚕'],
  ['X', 'Saxofón', '🎷'],
  ['X', 'Boxeo', '🥊'],
  ['X', 'Extraterrestre', '👽'],

  ['Y', 'Yoyó', '🪀'],
  ['Y', 'Yate', '🛥️'],
  ['Y', 'Yegua', '🐎'],
  ['Y', 'Yaya', '👵'],
  ['Y', 'Yogur', 'art:yogur'],

  ['Z', 'Zapato', '👟'],
  ['Z', 'Zorro', '🦊'],
  ['Z', 'Zanahoria', '🥕'],
  ['Z', 'Zumo', '🧃'],
  ['Z', 'Zombi', '🧟'],
].map(([letter, word, picture]) => ({ letter, word, picture }));
