from pathlib import Path
from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_LEFT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import mm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import (
    BaseDocTemplate, PageTemplate, Frame, Paragraph, Spacer, PageBreak, NextPageTemplate,
    Table, TableStyle, KeepTogether, HRFlowable
)
from reportlab.pdfgen import canvas

ROOT = Path(__file__).resolve().parents[1]
PRODUCTS = ROOT / "produkte"
PREVIEWS = ROOT / "vorschau"
PRODUCTS.mkdir(exist_ok=True)
PREVIEWS.mkdir(exist_ok=True)

font_regular = Path("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf")
font_bold = Path("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf")
font_serif = Path("/usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf")
font_serif_bold = Path("/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf")
for p in (font_regular, font_bold, font_serif, font_serif_bold):
    if not p.exists():
        raise FileNotFoundError(f"Unicode-Schrift fehlt: {p}")
pdfmetrics.registerFont(TTFont("DV", str(font_regular)))
pdfmetrics.registerFont(TTFont("DV-Bold", str(font_bold)))
pdfmetrics.registerFont(TTFont("DV-Serif", str(font_serif)))
pdfmetrics.registerFont(TTFont("DV-Serif-Bold", str(font_serif_bold)))

INK = colors.HexColor("#26352D")
GREEN = colors.HexColor("#355B45")
MUTED = colors.HexColor("#657269")
SAGE = colors.HexColor("#E8EEE5")
PALE = colors.HexColor("#F7F8F3")
LINE = colors.HexColor("#DCE4DA")
WHITE = colors.white
W, H = A4

