/**
 * Browser only. A phone photo weighs several MB: it is shrunk before sending,
 * which also drops its GPS data.
 */
export async function shrinkImage(file: File, maxSide: number): Promise<Blob> {
  try {
    const image = await createImageBitmap(file);
    const scale = Math.min(1, maxSide / Math.max(image.width, image.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(image.width * scale);
    canvas.height = Math.round(image.height * scale);
    canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", 0.8));
    return blob ?? file;
  } catch {
    // The server rejects what it cannot accept.
    return file;
  }
}
