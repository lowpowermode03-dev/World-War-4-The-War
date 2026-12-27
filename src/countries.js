// Every country represented in the simulation (197 in-game actors:
// 193 UN member states + Palestine, the Holy See, Kosovo, and Taiwan as a
// represented participant). Population figures are approximate millions used
// ONLY to initialise abstract simulation indices — no real-world military
// data, capabilities, or technical information is represented here.
// Format: [name, continent, popMillions, nuclearDeterrent, capital]

const RAW = [
  // Africa (54)
  ["Algeria","Africa",46,false,"Algiers"],["Angola","Africa",34,false,"Luanda"],["Benin","Africa",13,false,"Porto-Novo"],
  ["Botswana","Africa",2.6,false,"Gaborone"],["Burkina Faso","Africa",23,false,"Ouagadougou"],["Burundi","Africa",13,false,"Gitega"],
  ["Cabo Verde","Africa",0.6,false,"Praia"],["Cameroon","Africa",28,false,"Yaoundé"],["Central African Republic","Africa",5,false,"Bangui"],
  ["Chad","Africa",18,false,"N'Djamena"],["Comoros","Africa",0.9,false,"Moroni"],["Congo","Africa",6,false,"Brazzaville"],
  ["DR Congo","Africa",102,false,"Kinshasa"],["Côte d'Ivoire","Africa",28,false,"Yamoussoukro"],["Djibouti","Africa",1.1,false,"Djibouti City"],
  ["Egypt","Africa",111,false,"Cairo"],["Equatorial Guinea","Africa",1.7,false,"Malabo"],["Eritrea","Africa",3.7,false,"Asmara"],
  ["Eswatini","Africa",1.2,false,"Mbabane"],["Ethiopia","Africa",126,false,"Addis Ababa"],["Gabon","Africa",2.4,false,"Libreville"],
  ["Gambia","Africa",2.7,false,"Banjul"],["Ghana","Africa",34,false,"Accra"],["Guinea","Africa",14,false,"Conakry"],
  ["Guinea-Bissau","Africa",2.2,false,"Bissau"],["Kenya","Africa",55,false,"Nairobi"],["Lesotho","Africa",2.3,false,"Maseru"],
  ["Liberia","Africa",5.4,false,"Monrovia"],["Libya","Africa",7,false,"Tripoli"],["Madagascar","Africa",30,false,"Antananarivo"],
  ["Malawi","Africa",21,false,"Lilongwe"],["Mali","Africa",23,false,"Bamako"],["Mauritania","Africa",5,false,"Nouakchott"],
  ["Mauritius","Africa",1.3,false,"Port Louis"],["Morocco","Africa",38,false,"Rabat"],["Mozambique","Africa",34,false,"Maputo"],
  ["Namibia","Africa",3,false,"Windhoek"],["Niger","Africa",27,false,"Niamey"],["Nigeria","Africa",224,false,"Abuja"],
  ["Rwanda","Africa",14,false,"Kigali"],["São Tomé and Príncipe","Africa",0.24,false,"São Tomé"],["Senegal","Africa",18,false,"Dakar"],
  ["Seychelles","Africa",0.1,false,"Victoria"],["Sierra Leone","Africa",8.8,false,"Freetown"],["Somalia","Africa",18,false,"Mogadishu"],
  ["South Africa","Africa",60,false,"Pretoria"],["South Sudan","Africa",11,false,"Juba"],["Sudan","Africa",48,false,"Khartoum"],
  ["Tanzania","Africa",67,false,"Dodoma"],["Togo","Africa",9,false,"Lomé"],["Tunisia","Africa",12,false,"Tunis"],
  ["Uganda","Africa",48,false,"Kampala"],["Zambia","Africa",21,false,"Lusaka"],["Zimbabwe","Africa",16,false,"Harare"],
  // Asia (49 incl. Palestine and Taiwan as represented participants)
  ["Afghanistan","Asia",41,false,"Kabul"],["Armenia","Asia",2.8,false,"Yerevan"],["Azerbaijan","Asia",10,false,"Baku"],
  ["Bahrain","Asia",1.6,false,"Manama"],["Bangladesh","Asia",171,false,"Dhaka"],["Bhutan","Asia",0.8,false,"Thimphu"],
  ["Brunei","Asia",0.45,false,"Bandar Seri Begawan"],["Cambodia","Asia",17,false,"Phnom Penh"],["China","Asia",1412,true,"Beijing"],
  ["Cyprus","Asia",1.3,false,"Nicosia"],["Georgia","Asia",3.7,false,"Tbilisi"],["India","Asia",1429,true,"New Delhi"],
  ["Indonesia","Asia",278,false,"Jakarta"],["Iran","Asia",89,false,"Tehran"],["Iraq","Asia",45,false,"Baghdad"],
  ["Israel","Asia",9.9,true,"Tel Aviv"],["Japan","Asia",124,false,"Tokyo"],["Jordan","Asia",11,false,"Amman"],
  ["Kazakhstan","Asia",20,false,"Astana"],["Kuwait","Asia",4.3,false,"Kuwait City"],["Kyrgyzstan","Asia",6.7,false,"Bishkek"],
  ["Laos","Asia",7.6,false,"Vientiane"],["Lebanon","Asia",5.4,false,"Beirut"],["Malaysia","Asia",34,false,"Kuala Lumpur"],
  ["Maldives","Asia",0.52,false,"Malé"],["Mongolia","Asia",3.4,false,"Ulaanbaatar"],["Myanmar","Asia",54,false,"Naypyidaw"],
  ["Nepal","Asia",30,false,"Kathmandu"],["North Korea","Asia",26,true,"Pyongyang"],["Oman","Asia",5.2,false,"Muscat"],
  ["Pakistan","Asia",240,true,"Islamabad"],["Palestine","Asia",5.4,false,"Ramallah"],["Philippines","Asia",117,false,"Manila"],
  ["Qatar","Asia",2.9,false,"Doha"],["Saudi Arabia","Asia",37,false,"Riyadh"],["Singapore","Asia",6,false,"Singapore"],
  ["South Korea","Asia",52,false,"Seoul"],["Sri Lanka","Asia",22,false,"Colombo"],["Syria","Asia",23,false,"Damascus"],
  ["Taiwan","Asia",23.9,false,"Taipei"],["Tajikistan","Asia",10,false,"Dushanbe"],["Thailand","Asia",72,false,"Bangkok"],
  ["Timor-Leste","Asia",1.4,false,"Dili"],["Turkey","Asia",85,false,"Ankara"],["Turkmenistan","Asia",6.9,false,"Ashgabat"],
  ["United Arab Emirates","Asia",9.5,false,"Abu Dhabi"],["Uzbekistan","Asia",36,false,"Tashkent"],["Vietnam","Asia",99,false,"Hanoi"],
  ["Yemen","Asia",34,false,"Sanaa"],
  // Europe (45 incl. Kosovo and the Holy See)
  ["Albania","Europe",2.8,false,"Tirana"],["Andorra","Europe",0.08,false,"Andorra la Vella"],["Austria","Europe",9.1,false,"Vienna"],
  ["Belarus","Europe",9.2,false,"Minsk"],["Belgium","Europe",11.8,false,"Brussels"],["Bosnia and Herzegovina","Europe",3.2,false,"Sarajevo"],
  ["Bulgaria","Europe",6.4,false,"Sofia"],["Croatia","Europe",3.9,false,"Zagreb"],["Czechia","Europe",10.9,false,"Prague"],
  ["Denmark","Europe",5.9,false,"Copenhagen"],["Estonia","Europe",1.4,false,"Tallinn"],["Finland","Europe",5.6,false,"Helsinki"],
  ["France","Europe",68,true,"Paris"],["Germany","Europe",84,false,"Berlin"],["Greece","Europe",10.3,false,"Athens"],
  ["Holy See","Europe",0.001,false,"Vatican City"],["Hungary","Europe",9.6,false,"Budapest"],["Iceland","Europe",0.4,false,"Reykjavik"],
  ["Ireland","Europe",5.1,false,"Dublin"],["Italy","Europe",59,false,"Rome"],["Kosovo","Europe",1.8,false,"Pristina"],
  ["Latvia","Europe",1.9,false,"Riga"],["Liechtenstein","Europe",0.04,false,"Vaduz"],["Lithuania","Europe",2.9,false,"Vilnius"],
  ["Luxembourg","Europe",0.66,false,"Luxembourg City"],["Malta","Europe",0.54,false,"Valletta"],["Moldova","Europe",2.5,false,"Chișinău"],
  ["Monaco","Europe",0.04,false,"Monaco"],["Montenegro","Europe",0.62,false,"Podgorica"],["Netherlands","Europe",17.8,false,"Amsterdam"],
  ["North Macedonia","Europe",1.8,false,"Skopje"],["Norway","Europe",5.5,false,"Oslo"],["Poland","Europe",38,false,"Warsaw"],
  ["Portugal","Europe",10.4,false,"Lisbon"],["Romania","Europe",19.1,false,"Bucharest"],["Russia","Europe",144,true,"Moscow"],
  ["San Marino","Europe",0.03,false,"San Marino"],["Serbia","Europe",6.6,false,"Belgrade"],["Slovakia","Europe",5.4,false,"Bratislava"],
  ["Slovenia","Europe",2.1,false,"Ljubljana"],["Spain","Europe",48,false,"Madrid"],["Sweden","Europe",10.5,false,"Stockholm"],
  ["Switzerland","Europe",8.8,false,"Bern"],["Ukraine","Europe",38,false,"Kyiv"],["United Kingdom","Europe",67,true,"London"],
  // North America incl. Caribbean (23)
  ["Antigua and Barbuda","North America",0.1,false,"Saint John's"],["Bahamas","North America",0.41,false,"Nassau"],
  ["Barbados","North America",0.28,false,"Bridgetown"],["Belize","North America",0.41,false,"Belmopan"],
  ["Canada","North America",40,false,"Ottawa"],["Costa Rica","North America",5.2,false,"San José"],["Cuba","North America",11.2,false,"Havana"],
  ["Dominica","North America",0.07,false,"Roseau"],["Dominican Republic","North America",11.3,false,"Santo Domingo"],
  ["El Salvador","North America",6.4,false,"San Salvador"],["Grenada","North America",0.12,false,"Saint George's"],
  ["Guatemala","North America",18,false,"Guatemala City"],["Haiti","North America",11.7,false,"Port-au-Prince"],
  ["Honduras","North America",10.9,false,"Tegucigalpa"],["Jamaica","North America",2.8,false,"Kingston"],
  ["Mexico","North America",128,false,"Mexico City"],["Nicaragua","North America",7,false,"Managua"],
  ["Panama","North America",4.5,false,"Panama City"],["Saint Kitts and Nevis","North America",0.05,false,"Basseterre"],
  ["Saint Lucia","North America",0.18,false,"Castries"],["Saint Vincent and the Grenadines","North America",0.1,false,"Kingstown"],
  ["Trinidad and Tobago","North America",1.5,false,"Port of Spain"],["United States","North America",340,true,"Washington"],
  // South America (12)
  ["Argentina","South America",46,false,"Buenos Aires"],["Bolivia","South America",12.4,false,"Sucre"],
  ["Brazil","South America",216,false,"Brasília"],["Chile","South America",19.6,false,"Santiago"],
  ["Colombia","South America",52,false,"Bogotá"],["Ecuador","South America",18,false,"Quito"],
  ["Guyana","South America",0.8,false,"Georgetown"],["Paraguay","South America",6.9,false,"Asunción"],
  ["Peru","South America",34,false,"Lima"],["Suriname","South America",0.62,false,"Paramaribo"],
  ["Uruguay","South America",3.4,false,"Montevideo"],["Venezuela","South America",28.3,false,"Caracas"],
  // Oceania (14)
  ["Australia","Oceania",26.5,false,"Canberra"],["Fiji","Oceania",0.93,false,"Suva"],["Kiribati","Oceania",0.13,false,"Tarawa"],
  ["Marshall Islands","Oceania",0.04,false,"Majuro"],["Micronesia","Oceania",0.11,false,"Palikir"],
  ["Nauru","Oceania",0.01,false,"Yaren"],["New Zealand","Oceania",5.2,false,"Wellington"],["Palau","Oceania",0.018,false,"Ngerulmud"],
  ["Papua New Guinea","Oceania",10.3,false,"Port Moresby"],["Samoa","Oceania",0.22,false,"Apia"],
  ["Solomon Islands","Oceania",0.74,false,"Honiara"],["Tonga","Oceania",0.1,false,"Nukuʻalofa"],
  ["Tuvalu","Oceania",0.01,false,"Funafuti"],["Vanuatu","Oceania",0.33,false,"Port Vila"],
];

function slugify(name) {
  return name.normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

export const COUNTRIES_SEED = RAW.map(([name, continent, pop, nuclear, capital]) => ({
  id: slugify(name), name, continent, pop, nuclear, capital,
}));