PRODUCTS_DATA = [
    {
        "slug":"geld-im-griff", "file":"geld-im-griff.pdf", "title":"Geld im Griff",
        "kicker":"FINANZEN · DEIN PERSÖNLICHER GELDPLAN",
        "promise":"Mehr Klarheit. Weniger Chaos.",
        "subtitle":"Einfach planen. Den Überblick behalten. Schritt für Schritt vorankommen.",
        "description":"Ein klarer Überblick über Einnahmen, Fixkosten und Ausgaben – damit du weißt, was jeden Monat mit deinem Geld passiert und welche Ziele realistisch sind.",
        "inside":["Monatsbudget mit Einnahmen und Ausgaben","Fixkosten- und Vertragsübersicht","Ausgaben-Check für den Alltag","Sparziel mit konkretem Monatsbetrag","Monatsrückblick und nächster Schritt"],
        "pages":[
            ("01 · DEIN STARTPUNKT","Bevor du planst, schau hin","Was möchtest du mit deinem Geld besser verstehen? Notiere, was gerade gut läuft und was dich beschäftigt.",["Das möchte ich endlich überblicken:","Eine Ausgabe, die ich prüfen möchte:","Ein finanzielles Ziel, das mir wichtig ist:"]),
            ("02 · DEIN MONAT","Das kommt rein. Das geht raus.","Trage realistische Beträge ein. Schätzungen sind für den Anfang völlig in Ordnung.",["Einnahmen","Wohnen und Energie","Verträge und Abos","Essen und Haushalt","Mobilität","Freizeit und Sonstiges"]),
            ("03 · FIXKOSTEN","Was jeden Monat wiederkommt","Prüfe, welche Zahlungen regelmäßig anfallen. So übersiehst du keine stillen Kosten.",["Anbieter / Ausgabe","Betrag pro Monat","Fälligkeit / Notiz"]),
            ("04 · DEIN SPARZIEL","Klein anfangen. Dranbleiben.","Ein gutes Ziel ist konkret und machbar. Wähle einen Betrag, der zu deinem Alltag passt.",["Mein Ziel","Dafür spare ich","Zielbetrag","Monatlicher Betrag","Mein erster Schritt"]),
            ("05 · MONATSCHECK","Was hat funktioniert?","Ein kurzer Rückblick hilft dir, deinen Plan anzupassen – ohne dich für einzelne Ausgaben zu verurteilen.",["Das lief diesen Monat gut:","Das möchte ich nächsten Monat anders machen:","Eine Sache, auf die ich stolz bin:"])
        ]
    },
    {
        "slug":"clever-einkaufen","file":"clever-einkaufen.pdf","title":"Clever einkaufen",
        "kicker":"ESSEN & EINKAUFEN · WENIGER PLANLOSIGKEIT",
        "promise":"Mit Plan einkaufen. Mehr aus dem machen, was da ist.",
        "subtitle":"Mahlzeiten, Vorräte und Einkaufslisten – übersichtlich an einem Ort.",
        "description":"Weniger spontane Extra-Einkäufe und weniger vergessene Zutaten: Plane deine Woche passend zu deinem Alltag und behalte im Blick, was du bereits zu Hause hast.",
        "inside":["Wochenplan für Mahlzeiten","Vorratscheck für Kühlschrank, Tiefkühlfach und Schrank","Sortierte Einkaufsliste","Preis- und Angebotsvergleich","Reste clever weiterverwenden"],
        "pages":[
            ("01 · WOCHENÜBERSICHT","Was passt in deine Woche?","Plane nicht perfekt, sondern passend: Berücksichtige Termine, Zeit und vorhandene Lebensmittel.",["Diese Woche ist viel los am:","Schnelle Mahlzeiten brauche ich an:","Das möchte ich aufbrauchen:"]),
            ("02 · ESSENSPLAN","Einfach wissen, was es gibt","Trage Ideen ein. Wiederholungen sind erlaubt – dein Plan soll dir Arbeit abnehmen.",["Montag","Dienstag","Mittwoch","Donnerstag","Freitag","Samstag","Sonntag"]),
            ("03 · VORRÄTE","Erst schauen, dann kaufen","Prüfe deine Vorräte und notiere, was bald verbraucht werden sollte.",["Kühlschrank","Tiefkühlfach","Vorratsschrank","Bald aufbrauchen"]),
            ("04 · EINKAUFSLISTE","Alles auf einen Blick","Sortiere deine Liste nach Bereichen. So gehst du gezielter durch den Laden.",["Obst und Gemüse","Kühlregal","Trockenwaren","Getränke","Haushalt","Sonstiges"]),
            ("05 · WOCHENRÜCKBLICK","Was hat dir geholfen?","Notiere, was gut funktioniert hat und was du beim nächsten Einkauf vereinfachen möchtest.",["Das wurde wirklich gebraucht:","Das blieb übrig:","Das plane ich nächste Woche anders:"])
        ]
    },
    {
        "slug":"life-reset","file":"life-reset.pdf","title":"The Life Reset",
        "kicker":"GEWOHNHEITEN · EIN NEUER ÜBERBLICK",
        "promise":"Weniger Kopfchaos. Mehr kleine Schritte.",
        "subtitle":"Ein freundlicher Neustart mit Reflexion, Routinen und realistischen Tageszielen.",
        "description":"Du musst nicht dein ganzes Leben an einem Tag umkrempeln. Sortiere Gedanken, finde kleine Stellschrauben und baue Routinen auf, die zu dir passen.",
        "inside":["Gedanken-Reset zum Sortieren","Energie- und Alltagscheck","Kleine Gewohnheiten statt Mammutziele","7-Tage-Routineplan","Wochenreflexion ohne Perfektionsdruck"],
        "pages":[
            ("01 · KOPF FREI","Erst sortieren, dann starten","Schreib auf, was gerade Raum einnimmt. Du musst es nicht sofort lösen.",["Das beschäftigt mich gerade:","Das kann warten:","Dabei wünsche ich mir Unterstützung:"]),
            ("02 · DEIN ALLTAG","Was gibt dir Energie?","Beobachte deinen Alltag ohne Bewertung. Was tut dir gut, was kostet Kraft?",["Das gibt mir Energie:","Das kostet mich Energie:","Mehr davon möchte ich:"]),
            ("03 · KLEINE GEWOHNHEITEN","Mach es leicht genug","Wähle eine kleine Handlung, die du auch an einem vollen Tag schaffen kannst.",["Meine Mini-Gewohnheit:","Wann / wo mache ich sie?","Woran merke ich, dass ich dranbleibe?"]),
            ("04 · 7-TAGE-PLAN","Eine Woche, ein Fokus","Setze pro Tag einen kleinen Fokus. Lass bewusst Platz für Pausen und Ungeplantes.",["Montag","Dienstag","Mittwoch","Donnerstag","Freitag","Samstag","Sonntag"]),
            ("05 · RÜCKBLICK","Fortschritt ist nicht perfekt","Was hat geholfen? Was war zu viel? Passe deinen Plan freundlich an.",["Darauf bin ich stolz:","Das war schwieriger als gedacht:","Mein nächster kleiner Schritt:"])
        ]
    },
    {
        "slug":"zuhause-im-griff","file":"zuhause-im-griff.pdf","title":"Zuhause im Griff",
        "kicker":"ZUHAUSE · KLARE ABLÄUFE STATT DAUERSTRESS",
        "promise":"Ein Zuhause, das sich leichter organisieren lässt.",
        "subtitle":"Haushalt, Routinen und Vorräte mit einfachen Listen planen.",
        "description":"Wenn alles gleichzeitig ansteht, hilft ein übersichtlicher Plan. Teile Aufgaben in kleine Einheiten und verteile sie so, dass sie in deinen Alltag passen.",
        "inside":["Raum-für-Raum-Überblick","Flexible Wochenroutine","Aufgabenliste zum Abhaken","Vorrats- und Nachkaufübersicht","Monatlicher Haushaltscheck"],
        "pages":[
            ("01 · ÜBERBLICK","Was braucht gerade Aufmerksamkeit?","Wähle wenige Bereiche aus. Du musst nicht alles auf einmal erledigen.",["Das stört mich im Moment am meisten:","Ein Bereich, mit dem ich beginne:","Was kann warten?"]),
            ("02 · RAUMPLAN","Ein Raum nach dem anderen","Notiere nur die Aufgaben, die für deinen Raum wirklich sinnvoll sind.",["Küche","Bad","Wohnbereich","Schlafzimmer","Flur / Eingangsbereich","Sonstige Räume"]),
            ("03 · WOCHENROUTINE","Kleine Aufgaben, klare Tage","Verteile Aufgaben auf mehrere Tage. Plane Puffer ein.",["Montag","Dienstag","Mittwoch","Donnerstag","Freitag","Wochenende"]),
            ("04 · VORRÄTE","Was ist da, was fehlt?","Prüfe deine Bestände, bevor du neu einkaufst.",["Lebensmittel","Reinigungsmittel","Bad und Pflege","Sonstiges"]),
            ("05 · DEIN SYSTEM","Was funktioniert für dich?","Ein guter Haushaltsplan ist anpassbar. Behalte, was hilft, und streiche den Rest.",["Diese Routine möchte ich behalten:","Das vereinfache ich:","Wer kann mich unterstützen?"])
        ]
    },
    {
        "slug":"reiseplaner","file":"reiseplaner.pdf","title":"Der Reiseplaner",
        "kicker":"REISEN · VON DER IDEE BIS ZUR RÜCKKEHR",
        "promise":"Weniger vergessen. Mehr Reise im Kopf.",
        "subtitle":"Budget, Buchungen, Packliste und Tagesideen an einem Ort.",
        "description":"Behalte die wichtigen Reisedetails zusammen und starte entspannter: vom ersten Kostenüberblick bis zur letzten Sache auf deiner Packliste.",
        "inside":["Reise-Steckbrief und Kontaktdaten","Budget- und Buchungsübersicht","Packliste nach Kategorien","Tagesplanung mit Freiraum","Checkliste für Abreise und Rückkehr"],
        "pages":[
            ("01 · REISEIDEE","Wohin soll es gehen?","Sammle die wichtigsten Eckdaten, bevor du dich in Details verlierst.",["Reiseziel","Reisedaten","Mitreisende","Anreise","Was ist mir besonders wichtig?"]),
            ("02 · BUDGET","Kosten im Blick behalten","Plane einen Rahmen und notiere bestätigte Kosten getrennt von Schätzungen.",["Anreise","Unterkunft","Verpflegung","Aktivitäten","Puffer","Gesamtbudget"]),
            ("03 · BUCHUNGEN","Alles Wichtige griffbereit","Notiere Buchungsdetails und speichere wichtige Bestätigungen zusätzlich sicher ab.",["Buchung / Anbieter","Datum","Bestätigungsnummer","Kontakt / Notiz"]),
            ("04 · PACKLISTE","Nichts Wichtiges vergessen","Passe die Liste an Wetter, Reiseziel und Länge der Reise an.",["Dokumente","Kleidung","Hygiene","Technik","Medikamente / persönliche Dinge","Sonstiges"]),
            ("05 · TAGESPLAN","Ideen statt Stundenplan","Lass Platz für spontane Entdeckungen und Pausen.",["Tag / Datum","Das möchte ich erleben","Ort / Uhrzeit","Notiz"])
        ]
    },
    {
        "slug":"weniger-ist-mehr","file":"weniger-ist-mehr.pdf","title":"Weniger ist mehr",
        "kicker":"MINIMALISMUS · 30 TAGE MIT MEHR BEWUSSTSEIN",
        "promise":"Mehr Platz für das, was dir wichtig ist.",
        "subtitle":"Eine entspannte 30-Tage-Challenge für bewusste Entscheidungen.",
        "description":"Schritt für Schritt durch Schubladen, Gewohnheiten und Kaufentscheidungen. Ohne radikales Ausmisten und ohne Wettbewerb – du bestimmst das Tempo.",
        "inside":["30 kleine Tagesimpulse","Raum- und Kategoriencheck","Behalten, weitergeben oder entsorgen","Bewusster Einkaufsstopp","Abschlussreflexion und neue Regeln"],
        "pages":[
            ("01 · DEIN WARUM","Wofür möchtest du Platz schaffen?","Minimalismus bedeutet nicht, möglichst wenig zu besitzen. Es geht darum, bewusster zu wählen.",["Mehr Platz für:","Das belastet mich gerade:","Woran merke ich eine Verbesserung?"]),
            ("02 · DEIN START","Eine kleine Ecke reicht","Wähle einen überschaubaren Bereich und stelle einen Timer, wenn dir das hilft.",["Mein erster Bereich:","Was bleibt?","Was darf weiterziehen?"]),
            ("03 · 30-TAGE-CHALLENGE","Jeden Tag ein kleiner Impuls","Hake nur ab, was du wirklich gemacht hast. Pausen sind erlaubt.",["Tag 1–5: Eine Schublade, eine Ablage, eine Tasche, ein Regal, ein digitaler Ordner","Tag 6–10: Kleidung, Bücher, Küche, Bad, Papier","Tag 11–15: Doppelte Dinge, Kabel, Deko, Vorräte, Erinnerungsstücke","Tag 16–20: Apps, Fotos, E-Mails, Abos, Wunschliste","Tag 21–25: Kaufpause, Reparieren, Verschenken, Verkaufen, Spenden","Tag 26–30: Lieblingsplatz, Routinen, Grenzen, Rückblick, Ausblick"]),
            ("04 · BEWUSST ENTSCHEIDEN","Bevor etwas Neues einzieht","Eine kurze Pause vor dem Kauf kann helfen, Bedürfnisse und Impulse zu unterscheiden.",["Was brauche ich wirklich?","Habe ich etwas Ähnliches?","Würde ich es in vier Wochen noch wollen?"]),
            ("05 · ABSCHLUSS","Was soll bleiben?","Halte fest, was sich verändert hat und welche kleine Regel du mitnehmen möchtest.",["Das fühlt sich jetzt leichter an:","Diese Gewohnheit möchte ich behalten:","Mein nächster bewusster Schritt:"])
        ]
    },
    {
        "slug":"5-tage-sparchallenge","file":"5-tage-sparchallenge.pdf","title":"5-Tage-Sparchallenge",
        "kicker":"FINANZEN · FÜNF TAGE, EIN NEUER BLICK",
        "promise":"Finde heraus, wohin dein Geld wirklich geht.",
        "subtitle":"Fünf kurze Aufgaben für mehr Bewusstsein bei deinen Ausgaben.",
        "description":"Eine kompakte Challenge, mit der du Ausgaben beobachtest, Prioritäten sortierst und einen realistischen nächsten Schritt findest – ohne Verzichtsversprechen.",
        "inside":["Tag 1: Ausgaben wahrnehmen","Tag 2: Bedürfnisse und Impulse unterscheiden","Tag 3: Wiederkehrende Kosten prüfen","Tag 4: Ein persönliches Sparziel wählen","Tag 5: Deinen nächsten Schritt festlegen"],
        "pages":[
            ("TAG 1 · HINSCHAUEN","Wofür gibst du Geld aus?","Notiere heute deine Ausgaben – ohne sie zu bewerten.",["Heute habe ich Geld ausgegeben für:","Das war geplant:","Das war spontan:"]),
            ("TAG 2 · SORTIEREN","Was ist dir wirklich wichtig?","Unterscheide notwendige Ausgaben, Dinge mit echtem Mehrwert und spontane Käufe.",["Das brauche ich:","Das tut mir gut:","Darauf könnte ich verzichten:"]),
            ("TAG 3 · PRÜFEN","Die kleinen regelmäßigen Beträge","Schau dir Abos, Gebühren und wiederkehrende Kosten an. Kündige nichts überstürzt.",["Diese regelmäßigen Kosten habe ich:","Das möchte ich genauer prüfen:","Eine Frage, die ich klären muss:"]),
            ("TAG 4 · ZIEL SETZEN","Ein Sparziel, das zu dir passt","Wähle einen Betrag und einen Zeitraum, die realistisch sind.",["Dafür möchte ich sparen:","Mein Zielbetrag:","Ein möglicher monatlicher Betrag:"]),
            ("TAG 5 · WEITERGEHEN","Dein nächster Schritt","Du brauchst keinen perfekten Plan. Entscheide dich für eine Sache, die du wirklich umsetzen kannst.",["Das habe ich gelernt:","Das probiere ich ab morgen:","Wann schaue ich wieder darauf?"])
        ]
    }
]

