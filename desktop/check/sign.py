# Checks a Mac app's signature without Apple's tools, for each processor in every program file: python3 -I sign.py Skybound.app
import hashlib, os, plistlib, re, struct, sys
top = os.path.abspath(sys.argv[1]); bad = []; seen = 0; sha = lambda b: hashlib.sha256(b).digest(); read = lambda p: open(p, 'rb').read()
CPU = {0x01000007: 'x86_64', 0x0100000c: 'arm64'}
def slices(b):
    if struct.unpack('>I', b[:4])[0] == 0xcafebabe: return [(CPU.get(c, hex(c)), b[o:o + n]) for c, _, o, n, _ in (struct.unpack('>IIIII', b[8 + i * 20:28 + i * 20]) for i in range(struct.unpack('>I', b[4:8])[0]))]
    return [(CPU.get(struct.unpack('<I', b[4:8])[0]), b)]
def code(b): # signature of one slice
    n, = struct.unpack('<I', b[16:20]); o = 32
    for _ in range(n):
        c, l = struct.unpack('<II', b[o:o + 8])
        if c == 0x1d: s, z = struct.unpack('<II', b[o + 8:o + 16]); return b[s:s + z], s
        o += l
    return None, 0
def check(prog, info=None, res=None): # returns the cdhash of each processor
    global seen; out = {}
    for arch, b in slices(read(prog)):
        name = f'{os.path.relpath(prog, top)} [{arch}]'; s, off = code(b)
        if not s: bad.append(name + ': not signed'); continue
        m, _, n = struct.unpack('>III', s[:12]); assert m == 0xfade0cc0; blobs = {}
        for i in range(n): t, o = struct.unpack('>II', s[12 + i * 8:20 + i * 8]); blobs[t] = s[o:o + struct.unpack('>I', s[o + 4:o + 8])[0]]
        cd = blobs[0]; _, ln, ver, flags, ho, io, ns, nc, lim, hs, ht, pf, ps = struct.unpack('>IIIIIIIIIBBBB', cd[:40]); assert ht == 2 and hs == 32, 'sha256 expected'
        if not flags & 2: bad.append(name + ': flags ' + hex(flags))
        if lim != off: bad.append(f'{name}: covers {lim} of {off} bytes')
        pg = 1 << ps; wrong = sum(cd[ho + i * 32:ho + i * 32 + 32] != sha(b[i * pg:min(lim, i * pg + pg)]) for i in range(nc)); 
        if wrong or nc != -(-lim // pg): bad.append(f'{name}: {wrong} of {nc} pages differ')
        slot = lambda k: cd[ho - k * 32:ho - k * 32 + 32] if k <= ns else None; zero = bytes(32)
        for k, v, w in ((1, info, 'Info.plist'), (3, res, 'CodeResources'), (2, blobs.get(2), 'requirements'), (5, blobs.get(5), 'entitlements'), (7, blobs.get(7), 'DER entitlements')):
            h = slot(k)
            if v is None: 
                if h not in (None, zero): bad.append(f'{name}: {w} sealed but missing')
            elif h != sha(v): bad.append(f'{name}: {w} not sealed')
        out[arch] = sha(cd)[:20]; seen += 1; ident = cd[io:cd.index(b'\0', io)].decode(); IDS[os.path.relpath(prog, top)] = (ident, hex(flags), hex(ver))
    return out
IDS = {}
def bundle(root):
    fw = root.endswith('.framework'); base = os.path.join(root, 'Versions', 'A') if fw else os.path.join(root, 'Contents'); inf = os.path.join(base, 'Resources' if fw else '', 'Info.plist'); info = read(inf); p = plistlib.loads(info); prog = os.path.join(base, '' if fw else 'MacOS', p['CFBundleExecutable']); crp = os.path.join(base, '_CodeSignature', 'CodeResources'); cr = read(crp); q = plistlib.loads(cr); f2 = q['files2']; rel = os.path.relpath
    rules = [(re.compile(k), v if isinstance(v, dict) else {}) for k, v in q['rules2'].items()]; have = set(); nested = {}
    for d, ds, fs in os.walk(base):
        for x in list(ds):
            a = os.path.join(d, x)
            if x.endswith(('.app', '.framework')) and not os.path.islink(a): nested[rel(a, base)] = bundle(a); ds.remove(x)
            elif os.path.islink(a): fs.append(x)
        for x in fs:
            a = os.path.join(d, x); r = rel(a, base)
            if a in (prog, crp): continue
            m = max((v for k, v in rules if k.search(r)), key=lambda v: v.get('weight', 1), default=None)
            if m is None or m.get('omit'): continue
            have.add(r); e = f2.get(r)
            if e is None: bad.append(f'{rel(a, top)}: not listed'); continue
            if os.path.islink(a):
                if e.get('symlink') != os.readlink(a): bad.append(f'{rel(a, top)}: link differs')
            elif m.get('nested') or 'cdhash' in e: nested[r] = check(a)
            else:
                v = read(a)
                if e.get('hash2') != sha(v): bad.append(f'{rel(a, top)}: content differs')
                if v[:4] in (b'\xcf\xfa\xed\xfe', b'\xca\xfe\xba\xbe'): check(a) # a library is loaded only if it is signed itself
    for r, h in nested.items():
        e = f2.get(r); have.add(r)
        if e is None: bad.append(f'{rel(os.path.join(base, r), top)}: nested code not listed'); continue
        if e.get('cdhash') not in h.values(): bad.append(f'{r}: cdhash differs')
        lack = [a for a, v in h.items() if v.hex() not in e.get('requirement', '').lower()]
        if lack: bad.append(f'{r}: requirement lacks {lack}: {e.get("requirement")}')
    for r in f2:
        if r not in have and not f2[r].get('optional'): bad.append(f'{rel(os.path.join(base, r), top)}: listed but missing')
    return check(prog, info, cr)
h = bundle(top); print(f'{seen} signatures checked (both processors),', len(bad), 'problem(s); cdhash', {k: v.hex() for k, v in h.items()})
for k, v in IDS.items(): print('  ', k, *v)
for x in bad[:20]: print('PROBLEM', x)
sys.exit(bool(bad))
