// Runs before the page renders: a visitor who once chose a language opens it
// directly. Search engines keep no such choice and get each URL as written.
(function () {
  try {
    var want = localStorage.getItem('formula-vitae:lang');
    var path = location.pathname, zh = path === '/zh' || path.indexOf('/zh/') === 0;
    var rest = location.search + location.hash;
    if (want === 'zh' && !zh) location.replace('/zh' + path + rest);
    else if (want === 'en' && zh) location.replace((path.slice(3) || '/') + rest);
  } catch (error) { /* storage blocked: stay on this page */ }
})();
