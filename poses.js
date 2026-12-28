// Each pose is a set of joints on a 100 x 200 figure: head, neck, shoulders, elbows, hands, hips, knees, feet (left then right on screen).
export const POSES = [
  ['Weight on one leg', 'Push one hip out and let the other knee soften.', [50,17, 50,33, 36,42,64,39, 27,64,79,58, 30,88,62,76, 43,90,61,87, 41,136,62,134, 36,184,60,186]],
  ['Hand in pocket', 'Thumb out, elbow away from the body.', [50,17, 50,33, 36,41,64,41, 26,64,72,66, 38,86,74,92, 41,89,60,89, 41,137,60,136, 38,185,66,184]],
  ['Arms crossed', 'Loose fists, shoulders down.', [50,17, 50,33, 35,41,65,41, 30,65,70,65, 60,60,40,57, 41,90,59,90, 40,138,61,138, 38,186,64,186]],
  ['Hand through hair', 'Lift the elbow high and look past the camera.', [48,18, 50,34, 36,42,64,40, 27,65,78,22, 31,88,57,11, 42,90,60,89, 42,137,58,136, 40,185,62,184]],
  ['Mid-stride', 'Walk slowly toward the lens and shoot in bursts.', [50,17, 50,33, 37,41,63,41, 28,62,73,62, 36,80,80,82, 42,89,58,89, 36,134,64,132, 30,182,60,172]],
  ['Look back', 'Walk away, then turn only your head.', [55,17, 50,33, 38,41,62,42, 30,65,70,65, 32,88,66,88, 42,90,58,89, 44,137,56,134, 46,186,64,176]],
  ['Lean on the wall', 'Shoulder on the wall, ankles crossed.', [42,20, 45,36, 33,46,58,42, 28,69,68,62, 40,86,58,78, 47,92,62,90, 58,138,64,136, 76,184,62,186]],
  ['Hands on hips', 'Fingers back, elbows wide.', [50,17, 50,33, 35,41,65,41, 17,62,83,62, 38,84,62,84, 41,90,59,90, 36,138,64,138, 31,186,69,186]],
  ['Arms wide', 'Big and loose. Best with sky behind.', [50,19, 50,35, 36,42,64,42, 16,34,84,34, 2,18,98,18, 42,91,58,91, 39,138,61,138, 36,186,64,186]],
  ['Sit on a step', 'Forearms on knees, lean in a little.', [50,42, 50,58, 36,67,64,67, 28,92,72,92, 42,112,58,112, 41,116,59,116, 26,124,74,124, 30,176,70,176]],
  ['Floor, one knee up', 'Rest an arm on the raised knee.', [44,68, 45,84, 32,93,58,91, 22,118,72,102, 16,146,82,108, 38,144,54,144, 78,146,74,112, 98,170,78,164]],
  ['Shade your eyes', 'One hand to the brow, look off to the light.', [50,18, 50,34, 36,42,64,41, 27,64,80,38, 34,86,60,14, 42,90,60,89, 41,137,62,136, 38,186,64,185]]
];
export function drawPose(x, j, bx, by, bw, bh, color = '#fff') {
  const k = Math.min(bw / 100, bh / 200), c = document.createElement('canvas'), d = 2;
  c.width = Math.ceil(110 * k * d); c.height = Math.ceil(202 * k * d);
  const g = c.getContext('2d'); g.scale(k * d, k * d); g.translate(5, 1); g.lineCap = g.lineJoin = 'round';
  const P = i => [j[i * 2], j[i * 2 + 1]];
  const body = grow => {
    const line = (a, w) => { g.lineWidth = w + grow; g.beginPath(); a.forEach((i, n) => n ? g.lineTo(...P(i)) : g.moveTo(...P(i))); g.stroke(); };
    line([2, 4, 6], 6.5); line([3, 5, 7], 6.5); line([8, 10, 12], 10); line([9, 11, 13], 10); line([0, 1], 7);
    g.lineWidth = 7 + grow; g.beginPath(); [2, 3, 9, 8].forEach((i, n) => n ? g.lineTo(...P(i)) : g.moveTo(...P(i))); g.closePath(); g.stroke(); g.fill();
    g.beginPath(); g.ellipse(...P(0), 8 + grow / 2, 10.5 + grow / 2, 0, 0, 7); g.fill();
  };
  g.strokeStyle = g.fillStyle = color; body(3); g.globalCompositeOperation = 'destination-out'; body(0);
  g.globalCompositeOperation = 'destination-over'; g.globalAlpha = .16; body(0);
  x.drawImage(c, bx + (bw - 110 * k) / 2, by + bh - 202 * k, 110 * k, 202 * k);
}
