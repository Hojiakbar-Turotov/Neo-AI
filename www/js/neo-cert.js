/**
 * Neo AI High-Resolution Certificate Generator (1600x1130 Canvas PNG + Print)
 */

function hashString(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).toUpperCase().padStart(8, '0');
}

export function createCertificateRecord({ studentName, level, courseTitle, scorePct, correctCount, totalCount }) {
  const year = new Date().getFullYear();
  const rnd = Math.floor(1000 + Math.random() * 9000);
  const sig = hashString(`${studentName}|${level}|${scorePct}|${Date.now()}`).slice(0, 4);
  const id = `NEO-${year}-${String(level || 'A1').toUpperCase()}${rnd}-${sig}`;
  return {
    id,
    studentName: String(studentName || 'Talaba').trim(),
    level: String(level || 'A1').toUpperCase(),
    courseTitle: courseTitle || `Turk tili — ${String(level || 'A1').toUpperCase()}`,
    scorePct: Math.round(Number(scorePct) || 0),
    correctCount: Number(correctCount) || 0,
    totalCount: Number(totalCount) || 20,
    issuedAt: new Date().toISOString()
  };
}

function drawDeterministicQrPattern(ctx, seed, x, y, size) {
  const cells = 11;
  const step = size / cells;
  const h = hashString(seed) + hashString(seed + 'NEO');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(x - 6, y - 6, size + 12, size + 12);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 2;
  ctx.strokeRect(x - 6, y - 6, size + 12, size + 12);
  ctx.fillStyle = '#0f172a';

  for (let r = 0; r < cells; r++) {
    for (let c = 0; c < cells; c++) {
      const inCorner =
        (r < 3 && c < 3) ||
        (r < 3 && c >= cells - 3) ||
        (r >= cells - 3 && c < 3);
      if (inCorner) {
        const isBorder = r === 0 || r === 2 || c === 0 || c === 2 || r === cells - 1 || r === cells - 3 || c === cells - 1 || c === cells - 3;
        const isCenter = (r === 1 && c === 1) || (r === 1 && c === cells - 2) || (r === cells - 2 && c === 1);
        if (isBorder || isCenter) ctx.fillRect(x + c * step, y + r * step, step - 1, step - 1);
      } else {
        const idx = (r * cells + c) % h.length;
        const val = parseInt(h[idx], 16);
        if ((val + r + c) % 2 === 0) {
          ctx.fillRect(x + c * step, y + r * step, step - 1, step - 1);
        }
      }
    }
  }
}

