import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createClient } from "@insforge/sdk";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import QRCode from "qrcode";
import sharp from "sharp";

const project = JSON.parse(readFileSync(join(process.cwd(), ".insforge", "project.json"), "utf8"));
const baseUrl = process.env.NEXT_PUBLIC_INSFORGE_URL ?? project.oss_host;
const apiKey = process.env.INSFORGE_API_KEY ?? project.api_key;
const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "https://nexoraneo.com";
const logoBytes = readFileSync(join(process.cwd(), "public", "brand", "nexoraneo-logo-light.png"));

const admin = createClient({
  baseUrl,
  anonKey: apiKey,
  isServerMode: true
});

const PAGE_WIDTH = 842;
const PAGE_HEIGHT = 595;
const BRAND = {
  navy: rgb(0.043, 0.137, 0.267),
  navySoft: rgb(0.14, 0.19, 0.27),
  gold: rgb(0.78, 0.64, 0.36),
  ivory: rgb(0.985, 0.977, 0.958),
  white: rgb(1, 1, 1),
  ink: rgb(0.09, 0.13, 0.21),
  muted: rgb(0.43, 0.48, 0.55),
  slate: rgb(0.29, 0.33, 0.38),
  line: rgb(0.79, 0.81, 0.83),
  panel: rgb(0.95, 0.95, 0.94)
};

const { data: certificates, error } = await admin.database
  .from("certificates")
  .select("id, user_id, session_instance_id, certificate_number, verification_code, status")
  .in("status", ["issued", "revoked"]);

if (error) throw new Error(error.message);
if (!certificates?.length) {
  console.log("No issued certificates found.");
  process.exit(0);
}

for (const certificate of certificates) {
  const [{ data: user }, { data: instance }] = await Promise.all([
    admin.database.from("profiles").select("id, full_name").eq("id", certificate.user_id).single(),
    admin.database.from("session_instances").select("id, end_time, facilitator_id, session_template_id").eq("id", certificate.session_instance_id).single()
  ]);

  const [{ data: template }, { data: facilitator }] = await Promise.all([
    admin.database.from("session_templates").select("title, pd_hours").eq("id", instance.session_template_id).single(),
    instance.facilitator_id
      ? admin.database.from("facilitators").select("name").eq("id", instance.facilitator_id).maybeSingle()
      : Promise.resolve({ data: null })
  ]);

  const pdfBytes = await generateCertificatePdf({
    participantName: user.full_name,
    sessionTitle: template.title,
    pdHours: Number(template.pd_hours),
    completionDate: instance.end_time,
    facilitatorName: facilitator?.name ?? "NexoraNeo",
    certificateNumber: certificate.certificate_number,
    verificationCode: certificate.verification_code
  });

  const version = `${Date.now()}-${crypto.randomUUID().slice(0, 8)}`;
  const key = `${certificate.user_id}/${certificate.certificate_number}-${version}.pdf`;
  const file = new Blob([pdfBytes], { type: "application/pdf" });
  const { error: uploadError } = await admin.storage.from("certificates").upload(key, file);
  if (uploadError) throw new Error(uploadError.message);

  const pdfUrl = admin.storage.from("certificates").getPublicUrl(key);
  const { error: updateError } = await admin.database
    .from("certificates")
    .update({ pdf_key: key, pdf_url: pdfUrl })
    .eq("id", certificate.id);
  if (updateError) throw new Error(updateError.message);

  console.log(`Refreshed ${certificate.certificate_number}`);
}

async function generateCertificatePdf(input) {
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

  page.drawRectangle({ x: 0, y: 0, width: PAGE_WIDTH, height: PAGE_HEIGHT, color: BRAND.ivory });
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

  const headerLogo = await pdf.embedPng(logoBytes);
  const headerWidth = 248;
  const headerHeight = headerWidth * (191 / 1531);
  page.drawImage(headerLogo, {
    x: contentX,
    y: PAGE_HEIGHT - margin - headerHeight - 12,
    width: headerWidth,
    height: headerHeight
  });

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
    x: qrContainerX + (qrContainerWidth - sansBold.widthOfTextAtSize(verificationLabel, verificationLabelSize)) / 2,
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

function fitText(font, value, maxSize, minSize, maxWidth) {
  let size = maxSize;
  while (size > minSize && font.widthOfTextAtSize(value, size) > maxWidth) size -= 1;
  return size;
}

function wrapText(font, text, size, maxWidth) {
  const words = text.split(/\s+/).filter(Boolean);
  const lines = [];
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

function drawWrappedText(page, font, text, size, x, y, maxWidth, lineHeight, color) {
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
}

async function renderQrCardPng(width, height) {
  const svg = `
    <svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="0.5" y="0.5" width="${width - 1}" height="${height - 1}" rx="18" fill="#FFFFFF" stroke="#CACED3"/>
    </svg>
  `;

  return sharp(Buffer.from(svg)).png().toBuffer();
}
