import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { randomUUID } from 'crypto';
import { createClient as createServerSupabase } from '@/app/utils/server';

const MAX_FILE_SIZE = 5 * 1024 * 1024;

type DetectedImage = { ext: string; contentType: string };

function startsWith(buffer: Buffer, bytes: number[], offset = 0): boolean {
  if (buffer.length < offset + bytes.length) return false;
  return bytes.every((byte, index) => buffer[offset + index] === byte);
}

// Detect the real image type from its magic bytes instead of trusting
// the client-supplied MIME type / filename.
function detectImageType(buffer: Buffer): DetectedImage | null {
  if (startsWith(buffer, [0xff, 0xd8, 0xff])) {
    return { ext: 'jpg', contentType: 'image/jpeg' };
  }
  if (startsWith(buffer, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) {
    return { ext: 'png', contentType: 'image/png' };
  }
  if (startsWith(buffer, [0x47, 0x49, 0x46, 0x38])) {
    return { ext: 'gif', contentType: 'image/gif' };
  }
  if (
    startsWith(buffer, [0x52, 0x49, 0x46, 0x46]) &&
    startsWith(buffer, [0x57, 0x45, 0x42, 0x50], 8)
  ) {
    return { ext: 'webp', contentType: 'image/webp' };
  }
  return null;
}

export async function POST(request: NextRequest) {
  try {
    // Only authenticated users may upload payment proofs.
    const supabaseAuth = await createServerSupabase();
    const { data: { user }, error: authError } = await supabaseAuth.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const formData = await request.formData();
    const file = formData.get('file');

    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'No file provided' }, { status: 400 });
    }

    if (file.size === 0 || file.size > MAX_FILE_SIZE) {
      return NextResponse.json({ error: 'File size must be between 1 byte and 5MB' }, { status: 400 });
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    if (buffer.length === 0 || buffer.length > MAX_FILE_SIZE) {
      return NextResponse.json({ error: 'Invalid file size' }, { status: 400 });
    }

    const detected = detectImageType(buffer);
    if (!detected) {
      return NextResponse.json(
        { error: 'File must be a valid JPG, PNG, GIF, or WEBP image' },
        { status: 400 }
      );
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!supabaseUrl || !supabaseServiceKey) {
      console.error('upload-proof: missing Supabase server configuration');
      return NextResponse.json({ error: 'Server configuration error' }, { status: 500 });
    }

    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false
      }
    });

    // Extension and content type come from the verified file signature,
    // never from the user-provided filename.
    const fileName = `${randomUUID()}.${detected.ext}`;
    const filePath = `payment-proofs/${user.id}/${fileName}`;

    const { error: uploadError } = await supabaseAdmin.storage
      .from('proofs')
      .upload(filePath, buffer, {
        contentType: detected.contentType,
        cacheControl: '3600',
        upsert: false
      });

    if (uploadError) {
      console.error('upload-proof: storage upload failed');
      return NextResponse.json({ error: 'Upload failed' }, { status: 500 });
    }

    const { data: urlData } = supabaseAdmin.storage
      .from('proofs')
      .getPublicUrl(filePath);

    return NextResponse.json({
      url: urlData.publicUrl,
      path: filePath,
    });
  } catch (error) {
    console.error('upload-proof: unexpected error', error instanceof Error ? error.name : 'unknown');
    return NextResponse.json({ error: 'Failed to upload file' }, { status: 500 });
  }
}
