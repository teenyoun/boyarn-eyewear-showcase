import subprocess, re
def locs(rev):
    try:
        t = subprocess.run(["git","show","%s:sitemap.xml"%rev],capture_output=True,text=True,encoding="utf-8").stdout
    except Exception:
        return set()
    return set(re.findall(r"<loc>(.*?)</loc>", t))
import os
revs = subprocess.run(["git","log","--format=%h %ad --date=short","-12","--","sitemap.xml"],capture_output=True,text=True,encoding="utf-8").stdout.strip().split("\n")
print("最近提交:")
for r in revs[:8]: print("  ", r)
cur = locs("HEAD")
print("\n当前:", len(cur))
for r in revs[1:6]:
    rev = r.split()[0]
    old = locs(rev)
    gone = old - cur
    if gone:
        print("\n%s (%s) 相比当前：多出 %d 条（现已消失 → 会 404）" % (rev, r.split()[1], len(gone)))
        for u in sorted(gone)[:12]: print("   -", u.replace("https://boyarn.com",""))
        if len(gone) > 12: print("   ... 共 %d 条" % len(gone))
    else:
        print("\n%s (%s)：无消失 URL" % (rev, r.split()[1]))
