import { NextResponse } from 'next/server';
const db = require('../../../server/db');
const { sendTelegramOrderNotification, sendTelegramOrderPhoto } = require('../../../server/telegram');
const { 
  verifyAdminRequest, 
  checkRateLimit, 
  sanitizeText 
} = require('../../../server/security');

export async function GET(request) {
  try {
    const auth = verifyAdminRequest(request);
    if (!auth.authorized) {
      return NextResponse.json({ 
        error: "Ruxsat etilmagan: Buyurtmalar ro'yxatini faqat admin ko'ra oladi" 
      }, { status: 401 });
    }

    const orders = db.getOrders();
    return NextResponse.json(orders, {
      headers: {
        'Cache-Control': 'no-store, no-cache, must-revalidate'
      }
    });
  } catch (err) {
    console.error('API GET /api/orders error:', err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    // Rate limit: max 15 orders per 10 minutes per IP
    const forwarded = request.headers.get('x-forwarded-for');
    const clientIp = forwarded ? forwarded.split(',')[0].trim() : '127.0.0.1';
    const rateCheck = checkRateLimit(`order_${clientIp}`, 15, 10 * 60 * 1000);
    if (!rateCheck.allowed) {
      return NextResponse.json({ 
        error: rateCheck.error 
      }, { status: 429 });
    }

    const contentType = request.headers.get('content-type') || '';
    let rawBody = null;
    let receiptFile = null;

    if (contentType.includes('multipart/form-data')) {
      const formData = await request.formData();
      const orderField = formData.get('order');
      if (typeof orderField === 'string') {
        try {
          rawBody = JSON.parse(orderField);
        } catch (_) {
          return NextResponse.json({ error: "Buyurtma ma'lumotlari noto'g'ri formatda" }, { status: 400 });
        }
      }
      const fileField = formData.get('receipt');
      if (fileField && typeof fileField === 'object' && typeof fileField.arrayBuffer === 'function' && fileField.size > 0) {
        if (!fileField.type || !fileField.type.startsWith('image/')) {
          return NextResponse.json({ error: "To'lov cheki faqat rasm formatida bo'lishi kerak (.jpg, .png, .webp)" }, { status: 400 });
        }
        if (fileField.size > 10 * 1024 * 1024) {
          return NextResponse.json({ error: "Rasm hajmi 10 MB dan oshmasligi kerak" }, { status: 400 });
        }
        receiptFile = fileField;
      }
    } else {
      rawBody = await request.json();
    }

    if (!rawBody) {
      return NextResponse.json({ error: "Ma'lumotlar to'liq emas" }, { status: 400 });
    }

    // Sanitize customer input
    const cleanCustomer = {
      name: sanitizeText(rawBody.customer?.name || rawBody.name || '', 100),
      phone: sanitizeText(rawBody.customer?.phone || rawBody.phone || '', 30),
      address: sanitizeText(rawBody.customer?.address || rawBody.address || '', 200),
      city: sanitizeText(rawBody.customer?.city || rawBody.city || 'Toshkent', 50),
      notes: sanitizeText(rawBody.customer?.notes || rawBody.notes || '', 300),
    };

    if (!cleanCustomer.phone || cleanCustomer.phone.length < 7) {
      return NextResponse.json({ error: "Telefon raqami kiritilishi shart!" }, { status: 400 });
    }

    const sanitizedPayload = {
      ...rawBody,
      customer: cleanCustomer,
      name: cleanCustomer.name,
      phone: cleanCustomer.phone,
      address: cleanCustomer.address,
      city: cleanCustomer.city,
      notes: cleanCustomer.notes
    };

    const settings = db.getSettings();
    let newOrder = null;
    let telegramResult = null;

    if (receiptFile) {
      // Send receipt photo to Telegram BEFORE persisting order so failed uploads don't leave duplicate orders
      const orderId = 'ORD-' + Math.floor(100000 + Math.random() * 900000);
      const previewOrder = {
        id: orderId,
        customerName: sanitizedPayload.customerName || cleanCustomer.name || 'Mijoz',
        phone: cleanCustomer.phone,
        city: cleanCustomer.city,
        address: cleanCustomer.address,
        deliveryMethod: sanitizedPayload.deliveryMethod || 'yetkazib_berish',
        paymentMethod: sanitizedPayload.paymentMethod || 'karta',
        notes: cleanCustomer.notes,
        items: sanitizedPayload.items || [],
        totalAmount: Number(sanitizedPayload.totalAmount) || 0,
        usdRate: sanitizedPayload.usdRate
      };

      try {
        telegramResult = await sendTelegramOrderPhoto(previewOrder, receiptFile, settings);
      } catch (tgErr) {
        console.error('[API Route] Telegram error:', tgErr);
        telegramResult = { success: false, error: tgErr.message };
      }

      if (!telegramResult || !telegramResult.success) {
        return NextResponse.json({
          error: "To'lov chekini Telegramga yuborishda xatolik yuz berdi. Iltimos, +998 97 447-47-47 raqamiga yoki Telegram kanalimizga murojaat qiling.",
          telegram: telegramResult
        }, { status: 502 });
      }

      newOrder = db.createOrder({ ...sanitizedPayload, id: orderId });
    } else {
      newOrder = db.createOrder(sanitizedPayload);
      try {
        telegramResult = await sendTelegramOrderNotification(newOrder, settings);
      } catch (tgErr) {
        console.error('[API Route] Telegram error:', tgErr);
      }
    }

    return NextResponse.json({
      success: true,
      order: newOrder,
      telegram: telegramResult
    }, { 
      status: 201,
      headers: {
        'Cache-Control': 'no-store, no-cache, must-revalidate'
      }
    });
  } catch (err) {
    console.error('[API Route] Order creation error:', err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
