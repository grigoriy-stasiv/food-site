const imageWidths = [480, 768, 1200];

export function responsiveImage(src, sizes = "(max-width: 700px) 100vw, 33vw") {
  if (!src) return { src: "" };
  try {
    const original = new URL(src);
    if (original.hostname !== "images.unsplash.com") return { src, sizes };
    const makeUrl = (width) => {
      const imageUrl = new URL(original);
      imageUrl.searchParams.set("auto", "format");
      imageUrl.searchParams.set("fit", "crop");
      imageUrl.searchParams.set("w", String(width));
      imageUrl.searchParams.set("q", "78");
      return imageUrl.href;
    };
    return {
      src: makeUrl(768),
      srcSet: imageWidths.map((width) => `${makeUrl(width)} ${width}w`).join(", "),
      sizes,
    };
  } catch {
    return { src, sizes };
  }
}
