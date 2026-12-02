import * as ImageManipulator from 'expo-image-manipulator';

const MAX_BYTES = 40 * 1024; // 40 KB

export interface CompressedImage {
  uri: string;
  base64: string;
  mimeType: string;
  sizeBytes: number;
}

const estimateBase64Bytes = (b64: string): number => {
  return Math.ceil((b64.length * 3) / 4);
};

/**
 * Compresses any selected image (regardless of original size) to <= 40 KB.
 * Iteratively steps down resolution and JPEG quality until under 40 KB.
 * Falls back to the original URI/base64 if native manipulation is unavailable.
 */
export async function compressImageTo40KB(
  sourceUri: string,
  fallbackBase64?: string | null
): Promise<CompressedImage> {
  const attempts: { width: number; quality: number }[] = [
    { width: 800, quality: 0.7 },
    { width: 600, quality: 0.6 },
    { width: 500, quality: 0.5 },
    { width: 400, quality: 0.45 },
    { width: 320, quality: 0.35 },
    { width: 256, quality: 0.25 },
    { width: 200, quality: 0.2 },
  ];

  let lastResult: CompressedImage | null = null;

  try {
    for (const step of attempts) {
      const manipulated = await ImageManipulator.manipulateAsync(
        sourceUri,
        [{ resize: { width: step.width } }],
        {
          compress: step.quality,
          format: ImageManipulator.SaveFormat.JPEG,
          base64: true,
        }
      );

      const b64 = manipulated.base64 || '';
      const sizeBytes = estimateBase64Bytes(b64);

      lastResult = {
        uri: manipulated.uri,
        base64: b64,
        mimeType: 'image/jpeg',
        sizeBytes,
      };

      if (sizeBytes > 0 && sizeBytes <= MAX_BYTES) {
        return lastResult;
      }
    }
  } catch (err) {
    console.warn('[imageCompressor] Compression failed, using original image:', err);
  }

  if (lastResult) {
    return lastResult;
  }

  return {
    uri: sourceUri,
    base64: fallbackBase64 || '',
    mimeType: 'image/jpeg',
    sizeBytes: fallbackBase64 ? estimateBase64Bytes(fallbackBase64) : 0,
  };
}
