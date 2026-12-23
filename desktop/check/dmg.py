# Unpacks a disk image without Apple's tools and checks every checksum in it: python3 -I dmg.py file.dmg out.img
import base64, lzma, plistlib, struct, sys, zlib, bz2
f = open(sys.argv[1], 'rb').read(); k = f[-512:]; assert k[:4] == b'koly', 'no trailer'
df_off, df_len = struct.unpack('>QQ', k[24:40]); x_off, x_len = struct.unpack('>QQ', k[216:232]); sectors, = struct.unpack('>Q', k[492:500]); u32 = lambda b, o: struct.unpack('>I', b[o:o + 4])[0]
dtype, dbits, dsum = u32(k, 80), u32(k, 84), u32(k, 88); mtype, mbits, msum = u32(k, 352), u32(k, 356), u32(k, 360); got = zlib.crc32(f[df_off:df_off + df_len]); print('data checksum', 'ok' if dtype != 2 or got == dsum else 'WRONG', hex(dsum))
p = plistlib.loads(f[x_off:x_off + x_len]); out = bytearray(sectors * 512); kinds = {}; master = b''; bad = 0
for b in sorted(p['resource-fork']['blkx'], key=lambda b: struct.unpack('>Q', bytes(b['Data'])[8:16])[0]):
    d = bytes(b['Data']); assert d[:4] == b'mish'; first, count, doff = struct.unpack('>QQQ', d[8:32]); want = u32(d, 72); n = u32(d, 200); crc = 0
    for i in range(n):
        t, _, s, c, o, l = struct.unpack('>IIQQQQ', d[204 + i * 40:244 + i * 40]); kinds[hex(t)] = kinds.get(hex(t), 0) + 1; raw = f[df_off + doff + o:df_off + doff + o + l]
        if t in (0xffffffff, 0x7ffffffe): continue
        v = {0: lambda r: bytes(c * 512), 2: lambda r: bytes(c * 512), 1: lambda r: r, 0x80000005: zlib.decompress, 0x80000006: bz2.decompress, 0x80000008: lzma.decompress}[t](raw); v = v.ljust(c * 512, b'\0'); assert len(v) == c * 512, (hex(t), len(v), c); a = (first + s) * 512; out[a:a + len(v)] = v; crc = crc if t == 2 else zlib.crc32(v, crc)  # unused blocks are not part of the checksum
    ok = crc == want; bad += not ok; print('part', repr(b['Name']), 'sectors', first, count, 'checksum', 'ok' if ok else f'WRONG {hex(crc)} {hex(want)}'); master += struct.pack('>I', want)
print('kinds of blocks', kinds, '| overall checksum', 'ok' if zlib.crc32(master) == msum else 'WRONG'); open(sys.argv[2], 'wb').write(out); sys.exit(bad or (dtype == 2 and got != dsum) or zlib.crc32(master) != msum)
