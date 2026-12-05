import { fredUrl } from '../engine.js';

export const text = {
  NFCI: {
    kat: 'Finanzbedingungen', timing: 'Eher bestätigend, die Richtung warnt früher',
    was: 'Der National Financial Conditions Index der Chicagoer Fed bündelt über 100 wöchentliche Messgrößen aus Geld-, Anleihe- und Aktienmärkten sowie dem Bankensystem zu einer Zahl. 0 entspricht den durchschnittlichen Bedingungen seit 1971, positive Werte stehen für überdurchschnittlich angespannte, negative für lockere Bedingungen.',
    warum: 'Aktienkurse hängen stark davon ab, wie leicht und günstig sich Unternehmen und Anleger finanzieren können. Verengen sich die Bedingungen, trifft das Gewinne, Bewertungen und Risikobereitschaft gleichermaßen. Der NFCI ist deshalb das Fundament dieser Ampel.',
    lesen: 'Ist der Wert über 0, ist der Stress meist schon da, der Index bestätigt dann eher, als dass er warnt. Früher aussagekräftig ist die Richtung: Ein schneller Anstieg aus tief negativen Werten färbt die Ampel deshalb schon vor der Nulllinie gelb. Die Werte werden nachträglich revidiert.',
  },
  STLFSI4: {
    kat: 'Finanzstress', timing: 'Eher bestätigend',
    was: 'Der Financial Stress Index der St. Louis Fed fasst 18 wöchentliche Reihen zusammen, darunter Zinsen, Zinsspreads und Volatilität. 0 ist der Normalzustand, positive Werte bedeuten überdurchschnittlichen Stress.',
    warum: 'Er misst Ähnliches wie der NFCI, ist aber anders aufgebaut. Zeigen beide Stress, ist das Signal belastbarer. Weichen sie voneinander ab, lohnt ein genauerer Blick auf die Ursache.',
    lesen: 'Der Wert 0 trennt „normal" von „erhöht", deutlich darüber spricht man von klarem Stress. Wie der NFCI läuft er den Märkten eher hinterher, als dass er sie anführt.',
  },
  T10Y3M: {
    kat: 'Konjunktur', timing: 'Früher Regime-Indikator (nur Info)',
    was: 'Der Renditeabstand zwischen zehnjährigen und dreimonatigen US-Staatsanleihen. Normalerweise ist er positiv, weil längere Laufzeiten mehr Zins bringen. Ein negativer Wert heißt „invertierte Zinskurve".',
    warum: 'Die Inversion zeigt, dass kurzfristige Zinsen hoch gehalten werden, oft um die Wirtschaft zu bremsen, während der Markt später sinkende Zinsen erwartet. Historisch ging sie den meisten US-Rezessionen mit mehreren Monaten bis etwa eineinhalb Jahren Vorlauf voraus. Auch die New Yorker Fed nutzt genau diesen Abstand für ihre Rezessionswahrscheinlichkeit.',
    lesen: 'Rot bei Inversion, Gelb im flachen Bereich davor. Das Timing ist unscharf: Aktien liefen nach der Inversion oft noch lange weiter, und kurz vor einer Rezession wird die Kurve meist wieder steiler. Er zählt nicht im Score: Seit 1990 war das Risiko eines Rückgangs von mindestens 10 % in den folgenden 13 Wochen bei invertierter Kurve nicht höher als sonst, und die Inversion lag vor Marktspitzen mal 12, mal rund 150 Wochen zurück (2019 und 2022). Er zeigt ein mittelfristiges Rezessionsrisiko, die Ampel dagegen akute Lagen.',
  },
  BAMLH0A0HYM2: {
    kat: 'Kreditmarkt', timing: 'Früh bis bestätigend',
    was: 'Der Risikoaufschlag (Option-Adjusted Spread), den US-Unternehmen mit schwächerer Bonität gegenüber Staatsanleihen zahlen, in Prozentpunkten.',
    warum: 'Anleihegläubiger bewerten Ausfallrisiken oft nüchterner und früher als Aktienanleger. Weiten sich die Spreads aus, wird Kapital für Unternehmen teurer, und Aktien fallen häufig parallel oder kurz danach. Kredit- und Aktienmarkt sind eng gekoppelt.',
    lesen: 'Je höher, desto größer die Sorge um Ausfälle. Auf FRED ist die Reihe lizenzbedingt nur für wenige Jahre abrufbar, im Backtest fehlt sie deshalb für ältere Zeiträume.',
  },
  VIXCLS: {
    kat: 'Marktstimmung', timing: 'Bestätigend',
    was: 'Der CBOE-Volatilitätsindex misst die Schwankung, die der Optionsmarkt für den S&P 500 in den nächsten 30 Tagen erwartet, das „Angstbarometer".',
    warum: 'Er zeigt direkt, wie nervös der Markt ist, und reagiert sofort. Damit bestätigt er akute Stressphasen schnell.',
    lesen: 'Er ist ein Bestätigungs-, kein Frühwarnsignal: Vor Crashs steht er oft noch niedrig. Deshalb zählt er weniger als der NFCI, der das Fundament der Ampel bildet. Wie lange die Nervosität schon anhält, zeigt der VIX-Dauerstress. Auf der Signal-Seite markiert das Overlay „VIX-Schwelle“ Panikspitzen, die oft nahe am Kurstief lagen.',
  },
  VIX_MA65: {
    kat: 'Marktstimmung', timing: 'Anhaltender Stress, teils früh, oft bestätigend',
    was: 'Der Durchschnitt der täglichen VIX-Schlusskurse über die letzten 65 Handelstage, also rund drei Monate. Er zeigt nicht, wie nervös der Markt heute ist, sondern wie lange die Nervosität schon anhält.',
    warum: 'Ein einzelner VIX-Ausschlag ist oft schnell vorbei. Liegt der Schnitt dagegen über Wochen erhöht, steht der Markt unter Dauerstress, wie 2000 bis 2002 oder 2022. Seit 1990 folgte bei einem Schnitt zwischen 20 und 25 in 30 bis 49 % der Wochen ein Rückgang von mindestens 10 % innerhalb von 26 Wochen, sonst in 19 %. In Wochen, in denen die Ampel ohne diesen Indikator grün war, stieg dieses Risiko von 11 auf 30 %. Besonders tückisch ist die Lage, wenn der aktuelle VIX schon wieder unter 20 liegt, der Schnitt aber noch darüber: Dann sah der Markt erholt aus, war es aber oft nicht.',
    lesen: 'Gelb ab 20, Rot ab 25. Er ergänzt den aktuellen VIX und ersetzt ihn nicht. Ein Schnitt über 30 kam meist erst nach einem Absturz zustande und lag historisch eher nahe am Tief (Ø Ertrag in 26 Wochen danach rund +13 %). Die Karte bleibt dann trotzdem rot, die Ampel ist in solchen Lagen ohnehin meist rot. Der Indikator bestätigt oft und warnt seltener früh: Von zwölf Phasen über 20 seit 1990 begannen nur vier nahe am Markthoch. Die Schwellen sind im Rückblick gewählt, und die Auswertung beruht auf wenigen Phasen.',
  },
  REC_PROB: {
    kat: 'Konjunktur', timing: 'Frühindikator (Umrechnung der Zinskurve)',
    was: 'Die Wahrscheinlichkeit, dass die US-Wirtschaft in den nächsten zwölf Monaten in eine Rezession gerät, wie sie die New Yorker Fed aus dem Abstand zwischen zehnjährigen und dreimonatigen Staatsanleihen berechnet. Es ist ein Probit-Modell mit den Parametern −0,5333 und −0,6330, geschätzt mit Daten von 1959 bis 2009. Die App rechnet es selbst aus dem Zinskurven-Abstand aus: Wahrscheinlichkeit = Φ(−0,5333 − 0,6330 × Spread). Verwendet wird der Spread T10Y3M als Durchschnitt des laufenden Monats bis zum Stichtag. Die New Yorker Fed nutzt vermutlich eine leicht andere Dreimonatsrate, deshalb kann der Wert vom offiziellen um bis zu etwa einen Prozentpunkt abweichen.',
    warum: 'Die Zinskurve ist einer der am besten untersuchten Rezessions-Frühindikatoren. Die Umrechnung in Prozent macht sie leichter lesbar. Neue Information gegenüber der Zinskurven-Karte steckt nicht darin, deshalb ist dieser Indikator nur informativ und zählt nicht zusätzlich im Score.',
    lesen: 'Die Schwellen (Gelb ab 20 %, Rot ab 30 %) sind vorläufige Startwerte. Werte über 30 % gab es vor mehreren Rezessionen, aber auch ohne anschließende Rezession: Mitte 2023 lag der Wert bei rund 70 %, und die Rezession blieb aus. Das Modell erkennt den Beginn einer Rezession besser als die allgemeine Frage, ob sie überhaupt kommt. Der Verlauf beginnt, wie der Zinskurven-Abstand in dieser App, im Jahr 1982.',
  },
  EPU_REL: {
    kat: 'Nachrichtenlage', timing: 'Früh bei politischen Schocks, nur Info',
    was: 'Der Economic Policy Uncertainty Index (Baker, Bloom, Davis) zählt täglich, wie oft große US-Zeitungen Unsicherheit über Wirtschaftspolitik beschreiben. Die Ampel vergleicht den Schnitt der letzten 14 Tage mit dem Median der letzten 26 Wochen: 1,0 ist normal, 2,0 doppelt so viel Unsicherheit wie üblich.',
    warum: 'Schocks wie Zollankündigungen, Kriege oder Haushaltsstreit treffen den Markt oft, bevor Kredit- oder Arbeitsmarktdaten reagieren. Die Zeitungslage zeigt diese Stimmung direkt und ergänzt die Finanzindikatoren um die Nachrichten.',
    lesen: 'Ab 2,0 (Rot) erscheint über den Karten der Hinweis „Bedrohungslage erhöht“, ab 1,5 ist die Karte gelb. Seit 1990 war nach einem Wert ab 2,0 das Risiko eines Rückgangs von mindestens 10 % in 13 Wochen gut doppelt so hoch wie sonst, in Wochen mit grüner Ampel gut viermal so hoch. Die Treffer sind aber selten und es gibt Fehlalarme: Auch Wahlen und Haushaltsstreit lösen aus (etwa November 2024), und von rund 23 Spitzen seit 1990 folgte nur wenigen ein echter Crash (2000/01, 2008, 2025). 2025 stand der Wert Ende Januar schon über 1,8, bei einem VIX von 16 und grüner Ampel. Bei Corona 2020 kam er zu spät (3,1 erst am 20. März, nach −27 %), und für den Rückgang Ende 2018 zeigte er nichts. Die Schwellen sind Startwerte.',
  },
  VIX_TS: {
    kat: 'Marktstimmung', timing: 'Schnell, eher bestätigend (nur Info)',
    was: 'Der VIX misst die erwartete Schwankung für 30 Tage, der VIX3M für drei Monate. Normalerweise ist der VIX niedriger. Steigt das Verhältnis über 1, zahlen Anleger für kurzfristigen Schutz mehr als für langfristigen: Der Markt rechnet mit akuter Panik.',
    warum: 'Die Inversion zeigt echte Angst im Optionsmarkt, nicht nur einen höheren VIX.',
    lesen: 'Ab 1,0 (Rot) liegt eine Inversion vor, ab 0,95 ist die Karte gelb. Seit 2007 war nach einer Inversion das Risiko eines Rückgangs von mindestens 10 % in 13 Wochen rund doppelt so hoch wie sonst, in Wochen mit grüner Ampel aber nur etwa 1,5-mal. Bei Corona stand sie am 31. Januar 2020 knapp über 1 und am 28. Februar bei 1,34 (der Index lag da schon 12 % unter seinem Hoch). Ende 2018 zeigte sie sich am 12. Oktober, bis zum Tief folgten noch 13 %. Die Reihe beginnt im Dezember 2007.',
  },
  ICSA_REL: {
    kat: 'Arbeitsmarkt', timing: 'Frühindikator (wöchentlich)',
    was: 'Die wöchentliche Zahl neuer Anträge auf Arbeitslosenhilfe in den USA. Die Ampel betrachtet den 4-Wochen-Durchschnitt und misst, wie viel Prozent er über seinem Tiefstwert der letzten 26 Wochen liegt. So spielt das absolute Niveau, das mit der Bevölkerung wächst, keine Rolle.',
    warum: 'Entlassungen sind der früheste Moment, in dem sich eine Abkühlung am Arbeitsmarkt zeigt, lange bevor die Arbeitslosenquote steigt. Eine Studie des Gemeinsamen Wirtschaftsausschusses des US-Kongresses von 2008 hält die Erstanträge für den besten Vorlaufindikator am Arbeitsmarkt. Er ergänzt die Finanzindikatoren um den Blick auf die Realwirtschaft.',
    lesen: 'Je weiter der Schnitt über sein Halbjahrestief steigt, desto stärker kühlt der Arbeitsmarkt ab. Einzelne Wochen sind verrauscht (Feiertage, Streiks, Wetter), deshalb zählt der 4-Wochen-Schnitt. Das Fenster von 26 Wochen sorgt dafür, dass Ausreißer wie der Corona-Spike 2020 nach einem halben statt einem ganzen Jahr aus dem Signal laufen. Die Schwellen sind Startwerte und noch nicht kalibriert. Andere Arbeitsmarktreihen wie Sahm-Regel oder Beschäftigungsquote stehen bewusst nicht im Score, weil sie stark überlappen und später reagieren.',
  },
};

