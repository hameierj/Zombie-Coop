# Gemini image generation / editing.  usage: gem.py OUT.png "prompt" [ref1.png ref2.png ...]
# The key comes from the environment variable GEMINI_API_KEY (or `Value`, how it was first saved), or from a network
# secret the proxy adds as x-goog-api-key. Never commit a key.
import sys, os, json, base64, urllib.request
MODEL = os.environ.get('GMODEL', 'gemini-2.5-flash-image')
out, prompt, refs = sys.argv[1], sys.argv[2], sys.argv[3:]
parts = [{'inline_data': {'mime_type': 'image/png', 'data': base64.b64encode(open(r, 'rb').read()).decode()}} for r in refs]
parts.append({'text': prompt})
body = {'contents': [{'parts': parts}], 'generationConfig': {'responseModalities': ['IMAGE']}}
if os.environ.get('GSIZE'): body['generationConfig']['imageConfig'] = {'imageSize': os.environ['GSIZE']}   # e.g. 2K or 4K (Pro model)
if os.environ.get('GASPECT'): body['generationConfig'].setdefault('imageConfig', {})['aspectRatio'] = os.environ['GASPECT']   # e.g. 16:9
req = urllib.request.Request(f'https://generativelanguage.googleapis.com/v1beta/models/{MODEL}:generateContent',
  data=json.dumps(body).encode(), headers={'Content-Type': 'application/json'})
key = os.environ.get('GEMINI_API_KEY') or os.environ.get('Value')
if key: req.add_header('x-goog-api-key', key)
try: r = json.load(urllib.request.urlopen(req, timeout=180))
except urllib.error.HTTPError as e: print('HTTP', e.code, e.read().decode()[:600]); sys.exit(1)
for c in r.get('candidates', []):
  for p in c.get('content', {}).get('parts', []):
    d = p.get('inline_data') or p.get('inlineData')
    if d: open(out, 'wb').write(base64.b64decode(d['data'])); print('saved', out, r.get('usageMetadata')); sys.exit(0)
print('no image:', json.dumps(r)[:800]); sys.exit(1)
