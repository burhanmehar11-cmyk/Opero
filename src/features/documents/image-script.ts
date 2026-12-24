/**
 * Script run inside the document WebView to turn the rendered document into a PNG.
 * The document HTML is self-contained (inline styles, data: images, system fonts), so the
 * page can be drawn through an SVG <foreignObject> onto a canvas without any library.
 * Posts {ok:true, data:<base64 png>, width, height} or {ok:false, error}.
 */
export function documentImageScript(opts: { widthCss: number; scale: number; maxHeightCss?: number }): string {
  return `(function () {
  var post = function (m) { window.ReactNativeWebView.postMessage(JSON.stringify(m)); };
  try {
    var W = ${Math.round(opts.widthCss)}, S = ${opts.scale}, MAXH = ${Math.round(opts.maxHeightCss ?? 12000)};
    document.documentElement.style.width = W + 'px';
    document.body.style.width = W + 'px';
    document.body.style.margin = '0';
    document.body.style.padding = '40px 44px';
    document.body.style.boxSizing = 'border-box';
    document.body.style.background = '#ffffff';
    var H = Math.min(MAXH, Math.ceil(Math.max(document.body.scrollHeight, document.documentElement.scrollHeight)));
    var xml = new XMLSerializer().serializeToString(document.documentElement);
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + W + '" height="' + H + '"><foreignObject x="0" y="0" width="100%" height="100%">' + xml + '</foreignObject></svg>';
    var img = new Image();
    img.onload = function () {
      try {
        var c = document.createElement('canvas');
        c.width = Math.round(W * S); c.height = Math.round(H * S);
        var ctx = c.getContext('2d');
        ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, c.width, c.height);
        ctx.scale(S, S);
        ctx.drawImage(img, 0, 0);
        var url = c.toDataURL('image/png');
        post({ ok: true, data: url.slice(url.indexOf(',') + 1), width: c.width, height: c.height });
      } catch (e) { post({ ok: false, error: String(e && e.message || e) }); }
    };
    img.onerror = function () { post({ ok: false, error: 'render' }); };
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  } catch (e) { post({ ok: false, error: String(e && e.message || e) }); }
})(); true;`;
}
