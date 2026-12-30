/* Guion del Modo Carrera. Cada escena: sitio, quién sale (con su posición; un 1 detrás mira a la izquierda) y las frases.
   En una frase: who (vacío = narrador), walk (entra o se mueve), joy (se alegra), out (se va), fx (efecto) e if (solo si se eligió eso). `ask` es una decisión. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Story = Object.assign(factory(), root.Story);
})(this, function () {
  'use strict';
  const SCENES = {
    'intro': { place: 'jaula', name: 'La Jaula', cast: {mela: [380], iria: [470], me: [590, 1]}, lines: [
      {who: '', text: 'El barrio. Una cancha con la red rota y el suelo lleno de grietas. Todo el mundo la llama La Jaula.'},
      {who: 'mela', text: 'Llegas tarde. Aquí el balón no espera a nadie.'},
      {who: 'iria', text: 'Mela, no seas así. ¡Es su primer día!', joy: ['iria']},
      {who: 'mela', text: 'Treinta años en esta cancha. Nadie me ha ganado nunca a llegar pronto.'},
      {who: '', text: 'Una excavadora se para delante de la valla.', fx: 'dozer', walk: {kross: 700}},
      {who: 'kross', text: 'Disfrutad mientras podáis. Este verano aquí habrá un aparcamiento.'},
      {who: 'iria', text: '¿Y usted quién es?'},
      {who: 'kross', text: 'Kross. He comprado la calle entera. La cancha venía incluida.'},
      {who: 'mela', text: 'Hay una norma: si alguien del barrio gana la Liga Titán, la cancha no se toca.'},
      {who: 'kross', text: '¿La Liga Titán? La liga es mía, Carmela. Mucha suerte.', joy: ['kross']},
      {who: 'mela', text: 'Ya has oído. Empieza por Nico. Y no le hagas llorar.'},
    ] },
    'torre': { place: 'jaula', name: 'El dueño del barrio', cast: {torre: [640, 1], me: [470], mela: [350]}, lines: [
      {who: 'torre', text: 'Este barrio tiene dueño. Y no eres tú.'},
      {who: 'mela', text: 'La Torre guarda la lista de inscritos. Para entrar en la Liga, hay que ganarle.'},
      {who: 'torre', text: 'Kross me paga para que nadie se apunte. No es nada personal.'},
    ] },
    'kross': { place: 'jaula', name: 'El primer contrato', cast: {torre: [700, 1], me: [520], mela: [330], iria: [410]}, lines: [
      {who: 'torre', text: 'Hmpf. Hacía años que no sudaba. Toma, tu inscripción.'},
      {who: 'iria', text: '¡Estamos dentro! ¡Estamos en la Liga!', joy: ['iria', 'mela']},
      {who: 'kross', text: 'Qué bonito. Con ese talento, ¿por qué jugar en una cancha rota?', walk: {kross: 620}},
      {who: 'kross', text: 'Firma con Titán. Zapatillas nuevas, focos, dinero en cada partido. Solo tienes que olvidarte de Carmela.'},
      {who: 'mela', text: 'Es tu carrera. No voy a decirte lo que tienes que hacer.'},
      {ask: 'kross', a: ['Firmar con Titán', 'Más monedas en cada partido, pero la mitad de fans'], b: ['Quedarme con Mela', 'Un punto de entreno extra por cada victoria']},
      {who: 'kross', text: 'Una decisión muy lista. Sonríe a la cámara.', if: ['kross', 'a'], joy: ['kross']},
      {who: 'mela', text: 'Ya veo. Cuídate mucho.', if: ['kross', 'a']},
      {who: 'kross', text: 'Te arrepentirás. Todo el mundo se arrepiente.', if: ['kross', 'b']},
      {who: 'mela', text: 'Mañana, a las seis de la mañana. Y trae agua.', if: ['kross', 'b'], joy: ['mela']},
    ] },
    'costa': { place: 'costa', name: 'Costa Clara', cast: {iria: [400], me: [500, 1], lola: [900, 1]}, lines: [
      {who: '', text: 'Primera parada de la Liga: Costa Clara. Sal, sol y un viento que mueve los triples.'},
      {who: 'iria', text: '¡El mar! Mela me contó que aquí aprendió a tirar con viento.', joy: ['iria']},
      {who: 'lola', text: '¿Habláis de Carmela? Su foto está colgada en el chiringuito.', walk: {lola: 640}},
      {who: 'lola', text: 'Llegó a la final de la Liga Titán. Y la noche de antes, desapareció.'},
      {who: 'iria', text: 'Nunca nos lo ha contado.'},
      {who: 'lola', text: 'Pregúntaselo a ella. O gáname y te cuento lo que sé.'},
    ] },
    'helado': { place: 'noche', name: 'Un partido por un helado', cast: {iria: [420], me: [560, 1]}, lines: [
      {who: '', text: 'Esa noche, con la playa vacía, Iria bota el balón junto a la hoguera.'},
      {who: 'iria', text: '¿Un partido? Tú y yo, como en La Jaula. Sin árbitros.'},
      {who: 'iria', text: 'Si gano, me debes un helado. Si ganas tú, te cuento un secreto.'},
    ] },
    'secreto': { place: 'noche', name: 'El secreto de Iria', cast: {iria: [440], me: [560, 1]}, lines: [
      {who: 'iria', text: 'Vale, vale. Hoy has jugado mejor.'},
      {who: 'iria', text: 'El secreto es este: Kross también me ha llamado a mí.'},
      {who: 'iria', text: 'Me ofrece un equipo y un sueldo. Mi madre podría dejar el turno de noche.'},
      {ask: 'iria', a: ['Haz lo que necesites, te apoyo', 'Iria lo recordará'], b: ['Si te vas con él, no vuelvas', 'Iria lo recordará']},
      {who: 'iria', text: 'Gracias. Pase lo que pase, seguimos siendo equipo.', if: ['iria', 'a'], joy: ['iria']},
      {who: 'iria', text: 'Creía que tú lo ibas a entender.', if: ['iria', 'b']},
      {who: '', text: 'Iria coge su mochila y se va por la orilla sin mirar atrás.', if: ['iria', 'b'], out: ['iria']},
    ] },
    'neon': { place: 'neon', name: 'Ciudad Neón', cast: {rayo: [560, 1], pantera: [680, 1], me: [420]}, lines: [
      {who: '', text: 'Ciudad Neón. Aquí se juega en las azoteas, y lo ve medio mundo.'},
      {who: 'rayo', text: 'Justo a tiempo para verme ganar.', joy: ['rayo']},
      {who: 'pantera', text: 'Revisa los bolsillos al salir. Por si acaso.'},
      {who: 'rayo', text: 'Una azotea, dos leyendas y ninguna derrota. Tú verás.'},
    ] },
    'duo': { place: 'neon', name: 'Dos contra dos', cast: {rayo: [640, 1], pantera: [740, 1], me: [450]}, lines: [
      {who: 'pantera', text: 'Has podido con cada una. Juntas es otra historia.'},
      {who: 'rayo', text: '¿Y tu equipo? ¿O juegas contra las dos sin ayuda?'},
      {who: 'iria', text: '¡Perdón por el retraso! He venido en el primer tren.', walk: {iria: 350}, from: -60, if: ['iria', 'a'], joy: ['iria']},
      {who: 'iria', text: 'No lo hago por ti. Lo hago por La Jaula.', walk: {iria: 350}, from: -60, if: ['iria', 'b']},
    ] },
    'contrato': { place: 'neon', name: 'El papel robado', cast: {rayo: [620, 1], pantera: [720, 1], me: [480], iria: [370]}, lines: [
      {who: 'rayo', text: 'Hacía años que no perdía tan a gusto.', joy: ['rayo']},
      {who: 'pantera', text: 'Os debo una. Esto lo robé del despacho de Kross.'},
      {who: '', text: 'Un contrato antiguo, amarillo por los bordes. Con la firma de Mela.', fx: 'paper'},
      {who: 'iria', text: '¿Mela trabajaba para él?'},
    ] },
    'hielo': { place: 'hielo', name: 'Puerto Hielo', cast: {mela: [400], me: [530, 1], tapon: [760, 1]}, lines: [
      {who: 'mela', text: 'No he venido por ti. Bueno, sí. Un poco.', if: ['kross', 'a']},
      {who: 'mela', text: 'Así que habéis visto el contrato. Pues toca contarlo.'},
      {who: 'mela', text: 'Yo era la mejor. La noche antes de la final, Kross me puso un sobre en la mesa para que perdiera.', fx: 'past'},
      {who: 'mela', text: 'Le dije que no. Al día siguiente, nadie me dejó volver a jugar.', fx: 'past'},
      {who: 'mela', text: 'La Jaula la levanté con mis manos. Es lo único que no pudo quitarme.'},
      {who: 'tapon', text: 'Muy bonito. Pero en mi pabellón no mete nadie.'},
    ] },
    'frio': { place: 'hielo', name: 'Sangre fría', cast: {hielo: [620, 1], me: [470], mela: [350]}, lines: [
      {who: 'hielo', text: 'Interesante.'},
      {who: 'hielo', text: 'Kross me pidió que te hiciera daño. No trabajo para gente que tiene miedo.'},
      {who: 'hielo', text: 'En la capital te espera El Rey. Nunca ha perdido una final. Pregúntate por qué.'},
    ] },
    'capital': { place: 'capital', name: 'La capital', cast: {kross: [560, 1], me: [420]}, lines: [
      {who: '', text: 'La capital. Mil pantallas y una sola palabra en todas: Titán.'},
      {who: 'kross', text: '¡Cuánto me alegra verte por aquí! Te presento a mi equipo.', joy: ['kross']},
      {who: 'iria', text: 'Yo no he firmado nada. He venido a jugar a tu lado.', if: ['iria', 'a'], walk: {iria: 330}, from: -60},
      {who: 'kross', text: 'Qué lástima. Titán Uno, Titán Dos: enseñadles la salida.', if: ['iria', 'a'], walk: {t1: 700, t2: 800}},
      {who: 'iria', text: 'Te dije que algún día lo ibas a entender.', if: ['iria', 'b'], walk: {iria: 680}},
      {who: 'iria', text: 'Y hoy no pienso dejarme ganar.', if: ['iria', 'b']},
    ] },
    'sobre': { place: 'despacho', name: 'El sobre', cast: {kross: [640, 1], me: [470], mela: [350], iria: [270]}, lines: [
      {who: 'kross', text: 'Hablemos claro. En este sobre hay más dinero del que has visto nunca.', fx: 'paper'},
      {who: 'kross', text: 'Solo tienes que fallar el último tiro. No se va a enterar nadie.'},
      {who: 'mela', text: 'La misma mesa. El mismo sobre.'},
      {who: 'iria', text: 'Lo tengo todo grabado en el móvil. Tú decides cuándo se ve.'},
      {ask: 'sobre', a: ['Enseñar el vídeo ahora mismo', 'El Rey jugará limpio'], b: ['Ganar primero y hablar después', 'El Rey jugará más duro, con premio doble']},
      {who: 'kross', text: '¡Apaga eso! ¡Apágalo ahora mismo!', if: ['sobre', 'a'], fx: 'shake'},
      {who: 'rey', text: '¿Compraste mis finales? ¿Todas? Hoy voy a jugar de verdad. Por primera vez.', if: ['sobre', 'a'], walk: {rey: 800}},
      {who: 'kross', text: 'Así me gusta. Discreción.', if: ['sobre', 'b'], joy: ['kross']},
      {who: 'mela', text: 'Espero que sepas lo que haces.', if: ['sobre', 'b']},
    ] },
    'rey': { place: 'capital', name: 'Larga vida', cast: {rey: [600, 1], me: [470], mela: [350], iria: [260]}, lines: [
      {who: 'rey', text: 'La corona te queda bien. Mejor que a mí.', fx: 'confetti', joy: ['me', 'mela', 'iria']},
      {who: '', text: 'El vídeo ya ha dado la vuelta al mundo. Los carteles de Titán se apagan uno a uno.', if: ['sobre', 'a']},
      {who: '', text: 'Con la copa en la mano, sacas el móvil. Esta vez, todas las cámaras están mirando.', if: ['sobre', 'b']},
      {who: 'kross', text: 'Esto no se queda así.', walk: {kross: 760}},
      {who: 'mela', text: 'La Jaula se queda. ¿Me oyes? ¡Se queda!'},
      {who: '', text: 'Y entonces, el techo se llena de luz.', fx: 'beam'},
      {who: 'mela', text: '¿Eso también lo ha pagado Kross?', fx: 'beam'},
    ] },
    'isla': { place: 'isla', name: 'Isla Brasa', cast: {me: [400], lava: [620, 1], coloso: [1100, 1]}, lines: [
      {who: '', text: 'Una isla que no sale en los mapas. En el centro, una pista que quema.'},
      {who: 'lava', text: '¿A ti también te ha traído la luz? A mí me sacó del sofá.'},
      {who: 'lava', text: 'Debajo del volcán hay una puerta. Dicen que solo se abre cuando ganas.'},
      {who: 'coloso', text: 'COLOSO GUARDA PUERTA.', walk: {coloso: 790}, fx: 'shake'},
    ] },
    'puerta': { place: 'isla', name: 'La puerta', cast: {coloso: [680, 1], me: [480], mela: [360]}, lines: [
      {who: 'coloso', text: 'COLOSO CONTENTO. PUERTA ABIERTA.', joy: ['coloso']},
      {who: 'mela', text: 'He visto muchas cosas. Un ascensor dentro de un volcán, no.', fx: 'beam'},
      {who: 'iria', text: 'Si no volvemos, la culpa es tuya.', if: ['iria', 'a'], walk: {iria: 260}, from: -60},
      {who: 'mela', text: 'Iria ha escrito. Dice que si no vuelves, la culpa es tuya.', if: ['iria', 'b']},
    ] },
    'orbita': { place: 'orbita', name: 'Estación Órbita', cast: {zorp: [600, 1], me: [450], mela: [340]}, lines: [
      {who: '', text: 'Arriba del todo no hay aire. Hay una pista.'},
      {who: 'zorp', text: 'BZZT. Visita localizada.'},
      {who: 'zorp', text: 'Llevamos siglos viendo vuestros partidos. La Jaula es nuestra cancha favorita.', joy: ['zorp']},
      {who: 'mela', text: '¿Nos ven desde aquí? Pues podían haber arreglado la red.'},
      {who: 'zorp', text: 'Nova Prima busca a alguien que le gane. Se aburre desde hace mil mundos.'},
    ] },
    'nova': { place: 'orbita', name: 'Nova Prima', cast: {nova: [620, 1], me: [460], mela: [340]}, lines: [
      {who: 'nova', text: 'He visto mil mundos. En todos, alguien quiere quitarle la cancha a alguien.'},
      {who: 'nova', text: 'Tú defendiste la tuya. Quiero saber si fue suerte.'},
      {who: 'mela', text: 'No fue suerte. Fue a las seis de la mañana.'},
    ] },
    'final': { place: 'orbita', name: 'La última decisión', cast: {nova: [600, 1], me: [460], mela: [340]}, lines: [
      {who: 'nova', text: 'Mil y un mundos, entonces.'},
      {who: 'nova', text: 'Quédate. Aquí siempre hay un partido más.'},
      {who: 'mela', text: 'Decidas lo que decidas, la cancha lleva tu nombre.'},
      {ask: 'fin', a: ['Volver a casa', 'La Jaula te espera'], b: ['Quedarme en las estrellas', 'Mil mundos por jugar']},
    ] },
    'fin-jaula': { place: 'jaula2', name: 'La cancha es de todos', cast: {mela: [380], iria: [470], me: [600, 1], nico: [900, 1]}, lines: [
      {who: '', text: 'La red es nueva. El suelo brilla. Y la puerta ya no tiene candado.', fx: 'confetti'},
      {who: 'mela', text: 'Llegas tarde.'},
      {who: 'iria', text: 'Mela, no seas así.', joy: ['iria']},
      {who: 'nico', text: '¿Me enseñas a tirar?', walk: {nico: 710}},
      {who: '', text: 'Le pasas el balón. Y todo vuelve a empezar.', joy: ['mela', 'iria', 'nico', 'me'], fx: 'confetti'},
    ] },
    'fin-dueno': { place: 'despacho', name: 'Tu nombre en la puerta', cast: {me: [640, 1], mela: [430], torre: [300]}, lines: [
      {who: '', text: 'Titán necesitaba a alguien al mando. Eligieron la cara que salía en todas las fotos: la tuya.'},
      {who: 'mela', text: 'Bonito despacho. Es el mismo, ¿sabes?'},
      {who: 'torre', text: 'Ha llegado un papel. Alguien quiere hacer un aparcamiento en La Jaula.'},
      {who: '', text: 'Coges el bolígrafo. Esta vez, la firma es la tuya.', fx: 'paper'},
    ] },
    'fin-equipo': { place: 'orbita', name: 'Las estrellas juegan en equipo', cast: {nova: [640, 1], me: [470], iria: [-60], zorp: [760, 1]}, lines: [
      {who: 'nova', text: '¿Echas algo de menos?'},
      {who: 'iria', text: '¿Creías que te ibas a quedar aquí sin mí?', walk: {iria: 360}, from: -60, joy: ['iria']},
      {who: 'nova', text: 'Dos contra dos. Por fin, un partido justo.', joy: ['nova']},
      {who: '', text: 'En el barrio, cada noche, alguien mira al cielo y pide un tiro libre.', fx: 'beam', joy: ['me', 'iria', 'nova', 'zorp']},
    ] },
    'fin-estrella': { place: 'orbita', name: 'Una luz en el cielo', cast: {nova: [640, 1], me: [500]}, lines: [
      {who: 'nova', text: '¿Echas algo de menos?'},
      {who: '', text: 'Miras hacia abajo. Un punto de luz en la noche: La Jaula, con los focos encendidos.', fx: 'stars'},
      {who: '', text: 'Muy lejos, dos personas miran hacia arriba.', place: 'jaula2', cast: {mela: [430], nico: [540, 1]}},
      {who: 'mela', text: 'Mira, Nico. Es esa de ahí. La que bota.'},
    ] },
  };
  // Las frases que tocan según lo elegido. `got(flag)` devuelve 'a', 'b' o ''.
  const lines = (id, got) => SCENES[id].lines.filter((l) => !l.if || got(l.if[0]) === l.if[1]);
  return { SCENES, lines };
});
