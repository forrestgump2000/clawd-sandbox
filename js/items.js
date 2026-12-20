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
    football: { g: ['..aaa..', '.aaaaa.', 'awwwwwa', '.aaaaa.', '..aaa..'], grip: [3, 4] },
    frisbee: { g: ['..aaaa..', 'abbbbbba', '.aaaaaa.'], grip: [4, 2], horiz: true },
    boomerang: { g: ['aa.....', 'aaa....', '.aaa...', '..aaaa.', '.aaa...', 'aaa....', 'aa.....'], grip: [1, 6] },
    hockey: { g: ['...a.', '...a.', '...a.', '...a.', '...a.', '...a.', '...a.', '...a.', '..aa.', 'aaaa.', 'aaa..'], grip: [3, 2] },
    puck: { g: ['.aaaa.', 'aaaaaa', '.aaaa.'], grip: [3, 1] },
    dumbbell: { g: ['aa.....aa', 'aa.....aa', 'aabbbbbaa', 'aa.....aa', 'aa.....aa'], grip: [4, 2], horiz: true },
    glove: { g: ['.aaaa.', 'aaaaaa', 'aaaaaa', 'aaaaaa', '.bbbb.', '.bbbb.'], grip: [3, 4] },
    paddle: { g: ['.aaa.', 'aaaaa', 'aaaaa', 'aaaaa', '.aaa.', '..b..', '..b..', '..b..'], grip: [2, 7] },
    shuttle: { g: ['a.a.a', 'aaaaa', '.aaa.', '..b..', '.bbb.'], grip: [2, 4] },
    tinyball: { g: ['.a.', 'aaa', '.a.'], grip: [1, 1] },
    pin: { g: ['.aa.', 'aaaa', '.aa.', '.bb.', 'aaaa', 'aaaa', 'aaaa', 'aaaa', '.aa.'], grip: [1, 2] },
    whistle: { g: ['.aaaaa', 'aaaaaa', 'aaa...', '.a....'], grip: [1, 2] },
    rope: { g: ['b.......b', 'b.......b', '.a.....a.', '.a.....a.', '..a...a..', '..a...a..', '...aaa...'], grip: [0, 1] },
    hoop: { g: ['..aaaaaa..', 'aa......aa', 'aa......aa', '..aaaaaa..'], grip: [0, 2] },
    surfboard: { g: ['.aa.', 'aaaa', 'aaaa', 'abba', 'abba', 'aaaa', 'aaaa', 'abba', 'abba', 'aaaa', 'aaaa', '.aa.'], grip: [1, 6] },
    helmet: { g: ['..aaa..', '.aaaaa.', 'aaaaaaa', 'aaaabbb', 'aaa..b.'], grip: [3, 4] },
    bow: { g: ['caa..', 'c.a..', 'c..a.', 'c..a.', 'c..a.', 'c..a.', 'c..a.', 'c.a..', 'caa..'], grip: [3, 4] },
    dart: { g: ['bb.....', '.aaaaak', 'bb.....'], grip: [2, 1], horiz: true },
    foamfinger: { g: ['..a..', '..a..', '..a..', '.aaa.', 'aaaaa', 'aaaaa', 'aaaaa', '.aaa.'], grip: [2, 6] },
    pompom: { g: ['a.a.a', '.aaa.', 'aaaaa', '.aaa.', 'a.a.a', '..b..', '..b..'], grip: [2, 6] },
    banana: { g: ['....b.', '....aa', '...aa.', '..aa..', 'aaa...', '.a....'], grip: [3, 3] },
    carrot: { g: ['.b.b.', '..b..', '.aaa.', '.aaa.', '.aaa.', '..a..', '..a..', '..a..'], grip: [2, 5] },
    hotdog: { g: ['.bbbbbb.', 'acacacaa', 'aaaaaaaa', '.bbbbbb.'], grip: [2, 3], horiz: true },
    taco: { g: ['..ccc..', '.cbcbc.', 'aaaaaaa', 'aaaaaaa', '.aaaaa.'], grip: [3, 4] },
    egg: { g: ['.aa.', 'aaaa', 'aaaa', 'aaaa', '.aa.'], grip: [1, 4] },
    bread: { g: ['.aaaaa.', 'aabbbaa', 'aaaaaaa', 'aaaaaaa'], grip: [3, 3] },
    drumstick: { g: ['.aaa..', 'aaaaa.', 'aaaaa.', '.aaaw.', '....ww', '....w.'], grip: [4, 4] },
    mushroom: { g: ['.aaaa.', 'aawaaa', 'aaaawa', '..bb..', '..bb..', '.bbbb.'], grip: [3, 5] },
    grapes: { g: ['..b..', '.aaa.', 'aaaaa', '.aaa.', '..a..'], grip: [2, 0] },
    strawberry: { g: ['.bbb.', 'aaaaa', 'acaca', '.aaa.', '..a..'], grip: [2, 0] },
    pineapple: { g: ['.b.b.', '..b..', '.aaa.', 'acaca', 'aaaaa', 'acaca', '.aaa.'], grip: [2, 6] },
    choc: { g: ['aaaa', 'abab', 'aaaa', 'abab', 'cccc', 'cccc'], grip: [1, 5] },
    candycane: { g: ['.aw.', 'w..a', '...w', '...a', '...w', '...a', '...w'], grip: [3, 5] },
    cup: { g: ['...c.', '..c..', 'aaaaa', 'abbba', '.aba.', '.aba.', '.aba.', '.aaa.'], grip: [2, 6] },
    teapot: { g: ['...b....', '..aaa...', '.aaaaa.a', 'aaaaaaaa', '.aaaaaa.', '..aaaa..'], grip: [1, 3], horiz: true },
    popsicle: { g: ['.aaa.', 'aaaaa', 'aaaaa', 'aaaaa', '.aaa.', '..b..', '..b..'], grip: [2, 6] },
    fries: { g: ['a.a.a', 'aaaaa', 'aaaaa', 'bbbbb', 'bbbbb', '.bbb.'], grip: [2, 5] },
    bowl: { g: ['..c.c..', '.c.c...', 'bbbbbbb', 'aaaaaaa', '.aaaaa.', '..aaa..'], grip: [3, 5] },
    bell: { g: ['..b..', '.aaa.', '.aaa.', 'aaaaa', 'aaaaa', '..a..'], grip: [2, 0] },
    keys: { g: ['aaaaaaaaaa', 'wkwkwwkwkw', 'wwwwwwwwww', 'aaaaaaaaaa'], grip: [1, 3], horiz: true },
    harmonica: { g: ['aaaaaa', 'bkbkbk', 'aaaaaa'], grip: [0, 1], horiz: true },
    flute: { g: ['aaaaaaaaa', 'akakakaaa'], grip: [1, 1], horiz: true },
    triangle: { g: ['..a..', '.a.a.', 'a...a', 'aaaaa'], grip: [2, 0] },
    tv: { g: ['aaaaaaaa', 'abbbbbba', 'abbbbbba', 'abbbbbba', 'aaaaaaaa', '...aa...', '.aaaaaa.'], grip: [4, 6], horiz: true },
    floppy: { g: ['aaaaaa', 'abbbba', 'abbbba', 'aaaaaa', 'acccca', 'acccca'], grip: [3, 5] },
    battery: { g: ['.bb.', 'aaaa', 'aaaa', 'aaaa', 'cccc', 'cccc'], grip: [1, 5] },
    bulb: { g: ['.aaa.', 'aaaaa', 'aaaaa', '.aaa.', '..b..', '.bbb.', '.bbb.'], grip: [2, 6] },
    fan: { g: ['.aaa.', 'aabaa', 'abbba', 'aabaa', '.aaa.', '..c..', '.ccc.'], grip: [2, 6] },
    vacuum: { g: ['aaaa...', 'aaaa...', 'aaab...', '...b...', '...b...', '...b...', '..bbbb.'], grip: [1, 1] },
    sponge: { g: ['aaaa', 'aaaa', 'bbbb'], grip: [1, 2] },
    plunger: { g: ['..a..', '..a..', '..a..', '..a..', '..a..', '..a..', '.bbb.', 'bbbbb', 'b...b'], grip: [2, 1] },
    tp: { g: ['.aaa.', 'aabaa', 'aaaaa', 'aaaaa', '.aaa.'], grip: [2, 4] },
    cone: { g: ['..a..', '.aba.', '.aaa.', 'abbba', 'aaaaa', 'ccccc'], grip: [2, 5] },
    pillow: { g: ['.aaaaaa.', 'aaaaaaaa', 'aaaaaaaa', '.aaaaaa.'], grip: [4, 3], horiz: true },
    backpack: { g: ['.aaaa.', 'a....a', 'aaaaaa', 'aabbaa', 'aabbaa', 'aaaaaa', 'aaaaaa'], grip: [3, 0] },
    chest: { g: ['.aaaaaa.', 'aaaaaaaa', 'bbbcbbbb', 'aaaaaaaa', 'aaaaaaaa', 'aaaaaaaa'], grip: [4, 5], horiz: true },
    pig: { g: ['.a..a.', 'aaaaaa', 'akaaaa', 'aaaaab', 'aaaaa.', '.a.a..'], grip: [3, 4] },
    bag: { g: ['..b..', '.aaa.', 'aaaaa', 'aacaa', 'aaaaa', '.aaa.'], grip: [2, 0] },
    mirror: { g: ['.aaa.', 'abbba', 'abwba', 'abbba', '.aaa.', '..a..', '..a..', '..a..'], grip: [2, 7] },
    cushion: { g: ['.aaaa.', 'aaaaaa', 'aaaaaa', '.aa...'], grip: [3, 3] },
    plane: { g: ['aaaaaa..', '.aaaaaaa', '..aaaa..', '...aa...'], grip: [3, 2], horiz: true },
    sling: { g: ['a...a', 'a...a', '.a.a.', '..a..', '..a..', '..a..', '..a..'], grip: [2, 5] },
    car: { g: ['..aaa...', '.abbba..', 'aaaaaaaa', 'aaaaaaaa', '.k....k.'], grip: [4, 3] },
    top: { g: ['..a..', '.aaa.', 'aaaaa', '.aaa.', '..a..'], grip: [2, 4] },
    block: { g: ['aaaa', 'abba', 'aaaa'], grip: [1, 2] },
    scroll: { g: ['aaaaa', 'bbbbb', 'bkkkb', 'bbbbb', 'aaaaa'], grip: [0, 2] },
    dog: { g: ['......aa', 'a.....ak', '.aaaaaaa', '.aaaaaa.', '.a.a.a.a'], grip: [3, 4] },
    bunny: { g: ['.a.a.', '.a.a.', 'aaaaa', 'akaka', 'aaaaa', '.aaa.'], grip: [2, 5] },
    frog: { g: ['.k..k.', 'aaaaaa', 'abbbba', 'a.aa.a'], grip: [3, 3] },
    bird: { g: ['..aa..', '.aaka.', 'aaaaab', '.aaaa.', '..c.c.'], grip: [3, 4] },
    dino: { g: ['.....aaa', '.....aka', '....aaaa', 'a..aaaa.', 'aaaaaaa.', '.aaaaa..', '.a...a..'], grip: [3, 6] },
    ghost: { g: ['.aaaa.', 'aaaaaa', 'akaaka', 'aaaaaa', 'aaaaaa', 'aaaaaa', 'a.aa.a'], grip: [3, 6] },
    octopus: { g: ['.aaa.', 'akaka', 'aaaaa', 'a.a.a'], grip: [2, 3] },
    slime: { g: ['..aa..', '.aaaa.', 'akaaka', 'aaaaaa'], grip: [3, 3] },
    cap: { g: ['..aaaa...', '.aaaaaa..', 'aaaaaaabb'], grip: [4, 2] },
    halo: { g: ['.aaaa.', 'a....a', '.aaaa.'], grip: [3, 2] },
    horns: { g: ['a....a', 'aa..aa'], grip: [3, 1] },
    ears: { g: ['a..a', 'a..a', 'a..a', 'a..a'], grip: [2, 3] },
    chefhat: { g: ['.aaaa.', 'aaaaaa', 'aaaaaa', '.aaaa.', '.aaaa.'], grip: [3, 4] },
    mustache: { g: ['aa..aa', 'aaaaaa', 'a....a'], grip: [3, 1] },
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
Baseball Bat|bat|swing|Sports|C69C6D,333333
Cricket Bat|bat|swing|Sports|E6CFA0,2D9CDB
Pool Noodle|bat|swing|Toys|FF7AC6,FF7AC6
Golf Club|staff|golf|Sports|B0B0B0,555555
Tennis Racket|racket|swing|Sports|E84A5F,F2F2F2,333333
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
Soccer Ball|ball|kick|Sports|FFFFFF,333333
Basketball|ball|dribble|Sports|F2994A,333333
Beach Ball|ball|throw|Sports|E84A5F,F2C94C|ball
Tennis Ball|ball|juggle|Sports|D4F03C,FFFFFF
Bowling Ball|ball|bowl|Sports|1F2A44,111111
Baseball|ball|juggle|Sports|FFFFFF,E84A5F
Volleyball|ball|throw|Sports|FFFFFF,2D9CDB|ball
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
Softball|ball|juggle|Sports|F2E14C,E84A5F
Cricket Ball|ball|juggle|Sports|C0392B,FFFFFF
Football|football|throw|Sports|8B4513|ball
Rugby Ball|football|throw|Sports|6B4226|ball
Dodgeball|ball|throw|Sports|E84A5F,C0392B|ball
Kickball|ball|kick|Sports|E84A5F,F2994A
Futsal Ball|ball|kick|Sports|F2E14C,2D9CDB
Frisbee|frisbee|throw|Sports|E84A5F,F2C94C|frisbee
Glow Frisbee|frisbee|throw|Sports|B6F03C,7DF9FF|frisbee
Boomerang|boomerang|throw|Sports|C08A55|boomerang
Hockey Stick|hockey|swing|Sports|8B5A2B
Ice Hockey Stick|hockey|swing|Sports|333333
Hockey Puck|puck|kick|Sports|222222|puck
Field Hockey Ball|tinyball|kick|Sports|FFFFFF
Dumbbell|dumbbell|lift|Sports|333333,9AA0A6
Barbell|dumbbell|lift|Sports|9AA0A6,555555
Kettlebell|bucket|lift|Sports|333333,333333,333333
Medicine Ball|ball|lift|Sports|6B4226,333333
Boxing Gloves|glove|punch|Sports|E84A5F,FFFFFF
Blue Boxing Gloves|glove|punch|Sports|2D9CDB,FFFFFF
Ping Pong Paddle|paddle|swing|Sports|E84A5F,8B5A2B
Pickleball Paddle|paddle|swing|Sports|56CCF2,333333
Badminton Racket|racket|swing|Sports|2D9CDB,F2F2F2,333333
Squash Racket|racket|swing|Sports|333333,F2F2F2,E84A5F
Lacrosse Stick|racket|swing|Sports|FFFFFF,DDDDDD,333333
Shuttlecock|shuttle|juggle|Sports|FFFFFF,E84A5F
Golf Ball|tinyball|juggle|Sports|FFFFFF
Ping Pong Ball|tinyball|juggle|Sports|F2994A
Putter|staff|golf|Sports|9AA0A6,333333
Bowling Pin|pin|juggle|Sports|FFFFFF,E84A5F
Referee Whistle|whistle|whistle|Sports|333333
Coach Whistle|whistle|whistle|Sports|9AA0A6
Jump Rope|rope|jumprope|Sports|E84A5F,333333
Hula Hoop|hoop|hoop|Sports|FF6FB5
Surfboard|surfboard|ride|Sports|56CCF2,F2F2F2|surf
Snowboard|surfboard|ride|Sports|333333,E84A5F|surf
Bodyboard|surfboard|ride|Sports|F2C94C,E84A5F|surf
Football Helmet|helmet|wear|Sports|2D9CDB,FFFFFF
Bike Helmet|helmet|wear|Sports|6FCF97,333333
Ski Goggles|glasses|wear|Sports|56CCF2
Archery Bow|bow|shoot|Sports|8B5A2B,8B5A2B,DDDDDD|arrow
Darts|dart|throw|Sports|E84A5F,333333|dart
Foam Finger|foamfinger|wave|Sports|2D9CDB|WE'RE #1
Pom Poms|pompom|wave|Sports|F2C94C,8B5A2B|GO TEAM!
Stopwatch|clock|time|Sports|333333
Sports Bottle|bottle|drink|Sports|2D9CDB,56CCF2,FFFFFF
Protein Shake|cup|drink|Sports|F2D6A0,FFFFFF,6B4226|grow
Banana|banana|eat|Food|F2E14C,6B4226
Carrot|carrot|eat|Food|F2994A,6FCF97
Hot Dog|hotdog|eat|Food|C0392B,E0A458,F2C94C
Corn Dog|hotdog|eat|Food|E0A458,C08A55,E84A5F
Taco|taco|eat|Food|F2C94C,6FCF97,E84A5F
Egg|egg|eat|Food|FFFFFF
Easter Egg|egg|eat|Food|FF9BD2
Marshmallow|egg|eat|Food|FAFAFA
Dumpling|egg|eat|Food|F2EAD8
Bread Loaf|bread|eat|Food|E0A458,F2D6A0
Croissant|bread|eat|Food|E8A84A,C0632B
Baguette|bat|swing|Food|E0A458,C08A55
Drumstick|drumstick|eat|Food|C0632B
Red Mushroom|mushroom|eat|Food|E84A5F,F2D6A0|grow
Blue Mushroom|mushroom|eat|Food|2D9CDB,F2D6A0|shrink
Grapes|grapes|eat|Food|8E44AD,6FCF97
Green Grapes|grapes|eat|Food|8BD45A,6B4226
Strawberry|strawberry|eat|Food|E84A5F,6FCF97,FFF3C4
Pineapple|pineapple|eat|Food|F2C94C,6FCF97,C08A55
Chocolate Bar|choc|eat|Food|6B4226,7B4A2D,E84A5F
Candy Cane|candycane|eat|Food|E84A5F
Popsicle|popsicle|eat|Food|56CCF2,C08A55
Fudge Pop|popsicle|eat|Food|6B4226,C08A55
French Fries|fries|eat|Food|F2E14C,E84A5F
Ramen Bowl|bowl|eat|Food|E84A5F,F2D6A0,F2F2F2
Salad Bowl|bowl|eat|Food|8B5A2B,6FCF97,E84A5F
Cereal Bowl|bowl|eat|Food|FFFFFF,F2C94C,FFFFFF
Bagel|donut|eat|Food|E0A458,E0A458,F2D6A0
Pretzel|donut|eat|Food|C0632B,C0632B,FFFFFF
Pancake Stack|burger|eat|Food|F2D6A0,E0A458,F2C94C,8B5A2B
Nachos|pizza|eat|Food|F2C94C,E0A458,6FCF97
Cherry|fruit|eat|Food|C0392B,6FCF97,6FCF97
Pear|fruit|eat|Food|B6F03C,6FCF97,6B4226
Coconut|ball|eat|Food|6B4226,FFFFFF
Gummy Bear|teddy|eat|Food|6FCF97,B6F03C
Milkshake|cup|drink|Food|FF9BD2,FFFFFF,E84A5F
Bubble Tea|cup|drink|Food|F2D6A0,333333,FF9BD2
Soda Cup|cup|drink|Food|E84A5F,FFFFFF,FFFFFF
Teapot|teapot|drink|Food|FFFFFF,2D9CDB
Bubble Gum|coin|gum|Food|FF9BD2,FFFFFF
Violin|guitar|music|Music|8B4513,333333,333333
Cello|guitar|music|Music|5A3E22,222222,222222
Bell|bell|music|Music|F2C94C,8B5A2B
Jingle Bell|bell|music|Music|E84A5F,6FCF97
Piano Keys|keys|music|Music|333333
Synthesizer|keys|music|Music|9AA0A6
Harmonica|harmonica|music|Music|C9D1D9,555555
Flute|flute|music|Music|C9D1D9
Recorder|flute|music|Music|F2F2F2
Triangle|triangle|music|Music|C9D1D9
Cymbal|coin|music|Music|D4AF37,B8912A
Vinyl Record|coin|music|Music|222222,E84A5F
Kazoo|horn|music|Music|F2994A,F2994A
Turntable|camera|disco|Music|333333,9AA0A6,E84A5F
Megaphone|horn|shout|Tools|F2F2F2,E84A5F
Air Horn|bottle|shout|Tools|E84A5F,F2F2F2,333333
Teleport Remote|phone|teleremote|Sci-Fi|333333,E84A5F
Retro TV|tv|type|Tech|8B5A2B,6FCF97
Monitor|tv|type|Tech|333333,56CCF2
VR Goggles|glasses|wear|Tech|333333
Drone|ufo|ride|Tech|333333,9AA0A6,E84A5F|ufo
Floppy Disk|floppy|type|Tech|2D9CDB,F2F2F2,9AA0A6
Battery|battery|charge|Tech|333333,9AA0A6,F2994A
Power Cell|battery|charge|Sci-Fi|6FCF97,F2F2F2,333333
Lightbulb|bulb|light|Light|F2E14C,9AA0A6
Glowing Mushroom|mushroom|light|Light|7DF9FF,F2F2F2
Firefly Jar|potion|light|Light|B6F03C,FFFFFF,8B5A2B
Neon Sign|sign|wave|Light|FF3EA5,1F2A44,FF3EA5|OPEN 24/7
Weather Machine|laptop|weather|Sci-Fi|56CCF2,FFFFFF,9AA0A6
Snow Globe|orb|weather|Magic|BFEFFF,FFFFFF|snow
Rain Stick|staff|weather|Magic|C08A55,6FCF97|rain
Sun Orb|orb|weather|Magic|F2C94C,F2994A|sun
Black Hole Generator|orb|blackhole|Sci-Fi|1F2A44,9B51E0
Gravity Gun|raygun|shoot|Sci-Fi|F2994A,333333|gravity
Tickle Ray|raygun|shoot|Sci-Fi|FF9BD2,FFFFFF|tickle
Sleep Ray|raygun|shoot|Sci-Fi|9B51E0,BFEFFF|sleep
Plasma Cannon|blaster|shoot|Sci-Fi|9B51E0,7DF9FF,333333|laser
Portal Gun|raygun|portal|Sci-Fi|F2F2F2,2D9CDB
Space Helmet|helmet|wear|Sci-Fi|FFFFFF,56CCF2
Robot Helmet|helmet|wear|Sci-Fi|9AA0A6,E84A5F
Leaf Blower|blaster|blow|Tools|F2994A,333333,333333
Desk Fan|fan|blow|Tools|9AA0A6,56CCF2,333333
Hair Dryer|blaster|blow|Tools|FF9BD2,333333,333333
Fire Extinguisher|bottle|blow|Tools|E84A5F,333333,333333|foam
Vacuum|vacuum|sweep|Tools|E84A5F,333333
Sponge|sponge|sweep|Tools|F2E14C,6FCF97
Plunger|plunger|smash|Tools|C08A55,E84A5F
Toilet Paper|tp|throw|Tools|FFFFFF,DDDDDD|tp
Traffic Cone|cone|wear|Tools|F2994A,FFFFFF,333333
Duct Tape|donut|build|Tools|9AA0A6,9AA0A6,9AA0A6
Snow Shovel|shovel|dig|Tools|2D9CDB,2D9CDB,333333
Pillow|pillow|sleep|Toys|FFFFFF
Blanket|pillow|sleep|Toys|9B51E0
Backpack|backpack|pull|Toys|E84A5F,333333
Hiking Pack|backpack|pull|Toys|6B8E23,5A3E22
Treasure Chest|chest|chest|Treasure|8B5A2B,5A3E22,F2C94C
Piggy Bank|pig|chest|Treasure|FF9BD2
Money Bag|bag|shine|Treasure|C69C6D,8B5A2B,F2C94C
Scepter|wand|magic|Treasure|D4AF37,E84A5F
Pearl|tinyball|shine|Treasure|FFF8F0
Mirror|mirror|mirror|Toys|C9D1D9,BFEFFF
Magic Mirror|mirror|magic|Magic|9B51E0,C9A0FF
Banana Peel|banana|trap|Toys|F2E14C,6B4226|peel
Marbles|tinyball|trap|Toys|56CCF2|marbles
Whoopee Cushion|cushion|prank|Toys|FF6FB5|pffft
Rubber Chicken|duck|prank|Toys|F2E14C,E84A5F|squawk
Joy Buzzer|coin|prank|Toys|E84A5F,9AA0A6|bzzt
Paper Airplane|plane|throw|Toys|FFFFFF|plane
Slingshot|sling|shoot|Toys|8B5A2B|pebble
Squirt Flower|flower|shoot|Toys|FF6FB5,6FCF97,F2C94C|water
Toy Car|car|pet|Toys|E84A5F,BFEFFF
RC Car|car|pet|Toys|2D9CDB,F2C94C
Spinning Top|top|juggle|Toys|E84A5F
Toy Block|block|build|Toys|2D9CDB,F2C94C
Pinwheel|staff|wave|Toys|F2C94C,FF6FB5
Spell Scroll|scroll|magic|Magic|C08A55,F2D6A0
Cauldron|bucket|magic|Magic|333333,333333,6FCF97
Magic Lamp|teapot|magic|Magic|D4AF37,F2C94C
Four-Leaf Clover|flower|magic|Magic|6FCF97,2E8B57,6FCF97
Lucky Horseshoe|magnet|roll|Magic|9AA0A6|coin
Quill|pencil|write|Art|F2F2F2,D4AF37,F2F2F2,1F2A44
Magic Carpet|skateboard|ride|Magic|E84A5F|hover
Kick Scooter|skateboard|ride|Vehicles|6FCF97|skate
Roller Skates|skateboard|ride|Vehicles|FF9BD2|skate
Puppy|dog|pet|Pets|C08A55
Dalmatian|dog|pet|Pets|FFFFFF
Bunny|bunny|pet|Pets|F2F2F2
Brown Bunny|bunny|pet|Pets|A0703C
Frog|frog|pet|Pets|6FCF97,F2E14C
Parrot|bird|pet|Pets|E84A5F,F2C94C,F2994A
Bluebird|bird|pet|Pets|2D9CDB,F2C94C,F2994A
Penguin|bird|pet|Pets|333333,F2994A,F2994A
Baby Dino|dino|pet|Pets|6FCF97
Baby Dragon|dino|pet|Pets|E84A5F
Pet Ghost|ghost|pet|Pets|F2F2F2
Hamster|cat|pet|Pets|E0A458
Octopus|octopus|pet|Pets|FF6FB5
Pet Slime|slime|pet|Pets|7CFC00
Pet Rock|gem|pet|Pets|9AA0A6,7A7A7A
Baseball Cap|cap|wear|Wearables|E84A5F,333333
Bucket Hat|helmet|wear|Wearables|F2D6A0,C08A55
Beanie|helmet|wear|Wearables|2D9CDB,2D9CDB
Halo|halo|wear|Wearables|F2E14C
Devil Horns|horns|wear|Wearables|E84A5F
Bunny Ears|ears|wear|Wearables|FFFFFF
Cat Ears|horns|wear|Wearables|333333
Chef Hat|chefhat|wear|Wearables|FFFFFF
Pirate Hat|tophat|wear|Wearables|222222,FFFFFF
Flower Crown|crown|wear|Wearables|6FCF97,FF6FB5,F2C94C
Mustache|mustache|wear|Wearables|5A3E22
Fancy Mustache|mustache|wear|Wearables|1a1a1a
Seashell|coin|shine|Nature|FFD6C2,FFB3A0
Pinecone|fruit|grow|Nature|8B5A2B,6B4226,6B4226
Acorn|fruit|grow|Nature|A0703C,6B4226,5A3E22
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

  // roles used by multi-Clawd sports games
  const ROLES = {
    'Baseball Bat': 'bat', 'Cricket Bat': 'bat', Baseball: 'baseball', Softball: 'baseball', 'Cricket Ball': 'baseball',
    'Tennis Racket': 'racket', 'Badminton Racket': 'racket', 'Ping Pong Paddle': 'racket', 'Pickleball Paddle': 'racket', 'Squash Racket': 'racket', 'Lacrosse Stick': 'racket',
    'Hockey Stick': 'stick', 'Ice Hockey Stick': 'stick', 'Boxing Gloves': 'gloves', 'Blue Boxing Gloves': 'gloves',
    Football: 'ball', 'Rugby Ball': 'ball', Frisbee: 'ball', 'Glow Frisbee': 'ball', Volleyball: 'ball', 'Beach Ball': 'ball', Basketball: 'ball', 'Soccer Ball': 'ball', Dodgeball: 'ball', Kickball: 'ball',
  };
  for (const b of bases) b.sport = ROLES[b.name] || '';
  const CATS = ['All', ...Array.from(new Set(bases.map(b => b.cat)))];

  window.ITEMS = { T, bases, MODS, list, draw, icon, size, CATS, colorFor, byName: n => list.find(i => i.name === n) };
})();
