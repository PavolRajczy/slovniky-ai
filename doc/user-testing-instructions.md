# Návod na testovanie: Ontologický asistent

Návod je pre vedúceho práce a členov výskumného krúžku. Prejdeš v ňom celú cestu od založenia slovníka v Dataspeceri cez nahratie zákona až po hotové pojmy v slovníku. Najviac nás zaujíma **tvorba slovníka**, teda posudzovanie zmien, ktoré navrhne asistent.

- **Čas:** asi 30–40 minút na test a 5 minút na dotazník.
- **Prečo predvolené nastavenia:** chceme, aby mal každý podobný zážitok a aby sa odpovede v dotazníku dali porovnať. Preto prosím používaj predvolené hodnoty a meň len to, čo návod výslovne dovolí. Voľné skúšanie si nechaj až na koniec (krok 8).
- Rozhranie asistenta je v angličtine. Názvy tlačidiel sú v návode **tučným písmom** presne tak, ako ich uvidíš na obrazovke.

## Pojmy v asistentovi

- **Section (sekcia):** časť domény na mape domény, napr. registrácia vozidiel.
- **Direction (smer):** jeden konkrétny cieľ modelovania v rámci vybranej sekcie.
- **Work item (pracovná položka):** menší krok, na ktorý sa smer rozdelí. Pre každú položku asistent pripraví zmeny.
- **Change (zmena):** jeden návrh asistenta, napr. nová trieda, atribút alebo vzťah. Každú zmenu si ponecháš alebo zamietneš.
- **Main source (hlavný zdroj):** dokument, z ktorého asistent zostaví mapu domény.

---

## Pred začatím

1. Otvor Dataspecer na adrese **`https://ai.preview.dataspecer.com`** (pri lokálnom spustení `http://localhost:3000`). Asistent beží na tej istej adrese pod `/slovniky-ai/`.
2. Použi počítač a aktuálny Chrome, Edge alebo Firefox.
3. Kroky s AI trvajú od pár sekúnd do 1–2 minút. Kým tlačidlo ukazuje *Thinking…*, *Planning…* alebo *Preparing…*, počkaj a stránku neobnovuj.
4. Priebežne si poznač, čo ťa zmiatlo alebo zdržalo. Na to sa pýta dotazník.

---

## Krok 1: Založ slovník v Dataspeceri

1. Na úvodnej stránke Dataspeceru klikni **New dataspec**.
2. Vyber kartu **Vocabulary**.
3. Vyplň formulár:
   - **Name:** `Test – <tvoje meno>`, aby sa projekty jednotlivých ľudí nepomiešali.
   - **Description:** nechaj prázdne.
   - **Base IRI:** nechaj predvolené `https://example.com/vocabulary#`.
   - Tagy nevypĺňaj.
4. Klikni **Create**. Otvorí sa editor s prázdnym slovníkom.

## Krok 2: Otvor asistenta a pridaj zákon

1. V hornej lište editora klikni na tlačidlo **Domain map** so značkou *AI*. Asistent sa otvorí v tej istej karte a sám založí projekt prepojený s tvojím slovníkom. V hlavičke asistenta by mal byť názov tvojho slovníka.
2. V ľavom menu klikni **Project setup**.
3. V časti **Legal documents** klikni na odkaz **Use example (Act 56/2001 - traffic)** a potom na **Add legal document**. Ide o zákon č. 56/2001 Sb. o podmínkach provozu vozidel na pozemních komunikacích.
   - Ak už zákon niekto spracoval pred tebou, je hotový za pár sekúnd. Inak spracovanie trvá niekoľko minút a pod tlačidlom vidíš priebeh.
4. Keď sa zákon objaví v zozname so štítkom `indexed`, automaticky sa stane hlavným zdrojom a zobrazí sa v časti **Main source**. Tlačidlo **Use as main source** slúži len na výber iného dokumentu, teraz ho nepotrebuješ.
5. Ďalšie dokumenty nepridávaj. Časť **Other documents** nechaj prázdnu.
6. Klikni **Continue to domain map**.

