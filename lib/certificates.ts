import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import QRCode from "qrcode";
import { BRAND_WORDMARK_LIGHT_HEIGHT, BRAND_WORDMARK_LIGHT_WIDTH } from "@/lib/brand";
import { loadBrandWordmarkLightPng } from "@/lib/brand-assets";
import { appUrl } from "@/lib/env";

const PAGE_WIDTH = 842;
const PAGE_HEIGHT = 595;
const MARGIN = 42;
const BRAND = {
  navy: rgb(0.043, 0.137, 0.267),
  navySoft: rgb(0.14, 0.19, 0.27),
  blue: rgb(0.12, 0.24, 0.4),
  gold: rgb(0.78, 0.64, 0.36),
  goldLight: rgb(0.93, 0.86, 0.69),
  ivory: rgb(0.985, 0.977, 0.958),
  white: rgb(1, 1, 1),
  ink: rgb(0.09, 0.13, 0.21),
  muted: rgb(0.43, 0.48, 0.55),
  mist: rgb(0.95, 0.95, 0.94),
  slate: rgb(0.29, 0.33, 0.38),
  line: rgb(0.79, 0.81, 0.83),
  panel: rgb(0.95, 0.95, 0.94)
};

function fitText(font: any, value: string, maxSize: number, minSize: number, maxWidth: number) {
  let size = maxSize;
  while (size > minSize && font.widthOfTextAtSize(value, size) > maxWidth) {
    size -= 1;
  }
  return size;
}

function drawCenteredText(page: any, font: any, text: string, size: number, centerX: number, y: number, color: any) {
  const width = font.widthOfTextAtSize(text, size);
  page.drawText(text, {
    x: centerX - width / 2,
    y,
    size,
    font,
    color
  });
}

function wrapText(font: any, text: string, size: number, maxWidth: number) {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, size) <= maxWidth) {
      current = candidate;
      continue;
    }
    if (current) lines.push(current);
    current = word;
  }
  if (current) lines.push(current);
  return lines;
}

function drawWrappedText(page: any, font: any, text: string, size: number, x: number, y: number, maxWidth: number, lineHeight: number, color: any) {
  const lines = wrapText(font, text, size, maxWidth);
  lines.forEach((line, index) => {
    page.drawText(line, {
      x,
      y: y - index * lineHeight,
      size,
      font,
      color
    });
  });
  return lines.length;
}

function roundedRectPath(width: number, height: number, radius: number) {
  return [
    `M ${radius} 0`,
    `H ${width - radius}`,
    `a ${radius} ${radius} 0 0 1 ${radius} ${radius}`,
    `V ${height - radius}`,
    `a ${radius} ${radius} 0 0 1 -${radius} ${radius}`,
    `H ${radius}`,
    `a ${radius} ${radius} 0 0 1 -${radius} -${radius}`,
    `V ${radius}`,
    `a ${radius} ${radius} 0 0 1 ${radius} -${radius}`,
    "Z"
  ].join(" ");
}

async function renderQrCardPng(width: number, height: number) {
  const svg = `
    <svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="0.5" y="0.5" width="${width - 1}" height="${height - 1}" rx="18" fill="#FFFFFF" stroke="#CACED3"/>
    </svg>
  `;

  const sharp = (await import("sharp")).default;
  return sharp(Buffer.from(svg)).png().toBuffer();
}

async function renderHeaderLogoPng() {
  return loadBrandWordmarkLightPng();
}

function drawLuxuryBackground(page: any) {
  page.drawRectangle({
    x: 0,
    y: 0,
    width: PAGE_WIDTH,
    height: PAGE_HEIGHT,
    color: BRAND.ivory
  });

  page.drawRectangle({
    x: MARGIN,
    y: PAGE_HEIGHT - 138,
    width: PAGE_WIDTH - MARGIN * 2,
    height: 88,
    color: BRAND.white,
    opacity: 0.62
  });

  for (const radius of [132, 96, 62]) {
    page.drawCircle({
      x: PAGE_WIDTH - 112,
      y: PAGE_HEIGHT - 112,
      size: radius,
      borderColor: BRAND.gold,
      borderOpacity: 0.08,
      borderWidth: 1
    });
  }

  const leftNodes = [
    { x: 104, y: 132 },
    { x: 142, y: 164 },
    { x: 186, y: 146 },
    { x: 226, y: 184 }
  ];
  for (let index = 0; index < leftNodes.length - 1; index += 1) {
    page.drawLine({
      start: leftNodes[index],
      end: leftNodes[index + 1],
      thickness: 1,
      color: BRAND.gold,
      opacity: 0.12
    });
  }
  for (const node of leftNodes) {
    page.drawCircle({
      x: node.x,
      y: node.y,
      size: 3.1,
      color: BRAND.gold,
      opacity: 0.18
    });
  }

  for (let row = 0; row < 4; row += 1) {
    for (let col = 0; col < 7; col += 1) {
      page.drawCircle({
        x: PAGE_WIDTH - 280 + col * 16,
        y: 126 + row * 16,
        size: 1.3,
        color: BRAND.navy,
        opacity: 0.045
      });
    }
  }
}

