/**
 * Reads a user-uploaded image file via FileReader and compresses/resizes it
 * on an HTML canvas so Base64 strings stay lightweight in localStorage.
 */
export function compressImageFileToBase64(
  file: File,
  maxDimension = 640,
  quality = 0.78,
  preserveAlpha = false
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.onload = () => {
      const dataUrl = reader.result as string;
      const img = new Image();
      img.onerror = () => reject(new Error('Selected file is not a valid image.'));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDimension || height > maxDimension) {
          if (width >= height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const outputMime =
          preserveAlpha &&
          (file.type === 'image/png' || file.type === 'image/webp')
            ? 'image/webp'
            : 'image/jpeg';
        const compressed = canvas.toDataURL(outputMime, quality);
        resolve(compressed);
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}
