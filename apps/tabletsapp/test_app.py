import json, os, re, sys
from playwright.sync_api import sync_playwright

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "public")
T = 1793300000000
docs = {
 ("stoku","config"):{"batch":"Batch 1","kosto":1.94,"total":1080,"target":100},
 ("stoku","banka"):{"banka":"TEB","llogaria":"XK00-0000-0000-0000-0000"},
 ("counters","fatura"):{"nr":3}, ("counters","fatura-2026"):{"nr":5},
 ("produktet","retainer-tablets"):{"emri":"Linea Retainer Tablets","sku":"LRT-30","kategoria":"Kujdes për aparate","pershkrimi":"Tableta eferveshente antibakteriale, 30 copë / kuti","kosto":1.94,"cmimiShumice":4.0,"cmimiPakice":4.5,"tvsh":18,"stokMin":100,"aktiv":True,"krijuar":T},
 ("levizjet","mv-init-batch1"):{"produktId":"retainer-tablets","tipi":"hyrje","sasia":1080,"kosto":1.94,"data":"2026-10-30","shenime":"Batch 1","krijuar":T},
 ("levizjet","mv-s-1"):{"produktId":"retainer-tablets","tipi":"shitje","sasia":-5,"data":"2026-10-30","ref":"s-1","krijuar":T},
 ("levizjet","mv-s-2"):{"produktId":"retainer-tablets","tipi":"shitje","sasia":-5,"data":"2026-11-07","ref":"s-2","krijuar":T},
 ("klientet","k-lipa"):{"emri":"Lipa Pharm","lloji":"barnatore","nui":"800000001","aktiv":True},
 ("klientet","k-vb"):{"emri":"Vigan Begolli B.I.","lloji":"barnatore","nui":"800000002","aktiv":True},
 ("cilesimet","kompania"):{"emri":"Linea G.N. SH.P.K.","adresa":"Bajram Kelmendi, Pejë","nui":"800000003"},
 ("shitjet","s-1"):{"nr":2,"nui":"800000001","data":"2026-10-30","cmimi":3.39,"rabat":0,"sasia":5,"kanali":"barnatore","pagese":"paguar","bleresi":"Lipa Pharm","klientId":"k-lipa","krijuar":T,"cmimiBase":3.39,"items":[{"produktId":"retainer-tablets","emri":"Linea Retainer Tablets","sasia":5,"cmimi":3.39,"rabat":0,"kosto":1.94}]},
 ("shitjet","s-2"):{"nr":3,"nrOrigjinal":"005/2026","nui":"800000002","data":"2026-11-07","cmimi":3.39,"rabat":0,"sasia":5,"kanali":"barnatore","pagese":"paguar","bleresi":"Vigan Begolli B.I.","krijuar":T,"cmimiBase":3.39},
}
PW = "testpw"
def handle(route, req):
    url = req.url
    if "supabase.co/rest/v1/rpc/" in url:
        fn = url.rsplit("/",1)[1]; a = json.loads(req.post_data or "{}")
        if fn == "tablets_check": return route.fulfill(json=a.get("p_pw")==PW)
        if a.get("p_pw") != PW: return route.fulfill(status=400, body='{"message":"unauthorized"}')
        if fn == "tablets_list": return route.fulfill(json=[{"id":i,"data":d} for (c,i),d in docs.items() if c==a["p_coll"]])
        if fn == "tablets_get": return route.fulfill(json=docs.get((a["p_coll"],a["p_id"])))
        if fn == "tablets_next":
            k=("counters",a["p_key"]); docs[k]={"nr":docs.get(k,{"nr":0})["nr"]+1}; return route.fulfill(json=docs[k]["nr"])
        if fn == "tablets_batch":
            for o in a["p_ops"]:
                if o["op"]=="set": docs[(o["coll"],o["id"])]=o["data"]
                else: docs.pop((o["coll"],o["id"]),None)
            return route.fulfill(body="")
        return route.fulfill(body="")
    path = re.sub(r"^https://app\.test", "", url).split("?")[0].split("#")[0]
    if path in ("", "/"): path = "/index.html"
    f = ROOT + path
    if os.path.exists(f):
        ct = "text/html" if f.endswith(".html") else "application/javascript" if f.endswith(".js") else "image/svg+xml" if f.endswith(".svg") else "image/png"
        return route.fulfill(path=f, content_type=ct)
    return route.abort()

