/* Catálogo y reglas de la tienda: solo lógica (sin DOM), para poder probarla en Node.
   Dos reglas y ninguna más: la ropa y los adornos se compran con monedas; los títulos se ganan jugando (o se compran).
   Los objetos del Hoop Pass y de los jefes salen aquí si los tienes, pero no se venden. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./sim.js'), require('./pass.js'));
  else root.Shop = factory(root.Sim, root.Pass);
})(this, function (Sim, Pass) {
  // slot: dónde se guarda en la personalización. off: se puede llevar vacío.
  const CATS = {
    skin: { name: 'Piel', one: 'Piel', slot: 'skin' }, hair: { name: 'Peinado', one: 'Peinado', slot: 'hairStyle' }, haircolor: { name: 'Color de pelo', one: 'Color de pelo', slot: 'hair' },
    faces: { name: 'Cara', one: 'Cara', slot: 'face' }, hat: { name: 'Gorros', one: 'Gorro', slot: 'hat', off: 1 },
    uniforms: { name: 'Camisetas', one: 'Camiseta', slot: 'jersey' }, shorts: { name: 'Pantalones', one: 'Pantalón', slot: 'shorts' }, shoes: { name: 'Zapatillas', one: 'Zapatillas', slot: 'shoes' },
    socks: { name: 'Calcetines', one: 'Calcetines', slot: 'socks', off: 1 }, arm: { name: 'Brazos', one: 'Brazo', slot: 'arm', off: 1 }, back: { name: 'Espalda', one: 'Espalda', slot: 'back', off: 1 }, colors: { name: 'Color de detalles', one: 'Color', slot: 'accent' },
    title: { name: 'Títulos', one: 'Título', slot: 'title', off: 1 }, ink: { name: 'Color del nombre', one: 'Color del nombre', slot: 'ink', off: 1 }, frame: { name: 'Marcos', one: 'Marco', slot: 'frame', off: 1 },
    ball: { name: 'Balones', one: 'Balón', slot: 'ball', off: 1 }, trail: { name: 'Estelas', one: 'Estela', slot: 'trail', off: 1 }, effects: { name: 'Efecto del aro', one: 'Efecto', slot: 'pack' }, celebration: { name: 'Celebraciones', one: 'Celebración', slot: 'celebration', off: 1 }, dance: { name: 'Bailes', one: 'Baile', slot: 'dance', off: 1 },
    pet: { name: 'Mascotas', one: 'Mascota', slot: 'pet', off: 1 }, crowd: { name: 'Público', one: 'Público', slot: 'crowd' }, calls: { name: 'Frases', one: 'Frase', slot: 'calls' },
    carBody: { name: 'Coche', one: 'Coche', slot: 'carBody' }, carPaint: { name: 'Pintura', one: 'Pintura', slot: 'carPaint' }, carTrim: { name: 'Segundo color', one: 'Segundo color', slot: 'carTrim' }, carFinish: { name: 'Acabado', one: 'Acabado', slot: 'carFinish' }, carDecal: { name: 'Vinilos', one: 'Vinilo', slot: 'carDecal', off: 1 },
    carWheels: { name: 'Llantas', one: 'Llantas', slot: 'carWheels' }, carRim: { name: 'Color de llanta', one: 'Color de llanta', slot: 'carRim' }, carWing: { name: 'Alerones', one: 'Alerón', slot: 'carWing', off: 1 }, carGlow: { name: 'Neón', one: 'Neón', slot: 'carGlow', off: 1 }, carBoom: { name: 'Goles del Turbogol', one: 'Explosión de gol', slot: 'carBoom', off: 1 },
    characters: { name: 'Personaje', one: 'Personaje', slot: 'char' }, specials: { name: 'Poder', one: 'Poder', slot: 'special' }, builds: { name: 'Mi build', one: 'Mi build', slot: 'build' },
  };
  // Secciones de la tienda. «form» son pantallas propias que no son una lista de objetos.
  const SECTIONS = [
    { id: 'home', name: 'Portada', color: '#0b1017', text: 'Ofertas de hoy, conjuntos y tu colección', icon: '🛍', cats: [] },
    { id: 'look', name: 'Aspecto', color: '#0b1017', text: 'Cambia de piel, pelo, cara y gorro', icon: '👤', cats: ['skin', 'hair', 'haircolor', 'faces', 'hat'] },
    { id: 'wear', name: 'Ropa', color: '#0b1017', text: 'Camisetas, pantalones y zapatillas', icon: '👕', cats: ['uniforms', 'shorts', 'shoes', 'socks', 'arm', 'back', 'colors'] },
    { id: 'name', name: 'Título y nombre', color: '#0b1017', text: 'Que todo el mundo sepa quién eres', icon: '👑', cats: ['title', 'ink', 'frame', 'form:team'] },
    { id: 'ball', name: 'Balón y bailes', color: '#0b1017', text: 'Balones, estelas, celebraciones y bailes', icon: '🏀', cats: ['ball', 'trail', 'effects', 'celebration', 'dance'] },
    { id: 'court', name: 'Pista y grada', color: '#0b1017', text: 'Tu mascota, tu público y tu grada', icon: '🏟', cats: ['pet', 'crowd', 'form:stands', 'calls'] },
    { id: 'garage', name: 'Garaje', color: '#0b1017', text: 'Tu coche para las carreras. Todos corren igual', icon: '🏎️', cats: Object.keys(CATS).filter((k) => k.startsWith('car')) },
    { id: 'skills', name: 'Habilidades', color: '#0b1017', text: 'Elige con quién juegas y tu poder', icon: '⚡', cats: ['characters', 'specials', 'builds'] },
    { id: 'saved', name: 'Mis jugadores', color: '#0b1017', text: 'Guarda tus looks y cambia con un toque', icon: '💾', cats: ['form:saved'] },
  ];
  const FORMS = { 'form:team': 'Mi equipo', 'form:stands': 'Mi grada', 'form:saved': 'Mis jugadores' };

  const NEW = {
    uniforms: [['pinstripe', 'Raya fina', 160, '#c9d6ea'], ['dots', 'Lunares', 180, '#ff9bbb'], ['check', 'Ajedrez', 240, '#ffffff'], ['bolt', 'Relámpago', 280, '#ffd34d'], ['bigstar', 'Gran estrella', 280, '#ffd34d'], ['sunset', 'Atardecer', 320, '#ff8a4d'], ['camo', 'Camuflaje', 340, '#6d8a4b'], ['heart', 'Corazón', 260, '#ff5f8d'], ['waves', 'Olas', 300, '#36c9ff'], ['flames', 'Llamas', 520, '#ff6a1a'], ['pixel', 'Pixelada', 460, '#8b5cf6'], ['dragon', 'Escamas', 620, '#35c46a']],
    shorts: [['camo', 'Camuflaje', 220, '#6d8a4b'], ['dots', 'Lunares', 160, '#ff9bbb'], ['check', 'Ajedrez', 200, '#ffffff'], ['sunset', 'Atardecer', 260, '#ff8a4d'], ['flames', 'Llamas', 420, '#ff6a1a'], ['night', 'Noche', 180, '#1b2550']],
    shoes: [['white', 'Blancas', 90, '#ffffff'], ['black', 'Negras', 110, '#1d2233'], ['pink', 'Chicle', 160, '#ff7ab8'], ['orange', 'Naranjas', 160, '#ff8a1a'], ['purple', 'Uva', 180, '#8b5cf6'], ['lights', 'Con luces', 560, '#7ef3ff'], ['winged', 'Aladas', 780, '#fff3a6'], ['rainbow', 'Arcoíris', 900, '#ff5fb0'], ['rocket', 'Cohete', 1100, '#ff4d00']],
    socks: [['high', 'Altos', 60, '#ffffff'], ['black', 'Negros', 80, '#1d2233'], ['stripes', 'De rayas', 100, '#e0243d'], ['dots', 'De lunares', 120, '#36c9ff'], ['mismatch', 'Desparejados', 140, '#ffd34d'], ['rainbow', 'Arcoíris', 260, '#ff5fb0']],
    arm: [['band', 'Muñequera', 70, '#e0243d'], ['sleeve', 'Manga negra', 120, '#1d2233'], ['white', 'Manga blanca', 120, '#ffffff'], ['watch', 'Reloj', 220, '#36c9ff'], ['tattoo', 'Tatuaje', 260, '#2b3a63'], ['bracelets', 'Pulseras', 160, '#35e0a8'], ['golden', 'Manga de oro', 700, '#ffc83d'], ['circuit', 'Brazo robot', 1200, '#8fa7c4']],
    back: [['cape', 'Capa', 300, '#e0243d'], ['backpack', 'Mochila', 220, '#2e9e5b'], ['shell', 'Caparazón', 380, '#4f9a4a'], ['guitar', 'Guitarra', 420, '#b5622b'], ['katana', 'Katanas', 520, '#39435f'], ['bee', 'Alas de abeja', 460, '#dff6ff'], ['butterfly', 'Alas de mariposa', 640, '#ff7ab8'], ['jetpack', 'Mochila cohete', 900, '#8fa7c4'], ['angel', 'Alas de ángel', 1200, '#ffffff'], ['demon', 'Alas de demonio', 1200, '#7a1530']],
    colors: [['orange', 'Naranja', 90, '#ff8a1a'], ['blue', 'Azul real', 90, '#2f5bff'], ['black', 'Negro', 120, '#1b1f33'], ['silver', 'Plata', 200, '#b9c4d6'], ['turquoise', 'Turquesa', 120, '#17b8b0'], ['peach', 'Melocotón', 140, '#ffb199']],
    hair: [['ponytail', 'Coleta', 140, '#3a2414'], ['pigtails', 'Dos coletas', 180, '#3a2414'], ['bob', 'Media melena', 160, '#3a2414'], ['side', 'Raya al lado', 120, '#3a2414'], ['bowl', 'Tazón', 140, '#3a2414'], ['mullet', 'Mullet', 300, '#3a2414'], ['dreads', 'Rastas', 380, '#3a2414'], ['tupe', 'Tupé', 340, '#3a2414'], ['flat', 'Corte recto', 260, '#3a2414'], ['shaved', 'Calvo', 60, '#c68642']],
    haircolor: [['black', 'Negro', 0, '#17121b'], ['brown', 'Castaño', 0, '#3a2414'], ['chestnut', 'Avellana', 0, '#6b4423'], ['blond', 'Rubio', 0, '#d9a441'], ['ginger', 'Pelirrojo', 0, '#b8422d'], ['grey', 'Canoso', 0, '#a9b0bd'], ['platinum', 'Platino', 120, '#f3ead2'], ['pink', 'Rosa', 150, '#ff7ab8'], ['blue', 'Azul', 150, '#36a2ff'], ['green', 'Verde', 150, '#4bcf6b'], ['purple', 'Morado', 150, '#9a5cff'], ['red', 'Rojo fuego', 150, '#ff3b30'], ['mint', 'Menta', 180, '#7ff0c0']],
    faces: [['glasses', 'Gafas redondas', 120, '#39435f'], ['blush', 'Coloretes', 90, '#ff9bbb'], ['mustache', 'Bigote', 180, '#5a3a1a'], ['goatee', 'Perilla', 160, '#5a3a1a'], ['bandaid', 'Tirita', 100, '#f0c79a'], ['star', 'Estrella pintada', 200, '#ffd34d'], ['mask', 'Antifaz', 320, '#1d2233'], ['patch', 'Parche', 280, '#1d2233'], ['monocle', 'Monóculo', 420, '#ffc83d'], ['laser', 'Ojos láser', 900, '#ff3b30']],
    hat: [['cap', 'Gorra', 120, '#1b86ff'], ['beanie', 'Gorro de lana', 140, '#e0243d'], ['headphones', 'Cascos', 260, '#39435f'], ['party', 'Gorro de fiesta', 160, '#ff7ab8'], ['chef', 'Gorro de chef', 240, '#ffffff'], ['cowboy', 'Sombrero vaquero', 380, '#9a6230'], ['pirate', 'Sombrero pirata', 440, '#1d2233'], ['cat', 'Orejas de gato', 280, '#39435f'], ['bunny', 'Orejas de conejo', 280, '#ffffff'], ['propeller', 'Gorra con hélice', 480, '#ffd34d'], ['viking', 'Casco vikingo', 620, '#b9c4d6'], ['wizard', 'Sombrero de mago', 700, '#5b2ec2'], ['duck', 'Patito', 360, '#ffd34d'], ['flower', 'Corona de flores', 320, '#ff7ab8'], ['ufo', 'Ovni', 1500, '#8fa7c4']],
    ball: [['retro', 'Retro', 120, '#c65a1e'], ['street', 'Callejero', 160, '#1d2233'], ['tricolor', 'Tricolor', 180, '#2f5bff'], ['smile', 'Sonrisa', 240, '#ffd34d'], ['watermelon', 'Sandía', 300, '#35a852'], ['donut', 'Dónut', 340, '#ff9bcf'], ['cheese', 'Queso', 320, '#ffc83d'], ['eye', 'Ojo', 420, '#e8f1ff'], ['moon', 'Luna', 480, '#d8dbe6'], ['bubble', 'Burbuja', 520, '#bff0ff'], ['disco', 'Bola de discoteca', 900, '#c9d6ea'], ['pumpkin', 'Calabaza', 380, '#ff8a1a']],
    trail: [['dust', 'Polvo blanco', 120, '#ffffff'], ['bubbles', 'Burbujas', 220, '#8fd8ff'], ['stars', 'Estrellas', 300, '#ffd34d'], ['confetti', 'Confeti', 320, '#ff5fb0'], ['petals', 'Pétalos', 340, '#ff9bbb'], ['notes', 'Notas musicales', 380, '#8b5cf6'], ['pixels', 'Píxeles', 420, '#4be07a'], ['lightning', 'Rayos', 650, '#7ef3ff'], ['comet', 'Cometa', 800, '#ffb02e'], ['ink', 'Tinta', 460, '#1d2233']],
    celebration: [['jump', 'Saltitos', 150, '#36c9ff'], ['confetti', 'Confeti', 280, '#ff5fb0'], ['spin', 'Peonza', 320, '#ff8a1a'], ['hearts', 'Lluvia de corazones', 340, '#ff4d7d'], ['bubbles', 'Fiesta de burbujas', 340, '#8fd8ff'], ['music', 'Concierto', 420, '#8b5cf6'], ['flip', 'Mortal', 600, '#35c46a'], ['fireworks', 'Fuegos artificiales', 900, '#ffd34d'], ['giant', 'Gigante', 1100, '#e0243d']],
    dance: [['palmas', 'Palmas', 150, '#ffb02e'], ['pasito', 'Pasito', 250, '#36c9ff'], ['ola', 'La ola', 350, '#35e0a8'], ['robot', 'Robot', 500, '#8fa7c4'], ['molino', 'Molino', 650, '#ff8a1a'], ['disco', 'Disco', 800, '#8b5cf6'], ['rana', 'La rana', 950, '#4bcf6b'], ['peonza', 'Peonza loca', 1200, '#ff5fb0'], ['marea', 'Marea', 1500, '#17b8b0'], ['estrella', 'Superestrella', 2500, '#ffd34d']],
    pet: [['duck', 'Patito', 250, '#ffd34d'], ['cat', 'Gato', 350, '#8a93a8'], ['dog', 'Perro', 350, '#c68642'], ['frog', 'Rana', 380, '#4bcf6b'], ['slime', 'Slime', 420, '#5fe0a0'], ['chick', 'Gallo', 450, '#ffffff'], ['ghost', 'Fantasma', 600, '#e8f1ff'], ['robot', 'Robotito', 800, '#8fa7c4'], ['cactus', 'Cactus', 500, '#35a852'], ['fox', 'Zorro', 700, '#ff8a3d'], ['panda', 'Panda', 750, '#ffffff'], ['unicorn', 'Unicornio', 1800, '#ffb8e0']],
    ink: [['gold', 'Oro', 200, '#ffd34d'], ['sky', 'Cielo', 120, '#7fd4ff'], ['mint', 'Menta', 120, '#7ff0c0'], ['rose', 'Rosa', 120, '#ff9bcf'], ['orange', 'Naranja', 120, '#ffb066'], ['violet', 'Violeta', 160, '#c9a6ff'], ['red', 'Rojo', 160, '#ff7a7a'], ['fire', 'Fuego', 600, '#ff8a1a'], ['frost', 'Hielo', 600, '#bff0ff'], ['rainbow', 'Arcoíris', 1500, '#ff5fb0']],
    carBody: [['gt', 'GT', 0, '#e8203f'], ['retro', 'Clásico', 600, '#35c08a'], ['rally', 'Rally', 900, '#f4f4f4'], ['muscle', 'Músculo', 1400, '#1248d8'], ['hyper', 'Hiper', 3000, '#ff8a1a']],
    carPaint: [['red', 'Rojo', 0, '#e01830'], ['blue', 'Azul', 0, '#1450e0'], ['white', 'Blanco', 0, '#f2f3f6'], ['black', 'Negro', 0, '#14151b'], ['yellow', 'Amarillo', 100, '#ffc400'], ['green', 'Verde', 100, '#12a04a'], ['orange', 'Naranja', 100, '#ff6a00'], ['grey', 'Gris', 100, '#7a828f'], ['pink', 'Rosa', 150, '#ff4fa0'], ['purple', 'Morado', 150, '#7a2be0'], ['turquoise', 'Turquesa', 150, '#0cc0b8'], ['lime', 'Lima', 200, '#a4e01a'], ['wine', 'Granate', 200, '#6a0c22'], ['forest', 'Verde bosque', 200, '#0f4a34'], ['sky', 'Celeste', 200, '#6cc4ff'], ['gold', 'Oro', 900, '#d9a21c']],
    carTrim: [['white', 'Blanco', 0, '#ffffff'], ['black', 'Negro', 0, '#101116'], ['red', 'Rojo', 60, '#e01830'], ['blue', 'Azul', 60, '#1450e0'], ['yellow', 'Amarillo', 60, '#ffc400'], ['orange', 'Naranja', 60, '#ff6a00'], ['green', 'Verde', 60, '#12a04a'], ['pink', 'Rosa', 80, '#ff4fa0'], ['purple', 'Morado', 80, '#7a2be0'], ['turquoise', 'Turquesa', 80, '#0cc0b8'], ['gold', 'Oro', 400, '#d9a21c']],
    carFinish: [['gloss', 'Brillante', 0, '#ffffff'], ['matte', 'Mate', 250, '#8a93a8'], ['metal', 'Metalizado', 350, '#b9c4d6'], ['pearl', 'Perla', 700, '#ffb8e0'], ['neon', 'Luminoso', 1200, '#7ef3ff'], ['chrome', 'Cromado', 1600, '#dfe6f2']],
    carDecal: [['stripes', 'Dos franjas', 80, '#ffffff'], ['line', 'Línea lateral', 120, '#ffffff'], ['slash', 'Zarpazos', 220, '#ffffff'], ['split', 'Mitad y mitad', 260, '#ffffff'], ['check', 'Ajedrez', 300, '#ffffff'], ['camo', 'Camuflaje', 380, '#6d8a4b'], ['flame', 'Llamas', 650, '#ff6a1a']],
    carWheels: [['five', 'Cinco radios', 0, '#d8dce6'], ['star', 'Estrella', 180, '#d8dce6'], ['mesh', 'Malla', 350, '#d8dce6'], ['disc', 'Disco', 420, '#d8dce6'], ['turbine', 'Turbina', 600, '#d8dce6']],
    carRim: [['silver', 'Plata', 0, '#d8dce6'], ['black', 'Negro', 100, '#1a1b20'], ['white', 'Blanco', 100, '#ffffff'], ['red', 'Rojo', 160, '#e01830'], ['blue', 'Azul', 160, '#1450e0'], ['bronze', 'Bronce', 240, '#9a5a2a'], ['gold', 'Oro', 450, '#e0a820']],
    carWing: [['lip', 'Discreto', 80, '#ffffff'], ['wing', 'De carreras', 280, '#ffffff'], ['fin', 'Aleta', 480, '#ffffff'], ['double', 'Doble', 620, '#ffffff']],
    carGlow: [['blue', 'Azul', 300, '#00b4ff'], ['pink', 'Rosa', 300, '#ff2f9d'], ['green', 'Verde', 300, '#20ff7a'], ['red', 'Rojo', 300, '#ff2020'], ['purple', 'Morado', 360, '#9a4dff'], ['gold', 'Dorado', 500, '#ffb020'], ['white', 'Blanco', 300, '#e8f4ff']],
    carBoom: [['confetti', 'Confeti', 200, '#ff5fb0'], ['hearts', 'Corazones', 300, '#ff4d7d'], ['donuts', 'Lluvia de dónuts', 450, '#ff9bcf'], ['fireworks', 'Fuegos artificiales', 600, '#ffd34d'], ['ice', 'Congelación', 700, '#7fd6ff'], ['storm', 'Tormenta', 850, '#4fb8ff'], ['volcano', 'Volcán', 1000, '#ff6a1a'], ['tornado', 'Tornado', 1200, '#c9d6ea'], ['nova', 'Supernova', 1800, '#b58cff'], ['hole', 'Agujero negro', 2500, '#ff9a3d']],
    frame: [['simple', 'Borde blanco', 80, '#ffffff'], ['neon', 'Neón', 260, '#36f0ff'], ['wood', 'Madera', 220, '#b5793f'], ['leaf', 'Hojas', 300, '#4bcf6b'], ['pixel', 'Píxel', 320, '#8b5cf6'], ['flames', 'Llamas', 700, '#ff6a1a'], ['wings', 'Alas', 900, '#ffffff'], ['royal', 'Realeza', 2000, '#8a1f4b']],
  };
  // Títulos. need: [dato, cuánto, cómo se dice]. Sin need, se compran.
  const T = (id, name, need, price) => ({ id, name, need: need || null, price: price || 0 });
  const TITLES = [
    T('rookie', 'Novato'),
    T('regular', 'Habitual', ['matches', 10, 'Juega 10 partidos']), T('veteran', 'Veterano', ['matches', 50, 'Juega 50 partidos']), T('tireless', 'Incansable', ['matches', 150, 'Juega 150 partidos']), T('eternal', 'Eterno', ['matches', 500, 'Juega 500 partidos']),
    T('winner', 'Ganador', ['wins', 5, 'Gana 5 partidos']), T('unbeaten', 'Invencible', ['wins', 25, 'Gana 25 partidos']), T('dominator', 'Dominador', ['wins', 75, 'Gana 75 partidos']), T('emperor', 'Emperador', ['wins', 200, 'Gana 200 partidos']),
    T('shooter', 'Tirador', ['threes', 10, 'Mete 10 triples']), T('rain', 'Lluvia de triples', ['threes', 50, 'Mete 50 triples']), T('sniper', 'Francotirador', ['threes', 100, 'Mete 100 triples']), T('hothand', 'Mano caliente', ['threes', 150, 'Mete 150 triples']), T('parking', 'Desde el parking', ['threes', 400, 'Mete 400 triples']),
    T('flyer', 'Volador', ['dunks', 5, 'Haz 5 mates']), T('rimbreaker', 'Rompearos', ['dunks', 30, 'Haz 30 mates']), T('dunkking', 'Rey del mate', ['dunks', 100, 'Haz 100 mates']), T('zerog', 'Gravedad cero', ['dunks', 300, 'Haz 300 mates']),
    T('guard', 'Guardián', ['blocks', 5, 'Pon 5 tapones']), T('notoday', 'Hoy no', ['blocks', 30, 'Pon 30 tapones']), T('skyscraper', 'Rascacielos', ['blocks', 100, 'Pon 100 tapones']), T('nopass', 'Prohibido pasar', ['blocks', 300, 'Pon 300 tapones']),
    T('striker', 'Goleador', ['goals', 15, 'Marca 15 goles en fútbol']), T('tenshirt', 'El diez', ['goals', 80, 'Marca 80 goles en fútbol']),
    T('rival', 'Rival digno', ['online', 3, 'Gana 3 partidos online']), T('feared', 'El temido', ['online', 25, 'Gana 25 partidos online']), T('brave', 'Valiente', ['hard', 5, 'Gana 5 partidos en difícil']),
    T('slayer', 'Matagigantes', ['bosses', 3, 'Vence a 3 jefes']), T('nightmare', 'Pesadilla de jefes', ['bosses', 7, 'Vence a 7 jefes']),
    T('survivor', 'Superviviente', ['survival', 10, 'Gana a 10 rivales seguidos en Supervivencia']), T('immortal', 'Inmortal', ['survival', 20, 'Gana a 20 rivales seguidos en Supervivencia']), T('onfire', 'En llamas', ['streak', 10, 'Gana 10 partidos seguidos']),
    T('president', 'Presidente', ['club', 1, 'Funda tu club']), T('cupwinner', 'Copa en mano', ['cups', 1, 'Gana una copa con tu club']), T('dynasty', 'Dinastía', ['leagues', 3, 'Gana 3 ligas con tu club']), T('multiverse', 'Rey del multiverso', ['myth', 1, 'Gana la Liga Multiuniversal con tu club']),
    T('collector', 'Coleccionista', ['items', 25, 'Compra 25 objetos']), T('fashion', 'Icono de moda', ['items', 75, 'Compra 75 objetos']), T('museum', 'Museo andante', ['items', 150, 'Compra 150 objetos']),
    T('crack', 'Crack', 0, 100), T('beast', 'Fiera', 0, 100), T('chill', 'Modo tranquilo', 0, 100), T('nobrakes', 'Sin frenos', 0, 120), T('fridge', 'La Nevera', 0, 120), T('springs', 'Patas de muelle', 0, 150),
    T('butter', 'Manos de mantequilla', 0, 150), T('luck', 'Pura suerte', 0, 150), T('nap', 'Rey de la siesta', 0, 180), T('onion', 'Con cebolla', 0, 200), T('noonion', 'Sin cebolla', 0, 200), T('croquette', 'Doctor Croqueta', 0, 200),
    T('artist', 'Artista', 0, 220), T('rocket', 'Cohete', 0, 220), T('ankles', 'Rompetobillos', 0, 250), T('hurricane', 'Huracán', 0, 250), T('nocturnal', 'Nocturno', 0, 250), T('magic', 'Pura magia', 0, 300),
    T('street', 'Rey del barrio', 0, 350), T('captain', 'Capitán', 0, 350), T('ninja', 'Ninja', 0, 400), T('alien', 'De otro planeta', 0, 500), T('mvp', 'MVP', 0, 800), T('superstar', 'Superestrella', 0, 1200),
    T('urban', 'Leyenda urbana', 0, 2000), T('millionaire', 'Millonario', 0, 5000), T('goat', 'G.O.A.T.', 0, 8000),
  ];
  const BUNDLES = [
    { id: 'starter', name: 'Primer día', keys: ['uniforms:pinstripe', 'shoes:white', 'arm:band'] },
    { id: 'street', name: 'Barrio', keys: ['hat:cap', 'uniforms:dots', 'shoes:black', 'ball:street'] },
    { id: 'pirate', name: 'Pirata', keys: ['hat:pirate', 'faces:patch', 'title:captain', 'uniforms:hoops'] },
    { id: 'dj', name: 'DJ', keys: ['hat:headphones', 'trail:notes', 'celebration:music', 'shoes:lights'] },
    { id: 'ninja', name: 'Ninja', keys: ['faces:mask', 'back:katana', 'title:ninja', 'shorts:night'] },
    { id: 'farm', name: 'Granja', keys: ['hat:cowboy', 'pet:chick', 'faces:mustache', 'ball:pumpkin'] },
    { id: 'garden', name: 'Primavera', keys: ['hat:flower', 'back:butterfly', 'trail:petals', 'shoes:pink'] },
    { id: 'fire', name: 'En llamas', keys: ['uniforms:flames', 'shorts:flames', 'ink:fire', 'frame:flames'] },
    { id: 'astro', name: 'Espacial', keys: ['hat:ufo', 'back:jetpack', 'title:alien', 'ball:moon'] },
    { id: 'racer', name: 'De carreras', keys: ['carPaint:yellow', 'carDecal:stripes', 'carWing:wing', 'carGlow:blue'] },
    { id: 'rainbow', name: 'Arcoíris', keys: ['shoes:rainbow', 'socks:rainbow', 'ink:rainbow', 'hat:propeller'] },
  ];

  // Los ambientes de la pista ya no existen: a quien compró alguno se le devuelve lo que costaba (una vez: la clave se va con ello).
  const OLD_COURTS = { petals: 500, fireflies: 600, balloons: 650, bubbles: 600, lanterns: 900, shooting: 1000, rainbow: 1200 };
  function refund(owned) { const gone = owned.filter((k) => k.startsWith('court:')); return { owned: owned.filter((k) => !k.startsWith('court:')), coins: [...new Set(gone)].reduce((n, k) => n + (OLD_COURTS[k.slice(6)] || 0), 0) }; }
  const GONE = ['title:unstoppable', 'title:hammer', 'title:wall', 'title:fortress']; // de los antiguos Retos: quien los tiene se los queda
  const PASS_CATS = Object.keys(Pass.SLOTS), LISTS = {}, BY_KEY = {};
  const add = (cat, o) => { const it = Object.assign({ cat, key: cat + ':' + o.id }, o); LISTS[cat].push(it); BY_KEY[it.key] = it; };
  for (const cat of Object.keys(CATS)) {
    LISTS[cat] = [];
    const base = cat === 'effects' ? Sim.ANIMATION_PACKS : Sim.SHOP_CATALOG[cat] || [];
    for (const x of base) add(cat, { id: x.id, name: x.name, price: cat === 'skin' ? 0 : x.price, accent: x.accent, desc: x.desc || '', value: x.value, callKind: x.callKind, callIndex: x.callIndex, need: cat === 'builds' ? ['wins', 60, 'Gana 60 partidos'] : null, both: cat === 'builds' });
    if (cat === 'title') for (const x of TITLES) add(cat, Object.assign({ accent: '#ffd34d' }, x));
    for (const x of NEW[cat] || []) add(cat, { id: x[0], name: x[1], price: x[2], accent: x[3], need: null });
    if (PASS_CATS.includes(cat)) for (const x of Pass.ITEMS) if (x.slot === cat && !BY_KEY[x.key]) add(cat, { id: x.id, name: x.name, price: 0, accent: x.accent || '#ff9d2e', only: GONE.includes(x.key) ? 'Ya no se consigue' : Pass.seasonOf(x.key) ? 'Hoop Pass' : Pass.CHEST.includes(x.key) ? 'Cofre del día 7' : 'Premio especial', need: null });
  }
  const find = (cat, id) => BY_KEY[cat + ':' + id] || null;
  const items = (cat) => LISTS[cat] || [];
  // Lo que necesita el motor 3D para pintar un coche, y coches inventados para los bots (siempre el mismo para el mismo nombre).
  const tint = (cat, id, or) => (BY_KEY[cat + ':' + id] || BY_KEY[cat + ':' + or] || { accent: '' }).accent;
  function carLook(c) { c = c || {}; const ok = (cat, or) => (BY_KEY[cat + ':' + c[cat]] ? c[cat] : or); return { body: ok('carBody', 'gt'), paint: tint('carPaint', c.carPaint, 'red'), paint2: tint('carTrim', c.carTrim, 'white'), finish: ok('carFinish', 'gloss'), rims: ok('carWheels', 'five'), rimColor: tint('carRim', c.carRim, 'silver'), decal: ok('carDecal', 'none'), wing: ok('carWing', 'none'), glow: c.carGlow ? tint('carGlow', c.carGlow, '') : '' }; }
  function botCar(name) { let h = 7; for (const ch of String(name)) h = Math.imul(h, 31) + ch.charCodeAt(0) | 0; const out = {}; Object.keys(CATS).filter((k) => k.startsWith('car')).forEach((k) => { h = Math.imul(h ^ (h >>> 13), 1274126177) + 77 | 0; const l = LISTS[k].filter((x) => !x.only), i = (h >>> 5) % (l.length + (CATS[k].off ? 2 : 0)); out[k] = l[i] ? l[i].id : ''; }); return out; }
  const titleName = (id) => (BY_KEY['title:' + id] || {}).name || '';

  // c = { shop, pass, progress }: el jugador.
  const bought = (c) => c.shop.owned.filter((k) => BY_KEY[k] && BY_KEY[k].price > 0).length;
  function count(c, stat) {
    const p = c.progress || {}, club = p.club;
    if (stat in c.shop.stats) return c.shop.stats[stat];
    if (stat === 'items') return bought(c);
    if (stat === 'bosses') return Object.values(p.bosses || {}).filter(Boolean).length;
    if (stat === 'survival') return Math.max(0, ...Object.values(p.survival || {}));
    if (stat === 'streak') return p.topStreak || 0;
    if (stat === 'club') return club ? 1 : 0;
    if (stat === 'cups' || stat === 'leagues' || stat === 'myth') return club ? club[stat] || 0 : 0;
    return (p.stats || {})[stat] || 0;
  }
  const met = (c, it) => !it.need || count(c, it.need[0]) >= it.need[1];
  function has(c, it) {
    if (!it) return false;
    if (it.only) return c.pass.owned.includes(it.key);
    if (c.shop.owned.includes(it.key) || (it.cat === 'effects' && c.shop.owned.includes(it.id))) return true;
    if (it.need && !it.both) return met(c, it) || c.pass.owned.includes(it.key);
    return it.price === 0 || !!c.shop.unlockAll;
  }
  // Lista de deseos: hasta 12 cosas que se venden. La primera es para la que se está ahorrando.
  const WISHES = 12, wishable = (it) => !!it && sellable(it) && !it.need && !['calls', 'builds'].includes(it.cat);
  const wishes = (shop) => [...new Set([].concat(Array.isArray(shop.wishes) ? shop.wishes : [], shop.wish || []))].filter((k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(BY_KEY, k) && wishable(BY_KEY[k])).slice(0, WISHES);
  function toggleWish(shop, key) { const l = wishes(shop), on = l.includes(key); if (!on && (l.length >= WISHES || !wishable(BY_KEY[key]))) return null; shop.wishes = on ? l.filter((k) => k !== key) : [...l, key]; shop.wish = shop.wishes[0] || ''; return !on; }
  function dropWish(shop, key) { if (wishes(shop).includes(key)) toggleWish(shop, key); }
  const sellable = (it) => !it.only && it.price > 0;
  const mix = (n) => { n = Math.imul(n ^ (n >>> 15), 2246822519) >>> 0; n = Math.imul(n ^ (n >>> 13), 3266489917) >>> 0; return (n ^ (n >>> 16)) >>> 0; };
  const OFF = 0.3, SALE = Object.keys(CATS).filter((k) => !['calls', 'builds', 'characters', 'specials', 'skin'].includes(k)).map((k) => LISTS[k].filter((x) => sellable(x) && x.price >= 100)).filter((l) => l.length);
  // Cuatro ofertas al día, de cuatro secciones distintas e iguales para todos.
  const memo = {};
  function deals(day) {
    if (memo.day === day) return memo.list;
    const n = Math.floor(Date.parse(day) / 864e5) || 0, list = [];
    for (let i = 0; i < 4; i++) { const l = SALE[(n * 4 + i) % SALE.length]; list.push(l[mix(n * 13 + i) % l.length]); }
    memo.day = day; return (memo.list = list);
  }
  const price = (it, day) => (day && deals(day).includes(it) ? Math.round(it.price * (1 - OFF) / 5) * 5 : it.price);
  // Devuelve '' si se ha comprado o el motivo por el que no.
  function buy(c, it, day) {
    if (!it || !sellable(it)) return 'Este objeto no se vende.';
    if (has(c, it)) return 'Ya lo tienes.';
    if (!met(c, it)) return it.need[2] + ' para poder comprarlo.';
    const p = price(it, day);
    if (c.shop.coins < p) return 'Te faltan ' + (p - c.shop.coins) + ' monedas.';
    c.shop.coins -= p; c.shop.owned.push(it.key);
    dropWish(c.shop, it.key);
    return '';
  }
  // Un conjunto cuesta un 25 % menos y solo cobra lo que te falta.
  function bundle(c, b, day) {
    const list = b.keys.map((k) => BY_KEY[k]), miss = list.filter((it) => !has(c, it));
    return { list, miss, full: miss.reduce((n, it) => n + it.price, 0), price: Math.min(miss.reduce((n, it) => n + price(it, day), 0), Math.round(miss.reduce((n, it) => n + it.price, 0) * 0.75 / 5) * 5) };
  }
  function buyBundle(c, b, day) {
    const x = bundle(c, b, day);
    if (!x.miss.length) return 'Ya tienes el conjunto.';
    if (c.shop.coins < x.price) return 'Te faltan ' + (x.price - c.shop.coins) + ' monedas.';
    c.shop.coins -= x.price; for (const it of x.miss) { c.shop.owned.push(it.key); dropWish(c.shop, it.key); }
    return '';
  }
  // Cofres del Hoop Pass: algo de la tienda que no tengas (1: hasta 700 monedas; 2: de 500 en adelante). Si ya lo tienes todo, monedas.
  const NOBOX = ['calls', 'builds', 'characters', 'specials', 'skin'];
  function openBox(c, size, rnd) {
    rnd = rnd || Math.random;
    const list = Object.values(BY_KEY).filter((it) => sellable(it) && !it.need && !NOBOX.includes(it.cat) && !has(c, it) && (size > 1 ? it.price >= 500 && it.price <= 2000 : it.price >= 100 && it.price <= 700));
    if (list.length) { const it = list[Math.floor(rnd() * list.length)]; c.shop.owned.push(it.key); dropWish(c.shop, it.key); return { item: it }; }
    const n = [600, 800, 1000, 2500][Math.floor(rnd() * 4)] * size; c.shop.coins += n; return { coins: n };
  }
  // Títulos que se han ganado jugando: sirve para avisar de los nuevos después de un partido.
  const earned = (c) => LISTS.title.filter((it) => it.need && met(c, it)).map((it) => it.id);
  const progress = (c, cat) => { const l = items(cat).filter((it) => !it.only || has(c, it)); return [l.filter((it) => has(c, it)).length, l.length]; };
  return { refund, carLook, botCar, CATS, SECTIONS, FORMS, BUNDLES, BY_KEY, OFF, items, find, titleName, count, met, has, sellable, wishable, wishes, toggleWish, dropWish, WISHES, deals, price, buy, bundle, buyBundle, openBox, earned, bought, progress };
});
