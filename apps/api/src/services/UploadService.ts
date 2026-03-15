import type { SupabaseClient } from '@supabase/supabase-js';
import sharp from 'sharp';

export interface PresignedUrlResult {
  upload_url: string;
  storage_path: string;
  public_url: string;
}

export async function getPresignedUrl(
  supabase: SupabaseClient,
  bucket: string,
  filename: string,
  contentType: string,
): Promise<PresignedUrlResult> {
  const timestamp = Date.now();
  const ext = filename.split('.').pop() ?? contentType.split('/')[1] ?? 'jpg';
  const storagePath = `uploads/${timestamp}-${Math.random().toString(36).slice(2)}.${ext}`;

  const { data, error } = await supabase.storage
    .from(bucket)
    .createSignedUploadUrl(storagePath);

  if (error || !data) {
    throw new Error(`Failed to create presigned URL: ${error?.message}`);
  }

  const { data: publicData } = supabase.storage.from(bucket).getPublicUrl(storagePath);

  return {
    upload_url: data.signedUrl,
    storage_path: storagePath,
    public_url: publicData.publicUrl,
  };
}

export async function generateThumbnail(
  supabase: SupabaseClient,
  bucket: string,
  storagePath: string,
  sourceUrl: string,
): Promise<string> {
  const response = await fetch(sourceUrl);
  if (!response.ok) {
    throw new Error(`Failed to download image for thumbnail: ${response.statusText}`);
  }
  const buffer = Buffer.from(await response.arrayBuffer());

  const thumbnail = await sharp(buffer)
    .rotate() // auto-rotate per EXIF orientation
    .resize(400, 400, { fit: 'cover', position: 'attention' })
    .webp({ quality: 85 })
    .toBuffer();

  const thumbPath = storagePath.replace(/\.[^.]+$/, '_thumb.webp');

  const { error } = await supabase.storage.from(bucket).upload(thumbPath, thumbnail, {
    contentType: 'image/webp',
    upsert: true,
  });

  if (error) throw new Error(`Failed to upload thumbnail: ${error.message}`);

  const { data } = supabase.storage.from(bucket).getPublicUrl(thumbPath);
  return data.publicUrl;
}

export async function deleteStorageFile(
  supabase: SupabaseClient,
  bucket: string,
  path: string,
): Promise<void> {
  const { error } = await supabase.storage.from(bucket).remove([path]);
  if (error) throw new Error(`Failed to delete storage file: ${error.message}`);
}
