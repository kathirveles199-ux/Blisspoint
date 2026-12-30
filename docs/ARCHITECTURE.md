# Website architecture

Plain HTML, CSS and JavaScript, published by GitHub Pages from `main`. There is no build step on the server and no framework.

## Files

| Path | Purpose |
| --- | --- |
| `index.html` | Homepage. |
| `about.html`, `group-tours.html`, `destinations.html`, `packages.html`, `experiences.html`, `contact.html` | Core pages. |
| `college-tours.html` | College tours and industrial visits, with its own enquiry form. |
| `destinations/*.html` | Vagamon, Munnar, Kodaikanal, Ooty, Kanyakumari, Wayanad, Alleppey, Mysore, Kanthalloor, Coorg, Yercaud, Valparai, Kolli Hills, Chikkamagaluru, Gokarna, Dandeli, Murudeshwar, Udupi, Bangalore, Varkala and Kochi. All are long guides. Vagamon's address is `vagamon-kerala-history-nature-travel-guide.html`. `destinations/vagamon.html` is its old address and sends visitors to it. Keep it. |
| `packages/*.html` | The three written packages, at their original addresses. |
| `trips/*.html` | One page for each trip Blisspoint has run, listed on `experiences.html#trips`. See [Trip pages](#trip-pages). |
| `package-details.html` | Shows any package published from admin, by `?slug=`. |
| `vagamon.html`, `vagamon-varkala.html`, `munnar-kochi-wonderla.html`, `blisspoint_holidays_homepage.html` | Old duplicate addresses. Each sends visitors to the main page and names it as canonical. Keep them. |
| `404.html` | Shown by GitHub Pages for any address that does not exist. Its links start at `/`. |
| `sitemap.xml`, `robots.txt` | Search engine files. |
| `assets/css/site.css` | Design system: colours, type, spacing, header, footer, forms and page sections. |
| `assets/js/site.js` | Menu, WhatsApp forms, enquiry links that fill in the form, and published packages. |
| `assets/images/` | WebP photos named `<place>-<subject>-<width>.webp`, plus the logo and share image. |
| `assets/fonts/` | DM Serif Display and Manrope with their open licences. |
| `tools/partials/` | The one copy of the shared head block, header and footer that you edit. |
| `tools/sync_partials.py` | Copies the header and footer into every page that has the markers. |
| `admin.html` | Package manager. Not part of the redesign. |
| `crm.html` | Private enquiry list for the team. See [CRM.md](CRM.md). |

## Page addresses

Visitors never see `.html`. The file `about.html` opens at `/about`, `destinations/munnar.html` at `/destinations/munnar`, and the homepage at `/`. GitHub Pages does this by itself, and `/packages` works next to the `packages/` folder. Do not add a slash at the end: `/packages/` is a 404.

- Keep the files named `.html`, and never delete or rename a published one. Old links and Google results still open `/about.html`. A small script in `tools/partials/head.html` then shows the short address, and the canonical link tells Google which one to list.
- Write new links, canonical addresses and sitemap lines without `.html`. If you forget, `tools/sync_partials.py` takes it out of the pages and `sitemap.xml`. It does not change `site.js`.
- A server on your own computer, such as `python3 -m http.server`, does not open `/about`. Use `npx serve` instead.
- A new host must open `/about` directly, and must not send `/about` to `/about.html`. Pull request 7 (Cloudflare) was written before this change and does the opposite, so change its `html_handling` and `_redirects` before using it.

## Page openings and click effects

- Each page opens in its own way: the Destinations page rises as a ridge, Packages arrives as three days, Experiences opens like a lens. The name is `data-opening` on `<html>`. Set it in `OPENINGS` in `tools/sync_partials.py` and draw it in "Page openings" in `site.css`.
- They use the browser's own cross-page view transitions, so links stay normal links and nothing waits for an animation. Browsers without that feature play the same opening on `<main>`, chosen by the small script in `tools/partials/head.html`.
- From a photo card to a destination or package page, the photo grows into the new page.
- `site.js` adds `pressed` to a clicked item. Its effect is in "Click effects" in `site.css`.
- Keep openings short (`--open-time`) and use only `clip-path`, `transform` and `opacity`. The first version took 0.65s with masks and filters, and visitors felt the site was slow, because browsers ignore clicks on a page while it opens.
- The script in `head.html` ends the opening as soon as someone clicks or scrolls, and passes that click on.
- In Chrome and Edge, a page is prepared while the pointer rests on its link (`speculationrules` in `head.html`), so it opens almost at once.
- None of this runs for visitors who ask their device for reduced motion.

## Changing the header or footer

1. Edit `tools/partials/header.html` or `tools/partials/footer.html`.
2. Run `python3 tools/sync_partials.py` from the repository root.
3. Commit the partial and the updated pages together.

Run the script after changing `site.css` or `site.js` too. It adds a version to their addresses (`site.css?v=...`), so returning visitors get the new files at once.

In the partials, `{{root}}` becomes the path back to the root folder, `{{home}}` the homepage address, and `{{contact}}` the enquiry form. The script also marks the current page in the menu.

## Packages

Three packages are written into the homepage and `packages.html` so that visitors and search engines always see them. `site.js` then reads published packages from Supabase and lists any others under "More packages", linked to `package-details.html?slug=...`. A package counts as already shown if its slug or title matches a `data-package` value or its heading. If the database is unavailable, the three written packages stay.

A price or brochure link saved in admin for one of the three also appears on its own page. Its itinerary and inclusions are written in the HTML, so change those in `packages/<slug>.html`. When you add another hand-written package page, add its slug to `OWN_PAGE` in `site.js`.

`site.js` uses the publishable Supabase key. Never add a secret or service-role key to this repository.

## Destination guides

The long guides use the styles under "Destination guides" in `site.css`, and two live parts from `site.js`:

- `data-seasons` with `data-months` on each season marks the one we are in now.
- `data-published-packages data-about="Vagamon"` lists packages published in admin whose title or destination names the place. It stays hidden when there are none. Packages already linked on the page with `data-package` are not repeated.

Each guide has an itinerary and a Google map. The itinerary repeats the matching page in `packages/`, so change both together. Label any other day as a sample. The map is a plain Google embed without a key. It loads only when a visitor scrolls near it, so it does not slow the page.

Munnar facts come from Kerala Tourism ([place and history](https://www.keralatourism.org/munnar/), [Eravikulam](https://www.keralatourism.org/munnar/eravikulam-national-park.php), [distances and hours](https://keralatourism.org/ebrochures/munnar-mesmerisingly-yours/59/2)), [Munnar Grama Panchayat](https://munnarpanchayat.lsgkerala.gov.in/en/node/20), [Incredible India](https://www.incredibleindia.gov.in/en/kerala/munnar/csi-church), and Wikipedia for the [railway](https://en.wikipedia.org/wiki/Kundala_Valley_Railway), [Mount Carmel](https://en.wikipedia.org/wiki/Mount_Carmel_Church,_Munnar) and [monthly weather averages](https://en.wikipedia.org/wiki/Munnar). The 1880 tea date is from [Teabox](https://www.teabox.com/blogs/tea-101/history-of-munnar-tea). Road distances are from Savaari and Rome2Rio.

Kodaikanal facts come from [Tamil Nadu Tourism](https://tamilnadutourism.tn.gov.in/destinations/kodaikanal), [Kodaikanal Municipality](https://www.tnurbantree.tn.gov.in/kodaikanal/places-of-interest/), the [Indian Institute of Astrophysics](https://www.iiap.res.in/centers/kso/astronomy-museum) and Wikipedia for [history, distances and monthly weather averages](https://en.wikipedia.org/wiki/Kodaikanal). The 2018 kurinji bloom is from [Onmanorama](https://onmanorama.com/travel/travel-news/2018/07/31/neelakurinji-blooms-kodaikanal-hills.html). Road distances are from Savaari and Trawell. The bus length limit, e-pass and online tickets are new rules that change often: check them every few months.

The Ooty guide also covers Coonoor, in its own section (`ooty.html#coonoor`). Coonoor facts come from the district’s pages on [Sim’s Park](https://nilgiris.nic.in/?p=22938) and [Dolphin’s Nose](https://nilgiris.nic.in/tourist-place/dolphins-nose-coonoor/) and from [Wikipedia](https://en.wikipedia.org/wiki/Coonoor). The guide’s “Bus routes now” note describes December 2026. Check it again when the Mettupalayam road reopens fully.

Ooty facts come from the [Nilgiris district](https://nilgiris.nic.in/?p=22791), [Udhagamandalam Municipality](https://www.tnurbantree.tn.gov.in/uthagamandalam/places-of-interest/), [Tamil Nadu Tourism](https://tamilnadutourism.tn.gov.in/destinations/the-nilgiris-district) and Wikipedia for [history and monthly weather averages](https://en.wikipedia.org/wiki/Ooty), the [railway](https://en.wikipedia.org/wiki/Nilgiri_Mountain_Railway), the [Todas](https://en.wikipedia.org/wiki/Toda_people) and [Coonoor](https://en.wikipedia.org/wiki/Coonoor). Sources give different years for the Botanical Garden, so the page says the 1840s. The "Bus routes now" note describes December 2026 after the October landslides: update it when the Coonoor road fully reopens. The extra trains end on 1 March 2027.

Kanyakumari facts come from [Kanniyakumari district](https://kanniyakumari.nic.in/?p=48509) and its pages on the [glass bridge](https://kanniyakumari.nic.in/glass-bridge/) and the [palace](https://kanniyakumari.nic.in/tourist-place/padmanabapuram-palace/), [Nagercoil Corporation](https://www.tnurbantree.tn.gov.in/nagercoil/places-of-interest/), [Vivekananda Kendra](https://vrmvk.org/vivekananda-rock-memorial) and Wikipedia for the [town and monthly weather averages](https://en.wikipedia.org/wiki/Kanyakumari), [Suchindram](https://en.wikipedia.org/wiki/Thanumalayan_Temple) and [Vattakottai](https://en.wikipedia.org/wiki/Vattakottai_Fort). Sources disagree on the height of the Suchindram Hanuman and on ferry prices, so the page gives neither.

Wayanad facts come from [Kerala Tourism](https://www.keralatourism.org/faq/how-far-wayanad-from-kozhikode-and-what-are-the-attractions), Onmanorama on the [Edakkal rules](https://www.onmanorama.com/travel/kerala/2026/01/03/daily-limit-kerala-edakkal-caves-rules.html) and the [ghat road](https://www.onmanorama.com/news/kerala/2026/12/26/thamarassery-ghat-road-traffic-disrupts-wayanad-tourism.html), and Wikipedia for the [district](https://en.wikipedia.org/wiki/Wayanad_district), [Kalpetta and its monthly weather averages](https://en.wikipedia.org/wiki/Kalpetta), [Edakkal](https://en.wikipedia.org/wiki/Edakkal_caves), [Banasura Sagar](https://en.wikipedia.org/wiki/Banasura_Sagar_Dam), the [Pazhassi Raja](https://en.wikipedia.org/wiki/Pazhassi_Raja), [Thirunelli](https://en.wikipedia.org/wiki/Thirunelli_Temple) and the [Jain temple](https://en.wikipedia.org/wiki/Sultan_Bathery_Jain_Temple). Daily limits at Chembra, Soochipara, Kuruva and Muthanga change often and sources disagree, so the page gives no numbers for them.

Alleppey facts come from [Alappuzha district](https://alappuzha.nic.in/?p=2809), [Incredible India](https://www.incredibleindia.gov.in/en/kerala/alappuzha/krishnapuram-palace), Onmanorama on the [houseboat waste order](https://www.onmanorama.com/news/kerala/2026/04/21/houseboat-waste-inspections-lake.html), the [lighthouse ticket page](https://discoveralleppey.com/alappuzha-lighthouse-tickets/) and Wikipedia for the [town and monthly weather averages](https://en.wikipedia.org/wiki/Alappuzha), [Kuttanad](https://en.wikipedia.org/wiki/Kuttanad), [Vembanad](https://en.wikipedia.org/wiki/Vembanad), the [Nehru Trophy](https://en.wikipedia.org/wiki/Nehru_Trophy_Boat_Race), the [lighthouse](https://en.wikipedia.org/wiki/Alappuzha_Lighthouse) and [Ambalappuzha](https://en.wikipedia.org/wiki/Ambalappuzha_Sree_Krishna_Swamy_Temple).

Mysore facts come from InMysore for the [palace](https://www.inmysore.com/tourist-attractions/mysore-tourist-places/mysore-palace), [zoo](https://www.inmysore.com/tourist-attractions/mysore-tourist-places/mysore-zoo) and [Brindavan Gardens](https://www.inmysore.com/brindavan-gardens), [Trawell](https://www.trawell.in/karnataka/mysore/how-to-reach) for distances, [Thalavadi](https://thalavadi.com/infrastructure) for the Dhimbam ghat hours, [Star of Mysore](https://starofmysore.com/holiday-crowds-throng-mysuru/) on the holiday crowds and Wikipedia for the [city and monthly weather averages](https://en.wikipedia.org/wiki/Mysore), the [palace](https://en.wikipedia.org/wiki/Mysore_Palace), [Dasara](https://en.wikipedia.org/wiki/Mysore_Dasara), [Chamundi Hills](https://en.wikipedia.org/wiki/Chamundi_Hills), [Srirangapatna](https://en.wikipedia.org/wiki/Srirangapatna) and [Brindavan Gardens](https://en.wikipedia.org/wiki/Brindavan_Gardens).

The Kanthalloor guide also covers Marayoor, in its own section (`kanthalloor.html#marayoor`). Facts come from Kerala Tourism on [Kanthalloor](https://www.keralatourism.org/kerala-article/2022/kanthalloor-idukki/1223), [Marayoor](https://www.keralatourism.org/munnar/marayoor-munnar-kerala.php) and [Thoovanam](https://keralatourism.org/kerala-article/2021/thoovanam-waterfalls/1095), [Incredible India](https://www.incredibleindia.gov.in/en/rural-tourism/kanthalloor), [The South First](https://thesouthfirst.com/kerala/welcome-to-little-known-kanthalloor-in-kerala-which-won-union-government-golden-award-for-best-rural-tourism-project/) on the award, [a study of Anjunad](https://www.gisjournal.us.edu.pl/index.php/gis-odyssey-journal/article/view/195), Onmanorama on [strawberries](https://www.onmanorama.com/travel/kerala/2026/12/06/strawberry-farming-kanthalloor-munnar.html), [apples](https://onmanorama.com/travel/kerala/2021/08/11/pluck-apples-kanthalloor-kerala-travel-tourism-agriculture.html), the [blocked road](https://www.onmanorama.com/news/kerala/2026/12/24/marayoor-udumalpet-highway-traffic-standstill.html) and [elephants](https://www.onmanorama.com/news/kerala/2026/03/26/padayappa-elephant-marayur-safety.html), FreshPlaza on [plums](https://freshplaza.com/asia/article/9634822/plum-harvest-thrives-in-kanthalloor-india), [Climate-Data](https://es.climate-data.org/asia/india/kerala/kanthalloor-795679/) for temperatures (its rainfall figures do not fit a rain shadow, so they are not used), [Mandakashayam](https://mandakashayam.com/kanthalloor-tourist-places/) and [Hireacamp](https://www.hireacamp.com/places/kanthalloor-keralam) for local stops and road distances, Trawell on [Chinnar](https://www.trawell.in/kerala/marayoor/chinnar-wildlife-sanctuary) and the [sandalwood forest](https://trawell.in/kerala/marayoor/sandalwood-forest), and Wikipedia ([Kanthalloor](https://en.wikipedia.org/wiki/Kanthalloor), [Marayoor](https://en.wikipedia.org/wiki/Marayur)).

Coorg facts come from Karnataka Tourism on the [Golden Temple](https://www.karnatakatourism.org/tour-item/golden-temple/), [Incredible India](https://incredibleindia.gov.in/en/karnataka/mysuru/namdroling-monastery), Travelsa for [distances and hours](https://travelsa.ai/destinations/coorg/things-to-do/coorg-tourist-places-distance), [Trawell](https://www.trawell.in/karnataka/coorg/how-to-reach), Explore Karnataka on the [Dubare rules](https://explorekarnataka.in/dubare-elephant-camp-guide/), The Kodagu Express on the [December 2026 closures](https://www.kodaguexpress.com/article/kodagu-madikeri-raja-seat-closed-till-december-10-mandalpatt), [Thalavadi](https://thalavadi.com/infrastructure) for the Dhimbam ghat hours, The News Minute on [Tula Sankramana](https://www.thenewsminute.com/karnataka/tulasankramana-how-kodavas-karnataka-celebrate-annual-festival-135474), Deccan Herald on [Puthari](https://www.deccanherald.com/india/karnataka/puthari-kodagus-harvest-festival-920820.html) and Wikipedia for [Kodagu](https://en.wikipedia.org/wiki/Kodagu_district), [Madikeri and its monthly weather averages](https://en.wikipedia.org/wiki/Madikeri), the [fort](https://en.wikipedia.org/wiki/Madikeri_Fort) and [Namdroling](https://en.wikipedia.org/wiki/Namdroling_Monastery). The Dubare rules and closures describe 2026: recheck them now and then.

Yercaud facts come from [Salem district](https://salem.nic.in/yercaud-tourist-places-salem/), [Tamil Nadu Tourism](https://www.tamilnadutourism.tn.gov.in/destinations/yercaud), [The News Minute](https://www.thenewsminute.com/tamil-nadu/trekking-trails-scenic-views-visit-yercaud-be-close-nature-147498), [Trawell](https://www.trawell.in/tamilnadu/yercaud/how-to-reach) for distances, [The Yercaud](https://www.theyercaud.com/travel-routes) for the roads up, [Spirit of Chennai](https://spiritofchennai.com/yercaud-from-chennai-salem-trains-ghat-road/) on the ghat and e-pass, The Hindu on [vehicle checks](https://www.pressreader.com/india/the-hindu-erode-9WW6/20240506/281556590908689), Cover365 on the [plastic ban](https://cover365.in/yercaud-nam-uyirkadu-plastic-drive-120-spots/), [Wikivoyage](https://en.wikivoyage.org/wiki/Yercaud) and Wikipedia for [Yercaud and its monthly weather averages](https://en.wikipedia.org/wiki/Yercaud), the [Shevaroy Hills](https://en.wikipedia.org/wiki/Shevaroy_Hills) and [M. D. Cockburn](https://en.wikipedia.org/wiki/M._D._Cockburn).

Valparai facts come from [Valparai Municipality](https://www.tnurbantree.tn.gov.in/valparai/places-of-interest/), Valparai.com for [distances](https://valparai.com/?p=1093) and [history](https://valparai.com/?p=1135), [Hillgrove Estates](https://hillgroveestates.com/e-pass), [Wondrr](https://wondrr.in/blog/valparai-trip-guide-the-40-hairpin-bends-aliyar-to-valparai--hrpkfh) and [Haila Kochi](https://www.hailakochi.com/articles/kochi-to-valparai-athirappilly-malakkappara-route-guide) on the e-pass and check posts (they disagree on hours), [South China Morning Post](https://scmp.com/lifestyle/travel-leisure/article/3200109/rainforest-restoration-creates-wildlife-corridors-and-preserves-habitats-southern-india-its-never) and [Roundglass Sustain](https://roundglasssustain.com/conservation/lion-tailed-macaques-canopy-bridges) on the rainforest and macaques, Trawell for [roads](https://www.trawell.in/tamilnadu/valparai/how-to-reach) and [Nallamudi](https://trawell.in/tamilnadu/valparai/nallamudi-viewpoint), [Wikivoyage](https://en.wikivoyage.org/wiki/Valparai) and [Wikipedia](https://en.wikipedia.org/wiki/Valparai) for the town and monthly weather averages. Recheck the e-pass rules now and then.

Kolli Hills facts come from [Namakkal district](https://namakkal.nic.in/tourist-place/kolli-hills/), [Tamil Nadu Tourism](https://www.tamilnadutourism.tn.gov.in/destinations/kolli-hills), Wikipedia for [the hills](https://en.wikipedia.org/wiki/Kolli_Hills) and [the temple](https://en.wikipedia.org/wiki/Arapaleeswarar_Temple,_Kolli_Hills), [Middle Chola Temples](https://www.wisdomlib.org/hinduism/book/middle-chola-temples/d/doc211938.html) and [Wandering Heritager](https://wanderingheritager.blogspot.com/2023/06/sri-arappaleeswarar-temple-kollimalai.html) on inscriptions, Daily Thanthi on the 2026 falls [closure](https://www.dailythanthi.com/news/tamilnadu/kolli-hills-agaya-gangai-waterfalls-temporarily-closed-tourists-disappointed) and [reopening](https://www.dailythanthi.com/news/tamilnadu/permission-granted-to-bathe-at-the-akaya-gangai-waterfalls-in-kolli-hills-tourists-delighted), [Exoticamp](https://www.exoticamp.com/blogs/kolli-hills-travel-guide-tamil-nadu) and [Hidden Routes](https://hiddenroutes.in/waterfalls/agaya-gangai) on last entry (they disagree), [Mandakashayam](https://mandakashayam.com/kollimalai-a-complete-travel-guide-to-kolli-hills/), [MS Lotus Resorts](https://mslotusresorts.com/how-to-reach-kolli-hills-travel-guide.php) and [Distance Between](https://distancebetween2.com/madurai/kolli_hills) on roads and distances. Wikipedia's rainfall figure looked wrong and was not used.

Chikkamagaluru facts come from [Karnataka Tourism](https://www.karnatakatourism.org/tour-item/chikkamagaluru/), [Daijiworld](https://daijiworld.com/news/newsDisplay?newsID=1290782), [Explore Karnataka](https://explorekarnataka.in/mullayanagiri-guide/) and [Local Taxi](https://localtaxi.in/permits/mullayanagiri-vehicle-pass/) on the hill pass and the ban on buses, [The Hans India](https://www.thehansindia.com/news/cities/bengaluru/chikkamagaluru-imposes-restrictions-ahead-of-datta-jayanti-celebrations-1027749) on the 2025 festival closure, [The Serai](https://www.theserai.in/chikmagalur-resort/blogs/tourist-attractions-in-chikmagalur.html) and Trawell ([museum](https://trawell.in/karnataka/chikmagalur/coffee-museum), [Belur](https://www.trawell.in/karnataka/belur)) on places, [Wanderlog](https://wanderlog.com/drive/between/787/615/chikmagalur-to-madurai-drive) and [Clear Car Rental](https://www.clearcarrental.com/coimbatore-to-chikmagalur-distance) on distances, and Wikipedia for [the town and weather](https://en.wikipedia.org/wiki/Chikmagalur), [Mullayanagiri](https://en.wikipedia.org/wiki/Mullayanagiri), [Baba Budangiri](https://en.wikipedia.org/wiki/Baba_Budan_giri), [coffee](https://en.wikipedia.org/wiki/Coffee_production_in_India) and [Belur](https://en.wikipedia.org/wiki/Chennakeshava_Temple,_Belur). Recheck the hill pass rules now and then.

Gokarna facts come from Karnataka Tourism for [the town](https://karnatakatourism.org/destinations/gokarna) and [the temple](https://karnatakatourism.org/attractions/mahabaleshwar-temple-gokarna), [Coastal Trails](https://coastaltrails.in/gokarna/beaches/) and [Suzu Travels](https://suzutravels.com/places-to-visit-in-gokarna/) on the beaches (sources disagree on lifeguards), [Asianet Newsable](https://newsable.asianetnews.com/karnataka-news/uttara-kannada-bans-water-sports-adventure-activities-monsoon-season-articleshow-2zxiurg) on the 2026 monsoon ban, [The New Indian Express](https://www.magzter.com/stories/newspaper/The-New-Indian-Express-Hubballi/AFTER-MURDESHWAR-CLOSURE-TOURISTS-FLOCK-TO-OTHER-BEACHES) on rescues, [MakeMyTrip](https://makemytrip.com/routeplanner/madurai-gokarna.html) and [Clear Car Rental](https://www.clearcarrental.com/coimbatore-to-gokarna-distance) on distances, and Wikipedia for [Gokarna](https://en.wikipedia.org/wiki/Gokarna,_Karnataka), [Mirjan Fort](https://en.wikipedia.org/wiki/Mirjan_Fort) and [Yana](https://en.wikipedia.org/wiki/Yana,_India).

Dandeli facts come from Dandeli Hub ([rafting](https://dandelihub.com/dandeli-river-rafting/), [safari](https://dandelihub.com/dandeli-jungle-safari/)), [Dandeli.org](https://www.dandeli.org/dandeli-river-rafting-status.php), [Hidden Routes](https://hiddenroutes.in/guide/dandeli), [Hotel Dandeli](https://hoteldandeli.com/major-tourist-attraction-in-dandeli/), [Asianet Newsable](https://newsable.asianetnews.com/karnataka-news/uttara-kannada-bans-water-sports-adventure-activities-monsoon-season-articleshow-2zxiurg), Rome2Rio ([Coimbatore](https://www.rome2rio.com/s/Coimbatore/Dandeli), [Madurai](https://www.rome2rio.com/Bus/Madurai/Dandeli)) and Wikipedia ([the town](https://en.wikipedia.org/wiki/Dandeli), [the reserve](https://en.wikipedia.org/wiki/Kali_Tiger_Reserve)). The rafting status in the guide is dated 30 December 2026; refresh it now and then.

Murudeshwar facts come from murudeshwar.co.in ([temple](https://murudeshwar.co.in/blog/murudeshwar-temple-history-and-significance), [water sports](https://murudeshwar.co.in/blog/murudeshwar-water-sports-activities)), [Sahil Online](https://mail.sahilonline.org/murdeshwar-beach-to-reopen-soon-with-enhanced-safety-measures-following-tragic-drowning-incident), [Asianet Newsable](https://newsable.asianetnews.com/karnataka-news/uttara-kannada-bans-water-sports-adventure-activities-monsoon-season-articleshow-2zxiurg), Rome2Rio ([Coimbatore](https://www.rome2rio.com/s/Coimbatore/Murudeshwar), [Madurai](https://www.rome2rio.com/s/Madurai/Murdeshwar)) and [Wikipedia](https://en.wikipedia.org/wiki/Murdeshwar). The gopura lift hours are not confirmed.

Udupi facts come from [Temple Timings](https://templetimings.in/udupi-sri-krishna-matha-timings-kanakana-kindi-guide-2026/), [Explore Udupi](https://exploreudupi.com/beaches/st-marys-islands/), Udupi Tourism ([Kaup](https://udupitourism.com/explore/beach/kaup-beach), [Hasta Shilpa](https://udupitourism.com/explore/heritage/hasta-shilpa-heritage-village-manipal)), [Directorate General of Lighthouses](https://www.dgll.nic.in/DGLL-light-house-location/about-goa/kaup-lighthouse), [Karnataka Tourism](https://karnatakatourism.org/en/attractions/malpe-beach/), [MakeMyTrip](https://makemytrip.com/routeplanner/madurai-udupi.html) and Wikipedia ([the town](https://en.wikipedia.org/wiki/Udupi), [the temple](https://en.wikipedia.org/wiki/Udupi_Sri_Krishna_Matha), [Paryaya](https://en.wikipedia.org/wiki/Paryaya), [the islands](https://en.wikipedia.org/wiki/St._Mary%27s_Islands)). The temple dress code dates from January 2026.

Bangalore facts come from Karnataka Tourism ([museum](https://karnatakatourism.org/en/attractions/visvesvaraya-industrial-and-technological-museum/)), [KSTDC](https://kstdc.co/activities/guided-tours-vidhana-soudha/), GoPlanReady ([Bannerghatta](https://goplanready.com/bannerghatta-biological-park-ticket-price/), [Nandi Hills](https://goplanready.com/nandi-hills-entry-fee/)), [Place Timing](https://placetiming.com/lalbagh-botanical-garden-timings/), [Asianet Newsable](https://newsable.asianetnews.com/karnataka-news/bengaluru-traffic-alert-new-private-bus-restrictions-could-keep-roads-clear-during-peak-hours-articleshow-3rh2zpc), [Tejas Travels](https://www.tejastravels.com/blogs/travel-guides/bangalore-to-madurai-travel-booking), [zingbus](https://www.zingbus.com/distance/distance-from-coimbatore-to-bangalore), [RailYatri](https://www.railyatri.in/trains/route-20671-madurai-bengaluru-cantt-vande-bharat-express) and Wikipedia ([the city](https://en.wikipedia.org/wiki/Bengaluru), [Lalbagh](https://en.wikipedia.org/wiki/Lal_Bagh), [Cubbon Park](https://en.wikipedia.org/wiki/Cubbon_Park), [Vidhana Soudha](https://en.wikipedia.org/wiki/Vidhana_Soudha), [the palace](https://en.wikipedia.org/wiki/Bengaluru_Palace), [the Coimbatore train](https://en.wikipedia.org/wiki/Coimbatore%E2%80%93Bengaluru_Cantonment_Vande_Bharat_Express)). The private bus proposal dates from September 2026; recheck it.

Kochi guide facts come from [Kerala Tourism](https://www.keralatourism.org/destination/mattancherry-palace-kochi/178/), [TravelTriangle](https://traveltriangle.com/kerala-tourism/kochi/places-to-visit/mattancherry-palace/timings), Cats of Kochi ([synagogue](https://catsofkochi.com/the-paradesi-synagogue-450-years-of-spice-prayer-and-hand-painted-tiles-in-mattancherry/), [Water Metro](https://catsofkochi.com/water-metro/)), [Live Kerala](https://livekerala.com/blog/fort-kochi-new-year-2027-cochin-carnival-pappanji/), [Rome2Rio](https://www.rome2rio.com/s/Coimbatore/Kochi), [Wanderlog](https://www.wanderlog.com/drive/between/615/68/madurai-to-kochi-cochin-drive), [RailYatri](https://www.railyatri.in/ernakulam-jn-to-madurai-jn-trains) and Wikipedia ([the city](https://en.wikipedia.org/wiki/Kochi), [Fort Kochi](https://en.wikipedia.org/wiki/Fort_Kochi)).

Varkala guide facts come from Kerala Tourism ([Varkala](https://www.keralatourism.org/kerala-article/2013/varkala-budget-travel-destination/472), [Anjengo Fort](https://www.keralatourism.org/destination/anjengo-fort/358/)), [Onmanorama](https://www.onmanorama.com/news/kerala/2026/12/25/kerala-tourist-hubs-festive-rush-infrastructure.html), [Lux India Tours](https://luxindiatours.com/blog/varkala-cliff-visitor-guide-papanasam-beach-janardhana-temple), Rome2Rio ([Coimbatore](https://www.rome2rio.com/s/Coimbatore/Varkala), [Madurai](https://www.rome2rio.com/s/Varkala/Meenakshi-Temple)) and Wikipedia ([the town](https://en.wikipedia.org/wiki/Varkala), [the temple](https://en.wikipedia.org/wiki/Janardanaswamy_Temple)).

Vagamon facts come from Kerala Tourism ([place](https://www.keralatourism.org/destination/vagamon-idukki/324/), [history](https://www.keralatourism.org/periyar/history-vagamon.php), [Murugan hill](https://www.keralatourism.org/destination/muruganmala-a-spiritual-retreat-in-vagamon-idukki/717/)). The 1958 founding of the ashram is from [Wikipedia](https://en.wikipedia.org/wiki/Kurisumala_Ashram).

## Trip pages

Each trip that Blisspoint runs gets a page in `trips/`, so that new clients can see real work. State only what Kathirvel confirmed or a guest wrote.

To add a trip:

1. Collect the month, group size and type, places, the plan, own photos or a short clip, and a review if there is one. Name a school, college or company only when it has agreed, and show faces only with permission.
2. Copy `trips/wonderla-vagamon-school-trip.html` (a trip with photos) or `trips/munnar-marayoor-trip.html` (a trip told by a review). Change the title, description, address, breadcrumb and share image.
3. Add a row to "Trips we have run" on `experiences.html`, newest first, and to "More trips we have run" on the other trip pages.
4. Add the page to `sitemap.xml` and run `python3 tools/sync_partials.py`.

A stock photo on a trip page needs a caption that says it shows the place, not the group. A page with only a few facts keeps `noindex` and stays out of the sitemap until it has photos or a review: `trips/vagamon-student-trip.html` is one.

"Share your experience" links to `experiences?trip=...#feedback`, which opens the form with the trip filled in.

The two-day plan on the school trip page repeats the one in the Vagamon guide, so change both together. The ManthraSri review is also on the homepage and `experiences.html`.

## Enquiries

The forms build a message and open WhatsApp. Nothing is stored on the website. A link with `data-place` or `data-type` fills in the matching field of the enquiry form on the same page. From another page, use `contact?place=Ooty&type=School+trip`. `from`, `group` and `dates` work the same way.

## Trip search

The From and To search is on the homepage and `packages.html`. Its one copy is `tools/partials/search.html`: edit it there and run the sync script. The form opens `packages?from=...&to=...`, where `site.js` lists the matching itineraries and links to the enquiry form with the choices filled in. It does not check seats or dates.

- When you add a destination, add it to the To list. When it has its own page, put the address in `data-guide`.
- A written package matches through `data-covers` on its heading in the `packages.html` table. A package published in admin matches when its title or destination names the place.
- From accepts any text. `assets/data/places.json` holds about 2,400 towns in South India (from [GeoNames](https://www.geonames.org/), CC BY 4.0, via the `cities.json` package), other names such as Trichy, and the position of each destination. Add a missing town to `towns` as `[name, state number, latitude, longitude]`. Add a new destination to `destinations`.
- "Where to start" on the results page comes from `startingPlaces` in `site.js`. It offers the `bases` (Madurai, Rasipuram and Coimbatore, the operating locations) when they are not too far off the way, then nearby places from `cities`, a list of larger cities chosen by us. Distances are in a straight line.

## Search engines

- When you add or remove a page, update `sitemap.xml`. When a page changes in a way that matters to readers, update its `lastmod`.
- Leave out the old duplicate addresses, `package-details.html` and anything marked `noindex`.
- `package-details.html` names its own canonical address when a package loads, and marks itself `noindex` when there is no such package.
- Each destination and package page has its own share image, `assets/images/og-*.jpg` (1200 by 630).

## Colour contrast

Sunset Clay and Mountain Sage are too light for small text on Paper. Use them for rules and accents. For large clay type use `--clay-deep`, which passes 3:1 on Paper and Sand.

## After the launch

- Submit `https://blisspointholidays.co.in/sitemap.xml` in Google Search Console.
- `supabase_publish_packages.js` was used only by the old homepage. Nothing loads it now.

## Photo sources

The `trip-*` images and `assets/video/` are Blisspoint's own, sent by Kathirvel on 2026-12-26. Kathirvel confirmed that all were taken in Vagamon except the Munnar lights. `trip-munnar-lights` is cropped because the original shows recognisable people. The video has its sound removed.

Keep clips on this site short (under about 2 MB, H.264, no sound) and use the `.clip` block in `experiences.html`: it downloads nothing until someone presses play. Put longer videos on YouTube.

All other destination photos are from Unsplash under the [Unsplash License](https://unsplash.com/license), which allows commercial use. Each location was checked against the photographer's own location tag. Replace them with Blisspoint's own trip photos when available.

| Image | Place | Photographer |
| --- | --- | --- |
| `vagamon-hills` | Kerala hills. The photographer tagged this frame Vagamon and a near-identical one Munnar, so pages do not name the place | [Nandhu Kumar](https://unsplash.com/photos/a-landscape-with-hills-and-trees-TwYX-EQRXQQ) |
| `vagamon-hills-tall` | Kerala hills, same scene as above | [Nandhu Kumar](https://unsplash.com/photos/a-landscape-with-trees-and-hills-SMNA3WChTmo) |
| `vagamon-slopes` | Vagamon | [Shibupavizha George](https://unsplash.com/photos/green-mountains-under-white-clouds-during-daytime-kCWyMNCdmug) |
| `vagamon-pines` | Vagamon | [Akash Kannan](https://unsplash.com/photos/brown-tree-trunk-during-daytime-yz-aSwxEMeM) |
| `vagamon-jeep` | Vagamon | [Nakkeeran Raveendran](https://unsplash.com/photos/a-truck-on-a-dirt-road-EK0hGl96VDM) |
| `munnar-tea` | Munnar | [Gigin Krishnan](https://unsplash.com/photos/a-lush-green-hillside-with-a-stream-running-through-it-qHj0sGMZJF0) |
| `munnar-lake` | Munnar | [Anjith Paul](https://unsplash.com/photos/misty-mountains-and-a-calm-lake-at-sunrise-biC4hql1lWU) |
| `kochi-nets` | Fort Kochi | [Gaurav Kumar](https://unsplash.com/photos/white-and-blue-tent-on-gray-sand-during-daytime-33Z4FsBTiAY) |
| `varkala-cliff` | Varkala | [Faraz Ghori](https://unsplash.com/photos/a-view-of-the-ocean-from-a-cliff-Un0s8OmOEr0) |
| `varkala-morning` | Varkala | [Anand S](https://unsplash.com/photos/green-trees-near-body-of-water-during-daytime-CtqSoMZY7c8) |
| `vagamon-forest-jeep` | Vagamon | [Abhinand Venugopal](https://unsplash.com/photos/a-jeep-driving-through-a-forest-filled-with-trees-ExOg9rTjMgQ) |
| `vagamon-ridge` | Vagamon | [Avin CP](https://unsplash.com/photos/a-view-of-a-mountain-range-VSsgLjTIjko) |
| `munnar-road` | Munnar | [Navi](https://unsplash.com/photos/aerial-view-of-green-trees-and-river-vL0F-1-pruk) |
| `munnar-bend` | Munnar | [Omkar Shedsale](https://unsplash.com/photos/winding-road-through-green-tea-plantations-under-cloudy-sky-3x0Q5OBorNM) |
| `munnar-tahr` | Eravikulam National Park | [Nandhu Kumar](https://unsplash.com/photos/goat-on-gray-road-beside-grass-oguTHIRSyHQ) |
| `kodaikanal-rocks` | Pillar Rocks, Kodaikanal | [Priya Singh](https://unsplash.com/photos/a-mountain-covered-in-fog-and-clouds-cNNIIduVCLs) |
| `kodaikanal-lake` | Kodaikanal Lake | [Manish Tulaskar](https://unsplash.com/photos/green-trees-near-body-of-water-during-daytime-dCTlo6ayPeA) |
| `kodaikanal-village` | Poombarai, Kodaikanal | [Abhishek Prasad](https://unsplash.com/photos/aerial-view-of-city-under-cloudy-sky-during-daytime-jxPFAa8_9o0) |
| `kodaikanal-falls` | Kodaikanal. The tag does not name the waterfall, so the page does not either | [Poornesh Shiva](https://unsplash.com/photos/a-waterfall-in-a-forest-RyFTyjXGXBo) |
| `kodaikanal-mist` | Kodaikanal | [Balaji Malliswamy](https://unsplash.com/photos/a-forest-filled-with-lots-of-tall-trees-KDIBZFIw-wQ) |
| `coonoor-tea` | Coonoor | [Vinod Parambeth](https://unsplash.com/photos/green-grass-field-with-trees-and-mountains-in-the-distance-FgT8P_XINfE) |
| `coonoor-hills` | Coonoor | [Abhishek Bikkad](https://unsplash.com/photos/lush-green-tea-plantations-on-rolling-hills-with-mountains-eHYTYeQeGSM) |
| `ooty-hills` | Ooty | [mugi jo](https://unsplash.com/photos/a-lush-green-hillside-with-a-lake-in-the-distance-6qUltw7SjzM) |
| `ooty-town` | Ooty | [Harshal More](https://unsplash.com/photos/a-scenic-view-of-a-small-town-on-a-hill-8dS_mTPZ38w) |
| `ooty-tea` | Ooty | [Sahal Fidhu Sajeeb](https://unsplash.com/photos/a-lush-green-hillside-covered-in-trees-and-bushes-y1Gr_A-Fmrc) |
| `ooty-train` | Ooty | [Arpan Sharma](https://unsplash.com/photos/a-train-traveling-through-a-lush-green-countryside-nwXKR4isc_k) |
| `ooty-pykara` | Pykara Waterfalls, Ooty | [Vivek Doshi](https://unsplash.com/photos/green-trees-near-flowing-body-of-water-MAym4w3aaTg) |
| `kanyakumari-bridge` | Kanyakumari | [Kiran Jerome](https://unsplash.com/photos/monumental-structures-on-islands-connected-by-bridge-tqBWMqTYw3Q) |
| `kanyakumari-coast` | Kanyakumari | [Chandratop Chakraborty](https://unsplash.com/photos/the-sun-is-setting-over-the-ocean-on-the-beach--8AoSzoffP0) |
| `kanyakumari-sunrise` | Kanyakumari | [Raimond Klavins](https://unsplash.com/photos/silhouette-of-building-on-rock-formation-near-body-of-water-during-sunset-dtMxmra_jao) |
| `kanyakumari-ferry` | Kanyakumari | [Muhil Mohan](https://unsplash.com/photos/a-small-boat-traveling-across-a-large-body-of-water-8szCgCzNERk) |
| `kanyakumari-boats` | Kanyakumari | [Raimond Klavins](https://unsplash.com/photos/blue-and-white-boat-on-sea-dock-during-daytime-2DXkfBWWYRo) |
| `wayanad-hills` | 900 Kandi, Wayanad | [Lakshya Thakur](https://unsplash.com/photos/Acuzp194aZQ) |
| `wayanad-forest` | Wayanad | [Firosnv](https://unsplash.com/photos/2yOg072piVI) |
| `wayanad-tea` | Wayanad | [Melech Charly](https://unsplash.com/photos/nO7dcpGmdIw) |
| `wayanad-banasura` | Banasura Sagar Dam, Wayanad | [Firosnv](https://unsplash.com/photos/luMDvpazO_Y) |
| `wayanad-chembra` | Chembra Peak, Wayanad | [Asim Z Kodappana](https://unsplash.com/photos/FuMYt72YAfg) |
| `alleppey-houseboat` | Alappuzha | [Abhishek Prasad](https://unsplash.com/photos/houseboat-on-alappuzha-backwaters-ii0oWs5abCo) |
| `alleppey-palms` | Alappuzha | [Sarthak Veggalam](https://unsplash.com/photos/a-body-of-water-with-trees-and-grass-around-it-YwiMfbiKFmY) |
| `alleppey-sunset` | Kerala backwaters, tagged Alappuzha | [Jay Shah](https://unsplash.com/photos/silhouette-of-boat-on-sea-during-sunset-VFEiYkZs3bc) |
| `alleppey-canal` | Alleppey | [Swastik Arora](https://unsplash.com/photos/two-boats-are-in-the-middle-of-a-river-surrounded-by-palm-trees-6R_k1QF1LCw) |
| `alleppey-shikara` | Alleppey | [Kunal Kalra](https://unsplash.com/photos/boat-on-water-near-green-trees-during-daytime-W6nTFusoEzE) |
| `mysore-palace` | Mysuru | [Chaitanya Rayampally](https://unsplash.com/photos/brown-and-white-concrete-building-under-blue-sky-during-daytime-wUKv2IN5w2U) |
| `mysore-gardens` | Brindavan Gardens, KRS Dam | [Romeio Paul](https://unsplash.com/photos/a-large-green-garden-Rn60FoPLEpo) |
| `mysore-lights` | Mysore Palace | [Aishwarya MV](https://unsplash.com/photos/a-large-building-lit-up-with-lights-at-night-UL86i1e-YvQ) |
| `mysore-gumbaz` | The Gumbaz, Srirangapatna (tagged India, recognised from the building) | [Sanjeev Nagaraj](https://unsplash.com/photos/people-walking-on-park-near-brown-concrete-building-under-white-clouds-and-blue-sky-during-daytime-znmpEtQ1qbs) |
| `mysore-hall` | Mysore Palace | [Ashim D'Silva](https://unsplash.com/photos/teal-and-gold-floral-dome-pillar-interior-KF7pv-8OiyY) |
| `kanthalloor-meadow` | Viewpoint, Kanthalloor | [Avin CP](https://unsplash.com/photos/green-grass-field-near-mountain-under-blue-sky-during-daytime-8j6HDQRWD3E) |
| `kanthalloor-fruit` | Kanthalloor | [Anil Jose Xavier](https://unsplash.com/photos/red-apple-fruit-on-tree-HwfbVa1iD6g) |
| `kanthalloor-stream` | Lakkam Falls, Marayoor road | [Matheenulla Khan](https://unsplash.com/photos/a-river-flowing-through-a-rocky-area-F6aoCXexMWw) |
| `kanthalloor-hut` | Marayoor | [Tony Sebastian](https://unsplash.com/photos/brown-wooden-house-near-green-grass-field-during-daytime-KT0Y9UGMM5s) |
| `marayoor-valley` | Marayoor | [Sunil sks](https://unsplash.com/photos/tall-trees-frame-a-green-field-with-distant-mountains-aAJJWqRWqVk) |
| `coorg-valley` | Coorg | [Aamir](https://unsplash.com/photos/building-in-the-middle-of-mountain-near-lake-Z7M85L1c7jE) |
| `coorg-road` | Coorg | [Anoop Bhaskar](https://unsplash.com/photos/green-trees-on-green-grass-field-during-daytime-DcUCqYqVCIo) |
| `coorg-falls` | Abbey Falls | [Priyanka Neve](https://unsplash.com/photos/waterfalls-on-brown-rocky-mountain-during-daytime-5689xaWKL8k) |
| `coorg-palms` | Coorg | [Ravigopal Kesari](https://unsplash.com/photos/a-dirt-road-surrounded-by-palm-trees-on-a-sunny-day-eAG9FSdeQ0o) |
| `coorg-buddha` | Golden Temple, Bylakuppe (tagged Coorg) | [Danish Prakash](https://unsplash.com/photos/a-large-room-with-a-statue-of-buddha-in-it-g_6_a_CCz_w) |
| `yercaud-hills` | Yercaud | [Chandan Chaurasia](https://unsplash.com/photos/green-leafed-mountains-5GCxJJaqyeY) |
| `yercaud-slope` | Yercaud | [Aravind Chandrasekar](https://unsplash.com/photos/a-landscape-with-trees-and-hills-YEgYwUAzR48) |
| `yercaud-mist` | Yercaud | [Shiyan Shirani](https://unsplash.com/photos/a-forest-filled-with-lots-of-tall-trees-ZaD-QrtJehE) |
| `yercaud-farm` | Yercaud | [mugi jo](https://unsplash.com/photos/a-view-of-a-farm-in-the-middle-of-a-forested-area-eCa-V2LayzU) |
| `yercaud-plains` | Yercaud | [Sathish Ganesh](https://unsplash.com/photos/a-view-of-a-mountain-range-and-the-ocean--b4md1IHD48) |
| `valparai-tea` | Valparai | [Anjana Raghunandanan](https://unsplash.com/photos/a-lush-green-hillside-covered-in-lots-of-trees-ve8C9F_1QhQ) |
| `valparai-mist` | Valparai | [Kanishk K U](https://unsplash.com/photos/a-tea-plantation-in-the-middle-of-a-foggy-day-4n20mrewd3Q) |
| `valparai-bends` | Ghat road above Aliyar (no location tag, recognised from the view) | [Prasath G](https://unsplash.com/photos/a-scenic-view-of-a-mountain-with-a-lake-in-the-distance-num9zviIVoE) |
| `valparai-road` | Valparai | [Rengan Visweswaran](https://unsplash.com/photos/a-couple-of-people-walking-down-a-road-next-to-a-lush-green-hillside-ZIyNVptMW9M) |
| `valparai-deer` | Valparai | [Rohit Varma](https://unsplash.com/photos/a-deer-in-a-grassy-area-iLilP6uIMsA) |
| `kolli-road`, `kolli-farms`, `kolli-bend` | Kolli Hills (three crops of one photo) | [karthegan Padmanaban](https://unsplash.com/photos/a-winding-road-through-a-forest-pl3_I8_Y16I) |
| `kolli-pine` | Kolli Hills | [Arun Benz](https://unsplash.com/photos/a-person-holding-a-pineapple-in-their-hand-aSffdH7z_Sw) |
| `kolli-masila` | Masila Falls, Kolli Hills | [Chinchu.c, Wikimedia Commons, CC BY 4.0](https://commons.wikimedia.org/wiki/File:Masila_Falls.jpg). The licence needs the credit on the page; keep it |
| `ckm-ridge` | Chikkamagaluru | [Abrar Ahamed](https://unsplash.com/photos/a-hot-spring-in-the-middle-of-a-lush-green-valley-PsIqAL8o12k) |
| `ckm-green` | Horanadu, Chikkamagaluru district | [Rahul](https://unsplash.com/photos/green-mountains-under-white-clouds-during-daytime-WQAzQyRo2Fc) |
| `ckm-peak` | Mullayanagiri | [Madhav](https://unsplash.com/photos/aerial-photography-of-green-field-viewing-mountain-under-blue-and-white-sky-Xi-Qv7UxWxs) |
| `ckm-falls` | Chikkamagaluru (which waterfall is not stated) | [Kailash Reddy KU](https://unsplash.com/photos/a-waterfall-cascades-through-lush-greenery-and-trees-UUxOngp3p4w) |
| `ckm-lake` | Chikkamagaluru (which lake is not stated) | [Keval Rathod](https://unsplash.com/photos/a-body-of-water-surrounded-by-mountains-and-trees-RlUGxaGAzzg) |
| `gokarna-bay` | Gokarna | [Tirth Jivani](https://unsplash.com/photos/a-view-of-a-body-of-water-from-a-hill-Z9CnSmEFWiE) |
| `gokarna-cliff` | Gokarna | [Karthik B K](https://unsplash.com/photos/brown-rocky-mountain-beside-blue-sea-during-daytime-yzEbcwrxSqA) |
| `gokarna-paradise` | Paradise Beach, Gokarna | [Raman Choudhary](https://unsplash.com/photos/aerial-view-of-people-on-beach-during-daytime-MyCKTYn9A78) |
| `gokarna-om` | Om Beach, Gokarna | [Avin CP](https://unsplash.com/photos/a-body-of-water-surrounded-by-large-rocks--azPsvQ4NkQ) |
| `gokarna-sunset` | Gokarna | [Darshan Gajara](https://unsplash.com/photos/silhouette-of-people-on-beach-during-sunset-2XlSEB7tWi0) |
| `dandeli-river` | Dandeli | [Sujit Bangarshettar](https://unsplash.com/photos/aerial-view-of-a-river-flowing-through-lush-greenery-JCjfauZPPg8) |
| `dandeli-rapids` | Dandeli | [Sujit Bangarshettar](https://unsplash.com/photos/a-waterfall-cascades-through-a-lush-green-forest-mI0SH98XPgY) |
| `dandeli-mist` | Dandeli | [Sheshagiri KM](https://unsplash.com/photos/person-standing-in-front-of-forest-ZsbijAtK8Ng) |
| `dandeli-road` | Near Dandeli | [Harsha Teja Dommeti](https://unsplash.com/photos/a-dirt-road-in-the-middle-of-a-forest-UxX5r3GX8Ac) |
| `dandeli-bulbul` | Dandeli | [Prashant Patare](https://unsplash.com/photos/a-small-yellow-and-black-bird-sitting-on-a-tree-branch-SafTbDHheyk) |
| `murudeshwar-bay` | Murudeshwar | [Suriya Narayanan](https://unsplash.com/photos/a-tall-tower-with-a-statue-on-top-of-it-next-to-a-body-of-water-EyjSrYGTOvo) |
| `murudeshwar-sea` | Murudeshwar | [Photogitthi](https://unsplash.com/photos/a-statue-of-a-person-sitting-on-top-of-a-hill-OAD6DkwR8tE) |
| `murudeshwar-hill` | Murudeshwar | [Tharun Kumar. U](https://unsplash.com/photos/an-aerial-view-of-a-large-statue-on-a-hill-uY0n8FV_ds0) |
| `murudeshwar-gopura` | Murudeshwar | [Suriya Narayanan](https://unsplash.com/photos/JlY1aKoDMFI) |
| `murudeshwar-birds` | Murudeshwar | [Suriya Narayanan](https://unsplash.com/photos/a-statue-of-a-hindu-god-with-birds-in-the-background-_HbgX3f67kQ) |
| `udupi-kaup` | Kaup beach | [Hemendra Ahuja](https://unsplash.com/photos/a-lighthouse-on-a-beach-tILxrAivG-U) |
| `udupi-tank` | Udupi Sri Krishna Matha | [jayathir Ayachit](https://unsplash.com/photos/a-boat-floating-on-top-of-a-lake-next-to-a-building-LTiFegD7Qww) |
| `udupi-sand` | Kaup beach | [Godwyn Fernandes](https://unsplash.com/photos/brown-sand-beach-with-green-trees-and-brown-rocks-2R5KsAVGCNE) |
| `udupi-estuary` | Kaup | [Kushal Pradhan](https://unsplash.com/photos/M5NULfQW7no) |
| `udupi-car` | Udupi | [ANVESHA K](https://unsplash.com/photos/white-red-and-blue-concrete-building-under-blue-sky-during-daytime-AKpoctVPm0s) |
| `bangalore-soudha` | Vidhana Soudha | [Letian Zhang](https://unsplash.com/photos/tuk-tuks-drive-past-a-grand-government-building-HJrZwkwa1ww) |
| `bangalore-blossom` | Bangalore | [Meriç Dağlı](https://unsplash.com/photos/pink-and-white-flower-tree-OMr-b_O568k) |
| `bangalore-cubbon` | Cubbon Park | [Pavan Praneeth](https://unsplash.com/photos/large-banyan-tree-with-sprawling-branches-in-a-park-LwOTpgE8rCw) |
| `bangalore-flowers` | Bangalore | [Gayatri Malhotra](https://unsplash.com/photos/a-group-of-people-standing-around-a-bunch-of-flowers-57ilEp8tZNI) |
| `bangalore-palace` | Bangalore Palace | [Fabio Sasso](https://unsplash.com/photos/a-grand-palace-with-a-tall-tower-and-green-ivy-ES6rYQc0uis) |
| `kochi-dusk` | Fort Kochi | [Gaurav Kumar](https://unsplash.com/photos/white-and-blue-tent-on-gray-sand-during-daytime-33Z4FsBTiAY) |
| `kochi-street` | Fort Kochi | [Ananthu Baburaj](https://unsplash.com/photos/a-street-with-yellow-buildings-and-a-blue-sky-vprkYOAT3Hw) |
| `kochi-house` | Fort Kochi | [Sai Sumith](https://unsplash.com/photos/a-building-with-a-mural-on-the-side-of-it-KhpZJF-TofM) |
| `kochi-lane` | Fort Kochi | [Ankur Khanna](https://unsplash.com/photos/black-metal-poles-Zv1VFG5IJt8) |
| `kochi-church` | Fort Kochi | [Sathyaraj Natarajan](https://unsplash.com/photos/a-large-white-church-with-a-clock-on-its-side-d6ar7QaEDTs) |
| `varkala-red-cliff` | Varkala | [Faraz Ghori](https://unsplash.com/photos/a-view-of-the-ocean-from-a-cliff-Un0s8OmOEr0) |
| `varkala-sands` | Varkala | [Raimond Klavins](https://unsplash.com/photos/people-on-beach-during-daytime-laXRgWqvsu8) |
| `varkala-bay` | Varkala | [Anand S](https://unsplash.com/photos/green-trees-near-body-of-water-during-daytime-CtqSoMZY7c8) |
| `varkala-rock` | Varkala | [Raimond Klavins](https://unsplash.com/photos/green-and-brown-mountain-beside-body-of-water-during-daytime-1XHzOD9zB9U) |
| `varkala-coconut` | Varkala | [Faraz Ghori](https://unsplash.com/photos/palm-trees-line-the-shoreline-of-a-tropical-beach-05fviXJJM0s) |
| `kochi-walk` | Fort Kochi | [Ankur Khanna](https://unsplash.com/photos/black-metal-poles-Zv1VFG5IJt8) |
| `kochi-mural` | Fort Kochi | [Sai Sumith](https://unsplash.com/photos/a-building-with-a-mural-on-the-side-of-it-KhpZJF-TofM) |
| `varkala-palms` | Varkala | [Faraz Ghori](https://unsplash.com/photos/palm-trees-line-the-shoreline-of-a-tropical-beach-05fviXJJM0s) |

Altitudes come from Kerala Tourism: [Munnar](https://www.keralatourism.org/destination/munnar/202), [Vagamon](https://www.keralatourism.org/destination/vagamon-idukki/324/).

Other travel facts on the destination pages come from:

- Munnar distances: [Mattupetty](https://www.keralatourism.org/munnar/mattupetty-kerala.php) and [Echo Point](https://www.keralatourism.org/destination/echo-point-munnar/17/). Seasons, stations and airports: [Incredible India](https://www.incredibleindia.gov.in/en/kerala/munnar).
- Varkala: [Kerala Tourism](https://www.keralatourism.org/kerala-article/2013/varkala-budget-travel-destination/472). Fort history: [Anjengo Fort](https://www.keralatourism.org/destination/anjengo-fort/358/).
- Kochi: [Mattancherry Palace](https://www.keralatourism.org/destination/mattancherry-palace-kochi/178/) (hours, murals) and [Kochi](https://www.keralatourism.org/campaigns/kerala365/kochi-ernakulam-kerala).
