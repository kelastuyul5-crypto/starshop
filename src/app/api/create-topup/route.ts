import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { createClient as createServerSupabase } from '@/app/utils/server';

const MAX_ID_GAME_LENGTH = 100;

function badRequest(message: string) {
  return NextResponse.json({ error: message }, { status: 400 });
}

export async function POST(request: NextRequest) {
  try {
    // Authenticate the caller. Never trust a userId sent by the client.
    const supabaseAuth = await createServerSupabase();
    const { data: { user }, error: authError } = await supabaseAuth.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { idProduct, idGame, amount, paymentMethod, paymentProofUrl } = body ?? {};

    const productId = Number(idProduct);
    const requestedAmount = Number(amount);

    if (!Number.isInteger(productId) || productId <= 0) {
      return badRequest('Invalid product');
    }
    if (typeof idGame !== 'string' || idGame.trim().length === 0 || idGame.trim().length > MAX_ID_GAME_LENGTH) {
      return badRequest('Invalid game ID');
    }
    if (!Number.isFinite(requestedAmount)) {
      return badRequest('Invalid amount');
    }
    if (typeof paymentMethod !== 'string' || paymentMethod.trim().length === 0 || paymentMethod.length > 100) {
      return badRequest('Invalid payment method');
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!supabaseUrl || !supabaseServiceKey) {
      console.error('create-topup: missing Supabase server configuration');
      return NextResponse.json({ error: 'Server configuration error' }, { status: 500 });
    }

    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false
      }
    });

    // Resolve the price on the server. The client-provided price is ignored.
    const { data: product, error: productError } = await supabaseAdmin
      .from('Products')
      .select('amount, price')
      .eq('idProduct', productId)
      .single();

    if (productError || !product) {
      return badRequest('Product not found');
    }

    const amounts = Array.isArray(product.amount) ? product.amount : [];
    const prices = Array.isArray(product.price) ? product.price : [];
    const amountIndex = amounts.findIndex((value: unknown) => Number(value) === requestedAmount);

    if (amountIndex === -1) {
      return badRequest('Invalid topup amount for this product');
    }

    const serverPrice = Number(prices[amountIndex]);
    if (!Number.isFinite(serverPrice) || serverPrice < 0) {
      return badRequest('Invalid product price');
    }

    // Ensure the payment method actually exists.
    const { data: method, error: methodError } = await supabaseAdmin
      .from('PaymentMethodDetail')
      .select('idPaymentMethod')
      .eq('paymentMethod', paymentMethod.trim())
      .limit(1)
      .maybeSingle();

    if (methodError || !method) {
      return badRequest('Invalid payment method');
    }

    // Only allow proof URLs that belong to our own storage bucket.
    let safeProofUrl: string | null = null;
    if (paymentProofUrl !== undefined && paymentProofUrl !== null && paymentProofUrl !== '') {
      const allowedPrefix = `${supabaseUrl}/storage/v1/object/public/proofs/`;
      if (typeof paymentProofUrl !== 'string' || !paymentProofUrl.startsWith(allowedPrefix)) {
        return badRequest('Invalid payment proof URL');
      }
      safeProofUrl = paymentProofUrl;
    }

    const { data: insertData, error: insertError } = await supabaseAdmin
      .from('topup')
      .insert({
        uid: user.id,
        idProduct: productId,
        idGame: idGame.trim(),
        amount: requestedAmount,
        price: serverPrice,
        status: 'pending',
        paymentMethod: paymentMethod.trim(),
        paymentProofUrl: safeProofUrl,
      })
      .select('idTopup')
      .single();

    if (insertError) {
      console.error('create-topup: database insert failed');
      return NextResponse.json({ error: 'Failed to create topup record' }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      idTopup: insertData.idTopup,
    });

  } catch (error) {
    console.error('create-topup: unexpected error', error instanceof Error ? error.name : 'unknown');
    return NextResponse.json({ error: 'Failed to create topup' }, { status: 500 });
  }
}
