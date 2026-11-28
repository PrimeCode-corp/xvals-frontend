/**
 * Música de fondo: la canción de src/assets/audio/musica-fondo.mp3, desde el segundo 23 y en bucle
 * (el bucle vuelve al segundo 23, no al inicio). Va al bus maestro, así respeta el botón de silencio
 * y la pausa al ocultar la pestaña, pero sin la reverb de los efectos.
 */
import cancion from '../../assets/audio/musica-fondo.mp3';
import { audioMaestro } from './sonidos';

/** Segundo de la canción en que empieza (y al que vuelve el bucle). */
const INICIO = 23;
const VOLUMEN_MUSICA = 0.4;
const FUNDIDO_ENTRADA = 0; // s
/** Del llamado a `iniciarMusica()` al primer sonido. */
export const ADELANTO_MUSICA = 0; // s

// El archivo (≈6 MB) se descarga solo cuando la invitación es válida (vea App); se decodifica
// cuando ya existe el contexto de audio.
let archivo: Promise<ArrayBuffer> | null = null;
/** Empieza a descargar la canción (una sola vez). */
export const precargarMusica = () =>
  (archivo ??= fetch(cancion).then((r) => r.arrayBuffer()));
let decodificada: Promise<AudioBuffer> | null = null;
const buffer = (c: AudioContext) =>
  (decodificada ??= precargarMusica().then((a) => c.decodeAudioData(a.slice(0))));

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
      f.loopStart = Math.min(INICIO, b.duration - 1);
      f.loopEnd = b.duration;
      f.connect(bus);
      const t = c.currentTime + ADELANTO_MUSICA;
      bus.gain.setValueAtTime(0.0001, t);
      bus.gain.exponentialRampToValueAtTime(
        VOLUMEN_MUSICA,
        t + FUNDIDO_ENTRADA,
      );
      f.start(t, f.loopStart);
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
