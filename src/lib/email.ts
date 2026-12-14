import nodemailer, { type Transporter } from 'nodemailer';
import { formatPrice } from '@/lib/catalog';
import type { OrderHistoryDTO } from '@/lib/order-types';

let transporterInstance: Transporter | null = null;

function isSmtpConfigured(): boolean {
  return Boolean(
    process.env.SMTP_HOST &&
      process.env.SMTP_USER &&
      process.env.SMTP_PASS
  );
}

function getMailTransporter(): Transporter | null {
  if (!isSmtpConfigured()) {
    return null;
  }

  if (!transporterInstance) {
    const port = Number(process.env.SMTP_PORT || '2525');
    transporterInstance = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number.isFinite(port) ? port : 2525,
      secure: port === 465,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });
  }

  return transporterInstance;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getAppBaseUrl(): string {
  return process.env.NEXTAUTH_URL || 'http://localhost:3000';
}

function getFromAddress(): string {
  return process.env.SMTP_FROM || 'AZERTY Studio <no-reply@azertystudio.com>';
}

function formatAddressHtml(order: OrderHistoryDTO): string {
  const addr = order.shippingAddress;
  if (!addr) return '<p style="color:#9ca3af;margin:0;">No shipping address provided.</p>';

  const lines = [
    addr.fullName ? `<strong>${escapeHtml(addr.fullName)}</strong>` : '',
    addr.street ? escapeHtml(addr.street) : '',
    [addr.city, addr.postalCode]
      .filter((v): v is string => Boolean(v))
      .map(escapeHtml)
      .join(', '),
    addr.country ? escapeHtml(addr.country) : '',
    addr.phone ? `Phone: ${escapeHtml(addr.phone)}` : '',
  ].filter(Boolean);

  return `<p style="color:#d1d5db;margin:0;line-height:1.6;">${lines.join('<br/>')}</p>`;
}

/**
 * Sends an HTML + text order confirmation email via Mailtrap SMTP after payment is verified.
 */
export async function sendOrderConfirmationEmail(
  order: OrderHistoryDTO
): Promise<{ sent: boolean; skipped?: boolean }> {
  const transporter = getMailTransporter();
  if (!transporter) {
    console.warn(
      `[Email] SMTP credentials not configured; skipped order confirmation for #${order.orderNumber}.`
    );
    return { sent: false, skipped: true };
  }

  const itemsRowsHtml = order.items
    .map(
      (item) => `
      <tr>
        <td style="padding:10px 0;border-bottom:1px solid #262a36;color:#f3f4f6;">
          ${escapeHtml(item.productName)} <span style="color:#9ca3af;">× ${item.quantity}</span>
        </td>
        <td style="padding:10px 0;border-bottom:1px solid #262a36;color:#f59e0b;text-align:right;font-weight:700;">
          ${escapeHtml(formatPrice(item.unitPrice * item.quantity))}
        </td>
      </tr>`
    )
    .join('');

  const discountRowHtml =
    order.shippingAddress?.discountCode &&
    typeof order.shippingAddress?.discountCents === 'number'
      ? `<tr>
          <td style="padding:6px 0;color:#34d399;">Promo (${escapeHtml(order.shippingAddress.discountCode)})</td>
          <td style="padding:6px 0;color:#34d399;text-align:right;font-weight:700;">-${escapeHtml(formatPrice(order.shippingAddress.discountCents))}</td>
        </tr>`
      : '';

  const shippingRowHtml =
    order.shippingAddress?.deliveryLabel
      ? `<tr>
          <td style="padding:6px 0;color:#9ca3af;">${escapeHtml(order.shippingAddress.deliveryLabel)}</td>
          <td style="padding:6px 0;color:#f3f4f6;text-align:right;">${
            typeof order.shippingAddress.shippingCents === 'number' &&
            order.shippingAddress.shippingCents === 0
              ? 'FREE'
              : escapeHtml(formatPrice(order.shippingAddress.shippingCents ?? 0))
          }</td>
        </tr>`
      : '';

  const html = `
  <div style="background-color:#0f1117;padding:32px 16px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#f3f4f6;">
    <div style="max-width:600px;margin:0 auto;background-color:#1a1d26;border:1px solid #262a36;border-radius:16px;overflow:hidden;">
      <div style="background-color:#13161f;padding:24px 28px;border-bottom:1px solid #262a36;">
        <span style="display:inline-block;background:#f59e0b;color:#000;font-weight:900;font-size:12px;padding:4px 8px;border-radius:4px;letter-spacing:1px;">AZERTY STUDIO</span>
        <h1 style="margin:14px 0 4px;font-size:22px;color:#ffffff;">Payment Confirmed</h1>
        <p style="margin:0;font-size:13px;color:#9ca3af;">Order <strong style="color:#f59e0b;">#${escapeHtml(order.orderNumber)}</strong></p>
      </div>
      <div style="padding:24px 28px;">
        <p style="margin:0 0 18px;font-size:14px;color:#d1d5db;line-height:1.6;">
          Hi ${escapeHtml(order.customerName || 'Enthusiast')}, thank you for your order! Your payment has been confirmed and your items are reserved.
        </p>
        <table style="width:100%;border-collapse:collapse;font-size:14px;margin-bottom:16px;">
          ${itemsRowsHtml}
        </table>
        <table style="width:100%;border-collapse:collapse;font-size:13px;margin-bottom:20px;">
          ${discountRowHtml}
          ${shippingRowHtml}
          <tr>
            <td style="padding:10px 0 0;font-size:16px;font-weight:900;color:#ffffff;border-top:1px solid #262a36;">Total Paid</td>
            <td style="padding:10px 0 0;font-size:16px;font-weight:900;color:#f59e0b;text-align:right;border-top:1px solid #262a36;">${escapeHtml(formatPrice(order.totalAmount))}</td>
          </tr>
        </table>
        <div style="background:#0f1117;border:1px solid #262a36;border-radius:12px;padding:14px 16px;font-size:13px;margin-bottom:22px;">
          <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.8px;color:#f59e0b;margin-bottom:6px;">Shipping Destination</div>
          ${formatAddressHtml(order)}
        </div>
        <a href="${escapeHtml(getAppBaseUrl())}/account/orders" style="display:inline-block;background:#f59e0b;color:#000;font-weight:700;font-size:14px;text-decoration:none;padding:12px 20px;border-radius:10px;">View Order History</a>
      </div>
    </div>
  </div>`;

  const textLines = [
    `AZERTY Studio — Order Confirmed (#${order.orderNumber})`,
    '',
    ...order.items.map(
      (item) => `- ${item.quantity}x ${item.productName}: ${formatPrice(item.unitPrice * item.quantity)}`
    ),
    ...(order.shippingAddress?.discountCode && order.shippingAddress?.discountCents
      ? [`Promo (${order.shippingAddress.discountCode}): -${formatPrice(order.shippingAddress.discountCents)}`]
      : []),
    `Total Paid: ${formatPrice(order.totalAmount)}`,
    '',
    `Track your order: ${getAppBaseUrl()}/account/orders`,
  ];

  await transporter.sendMail({
    from: getFromAddress(),
    to: order.customerEmail,
    subject: `Order Confirmed: #${order.orderNumber} — AZERTY Studio`,
    text: textLines.join('\n'),
    html,
  });

  return { sent: true };
}

