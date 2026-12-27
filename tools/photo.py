# Poly Haven(CC0) 사진 재질을 받아 게임용으로 가공한다: python3 tools/photo.py <작업 폴더>
import json, os, subprocess, sys
from concurrent.futures import ThreadPoolExecutor as Pool
import numpy as np
from PIL import Image
W = sys.argv[1]; O = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'src/tex/'); os.makedirs(W, exist_ok=True)
def get(u, o):
    if not os.path.exists(o): subprocess.run(['curl', '-sf', '-m', '50', '-A', 'texture-fetch/1.0', '-o', o, u], check=True)
    return o
def files(n): return json.load(open(get('https://api.polyhaven.com/files/' + n, f'{W}/{n}.json')))
def tex(n, k):
    d = files(n)[k]['1k']; e = 'jpg' if 'jpg' in d else 'png'; return Image.open(get(d[e]['url'], f'{W}/{n}_{k}.{e}')).convert('RGB')
def mtex(n, end):
    d = {**files(n)['blend']['1k']['blend']['include'], **files(n)['gltf']['1k']['gltf']['include']}; k = next(k for k in d if k.endswith(end)); return Image.open(get(d[k]['url'], f'{W}/{os.path.basename(k)}'))
f = lambda im, s=512: np.asarray(im.resize((s, s), Image.LANCZOS)).astype(float) / 255
def save(a, n, q=82): Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype('u1')).save(O + n + '.jpg', quality=q, optimize=True)
def sat(c, k): g = c.mean(-1, keepdims=True); return g + (c - g) * k
def level(c, mean):  # 밝기를 맞추고 큰 얼룩을 줄여 반복이 덜 보이게 한다
    im = Image.fromarray((np.tile(c, (3, 3, 1)) * 255).astype('u1')).resize((48, 48), Image.BOX).resize((1536, 1536), Image.BICUBIC); lo = np.asarray(im).astype(float)[512:1024, 512:1024] / 255; g = lo.mean(-1, keepdims=True); c = c * (.35 + .65 * g.mean() / np.maximum(g, .03)); return c * mean / c.mean()
#        이름, 원본, 채도, 평균 밝기, 요철 세기
GROUND = [('litter', 'forest_leaves_03', .85, .30, 1), ('dirt', 'forest_ground_04', .95, .42, 1), ('rock', 'rock_face_03', .42, .47, 1), ('sand', 'sand_01', .8, .66, 1), ('snow', 'snow_02', .5, .90, 1), ('grass', 'forrest_ground_01', .9, .40, 1)]
def ground(a):
    n, src, s, m, k = a; c = level(sat(f(tex(src, 'Diffuse')), s), m)
    if n == 'snow': c = .9 + (c - c.mean()) * .35 + np.array([-.012, 0, .02])
    nn = f(tex(src, 'nor_dx')); h = f(tex(src, 'Displacement'))[..., 0]; lo, hi = np.percentile(h, [2, 98]); h = np.clip((h - lo) / max(hi - lo, .01), 0, 1)
    if n == 'snow': nn[..., :2] = .5 + (nn[..., :2] - .5) * 1.6
    if n == 'sand':  # 바람이 만든 잔물결
        S = 512; r = np.random.default_rng(4); fx = np.fft.fftfreq(S) * S; F = np.hypot(*np.meshgrid(fx, fx)); w = np.fft.ifft2(np.fft.fft2(r.normal(size=(S, S))) * np.where((F >= 1) & (F <= 5), 1, 0)).real; w /= np.abs(w).max(); rp = np.sin((np.mgrid[0:S, 0:S][0] / S * 11 + w * .55) * 6.2832); rp = .5 + .5 * rp; nn[..., 1] -= (np.roll(rp, -1, 0) - np.roll(rp, 1, 0)) * 1.0; nn[..., 0] -= (np.roll(rp, -1, 1) - np.roll(rp, 1, 1)) * 1.0; h = h * .45 + rp * .55; c = c * (.92 + .16 * rp[..., None])
    save(c, 'g_' + n); save(np.dstack([nn[..., 0], nn[..., 1], h]), 'g_' + n + '_n', 78); return n
def bark(a):
    n, src, m = a; im = tex(src, 'Diffuse'); w, h = im.size; im = im.crop((0, 0, min(w, h // 2), h)) if n != 'barkP' else im; c = np.asarray(im.resize((256, 512), Image.LANCZOS)).astype(float) / 255; save(sat(c, .75) * m / c.mean(), 'g_' + n, 80); return n
def cut(im, al, box, size, rot=0):  # 배경을 뺀 잎 한 장
    a = np.asarray(al.convert('L')).copy(); m = np.zeros_like(a); x0, y0, x1, y1 = [int(v * 1024 / 270) for v in box]; m[y0:y1, x0:x1] = a[y0:y1, x0:x1]; r = im.convert('RGB').copy(); r.putalpha(Image.fromarray(m)); r = r.crop((x0, y0, x1, y1)); r = r.rotate(rot, expand=True) if rot else r; r = r.crop(r.getchannel('A').point(lambda v: 255 if v > 60 else 0).getbbox()); k = min(size[0] / r.width, size[1] / r.height); r = r.resize((max(1, int(r.width * k)), max(1, int(r.height * k))), Image.LANCZOS); o = Image.new('RGBA', size); o.paste(r, ((size[0] - r.width) // 2, size[1] - r.height)); return o
def leaves():
    S = Image.new('RGBA', (1024, 512)); d, a = mtex('island_tree_01', 'leaves_diff_1k.jpg'), mtex('island_tree_01', 'leaves_alpha_1k.png')
    for i, b in enumerate([(5, 3, 45, 112), (46, 3, 96, 112), (98, 3, 137, 112), (140, 3, 182, 112), (186, 3, 228, 112), (5, 155, 52, 268), (60, 155, 100, 268), (114, 155, 158, 268)]): S.paste(cut(d, a, b, (112, 250)), (i * 128 + 8, 2))
    d, a = mtex('fern_02', 'diff_1k.jpg'), mtex('fern_02', 'alpha_1k.png')
    for i, b in enumerate([(22, 28, 68, 258), (86, 5, 130, 208), (138, 138, 172, 262), (192, 28, 236, 224)]): S.paste(cut(d, a, b, (112, 250)), (i * 128 + 8, 258))
    d, a = mtex('fir_tree_01', 'twig_diff_1k.jpg'), mtex('fir_tree_01', 'twig_alpha_1k.png')
    for i, b in enumerate([(84, 108, 171, 214), (171, 122, 258, 230)]): S.paste(cut(d, a, b, (248, 250)), (512 + i * 256 + 4, 258))
    S.save(O + 'g_leaves.webp', quality=86, alpha_quality=90, method=6); return 'leaves'
with Pool(6) as p: print(list(p.map(ground, GROUND)), list(p.map(bark, [('barkA', 'bark_brown_02', .36), ('barkB', 'pine_bark', .34), ('barkP', 'palm_tree_bark', .5)])), leaves())
