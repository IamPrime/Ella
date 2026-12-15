// Where fetch_international.js reads each non-English edition's roster, and what it must match.
//
// FRANCHISES: name, network and host per https://en.wikipedia.org/wiki/The_Traitors (franchise table).
// SEASONS: { id, franchise_id, number, lang, page, table } picks the contestant table (index among the page's
//   "wikitable"s); expect.winners comes from the franchise table, an independent cross-check of the season page.
//   format 'grid' = per-episode grid (Flanders, Hungary). roles 'final' = the table shows only each player's final
//   affiliation, so a Traitor's starting role (original or recruited) is left unknown. roleColors = roles shown only
//   as cell colours (per the page's legend). fix = per-player corrections the source itself states
//   elsewhere (note why). Seasons still airing are left out until they finish.

const FRANCHISES = [
  { id: 'fr_nl_traitors', name: 'De Verraders', country: 'Netherlands', host: 'Tijl Beckand', language: 'Dutch', network: 'RTL 4', slug: 'de-verraders-netherlands' },
  { id: 'fr_nl_videoland_traitors', name: 'De Verraders (Videoland & Halloween)', country: 'Netherlands', host: 'Art Rooijakkers (Videoland Edition), Frank Evenblij (Halloween)', language: 'Dutch', network: 'Videoland', slug: 'de-verraders-videoland' },
  { id: 'fr_bg_traitors', name: 'Traitors: Igra na predateli', country: 'Bulgaria', host: 'Vladimir Karamazov', language: 'Bulgarian', network: 'bTV', slug: 'traitors-bulgaria' },
  { id: 'fr_be_fl_traitors', name: 'De Verraders', country: 'Belgium (Flanders)', host: 'Staf Coppens', language: 'Dutch', network: 'VTM', slug: 'de-verraders-belgium-flanders' },
  { id: 'fr_cz_traitors', name: 'Zrádci', country: 'Czechia', host: 'Vojtěch Kotek', language: 'Czech', network: 'Prima', slug: 'zradci-czechia' },
  { id: 'fr_dk_traitors', name: 'Forræder', country: 'Denmark', host: 'Lise Rønne', language: 'Danish', network: 'TV 2', slug: 'forraeder-denmark' },
  { id: 'fr_dk_ukendtgrund_traitors', name: 'Forræder – Ukendt Grund', country: 'Denmark', host: 'Martin Johannes Larsen', language: 'Danish', network: 'TV 2', slug: 'forraeder-ukendt-grund-denmark' },
  { id: 'fr_ee_traitors', name: 'Reeturid', country: 'Estonia', host: 'Urmas Vaino', language: 'Estonian', network: 'Kanal 2', slug: 'reeturid-estonia' },
  { id: 'fr_fi_traitors', name: 'Petolliset', country: 'Finland', host: 'Christoffer Strandberg', language: 'Finnish', network: 'Nelonen', slug: 'petolliset-finland' },
  { id: 'fr_fr_traitors', name: 'Les Traîtres', country: 'France', host: 'Éric Antoine', language: 'French', network: 'M6', slug: 'traitors-france' },
  { id: 'fr_fr_ng_traitors', name: 'Les Traîtres : Nouvelle Génération', country: 'France', host: 'Éric Antoine', language: 'French', network: 'M6', slug: 'les-traitres-nouvelle-generation' },
  { id: 'fr_de_traitors', name: 'Die Verräter – Vertraue Niemandem!', country: 'Germany', host: 'Sonja Zietlow', language: 'German', network: 'RTL', slug: 'traitors-germany' },
  { id: 'fr_gr_traitors', name: 'Oi Prodotes', country: 'Greece', host: 'Konstantinos Markoulakis', language: 'Greek', network: 'ANT1', slug: 'oi-prodotes-greece' },
  { id: 'fr_hu_traitors', name: 'Az Árulók – Gyilkosság a kastélyban', country: 'Hungary', host: 'Attila Árpa', language: 'Hungarian', network: 'RTL', slug: 'traitors-hungary' },
  { id: 'fr_in_traitors', name: 'The Traitors (Hindi)', country: 'India (Hindi)', host: 'Karan Johar', language: 'Hindi', network: 'Prime Video', slug: 'traitors-india' },
  { id: 'fr_in_te_traitors', name: 'The Traitors (Telugu)', country: 'India (Telugu)', host: 'Teja Sajja', language: 'Telugu', network: 'Prime Video', slug: 'traitors-india-telugu' },
  { id: 'fr_ie_traitors', name: 'The Traitors Ireland', country: 'Ireland', host: 'Siobhán McSweeney', language: 'English', network: 'RTÉ One', slug: 'traitors-ireland' },
  { id: 'fr_it_traitors', name: 'The Traitors Italia', country: 'Italy', host: 'Alessia Marcuzzi', language: 'Italian', network: 'Prime Video', slug: 'traitors-italy' },
  { id: 'fr_no_traitors', name: 'Forræder', country: 'Norway', host: 'Mads Hansen', language: 'Norwegian', network: 'TV 2', slug: 'traitors-norway' },
  { id: 'fr_pl_traitors', name: 'The Traitors. Zdrajcy', country: 'Poland', host: 'Malwina Wędzikowska', language: 'Polish', network: 'TVN', slug: 'traitors-poland' },
  { id: 'fr_pt_traitors', name: 'Os Traidores', country: 'Portugal', host: 'Daniela Ruah', language: 'Portuguese', network: 'SIC', slug: 'traitors-portugal' },
  { id: 'fr_ro_traitors', name: 'Trădătorii', country: 'Romania', host: 'Ana Ularu', language: 'Romanian', network: 'Pro TV', slug: 'traitors-romania' },
  { id: 'fr_es_traitors', name: 'Traitors España', country: 'Spain', host: 'Sergio Peris-Mencheta (S1), Juanra Bonet (S2)', language: 'Spanish', network: 'HBO Max (S1), Antena 3 (S2)', slug: 'traitors-spain' },
  { id: 'fr_ru_traitors', name: 'Мастер игры (unlicensed adaptation)', country: 'Russia', host: 'Yuri Kolokolnikov', language: 'Russian', network: 'TNT', slug: 'master-igry-russia', unlicensed: true },
  { id: 'fr_se_traitors', name: 'Förrädarna', country: 'Sweden', host: 'Dragomir Mrsic', language: 'Swedish', network: 'TV4', slug: 'traitors-sweden' }
];

