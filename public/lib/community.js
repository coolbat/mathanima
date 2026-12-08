import { $, api, copyText, el, loadLocal, saveLocal, toast } from './client.js';
import { normalizeProject } from './project.js';
import { cardArt, reduceMotion } from './card-art.js';
import { templateOf, blendTemplateOf } from './resolve.js';
import { t, formulaNames, basePath } from './i18n.js';

const OWNER_KEY = 'formula-vitae:owned';
const officialIds = new Set([1, 2, 3].map(index => '00000000-0000-4000-8000-00000000000' + index));
// Shared links open in the language they were shared from: /?work=… or /zh/?work=….
export const workPath = id => basePath() + '?work=' + encodeURIComponent(id) + '#community';
const workUrl = id => new URL(workPath(id), location.origin).href;
export function createCommunity({ openWork, remixWork, getDraft, clearSource, snapshot }) {
  let owned = loadLocal(OWNER_KEY, {});
  if (!owned || typeof owned !== 'object' || Array.isArray(owned)) owned = {};
  let listRequest, detailRequest, currentCursor, listReady = false, activeId;
  let publishing = false, stopDetail, examplesRequest, thumbUrl;

  function card(work, detail = false) {
    const project = normalizeProject(work.project);
    const info = el('div', { class: 'work-info' },
      el('h3', {}, work.name),
      el('p', { class: 'meta' }, work.author + ' · ' + formulaNames(templateOf(project), blendTemplateOf(project))));
    if (work.sourceName) {
      const sourceNode = work.sourceId
        ? el('a', { href: workPath(work.sourceId) }, work.sourceName)
        : document.createTextNode(work.sourceName);
      if (work.sourceId) sourceNode.onclick = event => { event.preventDefault(); openWork(work.sourceId); };
      info.append(el('p', { class: 'meta source-line' }, t('remixOf') + ' ', sourceNode));
    }
    const remix = el('button', { type: 'button', class: detail ? 'btn primary small' : 'btn ghost small', 'aria-label': t('remixLabel', { name: work.name }) }, t('remix'));
    remix.onclick = () => remixWork({ ...work, project });
    const actions = el('div', { class: 'work-actions' }, remix);
    if (detail) {
      const art = cardArt(project, work.name, { width: 360, height: 640, label: true });
      const play = el('button', { type: 'button', class: 'btn ghost small' }, t('playAnimation'));
      let playing = false;
      const pause = stopDetail = () => { if (playing) { playing = false; art.stop(); play.textContent = t('playAnimation'); } };
      play.onclick = () => {
        if (playing) { pause(); return; }
        playing = true; art.play(); play.textContent = t('pauseAnimation');
      };
      const link = el('input', { class: 'field', 'aria-label': t('workLink'), readonly: '', value: workUrl(work.id) });
      const copy = el('button', { type: 'button', class: 'link-btn' }, t('copyLink'));
      copy.onclick = () => copyText(link.value, link);
      actions.append(play, copy);
      if (owned[work.id]) {
        const remove = el('button', { type: 'button', class: 'link-btn' }, t('retract'));
        remove.onclick = async () => {
          if (!window.confirm(t('retractConfirm'))) return;
          remove.disabled = true;
          try {
            await api('/works/' + encodeURIComponent(work.id), { method: 'DELETE', token: owned[work.id] });
            delete owned[work.id]; saveLocal(OWNER_KEY, owned);
            listReady = false;
            toast(t('retracted'));
            openWork(null);
          } catch (error) {
            toast(error.message);
            remove.disabled = false;
          }
        };
        actions.append(remove);
      }
      info.append(actions, link);
      return el('article', { class: 'work-card is-detail' }, art, info);
    }
    const art = cardArt(project, work.name);
    const view = el('a', { href: workPath(work.id), class: 'link-btn', 'aria-label': t('viewLabel2', { name: work.name }) }, t('view'));
    view.onclick = event => { event.preventDefault(); openWork(work.id); };
    actions.append(view);
    info.append(actions);
    const article = el('article', { class: 'work-card' }, art, info);
    if (!reduceMotion) {
      article.addEventListener('pointerenter', () => art.play());
      article.addEventListener('pointerleave', () => art.stop());
      article.addEventListener('focusin', () => art.play());
      article.addEventListener('focusout', event => { if (!article.contains(event.relatedTarget)) art.stop(); });
    }
    return article;
  }

  async function loadWorks(append = false) {
    const cursor = append ? currentCursor : null;
    listRequest?.abort();
    const request = listRequest = new AbortController();
    const status = $('galleryStatus'), more = $('moreWorks'), grid = $('works');
    more.disabled = true;
    status.textContent = append ? t('loadingMore') : t('loadingWorks');
    if (!append) { grid.replaceChildren(); more.hidden = true; $('emptyWorks').hidden = true; }
    try {
      const result = await api('/works' + (cursor ? '?cursor=' + encodeURIComponent(cursor) : ''), { signal: request.signal });
      if (request !== listRequest) return;
      grid.append(...result.works.filter(work => !officialIds.has(work.id)).map(work => card(work)));
      currentCursor = result.nextCursor;
      more.hidden = !currentCursor;
      listReady = true;
      status.textContent = '';
      $('emptyWorks').hidden = grid.childElementCount > 0;
    } catch (error) {
      if (error.name !== 'AbortError') status.textContent = error.message;
    } finally {
      if (request === listRequest) { more.disabled = false; listRequest = undefined; }
    }
  }

  async function show(id) {
    if (!examplesRequest) {
      $('examplesStatus').textContent = t('loadingExamples');
      examplesRequest = Promise.all([...officialIds].map(id => api('/works/' + id)))
        .then(examples => {
          $('examples').replaceChildren(...examples.map(({ work }) => card(work)));
          $('examplesStatus').textContent = '';
        })
        .catch(error => { $('examplesStatus').textContent = error.message; examplesRequest = null; });
    }
    if (!listReady && (!listRequest || listRequest.signal.aborted)) void loadWorks();
    if (activeId === id) return;
    activeId = id;
    detailRequest?.abort();
    stopDetail?.(); stopDetail = undefined;
    const detail = $('workDetail');
    detail.hidden = !id;
    detail.replaceChildren();
    if (!id) return;
    const request = detailRequest = new AbortController();
    detail.textContent = t('loadingWork');
    try {
      const result = await api('/works/' + encodeURIComponent(id), { signal: request.signal });
      if (request === detailRequest) detail.replaceChildren(card(result.work, true));
    } catch (error) {
      if (error.name !== 'AbortError') {
        detail.textContent = error.message;
        activeId = undefined;
      }
    }
  }

  /** Rebuild cards after a language change. */
  function relabel() {
    listReady = false; examplesRequest = null;
    const id = activeId; activeId = undefined;
    if (!$('community').hidden) void show(id);
  }

  $('refreshWorks').onclick = () => { void loadWorks(); if (activeId) { const id = activeId; activeId = undefined; void show(id); } };
  $('moreWorks').onclick = () => void loadWorks(true);
  $('copyPublished').onclick = async () => {
    if (await copyText($('publishedUrl').value, $('publishedUrl'))) $('copyPublished').textContent = t('copied');
  };
  $('clearMissingSource').onclick = () => {
    clearSource();
    $('clearMissingSource').hidden = true;
    $('publishStatus').textContent = t('missingSourceCleared');
  };
  $('visitPublished').onclick = event => {
    event.preventDefault();
    const id = new URL($('publishedUrl').value).searchParams.get('work');
    $('publishDialog').close();
    openWork(id);
  };

  $('openPublish').onclick = async () => {
    if (publishing) return;
    const { project } = getDraft();
    $('workName').value = project.title.trim() || formulaNames(templateOf(project), blendTemplateOf(project));
    $('authorName').value = '';
    $('copyPublished').textContent = t('copyLink');
    $('publishStatus').textContent = '';
    $('clearMissingSource').hidden = true;
    $('published').hidden = true;
    $('publishForm').hidden = false;
    $('publishThumb').removeAttribute('src');
    $('publishDialog').showModal();
    try {
      const blob = await snapshot();
      if (thumbUrl) URL.revokeObjectURL(thumbUrl);
      thumbUrl = URL.createObjectURL(blob);
      $('publishThumb').src = thumbUrl;
    } catch { /* the preview is optional */ }
  };

  $('publishForm').onsubmit = async event => {
    event.preventDefault();
    if (publishing) return;
    const { project, source } = getDraft();
    const name = $('workName').value.trim(), author = $('authorName').value.trim() || t('anonymous');
    const status = $('publishStatus'), button = $('publishButton');
    if (!name) { status.textContent = t('nameRequired'); return; }
    publishing = button.disabled = true;
    $('clearMissingSource').hidden = true;
    status.textContent = t('publishing');
    try {
      const { work, deleteToken } = await api('/works', {
        method: 'POST',
        data: { name, author, project, ...(source?.id ? { sourceId: source.id } : {}) },
      });
      owned[work.id] = deleteToken;
      const saved = saveLocal(OWNER_KEY, owned);
      listReady = false;
      listRequest?.abort(); listRequest = undefined;
      $('publishedUrl').value = workUrl(work.id);
      $('visitPublished').href = workPath(work.id);
      $('publishForm').hidden = true;
      $('published').hidden = false;
      if (!saved) toast(t('publishedNoToken'));
      else if (!$('publishDialog').open) toast(t('publishedToast'));
    } catch (error) {
      status.textContent = error.message;
      $('clearMissingSource').hidden = !(source?.id && error.status === 404);
      if (!$('publishDialog').open) toast(error.message);
    } finally {
      publishing = button.disabled = false;
    }
  };

  return { show, relabel, hide() { stopDetail?.(); } };
}
