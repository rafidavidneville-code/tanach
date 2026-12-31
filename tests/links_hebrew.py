import sys
from playwright.sync_api import sync_playwright
U=sys.argv[1] if len(sys.argv)>1 else 'http://localhost:8765/'
# (text, what should be linked, "" for nothing of the Gemara)
C=[('הלכנו ביום שבת לא. היה שם איש','b-shabbat 31 a'),('איתא בשבת לא. שגר אחד','b-shabbat 31 a'),('שבת לא א','b-shabbat 31 a'),('ברכות לב.','b-berakhot 32 a'),('סוטה לז.','b-sotah 37 a'),('בשבת לא הלך',''),('ביום שבת לא, אבל',''),('הלכות שבת לא.',''),('ערב שבת לא.',''),('נדרים כה.','b-nedarim 25 a'),('ברכות ה׳. על כולם',''),('ברכות ה׳: על כולם',''),('יש ארבע ברכות ד׳. ועוד',''),('בראש השנה ב׳. אומרים',''),('בראש השנה ב׳ אומרים',''),('שמירת שבת ב: בבית',None),
 ('הלכות שבת ב:ג',''),('הלכות ברכות ו. ח',''),('רמב״ם הלכות שבועות ה, ב',''),('הל׳ מגילה ב, א',''),('משנה ברורה',''),('ירושלמי ברכות ב, ג','b-yerushalmi-berakhot 13 b'),('ירושלמי מגילה ו:',''),('תוספתא ברכות ד, ב',''),('ויקרא ה, ב',''),('ערב שבת ג: שעות',''),('מוצאי שבת ב.',''),('ליל שבת ו:',''),('פרשת סוטה ה:',''),
 ('תענית ב׳ ניסן',''),('סוכה ב׳ ימים',''),('נדרים ב, א','b-nedarim 2 a'),('חולין ה, ב','b-chullin 5 b'),('חגיגה ג:','b-chagigah 3 b'),('סנהדרין ח.','b-sanhedrin 8 a'),('בבא קמא ב.','b-bava-kamma 2 a'),('ב״ק ב:','b-bava-kamma 2 b'),('ב״מ ג.','b-bava-metzia 3 a'),('ב״ב י:','b-bava-batra 10 b'),('ר״ה ז:','b-rosh-hashanah 7 b'),('קידושין ל:','b-kiddushin 30 b'),('קידושין 30b','b-kiddushin 30 b'),('סנהדרין 37a','b-sanhedrin 37 a'),('ב״מ 59b','b-bava-metzia 59 b'),('ב״ק 92a','b-bava-kamma 92 a'),('שבת 31a','b-shabbat 31 a'),('ראש השנה 16b','b-rosh-hashanah 16 b'),
 ('שבת 7:2',None),('שבת 39',''),('שבת 39 מלאכות',''),('ברכות 18',''),('מגילה 5 פעמים',''),('ברכות 100',''),('תמיד 6 בערב',''),('ביצה 2b','b-beitzah 2 b'),('מכות 40',''),('מכות 39 ועוד',''),('נדה ל:','b-niddah 30 b'),('עירובין יג:','b-eruvin 13 b'),('יומא פו.','b-yoma 86 a'),('עבודה זרה ג:','b-avodah-zarah 3 b'),('ע״ז ג:','b-avodah-zarah 3 b'),('ע״ז ה.','b-avodah-zarah 5 a'),
 ('מגילה ו: והיה','b-megillah 6 b'),('במגילה ו: אומר','b-megillah 6 b'),('כתוב במגילה ו, ב שהיה','b-megillah 6 b'),('פסחים ו, א','b-pesachim 6 a'),('יבמות ו ב','b-yevamot 6 b'),('גיטין ז, א ועוד','b-gittin 7 a'),('נדרים ג בנים',''),('שבת ג באב',''),('שבת ו באייר',''),('ברכות ג אבות',''),('שבועות ו בסיון',''),('שבועות ו׳ בסיון',''),('סוכות ג, א',''),('הוריות ג, ב','b-horayot 3 b'),('בראשית מט:כב',None),('Rashi \u2067מגילה\u2069 6b s.v.','b-megillah 6 b'),('In \u2067ברכות\u2069 5a it says','b-berakhot 5 a'),('\u2067שבת\u2069 10 people came',''),('on \u2067שבת\u2069 7 people came',''),('on \u2067שבת\u2069 2 a man came',None)]
bad=0
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_context(service_workers='block',viewport={'width':1180,'height':820}).new_page(); pg.goto(U+'#dvar-new'); pg.wait_for_timeout(2500)
    for t,w in C:
        for lead in ('','Here is something that he said. '):
            tt=lead+t
            r=pg.evaluate('''async t=>{const D=window.__tanachDebug;const s=await D.findSources(t,{});const l=(s.src||s||[]);return (Array.isArray(l)?l:[]).filter(x=>x.k==="o"||x.k==="p").map(x=>[x.k,x.sf,x.daf,x.am,x.s,x.c,x.v,"["+t.slice(x.a,x.b)+"]"].filter(y=>y!=null).join(" "))}''',tt)
            g=[x for x in r if x.startswith('o b-')]
            good=(w is None) or (w=='' and not g) or (w and any(w in x for x in g)); bad+=not good
            if not good or w is None: print('OK ' if good else 'BAD',repr(tt),'→',r)
    b.close()
print('bad',bad,'of',len(C)*2)
