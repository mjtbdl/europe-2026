/* Europe 2026 — name pools for new leaders, generals and rebel commanders.
   Names are common first names and surnames of each culture, combined at random,
   so every name is fictional. */
'use strict';

// [male first names, female first names, surnames, rule for a woman's surname]
const NAMEPOOL = {
  tr: ['Mehmet Ahmet Mustafa Emre Murat Burak Kerem Selim', 'Ayşe Zeynep Elif Esra Selin Derya Gül Nilay', 'Yılmaz Kaya Demir Şahin Çelik Aydın Öztürk Arslan Doğan Kılıç Aslan Koç'],
  ku: ['Azad Rojhat Serhat Baran Welat Diyar', 'Berfin Rojda Zelal Dilan Hêvî Jiyan', 'Zana Aydar Baysal Ekinci Tunç Demirtaş Kaplan Bozkurt'],
  az: ['Elnur Rashad Farid Tural Orkhan Kamran', 'Leyla Aynur Gunel Nigar Sevinj Aysel', 'Aliyev Mammadov Huseynov Hasanov Guliyev Ismayilov Rzayev Babayev', 'ov'],
  hy: ['Armen Davit Tigran Aram Hayk Vahe', 'Anna Lilit Ani Mariam Nare Gayane', 'Grigoryan Sargsyan Harutyunyan Hovhannisyan Petrosyan Avetisyan Mkrtchyan Karapetyan'],
  ka: ['Giorgi Davit Levan Nikoloz Irakli Zurab', 'Nino Tamar Ana Mariam Salome Eka', 'Beridze Kapanadze Gelashvili Lomidze Tsiklauri Maisuradze Abashidze Japaridze'],
  ab: ['Aslan Beslan Daur Astamur Inal Adgur', 'Zarina Madina Diana Amra Saida Lana', 'Ardzinba Gunba Bzhania Lakoba Khajimba Ankvab Tarba Ashuba'],
  os: ['Alan Soslan Taimuraz Vadim Eduard Zaur', 'Madina Zarina Fatima Alina Diana Lana', 'Gagloev Kokoev Tibilov Bibilov Dzhioev Tskhovrebov Kochiev Gassiev', 'ov'],
  ru: ['Alexei Dmitry Sergei Andrei Mikhail Nikolai Pavel Igor', 'Elena Olga Natalia Tatiana Irina Anna Maria Svetlana', 'Ivanov Smirnov Kuznetsov Popov Sokolov Volkov Morozov Lebedev Kozlov Novikov Orlov Belov', 'ov'],
  uk: ['Oleksandr Andriy Taras Yuriy Bohdan Mykola Dmytro Vasyl', 'Olena Iryna Oksana Natalia Yulia Halyna Kateryna Tetiana', 'Shevchenko Kovalenko Bondarenko Tkachenko Kravchenko Melnyk Boyko Moroz Lysenko Savchenko Rudenko Marchenko'],
  be: ['Aliaksandr Siarhei Andrei Pavel Ihar Dzmitry', 'Volha Natallia Tatsiana Hanna Iryna Sviatlana', 'Kavalenka Navumchyk Lukashevich Karpovich Sidarenka Shushkevich Barysevich Hrynevich'],
  pl: ['Piotr Krzysztof Andrzej Tomasz Paweł Marcin Jakub Michał', 'Anna Katarzyna Małgorzata Agnieszka Magdalena Joanna Ewa Zofia', 'Nowak Kowalski Wiśniewski Wójcik Kamiński Lewandowski Zieliński Szymański Woźniak Dąbrowski Kozłowski Mazur', 'ski'],
  lt: ['Jonas Tomas Mantas Darius Paulius Andrius', 'Rūta Ieva Agnė Lina Eglė Indrė', 'Kazlauskas Jankauskas Petrauskas Stankevičius Vasiliauskas Žukauskas Butkus Paulauskas', 'lt'],
  lv: ['Jānis Andris Mārtiņš Edgars Kārlis Artūrs', 'Anna Ilze Līga Inese Kristīne Laura', 'Bērziņš Kalniņš Ozoliņš Jansons Liepiņš Krūmiņš Balodis Zariņš', 'lv'],
  et: ['Jaan Andres Tõnis Mart Priit Kristjan', 'Kadri Liis Kati Maarja Triin Anu', 'Tamm Saar Sepp Mägi Kask Kukk Rebane Ilves Pärn Koppel'],
  fi: ['Mikko Juha Antti Jari Ville Timo', 'Anna Liisa Sanna Minna Tiina Hanna', 'Korhonen Virtanen Mäkinen Nieminen Mäkelä Hämäläinen Laine Heikkinen Koskinen Järvinen'],
  sv: ['Erik Lars Anders Johan Magnus Per', 'Anna Eva Karin Maria Sara Elin', 'Andersson Johansson Karlsson Nilsson Eriksson Larsson Olsson Persson Lindqvist Berg'],
  no: ['Ola Lars Knut Jon Trond Erik', 'Ingrid Kari Marit Hilde Silje Ingvild', 'Hansen Johansen Olsen Larsen Andersen Pedersen Nilsen Berg Haugen Solberg'],
  da: ['Lars Jens Mads Søren Rasmus Henrik', 'Mette Anne Camilla Pia Louise Sofie', 'Jensen Nielsen Hansen Pedersen Andersen Christensen Larsen Sørensen Rasmussen Madsen'],
  is: ['Jón Sigurður Guðmundur Gunnar Ólafur Einar', 'Guðrún Anna Sigríður Kristín Helga Katrín', 'Jóns Sigurðs Guðmunds Gunnars Ólafs Einars Magnús Björns Kristjáns Stefáns', 'is'],
  de: ['Thomas Michael Andreas Stefan Markus Jan Felix Lukas', 'Anna Julia Katrin Sabine Laura Lea Nina Claudia', 'Müller Schmidt Schneider Fischer Weber Meyer Wagner Becker Schulz Hoffmann Koch Richter'],
  at: ['Florian Markus Thomas Stefan Lukas Andreas', 'Anna Sarah Katharina Julia Lisa Elisabeth', 'Gruber Huber Bauer Wagner Pichler Steiner Moser Mayer Hofer Leitner'],
  ch: ['Daniel Marco Beat Reto Urs Martin', 'Sandra Corinne Nicole Andrea Barbara Petra', 'Müller Meier Schmid Keller Weber Huber Brunner Baumann Frei Gerber'],
  nl: ['Jan Pieter Willem Daan Bram Joost', 'Anna Lotte Sanne Femke Eva Marieke', 'de_Jong Jansen de_Vries van_den_Berg Bakker Visser Smit Meijer de_Boer Mulder'],
  vl: ['Jan Pieter Wout Bart Koen Tom', 'An Els Sofie Lien Ine Katrien', 'Peeters Janssens Maes Jacobs Mertens Willems Claes Goossens Wouters De Smet'],
  lb: ['Luc Paul Marc Jean Claude Georges', 'Anne Marie Sophie Martine Carole Nathalie', 'Schmit Muller Weber Hoffmann Wagner Thill Schroeder Kremer Reuter Faber'],
  fr: ['Jean Pierre Nicolas Julien Thomas Antoine Louis Hugo', 'Marie Sophie Camille Claire Julie Isabelle Léa Manon', 'Martin Bernard Dubois Durand Lefebvre Moreau Laurent Simon Michel Garnier Roux Fournier'],
  it: ['Marco Giuseppe Luca Andrea Francesco Matteo Paolo Giovanni', 'Giulia Francesca Chiara Sara Elena Valentina Laura Anna', 'Rossi Russo Ferrari Esposito Bianchi Romano Colombo Ricci Marino Greco Bruno Gallo'],
  es: ['Antonio José Manuel Javier Carlos David Pablo Alejandro', 'María Carmen Lucía Laura Marta Elena Sara Paula', 'García Fernández González Rodríguez López Martínez Sánchez Pérez Gómez Martín Ruiz Díaz'],
  ca: ['Jordi Joan Pere Marc Oriol Pau', 'Montserrat Núria Laia Mireia Anna Marta', 'Puig Vila Soler Ferrer Roca Serra Pujol Vidal Font Mas'],
  eu: ['Iñaki Aitor Jon Mikel Unai Gorka', 'Ane Maite Itziar Nerea Amaia Leire', 'Etxeberria Agirre Zubiri Goikoetxea Aranburu Urkullu Arrieta Elorza'],
  gl: ['Xosé Manuel Brais Xoán Anxo Martiño', 'Uxía Antía Iria Sabela Noa Lúa', 'Castro Otero Vázquez Pereira Novoa Lorenzo Fraga Lema'],
  pt: ['João José António Pedro Miguel Rui Tiago Duarte', 'Maria Ana Inês Joana Sofia Beatriz Rita Catarina', 'Silva Santos Ferreira Pereira Oliveira Costa Rodrigues Martins Sousa Fernandes Gomes Lopes'],
  en: ['James John David Michael Daniel Thomas Oliver Richard', 'Sarah Emma Rachel Helen Charlotte Lucy Olivia Rebecca', 'Smith Jones Taylor Brown Williams Wilson Johnson Davies Evans Thomas Roberts Walker'],
  sc: ['Alasdair Callum Euan Fraser Hamish Ross', 'Morag Fiona Kirsty Eilidh Isla Catriona', 'MacDonald Campbell Stewart Robertson MacLeod Murray Fraser Ross Reid Paterson'],
  cy: ['Dafydd Rhys Gareth Owain Huw Iwan', 'Siân Cerys Ffion Nia Rhiannon Eleri', 'Jones Davies Evans Williams Thomas Roberts Hughes Lewis Morgan Griffiths'],
  ga: ['Seán Ciarán Pádraig Eoin Darragh Cathal', 'Siobhán Aoife Niamh Ciara Róisín Orla', 'Murphy Kelly O\'Sullivan Walsh Byrne Ryan O\'Brien Doyle Kennedy Lynch'],
  cs: ['Jan Petr Jiří Tomáš Martin Pavel', 'Jana Eva Lucie Petra Tereza Hana', 'Novák Svoboda Novotný Dvořák Černý Procházka Kučera Veselý Horák Němec', 'cz'],
  sk: ['Peter Martin Juraj Marek Tomáš Michal', 'Mária Zuzana Jana Katarína Lucia Eva', 'Horváth Kováč Varga Tóth Nagy Baláž Szabó Molnár Lukáč Kollár', 'cz'],
  hu: ['László István Gábor Zoltán Péter Tamás Attila Balázs', 'Katalin Erzsébet Anna Zsófia Eszter Judit Réka Krisztina', 'Nagy Kovács Tóth Szabó Horváth Varga Kiss Molnár Németh Farkas Balogh Papp'],
  ro: ['Andrei Mihai Alexandru Ion Gabriel Cristian Bogdan Radu', 'Maria Elena Ioana Andreea Ana Cristina Mihaela Raluca', 'Popescu Ionescu Popa Radu Dumitru Stan Stoica Gheorghe Matei Constantin Rusu Marin'],
  bg: ['Georgi Ivan Dimitar Nikolay Petar Stoyan', 'Maria Elena Ivana Desislava Gergana Tsvetelina', 'Ivanov Georgiev Dimitrov Petrov Nikolov Stoyanov Todorov Angelov Kolev Iliev', 'ov'],
  sr: ['Marko Nikola Stefan Miloš Aleksandar Nemanja', 'Jelena Milica Ana Ivana Marija Jovana', 'Jovanović Petrović Nikolić Marković Đorđević Stojanović Ilić Pavlović Stanković Popović'],
  hr: ['Ivan Marko Luka Ante Tomislav Josip', 'Ana Marija Ivana Petra Martina Katarina', 'Horvat Kovačević Babić Marić Jurić Novak Kovačić Knežević Vuković Perić'],
  bs: ['Amar Emir Adnan Haris Kenan Mirza', 'Amina Lejla Ajla Emina Selma Merima', 'Hodžić Begić Delić Hadžić Mehmedović Kovačević Salihović Alić Husić Omerović'],
  sl: ['Luka Matej Rok Jan Žiga Anže', 'Maja Nina Eva Ana Špela Katja', 'Novak Horvat Krajnc Kovačič Zupančič Potočnik Kovač Mlakar Kos Vidmar'],
  mk: ['Aleksandar Nikola Stefan Goran Zoran Dimitar', 'Elena Marija Ana Biljana Ivana Jasmina', 'Stojanovski Nikolovski Trajkovski Petrovski Jovanovski Dimitrovski Ristovski Georgievski', 'mk'],
  sq: ['Arben Besnik Ilir Gëzim Dritan Erion', 'Elira Ardita Blerta Mimoza Albana Teuta', 'Hoxha Krasniqi Berisha Gashi Shehu Kelmendi Leka Dervishi Rama Bajrami'],
  me: ['Milo Nikola Marko Vuk Andrija Danilo', 'Milena Jovana Ana Marija Tijana Nina', 'Vujović Radović Popović Đukanović Marković Bulatović Vuković Krivokapić'],
  el: ['Giorgos Nikos Kostas Dimitris Yannis Christos Alexandros Panagiotis', 'Maria Eleni Katerina Sofia Georgia Dimitra Anna Christina', 'Papadopoulos Pappas Oikonomou Georgiou Nikolaou Konstantinou Ioannou Vasileiou Karagiannis Dimitriou Makris Antoniou'],
  mt: ['Joseph Mark Paul John Daniel Matthew', 'Maria Rita Claire Anna Josephine Rebecca', 'Borg Camilleri Vella Farrugia Zammit Galea Micallef Grech Attard Spiteri'],
  tt: ['Rustam Ildar Marat Rinat Airat Ruslan', 'Alsu Guzel Aigul Dilyara Leysan Elmira', 'Minnikhanov Khairullin Galiev Sabirov Valeev Shaimiev Nurullin Zakirov', 'ov'],
  ce: ['Ramzan Akhmed Magomed Ruslan Adam Islam', 'Kheda Zarema Malika Aminat Madina Seda', 'Kadyrov Umarov Magomadov Dudayev Zakayev Basayev Isayev Daudov', 'ov'],
  ka2: ['Aleksei Erdni Batyr Sanal Bembe Arslang', 'Bulgun Kermen Nadezhda Svetlana Elzyata Altana', 'Ochirov Badmaev Erdniev Mukhlaev Sangadzhiev Bembeev', 'ov'],
  ga2: ['Ivan Mihail Petru Nikolay Dimitri Fyodor', 'Maria Ekaterina Natalia Irina Svetlana Elena', 'Formuzal Vlah Gutsul Ivanoglo Topal Kostanoglo Dragan Kara'],
};
// which pool each culture uses
const CULPOOL = { Turkish: 'tr', Kurdish: 'ku', Azerbaijani: 'az', Armenian: 'hy', Georgian: 'ka', Abkhaz: 'ab', Ossetian: 'os', Russian: 'ru', Ukrainian: 'uk', Belarusian: 'be', Polish: 'pl', Lithuanian: 'lt', Latvian: 'lv', Estonian: 'et', Finnish: 'fi', Swedish: 'sv', Norwegian: 'no', Danish: 'da', Icelandic: 'is', German: 'de', Austrian: 'at', 'Swiss German': 'ch', Dutch: 'nl', Flemish: 'vl', Luxembourgish: 'lb', French: 'fr', Italian: 'it', Spanish: 'es', Catalan: 'ca', Basque: 'eu', Galician: 'gl', Portuguese: 'pt', English: 'en', Scottish: 'sc', Welsh: 'cy', Irish: 'ga', Czech: 'cs', Slovak: 'sk', Hungarian: 'hu', Romanian: 'ro', Bulgarian: 'bg', Serbian: 'sr', Croatian: 'hr', Bosniak: 'bs', Slovenian: 'sl', Macedonian: 'mk', Albanian: 'sq', Montenegrin: 'me', Greek: 'el', Maltese: 'mt', Tatar: 'tt', Bashkir: 'tt', Chuvash: 'ru', 'Chechen and Ingush': 'ce', 'North Caucasian': 'ce', 'Volga Finnic': 'ru', Kalmyk: 'ka2', Gagauz: 'ga2', 'Romanian (Moldovan)': 'ro' };
function femSurname(s, rule) {
  if (rule === 'ov') return /(ov|ev|in)$/.test(s) ? s + 'a' : s.replace(/sky$/, 'skaya');
  if (rule === 'ski') return s.replace(/ski$/, 'ska').replace(/cki$/, 'cka').replace(/dzki$/, 'dzka');
  if (rule === 'cz') return /ý$/.test(s) ? s.replace(/ý$/, 'á') : /a$/.test(s) ? s.replace(/a$/, 'ová') : /(á|é|ě|í|o|u|ů)$/.test(s) ? s : /ek$/.test(s) ? s.replace(/ek$/, 'ková') : s + 'ová';
  if (rule === 'lt') return s.replace(/(as|is|us|ys)$/, 'ienė');
  if (rule === 'lv') return s.replace(/š$/, 'a').replace(/s$/, 'a');
  if (rule === 'mk') return s.replace(/ski$/, 'ska');
  return s;
}
// a fictional name that sounds right for a country (or a culture index)
function makeName(c, cul) {
  const k = cul != null ? cul : natCul(c);
  const pool = NAMEPOOL[CULPOOL[culName(k)]] || NAMEPOOL.en;
  const pick = s => { const a = s.split(' '); return a[Math.floor(rnd() * a.length)]; };
  const woman = rnd() < 0.38;
  let sur = pick(pool[2]).replace(/_/g, ' ');
  if (pool[3] === 'is') sur += woman ? 'dóttir' : 'son';
  else if (woman) sur = femSurname(sur, pool[3]);
  return pick(pool[woman ? 1 : 0]) + ' ' + sur;
}
// leaders of the parties on 20 December 2026 (sources: names.json and facts.md of release 1). '' : not found, so the game shows no name.
// The head of government stands in world.json and counts as leader of the leading party when this list has no name for that party.
const PARTY_LEADERS = {
  DEU: { AfD: 'Alice Weidel', SPD: 'Lars Klingbeil', Greens: 'Felix Banaszak', 'Die Linke': 'Ines Schwerdtner' },
  GBR: { 'Reform UK': 'Nigel Farage', Conservatives: 'Kemi Badenoch', 'Liberal Democrats': 'Ed Davey', Greens: 'Zack Polanski' },
  FRA: { 'Rassemblement National': 'Jordan Bardella', Ensemble: 'Gabriel Attal', 'Les Républicains': 'Bruno Retailleau', 'La France Insoumise': 'Jean-Luc Mélenchon', 'Socialist Party': 'Olivier Faure' },
  ITA: { 'Democratic Party': 'Elly Schlein', 'Five Star Movement': 'Giuseppe Conte', 'Forza Italia': 'Antonio Tajani', League: 'Matteo Salvini' },
  ESP: { PP: 'Alberto Núñez Feijóo', PSOE: 'Pedro Sánchez', Vox: 'Santiago Abascal', 'Broad Front': 'Ada Colau', 'Regional parties': '' },
  POL: { 'Law and Justice': 'Jarosław Kaczyński', Confederation: 'Sławomir Mentzen', 'Third Way': 'Władysław Kosiniak-Kamysz', 'The Left': 'Włodzimierz Czarzasty' },
  TUR: { CHP: 'Özgür Özel', MHP: 'Devlet Bahçeli', 'DEM Party': 'Tülay Hatimoğulları', 'İYİ Party': 'Müsavat Dervişoğlu' },
  RUS: { 'Communist Party': 'Gennady Zyuganov', LDPR: 'Leonid Slutsky', 'New People': 'Alexei Nechayev', 'A Just Russia': 'Sergei Mironov' },
  HUN: { 'Fidesz–KDNP': 'Viktor Orbán', 'Mi Hazánk': 'László Toroczkai' },
  NLD: { PVV: 'Geert Wilders', VVD: 'Dilan Yeşilgöz', 'GreenLeft–Labour': 'Jesse Klaver', CDA: 'Henri Bontenbal' },
  UKR: { 'European Solidarity': 'Petro Poroshenko', Batkivshchyna: 'Yulia Tymoshenko' },
  SWE: { 'Social Democrats': 'Magdalena Andersson', 'Sweden Democrats': 'Jimmie Åkesson', 'Left Party': 'Nooshi Dadgostar', 'Christian Democrats': 'Ebba Busch' },
  GRC: { PASOK: 'Nikos Androulakis', 'Greek Solution': 'Kyriakos Velopoulos', KKE: 'Dimitris Koutsoumpas', SYRIZA: 'Sokratis Famellos' },
  ROU: { AUR: 'George Simion', PSD: 'Sorin Grindeanu', PNL: 'Ilie Bolojan', USR: 'Dominic Fritz', UDMR: 'Kelemen Hunor' },
  ARM: { 'Armenia Alliance': 'Robert Kocharyan', 'Strong Armenia': 'Samvel Karapetyan' },
  SRB: { 'SNS coalition': 'Aleksandar Vučić', 'Student List': 'Jugoslav Gašić', SPS: 'Ivica Dačić' },
  ALB: { 'Democratic Party': 'Sali Berisha' },
  AUT: { FPÖ: 'Herbert Kickl', SPÖ: 'Andreas Babler', NEOS: 'Beate Meinl-Reisinger', Greens: 'Leonore Gewessler' },
  BLR: { 'Communist Party': 'Sergei Syrankov' },
  BEL: { 'Vlaams Belang': 'Tom Van Grieken', MR: 'Georges-Louis Bouchez', PS: 'Paul Magnette', 'PVDA-PTB': 'Raoul Hedebouw' },
  BIH: { SDA: 'Bakir Izetbegović', SNSD: 'Milorad Dodik', SDP: 'Nermin Nikšić', 'HDZ BiH': 'Dragan Čović' },
  BGR: { 'GERB–SDS': 'Boyko Borisov', 'PP–DB': 'Assen Vassilev', Vazrazhdane: 'Kostadin Kostadinov', DPS: 'Delyan Peevski' },
  HRV: { SDP: 'Siniša Hajdaš Dončić', Možemo: 'Sandra Benčić', 'Homeland Movement': 'Ivan Penava', Most: 'Nikola Grmoja' },
  CZE: { SPOLU: 'Martin Kupka', STAN: 'Vít Rakušan', Pirates: 'Zdeněk Hřib', SPD: 'Tomio Okamura', Motorists: 'Petr Macinka' },
  DNK: { Venstre: 'Troels Lund Poulsen', Moderates: 'Lars Løkke Rasmussen', SF: 'Pia Olsen Dyhr', 'Liberal Alliance': 'Alex Vanopslagh' },
  EST: { Isamaa: 'Urmas Reinsalu', 'Reform Party': 'Kristen Michal', EKRE: 'Martin Helme', 'Centre Party': 'Mihhail Kõlvart', 'Social Democrats': 'Lauri Läänemets' },
  FIN: { 'Social Democrats': 'Antti Lindtman', 'Finns Party': 'Riikka Purra', 'Centre Party': 'Antti Kaikkonen', "Swedish People's Party": 'Anders Adlercreutz' },
  ISL: { 'Independence Party': 'Guðrún Hafsteinsdóttir', Viðreisn: 'Þorgerður Katrín Gunnarsdóttir', "People's Party": 'Inga Sæland' },
  IRL: { 'Sinn Féin': 'Mary Lou McDonald', 'Fine Gael': 'Simon Harris', Labour: 'Ivana Bacik' },
  KOS: { PDK: 'Bedri Hamza', LDK: 'Lumir Abdixhiku', AAK: 'Ardian Gjini' },
  LVA: { 'United List': 'Edvards Smiltēns', 'New Unity': 'Evika Siliņa', 'Latvia First': 'Ainārs Šlesers', 'National Alliance': 'Ilze Indriksone', Progressives: 'Agnese Lāce' },
  LIE: { "Progressive Citizens' Party": 'Alexander Batliner', 'Democrats for Liechtenstein': '' },
  LTU: { 'Homeland Union': 'Laurynas Kasčiūnas', 'Dawn of Nemunas': 'Remigijus Žemaitaitis', 'Union of Democrats': 'Virginijus Sinkevičius', Liberals: 'Viktorija Čmilytė-Nielsen' },
  LUX: { DP: 'Xavier Bettel', LSAP: 'Taina Bofferding', ADR: 'Fred Keup' },
  MLT: { 'Nationalist Party': 'Alex Borg' },
  MDA: { 'Patriotic Bloc': 'Igor Dodon', Alternativa: 'Ion Ceban' },
  MNE: { DPS: 'Danijel Živković', 'For the Future of Montenegro': 'Milan Knežević', Democrats: 'Aleksa Bečić' },
  MKD: { SDSM: 'Venko Filipče', DUI: 'Ali Ahmeti', VLEN: 'Bilal Kasami' },
  NOR: { 'Progress Party': 'Sylvi Listhaug', Conservatives: 'Ine Eriksen Søreide', 'Centre Party': 'Trygve Slagsvold Vedum', 'Socialist Left': 'Kirsti Bergstø' },
  PRT: { Chega: 'André Ventura', 'Socialist Party': 'José Luís Carneiro', 'Liberal Initiative': 'Mariana Leitão' },
  SVK: { 'Progressive Slovakia': 'Michal Šimečka', Hlas: 'Matúš Šutaj Eštok', Republika: '', KDH: 'Milan Majerský', SNS: 'Andrej Danko' },
  SVN: { 'Freedom Movement': 'Robert Golob', 'New Slovenia': 'Jernej Vrtovec', Democrats: 'Anže Logar', 'Social Democrats': 'Matjaž Han' },
  CHE: { 'Social Democrats': 'Mattea Meyer', FDP: 'Benjamin Mühlemann', 'The Centre': 'Philipp Matthias Bregy', Greens: 'Lisa Mazzone' },
  CYP: { DISY: 'Annita Demetriou', AKEL: 'Stefanos Stefanou', ELAM: 'Christos Christou', DIKO: 'Nikolas Papadopoulos' },
  CYN: { 'National Unity Party': 'Ünal Üstel', 'Republican Turkish Party': 'Sıla Usar İncirli', 'Democratic Party': '' },
  GEO: { 'Coalition for Change': 'Nika Gvaramia', UNM: 'Tina Bokuchava', 'Strong Georgia': 'Mamuka Khazaradze' },
  SOS: { Nykhaz: '', 'United Ossetia': '' },
};