/**
 * Sends a dispatch notification email via Mailtrap SMTP when an admin marks an order SHIPPED.
 */
export async function sendOrderShippedEmail(
  order: OrderHistoryDTO
): Promise<{ sent: boolean; skipped?: boolean }> {
  const transporter = getMailTransporter();
  if (!transporter) {
    console.warn(
      `[Email] SMTP credentials not configured; skipped shipping email for #${order.orderNumber}.`
    );
    return { sent: false, skipped: true };
  }

  const html = `
  <div style="background-color:#0f1117;padding:32px 16px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#f3f4f6;">
    <div style="max-width:600px;margin:0 auto;background-color:#1a1d26;border:1px solid #262a36;border-radius:16px;overflow:hidden;">
      <div style="background-color:#13161f;padding:24px 28px;border-bottom:1px solid #262a36;">
        <span style="display:inline-block;background:#f59e0b;color:#000;font-weight:900;font-size:12px;padding:4px 8px;border-radius:4px;letter-spacing:1px;">AZERTY STUDIO</span>
        <h1 style="margin:14px 0 4px;font-size:22px;color:#ffffff;">Your Order Has Shipped!</h1>
        <p style="margin:0;font-size:13px;color:#9ca3af;">Order <strong style="color:#f59e0b;">#${escapeHtml(order.orderNumber)}</strong></p>
      </div>
      <div style="padding:24px 28px;">
        <p style="margin:0 0 18px;font-size:14px;color:#d1d5db;line-height:1.6;">
          Hi ${escapeHtml(order.customerName || 'Enthusiast')}, good news — your custom keyboard hardware package has been handed over to the courier (${escapeHtml(order.shippingAddress?.deliveryLabel || 'Tracked Courier')}).
        </p>
        <div style="background:#0f1117;border:1px solid #262a36;border-radius:12px;padding:14px 16px;font-size:13px;margin-bottom:22px;">
          <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.8px;color:#f59e0b;margin-bottom:6px;">Destination Address</div>
          ${formatAddressHtml(order)}
        </div>
        <a href="${escapeHtml(getAppBaseUrl())}/account/orders" style="display:inline-block;background:#f59e0b;color:#000;font-weight:700;font-size:14px;text-decoration:none;padding:12px 20px;border-radius:10px;">Track Order Status</a>
      </div>
    </div>
  </div>`;

  await transporter.sendMail({
    from: getFromAddress(),
    to: order.customerEmail,
    subject: `Your Order #${order.orderNumber} Has Shipped — AZERTY Studio`,
    text: `Hi ${order.customerName || 'Enthusiast'}, your AZERTY Studio order #${order.orderNumber} has shipped! View status: ${getAppBaseUrl()}/account/orders`,
    html,
  });

  return { sent: true };
}