## Krok 3: Mapa domény (Domain map)

1. Pole s inštrukciou nechaj prázdne a klikni **Suggest domain map**. Trvá to zhruba minútu.
2. Prečítaj si navrhnuté sekcie v tabuľke **Sections of the domain map**. Nemeň ich, nemaž ich a nepoužívaj **Refine map** ani ručné pridanie sekcie (**Advanced: create a section manually**).
3. Vyber sekciu o **registrácii vozidiel**. Ak taká v mape nie je, vyber prvú sekciu v zozname.
4. Pri vybranej sekcii klikni **Explore next directions**.

## Krok 4: Smery práce (Directions)

1. Pole **What should the assistant focus on?** nechaj prázdne a **Advanced suggestion settings** neotváraj. Asistent tak navrhne tri smery.
2. Klikni **Suggest next directions**.
3. V časti **Possible next directions** klikni pri **prvom** návrhu na **Explore this direction**.

## Krok 5: Rozdeľ smer na pracovné položky (Prepare changes)

1. V časti **Break direction into work items** nechaj inštrukciu prázdnu a klikni **Suggest work items**.
2. Položky sa objavia v stĺpci **To prepare**. Neupravuj ich a nemaž ich.
3. Pri **prvej** položke klikni **Prepare**, nie **Prepare all work items**. Posudzovanie po jednej položke je prehľadnejšie.
4. Keď je položka pripravená, hore na stránke sa objaví hlásenie s tlačidlom **Review now** a položka sa presunie do stĺpca **Ready to review** (na úzkej obrazovke sa stránka k nemu sama posunie). Klikni **Review now** alebo **Review this work item**.
5. Kým sa položka pripravuje, môžeš kliknúť **Prepare** aj pri ďalších položkách. Asistent pripravuje vždy len jednu, ostatné sa zaradia do poradia so stavom *Queued* a spracujú sa postupne.

## Krok 6: Posúď navrhnuté zmeny (Review changes)

Toto je hlavná časť testu. Slovník sa nezmení, kým zmeny nepotvrdíš tlačidlom *Apply*.

1. Pri každej zmene si prečítaj názov, definíciu a odkazy na ustanovenia zákona (rozbaľ **references**).
2. O každej zmene rozhodni zvlášť: **Keep this change** alebo **Reject this change**. Tlačidlo **Accept all** prosím nepoužívaj.
3. **Aspoň jednu zmenu zamietni.** Ak sú všetky dobré, zamietni tú najmenej presvedčivú. Pod zamietnutou zmenou sa hneď otvorí pole na dôvod, žiadne okno sa neotvára. Dôvod je nepovinný, ale pre test ho prosím napíš (napr. „Pojem v zákone nie je“ alebo „Má to byť atribút, nie trieda“). Políčko **Save reason as project guidance for future work** je zaškrtnuté vopred, nechaj ho tak. Dôvod sa uloží ako pravidlo pri potvrdení zmien alebo pri **Regenerate**.
4. Voliteľne môžeš pri zamietnutej zmene kliknúť **Regenerate**. Asistent ju skúsi navrhnúť znova podľa tvojho dôvodu.
5. Panel **Kept changes preview** vpravo ukazuje, čo do slovníka pribudne.
6. Keď už nie je žiadna zmena v stave *Pending*, klikni **Apply N kept changes** a potvrď **Apply changes**. Ponechané zmeny sa zapíšu do slovníka a automaticky sa aktualizuje aj slovník v Dataspeceri a OFN export. Zamietnuté zmeny sa vynechajú.
7. Vrátiš sa na stránku **Prepare changes**. Zelené hlásenie hore ukáže, koľko zmien sa použilo, či sa aktualizoval slovník v Dataspeceri a či sa uložil OFN export. Ak sa Dataspecer aktualizovať nepodarilo, hlásenie je červené a ponúkne **Retry Dataspecer sync**.

## Krok 7: Druhá pracovná položka