export const more = [
  { id: 'ANFCI', name: 'Adjusted NFCI', kat: 'Finanzbedingungen', text: 'Der NFCI, bereinigt um die Konjunkturlage. Er zeigt rein finanzielle Anspannung. Steigt der NFCI, der ANFCI aber nicht, kommt der Stress eher aus der Wirtschaft als aus dem Finanzsystem.' },
  { name: 'NFCI-Teilindizes', kat: 'Finanzbedingungen', text: 'Zerlegen den NFCI in Risiko (Marktrisiko), Kredit und Verschuldung (Leverage). So sieht man, woher die Anspannung kommt.', links: [['NFCIRISK', fredUrl('NFCIRISK')], ['NFCICREDIT', fredUrl('NFCICREDIT')], ['NFCILEVERAGE', fredUrl('NFCILEVERAGE')]] },
  { id: 'T10Y2Y', name: 'Zinskurve 10J − 2J', kat: 'Konjunktur', text: 'Der bekannteste Zinskurven-Abstand. Der Zweijahreszins spiegelt die erwartete Geldpolitik der Fed. Gute Ergänzung zum 10J−3M-Abstand, mit ähnlicher Aussage.' },
  { id: 'BAA10Y', name: 'Baa-Unternehmensanleihen − 10J', kat: 'Kreditmarkt', text: 'Kreditspread für Unternehmen guter Bonität, verfügbar seit 1986. Eine mögliche Langzeit-Alternative zum HY-Spread, der auf FRED nur kurz zurückreicht.' },
  { id: 'DRTSCILM', name: 'Kreditvergabestandards (SLOOS)', kat: 'Konjunktur', text: 'Quartalsumfrage der Fed unter Banken: Welcher Anteil verschärft die Kreditstandards für Firmenkredite? Eine Kreditklemme ging Rezessionen oft voraus. Die Daten kommen aber nur quartalsweise und mit Verzögerung.' },
  { id: 'SAHMREALTIME', name: 'Sahm-Regel', kat: 'Arbeitsmarkt', text: 'Steigt die Arbeitslosenquote im 3-Monats-Schnitt um mindestens 0,5 Prozentpunkte über ihr Tief der letzten zwölf Monate, deutet das auf eine Rezession hin. Historisch zuverlässig, aber eher spät. Nicht im Score, weil sie stark mit den Erstanträgen überlappt.' },
  { name: 'Beschäftigungsquote', kat: 'Arbeitsmarkt', text: 'Anteil der Erwerbstätigen an der Bevölkerung. Eher nachlaufend, und das Niveau sinkt durch die Alterung strukturell. Aussagekräftiger ist die Variante für 25- bis 54-Jährige.', links: [['EMRATIO', fredUrl('EMRATIO')], ['25–54 Jahre', fredUrl('LNS12300060')]] },
  { id: 'PERMIT', name: 'Baugenehmigungen', kat: 'Konjunktur', text: 'Der Wohnungsbau ist stark zinsabhängig und dreht in der Regel früh. Ein anhaltender Rückgang gilt als klassisches Vorlaufsignal der Konjunktur.' },
  { id: 'UMCSENT', name: 'Verbrauchervertrauen (Michigan)', kat: 'Stimmung', text: 'Umfrage unter US-Haushalten. Der Konsum trägt den größten Teil der US-Wirtschaft, der Index taugt aber nur begrenzt fürs Timing.' },
  { id: 'RECPROUSM156N', name: 'Rezessionswahrscheinlichkeit (geglättet)', kat: 'Konjunktur', text: 'Modellbasierte Wahrscheinlichkeit, dass sich die US-Wirtschaft aktuell in einer Rezession befindet. Bestätigt eher, mit einigen Monaten Verzögerung.' },
  { name: 'Shiller-KGV (CAPE)', kat: 'Bewertung', text: 'Nicht bei FRED. Zeigt, wie teuer der Markt gemessen an den Gewinnen ist. Hohe Bewertung erhöht die Fallhöhe, sagt aber wenig über den Zeitpunkt.', links: [['multpl.com', 'https://www.multpl.com/shiller-pe']] },
];
