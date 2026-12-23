# Packs the drawn sizes into icon.icns (Mac), icon.ico (Windows) and disk.tiff (Mac disk window). Called by icon.mjs
import io, os, struct, sys
from PIL import Image
d = sys.argv[1]; read = lambda n: open(os.path.join(d, n), 'rb').read()
# Mac: PNG data under Apple's type names; the two small ones are stored as run-length packed ARGB, the form every macOS version reads
def pack(ch):
    out, i, n = bytearray(), 0, len(ch)
    while i < n:
        r = 1
        while i + r < n and r < 130 and ch[i + r] == ch[i]: r += 1
        if r >= 3: out += bytes([r + 125, ch[i]]); i += r; continue
        j = i
        while j < n and j - i < 128 and not (j + 2 < n and ch[j] == ch[j + 1] == ch[j + 2]): j += 1
        out += bytes([j - i - 1]) + ch[i:j]; i = j
    return bytes(out)
def argb(n):
    r, g, b, a = Image.open(os.path.join(d, n)).convert('RGBA').split(); return b'ARGB' + b''.join(pack(c.tobytes()) for c in (a, r, g, b))
E = [(b'ic04', argb('mac16.png')), (b'ic05', argb('mac32.png'))] + [(t.encode(), read(f'mac{s}.png')) for t, s in (('ic11', 32), ('ic12', 64), ('ic07', 128), ('ic13', 256), ('ic08', 256), ('ic14', 512), ('ic09', 512), ('ic10', 1024))]
body = b''.join(t + struct.pack('>I', len(x) + 8) + x for t, x in E); open(os.path.join(d, 'icon.icns'), 'wb').write(b'icns' + struct.pack('>I', len(body) + 8) + body)
# Windows: plain bitmaps up to 64 and PNG above, as Explorer expects
S = [16, 20, 24, 32, 40, 48, 64, 128, 256]; blobs = []
for s in S:
    im = Image.open(os.path.join(d, f'win{s}.png')).convert('RGBA')
    if s > 64: blobs.append(read(f'win{s}.png')); continue
    px = im.transpose(Image.FLIP_TOP_BOTTOM).tobytes('raw', 'BGRA'); al = im.transpose(Image.FLIP_TOP_BOTTOM).getchannel('A'); row = ((s + 31) // 32) * 4; mask = bytearray(row * s)
    for y in range(s):
        for x in range(s):
            if al.getpixel((x, y)) < 128: mask[y * row + x // 8] |= 128 >> (x % 8)
    blobs.append(struct.pack('<IiiHHIIiiII', 40, s, s * 2, 1, 32, 0, len(px) + len(mask), 0, 0, 0, 0) + px + bytes(mask))
off = 6 + 16 * len(S); head = struct.pack('<HHH', 0, 1, len(S))
for s, x in zip(S, blobs): head += struct.pack('<BBBBHHII', s % 256, s % 256, 0, 0, 1, 32, len(x), off); off += len(x)
open(os.path.join(d, 'icon.ico'), 'wb').write(head + b''.join(blobs))
a, b = (Image.open(os.path.join(d, n)).convert('RGB') for n in ('disk.png', 'disk@2x.png')); a.save(os.path.join(d, 'disk.tiff'), save_all=True, append_images=[b], compression='tiff_lzw', dpi=(72, 72)); im = Image.open(os.path.join(d, 'icon.icns')); im.load(); print('icon.icns', sorted(im.info['sizes']), 'icon.ico', sorted(Image.open(os.path.join(d, 'icon.ico')).info['sizes']))