const S = (franchise, number, lang, page, table, winners, extra = {}) => ({
  id: `s_${franchise.replace(/^fr_/, '').replace(/_traitors$/, '')}_${number}`, franchise_id: franchise, number, lang, page, table,
  expect: { winners, count: extra.count }, ...extra
});
const NL = 'De Verraders (televisieprogramma)';
const nlOpts = { nameParenIsOccupation: true, roles: 'final' };
const FINAL = { roles: 'final' };

const SEASONS = [
  // en.wikipedia shows recruitment ("TraitorFaithful (ep 1–4)"); seasons 4–5 are only on nl.wikipedia (final roles).
  S('fr_nl_traitors', 1, 'en', 'De Verraders', 1, ['Chatilla van Grinsven', 'Samantha Steenwijk'], { nameParenIsOccupation: true }),
  S('fr_nl_traitors', 2, 'en', 'De Verraders', 2, ['Dionne Slagter', 'Steven Brunswijk', 'Toine van Peperstraten'], { nameParenIsOccupation: true }),
  S('fr_nl_traitors', 3, 'en', 'De Verraders', 3, ['Billy Dans', 'Chahid Charrak', 'Noor Omrani'], { nameParenIsOccupation: true }),
  S('fr_nl_traitors', 4, 'nl', NL, 7, ['Tristan'], nlOpts), // the page gives Tristan Eisank by first name only
  S('fr_nl_traitors', 5, 'nl', NL, 11, ['Christiaan Bauer', 'Julia Heetman'], nlOpts),
  S('fr_nl_traitors', 6, 'en', 'De Verraders', 4, ['Géza Weisz', 'Robert van Hemert'], { nameParenIsOccupation: true }),
  S('fr_nl_videoland_traitors', 1, 'en', 'De Verraders', 5, ['Britt Scholte', 'Iliass Ojja'], { nameParenIsOccupation: true }),
  S('fr_nl_videoland_traitors', 2, 'en', 'De Verraders', 6, ['Bastiaan Ragas', 'Bobbi Eden', 'Famke Louise'], { nameParenIsOccupation: true }),
  S('fr_nl_videoland_traitors', 3, 'en', 'De Verraders', 7, ['Bente Fokkens'], { nameParenIsOccupation: true }),
  S('fr_nl_videoland_traitors', 4, 'en', 'De Verraders', 8, ['Niels Oosthoek'], { nameParenIsOccupation: true }),

  S('fr_bg_traitors', 1, 'en', 'Traitors: Igra na predateli', 1, ['Daniel Petkanov', 'Eva Veselinova', 'Georgi Kodzhabashev', 'Gloria Petkova']),
  // The franchise table still calls season 2 "current"; the season table records its final.
  S('fr_bg_traitors', 2, 'en', 'Traitors: Igra na predateli', 5, ['Chris Makarov', 'Nancy Karaboycheva', 'Valentin Bratoev']),

  S('fr_be_fl_traitors', 1, 'nl', 'De Verraders (Vlaanderen)', 1, ['Bart Kaëll', 'Kim Van Oncen', 'Niels Albert', 'Ward Lemmelijn'], { format: 'grid', cols: { name: 1, role: 2 }, nameParenIsOccupation: true, roles: 'final' }),
  S('fr_be_fl_traitors', 2, 'nl', 'De Verraders (Vlaanderen)', 3, ["Bart Appeltans", "Guy T'Sjoen"], { format: 'grid', cols: { name: 1, role: 2 }, nameParenIsOccupation: true, roles: 'final' }),
  S('fr_be_fl_traitors', 3, 'nl', 'De Verraders (Vlaanderen)', 7, ['Roman Van Houtven', 'Sean Dhondt', 'William Boeva'], { format: 'grid', cols: { name: 1, role: 2 }, nameParenIsOccupation: true, roles: 'final' }),
  S('fr_be_fl_traitors', 4, 'nl', 'De Verraders (Vlaanderen)', 10, ['Charlotte Sieben', 'Eliyha Altena', 'Yannick Noben'], { format: 'grid', cols: { name: 1, role: 2 }, nameParenIsOccupation: true, roles: 'final' }),
  S('fr_be_fl_traitors', 5, 'nl', 'De Verraders (Vlaanderen)', 13, ['Stephanie Coorevits'], { format: 'grid', cols: { name: 1, role: 2 }, nameParenIsOccupation: true, roles: 'final' }),

  // The franchise table names the winner Nicole Karafiátová; the season page (and the show) used Nicole Šáchová.
  S('fr_cz_traitors', 1, 'cs', 'Zrádci (1. řada)', 0, ['Nicole Šáchová'], FINAL),
  S('fr_cz_traitors', 2, 'cs', 'Zrádci (2. řada)', 0, ['Věra Kirchnerová'], FINAL),
  S('fr_cz_traitors', 3, 'cs', 'Zrádci (3. řada)', 0, ['David Rezazgui', 'Magdalena Bohutínská', 'Štefan Rehák'], FINAL),

  S('fr_dk_traitors', 1, 'da', 'Forræder (Sæson 1)', 0, ['Johannes Nymark'], FINAL),
  S('fr_dk_traitors', 2, 'da', 'Forræder (Sæson 2)', 0, ['Emil Trier', 'Mikkel Trier', 'Melissa Bentsen'], FINAL),
  S('fr_dk_traitors', 3, 'da', 'Forræder (Sæson 3)', 0, ['Ali Jassem', 'Nicky Andersen'], FINAL),
  S('fr_dk_traitors', 4, 'da', 'Forræder (Sæson 4)', 0, ['Noah Umur Kanber', 'Soeren Le Schmidt'], FINAL),
  S('fr_dk_ukendtgrund_traitors', 1, 'en', 'Forræder - Ukendt Grund', 0, ['Marc Karaket Bach Nielsen']),
  S('fr_dk_ukendtgrund_traitors', 2, 'en', 'Forræder - Ukendt Grund 2025', 0, ['Andreas Brodersen', 'Charlotte Stang', 'Sherica Zimmermann Fernand']),
  S('fr_dk_ukendtgrund_traitors', 3, 'en', 'Forræder - Ukendt Grund 2026', 0, ['Emil Husth Marling', 'Kim Oechsle', 'Mallu Olivia Cortney Damgaard']),

  S('fr_ee_traitors', 1, 'en', 'Reeturid', 0, ['Kadri Tali', 'Kätlin Kontor-Kirss']),

  S('fr_fi_traitors', 1, 'fi', 'Petolliset', 0, ['Heikki Sorsa', 'Sita Salminen'], FINAL),
  // The franchise table gives Rami Shikeben's legal name; the season page uses his stage name Ramses II.
  S('fr_fi_traitors', 2, 'fi', 'Petolliset', 3, ['Fatim Diarra', 'Miisa Nuorgam', 'Ramses II'], FINAL),
  S('fr_fi_traitors', 3, 'fi', 'Petolliset', 6, ['Janne Grönroos', 'Marjo Toskala', 'Tiina Forsby'], FINAL),
  S('fr_fi_traitors', 4, 'fi', 'Petolliset', 9, ['Sofia Zida', 'Susanna Penttilä'], FINAL),
  S('fr_fi_traitors', 5, 'fi', 'Petolliset', 12, ['Jasmiina Yildiz', 'Joona Hellman'], FINAL),
  S('fr_fi_traitors', 6, 'fi', 'Petolliset', 15, ['Ina Mikkola', 'Michele Murphy-Kaulanen', 'Teemu Packalén'], FINAL),

  S('fr_fr_traitors', 1, 'fr', 'Les Traîtres', 1, ['Clémence Castel', 'David Douillet']),
  S('fr_fr_traitors', 2, 'fr', 'Les Traîtres', 5, ['Juju Fitcats']),
  S('fr_fr_traitors', 3, 'fr', 'Les Traîtres', 9, ['Hugo Manos', 'Laurent Ruquier']),
  S('fr_fr_traitors', 4, 'fr', 'Les Traîtres', 13, ['Adil Rami']),
  S('fr_fr_traitors', 5, 'fr', 'Les Traîtres', 17, ['Christine Bravo', 'Marlène Schiappa', 'Théo Fernandez']),
  S('fr_fr_traitors', 6, 'fr', 'Les Traîtres', 21, ['Adriana Karembeu', 'Issa Doumbia']),
  // The franchise table gives Romain Goisbeau's legal name; the season page uses his YouTube name LeBouseuh.
  S('fr_fr_ng_traitors', 1, 'fr', 'Les Traîtres', 25, ['Andy Raconte', 'Briac Glaud', 'LeBouseuh']),

  S('fr_de_traitors', 1, 'en', 'Die Verräter – Vertraue Niemandem! (season 1)', 0, ['Anna-Carina Woitschack', 'Vincent Gross']),
  S('fr_de_traitors', 2, 'en', 'Die Verräter – Vertraue Niemandem! (season 2)', 0, ['Jessica Haller', 'Oana Nechiti']),
  S('fr_de_traitors', 3, 'en', 'Die Verräter – Vertraue Niemandem! (season 3)', 0, ['Charlotte Würdig', 'Mirja du Mont', 'Motsi Mabuse']),
  S('fr_de_traitors', 4, 'en', 'Die Verräter – Vertraue Niemandem! (season 4)', 0, ['Ann-Kathrin Bendixen', 'Peyman Amin']),

  S('fr_gr_traitors', 1, 'en', 'Oi Prodotes', 0, ['Giorgos Talias']),

  S('fr_hu_traitors', 1, 'hu', 'Az Árulók – Gyilkosság a kastélyban', 1, ['Szabados Ágnes', 'Tapasztó Orsi', 'Mohai Tamás'], {
    format: 'grid', cols: { name: 0 },
    // Her row (from episode 5): "Behívták árulónak, de nem fogadta el" — asked to become a Traitor, declined; no murder stated.
    fix: { 'Dobos Evelin': { role: { start: 'faithful', final: 'faithful', recruited: null }, exit: 'eliminated', epOut: 5, note: 'Asked to join the Traitors and declined ("Behívták árulónak, de nem fogadta el")' } }
  }),
  S('fr_hu_traitors', 2, 'hu', 'Az Árulók – Gyilkosság a kastélyban', 2, ['Muri Enikő', 'Url Izabell', 'Hadas Krisztina'], { format: 'grid', cols: { name: 0 } }),
  S('fr_hu_traitors', 3, 'hu', 'Az Árulók – Gyilkosság a kastélyban', 3, ['Róka Gáspár'], { format: 'grid', cols: { name: 0 } }),
  S('fr_hu_traitors', 4, 'hu', 'Az Árulók – Gyilkosság a kastélyban', 4, ['Schoblocher Barbara', 'Torghelle Sándor'], { format: 'grid', cols: { name: 0 } }),
  S('fr_hu_traitors', 5, 'hu', 'Az Árulók – Gyilkosság a kastélyban', 5, ['Piréz Sapkás', 'Vasvári Vivien'], { format: 'grid', cols: { name: 0 } }),

  S('fr_in_traitors', 1, 'en', 'The Traitors (Hindi TV series) season 1', 0, ['Nikita Luther', 'Urfi Javed']),
  S('fr_in_traitors', 2, 'en', 'The Traitors (Hindi TV series) season 2', 0, ["Krystle D'Souza", 'Rida Tharana']),
  S('fr_in_te_traitors', 1, 'en', 'The Traitors (Telugu TV series) season 1', 0, ['Shravya Varma', 'Sweekar Agasthi']),

  S('fr_ie_traitors', 1, 'en', 'The Traitors Ireland series 1', 0, ['Kelley Higgins', 'Oyin Adeyemi', 'Vanessa Ogbonna']),
  S('fr_ie_traitors', 2, 'en', 'The Traitors Ireland series 2', 0, ['Anna Murphy', 'Diego Caixeta']),

  // Roles appear only as colours; legend: #4169E1 leale, #67002F traditore, #004B7A traditore segreto. No exit episodes.
  S('fr_it_traitors', 1, 'it', 'The Traitors Italia', 1, ['Giuseppe Giofrè'], { cols: { name: 1 }, roles: 'final', roleColors: { '4169e1': 'faithful', '67002f': 'traitor', '004b7a': 'traitor' } }),
  S('fr_it_traitors', 2, 'it', 'The Traitors Italia', 2, ['Daniele Gattano', 'Pasquale La Rocca'], { cols: { name: 1 }, roles: 'final', roleColors: { '4169e1': 'faithful', '67002f': 'traitor', '004b7a': 'traitor' } }),

  S('fr_no_traitors', 1, 'no', 'Forræder (TV-serie)', 0, ['Cathrine Fossum', 'Karina Hollekim']),
  S('fr_no_traitors', 2, 'no', 'Forræder (TV-serie)', 1, ['Aslak Maurstad']),
  S('fr_no_traitors', 3, 'no', 'Forræder (TV-serie)', 2, ['Jon Martin Henriksen', 'Marlene Stavrum']),
  S('fr_no_traitors', 4, 'no', 'Forræder (TV-serie)', 3, ['Gaute Berg Næss']),
  S('fr_no_traitors', 5, 'no', 'Forræder (TV-serie)', 4, ['Espen Abrahamsen', 'Rasmus Wold']),
  S('fr_no_traitors', 6, 'no', 'Forræder (TV-serie)', 5, ['Christoffer Falleth', 'Javad El Bakali', 'Julie Thorsen', 'Kjetil André Aamodt']),

  S('fr_pl_traitors', 1, 'pl', 'The Traitors. Zdrajcy', 1, ['Justyna Kąkol', 'Stanley Olatunji Ayọmo'], FINAL),
  S('fr_pl_traitors', 2, 'pl', 'The Traitors. Zdrajcy', 2, ['Grzegorz Raubo', 'Małgorzata Marczulewska', 'Tomasz Świtała'], FINAL),
  S('fr_pl_traitors', 3, 'pl', 'The Traitors. Zdrajcy', 3, ['Iza Chojnacka', 'Wojtek Matuszak'], FINAL),

  S('fr_pt_traitors', 1, 'pt', 'Os Traidores', 0, ['Carolina de Brito Palma', 'Júlio Ferreira'], FINAL),
  S('fr_ro_traitors', 1, 'en', 'Trădătorii (season 1)', 0, ['Ines Stana']),
  // Serbia: the contestant table's Finish column is empty on the source page, so its roster can't be verified yet.

  // Unlicensed Russian adaptation. Winners are from the season tables on ru.wikipedia: the en franchise table
  // credits season 1 also to Svetlana Romashina (she won the 2022 TV-3 show "Наследники и самозванцы", a separate
  // programme) and season 2 to Alina Astrovskaya, who is not in that season's cast. Recruits are footnoted there.
  S('fr_ru_traitors', 1, 'ru', 'Мастер игры', 2, ['Денис Власенко']),
  S('fr_ru_traitors', 2, 'ru', 'Мастер игры', 4, ['Борис Дергачёв', 'Михаил Терёхин']),

  S('fr_es_traitors', 1, 'es', 'Traitors España', 1, ['Joana Pastrana', 'Leo Margets'], FINAL),
  S('fr_es_traitors', 2, 'es', 'Traitors España', 4, ['Charo González', 'Juan Ferrer'], FINAL),

  S('fr_se_traitors', 1, 'sv', 'Förrädarna', 1, ['Katia Mosally']),
  S('fr_se_traitors', 2, 'sv', 'Förrädarna', 3, ['Kelda Stagg', 'Nadim Ghazale', 'Thomas Bodström']),
  S('fr_se_traitors', 3, 'sv', 'Förrädarna', 5, ['Kaeli Abdi', 'Samir Badran']),
  S('fr_se_traitors', 4, 'sv', 'Förrädarna', 7, ['Ahmed Berhan']),
  S('fr_se_traitors', 5, 'sv', 'Förrädarna', 9, ['Patrik Norqvist'])
];

module.exports = { FRANCHISES, SEASONS };