1. Na stránke **Prepare changes** klikni pri ďalšej položke v stĺpci **To prepare** na **Prepare** (ak si ju už nezaradil do poradia) a potom na **Review now**.
2. Posúď zmeny rovnako ako v kroku 6 a klikni **Apply N kept changes**.
3. Všímaj si, či asistent pri nových návrhoch zohľadnil tvoj dôvod zamietnutia z kroku 6. Dotazník sa na to pýta.
4. Ak máš čas, pokračuj rovnako s ďalšími položkami. Keď sú všetky v stĺpci **Applied**, asistent ťa sám presmeruje na stránku s výsledkom.

## Krok 8: Pozri výsledok a voľné skúšanie

1. V ľavom menu klikni **Result** (alebo **View result** v zelenom hlásení), ak ťa asistent na výsledok už nepresmeroval sám.
2. Pozri si počty pojmov (Concepts, Classes, Relations, Properties). Na karte **Concepts** si prezri vytvorené pojmy, na kartách **JSON-LD** a **Turtle** celý OFN súbor. Oba formáty si môžeš stiahnuť (**Download .json**, **Download .ttl**).
3. Panel **Dataspecer sync** by mal hlásiť, že slovník v Dataspeceri je aktuálny.
4. Klikni **Open in Dataspecer** (alebo otvor znova Dataspecer na `https://ai.preview.dataspecer.com` a nájdi svoj slovník `Test – <tvoje meno>`). Obnov stránku (F5) a skontroluj, že triedy z asistenta sú v zozname tried v ľavom paneli.
5. Až teraz môžeš skúšať čokoľvek iné. Môžeš si napríklad pozrieť uložené pravidlo v **Guidance**, históriu krokov v **Activity**, vyskúšať **Refine map** alebo požiadať o ďalší smer.

## Krok 9: Dotazník

Vyplň dotazník **hneď po teste**, ešte pred tým, ako o ňom budeme hovoriť. Odkaz na formulár ti pošlem.

Trvá asi 5 minút a je anonymný. Kritické odpovede sú pre nás rovnako užitočné ako pozitívne.

---

## Keď niečo nefunguje

- **„This project has no main source yet“ na mape domény:** vráť sa do **Project setup** a pri zákone klikni **Use as main source** (krok 2.4).
- **Vpravo hore svieti „Backend busy“:** asistent práve pracuje (napr. pripravuje zmeny alebo aktualizuje Dataspecer). Počkaj, kým sa stav vráti na *Backend OK*. Ak svieti **„Backend down“** dlhšie ako minútu, napíš mi.
- **Stratil(a) si svoj projekt:** vpravo hore v zozname projektov vyber ten s názvom `Test – <tvoje meno>`.
- **Červená chybová hláška:** skús akciu ešte raz. Ak sa chyba zopakuje, urob snímku obrazovky s textom chyby a pošli mi ju.
- **Tlačidlo čaká dlhšie ako 3 minúty:** obnov stránku. Výsledok sa na serveri často medzičasom uloží. Ak nie, zopakuj posledný krok.

---

## Pre organizátora testu

- Spusti celú zostavu jedným príkazom `docker compose -f docker-compose.gateway.yml up --build` (pozri [DOCKER.md](../DOCKER.md)). Pri nasadení na doménu nastav v `.env` premennú `PUBLIC_URL`.
- **Pred testom raz spracuj zákon 56/2001 Sb.** (krok 2.3 v ľubovoľnom testovacom projekte). Spracovaný dokument sa ukladá do spoločnej cache, takže potom ho každý účastník pridá za pár sekúnd a nikto nečaká niekoľko minút.
- Všetci účastníci musia testovať s rovnakým modelom (`OPENAI_MODEL` v `.env`). Model počas testovania nemeň.
- Pri inom nasadení nahraď v návode adresu `https://ai.preview.dataspecer.com`. Dotazník vytvor ako Google Form s otázkami z [software-project-user-survey.md](software-project-user-survey.md), so vypnutým zberom e-mailových adries, a odkaz pošli účastníkom.
