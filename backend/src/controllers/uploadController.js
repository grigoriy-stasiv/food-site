import cloudinary, { isCloudinaryConfigured } from "../config/cloudinary.js";

export async function uploadImage(req, res) {
  if (!isCloudinaryConfigured()) {
    return res.status(503).json({ message: "Cloudinary ще не налаштований. Додай його ключі до backend/.env." });
  }
  if (!req.file) return res.status(400).json({ message: "Оберіть зображення для завантаження." });

  try {
    const result = await new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream({
        folder: "foodua",
        resource_type: "image",
        transformation: [{ width: 1800, height: 1800, crop: "limit", quality: "auto", fetch_format: "auto" }],
      }, (error, uploaded) => error ? reject(error) : resolve(uploaded));
      stream.end(req.file.buffer);
    });

    return res.status(201).json({
      image: {
        url: result.secure_url,
        publicId: result.public_id,
        width: result.width,
        height: result.height,
        format: result.format,
      },
    });
  } catch {
    return res.status(502).json({ message: "Cloudinary не зміг завантажити зображення. Спробуй ще раз." });
  }
}