def draw_cover(c, item):
    c.saveState()
    c.setFillColor(PALE); c.rect(0, 0, W, H, fill=1, stroke=0)
    c.setFillColor(GREEN); c.rect(0, H-18*mm, W, 18*mm, fill=1, stroke=0)
    c.setFillColor(SAGE); c.roundRect(18*mm, 27*mm, W-36*mm, H-64*mm, 5*mm, fill=1, stroke=0)
    c.setFillColor(GREEN); c.setFont("DV-Bold", 9)
    c.drawString(31*mm, H-55*mm, "GELD IM GRIFF  /  WORKBOOKS")
    c.setFillColor(MUTED); c.setFont("DV-Bold", 8)
    c.drawString(31*mm, H-72*mm, item["kicker"])
    c.setFillColor(INK); c.setFont("DV-Serif-Bold", 31 if len(item["title"]) < 20 else 27)
    title = item["title"]
    if len(title) > 24:
        c.setFont("DV-Serif-Bold", 25)
    c.drawString(31*mm, H-111*mm, title)
    c.setFillColor(GREEN); c.setFont("DV-Serif", 16)
    max_width = W-62*mm
    lines = []
    for sentence in item["promise"].split(". "):
        current = ""
        for word in sentence.split():
            candidate = (current + " " + word).strip()
            if pdfmetrics.stringWidth(candidate, "DV-Serif", 16) > max_width and current:
                lines.append(current); current = word
            else:
                current = candidate
        if current: lines.append(current.rstrip("."))
    y = H-130*mm
    for line in lines:
        c.drawString(31*mm, y, line)
        y -= 9*mm
    c.setFillColor(MUTED); c.setFont("DV", 10)
    words = item["subtitle"].split()
    line = ""; yy = y-8*mm
    for word in words:
        test = (line + " " + word).strip()
        if pdfmetrics.stringWidth(test, "DV", 10) > W-62*mm:
            c.drawString(31*mm, yy, line); yy -= 6*mm; line = word
        else: line = test
    if line: c.drawString(31*mm, yy, line)
    c.setStrokeColor(colors.HexColor("#C4D3C0")); c.setLineWidth(1)
    c.line(31*mm, 55*mm, W-31*mm, 55*mm)
    c.setFillColor(GREEN); c.setFont("DV-Bold", 9)
    c.drawString(31*mm, 44*mm, "DEIN PRAKTISCHER PLAN FÜR DEN ALLTAG")
    c.setFillColor(MUTED); c.setFont("DV", 8)
    c.drawRightString(W-31*mm, 44*mm, "GELD IM GRIFF")
    c.restoreState()

