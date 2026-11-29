/**
 * Música de fondo: src/assets/audio/musica-fondo.mp3, un bucle de ~12 s sacado del clip que eligió la
 * clienta (del segundo 2.79 al 14.82, con el último segundo fundido sobre el inicio para que el empalme
 * no se note). Va al bus maestro, así respeta el botón de silencio y la pausa al ocultar la pestaña,
 * pero sin la reverb de los efectos.
 *
 * El archivo es [MARGEN s del final del bucle] + [bucle] + [MARGEN s del inicio del bucle], y se
 * repite solo el tramo del medio (loopStart/loopEnd). Así el empalme es exacto en cualquier navegador:
 * el MP3 trae unas milésimas de silencio al principio y relleno al final que no todos recortan al
 * decodificar, y ese desfase corre igual ambos extremos del tramo, cuyo sonido es el mismo.
 */
import cancion from '../../assets/audio/musica-fondo.mp3';
import { audioMaestro } from './sonidos';
import { ES_MOVIL } from './pantalla';

/** Segundos de margen a cada lado del bucle en el archivo. */
const MARGEN = 0.5;
/** Duración exacta del bucle: 530 846 muestras a 44.1 kHz. */
const BUCLE = 530846 / 44100;
/** En el celular, más baja: con el volumen del teléfono alto, su altavoz saturaba. */
const VOLUMEN_MUSICA = ES_MOVIL ? 0.5 : 0.8;
const FUNDIDO_ENTRADA = 0; // s
/** Del llamado a `iniciarMusica()` al primer sonido. */
export const ADELANTO_MUSICA = 0; // s

// El archivo (≈150 KB) se descarga cuando la invitación es válida y ya bajaron las imágenes del hero (vea App), con prioridad
// baja para no quitarle ancho de banda a las imágenes; se decodifica cuando ya existe el contexto de audio.
let archivo: Promise<ArrayBuffer> | null = null;
/** Empieza a descargar la canción (una sola vez). */
export const precargarMusica = () =>
  (archivo ??= fetch(cancion, { priority: 'low' }).then((r) =>
    r.arrayBuffer(),
  ));
let decodificada: Promise<AudioBuffer> | null = null;
/**
 * Decodifica la canción de antemano (si ya hay contexto de audio, vea prepararAudio), para que no se
 * haga cuando arranca la escena.
 */
export const decodificarMusica = () => {
  const a = audioMaestro();
  if (a) void buffer(a.ctx).catch(() => {});
};
const buffer = (c: AudioContext) =>
  (decodificada ??= precargarMusica().then((a) =>
    c.decodeAudioData(a.slice(0)),
  ));

let corrida: {
  bus: GainNode;
  fuente: AudioBufferSourceNode | null;
  cancelada: boolean;
} | null = null;

/** Empieza la música con un fundido de entrada. No hace nada si ya suena o no hay audio. */
export function iniciarMusica() {
  const a = audioMaestro();
  if (!a || corrida) return;
  const { ctx: c, maestro } = a;
  const bus = c.createGain();
  bus.gain.value = 0;
  bus.connect(maestro);
  const actual = {
    bus,
    fuente: null as AudioBufferSourceNode | null,
    cancelada: false,
  };
  corrida = actual;

  void buffer(c)
    .then((b) => {
      if (actual.cancelada) return;
      const f = c.createBufferSource();
      f.buffer = b;
      f.loop = true;
      f.loopStart = MARGEN;
      f.loopEnd = MARGEN + BUCLE;
      f.connect(bus);
      const t = c.currentTime + ADELANTO_MUSICA;
      bus.gain.setValueAtTime(0.0001, t);
      bus.gain.exponentialRampToValueAtTime(
        VOLUMEN_MUSICA,
        t + FUNDIDO_ENTRADA,
      );
      f.start(t, MARGEN);
      actual.fuente = f;
    })
    .catch((e) => console.warn('No se pudo cargar la música de fondo', e));
}

/** Detiene la música con un fundido corto. */
export function detenerMusica() {
  const a = audioMaestro();
  if (!corrida) return;
  const { bus, fuente } = corrida;
  corrida.cancelada = true;
  corrida = null;
  if (!a) return;
  const t = a.ctx.currentTime;
  bus.gain.cancelScheduledValues(t);
  bus.gain.setValueAtTime(bus.gain.value, t);
  bus.gain.linearRampToValueAtTime(0, t + 0.3);
  window.setTimeout(() => {
    fuente?.stop();
    bus.disconnect();
  }, 400);
}
