/* تصغير صور المستخدم على جهازه قبل حفظها أو رفعها */

async function decode(file) {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    return image;
  } finally {
    URL.revokeObjectURL(url);
  }
}

function canvasOf(width, height, draw) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext("2d"));
  return canvas;
}

/** يصغّر أطول ضلع إلى max ويعيد رابط data: صغيرًا. */
export async function shrinkToDataUrl(file, max = 400) {
  const image = await decode(file);
  const scale = Math.min(1, max / Math.max(image.width, image.height));
  const width = Math.round(image.width * scale);
  const height = Math.round(image.height * scale);
  const canvas = canvasOf(width, height, (context) => context.drawImage(image, 0, 0, width, height));
  const webp = canvas.toDataURL("image/webp", 0.72);
  return webp.startsWith("data:image/webp") ? webp : canvas.toDataURL("image/jpeg", 0.7);
}

/** يقصّ مربعًا من منتصف الصورة ويعيده ملف JPEG. */
export async function squareJpeg(file, size = 256) {
  const image = await decode(file);
  const side = Math.min(image.width, image.height);
  const canvas = canvasOf(size, size, (context) =>
    context.drawImage(
      image,
      (image.width - side) / 2,
      (image.height - side) / 2,
      side,
      side,
      0,
      0,
      size,
      size,
    ),
  );
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("image"))), "image/jpeg", 0.85),
  );
}