def header_footer(c, doc):
    if doc.page == 1: return
    c.saveState()
    c.setStrokeColor(LINE); c.line(20*mm, H-16*mm, W-20*mm, H-16*mm)
    c.setFillColor(MUTED); c.setFont("DV-Bold", 7)
    c.drawString(20*mm, H-12*mm, "GELD IM GRIFF  /  " + doc.title.upper())
    c.setStrokeColor(LINE); c.line(20*mm, 15*mm, W-20*mm, 15*mm)
    c.setFont("DV", 7); c.drawString(20*mm, 10*mm, "Für deine persönliche Planung")
    c.drawRightString(W-20*mm, 10*mm, str(doc.page))
    c.restoreState()

styles = getSampleStyleSheet()
styles.add(ParagraphStyle(name="TitleDE", fontName="DV-Serif-Bold", fontSize=24, leading=29, textColor=INK, spaceAfter=8))
styles.add(ParagraphStyle(name="SubDE", fontName="DV", fontSize=10, leading=15, textColor=MUTED, spaceAfter=10))
styles.add(ParagraphStyle(name="HeadDE", fontName="DV-Bold", fontSize=8, leading=11, textColor=GREEN, spaceBefore=4, spaceAfter=7))
styles.add(ParagraphStyle(name="BodyDE", fontName="DV", fontSize=9, leading=14, textColor=INK, spaceAfter=8))
styles.add(ParagraphStyle(name="SmallDE", fontName="DV", fontSize=8, leading=12, textColor=MUTED))
styles.add(ParagraphStyle(name="CellDE", fontName="DV", fontSize=8, leading=11, textColor=INK))