function drawLuxuryFrame(page: any) {
  page.drawRectangle({
    x: 24,
    y: 24,
    width: PAGE_WIDTH - 48,
    height: PAGE_HEIGHT - 48,
    borderColor: BRAND.navy,
    borderWidth: 1.4
  });
  page.drawRectangle({
    x: 34,
    y: 34,
    width: PAGE_WIDTH - 68,
    height: PAGE_HEIGHT - 68,
    borderColor: BRAND.gold,
    borderWidth: 0.7,
    borderOpacity: 0.5
  });
}

export async function generateCertificatePdf(input: {
  participantName: string;
  sessionTitle: string;
  pdHours: number;
  completionDate: string;
  facilitatorName: string;
  certificateNumber: string;
  verificationCode: string;
}) {
  const pdf = await PDFDocument.create();
  const page = pdf.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
  const sans = await pdf.embedFont(StandardFonts.Helvetica);
  const sansBold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const margin = 56;
  const rightRailWidth = 206;
  const gap = 34;
  const rightRailX = PAGE_WIDTH - margin - rightRailWidth;
  const contentX = margin;
  const contentWidth = rightRailX - contentX - gap;

  page.drawRectangle({
    x: 0,
    y: 0,
    width: PAGE_WIDTH,
    height: PAGE_HEIGHT,
    color: BRAND.ivory
  });

  page.drawLine({
    start: { x: margin, y: PAGE_HEIGHT - margin },
    end: { x: PAGE_WIDTH - margin, y: PAGE_HEIGHT - margin },
    thickness: 0.9,
    color: BRAND.navy
  });
  page.drawLine({
    start: { x: margin, y: margin },
    end: { x: PAGE_WIDTH - margin, y: margin },
    thickness: 0.7,
    color: BRAND.line
  });
  page.drawLine({
    start: { x: rightRailX - gap / 2, y: margin },
    end: { x: rightRailX - gap / 2, y: PAGE_HEIGHT - margin },
    thickness: 0.7,
    color: BRAND.line
  });

  try {
    const headerLogoBytes = await renderHeaderLogoPng();
    const headerLogo = await pdf.embedPng(headerLogoBytes);
    const headerWidth = 248;
    const headerHeight = headerWidth * (BRAND_WORDMARK_LIGHT_HEIGHT / BRAND_WORDMARK_LIGHT_WIDTH);
    page.drawImage(headerLogo, {
      x: contentX,
      y: PAGE_HEIGHT - margin - headerHeight - 12,
      width: headerWidth,
      height: headerHeight
    });
  } catch {
    page.drawText("NexoraNeo", {
      x: contentX,
      y: PAGE_HEIGHT - margin - 34,
      size: 24,
      font: sansBold,
      color: BRAND.navy
    });
  }

  page.drawText("PROFESSIONAL DEVELOPMENT CERTIFICATE", {
    x: rightRailX,
    y: PAGE_HEIGHT - margin - 14,
    size: 8,
    font: sansBold,
    color: BRAND.slate
  });
  page.drawText(input.certificateNumber, {
    x: rightRailX,
    y: PAGE_HEIGHT - margin - 30,
    size: 9,
    font: sans,
    color: BRAND.navy
  });

  page.drawText("CERTIFICATE", {
    x: contentX,
    y: 398,
    size: 40,
    font: sans,
    color: BRAND.line
  });
  page.drawText("OF PARTICIPATION", {
    x: contentX + 2,
    y: 371,
    size: 17,
    font: sansBold,
    color: BRAND.navy
  });

  page.drawLine({
    start: { x: contentX, y: 346 },
    end: { x: rightRailX - gap, y: 346 },
    thickness: 1.2,
    color: BRAND.navySoft
  });

  page.drawText("Issued to", {
    x: contentX,
    y: 311,
    size: 10,
    font: sansBold,
    color: BRAND.muted
  });

  const recipientSize = fitText(sansBold, input.participantName, 34, 24, contentWidth);
  page.drawText(input.participantName, {
    x: contentX,
    y: 268,
    size: recipientSize,
    font: sansBold,
    color: BRAND.navy
  });

  page.drawText("Participated in the professional development program", {
    x: contentX,
    y: 224,
    size: 11,
    font: sans,
    color: BRAND.muted
  });

  const titleLines = wrapText(sansBold, input.sessionTitle, 22, contentWidth - 8);
  titleLines.forEach((line, index) => {
    page.drawText(line, {
      x: contentX,
      y: 184 - index * 28,
      size: 22,
      font: sansBold,
      color: BRAND.ink
    });
  });

  const narrativeY = 126 - Math.max(0, titleLines.length - 1) * 28;
  drawWrappedText(
    page,
    sans,
    "Issued by NexoraNeo for professional learning completed within the NexoraNeo professional learning network. This document is digitally verifiable and recorded against the certificate identifier shown on this page.",
    9.5,
    contentX,
    narrativeY,
    contentWidth - 40,
    14,
    BRAND.slate
  );

  const infoBlocks = [
    ["COMPLETION DATE", new Date(input.completionDate).toLocaleDateString("en-AU")],
    ["FACILITATOR", input.facilitatorName],
    ["PD HOURS", `${input.pdHours} hours`],
    ["LOCATION", "Online"],
    ["ISSUED BY", "NexoraNeo"]
  ];

  let railY = PAGE_HEIGHT - margin - 86;
  for (const [label, value] of infoBlocks) {
    page.drawLine({
      start: { x: rightRailX, y: railY + 4 },
      end: { x: PAGE_WIDTH - margin, y: railY + 2 },
      thickness: 0.6,
      color: BRAND.line
    });
    page.drawText(label, {
      x: rightRailX,
      y: railY - 12,
      size: 7.8,
      font: sansBold,
      color: BRAND.muted
    });
    const valueSize = fitText(sansBold, value, 12, 9.5, rightRailWidth);
    page.drawText(value, {
      x: rightRailX,
      y: railY - 31,
      size: valueSize,
      font: sansBold,
      color: BRAND.navy
    });
    railY -= 44;
  }

  const qrPng = await QRCode.toDataURL(`${appUrl}/certificates/verify/${input.verificationCode}`);
  const qrBytes = Buffer.from(qrPng.split(",")[1], "base64");
  const qr = await pdf.embedPng(qrBytes);
  const qrContainerX = rightRailX + 14;
  const qrContainerY = margin + 26;
  const qrContainerWidth = rightRailWidth - 28;
  const qrContainerHeight = 138;
  const qrSize = 84;
  const qrCardBytes = await renderQrCardPng(qrContainerWidth, qrContainerHeight);
  const qrCard = await pdf.embedPng(qrCardBytes);
  page.drawImage(qrCard, {
    x: qrContainerX,
    y: qrContainerY,
    width: qrContainerWidth,
    height: qrContainerHeight
  });
  const verificationLabel = "Digital Verification";
  const verificationLabelSize = 8.2;
  const verificationLabelHeight = 12;
  const stackGap = 10;
  const stackHeight = qrSize + stackGap + verificationLabelHeight;
  const stackBottom = qrContainerY + (qrContainerHeight - stackHeight) / 2;
  const qrX = qrContainerX + (qrContainerWidth - qrSize) / 2;
  const qrY = stackBottom + verificationLabelHeight + stackGap;
  page.drawImage(qr, {
    x: qrX,
    y: qrY,
    width: qrSize,
    height: qrSize
  });
  page.drawText(verificationLabel, {
    x:
      qrContainerX +
      (qrContainerWidth - sansBold.widthOfTextAtSize(verificationLabel, verificationLabelSize)) / 2,
    y: stackBottom,
    size: verificationLabelSize,
    font: sansBold,
    color: BRAND.navy
  });

  page.drawText("nexoraneo.com", {
    x: contentX,
    y: margin - 18,
    size: 10,
    font: sansBold,
    color: BRAND.navy
  });
  page.drawText(`© ${new Date().getFullYear()} NexoraNeo. All rights reserved.`, {
    x: rightRailX,
    y: margin - 18,
    size: 7.5,
    font: sans,
    color: BRAND.muted
  });

  return pdf.save();
}

export async function uploadCertificatePdf(key: string, bytes: Uint8Array) {
  const { createAdminClient } = await import("@/lib/insforge");
  const client = createAdminClient();
  const arrayBuffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
  const blob = new Blob([arrayBuffer], { type: "application/pdf" });
  const { data, error } = await client.storage.from("certificates").upload(key, blob);
  if (error) throw new Error(error.message);
  return data;
}

export function certificateDownloadHref(certificateId: string) {
  return `/api/certificates/download/${certificateId}`;
}

export function resolveCertificateStorageKey(certificate: { pdf_key?: string | null; pdf_url?: string | null }) {
  if (certificate.pdf_key) return certificate.pdf_key;
  if (!certificate.pdf_url) return null;

  try {
    const url = new URL(certificate.pdf_url);
    const marker = "/objects/";
    const index = url.pathname.indexOf(marker);
    if (index === -1) return null;
    return decodeURIComponent(url.pathname.slice(index + marker.length));
  } catch {
    return null;
  }
}

export function certificateNumber() {
  return `NXR-${new Date().getFullYear()}-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
}

export function verificationCode() {
  return crypto.randomUUID().replace(/-/g, "");
}
