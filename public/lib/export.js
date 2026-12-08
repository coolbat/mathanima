import { createExportMusic } from './music.js';
import { t } from './i18n.js';

const frameRate = 30;
const formats = (audio) => audio ? [
  'video/mp4;codecs=avc1,mp4a.40.2', 'video/mp4',
  'video/webm;codecs=vp8,opus', 'video/webm', '',
] : [
  'video/mp4;codecs=avc1', 'video/mp4',
  'video/webm;codecs=vp8', 'video/webm', '',
];

const abortError = () => new DOMException(t('errCancelled'), 'AbortError');

function waitForMusic(ready, signal) {
  if (!signal) return ready;
  return new Promise((resolve, reject) => {
    function cancel() { reject(abortError()); }
    if (signal.aborted) cancel();
    else signal.addEventListener('abort', cancel, { once: true });
    ready.then(value => {
      signal.removeEventListener('abort', cancel);
      resolve(value);
    }, error => {
      signal.removeEventListener('abort', cancel);
      reject(error);
    });
  });
}

function mountCanvas(canvas) {
  const doc = canvas.ownerDocument;
  if (canvas.isConnected || !doc?.body) return null;
  // Keep the export surface in the document for engines that skip painting
  // disconnected canvases. Do not change the live preview or page layout.
  const host = doc.createElement('div');
  host.setAttribute('aria-hidden', 'true');
  Object.assign(host.style, { position: 'fixed', left: '-10000px', top: '0', pointerEvents: 'none' });
  host.append(canvas);
  doc.body.append(host);
  return host;
}

function capture({ Recorder, stream, duration, draw, onProgress, signal, music }) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let recorder, frameTimer, stopTimer, finalizeTimer, startedAt;
    let requestedStop = false, settled = false, lastReport = 0;

    function cleanup() {
      clearInterval(frameTimer);
      clearTimeout(stopTimer);
      clearTimeout(finalizeTimer);
      signal?.removeEventListener('abort', cancel);
      if (!recorder) return;
      recorder.ondataavailable = recorder.onerror = recorder.onstop = null;
    }

    function fail(error) {
      if (settled) return;
      settled = true;
      cleanup();
      try { if (recorder && recorder.state !== 'inactive') recorder.stop(); } catch { /* already stopped */ }
      reject(error);
    }

    function cancel() { fail(abortError()); }

    function report(phase, elapsed) {
      onProgress?.({ phase, elapsed, remaining: Math.max(0, duration - elapsed), duration });
    }

    function paint() {
      const elapsed = (performance.now() - startedAt) / 1000;
      if (elapsed >= duration) return;
      try {
        draw(elapsed);
        if (elapsed - lastReport >= 0.1) {
          report('recording', elapsed);
          lastReport = elapsed;
        }
      } catch (error) {
        fail(new Error(t('errDraw'), { cause: error }));
      }
    }

    function stopRecording() {
      clearInterval(frameTimer);
      try {
        if (recorder.state === 'inactive') throw new Error('Recorder stopped early');
        requestedStop = true;
        report('finalizing', duration);
        if (settled) return;
        finalizeTimer = setTimeout(() => fail(new Error(t('errTimeout'))), 10000);
        recorder.stop();
      } catch (error) {
        fail(new Error(t('errStop'), { cause: error }));
      }
    }

    if (signal?.aborted) { cancel(); return; }
    signal?.addEventListener('abort', cancel, { once: true });

    let lastError;
    for (const mimeType of formats(music)) {
      try {
        if (mimeType && Recorder.isTypeSupported?.(mimeType) === false) continue;
        const attempt = new Recorder(stream, {
          videoBitsPerSecond: 8_000_000,
          ...(music ? { audioBitsPerSecond: 128_000 } : {}),
          ...(mimeType ? { mimeType } : {}),
        });
        attempt.start();
        recorder = attempt;
        recorder.ondataavailable = ({ data }) => { if (data.size) chunks.push(data); };
        recorder.onerror = ({ error }) => fail(new Error(t('errInterrupted'), { cause: error }));
        recorder.onstop = () => {
          if (settled) return;
          if (!requestedStop || !chunks.length) {
            fail(new Error(t('errIncomplete')));
            return;
          }
          const type = (chunks[0].type || recorder.mimeType || mimeType).split(';')[0];
          if (type !== 'video/mp4' && type !== 'video/webm') {
            fail(new Error(t('errFormat')));
            return;
          }
          const blob = new Blob(chunks, { type });
          settled = true;
          cleanup();
          resolve(blob);
        };
        break;
      } catch (error) { lastError = error; }
    }
    if (!recorder) {
      fail(new Error(music ? t('errMusicRecorder') : t('errRecorder'), { cause: lastError }));
      return;
    }
    try {
      startedAt = performance.now();
      music?.play(duration);
      draw(0);
      report('recording', 0);
      if (settled) return;
      // Match the live 60 Hz particle/trail drawing while encoding at 30 fps.
      frameTimer = setInterval(paint, 1000 / 60);
      stopTimer = setTimeout(stopRecording, Math.max(0, duration * 1000 - (performance.now() - startedAt)));
    } catch (error) {
      fail(new Error(t('errStart'), { cause: error }));
    }
  });
}

/** Real-time 9:16 export. Invoke from the user's export click, before awaiting. */
export async function recordVideo({ canvas, project, draw, onProgress, signal }) {
  const Recorder = globalThis.MediaRecorder;
  if (signal?.aborted) throw abortError();
  if (!Recorder || !canvas.captureStream) {
    throw new Error(t('errNoRecorder'));
  }
  const duration = project.duration === 12 ? 12 : 8;
  if (project.musicId && project.musicId !== 'none') {
    onProgress?.({ phase: 'preparing', elapsed: 0, remaining: duration, duration });
  }
  const music = createExportMusic(project);
  let host, stream;
  try {
    if (music) await waitForMusic(music.ready, signal);
    if (signal?.aborted) throw abortError();
    host = mountCanvas(canvas);
    try { stream = canvas.captureStream(frameRate); } catch (error) {
      throw new Error(t('errCanvas'), { cause: error });
    }
    if (!stream.getVideoTracks().length) throw new Error(t('errTrack'));
    if (music) stream.addTrack(music.track);
    return await capture({ Recorder, stream, duration, draw, onProgress, signal, music });
  } finally {
    stream?.getVideoTracks().forEach(track => track.stop());
    music?.stop();
    host?.remove();
  }
}

export function canvasSnapshot(canvas) {
  return new Promise((resolve, reject) => {
    try {
      canvas.toBlob(blob => {
        if (blob?.size) resolve(blob);
        else reject(new Error(t('errShot')));
      }, 'image/png');
    } catch (error) { reject(new Error(t('errShot'), { cause: error })); }
  });
}