def section_title(tag, title, intro):
    return [Paragraph(tag, styles["HeadDE"]), Paragraph(title, styles["TitleDE"]), Paragraph(intro, styles["SubDE"]), HRFlowable(width="100%", thickness=1, color=LINE, spaceBefore=2, spaceAfter=12)]

def ruled_table(labels, rows=4, col_widths=None):
    data = [[Paragraph("<b>"+x+"</b>", styles["CellDE"]) for x in labels]]
    for _ in range(rows):
        data.append([" " for _ in labels])
    if col_widths is None:
        col_widths = [(W-42*mm)/len(labels)]*len(labels)
    t = Table(data, colWidths=col_widths, rowHeights=[9*mm]+[13*mm]*rows)
    t.setStyle(TableStyle([
        ("BACKGROUND",(0,0),(-1,0),SAGE),("TEXTCOLOR",(0,0),(-1,0),GREEN),
        ("GRID",(0,0),(-1,-1),0.5,LINE),("VALIGN",(0,0),(-1,-1),"MIDDLE"),
        ("LEFTPADDING",(0,0),(-1,-1),7),("RIGHTPADDING",(0,0),(-1,-1),7),
        ("TOPPADDING",(0,0),(-1,-1),5),("BOTTOMPADDING",(0,0),(-1,-1),5)
    ]))
    return t