errs=[]
with sync_playwright() as p:
    b = p.chromium.launch()
    for name,vp in [("desk",{"width":1440,"height":900}),("phone",{"width":390,"height":844})]:
        ctx = b.new_context(viewport=vp, device_scale_factor=1 if name=="desk" else 2)
        ctx.add_init_script(f"localStorage.setItem('linea_pw','{PW}')")
        pg = ctx.new_page(); pg.route("**/*", handle)
        pg.on("pageerror", lambda e: errs.append(str(e))); pg.on("console", lambda m: m.type=="error" and errs.append(m.text))
        pg.goto("https://app.test/"); pg.wait_for_timeout(700)
        for page in ["dashboard","shitjet","klientet","produktet","stoku","shpenzimet","raportet","cilesimet"]:
            pg.evaluate(f"UI.go('{page}')"); pg.wait_for_timeout(150)
            pg.screenshot(path=f"/tmp/shots-{name}-{page}.png", full_page=True)
        if name=="desk":
            # legacy calc check
            print("legacy:", pg.evaluate("JSON.stringify(saleCalcTest=window.S.shitjet.map(s=>[s.nr, s.items.length]))"))
            # new multi-line sale, partial payment
            pg.evaluate("UI.editProduct()"); pg.fill("#p-emri","Linea Chewies"); pg.fill("#p-kosto","0.5"); pg.fill("#p-sh","2.36"); pg.fill("#p-min","20"); pg.fill("#p-st","200")
            pg.click(".sheet-ft >> text=Ruaj"); pg.wait_for_timeout(300)
            pg.evaluate("UI.newSale()"); pg.fill("#s-k","Ikra Pharm")
            pg.select_option("#l-p-sel0","retainer-tablets"); pg.fill("#l-q0","10")
            pg.click(".sheet-bd >> text=Shto produkt"); pg.select_option("#l-p-sel1", pg.evaluate("S.produktet.find(p=>p.emri==='Linea Chewies').id")); pg.fill("#l-q1","5"); pg.fill("#l-r1","10")
            pg.select_option("#s-pay","pjese"); pg.fill("#s-payamt","20")
            print("sum:", pg.inner_text("#sum").replace("\n"," | "))
            pg.screenshot(path="/tmp/shots-desk-newsale.png")
            pg.click(".sheet-ft >> text=Regjistro shitjen"); pg.wait_for_timeout(400)
            print("title:", pg.inner_text(".sheet-title")); print("detail:", pg.inner_text(".sheet-bd")[:400].replace("\n"," | "))
            pg.screenshot(path="/tmp/shots-desk-detail.png")
            pg.click(".sheet-ft >> text=Regjistro pagesë"); pg.fill("#p-sh","100"); pg.click(".sheet-ft >> text=Ruaj"); pg.wait_for_timeout(200)
            print("overpay toast:", pg.inner_text("#toast"))
            pg.fill("#p-sh","10"); pg.click(".sheet-ft >> text=Ruaj"); pg.wait_for_timeout(400)
            print("after pay:", pg.inner_text(".sum").replace("\n"," | "))
            pg.click(".sheet-ft >> text=Fatura"); pg.wait_for_timeout(300)
            pg.screenshot(path="/tmp/shots-desk-invoice.png")
            pg.evaluate("UI.close()")
            print("stock:", pg.evaluate("S.produktet.map(p=>p.emri+':'+S.levizjet.filter(m=>m.produktId===p.id).reduce((a,m)=>a+m.sasia,0)).join(', ')"))
            print("counter:", docs[("counters","fatura")], "clients:", [d["emri"] for (c,i),d in docs.items() if c=="klientet"])
            # overstock
            pg.evaluate("UI.newSale()"); pg.fill("#s-k","Lipa Pharm"); pg.select_option("#l-p-sel0","retainer-tablets"); pg.fill("#l-q0","5000"); pg.click(".sheet-ft >> text=Regjistro shitjen"); pg.wait_for_timeout(200)
            print("overstock toast:", pg.inner_text("#toast")); pg.evaluate("UI.close()")
            pg.evaluate("UI.stockMove('retainer-tablets','hyrje')"); pg.fill("#m-q","500"); pg.fill("#m-k","1.20"); pg.fill("#m-b","Batch 2"); pg.fill("#m-exp","2027-01-20"); pg.click(".sheet-ft >> text=Ruaj"); pg.wait_for_timeout(300)
            pg.evaluate("UI.stockMove('retainer-tablets','kthim')"); pg.fill("#m-q","2"); pg.click(".sheet-ft >> text=Ruaj"); pg.wait_for_timeout(300)
            pg.evaluate("UI.stockMove('retainer-tablets','demtim')"); pg.fill("#m-q","99999"); pg.click(".sheet-ft >> text=Ruaj"); pg.wait_for_timeout(200); print("neg stock toast:", pg.inner_text("#toast")); pg.evaluate("UI.close()")
            print("stock2:", pg.evaluate("stockTest=S.levizjet.filter(m=>m.produktId==='retainer-tablets').reduce((a,m)=>a+m.sasia,0)"), "cost now:", pg.evaluate("S.produktet.find(p=>p.id==='retainer-tablets').kosto"))
            print("hist cost kept:", pg.evaluate("S.shitjet.map(s=>s.nr+':'+s.items.map(i=>i.kosto).join('/')).join(' ')"))
            print("batches:", pg.evaluate("JSON.stringify(batches().map(b=>[b.batch,b.hyrje,b.mbetur,b.skadon]))"))
            # concurrent invoice numbers
            print("concurrent nrs:", pg.evaluate("Promise.all([1,2,3,4,5].map(()=>api.next('fatura'))).then(a=>a.join(','))"))
            pg.evaluate("UI.go('dashboard')"); pg.wait_for_timeout(150); pg.screenshot(path="/tmp/shots-desk-dashboard2.png", full_page=True)
            pg.evaluate("UI.go('stoku')"); pg.wait_for_timeout(150); pg.screenshot(path="/tmp/shots-desk-stoku2.png", full_page=True)
            pg.evaluate("UI.go('pagesat')"); pg.wait_for_timeout(150); print("pagesat:", pg.inner_text(".page-sub"))
            for r in ["sot","jave","mtd","ytd","all"]:
                pg.evaluate(f"UI.setRange('{r}')"); print(r, pg.evaluate("rangeBounds().join('..')"))
            print("tz today:", pg.evaluate("today()"))
        ctx.close()
    ctx=b.new_context(); ctx.add_init_script("localStorage.setItem('linea_pw','wrong')"); pg=ctx.new_page(); pg.route("**/*", handle); pg.goto("https://app.test/"); pg.wait_for_timeout(1500)
    print("unauth gate visible:", pg.is_visible("#gate"), "data rendered:", pg.inner_text("#main")[:30]!="")
    b.close()
print("ERRORS:", errs)
