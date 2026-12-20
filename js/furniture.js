/* Clawd Sandbox — furniture catalog.
 * ~150 hand-made pixel furniture pieces x 20 styles = 3,000 pieces.
 * Each piece is a list of rectangles on a grid of "furniture pixels" (half a Clawd pixel).
 * Rect format: "x,y,w,h,slot" with the origin at the top-left of a W x H box that stands on the floor.
 * Lowercase slots are drawn behind a Clawd using the piece, UPPERCASE slots in front of it
 * (blankets, bathtub sides, box fronts...).
 */
(function () {
  'use strict';

  // fixed colors; a/b/d/h come from the style's main color, c/e from its fabric color
  const FIXED = {
    m: '#A7ADB3', n: '#5F6368', w: '#FFFFFF', x: '#ECE9E2', k: '#2B2B2B', g: '#BFE6FF', s: '#1D2B53',
    y: '#F2C94C', r: '#E84A5F', o: '#EF6A4C', p: '#FF9BD2', u: '#4A7BF7', l: '#2EBD6B', j: '#1E7A45',
    t: '#8B5A2B', z: '#5A3A22', q: '#9B51E0', i: '#56CCF2', f: '#F2994A', v: '#FFE8B0',
  };

  const STYLES = [
    { name: 'Oak', a: '#C8955A', c: '#E8DCC8' },
    { name: 'Walnut', a: '#7A4E2D', c: '#2E7D4F' },
    { name: 'Pine', a: '#E3C08D', c: '#8FC8F2' },
    { name: 'Cherry', a: '#A0482C', c: '#F2C94C' },
    { name: 'Ebony', a: '#3B2A20', c: '#C9A0FF' },
    { name: 'Bamboo', a: '#D9C27A', c: '#8FE3B8' },
    { name: 'Snow White', a: '#F4F4F2', c: '#9AA0A6' },
    { name: 'Midnight', a: '#2E2E30', c: '#E84A5F' },
    { name: 'Clawd Orange', a: '#EF6A4C', c: '#FFD9CF' },
    { name: 'Bubblegum', a: '#FF9BD2', c: '#FFFFFF' },
    { name: 'Mint', a: '#8FE3B8', c: '#2EBD6B' },
    { name: 'Sky', a: '#8FC8F2', c: '#2D9CDB' },
    { name: 'Sunny', a: '#F2C94C', c: '#F2994A' },
    { name: 'Navy', a: '#2D3E6E', c: '#F2C94C' },
    { name: 'Royal Gold', a: '#E6B422', c: '#9B51E0', fx: 'sparkle' },
    { name: 'Neon', a: '#1C1C24', c: '#FF2EC4', fx: 'neon' },
    { name: 'Ice', a: '#CDEFFF', c: '#FFFFFF', fx: 'ice' },
    { name: 'Gingerbread', a: '#B5713A', c: '#FFFFFF', fx: 'cookie' },
    { name: 'Marble', a: '#ECECEC', c: '#B8B8B8' },
    { name: 'Haunted', a: '#6B6B80', c: '#B9B9D6', fx: 'haunted' },
  ];

  // [name, category, use, W, H, rects, options]
  // options: spots [[dx, h]] (seat/lie spots, in furniture pixels from the center / floor),
  //          top (height of a surface Clawds can land on), bouncy, give (item category), fx, kind
  const B = [
    // ---------------- Seating ----------------
    ['Chair', 'Seating', 'sit', 20, 24, '3,0,14,11,a 3,0,14,1,h 5,2,2,8,b 9,2,2,8,b 13,2,2,8,b 0,11,20,3,a 0,11,20,1,h 0,14,20,1,b 1,15,3,9,d 16,15,3,9,d', { spots: [[0, 13]] }],
    ['Stool', 'Seating', 'sit', 16, 16, '0,0,16,3,c 0,3,16,1,e 2,4,2,12,d 12,4,2,12,d 3,11,10,1,d', { spots: [[0, 16]], top: 16 }],
    ['Bar Stool', 'Seating', 'spin', 16, 28, '0,0,16,3,c 0,3,16,1,e 7,4,2,20,m 4,16,8,1,m 3,24,10,2,n 2,26,12,2,a', { spots: [[0, 28]] }],
    ['Armchair', 'Seating', 'sit', 30, 24, '4,0,22,12,c 6,2,1,8,e 15,2,1,8,e 23,2,1,8,e 0,6,5,13,a 25,6,5,13,a 0,6,5,1,h 25,6,5,1,h 5,12,20,4,c 5,15,20,1,e 0,17,30,4,a 0,20,30,1,b 1,21,3,3,d 26,21,3,3,d', { spots: [[0, 12]], bouncy: 0.6 }],
    ['Sofa', 'Seating', 'sit', 54, 24, '4,0,46,12,c 15,3,1,6,e 27,3,1,6,e 39,3,1,6,e 0,6,6,13,a 48,6,6,13,a 0,6,6,1,h 48,6,6,1,h 6,12,20,4,c 28,12,20,4,c 26,12,2,4,e 6,15,42,1,e 0,17,54,4,a 0,20,54,1,b 2,21,3,3,d 49,21,3,3,d', { spots: [[-11, 12], [11, 12]], bouncy: 0.7 }],
    ['Big Couch', 'Seating', 'sit', 74, 24, '4,0,66,12,c 16,3,1,6,e 28,3,1,6,e 40,3,1,6,e 52,3,1,6,e 0,6,6,13,a 68,6,6,13,a 0,6,6,1,h 68,6,6,1,h 6,12,20,4,c 27,12,20,4,c 48,12,20,4,c 6,15,62,1,e 0,17,74,4,a 0,20,74,1,b 2,21,3,3,d 69,21,3,3,d', { spots: [[-21, 12], [0, 12], [21, 12]], bouncy: 0.7 }],
    ['Loveseat', 'Seating', 'sit', 40, 24, '4,0,32,12,c 0,6,6,13,a 34,6,6,13,a 0,6,6,1,h 34,6,6,1,h 6,12,14,4,c 20,12,14,4,c 6,15,28,1,e 0,17,40,4,a 0,20,40,1,b 2,21,3,3,d 35,21,3,3,d 17,3,2,1,r 21,3,2,1,r 17,4,6,1,r 18,5,4,1,r 19,6,2,1,r', { spots: [[-7, 12], [7, 12]], bouncy: 0.6, love: true }],
    ['Bench', 'Seating', 'sit', 42, 14, '0,0,42,3,a 0,0,42,1,h 0,3,42,1,b 3,4,3,10,d 36,4,3,10,d 6,9,30,1,d', { spots: [[-10, 14], [10, 14]], top: 14 }],
    ['Park Bench', 'Seating', 'sit', 46, 24, '4,0,2,24,n 40,0,2,24,n 0,0,46,2,a 0,3,46,2,a 0,6,46,2,a 0,11,46,2,a 0,11,46,1,h 0,13,46,1,b 1,10,4,1,n 41,10,4,1,n', { spots: [[-11, 13], [11, 13]] }],
    ['Rocking Chair', 'Seating', 'rock', 24, 26, '5,0,14,12,a 5,0,14,1,h 7,1,1,10,b 10,1,1,10,b 13,1,1,10,b 16,1,1,10,b 3,12,18,3,a 3,15,18,1,b 4,16,2,7,d 18,16,2,7,d 0,23,24,2,d 0,21,2,2,d 22,21,2,2,d', { spots: [[0, 14]] }],
    ['Office Chair', 'Seating', 'spin', 22, 26, '4,0,14,11,c 4,10,14,1,e 10,11,2,2,n 0,12,2,5,n 20,12,2,5,n 2,13,18,4,c 2,16,18,1,e 10,17,2,5,n 3,22,16,2,a 2,24,3,2,k 10,24,3,2,k 17,24,3,2,k', { spots: [[0, 13]] }],
    ['Gaming Chair', 'Seating', 'spin', 24, 32, '5,0,14,18,k 7,0,2,18,a 15,0,2,18,a 9,2,6,4,a 9,3,6,2,w 3,10,3,8,k 18,10,3,8,k 3,18,18,4,k 5,18,14,1,a 11,22,2,4,n 4,26,16,2,n 3,28,3,3,k 11,28,3,3,k 18,28,3,3,k', { spots: [[0, 14]] }],
    ['Beanbag', 'Seating', 'squish', 26, 12, '6,0,14,2,c 2,2,22,3,c 0,5,26,5,c 0,9,26,2,e 2,11,22,1,e 7,2,3,1,x', { spots: [[0, 7]], bouncy: 0.8 }],
    ['Throne', 'Seating', 'royal', 30, 40, '5,0,3,3,y 13,0,4,3,y 22,0,3,3,y 5,3,20,24,a 5,3,20,1,y 8,5,14,18,c 14,1,2,2,r 0,17,6,11,a 24,17,6,11,a 0,17,6,1,y 24,17,6,1,y 6,27,18,3,c 6,30,18,1,e 4,31,22,5,a 4,31,22,1,y 4,36,4,4,d 22,36,4,4,d', { spots: [[0, 13]] }],
    ['Toilet', 'Bath', 'toilet', 20, 24, '3,0,14,9,w 3,8,14,1,x 13,2,3,1,m 1,11,18,2,a 1,13,18,1,b 4,14,12,6,w 4,14,12,1,x 6,20,8,4,w', { spots: [[0, 13]] }],
    ['Massage Chair', 'Seating', 'massage', 28, 30, '6,0,16,16,c 8,2,12,1,e 8,5,12,1,e 8,8,12,1,e 8,11,12,1,e 2,12,5,10,a 21,12,5,10,a 6,16,16,4,c 4,20,20,6,a 4,20,20,1,h 6,26,16,4,d 12,22,4,2,u', { spots: [[0, 14]] }],
    ['Rocking Horse', 'Play', 'rock', 28, 24, '7,6,14,6,a 7,11,14,1,b 19,0,6,9,a 24,4,2,3,a 18,0,2,7,c 22,2,1,1,k 20,0,1,1,b 3,6,4,5,c 10,5,7,2,r 8,12,2,7,a 18,12,2,7,a 1,19,26,2,d 0,17,2,2,d 26,17,2,2,d', { spots: [[-1, 18]] }],
    ['Swing Set', 'Play', 'swing', 42, 46, '0,0,42,2,n 1,2,2,44,n 39,2,2,44,n 0,44,4,2,n 38,44,4,2,n 15,2,1,30,m 26,2,1,30,m 13,32,16,2,a 13,34,16,1,b', { spots: [[0, 12]] }],
    ['Seesaw', 'Play', 'seesaw', 58, 14, '25,8,8,6,r 27,6,4,2,n 0,6,58,2,a 0,6,58,1,h 0,8,58,1,b 1,3,3,3,n 54,3,3,3,n', { spots: [[-24, 8], [24, 8]] }],
    ['Toadstool', 'Seating', 'sit', 20, 18, '0,0,20,6,a 3,1,3,2,w 12,2,4,2,w 8,3,3,2,w 0,6,20,1,b 6,7,8,11,x 6,7,8,1,m', { spots: [[0, 18]], top: 18 }],
    ['Picnic Table', 'Tables', 'sit', 50, 20, '0,0,50,3,a 0,0,50,1,h 0,3,50,1,b 8,4,3,16,d 39,4,3,16,d 0,12,50,2,a 0,14,50,1,b', { spots: [[-15, 8], [15, 8]], top: 20 }],

    // ---------------- Beds ----------------
    ['Bed', 'Beds', 'lie', 58, 26, '0,0,5,26,a 0,0,5,1,h 53,10,5,16,a 53,10,5,1,h 5,12,48,5,x 6,9,11,4,w 6,12,11,1,x 5,17,48,3,a 5,20,48,1,b 6,21,3,5,d 49,21,3,5,d 20,11,33,7,C 20,11,33,1,E 20,17,33,1,E', { spots: [[6, 14]], bouncy: 1 }],
    ['Bunk Bed', 'Beds', 'lie', 50, 48, '0,0,3,48,a 47,0,3,48,a 3,8,44,1,a 3,14,44,4,x 3,18,44,2,a 4,11,9,3,w 18,13,29,6,C 18,13,29,1,E 3,36,44,4,x 3,40,44,2,a 4,33,9,3,w 18,35,29,6,C 18,35,29,1,E 40,20,1,16,d 45,20,1,16,d 40,24,6,1,d 40,29,6,1,d', { spots: [[6, 34], [6, 12]], bouncy: 0.8 }],
    ['Canopy Bed', 'Beds', 'lie', 60, 50, '0,0,3,50,a 57,0,3,50,a 0,0,60,4,c 0,4,60,2,e 3,6,4,16,c 53,6,4,16,c 3,36,54,5,x 4,33,11,4,w 3,41,54,3,a 4,44,3,6,d 53,44,3,6,d 20,35,37,7,C 20,35,37,1,E', { spots: [[8, 14]], bouncy: 1 }],
    ['Crib', 'Beds', 'lie', 40, 28, '0,0,3,28,a 37,0,3,28,a 3,2,34,2,a 3,16,34,3,x 3,19,34,3,a 3,4,34,1,A 5,4,1,12,A 10,4,1,12,A 15,4,1,12,A 20,4,1,12,A 25,4,1,12,A 30,4,1,12,A 35,4,1,12,A 4,22,3,6,d 33,22,3,6,d', { spots: [[0, 12]], baby: true }],
    ['Hammock', 'Beds', 'lie', 58, 30, '0,0,3,30,t 55,0,3,30,t 3,4,6,1,m 49,4,6,1,m 9,5,4,2,c 45,5,4,2,c 13,7,32,3,c 13,10,32,1,e 16,9,26,3,C 16,11,26,1,E', { spots: [[0, 21]], sway: true }],
    ['Futon', 'Beds', 'lie', 50, 16, '0,0,50,8,c 0,7,50,1,e 3,2,10,4,w 2,8,46,3,a 2,8,46,1,h 2,11,3,5,d 45,11,3,5,d', { spots: [[-4, 16]], bouncy: 0.9 }],
    ['Waterbed', 'Beds', 'lie', 54, 18, '0,0,4,18,a 50,4,4,14,a 4,8,46,6,i 4,8,46,1,g 6,10,30,1,g 6,5,9,3,w 4,14,46,4,a 4,14,46,1,h', { spots: [[-6, 10]], bouncy: 1.2, wobble: true }],
    ['Pet Bed', 'Beds', 'lie', 32, 10, '0,2,32,8,c 2,0,28,3,c 4,4,24,4,e 0,8,32,2,e', { spots: [[0, 6]], bouncy: 0.5 }],
    ['Sleeping Bag', 'Beds', 'lie', 44, 6, '0,1,10,5,w 10,1,34,5,C 10,1,34,1,E 10,3,34,1,E', { spots: [[5, 3]] }],
    ['Coffin', 'Beds', 'coffin', 50, 16, '0,4,50,8,a 0,4,50,1,h 2,12,46,4,a 2,0,46,4,b 4,2,42,2,r 22,6,2,6,y 19,8,8,2,y', { spots: [[0, 12]] }],

    // ---------------- Bath ----------------
    ['Bathtub', 'Bath', 'soak', 48, 22, '2,4,44,3,i 2,4,44,1,g 42,0,2,6,m 38,0,6,2,m 0,6,48,12,A 0,6,48,1,H 0,11,48,2,B 3,18,4,4,y 41,18,4,4,y', { spots: [[-10, 9], [10, 9]], bubbles: true }],
    ['Hot Tub', 'Bath', 'soak', 54, 18, '2,2,50,3,i 2,2,50,1,g 0,4,54,14,A 0,4,54,1,H 0,9,54,1,B 0,14,54,1,B', { spots: [[-16, 7], [0, 7], [16, 7]], bubbles: true }],
    ['Kiddie Pool', 'Bath', 'soak', 46, 8, '2,0,42,3,i 2,0,42,1,g 0,2,46,6,A 0,2,46,1,H 0,5,46,1,Y', { spots: [[-10, 4], [10, 4]] }],
    ['Ball Pit', 'Play', 'soak', 50, 18, '2,1,4,4,r 6,2,4,3,y 10,0,4,4,u 14,2,4,3,l 18,1,4,4,p 22,2,4,3,r 26,0,4,4,y 30,2,4,3,u 34,1,4,4,l 38,2,4,3,q 42,0,4,4,r 46,2,4,3,y 0,4,50,14,A 0,4,50,1,H', { spots: [[-12, 7], [0, 7], [12, 7]], balls: true }],
    ['Sink', 'Bath', 'wash', 26, 26, '11,0,3,9,m 11,0,7,2,m 16,2,2,2,m 0,8,26,4,a 0,8,26,1,h 4,12,18,6,w 9,18,8,8,w 9,18,8,1,x'],
    ['Shower', 'Bath', 'shower', 26, 50, '0,0,3,50,m 3,0,16,2,m 17,2,4,3,m 14,5,10,2,n 0,48,26,2,a 3,8,10,40,C 3,8,10,1,E 5,8,1,40,E 9,8,1,40,E', { spots: [[6, 2]] }],
    ['Bubble Bath', 'Bath', 'soak', 48, 24, '4,0,8,4,w 14,1,10,4,w 28,0,8,4,w 38,2,6,3,w 2,4,44,4,w 2,6,44,1,i 0,8,48,12,A 0,8,48,1,H 0,13,48,2,B 3,20,4,4,y 41,20,4,4,y', { spots: [[-10, 9], [10, 9]], bubbles: true }],

    // ---------------- Tables ----------------
    ['Dining Table', 'Tables', 'table', 50, 18, '0,0,50,3,a 0,0,50,1,h 0,3,50,1,b 6,4,38,2,b 3,4,3,14,d 44,4,3,14,d', { top: 18 }],
    ['Coffee Table', 'Tables', 'table', 38, 13, '16,0,4,2,w 0,2,38,3,a 0,2,38,1,h 0,5,38,1,b 2,6,3,7,d 33,6,3,7,d 5,9,28,1,d', { top: 11 }],
    ['Desk', 'Tables', 'study', 44, 22, '0,0,44,3,a 0,0,44,1,h 0,3,44,1,b 1,4,3,18,d 28,4,15,18,a 29,6,13,5,b 29,13,13,5,b 34,8,3,1,y 34,15,3,1,y', { top: 22 }],
    ['Computer Desk', 'Tables', 'computer', 44, 34, '14,0,16,11,k 15,1,14,9,s 21,11,2,3,n 18,13,8,1,n 10,12,10,2,m 0,14,44,3,a 0,14,44,1,h 0,17,44,1,b 1,18,3,16,d 40,18,3,16,d 32,20,7,12,n 33,22,5,1,l', { screen: [15, 1, 14, 9] }],
    ['Kitchen Counter', 'Kitchen', 'cook', 44, 24, '0,0,44,3,x 0,3,44,21,a 1,5,20,8,b 23,5,20,8,b 1,15,20,8,b 23,15,20,8,b 9,8,4,1,m 31,8,4,1,m 9,18,4,1,m 31,18,4,1,m', { top: 24, give: 'Food' }],
    ['Pool Table', 'Games', 'pool', 60, 22, '0,0,60,5,j 2,1,56,3,l 0,0,3,3,k 57,0,3,3,k 28,0,4,2,k 10,2,2,1,w 40,2,2,1,r 44,2,2,1,y 47,3,2,1,u 0,5,60,5,a 0,5,60,1,h 2,10,5,12,d 53,10,5,12,d 26,10,8,8,d', { top: 22 }],
    ['Ping Pong Table', 'Games', 'pingpong', 60, 20, '29,0,2,6,w 0,3,60,3,a 0,3,60,1,h 29,3,2,3,w 0,6,60,1,w 4,7,3,13,n 53,7,3,13,n 20,10,20,1,n', { top: 17 }],
    ['Foosball Table', 'Games', 'foosball', 48, 24, '0,4,48,8,a 0,4,48,1,h 2,6,44,5,l 10,2,1,12,m 20,2,1,12,m 28,2,1,12,m 38,2,1,12,m 9,7,3,3,r 19,7,3,3,u 27,7,3,3,r 37,7,3,3,u 3,12,4,12,d 41,12,4,12,d'],
    ['Air Hockey', 'Games', 'airhockey', 54, 20, '10,0,4,2,r 40,0,4,2,u 0,2,54,5,a 0,2,54,1,h 2,3,50,3,w 26,3,2,3,r 0,7,54,4,b 3,11,4,9,d 47,11,4,9,d', { top: 18 }],
    ['Workbench', 'Tables', 'build', 46, 24, '6,0,8,4,m 6,0,2,2,n 30,1,10,3,r 34,0,2,1,k 0,4,46,4,a 0,4,46,1,h 2,8,3,16,d 41,8,3,16,d 2,16,42,2,b', { give: 'Tools' }],
    ['Nightstand', 'Storage', 'drawer', 18, 16, '0,0,18,3,a 0,0,18,1,h 1,3,16,11,a 2,4,14,4,b 2,9,14,4,b 8,6,2,1,y 8,11,2,1,y 2,14,3,2,d 13,14,3,2,d', { top: 16, give: 'any' }],
    ['Poker Table', 'Games', 'cards', 46, 18, '0,0,46,4,j 2,1,42,2,l 18,1,3,2,w 22,1,3,2,w 26,1,3,2,r 0,4,46,2,a 0,4,46,1,h 20,6,6,10,d 14,16,18,2,d', { top: 18 }],
    ['Lemonade Stand', 'Kitchen', 'lemonade', 40, 40, '0,0,40,4,y 0,4,40,2,w 2,6,2,18,a 36,6,2,18,a 0,22,40,4,a 0,22,40,1,h 2,26,36,14,a 4,29,32,8,w 8,31,24,1,y 8,33,24,1,y 6,18,6,4,g 7,19,4,3,y 26,18,6,4,g 27,19,4,3,y', { give: 'Food' }],

    // ---------------- Storage ----------------
    ['Bookshelf', 'Storage', 'browse', 32, 46, '0,0,32,46,a 0,0,32,1,h 2,2,28,10,b 2,14,28,10,b 2,26,28,10,b 2,38,28,6,b 0,12,32,2,a 0,24,32,2,a 0,36,32,2,a 3,4,3,8,r 6,3,2,9,u 8,5,3,7,y 11,4,2,8,l 13,3,3,9,q 16,6,4,6,o 21,4,2,8,p 23,3,3,9,u 26,5,3,7,r 3,16,2,8,l 5,17,3,7,y 8,15,2,9,r 10,16,3,8,u 14,18,6,6,x 21,15,3,9,q 24,16,2,8,o 26,17,3,7,l 3,28,4,8,u 7,29,2,7,r 9,27,3,9,y 13,30,8,6,i 22,28,2,8,p 24,27,3,9,l 27,29,2,7,r', { top: 46, give: 'Books' }],
    ['Wardrobe', 'Storage', 'hide', 32, 48, '0,0,32,48,a 0,0,32,2,h 1,2,15,42,b 16,2,15,42,b 2,3,13,40,a 17,3,13,40,a 13,22,2,4,y 17,22,2,4,y 1,44,4,4,d 27,44,4,4,d', { give: 'Wearables', inside: true }],
    ['Dresser', 'Storage', 'drawer', 34, 24, '0,0,34,24,a 0,0,34,1,h 2,2,30,6,b 2,9,30,6,b 2,16,30,6,b 14,4,6,1,y 14,11,6,1,y 14,18,6,1,y', { top: 24, give: 'Wearables' }],
    ['Toy Box', 'Storage', 'hide', 30, 16, '0,0,30,3,b 0,3,30,13,A 0,3,30,1,H 3,6,6,6,R 12,6,6,6,Y 21,6,6,6,U 5,8,2,2,W 14,8,2,2,W 23,8,2,2,W', { give: 'Toys', top: 16 }],
    ['Treasure Chest', 'Storage', 'drawer', 28, 20, '1,0,26,8,a 0,2,28,1,b 0,8,28,12,a 0,8,28,1,h 0,0,3,20,y 25,0,3,20,y 0,8,28,2,y 12,10,4,5,y 13,12,2,2,k', { top: 20, give: 'Treasure' }],
    ['Filing Cabinet', 'Storage', 'drawer', 20, 36, '0,0,20,36,m 0,0,20,1,w 2,2,16,10,a 2,13,16,10,a 2,24,16,10,a 7,5,6,1,n 7,16,6,1,n 7,27,6,1,n', { top: 36, give: 'Books' }],
    ['Cardboard Box', 'Storage', 'hide', 26, 18, '0,0,8,4,b 18,0,8,4,b 0,4,26,14,A 0,4,26,1,H 0,10,26,2,B 10,12,6,2,X', { inside: true }],
    ['Barrel', 'Storage', 'hide', 20, 26, '2,0,16,2,A 0,2,20,22,A 2,24,16,2,A 0,5,20,2,N 0,19,20,2,N 6,2,1,22,B 13,2,1,22,B', { inside: true }],
    ['Trash Can', 'Storage', 'hide', 18, 22, '0,0,18,3,A 7,0,4,1,N 1,3,16,19,M 3,5,1,15,N 8,5,1,15,N 13,5,1,15,N', { inside: true }],
    ['Laundry Basket', 'Storage', 'hide', 24, 14, '2,0,6,3,p 9,0,5,2,u 15,0,6,3,w 0,2,24,12,A 0,2,24,1,H 2,4,1,8,B 6,4,1,8,B 10,4,1,8,B 14,4,1,8,B 18,4,1,8,B', { inside: true }],
    ['Safe', 'Storage', 'drawer', 24, 26, '0,0,24,26,n 2,2,20,22,a 2,2,20,1,h 8,8,8,8,m 11,11,2,2,k 18,12,2,4,y 2,24,4,2,k 18,24,4,2,k', { top: 26, give: 'Treasure' }],
    ['Locker', 'Storage', 'hide', 18, 48, '0,0,18,48,a 0,0,18,1,h 2,2,14,44,b 4,4,10,1,d 4,6,10,1,d 4,8,10,1,d 13,22,2,5,m', { inside: true }],
    ['Coat Rack', 'Storage', 'drawer', 18, 46, '8,0,2,44,a 4,2,10,2,a 3,1,2,2,d 13,1,2,2,d 2,6,5,12,c 2,6,5,1,e 11,4,5,6,r 4,44,10,2,a', { give: 'Wearables' }],
    ['Fridge', 'Kitchen', 'fridge', 26, 50, '0,0,26,50,b 1,1,24,16,a 1,18,24,30,a 1,1,24,1,h 1,18,24,1,h 21,6,2,8,m 21,22,2,12,m 1,48,3,2,k 22,48,3,2,k 5,4,3,3,r 9,5,3,3,y 6,8,2,2,u', { top: 50, give: 'Food' }],
    ['Vending Machine', 'Kitchen', 'vending', 30, 50, '0,0,30,50,a 0,0,30,1,h 2,3,18,36,k 3,4,16,34,g 3,10,16,1,m 3,18,16,1,m 3,26,16,1,m 3,34,16,1,m 4,6,3,3,r 9,6,3,3,y 14,6,3,3,l 4,14,3,3,u 9,14,3,3,p 14,14,3,3,o 4,22,3,3,y 9,22,3,3,r 14,22,3,3,q 4,30,3,3,l 9,30,3,3,u 14,30,3,3,y 22,8,6,10,n 23,9,4,2,i 24,13,2,3,k 3,42,16,5,k', { give: 'Food' }],
    ['Gumball Machine', 'Kitchen', 'vending', 16, 32, '6,0,4,2,a 1,1,14,13,g 3,2,2,2,w 2,6,3,3,r 6,8,3,3,y 10,5,3,3,u 4,10,3,3,l 9,10,3,3,p 11,9,2,2,o 2,14,12,4,a 2,14,12,1,h 6,16,4,2,y 6,18,4,8,a 3,26,10,6,a 3,26,10,1,h', { give: 'Food' }],

    // ---------------- Kitchen ----------------
    ['Stove', 'Kitchen', 'cook', 28, 26, '0,0,28,4,n 2,1,8,2,k 18,1,8,2,k 0,4,28,22,a 0,4,28,1,h 3,7,22,4,b 6,8,2,2,k 12,8,2,2,k 18,8,2,2,k 3,13,22,11,k 4,14,20,9,s 8,15,12,1,m', { give: 'Food', flame: [[6, 0], [22, 0]] }],
    ['Microwave Cart', 'Kitchen', 'microwave', 24, 28, '0,0,24,12,a 0,0,24,1,h 2,2,14,8,k 3,3,12,6,s 18,3,4,1,m 18,6,4,1,m 18,8,4,1,m 1,12,22,2,d 2,14,2,14,d 20,14,2,14,d 2,22,20,2,d', { give: 'Food', screen: [3, 3, 12, 6] }],
    ['Coffee Bar', 'Kitchen', 'coffee', 24, 30, '5,0,12,10,n 6,1,10,3,k 9,4,4,4,k 10,8,3,2,w 18,6,3,4,w 0,10,24,20,a 0,10,24,1,h 2,13,20,7,b 2,21,20,7,b'],
    ['Grill', 'Kitchen', 'cook', 28, 30, '2,0,24,5,n 0,4,28,10,k 6,6,16,1,r 6,9,16,1,r 2,14,24,3,a 2,14,24,1,h 3,17,2,13,d 23,17,2,13,d 2,26,24,2,d', { give: 'Food', smoke: true }],
    ['Washing Machine', 'Bath', 'washer', 26, 28, '0,0,26,28,w 0,0,26,5,x 2,1,6,3,a 18,1,6,3,k 5,8,16,16,n 7,10,12,12,i 7,16,12,6,a', { spin: [7, 10, 12, 12] }],
    ['Water Cooler', 'Kitchen', 'drink', 16, 34, '2,0,12,12,i 2,0,12,1,g 4,2,2,8,g 1,12,14,22,a 1,12,14,1,h 4,16,3,2,r 9,16,3,2,u 2,30,12,4,d', { bubbles: true }],

    // ---------------- Games & electronics ----------------
    ['TV', 'Electronics', 'watch', 34, 30, '0,0,34,22,k 2,2,30,18,s 14,22,6,3,n 4,25,26,5,a 4,25,26,1,h 6,27,8,1,b 20,27,8,1,b', { screen: [2, 2, 30, 18] }],
    ['Big Screen TV', 'Electronics', 'watch', 54, 40, '0,0,54,32,k 2,2,50,28,s 24,32,6,2,n 2,34,50,6,a 2,34,50,1,h', { screen: [2, 2, 50, 28] }],
    ['Retro TV', 'Electronics', 'watch', 30, 36, '8,0,1,6,m 21,0,1,6,m 14,5,2,2,m 0,6,30,24,a 0,6,30,1,h 2,8,20,17,k 3,9,18,15,s 24,10,4,4,k 25,17,2,2,y 25,21,2,2,y 3,30,3,6,d 24,30,3,6,d', { screen: [3, 9, 18, 15], staticTv: true }],
    ['Arcade Cabinet', 'Games', 'arcade', 24, 48, '0,0,24,48,a 0,0,24,1,h 2,2,20,6,q 4,4,16,2,y 2,10,20,16,k 3,11,18,14,s 0,27,24,5,b 5,28,2,2,r 4,30,4,1,k 13,29,2,2,u 17,29,2,2,y 2,33,20,15,b 9,40,6,3,k', { screen: [3, 11, 18, 14] }],
    ['Pinball Machine', 'Games', 'arcade', 34, 40, '4,0,26,16,k 6,2,22,12,s 0,18,34,8,a 0,18,34,1,h 2,19,30,6,u 8,21,3,2,r 16,20,3,3,y 24,21,3,2,l 0,26,34,2,b 2,28,3,12,d 29,28,3,12,d', { screen: [6, 2, 22, 12] }],
    ['Jukebox', 'Music', 'jukebox', 28, 42, '4,0,20,4,a 2,2,24,4,a 0,4,28,38,a 0,4,28,1,h 3,7,22,12,g 5,9,18,1,n 5,12,18,1,n 5,15,18,1,n 3,21,22,4,y 5,22,3,2,r 10,22,3,2,u 15,22,3,2,l 20,22,3,2,p 4,27,20,13,b 6,29,16,9,n 8,31,12,1,k 8,34,12,1,k 0,40,28,2,d', { glow: true }],
    ['Piano', 'Music', 'piano', 42, 34, '0,0,42,20,a 0,0,42,1,h 3,3,36,10,b 0,20,42,4,w 2,20,1,2,k 5,20,1,2,k 9,20,1,2,k 12,20,1,2,k 15,20,1,2,k 19,20,1,2,k 22,20,1,2,k 26,20,1,2,k 29,20,1,2,k 32,20,1,2,k 36,20,1,2,k 39,20,1,2,k 0,24,42,2,a 2,26,4,8,d 36,26,4,8,d 18,30,6,2,y', { top: 34 }],
    ['Grand Piano', 'Music', 'piano', 56, 34, '2,0,40,3,a 34,3,2,12,k 2,6,52,10,a 0,8,6,8,a 0,16,56,4,a 0,16,56,1,h 8,12,24,3,w 9,12,1,2,k 12,12,1,2,k 16,12,1,2,k 19,12,1,2,k 23,12,1,2,k 26,12,1,2,k 29,12,1,2,k 4,20,3,14,d 48,20,3,14,d 26,20,3,14,d 24,30,8,2,y'],
    ['Drum Kit', 'Music', 'drums', 46, 30, '4,4,1,26,m 41,2,1,28,m 0,2,10,2,y 36,0,10,2,y 8,6,10,6,a 8,6,10,1,w 28,6,10,6,a 28,6,10,1,w 14,10,18,18,w 16,12,14,14,a 21,17,4,4,y 2,16,10,6,w 2,16,10,1,m 4,22,1,8,m 10,22,1,8,m'],
    ['DJ Booth', 'Music', 'dj', 42, 26, '10,2,2,2,m 4,4,12,4,k 6,5,8,2,n 26,4,12,4,k 28,5,8,2,n 18,5,6,3,k 19,5,1,2,r 22,5,1,2,l 0,8,42,18,a 0,8,42,1,h 3,11,36,1,i', { glow: true }],
    ['Karaoke Machine', 'Music', 'karaoke', 22, 30, '6,0,2,10,m 5,0,4,3,k 0,10,22,20,a 0,10,22,1,h 2,12,18,10,k 3,13,16,8,s 4,24,5,5,n 13,24,5,5,n', { screen: [3, 13, 16, 8] }],
    ['Record Player', 'Music', 'jukebox', 30, 26, '0,0,30,8,a 0,0,30,1,h 3,1,16,6,k 9,3,4,2,r 22,2,6,1,m 26,1,2,3,m 2,8,26,3,b 3,11,2,15,d 25,11,2,15,d 5,20,20,2,d'],

    // ---------------- Fitness ----------------
    ['Treadmill', 'Fitness', 'run', 46, 26, '32,0,10,3,a 33,0,8,2,s 36,3,3,19,m 2,20,42,2,n 0,22,46,4,k 4,23,38,1,n', { spots: [[-4, 6]] }],
    ['Exercise Bike', 'Fitness', 'bike', 30, 28, '4,0,10,4,k 20,0,8,3,k 22,3,3,17,a 6,4,2,10,a 4,14,22,3,a 4,14,22,1,h 2,20,12,8,n 4,22,8,4,k 22,22,6,6,n 0,26,30,2,d', { spots: [[-6, 18]] }],
    ['Weight Bench', 'Fitness', 'lift', 40, 26, '0,1,4,8,k 36,1,4,8,k 0,4,40,2,m 5,6,2,8,m 33,6,2,8,m 4,14,32,3,c 4,17,32,1,e 8,18,3,8,d 29,18,3,8,d', { spots: [[0, 12]] }],
    ['Punching Bag', 'Fitness', 'punchbag', 18, 48, '4,0,10,2,n 8,0,2,8,m 3,8,12,30,a 3,8,12,1,h 4,12,10,1,b 3,36,12,2,b 7,38,4,8,n 2,46,14,2,n'],
    ['Yoga Ball', 'Fitness', 'squish', 20, 20, '6,0,8,2,a 2,2,16,4,a 0,6,20,8,a 2,14,16,4,a 6,18,8,2,b 4,4,4,3,h 0,12,20,2,b', { spots: [[0, 20]], bouncy: 1.3 }],

    // ---------------- Play ----------------
    ['Trampoline', 'Play', 'bounce', 46, 12, '0,0,46,3,a 2,1,42,1,k 0,3,46,1,b 3,4,2,8,m 41,4,2,8,m 20,4,2,8,m 2,4,5,1,m 39,4,5,1,m', { top: 12, bouncy: 2.2 }],
    ['Bouncy Castle', 'Play', 'bounce', 64, 46, '0,8,8,38,a 56,8,8,38,a 0,4,3,4,a 5,4,3,4,a 56,4,3,4,a 61,4,3,4,a 8,14,48,24,c 8,14,48,2,y 28,6,8,8,c 30,0,4,6,r 8,38,48,8,A 8,38,48,2,H 0,44,64,2,B', { top: 8, bouncy: 2 }],
    ['Slide', 'Play', 'slide', 50, 36, '0,0,2,36,m 6,0,2,36,m 0,6,8,1,m 0,12,8,1,m 0,18,8,1,m 0,24,8,1,m 0,30,8,1,m 12,3,2,33,m 0,0,14,3,a 0,0,14,1,h 14,2,6,4,a 18,6,6,4,a 22,10,6,4,a 26,14,6,4,a 30,18,6,4,a 34,22,6,4,a 38,26,6,4,a 42,30,8,4,a'],
    ['Sandbox', 'Play', 'dig', 48, 10, '2,0,44,4,v 10,0,4,2,r 30,0,6,2,u 20,1,3,1,y 0,2,48,8,A 0,2,48,2,H', { spots: [[-10, 2], [10, 2]] }],
    ['Easel', 'Play', 'paint', 22, 38, '4,10,2,28,a 16,10,2,28,a 10,22,2,16,a 3,0,16,20,w 3,0,16,1,x 2,20,18,2,a 2,20,18,1,h', { canvas: [4, 1, 14, 18] }],
    ['Doghouse', 'Play', 'hide', 32, 30, '6,0,20,4,C 2,4,28,6,C 0,8,32,2,E 0,10,32,20,A 0,10,32,1,H 11,15,10,15,K 12,12,8,2,W', { inside: true }],
    ['Tent', 'Play', 'hide', 44, 30, '20,0,4,2,C 18,2,8,2,C 16,4,12,2,C 14,6,16,2,C 12,8,20,2,C 10,10,24,2,C 8,12,28,2,C 6,14,32,2,C 4,16,36,2,C 2,18,40,2,C 0,20,44,10,C 21,2,2,28,E 18,14,8,16,E 0,28,44,2,E', { inside: true }],
    ['Photo Booth', 'Play', 'photo', 28, 48, '0,0,28,48,a 0,0,28,6,b 4,2,20,3,y 18,10,8,8,k 20,12,4,4,s 17,22,9,2,d 2,8,14,40,C 2,8,14,1,E 6,8,1,40,E 11,8,1,40,E', { inside: true }],

    // ---------------- Fun & sci-fi ----------------
    ['Telescope', 'Fun', 'telescope', 24, 34, '16,0,6,4,a 13,3,6,4,a 10,6,6,4,a 7,9,6,4,a 5,12,5,4,k 9,14,2,4,n 4,18,2,16,n 10,18,2,16,n 16,18,2,16,n 3,32,16,2,n'],
    ['Globe', 'Fun', 'globe', 16, 26, '2,0,12,12,i 4,2,4,3,l 9,5,3,4,l 5,7,3,3,l 0,4,2,8,y 14,4,2,8,y 2,12,12,2,y 7,14,2,8,a 3,22,10,4,a 3,22,10,1,h'],
    ['Aquarium', 'Fun', 'aquarium', 40, 32, '0,0,40,20,a 0,0,40,1,h 2,2,36,16,i 2,2,36,2,g 4,14,10,4,l 8,12,2,2,l 26,15,8,3,v 0,20,40,12,a 2,22,36,8,b 4,30,4,2,d 32,30,4,2,d', { tank: [2, 2, 36, 16], top: 32 }],
    ['Fireplace', 'Fun', 'warm', 44, 36, '0,0,44,4,a 0,0,44,1,h 2,4,40,32,b 3,10,38,1,d 3,16,38,1,d 3,22,38,1,d 3,28,38,1,d 10,12,24,24,k 12,30,20,4,t 14,28,6,2,t 24,28,6,2,t 0,34,44,2,n 5,5,3,5,r 36,5,3,5,r 5,5,3,1,w 36,5,3,1,w', { fire: [12, 14, 20, 15], top: 36 }],
    ['Campfire', 'Fun', 'warm', 24, 12, '4,8,16,2,z 2,9,20,3,t 0,10,6,2,n 18,10,6,2,n', { fire: [5, -6, 14, 14] }],
    ['Grandfather Clock', 'Fun', 'clock', 18, 50, '0,0,18,14,a 0,0,18,1,h 2,2,14,10,x 4,14,10,26,a 6,16,6,20,b 0,40,18,10,a 2,42,14,6,b', { face: [9, 7, 5], pendulum: [9, 16, 18] }],
    ['Clawd Statue', 'Fun', 'statue', 26, 44, '5,8,16,12,a 5,8,16,1,h 1,12,4,4,a 21,12,4,4,a 5,20,2,4,a 9,20,2,4,a 15,20,2,4,a 19,20,2,4,a 7,10,2,2,k 17,10,2,2,k 3,24,20,3,x 5,27,16,15,x 3,42,20,2,m'],
    ['Suit of Armor', 'Fun', 'armor', 20, 46, '18,2,1,40,n 17,0,3,4,m 6,0,8,10,m 7,3,6,1,k 7,5,6,1,k 2,10,16,14,m 4,12,12,1,n 0,11,3,12,m 17,11,3,12,m 4,24,12,4,a 5,28,4,16,m 11,28,4,16,m 3,44,7,2,n 10,44,7,2,n'],
    ['Floor Mirror', 'Decor', 'mirror', 18, 42, '0,0,18,42,a 0,0,18,1,h 2,2,14,36,g 4,4,3,10,w 9,8,2,6,w 3,38,3,4,d 12,38,3,4,d'],
    ['Room Divider', 'Decor', 'hide', 40, 36, '0,0,12,34,A 14,0,12,34,A 28,0,12,34,A 2,2,8,30,C 16,2,8,30,C 30,2,8,30,C 12,4,2,26,D 26,4,2,26,D 1,34,3,2,d 36,34,3,2,d', { inside: true }],
    ['Fountain', 'Decor', 'fountain', 38, 32, '18,0,2,6,i 12,6,14,3,i 10,8,18,3,a 16,10,6,14,a 0,22,38,10,a 0,22,38,1,h 2,24,34,3,i', { water: true }],
    ['Snowman', 'Decor', 'statue', 24, 36, '8,0,8,6,k 6,6,12,2,k 7,8,10,8,w 9,10,2,2,k 13,10,2,2,k 11,12,4,1,f 6,16,12,2,a 14,18,3,6,a 4,18,16,18,w 11,21,2,2,k 11,26,2,2,k 0,20,4,1,t 20,20,4,1,t'],
    ['Christmas Tree', 'Decor', 'xmas', 40, 54, '19,0,2,2,y 18,2,4,2,y 16,4,8,4,l 13,8,14,6,l 10,14,20,8,l 7,22,26,9,l 4,31,32,10,l 1,41,38,5,l 17,46,6,6,t 12,50,16,4,a 12,50,16,1,h 18,10,2,2,r 14,18,2,2,u 24,16,2,2,y 10,26,2,2,p 28,27,2,2,r 18,30,2,2,i 7,36,2,2,y 31,37,2,2,u 20,40,2,2,r 3,43,2,2,p 1,48,9,6,r 5,48,1,6,y 30,49,9,5,u 34,49,1,5,y', { lights: true, give: 'any' }],
    ['Teleporter Pad', 'Sci-Fi', 'teleport', 30, 8, '0,4,30,4,n 2,2,26,3,a 4,1,22,2,i 6,0,18,1,g', { beam: true }],
    ['Rocket Ship', 'Sci-Fi', 'rocket', 30, 60, '12,0,6,4,r 10,4,10,4,r 8,8,14,36,a 8,8,14,1,h 11,14,8,8,g 12,15,3,3,w 2,34,6,14,r 22,34,6,14,r 8,44,14,4,n 10,48,10,6,n 4,48,3,12,m 23,48,3,12,m', { inside: true }],
    ['Cloning Pod', 'Sci-Fi', 'clone', 26, 50, '0,0,26,6,n 2,2,22,2,i 10,0,6,2,a 2,6,2,38,m 22,6,2,38,m 4,6,18,38,G 0,44,26,6,a 0,44,26,1,h 3,46,20,2,i', { spots: [[0, 6]] }],
    ['Robot Charging Dock', 'Sci-Fi', 'charge', 26, 40, '0,0,26,6,a 0,0,26,1,h 3,6,20,30,n 5,8,16,4,i 6,14,2,2,l 10,14,2,2,y 14,14,2,2,r 0,36,26,4,a', { glow: true }],
    ['Time Machine', 'Sci-Fi', 'timemachine', 34, 44, '0,40,34,4,n 4,0,26,4,a 2,4,30,2,a 3,6,2,34,m 29,6,2,34,m 5,8,24,30,i 8,12,18,1,g 8,20,18,1,g 8,28,18,1,g 12,2,10,2,y', { inside: true, glow: true }],
    ['Lava Lamp', 'Lights', 'lamp', 12, 28, '3,0,6,3,a 2,3,8,16,p 1,19,10,3,a 2,22,8,6,a 1,26,10,2,a', { lava: [2, 3, 8, 16] }],
    ['Floor Lamp', 'Lights', 'lamp', 16, 46, '2,0,12,10,c 0,4,16,6,c 0,9,16,1,e 7,10,2,32,a 3,42,10,4,a 3,42,10,1,h', { light: [8, 10] }],
    ['Lantern Post', 'Lights', 'lamp', 12, 50, '2,0,8,2,a 3,2,6,8,v 2,10,8,2,a 5,12,2,34,a 3,46,6,4,a', { light: [6, 6] }],
    ['Tiki Torch', 'Lights', 'lamp', 10, 44, '2,6,6,6,t 3,6,1,6,z 6,6,1,6,z 4,12,2,32,t', { fire: [2, -2, 6, 8] }],
    ['Spotlight', 'Lights', 'lamp', 18, 30, '4,0,10,10,k 5,1,8,8,v 8,10,2,4,n 3,14,12,2,n 4,16,2,14,n 12,16,2,14,n 8,16,2,14,n', { light: [9, 5] }],

    // ---------------- Plants ----------------
    ['Potted Plant', 'Plants', 'water', 18, 28, '6,0,6,4,l 2,3,6,6,l 10,2,6,7,l 0,8,8,6,l 10,8,8,6,l 5,6,8,10,j 8,4,2,14,j 4,18,10,2,a 5,20,8,8,a 5,20,8,1,h'],
    ['Cactus', 'Plants', 'water', 16, 30, '6,0,4,22,l 7,2,1,18,j 1,6,3,8,l 1,12,5,2,l 12,4,3,8,l 10,10,5,2,l 7,0,2,1,p 3,22,10,2,a 4,24,8,6,a 4,24,8,1,h'],
    ['Palm Tree', 'Plants', 'water', 40, 60, '18,14,4,40,t 19,18,2,2,z 19,26,2,2,z 19,34,2,2,z 19,42,2,2,z 8,8,12,3,l 2,11,8,3,l 20,8,12,3,l 30,11,8,3,l 12,4,8,4,l 20,4,8,4,l 14,12,4,6,j 22,12,4,6,j 0,14,4,4,l 36,14,4,4,l 18,2,4,10,l 17,13,2,2,t 21,13,2,2,t 12,54,16,6,a 12,54,16,1,h'],
    ['Bonsai', 'Plants', 'water', 22, 20, '4,0,14,4,l 0,4,10,4,l 12,4,10,3,l 9,4,3,8,t 7,9,3,2,t 2,12,18,2,a 4,14,14,6,a'],
    ['Sunflower', 'Plants', 'water', 20, 44, '6,0,8,2,y 4,2,12,8,y 7,4,6,4,t 9,10,2,26,l 3,18,6,3,l 11,24,6,3,l 4,36,12,2,a 5,38,10,6,a'],
    ['Monstera', 'Plants', 'water', 28, 32, '2,0,10,8,l 4,2,2,2,j 16,2,10,8,l 20,4,2,2,j 0,10,12,8,l 16,10,12,8,l 13,4,2,20,j 10,18,8,2,j 8,24,12,2,a 9,26,10,6,a 9,26,10,1,h'],
    ['Flower Pot', 'Plants', 'water', 18, 22, '2,0,4,4,r 7,1,4,4,y 12,0,4,4,p 3,4,1,8,l 9,5,1,7,l 14,4,1,8,l 1,8,4,2,l 13,9,4,2,l 2,12,14,2,a 3,14,12,8,a 3,14,12,1,h'],
    ['Venus Flytrap', 'Plants', 'flytrap', 20, 26, '2,0,7,3,l 11,0,7,3,l 2,3,7,1,r 11,3,7,1,r 3,4,1,1,w 6,4,1,1,w 12,4,1,1,w 15,4,1,1,w 2,5,7,3,l 11,5,7,3,l 9,6,2,12,j 4,12,5,2,l 11,14,5,2,l 4,18,12,2,a 5,20,10,6,a'],

    // ---------------- Rugs (lie on the floor; Clawds walk over them) ----------------
    ['Round Rug', 'Rugs', 'rug', 50, 30, '', { kind: 'rug', pattern: 'round' }],
    ['Long Rug', 'Rugs', 'rug', 70, 26, '', { kind: 'rug', pattern: 'border' }],
    ['Striped Rug', 'Rugs', 'rug', 56, 34, '', { kind: 'rug', pattern: 'stripes' }],
    ['Checker Rug', 'Rugs', 'rug', 50, 34, '', { kind: 'rug', pattern: 'checker' }],
    ['Persian Rug', 'Rugs', 'rug', 64, 38, '', { kind: 'rug', pattern: 'persian' }],
    ['Welcome Mat', 'Rugs', 'rug', 30, 16, '', { kind: 'rug', pattern: 'mat' }],
    ['Yoga Mat', 'Rugs', 'yoga', 22, 40, '', { kind: 'rug', pattern: 'yoga' }],
    ['Hopscotch', 'Rugs', 'hopscotch', 24, 60, '', { kind: 'rug', pattern: 'hopscotch' }],
    ['Dance Floor', 'Rugs', 'dancefloor', 60, 40, '', { kind: 'rug', pattern: 'dance' }],
    ['Puzzle Mat', 'Rugs', 'rug', 48, 36, '', { kind: 'rug', pattern: 'puzzle' }],
    ['Rainbow Rug', 'Rugs', 'rug', 56, 34, '', { kind: 'rug', pattern: 'rainbow' }],
    ['Shag Rug', 'Rugs', 'rug', 52, 32, '', { kind: 'rug', pattern: 'shag' }],

    // ---------------- Wall (hang on the back wall) ----------------
    ['Painting', 'Wall', 'admire', 30, 22, '0,0,30,22,a 0,0,30,1,h 2,2,26,18,i 2,12,26,8,l 18,4,4,4,y 6,10,8,3,j 4,14,10,2,j', { kind: 'wall' }],
    ['Portrait of Clawd', 'Wall', 'admire', 24, 28, '0,0,24,28,a 2,2,20,24,v 9,4,6,3,k 7,7,10,2,k 6,10,12,8,o 4,13,2,2,o 18,13,2,2,o 7,18,1,2,o 9,18,1,2,o 14,18,1,2,o 16,18,1,2,o 8,12,1,1,k 15,12,1,1,k', { kind: 'wall' }],
    ['Abstract Art', 'Wall', 'admire', 28, 28, '0,0,28,28,a 2,2,24,24,w 4,4,10,10,r 14,4,10,6,u 4,16,6,8,y 12,14,12,10,k 16,18,4,2,w', { kind: 'wall' }],
    ['Clawd Poster', 'Wall', 'admire', 22, 30, '0,0,22,30,c 2,2,18,18,a 5,6,12,8,o 3,9,2,2,o 17,9,2,2,o 6,14,1,2,o 8,14,1,2,o 13,14,1,2,o 15,14,1,2,o 7,8,1,1,k 14,8,1,1,k 2,22,18,2,k 4,25,14,1,k', { kind: 'wall' }],
    ['Window', 'Wall', 'window', 34, 30, '0,0,34,30,a 2,2,30,26,i 4,4,8,3,w 22,6,8,3,w 25,5,4,1,w 16,2,2,26,a 2,14,30,2,a 0,28,34,2,h', { kind: 'wall', sky: [2, 2, 30, 26] }],
    ['Wall Clock', 'Wall', 'clock', 20, 20, '6,0,8,2,a 2,2,16,2,a 0,6,20,8,a 2,16,16,2,a 6,18,8,2,a 2,4,16,12,a 4,2,12,16,a 3,4,14,12,w 5,3,10,14,w', { kind: 'wall', face: [10, 10, 7] }],
    ['Cuckoo Clock', 'Wall', 'cuckoo', 22, 30, '10,0,2,2,a 8,2,6,2,a 6,4,10,2,a 4,6,14,2,a 2,8,18,2,a 0,10,22,2,a 2,12,18,14,a 9,13,4,3,k 6,17,10,7,x 8,26,1,4,y 13,26,1,4,y', { kind: 'wall', face: [11, 20, 4] }],
    ['Wall Shelf', 'Wall', 'browse', 36, 16, '3,4,4,8,r 7,6,4,6,u 13,2,7,5,l 14,7,5,5,t 24,8,8,4,y 26,4,4,4,g 0,12,36,3,a 0,12,36,1,h 2,15,2,1,d 32,15,2,1,d', { kind: 'wall', give: 'any' }],
    ['Neon Sign', 'Wall', 'neon', 44, 14, '0,0,44,14,k 1,1,42,12,n', { kind: 'wall', neonText: 'CLAWD' }],
    ['Neon Heart', 'Wall', 'neon', 20, 18, '0,0,20,18,k', { kind: 'wall', neonText: '♥' }],
    ['Dartboard', 'Wall', 'darts', 22, 22, '6,1,10,20,a 1,6,20,10,a 3,3,16,16,a 8,4,6,14,w 4,8,14,6,w 6,6,10,10,w 8,6,6,10,r 6,8,10,6,r 9,9,4,4,l 10,10,2,2,r', { kind: 'wall' }],
    ['Basketball Hoop', 'Wall', 'hoop', 30, 34, '0,0,30,20,w 0,0,30,2,a 0,18,30,2,a 0,0,2,20,a 28,0,2,20,a 10,6,10,8,r 12,8,6,5,w 8,20,14,2,f 9,22,1,6,x 12,22,1,8,x 15,22,1,8,x 18,22,1,8,x 21,22,1,6,x 10,26,10,1,x', { kind: 'wall' }],
    ['Singing Fish', 'Wall', 'singfish', 30, 18, '0,0,30,18,a 0,0,30,1,h 6,4,14,1,l 4,5,20,7,l 24,6,4,5,l 6,7,2,2,w 7,7,1,1,k 4,10,6,2,r 12,6,6,1,j', { kind: 'wall' }],
    ['Whiteboard', 'Wall', 'whiteboard', 40, 28, '0,0,40,26,m 1,1,38,24,w 0,26,40,2,a 4,4,12,1,u 4,7,16,1,u 4,10,8,1,r', { kind: 'wall', board: [1, 1, 38, 24] }],
    ['Bulletin Board', 'Wall', 'admire', 32, 24, '0,0,32,24,a 2,2,28,20,t 4,4,8,8,y 14,5,7,9,w 23,4,6,6,p 5,14,10,6,i 18,16,9,5,w 8,4,1,1,r 17,5,1,1,r 25,4,1,1,r', { kind: 'wall' }],
    ['Wall Mirror', 'Wall', 'mirror', 20, 26, '0,0,20,26,a 0,0,20,1,h 2,2,16,22,g 4,4,3,8,w 8,6,2,6,w', { kind: 'wall' }],
    ['Wall TV', 'Wall', 'watch', 40, 26, '0,0,40,26,k 2,2,36,22,s 0,24,40,2,a', { kind: 'wall', screen: [2, 2, 36, 22] }],
    ['Pennant', 'Wall', 'admire', 26, 12, '0,0,2,12,a 2,0,24,2,c 2,2,20,2,c 2,4,16,2,c 2,6,12,2,c 2,8,8,2,c 2,10,4,2,c', { kind: 'wall' }],

    // ---------------- Ceiling (hangs down on a cord) ----------------
    ['Disco Ball', 'Ceiling', 'disco', 14, 14, '4,0,6,2,m 2,2,10,2,m 0,4,14,6,m 2,10,10,2,m 4,12,6,2,m 3,4,2,2,w 7,6,2,2,w 10,8,2,2,w 5,9,2,2,n 9,3,2,2,n 6,0,2,1,a', { kind: 'ceil' }],
    ['Chandelier', 'Ceiling', 'lamp', 34, 22, '16,0,2,6,a 4,6,26,2,a 4,6,26,1,y 2,8,4,4,a 14,8,6,6,a 28,8,4,4,a 3,2,2,4,v 10,3,2,3,v 22,3,2,3,v 29,2,2,4,v 8,12,1,4,g 16,14,2,6,g 25,12,1,4,g', { kind: 'ceil', light: [17, 10] }],
    ['Ceiling Fan', 'Ceiling', 'fan', 40, 12, '19,0,2,4,n 16,4,8,4,a 16,4,8,1,h 18,8,4,3,y', { kind: 'ceil', blades: [20, 6] }],
    ['Pendant Lamp', 'Ceiling', 'lamp', 14, 14, '6,0,2,4,n 2,4,10,6,a 2,4,10,1,h 0,9,14,2,a 4,11,6,3,v', { kind: 'ceil', light: [7, 12] }],
    ['Piñata', 'Ceiling', 'pinata', 26, 22, '18,0,6,9,a 22,0,2,3,a 23,3,1,1,k 4,6,16,8,a 4,8,16,1,r 4,11,16,1,y 0,6,4,3,p 5,14,3,6,a 16,14,3,6,a', { kind: 'ceil' }],
    ['Hanging Plant', 'Ceiling', 'water', 20, 24, '4,0,12,6,a 4,0,12,1,h 2,6,6,8,l 12,6,6,10,l 7,6,6,14,l 3,14,2,6,j 15,16,2,6,j 9,20,2,4,j', { kind: 'ceil' }],
    ['Smoke Alarm', 'Ceiling', 'smoke', 26, 10, '12,0,2,3,n 3,3,20,4,w 1,4,24,3,w 4,7,18,2,m 4,9,18,1,n 1,3,24,1,a 5,5,2,1,m 8,5,2,1,m 11,5,2,1,m 14,5,2,1,m 17,5,1,1,m', { kind: 'ceil', alarm: [19, 4] }],
    ['Star Mobile', 'Ceiling', 'mobile', 30, 18, '14,0,2,2,a 4,2,22,1,a 4,3,1,5,m 15,3,1,9,m 25,3,1,6,m 2,8,5,5,y 13,12,5,5,p 23,9,5,5,i', { kind: 'ceil' }],
    ['Paper Lantern', 'Ceiling', 'lamp', 16, 20, '6,0,4,2,n 3,2,10,2,c 1,4,14,12,c 1,8,14,1,e 1,12,14,1,e 3,16,10,2,c 7,18,2,2,r', { kind: 'ceil', light: [8, 10] }],
  ];

  // ---------------- build the catalog ----------------
  const CATS = ['All'];
  const bases = B.map(([name, cat, use, W, H, rects, o = {}], i) => {
    if (!CATS.includes(cat)) CATS.push(cat);
    const rs = rects.trim() ? rects.trim().split(/\s+/).map(tok => {
      const [x, y, w, h, s] = tok.split(',');
      return { x: +x, y: +y, w: +w, h: +h, s: s.toLowerCase(), front: s !== s.toLowerCase() };
    }) : [];
    return Object.assign({ id: i, name, cat, use, W, H, rects: rs, kind: 'floor' }, o);
  });
  const list = [];
  for (const st of STYLES) for (const b of bases) list.push({ id: list.length, base: b, style: st, name: `${st.name} ${b.name}` });

  // ---------------- colors ----------------
  function hex(h) { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
  function mix(a, b, t) { const x = hex(a), y = hex(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join(''); }
  const palCache = new Map();
  function palette(st) {
    if (palCache.has(st.name)) return palCache.get(st.name);
    const dark = hex(st.a).reduce((s, v) => s + v, 0) < 200;
    const p = Object.assign({}, FIXED, {
      a: st.a, b: mix(st.a, '#000000', 0.22), d: mix(st.a, '#000000', dark ? 0.1 : 0.5), h: mix(st.a, '#ffffff', dark ? 0.18 : 0.35),
      c: st.c, e: mix(st.c, '#000000', 0.2),
    });
    if (dark) p.b = mix(st.a, '#ffffff', 0.08);
    palCache.set(st.name, p);
    return p;
  }

  // ---------------- sprites (1 canvas px = 1 furniture px) ----------------
  const sprCache = new Map();
  function sprite(item) {
    const key = item.id;
    if (sprCache.has(key)) return sprCache.get(key);
    const b = item.base, pal = palette(item.style);
    const mk = () => { const cv = document.createElement('canvas'); cv.width = b.W; cv.height = Math.max(1, b.H); return cv; };
    const back = mk(), front = b.rects.some(r => r.front) ? mk() : null;
    const gb = back.getContext('2d'), gf = front && front.getContext('2d');
    for (const r of b.rects) {
      const g = r.front ? gf : gb;
      g.globalAlpha = r.front && r.s === 'g' ? 0.4 : 1;
      g.fillStyle = pal[r.s] || '#ff00ff';
      g.fillRect(r.x, r.y, r.w, r.h);
    }
    if (gf) gf.globalAlpha = 1;
    const out = { back, front, W: b.W, H: b.H };
    sprCache.set(key, out);
    return out;
  }

  // rug pattern: which color for cell (i, j) of an nx x ny grid
  function rugCell(pattern, i, j, nx, ny, t) {
    const ex = Math.min(i, nx - 1 - i), ey = Math.min(j, ny - 1 - j), edge = Math.min(ex, ey);
    const cx = (i + 0.5) / nx - 0.5, cy = (j + 0.5) / ny - 0.5;
    switch (pattern) {
      case 'round': { const r = Math.hypot(cx, cy) * 2; return r > 1 ? null : r > 0.82 ? 'b' : r > 0.5 ? 'c' : r > 0.3 ? 'a' : 'e'; }
      case 'border': return edge === 0 ? 'b' : edge === 1 ? 'c' : 'a';
      case 'stripes': return edge === 0 ? 'b' : (i % 4 < 2 ? 'a' : 'c');
      case 'checker': return (i + j) % 2 ? 'a' : 'c';
      case 'persian': { if (edge === 0) return 'd'; if (edge === 1) return 'y'; const dd = Math.abs(cx) * 1.6 + Math.abs(cy) * 2; return dd < 0.35 ? 'c' : dd < 0.45 ? 'y' : (i + j) % 6 === 0 ? 'e' : 'a'; }
      case 'mat': return edge === 0 ? 'd' : 'a';
      case 'yoga': return edge === 0 ? 'b' : 'a';
      case 'hopscotch': { if (edge === 0 || j % 3 === 0) return 'w'; return 'a'; }
      case 'dance': { const k = ((i * 7 + j * 13 + Math.floor(t * 3)) % 5); return ['r', 'y', 'u', 'p', 'l'][k]; }
      case 'puzzle': return ['r', 'y', 'u', 'l'][(Math.floor(i / 2) + Math.floor(j / 2) * 3) % 4];
      case 'rainbow': return edge === 0 ? 'a' : ['r', 'f', 'y', 'l', 'u', 'q'][Math.floor((j / ny) * 6)];
      case 'shag': return (i * 31 + j * 17) % 5 === 0 ? 'e' : 'c';
    }
    return 'a';
  }

  // ---------------- icons for the panel ----------------
  const iconCache = new Map();
  function icon(item) {
    if (iconCache.has(item.id)) return iconCache.get(item.id);
    const cv = document.createElement('canvas');
    cv.width = cv.height = 48;
    const g = cv.getContext('2d');
    g.imageSmoothingEnabled = false;
    const b = item.base;
    if (b.kind === 'rug') {
      const pal = palette(item.style), nx = 12, ny = 8, w = 44, h = 44 * b.H / b.W * 0.8;
      const x0 = 2, y0 = 24 - h / 2;
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
        const s = rugCell(b.pattern, i, j, nx, ny, 0.5);
        if (!s) continue;
        g.fillStyle = pal[s]; g.fillRect(x0 + i * w / nx, y0 + j * h / ny, w / nx + 0.5, h / ny + 0.5);
      }
    } else {
      const sp = sprite(item);
      const k = Math.min(44 / b.W, 44 / b.H);
      const w = b.W * k, h = b.H * k;
      g.drawImage(sp.back, 24 - w / 2, 24 - h / 2, w, h);
      if (sp.front) g.drawImage(sp.front, 24 - w / 2, 24 - h / 2, w, h);
      if (b.neonText) { g.fillStyle = item.style.c; g.font = `bold ${Math.round(h * 0.55)}px monospace`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(b.neonText, 24, 24); }
    }
    const url = cv.toDataURL();
    iconCache.set(item.id, url);
    return url;
  }

  window.FURN = { bases, STYLES, list, CATS, sprite, icon, palette, rugCell, byName: n => list.find(f => f.name === n) };
})();
