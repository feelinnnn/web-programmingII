// Web Worker — handles file upload in background thread
// Compresses images before upload to stay under Cloudinary's 10MB limit

async function compressImage(file, maxWidth = 1920, quality = 0.75) {
  if (!file.type.startsWith('image/')) return file; // skip non-images

  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, maxWidth / bitmap.width);
    const w = Math.round(bitmap.width * scale);
    const h = Math.round(bitmap.height * scale);

    const canvas = new OffscreenCanvas(w, h);
    const ctx = canvas.getContext('2d');
    ctx.drawImage(bitmap, 0, 0, w, h);
    bitmap.close();

    const blob = await canvas.convertToBlob({ type: 'image/jpeg', quality });
    console.log(`Compressed ${(file.size/1024).toFixed(0)}KB → ${(blob.size/1024).toFixed(0)}KB (${w}x${h})`);
    return blob;
  } catch {
    return file; // fallback: upload original
  }
}

self.addEventListener('message', async (event) => {
  const { file, id } = event.data;

  if (!file || !id) {
    self.postMessage({ id, success: false, error: 'Missing file or id' });
    return;
  }

  try {
    // Compress before upload
    const compressed = await compressImage(file);

    const formData = new FormData();
    formData.append('file', compressed, compressed.name || file.name || 'upload');

    const res = await fetch('/api/upload', {
      method: 'POST',
      body: formData,
    });

    if (!res.ok) {
      throw new Error(`Upload failed: ${res.status}`);
    }

    const { url } = await res.json();

    if (!url) {
      throw new Error('No URL returned from server');
    }

    self.postMessage({ id, url, success: true });
  } catch (err) {
    self.postMessage({
      id,
      success: false,
      error: err.message || 'Unknown upload error',
    });
  }
});
