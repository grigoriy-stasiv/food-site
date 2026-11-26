import multer from "multer";

const acceptedTypes = new Set(["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"]);

const uploadImage = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024, files: 1 },
  fileFilter(_req, file, callback) {
    if (!acceptedTypes.has(file.mimetype)) return callback(new Error("Дозволені лише JPEG, PNG, WebP, GIF та AVIF зображення."));
    return callback(null, true);
  },
});

export default uploadImage;
