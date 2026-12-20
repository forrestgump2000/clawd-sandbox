/* Clawd Sandbox — item catalog.
 * ~200 hand-made pixel base items x 26 modifiers = 5,000+ items.
 * Every base item maps to an animation archetype the Clawds know how to perform.
 */
(function () {
  'use strict';

  // ---- Pixel templates (chars map to palette slots; '.' is empty) ----
  // grip = [col,row] where the Clawd's hand holds it.
  const T = {
    pencil: { g: ['.k.', '.c.', 'ccc', 'aaa', 'aaa', 'aaa', 'aaa', 'aaa', 'bbb', 'ddd'], grip: [1, 7] },
    sword: { g: ['..a..', '.aaa.', '.aaa.', '.aaa.', '.aaa.', '.aaa.', '.aaa.', 'bbbbb', '..c..', '..c..', '..b..'], grip: [2, 9] },
    wand: { g: ['..b..', '.bbb.', 'bbbbb', '.bbb.', '.b.b.', '..a..', '..a..', '..a..', '..a..', '..a..'], grip: [2, 8] },
    staff: { g: ['.b.', 'bbb', '.b.', '.a.', '.a.', '.a.', '.a.', '.a.', '.a.', '.a.', '.a.', '.a.', '.a.'], grip: [1, 9] },
    hammer: { g: ['bbbbbbb', 'bbbbbbb', 'bbbbbbb', '...a...', '...a...', '...a...', '...a...', '...a...', '...a...'], grip: [3, 7] },
    axe: { g: ['.bbb..', 'bbbba.', 'bbbba.', '.bbba.', '....a.', '....a.', '....a.', '....a.', '....a.'], grip: [4, 7] },
    bat: { g: ['aaa', 'aaa', 'aaa', 'aaa', '.a.', '.a.', '.a.', '.a.', '.b.', '.b.', 'bbb'], grip: [1, 9] },
    ball: { g: ['.aaaa.', 'aaaaaa', 'bbbbbb', 'aaaaaa', 'aaaaaa', '.aaaa.'], grip: [3, 5] },
    orb: { g: ['.aaaa.', 'awwaaa', 'awaaaa', 'aaaaaa', 'aaaaab', '.abbb.'], grip: [3, 5] },
    fruit: { g: ['...c..', '..cb..', '.aaaa.', 'aaaaaa', 'aaaaaa', 'aaaaaa', '.aaaa.'], grip: [3, 6] },
    mug: { g: ['bbbb..', 'aaaaaa', 'aaaa.a', 'aaaa.a', 'aaaaaa', 'aaaa..'], grip: [5, 3] },
    bottle: { g: ['.cc.', '.aa.', '.aa.', 'aaaa', 'abba', 'abba', 'abba', 'abba', 'aaaa', 'aaaa'], grip: [2, 7] },
    book: { g: ['baaaaaa', 'baaaaaa', 'baawwaa', 'baaaaaa', 'baawwaa', 'baaaaaa', 'baaaaaa', 'bwwwwww'], grip: [0, 6] },
    phone: { g: ['aaaaa', 'abbba', 'abbba', 'abbba', 'abbba', 'abbba', 'abbba', 'aawaa', 'aaaaa'], grip: [2, 7] },
    gift: { g: ['.c..c..', '..cc...', 'aaacaaa', 'aaacaaa', 'ccccccc', 'aaacaaa', 'aaacaaa'], grip: [3, 6] },
    guitar: { g: ['..cc..', '..b...', '..b...', '..b...', '..b...', '.aaaa.', 'aaaaaa', 'aakkaa', '.aaaa.', 'aaaaaa', 'aaaaaa', '.aaaa.'], grip: [2, 6] },
    drum: { g: ['.wwwwww.', 'wwwwwwww', 'aaaaaaaa', 'abaabaab', 'aaaaaaaa', '.aaaaaa.'], grip: [4, 5] },
    horn: { g: ['......aa', '.....aaa', 'aaaaaaaa', '.b.b.aaa', '......aa'], grip: [1, 3] },
    umbrella: { g: ['...aaa...', '.aaaaaaa.', 'aaaaaaaaa', '....c....', '....c....', '....c....', '....c....', '....c....', '..c.c....', '...c.....'], grip: [4, 7] },
    flag: { g: ['caaaaa', 'cabbaa', 'caaaaa', 'c.....', 'c.....', 'c.....', 'c.....', 'c.....', 'c.....', 'c.....'], grip: [0, 8] },
    balloon: { g: ['.aaaa.', 'aawaaa', 'awaaaa', 'aaaaaa', 'aaaaaa', '.aaaa.', '..aa..', '..c...', '...c..', '..c...', '...c..'], grip: [3, 10] },
    blaster: { g: ['.aaaaaaa', 'aaaaaaab', 'aaaaaa..', 'aa.c....', 'aa......', 'aa......'], grip: [1, 4], horiz: true },
    shield: { g: ['aaaaaaa', 'abbbbba', 'abbcbba', 'abcccba', 'abbcbba', '.abbba.', '..aba..', '...a...'], grip: [3, 4] },
    tophat: { g: ['.aaaaa.', '.aaaaa.', '.aaaaa.', '.bbbbb.', '.aaaaa.', 'aaaaaaa'], grip: [3, 5] },
    crown: { g: ['a..a..a', 'aa.a.aa', 'aaaaaaa', 'abacaba', 'aaaaaaa'], grip: [3, 4] },
    partyhat: { g: ['..c..', '..a..', '.aba.', '.aaa.', 'abaab', 'aaaaa'], grip: [2, 5] },
    portal: { g: ['..aaaaa..', '.aabbbaa.', 'aabbcbbaa', 'abbcccbba', 'abbcccbba', 'abbcccbba', 'abbcccbba', 'aabbcbbaa', '.aabbbaa.', '..aaaaa..'], grip: [4, 9] },
    torch: { g: ['..b..', '.bbb.', '.bcb.', '.aaa.', '..a..', '..a..', '..a..', '..a..', '..a..', '..a..'], grip: [2, 8] },
    lantern: { g: ['..a..', '.aaa.', 'abbba', 'abcba', 'abbba', '.aaa.'], grip: [2, 0] },
    fish: { g: ['..aaa...', '.aaaaa.a', 'akaaaaaa', '.aaaaa.a', '..aaa...'], grip: [3, 4] },
    flower: { g: ['.a.a.', 'aaaaa', '.aca.', 'aaaaa', '.a.a.', '..b..', '.bb..', '..b..', '..bb.', '..b..'], grip: [2, 9] },
    key: { g: ['.aa.', 'a..a', 'a..a', '.aa.', '.a..', '.a..', '.aa.', '.a..', '.aa.'], grip: [1, 3] },
    gem: { g: ['.aaaa.', 'aabbaa', 'aaaaaa', '.aaaa.', '..aa..'], grip: [3, 4] },
    coin: { g: ['.aaa.', 'aabaa', 'aabaa', 'aabaa', '.aaa.'], grip: [2, 4] },
    camera: { g: ['.bb...c.', 'aaaaaaaa', 'aaakkkaa', 'aakwkkaa', 'aaakkkaa', 'aaaaaaaa'], grip: [1, 5], horiz: true },
    laptop: { g: ['.aaaaaaa.', '.abbbbba.', '.abbbbba.', '.abbbbba.', '.aaaaaaa.', 'aaaaaaaaa', 'ccccccccc'], grip: [4, 6], horiz: true },
    skateboard: { g: ['.aaaaaaaa.', 'aaaaaaaaaa', '.kk....kk.'], grip: [5, 1], horiz: true },
    rocket: { g: ['..a..', '.aaa.', '.aaa.', '.aba.', '.aaa.', '.aaa.', '.aaa.', 'caaac', 'cc.cc'], grip: [2, 6] },
    magnet: { g: ['.aaaaa.', 'aaaaaaa', 'aa...aa', 'aa...aa', 'aa...aa', 'ww...ww', 'ww...ww'], grip: [3, 1] },
    bomb: { g: ['.....c.', '....b..', '..aaa..', '.aaaaa.', 'aawaaaa', 'aaaaaaa', '.aaaaa.', '..aaa..'], grip: [3, 7] },
    pizza: { g: ['bbbbbbb', '.acaac.', '.aaaaa.', '..aca..', '..aaa..', '...a...'], grip: [3, 0] },
    cake: { g: ['..c..c..', '..w..w..', 'bbbbbbbb', 'aaaaaaaa', 'bbbbbbbb', 'aaaaaaaa'], grip: [4, 5], horiz: true },
    icecream: { g: ['.aaa.', 'aaaaa', 'aacaa', '.bbb.', '.bbb.', '.bbb.', '..b..', '..b..'], grip: [2, 7] },
    donut: { g: ['.aaaa.', 'acaaca', 'aa..aa', 'aa..aa', 'aaaaca', '.aaaa.'], grip: [3, 5] },
    burger: { g: ['.bbbbb.', 'bbbbbbb', 'ccccccc', 'aaaaaaa', 'ddddddd', '.bbbbb.'], grip: [3, 5] },
    controller: { g: ['.aaaaaaa.', 'aakaaabaa', 'akkkacaaa', 'aakaaaaaa', 'aa.....aa'], grip: [1, 4], horiz: true },
    brush: { g: ['.b.', 'bbb', 'bbb', 'ggg', '.a.', '.a.', '.a.', '.a.', '.a.', '.a.'], grip: [1, 8] },
    broom: { g: ['...a...', '...a...', '...a...', '...a...', '...a...', '...a...', '...a...', '..ggg..', '.bbbbb.', 'bbbbbbb', 'bbbbbbb', 'b.b.b.b'], grip: [3, 4] },
    rod: { g: ['a..', 'a..', 'a..', 'a..', 'a..', 'a..', 'abb', 'abb', 'a..', 'a..'], grip: [0, 8] },
    sign: { g: ['aaaaaaa', 'abbbbba', 'abkkkba', 'abbbbba', 'aaaaaaa', '...c...', '...c...', '...c...', '...c...', '...c...'], grip: [3, 8] },
    bucket: { g: ['.cccc.', 'c....c', 'aaaaaa', 'aaaaaa', '.aaaa.', '.aaaa.'], grip: [3, 0] },
    heart: { g: ['.aa.aa.', 'awaaaaa', 'aaaaaaa', '.aaaaa.', '..aaa..', '...a...'], grip: [3, 5] },
    star: { g: ['...a...', '...a...', 'aaaaaaa', '.aaaaa.', '..aaa..', '.aa.aa.', 'aa...aa'], grip: [3, 6] },
    robot: { g: ['...c..', '.aaaaa', '.akaka', '.aaaaa', '..bbb.', '.abbba', '..a.a.'], grip: [3, 6] },
    duck: { g: ['....aa.', '...aakb', '...aaa.', 'aaaaaa.', '.aaaaa.', '..aaa..'], grip: [3, 5] },
    cat: { g: ['a...a..', 'aaaaa..', 'akaka..', 'aaaaa.a', 'aaaaaaa', '.a..a..'], grip: [3, 5] },
    potion: { g: ['..c..', '.www.', '..w..', '.waw.', 'waaaw', 'waaaw', '.www.'], grip: [2, 6] },
    clock: { g: ['.aaaaa.', 'awwwwwa', 'awwkwwa', 'awwkkwa', 'awwwwwa', '.aaaaa.'], grip: [3, 5] },
    headphones: { g: ['.aaaaa.', 'a.....a', 'a.....a', 'bb...bb', 'bb...bb', 'bb...bb'], grip: [3, 5] },
    dice: { g: ['aaaaa', 'akaka', 'aakaa', 'akaka', 'aaaaa'], grip: [2, 4] },
    raygun: { g: ['...aaa..', 'aaaaaabb', 'aaaaaa..', '.aa.....', '.aa.....'], grip: [1, 4], horiz: true },
    ufo: { g: ['...bbb...', '..bbbbb..', 'aaaaaaaaa', '.acacaca.', '..aaaaa..'], grip: [4, 4], horiz: true },
    plant: { g: ['.b.b.', 'bbbbb', '.bbb.', '..c..', 'aaaaa', '.aaa.', '.aaa.'], grip: [2, 6] },
    teddy: { g: ['aa..aa', 'aaaaaa', 'akaaka', 'aabbaa', '.aaaa.', 'aaaaaa', 'a.aa.a'], grip: [3, 6] },
    trophy: { g: ['aaaaaaa', 'aaaaaaa', '.aaaaa.', '..aaa..', '...a...', '..aaa..', '.bbbbb.'], grip: [3, 6] },
    kite: { g: ['...a...', '..aaa..', '.abbba.', 'aaaaaaa', '.abbba.', '..aaa..', '...a...', '...c...', '....c..'], grip: [4, 8] },
    glasses: { g: ['aaaaaaaaa', 'akka.akka', '.kk...kk.'], grip: [4, 1] },
    wrench: { g: ['a..a', 'aaaa', '.aa.', '.aa.', '.aa.', '.aa.', '.aa.', '.aa.', '.aa.'], grip: [1, 7] },
    mic: { g: ['.bb.', 'bbbb', 'bbbb', '.bb.', '.aa.', '.aa.', '.aa.', '.aa.'], grip: [1, 6] },
    can: { g: ['.aaaa...', 'aaaaaa.a', 'aaaaaaa.', 'aaaaaa..', 'aaaaaa..'], grip: [1, 1], horiz: true },
    magnify: { g: ['.aaaa..', 'abbbba.', 'abwbba.', 'abbbba.', '.aaaaa.', '....cc.', '.....cc'], grip: [6, 6] },
    pickaxe: { g: ['.aaaaa.', 'a..c..a', '...c...', '...c...', '...c...', '...c...', '...c...', '...c...'], grip: [3, 6] },
    shovel: { g: ['..c..', '..c..', '..c..', '..c..', '..c..', '..c..', '.aaa.', 'aaaaa', 'aaaaa', '.aaa.'], grip: [2, 2] },
    racket: { g: ['.aaa.', 'abbba', 'abbba', 'abbba', '.aaa.', '..c..', '..c..', '..c..'], grip: [2, 7] },
    hourglass: { g: ['aaaaa', '.bbb.', '..b..', '..b..', '.b.b.', 'bbbbb', 'aaaaa'], grip: [2, 6] },
    pan: { g: ['.aaa....', 'aaaaa...', 'aaaaabbb', 'aaaaa...', '.aaa....'], grip: [7, 2], horiz: true },
    dynamite: { g: ['..c', '.c.', 'aaa', 'aaa', 'aaa', 'aaa', 'aaa'], grip: [1, 5] },
  };

  const FIXED = { k: '#1a1a1a', w: '#ffffff', g: '#9aa0a6' };

  // ---- Base items: name | template | animation | category | colors a,b,c,d | param ----
  const RAW = `
Pencil|pencil|write|Art|F5C542,B9B9B9,E9C9A0,F28CA0
Colored Pencil|pencil|write|Art|4A7BF7,B9B9B9,E9C9A0,4A7BF7
Crayon|pencil|write|Art|E84A5F,E84A5F,E84A5F,E84A5F
Marker|pencil|write|Art|222222,5AC8FA,5AC8FA,5AC8FA
Chalk|pencil|write|Art|E6E6E6,E6E6E6,E6E6E6,E6E6E6
Fountain Pen|pencil|write|Art|1F2A44,D4AF37,D4AF37,1F2A44
Highlighter|pencil|write|Art|B6F03C,EEEEEE,B6F03C,B6F03C
Paintbrush|brush|paint|Art|C08A55,E8694A
Big Paintbrush|brush|paint|Art|8B5A2B,4A7BF7
Spray Can|bottle|paint|Art|7A7A7A,E84A5F,333333
Paint Bucket|bucket|paint|Art|E84A5F,E84A5F,888888
Paint Roller|hammer|paint|Art|8B5A2B,FF9BD2
Glitter Glue|bottle|paint|Art|F06FCB,FFD6F2,FFFFFF
Sword|sword|swing|Action|C9D1D9,8B6B3D,5A3E22
Foam Sword|sword|swing|Action|6FCF97,F2C94C,2D9CDB
Plasma Blade|sword|swing|Sci-Fi|7DF9FF,333333,555555
Katana|sword|swing|Action|E6E6E6,222222,8B1E1E
Pirate Cutlass|sword|swing|Action|B0B0B0,D4AF37,5A3E22
Baseball Bat|bat|swing|Action|C69C6D,333333
Cricket Bat|bat|swing|Action|E6CFA0,2D9CDB
Pool Noodle|bat|swing|Toys|FF7AC6,FF7AC6
Golf Club|staff|swing|Action|B0B0B0,555555
Tennis Racket|racket|swing|Action|E84A5F,F2F2F2,333333
Axe|axe|swing|Action|8B5A2B,BFC5CC
Battle Axe|axe|smash|Action|5A3E22,8A939C
Frying Pan|pan|smash|Action|333333,8B5A2B
Hammer|hammer|smash|Tools|8B5A2B,7A7A7A
Mallet|hammer|smash|Tools|8B5A2B,C69C6D
Sledgehammer|hammer|smash|Tools|5A3E22,4A4A4A
Squeaky Hammer|hammer|smash|Toys|F2C94C,E84A5F
Ban Hammer|hammer|smash|Action|333333,E84A5F
Gavel|hammer|smash|Tools|6B4226,8B5A2B
Pickaxe|pickaxe|smash|Tools|B0B0B0,B0B0B0,8B5A2B
Water Blaster|blaster|shoot|Toys|2D9CDB,F2C94C,333333|water
Foam Dart Blaster|blaster|shoot|Toys|F2994A,2D9CDB,333333|dart
Bubble Blaster|blaster|shoot|Toys|BB6BD9,7DF9FF,333333|bubble
Confetti Cannon|blaster|shoot|Toys|E84A5F,F2C94C,333333|confetti
Paintball Marker|blaster|shoot|Action|6FCF97,333333,333333|paint
Ray Gun|raygun|shoot|Sci-Fi|B0B0B0,6FCF97|laser
Laser Pistol|raygun|shoot|Sci-Fi|E84A5F,F2C94C|laser
Shrink Ray|raygun|shoot|Sci-Fi|9B51E0,7DF9FF|shrink
Grow Ray|raygun|shoot|Sci-Fi|F2994A,6FCF97|grow
Freeze Ray|raygun|shoot|Sci-Fi|56CCF2,FFFFFF|freeze
Color Ray|raygun|shoot|Sci-Fi|FF6FB5,F2C94C|color
Magic Wand|wand|magic|Magic|333333,F2C94C
Fairy Wand|wand|magic|Magic|FFFFFF,FF9BD2
Star Wand|wand|magic|Magic|C9A0FF,F2C94C
Bubble Wand|wand|magic|Magic|56CCF2,BFEFFF|bubble
Wizard Staff|staff|magic|Magic|8B5A2B,9B51E0
Crystal Staff|staff|magic|Magic|D0D0D0,7DF9FF
Spell Book|book|magic|Magic|6B2FA0,3D1A5E
Crystal Ball|orb|magic|Magic|9B51E0,C9A0FF
Magic Orb|orb|magic|Magic|2D9CDB,56CCF2
Rune Stone|gem|magic|Magic|7A7A7A,6FCF97
Potion of Colors|potion|drink|Magic|FF6FB5,FFFFFF,8B5A2B|color
Mystery Potion|potion|drink|Magic|9B51E0,FFFFFF,8B5A2B|mystery
Invisibility Potion|potion|drink|Magic|BFEFFF,FFFFFF,8B5A2B|invis
Growth Potion|potion|drink|Magic|6FCF97,FFFFFF,8B5A2B|grow
Shrink Potion|potion|drink|Magic|F2994A,FFFFFF,8B5A2B|shrink
Apple|fruit|eat|Food|E84A5F,6FCF97,6B4226
Green Apple|fruit|eat|Food|8BD45A,6FCF97,6B4226
Orange|fruit|eat|Food|F2994A,6FCF97,6B4226
Peach|fruit|eat|Food|FFB38A,6FCF97,6B4226
Plum|fruit|eat|Food|8E44AD,6FCF97,6B4226
Lemon|fruit|eat|Food|F2E14C,6FCF97,6B4226
Candy Apple|fruit|eat|Food|C0392B,C0392B,8B5A2B
Pizza Slice|pizza|eat|Food|F2C94C,E0A458,E84A5F
Watermelon Slice|pizza|eat|Food|E84A5F,6FCF97,222222
Cake|cake|eat|Food|F2D6A0,FFB3D1,F2994A
Birthday Cake|cake|eat|Food|FFFFFF,4A7BF7,F2994A
Ice Cream|icecream|eat|Food|FFB3D1,E0A458,E84A5F
Mint Ice Cream|icecream|eat|Food|9BF0C8,E0A458,5A3E22
Chocolate Ice Cream|icecream|eat|Food|7B4A2D,E0A458,E84A5F
Cupcake|icecream|eat|Food|FF9BD2,C08A55,F2C94C
Donut|donut|eat|Food|FF9BD2,FF9BD2,F2C94C
Chocolate Donut|donut|eat|Food|6B4226,6B4226,FFFFFF
Cookie|coin|eat|Food|D9A45B,5A3E22
Burger|burger|eat|Food|7B3F1E,E0A458,6FCF97,F2C94C
Sandwich|burger|eat|Food|F28CA0,F2D6A0,6FCF97,F2C94C
Sushi Roll|ball|eat|Food|FFFFFF,222222
Cheese Wedge|gem|eat|Food|F2C94C,E0B030
Popcorn|bucket|eat|Food|E84A5F,E84A5F,FFF3C4
Lollipop|wand|eat|Food|FFFFFF,FF6FB5
Coffee Mug|mug|drink|Food|FFFFFF,6B4226
Tea Cup|mug|drink|Food|B5E3C4,C69C6D
Hot Cocoa|mug|drink|Food|E84A5F,7B4A2D
Soda Bottle|bottle|drink|Food|6FCF97,E84A5F,333333
Milk Bottle|bottle|drink|Food|FFFFFF,2D9CDB,2D9CDB
Juice Box|phone|drink|Food|F2994A,F2C94C
Smoothie|bottle|drink|Food|FF9BD2,FFFFFF,6FCF97
Lemonade|bottle|drink|Food|F2E14C,FFFFFF,F2C94C
Acoustic Guitar|guitar|music|Music|C08A55,5A3E22,333333
Electric Guitar|guitar|music|Music|E84A5F,333333,333333
Ukulele|guitar|music|Music|F2C94C,8B5A2B,8B5A2B
Bass Guitar|guitar|music|Music|2D9CDB,333333,333333
Banjo|guitar|music|Music|F2F2F2,8B5A2B,8B5A2B
Drum|drum|music|Music|E84A5F,F2C94C
Bongo|drum|music|Music|C08A55,5A3E22
Snare Drum|drum|music|Music|B0B0B0,333333
Trumpet|horn|music|Music|F2C94C,C69C6D
Tuba|horn|music|Music|D4AF37,8B6B3D
Saxophone|horn|music|Music|E0A458,5A3E22
Microphone|mic|music|Music|333333,9AA0A6
Maracas|fruit|music|Music|F2994A,E84A5F,8B5A2B
Tambourine|donut|music|Music|C08A55,C08A55,F2C94C
Keytar|controller|music|Music|FFFFFF,E84A5F,2D9CDB
Cowbell|bucket|music|Music|B0B0B0,B0B0B0,555555
Boombox|camera|music|Music|333333,E84A5F,F2C94C
Book|book|read|Books|E84A5F,8B1E1E
Comic Book|book|read|Books|F2C94C,2D9CDB
Dictionary|book|read|Books|2D9CDB,1F4E79
Mystery Novel|book|read|Books|333333,111111
Cookbook|book|read|Books|F2994A,C0632B
Notebook|book|read|Books|FFFFFF,2D9CDB
Newspaper|book|read|Books|E6E6E6,999999
Treasure Map|sign|read|Books|C69C6D,F2D6A0,8B5A2B
Camera|camera|photo|Tech|333333,9AA0A6,E84A5F
Instant Camera|camera|photo|Tech|FFFFFF,E84A5F,333333
Smartphone|phone|photo|Tech|333333,56CCF2
Flip Phone|phone|photo|Tech|B0B0B0,6FCF97
Walkie Talkie|phone|photo|Tech|F2C94C,333333
Tablet|phone|type|Tech|333333,F2F2F2
Laptop|laptop|type|Tech|9AA0A6,56CCF2,666666
Gaming Laptop|laptop|type|Tech|333333,E84A5F,222222
Typewriter|laptop|type|Tech|6B4226,F2F2F2,333333
Game Controller|controller|type|Tech|333333,E84A5F,2D9CDB
Retro Controller|controller|type|Tech|B0B0B0,E84A5F,333333
Calculator|phone|type|Tech|F2F2F2,6FCF97
Clone-o-Matic|laptop|type|Sci-Fi|6FCF97,333333,9AA0A6|clone
Soccer Ball|ball|juggle|Toys|FFFFFF,333333
Basketball|ball|juggle|Toys|F2994A,333333
Beach Ball|ball|juggle|Toys|E84A5F,F2C94C
Tennis Ball|ball|juggle|Toys|D4F03C,FFFFFF
Bowling Ball|ball|juggle|Toys|1F2A44,111111
Baseball|ball|juggle|Toys|FFFFFF,E84A5F
Volleyball|ball|juggle|Toys|FFFFFF,2D9CDB
Snowball|ball|juggle|Toys|FFFFFF,E6F4FF
Bouncy Ball|ball|juggle|Toys|FF6FB5,7DF9FF
Yo-Yo|coin|juggle|Toys|E84A5F,FFFFFF
Teddy Bear|teddy|pet|Pets|C08A55,F2D6A0
Rubber Duck|duck|pet|Pets|F2C94C,F2994A
Pet Robot|robot|pet|Pets|B0B0B0,56CCF2,E84A5F
Pet Cat|cat|pet|Pets|F2994A
Gray Cat|cat|pet|Pets|9AA0A6
Goldfish|fish|pet|Pets|F2994A
Pet Fish|fish|pet|Pets|56CCF2
Balloon|balloon|float|Toys|E84A5F,E84A5F,9AA0A6
Party Balloon|balloon|float|Toys|F2C94C,F2C94C,9AA0A6
Blue Balloon|balloon|float|Toys|2D9CDB,2D9CDB,9AA0A6
Heart Balloon|heart|float|Toys|FF6FB5
Kite|kite|float|Toys|E84A5F,F2C94C,9AA0A6
Dice|dice|roll|Toys|FFFFFF|dice
Lucky Coin|coin|roll|Toys|F2C94C,D4A017|coin
Magic 8-Ball|orb|roll|Toys|222222,333333|eight
Skateboard|skateboard|ride|Vehicles|E84A5F|skate
Hoverboard|skateboard|ride|Vehicles|56CCF2|hover
Rocket|rocket|ride|Vehicles|F2F2F2,56CCF2,E84A5F|rocket
Pogo Stick|staff|ride|Vehicles|E84A5F,333333|pogo
Toy UFO|ufo|ride|Vehicles|9AA0A6,7DF9FF,F2C94C|ufo
Flying Saucer|ufo|ride|Vehicles|6FCF97,BFEFFF,F2C94C|ufo
Flying Broom|broom|ride|Vehicles|8B5A2B,6B4226|broomfly
Jetpack|rocket|jet|Vehicles|9AA0A6,E84A5F,F2994A
Parachute Pack|umbrella|chute|Vehicles|2D9CDB,2D9CDB,333333
Bomb|bomb|explode|Boom|333333,F2C94C,F2994A|bomb
Cartoon Bomb|bomb|explode|Boom|1F2A44,F2C94C,E84A5F|bomb
Dynamite|dynamite|explode|Boom|E84A5F,E84A5F,F2C94C|bomb
Stink Bomb|bomb|explode|Boom|6FCF97,F2C94C,F2994A|stink
Firework|rocket|explode|Boom|E84A5F,F2C94C,8B5A2B|firework
Party Popper|bottle|explode|Boom|FF6FB5,F2C94C,F2C94C|popper
Top Hat|tophat|wear|Wearables|333333,E84A5F
Magician Hat|tophat|wear|Wearables|222222,9B51E0
Cowboy Hat|tophat|wear|Wearables|8B5A2B,5A3E22
Crown|crown|wear|Wearables|F2C94C,E84A5F,2D9CDB
Tiara|crown|wear|Wearables|E6E6E6,FF6FB5,56CCF2
Party Hat|partyhat|wear|Wearables|FF6FB5,F2C94C,56CCF2
Wizard Hat|partyhat|wear|Wearables|6B2FA0,F2C94C,F2C94C
Sunglasses|glasses|wear|Wearables|333333
Heart Glasses|glasses|wear|Wearables|FF6FB5
Nerd Glasses|glasses|wear|Wearables|FFFFFF
Headphones|headphones|wear|Wearables|333333,E84A5F|dance
Gaming Headset|headphones|wear|Wearables|333333,6FCF97|dance
Torch|torch|light|Light|B5651D,F2994A,F2E14C
Candle|torch|light|Light|F2F2F2,F2994A,F2E14C
Tiki Torch|torch|light|Light|C69C6D,E84A5F,F2C94C
Flashlight|bottle|light|Light|555555,F2F2F2,F2E14C|beam
Lantern|lantern|light|Light|333333,F2C94C,FFF3C4
Glow Stick|bat|light|Light|B6F03C,B6F03C
Sparkler|wand|light|Light|9AA0A6,F2E14C
Lava Lamp|bottle|light|Light|E84A5F,F2994A,333333
Disco Ball|orb|disco|Light|C9D1D9,9AA0A6
Teleportation Portal|portal|portal|Sci-Fi|9B51E0,56CCF2,FFFFFF
Pocket Portal|portal|portal|Sci-Fi|F2994A,2D9CDB,FFFFFF
Wormhole|portal|portal|Sci-Fi|1F2A44,9B51E0,000000
Dimension Door|portal|portal|Sci-Fi|6FCF97,B6F03C,FFFFFF
Time Machine|clock|time|Sci-Fi|9AA0A6
Pocket Watch|clock|time|Sci-Fi|D4AF37
Alarm Clock|clock|time|Tools|E84A5F
Hourglass|hourglass|time|Magic|C08A55,F2D6A0
Magnet|magnet|magnet|Sci-Fi|E84A5F
Super Magnet|magnet|magnet|Sci-Fi|2D9CDB
Force Field Orb|orb|shield|Sci-Fi|56CCF2,BFEFFF
Shield|shield|shield|Action|B0B0B0,2D9CDB,F2C94C
Knight Shield|shield|shield|Action|C9D1D9,E84A5F,F2C94C
Wooden Shield|shield|shield|Action|8B5A2B,C08A55,5A3E22
Trash Can Lid|coin|shield|Action|9AA0A6,7A7A7A
Flower|flower|grow|Nature|FF6FB5,6FCF97,F2C94C
Sunflower|flower|grow|Nature|F2C94C,6FCF97,7B4A2D
Rose|flower|grow|Nature|E84A5F,6FCF97,C0392B
Tulip|flower|grow|Nature|F2994A,6FCF97,F2C94C
Daisy|flower|grow|Nature|FFFFFF,6FCF97,F2C94C
Potted Plant|plant|grow|Nature|C0632B,6FCF97,6B8E23
Cactus|plant|grow|Nature|E0A458,2E8B57,2E8B57
Watering Can|can|grow|Nature|56CCF2
Fishing Rod|rod|fish|Nature|8B5A2B,9AA0A6
Pro Fishing Rod|rod|fish|Nature|333333,E84A5F
Shovel|shovel|dig|Tools|9AA0A6,9AA0A6,8B5A2B
Garden Trowel|shovel|dig|Nature|6FCF97,6FCF97,8B5A2B
Sand Bucket|bucket|dig|Toys|F2C94C,F2C94C,E84A5F
Broom|broom|sweep|Tools|8B5A2B,E0B050
Mop|broom|sweep|Tools|2D9CDB,F2F2F2
Feather Duster|broom|sweep|Tools|5A3E22,FF9BD2
Wrench|wrench|build|Tools|9AA0A6
Screwdriver|pencil|build|Tools|E84A5F,9AA0A6,9AA0A6,E84A5F
Toolbox|gift|build|Tools|E84A5F,E84A5F,9AA0A6
Magnifying Glass|magnify|inspect|Tools|333333,B3ECFF,8B5A2B
Detective Lens|magnify|inspect|Tools|D4AF37,DFF6FF,5A3E22
Spyglass|horn|inspect|Tools|8B5A2B,C69C6D
Key|key|unlock|Tools|F2C94C
Skeleton Key|key|unlock|Magic|9AA0A6
Gift Box|gift|gift|Toys|E84A5F,E84A5F,F2C94C
Mystery Box|gift|gift|Toys|9B51E0,9B51E0,F2C94C
Loot Crate|gift|gift|Toys|C08A55,C08A55,5A3E22
Present|gift|gift|Toys|2D9CDB,2D9CDB,FFFFFF
Heart|heart|heal|Magic|E84A5F
Health Potion|potion|heal|Magic|E84A5F,FFFFFF,8B5A2B
First Aid Kit|gift|heal|Tools|FFFFFF,FFFFFF,E84A5F
Trophy|trophy|trophy|Toys|F2C94C,8B5A2B
Silver Trophy|trophy|trophy|Toys|C9D1D9,333333
Gold Medal|coin|trophy|Toys|F2C94C,E84A5F
Award Star|star|trophy|Toys|F2C94C
Gem|gem|shine|Treasure|56CCF2,B3ECFF
Diamond|gem|shine|Treasure|E6F7FF,FFFFFF
Ruby|gem|shine|Treasure|E84A5F,FF9BAA
Emerald|gem|shine|Treasure|6FCF97,B3F0CF
Gold Coin|coin|shine|Treasure|F2C94C,D4A017
Sign|sign|wave|Toys|C08A55,FFFFFF,8B5A2B|HI!
Protest Sign|sign|wave|Toys|FFFFFF,FFFFFF,8B5A2B|FREE THE CLAWDS
Welcome Sign|sign|wave|Toys|6FCF97,FFFFFF,8B5A2B|WELCOME!
Flag|flag|wave|Toys|E84A5F,FFFFFF,9AA0A6
Pirate Flag|flag|wave|Toys|222222,FFFFFF,8B5A2B
Checkered Flag|flag|wave|Toys|FFFFFF,222222,9AA0A6
White Flag|flag|wave|Toys|FFFFFF,FFFFFF,9AA0A6
Umbrella|umbrella|umbrella|Toys|E84A5F,E84A5F,333333
Parasol|umbrella|umbrella|Toys|FF9BD2,FF9BD2,8B5A2B
`;

  const bases = RAW.trim().split('\n').map((line, i) => {
    const [name, tpl, anim, cat, cols, param] = line.split('|');
    const c = (cols || '').split(',');
    const pal = { a: '#' + c[0], b: '#' + (c[1] || c[0]), c: '#' + (c[2] || c[1] || c[0]), d: '#' + (c[3] || c[2] || c[0]) };
    if (!T[tpl]) throw new Error('missing template ' + tpl);
    return { i, name, tpl, anim, cat, pal, param: param || '' };
  });

  // ---- Modifiers ----
  const MODS = [
    { name: '' },
    { name: 'Golden', a: '#F2C94C', fx: 'sparkle' },
    { name: 'Silver', a: '#C9D1D9', fx: 'glint' },
    { name: 'Rainbow', a: 'rainbow', fx: 'rainbow' },
    { name: 'Cosmic', a: '#6B2FA0', b: '#1F2A44', fx: 'stars' },
    { name: 'Frozen', a: '#9BE3FF', fx: 'snow' },
    { name: 'Flaming', a: '#F2994A', fx: 'fire' },
    { name: 'Electric', a: '#F2E14C', fx: 'zap' },
    { name: 'Haunted', a: '#D8DEE9', fx: 'ghost', alpha: 0.6 },
    { name: 'Neon', a: '#FF3EA5', b: '#39FF14', fx: 'glow' },
    { name: 'Toxic', a: '#7CFC00', fx: 'bubbles' },
    { name: 'Crystal', a: '#B3ECFF', fx: 'glint' },
    { name: 'Shadow', a: '#2B2B3A', b: '#44445A', fx: 'smoke' },
    { name: 'Candy', a: '#FF9BD2', b: '#FFFFFF', fx: 'sparkle' },
    { name: 'Lava', a: '#E8432E', b: '#F2994A', fx: 'fire' },
    { name: 'Ocean', a: '#2D9CDB', fx: 'bubbles' },
    { name: 'Tiny', scale: 0.55 },
    { name: 'Giant', scale: 1.9 },
    { name: 'Mega', scale: 1.4, fx: 'sparkle' },
    { name: 'Ancient', a: '#A08C6B', b: '#7A6A50', fx: 'dust' },
    { name: 'Robo', a: '#9AA0A6', b: '#56CCF2', fx: 'zap' },
    { name: 'Glitched', fx: 'glitch' },
    { name: 'Royal', a: '#7B3FA0', b: '#F2C94C', fx: 'sparkle' },
    { name: 'Wooden', a: '#A0703C', b: '#7B5230' },
    { name: 'Plush', a: '#F7C6D9', b: '#FFFFFF' },
    { name: 'Holographic', a: 'holo', fx: 'glint' },
  ];

  const list = [];
  for (let m = 0; m < MODS.length; m++) {
    for (const b of bases) {
      const mod = MODS[m];
      list.push({ id: b.i * MODS.length + m, base: b, mod, name: (mod.name ? mod.name + ' ' : '') + b.name });
    }
  }

  function hsl(h, s, l) { return `hsl(${((h % 360) + 360) % 360},${s}%,${l}%)`; }

  function colorFor(item, ch, row, t) {
    if (FIXED[ch] && !item.base.pal[ch]) return FIXED[ch];
    if (ch === 'k' || ch === 'w' || ch === 'g') return FIXED[ch];
    const m = item.mod;
    if (ch === 'a' && m.a) {
      if (m.a === 'rainbow') return hsl(row * 40 + t * 200, 85, 60);
      if (m.a === 'holo') return hsl(180 + row * 25 + t * 120, 70, 80);
      return m.a;
    }
    if (ch === 'b' && m.b) return m.b;
    return item.base.pal[ch] || '#ff00ff';
  }

  // Draw an item template. (x,y) = grip point. px = size of one item pixel.
  function draw(ctx, item, x, y, px, t, opts) {
    const tp = T[item.base.tpl];
    const g = tp.g;
    const [gx, gy] = tp.grip;
    const ox = x - (gx + 0.5) * px;
    const oy = y - (gy + 0.5) * px;
    const glitch = item.mod.fx === 'glitch';
    for (let r = 0; r < g.length; r++) {
      const row = g[r];
      let shift = 0;
      if (glitch && Math.random() < 0.15) shift = (Math.random() < 0.5 ? -1 : 1) * px;
      for (let c = 0; c < row.length; c++) {
        const ch = row[c];
        if (ch === '.') continue;
        ctx.fillStyle = (opts && opts.solid) || colorFor(item, ch, r + c * 0.3, t || 0);
        // overlap by a hair to hide seams
        ctx.fillRect(ox + c * px + shift, oy + r * px, px + 0.5, px + 0.5);
      }
    }
  }

  function size(item) { const g = T[item.base.tpl].g; return { w: g[0].length, h: g.length }; }

  const iconCache = new Map();
  function icon(item) {
    if (iconCache.has(item.id)) return iconCache.get(item.id);
    const cv = document.createElement('canvas');
    cv.width = cv.height = 48;
    const ctx = cv.getContext('2d');
    const { w, h } = size(item);
    const px = Math.floor(40 / Math.max(w, h, 6));
    const tp = T[item.base.tpl];
    // center the template
    const cx = 24 - (w * px) / 2 + (tp.grip[0] + 0.5) * px;
    const cy = 24 - (h * px) / 2 + (tp.grip[1] + 0.5) * px;
    draw(ctx, item, cx, cy, px, 0.3);
    const url = cv.toDataURL();
    iconCache.set(item.id, url);
    return url;
  }

  const CATS = ['All', ...Array.from(new Set(bases.map(b => b.cat)))];

  window.ITEMS = { T, bases, MODS, list, draw, icon, size, CATS, colorFor };
})();
