// GitHub Pages project sites live below /<repository-name>/, so all
// runtime files must be resolved relative to this script, not the domain root.
async function loadGzip(file) {
  const url = new URL(file, import.meta.url);
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Could not load ${url.pathname}: ${response.status}`);
  if (!('DecompressionStream' in window)) throw new Error('This browser does not support compressed bundle loading.');
  const stream = response.body.pipeThrough(new DecompressionStream('gzip'));
  return new Response(stream).text();
}

// Rewrite local asset references so images also work under a GitHub Pages
// repository path such as /Cricket-Worldle-preview/.
function fixAssetPaths(source) {
  return source
    .replaceAll('"/assets/', '"./assets/')
    .replaceAll("'/assets/", "'./assets/")
    .replaceAll('`/assets/', '`./assets/')
    .replaceAll('url(/assets/', 'url(./assets/')
    .replaceAll('url("/assets/', 'url("./assets/')
    .replaceAll("url('/assets/", "url('./assets/");
}

const [css, source] = await Promise.all([
  loadGzip('./styles.bundle.gz'),
  loadGzip('./app.bundle.gz')
]);

const style = document.createElement('style');
style.textContent = fixAssetPaths(css);
document.head.append(style);

const moduleUrl = URL.createObjectURL(
  new Blob([fixAssetPaths(source)], { type: 'text/javascript' })
);
try {
  await import(moduleUrl);
} finally {
  URL.revokeObjectURL(moduleUrl);
}