export function renderCertificateToCanvas(canvas, cert) {
  const W = 1600;
  const H = 1130;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  // Bright daylight academic gradient background
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#f0f9ff');
  bg.addColorStop(0.5, '#ffffff');
  bg.addColorStop(1, '#fffbeb');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Decorative soft glows
  const g1 = ctx.createRadialGradient(220, 180, 40, 220, 180, 480);
  g1.addColorStop(0, 'rgba(14, 165, 233, 0.14)');
  g1.addColorStop(1, 'rgba(14, 165, 233, 0)');
  ctx.fillStyle = g1;
  ctx.fillRect(0, 0, W, H);

  const g2 = ctx.createRadialGradient(1380, 960, 40, 1380, 960, 460);
  g2.addColorStop(0, 'rgba(245, 158, 11, 0.14)');
  g2.addColorStop(1, 'rgba(245, 158, 11, 0)');
  ctx.fillStyle = g2;
  ctx.fillRect(0, 0, W, H);

  // Outer cobalt & inner gold borders
  ctx.strokeStyle = '#0284c7';
  ctx.lineWidth = 18;
  ctx.strokeRect(36, 36, W - 72, H - 72);

  ctx.strokeStyle = '#d97706';
  ctx.lineWidth = 4;
  ctx.strokeRect(64, 64, W - 128, H - 128);

  // Top Neo AI Emblem
  const emblemGrad = ctx.createLinearGradient(W / 2 - 48, 112, W / 2 + 48, 208);
  emblemGrad.addColorStop(0, '#0284c7');
  emblemGrad.addColorStop(1, '#0d9488');
  ctx.fillStyle = emblemGrad;
  ctx.beginPath();
  ctx.roundRect(W / 2 - 48, 112, 96, 96, 22);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 58px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('N', W / 2, 162);

  ctx.fillStyle = '#0369a1';
  ctx.font = '900 28px "Segoe UI", Arial, sans-serif';
  ctx.fillText('NEO AI • TA\'LIM PLATFORMASI', W / 2, 248);

  // Main title
  ctx.fillStyle = '#0f172a';
  ctx.font = '900 84px Georgia, "Times New Roman", serif';
  ctx.fillText('SERTIFIKAT', W / 2, 345);

  ctx.fillStyle = '#b45309';
  ctx.font = '800 26px "Segoe UI", Arial, sans-serif';
  ctx.fillText('BILIM VA MALAKANI TASDIQLOVCHI HUJJAT', W / 2, 405);

  // Body
  ctx.fillStyle = '#475569';
  ctx.font = '600 30px "Segoe UI", Arial, sans-serif';
  ctx.fillText('Ushbu sertifikat quyidagi tinglovchiga topshirildi:', W / 2, 485);

  // Student Name
  const name = cert.studentName || 'Talaba';
  ctx.fillStyle = '#0f172a';
  ctx.font = name.length > 26 ? '900 54px "Segoe UI", Arial, sans-serif' : '900 68px "Segoe UI", Arial, sans-serif';
  ctx.fillText(name, W / 2, 575);

  // Underline
  ctx.strokeStyle = '#0284c7';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(W / 2 - 380, 622);
  ctx.lineTo(W / 2 + 380, 622);
  ctx.stroke();

  // Course & Score
  ctx.fillStyle = '#334155';
  ctx.font = '700 30px "Segoe UI", Arial, sans-serif';
  ctx.fillText(`${cert.courseTitle} (${cert.level} bosqich) bo'yicha`, W / 2, 690);
  ctx.fillText(`imtihonni ${cert.scorePct}% natija (${cert.correctCount}/${cert.totalCount}) bilan muvaffaqiyatli yakunladi.`, W / 2, 740);

  // Level Seal Pill
  ctx.fillStyle = '#ecfdf5';
  ctx.strokeStyle = '#059669';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(W / 2 - 140, 785, 280, 66, 33);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#047857';
  ctx.font = '900 28px "Segoe UI", Arial, sans-serif';
  ctx.fillText(`✓ ${cert.level} • ${cert.scorePct}% BALL`, W / 2, 819);

  // Footer details
  const dateStr = new Date(cert.issuedAt || Date.now()).toLocaleDateString('uz-UZ', {
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });

  ctx.textAlign = 'left';
  ctx.fillStyle = '#64748b';
  ctx.font = '700 22px "Segoe UI", Arial, sans-serif';
  ctx.fillText('BERILGAN SANA', 130, 930);
  ctx.fillStyle = '#0f172a';
  ctx.font = '800 26px "Segoe UI", Arial, sans-serif';
  ctx.fillText(dateStr, 130, 968);

  ctx.fillStyle = '#64748b';
  ctx.font = '700 22px "Segoe UI", Arial, sans-serif';
  ctx.fillText('SERTIFIKAT ID', 130, 1018);
  ctx.fillStyle = '#0369a1';
  ctx.font = '800 24px Consolas, monospace';
  ctx.fillText(cert.id, 130, 1052);

  // Center signature
  ctx.textAlign = 'center';
  ctx.fillStyle = '#0f172a';
  ctx.font = 'italic 700 34px Georgia, serif';
  ctx.fillText('Hojiakbar Turotov', W / 2, 965);
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(W / 2 - 170, 990);
  ctx.lineTo(W / 2 + 170, 990);
  ctx.stroke();
  ctx.fillStyle = '#64748b';
  ctx.font = '700 20px "Segoe UI", Arial, sans-serif';
  ctx.fillText('Neo AI Platformasi Asoschisi', W / 2, 1022);

  // Right verification badge / deterministic QR
  drawDeterministicQrPattern(ctx, cert.id, W - 265, 905, 128);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#64748b';
  ctx.font = '700 16px "Segoe UI", Arial, sans-serif';
  ctx.fillText('ID TEKSHIRUV KODI', W - 201, 1056);

  return canvas;
}

export function downloadCertificatePng(canvas, cert) {
  const link = document.createElement('a');
  link.download = `${cert.id}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}
