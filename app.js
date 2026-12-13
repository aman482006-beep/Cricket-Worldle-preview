async function loadGzip(path) {
  const response = await fetch(path);
  if (!response.ok) throw new Error(`Could not load ${path}: ${response.status}`);
  if (!('DecompressionStream' in window)) throw new Error('This browser does not support compressed bundle loading.');
  const stream = response.body.pipeThrough(new DecompressionStream('gzip'));
  return new Response(stream).text();
}
const [css, source] = await Promise.all([loadGzip('/styles.bundle.gz'), loadGzip('/app.bundle.gz')]);
const style = document.createElement('style');
style.textContent = css;
document.head.append(style);
const moduleUrl = URL.createObjectURL(new Blob([source], {type:'text/javascript'}));
try { await import(moduleUrl); } finally { URL.revokeObjectURL(moduleUrl); }