def prompt_table(labels):
    data = [[Paragraph("<b>Deine Notizen</b>", styles["CellDE"]), ""]]
    for label in labels:
        data.append([Paragraph(label, styles["CellDE"]), ""])
    t = Table(data, colWidths=[57*mm, W-42*mm-57*mm], rowHeights=[9*mm]+[12*mm]*len(labels))
    t.setStyle(TableStyle([
        ("BACKGROUND",(0,0),(-1,0),SAGE),("GRID",(0,0),(-1,-1),0.5,LINE),
        ("VALIGN",(0,0),(-1,-1),"MIDDLE"),("LEFTPADDING",(0,0),(-1,-1),7),
        ("RIGHTPADDING",(0,0),(-1,-1),7),("TOPPADDING",(0,0),(-1,-1),5),
        ("BOTTOMPADDING",(0,0),(-1,-1),5)
    ]))
    return t

def make_pdf(item):
    path = PRODUCTS / item["file"]
    doc = BaseDocTemplate(str(path), pagesize=A4, rightMargin=21*mm, leftMargin=21*mm, topMargin=24*mm, bottomMargin=22*mm, title=item["title"], author="GELD IM GRIFF")
    frame = Frame(doc.leftMargin, doc.bottomMargin, doc.width, doc.height, id="normal")
    cover_frame = Frame(0, 0, W, H, id="cover")
    doc.addPageTemplates([
        PageTemplate(id="cover", frames=cover_frame, onPage=lambda c, d: draw_cover(c, item)),
        PageTemplate(id="pages", frames=frame, onPage=header_footer)
    ])
    story = [Spacer(1, 1), NextPageTemplate("pages"), PageBreak()]
    story += section_title("DEIN WORKBOOK", "So nutzt du diese Seiten", item["description"])
    story.append(Paragraph("Du kannst die Seiten digital ausfüllen oder ausdrucken. Starte dort, wo es für dich gerade am sinnvollsten ist. Kleine, realistische Schritte sind besser als ein Plan, der dich unter Druck setzt.", styles["BodyDE"]))
    story.append(Paragraph("DAS IST ENTHALTEN", styles["HeadDE"]))
    for point in item["inside"]:
        story.append(Paragraph("•  " + point, styles["BodyDE"]))
    story.append(Spacer(1, 8*mm))
    story.append(Paragraph("Mein persönlicher Fokus für dieses Workbook:", styles["HeadDE"]))
    story.append(ruled_table(["Mein Fokus"], rows=2))
    for tag, title, intro, labels in item["pages"]:
        story.append(PageBreak())
        story += section_title(tag, title, intro)
        if len(labels) >= 6:
            story.append(ruled_table(["Aufgabe / Bereich", "Meine Notizen"], rows=6, col_widths=[65*mm, W-42*mm-65*mm]))
        else:
            story.append(ruled_table(labels[:3] if len(labels)>3 else labels, rows=4))
        story.append(Spacer(1, 9*mm))
        story.append(Paragraph("MEINE NOTIZEN", styles["HeadDE"]))
        story.append(ruled_table(["Gedanken, Ideen und nächste Schritte"], rows=4))
    story.append(PageBreak())
    story += section_title("ZUM ABSCHLUSS", "Dein nächster Schritt", "Nimm aus diesem Workbook nur das mit, was dir wirklich hilft. Du kannst jederzeit zurückkommen und deinen Plan anpassen.")
    story.append(ruled_table(["Das setze ich als Erstes um"], rows=3))
    story.append(Spacer(1, 8*mm))
    story.append(ruled_table(["Wann möchte ich darauf zurückblicken?"], rows=2))
    story.append(Spacer(1, 8*mm))
    story.append(Paragraph("Hinweis: Diese Vorlage dient der allgemeinen Selbstorganisation und Information. Sie ersetzt keine individuelle Finanz-, Rechts-, medizinische oder sonstige Fachberatung.", styles["SmallDE"]))
    doc.build(story)
    preview = PREVIEWS / (item["slug"] + "-cover.pdf")
    c = canvas.Canvas(str(preview), pagesize=A4, pageCompression=1)
    draw_cover(c, item); c.showPage(); c.save()

for product in PRODUCTS_DATA:
    make_pdf(product)
    print(f"Erstellt: {product['file']} und {product['slug']}-cover.pdf")
